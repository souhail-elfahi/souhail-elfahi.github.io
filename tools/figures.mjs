// Computes the still figures shown before (or without) JavaScript, from the same code the live ones use.
import { readFileSync, writeFileSync } from "node:fs";
import { load } from "../src/model/net.js";
import { compare, CONTEXT, encode, run, SELECTED, top } from "../src/model/attention.ts";
import { draw, keep, rng } from "../src/lib/lasso.js";

export function build() {
  const net = load(JSON.parse(readFileSync(new URL("../src/data/model.json", import.meta.url)))), ids = encode(net, CONTEXT), r = v => +v.toPrecision(7);
  const { paygap } = JSON.parse(readFileSync(new URL("../src/data/fields.json", import.meta.url)));
  const c = compare(net, ids, 3, SELECTED), random = rng(1), samples = Array.from({ length: 48 }, () => draw(random));
  return {
    model: { params: net.params, layers: net.L, heads: net.H, dims: net.D, context: net.CTX, words: net.words, steps: net.steps, loss: net.loss, vocab: net.vocab.length },
    history: net.history,
    attention: {
      strengths: [0, 1, 2, 3].map(s => ({ strength: s, top: top(net, run(net, ids, s, SELECTED).probs, 5).map(x => ({ ...x, value: r(x.value) })) })),
      rows: c.rows.map(x => ({ word: x.word, before: r(x.before), after: r(x.after) })),
      looked: { before: [...c.looked.before].map(r), after: [...c.looked.after].map(r) },
    },
    paygap: { sizes: paygap.x.at, curves: paygap.curves },
    lasso: { seed: 1, chosen: samples.map(s => keep(s, 1)), stronger: samples.map(s => keep(s, 25)) },
  };
}
if (process.argv[1]?.endsWith("figures.mjs")) writeFileSync(new URL("../src/data/figures.json", import.meta.url), JSON.stringify(build()) + "\n");
