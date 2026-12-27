"""Greedy raw model probe with no worker, fallback, retrieval, constrained logits or tool execution."""
import argparse, json, re, time
from train import ROOT, CHECK, LM, Config, torch, RUN, OUT, sequence, chunks, sha, load, END, USER, BOT, TOKENIZER
from execute import check

@torch.inference_mode()
def generate(net,rows,max_new=72):
    prompts=[sequence(r)[0] for r in rows]
    sizes=[len(p) for p in prompts]
    first=min(sizes)
    buf=torch.zeros((len(rows),max(sizes)+max_new),dtype=torch.long,device='cuda')
    start=torch.tensor(sizes,device='cuda')
    done=torch.zeros(len(rows),dtype=torch.bool,device='cuda')
    for i,p in enumerate(prompts):
        buf[i,:len(p)]=torch.tensor(p,device='cuda')
    for t in range(first,buf.size(1)):
        with torch.autocast('cuda',dtype=torch.bfloat16):
            raw=net(buf[:,:t])[:,-1].argmax(dim=-1)
        use=(start<=t)&~done
        buf[:,t]=torch.where(use,raw,buf[:,t])
        done|=use & ((raw<=BOT)|(start+max_new<=t+1))
        if bool(done.all()): break
    for row,tokens,start in zip(rows,buf.tolist(),sizes):
        tail=tokens[start:start+max_new]
        at=next((i for i,n in enumerate(tail) if n in (END,USER,BOT)),None)
        yield row,TOKENIZER.decode(tail[:at]).strip(),at is None

def subset():
    rows=[]
    for group in ('instruction','concept','reason','tool'):
        path=RUN/(group+'-test.jsonl')
        assert sha(path)==load(OUT/'data.json')['splits'][group+'-test']['sha256']
        items=[json.loads(line) for line in path.read_text(encoding="utf-8").splitlines()]
        for row in items:
            if row['family']=='portfolio': continue
            rows.append(row)
    return rows

def frozen():
    path=OUT/'anchor.json'
    return load(path)
def passing(row,output):
    if 'need' in row:
        return all(re.search(p,output,re.I) for p in row['need']) and not re.search(row.get('ban','(?!)'),output,re.I)
    if row['family'].startswith('executed-'):
        try: return check(row['family'][9:],output)
        except Exception: return False
    if row['family']=='json' or row['stage']=='tool':
        try:return json.loads(output)==json.loads(row['answer'])
        except ValueError:return False
    return output==row['answer']

def net_for(name):
    ck=torch.load(CHECK/'final.pt' if name=='base' else RUN/(name+'.pt'),map_location='cpu',weights_only=True)
    net=LM(Config(**ck['config'])).to('cuda')
    net.load_state_dict(ck['model'])
    return net.eval()
def score(name,rows,fn):
    started=time.perf_counter()
    net=net_for(name)
    results,summary=[],{}
    for block in chunks(sorted(rows,key=lambda r:len(sequence(r)[0])),24):
        for row,output,truncated in generate(net,block):
            passed=not truncated and bool(passing(row,output))
            table=summary.setdefault(row['family'],[0,0])
            table[1]+=1; table[0]+=int(passed)
            results.append(dict(family=row['family'],history=row['history'],text=output,passed=passed,truncated=truncated))
    return dict(model=name,seconds=round(time.perf_counter()-started,2),passCount=sum(x[0] for x in summary.values()),total=len(results),byFamily=summary,results=results)
def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('file',help='New report name')
    parser.add_argument('names',nargs='+')
    parser.add_argument('--anchor',action='store_true')
    a=parser.parse_args()
    path=OUT/(a.file+'.json')
    if path.exists(): raise FileExistsError('Choose a new report name.')
    rows=frozen() if a.anchor else subset()
    all_runs=[]
    for name in a.names:
        report=score(name,rows,path)
        print(name,report['passCount'],report['total'],report['byFamily'],flush=True)
        all_runs.append(report)
        path.write_text(json.dumps(all_runs,indent=2,ensure_ascii=False)+'\n',encoding='utf-8')
if __name__=='__main__':main()
