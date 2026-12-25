import { useSyncExternalStore } from "react";
import type { Arch, Mode, Slug } from "./content";

export type State = { arch: Arch; mode: Mode; inject: Slug; page: Slug | "home" | "about" | "missing"; webgl: boolean };
let state: State = { arch: "transformer", mode: "theory", inject: "live-model", page: "home", webgl: true };
const initial = state;
const subs = new Set<() => void>();
export const get = () => state;
export const set = (next: Partial<State>) => {
  if ((Object.keys(next) as (keyof State)[]).every(k => state[k] === next[k])) return;
  state = { ...state, ...next };
  subs.forEach(f => f());
};
export const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const useStore = <T,>(pick: (s: State) => T): T => useSyncExternalStore(subscribe, () => pick(state), () => pick(ssr ?? initial));
let ssr: State | null = null;
export const setServerState = (s: Partial<State>) => { ssr = { ...initial, ...s }; state = ssr; };

/** Values that change every frame. Read by the scene, never by React. */
export const live = { x: 0, y: 0, touched: -1e9, scroll: 0, dive: 0, burst: 0, still: false, pagey: 0 };
