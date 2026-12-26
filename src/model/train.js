// Training the Lab transformer from nothing, in the browser. Same network as net.js, so what it learns can be
// read by forward() and drawn by the same 3D scene. The backward pass is written by hand and checked in
// tests/train.test.mjs against numbers measured by nudging each weight.

export const L = 3, H = 4, D = 32, CTX = 16, K = D / H, MAX_WORDS = 400, MAX_VOCAB = 200;
export const MAX_STEPS = 600;
export const passageDone = (step, right, loss) => step >= MAX_STEPS || (step > 0 && right === 1 && loss !== null && loss < .2);

/** Words and punctuation marks, in order, as typed. */
export const split = text => text.match(/[\p{L}\p{M}\p{N}']+|[^\s\p{L}\p{M}\p{N}']/gu) ?? [];
export function prepare(text) {
  const words = split(text).slice(0, MAX_WORDS), vocab = [], seen = new Map(), ids = [];
  for (const w of words) {
    if (!seen.has(w)) { if (vocab.length === MAX_VOCAB) break; seen.set(w, vocab.push(w) - 1); }
    ids.push(seen.get(w));
  }
  return { vocab, ids };
}

/** A small seeded generator, so a run can be repeated exactly. */
export function random(seed = 1) {
  let a = seed >>> 0;
  return () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

export function create(vocab, seed = 1) {
  const r = random(seed), w = {}, V = vocab.length;
  const noise = (n, s) => Float32Array.from({ length: n }, () => s * Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(2 * Math.PI * r()));
  w["tok.weight"] = noise(V * D, .05); w["pos.weight"] = noise(CTX * D, .05);
  for (let l = 0; l < L; l++) {
    const set = (n, v) => { w[`blocks.${l}.${n}`] = v; };
    for (const n of ["n1", "n2"]) { set(`${n}.weight`, new Float32Array(D).fill(1)); set(`${n}.bias`, new Float32Array(D)); }
    for (const [n, out, into] of [["qkv", 3 * D, D], ["out", D, D], ["up", 2 * D, D], ["down", D, 2 * D]]) { set(`${n}.weight`, noise(out * into, .6 / Math.sqrt(into))); set(`${n}.bias`, new Float32Array(out)); }
  }
  w["norm.weight"] = new Float32Array(D).fill(1); w["norm.bias"] = new Float32Array(D);
  return { L, H, D, CTX, vocab, w, params: Object.values(w).reduce((s, t) => s + t.length, 0) };
}

const linear = (x, W, b, din, dout) => {
  const rows = x.length / din, y = new Float32Array(rows * dout);
  for (let r = 0; r < rows; r++) for (let o = 0; o < dout; o++) {
    let s = b[o];
    for (let i = 0, p = o * din, q = r * din; i < din; i++) s += W[p + i] * x[q + i];
    y[r * dout + o] = s;
  }
  return y;
};
const linearBack = (dy, x, W, gW, gb, din, dout) => {
  const rows = x.length / din, dx = new Float32Array(rows * din);
  for (let r = 0; r < rows; r++) for (let o = 0; o < dout; o++) {
    const d = dy[r * dout + o];
    if (d === 0) continue;
    gb[o] += d;
    for (let i = 0, p = o * din, q = r * din; i < din; i++) { gW[p + i] += d * x[q + i]; dx[q + i] += d * W[p + i]; }
  }
  return dx;
};
const norm = (x, g, b) => {
  const y = new Float32Array(x.length), hat = new Float32Array(x.length), scale = new Float32Array(x.length / D);
  for (let r = 0; r < scale.length; r++) {
    let m = 0, v = 0;
    for (let i = 0; i < D; i++) m += x[r * D + i];
    m /= D;
    for (let i = 0; i < D; i++) v += (x[r * D + i] - m) ** 2;
    const s = scale[r] = Math.sqrt(v / D + 1e-5);
    for (let i = 0; i < D; i++) { const h = hat[r * D + i] = (x[r * D + i] - m) / s; y[r * D + i] = h * g[i] + b[i]; }
  }
  return { y, hat, scale };
};
const normBack = (dy, { hat, scale }, g, gg, gb) => {
  const dx = new Float32Array(dy.length), dh = new Float32Array(D);
  for (let r = 0; r < scale.length; r++) {
    let m = 0, c = 0;
    for (let i = 0; i < D; i++) { const d = dy[r * D + i]; gg[i] += d * hat[r * D + i]; gb[i] += d; dh[i] = d * g[i]; m += dh[i]; c += dh[i] * hat[r * D + i]; }
    for (let i = 0; i < D; i++) dx[r * D + i] = (dh[i] - m / D - hat[r * D + i] * c / D) / scale[r];
  }
  return dx;
};

/** The network up to its last vectors. `off` holds switched-off heads as "layer.head". Keeps what backward needs. */
function body(net, ids, off) {
  const w = net.w, T = ids.length;
  let x = new Float32Array(T * D);
  for (let t = 0; t < T; t++) for (let d = 0; d < D; d++) x[t * D + d] = w["tok.weight"][ids[t] * D + d] + w["pos.weight"][t * D + d];
  const stages = [x], att = [], kept = [];
  for (let l = 0; l < L; l++) {
    const g = n => w[`blocks.${l}.${n}`], n1 = norm(x, g("n1.weight"), g("n1.bias"));
    const qkv = linear(n1.y, g("qkv.weight"), g("qkv.bias"), D, 3 * D), mix = new Float32Array(T * D), A = new Float32Array(H * T * T);
    for (let h = 0; h < H; h++) {
      if (off?.has(`${l}.${h}`)) continue;
      for (let i = 0; i < T; i++) {
        const q = i * 3 * D + h * K, p = new Float32Array(i + 1);
        let max = -Infinity, sum = 0;
        for (let j = 0; j <= i; j++) { let s = 0; for (let k = 0; k < K; k++) s += qkv[q + k] * qkv[j * 3 * D + D + h * K + k]; p[j] = s / Math.sqrt(K); if (p[j] > max) max = p[j]; }
        for (let j = 0; j <= i; j++) sum += p[j] = Math.exp(p[j] - max);
        for (let j = 0; j <= i; j++) { const a = p[j] / sum; A[(h * T + i) * T + j] = a; for (let k = 0; k < K; k++) mix[i * D + h * K + k] += a * qkv[j * 3 * D + 2 * D + h * K + k]; }
      }
    }
    const a = linear(mix, g("out.weight"), g("out.bias"), D, D), y = x.map((v, i) => v + a[i]);
    const n2 = norm(y, g("n2.weight"), g("n2.bias")), raw = linear(n2.y, g("up.weight"), g("up.bias"), D, 2 * D), u = raw.map(v => v > 0 ? v : 0);
    const f = linear(u, g("down.weight"), g("down.bias"), 2 * D, D);
    x = y.map((v, i) => v + f[i]);
    stages.push(x); att.push(A); kept.push({ n1, qkv, mix, A, n2, raw, u });
  }
  return { x, stages, att, kept, last: norm(x, w["norm.weight"], w["norm.bias"]) };
}

/** Probabilities of the next word at one position (the logits share the word vectors, as in net.js). */
function predict(net, z, row) {
  const tok = net.w["tok.weight"], V = net.vocab.length, p = new Float32Array(V);
  let max = -Infinity, sum = 0;
  for (let v = 0; v < V; v++) { let s = 0; for (let d = 0; d < D; d++) s += tok[v * D + d] * z[row * D + d]; p[v] = s; if (s > max) max = s; }
  for (let v = 0; v < V; v++) sum += p[v] = Math.exp(p[v] - max);
  for (let v = 0; v < V; v++) p[v] /= sum;
  return p;
}

/** What the 3D scene draws: activations, attention and the next word's probabilities. */
export function look(net, ids, off) {
  const b = body(net, ids, off);
  return { stages: b.stages, att: b.att, probs: predict(net, b.last.y, ids.length - 1) };
}

export const zeros = net => Object.fromEntries(Object.entries(net.w).map(([n, t]) => [n, new Float32Array(t.length)]));

/** Adds this window's gradient to `grad` and returns its loss: how surprised the model is by each next word. */
export function backward(net, ids, targets, grad, share = 1, off) {
  const w = net.w, T = ids.length, V = net.vocab.length, b = body(net, ids, off), dz = new Float32Array(T * D);
  let loss = 0;
  for (let t = 0; t < T; t++) {
    const p = predict(net, b.last.y, t);
    loss -= Math.log(p[targets[t]] || 1e-12) / T;
    for (let v = 0; v < V; v++) {
      const d = (p[v] - (v === targets[t] ? 1 : 0)) * share / T;
      for (let k = 0; k < D; k++) { dz[t * D + k] += d * w["tok.weight"][v * D + k]; grad["tok.weight"][v * D + k] += d * b.last.y[t * D + k]; }
    }
  }
  let dx = normBack(dz, b.last, w["norm.weight"], grad["norm.weight"], grad["norm.bias"]);
  for (let l = L - 1; l >= 0; l--) {
    const c = b.kept[l], name = n => `blocks.${l}.${n}`, g = n => w[name(n)], G = n => grad[name(n)];
    const du = linearBack(dx, c.u, g("down.weight"), G("down.weight"), G("down.bias"), 2 * D, D).map((v, i) => c.raw[i] > 0 ? v : 0);
    const dn2 = linearBack(du, c.n2.y, g("up.weight"), G("up.weight"), G("up.bias"), D, 2 * D);
    const back = normBack(dn2, c.n2, g("n2.weight"), G("n2.weight"), G("n2.bias")), dy = dx.map((v, i) => v + back[i]);
    const dmix = linearBack(dy, c.mix, g("out.weight"), G("out.weight"), G("out.bias"), D, D), dqkv = new Float32Array(T * 3 * D), dp = new Float32Array(T);
    for (let h = 0; h < H; h++) for (let i = 0; i < T; i++) {
      const q = i * 3 * D + h * K;
      let mean = 0;
      for (let j = 0; j <= i; j++) {
        const a = c.A[(h * T + i) * T + j];
        let s = 0;
        for (let k = 0; k < K; k++) { const d = dmix[i * D + h * K + k]; s += d * c.qkv[j * 3 * D + 2 * D + h * K + k]; dqkv[j * 3 * D + 2 * D + h * K + k] += a * d; }
        dp[j] = s; mean += a * s;
      }
      for (let j = 0; j <= i; j++) {
        const ds = c.A[(h * T + i) * T + j] * (dp[j] - mean) / Math.sqrt(K), key = j * 3 * D + D + h * K;
        for (let k = 0; k < K; k++) { dqkv[q + k] += ds * c.qkv[key + k]; dqkv[key + k] += ds * c.qkv[q + k]; }
      }
    }
    const dn1 = linearBack(dqkv, c.n1.y, g("qkv.weight"), G("qkv.weight"), G("qkv.bias"), D, 3 * D);
    const attn = normBack(dn1, c.n1, g("n1.weight"), G("n1.weight"), G("n1.bias"));
    dx = dy.map((v, i) => v + attn[i]);
  }
  for (let t = 0; t < T; t++) for (let k = 0; k < D; k++) { grad["tok.weight"][ids[t] * D + k] += dx[t * D + k]; grad["pos.weight"][t * D + k] += dx[t * D + k]; }
  return loss;
}

/** The text read as a loop, so any length fills the 16-word window. `end` is the window's last word. */
export const around = (ids, end, n = CTX) => Array.from({ length: n }, (_, i) => ids[(((end - n + 1 + i) % ids.length) + ids.length) % ids.length]);

/** Both experiments use the same Adam update and ten-step warm-up. Moments belong to one run. */
export function adam(net, rate) {
  const m = zeros(net), v = zeros(net);
  return (grad, step) => {
    const lr = rate * Math.min(1, step / 10), c1 = 1 - .9 ** step, c2 = 1 - .99 ** step;
    for (const name in grad) {
      const g = grad[name], a = m[name], b = v[name], t = net.w[name];
      for (let i = 0; i < t.length; i++) {
        a[i] = .9 * a[i] + .1 * g[i];
        b[i] = .99 * b[i] + .01 * g[i] * g[i];
        t[i] -= lr * (a[i] / c1) / (Math.sqrt(b[i] / c2) + 1e-8);
      }
    }
  };
}

export function trainer(text, { seed = 1, batch = 8, rate = .006 } = {}) {
  const { vocab, ids } = prepare(text), net = create(vocab, seed), r = random(seed + 1), update = adam(net, rate);
  let step = 0;
  return {
    net, ids,
    get step() { return step; },
    /** One Adam step on `batch` random windows, without the switched-off heads. Returns the average loss. */
    learn(off) {
      const grad = zeros(net);
      let loss = 0;
      for (let n = 0; n < batch; n++) { const end = Math.floor(r() * ids.length); loss += backward(net, around(ids, end), around(ids, end + 1), grad, 1 / batch, off) / batch; }
      update(grad, ++step);
      return loss;
    },
  };
}

/** Writes `n` words, always taking the likeliest, starting from the first words of the text. */
export function recite(net, ids, n, off) {
  let ctx = around(ids, 0);
  const out = [ids[0]];
  while (out.length < n) {
    const p = look(net, ctx, off).probs;
    let best = 0;
    for (let v = 1; v < p.length; v++) if (p[v] > p[best]) best = v;
    out.push(best); ctx = [...ctx.slice(1), best];
  }
  return out;
}
/** How many of the text's words the model guesses right, each from the 16 words before it. */
export function score(net, ids, off) {
  let right = 0;
  for (let end = 0; end < ids.length; end++) {
    const p = look(net, around(ids, end), off).probs;
    let best = 0;
    for (let v = 1; v < p.length; v++) if (p[v] > p[best]) best = v;
    if (best === ids[(end + 1) % ids.length]) right++;
  }
  return right / ids.length;
}
