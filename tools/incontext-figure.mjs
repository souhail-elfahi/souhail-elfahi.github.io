// The numbers behind the project's drawings: what the exported model predicts around a jump.
//   node tools/incontext-figure.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { forward, load, mean } from "../src/model/incontext.ts";

const model = load(JSON.parse(readFileSync("src/data/incontext.json", "utf8")));
const points = [[-0.85, -0.55], [-0.6, -0.62], [-0.35, -0.45], [-0.1, -0.5], [0.3, 0.52], [0.55, 0.47], [0.85, 0.6]].map(([x, y]) => ({ x, y }));
const xs = Array.from({ length: 41 }, (_, i) => -1 + i / 20);
const { probs } = forward(model, points, xs);
const round = (v) => +v.toFixed(4);
// bins 24..71 cover y from -1.5 to 1.5
writeFileSync("src/data/incontext-figure.json", JSON.stringify({
  points, xs: xs.map(round), mean: probs.map((p) => round(mean(p))),
  density: probs.map((p) => Array.from(p.slice(24, 72), round)),
}));
console.log("written");
