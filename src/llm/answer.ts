import { premium } from "../lib/premium.ts";
import { contact } from "../site.ts";
import notesJson from "./notes.json" with { type: "json" };
import { calculate } from "./calculator.ts";
import { conceptQuestion, conceptText, type ConceptContext } from "./concepts.ts";
import { conversation, unknownReply } from "./conversation.ts";
import { profileReply } from "./profile.ts";
import { facts, lassoStageHuntComparison, say, source, type Lang, type Note } from "./facts.ts";
import { project, readQuestion, words, type Reader } from "./reader.ts";
import { normalize, unsupported, compare, projectMentions, explicitFacets, specificPassage, subjectCue, detailCue } from "./grounding.ts";

export type { Lang, Note };
export type Context = { topics: string[]; seen: string[]; lang: Lang; concept?: ConceptContext; casualCount?: number };
export type Reply = { text: string; note?: Note; links?: Note["links"]; source?: string };
export type Turn = { asked: string; lang: Lang; replies: Reply[]; context: Context };
const notes: Note[] = notesJson;
const projects = notes.filter(n => n.link.startsWith("/projects/"));
const listText = say("Here are the four projects. Pick two and I can compare their methods, results or limits.",
  "Hado 4 projets. Khtar jouj w n9der n9aren méthodes, résultats wla limites dyalhom.",
  "Voici les quatre projets. Choisissez-en deux pour comparer leurs méthodes, résultats ou limites.");
const glossary = say("Elfy glossary", "Glossaire dyal Elfy", "Glossaire d’Elfy");
const languageNames: Record<string, Lang> = { english: "en", anglais: "en", french: "fr", francais: "fr", darija: "darija" };
const clarify = say("Which project do you mean? I can answer for any of these four.",
  "Achmen projet kat9sed? Khtar wa7ed mn had 4.", "De quel projet s’agit-il ? Choisissez parmi les quatre.");
const links = projects.map(n => ({ label: n.title, url: n.link }));
const lassoStageHunt = projects.filter(n => n.id === "lasso-ridge" || n.id === "stagehunt");

// Language selection and conversational references are deterministic. Topic and facet
// scores come from the trained reader, including a separate out-of-domain prediction.
export function language(q: string, fallback: Lang = "en"): Lang {
  if (/\b(salam|slm|chno|chnou|chkoun|kifach|3lach|wach|dyal|bghit|labas|kidayr|3awd|lia|howa|hiya|nta|nti|smitek|khddam|3andek|shukran|chokran|fin|ch7al|zid|bach|chkon|3afak|darija|chnahiya|chnahowa|mital|mithal)\b|\b(?!3d\b|\d+(?:st|nd|rd|th|m)\b)(?=[a-z]*[379])(?=[379]*[a-z])[a-z379]+\b/.test(q)) return "darija";
  if (/\b(what|whats|does|your|it|how|why|can|his|him|who|and|which|where|hello|hi|hey|thanks|you|the|is|are|english|explain|define|example|examples|joke|surprise me)\b/.test(q)) return "en";
  if (/\b(je|mon|moi|plus de details|bonjour|salut|coucou|merci|quel|quels|quelle|quelles|qui|comment|ou|pourquoi|ses|son|ton|tes|tu|vous|est|un|une|explique|expliquez|comparer|comparez|montre|et|les|des|du|le|la|francais|parle|projets|donnees|resultats|limites|encore|combien|calcule|calculez|calculer|apprentissage|reseaux?|exemples?|signifie|simplement|entrainement|surapprentissage|intelligence artificielle|ca va|blague)\b/.test(q)) return "fr";
  return fallback;
}

const nextDetail: Record<string, string[]> = {
  "insurance-pricing": ["missing", "cars", "glm", "method", "gini", "drivers", "limit"],
  "lasso-ridge": ["penalty", "ridge", "method", "data", "limit"],
  "live-transformer": ["method", "push", "architecture", "figure", "evaluation", "limit"],
  stagehunt: ["match", "score", "apply", "schedule", "sync", "limit"],
  elfy: ["architecture"],
};
const facetNames = new Set(["method", "data", "tools", "limit", "evaluation", "code", "result", "more", "compare", "architecture"]);
// Resolve short explicit follow-ups before inference, so "and its limitations?"
// reads as a question about the last project, even if two projects were compared.
const ELLIPSIS = /^(?:(?:what|which|is|are|s|about|the|main|its|their|and|those|that|of|it|can|i|see|show|me|some|please|any|more|give|how|do|get|a|to|for) )*(results?|findings?|limitations?|limits?|methods?|data|dataset|tools|stack|code|source code|repo|github|tests?|metrics?|weaknesses|risks)$/;
function scenario(asked: string, q: string) {
  if (!/\b(if|suppose|assuming|assume|cost|costs|cout|si|ila|klfo)\b/.test(q)) return;
  const percent = /\b(half|moitie|ness)\b/.test(q) ? 50 : Number(asked.match(/(?:^|\s)(\d{1,3}(?:\.\d+)?)\s*%/)?.[1]);
  if (!(percent >= 0 && percent <= 100)) return;
  const all = premium(167, 228, percent), cars = premium(173, 761, percent);
  return say(
    `If missing claims cost ${percent}% of the recorded average, the annual pure premium would be about ${all} overall and ${cars} for new vehicles. I interpolated between the two published scenarios. The dataset doesn’t specify the currency.`,
    `Ila les sinistres bla montant klfo ${percent}% mn moyenne, prime f l3am katwlli chi ${all} f l’ensemble w ${cars} l tomobilat jdad. Hada calcul linéaire bin jouj scénarios. Devise ma m7eddach.`,
    `Si les sinistres sans montant coûtent ${percent} % de la moyenne observée, la prime pure annuelle serait d’environ ${all} au total et ${cars} pour les véhicules neufs. J’interpole entre les deux scénarios publiés. La devise est inconnue.`
  );
}

export function calculatorAnswer(asked: string, previous?: Context) {
  const lang = language(words(asked.replace(/(\d)x(?=\d)/gi, "$1 * ")).join(" "), previous?.lang);
  const text = calculate(asked, lang);
  if (text === undefined) return;
  const context = { topics: [], seen: [], ...previous, lang };
  return { asked, lang, replies: [{ text }], found: [], list: false, context, details: ["calculator"], trace: null };
}

export function localAnswer(asked: string, previous?: Context) {
  const amount = calculatorAnswer(asked, previous);
  if (amount) return amount;
  const q = words(asked).join(" ");
  const inLanguage = q.match(/ (?:in (english|french|darija)|en (anglais|francais|darija)|b (darija))$/);
  const prompt = inLanguage ? q.slice(0, inLanguage.index) : q;
  const lang = inLanguage ? languageNames[inLanguage[1] ?? inLanguage[2] ?? inLanguage[3]] : language(q, previous?.lang);
  const profile = profileReply(prompt, lang, notes);
  if (profile) {
    const { reply, found, details } = profile;
    const context: Context = { topics: found.map(n => n.id), seen: previous?.seen ?? [], lang };
    return { asked, lang, replies: [reply], found, list: false, context, details, trace: null };
  }
  const casual = conversation(prompt, lang, previous?.casualCount);
  if (casual) {
    const note = notes.find(n => n.id === casual.noteId);
    const context: Context = { topics: [], seen: [], ...previous, lang, casualCount: (previous?.casualCount ?? 0) + 1 };
    if (note?.link.startsWith("/projects/")) {
      context.topics = [note.id];
      delete context.concept;
    }
    return { asked, lang, replies: [{ text: casual.text, note }], found: note ? [note] : [], list: false, context, details: ["conversation"], trace: null };
  }
  const concept = conceptQuestion(prompt, previous?.concept);
  if (!concept) return;
  const text = conceptText(concept, lang);
  const context: Context = { topics: [], seen: previous?.seen ?? [], lang, concept };
  return { asked, lang, replies: [{ text, source: glossary[lang] }], found: [], list: false, context, details: ["glossary", concept.id, concept.detail], trace: null };
}

export function answer(asked: string, net: Reader, previous?: Context) {
  return localAnswer(asked, previous) ?? portfolioAnswer(asked, net, previous);
}

export function portfolioAnswer(asked: string, net: Reader, previous?: Context) {
  const prior = previous?.topics ?? [];
  const previousProject = prior.some(k => nextDetail[k]);
  const q = normalize(asked), lang = language(q, previous?.lang);
  const follow = previousProject ? q.match(ELLIPSIS)?.[1] : undefined;
  const mentions = projectMentions(q);
  const requested = explicitFacets(q);
  const comparing = compare.test(q);
  const specific = specificPassage(q, prior);
  const personal = /\b(his|him|souhail|he|ses|son|sa|lui|dyalo)\b/.test(q);
  const contactRequest = !mentions.length && /\b(email|e mail|mail|contact|contacter|joindre)\b/.test(q);
  const profile = personal && /\b(educational background|specialite|202[5-7]|etudes|universite)\b/.test(q);
  const portfolioList = !mentions.length && !requested.length && !comparing &&
    /\b(his projects|your projects|ses projets|tes projets|les projets|all (?:four )?projects|what (?:kind of )?projects)\b/.test(q) &&
    !/\b(python|sql|pytorch|javascript|typescript|r|which|utilise|using|used|built with)\b/.test(q);
  const continued = previousProject && !mentions.length && !personal &&
    (follow || (requested.length && (q.split(" ").length < 5 || /\b(it|its|they|their|both|them)\b/.test(q))) ||
    /^(why|pourquoi|3lach|tell me more|plus de details|zid fesser lia|compare them|compare both|how many parameters)$/.test(q));
  const insuranceContext = /\b(claims?|premium|sinistres?|prime|insurance|assurance)\b/.test(q);
  const whatIf = (insuranceContext || (prior.includes("insurance-pricing") && /\b(they|those|them|it|ils|elles|ca|klfo)\b/.test(q)))
    ? scenario(asked, q) : undefined;
  const titles = prior.map(id => notes.find(n => n.id === id)?.title).join(" and ");
  const input = continued ? titles + " " + (follow ?? q) :
    whatIf && prior.includes("insurance-pricing") && !/\b(insurance|claims|premium|sinistres)\b/.test(q)
      ? "missing claims " + q : q;
  const reading = readQuestion(net, input);
  const { scores, tokens, known } = reading;
  const scored = Object.keys(scores).sort((a, b) => scores[b] - scores[a]);
  const predicted = scored.filter(k => scores[k] >= .65);
  const best = scored[0];
  const seen = previous?.seen.slice() ?? [];
  const named = predicted.filter(k => notes.some(n => n.id === k));
  let ids = named.filter(k => named.length === 1 || !["about", "hello", "thanks"].includes(k));
  // Multi-label scores are independent. Require a cue for a second subject.
  if (!follow && !/\b(and|also|both|vs|versus|compare|between|contrast|projects|python|et|ou|comparer|projets|w|bin)\b/.test(q))
    ids = ids.slice(0, 1);
  if (whatIf && ids.includes("insurance-pricing")) ids = ["insurance-pricing"];
  const facets = predicted.filter(k => facetNames.has(k));
  // Elliptical questions like "and the tools?" retain both sides of a comparison.
  if (previousProject && !personal && ids.length === 1 &&
      ((ids[0] === "skills" && scores.tools > .35) || (ids[0] === "contact" && scores.code > .4))) {
    facets.push(ids[0] === "skills" ? "tools" : "code");
    ids = [];
  }
  if (previousProject && !ids.length && facets.length) ids = prior;
  if (!ids.length && !previousProject && facets.includes("tools")) ids = ["skills"];
  if (!ids.length && !previousProject && facets.includes("architecture")) ids = ["elfy"];

  let detail: string | undefined;
  if (continued) ids = prior;
  if (mentions.length && !/\b(internship at|interned at|skills|train|teach)\b/.test(q)) ids = mentions;
  if (previousProject && mentions.length === 1 && !prior.includes(mentions[0]) && comparing && /\b(it|that|this|the other|le|ca)\b/.test(q))
    ids = [prior[0], mentions[0]];
  if (contactRequest) ids = ["contact"];
  else if (specific && ids.length < 2) {
    ids = [specific[0]];
    detail = specific[1];
  } else if (whatIf) ids = ["insurance-pricing"];
  else if (personal && /\b2024\b/.test(q)) ids = ["experience"];
  else if (profile) ids = ["education"];
  else if (personal && /\bbackground\b/.test(q) && !/\b(academic|professional)\b/.test(q)) ids = ["about"];
  else if (personal && /\b(github|linkedin|email)\b/.test(q) && !mentions.length) ids = ["contact"];
  if (ids.length === 1 && ids[0] === "lasso-ridge" && /\bridge\b/.test(q) && comparing && !requested.length) detail = "ridge";

  const overview = mentions.length === 1 && /\b(tell me about|information about|what is|what s|c est quoi|chno howa)\b/.test(q);
  const grounded = detail || continued || whatIf || profile || portfolioList || contactRequest || (personal && /\b(2024|background)\b/.test(q));
  const anchored = !!detail || (subjectCue.test(q) && detailCue.test(q));
  const refuse = unsupported(q, !!whatIf, anchored) || mentions.length > 2 || /^\d+(?: \d+)*$/.test(q) ||
    (!grounded && (scores.unknown > .5 ||
    scores[best] < (tokens.length > 3 ? .90 : .65) || !tokens.length || (!known && scores[best] < .95) ||
    (tokens.length > 3 && known < tokens.length * .4)));
  if (!refuse && comparing && !requested.length && ids.length === 2 && lassoStageHunt.every(n => ids.includes(n.id))) {
    const topics = lassoStageHunt.map(n => n.id);
    const links = lassoStageHunt.map(n => ({ label: n.title, url: n.link }));
    const replies = [{ text: lassoStageHuntComparison[lang], links }];
    const topic = lassoStageHunt.map(n => n.title).join(" + ");
    return { asked, lang, replies, found: lassoStageHunt, list: false, context: { lang, topics, seen }, details: ["compare"], trace: { ...project(reading), topic } };
  }
  const list = !refuse && (portfolioList || (!ids.length && predicted.includes("list")));
  const needsTopic = !refuse && !ids.length && !list && facets.length > 0;
  if (refuse || list) ids = [];
  const found = ids.slice(0, 2).map(id => notes.find(n => n.id === id)!);
  const read = (s: string) => s.replaceAll("{email}", contact.email ?? "LinkedIn")
    .replaceAll("{params}", net.params.toLocaleString(lang === "fr" ? "fr" : "en"))
    .replaceAll("{examples}", net.examples.toLocaleString(lang === "fr" ? "fr" : "en"));
  const details: string[] = [];
  const replies: Reply[] = found.map(note => {
    const { id } = note, passages = facts[id] ?? {};
    if (id === "insurance-pricing" && whatIf) {
      details.push("scenario");
      return { note, text: whatIf[lang] };
    }
    const choices = detail ? [detail] : requested.length && nextDetail[id] ? requested : predicted;
    const keys = choices.filter(k => k in passages || (k === "code" && note.link.startsWith("/projects/"))).slice(0, 2);
    if (!keys.length && facets.includes("tools") && passages.tools) keys.push("tools");
    if (!keys.length && facets.includes("code") && passages.tools) keys.push("code");
    if (!keys.length && !overview && (facets.includes("more") || (continued && !requested.length))) {
      const next = nextDetail[id]?.find(k => !seen.includes(id + "/" + k));
      if (next) keys.push(next);
    }
    if (!keys.length) keys.push("result");
    const parts = keys.map(k => {
      details.push(k);
      if (!seen.includes(id + "/" + k)) seen.push(id + "/" + k);
      if (k === "code") return say("The repository includes instructions to reproduce the work.", "F dépôt kayn kifach t3awed l’expérience.", "Le dépôt contient les étapes pour reproduire ce travail.")[lang];
      return (passages[k] ?? note)[lang];
    });
    const prefix = (found.length > 1 || keys.includes("tools")) && !parts[0].startsWith(note.title + " ") ? note.title + " · " : "";
    return { note, text: prefix + read(parts.join(" ")), links: keys.includes("code") ? [{ label: "GitHub · " + note.title, url: source(id) }] : note.links };
  });
  if (!replies.length) replies.push(list || needsTopic ? { text: (list ? listText : clarify)[lang], links } :
    { text: unknownReply(q, lang, personal || mentions.length > 0) });
  const topics = found.map(n => n.id);
  const context = { lang, topics: list || refuse ? [] : topics, seen };
  const topic = found.map(n => n.title || n.id).join(" + ") || (list ? "Projects" : needsTopic ? "Clarify" : "Unknown");
  return { asked, lang, replies, found, list, context, details, trace: { ...project(reading), topic } };
}
