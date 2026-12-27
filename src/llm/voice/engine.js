// Elfy's own 27.5M-parameter transformer in plain JavaScript: the same arithmetic as model.py, one token at a time with a key/value cache.

export function open(buffer) {
  const size = new DataView(buffer).getUint32(0, true);
  const header = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, size)));
  const base = 4 + size;
  const floats = arena(header);
  const weight = (name) => {
    const t = header.tensors[name];
    const [rows, cols = 1] = t.shape;
    const w = floats(rows * cols);
    if (t.shape.length === 1) w.set(new Float32Array(buffer, base + t.at, rows));
    else {
      const scale = new Float32Array(buffer, base + t.scale, rows);
      const q = new Int8Array(buffer, base + t.at, rows * cols);
      for (let r = 0, i = 0; r < rows; r++) for (let c = 0; c < cols; c++, i++) w[i] = q[i] * scale[r];
    }
    return w;
  };
  return new Elfy(header, weight, floats);
}

// A tiny WebAssembly function for out = W x with four numbers per instruction (SIMD).
// mv(W, x, out, rows, columns): byte offsets into the shared memory, columns a multiple of 16.
function kernel() {
  const get = (i) => [0x20, i], set = (i) => [0x21, i], tee = (i) => [0x22, i];
  const int = (n) => (n < 64 ? [0x41, n] : [0x41, (n & 127) | 128, n >> 7]);
  const load = (offset) => [0xfd, 0x00, 0x02, offset];
  const add = [0xfd, 0xe4, 0x01], mul = [0xfd, 0xe6, 0x01], lane = (i) => [0xfd, 0x1f, i];
  const [W, X, OUT, ROWS, COLS, A, B, C, D, P, END] = [...Array(11).keys()];
  const sums = [A, B, C, D];
  const body = [
    2, 4, 0x7b, 2, 0x7f, // locals: four vectors, two integers
    0x03, 0x40, // for each row
    ...sums.flatMap((a) => [0xfd, 0x0c, ...Array(16).fill(0), ...set(a)]),
    ...get(X), ...tee(P), ...get(COLS), ...int(2), 0x74, 0x6a, ...set(END),
    0x03, 0x40, // for each sixteen columns
    ...sums.flatMap((a, k) => [...get(a), ...get(W), ...load(16 * k), ...get(P), ...load(16 * k), ...mul, ...add, ...set(a)]),
    ...get(W), ...int(64), 0x6a, ...set(W),
    ...get(P), ...int(64), 0x6a, ...tee(P), ...get(END), 0x49, 0x0d, 0x00,
    0x0b,
    ...get(A), ...get(B), ...add, ...get(C), ...get(D), ...add, ...add, ...set(A),
    ...get(OUT), ...get(A), ...lane(0), ...get(A), ...lane(1), 0x92, ...get(A), ...lane(2), 0x92, ...get(A), ...lane(3), 0x92, 0x38, 0x02, 0x00,
    ...get(OUT), ...int(4), 0x6a, ...set(OUT),
    ...get(ROWS), ...int(1), 0x6b, ...tee(ROWS), 0x0d, 0x00,
    0x0b,
    0x0b,
  ];
  const size = (n) => (n < 128 ? [n] : [(n & 127) | 128, ...size(n >> 7)]);
  const section = (id, bytes) => [id, ...size(bytes.length), ...bytes];
  const name = (text) => [text.length, ...[...text].map((ch) => ch.charCodeAt(0))];
  return new Uint8Array([
    0, 97, 115, 109, 1, 0, 0, 0,
    ...section(1, [1, 0x60, 5, 0x7f, 0x7f, 0x7f, 0x7f, 0x7f, 0]),
    ...section(2, [1, ...name("env"), ...name("memory"), 2, 0, 1]),
    ...section(3, [1, 0]),
    ...section(7, [1, ...name("mv"), 0, 0]),
    ...section(10, [1, ...size(body.length), ...body]),
  ]);
}

let simd = null;

// Hands out Float32Arrays from one memory that the WebAssembly function can read.
function arena(header) {
  let count = 0;
  for (const t of Object.values(header.tensors)) count += t.shape.reduce((a, b) => a * b, 1) + 4;
  const { dim, hidden, vocab } = header.config;
  count += 8 * dim + 2 * hidden + vocab + 64;
  const memory = new WebAssembly.Memory({ initial: Math.ceil((count * 4) / 65536) + 1 });
  const code = kernel();
  if (WebAssembly.validate(code)) simd = new WebAssembly.Instance(new WebAssembly.Module(code), { env: { memory } }).exports.mv;
  let next = 0;
  return (n) => {
    const array = new Float32Array(memory.buffer, next, n);
    next += Math.ceil(n / 4) * 16;
    return array;
  };
}

// out = W x, W stored row by row. The plain loop is for browsers without SIMD.
function mv(W, x, out, rows) {
  if (simd) return simd(W.byteOffset, x.byteOffset, out.byteOffset, rows, x.length);
  const n = x.length, m = n & ~7;
  for (let r = 0, at = 0; r < rows; r++, at += n) {
    let a = 0, b = 0, c = 0, d = 0, i = 0;
    for (; i < m; i += 8) {
      a += W[at + i] * x[i] + W[at + i + 4] * x[i + 4];
      b += W[at + i + 1] * x[i + 1] + W[at + i + 5] * x[i + 5];
      c += W[at + i + 2] * x[i + 2] + W[at + i + 6] * x[i + 6];
      d += W[at + i + 3] * x[i + 3] + W[at + i + 7] * x[i + 7];
    }
    for (; i < n; i++) a += W[at + i] * x[i];
    out[r] = a + b + c + d;
  }
}

function rms(x, w, out) {
  let sum = 0;
  for (let i = 0; i < x.length; i++) sum += x[i] * x[i];
  const k = 1 / Math.sqrt(sum / x.length + 1e-7);
  for (let i = 0; i < x.length; i++) out[i] = x[i] * k * w[i];
}

class Elfy {
  constructor(header, weight, floats) {
    const c = (this.c = header.config);
    this.special = header.special;
    this.tok = weight("tok.weight");
    this.norm = weight("norm.weight");
    this.blocks = Array.from({ length: c.layers }, (_, l) => {
      const p = `blocks.${l}.`;
      return {
        n1: weight(p + "n1.weight"), n2: weight(p + "n2.weight"), qkv: weight(p + "qkv.weight"), proj: weight(p + "proj.weight"),
        gate: weight(p + "gate.weight"), up: weight(p + "up.weight"), down: weight(p + "down.weight"),
        keys: new Float32Array(c.ctx * c.dim), values: new Float32Array(c.ctx * c.dim),
      };
    });
    const half = c.dim / c.heads / 2;
    this.cos = new Float32Array(c.ctx * half);
    this.sin = new Float32Array(c.ctx * half);
    for (let t = 0; t < c.ctx; t++)
      for (let i = 0; i < half; i++) {
        const angle = t / 10000 ** (i / half);
        this.cos[t * half + i] = Math.cos(angle);
        this.sin[t * half + i] = Math.sin(angle);
      }
    this.buf = {
      x: floats(c.dim), h: floats(c.dim), y: floats(c.dim), o: floats(c.dim),
      qkv: floats(3 * c.dim), gate: floats(c.hidden), up: floats(c.hidden),
      scores: new Float32Array(c.ctx), logits: floats(c.vocab),
    };
    this.simd = !!simd;
    this.tokenizer(header);
  }

  // One token in, at position t; the scores for the next token come out (only when wanted).
  step(id, t, wanted = true) {
    const { dim, heads, hidden, vocab } = this.c, b = this.buf, d = dim / heads, half = d / 2;
    const x = b.x;
    x.set(this.tok.subarray(id * dim, (id + 1) * dim));
    for (const block of this.blocks) {
      rms(x, block.n1, b.h);
      mv(block.qkv, b.h, b.qkv, 3 * dim);
      for (let h = 0; h < heads; h++)
        for (let i = 0; i < half; i++) {
          const cos = this.cos[t * half + i], sin = this.sin[t * half + i];
          for (const at of [h * d + 2 * i, dim + h * d + 2 * i]) {
            const u = b.qkv[at], v = b.qkv[at + 1];
            b.qkv[at] = u * cos - v * sin;
            b.qkv[at + 1] = u * sin + v * cos;
          }
        }
      block.keys.set(b.qkv.subarray(dim, 2 * dim), t * dim);
      block.values.set(b.qkv.subarray(2 * dim), t * dim);
      const K = block.keys, V = block.values, scores = b.scores;
      b.y.fill(0);
      for (let h = 0; h < heads; h++) {
        const from = h * d;
        let top = -Infinity;
        for (let s = 0; s <= t; s++) {
          let dot = 0;
          const at = s * dim + from;
          for (let i = 0; i < d; i++) dot += b.qkv[from + i] * K[at + i];
          scores[s] = dot / Math.sqrt(d);
          if (scores[s] > top) top = scores[s];
        }
        let sum = 0;
        for (let s = 0; s <= t; s++) sum += scores[s] = Math.exp(scores[s] - top);
        for (let s = 0; s <= t; s++) {
          const p = scores[s] / sum, at = s * dim + from;
          for (let i = 0; i < d; i++) b.y[from + i] += p * V[at + i];
        }
      }
      mv(block.proj, b.y, b.o, dim);
      for (let i = 0; i < dim; i++) x[i] += b.o[i];
      rms(x, block.n2, b.h);
      mv(block.gate, b.h, b.gate, hidden);
      mv(block.up, b.h, b.up, hidden);
      for (let i = 0; i < hidden; i++) b.gate[i] = (b.gate[i] / (1 + Math.exp(-b.gate[i]))) * b.up[i];
      mv(block.down, b.gate, b.o, dim);
      for (let i = 0; i < dim; i++) x[i] += b.o[i];
    }
    if (!wanted) return null;
    rms(x, this.norm, b.h);
    mv(this.tok, b.h, b.logits, vocab);
    return b.logits;
  }

  // Byte-level BPE, the same as the tokenizers library with ByteLevel and use_regex.
  tokenizer({ vocab, merges }) {
    const printable = [];
    for (let i = 33; i <= 126; i++) printable.push(i);
    for (let i = 161; i <= 172; i++) printable.push(i);
    for (let i = 174; i <= 255; i++) printable.push(i);
    const char = new Array(256);
    for (let i = 0, extra = 0; i < 256; i++) char[i] = String.fromCharCode(printable.includes(i) ? i : 256 + extra++);
    this.char = char;
    this.byte = new Map(char.map((ch, i) => [ch, i]));
    this.ids = new Map(Object.entries(vocab));
    this.words = [];
    for (const [word, id] of this.ids) this.words[id] = word;
    this.rank = new Map(merges.map((m, i) => [m, i]));
  }

  encode(text) {
    const ids = [], utf8 = new TextEncoder();
    for (const [piece] of text.matchAll(/'s|'t|'re|'ve|'m|'ll|'d| ?\p{L}+| ?\p{N}+| ?[^\s\p{L}\p{N}]+|\s+(?!\S)|\s+/gu)) {
      const parts = Array.from(utf8.encode(piece), (b) => this.char[b]);
      for (;;) {
        let best = Infinity, where = -1;
        for (let i = 0; i + 1 < parts.length; i++) {
          const r = this.rank.get(parts[i] + " " + parts[i + 1]);
          if (r !== undefined && r < best) (best = r), (where = i);
        }
        if (where < 0) break;
        parts.splice(where, 2, parts[where] + parts[where + 1]);
      }
      for (const p of parts) ids.push(this.ids.get(p));
    }
    return ids;
  }

  bytes(id) {
    return Uint8Array.from(this.words[id] ?? "", (ch) => this.byte.get(ch));
  }

  // history: [question, answer, question, ...] ending with a question. Yields the answer as it grows.
  *reply(history, { n = 140, temperature = 0.4, topK = 30, penalty = 1.15, random = Math.random } = {}) {
    const { end, user, assistant } = this.special;
    let ids = [];
    history.forEach((text, i) => ids.push(i % 2 ? assistant : user, ...this.encode(text)));
    ids = [end, ...ids.slice(-(this.c.ctx - n - 2)), assistant];
    let logits;
    for (let t = 0; t < ids.length; t++) logits = this.step(ids[t], t, t === ids.length - 1);
    const said = new Set(), decoder = new TextDecoder();
    let text = "";
    for (let t = ids.length; t < ids.length + n; t++) {
      const spread = total(logits); // before the repetition penalty changes the scores
      const before = new Map();
      for (const id of said) {
        before.set(id, logits[id]);
        logits[id] = logits[id] > 0 ? logits[id] / penalty : logits[id] * penalty;
      }
      const next = pick(logits, temperature, topK, random);
      // How likely she found this token herself: low means she is guessing.
      const sure = (before.get(next) ?? logits[next]) - spread;
      if (next === end || next === user || next === assistant) break;
      said.add(next);
      text += decoder.decode(this.bytes(next), { stream: true });
      yield { id: next, text: text.trim(), sure };
      if (t + 1 >= this.c.ctx) break;
      logits = this.step(next, t);
    }
  }
}

// log(sum(exp(scores))), computed without overflowing.
function total(logits) {
  let top = -Infinity;
  for (let i = 0; i < logits.length; i++) if (logits[i] > top) top = logits[i];
  let sum = 0;
  for (let i = 0; i < logits.length; i++) sum += Math.exp(logits[i] - top);
  return top + Math.log(sum);
}

function pick(logits, temperature, topK, random) {
  if (!temperature) {
    let best = 0;
    for (let i = 1; i < logits.length; i++) if (logits[i] > logits[best]) best = i;
    return best;
  }
  const top = []; // the topK best [score, id], best first
  for (let i = 0; i < logits.length; i++) {
    if (top.length === topK && logits[i] <= top[topK - 1][0]) continue;
    let at = top.length;
    while (at && top[at - 1][0] < logits[i]) at--;
    top.splice(at, 0, [logits[i], i]);
    if (top.length > topK) top.pop();
  }
  const weights = top.map(([score]) => Math.exp((score - top[0][0]) / temperature));
  let left = random() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < top.length; i++) if ((left -= weights[i]) <= 0) return top[i][1];
  return top[0][1];
}
