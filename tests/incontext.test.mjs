import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { baseline, bayes, distance, forward, load, mean, quantile } from "../src/model/incontext.ts";

const json = JSON.parse(readFileSync(new URL("../src/data/incontext.json", import.meta.url), "utf8"));
const model = load(json), f = json.fixture;
const points = f.x.map((x, i) => ({ x, y: f.y[i] }));
const near = (a, b, e, what) => assert.ok(Math.abs(a - b) <= e, `${what}: ${a} vs ${b}`);

test("the browser network matches PyTorch", () => {
  const { probs } = forward(model, points, f.ask);
  probs.forEach((p, q) => p.forEach((v, b) => near(v, f.network[q][b], 2e-4, `question ${q}, bin ${b}`)));
});

test("the browser's exact answer matches Python's", () => {
  const out = bayes(points, f.ask);
  out.probs.forEach((p, q) => p.forEach((v, b) => near(v, f.bayes[q][b], 2e-5, `question ${q}, bin ${b}`)));
  Object.values(out.family).forEach((v, i) => near(v, f.family[i], 2e-5, "family"));
});

test("the order of the points and the other questions change nothing", () => {
  const a = forward(model, points, f.ask).probs[1];
  near(distance(a, forward(model, [...points].reverse(), f.ask).probs[1]), 0, 1e-5, "order");
  near(distance(a, forward(model, points, [f.ask[1]]).probs[0]), 0, 1e-6, "other questions");
});

test("attention from the question sums to one over the points and itself, head by head", () => {
  const { att, stages } = forward(model, points, f.ask, new Set(), 2), T = points.length + 1;
  assert.equal(stages.length, json.layers + 1);
  for (const A of att)
    for (let h = 0; h < json.heads; h++)
      near(A.slice((h * T + T - 1) * T, (h * T + T) * T).reduce((s, v) => s + v, 0), 1, 1e-5, "row");
});

test("switching a head off changes the answer and empties its attention", () => {
  const whole = forward(model, points, f.ask), cut = forward(model, points, f.ask, new Set(["0.0", "1.1"])), T = points.length + 1;
  assert.ok(distance(whole.probs[0], cut.probs[0]) > 1e-4);
  assert.equal(cut.att[0].slice(0, T * T).reduce((s, v) => s + v, 0), 0);
});

test("probabilities are sound and quantiles are ordered", () => {
  const p = forward(model, points, [0]).probs[0];
  near(p.reduce((s, v) => s + v, 0), 1, 1e-5, "sum");
  assert.ok(quantile(p, 0.05) <= quantile(p, 0.5) && quantile(p, 0.5) <= quantile(p, 0.95));
  assert.ok(Math.abs(mean(p)) <= 3);
});

test("the straight-line baseline recovers a straight line, and the penalised ones come close", () => {
  const line = Array.from({ length: 9 }, (_, i) => ({ x: -0.8 + 0.2 * i, y: 0.2 + 0.5 * (-0.8 + 0.2 * i) }));
  near(baseline("line", line, [0.35])[0], 0.375, 1e-6, "line");
  near(baseline("ridge", line, [0.35])[0], 0.375, 0.02, "ridge");
  near(baseline("lasso", line, [0.35])[0], 0.375, 0.02, "lasso");
});
