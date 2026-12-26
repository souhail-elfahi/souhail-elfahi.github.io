// Run after npm run build. Capture real worker results from a clean browser profile.
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { cpus } from "node:os";
import { launch, serve, wait } from "./browser.mjs";

const dir = "qa/rule-lab";
mkdirSync(dir, { recursive: true });
const server = await serve("dist");
const page = await launch();
const url = server.url + "/lab/?view=train";
const until = async (expression, ms = 15000) => assert.ok(await page.until(expression, ms), expression);
const click = async name => {
  await page.js(`[...document.querySelectorAll("button")].find(b => b.textContent === ${JSON.stringify(name)} && b.offsetHeight).click()`);
};
const snap = async (name, scrollTo = null) => {
  if (scrollTo) await page.js(`document.querySelector(${JSON.stringify(scrollTo)}).scrollIntoView({ block: "center", behavior: "instant" })`);
  else await page.js("scrollTo({ top: 0, behavior: 'instant' })");
  await wait(450);
  await page.shot(dir + "/" + name + ".png");
};
const score = "document.querySelector('.rule-score b')?.dataset.complete==='true'";
const output = "document.querySelector('.predictions')?.textContent";
const timings = { cpu: cpus()[0].model };
const record = async () => page.js(`({
  secret: [...document.querySelectorAll('.slots input')].map(el=>el.value).join(''),
  guess: ${output}, result: document.querySelector('.rule-score b').textContent,
  times: document.querySelector('.method p:nth-of-type(3)').textContent
})`);
try {
  await page.size(1440, 900);
  await page.goto(url);
  await until("document.querySelector('.stage').dataset.status==='live' && !document.querySelector('.teach .solid').disabled");
  timings.browser = await page.js("navigator.userAgent");
  await wait(1200);
  await snap("01-untrained");
  await click("Teach it");
  await until("document.querySelector('.play progress')?.value>=130", 60000);
  await click("Pause");
  await until("document.querySelector('.teach .solid').textContent==='Resume'");
  await snap("02-paused");
  await click("Resume");
  await until(score, 90000);
  await until(output + "==='DEBA'");
  timings.trained = await record();
  await snap("03-unseen");
  await page.js("document.querySelector('.predictions button:last-child').click()");
  await until("document.querySelector('.weights').children.length===8");
  await snap("04-fourth-guess");
  await page.js("document.querySelector('.predictions button').click()");
  await click("Switch attention off");
  await until(output + "==='||||' && " + score, 60000);
  await click("Reveal answer");
  timings.off = await record();
  await snap("05-disabled");
  await click("Restore attention");
  await until(output + "==='DEBA' && " + score);
  timings.restored = await record();
  await click("Hide answer");
  await snap("06-restored");
  await page.js("document.querySelector('.rule-lab .more details').open=true;document.querySelector('.rule-lab .heads button').click()");
  await until("document.querySelector('.rule-lab .heads button').getAttribute('aria-pressed')==='false' && " + score, 60000);
  timings.oneOff = await record();
  await snap("07-one-head", ".rule-lab .heads");
  await click("Restore attention");
  await until(score);
  await click("Palindrome");
  await until("document.querySelector('.outcome-line b')");
  await page.size(390, 844, true);
  await snap("08-phone");
  await snap("09-phone-trace", ".stage");
  await page.size(1440, 900);
  await page.js("document.querySelector('.rule-editor').open=true");
  for (const i of [0, 2, 2, 3]) await page.js(`document.querySelectorAll('.permutation button')[${i}].click()`);
  await until("document.querySelector('.permutation').textContent==='2314'");
  await snap("10-custom", ".rule-editor");
  await click("Start fresh with this rule");
  await until("document.querySelector('.teach .solid')?.disabled===false");
  await click("Teach it");
  await until(score, 90000);
  if (await page.js("document.querySelector('.play > .link')?.textContent==='Try a combination it missed'")) {
    await click("Try a combination it missed");
    await until("document.querySelector('.outcome-line').textContent.includes('First miss')");
    await click("Reveal answer");
  }
  timings.custom = await record();
  await snap("11-custom-test");
  await click("Memorize text");
  await until("document.querySelector('.wrote span')");
  await snap("12-passage");
  await click("Learn a rule");
  await until("document.querySelector('.trace')");
  await page.js("document.querySelector('.stage canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()");
  await until("document.querySelector('.stage').dataset.status==='lost'");
  await snap("13-fallback");
  writeFileSync(dir + "/measurements.json", JSON.stringify(timings, null, 2) + "\n");
  console.log(timings);
} finally {
  await page.close();
  server.close();
}
