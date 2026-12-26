// The datasets the lab can load. Independent of the list of published projects.
export type Input = "pricing" | "paygap" | "lasso" | "stagehunt" | "model";
export type Axis = { name: string; unit: string; at: number[] };
export type Field = { rows: number; cols: number; x: Axis; y: Axis; value: { name: string; unit: string }; note: string; derived: string; min: number; max: number; source: number[]; valid: string; grid: number[]; mask: string };
export const inputs: Record<Input, { label: string; project: string }> = {
  pricing: { label: "Insurance claim frequency", project: "003" },
  paygap: { label: "Pay gap simulation", project: "004" },
  lasso: { label: "LASSO selection", project: "001" },
  stagehunt: { label: "Offer title similarity", project: "002" },
  model: { label: "Transformer loss landscape", project: "005" },
};
export const flags = (s: string) => Uint8Array.from(s, c => +c);
/** Source cells with both axes scaled to -1..1 from their real values, and y left in its own unit. */
export function cellsOf(f: Field) {
  const scale = (a: number[]) => { const lo = Math.min(...a), hi = Math.max(...a); return a.map(v => (v - lo) / (hi - lo) * 2 - 1); };
  const X = scale(f.x.at), Y = scale(f.y.at), n = f.rows * f.cols;
  return { x1: Float64Array.from({ length: n }, (_, i) => X[i % f.cols]), x2: Float64Array.from({ length: n }, (_, i) => Y[Math.floor(i / f.cols)]), y: f.source, valid: flags(f.valid) };
}
