# Elfy v2: state, rollback and next steps (Claude, 27 Dec 2026)

Nothing is deployed. Production still serves the original weights (`1000ae3d…`) and the code from before this work.

## Where things are

| what | where |
|---|---|
| Starting point of this work | git tag `claude-resume-start` (67b9ede) |
| Main line, original weights, grounded path **off** | branch `feature/elfy-27m` |
| Candidate: v2 weights, grounded path **on**, reading line under cards | branch `elfy-v2-candidate` (one commit on top of the main line) |
| v2 runs, checkpoints, int8 exports, eval outputs | `../elfy-runs/v2/` (runs/, eval/, data/, data-v21/) |
| v1 runs (untouched) | `../elfy-runs/v1/` |
| Frozen test sets and hashes | `../elfy-acceptance/v2/` (`FROZEN.sha256`) |
| Results | `docs/elfy/EXPERIMENTS-v2.md` |
| Data provenance and licences | `docs/elfy/DATA-v2.md` |
| Architecture and trust per component | `docs/elfy/ARCHITECTURE.md` |
| Personality spec | `docs/elfy/PERSONALITY.md` |
| Plain-language explanation for Souhail | `docs/elfy/TEACHING.md` |
| 500M plan (not started) | `docs/elfy/SCALING-500M.md` |

Artifacts (int8 combined SHA-256): original `1000ae3d…`; v2 step 4000 (candidate) `1933b07a…`; v2 step 1600
`4101334a…`; no-replay ablation `0042d9c1…`; v2.1 step 4000 `8f1fc45c…`. Checkpoint `.pt` files sit beside each export.

## What changed (main line)

1. Portfolio questions: BM25 sentence retrieval over published facts and notes (`src/llm/retrieve.ts`) with a
   focus check that refuses when the question asks for an attribute the evidence doesn't contain (salary, manager, grade…).
2. A verified grounded-reading path for the 27.5M network (`policy.ts`: `grounded()` verifier, device speed gate),
   switched off by `GROUNDED_VOICE = false` in `src/llm/config.ts`.

## Candidate branch adds

- `src/llm/voice/elfy-a.bin`, `elfy-b.bin` = v2 step 4000 halves (`full-replay/step-4000-a.bin`, `-b.bin`).
- `GROUNDED_VOICE = true`. Cards show at once; if the network's own reading of the card passes the word-for-word check,
  one extra line appears under the card, labelled as Elfy's own model.
- `static/elfy.html` transparency text updated with the measured numbers.

Regression on the candidate: unit 63/63, site 8/8, browser 37/38 (the one failure expects the reply text
"Training isn't finished", which already did not exist in the source at `claude-resume-start`; stale test),
frozen suite 105/105 with the new weights, Edge acceptance 25/25 turns, desktop median 73 ms / p95 80 ms,
phone median 75 ms; one phone turn took 2.4 s because a free-chat reply queued behind a reading still running.

## Rollback

- Candidate not wanted: `git checkout feature/elfy-27m` (original weights and behaviour). Nothing else to undo.
- Undo all of this work: `git checkout claude-resume-start` or `git reset --hard claude-resume-start` on a copy.
- Weights only: copy `../elfy-runs/v2/runs/roundtrip-original/` shards, or `git show claude-resume-start:src/llm/voice/elfy-a.bin`.

## Honest limitations

- The network answers from one card about a quarter of the time in the product condition (10/40 shown); the rest falls
  back to the card. Its line usually restates the card's first sentence, so it demonstrates reading more than it adds
  information. Whether that line is worth showing is a design decision for Souhail.
- Transfer to paraphrased questions is weak (title-matching shortcut, `EXPERIMENTS-v2.md` §2). v2.1 did not fix it.
- Frozen holdout for the router: 26/30 known, 24/30 unknown; the dev-set 40/40 was partly fitted. That holdout is spent.
- Anchor probes moved 12/24 → 10/24 with the candidate weights (2 probes; within noise but not zero).
- All suites are small (24–160 items). Differences of one or two items are not evidence.
- Wikipedia text is CC BY-SA; if the fine-tuned weights are published, attribution and share-alike apply to the data
  (see `DATA-v2.md`).

## Commands

From `elfy-release` (Python is `../story-model/.venv/Scripts/python.exe`):

    npm test; npm run test:site; npm run test:browser; npm run build
    node tools/elfy/evaluate.mjs <new-name>
    node tools/elfy/v2/engine_eval.mjs <name> <combined.bin>      # SETS=wiki,elfy,elfy1,voice,anchor
    python tools/elfy/v2/score_eval.py <name>; node tools/elfy/v2/product_eval.mjs <name> [elfy1]
    <python> tools/elfy/v2/train_ground.py <new-run> [--data data-v21] [--replay 0] [--freeze 6] [--stop N]
    <python> tools/elfy/v2/export_v2.py <run> <step>; <python> tools/elfy/v2/quant_compare.py <eval> <ckpt.pt>

From `../elfy-acceptance`: `node browser.mjs <new-name>`, `node score.mjs <new-name>`,
`node recruiter.mjs <name> <spec.json>` then `node v2/recruiter-score.mjs <name>-recruiter.json -v <spec>`.

## Next steps, in order

1. Souhail decides: keep the candidate's reading line or not; then whether to deploy (needs his explicit approval).
2. Write a new development set for the holdout failure patterns (paraphrased insurance questions, evasive near-topic
   replies), fix them with reusable mechanisms, then write and freeze a **new** holdout.
3. Next curriculum: multi-part questions whose answer spans two sentences, paraphrased questions without the title,
   graded for completeness. Keep replay.
4. Free a second worker or make readings cancellable so a reading never delays the next reply.
5. ~100M pilot only with rented compute and an approved budget (`SCALING-500M.md`).
