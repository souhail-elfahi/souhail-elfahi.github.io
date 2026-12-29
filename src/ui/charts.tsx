// Every chart on the site. Lines are SVG, text is HTML, so labels keep their size on a phone.
// Series differ by shape or fill as well as by colour.
import { useLanguage } from "./language.tsx";
import type { CSSProperties, ReactNode } from "react";
import { pct } from "../model/scores.ts";
const at = (p: Record<string, number | string>) => p as CSSProperties;

/** Before and after, one pair of bars per word. */
export function Pairs({ rows, before, after, label }: { rows: { word: string; before: number; after: number }[]; before: string; after: string; label: string }) {
  const { language } = useLanguage();
  return <div className="pairs" role="group" aria-label={label}>
    <p className="key" aria-hidden="true"><span><i className="was" />{before}</span><span><i className="now" />{after}</span></p>
    <ul>{rows.map(r => <li key={r.word}><b lang="en">{r.word}</b>
      <span className="track"><i className="was" style={at({ "--v": r.before })} /><i className="now" style={at({ "--v": r.after })} /></span>
      <span className="nums"><span><span className="sr">{before}: </span>{pct(r.before, language)}</span><span><span className="sr">{after}: </span>{pct(r.after, language)}</span></span></li>)}</ul>
  </div>;
}

/** A low and a high estimate on one axis. `value` moves a marker between them. */
export function Ranges({ rows, max, ticks, value, unit }: { rows: { name: ReactNode; lo: number; hi: number }[]; max: number; ticks: number[]; value?: number; unit: string }) {
  return <div className="ranges">{rows.map((r, i) => <div key={i} className="range"><p>{r.name}</p>
      <div className="axis"><i className="span" style={at({ "--a": r.lo / max, "--b": r.hi / max })} />
        <b className="lo" style={at({ "--x": r.lo / max })}>{r.lo}</b><b className="hi" style={at({ "--x": r.hi / max })}>{r.hi}</b>
        {value !== undefined && <i className="mark" style={at({ "--x": (r.lo + (r.hi - r.lo) * value) / max })} />}</div></div>)}
    <p className="ticks" aria-hidden="true">{ticks.map(t => <span key={t} style={at({ "--x": t / max })}>{t}</span>)}</p><p className="unit">{unit}</p></div>;
}

export type Line = { name: string; v: number[]; style?: "strong" | "dash" | "dot" };
/** Lines over a numeric x axis with true positions. `end` prints the last value beside the line. */
export function Plot({ xs, lines, max, x, y, ticks, marks = [], label, height, dots, unit = v => String(v), yTicks }: {
  xs: number[]; lines: Line[]; max: number; x: string; y: string; ticks: number[]; marks?: { x: number; y: number; text: string }[]; label: string; height?: number; dots?: boolean; unit?: (v: number) => string; yTicks?: number[];
}) {
  const { language } = useLanguage();
  const lo = Math.min(...xs, ...ticks), hi = Math.max(...xs, ...ticks), X = (v: number) => (v - lo) / (hi - lo) * 100, Y = (v: number) => (1 - v / max) * 100, grid = yTicks ?? [0, max / 2, max];
  return <div className="plot" role="img" aria-label={label}>
    <p className="legend">{lines.map(l => <span key={l.name}><svg viewBox="0 0 26 8" aria-hidden="true"><line x1="0" x2="26" y1="4" y2="4" className={l.style ?? "strong"} /></svg>{l.name}</span>)}</p>
    <p className="ylab">{y}</p>
    <div className="area" style={height ? { height } : undefined}>
      {grid.map(g => <span key={g} className="y" style={{ top: `${Y(g)}%` }}>{unit(g)}</span>)}
      <svg viewBox="0 0 100 100" preserveAspectRatio="none">{grid.map(g => <line key={g} x1="0" x2="100" y1={Y(g)} y2={Y(g)} className="grid" />)}{lines.map(l => <polyline key={l.name} className={l.style ?? "strong"} points={l.v.map((v, i) => `${X(xs[i])},${Y(v)}`).join(" ")} />)}</svg>
      {dots && lines.map(l => l.v.map((v, i) => <i key={l.name + i} className={`dot ${l.style ?? "strong"}`} style={{ left: `${X(xs[i])}%`, top: `${Y(v)}%` }} />))}
      {dots && lines.map(l => [0, l.v.length - 1].map(i => <b key={l.name + i} className={i ? "end" : l.v[1] > l.v[0] ? "start rising" : "start"} style={{ left: `${X(xs[i])}%`, top: `${Y(l.v[i])}%` }}>{unit(l.v[i])}</b>))}
      {marks.map(m => <span key={m.text} className="flag" style={{ left: `${X(m.x)}%`, top: `${Y(m.y)}%` }}><i /><b>{m.text}</b></span>)}
    </div>
    <p className="ticks">{ticks.map(t => <span key={t} style={{ left: `${X(t)}%` }}>{t.toLocaleString(language)}</span>)}</p><p className="unit">{x}</p>
  </div>;
}

/** Which of nine variables LASSO kept, one column per simulated dataset. */
export function Kept({ bits, relevant = 4, total = 9, label }: { bits: number[]; relevant?: number; total?: number; label: string }) {
  const G = 1.2, truth = (1 << relevant) - 1;
  return <svg className="kept" viewBox={`0 0 ${bits.length} ${total + G + 1}`} role="img" aria-label={label} preserveAspectRatio="none">
    {bits.map((b, c) => Array.from({ length: total }, (_, j) => { const on = b >> j & 1, y = j + (j < relevant ? 0 : G);
      return <rect key={`${c}-${j}`} x={c + .12} width={.76} y={on && j >= relevant ? y + .3 : y + .08} height={on && j >= relevant ? .4 : .84} className={!on ? "off" : j < relevant ? "on" : "noise"} />; }))}
    {bits.map((b, c) => b === truth && <rect key={c} x={c + .12} width={.76} y={total + G + .35} height={.45} className="exact" />)}</svg>;
}

/** One dot per configuration on a 0 to 100% axis. */
export function Strip({ values, label }: { values: number[]; label: string }) {
  return <div className="strip" role="img" aria-label={label}><div>{values.map((v, i) => <i key={i} style={at({ "--x": v, "--r": i % 5 })} />)}</div><p className="ticks">{[0, 25, 50, 75, 100].map(t => <span key={t} style={{ left: `${t}%` }}>{t}%</span>)}</p></div>;
}
