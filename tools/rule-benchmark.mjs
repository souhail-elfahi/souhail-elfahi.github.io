// npm run benchmark:rules [-- 2341] or npm run benchmark:rules -- all
import { Worker, isMainThread, workerData } from "node:worker_threads";
import { display, encode, evaluator, generate, HEADS, lesson, REVERSE, STEPS } from "../src/model/rules.js";

function run(order, seed) {
  const model = lesson(order, seed), { net, split } = model;
  const input = split.test.find(x => new Set(x).size === 4) ?? encode("ABED");
  const before = display(generate(net, input));
  const start = performance.now();
  while (model.step < STEPS) model.learn();
  const trainMs = Math.round(performance.now() - start);
  const evaluate = evaluator(model), exact = evaluate(new Set()), disabled = new Set(HEADS);
  const off = evaluate(disabled);
  const result = {
    order, seed, params: net.params, train: split.train.length, test: exact.total, trainMs,
    hits: exact.hits, evalMs: Math.round(exact.ms), firstMiss: exact.miss, disabled: off.hits, disabledMs: Math.round(off.ms),
    input: display(input), before, predicted: display(generate(net, input)), off: display(generate(net, input, disabled)),
  };
  console.log(JSON.stringify(result));
  if (exact.hits / exact.total < .95) process.exitCode = 1;
}

const permutations = digits => digits ? [...digits].flatMap(d => permutations(digits.replace(d, "")).map(p => d + p)) : [""];
const order = process.argv[2] ?? REVERSE;
if (!isMainThread) {
  for (const item of workerData) run(item.order, item.seed);
} else if (order === "all") {
  // Only use concurrency for the long sweep. Time an individual order in isolation.
  const orders = permutations("1234");
  const results = await Promise.all([1, 2, 3].map(seed => new Promise((resolve, reject) => {
    new Worker(new URL(import.meta.url), { workerData: orders.map(order => ({ order, seed })) })
      .on("error", reject).on("exit", resolve);
  })));
  if (results.some(Boolean)) process.exitCode = 1;
} else {
  for (const seed of [1, 2, 3]) run(order, seed);
}
