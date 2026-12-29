import { createRoot, hydrateRoot } from "react-dom/client";
import "./styles.css";
import "./rule.css";
import { read, write } from "./lab/state.ts";
import { find } from "./routes.ts";
import App from "./ui/pages.tsx";
import { LanguageProvider } from "./ui/language.tsx";

const page = find(location.pathname), root = document.getElementById("root")!;
const app = <LanguageProvider><App page={page} /></LanguageProvider>;
// Links shared before the lab had its own page: /?arch=vision&mode=deep. The mode has no equivalent.
if (page.kind === "home" && new URLSearchParams(location.search).has("arch")) location.replace(`/lab/${write(read(location.search))}`);
else if (root.firstElementChild) hydrateRoot(root, app); else createRoot(root).render(app); // the dev server sends an empty page
