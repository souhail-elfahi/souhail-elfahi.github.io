// Weighted least squares for y = b0 + b1 x1 + b2 x2. Excluded cells never enter a sum, a count or a residual.
export type Cells = { x1: ArrayLike<number>; x2: ArrayLike<number>; y: ArrayLike<number>; valid: ArrayLike<number | boolean> };
export type Heavy = { x1: number; x2: number; y: number; weight: number };
export type Fit = { ok: true; n: number; excluded: number; b: [number, number, number]; r2: number; mean: number; at(x1: number, x2: number): number }
  | { ok: false; n: number; excluded: number; why: string };

export function fit(c: Cells, heavy?: Heavy): Fit {
  let n = 0, w = 0, s1 = 0, s2 = 0, s11 = 0, s22 = 0, s12 = 0, sy = 0, s1y = 0, s2y = 0, mean = 0;
  const add = (q: number, a: number, b: number, y: number) => { w += q; s1 += q * a; s2 += q * b; s11 += q * a * a; s22 += q * b * b; s12 += q * a * b; sy += q * y; s1y += q * a * y; s2y += q * b * y; };
  for (let i = 0; i < c.y.length; i++) if (c.valid[i]) { n++; mean += c.y[i]; add(1, c.x1[i], c.x2[i], c.y[i]); }
  const excluded = c.y.length - n;
  if (n < 4) return { ok: false, n, excluded, why: `Only ${n} valid cells. A plane has 3 coefficients, so the fit needs at least 4.` };
  mean /= n;
  if (heavy?.weight) add(heavy.weight, heavy.x1, heavy.x2, heavy.y);
  const m = [[w, s1, s2, sy], [s1, s11, s12, s1y], [s2, s12, s22, s2y]];
  for (let k = 0; k < 3; k++) {
    let p = k;
    for (let r = k + 1; r < 3; r++) if (Math.abs(m[r][k]) > Math.abs(m[p][k])) p = r;
    if (Math.abs(m[p][k]) < 1e-9 * w) return { ok: false, n, excluded, why: "The valid cells lie on a line, so the plane isn't determined." };
    [m[k], m[p]] = [m[p], m[k]];
    for (let r = 0; r < 3; r++) if (r !== k) { const q = m[r][k] / m[k][k]; for (let j = k; j < 4; j++) m[r][j] -= q * m[k][j]; }
  }
  const b = m.map((r, i) => r[3] / r[i]) as [number, number, number], at = (a: number, z: number) => b[0] + b[1] * a + b[2] * z;
  let sse = 0, sst = 0;
  for (let i = 0; i < c.y.length; i++) if (c.valid[i]) { sse += (c.y[i] - at(c.x1[i], c.x2[i])) ** 2; sst += (c.y[i] - mean) ** 2; }
  return { ok: true, n, excluded, b, mean, r2: sst ? 1 - sse / sst : NaN, at };
}
