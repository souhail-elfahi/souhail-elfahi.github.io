import { useCallback, useEffect, useId, useMemo, useRef, useState, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import figures from "../data/figures.json";
import { scene } from "../engine/scene.ts";
import { allowed, initial, range, read, refused, views, write, type Lab as State, type View } from "../lab/state.ts";
import { biasFor, compare, CONTEXT, encode, MAX_STRENGTH, run, SELECTED, top } from "../model/attention.ts";
import { features, lightUp, similarityTo } from "../model/convolution.ts";
import { kept, noised, posterior, POINTS, SEEN, start } from "../model/diffusion.ts";
import { inputs, type Input } from "../model/inputs.ts";
import { fit } from "../model/regression.ts";
import { pct, ranked, type Score } from "../model/scores.ts";
import { contact } from "../site.ts";
import { Pairs, Plot } from "./charts.tsx";
import { Part } from "./bits.tsx";
import { Stage, useMedia } from "./Stage.tsx";
import { Passage } from "./Train.tsx";
import { Rule } from "./Rule.tsx";
import type { Reading } from "../model/rule.types.ts";

type Runtime = typeof import("../model/runtime.ts");
/** "push" adds a step to the browser's history, "replace" updates the current one, "none" leaves the address alone. */
type Change = (patch: Partial<State>, how?: "push" | "replace" | "none") => void;
type Props = { s: State; change: Change; rt: Runtime | null; failed: boolean; say(t: string): void };

const text: Record<View, { h: string; p: string; alt: string }> = {
  transformer: { h: "Change attention, watch the prediction", p: "A small trained transformer reads 16 words and predicts the next one. Push its attention toward one of them and compare.", alt: "The transformer in 3D: input embeddings at the bottom, then the outputs of its three blocks. Each spoke is one of the 16 words. Threads show attention." },
  train: { h: "Can it learn the rule?", p: "Type or tap four letters. Teach a tiny transformer with examples, then try to fool it.", alt: "Your transformer in 3D. Each spoke is one symbol in the current prediction." },
  convolution: { h: "Fixed filters on an image", p: "One project's data, treated as a 32 × 32 image, passes through three layers of edge, blur and contrast filters. Shine a light on it and see which project it still resembles.", alt: "An input image and three layers of smaller filtered images in 3D, ending in 128 outputs." },
  diffusion: { h: "Adding noise, step by step", p: "256 points drawn from one project's data are blurred with noise. Bayes' rule then guesses which project they came from.", alt: "The same 256 points in 3D at eight noise levels, from the data on the left to pure noise on the right." },
  regression: { h: "One heavy observation", p: "A plane is fitted through one project's results by least squares. Add an artificial point, give it weight, and watch the fit bend.", alt: "Data points in 3D with a fitted plane. Vertical threads are residuals." },
};

export function Lab() {
  const [passage, setPassage] = useState(false), [reading, setReading] = useState<Reading | null>(null);
  const [s, setS] = useState<State>(initial), [rt, setRt] = useState<Runtime | null>(null), [failed, setFailed] = useState(false), [said, say] = useState("");
  const now = useRef(s), timer = useRef(0);
  now.current = s;
  useEffect(() => {
    const load = () => { clearTimeout(timer.current); scene.focus = 0; setS(read(location.search)); };
    load(); addEventListener("popstate", load);
    import("../model/runtime.ts").then(setRt, () => setFailed(true));
    return () => { removeEventListener("popstate", load); clearTimeout(timer.current); };
  }, []);
  useEffect(() => { document.title = `${s.view === "transformer" ? "Lab: push a transformer's attention" : `Lab: ${views.find(v => v.id === s.view)!.label.toLowerCase()}`} | Souhail Elfahi`; }, [s.view]);
  const change = useCallback<Change>((patch, how = "push") => {
    const next = { ...now.current, ...patch }, url = () => location.pathname + write(now.current) + location.hash;
    now.current = next; setS(next); clearTimeout(timer.current);
    if (how === "push") { if (write(next) !== location.search) history.pushState(null, "", url()); } else if (how === "replace") timer.current = window.setTimeout(() => history.replaceState(null, "", url()), 250);
  }, []);
  const open = (e: MouseEvent, view: View) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return; e.preventDefault(); scene.focus = 0; say(""); if (view !== now.current.view) change(initial(view)); };
  const train = s.view === "train";
  const t = train && passage ? { h: "Teach a transformer from nothing", p: "Give it a few sentences and watch it learn them by heart on your device.", alt: "Your transformer reading a window of your text." } : text[s.view];
  const V = { transformer: Transformer, train: null, convolution: Convolution, diffusion: Diffusion, regression: Regression }[s.view];
  return <div className="lab" data-view={s.view} data-rule={train && !passage || undefined}>
    <header><div className="lab-title"><div><h1>{t.h}</h1><p>{t.p}</p></div>
      {train && <div role="group" aria-label="Training experiment" className="experiments live">
        <button aria-pressed={!passage} onClick={() => setPassage(false)}>Learn a rule</button>
        <button aria-pressed={passage} onClick={() => setPassage(true)}>Memorize text</button>
      </div>}</div>
      <nav aria-label="Lab views" className="views live">{views.map(v => <a key={v.id} href={`/lab/${write(initial(v.id))}`} aria-current={v.id === s.view ? "true" : undefined} onClick={e => open(e, v.id)}>{v.label}</a>)}</nav>
      {train && <label className="small-views live">Lab view <select value={s.view} onChange={e => change(initial(e.target.value as View))}>{views.map(v => <option key={v.id} value={v.id}>{v.label}</option>)}</select></label>}</header>
    <div className="bench">
      <Stage mode="lab" lab={s} still={train ? "transformer" : s.view} alt={t.alt} reading={train && !passage ? reading : undefined} />
      <div className="controls live">{V ? <V key={s.view} s={s} change={change} rt={rt} failed={failed} say={say} /> : <>
        <Rule active={!passage} read={setReading} say={say} />
        <Passage active={passage} say={say} />
      </>}</div>
      <noscript><StaticExample /></noscript>
    </div>
    <p className="sr" role="status">{said}</p>
    {train && !passage ? <div className="explain">
      <Part h="How does it learn?"><p>Each training example starts with four letters, a divider (|) and the answer. The model guesses each next symbol. A small adjustment to its weights rewards better guesses. When you test it, it gets just the four letters and the divider. Each new guess becomes part of the next question.</p></Part>
      <Part h="What does attention do?"><p>Attention lets each position read earlier symbols and itself. The bottom spokes show the input, the next three levels show the layers. Threads show how much weight each head gives a position when making the selected guess. Cyan marks the highest average across active heads. Attention weights alone don’t prove what caused a guess. Switching heads off lets you test their effect directly.</p></Part>
      <Part h="What does a win mean?"><p>We group combinations that turn into one another under the rule and reserve entire groups for testing. All four guesses must match. A high score shows generalization to new combinations of familiar letters at this length. It tells us nothing about longer strings or natural language. This browser model is separate from my Elfy project.</p></Part>
    </div> : <Notes view={s.view} rt={rt} s={s} />}
    <nav className="after" aria-label="Continue"><a href="/projects/live-model/">Read the case study</a><a href={`${contact.github}/souhail-elfahi.github.io/tree/main/src/model`}>View the code</a><a href="/projects/">Explore more projects</a></nav>
  </div>;
}

/* ---- Pieces shared by the views ---- */
function Slider({ k, label, value, change, say, show, ends }: { k: "strength" | "row" | "col" | "light" | "noise" | "x" | "y" | "weight"; label: string; value: number; change: (v: number) => void; say?: () => void; show: string; ends?: [string, string] }) {
  const id = useId(), [lo, hi, step] = range(k);
  return <div className="slider"><label htmlFor={id}>{label} <output>{show}</output></label><input id={id} name={k} type="range" min={lo} max={hi} step={step} value={value} aria-valuetext={show} onChange={e => change(+e.target.value)} onPointerUp={say} onKeyUp={say} />
    {ends && <p className="ends"><span>{ends[0]}</span><span>{ends[1]}</span></p>}</div>;
}
function InputChoice({ s, change }: Pick<Props, "s" | "change">) {
  const id = useId(), no = refused[s.view] ?? {};
  return <div className="choice"><label htmlFor={id}>Input data</label><select id={id} value={s.input} aria-describedby={`${id}n`} onChange={e => change({ input: e.target.value as Input })}>
    {[...allowed[s.view], ...Object.keys(no) as Input[]].map(i => <option key={i} value={i} disabled={i in no}>{inputs[i].label} ({inputs[i].project}){i in no ? ", not available" : ""}</option>)}</select>
    {Object.keys(no).length > 0 && <p className="fine" id={`${id}n`}>{Object.entries(no).map(([i, w]) => `${inputs[i as Input].label}: ${w![0].toLowerCase()}${w!.slice(1)}`).join(" ")}</p>}</div>;
}
/** The winner is always first. Small screens show three and keep the rest one tap away. */
export function Scores({ list, note }: { list: Score[]; note: string }) {
  const small = useMedia("(max-width: 899px)"), [all, setAll] = useState(false), shown = small && !all ? list.slice(0, 3) : list;
  return <div className="tally"><ol>{shown.map((x, i) => <li key={x.id} className={i ? "" : "win"}><span>{x.label}</span><i><i style={{ width: `${x.value * 100}%` }} /></i><b>{pct(x.value)}</b></li>)}</ol>
    {small && list.length > 3 && <button type="button" className="link" aria-expanded={all} onClick={() => setAll(a => !a)}>{all ? "Show the top three" : `Show all ${list.length}`}</button>}<p className="fine">{note}</p></div>;
}
const Wait = ({ failed }: { failed: boolean }) => <p className="wait">{failed ? "The model couldn't load. Check your connection and reload the page." : "Loading the model…"}</p>;
const Acts = ({ children, reset, random }: { children?: ReactNode; reset(): void; random(): void }) => <p className="acts">{children}<button type="button" className="btn" onClick={reset}>Reset</button><button type="button" className="btn" onClick={random}>Random example</button></p>;
const some = (n: number) => Math.floor(Math.random() * n), other = <T,>(list: T[], not: T) => { const l = list.filter(x => x !== not); return l[some(l.length)] ?? not; };

/* ---- 1. Transformer: the attention experiment ---- */
const base = figures.attention.strengths[0].top;
function Transformer({ s, change, rt, failed, say }: Props) {
  const small = useMedia("(max-width: 899px)"), calm = useMedia("(prefers-reduced-motion: reduce)"), [all, setAll] = useState(false), [playing, setPlaying] = useState(false), frame = useRef(0);
  const c = useMemo(() => rt && compare(rt.net, encode(rt.net, CONTEXT), s.strength, s.token), [rt, s.strength, s.token]);
  const word = CONTEXT[s.token], was = c?.before[0] ?? base[0], is = c?.after[0] ?? (s.strength ? null : base[0]);
  const rows = c?.rows ?? (s.strength ? [] : base.map(b => ({ word: b.label, before: b.value, after: b.value })));
  const shown = small && !all ? rows.filter((r, i) => i < 3 || r.word === was.id) : rows;
  const speak = (st: State) => { if (!rt) return; const q = compare(rt.net, encode(rt.net, CONTEXT), st.strength, st.token); say(st.strength ? `Strength ${st.strength.toFixed(2)} toward “${CONTEXT[st.token]}”. Most likely next word: “${q.after[0].label}”, ${pct(q.after[0].value)}. Without the push: “${q.before[0].label}”, ${pct(q.before[0].value)}.` : `No push. Most likely next word: “${q.before[0].label}”, ${pct(q.before[0].value)}.`); };
  const stop = useCallback(() => { if (!frame.current) return; cancelAnimationFrame(frame.current); frame.current = 0; scene.focus = 0; scene.wake(1600); setPlaying(false); }, []);
  useEffect(() => { addEventListener("popstate", stop); return () => { removeEventListener("popstate", stop); stop(); }; }, [stop]);
  /** Overview, close to the word while the strength rises, then back to where the result can be read. */
  const show = () => {
    stop();
    if (calm) { change({ strength: MAX_STRENGTH }); speak({ ...s, strength: MAX_STRENGTH }); return; }
    setPlaying(true); change({ strength: 0 }, "none"); scene.focus = 1;
    let t0 = 0;
    const step = (now: number) => {
      t0 ||= now;
      const t = (now - t0) / 1000, k = Math.min(1, Math.max(0, (t - .9) / 2.3)), v = Math.round(k * k * (3 - 2 * k) * MAX_STRENGTH * 20) / 20;
      if (t > 3.5) { frame.current = 0; scene.focus = 0; scene.wake(2400); setPlaying(false); change({ strength: MAX_STRENGTH }); speak({ ...s, strength: MAX_STRENGTH }); return; }
      change({ strength: v }, "none"); frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  };
  /** From rest, choosing a word pushes it fully: at strength 0 nothing would move. A strength set by hand is kept. */
  const pick = (token: number) => { stop(); const strength = playing || !s.strength ? MAX_STRENGTH : s.strength; change({ token, strength }); speak({ ...s, token, strength }); };
  const flips = useMemo(() => !!rt && top(rt.net, run(rt.net, encode(rt.net, CONTEXT), MAX_STRENGTH, s.token).probs, 1)[0].id !== was.id, [rt, s.token, was.id]);
  const note = !s.strength ? "At strength 0 there is no push, so both sides match. Choose a word to push toward it."
    : !is ? "" : is.id !== was.id ? `The push changed the prediction from “${was.label}” to “${is.label}”.`
    : flips ? `Still “${was.label}”. A stronger push toward “${word}” changes it.` : `Still “${was.label}”. Pushing toward “${word}” doesn't change the prediction. Try “${CONTEXT[SELECTED]}”.`;
  return <>
    <div className="tokens" role="group" aria-label="Input words. Choose the one to push attention toward.">{CONTEXT.map((w, i) => <button type="button" key={i} aria-pressed={i === s.token} aria-label={`${w === "." ? "full stop" : w}, word ${i + 1} of 16`} onClick={() => pick(i)}>{w}</button>)}<span className="blank" aria-hidden="true">?</span></div>
    <div className="answer"><p><span>Next word, no push</span><b>{was.label}</b><i>{pct(was.value)}</i></p><p className={is && is.id !== was.id ? "changed" : ""}><span>Next word, pushed toward “{word}”</span>{is ? <><b>{is.label}</b><i>{pct(is.value)}</i></> : <Wait failed={failed} />}</p></div>
    <p className="outcome">{note}</p>
    <Slider k="strength" label="Strength of the push" value={s.strength} show={s.strength.toFixed(2)} ends={["0, untouched", "3"]} change={v => { stop(); change({ strength: v }, "replace"); }} say={() => speak(s)} />
    <Acts reset={() => { stop(); change(initial("transformer")); speak(initial("transformer")); }} random={() => { stop(); const n = { ...s, token: other(CONTEXT.map((_, i) => i), s.token), strength: 1.5 + some(7) * .25 }; change(n); speak(n); }}>
      <button type="button" className="btn solid" onClick={playing ? stop : show} disabled={!rt}>{playing ? "Stop" : "Show the intervention"}</button></Acts>
    {rows.length > 0 && <Pairs rows={shown} before="no push" after={`strength ${s.strength.toFixed(2)}`} label="Most likely next words, before and after" />}
    {small && (all || rows.length > shown.length) ? <button type="button" className="link" aria-expanded={all} onClick={() => setAll(a => !a)}>{all ? "Show fewer words" : `Show all ${rows.length} words`}</button> : null}
  </>;
}

/* ---- 2. Convolution ---- */
function Convolution({ s, change, rt, failed }: Props) {
  const list = useMemo(() => { if (!rt) return null; const f = features(lightUp(rt.image[s.input], { row: s.row, col: s.col, amount: s.light })), p = similarityTo(rt.references, f.out); return ranked(rt.dense.map((id, i) => ({ id, label: inputs[id].label, value: p[i] }))); }, [rt, s]);
  const pad = useRef<HTMLCanvasElement>(null);
  useEffect(() => { // the input as the filters receive it
    if (!rt) return;
    const g = pad.current!.getContext("2d")!, d = g.createImageData(32, 32), lit = lightUp(rt.image[s.input], { row: s.row, col: s.col, amount: s.light }), src = rt.image[s.input];
    for (let i = 0; i < 1024; i++) { const v = Math.min(1, src[i]), e = Math.min(1, (lit[i] - src[i]) * 1.2); d.data.set([22 + v * 219 * (1 - e * .55), 21 + v * 216 * (1 - e * .1) + e * 40, 19 + v * 207 + e * 70, 255], i * 4); }
    g.putImageData(d, 0, 0);
  }, [rt, s]);
  const aim = (e: PointerEvent<HTMLCanvasElement>) => { if (e.type === "pointermove" && !e.buttons) return; const b = e.currentTarget.getBoundingClientRect(), at = (v: number) => Math.min(31, Math.max(0, Math.floor(v * 32))); if (e.type === "pointerdown") e.currentTarget.setPointerCapture(e.pointerId); change({ col: at((e.clientX - b.x) / b.width), row: at((e.clientY - b.y) / b.height), light: s.light || 1 }, "replace"); };
  return <>
    <InputChoice s={s} change={change} />
    <div className="aim"><canvas ref={pad} width="32" height="32" onPointerDown={aim} onPointerMove={aim} role="img" aria-label={`Input image: ${inputs[s.input].label}. Light at row ${s.row + 1}, column ${s.col + 1}.`} />
      <div><p className="fine">Press or drag on the image to move the light, or use the sliders.</p>
        <Slider k="light" label="Light" value={s.light} show={s.light ? s.light.toFixed(2) : "off"} change={v => change({ light: v }, "replace")} />
        <Slider k="row" label="Row" value={s.row} show={`${s.row + 1} of 32`} change={v => change({ row: v }, "replace")} /><Slider k="col" label="Column" value={s.col} show={`${s.col + 1} of 32`} change={v => change({ col: v }, "replace")} /></div></div>
    <h2>Similarity to each project's image</h2>{list ? <Scores list={list} note="Shares add up to 100%. They compare the filters' 128 outputs with each project's own, relative to the distance between the two closest projects. They are not probabilities of being right." /> : <Wait failed={failed} />}
    <Acts reset={() => change(initial("convolution"))} random={() => change({ input: other(allowed.convolution, s.input), row: 4 + some(24), col: 4 + some(24), light: .5 + some(5) * .25 })} />
  </>;
}

/* ---- 3. Diffusion ---- */
function Diffusion({ s, change, rt, failed }: Props) {
  const x0 = useMemo(() => rt && start(rt.weights[s.input]), [rt, s.input]);
  const list = useMemo(() => { if (!rt || !x0) return null; const p = posterior(noised(x0, s.noise), s.noise, rt.densities); return ranked(rt.names.map((id, i) => ({ id, label: inputs[id].label, value: p[i] }))); }, [rt, x0, s.noise]);
  const left = pct(Math.max(0, kept(s.noise)));
  return <>
    <InputChoice s={s} change={change} />
    <Slider k="noise" label="Noise level, t" value={s.noise} show={s.noise.toFixed(2)} ends={["0, the data", "1, pure noise"]} change={v => change({ noise: v }, "replace")} />
    <p className="fact">Signal left in the points: <b>{left}</b> of their variance.</p>
    <h2>Which project did the points come from?</h2>{list ? <Scores list={list} note={`Posterior probability from ${SEEN} of the ${POINTS} points, if all five projects were equally likely at first and each point was drawn independently.`} /> : <Wait failed={failed} />}
    <Acts reset={() => change(initial("diffusion"))} random={() => change({ input: other(allowed.diffusion, s.input), noise: +(.1 + some(8) * .1).toFixed(2) })} />
  </>;
}

/* ---- 4. Regression ---- */
const num = (v: number) => { const a = Math.abs(v); return v.toLocaleString("en", { maximumFractionDigits: a < .1 ? 4 : a < 10 ? 3 : 1 }); };
function Regression({ s, change, rt, failed }: Props) {
  const r = useMemo(() => {
    if (!rt) return null;
    const f = rt.fields[s.input], c = rt.cells[s.input], heavy = { x1: s.x / 50 - 1, x2: 0, y: f.min + s.y / 100 * (f.max - f.min), weight: s.weight }, at = (q: { at: number[] }, t: number) => Math.min(...q.at) + (Math.max(...q.at) - Math.min(...q.at)) * t;
    return { f, heavy, a: fit(c), b: fit(c, heavy), x: (t: number) => at(f.x, t), y: (t: number) => at(f.y, t) };
  }, [rt, s]);
  if (!r) return <><InputChoice s={s} change={change} /><Wait failed={failed} /></>;
  const { f, a, b } = r, bad = !a.ok ? a.why : !b.ok ? b.why : "";
  return <>
    <InputChoice s={s} change={change} />
    <h2>The artificial point</h2>
    <Slider k="weight" label="Weight" value={s.weight} show={s.weight ? `counts as ${s.weight} cells` : "0, ignored"} change={v => change({ weight: v }, "replace")} />
    <Slider k="x" label={`Position, ${f.x.name}`} value={s.x} show={`${num(r.x(s.x / 100))} ${f.x.unit}`} change={v => change({ x: v }, "replace")} />
    <Slider k="y" label={`Value, ${f.value.name}`} value={s.y} show={num(r.heavy.y)} change={v => change({ y: v }, "replace")} />
    {bad || !a.ok || !b.ok ? <p className="wait">{bad}</p> : <>
      <table className="fit"><caption>What the plane predicts for {f.value.name}, in {f.value.unit}, with {f.y.name} at {num(r.y(.5))}</caption><thead><tr><th scope="col">{f.x.name}</th><th scope="col">Data only</th><th scope="col">With the point</th></tr></thead>
        <tbody>{([["low", -1], ["middle", 0], ["high", 1]] as const).map(([w, x]) => <tr key={w}><th scope="row">{w}, {num(r.x((x + 1) / 2))}</th><td>{num(a.at(x, 0))}</td><td>{num(b.at(x, 0))}</td></tr>)}
          <tr className="sum"><th scope="row">R² on the data</th><td>{a.r2.toFixed(3)}</td><td>{b.r2.toFixed(3)}</td></tr></tbody></table>
      <p className="fine">Fitted on {a.n} valid cells{a.excluded ? `. ${a.excluded} excluded cells are never used` : ""}. R² is 1 minus the squared errors on those cells divided by their spread around the mean. Below zero, the plane does worse than the mean.</p></>}
    <Acts reset={() => change(initial("regression"))} random={() => change({ input: other(allowed.regression, s.input), x: some(5) * 25, y: some(5) * 25, weight: 20 + some(8) * 20 })} />
  </>;
}

/* ---- What each view shows, and what it can't ---- */
function Notes({ view, rt, s }: { view: View; rt: Runtime | null; s: State }) {
  const f = rt?.fields[s.input];
  if (view === "transformer") return <div className="explain">
    <Part h="How to use it"><p>Choose a word, then drag the slider or press “Show the intervention”. With a keyboard, use Tab to reach a control, Enter to choose a word and the arrow keys on the slider. The sentence stays fixed, so any change comes from the push.</p></Part>
    <Part h="What the push does"><p>It adds a bias to the attention scores before the softmax, in every head and layer. The chosen word gets the full strength and its neighbours get less:</p>
      <pre tabIndex={0} role="region" aria-label="Formula"><code>{"bias[j] = strength * exp(-((j - selected) ** 2) / 3)"}</code></pre><BiasPlot s={s} /></Part>
    <Part h="What you see"><ul><li>Bottom level: the input embeddings. The three above it: the outputs of the three transformer blocks.</li><li>Each spoke is a word, and each block one of its 32 activations. Height is size, ivory is positive, gray is negative. Cyan marks the words you push.</li><li>Threads are attention weights from the model's 4 heads. The bright path follows the strongest link back from the prediction.</li><li>The ground is the training loss around the trained weights, on a log scale. Light and camera are decoration.</li></ul></Part>
    <Part h="What it can't tell you"><ul><li>The model has memorised its 604 training words and was never tested on held-out text. Its confidence says nothing about language in general.</li><li>A strong push takes it outside what it was trained on.</li><li>A bright path shows where the model looked. It doesn't prove what caused the prediction.</li></ul></Part></div>;
  if (view === "train") return <div className="explain">
    <Part h="What happens"><p>Your text is split into words and punctuation marks. The model reads it in a loop, using windows of 16 tokens that wrap from the end to the beginning. It learns to guess the next token. To recite, it starts with your first token and feeds back its guesses. The score tests each next token on that same passage, using its real context.</p></Part>
    <Part h="What you see"><ul><li>The 3D view is your model reading the first 16 words of your text. The bottom level is its input, the three above are its layers. Taller blocks mean stronger activity, on a fixed scale: watch it rise from nearly flat as it learns.</li><li>The threads are its attention: which earlier words it looks at. Switched-off heads lose their threads.</li></ul></Part>
    <Part h="What it can't tell you"><ul><li>It learns only your text, by heart. It can't answer questions, and it knows no word you didn't give it.</li><li>It is not Elfy. Elfy is a separate, far larger model that is still in training.</li></ul></Part></div>;
  if (view === "convolution") return <div className="explain">
    <Part h="What you see"><p>Each layer halves the image and applies fixed 3 × 3 filters: horizontal and vertical edges first, then a blur and a contrast filter twice. The last strip is the 128 outputs. Cyan follows the light through the layers.</p></Part>
    <Part h="Limits"><ul><li>Nothing here is trained. The filters are written by hand, so this is not a classifier and has no accuracy to report.</li><li>With the light off, each image matches itself, by construction.</li><li>{f?.derived.startsWith("Inter") ? "This input is interpolated between 24 simulated points, so its 1,024 pixels are not independent observations." : "The images are data tables drawn as pixels, not photographs."}</li></ul></Part></div>;
  if (view === "diffusion") return <div className="explain">
    <Part h="What you see"><p>Each slice holds the same 256 points at a different noise level. Points start where the data has high values. Noise follows a cosine schedule, and the bright slices are near the level you chose.</p></Part>
    <Part h="Limits"><ul><li>This is only the forward half of diffusion. No network is trained, and nothing is generated.</li><li>The guess knows the five candidate datasets and the exact noise level. A real problem gives you neither.</li><li>Points are samples from a data table, so they show its shape, not individual records.{s.input === "pricing" && " Cells the insurance study excludes are never sampled."}</li></ul></Part></div>;
  return <div className="explain">
    <Part h="What you see"><p>Each block is one cell of the project's results. The tiles are the fitted plane, the threads are residuals, and the cyan block is the artificial point. Flat marks on the ground are cells the study excluded.</p>{f && <p>{f.note}</p>}</Part>
    <Part h="Limits"><ul><li>The artificial point is invented. It shows how one heavy observation can bend a fit, and it isn't part of any project's results.</li><li>Each cell counts once, however many observations it summarises.</li><li>A plane is a simple description. A low R² means the surface isn't flat, not that the data is wrong.</li></ul></Part></div>;
}
const BiasPlot = ({ s }: { s: State }) => { const b = [...biasFor(s.strength, s.token)]; return <figure><Plot dots={false} xs={b.map((_, i) => i + 1)} lines={[{ name: `bias at strength ${s.strength.toFixed(2)}`, v: b }]} max={3} yTicks={[0, 1.5, 3]} height={120} x="position in the sentence" y="added to the score" ticks={[1, 4, 8, 12, 16]} label={`Bias by position. The highest value, ${b[s.token].toFixed(2)}, is at word ${s.token + 1}, “${CONTEXT[s.token]}”.`} /></figure>; };

const StaticExample = () => { const [a, , , z] = figures.attention.strengths; return <div className="controls">
  <p><b>Static example.</b> The live experiment needs JavaScript. These numbers were computed from the same model when the site was built.</p>
  <p className="sentence">{CONTEXT.map((w, i) => i === 8 ? <mark key={i}>{w} </mark> : `${w} `)}<b>?</b></p>
  <div className="answer"><p><span>Next word, no push</span><b>{a.top[0].label}</b><i>{pct(a.top[0].value)}</i></p><p className="changed"><span>Next word, pushed toward “model”</span><b>{z.top[0].label}</b><i>{pct(z.top[0].value)}</i></p></div>
  <Pairs rows={figures.attention.rows} before="no push" after="strength 3" label="Most likely next words, before and after" /></div>; };
