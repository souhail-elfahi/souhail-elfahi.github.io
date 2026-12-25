import { createRoot, hydrateRoot } from "react-dom/client";
import "@fontsource-variable/newsreader/opsz.css";
import "@fontsource-variable/newsreader/opsz-italic.css";
import "./styles.css";
import App from "./ui/App";
import { archs, bySlug, modes, type Slug } from "./content";
import { parse } from "./nav";
import { live, set, setServerState } from "./store";

const page = parse(location.pathname), start = page in bySlug ? { page, inject: page as Slug } : { page };
setServerState(start);
live.still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const probe = () => { try { const c = document.createElement("canvas"), g = c.getContext("webgl2"); g?.getExtension("WEBGL_lose_context")?.loseContext(); return !!g; } catch { return false; } };
const root = document.getElementById("root")!;
if (root.firstElementChild) hydrateRoot(root, <App />); else createRoot(root).render(<App />); // the dev server sends an empty page
// ?arch=vision&mode=deep opens the lab in that state. ?shot= is used by tools/shots.mjs.
const q = new URLSearchParams(location.search), a = archs.find(x => x.id === q.get("arch")), m = modes.find(x => x.id === q.get("mode"));
if (q.has("shot")) document.documentElement.dataset.shot = q.get("shot")!;
if (a || m) set({ ...(a && { arch: a.id }), ...(m && { mode: m.id, ...(page === "home" && { inject: m.collection[0] }) }) });
if (!probe() || new URLSearchParams(location.search).has("nogl")) set({ webgl: false });
matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", () => location.reload());
if (location.pathname.startsWith("/projects/") && page === "home") document.getElementById("experiments")?.scrollIntoView();
