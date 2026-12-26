# souhail-elfahi.github.io

My portfolio: five projects, and a small transformer you can push around in your browser. Live at https://souhail-elfahi.github.io/

React, TypeScript, Vite and Three.js. Every page is complete HTML before any script runs.

    npm install
    npm run dev            # development server, drafts included
    npm run build          # the site, in dist/
    npm run preview        # http://localhost:4174

Every push to `main` tests, builds and deploys the site.

## What is real

| In the lab | Where it comes from |
|---|---|
| Transformer | 3 layers, 4 heads, 35,264 parameters, trained by `model/train.py` on the 604 words of `model/corpus.txt`. It has memorised that text and was never tested on another. |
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

Fonts: Newsreader and Commit Mono, both under the SIL Open Font License. This site and its model were built with Claude Code.
