// Click points, and a transformer that has never seen them predicts the curve. Next to it: the exact best
// answer, and the methods a statistician would reach for. The 3D figure shows the same forward pass.
import { useDeferredValue, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import results from "../data/incontext-results.json";
import { scene } from "../engine/scene.ts";
import {
  baseline, bayes, BINS, cholesky, distance, FAMILIES, forward, hypotheses, kernel, load, mean, NOISE, quantile,
  type Baseline, type Family, type Model, type Point, type Weights,
} from "../model/incontext.ts";
import { useLanguage, type Copy } from "./language.tsx";
import "./points.css";

const MAX = 15, GRID = Array.from({ length: 49 }, (_, i) => -1 + i / 24), TALL = 1.8;
const W = 600, H = 420, X = (x: number) => ((x + 1) / 2) * W, Y = (y: number) => ((TALL - y) / (2 * TALL)) * H;
const clamp = (v: number, a: number) => Math.min(a, Math.max(-a, v));
const START: Point[] = [[-0.85, -0.55], [-0.6, -0.62], [-0.35, -0.45], [-0.1, -0.5], [0.3, 0.52], [0.55, 0.47], [0.85, 0.6]].map(([x, y]) => ({ x, y }));
const examples = (t: Copy): { label: string; points: Point[] }[] => {
  const at = (f: (x: number) => number, xs: number[]) => xs.map((x, i) => ({ x, y: +(f(x) + [0.03, -0.04, 0.02, -0.01][i % 4]).toFixed(2) }));
  const even = [-0.9, -0.7, -0.45, -0.2, 0.05, 0.3, 0.55, 0.8];
  return [
    { label: t("A jump", "Un saut"), points: START },
    { label: t("A line", "Une droite"), points: at((x) => 0.6 * x + 0.1, even) },
    { label: t("A wave", "Une onde"), points: at((x) => 0.7 * Math.sin(2 * Math.PI * x), [-0.9, -0.75, -0.55, -0.3, -0.05, 0.2, 0.45, 0.6, 0.75, 0.9]) },
    { label: t("Two points", "Deux points"), points: [{ x: -0.5, y: -0.3 }, { x: 0.4, y: 0.4 }] },
    { label: t("A trap: one wild point", "Piège : un point aberrant"), points: [...at((x) => 0.4 * x, even), { x: 0.15, y: 1.4 }] },
    { label: t("A shape it never saw: a V", "Une forme jamais vue : un V"), points: at((x) => 1.6 * Math.abs(x) - 0.8, even) },
  ];
};

/** A curve drawn from the same world the model was trained in, kept hidden until asked for. */
function surprise() {
  let r = Math.random(), h = hypotheses[0];
  for (const c of hypotheses) { h = c; if ((r -= c.weight) <= 0) break; }
  const noise = NOISE[Math.floor(Math.random() * NOISE.length)];
  const xs = Array.from({ length: 4 + Math.floor(Math.random() * 9) }, () => Math.random() * 2 - 1);
  const all = [...GRID, ...xs];
  const L = cholesky(all.map((a, i) => all.map((b, j) => kernel(h, a, b) + (i === j ? 1e-5 : 0))));
  const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
  const z = all.map(gauss), f = L.map((row) => row.reduce((s, v, j) => s + v * z[j], 0));
  return { family: h.family, curve: f.slice(0, GRID.length), points: xs.map((x, i) => ({ x, y: clamp(f[GRID.length + i] + noise * gauss(), TALL) })) };
}

export function Points({ say }: { say(text: string): void }) {
  const { language, t } = useLanguage();
  const [model, setModel] = useState<Model | null>(null), [failed, setFailed] = useState(false);
  const [points, setPoints] = useState<Point[]>(START);
  const [ask, setAsk] = useState(0.1);
  const [off, setOff] = useState<ReadonlySet<string>>(new Set());
  const [rival, setRival] = useState<Baseline | "none">("ridge");
  const [exact, setExact] = useState(true);
  const [hidden, setHidden] = useState<{ curve: number[]; family: Family } | null>(null), [shown, setShown] = useState(false);
  const svg = useRef<SVGSVGElement>(null), drag = useRef<{ i: number; moved: boolean } | null>(null), version = useRef(0);

  useEffect(() => {
    import("../data/incontext.json").then((m) => setModel(load(m.default as unknown as Weights)), () => setFailed(true));
  }, []);

  // the whole curve changes only with the points; moving the question recomputes one value
  const later = useDeferredValue(points);
  const net = useMemo(() => (model && points.length ? forward(model, points, [ask], off) : null), [model, points, ask, off]);
  const whole = useMemo(() => (model && later.length ? forward(model, later, GRID, off) : null), [model, later, off]);
  const best = useMemo(() => (points.length ? bayes(points, [ask]) : null), [points, ask]);
  const bestCurve = useMemo(() => (later.length ? bayes(later, GRID) : null), [later]);
  const other = useMemo(() => (rival !== "none" && later.length ? baseline(rival, later, GRID) : null), [later, rival]);

  // how much the question at x looks at each point, averaged over every head and layer that is on
  const looked = useMemo(() => {
    const n = points.length, T = n + 1, out = new Array<number>(n).fill(0);
    if (!net) return out;
    for (const A of net.att) for (let h = 0; h < model!.heads; h++) for (let j = 0; j < n; j++) out[j] += A[(h * T + n) * T + j];
    const total = out.reduce((a, b) => a + b, 0);
    return out.map((v) => (total ? v / total : 0));
  }, [net, points.length, model]);

  // the 3D figure: one spoke per point and one for the question; 128 channels averaged in groups of four
  const reference = useRef<number[] | null>(null);
  useEffect(() => {
    if (!net || !model) return;
    const group = model.dim / 32;
    const stages = net.stages.map((s) => Float32Array.from({ length: s.length / group }, (_, i) => {
      let v = 0;
      for (let k = 0; k < group; k++) v += s[i * group + k] / group;
      return v;
    }));
    // one scale per level, fixed by the first example, so heights can be compared between examples
    reference.current ??= stages.map((s) => Math.sqrt(s.reduce((a, v) => a + v * v, 0) / s.length) || 1);
    const target = [0.2, 0.95, 1.15, 1.25];
    stages.forEach((s, i) => s.forEach((v, j) => (s[j] = (v * target[i]) / reference.current![i])));
    const number = (v: number) => v.toFixed(2).replace("-", "−");
    scene.yours = {
      version: ++version.current, stages, att: net.att, next: `y ≈ ${number(mean(net.probs[0]))}`,
      words: [...points.map((p) => `(${number(p.x)}, ${number(p.y)})`), `x = ${number(ask)}?`],
    };
    scene.wake(600);
  }, [net, model, points, ask]);
  useEffect(() => () => { scene.yours = null; }, []);

  const where = (e: PointerEvent) => {
    const box = svg.current!.getBoundingClientRect();
    return { x: +clamp(((e.clientX - box.x) / box.width) * 2 - 1, 1).toFixed(2), y: +clamp(TALL - ((e.clientY - box.y) / box.height) * 2 * TALL, TALL).toFixed(2) };
  };
  const press = (e: PointerEvent<SVGSVGElement>) => {
    const i = Number((e.target as Element).getAttribute("data-i") ?? -1);
    if (i >= 0) drag.current = { i, moved: false };
    else if (points.length < MAX) { drag.current = { i: points.length, moved: true }; setPoints([...points, where(e)]); setHidden(null); }
    else return;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const p = where(e), old = points[d.i];
    if (old && Math.hypot(X(p.x) - X(old.x), Y(p.y) - Y(old.y)) < 6 && !d.moved) return;
    d.moved = true;
    setPoints(points.map((q, i) => (i === d.i ? p : q)));
  };
  const release = () => {
    const d = drag.current;
    drag.current = null;
    if (d && !d.moved) setPoints(points.filter((_, i) => i !== d.i)); // a tap on a point removes it
  };
  const key = (e: KeyboardEvent, i: number) => {
    const step = { ArrowLeft: [-0.05, 0], ArrowRight: [0.05, 0], ArrowUp: [0, 0.05], ArrowDown: [0, -0.05] }[e.key];
    if (step) { e.preventDefault(); setPoints(points.map((p, k) => (k === i ? { x: +clamp(p.x + step[0], 1).toFixed(2), y: +clamp(p.y + step[1], TALL).toFixed(2) } : p))); }
    else if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); setPoints(points.filter((_, k) => k !== i)); }
  };

  const path = (ys: number[]) => ys.map((y, i) => `${i ? "L" : "M"}${X(GRID[i]).toFixed(1)} ${Y(clamp(y, TALL + 0.5)).toFixed(1)}`).join("");
  const band = (probs: Float32Array[]) => `${path(probs.map((p) => quantile(p, 0.95)))}${[...probs].reverse().map((p, i) => `L${X(GRID[GRID.length - 1 - i]).toFixed(1)} ${Y(clamp(quantile(p, 0.05), TALL + 0.5)).toFixed(1)}`).join("")}Z`;
  const curve = whole?.probs, truth = bestCurve?.probs;
  const away = net && best ? distance(net.probs[0], best.probs[0]) : null;
  const awayAll = curve && truth ? curve.reduce((s, p, i) => s + distance(p, truth[i]), 0) / curve.length : null;
  const families: Record<Family, string> = { line: t("Straight line", "Droite"), smooth: t("Gentle curve", "Courbe douce"), wiggly: t("Wiggly curve", "Courbe agitée"), wave: t("Wave", "Onde"), step: t("Jump", "Saut") };
  const rivals: Record<Baseline | "none", string> = { line: t("Straight line (least squares)", "Droite (moindres carrés)"), ridge: t("Ridge, degree 9", "Ridge, degré 9"), lasso: t("Lasso, degree 9", "Lasso, degré 9"), none: t("None", "Aucune") };
  const number = (v: number) => v.toLocaleString(language, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const percent = (v: number) => (v < 0.005 ? "<1%" : `${Math.round(v * 100)}%`);
  const peak = net && best ? Math.max(0.02, ...net.probs[0], ...best.probs[0]) : 1;
  const announce = () => { if (net && best) say(t(`At x = ${number(ask)} the transformer predicts ${number(mean(net.probs[0]))}. The best possible answer is ${number(mean(best.probs[0]))}.`, `En x = ${number(ask)}, le transformer prédit ${number(mean(net.probs[0]))}. La meilleure réponse possible est ${number(mean(best.probs[0]))}.`)); };
  const set = (p: Point[]) => { setPoints(p); setHidden(null); };

  return <div className="points">
    <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="plane" onPointerDown={press} onPointerMove={move} onPointerUp={release} onPointerCancel={() => (drag.current = null)}
      role="group" aria-label={t("Your points. Click to add, drag to move, click a point to remove it.", "Vos points. Cliquez pour ajouter, glissez pour déplacer, cliquez sur un point pour le retirer.")}>
      {[-1, 0, 1].map((v) => <g key={v} className="grid"><line x1="0" x2={W} y1={Y(v)} y2={Y(v)} /><text x="6" y={Y(v) - 6}>{v}</text></g>)}
      {curve && <path className="band" d={band(curve)} />}
      {hidden && shown && <path className="truth" d={path(hidden.curve)} />}
      {other && <path className="rival" d={path(other)} />}
      {exact && truth && <path className="exact" d={path(truth.map(mean))} />}
      {curve && <path className="guess" d={path(curve.map(mean))} />}
      <line className="ask" x1={X(ask)} x2={X(ask)} y1="0" y2={H} />
      {points.map((p, i) => <circle key={i} data-i={i} cx={X(p.x)} cy={Y(p.y)} r={6 + 14 * Math.sqrt(looked[i] ?? 0)} tabIndex={0} role="button" onKeyDown={(e) => key(e, i)}
        aria-label={t(`Point ${i + 1}: x ${number(p.x)}, y ${number(p.y)}. Arrows move it, Delete removes it.`, `Point ${i + 1} : x ${number(p.x)}, y ${number(p.y)}. Les flèches le déplacent, Suppr le retire.`)} />)}
    </svg>
    <p className="legend"><span className="k-guess">{t("Transformer (middle and 90% band)", "Transformer (moyenne et bande à 90 %)")}</span>{exact && <span className="k-exact">{t("Best possible answer", "Meilleure réponse possible")}</span>}{rival !== "none" && <span className="k-rival">{rivals[rival]}</span>}{hidden && shown && <span className="k-truth">{t("Hidden curve", "Courbe cachée")}</span>}</p>
    <p className="fine">{t(`Click to add a point (up to ${MAX}), drag to move it, click it to remove it. A bigger point means the transformer is looking at it more when it answers at the vertical line.`, `Cliquez pour ajouter un point (${MAX} au plus), glissez pour le déplacer, cliquez dessus pour le retirer. Plus un point est gros, plus le transformer le regarde pour répondre à la ligne verticale.`)}</p>
    {failed && <p className="wait">{t("The model couldn't load. Reload the page.", "Le modèle n’a pas pu se charger. Actualisez la page.")}</p>}

    <div className="row">
      {examples(t).map((e) => <button key={e.label} type="button" className="btn" onClick={() => set(e.points)}>{e.label}</button>)}
      <button type="button" className="btn solid" onClick={() => { const s = surprise(); setPoints(s.points); setHidden(s); setShown(false); }}>{t("Hidden curve", "Courbe cachée")}</button>
      {hidden && <button type="button" className="btn" aria-pressed={shown} onClick={() => setShown(!shown)}>{shown ? t(`It was: ${families[hidden.family].toLowerCase()}`, `C’était : ${families[hidden.family].toLowerCase()}`) : t("Reveal it", "La révéler")}</button>}
      <button type="button" className="btn" onClick={() => set([])}>{t("Clear", "Effacer")}</button>
    </div>

    <label className="slider-line"><span>{t("Question: what is y at x = ", "Question : que vaut y en x = ")}<b>{number(ask)}</b></span>
      <input type="range" min="-1" max="1" step="0.01" value={ask} onChange={(e) => setAsk(Number(e.target.value))} onPointerUp={announce} onKeyUp={announce} /></label>

    {net && best && <figure>
      <svg viewBox={`0 0 ${BINS * 6} 110`} className="spread" role="img" aria-label={t("Probability of each value of y: bars for the transformer, line for the best possible answer.", "Probabilité de chaque valeur de y : barres pour le transformer, trait pour la meilleure réponse possible.")}>
        {Array.from(net.probs[0], (p, i) => <rect key={i} x={i * 6} width="5" y={100 - (p / peak) * 96} height={(p / peak) * 96} />)}
        {exact && <path className="exact" d={Array.from(best.probs[0], (p, i) => `${i ? "L" : "M"}${i * 6 + 2.5} ${100 - (p / peak) * 96}`).join("")} />}
        {[-2, 0, 2].map((v) => <text key={v} x={((v + 3) / 6) * BINS * 6} y="110">{v}</text>)}
      </svg>
      <figcaption>{t("The transformer predicts ", "Le transformer prédit ")}<b>{number(mean(net.probs[0]))}</b>{t(", the best possible answer is ", ", la meilleure réponse possible est ")}<b>{number(mean(best.probs[0]))}</b>.
        {" "}{t("Their probabilities differ by ", "Leurs probabilités diffèrent de ")}<b>{percent(away!)}</b>{t(" here and ", " ici et de ")}<b>{percent(awayAll!)}</b>{t(" across the whole curve (0% means identical).", " sur toute la courbe (0 % : identiques).")}</figcaption>
    </figure>}

    <fieldset><legend>{t("Compare with", "Comparer avec")}</legend><div className="row">
      <label><input type="checkbox" checked={exact} onChange={(e) => setExact(e.target.checked)} />{t("Best possible answer", "Meilleure réponse possible")}</label>
      {(Object.keys(rivals) as (Baseline | "none")[]).map((k) => <label key={k}><input type="radio" name="rival" checked={rival === k} onChange={() => setRival(k)} />{rivals[k]}</label>)}
    </div></fieldset>

    {best && <div><h2>{t("What kind of curve is this?", "Quel genre de courbe est-ce ?")}</h2>
      <p className="fine">{t("The exact calculation, not the transformer: how likely each kind is, given only your points.", "Le calcul exact, pas le transformer : la probabilité de chaque genre, d’après vos seuls points.")}</p>
      <ul className="kinds">{FAMILIES.map((f) => <li key={f}><span>{families[f]}</span><i><i style={{ width: `${100 * best.family[f]}%` }} /></i><b>{percent(best.family[f])}</b></li>)}</ul></div>}

    <Scorecard />

    <div><h2>{t("Operate on it", "Opérez-le")}</h2>
      <p className="fine">{t("Each button is one attention head. Switch it off and watch the curve, the distance from the best answer and the threads in the figure.", "Chaque bouton est une tête d’attention. Désactivez-la et observez la courbe, l’écart à la meilleure réponse et les fils de la figure.")}</p>
      <div className="heads">{[0, 1, 2].map((l) => <div key={l}><span>{t("Layer ", "Couche ")}{l + 1}</span>{[0, 1, 2, 3].map((h) => {
        const id = `${l}.${h}`, on = !off.has(id);
        const cost = results.heads.find((c) => c.layer === l + 1 && c.head === h + 1)!.cost;
        return <button key={h} type="button" title={t(`Extra loss when this head alone is off: ${cost.toFixed(3)}`, `Perte ajoutée quand cette seule tête est désactivée : ${cost.toFixed(3)}`)} aria-pressed={on} aria-label={t(`Layer ${l + 1}, head ${h + 1}`, `Couche ${l + 1}, tête ${h + 1}`)} onClick={() => { const next = new Set(off); if (on) next.add(id); else next.delete(id); setOff(next); }}><b>{h + 1}</b><small>+{number(cost)}</small></button>;
      })}</div>)}</div>
      <p className="fine">{t("The small number is how much worse the predictions get, over the whole test set, when that head alone is off. The first layer matters most.", "Le petit nombre indique de combien les prédictions se dégradent, sur tout le jeu de test, quand cette seule tête est désactivée. La première couche compte le plus.")}</p>
      {off.size > 0 && <button type="button" className="link" onClick={() => setOff(new Set())}>{t("Switch every head back on", "Réactiver toutes les têtes")}</button>}
    </div>
  </div>;
}

/** Measured on fresh tasks by tools/incontext-evaluate.mjs, with the same 8-bit model and code the page runs. */
function Scorecard() {
  const { language, t } = useLanguage();
  const number = (v: number) => v.toLocaleString(language, { minimumFractionDigits: 3, maximumFractionDigits: 3 });
  const methods = [["transformer", t("Transformer", "Transformer")], ["best", t("Best possible", "Meilleur possible")], ["ridge", "Ridge"], ["lasso", "Lasso"], ["line", t("Line", "Droite")]] as const;
  const rows = [
    [t("All tasks", "Toutes les tâches"), results.all],
    [t("2 points", "2 points"), results.bySize["2"]], [t("4 points", "4 points"), results.bySize["4"]], [t("8 points", "8 points"), results.bySize["8"]], [t("15 points", "15 points"), results.bySize["15"]],
    [t("Straight lines", "Droites"), results.byFamily.line], [t("Gentle curves", "Courbes douces"), results.byFamily.smooth], [t("Wiggly curves", "Courbes agitées"), results.byFamily.wiggly], [t("Waves", "Ondes"), results.byFamily.wave], [t("Jumps", "Sauts"), results.byFamily.step],
    [t("Never seen: V", "Jamais vu : V"), results.outside["sharp V"]], [t("Never seen: spike", "Jamais vu : pic"), results.outside["narrow spike"]], [t("Never seen: plateau", "Jamais vu : palier"), results.outside["saturating"]],
  ] as const;
  return <div><h2>{t("Scorecard", "Résultats")}</h2>
    <p className="fine">{t(`Typical miss (root mean squared error) on ${results.all.tasks.toLocaleString(language)} new tasks, and 300 for each shape it never saw. Lower is better. The points are noisy, so nobody can reach zero.`, `Erreur typique (racine de l’erreur quadratique moyenne) sur ${results.all.tasks.toLocaleString(language)} nouvelles tâches, et 300 par forme jamais vue. Plus bas est meilleur. Les points étant bruités, personne ne peut atteindre zéro.`)}</p>
    <div className="scroll" tabIndex={0} role="region" aria-label={t("Scorecard table", "Tableau des résultats")}><table className="score"><thead><tr><th scope="col" />{methods.map(([k, label]) => <th key={k} scope="col">{label}</th>)}</tr></thead>
      <tbody>{rows.map(([label, r]) => <tr key={label}><th scope="row">{label}</th>{methods.map(([k]) => <td key={k}>{number(r.rmse[k])}</td>)}</tr>)}</tbody></table></div>
    <p className="fine">{t("Waves are its weak spot. Ridge and lasso were never told what kinds of curve to expect, so this is not a fair fight with them: the number to beat is the best possible one.", "Les ondes sont son point faible. Ridge et lasso ignorent quels genres de courbes attendre, la comparaison n’est donc pas équitable : le chiffre à atteindre est le meilleur possible.")}</p></div>;
}
