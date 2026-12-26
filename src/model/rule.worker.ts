// Each worker owns exactly one network and split. Starting fresh terminates it,
// so queued messages and old scores cannot leak across rules or initializations.
import { display, encode, evaluator, generate, lesson, STEPS, type Lesson, type Pass } from "./rules.js";
import type { Small } from "./train.js";
import type { Reply, Request, Snapshot } from "./rule.types.ts";

let run: Lesson, order: string, input: string, off = new Set<string>();
let id = 0, running = false, hidden = false, timer = 0, trainingMs = 0;
let evaluate: ReturnType<typeof evaluator> | undefined;
const checkpoints = new Map<number, Small>();
const intact = new Set<string>();
let snapshots: Snapshot[] = [];
function snapshot(step: number, net: Small) {
  return { step, output: display(generate(net, encode(input))) };
}
function save() {
  checkpoints.set(run.step, structuredClone(run.net));
  snapshots.push(snapshot(run.step, run.net));
}
function send(predict: boolean, check = 0) {
  const reply: Reply = { id };
  if (predict) {
    const trace: Pass[] = [], x = encode(input);
    reply.prediction = {
      input, output: display(generate(run.net, x, off, trace)), trace, original: snapshots[0].output, snapshots,
      samples: run.samples(x), step: run.step, running, params: run.net.params, trainingMs, off: [...off],
      intact: off.size ? display(generate(run.net, x)) : undefined,
    };
  }
  if (evaluate) {
    reply.score = evaluate(off, check);
    // Complete the intact reference even if the visitor intervenes immediately.
    reply.baseline = off.size ? evaluate(intact, reply.score.checked === reply.score.total ? check : 0) : reply.score;
  }
  postMessage(reply);
  if (!hidden && (running || (reply.score && reply.score.checked < reply.score.total)
    || (reply.baseline && reply.baseline.checked < reply.baseline.total))) timer = self.setTimeout(tick, 0);
}

function tick() {
  if (!running) { send(false, 24); return; }
  const start = performance.now();
  do {
    const before = performance.now();
    run.learn();
    trainingMs += performance.now() - before;
    if ([50, 125, 225].includes(run.step)) save();
  } while (run.step < STEPS && performance.now() - start < 70);
  if (run.step === STEPS) {
    running = false;
    evaluate = evaluator(run);
  }
  send(true);
}

onmessage = ({ data }: MessageEvent<Request>) => {
  clearTimeout(timer);
  id = data.id;
  switch (data.type) {
    case "init":
      order = data.order;
      input = data.input;
      run = lesson(order, data.seed);
      save();
      break;
    case "challenge":
      input = data.input;
      snapshots = Array.from(checkpoints, ([step, net]) => snapshot(step, net));
      break;
    case "train": running = !hidden && run.step < STEPS; break;
    case "pause": running = false; break;
    case "hide": hidden = true; running = false; break;
    case "show": hidden = false; break;
    case "mask":
      if (run.step === STEPS) off = new Set(data.off);
      break;
  }
  send(true);
};
