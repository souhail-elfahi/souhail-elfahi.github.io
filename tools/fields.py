"""Builds src/data/fields.json: the results of each project, as the lab reads them.

Every dataset has two layers, and they are not the same thing:
  source   the cells the project published, with real axis values and a validity flag per cell.
           The regression view uses only these.
  grid     a 32 x 32 resampling of the source for the views that need an image. Its cells are derived:
           neighbours can repeat or interpolate the same source cell. A cell that comes from an
           excluded source cell stays excluded. It is never replaced by zero.

    python tools/fields.py <folder that holds the project repositories>
"""
import csv, json, subprocess, sys
from pathlib import Path
import numpy as np

N = 32


def nearest(n):
    return np.round(np.linspace(0, n - 1, N)).astype(int)


def resample(v, valid):
    """Nearest neighbour on both axes, so a derived cell is valid exactly when its source is."""
    r, c = nearest(v.shape[0]), nearest(v.shape[1])
    return v[np.ix_(r, c)], valid[np.ix_(r, c)]


def pricing_source(surface):
    """Claim frequency by driver age (rows) and bonus-malus (columns). `tracee` is the pricing study's own
    flag: false when a cell has under 300 policy-years or under 15 claims with an amount."""
    v = np.array([[np.nan if c["frequence"] is None else c["frequence"] for c in r] for r in surface["cases"]], float)
    valid = np.array([[bool(c["tracee"]) for c in r] for r in surface["cases"]]) & ~np.isnan(v)
    return np.nan_to_num(v), valid


def middle(label):
    """Bin label to number: the middle of a closed bin, the lower bound of an open one."""
    a = [float(x) for x in label.replace("+", "").split("-")]
    return sum(a) / len(a)


def pack(v, valid, x, y, value, derived, note, full=None):
    g, gv = resample(v, valid) if full is None else (full, np.ones_like(full, bool))
    lo, hi = float(v[valid].min()), float(v[valid].max())
    return dict(rows=v.shape[0], cols=v.shape[1], x=x, y=y, value=value, note=note, derived=derived, min=round(lo, 5), max=round(hi, 5),
                source=[round(float(a), 5) for a in v.ravel()], valid="".join("1" if a else "0" for a in valid.ravel()),
                grid=[int(round(float(np.clip((a - lo) / (hi - lo), 0, 1)) * 255)) if ok else 0 for a, ok in zip(g.ravel(), gv.ravel())],
                mask="".join("1" if a else "0" for a in gv.ravel()))


def build(root, repos):
    out = {}
    s = json.loads((repos / "fremtpl2-insurance/site/data/surface.json").read_text(encoding="utf8"))
    v, ok = pricing_source(s)
    out["pricing"] = pack(v, ok, dict(name="bonus-malus", unit="points", at=[middle(b) for b in s["bonusmalus"]]),
        dict(name="driver age", unit="years", at=[middle(a) for a in s["ages"]]), dict(name="claim frequency", unit="claims per policy-year"),
        "Each source cell is repeated to fill the grid.", "Cells the pricing study excludes, under 300 policy-years or under 15 claims with an amount, stay excluded here.")

    lines = (repos / "pay-gap-signal-or-noise/results/simulation.csv").read_text(encoding="utf-8-sig").splitlines()
    rows = list(csv.DictReader(l for l in lines if not l.startswith("#")))
    sizes = sorted({int(r["n"]) for r in rows}); gaps = sorted({float(r["true_gap"]) for r in rows}); spreads = sorted({float(r["dispersion"]) for r in rows})
    p = {(float(r["true_gap"]), float(r["dispersion"]), int(r["n"])): float(r["p_naive_alert"]) for r in rows}
    v = np.array([[p[g, .1, n] for n in sizes] for g in gaps])
    # The image shows all nine gap and dispersion pairs, interpolated between the simulated team sizes.
    a = np.array([[p[g, d, n] for n in sizes] for g in gaps for d in spreads])
    a = np.apply_along_axis(lambda r: np.interp(np.linspace(0, len(sizes) - 1, N), np.arange(len(sizes)), r), 1, a)[nearest(9)]
    out["paygap"] = pack(v, np.ones_like(v, bool), dict(name="team size", unit="people", at=sizes), dict(name="true pay gap", unit="share", at=gaps),
        dict(name="chance of a 5% gap", unit="probability"), "Interpolated between the simulated team sizes.", "Pay dispersion of 10%. Each cell is 200,000 simulated teams.", a)
    out["paygap"]["curves"] = {f"{g:g}|{d:g}": [round(p[g, d, n], 5) for n in sizes] for g in gaps for d in spreads}

    js = """import {rng,draw,keep} from './src/lib/lasso.js';import {normTitle,similarity} from './src/lib/dedup.js';
const r=rng(42),l=Array.from({length:32},()=>{const s=draw(r);return Array.from({length:32},(_,i)=>{let b=keep(s,60**(i/31)),n=0;while(b){n+=b&1;b>>=1}return n})});
const roles=['Data Scientist','Data Analyst','Data Science','Data Engineer','Machine Learning Engineer','BI Analyst','Statisticien','Business Analyst'];
const t=roles.flatMap(x=>['Stage '+x+' H/F',x+' (stage)',x+' Intern',x+' Pricing']).map(normTitle);
console.log(JSON.stringify({l,s:t.map(a=>t.map(b=>similarity(a,b)))}))"""
    d = json.loads(subprocess.run(["node", "--input-type=module", "-e", js], capture_output=True, text=True, check=True, cwd=root).stdout)
    v = np.array(d["l"], float); index = list(range(1, N + 1))
    out["lasso"] = pack(v, np.ones_like(v, bool), dict(name="penalty", unit="times the cross-validated one", at=[round(60 ** (i / 31), 3) for i in range(N)]),
        dict(name="simulated dataset", unit="number", at=index), dict(name="variables kept", unit="out of 9"), "None: 32 datasets by 32 penalties.", "Simulated with the browser version of the thesis experiment.")
    v = np.array(d["s"])
    out["stagehunt"] = pack(v, np.ones_like(v, bool), dict(name="offer title", unit="number", at=index), dict(name="offer title", unit="number", at=index),
        dict(name="similarity", unit="0 to 1"), "None: 32 titles against themselves.", "The titles are made up.")

    m = json.loads((root / "src/data/model.json").read_text(encoding="utf8"))
    v = np.array(m["land"]); axis = [round(float(a), 4) for a in np.linspace(-1, 1, N)]
    out["model"] = pack(v, np.ones_like(v, bool), dict(name="random direction 1", unit="weight norms", at=axis), dict(name="random direction 2", unit="weight norms", at=axis),
        dict(name="training loss", unit="nats"), "None: the loss was measured on a 32 by 32 grid.", "Measured on one training window in four.")
    return out


if __name__ == "__main__":
    root = Path(__file__).resolve().parent.parent
    res = build(root, Path(sys.argv[1]))
    (root / "src/data/fields.json").write_text(json.dumps(res, separators=(",", ":")), encoding="utf8")
    for k, f in res.items():
        print(k, f"{f['rows']}x{f['cols']}", "valid", f["valid"].count("1"), "of", len(f["valid"]), "| grid valid", f["mask"].count("1"), "| range", f["min"], f["max"])
