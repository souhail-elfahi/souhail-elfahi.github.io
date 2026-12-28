# Neural experiments, v2 (Claude, 27 Dec 2026)

All runs start from the verified original checkpoint `story-model/runs/night/final.pt`
(SHA-256 `05b59ee1…bbbe98`, 27,534,720 parameters). Nothing in `../elfy-runs/v1` was modified; v2 outputs are in
`../elfy-runs/v2/`. Hardware: NVIDIA RTX 3050 Laptop, 4 GB, PyTorch 2.14.1+cu130, bf16 autocast.

## 0. Review of the interrupted anchor experiment (v1, `tools/elfy/anchor.py`)

| Question | Finding (from artifacts) |
|---|---|
| Did training complete? | Yes. Both controls finished; `docs/elfy/anchor-training.json` holds full curves. |
| Which checkpoint? | The original `final.pt` (hash matches). |
| Regularization | Upper 6 of 12 blocks trainable (10,621,440 params); embeddings and lower blocks frozen. Control A `voice-only`: λ=0. Control B `voice-replay`: λ=0.7 × KL(current ‖ frozen original) on 5 replay rows per step from an 84-row replay pool. AdamW lr 1.6e-5, batch 7. |
| Data size | **42 voice examples × 7 epochs = 42 optimizer steps, about 5 seconds per run.** |
| New checkpoints | `elfy-runs/v1/voice-only.{pt,bin}`, `elfy-runs/v1/voice-replay.{pt,bin}` |
| Free generation (24 anchor probes, `raw-anchor*.json`) | original 12/24, v1 tool-stage 13/24, voice-only 12/24, voice-replay 11/24 |
| Prior capabilities | Validation loss on the other v1 domains barely moved (concept 5.54 → 5.30/5.40). |
| Personality | No measurable gain. Unrelated French questions still collapse into "Je suis Elfy, un petit modèle de langue…". |
| Still running? | No process; GPU idle at handoff. |
| Decision | **Reject; do not resume.** 42 steps on 42 examples cannot test "regularized personality SFT". The anchor grader is also too lenient: a French identity sentence satisfies the `modèle` keyword in "Comment savoir si une prédiction est fiable ?", so some anchor passes are canned replies. |

### Why the v1 curriculum lowered loss without improving generation

1. **Scale.** About 1,500 authored examples, several epochs, full-model updates: the network memorises target *templates*.
   Voice-only training loss fell from 5.2 to 1.0 in 42 steps.
2. **Template overlap across splits.** Curriculum test rows share answer text and prompt templates with train rows, so a
   teacher-forced test loss of 1.09 measures recall of templates, not transfer. Free generation on independent probes did
   not move (1/18 → 1/18).
3. **Sequential stages** (instruction → concept → reason → preference → tool) with small, disjoint data: each stage
   overwrote the previous stage's templates (the ridge answer became "SELECT with an example.").
4. **Task mismatch.** Asking a 27.5M network to *contain* concepts, tools and formats competes with the hybrid, which
   already does those deterministically.

## 1. Hypothesis for v2

A 27.5M network cannot hold much knowledge, but it can learn a **skill**: read short notes, pick the passage that answers
the question, restate it, or abstain when the notes don't cover it. Train that skill on tens of thousands of *distinct*
passages (no example seen twice, no topic shared with the tests), then let the product feed it Elfy's real cards.

Predictions: (a) a large gain on held-out articles; (b) **transfer** to hand-written questions about Elfy's own cards,
which were blocked from the curriculum; (c) limited forgetting with replay; (d) French close to English.

Evaluation sets, all frozen before the first training step:
- `v2` wiki test split: 160 held-out articles (80 EN, 80 FR), never trained on.
- `elfy-acceptance/v2/grounded-elfy.json`: 40 answerable plus 10 unanswerable hand-written questions over Elfy's lesson
  cards and portfolio notes (SHA-256 in `elfy-acceptance/v2/FROZEN.sha256`).
- Forgetting: the earlier 18 raw probes (`voice-tests.json`) and 24 anchor probes, unchanged.

Every final number is measured on **int8 exports run by the browser's own JavaScript engine**, so quantization is included.

## 2. v2 results (grounded reading SFT)

Recipe: start from the verified `night/final.pt` (SHA `05b59ee1…`); 57k distinct Wikipedia-lead reading tasks (Simple
English + French, CC BY-SA, see `DATA-v2.md`); loss on answer tokens only; 6 replay windows of 256 tokens per step drawn
from the original night chat mixture; AdamW lr 5e-5, batch 16, cosine, 4,125 steps (26 min on the 4 GB laptop GPU).
Checkpoints every 800 steps, **selected by greedy generation on the validation split**, not by loss.

Validation curve (greedy F1 on answerable, abstention rate on absent-answer items, 160 held-out articles):

| step | 0 | 800 | 1600 | 2400 | 3200 | **4000** | 4125 |
|---|---|---|---|---|---|---|---|
| F1 | 0.23 | 0.81 | 0.88 | 0.87 | 0.89 | **0.89** | 0.88 |
| abstain | 0.09 | 1.00 | 1.00 | 0.97 | 1.00 | **1.00** | 1.00 |

### Ablations (same LR schedule, stopped at step 1600 for a fair comparison)

| run | valid F1 | anchor probes (int8, raw) | Elfy transfer, 2 cards (int8, raw) |
|---|---|---|---|
| full model + replay | 0.880 | 11/24 | 22/50 |
| full model, **no replay** | 0.879 | **4/24** | 19/50 |
| upper 6 blocks only + replay | 0.703 | — | — |

Replay costs nothing on the task and prevents most forgetting: without it, the free-chat anchor probes fall from 12/24 to
4/24. Freezing the lower half of the network hurts the task badly (0.70 vs 0.88): reading-and-copying needs the lower
layers, so "train only the top" is the wrong regularizer here.

### Final int8 numbers through the browser engine (test split, never seen in training or selection)

| | original (deployed) | v2 step 1600 | v2 step 4000 |
|---|---|---|---|
| wiki F1 (raw greedy) | 0.21 | — | **0.90** (EN 0.88, FR 0.92) |
| wiki exact match | 0.00 | — | 0.57 |
| wiki abstains when the notes lack the answer | 0.03 | — | **1.00** |
| wiki loops (repeated 4-grams) | 0.48 | — | 0.04 |
| Elfy cards, 2 cards in notes: correct or correct abstention /50 | 0/50 | 22/50 | 24/50 |
| Elfy cards, 1 card (production condition, added after the first run, not pre-registered) | 1/50 | 24/50 | (below) |
| anchor probes, raw greedy | 12/24 | 11/24 | 10/24 |
| product verifier, 2 cards: answers shown / of which wrong | 0 / 0 | 11 / 2 | 11 / 1 |
| product verifier, 1 card | — | 8 / **0** | (below) |

"Shown" means the reply passed the production verifier (`grounded()` in `src/llm/voice/policy.ts`: every 3-word span
copied from the card, no new numbers, same language, no loops) and would have replaced the deterministic card answer.

### What the network actually learned (diagnosis)

- In-distribution, it is a real gain: 0.21 → 0.90 F1 on unseen articles, with abstention and almost no loops.
- Transfer to Elfy's cards is **partial** (about half), and the failure is specific: v2 abstains whenever the question
  does not contain the card's title word for word ("What does ridge do?" works, "How do you stop a model memorising?"
  does not). In the Wikipedia data the subject is almost always named in the question, so it learned a **title-matching
  shortcut** rather than reading.
- Copy corruption on rare tokens: occasionally a rare word is replaced ("Sir Edwin statistics"). The verifier catches
  these, because the corrupted span does not occur in the notes.
- The two shown-but-wrong replies picked the wrong card (backpropagation question answered from the class-imbalance
  card). With one card, which is what production supplies, wrong answers shown fell to 0.

v2.1 targets the shortcut: 30% of examples ask about a *property* inside one long passage, with a keyword chosen to occur
in exactly one sentence, and 10% ask about something absent from a single passage (see `ground_data_v21.py`).

## 3. Quantization (FP32 vs int8, same checkpoint, same 160 test prompts, greedy)

`tools/elfy/v2/quant_compare.py full-replay-4000 …/step-4000.pt` (FP32 PyTorch on CPU vs the browser engine's int8):

| | F1 | exact | faithful | abstain (absent) | loops |
|---|---|---|---|---|---|
| FP32 | 0.885 | 0.543 | 0.861 | 1.00 | 0.019 |
| int8 (browser engine) | 0.898 | 0.574 | 0.868 | 1.00 | 0.044 |

81% of the 160 answers are identical text. The difference is within noise in both directions; int8 row-wise
quantization costs nothing measurable on this task. Loops are slightly higher in int8 (7 vs 3 of 160).

## 4. Hybrid router: final frozen holdout (run once, no tuning afterwards)

`elfy-acceptance/v2/recruiter-holdout.json` (30 published-fact questions + 30 questions the portfolio does not answer,
SHA-256 `ee027b84…`, written before any of this work, never run before). Scored mechanically by `recruiter-score.mjs`.

| router | known answered | unknown declined |
|---|---|---|
| older router (`answer.ts`) | 29/30 | 23/30 |
| current hybrid (`compose`, with retrieval and focus check) | **26/30** | **24/30** |

On the development set (`recruiter-blind.json`) the current hybrid scored 40/40 and 40/40; the holdout shows that part
of that was fitted to the development questions. Failures on the holdout:
- 3 insurance questions that the published card answers in other words (Gini significance, stability across splits,
  premium excluding taxes and margin) fall to the generic "I don't have evidence" reply.
- 4 unknowns get an on-topic but non-answering reply (R-squared → Gini paragraph; thesis co-author → LASSO results;
  "has he taught" → education). They are not fabrications, but a recruiter could read them as evasive.
Remaining work is a new development set for these patterns and a **new** frozen holdout; this one is now spent.

## 5. v2.1 (diversified curriculum against the title shortcut)

Same recipe as v2 (full model, replay, lr 5e-5, same length), new data `elfy-runs/v2/data-v21` (64,865 rows: 30%
property questions inside one long passage, 10% absent-property questions, 60% v2 tasks). Selected step 4000 by
validation generation (valid F1 0.83 on the harder v2.1 validation set; not comparable with v2's 0.89).
int8 export SHA-256 `8f1fc45c…`.

| int8, browser engine, greedy | original | v2 step 4000 | v2.1 step 4000 |
|---|---|---|---|
| Elfy cards, 2 cards: correct /50 | 0 | 24 | 24 |
| Elfy cards, 1 card (production): correct /50 | 1 | **26** | 23 |
| anchor probes (forgetting) | 12/24 | 10/24 | **12/24** |
| product verifier, 1 card: shown / wrong | — | 10 / **0** | 15 / 3 |
| product verifier, 2 cards: shown / wrong | 0 / 0 | 11 / 1 | 14 / 2 |

Reading the v2.1 "wrong" replies: none is invented (the verifier guarantees every phrase is copied from the card), but
they are **true sentences that don't answer the question** or answer half of it ("Le rappel mesure la part des vrais cas
détectés." for "precision vs recall"). v2.1 answers more often and with less forgetting, but its extra answers are
lower quality. Prediction (b) is only partly met: transfer did not improve overall.

**Decision:** v2 step 4000 is the candidate for the product's grounded path (shown 10/40, wrong 0/10 in the production
condition). v2.1 is kept for the record; the next curriculum should grade *completeness* (multi-part questions whose
answer spans two sentences), not only selection.

## v3 night2: continued pre-training + SFT on the priority datasets (28 Dec 2026)

Start: v2 step 4000. 515.8M tokens in 5.9 h (4.6 h read phase on FineWeb-Edu / Cosmopedia / FineMath / Python-Edu /
frwiki / Elfy, then 1.3 h chat phase on SmolTalk / French Instruct / GSM8K train / reading / Elfy). Run folder:
`elfy-runs/v3/night2` (pre.pt = end of reading, final.pt, int8 SHA e8651c71…). 1,143 legacy replay documents that
contained frozen questions were excluded at training time; the v2 start weights had already seen them, so prior
exposure is possible. Nothing deployed.

Frozen skills test (90 questions, same grader):

| skill | deployed | v2 candidate | v3 after reading | v3 final |
|---|---|---|---|---|
| math /20 | 2 | 1 | 1 | 1 |
| format /15 | 1 | 1 | 1 | 1 |
| french /15 | 5 | 8 | 6 | 2 |
| python /10 | 0 | 0 | 0 | 2 |
| knowledge /30 | 15 | 14 | 11 | 15 |
| loops /90 (lower better) | 26 | 19 | 22 | 38 |

Browser engine (int8):

| | v2 step 4000 | v3 night2 |
|---|---|---|
| wiki F1 (raw) / faithful | 0.898 / 0.868 | 0.875 / 0.977 |
| wiki abstain when answer missing | 1.00 | 0.97 |
| Elfy cards, 2 cards /50 | 24 | 27 |
| Elfy cards, 1 card (production) /50 | 26 | **32** |
| anchor probes /24 | 10 | 11 |
| product verifier, 1 card: shown / wrong | 10 / **0** | 20 / 4 |

Held-out loss fell on every pre-training source during the read phase (FineMath 4.04→2.52, Python 4.59→1.89,
frwiki 4.69→2.50) and on every chat source in the chat phase (SmolTalk 2.70→1.52), but this did not turn into
skills: math, format and the free-form French answers did not improve, and repetition loops got worse.

**Decision:** v3 night2 is *not* promoted. It grounds more Elfy answers (32/50 vs 26) but the product verifier now
lets 4 wrong answers through (vs 0), the same pattern as v2.1, and free generation loops more. v2 step 4000 stays
the candidate. Honest reading: at 27M parameters, ~0.5B extra tokens lowered loss but did not buy reasoning;
the next lever is the data mix of the chat phase (shorter, verified answers; round-2 Codex data in
`story-model/data/elfy-r2`) and decoding (repetition penalty), measured on the same frozen tests.

## Round 2 (r2a): chat-only practice with Codex's verified data (28 Dec 2026)

Start: v2 step 4000. 0.7 h chat phase, no reading phase. Mix: 15% Codex round-2 data (22,018 verified examples
after re-decontamination; generators and manifest in `tools/elfy/r2`), SmolTalk 18%, reading 18%, Elfy 30%,
French 8%, GSM8K 6%, FineWeb 3%, FineMath 2%. Run folder `elfy-runs/v3/r2a`, int8 SHA b5a48df6…

| | v2 step 4000 | r2a |
|---|---|---|
| skills math / format / french / python / knowledge | 1 / 1 / 8 / 0 / 14 | 1 / 2 / 8 / 0 / 12 |
| loops /90 (lower better) | 19 | 22 |
| wiki F1 raw | 0.898 | 0.856 |
| Elfy cards, 1 card (production) /50 | 26 | 31 |
| anchor probes /24 | 10 | **14** |
| product verifier, 1 card: shown / wrong | 10 / **0** | 17 / 4 |

**Decision:** not promoted, for the same reason as night2 and v2.1: more answers shown, but 4 wrong ones reach
visitors. The rule for promotion is zero wrong answers through the product verifier, then quality. v2 step 4000
remains the best model and is the one deployed.
