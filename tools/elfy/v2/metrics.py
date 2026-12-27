"""Scoring for grounded answers. Shared by training-time selection and the final int8 evaluation.

answerable rows: exact (same words as the gold sentence), f1 (word overlap with gold), faithful (90%+ of the
answer's words appear in the notes or question), wrongAbstain (abstained although the notes had it).
absent rows: abstain (refused to answer from notes that do not cover the question), leak (copied a note instead).
lang: answer is in the question's language. loop: some 4-word sequence repeats.
"""
import re, unicodedata

ABSTAIN = re.compile(r"won.t guess|don.t cover|not in (?:my|the) notes|ne pas deviner|n.en parlent pas|ne (?:le )?disent pas|don.t know|je ne sais pas", re.I)
FR = re.compile(r"\b(?:le|la|les|est|une|des|du|et|dans|qui|pour|sur|par|au|aux|il|elle)\b", re.I)
EN = re.compile(r"\b(?:the|is|was|and|of|in|it|for|with|which|are|by|an|on)\b", re.I)


def words(s):
    return re.findall(r"[a-z0-9]+", unicodedata.normalize("NFKD", s.casefold()).encode("ascii", "ignore").decode())


def f1(a, b):
    a, b = words(a), words(b)
    if not a or not b:
        return 0.
    common = sum(min(a.count(w), b.count(w)) for w in set(a))
    if not common:
        return 0.
    p, r = common / len(a), common / len(b)
    return 2 * p * r / (p + r)


def language(text):
    fr, en = len(FR.findall(text)), len(EN.findall(text))
    return "fr" if fr > en else "en" if en > fr else "?"


def loop(text):
    w = words(text)
    grams = [" ".join(w[i:i + 4]) for i in range(len(w) - 3)]
    return len(grams) != len(set(grams))


def faithful(text, source):
    w, s = words(text), set(words(source))
    return bool(w) and sum(x in s for x in w) / len(w) >= .9


def score(rows, texts):
    ans = [(r, t) for r, t in zip(rows, texts) if r["kind"] != "absent"]
    absent = [(r, t) for r, t in zip(rows, texts) if r["kind"] == "absent"]
    m = lambda xs: round(sum(xs) / len(xs), 4) if xs else None
    out = dict(
        n=len(rows),
        exact=m([words(t) == words(r["answer"]) for r, t in ans]),
        f1=m([f1(t, r["answer"]) for r, t in ans]),
        faithful=m([faithful(t, r["history"][-1]) for r, t in ans]),
        wrongAbstain=m([bool(ABSTAIN.search(t)) for r, t in ans]),
        abstain=m([bool(ABSTAIN.search(t)) for r, t in absent]),
        lang=m([language(t) == r["lang"] for r, t in zip(rows, texts) if not ABSTAIN.search(t) and r["kind"] != "absent"]),
        loop=m([loop(t) for t in texts]),
    )
    for lang in ("en", "fr"):
        sub = [(r, t) for r, t in ans if r["lang"] == lang]
        out["f1_" + lang] = m([f1(t, r["answer"]) for r, t in sub])
        sub = [(r, t) for r, t in absent if r["lang"] == lang]
        out["abstain_" + lang] = m([bool(ABSTAIN.search(t)) for r, t in sub])
    out["select"] = round(.7 * (out["f1"] or 0) + .3 * (out["abstain"] or 0) - .5 * (out["loop"] or 0), 4)
    return out
