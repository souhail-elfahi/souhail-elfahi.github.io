import { useLanguage } from "./language.tsx";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { projectIn, projects } from "../content/index.ts";
import { scene } from "../engine/scene.ts";
import { Paper } from "./Paper.tsx";
import { Desk } from "./Desk.tsx";
import { Overview } from "./Profile.tsx";
import "./studio.css";

type Panel = "paper" | "test" | "commands" | "desk" | "overview";
type Request = { panel: Panel; slug?: string };
export function openStudio(panel: Panel, slug?: string) {
  window.dispatchEvent(new CustomEvent<Request>("studio:open", { detail: { panel, slug } }));
}
export function Break({ slug }: { slug: string }) {
  const { t } = useLanguage();
  return <button className="link try-break live" data-challenge={slug} onClick={() => openStudio("test", slug)}>{t("Break my work", "Mettez mes résultats à l’épreuve")}</button>;
}

export function Studio({ path }: { path: string }) {
  const { t } = useLanguage();
  const [view, setView] = useState<Request>();
  const dialog = useRef<HTMLDialogElement>(null);
  const current = projects.find(p => path === "/projects/" + p.slug + "/");
  useEffect(() => {
    const show = (e: Event) => setView((e as CustomEvent<Request>).detail);
    const key = (e: globalThis.KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== "k" || e.altKey) return;
      e.preventDefault();
      if (document.querySelector(".language-dialog[open]")) return;
      if (dialog.current?.open && view?.panel === "commands") dialog.current.close();
      else openStudio("commands");
    };
    addEventListener("studio:open", show);
    addEventListener("keydown", key);
    return () => { removeEventListener("studio:open", show); removeEventListener("keydown", key); };
  }, [view]);
  useEffect(() => {
    const d = dialog.current!;
    if (!view) return;
    if (!d.open) d.showModal();
    scene.covered=true;
    d.scrollTop = 0;
    d.querySelector<HTMLElement>("[data-start]")?.focus({ preventScroll: true });
    return () => { scene.covered=false; scene.wake(200); };
  }, [view]);
  const close = () => {
    const d = dialog.current!;
    if (view?.panel !== "overview" || matchMedia("(prefers-reduced-motion: reduce)").matches) return d.close();
    const exit = d.animate([{ opacity: 1 }, { opacity: 0, transform: "translateY(8px)" }], { duration: 160, easing: "ease-in" });
    exit.onfinish = () => { if (d.dataset.panel === "overview") d.close(); };
  };
  return <>
    <div className="tools live">
      <button className="napkin-trigger" aria-label={t("Open napkin", "Ouvrir la serviette")} onClick={() => openStudio("paper")}><i aria-hidden="true" /><span>{t("Napkin", "Serviette")}</span></button>
      <button className="keycap" title={t("Commands (Ctrl or ⌘ K)", "Commandes (Ctrl ou ⌘ K)")} aria-label={t("Open commands", "Ouvrir les commandes")} aria-keyshortcuts="Control+K Meta+K" onClick={() => openStudio("commands")}><span>Ctrl K</span></button>
    </div>
    <dialog ref={dialog} aria-label={view?.panel === "commands" ? t("Commands", "Commandes") : view?.panel === "desk" ? t("On my desk", "Sur mon bureau") : view?.panel === "overview" ? t("Quick overview", "En bref") : t("Project notebook", "Carnet de projets")}
      className="studio" data-panel={view?.panel} data-lenis-prevent="" onClose={() => { if (!dialog.current?.open) setView(undefined); }}
      onCancel={e => { if (view?.panel === "overview") { e.preventDefault(); close(); } }}
      onClick={e => { if (e.target === dialog.current) close(); }}>
      {view && (view.panel === "commands" ? <Commands close={close} coin={view.slug==="coin"} /> : view.panel === "desk" ? <Desk close={close} /> : view.panel === "overview" ? <Overview close={close} /> :
        <Paper key={view.slug ?? view.panel} initial={view.slug ?? current?.slug} test={view.panel === "test"} close={close} />)}
    </dialog>
  </>;
}

function toss(n: number) {
  let heads = 0, streak = 0, longest = 0, previous = false;
  const samples: number[] = [];
  for (let i = 1; i <= n; i++) {
    const h = Math.random() < .5;
    heads += +h;
    streak = h === previous ? streak + 1 : 1;
    longest = Math.max(longest, streak);
    previous = h;
    if (i % Math.ceil(n / 160) === 0 || i === n) samples.push(heads / i);
  }
  return { n, heads, longest, samples };
}
function Commands({ close, coin }: { close(): void; coin:boolean }) {
  const { language, t } = useLanguage();
  const [q, type] = useState(coin ? "simulate coin --flips 10000" : ""), [active, select] = useState(0), [run, result] = useState(() => coin ? toss(10000) : undefined);
  const list = useRef<HTMLDivElement>(null);
  const text = q.trim().toLowerCase().replace(/^>\s*/, "");
  const command = text.match(/^simulate coin(?: --flips (\d+))?$/);
  const n = Number(command?.[1] ?? 10000);
  const go = (url: string) => { close(); location.assign(url); };
  const items: [string, string, () => void][] = [
    ["open napkin", t("Four sketches", "Quatre croquis"), () => openStudio("paper")],
    ["on my desk", t("Working notes", "Notes de travail"), () => openStudio("desk")],
    ["run experiment", t("Teach a transformer", "Entraîner un transformer"), () => go("/lab/?view=train")],
    ["simulate coin --flips " + n, t("Fair coin · 1 to 100,000", "Pièce équilibrée · de 1 à 100 000 lancers"), () => result(toss(n))],
    ["inspect transformer", t("Change attention", "Modifier l’attention"), () => go("/lab/")],
    ["quick overview", t("Souhail in 30 seconds", "Souhail en 30 secondes"), () => openStudio("overview")],
    ["explore", t("Selected projects", "Projets sélectionnés"), () => go("/#experiments")],
    ["experience", t("Internship and education", "Stage et formation"), () => go("/#experience")],
    ["whoami", t("About Souhail", "À propos de Souhail"), () => go("/about/")],
    ["contact", t("Get in touch", "Me contacter"), () => go("#contact")],
    ...projects.map((p): [string, string, () => void] => ["break " + projectIn(p, language).shortTitle, t("Test an assumption", "Tester une hypothèse"), () => openStudio("test", p.slug)]),
  ];
  const shown = items.filter(([label, hint]) => command ? n >= 1 && n <= 100000 && label.startsWith("simulate") : (label+" "+hint).toLowerCase().includes(text));
  const move = (e: KeyboardEvent) => {
    if (e.key === "Enter") { e.preventDefault(); shown[active]?.[2](); }
    if (!shown.length || !["ArrowDown", "ArrowUp"].includes(e.key)) return;
    e.preventDefault();
    const i = (active + (e.key === "ArrowDown" ? 1 : -1) + shown.length) % shown.length;
    select(i);
    list.current?.children[i]?.scrollIntoView({ block: "nearest" });
  };
  return <div className="console">
    <div className="query"><b aria-hidden="true">&gt;</b>
      <input data-start="" placeholder={t("Find a project or run a command", "Rechercher un projet ou lancer une commande")} aria-label={t("Command", "Commande")} role="combobox" aria-expanded="true"
        aria-controls="operations" aria-activedescendant={shown.length ? "cmd"+active : undefined} autoComplete="off"
        value={q} onChange={e => { type(e.target.value); select(0); result(undefined); if (list.current) list.current.scrollTop = 0; }} onKeyDown={move} />
      <button onClick={close} aria-label={t("Close commands", "Fermer les commandes")}>Esc</button></div>
    {run && <div className="flips" role="status">
      <p>{run.heads.toLocaleString(language)}{t(" heads in ", " piles sur ")}{run.n.toLocaleString(language)}{t(" flips · ", " lancers · ")}{(run.heads/run.n).toLocaleString(language, { style: "percent", maximumFractionDigits: 2 })}</p>
      <svg viewBox="0 0 480 100" aria-hidden="true"><path d="M0 50H480" stroke="currentColor" strokeDasharray="4 5"/>
        <polyline points={run.samples.map((p,i) => (480*i/Math.max(1,run.samples.length-1))+","+(100-100*p)).join(" ")} stroke="var(--cyan)" strokeWidth="2" fill="none" /></svg>
      <small>{t("Running share of heads · dashed line at 50%. Longest streak of either side: ", "Part cumulée de piles · pointillés à 50 %. Plus longue série du même côté : ")}{run.longest}.</small>
    </div>}
    <div id="operations" role="listbox" aria-label={t("Actions", "Actions")} ref={list}>
      {shown.map(([label, hint, act], i) => <button key={label} id={"cmd"+i} role="option" tabIndex={-1} aria-selected={active===i}
        onMouseMove={() => select(i)} onClick={act}>{label}<small>{hint}</small></button>)}
    </div>
    {!shown.length && <p className="unknown">{t("Try “open napkin” or “simulate coin --flips 1000”.", "Essayez « open napkin » ou « simulate coin --flips 1000 ».")}</p>}
  </div>;
}
