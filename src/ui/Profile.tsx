import { projects } from "../content/index.ts";
import { contact, site } from "../site.ts";

const education = [
  { dates: "2026–2027", title: "M2 Data Science for Economics", place: "Université de Lille" },
  { dates: "2025–2026", title: "M1 Applied Econometrics", place: "Université de Lille", thesis: "/projects/lasso-ridge/" },
  { dates: "2019–2025", title: "Agricultural Economics Engineer" },
];
const internship = {
  dates: "August 2024", title: "Data Analyst Intern, Société Générale Assurances", place: "Rabat",
  work: "I used Python to check that contract and claims records matched, then reported the monitoring indicators.",
};

export function Availability() {
  return <span className="availability">Open to opportunities</span>;
}

export function EducationList() {
  return <ul className="dated">{education.map(item => <li key={item.dates}>
    <b>{item.title}</b>{item.place && `, ${item.place}`}<span>{item.dates}</span>
  </li>)}</ul>;
}

export function Internship() {
  return <><ul className="dated"><li><b>{internship.title}</b>, {internship.place}<span>{internship.dates}</span></li></ul>
    <p>{internship.work}</p></>;
}

export function Experience() {
  return <section className="experience" aria-labelledby="experience">
    <div><h2 id="experience" tabIndex={-1}>Experience</h2><a href="/about/">More about me</a></div>
    <ol className="timeline">
      {[...education, internship].map(item => <li key={item.dates}>
        <span className="dates">{item.dates}</span>
        <div><h3>{item.title}</h3>{item.place && <p>{item.place}</p>}
          {"thesis" in item && item.thesis && <a href={item.thesis}>My thesis on LASSO and Ridge</a>}
          {"work" in item && <p>{item.work}</p>}
        </div>
      </li>)}
    </ol>
  </section>;
}

export function Overview({ close }: { close(): void }) {
  return <div className="overview">
    <div className="overview-bar">
      <span>Quick overview <small>30 sec</small></span>
      <button className="link" data-start="" onClick={close}><span aria-hidden="true">← </span>Explore</button>
    </div>
    <div className="overview-body">
      <div>
        <h2>{site.name}</h2>
        <p>Data scientist and econometrician.</p>
        <Availability />
        <p className="overview-study">{education[0].title} at {education[0].place}, {education[0].dates}.</p>
        <p>Agricultural economics engineer by training.</p>
        <p className="stack">Python · SQL · R · dbt · PyTorch</p>
      </div>
      <div>
        <h3>Selected projects</h3>
        <ul>{projects.map(p => <li key={p.slug}>
          <a href={`/projects/${p.slug}/`}>{p.slug === "live-model" ? "Lab transformer" : p.shortTitle}
            {p.metric && <span className="metric">{p.metric}</span>}
          </a>
        </li>)}</ul>
        <p className="overview-note">Elfy, my chat guide, has a 27.5M-parameter model I trained from scratch. It runs in your browser.</p>
      </div>
    </div>
    <div className="overview-links">
      {contact.email && <a href={`mailto:${contact.email}`}>{contact.email}</a>}
      <a href={contact.linkedin}>LinkedIn</a><a href={contact.github}>GitHub</a>
    </div>
  </div>;
}
