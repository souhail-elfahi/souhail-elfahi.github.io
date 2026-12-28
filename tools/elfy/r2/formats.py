"""Generate exact-output tasks and check content as well as presentation."""
import json
import re

WORDS = """maple pine oak willow cedar birch elm spruce beech ash
red blue amber green white silver yellow grey orange purple
Mars Earth Jupiter Saturn Venus Neptune Mercury Uranus
river lake valley island hill forest coast desert garden field
copper gold iron zinc steel bronze glass wood stone paper
lemon apple peach plum banana cherry fig grape berry pear
otter fox whale eagle bear panda horse cat dolphin tiger""".split()
CITIES = "Lille Lyon Paris Rabat Nice Madrid Rome London Oslo Tokyo Berlin Dakar".split()
PEOPLE = "Ana Sam Lou Mia Alex Kai Iris Noor Max Amir Lina Zoe".split()
OBJECTS = "books pens photos tickets cards stamps boxes cups keys maps".split()
KEYS = [("city", "count"), ("name", "score"), ("item", "stock"), ("team", "points"),
        ("destination", "seats"), ("owner", "total"), ("label", "value")]


def verify(mode, answer, expected, n):
    if mode in ("bullets", "numbered", "lines"):
        lines = answer.splitlines()
        prefixes = {"bullets": "- ", "numbered": "{}. ", "lines": ""}
        return len(lines) == n and all(line == prefixes[mode].format(i) + word
                                       for i, (line, word) in enumerate(zip(lines, expected, strict=True), 1))
    if mode == "json":
        return json.loads(answer, object_pairs_hook=list) == list(expected.items())
    if mode == "sentence":
        return answer == expected and bool(re.fullmatch(r"[^.!?\n]+[.!?]", answer))
    if mode == "upper":
        return answer.isupper() and answer == expected.upper()
    if mode == "lower":
        return answer.islower() and answer == expected.lower()
    if mode == "under":
        return len(answer.split()) < n and answer == expected
    if mode == "words":
        return len(answer.split()) == n and answer.split() == expected
    raise ValueError(mode)


def formats(rng):
    for i in range(5400):
        mode = ("bullets", "numbered", "lines", "json", "sentence", "upper", "lower", "under", "words")[i % 9]
        n = rng.randint(2, 6)
        words = rng.sample(WORDS, n)
        person, city, obj = rng.choice(PEOPLE), rng.choice(CITIES), rng.choice(OBJECTS)
        count = rng.randint(2, 999)
        if mode in ("bullets", "numbered", "lines"):
            rule, prefix = {
                "bullets": (f"exactly {n} bullet points starting with '- '", "- "),
                "numbered": (f"a numbered list of {n} lines starting with '1. '", "{}. "),
                "lines": (f"exactly {n} plain lines without markers", "")
            }[mode]
            order = rng.choice(("in reverse order", "in alphabetical order ignoring case", "in the same order"))
            expected = {"in reverse order": words[::-1], "in alphabetical order ignoring case": sorted(words, key=str.lower),
                        "in the same order": words}[order]
            q = f"Return these words {order} as {rule}. One word per line, no commentary.\n" + ", ".join(words)
            a = "\n".join(prefix.format(j) + word for j, word in enumerate(expected, 1))
        elif mode == "json":
            key, number = rng.choice(KEYS)
            value = city if key in ("city", "destination") else obj if key == "item" else person
            q = f'Return only a JSON object with two keys in order: "{key}" (string) = {value}, "{number}" (integer) = {count}.'
            expected = {key: value, number: count}
            a = json.dumps(expected)
        elif mode == "sentence":
            q = f"Write exactly one sentence using these facts: name = {person}, location = {city}, owns = {count} {obj}."
            a = expected = f"{person} owns {count} {obj} in {city}."
        elif mode in ("upper", "lower"):
            expected = rng.choice([f"{person} visits {city} in May.", f"Send {count} {obj} to {city}.",
                                   f"{person} found {count} {obj}.", " ".join(words).title()])
            q = f"Rewrite only the following text in {mode}case, keeping punctuation:\n{expected}"
            a = expected.upper() if mode == "upper" else expected.lower()
        elif mode == "under":
            n = rng.randint(3, 7)
            q = f"In under {n} words, give the quantity and item only. {person} brought {count} {obj} to {city}."
            a = expected = f"{count} {obj}"
        else:
            sequence = words + rng.sample([w for w in WORDS if w not in words], 3)
            first = rng.choice([True, False])
            q = f"Copy only the {'first' if first else 'last'} {n} words, in order. Use exactly {n} words.\n" + " ".join(sequence)
            expected = sequence[:n] if first else sequence[-n:]
            a = " ".join(expected)
        if not verify(mode, a, expected, n):
            raise ValueError((mode, q, a))
        yield q, a, "formats/" + mode
