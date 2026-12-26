import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { scene } from "../engine/scene.ts";
import { BATCH, display, encode, HEADS, LETTERS, partition, REVERSE, STEPS, target, type Exact } from "../model/rules.js";
import { H, L } from "../model/train.js";
import type { Command, Prediction, Reading, Reply } from "../model/rule.types.ts";
import { useMedia } from "./Stage.tsx";

type Props = { active: boolean; read(value: Reading | null): void; say(message: string): void };
const spell = (word: string) => Array.from(word, c => c === "|" ? "divider" : c).join(", ");
const example = (word: string, order: string) => display(target(encode(word), order));
const format = (n: number) => n.toLocaleString("en-GB");
const secs = (ms: number) => (ms / 1000).toFixed(2) + " s";
const oneOf = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];

export function Rule(props: Props) {
  const [setup, setSetup] = useState({ order: REVERSE, seed: 1, version: 0 });
  return <Experiment key={setup.version} {...props} {...setup}
    reset={(order, seed) => setSetup({ order, seed, version: setup.version + 1 })} />;
}

type Setup = { order: string; seed: number; reset(order: string, seed: number): void };
function Experiment({ order, seed, reset, active, read, say }: Props & Setup) {
  const split = useMemo(() => partition(order), [order]);
  const [input, setInput] = useState(() => split.reserved(encode("ABED")) ? "ABED" : display(split.test.find(x => new Set(x).size === 4)!));
  const [r, setReport] = useState<Prediction>(), [score, setScore] = useState<Exact>(), [baseline, setBaseline] = useState<Exact>();
  const [failed, setFailed] = useState(false), [reveal, setReveal] = useState(false), [selected, select] = useState(0);
  const [written, setWritten] = useState(1), calm = useMedia("(prefers-reduced-motion: reduce)");
  const worker = useRef<Worker | null>(null), request = useRef(0), first = useRef(true);
  const send = (command: Command) => worker.current?.postMessage({ ...command, id: ++request.current });
  useEffect(() => {
    let w: Worker;
    try { w = new Worker(new URL("../model/rule.worker.ts", import.meta.url), { type: "module" }); }
    catch { setFailed(true); return; }
    worker.current = w;
    w.onerror = () => setFailed(true);
    w.onmessage = ({ data }: MessageEvent<Reply>) => {
      if (data.id !== request.current) return;
      if (data.prediction) setReport(data.prediction);
      setScore(data.score);
      setBaseline(data.baseline);
    };
    send({ type: "init", order, seed, input });
    return () => { ++request.current; w.terminate(); worker.current = null; };
  }, []);
  useEffect(() => {
    if (!first.current || !active) send({ type: active ? "show" : "hide" });
    first.current = false;
  }, [active]);

  const ready = r?.input === input, done = r?.step === STEPS, step = r?.step ?? 0;
  const held = split.reserved(encode(input)), off = r?.off ?? [], masked = !!off.length;
  const expected = example(input, order), mismatch = ready ? [...expected].findIndex((v, i) => v !== r.output[i]) : -1;
  // Derive visibility during render, before either the DOM or live region sees
  // the finished output. Challenge changes reset the count in the same event.
  const visible = done && !calm ? written : 4;
  const full = visible === 4, current = full ? selected : visible - 1;
  // Reports already contain all four actual forward passes. Pace the reveal only
  // for a completed run or a new challenge, never for a head comparison.
  useEffect(() => {
    if (!done || !ready || !active || written === 4) return;
    if (calm) { setWritten(4); return; }
    const id = window.setTimeout(() => setWritten(written + 1), 240);
    return () => clearTimeout(id);
  }, [done, ready, input, active, calm, written]);
  useEffect(() => {
    if (!active || !ready) return;
    const index = current, pass = r.trace[index];
    scene.yours = { ...pass, version: r.step };
    scene.wake(350);
    read({ pass, index, active: HEADS.length - r.off.length });
    return () => { scene.yours = null; read(null); };
  }, [r, active, ready, current, read]);
  useEffect(() => {
    if (active && done && full && ready) say(`Step ${step}. The model guessed ${spell(r.output)}. ${mismatch < 0 ? "All four correct." : "First mismatch at position " + (mismatch + 1) + "."}`);
  }, [done, full, ready, input, r?.output, active]);

  function challenge(next: string) {
    if (input === next) return;
    setWritten(1);
    setInput(next);
    setReveal(false);
    select(0);
    send({ type: "challenge", input: next });
  }
  const unseen = useMemo(() => split.test.map(display).filter(word => word !== input), [split, input]);
  const presets = useMemo(() => [
    { name: "Palindrome", words: unseen.filter(w => w[0] === w[3] && w[1] === w[2] && w[0] !== w[1]) },
    { name: "Repeats", words: unseen.filter(w => new Set(w).size === 2 && w !== [...w].reverse().join("")) },
    { name: "Change one letter", words: unseen.filter(w => [...w].filter((c, i) => c !== input[i]).length === 1) },
  ], [unseen, input]);
  const mask = (next: string[]) => {
    send({ type: "mask", off: next });
  };
  const restart = () => reset(order, seed);
  const inspect = (index: number) => {
    select(index);
    if (matchMedia("(max-width: 899px)").matches) document.querySelector(".trace")?.scrollIntoView({ block: "center", behavior: calm ? "instant" : "smooth" });
  };
  const pairs = useMemo(() => {
    const words = ["CAFE", "BEEF", "DEAF", "EDGE", "BEAD", "HEAD", "EACH", "CAGE"].filter(w => !split.reserved(encode(w)));
    return words.length >= 2 ? words.slice(0, 2) : split.train.filter(x => new Set(x).size === 4).slice(0, 2).map(display);
  }, [split]);
  return <div className="rule-lab" hidden={!active}>
    <div className="play">
      <div className="examples">
        <p>{order === REVERSE ? "Read backwards" : "Read in order " + [...order].join(" ")}</p>
        {pairs.map(word => <span key={word}>{word} <i>→</i> {example(word, order)}</span>)}
      </div>
      <Challenge input={input} change={challenge} guess={ready ? r.output : ""} visible={visible} current={current}
        title={masked ? off.length === HEADS.length ? "Attention off" : "Heads changed" : done ? "Its answer" : step ? "Its guess now" : "Untrained guess"}
        inspect={inspect} wrong={done && full ? mismatch : -1} />
      <div className="pool">
        <p className="fine">{held ? <><b>Reserved</b> · never used for training</> :
          <>Training pool · {ready && step ? `sampled ${r.samples} time${r.samples === 1 ? "" : "s"}` : "may be used to teach it"}</>}</p>
        {!done && <button type="button" className="link" onClick={() => challenge(oneOf(unseen))}>Another unseen</button>}
      </div>
      {failed ? <p role="alert">The training worker could not start. <button className="link" onClick={restart}>Try again</button></p> : !done ? <>
        <div className="acts teach">
          <button className="btn solid" disabled={!ready} onClick={() => send({ type: r?.running ? "pause" : "train" })}>
            {r?.running ? "Pause" : step ? "Resume" : "Teach it"}
          </button>
          {step ? <><span className="step">Step {step} of {STEPS}</span><button className="link" onClick={restart}>Start fresh</button></> :
            <span className="fine">From scratch, on your device.</span>}
        </div>
        {step > 0 && <progress value={step} max={STEPS} aria-label="Training steps" />}
      </> : <>
        <div className="outcome-line">
          <p>{ready && full ? mismatch < 0 ? <b>All four correct.</b> : `First miss at position ${mismatch + 1}.` : "Writing…"}</p>
          <button className="link" aria-expanded={reveal} onClick={() => setReveal(!reveal)}>{reveal ? "Hide answer" : "Reveal answer"}</button>
        </div>
        {reveal && <p className="expected">Expected <b>{[...expected].join(" ")}</b>{ready && full && mismatch >= 0 && <span> · got {spell(r.output[mismatch])} instead of {expected[mismatch]}</span>}</p>}
        <div className="acts compare">
          <button className="btn solid" disabled={!ready || !full} onClick={() => mask(masked ? [] : HEADS)}>{masked ? "Restore attention" : "Switch attention off"}</button>
          <button className="btn" onClick={() => challenge(oneOf(unseen))}>Try to fool it</button>
        </div>
      </>}
      {ready && step > 0 && <div className="history">
        <span>Untrained <b>{r.original}</b></span>
        {r.intact && <span>All on <b>{r.intact}</b></span>}
        <span>{masked ? "Now" : done ? "Trained" : "Current"} <b>{full ? r.output : "…"}</b></span>
      </div>}
      <p className="fine hint">{!done ? <>
        {ready && r.output.includes("|") && <>The divider <b>|</b> separates the question from the answer. It counts as a miss. </>}Select a guess to see how it was made.
      </> : <>
        {off.length === HEADS.length ? "It can no longer look back at the letters." : masked ? "Only the selected heads can look back." : "Attention lets it look back at earlier letters."} Weights frozen at step {step}.
      </>}</p>
      {done && <Result score={score} baseline={masked ? baseline : undefined} />}
      {done && score?.miss && input !== score.miss && off.length < HEADS.length &&
        <button className="link" onClick={() => challenge(score.miss!)}>Try a combination it missed</button>}
    </div>
    <div className="more">
      {done && <>
        <div className="presets">{presets.map(p => <button key={p.name} className="link" disabled={!p.words.length} onClick={() => challenge(oneOf(p.words))}>{p.name}</button>)}
          <button className="link" onClick={restart}>Start fresh</button></div>
        <details><summary>Switch individual heads · {HEADS.length - off.length} of {HEADS.length} on</summary>
          <p className="fine">Each head gives the model a way to look back. Change any head and compare the same test with the weights frozen.</p>
          <div className="heads" role="group" aria-label="Rule attention heads">{Array.from({ length: L }, (_, l) => <p key={l}><span>Layer {l + 1}</span>{HEADS.slice(l * H, l * H + H).map((id, h) =>
            <button key={id} aria-pressed={!off.includes(id)} aria-label={`Rule layer ${l + 1}, head ${h + 1}`} onClick={() => mask(off.includes(id) ? off.filter(x => x !== id) : [...off, id])}>{h + 1}</button>)}</p>)}</div>
          {masked && off.length < HEADS.length && <button className="link" onClick={() => mask(HEADS)}>Switch all off</button>}
        </details>
      </>}
      {step > 0 && ready && <details className="snapshots" open={!done}>
        <summary>Guesses along the way</summary>
        <div>{r.snapshots.map(s => <span key={s.step}>Step {s.step}<b>{s.output}</b></span>)}</div>
        <p className="fine">The same challenge at earlier steps, with all heads on.</p>
      </details>}
      <Editor order={order} seed={seed} reset={reset} />
      <details className="method"><summary>How the test works</summary>
        <p>From {format(split.train.length + split.test.length)} inputs, we reserve {format(split.test.length)} for the final test. The rest can be sampled more than once. The two examples above illustrate the rule and may or may not be drawn.</p>
        <p>We make {STEPS} updates, each from {BATCH} independent examples. The model gets the letters, the divider and its own guesses. It never receives the rule or the correct answers at test time.</p>
        {r && <p>{format(r.params)} parameters · seed {seed} · {secs(r.trainingMs)} training{score && ` · ${secs(score.ms)} testing this setting`}. Times count computation only.</p>}
        <p>Only full sequences count. This tests new combinations of known symbols at one length. It says nothing about longer inputs or natural language. Elfy is a separate project.</p>
      </details>
    </div>
  </div>;
}

function Result({ score, baseline }: { score?: Exact; baseline?: Exact }) {
  const count = (s: Exact) => s.checked < s.total ? `Checking ${s.checked} of ${s.total}…` : `${s.hits} / ${s.total}`;
  return <div className="rule-score">
    <span>Whole sequences correct<br /><small>Reserved set{baseline && " · all on " + count(baseline)}</small></span>
    <b data-complete={!!score && score.checked === score.total}>{score ? count(score) : "Checking…"}</b>
    <span role="status" className="sr">{score && score.checked === score.total && `${score.hits} of ${score.total} whole sequences correct.`}</span>
  </div>;
}

type ChallengeProps = {
  input: string; change(word: string): void; guess: string; visible: number; current: number;
  title: string; inspect(index: number): void; wrong: number;
};
function Challenge({ input, change, guess, visible, current, title, inspect, wrong }: ChallengeProps) {
  const [at, setAt] = useState(0), [error, setError] = useState(false);
  const fields = useRef<(HTMLInputElement | null)[]>([]);
  const focus = (i: number) => { fields.current[i]?.focus(); fields.current[i]?.select(); };
  function put(i: number, raw: string, keyboard: boolean) {
    const s = raw.toUpperCase().replace(/\s/g, "");
    setError(!/^[A-H]{1,4}$/.test(s));
    if (!/^[A-H]{1,4}$/.test(s)) return;
    const from = s.length === 4 ? 0 : i;
    change((input.slice(0, from) + s + input.slice(from + s.length)).slice(0, 4));
    const next = (from + s.length) % 4;
    if (keyboard) focus(next);
    setAt(next);
  }
  function key(e: KeyboardEvent, i: number) {
    if (!e.altKey && !e.ctrlKey && !e.metaKey && /^[a-h]$/i.test(e.key)) {
      e.preventDefault();
      put(i, e.key, true);
      return;
    }
    if (["Backspace", "ArrowLeft", "ArrowRight"].includes(e.key)) {
      e.preventDefault();
      focus((i + (e.key === "ArrowRight" ? 1 : 3)) % 4);
    }
  }
  return <>
    <div className="symbols">
      <div><h2>Your secret</h2><div className="slots">
        {[...input].map((c, i) => <input key={i} ref={el => { fields.current[i] = el; }} aria-label={`Secret letter ${i + 1} of 4, A to H`}
          value={c} data-active={at === i || undefined} autoComplete="off" spellCheck={false} inputMode="text"
          onFocus={e => { setAt(i); e.currentTarget.select(); }} onClick={() => focus(i)} onKeyDown={e => key(e, i)}
          onPaste={e => { e.preventDefault(); put(i, e.clipboardData.getData("text"), true); }}
          onChange={e => put(i, e.nativeEvent instanceof InputEvent ? e.nativeEvent.data ?? "" : e.target.value, true)} />)}
      </div></div>
      <span aria-hidden="true">→</span>
      <div><h2>{title}</h2><div className="slots predictions">
        {Array.from({ length: 4 }, (_, i) => {
          const c = i < visible && guess[i];
          return <button key={i} disabled={!c} data-divider={c === "|" || undefined} data-miss={i === wrong || undefined} aria-pressed={i === current}
            aria-label={`Guess ${i + 1}, ${c ? spell(c) : "pending"}. Show how it was made`} onClick={() => inspect(i)}>{c || "·"}</button>;
        })}
      </div></div>
    </div>
    <div className="alphabet" role="group" aria-label="Choose letters A to H">{[...LETTERS].map(c =>
      <button key={c} aria-label={`Put ${c} in position ${at + 1}`} onClick={() => put(at, c, false)}>{c}</button>)}</div>
    {error && <p role="alert" className="fine">Use A through H. You can paste four letters at once.</p>}
  </>;
}

function Editor({ order, seed, reset }: Setup) {
  const [draft, edit] = useState(order), [chosen, choose] = useState<number | null>(null);
  const [nextSeed, setSeed] = useState(seed);
  function swap(a: number, b: number) {
    const next = [...draft];
    [next[a], next[b]] = [next[b], next[a]];
    edit(next.join(""));
    choose(null);
  }
  return <details className="rule-editor"><summary>Make your own rule</summary>
    <p>Pick two numbers to swap them, or drag one onto another. Each number points to a letter in the input. Only the examples show the model your rule.</p>
    <div className="permutation">{[...draft].map((n, i) =>
      <button key={i} draggable aria-pressed={chosen === i} aria-label={`Output ${i + 1} uses input ${n}`}
        onClick={() => chosen === null ? choose(i) : swap(chosen, i)}
        onDragStart={e => e.dataTransfer.setData("text/plain", String(i))}
        onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); const from = e.dataTransfer.getData("text/plain"); if (/^[0-3]$/.test(from)) swap(+from, i); }}>{n}</button>)}</div>
    <p aria-live="polite">For example, <b>ABCD → {example("ABCD", draft)}</b></p>
    <div className="acts"><button className="link" onClick={() => { edit(REVERSE); choose(null); }}>Use reverse</button>
      <label>Starting seed <select value={nextSeed} onChange={e => setSeed(+e.target.value)}>{[1, 2, 3].map(n => <option key={n}>{n}</option>)}</select></label></div>
    <p className="fine">Applying this starts a fresh model. The seed lets you repeat the same run.</p>
    <button className="btn" onClick={() => reset(draft, nextSeed)}>Start fresh with this rule</button>
  </details>;
}
