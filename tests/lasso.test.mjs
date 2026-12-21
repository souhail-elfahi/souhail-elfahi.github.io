// Checks the browser port against the numbers published in the thesis repository
// (results/main_grid.csv: 400 replications of glmnet per row).
import { rng, draw, keep, TRUE_MODEL, P, RELEVANT } from "../assets/js/lasso.js";
const published = [ // rho, n, irrelevant kept, true model recovered
  [0, 50, 2.99, 0.045], [0, 500, 2.82, 0.078],
  [0.6, 50, 2.52, 0.052], [0.6, 500, 2.32, 0.082],
];
const R = 1500;
let failed = false;
for (const [rho, n, extra, exact] of published) {
  const random = rng(7);
  let e = 0, ex = 0;
  for (let r = 0; r < R; r++) {
    const bits = keep(draw(random, n, rho));
    if (bits === TRUE_MODEL) ex++;
    for (let j = RELEVANT; j < P; j++) e += (bits >> j) & 1;
  }
  const se = Math.sqrt(exact * (1 - exact) * (1 / 400 + 1 / R));
  const ok = Math.abs(e / R - extra) < 0.25 && Math.abs(ex / R - exact) < 3 * se;
  failed ||= !ok;
  console.log(ok ? "ok  " : "FAIL", { rho, n, irrelevant: +(e / R).toFixed(2), thesis: extra, exact: ex / R, thesisExact: exact });
}
if (process.argv.includes("--path")) {
  const random = rng(3), s = Array.from({ length: 2000 }, () => draw(random));
  for (const m of [1, 2, 3, 5, 8, 10, 15, 20, 25, 30, 40, 50, 60]) {
    const k = s.map(x => keep(x, m));
    console.log(m, "exact", k.filter(b => b === TRUE_MODEL).length / s.length, "missing one", k.filter(b => (b & TRUE_MODEL) !== TRUE_MODEL).length / s.length);
  }
}
process.exit(failed ? 1 : 0);
