// What the lab shows, and how that is written in the address.
import { MAX_STRENGTH, SELECTED } from "../model/attention.ts";
import type { Input } from "../model/inputs.ts";

export type View = "transformer" | "train" | "convolution" | "diffusion" | "regression";
export type Lab = { view: View; token: number; strength: number; input: Input; row: number; col: number; light: number; noise: number; x: number; y: number; weight: number };
export const views: { id: View; label: string }[] = [
  { id: "transformer", label: "Transformer inference" }, { id: "train", label: "Train your own" }, { id: "convolution", label: "Convolution filters" },
  { id: "diffusion", label: "Forward diffusion" }, { id: "regression", label: "Weighted regression" },
];
/** Inputs each view can honestly use, default first. The reasons for the others are shown in the lab. */
export const allowed: Record<View, Input[]> = {
  transformer: [], train: [], convolution: ["lasso", "paygap", "stagehunt", "model"],
  diffusion: ["pricing", "paygap", "lasso", "stagehunt", "model"], regression: ["pricing", "paygap", "model"],
};
export const refused: Partial<Record<View, Partial<Record<Input, string>>>> = {
  convolution: { pricing: "Half of its cells are excluded, and a filter needs a complete image." },
  regression: { lasso: "Its rows are separate simulated datasets, not a scale.", stagehunt: "The order of the titles means nothing numerically." },
};
const ranges: Record<string, [number, number, number, number]> = { // min, max, step, default
  token: [0, 15, 1, SELECTED], strength: [0, MAX_STRENGTH, .05, 0], row: [0, 31, 1, 16], col: [0, 31, 1, 16], light: [0, 1.5, .05, 0],
  noise: [0, 1, .01, .3], x: [0, 100, 1, 100], y: [0, 100, 1, 100], weight: [0, 300, 5, 40],
};
export const range = (k: keyof typeof ranges) => ranges[k];
const used: Record<View, (keyof Lab)[]> = { transformer: ["token", "strength"], train: [], convolution: ["input", "row", "col", "light"], diffusion: ["input", "noise"], regression: ["input", "x", "y", "weight"] };
export const initial = (view: View = "transformer"): Lab => ({ view, input: allowed[view][0] ?? "lasso", ...Object.fromEntries(Object.entries(ranges).map(([k, r]) => [k, r[3]])) } as Lab);

const legacy: Record<string, View> = { transformer: "transformer", vision: "convolution", diffusion: "diffusion", econometrics: "regression" };
/** Reads an address. Unknown or out-of-range values fall back to the default. Old ?arch= links still work, and ?mode= is ignored. */
export function read(search: string): Lab {
  const q = new URLSearchParams(search), asked = q.get("view") ?? legacy[q.get("arch") ?? ""], view = views.some(v => v.id === asked) ? asked as View : "transformer", s = initial(view);
  for (const k of used[view]) {
    const raw = q.get(k);
    if (raw === null || raw.trim() === "") continue;
    if (k === "input") { if (allowed[view].includes(raw as Input)) s.input = raw as Input; continue; }
    const [lo, hi, step] = ranges[k], v = Number(raw);
    if (Number.isFinite(v) && v >= lo && v <= hi) (s as Record<string, unknown>)[k] = +(Math.round(v / step) * step).toFixed(2);
  }
  return s;
}
/** Only what differs from the default, so the plain address stays plain. */
export function write(s: Lab): string {
  const q = new URLSearchParams(), d = initial(s.view);
  if (s.view !== "transformer") q.set("view", s.view);
  for (const k of used[s.view]) if (s[k] !== d[k]) q.set(k, String(s[k]));
  const t = q.toString();
  return t ? `?${t}` : "";
}
