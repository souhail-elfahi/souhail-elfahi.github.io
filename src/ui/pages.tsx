import { useEffect } from "react";
import { useLanguage } from "./language.tsx";
import { notes, projectIn, projects } from "../content/index.ts";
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
  const { language, t } = useLanguage();
  const project = page.kind === "project" ? projectIn(page.project, language) : undefined;
  useEffect(() => {
    if (page.kind === "lab") return;
    const title = project ? `${project.title} | Souhail Elfahi` : t(page.title, {
      home: "Souhail Elfahi, data scientist et économètre",
      work: "Projets sélectionnés | Souhail Elfahi",
      about: "À propos | Souhail Elfahi",
      missing: "Page introuvable | Souhail Elfahi",
      notes: "Notes | Souhail Elfahi",
      note: page.title,
      project: page.title,
    }[page.kind]);
    document.title = title;
  }, [page, project, t]);
  return <Shell path={page.path}>{page.kind === "home" ? <Home /> : page.kind === "work" ? <><header className="plain"><h1>{t("Selected work", "Projets sélectionnés")}</h1></header><Work h="h2" /></> : page.kind === "lab" ? <Lab /> : page.kind === "about" ? <About />
    : project ? <Case p={project} /> : page.kind === "notes" ? <Notes /> : page.kind === "note" ? <Article n={page.note} /> : <Missing />}</Shell>;
}

function Home() {
  const { t } = useLanguage();
  useExhibitionMotion();
  const cv = contact.cv[0];
  return <>
    <section className="hero" aria-labelledby="name">
      <div className="id">
        <h1 id="name"><span>Souhail</span> <span>Elfahi</span></h1>
        <p className="role">{t("Data scientist and econometrician.", "Data scientist et économètre.")}</p>
        <div className="profile-meta">
          <Availability />
          <button className="link live overview-trigger" aria-haspopup="dialog" onClick={() => openStudio("overview")}>{t("Quick overview ", "En bref ")}<span aria-hidden="true">↗</span></button>
        </div>
        <p className="line">{t("I’m fluent in “hear me out.”", "Ma phrase préférée ? « Attends, j’ai une idée. »")}</p>
        <p className="span">{t("My favorite conversations start with “quick question” and end with someone drawing on a ", "Mes conversations préférées commencent par « petite question » et finissent par un croquis sur une ")}<span className="plain-word">{t("napkin", "serviette")}</span><button className="ink-word live" onClick={() => openStudio("paper")}>{t("napkin", "serviette")}</button>.</p>
        <p className="acts"><a className="btn solid" href="#experiments">{t("Explore my work", "Découvrir mes projets")}</a>{cv ? <a className="btn" href={cv.file}>{t("View CV", "Voir mon CV")}</a> : <a className="btn" href="#contact">{t("Contact me", "Me contacter")}</a>}</p>
        <p className="out"><a href={contact.github}>GitHub</a><a href={contact.linkedin}>LinkedIn</a><button className="link live" onClick={() => openStudio("desk")}>{t("On my desk", "Sur mon bureau")}</button></p>
      </div>
      <Chat>
        <Stage mode="home" still="home" alt={t("Elfy reading a question. Four levels show the input and three transformer layers, joined by threads of attention. Each block averages five activations.", "Elfy lit une question. Quatre niveaux représentent l’entrée et les trois couches du transformer, reliées par des fils d’attention. Chaque bloc résume cinq activations.")} />
      </Chat>
    </section>
    <section className="work" aria-labelledby="experiments"><h2 id="experiments" tabIndex={-1}>{t("Selected projects", "Projets sélectionnés")}</h2><Gallery /><Work h="h3" /></section>
    <Experience />
  </>;
}

const Out = ({ r }: { r: Resource }) => <a href={r.url}>{r.label}{r.language && <French />}</a>;
function Work({ h: H }: { h: "h2" | "h3" }) {
  const { language, t } = useLanguage();
  return <ol className="index">{projects.map(project => projectIn(project, language)).map(p => <li key={p.slug} id={"work-"+p.slug} tabIndex={-1}>
    <div className="say"><div className="project-meta"><p className="no">{p.id}<span>{p.category}</span></p>{p.metric && <p className="metric">{p.metric}</p>}</div><H><a href={`/projects/${p.slug}/`}>{p.title}</a></H>
      <p className="ask">{p.question}</p><p className="res">{p.result}</p><p className="but"><b>{p.assumption.label === "Key assumption" ? t("Key assumption.", "Hypothèse clé.") : t("Main limit.", "Limite principale.")}</b> {p.assumption.text}</p>
      <p className="stack">{p.stack.join(", ")}</p>
      <p className="acts"><a className="btn" href={`/projects/${p.slug}/`}>{t("Read case study", "Lire l’étude de cas")}<span className="sr">: {p.title}</span></a>{hasPaper(p.slug) && <Break slug={p.slug}/>}<a href={p.github}>GitHub<span className="sr">: {p.shortTitle}</span></a></p></div>
    <p.Row />
  </li>)}</ol>;
}

function Case({ p }: { p: Project }) {
  const { language, t } = useLanguage();
  const next = projectIn(projects[(projects.findIndex(project => project.slug === p.slug) + 1) % projects.length], language);
  const facts: [string, string | undefined][] = [[t("Data", "Données"), p.dataset], [t("Method", "Méthode"), p.method], [t("Compared with", "Points de comparaison"), p.baselines], [t("Checked by", "Évaluation"), p.evaluation], [t("Tools", "Outils"), p.stack.join(", ")]];
  return <article className="case">
    <header className="open"><div>
      <p className="back"><a href="/projects/">{t("All work", "Tous les projets")}</a><span>{p.id}</span><span>{p.category}</span></p>
      <h1>{p.title}</h1><p className="res">{p.result}</p><p className="but"><b>{p.assumption.label === "Key assumption" ? t("Key assumption.", "Hypothèse clé.") : t("Main limit.", "Limite principale.")}</b> {p.assumption.text}</p>
      <p className="outs"><a href={p.github}>{t("Code on GitHub", "Code sur GitHub")}</a>{p.links.map(r => <Out key={r.url} r={r} />)}{hasPaper(p.slug) && <Break slug={p.slug}/>}</p></div>
      <p.Figure /></header>
    {p.Demo && <section className="try" aria-label={t("Demonstration", "Démonstration")}><p.Demo /></section>}
    <dl className="facts">{facts.map(([k, v]) => v && <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    <p.Body />
    <Part h={t("Limitations", "Limites")}><ul>{p.limitations.map((l, i) => <li key={i}>{l}</li>)}</ul></Part>
    <Part h={t("Reproduce", "Reproduire les résultats")}><p>{p.reproduce.text}</p>{p.reproduce.code && <Code>{p.reproduce.code}</Code>}
      <ul className="sources"><li><a href={p.github}>{t("Code on GitHub", "Code sur GitHub")}</a></li>{p.provenance && <li><Out r={p.provenance} /></li>}{p.references?.map(r => <li key={r.url}><Out r={r} /></li>)}</ul>{p.disclosure && <p>{p.disclosure}</p>}</Part>
    <nav className="after" aria-label={t("More work", "Découvrir les autres projets")}><a href="/projects/">{t("All work", "Tous les projets")}</a><a className="next" href={`/projects/${next.slug}/`}><span>{t("Next: ", "Projet suivant · ")}{next.id}</span><b>{next.title}</b></a></nav>
  </article>;
}

const About = () => { const { t } = useLanguage(); return <article className="case about">
  <header className="open"><div><h1>{t("I came to machine learning through econometrics.", "L’économétrie m’a mené à l’apprentissage automatique.")}</h1>
    <p className="res">{t("I’m pursuing a master’s in Data Science for Economics at the Université de Lille. I’m interested in how models learn, where their predictions fail, and how to make those limits visible.", "Je suis en master de science des données pour l’économie à l’Université de Lille. Je m’intéresse à la façon dont les modèles apprennent, aux situations où leurs prédictions échouent et aux moyens de rendre ces limites visibles.")}</p>
    <p className="outs"><a href="/projects/">{t("See my work", "Voir mes projets")}</a><a href={contact.github}>GitHub</a><a href={contact.linkedin}>LinkedIn</a></p></div></header>
  <Part h={t("Education", "Formation")}><EducationList /></Part>
  <Part h={t("Experience", "Expérience")}><Internship /></Part>
  <Part h={t("What I work with", "Méthodes et outils")}><ul>
    <li><b>{t("Machine learning:", "Apprentissage automatique :")}</b>{t(" scikit-learn, gradient boosting, Ridge and LASSO, model evaluation. In ", " scikit-learn, gradient boosting, Ridge, LASSO et évaluation de modèles. En ")}<a href="/projects/fremtpl2-insurance/">{t("insurance pricing", "tarification d’assurance")}</a>{t(", LightGBM checks the GLMs.", ", j’utilise LightGBM pour comparer les performances des modèles linéaires généralisés.")}</li>
    <li><b>{t("Deep learning:", "Apprentissage profond :")}</b>{t(" PyTorch, which I'm teaching myself. The ", " j’apprends PyTorch en autonomie. Le ")}<a href="/projects/live-model/">{t("transformer on this site", "transformer de ce site")}</a>{t(" is where I practise.", " me sert de terrain d’expérimentation.")}</li>
    <li><b>{t("Statistics:", "Statistiques :")}</b>{t(" GLMs, instrumental variables, time series, Monte Carlo simulation. See ", " modèles linéaires généralisés, variables instrumentales, séries temporelles et simulations de Monte-Carlo. Voir le projet ")}<a href="/projects/lasso-ridge/">LASSO</a>.</li>
    <li><b>{t("Data engineering:", "Ingénierie des données :")}</b> SQL, dbt, DuckDB, BigQuery, PySpark, Databricks.</li>
    <li><b>{t("Reporting and tools:", "Restitution et outils :")}</b> Power BI, Dataiku, SAS, R, Git, pytest.</li></ul></Part>
  <Part h={t("Outside class", "En dehors des cours")}><p>{t("I read about quantum computing, mostly what it could change for Monte Carlo estimation and optimisation.", "Je m’intéresse à l’informatique quantique, notamment à ce qu’elle pourrait apporter à l’estimation et à l’optimisation par Monte-Carlo.")}</p></Part>
</article>; };
const Missing = () => { const { t } = useLanguage(); return <article className="case"><header className="open"><div><h1>{t("Page not found", "Page introuvable")}</h1><p className="res">{t("This address doesn’t exist, or the page has moved.", "Cette adresse n’existe pas ou la page a été déplacée.")}</p><p className="outs"><a href="/projects/">{t("All work", "Tous les projets")}</a><a href="/lab/">{t("Lab", "Labo")}</a><a href="/">{t("Home", "Accueil")}</a></p></div></header></article>; };

const day = (d: string, language: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString(language === "fr" ? "fr-FR" : "en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const Notes = () => { const { language, t } = useLanguage(); return <><header className="plain"><h1>{t("Notes", "Notes")}</h1></header><ul className="notes">{notes.map(n => <li key={n.slug}><h2><a href={`/notes/${n.slug}/`}>{n.title}</a></h2><p>{n.description}</p><time dateTime={n.published}>{day(n.published, language)}</time></li>)}</ul></>; };
const Article = ({ n }: { n: Note }) => { const { language, t } = useLanguage(); return <article className="case prose"><header className="open"><div><h1>{n.title}</h1><p className="res">{n.description}</p><p className="outs"><time dateTime={n.published}>{day(n.published, language)}</time>{n.updated && <span>{t("Updated ", "Mis à jour le ")}{day(n.updated, language)}</span>}</p></div></header><n.Body />
  {!!n.references?.length && <Part h={t("References", "Références")}><ul>{n.references.map(r => <li key={r.url}><Out r={r} /></li>)}</ul></Part>}</article>; };
