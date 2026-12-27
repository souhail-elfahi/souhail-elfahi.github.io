// Frozen pre-upgrade matcher (1ec022a), bare neural predictions, and shipped chat.
// Full topic set must match. A correct rejection counts only for an unknown prompt.
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { answer } from "../src/llm/answer.ts";
import { loadReader, readQuestion } from "../src/llm/reader.ts";
const read = name => readFileSync(new URL("../" + name, import.meta.url));
const examples = JSON.parse(read("model/elfy/eval.json"));
const patterns = JSON.parse(read("model/elfy/baseline.json"));
const bytes = read("src/llm/elfy.bin"), net = loadReader(bytes);
function baseline(q) {
  q = q.toLowerCase().replace(/’/g, "'").normalize("NFD").replace(/\p{M}/gu, "");
  let ids = Object.keys(patterns).filter(id => new RegExp(patterns[id]).test(q));
  if (ids.length > 1) ids = ids.filter(id => id !== "about");
  if (!ids.length && /\bprojects?\b|\bprojets?\b|\bportfolio\b|\b(your|his) work\b|\bmashari3\b|\b(has|did) (he|souhail|you) (built|build|made|make)\b/.test(q)) ids.push("list");
  return ids.slice(0, 2);
}
const topics = ids => ids.slice().sort().join(" ") || "unknown";
const times = [], counts = {};
function record(name, correct) {
  const c = counts[name] ??= { right: 0, n: 0 };
  c.n++;
  c.right += +correct;
}
for (const [q, expected, facet, lang = "en"] of examples) {
  const old = topics(baseline(q));
  const { scores } = readQuestion(net, q);
  const raw = scores.unknown > .5 ? "unknown" : topics([...Object.keys(patterns), "list"].filter(id => scores[id] >= .65));
  const t = performance.now();
  const result = answer(q, net);
  times.push(performance.now() - t);
  const got = result.list ? "list" : topics(result.found.map(n => n.id));
  const match = got === expected, kind = expected === "unknown" ? "unknowns" : "in scope";
  for (const [label, correct] of [["old", old === expected], ["network", raw === expected], ["chat", match]]) {
    record(label + " topics", correct);
    record(label + " " + kind, correct);
  }
  record("language", result.lang === lang);
  if (facet) record("chat topic + requested detail", match && result.details.includes(facet));
  if (!match || (facet && !result.details.includes(facet)) || lang !== result.lang)
    console.log("Miss", { q, expected, facet, got, details: result.details, lang: result.lang });
}
for (const [name, { right, n }] of Object.entries(counts)) console.log(name, right + "/" + n);
times.sort((a, b) => a-b);
console.log({ bytes: bytes.length, gzip: gzipSync(bytes).length, medianMs: times[Math.floor(times.length/2)].toFixed(1), p95Ms: times[Math.floor(times.length*.95)].toFixed(1) });
