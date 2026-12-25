// Writes one complete HTML page per address, so the text works without JavaScript and links preview properly.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { render, slugs } from "../.ssr/entry-server.js";
const site = "https://souhail-elfahi.github.io", shell = readFileSync("dist/index.html", "utf8");
const home = "I build data models and check what they can't tell you. Steer a live transformer with your cursor and read five experiments in statistics, data engineering and machine learning.";
const about = "Souhail Elfahi will take no for an answer. Silence is another matter. Data scientist and machine learning enthusiast, Lille.";
const esc = s => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
const paths = ["/", "/projects/", "/about/", ...slugs.map(s => `/projects/${s}/`), "/404"];
for (const p of paths) {
  const r = render(p), d = esc(r.description ?? (p === "/about/" ? about : home)), t = esc(r.title);
  const own = `share-${p.split("/")[2]}.png`, img = `${site}/img/${p.split("/")[2] && existsSync(`dist/img/${own}`) ? own : "share.png"}`, url = site + (p === "/projects/" ? "/" : p);
  const head = `<title>${t}</title><meta name="description" content="${d}"><link rel="canonical" href="${url}"><meta property="og:title" content="${t}"><meta property="og:description" content="${d}"><meta property="og:type" content="website"><meta property="og:site_name" content="Souhail Elfahi"><meta property="og:url" content="${url}"><meta property="og:image" content="${img}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">${p === "/404" ? '<meta name="robots" content="noindex">' : ""}`;
  const html = shell.replace("<!--head-->", () => head).replace("<!--app-->", () => r.html).replace('data-page="home"', `data-page="${slugs.includes(r.page) ? "case" : r.page}"`);
  if (p === "/404") { writeFileSync("dist/404.html", html); continue; }
  mkdirSync(`dist${p}`, { recursive: true }); writeFileSync(`dist${p}index.html`, html);
}
writeFileSync("dist/sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.filter(p => p !== "/404" && p !== "/projects/").map(p => `<url><loc>${site}${p}</loc></url>`).join("")}</urlset>`);
writeFileSync("dist/robots.txt", `User-agent: *\nAllow: /\nSitemap: ${site}/sitemap.xml\n`);
rmSync(".ssr", { recursive: true });
console.log(paths.length, "pages");
