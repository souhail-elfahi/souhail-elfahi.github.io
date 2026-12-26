# Test report

26 December 2026, branch `definitive`, compared with the previous version (commit `3ea4fad`). Windows 11, headless Microsoft Edge, production build served locally with gzip. Phone sizes and touch are emulated: **no physical phone or tablet was used**, and neither were Firefox, Safari or a screen reader.

## Verified

| Check | Result |
|---|---|
| `npm test` | 13 of 13, plus the LASSO comparison with R |
| `npm run test:site` | 7 of 7 |
| `npm run test:browser` | 22 of 22 |
| `npm run build` | 10 pages, no error |
| axe-core 4.14.1, WCAG 2.2 AA rules | No violation on 14 page states at 1440 × 900 and 390 × 844. One contrast item it couldn't judge (a chart label over a drawing) was checked by eye: ivory on near-black. |
| Console | No error. One warning, explained below. |
| Sideways scrolling | None on any page at 1440 and 390 px |

### Predictions, recomputed from the exported weights

| Strength | First | Second |
|---|---|---|
| 0 | it, 99.945% | each, 0.015% |
| 1 | it, 99.660% | each, 0.074% |
| 2 | it, 77.711% | ridge, 6.603% |
| 3 | ridge, 73.221% | not, 10.2% |

They match the brief's references. Over 63 cases (7 contexts, 3 temperatures, several biases), the largest difference from PyTorch is 0.0000517. The test fails at 0.0001.

### Lighthouse 13.9.1

Local lab measurements, not data from real visitors.

| Page | Performance | Accessibility | LCP | Blocking time | CLS |
|---|---|---|---|---|---|
| Home, desktop | 100 | 100 | 0.5 s | 0 ms | 0.001 |
| Home, mobile | 99 | 100 | 2.0 s | 100 ms | 0 |
| Lab, mobile | 100 | 100 | 1.4 s | 90 ms | 0.016 |
| Pay gap, mobile | 100 | 100 | 0.8 s | 0 ms | 0 |

### Sizes, gzip

| | Before | Now |
|---|---|---|
| Main script | 192.78 kB | 102.68 kB |
| 3D scene, loaded after the page | 286.56 kB | 247.94 kB |
| Simulation, now with the model weights | 9.45 kB | 83.99 kB, loaded after the page |
| Styles | 5.57 kB | 7.14 kB |

The simulation file grew because the weights moved into it from the main script.

### Screen sizes

Home, list of work and case 003 at 1920 × 1080, 1440 × 900, 1366 × 768, 1280 × 720, 1024 × 768, 768 × 1024, 430 × 932, 390 × 844, 360 × 800, 320 × 568 and 844 × 390. Everything else at 1440 × 900 and 390 × 844. 200% zoom as a 720 × 450 window.

106 captures were taken and looked at, mostly as contact sheets rather than one by one. Two rounds of corrections followed. They fixed, among others: a focus box around "Selected work", a header out of line at 1920 px, a home page that hid its buttons on a sideways phone, a cut-off label in the 3D view, a word broken in two on phones, and an empty strip under short pages.

### Links

All external links answered, except:

- LinkedIn refuses automated requests, so it couldn't be checked this way.
- One OpenML page (41214) didn't answer. Its neighbour did, so the site itself was up.
- "View the code" points to files that only exist on GitHub once this branch is published.

## Known and left as is

- **Console warning.** `THREE.Clock: This module has been deprecated` comes from inside `@react-three/fiber` 9.8.2, not from this site. An update of that library should remove it. It is not hidden.
- **A sideways phone** shows the main buttons, but the last line of the introduction needs a scroll. On the smallest ones (667 × 375) the second button does too.
- **At 320 px** the 3D model is below the first screen and starts when you scroll to it.
- **The model has memorised its text.** The site says so wherever it shows a prediction.

## Implemented, only tested with invented data

Email, its copy button and the CV link. They stay hidden until real details are in `src/site.ts`.

## What visitors see when something fails

| Situation | Result |
|---|---|
| No JavaScript | Full text, working links, still figures, and a labelled example computed at build time |
| No WebGL, or the scene fails to download | A still image. The attention experiment still computes. |
| Graphics context lost | The still image, then the scene again when it comes back |
| Device too slow | The scene lowers its resolution, then gives way to the still image |
| Reduced motion | No camera move or animation. All controls work. Followed live, without a reload. |
| Pause | Nothing moves by itself. Manual controls still work. |

## Doing it again

    npm run build
    npm test
    npm run test:site
    npm run test:browser
    node tools/review.mjs            # screenshots, in qa/after/

`review.mjs` also takes `matrix`, `cases`, `lab` or `states`. Set `BROWSER_PATH` if Edge or Chrome isn't found. `qa/` is not in git: `qa/before/` holds 71 captures of the live version, `qa/after/` this one, under the same names. Attention, menu, zoom and no-JavaScript captures have no "before".

After a change to the 3D scene or its framing, renew the still images:

    node tools/shots.mjs
    npm run build

`share.png` was then reduced to 256 colours by hand, from the output of that script, to bring it to 246 kB.
