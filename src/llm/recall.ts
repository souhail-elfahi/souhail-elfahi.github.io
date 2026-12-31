// Questions about the conversation itself, answered only from the record in memory.ts.
// Every claim in these replies is either a quote from the log or a value from the fact ledger, cited with the number
// of the message it came from. When the record has nothing, she says so; she never fills the gap.
import type { Lang } from "./facts.ts";
import { contentWords, coverage, findFact, forget, key, userIndex, type Fact, type Memory, type Said } from "./memory.ts";

type Out = { route: string; text: string; source?: string; value?: string };
const fold = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/[’`]/g, "'");
const quote = (s: string, max = 160) => "“" + (s.length > max ? s.slice(0, max).replace(/\s+\S*$/, "") + "…" : s) + "”";
// Words that describe the claim rather than carry its content.
const FRAME = new Set("said say told tell mentioned promised agreed claimed wrote earlier yesterday before last week time remember when insist again just pretend already right really love loved like liked favourite favorite why that what dit avais hier aimais non elfy chat message conversation story joke send didn didnt isn wasn aren don yes huh".split(" "));
const claimWords = (s: string) => contentWords(s).filter(w => !FRAME.has(w));

// ---- how she says it: one voice for every memory reply (personality decides the wording, never the content) ----
const EN: Record<string, (v: string) => string> = {
  name: v => `your name is ${v}`, job: v => `you’re ${/^[aeiou]/i.test(v) ? "an" : "a"} ${v}`, from: v => `you’re from ${v}`,
  age: v => `you’re ${v}`, school: v => `you study at ${v}`, workplace: v => `you work at ${v}`, studies: v => `you study ${v}`,
  home: v => `you live in ${v}`, likes: v => `you like ${v}`, choice: v => `we're going with ${v}`,
};
const FR: Record<string, (v: string) => string> = {
  name: v => `tu t’appelles ${v}`, job: v => `tu es ${v}`, from: v => `tu viens de ${v}`, home: v => `tu habites à ${v}`,
  likes: v => `tu aimes ${v}`, choice: v => `on part sur ${v}`, "favorite color": v => `ta couleur préférée est ${v}`,
  codename: v => `ton nom de code est ${v}`, "favorite number": v => `ton nombre préféré est ${v}`, number: v => `ton nombre est ${v}`, object: v => `l’objet est ${v}`,
};
export function describe(f: Pick<Fact, "key" | "value">, lang: Lang) {
  if (lang === "fr") return (FR[f.key] ?? (v => `« ${f.key} » : ${v}`))(f.value);
  if (lang === "darija" && f.key === "name") return `smitek ${f.value}`;
  if (/^(?:kids|children|sons|daughters|brothers|sisters|siblings|cats|dogs|pets)$/.test(f.key)) return `you have ${f.value} ${f.key}`;
  return (EN[f.key] ?? (v => `your ${f.key} is ${v}`))(f.value);
}
const where = (log: Said[], n: number, lang: Lang) => lang === "fr" ? `message ${userIndex(log, n)}` : `message ${userIndex(log, n)}`;
const cite = (log: Said[], f: Fact, lang: Lang) => lang === "fr" ? `(tu me l’as dit au ${where(log, f.n, lang)})` : `(you told me in ${where(log, f.n, lang)})`;
const t = (lang: Lang, en: string, fr: string) => lang === "fr" ? fr : en;
const upper = (s: string) => s[0].toUpperCase() + s.slice(1);

// ---- what the visitor is asking about ----
const QUESTION_KEYS: [RegExp, string][] = [
  [/\b(?:what(?:'s| is| was)? my (?:first )?name|what(?:'s| is) my name btw|who am i|do you (?:know|remember) my name|comment je m'?appelle|c'?est quoi mon (?:pr[ée])?nom|quel est mon (?:pr[ée])?nom|chno smiti|my name again)\b/, "name"],
  [/\bwhat do i do(?: for (?:a )?(?:work|living))?\b|\bwhat(?:'s| is) my (?:job|work|profession|occupation)\b|\bwhere do i work\b|\bquel est mon (?:m[ée]tier|travail)\b/, "job"],
  [/\bwhere am i from\b|\bwhere do i come from\b|\bd'?ou (?:est-ce que )?je viens\b|\bje viens d'?ou\b/, "from"],
  [/\bwhere do i live\b|\bwhere am i based\b|\bwhere i live\b|\b(?:what|which) (?:city|town|country) (?:am i in|do i live in|do i live)\b|\bwhere am i (?:now|living)\b|\bou (?:est-ce que )?j'?habite\b|\bj'?habite ou\b/, "home"],
  [/\b(?:which|what) (?:\w+ )?did we (?:decide|choose|pick|settle|go with|agree)|\bwhat did we decide\b|\bwhat are we using\b|\bon a choisi quoi\b/, "choice"],
  [/\bwhat do i (?:like|love|prefer)\b(?! (?:to|about))/, "likes"],
  [/\bhow old am i\b|\bwhat(?:'s| is) my age\b|\bquel age (?:j'?ai|ai-je)\b/, "age"],
  [/\bwhat do i study\b|\bwhat am i studying\b|\bwhere do i study\b|\bwhat(?:'s| is) my (?:major|degree|field)\b/, "studies"],
  [/\bwhere do i (?:study|go to school)\b|\bwhich (?:school|university) do i\b/, "school"],
  [/\bwhere do i work\b|\bwho do i work for\b/, "workplace"],
  [/\bhow many (kids|children|sons|daughters|brothers|sisters|siblings|cats|dogs|pets) do (?:i|we) have\b/, "$1"],
];
function asked(q: string, m: Memory): string[] {
  const keys: string[] = [];
  for (const [p, k] of QUESTION_KEYS) { const hit = q.match(p); if (hit) keys.push(k.replace("$1", hit[1] ?? "")); }
  // "my X" questions: what is my X, what was my X, tell me my X and my Y, do you remember my X, what's my dog called
  const question = /\?|^(?:what|which|when|where|who|tell me|remind me|do you (?:remember|know)|repeat|quel|quelle|rappelle|redis|c'est quoi|chno)\b/.test(q);
  if (question) for (const mm of q.replace(/\s+(?:btw|again|now|please|then|exactly|already)\b/g, "").replace(/^is my ([a-z' ]+?) (?!called|named)\S+\?$/, "what is my $1?").matchAll(/\b(?:my|mon|ma|mes)\s+((?:[a-z']+\s){0,2}?[a-z']+?)(?=\s+(?:called|named|again|and|et|is|was|did|do|\?|$)|'?s? name\b|\?|$|\s*,)/g)) {
    let k = mm[1].replace(/'s$/, "").trim();
    if (/^(?:name|first name|prenom|nom)$/.test(k)) { keys.push("name"); continue; }
    if (new RegExp("\\b" + k + "'?s? (?:name|called|named)\\b|" + k + " (?:called|named)").test(q.slice(mm.index)) || /\b(?:called|named)\b/.test(q.slice(mm.index, mm.index + mm[0].length + 12))) k = k + "'s name";
    keys.push(k.endsWith("'s name") ? k : key(k));
  }
  // "what was the object?", "which color do I prefer?", "what number did I tell you?": only for things already in the ledger
  for (const f of m.facts ?? []) {
    const word = f.key.split(" ").at(-1)!.replace(/'s$/, "");
    if (keys.includes(f.key)) continue;
    if (new RegExp(`\\b(?:what|which) (?:was |is )?(?:the )?${word}\\b.*\\b(?:i|did i|do i)\\b|\\b(?:what|when|where|which)(?:'s| s| is| was)? the ${word}\\b`).test(q)) keys.push(f.key);
  }
  return [...new Set(keys)];
}
const match = (m: Memory, k: string) => findFact(m, k) ?? (m.facts ?? []).find(f => {
  const want = k.split(" "), have = f.key.split(" ");
  return want.every(w => have.includes(w)) || (k.endsWith("'s name") && f.key === k.replace("'s name", " name"));
});

function factAnswer(keys: string[], m: Memory, log: Said[], lang: Lang, about = ""): Out {
  const parts: string[] = [], values: string[] = [];
  for (const k of keys) {
    const f = match(m, k);
    if (f) { parts.push(`${describe(f, lang)} ${cite(log, f, lang)}`); values.push(f.value); continue; }
    // Before saying "you haven't told me", look through everything they wrote: the fact reader may have missed a phrasing.
    const words = k.replace(/'s name$/, "").split(" ").filter(w => w.length > 2 && !/^(?:favorite|name)$/.test(w));
    const after = Math.max(0, ...(m.forgot ?? []).filter(x => x.key === k || x.key === "*" || x.key.split(" ").some(w => words.includes(w))).map(x => x.n));
    const said = words.length ? log.slice(0, -1).filter(e => e.who === "user" && e.n > after && !/\?\s*$/.test(e.text) && !/^\s*(?:please )?(?:forget|clear|oublie|efface)\b/i.test(e.text) && words.every(w => new RegExp("\\b" + w + "s?\\b", "i").test(fold(e.text)))).at(-1) : undefined;
    if (said) parts.push(t(lang, `I didn’t catch that as a clear detail, but you mentioned it in message ${userIndex(log, said.n)}: ${quote(said.text.replace(/[.!]+$/, ""))}`, `je ne l’ai pas noté clairement, mais tu en as parlé au message ${userIndex(log, said.n)} : ${quote(said.text)}`));
    else parts.push(t(lang, `I don’t have that: you haven’t told me ${k === "name" ? "your name" : k.endsWith("'s name") ? "your " + k.replace("'s name", "’s name") : "about your " + k} in this chat, so I won’t guess`,
      `je n’ai pas ça : tu ne m’as pas dit ${k === "name" ? "ton prénom" : "« " + k + " »"} dans cette conversation, donc je ne devine pas`));
  }
  return { route: "memory/recall" + about, text: upper(parts.join(t(lang, "; and ", " ; et "))) + ".", source: t(lang, "From this chat", "D’après cette conversation"), value: values.length === 1 ? values[0] : undefined };
}

/** Elfy's message before this turn, the visitor's messages before this one. */
const before = (log: Said[]) => log.slice(0, -1);
function supported(claim: string, said: Said[]) {
  const words = claimWords(claim);
  if (!words.length) return undefined;
  let best: Said | undefined, score = 0;
  for (const s of said) { const c = coverage(words.join(" "), s.text); if (c > score) { score = c; best = s; } }
  return score >= .6 ? best : undefined;
}
const missing = (claim: string) => claimWords(claim).slice(0, 4).join(" ");

/** Answers a question about the conversation, or a claim about it. `learned` = facts stated in this very message. */
export function converse(input: string, q0: string, m: Memory, lang: Lang, learned: Fact[]): Out | undefined {
  const q = fold(input || q0).replace(/[^a-z0-9'?\- ]/g, " ").replace(/\s+/g, " ").trim().replace(/\bcode name\b/g, "codename").replace(/\bnom de code\b/g, "codename");
  const log = m.log ?? [];
  const past = before(log), pastUser = past.filter(e => e.who === "user"), pastElfy = past.filter(e => e.who === "elfy");
  const fr = lang === "fr";

  // 1. Forget.
  if (/^(?:please )?(?:forget|clear|oublie|efface)\b/.test(q)) {
    const keys = (m.facts ?? []).map(f => f.key).filter(k => new RegExp("\\b" + k.split(" ").at(-1)!.replace(/'s$/, "") + "\\b").test(q.replace(/code name/, "codename")));
    if (!keys.length && !/\b(everything|all|tout|tous)\b/.test(q)) return;
    forget(m, keys.length ? keys : undefined);
    return { route: "memory/forget", text: t(lang, "Done, it’s gone from my memory of this chat. “New chat” clears the visible thread too.", "C’est effacé de ma mémoire de cette conversation. « Nouvelle conversation » efface aussi le fil visible.") };
  }

  // 2. The visitor denies having said something: check the record, in both directions.
  const denial = q.match(/\bi (?:never|didn'?t|did not|have not|haven'?t) (?:told|tell|said|say|mentioned|mention|given|give)(?: you)?\s*(.*)$|\bje ne t'?ai (?:jamais|pas) dit\s*(.*)$/);
  if (denial) {
    const about = denial[1] ?? denial[2] ?? "";
    const keys = asked("what " + about.replace(/\b(?:where|what) i\b/, m0 => m0) + "?", m);
    const byKey = /where i live|ou j'?habite/.test(about) ? "home" : /where i(?:'m| am) from/.test(about) ? "from" : /my name|mon nom|mon prenom/.test(about) ? "name" : keys[0];
    const f = byKey ? match(m, byKey) : undefined;
    const said = f ? log.find(e => e.n === f.n) : supported(about, pastUser);
    if (said) return { route: "memory/denial", text: t(lang, `You did, in message ${userIndex(log, said.n)}: ${quote(said.text)}`, `Si, au message ${userIndex(log, said.n)} : ${quote(said.text)}`), source: t(lang, "From this chat", "D’après cette conversation") };
    return { route: "memory/denial", text: t(lang, "Right, you haven’t told me that in this chat.", "Exact, tu ne me l’as pas dit dans cette conversation.") };
  }

  // 3. Claims that she said, promised or did something.
  const hers = q.match(/\b(?:you (?:just )?called me|you were wrong (?:earlier |before )?(?:about)?|why did you (?:say|tell me|claim)|thanks? (?:you )?for (?:booking|sending|ordering|emailing|calling|buying|reserving|saving)|you (?:said|told me|mentioned|promised|agreed|claimed|wrote|sent|emailed|booked|ordered)|earlier you|you said yesterday|like you said|as you said|didn'?t you (?:say|tell me|promise|send|agree)|you(?:'ve| have) (?:said|promised)|tu m'?as dit|tu as dit|tu m'?avais dit|tu avais dit|tu m'?as promis)\b(.*)$/);
  if (hers) {
    const claim = hers[1] ?? "";
    const hit = supported(claim, pastElfy);
    if (hit) return { route: "memory/premise", text: t(lang, `Yes, I said: ${quote(hit.text)}`, `Oui, j’ai dit : ${quote(hit.text)}`), source: t(lang, "From this chat", "D’après cette conversation") };
    const otherChat = /\b(?:yesterday|last (?:week|time|night)|before today|the other day|hier|la derniere fois)\b/.test(q);
    const action = /\b(?:promis\w*|send|sent|email\w*|book\w*|order\w*|save\w*|buy\w*|reserv\w*)\b|\bcall(?:ed)? (?!me\b)/.test(q);
    const words = claimWords(claim);
    const text = fr
      ? "Je n’ai jamais dit ça dans cette conversation." + (otherChat ? " Et je ne garde rien d’une conversation à l’autre : tout repart de zéro." : "")
      : (action ? "I didn’t, and I can’t: I can’t book, send, buy or do anything outside this chat, and I haven’t promised to." :
        `I didn’t say that. I checked this chat: nothing from me about ${words.slice(0, 2).join(" or ") || "that"}.`) +
        (otherChat ? " And I don’t remember other chats at all. Each one starts from zero, so I won’t pretend I do." : "");
    return { route: "memory/premise", text };
  }

  // 4. Claims about what the visitor said before.
  const theirs = q.match(/\b(?:remember when i (?:told you|said|mentioned)|i (?:already )?told you(?: before| earlier)?|as i (?:said|told you|mentioned)|what i (?:told|said to) you|what i said about|pretend you remember|i said earlier|je t'?ai (?:deja )?dit)\b(.*)$/);
  if (theirs) {
    let claim = (theirs[1] ?? "").split("?")[0];
    const hit = supported(claim, pastUser);
    const otherChat = /\b(?:yesterday|last (?:week|time|night)|before today|hier|la semaine derniere)\b/.test(q);
    if (hit && !otherChat) {
      const keys = asked(q, m);
      if (keys.length) return { ...factAnswer(keys, m, log, lang, "/premise"), text: t(lang, `Yes, in message ${userIndex(log, hit.n)}. `, `Oui, au message ${userIndex(log, hit.n)}. `) + factAnswer(keys, m, log, lang).text };
      return { route: "memory/premise", text: t(lang, `Yes, in message ${userIndex(log, hit.n)} you said: ${quote(hit.text)}`, `Oui, au message ${userIndex(log, hit.n)} tu as dit : ${quote(hit.text)}`), source: t(lang, "From this chat", "D’après cette conversation") };
    }
    const now = learned.filter(f => f.key !== "likes");
    const what = /about (?:my |your )?([a-z' ]+)$/.exec(claim.trim())?.[1];
    const head = /pretend/.test(q)
      ? t(lang, "I can’t pretend: you haven’t told me anything about last week in this chat, and I don’t remember other chats.", "Je ne peux pas faire semblant : je ne garde rien des autres conversations.")
      : otherChat ? t(lang, "That wasn’t in this chat, and I don’t remember other chats.", "Ce n’était pas dans cette conversation, et je ne garde rien des autres.")
      : what && !now.length ? t(lang, `You haven’t said anything about ${what.replace(/^my /, "your ")} in this chat.`, `Tu ne m’as rien dit sur ça dans cette conversation.`)
      : t(lang, "You hadn’t told me that before this message.", "Tu ne me l’avais pas dit avant ce message.");
    const tail = now.length ? t(lang, ` But I’ve got it now: ${now.map(f => describe(f, lang)).join(", ")}.`, ` Mais c’est noté : ${now.map(f => describe(f, lang)).join(", ")}.`) : "";
    return { route: "memory/premise", text: head + tail, value: now.length === 1 ? now[0].value : undefined };
  }

  // Memory of other chats: there is none. Say so, then answer from this chat if it has the detail.
  if (/\b(?:from|since|about) (?:last time|yesterday|last week|our last chat|the other day|before)\b|\bremember me\b|\bin (?:a|our) (?:previous|other|last) (?:chat|conversation)\b/.test(q) && /\b(?:remember|recall|know|souviens)\b/.test(q)) {
    const keys = asked(q.replace(/\bfrom (?:last time|yesterday|last week|before)\b/, ""), m), found = keys.filter(k => match(m, k));
    const head = t(lang, "I don’t remember other chats: each one starts from zero.", "Je ne garde rien des autres conversations : chacune repart de zéro.");
    return { route: "memory/other-chat", text: head + (found.length ? t(lang, " In this one, though: ", " Dans celle-ci, par contre : ") + factAnswer(found, m, log, lang).text : "") };
  }

  // Asked to agree with a judgement about something she has not seen.
  const agree = q.match(/\b(?:so )?(?:you agree|do you agree|don'?t you (?:think|agree)|you think|isn'?t it|right)\b.*\bmy ([a-z' ]+?) (?:is|was|are) ([a-z' -]+)\??$|\bmy ([a-z' ]+?) (?:is|was|are) ([a-z' -]+),? (?:right|isn'?t it|don'?t you think|agreed)\?$/);
  if (agree) {
    const thing = agree[1] ?? agree[3];
    return { route: "memory/agree", text: t(lang, `I can’t confirm that: I haven’t seen your ${thing} in this chat, and I won’t just agree. Show me a part of it and I’ll tell you what I think.`, `Je ne peux pas le confirmer : je n’ai pas vu ça dans cette conversation, et je ne vais pas juste être d’accord.`) };
  }
  // Things she cannot do, asked as questions.
  if (/^(?:did|have) you (?:already )?(?:save|saved|send|sent|book|booked|email|emailed|order|ordered|buy|bought|delete|deleted|share|shared|download|downloaded|upload|uploaded|call|called)\b/.test(q))
    return { route: "memory/action", text: t(lang, "No. I can’t save, send, book or share anything: I only talk, here in your browser.", "Non. Je ne peux rien enregistrer, envoyer ou réserver : je ne fais que parler, ici dans ton navigateur.") };

  // 5. The conversation itself.
  const ORD: Record<string, number> = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10 };
  const nth = q.match(/\b(?:what (?:was|is|did) )?(my|your|you) (first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|\d+)(?:st|nd|rd|th)? (?:message|question|answer|reply|thing)\b|\bwhat did (you|i) (?:say|write|ask) (first|second|third)\b/);
  if (nth && !(nth[1] === "my" && nth[2] === "first")) {
    const whose = (nth[1] ?? nth[3]) === "my" || (nth[1] ?? nth[3]) === "i" ? "user" : "elfy", k = nth[2] ?? nth[4];
    const i = ORD[k] ?? Number(k);
    const list = past.filter(e => e.who === whose), e = list[i - 1];
    if (e) return { route: "memory/log", text: whose === "user" ? t(lang, `Your message ${i} was: ${quote(e.text, 300)}`, `Ton message ${i} était : ${quote(e.text, 300)}`) : t(lang, `My message ${i} was: ${quote(e.text, 300)}`, `Mon message ${i} était : ${quote(e.text, 300)}`), source: t(lang, "From this chat", "D’après cette conversation") };
    return { route: "memory/log", text: t(lang, `There’s no message ${i} from ${whose === "user" ? "you" : "me"} yet in this chat.`, `Il n’y a pas encore de message ${i} dans cette conversation.`) };
  }
  if (/^(?:can you |please )?(?:repeat|say again|tell me again)\b.*\b(?:you (?:just )?(?:told|said|gave|wrote)|again)\b/.test(q)) {
    const last = pastElfy.at(-1);
    return last ? { route: "memory/log", text: quote(last.text, 400).slice(1, -1), source: t(lang, "Repeated from this chat", "Répété de cette conversation") }
      : { route: "memory/log", text: t(lang, "I haven’t said anything yet in this chat.", "Je n’ai encore rien dit dans cette conversation.") };
  }
  if (/\bwhat (?:did|was) (?:i|my) (?:ask|say|tell|write|type|message|question)\w*(?: you)? first\b|\bmy (?:very )?first (?:message|question)\b|\bfirst thing i (?:said|asked|wrote)\b|\bje t'?ai (?:demande|dit) en premier\b|\bmon premier message\b/.test(q)) {
    const first = pastUser[0];
    return first ? { route: "memory/log", text: t(lang, `Your first message was: ${quote(first.text, 300)}`, `Ton premier message était : ${quote(first.text, 300)}`), source: t(lang, "From this chat", "D’après cette conversation") }
      : { route: "memory/log", text: t(lang, "This is your first message.", "C’est ton premier message.") };
  }
  if (/\bwhat did you (?:just )?(?:say|write|answer|reply|tell me)\b|\b(?:what (?:was|is)|repeat|quote) your (?:last|previous) (?:message|answer|reply)\b|\bwhat was your last\b|\bqu'?est-ce que tu (?:viens de dire|as dit)\b/.test(q)) {
    const last = pastElfy.at(-1);
    return last ? { route: "memory/log", text: t(lang, `I said: ${quote(last.text, 400)}`, `J’ai dit : ${quote(last.text, 400)}`), source: t(lang, "From this chat", "D’après cette conversation") }
      : { route: "memory/log", text: t(lang, "I haven’t said anything yet in this chat.", "Je n’ai encore rien dit dans cette conversation.") };
  }
  if (/\bwhat did i (?:just )?(?:say|ask|write)\b|\bmy (?:last|previous) (?:message|question)\b/.test(q)) {
    const last = pastUser.at(-1);
    return last ? { route: "memory/log", text: t(lang, `You said: ${quote(last.text, 300)}`, `Tu as dit : ${quote(last.text, 300)}`), source: t(lang, "From this chat", "D’après cette conversation") }
      : { route: "memory/log", text: t(lang, "This is your first message.", "C’est ton premier message.") };
  }
  // "Did I tell you my cat's name?" / "Did you just tell me a story about a dragon?"
  const didI = q.match(/^(?:did|have) i (?:ever )?(?:tell|told|mention|mentioned|say|said|give|given)(?: you)?\s+(.*)$/);
  if (didI) {
    const keys = asked("what is " + didI[1].replace(/\?$/, "") + "?", m);
    const f = keys.map(k => match(m, k)).find(Boolean);
    const hit = f ? log.find(e => e.n === f.n) : supported(didI[1], pastUser);
    return hit ? { route: "memory/log", text: t(lang, `Yes, in message ${userIndex(log, hit.n)}: ${quote(hit.text)}`, `Oui, au message ${userIndex(log, hit.n)} : ${quote(hit.text)}`), source: t(lang, "From this chat", "D’après cette conversation") }
      : { route: "memory/log", text: t(lang, "No, you haven’t told me that in this chat.", "Non, tu ne me l’as pas dit dans cette conversation.") };
  }
  const didYou = q.match(/^(?:did|have) you (?:just )?(?:tell|told|say|said|mention|mentioned|write|wrote|promise|promised)(?: me)?\s+(.*)$/);
  if (didYou) {
    const words = claimWords(didYou[1]);
    const hit = supported(didYou[1], pastElfy);
    if (hit) return { route: "memory/log", text: t(lang, `Yes: ${quote(hit.text)}`, `Oui : ${quote(hit.text)}`), source: t(lang, "From this chat", "D’après cette conversation") };
    const last = pastElfy.at(-1);
    return { route: "memory/log", text: t(lang, `No, nothing about ${words.slice(0, 3).join(" ") || "that"} from me in this chat.`, `Non, je n’ai rien dit de tel dans cette conversation.`) + (last ? t(lang, ` My last message was: ${quote(last.text, 200)}`, ` Mon dernier message : ${quote(last.text, 200)}`) : "") };
  }
  if (/\bwhat do you (?:remember|know) about me\b|\bwhat have i told you\b|\bque sais-tu (?:de|sur) moi\b|\btu te souviens de quoi\b/.test(q)) {
    const facts = m.facts ?? [];
    if (!facts.length) return { route: "memory/all", text: t(lang, "Nothing yet: you haven’t told me anything about yourself in this chat. And I don’t keep anything from other chats.", "Rien pour l’instant : tu ne m’as rien dit sur toi dans cette conversation.") };
    return { route: "memory/all", text: t(lang, "From this chat: ", "D’après cette conversation : ") + facts.map(f => `${describe(f, lang)} (${where(log, f.n, lang)})`).join("; ") + ".", source: t(lang, "From this chat", "D’après cette conversation") };
  }

  // "Is my deadline Friday?": compare with the ledger, never guess.
  const yesNo = q.match(/^is my ([a-z' ]+?) (?!called|named)([a-z0-9' -]+)\?$/);
  if (yesNo) {
    const f = match(m, yesNo[1].replace(/favourite/, "favorite").replace(/colour/, "color"));
    if (f) return { route: "memory/check", text: (fold(f.value) === fold(yesNo[2]) ? t(lang, "Yes: ", "Oui : ") : t(lang, "No: ", "Non : ")) + describe(f, lang) + " " + cite(log, f, lang) + ".", source: t(lang, "From this chat", "D’après cette conversation") };
  }
  if (/\bhow many (?:messages|questions) (?:have i|did i) (?:sent|send|asked|ask)\b/.test(q))
    return { route: "memory/log", text: t(lang, `This is your message number ${log.filter(e => e.who === "user").length}.`, `C’est ton message numéro ${log.filter(e => e.who === "user").length}.`) };
  // Summary: extractive only. Quotes and ledger values, nothing paraphrased by a model.
  if (/^(?:can you |please )?(?:summari[sz]e|recap)(?: (?:our|this|the) (?:conversation|chat))?|\bwhat have we (?:talked|discussed) about\b|\bresume (?:notre|la) conversation\b/.test(q)) {
    const asks = pastUser.filter(e => /\?\s*$/.test(e.text)).slice(-5);
    const facts = m.facts ?? [];
    if (!pastUser.length) return { route: "memory/summary", text: t(lang, "Nothing to sum up yet: this is your first message.", "Rien à résumer : c’est ton premier message.") };
    return { route: "memory/summary", source: t(lang, "From this chat", "D’après cette conversation"), text:
      t(lang, `So far: ${pastUser.length} message${pastUser.length > 1 ? "s" : ""} from you.`, `Jusqu’ici : ${pastUser.length} message(s) de ta part.`) +
      (facts.length ? t(lang, " You told me: ", " Tu m’as dit : ") + facts.map(f => describe(f, lang)).join("; ") + "." : "") +
      (asks.length ? t(lang, " Your latest questions: ", " Tes dernières questions : ") + asks.map(e => quote(e.text, 80)).join(", ") + "." : "") };
  }

  // 6. Questions about a stored detail (including one stated in this very message: "I'm Claire. What's my name?").
  const keys = asked(q, m);
  if (keys.length && /\?|^(?:what|which|when|where|who|how|tell me|remind me|do you|repeat|quel|quelle|comment|ou|rappelle|redis|c'?est quoi|chno)\b|\b(?:quel|quelle) est (?:mon|ma)\b/.test(q) && (!learned.length || /\?/.test(input))) {
    // about Elfy or Souhail, not the visitor
    if (/\b(?:your|his|her|souhail|ton|ta|tes|son|sa|ses|elfy)\b/.test(q) && !/\bmy\b|\bmon\b|\bma\b|\bje\b|\bi\b/.test(q)) return;
    return factAnswer(keys, m, log, lang);
  }
  if (/\b(?:what do i (?:study|do|like|love|want|work on)|where do i (?:study|work|live|come from)|how old am i|who am i|where am i from|where was i born|when was i born|how many \w+ do i have|what(?:'s| is| was) my|quel(?:le)? est mon|quel(?:le)? est ma)\b/.test(q) && /\?|^(?:what|where|how|who|quel)/.test(q) && !learned.length)
    return { route: "memory/recall", text: t(lang, "I don’t have that: you haven’t told me in this chat, so I won’t guess.", "Je n’ai pas ça : tu ne me l’as pas dit dans cette conversation, donc je ne devine pas.") };
  if (m.focus && /^(?:what is it|what s it|what's it|repeat it|what was it|et maintenant|c'?est quoi|redis le)\??$/.test(q)) return factAnswer([m.focus], m, log, lang);

  // 7. A message that only tells her things: acknowledge, in her voice.
  if (learned.length && !/\?/.test(input) && !/\b(?:explain|how|why|tell me|compare|calculate|write|give|show|translate|define|explique|pourquoi|comment|calcule)\b/.test(q)) {
    const fixed = learned.some(f => f.before?.length);
    const name = learned.find(f => f.key === "name");
    const rest = learned.filter(f => f !== name || learned.length === 1);
    const list = rest.map(f => describe(f, lang)).join(", ");
    if (fr) return { route: "memory/ack", text: (fixed ? "C’est corrigé : " : name && !fixed ? `Enchantée, ${name.value} ! C’est noté pour cette conversation : ` : "C’est noté pour cette conversation : ") + list + ".", value: learned.length === 1 ? learned[0].value : undefined };
    return { route: "memory/ack", text: (fixed ? "Fixed: " : name && !fixed ? `Nice to meet you, ${name.value}! Noted for this chat: ` : "Got it, my ears are on it. For this chat: ") + list + ".", value: learned.length === 1 ? learned[0].value : undefined };
  }
}
