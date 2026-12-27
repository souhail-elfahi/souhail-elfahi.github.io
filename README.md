# souhailelfahi.com

My portfolio: four projects and a small transformer you can push around in your browser. Live at https://souhailelfahi.com/

React, TypeScript, Vite and Three.js. Every page is complete HTML before any script runs.

    npm install
    npm run dev            # development server, drafts included
    npm run build          # the site, in dist/
    npm run preview        # http://localhost:4174
    npm run preview:studio # production-style 404s at http://127.0.0.1:4186
    npm run evidence:studio # Edge screenshots in qa/studio/

Every push to `main` tests, builds and deploys the site.

## Interactive portfolio

Scroll through Selected work or choose a project directly. The Three.js gallery uses one renderer and draws on demand. Its lines are generated in `src/engine/forms.ts`. The attention rims and claim counts come from the projects. The constraint surfaces and the two feeds illustrate the mathematics and matching process. With reduced motion or no WebGL, the same geometry has an SVG projection. ScrollTrigger follows the native scroll position. Lenis smooths fine-pointer wheel input on the homepage.

Click “napkin” for four experiments. The attention sketch reruns the network. The insurance comparison uses two estimated endpoints, the LASSO masks use the seeded browser simulation, and StageHunt runs its classifier on synthetic offers. Open **On my desk** for the notebook, loss plot and calculator. Ctrl/Cmd K opens the searchable commands. Try `simulate coin --flips 500`. The fair coin uses local pseudorandom draws.

## Elfy on the homepage

Elfy runs a 1,000,361-parameter transformer in a Web Worker. The network scores 41 overlapping topics and details. The chat chooses published passages, remembers recent topics in page memory and can interpolate insurance scenarios. A local glossary answers basic machine learning questions in English, French and Latin-script Darija. The glossary and calculator answer directly without running the transformer. Elfy uses fixed text and weights. Language selection, context handling and rejection thresholds are rules. An unfamiliar question can still receive a confident but irrelevant answer.

Run `python model/elfy/train.py` with PyTorch and NumPy to regenerate the signed 8-bit weights, metadata, loss surface and PyTorch test fixtures. The model learns from synthetic questions in `model/elfy/questions.py`. Three blocks use four heads and 160 channels. Words and character fragments share 15 slots followed by a readout slot. The sculpture averages groups of five channels and keeps the attention matrices intact. The surface samples loss on 96 training examples along two random weight directions.

Use `npm run benchmark:elfy` to compare the original rules, network and chat on 51 hand-written development prompts. It scores exact sets of topics and separately checks requested details. These are regression checks, not an estimate of accuracy on visitor traffic. `npm test` also compares browser logits against PyTorch after quantization.

## What is real

| In the lab | Where it comes from |
|---|---|
| Transformer | 3 layers, 4 heads, 35,264 parameters, trained by `model/train.py` on the 604 words of `model/corpus.txt`. It has memorised that text and was never tested on another. |
| Learn a rule | A fresh 26,496-parameter model learns from independent four-letter examples in a local worker. The test holds out whole permutation orbits. [Walkthrough and measurements](docs/rule-lab.md) |
| Memorize text | A separate local model learns circular windows from the visitor’s passage and is scored on that same passage. |
| The push | A bias added to the attention scores before the softmax. The prediction is recomputed live. |
| Ground | That model's training loss around its trained weights, along two random directions, on one training window in four |
| Convolution | Fixed 3 × 3 filters, not trained. The scores are similarities, not accuracy. |
| Diffusion | Noise added to a project's data, and Bayes' rule to guess which project it was. Nothing is generated. |
| Regression | Weighted least squares on the cells each project published, plus one artificial point |

Light, camera and materials are decoration.

## Tests

    npm test               # model against PyTorch, LASSO against R, masks, scores (run before every deploy)
    npm run test:site      # every page's HTML, links and metadata. Needs a build.
    npm run test:browser   # clicks, keyboard, history, 3D, failures. Needs a build and Edge or Chrome.
    npm run benchmark:rules # three seeded reverse runs, including a frozen all-heads-off comparison
    npm run benchmark:rules -- all # all 24 permutations on three seeds
    npm run evidence:rules  # browser captures and measured times under qa/rule-lab/ after a build

The browser model matches PyTorch within 0.0001 on 63 cases, or `npm test` fails.

## Where things are

| | |
|---|---|
| `src/site.ts` | Address, profiles, email, CV, location |
| `src/content/` | One file per project or article |
| `src/model/` | The numbers: inference, filters, diffusion, regression |
| `src/engine/` | The 3D scene, which only draws them |
| `src/ui/` | Pages, charts, demos, lab |
| `tools/` | Data, still images, screenshots |

- [Add a project, an article or a CV](docs/adding-content.md)
- [Move to a personal domain](docs/custom-domain.md)
- [Test report, fallbacks and screenshots](docs/qa-report.md)

Fonts: Newsreader, Commit Mono and Caveat (bundled locally via Fontsource), all under the SIL Open Font License. This site and its model were built with Claude Code.
