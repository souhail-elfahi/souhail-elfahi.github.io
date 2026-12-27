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
