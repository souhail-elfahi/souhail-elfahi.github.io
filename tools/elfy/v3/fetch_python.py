"""Fetch Python-Edu file contents (SmolLM-Corpus python-edu lists only Software Heritage blob ids).
Keeps int_score >= 4, 300..8000 bytes, mostly-ASCII text. Writes data/raw/python-edu/code.jsonl (resumable)."""
import gzip, json, random, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import pyarrow.parquet as pq
RAW = Path(__file__).parent / "data/raw/python-edu"
OUT = RAW / "code.jsonl"
WANT = int(sys.argv[1]) if len(sys.argv) > 1 else 40000
t = pq.read_table(RAW / "python-edu/train-00000-of-00002.parquet").to_pylist()
rows = [r for r in t if r["int_score"] >= 4 and 300 <= r["length_bytes"] <= 8000]
random.Random(3).shuffle(rows)
done = {json.loads(l)["blob_id"] for l in OUT.open(encoding="utf8")} if OUT.exists() else set()
print(len(rows), "candidates;", len(done), "already fetched", flush=True)
def get(r):
    try:
        raw = urllib.request.urlopen(f"https://softwareheritage.s3.amazonaws.com/content/{r['blob_id']}", timeout=30).read()
        text = gzip.decompress(raw).decode("utf8")
    except Exception:
        return None
    if sum(c.isascii() for c in text) < .98 * len(text):
        return None
    return dict(blob_id=r["blob_id"], repo=r["repo_name"], path=r["path"], text=text)
with OUT.open("a", encoding="utf8") as f, ThreadPoolExecutor(32) as pool:
    n = len(done)
    todo = (r for r in rows if r["blob_id"] not in done)
    while n < WANT:
        batch = [r for _, r in zip(range(2000), todo)]
        if not batch:
            break
        for x in pool.map(get, batch):
            if x:
                f.write(json.dumps(x) + "\n"); n += 1
        f.flush(); print(n, flush=True)
print("done", n, flush=True)
