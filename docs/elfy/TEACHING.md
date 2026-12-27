# What happened to Elfy in v2, explained for Souhail

This is the version to read if you want to understand, and be able to explain in an interview, what was done and why.

## 1. Two kinds of "intelligence" in Elfy, kept apart on purpose

Elfy is a **hybrid**. Most replies come from code you can audit: a router (`src/llm/companion.ts`) recognises the
question, then a lesson card, a portfolio fact, a calculator, a SQL/pandas tool or the memory answers it. These answers
are reliable because they are not generated.

The **27.5M neural network** is your own language model, trained from scratch. It is small: it cannot store much
knowledge, and when asked open questions it drifts. The site labels which part answered, and that honesty is the point
of the project. Never describe a deterministic answer as "the model thinking".

## 2. The idea of v2: teach a skill, not facts

A 27.5M network cannot memorise your portfolio reliably. But reading is a **skill**: look at short notes, find the
sentence that answers the question, restate it, or say "the notes don't say". A skill can be learned from many
examples that have nothing to do with you, then applied to your own cards.

So the network was fine-tuned on ~57,000 different reading tasks built from Wikipedia article openings (English and
French), each with two or three passages and a question; about a quarter of the questions are about something the
passages don't contain, and the correct answer is to abstain.

Key words to know:
- **Fine-tuning (SFT)**: continue training an existing model on examples of the behaviour you want.
- **Answer-only loss**: the model is graded only on the answer tokens, not on re-predicting the notes.
- **Replay**: each step also includes text from the original training mixture, so the model doesn't forget how to chat.
  Without replay the free-chat probes fell from 12/24 to 4/24; with replay they stayed at 11/24.
- **Held-out split**: articles used for testing were never trained on, decided by a hash of the title before training.
- **Selection by generation**: checkpoints are chosen by the answers they actually write, not by their loss, because v1
  showed that loss can improve while answers don't.

## 3. What the results mean

- On unseen articles: F1 0.21 → 0.90, abstains correctly almost always, loops 48% → 4%. A real, measured gain.
- On your cards (questions written by hand, cards never in training): about half right. The model learned a shortcut:
  it answers when the question contains the card's title, and abstains otherwise. This is a classic ML lesson: a model
  learns whatever pattern is easiest in the data, not what you intended. v2.1 changes the data to remove that shortcut.

## 4. Why a verifier sits between the model and the visitor

Even a good small model sometimes copies a rare word wrong or picks the wrong card. So its reply is only shown if a
deterministic check passes: every 3-word phrase must appear in the card, no new numbers, same language, no loops.
Otherwise the card text is shown as before. This turns "sometimes right" into "never shows something unsupported",
at the price of answering less often. In the one-card test, 8 neural answers were shown and 0 were wrong.

## 5. Quantization

The browser runs the weights in **int8** (each row of each matrix scaled to 8-bit integers), which makes the download
four times smaller than 32-bit floats. `tools/elfy/v2/quant_compare.py` measures what this costs by decoding the same
prompts with both versions.

## 6. How to talk about it honestly

Good: "I trained a 27.5M-parameter model from scratch, then fine-tuned it to read notes and abstain, which took held-out
reading F1 from 0.21 to 0.90; in the product, its answers are verified against the source before being shown."

Avoid: "my model knows everything about me", "500M model", "world record", or any number not in `EXPERIMENTS-v2.md`.
