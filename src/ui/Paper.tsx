import { useEffect, useRef, useState, type ReactNode } from "react";
import { gsap } from "gsap";
import "@fontsource/caveat/latin-500.css";
import { projects } from "../content/index.ts";
import figures from "../data/figures.json";
import { classify } from "../lib/dedup.js";
import { TRUE_MODEL } from "../lib/lasso.js";
import { CONTEXT, encode, lookedAt, run, top } from "../model/attention.ts";
import { pct } from "../model/scores.ts";
import "./paper.css";

function Chart({ children, label }: { children: ReactNode; label: string }) {
  return <figure><svg role="img" aria-label={label} viewBox="0 0 370 245">
    <defs><filter id="ink"><feTurbulence baseFrequency=".07" numOctaves="2" result="texture" seed="3" />
      <feDisplacementMap in="SourceGraphic" in2="texture" scale="2.4" xChannelSelector="R" yChannelSelector="G"/></filter></defs>
    <g filter="url(#ink)">{children}</g></svg><figcaption>{label}</figcaption></figure>;
}
function Slider({ label, options, value, change }: { label: string; options: string[]; value: number; change: (i: number) => void }) {
  return <label className="paper-slider">{label} <b>{options[value]}</b>
    <input type="range" min={0} max={options.length - 1} value={value} aria-valuetext={options[value]} onChange={e => change(+e.target.value)} />
  </label>;
}
function Switch({ choices, value, change }: { choices: string[]; value: number; change: (i: number) => void }) {
  return <div className="paper-switch">{choices.map((s,i) => <button key={s} aria-pressed={i===value} onClick={() => change(i)}>{s}</button>)}</div>;
}
function Outcome({ children }: { children: ReactNode }) { return <div className="finding" role="status">{children}</div>; }

function Attention() {
  const [strength, set] = useState(0), [selected, pick] = useState(8);
  const [model, ready] = useState<typeof import("../model/runtime.ts")>();
  const [failed, fail] = useState(false);
  useEffect(() => { import("../model/runtime.ts").then(ready, () => fail(true)); }, []);
  const net = model?.net;
  const pass = net && run(net, encode(net, CONTEXT), strength, selected);
  const weights = net && pass ? lookedAt(net, pass.att) : figures.attention.looked.before;
  const first = net && pass ? top(net, pass.probs, 1)[0] : figures.attention.strengths[0].top[0];
  return <>
    <Chart label="The last position looks back. Darker lines carry more attention, averaged over twelve heads.">
      {CONTEXT.map((word,i) => {
        const x = 36 + (i%4)*84, y = 32 + Math.floor(i/4)*43;
        return <g key={i}><path d={`M185 207 Q${x} 192 ${x} ${y+6}`} fill="none" stroke="currentColor" strokeWidth={1+weights[i]*15} opacity={Math.min(.95,.08+weights[i]*3)} />
          <text x={x} y={y} textAnchor="middle" className={i===selected ? "marked" : ""}>{word}</text></g>;
      })}
      <text x="185" y="236" textAnchor="middle" className="answer-ink">→ {first.label}</text>
    </Chart>
    <div><p>The model expects “it” after this passage. Give one earlier word extra attention. Can you change its mind?</p>
      <label>Pull toward <select value={selected} onChange={e => pick(+e.target.value)} disabled={!net}>
        {CONTEXT.map((w,i) => <option value={i} key={i}>{i+1}. {w}</option>)}</select></label>
      {net && <Slider label="Extra push" options={["None", "+1", "+2", "+3"]} value={strength} change={set} />}
      <Outcome><strong>“{first.label}” · {pct(first.value)}</strong>
        {failed ? "Offline model unavailable. Showing the measured baseline." : !net ? "Loading the local model…" :
          first.label !== "it" ? "The same weights now give a different word. This tests the effect of the push, not why the model learned that word." :
          strength === 3 ? "Still “it”. Try pulling toward word 9." : "That's the probability it assigns its top guess. Try the strongest push."}</Outcome>
    </div></>;
}
function Insurance() {
  const [scenario, set] = useState(0);
  const values = scenario ? [228,761] : [167,173];
  return <>
    <Chart label="Annual pure premium in the dataset’s unspecified units. Both scenarios use the same policies.">
      {values.map((v,i) => <g key={i} transform={`translate(12,${52+106*i})`}>
        <text>{i ? "New car" : "Average policy"}</text>
        <path d="M0 28H283" stroke="currentColor" strokeDasharray="3 5"/>
        <path d={`M0 28H${v*.36}`} stroke="currentColor" strokeWidth="14"/>
        <text x={v*.36+8} y="36">{v}</text>
      </g>)}
    </Chart>
    <div><p>9,658 claims have no recorded amount. Which estimate moves more if those claims were expensive?</p>
      <p>Assume each claim with a missing amount cost…</p>
      <Switch choices={["Nothing","As much as the others"]} value={scenario} change={set}/>
      <Outcome><strong>{scenario ? "4.4× for a new car" : "Only 6 units apart"}</strong>
        {scenario ? "173 becomes 761. The portfolio average rises by just 61. The data alone can’t tell us which assumption is right." : "The average hides where the missing amounts matter most. Change just that one assumption."}</Outcome>
    </div></>;
}
function Lasso() {
  const [penalty, set] = useState(0);
  const bits = penalty ? figures.lasso.stronger : figures.lasso.chosen;
  const exact = bits.filter(n => n===TRUE_MODEL).length, noise = bits.filter(n => n > TRUE_MODEL).length;
  return <>
    <Chart label="One column per simulated dataset. A dash means the variable survived. Only the first four belong.">
      <text x="10" y="24">Signal</text><text x="10" y="136">Noise</text>
      {bits.map((b,i) => <g key={i} transform={`translate(${11+i*7.4},0)`}>
        {Array.from({length:9},(_,j) => <path key={j} d={`M0 ${34+19*j+(j>=4?35:0)}l-1.5 13`} stroke="currentColor" strokeWidth={b&1<<j ? 3.8 : 1.4} opacity={b&1<<j ? .95 : .14} />)}
      </g>)}
    </Chart>
    <div><p>I hid four useful variables among five decoys. Cross-validation rewards good predictions. Does that also find the right four?</p>
      <Switch choices={["Cross-validation","25× penalty"]} value={penalty} change={set}/>
      <Outcome><strong>{exact} of {bits.length} exact</strong>{noise} fits kept at least one decoy. {penalty ? "The bigger penalty helps here, but can drop real signals too. This is one simulated design." : "Even a good predictor can tell the wrong story. Try a bigger penalty."}</Outcome>
    </div></>;
}
function Hunt() {
  const [days, set] = useState(1), [city, move] = useState(0);
  const a = {title:"Stage Data Analyst",company:"Acme",city:"Lille",site:"linkedin"};
  const b = { ...a, title:"Data Analyst Intern", city:city?"Paris":"Lille", site:"indeed" };
  const merge = classify(a,b,days).verdict === "merge";
  return <>
    <Chart label="An invented duplicate on two job boards, checked by the project’s matching rule.">
      <text x="10" y="42">{a.title}</text><text x="10" y="76">Acme · Lille · day 0</text>
      <text x="10" y="165">{b.title}</text><text x="10" y="199">Acme · {b.city} · day {days}</text>
      <path d={merge ? "M235 51 Q300 51 300 120 Q300 184 235 184" : "M235 51 H300 M235 184 H300"} fill="none" stroke="currentColor" strokeWidth="3" />
      <text x="310" y="128" className="answer-ink">{merge?"×1":"×2"}</text>
    </Chart>
    <div><p>I posted the same job twice in this example. Can you make the pipeline count two openings without changing the title?</p>
      <Slider label="Days between posts" value={days} options={["0","1","2","3","4","5"]} change={set}/>
      <Switch choices={["Lille", "Paris"]} value={city} change={move}/>
      <Outcome><strong>{merge ? "One offer" : "Two offers"}</strong>{merge ? "The titles match after removing internship tags. Try moving the date." :
        city ? "A different city vetoes the match, even if it was just entered incorrectly." : "The repost fell outside the two-day window. A duplicate slipped through."}</Outcome>
    </div></>;
}

const pages: Record<string, [string, () => ReactNode]> = {
  "live-model": ["Can one word change the next?", Attention],
  "lasso-ridge": ["What if it’s right for the wrong reasons?", Lasso],
  "fremtpl2-insurance": ["What does a blank cost?", Insurance],
  stagehunt: ["One job or two?", Hunt],
};
export const hasPaper = (slug:string) => Object.hasOwn(pages, slug);
const entries = projects.filter(p => hasPaper(p.slug));
export function Paper({ initial, test, close }: { initial?: string; test: boolean; close(): void }) {
  const [index, select] = useState(Math.max(0,entries.findIndex(p => p.slug===initial)));
  const [reset, clear] = useState(0), sheet = useRef<HTMLDivElement>(null);
  const p = entries[index], [question, Experiment] = pages[p.slug];
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = gsap.context(() => {
      gsap.from(sheet.current, { rotationY: -72, rotationX: 12, scale: .77, y: 55, duration: .58, ease: "power3.out", clearProps: "transform" });
      gsap.from(".fold", { rotationY: -176, duration:.68, ease:"power3.out" });
      gsap.to(".fold", { autoAlpha:0, duration:.22, delay:.4 });
    }, sheet);
    return () => ctx.revert();
  }, []);
  const turn = (dir:number) => {
    select((index+dir+entries.length)%entries.length);
    sheet.current!.closest("dialog")!.scrollTop = 0;
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
      gsap.fromTo(sheet.current!, {rotationY:dir*12}, {rotationY:0, duration:.38, clearProps:"transform"});
  };
  const fold = () => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { close(); return; }
    const page=sheet.current!;
    gsap.to(page.querySelector(".fold"), {rotationY:-175, autoAlpha:1, duration:.25, overwrite:true});
    gsap.to(page, {rotationY:65, scale:.8, opacity:0, delay:.06, duration:.24, overwrite:true, onComplete:()=>{if(page.isConnected)close()}});
  };
  return <div ref={sheet} className="paper" onKeyDown={e => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
    if (e.key==="ArrowLeft" || e.key==="ArrowRight") { e.preventDefault(); turn(e.key==="ArrowLeft"?-1:1); }
  }}>
    <div className="paper-bar"><span>{test ? "Break my work" : "Napkin notes"}　/　{p.shortTitle}</span><button data-start="" onClick={fold} aria-label="Close notebook">Close ×</button></div>
    <h2 aria-live="polite">{question}</h2>
    <div className="leaf"><Experiment key={p.slug+reset}/></div>
    <div className="paper-end">
      <div><button onClick={() => turn(-1)} aria-label="Previous project">←</button> {index+1} / {entries.length} <button onClick={() => turn(1)} aria-label="Next project">→</button></div>
      <button onClick={() => clear(reset+1)}>Reset</button><a href={p.slug==="live-model"?"/lab/":"/projects/"+p.slug+"/"}>{p.slug==="live-model"?"Open Lab":"Read case study"} ↗</a>
    </div>
    <div aria-hidden="true" className="fold"/>
  </div>;
}
