// Drives an installed Edge or Chrome over the DevTools protocol, with no extra dependency.
// Used by the still-image, screenshot and browser-test scripts.
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join, normalize } from "node:path";
import { gzipSync } from "node:zlib";

const found = [process.env.BROWSER_PATH, "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome", "/usr/bin/chromium"].find(p => p && existsSync(p));
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".woff2": "font/woff2", ".xml": "application/xml", ".txt": "text/plain", ".pdf": "application/pdf" };
export const wait = ms => new Promise(r => setTimeout(r, ms));

/** Serves a folder the way GitHub Pages does: index.html per folder, 404.html with a 404 status, gzip, ten minutes of cache. */
export async function serve(dir, port = 0) {
  const server = createServer((q, a) => {
    const path = decodeURIComponent(new URL(q.url, "http://x").pathname);
    let f = join(dir, normalize(path));
    if (existsSync(f) && statSync(f).isDirectory()) f = join(f, "index.html");
    const ok = existsSync(f);
    if (!ok) f = join(dir, "404.html");
    const type = types[extname(f)] ?? "application/octet-stream", zip = /text|json|xml/.test(type) && /gzip/.test(q.headers["accept-encoding"] ?? "");
    a.writeHead(ok ? 200 : 404, { "content-type": type, "cache-control": "max-age=600", ...(zip && { "content-encoding": "gzip" }) });
    a.end(zip ? gzipSync(readFileSync(f)) : readFileSync(f));
  });
  await new Promise(r => server.listen(port, "127.0.0.1", r));
  return { url: `http://127.0.0.1:${server.address().port}`, close: () => server.close() };
}

export async function launch({ gpu = true } = {}) {
  if (!found) throw new Error("No Edge or Chrome found. Set BROWSER_PATH.");
  const dir = mkdtempSync(join(tmpdir(), "site-qa-"));
  const proc = spawn(found, ["--headless=new", ...(gpu ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--disable-gpu", "--disable-3d-apis"]), "--remote-debugging-port=0", `--user-data-dir=${dir}`, "--no-first-run", "--disable-extensions", "--disable-component-extensions-with-background-pages", "--hide-scrollbars", "about:blank"], { stdio: "ignore" });
  let port;
  for (let i = 0; i < 80 && !port; i++) { await wait(125); try { port = readFileSync(join(dir, "DevToolsActivePort"), "utf8").split("\n")[0]; } catch { /* not ready */ } }
  const tab = (await fetch(`http://127.0.0.1:${port}/json`).then(r => r.json())).find(t => t.type === "page");
  const ws = new WebSocket(tab.webSocketDebuggerUrl), open = new Map(), log = [], bad = [];
  await new Promise(r => { ws.onopen = r; });
  let id = 0;
  ws.onmessage = e => {
    const m = JSON.parse(e.data), p = m.params;
    if (m.id) { open.get(m.id)?.(m); open.delete(m.id); }
    else if (m.method === "Runtime.exceptionThrown") log.push(`exception: ${p.exceptionDetails.exception?.description ?? p.exceptionDetails.text}`);
    else if (m.method === "Runtime.consoleAPICalled" && ["error", "warning"].includes(p.type)) log.push(`${p.type}: ${p.args.map(a => a.value ?? a.description).join(" ")}`);
    else if (m.method === "Log.entryAdded" && ["error", "warning"].includes(p.entry.level)) log.push(`${p.entry.level}: ${p.entry.text} ${p.entry.url ?? ""}`);
    else if (m.method === "Network.responseReceived" && p.response.status >= 400) bad.push(`${p.response.status} ${p.response.url}`);
  };
  const send = (method, params = {}) => new Promise((r, no) => { // never waits forever: a page that stops answering is a failure to report
    const late = setTimeout(() => no(new Error(`${method}: no answer in 15 s`)), 15000);
    open.set(++id, m => { clearTimeout(late); if (m.error) no(new Error(`${method}: ${m.error.message}`)); else r(m.result); }); ws.send(JSON.stringify({ id, method, params })); });
  await Promise.all(["Runtime", "Page", "Log", "Network"].map(d => send(`${d}.enable`)));
  // Without this, headless Edge sometimes reports a page as hidden after a page-to-page fade, and stops drawing it.
  await send("Emulation.setFocusEmulationEnabled", { enabled: true });
  const page = {
    send, log, bad,
    size: (width, height, mobile = false, scale = 1) => send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: scale, mobile }).then(() => send("Emulation.setTouchEmulationEnabled", { enabled: mobile })),
    media: features => send("Emulation.setEmulatedMedia", { features: Object.entries(features).map(([name, value]) => ({ name, value })) }),
    async goto(url, ms = 0) { await send("Page.navigate", { url }); await page.until("document.readyState==='complete'"); await wait(ms); },
    async js(expression) { const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true, userGesture: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; },
    async until(expression, ms = 9000) { for (const t = Date.now(); Date.now() - t < ms; await wait(60)) { try { if (await page.js(`!!(${expression})`)) return true; } catch { /* navigating */ } } return false; },
    async shot(file, { full = false, format = "png", quality, clip } = {}) {
      const r = await send("Page.captureScreenshot", { format, quality, captureBeyondViewport: full, ...(clip && { clip: { scale: 1, ...clip } }) });
      writeFileSync(file, Buffer.from(r.data, "base64")); return Math.round(r.data.length * .75 / 1024);
    },
    async key(key, mods = 0) { const code = { Tab: 9, Escape: 27, Enter: 13, " ": 32, ArrowRight: 39, ArrowLeft: 37, ArrowUp: 38, ArrowDown: 40, Home: 36, End: 35 }[key], text = key === "Enter" ? "\r" : key === " " ? " " : undefined; for (const type of ["keyDown", "keyUp"]) await send("Input.dispatchKeyEvent", { type, key, code: key === " " ? "Space" : key, windowsVirtualKeyCode: code, modifiers: mods, ...(type === "keyDown" && text ? { text } : {}) }); },
    async click(x, y) { for (const type of ["mousePressed", "mouseReleased"]) await send("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1 }); },
    async tap(x, y) { await send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] }); await send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); },
    async center(selector) { return page.js(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});e.scrollIntoView({block:"center",behavior:"instant"});const b=e.getBoundingClientRect();return{x:b.x+b.width/2,y:b.y+b.height/2}})()`); },
    async close() { try { await send("Browser.close"); } catch { /* closing */ } proc.kill(); await wait(300); try { rmSync(dir, { recursive: true, force: true }); } catch { /* Windows may still hold it */ } },
  };
  return page;
}
