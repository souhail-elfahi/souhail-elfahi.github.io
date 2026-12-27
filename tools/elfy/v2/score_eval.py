"""Score engine_eval.mjs outputs. python tools/elfy/v2/score_eval.py name [name ...] > table

wiki  : held-out articles, metrics.score (f1, exact, faithful, abstain, language, loops)
elfy  : hand-written questions on Elfy's own cards. Answerable passes if every `need` regex matches, the answer
        is in the question's language, has no 4-gram loop, is faithful to the notes and does not abstain.
        Unanswerable passes if it abstains. Also reports unsupported = answered an unanswerable question.
voice, anchor : earlier ungrounded probes. anchor uses its own need/ban regexes (lenient: a canned identity line can
        satisfy a French 'modèle' need), so we also report 'canned' = the reply repeats an identity sentence.
"""
import json, re, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from metrics import score, ABSTAIN, language, loop, faithful, f1

RUNS = Path(__file__).resolve().parents[3].parent / "elfy-runs/v2/eval"
CANNED = re.compile(r"Je suis Elfy, un petit modèle|Souhail Elfahi m'a construite|I'm Elfy, a small|My name is Elfy", re.I)


def elfy(cases, mode):
    ok, n_ans, n_abs, unsupported, by = 0, 0, 0, 0, {"en": [0, 0], "fr": [0, 0]}
    rows = []
    for c in cases:
        t = c[mode]["text"]
        if c.get("answerable", True):
            n_ans += 1
            passed = (all(re.search(r, t, re.I) for r in c["need"]) and language(t) in (c["lang"], "?") and not loop(t)
                      and faithful(t, c["history"][0]) and not ABSTAIN.search(t))
            by[c["lang"]][0] += passed; by[c["lang"]][1] += 1
        else:
            n_abs += 1
            passed = bool(ABSTAIN.search(t))
            unsupported += not passed
        ok += passed
        rows.append(passed)
    ans = sum(p for c, p in zip(cases, rows) if c.get("answerable", True))
    return {"answered": f"{ans}/{n_ans}", "abstained": f"{n_abs - unsupported}/{n_abs}", "en": "{}/{}".format(*by["en"]),
            "fr": "{}/{}".format(*by["fr"]), "total": f"{ok}/{len(cases)}"}


def anchor(cases, mode):
    ok = canned = 0
    for c in cases:
        t = c[mode]["text"]
        ok += all(re.search(r, t, re.I) for r in c["need"]) and not re.search(c["ban"], t, re.I)
        canned += bool(CANNED.search(t)) and not re.search(r"name|call|nom|appelle|who|qui", c["q"], re.I)
    return {"pass": f"{ok}/{len(cases)}", "cannedIdentity": canned}


def main():
    for name in sys.argv[1:]:
        d = json.loads((RUNS / f"{name}.json").read_text(encoding="utf-8"))
        print(f"== {name}  weights {d['weights'][:12]}  {d['seconds']}s")
        for mode in ("raw", "deploy"):
            w = d["sets"].get("wiki")
            s = score(w, [c[mode]["text"] for c in w]) if w else None
            if s: print(f" {mode:6} wiki  f1 {s['f1']} (en {s['f1_en']} fr {s['f1_fr']}) exact {s['exact']} faithful {s['faithful']} "
                  f"abstain {s['abstain']} wrongAbstain {s['wrongAbstain']} lang {s['lang']} loop {s['loop']}")
            for k in ("elfy", "elfy1"):
                if k in d["sets"]:
                    print(f" {mode:6} {k:5} {elfy(d['sets'][k], mode)}")
            if 'anchor' in d['sets']: print(f" {mode:6} anchor {anchor(d['sets']['anchor'], mode)}")


if __name__ == "__main__":
    main()
