// The machine. 2,048 cells and 448 threads, laid out four ways. Everything drawn is computed here
// from real values: network activations, filter responses, noised samples, regression residuals.
import { bySlug, modeById, type Arch, type Mode, type Slug } from "../content";
import fieldsJson from "../data/fields.json";
import modelJson from "../data/model.json";
import { forward, load, softmax } from "./net.js";

export const N = 2048, E = 448, G = 32, PATH = 10;
export const net = load(modelJson);
const T = net.CTX, D = net.D, H = net.H, STAGES = net.L + 1;
type Field = { min: number; max: number; v: number[] };
const fields = fieldsJson as Record<string, Field>;
const fieldNames = ["lasso", "stagehunt", "pricing", "paygap", "model"] as const;
const short: Record<string, string> = { lasso: "001 LASSO", stagehunt: "002 StageHunt", pricing: "003 pricing", paygap: "004 pay gap", model: "005 this model" };
const unit = Object.fromEntries(fieldNames.map(f => [f, Float32Array.from(fields[f].v, v => v / 255)]));

// Fixed random numbers, so the same state always draws the same picture.
let seed = 7;
const rand = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const gauss = () => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());
export const noise = Float32Array.from({ length: N * 3 }, gauss);
const eps = Float32Array.from({ length: 512 }, gauss), pick = Float32Array.from({ length: 256 }, (_, i) => (i + rand()) / 256);

export type Readout = {
  metrics: [string, string][]; bars: { label: string; value: number; text: string }[]; barTitle: string;
  words: { text: string; weight: number }[] | null; coords: string;
};
/** Per cell: x y z, sx sy sz, yaw, value in -1..1. Per thread: a, mid, b, weight, 1 if on the main path. */
export const cells = new Float32Array(N * 8);
export const threads = new Float32Array(E * 11);
export let readout: Readout = { metrics: [], bars: [], barTitle: "", words: null, coords: "" };

/** How each mode wires the machine. */
export const wiring: Record<Mode, { gap: number; radius: number; twist: number; fat: number; keep: number; lift: number }> = {
  theory: { gap: 1.12, radius: 1, twist: 0, fat: 1, keep: 1, lift: 1 },
  deep: { gap: .8, radius: 1.18, twist: .35, fat: 1.35, keep: 1, lift: 1.5 },
  experimental: { gap: 1.35, radius: 1.06, twist: 1.15, fat: 1.9, keep: 1, lift: 2.1 },
  academic: { gap: 1.62, radius: .84, twist: 0, fat: .55, keep: .45, lift: .7 },
};

const field = Float32Array.from(unit.model); // eases toward the injected experiment
let ids: number[] = [], prompt = "", spin = 0;
const wordId = (w: string) => net.vocab.indexOf(w);

export function setPrompt(slug: Slug) {
  if (prompt === bySlug[slug].prompt) return;
  prompt = bySlug[slug].prompt;
  ids = prompt.split(" ").slice(-T).map(wordId);
  if (ids.length !== T || ids.includes(-1)) throw new Error(`Prompt of ${slug} does not fit the model`);
}
/** Writes the next word: the model reads its own output, the way a language model does. */
export function step(random = Math.random()) {
  if (!lastProbs) return;
  let u = random, i = 0;
  while (i < lastProbs.length - 1 && (u -= lastProbs[i]) > 0) i++;
  ids = [...ids.slice(1), i];
}
let lastProbs: Float32Array | null = null;
// The network runs every third frame; its activations ease in between.
let pass: ReturnType<typeof forward> | null = null, eased: Float32Array[] = [], tickN = 0, ran = "", order: number[][] = [], top: [number, number][] = [];

const cell = (i: number, x: number, y: number, z: number, sx: number, sy: number, sz: number, yaw: number, v: number) => {
  const o = i * 8;
  cells[o] = x; cells[o + 1] = y; cells[o + 2] = z; cells[o + 3] = sx; cells[o + 4] = sy; cells[o + 5] = sz; cells[o + 6] = yaw; cells[o + 7] = v;
};
const thread = (i: number, a: number[], m: number[], b: number[], w: number, main = 0) => {
  const o = i * 11;
  for (let k = 0; k < 3; k++) { threads[o + k] = a[k]; threads[o + 3 + k] = m[k]; threads[o + 6 + k] = b[k]; }
  threads[o + 9] = w; threads[o + 10] = main;
};
const sq = (v: number) => v * v;
const pct = (v: number) => v < .0005 ? "0%" : v > .995 ? "100%" : `${(v * 100).toFixed(1)}%`;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export function update(arch: Arch, mode: Mode, slug: Slug, cx: number, cy: number, dt: number, still: boolean) {
  const target = unit[bySlug[slug].field], k = still ? 1 : 1 - Math.exp(-dt * 5);
  for (let i = 0; i < field.length; i++) field[i] += (target[i] - field[i]) * k;
  if (!ids.length) setPrompt(slug);
  threads.fill(0);
  ({ transformer, vision, diffusion, econometrics })[arch](mode, slug, cx, cy, k);
  readout.coords = `x ${cx >= 0 ? "+" : "−"}${Math.abs(cx).toFixed(3)}  y ${cy >= 0 ? "+" : "−"}${Math.abs(cy).toFixed(3)}`;
}

/* ---- Transformer: four discs of 16 words by 32 activations, attention woven through the hollow core ---- */
function transformer(mode: Mode, _slug: Slug, cx: number, cy: number, k: number) {
  const w = wiring[mode], tau = modeById[mode].tau;
  const at = (cx * .5 + .5) * (T - 1), force = 1.5 + cy * 1.5; // 0 at the bottom of the screen, 3 at the top
  const bias = Float32Array.from({ length: T }, (_, j) => force * Math.exp(-sq(j - at) / 3));
  const key = `${mode} ${ids}`;
  if (!pass || key !== ran || k === 1 || tickN++ % 3 === 0) {
    pass = forward(net, ids, bias, tau); ran = key;
    order = pass.att.map(A => { const o: number[] = []; for (let i = 0; i < A.length; i++) if (A[i] > .03) o.push(i); return o.sort((p, q) => A[q] - A[p]); });
    top = [];
    pass.probs.forEach((p, i) => { if (top.length < 5 || p > top[4][0]) { top.push([p, i]); top.sort((a, b) => b[0] - a[0]); top.length = Math.min(5, top.length); } });
  }
  if (!eased.length || k === 1) eased = pass.stages.map(s => s.slice());
  else pass.stages.forEach((s, i) => { const e = eased[i]; for (let j = 0; j < s.length; j++) e[j] += (s[j] - e[j]) * .28; });
  lastProbs = pass.probs;
  // Discs turn until the word under the cursor faces the viewer.
  spin += wrap(Math.PI / 2 - at / T * Math.PI * 2 - spin) * Math.min(1, k * .7);
  const angle = (s: number, t: number) => spin * (s % 2 && mode === "experimental" ? -1 : 1) + t / T * Math.PI * 2 + s * w.twist * .35;
  const inner = 1.12 * w.radius, stepR = .058 * w.radius;
  const Y = (s: number) => (s - (STAGES - 1) / 2) * w.gap;
  for (let s = 0; s < STAGES; s++) {
    const x = eased[s];
    let rms = 0;
    for (const v of x) rms += v * v;
    rms = Math.sqrt(rms / x.length);
    for (let t = 0; t < T; t++) {
      const a = angle(s, t), c = Math.cos(a), n = Math.sin(a), near = Math.exp(-sq(t - at) / 2.5);
      for (let d = 0; d < D; d++) {
        const v = Math.tanh(x[t * D + d] / rms * .7), r = inner + d * stepR, m = Math.abs(v);
        const h = .022 + m * m * .2 * w.lift * (.7 + near * 1.1);
        cell(s * 512 + t * D + d, c * r, Y(s) + h / 2 + near * sq(d / D) * .55 * (.4 + force / 3), n * r, stepR * .74, h, .04 * w.fat + r * .085, -a, v);
      }
    }
  }
  // Threads: strongest attention links of each layer, heads kept apart.
  const per = Math.floor((E - PATH) / net.L);
  let used = PATH;
  const spot = (s: number, t: number, h: number): [number, number, number] => {
    const a = angle(s, t) + (h - 1.5) * .05, r = inner - .04;
    return [Math.cos(a) * r, Y(s) + .04, Math.sin(a) * r];
  };
  const link = (i: number, l: number, h: number, to: number, from: number, weight: number, main = 0) => {
    const a = spot(l, from, h), b = spot(l + 1, to, h);
    thread(i, a, [(a[0] + b[0]) * .12, (a[1] + b[1]) / 2, (a[2] + b[2]) * .12], b, weight, main);
  };
  for (let l = 0; l < net.L; l++) {
    const A = pass.att[l];
    for (const i of order[l].slice(0, Math.floor(per * w.keep))) link(used++, l, Math.floor(i / (T * T)), Math.floor(i / T) % T, i % T, A[i]);
  }
  // Main path: from the word being predicted, back through the strongest link of each layer.
  let to = T - 1, entropy = 0;
  const seen = new Float32Array(T);
  for (let l = net.L - 1; l >= 0; l--) {
    const A = pass.att[l];
    let best = 0, from = 0, head = 0;
    for (let h = 0; h < H; h++) for (let j = 0; j <= to; j++) if (A[(h * T + to) * T + j] > best) { best = A[(h * T + to) * T + j]; from = j; head = h; }
    link(l * 2, l, head, to, from, 1, 1);
    to = from;
    for (let h = 0; h < H; h++) for (let j = 0; j < T; j++) {
      const p = A[(h * T + T - 1) * T + j];
      seen[j] += p / (H * net.L);
      if (p > 0) entropy -= p * Math.log2(p) / (H * net.L);
    }
  }
  readout = {
    ...readout, barTitle: "Next word",
    bars: top.map(([p, i]) => ({ label: net.vocab[i], value: p, text: pct(p) })),
    words: ids.map((i, j) => ({ text: net.vocab[i], weight: seen[j] })),
    metrics: [["parameters", net.params.toLocaleString("en-US")], ["temperature τ", tau.toFixed(1)], ["attention entropy", `${entropy.toFixed(2)} bits`], ["cursor bias", `+${force.toFixed(2)}`]],
  };
}

/* ---- Vision: the data as an image, through three layers of fixed filters ---- */
const sobel = [[-1, 0, 1, -2, 0, 2, -1, 0, 1], [-1, -2, -1, 0, 0, 0, 1, 2, 1]];
const blurEdge = [[1, 2, 1, 2, 4, 2, 1, 2, 1].map(v => v / 16), [0, -1, 0, -1, 4, -1, 0, -1, 0]];
function conv(src: Float32Array, size: number, kern: number[]) {
  const half = size / 2, y = new Float32Array(half * half);
  for (let r = 0; r < half; r++) for (let c = 0; c < half; c++) {
    let s = 0;
    for (let i = 0; i < 9; i++) {
      const rr = Math.min(size - 1, Math.max(0, r * 2 + Math.floor(i / 3) - 1)), cc = Math.min(size - 1, Math.max(0, c * 2 + i % 3 - 1));
      s += src[rr * size + cc] * kern[i];
    }
    y[r * half + c] = Math.abs(s);
  }
  return y;
}
function features(img: Float32Array) {
  const a = sobel.map(q => conv(img, 32, q));
  const b = a.flatMap(m => blurEdge.map(q => conv(m, 16, q)));
  const c = b.flatMap(m => blurEdge.map(q => conv(m, 8, q)));
  const out = new Float32Array(128);
  c.forEach((m, i) => out.set(m, i * 16));
  return { a, b, c, out };
}
const prototypes = fieldNames.map(f => features(unit[f]).out);
const lit = new Float32Array(G * G);
function vision(mode: Mode, _slug: Slug, cx: number, cy: number) {
  const w = wiring[mode], u = (cx * .5 + .5) * 31, v = (cy * .5 + .5) * 31;
  for (let r = 0; r < G; r++) for (let c = 0; c < G; c++)
    lit[r * G + c] = Math.min(1.4, field[r * G + c] + .9 * Math.exp(-(sq(c - u) + sq(r - v)) / 14));
  const f = features(lit);
  const X = [-3, -1.15, .75, 2.05, 3].map(x => x * (.6 + w.gap * .38));
  const layer = (offset: number, maps: Float32Array[], size: number, x: number, cols: number, pitch: number, depth: number) => {
    let max = 1e-6;
    for (const m of maps) for (const q of m) if (q > max) max = q;
    const rows = Math.ceil(maps.length / cols), span = size * pitch * 1.12;
    maps.forEach((m, k) => {
      const oz = (k % cols - (cols - 1) / 2) * span, oy = (Math.floor(k / cols) - (rows - 1) / 2) * span;
      for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) {
        const q = m[r * size + c] / max, deep = .03 + q * depth * w.lift;
        cell(offset + k * size * size + r * size + c, x + deep / 2, oy + (r - size / 2 + .5) * pitch, oz + (c - size / 2 + .5) * pitch, deep, pitch * .84, pitch * .84, 0, k % 2 ? -q : q);
      }
    });
    return (k: number, r: number, c: number): [number, number, number] =>
      [x, (Math.floor(k / cols) - (rows - 1) / 2) * span + (r - size / 2 + .5) * pitch, (k % cols - (cols - 1) / 2) * span + (c - size / 2 + .5) * pitch];
  };
  const s0 = layer(0, [lit], 32, X[0], 1, .088 * w.radius, .3);
  const s1 = layer(1024, f.a, 16, X[1], w.twist > 0 ? 1 : 2, .1 * w.radius, .3);
  const s2 = layer(1536, f.b, 8, X[2], 2, .13 * w.radius, .28);
  const s3 = layer(1792, f.c, 4, X[3], 2, .15 * w.radius, .26);
  let max = 1e-6;
  for (const q of f.out) if (q > max) max = q;
  const last = (i: number): [number, number, number] => [X[4], (i % 64 - 31.5) * .05, (i < 64 ? -1 : 1) * .12];
  for (let i = 0; i < 128; i++) { const q = f.out[i] / max, p = last(i); cell(1920 + i, p[0] + q * .25, p[1], p[2], .04 + q * .5 * w.lift, .036, .12 * w.fat, 0, q); }
  // Receptive field of the cursor, then every link feeding the last two layers, by strength.
  let e = PATH;
  const mid = (a: number[], b: number[]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + .12, (a[2] + b[2]) / 2];
  const join = (a: number[], b: number[], q: number, main = 0, at = e++) => { if (at < E) thread(at, a, mid(a, b), b, q, main); };
  const r1 = Math.min(13, Math.max(2, Math.round(v / 2))), c1 = Math.min(13, Math.max(2, Math.round(u / 2)));
  for (let k = 0; k < 2; k++) for (let r = -2; r <= 2; r++) for (let c = -2; c <= 2; c++) join(s0(0, (r1 + r) * 2, (c1 + c) * 2), s1(k, r1 + r, c1 + c), .55);
  const mx = (m: Float32Array[]) => Math.max(1e-6, ...m.map(q => Math.max(...q)));
  const m2 = mx(f.b), m3 = mx(f.c);
  for (let k = 0; k < 4; k++) for (let i = 0; i < 64; i += w.keep < 1 ? 2 : 1) join(s1(k >> 1, (i >> 3) * 2, (i & 7) * 2), s2(k, i >> 3, i & 7), f.b[k][i] / m2 * .7);
  for (let k = 0; k < 8; k++) for (let i = 0; i < 16; i++) join(s2(k >> 1, (i >> 2) * 2, (i & 3) * 2), s3(k, i >> 2, i & 3), f.c[k][i] / m3 * .8);
  const r2 = Math.round(r1 / 2), c2 = Math.round(c1 / 2), r3 = Math.min(3, r2 >> 1), c3 = Math.min(3, c2 >> 1);
  let k3 = 0;
  for (let k = 1; k < 8; k++) if (f.c[k][r3 * 4 + c3] > f.c[k3][r3 * 4 + c3]) k3 = k;
  join(s0(0, r1 * 2, c1 * 2), s1(k3 >> 2, r1, c1), 1, 1, 0);
  join(s1(k3 >> 2, r1, c1), s2(k3 >> 1, r2, c2), 1, 1, 1);
  join(s2(k3 >> 1, r2, c2), s3(k3, r3, c3), 1, 1, 2);
  join(s3(k3, r3, c3), last(k3 * 16 + r3 * 4 + c3), 1, 1, 3);
  const dist = prototypes.map(p => { let s = 0; for (let i = 0; i < 128; i++) s += sq(p[i] - f.out[i]); return -s / (.35 * modeById[mode].tau); });
  bars("Closest experiment", softmax(dist));
  readout.words = null;
  readout.metrics = [["input", "32 × 32"], ["filters", "3 × 3, stride 2"], ["feature maps", "2, 4, 8"], ["light at", `${Math.round(u)}, ${Math.round(v)}`]];
}
const bars = (title: string, p: ArrayLike<number>) => {
  readout = { ...readout, barTitle: title, bars: fieldNames.map((f, i) => ({ label: short[f], value: p[i], text: pct(p[i]) })) };
};

/* ---- Diffusion: 256 samples of the data at eight noise levels ---- */
const SL = 8, S = 256;
const abar = (t: number) => sq(Math.cos((t + .008) / 1.008 * Math.PI / 2)); // cosine schedule
function sampler(f: Float32Array) {
  const cdf = new Float32Array(f.length);
  let s = 0;
  for (let i = 0; i < f.length; i++) { s += f[i] ** 3 + .0005; cdf[i] = s; }
  return (u: number) => { let lo = 0, hi = cdf.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (cdf[m] < u * s) lo = m + 1; else hi = m; } return lo; };
}
const coarse = fieldNames.map(f => { // 16 by 16 densities used for the posterior
  const y = new Float32Array(256);
  let s = 0;
  for (let i = 0; i < 1024; i++) { const v = unit[f][i] ** 3 + .0005; y[(i >> 6) * 16 + ((i & 31) >> 1)] += v; s += v; }
  return y.map(v => v / s);
});
function diffusion(mode: Mode, _slug: Slug, cx: number, cy: number) {
  const w = wiring[mode], draw = sampler(field), len = 5.9 * (.6 + w.gap * .35), size = 1.35 * w.radius;
  const t = .5 - cx * .5, sel = t * (SL - 1);
  const x0 = new Float32Array(S * 2);
  for (let i = 0; i < S; i++) { const c = draw(pick[i]); x0[i * 2] = ((c & 31) + .5) / 16 - 1; x0[i * 2 + 1] = ((c >> 5) + .5) / 16 - 1; }
  const place = (s: number, i: number): [number, number, number] => {
    const tt = s / (SL - 1), a = Math.sqrt(abar(tt)), b = Math.sqrt(1 - abar(tt)), pull = Math.exp(-sq(s - sel) / 1.2) * .25 * tt;
    const z = a * x0[i * 2] + b * eps[i * 2] * .8, y = a * x0[i * 2 + 1] + b * eps[i * 2 + 1] * .8;
    return [len * (.5 - tt), (y + (cy - y) * pull) * size, (z - z * pull) * size];
  };
  for (let s = 0; s < SL; s++) {
    const near = Math.exp(-sq(s - sel) / .7);
    for (let i = 0; i < S; i++) {
      const p = place(s, i), q = .045 * w.fat * (1 + near * .7);
      cell(s * S + i, p[0], p[1], p[2], q + near * .06, q, q, 0, (i & 1 ? 1 : -1) * (.22 + near * .78));
    }
  }
  let e = PATH;
  const every = w.keep < 1 ? 8 : 4;
  for (let i = 0; i < S && e + SL <= E; i += every) for (let s = 0; s < SL - 1; s++) {
    const a = place(s, i), b = place(s + 1, i);
    thread(e++, a, [(a[0] + b[0]) / 2, (a[1] * .7 + b[1] * .3), (a[2] * .7 + b[2] * .3)], b, .3 + .5 * Math.exp(-sq(s + .5 - sel) / 2));
  }
  for (let s = 0; s < SL - 1; s++) { const a = place(s, 37), b = place(s + 1, 37); thread(s, a, [(a[0] + b[0]) / 2, a[1] * .7 + b[1] * .3, a[2] * .7 + b[2] * .3], b, 1, 1); }
  // Which experiment is under this noise? Bayes' rule on 24 of the noisy samples, all five equally likely at first.
  const A = abar(t), a = Math.sqrt(A), vr = (1 - A) * .64 + .006, post = coarse.map(() => 0);
  for (let i = 0; i < 24; i++) {
    const j = i * 10, z = a * x0[j * 2] + Math.sqrt(1 - A) * eps[j * 2] * .8, y = a * x0[j * 2 + 1] + Math.sqrt(1 - A) * eps[j * 2 + 1] * .8;
    const like = new Float32Array(256);
    for (let c = 0; c < 256; c++) like[c] = Math.exp(-(sq(z - a * (((c & 15) + .5) / 8 - 1)) + sq(y - a * (((c >> 4) + .5) / 8 - 1))) / (2 * vr));
    coarse.forEach((q, f) => { let s = 1e-12; for (let c = 0; c < 256; c++) s += q[c] * like[c]; post[f] += Math.log(s); });
  }
  bars("Hidden experiment", softmax(post.map(v => v / modeById[mode].tau)));
  readout.words = null;
  readout.metrics = [["noise level t", t.toFixed(2)], ["signal kept ᾱ", A.toFixed(3)], ["signal to noise", A > .999 ? "> 999" : (A / (1 - A)).toFixed(2)], ["schedule", "cosine"]];
}

/* ---- Econometrics: 1,024 observations, one plane, and a cursor with too much leverage ---- */
function econometrics(mode: Mode, slug: Slug, cx: number, cy: number) {
  const w = wiring[mode], W = 260, side = 4.4 * w.radius, tall = 2.1 * (.6 + w.lift * .3);
  // Weighted normal equations for y = b0 + b1 x1 + b2 x2, coordinates in -1..1.
  const px = cx, pz = 0, py = cy * .75 + .5;
  let n = 0, s1 = 0, s2 = 0, s11 = 0, s22 = 0, s12 = 0, sy = 0, s1y = 0, s2y = 0;
  const add = (q: number, a: number, b: number, y: number) => { n += q; s1 += q * a; s2 += q * b; s11 += q * a * a; s22 += q * b * b; s12 += q * a * b; sy += q * y; s1y += q * a * y; s2y += q * b * y; };
  const X = (i: number) => ((i & 31) + .5) / 16 - 1, Z = (i: number) => ((i >> 5) + .5) / 16 - 1;
  for (let i = 0; i < 1024; i++) add(1, X(i), Z(i), field[i]);
  const mean = sy / n;
  add(W, px, pz, py);
  const m = [[n, s1, s2, sy], [s1, s11, s12, s1y], [s2, s12, s22, s2y]];
  for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) if (r !== c) { const q = m[r][c] / m[c][c]; for (let k = c; k < 4; k++) m[r][k] -= q * m[c][k]; }
  const [b0, b1, b2] = m.map((r, i) => r[3] / r[i]), fit = (a: number, b: number) => b0 + b1 * a + b2 * b;
  let sse = 0, sst = 0;
  const Y = (v: number) => (v - .5) * tall, res = new Float32Array(1024);
  for (let i = 0; i < 1024; i++) {
    const a = X(i), b = Z(i), y = field[i], r = y - fit(a, b);
    res[i] = r; sse += r * r; sst += sq(y - mean);
    const q = .05 * w.fat + .02;
    cell(i, a * side / 2, Y(y), b * side / 2, q, q, q, 0, Math.max(-1, Math.min(1, r * 2.4)));
    cell(1024 + i, a * side / 2, Y(fit(a, b)), b * side / 2, side / 32 * (w.keep < 1 ? .3 : .9), .018, side / 32 * (w.keep < 1 ? .3 : .9), 0, .07);
  }
  const order = Array.from(res.keys()).filter(i => (i * 7) % 3 !== 0 || w.keep === 1).sort((a, b) => Math.abs(res[b]) - Math.abs(res[a]));
  const count = Math.floor((E - PATH) * w.keep), stride = Math.max(1, Math.floor(order.length / count));
  for (let e = 0; e < count; e++) {
    const i = order[e * stride], a = X(i) * side / 2, b = Z(i) * side / 2, y0 = Y(field[i]), y1 = Y(fit(X(i), Z(i)));
    thread(PATH + e, [a, y0, b], [a, (y0 + y1) / 2, b], [a, y1, b], .25 + Math.min(.75, Math.abs(res[i]) * 1.6));
  }
  const p = [px * side / 2, Y(py), 0], q = [p[0], Y(fit(px, pz)), 0];
  thread(0, p, [p[0], (p[1] + q[1]) / 2, 0], q, 1, 1);
  for (let j = 0; j < 4; j++) { const a = j * Math.PI / 2 + .78, r = .16; thread(1 + j, p, [p[0] + Math.cos(a) * r / 2, p[1], Math.sin(a) * r / 2], [p[0] + Math.cos(a) * r, p[1], Math.sin(a) * r], 1, 1); }
  const f = fields[bySlug[slug].field], real = (v: number) => f.min + v * (f.max - f.min), axis = bySlug[slug].axes;
  const small = f.max < 2, show = (v: number) => small ? pct2(real(v)) : real(v).toFixed(1);
  readout = {
    ...readout, words: null, barTitle: `Fitted ${axis[2]}`,
    bars: [-1, -.5, 0, .5, 1].map((a, i) => ({ label: ["lowest x₁", "", "middle", "", "highest x₁"][i], value: Math.max(0, Math.min(1, fit(a, 0))), text: show(fit(a, 0)) })),
    metrics: [["observations", "1,024 + you"], ["your weight", String(W)], ["β₁, β₂", `${sign(b1)}, ${sign(b2)}`], ["R² on the data", (1 - sse / sst).toFixed(3)]],
  };
}
const pct2 = (v: number) => v.toFixed(2);
const sign = (v: number) => `${v < 0 ? "−" : "+"}${Math.abs(v).toFixed(2)}`;
export const axesOf = (slug: Slug) => bySlug[slug].axes;
