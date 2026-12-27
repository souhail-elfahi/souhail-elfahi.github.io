import { notes, projects } from "../content/index.ts";
import type { Note, Project, Resource } from "../content/types.ts";
import type { Page } from "../routes.ts";
import { contact } from "../site.ts";
import { Code, French, Part } from "./bits.tsx";
import { Lab } from "./Lab.tsx";
import { Shell } from "./Shell.tsx";
import { Stage } from "./Stage.tsx";
import { Chat } from "./Chat.tsx";
import { Gallery } from "./Gallery.tsx";
import { Break, openStudio } from "./Studio.tsx";
import { hasPaper } from "./Paper.tsx";
import { useExhibitionMotion } from "./motion.ts";
import { Availability, EducationList, Experience, Internship } from "./Profile.tsx";

export default function App({ page }: { page: Page }) {
  return <Shell path={page.path}>{page.kind === "home" ? <Home /> : page.kind === "work" ? <><header className="plain"><h1>Selected work</h1></header><Work h="h2" /></> : page.kind === "lab" ? <Lab /> : page.kind === "about" ? <About />
    : page.kind === "project" ? <Case p={page.project} /> : page.kind === "notes" ? <Notes /> : page.kind === "note" ? <Article n={page.note} /> : <Missing />}</Shell>;
}

function Home() {
  useExhibitionMotion();
  const cv = contact.cv[0];
  return <>
    <section className="hero" aria-labelledby="name">
      <div className="id">
        <h1 id="name"><span>Souhail</span> <span>Elfahi</span></h1>
        <p className="role">Data scientist and econometrician.</p>
        <div className="profile-meta">
          <Availability />
          <button className="link live overview-trigger" aria-haspopup="dialog" onClick={() => openStudio("overview")}>Quick overview <span aria-hidden="true">↗</span></button>
        </div>
        <p className="line">I’m fluent in “hear me out.”</p>
        <p className="span">My favorite conversations start with “quick question” and end with someone drawing on a <span className="plain-word">napkin</span><button className="ink-word live" onClick={() => openStudio("paper")}>napkin</button>.</p>
        <p className="acts"><a className="btn solid" href="#experiments">Explore my work</a>{cv ? <a className="btn" href={cv.file}>View CV</a> : <a className="btn" href="#contact">Contact me</a>}</p>
        <p className="out"><a href={contact.github}>GitHub</a><a href={contact.linkedin}>LinkedIn</a><button className="link live" onClick={() => openStudio("desk")}>On my desk</button></p>
      </div>
      <Chat>
        <Stage mode="home" still="home" alt="Elfy reading a question. Four levels show the input and three transformer layers, joined by threads of attention. Each block averages five activations." />
      </Chat>
    </section>
    <section className="work" aria-labelledby="experiments"><h2 id="experiments" tabIndex={-1}>Selected projects</h2><Gallery /><Work h="h3" /></section>
    <Experience />
  </>;
}

const Out = ({ r }: { r: Resource }) => <a href={r.url}>{r.label}{r.language && <French />}</a>;
function Work({ h: H }: { h: "h2" | "h3" }) {
  return <ol className="index">{projects.map(p => <li key={p.slug} id={"work-"+p.slug} tabIndex={-1}>
    <div className="say"><div className="project-meta"><p className="no">{p.id}<span>{p.category}</span></p>{p.metric && <p className="metric">{p.metric}</p>}</div><H><a href={`/projects/${p.slug}/`}>{p.title}</a></H>
      <p className="ask">{p.question}</p><p className="res">{p.result}</p><p className="but"><b>{p.assumption.label}.</b> {p.assumption.text}</p>
      <p className="stack">{p.stack.join(", ")}</p>
      <p className="acts"><a className="btn" href={`/projects/${p.slug}/`}>Read case study<span className="sr">: {p.title}</span></a>{hasPaper(p.slug) && <Break slug={p.slug}/>}<a href={p.github}>GitHub<span className="sr">: {p.shortTitle}</span></a></p></div>
    <p.Row />
  </li>)}</ol>;
}

function Case({ p }: { p: Project }) {
  const next = projects[(projects.indexOf(p) + 1) % projects.length], facts: [string, string | undefined][] = [["Data", p.dataset], ["Method", p.method], ["Compared with", p.baselines], ["Checked by", p.evaluation], ["Tools", p.stack.join(", ")]];
  return <article className="case">
    <header className="open"><div>
      <p className="back"><a href="/projects/">All work</a><span>{p.id}</span><span>{p.category}</span></p>
      <h1>{p.title}</h1><p className="res">{p.result}</p><p className="but"><b>{p.assumption.label}.</b> {p.assumption.text}</p>
      <p className="outs"><a href={p.github}>Code on GitHub</a>{p.links.map(r => <Out key={r.url} r={r} />)}{hasPaper(p.slug) && <Break slug={p.slug}/>}</p></div>
      <p.Figure /></header>
    {p.Demo && <section className="try" aria-label="Demonstration"><p.Demo /></section>}
    <dl className="facts">{facts.map(([k, v]) => v && <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    <p.Body />
    <Part h="Limitations"><ul>{p.limitations.map((l, i) => <li key={i}>{l}</li>)}</ul></Part>
    <Part h="Reproduce"><p>{p.reproduce.text}</p>{p.reproduce.code && <Code>{p.reproduce.code}</Code>}
      <ul className="sources"><li><a href={p.github}>Code on GitHub</a></li>{p.provenance && <li><Out r={p.provenance} /></li>}{p.references?.map(r => <li key={r.url}><Out r={r} /></li>)}</ul>{p.disclosure && <p>{p.disclosure}</p>}</Part>
    <nav className="after" aria-label="More work"><a href="/projects/">All work</a><a className="next" href={`/projects/${next.slug}/`}><span>Next: {next.id}</span><b>{next.title}</b></a></nav>
  </article>;
}

const About = () => <article className="case about">
  <header className="open"><div><h1>I came to machine learning through econometrics.</h1>
    <p className="res">I'm studying Data Science for Economics at Université de Lille. I'm interested in how models learn, where their predictions fail, and how to build systems that make those limitations visible.</p>
    <p className="outs"><a href="/projects/">See my work</a><a href={contact.github}>GitHub</a><a href={contact.linkedin}>LinkedIn</a></p></div></header>
  <Part h="Education"><EducationList /></Part>
  <Part h="Experience"><Internship /></Part>
  <Part h="What I work with"><ul>
    <li><b>Machine learning:</b> scikit-learn, gradient boosting, Ridge and LASSO, model evaluation. In <a href="/projects/fremtpl2-insurance/">insurance pricing</a>, LightGBM checks the GLMs.</li>
    <li><b>Deep learning:</b> PyTorch, which I'm teaching myself. The <a href="/projects/live-model/">transformer on this site</a> is where I practise.</li>
    <li><b>Statistics:</b> GLMs, instrumental variables, time series, Monte Carlo simulation. See <a href="/projects/lasso-ridge/">LASSO</a>.</li>
    <li><b>Data engineering:</b> SQL, dbt, DuckDB, BigQuery, PySpark, Databricks.</li>
    <li><b>Reporting and tools:</b> Power BI, Dataiku, SAS, R, Git, pytest.</li></ul></Part>
  <Part h="Outside class"><p>I read about quantum computing, mostly what it could change for Monte Carlo estimation and optimisation.</p></Part>
</article>;
const Missing = () => <article className="case"><header className="open"><div><h1>Page not found</h1><p className="res">This address doesn't exist, or the page has moved.</p><p className="outs"><a href="/projects/">All work</a><a href="/lab/">Lab</a><a href="/">Home</a></p></div></header></article>;

const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const Notes = () => <><header className="plain"><h1>Notes</h1></header><ul className="notes">{notes.map(n => <li key={n.slug}><h2><a href={`/notes/${n.slug}/`}>{n.title}</a></h2><p>{n.description}</p><time dateTime={n.published}>{day(n.published)}</time></li>)}</ul></>;
const Article = ({ n }: { n: Note }) => <article className="case prose"><header className="open"><div><h1>{n.title}</h1><p className="res">{n.description}</p><p className="outs"><time dateTime={n.published}>{day(n.published)}</time>{n.updated && <span>Updated {day(n.updated)}</span>}</p></div></header><n.Body />
  {!!n.references?.length && <Part h="References"><ul>{n.references.map(r => <li key={r.url}><Out r={r} /></li>)}</ul></Part>}</article>;
