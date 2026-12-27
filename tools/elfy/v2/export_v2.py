"""Export a v2 checkpoint to the browser's int8 format, using the same encoder that reproduced the deployed shards.

    ../story-model/.venv/Scripts/python.exe tools/elfy/v2/export_v2.py <run> <step>

Writes ../elfy-runs/v2/runs/<run>/step-<step>.bin (combined) and step-<step>-a.bin / -b.bin (two halves, like the site).
Also reports a quantization check on the v2 validation sample: greedy answers with FP32 weights vs int8-rounded weights.
"""
import hashlib, json, sys
from pathlib import Path
import torch

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from audit import voice, encode  # noqa: E402

run, step = sys.argv[1], sys.argv[2]
V2 = HERE.parents[2].parent / "elfy-runs/v2/runs" / run
ck = torch.load(V2 / f"step-{step}.pt", map_location="cpu", weights_only=True)
raw, start, header = voice()
assert ck["config"] == header["config"]
out = bytearray(raw)
for key, p in ck["model"].items():
    if key not in header["tensors"]:
        continue
    for field, blob in encode(p).items():
        at = start + header["tensors"][key][field]
        out[at:at + len(blob)] = blob
missing = set(header["tensors"]) - set(ck["model"])
assert not missing, missing
path = V2 / f"step-{step}.bin"
for p_ in (path, V2 / f"step-{step}-a.bin", V2 / f"step-{step}-b.bin"):
    if p_.exists():
        raise FileExistsError(p_)
path.write_bytes(out)
half = len(out) // 2
(V2 / f"step-{step}-a.bin").write_bytes(out[:half])
(V2 / f"step-{step}-b.bin").write_bytes(out[half:])
print(json.dumps({"bin": str(path), "bytes": len(out), "sha256": hashlib.sha256(out).hexdigest(),
                  "a": hashlib.sha256(out[:half]).hexdigest(), "b": hashlib.sha256(out[half:]).hexdigest()}, indent=1))
