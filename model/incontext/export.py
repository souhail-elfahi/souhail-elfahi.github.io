"""Writes the trained network as 8-bit weights for the browser, with numbers the browser must reproduce.

    python model/incontext/export.py
"""
import base64
import json
from pathlib import Path

import numpy as np
import torch

import prior
import train

OUT = Path(__file__).resolve().parents[2] / "src" / "data" / "incontext.json"

saved = torch.load(train.RUN / "checkpoint.pt")
net = train.Net()
net.load_state_dict(saved["net"])
net.eval()

check = train.batch(torch.Generator().manual_seed(12345), 1024)


def validation():
    with torch.no_grad():
        return sum(train.loss_of(net, *(t[i:i + 256] for t in check[:5])).item() for i in range(0, 1024, 256)) / 4


full = validation()
tensors, restored = {}, {}
for name, t in net.state_dict().items():
    a = t.numpy()
    scale = float(np.abs(a).max()) / 127 or 1.0
    q = np.clip(np.round(a / scale), -127, 127).astype(np.int8)
    tensors[name] = {"shape": list(a.shape), "scale": scale, "data": base64.b64encode(q.tobytes()).decode()}
    restored[name] = torch.from_numpy(q.astype(np.float32) * scale)
net.load_state_dict(restored)
small = validation()

# one fixed task, so the browser code can be compared with this code number for number
xc = torch.tensor([[-0.8, -0.35, -0.1, 0.2, 0.55, 0.9]], dtype=torch.float64)
yc = torch.tensor([[-0.5, -0.4, -0.3, 0.45, 0.5, 0.6]], dtype=torch.float64)
xq = torch.tensor([[-0.6, 0.05, 0.75]], dtype=torch.float64)
mask = torch.ones_like(xc, dtype=torch.bool)
with torch.no_grad():
    probs = net(xc.float(), yc.float(), mask, xq.float()).softmax(-1)[0]
exact, family = prior.bayes(xc, yc, mask, xq)

OUT.write_text(json.dumps({
    "parameters": sum(p.numel() for p in net.parameters()), "steps": saved["step"],
    "dim": train.D, "layers": train.LAYERS, "heads": train.HEADS, "frequencies": train.FREQS,
    "maxPoints": train.MAX_POINTS, "validation": {"float32": full, "int8": small},
    "fixture": {"x": xc[0].tolist(), "y": yc[0].tolist(), "ask": xq[0].tolist(),
                "network": probs.tolist(), "bayes": exact[0].tolist(), "family": family[0].tolist()},
    "tensors": tensors,
}), encoding="utf-8")
print(f"step {saved['step']}: validation {full:.4f}, int8 {small:.4f}, {OUT.stat().st_size / 1024:.0f} kB")
