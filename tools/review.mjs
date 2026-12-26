// Screenshots of every page and state for a visual review, into qa/after/ (not published). Run after a build.
// node tools/review.mjs [matrix|cases|lab|states]   Names match the earlier captures in qa/before/.
import { mkdirSync } from "node:fs";
import { launch, serve, wait } from "./browser.mjs";
const out = "qa/after", only = process.argv[2], server = await serve("dist"); mkdirSync(out, { recursive: true });
const sizes = [[1920, 1080], [1440, 900], [1366, 768], [1280, 720], [1024, 768], [768, 1024], [430, 932], [390, 844], [360, 800], [320, 568], [844, 390]], two = [[1440, 900], [390, 844]];
const cases = { "001": "lasso-ridge", "002": "stagehunt", "003": "fremtpl2-insurance", "004": "pay-gap", "005": "live-model" }, status = "document.querySelector('.stage')?.dataset.status", play = "document.querySelector('.controls .solid').click()", to = s => `document.querySelector(${JSON.stringify(s)}).scrollIntoView({block:"start",behavior:"instant"})`;
const at = (list, view, path, o = {}) => list.map(([w, h]) => ({ view, path, w, h, ...o })), live = { live: true, ms: 1500 };
const groups = {
  matrix: [...at(sizes, "home", "/", live), ...at(sizes, "work", "/#experiments"), ...at(sizes, "case-003", "/projects/fremtpl2-insurance/")],
  cases: Object.entries(cases).flatMap(([id, slug]) => [...(id === "003" ? [] : at(two, `case-${id}`, `/projects/${slug}/`)), ...at(two, `figure-${id}`, `/projects/${slug}/`, { js: to("figure.demo, .run, .part") }), ...at(two, `page-${id}`, `/projects/${slug}/`, { full: true })]),
  lab: [...at(two, "attention-baseline", "/lab/", live), ...at(two, "attention-moving", "/lab/", { ...live, js: play, after: 1900 }), ...at(two, "attention-intervention", "/lab/", { ...live, js: play, after: 5600 }), ...at(two, "attention-numbers", "/lab/?strength=3", { js: to(".tokens") }),
    ...at(two, "view-vision", "/lab/?view=convolution&light=1", live), ...at(two, "view-diffusion", "/lab/?view=diffusion", live), ...at(two, "view-econometrics", "/lab/?view=regression", live), ...at([[844, 390], [768, 1024], [1024, 768], [320, 568]], "attention-baseline", "/lab/", live), ...at(two, "page-lab", "/lab/?strength=3", { ...live, full: true })],
  states: [...at(two, "about", "/about/"), ...at(two, "404", "/nothing-here/"), ...at(two, "contact-footer", "/about/#contact"), ...at([[390, 844], [320, 568]], "menu", "/", { js: "document.querySelector('header details').open=true" }), ...at(two, "loading", "/", { wait: 60 }), ...at(two, "reduced", "/", { ...live, media: { "prefers-reduced-motion": "reduce" } }), ...at([[720, 450]], "zoom200-home", "/", live), ...at([[720, 450]], "zoom200-lab", "/lab/", live), ...at([[720, 450]], "zoom200-case-002", "/projects/stagehunt/")],
  fallback: [...at(two, "fallback-home", "/"), ...at(two, "fallback-lab", "/lab/"), ...at(two, "fallback-case", "/projects/live-model/"), ...at(two, "nojs-home", "/", { nojs: true }), ...at(two, "nojs-lab", "/lab/", { nojs: true })],
};
const run = async (list, gpu) => { const p = await launch({ gpu }); try { for (const j of list) {
  await p.send("Emulation.setScriptExecutionDisabled", { value: !!j.nojs }); await p.media(j.media ?? { "prefers-reduced-motion": "no-preference" }); await p.size(j.w, j.h, j.w < 900);
  if (j.wait || j.nojs) { await p.send("Page.navigate", { url: server.url + j.path }); await wait(j.wait ?? 900); } else await p.goto(server.url + j.path, 500);
  if (j.live && !await p.until(`${status}==='live'`, 6000)) console.log(j.view, j.w, "is", await p.js(status)); // off screen on some sizes: the still picture is then the right thing to show
  await wait(j.ms ?? 0); if (j.js) { await p.js(`${j.js};0`); await wait(j.after ?? 400); }
  await p.shot(`${out}/${j.view}-${j.w}x${j.h}.png`, { full: !!j.full });
} } finally { await p.close(); } return list.length; };
const names = Object.keys(groups).filter(g => !only || g === only || (only === "states" && g === "fallback"));
let n = 0; for (const g of names) n += g === "cases" || g === "fallback" ? (await Promise.all([0, 1].map(k => run(groups[g].filter((_, i) => i % 2 === k), false)))).reduce((a, b) => a + b) : await run(groups[g], true);
console.log(n, "screenshots in", out); server.close();
