import type { Exact, Pass } from "./rules.js";

export type Command =
  | { type: "init"; order: string; seed: number; input: string }
  | { type: "challenge"; input: string }
  | { type: "mask"; off: string[] }
  | { type: "train" | "pause" | "hide" | "show" };
export type Request = Command & { id: number };
export type Snapshot = { step: number; output: string };
export type Prediction = {
  input: string; output: string; trace: Pass[]; original: string; snapshots: Snapshot[];
  samples: number; step: number; running: boolean; params: number; trainingMs: number;
  off: string[]; intact?: string;
};
export type Reply = { id: number; prediction?: Prediction; score?: Exact; baseline?: Exact };
export type Reading = { pass: Pass; index: number; active: number };
