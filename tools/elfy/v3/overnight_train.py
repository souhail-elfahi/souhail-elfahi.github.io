"""Elfy v3: one night of continued training on the priority datasets. Resumable: run it again after any stop.

    ../story-model/.venv/Scripts/python.exe tools/elfy/v3/overnight_train.py                 # the night
    ../story-model/.venv/Scripts/python.exe tools/elfy/v3/overnight_train.py --read .03 --chat .03 --run smoke

Starts from the v2 candidate (elfy-runs/v2/runs/full-replay/step-4000.pt), never overwrites it.
Phase 1 "read" (continued pre-training): the mixture recommended in the brief.
Phase 2 "chat" (instruction practice): SmolTalk, French conversations, GSM8K train, grounded reading, Elfy's own chat mix.
Same model, optimizer (Muon + AdamW) and window training as the original night run (story-model/night/night.py).
Writes ../elfy-runs/v3/<run>/: log.jsonl, last.pt (resume), pre.pt (end of reading), final.pt.
"""
import argparse, json, math, os, re, sys, time
from dataclasses import asdict
import numpy as np, torch
import torch.nn.functional as F

from skills_eval import SITE, KINDS, digest, frozen_spec

STORY = SITE.parent / "story-model"
START = SITE.parent / "elfy-runs/v2/runs/full-replay/step-4000.pt"
sys.path.insert(0, str(STORY / "night"))
from common import SIZE, LM, tok, END  # noqa: E402

BATCH, ACCUMULATE, CTX = 10, 3, SIZE.ctx
ELFY = {"clean3": .12, "guide2": .08, "persona2": .09, "ml": .13, "guide": .11, "honest": .08, "french": .08,
        "darija2": .04, "facts": .05, "sums": .07, "skills": .01, "tales": .01, "simple": .065, "wiki": .065}
MIX = {
    "read": {"fineweb": .40, "cosmo": .20, "finemath": .15, "python": .10, "frwiki": .10,
             **{f"elfy:{k}": .05 * v for k, v in ELFY.items()}},
    "chat": {"smoltalk": .22, "french": .10, "gsm8k": .08, "reading": .15, "fineweb": .04, "finemath": .04, "python": .02,
             **{f"elfy:{k}": .35 * v for k, v in ELFY.items()}},
}
amp = dict(device_type="cuda", dtype=torch.bfloat16)


def schedule(a, hours, step):
    if hours < a.read:
        warm = min(1, (step + 1) / 300)
        return "read", a.lr * warm * (.12 + .44 * (1 + math.cos(math.pi * hours / a.read)))
    progress = (hours - a.read) / a.chat
    return "chat", a.lr * .25 * (.1 + .45 * (1 + math.cos(math.pi * progress)))


def question_index():
    """Find verbatim prompts even inside older replay data that bypassed prep_v3."""
    spec = frozen_spec()
    questions = [q for k in KINDS for q, _ in spec[k]]
    acc = SITE.parent / "elfy-acceptance"
    questions += [r["q"] for r in json.loads((acc / "v2/grounded-elfy.json").read_bytes())["cases"]]
    questions += [r["history"][0] for r in json.loads((SITE / "docs/elfy/anchor.json").read_bytes())]
    return index_patterns({tuple(tok.encode(prefix + text).ids) for q in questions
                           for text in (q, q.lower()) for prefix in ("", " ")})


def index_patterns(patterns):
    # Index a relatively rare adjacent token pair. Verify the whole pattern on
    # every hit, so hash collisions never discard an unrelated document.
    table = np.zeros(256 * SIZE.vocab, dtype=bool)
    by_pair = {}
    for ids in patterns:
        if len(ids) < 2:
            raise ValueError(f"short prompt {ids}")
        i = max(range(len(ids) - 1), key=lambda j: min(ids[j:j+2]))
        a, b = ids[i:i+2]
        table[(a << 8) ^ b] = True
        by_pair.setdefault((a, b), []).append((i, ids))
    return table, by_pair


def clean_starts(data, index):
    """Cumulative counts and offsets for uniform sampling of clean CTX+1 windows."""
    table, by_pair = index
    ends, hits = [], set()
    for lo in range(0, len(data), 2**20):
        block = data[lo:lo + 2**20]
        if block.max() >= SIZE.vocab:
            raise ValueError("out-of-vocabulary token")
        ends.extend((lo + np.flatnonzero(block == END)).tolist())
        n = min(len(block), len(data) - lo - 1)
        keys = (block[:n].astype(np.uint32) << 8) ^ data[lo+1:lo+n+1]
        for j in (lo + np.flatnonzero(table[keys])).tolist():
            for offset, ids in by_pair.get((int(data[j]), int(data[j+1])), ()):
                start = j - offset
                if start >= 0 and data[start:start+len(ids)].tolist() == list(ids):
                    hits.add(start)
    if not ends or ends[0] != 0:
        raise ValueError("missing initial END")
    ends.append(len(data))
    blocked = np.unique(np.searchsorted(ends, sorted(hits), side="right") - 1)
    counts, offsets, left, total = [], [], 0, 0
    for doc in [*blocked, len(ends)-1]:
        count = ends[doc] - left - CTX
        if count > 0:
            offsets.append(left - total)
            total += count
            counts.append(total)
        left = ends[min(doc + 1, len(ends)-1)]
    if not total:
        raise ValueError("no clean windows")
    return np.array(counts), np.array(offsets), len(blocked)


def sample(source, rng):
    data, counts, offsets = source
    k = rng.integers(counts[-1])
    return data, k + offsets[counts.searchsorted(k, side="right")]


def ready_pair(path, held, info):
    return all(p.is_file() and p.stat().st_size == 2 * info.get(key, 0) > 2 * CTX
               for p, key in [(path, "train_tokens"), (held, "valid_tokens")])


def open_data(skip_python=False):
    manifest = json.loads((STORY / "data/elfy3/manifest.json").read_bytes())
    index = question_index()
    data, valid, files, dropped = {}, {}, {}, {}
    for name in sorted({*MIX["read"], *MIX["chat"]}):
        old = name.startswith("elfy:") or name == "cosmo"
        folder = STORY / "data" / ("elfy" if old else "elfy3")
        stem = name.removeprefix("elfy:")
        path = folder / f"{stem}.bin"
        held = folder / f"{stem}_valid.bin"
        if not old:
            info = manifest.get(name, {})
            ready = ready_pair(path, held, info)
            if name == "python" and (skip_python or not ready):
                print("Python-Edu omitted for this run. Renormalizing both mixtures.", flush=True)
                continue
            if not ready:
                raise ValueError(f"manifest mismatch or incomplete data for {name}")
        d = np.memmap(path, dtype=np.uint16, mode="r")
        counts, offsets, dropped[name] = clean_starts(d, index)
        data[name] = d, counts, offsets
        files[name] = digest(path)
        if held.is_file() and held.stat().st_size > 2 * CTX:
            valid[name] = np.memmap(held, dtype=np.uint16, mode="r")
            if valid[name].max() >= SIZE.vocab:
                raise ValueError(f"invalid validation token in {held}")
            files[name + "_valid"] = digest(held)
        if not old and (not ready_pair(path, held, info) or
                        ("sha256" in info and info["sha256"] != [files[name], files[name + "_valid"]])):
            raise ValueError(f"changed or corrupt data for {name}")
    print("Excluded documents:", dropped, flush=True)
    return data, valid, files, dropped


def mixture(data):
    result = {}
    for phase, mix in MIX.items():
        total = sum(v for k, v in mix.items() if k in data)
        result[phase] = {k: v / total for k, v in mix.items() if k in data}
    return result


def windows(pairs):
    w = torch.from_numpy(np.stack([d[i: i + CTX + 1] for d, i in pairs]).astype(np.int64)).pin_memory().cuda(non_blocking=True)
    return w[:, :-1], w[:, 1:]


def loss_of(net, x, y):
    with torch.autocast(**amp):
        out = net(x)
    return F.cross_entropy(out.float().reshape(-1, SIZE.vocab), y.reshape(-1))


@torch.no_grad()
def test_loss(net, valid):
    per = {}
    for n in ("fineweb", "finemath", "python", "frwiki", "cosmo", "smoltalk", "french", "gsm8k", "reading", "elfy:persona2", "elfy:guide2"):
        v = valid.get(n)
        if v is None:
            continue
        g = np.random.default_rng(1)  # the same windows every time
        per[n] = round(sum(loss_of(net, *windows([(v, g.integers(0, len(v) - CTX)) for _ in range(BATCH)])).item() for _ in range(6)) / 6, 3)
    if not all(map(math.isfinite, per.values())):
        raise ValueError('non-finite validation loss')
    return per


def save(path, **state):
    torch.save(state, path.with_suffix(".tmp"))
    os.replace(path.with_suffix(".tmp"), path)


def restore_log(path, size):
    # Discard uncheckpointed rows and any torn write after the last commit.
    if path.stat().st_size < size:
        raise ValueError("log shorter than checkpoint")
    with path.open("r+b") as f:
        f.truncate(size)


def verify_completed(run, settings):
    """A complete filename alone cannot identify the model used for evaluation."""
    state = torch.load(run / "last.pt", map_location="cpu", weights_only=True)
    args = settings["args"]
    if (state["settings"] != settings or state["hours"] < args["read"] + args["chat"]
            or state["pre_sha"] != digest(run / "pre.pt")
            or state["log_bytes"] != (run / "log.jsonl").stat().st_size):
        raise ValueError("completed run does not match last.pt")
    final = torch.load(run / "final.pt", map_location="cpu", weights_only=True)
    if (final["config"] != state["config"] or final["model"].keys() != state["model"].keys()
            or any(not torch.equal(p, state["model"][k]) for k, p in final["model"].items())):
        raise ValueError("final.pt differs from last.pt")


def main(a):
    if not re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9_-]*", a.run) or a.run.lower() == "eval":
        raise ValueError("invalid run name")
    total = a.read + a.chat
    if not (min(a.read, a.chat) >= 0 and 0 < total < math.inf and 0 < a.lr < math.inf):
        raise ValueError("invalid duration or learning rate")
    run = SITE.parent / "elfy-runs/v3" / a.run
    last, pre, final = (run / f"{n}.pt" for n in ("last", "pre", "final"))
    log, meta = run / "log.jsonl", run / "start.json"
    old = json.loads(meta.read_bytes()) if meta.exists() else None
    if old and old["args"] != vars(a):
        raise ValueError("run arguments changed, choose another --run")
    if final.exists():
        if not (old and old.get("version") == 2 and pre.exists() and last.exists()):
            raise ValueError("incomplete or legacy run, choose another --run")
        verify_completed(run, old)
        return
    if last.exists() and not old:
        raise ValueError("missing start.json")
    data, valid, files, dropped = open_data(bool(old and "python" not in old["mix"]["read"]))
    mix = mixture(data)
    settings = dict(version=2, args=vars(a), mix=mix, files=files, excluded=dropped,
                    start=str(START), sha256=digest(START), config=asdict(SIZE),
                    batch=BATCH, accumulate=ACCUMULATE, tokenizer=digest(STORY / "tokenizer-elfy.json"))
    if old and old != settings:
        raise ValueError("training inputs changed, choose another --run")
    run.mkdir(parents=True, exist_ok=True)
    torch.manual_seed(0)
    torch.set_float32_matmul_precision("high")
    ck = torch.load(last if last.exists() else START, map_location="cpu", weights_only=True)
    if ck["config"] != asdict(SIZE):
        raise ValueError("checkpoint config differs")
    net = LM(SIZE)
    net.load_state_dict(ck["model"])
    net.cuda()
    matrices = [q for n, q in net.named_parameters() if q.dim() > 1 and n != "tok.weight"]
    opts = [torch.optim.Muon(matrices, lr=a.lr, weight_decay=.1, momentum=.95, adjust_lr_fn="match_rms_adamw"),
            torch.optim.AdamW([{"params": [net.tok.weight], "weight_decay": .05}, {"params": [q for q in net.parameters() if q.dim() < 2], "weight_decay": 0}],
                              lr=a.lr, betas=(.9, .95), fused=True)]
    step, seen, hours = 0, 0, 0.0
    rng = np.random.default_rng(7)
    if last.exists():
        if ck["settings"] != settings:
            raise ValueError("checkpoint does not match start.json")
        for o, state in zip(opts, ck["opts"], strict=True):
            o.load_state_dict(state)
        step, seen, hours = ck["step"], ck["tokens"], ck["hours"]
        rng.bit_generator.state = ck["rng"]
        torch.set_rng_state(ck["cpu_rng"])
        torch.cuda.set_rng_state(ck["cuda_rng"])
        if hours >= a.read and (not pre.exists() or digest(pre) != ck["pre_sha"]):
            raise ValueError("missing or inconsistent reading checkpoint")
        restore_log(log, ck["log_bytes"])
        print(f"resuming at step {step:,}, {seen / 1e6:,.0f} M tokens, {hours:.2f} h", flush=True)
    else:
        tmp = meta.with_suffix(".tmp")
        tmp.write_text(json.dumps(settings, indent=1), encoding="utf8")
        tmp.replace(meta)
        row = dict(step=0, phase="start", test=test_loss(net.eval(), valid), time=time.strftime("%H:%M"))
        log.write_text(json.dumps(row) + "\n", encoding="utf8")
        if not a.read:
            save(pre, config=asdict(SIZE), model=net.state_dict())
    del ck
    quick = total < .5
    print(f"{net.params:,} parameters | read {a.read} h then chat {a.chat} h | run {a.run}", flush=True)

    def checkpoint():
        save(last, config=asdict(SIZE), model=net.state_dict(), opts=[o.state_dict() for o in opts],
             settings=settings, rng=rng.bit_generator.state, cpu_rng=torch.get_rng_state(),
             cuda_rng=torch.cuda.get_rng_state(), step=step, tokens=seen, hours=hours,
             log_bytes=log.stat().st_size, pre_sha=digest(pre) if hours >= a.read else None)

    recent, since, mark, saved = [], time.monotonic(), seen, time.monotonic()
    net.train()
    while hours < total:
        phase, lr = schedule(a, hours, step)
        keys, share = list(mix[phase]), list(mix[phase].values())
        for o in opts:
            for g in o.param_groups:
                g["lr"] = lr
            o.zero_grad(set_to_none=True)
        tot, started = 0, time.monotonic()
        for _ in range(ACCUMULATE):
            picked = [sample(data[keys[k]], rng) for k in rng.choice(len(keys), BATCH, p=share)]
            loss = loss_of(net, *windows(picked)) / ACCUMULATE
            loss.backward()
            tot += loss.detach()
            seen += BATCH * CTX
        torch.nn.utils.clip_grad_norm_(net.parameters(), 1., error_if_nonfinite=True)
        if not torch.isfinite(tot).item():
            raise ValueError("nonfinite training loss, preserving last checkpoint")
        for o in opts:
            o.step()
        step += 1
        recent.append(tot)
        hours += min(time.monotonic() - started, 30) / 3600
        boundary = phase == "read" and hours >= a.read
        if boundary:
            hours = a.read  # preserve the full chat budget, even in a short smoke run
        end = hours >= total
        due = time.monotonic() - saved > 600 or boundary or end
        if step % (20 if quick else 500) == 0 or due:
            train_loss = torch.stack(recent).mean().item()
            recent = []
            rate = (seen - mark) / (time.monotonic() - since)
            row = dict(step=step, phase=phase, tokens=seen, hours=round(hours, 6), lr=lr, train=round(train_loss, 3),
                       test=test_loss(net.eval(), valid), rate=round(rate), time=time.strftime("%H:%M"))
            net.train()
            with log.open("a", encoding="utf8") as f:
                f.write(json.dumps(row, allow_nan=False) + "\n")
            print(f"{row['time']} | step {step:,} | {phase} | {seen / 1e6:,.0f} M | {hours:.2f} h | {rate:,.0f} tok/s | train {train_loss:.3f}", flush=True)
            since, mark = time.monotonic(), seen
        if due:
            if boundary:
                save(pre, config=asdict(SIZE), model=net.state_dict())
            checkpoint()
            saved = time.monotonic()
    save(final, config=asdict(SIZE), model=net.state_dict())
    print(f"done: {seen / 1e6:,.0f} M tokens in {hours:.2f} h -> {final}", flush=True)


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--read", type=float, default=4.6, help="hours of continued pre-training")
    p.add_argument("--chat", type=float, default=1.3, help="hours of instruction practice")
    p.add_argument("--lr", type=float, default=3e-4)
    p.add_argument("--run", default="night")
    main(p.parse_args())
