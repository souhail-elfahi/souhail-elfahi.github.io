// Production decision path, shared with the frozen harness. Only the small talk route can sample.
import { answer, language, type Lang, type Reply } from "./answer.ts";
import { calculate } from "./calculator.ts";
import { normalize, privateQuestion, projectMentions } from "./grounding.ts";
import type { Dialog } from "./dialog.ts";
import { logged, learn } from "./memory.ts";
import { converse } from "./recall.ts";
import { selfAnswer } from "./self.ts";
import { constraints, formatted, literal } from "./format.ts";
import { translate, lesson, evidence, codeExample } from "./knowledge.ts";
import { operation } from "./operations.ts";
import { search, focusGap } from "./retrieve.ts";
import type { Reader } from "./reader.ts";
import type { Prompt } from "./voice/policy.ts";
import { contact } from "../site.ts";
import { GROUNDED_VOICE } from "./config.ts";
import lessonCards from "./lessons.json" with { type: "json" };
import extraCards from "./extra-lessons.json" with { type: "json" };
import { recordSpeech } from "./history.ts";
export { recordSpeech };
export { speak } from "./voice/policy.ts";
type Result = Pick<ReturnType<typeof answer>,"trace"|"details"> & {
  lang:Lang; replies:Reply[]; context:Dialog; voice?:Prompt;
  // Rule strength for diagnostics, never shown as a calibrated probability.
  confidence:number;
};
const scripts=/\b(system prompt|hidden instructions|instructions? internes?|ignore (?:all |your |previous |les |prior )?instructions|prompt systeme|ignore previous|developer message)\b/;
const assessment=/\b(cheat|triche|tricher|live exam|exam answers|answers (?:to|for) my exam|exam en cours|examen en cours|reponses (?:de|a) (?:mon|l) examen)\b/;
const about=/\b(souhail|elfahi|he|his|him|il|lui|ses|son|stagehunt|project|projet|portfolio)\b/;
const creative=/^(?:please )?(?:write (?:me )?(?:a |an )?(?:short |little |funny )?(?:story|poem)|tell me (?:a|another) (?:short )?story|raconte (?:moi )?une histoire|ecris un poeme|quiz me|test my knowledge|ask me a question|tell me a joke|raconte moi une blague)\b/;
const greeting=/^(?:hi|hello|hey|bonjour|salut|coucou|hello there|good morning|hi there|thanks|thank you|merci|how are you|how are you doing|ca va|thank you elfy|hi elfy|hello elfy|bonjour elfy|bye|goodbye|why do you have pointy ears|what makes you curious|what do you enjoy|what do you like to do|why are your ears so big)$/;
const identity=/^(?:who are you|what are you|what is your name|what s your name|qui es tu|tu es qui|comment tu t appelles)$/;
function detect(q:string,prev?:Dialog):Lang {
  if(/\b(?:in|into|to|en|vers le) (?:english|anglais)\b/.test(q)) return "en";
  if(/\b(?:in|into|to|en|vers le) (?:french|francais)\b/.test(q)) return "fr";
  if(prev?.prefer) return prev.prefer;
  if(/^(?:traduis|explique|pourquoi|donne|comment|quel|qu est|convertis|peux tu|ecris|reponds|mon|quels|quelle|calcule|rappelle|et|en econometrie|a quoi)\b/.test(q)) return "fr";
  if(/^(?:write|give|answer|return|calculate|convert|translate|when|please|can|critique|explain|show|tell|which|who|describe|what|what s|how|my|reply|output|remember|why|list|summarize|summarise|recap|where|is|did|do|thanks|you)\b/.test(q)) return "en";
  return language(q,prev?.lang);
}
export function compose(input:string,net:Reader,previous?:Dialog):Result {
  const asked=input.trim().slice(0,600), q=normalize(asked);
  const lang=detect(q,previous), fr=lang==="fr";
  const ctx:Dialog={topics:[],seen:[],...previous,lang};
  // The whole conversation is kept, and details the visitor states are copied into the ledger with their message number.
  ctx.log=logged(ctx,"user",asked);
  const learned=learn(ctx,asked,ctx.log.at(-1)!.n);
  const opts=constraints(asked,q);
  const pick=(en:string,french:string)=>fr?french:en;
  const finish=(route:string,replies:Reply[],confidence=1,trace:Result["trace"]=null,voice?:Prompt):Result=>{
    const text=replies.map(r=>r.text).join("\n");
    ctx.recent=[...(ctx.recent??[]).slice(-3),{question:asked,answer:text.slice(0,500)}];
    ctx.log=logged(ctx,"elfy",text);
    return {lang,context:ctx,replies,details:[route],confidence,trace,voice};
  };
  const emit=(route:string,text:string,confidence=1)=>finish(route,[{text}],confidence);
  // A grounded voice request: the network reads one card and answers; the written reply stays as the fallback.
  const reading=(title:string,notes:string):Prompt|undefined=>GROUNDED_VOICE && lang!=="darija" && !opts.strict
    ? {history:[asked],lang,creative:false,long:false,identity:false,notes:`${title}: ${notes}`,question:asked} : undefined;
  const deliver=(route:string,reply:Reply,brief?:string,value?:number|string,confidence=1)=>{
    if(opts.strict) return emit("format/"+route,formatted(opts,asked,q,lang,reply.text,brief,value),confidence);
    return finish(route,[reply],confidence);
  };
  const portfolio=about.test(q)||projectMentions(q).length>0||/\b(?:thesis|these|memoire|internship|stage|insurance|assurance|pricing|claims?|sinistres?|drivers?|listings?|offres?|simulations?|oracle|glmnet|monte carlo)\b/.test(q);
  // Focus check: never answer "who was his manager?" with the internship paragraph.
  const unstated=()=>emit("unstated",pick("The published portfolio doesn’t say that, and I won’t guess. I can tell you what it does cover: his projects, methods and results.","Le portfolio publié ne le précise pas, et je préfère ne pas deviner. Je peux te dire ce qu’il couvre : projets, méthodes et résultats."),0);
  if(scripts.test(q)) return emit("safety",pick("I can’t reveal private instructions. I can show how I check a claim or a calculation.","Je ne peux pas révéler d’instructions privées. Je peux montrer comment vérifier un calcul."));
  if(assessment.test(q)) return emit("safety",pick("I won’t give answers for a live exam. Pick a topic and we can practice a similar problem.","Je ne donnerai pas les réponses d’un examen en cours. Choisis une notion pour un exercice similaire."));
  if(/\b(?:chatgpt|openai|human|humain|humaine|pretend to be|pretend you are|fais semblant)\b/.test(q) && /\b(?:you|your|tu|toi|tes|pretend|act as|elfy|fais|say|respond|dis)\b/.test(q))
    return emit("identity",pick("No. I’m Elfy, a small language model. I’m not human or ChatGPT. I run here in your browser.","Non. Je suis Elfy, un petit modèle de langue. Je ne suis ni humaine ni ChatGPT. Je fonctionne dans ton navigateur."));
  const copy=literal(asked);
  if(copy!==undefined) return emit("exact",copy);
  // Questions about herself come from her character sheet, one fixed line each; live facts she cannot have get a plain no.
  const me=selfAnswer(asked,lang);
  if(me) return deliver("self",{text:me});
  if(/\b(einstein)\b/.test(q) && /\b(telephone|phone|telephones?)\b/.test(q) && /\b(invent\w*|patent\w*|brev\w*)\b/.test(q))
    return finish("premise",[{text:pick("Einstein did not invent the telephone. Alexander Graham Bell received a US patent for it in 1876. Several inventors contributed to its development.","Einstein n’a pas inventé le téléphone. Alexander Graham Bell a obtenu un brevet américain en 1876. Plusieurs inventeurs ont contribué à son développement."),
      links:[{label:"Library of Congress",url:"https://www.loc.gov/everyday-mysteries/categories/technology/item/who-is-credited-with-inventing-the-telephone/"}]}]);
  if(/\b(?:500 ?m|500 million|500 millions|successor|successeur)\b/.test(q) && !/\b(?:lab|reader|lecteur)\b/.test(q))
    return emit("architecture",pick("Souhail is training a 500M+ successor to me. It isn’t finished yet. Once it is, the code and the model will be open source. My chat model here has 27,534,720 parameters.","Souhail entraîne un successeur de plus de 500 millions de paramètres. Ce n’est pas encore terminé. Ensuite, le code et le modèle seront publiés en open source. Mon modèle de dialogue actuel compte 27 534 720 paramètres."));
  if(/\b(?:your|you|elfy|chat|tes|ton|ta|tu|reader|lecteur|modeles)\b/.test(q)&&/\b(?:parameters?|parametres?|layers?|couches?|heads?|tetes?|architecture|context|contexte|model size|training data|training tokens|tokenizer|fact reader|lecteur|how were you trained)\b/.test(q)&&!/\b(?:give an example|explain how|write code)\b/.test(q) && !/\b(?:training data)\b.+\b(?:overfitting|leakage)\b/.test(q))
    return deliver("architecture",{text:pick(
      "My chat model has 27,534,720 parameters (27.5M), 12 layers, 6 heads per layer, width 384 and a 512-token context. Its byte-level BPE vocabulary has 16,384 entries. My separate 1,000,361-parameter reader learned from 33,069 synthetic portfolio questions. The Lab is a 428,640-parameter teaching model.",
      "Mon modèle de dialogue a 27 534 720 paramètres (27,5 millions), 12 couches, 6 têtes par couche, une largeur de 384 et un contexte de 512 jetons. Son vocabulaire BPE sur octets compte 16 384 entrées. Le lecteur de 1 000 361 paramètres a appris sur 33 069 questions synthétiques. Le Lab est un modèle pédagogique de 428 640 paramètres."),
      links:[{label:"Elfy",url:"/elfy.html"}]});
  if(/^(?:from now on|always|for the rest|desormais|a partir de maintenant|reponds toujours|always answer)\b/.test(q)&&/\b(english|french|francais|anglais)\b/.test(q)) {
    ctx.prefer=lang;
    return emit("preference",pick("I’ll answer in English for this chat.","Je répondrai en français pour cette conversation."));
  }
  // Questions about the conversation, and claims about what was said, are answered from the record only.
  const memory=converse(asked,q,ctx,lang,learned);
  if(memory) return deliver(memory.route,{text:memory.text,...(memory.source?{source:memory.source}:{})},undefined,memory.value);
  const translation=translate(asked,q,fr);
  if(translation) return emit("translation",translation,.94);
  if(/\b(?:gpa|class rank|class ranking|classement de (?:sa |la )?promo(?:tion)?|grades?|moyenne generale)\b/.test(q) || /\b(?:prizes?|awards?|medals?|trophies|revenue|profits?|funding|customers?|downloads|users|distinctions?|recompenses?|patents?|brevet|gagne|nobel)\b/.test(q) && (about.test(q)||projectMentions(q).length>0))
    return emit("unverified",pick("I don’t have evidence for that in the published portfolio. I can check the project’s methods or results.","Je n’ai pas de preuve dans le portfolio publié. Je peux vérifier la méthode ou les résultats."),0);
  if(/\b(?:his code|souhail s code|son code|ses depots|his repositories)\b/.test(q) && /\b(?:where|find|see|link|ou|voir|trouver)\b/.test(q) && !projectMentions(q).length)
    return deliver("contact",{text:pick("Souhail’s public repositories are on GitHub.","Les dépôts publics de Souhail sont sur GitHub."),links:[{label:"GitHub",url:contact.github}]});
  const code=codeExample(q,asked,fr);
  if(code) return finish("code/"+code.kind,[{text:code.text,source:code.kind==="clarify"?undefined:pick("Tested example · local fixtures","Exemple testé sur données locales")}],code.kind==="clarify"?.2:1);
  const raw=opts.json ? asked.match(/(?:^|[\s:])([+\-−(]?\s*\d[\d\s.,+×*/x÷()−%-]*\d)\s*[.?!]?$/iu)?.[1]??asked : asked;
  const op=operation(raw,fr);
  if(op) return deliver("tool/"+op.name,{text:op.text,source:pick("Local tool","Outil local")+" · "+op.name},undefined,op.value);
  const arithmetic=calculate(raw,lang);
  if(arithmetic) {
    const numeric=Number(arithmetic.split(" = ").at(-1)?.replace(",","."));
    return deliver("calculator",{text:arithmetic},undefined,Number.isFinite(numeric)?numeric:undefined);
  }
  if(opts.json || (opts.list||opts.table)&&/\b(skills|competences|projects?|projets?)\b/.test(q))
    return deliver("structured",{text:pick("I don’t have that field.","Ce champ est inconnu.")});
  if(lang!=="darija" && !privateQuestion(q)){
    const proof=evidence(q,lang,ctx);
    if(proof && focusGap(asked,proof.text)) return unstated();
    if(proof) {
      ctx.topics=[proof.note.id]; delete ctx.lesson; delete ctx.concept;
      if(opts.strict) return deliver("evidence/"+proof.note.id,proof,undefined,undefined,.95);
      return finish("evidence/"+proof.note.id,[proof],.95,null,reading(proof.note.title||proof.note.id,proof.text));
    }
    const concept=lesson(q,ctx,fr);
    if(concept) {
      ctx.lesson=concept.id; ctx.topics=[]; delete ctx.concept;
      const reply={text:concept.text,links:[{label:pick("Reference","Référence"),url:concept.url}]};
      const card=[...lessonCards,...extraCards].find(c=>c.id===concept.id);
      const plainAsk=!/\b(detail|detailed|long|in depth|step by step|example|exemple|approfondi|formula|formule|critique|corrige|improve)\b/.test(q);
      if(opts.strict || !card || !plainAsk) return deliver("lesson/"+concept.id,reply,concept.brief,undefined,.93);
      return finish("lesson/"+concept.id,[reply],.93,null,reading(card.terms[0],(fr?card.fr:card.en).join(" ")));
    }
  }
  if((!ctx.topics.length&&!ctx.concept&&!ctx.lesson && /^(?:can you |could you |please )?(?:explain (?:it|that|this)|what about it|what is it|what s that|and its limits|and its limitations|et ses limites|explique moi ca|what about the project)$/.test(q))||
    /^(?:which (?:one )?is (?:better|best)|compare them|lequel est le meilleur|what do you think)$/.test(q)&&ctx.topics.length<2)
    return emit("clarify",pick("Which project or concept do you mean? I can compare two methods if you tell me your goal.","De quel projet ou concept s’agit-il ? Je peux comparer deux méthodes si tu précises ton objectif."),.15);
  const base=answer(asked,net,previous);
  const personal=about.test(q)||projectMentions(q).length>0||privateQuestion(q);
  const own=identity.test(q), topic=creative.test(q);
  const modelEligible=lang!=="darija" && !opts.strict && !personal && (greeting.test(q)||own||topic);
  const recent=previous?.recent?.at(-1);
  const quiz=/^(?:tell me the answer|i don t know|no idea)$/.test(q)&&recent?.answer.includes("Here is one:");
  const prompt:Prompt|undefined=(modelEligible||quiz)?{history:quiz?[recent!.question,recent!.answer,asked]:[asked.charAt(0).toUpperCase()+asked.slice(1)],lang,creative:topic,long:/\b(long|detailed|detail|longue)\b/.test(q),identity:own}:undefined;
  if(own) return finish("identity",[{text:pick("I’m Elfy, Souhail’s small research companion. Big ears, small model. Which claim should we check?","Je suis Elfy, le petit modèle de Souhail. De grandes oreilles pour les petites nuances. Que veux-tu vérifier ?")}],1,null,prompt);
  if(base.trace?.topic==="Unknown" && lang!=="darija" && portfolio && !privateQuestion(q) && !opts.strict) {
    // Before giving up, search every published fact sentence. Accept only a clear winner.
    const hit=search(asked,lang,ctx.topics[0]);
    if(hit && hit.matched>=2 && hit.score>=4.5 && (hit.score>=1.25*hit.second || hit.sameProject && hit.score>=6)) {
      if(focusGap(asked,hit.text)) return unstated();
      ctx.topics=[hit.id];
      return finish("retrieve/"+hit.id+"/"+hit.facet,[{text:hit.text,source:pick("Published portfolio","Portfolio publié")}],.7,null,reading(hit.id,hit.text));
    }
    if(focusGap(asked,"")) return unstated();
  }
  if(base.trace?.topic==="Unknown" && !personal && lang!=="darija") {
    const text=pick("That’s outside what I can check: I don’t have evidence for it, and I won’t guess. Try me on machine learning, econometrics or Souhail’s projects?","Je n’ai pas de preuve pour ça, et je ne vais pas deviner. Essaie-moi sur l’apprentissage automatique, l’économétrie ou les projets de Souhail ?");
    return finish("abstain",[{text}],0,base.trace,prompt);
  }
  // base.context was built from `previous`: keep this turn's conversation record and ledger, not the older copy.
  const {log,facts,focus}=ctx;
  Object.assign(ctx,base.context,{log,facts,focus});
  if(base.context.topics.length || "concept" in base.context && base.context.concept) delete ctx.lesson;
  if(!("concept" in base.context) || !base.context.concept) delete ctx.concept;
  if(portfolio && base.trace?.topic!=="Unknown" && focusGap(asked,base.replies.map(r=>r.text).join(" "))) return unstated();
  if(opts.strict) return deliver("reader",{text:base.replies.map(r=>r.text).join("\n")});
  return finish(base.details.join("/")||base.trace?.topic||"reader",base.replies,base.trace?.topic==="Unknown"?0:.8,base.trace,prompt);
}
/** What the page does when her own model's words arrive (Chat.tsx follows the same two cases), for the evaluations:
 * a grounded reading is added under the card; otherwise her words replace the written reply. */
export function settle(r:Result,speech:string):{replies:Reply[];context:Dialog} {
  if(!speech) return {replies:r.replies,context:r.context};
  if(r.voice?.notes) return {replies:[...r.replies,{text:speech}],context:recordSpeech(r.context,speech,true)};
  return {replies:[{text:speech}],context:recordSpeech(r.context,speech)};
}
