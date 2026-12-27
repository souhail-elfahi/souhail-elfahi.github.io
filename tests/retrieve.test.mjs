import test from "node:test";
import assert from "node:assert/strict";
import { search, focusGap, terms } from "../src/llm/retrieve.ts";

test("thesaurus folds synonyms across languages", () => {
  assert.deepEqual(terms("claim severity"), terms("claim cost"));
  assert.ok(terms("Quelle fréquence de sinistres ?").includes("frequency"));
});

test("sentence retrieval finds facts the regex resolver missed", () => {
  assert.match(search("How was claim frequency modelled versus claim severity?", "en").text, /Poisson.*Gamma/);
  assert.match(search("Which baseline knew the true variables in the thesis?", "en").text, /oracle/);
  assert.match(search("Quelles alertes envoie StageHunt ?", "fr").text, /Telegram/);
});

test("a named project keeps retrieval inside that project", () => {
  assert.equal(search("How many test files does StageHunt have?", "en").id, "stagehunt");
});

test("focus gate refuses attributes the evidence never states", () => {
  const internship = "In August 2024 he interned at Société Générale Assurances in Rabat.";
  assert.equal(focusGap("Who was his internship manager?", internship), "manager");
  assert.equal(focusGap("Which bank hired him after the internship?", internship), "employer");
  assert.equal(focusGap("Has he worked at Google?", "If Google Sheets goes down, offers wait on disk."), "employer");
  assert.equal(focusGap("What did Souhail actually do at Société Générale Assurances?", internship), undefined);
  assert.equal(focusGap("Can I get his email address?", "You can reach Souhail by email."), undefined);
  assert.equal(focusGap("Which professor supervised the M1 thesis?", "This comes from his M1 thesis."), "manager");
});
