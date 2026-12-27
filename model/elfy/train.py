"""Train and export the local portfolio reader. Run with python model/elfy/train.py."""
from collections import Counter
from pathlib import Path
import json
import math
import time
import random

import numpy as np
import torch
from torch import nn
import torch.nn.functional as F

from questions import corpus, words

ROOT = Path(__file__).resolve().parents[2]
SEED, CTX, D, H, L, VOCAB = 61, 16, 160, 4, 3, 2320
MAX_PARTS, BATCH, EPOCHS = 24, 128, 9
DEVICE = "cuda" if torch.cuda.is_available() else "cpu"


class Block(nn.Module):
    def __init__(self):
        super().__init__()
        self.n1, self.n2 = nn.LayerNorm(D), nn.LayerNorm(D)
        self.qkv, self.out = nn.Linear(D, 3*D), nn.Linear(D, D)
        self.up, self.down = nn.Linear(D, 2*D), nn.Linear(2*D, D)

    def forward(self, x):
        b, t, _ = x.shape
        q, k, v = (p.view(b, t, H, D//H).transpose(1, 2) for p in self.qkv(self.n1(x)).chunk(3, -1))
        a = F.scaled_dot_product_attention(q, k, v, is_causal=True)
        x = x + self.out(a.transpose(1, 2).reshape(b, t, D))
        return x + self.down(F.relu(self.up(self.n2(x))))


class Reader(nn.Module):
    def __init__(self, vocab, labels):
        super().__init__()
        self.tok, self.pos = nn.Embedding(vocab, D), nn.Embedding(CTX, D)
        self.blocks = nn.Sequential(*(Block() for _ in range(L)))
        self.norm, self.head = nn.LayerNorm(D), nn.Linear(D, labels)
        nn.init.normal_(self.tok.weight, std=.06)
        nn.init.normal_(self.pos.weight, std=.025)

    def forward(self, ids):
        valid = (ids >= 0).unsqueeze(-1)
        parts = self.tok(ids.clamp_min(0)) * valid
        x = F.dropout(parts, .18, self.training).sum(2) / valid.sum(2).sqrt()
        x = x + self.pos.weight
        return self.head(self.norm(self.blocks(x)[:, -1]))


def grams(w):
    s = "^" + w + "$"
    return ["#" + s[i:i+3] for i in range(len(w))]


def vocabulary(data):
    freq = Counter(w for row in data for w in row)
    counts = Counter()
    for w, n in freq.items():
        for gram in grams(w):
            counts[gram] += n
    vocab = ["[pad]", "[read]", "[unk]"] + sorted(freq)
    return vocab + [g for g, _ in counts.most_common(VOCAB - len(vocab))]


def encode(row, index):
    # One word per slot up to 15, then group adjacent words across the full question.
    slots = [[] for _ in range(CTX)]
    for i, word in enumerate(row):
        pieces = [index[g] for g in grams(word) if g in index]
        if word in index:
            pieces = [index[word]] * 2 + pieces
        slots[i * (CTX-1) // max(len(row), CTX-1)].extend(pieces or [index["[unk]"]])
    slots[-1] = [index["[read]"]]
    return [((s or [index["[pad]"]]) + [-1] * MAX_PARTS)[:MAX_PARTS] for s in slots]


def train():
    start = time.time()
    torch.manual_seed(SEED)
    torch.set_num_threads(4)
    rng = random.Random(SEED)
    data = corpus(SEED)
    vocab = vocabulary(data)
    labels = sorted(set(k for row in data.values() for k in row))
    index = {w: i for i, w in enumerate(vocab)}
    # Corrupt a subset of content words. The originals remain in the other epochs.
    def noisy(row):
        out = []
        for w in row:
            if len(w) > 4 and rng.random() < .2:
                i = rng.randrange(1, len(w)-1)
                w = w[:i] + w[i+1:]
            elif rng.random() < .045:
                w = "?"
            out.append(w)
        return out
    inputs = torch.tensor([encode(q, index) for q in data], device=DEVICE)
    altered = torch.tensor([encode(noisy(q), index) for q in data], device=DEVICE)
    target = torch.tensor([[float(k in y) for k in labels] for y in data.values()], device=DEVICE)
    net = Reader(len(vocab), len(labels)).to(DEVICE)
    steps = math.ceil(len(data)/BATCH) * EPOCHS
    optimizer = torch.optim.AdamW(net.parameters(), weight_decay=.02, fused=DEVICE == "cuda")
    scheduler = torch.optim.lr_scheduler.OneCycleLR(optimizer, .0015, total_steps=steps, pct_start=.1)
    def loss(x, y):
        return F.binary_cross_entropy_with_logits(net(x), y, pos_weight=y.new_full((len(labels),), 5.))
    history = []
    print(DEVICE, len(vocab), labels, len(data), steps, sum(p.numel() for p in net.parameters()), flush=True)
    for epoch in range(EPOCHS):
        total = 0
        for perm in torch.randperm(len(data), device=DEVICE).split(BATCH):
            x = torch.where(torch.rand((len(perm), 1, 1), device=DEVICE) < .32, altered[perm], inputs[perm])
            with torch.autocast(device_type=DEVICE, dtype=torch.bfloat16, enabled=DEVICE == "cuda"):
                objective = loss(x, target[perm])
            optimizer.zero_grad(set_to_none=True)
            objective.backward()
            nn.utils.clip_grad_norm_(net.parameters(), 1.)
            optimizer.step()
            scheduler.step()
            total += objective.detach() * len(perm)
        history.append(round(total.item()/len(data), 6))
        print(epoch + 1, history[-1], round(time.time()-start, 1), flush=True)

    with torch.no_grad():
        net.eval()
        weights, shapes = bytearray(), []
        breakdown = Counter()
        for name, p in net.named_parameters():
            scale = p.abs().max().item()/127
            raw = (p / scale).round().clamp(-127, 127).to(torch.int8)
            weights.extend(raw.cpu().numpy().tobytes())
            shapes.append([name, list(p.shape), scale])
            breakdown[name.partition(".")[0]] += p.numel()
            p.copy_(raw.float() * scale)
        # Compare the browser with the *shipped* weights, including dense, short and OOV inputs.
        probes = ["hey", "lasso", "compare the tools for insurance and stagehunt", "les sinistres",
                  "chno howa stagehunt", "what does he study", "xyzzy", "tech stack", "salary",
                  "how many claims lack amounts", "who trained you", "how were the jobs scored",
                  "i am curious about the method he used for the insurance project and what the key limitations were"]
        sample = torch.tensor([encode(words(q), index) for q in probes], device=DEVICE)
        reference = dict(zip(probes, np.round(net(sample).cpu().numpy().astype(float), 5).tolist()))
        meta = dict(L=L, H=H, D=D, CTX=CTX, maxParts=MAX_PARTS, vocab=vocab, labels=labels, shapes=shapes,
                    params=len(weights), breakdown=breakdown, examples=len(data), steps=steps, history=history)
        (ROOT / "src/llm/reader.json").write_text(json.dumps(meta, separators=(",", ":")), encoding="utf8")
        (ROOT / "src/llm/elfy.bin").write_bytes(weights)
        (ROOT / "tests/elfy-reference.json").write_text(json.dumps(reference, indent=2), encoding="utf8")
        print(breakdown, "exported", round(time.time()-start, 1), flush=True)
        # Same ground as the Lab, measured on this checkpoint and a fixed training minibatch.
        base = [p.clone() for p in net.parameters()]
        def direction():
            r = [torch.randn_like(p) for p in base]
            return [v * p.norm()/v.norm() if p.dim() > 1 else v*0 for v, p in zip(r, base)]
        a, b = direction(), direction()
        subset = torch.linspace(0, len(data)-1, 96, device=DEVICE).long()
        xs, ys = inputs[subset], target[subset]
        grid = torch.empty(32, 32, device=DEVICE)
        for i, u in enumerate(np.linspace(-1., 1., 32)):
            for j, v in enumerate(np.linspace(-1., 1., 32)):
                for p, p0, da, db in zip(net.parameters(), base, a, b):
                    p.copy_(p0 + float(u)*da + float(v)*db)
                grid[i, j] = loss(xs, ys)
        (ROOT / "src/llm/land.json").write_text(json.dumps(np.round(grid.cpu().numpy().astype(float), 7).tolist()), encoding="utf8")
        print("done", round(time.time()-start, 1), flush=True)


if __name__ == "__main__":
    train()
