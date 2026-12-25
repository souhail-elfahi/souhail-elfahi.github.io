import { renderToString } from "react-dom/server";
import App from "./ui/App";
import { bySlug, projects, type Slug } from "./content";
import { parse, titleOf } from "./nav";
import { setServerState } from "./store";
export function render(path: string) {
  const page = parse(path);
  setServerState(page in bySlug ? { page, inject: page as Slug } : { page });
  return { html: renderToString(<App />), title: titleOf(page), description: page in bySlug ? bySlug[page as Slug].description : null, page };
}
export const slugs = projects.map(p => p.slug);
