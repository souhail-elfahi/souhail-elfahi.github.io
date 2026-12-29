import { frenchFields, frenchInputs, frenchLab, frenchRefused, frenchViews } from "./labCopy.ts";
import { useLanguage } from "./language.tsx";
import { useCallback, useEffect, useId, useMemo, useRef, useState, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import figures from "../data/figures.json";
import { scene } from "../engine/scene.ts";
import { allowed, initial, range, read, refused, views, write, type Lab as State, type View } from "../lab/state.ts";
import { biasFor, compare, CONTEXT, encode, MAX_STRENGTH, run, SELECTED, top } from "../model/attention.ts";
import { features, lightUp, similarityTo } from "../model/convolution.ts";
import { kept, noised, posterior, POINTS, SEEN, start } from "../model/diffusion.ts";
import { inputs, type Input } from "../model/inputs.ts";
import { fit } from "../model/regression.ts";
import { pct, ranked, type Score } from "../model/scores.ts";
import { contact } from "../site.ts";
import { Pairs, Plot } from "./charts.tsx";
import { Part } from "./bits.tsx";
import { Stage, useMedia } from "./Stage.tsx";
import { Passage } from "./Train.tsx";
import { Rule } from "./Rule.tsx";
import type { Reading } from "../model/rule.types.ts";

type Runtime = typeof import("../model/runtime.ts");
/** "push" adds a step to the browser's history, "replace" updates the current one, "none" leaves the address alone. */
type Change = (patch: Partial<State>, how?: "push" | "replace" | "none") => void;
type Props = { s: State; change: Change; rt: Runtime | null; failed: boolean; say(t: string): void };

const text: Record<View, { h: string; p: string; alt: string }> = {
  transformer: { h: "Change attention, watch the prediction", p: "A small trained transformer reads 16 words and predicts the next one. Push its attention toward one of them and compare.", alt: "The transformer in 3D: input embeddings at the bottom, then the outputs of its three blocks. Each spoke is one of the 16 words. Threads show attention." },
  train: { h: "Can it learn the rule?", p: "Type or tap four letters. Teach a tiny transformer with examples, then try to fool it.", alt: "Your transformer in 3D. Each spoke is one symbol in the current prediction." },
  convolution: { h: "Fixed filters on an image", p: "One project's data, treated as a 32 × 32 image, passes through three layers of edge, blur and contrast filters. Shine a light on it and see which project it still resembles.", alt: "An input image and three layers of smaller filtered images in 3D, ending in 128 outputs." },
  diffusion: { h: "Adding noise, step by step", p: "256 points drawn from one project's data are blurred with noise. Bayes' rule then guesses which project they came from.", alt: "The same 256 points in 3D at eight noise levels, from the data on the left to pure noise on the right." },
  regression: { h: "One heavy observation", p: "A plane is fitted through one project's results by least squares. Add an artificial point, give it weight, and watch the fit bend.", alt: "Data points in 3D with a fitted plane. Vertical threads are residuals." },
};

export function Lab() {
  const { language, t } = useLanguage();
  const [passage, setPassage] = useState(false), [reading, setReading] = useState<Reading | null>(null);
  const [s, setS] = useState<State>(initial), [rt, setRt] = useState<Runtime | null>(null), [failed, setFailed] = useState(false), [said, say] = useState("");
  const now = useRef(s), timer = useRef(0);
  now.current = s;
  useEffect(() => {
    const load = () => { clearTimeout(timer.current); scene.focus = 0; setS(read(location.search)); };
    load(); addEventListener("popstate", load);
    import("../model/runtime.ts").then(setRt, () => setFailed(true));
    return () => { removeEventListener("popstate", load); clearTimeout(timer.current); };
  }, []);
  useEffect(() => {
    const label = views.find(v => v.id === s.view)!.label;
    const heading = s.view === "transformer" ? t("Lab: push a transformer’s attention", "Labo · modifier l’attention d’un transformer")
      : t(`Lab: ${label.toLowerCase()}`, `Labo · ${frenchViews[s.view].toLowerCase()}`);
    document.title = `${heading} | Souhail Elfahi`;
  }, [s.view, t]);
  const change = useCallback<Change>((patch, how = "push") => {
    const next = { ...now.current, ...patch }, url = () => location.pathname + write(now.current) + location.hash;
    now.current = next; setS(next); clearTimeout(timer.current);
    if (how === "push") { if (write(next) !== location.search) history.pushState(null, "", url()); } else if (how === "replace") timer.current = window.setTimeout(() => history.replaceState(null, "", url()), 250);
  }, []);
  const open = (e: MouseEvent, view: View) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return; e.preventDefault(); scene.focus = 0; say(""); if (view !== now.current.view) change(initial(view)); };
  const train = s.view === "train";
  const description = train && passage ? { h: t("Teach a transformer from nothing", "Entraîner un transformer de zéro"), p: t("Give it a few sentences and watch it learn them by heart on your device.", "Donnez-lui quelques phrases et regardez-le les apprendre par cœur sur votre appareil."), alt: t("Your transformer reading a window of your text.", "Votre transformer lit un extrait de votre texte.") } : language === "fr" ? frenchLab[s.view] : text[s.view];
  const V = { transformer: Transformer, train: null, convolution: Convolution, diffusion: Diffusion, regression: Regression }[s.view];
  return <div className="lab" data-view={s.view} data-rule={train && !passage || undefined}>
    <header><div className="lab-title"><div><h1>{description.h}</h1><p>{description.p}</p></div>
      {train && <div role="group" aria-label={t("Training experiment", "Expérience d’entraînement")} className="experiments live">
        <button aria-pressed={!passage} onClick={() => setPassage(false)}>{t("Learn a rule", "Apprendre une règle")}</button>
        <button aria-pressed={passage} onClick={() => setPassage(true)}>{t("Memorize text", "Mémoriser un texte")}</button>
      </div>}</div>
      <nav aria-label={t("Lab views", "Vues du labo")} className="views live">{views.map(v => <a key={v.id} href={`/lab/${write(initial(v.id))}`} aria-current={v.id === s.view ? "true" : undefined} onClick={e => open(e, v.id)}>{t(v.label, frenchViews[v.id])}</a>)}</nav>
      {train && <label className="small-views live">{t("Lab view ", "Vue du labo ")}<select value={s.view} onChange={e => change(initial(e.target.value as View))}>{views.map(v => <option key={v.id} value={v.id}>{t(v.label, frenchViews[v.id])}</option>)}</select></label>}</header>
    <div className="bench">
      <Stage mode="lab" lab={s} still={train ? "transformer" : s.view} alt={description.alt} reading={train && !passage ? reading : undefined} />
      <div className="controls live">{V ? <V key={s.view} s={s} change={change} rt={rt} failed={failed} say={say} /> : <>
        <Rule active={!passage} read={setReading} say={say} />
        <Passage active={passage} say={say} />
      </>}</div>
      <noscript><StaticExample /></noscript>
    </div>
    <p className="sr" role="status">{said}</p>
    {train && !passage ? <div className="explain">
      <Part h={t("How does it learn?", "Comment apprend-il ?")}><p>{t("Each training example starts with four letters, a divider (|) and the answer. The model guesses each next symbol. A small adjustment to its weights rewards better guesses. When you test it, it gets just the four letters and the divider. Each new guess becomes part of the next question.", "Chaque exemple commence par quatre lettres, un séparateur (|) et la réponse. Le modèle prédit le symbole suivant, puis ses poids sont légèrement ajustés pour améliorer ses prédictions. Lors du test, il ne reçoit que les quatre lettres et le séparateur. Chaque prédiction sert ensuite à produire la suivante.")}</p></Part>
      <Part h={t("What does attention do?", "À quoi sert l’attention ?")}><p>{t("Attention lets each position read earlier symbols and itself. The bottom spokes show the input, the next three levels show the layers. Threads show how much weight each head gives a position when making the selected guess. Cyan marks the highest average across active heads. Attention weights alone don’t prove what caused a guess. Switching heads off lets you test their effect directly.", "L’attention permet à chaque position de lire les symboles précédents ainsi que le sien. Les branches du bas représentent l’entrée et les trois niveaux suivants, les couches. Les fils indiquent le poids attribué à une position par chaque tête d’attention pour la prédiction choisie. Le cyan marque la moyenne la plus élevée parmi les têtes actives. Pour tester directement l’effet d’une tête, désactivez-la.")}</p></Part>
      <Part h={t("What does a win mean?", "Que montre un bon score ?")}><p>{t("We group combinations that turn into one another under the rule and reserve entire groups for testing. All four guesses must match. A high score shows generalization to new combinations of familiar letters at this length. It tells us nothing about longer strings or natural language. This browser model is separate from my Elfy project.", "Nous regroupons les combinaisons qui se transforment les unes en les autres selon la règle, puis réservons des groupes entiers pour le test. Les quatre prédictions doivent être correctes. Un score élevé montre que le modèle généralise à de nouvelles combinaisons de lettres connues, pour cette longueur. Le test se limite à cette longueur et ne porte pas sur le langage naturel. Ce modèle est distinct d’Elfy.")}</p></Part>
    </div> : <Notes view={s.view} rt={rt} s={s} />}
    <nav className="after" aria-label={t("Continue", "Poursuivre")}><a href="/projects/live-model/">{t("Read the case study", "Lire l’étude de cas")}</a><a href={`${contact.github}/souhail-elfahi.github.io/tree/main/src/model`}>{t("View the code", "Voir le code")}</a><a href="/projects/">{t("Explore more projects", "Découvrir d’autres projets")}</a></nav>
  </div>;
}

/* ---- Pieces shared by the views ---- */
function Slider({ k, label, value, change, say, show, ends }: { k: "strength" | "row" | "col" | "light" | "noise" | "x" | "y" | "weight"; label: string; value: number; change: (v: number) => void; say?: () => void; show: string; ends?: [string, string] }) {
  const id = useId(), [lo, hi, step] = range(k);
  return <div className="slider"><label htmlFor={id}>{label} <output>{show}</output></label><input id={id} name={k} type="range" min={lo} max={hi} step={step} value={value} aria-valuetext={show} onChange={e => change(+e.target.value)} onPointerUp={say} onKeyUp={say} />
    {ends && <p className="ends"><span>{ends[0]}</span><span>{ends[1]}</span></p>}</div>;
}
function InputChoice({ s, change }: Pick<Props, "s" | "change">) {
  const { t } = useLanguage();
  const id = useId(), no = refused[s.view] ?? {};
  return <div className="choice"><label htmlFor={id}>{t("Input data", "Données d’entrée")}</label><select id={id} value={s.input} aria-describedby={`${id}n`} onChange={e => change({ input: e.target.value as Input })}>
    {[...allowed[s.view], ...Object.keys(no) as Input[]].map(i => <option key={i} value={i} disabled={i in no}>{t(inputs[i].label, frenchInputs[i])} ({inputs[i].project}){i in no ? t(", not available", ", indisponible") : ""}</option>)}</select>
    {Object.keys(no).length > 0 && <p className="fine" id={`${id}n`}>{Object.entries(no).map(([i, w]) => t(`${inputs[i as Input].label}: ${w![0].toLowerCase()}${w!.slice(1)}`, `${frenchInputs[i as Input]} : ${frenchRefused[i as Input]}`)).join(" ")}</p>}</div>;
}
/** The winner is always first. Small screens show three and keep the rest one tap away. */
export function Scores({ list, note }: { list: Score[]; note: string }) {
  const { language, t } = useLanguage();
  const small = useMedia("(max-width: 899px)"), [all, setAll] = useState(false), shown = small && !all ? list.slice(0, 3) : list;
  return <div className="tally"><ol>{shown.map((x, i) => <li key={x.id} className={i ? "" : "win"}><span>{x.label}</span><i><i style={{ width: `${x.value * 100}%` }} /></i><b>{pct(x.value, language)}</b></li>)}</ol>
    {small && list.length > 3 && <button type="button" className="link" aria-expanded={all} onClick={() => setAll(a => !a)}>{all ? t("Show the top three", "Afficher les trois premiers") : t(`Show all ${list.length}`, `Tout afficher (${list.length})`)}</button>}<p className="fine">{note}</p></div>;
}
const Wait = ({ failed }: { failed: boolean }) => { const { t } = useLanguage(); return <p className="wait">{failed ? t("The model couldn't load. Check your connection and reload the page.", "Le modèle n’a pas pu se charger. Vérifiez votre connexion et actualisez la page.") : t("Loading the model…", "Chargement du modèle…")}</p>; };
const Acts = ({ children, reset, random }: { children?: ReactNode; reset(): void; random(): void }) => { const { t } = useLanguage(); return <p className="acts">{children}<button type="button" className="btn" onClick={reset}>{t("Reset", "Réinitialiser")}</button><button type="button" className="btn" onClick={random}>{t("Random example", "Exemple aléatoire")}</button></p>; };
const some = (n: number) => Math.floor(Math.random() * n), other = <T,>(list: T[], not: T) => { const l = list.filter(x => x !== not); return l[some(l.length)] ?? not; };

/* ---- 1. Transformer: the attention experiment ---- */
const base = figures.attention.strengths[0].top;
function Transformer({ s, change, rt, failed, say }: Props) {
  const { language, t } = useLanguage();
  const small = useMedia("(max-width: 899px)"), calm = useMedia("(prefers-reduced-motion: reduce)"), [all, setAll] = useState(false), [playing, setPlaying] = useState(false), frame = useRef(0);
  const c = useMemo(() => rt && compare(rt.net, encode(rt.net, CONTEXT), s.strength, s.token), [rt, s.strength, s.token]);
  const word = CONTEXT[s.token], was = c?.before[0] ?? base[0], is = c?.after[0] ?? (s.strength ? null : base[0]);
  const rows = c?.rows ?? (s.strength ? [] : base.map(b => ({ word: b.label, before: b.value, after: b.value })));
  const shown = small && !all ? rows.filter((r, i) => i < 3 || r.word === was.id) : rows;
  const speak = (st: State) => { if (!rt) return; const q = compare(rt.net, encode(rt.net, CONTEXT), st.strength, st.token); say(st.strength ? t(`Strength ${st.strength.toFixed(2)} toward “${CONTEXT[st.token]}”. Most likely next word: “${q.after[0].label}”, ${pct(q.after[0].value)}. Without the push: “${q.before[0].label}”, ${pct(q.before[0].value)}.`, `Biais d’intensité ${st.strength.toFixed(2)} vers « ${CONTEXT[st.token]} ». Prochain mot le plus probable : « ${q.after[0].label} », ${pct(q.after[0].value)}. Sans biais : « ${q.before[0].label} », ${pct(q.before[0].value)}.`) : t(`No push. Most likely next word: “${q.before[0].label}”, ${pct(q.before[0].value)}.`, `Sans biais. Prochain mot le plus probable : « ${q.before[0].label} », ${pct(q.before[0].value)}.`)); };
  const stop = useCallback(() => { if (!frame.current) return; cancelAnimationFrame(frame.current); frame.current = 0; scene.focus = 0; scene.wake(1600); setPlaying(false); }, []);
  useEffect(() => { addEventListener("popstate", stop); return () => { removeEventListener("popstate", stop); stop(); }; }, [stop]);
  /** Overview, close to the word while the strength rises, then back to where the result can be read. */
  const show = () => {
    stop();
    if (calm) { change({ strength: MAX_STRENGTH }); speak({ ...s, strength: MAX_STRENGTH }); return; }
    setPlaying(true); change({ strength: 0 }, "none"); scene.focus = 1;
    let t0 = 0;
    const step = (now: number) => {
      t0 ||= now;
      const t = (now - t0) / 1000, k = Math.min(1, Math.max(0, (t - .9) / 2.3)), v = Math.round(k * k * (3 - 2 * k) * MAX_STRENGTH * 20) / 20;
      if (t > 3.5) { frame.current = 0; scene.focus = 0; scene.wake(2400); setPlaying(false); change({ strength: MAX_STRENGTH }); speak({ ...s, strength: MAX_STRENGTH }); return; }
      change({ strength: v }, "none"); frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  };
  /** From rest, choosing a word pushes it fully: at strength 0 nothing would move. A strength set by hand is kept. */
  const pick = (token: number) => { stop(); const strength = playing || !s.strength ? MAX_STRENGTH : s.strength; change({ token, strength }); speak({ ...s, token, strength }); };
  const flips = useMemo(() => !!rt && top(rt.net, run(rt.net, encode(rt.net, CONTEXT), MAX_STRENGTH, s.token).probs, 1)[0].id !== was.id, [rt, s.token, was.id]);
  const note = !s.strength ? t("At strength 0 there is no push, so both sides match. Choose a word to push toward it.", "À l’intensité 0, les deux résultats coïncident. Sélectionnez un mot pour y orienter l’attention.")
    : !is ? "" : is.id !== was.id ? t(`The push changed the prediction from “${was.label}” to “${is.label}”.`, `Le biais fait passer la prédiction de « ${was.label} » à « ${is.label} ».`)
    : flips ? t(`Still “${was.label}”. A stronger push toward “${word}” changes it.`, `Le modèle prédit toujours « ${was.label} ». Un biais plus fort vers « ${word} » le fait changer d’avis.`) : t(`Still “${was.label}”. Pushing toward “${word}” doesn't change the prediction. Try “${CONTEXT[SELECTED]}”.`, `Le modèle prédit toujours « ${was.label} ». Le biais vers « ${word} » ne change rien. Essayez « ${CONTEXT[SELECTED]} ».`);
  return <>
    <div className="tokens" role="group" aria-label={t("Input words. Choose the one to push attention toward.", "Mots de l’entrée. Choisissez celui vers lequel orienter l’attention.")}>{CONTEXT.map((w, i) => <button type="button" key={i} aria-pressed={i === s.token} aria-label={t(`${w === "." ? "full stop" : w}, word ${i + 1} of 16`, `${w === "." ? "point" : w}, mot ${i + 1} sur 16`)} onClick={() => pick(i)}><span lang="en">{w}</span></button>)}<span className="blank" aria-hidden="true">?</span></div>
    <div className="answer"><p><span>{t("Next word, no push", "Prochain mot, sans biais")}</span><b lang="en">{was.label}</b><i>{pct(was.value, language)}</i></p><p className={is && is.id !== was.id ? "changed" : ""}><span>{t(`Next word, pushed toward “${word}”`, `Prochain mot, avec un biais vers « ${word} »`)}</span>{is ? <><b lang="en">{is.label}</b><i>{pct(is.value, language)}</i></> : <Wait failed={failed} />}</p></div>
    <p className="outcome">{note}</p>
    <Slider k="strength" label={t("Strength of the push", "Intensité du biais")} value={s.strength} show={s.strength.toFixed(2)} ends={[t("0, untouched", "0, sans biais"), "3"]} change={v => { stop(); change({ strength: v }, "replace"); }} say={() => speak(s)} />
    <Acts reset={() => { stop(); change(initial("transformer")); speak(initial("transformer")); }} random={() => { stop(); const n = { ...s, token: other(CONTEXT.map((_, i) => i), s.token), strength: 1.5 + some(7) * .25 }; change(n); speak(n); }}>
      <button type="button" className="btn solid" onClick={playing ? stop : show} disabled={!rt}>{playing ? t("Stop", "Arrêter") : t("Show the intervention", "Montrer l’effet du biais")}</button></Acts>
    {rows.length > 0 && <Pairs rows={shown} before={t("no push", "sans biais")} after={t(`strength ${s.strength.toFixed(2)}`, `intensité ${s.strength.toFixed(2)}`)} label={t("Most likely next words, before and after", "Prochains mots les plus probables avec et sans biais")} />}
    {small && (all || rows.length > shown.length) ? <button type="button" className="link" aria-expanded={all} onClick={() => setAll(a => !a)}>{all ? t("Show fewer words", "Afficher moins de mots") : t(`Show all ${rows.length} words`, `Afficher les ${rows.length} mots`)}</button> : null}
  </>;
}

/* ---- 2. Convolution ---- */
function Convolution({ s, change, rt, failed }: Props) {
  const { t } = useLanguage();
  const list = useMemo(() => { if (!rt) return null; const f = features(lightUp(rt.image[s.input], { row: s.row, col: s.col, amount: s.light })), p = similarityTo(rt.references, f.out); return ranked(rt.dense.map((id, i) => ({ id, label: t(inputs[id].label, frenchInputs[id]), value: p[i] }))); }, [rt, s, t]);
  const pad = useRef<HTMLCanvasElement>(null);
  useEffect(() => { // the input as the filters receive it
    if (!rt) return;
    const g = pad.current!.getContext("2d")!, d = g.createImageData(32, 32), lit = lightUp(rt.image[s.input], { row: s.row, col: s.col, amount: s.light }), src = rt.image[s.input];
    for (let i = 0; i < 1024; i++) { const v = Math.min(1, src[i]), e = Math.min(1, (lit[i] - src[i]) * 1.2); d.data.set([22 + v * 219 * (1 - e * .55), 21 + v * 216 * (1 - e * .1) + e * 40, 19 + v * 207 + e * 70, 255], i * 4); }
    g.putImageData(d, 0, 0);
  }, [rt, s]);
  const aim = (e: PointerEvent<HTMLCanvasElement>) => { if (e.type === "pointermove" && !e.buttons) return; const b = e.currentTarget.getBoundingClientRect(), at = (v: number) => Math.min(31, Math.max(0, Math.floor(v * 32))); if (e.type === "pointerdown") e.currentTarget.setPointerCapture(e.pointerId); change({ col: at((e.clientX - b.x) / b.width), row: at((e.clientY - b.y) / b.height), light: s.light || 1 }, "replace"); };
  return <>
    <InputChoice s={s} change={change} />
    <div className="aim"><canvas ref={pad} width="32" height="32" onPointerDown={aim} onPointerMove={aim} role="img" aria-label={t(`Input image: ${inputs[s.input].label}. Light at row ${s.row + 1}, column ${s.col + 1}.`, `Image d’entrée : ${frenchInputs[s.input]}. Éclairage à la ligne ${s.row + 1}, colonne ${s.col + 1}.`)} />
      <div><p className="fine">{t("Press or drag on the image to move the light, or use the sliders.", "Cliquez sur l’image ou faites-y glisser le pointeur pour déplacer la lumière. Vous pouvez aussi utiliser les curseurs.")}</p>
        <Slider k="light" label={t("Light", "Lumière")} value={s.light} show={s.light ? s.light.toFixed(2) : t("off", "éteinte")} change={v => change({ light: v }, "replace")} />
        <Slider k="row" label={t("Row", "Ligne")} value={s.row} show={t(`${s.row + 1} of 32`, `${s.row + 1} sur 32`)} change={v => change({ row: v }, "replace")} /><Slider k="col" label={t("Column", "Colonne")} value={s.col} show={t(`${s.col + 1} of 32`, `${s.col + 1} sur 32`)} change={v => change({ col: v }, "replace")} /></div></div>
    <h2>{t("Similarity to each project's image", "Similarité avec l’image de chaque projet")}</h2>{list ? <Scores list={list} note={t("Shares add up to 100%. They compare the filters' 128 outputs with each project's own, relative to the distance between the two closest projects. They are not probabilities of being right.", "Les parts totalisent 100 %. Elles comparent les 128 sorties des filtres à celles de chaque projet, en prenant pour référence la distance entre les deux projets les plus proches. Il s’agit de scores de similarité.")} /> : <Wait failed={failed} />}
    <Acts reset={() => change(initial("convolution"))} random={() => change({ input: other(allowed.convolution, s.input), row: 4 + some(24), col: 4 + some(24), light: .5 + some(5) * .25 })} />
  </>;
}

/* ---- 3. Diffusion ---- */
function Diffusion({ s, change, rt, failed }: Props) {
  const { language, t } = useLanguage();
  const x0 = useMemo(() => rt && start(rt.weights[s.input]), [rt, s.input]);
  const list = useMemo(() => { if (!rt || !x0) return null; const p = posterior(noised(x0, s.noise), s.noise, rt.densities); return ranked(rt.names.map((id, i) => ({ id, label: t(inputs[id].label, frenchInputs[id]), value: p[i] }))); }, [rt, x0, s.noise, t]);
  const left = pct(Math.max(0, kept(s.noise)), language);
  return <>
    <InputChoice s={s} change={change} />
    <Slider k="noise" label={t("Noise level, t", "Niveau de bruit, t")} value={s.noise} show={s.noise.toFixed(2)} ends={[t("0, the data", "0, données d’origine"), t("1, pure noise", "1, bruit pur")]} change={v => change({ noise: v }, "replace")} />
    <p className="fact">{t("Signal left in the points: ", "Part de la variance des points due au signal : ")}<b>{left}</b>{t(" of their variance.", ".")}</p>
    <h2>{t("Which project did the points come from?", "De quel projet proviennent les points ?")}</h2>{list ? <Scores list={list} note={t(`Posterior probability from ${SEEN} of the ${POINTS} points, if all four projects were equally likely at first and each point was drawn independently.`, `Probabilité a posteriori calculée à partir de ${SEEN} points sur ${POINTS}, en supposant les quatre projets équiprobables au départ et les tirages indépendants.`)} /> : <Wait failed={failed} />}
    <Acts reset={() => change(initial("diffusion"))} random={() => change({ input: other(allowed.diffusion, s.input), noise: +(.1 + some(8) * .1).toFixed(2) })} />
  </>;
}

/* ---- 4. Regression ---- */
function Regression({ s, change, rt, failed }: Props) {
  const { t, language } = useLanguage();
  const num = (v: number) => { const a = Math.abs(v); return v.toLocaleString(language, { maximumFractionDigits: a < .1 ? 4 : a < 10 ? 3 : 1 }); };
  const r = useMemo(() => {
    if (!rt) return null;
    const f = rt.fields[s.input], c = rt.cells[s.input], heavy = { x1: s.x / 50 - 1, x2: 0, y: f.min + s.y / 100 * (f.max - f.min), weight: s.weight }, at = (q: { at: number[] }, t: number) => Math.min(...q.at) + (Math.max(...q.at) - Math.min(...q.at)) * t;
    return { f, heavy, a: fit(c), b: fit(c, heavy), x: (t: number) => at(f.x, t), y: (t: number) => at(f.y, t) };
  }, [rt, s]);
  if (!r) return <><InputChoice s={s} change={change} /><Wait failed={failed} /></>;
  const { a, b } = r;
  const f = language === "fr" && (s.input === "pricing" || s.input === "model") ? frenchFields[s.input] : r.f;
  const invalid = !a.ok ? a : !b.ok ? b : null;
  const bad = invalid ? t(invalid.why, invalid.n < 4 ? `Il n’y a que ${invalid.n} cellules valides. L’ajustement du plan nécessite au moins 4 points.` : "Les cellules valides sont alignées. Le plan ne peut pas être déterminé.") : "";
  return <>
    <InputChoice s={s} change={change} />
    <h2>{t("The artificial point", "Le point artificiel")}</h2>
    <Slider k="weight" label={t("Weight", "Poids")} value={s.weight} show={s.weight ? t(`counts as ${s.weight} cells`, `équivaut à ${s.weight} cellules`) : t("0, ignored", "0, point ignoré")} change={v => change({ weight: v }, "replace")} />
    <Slider k="x" label={`Position, ${f.x.name}`} value={s.x} show={`${num(r.x(s.x / 100))} ${f.x.unit}`} change={v => change({ x: v }, "replace")} />
    <Slider k="y" label={t(`Value, ${f.value.name}`, `Valeur, ${f.value.name}`)} value={s.y} show={num(r.heavy.y)} change={v => change({ y: v }, "replace")} />
    {bad || !a.ok || !b.ok ? <p className="wait">{bad}</p> : <>
      <table className="fit"><caption>{t("What the plane predicts for ", "Prédiction du plan pour ")}{f.value.name}{t(", in ", ", en ")}{f.value.unit}{t(", with ", ", avec ")}{f.y.name}{t(" at ", " à ")}{num(r.y(.5))}</caption><thead><tr><th scope="col">{f.x.name}</th><th scope="col">{t("Data only", "Données seules")}</th><th scope="col">{t("With the point", "Avec le point")}</th></tr></thead>
        <tbody>{([["low", -1], ["middle", 0], ["high", 1]] as const).map(([w, x]) => <tr key={w}><th scope="row">{w === "low" ? t("low", "bas") : w === "middle" ? t("middle", "médian") : t("high", "haut")}, {num(r.x((x + 1) / 2))}</th><td>{num(a.at(x, 0))}</td><td>{num(b.at(x, 0))}</td></tr>)}
          <tr className="sum"><th scope="row">{t("R² on the data", "R² sur les données")}</th><td>{a.r2.toLocaleString(language, { minimumFractionDigits: 3, maximumFractionDigits: 3 })}</td><td>{b.r2.toLocaleString(language, { minimumFractionDigits: 3, maximumFractionDigits: 3 })}</td></tr></tbody></table>
      <p className="fine">{t("Fitted on ", "Ajustement sur ")}{a.n}{t(" valid cells", " cellules valides")}{a.excluded ? t(`. ${a.excluded} excluded cells are never used`, `. ${a.excluded} cellules écartées du calcul`) : ""}{t(". R² is 1 minus the squared errors on those cells divided by their spread around the mean. Below zero, the plane does worse than the mean.", ". Le R² vaut 1 moins le rapport entre la somme des erreurs au carré et la dispersion des données autour de leur moyenne. S’il est négatif, la moyenne prédit mieux que le plan.")}</p></>}
    <Acts reset={() => change(initial("regression"))} random={() => change({ input: other(allowed.regression, s.input), x: some(5) * 25, y: some(5) * 25, weight: 20 + some(8) * 20 })} />
  </>;
}

/* ---- What each view shows, and what it can't ---- */
function Notes({ view, rt, s }: { view: View; rt: Runtime | null; s: State }) {
  const { language, t } = useLanguage();
  const f = rt?.fields[s.input];
  if (view === "transformer") return <div className="explain">
    <Part h={t("How to use it", "Mode d’emploi")}><p>{t("Choose a word, then drag the slider or press “Show the intervention”. With a keyboard, use Tab to reach a control, Enter to choose a word and the arrow keys on the slider. The sentence stays fixed, so any change comes from the push.", "Choisissez un mot, puis déplacez le curseur ou cliquez sur « Montrer l’effet du biais ». Au clavier, Tab permet d’atteindre une commande, Entrée de choisir un mot et les flèches de régler le curseur. La phrase reste fixe, ce qui permet d’isoler l’effet du biais.")}</p></Part>
    <Part h={t("What the push does", "Effet du biais")}><p>{t("It adds a bias to the attention scores before the softmax, in every head and layer. The chosen word gets the full strength and its neighbours get less:", "On ajoute un biais aux scores d’attention avant le softmax, dans chaque tête et chaque couche. Le biais est maximal pour le mot choisi et décroît pour ses voisins.")}</p>
      <pre tabIndex={0} role="region" aria-label={t("Formula", "Formule")}><code>{"bias[j] = strength * exp(-((j - selected) ** 2) / 3)"}</code></pre><BiasPlot s={s} /></Part>
    <Part h={t("What you see", "Ce que vous voyez")}><ul><li>{t("Bottom level: the input embeddings. The three above it: the outputs of the three transformer blocks.", "Le niveau inférieur représente les embeddings d’entrée. Les trois niveaux supérieurs montrent les sorties des blocs du transformer.")}</li><li>{t("Each spoke is a word, and each block one of its 32 activations. Height is size, ivory is positive, gray is negative. Cyan marks the words you push.", "Chaque branche correspond à un mot et chaque bloc à l’une de ses 32 activations. La hauteur indique l’amplitude, l’ivoire les valeurs positives et le gris les valeurs négatives. Le cyan marque les mots touchés par le biais.")}</li><li>{t("Threads are attention weights from the model's 4 heads. The bright path follows the strongest link back from the prediction.", "Les fils représentent les poids des 4 têtes d’attention. Le chemin lumineux remonte depuis la prédiction en suivant le lien le plus fort.")}</li><li>{t("The ground is the training loss around the trained weights, on a log scale. Light and camera are decoration.", "Le sol représente, sur une échelle logarithmique, la perte d’entraînement au voisinage des poids appris. L’éclairage et la caméra servent à la mise en scène.")}</li></ul></Part>
    <Part h={t("What it can't tell you", "Limites")}><ul><li>{t("The model has memorised its 604 training words and was never tested on held-out text. Its confidence says nothing about language in general.", "Le modèle a mémorisé les 604 mots de son corpus d’entraînement en anglais. Il n’a été évalué sur aucun texte inédit.")}</li><li>{t("A strong push takes it outside what it was trained on.", "Un biais fort place le modèle dans des situations absentes de son entraînement.")}</li><li>{t("A bright path shows where the model looked. It doesn't prove what caused the prediction.", "Le chemin lumineux montre où le modèle regarde. À lui seul, il n’explique pas la prédiction.")}</li></ul></Part></div>;
  if (view === "train") return <div className="explain">
    <Part h={t("What happens", "Comment ça marche")}><p>{t("Your text is split into words and punctuation marks. The model reads it in a loop, using windows of 16 tokens that wrap from the end to the beginning. It learns to guess the next token. To recite, it starts with your first token and feeds back its guesses. The score tests each next token on that same passage, using its real context.", "Le texte est découpé en mots et signes de ponctuation, ou jetons. Le modèle apprend à prédire le jeton suivant dans des fenêtres de 16 jetons, en revenant au début quand il atteint la fin. Pour réciter, il part de votre premier jeton, puis utilise ses propres prédictions. Le score mesure ses prédictions sur ce même passage, chaque fois dans le contexte d’origine.")}</p></Part>
    <Part h={t("What you see", "Ce que vous voyez")}><ul><li>{t("The 3D view is your model reading the first 16 words of your text. The bottom level is its input, the three above are its layers. Taller blocks mean stronger activity, on a fixed scale: watch it rise from nearly flat as it learns.", "La vue 3D montre le modèle lisant les 16 premiers mots de votre texte. Le bas représente l’entrée et les trois niveaux supérieurs, les couches. Sur cette échelle fixe, les blocs s’élèvent à mesure que l’activité augmente.")}</li><li>{t("The threads are its attention: which earlier words it looks at. Switched-off heads lose their threads.", "Les fils montrent à quels mots précédents le modèle prête attention. Ceux des têtes désactivées disparaissent.")}</li></ul></Part>
    <Part h={t("What it can't tell you", "Limites")}><ul><li>{t("It learns only your text, by heart. It can't answer questions, and it knows no word you didn't give it.", "Le modèle mémorise uniquement le texte fourni. Il ne peut pas répondre à des questions et son vocabulaire se limite aux mots du passage.")}</li><li>{t("It is not Elfy. Elfy is a separate, far larger model that is still in training.", "Elfy est un modèle distinct, de taille bien supérieure, dont une nouvelle version est en cours d’entraînement.")}</li></ul></Part></div>;
  if (view === "convolution") return <div className="explain">
    <Part h={t("What you see", "Ce que vous voyez")}><p>{t("Each layer halves the image and applies fixed 3 × 3 filters: horizontal and vertical edges first, then a blur and a contrast filter twice. The last strip is the 128 outputs. Cyan follows the light through the layers.", "Chaque couche divise par deux les dimensions de l’image et applique des filtres fixes de 3 × 3. D’abord les contours horizontaux et verticaux, puis deux passes de flou et de contraste. La dernière bande montre les 128 sorties. Le cyan suit la lumière dans les couches.")}</p></Part>
    <Part h={t("Limits", "Limites")}><ul><li>{t("Nothing here is trained. The filters are written by hand, so this is not a classifier and has no accuracy to report.", "Les filtres sont définis à la main. Cette démonstration ne comporte ni entraînement ni mesure de performance d’un classifieur.")}</li><li>{t("With the light off, each image matches itself, by construction.", "Lorsque la lumière est éteinte, chaque image correspond à elle-même par construction.")}</li><li>{f?.derived.startsWith("Inter") ? t("This input is interpolated between 24 simulated points, so its 1,024 pixels are not independent observations.", "L’image est interpolée à partir de 24 points simulés. Ses 1 024 pixels ne sont donc pas des observations indépendantes.") : t("The images are data tables drawn as pixels, not photographs.", "Les pixels représentent les valeurs de tableaux de données.")}</li></ul></Part></div>;
  if (view === "diffusion") return <div className="explain">
    <Part h={t("What you see", "Ce que vous voyez")}><p>{t("Each slice holds the same 256 points at a different noise level. Points start where the data has high values. Noise follows a cosine schedule, and the bright slices are near the level you chose.", "Chaque tranche représente les mêmes 256 points à un niveau de bruit différent. Les points partent des zones de valeurs élevées. Le bruit suit une progression cosinus. Les tranches lumineuses sont proches du niveau choisi.")}</p></Part>
    <Part h={t("Limits", "Limites")}><ul><li>{t("This is only the forward half of diffusion. No network is trained, and nothing is generated.", "Cette démonstration couvre la phase d’ajout de bruit de la diffusion. Elle ne comporte ni entraînement de réseau ni génération.")}</li><li>{t("The guess knows the four candidate datasets and the exact noise level. A real problem gives you neither.", "L’estimation connaît les quatre jeux de données candidats et le niveau exact de bruit. En pratique, ces informations manquent.")}</li><li>{t("Points are samples from a data table, so they show its shape, not individual records.", "Les points sont tirés d’un tableau de données et en représentent la forme globale.")}{s.input === "pricing" && t(" Cells the insurance study excludes are never sampled.", "Les cellules exclues de l’étude d’assurance ne sont jamais tirées.")}</li></ul></Part></div>;
  return <div className="explain">
    <Part h={t("What you see", "Ce que vous voyez")}><p>{t("Each block is one cell of the project's results. The tiles are the fitted plane, the threads are residuals, and the cyan block is the artificial point. Flat marks on the ground are cells the study excluded.", "Chaque bloc représente une cellule des résultats du projet. Les tuiles dessinent le plan ajusté, les fils représentent les résidus et le bloc cyan est le point artificiel. Au sol, les marques plates indiquent les cellules exclues.")}</p>{f && <p>{language === "fr" && (s.input === "pricing" || s.input === "model") ? frenchFields[s.input].note : f.note}</p>}</Part>
    <Part h={t("Limits", "Limites")}><ul><li>{t("The artificial point is invented. It shows how one heavy observation can bend a fit, and it isn't part of any project's results.", "Le point artificiel a été ajouté pour montrer comment une observation fortement pondérée peut infléchir l’ajustement. Il ne fait partie des résultats d’aucun projet.")}</li><li>{t("Each cell counts once, however many observations it summarises.", "Chaque cellule a le même poids, quel que soit le nombre d’observations qu’elle résume.")}</li><li>{t("A plane is a simple description. A low R² means the surface isn't flat, not that the data is wrong.", "Le plan fournit une approximation simple. Un R² faible indique que les données s’écartent d’une surface plane.")}</li></ul></Part></div>;
}
const BiasPlot = ({ s }: { s: State }) => {
  const { t } = useLanguage(); const b = [...biasFor(s.strength, s.token)]; return <figure><Plot dots={false} xs={b.map((_, i) => i + 1)} lines={[{ name: t(`bias at strength ${s.strength.toFixed(2)}`, `biais d’intensité ${s.strength.toFixed(2)}`), v: b }]} max={3} yTicks={[0, 1.5, 3]} height={120} x={t("position in the sentence", "position dans la phrase")} y={t("added to the score", "valeur ajoutée au score")} ticks={[1, 4, 8, 12, 16]} label={t(`Bias by position. The highest value, ${b[s.token].toFixed(2)}, is at word ${s.token + 1}, “${CONTEXT[s.token]}”.`, `Biais par position. La plus grande valeur, ${b[s.token].toFixed(2)}, correspond au mot ${s.token + 1}, « ${CONTEXT[s.token]} ».`)} /></figure>; };

const StaticExample = () => {
  const { language, t } = useLanguage(); const [a, , , z] = figures.attention.strengths; return <div className="controls">
  <p><b>{t("Static example.", "Aperçu statique.")}</b>{t(" The live experiment needs JavaScript. These numbers were computed from the same model when the site was built.", " L’expérience interactive nécessite JavaScript. Ces résultats ont été calculés à la compilation du site avec le même modèle.")}</p>
  <p className="sentence">{CONTEXT.map((w, i) => i === 8 ? <mark key={i}>{w} </mark> : `${w} `)}<b>?</b></p>
  <div className="answer"><p><span>{t("Next word, no push", "Prochain mot, sans biais")}</span><b lang="en">{a.top[0].label}</b><i>{pct(a.top[0].value, language)}</i></p><p className="changed"><span>{t("Next word, pushed toward “model”", "Prochain mot, avec un biais vers « model »")}</span><b lang="en">{z.top[0].label}</b><i>{pct(z.top[0].value, language)}</i></p></div>
  <Pairs rows={figures.attention.rows} before={t("no push", "sans biais")} after={t("strength 3", "intensité 3")} label={t("Most likely next words, before and after", "Prochains mots les plus probables avec et sans biais")} /></div>; };
