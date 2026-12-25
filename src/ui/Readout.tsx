import { useEffect, useState } from "react";
import { bySlug, modeById } from "../content";
import { get, live, subscribe, useStore } from "../store";
import type { Readout as R } from "../engine/sim";

/** Reads the running model a few times a second. Without WebGL it runs the model itself. */
function useReadout() {
  const [r, set] = useState<R | null>(null);
  useEffect(() => {
    let on = true, timer = 0;
    import("../engine/sim").then(sim => {
      if (!on) return;
      const read = () => {
        const s = get();
        if (!s.webgl || live.still) { sim.setPrompt(s.inject); sim.update(s.arch, s.mode, s.inject, live.still ? .2 : live.x, live.still ? .2 : live.y, .1, live.still); }
        set({ ...sim.readout });
      };
      read();
      if (live.still) { const off = subscribe(() => setTimeout(read, 60)); stop = off; } else timer = window.setInterval(() => { if (!document.hidden && scrollY < innerHeight * 1.2) read(); }, 110);
    });
    let stop = () => {};
    return () => { on = false; clearInterval(timer); stop(); };
  }, []);
  return r;
}
export function Readout() {
  const r = useReadout(), inject = useStore(s => s.inject);
  return <div className="live" aria-hidden="true">
    <dl className="metrics">{(r?.metrics ?? [["", ""], ["", ""], ["", ""], ["", ""]]).map(([k, v], i) => <div key={i}><dt>{k || "\u00a0"}</dt><dd>{v || "\u00a0"}</dd></div>)}</dl>
    <p className="bt">{r?.barTitle || "\u00a0"}</p>
    <ul className="bars">{Array.from({ length: 5 }, (_, i) => r?.bars[i]).map((b, i) => <li key={i}><span>{b?.label || "\u00a0"}</span><i style={{ transform: `scaleX(${b?.value ?? 0})` }} /><b>{b?.text}</b></li>)}</ul>
    <p className="coords">{r?.coords || "\u00a0"}<br />input {bySlug[inject].no}</p>
  </div>;
}
export function Words() {
  const r = useReadout(), { inject, arch, mode } = useStore(s => s);
  return <p className="words" aria-hidden="true">{r?.words && arch === "transformer" ? r.words.map((w, i) => <span key={i} style={{ opacity: .32 + Math.min(.68, w.weight * 3.2) }}>{w.text} </span>)
    : <span>{bySlug[inject].axes[2]}, by {bySlug[inject].axes[0]} and {bySlug[inject].axes[1]} <em>{modeById[mode].label}</em></span>}</p>;
}
