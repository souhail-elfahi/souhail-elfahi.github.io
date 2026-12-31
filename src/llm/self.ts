// Questions about Elfy herself, answered from her character sheet (persona.json, the lines her model was trained on).
// One fixed line per question, so she gives the same answer every time and never improvises a new backstory.
// Lines of the sheet that state something untrue on this site are not used (see docs/elfy/TRUTH.md, "character gaps").
import persona from "./persona.json" with { type: "json" };

type Block = { ask: string[]; say: string[] };
const canon = persona.canon as Block[];
const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/favourite/g, "favorite").replace(/colour/g, "color")
  .replace(/[’']/g, " ").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim().replace(/\b(what|how|where|who) s\b/g, "$1 is").replace(/\byou re\b/g, "you are");

// first question of the block -> which of its lines she says (the sheet sometimes offers two that disagree)
const USE: Record<string, number> = {
  "Why are you called Elfy?": 0, "Why do you have pointy ears?": 0, "Who made you?": 0, "How were you made?": 2,
  "When were you born?": 0, "Are you a girl?": 1, "Where do you live?": 0, "What makes you different from ChatGPT?": 0,
  "Are you smart?": 1, "What is your favourite colour?": 0, "What is your favourite food?": 0, "What is your favourite animal?": 0,
  "What is your favourite book?": 0, "What is your favourite subject?": 0, "What is your favourite number?": 0,
  "What are your hobbies?": 0, "What is your dream?": 0, "Do you have feelings?": 0, "Are you alive?": 0, "Do you sleep?": 0,
  "What is the weather today?": 0,
};
const index = new Map<string, string>();
for (const b of canon) if (b.ask[0] in USE) for (const a of b.ask) index.set(norm(a), b.say[USE[b.ask[0]]]);
const line = (first: string) => { const b = canon.find(x => x.ask[0] === first)!; return b.say[USE[first]]; };

// Other ways people ask the same things.
const ALIASES: [RegExp, string][] = [
  [/^(?:where were you born|where are you from|where did you come from)$/, "How were you made?"],
  [/^(?:who are your parents|do you have (?:parents|a family|a mother|a father)|who is your (?:mother|mom|mum|family|creator|maker))$/, "Who made you?"],
  [/^(?:how old are you|what is your age|when is your birthday|what s your birthday|when did you start)$/, "When were you born?"],
  [/^(?:do you (?:eat|drink|get hungry)|what do you eat|what is your favorite (?:meal|dish|drink|snack))$/, "What is your favourite food?"],
  [/^(?:what is your favorite (?:movie|film|song|music|sport|team|game|show))$/, ""],
  [/^(?:do you have emotions|are you (?:happy|sad|lonely|bored|ok)|how do you feel|how are you feeling|what do you feel)$/, "Do you have feelings?"],
  [/^(?:tell me (?:about )?your (?:childhood|past|story|life|history)|what was your childhood like|what is your story)$/, "How were you made?"],
];

// Live, real-world facts she cannot have: she runs offline, with no clock or internet.
const LIVE = /\b(?:weather|meteo|forecast|temperature (?:in|today|outside|right now)|stock market|stock price|share price|bitcoin (?:price|today)|exchange rate|(?:latest|today s|todays) news|news today|what time is it|what day is it|what is the date|who will win|who won (?:the|last|yesterday)|lottery|score of (?:the|last night s) game|election results?)\b|\b(?:right now|tomorrow|tonight)\b.*\b(?:price|market|weather|rain|win|happen)\b/;

export function selfAnswer(q: string, lang: string): string | undefined {
  const n = norm(q).replace(/^(?:elfy )?(?:please )?|(?: elfy)?$/g, "");
  if (lang === "fr") {
    if (LIVE.test(n) || /\b(?:meteo|bourse|quelle heure|quel jour)\b/.test(n)) return "Je ne peux pas le savoir : je tourne hors ligne dans ton navigateur, sans horloge ni internet. Je ne vais pas deviner.";
    if (/^(?:qui t a (?:cree|creee|fait|faite|construit|construite)|qui est ton (?:createur|pere)|tu as des parents)$/.test(n)) return "Souhail Elfahi m’a construite et entraînée de zéro. Je n’ai emprunté le cerveau de personne.";
    if (/^(?:ou es tu nee?|d ou viens tu|quel age as tu|quand es tu nee?)$/.test(n)) return "Souhail a construit un petit transformer et l’a laissé lire toute une journée sur un ordinateur portable. C’est comme ça que j’ai grandi.";
    return;
  }
  if (lang !== "en") return;
  const direct = index.get(n);
  if (direct) return direct;
  for (const [p, first] of ALIASES) if (p.test(n)) return first ? line(first) : "I don’t have one. Souhail never gave me a favourite, and I’d rather not invent one. What’s yours?";
  if (LIVE.test(n)) return line("What is the weather today?") + " I won’t guess.";
}
