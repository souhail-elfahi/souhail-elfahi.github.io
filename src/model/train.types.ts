export type Order = { type: "load"; text: string; off: string[] } | { type: "train"; full: boolean } | { type: "pause" } | { type: "speed"; full: boolean } | { type: "off"; off: string[] };
/** What the model is doing with the first 16 words of the text, for the 3D scene. */
export type Seen = { words: string[]; next: string; stages: Float32Array[]; att: Float32Array[] };
export type Report = {
  version: number; step: number; loss: number | null; right: number; running: boolean; done: boolean; seconds: number;
  words: number; different: number; params: number; history: number[]; said: { word: string; ok: boolean }[]; seen: Seen;
};
