// Forward diffusion on points drawn from a dataset, then Bayes' rule to guess which dataset they came from.
import { softmax } from "./net.js";
export const POINTS = 256, SEEN = 24, SPREAD = .8;
let seed = 7;
const rand = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const gauss = () => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());
/** Fixed draws, so the same settings always give the same picture and the same numbers. */
export const eps = Float32Array.from({ length: POINTS * 2 }, gauss);
const pick = Float32Array.from({ length: POINTS }, (_, i) => (i + rand()) / POINTS);

/** Share of the signal's variance left at time t, cosine schedule. */
export const kept = (t: number) => Math.cos((t + .008) / 1.008 * Math.PI / 2) ** 2;
/** Higher values attract more points. An excluded cell has weight zero, so no point ever starts there. */
export const weightsOf = (v: ArrayLike<number>, mask: ArrayLike<number | boolean>) => Float32Array.from({ length: 1024 }, (_, i) => mask[i] ? v[i] ** 3 + .0005 : 0);
export function start(weights: Float32Array): Float32Array {
  const cdf = new Float32Array(1024), x = new Float32Array(POINTS * 2);
  let s = 0;
  for (let i = 0; i < 1024; i++) cdf[i] = s += weights[i];
  for (let i = 0; i < POINTS; i++) {
    let lo = 0, hi = 1023;
    while (lo < hi) { const m = (lo + hi) >> 1; if (cdf[m] < pick[i] * s) lo = m + 1; else hi = m; }
    while (!weights[lo]) lo = lo ? lo - 1 : 1023;
    x[i * 2] = ((lo & 31) + .5) / 16 - 1; x[i * 2 + 1] = ((lo >> 5) + .5) / 16 - 1;
  }
  return x;
}
export function noised(x0: Float32Array, t: number): Float32Array {
  const a = Math.sqrt(kept(t)), b = Math.sqrt(1 - kept(t)) * SPREAD;
  return x0.map((v, i) => a * v + b * eps[i]);
}
/** 16 x 16 densities, the only description of each dataset the guess may use. */
export function density(weights: Float32Array): Float32Array {
  const y = new Float32Array(256);
  let s = 0;
  for (let i = 0; i < 1024; i++) { y[(i >> 6) * 16 + ((i & 31) >> 1)] += weights[i]; s += weights[i]; }
  return y.map(v => v / s);
}
/** Posterior over the datasets from 24 noisy points, all datasets equally likely at first. */
export function posterior(x: Float32Array, t: number, densities: Float32Array[]): Float32Array {
  const A = kept(t), a = Math.sqrt(A), v = (1 - A) * SPREAD ** 2 + .006, log = densities.map(() => 0), like = new Float32Array(256);
  for (let i = 0; i < SEEN; i++) {
    const j = i * 10, z = x[j * 2], y = x[j * 2 + 1];
    for (let c = 0; c < 256; c++) like[c] = Math.exp(-((z - a * (((c & 15) + .5) / 8 - 1)) ** 2 + (y - a * (((c >> 4) + .5) / 8 - 1)) ** 2) / (2 * v));
    densities.forEach((q, f) => { let s = 1e-12; for (let c = 0; c < 256; c++) s += q[c] * like[c]; log[f] += Math.log(s); });
  }
  return softmax(log);
}
