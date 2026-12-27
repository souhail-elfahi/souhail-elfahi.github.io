"""Export any checkpoint to the browser's int8 format with the encoder that reproduced the deployed shards.

    ../story-model/.venv/Scripts/python.exe tools/elfy/v3/export_v3.py <checkpoint.pt>     # writes <checkpoint>.bin, -a.bin, -b.bin
"""
import hashlib, json, sys
from pathlib import Path
import torch
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from audit import voice, encode  # noqa: E402

src = Path(sys.argv[1])
ck = torch.load(src, map_location="cpu", weights_only=False)
raw, start, header = voice()
assert dict(ck["config"]) == header["config"], (ck["config"], header["config"])
out = bytearray(raw)
for key, p in ck["model"].items():
    if key in header["tensors"]:
        for field, blob in encode(p.float()).items():
            at = start + header["tensors"][key][field]
            out[at:at + len(blob)] = blob
assert not set(header["tensors"]) - set(ck["model"])
paths = [src.with_suffix(".bin"), src.with_name(src.stem + "-a.bin"), src.with_name(src.stem + "-b.bin")]
for q in paths:
    if q.exists():
        raise FileExistsError(q)
half = len(out) // 2
for q, b in zip(paths, (out, out[:half], out[half:])):
    q.write_bytes(b)
print(json.dumps({"bin": str(paths[0]), "sha256": hashlib.sha256(out).hexdigest()}))
