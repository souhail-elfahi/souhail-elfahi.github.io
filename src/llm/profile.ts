import { say, type Lang, type Note } from "./facts.ts";
import { recruiterReply } from "./recruiter.ts";

// Short, editorial answers to the homepage prompts. Match whole questions so
// requests for unpublished details still go through the ordinary checks.
const hiring = say(
  "Souhail checks how data quality affects a decision. In his insurance project, 9,658 claims had no recorded amount. He priced two scenarios and showed how that choice moved the annual pure premium from 167 to 228. He also checked claims against contracts during his internship.",
  "Souhail kaychouf kifach qualité dyal données katbeddel l9arar. F projet d’assurance, 9,658 sinistres ma 3ndhomch montant. 7seb jouj scénarios w lprime pure f l3am tbeddlat mn 167 l 228. F stage dyalo 9aren les sinistres m3a les contrats.",
  "Souhail vérifie comment la qualité des données influe sur une décision. Dans son projet d’assurance, 9 658 sinistres étaient sans montant. Selon les deux hypothèses testées, la prime pure annuelle passe de 167 à 228. En stage, il a aussi vérifié la cohérence des sinistres et des contrats."
);
const python = say(
  "Two examples. In his insurance project, Souhail used Python to model claim frequency and cost, then compared the models with LightGBM. In StageHunt he wrote rules to match duplicate job listings and tested them offline with pytest.",
  "Jouj exemples. F projet d’assurance, Souhail sta3mel Python bach y9der fréquence w coût dyal les sinistres, w 9aren les modèles m3a LightGBM. F StageHunt kteb règles bach yl9a les doublons w jerrbhom hors ligne b pytest.",
  "Dans son projet d’assurance, Souhail a utilisé Python pour modéliser la fréquence et le coût des sinistres, puis comparé les modèles à LightGBM. Dans StageHunt, il a écrit des règles de détection des offres en double et les a testées hors ligne avec pytest."
);
const recommendation = say(
  "For data science, I’d start with insurance pricing. Souhail built a SQL and dbt pipeline for 678,013 policies, checked the data with 14 tests and compared his statistical models with LightGBM. The case study shows how missing claim amounts change the price.",
  "F data science, nbda b projet d’assurance. Souhail bna pipeline b SQL w dbt l 678,013 contrat, dar 14 tests 3la données w 9aren les modèles m3a LightGBM. T9der tchouf kifach les montants li na9sin kaybeddlo taman.",
  "En data science, je commencerais par la tarification automobile. Souhail a construit un pipeline SQL et dbt pour 678 013 contrats, contrôlé les données avec 14 tests et comparé ses modèles à LightGBM. L’étude montre comment les montants manquants influent sur le tarif."
);

export function profileReply(prompt: string, lang: Lang, notes: Note[]) {
  const note = (id: string) => notes.find(n => n.id === id)!;
  if (/^(?:(?:what is |tell me about |did he study |did souhail study |was he trained in |is he an? )?(?:his |souhail s )?agricultural economics(?: engineer(?:ing)?| training| background)?|(?:quelle est sa formation en |a t il etudie l )?economie agricole|(?:wach 9ra |chno 9ra f )?l? ?economie agricole)$/.test(prompt)) {
    const studies = note("education");
    return { found: [studies], details: ["profile"], reply: { text: studies[lang], note: studies } };
  }
  if (/^3awd li(?:ya|a) 3la (?:l )?projet (?:d |dyal )?(?:l )?assurance$/.test(prompt)) {
    const project = note("insurance-pricing");
    return { found: [project], details: ["result"], reply: { text: project[lang], note: project } };
  }
  const written = recruiterReply(prompt);
  if (written) {
    const evidence = [note("insurance-pricing"), note("lasso-ridge")];
    return { found: [], details: ["recruiter"], reply: { text: written[lang], links: evidence.map(n => ({ label: n.title, url: n.link })) } };
  }
  if (/^(?:why (?:(?:should|would) (?:we|i) )?hire (?:him|souhail)|pourquoi (?:le recruter|l embaucher|recruter souhail)|3lach nkhdmo m3ah)$/.test(prompt)) {
    const found = [note("insurance-pricing"), note("experience")];
    return { found, details: ["profile"], reply: { text: hiring[lang], links: found.map(n => ({ label: n.title, url: n.link })) } };
  }
  if (/^(?:python(?: projects)?|(?:what|which) (?:of his )?projects (?:use|used|were (?:built|implemented) with) python|what (?:has (?:he|souhail) built|can (?:he|souhail) build) (?:with|in) python|how does (?:he|souhail) use python|quels projets (?:en|utilisent) python|chno dar b python)$/.test(prompt)) {
    const found = [note("insurance-pricing"), note("stagehunt")];
    return { found, details: ["tools"], reply: { text: python[lang], links: found.map(n => ({ label: n.title, url: n.link })) } };
  }
  if (/^(?:(?:tell me about |explain |summarize |what is )?(?:his |souhail s )?(?:research|thesis)(?: in 30 seconds)?|what (?:has (?:he|souhail) researched|research has (?:he|souhail) done|was his thesis about)|quelles sont ses recherches|parle moi de son memoire|chno dar f memoire dyalo)$/.test(prompt)) {
    const thesis = note("lasso-ridge");
    return { found: [thesis], details: ["result"], reply: { text: thesis[lang], note: thesis } };
  }
  if (/^(?:(?:show me |what is |what s |which is )?(?:his |souhail s )?(?:strongest|best) project|quel est son meilleur projet|chno howa a7san projet dyalo)$/.test(prompt)) {
    const project = note("insurance-pricing");
    return { found: [project], details: ["method"], reply: { text: recommendation[lang], note: project } };
  }
}
