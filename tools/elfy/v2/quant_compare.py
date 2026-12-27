"""FP32 vs int8: same checkpoint, same 160 wiki test prompts, greedy decoding.

    ../story-model/.venv/Scripts/python.exe tools/elfy/v2/quant_compare.py <eval-name> <checkpoint.pt>

<eval-name> is an engine_eval.mjs result (int8, run through the browser engine). This script decodes the same
prompts with the FP32 PyTorch weights on the CPU and reports both scores and how often the two texts are identical.
Writes ../elfy-runs/v2/eval/<eval-name>-fp32.json (refuses to overwrite).
"""
import json, sys, time
from pathlib import Path
import torch, torch.nn.functional as F

HERE = Path(__file__).resolve().parent
SITE = HERE.parents[2]
ROOT = SITE.parent / "story-model"
V2 = SITE.parent / "elfy-runs/v2"
sys.path.insert(0, str(ROOT)); sys.path.insert(0, str(HERE))
from model import LM, Config  # noqa: E402
from tokenizers import Tokenizer  # noqa: E402
from metrics import score  # noqa: E402

name, ckpt = sys.argv[1], sys.argv[2]
out = V2 / "eval" / f"{name}-fp32.json"
if out.exists():
    raise FileExistsError(out)
TOK = Tokenizer.from_file(str(ROOT / "tokenizer-elfy.json"))
END, USER, BOT = (TOK.token_to_id(t) for t in ("<|endoftext|>", "<|user|>", "<|assistant|>"))
ck = torch.load(ckpt, map_location="cpu", weights_only=True)
net = LM(Config(**ck["config"])); net.load_state_dict(ck["model"]); net.eval()
torch.set_num_threads(4)


def prompt_ids(history, budget=420):
    ids = []
    for i, text in enumerate(history):
        ids += [USER if i % 2 == 0 else BOT] + TOK.encode(text).ids
    return [END] + ids[-budget:] + [BOT]


@torch.no_grad()
def greedy(history, n=72):
    seq, got = prompt_ids(history), []
    for _ in range(n):
        t = int(net(torch.tensor([seq]))[0, -1].argmax())
        if t in (END, USER, BOT):
            break
        got.append(t); seq.append(t)
    return TOK.decode(got).strip()


d = json.loads((V2 / "eval" / f"{name}.json").read_text(encoding="utf-8"))
cases = d["sets"]["wiki"]
t0 = time.time()
fp32 = [greedy(c["history"]) for c in cases]
int8 = [c["raw"]["text"] for c in cases]
rows = [{"lang": c["lang"], "answer": c["answer"], "history": c["history"], "kind": c.get("kind")} for c in cases]
res = {"name": name, "checkpoint": str(ckpt), "seconds": round(time.time() - t0),
       "fp32": score(rows, fp32), "int8": score(rows, int8),
       "identical": sum(a == b for a, b in zip(fp32, int8)) / len(cases),
       "texts": [{"fp32": a, "int8": b} for a, b in zip(fp32, int8)]}
out.write_text(json.dumps(res, ensure_ascii=False, indent=1), encoding="utf-8")
print(json.dumps({k: res[k] for k in ("seconds", "identical")}),
      "\nfp32", {k: res["fp32"][k] for k in ("f1", "exact", "faithful", "abstain", "loop")},
      "\nint8", {k: res["int8"][k] for k in ("f1", "exact", "faithful", "abstain", "loop")})
