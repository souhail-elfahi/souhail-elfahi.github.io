import type { Lang } from "../facts.ts";
import type { Elfy } from "./engine.js";
import persona from "../persona.json" with { type: "json" };

const sheet=new Set(persona.canon.flatMap(b=>b.say));
const fromSheet=(text:string)=>sheet.has(text.trim());

export type Prompt = { history:string[]; lang:Lang; creative:boolean; long:boolean; identity:boolean;
  // Grounded mode: the network answers the question from these notes (retrieved cards), and is shown only if verified.
  notes?:string; question?:string };
const fold=(s:string)=>s.toLowerCase().normalize("NFD").replace(/\p{M}/gu,"");
const words=(s:string)=>fold(s).match(/[a-z0-9]+/g)??[];
export const notesPrompt=(notes:string[],question:string)=>"Notes:\n"+notes.map((n,i)=>`[${i+1}] ${n}`).join("\n")+"\n\nQuestion: "+question;
// A grounded answer must be built from the notes: no new words beyond a few connectives, no new numbers,
// the question's language, no repeated 4-word span, a finished sentence, and no refusal when notes were given.
export function grounded(text:string, p:Prompt) {
  if(!p.notes || !text.trim() || /[�{}<>]|https?:/.test(text) || !/[.!?…)»"”]$/.test(text)) return false;
  const source=new Set(words(p.notes+" "+(p.question??"")));
  const w=words(text);
  if(w.length<5 || w.filter(x=>!source.has(x)).length > Math.max(1,Math.floor(w.length*.08))) return false;
  // The network was trained to select and restate evidence, so every 3-word span must come from the notes:
  // this catches fluent corruptions like "as extreme as the one true" that a word check lets through.
  const n=words(p.notes), spans=new Set<string>();
  for(let i=2;i<n.length;i++) spans.add(n.slice(i-2,i+1).join(" "));
  // One novel span is tolerated only at the start (restating the subject); anywhere else it changes the claim.
  for(let i=3;i<w.length;i++) if(!spans.has(w.slice(i-2,i+1).join(" "))) return false;
  const nums=(s:string)=>s.match(/\d+(?:[.,]\d+)?/g)??[];
  const allowed=new Set(nums(p.notes));
  if(nums(text).some(n=>!allowed.has(n))) return false;
  if(/won.t guess|ne pas deviner|don.t cover|n.en parlent pas/i.test(text)) return false;
  const en=(text.match(/\b(the|is|and|of|a|to|in|it)\b/gi)??[]).length, fr=(text.match(/\b(le|la|les|est|et|des|une|du|un)\b/gi)??[]).length;
  if(p.lang==="fr" ? fr<=en : en<=fr) return false;
  const grams=new Set<string>();
  for(let i=3;i<w.length;i++){ const g=w.slice(i-3,i+1).join(" "); if(grams.has(g)) return false; grams.add(g); }
  return true;
}
// Never show an unverified partial. Confidence is a veto, not a measure of truth.
export function acceptable(text:string, p:Prompt) {
  if(!text.trim() || /[�{}<>]|https?:|@|[^\s]{44}|(.)\1{8}/iu.test(text)) return false;
  if (/\b(?:souhail|elfahi|stagehunt|chatgpt|openai|hypertorch|facebook|microsoft|training data|training on|parameters?|millions?|trained|my model|my developer|my creator|i am human|i.m human|human being|as an ai|favorite answer|strong preference|probably not|favourite answer|SSalut|je suis humain|je suis humaine)\b/i.test(text)) return false;
  if(p.identity && !/\bElfy\b/i.test(text)) return false;
  // Her model sees only the current message (history = [asked]), so anything it says about earlier turns or about
  // the visitor's words is made up: "You're probably right" answered to "hello" is the case that showed it.
  if(/\b(?:you(?:'|’)re (?:probably |absolutely |totally )?right|check that answer|you (?:said|told me|mentioned|asked|wrote)|as I (?:said|mentioned)|I (?:already )?told you|earlier|last time|we talked|remember when|that answer|sorry about that|I miss sometimes)\b/i.test(text)) return false;
  // Life story only from her character sheet: a sampled line about birth, family, food or home must be a sheet line.
  if(/\b(?:woke up|born|grew up|mother|father|mom|dad|parents|family|childhood|birthday|eat|ate|hungry|sleep|live|living|home|laptop)\b/i.test(text) && !fromSheet(text)) return false;
  if(!/[.!?…»"”)]$/.test(text)) return false;
  const en=/\b(the|and|my|hello|your|you|with|this|that|i|why|because|what|how|hey|hi)\b/i.test(text);
  const fr=/\b(je|bonjour|salut|mon|les|une|suis|avec|tu|toi|vous|tes|moi|pourquoi|voici)\b/i.test(text);
  if(p.lang==="fr" ? !fr||en : p.lang==="en" ? fr : en||fr) return false;
  const words=text.toLowerCase().split(/\s+/);
  const seen=new Set<string>();
  for(let i=3;i<words.length;i++) {
    const gram=words.slice(i-3,i+1).join(" ");
    if(seen.has(gram)) return false;
    seen.add(gram);
  }
  return true;
}
// Grounded reading costs one engine step per prompt token. msPerToken is measured on this device at load time;
// if the whole answer would take longer than the budget, the written card is shown instead (it is already correct).
export const READING_BUDGET_MS = 3500;
export function speak(model:Elfy,p:Prompt,random=Math.random,msPerToken=0) {
  if(p.notes) {
    const prompt=notesPrompt([p.notes],p.question??"");
    if(!msPerToken || (model.encode(prompt).length+48)*msPerToken > READING_BUDGET_MS) return "";
    let text="";
    for(const piece of model.reply([prompt],{n:90,temperature:0,penalty:1,random})) text=piece.text;
    return grounded(text,p)?text:"";
  }
  const n=p.long?160:p.creative?90:48;
  let sum=0,count=0,text="";
  for(const piece of model.reply(p.history,{ n, temperature:p.creative?.38:.18, random })) {
    if(count++<12) sum+=piece.sure;
    if(count===12 && !p.creative && sum/12<-.3) return "";
    text=piece.text;
  }
  if(!count || !p.creative && sum/Math.min(count,12)<-.3) return "";
  return acceptable(text,p)?text:"";
}
