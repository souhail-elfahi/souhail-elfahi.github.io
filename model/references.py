"""Runs the exported weights in PyTorch on several contexts, temperatures and attention biases, and
saves the logits that tests/science.test.mjs compares the browser port with. Nothing is typed by hand.

    pip install torch numpy
    python model/references.py       # writes tests/fixtures/pytorch.json
"""
import base64, json, math
from pathlib import Path
import numpy as np, torch
from net import CTX, Net

ROOT = Path(__file__).resolve().parent.parent
m = json.loads((ROOT / "src/data/model.json").read_text(encoding="utf8"))
raw, at = np.frombuffer(base64.b64decode(m["weights"]), "<f2"), 0
net, params = Net(len(m["vocab"])), {}
for name, shape in m["shapes"]:
    n = math.prod(shape)
    params[name] = torch.tensor(raw[at:at + n].astype("f4").reshape(shape)); at += n
net.load_state_dict(params)
words = (ROOT / "model/corpus.txt").read_text(encoding="utf8").split()
lab = "for the best prediction rather than the true model . ridge doesn't select at all .".split()
contexts = [lab] + [words[i:i + CTX] for i in (0, 40, 173, 301, 455, 580)]
cases = []
with torch.no_grad():
    for c in contexts:
        ids = [m["vocab"].index(w) for w in c]
        for tau, strength, j0 in ((1, 0, 8), (1, 1, 8), (1, 2, 8), (1, 3, 8), (1, 3, 0), (1, 3, 15), (.5, 1.5, 4), (2, 0, 8), (2, 3, 11)):
            bias = torch.tensor([strength * math.exp(-(j - j0) ** 2 / 3) for j in range(CTX)])
            logits = net(torch.tensor([ids]), bias, tau)[0, -1]
            cases.append(dict(ids=ids, tau=tau, strength=strength, selected=j0, logits=[round(v, 5) for v in logits.tolist()]))
out = dict(source=f"model/references.py, PyTorch {torch.__version__}, CPU, float32", cases=cases)
(ROOT / "tests/fixtures/pytorch.json").write_text(json.dumps(out, separators=(",", ":")))
print(len(cases), "cases")
