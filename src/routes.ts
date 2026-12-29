import { notes, projects } from "./content/index.ts";
import type { Note, Project } from "./content/types.ts";
import { contact, site } from "./site.ts";

export type Page = { path: string; title: string; description: string; share: string; index: boolean } & (
  { kind: "home" | "work" | "lab" | "about" | "notes" | "missing" } | { kind: "project"; project: Project } | { kind: "note"; note: Note });
const page = (p: Partial<Page> & { path: string; kind: Page["kind"] }): Page => ({ title: site.title, description: site.description, share: site.share, index: true, ...p }) as Page;
export const pages: Page[] = [
  page({ kind: "home", path: "/", title: `${site.name}, data scientist and econometrician`, description: "Data scientist and econometrician. Explore my projects in machine learning, econometrics and data engineering." }),
  page({ kind: "work", path: "/projects/", title: `Selected work | ${site.name}`, description: "Four projects in machine learning, econometrics and data engineering, each with its result, its key assumption and its code." }),
  page({ kind: "lab", path: "/lab/", title: `Lab: a transformer that does statistics | ${site.name}`, description: "Click points and a transformer in your browser predicts the curve without training on them, next to the exact Bayesian answer, ridge and lasso.", share: "/img/share-live-model.png" }),
  page({ kind: "about", path: "/about/", title: `About | ${site.name}`, description: "I came to machine learning through econometrics. Master's student in Data Science for Economics at Université de Lille." }),
  ...projects.map(project => page({ kind: "project", project, path: `/projects/${project.slug}/`, title: `${project.title} | ${site.name}`, description: project.description, share: project.share })),
  ...(notes.length ? [page({ kind: "notes", path: "/notes/", title: `Notes | ${site.name}`, description: "Technical notes." })] : []),
  ...notes.map(note => page({ kind: "note", note, path: `/notes/${note.slug}/`, title: `${note.title} | ${site.name}`, description: note.description })),
];
export const missing = page({ kind: "missing", path: "/404", title: `Page not found | ${site.name}`, index: false });
export const find = (path: string): Page => { const p = path.replace(/index\.html$/, "").replace(/\/?$/, "/"); return pages.find(x => x.path === p) ?? missing; };

/** Structured data: only what the page itself says. */
export function schema(p: Page): object | null {
  const me = { "@type": "Person", name: site.name, url: `${site.origin}/`, sameAs: [contact.github, contact.linkedin] };
  const affiliated = { ...me, affiliation: { "@type": "CollegeOrUniversity", name: "Université de Lille" } };
  if (p.kind === "home" || p.kind === "about") return { "@context": "https://schema.org", "@type": "ProfilePage", url: site.origin + p.path, mainEntity: p.kind === "home" ? { ...me, jobTitle: ["Data scientist", "Econometrician"] } : affiliated };
  if (p.kind === "project") return { "@context": "https://schema.org", "@type": "CreativeWork", name: p.project.title, description: p.project.description, url: site.origin + p.path, author: affiliated, isBasedOn: p.project.github };
  if (p.kind === "note") return { "@context": "https://schema.org", "@type": "TechArticle", headline: p.note.title, datePublished: p.note.published, dateModified: p.note.updated ?? p.note.published, url: site.origin + p.path, author: affiliated };
  return null;
}
