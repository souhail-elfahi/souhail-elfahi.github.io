// The link between the page and the 3D scene. React writes here, the scene reads it when it draws.
import { initial, type Lab } from "../lab/state.ts";
import type { Seen } from "../model/train.types.ts";
export type Mode = "home" | "lab";
export const scene = {
  mode: "home" as Mode, lab: initial() as Lab,
  /** 0 overview, 1 close to the chosen word. */
  focus: 0,
  /** Until this time the home model steps faster: a sign of life when Elfy answers. */
  burst: 0, paused: false, covered: false, still: false, visible: true, px: 0, py: 0,
  labels: null as HTMLElement | null,
  /** The visitor's own model, while the Lab trains it. */
  yours: null as (Seen & { version: number }) | null,
  /** Set by the scene. Draws for a moment, then stops unless something moves by itself. */
  wake: (_ms?: number) => {},
};
export type Next = { words: string[]; word: string; p: number };
const subs = new Set<(n: Next) => void>();
export const onNext = (f: (n: Next) => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const tellNext = (n: Next) => subs.forEach(f => f(n));
