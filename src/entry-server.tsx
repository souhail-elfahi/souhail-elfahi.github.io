import { renderToString } from "react-dom/server";
import { find, missing, pages, schema } from "./routes.ts";
import { contact, site } from "./site.ts";
import App from "./ui/pages.tsx";
export const render = (path: string) => renderToString(<App page={path === missing.path ? missing : find(path)} />);
export { contact, missing, pages, schema, site };
