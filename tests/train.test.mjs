// The hand-written backward pass, checked against numbers measured by nudging weights; and the network
// is the same one net.js runs.
import assert from "node:assert/strict";
import { test } from "node:test";
import { forward } from "../src/model/net.js";
import { backward, create, CTX, look, prepare, random, recite, score, trainer, around, zeros } from "../src/model/train.js";

const TEXT = "My name is Sara. I study data science in Lille, and I like building models that say what they do not know.";

test("it is the same network as the Lab's", () => {
  const { vocab, ids } = prepare(TEXT), net = create(vocab, 3), ctx = around(ids, 20), a = look(net, ctx), b = forward(net, ctx);
  for (let v = 0; v < vocab.length; v++) assert.ok(Math.abs(a.probs[v] - b.probs[v]) < 1e-6, vocab[v]);
  for (let s = 0; s < 4; s++) assert.ok(a.stages[s].every((x, i) => Math.abs(x - b.stages[s][i]) < 1e-5));
});

test("each gradient matches the change in loss when that weight is nudged", () => {
  const { vocab, ids } = prepare(TEXT), net = create(vocab, 5), ctx = around(ids, 20), next = around(ids, 21), grad = zeros(net), r = random(9);
  const loss = () => backward(net, ctx, next, zeros(net));
  backward(net, ctx, next, grad);
  for (const name of Object.keys(net.w)) {
    const t = net.w[name];
    let i = 0;
    for (let n = 0; n < 60; n++) { const j = Math.floor(r() * t.length); if (Math.abs(grad[name][j]) > Math.abs(grad[name][i])) i = j; } // a weight that matters
    const was = t[i], e = 4e-3;
    t[i] = was + e; const up = loss(); t[i] = was - e; const down = loss(); t[i] = was;
    const measured = (up - down) / (2 * e);
    assert.ok(Math.abs(measured - grad[name][i]) <= 2e-4 + .03 * Math.abs(measured), `${name}[${i}]: ${grad[name][i]} against ${measured}`);
  }
});

test("it starts knowing nothing and learns the text it is given", () => {
  const t = trainer(TEXT, { seed: 2 });
  assert.ok(score(t.net, t.ids) < .25);
  const first = t.learn();
  let loss = first;
  while (t.step < 300 && score(t.net, t.ids) < 1) for (let i = 0; i < 20; i++) loss = t.learn();
  assert.ok(loss < first / 5, `loss ${first} to ${loss}`);
  assert.ok(score(t.net, t.ids) > .95);
  assert.equal(recite(t.net, t.ids, 8).map(i => t.net.vocab[i]).join(" "), "My name is Sara . I study data");
  assert.equal(CTX, 16);
  const off = new Set(["0.0", "0.1", "0.2", "0.3"]), damaged = score(t.net, t.ids, off);
  assert.ok(damaged < .95, `switching off a layer's heads costs words, ${damaged}`);
  for (let i = 0; i < 150; i++) t.learn(off);
  assert.ok(score(t.net, t.ids, off) > damaged, "it relearns without them");
});
