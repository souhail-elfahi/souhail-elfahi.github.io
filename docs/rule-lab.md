# Can it learn the rule?

Start the built site from the repository root.

```sh
npm run build
npm run preview -- --host 127.0.0.1 --port 4174 --strictPort
```

Open [Train your own](http://127.0.0.1:4174/lab/?view=train). The experiment runs entirely in the browser. No key, external inference, stored visitor text or downloaded training checkpoint is involved.

## Try to break it

1. Leave **ABED** in place. Read the two examples, then the untrained guess. A vertical bar is the divider between question and answer. As a guess it counts as a mistake.
2. Press **Teach it**. Pause, change the letters and resume. Earlier guesses come from copies of the same model at steps 0, 50, 125 and 225. The letters are a probe, never a source of updates. A training-pool probe can still be drawn by the independent sampler. The interface shows its actual draw count.
3. After 350 updates, select the fourth guess. Its prefix contains four input letters, the divider and its three prior guesses. Inspect the three leading probabilities and compare the marked spoke with the attention bars. The reading remains available without WebGL.
4. Press **Switch attention off**, then **Reveal answer**. The model cannot read earlier letters. Its weights, step, input and reserved set stay fixed. Restore attention or switch individual heads under the details. Each head mask has a separate score cache within this run.
5. Use **Try to fool it**, a palindrome, repeated letters or a one-letter variation. To enter a custom input, type, paste or tap the eight keys. Challenge edits leave weights intact.
6. Open **Make your own rule**. From 4 3 2 1, swap the first and third buttons, then the last two. The order becomes 2 3 1 4. Dragging, clicking, tapping and Tab followed by Enter all work. Start fresh with seed 1 and teach it. Choose **Try a combination it missed** to inspect a real failure found during scoring.
7. **Memorize text** pauses the other worker. Its separate model learns wrapping 16-token windows from the passage, begins recitation at the first token and tests next-token accuracy on that same text. Head changes recompute accuracy. Last training loss stays tied to the previous minibatch.

## What the measurements mean

The vocabulary contains A through H and the divider. For each permutation, a seeded split assigns the whole orbit of every input to one side. All 4,096 combinations occur exactly once in that partition. This prevents leakage through applying the same rule again, including with repeats or fixed points.

Each run uses three layers of four heads, width 32 and 26,496 trainable parameters. Adam uses a ten-step warm-up to 0.004, then a fixed rate. Each of the 350 steps draws eight independent examples with replacement. The next-token loss covers the eight transitions in a single nine-token example. No window crosses between examples. The final test starts only after training stops.

The decoder only gets the network, input, separator, optional head mask and its prior predictions. A correct sequence requires all four greedy predictions to match. Individual heads can be redundant. Attention alone cannot establish which position caused an answer. These results concern new arrangements of known letters at a fixed length. They say nothing about longer sequences, natural language or Elfy.

## Reproduce

```sh
npm test
npm run build
npm run test:site
npm run test:browser
npm run benchmark:rules
npm run benchmark:rules -- 2314
npm run benchmark:rules -- all
npm run evidence:rules
```

The benchmark emits one JSON object per run and returns a failing exit code for a result below 95%. The full sweep uses three worker threads. The browser walkthrough uses the existing Edge or Chrome driver and writes 13 PNGs and measured times to `qa/rule-lab/`. The screenshots cover a fresh model, paused training, successful recall on an unseen input, the fourth prefix, all heads off, restoration, one head off, phone layout and trace, the permutation editor, a custom test, the passage and the live 2D fallback. Generated QA files remain local.

## Observations on this checkout

The build produced 10 pages. The Node suite passed 25 tests plus the LASSO comparison, the site suite passed all 7 tests and the Windows Edge run passed all 29 browser tests. Earlier runs in the isolated environment encountered intermittent browser navigation timeouts. The two affected passage tests passed again after a final guard against resetting text during mode initialization.

Windows, Intel Core i5-11400H at 2.70 GHz, Node 22.23.5, headless Microsoft Edge 159. Phone and reduced-motion settings were emulated. No physical phone, screen reader or other browser engine was tested. Times measure computation inside the worker, excluding intentional pauses and UI delays. Concurrent tests affected timing.

| Reverse seed | Whole sequences | All heads off | Train | Test | Test with heads off |
| --- | --- | --- | --- | --- | --- |
| Node 1 | 851 / 851 | 0 / 851 | 5.119 s | 2.088 s | 1.948 s |
| Node 2 | 851 / 851 | 0 / 851 | 5.275 s | 2.034 s | 1.864 s |
| Node 3 | 851 / 851 | 0 / 851 | 5.297 s | 2.091 s | 1.820 s |
| Edge 1 | 851 / 851 | 0 / 851 | 11.50 s | 3.77 s | 4.75 s |

In Edge, ABED yielded `|||B` before teaching, DEBA after training, `||||` with all heads off and DEBA again when restored. Turning off only layer 1 head 1 left the exact score at 851 / 851. Restoring all heads used the cached test. The first design made a separator look like an empty cursor. The final tiles name each divider and the error display explicitly compares the first miss with the expected letter.

All 72 runs across 24 orders and three seeds exceeded 95%. Of these, 68 were perfect. The non-perfect runs were reproduced individually. With order 2314 and seed 1, 4 errors began at guess three and 17 at guess four. For example, AABG yielded ABFG instead of ABAG. Edge reproduced the same 809 / 830 and first miss. Order 4132 missed at guess two in seven cases. Order 2143 missed at guess three in six cases on seed 1 and guess two twice on seed 2. With all heads disabled, one sequence still matched by chance for 2143 on seed 2, DGDE yielding GDED.

| Order | Reserved | Hits seed 1 | Hits seed 2 | Hits seed 3 | Hits with all heads off, seeds 1–3 |
| --- | --- | --- | --- | --- | --- |
| 1234 | 844 | 844 | 844 | 844 | 0, 0, 0 |
| 1243 | 844 | 844 | 844 | 844 | 0, 0, 0 |
| 1324 | 849 | 849 | 849 | 849 | 0, 0, 0 |
| 1342 | 820 | 820 | 820 | 820 | 0, 0, 0 |
| 1423 | 820 | 820 | 820 | 820 | 0, 0, 0 |
| 1432 | 854 | 854 | 854 | 854 | 0, 0, 0 |
| 2134 | 861 | 861 | 861 | 861 | 0, 0, 0 |
| 2143 | 850 | 844 | 848 | 850 | 0, 1, 0 |
| 2314 | 830 | 809 | 830 | 830 | 0, 0, 0 |
| 2341 | 792 | 792 | 792 | 792 | 0, 0, 0 |
| 2413 | 796 | 796 | 796 | 796 | 0, 0, 0 |
| 2431 | 820 | 820 | 820 | 820 | 0, 0, 0 |
| 3124 | 830 | 830 | 830 | 830 | 0, 0, 0 |
| 3142 | 796 | 796 | 796 | 796 | 0, 0, 0 |
| 3214 | 863 | 863 | 863 | 863 | 0, 0, 0 |
| 3241 | 834 | 834 | 834 | 834 | 0, 0, 0 |
| 3412 | 846 | 846 | 846 | 846 | 0, 0, 0 |
| 3421 | 794 | 794 | 794 | 794 | 0, 0, 0 |
| 4123 | 792 | 792 | 792 | 792 | 0, 0, 0 |
| 4132 | 820 | 813 | 820 | 820 | 0, 0, 0 |
| 4213 | 834 | 834 | 834 | 834 | 0, 0, 0 |
| 4231 | 849 | 849 | 849 | 849 | 0, 0, 0 |
| 4312 | 794 | 794 | 794 | 794 | 0, 0, 0 |
| 4321 | 851 | 851 | 851 | 851 | 0, 0, 0 |

## Files

- `src/model/rules.js`, `rules.d.ts`, `rule.types.ts` and `rule.worker.ts` implement the split, lesson, decoder, per-step traces, worker and score cache.
- `src/model/train.js`, `train.d.ts` and `train.worker.ts` share Adam and enforce the passage stopping condition.
- `src/ui/Lab.tsx`, `Rule.tsx`, `Train.tsx`, `Stage.tsx`, `src/engine/sim.ts`, `src/rule.css` and `src/entry-client.tsx` implement the two modes, inspection, mobile layout and renderer.
- `tests/rules.test.mjs` and `tests/browser.test.mjs` cover the math and visitor flows. `tools/rule-benchmark.mjs`, `tools/rule-walkthrough.mjs`, `package.json` and `README.md` provide repeatable checks and instructions.
