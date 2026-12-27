"""Grade raw neural generation on the frozen v3 skills set (elfy-acceptance/v3/skills.json).

    ../story-model/.venv/Scripts/python.exe tools/elfy/v3/skills_eval.py <name> <checkpoint.pt>

Greedy decoding, no repetition penalty, no router, no tools: what the network itself writes.
Writes ../elfy-runs/v3/eval/<name>-skills.json atomically.
"""
import ast
from decimal import Decimal
import hashlib, json, os, re, subprocess, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
SITE = Path(os.environ.get("ELFY_SITE", HERE.parents[2])).resolve()
SPEC = SITE.parent / "elfy-acceptance/v3/skills.json"
FROZEN = "20dc57abb8a64a33c29acecc76cc4ac2ad569b0469a94a220d0d94c68c42b1c4"
KINDS = ("math", "format", "french", "python", "knowledge")


def frozen_spec():
    raw = SPEC.read_bytes()
    if hashlib.sha256(raw.replace(b"\r\n", b"\n")).hexdigest() != FROZEN:
        raise ValueError("skills.json changed")
    return json.loads(raw)


def digest(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


FR = re.compile(r"\b(le|la|les|des|est|une|un|et|pour|avec|dans|qui|que|pas|sont|du|au|vous|nous|il|elle)\b", re.I)
EN = re.compile(r"\b(the|is|are|and|of|to|with|that|this|it|you|for|in|on)\b", re.I)


def math_ok(text, want):
    # Grade the last number, not an intermediate "is 8" or the 8 in -8.0.
    nums = re.findall(r"[-+]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?(?:[eE][+-]?\d+)?", text.replace("−", "-"))
    return bool(nums) and Decimal(nums[-1].replace(",", "")) == Decimal(want)


def format_ok(text, rule):
    t = text.strip()
    kind, _, arg = rule.partition(":")
    words = re.findall(r"\w+(?:['’-]\w+)*", t)
    if kind == "words": return len(words) == int(arg)
    if kind == "maxwords": return 0 < len(words) <= int(arg) and "\n" not in t
    if kind == "lower": return t == t.lower() and any(c.isalpha() for c in t)
    if kind == "upper": return t == t.upper() and any(c.isalpha() for c in t)
    if kind == "json":
        k, v = arg.split("=")
        try:
            return json.loads(t, object_pairs_hook=list) == [(k, v)]
        except Exception:
            return False
    if kind == "lines":
        lines = [l for l in t.splitlines() if l.strip()]
        return len(lines) == int(arg) and all(len(l.split()) <= 4 for l in lines)
    if kind == "sentences": return bool(words) and not re.search(r"[.!?]+\s+\S", t)
    if kind == "notcontains": return arg.lower() not in t.lower() and "file" in t.lower() and len(words) >= 4  # must still be the rewritten request
    if kind == "yesno": return t.lower().strip(".! ") in ("yes", "no")
    if kind == "number": return t.strip(". ") == arg
    if kind == "noletter": return arg not in t.lower() and len(words) >= 1
    raise ValueError(rule)


# These ten tasks need only small pure functions. -I and a timeout alone still
# let an answer write files, launch children, or exit before the assertion.
SAFE = (ast.Module, ast.FunctionDef, ast.arguments, ast.arg, ast.Return, ast.Expr,
        ast.If, ast.IfExp, ast.For, ast.Assign, ast.AugAssign, ast.Name, ast.Load,
        ast.Store, ast.Constant, ast.Subscript, ast.Slice, ast.List, ast.Tuple,
        ast.BinOp, ast.UnaryOp, ast.BoolOp, ast.Compare, ast.Call, ast.Attribute,
        ast.ListComp, ast.GeneratorExp, ast.comprehension, ast.Add, ast.Sub, ast.Mult,
        ast.Div, ast.FloorDiv, ast.Mod, ast.Pow, ast.USub, ast.Not, ast.And, ast.Or,
        ast.Eq, ast.NotEq, ast.Lt, ast.LtE, ast.Gt, ast.GtE, ast.In, ast.NotIn)
BUILTINS = {"sum", "len", "max", "min", "str", "range", "reversed", "sorted", "list", "abs"}


def python_ok(text, test):
    fence = re.search(r"```(?:python|py)?\s*\n(.*?)```", text, re.S | re.I)
    code = fence[1] if fence else text.strip()
    try:
        tree = ast.parse(code)
    except (SyntaxError, ValueError, RecursionError):
        return False
    name = test.partition("(")[0]
    if len(tree.body) != 1 or not isinstance(tree.body[0], ast.FunctionDef):
        return False
    fn = tree.body[0]
    if fn.name != name or fn.decorator_list or fn.args.defaults or fn.args.kw_defaults or fn.type_params:
        return False
    for node in ast.walk(tree):
        if not isinstance(node, SAFE):
            return False
        if isinstance(node, ast.Name) and node.id.startswith("_"):
            return False
        if isinstance(node, ast.Attribute) and node.attr not in ("lower", "upper", "join", "count", "append"):
            return False
        if isinstance(node, ast.Call) and not (isinstance(node.func, ast.Attribute) or
                isinstance(node.func, ast.Name) and node.func.id in BUILTINS | {name}):
            return False
        if isinstance(node, ast.BinOp) and isinstance(node.op, ast.Pow) and not (
                isinstance(node.right, ast.Constant) and node.right.value == 2):
            return False
    # Compile only the checked syntax tree. The assertion is from the frozen spec.
    source = ast.unparse(tree) + "\nassert " + test
    try:
        return subprocess.run([sys.executable, "-I", "-S", "-X", "utf8", "-"],
                              input=source.encode(), stdout=subprocess.DEVNULL,
                              stderr=subprocess.DEVNULL, timeout=3).returncode == 0
    except subprocess.TimeoutExpired:
        return False


def loops(text):
    w = text.split()
    grams = [tuple(w[i:i + 4]) for i in range(len(w) - 3)]
    return len(grams) != len(set(grams))


def grade(kind, a, want):
    if kind == "math": return math_ok(a, want)
    if kind == "format": return format_ok(a, want)
    if kind == "python": return python_ok(a, want)
    if kind == "french":
        fr = len(FR.findall(a))
        return fr >= 3 and fr > len(EN.findall(a)) and not loops(a) and len(a.split()) >= 8
    # Avoid "lion" in "million", "rome" in "Romeo", and "7" in "17".
    return re.search(r"(?<!\w)(?:" + want + r")(?!\w)", a.lower()) is not None


def rescore(rows, spec):
    expected = [(k, q, want) for k in KINDS for q, want in spec[k]]
    if [(r["kind"], r["q"], r["want"]) for r in rows] != expected:
        raise ValueError("answers do not match frozen questions in order")
    for r in rows:
        r.update(ok=grade(r["kind"], r["a"], r["want"]), loop=loops(r["a"]))
    summary = {}
    for kind in KINDS:
        right = sum(r["ok"] for r in rows if r["kind"] == kind)
        summary[kind] = f"{right}/{len(spec[kind])}"
    summary["loops"] = f"{sum(r['loop'] for r in rows)}/{len(rows)}"
    return summary


def main(name, ckpt):
    if not re.fullmatch(r"[a-zA-Z0-9_-]+", name):
        raise ValueError(name)
    out = SITE.parent / f"elfy-runs/v3/eval/{name}-skills.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    spec = frozen_spec()
    sha = digest(ckpt)
    if out.exists():
        saved = json.loads(out.read_bytes())
        if saved.get("sha256") != sha:
            raise FileExistsError(f"unverified or different checkpoint at {out}")
        print(name, rescore(saved["rows"], spec))
        return
    sys.path.insert(0, str(SITE.parent / "story-model/night"))
    import torch
    from common import load, reply
    torch.manual_seed(0)
    net = load(ckpt)
    rows = []
    for kind in KINDS:
        for q, want in spec[kind]:
            a = reply(net, [q], n=200 if kind == "python" else 120, temp=0, penalty=1.0)
            rows.append(dict(kind=kind, q=q, want=want, a=a))
    summary = rescore(rows, spec)
    tmp = out.with_suffix(".tmp")
    tmp.write_text(json.dumps(dict(name=name, checkpoint=str(ckpt), sha256=sha, summary=summary,
                                   rows=rows), ensure_ascii=False, indent=1), encoding="utf8")
    tmp.replace(out)
    print(name, summary, flush=True)


if __name__ == "__main__":
    main(sys.argv[1], Path(sys.argv[2]))
