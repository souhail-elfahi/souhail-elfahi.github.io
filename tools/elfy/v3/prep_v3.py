"""Elfy v3 training files (27 Dec 2026). Tokenizes the priority datasets with Elfy's own tokenizer into data/elfy3/.

    .venv/Scripts/python.exe -E -s prep_v3.py

Same format as prep_elfy.py: each document starts with <|endoftext|>; chats are <|user|>...<|assistant|>...
One document in a hundred goes to <name>_valid.bin. Any document sharing a run of 8 words with a frozen
evaluation question is dropped (decontamination); counts are recorded in data/elfy3/manifest.json.
"""
import json, re, sys, time
from pathlib import Path
import numpy as np
import pyarrow.parquet as pq
from tokenizers import Tokenizer

ROOT = Path(__file__).resolve().parent
RAW, OUT = ROOT / "data/raw", ROOT / "data/elfy3"
V2 = ROOT.parent / "elfy-runs/v2"
ACC = ROOT.parent / "elfy-acceptance"
tok = Tokenizer.from_file(str(ROOT / "tokenizer-elfy.json"))
END, USER, BOT = "<|endoftext|>", "<|user|>", "<|assistant|>"
end_id = tok.token_to_id(END)
WORD = re.compile(r"[a-zà-ÿ0-9]+")


# ---------- decontamination: every 8-word run of every frozen test question ----------
def strings(x):
    if isinstance(x, str):
        yield x
    elif isinstance(x, list):
        for y in x: yield from strings(y)
    elif isinstance(x, dict):
        for y in x.values(): yield from strings(y)

EVAL_FILES = [ACC / "v3/skills.json", ACC / "v2/grounded-elfy.json", ACC / "v2/recruiter-blind.json",
              ACC / "v2/recruiter-holdout.json", ACC / "voice-tests.json", ACC / "recruiter.json"]
GRAMS, SHORT = set(), set()
for f in EVAL_FILES:
    for s in strings(json.loads(f.read_text(encoding="utf8"))):
        w = WORD.findall(s.lower())
        if len(w) >= 8:
            GRAMS.update(hash(tuple(w[i:i + 8])) for i in range(len(w) - 7))
        elif len(w) >= 4:
            SHORT.add(" ".join(w))
print(f"decontamination: {len(GRAMS):,} 8-grams, {len(SHORT)} short questions", flush=True)


def clean(text, chat=False):
    w = WORD.findall(text.lower())
    if any(hash(tuple(w[i:i + 8])) in GRAMS for i in range(len(w) - 7)):
        return False
    if SHORT:
        joined = " " + " ".join(w) + " "
        if any(" " + q + " " in joined for q in SHORT):
            return False
    return True


# ---------- sources ----------
def parquet(path, column="text", where=None, cols=()):
    for p in sorted(RAW.glob(path)):
        for b in pq.ParquetFile(p).iter_batches(512, columns=[column, *cols]):
            for r in b.to_pylist():
                if where is None or where(r):
                    yield r


def fineweb():
    for r in parquet("fineweb-edu/sample/10BT/*.parquet", where=lambda r: r["score"] >= 3.5, cols=("score",)):
        yield r["text"].strip()


def finemath():
    for r in parquet("finemath/finemath-4plus/*.parquet"):
        yield r["text"].strip()


def python():
    for line in (RAW / "python-edu/code.jsonl").open(encoding="utf8"):
        r = json.loads(line)
        yield f"# {r['path'].lstrip('/')}\n{r['text'].strip()}"


# Articles of the v2 reading test/validation splits stay out of pre-training (Codex review #7).
HELD = {json.loads(l)["title"] for d in ("data", "data-v21") for s in ("test", "valid")
        if (V2 / d / f"{s}.jsonl").exists() for l in (V2 / d / f"{s}.jsonl").open(encoding="utf8")}


def frwiki():
    for r in parquet("wiki-fr/*.parquet", cols=("title",)):
        if r["title"] in HELD:
            continue
        if len(r["text"]) > 400:
            yield r["title"] + "\n\n" + r["text"].strip()


def chat(messages, role="role", content="content", limit=2400):
    # Inference has no system role: the task instruction (e.g. "Rewrite ... concisely") goes into the first user turn.
    # (Fix found by the Codex review, 28 Dec 2026: the first version dropped it.)
    prefix = ""
    if messages and messages[0][role] == "system":
        prefix = messages[0][content].strip() + "\n\n"
        messages = messages[1:]
    if not messages or len(messages) % 2:
        return None
    parts = []
    for i, m in enumerate(messages):
        text = (prefix if i == 0 else "") + m[content].strip()
        if m[role] != ("user" if i % 2 == 0 else "assistant") or not text.strip() or any(t in text for t in (END, USER, BOT)):
            return None
        parts.append((USER if i % 2 == 0 else BOT) + text)
    out = "".join(parts)
    return out if len(out) < limit else None


def smoltalk():
    for sub in ("smol-constraints", "smol-rewrite", "smol-summarize", "smol-magpie-ultra"):
        for r in parquet(f"smoltalk/data/{sub}/*.parquet", column="messages"):
            c = chat(r["messages"])
            if c:
                yield c


# HC3 dropped after review: its card keeps stricter upstream licences (Codex review #12).
FR_KEEP = {"Dolly (translated)", "Aya Dataset", "Open Assistant Conversations FR"}


def french():
    for r in parquet("french-instruct/dataset.parquet", column="conversation", cols=("source", "author", "code", "context")):
        if r["source"] in FR_KEEP and r["author"] == "human" and not r["code"]:
            conv = list(r["conversation"])
            if r["context"] and conv:  # Dolly's passage belongs with the question
                conv[0] = dict(conv[0], text=r["context"].strip() + "\n\n" + conv[0]["text"])
            c = chat(conv, content="text", limit=2000)
            if c:
                yield c


def gsm8k():
    for r in parquet("gsm8k/main/train-*.parquet", column="question", cols=("answer",)):
        steps, _, final = r["answer"].partition("####")
        steps = re.sub(r"<<[^>]*>>", "", steps).strip()
        yield f"{USER}{r['question'].strip()}{BOT}{steps}\nThe answer is {final.strip()}."


def reading():
    # The v2 grounded-reading skill (answer from notes or abstain), kept so v3 doesn't lose it. Train split only.
    for d in ("data", "data-v21"):
        for line in (V2 / d / "train.jsonl").open(encoding="utf8"):
            r = json.loads(line)
            h = r["history"]
            yield "".join((USER if i % 2 == 0 else BOT) + t for i, t in enumerate(h)) + BOT + r["answer"]


SOURCES = {  # name: (documents, token cap, is chat)
    "fineweb": (fineweb, 200e6, False), "finemath": (finemath, 120e6, False), "python": (python, 60e6, False),
    "frwiki": (frwiki, 80e6, False), "smoltalk": (smoltalk, 60e6, True), "french": (french, 25e6, True),
    "gsm8k": (gsm8k, 10e6, True), "reading": (reading, 40e6, True)}

OUT.mkdir(parents=True, exist_ok=True)
manifest = json.loads((OUT / "manifest.json").read_text()) if (OUT / "manifest.json").exists() else {}
only = sys.argv[1:] or list(SOURCES)
t0 = time.time()
for name in only:
    make, cap, is_chat = SOURCES[name]
    files = [open(OUT / f"{name}.bin", "wb"), open(OUT / f"{name}_valid.bin", "wb")]
    counts, docs, dropped, chunk, held = [0, 0], 0, 0, [], []

    def flush(texts, which):
        if texts:
            ids = []
            for e in tok.encode_batch_fast(texts):
                ids.append(end_id); ids += e.ids
            files[which].write(np.array(ids, dtype=np.uint16).tobytes())
            counts[which] += len(ids)

    for text in make():
        if counts[0] >= cap:
            break
        if not clean(text, is_chat):
            dropped += 1
            continue
        docs += 1
        (held if docs % 100 == 0 else chunk).append(text)
        if len(chunk) >= 2000:
            flush(chunk, 0); chunk = []
    flush(chunk, 0); flush(held, 1)
    for f in files:
        f.close()
    manifest[name] = dict(docs=docs, dropped_contaminated=dropped, train_tokens=counts[0], valid_tokens=counts[1])
    (OUT / "manifest.json").write_text(json.dumps(manifest, indent=1))
    print(f"{name}: {docs:,} docs, {counts[0] / 1e6:,.1f} M tokens, dropped {dropped} for overlap with tests, {(time.time() - t0) / 60:.1f} min", flush=True)
