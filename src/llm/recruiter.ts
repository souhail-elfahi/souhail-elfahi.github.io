// Written answers to the questions recruiters ask. Every claim comes from a published page;
// nothing here is generated, so nothing here can be made up.
import { say } from "./facts.ts";

const strengths = say(
  "Three stand out. Rigour: assumptions are stated and tested. Range: from econometrics to SQL pipelines to transformers. Honesty: the limits are written next to the results.",
  "Tlata. Rigueur: les hypothèses mktoubin w mjerrbin. Range: mn l'économétrie l pipelines SQL l transformers. Honnêteté: les limites mktoubin 7da les résultats.",
  "Trois points ressortent. La rigueur : les hypothèses sont posées et testées. L’étendue : de l’économétrie aux pipelines SQL et aux transformers. L’honnêteté : les limites sont écrites à côté des résultats."
);
const weaknesses = say(
  "Souhail is early in his career and is teaching himself PyTorch. What helps: he writes down what his results can’t show, so you know where you stand.",
  "Souhail mazal f lbdya dyal carrière, w kayt3ellem PyTorch b raso. Li mzyan: kaykteb chno ma kaybeynoch les résultats dyalo.",
  "Souhail est en début de carrière et apprend PyTorch en autodidacte. Ce qui aide : il écrit ce que ses résultats ne montrent pas."
);
const ambitions = say(
  "Souhail cares about how models learn and where their predictions fail, and wants to build systems that make those limits visible.",
  "Souhail mhtamm b kifach les modèles kayt3elmo w fin kayghletto, w bgha ybni systèmes li kaybeyno had l7oudoud.",
  "Souhail s’intéresse à la façon dont les modèles apprennent et se trompent, et veut construire des systèmes qui rendent ces limites visibles."
);
const pitch = say(
  "Souhail checks what the numbers hide. When 26.8% of insurance claims had no amount, he priced both readings, 167 against 228, and said so. Add a research project, a working automation and a language model built from scratch: he finishes things.",
  "Souhail kaychouf chno mkhebbi mora les chiffres. Mli 26.8% dyal les sinistres ma kanch 3ndhom montant, 7seb jouj 7alat, 167 w 228, w galha. Zid projet de recherche, automatisation w modèle mn zéro: kaykemmel khedmto.",
  "Souhail vérifie ce que les chiffres cachent. Quand 26,8 % des sinistres n’avaient pas de montant, il a calculé les deux cas, 167 contre 228, et l’a dit. Ajoutez une recherche, une automatisation et un modèle de langage construit de zéro."
);
const build = say(
  "He can take a question from raw data to a decision: a pipeline in SQL and dbt, a model in Python or R, a fair comparison, and a clear note on what is uncertain.",
  "Y9der yaddi sou2al mn données l l9arar: pipeline b SQL w dbt, modèle b Python wla R, comparaison, w chno mazal ma m2ekkedch.",
  "Il peut mener une question des données brutes à la décision : un pipeline en SQL et dbt, un modèle en Python ou R, une comparaison honnête et ce qui reste incertain."
);
const fits: [RegExp, string][] = [
  [/bank|insur|risk|pricing|actuar|finance|fintech/, "I think so. Look at the insurance project: 678,013 policies priced through a SQL and dbt pipeline with 14 tests. He also interned at Société Générale Assurances."],
  [/data eng|analytics|analyst|consult/, "I’d say yes. He builds pipelines with tests: SQL, dbt and DuckDB in the insurance project, and StageHunt, which collects and merges job offers on a schedule."],
  [/research|phd|lab\b/, "Worth a conversation. His M1 thesis ran 14 simulation configurations of 400 samples each and showed where cross-validated LASSO fails."],
  [/./, "I’d say it’s worth a conversation: a pricing study, a research project, an automation tool and a language model, all finished and explained on this site."],
];
const fitting = (prompt: string) => say(fits.find(([cue]) => cue.test(prompt))![1],
  "Kayban liya mzyan. Chouf projet d’assurance w projet LASSO, w siftlo message.",
  "Cela vaut une conversation. Regardez le projet d’assurance et la recherche sur le LASSO.");

const unlisted = /^(?:does|can|did|has) (?:he|souhail) (?:know|use|used|have experience with|code in|work with) (java|c|javascript|rust|go|scala|aws|azure|docker|kubernetes|tensorflow|tableau|hadoop|kafka|airflow|snowflake|react|matlab|julia|terraform|swift)$/;
const who = "(?:he|him|his|souhail(?: s)?|souhail elfahi)";
const patterns: [RegExp, ReturnType<typeof say> | ((q: string) => ReturnType<typeof say>)][] = [
  [new RegExp(`^(?:what (?:are|is) ${who} (?:main |best )?(?:strengths?|qualities)|what (?:is|s) ${who} good at|quels sont ses points forts)$`), strengths],
  [new RegExp(`^(?:what (?:are|is) ${who} (?:main |biggest )?(?:weakness(?:es)?)|where can ${who} improve|quels sont ses points faibles)$`), weaknesses],
  [new RegExp(`^(?:what (?:are|is) ${who} (?:ambitions?|goals?)|what does (?:he|souhail) want(?: to do)?|quelles sont ses ambitions)$`), ambitions],
  [/^(?:(?:give me )?(?:a )?pitch(?: for)?(?: him| souhail)?(?: to me)?|pitch (?:him|souhail)(?: to me)?|what makes (?:him|souhail|this candidate) (?:different|special|stand out)|why (?:him|souhail)(?: and not someone else)?|convince me(?: to hire (?:him|souhail))?|sell me (?:him|souhail))$/, pitch],
  [/^(?:what can (?:he|souhail) (?:do|build)(?: for (?:us|me|our team))?|how (?:can|could) (?:he|souhail) help (?:us|our team))$/, build],
  [/^(?:(?:would|could|is|can|should) (?:he|souhail) (?:be )?(?:a )?(?:good |right )?(?:fit|suitable|right|work)(?: (?:for|in) .+)?|why should (?!(?:we|i|you) ).+ hire (?:him|souhail))$/, fitting],
];

export function recruiterReply(prompt: string) {
  const skill = prompt.match(unlisted)?.[1];
  if (skill) return say(
    `That isn’t among the skills listed on this site, so I won’t claim it. Listed: Python, R, SQL and a set of data and machine learning tools. Ask Souhail about it directly.`,
    "Had l7aja ma kaynach f la liste dyal had site, w ma ghadich nzidha mn 3ndi. Swel Souhail.",
    "Cela ne figure pas parmi les compétences listées sur ce site. Demandez directement à Souhail.");
  for (const [pattern, text] of patterns) if (pattern.test(prompt)) return typeof text === "function" ? text(prompt) : text;
}
