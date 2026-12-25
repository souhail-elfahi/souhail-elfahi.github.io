// The browser transformer must give the logits PyTorch gave for the same weights and words.
import { readFileSync } from "node:fs";
import { load, forward } from "../src/engine/net.js";
const m = JSON.parse(readFileSync(new URL("../src/data/model.json", import.meta.url)));
const net = load(m), t0 = performance.now(), { logits, att, probs } = forward(net, m.probe);
const ms = performance.now() - t0;
const gap = Math.max(...m.reference.map((v, i) => Math.abs(v - logits[i])));
let rows = 0;
for (const A of att) for (let r = 0; r < A.length; r += 16) rows = Math.max(rows, Math.abs(A.slice(r, r + 16).reduce((a, b) => a + b) - 1));
console.log({ largestLogitGap: gap, attentionRowsOffBy: rows, probs: probs.reduce((a, b) => a + b), firstPassMs: +ms.toFixed(1) });
const src = readFileSync(new URL("../src/content.ts", import.meta.url), "utf8");
const bad = [...src.matchAll(/prompt: "(.+?)"/g)].filter(([, p]) => p.split(" ").length < 16 || p.split(" ").some(w => !m.vocab.includes(w)));
if (bad.length) console.log("prompts the model cannot read:", bad.map(b => b[1]));
process.exit(!bad.length && gap < 1e-2 && rows < 1e-4 ? 0 : 1);
