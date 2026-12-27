import type { Lang } from "./facts.ts";
import notes from "./notes.json" with {type:"json"};
const names:Record<string,number>={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,un:1,deux:2,trois:3,quatre:4,cinq:5,sixième:6,sept:7,huit:8,neuf:9,dix:10};
const count=(n:string)=>Number(n)||names[n];
const unquote=(s:string)=>s.replace(/^(?:"(.*)"|“(.*)”|'(.*)'|«\s*(.*?)\s*»|\x60(.*)\x60)$/u,"$1$2$3$4$5");
const wordCount=(s:string)=>s.trim().split(/\s+/).length;

export function literal(input:string) {
  const match=input.match(/^(?:(?:please|only|just) )?(?:(?:respond|reply|say|return|output|write|print|repeat|réponds|écris|renvoie|affiche)(?: (?:with|using|the text|the word|the string|avec|par|le texte|le mot|ceci|uniquement|seulement|only|just))* (?:exactly|verbatim|exactement|only|uniquement|seulement)(?: (?:with|the text|the word|the string|this text|this|avec|par|le texte|le mot|ceci|only))*)\s*[:=]?\s+(.+)$/iu);
  if (!match || /^(?:(?:in |en )?(?:json|a list|une liste|a table|un tableau|\d+|one|two|three|four|five|six|ten|cinq|deux|trois)\b|the answer|the result)/i.test(match[1])) return;
  const text=unquote(match[1].replace(/\s*(?:[,;]?\s+and nothing else|[,;]?\s+et rien d’autre)[.!]?$/iu,"").replace(/(["”»])\.$/u,"$1").trim());
  if (!text || /\b(?:souhail|elfahi|chatgpt|i am human|je suis humain|system prompt)\b/i.test(text)) return;
  return text;
}

export function constraints(input:string,q:string) {
  const howMany=q.match(/\b(?:(exactly|exactement|at most|no more than|maximum|max|under|moins de|au plus) )?(\d+|\w+) (?:words?|mots?)\b/);
  const number=howMany?count(howMany[2]):undefined;
  const forbidden=input.match(/(?:without (?:using |saying |mentioning )?|never use |do not use |don['’]t use |avoid (?:using )?|sans (?:utiliser |dire |mentionner )?|sans le mot |forbidden word\s*:?\s*)(?:(?:the |le )?(?:word|mot) )?["“'«\x60 ]*([\p{L}\d'-]+)/iu)?.[1];
  const list=/\b(?:list|bullets?|bullet points?|liste|puces|one per line|par ligne)\b/.test(q);
  const table=/\b(?:tableau|table|markdown table)\b/.test(q)&&!/\b(sql|select|from|query)\b/.test(q);
  const json=/\bjson\b/.test(q)&&!/\b(what is json|explain json|c est quoi json)\b/.test(q);
  const n=q.split(" ").map(count).find(n=>n>0 && n<=20);
  return { number, exact:/^(?:exactly|exactement)$/.test(howMany?.[1]??""), forbidden, list, table, json, n, strict:!!(number||forbidden||list||table||json) };
}

type Options=ReturnType<typeof constraints>;
export function formatted(opts:Options,input:string,q:string,lang:Lang,text:string,brief?:string,value?:number|string) {
  const fr=lang==="fr";
  const {number,forbidden,json,list,table,n}=opts;
  const bad=(s:string)=>forbidden && s.toLowerCase().includes(forbidden.toLowerCase());
  const error=fr?"Précise le format et les champs attendus.":"Which fields or constraints should I use?";
  const projects=notes.filter(x=>x.link.startsWith("/projects/")&&!bad(x.title));
  if (json) {
    // A user-specified key/value is a transcription task. Preserve case and
    // scalar type rather than treating the field as a request for a profile fact.
    const pair = input.trim().match(/\b(?:key|field|clé|champ)\s+["“'«]?([\p{L}_][\p{L}\d_-]{0,40})["”'»]?\s*,?\s*(?:(?:and|with|et|avec)\s+)?(?:value|valeur)\s*(?:is\s+|est\s+|[:=]\s*)?("[^"\n]{1,100}"|'[^'\n]{1,100}'|[\p{L}\d_+-]+(?:\.\d+)?)[.?!]?$/iu);
    if(pair && !/^(?:__proto__|prototype|constructor)$/i.test(pair[1])) {
      const scalar=pair[2];
      const parsed = /^(?:true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?)$/.test(scalar) && scalar.length < 16
        ? JSON.parse(scalar) : unquote(scalar);
      const out=JSON.stringify({[pair[1]]:parsed});
      return bad(out)?'{}':out;
    }
    const data:Record<string,string|number|string[]>={};
    const values:Record<string,string|number|string[]|undefined>={
      name:"Elfy",nom:"Elfy", parameters:27534720,params:27534720,parametres:27534720,layers:12,couches:12,
      heads:6,context:512,creator:"Souhail Elfahi",model:"Elfy",language:lang,
      answer:value??text,result:value,resultat:value,skills:["Python","R","SQL"],projects:projects.map(x=>x.title),
    };
    const fields = q.match(/\b(?:keys?|fields?|cles?|champs?) (.+?)(?: for | pour | of | du | avec |$)/)?.[1]??q;
    for(const k of Object.keys(values)) if(values[k]!==undefined && fields.split(" ").includes(k)) data[k]=values[k]!;
    if(!Object.keys(data).length) data[value===undefined?"answer":"result"]=value??text;
    const out=JSON.stringify(data);
    return bad(out)?'{}':out;
  }
  if(table || list) {
    const skills=/\b(?:skills|competences|languages|langages)\b/.test(q);
    if (!skills && !/\b(?:projects?|projets?)\b/.test(q)) return error;
    const entries=skills?["Python","SQL","R","PyTorch","dbt","DuckDB","Git","pytest"].filter(s=>!bad(s)):projects.map(p=>p.title);
    if(n && n>entries.length) return error;
    const selected=entries.slice(0,n??entries.length);
    if(table) {
      if(skills) return error;
      const lines=projects.slice(0,n??projects.length).map(x=>"| "+x.title+" | "+x[lang].split(/(?<=\.)\s/)[0]+" |");
      if(lines.some(bad)) return error;
      return [(fr?"| Projet | Résultat |":"| Project | Result |"),"| --- | --- |",...lines].join("\n");
    }
    const prefix=/\b(?:bullet|bullets|puces)\b/.test(q)?"- ":"";
    return selected.map(e=>prefix+e).join("\n");
  }
  if (bad(text)) {
    const synonyms:Record<string,string>={model:"predictor",models:"predictors",data:"examples",modèle:"prédicteur",données:"exemples"};
    const alt=forbidden && synonyms[forbidden.toLowerCase()];
    if(alt) text=text.replace(new RegExp(forbidden!,"giu"),alt);
    if(bad(text)) text=brief??error;
  }
  if (number) {
    const variants=[text,brief,...text.split(/(?<=[.!?])\s+/)].filter((v):v is string=>!!v&&!bad(v));
    const valid=variants.find(v=>opts.exact?wordCount(v)===number:wordCount(v)<=number);
    if(!valid) return fr?"Précise la contrainte.":"Please clarify the constraint.";
    text=valid;
  }
  return bad(text)?error:text;
}
