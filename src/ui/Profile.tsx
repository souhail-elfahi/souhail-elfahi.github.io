import { useLanguage, type Copy } from "./language.tsx";
import { projectIn, projects } from "../content/index.ts";
import { contact, site } from "../site.ts";

const education = (t: Copy) => [
  { dates: "2026–2027", title: t("M2 Data Science for Economics", "M2 Science des données pour l’économie"), place: "Université de Lille" },
  { dates: "2025–2026", title: t("M1 Applied Econometrics", "M1 Économétrie appliquée"), place: "Université de Lille", thesis: "/projects/lasso-ridge/" },
  { dates: "2019–2025", title: t("Agricultural Economics Engineer", "Ingénieur en économie agricole") },
];
const internship = (t: Copy) => ({
  dates: t("August 2024", "Août 2024"), title: t("Data Analyst Intern, Société Générale Assurances", "Stage en analyse de données, Société Générale Assurances"), place: "Rabat",
  work: t("I used Python to check that policy and claims records matched, then reported the monitoring indicators.", "J’ai vérifié sous Python la cohérence entre les données de contrats et de sinistres, puis rendu compte des indicateurs de suivi."),
});

export function Availability() {
  const { t } = useLanguage();
  return <span className="availability">{t("Open to opportunities", "Ouvert aux opportunités")}</span>;
}

export function EducationList() {
  const { t } = useLanguage();
  return <ul className="dated">{education(t).map(item => <li key={item.dates}>
    <b>{item.title}</b>{item.place && `, ${item.place}`}<span>{item.dates}</span>
  </li>)}</ul>;
}

export function Internship() {
  const { t } = useLanguage();
  const details = internship(t);
  return <><ul className="dated"><li><b>{details.title}</b>, {details.place}<span>{details.dates}</span></li></ul>
    <p>{details.work}</p></>;
}

export function Experience() {
  const { t } = useLanguage();
  return <section className="experience" aria-labelledby="experience">
    <div><h2 id="experience" tabIndex={-1}>{t("Experience", "Expérience")}</h2><a href="/about/">{t("More about me", "En savoir plus sur moi")}</a></div>
    <ol className="timeline">
      {[...education(t), internship(t)].map(item => <li key={item.dates}>
        <span className="dates">{item.dates}</span>
        <div><h3>{item.title}</h3>{item.place && <p>{item.place}</p>}
          {"thesis" in item && item.thesis && <a href={item.thesis}>{t("My thesis on LASSO and Ridge", "Mon mémoire sur le LASSO et la régression Ridge")}</a>}
          {"work" in item && <p>{item.work}</p>}
        </div>
      </li>)}
    </ol>
  </section>;
}

export function Overview({ close }: { close(): void }) {
  const { language, t } = useLanguage();
  const program = education(t)[0];
  return <div className="overview">
    <div className="overview-bar">
      <span>{t("Quick overview ", "En bref ")}<small>{t("30 sec", "30 s")}</small></span>
      <button className="link" data-start="" onClick={close}><span aria-hidden="true">← </span>{t("Explore", "Explorer")}</button>
    </div>
    <div className="overview-body">
      <div>
        <h2>{site.name}</h2>
        <p>{t("Data scientist and econometrician.", "Data scientist et économètre.")}</p>
        <Availability />
        <p className="overview-study">{program.title}{t(" at ", " à l’")}{program.place}, {program.dates}.</p>
        <p>{t("Agricultural economics engineer by training.", "Ingénieur en économie agricole de formation.")}</p>
        <p className="stack">Python · SQL · R · dbt · PyTorch</p>
      </div>
      <div>
        <h3>{t("Selected projects", "Projets sélectionnés")}</h3>
        <ul>{projects.map(project => projectIn(project, language)).map(p => <li key={p.slug}>
          <a href={`/projects/${p.slug}/`}>{p.slug === "live-model" ? t("Lab transformer", "Transformer du labo") : p.shortTitle}
            {p.metric && <span className="metric">{p.metric}</span>}
          </a>
        </li>)}</ul>
        <p className="overview-note">{t("Elfy, my chat guide, has a 27.5M-parameter model I trained from scratch. It runs in your browser.", "Elfy, mon guide conversationnel, utilise un modèle de 27,5 millions de paramètres que j’ai entraîné de zéro. Il fonctionne dans votre navigateur.")}</p>
      </div>
    </div>
    <div className="overview-links">
      {contact.email && <a href={`mailto:${contact.email}`}>{contact.email}</a>}
      <a href={contact.linkedin}>LinkedIn</a><a href={contact.github}>GitHub</a>
    </div>
  </div>;
}
