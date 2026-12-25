"""Builds the 32 x 32 field each experiment feeds into the 3D model, from the projects' own result files.
Usage: python tools/fields.py <folder that holds the project repositories>"""
import csv, json, subprocess, sys
from pathlib import Path
import numpy as np
root, repos, N = Path(__file__).resolve().parent.parent, Path(sys.argv[1]), 32
grid = lambda m: np.linspace(0, m - 1, N)

def resize(a, smooth=(True, True)):
    a = np.array(a, float)
    for ax in (0, 1):
        x = grid(a.shape[ax]); x = x if smooth[ax] else np.round(x)
        a = np.apply_along_axis(lambda v: np.interp(x, np.arange(len(v)), v), ax, a)
    return a

out = {}
# Claim frequency by driver age (rows) and bonus-malus (columns). Cells under 300 policy-years stay empty.
s = json.loads((repos / "fremtpl2-insurance/site/data/surface.json").read_text(encoding="utf8"))
f = [[c["frequence"] or 0 if c["tracee"] else 0 for c in r] for r in s["cases"]]
out["pricing"] = resize(f, (False, False))
# Chance of an observed gap of 5% or more: team size (columns), then pay dispersion and true gap (rows).
rows = list(csv.DictReader(l for l in (repos / "pay-gap-signal-or-noise/results/simulation.csv").open(encoding="utf-8-sig") if l[0] != "#"))
sizes = sorted({int(r["n"]) for r in rows}); keys = sorted({(float(r["true_gap"]), float(r["dispersion"])) for r in rows})
p = {(float(r["true_gap"]), float(r["dispersion"]), int(r["n"])): float(r["p_naive_alert"]) for r in rows}
out["paygap"] = resize([[p[(*k, n)] for n in sizes] for k in keys], (False, True))
# LASSO: variables kept out of 9, for 32 simulated datasets (rows) and 32 penalties from 1x to 60x (columns).
js = """import {rng,draw,keep} from './src/lib/lasso.js';import {normTitle,similarity} from './src/lib/dedup.js';
const r=rng(42),l=Array.from({length:32},()=>{const s=draw(r);return Array.from({length:32},(_,i)=>{let b=keep(s,60**(i/31)),n=0;while(b){n+=b&1;b>>=1}return n/9})});
const roles=['Data Scientist','Data Analyst','Data Science','Data Engineer','Machine Learning Engineer','BI Analyst','Statisticien','Business Analyst'];
const t=roles.flatMap(x=>['Stage '+x+' H/F',x+' (stage)',x+' Intern',x+' Pricing']).map(normTitle);
console.log(JSON.stringify({l,s:t.map(a=>t.map(b=>similarity(a,b)))}))"""
d = json.loads(subprocess.run(["node", "--input-type=module", "-e", js], capture_output=True, text=True, check=True, cwd=root).stdout)
out["lasso"], out["stagehunt"] = np.array(d["l"]), np.array(d["s"])  # StageHunt: similarity of 32 made-up titles
m = json.loads((root / "src/data/model.json").read_text(encoding="utf8"))
out["model"] = np.array(m["land"])
res = {}
for k, a in out.items():
    lo, hi = float(a.min()), float(a.max())
    res[k] = dict(min=round(lo, 4), max=round(hi, 4), v=[int(round(x)) for x in ((a - lo) / (hi - lo) * 255).ravel()])
    print(k, a.shape, round(lo, 3), round(hi, 3), "empty", round(float((a == 0).mean()), 2))
(root / "src/data/fields.json").write_text(json.dumps(res, separators=(",", ":")))
