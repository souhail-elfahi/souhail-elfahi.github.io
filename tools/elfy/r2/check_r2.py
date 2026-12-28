"""Read-only validation. Replay all generators and execute every trusted Python task."""
import sys
sys.dont_write_bytecode = True

import json
from collections import Counter

from tokenizers import Tokenizer

from arithmetic import check_math
from build_r2 import MAX_TOKENS, OUT, TOKENIZER, encode_row, generate, length
from evaluation import Evaluation, digest
from programs import execute


def require(condition, reason):
    if not condition:
        raise ValueError(reason)


def validate_row(row, evaluation, tok):
    require(set(row) == {"messages", "kind", "source"}, "Wrong fields")
    require(isinstance(row["source"], str) and row["source"].strip(), "Missing provenance")
    messages = row["messages"]
    require(isinstance(messages, list) and len(messages) == 2, "Expected two messages")
    for role, msg in zip(("user", "assistant"), messages):
        require(set(msg) == {"role", "content"} and msg["role"] == role, "Wrong message schema")
        require(isinstance(msg["content"], str) and msg["content"].strip(), "Empty content")
        require("<|" not in msg["content"], "Unexpected special token")
    q, a = (m["content"] for m in messages)
    require(length(tok, q, a) <= MAX_TOKENS, "Over token limit")
    require(not evaluation.overlap(q + "\n" + a), "Evaluation overlap")
    if row["kind"] == "math":
        check_math(a)
    return q


def main():
    evaluation = Evaluation()
    tok = Tokenizer.from_file(str(TOKENIZER))
    tok.no_truncation()
    tok.no_padding()
    # Positive controls drawn dynamically from the index. Never enter training.
    for size, blocked in evaluation.blocked.items():
        phrase = " / ".join(min(blocked)).upper()
        require(evaluation.overlap("prefix " + phrase + " suffix"), f"Missed {size}-word control")
    require(not evaluation.overlap("unrelated"), "Short negative control failed")

    # Includes each task's own format checker, fresh math solutions, exact card
    # extraction and regeneration of the decontamination and split decisions.
    expected, manifest, jobs = generate()
    seen = set()
    counts = {}
    for split, rows in expected.items():
        path = OUT / (split + ".jsonl")
        counts[split] = Counter()
        with path.open("rb") as stream:
            for index, (line, reference) in enumerate(zip(stream, rows, strict=True), 1):
                try:
                    row = json.loads(line)
                    q = validate_row(row, evaluation, tok)
                    require(q not in seen, "Duplicate prompt")
                    seen.add(q)
                    require(line == encode_row(reference), "Mismatch with checked generator output")
                    counts[split][row["kind"]] += 1
                except Exception as exc:
                    raise ValueError(f"{path.name}:{index}: {exc}") from exc
        require(digest(path) == manifest["sha256"][path.name], "Wrong data SHA-256")

    require(20000 <= len(seen) <= 40000, "Wrong dataset size")
    require(len(counts["valid"]) == 5 and counts["train"] == Counter(
        {k: 49*n for k, n in counts["valid"].items()}), "Expected 1 in 50 per kind")
    require(json.loads((OUT / "manifest.json").read_bytes()) == manifest, "Manifest mismatch")
    require(len(jobs) == counts["train"]["python"] + counts["valid"]["python"], "Missing executions")
    # Execute only replayed source after the on-disk examples matched it exactly.
    execute(jobs)
    print(f"PASS {len(seen)} chats, {counts['train'].total()} train, {counts['valid'].total()} valid, "
          f"{manifest['token_stats']['max']} tokens max, {len(jobs)} Python executions, "
          f"{manifest['dropped_decontamination']} evaluation overlaps dropped")


if __name__ == "__main__":
    main()
