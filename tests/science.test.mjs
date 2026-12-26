// Inference, data masks, scores, regression and lab state. Run with: node --test tests/science.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { build } from "../tools/figures.mjs";
import { biasFor, compare, CONTEXT, encode, run, SELECTED, top } from "../src/model/attention.ts";
import { features, lightUp, similarityTo } from "../src/model/convolution.ts";
import { density, noised, posterior, start, weightsOf } from "../src/model/diffusion.ts";
import { cellsOf, flags } from "../src/model/inputs.ts";
import { forward, load } from "../src/model/net.js";
import { fit } from "../src/model/regression.ts";
import { pct, ranked } from "../src/model/scores.ts";
import { allowed, initial, read, views, write } from "../src/lab/state.ts";
const json = p => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const m = json("../src/data/model.json"), net = load(m), fields = json("../src/data/fields.json"), torch = json("./fixtures/pytorch.json");
const TOLERANCE = 1e-4; // the figure published on the site

test("the artifact is the one the site describes", () => {
  assert.deepEqual([net.params, net.L, net.H, net.D, net.CTX, net.words, m.steps, net.loss], [35264, 3, 4, 32, 16, 604, 2500, .085]);
  assert.equal(readFileSync(new URL("../model/corpus.txt", import.meta.url), "utf8").split(/\s+/).filter(Boolean).length, 604);
  assert.equal(m.history.length, 100); assert.equal(m.history.at(-1), .099);
});
test("browser logits match PyTorch within the published tolerance", () => {
  let worst = Math.max(...m.reference.map((v, i) => Math.abs(v - forward(net, m.probe).logits[i])));
  for (const c of torch.cases) { const { logits } = run(net, c.ids, c.strength, c.selected, c.tau); c.logits.forEach((v, i) => { worst = Math.max(worst, Math.abs(v - logits[i])); }); }
  console.log(`  ${torch.cases.length} PyTorch cases, largest logit difference ${worst.toExponential(2)}`);
  assert.ok(new Set(torch.cases.map(c => c.ids.join())).size >= 7); assert.ok(worst < TOLERANCE, String(worst));
});
test("attention rows sum to one and never look ahead", () => {
  for (const A of run(net, encode(net, CONTEXT), 3, 8).att) for (let r = 0; r < A.length / 16; r++) {
    const row = A.slice(r * 16, r * 16 + 16); assert.ok(Math.abs(row.reduce((a, b) => a + b) - 1) < 1e-6); assert.ok(row.slice(r % 16 + 1).every(v => v === 0));
  }
});
test("the intervention reproduces the audited predictions", () => {
  const ids = encode(net, CONTEXT), at = s => top(net, run(net, ids, s, SELECTED).probs, 2), near = (a, b) => assert.ok(Math.abs(a - b) < 5e-5, `${a} vs ${b}`);
  assert.equal(CONTEXT[SELECTED], "model"); assert.equal(CONTEXT.length, 16);
  assert.equal(at(0)[0].id, "it"); near(at(0)[0].value, .99945); near(at(1)[0].value, .9966);
  near(at(2)[0].value, .77711); assert.equal(at(2)[1].id, "ridge"); near(at(2)[1].value, .06603);
  assert.equal(at(3)[0].id, "ridge"); near(at(3)[0].value, .73221);
  near(biasFor(3, 8)[8], 3); near(biasFor(3, 8)[9], 3 * Math.exp(-1 / 3));
  const c = compare(net, ids, 3, 8); assert.ok(c.rows.some(r => r.word === "it") && c.rows.some(r => r.word === "ridge"));
  for (let token = 0; token < 16; token++) for (const s of [0, 1.5, 3]) assert.ok(Math.abs(run(net, ids, s, token).probs.reduce((a, b) => a + b) - 1) < 1e-5);
});
test("still figures are the ones the current model gives", () => assert.deepEqual(json("../src/data/figures.json"), JSON.parse(JSON.stringify(build()))));

test("excluded insurance cells stay excluded in both layers", () => {
  const f = fields.pricing, valid = flags(f.valid), mask = flags(f.mask);
  assert.equal(valid.length, 234); assert.equal(valid.reduce((a, b) => a + b), 117);
  assert.equal(f.source[0], .11309); assert.equal(valid[0], 0); // the nonzero cell the old version turned into a zero
  const near = i => Math.round(i * (f.rows - 1) / 31), nearc = i => Math.round(i * (f.cols - 1) / 31);
  let wrong = 0;
  for (let r = 0; r < 32; r++) for (let c = 0; c < 32; c++) if (mask[r * 32 + c] !== valid[near(r) * f.cols + nearc(c)]) wrong++;
  assert.ok(wrong <= 64, `${wrong} derived cells disagree with their source`); // only .5 rounding ties may differ between Python and JavaScript
  for (const p of start(weightsOf(f.grid.map(v => v / 255), mask)).reduce((a, _, i, x) => i % 2 ? a : [...a, [x[i], x[i + 1]]], [])) assert.equal(mask[Math.floor((p[1] + 1) * 16) * 32 + Math.floor((p[0] + 1) * 16)], 1);
});
test("genuine zeros survive", () => { const f = fields.lasso; assert.ok(f.source.some((v, i) => v === 0 && f.valid[i] === "1") || f.min === 0); });
test("regression ignores masked cells, whatever they hold", () => {
  const x1 = [-1, 1, -1, 1, 0, .5], x2 = [-1, -1, 1, 1, 0, .2], y = x1.map((a, i) => 2 + 3 * a - x2[i]), all = fit({ x1, x2, y, valid: [1, 1, 1, 1, 1, 1] });
  assert.ok(all.ok); assert.ok(Math.abs(all.r2 - 1) < 1e-9); [2, 3, -1].forEach((v, i) => assert.ok(Math.abs(all.b[i] - v) < 1e-9));
  const poisoned = [...y]; poisoned[5] = 999;
  const masked = fit({ x1, x2, y: poisoned, valid: [1, 1, 1, 1, 1, 0] });
  assert.ok(masked.ok); assert.equal(masked.n, 5); assert.equal(masked.excluded, 1); assert.ok(Math.abs(masked.r2 - 1) < 1e-9);
});
test("regression keeps valid zeros and refuses too little data", () => {
  const z = fit({ x1: [-1, 1, -1, 1], x2: [-1, -1, 1, 1], y: [0, 0, 4, 4], valid: [1, 1, 1, 1] });
  assert.ok(z.ok); assert.equal(z.n, 4); assert.ok(Math.abs(z.b[2] - 2) < 1e-9); assert.equal(z.mean, 2);
  assert.equal(fit({ x1: [-1, 1, 0], x2: [0, 1, 1], y: [1, 2, 3], valid: [1, 1, 1] }).ok, false);
  assert.equal(fit({ x1: [-1, 0, 1, .5], x2: [-1, 0, 1, .5], y: [1, 2, 3, 4], valid: [1, 1, 1, 1] }).ok, false);
});
test("the heavy observation moves the plane, and R² may go below zero", () => {
  const c = cellsOf(fields.pricing), a = fit(c), b = fit(c, { x1: 1, x2: 1, y: 5, weight: 300 });
  assert.ok(a.ok && b.ok); assert.equal(a.n, 117); assert.equal(b.n, 117); assert.ok(a.r2 > 0 && a.r2 < 1); assert.ok(b.r2 < 0);
});

test("scores are sorted and their winner is never hidden", () => {
  const names = Object.keys(fields), dense = names.filter(n => !fields[n].mask.includes("0")), img = n => Float32Array.from(fields[n].grid, v => v / 255);
  assert.deepEqual([...dense].sort(), [...allowed.convolution].sort());
  const refs = dense.map(n => features(img(n)).out);
  for (const n of dense) { const s = similarityTo(refs, features(lightUp(img(n), { row: 16, col: 16, amount: 0 })).out), r = ranked(dense.map((id, i) => ({ id, label: id, value: s[i] }))); assert.equal(r[0].id, n); assert.ok(r.every((x, i) => !i || r[i - 1].value >= x.value)); }
  const w = names.map(n => weightsOf(img(n), flags(fields[n].mask))), d = w.map(density);
  names.forEach((n, i) => { const p = posterior(noised(start(w[i]), 0), 0, d); assert.ok(Math.abs(p.reduce((a, b) => a + b) - 1) < 1e-5); assert.equal(ranked(names.map((id, j) => ({ id, label: id, value: p[j] })))[0].id, n); });
  const end = posterior(noised(start(w[0]), 1), 1, d); assert.ok(Math.max(...end) < .35, `pure noise should be a guess, got ${Math.max(...end)}`);
});
test("percentages keep the digits that differ", () => { assert.equal(pct(.99945), "99.945%"); assert.equal(pct(.9966), "99.660%"); assert.equal(pct(.73221), "73.2%"); assert.equal(pct(.000149), "0.015%"); assert.equal(pct(1e-7), "<0.001%"); assert.equal(pct(1), ">99.999%"); assert.equal(pct(0), "<0.001%"); });
test("lab state survives the address, and old links still work", () => {
  for (const v of views) for (const i of allowed[v.id].length ? allowed[v.id] : ["lasso"]) { const s = { ...initial(v.id), ...(v.id !== "transformer" && { input: i }) }; assert.deepEqual(read(write(s)), s); }
  const s = { ...initial(), token: 3, strength: 2.35 }; assert.deepEqual(read(write(s)), s); assert.equal(write(initial()), "");
  assert.equal(read("?arch=vision&mode=experimental").view, "convolution"); assert.equal(read("?arch=econometrics").view, "regression");
  assert.deepEqual(read("?view=nope&token=99&strength=abc"), initial()); assert.equal(read("?view=convolution&input=pricing").input, "lasso"); assert.equal(read("?strength=").strength, 0);
});
