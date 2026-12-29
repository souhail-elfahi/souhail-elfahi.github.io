// The link between the page and the 3D scene. React writes here, the scene reads it when it draws.
import { initial, type Lab } from "../lab/state.ts";
import type { Seen } from "../model/train.types.ts";
export type Mode = "home" | "lab";
export const scene = {
  language: "en" as "en" | "fr",
  mode: "home" as Mode, lab: initial() as Lab,
  /** 0 overview, 1 close to the chosen word. */
  focus: 0,
  /** The complete attention maps and pooled hidden channels for Elfy's last question. */
  reader: null as { stages: Float32Array[]; att: Float32Array[] } | null,
  paused: false, covered: false, still: false, visible: true, px: 0, py: 0,
  labels: null as HTMLElement | null,
  /** The visitor's own model, while the Lab trains it. */
  yours: null as (Seen & { version: number }) | null,
  /** Set by the scene. Draws for a moment, then stops unless something moves by itself. */
  wake: (_ms?: number) => {},
};
export type Next = { question: string; topic: string };
const subs = new Set<(n: Next) => void>();
export const onNext = (f: (n: Next) => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const tellNext = (n: Next) => subs.forEach(f => f(n));
