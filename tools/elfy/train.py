"""Conservative staged continuation. Writes only under ../elfy-runs/v1 and docs/elfy."""
import json, os, random, sys, time
from pathlib import Path
import torch, torch.nn.functional as F
from audit import ROOT, OUT, CHECK, voice, encode, sha, load
from curriculum import RUN, STAGES, TOKENIZER, END, USER, BOT, sequence, write
sys.path.insert(0,str(ROOT))
from model import Config, LM

BATCH=12
SCHEDULE={'instruction':(3,3e-5),'concept':(2,2e-5),'reason':(2,2e-5),'preference':(1,4e-6),'tool':(2,1.5e-5)}
rng=random.Random(277)
torch.manual_seed(277)
torch.set_num_threads(3)
torch.set_float32_matmul_precision('high')
if not torch.cuda.is_available():
    raise RuntimeError('This run requires the CUDA environment used by the overnight model.')
device='cuda'
def batch(rows,rejected=False):
    items=[sequence(r,r.get('rejected') if rejected else None) for r in rows]
    n=max(len(x)+len(y)-1 for x,y in items)
    ids=[(x+y)[:-1]+[END]*(n-len(x)-len(y)+1) for x,y in items]
    targets=[[-100]*(len(x)-1)+y+[-100]*(n-len(x)-len(y)+1) for x,y in items]
    return torch.tensor(ids,device=device),torch.tensor(targets,device=device)

def losses(net,rows,rejected=False):
    x,y=batch(rows,rejected)
    with torch.autocast(device,dtype=torch.bfloat16):
        logits=net(x)
        per=F.cross_entropy(logits.flatten(0,1),y.flatten(),reduction='none').view_as(y)
    return per.sum(1),y.ne(-100).sum(1)

def chunks(rows,size=BATCH):
    for i in range(0,len(rows),size): yield rows[i:i+size]

@torch.no_grad()
def metrics(net,split):
    net.eval()
    result={}
    for domain,rows in split.items():
        total=labels=0
        for group in chunks(rows):
            l,n=losses(net,group)
            total+=float(l.sum())
            labels+=int(n.sum())
        result[domain]=round(total/labels,5)
    result['macro']=round(sum(result.values())/len(result),5)
    return result

@torch.no_grad()
def failures(net,rows):
    """Mine deterministic negatives from TRAIN prompts only. No regression prompts or transcripts."""
    net.eval()
    prompts=[sequence(r)[0] for r in rows]
    lengths=[len(x) for x in prompts]
    first=min(lengths)
    buffer=torch.zeros((len(rows),max(lengths)+48),device=device,dtype=torch.long)
    for i,p in enumerate(prompts):
        buffer[i,:len(p)]=torch.tensor(p,device=device)
    for t in range(first,buffer.size(1)):
        with torch.autocast(device,dtype=torch.bfloat16):
            raw=net(buffer[:,:t])[:,-1].argmax(dim=-1)
        use=torch.tensor([k<=t for k in lengths],device=device)
        buffer[:,t]=torch.where(use,raw,buffer[:,t])
    for row,tokens,start in zip(rows,buffer.tolist(),lengths):
        tail=tokens[start:start+48]
        end=next((i for i,t in enumerate(tail) if t in (END,USER,BOT)),None)
        if end is None: continue
        bad=TOKENIZER.decode(tail[:end]).strip()
        if not bad or bad==row['answer'] or len(bad)<3:continue
        family=row['family']
        reason=None
        if family in ('literal','json','list','table','memory','correct'):
            if family=='json':
                try:
                    if json.loads(bad)==json.loads(row['answer']): continue
                except ValueError: pass
            reason="format or value"
        elif family=='lesson-fr':
            if any(k in bad.lower().split() for k in ('the','of','is','a','an','i','my','what','and','with','no','you')):
                reason="language"
        elif family=='unsupported':
            if not any(k in bad.lower() for k in ("don't","can't","not sure","won't","no ","not ","rather not","unknown")): reason="unsupported"
        elif family=='portfolio':
            if not bad.endswith(row['answer'].splitlines()[-1]): reason="missing source"
        elif family=='voice' and any(v in bad.lower() for v in ('prefer','favorite','favourite','i don\'t know','i can\'t','not sure','probably not')):reason="unhelpful default"
        if reason: yield {**row,'rejected':bad,'reason':reason}

def export(net,path):
    raw,start,header=voice()
    result=bytearray(raw)
    for key,p in net.named_parameters():
        for field,blob in encode(p).items():
            at=start+header['tensors'][key][field]
            result[at:at+len(blob)]=blob
    path.write_bytes(result)
    return sha(path)

def checkpoint(net,path,parent,stage):
    source=RUN/(path.stem+'.tmp')
    torch.save(dict(model=net.state_dict(),config=vars(net.c),parent=parent,stage=stage),source)
    os.replace(source,path)
    return sha(path)

def main():
    before=time.perf_counter()
    if (RUN/'train.json').exists():
        raise FileExistsError('Archive the existing v1 directory first. Refusing to replace previous results.')
    manifest=load(OUT/'data.json')
    def read(st,split):
        key=st+'-'+split
        src=RUN/(key+'.jsonl')
        assert manifest['splits'][key]['sha256']==sha(src)
        return [json.loads(x) for x in src.read_text(encoding='utf-8').splitlines()]
    train,valid,test=[{st:read(st,split) for st in STAGES if st!='preference'} for split in ('train','valid','test')]
    valid['voice']=[r for r in valid['instruction'] if r['family']=='voice']
    test['voice']=[r for r in test['instruction'] if r['family']=='voice']
    base=CHECK/'final.pt'
    parent=sha(base)
    assert parent==load(OUT/'artifacts.json')['sha256']['story-model/runs/night/final.pt']
    ck=torch.load(base,map_location='cpu',weights_only=True)
    net=LM(Config(**ck['config'])).to(device)
    net.load_state_dict(ck['model'])
    assert net.params==27534720
    del ck
    report=dict(data=sha(OUT/'data.json'),base=parent,trainer=sha(Path(__file__)),gpu=torch.cuda.get_device_name(),torch=str(torch.__version__),
        seed=277,autocast="BF16",params=net.params,batch=BATCH,validation=metrics(net,valid),stages=[])
    print('base',report['validation'],flush=True)
    examples=[]
    for fam in ('literal','json','list','table','memory','correct','unsupported','portfolio','voice','lesson-fr'):
        rows=[r for group in train.values() for r in group if r['family']==fam]
        rng.shuffle(rows)
        examples.extend(rows[:12 if fam!='voice' else 30])
    pairs=[p for group in chunks(examples,16) for p in failures(net,group)]
    assert len(pairs)>=8
    for p in pairs:
        assert p['split']=='train' and p['rejected']!=p['answer']
    write(pairs,RUN/'preference-train.jsonl')
    report['mining']={'generated':len(examples),'retained':len(pairs),'seconds':round(time.perf_counter()-before,2),'sha256':sha(RUN/'preference-train.jsonl')}
    print('mined',report['mining'],flush=True)
    train['preference']=pairs
    replay=[r for r in train['instruction'] if r['family']=='voice']
    def flush():
        data=json.dumps(report,indent=2)+'\n'
        (RUN/'train.json').write_text(data,encoding='utf-8')
        (OUT/'training.json').write_text(data,encoding='utf-8')
    flush()
    for stage in STAGES:
        started=time.perf_counter()
        epochs,lr=SCHEDULE[stage]
        torch.cuda.reset_peak_memory_stats()
        opt=torch.optim.AdamW(net.parameters(),lr=lr,weight_decay=.01,betas=(.9,.95),fused=True)
        preference=stage=='preference'
        rows=train[stage]+([] if preference or stage=='instruction' else replay)
        entry=dict(stage=stage,parent=parent,lr=lr,epochs=epochs,positions=epochs*sum(r['positions'] for r in rows),
            labels=epochs*sum(r['labels'] for r in rows),examples=len(rows),replay=len(rows)-len(train[stage]),curve=[])
        if preference:
            entry['beta']=.1
            entry['negativePositions']=sum(len(p)+len(a)-1 for p,a in (sequence(r,r['rejected']) for r in rows))
            with torch.no_grad():
                for group in chunks(rows):
                    ref=losses(net,group,True)[0]-losses(net,group)[0]
                    for r,margin in zip(group,ref.tolist()):r['reference']=margin
        net.train()
        for epoch in range(1,epochs+1):
            rng.shuffle(rows)
            samples=[]
            for group in chunks(rows):
                opt.zero_grad(set_to_none=True)
                pos,n=losses(net,group)
                if preference:
                    neg,_=losses(net,group,True)
                    ref=torch.tensor([r['reference'] for r in group],device=device)
                    loss=-F.logsigmoid(.1*(neg-pos-ref)).mean()
                else: loss=pos.sum()/n.sum()
                if not torch.isfinite(loss):raise ValueError('Non-finite loss')
                loss.backward()
                torch.nn.utils.clip_grad_norm_(net.parameters(),1.,error_if_nonfinite=True)
                opt.step()
                samples.append(round(loss.item(),5))
            entry['curve'].append(dict(epoch=epoch,mean=round(sum(samples)/len(samples),5),loss=samples))
        del opt
        save=RUN/(stage+'.pt')
        parent=entry['checkpoint']=checkpoint(net,save,parent,stage)
        entry['int8']=export(net,RUN/(stage+'.bin'))
        entry['validation']=metrics(net,valid)
        entry['seconds']=round(time.perf_counter()-started,2)
        entry['peakMiB']=round(torch.cuda.max_memory_allocated()/2**20,1)
        report['stages'].append(entry)
        flush()
        print(stage,entry['validation'],entry['seconds'],flush=True)
    # Choose only by validation macro loss with an explicit voice non-regression check.
    options=[('base',report['validation'])]+[(r['stage'],r['validation']) for r in report['stages']]
    selected=min((x for x in options if x[1]['voice']<=report['validation']['voice']+.1),key=lambda x:x[1]['macro'])[0]
    report['validationChoice']=selected
    for name in dict.fromkeys(('base',selected)):
        ck=torch.load(base if name=='base' else RUN/(name+'.pt'),map_location='cpu',weights_only=True)
        net.load_state_dict(ck['model'])
        report.setdefault('test',{})[name]=metrics(net,test)
        with torch.no_grad():
            for p in net.parameters():
                if p.ndim==2:
                    scale=(p.abs().amax(dim=1,keepdim=True)/127).clamp_min(1e-12)
                    p.copy_((p/scale).round().clamp(-127,127)*scale)
        report['test'][name+'-int8']=metrics(net,test)
    report['seconds']=round(time.perf_counter()-before,2)
    print(report['test'],flush=True)
    flush()
if __name__=="__main__":main()
