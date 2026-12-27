"""Elfy v3: one night of continued training on the priority datasets. Resumable: run it again after any stop.

    ../story-model/.venv/Scripts/python.exe tools/elfy/v3/overnight_train.py                 # the night
    ../story-model/.venv/Scripts/python.exe tools/elfy/v3/overnight_train.py --read .03 --chat .03 --run smoke

Starts from the v2 candidate (elfy-runs/v2/runs/full-replay/step-4000.pt), never overwrites it.
Phase 1 "read" (continued pre-training): the mixture recommended in the brief.
Phase 2 "chat" (instruction practice): SmolTalk, French conversations, GSM8K train, grounded reading, Elfy's own chat mix.
Same model, optimizer (Muon + AdamW) and window training as the original night run (story-model/night/night.py).
Writes ../elfy-runs/v3/<run>/: log.jsonl, last.pt (resume), pre.pt (end of reading), final.pt.
"""
import argparse, hashlib, json, math, os, sys, time
from pathlib import Path
import numpy as np, torch
import torch.nn.functional as F

HERE = Path(__file__).resolve().parent
SITE = HERE.parents[2]
STORY = SITE.parent / "story-model"
sys.path.insert(0, str(STORY / "night"))
from common import SIZE, LM  # noqa: E402

p = argparse.ArgumentParser()
p.add_argument("--read", type=float, default=4.6, help="hours of continued pre-training")
p.add_argument("--chat", type=float, default=1.3, help="hours of instruction practice")
p.add_argument("--lr", type=float, default=3e-4)
p.add_argument("--run", default="night")
a = p.parse_args()

START = SITE.parent / "elfy-runs/v2/runs/full-replay/step-4000.pt"
RUN = SITE.parent / "elfy-runs/v3" / a.run
RUN.mkdir(parents=True, exist_ok=True)
BATCH, ACCUMULATE, CTX = 10, 3, SIZE.ctx
ELFY = {"clean3": .12, "guide2": .08, "persona2": .09, "ml": .13, "guide": .11, "honest": .08, "french": .08,
        "darija2": .04, "facts": .05, "sums": .07, "skills": .01, "tales": .01, "simple": .065, "wiki": .065}
MIX = {
    "read": {"fineweb": .40, "cosmo": .20, "finemath": .15, "python": .10, "frwiki": .10,
             **{f"elfy:{k}": .05 * v for k, v in ELFY.items()}},
    "chat": {"smoltalk": .22, "french": .10, "gsm8k": .08, "reading": .15, "fineweb": .04, "finemath": .04, "python": .02,
             **{f"elfy:{k}": .35 * v for k, v in ELFY.items()}},
}
amp = dict(device_type="cuda", dtype=torch.bfloat16)
torch.manual_seed(0); torch.set_float32_matmul_precision("high")


def open_bin(name, valid=False):
    folder, n = ("elfy", name[5:]) if name.startswith("elfy:") else ("elfy" if name == "cosmo" else "elfy3", name)
    path = STORY / f"data/{folder}/{n}{'_valid' if valid else ''}.bin"
    return np.memmap(path, dtype=np.uint16, mode="r") if path.exists() and path.stat().st_size > 2 * (CTX + 2) else None


names = {*MIX["read"], *MIX["chat"]}
data = {n: open_bin(n) for n in names}
missing = [n for n, d in data.items() if d is None]
assert not missing, f"missing training files: {missing}"
valid = {n: open_bin(n, True) for n in names}


def windows(pairs):
    w = torch.from_numpy(np.stack([d[i: i + CTX + 1] for d, i in pairs]).astype(np.int64)).pin_memory().cuda(non_blocking=True)
    return w[:, :-1], w[:, 1:]


def loss_of(net, x, y):
    with torch.autocast(**amp):
        out = net(x)
    return F.cross_entropy(out.float().reshape(-1, SIZE.vocab), y.reshape(-1))


@torch.no_grad()
def test_loss(net):
    per = {}
    for n in ("fineweb", "finemath", "python", "frwiki", "cosmo", "smoltalk", "french", "gsm8k", "reading", "elfy:persona2", "elfy:guide2"):
        v = valid.get(n)
        if v is None:
            continue
        g = np.random.default_rng(1)  # the same windows every time
        per[n] = round(sum(loss_of(net, *windows([(v, g.integers(0, len(v) - CTX - 1)) for _ in range(BATCH)])).item() for _ in range(6)) / 6, 3)
    return per


def save(path, **state):
    torch.save(state, path.with_suffix(".tmp"))
    os.replace(path.with_suffix(".tmp"), path)


net = LM(SIZE).cuda()
matrices = [q for n, q in net.named_parameters() if q.dim() > 1 and n != "tok.weight"]
opts = [torch.optim.Muon(matrices, lr=a.lr, weight_decay=.1, momentum=.95, adjust_lr_fn="match_rms_adamw"),
        torch.optim.AdamW([{"params": [net.tok.weight], "weight_decay": .05}, {"params": [q for q in net.parameters() if q.dim() < 2], "weight_decay": 0}],
                          lr=a.lr, betas=(.9, .95), fused=True)]
step, seen, hours = 0, 0, 0.0
if (RUN / "last.pt").exists():
    ck = torch.load(RUN / "last.pt", weights_only=False)
    net.load_state_dict(ck["model"])
    for o, s in zip(opts, ck["opts"]):
        o.load_state_dict(s)
    step, seen, hours = ck["step"], ck["tokens"], ck["hours"]
    print(f"resuming at step {step:,}, {seen / 1e6:,.0f} M tokens, {hours:.2f} h", flush=True)
else:
    ck = torch.load(START, map_location="cuda", weights_only=True)
    net.load_state_dict(ck["model"])
    (RUN / "start.json").write_text(json.dumps({"start": str(START), "sha256": hashlib.sha256(START.read_bytes()).hexdigest(),
                                               "mix": MIX, "args": vars(a)}, indent=1))
    with open(RUN / "log.jsonl", "a") as f:
        f.write(json.dumps(dict(step=0, phase="start", test=test_loss(net), time=time.strftime("%H:%M"))) + "\n")
rng = np.random.default_rng(step + 7)
total = a.read + a.chat
quick = total < .5
print(f"{net.params:,} parameters | read {a.read} h then chat {a.chat} h | run {a.run}", flush=True)


def checkpoint():
    save(RUN / "last.pt", config=SIZE.__dict__, model=net.state_dict(), opts=[o.state_dict() for o in opts], step=step, tokens=seen, hours=hours)


recent, since, mark, saved = [], time.time(), seen, time.time()
net.train()
while hours < total:
    phase = "read" if hours < a.read else "chat"
    if phase == "chat" and not (RUN / "pre.pt").exists():
        save(RUN / "pre.pt", config=SIZE.__dict__, model=net.state_dict())
    if phase == "read":  # short warm-up (the weights are already trained), then cosine to 12%
        lr = a.lr * min(1, (step + 1) / 300) * (.12 + .88 * .5 * (1 + math.cos(math.pi * hours / a.read)))
    else:
        lr = a.lr * .25 * (.1 + .9 * .5 * (1 + math.cos(math.pi * (hours - a.read) / a.chat)))
    keys, share = list(MIX[phase]), np.array(list(MIX[phase].values()))
    share = share / share.sum()
    for o in opts:
        for g in o.param_groups:
            g["lr"] = lr
        o.zero_grad(set_to_none=True)
    tot, started = 0, time.time()
    for _ in range(ACCUMULATE):
        picked = [data[keys[k]] for k in rng.choice(len(keys), BATCH, p=share)]
        loss = loss_of(net, *windows([(d, rng.integers(0, len(d) - CTX - 1)) for d in picked])) / ACCUMULATE
        loss.backward()
        tot += loss.detach()
        seen += BATCH * CTX
    torch.nn.utils.clip_grad_norm_(net.parameters(), 1.)
    for o in opts:
        o.step()
    step += 1
    recent.append(tot)
    hours += min(time.time() - started, 30) / 3600  # a sleeping computer does not count as training
    end = hours >= total
    if step % (20 if quick else 500) == 0 or end:
        train_loss = torch.stack(recent).mean().item()
        recent = []
        if not math.isfinite(train_loss):
            raise SystemExit("loss is no longer a number; stopping without saving")
        rate = (seen - mark) / (time.time() - since)
        net.eval()
        row = dict(step=step, phase=phase, tokens=seen, hours=round(hours, 2), lr=round(lr, 6), train=round(train_loss, 3),
                   test=test_loss(net), rate=round(rate), time=time.strftime("%H:%M"))
        net.train()
        with open(RUN / "log.jsonl", "a") as f:
            f.write(json.dumps(row) + "\n")
        print(f"{row['time']} | step {step:,} | {phase} | {seen / 1e6:,.0f} M | {hours:.2f} h | {rate:,.0f} tok/s | train {train_loss:.3f}", flush=True)
        since, mark = time.time(), seen
    if time.time() - saved > 600 or end:
        checkpoint()
        saved = time.time()

save(RUN / "final.pt", config=SIZE.__dict__, model=net.state_dict())
print(f"done: {seen / 1e6:,.0f} M tokens in {hours:.2f} h -> {RUN / 'final.pt'}", flush=True)
