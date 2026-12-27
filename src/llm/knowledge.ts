import { portfolioFacet } from "./portfolio-facet.ts";
import type { Lang, Note } from "./facts.ts";
import { facts } from "./facts.ts";
import { projectMentions } from "./grounding.ts";
import type { Dialog } from "./dialog.ts";
import notes from "./notes.json" with {type:"json"};
import primary from "./lessons.json" with {type:"json"};
import extra from "./extra-lessons.json" with {type:"json"};
import snippets from "./snippets.json" with {type:"json"};
import { verifiedExample } from "./verified.ts";

const cards:typeof primary = [...primary,...extra];
const lookup = new Map<string,Note>(notes.map(n=>[n.id,n]));
const enFr = [
  ["machine learning","apprentissage automatique"],["deep learning","apprentissage profond"],["overfitting","surapprentissage"],
  ["underfitting","sous-apprentissage"],["data leakage","fuite de données"],["training data","données d’entraînement"],
  ["artificial intelligence","intelligence artificielle"],["neural network","réseau de neurones"],["data science","science des données"],
  ["data scientist","scientifique des données"],["linear regression","régression linéaire"],["cross-validation","validation croisée"],
  ["omitted variable bias","biais de variable omise"],["random forest","forêt aléatoire"],["p-value","p-valeur"],
  ["the model learns from data","le modèle apprend à partir des données"],["the model is overfitting","le modèle est en surapprentissage"],
  ["the model learns from examples","le modèle apprend à partir d’exemples"],["I love machine learning","j’aime l’apprentissage automatique"],
  ["hello","bonjour"],["thank you","merci"],["good morning","bonjour"],["good evening","bonsoir"],["hello world","bonjour le monde"],
];
const plain=(s:string)=>s.toLowerCase().normalize("NFD").replace(/\p{M}/gu,"").replace(/[^a-z0-9]+/g," ").trim();
export function translate(input:string, q:string, fr:boolean) {
  if(!/\b(translate|translation|traduis|traduire|traduction|traduisez|how do you say|comment dit on)\b/.test(q)) return;
  const quoted=input.match(/["“«'‘]([\s\S]+?)["”»'’](?=[,.!? ]|$)/u)?.[1];
  const value=plain(quoted??q.replace(/^.*?\b(?:translate|translation of|traduis|traduire|traduction de|traduisez|how do you say|comment dit on)\b/,"").replace(/\b(?:(?:from|de) \w+ )?(?:into|to|in|en|vers) (?:le )?(?:anglais|francais|french|english)\b/g,""));
  const pair=enFr.find(row=>plain(row[0])===value || plain(row[1])===value);
  // Reversible, strictly bounded first-person phrases, including contractions.
  const verbs = [["like","j’aime"],["love","j’adore"],["prefer","je préfère"],["enjoy","j’apprécie"]];
  const activities = [["learning","apprendre"],["reading","lire"],["coding","programmer"],["research","la recherche"],["mathematics","les mathématiques"],["statistics","les statistiques"],["science","la science"],["music","la musique"]];
  if(!pair) for(const [verb,verbe] of verbs) for(const [activity,activite] of activities) {
    const english="I "+verb+" "+activity;
    const french=verbe+" "+activite;
    if(plain(english)===value || plain(french)===value)
      return fr?french[0].toUpperCase()+french.slice(1):english;
  }
  if(!pair) return fr?"Je peux traduire des termes de statistique et d’apprentissage. Quel terme veux-tu vérifier ?":"I can translate statistics and ML terms. Which term should we check?";
  const out=pair[fr?1:0];
  return out.length>21 && /\.[”"»']/.test(input)?out.charAt(0).toUpperCase()+out.slice(1)+".":out;
}

export function codeExample(q:string,input:string,fr:boolean) {
  const coding=/\b(python|sql|pandas|function|fonction|query|requete|implement|write code|javascript|c plus plus|code for|range|print)\b/.test(q);
  if(!coding || /\b(souhail|his|he|ses|uses|projects?|projets?|tools|outils|skills|portfolio|stagehunt|lasso|insurance)\b/.test(q)) return;
  let kind:keyof typeof snippets|undefined;
  if (/\b(python|function|fonction|implement)\b/.test(q) && /\b(second (?:largest|highest|biggest)|2nd (?:highest|largest)|deuxieme plus grand)\b/.test(q)
      && !/\b(non distinct|including duplicates|raise|without sort|single pass|linear time)\b/.test(q)) kind="second";
  if (/\bpython\b/.test(q) && /\b(dedupe|deduplicate|remove duplicates|supprimer les doublons)\b/.test(q)) kind="dedupe";
  if (/\b(sql|query|requete)\b/.test(q)) {
    if (/\bcustomer id\b/.test(q)&&/\borders\b/.test(q)&&/\bamount\b/.test(q)&&/\b100\b/.test(q)&&/(?:>\s*100|(?:above|over|exceeds?|greater than|more than|supérieur à)\s+100)/i.test(input)) kind="sum";
    else if (/\bemployees\b/.test(q)&&/\bdepartment\b/.test(q)&&/(?:>\s*2\b|(?:over|more than|greater than)\s+2\b)/i.test(input)) kind="count";
    else if (/\bjoin\b/.test(q)&&/\bcustomers\b/.test(q)&&/\borders\b/.test(q)&&/\bname\b/.test(q)&&/\bamount\b/.test(q)&&!/\bleft|right|full|where|having\b/.test(q)) kind="join";
    else if(/\brow number\b/.test(q)&&/\bcustomer id\b/.test(q)&&/\borders\b/.test(q)&&/\bamount\b/.test(q)&&/\bdescending|desc\b/.test(q)) kind="rank";
    else if (/\bgroup by\b/.test(q) && /\bhaving\b/.test(q) && !/\b(from|table|where|count|total|sum|average)\b|\d/.test(q) && /\b(example|exemple|write|give|ecris|show)\b/.test(q)) kind="sum";
  }
  if(kind) return {kind, text:snippets[kind]};
  const verified=verifiedExample(input);
  if(verified) return {kind:"verified",text:verified};
  if (/\b(write|implement|code|function|query|script|fix|ecris|fonction|requete|corrige|generate|return|programme)\b/.test(q))
    return {kind:"clarify",text:fr?"Je n’ai pas de code testé pour cette variante. Tu veux un exemple de dédoublonnage en Python ou d’agrégation en SQL ?":"I don’t have a tested snippet for that variant. Would an order-preserving Python deduplication or an SQL aggregation example help?"};
}

export function lesson(q:string,ctx:Dialog,fr:boolean) {
  const follow=ctx.lesson && /^(?:and |now |et |maintenant )?(?:an example|example|explain it|give me an example|more|tell me more|in |critique|improve|correct|fix|explain that|summari[sz]e|un exemple|plus de details|donne moi|en |corrige|reformule|critique|why|again|cela|make it|shorter)/.test(q);
  const local=!/\b(souhail|his|him|he|lab|site|website|profile|tes projets|stagehunt|insurance project|projet|thesis|salary|price|cost|who invented)\b/.test(q);
  const match=cards.flatMap(c=>c.terms.map(t=>({card:c,term:plain(t)}))).filter(m=>(" "+q+" ").includes(" "+m.term+" ")).sort((a,b)=>b.term.length-a.term.length);
  const card=local?(match.find(m=>!["ml","dl","transformerTheory","regularization"].includes(m.card.id))??match[0])?.card??(follow?cards.find(c=>c.id===ctx.lesson):undefined):undefined;
  if(!card) return;
  const [definition,intuition,example,mistake,brief]=fr?card.fr:card.en;
  const detail=/\b(detail|detailed|details|long|in depth|step by step|depth|complet|approfondi|longue|etapes|en profondeur|paragraphs?|paragraphes?|thorough|words|mots)\b/.test(q);
  const repair=!!follow&&/\b(critique|improve|correct|fix|corrige|ameliore|reformule)\b/.test(q);
  const parts=[definition];
  if(repair) parts.unshift(fr?"J’aurais dû préciser comment le vérifier.":"I missed a practical check. Here’s a clearer version.");
  if(detail) parts.push(intuition);
  if(detail||repair||/\b(example|examples|exemple|exemples|illustrate|concret|concrete)\b/.test(q)) parts.push(example);
  if(detail||repair||card.id==="p"||/\b(pitfalls?|mistakes?|erreur|limits?|avoid|eviter|pourquoi|why|caveat)\b/.test(q)) parts.push(mistake);
  if(card.formula && (detail||/\b(formula|formule|equation|math)\b/.test(q))) parts.push(card.formula);
  return {text:parts.join(detail?"\n\n":" "), brief, id:card.id,url:card.url};
}

// Only retrieve text from the canonical portfolio. Unsupported predicates are checked before any fuzzy match.
export function evidence(q:string,lang:Lang,ctx:Dialog) {
  const projects=projectMentions(q);
  if(projects.length>1 || /\b(prize|award|won|salary|user|users|customer|revenue|price of|forecast|clients|companies|parents|won|patent|published|profit|budget|download|released|which year|premier prix|gagne|salaire|cout du projet)\b/.test(q)) return;
  const one=projects[0];
  const get=(id:string,...keys:string[])=>{
    const note=lookup.get(id)!;
    const text=keys.length?keys.map(k=>(facts[id][k]??note)[lang]).join(" "):note[lang];
    return {note,text};
  };
  if(!one && ctx.topics.length===1 && ctx.topics[0]==="stagehunt" &&
      /\b(duplicates?|deduplication|doublons?|en double|merge[sd]?)\b/.test(q) &&
      !/\b(python|pandas|sql|database|excel|code|function|algorithm|algorithme|remove|delete)\b/.test(q)) return get("stagehunt","match");
  if(!one && /\b(?:souhail|his|he|son|ses|il)\b/.test(q) &&
      /^(?:what (?:work |professional )?experience (?:does|has)|tell me about (?:his|souhail s) (?:work |professional )?experience|quelle est (?:son|l) experience professionnelle)\b/.test(q)
      && !/\b(?:with|in|chez|using|pour|at|dans|avec)\b/.test(q)) return get("experience");
  const facet=portfolioFacet(q,one,ctx.topics.length===1 ? ctx.topics[0] : undefined);
  if(facet) return get(...facet);
  if(one==="insurance-pricing"&&/\b(limitations?|limitation|limits?|limites?|caveats?|weakness|missing amounts|missing claims|defaut|lacune|faiblesse|probleme|limtation)\b/.test(q))
    return get(one,"missing","limit");
  if(one==="stagehunt" && /\b(duplicates?|deduplicate|deduplication|matching|doublons|doublon|similarity)\b/.test(q)) return get(one,"match");
  if(one==="stagehunt" && /\b(submit|submits|sends|envoie|postuler)\b/.test(q)) return get(one,"apply");
  if(one==="lasso-ridge" && /\b(feature selection|conclusion|reveal|memoire|thesis|results?|findings|observed|constat)\b/.test(q)) return get(one,"selection");
  const personal=/\b(souhail|his|he|him|son parcours|ses|lui|il)\b/.test(q);
  if(!one && personal && /\b(studies|study|studying|degree|education|etudes|diplome|master|universite|university)\b/.test(q)
    && !/\b(at|from|chez|degree in|did|completed|gpa|grade|score|previous employer)\b/.test(q)) return get("education");
  if(!one && personal && /\b(rabat|internship|stage|professionnelle)\b/.test(q) && !/\b(offer|offers|jobs|new|salary|where else|intern at|work at|worked at|interned at)\b/.test(q)) return get("experience");
  if(!one && personal && /\b(data engineering|engineering tools|stack technique|outils de donnees)\b/.test(q)) return get("skills");
  if(!one && ctx.topics.length===1 && /^(?:and |et )?(?:what are |quelles sont )?(?:its |ses )?(?:limits?|limitations?|limites?)$/.test(q) && facts[ctx.topics[0]]?.limit)
    return get(ctx.topics[0],"limit");
}
