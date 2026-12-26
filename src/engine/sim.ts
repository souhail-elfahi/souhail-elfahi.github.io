// Lays out the machine: 2,052 blocks and 448 threads, in four arrangements. Sizes, colours and links come from
// the network's activations, filter responses, noised points or regression residuals. Nothing here is decorative.
import type { Lab } from "../lab/state.ts";
import { biasFor, CONTEXT, encode, run, top } from "../model/attention.ts";
import { features, lightUp } from "../model/convolution.ts";
import { noised, POINTS, start, weightsOf } from "../model/diffusion.ts";
import { fit } from "../model/regression.ts";
import { cells as sources, fields, image, mask, net } from "../model/runtime.ts";
import type { Seen } from "../model/train.types.ts";
import { attention } from "../model/rules.js";
import type { Mode, Next } from "./scene.ts";

export const N = 2052, C = 9, E = 448, W = 12, PATH = 10;
/** Per block: x y z, sx sy sz, yaw, value -1..1, intervention 0..1. */
export const blocks = new Float32Array(N * C);
/** Per thread: start, middle, end, weight, 1 on the main path, intervention 0..1. */
export const threads = new Float32Array(E * W);
export type Label = { text: string; x: number; y: number; z: number; kind: "word" | "chosen" | "next" | "axis" };
export let labels: Label[] = [];
const D = net.D, H = net.H, STAGES = net.L + 1;
const sq = (v: number) => v * v;

const block = (i: number, x: number, y: number, z: number, sx: number, sy: number, sz: number, yaw: number, v: number, mark = 0) => {
  const o = i * C;
  blocks[o] = x; blocks[o + 1] = y; blocks[o + 2] = z; blocks[o + 3] = sx; blocks[o + 4] = sy; blocks[o + 5] = sz; blocks[o + 6] = yaw; blocks[o + 7] = v; blocks[o + 8] = mark;
};
const thread = (i: number, a: number[], m: number[], b: number[], w: number, main = 0, mark = 0) => {
  if (i >= E) return;
  const o = i * W;
  for (let k = 0; k < 3; k++) { threads[o + k] = a[k]; threads[o + 3 + k] = m[k]; threads[o + 6 + k] = b[k]; }
  threads[o + 9] = w; threads[o + 10] = main; threads[o + 11] = mark;
};

/* ---- The home page writes: the model reads its own output, one word at a time ---- */
const fixed = encode(net, CONTEXT);
let writing = [...fixed];
let continuation = 0;
export function write(): Next {
  // Replay a short greedy continuation of the Lab's Ridge prompt. Unbounded
  // sampling can wander into older, unpublished material in the training text.
  if (continuation === net.CTX) { writing = [...fixed]; continuation = 0; }
  else {
    const p = run(net, writing, 0, 0).probs;
    writing = [...writing.slice(1), p.indexOf(Math.max(...p))];
    continuation++;
  }
  return next();
}
export function next(): Next { const [n] = top(net, run(net, writing, 0, 0).probs, 1); return { words: writing.map(i => net.vocab[i]), word: n.label, p: n.value }; }

const field = Float32Array.from(image.lasso); // eases from one dataset to the next, for the picture only
export function update(mode: Mode, lab: Lab, focus: number, k: number, yours: (Seen & { version: number }) | null = null) {
  threads.fill(0); blocks.fill(0); labels = [];
  const view = mode === "home" ? "transformer" : lab.view;
  if (view === "train") { if (yours) transformer(mode, lab, focus, k, yours); return; }
  if (view !== "transformer") { const to = image[lab.input]; for (let i = 0; i < 1024; i++) field[i] += (to[i] - field[i]) * k; }
  if (view === "transformer") transformer(mode, lab, focus, k); else if (view === "convolution") convolution(lab); else if (view === "diffusion") diffusion(lab); else regression(lab);
}

/* ---- Transformer: one spoke per real context position, each with 32 activations ---- */
let pass: Pick<ReturnType<typeof run>, "stages" | "att"> | null = null, ran = "", eased: Float32Array[] = [], order: number[][] = [], turn = 7.5, best: Label["text"] = "";
/** For the visitor's model, one fixed scale per level, about what it reaches once trained: so it rises as it learns. */
const GROWN = [.2, .95, 1.15, 1.25];
const STEP = 20 / 180 * Math.PI, INNER = 1.02, PITCH = .061, GAP = 1.16;
const level = (s: number) => (s - (STAGES - 1) / 2) * GAP;
function transformer(mode: Mode, lab: Lab, focus: number, k: number, yours: (Seen & { version: number }) | null = null) {
  const T = yours?.words.length ?? net.CTX;
  const short = T < net.CTX;
  const angle = (t: number) => Math.PI / 2 - (short ? (t - (T - 1) / 2) * Math.PI * .91 / Math.max(1, T - 1) : (t - turn) * STEP);
  const weights = short && yours ? attention(yours) : [];
  const max = Math.max(0, ...weights);
  const source = max ? weights.indexOf(max) : -1;
  const ids = mode === "home" ? writing : fixed, strength = mode === "home" || yours ? 0 : lab.strength, token = yours ? T - 1 : lab.token, key = yours ? `yours ${yours.version}` : `${ids}|${strength}|${token}`;
  if (key !== ran || !pass || (yours && yours !== pass)) {
    ran = key; best = "";
    if (yours) { pass = yours; best = yours.next; }
    else { const p = run(net, ids, strength, token); pass = p; if (mode === "lab") best = top(net, p.probs, 1)[0].label; }
    order = pass.att.map(A => { const o: number[] = []; for (let i = 0; i < A.length; i++) if (A[i] > .12 && Math.floor(i / T) % T !== T - 1) o.push(i); return o.sort((p, q) => A[q] - A[p]); });
  }
  if (short || !eased.length || eased[0].length !== T * D || k >= 1) eased = pass.stages.map(s => s.slice());
  else pass.stages.forEach((s, i) => { const e = eased[i]; for (let j = 0; j < s.length; j++) e[j] += (s[j] - e[j]) * k; });
  turn += ((mode === "home" ? 7.5 : 7.5 + (token - 7.5) * (.35 + .55 * focus)) - turn) * k * .6;
  const bias = biasFor(strength, token), pushed = (j: number) => short ? Number(j === source) : mode === "home" || yours ? 0 : bias[j] / 3;
  for (let s = 0; s < STAGES; s++) {
    const x = eased[s];
    let rms = 0;
    for (const v of x) rms += v * v;
    rms = yours ? GROWN[s] : Math.sqrt(rms / x.length);
    for (let t = 0; t < T; t++) {
      const a = angle(t), c = Math.cos(a), n = Math.sin(a);
      for (let d = 0; d < D; d++) {
        const v = Math.tanh(x[t * D + d] / rms * .7), r = INNER + d * PITCH, h = .026 + v * v * .27;
        block(s * net.CTX * D + t * D + d, c * r, level(s) + h / 2, n * r, PITCH * .8, h, .05 + r * (short ? .15 : .1), -a, v, pushed(t));
      }
    }
  }
  // What the last position reads, layer by layer and head by head, plus the strongest of the other links.
  const spot = (s: number, t: number, h: number) => { const a = angle(t) + (h - 1.5) * .045, r = INNER - .05; return [Math.cos(a) * r, level(s) + .03, Math.sin(a) * r]; };
  const link = (i: number, l: number, h: number, to: number, from: number, w: number, main = 0) => {
    const a = spot(l, from, h), b = spot(l + 1, to, h);
    thread(i, a, [(a[0] + b[0]) * .16, (a[1] + b[1]) / 2, (a[2] + b[2]) * .16], b, w, main, pushed(from) * (main ? 1 : Math.min(1, w * 3)));
  };
  let i = PATH;
  for (let l = 0; l < net.L; l++) {
    const A = pass.att[l];
    for (let h = 0; h < H; h++) for (let j = 0; j < T; j++) { const w = A[(h * T + T - 1) * T + j]; if (w > .012) link(i++, l, h, T - 1, j, Math.sqrt(w)); }
    if (!short) for (const o of order[l].slice(0, 54)) link(i++, l, Math.floor(o / (T * T)), Math.floor(o / T) % T, o % T, A[o] * .34);
  }
  let to = T - 1; // the strongest link of each layer, followed backward from the prediction
  for (let l = net.L - 1; l >= 0 && !short; l--) {
    const A = pass.att[l];
    let w = 0, from = 0, head = 0;
    for (let h = 0; h < H; h++) for (let j = 0; j <= to; j++) if (A[(h * T + to) * T + j] > w) { w = A[(h * T + to) * T + j]; from = j; head = h; }
    if (!w) break;
    link(l, l, head, to, from, 1, 1); to = from;
  }
  if (mode === "lab") {
    const out = INNER + D * PITCH + .3;
    for (let t = 0; t < T; t++) {
      const a = angle(t);
      labels.push({ text: yours ? yours.words[t] : net.vocab[ids[t]], x: Math.cos(a) * out, y: level(0), z: Math.sin(a) * out, kind: t === (short ? source : token) ? "chosen" : "word" });
    }
    const a = angle(T - 1), r = INNER + D * PITCH * .5;
    labels.push({ text: `next: ${best}`, x: Math.cos(a) * r, y: level(3) + .62, z: Math.sin(a) * r, kind: "next" });
  }
}

/* ---- Convolution: the data as an image, through three layers of fixed filters ---- */
function convolution(lab: Lab) {
  const l = { row: lab.row, col: lab.col, amount: lab.light }, lit = lightUp(field, l), f = features(lit), X = [-3.1, -1.2, .75, 2.1, 3.05];
  const glow = (r: number, c: number) => Math.min(1, l.amount) * Math.exp(-(sq(c - l.col) + sq(r - l.row)) / 14);
  const layer = (offset: number, maps: Float32Array[], size: number, x: number, cols: number, pitch: number) => {
    let max = 1e-6;
    for (const m of maps) for (const q of m) if (q > max) max = q;
    const rows = Math.ceil(maps.length / cols), span = size * pitch * 1.14, zr = (r: number) => (size / 2 - r - .5) * pitch;
    maps.forEach((m, k) => {
      const oz = (k % cols - (cols - 1) / 2) * span, oy = ((rows - 1) / 2 - Math.floor(k / cols)) * span;
      for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) {
        const q = m[r * size + c] / max, deep = .03 + q * .34, s = 32 / size;
        block(offset + k * size * size + r * size + c, x + deep / 2, oy + zr(r), oz + zr(c), deep, pitch * .84, pitch * .84, 0, k % 2 ? -q : q, glow(r * s + s / 2, c * s + s / 2));
      }
    });
    return (k: number, r: number, c: number) => [x, ((rows - 1) / 2 - Math.floor(k / cols)) * span + zr(r), (k % cols - (cols - 1) / 2) * span + zr(c)];
  };
  const s0 = layer(0, [lit], 32, X[0], 1, .092), s1 = layer(1024, f.a, 16, X[1], 2, .1), s2 = layer(1536, f.b, 8, X[2], 2, .13), s3 = layer(1792, f.c, 4, X[3], 2, .15);
  let max = 1e-6;
  for (const q of f.out) if (q > max) max = q;
  const last = (i: number) => [X[4], (31.5 - i % 64) * .05, (i < 64 ? -1 : 1) * .12];
  for (let i = 0; i < 128; i++) { const q = f.out[i] / max, p = last(i); block(1920 + i, p[0] + q * .25, p[1], p[2], .04 + q * .5, .036, .12, 0, q); }
  let e = PATH;
  const join = (a: number[], b: number[], q: number, main = 0, at = e++) => thread(at, a, a.map((v, i) => (v + b[i]) / 2 + (i === 1 ? .12 : 0)), b, q, main, main);
  const r1 = Math.min(13, Math.max(2, Math.round(l.row / 2))), c1 = Math.min(13, Math.max(2, Math.round(l.col / 2)));
  for (let k = 0; k < 2; k++) for (let r = -2; r <= 2; r++) for (let c = -2; c <= 2; c++) join(s0(0, (r1 + r) * 2, (c1 + c) * 2), s1(k, r1 + r, c1 + c), .5);
  const mx = (m: Float32Array[]) => Math.max(1e-6, ...m.map(q => Math.max(...q))), m2 = mx(f.b), m3 = mx(f.c);
  for (let k = 0; k < 4; k++) for (let i = 0; i < 64; i++) join(s1(k >> 1, (i >> 3) * 2, (i & 7) * 2), s2(k, i >> 3, i & 7), f.b[k][i] / m2 * .6);
  for (let k = 0; k < 8; k++) for (let i = 0; i < 16; i++) join(s2(k >> 1, (i >> 2) * 2, (i & 3) * 2), s3(k, i >> 2, i & 3), f.c[k][i] / m3 * .7);
  if (l.amount) { // the lit patch, followed forward through the filter that answers most
    const r2 = Math.round(r1 / 2), c2 = Math.round(c1 / 2), r3 = Math.min(3, r2 >> 1), c3 = Math.min(3, c2 >> 1);
    let k3 = 0;
    for (let k = 1; k < 8; k++) if (f.c[k][r3 * 4 + c3] > f.c[k3][r3 * 4 + c3]) k3 = k;
    join(s0(0, r1 * 2, c1 * 2), s1(k3 >> 2, r1, c1), 1, 1, 0); join(s1(k3 >> 2, r1, c1), s2(k3 >> 1, r2, c2), 1, 1, 1);
    join(s2(k3 >> 1, r2, c2), s3(k3, r3, c3), 1, 1, 2); join(s3(k3, r3, c3), last(k3 * 16 + r3 * 4 + c3), 1, 1, 3);
  }
  ["input, 32 × 32", "2 edge maps", "4 maps", "8 maps", "128 outputs"].forEach((text, i) => labels.push({ text, x: X[i], y: i < 4 ? -2.05 : 1.95, z: 0, kind: "axis" })); // the last one goes on top, clear of "8 maps"
}

/* ---- Diffusion: 256 points drawn from the data, at eight noise levels ---- */
let drawn = "", x0: Float32Array = new Float32Array(POINTS * 2);
function diffusion(lab: Lab) {
  if (drawn !== lab.input) { x0 = start(weightsOf(image[lab.input], mask[lab.input])); drawn = lab.input; }
  const S = 8, len = 6.2, size = 1.4, sel = lab.noise * (S - 1), at = Array.from({ length: S }, (_, s) => noised(x0, s / (S - 1)));
  const place = (s: number, i: number) => [len * (s / (S - 1) - .5), -at[s][i * 2 + 1] * size, -at[s][i * 2] * size];
  for (let s = 0; s < S; s++) { const near = Math.exp(-sq(s - sel) / .5); for (let i = 0; i < POINTS; i++) { const p = place(s, i), q = .05 * (1 + near * .5); block(s * POINTS + i, p[0], p[1], p[2], q, q, q, 0, (i & 1 ? 1 : -1) * (.3 + near * .7), near * .8); } }
  let e = PATH;
  for (let i = 0; i < POINTS; i += 4) for (let s = 0; s < S - 1 && e < E; s++) { const a = place(s, i), b = place(s + 1, i); thread(e++, a, a.map((v, j) => (v + b[j]) / 2), b, .3 + .4 * Math.exp(-sq(s + .5 - sel) / 2)); }
  labels.push({ text: "data", x: -len / 2, y: -2.35, z: 0, kind: "axis" }, { text: "pure noise", x: len / 2, y: -2.35, z: 0, kind: "axis" }, { text: `t = ${lab.noise.toFixed(2)}`, x: len * (lab.noise - .5), y: 2.3, z: 0, kind: "chosen" });
}

/* ---- Regression: source cells, the plane fitted through the valid ones, and one artificial observation ---- */
function regression(lab: Lab) {
  const f = fields[lab.input], c = sources[lab.input], lo = f.min, hi = f.max, hx = lab.x / 50 - 1, hy = lo + lab.y / 100 * (hi - lo), r = fit(c, { x1: hx, x2: 0, y: hy, weight: lab.weight });
  const side = 4.6, tall = 2.5, Y = (v: number) => ((v - lo) / (hi - lo) - .5) * tall, n = c.y.length, size = n > 500 ? .06 : .13, at = (a: number, b: number) => r.ok ? r.at(a, b) : lo;
  const clamp = (v: number) => Math.max(-tall * 1.1, Math.min(tall * 1.1, v)), res: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const x = c.x1[i] * side / 2, z = -c.x2[i] * side / 2;
    if (!c.valid[i]) { block(i, x, -tall / 2 - .3, z, size * .7, .008, size * .7, 0, -.12); continue; } // excluded: a mark on the ground, no observation
    const d = c.y[i] - at(c.x1[i], c.x2[i]); res.push([i, d]);
    block(i, x, Y(c.y[i]), z, size, size, size, 0, Math.max(-1, Math.min(1, .35 * Math.sign(d) + d / (hi - lo) * 2)));
  }
  for (let i = 0; i < 1024; i++) { const a = ((i & 31) + .5) / 16 - 1, b = ((i >> 5) + .5) / 16 - 1; block(1024 + i, a * side / 2, clamp(Y(at(a, b))), -b * side / 2, side / 32 * .86, .014, side / 32 * .86, 0, .13); }
  const stride = Math.max(1, Math.ceil(res.length / (E - PATH)));
  res.sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).forEach(([i, d], j) => { if (j % stride) return; const x = c.x1[i] * side / 2, z = -c.x2[i] * side / 2, y0 = Y(c.y[i]), y1 = clamp(Y(at(c.x1[i], c.x2[i]))); thread(PATH + j / stride, [x, y0, z], [x, (y0 + y1) / 2, z], [x, y1, z], .25 + Math.min(.6, Math.abs(d) / (hi - lo) * 1.6)); });
  if (lab.weight) { const x = hx * side / 2, y = Y(hy), q = .14 + lab.weight / 300 * .22, y1 = clamp(Y(at(hx, 0))); block(2048, x, y, 0, q, q, q, .78, 1, 1); thread(0, [x, y, 0], [x, (y + y1) / 2, 0], [x, y1, 0], 1, 1, 1); labels.push({ text: "artificial point", x, y: y + .4, z: 0, kind: "chosen" }); }
  const g = -tall / 2 - .5, s = side / 2, n2 = (v: number) => String(+v.toPrecision(3));
  labels.push({ text: n2(f.x.at[0]), x: -s, y: g, z: s + .35, kind: "axis" }, { text: f.x.name, x: 0, y: g, z: s + .55, kind: "axis" }, { text: n2(f.x.at.at(-1)!), x: s, y: g, z: s + .35, kind: "axis" },
    { text: n2(f.y.at[0]), x: s + .4, y: g, z: s - .3, kind: "axis" }, { text: f.y.name, x: s + .6, y: g, z: 0, kind: "axis" }, { text: n2(f.y.at.at(-1)!), x: s + .4, y: g, z: -s, kind: "axis" });
}
