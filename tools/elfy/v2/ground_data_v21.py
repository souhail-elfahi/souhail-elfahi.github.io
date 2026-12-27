"""v2.1 curriculum: same sources and article splits as v2, three task shapes instead of one.

Motivation (EXPERIMENTS-v2.md, section 3): v2 questions always contained the article title, so the network learned to
match titles, and it never saw a single passage. On Elfy's cards that shortcut picks the wrong card. v2.1 adds:
  B  one longer passage (up to 5 sentences) and a question about a word that appears in ONE of its sentences;
     the target is that sentence. This is sentence selection by content, as needed for a lesson card.
  A' the v2 task, a third of it with a single passage.
  C  abstain when the asked word/entity is not in the notes.
Writes ../elfy-runs/v2/data-v21/{train,valid,test}.jsonl. Splits by title hash, identical to v2.
"""
import hashlib, json, random, re, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import ground_data as g

OUT = g.SITE.parent / "elfy-runs/v2/data-v21"
SIZES = {"train": {"en": 36000, "fr": 30000}, "valid": {"en": 300, "fr": 300}}
ABOUT = {"en": ["What do the notes say about {k}?", "What does it say about {k}?", "Anything about {k}?", "Tell me the part about {k}.",
                "what about {k}", "Which sentence mentions {k}?", "And {k}?", "Explain the bit on {k}."],
         "fr": ["Que disent les notes sur {k} ?", "Et pour {k} ?", "Qu'est-ce qui est dit sur {k} ?", "Parle-moi de la partie sur {k}.",
                "et {k}", "Quelle phrase parle de {k} ?", "Explique le passage sur {k}."]}
STOP = set("about after again also because before being between could during every first other their there these those through under where which while would years "
           "avant apres aussi avec dans depuis entre leurs notamment plusieurs pendant pour selon sont sous était étaient ainsi alors cette comme".split())


def long_lead(text):
    para = text.split("\n\n")[0].strip()
    para = re.sub(r"<ref[^>]*>.*?</ref>|<ref[^>]*/>|\[\d+\]", "", para)
    para = re.sub(r"\s+", " ", para).replace(" .", ".").replace(" ,", ",")
    if len(para) < 160 or "|" in para or "{" in para or "http" in para:
        return None
    sents = [s.strip() for s in g.SENT.split(para) if s.strip()]
    out, words = [], 0
    for s in sents[:5]:
        w = len(s.split())
        if words + w > 110 or w > 45 or w < 5:
            break
        out.append(s)
        words += w
    return out if len(out) >= 3 and all(s.endswith((".", "!", "?")) for s in out) else None


def keyword(sents, k, rng):
    """A word (6+ letters) that appears in sentence k and in no other sentence of the passage."""
    others = {w[:6] for w in g.fold(" ".join(s for i, s in enumerate(sents) if i != k)).split()}
    cands = [w for w in re.findall(r"[^\W\d_]{6,}", sents[k]) if g.fold(w)[:6] not in others and g.fold(w) not in STOP]
    return rng.choice(cands) if cands else None


def pools(lang, blocked):
    f = g.pq.ParquetFile(g.SOURCES[lang])
    short, long_ = {"train": [], "valid": []}, {"train": [], "valid": []}
    for b in f.iter_batches(2048, columns=["title", "text"]):
        for r in b.to_pylist():
            t = r["title"].strip(); ft = g.fold(t)
            if not ft or len(t) > 60 or "(" in t or ":" in t or ft.isdigit() or any(x in ft.split() or x == ft for x in blocked) \
                    or any(len(x) > 5 and x in ft for x in blocked):
                continue
            split = g.split_of(lang, t)
            if split == "test":
                continue
            s = g.lead(r["text"])
            if s and s[0][:1].islower():
                s = [t + " " + s[0]] + s[1:]
            if s and ft.split()[0] in g.fold(s[0]):
                short[split].append((t, s))
            L = long_lead(r["text"])
            if L and L[0][:1].islower():
                L = [t + " " + L[0]] + L[1:]
            if L:
                long_[split].append((t, L))
    return short, long_


def main():
    OUT.mkdir(parents=True, exist_ok=False)
    blocked = g.blocked_terms()
    rng = random.Random(20261228)
    manifest = {"seed": 20261228, "splits": {}}
    data = {lang: pools(lang, blocked) for lang in g.SOURCES}
    for split, sizes in SIZES.items():
        rows = []
        for lang, n in sizes.items():
            short, long_ = data[lang][0][split], data[lang][1][split]
            for _ in range(n):
                r = rng.random()
                if r < .30:  # B: sentence selection by content inside one passage
                    t, s = long_[rng.randrange(len(long_))]
                    k = rng.randrange(len(s))
                    kw = keyword(s, k, rng)
                    if not kw:
                        continue
                    q = rng.choice(ABOUT[lang]).format(k=kw)
                    rows.append({"lang": lang, "kind": "sentence", "title": t, "history": [g.notes([(t, s)]) + "\n\nQuestion: " + q], "answer": s[k]})
                elif r < .40:  # C: a content word that is not in the single passage
                    t, s = long_[rng.randrange(len(long_))]
                    t2, s2 = long_[rng.randrange(len(long_))]
                    kw = keyword(s2, rng.randrange(len(s2)), rng)
                    if not kw or g.fold(kw) in g.fold(" ".join(s)) or t2 == t:
                        continue
                    q = rng.choice(ABOUT[lang]).format(k=kw)
                    rows.append({"lang": lang, "kind": "absent", "title": t, "history": [g.notes([(t, s)]) + "\n\nQuestion: " + q], "answer": g.ABSTAIN[lang]})
                else:  # A': the v2 task; a third with one passage only
                    row = g.make(lang, short, rng, 1)
                    if not row:
                        continue
                    row = row[0]
                    if rng.random() < .33 and row["kind"] != "absent":
                        t = row["title"]
                        body = row["history"][0]
                        keep = [ln for ln in body.split("\n") if ln.startswith("[") and ln.split("] ", 1)[1].startswith(t + ":")]
                        if keep:
                            q = body.split("\n\nQuestion: ")[1]
                            row["history"] = ["Notes:\n[1] " + keep[0].split("] ", 1)[1] + "\n\nQuestion: " + q]
                    rows.append(row)
        rng.shuffle(rows)
        path = OUT / f"{split}.jsonl"
        path.write_text("".join(json.dumps(r, ensure_ascii=False) + "\n" for r in rows), encoding="utf-8")
        manifest["splits"][split] = {"rows": len(rows), "sha256": hashlib.sha256(path.read_bytes()).hexdigest(),
                                     "byKind": {k: sum(r["kind"] == k for r in rows) for k in ("thing", "person", "place", "absent", "sentence")}}
    (OUT / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(manifest, indent=2))


if __name__ == "__main__":
    main()
