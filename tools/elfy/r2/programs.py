"""Small deterministic Python exercises. Only execute trusted generator output."""
import json
import subprocess
import sys


def function_task(mode, rng):
    a, b = rng.randint(2, 35), rng.randint(1, 25)
    lo, hi = a, a+b
    scalar = [-100, -a, -1, 0, 1, lo-1, lo, lo+1, hi, hi+1, 100, a*b]
    lists = [[], [0], [lo, hi], scalar, scalar[::-1], [hi, hi, lo, 0, -a]]
    if mode == 0:
        name, arg, goal = "scale", "x", f"multiply x by {a}, then add {b}"
        expr = f"x * {a} + {b}"
        tests = [(x, sum([x]*a, b)) for x in scalar]
    elif mode == 1:
        name, arg, goal = "clip", "x", f"clamp x to the inclusive interval [{lo}, {hi}]"
        expr = f"min({hi}, max({lo}, x))"
        tests = [(x, sorted([lo, x, hi])[1]) for x in scalar]
    elif mode == 2:
        name, arg, goal = "in_range", "x", f"return True if {lo} <= x < {hi} and False otherwise"
        expr = f"{lo} <= x < {hi}"
        tests = [(x, x in range(lo, hi)) for x in scalar]
    elif mode == 3:
        name, arg, goal = "distance", "x", f"return the absolute distance between x and {a}, multiplied by {b}"
        expr = f"abs(x - {a}) * {b}"
        tests = [(x, (max(x, a)-min(x, a))*b) for x in scalar]
    elif mode == 4:
        name, arg, goal = "count_between", "xs", f"count values between {lo} and {hi}, inclusive"
        expr = f"sum(1 for x in xs if {lo} <= x <= {hi})"
        tests = [(xs, len([x for x in xs if x in range(lo, hi+1)])) for xs in lists]
    elif mode == 5:
        name, arg, goal = "shift", "xs", f"return a list adding {b} to each value above {a} and leaving the rest unchanged"
        expr = f"[x + {b} if x > {a} else x for x in xs]"
        tests = [(xs, [x + b*(x > a) for x in xs]) for xs in lists]
    elif mode == 6:
        name, arg, goal = "outside", "xs", f"return a list of the values outside [{lo}, {hi}], in input order"
        expr = f"[x for x in xs if x < {lo} or x > {hi}]"
        tests = [(xs, [x for x in xs if x not in range(lo, hi+1)]) for xs in lists]
    elif mode == 7:
        name, arg, goal = "weighted_sum", "xs", f"multiply the sum of all values by {a} and subtract {b}"
        expr = f"sum(xs) * {a} - {b}"
        tests = [(xs, sum(a*x for x in xs)-b) for xs in lists]
    elif mode == 8:
        name, arg, goal = "remainders", "xs", f"return a list of Python remainders modulo {a} after adding {b} to each value"
        expr = f"[(x + {b}) % {a} for x in xs]"
        tests = [(xs, [divmod(x+b, a)[1] for x in xs]) for xs in lists]
    elif mode == 9:
        name, arg, goal = "progression", "n", f"return a list of n terms starting at {a} with step {b}, for n >= 0"
        expr = f"[{a} + i * {b} for i in range(n)]"
        tests = [(n, list(range(a, a+b*n, b))) for n in (0, 1, 2, 5, 15)]
    elif mode == 10:
        name, arg, goal = "chunks", "text", f"return a list of consecutive {b}-character chunks of text starting at index {a}, keeping any short last chunk"
        expr = f"[text[i:i + {b}] for i in range({a}, len(text), {b})]"
        tests = []
        for s in ("", "abc", "0123456789"*8, "xy "*30):
            tail, expected = s[a:], []
            while tail:
                expected.append(tail[:b])
                tail = tail[b:]
            tests.append((s, expected))
    else:
        name, arg, goal = "window", "text", f"return at most {b} characters beginning at zero-based index {a}, or an empty string if past the end"
        expr = f"text[{a}:{a+b}]"
        tests = [(s, s[a:][:b]) for s in ("", "abc", "abcdefghijklmnop"*3, "0123456789"*8)]
    signature = f"{name}({arg})"
    prompt = rng.choice(["Implement {} in Python to {}.", "Write a Python function {} to {}.",
                         "Give Python code for {}. It should {}."]).format(signature, goal)
    return prompt, f"def {signature}:\n    return {expr}", f"python/function/{name}", (name, tests)


def prediction_task(mode, rng):
    a, b, step = rng.randint(1, 19), rng.randint(2, 12), rng.randint(2, 5)
    xs = [rng.randint(-5, 15) for _ in range(6)]
    if mode == 0:
        code = f"total = {a}\nfor i in range({b}):\n    total += i\nprint(total)"
        expected = a+b*(b-1)//2
    elif mode == 1:
        code = f"xs = {xs}\nprint(xs[::-{step}])"
        expected = list(reversed(xs))[::step]
    elif mode == 2:
        code = f"values = {xs}\nprint([v * {step} for v in values if v > {b}])"
        expected = [step*x for x in xs if x > b]
    elif mode == 3:
        code = f"print({a} + {b} ** {step} // {a})"
        expected = divmod(pow(b, step), a)[0] + a
    elif mode == 4:
        code = f"data = {xs}\ncopy = data[:]\ncopy.append({a})\nprint(len(data), copy[-1])"
        expected = f"6 {a}"
    elif mode == 5:
        code = f"xs = {xs}\nxs.sort()\nprint(xs[0], xs[-1])"
        expected = f"{min(xs)} {max(xs)}"
    elif mode == 6:
        code = f"print(list(range({a}, {a+b}, {step})))"
        expected = [n for n in range(a, a+b) if (n-a) % step == 0]
    elif mode == 7:
        code = f"counts = {{}}\nfor x in {xs}:\n    counts[x] = counts.get(x, 0) + 1\nprint(len(counts))"
        expected = len(set(xs))
    elif mode == 8:
        s = "".join(rng.choices("abcdefg", k=9))
        code = f"s = {s!r}\nprint(s[:{step}].upper() + s[-{step}:])"
        expected = s[:step].upper() + s[9-step:]
    elif mode == 9:
        code = f"def adjust(x):\n    return x * {step} - {b}\nprint(adjust(adjust({a})))"
        expected = a*step**2-b*(step+1)
    elif mode == 10:
        code = f"xs = {xs}\nprint(sum(x for x in xs if x % {step} == 0))"
        expected = sum(x for x in xs if divmod(x, step)[1] == 0)
    else:
        code = f"x, y = {a}, {b}\nfor _ in range({step}):\n    x, y = y, x + y\nprint(x, y)"
        seq = [a, b]
        for _ in range(step):
            seq.append(sum(seq[-2:]))
        expected = f"{seq[-2]} {seq[-1]}"
    prompt = rng.choice(["What does this Python code print?", "Predict the exact output in Python 3.",
                         "Give only the printed output of this Python snippet."])
    return f"{prompt}\n```python\n{code}\n```", str(expected), f"python/output/{mode}", (None, code)


def programs(rng):
    for i in range(6000):
        yield (function_task if i % 2 else prediction_task)(i//2 % 12, rng)


RUNNER = """
import contextlib, io, json, sys
for answer, (name, payload) in json.load(sys.stdin):
    scope = {}
    out = io.StringIO()
    with contextlib.redirect_stdout(out):
        exec(answer if name else payload, scope)
        if name:
            for x, expected in payload:
                got = scope[name](x)
                if type(got) is not type(expected) or got != expected:
                    raise ValueError((answer, x, got, expected))
    if out.getvalue() != ('' if name else answer + '\\n'):
        raise ValueError((payload, out.getvalue(), answer))
"""


def execute(jobs):
    # Batch startup costs on Windows. The deadline covers the entire batch.
    for i in range(0, len(jobs), 200):
        subprocess.run([sys.executable, "-I", "-B", "-S", "-c", RUNNER],
                       input=json.dumps(jobs[i:i+200]).encode(), check=True, timeout=10)
