// Captures the still images shown before the 3D scene loads (or without it) and the link previews.
// Run after a build, then build again: npm run build && node tools/shots.mjs && npm run build
// Options: --stills or --share for one of the two. Needs Edge or Chrome (BROWSER_PATH to choose).
import { launch, serve, wait } from "./browser.mjs";
const only = process.argv[2], server = await serve("dist"), page = await launch();
const css = `.share{position:fixed;inset:0;z-index:99;background:#070706;display:grid;grid-template-columns:1fr 1fr;gap:56px;align-items:center;padding:52px 60px 46px;font-size:24px}
.share>div{display:flex;flex-direction:column;height:100%;justify-content:space-between}.share h1{font-size:58px;line-height:1.02;letter-spacing:-.025em}.share .by{font-size:30px}.share .by em{font-size:38px;letter-spacing:-.02em}.share .tx{color:#c4beb1;font-size:27px;line-height:1.3}
.share figcaption{display:none}.share figure{zoom:1.22}.share.home{padding:0 0 0 60px;gap:0;grid-template-columns:500px 1fr}.share.home>div{padding:56px 0 50px}.share.home h1{font-size:150px;line-height:.82;font-style:italic;font-weight:400;letter-spacing:-.035em}.share.home img{width:100%;height:630px;object-fit:cover}`;
try {
  // One browser per shape. The window is tall enough for the frame to be on screen, or the scene wouldn't start.
  if (only !== "--share") await Promise.all([["tall", 1440, 900, 1.25], ["wide", 844, 1500, 1.5]].map(async ([shape, w, h, scale]) => {
    const tab = await launch();
    try {
      await tab.size(w, h, false, scale);
      for (const view of ["home", "transformer", "convolution", "diffusion", "regression"]) {
        await tab.goto(`${server.url}${view === "home" ? "/" : `/lab/${view === "transformer" ? "" : `?view=${view}`}`}`);
        if (!await tab.until("document.querySelector('.stage').dataset.status==='live'", 15000)) throw new Error(`${view} ${shape} never became live`);
        await wait(2400);
        const box = await tab.js("(()=>{document.querySelectorAll('.labels,.stage .bar').forEach(e=>e.style.visibility='hidden');const b=document.querySelector('.view').getBoundingClientRect();return{x:b.x,y:b.y,width:b.width,height:b.height}})()");
        console.log(`still-${view}-${shape}`, Math.round(box.width), "x", Math.round(box.height), await tab.shot(`static/img/still-${view}-${shape}.webp`, { format: "webp", quality: 80, clip: box }), "KB");
      }
    } finally { await tab.close(); }
  }));
  if (only !== "--stills") {
    await page.size(1200, 630); await page.goto(`${server.url}/projects/`);
    const items = await page.js("[...document.querySelectorAll('.index>li')].map(l=>l.querySelector('h2 a').getAttribute('href').split('/')[2])");
    const save = async (html, file) => { await page.js(`(async()=>{let s=document.querySelector('.share');s?.remove();document.head.insertAdjacentHTML('beforeend',${JSON.stringify(`<style>${css}</style>`)});document.body.insertAdjacentHTML('beforeend',${JSON.stringify(html)});await document.fonts.ready;await Promise.all([...document.querySelectorAll('.share img')].map(i=>i.decode()))})()`); await wait(200); console.log(file, await page.shot(`static/img/${file}`), "KB"); };
    const text = { "live-model": "Push its attention toward one word and the prediction changes.", "fremtpl2-insurance": "26.8% of claims have no recorded amount. The price depends on what you assume.", "lasso-ridge": "It found exactly the right variables in only 3% to 9% of samples.", "pay-gap": "With no real gap, 28% of simulated 6-person teams still show 5% or more.", stagehunt: "It merges matching offers and flags possible reposts. A person sends every application." };
    for (const [i, slug] of items.entries()) {
      const [title, fig] = await page.js(`(()=>{const l=document.querySelectorAll('.index>li')[${i}];return[l.querySelector('h2').textContent,l.querySelector('figure').outerHTML]})()`);
      await save(`<div class="share"><div><p class="by"><em>Souhail Elfahi</em></p><h1>${title}</h1><p class="tx">${text[slug]}</p></div>${fig}</div>`, `share-${slug}.png`);
    }
    await save(`<div class="share home"><div><h1>Souhail<br>Elfahi</h1><p class="tx" style="font-size:33px;color:#f1ede2">I build data models and check what they can't tell you.</p><p class="tx">Machine learning, deep learning and econometrics</p></div><img src="/img/still-home-tall.webp"></div>`, "share.png");
  }
  if (page.log.length) console.log(page.log.slice(0, 5).join("\n"));
} finally { await page.close(); server.close(); }
