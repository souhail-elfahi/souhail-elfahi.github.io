// Three layers of fixed 3 x 3 filters, stride 2: edges first, then blur and contrast. Nothing here is trained.
import { softmax } from "./net.js";
const sobel = [[-1, 0, 1, -2, 0, 2, -1, 0, 1], [-1, -2, -1, 0, 0, 0, 1, 2, 1]];
const blurEdge = [[1, 2, 1, 2, 4, 2, 1, 2, 1].map(v => v / 16), [0, -1, 0, -1, 4, -1, 0, -1, 0]];
function conv(src: Float32Array, size: number, kern: number[]) {
  const half = size / 2, y = new Float32Array(half * half);
  for (let r = 0; r < half; r++) for (let c = 0; c < half; c++) {
    let s = 0;
    for (let i = 0; i < 9; i++) {
      const rr = Math.min(size - 1, Math.max(0, r * 2 + Math.floor(i / 3) - 1)), cc = Math.min(size - 1, Math.max(0, c * 2 + i % 3 - 1));
      s += src[rr * size + cc] * kern[i];
    }
    y[r * half + c] = Math.abs(s);
  }
  return y;
}
export type Light = { row: number; col: number; amount: number };
export const lightUp = (img: ArrayLike<number>, l: Light) => Float32Array.from({ length: 1024 }, (_, i) =>
  Math.min(1.4, img[i] + l.amount * Math.exp(-(((i & 31) - l.col) ** 2 + ((i >> 5) - l.row) ** 2) / 14)));
export function features(img: Float32Array) {
  const a = sobel.map(q => conv(img, 32, q)), b = a.flatMap(m => blurEdge.map(q => conv(m, 16, q))), c = b.flatMap(m => blurEdge.map(q => conv(m, 8, q)));
  const out = new Float32Array(128);
  c.forEach((m, i) => out.set(m, i * 16));
  return { a, b, c, out };
}
const apart = (a: Float32Array, b: Float32Array) => { let s = 0; for (let i = 0; i < 128; i++) s += (a[i] - b[i]) ** 2; return s; };
/** Similarity to each reference: a softmax of minus the squared distance between the 128 outputs, counted in units
    of the distance between the two closest references. Not a probability of being right. */
export function similarityTo(refs: Float32Array[], out: Float32Array): Float32Array {
  const unit = Math.min(...refs.flatMap((a, i) => refs.slice(i + 1).map(b => apart(a, b))));
  return softmax(refs.map(p => -apart(p, out) / unit));
}
