// Which of Souhail's notes answers a question. A note is shown word for word, so nothing is ever invented.
export type Lang = "en" | "darija";
export type Note = { id: string; title: string; link: string; keys: string; en: string; darija: string; chip?: string; ask?: Record<Lang, string>; links?: { label: string; url: string }[] };
export type Answer = { lang: Lang; found: Note[]; list: boolean };

/** Darija in Latin letters: a common word, or 3, 7, 9 used as a letter inside a word. */
const WORD = /\b(salam|slm|chno|chnou|chkoun|kifach|3lach|wach|dyal|bghit|labas|kidayr|3awd|lia|howa|hiya|nta|nti|smitek|khddam|3andek|shukran|chokran)\b/;
const DIGIT = /\b(?!\d+(?:st|nd|rd|th)\b)(?=\p{L}*[379])(?=[379]*\p{L})[\p{L}379]+\b/u;
const LIST = /\bprojects?\b|\bprojets?\b|\bportfolio\b|\b(your|his) work\b|\bmashari3\b|\b(has|did) (he|souhail|you) (built|build|made|make)\b/;

export function answer(question: string, notes: Note[]): Answer {
  const q = question.toLowerCase().replace(/’/g, "'").normalize("NFD").replace(/\p{M}/gu, "");
  let found = notes.filter(n => new RegExp(n.keys).test(q));
  if (found.length > 1) found = found.filter(n => n.id !== "about"); // the general note gives way to a precise one
  return { lang: WORD.test(q) || DIGIT.test(q) ? "darija" : "en", found: found.slice(0, 2), list: !found.length && LIST.test(q) };
}
