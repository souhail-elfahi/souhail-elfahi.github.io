import { test } from "node:test";
import assert from "node:assert/strict";
import { look, MAX_STEPS, passageDone } from "../src/model/train.js";
import { attention, BATCH, correct, display, encode, evaluator, generate, HEADS, lesson, partition, REVERSE, SEP, STEPS, target } from "../src/model/rules.js";

const orders = digits => digits ? [...digits].flatMap(d => orders(digits.replace(d, "")).map(rest => d + rest)) : [""];
const x = encode("ABED");

test("every permutation has disjoint complete orbits, including fixed points", () => {
  assert.throws(() => partition("3321"), /positions/);
  assert.throws(() => partition("12345"), /positions/);
  const all = orders("1234");
  assert.equal(all.length, 24);
  for (const order of all) {
    const { train, test, reserved } = partition(order);
    assert.ok(train.length && test.length);
    assert.equal(train.length + test.length, 4096);
    const split = new Set(test.map(display));
    assert.equal(new Set([...train, ...test].map(display)).size, 4096);
    for (const word of [...train, ...test]) {
      const side = split.has(display(word));
      assert.equal(reserved(word), side);
      assert.equal(split.has(display(target(word, order))), side);
    }
  }
  const reference = partition();
  assert.equal(reference.test.length, 851);
  assert.ok(reference.reserved(x));
  assert.equal(display(target(x, REVERSE)), "DEBA");
  assert.equal(display(target(encode("ABBA"), "3142")), "BAAB");
  assert.equal(display(target(encode("ABCD"), "2314")), "BCAD");
});

test("each guess reads only its true prefix, including earlier wrong separators", () => {
  const { net } = lesson(), trace = [];
  const out = generate(net, x, undefined, trace);
  assert.equal(display(out), "|||B");
  assert.equal(correct(net, x, REVERSE), false);
  trace.forEach((pass, i) => {
    const prefix = [...x, SEP, ...out.slice(0, i)], seen = look(net, prefix);
    assert.equal(pass.words.join(""), display(prefix));
    assert.equal(pass.words.length, 5 + i);
    assert.deepEqual(pass.probs, seen.probs);
    assert.deepEqual(pass.att, seen.att);
    assert.equal(pass.next, net.vocab[seen.probs.indexOf(Math.max(...seen.probs))]);
    assert.ok(pass.stages.every(stage => stage.length === prefix.length * net.D));
    assert.ok(pass.att.every(a => a.length === net.H * prefix.length ** 2));
    const weights = attention(pass);
    assert.equal(weights.length, prefix.length);
    assert.ok(Math.abs(weights.reduce((a, b) => a + b, 0) - 1) < 1e-6);
  });
});

test("an independent fixed-budget lesson restores identical traces and cached scores without updates", () => {
  const run = lesson(), { net, split } = run;
  assert.throws(() => evaluator(run), /after training/);
  while (run.step < STEPS) run.learn();
  assert.throws(() => run.learn(), /finished/);
  assert.ok(split.test.every(word => run.samples(word) === 0));
  assert.equal(split.train.reduce((n, word) => n + run.samples(word), 0), BATCH * STEPS);
  const weights = structuredClone(net.w), before = [], after = [], disabled = [];
  assert.equal(display(generate(net, x, undefined, before)), "DEBA");
  const off = new Set(HEADS), on = new Set();
  assert.equal(display(generate(net, x, off, disabled)), "||||");
  assert.ok(disabled.every(pass => attention(pass).every(w => w === 0)));
  const check = evaluator(run);
  const partial = check(on, 31);
  assert.equal(partial.checked, 31);
  assert.equal(check(off, 7).checked, 7);
  assert.deepEqual(check(on, 0), partial);
  const complete = check(on);
  assert.equal(complete.hits, split.test.length);
  assert.equal(check(off).hits, 0);
  assert.deepEqual(check(on), complete);
  assert.equal(display(generate(net, x, on, after)), "DEBA");
  assert.deepEqual(after, before);
  assert.equal(run.step, STEPS);
  assert.deepEqual(weights, net.w);
});

test("passage training stops at the cap and requires a good loss for an early stop", () => {
  assert.equal(MAX_STEPS, 600);
  assert.equal(passageDone(599, .96, .1), false);
  assert.equal(passageDone(600, .96, .1), true);
  assert.equal(passageDone(20, 1, .3), false);
  assert.equal(passageDone(20, 1, .1), true);
  assert.equal(passageDone(0, 1, null), false);
});
