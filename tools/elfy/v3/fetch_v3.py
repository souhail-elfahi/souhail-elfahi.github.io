"""Priority datasets for Elfy v3 (27 Dec 2026). Pinned revisions; files land in data/raw/<dir>/. Safe to rerun."""
import json, hashlib, sys
from pathlib import Path
from huggingface_hub import hf_hub_download
RAW = Path(__file__).parent / "data/raw"
FILES = [  # (dir, repo, revision, path)
 ("finemath", "HuggingFaceTB/finemath", "e92b25a616738fe95dc186b64dfb19f9c8525594", "finemath-4plus/train-00000-of-00064.parquet"),
 ("finemath", "HuggingFaceTB/finemath", "e92b25a616738fe95dc186b64dfb19f9c8525594", "finemath-4plus/train-00001-of-00064.parquet"),
 ("python-edu", "HuggingFaceTB/smollm-corpus", "3ba9d605774198c5868892d7a8deda78031a781f", "python-edu/train-00000-of-00002.parquet"),
 ("gsm8k", "openai/gsm8k", "740312add88f781978c0658806c59bc2815b9866", "main/train-00000-of-00001.parquet"),
 ("french-instruct", "angeluriot/french_instruct", "41f66b31f4c22737c36aad174be008b570628942", "dataset.parquet"),
 ("smoltalk", "HuggingFaceTB/smoltalk", "5feaf2fd3ffca7c237fc38d1861bc30365d48ffa", "data/smol-constraints/train-00000-of-00001.parquet"),
 ("smoltalk", "HuggingFaceTB/smoltalk", "5feaf2fd3ffca7c237fc38d1861bc30365d48ffa", "data/smol-rewrite/train-00000-of-00001.parquet"),
 ("smoltalk", "HuggingFaceTB/smoltalk", "5feaf2fd3ffca7c237fc38d1861bc30365d48ffa", "data/smol-summarize/train-00000-of-00001.parquet"),
 ("smoltalk", "HuggingFaceTB/smoltalk", "5feaf2fd3ffca7c237fc38d1861bc30365d48ffa", "data/smol-magpie-ultra/train-00000-of-00006.parquet"),
 ("fineweb-edu", "HuggingFaceFW/fineweb-edu", "87f09149ef4734204d70ed1d046ddc9ca3f2b8f9", "sample/10BT/000_00000.parquet"),
]
record = []
for d, repo, rev, path in FILES:
    p = Path(hf_hub_download(repo, path, repo_type="dataset", revision=rev, local_dir=RAW / d))
    h = hashlib.sha256(p.read_bytes()).hexdigest()
    record.append(dict(dir=d, repo=repo, revision=rev, path=path, bytes=p.stat().st_size, sha256=h))
    print("done", d, path, p.stat().st_size, h[:12], flush=True)
(RAW / "fetch_v3.json").write_text(json.dumps(record, indent=1))
