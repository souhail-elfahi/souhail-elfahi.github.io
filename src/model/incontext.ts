// The points experiment: the trained transformer, the exact Bayesian answer, and classical baselines.
// The network and the prior mirror model/incontext/{train,prior}.py; tests compare them number for number.

export type Point = { x: number; y: number };
export const BINS = 96, LOW = -3, WIDTH = 6 / BINS;
export const centre = (i: number) => LOW + (i + 0.5) * WIDTH;

/* ---- the network ---- */
type Stored = { shape: number[]; scale: number; data: string };
export type Weights = { dim: number; layers: number; heads: number; frequencies: number; maxPoints: number; tensors: Record<string, Stored> };
type Linear = { w: Float32Array; b: Float32Array; from: number; to: number };
type Norm = { g: Float32Array; b: Float32Array };
type Block = { n1: Norm; n2: Norm; qkv: Linear; out: Linear; up: Linear; down: Linear };
export type Model = { dim: number; heads: number; frequencies: number; maxPoints: number; enter: Linear; mix: Linear; blocks: Block[]; norm: Norm; head: Linear };

function floats(t: Stored): Float32Array {
  const raw = atob(t.data), out = new Float32Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = ((raw.charCodeAt(i) << 24) >> 24) * t.scale;
  return out;
}
export function load(json: Weights): Model {
  const t = json.tensors;
  const linear = (n: string): Linear => ({ w: floats(t[`${n}.weight`]), b: floats(t[`${n}.bias`]), from: t[`${n}.weight`].shape[1], to: t[`${n}.weight`].shape[0] });
  const norm = (n: string): Norm => ({ g: floats(t[`${n}.weight`]), b: floats(t[`${n}.bias`]) });
  return {
    dim: json.dim, heads: json.heads, frequencies: json.frequencies, maxPoints: json.maxPoints,
    enter: linear("enter"), mix: linear("mix"),
    blocks: Array.from({ length: json.layers }, (_, l) => ({ n1: norm(`blocks.${l}.n1`), n2: norm(`blocks.${l}.n2`), qkv: linear(`blocks.${l}.qkv`), out: linear(`blocks.${l}.out`), up: linear(`blocks.${l}.up`), down: linear(`blocks.${l}.down`) })),
    norm: norm("norm"), head: linear("head"),
  };
}

function apply({ w, b, from, to }: Linear, x: Float32Array): Float32Array {
  const y = new Float32Array(to);
  for (let i = 0; i < to; i++) {
    let s = b[i];
    for (let j = 0, at = i * from; j < from; j++) s += w[at + j] * x[j];
    y[i] = s;
  }
  return y;
}
function normalise({ g, b }: Norm, x: Float32Array): Float32Array {
  const n = x.length;
  let mean = 0, variance = 0;
  for (const v of x) mean += v / n;
  for (const v of x) variance += (v - mean) ** 2 / n;
  const scale = 1 / Math.sqrt(variance + 1e-5);
  return Float32Array.from(x, (v, i) => (v - mean) * scale * g[i] + b[i]);
}
/** PyTorch's default GELU, through a complementary error function accurate to about 1e-7. */
function erfc(x: number): number {
  const z = Math.abs(x), t = 1 / (1 + 0.5 * z);
  const r = t * Math.exp(-z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))));
  return x >= 0 ? r : 2 - r;
}
const phi = (z: number) => 0.5 * erfc(-z / Math.SQRT2);
const gelu = (x: Float32Array) => x.map((v) => v * phi(v));

export type Pass = {
  /** Bin probabilities for each question. */
  probs: Float32Array[];
  /** For the question asked in `watch`: every token's vector after the input and after each layer (points first, question last). */
  stages: Float32Array[];
  /** For that question: attention [head][reader][source] for each layer, as one array. */
  att: Float32Array[];
};

/**
 * Observed points look at each other. Each question looks at the points and itself, never at other questions,
 * so the points are computed once and every question reuses them. `off` holds switched-off heads as "layer.head".
 */
export function forward(m: Model, points: Point[], asks: number[], off: ReadonlySet<string> = new Set(), watch = 0): Pass {
  const D = m.dim, H = m.heads, d = D / H, n = points.length;
  const embed = (x: number, y: number | null) => {
    const f = [x];
    for (let k = 1; k <= m.frequencies; k++) f.push(Math.sin(k * Math.PI * x));
    for (let k = 1; k <= m.frequencies; k++) f.push(Math.cos(k * Math.PI * x));
    f.push(y ?? 0, y === null ? 0 : 1);
    return apply(m.mix, gelu(apply(m.enter, Float32Array.from(f))));
  };
  const context = points.map((p) => embed(p.x, p.y));
  const questions = asks.map((x) => embed(x, null));
  const T = n + 1;
  const stages: Float32Array[] = [], att: Float32Array[] = [];
  const snapshot = () => {
    const s = new Float32Array(T * D);
    context.forEach((v, i) => s.set(v, i * D));
    s.set(questions[watch], n * D);
    stages.push(s);
  };
  snapshot();
  m.blocks.forEach((block, l) => {
    const split = (x: Float32Array) => apply(block.qkv, normalise(block.n1, x));
    const ctx = context.map(split);
    const A = new Float32Array(H * T * T);
    const step = (x: Float32Array, qkv: Float32Array, own: boolean, row: number) => {
      const mixed = new Float32Array(D);
      const keys = own ? [...ctx, qkv] : ctx;
      for (let h = 0; h < H; h++) {
        if (off.has(`${l}.${h}`)) continue;
        const scores = keys.map((k) => {
          let s = 0;
          for (let j = 0; j < d; j++) s += qkv[h * d + j] * k[D + h * d + j];
          return s / Math.sqrt(d);
        });
        const top = Math.max(...scores);
        const w = scores.map((s) => Math.exp(s - top));
        const sum = w.reduce((a, b) => a + b, 0);
        keys.forEach((k, t) => {
          const a = w[t] / sum;
          for (let j = 0; j < d; j++) mixed[h * d + j] += a * k[2 * D + h * d + j];
          if (row >= 0) A[(h * T + row) * T + t] = a; // a question's own column is the last one, n
        });
      }
      const added = apply(block.out, mixed);
      const y = x.map((v, i) => v + added[i]);
      const lifted = apply(block.down, gelu(apply(block.up, normalise(block.n2, y))));
      return y.map((v, i) => v + lifted[i]);
    };
    // a point sees every point, itself included; a question also sees itself
    const nextContext = context.map((x, i) => step(x, ctx[i], false, i));
    const nextQuestions = questions.map((x, i) => step(x, split(x), true, i === watch ? n : -1));
    nextContext.forEach((v, i) => (context[i] = v));
    nextQuestions.forEach((v, i) => (questions[i] = v));
    att.push(A);
    snapshot();
  });
  const probs = questions.map((x) => softmax(apply(m.head, normalise(m.norm, x))));
  return { probs, stages, att };
}
function softmax(x: Float32Array) {
  let top = -Infinity, sum = 0;
  for (const v of x) top = Math.max(top, v);
  const p = x.map((v) => Math.exp(v - top));
  for (const v of p) sum += v;
  return p.map((v) => v / sum);
}

/* ---- the exact answer ---- */
export const NOISE = [0.05, 0.1, 0.2];
export const FAMILIES = ["line", "smooth", "wiggly", "wave", "step"] as const;
export type Family = (typeof FAMILIES)[number];
const WAVES = [Math.PI, 2 * Math.PI, 3 * Math.PI];
const STEPS = Array.from({ length: 9 }, (_, i) => +(-0.6 + 0.15 * i).toFixed(2));
export type Hypothesis = { family: Family; p: number; weight: number };
export const hypotheses: Hypothesis[] = ([
  { family: "line", p: 0, weight: 1 }, { family: "smooth", p: 0.5, weight: 1 }, { family: "wiggly", p: 0.15, weight: 1 },
  ...WAVES.map((p) => ({ family: "wave" as const, p, weight: 1 / WAVES.length })),
  ...STEPS.map((p) => ({ family: "step" as const, p, weight: 1 / STEPS.length })),
] as Hypothesis[]).map((h) => ({ ...h, weight: h.weight / FAMILIES.length }));

export function kernel({ family, p }: Hypothesis, a: number, b: number): number {
  if (family === "line") return 0.25 + 0.25 * a * b;
  if (family === "wave") return 0.36 * Math.cos(p * (a - b));
  if (family === "step") return 0.25 + (a > p && b > p ? 0.64 : 0);
  return 0.36 * Math.exp(-((a - b) ** 2) / (2 * p * p));
}
const JITTER = 1e-6;
export function cholesky(A: number[][]) {
  const n = A.length, L = A.map((r) => r.map(() => 0));
  for (let i = 0; i < n; i++)
    for (let j = 0; j <= i; j++) {
      let s = A[i][j];
      for (let k = 0; k < j; k++) s -= L[i][k] * L[j][k];
      L[i][j] = i === j ? Math.sqrt(s) : s / L[j][j];
    }
  return L;
}
const down = (L: number[][], b: number[]) => {
  const x = b.slice();
  for (let i = 0; i < x.length; i++) {
    for (let k = 0; k < i; k++) x[i] -= L[i][k] * x[k];
    x[i] /= L[i][i];
  }
  return x;
};
const up = (L: number[][], b: number[]) => {
  const x = b.slice();
  for (let i = x.length - 1; i >= 0; i--) {
    for (let k = i + 1; k < x.length; k++) x[i] -= L[k][i] * x[k];
    x[i] /= L[i][i];
  }
  return x;
};

export function bayes(points: Point[], asks: number[]) {
  const y = points.map((p) => p.y), parts: { logw: number; family: Family; mean: number[]; sd: number[] }[] = [];
  for (const h of hypotheses) {
    const K = points.map((a) => points.map((b) => kernel(h, a.x, b.x)));
    const cross = asks.map((q) => points.map((p) => kernel(h, p.x, q)));
    for (const s of NOISE) {
      const L = cholesky(K.map((r, i) => r.map((v, j) => v + (i === j ? s * s + JITTER : 0))));
      const alpha = up(L, down(L, y));
      let evidence = -0.5 * points.length * Math.log(2 * Math.PI);
      for (let i = 0; i < y.length; i++) evidence += -0.5 * y[i] * alpha[i] - Math.log(L[i][i]);
      const mean: number[] = [], sd: number[] = [];
      asks.forEach((q, i) => {
        const v = down(L, cross[i]);
        mean.push(cross[i].reduce((t, k, j) => t + k * alpha[j], 0));
        sd.push(Math.sqrt(Math.max(s * s, kernel(h, q, q) - v.reduce((t, a) => t + a * a, 0) + s * s)));
      });
      parts.push({ logw: evidence + Math.log(h.weight / NOISE.length), family: h.family, mean, sd });
    }
  }
  const top = Math.max(...parts.map((p) => p.logw));
  const w = parts.map((p) => Math.exp(p.logw - top)), total = w.reduce((a, b) => a + b, 0);
  const family = Object.fromEntries(FAMILIES.map((f) => [f, 0])) as Record<Family, number>;
  parts.forEach((p, i) => (family[p.family] += w[i] / total));
  const probs = asks.map((_, q) => {
    const out = new Float32Array(BINS);
    parts.forEach((p, i) => {
      const weight = w[i] / total;
      if (weight < 1e-9) return;
      let before = 0;
      for (let b = 0; b < BINS; b++) {
        const after = b === BINS - 1 ? 1 : phi((LOW + (b + 1) * WIDTH - p.mean[q]) / p.sd[q]);
        out[b] += weight * (after - before);
        before = after;
      }
    });
    return out;
  });
  return { probs, family };
}

/* ---- reading a predicted distribution ---- */
export const mean = (p: ArrayLike<number>) => {
  let s = 0;
  for (let i = 0; i < BINS; i++) s += p[i] * centre(i);
  return s;
};
export function quantile(p: ArrayLike<number>, q: number) {
  let below = 0;
  for (let i = 0; i < BINS; i++) {
    if (below + p[i] >= q) return LOW + (i + (p[i] ? (q - below) / p[i] : 0)) * WIDTH;
    below += p[i];
  }
  return -LOW;
}
export const bin = (y: number) => Math.min(BINS - 1, Math.max(0, Math.floor((y - LOW) / WIDTH)));
/** Total variation distance: 0 means the two distributions are identical, 1 that they share nothing. */
export const distance = (a: ArrayLike<number>, b: ArrayLike<number>) => {
  let s = 0;
  for (let i = 0; i < BINS; i++) s += Math.abs(a[i] - b[i]) / 2;
  return s;
};

/* ---- classical baselines: a straight line, and ridge and lasso on degree-9 polynomials ---- */
export type Baseline = "line" | "ridge" | "lasso";
const DEGREE = 9;
/** Legendre polynomials 1..DEGREE, scaled to unit variance on [-1, 1], so one penalty suits them all. */
function basis(x: number, degree: number) {
  const P = [1, x];
  for (let k = 1; k < degree; k++) P.push(((2 * k + 1) * x * P[k] - k * P[k - 1]) / (k + 1));
  return P.slice(1, degree + 1).map((v, i) => v * Math.sqrt(2 * i + 3));
}
/** Columns centred on the training points; the intercept is never penalised. */
function solve(X: number[][], y: number[], lambda: number, lasso: boolean) {
  const n = y.length, d = X[0].length;
  const mx = Array.from({ length: d }, (_, j) => X.reduce((s, r) => s + r[j] / n, 0));
  const my = y.reduce((s, v) => s + v / n, 0);
  const Z = X.map((r) => r.map((v, j) => v - mx[j])), t = y.map((v) => v - my);
  let w = new Array<number>(d).fill(0);
  if (!lasso) {
    const A = Array.from({ length: d }, (_, i) => Array.from({ length: d }, (_, j) => Z.reduce((s, r) => s + r[i] * r[j], 0) + (i === j ? lambda + 1e-9 : 0)));
    const L = cholesky(A);
    w = up(L, down(L, Array.from({ length: d }, (_, i) => Z.reduce((s, r, k) => s + r[i] * t[k], 0))));
  } else {
    const rest = t.slice(), size = Array.from({ length: d }, (_, j) => Z.reduce((s, r) => s + r[j] * r[j], 0));
    for (let sweep = 0; sweep < 200; sweep++) {
      let moved = 0;
      for (let j = 0; j < d; j++) {
        if (size[j] < 1e-12) continue;
        let rho = size[j] * w[j];
        for (let i = 0; i < n; i++) rho += Z[i][j] * rest[i];
        const next = (Math.sign(rho) * Math.max(0, Math.abs(rho) - lambda)) / size[j], step = next - w[j];
        if (step) for (let i = 0; i < n; i++) rest[i] -= step * Z[i][j];
        w[j] = next;
        moved = Math.max(moved, Math.abs(step));
      }
      if (moved < 1e-6) break;
    }
  }
  return (row: number[]) => row.reduce((s, v, j) => s + w[j] * (v - mx[j]), my);
}
const LAMBDAS = [0.001, 0.003, 0.01, 0.03, 0.1, 0.3, 1, 3, 10];
/** The penalty is picked by leaving each point out in turn, which is all a user with these points could do. */
export function baseline(kind: Baseline, points: Point[], asks: number[]): number[] {
  const degree = kind === "line" ? 1 : DEGREE;
  const X = points.map((p) => basis(p.x, degree)), y = points.map((p) => p.y);
  if (points.length < 2) return asks.map(() => y[0] ?? 0);
  let best = kind === "line" ? 0 : 1, score = Infinity;
  if (kind !== "line" && points.length > 2)
    for (const lambda of LAMBDAS) {
      let error = 0;
      for (let i = 0; i < y.length; i++) {
        const f = solve(X.filter((_, k) => k !== i), y.filter((_, k) => k !== i), lambda, kind === "lasso");
        error += (f(X[i]) - y[i]) ** 2;
      }
      if (error < score) { score = error; best = lambda; }
    }
  const f = solve(X, y, best, kind === "lasso");
  return asks.map((q) => f(basis(q, degree)));
}
