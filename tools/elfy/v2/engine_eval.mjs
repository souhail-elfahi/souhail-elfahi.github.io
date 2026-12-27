// Final v2 evaluation through the SAME JavaScript engine the browser runs, on int8 exports.
//   node tools/elfy/v2/engine_eval.mjs <run-name> [combined.bin]      (no .bin = the deployed original shards)
// Writes ../elfy-runs/v2/eval/<run-name>.json (refuses to overwrite). Score it with score_eval.py.
// Two decoding modes, reported separately:
//   raw    greedy, no repetition penalty: the network's own most likely answer
//   deploy the site's settings (temperature .18, top-k 30, penalty 1.15) with a fixed seed per case
import { open } from "../../../src/llm/voice/engine.js";
import { createHash } from "node:crypto";
import { readFileSync as read, writeFileSync as save, mkdirSync, existsSync } from "node:fs";

const [name, file] = process.argv.slice(2);
const here = new URL(".", import.meta.url);
const site = new URL("../../../", here), runs = new URL("../elfy-runs/v2/", site), accept = new URL("../elfy-acceptance/", site);
const out = new URL(`eval/${name}.json`, runs);
if (existsSync(out)) throw Error(`${out.pathname} exists; pick a new name`);
mkdirSync(new URL("eval/", runs), { recursive: true });
const bytes = file ? read(file) : Buffer.concat(["a", "b"].map(x => read(new URL(`src/llm/voice/elfy-${x}.bin`, site))));
const net = open(new Uint8Array(bytes).buffer);
const sha = x => createHash("sha256").update(x).digest("hex");

// Wiki test split: fixed subsample (80 en + 80 fr), articles never trained on.
const test = read(new URL("data/test.jsonl", runs), "utf8").trim().split("\n").map(JSON.parse);
const pick = (lang, n) => test.filter(r => r.lang === lang).filter((_, i) => i % 3 === 0).slice(0, n);
const wiki = [...pick("en", 80), ...pick("fr", 80)];

// Elfy transfer set: hand-written questions over Elfy's own cards (never in any v2 training data).
const g = JSON.parse(read(new URL("v2/grounded-elfy.json", accept), "utf8"));
const llm = new URL("src/llm/", site);
const FR = { overfit: "Surapprentissage", ml: "Apprentissage automatique", p: "P-valeur", attention: "Attention", ovb: "Biais de variable omise",
  iv: "Variables instrumentales", leak: "Fuite de données", bp: "Rétropropagation", cv: "Validation croisée", sql: "GROUP BY et HAVING",
  set: "Ensemble Python", etl: "ETL", regularization: "Régularisation", ridgeTheory: "Régression ridge", lassoTheory: "LASSO",
  ci: "Intervalle de confiance", ols: "Moindres carrés ordinaires", pr: "Précision et rappel", imbalance: "Classes déséquilibrées",
  dl: "Apprentissage profond", transformerTheory: "Transformer" };
const cards = {};
for (const f of ["lessons.json", "extra-lessons.json"])
  for (const c of JSON.parse(read(new URL(f, llm), "utf8")))
    cards[c.id] = { title: { en: c.terms[0][0].toUpperCase() + c.terms[0].slice(1), fr: FR[c.id] }, en: c.en.join(" "), fr: c.fr.join(" ") };
for (const n of JSON.parse(read(new URL("notes.json", llm), "utf8")))
  cards[n.id] = { title: { en: n.title || n.id, fr: n.title || n.id }, en: n.en.replace("{params}", "1,000,361").replace("{email}", "his email"), fr: (n.fr ?? n.en).replace("{params}", "1 000 361").replace("{email}", "son e-mail") };
const elfy = g.cases.map((c, i) => {
  const items = c.cards.map(id => `${cards[id].title[c.lang]}: ${cards[id][c.lang]}`);
  if (i % 2) items.reverse(); // the relevant card is first or second, alternating
  const notes = "Notes:\n" + items.map((t, k) => `[${k + 1}] ${t}`).join("\n");
  return { ...c, history: [notes + "\n\nQuestion: " + c.q] };
});

// Added after the first results (not pre-registered): the production condition, where the site passes ONE retrieved card.
const elfy1 = g.cases.map(c => ({ ...c, history: [`Notes:\n[1] ${cards[c.cards[0]].title[c.lang]}: ${cards[c.cards[0]][c.lang]}\n\nQuestion: ${c.q}`] }));
// Ungrounded probes: the two earlier raw suites, unchanged, to detect forgetting.
const voice = JSON.parse(read(new URL("voice-tests.json", accept), "utf8")).map(v => ({ q: v.text, accept: v.accept, history: [v.text] }));
const anchor = JSON.parse(read(new URL("docs/elfy/anchor.json", site), "utf8")).map(v => ({ ...v, q: v.history[0] }));

function run(history, mode, seedBase) {
  let seed = seedBase, text = "", tokens = 0;
  const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
  const opts = mode === "raw" ? { n: 90, temperature: 0, penalty: 1 } : { n: 90, temperature: .18, topK: 30, penalty: 1.15, random };
  for (const p of net.reply(history, opts)) { text = p.text; tokens++; }
  return { text, tokens };
}
const result = { name, weights: sha(bytes), suite: sha(read(new URL("v2/grounded-elfy.json", accept))), started: new Date().toISOString(), sets: {} };
const t0 = performance.now();
const only = (process.env.SETS ?? "wiki,elfy,voice,anchor").split(",");
for (const [set, cases] of Object.entries({ wiki, elfy, elfy1, voice, anchor }).filter(([k]) => only.includes(k))) {
  result.sets[set] = cases.map((c, i) => {
    const r = { ...c, raw: run(c.history, "raw", 0), deploy: run(c.history, "deploy", 9137 + i) };
    return r;
  });
  console.log(set, cases.length, Math.round((performance.now() - t0) / 1000) + "s");
}
result.seconds = Math.round((performance.now() - t0) / 1000);
save(out, JSON.stringify(result, null, 1), { flag: "wx" });
