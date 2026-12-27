"""Export a checkpoint to the browser's combined int8 file and two shards."""
import hashlib, json, sys
from pathlib import Path
import torch
from skills_eval import SITE, digest


def render(ck, raw, start, header, encode):
    if ck["config"] != header["config"] or ck["model"].keys() != header["tensors"].keys():
        raise ValueError("model and browser header differ")
    out = bytearray(raw)
    ranges = []
    for key, p in ck["model"].items():
        spec = header["tensors"][key]
        if list(p.shape) != spec["shape"] or not torch.isfinite(p).all():
            raise ValueError(f"invalid tensor {key}")
        for field, blob in encode(p.float()).items():
            at = start + spec[field]
            ranges.append((at, at + len(blob)))
            out[at:at + len(blob)] = blob
    cursor = start
    for at, end in sorted(ranges):
        if at != cursor:
            raise ValueError("overlap or gap in browser weights")
        cursor = end
    if cursor != len(raw):
        raise ValueError("unexpected export length")
    return out


def publish(src, out):
    combined = src.with_suffix(".bin")
    half = len(out) // 2
    parts = [(src.with_name(src.stem + "-a.bin"), out[:half]),
             (src.with_name(src.stem + "-b.bin"), out[half:]), (combined, out)]
    for path, blob in parts:
        if path.exists() and digest(path) != hashlib.sha256(blob).hexdigest():
            raise FileExistsError(f"conflicting export {path}")
    for path, blob in parts:
        if not path.exists():
            tmp = path.with_suffix(".bin.tmp")
            tmp.write_bytes(blob)
            tmp.replace(path)
    return combined


def export(src):
    sys.path.insert(0, str(SITE / "tools/elfy"))
    from audit import voice, encode
    ck = torch.load(src, map_location="cpu", weights_only=True)
    raw, start, header = voice()
    tokenizer = json.loads((SITE.parent / "story-model/tokenizer-elfy.json").read_bytes())["model"]
    merges = [" ".join(x) if isinstance(x, list) else x for x in tokenizer["merges"]]
    if (header["vocab"] != tokenizer["vocab"] or header["merges"] != merges or
            header["special"] != dict(end=0, user=1, assistant=2)):
        raise ValueError("browser tokenizer differs")
    out = render(ck, raw, start, header, encode)
    path = publish(src, out)
    print(json.dumps({"bin": str(path), "sha256": hashlib.sha256(out).hexdigest()}))


if __name__ == "__main__":
    export(Path(sys.argv[1]))
