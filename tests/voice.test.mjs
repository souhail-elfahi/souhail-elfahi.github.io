import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { answer } from "../src/llm/answer.ts";
import { loadReader } from "../src/llm/reader.ts";
import { forVoice } from "../src/llm/voice/route.ts";
import { open } from "../src/llm/voice/engine.js";

const net = loadReader(new Uint8Array(readFileSync(new URL("../src/llm/elfy.bin", import.meta.url))));
const voiced = q => forVoice(q, answer(q, net));

test("questions about Souhail, sums and private matters never reach the generative model", () => {
  for (const q of ["Who is Souhail?", "Why should we hire Souhail?", "What are Souhail's strengths?", "Would Souhail be a good fit for a bank?",
    "Does Souhail know Java?", "Did Souhail work at Google?", "Is he married?", "What is his salary expectation?", "Tell me about the insurance project",
    "What did he think of the last election?", "What experience does he have?", "What is 250 plus 480?", "What is machine learning?", "salam, labas?", "bslama", "Write about Souhail"])
    assert.equal(voiced(q), false, q);
});

test("small talk, stories and general questions go to her own model", () => {
  for (const q of ["Hi", "Tell me a joke", "Tell me a story about a dragon", "Who are you?", "salam, kidayr?", "Why do you have pointy ears?", "How do I learn Python?", "chkoun nta?", "Quiz me", "Write an email to thank Sara", "Tell me the answer"])
    assert.equal(voiced(q), true, q);
});

test("recruiter questions get written answers", () => {
  for (const q of ["What are Souhail's strengths?", "What are Souhail's ambitions?", "Give me a pitch for Souhail.", "Would Souhail be a good fit for a bank?"])
    assert.deepEqual(answer(q, net).details, ["recruiter"], q);
});

test("the shipped model loads, answers, and reports how sure it is", () => {
  const parts = ["a", "b"].map(n => readFileSync(new URL(`../src/llm/voice/elfy-${n}.bin`, import.meta.url)));
  for (const part of parts) assert.ok(part.length < 25 * 2 ** 20, "Cloudflare refuses files over 25 MiB");
  const whole = new Uint8Array(Buffer.concat(parts));
  const pieces = [...open(whole.buffer).reply(["Hi"], { temperature: 0, n: 30 })];
  assert.ok(pieces.at(-1).text.length > 3);
  assert.ok(pieces.every(p => p.sure <= 0));
});
