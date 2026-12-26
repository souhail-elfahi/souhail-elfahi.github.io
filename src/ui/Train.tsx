// Train a transformer from nothing on your own sentences. Everything runs on the visitor's device.
import { useEffect, useRef, useState } from "react";
import { scene } from "../engine/scene.ts";
import type { Order, Report } from "../model/train.types.ts";
import { H, L, MAX_WORDS, split } from "../model/train.js";

export const EXAMPLE = "I am a very small model and I know nothing yet. Give me a few sentences, press Train, and watch me learn them word by word. Soon I will say them back to you.";
const heads = Array.from({ length: L * H }, (_, i) => `${Math.floor(i / H)}.${i % H}`);
/** Punctuation sits against the word before it. */
const gap = (word: string, i: number) => i && !/^[.,!?;:)'’%]$/.test(word) ? " " : "";

export function Train({ say }: { say(t: string): void }) {
  const [text, setText] = useState(EXAMPLE), [r, setR] = useState<Report | null>(null), [full, setFull] = useState(false), [off, setOff] = useState<string[]>([]), [failed, setFailed] = useState(false);
  const worker = useRef<Worker | null>(null), loaded = useRef(""), offNow = useRef(off), spoke = useRef(false);
  offNow.current = off;
  const send = (o: Order) => worker.current?.postMessage(o);
  const load = (t: string) => { loaded.current = t; spoke.current = false; send({ type: "load", text: t, off: offNow.current }); };
  useEffect(() => {
    const w = new Worker(new URL("../model/train.worker.ts", import.meta.url), { type: "module" });
    w.onmessage = ({ data }: MessageEvent<Report>) => { setR(data); scene.yours = { version: data.version, ...data.seen }; scene.wake(500); };
    w.onerror = () => setFailed(true);
    worker.current = w; load(loaded.current || EXAMPLE);
    return () => { w.terminate(); worker.current = null; scene.yours = null; scene.wake(400); };
  }, []);
  useEffect(() => { // a new text means a new model, once typing pauses
    if (text === loaded.current || split(text).length < 3) return;
    const id = setTimeout(() => load(text), 500);
    return () => clearTimeout(id);
  }, [text]);
  useEffect(() => { if (r?.done && !spoke.current) { spoke.current = true; say(`Training finished after ${r.step} steps. The model gets ${Math.round(r.right * 100)}% of the words right.`); } }, [r]);

  const short = split(text).length < 3, long = split(text).length > MAX_WORDS, stale = text !== loaded.current;
  const start = () => {
    if (r?.running) return send({ type: "pause" });
    if (stale || r?.done) load(text);
    send({ type: "train", full });
    if (matchMedia("(max-width: 899px)").matches) document.querySelector(".bench")?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  };
  const toggle = (id: string) => { const next = off.includes(id) ? off.filter(h => h !== id) : [...off, id]; setOff(next); send({ type: "off", off: next }); };
  const max = Math.max(1, ...r?.history ?? []);
  return <div className="train">
    <label htmlFor="yours">Your sentences <span className="fine">Anything you like. It stays on your device.</span></label>
    <textarea id="yours" rows={4} maxLength={2000} value={text} spellCheck={false} onChange={e => setText(e.target.value)} />
    {(short || long) && <p className="fine">{short ? "Write at least three words." : `Only the first ${MAX_WORDS} words are used.`}</p>}
    <p className="acts">
      <button type="button" className="btn solid" onClick={start} disabled={!r || short}>{r?.running ? "Pause" : r?.done ? "Train again from nothing" : r?.step && !stale ? "Keep training" : "Train"}</button>
      <button type="button" className="btn" onClick={() => load(text)} disabled={!r?.step}>Forget it all</button>
      <button type="button" className="btn" aria-pressed={full} onClick={() => { setFull(!full); send({ type: "speed", full: !full }); }}>Full speed</button>
    </p>
    <p className="fine">{full ? "Running as fast as your device allows." : "Slowed down so you can watch. Every step shown is a real one."}</p>
    {failed && <p className="wait">Training couldn't start in this browser.</p>}
    <dl className="meter">
      <div><dt>Words it gets right</dt><dd>{r ? `${Math.round(r.right * 100)}%` : "—"}</dd></div>
      <div><dt>Training step</dt><dd>{r?.step ?? 0}</dd></div>
      <div><dt>Error</dt><dd>{r?.loss == null ? "—" : r.loss.toFixed(2)}</dd></div>
    </dl>
    <h2>What it writes now</h2>
    <p className="wrote">{r?.said.map((s, i) => <span key={i} className={s.ok ? "ok" : undefined}>{gap(s.word, i)}{s.word}</span>)}</p>
    <p className="fine">{!r?.step ? "It knows nothing yet, so this is noise." : "Bright words match your text."}</p>
    <svg className="curve" viewBox="0 0 100 24" preserveAspectRatio="none" role="img" aria-label="Error at each training step, falling as the model learns">
      {r && r.history.length > 1 && <polyline points={r.history.map((v, i) => `${(i / (r.history.length - 1) * 100).toFixed(2)},${(23 - v / max * 22).toFixed(2)}`).join(" ")} />}
    </svg>
    <h2>Switch off parts of its attention</h2>
    <p className="fine">Each layer has {H} heads: separate ways of looking back at earlier words. Turn some off and see what it forgets.</p>
    <div className="heads" role="group" aria-label="Attention heads">{Array.from({ length: L }, (_, l) => <p key={l}><span>Layer {l + 1}</span>{heads.slice(l * H, l * H + H).map((id, h) =>
      <button type="button" key={id} aria-pressed={!off.includes(id)} aria-label={`Layer ${l + 1}, head ${h + 1}`} onClick={() => toggle(id)}>{h + 1}</button>)}</p>)}</div>
    {off.length > 0 && <p className="fine">{r?.step && !r.running && r.right < 1 ? "Press Keep training and watch it relearn without them. " : ""}<button type="button" className="link" onClick={() => { setOff([]); send({ type: "off", off: [] }); }}>Switch them all back on</button></p>}
    {r && <p className="fine">{r.params.toLocaleString("en-GB")} numbers to learn, {r.words} words, {r.different} different.{r.step ? ` ${r.seconds.toFixed(1)} seconds of computing on your device.` : ""} A model this small memorises your text. It doesn't understand it.</p>}
  </div>;
}
