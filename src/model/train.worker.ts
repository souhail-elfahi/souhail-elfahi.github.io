// Trains the visitor's model off the page's main thread, and reports what the 3D scene and the controls show.
import { around, CTX, look, recite, score, trainer } from "./train.js";
import type { Order, Report } from "./train.types.ts";

/** Steps after which training stops even if a few words are still wrong. */
const MOST = 600;
let t: ReturnType<typeof trainer> | null = null, off = new Set<string>(), running = false, full = false, timer = 0, version = 0, loss: number | null = null, right = 0, spent = 0, ticks = 0, history: number[] = [];

function report(check: boolean) {
  if (!t) return;
  const { net, ids } = t, ctx = around(ids, Math.min(ids.length, CTX) - 1), seen = look(net, ctx, off);
  if (check) right = score(net, ids, off);
  let best = 0;
  for (let v = 1; v < seen.probs.length; v++) if (seen.probs[v] > seen.probs[best]) best = v;
  const every = Math.max(1, Math.ceil(history.length / 80));
  const said = recite(net, ids, Math.min(ids.length, 60), off).map((id, i) => ({ word: net.vocab[id], ok: id === ids[i] }));
  const out: Report = {
    version: ++version, step: t.step, loss, right, running, done: !running && t.step > 0 && (right === 1 || t.step >= MOST), said, seconds: spent / 1000,
    words: ids.length, different: net.vocab.length, params: net.params, history: history.filter((_, i) => i % every === 0 || i === history.length - 1),
    seen: { words: ctx.map(i => net.vocab[i]), next: net.vocab[best], stages: seen.stages, att: seen.att },
  };
  postMessage(out);
}

function tick() {
  if (!running || !t) return;
  const from = performance.now(), many = full ? Infinity : t.step < 12 ? 1 : t.step < 30 ? 2 : 4;
  let n = 0;
  do { loss = t.learn(off); history.push(loss); n++; } while (n < many && t.step < MOST && performance.now() - from < 90);
  spent += performance.now() - from;
  // Counting the right words costs a pass per word, so long texts are counted less often.
  const check = !full || ++ticks % 3 === 0 || t.step >= MOST;
  if (check) right = score(t.net, t.ids, off);
  if (t.step >= MOST || (right === 1 && loss < .2)) { running = false; right = score(t.net, t.ids, off); }
  report(false);
  if (running) timer = self.setTimeout(tick, full ? 0 : 220);
}

onmessage = ({ data }: MessageEvent<Order>) => {
  clearTimeout(timer);
  if (data.type === "load") { t = trainer(data.text); running = false; loss = null; spent = 0; ticks = 0; history = []; off = new Set(data.off); report(true); return; }
  if (data.type === "train") { running = !!t && t.step < MOST; full = data.full; }
  if (data.type === "pause") running = false;
  if (data.type === "speed") full = data.full;
  if (data.type === "off") { off = new Set(data.off); report(true); }
  if (running) tick(); else if (data.type === "pause") report(true);
};
