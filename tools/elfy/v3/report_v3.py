"""Write ../elfy-runs/v3/<run>/MORNING.md from the evaluation files. Plain language, numbers only from files."""
import json, subprocess, sys
from pathlib import Path
HERE = Path(__file__).resolve().parent
SITE = HERE.parents[2]
RUNS = SITE.parent / "elfy-runs"
run = sys.argv[1] if len(sys.argv) > 1 else "night"
R = RUNS / "v3" / run
skills = {n: json.loads((RUNS / f"v3/eval/{f}-skills.json").read_text(encoding="utf8"))
          for n, f in [("Elfy before (deployed)", "original"), ("v2 candidate", "v2-candidate"),
                       ("v3 after reading", f"v3-{run}-pre"), ("v3 final", f"v3-{run}-final")]
          if (RUNS / f"v3/eval/{f}-skills.json").exists()}
log = [json.loads(l) for l in (R / "log.jsonl").read_text().splitlines() if l.strip()]
last = log[-1]
L = [f"# Elfy v3: the night's results ({run})", "",
     f"Training: {last.get('tokens', 0) / 1e6:,.0f} million tokens in {last.get('hours', 0):.1f} hours, "
     f"starting from the v2 candidate. Same size: 27,534,720 parameters. Nothing deployed.", "",
     "## Skills test (90 questions written before training, graded by code, model alone with no tools)", "",
     "| | " + " | ".join(skills) + " |", "|---|" + "---|" * len(skills)]
for k in ("math", "format", "french", "python", "knowledge", "loops"):
    L.append(f"| {k} | " + " | ".join(d["summary"][k] for d in skills.values()) + " |")
def run_text(cmd):
    try:
        return subprocess.run(cmd, cwd=SITE, capture_output=True, text=True, encoding="utf8", timeout=600).stdout.strip()
    except Exception as e:
        return f"(failed: {e})"
L += ["", "## Reading, Elfy's cards and forgetting (int8, browser engine)", "", "```",
      run_text([sys.executable, "tools/elfy/v2/score_eval.py", "original", "full-replay-4000", f"v3-{run}", "original-elfy1", "full-replay-4000-elfy1", f"v3-{run}-elfy1"]),
      run_text(["node", "tools/elfy/v2/product_eval.mjs", f"v3-{run}-elfy1", "elfy1"]), "```", "",
      "Original / v2 numbers are from the earlier runs (`EXPERIMENTS-v2.md`). `answered` = correct from the card, `abstained` = correctly refused.", "",
      "## Side by side (same question, greedy, no tools)", ""]
if len(skills) >= 2:
    first, final = list(skills.values())[0], list(skills.values())[-1]
    for a, b in list(zip(first["rows"], final["rows"]))[::5]:
        L += [f"**{a['q']}**", f"- before {'✓' if a['ok'] else '✗'}: {a['a'][:220]}", f"- after {'✓' if b['ok'] else '✗'}: {b['a'][:220]}", ""]
L += ["## Training curve (held-out loss per source)", "", "| step | phase | hours | " + " | ".join(log[0]["test"]) + " |", "|---|---|---|" + "---|" * len(log[0]["test"])]
for r in log[:1] + log[1::max(1, len(log) // 10)] + log[-1:]:
    L.append(f"| {r['step']} | {r['phase']} | {r.get('hours', 0)} | " + " | ".join(str(r["test"].get(k, "")) for k in log[0]["test"]) + " |")
(R / "MORNING.md").write_text("\n".join(L) + "\n", encoding="utf8")
print(R / "MORNING.md")
