// The right note for a question about Souhail or Elfy, and no note for anything else.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { answer } from "../src/llm/answer.ts";
import { loadReader, readQuestion } from "../src/llm/reader.ts";
const net = loadReader(readFileSync(new URL("../src/llm/elfy.bin", import.meta.url)));

const notes = JSON.parse(readFileSync(new URL("../src/llm/notes.json", import.meta.url), "utf8"));
const ids = q => answer(q, net).found.map(n => n.id);

const about = {
  "hello": ["hi", "Hello!", "yo", "salam", "what's up?", "What’s up Elfy?"],
  "thanks": ["thanks", "Thank you!", "shukran bzaf"],
  "elfy": ["Who are you?", "What is your name?", "Are you ChatGPT?", "What is Elfy?", "How many parameters do you have?", "Who made you?", "What is Souhail working on right now?", "chkoun nta?", "chno smitek?"],
  "about": ["Who is Souhail?", "Tell me about him.", "What's his background?", "chkoun howa Souhail?"],
  "education": ["What do you study, Souhail?", "Where did he go to university?", "Does he have a master's degree?", "fin kay9ra Souhail?"],
  "experience": ["What experience does he have?", "Has he done an internship?", "Where has he worked?"],
  "skills": ["What are his skills?", "Does he know Python?", "Which tools does he use?", "What is his tech stack?", "chno kay3ref Souhail?"],
  "contact": ["How can I contact him?", "Is there a CV?", "What's his email?", "GitHub?", "kifach nttasl bih?"],
  "interests": ["Does he have hobbies?", "What does he do in his free time?"],
  "insurance-pricing": ["Tell me about the insurance project.", "How much should the insurance cost?", "3awd lia 3la projet dyal assurance."],
  "lasso-ridge": ["What did you find about LASSO?", "Does LASSO pick the right variables?", "chno lqiti f LASSO?"],
  "stagehunt": ["What is StageHunt?", "How do you find duplicate job offers?", "chno howa StageHunt?"],
  "train": ["Can I train a model?", "Can I teach it something?", "kifach n9erri chi modèle?"],
  "live-transformer": ["What is the live transformer?", "Can I see attention working?", "kifach khddam l'attention li f site?"],
};

test("each question finds its note", () => {
  const errors = [];
  for (const [id, questions] of Object.entries(about)) for (const q of questions) {
    const found = ids(q);
    if (found.join() !== id) errors.push([q, id, found]);
  }
  assert.deepEqual(errors, []);
  for (const q of ["What are your projects?", "What has Souhail built?", "Show me his work"]) assert.ok(answer(q, net).list, q);
});

test("questions the notes can't answer get no note", () => {
  for (const q of ["What is the name of my dog?", "What is Souhail's salary?", "What is Souhail's phone number?", "Where does Souhail live, the exact address?",
    "What are Souhail's personal plans for next year?", "What was the weather in Lille 500 years ago?", "chkoun ghadi yrbe7 lmatch ghedda?", "Who will win the next World Cup?",
    "What did my teacher say yesterday?", "ch7al f jibi daba?", "hi, what is his salary?"]) assert.deepEqual(ids(q), [], q);
});

test("the answer comes in the language of the question", () => {
  for (const q of ["salam", "chno howa StageHunt?", "3afak", "chkoun nta?"]) assert.equal(answer(q, net).lang, "darija", q);
  for (const q of ["What is StageHunt?", "Is it the 3rd project?", "Is 5% meaningful in 2026?", "yo"]) assert.equal(answer(q, net).lang, "en", q);
});

test("each topic button finds its own note, in all three languages", () => {
  for (const n of notes.filter(n => n.ask)) for (const lang of ["en", "darija", "fr"]) {
    const a = answer(n.ask[lang], net);
    assert.deepEqual([a.lang, ...a.found.map(f => f.id)], [lang, n.id], n.ask[lang]);
  }
});

test("no answer passes the lab model off as Elfy or claims a finished model", () => {
  const elfy = notes.find(n => n.id === "elfy");
  // Stage 1 of the 500M ran on Kaggle (checkpoint at step 20,535 of 61,035), so "a proposal" is no longer true; it is still unfinished.
  assert.match(elfy.en, /500M successor is in training and isn’t finished yet/);
  assert.doesNotMatch(JSON.stringify(elfy), /unfinished|is training|en cours d’entraînement|mazal kayt3ellem/);
  assert.match(elfy.en, /different, much smaller transformer/);
});

test("the quantized browser reader matches PyTorch and every weight is counted", () => {
  const refs = JSON.parse(readFileSync(new URL("./elfy-reference.json", import.meta.url), "utf8"));
  assert.equal(net.params, 1000361);
  assert.equal(net.params, Object.values(net.w).reduce((n, v) => n + v.length, 0));
  for (const [q, ref] of Object.entries(refs)) {
    const { logits, att, stages } = readQuestion(net, q);
    assert.equal(logits.length, ref.length);
    assert.ok(logits.every((v, i) => Math.abs(v - ref[i]) < .0001), q);
    assert.equal(att.length, 3);
    assert.equal(stages.length, 4);
  }
  assert.throws(() => loadReader(new Uint8Array(12)), /Incomplete/);
});

test("the homepage comparison gives a grounded contrast and keeps both projects through arithmetic", () => {
  for (const [q, lang] of [["Compare LASSO and StageHunt.", "en"], ["StageHunt vs LASSO", "en"],
    ["Comparez StageHunt et LASSO.", "fr"], ["9aren StageHunt w LASSO", "darija"]]) {
    const compared = answer(q, net);
    assert.equal(compared.lang, lang);
    assert.deepEqual(compared.context.topics.slice().sort(), ["lasso-ridge", "stagehunt"]);
    assert.deepEqual(compared.details, ["compare"]);
    assert.equal(compared.replies.length, 1);
    assert.match(compared.replies[0].text, /LASSO.*3\s*%.*9\s*%.*StageHunt/);
    assert.deepEqual(compared.replies[0].links.map(l => l.url), ["/projects/lasso-ridge/", "/projects/stagehunt/"]);
  }
  const compared = answer("Compare LASSO and StageHunt.", net);
  const amount = answer("what's 72+98", net, compared.context);
  assert.equal(amount.replies[0].text, "Calculator · 72+98 = 170");
  assert.deepEqual(amount.found, []);
  assert.equal(amount.trace, null);
  assert.deepEqual(amount.context, compared.context);

  const tools = answer("Which tools?", net, amount.context);
  assert.deepEqual(tools.details, ["tools", "tools"]);
  const result = tools.replies.map(r => r.text).join(" ");
  assert.match(result, /glmnet/);
  assert.match(result, /Python/);
  assert.deepEqual(answer("Limitations?", net, tools.context).details, ["limit", "limit"]);
});

test("Elfy calculates basic expressions and declines malformed or unsupported operations", () => {
  for (const [q, result] of [["2 + 3 * (4 − 6)", "-4"], ["(−3 + 5) × 4 ÷ .5", "16"], ["2 x 3", "6"],
    ["What is 72 plus 98?", "170"], ["Calcule 0,1 + 0,2", "0,3"], ["ch7al 72+98?", "170"]]) {
    const response = answer(q, net);
    assert.match(response.replies[0].text, /^Calculat(?:or|rice) · /, q);
    assert.equal(response.replies[0].text.split(" = ").at(-1), result, q);
  }
  for (const q of ["8/0", "1/(1/0)", "2 + (3", "2 ^ 3", "2**3", "sqrt(16)", "2+alert(1)", "2+2=5"]) {
    const response = answer(q, net);
    assert.match(response.replies[0].text, /^Calculator · I can’t evaluate/, q);
    assert.equal(response.trace, null);
  }
});

test("insurance follow-ups calculate a scenario from published endpoints", () => {
  const start = answer("Missing claims?", net);
  const amount = answer("8/0", net, start.context);
  const mid = answer("What if they cost 50%?", net, amount.context);
  assert.deepEqual(mid.details, ["scenario"]);
  assert.match(mid.replies[0].text, /198.*467/);
  assert.ok(!answer("What if they cost 150%?", net, start.context).details.includes("scenario"));
  assert.ok(!answer("What if they cost 50%?", net).details.includes("scenario"));
  assert.equal(answer("How does this 3D model work?", net).lang, "en");
});
