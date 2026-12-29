import { useLanguage, type Copy } from "./language.tsx";
import { premium } from "../lib/premium.ts";
import { useEffect, useId, useRef, useState } from "react";
import figures from "../data/figures.json";
import { classify } from "../lib/dedup.js";
import { draw, keep, P, RELEVANT, rng, TRUE_MODEL, type Sample } from "../lib/lasso.js";
import { Kept, Ranges } from "./charts.tsx";

/* ---- 001: LASSO ---- */
const N = 48, count = (bits: number[]) => bits.reduce((s, b) => ({ exact: s.exact + +(b === TRUE_MODEL), noise: s.noise + +(b >> RELEVANT > 0), missed: s.missed + +((b & TRUE_MODEL) !== TRUE_MODEL) }), { exact: 0, noise: 0, missed: 0 });
export function LassoDemo() {
  const { t } = useLanguage();
  const [pen, setPen] = useState(0), [seed, setSeed] = useState(1), [samples, setSamples] = useState<Sample[]>([]), [drawn, setDrawn] = useState(0), id = useId();
  useEffect(() => { // drawn a few at a time, so the page never freezes
    const random = rng(seed), list: Sample[] = []; let t = 0;
    const more = () => { const t0 = performance.now(); while (list.length < N && performance.now() - t0 < 20) list.push(draw(random)); if (list.length < N) t = window.setTimeout(more, 0); else setSamples(list); };
    more(); return () => clearTimeout(t);
  }, [seed]);
  const times = 60 ** (pen / 100), bits = samples.length ? samples.map(s => keep(s, times)) : figures.lasso.chosen, c = count(bits);
  const label = pen === 0 ? t("the one cross-validation chose", "celle retenue par validation croisée") : t(`${times < 10 ? times.toFixed(1) : Math.round(times)} times stronger`, `${times < 10 ? times.toFixed(1) : Math.round(times)} fois plus forte`);
  return <figure className="demo">
    <div className="grow"><p className="rows"><span>{t("4 relevant variables", "4 variables pertinentes")}</span><span>{t("5 irrelevant variables", "5 variables non pertinentes")}</span></p>
      <Kept bits={bits} total={P} label={t(`${N} simulated datasets, one per column. ${c.exact} exactly right, ${c.noise} with irrelevant variables kept, ${c.missed} missing a relevant one.`, `${N} jeux de données simulés, un par colonne. ${c.exact} sélections exactes, ${c.noise} avec des variables non pertinentes retenues et ${c.missed} où il manque au moins une variable pertinente.`)} />
      <p className="key"><span><i className="on" />{t("relevant, kept", "variable pertinente retenue")}</span><span><i className="noise" />{t("irrelevant, kept", "variable non pertinente retenue")}</span><span><i className="off" />{t("dropped", "écartée")}</span><span><i className="exact" />{t("exactly right", "sélection exacte")}</span></p></div>
    <div className="panel">
      <dl className="scores"><div><dt>{t("Exactly right", "Sélections exactes")}</dt><dd>{c.exact}{t(" of ", " sur ")}{N}</dd></div><div><dt>{t("Kept irrelevant variables", "Ont retenu des variables non pertinentes")}</dt><dd>{c.noise}{t(" of ", " sur ")}{N}</dd></div><div><dt>{t("Missed a relevant one", "Ont écarté une variable pertinente")}</dt><dd>{c.missed}{t(" of ", " sur ")}{N}</dd></div></dl>
      <div className="live"><label htmlFor={id}>{t("Penalty: ", "Pénalité : ")}<output>{label}</output></label><input id={id} type="range" min="0" max="100" value={pen} onChange={e => setPen(+e.target.value)} aria-valuetext={t(`${label}. ${c.exact} of ${N} exactly right`, `${label}. ${c.exact} sélections exactes sur ${N}`)} /><p className="ends"><span>{t("as chosen", "valeur retenue")}</span><span>{t("60 times stronger", "60 fois plus forte")}</span></p>
        <p className="acts"><button className="btn" type="button" onClick={() => { setSeed(Math.floor(Math.random() * 1e9) + 2); setDrawn(d => d + 1); }}>{t("New data", "Nouvelles données")}</button><button className="btn" type="button" onClick={() => { setSeed(1); setPen(0); setDrawn(0); }}>{t("Reset", "Réinitialiser")}</button></p><p className="sr" role="status">{drawn > 0 && samples.length ? t(`New data, draw ${drawn}. ${c.exact} of ${N} exactly right.`, `Nouvelles données, tirage ${drawn}. ${c.exact} sélections exactes sur ${N}.`) : ""}</p></div>
    </div>
    <figcaption>{pen === 0 ? t("Cross-validation picks the penalty that predicts best. That isn't the one that finds the right variables.", "La validation croisée choisit la pénalité qui donne les meilleures prédictions. Ici, ce réglage retient trop de variables.") : c.missed > N * .12 ? t("Too strong here. LASSO now drops variables that matter.", "La pénalité est trop forte. Le LASSO écarte désormais des variables pertinentes.") : c.exact > N * .7 ? t("Close to the best it can do on this design. Cross-validation doesn't go this far, because it looks for good predictions, not for the true model.", "La sélection est proche du meilleur résultat observable dans cette configuration. La validation croisée s’arrête plus tôt car son objectif est la qualité des prédictions.") : t("A stronger penalty clears irrelevant variables, and the relevant ones stay.", "Une pénalité plus forte écarte les variables non pertinentes et conserve les variables utiles.")}{t(" This is a separate browser simulation: 200 observations, a correlation of 0.6, 5-fold cross-validation.", " Cette simulation indépendante utilise 200 observations, une corrélation de 0,6 et une validation croisée à 5 plis.")}</figcaption>
  </figure>;
}

/* ---- 003: insurance ---- */
export function InsuranceDemo() {
  const { t } = useLanguage();
  const [s, setS] = useState(0), id = useId(), v = (lo: number, hi: number) => premium(lo, hi, s), text = s === 0 ? t("nothing", "zéro") : s === 100 ? t("as much as the others", "autant que les autres") : t(`${s}% of the way`, `${s} % de l’écart entre les scénarios`);
  return <figure className="demo">
    <div className="grow"><Ranges value={s / 100} max={800} ticks={[0, 200, 400, 600, 800]} unit={t("annual pure premium, in the dataset's unspecified unit", "prime pure annuelle, dans l’unité monétaire non précisée du jeu de données")} rows={[{ name: t("Average policy", "Contrat moyen"), lo: 167, hi: 228 }, { name: t("New vehicle", "Véhicule neuf"), lo: 173, hi: 761 }]} /></div>
    <div className="panel">
      <dl className="scores"><div><dt>{t("Average policy", "Contrat moyen")}</dt><dd>{v(167, 228)}</dd></div><div><dt>{t("New vehicle", "Véhicule neuf")}</dt><dd>{v(173, 761)}</dd></div></dl>
      <div className="live"><label htmlFor={id}>{t("A claim with no amount cost: ", "Coût d’un sinistre sans montant : ")}<output>{text}</output></label><input id={id} type="range" min="0" max="100" value={s} onChange={e => setS(+e.target.value)} aria-valuetext={t(`${text}. Average policy ${v(167, 228)}, new vehicle ${v(173, 761)}`, `${text}. Contrat moyen ${v(167, 228)}, véhicule neuf ${v(173, 761)}`)} /><p className="ends"><span>{t("nothing", "zéro")}</span><span>{t("as much as the others", "autant que les autres")}</span></p></div>
    </div>
    <figcaption>{t("Only the two ends were estimated. Values in between are a straight line from one scenario to the other, not a model result.", "Seuls les deux scénarios extrêmes ont été estimés. Les valeurs intermédiaires sont obtenues par interpolation linéaire entre les deux.")}</figcaption>
  </figure>;
}

/* ---- 002: StageHunt ---- */
export const presets = [
  { name: "Two spellings", fr: "Deux intitulés différents", v: ["Stage Data Scientist H/F", "Acme France", "Lille, Hauts-de-France", "Data Scientist (stage)", "Groupe Acme", "Lille", "1"] },
  { name: "A consulting firm reposting", fr: "Republication par un cabinet", v: ["Stage Chargé d'études data", "Acme", "Paris", "Chargé d'études data (H/F)", "Globex Consulting", "Paris", "0"] },
  { name: "French and English", fr: "En français et en anglais", v: ["Stage Data Science, Pricing", "Acme", "Paris", "Data Science Intern - Prices", "Acme", "Paris", "0"] },
  { name: "A title too generic", fr: "Un intitulé trop général", v: ["Stage Data Analyst", "Acme", "Lille", "Data Analyst Intern", "Globex", "Lille", "0"] },
];
export const verdicts = (v: string | null, t: Copy) => v === "merge" ? t("Same offer", "Même offre") : v === "twin" ? t("Possible repost", "Republication possible") : t("Two offers", "Deux offres");
const why = (t: Copy): Record<string, (r: { score?: number }) => string> => ({
  title: () => t("Same title once words like “stage” and “H/F” are ignored, same city, posted within two days, and the company names share a word that identifies them.", "Une fois les mentions comme « stage » et « H/F » retirées, les titres sont identiques. Même ville, au plus deux jours d’écart et un mot distinctif commun dans les noms d’entreprise."),
  similar: r => t(`Same company, same city, same day, on two different sites, and the titles are ${Math.round(r.score! * 100)}% alike. The cut-off is 80%.`, `Même entreprise, même ville et même jour, sur deux sites différents. La similarité des intitulés est de ${Math.round(r.score! * 100)} %, pour un seuil de 80 %.`),
  company: () => t("Same title, same city, similar dates, but the companies have nothing in common. One may be reposting the other’s offer, so both rows stay and get a warning.", "Même titre, même ville et dates proches, mais les entreprises n’ont aucun mot en commun. Il peut s’agir d’une republication : les deux offres sont conservées et signalées."),
  generic: () => t("The title matches, but it’s too short to establish a match. Many companies post the same two words.", "L’intitulé est identique mais trop court pour établir une correspondance. Beaucoup d’entreprises emploient les deux mêmes mots."),
  city: () => t("The cities differ.", "Les villes diffèrent."),
  days: () => t("Same title and city, but posted more than two days apart, so the pipeline treats it as a new offer.", "Même titre et même ville, mais plus de deux jours d’écart. Le pipeline compte une nouvelle offre."),
  "similar-days": () => t("The titles are close but not identical. That only counts when both were posted on the same day.", "Les intitulés sont proches. Ce critère s’applique aux offres publiées le même jour."),
  different: r => t(`The titles are only ${Math.round(r.score! * 100)}% alike. The cut-off is 80%.`, `La similarité des intitulés est de ${Math.round(r.score! * 100)} %, sous le seuil de 80 %.`),
  unrelated: () => t("Different titles, and the companies don’t match.", "Les intitulés et les entreprises diffèrent."),
  site: () => t("Different titles on the same site.", "Intitulés différents sur un même site."),
});
/** One message per field that can't be used. No verdict is given while there is one. */
export const check = (v: string[], t: Copy = english => english) => v.map((x, i) => {
  if (i < 6) return /[\p{L}\p{N}]/u.test(x) ? "" : [t("Enter a title.", "Saisissez un intitulé."), t("Enter a company.", "Saisissez une entreprise."), t("Enter a city.", "Saisissez une ville.")][i % 3];
  return x.trim() === "" ? t("Enter a number of days.", "Saisissez un nombre de jours.") : /^\d+$/.test(x.trim()) && +x <= 60 ? "" : t("Enter a whole number from 0 to 60.", "Saisissez un nombre entier de 0 à 60.");
});
export function DedupDemo() {
  const { t } = useLanguage();
  const [v, setV] = useState(presets[0].v), id = useId(), errors = check(v, t), ok = errors.every(e => !e), bad = errors.filter(Boolean).length;
  const offer = (k: number) => ({ title: v[k * 3], company: v[k * 3 + 1], city: v[k * 3 + 2], site: k ? "indeed" : "linkedin" }), r = ok ? classify(offer(0), offer(1), +v[6]) : null;
  const field = (i: number, label: string) => <div key={i} className="field"><label htmlFor={`${id}${i}`}>{label}</label>
    <input id={`${id}${i}`} value={v[i]} autoComplete="off" spellCheck={false} inputMode={i === 6 ? "numeric" : undefined} aria-invalid={!!errors[i]} aria-describedby={errors[i] ? `${id}${i}e` : undefined} onChange={e => setV(v.map((x, j) => j === i ? e.target.value : x))} />{errors[i] && <p className="error" id={`${id}${i}e`}>{errors[i]}</p>}</div>;
  return <figure className="demo dedup">
    <form className="grow live" onSubmit={e => e.preventDefault()} noValidate>
      <p className="tries" role="group" aria-label={t("Examples", "Exemples")}>{presets.map(p => <button type="button" className="chip" key={p.name} aria-pressed={p.v.join() === v.join()} onClick={() => setV(p.v)}>{t(p.name, p.fr)}</button>)}</p>
      <div className="offers">{["LinkedIn", "Indeed"].map((s, k) => <fieldset key={s}><legend>{t("Offer on ", "Offre sur ")}{s}</legend>{[t("Title", "Intitulé"), t("Company", "Entreprise"), t("City", "Ville")].map((l, i) => field(k * 3 + i, l))}</fieldset>)}</div>
      <div className="days">{field(6, t("Days between the two posts, 0 to 60", "Jours entre les deux publications, de 0 à 60"))}</div>
    </form>
    <div className="panel" role="status">{r ? <><p className="verdict">{verdicts(r.verdict, t)}</p><p>{why(t)[r.why](r)}</p></> : <><p className="verdict">{t("No verdict yet", "En attente d’un résultat")}</p><p>{bad === 1 ? t("One field needs", "Un champ requiert") : t(`${bad} fields need`, `${bad} champs requièrent`)}{t(" a valid value first.", " une valeur valide.")}</p></>}</div>
    <figcaption>{t("These are StageHunt's own matching rules, running in your browser. The companies are made up.", "Les règles de rapprochement de StageHunt s’exécutent dans votre navigateur. Les entreprises sont fictives.")}</figcaption>
  </figure>;
}
