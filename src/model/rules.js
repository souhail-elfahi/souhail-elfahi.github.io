// The rule is a permutation of four *positions*, written in reading order (one-based).
// No component of the prompt or the decoder contains the permutation.
import { adam, backward, create, H, L, look, random, zeros } from "./train.js";

export const LETTERS = "ABCDEFGH", SEP = 8, REVERSE = "4321", STEPS = 350, BATCH = 8;
export const VOCAB = [...LETTERS, "|"];
export const HEADS = Array.from({ length: L * H }, (_, i) => Math.floor(i / H) + "." + i % H);
export const display = ids => ids.map(i => VOCAB[i]).join("");
export const encode = word => Array.from(word, ch => LETTERS.indexOf(ch));
export const target = (ids, order) => Array.from(order, digit => ids[Number(digit) - 1]);
/** Last query only, averaged over enabled heads across all layers. A masked row is all zeros. */
export function attention({ words, att }) {
  const n = words.length, weights = new Array(n).fill(0);
  let active = 0;
  for (const layer of att) for (let h = 0; h < H; h++) {
    const start = (h * n + n - 1) * n;
    let total = 0;
    for (let j = 0; j < n; j++) {
      const weight = layer[start + j];
      weights[j] += weight;
      total += weight;
    }
    if (total) active++;
  }
  return weights.map(value => active ? value / active : 0);
}
const key = ids => ids.reduce((n, i) => n * 8 + i, 0);

/** First visit to an orbit assigns the whole orbit. Ascending enumeration keeps
 * the reference split and sampling order for reverse, including fixed points. */
export function partition(order = REVERSE) {
  if ([...order].sort().join("") !== "1234") throw new RangeError("Use positions 1 to 4 once each");
  const randomSplit = random(20261226), train = [], test = [], side = new Array(4096);
  for (let i = 0; i < side.length; i++) {
    const x = [i >> 9, i >> 6 & 7, i >> 3 & 7, i & 7];
    if (!side[i]) {
      const pool = randomSplit() < .20 ? test : train;
      let y = x;
      do { side[key(y)] = pool; y = target(y, order); } while (key(y) !== i);
    }
    side[i].push(x);
  }
  if (!train.length || !test.length) throw new Error("Empty split");
  return { train, test, reserved: x => side[key(x)] === test };
}

export function lesson(order = REVERSE, seed = 1) {
  const split = partition(order), net = create(VOCAB, seed), update = adam(net, .004);
  const draw = random(seed + 10), counts = new Uint16Array(4096);
  let step = 0;
  return {
    net, split, order,
    get step() { return step; },
    samples: x => counts[key(x)],
    learn() {
      if (step >= STEPS) throw new RangeError("Lesson finished");
      const grad = zeros(net);
      for (let i = 0; i < BATCH; i++) {
        const x = split.train[Math.floor(draw() * split.train.length)];
        counts[key(x)]++;
        // A fresh causal window per example. No wrapping or cross-example context.
        const tokens = [...x, SEP, ...target(x, order)];
        backward(net, tokens.slice(0, -1), tokens.slice(1), grad, 1 / BATCH);
      }
      update(grad, ++step);
    },
  };
}

/** Greedy, including the separator as a possible output at every step.
 * When requested, keep exactly the passes used to choose the four tokens. */
export function generate(net, input, off, trace) {
  const prefix = [...input, SEP];
  for (let step = 0; step < 4; step++) {
    const seen = look(net, prefix, off), p = seen.probs;
    let best = 0;
    for (let v = 1; v < p.length; v++) if (p[v] > p[best]) best = v;
    if (trace) trace.push({ ...seen, words: prefix.map(i => VOCAB[i]), next: VOCAB[best] });
    prefix.push(best);
  }
  return prefix.slice(5);
}

export function correct(net, x, order, off) {
  const output = generate(net, x, off), expected = target(x, order);
  return output.every((id, i) => id === expected[i]);
}

/** One cache per completed lesson, never shared across weights or partitions.
 * Bounded increments let the worker service a new challenge or head mask promptly. */
export function evaluator(run) {
  if (run.step !== STEPS) throw new Error("The reserved set is only scored after training");
  const scores = new Map(), { test } = run.split;
  return (off, count = Infinity) => {
    const mask = HEADS.filter(id => off.has(id)).join(",");
    const score = scores.get(mask) ?? { hits: 0, checked: 0, total: test.length, ms: 0 };
    const end = Math.min(score.checked + count, score.total);
    if (score.checked < end) {
      const start = performance.now();
      while (score.checked < end) {
        const x = test[score.checked];
        if (correct(run.net, x, run.order, off)) score.hits++;
        else score.miss ??= display(x);
        score.checked++;
      }
      score.ms += performance.now() - start;
      scores.set(mask, score);
    }
    return { ...score };
  };
}
