// The built site in a real browser. Needs Edge or Chrome (or BROWSER_PATH). Run after `npm run build`: npm run test:browser
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { after, before, describe, test } from "node:test";
import { launch, serve, wait } from "../tools/browser.mjs";
const cases = ["live-model", "fremtpl2-insurance", "lasso-ridge", "stagehunt"], routes = ["/", "/projects/", "/lab/", "/about/", ...cases.map(c => `/projects/${c}/`)];
const status = "document.querySelector('.stage')?.dataset.status", live = `${status}==='live'`, path = "location.pathname+location.search+location.hash";
const known = l => l.includes("THREE.Clock"); // comes from @react-three/fiber itself, see docs/qa-report.md
let server;
before(async () => { server = await serve("dist"); });
after(() => server.close());
const problems = p => [...p.log.filter(l => !known(l)), ...p.bad];
/** A fresh browser for each test. Fails if the console shows anything unexpected. */
const it = (name, run, { gpu, noise = false, chooseLanguage = false } = {}) => test(name, async () => {
  const p = await launch({ gpu });
  try {
    if (!chooseLanguage) await p.send("Page.addScriptToEvaluateOnNewDocument", { source: `if (location.protocol === "http:") localStorage.setItem("portfolio-language", "en");` });
    await p.size(1440, 900);
    await run(p, u => p.goto(server.url + u, 250));
    if (!noise) assert.deepEqual(problems(p), []);
  } finally { await p.close(); }
});
const press = async (p, selector) => { const c = await p.center(selector); await p.click(c.x, c.y); };
/** Moves a native slider with real key presses. */
const slide = async (p, selector, key, times = 1) => { await p.js(`document.querySelector(${JSON.stringify(selector)}).focus()`); for (let i = 0; i < times; i++) await p.key(key); await wait(80); };
const text = (p, s) => p.js(`document.querySelector(${JSON.stringify(s)})?.textContent`);
const button = (p, label) => p.js(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.textContent===${JSON.stringify(label)});b.focus();b.click()})()`);

const flat = { gpu: false };
it("the language menu works on first entry, localizes deep links, and remembers switches", async (p, go) => {
  await p.media({ "prefers-reduced-motion": "reduce" });
  await p.size(320, 640, true);
  await go("/projects/fremtpl2-insurance/");
  assert.ok(await p.until("document.querySelector('.language-dialog').open"));
  assert.equal(await text(p, ".language-dialog h2 [lang=fr]"), "Choisissez votre langue");
  assert.ok(await p.js("document.querySelector('.language-dialog').contains(document.activeElement)"));
  await p.key("Tab");
  assert.equal(await p.js("document.activeElement.lang"), "fr");
  await p.key("Enter");
  assert.ok(await p.until("document.documentElement.lang === 'fr' && !document.querySelector('.language-dialog').open"));
  assert.match(await text(p, "main h1"), /contrats d’assurance automobile/);
  assert.match(await text(p, ".demo label"), /sinistre sans montant/);
  assert.ok(await p.js("document.activeElement.matches('.language-trigger')"));

  for (const [url, expected] of [
    ["/", /Souhail Elfahi/],
    ["/about/", /L’économétrie m’a mené/],
    ["/projects/stagehunt/", /recherche de stages/],
    ["/projects/lasso-ridge/", /validation croisée/],
    ["/projects/live-model/", /statistiques/],
    ["/lab/?view=diffusion", /Ajouter du bruit/],
  ]) {
    await go(url);
    assert.ok(await p.until("document.documentElement.lang === 'fr'"));
    assert.match(await text(p, "main h1"), expected);
    assert.equal(await p.js("document.querySelector('.language-dialog').open"), false);
    assert.ok(await p.js("document.documentElement.scrollWidth <= document.documentElement.clientWidth"), url);
  }
  await press(p, ".language-trigger");
  assert.ok(await p.until("document.querySelector('.language-dialog').open"));
  await p.key("Escape");
  assert.ok(await p.until("!document.querySelector('.language-dialog').open && document.activeElement.matches('.language-trigger')"));
  assert.equal(await p.js("document.documentElement.lang"), "fr");
  await press(p, ".language-trigger");
  await button(p, "English");
  assert.ok(await p.until("document.documentElement.lang === 'en' && !document.querySelector('.language-dialog').open"));
  await go("/about/");
  assert.match(await text(p, "main h1"), /through econometrics/);
  assert.equal(await p.js("document.querySelector('.language-dialog').open"), false);
}, { ...flat, chooseLanguage: true });

const challenge = "[...document.querySelectorAll('.slots input')].map(e=>e.value).join('')";
const output = "document.querySelector('.predictions')?.textContent";
const trained = "document.querySelector('.rule-score b')?.dataset.complete==='true'";
const steps = "document.querySelector('.play progress')?.value";
const ready = "document.querySelector('.teach .solid')?.disabled===false";
describe("pages", { concurrency: 3 }, () => { // without 3D, so they can share the machine
  it("four paper challenges, reset, keyboard page turns and restored focus", async (p,go) => {
    await p.media({"prefers-reduced-motion":"reduce"});
    await go("/projects/live-model/");
    await press(p,".napkin-trigger");
    assert.ok(await p.until("document.querySelector('.idea svg')"));
    await press(p,".paper-tabs button:nth-of-type(2)");
    const outcome = () => text(p,".finding strong");
    assert.ok(await p.until("document.querySelector('.paper-slider input')"));
    const first=await outcome();
    await slide(p,".paper-slider input","End");
    assert.notEqual(await outcome(),first);
    await button(p,"Reset");
    assert.ok(await p.until(`document.querySelector('.finding strong').textContent===${JSON.stringify(first)}`));
    await p.key("ArrowRight"); await wait(70);
    await press(p,".paper-switch button:last-child");
    assert.match(await outcome(),/4.4×/);
    await p.key("ArrowRight"); await wait(70);
    const base=parseInt(await outcome());
    await press(p,".paper-switch button:last-child");
    assert.ok(parseInt(await outcome())>base);
    await p.key("ArrowRight"); await wait(80);
    await slide(p,".paper-slider input","End");
    assert.match(await outcome(),/Two offers/);
    await p.key("Escape");
    assert.ok(await p.until("!document.querySelector('dialog[open]') && document.activeElement.matches('.napkin-trigger')"));
    await go("/projects/stagehunt/"); await press(p,"[data-challenge=stagehunt]");
    assert.ok(await p.until("document.querySelector('.finding strong').textContent==='One offer'"));
  },flat);
  it("the napkin lands on the napkin last asked for, and explains each project before the dare",async(p,go)=>{
    await go("/about/");
    await press(p,".napkin-trigger");
    assert.ok(await p.until("document.querySelector('.paper')"));
    const slug="document.querySelector('.paper').dataset.slug", order=["live-model","fremtpl2-insurance","lasso-ridge","stagehunt"];
    for(let i=0;i<7;i++) await p.js("document.querySelector('[aria-label=\\'Next project\\']').click()");
    for(let i=0;i<2;i++) await p.js("document.querySelector('[aria-label=\\'Previous project\\']').click()");
    assert.equal(await p.js(slug),order[(7-2)%4]);
    assert.ok(await p.until("!document.querySelector('.paper').style.opacity && !('blank' in document.querySelector('.paper').dataset)"));
    for(let i=0;i<4;i++){
      assert.equal(await p.js("document.querySelectorAll('.idea dt').length"),3);
      assert.ok(await p.js("document.querySelector('.idea svg').getAttribute('aria-label').length>40"));
      await p.js("document.querySelector('[aria-label=\\'Next project\\']').click()");
    }
    await p.media({"prefers-reduced-motion":"reduce"});
    await p.key("Escape");
    assert.ok(await p.until("!document.querySelector('dialog[open]')"));
    await press(p,".napkin-trigger");
    assert.ok(await p.until("document.querySelector('.paper')"));
    await p.js("document.querySelector('[aria-label=\\'Next project\\']').click()");
    assert.equal(await p.js("document.querySelectorAll('.fold-canvas').length"),0);
  },flat);
  it("a company that differs gets both rows kept and flagged",async(p,go)=>{
    await go("/projects/stagehunt/"); await press(p,"[data-challenge=stagehunt]");
    assert.ok(await p.until("document.querySelector('.paper-pair')"));
    await button(p,"Globex");
    assert.ok(await p.until("document.querySelector('.finding strong').textContent==='Two offers, flagged'"));
  },flat);
  it("commands run a bounded simulation and open the notebook when typed",async(p,go)=>{
    await go("/about/");
    await p.key("k",2);
    assert.ok(await p.until("document.activeElement.matches('.query input')"));
    const enter=async text=>{
      await p.js("document.querySelector('.query input').select()");
      await p.send("Input.insertText",{text}); await wait(80); await p.key("Enter");await wait(70);
    };
    await enter("simulate coin --flips 100001");
    assert.ok(!await p.js("document.querySelector('.flips')"));
    await enter("simulate coin --flips 1000");
    assert.match(await text(p,".flips"),/1,000 flips/);
    await enter("break stagehunt");
    assert.ok(await p.until("document.querySelector('.finding')?.textContent.includes('One offer')"));
    await p.key("Escape");
  },flat);
  it("touch and reduced motion keep the sculptures and notes accessible without WebGL",async(p,go)=>{
    await p.size(320,640,true);
    await p.media({"prefers-reduced-motion":"reduce"});
    await go("/");
    const tap=async s=>{const c=await p.center(s);await p.tap(c.x,c.y);await wait(100)};
    await tap(".plates>button:nth-of-type(3)");
    assert.ok(await p.until("document.querySelector('.object svg') && !document.querySelector('.object canvas')"));
    assert.match(await text(p,".gallery figcaption"),/unit surfaces/);
    await tap(".plates .try-break");
    for(let i=0;i<cases.length;i++){
      assert.ok(await p.js("document.querySelector('.studio').scrollWidth<=document.querySelector('.studio').clientWidth"));
      await tap("[aria-label='Next project']");
    }
    await tap("[aria-label='Close notebook']");
    assert.ok(!await p.js("document.querySelector('dialog[open]')"));
  },{...flat,noise:true});
  it("rule and passage workers pause independently, preserve their inputs and cancel stale work on reset", async (p, go) => {
    await go("/lab/?view=train");
    assert.ok(await p.until(ready));
    assert.equal(await p.js(challenge), "ABED");
    assert.equal(await p.js(output), "|||B");
    await p.js("document.querySelector('.slots input').focus()");
    await p.send("Input.insertText", { text: "cafe" });
    assert.ok(await p.until(challenge + "==='CAFE' && document.querySelector('.pool').textContent.includes('Training pool')"));
    await button(p, "Another unseen");
    assert.ok(await p.until(ready + " && document.querySelector('.pool').textContent.includes('Reserved')"));
    const secret = await p.js(challenge);
    await button(p, "Teach it"); assert.ok(await p.until(steps + ">5"));
    await button(p, "Memorize text"); assert.ok(await p.until("document.querySelector('.train:not([hidden]) .wrote span')"));
    assert.ok(await p.until("document.querySelector('.teach .solid').textContent==='Resume'"));
    const stopped = await p.js(steps);
    await p.js("document.querySelector('#yours').select()"); await p.send("Input.insertText", { text: "A separate passage to memorize." });
    await wait(800);
    assert.equal(await p.js(steps), stopped);
    await button(p, "Learn a rule"); assert.ok(await p.until(ready));
    assert.equal(await p.js(challenge), secret); assert.equal(await p.js(steps), stopped);
    await button(p, "Resume"); assert.ok(await p.until(steps + ">" + stopped));
    await button(p, "Pause"); assert.ok(await p.until("document.querySelector('.teach .solid').textContent==='Resume'"));
    await button(p, "Start fresh"); assert.ok(await p.until(ready));
    await wait(250);
    assert.equal(await p.js(output), "|||B"); assert.equal(await p.js(steps), undefined);
    await button(p, "Memorize text"); assert.equal(await p.js("document.querySelector('#yours').value"), "A separate passage to memorize.");
    assert.equal(await text(p, ".meter div:nth-child(2) dd"), "0");
  }, flat);
  it("the compact 2D view, custom permutation and held-out results work by touch and keyboard with reduced motion", async (p, go) => {
    await p.size(390, 844, true); await p.media({ "prefers-reduced-motion": "reduce" });
    await go("/lab/?view=train"); assert.ok(await p.until(ready + " && " + status + "==='failed'"));
    const key = await p.center(".alphabet button:nth-child(8)"); await p.tap(key.x, key.y);
    assert.ok(await p.until(challenge + "==='HBED'"));
    await p.js("document.querySelector('.rule-editor summary').focus()"); await p.key("Enter"); await p.key("Tab");
    await p.key("Enter"); await p.key("Tab"); await p.key("Enter");
    assert.equal(await text(p, ".permutation"), "3421");
    await button(p, "Start fresh with this rule"); assert.ok(await p.until(ready));
    assert.match(await text(p, ".examples"), /3 4 2 1/);
    await p.js("document.querySelector('.teach .solid').focus()"); await p.key("Enter");
    assert.ok(await p.until("document.querySelector('.rule-score b')", 60000));
    assert.doesNotMatch(await p.js(output), /·/);
    assert.ok(await p.until(trained, 30000));
    const [hits, total] = (await text(p, ".rule-score b")).split(" / ").map(Number);
    assert.ok(total > 0 && hits / total >= .95);
    const input = await p.js(challenge);
    assert.equal(await p.js(output), input[2] + input[3] + input[1] + input[0]);
    for (const width of [390, 320]) {
      await p.size(width, 844, true);
      assert.ok(await p.js("document.documentElement.scrollWidth<=innerWidth && document.querySelector('.trace').offsetHeight>0"));
    }
    await button(p, "Switch attention off"); assert.ok(await p.until("document.querySelector('.rule-score b').dataset.complete==='false'"));
    await button(p, "Start fresh"); assert.ok(await p.until(ready)); await wait(650);
    assert.ok(await p.js("!document.querySelector('.rule-score') && !document.querySelector('.play progress')"));
  }, flat);
  it("Projects moves focus to a visible heading, and Tab enters the projects", async (p, go) => {
    for (const from of ["/about/", "/projects/lasso-ridge/", "/"]) {
      await go(from); await press(p, "header nav.wide a"); assert.ok(await p.until(`${path}==='/#experiments'&&document.activeElement?.id==='experiments'`), from); await wait(500);
      const [top, bar] = await p.js("[document.getElementById('experiments').getBoundingClientRect().top,document.querySelector('header.top').getBoundingClientRect().bottom]"); assert.ok(top >= Math.max(0, bar) && top < 500, `heading at ${top}, header ends at ${bar}`);
      await p.key("Tab");
      assert.ok(await p.js("document.activeElement.matches('#gallery .plates > button:first-of-type')"));
      assert.match(await p.js("document.activeElement.textContent"), /Live transformer/);
      await p.key("Tab"); await p.key("Enter");
      assert.equal(await p.js("document.querySelector('.plates a').getAttribute('href')"), "#work-fremtpl2-insurance");
      await p.js("document.querySelector('.plates a').click()");
      assert.ok(await p.until("document.activeElement.id==='work-fremtpl2-insurance'"));
      await p.key("Tab"); assert.equal(await p.js("document.activeElement.getAttribute('href')"), "/projects/fremtpl2-insurance/");
    }
  }, flat);
  it("a second click right after the first one wins", async (p, go) => {
    for (const gap of [0, 40, 150]) {
      await go("/projects/"); await p.js(`document.querySelector('ol.index a[href="/projects/live-model/"]').click()`); await wait(gap);
      await p.js(`document.querySelector('header nav.wide a[href="/about/"]').click()`); assert.ok(await p.until("location.pathname==='/about/'&&document.readyState==='complete'"), `gap ${gap}`); await wait(400); assert.equal(await p.js("location.pathname"), "/about/");
    }
  }, flat);
  it("Back and Forward restore the page, its scroll position and its metadata", async (p, go) => {
    await go("/projects/"); await p.js("scrollTo({top:1500,behavior:'instant'})"); await wait(200);
    await p.js(`document.querySelector('ol.index a[href="/projects/lasso-ridge/"]').click()`); assert.ok(await p.until("location.pathname==='/projects/lasso-ridge/'&&document.readyState==='complete'")); await wait(300);
    assert.deepEqual(await p.js("[document.title,document.querySelector('link[rel=canonical]').href,scrollY]"), ["Why cross-validated LASSO misses the true model | Souhail Elfahi", "https://souhailelfahi.com/projects/lasso-ridge/", 0]);
    await p.js("history.back()"); assert.ok(await p.until("location.pathname==='/projects/'&&Math.abs(scrollY-1500)<40")); assert.match(await p.js("document.querySelector('link[rel=canonical]').href"), /\/projects\/$/);
    await p.js("history.forward()"); assert.ok(await p.until("location.pathname==='/projects/lasso-ridge/'"));
  }, flat);
  it("deep links open at their section and unknown addresses get the 404 page", async (p, go) => {
    await go("/about/#contact"); assert.ok(await p.js("document.getElementById('contact').getBoundingClientRect().top<innerHeight"));
    await go("/projects/nothing-here/"); assert.equal(await text(p, "h1"), "Page not found"); assert.ok(await p.js("document.querySelector('main a[href=\"/projects/\"]')!==null"));
  }, { ...flat, noise: true });
  it("the phone menu works by touch and keyboard", async (p, go) => {
    await p.size(390, 844, true); await go("/about/"); const menu = "document.querySelector('header details').open", c = await p.center("header summary");
    await p.tap(c.x, c.y); assert.ok(await p.until(menu)); await p.key("Escape"); assert.ok(!await p.js(menu)); assert.equal(await p.js("document.activeElement.tagName"), "SUMMARY");
    await p.key("Enter"); assert.ok(await p.until(menu)); await p.key("Tab"); assert.equal(await p.js("document.activeElement.textContent"), "Projects"); await p.tap(195, 700); assert.ok(await p.until(`!${menu}`));
    await p.key("Enter"); await p.js("document.querySelector('header summary').click()"); const lab = await p.center("header details a[href='/lab/']"); if (await p.js(menu)) { await p.tap(lab.x, lab.y); assert.ok(await p.until("location.pathname==='/lab/'")); }
    assert.ok(await p.js("[...document.querySelectorAll('header nav.narrow>a, .language-trigger')].filter(a=>a.getClientRects().length).every(a=>a.getBoundingClientRect().height>=44)"));
  }, flat);
  it("Quick overview preserves Elfy, the draft and keyboard focus", async (p, go) => {
    await go("/");
    await press(p, ".ideas .chip");
    assert.ok(await p.until("document.querySelectorAll('.theirs a').length===2"));
    await p.js("document.querySelector('.composer input').focus()");
    await p.send("Input.insertText", {text:"Tell me more"});
    assert.ok(await p.js("document.querySelector('.hero .id').inert"), "the page behind the full-screen chat is out of reach");
    await p.key("Escape"); assert.ok(await p.until("!document.querySelector('.elfy[data-full]')&&!document.activeViewTransition", 2000), "the closing animation ends by itself");
    await p.js("document.querySelector('.overview-trigger').focus()");
    await p.key("Enter");
    assert.ok(await p.until("document.activeElement.matches('.overview-bar button')"));
    assert.deepEqual(await p.js("[...document.querySelectorAll('.overview-body li a')].map(a=>a.pathname)"),cases.map(s=>"/projects/"+s+"/"));
    assert.equal(await p.js("document.querySelector('.overview-links a').protocol"),"mailto:");
    await p.key("Escape");
    assert.ok(await p.until("!document.querySelector('dialog[open]')&&document.activeElement.matches('.overview-trigger')"));
    assert.equal(await p.js("document.querySelector('.composer input').value"), "Tell me more");
    assert.equal(await p.js("document.querySelectorAll('.turn').length"), 1);
    await press(p, "nav.wide [href='#experience']");
    assert.ok(await p.until("document.activeElement.id==='experience'"));
    assert.ok(await p.until("parseFloat(getComputedStyle(document.querySelector('.timeline li')).getPropertyValue('--draw'))>.95"));
  }, { ...flat, noise: true });
  it("Elfy’s question row reveals clipped suggestions and keeps keyboard focus", async (p, go) => {
    await p.media({"prefers-reduced-motion":"reduce"});
    await p.size(320,640,true);
    await go("/");
    assert.ok(await p.until("document.querySelector('.idea-strip .later')"));
    await p.js("document.querySelector('.idea-strip .later').focus()");
    await p.key("Enter");
    assert.ok(await p.until("document.querySelector('.ideas').scrollLeft>0 && document.activeElement.matches('.ideas .chip') && document.querySelector('.idea-strip .earlier')"));
    await press(p,".idea-strip .earlier");
    assert.ok(await p.until("document.querySelector('.ideas').scrollLeft===0 && !document.querySelector('.idea-strip .earlier')"));
    await press(p,".ideas .chip");
    assert.ok(await p.until("document.querySelector('.theirs a')"));
    assert.match(await text(p,".theirs"),/9,658/);
  }, { ...flat, noise: true });
  it("the overview scrolls on small screens, and the static timeline remains visible", async (p, go) => {
    await p.media({"prefers-reduced-motion":"reduce"});
    await p.size(320,568,true);
    await go("/");
    for (const selector of [".overview-trigger", ".overview-bar button", "nav.narrow summary", "nav.narrow [href='#experience']"]) {
      const {x,y} = await p.center(selector);
      await p.tap(x,y);
      await wait(120);
      if (selector === ".overview-trigger") {
        assert.ok(await p.js("document.querySelector('dialog[open]').scrollWidth<=document.querySelector('dialog').clientWidth"));
        await p.js("document.querySelector('dialog').scrollTop=1e5");
        assert.ok(await p.js("document.querySelector('dialog').scrollTop>0 && document.querySelector('.overview-bar button').getBoundingClientRect().top>=0"));
      }
    }
    assert.ok(await p.until("location.hash==='#experience'&&!document.querySelector('dialog[open]')"));
    assert.equal(await p.js("getComputedStyle(document.querySelector('.timeline li'),'::before').transform"),"matrix(1, 0, 0, 1, 0, 0)");
  }, { ...flat, noise: true });
  it("the skip link is first and leads to the content", async (p, go) => {
    await go("/projects/lasso-ridge/"); await p.key("Tab"); assert.equal(await p.js("document.activeElement.textContent"), "Skip to content"); assert.ok(await p.js("document.activeElement.getBoundingClientRect().top>=0")); await p.key("Enter"); await wait(150); assert.equal(await p.js("document.activeElement.id"), "main");
  }, flat);
  it("points can be moved and removed with the keyboard alone", async (p, go) => {
    await go("/lab/"); assert.ok(await p.until("document.querySelector('.points figcaption')"));
    const before = await text(p, ".points figcaption"); await p.js("document.querySelector('.plane circle').focus()"); for (let i = 0; i < 6; i++) await p.key("ArrowUp"); await wait(200); assert.notEqual(await text(p, ".points figcaption"), before);
    await p.js("document.querySelector('.plane circle').focus()"); await p.js("document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:'Delete',bubbles:true}))"); await wait(100); assert.equal(await p.js("document.querySelectorAll('.plane circle').length"), 6);
  }, flat);
  it("a click adds a point, a second click removes it, and Clear empties the chart", async (p, go) => {
    await go("/lab/"); assert.ok(await p.until("document.querySelector('.points figcaption')"));
    const [x, y] = await p.js("(()=>{const e=document.querySelector('.plane');e.scrollIntoView({block:'center',behavior:'instant'});const b=e.getBoundingClientRect();return[b.x+b.width*.3,b.y+b.height*.15]})()");
    await p.click(x, y); await wait(150); assert.equal(await p.js("document.querySelectorAll('.plane circle').length"), 8); await p.click(x, y); await wait(150); assert.equal(await p.js("document.querySelectorAll('.plane circle').length"), 7);
    await button(p, "Clear"); await wait(100); assert.equal(await p.js("document.querySelectorAll('.plane circle').length"), 0); assert.ok(!await p.js("document.querySelector('.points figcaption')"));
  }, flat);
  it("lab choices follow the address, Back, Forward and old links", async (p, go) => {
    await go("/lab/"); await p.js("[...document.querySelectorAll('.views a')].find(a=>a.textContent==='Forward diffusion').click()"); await wait(100); assert.equal(await p.js("location.search"), "?view=diffusion");
    await p.js("(()=>{const s=document.querySelector('.controls select');Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(s,'lasso');s.dispatchEvent(new Event('change',{bubbles:true}))})()"); await wait(100); assert.equal(await p.js("location.search"), "?view=diffusion&input=lasso");
    await p.js("history.back()"); assert.ok(await p.until("location.search==='?view=diffusion'&&document.querySelector('.controls select').value==='pricing'")); await p.js("history.back()"); assert.ok(await p.until("location.search===''&&document.querySelector('.points')")); await p.js("history.go(2)"); assert.ok(await p.until("document.querySelector('.controls select')?.value==='lasso'"));
    for (const [old, now] of [["/?arch=vision&mode=deep", "/lab/?view=convolution"], ["/?arch=econometrics", "/lab/?view=regression"], ["/?arch=transformer&mode=x", "/lab/"], ["/?arch=diffusion", "/lab/?view=diffusion"]]) { await go(old); assert.ok(await p.until(`${path}===${JSON.stringify(now)}`), old); }
  }, flat);
  it("phones see the three best scores, with the rest one tap away", async (p, go) => {
    await p.size(390, 844, true); await go("/lab/?view=diffusion"); assert.ok(await p.until("document.querySelectorAll('.tally li').length===3")); const c = await p.center(".tally .link"); await p.tap(c.x, c.y); assert.ok(await p.until("document.querySelectorAll('.tally li').length===4"));
    const t = await p.js("(()=>{document.querySelector('.slider').scrollIntoView({block:'center',behavior:'instant'});const b=document.querySelector('[name=noise]').getBoundingClientRect();return[b.x+b.width*.8,b.y+b.height/2]})()"); await p.tap(...t); await wait(200); assert.ok(await p.js("+document.querySelector('[name=noise]').value>.6"), "the slider answers to touch");
    await go("/lab/"); assert.ok(await p.until("document.querySelector('.points figcaption')")); await button(p, "Two points"); await wait(150); assert.equal(await p.js("document.querySelectorAll('.plane circle').length"), 2); assert.ok(await p.js("document.documentElement.scrollWidth<=innerWidth"));
  }, flat);
  it("the case demos react and validate", async (p, go) => {
    await go("/projects/fremtpl2-insurance/"); const v = "[...document.querySelectorAll('.scores dd')].map(d=>d.textContent)"; assert.deepEqual(await p.js(v), ["167", "173"]); await slide(p, ".demo input[type=range]", "End"); assert.deepEqual(await p.js(v), ["228", "761"]); await slide(p, ".demo input[type=range]", "Home"); await slide(p, ".demo input[type=range]", "ArrowRight", 50); assert.deepEqual(await p.js(v), ["198", "467"]);
    await go("/projects/lasso-ridge/"); assert.deepEqual(await p.js(v), ["2 of 48", "46 of 48", "0 of 48"]); await wait(1200); assert.deepEqual(await p.js(v), ["2 of 48", "46 of 48", "0 of 48"], "the first live draw equals the prerendered one"); await slide(p, ".demo input[type=range]", "End"); const strong = await p.js(v); assert.notEqual(strong[1], "46 of 48"); await button(p, "Reset"); await wait(1200); assert.deepEqual(await p.js(v), ["2 of 48", "46 of 48", "0 of 48"]); await button(p, "New data"); assert.ok(await p.until("/^New data, draw 1/.test(document.querySelector('.demo .sr').textContent)"));
    await go("/projects/stagehunt/"); const verdict = ".verdict", set = (i, value) => p.js(`(()=>{const e=document.querySelectorAll('.dedup input')[${i}];Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,${JSON.stringify(value)});e.dispatchEvent(new Event('input',{bubbles:true}))})()`).then(() => wait(60));
    const seen = []; for (let i = 0; i < 4; i++) { await p.js(`document.querySelectorAll('.tries button')[${i}].click()`); await wait(60); seen.push(await text(p, verdict)); } assert.deepEqual(seen, ["Same offer", "Possible repost", "Same offer", "Two offers"]);
    for (const day of ["", "-1", "1.5", "61", "abc", "1e1"]) { await set(6, day); assert.equal(await text(p, verdict), "No verdict yet", `days ${day}`); assert.ok(await p.js("(()=>{const e=document.querySelectorAll('.dedup input')[6];return e.getAttribute('aria-invalid')==='true'&&document.getElementById(e.getAttribute('aria-describedby')).textContent.length>5})()")); }
    for (const day of ["0", "60"]) { await set(6, day); assert.notEqual(await text(p, verdict), "No verdict yet"); } for (const i of [0, 1, 2, 3, 4, 5]) { await p.js("document.querySelectorAll('.tries button')[0].click()"); await wait(40); await set(i, "  "); assert.equal(await text(p, verdict), "No verdict yet"); }
  }, flat);
  // The build with invented contact and CV details comes from tests/site.test.mjs.
  test("copying the address says whether it worked", { skip: !existsSync(".qa-dist/index.html") && "run npm run test:site first" }, async () => {
    const other = await serve(".qa-dist"), p = await launch(flat);
    try {
      await p.send("Page.addScriptToEvaluateOnNewDocument", { source: `if (location.protocol === "http:") localStorage.setItem("portfolio-language", "en");` });
      await p.send("Browser.grantPermissions", { origin: other.url, permissions: ["clipboardReadWrite", "clipboardSanitizedWrite"] }); await p.goto(`${other.url}/about/`, 300);
      await p.js("window.copied=[];Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async t=>{copied.push(t)}}})"); await button(p, "Copy address"); assert.ok(await p.until("document.querySelector('.email [role=status]').textContent==='Address copied.'")); assert.deepEqual(await p.js("copied"), ["hello@example.com"]);
      await p.js("Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:()=>Promise.reject(new Error('no'))}})"); await button(p, "Copy address"); assert.ok(await p.until("/by hand/.test(document.querySelector('.email [role=status]').textContent)"));
      assert.equal(await p.js("document.querySelector('a[download]').getAttribute('download')"), "example-cv.pdf"); assert.deepEqual(problems(p), []);
      await p.size(390, 844, true); await p.js("document.getElementById('contact').scrollIntoView({behavior:'instant'})"); if (process.env.SHOT) await p.shot(process.env.SHOT);
    } finally { await p.close(); other.close(); }
  });
  it("without WebGL the still image stays and the experiment still computes", async (p, go) => {
    await go("/"); assert.ok(await p.until(`${status}==='failed'`)); assert.match(await text(p, ".read"), /isn't available/); assert.ok(await p.js("document.querySelector('.poster img').naturalWidth>0")); assert.ok(!await p.js("[...document.querySelectorAll('button')].some(b=>/motion/.test(b.textContent))"));
    await go("/lab/"); assert.ok(await p.until("document.querySelector('.points figcaption')")); await button(p, "A line"); await wait(200); assert.equal(await p.js("document.querySelectorAll('.plane circle').length"), 8); assert.match(await text(p, ".points figcaption"), /best possible answer/);
  }, { gpu: false, noise: true });
  it("without JavaScript every page keeps its text, links and figures", async (p, go) => {
    await p.send("Emulation.setScriptExecutionDisabled", { value: true });
    for (const r of routes) { await p.send("Page.navigate", { url: server.url + r }); await wait(500); const { root } = await p.send("DOM.getDocument"); const visible = async s => { const { nodeIds } = await p.send("DOM.querySelectorAll", { nodeId: root.nodeId, selector: s }); let n = 0; for (const nodeId of nodeIds) { try { await p.send("DOM.getBoxModel", { nodeId }); n++; } catch { /* not displayed */ } } return n; };
      assert.equal(await visible("h1"), 1, r); assert.equal(await visible("button, input, select"), 0, `${r} shows a control that can't work`); if (r !== "/about/") assert.ok(await visible("figure, .poster img, noscript .pairs") > 0, r); }
  }, flat);
});
describe("3D", () => { // one at a time: they need the graphics chip
  it("scrolling the gallery in either direction selects real projects and releases into the case list", async(p,go)=>{
    for(const [w,h,touch] of [[1440,900,false],[390,844,true]]){
      await p.size(w,h,touch);await go("/");
      await p.js("document.fonts.ready.then(()=>true)");
      const [top,travel]=await p.js(`(()=>{
        const track=document.querySelector('.exhibition'),gallery=track.firstElementChild;
        return [scrollY+track.getBoundingClientRect().top-parseFloat(getComputedStyle(gallery).top),track.offsetHeight-gallery.offsetHeight];
      })()`);
      assert.ok(travel>=h, "scroll sequence active");
      for(const i of [0,1,2,3,1]){
        await p.js(`scrollTo(0,${top+(i+.5)*travel/cases.length})`);
        assert.ok(await p.until(`document.querySelector('.plates .try-break').dataset.challenge==='${cases[i]}' && document.querySelector('.object canvas')`),cases[i]);
        assert.ok(await p.js("document.querySelector('#gallery').getBoundingClientRect().bottom <= innerHeight+1"));
      }
      await p.js(`scrollTo(0,${top+travel+h})`);
      assert.ok(await p.until("document.querySelector('.index').getBoundingClientRect().top < innerHeight/2"));
    }
  });
  it("the same model shows all four variable prefixes, loses attention, restores it and handles new challenges", async (p, go) => {
    await go("/lab/?view=train"); assert.ok(await p.until(ready + " && " + live));
    await press(p, ".teach .solid");
    assert.ok(await p.until("document.querySelector('.rule-score') && document.querySelectorAll('.predictions button:disabled').length>0", 60000));
    assert.ok(await p.until(trained, 30000));
    assert.equal(await p.js(output), "DEBA");
    assert.equal(await text(p, ".rule-score b"), "851 / 851");
    for (let n = 1; n <= 4; n++) {
      await press(p, ".predictions button:nth-child(" + n + ")");
      const prefix = [..."ABED|DEB"].slice(0, n + 4).join(" ");
      assert.ok(await p.until("document.querySelector('.prefix').textContent===" + JSON.stringify(prefix)));
      assert.equal(await p.js("document.querySelectorAll('.weights li').length"), n + 4);
      assert.equal(await p.js("document.querySelectorAll('.distribution li').length"), 3);
      assert.ok(await p.until("document.querySelector('.labels .next')?.textContent===" + JSON.stringify("next: " + "DEBA"[n - 1])));
      assert.ok(await p.js("![...document.querySelectorAll('.labels span')].some(el=>el.style.transform.includes('NaN'))"));
    }
    await button(p, "Switch attention off"); assert.ok(await p.until(output + "==='||||'"));
    assert.ok(await p.until(trained, 30000)); assert.equal(await text(p, ".rule-score b"), "0 / 851");
    assert.match(await text(p, ".outcome-line"), /position 1/);
    assert.ok(await p.js("[...document.querySelectorAll('.weight i')].every(i=>i.style.width==='0%')"));
    await button(p, "Reveal answer"); assert.match(await text(p, ".expected"), /D E B A/);
    await button(p, "Restore attention"); assert.ok(await p.until(output + "==='DEBA' && " + trained, 2000));
    assert.equal(await text(p, ".rule-score b"), "851 / 851");
    await p.js("document.querySelector('.more details summary').click()");
    await press(p, ".rule-lab .heads button"); assert.ok(await p.until("document.querySelector('.rule-lab .heads button').getAttribute('aria-pressed')==='false'"));
    await button(p, "Restore attention"); assert.ok(await p.until(trained));
    for (const name of ["Try to fool it", "Palindrome", "Repeats", "Change one letter"]) {
      const last = await p.js(challenge); await button(p, name);
      assert.ok(await p.until(challenge + "!==" + JSON.stringify(last) + " && !document.querySelector('.predictions button:disabled')"));
      const input = await p.js(challenge);
      assert.equal(await p.js(output), [...input].reverse().join(""));
      assert.match(await text(p, ".pool"), /Reserved/);
      if (name === "Palindrome") assert.equal(input, [...input].reverse().join(""));
      if (name === "Repeats") assert.ok(new Set(input).size < 4);
      if (name === "Change one letter") assert.equal([...input].filter((c,i)=>last[i]!==c).length, 1);
    }
  });
  it("a visitor's own model learns their sentences, and forgets when heads are switched off", async (p, go) => {
    await go("/lab/?view=train"); assert.ok(await p.until(ready)); await button(p, "Memorize text"); assert.ok(await p.until("document.querySelector('.wrote span')&&!document.querySelector('.train .solid').disabled", 20000));
    const right = "parseInt(document.querySelector('.meter dd').textContent)"; assert.ok(await p.js(right) < 30, "it starts knowing nothing");
    await p.js("(()=>{const t=document.querySelector('#yours');Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(t,'My cat likes warm milk. My dog likes long walks. I like both of them very much.');t.dispatchEvent(new Event('input',{bubbles:true}))})()"); await wait(1500);
    await button(p, "Full speed"); await press(p, ".train .solid"); assert.ok(await p.until(`${right}===100`, 40000)); assert.ok(await p.until("document.querySelector('.wrote').textContent.startsWith('My cat likes warm milk. My dog')"));
    for (let h = 1; h <= 4; h++) await p.js(`document.querySelector('[aria-label="Layer 1, head ${h}"]').click()`); assert.ok(await p.until(`${right}<100`)); assert.ok(await p.js("document.documentElement.scrollWidth<=innerWidth"));
  });
  it("Elfy's chat shrinks the model, clears on New chat and never traps scrolling", async (p, go) => {
    const height = "Math.round(document.querySelector('.elfy .view').getBoundingClientRect().height)";
    const ask = q => p.js(`(()=>{const i=document.querySelector('.composer input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(i,${JSON.stringify(q)});i.dispatchEvent(new Event('input',{bubbles:true}))})()`).then(() => wait(50)).then(() => p.js("document.querySelector('.composer').requestSubmit()"));
    const over = () => p.js("(()=>{const b=document.querySelector('.talk').getBoundingClientRect();return{x:Math.round(b.x+b.width/2),y:Math.round(b.y+b.height/2)}})()");
    for (const [w, h, touch] of [[1366, 768, false], [390, 844, true]]) {
      await p.size(w, h, touch); await go("/"); assert.ok(await p.until("document.querySelector('.composer')&&document.querySelector('.stage').dataset.status!=='still'")); const idle = await p.js(height);
      const scroll = async distance => { const at = await over(), from = await p.js("scrollY"); if (touch) { await p.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [at] }); for (let i = 1; i <= 10; i++) { await p.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: at.x, y: at.y - i * distance / 10 }] }); await wait(16); } await p.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); } else await p.send("Input.dispatchMouseEvent", { type: "mouseWheel", ...at, deltaX: 0, deltaY: distance }); await wait(600); return await p.js("scrollY") - from; };
      assert.ok(await scroll(200) > 0, `idle chat at ${w} passes scrolling to the page`); await p.js("scrollTo({top:0,behavior:'instant'})"); await wait(300);
      await ask("What are his skills?"); assert.ok(await p.until("document.querySelectorAll('.turn').length===1&&!document.querySelector('.composer input').readOnly", 15000));
      await ask("How can I contact him?"); assert.ok(await p.until("document.querySelectorAll('.turn').length===2&&!document.querySelector('.composer input').readOnly", 15000)); await wait(600);
      assert.ok(await p.js(height) < idle * .7, `model shrinks at ${w}`); assert.equal(await p.js("document.querySelectorAll('.turn').length"), 2);
      assert.equal(await p.js("[...document.querySelectorAll('.face')].filter(f=>f.querySelector('svg circle')&&f.getBoundingClientRect().width>=30).length"), 3, "Elfy's logo heads the chat and each answer");
      assert.ok(await p.js("(()=>{const b=document.querySelector('.elfy-head .link').getBoundingClientRect();return b.top>=0&&b.bottom<=innerHeight})()"), `New chat is in view at ${w}`);
      assert.ok(await p.js("document.querySelector('.elfy[data-full]').getBoundingClientRect().height>=innerHeight-1"), `the conversation fills the screen at ${w}`);
      await p.js("document.querySelector('.talk').scrollTop=1e6"); await wait(600); assert.equal(await scroll(250), 0, `the page stays put behind the full-screen chat at ${w}`);
      await p.js("document.querySelector('.elfy-head .link').click()"); assert.ok(await p.until(`${height}===${idle}`)); assert.equal(await p.js("document.querySelector('.composer input').value+document.querySelectorAll('.turn').length"), "0");
    }
  });
  it("Elfy's chat works by keyboard, without movement when less is asked for", async (p, go) => {
    await p.media({ "prefers-reduced-motion": "reduce" }); await go("/"); assert.ok(await p.until("document.querySelector('.composer input')"));
    await p.js("document.querySelector('.composer input').focus()"); await p.send("Input.insertText", { text: "Who are you?" }); await p.key("Enter");
    assert.ok(await p.until("document.querySelector('.turn')")); assert.equal(await p.js("getComputedStyle(document.querySelector('.elfy .view')).transitionDuration"), "0s");
    assert.ok(await p.until(`/I’m Elfy/.test(document.querySelector(".theirs")?.textContent||"")`), "Elfy introduces herself"); await p.js("document.querySelector('.elfy-head .link').focus()"); await p.key("Enter"); assert.ok(await p.until("!document.querySelector('.turn')"));
  }, flat);
  it("Elfy still answers when the 3D model can't be drawn", async (p, go) => {
    await go("/"); assert.ok(await p.until(`${status}==='failed'`)); await p.js("document.querySelector('.ideas .chip').click()"); assert.ok(await p.until("document.querySelector('.turn')")); assert.ok(await p.js("document.querySelector('.poster img').naturalWidth>0"));
  }, { gpu: false, noise: true });
  it("every page loads cleanly at desktop and phone size, without sideways scrolling", async (p, go) => {
    for (const [w, h, m] of [[1440, 900, false], [390, 844, true], [320, 568, true]]) { await p.size(w, h, m); for (const r of routes) {
      await go(r); assert.ok(await p.js("document.documentElement.scrollWidth<=innerWidth"), `${r} scrolls sideways at ${w}`);
      assert.equal(await p.js("document.querySelectorAll('h1').length"), 1);
    } }
  });
  it("the points experiment answers, survives a switched-off head, and shows its scorecard", async (p, go) => {
    await go("/lab/"); assert.ok(await p.until(live)); assert.ok(await p.until("document.querySelector('.points figcaption')"));
    const caption = () => text(p, ".points figcaption"), whole = await caption(); assert.doesNotMatch(whole, /NaN|undefined/);
    await p.js("document.querySelector('.heads button').click()"); await wait(300); assert.notEqual(await caption(), whole);
    await button(p, "Switch every head back on"); await wait(300); assert.equal(await caption(), whole);
    assert.equal(await p.js("document.querySelectorAll('.score tbody tr').length"), 13); assert.equal(await p.js("document.querySelectorAll('.kinds li').length"), 5);
    await button(p, "Hidden curve"); await wait(300); await button(p, "Reveal it"); await wait(100); assert.ok(await p.js("!!document.querySelector('.plane .truth')"));
  });
  it("every lab view works with every input it allows, and keeps the winner first", async (p, go) => {
    for (const [view, list] of Object.entries({ convolution: ["lasso", "stagehunt", "model"], diffusion: ["pricing", "lasso", "stagehunt", "model"], regression: ["pricing", "model"] })) for (const input of list) {
      await go(`/lab/?view=${view}&input=${input}${view === "convolution" ? "&light=1&row=9" : ""}`); assert.ok(await p.until(view === "regression" ? "document.querySelector('table.fit')" : "document.querySelector('.tally li')"), `${view} ${input}`); assert.ok(await p.until(live), `${view} ${input} never drew`);
      assert.equal(await p.js("document.querySelector('.controls select').value"), input); assert.ok(!/NaN|Infinity|undefined/.test(await text(p, ".controls")));
      if (view === "regression") assert.deepEqual(await p.js("[...document.querySelectorAll('.fit tbody th')].map(t=>t.textContent.split(',')[0])"), ["low", "middle", "high", "R² on the data"]);
      else { const v = await p.js("[...document.querySelectorAll('.tally li>i>i')].map(e=>parseFloat(e.style.width))"); assert.deepEqual(v, [...v].sort((a, b) => b - a)); if (view === "convolution") assert.ok(v[0] > 0); }
    }
    for (const [u, value] of [["/lab/?view=convolution&input=pricing", "lasso"], ["/lab/?view=regression&input=lasso", "pricing"], ["/lab/?view=diffusion&input=zzz&noise=9", "pricing"]]) { await go(u); assert.ok(await p.until("document.querySelector('.controls select')")); assert.equal(await p.js("document.querySelector('.controls select').value"), value, u); }
  });
  it("Pause stops the model, and Resume restarts it", async (p, go) => {
    await go("/"); assert.ok(await p.until(live)); assert.ok(await p.until("document.querySelector('.read b')")); const now = "document.querySelector('.read').textContent", a = await p.js(now); assert.ok(await p.until(`${now}!==${JSON.stringify(a)}`), "the readout moves by itself");
    await button(p, "Pause motion"); await wait(500); const b = await p.js(now); await wait(4000); assert.equal(await p.js(now), b); await button(p, "Resume motion"); assert.ok(await p.until(`${now}!==${JSON.stringify(b)}`));
  });
  it("reduced motion is followed live, without a reload", async (p, go) => {
    await go("/"); assert.ok(await p.until(live)); await p.media({ "prefers-reduced-motion": "reduce" }); assert.ok(await p.until("document.querySelector('.stage .calm')")); await wait(300); const now = "document.querySelector('.read').textContent", a = await p.js(now); await wait(3500); assert.equal(await p.js(now), a);
    await go("/lab/"); assert.ok(await p.until("document.querySelector('.points figcaption')"));
  });
  it("a lost graphics context comes back", async (p, go) => {
    await go("/lab/"); assert.ok(await p.until(live)); await p.js("window.lose=document.querySelector('.stage canvas').getContext('webgl2').getExtension('WEBGL_lose_context');lose.loseContext();0"); assert.ok(await p.until(`${status}==='lost'`)); assert.match(await text(p, ".read"), /restarts/); await wait(200); await p.js("lose.restoreContext();0"); assert.ok(await p.until(live));
  }, { noise: true });
  it("a device that draws too slowly gets the still image", async (p, go) => {
    await p.send("Page.addScriptToEvaluateOnNewDocument", { source: "window.requestAnimationFrame=f=>setTimeout(()=>f(performance.now()),220);window.cancelAnimationFrame=clearTimeout" }); await go("/"); assert.ok(await p.until(`${status}==='slow'`, 14000)); assert.ok(!await p.js("document.querySelector('.stage canvas')")); assert.match(await text(p, ".read"), /too slowly/);
  });
  it("a failed scene download leaves a working page", async (p, go) => {
    await p.send("Network.setBlockedURLs", { urls: ["*Scene-*"] }); await go("/"); assert.ok(await p.until(`${status}==='failed'`)); await press(p, "header nav.wide a[href='/about/']"); assert.ok(await p.until("location.pathname==='/about/'"));
  }, { noise: true });
});

describe("guided demos", () => {
  it("every Lab view offers one, it can be walked through, and Escape closes it", async (p, go) => {
    for (const view of ["", "?view=train", "?view=convolution", "?view=diffusion", "?view=regression"]) {
      await go(`/lab/${view}`); assert.ok(await p.until("document.querySelector('.tour-start')"), view);
      await p.js("document.querySelector('.tour-start').click()"); assert.ok(await p.until("document.querySelector('.tour-card h2')"), view);
      const first = await text(p, ".tour-card h2"); await p.js("document.querySelector('.tour-acts .solid').click()"); await wait(200); assert.notEqual(await text(p, ".tour-card h2"), first, view);
      await p.key("Escape"); await wait(100); assert.ok(!await p.js("!!document.querySelector('.tour-card')"), view);
    }
  }, flat);
});

describe("Elfy full screen", () => {
  it("typing opens it, erasing returns to the page, Escape keeps the draft", async (p, go) => {
    const backspace = async () => { for (const type of ["keyDown", "keyUp"]) await p.send("Input.dispatchKeyEvent", { type, key: "Backspace", code: "Backspace", windowsVirtualKeyCode: 8 }); };
    for (const [w, h, touch] of [[1440, 900, false], [390, 844, true]]) {
      await p.size(w, h, touch); await go("/"); assert.ok(await p.until("document.querySelector('.composer input')"));
      await p.js("scrollTo(0,120)"); const y = await p.js("scrollY");
      await p.js("document.querySelector('.composer input').focus()"); await p.send("Input.insertText", { text: "Hi" });
      assert.ok(await p.until("document.querySelector('.elfy[data-full]')"), `opens at ${w}`);
      await backspace(); await backspace(); assert.ok(await p.until("!document.querySelector('.elfy[data-full]')"), `erasing closes at ${w}`);
      await wait(900); assert.equal(await p.js("scrollY"), y, "the page keeps its place"); assert.ok(await p.js("document.activeElement===document.querySelector('.composer input')"), "typing can continue");
      assert.equal(await p.js("history.state?.elfy ?? false"), false, "no extra history entry is left behind");
      await p.send("Input.insertText", { text: "Hello" }); assert.ok(await p.until("document.querySelector('.elfy[data-full]')"));
      await p.key("Escape"); assert.ok(await p.until("!document.querySelector('.elfy[data-full]')")); assert.equal(await p.js("document.querySelector('.composer input').value"), "Hello");
    }
  }, flat);
});

describe("the regression table", () => {
  it("stays in the page's flow and never covers it", async (p, go) => {
    await go("/lab/?view=regression"); assert.ok(await p.until("document.querySelector('table.fit')"));
    assert.equal(await p.js("getComputedStyle(document.querySelector('table.fit')).position"), "static");
    assert.ok(await p.js("(()=>{const t=document.querySelector('table.fit').getBoundingClientRect(),c=document.querySelector('.controls').getBoundingClientRect();return t.left>=c.left-1&&t.right<=c.right+1&&t.height<400})()"), "the table sits inside its column");
  }, flat);
});
