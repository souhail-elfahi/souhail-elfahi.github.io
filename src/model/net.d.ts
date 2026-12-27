export type Net = { L: number; H: number; D: number; CTX: number; vocab: string[]; params: number; words: number; loss: number; land: number[][]; steps: number; history: number[] };
export function load(m: unknown): Net;
export function softmax(a: ArrayLike<number>): Float32Array;
export function readBlocks(net: { L: number; H: number; D: number; w: Record<string, Float32Array> }, x: Float32Array): { stages: Float32Array[]; att: Float32Array[]; last: Float32Array };
export function linear(x: Float32Array, W: Float32Array, b: Float32Array, rows: number, din: number, dout: number): Float32Array;
export function forward(net: Net, ids: number[], bias?: ArrayLike<number> | null, tau?: number): { stages: Float32Array[]; att: Float32Array[]; probs: Float32Array; logits: Float32Array };
