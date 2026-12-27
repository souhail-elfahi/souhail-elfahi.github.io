"""Grade raw neural generation on the frozen v3 skills set (elfy-acceptance/v3/skills.json).

    ../story-model/.venv/Scripts/python.exe tools/elfy/v3/skills_eval.py <name> <checkpoint.pt>

Greedy decoding, no repetition penalty, no router, no tools: what the network itself writes.
Writes ../elfy-runs/v3/eval/<name>-skills.json (refuses to overwrite). Python answers run in a subprocess with a timeout.
"""
import hashlib, json, re, subprocess, sys, tempfile
from pathlib import Path
import torch
HERE = Path(__file__).resolve().parent
SITE = HERE.parents[2]
sys.path.insert(0, str(SITE.parent / "story-model/night"))
from common import load, reply  # noqa: E402

SPEC = SITE.parent / "elfy-acceptance/v3/skills.json"
FROZEN = "20dc57abb8a64a33c29acecc76cc4ac2ad569b0469a94a220d0d94c68c42b1c4"
name, ckpt = sys.argv[1], sys.argv[2]
out = SITE.parent / f"elfy-runs/v3/eval/{name}-skills.json"
out.parent.mkdir(parents=True, exist_ok=True)
if out.exists():
    raise FileExistsError(out)
raw = SPEC.read_bytes()
assert hashlib.sha256(raw.replace(b"\r\n", b"\n")).hexdigest() == FROZEN or hashlib.sha256(raw).hexdigest() == FROZEN, "skills.json changed"
spec = json.loads(raw)
FR = re.compile(r"\b(le|la|les|des|est|une|un|et|pour|avec|dans|qui|que|pas|sont|du|au|vous|nous|il|elle)\b", re.I)
EN = re.compile(r"\b(the|is|are|and|of|to|with|that|this|it|you|for|in|on)\b", re.I)


def number(text):
    found = re.findall(r"-?\d[\d,]*(?:\.\d+)?", text.replace(" ", ""))
    return found[-1].replace(",", "") if found else None


def math_ok(text, want):
    nums = [n.replace(",", "") for n in re.findall(r"-?\d[\d,]*(?:\.\d+)?", text)]
    return bool(nums) and (nums[-1] == want or re.search(rf"(answer|total|=|is|est|reste)\D{{0,12}}\b{want}\b", text, re.I) is not None)


def format_ok(text, rule):
    t = text.strip()
    kind, _, arg = rule.partition(":")
    words = re.findall(r"[\w'’-]+", t)
    if kind == "words": return len(words) == int(arg)
    if kind == "maxwords": return 0 < len(words) <= int(arg) and "\n" not in t
    if kind == "lower": return t == t.lower() and any(c.isalpha() for c in t)
    if kind == "upper": return t == t.upper() and any(c.isalpha() for c in t)
    if kind == "json":
        k, v = arg.split("=")
        try:
            return json.loads(t.strip("` \n").removeprefix("json").strip()) == {k: v}
        except Exception:
            return False
    if kind == "lines":
        lines = [l for l in t.splitlines() if l.strip()]
        return len(lines) == int(arg) and all(len(l.split()) <= 4 for l in lines)
    if kind == "sentences": return len(re.findall(r"[.!?](\s|$)", t)) == 1 and len(words) >= 4
    if kind == "notcontains": return arg not in t and "file" in t.lower() and len(words) >= 4  # must still be the rewritten request
    if kind == "yesno": return t.lower().strip(".! ") in ("yes", "no")
    if kind == "number": return t.strip(". ") == arg
    if kind == "noletter": return arg not in t.lower() and len(words) >= 1
    raise ValueError(rule)


def python_ok(text, test):
    code = re.sub(r"^```(?:python)?|```$", "", text.strip(), flags=re.M)
    m = re.search(r"def .*", code, re.S)
    if not m:
        return False
    with tempfile.TemporaryDirectory() as d:
        p = Path(d) / "t.py"
        p.write_text(m.group(0) + f"\n\nassert {test}\n", encoding="utf8")
        try:
            return subprocess.run([sys.executable, "-I", str(p)], cwd=d, capture_output=True, timeout=5).returncode == 0
        except subprocess.TimeoutExpired:
            return False


def loops(text):
    w = text.split()
    grams = [tuple(w[i:i + 4]) for i in range(len(w) - 3)]
    return len(grams) != len(set(grams))


net = load(ckpt)
torch.manual_seed(0)
rows, summary = [], {}
for kind in ("math", "format", "french", "python", "knowledge"):
    right = 0
    for q, want in spec[kind]:
        a = reply(net, [q], n=200 if kind == "python" else 120, temp=0, penalty=1.0)
        ok = {"math": lambda: math_ok(a, want), "format": lambda: format_ok(a, want),
              "french": lambda: len(FR.findall(a)) >= 3 and len(FR.findall(a)) > len(EN.findall(a)) and not loops(a) and len(a.split()) >= 8,
              "python": lambda: python_ok(a, want), "knowledge": lambda: re.search(want, a.lower()) is not None}[kind]()
        right += ok
        rows.append(dict(kind=kind, q=q, want=want, a=a, ok=bool(ok), loop=loops(a)))
    summary[kind] = f"{right}/{len(spec[kind])}"
summary["loops"] = f"{sum(r['loop'] for r in rows)}/{len(rows)}"
out.write_text(json.dumps(dict(name=name, checkpoint=str(ckpt), summary=summary, rows=rows), ensure_ascii=False, indent=1), encoding="utf8")
print(name, summary, flush=True)
