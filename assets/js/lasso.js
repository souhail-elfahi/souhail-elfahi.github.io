// The Monte Carlo experiment of the thesis, small enough to run while you read.
// Same design as R/dgp.R and R/estimators.R in souhail-elfahi/lasso-ridge-monte-carlo:
// y = 1 + x2 + x3 + x4 + x5 + u, nine candidates, all pairwise correlations equal to rho,
// LASSO with the penalty chosen by 5-fold cross-validation (glmnet's lambda.min).

export const P = 9;
export const RELEVANT = 4;
const FOLDS = 5;
const STEPS = 100; // glmnet's default path length

export function rng(seed) { // mulberry32
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function normal(random) {
  return Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
}

// Sums needed for the fit, for one block of rows: n, sum z, sum z z' with z = (x, y).
const Q = P + 1;
function moments() { return { n: 0, s: new Float64Array(Q), m: new Float64Array(Q * Q) }; }

function drawFolds(random, n, rho) {
  const a = Math.sqrt(rho), b = Math.sqrt(1 - rho);
  const folds = Array.from({ length: FOLDS }, moments);
  const z = new Float64Array(Q);
  for (let i = 0; i < n; i++) {
    const common = normal(random);
    let y = 1 + normal(random);
    for (let j = 0; j < P; j++) {
      z[j] = a * common + b * normal(random);
      if (j < RELEVANT) y += z[j];
    }
    z[P] = y;
    const f = folds[i % FOLDS]; // rows are independent, so taking them in turn is a random split
    f.n++;
    for (let j = 0; j < Q; j++) {
      f.s[j] += z[j];
      for (let k = 0; k < Q; k++) f.m[j * Q + k] += z[j] * z[k];
    }
  }
  return folds;
}

function pool(folds, skip = -1) {
  const t = moments();
  folds.forEach((f, i) => {
    if (i === skip) return;
    t.n += f.n;
    for (let j = 0; j < Q; j++) t.s[j] += f.s[j];
    for (let j = 0; j < Q * Q; j++) t.m[j] += f.m[j];
  });
  return t;
}

// Standardised problem: correlation matrix of x and covariance of x with y.
function prepare(t) {
  const mean = Float64Array.from(t.s, v => v / t.n);
  const cov = (j, k) => t.m[j * Q + k] / t.n - mean[j] * mean[k];
  const sd = Float64Array.from({ length: P }, (_, j) => Math.sqrt(cov(j, j)));
  const g = new Float64Array(P * P), c = new Float64Array(P);
  for (let j = 0; j < P; j++) {
    c[j] = cov(j, P) / sd[j];
    for (let k = 0; k < P; k++) g[j * P + k] = cov(j, k) / (sd[j] * sd[k]);
  }
  return { g, c, sd, mean };
}

// Coordinate descent, updating b in place.
function solve({ g, c }, lambda, b) {
  for (let it = 0; it < 2000; it++) {
    let move = 0;
    for (let j = 0; j < P; j++) {
      let r = c[j];
      for (let k = 0; k < P; k++) if (k !== j) r -= g[j * P + k] * b[k];
      const next = Math.abs(r) <= lambda ? 0 : r - Math.sign(r) * lambda;
      const d = Math.abs(next - b[j]);
      if (d > move) move = d;
      b[j] = next;
    }
    if (move < 1e-7) break;
  }
  return b;
}

function heldOutError(prep, b, f) { // sum of squared errors on fold f
  const w = new Float64Array(Q);
  let b0 = prep.mean[P];
  for (let j = 0; j < P; j++) { w[j] = -b[j] / prep.sd[j]; b0 += w[j] * prep.mean[j]; }
  w[P] = 1; // error = w'z - b0
  let e = f.n * b0 * b0;
  for (let j = 0; j < Q; j++) {
    e -= 2 * b0 * w[j] * f.s[j];
    for (let k = 0; k < Q; k++) e += w[j] * w[k] * f.m[j * Q + k];
  }
  return e;
}

// One simulated dataset, with the penalty cross-validation chooses for it.
export function draw(random, n = 200, rho = 0.6) {
  const folds = drawFolds(random, n, rho);
  const full = prepare(pool(folds));
  const max = Math.max(...full.c.map(Math.abs));
  const lambdas = Array.from({ length: STEPS }, (_, i) => max * 10 ** (-4 * i / (STEPS - 1)));
  const errors = new Float64Array(STEPS);
  folds.forEach((f, i) => {
    const prep = prepare(pool(folds, i));
    const b = new Float64Array(P);
    lambdas.forEach((l, s) => { errors[s] += heldOutError(prep, solve(prep, l, b), f); });
  });
  let best = 0;
  for (let s = 1; s < STEPS; s++) if (errors[s] < errors[best]) best = s;
  return { full, lambda: lambdas[best] };
}

// Which of the nine variables LASSO keeps, as bits, when the penalty is `times` the chosen one.
export function keep(sample, times = 1) {
  const b = solve(sample.full, sample.lambda * times, new Float64Array(P));
  let bits = 0;
  for (let j = 0; j < P; j++) if (b[j] !== 0) bits |= 1 << j;
  return bits;
}

export const TRUE_MODEL = (1 << RELEVANT) - 1;
