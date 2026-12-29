import { useLanguage } from "./language.tsx";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { gsap } from "gsap";
import "@fontsource/caveat/latin-500.css";
import { projectIn, projects } from "../content/index.ts";
import { frenchNapkins, napkins } from "./napkins.tsx";
import { tile } from "./paperShot.ts";
import type { Fold } from "./paperFold.ts";
import "./paper.css";

export const hasPaper = (slug: string) => Object.hasOwn(napkins, slug);
const entries = projects.filter(p => hasPaper(p.slug));
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export function Paper({ initial, test, close }: { initial?: string; test: boolean; close(): void }) {
  const { language, t } = useLanguage();
  const [index, select] = useState(Math.max(0, entries.findIndex(p => p.slug === initial)));
  const [face, show] = useState<"idea" | "try">(test ? "try" : "idea");
  const [reset, clear] = useState(0);
  const sheet = useRef<HTMLDivElement>(null), target = useRef(index);
  const fold = useRef<Fold>(undefined), pen = useRef<gsap.core.Timeline>(undefined), closing = useRef(false), run = useRef(0);
  const p = projectIn(entries[index], language), n = (language === "fr" ? frenchNapkins : napkins)[p.slug];

  /** The sketch and the notes appear in the order you would explain them. */
  const draw = () => {
    const el = sheet.current;
    if (!el) return;
    pen.current?.kill();
    const marks = el.querySelectorAll<SVGElement>(".idea svg :is(path,text)");
    delete el.dataset.blank;
    if (!marks.length || still()) return;
    const tl = pen.current = gsap.timeline();
    const step = Math.min(.05, 1.5 / marks.length);
    marks.forEach((m, i) => {
      if (m.tagName === "path") tl.fromTo(m, { strokeDasharray: 1, strokeDashoffset: 1, opacity: 0 }, { strokeDashoffset: 0, opacity: 1, duration: .24, ease: "power1.out", clearProps: "strokeDasharray,strokeDashoffset,opacity" }, i * step);
      else tl.fromTo(m, { opacity: 0, x: -5 }, { opacity: 1, x: 0, duration: .2, clearProps: "opacity,transform" }, i * step);
    });
  };
  const settled = (turn: number) => { if (turn === run.current) draw(); };

  // The first napkin opens from a ball. Without WebGL, or with reduced motion, it is simply there.
  useLayoutEffect(() => {
    const el = sheet.current!;
    el.style.backgroundImage += `${el.style.backgroundImage ? "," : ""}url(${tile().toDataURL()})`;
    if (still()) return;
    el.style.opacity = "0"; el.dataset.blank = "";
    let gone = false;
    const mine = ++run.current;
    Promise.all([import("./paperFold.ts"), document.fonts.ready]).then(async ([{ createFold }]) => {
      await new Promise(requestAnimationFrame); // the dialog opens after this component mounts
      if (gone) return;
      fold.current = createFold(el.closest("dialog")!);
      await fold.current.arrive(el);
      settled(mine);
    }).catch(() => { el.style.opacity = ""; delete el.dataset.blank; });
    return () => { gone = true; pen.current?.kill(); fold.current?.dispose(); fold.current = undefined; el.style.opacity = ""; el.style.backgroundImage = ""; };
  }, []);
  // A resize mid-turn would leave the canvas out of place: finish at once.
  useEffect(() => {
    const snap = () => fold.current?.stop();
    addEventListener("resize", snap);
    return () => removeEventListener("resize", snap);
  }, []);

  const turn = (dir: 1 | -1) => {
    if (closing.current) return;
    const next = target.current = (target.current + dir + entries.length) % entries.length;
    const el = sheet.current!;
    const change = () => { el.dataset.blank = ""; flushSync(() => { select(next); clear(0); }); el.querySelector(".paper-body")!.scrollTop = 0; };
    const mine = ++run.current, engine = fold.current;
    pen.current?.progress(1);
    if (still() || !engine) {
      change(); delete el.dataset.blank;
      if (still()) gsap.fromTo(el, { opacity: .2 }, { opacity: 1, duration: .15, clearProps: "opacity" });
      return;
    }
    // Clicking again while paper is in the air: drop it, and open only the napkin finally asked for.
    if (engine.busy()) { engine.stop(); change(); engine.arrive(el, true).then(() => settled(mine)); return; }
    delete el.dataset.blank; // the outgoing napkin keeps its drawing
    engine.turn(dir, el, change).then(() => settled(mine));
  };
  const side = (to: "idea" | "try") => {
    if (to === face) return;
    fold.current?.stop(); pen.current?.kill(); run.current++;
    delete sheet.current!.dataset.blank;
    flushSync(() => show(to));
    sheet.current!.querySelector(".paper-body")!.scrollTop = 0;
    if (!still()) gsap.fromTo(sheet.current!.querySelector(".paper-body"), { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: .22, clearProps: "opacity,transform", onComplete: to === "idea" ? draw : undefined });
  };
  const leave = () => {
    if (closing.current) return;
    if (still() || !fold.current) { close(); return; }
    closing.current = true;
    pen.current?.progress(1);
    delete sheet.current!.dataset.blank;
    fold.current.toss(sheet.current!).then(() => { if (sheet.current?.isConnected) { sheet.current.style.opacity = "0"; close(); } });
  };

  return <div ref={sheet} className="paper" data-slug={p.slug} data-face={face} onKeyDown={e => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); turn(e.key === "ArrowLeft" ? -1 : 1); }
  }}>
    <div className="paper-bar">
      <span aria-live="polite">{p.shortTitle}</span>
      <div className="paper-tabs" role="group" aria-label={t("Side of the napkin", "Face de la serviette")}>
        <button aria-pressed={face === "idea"} onClick={() => side("idea")}>{t("The idea", "L’idée")}</button>
        <button aria-pressed={face === "try"} onClick={() => side("try")}>{t("Break it", "À l’épreuve")}</button>
      </div>
      <button data-start="" onClick={leave} aria-label={t("Close notebook", "Fermer le carnet")}>{t("Close ×", "Fermer ×")}</button>
    </div>
    <div className="paper-body" tabIndex={-1}>
      <h2 aria-live="polite">{face === "idea" ? n.what : n.dare}</h2>
      {face === "idea"
        ? <div className="idea" key={p.slug}>
            <n.Sketch />
            <dl>{n.notes.map(([label, note]) => <div key={label}><dt>{label}</dt><dd>{note}</dd></div>)}</dl>
          </div>
        : <div className="leaf"><n.Try key={p.slug + reset} /></div>}
    </div>
    <div className="paper-end">
      <div><button onClick={() => turn(-1)} aria-label={t("Previous project", "Projet précédent")}>←</button> {index + 1} / {entries.length} <button onClick={() => turn(1)} aria-label={t("Next project", "Projet suivant")}>→</button></div>
      {face === "try" && <button onClick={() => clear(reset + 1)}>{t("Reset", "Réinitialiser")}</button>}
      <a href={p.slug === "live-model" ? "/lab/" : "/projects/" + p.slug + "/"}>{p.slug === "live-model" ? t("Open Lab", "Ouvrir le labo") : t("Read case study", "Lire l’étude de cas")} ↗</a>
    </div>
  </div>;
}
