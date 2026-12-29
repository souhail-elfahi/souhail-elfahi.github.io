import { useLanguage, type Copy } from "./language.tsx";
// The framed model. A still image until the 3D scene is ready, and again whenever it can't run.
import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { scene, onNext, type Mode, type Next } from "../engine/scene.ts";
import type { Lab } from "../lab/state.ts";
import type { Reading } from "../model/rule.types.ts";
import { attention, VOCAB } from "../model/rules.js";
import { pct } from "../model/scores.ts";
import reader from "../llm/reader.json";

const Scene = lazy(() => import("../engine/Scene.tsx"));
type Status = "still" | "loading" | "live" | "slow" | "failed" | "lost";
class Guard extends Component<{ children: ReactNode; onFail(): void }, { bad: boolean }> {
  state = { bad: false };
  static getDerivedStateFromError() { return { bad: true }; }
  componentDidCatch() { this.props.onFail(); }
  render() { return this.state.bad ? null : this.props.children; }
}
const canDraw = () => { try { const c = document.createElement("canvas"), g = c.getContext("webgl2"); g?.getExtension("WEBGL_lose_context")?.loseContext(); return !!g; } catch { return false; } };
export function useMedia(query: string) {
  const [on, set] = useState(false);
  useEffect(() => { const m = matchMedia(query), f = () => set(m.matches); f(); m.addEventListener("change", f); return () => m.removeEventListener("change", f); }, [query]);
  return on;
}
const says = (t: Copy): Record<Status, string> => ({
  still: t("Still image of the model.", "Image fixe du modèle."), loading: t("Still image. The live model is loading.", "Image fixe pendant le chargement du modèle."), live: "",
  slow: t("Still image. This device draws the 3D view too slowly.", "Image fixe. L’affichage 3D est trop lent sur cet appareil."), failed: t("Still image. The 3D view isn't available in this browser.", "Image fixe. L’affichage 3D est indisponible dans ce navigateur."), lost: t("The 3D view stopped. It restarts when the graphics driver is ready.", "L’affichage 3D a été interrompu. Il reprendra quand le pilote graphique sera disponible."),
});

function Trace({ reading: { pass, index, active } }: { reading: Reading }) {
  const { language, t } = useLanguage();
  const weights = attention(pass), peak = Math.max(...weights);
  const top = Array.from(pass.probs, (p, i) => ({ p, word: VOCAB[i] })).sort((a, b) => b.p - a.p).slice(0, 3);
  return <section className="trace" aria-label={t(`How it made guess ${index + 1}`, `Comment le modèle a produit la prédiction ${index + 1}`)}>
    <div className="trace-title"><h2>{t("Guess ", "Prédiction ")}{index + 1}{t(" of 4", " sur 4")}</h2>
      <p>{t("It saw ", "Contexte lu ")}<b className="prefix">{pass.words.join(" ")}</b></p></div>
    <div className="distribution"><p>{t("Top three guesses", "Les trois prédictions les plus probables")}</p>
      <ol>{top.map(({ p, word }) => <li key={word}><b>{word}</b> {pct(p, language)}</li>)}</ol>
    </div>
    <p className="fine">{active ? t("Attention by position, averaged over active heads", "Attention par position, en moyenne sur les têtes actives") : t("All heads are off. No position receives attention.", "Toutes les têtes sont désactivées. Aucune position ne reçoit d’attention.")}</p>
    <ol className="weights" aria-label={t("Attention for each position in the prefix", "Attention pour chaque position du contexte")}>
      {weights.map((w, i) => <li key={i} data-peak={!!peak && weights.indexOf(peak) === i || undefined}>
        <span className="sr">{t("Position ", "Position ")}{i + 1}, </span><b>{pass.words[i]}</b><span className="weight"><i style={{ width: w * 100 + "%" }} /></span>
        <span>{w ? w < .01 ? "<1%" : Math.round(w * 100) + "%" : "0%"}</span>
      </li>)}
    </ol>
  </section>;
}

export function Stage({ mode, lab, alt, still, children, reading }: { mode: Mode; lab?: Lab; alt: string; still: string; children?: ReactNode; reading?: Reading | null }) {
  const { language, t } = useLanguage();
  const [status, setStatus] = useState<Status>("still"), [open, setOpen] = useState(false), [paused, setPaused] = useState(false), [next, setNext] = useState<Next | null>(null);
  const box = useRef<HTMLDivElement>(null), labels = useRef<HTMLDivElement>(null), calm = useMedia("(prefers-reduced-motion: reduce)");
  useEffect(() => { scene.still = calm; if (calm) scene.px = scene.py = 0; scene.wake(400); }, [calm]);
  useEffect(() => { scene.paused = paused; scene.wake(100); }, [paused]);
  useEffect(() => { scene.mode = mode; if (lab) scene.lab = lab; scene.wake(); }, [mode, lab]);
  useEffect(() => { scene.language = language; scene.wake(); }, [language]);
  useEffect(() => { // load once the page itself is done and the frame is on screen, then draw only while it is
    let idle = 0, asked = false, stop = false;
    scene.labels = labels.current;
    const begin = () => { idle = window.setTimeout(() => { if (stop) return; if (!canDraw()) { setStatus("failed"); return; } setStatus("loading"); setOpen(true); }, 350); };
    const io = new IntersectionObserver(([e]) => {
      scene.visible = e.isIntersecting; if (e.isIntersecting) scene.wake(300);
      if (e.isIntersecting && !asked) { asked = true; if (document.readyState === "complete") begin(); else addEventListener("load", begin, { once: true }); }
    }, { rootMargin: "60px" });
    io.observe(box.current!);
    return () => { stop = true; io.disconnect(); clearTimeout(idle); removeEventListener("load", begin); scene.labels = null; };
  }, []);
  useEffect(() => {
    if (mode !== "home") return;
    const move = (e: PointerEvent) => { if (e.pointerType !== "mouse" || scene.covered || scene.still || scene.paused || !scene.visible) return; scene.px = e.clientX / innerWidth * 2 - 1; scene.py = 1 - e.clientY / innerHeight * 2; scene.wake(500); };
    const off = onNext(setNext);
    addEventListener("pointermove", move, { passive: true });
    return () => { off(); removeEventListener("pointermove", move); scene.px = scene.py = 0; };
  }, [mode]);
  const live = status === "live";
  return <div className={`stage in-${mode}`} data-status={status} data-tracing={reading !== undefined || undefined}>
    {mode === "home" && <div className="bar top-note"><p className="spec">{t("Fact reader · ", "Lecteur de fiches · ")}{reader.params.toLocaleString(language)}{t(" parameters", " paramètres")}</p></div>}
    <div className="view" ref={box} role="img" aria-label={alt}>
      <div className="fit">
      <picture className="poster"><source media="(max-width: 899px)" srcSet={`/img/still-${still}-wide.webp`} /><img src={`/img/still-${still}-tall.webp`} alt="" width="1000" height="900" fetchPriority="high" /></picture>
      <div className="canvas">{open && <Guard onFail={() => { setStatus("failed"); setOpen(false); }}><Suspense fallback={null}><Scene onLit={() => setStatus("live")} onSlow={() => { setStatus("slow"); setOpen(false); }} onLost={() => setStatus(s => s === "slow" || s === "failed" ? s : "lost")} onBack={() => setStatus(s => s === "lost" ? "live" : s)} /></Suspense></Guard>}</div>
      <div className="labels" ref={labels} aria-hidden="true">{Array.from({ length: 18 }, (_, i) => <span key={i} />)}</div>
      </div>
    </div>
    {reading && <Trace reading={reading} />}
    <div className="bar foot">
      <p className="read">{reading !== undefined ? !live && status !== "loading" && status !== "still" ? t("Showing the live 2D view while 3D is unavailable.", "Vue 2D en direct pendant l’indisponibilité de la vue 3D.") : "" : !live ? says(t)[status] : mode === "home" ? next && <>{next.question} <span aria-hidden="true">→</span> <b>{next.topic}</b></> : calm ? t("Camera moves are off, following your system setting.", "Les déplacements de la caméra sont désactivés selon les réglages de votre appareil.") : ""}</p>
      {mode === "home" && <p className="acts">{live && (calm ? <span className="calm">{t("Motion is off, following your system setting.", "Les animations sont désactivées selon les réglages de votre appareil.")}</span> : <button type="button" className="link" onClick={() => setPaused(p => !p)}>{paused ? t("Resume motion", "Reprendre l’animation") : t("Pause motion", "Mettre l’animation en pause")}</button>)}<a href="/lab/?view=train">{t("Train one yourself", "Entraîner un transformer")}</a></p>}
      {children}
    </div>
  </div>;
}
