"""Read-only comparison of the overnight model and its browser export."""
from pathlib import Path
import base64, json, hashlib, math, subprocess
import torch

SITE = Path(__file__).resolve().parents[2]
ROOT = SITE.parent / 'story-model'
OUT = SITE / 'docs/elfy'
LLM = SITE / 'src/llm'
CHECK = ROOT / 'runs/night'
def sha(path):
    with path.open('rb') as f:
        return hashlib.file_digest(f, 'sha256').hexdigest()
def load(path):
    return json.loads(path.read_text(encoding='utf8'))
def voice():
    raw = b''.join((LLM / f'voice/elfy-{x}.bin').read_bytes() for x in 'ab')
    boundary = 4 + int.from_bytes(raw[:4], 'little')
    return raw, boundary, json.loads(raw[4:boundary])
def encode(p):
    p = p.detach().cpu()
    if p.ndim == 1:
        return {'at': p.numpy().tobytes()}
    scale = (p.abs().amax(dim=1) / 127).clamp_min(1e-12)
    return {'scale': scale.numpy().tobytes(), 'at': (p / scale[:, None]).round().clamp(-127,127).to(torch.int8).numpy().tobytes()}
def main():
    torch.set_num_threads(3)
    raw, start, header = voice()
    tok = load(ROOT / 'tokenizer-elfy.json')['model']
    assert header['vocab'] == tok['vocab'] and header['merges'] == [' '.join(x) if isinstance(x,list) else x for x in tok['merges']]
    assert header['special'] == dict(end=0, user=1, assistant=2)
    last, final = [torch.load(CHECK / f'{name}.pt', map_location='cpu', weights_only=True) for name in ('last','final')]
    assert last['config'] == final['config'] == header['config']
    counts, differences = {}, {}
    for key, p in final['model'].items():
        assert torch.equal(last['model'][key],p)
        spec = header['tensors'][key]
        assert list(p.shape) == spec['shape']
        family = key.split('.')[0]
        counts[family] = counts.get(family,0) + p.numel()
        for part, blob in encode(p).items():
            at = start + spec[part]
            if raw[at:at+len(blob)] != blob:
                differences[key + '.' + part] = sum(a!=b for a,b in zip(raw[at:at+len(blob)],blob))
    reader, lab = load(LLM/'reader.json'), load(SITE/'src/data/model.json')
    assert sum(math.prod(dims) for _,dims,_ in reader['shapes']) == reader['params'] == (LLM/'elfy.bin').stat().st_size
    assert len(base64.b64decode(lab['weights'])) == 2*lab['params']
    paths = [CHECK / name for name in ('pre.pt','backup.pt','last.pt','final.pt','log.jsonl')] + [
        ROOT / 'tokenizer-elfy.json', ROOT/'model.py', ROOT/'night/night.py', ROOT/'prep_elfy.py',
        LLM/'reader.json', LLM/'elfy.bin', LLM/'voice/elfy-a.bin', LLM/'voice/elfy-b.bin', SITE/'src/data/model.json']
    report = {
        'base': subprocess.check_output(['git','rev-parse','HEAD'],cwd=SITE,text=True).strip(),
        'sha256': {p.relative_to(SITE.parent).as_posix():sha(p) for p in paths},
        'voice':dict(config=header['config'], parameters=counts, total=sum(counts.values()), tensors=len(header['tensors']),
                     dtype=str(p.dtype), bytes=len(raw), lastEqualsFinal=True, tokenizerEqual=True,
                     step=last['step'], tokens=last['tokens'], hours=last['hours'], exportDifferences=differences),
        'reader': {k:reader[k] for k in ('L','H','D','CTX','maxParts','params','breakdown','examples','history','steps')},
        'lab': {k:lab[k] for k in ('L','H','D','CTX','params','loss','steps','top1')},
        'oldTokenFiles':{f.name:f.stat().st_size//2 for f in sorted((ROOT/'data/elfy').glob('*.bin'))},
        'trainingHistory':{p.stem:load(p) for p in sorted((ROOT/'data/elfy').glob('*.done'))},
    }
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT/'artifacts.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf8')
    print(report['voice'])
if __name__ == '__main__':
    main()
