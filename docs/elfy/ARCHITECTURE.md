# How Elfy answers: architecture

Elfy is a **router over specialised components**. Each component does one thing it can be held accountable for.
`src/llm/companion.ts` (`compose`) is the single decision path, shared by the site and every test harness.

```mermaid
flowchart TD
  Q[Question + dialogue state] --> S{Safety, identity,<br/>exact text, premise}
  S -->|match| W1[Written reply]
  S --> M{Memory slots<br/>dialog.ts}
  M -->|store / recall / correct| W2[Structured reply]
  M --> T{Translation, tested code,<br/>tools: operations.ts, calculator.ts}
  T -->|exact result| W3[Tool reply · label 'Local tool']
  T --> E{Portfolio evidence<br/>knowledge.ts + portfolio-facet.ts}
  E -->|card| G[Focus check<br/>retrieve.ts focusGap]
  E --> L{Lesson cards<br/>lessons.json}
  L -->|card| V
  E -->|nothing| R[Reader network 1M<br/>answer.ts]
  R -->|unknown| B[BM25 sentence search<br/>retrieve.ts search]
  B -->|clear winner| G
  B -->|none| A[Abstain with a next step]
  G -->|attribute not in evidence| A
  G -->|ok| V[Grounded voice request]
  V --> N[27.5M network reads the card<br/>voice.worker.ts, int8, in the browser]
  N --> C{Verifier<br/>policy.ts grounded}
  C -->|every 3-word span in card,<br/>no new numbers, right language,<br/>no loop, fast enough| O[Shown: Elfy's own words + card link]
  C -->|otherwise| P[Shown: the card text itself]
```

## Components and what each is trusted with

| Component | File | Parameters | Trusted for | Not trusted for |
|---|---|---:|---|---|
| Chat network | `voice/engine.js`, `elfy-a/b.bin` | 27,534,720 | short chat; v2: restating a supplied card | facts it was not given, numbers, code |
| Portfolio reader | `reader.ts`, `elfy.bin` | 1,000,361 | choosing a published fact for a question | anything not in `facts.ts` |
| Sentence search | `retrieve.ts` | 0 (BM25 + thesaurus) | paraphrases the reader and regexes miss | deciding that a fact *exists* |
| Focus check | `retrieve.ts` | 0 | refusing attributes the evidence never states | – |
| Tools | `operations.ts`, `calculator.ts` | 0 | arithmetic, %, units, speed, dates, probability | ambiguous or malformed problems (they decline) |
| Memory | `dialog.ts` | 0 | names, numbers, objects, corrections in one chat | anything after New chat |
| Formatter | `format.ts` | 0 | exact text, JSON, word limits, forbidden words | open-ended style |
| Code catalog | `verified.ts`, `verified.json` | 0 | 400 SQL + 14 pandas + 60 traces, all execution-tested | arbitrary code generation |
| Lab model | separate page | 35,264 | teaching attention | anything in this chat |

## Why this split

- **Parameters buy language, not facts.** At 27.5M the network cannot memorise a portfolio reliably, and v1 showed that
  pushing facts and formats into the weights produces templates, not knowledge.
- **Retrieval buys facts.** Every portfolio number comes from `facts.ts` or `notes.json` and carries a link.
- **Tools buy exactness.** A calculator is right every time; a 27.5M network is not.
- **Verification buys trust.** The network's text is shown only when a checker can prove it says what the card says.
  Otherwise the card is shown. A visitor never sees an unverified neural claim about Souhail.

## Data flow and privacy

Weights are fetched from the site, then everything runs in the browser: the reader in `reader.worker.ts` and the chat
network in `voice.worker.ts`, loaded on first use. No question is sent to a server. The voice worker times itself once at
load (16 engine steps) and skips grounded reading when the answer would exceed 3.5 s, so slow phones get the card
instantly instead of a long wait.
