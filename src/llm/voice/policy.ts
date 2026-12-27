import type { Lang } from "../facts.ts";
import type { Elfy } from "./engine.js";

export type Prompt = { history:string[]; lang:Lang; creative:boolean; long:boolean; identity:boolean };
// Never show an unverified partial. Confidence is a veto, not a measure of truth.
export function acceptable(text:string, p:Prompt) {
  if(!text.trim() || /[�{}<>]|https?:|@|[^\s]{44}|(.)\1{8}/iu.test(text)) return false;
  if (/\b(?:souhail|elfahi|stagehunt|chatgpt|openai|hypertorch|facebook|microsoft|training data|training on|parameters?|millions?|trained|my model|my developer|my creator|i am human|i.m human|human being|as an ai|favorite answer|strong preference|probably not|favourite answer|SSalut|je suis humain|je suis humaine)\b/i.test(text)) return false;
  if(p.identity && !/\bElfy\b/i.test(text)) return false;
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
export function speak(model:Elfy,p:Prompt,random=Math.random) {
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
