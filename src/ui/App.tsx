import { Component, lazy, Suspense, useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { gsap } from "gsap";
import { archs, bySlug, GITHUB, LINKEDIN, modeById, modes, projects, type Project, type Slug } from "../content";
import { go, parse, sample } from "../nav";
import { live, set, useStore } from "../store";
import { archEq, modeEq } from "./math";
import { cases } from "./cases";
import { Readout, Words } from "./Readout";

const Scene = lazy(() => import("../engine/Scene"));
class Guard extends Component<{ children: ReactNode }, { bad: boolean }> {
  state = { bad: false };
  static getDerivedStateFromError() { return { bad: true }; }
  componentDidCatch() { set({ webgl: false }); document.documentElement.classList.remove("lit"); }
  render() { return this.state.bad ? null : this.props.children; }
}
const A = ({ href, children, ...rest }: { href: string; children: ReactNode; className?: string }) => <a href={href} {...rest} onClick={e => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); go(href); }}>{children}</a>;

export default function App() {
  const s = useStore(x => x), [client, setClient] = useState(false);
  useEffect(() => {
    setClient(true);
    const pop = () => go(location.href, false);
    const move = (e: PointerEvent) => { live.x = e.clientX / innerWidth * 2 - 1; live.y = 1 - e.clientY / innerHeight * 2; live.touched = performance.now(); };
    const scroll = () => { live.scroll = Math.min(1, scrollY / (innerHeight * .75)); document.documentElement.toggleAttribute("data-band", scrollY > innerHeight * .64); };
    addEventListener("popstate", pop); addEventListener("pointermove", move, { passive: true }); addEventListener("pointerdown", move, { passive: true }); addEventListener("scroll", scroll, { passive: true });
    history.scrollRestoration = "manual"; scroll();
    return () => { removeEventListener("popstate", pop); removeEventListener("pointermove", move); removeEventListener("pointerdown", move); removeEventListener("scroll", scroll); };
  }, []);
  useEffect(() => { Object.assign(document.documentElement.dataset, { mode: s.mode, arch: s.arch, page: s.page in bySlug ? "case" : s.page }); }, [s.mode, s.arch, s.page]);
  return <>
    <a className="skip" href="#main">Skip to content</a>
    <div className="stage" aria-hidden="true">{client && s.webgl && <Guard><Suspense fallback={null}><Scene /></Suspense></Guard>}</div>
    <header className="top">
      <A href="/" className="name">Souhail Elfahi</A>
      <nav aria-label="Main"><A href="/#experiments">Experiments</A><A href="/about/">About</A><a href={GITHUB}>GitHub</a><a href={LINKEDIN}>LinkedIn</a></nav>
    </header>
    <main id="main" tabIndex={-1}>{s.page === "home" ? <Home /> : s.page === "about" ? <About /> : s.page === "missing" ? <Missing /> : <Case p={bySlug[s.page]} />}</main>
    <footer><p className="huge"><a href={LINKEDIN}>Write to me</a></p><p className="mono"><a href={LINKEDIN}>LinkedIn</a><a href={GITHUB}>GitHub</a><span>Lille, France</span></p></footer>
  </>;
}

function Home() {
  const { arch, mode, inject } = useStore(s => s), spec = modeById[mode], a = archs.find(x => x.id === arch)!, eq = archEq(arch, spec.tau), hero = useRef<HTMLElement>(null);
  const [said, setSaid] = useState("");
  const pick = (next: Partial<Parameters<typeof set>[0]>) => { set(next); };
  const pickMode = (m: typeof mode) => { pick({ mode: m, inject: modeById[m].collection[0] }); };
  const surprise = (e: MouseEvent) => {
    const n = sample(), el = e.currentTarget.querySelector("span")!;
    set(n);
    const text = `${archs.find(x => x.id === n.arch)!.label} × ${modeById[n.mode].label} × ${bySlug[n.inject].no}`;
    setSaid(`Sampled ${archs.find(x => x.id === n.arch)!.label}, ${modeById[n.mode].label}, ${bySlug[n.inject].title}.`);
    if (live.still) { el.textContent = text; return; }
    const chars = "∑∂βλεσθ√∇01", o = { t: 0 };
    gsap.killTweensOf(el);
    gsap.to(o, { t: text.length, duration: .9, ease: "power2.out", onUpdate: () => { el.textContent = text.slice(0, o.t) + [...text.slice(o.t, o.t + 7)].map(c => c === " " ? c : chars[Math.floor(Math.random() * chars.length)]).join(""); } });
  };
  const shown = spec.collection.map(x => bySlug[x]), rest = projects.filter(p => !spec.collection.includes(p.slug));
  return <>
    <section className="hero" ref={hero} aria-label="Introduction">
      <div className="texture" aria-hidden="true"><div dangerouslySetInnerHTML={{ __html: modeEq[mode] }} /><div dangerouslySetInnerHTML={{ __html: eq.html }} /></div>
      <div className="heads" role="group" aria-label="Architecture">
        {archs.map((x, i) => <button key={x.id} aria-pressed={x.id === arch} onClick={() => pick({ arch: x.id })}><small aria-hidden="true">head {i + 1}</small>{x.label}</button>)}
        <p className="note">{a.note}</p><p className="note hint">{a.hint}</p>
      </div>
      <aside className="read" aria-label="Live readout">
        <div className="eq" role="img" aria-label={eq.say} dangerouslySetInnerHTML={{ __html: eq.html }} />
        <Readout />
      </aside>
      <div className="title">
        <h1><span>Souhail</span> <span>Elfahi</span></h1>
        <div className="intro"><p>I build data models and check what they can't tell you.</p><p className="mono">Data scientist. Econometrician. AI and deep learning enthusiast.</p></div>
      </div>
      <div className="deck">
        <Words />
        <div className="modes" role="group" aria-label="Mode">{modes.map(m => <button key={m.id} aria-pressed={m.id === mode} onClick={() => pickMode(m.id)} style={{ "--c": m.accent } as React.CSSProperties}><i aria-hidden="true" />{m.label}</button>)}</div>
        <button className="surprise" onClick={surprise}><span>Surprise me</span></button>
        <p className="sr" role="status">{said}</p>
      </div>
    </section>
    <section className="index" id="experiments" aria-labelledby="exp">
      <header><h2 id="exp">Experiments</h2><p className="mono">{spec.label}. {spec.line}</p></header>
      <ol key={mode}>{shown.map(p => <Entry key={p.slug} p={p} on={inject === p.slug} />)}</ol>
      {rest.length > 0 && <div className="rest"><h3 className="mono">In the other modes</h3><ul>{rest.map(p => <li key={p.slug} onPointerEnter={() => set({ inject: p.slug })}><A href={`/projects/${p.slug}/`}><span className="mono">{p.no}</span> {p.title}</A></li>)}</ul></div>}
    </section>
  </>;
}

function Entry({ p, on }: { p: Project; on: boolean }) {
  const el = useRef<HTMLLIElement>(null), h = useRef<HTMLHeadingElement>(null), href = `/projects/${p.slug}/`;
  useEffect(() => { // on touch screens the entry in the middle of the screen is the one injected
    if (matchMedia("(hover: hover)").matches) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) set({ inject: p.slug }); }, { rootMargin: "-55% 0px -40% 0px" });
    io.observe(el.current!);
    return () => io.disconnect();
  }, [p.slug]);
  const open = (e: MouseEvent) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); set({ inject: p.slug }); go(href, true, h.current); };
  const rows: [string, ReactNode][] = [["Question", p.question], ["Method", p.method], ["Dataset", p.dataset], ["Result", p.result], ["Stack", p.stack.join(", ")], ["GitHub", <a key="g" href={p.github}>{p.github.replace("https://github.com/", "")}</a>]];
  return <li ref={el} className={on ? "entry on" : "entry"} onPointerEnter={e => { if (e.pointerType === "mouse") set({ inject: p.slug }); }} onFocus={() => set({ inject: p.slug })}>
    <span className="no mono">{p.no}</span>
    <div><h3 ref={h}><a href={href} onClick={open}>{p.title}</a></h3>
      <dl>{rows.map(([k, v]) => <div key={k} className={k === "Result" ? "res" : ""}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></div>
  </li>;
}

function Case({ p }: { p: Project }) {
  const c = cases[p.slug], i = projects.indexOf(p), next = projects[(i + 1) % projects.length];
  return <article className="case">
    <header className="opening">
      <p className="mono rise">Experiment {p.no}</p>
      <h1 className="rise">{p.title}</h1>
      <div className="rise abstract"><p>{p.result}</p>
        <p className="mono links"><a href={p.github}>Code on GitHub</a>{p.site && <a href={p.site.url}>{p.site.label}</a>}</p></div>
      <p className="mono axes rise">In the machine: {p.axes[2]}, by {p.axes[0]} and {p.axes[1]}</p>
    </header>
    <div className="paper"><div className="demo-wrap">{c.demo}</div>{c.body}
      <p className="nextup"><span className="mono">Next, experiment {next.no}</span><a href={`/projects/${next.slug}/`} onClick={e => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); go(`/projects/${next.slug}/`, true, e.currentTarget); }}>{next.title}</a></p></div>
  </article>;
}

function About() {
  const [no, setNo] = useState(false), [asked, setAsked] = useState(false), box = useRef<HTMLDivElement>(null);
  useEffect(() => { // Silence isn't a no. It gets one polite follow-up, then nothing.
    let t = 0;
    const io = new IntersectionObserver(([e]) => { clearTimeout(t); if (e.isIntersecting) t = window.setTimeout(() => setAsked(true), 20000); }, { threshold: .6 });
    io.observe(box.current!);
    return () => { io.disconnect(); clearTimeout(t); };
  }, []);
  return <article className="case about">
    <header className="opening"><p className="mono rise">About</p><h1 className="rise">I'll take no for an answer. Silence is another matter.</h1></header>
    <div className="paper">
      <section className="part"><h2>Souhail Elfahi</h2><div>
        <p>I ran my internship search from a spreadsheet with thirteen statuses and five house rules. Rule four: a refusal is an answer. So refusals counted as replies, and being ghosted got a status of its own.</p>
        <p>I'm a data scientist and a machine learning enthusiast. These days that means deep learning, in PyTorch, which I'm teaching myself alongside a data science master's in Lille.</p>
        <p>Machine learning is the work I want to do. If that's the job you're hiring for, write to me. Yes and no both work.</p>
        <div className="ask" ref={box} role="group" aria-labelledby="ask-q"><p id="ask-q" className="big">So, shall we talk?</p><p><a className="btn solid" href={LINKEDIN}>Yes</a><button className="btn" aria-pressed={no} onClick={() => setNo(true)}>No</button></p>
          <p role="status" className="mono">{no ? "Noted, and thank you. A no goes in the reply column." : asked ? "Following up once, politely. That's rule three. There is no second follow-up." : "No answer yet. I'm not counting that as a no."}</p></div></div></section>
      <section className="part"><h2>Experience</h2><div><p><strong>Intern, Société Générale Assurances, Rabat</strong> (August 2024). Prepared contract and claims data in Python, checked that the two were consistent, and delivered the monitoring indicators in a report.</p></div></section>
      <section className="part"><h2>Education</h2><div><ul><li>M2 Data Science for Economics, Université de Lille, 2026 to 2027</li><li>M1 Applied Econometrics, Université de Lille, 2025 to 2026</li></ul></div></section>
      <section className="part"><h2>What I work with</h2><div><ul>
        <li><strong>Machine learning:</strong> scikit-learn, gradient boosting, Ridge and LASSO, model evaluation. I'm studying deep learning with PyTorch.</li>
        <li><strong>Statistics:</strong> GLMs, instrumental variables, time series, Monte Carlo simulation</li>
        <li><strong>Data engineering:</strong> SQL, dbt, DuckDB, BigQuery, PySpark, Databricks</li>
        <li><strong>Reporting and tools:</strong> Power BI, Dataiku, SAS, R, Git, pytest</li></ul></div></section>
      <section className="part"><h2>Outside class</h2><div><p>I read about quantum computing, mostly what it could change for Monte Carlo estimation and optimisation.</p></div></section>
    </div>
  </article>;
}
const Missing = () => <article className="case"><header className="opening"><p className="mono">404</p><h1>This page isn't in the training data.</h1><p className="mono links"><A href="/">Back to the lab</A></p></header></article>;
export const pageOf = parse;
export type { Slug };
