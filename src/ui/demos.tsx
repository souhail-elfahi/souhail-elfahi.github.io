import { useEffect, useId, useRef, useState } from "react";
import figures from "../data/figures.json";
import { classify } from "../lib/dedup.js";
import { draw, keep, P, RELEVANT, rng, TRUE_MODEL, type Sample } from "../lib/lasso.js";
import { Kept, Plot, Ranges } from "./charts.tsx";
import { Table } from "./bits.tsx";

/* ---- 001: LASSO ---- */
const N = 48, count = (bits: number[]) => bits.reduce((s, b) => ({ exact: s.exact + +(b === TRUE_MODEL), noise: s.noise + +(b >> RELEVANT > 0), missed: s.missed + +((b & TRUE_MODEL) !== TRUE_MODEL) }), { exact: 0, noise: 0, missed: 0 });
export function LassoDemo() {
  const [pen, setPen] = useState(0), [seed, setSeed] = useState(1), [samples, setSamples] = useState<Sample[]>([]), [drawn, setDrawn] = useState(0), id = useId();
  useEffect(() => { // drawn a few at a time, so the page never freezes
    const random = rng(seed), list: Sample[] = []; let t = 0;
    const more = () => { const t0 = performance.now(); while (list.length < N && performance.now() - t0 < 20) list.push(draw(random)); if (list.length < N) t = window.setTimeout(more, 0); else setSamples(list); };
    more(); return () => clearTimeout(t);
  }, [seed]);
  const times = 60 ** (pen / 100), bits = samples.length ? samples.map(s => keep(s, times)) : figures.lasso.chosen, c = count(bits);
  const label = pen === 0 ? "the one cross-validation chose" : `${times < 10 ? times.toFixed(1) : Math.round(times)} times stronger`;
  return <figure className="demo">
    <div className="grow"><p className="rows"><span>4 relevant variables</span><span>5 irrelevant variables</span></p>
      <Kept bits={bits} total={P} label={`${N} simulated datasets, one per column. ${c.exact} exactly right, ${c.noise} with irrelevant variables kept, ${c.missed} missing a relevant one.`} />
      <p className="key"><span><i className="on" />relevant, kept</span><span><i className="noise" />irrelevant, kept</span><span><i className="off" />dropped</span><span><i className="exact" />exactly right</span></p></div>
    <div className="panel">
      <dl className="scores"><div><dt>Exactly right</dt><dd>{c.exact} of {N}</dd></div><div><dt>Kept irrelevant variables</dt><dd>{c.noise} of {N}</dd></div><div><dt>Missed a relevant one</dt><dd>{c.missed} of {N}</dd></div></dl>
      <div className="live"><label htmlFor={id}>Penalty: <output>{label}</output></label><input id={id} type="range" min="0" max="100" value={pen} onChange={e => setPen(+e.target.value)} aria-valuetext={`${label}. ${c.exact} of ${N} exactly right`} /><p className="ends"><span>as chosen</span><span>60 times stronger</span></p>
        <p className="acts"><button className="btn" type="button" onClick={() => { setSeed(Math.floor(Math.random() * 1e9) + 2); setDrawn(d => d + 1); }}>New data</button><button className="btn" type="button" onClick={() => { setSeed(1); setPen(0); setDrawn(0); }}>Reset</button></p><p className="sr" role="status">{drawn > 0 && samples.length ? `New data, draw ${drawn}. ${c.exact} of ${N} exactly right.` : ""}</p></div>
    </div>
    <figcaption>{pen === 0 ? "Cross-validation picks the penalty that predicts best. That isn't the one that finds the right variables." : c.missed > N * .12 ? "Too strong here. LASSO now drops variables that matter." : c.exact > N * .7 ? "Close to the best it can do on this design. Cross-validation doesn't go this far, because it looks for good predictions, not for the true model." : "A stronger penalty clears irrelevant variables, and the relevant ones stay."} This is a separate browser simulation: 200 observations, a correlation of 0.6, 5-fold cross-validation.</figcaption>
  </figure>;
}

/* ---- 003: insurance ---- */
export function InsuranceDemo() {
  const [s, setS] = useState(0), id = useId(), v = (lo: number, hi: number) => Math.round(lo + (hi - lo) * s / 100), text = s === 0 ? "nothing" : s === 100 ? "as much as the others" : `${s}% of the way`;
  return <figure className="demo">
    <div className="grow"><Ranges value={s / 100} max={800} ticks={[0, 200, 400, 600, 800]} unit="annual pure premium, in the dataset's unspecified unit" rows={[{ name: "Average policy", lo: 167, hi: 228 }, { name: "New vehicle", lo: 173, hi: 761 }]} /></div>
    <div className="panel">
      <dl className="scores"><div><dt>Average policy</dt><dd>{v(167, 228)}</dd></div><div><dt>New vehicle</dt><dd>{v(173, 761)}</dd></div></dl>
      <div className="live"><label htmlFor={id}>A claim with no amount cost: <output>{text}</output></label><input id={id} type="range" min="0" max="100" value={s} onChange={e => setS(+e.target.value)} aria-valuetext={`${text}. Average policy ${v(167, 228)}, new vehicle ${v(173, 761)}`} /><p className="ends"><span>nothing</span><span>as much as the others</span></p></div>
    </div>
    <figcaption>Only the two ends were estimated. Values in between are a straight line from one scenario to the other, not a model result.</figcaption>
  </figure>;
}

/* ---- 004: pay gap ---- */
const { sizes, curves } = figures.paygap, p0 = (v: number) => `${Math.round(v * 100)}%`, gaps = ["0", "0.03", "0.07"] as const, spreads = ["0.08", "0.1", "0.12"] as const;
export function PayGapDemo() {
  const [gap, setGap] = useState<typeof gaps[number]>("0.07"), [d, setD] = useState<typeof spreads[number]>("0.1"), a = curves[`${gap}|${d}`], base = curves[`0|${d}`], name = gap === "0" ? "no real gap" : `true gap of ${p0(+gap)}`;
  return <figure className="demo">
    <div className="grow"><Plot dots xs={sizes} max={.9} yTicks={[0, .3, .6, .9]} height={300} unit={p0} x="people in the team" y="chance of observing a gap of 5% or more" ticks={[4, 10, 15, 20, 30, 50]}
      lines={gap === "0" ? [{ name, v: base }] : [{ name, v: a, style: "dash" }, { name: "no real gap", v: base }]} label={`With no real gap: ${p0(base[0])} at 4 people, ${p0(base[1])} at 6, ${p0(base[7])} at 50.${gap === "0" ? "" : ` With a ${name}: ${p0(a[0])} at 4 people and ${p0(a[7])} at 50.`} The table below has every value.`} /></div>
    <div className="panel"><div className="live">
      <fieldset className="pick"><legend>Real gap in the simulation</legend>{gaps.map(g => <label key={g}><input type="radio" name="gap" checked={gap === g} onChange={() => setGap(g)} /><span>{g === "0" ? "none" : p0(+g)}</span></label>)}</fieldset>
      <fieldset className="pick"><legend>Pay dispersion</legend>{spreads.map(g => <label key={g}><input type="radio" name="spread" checked={d === g} onChange={() => setD(g)} /><span>{p0(+g)}</span></label>)}</fieldset></div>
      <p>{gap === "0" ? "Every point on this line is a false signal." : "Where the lines are close, seeing 5% says little about whether a gap is real."}</p></div>
    <figcaption>Synthetic data, 200,000 simulated teams per point. Default dispersion: 10%.</figcaption>
    <details className="data"><summary>Show the values as a table</summary><Table caption={`Chance of observing a gap of 5% or more, dispersion ${p0(+d)}`} head={["People", "No real gap", "True gap of 3%", "True gap of 7%"]} rows={sizes.map((n, i) => [String(n), ...gaps.map(g => `${(curves[`${g}|${d}`][i] * 100).toFixed(1)}%`)])} /></details>
  </figure>;
}

/* ---- 002: StageHunt ---- */
export const presets = [
  { name: "Two spellings", v: ["Stage Data Scientist H/F", "Acme France", "Lille, Hauts-de-France", "Data Scientist (stage)", "Groupe Acme", "Lille", "1"] },
  { name: "A consulting firm reposting", v: ["Stage Chargé d'études data", "Acme", "Paris", "Chargé d'études data (H/F)", "Globex Consulting", "Paris", "0"] },
  { name: "French and English", v: ["Stage Data Science, Pricing", "Acme", "Paris", "Data Science Intern - Prices", "Acme", "Paris", "0"] },
  { name: "A title too generic", v: ["Stage Data Analyst", "Acme", "Lille", "Data Analyst Intern", "Globex", "Lille", "0"] },
];
export const verdicts = (v: string | null) => v === "merge" ? "Same offer" : v === "twin" ? "Possible repost" : "Two offers";
const why: Record<string, (r: { score?: number }) => string> = {
  title: () => "Same title once words like “stage” and “H/F” are ignored, same city, posted within two days, and the company names share a word that identifies them.",
  similar: r => `Same company, same city, same day, on two different sites, and the titles are ${Math.round(r.score! * 100)}% alike. The cut-off is 80%.`,
  company: () => "Same title, same city, similar dates, but the companies have nothing in common. One may be reposting the other's offer, so both rows stay and get a warning.",
  generic: () => "The title matches, but it's too short to prove anything. Many companies post the same two words.",
  city: () => "The cities differ.",
  days: () => "Same title and city, but posted more than two days apart, so it's treated as a new offer.",
  "similar-days": () => "The titles are close but not identical. That only counts when both were posted on the same day.",
  different: r => `The titles are only ${Math.round(r.score! * 100)}% alike. The cut-off is 80%.`,
  unrelated: () => "Different titles, and the companies don't match.",
  site: () => "Different titles on the same site.",
};
/** One message per field that can't be used. No verdict is given while there is one. */
export const check = (v: string[]) => v.map((x, i) => {
  if (i < 6) return /[\p{L}\p{N}]/u.test(x) ? "" : ["Enter a title.", "Enter a company.", "Enter a city."][i % 3];
  return x.trim() === "" ? "Enter a number of days." : /^\d+$/.test(x.trim()) && +x <= 60 ? "" : "Enter a whole number from 0 to 60.";
});
export function DedupDemo() {
  const [v, setV] = useState(presets[0].v), id = useId(), errors = check(v), ok = errors.every(e => !e), bad = errors.filter(Boolean).length;
  const offer = (k: number) => ({ title: v[k * 3], company: v[k * 3 + 1], city: v[k * 3 + 2], site: k ? "indeed" : "linkedin" }), r = ok ? classify(offer(0), offer(1), +v[6]) : null;
  const field = (i: number, label: string) => <div key={i} className="field"><label htmlFor={`${id}${i}`}>{label}</label>
    <input id={`${id}${i}`} value={v[i]} autoComplete="off" spellCheck={false} inputMode={i === 6 ? "numeric" : undefined} aria-invalid={!!errors[i]} aria-describedby={errors[i] ? `${id}${i}e` : undefined} onChange={e => setV(v.map((x, j) => j === i ? e.target.value : x))} />{errors[i] && <p className="error" id={`${id}${i}e`}>{errors[i]}</p>}</div>;
  return <figure className="demo dedup">
    <form className="grow live" onSubmit={e => e.preventDefault()} noValidate>
      <p className="tries" role="group" aria-label="Examples">{presets.map(p => <button type="button" className="chip" key={p.name} aria-pressed={p.v.join() === v.join()} onClick={() => setV(p.v)}>{p.name}</button>)}</p>
      <div className="offers">{["LinkedIn", "Indeed"].map((s, k) => <fieldset key={s}><legend>Offer on {s}</legend>{["Title", "Company", "City"].map((l, i) => field(k * 3 + i, l))}</fieldset>)}</div>
      <div className="days">{field(6, "Days between the two posts, 0 to 60")}</div>
    </form>
    <div className="panel" role="status">{r ? <><p className="verdict">{verdicts(r.verdict)}</p><p>{why[r.why](r)}</p></> : <><p className="verdict">No verdict yet</p><p>{bad === 1 ? "One field needs" : `${bad} fields need`} a valid value first.</p></>}</div>
    <figcaption>These are StageHunt's own matching rules, running in your browser. The companies are made up.</figcaption>
  </figure>;
}
