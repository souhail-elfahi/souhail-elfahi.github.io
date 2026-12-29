// Files in projects/ and notes/ are public. Files in drafts/ only load on the development server and never reach a build.
import type { Note, Project } from "./types.ts";
import type { Language } from "../ui/language.tsx";
type Module = { project?: Project; frenchProject?: Project; note?: Note };
const modules: Module[] = [
  ...Object.values(import.meta.glob<Module>("./projects/*.tsx", { eager: true })), ...Object.values(import.meta.glob<Module>("./notes/*.tsx", { eager: true })),
  ...(import.meta.env.DEV ? Object.values(import.meta.glob<Module>("./drafts/*.tsx", { eager: true })) : []),
];
export const projects = modules.flatMap(m => m.project ?? []).sort((a, b) => a.order - b.order);
const frenchProjects = new Map(modules.flatMap(m => m.frenchProject ? [[m.frenchProject.slug, m.frenchProject] as const] : []));
export const projectIn = (project: Project, language: Language) => language === "fr" ? frenchProjects.get(project.slug) ?? project : project;
export const notes = modules.flatMap(m => m.note ?? []).sort((a, b) => b.published.localeCompare(a.published));
for (const list of [projects, notes]) { const s = list.map(x => x.slug), twice = s.find((x, i) => s.indexOf(x) !== i); if (twice) throw new Error(`Two entries share the slug ${twice}`); }
