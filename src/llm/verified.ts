import examples from "./verified.json" with {type:"json"};

// All emitted programs are from the finite set executed by tools/elfy/verify_catalog.py.
// No prompt becomes code. Only operators and thresholds with exhaustive fixtures can vary.
const catalog: Readonly<Record<string,string>> = examples;
const schema = [
  ["orders", "customer_id", /\b(?:customers?|clients?|customer_id)\b/],
  ["employees", "department", /\b(?:departments?|departements?)\b/],
  ["sales", "region", /\bregions?\b/],
  ["events", "user_id", /\b(?:users?|utilisateurs?|user_id)\b/]
] as const;
const operators = [
  [">=", /(?:>=|≥|\bat least\b|\bau moins\b)/],
  ["<=", /(?:<=|≤|\bat most\b|\bau plus\b)/],
  [">", /(?:>|(?:more than|over|greater than|plus de)\b)/],
  ["<", /(?:<|(?:fewer than|less than|moins de)\b)/],
  ["=", /(?:=|(?:exactly|exactement)\b)/]
] as const;

export function verifiedExample(input: string): string | undefined {
  const q = input.trim().toLowerCase().normalize("NFD").replace(/\p{M}/gu,"")
    .replace(/\s+/g," ").replace(/[.?!]+$/,"");
  const trace=q.match(/^(?:(?:in python,? |python:? )?(?:what does |what is (?:the output of )?|trace |que donne |qu.affiche |quel est le resultat de )?)(?:print\(\s*)?((?:sum|len|list)\(range\((?:[1-9]|1\d|20)\)\))\s*\)?(?: print| return| output| in python| en python)?$/);
  if(trace && q.split("(").length===q.split(")").length) return catalog[trace[1]];
  if (/[;'"#]|--|\b(?:except|where|filter|unless|join|sort|distinct|unique|between|only if|not|without|excluding|exclude|sauf|trier|seulement si|sans|each month|monthly|per day|year|last|date|paid|completed|active|order by|limit|top|bottom|rank|first|last|window|index|inplace|fill|replace)\b/.test(q)) return;
  if (/\bpandas\b/.test(q)) {
    if (/\d|\b(?:and|et|or|ou|when|column|columns|subset|colonne|colonnes|axis|median|min|max|variance|std)\b/.test(q)) return;
    if (/^(?:in |en )?pandas[,:]? (?:drop|remove|supprimer) (?:duplicate rows|duplicates|les doublons)(?: (?:from|dans) df)?$/.test(q)) return catalog["pd.drop_duplicates"];
    if (/^(?:in |en )?pandas[,:]? (?:drop rows with missing values|remove rows with missing values|supprimer les lignes incompletes)(?: (?:from|dans) df)?$/.test(q)) return catalog["pd.dropna"];
    const group=q.match(/^(?:in |en )?pandas[,:]? (sum|total|average|mean|count|somme|moyenne|compter) (amount|rows|lignes) (?:by|per|par) (region|category|department|customer_id)(?: (?:in|dans) df)?$/);
    if (!group) return;
    const method = /count|compter/.test(group[1])?"size":/mean|average|moyenne/.test(group[1])?"mean":"sum";
    if ((method==="size")!==(group[2]!=="amount")) return;
    return catalog["pd."+group[3]+"."+method];
  }
  if (!/\bsql\b/.test(q) || /\b(?:sum|amount|total|average|avg|max|min|price|revenue|salary|value of|product|product_id|or|ou|per month|different|different[es]+)\b/.test(q)) return;
  const tables=schema.filter(([table])=>new RegExp("\\b"+table+"\\b").test(q));
  if(tables.length!==1 || !tables[0][2].test(q)) return;
  const [table,field]=tables[0];
  const clean=q.replaceAll(field,"");
  if (clean.includes("_") || /\b(?:name|names|email|address|id|ids|montant|moyenne|somme)\b/.test(clean)) return;
  if (q.match(/\d+/g)?.length!==1 || /[.,]\d|\d[.,]\d/.test(q)) return;
  const pair=operators.find(([,pattern])=>pattern.test(q));
  if (!pair) return;
  const tail=q.slice(q.search(pair[1])).replace(pair[1],"").trim();
  const n=tail.match(/^(10|[1-9])\b/);
  if(!n || !/^(?:10|[1-9])(?: (?:orders?|employees?|events?|sales|rows|records|commandes?|employes?|lignes))?(?: (?:from|in|dans|de) (?:the )?(?:orders|employees|events|sales)(?: table)?)?(?: (?:and show|and include|with|et afficher) (?:the )?(?:count|counts|nombre))?$/.test(tail)) return;
  if (!tail.slice(n[0].length).trim() && !/\b(?:count|rows|records|lignes)\b/.test(q)) return;
  const show=/\b(?:show|include|with|and|et afficher) (?:the )?(?:counts?|nombre)\b/.test(q);
  return catalog[table+"."+Number(show)].replace("@",pair[0]+" "+Number(n[0]));
}
