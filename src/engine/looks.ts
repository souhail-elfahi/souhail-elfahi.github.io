import type { Arch, Mode } from "../content";
/** Light, lens and print for each mode. */
export const looks: Record<Mode, {
  key: [number, number, number]; keyI: number; keyC: string; rim: string; rimI: number; fill: number;
  hot: string; cold: string; glow: number; bloom: number; dots: number; fov: number; az: number; el: number;
}> = {
  theory: { key: [2.5, 8, 3.5], keyI: 4.2, keyC: "#fff8ea", rim: "#dfe6ee", rimI: 1.2, fill: .16, hot: "#f4efe3", cold: "#4a4843", glow: .16, bloom: .35, dots: .5, fov: 28, az: .5, el: .64 },
  deep: { key: [-5, 6, 4], keyI: 3, keyC: "#cfdcff", rim: "#2f6bff", rimI: 9, fill: .1, hot: "#6f9dff", cold: "#e9e5da", glow: .5, bloom: .8, dots: .35, fov: 36, az: .95, el: .5 },
  experimental: { key: [7, 2.2, -1.5], keyI: 6, keyC: "#ffe0d2", rim: "#ff2a18", rimI: 13, fill: .05, hot: "#ff3b2a", cold: "#e9e2d6", glow: .42, bloom: .65, dots: 1, fov: 50, az: -.6, el: .36 },
  academic: { key: [0, 9, 2], keyI: 2.4, keyC: "#ffffff", rim: "#b9b9b5", rimI: .8, fill: .5, hot: "#c9c7c0", cold: "#6d6c68", glow: .04, bloom: .08, dots: .75, fov: 18, az: .78, el: .72 },
};
/** `turn` is how much of the mode's own angle applies. */
export const views: Record<Arch, { az: number; turn: number; el: number; size: number }> = {
  transformer: { az: 0, turn: 1, el: 0, size: 3.55 },
  vision: { az: -.62, turn: .2, el: -.26, size: 3.75 },
  diffusion: { az: -.3, turn: .5, el: -.32, size: 3.6 },
  econometrics: { az: .1, turn: 1, el: -.24, size: 3.6 },
};
