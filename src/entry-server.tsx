import { renderToString } from "react-dom/server";
import { find, missing, pages, schema } from "./routes.ts";
import { contact, site } from "./site.ts";
import App from "./ui/pages.tsx";
import { LanguageProvider } from "./ui/language.tsx";
export const render = (path: string) => renderToString(<LanguageProvider><App page={path === missing.path ? missing : find(path)} /></LanguageProvider>);
export { contact, missing, pages, schema, site };
