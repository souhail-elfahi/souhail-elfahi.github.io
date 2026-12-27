// Narrow, unit-aware tools. Decline malformed quantities rather than extracting the first numbers.
export type Tool = { name: string; text: string; value?: number | string };
const number = (s: string) => Number(s.replace(",", "."));
const decimal = (n: number) => Number(n.toPrecision(12));
const date = (s: string) => {
  const utc = Date.parse(s + "T00:00:00Z");
  return Number.isFinite(utc) && new Date(utc).toISOString().slice(0, 10) === s ? utc : NaN;
};
const day = 86_400_000;
const hours = (n: number, unit: string) => unit.startsWith("min") ? n / 60 : n;

export function operation(input: string, fr: boolean): Tool | undefined {
  const s = input.trim().replace(/\s+/g," ").toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/[?!.]+$/, "").trim();
  const show = (n: number) => String(decimal(n)).replace(".", fr ? "," : ".");
  const reject = (name: string) => ({ name, text: fr ? "Je n’ai pas les bonnes unités ou les bonnes valeurs. Peux-tu préciser ?" : "I need valid values and units. Could you clarify?" });
  const result = (name: string, value: number, text: string) => Number.isFinite(value) && Math.abs(value) <= Number.MAX_SAFE_INTEGER ? { name, value: decimal(value), text } : reject(name);
  if (/^(?:what(?:'s| is) (?:the )?(?:current |local )?(?:time|date)(?: now| today)?|what day is it|quelle heure est il|quelle est la date(?: du jour)?|today.s date)$/.test(s.replaceAll("-", " "))) {
    return {name:"clock",text:new Intl.DateTimeFormat(fr ? "fr-FR":"en-GB",{dateStyle:"full", timeStyle:"long"}).format(new Date())};
  }
  const dates = s.match(/\b\d{4}-\d\d-\d\d\b/g);
  if (dates && /\b(?:days?|jours?|date|between|entre|after|before|apres|avant)\b/.test(s)) {
    const t = date(dates[0]);
    if (dates.length === 2 && /\b(?:between|entre|from|du|ecart)\b/.test(s)) {
      const n = Math.abs(date(dates[1]) - t) / day;
      return result("calendar", n, show(n) + (fr ? " jour" : " day") + (n===1 ? "" : "s"));
    }
    const offset = s.match(/(?:^|\s)(\d+) (?:days?|jours?) (after|before|avant|apres)\b/);
    if (dates.length === 1 && !/[-−]\s*\d+ days?/.test(s) && offset && Number.isFinite(t) && +offset[1] < 1e6) {
      const value = new Date(t + day * +offset[1] * (/before|avant/.test(offset[2]) ? -1 : 1)).toISOString().split("T")[0];
      return { name:"calendar", text:value, value };
    }
    return reject("calendar");
  }
  if (/\b(?:double (?:six|6)|(?:two|deux|2|both) (?:sixes|six|6s?|6's)|(?:both|each) (?:show|land on) (?:a )?(?:six|6))\b/.test(s)
      && /\b(?:dice|die|des?|roll(?:ing)?|probability|probabilite)\b/.test(s)) {
    if (/\b(?:biased|weighted|loaded|unfair|truques?|pipes?|biaises?|at least|at most|au plus|au moins|or|ou|twice|three|trois|(?:[013-9]|\d{2,}) (?:dice|des|rolls|lancers)|four|five|quatre|cinq|in (?:\d+|two) (?:tries|rolls)|not|pas|given|knowing|sachant|sided|faces|times|fois)\b/.test(s)) return reject("probability");
    return result("probability",1/36,fr ? "Avec deux dés équilibrés et indépendants, 1/6 × 1/6 = 1/36 ≈ 2,78 %." : "For two fair, independent dice, 1/6 × 1/6 = 1/36 ≈ 2.78%.");
  }
  // Exact binomial event only. A cumulative event needs a different computation.
  const coin = s.match(/\b(?:exactly |exactement )?(\d+) (?:heads?|piles?) (?:in|on|sur|en) (\d+) (?:fair )?(?:coin )?(?:tosses|flips|lancers?)\b/);
  if (coin) {
    const prefix = s.slice(0,coin.index).trim();
    const rest = s.slice((coin.index ?? 0)+coin[0].length).trim();
    if (rest || (prefix && !/^(?:(?:what is|what's) (?:the )?|quelle est la )?(?:(?:chance|odds|probability|probabilite)(?: of| de| d['’])?(?: getting| flipping|obtenir)?|p)$/.test(prefix))) return reject("probability");
    const k=+coin[1], n=+coin[2];
    if(k>n || n>50) return reject("probability");
    let combos=1;
    for(let i=1;i<=k;i++) combos=combos*(n-i+1)/i;
    const value=combos/2**n;
    return result("probability",value,(fr?"Pièce équilibrée, lancers indépendants. ":"Independent fair flips. ")+show(combos)+" / "+2**n+" ≈ "+show(100*value)+"%");
  }
  if (/\b(?:average speed|mean speed|vitesse moyenne|how fast|km\/h)\b/.test(s)) {
    const legs = Array.from(s.matchAll(/\b(\d+(?:[.,]\d+)?)\s*(km|kilomet(?:re|er)s?|miles?|mi)\s+(?:in|en|over|pendant)\s+(\d+(?:[.,]\d+)?)\s*(h|hr|hrs|hours?|heures?|minutes?|min)\b/g));
    if (!legs.length || (s.match(/\d+(?:[.,]\d+)?/g)?.length ?? 0)!==2*legs.length || /-\d/.test(s)) return reject("speed");
    const miles = legs[0][2].startsWith("mi");
    if (legs.some(l=>l[2].startsWith("mi")!==miles || !number(l[3]))) return reject("speed");
    const d=legs.reduce((a,l)=>a+number(l[1]),0), h=legs.reduce((a,l)=>a+hours(number(l[3]),l[4]),0);
    return result("speed",d/h,show(d)+(miles?" mi":" km")+" ÷ "+show(h)+" h = "+show(d/h)+(miles?" mph":" km/h"));
  }
  // Normalize both "7 ft in m" and "how many m are there in 7 ft".
  const unit = "(miles?|mi|kilomet(?:re|er)s?|km|meters?|metres?|m|feet|foot|ft|pounds?|livres?|lbs?|kg|kilograms?|kilogrammes?)";
  const amount = "(\\d+(?:[.,]\\d+)?)";
  const forward = s.match(new RegExp("(?:^|\\s)"+amount+"\\s*"+unit+"\\s+(?:in|as|to|into|en|vers|equals?|=)\\s*"+unit+"\\b"));
  const reverse = s.match(new RegExp("(?:how many |combien (?:de |d['’]))"+unit+"\\s+(?:are (?:there )?(?:in )?|is |in |dans |pour |font |y a-t-il dans )"+amount+"\\s*"+unit+"\\b"));
  if (forward || reverse) {
    const found = forward ?? reverse!;
    if (s.slice((found.index ?? 0)+found[0].length).trim() || s.match(/\d+(?:[.,]\d+)?/g)?.length!==1 || /[-−]\s*\d/.test(s)) return reject("conversion");
    const [,raw,from,to] = forward ?? ["",found[2],found[3],found[1]];
    const factor = (u: string) => {
      if (u.startsWith("mi")) return 1609.344;
      if (u.startsWith("kilom") || u==="km") return 1000;
      if (u.startsWith("f")) return 0.3048;
      if (/^(lb|pound|livre)/.test(u)) return 0.45359237;
      return 1;
    };
    const mass=(u:string)=>/^(kg|kilogram|pound|livre|lb)/.test(u);
    if (mass(from)!==mass(to)) return reject("conversion");
    const val=number(raw)*factor(from)/factor(to);
    return result("conversion",val,show(number(raw))+" "+from+" ≈ "+show(val)+" "+to);
  }
  const percent = s.match(/\b(increase|decrease|reduce|augmente|diminue|reduis)\s+(\d+(?:[.,]\d+)?)\s+(?:by|de)\s+(\d+(?:[.,]\d+)?)\s*%$/);
  if (percent) {
    const a=number(percent[2]), b=number(percent[3])*(/increase|augmente/.test(percent[1])?1:-1), val=a*(1+b/100);
    return result("percentage",val,show(a)+" × "+show(1+b/100)+" = "+show(val));
  }
  const change = s.match(/(?:percent(?:age)? (?:change|increase)|taux de variation) (?:from|de) (\d+(?:[.,]\d+)?) (?:to|a) (\d+(?:[.,]\d+)?)$/);
  if (change) {
    const a=number(change[1]), b=number(change[2]), val=100*(b-a)/a;
    return result("percentage",val,"("+show(b)+" − "+show(a)+") ÷ "+show(a)+" = "+show(val)+"%");
  }
  const eq=s.match(/^(?:(?:solve|resous|resoudre)\s*:?\s*)?(-?\d*)\s*\*?\s*x\s*([+-])\s*(\d+)\s*=\s*(-?\d+)$/);
  if(eq) {
    const a=eq[1]==="-"?-1:Number(eq[1]||1), b=+eq[3]*(eq[2]==="-"?-1:1), val=(+eq[4]-b)/a;
    return result("algebra", val, "x = ("+eq[4]+" − ("+b+")) ÷ "+a+" = "+show(val)+"\n"+(fr?"Solution":"Solution")+" x = "+show(val));
  }
  const order=input.match(/^(\w+) is (taller|older|faster|shorter|younger|slower) than (\w+)\.\s*(\w+) is (\w+) than (\w+)\.\s*Who is (?:the )?(\w+)\??$/i);
  if (order && order[3]===order[4] && order[2]===order[5] && new Set([order[1],order[3],order[6]]).size===3) {
    const extremes=["tallest","oldest","fastest","shortest","youngest","slowest"];
    const at=["taller","older","faster","shorter","younger","slower"].indexOf(order[2].toLowerCase());
    const asked=extremes.indexOf(order[7].toLowerCase());
    if (at!==asked && (at+3)%6!==asked) return reject("ordering");
    return {name:"ordering",text:(at===asked?order[1]:order[6])+". "+order[1]+" is "+order[2]+" than "+order[3]+", who is "+order[5]+" than "+order[6]+"."};
  }
  const syll=s.match(/^all (\w+)s are (\w+)\.\s*(\w+) is (?:a|an) (\w+)\.\s*is (\w+) (\w+)$/);
  if(syll && syll[1]===syll[4] && syll[3]===syll[5] && syll[2]===syll[6]) {
    const who=input.split(".")[1].trim().split(/\s+/)[0];
    return {name:"logic",text:"Yes. Every "+syll[1]+" is "+syll[2]+", and "+who+" is a "+syll[1]+"."};
  }
}
