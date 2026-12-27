// Entity + attribute pairs only. Return canonical identifiers, never free-form facts.
export function portfolioFacet(q: string, project?: string, recent?: string): [string, ...string[]] | undefined {
  if (/\b(?:bought|acquired|investors?|funded|funding|journal|transactions?|phd|doctorat|ph d|patents?|offers received|applied to|startup|laureat|prix recu|publie|chiffre d affaires|rachete|financement|deployed at|partners?|employeur actuel)\b/.test(q)) return;
  const person=/\b(?:souhail|elfahi|he|his|him|il|lui|ses|son|sa)\b/.test(q);
  const scope=project ?? (/^(?:and |et |what about |how about |why |pourquoi |qu en est il )/.test(q)?recent:undefined);
  const hunt=scope==="stagehunt" || /\b(?:internship|job|stage|stages|offres)\b/.test(q) && /\b(?:bot|tool|tracker|assistant|crawler|outil|robot|automatisation)\b/.test(q);
  if (hunt) {
    if (/\b(?:sites|platforms|sources|plateformes|portails|job boards|which boards|where.*(?:jobs|listings|offers)|origine des offres|ou.*(?:offres|annonces))\b/.test(q)
        && !/\b(?:unsupported|additional|also|besides|autres|en plus|sauf|hired|besoin)\b/.test(q)) return ["stagehunt","data"];
    if (/\b(?:doublons?|en double|duplicates?|repeated listings|same (?:job|offer|listing)|meme offre|deduplication|dedupe|deduplicat(?:e|es|ing)|merge[sd]?|fusionne)\b/.test(q)) return ["stagehunt","match"];
    if (/\b(?:humans?|human approval|someone|manually|manual|hands off|automatically apply|auto apply|clicks?|humains?|humaine|manuellement|intervention|validation humaine|candidatures?|prefill|pre fill|forms?|formulaire)\b/.test(q)) return ["stagehunt","apply"];
    if (/\b(?:outage|outages|sync|retry|retries|offline|panne|indisponible|synchronisation)\b/.test(q)) return ["stagehunt","sync"];
    if (/\b(?:how often|frequency|scheduled?|interval|a quelle frequence|combien de fois|horaire)\b/.test(q)) return ["stagehunt","schedule"];
    if (/\b(?:prioriti[sz]e|priorities|ranked|priorise|criteres|score|ranking|scores|notation|classement)\b/.test(q)) return ["stagehunt","score"];
    return;
  }
  if (person && /(?:\binternship|\binterned|\bexperience professionnelle|\bstage\b)/.test(q)
      && /\b(?:location|city|where|ville|which country|quel pays|ou|missions|tasks|responsibilities|worked|work|doing|fait|worked on)\b/.test(q)
      && !/\b(?:at|chez|internship in|stage a|stage en|looking|looking for|recherche|current|next|prochain)\b/.test(q)) return ["experience"];
  if ((scope==="lasso-ridge" || /\b(?:lasso|these de m1|memoire de m1)\b/.test(q))
      && /\b(?:simulations?|monte carlo|configurations?|repetitions|replications|scenarios|simules?|simulees?|replicats|repeated samples)\b/.test(q)
      && /\b(?:how|number|many|count|total|combien|nombre|setup|protocol|protocole|methode)\b/.test(q)) return ["lasso-ridge","method"];
  if (scope==="insurance-pricing" || /\b(?:motor claims?|auto claims?|sinistres?|assurances?|motor insurance|fremtpl2|car insurance|tarification automobile)\b/.test(q)) {
    if (/\b(?:gini|discrimination|risk ranking|classement des risques)\b/.test(q) && !/\b(?:definition|define|what is a|c est quoi|meaning|veut dire)\b/.test(q)) return ["insurance-pricing","gini"];
    if (/\b(?:missing|incomplete|blank|unrecorded|absent|unknown costs?|unpriced|gaps?|nulls?|manquants?|manquantes?|absents?|inconnus?|non renseignes?|sans montant|incomplets?)\b/.test(q)
      && !/\b(?:limitation|limits?|limites?|faiblesse|weakness)\b/.test(q)) return ["insurance-pricing","missing"];
    if (/\b(?:lightgbm|boosting|glm|glms)\b/.test(q) && /\b(?:choose|justify|keep|prefer|kept|chose|why|choix|choisir|pourquoi|garder|retenir|expliquer|interpretable|interpretability|explicabilite)\b/.test(q)) return ["insurance-pricing","glm"];
    if (/\b(?:severity|severite|gravite|frequency and|frequence et|claims frequency|claim frequency)\b/.test(q) && /\b(?:model|modeles?|predict|modeliser|predicting|modele|estimate|estime|estimer)\b/.test(q)) return ["insurance-pricing","method"];
  }
  if (!project && (person || /\b(?:hiring|recrute|profil data|candidat)\b/.test(q))
    && /\b(?:langages|outils techniques|technologies|tech stack|coding skills|programming skills|technical skills|competences techniques)\b/.test(q)
    && !/\b(?:favorite|prefere|preferee|years|experience in|annees|certifications?|fluent)\b/.test(q)) return ["skills"];
  if (!project && person) {
    if (/\b(?:agronomy|agricultural|agriculture|agronomie|agricole|agronome)\b/.test(q) && /\b(?:economics|econometrie|econometrics|economie|degree|education|study|studies|studied|etudes|formation|transition|parcours|diplome)\b/.test(q)) return ["education"];
    if (/\b(?:m1|master s|master|his research|ses recherches|his study|his thesis)\b/.test(q)
        && /\b(?:thesis|memoire|dissertation|findings?|resultats?|results?|conclusion|research topic)\b/.test(q)
        && !/\b(?:title|titre|advisor|supervisor|encadrant|grade|mention|where|at|chez|note|date|year)\b/.test(q)) return ["lasso-ridge"];
    if (/\b(?:write queries|database queries|query languages?|programming languages?|languages for data|data stack|programming stack|langages de programmation|requetes sql|outils informatiques)\b/.test(q)) return ["skills"];
  }
}
