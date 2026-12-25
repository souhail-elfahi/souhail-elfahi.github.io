"""Trains the small transformer drawn on the home page, then exports it for the browser.

3 layers, 4 heads, 32 dimensions, context of 16 words. It learns model/corpus.txt, the text of this
site, and nothing else. It memorises: there is no held-out set and no claim of generalisation.

    pip install torch numpy
    python model/train.py            # writes src/data/model.json
"""
import base64, json, math
from pathlib import Path
import numpy as np, torch
import torch.nn as nn, torch.nn.functional as F

ROOT = Path(__file__).resolve().parent.parent
L, H, D, CTX = 3, 4, 32, 16
torch.manual_seed(42); torch.set_num_threads(4)

words = (ROOT / "model/corpus.txt").read_text(encoding="utf8").split()
vocab = sorted(set(words))
ids = torch.tensor([vocab.index(w) for w in words])
V = len(vocab)


class Block(nn.Module):
    def __init__(self):
        super().__init__()
        self.n1, self.n2 = nn.LayerNorm(D), nn.LayerNorm(D)
        self.qkv, self.out = nn.Linear(D, 3 * D), nn.Linear(D, D)
        self.up, self.down = nn.Linear(D, 2 * D), nn.Linear(2 * D, D)

    def forward(self, x):
        B, T, _ = x.shape
        q, k, v = (t.view(B, T, H, D // H).transpose(1, 2) for t in self.qkv(self.n1(x)).chunk(3, -1))
        score = q @ k.transpose(-1, -2) / math.sqrt(D // H)
        score = score.masked_fill(torch.ones(T, T, dtype=torch.bool).triu(1), -math.inf)
        x = x + self.out((score.softmax(-1) @ v).transpose(1, 2).reshape(B, T, D))
        return x + self.down(F.relu(self.up(self.n2(x))))


class Net(nn.Module):
    def __init__(self):
        super().__init__()
        self.tok, self.pos = nn.Embedding(V, D), nn.Embedding(CTX, D)
        self.blocks, self.norm = nn.ModuleList(Block() for _ in range(L)), nn.LayerNorm(D)
        nn.init.normal_(self.tok.weight, std=.05); nn.init.normal_(self.pos.weight, std=.05)

    def forward(self, i):
        x = self.tok(i) + self.pos.weight[: i.shape[1]]
        for b in self.blocks:
            x = b(x)
        return self.norm(x) @ self.tok.weight.T  # input and output embeddings are shared


net = Net()
windows = ids.unfold(0, CTX + 1, 1)
loss_of = lambda w: F.cross_entropy(net(w[:, :-1]).reshape(-1, V), w[:, 1:].reshape(-1))
STEPS = 2500
opt = torch.optim.AdamW(net.parameters(), lr=4e-3, weight_decay=.01)
sched = torch.optim.lr_scheduler.OneCycleLR(opt, 6e-3, total_steps=STEPS, pct_start=.1)
history = []
for s in range(STEPS):
    loss = loss_of(windows[torch.randint(len(windows), (48,))])
    opt.zero_grad(); loss.backward(); nn.utils.clip_grad_norm_(net.parameters(), 1.); opt.step(); sched.step()
    if s % 25 == 0:
        history.append(round(loss.item(), 3))

# The browser gets half-precision weights, so everything below is measured on those.
with torch.no_grad():
    for p in net.parameters():
        p.copy_(p.half().float())
    final = loss_of(windows).item()
    top1 = (net(windows[:, :-1]).argmax(-1)[:, -1] == windows[:, -1]).float().mean().item()

    # Loss around the trained weights, along two random directions scaled tensor by tensor (Li et al., 2018).
    base = [p.clone() for p in net.parameters()]
    def direction():
        d = [torch.randn_like(p) for p in base]
        return [v * p.norm() / v.norm() if p.dim() > 1 else v * 0 for v, p in zip(d, base)]
    a, b = direction(), direction()
    N, SPAN = 32, 1.0
    axis = torch.linspace(-SPAN, SPAN, N)
    sub, land = windows[::4], np.zeros((N, N))
    for i, u in enumerate(axis):
        for j, v in enumerate(axis):
            for p, o, da, db in zip(net.parameters(), base, a, b):
                p.copy_(o + u * da + v * db)
            land[i, j] = loss_of(sub).item()
    for p, o in zip(net.parameters(), base):
        p.copy_(o)

    probe = windows[40:41, :-1]
    reference = net(probe)[0, -1]

blob = b"".join(p.detach().numpy().astype("<f2").tobytes() for p in net.parameters())
shapes = [[n, list(p.shape)] for n, p in net.named_parameters()]
params = sum(p.numel() for p in net.parameters())
(ROOT / "src/data/model.json").write_text(json.dumps(dict(
    L=L, H=H, D=D, CTX=CTX, vocab=vocab, shapes=shapes, params=params, words=len(words), steps=STEPS,
    loss=round(final, 3), top1=round(top1, 3), history=history, land=[[round(float(x), 3) for x in r] for r in land],
    probe=probe[0].tolist(), reference=[round(x, 4) for x in reference.tolist()],
    weights=base64.b64encode(blob).decode())), encoding="utf8")
print(dict(V=V, words=len(words), params=params, loss=final, top1=top1, land=(land.min(), land.max())))
