"""The transformer: 3 pre-norm decoder layers, 4 heads, 32 dimensions, a context of 16 words.

`bias` (one number per position) is added to every attention score before the softmax and `tau`
divides the scores. Training uses neither. They exist so the browser experiment can be checked."""
import math
import torch, torch.nn as nn, torch.nn.functional as F

L, H, D, CTX = 3, 4, 32, 16


class Block(nn.Module):
    def __init__(self):
        super().__init__()
        self.n1, self.n2 = nn.LayerNorm(D), nn.LayerNorm(D)
        self.qkv, self.out = nn.Linear(D, 3 * D), nn.Linear(D, D)
        self.up, self.down = nn.Linear(D, 2 * D), nn.Linear(2 * D, D)

    def forward(self, x, bias=None, tau=1.0):
        B, T, _ = x.shape
        q, k, v = (t.view(B, T, H, D // H).transpose(1, 2) for t in self.qkv(self.n1(x)).chunk(3, -1))
        score = q @ k.transpose(-1, -2) / math.sqrt(D // H)
        if bias is not None:
            score = score + bias
        score = score / tau
        score = score.masked_fill(torch.ones(T, T, dtype=torch.bool).triu(1), -math.inf)
        x = x + self.out((score.softmax(-1) @ v).transpose(1, 2).reshape(B, T, D))
        return x + self.down(F.relu(self.up(self.n2(x))))


class Net(nn.Module):
    def __init__(self, vocab_size):
        super().__init__()
        self.tok, self.pos = nn.Embedding(vocab_size, D), nn.Embedding(CTX, D)
        self.blocks, self.norm = nn.ModuleList(Block() for _ in range(L)), nn.LayerNorm(D)
        nn.init.normal_(self.tok.weight, std=.05); nn.init.normal_(self.pos.weight, std=.05)

    def forward(self, i, bias=None, tau=1.0):
        x = self.tok(i) + self.pos.weight[: i.shape[1]]
        for b in self.blocks:
            x = b(x, bias, tau)
        return self.norm(x) @ self.tok.weight.T  # input and output embeddings are shared
