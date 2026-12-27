import test from "node:test";
import assert from "node:assert/strict";
import { grounded } from "../src/llm/voice/policy.ts";
const notes = "P value: Under the null hypothesis and the test assumptions, a p-value is the probability of a test statistic at least as extreme as the one observed.";
const p = (lang, question) => ({ history: [question], lang, creative: false, long: false, identity: false, notes, question });

test("accepts a faithful restatement of the notes", () => {
  assert.ok(grounded("Under the null hypothesis and the test assumptions, a p-value is the probability of a test statistic at least as extreme as the one observed.", p("en", "What is a p-value?")));
});
test("rejects fluent corruption, new numbers, abstentions, wrong language and loops", () => {
  assert.ok(!grounded("A p-value is the probability of a test statistic at least as extreme as the one true.", p("en", "What is a p-value?")));
  assert.ok(!grounded("A p-value is the probability of a test statistic, about 5% of the time.", p("en", "What is a p-value?")));
  assert.ok(!grounded("My notes don't cover that, so I won't guess.", p("en", "What is a p-value?")));
  assert.ok(!grounded("Under the null hypothesis and the test assumptions, a p-value is the probability.", p("fr", "C'est quoi une p-valeur ?")));
  assert.ok(!grounded("a p-value is the probability of a test a p-value is the probability of a test.", p("en", "What is a p-value?")));
});
