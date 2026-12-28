"""All intermediate and final answers are integers. Check equations independently."""
import operator
import re
from fractions import Fraction


def check_math(answer):
    *lines, final = answer.splitlines()
    operations = {"+": operator.add, "-": operator.sub, "*": operator.mul, "/": Fraction}
    if not lines:
        raise ValueError("Missing calculation")
    for line in lines:
        m = re.fullmatch(r".+? = (-?\d+) ([-+*/]) (-?\d+) = (-?\d+)\.", line)
        if not m:
            raise ValueError(line)
        x, op, y, result = m.groups()
        if operations[op](int(x), int(y)) != int(result):
            raise ValueError(line)
    if final != f"Answer: {result}":
        raise ValueError(final)


def math_examples(rng):
    for i in range(5400):
        mode = i % 18
        a, b, c = rng.randint(2, 35), rng.randint(2, 24), rng.randint(2, 50)
        x, y = rng.randint(15, 999), rng.randint(10, 899)
        person = rng.choice("Maya Ines Jules Mira Leila Robin Hugo Max Nora Luca Yan Eva".split())
        item = rng.choice("buttons seeds beads tiles stamps stickers postcards coins pins shells".split())
        if mode == 0:
            q = f"Evaluate ({x} + {y}) * {a}."
            steps = [("Add inside the parentheses", x, "+", y), ("Multiply the sum", x+y, "*", a)]
            result = (x+y)*a
        elif mode == 1:
            q = f"Calculate {x} - {a} * {b}."
            steps = [("Multiply first", a, "*", b), ("Subtract the product", x, "-", a*b)]
            result = x-a*b
        elif mode == 2:
            q = f"Solve {a}x + {c} = {a*b+c} for x."
            steps = [("Subtract the constant from both sides", a*b+c, "-", c), ("Divide by the coefficient", a*b, "/", a)]
            result = b
        elif mode == 3:
            q = f"Find the sum of {x} and {y} minus {c}."
            steps = [("Sum", x, "+", y), ("Subtract the last term", x+y, "-", c)]
            result = x+y-c
        elif mode == 4:
            q = f"What is the difference ({x} - {y}) multiplied by {b}?"
            steps = [("Difference", x, "-", y), ("Scale the difference", x-y, "*", b)]
            result = (x-y)*b
        elif mode == 5:
            q = f"Divide {a*b} by {b} and add {c} to the quotient."
            steps = [("Quotient", a*b, "/", b), ("Add to the quotient", a, "+", c)]
            result = a+c
        elif mode == 6:
            q = f"A shop packs {a} bags of {b} {item} and has {c} loose {item}. How many {item} does it have altogether?"
            steps = [("Packed items", a, "*", b), ("Include loose items", a*b, "+", c)]
            result = a*b+c
        elif mode == 7:
            q = f"{person} shares {a*b+c} {item} equally among {a} friends after keeping {c}. How many does each friend get?"
            steps = [("Available to share", a*b+c, "-", c), ("Per friend", a*b, "/", a)]
            result = b
        elif mode == 8:
            q = f"{person} buys {a} tickets for {b} euros each and pays {a*b+c} euros. How much change is due in euros?"
            steps = [("Ticket cost", a, "*", b), ("Change due", a*b+c, "-", a*b)]
            result = c
        elif mode == 9:
            q = f"A {a} m by {b} m rectangular garden needs fencing except for a 2 m gate. How many metres of fence are needed?"
            steps = [("Two adjacent sides", a, "+", b), ("Full perimeter", a+b, "*", 2), ("Exclude the gate", 2*(a+b), "-", 2)]
            result = 2*a+2*b-2
        elif mode == 10:
            q = f"A poster measures {a} by {b} cm. What is the combined area in square centimetres of {c} such posters?"
            steps = [("Area of one poster", a, "*", b), ("Combined area", a*b, "*", c)]
            result = a*b*c
        elif mode == 11:
            q = f"A cyclist covers {a*b} km in {b} hours at a constant speed. How many kilometres can they cover in {c} hours at that speed?"
            steps = [("Kilometres per hour", a*b, "/", b), ("Distance at that speed", a, "*", c)]
            result = c*a
        elif mode == 12:
            pct = rng.randrange(5, 95, 5)
            base = a*20
            q = f"A jacket costs {base} euros before a {pct}% discount. What is the discounted price in euros?"
            discount = base*pct//100
            steps = [("Multiply price by percentage points", base, "*", pct), ("Discount", base*pct, "/", 100),
                     ("Price after discount", base, "-", discount)]
            result = base*(100-pct)//100
        elif mode == 13:
            q = f"Of {c*100} records, {a}% are incomplete. How many records are incomplete?"
            steps = [("Records per percentage point", c*100, "/", 100), ("Incomplete records", c, "*", a)]
            result = c*a
        elif mode == 14:
            q = f"The first two scores are {a} and {b}. What third score gives an average of {a+b}?"
            steps = [("Target total", a+b, "*", 3), ("Current total", a, "+", b), ("Required score", 3*(a+b), "-", a+b)]
            result = 2*(a+b)
        elif mode == 15:
            q = f"{person} lit {a} pages par jour pendant {b} jours. Le livre compte {a*b+c} pages. Combien de pages reste-t-il à lire ?"
            steps = [("Pages lues", a, "*", b), ("Pages restantes", a*b+c, "-", a*b)]
            result = c
        elif mode == 16:
            q = f"Un lot de {b} cahiers coûte {b*a} euros. Combien coûtent {c} cahiers au même prix unitaire, en euros ?"
            steps = [("Prix unitaire", b*a, "/", b), ("Prix demandé", c, "*", a)]
            result = c*a
        else:
            q = f"{person} had {x} {item}, received {y} more and donated {min(c,x)}. How many remain?"
            steps = [("After receiving", x, "+", y), ("After donating", x+y, "-", min(c,x))]
            result = x+y-min(c,x)
        lines = []
        for label, left, op, right in steps:
            value = {"+": left+right, "-": left-right, "*": left*right, "/": left//right}[op]
            lines.append(f"{label} = {left} {op} {right} = {value}.")
        answer = "\n".join([*lines, f"Answer: {result}"])
        check_math(answer)
        yield q, answer, "arithmetic/" + str(mode)
