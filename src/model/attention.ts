// The attention experiment: one fixed input, one chosen word, one strength.
import { forward, type Net } from "./net.js";
import type { Score } from "./scores.ts";

export const CONTEXT = "for the best prediction rather than the true model . ridge doesn't select at all .".split(" ");
export const SELECTED = 8, MAX_STRENGTH = 3;

export function encode(net: Net, words: string[]): number[] {
  const ids = words.map(w => net.vocab.indexOf(w)), lost = words.filter((_, i) => ids[i] < 0);
  if (lost.length || words.length !== net.CTX) throw new Error(`The model needs ${net.CTX} known words. Unknown: ${lost.join(", ") || "none"}`);
  return ids;
}
/** Added to every attention score before the softmax, in every head and layer. */
export const biasFor = (strength: number, selected: number, n = 16): Float32Array =>
  Float32Array.from({ length: n }, (_, j) => strength * Math.exp(-((j - selected) ** 2) / 3));
export const run = (net: Net, ids: number[], strength: number, selected: number, tau = 1) => forward(net, ids, strength ? biasFor(strength, selected, ids.length) : null, tau);
export const top = (net: Net, probs: ArrayLike<number>, n = 5): Score[] =>
  Array.from(probs, (value, i) => ({ id: net.vocab[i], label: net.vocab[i], value })).sort((a, b) => b.value - a.value).slice(0, n);

/** Share of attention the last position gives each word, averaged over heads and layers. */
export function lookedAt(net: Net, att: Float32Array[]): Float32Array {
  const T = net.CTX, y = new Float32Array(T);
  for (const A of att) for (let h = 0; h < net.H; h++) for (let j = 0; j < T; j++) y[j] += A[(h * T + T - 1) * T + j] / (net.H * net.L);
  return y;
}
/** The same input before and after, over the words that lead in either case. */
export function compare(net: Net, ids: number[], strength: number, selected: number, rows = 5) {
  const before = run(net, ids, 0, selected), after = run(net, ids, strength, selected);
  const a = top(net, before.probs, 1)[0], b = top(net, after.probs, rows);
  const words = [...new Set([a.id, ...b.map(x => x.id)])].slice(0, rows + 1);
  const p = (r: { probs: Float32Array }, w: string) => r.probs[net.vocab.indexOf(w)];
  return {
    before: top(net, before.probs), after: b,
    rows: words.map(w => ({ word: w, before: p(before, w), after: p(after, w) })).sort((x, y) => y.after - x.after),
    looked: { before: lookedAt(net, before.att), after: lookedAt(net, after.att) },
  };
}
