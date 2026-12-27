# Plan: a 500M Elfy (not started, not claimed)

Status on 27 Dec 2026: **no 500M model exists, and none is training.** An earlier public greeting said one was; that claim
was never backed by a job record and must not reappear until a run produces verified artifacts (checkpoint hash, logs,
evaluation through the browser engine). The public model-size claim stays 27,534,720 parameters.

## What the 27.5M work teaches before scaling

1. Size was not the first bottleneck. The deployed network scored 0.21 F1 on reading held-out notes; 26 minutes of the
   right task took it to 0.90 at the same size. Task design and data came first.
2. What stays hard at 27.5M: transfer when the question paraphrases the notes, rare-token copying, multi-step reasoning,
   and anything requiring stored knowledge. These are where more parameters help.
3. Replay of the original mixture is cheap and prevents forgetting (anchor 4/24 without, 11/24 with). Keep it at any size.

## The browser constraint decides the size

Measured: 27.5M int8 runs at ~19 ms per generated token and ~15 ms per prompt token in WASM SIMD on this laptop.
Cost grows roughly linearly with parameters on a memory-bound CPU path:

| size | int8 download | int4 download | est. ms/token (WASM, this laptop) | verdict for the home page |
|---|---|---|---|---|
| 27.5M (now) | 28 MB | 14 MB | 19 | works |
| 110M | 110 MB | 55 MB | ~75 | usable with int4 + WebGPU, short answers |
| 500M | 500 MB | 250 MB | ~350 | not viable on CPU; WebGPU-only, first visit too heavy |

A 500M model is a research artifact, not a home-page model, unless it ships through WebGPU with int4 weights and an
explicit "load the large model" action. The realistic next browser step is **~100M**, with 500M as a separate lab.

## Compute (Chinchilla-style budget, about 20 tokens per parameter)

| size | tokens | training FLOPs (6·N·D) | one A100 at ~40% utilization | rough rental |
|---|---|---|---|---|
| 110M | 2.2B | 1.5e18 | ~3.5 h | ~$10 |
| 500M | 10B | 3.0e19 | ~70 h | ~$150–250 |

The local 4 GB GPU cannot train either from scratch in reasonable time (27.5M at 801M positions already took the night).
Any of this needs rented compute, which needs Souhail's decision and budget.

## Data (licences to verify per source before ingesting, as in `DATA-v2.md`)

- General text: FineWeb-Edu (ODC-By), Wikipedia EN/FR (CC BY-SA).
- Synthetic textbooks: Cosmopedia (check its generator's terms before use).
- Math and code: FineMath, Python-Edu / The Stack v2 subsets (respect opt-outs and licence filters).
- Chat: SmolTalk and French instruction sets (verify each licence; some are non-commercial).
- Reasoning practice: GSM8K **train split only**; its test split and every Elfy frozen suite stay out of training.

## Staged plan

1. **Tokenizer**: keep the 16k byte-level BPE (EN/FR/Darija coverage already measured) so the hybrid and tools stay valid.
2. **110M pilot** (dim 768, 12 layers, 12 heads, ctx 1024): pretrain 2.2B tokens, then the same v2.1 reading SFT with
   replay. Gate: beats 27.5M v2.1 on every frozen suite through the browser engine at int4, with ≤ 2× latency.
3. **500M lab** only if the pilot gate passes and the budget is approved: 24 layers, dim 1280, ctx 2048; WebGPU int4
   runtime written and tested before training finishes.
4. Every step: frozen blind suites written before training, selection by generation, artifacts hashed, nothing deployed
   without Souhail's approval.
