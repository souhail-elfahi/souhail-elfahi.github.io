"""A transformer that does regression without being trained on your data.

It reads observed points (x, y) and, for each new x, gives a probability over 96 bins of y. New x
values look only at the observed points, never at each other, and there are no positions, so the
order of the points cannot matter.

    python model/incontext/train.py --steps 20 --bench     # speed
    python model/incontext/train.py --steps 80000          # train (resumes from the checkpoint)
"""
import argparse
import math
import time
from pathlib import Path

import torch
from torch import nn
import torch.nn.functional as F

import prior

HERE = Path(__file__).resolve().parent
RUN = HERE / "run"
D, LAYERS, HEADS, MAX_POINTS, QUERIES, BATCH = 128, 3, 4, 15, 17, 128
FREQS = 6


def features(x):
    k = torch.arange(1, FREQS + 1, dtype=x.dtype) * math.pi
    a = x[..., None] * k
    return torch.cat([x[..., None], a.sin(), a.cos()], -1)


class Block(nn.Module):
    def __init__(self):
        super().__init__()
        self.n1, self.n2 = nn.LayerNorm(D), nn.LayerNorm(D)
        self.qkv, self.out = nn.Linear(D, 3 * D), nn.Linear(D, D)
        self.up, self.down = nn.Linear(D, 2 * D), nn.Linear(2 * D, D)

    def forward(self, x, allow):
        B, T, _ = x.shape
        q, k, v = (t.view(B, T, HEADS, D // HEADS).transpose(1, 2) for t in self.qkv(self.n1(x)).chunk(3, -1))
        y = F.scaled_dot_product_attention(q, k, v, attn_mask=allow)
        x = x + self.out(y.transpose(1, 2).reshape(B, T, D))
        return x + self.down(F.gelu(self.up(self.n2(x))))


class Net(nn.Module):
    def __init__(self):
        super().__init__()
        inputs = 1 + 2 * FREQS + 2  # x features, y, "this y is known"
        self.enter, self.mix = nn.Linear(inputs, D), nn.Linear(D, D)
        self.blocks = nn.ModuleList(Block() for _ in range(LAYERS))
        self.norm, self.head = nn.LayerNorm(D), nn.Linear(D, len(prior.EDGES) - 1)

    def forward(self, xc, yc, mask, xq):
        n, m = xc.shape[1], xq.shape[1]
        known = torch.cat([features(xc), yc[..., None], torch.ones_like(yc)[..., None]], -1)
        asked = torch.cat([features(xq), torch.zeros_like(xq)[..., None], torch.zeros_like(xq)[..., None]], -1)
        x = self.mix(F.gelu(self.enter(torch.cat([known, asked], 1))))
        T = n + m
        # every token may look at the real observed points, and at itself
        allow = torch.cat([mask, torch.zeros_like(xq, dtype=torch.bool)], 1)[:, None, :].expand(-1, T, -1)
        allow = (allow | torch.eye(T, dtype=torch.bool))[:, None]
        for block in self.blocks:
            x = block(x, allow)
        return self.head(self.norm(x[:, n:]))


def batch(generator, size=BATCH):
    """Tasks with 1 to MAX_POINTS observed points (all counts equally often) and 16 questions each."""
    x, y, family = prior.sample(size, MAX_POINTS + QUERIES, generator)
    count = torch.randint(1, MAX_POINTS + 1, (size,), generator=generator)
    mask = torch.arange(MAX_POINTS)[None] < count[:, None]
    return x[:, :MAX_POINTS], y[:, :MAX_POINTS], mask, x[:, MAX_POINTS:], y[:, MAX_POINTS:], family


def loss_of(net, xc, yc, mask, xq, yq):
    logits = net(xc.float(), (yc * mask).float(), mask, xq.float())
    return F.cross_entropy(logits.flatten(0, 1), prior.bins(yq).flatten())


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--steps", type=int, default=80_000)
    ap.add_argument("--threads", type=int, default=6)
    ap.add_argument("--bench", action="store_true")
    a = ap.parse_args()
    torch.set_num_threads(a.threads)
    torch.manual_seed(1)
    net = Net()
    opt = torch.optim.AdamW(net.parameters(), lr=2e-3, weight_decay=0.01, betas=(0.9, 0.98))
    gen, start = torch.Generator().manual_seed(2), 0
    RUN.mkdir(exist_ok=True)
    checkpoint = RUN / "checkpoint.pt"
    if checkpoint.exists() and not a.bench:
        saved = torch.load(checkpoint)
        net.load_state_dict(saved["net"])
        opt.load_state_dict(saved["opt"])
        gen.set_state(saved["gen"])
        start = saved["step"]

    # fixed validation tasks, drawn with their own seed, with the exact answer for each
    check = batch(torch.Generator().manual_seed(12345), 1024)
    with torch.no_grad():
        exact, _ = prior.bayes(check[0], check[1], check[2], check[3])
    floor = prior.nll(exact, check[4]).mean().item()
    print(f"{sum(p.numel() for p in net.parameters()):,} parameters. Exact Bayes on validation: {floor:.4f}", flush=True)

    t0 = time.time()
    for step in range(start + 1, a.steps + 1):
        lr = 2e-3 * min(1.0, step / 1000) * (0.02 + 0.98 * 0.5 * (1 + math.cos(math.pi * step / a.steps)))
        for g in opt.param_groups:
            g["lr"] = lr
        xc, yc, mask, xq, yq, _ = batch(gen)
        loss = loss_of(net, xc, yc, mask, xq, yq)
        opt.zero_grad(set_to_none=True)
        loss.backward()
        torch.nn.utils.clip_grad_norm_(net.parameters(), 1.0)
        opt.step()
        if a.bench and step == a.steps:
            print(f"{(time.time() - t0) / (step - start):.3f} s per step")
            return
        if step % 1000 == 0 or step == a.steps:
            with torch.no_grad():
                v = sum(loss_of(net, *(t[i:i + 256] for t in check[:5])).item() for i in range(0, 1024, 256)) / 4
            print(f"step {step}  loss {v:.4f}  gap to Bayes {v - floor:.4f}  {(time.time() - t0) / 60:.0f} min", flush=True)
            torch.save({"net": net.state_dict(), "opt": opt.state_dict(), "gen": gen.get_state(), "step": step}, checkpoint)


if __name__ == "__main__":
    main()
