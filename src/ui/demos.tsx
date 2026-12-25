import { useEffect, useMemo, useRef, useState } from "react";
import { rng, draw, keep, TRUE_MODEL, P, RELEVANT } from "../lib/lasso.js";
import { classify } from "../lib/dedup.js";
import { live } from "../store";

const GAP = 14;
export function LassoDemo() {
  const canvas = useRef<HTMLCanvasElement>(null), [pen, setPen] = useState(0), [seed, setSeed] = useState(1);
  const [said, setSaid] = useState({ n: 0, exact: 0, missed: 0, extra: 0 });
  const paint = useRef(() => {}), pens = useRef(0);
  pens.current = pen;
  const times = 60 ** (pen / 100);
  useEffect(() => {
    const el = canvas.current!, ctx = el.getContext("2d")!, random = rng(seed === 1 ? Date.now() : seed), samples: ReturnType<typeof draw>[] = [];
    let columns = 0, timer = 0;
    paint.current = () => {
      const w = el.clientWidth, h = el.clientHeight, d = devicePixelRatio || 1;
      if (!w || !columns) return;
      el.width = Math.round(w * d); el.height = Math.round(h * d);
      const px = (v: number) => Math.round(v * d), X = w / columns, Y = (h - 2 * GAP) / P, t = 60 ** (pens.current / 100);
      const accent = getComputedStyle(el).getPropertyValue("--accent");
      let exact = 0, missed = 0, extra = 0;
      samples.slice(0, columns).forEach((s, c) => {
        const bits = keep(s, t), right = bits === TRUE_MODEL;
        if (right) exact++; else { if ((bits & TRUE_MODEL) !== TRUE_MODEL) missed++; if (bits >> RELEVANT) extra++; }
        for (let j = 0; j < P; j++) {
          const on = (bits >> j) & 1;
          ctx.fillStyle = !on ? "#1d1c1a" : right ? "#fffaf0" : j < RELEVANT ? "#8f8b82" : accent === "#f1ede2" ? "#d8552f" : accent;
          ctx.fillRect(px(c * X), px(j * Y + (j < RELEVANT ? 0 : GAP)), px(X * .72), px(Y * .8));
        }
        if (right) ctx.fillRect(px(c * X), px(h) - px(3), px(X * .72), px(3));
      });
      setSaid({ n: samples.length, exact, missed, extra });
    };
    const fill = () => {
      clearTimeout(timer);
      const t0 = performance.now();
      while (samples.length < columns && performance.now() - t0 < 24) samples.push(draw(random));
      if (samples.length < columns) { if (!live.still) paint.current(); timer = window.setTimeout(fill, 16); } else paint.current();
    };
    const ro = new ResizeObserver(() => { columns = Math.max(24, Math.floor(el.clientWidth / (el.clientWidth < 600 ? 8.5 : 11))); samples.length = Math.min(samples.length, columns); fill(); });
    ro.observe(el);
    return () => { ro.disconnect(); clearTimeout(timer); };
  }, [seed]);
  useEffect(() => paint.current(), [pen]);
  const label = pen === 0 ? "chosen by cross-validation" : `${times < 10 ? times.toFixed(1).replace(".0", "") : Math.round(times)}× stronger`;
  return <figure className="demo">
    <div className="tape"><p className="mono"><span>4 variables that matter</span><span>5 that are noise</span></p>
      <canvas ref={canvas} role="img" aria-label={`${said.n} simulated datasets. LASSO found exactly the right variables in ${said.exact}, kept some noise in ${said.extra}, and dropped a variable that matters in ${said.missed}.`} /></div>
    <div className="panel">
      <p><strong className="big">{said.exact}/{said.n || "–"}</strong> datasets where LASSO found exactly the right model</p>
      <div><label htmlFor="pen">Penalty: <output>{label}</output></label><input id="pen" type="range" min="0" max="100" value={pen} onChange={e => setPen(+e.target.value)} aria-valuetext={label} />
        <p className="ends mono"><span>as chosen</span><span>60× stronger</span></p></div>
      <button className="btn" onClick={() => setSeed(Date.now())}>New data</button>
    </div>
    <figcaption>{pen === 0 ? "Each column is a new simulated dataset, and a filled square is a variable LASSO kept. White columns are exactly right. Now drag the penalty up."
      : said.missed > said.n * .12 ? "Too strong. LASSO now throws out variables that matter."
      : said.exact > said.n * .7 ? "Close to the best it can do. Cross-validation never goes this far, because it looks for good predictions, not for the true model."
      : "A stronger penalty clears the noise, and the variables that matter stay."}</figcaption>
  </figure>;
}

export function InsuranceDemo() {
  const [s, setS] = useState(0), cells = useMemo(() => Array.from({ length: 361 }, (_, i) => (i * 140) % 361 < 97), []);
  const text = s === 0 ? "nothing" : s === 100 ? "as much as the others" : `${s}% of the others`;
  return <figure className="demo">
    <div className="claims" role="img" aria-label="361 squares, one per 100 claims. 97 of them have no recorded amount.">{cells.map((no, i) => <i key={i} className={no ? "no" : ""} style={no ? { opacity: .35 + s / 154, backgroundColor: `color-mix(in srgb, var(--hot) ${s}%, transparent)` } : undefined} />)}</div>
    <div className="panel">
      <p><strong className="big">{Math.round(167 + 61 * s / 100)}</strong> average premium</p>
      <p><strong className="big">{Math.round(173 + 588 * s / 100)}</strong> for a new vehicle</p>
      <div><label htmlFor="share">A claim with no amount cost <output>{text}</output></label><input id="share" type="range" min="0" max="100" value={s} onChange={e => setS(+e.target.value)} aria-valuetext={text} />
        <p className="ends mono"><span>nothing</span><span>as much as the others</span></p></div>
    </div>
    <figcaption>Each square is 100 claims. The outlined ones have no recorded amount. Drag to decide what they cost.</figcaption>
  </figure>;
}

const tries = [
  ["two spellings", "Stage Data Scientist H/F", "Acme France", "Lille, Hauts-de-France", "Data Scientist (stage)", "Groupe Acme", "Lille", "1"],
  ["a consulting firm reposting", "Stage Chargé d'études data", "Acme", "Paris", "Chargé d'études data (H/F)", "Globex Consulting", "Paris", "0"],
  ["French and English", "Stage Data Science, Pricing", "Acme", "Paris", "Data Science Intern - Prices", "Acme", "Paris", "0"],
  ["a title too generic", "Stage Data Analyst", "Acme", "Lille", "Data Analyst Intern", "Globex", "Lille", "0"],
];
const why: Record<string, (r: { score?: number }) => string> = {
  title: () => "Same title once words like “stage” and “H/F” are ignored, same city, posted within two days, and the company names share a word that identifies them.",
  similar: r => `Same company, same city, same day, on two different sites, and the titles are ${Math.round(r.score! * 100)}% alike. The cut-off is 80%.`,
  company: () => "Same title, same city, similar dates, but the companies have nothing in common. One may be reposting the other's offer, so both rows stay and get a warning.",
  generic: () => "The title matches, but it's too short to prove anything. Many companies post the same two words.",
  city: () => "The cities differ, or one is missing.",
  days: () => "Same title and city, but posted more than two days apart, so it's treated as a new offer.",
  "similar-days": () => "The titles are close but not identical. That only counts when both were posted on the same day.",
  different: r => `The titles are only ${Math.round(r.score! * 100)}% alike. The cut-off is 80%.`,
  unrelated: () => "Different titles, and the companies don't match.",
  site: () => "Different titles on the same site.",
};
export function DedupDemo() {
  const [v, setV] = useState(tries[0].slice(1));
  const offer = (k: number) => ({ title: v[k * 3], company: v[k * 3 + 1], city: v[k * 3 + 2], site: k ? "indeed" : "linkedin" });
  const r = classify(offer(0), offer(1), Math.max(0, Math.round(+v[6] || 0))) as { verdict: string | null; why: string; score?: number };
  const field = (i: number, label: string) => <label key={i}>{label}<input value={v[i]} autoComplete="off" spellCheck={false} onChange={e => setV(v.map((x, j) => j === i ? e.target.value : x))} /></label>;
  return <figure className="demo">
    <form className="offers" onSubmit={e => e.preventDefault()}>
      {["LinkedIn", "Indeed"].map((s, k) => <fieldset key={s}><legend className="mono">Offer on {s}</legend>{["Title", "Company", "City"].map((l, i) => field(k * 3 + i, l))}</fieldset>)}
      <label className="days">Days between the two posts<input type="number" min="0" max="60" inputMode="numeric" value={v[6]} onChange={e => setV(v.map((x, j) => j === 6 ? e.target.value : x))} /></label>
    </form>
    <div className="panel" role="status"><p><strong className="big">{r.verdict === "merge" ? "Same offer" : r.verdict === "twin" ? "Possible repost" : "Two offers"}</strong></p><p>{why[r.why](r)}</p></div>
    <p className="tries">Try: {tries.map(t => <button type="button" className="link" key={t[0]} onClick={() => setV(t.slice(1))}>{t[0]}</button>)}</p>
    <figcaption>These are StageHunt's own matching rules, running in your browser. Edit any field. The companies are made up.</figcaption>
  </figure>;
}

type Line = { name: string; v: number[]; accent?: boolean };
export function LineFigure({ xs, lines, caption, unit, xLabel, max, label }: { xs: string[]; lines: Line[]; caption: string; unit: (v: number) => string; xLabel: string; max: number; label: string }) {
  const W = 800, H = 320, L = 8, R = 150, T = 24, B = 40, n = lines[0].v.length;
  const X = (i: number) => L + i / (n - 1) * (W - L - R), Y = (v: number) => T + (1 - v / max) * (H - T - B);
  return <figure className="demo plot"><svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
    {[0, .5, 1].map(q => <g key={q}><line x1={L} x2={W - R} y1={Y(q * max)} y2={Y(q * max)} className="grid" /><text x={L} y={Y(q * max) - 6}>{unit(q * max)}</text></g>)}
    {lines.map(l => <g key={l.name} className={l.accent ? "hot" : ""}><polyline points={l.v.map((v, i) => `${X(i)},${Y(v)}`).join(" ")} />{n < 20 && l.v.map((v, i) => <circle key={i} cx={X(i)} cy={Y(v)} r="4"><title>{`${l.name}, ${xs[i]}: ${unit(v)}`}</title></circle>)}<text x={X(n - 1) + 12} y={Y(l.v[n - 1]) + 5}>{l.name}</text></g>)}
    {xs.map((x, i) => x && <text key={i} x={X(xs.length === n ? i : i / (xs.length - 1) * (n - 1))} y={H - 14} textAnchor={i ? "middle" : "start"}>{x}</text>)}
  </svg><figcaption>{caption} <span className="mono">x: {xLabel}</span></figcaption></figure>;
}
