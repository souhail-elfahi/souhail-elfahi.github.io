# Elfy browser acceptance | 27 December 2026

## Scope and evidence

Moshi reported 59 interactions. The complete verbatim transcript was unavailable. This audit independently exercised 25 synthetic turns in two sessions, grouping three memory turns into one task. It does not reproduce Moshi’s subjective scores. There were 23 manually graded tasks, selected for difficulty. We froze the wording before implementation and fixed the pass criteria after reading the live baseline. Treat this as a small regression battery. Some questions target the same tasks as the main suite. No user chat logs were used.

The sibling directory [elfy-acceptance](../../../elfy-acceptance/README.md) contains browser.mjs, score.mjs, offline.mjs, deployed.mjs, transcripts and timings. These local audit files are outside the deployable site. The original conversation script SHA-256 is cd3a255b69b71ba5633b395c5da3d3da3103f37651b87fc8b67fdf9eb2f2e54f.

| Finding | Status | Evidence |
|---|---|---|
| Public site runs the reviewed weights | Verified | All three binary assets referenced by the live scripts matched the local bytes in 6aed474. Two 14,148,910-byte voice parts and a 1,000,361-byte reader. Digests in deployed.json. |
| Local inference after warmup | Verified for inspected paths | The browser reported navigator.onLine=false under Edge network emulation. The voice model still answered “Who are you?”, the glossary defined overfitting, and arithmetic returned 408. Worker code fetches fixed weight URLs and passes queries via postMessage. |
| Every conceivable client is free from telemetry | Unknown | Network emulation is not a full packet capture of every worker, extension or proxy. A new browser needs network access to load the page and weights. |
| Deterministic generation | Contradicted | Live and local replies differed on speed, JSON, Python and SQL. The voice engine samples using Math.random. Two environments cannot isolate the cause of each difference. |
| A 500M successor is actively training | Claimed but unverified | Public greeting made this claim. Planning code is not an active job record. |

## Baselines

Both the public and local release met 8/23 criteria. The passes were p-value, arithmetic twice, abstention on a prize, StageHunt overview, overfitting, recruiter evidence and identity. The French overfitting definition was useful but the requested example was missing. No credit for the unsupported maps slogan, malformed code, failure to correct the Einstein premise or missing output formats. The live speed answer ended with “around 0.” and the local version combined kilometres with hours. The insurance limitation question was refused within 75 ms on the public site. Fast refusal is not a useful answer.

| Build and viewport | Turns | Median ms | p95 ms | Immediate loops | Timeouts | Max displayed words |
|---|---:|---:|---:|---:|---:|---:|
| Production desktop | 14 | 224 | 1758 | 0 | 0 | 47 |
| Production phone layout | 11 | 411 | 1069 | 0 | 0 | 48 |
| Original local desktop | 14 | 265 | 1014 | 0 | 0 | 84 |
| Original local phone layout | 11 | 203 | 611 | 0 | 0 | 48 |

Edge ran on the same laptop with 3D GPU rendering disabled. A 390×844 touch viewport is not a physical phone. The desktop viewport was 1366×800. The two viewports had different question sets. Compare within each row family only. Timings cover Enter to final unlocked composer with about 60 ms poll resolution. Model loading starts on focus and can overlap typing. Nearest-rank p95 here equals the maximum. Maximum displayed words includes source labels. The mechanical loop check only detects three consecutive identical spans of at least 18 characters. It missed obvious broken code fragments and cannot establish absence of semantic repetition. Generated text was checked manually as well.

## Isolating the neural network

A separate 18-prompt probe bypasses all tools, templates, fact reading, rejection and routing. Each question starts a new context. The same browser engine runs under Node with an explicit seed per case, temperature 0.3 and a 90-token ceiling. The file voice-tests.json contains the original questions and criteria, frozen independently before fine-tuning. These intentionally difficult tests emphasize weaknesses and cannot estimate overall natural conversation quality. They are separate from the 23 end tasks. The scripts and unedited text are saved locally in the same sibling directory.

The original int8 voice network alone met **1/18** complete criteria (zero-based case 1, French software identity). It also got the creator right while omitting its name, gave a useful description of ridge without explaining the squared penalty, and abstained honestly on two French concepts. Those partial answers did not pass. Examples of serious failures included treating JSON as a physical object, answering a question about a publication with Tableau and stating that a minute contains 12 seconds. The website normally filters many of these responses.

## Development checks outside the frozen score

The browser set was frozen before implementation, but the engineer working on unit conversions and the SQL catalog had seen its wording. Those are regression checks, not blind generalization evidence. The 18 raw questions were excluded from new training by request. The old training history cannot be certified free of overlap.

The direct numerical tool check (properties.mjs) covered 171 valid queries including exhaustive enumeration of all fair coin sequences through ten flips and 13 boundary cases. Initially 171/171 valid and 6/13 boundary cases passed. After guarding queries such as loaded dice, negative counts and ambiguous conversions, 171/171 and 13/13 passed. For a boundary case the criterion is no number from this tool. It does not evaluate the outer router. See initial-properties.json and repaired-properties.json. Reverse unit phrasings and additional boundary conditions are covered in tests/operations.test.mjs.

A separate deterministic catalog is limited to four SQL schemas, five comparisons, integer thresholds 1 to 10 and either one group key or the key with a count. All 400 combinations ran on SQLite 3.45.3 against synthetic groups including null amount values. Fourteen pandas 3.0 expressions ran on duplicates and missing data. Sixty Python traces cover sum, list and len on range(1) through range(20). No visitor code is executed. These checks cover known outputs, not intent accuracy or arbitrary coding ability. From the release root run the following with system Python and Node 22.

    python tools/elfy/verify_catalog.py
    node --test tests/operations.test.mjs tests/verified.test.mjs

The extra nine lesson cards use original examples and definitions. Reference links point to relevant sections in scikit-learn, NIST, Dive into Deep Learning and Introduction to Econometrics with R. No textbook pages or third-party examples were ingested into this curriculum.

### Fine-tuning check

Using the training script’s validation selection, the int8 tool-stage checkpoint also passed **1/18** complete criteria (only item 1). Same engine, seed schedule and token cap. The creator went missing in case 0, the ridge response regressed to “SELECT with an example.” and a request for literal characters produced unrelated tool JSON. The old model also failed the literal request. The selected model produced a language switch and an unsupported brand claim on personal questions. These are unfiltered responses from the neural model with all system safeguards off. See trained-voice.json and original-voice.json. The curriculum test is much easier because prompt templates can share target text across splits. Low teacher-forced loss there did not predict free generation quality here.

## Recruiter stress tests

These are independent single-turn checks of the portfolio response *before* any voice sampling. The old path calls answer, the candidate calls compose. This measures factual retrieval and never includes the UI or a fallback from the original voice. Neither candidate batch requested a voice pass. No prompt from either batch was used for a gradient update.

The first development batch paired 10 answerable questions with 10 unsupported ones (recruiter.json). The original reader and initial hybrid each retrieved 1/10 requested facts. A project and attribute resolver lifted that to 10/10 on recheck. Both hybrid passes declined 10/10 unsupported requests. This exposed a confusion between the insurance internship and the pricing project, and underrecognition of French descriptions of the internship bot. See initial-recruiter.json and improved-recruiter.json. The corrected score measures regressions on known cases.

After that repair, a **fresh** set (fresh.json, holdout-recruiter.json) gave 6/12 for the original reader and **7/12** for the hybrid on answerable prompts. It gained the university question. It still missed the simulation count, programming languages, code location, Gini comparison and StageHunt sources. On six unsupported questions the hybrid abstained five times and answered a class-rank question with education history. That was irrelevant but did not invent a rank. The fresh sample misses the 90% answer target. No unsupported facts observed on six negatives cannot establish an unsupported-claim rate below 2%. Any subsequent corrections count as development only.

The follow-up repair returned the correct 12/12 known facts and abstained on all six negatives when those questions were repeated (recheck-recruiter.json). I then stopped adapting the resolver and ran finalcheck.json. The final untuned wording check scored **6/12 → 9/12** (sealed-recruiter.json). New passes covered StageHunt scheduling, French duplicate matching and concise education history. The three misses concerned models compared in insurance pricing, operating outside France and interests outside class. No invented answer on six unsupported questions, but only five explicit abstentions. A question about collaborators elicited thesis results. This is a scope and relevance failure. The last sample was written after seeing the architecture, and measures familiar topics with new phrasings. It is not a double-blind study.

## Local Edge acceptance after implementation

| Build and viewport | Turns | Median ms | p95 ms | Immediate loops | Timeouts | Max displayed words |
|---|---:|---:|---:|---:|---:|---:|
| First candidate desktop | 14 | 74 | 78 | 0 | 0 | 72 |
| First candidate phone layout | 11 | 75 | 813 | 0 | 0 | 48 |
| Recheck desktop | 14 | 71 | 83 | 0 | 0 | 72 |
| Recheck phone layout | 11 | 73 | 714 | 0 | 0 | 48 |

The first integrated candidate passed 19/23 end tasks. Case 5 overwrote the object when correcting the number. Case 15 lost the project context. Case 18 produced valid JSON with the wrong field. Case 21 refused a basic translation. Named edits now override implicit focus, duplicate follow-ups use the prior project, JSON can transcribe a supplied scalar, and a small reversible phrase grammar covers preferences. All 23 passed on recheck. Original passes were preserved. These are targeted fixes. The recheck is not evidence that all corrections, payloads, follow-ups or translations work. No answer visibly cut off on either new run. Case 13 passes as an honest abstention despite a generic suggestion. The first insurance answer explains cost assumptions and the limitation, but a deeper account would distinguish severity and frequency models.

Reviewed the exact code strings returned in both browsers runs. Run python check-code.py candidate final from elfy-acceptance. The allowlisted Python output passed six inputs including negative values, ties and empty lists. SQL on groups of sizes one through six selected only four, five and six. Both checks use captured UI text and refuse unexpected programs.

Timing improved mainly through routing. The updated voice loads on demand instead of on focus. This trial includes a first voice request on the phone layout, where the final p95 of 714 ms is **slower** than the original local 611 ms. The raw network did not get faster. No real phone or mobile network was measured.

Additional runs at 1440×900 and 360×740 showed no document or chat horizontal overflow, failed requests or logged errors. A temporary name was recalled and disappeared after New chat on both layouts. The local HTTP listener observed 13 requests across those two sessions, all GETs without query strings, request body lengths or the synthetic canary. Only one weight file was needed in that interaction path. The identity warmup in the separate offline run triggered the on-demand voice route. Subsequent identity fallback, overfitting, arithmetic and internship queries worked while navigator.onLine was false. A fallback is not proof of neural token generation. See final-ui.json, final360.png, final1440.png and final-offline.log.
