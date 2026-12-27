// Reusable portfolio retrieval: BM25 over every published fact sentence, with a small bilingual domain thesaurus,
// plus a "focus" check that refuses to answer when the question asks for an attribute the evidence never states.
// Nothing here writes facts: it only chooses among passages in facts.ts and notes.json.
import { facts, type Lang } from "./facts.ts";
import notes from "./notes.json" with { type: "json" };

export type Hit = { id: string; facet: string; text: string; score: number; second: number; sameProject: boolean; matched: number };

const fold = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/[’']/g, " ");
const STOP = new Set(("a an the of to in on at for and or is are was were be been do does did what which who whom whose how why when where " +
  "his he him souhail elfahi s it its this that these those with by from as about into than then there can could would should will " +
  "me my i you your we our they their them any some much many tell give show please also just get got has have had " +
  "le la les un une des du de d l et ou est sont a au aux en dans sur pour par que qui quoi quel quelle quels quelles comment pourquoi " +
  "combien ou il lui ses son sa ce cet cette ces on se ne pas t moi mon ma tu te fait faire avec").split(" "));
// Canonical concept for words that people use for the same thing. Both languages map to one key.
const THESAURUS: Record<string, string[]> = {
  severity: ["severity", "severite", "gravite", "cost", "costs", "cout", "couts", "gamma", "amount", "amounts", "montant"],
  frequency: ["frequency", "frequence", "often", "poisson", "rate"],
  young: ["young", "jeunes", "jeune", "aged", "age", "18", "25", "novice"],
  risk: ["risk", "risks", "riskier", "risky", "risque", "risques"],
  baseline: ["baseline", "benchmark", "oracle", "reference"],
  check: ["checked", "check", "verified", "verify", "validated", "validate", "against", "verifiee", "verifie", "compared", "glmnet"],
  simulation: ["simulation", "simulations", "simulated", "simulee", "monte", "carlo", "samples", "echantillons"],
  premium: ["premium", "premiums", "prime", "primes", "price", "prices", "pricing", "tarif", "tarification"],
  missing: ["missing", "lack", "lacks", "without", "manquant", "manquants", "sans"],
  listing: ["listing", "listings", "offers", "offer", "offres", "annonces", "positions", "postings", "jobs"],
  source: ["source", "sources", "sites", "where", "linkedin", "indeed", "boards"],
  alert: ["alert", "alerts", "alertes", "notification", "notifications", "notify", "telegram"],
  test: ["tests", "test", "testing", "pytest"],
  apply: ["apply", "applies", "application", "applications", "candidature", "candidatures", "postule", "send", "sends"],
  rank: ["rank", "ranked", "ranking", "ranks", "score", "scores", "scored", "note", "classe", "classement", "gini"],
  select: ["selection", "select", "selects", "picked", "pick", "recovered", "recover", "retrouve", "exact", "exactly"],
  study: ["study", "studying", "studies", "degree", "master", "m1", "m2", "etudie", "etudes", "diplome", "formation"],
  university: ["university", "universite", "lille", "school", "attend"],
  internship: ["internship", "interned", "stage", "intern"],
  tool: ["tools", "tool", "outils", "framework", "frameworks", "stack", "pytorch", "dbt", "duckdb"],
  language: ["languages", "language", "langages", "python", "sql"],
  windows: ["windows", "operating", "os", "systeme"],
  terms: ["terms", "allowed", "legal", "conditions", "scraping", "permitted"],
  interest: ["interests", "interest", "curious", "hobby", "hobbies", "outside", "beyond", "quantum", "reads"],
  ridge: ["ridge", "l2"], lasso: ["lasso", "l1"], glm: ["glm", "glms"],
  car: ["car", "cars", "vehicle", "vehicles", "vehicules", "automobile", "automobiles", "motor", "policies", "polices", "contrats"],
  new: ["new", "brand", "neufs", "neuf"],
  dataset: ["dataset", "data", "fremtpl2", "donnees"],
  model: ["model", "models", "modelled", "modeled", "modelling", "modeling", "modele", "modeles", "modelise"],
};
const canon = new Map<string, string>();
for (const [key, words] of Object.entries(THESAURUS)) for (const w of words) canon.set(w, key);
const stem = (w: string) => w.length > 4 ? w.replace(/(ies|es|s)$/, "") : w;
export function terms(s: string): string[] {
  const out: string[] = [];
  for (const w of fold(s).match(/[a-z0-9]+(?:\.[0-9]+)?/g) ?? []) {
    if (STOP.has(w)) continue;
    out.push(canon.get(w) ?? stem(w));
  }
  return out;
}

type Doc = { id: string; facet: string; lang: "en" | "fr"; text: string; bag: Map<string, number>; len: number };
const docs: Doc[] = [];
const add = (id: string, facet: string, lang: "en" | "fr", text: string) => {
  const t = terms(text), bag = new Map<string, number>();
  for (const w of t) bag.set(w, (bag.get(w) ?? 0) + 1);
  docs.push({ id, facet, lang, text, bag, len: t.length });
};
for (const [id, group] of Object.entries(facts)) for (const [facet, p] of Object.entries(group)) { add(id, facet, "en", p.en); add(id, facet, "fr", p.fr); }
for (const n of notes as { id: string; title: string; en: string; fr: string }[])
  if (n.title && !["elfy", "train", "contact", "live-transformer"].includes(n.id)) { add(n.id, "note", "en", n.en); add(n.id, "note", "fr", n.fr); }
const df = new Map<string, number>();
for (const d of docs) for (const w of d.bag.keys()) df.set(w, (df.get(w) ?? 0) + 1);
const avg = docs.reduce((s, d) => s + d.len, 0) / docs.length;
const idf = (w: string) => Math.log(1 + (docs.length - (df.get(w) ?? 0) + .5) / ((df.get(w) ?? 0) + .5));
// Names that identify a project, so a question about StageHunt never lands on insurance text.
const PROJECT: Record<string, RegExp> = {
  "insurance-pricing": /\b(?:insurance|assurance|pricing|tarification|fremtpl2|claims?|sinistres?|premiums?|primes?|drivers?|conducteurs)\b/,
  "lasso-ridge": /\b(?:lasso|ridge|thesis|these|memoire|monte carlo|simulations?|oracle|glmnet)\b/,
  stagehunt: /\b(?:stagehunt|listings?|annonces|offres?|internship (?:bot|tool|tracker))\b/,
};

export function search(question: string, lang: Lang, scope?: string): Hit | undefined {
  const q = [...new Set(terms(question))];
  if (!q.length) return;
  const want = lang === "fr" ? "fr" : "en";
  const named = Object.keys(PROJECT).filter(id => PROJECT[id].test(fold(question)));
  const scored = docs.filter(d => d.lang === want).map(d => {
    let s = 0, matched = 0;
    for (const w of q) {
      const f = d.bag.get(w);
      if (f) { s += idf(w) * f * 2.2 / (f + 1.2 * (.25 + .75 * d.len / avg)); matched++; }
    }
    if (named.length && !named.includes(d.id)) s *= .35;
    if (!named.length && scope && d.id === scope) s *= 1.25;
    return { d, s, matched };
  }).sort((a, b) => b.s - a.s);
  const [best, next] = scored;
  if (!best || best.s <= 0) return;
  return { id: best.d.id, facet: best.d.facet, text: best.d.text, score: best.s, second: next?.s ?? 0, sameProject: next?.d.id === best.d.id, matched: best.matched };
}

// Attributes people ask about that the portfolio may simply not publish. If the question asks for one of these
// and the chosen evidence never mentions it, the honest answer is that the portfolio does not say.
const ATTRIBUTES: Record<string, RegExp> = {
  manager: /\b(?:manager|managers|supervisor|supervised|tutor|boss|mentor|encadrant|maitre de stage|responsable|tuteur)\b/,
  advisor: /\b(?:advisor|adviser|professor|directeur de (?:these|memoire)|promoteur)\b/,
  salary: /\b(?:salary|salaire|pay|paid|wage|remuneration|compensation|charges?|per hour|hourly|day rate|tjm|tarif journalier)\b/,
  users: /\b(?:users|utilisateurs|signups|signed up|customers|clients|downloads|stars|followers)\b/,
  metric: /\b(?:auc|accuracy|f1|rmse|precision score|recall score|exactitude)\b/,
  venue: /\b(?:journal|revue|conference|neurips|icml|published|publiee|publie|publication)\b/,
  grade: /\b(?:grade|grades|note|gpa|mention|score on|gmat|gre|toefl|bac|class rank|top of (?:his |the )?class|valedictorian|ranked first|major de promo)\b/,
  employer: /\b(?:hired|employ\w*|embauche|recrute|worked (?:at|for)|travaille chez|job at|work at)\b/,
  money: /\b(?:saved|save|economis\w*|revenue|profit|budget|money|argent|euros?|dollars?)\b/,
  people: /\b(?:people|team|employees|personnes|equipe|staff)\b/,
  funding: /\b(?:funded|funding|financ\w*|grant|sponsor\w*)\b/,
  personal: /\b(?:married|marie|age|old|address|adresse|phone|telephone|visa|licence|license|permis|nationality|religion)\b/,
  award: /\b(?:award|prize|prix|won|win|gagne|medal|hackathons?|competition|kaggle)\b/,
  degree: /\b(?:phd|doctorat|doctorate)\b/,
};
// Evidence vocabulary that genuinely answers each attribute.
const COVER: Record<string, RegExp> = {
  manager: /\b(?:manager|supervis|tutor|mentor|encadr|maitre de stage)/, advisor: /\b(?:advisor|professor|supervis|directeur)/,
  salary: /\b(?:salary|salaire|pay)\b/, users: /\b(?:users|utilisateurs|customers?|clients?|downloads|stars)\b/,
  metric: /\b(?:auc|accuracy|f1|rmse)\b/, venue: /\b(?:journal|revue|conference|published in|publie dans)\b/,
  grade: /\b(?:grade|gpa|mention|gmat|note)\b/, employer: /\b(?:hired|employ|embauch|recrut)/,
  money: /\b(?:saved|economis|revenue|profit|budget)/, people: /\b(?:people|team|employees|equipe)\b/,
  funding: /\b(?:funded|funding|financ|grant)/, personal: /\b(?:married|address|phone|visa|licence|nationality)\b/,
  award: /\b(?:award|prize|prix|medal|won)\b/, degree: /\b(?:phd|doctorat|doctorate)\b/,
};
export function focusGap(question: string, evidence: string): string | undefined {
  const q = fold(question).replace(/\be ?mail address(?:es)?\b/g, "email"), e = fold(evidence);
  for (const [name, asks] of Object.entries(ATTRIBUTES)) {
    if (!asks.test(q)) continue;
    // "pay" in "pay attention", "score" of StageHunt, a "note" of the offer: only count the attribute when the
    // question is about a person or project, which every caller guarantees, and the evidence does not cover it.
    if (!COVER[name].test(e)) return name;
  }
  // "Has he worked at Google?" must not be answered by "Google Sheets": a named employer has to appear on its own.
  const company = question.match(/\b(?:at|for|chez)\s+(\p{Lu}[\p{L}\d&.-]*(?:\s+\p{Lu}[\p{L}\d&.-]*)*)/u)?.[1];
  if (company && !/^(?:Soci[eé]t[eé]|SG|Lille|Universit)/u.test(company)) {
    const own = new RegExp("\\b" + fold(company).replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b(?!\\s+(?:sheets|docs|drive|cloud))");
    if (!own.test(e)) return "employer";
  }
}
