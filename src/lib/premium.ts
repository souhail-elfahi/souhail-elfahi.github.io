/** Same straight-line scenario in the insurance slider and Elfy. Only the ends are estimates. */
export function premium(lo: number, hi: number, percent: number) {
  return Math.round(lo + (hi - lo) * percent / 100);
}
