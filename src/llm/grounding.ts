// Independent topic probabilities cannot tell us whether the requested fact
// exists. Check the original words before adding any conversation context.
import { facts } from "./facts.ts";
import notes from "./notes.json" with { type: "json" };
import { words } from "./reader.ts";
import meta from "./reader.json" with { type: "json" };

const vocabulary = new Set(meta.vocab.filter(w => !w.startsWith("#")));
for (const token of words(JSON.stringify([facts, notes]))) vocabulary.add(token);
// Connectors and synonyms absent from the synthetic training questions.
for (const token of words([
  "actually also around based been best brief briefly compared comparing comparisons comfortable contains cover",
  "deal deals decides describe detect differences enough explain explanation gets happen handle handled help identify",
  "implemented including interesting kind large learned methods metrics most much often only per provide question",
  "rather really related represented run runs say search several short simple simply some something specifically",
  "such summarize summary these those through together top try understand various ways went whether whose within yet",
  "observations predictors datasets results limitations simulations accuracy parameters privacy leave local stored",
  "store save saved logs sent anywhere server servers online laptop linux macos mac windows os works support platforms",
  "architecture layers heads params fonctionne outils comment fait sont t il ecrit y faire peux peut expliquer",
  "over would could might become becomes answers answering please kindly quickly currently via thanks",
  "during after before in between considering inquiring interested curious bit ahold behalf little chatting way",
  "frequently refreshed refresh refreshes updated updates click button powered openai unknown possible",
  "educational academic university studies projects project information details sa specialite domaine envoyer",
  "par pour pouvez pourriez donner quelles comment marche parler stp svp daba kayn bghit",
  "quels comparer comparez donnees utilise utilisees elle parle moi khdam kaykhdem 9aren 7seb kay3ti 3ndo chkon chnou kifach",
].join(" "))) vocabulary.add(token);

// Only repair unrecognised tokens near distinctive portfolio names.
const names = ["stagehunt", "souhail", "lasso", "transformer", "insurance", "fremtpl2", "lightgbm"];
function near(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length !== b.length) return a.slice(i + +(a.length > b.length)) === b.slice(i + +(b.length > a.length));
  return a.slice(i + 1) === b.slice(i + 1) ||
    (a[i] === b[i+1] && a[i+1] === b[i] && a.slice(i+2) === b.slice(i+2));
}
export function normalize(question: string) {
  const clean = question.replace(/\bstage?[\s-]+hunt\b/gi, "stagehunt")
    .replace(/\b(does|did|do|is|was|could|can|would)n['’]t\b/gi, "$1 not")
    .replace(/\bI['’]m\b/gi, "I am").replace(/\bu\b/gi, "you").replace(/\bhe+y+\b/gi, "hey");
  return words(clean).map(w => vocabulary.has(w) ? w : names.find(name => near(w, name)) ?? w)
    .join(" ").replace(/\b(?:get ahold of|get hold of)\b/g, "reach");
}

const privateInfo = /\b(salary|phone|mobile|address|birthday|birth|born|private life|hourly rate|earn|paycheck|hire him (?:next|on|for)|book a|tickets?|private email|religion|parents|password|salaire|telephone|adresse (?:exacte|personnelle)|nationality|family|married|girlfriend|favorite|gpa|grades|personal plans|kayseken|kaychd|his age|souhail s age|how old|quel age|where does (?:souhail|he) live)\b/;
const unavailable = /\b(users?|downloads|revenue|customers?|funding|profits?|released|published|invented|stars?|bank|bitcoin|stocks?|quote|weather|news|president|capital|politics|football|basketball|joke|poem|recipe|song|forecast|ignore|system prompt|translate|tomorrow|train station|train to|how many people|how many (?:job |internship )?(?:offers|listings|postings)|(?:when|what year) (?:was|did).*(?:built|created|made|build|create)|(?:write|make|teach) (?:me |a |some )*(?:python|code|function|script|app|game))\b/;
const unrelatedConcepts = /^(?:what is|what s|explain|define|c est quoi) (?:an? )?(?:python|sql|github|google|linkedin|chatgpt|data science|quantum computing)$/;
export const privateQuestion = (q: string) => privateInfo.test(q.replace(/\b(?:e ?mail|mail) address\b/g, "email"));

export function unsupported(q: string, scenario: boolean, anchored: boolean) {
  if (!q || unavailable.test(q) || unrelatedConcepts.test(q)) return true;
  if (/\b(how many (?:jobs|(?:job )?applications)|how much money|my (?:car )?insurance|(?:cost|price) of my)\b/.test(q)) return true;
  if (/\b(stagehunt|lasso|lab|elfy)\b/.test(q) && /\bfree\b/.test(q)) return true;
  if (privateQuestion(q)) return true;
  if (/\b(price|prices|costs?|pricing|prix|coute)\b/.test(q) &&
      /\b(stagehunt|lasso|ridge|elfy|lab|transformer)\b/.test(q) && !/\b(insurance|assurance)\b/.test(q)) return true;
  if (/\b(?:19|20)\d{2}\b/.test(q) && !/\b202[4-7]\b/.test(q)) return true;
  if (/\b\d+\b/.test(q) && !scenario && !/\b(202[4-7]|claims?|premium|drivers?|policies|vehicles?|cars?|insurance|assurance|sinistres?|gini|lasso|ridge|observations|variables|parameters?|parametres|layers?|heads?|lab|model|transformer|167|228|173|761|35264|604|million)\b/.test(q)) return true;
  // A named detail and a matching subject allow an unfamiliar modifier or
  // typo. A name alone is too weak (e.g. questions about someone's spouse).
  const tokens = q.split(" ");
  const unfamiliar = tokens.filter(w => !vocabulary.has(w) && !/^\d+$/.test(w));
  return unfamiliar.length > (anchored && tokens.length >= 4 ? Math.max(1, Math.floor(tokens.length / 6)) : 0);
}

export const compare = /\b(compare|contrast|difference|differences|different|differ|differs|vs|versus|comparer|comparez|comparaison|qaren|9aren|lfer9|lfar9)\b/;
const projectNames: Record<string, RegExp> = {
  "insurance-pricing": /\b(insurance|assurance|fremtpl2|tarification)\b/,
  "lasso-ridge": /\b(lasso|ridge|glmnet)\b/,
  stagehunt: /\bstagehunt\b/,
  "live-transformer": /\b(live transformer|lab|live model|transformeur)\b/,
};
export const projectMentions = (q: string) => Object.keys(projectNames).filter(id => projectNames[id].test(q));

const facets: Record<string, RegExp> = {
  tools: /\b(tools|technologies|tech stack|stack|software|libraries|frameworks|outils|sta3mel)\b/,
  limit: /\b(limits?|limitations?|weaknesses|downsides|caveats|drawbacks|risks|limites|risques|lmochkil)\b/,
  code: /\b(code|repo|repository|github|depot|lcode)\b/,
  data: /\b(datasets?|data sets?|inputs|donnees|sample size)\b/,
  evaluation: /\b(tests?(?! set)|tested|evaluation|metrics|verify|validated|verification)\b/,
  method: /\b(methods?|methodology|approach|methodes?|how (?:does|do) (?:it|they) work)\b/,
  result: /\b(results?|findings?|outcomes?|resultats?|natija)\b/,
};
export const explicitFacets = (q: string) => Object.keys(facets).filter(key => facets[key].test(q));

export const subjectCue = /\b(etudes|kay9ra|degrees?|education|university|skills|contact|email|stagehunt|internship|jobs?|offers?|lasso|ridge|insurance|assurance|policies|claims|lightgbm|gini|lab|transformer|attention|elfy)\b/;
export const detailCue = /\b(duplicates?|applications?|penalty|penalite|selection|variables|coefficients|bias|diagram|threads|tools|methods?|parameters?|limits?|limitations?|donnees|outils|etudes|kay9ra|studies|education|contact|email)\b/;

// Resolve exact quantities and terms that have a unique source passage.
// Other paraphrases and details are left to the trained reader.
export function specificPassage(q: string, prior: string[]): [string, string] | undefined {
  if (/\b(openai|chatgpt|gpt)\b/.test(q) && /\b(you|your|this|elfy|powered)\b/.test(q)) return ["elfy", "engine"];
  if (/\b(privacy|private|stored|servers?|leave|remember|sent|logs|save|send|my messages)\b/.test(q) &&
      /\b(chat|messages?|questions?|browser|elfy|my data|your data|conversations?)\b/.test(q)) return ["elfy", "privacy"];
  if (/\b(what can you do|how can you help|can you help me$|what can i ask|your (?:limits|limitations|capabilities)|elfy s limitations|que peux tu faire|you (?:do not|don t|dont) know|unknown questions)\b/.test(q)) return ["elfy", "limit"];
  if (/\b(answers me|answering me|chatbot|homepage|this chat|chatting)\b/.test(q) ||
      (/\b(elfy|you|your)\b/.test(q) && /\b(lab|parameters?|layers?|heads?|architecture|training data)\b/.test(q) && !/\b(?:can|could) you\b/.test(q))) return ["elfy", "architecture"];
  if (/\b(lab|live transformer|tiny transformer)\b/.test(q) && /\b(paramet(?:er|re)s?|layers?|heads?|architecture)\b/.test(q)) return ["live-transformer", "architecture"];
  if (/\b3d\b/.test(q) && /\b(model|transformer|diagram|figure)\b/.test(q)) return ["live-transformer", "figure"];
  if (/\b(policies|contrats|polices|policy years)\b/.test(q) && /\b(how many|number|combien|count|size)\b/.test(q)) return ["insurance-pricing", "data"];
  if (/\b(lightgbm|glms?)\b/.test(q) && /\b(why|better|why not|keep|kept|choose|chose|pourquoi)\b/.test(q)) return ["insurance-pricing", "glm"];
  if (/\b(167|228)\b/.test(q)) return ["insurance-pricing", "missing"];
  if (/\b(lasso|ridge)\b/.test(q) && /\b(echoue|fail|fails|failed|penalty|penalite)\b/.test(q)) return ["lasso-ridge", "penalty"];
  if (/\b(lasso|ridge)\b/.test(q) && /\b(comment fonctionne|how does .*work|how .*works)\b/.test(q)) return ["lasso-ridge", "ridge"];
  if (/\b(variables|predictors|features)\b/.test(q) && /\b(how many|number|combien)\b/.test(q)) return ["lasso-ridge", /\b(keep|retain|pick|ridge|select)\b/.test(q) ? "ridge" : "data"];
  if (/\bobservations\b/.test(q) && /\b(50|500)\b/.test(q)) return ["lasso-ridge", /\b500\b/.test(q) ? "selection" : "data"];
  if (/\b(google sheets?|spreadsheet)\b/.test(q) && /\b(unavailable|down|fail|fails|outage|offline|sync|backup|tombe)\b/.test(q)) return ["stagehunt", "sync"];
  if (/\b(stagehunt|job|internship|offers|postings|listings|offres)\b/.test(q) || prior.includes("stagehunt")) {
    if (/\b(websites|job sites|sources|job boards)\b/.test(q)) return ["stagehunt", "data"];
    if (/\b(apply|applies|applications?|postule|kaypostuli|candidatures?|submit|click send)\b/.test(q)) return ["stagehunt", "apply"];
    if (/\b(how often|how frequently|refresh(?:ed|es)?|schedule|notifications|alerts|telegram|combien de fois)\b/.test(q)) return ["stagehunt", "schedule"];
    if (/\b(linux|macos|windows|mac|operating system|platforms)\b/.test(q)) return ["stagehunt", "limit"];
  }
}
