"""Round 2: tokenize Codex's verified Elfy instruction data (data/elfy-r2) into data/elfy/r2.bin + r2_valid.bin.
Same chat format and the same frozen-test decontamination as prep_v3 (8-word runs + short questions)."""
import json, re
from pathlib import Path
import numpy as np
from tokenizers import Tokenizer

ROOT = Path(__file__).resolve().parent
ACC = ROOT.parent / "elfy-acceptance"
tok = Tokenizer.from_file(str(ROOT / "tokenizer-elfy.json"))
END, USER, BOT = "<|endoftext|>", "<|user|>", "<|assistant|>"
end_id = tok.token_to_id(END)
WORD = re.compile(r"[a-zà-ÿ0-9]+")

def strings(x):
    if isinstance(x, str): yield x
    elif isinstance(x, list):
        for y in x: yield from strings(y)
    elif isinstance(x, dict):
        for y in x.values(): yield from strings(y)

GRAMS, SHORT = set(), set()
for f in [ACC / "v3/skills.json", ACC / "v2/grounded-elfy.json", ACC / "v2/recruiter-blind.json",
          ACC / "v2/recruiter-holdout.json", ACC / "voice-tests.json", ACC / "recruiter.json",
          ROOT.parent / "elfy-release/docs/elfy/anchor.json"]:
    for s in strings(json.loads(f.read_text(encoding="utf8"))):
        w = WORD.findall(s.lower())
        if len(w) >= 8: GRAMS.update(tuple(w[i:i + 8]) for i in range(len(w) - 7))
        elif len(w) >= 4: SHORT.add(" ".join(w))

def clean(text):
    w = WORD.findall(text.lower())
    if any(tuple(w[i:i + 8]) in GRAMS for i in range(len(w) - 7)): return False
    joined = " " + " ".join(w) + " "
    return not any(" " + q + " " in joined for q in SHORT)

out = ROOT / "data/elfy"
for split, name in [("train", "r2"), ("valid", "r2_valid")]:
    ids, kept, dropped = [], 0, 0
    for line in (ROOT / f"data/elfy-r2/{split}.jsonl").open(encoding="utf8"):
        m = json.loads(line)["messages"]
        assert [x["role"] for x in m] == ["user", "assistant"] * (len(m) // 2)
        text = "".join((USER if i % 2 == 0 else BOT) + x["content"].strip() for i, x in enumerate(m))
        if any(t in x["content"] for x in m for t in (END, USER, BOT)) or not clean(text):
            dropped += 1; continue
        ids.append(end_id); ids += tok.encode(text).ids; kept += 1
    a = np.array(ids, dtype=np.uint16); assert a.max() < tok.get_vocab_size()
    (out / f"{name}.bin").write_bytes(a.tobytes())
    print(f"{name}: {kept} docs, {len(a):,} tokens, dropped {dropped}")
