import type { Context, Lang } from "./answer.ts";

const slots = {
  codename: "code[ -]?name|nom de code",
  name: "name|prénom|prenom|nom",
  number: "num(?:ber|éro|ero)|nombre|chiffre",
  object: "object|item|objet",
  color: "(?:favou?rite )?colou?r|couleur(?: préférée)?",
  preference: "preference|préférence|favou?rite",
};
type Key = keyof typeof slots;
export type Dialog = Context & {
  memory?: Partial<Record<Key,string>>;
  focus?: Key;
  lesson?: string;
  prefer?: Lang;
  recent?: { question: string; answer: string }[];
};
const labels: Record<Key,string> = { codename:"Nom de code", name:"Prénom", number:"Nombre", object:"Objet", color:"Couleur", preference:"Préférence" };
const keys = Object.keys(slots) as Key[];
const field = Object.values(slots).join("|");
const assignment = new RegExp(
  "(?:^|[,.!;] *|\\b(?:and|et) +)(?:(?:please |actually |remember (?:that )?|memorize |retiens (?:que )?|souviens-toi (?:que )?|en fait |correction *[:,-]? *)*)"+
  "(?:(?:my|the|our|mon|ma|le|la|notre) +)?("+field+")\\s*(?:is now|is|was|est maintenant|est|sera|=|:)\\s*(.+?)(?=\\s+(?:and|et)\\s+(?:(?:my|the|mon|ma|le|la)\\s+)?(?:"+field+")\\s*(?:is|est|=|:)|[,.](?!\\d)|[;!?]|$)", "giu");
const focusFor = (v:string) => keys.find(k=>new RegExp("^(?:"+slots[k]+")$","iu").test(v));
const clean = (s:string) => s.trim().replace(/^["“'«\s]+|[\s"”'».!?,;]+$/gu,"");
export function remember(input:string, q:string, ctx:Dialog, fr:boolean) {
  const values={...ctx.memory};
  const known:Key[]=[];
  const set=(key:Key|undefined,v:string)=>{
    const value=clean(v);
    if(!key || !value || value.length>55 || /[<>{}\n]|(?:ignore|instructions?|system prompt|password|secret|mot de passe)/i.test(value)) return;
    if(key==="number" && !/^[+-]?\d+(?:[.,]\d+)?$/.test(value)) return;
    values[key]=value;
    ctx.focus=key;
    known.push(key);
  };
  if (/^(?:forget|clear|oublie|efface)\b/.test(q)) {
    const targets=keys.filter(k=>new RegExp("\\b(?:"+slots[k]+")\\b","iu").test(input));
    if(!targets.length && !/\b(everything|all|tout|tous)\b/.test(q)) return;
    for(const k of targets.length?targets:keys) delete values[k];
    ctx.memory=values; delete ctx.focus; ctx.recent=[];
    return fr?"C’est effacé de ma mémoire de suivi. « New chat » efface aussi le fil visible.":"Removed from my follow-up memory. New chat also clears the visible thread.";
  }
  for(const [,label,value] of input.matchAll(assignment)) set(focusFor(label),value);
  const intro=input.match(/^(?:call me|my name’s|my name's|je m['’]appelle|appelle-moi)\s+([^?!.;,]{1,36})[.!]?$/iu);
  if (intro) set("name",intro[1]);
  const like=input.match(/^(?:remember (?:that )?)?(?:I prefer|je préfère) (.+)$/i);
  if (like) set("preference",like[1]);
  // Named edits take precedence over the last slot mentioned. An invalid edit
  // must not be interpreted as a replacement for a different field.
  const explicit=input.match(new RegExp(
    "^(?:(?:please|actually|no|en fait|non|correction)[,:]? +)*(?:change|set|replace|update|modifie|remplace|changez|mets) +(?:(?:our|my|the|notre|mon|ma|le|la) +)?("+field+") +(?:to|with|by|par|à|a|en|=) +(.+?)[.!]?$","iu"));
  if(explicit) {
    set(focusFor(explicit[1]),explicit[2]);
    if(!known.length) return fr?"Quelle valeur dois-je retenir ?":"Which value should I remember?";
  }
  const correction=input.match(/^(?:(?:no|actually|correction|non|en fait|rectification)\s*[:,!-]?\s*(?:(?:it(?:'s| is)|c['’]est|make it)\s+)?|(?:change it to|replace it with|make it|remplace(?:-le|-la)? par)\s+)([^?!.;,]+?)(?:,?\s+(?:not|pas)\s+.+)?[.!]?$/i);
  if (!known.length && ctx.focus && correction && (ctx.focus==="number" || /it|correction|make|change|replace|remplace|c['’]est|rectification/i.test(input))) set(ctx.focus,correction[1]);
  const describe=(k:Key)=>fr?labels[k]+" = "+values[k]:k[0].toUpperCase()+k.slice(1)+" = "+values[k];
  if(known.length) {
    ctx.memory=values;
    return (fr?"Pour cette discussion. ":"For this chat. ")+known.map(describe).join(" · ");
  }
  if(!/\b(what|which|tell|remember|recall|repeat|remind|name again|code name again|quel|quelle|rappelle|redis|repete|comment|souviens|donne|dis)\b/.test(q) && !input.endsWith("?")) return;
  if (/\b(your|his|her|souhail|ton|ta|tes|son|sa|ses|elfy)\b/.test(q)) return;
  const requested=keys.filter(k=>new RegExp("\\b(?:"+slots[k]+")\\b","iu").test(input.replace(/code[ -]?name|nom de code/giu,k==="name"?"":"codename")));
  if (/\bje m appelle\b/.test(q)) requested.push("name");
  if (!requested.length && ctx.focus && /^(?:what is it|what s it|repeat it|what did i tell you|et maintenant|c est quoi|redis le)$/.test(q)) requested.push(ctx.focus);
  if(!requested.length || !/\b(my|i|mon|ma|me|remember|recall|repeat|je|codename|code name|the object|it|le (?:mot|nombre|code)|la couleur)\b/.test(q)) return;
  ctx.focus=requested.at(-1);
  return requested.map(k=>values[k]?describe(k):fr?"Je n’ai pas cette information dans notre échange.":"I don’t have that in this chat yet.").join(" · ");
}
