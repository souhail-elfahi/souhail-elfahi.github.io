// What a visitor would see: apply the site's grounded verifier to the engine's raw answers on the Elfy transfer set.
//   node tools/elfy/v2/product_eval.mjs <eval-name>
// shown        the verifier accepted the network's answer (otherwise the written card is shown, as today)
// shownRight   accepted and meets every `need` criterion of the frozen case
// shownWrong   accepted but misses a criterion: the failure that reaches a visitor
import { grounded } from "../../../src/llm/voice/policy.ts";
import { readFileSync as read } from "node:fs";
const name = process.argv[2], set = process.argv[3] ?? "elfy";
const d = JSON.parse(read(new URL(`../../../../elfy-runs/v2/eval/${name}.json`, import.meta.url), "utf8"));
for (const mode of ["raw", "deploy"]) {
  const tally = { en: [0, 0, 0, 0], fr: [0, 0, 0, 0] }, wrong = [];
  for (const c of d.sets[set].filter(c => c.answerable !== false)) {
    const text = c[mode].text, notes = c.history[0].replace(/^Notes:\n/, "").split("\n\nQuestion: ")[0];
    const shown = grounded(text, { history: [c.q], lang: c.lang, creative: false, long: false, identity: false, notes, question: c.q });
    const right = c.need.every(r => new RegExp(r, "i").test(text));
    const t = tally[c.lang];
    t[0]++; t[1] += shown; t[2] += shown && right; t[3] += shown && !right;
    if (shown && !right) wrong.push(c.q + " => " + text);
  }
  const f = ([n, s, r, w]) => `shown ${s}/${n}, right ${r}, wrong ${w}`;
  console.log(name, set, mode, "EN", f(tally.en), "| FR", f(tally.fr));
  for (const w of wrong) console.log("   WRONG", w.slice(0, 200));
}
