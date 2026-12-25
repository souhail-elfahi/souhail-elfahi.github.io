# souhail-elfahi.github.io

My portfolio: one 3D machine, four architectures, four modes, five experiments. Live at https://souhail-elfahi.github.io/

Built with React, Vite, TypeScript, Three.js, React Three Fiber, drei and GSAP.

    npm install
    npm run dev        # http://localhost:5174
    npm test           # browser LASSO against the thesis, browser transformer against PyTorch
    npm run build      # one complete HTML page per address, in dist/

Every push to `main` tests, builds and deploys the site.

## What is real

| In the machine | Where it comes from |
|---|---|
| Transformer | 3 layers, 4 heads, 35,264 parameters, trained by `model/train.py` on `model/corpus.txt`. It has memorised that text. |
| Ground | That model's training loss around its trained weights, along two random directions |
| Vision | Fixed 3 × 3 filters, not trained, applied to an experiment's data |
| Diffusion | Forward noising of an experiment's data, and Bayes' rule to guess which experiment it was |
| Econometrics | Weighted least squares, solved every frame, with the cursor as one heavy observation |
| Data fields | `tools/fields.py`, from the result files of each project |

The ripples and the pulses along the threads are decoration.

## Changing things

- **Projects and modes:** `src/content.ts`. A project's prompt needs at least 16 words the model knows. `npm test` checks it.
- **Case studies:** `src/ui/cases.tsx`
- **Light, lens and geometry of each mode:** `src/engine/looks.ts` and `wiring` in `src/engine/sim.ts`
- **Share images and still frames:** `npm run build`, `npm run preview`, then `node tools/shots.mjs`
- **Matching rules:** `python tests/dedup_check.py ../stagehunt` compares `src/lib/dedup.js` with StageHunt's own code

`?arch=vision&mode=deep` opens the site in a given state.

Fonts: Newsreader and Commit Mono, both under the SIL Open Font License.
