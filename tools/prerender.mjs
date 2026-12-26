// Writes one complete HTML page per address, so the text works without JavaScript and links preview properly.
// The address comes from src/site.ts. Usage: node tools/prerender.mjs [dist] [ssr folder]
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
const [out = "dist", ssr = ".ssr"] = process.argv.slice(2);
const { contact, missing, pages, render, schema, site } = await import(pathToFileURL(resolve(ssr, "entry-server.js")));
const shell = readFileSync(`${out}/index.html`, "utf8"), esc = s => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
if (/\/$/.test(site.origin) || !/^https:\/\//.test(site.origin)) throw new Error("site.origin must start with https:// and have no trailing slash");
for (const f of [...pages.map(p => p.share), ...contact.cv.map(c => c.file)]) if (!existsSync(out + f)) throw new Error(`Missing file: static${f}`);
const italic = '<link rel="preload" href="/fonts/newsreader-italic.woff2" as="font" type="font/woff2" crossorigin>';
for (const p of [...pages, missing]) {
  const url = site.origin + p.path, t = esc(p.title), d = esc(p.description), data = schema(p);
  const meta = p.index ? `<link rel="canonical" href="${url}"><meta property="og:type" content="website"><meta property="og:site_name" content="${esc(site.name)}"><meta property="og:url" content="${url}"><meta property="og:title" content="${t}"><meta property="og:description" content="${d}"><meta property="og:image" content="${site.origin}${p.share}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${t}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${t}"><meta name="twitter:description" content="${d}"><meta name="twitter:image" content="${site.origin}${p.share}">` : '<meta name="robots" content="noindex">';
  const head = `<title>${t}</title><meta name="description" content="${d}">${meta}${data ? `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>` : ""}${p.kind === "home" ? italic : ""}`;
  const html = shell.replace("<!--head-->", () => head).replace("<!--app-->", () => render(p.path));
  if (p.kind === "missing") { writeFileSync(`${out}/404.html`, html); continue; }
  mkdirSync(out + p.path, { recursive: true }); writeFileSync(`${out}${p.path}index.html`, html);
}
writeFileSync(`${out}/sitemap.xml`, `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${pages.map(p => `<url><loc>${site.origin}${p.path}</loc></url>`).join("")}</urlset>`);
writeFileSync(`${out}/robots.txt`, `User-agent: *\nAllow: /\nSitemap: ${site.origin}/sitemap.xml\n`);
rmSync(ssr, { recursive: true });
console.log(pages.length + 1, "pages");
