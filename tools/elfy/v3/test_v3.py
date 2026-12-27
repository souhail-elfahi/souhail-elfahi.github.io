"""CPU-only v3 regression tests. No training, network, or external writes."""
import json, os, sys, tempfile, unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
os.environ["CUDA_VISIBLE_DEVICES"] = ""
# Also support a staging worktree next to a separate elfy-release checkout.
for parent in HERE.parents:
    if (parent / "story-model/night/common.py").is_file():
        os.environ.setdefault("ELFY_SITE", str(parent / "elfy-release"))
        break

import numpy as np
import torch
import overnight_train as train
import skills_eval as skills
import export_v3 as export
import report_v3 as report


class Training(unittest.TestCase):
    def test_incomplete_pair(self):
        with tempfile.TemporaryDirectory(dir=HERE) as tmp:
            path, held = Path(tmp)/"python.bin", Path(tmp)/"python_valid.bin"
            n = train.CTX + 1
            info = dict(train_tokens=n, valid_tokens=n)
            self.assertFalse(train.ready_pair(path, held, info))
            path.write_bytes(bytes(n * 2))
            held.write_bytes(b"")
            self.assertFalse(train.ready_pair(path, held, info))
            held.write_bytes(bytes(n * 2))
            self.assertTrue(train.ready_pair(path, held, info))
            path.write_bytes(bytes(n * 2 - 1))
            self.assertFalse(train.ready_pair(path, held, info))

    def test_lr_and_mix(self):
        a = SimpleNamespace(read=4., chat=1., lr=.001)
        self.assertAlmostEqual(train.schedule(a, 0, 0)[1], a.lr / 300)
        self.assertAlmostEqual(train.schedule(a, 4-1e-8, 300)[1], a.lr * .12)
        self.assertEqual(train.schedule(a, 4, 300), ("chat", a.lr * .25))
        self.assertAlmostEqual(train.schedule(a, 5, 301)[1], a.lr * .025)
        for omit in (True, False):
            names = set().union(*train.MIX.values())
            if omit:
                names.remove("python")
            for mix in train.mixture(names).values():
                self.assertAlmostEqual(sum(mix.values()), 1)
                self.assertEqual("python" in mix, not omit)

    def test_clean_windows(self):
        n = train.CTX
        clean = [train.END] + [10] * n
        data = np.array(clean + [train.END, 11, 12, 13, 14] + clean, dtype=np.uint16)
        counts, offsets, hits = train.clean_starts(data, train.index_patterns([(11, 12, 13)]))
        self.assertEqual(hits, 1)
        self.assertEqual(counts.tolist(), [1, 2])
        rng = np.random.default_rng(42)
        self.assertEqual({train.sample((data, counts, offsets), rng)[1] for _ in range(50)}, {0, n+6})
        with self.assertRaises(ValueError):
            train.clean_starts(data, train.index_patterns([(10, 10)]))

    def test_checkpoint_roundtrip(self):
        rng = np.random.default_rng(12)
        rng.integers(10, size=47)
        with tempfile.TemporaryDirectory(dir=HERE) as tmp:
            ck, log = Path(tmp)/"last.pt", Path(tmp)/"log"
            log.write_bytes(b"ok\npartial")
            train.save(ck, config=train.asdict(train.SIZE), rng=rng.bit_generator.state,
                       cpu_rng=torch.get_rng_state(), log_bytes=3)
            state = torch.load(ck, map_location="cpu", weights_only=True)
            again = np.random.default_rng()
            again.bit_generator.state = state["rng"]
            self.assertEqual(rng.bytes(128), again.bytes(128))
            self.assertEqual(state["config"]["ctx"], train.CTX)
            train.restore_log(log, state["log_bytes"])
            self.assertEqual(log.read_bytes(), b"ok\n")
            with self.assertRaises(ValueError):
                train.restore_log(log, 8)

    def test_config_and_prompt(self):
        spec = skills.frozen_spec()
        self.assertEqual(sum(len(spec[k]) for k in skills.KINDS), 90)
        from common import USER, BOT
        q = spec["math"][0][0]
        ids = train.tok.encode("<|endoftext|><|user|>" + q + "<|assistant|>").ids
        self.assertEqual(ids, [train.END, USER, *train.tok.encode(q).ids, BOT])
        ck = torch.load(train.START, map_location="cpu", weights_only=True)
        self.assertEqual(ck["config"], train.asdict(train.SIZE))
        self.assertTrue(all(x.device.type == "cpu" for x in ck["model"].values()))


class Grading(unittest.TestCase):
    def test_numbers(self):
        for text in ("It is -8.", "8.5", "It is 8 then 18.", "No numbers"):
            self.assertFalse(skills.math_ok(text, "8"))
        self.assertTrue(skills.math_ok("It is 8.00.", "8"))
        self.assertFalse(skills.grade("knowledge", "17", "seven|7"))
        self.assertFalse(skills.grade("knowledge", "million", "lion"))
        self.assertTrue(skills.grade("knowledge", "Seven.", "seven|7"))

    def test_format(self):
        self.assertFalse(skills.format_ok('```json\n{"city":"Paris"}\n```', "json:city=Paris"))
        self.assertTrue(skills.format_ok('{"city":"Paris"}', "json:city=Paris"))
        self.assertTrue(skills.format_ok("Gravity attracts objects.", "sentences:1"))
        self.assertFalse(skills.format_ok("First complete sentence. Then more", "sentences:1"))
        self.assertFalse(skills.format_ok("- - -", "words:3"))

    def test_python(self):
        test = "square(3)==9 and square(-2)==4"
        self.assertTrue(skills.python_ok("Here\n```python\ndef square(n): return n**2\n```\nDone", test))
        for answer in ["def square(n): return n", "def square(n): exit(0)",
                       "def square(n): return open('a')", "def square(n): return n.__class__",
                       "def square(n): return n*n\nraise SystemExit(0)"]:
            self.assertFalse(skills.python_ok(answer, test))

    def test_baselines(self):
        spec = skills.frozen_spec()
        for name in ("original", "v2-candidate"):
            path = report.RUNS / f"v3/eval/{name}-skills.json"
            if path.exists():
                rows = json.loads(path.read_bytes())["rows"]
                self.assertEqual(len(skills.rescore(rows, spec)), 6)
                with self.assertRaises(ValueError):
                    skills.rescore(rows[::-1], spec)


class Outputs(unittest.TestCase):
    def test_report_without_baselines(self):
        spec = skills.frozen_spec()
        rows = [dict(kind=k, q=q, want=w, a="") for k in skills.KINDS for q, w in spec[k]]
        with tempfile.TemporaryDirectory(dir=HERE) as tmp:
            root = Path(tmp)
            folder = root / "v3/demo"
            folder.mkdir(parents=True)
            (root / "v3/eval").mkdir()
            (root / "v2/eval").mkdir(parents=True)
            for stage in ("pre", "final"):
                ck = folder / f"{stage}.pt"
                ck.write_bytes(stage.encode())
                (root / f"v3/eval/v3-demo-{stage}-skills.json").write_text(
                    json.dumps(dict(rows=rows, sha256=skills.digest(ck))))
            meta = dict(args=dict(read=1, chat=1), mix=dict(read={}), excluded={})
            (folder / "start.json").write_text(json.dumps(meta))
            log = [dict(step=0, phase="start", test=dict(x=1)),
                   dict(step=1, phase="chat", hours=2, tokens=100, test=dict(x=2))]
            (folder / "log.jsonl").write_text("\n".join(map(json.dumps, log)))
            weights = folder / "final.bin"
            weights.write_bytes(b"export")
            suite = skills.digest(skills.SITE.parent / "elfy-acceptance/v2/grounded-elfy.json")
            for suffix, key in [("", "wiki"), ("-elfy1", "elfy1")]:
                result = dict(weights=skills.digest(weights), suite=suite, sets={key: [1]})
                (root / f"v2/eval/v3-demo{suffix}.json").write_text(json.dumps(result))
            with patch.object(report, "RUNS", root), patch.object(report, "run_text", return_value="scores"), \
                    patch.dict(os.environ, V3_SETS="wiki"):
                report.report("demo")
            md = (folder / "MORNING.md").read_text(encoding="utf8")
            self.assertIn("v3 after reading | v3 final", md)
            self.assertNotIn("Deployed", md)
            self.assertEqual(md.count("| 1 | chat |"), 1)

    def test_atomic_export(self):
        with tempfile.TemporaryDirectory(dir=HERE) as tmp:
            src = Path(tmp) / "final.pt"
            out = export.publish(src, b"abcde")
            a, b = src.with_name("final-a.bin"), src.with_name("final-b.bin")
            b.unlink()
            export.publish(src, out.read_bytes())
            self.assertEqual(a.read_bytes() + b.read_bytes(), out.read_bytes())
            with self.assertRaises(FileExistsError):
                export.publish(src, b"abcdf")

    def test_bad_tensor(self):
        header = dict(config={}, tensors={"x": dict(shape=[1], at=0)})
        for p in (torch.zeros(2), torch.tensor([float("nan")])):
            with self.assertRaises(ValueError):
                export.render(dict(config={}, model={"x": p}), bytes(4), 0, header, lambda p: {})

    def test_report_errors(self):
        with patch.object(report.subprocess, "run", return_value=SimpleNamespace(
                returncode=1, stderr="broken", stdout="partial")):
            with self.assertRaisesRegex(RuntimeError, "broken"):
                report.run_text(["score"])
        with tempfile.TemporaryDirectory(dir=HERE) as tmp:
            path = Path(tmp) / "out.json"
            path.write_text(json.dumps(dict(weights="a", suite="x", sets={"elfy": [1]})))
            report.verify_engine(path, "a", ["elfy"], "x")
            for sha, sets in [("b", ["elfy"]), ("a", ["wiki"])]:
                with self.assertRaises(ValueError):
                    report.verify_engine(path, sha, sets, "x")


if __name__ == "__main__":
    unittest.main(verbosity=2)
