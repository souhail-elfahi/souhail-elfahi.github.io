import { useLanguage, type Copy } from "./language.tsx";
// What is written on each napkin: the idea (a sentence, a sketch, three short notes) and the thing to try.
// Sketches use only <path> and <text>, so the page turn can copy them onto the folding paper (paperShot.ts).
import { useEffect, useState, type ReactNode } from "react";
import figure from "../data/incontext-figure.json";
import figures from "../data/figures.json";
import results from "../data/incontext-results.json";
import { classify } from "../lib/dedup.js";
import { TRUE_MODEL } from "../lib/lasso.js";
import { forward, load, mean, type Model, type Weights } from "../model/incontext.ts";

/** A pen stroke. pathLength lets it draw itself. */
const L = ({ d, c, w }: { d: string; c?: string; w?: number }) => <path d={d} className={c} pathLength={1} fill="none" stroke="currentColor" strokeWidth={w ?? 2.2} strokeLinecap="round" />;
const T = ({ x, y, c, a = "middle", children }: { x: number; y: number; c?: string; a?: "start" | "middle" | "end"; children: ReactNode }) =>
  <text x={x} y={y} textAnchor={a} className={c}>{children}</text>;
const Sketch = ({ label, children }: { label: string; children: ReactNode }) => <svg viewBox="0 0 400 300" role="img" aria-label={label}>{children}</svg>;

function HuntSketch() {
  const { t } = useLanguage();
  return <Sketch label={t("The same internship seen on LinkedIn and on Indeed becomes one row in a Google Sheet, then a Telegram message. Only I press Send.", "Le même stage, repéré sur LinkedIn et Indeed, devient une seule ligne dans Google Sheets, puis un message Telegram. C’est moi qui clique sur « Envoyer ».")}>
    <L d="M8 12L180 8L183 66L10 70Z" /><T x={20} y={31} a="start" c="small">{t("on LinkedIn", "sur LinkedIn")}</T><T x={20} y={57} a="start">Stage Data Analyst</T>
    <L d="M220 9L392 15L389 71L217 66Z" /><T x={232} y={32} a="start" c="small">{t("on Indeed", "sur Indeed")}</T><T x={232} y={58} a="start"><tspan lang="en">Data Analyst Intern</tspan></T>
    <L d="M92 74C96 98 140 98 172 116" /><L d="M158 115L174 117L167 102" />
    <L d="M308 76C302 100 260 98 228 116" /><L d="M233 102L226 117L242 115" />
    <T x={200} y={92} c="shout">{t("same job!", "même stage !")}</T>
    <L d="M22 124L378 121L379 164L23 167Z" /><L d="M214 123V165" /><L d="M282 122V165" />
    <T x={36} y={151} a="start">Data Analyst, Acme</T><T x={248} y={151}>Lille</T><T x={330} y={151}>{t("fit /100", "score /100")}</T>
    <T x={378} y={186} a="end" c="small">{t("one row in my Google Sheet", "une ligne dans Google Sheets")}</T>
    <L d="M112 170C110 188 94 192 88 204" /><L d="M84 191L87 206L100 198" />
    <L d="M52 209L120 206L124 292L56 295Z" /><L d="M66 222L108 221L110 250L90 250L80 262L81 250L68 251Z" w={1.6} />
    <T x={88} y={241} c="shout">{t("ping!", "ding !")}</T><T x={89} y={283} c="small">Telegram</T>
    <L d="M232 218L346 214L348 254L234 258Z" w={3} /><T x={290} y={245} c="big-ish">{t("Send", "Envoyer")}</T>
    <T x={290} y={290} c="shout">{t("only I press this", "c’est moi qui clique")}</T><L d="M342 278C366 268 368 250 354 240" /><L d="M356 253L352 238L367 240" />
  </Sketch>;
}

function InsuranceSketch() {
  const { t } = useLanguage();
  return <Sketch label={t("One claim in four has no amount. Counting it as free gives 167, counting it like the others gives 228. For a new car, 173 or 761.", "Un sinistre sur quatre est sans montant. À coût nul, la prime vaut 167. Au même coût que les autres, elle vaut 228. Pour une voiture neuve : 173 ou 761.")}>
    {[0, 1, 2, 3].map(i => <g key={i} transform={`translate(${14 + i * 96},8)`}>
      <L d="M2 4L80 1L82 52L4 55Z" /><T x={42} y={23} c="small">{t("claim", "sinistre")}</T>
      {i === 2 ? <T x={42} y={47} c="shout">{t("cost: ?", "coût : ?")}</T> : <L d="M28 38L37 46L58 30" />}
    </g>)}
    <L d="M208 70C216 60 280 58 298 66" w={1.4} />
    <T x={200} y={92}>{t("1 in 4 has no cost written down", "1 sinistre sur 4 sans montant")}</T>
    <L d="M200 100C198 128 116 122 104 148" /><L d="M98 134L103 150L117 141" />
    <L d="M200 100C202 128 284 122 298 148" /><L d="M285 141L299 150L304 134" />
    <T x={104} y={172}>{t("say it cost nothing", "coût supposé nul")}</T><T x={298} y={172}>{t("say it cost as usual", "coût moyen habituel")}</T>
    <T x={104} y={222} c="big">167</T><T x={298} y={222} c="big">228</T>
    <T x={200} y={214} c="shout">{t("or", "ou")}</T>
    <T x={200} y={247} c="small">{t("yearly price of one policy", "prime annuelle par contrat")}</T>
    <L d="M14 258L386 254" w={1.2} />
    <T x={104} y={286}>{t("new car: 173", "voiture neuve : 173")}</T><L d="M172 281C200 268 224 270 244 279" /><L d="M232 268L246 280L229 284" /><T x={298} y={286} c="shout">{t("or 761!", "ou 761 !")}</T>
  </Sketch>;
}

/** Nine suspects: the first four are the real causes. */
function Suspects({ y }: { y: number }) {
  return <>{Array.from({ length: 9 }, (_, i) => {
    const x = 30 + i * 42 + (i > 3 ? 4 : 0);
    return <g key={i} transform={`translate(${x},${y})`} className={i < 4 ? "real" : "decoy"}>
      <L d="M0 -9a8 8 0 1 1 -.1 0" w={i < 4 ? 3.2 : 1.6} /><L d="M0 8V32M0 15L-11 24M0 15L11 24M0 32L-9 46M0 32L9 46" w={i < 4 ? 3.2 : 1.6} />
    </g>;
  })}</>;
}
function LassoSketch() {
  const { t } = useLanguage();
  return <Sketch label={t("A lasso thrown over nine suspects. Four are real causes. It catches all four and two or three innocent ones. Twenty to forty times tighter, it catches almost only the real four.", "Un lasso pour neuf suspects. Quatre jouent vraiment un rôle. Le lasso attrape ces quatre-là et deux ou trois innocents. En resserrant le nœud de vingt à quarante fois, il n’attrape presque plus que les quatre bons.")}>
    <T x={93} y={16}>{t("4 real causes", "4 vrais suspects")}</T><T x={285} y={16} c="faint">{t("5 do nothing", "5 innocents")}</T>
    <Suspects y={38} />
    <L d="M14 52C22 14 244 16 262 50C284 96 40 108 14 52" c="rope" w={2.8} /><L d="M254 72C276 94 300 98 334 98" c="rope" w={2.8} />
    <T x={200} y={120} c="shout">{t("LASSO catches all 4, plus 2 or 3 innocents", "Le LASSO en prend 4, plus 2 ou 3 innocents")}</T>
    <L d="M14 138L386 135" w={1.2} />
    <T x={200} y={164}>{t("pull the knot 20 to 40× tighter…", "serrez le nœud 20 à 40 fois plus…")}</T>
    <Suspects y={196} />
    <L d="M13 210C16 172 174 172 180 210C186 252 18 254 13 210" c="rope" w={3.4} /><L d="M178 204C188 188 200 182 218 182" c="rope" w={3.4} />
    <T x={200} y={278} c="shout">{t("…and it gets almost exactly the 4", "… et il reste presque juste les 4 bons")}</T>
    <T x={200} y={297} c="small">{t("the usual way of setting the knot never does that", "le réglage habituel ne va jamais jusque-là")}</T>
  </Sketch>;
}

function CurveSketch() {
  const { t } = useLanguage();
  const X = (x: number) => 200 + x * 165, Y = (y: number) => 150 - y * 105;
  const curve = figure.mean.map((y, i) => `${i ? "L" : "M"}${X(figure.xs[i]).toFixed(1)} ${Y(y).toFixed(1)}`).join("");
  return <Sketch label={t("A few dots with a jump in the middle. The transformer draws the curve through them without ever having been trained on these dots.", "Quelques points avec un saut au milieu. Le transformer trace la courbe sans jamais s’être entraîné sur ces points.")}>
    <T x={200} y={22} c="small">{t("seven dots it has never seen", "sept points jamais vus")}</T>
    <L d="M30 258C140 255 260 262 372 256" /><L d="M34 262C30 190 36 110 32 36" />
    <L d={curve} c="rope" w={4} />
    {figure.points.map((q) => <L key={q.x} d={`M${X(q.x) - 5} ${Y(q.y)}a5 5 0 1 0 10 0a5 5 0 1 0 -10 0`} w={3} />)}
    <T x={X(0.1)} y={62} c="shout">{t("a jump?", "un saut ?")}</T><L d={`M${X(0.1)} 72C${X(0.06)} 92 ${X(0.12)} 112 ${X(0.1)} 134`} /><L d={`M${X(0.1) - 9} 122L${X(0.1)} 136L${X(0.1) + 9} 123`} />
    <T x={200} y={286}>{t("no training on your dots, one reading", "aucun entraînement sur vos points, une lecture")}</T>
  </Sketch>;
}

function Slider({ label, options, value, change }: { label: string; options: string[]; value: number; change: (i: number) => void }) {
  return <label className="paper-slider">{label} <b>{options[value]}</b>
    <input type="range" min={0} max={options.length - 1} value={value} aria-valuetext={options[value]} onChange={e => change(+e.target.value)} />
  </label>;
}
function Switch({ label, choices, value, change }: { label?: string; choices: string[]; value: number; change: (i: number) => void }) {
  return <div className="paper-switch" role="group" aria-label={label}>{choices.map((s, i) => <button key={s} aria-pressed={i === value} onClick={() => change(i)}>{s}</button>)}</div>;
}
const Outcome = ({ children }: { children: ReactNode }) => <div className="finding" role="status">{children}</div>;
function Chart({ children, label }: { children: ReactNode; label: string }) {
  return <figure><svg role="img" aria-label={label} viewBox="0 0 370 245">{children}</svg><figcaption>{label}</figcaption></figure>;
}

const HEIGHTS = [-1, -0.5, 0, 0.5, 1];
function Curve() {
  const { language, t } = useLanguage();
  const [height, set] = useState(1);
  const [model, ready] = useState<Model>();
  const [failed, fail] = useState(false);
  useEffect(() => { import("../data/incontext.json").then((m) => ready(load(m.default as unknown as Weights)), () => fail(true)); }, []);
  const points = figure.points.map((q, i) => (i === 3 ? { x: q.x, y: HEIGHTS[height] } : q));
  const ys = model ? forward(model, points, figure.xs).probs.map(mean) : figure.mean;
  const X = (x: number) => 185 + x * 170, Y = (y: number) => 122 - y * 90;
  const number = (v: number) => v.toLocaleString(language, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const answer = ys[22]; // x = 0.10
  return <>
    <Chart label={t("Seven dots and the curve the transformer predicts. The marked dot is the one you move.", "Sept points et la courbe prédite par le transformer. Le point marqué est celui que vous déplacez.")}>
      <path d={ys.map((y, i) => `${i ? "L" : "M"}${X(figure.xs[i])} ${Y(y)}`).join("")} fill="none" stroke="currentColor" strokeWidth="2.5" />
      {points.map((q, i) => <circle key={i} cx={X(q.x)} cy={Y(q.y)} r={i === 3 ? 8 : 5} className={i === 3 ? "marked" : ""} fill={i === 3 ? "none" : "currentColor"} stroke="currentColor" strokeWidth="2" />)}
      <text x={X(0.1) - 14} y={Y(answer) - 6} textAnchor="end" className="answer-ink">{number(answer)}</text>
    </Chart>
    <div><p>{t("This is the real model. Move the fourth dot and watch the whole curve react, even though the model learns nothing from it.", "Voici le vrai modèle. Déplacez le quatrième point et regardez la courbe réagir, alors que le modèle n’en apprend rien.")}</p>
      {model && <Slider label={t("Height of the fourth dot", "Hauteur du quatrième point")} options={HEIGHTS.map(number)} value={height} change={set} />}
      <Outcome><strong>y ≈ {number(answer)}</strong>
        {failed ? t("The model didn't load. This is the curve measured with the dots unchanged.", "Le modèle n’a pas pu se charger. Voici la courbe mesurée avec les points d’origine.") : !model ? t("Loading the model…", "Chargement du modèle…") :
          height === 1 ? t("Its guess in the gap. Now move the dot.", "Sa réponse dans le vide. Déplacez maintenant le point.") : t("A new answer, with no new training.", "Nouvelle réponse, sans nouvel entraînement.")}</Outcome>
    </div></>;
}
function Insurance() {
  const { t } = useLanguage();
  const [scenario, set] = useState(0);
  const values = scenario ? [228, 761] : [167, 173];
  return <>
    <Chart label={t("Yearly price of a policy before fees, in the data’s own unnamed unit. Same policies both times.", "Prime annuelle par contrat avant frais, dans l’unité non précisée du jeu de données. Les deux scénarios portent sur les mêmes contrats.")}>
      {values.map((v, i) => <g key={i} transform={`translate(12,${52 + 106 * i})`}>
        <text>{i ? t("New car", "Voiture neuve") : t("Average policy", "Contrat moyen")}</text>
        <path d="M0 28H283" stroke="currentColor" strokeDasharray="3 5" />
        <path d={`M0 28H${v * .36}`} stroke="currentColor" strokeWidth="14" />
        <text x={v * .36 + 8} y="36">{v}</text>
      </g>)}
    </Chart>
    <div><p>{t("9,658 claims happened, but nobody wrote down what they cost. You decide, and watch the price.", "Pour 9 658 sinistres, aucun montant n’a été renseigné. Choisissez une hypothèse et regardez la prime évoluer.")}</p>
      <p>{t("Each blank claim cost…", "Un sinistre sans montant coûte…")}</p>
      <Switch label={t("What a blank claim cost", "Coût d’un sinistre sans montant")} choices={[t("Nothing", "Rien"), t("As much as the others", "Autant que les autres")]} value={scenario} change={set} />
      <Outcome><strong>{scenario ? t("4.4× for a new car", "Prime multipliée par 4,4 pour une voiture neuve") : t("Only 6 units apart", "Seulement 6 unités d’écart")}</strong>
        {scenario ? t("A new car goes from 173 to 761, while the average only rises by 61. The data can’t say which is right.", "La prime d’une voiture neuve passe de 173 à 761, tandis que la prime moyenne n’augmente que de 61. Les données ne permettent pas de trancher.") : t("The average driver and the new car look alike. Change one assumption and see.", "La voiture neuve et le contrat moyen ont des primes proches. Changez l’hypothèse pour voir ce qui se passe.")}</Outcome>
    </div></>;
}
function Lasso() {
  const { t } = useLanguage();
  const [penalty, set] = useState(0);
  const bits = penalty ? figures.lasso.stronger : figures.lasso.chosen;
  const exact = bits.filter(n => n === TRUE_MODEL).length, noise = bits.filter(n => n > TRUE_MODEL).length;
  return <>
    <Chart label={t("One column per made-up dataset. A dark mark means the variable was kept. Only the top four are real.", "Une colonne par jeu de données simulé. Une marque foncée désigne une variable retenue. Seules les quatre premières sont réellement pertinentes.")}>
      <text x="10" y="24">{t("Real", "Pertinentes")}</text><text x="10" y="136">{t("Decoys", "Leurres")}</text>
      {bits.map((b, i) => <g key={i} transform={`translate(${11 + i * 7.4},0)`}>
        {Array.from({ length: 9 }, (_, j) => <path key={j} d={`M0 ${34 + 19 * j + (j >= 4 ? 35 : 0)}l-1.5 13`} stroke="currentColor" strokeWidth={b & 1 << j ? 3.8 : 1.4} opacity={b & 1 << j ? .95 : .14} />)}
      </g>)}
    </Chart>
    <div><p>{t("48 datasets where I know the four right answers. Can you get LASSO to name exactly those four?", "48 jeux de données dont je connais les quatre bonnes variables. Arriverez-vous à faire sélectionner exactement ces quatre-là par le LASSO ?")}</p>
      <Switch label={t("Strictness", "Pénalisation")} choices={["Cross-validation", t("25× stricter", "25× plus forte")]} value={penalty} change={set} />
      <Outcome><strong>{exact}{t(" of ", " sur ")}{bits.length}{t(" exact", " sélections exactes")}</strong>{noise}{t(" of them still kept a decoy. ", " retiennent encore un leurre. ")}{penalty ? t("Stricter helps here, but it can also throw out a real one. One simulated design.", "Une pénalité plus forte aide ici, mais peut aussi écarter une variable pertinente. L’expérience porte sur un seul plan de simulation.") : t("Good predictions, wrong suspects. Try stricter.", "Bonnes prédictions, mauvais suspects. Augmentez la pénalité.")}</Outcome>
    </div></>;
}
const DAY = ["0", "1", "2", "3", "4", "5"];
function Hunt() {
  const { t } = useLanguage();
  const [days, set] = useState(1), [city, move] = useState(0), [firm, hire] = useState(0);
  const a = { title: "Stage Data Science Pricing", company: "Acme", city: "Lille", site: "linkedin" };
  const b = { title: "Data Science Pricing Intern", company: firm ? "Globex" : "Acme", city: city ? "Paris" : "Lille", site: "indeed" };
  const { verdict } = classify(a, b, days);
  return <>
    <Chart label={t("An invented offer, judged by the project’s real matching rule.", "Offre fictive évaluée par les règles de rapprochement du projet.")}>
      <text x="10" y="34">{a.title}</text><text x="10" y="64" className="small">{t("Acme · Lille · LinkedIn · day 0", "Acme · Lille · LinkedIn · jour 0")}</text>
      <text x="10" y="164" lang="en">{b.title}</text><text x="10" y="194" className="small">{b.company} · {b.city}{t(" · Indeed · day ", " · Indeed · jour ")}{days}</text>
      <path d={verdict === "merge" ? "M262 48Q340 52 338 112Q338 176 262 180" : verdict === "twin" ? "M262 48Q330 50 334 92M334 136Q334 178 262 180" : "M262 48H318M262 180H318"} fill="none" stroke="currentColor" strokeWidth="3" />
      <text x="368" y="122" textAnchor="end" className="answer-ink">{verdict === "merge" ? "×1" : verdict === "twin" ? "?" : "×2"}</text>
    </Chart>
    <div><p>{t("One internship, posted twice. Change the second post until the robot counts two.", "Un même stage publié deux fois. Modifiez la deuxième offre jusqu’à ce que le robot en compte deux.")}</p>
      <Slider label={t("Days between the two posts", "Jours entre les deux publications")} value={days} options={DAY} change={set} />
      <div className="paper-pair"><Switch label={t("City of the second post", "Ville de la deuxième offre")} choices={["Lille", "Paris"]} value={city} change={move} />
        <Switch label={t("Company of the second post", "Entreprise de la deuxième offre")} choices={["Acme", "Globex"]} value={firm} change={hire} /></div>
      <Outcome><strong>{verdict === "merge" ? t("One offer", "Une offre") : verdict === "twin" ? t("Two offers, flagged", "Deux offres signalées") : t("Two offers", "Deux offres")}</strong>
        {verdict === "merge" ? t("Drop “stage” and “intern” and the titles match: one row.", "Sans « stage » ni « intern », les titres correspondent. Une seule ligne.") :
          verdict === "twin" ? t("Same title, other company. A recruiter reposting? It keeps both and warns me.", "Même titre, autre entreprise. Une republication ? Le pipeline garde les deux et me prévient.") :
          city ? t("Another city means another job, even if someone just typed it wrong.", "Une autre ville donne une autre offre, même s’il s’agit d’une erreur de saisie.") : t("More than two days apart. You fooled it.", "Plus de deux jours d’écart. Vous l’avez piégé.")}</Outcome>
    </div></>;
}

export type Napkin = {
  /** The idea: what it is in one sentence, how it works, then three short notes. */
  what: string; Sketch: () => ReactNode; notes: [string, string][];
  /** The other side: a small thing to try to break. */
  dare: string; Try: () => ReactNode;
};
function napkinsFor(t: Copy): Record<string, Napkin> { return {
  "live-model": {
    what: t("A small transformer that does statistics on dots you give it.", "Un petit transformer qui fait des statistiques sur vos points."), Sketch: CurveSketch,
    notes: [[t("Why", "Pourquoi"), t("I wanted a model I could check against the right answer, not just admire.", "Je voulais un modèle que l’on puisse comparer à la bonne réponse, pas seulement admirer.")],
      [t("My part", "Mon travail"), t("Built the task generator, the exact Bayesian answer and the model in PyTorch, then ran it in TypeScript.", "Générateur de tâches, réponse bayésienne exacte et modèle sous PyTorch, puis exécution en TypeScript.")],
      [t("The twist", "Ce qui change tout"), t(`Its typical miss is ${results.all.rmse.transformer.toFixed(3)}. The best anyone could do is ${results.all.rmse.best.toFixed(3)}.`, `Son erreur typique est de ${results.all.rmse.transformer.toFixed(3).replace(".", ",")}. Le minimum possible est ${results.all.rmse.best.toFixed(3).replace(".", ",")}.`)]],
    dare: t("Can you bend its curve?", "Pouvez-vous tordre sa courbe ?"), Try: Curve,
  },
  "lasso-ridge": {
    what: t("A test of whether LASSO really picks the variables that matter.", "Une expérience pour voir si le LASSO retrouve les variables qui comptent."), Sketch: LassoSketch,
    notes: [[t("Why", "Pourquoi"), t("People read “the model picked these” as “these are the causes”. Check before you believe it.", "On confond facilement « le modèle a choisi ces variables » avec « ces variables expliquent le phénomène ». Autant vérifier.")],
      [t("My part", "Mon travail"), t("My M1 thesis, in R. I invented the data, so I knew the answer, and reran it 400 times in each of 14 setups.", "Mon mémoire de M1, réalisé sous R. J’ai simulé les données pour connaître la bonne réponse, puis répété l’expérience 400 fois dans 14 configurations.")],
      [t("The twist", "Ce qui change tout"), t("Exactly right only 3% to 9% of the time. The blame is on how the penalty gets chosen, not on correlation.", "Sélection exacte dans seulement 3 % à 9 % des cas. Le réglage de la pénalité explique cette sursélection.")]],
    dare: t("Can you get it to name the right four?", "Lui ferez-vous retrouver les quatre bonnes variables ?"), Try: Lasso,
  },
  "fremtpl2-insurance": {
    what: t("Pricing car insurance when a quarter of the claim costs are blank.", "Tarifer l’assurance automobile quand un quart des sinistres sont sans montant."), Sketch: InsuranceSketch,
    notes: [[t("Why", "Pourquoi"), t("An insurer must charge something. The file says 9,658 claims happened, not what they cost.", "L’assureur doit fixer une prime. Le fichier recense 9 658 sinistres dont le coût est inconnu.")],
      [t("My part", "Mon travail"), t("678,013 policies through SQL and dbt, two GLMs for how often and how much, LightGBM as a check, a Power BI report.", "678 013 contrats traités avec SQL et dbt, deux GLM pour la fréquence et le coût des sinistres, une comparaison avec LightGBM et un rapport Power BI.")],
      [t("The twist", "Ce qui change tout"), t("I don’t hide the guess inside one number. I show both prices, because the data can’t pick.", "Je présente les deux primes. Les données ne permettent pas de savoir quelle hypothèse est la bonne.")]],
    dare: t("Fill in the blanks yourself.", "À vous de remplir les cases vides."), Try: Insurance,
  },
  stagehunt: {
    what: t("A robot that hunts data internships and keeps one clean list.", "Un robot qui cherche des stages dans la donnée et tient la liste à jour."), Sketch: HuntSketch,
    notes: [[t("Why", "Pourquoi"), t("For my own search: the same offer on two sites, most not a fit, follow-ups forgotten.", "J’en avais besoin pour ma recherche : les doublons s’accumulaient, peu d’offres correspondaient et j’oubliais les relances.")],
      [t("My part", "Mon travail"), t("Python that searches, merges doubles, scores each offer against my real skills, and nags me a week after silence.", "Un outil Python qui cherche, dédoublonne, note chaque offre selon mes compétences et me rappelle de relancer après une semaine sans réponse.")],
      [t("The twist", "Ce qui change tout"), t("It knows when to stop. Look-alikes from two companies are flagged, not merged, and it never presses Send.", "Les offres ressemblantes de deux entreprises restent distinctes et sont signalées. C’est moi qui envoie les candidatures.")]],
    dare: t("Can you make it count one job twice?", "Pouvez-vous lui faire compter deux fois une offre ?"), Try: Hunt,
  },
}; }

export const napkins = napkinsFor(english => english);
export const frenchNapkins = napkinsFor((_, french) => french);
