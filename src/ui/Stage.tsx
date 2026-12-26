// The framed model. A still image until the 3D scene is ready, and again whenever it can't run.
import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { scene, onNext, type Mode, type Next } from "../engine/scene.ts";
import type { Lab } from "../lab/state.ts";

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
const says: Record<Status, string> = {
  still: "Still image of the model.", loading: "Still image. The live model is loading.", live: "",
  slow: "Still image. This device draws the 3D view too slowly.", failed: "Still image. The 3D view isn't available in this browser.", lost: "The 3D view stopped. It restarts when the graphics driver is ready.",
};

export function Stage({ mode, lab, alt, still, children }: { mode: Mode; lab?: Lab; alt: string; still: string; children?: ReactNode }) {
  const [status, setStatus] = useState<Status>("still"), [open, setOpen] = useState(false), [paused, setPaused] = useState(false), [next, setNext] = useState<Next | null>(null);
  const box = useRef<HTMLDivElement>(null), labels = useRef<HTMLDivElement>(null), calm = useMedia("(prefers-reduced-motion: reduce)");
  useEffect(() => { scene.still = calm; if (calm) scene.px = scene.py = 0; scene.wake(400); }, [calm]);
  useEffect(() => { scene.paused = paused; scene.wake(100); }, [paused]);
  useEffect(() => { scene.mode = mode; if (lab) scene.lab = lab; scene.wake(); }, [mode, lab]);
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
    const move = (e: PointerEvent) => { if (e.pointerType !== "mouse" || scene.still || scene.paused || !scene.visible) return; scene.px = e.clientX / innerWidth * 2 - 1; scene.py = 1 - e.clientY / innerHeight * 2; scene.wake(500); };
    const off = onNext(setNext);
    addEventListener("pointermove", move, { passive: true });
    return () => { off(); removeEventListener("pointermove", move); scene.px = scene.py = 0; };
  }, [mode]);
  const live = status === "live";
  return <div className={`stage in-${mode}`} data-status={status}>
    {mode === "home" && <div className="bar"><p className="cap">A transformer running in your browser.</p><p className="spec">3 layers · 4 attention heads · 35,264 parameters</p></div>}
    <div className="view" ref={box} role="img" aria-label={alt}>
      <picture className="poster"><source media="(max-width: 899px)" srcSet={`/img/still-${still}-wide.webp`} /><img src={`/img/still-${still}-tall.webp`} alt="" width="1000" height="900" fetchPriority="high" /></picture>
      <div className="canvas">{open && <Guard onFail={() => { setStatus("failed"); setOpen(false); }}><Suspense fallback={null}><Scene onLit={() => setStatus("live")} onSlow={() => { setStatus("slow"); setOpen(false); }} onLost={() => setStatus(s => s === "slow" || s === "failed" ? s : "lost")} onBack={() => setStatus(s => s === "lost" ? "live" : s)} /></Suspense></Guard>}</div>
      <div className="labels" ref={labels} aria-hidden="true">{Array.from({ length: 18 }, (_, i) => <span key={i} />)}</div>
    </div>
    <div className="bar foot">
      <p className="read">{!live ? says[status] : mode === "home" ? next && <>{next.words.slice(-3).join(" ")} <span aria-hidden="true">→</span> <b>{next.word}</b> {(next.p * 100).toFixed(1)}%</> : calm ? "Camera moves are off, following your system setting." : ""}</p>
      {mode === "home" && <p className="acts">{live && (calm ? <span className="calm">Motion is off, following your system setting.</span> : <button type="button" className="link" onClick={() => setPaused(p => !p)}>{paused ? "Resume motion" : "Pause motion"}</button>)}<a href="/lab/">Explore the live model</a></p>}
      {children}
    </div>
  </div>;
}
