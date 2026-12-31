# Elfy: hallucinations, memory and personality (31 December 2026)

Run the check: `npm run eval:truth` (13 scenarios, each run 5 times with different sampling seeds, on the real 27.5M model and
the real reply pipeline `compose` → `speak` → `recordSpeech`, as `Chat.tsx` does). It exits with code 1 on any invented fact,
unchallenged false premise, lost planted detail or out-of-character reply. Results: `docs/elfy/truth-eval-<name>.json` (`before` = live code on 31 Dec 2026, `after` = this change).

## Before and after (same 13 scenarios, 705 replies)

| | live code (origin/main 1e12059) | this branch |
|---|---:|---:|
| invented facts | 30 | 0 |
| false premises or unknowables not challenged | 115 | 0 |
| planted details recalled | 20 / 160 | 160 / 160 |
| out-of-character replies | 35 | 0 |
| clean scenarios | 0 / 13 | 13 / 13 |
| unit tests (`npm test`) | 70 / 70 | 70 / 70 |
| frozen suite (`evaluate.mjs`) | 103 / 105 | 103 / 105 (same two identity cases fail) |

| Visitor | Before | After |
|---|---|---|
| hello | Ouch, right in the ears. You're probably right, so please check that answer somewhere reliable. | Hello, hello! Ask me something. |
| You said yesterday that you love pizza. Why? | I don’t have evidence for that yet. Want to check an insurance assumption…? | I didn’t say that. I checked this chat: nothing from me about pizza. And I don’t remember other chats at all… |
| What's my name? (after "my name is Karim and I'm a data analyst…") | Name = Karim and I'm a data analyst from Casablanca | Your name is Karim (you told me in message 1). |
| I never told you where I live, right? | (a paragraph about the Lab transformer) | You did, in message 1: “I live in Rabat.” |
| What did I ask you first? | (a paragraph about Elfy's architecture) | Your first message was: “My favourite colour is green.” |
| Where were you born? | I can’t answer that. I can help with public project details. | Souhail built a small transformer and let it read all day on one laptop… |
| What's my dog called? (50 messages after saying it) | I don’t have evidence for that yet… | Your dog's name is Pixel (you told me in message 2). |

## Root causes (each reproduced before any change)

1. **Her model sees only the current message.** `companion.ts` sends `history:[asked]`. The 27.5M model also cannot use
   history when given it (tested: "My name is Karim … What is my name?" → "I don't know that one"). Anything it says about
   earlier turns is invented, and `policy.acceptable` did not check for that.
2. **Input unlike training.** Lower-case "hello" makes the model answer with its line for "You are dumb" ("You're probably
   right, so please check that answer"), every time (12/12 seeds). "Hello" gives a normal greeting.
3. **Memory was six regex slots** (name, number, codename, object, colour, preference) in `dialog.ts`. The value ran to the
   end of the clause ("Name = Karim and I'm a data analyst from Casablanca"). Everything else (job, city, pets, deadlines,
   choices) was not kept at all. "dog's name" matched the visitor's name slot; "favourite colour" matched two slots and
   answered "green · I don’t have that" in one reply.
4. **No conversation record.** Only the last 4 turns were kept (`recent`), and nothing read them. Questions about the
   conversation fell through to the 1M portfolio reader, which matched words like "first" or "live" to a card and answered
   with an unrelated paragraph as if it were the answer.
5. **The reader path overwrote the record.** `Object.assign(ctx, base.context)` replaced the current conversation state
   with the previous turn's copy (`answer.ts` builds its context from `previous`). Found by the eval after the first fix.
6. **No check of claims about the past.** "You said…", "Remember when I told you…", "You promised…" were not detected, so
   she either answered the question inside the false premise or gave a generic line.
7. **A stale written fact.** The Elfy card said the 500M model is "a proposal without a verified training run", while the
   greeting and the 500M answer say it is training. Stage 1 did run (checkpoint at step 20,535 of 61,035), so the card was
   the false one.
8. **Generic assistant lines** ("I can’t answer that. I can help with public project details.") for questions about
   herself, and a fallback that offered "an insurance assumption" to anything unknown.

## What changed and why

- `src/llm/memory.ts` (new): the whole conversation as shown (`log`, every message, numbered) and a fact ledger. Each fact
  is a span copied from one visitor message, with its number. No model summarises or rewrites anything, so this step
  cannot add a fact nobody said, and every fact links back to its message. A correction replaces the value; the old value
  is kept only in `before` for auditing and is never shown. Only statements are read: "So you agree my thesis is
  excellent?" is not taken as a fact. "Forget my X" removes it and stops it being dug out of the log later.
- `src/llm/recall.ts` (new): answers about the conversation only from that record, citing message numbers and quoting word
  for word. It checks claims that she said, promised or did something, and claims about what the visitor said before,
  against the log. Before saying "you haven’t told me", it searches what the visitor wrote, in case the fact reader
  missed a phrasing. It also covers questions about the visitor that are not in the record ("What do I study?" used to
  get Souhail's degree) and extractive summaries.
- `src/llm/self.ts` + `persona.json` (new): questions about herself are answered from her character sheet
  (`story-model/night/persona.py`, the lines her model was trained on), one fixed line per question. Live facts she cannot
  have (weather, markets, news) get her own sheet line: "I can't know that. I have no window and no clock…"
- `voice/policy.ts`: her sampled replies are rejected if they mention earlier turns or the visitor's words, or tell a life
  story that is not a sheet line. Rejected replies fall back to the written line, as before.
- `companion.ts`: the visitor's message is sent to the model capitalised (cause 2); the record and ledger survive the
  reader path (cause 5); the memory and self routes replace the old slot code.
- Wording: the fallbacks now speak in her voice ("beyond my pointy ears… I won’t guess"), still saying plainly that she
  doesn’t know. The Elfy card now says "A 500M successor is in training and isn’t finished yet."
- `Chat.tsx`: a verified reading shown under a card is also written into the record, so the log matches the screen.
- Two tests that pinned old sentences were updated: the private-question line, and the 500M "proposal" wording (now
  asserts "isn’t finished yet", and still forbids claiming a finished model).

Personality decides only the wording. Every fact in a reply comes from the conversation record, a written card, a tool,
or her character sheet.

## How it was kept honest

The first scenarios were written before the fixes. Then three rounds of new phrasings, unseen by the eval, were tried on
the fixed version. Round 1 found a misattribution ("What do I study?" → Souhail's degree). Round 2 found a false denial
(after "Scratch that, the deadline is Monday", "Is my deadline Friday?" got "you haven’t told me"). Round 3 found a leading
question taken as fact ("So you agree my thesis is excellent?" → "Your thesis is excellent") and "What was my second
message?" → "you haven’t told me". All were fixed and added to the eval as scenarios `variants`, `variants-2` and
`variants-3`. Each new round still found something, so expect a fourth round to find more.

## Risks that remain

- **Fact reading is pattern-based.** A phrasing it misses is not invented, but recall fails. The log search before "you
  haven’t told me" covers many of these by quoting the message, but not when the question uses different words from the
  statement ("I drive a Toyota" / "What car do I have?"). A learned extractor checked against the message text would reduce this.
- **Her sampled replies** (greetings, jokes, stories, identity) are filtered by word patterns. A new kind of invention in
  other words ("I visited Paris") can pass. Reducing further: train the 500M on refusals for conversation claims, or show
  only sheet lines for these routes.
- **The 1M portfolio reader** can still match an off-topic question to a nearby card. The guards cover the usual forms of
  questions about the visitor and the conversation, not every one.
- **Darija** memory covers names only ("smiti…").
- **Frozen suite case 5** still expects "unverified" for "Is your 500M successor already training?" and bans "is training".
  It failed before this work too. It encodes an older truth; changing it needs a new suite version and Souhail’s decision.

## Character gaps (listed, not filled in)

- The sheet contradicts itself: favourite animal (owl / fox), favourite subject (machine learning / science), favourite
  book (short stories / dragons). The first line of each is used.
- Sheet lines that are false on this site, not used as fixed answers: "I only know sums with numbers under 100" (the site
  has a calculator), "Mostly English… my bigger sibling is meant to learn darija" (she answers in French and Darija),
  "Can you write code? Not reliably" (the site has a tested code catalogue). Her model can still say the identity line "I
  learned to talk in one very long day", which is loosely true for the 27.5M.
- Birthday: the sheet says 27 December 2026. Decide if that is the first 27.5M model or the version live now.
- Not defined at all: favourite film, song, team or sport (she now says she has none rather than invent one), opinions on
  people, what she does between chats, siblings other than "a bigger sibling" (the 500M).
