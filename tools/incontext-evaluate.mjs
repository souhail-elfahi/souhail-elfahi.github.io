// Scores the exported (8-bit) model with the same code the browser runs.
//   python model/incontext/tasks.py && node tools/incontext-evaluate.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { baseline, bayes, bin, forward, load, mean } from "../src/model/incontext.ts";

const json = JSON.parse(readFileSync("src/data/incontext.json", "utf8")), model = load(json);
const tasks = JSON.parse(readFileSync("model/incontext/run/tasks.json", "utf8"));
const METHODS = ["transformer", "best", "line", "ridge", "lasso"];
const nll = (p, y) => -Math.log(Math.max(1e-12, p[bin(y)]));

/** Per task, so that intervals can be put around every difference. */
function score(task) {
  const points = task.x.map((x, i) => ({ x, y: task.y[i] }));
  const net = forward(model, points, task.ask).probs, exact = bayes(points, task.ask).probs;
  const curves = { transformer: net.map(mean), best: exact.map(mean) };
  for (const k of ["line", "ridge", "lasso"]) curves[k] = baseline(k, points, task.ask);
  const square = Object.fromEntries(METHODS.map((k) => [k, task.truth.reduce((s, y, i) => s + (curves[k][i] - y) ** 2 / task.truth.length, 0)]));
  const average = (probs) => task.truth.reduce((s, y, i) => s + nll(probs[i], y) / task.truth.length, 0);
  return { n: task.n, family: task.family, square, net: average(net), best: average(exact) };
}
const avg = (v) => v.reduce((s, a) => s + a, 0) / v.length;
const withInterval = (v) => {
  const m = avg(v), se = Math.sqrt(v.reduce((s, a) => s + (a - m) ** 2, 0) / (v.length - 1) / v.length);
  return { value: m, margin: 1.96 * se };
};
const summary = (rows) => ({
  tasks: rows.length,
  rmse: Object.fromEntries(METHODS.map((k) => [k, Math.sqrt(avg(rows.map((r) => r.square[k])))])),
  gap: withInterval(rows.map((r) => r.net - r.best)),
});
const group = (rows, key) => Object.fromEntries([...new Set(rows.map((r) => r[key]))].map((v) => [v, summary(rows.filter((r) => r[key] === v))]));

const t0 = Date.now();
const inside = tasks.inside.map(score), outside = tasks.outside.map(score);
console.log(`scored in ${((Date.now() - t0) / 1000).toFixed(0)} s`);

// what each head is worth: the extra loss when it alone is switched off
const some = tasks.inside.filter((_, i) => i % 4 === 0);
const loss = (off) => avg(some.map((task) => {
  const probs = forward(model, task.x.map((x, i) => ({ x, y: task.y[i] })), task.ask, off).probs;
  return task.truth.reduce((s, y, i) => s + nll(probs[i], y) / task.truth.length, 0);
}));
const whole = loss(new Set());
const heads = [];
for (let l = 0; l < json.layers; l++) for (let h = 0; h < json.heads; h++) heads.push({ layer: l + 1, head: h + 1, cost: loss(new Set([`${l}.${h}`])) - whole });

const result = { parameters: json.parameters, steps: json.steps, all: summary(inside), bySize: group(inside, "n"), byFamily: group(inside, "family"), outside: group(outside, "family"), heads };
writeFileSync("src/data/incontext-results.json", JSON.stringify(result, null, 1));
const line = (name, s) => console.log(name.padEnd(14), METHODS.map((k) => `${k} ${s.rmse[k].toFixed(3)}`).join("  "), ` gap ${s.gap.value.toFixed(4)} ±${s.gap.margin.toFixed(4)}`);
line("all", result.all);
for (const [k, v] of Object.entries(result.bySize)) line(`n=${k}`, v);
for (const [k, v] of Object.entries(result.byFamily)) line(k, v);
for (const [k, v] of Object.entries(result.outside)) line(`OUT ${k}`, v);
console.log("head costs", heads.map((h) => `${h.layer}.${h.head}:${h.cost.toFixed(3)}`).join(" "));
