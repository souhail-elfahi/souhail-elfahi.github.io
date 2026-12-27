"""Independent branch. Upper-block personality adaptation + reference-distribution replay."""
import json, random, time
from pathlib import Path
from train import torch, F, RUN, OUT, CHECK, sha, load, metrics, export, checkpoint, batch, losses, chunks
from curriculum import norm, blocked, sequence, write
from score_weights import net_for, frozen

def rows(name):
    path=RUN/(name+'.jsonl')
    assert load(OUT/'data.json')['splits'][name]['sha256']==sha(path)
    return [json.loads(r) for r in path.read_text(encoding="utf-8").splitlines()]

def main():
    report=OUT/'anchor-training.json'
    if report.exists(): raise FileExistsError(report)
    seed=493
    randomizer=random.Random(seed)
    torch.manual_seed(seed)
    # All replay inputs are from the decontaminated TRAIN split, not historical corpora.
    pool=[r for name in ('instruction','concept','reason','tool') for r in rows(name+'-train')]
    persona=[r for r in pool if r['family']=='voice']
    valid=[r for r in rows('instruction-valid') if r['family']=='voice']
    guard=blocked()|{norm(t['history'][0]) for t in frozen()}
    assert not any(norm(q) in guard for r in pool for q in r['history'][::2])
    heldout={k:rows(k+'-valid') for k in ('instruction','concept','reason','tool')}
    heldout['voice']=valid
    retain=randomizer.sample([r for r in pool if r['family']!='voice'],84)
    reference=net_for('base')
    for p in reference.parameters():p.requires_grad_(False)
    parent=sha(CHECK/'final.pt')
    summary={'seed':seed,'base':parent,'trainer':sha(Path(__file__)),'anchor':sha(OUT/'anchor.json'),
             'baseline':metrics(reference,heldout),'controls':[]}
    write(retain,RUN/'anchor-replay.jsonl')
    summary['replay']=sha(RUN/'anchor-replay.jsonl')
    for name,coefficient in [('voice-only',0.),('voice-replay',.7)]:
        start=time.perf_counter()
        torch.cuda.reset_peak_memory_stats()
        torch.manual_seed(seed)
        randomizer=random.Random(seed)
        net=net_for('base')
        for p in net.parameters():p.requires_grad_(False)
        for block in net.blocks[-6:]:
            for p in block.parameters():p.requires_grad_(True)
        trainable=[p for p in net.parameters() if p.requires_grad]
        lr=1.6e-5
        opt=torch.optim.AdamW(trainable,lr=lr,weight_decay=.01,betas=(.9,.95),fused=True)
        curve=[]
        replay_positions=0
        for epoch in range(7):
            net.train()
            samples=randomizer.sample(persona,len(persona))
            for group in chunks(samples,7):
                opt.zero_grad(set_to_none=True)
                pos,n=losses(net,group)
                ce=pos.sum()/n.sum()
                kl=torch.zeros((),device='cuda')
                hold=randomizer.sample(retain,5)
                if coefficient:
                    x,y=batch(hold)
                    replay_positions+=sum(r['positions'] for r in hold)
                    with torch.autocast('cuda',dtype=torch.bfloat16):
                        base=reference(x).float()
                        current=net(x).float()
                    valid_token=(x!=0)|(y!=-100)
                    kl=F.kl_div(current.log_softmax(-1),base.softmax(-1),reduction='none').sum(-1)[valid_token].mean()
                loss=ce+coefficient*kl
                loss.backward()
                torch.nn.utils.clip_grad_norm_(trainable,1.,error_if_nonfinite=True)
                opt.step()
                curve.append([round(ce.item(),5),round(kl.item(),5)])
        ck=checkpoint(net,RUN/(name+'.pt'),parent,name)
        rounded=export(net,RUN/(name+'.bin'))
        entry={'name':name,'parameters':sum(p.numel() for p in trainable),'lr':lr,'batch':7,
               'epochs':7,'examples':len(persona),'positions':sum(r['positions'] for r in persona)*7,
               'replayExamples':len(retain) if coefficient else 0,'replayPositions':replay_positions,
               'coefficient':coefficient,'curveCEandKL':curve,'validation':metrics(net,heldout),'checkpoint':ck,'int8':rounded,
               'seconds':round(time.perf_counter()-start,2),'peakMiB':round(torch.cuda.max_memory_allocated()/2**20,1)}
        print(name,entry['validation'],entry['seconds'],flush=True)
        summary['controls'].append(entry)
        del opt,net
    report.write_text(json.dumps(summary,indent=2)+'\n',encoding='utf-8')
if __name__=="__main__":main()
