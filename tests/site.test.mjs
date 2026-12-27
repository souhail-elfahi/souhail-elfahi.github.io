// The built pages as files: text, metadata, links, privacy. Run after `npm run build`: node --test tests/site.test.mjs
import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { test } from "node:test";
import { classify } from "../src/lib/dedup.js";
const origin = "https://souhailelfahi.com", order = [["live-model", "Inside a transformer running in your browser", "005"], ["fremtpl2-insurance", "Pricing 678,013 car insurance policies", "003"], ["lasso-ridge", "Why cross-validated LASSO misses the true model", "001"], ["stagehunt", "StageHunt, an internship search pipeline", "002"]];
const paths = ["/", "/projects/", "/lab/", "/about/", ...order.map(o => `/projects/${o[0]}/`)], html = p => readFileSync(`dist${p === "/404" ? "/404.html" : `${p}index.html`}`, "utf8");
const approvedEmail = "souhailelfahi@gmail.com";
const text = h => h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, " ").replace(/<!--.*?-->/g, "").replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/\s+/g, " ");
const get = (h, re) => h.match(re)?.[1], walk = d => readdirSync(d).flatMap(f => statSync(`${d}/${f}`).isDirectory() ? walk(`${d}/${f}`) : [`${d}/${f}`]);

test("every address has its own title, description, canonical link and preview", () => {
  const titles = new Set(), descriptions = new Set();
  for (const p of paths) {
    const h = html(p), image = get(h, /og:image" content="([^"]+)/); titles.add(get(h, /<title>([^<]+)/)); descriptions.add(get(h, /name="description" content="([^"]+)/));
    assert.equal(get(h, /rel="canonical" href="([^"]+)/), origin + p); assert.equal(get(h, /og:url" content="([^"]+)/), origin + p); assert.ok(image.startsWith(origin)); assert.equal(get(h, /twitter:image" content="([^"]+)/), image);
    const png = readFileSync(`dist${image.slice(origin.length)}`); assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630]);
    assert.equal((h.match(/<h1[\s>]/g) ?? []).length, 1, p); assert.equal((h.match(/<main[\s>]/g) ?? []).length, 1); assert.match(h, /<html lang="en">/); assert.ok(h.includes('id="contact"'));
    const levels = [...h.matchAll(/<h([1-6])[\s>]/g)].map(m => +m[1]); levels.forEach((l, i) => assert.ok(!i || l <= levels[i - 1] + 1, `${p} skips from h${levels[i - 1]} to h${l}`));
    const ids = [...h.matchAll(/ id="([^"]+)"/g)].map(m => m[1]); assert.equal(new Set(ids).size, ids.length, `${p} has a repeated id`);
  }
  assert.equal(titles.size, paths.length); assert.equal(descriptions.size, paths.length);
  assert.deepEqual([...readFileSync("dist/sitemap.xml", "utf8").matchAll(/<loc>([^<]+)/g)].map(m => m[1]).sort(), paths.map(p => origin + p).sort());
  assert.match(readFileSync("dist/robots.txt", "utf8"), /Sitemap: https:\/\/souhailelfahi\.com\/sitemap\.xml/); assert.match(html("/404"), /noindex/);
});
test("the four projects are listed in order, with their figure, limit and links, without JavaScript", () => {
  for (const p of ["/", "/projects/"]) {
    const items = html(p).split('<ol class="index">')[1].split('<div class="say">').slice(1); assert.equal(items.length, order.length);
    order.forEach(([slug, title, id], i) => { const t = text(items[i]); assert.ok(items[i].includes(`href="/projects/${slug}/"`)); assert.ok(t.includes(title)); assert.ok(t.includes(id)); assert.match(items[i], /<figure/); assert.match(t, /Key assumption|Main limit/); assert.match(items[i], /href="https:\/\/github\.com\/souhail-elfahi\//); });
  }
  order.forEach(([slug], i) => assert.ok(html(`/projects/${slug}/`).split('class="next"')[1].startsWith(` href="/projects/${order[(i + 1) % order.length][0]}/"`)));
});
test("the lab has a labelled static example without JavaScript", () => {
  const s = html("/lab/").match(/<noscript>([\s\S]*?)<\/noscript>/)[1], t = text(s); assert.match(t, /Static example/); assert.match(t, /99\.945%/); assert.match(t, /ridge/); assert.match(t, /73\.2%/); assert.doesNotMatch(s, /<button|<input/);
  for (const p of paths) assert.doesNotMatch(text(html(p)), /\bNaN\b|undefined|0\/–/);
});
test("internal links and files exist, and no page asks for a missing one", () => {
  for (const p of [...paths, "/404"]) for (const [, u] of html(p).matchAll(/(?:href|src|srcSet|srcset)="(\/[^"#?]*)/g)) if (!["/fremtpl2-insurance/"].includes(u)) assert.ok(existsSync(`dist${u}`), `${p} -> ${u}`);
});
test("nothing private, outdated or unapproved is published", () => {
  for(const path of ["projects/pay-gap", "pay-gap-signal-or-noise", "img/share-pay-gap.png"])
    assert.equal(existsSync("dist/"+path),false,path);
  const files = walk("dist").filter(f => /\.(html|js|css|xml|txt|svg)$/.test(f)).map(f => [f, readFileSync(f, "utf8")]);
  for (const [f,s] of files) assert.doesNotMatch(s,/pay[-_ ]?gap|gender pay|lkhelsa/i,f);
  for (const [f, s] of files) {
    const remaining = s.replace(/(?:mailto:)?(?<![\w.+%@-])souhailelfahi@gmail\.com(?![\w.+%@-])/g, "");
    assert.doesNotMatch(remaining, /mailto:[a-z0-9]|@gmail|refusal is an answer|Following up once|In the other modes/i, f);
  }
  const css = files.filter(([f]) => f.endsWith(".css")).map(f => f[1]).join() + walk("src").filter(f => /\.(tsx?|css)$/.test(f)).map(f => readFileSync(f, "utf8")).join();
  for (const [, h] of css.matchAll(/#([0-9a-f]{6})\b/gi)) { const [r, g, b] = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); assert.ok(!(r > 120 && r > g * 1.6 && r > b * 1.6), `red: #${h}`); }
  assert.ok(!existsSync("dist/CNAME")); assert.ok(!existsSync("static/CNAME"));
});
test("the home page preserves playful chat alongside project evidence and the dated timeline", () => {
  const home = html("/");
  assert.match(home, /class="chip"[^>]*>Surprise me</);
  assert.match(home, /Why hire him\?/);
  assert.match(home, /Open to opportunities/);
  assert.match(home, /id="experience"/);
  assert.doesNotMatch(home, /Lille, France/);
  assert.match(text(home), /M2 Data Science for Economics.*Université de Lille.*M1 Applied Econometrics.*August 2024.*Société Générale Assurances/);
  assert.deepEqual([...home.matchAll(/<p class="metric">([^<]+)<\/p>/g)].map(m=>m[1]),
    ["35,264 parameters", "9,658 claims without amounts", "5,600 simulated samples", "Scheduled every 3 hours"]);
});
test("contact details and the address come from one file", () => {
  for (const p of [...paths, "/404"]) {
    const h = html(p);
    assert.ok(h.includes(`<a href="mailto:${approvedEmail}">${approvedEmail}</a>`), p);
    assert.match(h, /Copy address/);
    assert.doesNotMatch(h, /View CV|download=/);
  }
  assert.match(html("/"), /Contact me/);
  const o = { stdio: "pipe" };
  execSync("npx vite build -c tests/fixtures/vite.config.ts", o); execSync("npx vite build -c tests/fixtures/vite.config.ts --ssr src/entry-server.tsx --outDir .qa-dist/ssr --emptyOutDir false", o);
  writeFileSync(".qa-dist/robots.txt", ""); execSync("node tools/prerender.mjs .qa-dist .qa-dist/ssr", o);
  const h = readFileSync(".qa-dist/index.html", "utf8"), all = walk(".qa-dist").filter(f => /\.(html|xml|txt)$/.test(f)).map(f => readFileSync(f, "utf8")).join();
  assert.match(h, /mailto:hello@example\.com/); assert.match(h, /Copy address/); assert.match(h, /View CV/); assert.match(h, /download="example-cv\.pdf"/); assert.doesNotMatch(h, /Lille, France/);
  assert.ok(!all.includes(approvedEmail));
  assert.match(h, /rel="canonical" href="https:\/\/www\.example\.com\/"/); assert.equal((all.match(/souhailelfahi\.com(?!<|"|\/tree|\/blob)/g) ?? []).length, 0);
});
test("StageHunt presets keep their verdicts", async () => {
  const src = readFileSync("src/ui/demos.tsx", "utf8"), presets = [...src.matchAll(/v: (\["[^\]]+\])/g)].map(m => JSON.parse(m[1]));
  assert.deepEqual(presets.map(v => classify({ title: v[0], company: v[1], city: v[2], site: "linkedin" }, { title: v[3], company: v[4], city: v[5], site: "indeed" }, +v[6])).map(r => [r.verdict, r.why]), [["merge", "title"], ["twin", "company"], ["merge", "similar"], [null, "generic"]]);
});
