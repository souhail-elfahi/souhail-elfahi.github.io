import { serve } from "./browser.mjs";

// Like Cloudflare, missing paths go to the prerendered 404, never the homepage.
const server = await serve("dist", 4186);
console.log(server.url);
