// The transformer of model/train.py, in plain JavaScript. tests/science.test.mjs checks it against PyTorch.
/** @typedef {{stages: Float32Array[], att: Float32Array[], probs: Float32Array}} Pass */

function half(b) { // 16-bit float to number
  const s = b & 0x8000 ? -1 : 1, e = (b >> 10) & 31, f = b & 1023;
  return e === 0 ? s * f * 2 ** -24 : e === 31 ? (f ? NaN : s * Infinity) : s * (1 + f / 1024) * 2 ** (e - 15);
}

export function load(m) {
  const raw = Uint8Array.from(atob(m.weights), c => c.charCodeAt(0)), view = new DataView(raw.buffer);
  const w = {};
  let o = 0;
  for (const [name, shape] of m.shapes) {
    const n = shape.reduce((a, b) => a * b, 1), t = new Float32Array(n);
    for (let i = 0; i < n; i++, o += 2) t[i] = half(view.getUint16(o, true));
    w[name] = t;
  }
  return { ...m, w };
}

export const linear = (x, W, b, rows, din, dout) => {
  const y = new Float32Array(rows * dout);
  for (let r = 0; r < rows; r++) for (let o = 0; o < dout; o++) {
    let s = b ? b[o] : 0;
    for (let i = 0, p = o * din, q = r * din; i < din; i++) s += W[p + i] * x[q + i];
    y[r * dout + o] = s;
  }
  return y;
};
const norm = (x, g, b, rows, d) => {
  const y = new Float32Array(x.length);
  for (let r = 0; r < rows; r++) {
    let m = 0, v = 0;
    for (let i = 0; i < d; i++) m += x[r * d + i];
    m /= d;
    for (let i = 0; i < d; i++) v += (x[r * d + i] - m) ** 2;
    const s = Math.sqrt(v / d + 1e-5);
    for (let i = 0; i < d; i++) y[r * d + i] = (x[r * d + i] - m) / s * g[i] + b[i];
  }
  return y;
};
export function softmax(a) {
  const n = a.length, y = new Float32Array(n);
  let max = -Infinity, s = 0;
  for (let i = 0; i < n; i++) if (a[i] > max) max = a[i];
  for (let i = 0; i < n; i++) s += y[i] = Math.exp(a[i] - max);
  for (let i = 0; i < n; i++) y[i] /= s;
  return y;
}

/**
 * One forward pass. `bias` (one number per position) is added to every attention score before the
 * softmax: that is the intervention in the lab. `tau` divides the scores.
 * @returns {Pass}
 */
export function forward(net, ids, bias = null, tau = 1) {
  const { D, w } = net, T = ids.length;
  let x = new Float32Array(T * D);
  for (let t = 0; t < T; t++) for (let d = 0; d < D; d++) x[t * D + d] = w["tok.weight"][ids[t] * D + d] + w["pos.weight"][t * D + d];
  const pass = readBlocks(net, x, bias, tau);
  const logits = linear(pass.last, w["tok.weight"], null, 1, D, net.vocab.length);
  return { ...pass, logits, probs: softmax(logits) };
}

/** Shared pre-norm causal blocks. The Lab and Elfy have different inputs and output heads. */
export function readBlocks(net, x, bias = null, tau = 1) {
  const { L, H, D, w } = net, T = x.length / D, K = D / H;
  const stages = [x], att = [];
  for (let l = 0; l < L; l++) {
    const g = n => w[`blocks.${l}.${n}`];
    const qkv = linear(norm(x, g("n1.weight"), g("n1.bias"), T, D), g("qkv.weight"), g("qkv.bias"), T, D, 3 * D);
    const mix = new Float32Array(T * D), A = new Float32Array(H * T * T);
    for (let h = 0; h < H; h++) for (let i = 0; i < T; i++) {
      const row = new Float32Array(i + 1);
      for (let j = 0; j <= i; j++) {
        let s = 0;
        for (let k = 0; k < K; k++) s += qkv[i * 3 * D + h * K + k] * qkv[j * 3 * D + D + h * K + k];
        row[j] = (s / Math.sqrt(K) + (bias ? bias[j] : 0)) / tau;
      }
      const p = softmax(row);
      for (let j = 0; j <= i; j++) {
        A[(h * T + i) * T + j] = p[j];
        for (let k = 0; k < K; k++) mix[i * D + h * K + k] += p[j] * qkv[j * 3 * D + 2 * D + h * K + k];
      }
    }
    const a = linear(mix, g("out.weight"), g("out.bias"), T, D, D), y = x.map((v, i) => v + a[i]);
    const u = linear(norm(y, g("n2.weight"), g("n2.bias"), T, D), g("up.weight"), g("up.bias"), T, D, 2 * D).map(v => Math.max(0, v));
    const f = linear(u, g("down.weight"), g("down.bias"), T, 2 * D, D);
    x = y.map((v, i) => v + f[i]);
    stages.push(x); att.push(A);
  }
  const last = norm(x.slice(-D), w["norm.weight"], w["norm.bias"], 1, D);
  return { stages, att, last };
}
