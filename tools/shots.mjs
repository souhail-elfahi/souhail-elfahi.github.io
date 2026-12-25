// Captures the still frames shown without WebGL and the images used when a link is shared.
// Needs `npm run build`, `npm run preview`, and Microsoft Edge or Chrome: node tools/shots.mjs [browser path]
import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
const exe = process.argv[2] ?? "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", base = "http://localhost:4174", port = 9333;
const shots = [
  ...["transformer", "vision", "diffusion", "econometrics"].map(a => [`/?shot=poster&arch=${a}`, `poster-${a}.webp`, 1600, 1000]),
  ["/?shot=share&mode=deep", "share.png", 1200, 630],
  ["/projects/live-model/?shot=share&mode=deep", "share-live-model.png", 1200, 630],
  ["/projects/lasso-ridge/?shot=share&mode=theory&arch=vision", "share-lasso-ridge.png", 1200, 630],
  ["/projects/stagehunt/?shot=share&mode=experimental&arch=vision", "share-stagehunt.png", 1200, 630],
  ["/projects/fremtpl2-insurance/?shot=share&mode=experimental&arch=econometrics", "share-fremtpl2-insurance.png", 1200, 630],
  ["/projects/pay-gap/?shot=share&mode=academic&arch=econometrics", "share-pay-gap.png", 1200, 630],
];
const browser = spawn(exe, ["--headless=new", "--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(tmpdir() + "/shots-")}`, "--no-first-run", "about:blank"], { stdio: "ignore" });
const wait = ms => new Promise(r => setTimeout(r, ms));
try {
  let tab;
  for (let i = 0; i < 40 && !tab; i++) { await wait(250); tab = await fetch(`http://127.0.0.1:${port}/json`).then(r => r.json()).then(l => l.find(t => t.type === "page")).catch(() => null); }
  const ws = new WebSocket(tab.webSocketDebuggerUrl), open = new Map();
  await new Promise(r => { ws.onopen = r; });
  let id = 0;
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { open.get(m.id)?.(m.result); open.delete(m.id); } };
  const send = (method, params = {}) => new Promise(r => { open.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  for (const [path, file, width, height] of shots) {
    await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
    await send("Page.navigate", { url: `${base}${path}&dpr=1&aa=4&shadow=2048` });
    const js = expression => send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }).then(r => r.result.value);
    await wait(600);
    for (let i = 0; i < 60 && !await js("document.documentElement.classList.contains('lit')"); i++) await wait(150);
    const frames = await js("new Promise(r=>{let n=0;const t0=performance.now(),f=()=>{n++;performance.now()-t0>4200?r(n):requestAnimationFrame(f)};f()})");
    const png = file.endsWith("png"), r = await send("Page.captureScreenshot", { format: png ? "png" : "webp", ...(png ? {} : { quality: 78 }) });
    writeFileSync(new URL(`../static/img/${file}`, import.meta.url), Buffer.from(r.data, "base64"));
    console.log(file, frames, "frames", Math.round(r.data.length * .75 / 1024), "KB");
  }
  await send("Browser.close");
} finally { browser.kill(); }
