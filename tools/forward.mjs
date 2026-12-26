// The old address, souhail-elfahi.github.io, only sends people on to souhailelfahi.com.
// Runs in the GitHub Pages workflow after the build: every page becomes a forward to the same address.
import { readdirSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { site } from "../src/site.ts";

const walk = dir => readdirSync(dir, { withFileTypes: true }).flatMap(f => f.isDirectory() ? walk(join(dir, f.name)) : [join(dir, f.name)]);
for (const file of walk("dist").filter(f => f.endsWith(".html"))) {
  const path = relative("dist", file).split(sep).join("/").replace(/index\.html$/, ""), to = `${site.origin}/${path === "404.html" ? "" : path}`;
  writeFileSync(file, `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${site.name} has moved</title>
<link rel="canonical" href="${to}">
<script>location.replace("${site.origin}" + location.pathname + location.search + location.hash)</script>
<noscript><meta http-equiv="refresh" content="0; url=${to}"></noscript>
</head><body><p>This site is now at <a href="${to}">${to}</a>.</p></body></html>
`);
}
console.log("old address now forwards to", site.origin);
