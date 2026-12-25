export const P: number; export const RELEVANT: number; export const TRUE_MODEL: number;
export type Sample = { full: unknown; lambda: number };
export function rng(seed: number): () => number;
export function draw(random: () => number, n?: number, rho?: number): Sample;
export function keep(sample: Sample, times?: number): number;
