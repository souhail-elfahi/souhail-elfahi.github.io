import { rng, draw, keep, TRUE_MODEL, P, RELEVANT } from "./lasso.js";
import { classify } from "./dedup.js";

const root = document.documentElement;
const outs = el => Object.fromEntries([...el.querySelectorAll("[data-out]")].map(o => [o.dataset.out, o]));

/* Dark unless the visitor picks light. */
const toggle = document.getElementById("theme");
const theme = () => root.dataset.theme || "dark";
const themed = () => {
  toggle.textContent = theme() === "dark" ? "Light theme" : "Dark theme";
  dispatchEvent(new Event("themed"));
};
toggle.hidden = false;
toggle.addEventListener("click", () => {
  root.dataset.theme = theme() === "dark" ? "light" : "dark";
  try { localStorage.setItem("theme", root.dataset.theme); } catch { /* private mode */ }
  themed();
});
themed();

/* About page: silence isn't a no. It gets one polite follow-up (rule three of the tracker), then nothing. */
const ask = document.getElementById("ask");
if (ask) {
  const no = ask.querySelector("button"), says = ask.querySelector("[role=status]");
  let timer = 0, done = false;
  no.hidden = false;
  no.addEventListener("click", () => {
    done = true;
    clearTimeout(timer);
    no.setAttribute("aria-pressed", "true");
    says.textContent = "Noted, and thank you. A no goes in the reply column.";
  });
  new IntersectionObserver(([seen]) => {
    clearTimeout(timer);
    if (seen.isIntersecting && !done) timer = setTimeout(() => {
      done = true;
      says.textContent = "Following up once, politely. That's rule three. There is no second follow-up.";
    }, 20000);
  }, { threshold: .6 }).observe(ask);
}

const demos = {
  lasso(el) {
    const out = outs(el), canvas = el.querySelector("canvas"), slider = el.querySelector("input");
    const ctx = canvas.getContext("2d");
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const GAP = 14; // space between the two groups, and above the ticks
    let samples = [], random, columns = 0, colours, timer = 0;

    const times = () => 60 ** (slider.value / 100);
    const readColours = () => {
      const s = getComputedStyle(root);
      colours = Object.fromEntries(["fg", "sig", "noi", "faint"].map(c => [c, s.getPropertyValue("--" + c).trim()]));
    };

    function paint() {
      const w = canvas.clientWidth, h = canvas.clientHeight, dpr = devicePixelRatio || 1;
      if (!w) return;
      if (canvas.width !== Math.round(w * dpr)) canvas.width = Math.round(w * dpr);
      if (canvas.height !== Math.round(h * dpr)) canvas.height = Math.round(h * dpr);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const px = v => Math.round(v * dpr);
      const pitchX = w / columns, pitchY = (h - 2 * GAP) / P;
      const cw = px(pitchX * 0.72), ch = px(pitchY * 0.8), t = times();
      let exact = 0, missed = 0, extra = 0;
      for (let c = 0; c < columns; c++) {
        const bits = c < samples.length ? keep(samples[c], t) : -1;
        const right = bits === TRUE_MODEL;
        if (right) exact++;
        else if (bits >= 0) {
          if ((bits & TRUE_MODEL) !== TRUE_MODEL) missed++;
          if (bits >> RELEVANT) extra++;
        }
        for (let j = 0; j < P; j++) {
          const on = bits >= 0 && (bits >> j) & 1;
          ctx.fillStyle = !on ? colours.faint : right ? colours.fg : j < RELEVANT ? colours.sig : colours.noi;
          ctx.fillRect(px(c * pitchX), px(j * pitchY + (j < RELEVANT ? 0 : GAP)), cw, ch);
        }
        if (right) { ctx.fillStyle = colours.fg; ctx.fillRect(px(c * pitchX), px(h) - px(3), cw, px(3)); }
      }
      say(exact, missed, extra, t);
    }

    function say(exact, missed, extra, t) {
      const n = samples.length;
      out.count.textContent = `${exact}/${n}`;
      const x = t < 10 ? t.toFixed(1).replace(".0", "") : Math.round(t);
      out.penalty.textContent = slider.value === "0" ? "chosen by cross-validation" : `${x}× stronger`;
      slider.setAttribute("aria-valuetext", out.penalty.textContent);
      out.of.textContent = "datasets where LASSO found exactly the right model";
      out.say.textContent =
        slider.value === "0" ? "Each column is a new simulated dataset, and a filled square is a variable LASSO kept. White columns are exactly right. Now drag the penalty up."
          .replace("White", theme() === "dark" ? "White" : "Black")
        : missed > n * 0.12 ? "Too strong. LASSO now throws out variables that matter."
        : exact > n * 0.7 ? "Close to the best it can do. Cross-validation never goes this far, because it looks for good predictions, not for the true model."
        : "A stronger penalty clears the noise, and the variables that matter stay.";
      canvas.setAttribute("aria-label", `${n} simulated datasets. LASSO found exactly the right variables in ${exact}, kept some noise in ${extra}, and dropped a variable that matters in ${missed}.`);
    }

    function fill() { // the grid fills in about a second, whatever the frame rate
      clearTimeout(timer);
      const from = samples.length, start = performance.now();
      let last = start;
      const step = () => {
        const now = performance.now(), budget = now - last > 300 ? 400 : 40; // catch up after a throttled tab
        last = now;
        const due = still ? columns : Math.min(columns, from + Math.ceil(columns * (now - start) / 900));
        while (samples.length < due && performance.now() - now < budget) samples.push(draw(random));
        const done = samples.length >= columns;
        if (!still || done) paint();
        if (!done) timer = setTimeout(step, 16);
      };
      if (from < columns) step(); else paint();
    }

    function resize() {
      const next = Math.max(24, Math.floor(canvas.clientWidth / (canvas.clientWidth < 600 ? 8.5 : 11)));
      if (next !== columns) { columns = next; samples.length = Math.min(samples.length, columns); }
      fill();
    }
    const restart = seed => { random = rng(seed); samples = []; fill(); };

    readColours();
    random = rng(Date.now());
    slider.value = 0;
    slider.addEventListener("input", paint);
    el.querySelector("[data-act=again]").addEventListener("click", () => restart(Date.now()));
    addEventListener("themed", () => { readColours(); paint(); });
    new ResizeObserver(resize).observe(canvas);
  },

  insurance(el) {
    const out = outs(el), slider = el.querySelector("input"), cells = el.querySelector(".cells");
    const show = () => {
      const s = +slider.value;
      cells.style.setProperty("--share", s);
      out.all.textContent = Math.round(167 + (228 - 167) * s / 100);
      out.new.textContent = Math.round(173 + (761 - 173) * s / 100);
      out.share.textContent = s === 0 ? "nothing" : s === 100 ? "as much as the others" : `${s}% of the others`;
      slider.setAttribute("aria-valuetext", out.share.textContent);
    };
    slider.value = 0;
    slider.addEventListener("input", show);
    show();
  },

  stagehunt(el) {
    const out = outs(el), f = el.querySelector("form").elements;
    const tries = [
      ["Stage Data Scientist H/F", "Acme France", "Lille, Hauts-de-France", "Data Scientist (stage)", "Groupe Acme", "Lille", 1],
      ["Stage Chargé d'études data", "Acme", "Paris", "Chargé d'études data (H/F)", "Globex Consulting", "Paris", 0],
      ["Stage Data Science, Pricing", "Acme", "Paris", "Data Science Intern - Prices", "Acme", "Paris", 0],
      ["Stage Data Analyst", "Acme", "Lille", "Data Analyst Intern", "Globex", "Lille", 0],
    ];
    const names = ["title0", "company0", "city0", "title1", "company1", "city1", "days"];
    const why = {
      title: () => "Same title once words like “stage” and “H/F” are ignored, same city, posted within two days, and the company names share a word that identifies them.",
      similar: r => `Same company, same city, same day, on two different sites, and the titles are ${Math.round(r.score * 100)}% alike. The cut-off is 80%.`,
      company: () => "Same title, same city, similar dates, but the companies have nothing in common. One may be reposting the other's offer, so both rows stay and get a warning.",
      generic: () => "The title matches, but it's too short to prove anything. Many companies post the same two words.",
      city: () => "The cities differ, or one is missing.",
      days: () => "Same title and city, but posted more than two days apart, so it's treated as a new offer.",
      "similar-days": () => "The titles are close but not identical. That only counts when both were posted on the same day.",
      different: r => `The titles are only ${Math.round(r.score * 100)}% alike. The cut-off is 80%.`,
      unrelated: () => "Different titles, and the companies don't match.",
      site: () => "Different titles on the same site.",
    };
    const show = () => {
      const offer = k => ({ title: f["title" + k].value, company: f["company" + k].value, city: f["city" + k].value, site: k ? "indeed" : "linkedin" });
      const r = classify(offer(0), offer(1), Math.max(0, Math.round(+f.days.value || 0)));
      out.verdict.textContent = { merge: "Same offer", twin: "Possible repost" }[r.verdict] || "Two offers";
      out.why.textContent = why[r.why](r);
    };
    const load = t => { names.forEach((n, i) => { f[n].value = t[i]; }); show(); };
    el.querySelector("form").addEventListener("input", show);
    el.querySelector("form").addEventListener("submit", e => e.preventDefault());
    el.querySelectorAll("[data-try]").forEach(b => b.addEventListener("click", () => load(tries[b.dataset.try])));
    load(tries[0]);
  },
};
document.querySelectorAll("[data-demo]").forEach(el => demos[el.dataset.demo](el));

/* Projects page */
const tools = document.querySelector(".tools");
if (tools) {
  tools.hidden = false;
  const search = document.getElementById("search"), empty = document.getElementById("empty");
  const buttons = [...tools.querySelectorAll("button")], items = [...document.querySelectorAll(".item")];
  let category = "";
  const apply = () => {
    const words = search.value.toLowerCase().split(/\s+/).filter(Boolean);
    for (const item of items) {
      const text = (item.textContent + " " + item.dataset.categories).toLowerCase();
      item.hidden = !((!category || item.dataset.categories.split("|").includes(category)) && words.every(w => text.includes(w)));
    }
    empty.hidden = items.some(i => !i.hidden);
    for (const b of buttons) b.setAttribute("aria-pressed", String(b.dataset.filter === category));
  };
  search.addEventListener("input", apply);
  buttons.forEach(b => b.addEventListener("click", () => { category = b.dataset.filter; apply(); }));
  document.getElementById("reset").addEventListener("click", () => { category = ""; search.value = ""; apply(); search.focus(); });
}
