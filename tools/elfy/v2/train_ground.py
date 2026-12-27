"""v2 controlled runs: teach the 27.5M network to answer from supplied notes, or abstain.

Starts from the verified original checkpoint (story-model/runs/night/final.pt). Never touches ../elfy-runs/v1.
Each run writes ../elfy-runs/v2/runs/<name>/ with log.json, step checkpoints (.pt) and the selected int8 export.

    ../story-model/.venv/Scripts/python.exe tools/elfy/v2/train_ground.py full-replay
    ../story-model/.venv/Scripts/python.exe tools/elfy/v2/train_ground.py full-noreplay --replay 0
    ../story-model/.venv/Scripts/python.exe tools/elfy/v2/train_ground.py upper-replay --freeze 6

Selection is by GREEDY GENERATION on the validation split (articles never trained on), not by loss.
"""
import argparse, hashlib, json, math, os, random, sys, time
from pathlib import Path
import numpy as np, torch, torch.nn.functional as F

HERE = Path(__file__).resolve().parent
SITE = HERE.parents[2]
ROOT = SITE.parent / "story-model"
V2 = SITE.parent / "elfy-runs/v2"
sys.path.insert(0, str(ROOT)); sys.path.insert(0, str(HERE.parent)); sys.path.insert(0, str(HERE))
from model import LM, Config  # noqa: E402
from tokenizers import Tokenizer  # noqa: E402
from metrics import score  # noqa: E402

TOK = Tokenizer.from_file(str(ROOT / "tokenizer-elfy.json"))
END, USER, BOT = (TOK.token_to_id(t) for t in ("<|endoftext|>", "<|user|>", "<|assistant|>"))
BASE = ROOT / "runs/night/final.pt"
BASE_SHA = "05b59ee17810b24526192745c4c8a08ac214a809c71c297c535dfa9940bbbe98"
# The chat-practice mixture of the original night run (night.py MIX["chat"]), used as replay against forgetting.
REPLAY = {"clean3": .12, "guide2": .08, "persona2": .09, "ml": .13, "guide": .11, "honest": .08, "french": .08,
          "darija2": .04, "facts": .05, "sums": .07, "skills": .01, "tales": .01, "simple": .065, "wiki": .065}

p = argparse.ArgumentParser()
p.add_argument("name")
p.add_argument("--lr", type=float, default=5e-5)
p.add_argument("--batch", type=int, default=16)
p.add_argument("--replay", type=int, default=6, help="replay windows of 256 tokens per step (0 = none)")
p.add_argument("--freeze", type=int, default=0, help="freeze embeddings and the first N blocks")
p.add_argument("--examples", type=int, default=0, help="use only the first N training rows (0 = all)")
p.add_argument("--every", type=int, default=800)
p.add_argument("--stop", type=int, default=0, help="stop after this step, keeping the full-length LR schedule (fair ablations)")
p.add_argument("--seed", type=int, default=11)
p.add_argument("--data", default="data", help="curriculum directory under elfy-runs/v2")
a = p.parse_args()

dev = "cuda"
amp = dict(device_type="cuda", dtype=torch.bfloat16)
torch.manual_seed(a.seed); random.seed(a.seed); torch.set_float32_matmul_precision("high")
OUT = V2 / "runs" / a.name
if OUT.exists():
    raise FileExistsError(f"{OUT} exists: pick a new run name, old results are kept.")
OUT.mkdir(parents=True)


def sha(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def rows(split):
    return [json.loads(l) for l in (V2 / a.data / f"{split}.jsonl").read_text(encoding="utf-8").splitlines()]


def prompt_ids(history, budget=420):
    ids = []
    for i, text in enumerate(history):
        ids += [USER if i % 2 == 0 else BOT] + TOK.encode(text).ids
    return [END] + ids[-budget:] + [BOT]


def pack(group):
    items = [(prompt_ids(r["history"]), TOK.encode(r["answer"]).ids[:90] + [END]) for r in group]
    n = max(len(x) + len(y) - 1 for x, y in items)
    ids = [(x + y)[:-1] + [END] * (n - len(x) - len(y) + 1) for x, y in items]
    tgt = [[-100] * (len(x) - 1) + y + [-100] * (n - len(x) - len(y) + 1) for x, y in items]
    return torch.tensor(ids, device=dev), torch.tensor(tgt, device=dev)


def answer_loss(net, x, y):
    """Cross-entropy on answer tokens only, computing vocabulary logits just there (saves ~1 GB on a 4 GB card)."""
    T = x.shape[1]
    h = net.tok(x)
    for b in net.blocks:
        h = b(h, net.cos[:T], net.sin[:T])
    keep = y != -100
    return F.cross_entropy(F.linear(net.norm(h[keep]), net.tok.weight).float(), y[keep])


def masked_forward(net, x, keep, last=False):
    """Same arithmetic as model.LM.forward, but padded keys are hidden. RoPE scores depend only on relative
    positions, so a left-padded row gives the same result as the unpadded row."""
    from model import rotate
    B, T = x.shape
    allowed = torch.ones(T, T, dtype=torch.bool, device=x.device).tril()[None, None] & keep[:, None, None, :]
    allowed = allowed | torch.eye(T, dtype=torch.bool, device=x.device)[None, None]
    h = net.tok(x)
    cos, sin = net.cos[:T], net.sin[:T]
    for b in net.blocks:
        D = h.shape[-1]
        q, k, v = (t.view(B, T, b.heads, D // b.heads).transpose(1, 2) for t in b.qkv(b.n1(h)).chunk(3, -1))
        y = F.scaled_dot_product_attention(rotate(q, cos, sin), rotate(k, cos, sin), v, attn_mask=allowed)
        h = h + b.proj(y.transpose(1, 2).reshape(B, T, D))
        z = b.n2(h)
        h = h + b.down(F.silu(b.gate(z)) * b.up(z))
    if last:
        h = h[:, -1]
    return F.linear(net.norm(h), net.tok.weight)


@torch.no_grad()
def generate(net, group, n=72):
    """Greedy, no repetition penalty: the raw network's own answer."""
    net.eval()
    prompts = [prompt_ids(r["history"]) for r in group]
    out = [[] for _ in group]
    alive = [True] * len(group)
    seqs = [list(x) for x in prompts]
    for _ in range(n):
        L = max(map(len, seqs))
        x = torch.tensor([[END] * (L - len(s)) + s for s in seqs], device=dev)
        keep = torch.tensor([[False] * (L - len(s)) + [True] * len(s) for s in seqs], device=dev)
        with torch.autocast(**amp):
            nxt = masked_forward(net, x, keep, last=True).float().argmax(-1).tolist()
        for i, t in enumerate(nxt):
            if not alive[i]:
                continue
            if t in (END, USER, BOT):
                alive[i] = False
            else:
                out[i].append(t); seqs[i].append(t)
        if not any(alive):
            break
    return [TOK.decode(o).strip() for o in out]


def evaluate(net, valid):
    texts = []
    for i in range(0, len(valid), 20):
        texts += generate(net, valid[i:i + 20])
    return score(valid, texts), texts


base = torch.load(BASE, map_location="cpu", weights_only=True)
assert sha(BASE) == BASE_SHA, "original checkpoint changed"
net = LM(Config(**base["config"])).to(dev)
net.load_state_dict(base["model"])
assert net.params == 27534720
if a.freeze:
    net.tok.weight.requires_grad_(False)
    for b in net.blocks[:a.freeze]:
        for q in b.parameters():
            q.requires_grad_(False)
train = rows("train")
if a.examples:
    train = train[:a.examples]
valid_all = rows("valid")
rng = random.Random(a.seed)
valid = rng.sample([r for r in valid_all if r["lang"] == "en"], 80) + rng.sample([r for r in valid_all if r["lang"] == "fr"], 80)
replay = {k: np.memmap(ROOT / f"data/elfy/{k}.bin", dtype=np.uint16, mode="r") for k in REPLAY}
names, share = list(REPLAY), np.array(list(REPLAY.values())) / sum(REPLAY.values())
nprng = np.random.default_rng(a.seed)


def replay_batch(k, T=256):
    picks = [replay[names[j]] for j in nprng.choice(len(names), k, p=share)]
    w = np.stack([d[(s := nprng.integers(0, len(d) - T - 1)): s + T + 1] for d in picks]).astype(np.int64)
    w = torch.from_numpy(w).to(dev)
    return w[:, :-1], w[:, 1:]


trainable = [q for q in net.parameters() if q.requires_grad]
decay = [q for q in trainable if q.dim() > 1]
opt = torch.optim.AdamW([{"params": decay, "weight_decay": .01}, {"params": [q for q in trainable if q.dim() < 2], "weight_decay": 0}],
                        lr=a.lr, betas=(.9, .95), fused=True)
rng.shuffle(train)
steps = math.ceil(len(train) / a.batch)
warm = min(200, steps // 10)
log = dict(args=vars(a), base=BASE_SHA, data=json.loads((V2 / a.data / "manifest.json").read_text(encoding="utf-8"))["splits"],
           trainer=sha(__file__), metrics=sha(HERE / "metrics.py"), trainable=sum(q.numel() for q in trainable), steps=steps,
           gpu=torch.cuda.get_device_name(), torch=torch.__version__, curve=[], evals=[])
started = time.time()
s0, t0 = score(valid, evaluate(net, valid)[1]), time.time()
log["evals"].append(dict(step=0, **s0))
print("step 0", s0, flush=True)
recent, recent_r, tokens = [], [], 0


def save_eval(step):
    s, texts = evaluate(net, valid)
    path = OUT / f"step-{step}.pt"
    torch.save(dict(model=net.state_dict(), config=base["config"], parent=BASE_SHA, step=step, run=a.name), path.with_suffix(".tmp"))
    os.replace(path.with_suffix(".tmp"), path)
    log["evals"].append(dict(step=step, checkpoint=sha(path), **s, sample=texts[:6]))
    print("step", step, s, f"{time.time() - started:.0f}s", flush=True)
    (OUT / "log.json").write_text(json.dumps(log, indent=1, ensure_ascii=False), encoding="utf-8")


last = min(steps, a.stop) if a.stop else steps
for step in range(1, last + 1):
    lr = a.lr * min(1, step / warm) * (.1 + .9 * .5 * (1 + math.cos(math.pi * step / steps)))
    for g in opt.param_groups:
        g["lr"] = lr
    net.train()
    x, y = pack(train[(step - 1) * a.batch: step * a.batch])
    with torch.autocast(**amp):
        loss = answer_loss(net, x, y)
        total = loss
        if a.replay:
            rx, ry = replay_batch(a.replay)
            rl = F.cross_entropy(net(rx).float().flatten(0, 1), ry.flatten())
            total = loss + rl
            recent_r.append(rl.item())
    opt.zero_grad(set_to_none=True)
    total.backward()
    torch.nn.utils.clip_grad_norm_(trainable, 1.)
    opt.step()
    tokens += x.numel() + (a.replay * 256 if a.replay else 0)
    recent.append(loss.item())
    if step % 100 == 0:
        log["curve"].append([step, round(sum(recent) / len(recent), 4), round(sum(recent_r) / len(recent_r), 4) if recent_r else None])
        recent, recent_r = [], []
    if step % a.every == 0 or step == last:
        save_eval(step)
log["seconds"] = round(time.time() - started, 1)
log["positions"] = tokens
best = max(log["evals"][1:], key=lambda e: e["select"])
log["selected"] = best["step"]
(OUT / "log.json").write_text(json.dumps(log, indent=1, ensure_ascii=False), encoding="utf-8")
print("selected", best["step"], best["select"], flush=True)
