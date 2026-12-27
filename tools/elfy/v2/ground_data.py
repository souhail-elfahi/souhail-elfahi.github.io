"""v2 curriculum: read the notes, answer the question, or say the notes do not cover it.

Builds train/valid/test JSONL under ../elfy-runs/v2/data from Wikipedia leads (Simple English, local copy
used in the original pre-training, and one pinned French shard). Splits are by article, decided by a hash of
the title, so no article (and no target sentence) appears in two splits. Elfy's own lesson cards and notes are
NEVER used here: they are kept for the transfer test in elfy-acceptance/v2/grounded-elfy.json.

    ../story-model/.venv/Scripts/python.exe tools/elfy/v2/ground_data.py
"""
import hashlib, json, random, re, sys, unicodedata
from pathlib import Path
import pyarrow.parquet as pq

SITE = Path(__file__).resolve().parents[3]
ROOT = SITE.parent / "story-model"
OUT = SITE.parent / "elfy-runs/v2/data"
SOURCES = {
    "en": ROOT / "data/raw/wiki-simple/train-00000-of-00001.parquet",
    "fr": ROOT / "data/raw/wiki-fr/train-00004-of-00017.parquet",
}
SIZES = {"train": {"en": 36000, "fr": 30000}, "valid": {"en": 300, "fr": 300}, "test": {"en": 300, "fr": 300}}
ABSTAIN = {"en": "My notes don't cover that, so I won't guess.",
           "fr": "Mes notes n'en parlent pas, donc je préfère ne pas deviner."}
ASK = {
    "en": {"thing": ["What is {t}?", "Tell me about {t}.", "What do the notes say about {t}?", "Can you explain {t}?",
                     "Give me a short description of {t}.", "{t}: what is it?", "Describe {t} briefly.", "what's {t}",
                     "I keep hearing about {t}. What is it?", "Quick question: what is {t}?"],
           "person": ["Who was {t}?", "Who is {t}?", "Tell me about {t}.", "What do the notes say about {t}?", "who was {t}"],
           "place": ["Where is {t}?", "Where can I find {t}?", "What is {t} and where is it?", "where is {t}"]},
    "fr": {"thing": ["Qu'est-ce que {t} ?", "Parle-moi de {t}.", "Que disent les notes sur {t} ?", "Tu peux m'expliquer {t} ?",
                     "Décris {t} en bref.", "{t}, c'est quoi ?", "c'est quoi {t}", "J'entends parler de {t}. Qu'est-ce que c'est ?"],
           "person": ["Qui était {t} ?", "Qui est {t} ?", "Parle-moi de {t}.", "Que disent les notes sur {t} ?", "qui est {t}"],
           "place": ["Où se trouve {t} ?", "Où est {t} ?", "{t}, c'est où ?", "ou se trouve {t}"]},
}
PERSON = {"en": re.compile(r"\((?:born|[^)]*\b1[0-9]{3}\b)|\bwas an? (?:[A-Z][a-z]+ )?(?:actor|actress|singer|politician|writer|player|footballer|painter|poet|composer|scientist|king|queen|musician)"),
          "fr": re.compile(r"\(né|\(née|\best une? (?:[a-zé]+ )?(?:acteur|actrice|chanteu|homme politique|femme politique|écrivain|joueu|footballeur|peintre|poète|compositeur|scientifique|roi|reine|musicien)")}
PLACE = {"en": re.compile(r"\bis an? (?:[a-z]+ )?(?:city|town|village|commune|municipality|river|country|region|island|county|district) (?:in|of)\b"),
         "fr": re.compile(r"\best une? (?:[a-zé]+ )?(?:commune|ville|village|localité|rivière|fleuve|pays|région|île|département) (?:française |)(?:de|du|d'|des|en|située)")}


def fold(s):
    return " ".join(re.findall(r"[a-z0-9]+", unicodedata.normalize("NFKD", s.casefold()).encode("ascii", "ignore").decode()))


def blocked_terms():
    """Anything Elfy's own cards talk about stays out of the curriculum, so the transfer test stays a transfer test."""
    llm = SITE / "src/llm"
    terms = set()
    for f in ("lessons.json", "extra-lessons.json"):
        for card in json.loads((llm / f).read_text(encoding="utf-8")):
            terms |= {fold(t) for t in card["terms"]}
    for note in json.loads((llm / "notes.json").read_text(encoding="utf-8")):
        if note["title"]:
            terms.add(fold(note["title"]))
    terms |= {"souhail", "elfahi", "elfy", "stagehunt"}
    return {t for t in terms if t}


def split_of(lang, title):
    h = int(hashlib.sha256(fold(title).encode()).hexdigest()[:8], 16) % 100
    return "test" if h < 3 else "valid" if h < 6 else "train"


SENT = re.compile(r"(?<=[.!?])\s+(?=[A-ZÀ-Ý«\"])")


def lead(text):
    para = text.split("\n\n")[0].strip()
    para = re.sub(r"<ref[^>]*>.*?</ref>|<ref[^>]*/>|\[\d+\]", "", para)
    para = re.sub(r"\s+", " ", para).replace(" .", ".").replace(" ,", ",")
    if len(para) < 80 or "\n" in para or "|" in para or "{" in para or "http" in para:
        return None
    sents = [s.strip() for s in SENT.split(para) if s.strip()]
    if not sents or not sents[0].endswith((".", "!", "?")):
        return None
    out, words = [], 0
    for s in sents[:3]:
        w = len(s.split())
        if words + w > 70:
            break
        out.append(s)
        words += w
    if not out or len(out[0].split()) < 6 or len(out[0].split()) > 45:
        return None
    return out


def articles(lang, blocked):
    f = pq.ParquetFile(SOURCES[lang])
    for b in f.iter_batches(2048, columns=["title", "text"]):
        for r in b.to_pylist():
            t = r["title"].strip()
            ft = fold(t)
            if not ft or len(t) > 60 or "(" in t or ":" in t or any(x in ft.split() or x == ft for x in blocked) or ft.isdigit():
                continue
            if any(len(x) > 5 and x in ft for x in blocked):
                continue
            s = lead(r["text"])
            if s and s[0][:1].islower():  # the bold title was stripped from the wikitext: put the subject back
                s = [t + " " + s[0]] + s[1:]
            if s and fold(t).split()[0] in fold(s[0]):
                yield t, s


def kind(lang, sents):
    if PERSON[lang].search(sents[0]):
        return "person"
    if PLACE[lang].search(sents[0]):
        return "place"
    return "thing"


def answer(sents):
    first = sents[0]
    if len(first.split()) < 14 and len(sents) > 1 and len(first.split()) + len(sents[1].split()) <= 40:
        return first + " " + sents[1]
    return first


def notes(items):
    return "Notes:\n" + "\n".join(f"[{i + 1}] {t}: {' '.join(s)}" for i, (t, s) in enumerate(items))


def make(lang, pool, rng, n):
    rows = []
    for _ in range(n):
        t, s = pool[rng.randrange(len(pool))]
        others = [pool[rng.randrange(len(pool))] for _ in range(rng.choice((1, 2, 2)))]
        if any(fold(o[0]) == fold(t) for o in others):
            continue
        answerable = rng.random() > .2
        k = kind(lang, s)
        q = rng.choice(ASK[lang][k]).format(t=t if rng.random() > .15 else t.lower())
        if answerable:
            items = others + [(t, s)]
            rng.shuffle(items)
            a = answer(s)
        else:
            items = others
            a = ABSTAIN[lang]
        user = notes(items) + "\n\nQuestion: " + q
        rows.append({"lang": lang, "kind": k if answerable else "absent", "title": t, "history": [user], "answer": a})
    return rows


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    blocked = blocked_terms()
    rng = random.Random(20261227)
    manifest = {"seed": 20261227, "sources": {}, "splits": {}, "blockedTerms": len(blocked)}
    pools = {}
    for lang, path in SOURCES.items():
        found = {"train": [], "valid": [], "test": []}
        for t, s in articles(lang, blocked):
            found[split_of(lang, t)].append((t, s))
        pools[lang] = found
        manifest["sources"][lang] = {"file": str(path.relative_to(ROOT)), "articlesUsable": {k: len(v) for k, v in found.items()}}
        print(lang, {k: len(v) for k, v in found.items()}, flush=True)
    for split, sizes in SIZES.items():
        rows = []
        for lang, n in sizes.items():
            rows += make(lang, pools[lang][split], rng, n)
        rng.shuffle(rows)
        path = OUT / f"{split}.jsonl"
        if path.exists():
            raise FileExistsError(path)
        path.write_text("".join(json.dumps(r, ensure_ascii=False) + "\n" for r in rows), encoding="utf-8")
        manifest["splits"][split] = {"rows": len(rows), "sha256": hashlib.sha256(path.read_bytes()).hexdigest(),
                                     "byKind": {k: sum(r["kind"] == k for r in rows) for k in ("thing", "person", "place", "absent")}}
    titles = {s: {fold(r["title"]) for r in map(json.loads, (OUT / f"{s}.jsonl").read_text(encoding="utf-8").splitlines())} for s in SIZES}
    manifest["titleOverlap"] = {"train-test": len(titles["train"] & titles["test"]), "train-valid": len(titles["train"] & titles["valid"])}
    (OUT / "manifest.json").write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(json.dumps(manifest, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
