import { useLanguage } from "./language.tsx";
// Train a transformer from nothing on your own sentences. Everything runs on the visitor's device.
import { useEffect, useRef, useState } from "react";
import { scene } from "../engine/scene.ts";
import type { Order, Report } from "../model/train.types.ts";
import { H, L, MAX_WORDS, split } from "../model/train.js";

export const EXAMPLE = "I am a very small model and I know nothing yet. Give me a few sentences, press Train, and watch me learn them word by word. Soon I will say them back to you.";
const EXAMPLE_FR = "Je suis un tout petit modèle et je ne sais encore rien. Donnez-moi quelques phrases, lancez l’entraînement et regardez-moi les apprendre mot à mot. Bientôt, je pourrai vous les réciter.";
const heads = Array.from({ length: L * H }, (_, i) => `${Math.floor(i / H)}.${i % H}`);
/** Punctuation sits against the word before it. */
const gap = (word: string, i: number) => i && !/^[.,!?;:)'’%]$/.test(word) ? " " : "";

export function Passage({ say, active }: { say(t: string): void; active: boolean }) {
  const { t } = useLanguage();
  const example = t(EXAMPLE, EXAMPLE_FR);
  const [customText, setText] = useState<string>();
  const text = customText ?? example;
  const [r, setR] = useState<Report | null>(null), [full, setFull] = useState(false), [off, setOff] = useState<string[]>([]), [failed, setFailed] = useState(false);
  const [visited, setVisited] = useState(active);
  useEffect(() => { if (active) setVisited(true); }, [active]);
  const worker = useRef<Worker | null>(null), loaded = useRef(""), offNow = useRef(off), spoke = useRef(false);
  offNow.current = off;
  const send = (o: Order) => worker.current?.postMessage(o);
  const load = (t: string) => { loaded.current = t; spoke.current = false; send({ type: "load", text: t, off: offNow.current }); };
  useEffect(() => {
    if (!visited) return;
    const w = new Worker(new URL("../model/train.worker.ts", import.meta.url), { type: "module" });
    w.onmessage = ({ data }: MessageEvent<Report>) => setR(data);
    w.onerror = () => setFailed(true);
    worker.current = w; load(loaded.current || text);
    return () => { w.terminate(); worker.current = null; };
  }, [visited]);
  useEffect(() => { if (!active) send({ type: "pause" }); }, [active]);
  useEffect(() => {
    if (!active || !r) return;
    scene.yours = { version: r.version, ...r.seen };
    scene.wake(500);
    return () => { scene.yours = null; };
  }, [r, active]);
  useEffect(() => { // a new text means a new model, once typing pauses
    if (!active || !visited || text === loaded.current || split(text).length < 3) return;
    const id = setTimeout(() => load(text), 500);
    return () => clearTimeout(id);
  }, [text, active, visited]);
  useEffect(() => { if (active && r?.done && !spoke.current) { spoke.current = true; say(t(`Training finished after ${r.step} steps. The model gets ${Math.round(r.right * 100)}% of the words right.`, `Entraînement terminé après ${r.step} étapes. Le modèle prédit correctement ${Math.round(r.right * 100)} % des mots.`)); } }, [r, active]);

  const short = split(text).length < 3, long = split(text).length > MAX_WORDS, stale = text !== loaded.current;
  const start = () => {
    if (r?.running) return send({ type: "pause" });
    if (stale || r?.done) load(text);
    send({ type: "train", full });
    if (matchMedia("(max-width: 899px)").matches) document.querySelector(".bench")?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  };
  const toggle = (id: string) => { const next = off.includes(id) ? off.filter(h => h !== id) : [...off, id]; setOff(next); send({ type: "off", off: next }); };
  const max = Math.max(1, ...r?.history ?? []);
  return <div hidden={!active} className="train">
    <label htmlFor="yours">{t("Your sentences ", "Vos phrases ")}<span className="fine">{t("Anything you like. It stays on your device.", "Écrivez ce que vous voulez. Votre texte reste sur votre appareil.")}</span></label>
    <textarea id="yours" rows={4} maxLength={2000} value={text} spellCheck={false} onChange={e => setText(e.target.value)} />
    {(short || long) && <p className="fine">{short ? t("Write at least three words.", "Saisissez au moins trois mots.") : t(`Only the first ${MAX_WORDS} words are used.`, `Seuls les ${MAX_WORDS} premiers mots sont utilisés.`)}</p>}
    <p className="acts">
      <button type="button" className="btn solid" onClick={start} disabled={!r || short}>{r?.running ? "Pause" : r?.done ? t("Train again from nothing", "Reprendre l’entraînement de zéro") : r?.step && !stale ? t("Keep training", "Poursuivre l’entraînement") : t("Train", "Entraîner")}</button>
      <button type="button" className="btn" onClick={() => load(text)} disabled={!r?.step}>{t("Forget it all", "Tout oublier")}</button>
      <button type="button" className="btn" aria-pressed={full} onClick={() => { setFull(!full); send({ type: "speed", full: !full }); }}>{t("Full speed", "Pleine vitesse")}</button>
    </p>
    <p className="fine">{full ? t("Running as fast as your device allows.", "Entraînement à la vitesse maximale de votre appareil.") : t("Slowed down so you can watch. Every step shown is a real one.", "Entraînement ralenti pour suivre la progression. Chaque étape affichée a bien été calculée.")}</p>
    {failed && <p className="wait">{t("Training couldn't start in this browser.", "Impossible de démarrer l’entraînement dans ce navigateur.")}</p>}
    <dl className="meter">
      <div><dt>{t("Words it gets right", "Mots correctement prédits")}</dt><dd>{r ? `${Math.round(r.right * 100)}%` : "—"}</dd></div>
      <div><dt>{t("Training step", "Étape d’entraînement")}</dt><dd>{r?.step ?? 0}</dd></div>
      <div><dt>{t("Last training loss", "Dernière perte d’entraînement")}</dt><dd>{r?.loss == null ? "—" : r.loss.toFixed(2)}</dd></div>
    </dl>
    <h2>{t("What it writes now", "Ce que le modèle écrit")}</h2>
    <p className="wrote">{r?.said.map((s, i) => <span key={i} className={s.ok ? "ok" : undefined}>{gap(s.word, i)}{s.word}</span>)}</p>
    <p className="fine">{!r?.step ? t("It knows nothing yet, so this is noise.", "Avant l’entraînement, il ne produit que du bruit.") : t("Bright words match your text.", "Les mots en surbrillance correspondent à votre texte.")}</p>
    <svg className="curve" viewBox="0 0 100 24" preserveAspectRatio="none" role="img" aria-label={t("Error at each training step, falling as the model learns", "Erreur à chaque étape de l’entraînement, qui diminue à mesure que le modèle apprend")}>
      {r && r.history.length > 1 && <polyline points={r.history.map((v, i) => `${(i / (r.history.length - 1) * 100).toFixed(2)},${(23 - v / max * 22).toFixed(2)}`).join(" ")} />}
    </svg>
    <h2>{t("Switch off parts of its attention", "Désactiver des têtes d’attention")}</h2>
    <p className="fine">{t("Each layer has ", "Chaque couche comprend ")}{H}{t(" heads that look back at earlier words. Switching heads recalculates the words it gets right. Loss comes from its last training batch.", " têtes qui consultent les mots précédents. Modifier les têtes actives recalcule le taux de mots bien prédits. La perte est celle du dernier lot d’entraînement.")}</p>
    <div className="heads" role="group" aria-label={t("Attention heads", "Têtes d’attention")}>{Array.from({ length: L }, (_, l) => <p key={l}><span>{t("Layer ", "Couche ")}{l + 1}</span>{heads.slice(l * H, l * H + H).map((id, h) =>
      <button type="button" key={id} aria-pressed={!off.includes(id)} aria-label={t(`Layer ${l + 1}, head ${h + 1}`, `Couche ${l + 1}, tête ${h + 1}`)} onClick={() => toggle(id)}>{h + 1}</button>)}</p>)}</div>
    {off.length > 0 && <p className="fine">{r?.step && !r.done && !r.running && r.right < 1 ? t("Press Keep training and watch it relearn without them. ", "Cliquez sur « Poursuivre l’entraînement » pour le voir réapprendre sans ces têtes.") : ""}<button type="button" className="link" onClick={() => { setOff([]); send({ type: "off", off: [] }); }}>{t("Switch them all back on", "Tout réactiver")}</button></p>}
    {r && <p className="fine">{r.params.toLocaleString("en-GB")}{t(" numbers to learn, ", " paramètres à apprendre, ")}{r.words}{t(" words, ", " mots, dont ")}{r.different}{t(" different.", " différents.")}{r.step ? t(` ${r.seconds.toFixed(1)} seconds of computing on your device.`, `${r.seconds.toFixed(1)} secondes de calcul sur votre appareil.`) : ""}{t(" A model this small memorises your text. It doesn't understand it.", " Un modèle de cette taille mémorise votre texte sans en comprendre le sens.")}</p>}
  </div>;
}
