"""Frozen evaluation inventory and word-bounded overlap index."""
import hashlib
import json
import re
import sys
import unicodedata
from collections import defaultdict
from pathlib import Path

PROJECTS = Path("C:/Users/souha/projects")
SITE = PROJECTS / "elfy-release"
ACC = PROJECTS / "elfy-acceptance"
SKILLS = ACC / "v3/skills.json"
TEST = PROJECTS / "elfy-runs/v2/data/test.jsonl"
EXPECTED = "20dc57abb8a64a33c29acecc76cc4ac2ad569b0469a94a220d0d94c68c42b1c4"


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def strings(value):
    if isinstance(value, str):
        yield value
    elif isinstance(value, (list, dict)):
        for v in value.values() if isinstance(value, dict) else value:
            yield from strings(v)


def words(s):
    folded = unicodedata.normalize("NFKD", s.casefold())
    return tuple(re.findall(r"[^\W_]+", "".join(c for c in folded if not unicodedata.combining(c))))


def windows(tokens, n):
    for i in range(len(tokens)-n+1):
        yield tokens[i:i+n]


class Evaluation:
    def __init__(self):
        if digest(SKILLS) != EXPECTED:
            raise ValueError("Frozen skills SHA-256 mismatch")
        spec = json.loads(SKILLS.read_bytes())
        wiki = [json.loads(line) for line in TEST.read_bytes().splitlines() if line.strip()]
        report_dir = SITE / "tools/elfy/v3"
        sys.path.insert(0, str(report_dir))
        try:
            import report_v3
            if report_v3.SITE != SITE:
                raise ValueError("Unexpected ELFY_SITE")
            engine = report_v3.engine_cases(["wiki", "elfy", "elfy1", "anchor", "voice"])
        finally:
            sys.path.pop(0)
        if engine["elfy"] != engine["elfy1"] or any(row not in wiki for row in engine["wiki"]):
            raise ValueError("Engine set selection changed")
        files = [SKILLS, TEST, ACC / "v2/grounded-elfy.json", ACC / "voice-tests.json",
                 SITE / "docs/elfy/anchor.json"]
        self.hashes = {f.relative_to(PROJECTS).as_posix(): digest(f) for f in files}
        questions = {
            "skills": [row[0] for group in spec.values() if isinstance(group, list) for row in group],
            "elfy_and_elfy1": [r["q"] for r in engine["elfy"]],
            "anchor": [turn for r in engine["anchor"] for turn in r["history"]],
            "voice": [r["q"] for r in engine["voice"]],
            "wiki_full": [turn.rsplit("Question:", 1)[-1].strip() for r in wiki for turn in r["history"]],
        }
        self.counts = {k: len(v) for k, v in questions.items()}
        if not all(self.counts.values()):
            raise ValueError("Empty evaluation set")
        self.blocked = defaultdict(set)
        # Index answers, grading strings and wiki context as well as questions.
        for value in strings([spec, engine, wiki]):
            self.blocked[8].update(windows(words(value), 8))
        for question in strings(questions):
            tokens = words(question)
            if 4 <= len(tokens) < 8:
                self.blocked[len(tokens)].add(tokens)
            # Every longer question necessarily contains a forbidden eight-gram.
            self.blocked[8].update(windows(tokens, 8))

    def overlap(self, text):
        tokens = words(text)
        for size, forbidden in self.blocked.items():
            if any(w in forbidden for w in windows(tokens, size)):
                return "eight_gram" if size == 8 else "question_4_to_7"
        return None
