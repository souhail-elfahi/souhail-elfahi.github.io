"""Report only complete evaluations and rescore saved answers under one rubric."""
import json, os, subprocess, sys
from skills_eval import SITE, KINDS, digest, frozen_spec, rescore

RUNS = SITE.parent / "elfy-runs"


def run_text(cmd):
    p = subprocess.run(cmd, cwd=SITE, capture_output=True, text=True, encoding="utf8",
                       errors="replace", timeout=600, env=dict(os.environ, PYTHONUTF8="1"))
    if p.returncode or not p.stdout.strip():
        raise RuntimeError(f"{cmd} exited {p.returncode}: {p.stderr.strip()}")
    return p.stdout.strip()


def engine_cases(sets):
    """Mirror engine_eval.mjs selection and ordering, including the wiki stride."""
    acc = SITE.parent / "elfy-acceptance"
    expected = {}
    if "wiki" in sets:
        rows = [json.loads(line) for line in (RUNS / "v2/data/test.jsonl").read_bytes().splitlines() if line.strip()]
        expected["wiki"] = [r for lang in ("en", "fr") for r in
                            [row for row in rows if row["lang"] == lang][::3][:80]]
    for key in ("elfy", "elfy1"):
        if key in sets:
            expected[key] = json.loads((acc / "v2/grounded-elfy.json").read_bytes())["cases"]
    if "anchor" in sets:
        expected["anchor"] = json.loads((SITE / "docs/elfy/anchor.json").read_bytes())
    if "voice" in sets:
        expected["voice"] = [dict(q=r["text"], accept=r["accept"])
                             for r in json.loads((acc / "voice-tests.json").read_bytes())]
    if set(expected) != set(sets) or not expected:
        raise ValueError(f"unknown or empty evaluation sets {sets}")
    return expected


def verify_engine(path, sha, sets, suite):
    result = json.loads(path.read_bytes())
    if (result["weights"] != sha or result["suite"] != suite or
            set(result["sets"]) != set(sets) or not all(result["sets"].values())):
        raise ValueError(f"stale or incomplete evaluation {path}")
    for key, expected in engine_cases(sets).items():
        for row, case in zip(result["sets"][key], expected, strict=True):
            if (any(row.get(k) != v for k, v in case.items()) or
                    any(not isinstance(row.get(mode, {}).get("text"), str) for mode in ("raw", "deploy"))):
                raise ValueError(f"wrong or incomplete {key} case in {path}")


def report(run):
    folder = RUNS / "v3" / run
    spec = frozen_spec()
    skills = {}
    for label, name, stage in [("Deployed", "original", None), ("v2 candidate", "v2-candidate", None),
                               ("v3 after reading", f"v3-{run}-pre", "pre"), ("v3 final", f"v3-{run}-final", "final")]:
        path = RUNS / f"v3/eval/{name}-skills.json"
        if not stage and not path.exists():
            continue
        d = json.loads(path.read_bytes())
        if stage and d["sha256"] != digest(folder / f"{stage}.pt"):
            raise ValueError(f"stale skills {name}")
        d["summary"] = rescore(d["rows"], spec)
        skills[label] = d
    meta = json.loads((folder / "start.json").read_bytes())
    log = [json.loads(line) for line in (folder / "log.jsonl").read_bytes().splitlines() if line.strip()]
    last = log[-1]
    if last["step"] <= 0 or last["hours"] + 1e-6 < meta["args"]["read"] + meta["args"]["chat"]:
        raise ValueError("incomplete training log")
    sha = digest(folder / "final.bin")
    suite = digest(SITE.parent / "elfy-acceptance/v2/grounded-elfy.json")
    browser = RUNS / "v2/eval"
    name = f"v3-{run}"
    sets = os.environ.get("V3_SETS", "wiki,elfy,anchor").split(",")
    verify_engine(browser / f"{name}.json", sha, sets, suite)
    verify_engine(browser / f"{name}-elfy1.json", sha, ["elfy1"], suite)
    names = [base + suffix for suffix in ("", "-elfy1") for base in ("original", "full-replay-4000", name)
             if (browser / f"{base}{suffix}.json").exists()]
    score = run_text([sys.executable, "tools/elfy/v2/score_eval.py", *names])
    product = run_text(["node", "tools/elfy/v2/product_eval.mjs", name + "-elfy1", "elfy1"])
    lines = [f"# Elfy v3 overnight results ({run})", "",
             f"The v2 candidate trained on {last['tokens']:,} tokens in {last['hours']:.2f} training hours. Nothing deployed.",
             f"Python-Edu was {'included' if 'python' in meta['mix']['read'] else 'omitted'}. "
             "Source licences and attribution still need review before distribution.", "",
             f"## Raw skills on {len(skills['v3 final']['rows'])} frozen questions", "",
             "All columns use the same grader on saved answers. French measures language, knowledge uses keyword matches, "
             "Python checks a restricted function subset, and loops count repeated four-word sequences (lower is better).",
             f"Excluded {sum(meta['excluded'].values()):,} documents matching evaluation prompts. "
             "Older replay data contained frozen questions. Prior exposure and paraphrases remain possible.", "",
             "| Skill | " + " | ".join(skills) + " |", "|---|" + "---|" * len(skills)]
    for k in (*KINDS, "loops"):
        lines.append(f"| {k} | " + " | ".join(d["summary"][k] for d in skills.values()) + " |")
    lines += ["", "## Browser evaluation and grounded verifier", "", "```", score, product, "```", "",
              "Answered counts correct card answers. Abstained counts correct refusals.", "",
              "## Same questions, greedy decoding without tools", ""]
    before = next(iter(skills))
    for a, b in list(zip(skills[before]["rows"], skills["v3 final"]["rows"], strict=True))[::5]:
        lines += [f"**{a['q']}**", f"- {before} {'✓' if a['ok'] else '✗'} {a['a'][:220]}",
                  f"- v3 final {'✓' if b['ok'] else '✗'} {b['a'][:220]}", ""]
    keys = list(log[0]["test"])
    lines += ["## Held-out loss per source", "", "| step | phase | hours | " + " | ".join(keys) + " |",
              "|---|---|---|" + "---|" * len(keys)]
    for i in sorted({*range(0, len(log), max(1, len(log) // 10)), len(log)-1}):
        r = log[i]
        lines.append(f"| {r['step']} | {r['phase']} | {r.get('hours', 0)} | " +
                     " | ".join(str(r["test"][k]) for k in keys) + " |")
    tmp = folder / "MORNING.md.tmp"
    tmp.write_text("\n".join(lines) + "\n", encoding="utf8")
    print(tmp.replace(folder / "MORNING.md"))


if __name__ == "__main__":
    report(sys.argv[1] if len(sys.argv) > 1 else "night")
