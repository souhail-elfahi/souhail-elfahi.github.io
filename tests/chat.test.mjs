// The right note for a question about Souhail or Elfy, and no note for anything else.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { answer } from "../src/llm/answer.ts";

const notes = JSON.parse(readFileSync(new URL("../src/llm/notes.json", import.meta.url), "utf8"));
const ids = q => answer(q, notes).found.map(n => n.id);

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
  "pay-gap": ["Is a 5% pay gap in a small team meaningful?", "Tell me about the pay gap study.", "chno hiya l7kaya dyal far9 f lkhelsa?"],
  "stagehunt": ["What is StageHunt?", "How do you find duplicate job offers?", "chno howa StageHunt?"],
  "train": ["Can I train a model?", "Can I teach it something?", "kifach n9erri chi modèle?"],
  "live-transformer": ["What is the live transformer?", "Can I see attention working?", "kifach khddam l'attention li f site?"],
};

test("each question finds its note", () => {
  for (const [id, questions] of Object.entries(about)) for (const q of questions) assert.deepEqual(ids(q), [id], q);
  for (const q of ["What are your projects?", "What has Souhail built?", "Show me his work"]) assert.ok(answer(q, notes).list, q);
});

test("questions the notes can't answer get no note", () => {
  for (const q of ["What is the name of my dog?", "What is Souhail's salary?", "What is Souhail's phone number?", "Where does Souhail live, the exact address?",
    "What are Souhail's personal plans for next year?", "What was the weather in Lille 500 years ago?", "chkoun ghadi yrbe7 lmatch ghedda?", "Who will win the next World Cup?",
    "What did my teacher say yesterday?", "ch7al f jibi daba?", "hi, what is his salary?"]) assert.deepEqual(ids(q), [], q);
});

test("the answer comes in the language of the question", () => {
  for (const q of ["salam", "chno howa StageHunt?", "3afak", "chkoun nta?"]) assert.equal(answer(q, notes).lang, "darija", q);
  for (const q of ["What is StageHunt?", "Is it the 3rd project?", "Is a 5% pay gap meaningful in 2026?", "yo"]) assert.equal(answer(q, notes).lang, "en", q);
});

test("each topic button finds its own note, in both languages", () => {
  for (const n of notes.filter(n => n.ask)) for (const lang of ["en", "darija"]) {
    const a = answer(n.ask[lang], notes);
    assert.deepEqual([a.lang, ...a.found.map(f => f.id)], [lang, n.id], n.ask[lang]);
  }
});

test("no answer passes the lab model off as Elfy or claims a finished model", () => {
  const elfy = notes.find(n => n.id === "elfy");
  assert.match(elfy.en, /Training isn't finished/);
  assert.match(elfy.en, /different, much smaller transformer/);
});
