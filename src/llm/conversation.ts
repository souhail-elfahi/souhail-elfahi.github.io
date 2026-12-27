import { facts, say, type Lang, type Passage } from "./facts.ts";
import { privateQuestion } from "./grounding.ts";

const greetings = [
  say("Hey! What are you curious about?", "Salam! Chno bghiti t3ref?", "Salut ! Qu’est-ce qui t’intrigue ?"),
  say("Hi! What shall we look into?", "Salam! 3la ach bghiti nhdro?", "Salut ! On parle de quoi ?"),
];
const thanks = [
  say("Anytime!", "Bla jmil!", "Avec plaisir !"),
  say("You’re welcome. What else is on your mind?", "Bla jmil. Chno akhor bghiti t3ref?", "De rien. Tu as une autre question ?"),
];
const jokes = [
  say("Why did the model bring its notes to the test? It had a little overfitting problem.",
    "3lach lmodèle jab les notes dyalo l’examen? 7it 7fed dars bzzaf. Overfitting!",
    "Pourquoi le modèle a-t-il apporté ses notes à l’examen ? Il avait un petit problème de surapprentissage."),
  say("Why did the spreadsheet get invited back? It knew how to keep tabs on everyone.",
    "3lach 3rdo 3la tableur merra khra? 7it 3ndo onglet l kol wa7ed.",
    "Pourquoi le tableur était-il invité partout ? Il avait toujours un onglet pour tout le monde."),
];
const capabilities = say(
  "I can explain machine learning, compare Souhail’s projects, or do quick calculations. Try “Why did LASSO fail?”",
  "N9der nfesser machine learning, n9aren projets dyal Souhail wla n7seb chi 7aja. Jerrab « 3lach LASSO ma khdemch ? ».",
  "Je peux expliquer l’apprentissage automatique, comparer les projets de Souhail ou faire un calcul rapide. Essaie « Pourquoi le LASSO a échoué ? »." );
const goodbye = say("Goodbye! I’ll keep my ears warm for you.", "Bslama! Rje3 3ndi.", "À bientôt !");
const surprised = say("Here’s a good one. ", "Hadi zwina. ", "En voilà une qui surprend. ");
const howAreYou = say("Ready for a good question. How are you?", "Labas, mwejjed l chi sou2al zwin. W nta?", "Prêt pour une bonne question. Et toi, ça va ?");

function pick(options: Passage[], q: string, count = 0) {
  const index = [...q].reduce((sum, char) => sum + char.charCodeAt(0), count);
  return options[index % options.length];
}

export function conversation(q: string, lang: Lang, count = 0) {
  const prompt = q.replace(/(?: elfy)?(?: please| stp| svp| 3afak)?$/, "");
  if (/^(hi|hello|hey|yo|hey there|hi there|good morning|good evening|salam|slm|salut|bonjour|coucou)$/.test(prompt)) {
    return { text: pick(greetings, prompt, count)[lang], noteId: "hello" };
  }
  if (/^(what s up|whats up|how are you|how s it going|how are you doing|ca va|comment ca va|labas|kidayr|kidayra|salam labas)$/.test(prompt)) {
    return { text: howAreYou[lang], noteId: "hello" };
  }
  if (/^(bslama|nchoufek|tsbah 3la khir|au revoir|a bientot)$/.test(prompt)) {
    return { text: goodbye[lang], noteId: "thanks" };
  }
  if (/^(thanks|thank you|thanks a lot|thanks so much|merci|merci beaucoup|chokran|shukran|chokran bzaf|shukran bzaf)$/.test(prompt)) {
    return { text: pick(thanks, prompt, count)[lang], noteId: "thanks" };
  }
  if (/^(?:(?:can|could) you )?(?:tell me (?:a|another) joke|make me laugh|joke|raconte(?: moi)? une blague|une blague|3tini chi nokta|gol lia chi nokta)$/.test(prompt)) {
    return { text: pick(jokes, prompt, count)[lang] };
  }
  if (/^(surprise me|tell me something interesting|tell me a fun fact|surprends moi|dis moi un truc interessant|3tini chi 7aja zwina)$/.test(prompt)) {
    return { text: surprised[lang] + facts["lasso-ridge"].selection[lang], noteId: "lasso-ridge" };
  }
  if (/^(what can you do|what do you do|what can i ask(?: you)?|how can you help(?: me)?|que peux tu faire|tu sais faire quoi|tu fais quoi|chno t9der dir|chno kat3ref dir)$/.test(prompt)) {
    return { text: capabilities[lang], noteId: "elfy" };
  }
}

const privateUnknown = say("I can’t answer that. I can help with public project details.",
  "Ma n9derch njawb 3la had sou2al. N9der n3awnek b ma3loumat 3la les projets.",
  "Je ne peux pas répondre à cette question. Je peux t’aider avec les informations publiques sur les projets.");
const portfolioUnknown = [
  say("I don’t have that detail. Is there another part of the project you’re curious about?",
    "Ma 3ndich had ttafsil. Kayna chi 7aja khra f projet bghiti t3refha?",
    "Je n’ai pas ce détail. Il y a un autre aspect du projet qui t’intéresse ?"),
  say("I couldn’t find that in the portfolio. I can help with what’s on the site.",
    "Ma l9itch hadchi f portfolio. N9der n3awnek b dakchi li kayn f site.",
    "Je n’ai pas trouvé ça dans le portfolio. Je peux t’aider avec ce qui est sur le site."),
];
const otherUnknown = [
  say("I don’t have an answer for that one. Want to try another question?",
    "Ma 3ndich jawab 3la hadi. Bghiti tjerrab sou2al akhor?", "Je n’ai pas de réponse à celle-là. Tu veux essayer une autre question ?"),
  say("I might have missed what you meant. Could you ask another way?",
    "Ymken ma fhemtch chno 9sedti. T9der tswelni b tari9a khra?", "J’ai peut-être mal compris. Tu peux reformuler ?"),
  say("That’s outside what I can answer here. I’m more at home with models and projects.",
    "Ma n9derch njawb 3la hadchi hna. Kan3ref kter les modèles w les projets.",
    "Ça dépasse ce à quoi je peux répondre ici. Je suis plus à l’aise avec les modèles et les projets."),
];
const playfulUnknown = say("I’m stumped. 27 million parameters and you found the gap.",
  "Hna 7best. 27 melyoun paramètres w l9iti fin ma 3ndich jawab.",
  "Tu m’as posé une colle. 27 millions de paramètres et tu as trouvé la faille.");
const lowStakes = /^(?:(?:what is|c est quoi|chno howa) (?:a |an |l |le |la )?(?:3d printing|origami|a washing machine|washing machine|toaster|trombone)|which is better (?:python|java|ruby|javascript|r) or (?:python|java|ruby|javascript|r)|xyzzy bleurg)$/;

export function unknownReply(q: string, lang: Lang, aboutPortfolio: boolean) {
  if (privateQuestion(q)) return privateUnknown[lang];
  if (lowStakes.test(q)) return playfulUnknown[lang];
  return pick(aboutPortfolio ? portfolioUnknown : otherUnknown, q)[lang];
}
