"""Build round 2 locally with the story-model interpreter. No model weights needed."""
import sys
sys.dont_write_bytecode = True

import hashlib
import json
import random
from collections import Counter
from pathlib import Path

from tokenizers import Tokenizer

from arithmetic import math_examples
from bilingual import bilingual
from evaluation import EXPECTED, PROJECTS, SITE, Evaluation, digest, words
from formats import formats
from portfolio import FACTS, NOTES, portfolio
from programs import execute, programs

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[2] / "data/elfy-r2"
TOKENIZER = PROJECTS / "story-model/tokenizer-elfy.json"
GENERATORS = {"portfolio": lambda rng: portfolio(SITE), "bilingual": bilingual,
              "format": formats, "math": math_examples, "python": programs}
SEEDS = dict(portfolio=981, bilingual=982, format=983, math=984, python=985, split=986)
PER_KIND = 4500
MAX_TOKENS = 480
END = "<|endoftext|>"


def encode_row(row):
    return (json.dumps(row, ensure_ascii=False, separators=(",", ":")) + "\n").encode()


def length(tok, q, a):
    return len(tok.encode(f"{END}<|user|>{q}<|assistant|>{a}{END}").ids)


def stats(values):
    ordered = sorted(values)
    return dict(min=ordered[0], median=ordered[len(values)//2], p95=ordered[len(values)*95//100],
                max=ordered[-1], total=sum(values), mean=round(sum(values)/len(values), 3))


def generate():
    evaluation = Evaluation()
    tok = Tokenizer.from_file(str(TOKENIZER))
    tok.no_truncation()
    tok.no_padding()
    split_rng = random.Random(SEEDS["split"])
    splits = {"train": [], "valid": []}
    drops, lengths, seen, jobs = {}, {}, set(), []
    for kind, factory in GENERATORS.items():
        rng = random.Random(SEEDS[kind])
        candidates = list(factory(rng))
        rng.shuffle(candidates)
        accepted = []
        counts = Counter(eight_gram=0, question_4_to_7=0, duplicate=0, too_long=0, surplus=0)
        for q, a, source, *test in candidates:
            conflict = evaluation.overlap(q + "\n" + a)
            if conflict:
                counts[conflict] += 1
                continue
            # Different prompt wrappers around identical Python tasks count once.
            key = words(q)
            if kind == "python":
                key = ("python", test[0][1] if test[0][0] is None else a)
            if key in seen:
                counts["duplicate"] += 1
                continue
            seen.add(key)
            n = length(tok, q, a)
            if n > MAX_TOKENS:
                counts["too_long"] += 1
                continue
            row = {"messages": [{"role": "user", "content": q}, {"role": "assistant", "content": a}],
                   "kind": kind, "source": source}
            accepted.append((row, n, test))
        if len(accepted) < PER_KIND:
            raise ValueError(f"{kind}: {len(accepted)} usable, {counts}")
        counts["surplus"] = len(accepted) - PER_KIND
        drops[kind] = dict(counts)
        lengths[kind] = []
        for i, (row, n, test) in enumerate(accepted[:PER_KIND]):
            splits["valid" if i % 50 == 49 else "train"].append(row)
            lengths[kind].append(n)
            if test:
                jobs.append((row["messages"][1]["content"], test[0]))

    for rows in splits.values():
        split_rng.shuffle(rows)
    manifest = {
        "seeds": SEEDS, "eval_sha256": EXPECTED, "evaluation_files": evaluation.hashes,
        "evaluation_questions": evaluation.counts,
        "source_sha256": {file: digest(SITE / file) for file in (FACTS, NOTES)},
        "tokenizer_sha256": digest(TOKENIZER),
        "script_sha256": {f.name: digest(f) for f in sorted(HERE.glob("*.py"))},
        "counts": {kind: len(ns) for kind, ns in lengths.items()},
        "split_counts": {name: dict(Counter(r["kind"] for r in rows)) for name, rows in splits.items()},
        "total": sum(map(len, splits.values())),
        "token_limit": MAX_TOKENS, "token_stats": stats(sum(lengths.values(), [])),
        "token_stats_by_kind": {kind: stats(ns) for kind, ns in lengths.items()},
        "token_format": f"{END}<|user|>{{user}}<|assistant|>{{assistant}}{END}",
        "dropped": drops,
        "dropped_decontamination": sum(d["eight_gram"] + d["question_4_to_7"] for d in drops.values()),
        "python_verified": len(jobs),
        "sha256": {name + ".jsonl": hashlib.sha256(b"".join(map(encode_row, rows))).hexdigest()
                   for name, rows in splits.items()},
    }
    return splits, manifest, jobs


if __name__ == "__main__":
    splits, manifest, jobs = generate()
    execute(jobs)
    OUT.mkdir(parents=True, exist_ok=True)
    for name, rows in splits.items():
        (OUT / f"{name}.jsonl").write_bytes(b"".join(map(encode_row, rows)))
    (OUT / "manifest.json").write_bytes((json.dumps(manifest, indent=2, sort_keys=True) + "\n").encode())
    print(manifest["counts"], manifest["token_stats"], manifest["dropped"])
