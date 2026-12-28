"""Elfy round 2: chat-only practice from the v2 candidate, adding Codex's verified round-2 data (story-model/data/elfy/r2.bin,
built by story-model/prep_r2.py from data/elfy-r2). Same trainer, checks and resume logic as overnight_train.py; only the
chat mixture changes. Use --read 0.

    ../story-model/.venv/Scripts/python.exe tools/elfy/v3/round2_train.py --read 0 --chat .7 --run r2a
"""
import overnight_train as t

t.MIX["chat"] = {"elfy:r2": .15, "smoltalk": .18, "french": .08, "gsm8k": .06, "reading": .18, "fineweb": .03,
                 "finemath": .02, **{f"elfy:{k}": .30 * v for k, v in t.ELFY.items()}}

if __name__ == "__main__":
    import argparse
    p = argparse.ArgumentParser()
    p.add_argument("--read", type=float, default=0.0)
    p.add_argument("--chat", type=float, default=.7)
    p.add_argument("--lr", type=float, default=3e-4)
    p.add_argument("--run", default="r2a")
    t.main(p.parse_args())
