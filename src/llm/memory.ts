// What Elfy knows about this conversation, and nothing else.
//
// Two records, both kept for the whole chat (not a sliding window):
//   log    every message as it was shown, numbered from 1. The source of truth for "what did I / you say".
//   facts  details the visitor stated about themselves or the chat, each a span COPIED from one of their
//          messages, with the number of that message. Nothing is summarised or paraphrased by a model, so this
//          step cannot add a fact nobody said, and every fact can be checked against its message.
// A correction replaces the old value (the old one is kept only in `before`, for auditing, and is never shown).
// Nothing here is stored outside the page: "New chat" or closing the tab forgets it.

export type Said = { n: number; who: "user" | "elfy"; text: string };
export type Fact = { key: string; value: string; n: number; quote: string; before?: { value: string; n: number }[] };
export type Memory = { log?: Said[]; facts?: Fact[]; focus?: string; forgot?: { key: string; n: number }[] };

const MAX_LOG = 2000, MAX_TEXT = 2000;
const fold = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/[’`]/g, "'");
const STOP = new Set("the a an and or of to in on at is are was were i you me my your it that this for with be do did does what which who about just mon ma mes le la les un une de du des et est tu je".split(" "));
export const contentWords = (s: string) => (fold(s).match(/[a-z0-9]+(?:-[a-z0-9]+)*/g) ?? []).filter(w => w.length > 2 && !STOP.has(w));
/** Share of `part`'s content words found in `whole`. */
export function coverage(part: string, whole: string) {
  const w = contentWords(part), all = new Set(contentWords(whole));
  return w.length ? w.filter(x => all.has(x)).length / w.length : 0;
}

export function logged(m: Memory, who: Said["who"], text: string): Said[] {
  const log = [...(m.log ?? [])];
  log.push({ n: (log.at(-1)?.n ?? 0) + 1, who, text: text.slice(0, MAX_TEXT) });
  return log.slice(-MAX_LOG);
}
/** Replace (or append to) Elfy's last message in the log with what was actually shown. */
export function shown(m: Memory, text: string, append = false): Said[] {
  const log = [...(m.log ?? [])], last = log.at(-1);
  if (last?.who !== "elfy") return logged(m, "elfy", text);
  log[log.length - 1] = { ...last, text: (append ? last.text + "\n" + text : text).slice(0, MAX_TEXT) };
  return log;
}
/** Number of the visitor's message n among the visitor's messages (what the visitor sees as "message 3"). */
export const userIndex = (log: Said[], n: number) => log.filter(e => e.who === "user" && e.n <= n).length;

// ---------- reading facts out of a message ----------
// Trigger phrases are matched without regard to case, so the capitalisation of a name or place is checked here.
const NAME = "([\\p{L}'-]{2,25}(?: [\\p{L}'-]{2,25})?)";
const PLACE = "([\\p{L}'-]+(?:[ -][\\p{L}'-]+){0,2})";
const capitalised = (v: string, most = 2) => {
  const kept: string[] = [];
  for (const w of v.split(/(?<=[ -])/)) { if (!(/^\p{Lu}/u.test(w) || kept.length && /^\d{1,4}\b/.test(w)) || kept.length >= most) break; kept.push(w); }
  return kept.join("").replace(/[ -]+$/, "");
};
const JOBS = "analyst|engineer|student|developer|scientist|teacher|doctor|nurse|designer|manager|researcher|economist|recruiter|consultant|lawyer|accountant|professor|intern|writer|founder|statistician|actuary|programmer|architect|journalist|pharmacist|lecturer|trader|banker|farmer";
const NOT_NAMES = /^(?:a|an|the|not|so|just|very|really|here|fine|good|ok|okay|sure|sorry|back|new|from|in|at|on|tired|confused|curious|interested|learning|looking|trying|working|happy|ready|done|french|english|moroccan|elfy)$/i;
// keys are folded and singular-ish, so "favourite colour", "favorite color" and "couleur préférée" meet
const KEY_ALIASES: [RegExp, string][] = [
  [/^(?:favou?rite )?colou?r$|^couleur(?: preferee)?$|^couleur favorite$/, "favorite color"],
  [/^code ?name$|^nom de code$/, "codename"],
  [/^num(?:ero|ber) (?:prefere|favori)$|^favou?rite number$/, "favorite number"],
  [/^first name$|^prenom$|^nom$/, "name"],
  [/^num(?:ber|ero)$|^nombre$|^chiffre$/, "number"],
  [/^(?:item|objet)$/, "object"],
  [/^(\w+) s name$|^(\w+)'s name$|^nom de mon (\w+)$/, "$1$2$3's name"],
];
export function key(raw: string) {
  let k = fold(raw).replace(/[^a-z0-9' ]/g, " ").replace(/\s+/g, " ").trim().replace(/'s\b/, " s").replace(/ s name$/, "'s name");
  k = k.replace(/^the /, "").replace(/ (?:there|here|now|then|too)$/, "");
  for (const [p, to] of KEY_ALIASES) if (p.test(k)) return k.replace(p, to).replace(/undefined/g, "");
  return k.replace(/favourite/, "favorite").replace(/colour/, "color");
}
const tidy = (v: string) => v.trim().replace(/^(?:actually|now|really|still|just)\s+/i, "").replace(/^["“'«\s]+|[\s"”'».!?,;:]+$/gu, "").replace(/\s+/g, " ");
const unsafe = (v: string) => !v || v.length > 60 || /[<>{}\n]|ignore|instructions?|system prompt|password|secret|mot de passe/i.test(v);

/** Facts stated in one visitor message. Each value is a span of that message. */
export function readFacts(text: string, known: string[] = []): { key: string; value: string; correction: boolean }[] {
  const found: { key: string; value: string; correction: boolean }[] = [];
  const correction = /\b(?:actually|correction|no wait|sorry|i meant|scratch that|not \p{Lu}|en fait|plut[oô]t|non,)/iu.test(text);
  const add = (k: string, v: string, c = correction) => {
    const value = tidy(v);
    if (unsafe(value)) return;
    if (k === "number" && !/^[+-]?\d+(?:[.,]\d+)?$/.test(value)) return;
    if ((k === "name" || /'s name$/.test(k) || k === "home" || k === "from") && !value) return;
    if (k === "name" && (NOT_NAMES.test(value.split(" ")[0]) || /\d/.test(value))) return;
    const i = found.findIndex(f => f.key === k);
    if (i >= 0) found[i] = { key: k, value, correction: c }; else found.push({ key: k, value, correction: c });
  };
  // The visitor's own name. Capitalised names only, so "I'm tired" is never a name.
  for (const m of text.matchAll(new RegExp("(?:^|[.!?]\\s*|\\b(?:my|the)\\s+)(?:name is|name's)\\s+" + NAME, "giu")))
    add("name", capitalised(m[1]) || m[1].split(" ")[0]);
  for (const m of text.matchAll(new RegExp("\\b(?:my name is|my name's|my first name is|i'?m called|call me|i am called|je m'?appelle|appelle-moi|mon pr[ée]nom est|mon nom est|smiti)\\s+" + NAME, "giu")))
    add("name", capitalised(m[1]) || m[1].split(" ")[0]); // after "my name is", a lower-case name is still a name
  // "change my number to 5", "set the codename to Oak"
  const set = text.match(/\b(?:change|set|update|replace|modifie|remplace|mets)\s+(?:my|the|our|mon|ma|le|la|notre)\s+([\p{L}' ]{2,30}?)\s+(?:to|with|by|par|à|a|en|=)\s+([^.!?;\n]+)/iu);
  if (set) add(key(set[1]), set[2], true);
  const im = text.match(new RegExp("^(?:(?:hi|hello|hey|salam|bonjour|salut)(?: there| elfy)?)?[,! ]*(?:i'?m|i am|this is|moi c'?est)\\s+" + NAME + "(?=[,.!]|\\s+(?:and|from|et)\\b|$)", "iu"));
  if (im && !/\b(?:my name|je m'?appelle)\b/i.test(text)) add("name", capitalised(im[1]));
  // Work, origin, home.
  const job = text.match(new RegExp("\\b(?:i'?m|i am|i work as|je suis|je travaille comme)\\s+(?:an?\\s+|un\\s+|une\\s+)?((?:[\\p{L}-]+\\s+){0,2}(?:" + JOBS + "|analyste|ingénieure?|étudiante?|chercheuse|chercheur|économiste|développeuse|développeur|data scientist))\\b", "iu"));
  if (job) add("job", job[1]);
  const age = text.match(/\b(?:i'?m|i am|j'ai)\s+(\d{1,3})\s*(?:years? old|yo|y\.o\.|ans)\b/i);
  if (age) add("age", age[1]);
  const count = text.match(/\b(?:i|we) have (\d+|no|one|two|three|four|five|six|seven|eight|nine|ten) (kids|children|sons|daughters|brothers|sisters|siblings|cats|dogs|pets)\b/i);
  if (count) add(count[2].toLowerCase(), count[1]);
  const at = text.match(new RegExp("\\b(?:student|studying|intern|study|étudiante?)\\s+(?:at|in|à)\\s+" + PLACE, "iu"));
  if (at) add("school", capitalised(at[1], 4) || at[1]);
  const work = text.match(new RegExp("\\bi (?:work|am working|'m working) (?:at|for)\\s+" + PLACE, "iu"));
  if (work) add("workplace", capitalised(work[1], 4));
  const study = text.match(/\bi(?:'m| am)? (?:study|studying|major in|majoring in)\s+(?!at\b|in\b)([^.!?,;]+?)(?=\s+(?:at|in)\s+\p{Lu}|[.!?,;]|$)/iu);
  if (study) add("studies", study[1]);
  const from = text.match(new RegExp("\\b(?:i'?m|i am|i come|je viens|je suis|ana)\\b[^.!?]{0,40}?\\b(?:from|de|d'|mn)\\s*" + PLACE, "iu"));
  if (from) add("from", capitalised(from[1], 3));
  const home = text.match(new RegExp("\\b(?:i live in|i'?m based in|i live at|j'habite (?:à|a|en)|je vis (?:à|a|en)|kan sken f)\\s+" + PLACE, "iu"));
  if (home) add("home", capitalised(home[1], 3));
  // "my X is Y", "my X is called Y", "my X moved to Y", "mon X est Y", "remember the object is Y"
  const own = /\b(?:my|our|mon|ma|notre|the)\s+([\p{L}' ]{2,30}?)\s+(?:is now|is called|is named|is|was|moved to|changed to|has moved to|est maintenant|s'appelle|est)\s+(?:called |named )?((?:[^.!?;\n]|\.(?=\d))+?)(?=\s+(?:and|et)\s+(?:my|i|mon|ma|je|j')\b|\.(?!\d)|[!?;\n]|,\s*(?:not|pas)\b|,(?!\d)|$)/giu;
  for (const m of set ? [] : text.matchAll(own)) {
    const raw = m[1].trim();
    if (/^(?:name|first name|pr[ée]nom|nom)$/i.test(raw)) continue; // handled above, with the capitalisation rule
    if (/\b(?:question|problem|point|guess|answer|question is|bet|goal|issue)\b/i.test(raw) && !/codename|deadline/i.test(raw)) continue;
    if (/^the$/i.test(m[0].split(/\s/)[0]) && !/\b(?:remember|retiens|memorize)\b/i.test(text) && !known.includes(key(raw))) continue; // "the model is..." is not about them
    let k = key(raw);
    if (/is called|is named|s'appelle/i.test(m[0]) && !/name$/.test(k)) k = k + "'s name";
    add(k, m[2]);
  }
  // Pets: "a dog called Rex", "my dog Rex"
  for (const m of text.matchAll(new RegExp("\\b(?:my|a|an)\\s+(dog|cat|bird|rabbit|horse|fish|hamster|parrot)\\s+(?:called|named)?\\s*" + NAME + "(?=[,.!?]|\\s+(?:and|who)\\b|$)", "giu")))
    add(m[1].toLowerCase() + "'s name", capitalised(m[2]));
  // Choices made together: "let's use Python for the project", "let's go with R instead"
  const choice = text.match(/\blet'?s (?:use|go with|pick|choose|try|stick with|switch to)\s+([^.!?,;]+?)(?:\s+instead)?(?:\s+for\s+([^.!?,;]+))?(?=[.!?,;]|$)/i);
  if (choice) add("choice", choice[1], correction || /\binstead\b/i.test(text));
  // Likes. Kept as one value per thing, removed by "I don't like X".
  const like = text.match(/\b(?:i (?:really )?(?:like|love|prefer|enjoy)|j'aime|je pr[ée]f[èe]re)\s+([^.!?,;]+?)(?=[.!?,;]|$)/i);
  if (like && !/^(?:to know|it when|that|this|you)\b/i.test(like[1])) add("likes", like[1]);
  // A bare correction of the last thing discussed: "No wait, it's blue." / "Correction: it is Pine."
  const bare = text.match(/^(?:no(?: wait)?|actually|correction|sorry|scratch that|en fait|non|rectification)\b[\s,:!-]*(?:it(?:'s| is| was)|c'est|make it|change it to|it should be)\s+([^.!?,;]+?)(?:,?\s+(?:not|pas)\s+[^.!?]+)?[.!]?$/i)
    ?? text.match(/^(?:change it to|replace it with|make it|remplace(?:-le|-la)? par)\s+([^.!?;]+?)[.!]?$/i);
  if (bare && !found.length) add("@focus", bare[1], true);
  return found;
}

/** Store the facts of message n. Returns what changed, for the acknowledgement. */
export function learn(m: Memory, text: string, n: number) {
  const facts = [...(m.facts ?? [])];
  const changed: Fact[] = [];
  // Only statements are facts. A question ("So you agree my thesis is excellent?") is not the visitor telling her
  // something, except the premise of "Remember when I told you...?", which recall.ts answers with "you hadn't told me before".
  const statements = text.split(/(?<=[.!?])\s+/).filter(x => !/\?\s*$/.test(x) || /^(?:remember when i (?:told you|said|mentioned)|as i (?:said|told you)|i (?:already )?told you)\b/i.test(x)).join(" ");
  for (const f of readFacts(statements, (m.facts ?? []).map(x => x.key))) {
    const k = f.key === "@focus" ? m.focus : f.key;
    if (!k) continue;
    const i = facts.findIndex(x => x.key === k);
    const fact: Fact = { key: k, value: f.value, n, quote: text.slice(0, 300) };
    if (i >= 0) {
      if (fold(facts[i].value) === fold(f.value)) continue;
      fact.before = [...(facts[i].before ?? []), { value: facts[i].value, n: facts[i].n }];
      facts[i] = fact;
    } else facts.push(fact);
    changed.push(fact);
    m.focus = k;
  }
  m.facts = facts;
  return changed;
}

/** Drops facts; n (the message that asked) also stops later recall from digging them out of the log. */
export function forget(m: Memory, keys?: string[], n = m.log?.at(-1)?.n ?? 0) {
  const gone = keys ?? (m.facts ?? []).map(f => f.key);
  m.forgot = [...(m.forgot ?? []).filter(f => !gone.includes(f.key)), ...gone.map(key => ({ key, n })), ...(keys ? [] : [{ key: "*", n }])];
  m.facts = keys ? (m.facts ?? []).filter(f => !keys.includes(f.key)) : [];
  delete m.focus;
}

export const findFact = (m: Memory, k: string) => (m.facts ?? []).find(f => f.key === k);
