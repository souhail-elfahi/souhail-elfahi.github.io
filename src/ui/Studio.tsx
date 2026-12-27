import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { projects } from "../content/index.ts";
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
  return <button className="link try-break live" data-challenge={slug} onClick={() => openStudio("test", slug)}>Break my work</button>;
}

export function Studio({ path }: { path: string }) {
  const [view, setView] = useState<Request>();
  const dialog = useRef<HTMLDialogElement>(null);
  const current = projects.find(p => path === "/projects/" + p.slug + "/");
  useEffect(() => {
    const show = (e: Event) => setView((e as CustomEvent<Request>).detail);
    const key = (e: globalThis.KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== "k" || e.altKey) return;
      e.preventDefault();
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
      <button className="napkin-trigger" aria-label="Open napkin" onClick={() => openStudio("paper")}><i aria-hidden="true" /><span>Napkin</span></button>
      <button className="keycap" title="Commands (Ctrl or ⌘ K)" aria-label="Open commands" aria-keyshortcuts="Control+K Meta+K" onClick={() => openStudio("commands")}><span>Ctrl K</span></button>
    </div>
    <dialog ref={dialog} aria-label={view?.panel === "commands" ? "Commands" : view?.panel === "desk" ? "On my desk" : view?.panel === "overview" ? "Quick overview" : "Project notebook"}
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
  const [q, type] = useState(coin ? "simulate coin --flips 10000" : ""), [active, select] = useState(0), [run, result] = useState(() => coin ? toss(10000) : undefined);
  const list = useRef<HTMLDivElement>(null);
  const text = q.trim().toLowerCase().replace(/^>\s*/, "");
  const command = text.match(/^simulate coin(?: --flips (\d+))?$/);
  const n = Number(command?.[1] ?? 10000);
  const go = (url: string) => { close(); location.assign(url); };
  const items: [string, string, () => void][] = [
    ["open napkin", "Four sketches", () => openStudio("paper")],
    ["on my desk", "Working notes", () => openStudio("desk")],
    ["run experiment", "Teach a transformer", () => go("/lab/?view=train")],
    ["simulate coin --flips " + n, "Fair coin · 1 to 100,000", () => result(toss(n))],
    ["inspect transformer", "Change attention", () => go("/lab/")],
    ["quick overview", "Souhail in 30 seconds", () => openStudio("overview")],
    ["explore", "Selected projects", () => go("/#experiments")],
    ["experience", "Internship and education", () => go("/#experience")],
    ["whoami", "About Souhail", () => go("/about/")],
    ["contact", "Get in touch", () => go("#contact")],
    ...projects.map((p): [string, string, () => void] => ["break " + p.shortTitle, "Test an assumption", () => openStudio("test", p.slug)]),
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
      <input data-start="" placeholder="Find a project or run a command" aria-label="Command" role="combobox" aria-expanded="true"
        aria-controls="operations" aria-activedescendant={shown.length ? "cmd"+active : undefined} autoComplete="off"
        value={q} onChange={e => { type(e.target.value); select(0); result(undefined); if (list.current) list.current.scrollTop = 0; }} onKeyDown={move} />
      <button onClick={close} aria-label="Close commands">Esc</button></div>
    {run && <div className="flips" role="status">
      <p>{run.heads.toLocaleString("en")} heads in {run.n.toLocaleString("en")} flips · {(run.heads/run.n*100).toFixed(2)}%</p>
      <svg viewBox="0 0 480 100" aria-hidden="true"><path d="M0 50H480" stroke="currentColor" strokeDasharray="4 5"/>
        <polyline points={run.samples.map((p,i) => (480*i/Math.max(1,run.samples.length-1))+","+(100-100*p)).join(" ")} stroke="var(--cyan)" strokeWidth="2" fill="none" /></svg>
      <small>Running share of heads · dashed line at 50%. Longest streak of either side: {run.longest}.</small>
    </div>}
    <div id="operations" role="listbox" aria-label="Actions" ref={list}>
      {shown.map(([label, hint, act], i) => <button key={label} id={"cmd"+i} role="option" tabIndex={-1} aria-selected={active===i}
        onMouseMove={() => select(i)} onClick={act}>{label}<small>{hint}</small></button>)}
    </div>
    {!shown.length && <p className="unknown">Try “open napkin” or “simulate coin --flips 1000”.</p>}
  </div>;
}
