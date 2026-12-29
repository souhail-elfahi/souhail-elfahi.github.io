"""Fresh test tasks, never used in training or validation, for tools/incontext-evaluate.mjs.

    python model/incontext/tasks.py
"""
import json

import torch

import prior
import train

g = torch.Generator().manual_seed(2026)
out = {"inside": [], "outside": []}
for n in (2, 4, 8, 15):
    x, y, family = prior.sample(500, n + 16, g)
    for i in range(500):
        out["inside"].append({"n": n, "family": prior.FAMILIES[int(family[i])],
                              "x": x[i, :n].tolist(), "y": y[i, :n].tolist(),
                              "ask": x[i, n:].tolist(), "truth": y[i, n:].tolist()})

# curves the training world does not contain
shapes = {
    "sharp V": lambda x, a: 1.6 * a * x.abs() - 0.8,
    "narrow spike": lambda x, a: 1.2 * a * torch.exp(-(x / 0.08) ** 2),
    "saturating": lambda x, a: a * torch.tanh(6 * x),
}
for name, f in shapes.items():
    for _ in range(300):
        x = torch.rand(8 + 16, dtype=torch.float64, generator=g) * 2 - 1
        a = 0.6 + 0.4 * torch.rand(1, dtype=torch.float64, generator=g)
        y = f(x, a) + 0.1 * torch.randn(len(x), dtype=torch.float64, generator=g)
        out["outside"].append({"n": 8, "family": name, "x": x[:8].tolist(), "y": y[:8].tolist(),
                               "ask": x[8:].tolist(), "truth": y[8:].tolist()})

(train.RUN / "tasks.json").write_text(json.dumps(out))
print(len(out["inside"]), "inside,", len(out["outside"]), "outside")
