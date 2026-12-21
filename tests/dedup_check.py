"""Compare assets/js/dedup.js with the real dedup.py. Usage: python tests/dedup_check.py <stagehunt folder>"""
import json, random, subprocess, sys
from datetime import date, timedelta
from pathlib import Path
sys.path.insert(0, sys.argv[1])
import dedup
random.seed(1)
T = ["Stage Data Scientist H/F", "Data Scientist (stage)", "Data Analyst Intern", "Stagiaire Data Analyst F/H", "Stage - Chargé d'études statistiques",
     "Chargée d'études statistiques", "Stage R&D Data Scientist", "Data Science Intern - Pricing", "Stage Data Science, Pricing", "", "Stage", "Data analyste marketing", "Data analyst marketing H/F/X"]
C = ["Acme", "Acme France", "Groupe Acme SA", "Globex Consulting", "Globex", "Data Services", "Mobilize", "Renault Group", "Société Générale", "Boursorama", ""]
L = ["Lille", "Lille, Hauts-de-France", "LILLE", "Paris", "Saint-Étienne", "saint etienne, FR", ""]
S = ["linkedin", "indeed"]
pairs = []
for _ in range(20000):
    o = [dict(title=random.choice(T), company=random.choice(C), city=random.choice(L[:3] if random.random() < .7 else L), site=random.choice(S)) for _ in "ab"]
    pairs.append((*o, random.choice([0, 0, 1, 2, 3, 9])))
d = date(2026, 12, 1)
want = [dedup.classify({**a, "location": a["city"], "date": d}, {**b, "location": b["city"], "date": d + timedelta(n)}) for a, b, n in pairs]
js = "import {classify} from './assets/js/dedup.js';let s='';for await(const c of process.stdin)s+=c;console.log(JSON.stringify(JSON.parse(s).map(p=>classify(...p).verdict)))"
got = json.loads(subprocess.run(["node", "--input-type=module", "-e", js], input=json.dumps(pairs), capture_output=True, text=True, check=True, cwd=Path(__file__).parent.parent).stdout)
bad = [(p, w, g) for p, w, g in zip(pairs, want, got) if w != g]
print(len(pairs), "pairs,", len(bad), "differences;", {v: want.count(v) for v in ("merge", "twin", None)})
for b in bad[:5]:
    print(b)
sys.exit(bool(bad))
