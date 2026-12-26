// The network and the datasets, decoded once. Loaded on demand: it is about 90 kB compressed.
import fieldsJson from "../data/fields.json";
import modelJson from "../data/model.json";
import { density, weightsOf } from "./diffusion.ts";
import { features } from "./convolution.ts";
import { cellsOf, flags, type Field, type Input } from "./inputs.ts";
import { load } from "./net.js";

export const net = load(modelJson);
export const fields = fieldsJson as unknown as Record<Input, Field>;
export const names = Object.keys(fields) as Input[];
const each = <T,>(f: (n: Input) => T) => Object.fromEntries(names.map(n => [n, f(n)])) as Record<Input, T>;
export const image = each(n => Float32Array.from(fields[n].grid, v => v / 255));
export const mask = each(n => flags(fields[n].mask));
export const cells = each(n => cellsOf(fields[n]));
export const weights = each(n => weightsOf(image[n], mask[n]));
export const densities = names.map(n => density(weights[n]));
/** Convolution needs a full image, so the insurance grid, with its excluded cells, is not one of these. */
export const dense = names.filter(n => !fields[n].mask.includes("0"));
export const references = dense.map(n => features(image[n]).out);
