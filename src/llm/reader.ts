// Same tokenisation and causal blocks as model/elfy/train.py. The browser never trains on input.
import meta from "./reader.json" with { type: "json" };
import { linear, readBlocks } from "../model/net.js";

const { D, CTX, maxParts, labels, vocab } = meta;
const index = new Map(vocab.map((w, i) => [w, i]));
export const words = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").match(/[a-z0-9]+/g) ?? [];

export function loadReader(bytes: Uint8Array) {
  if (bytes.byteLength !== meta.params) throw new Error("Incomplete Elfy checkpoint");
  const raw = new Int8Array(bytes.buffer, bytes.byteOffset, bytes.length);
  const w: Record<string, Float32Array> = {};
  let offset = 0;
  for (const [key, dims, scale] of meta.shapes as [string, number[], number][]) {
    const size = dims.reduce((a, b) => a * b, 1);
    w[key] = Float32Array.from(raw.subarray(offset, offset + size), v => v * scale);
    offset += size;
  }
  return { ...meta, w };
}

export type Reader = ReturnType<typeof loadReader>;
export type Reading = ReturnType<typeof readQuestion>;
export function readQuestion(net: Reader, question: string) {
  const tokens = words(question);
  const slots = Array.from({ length: CTX }, (): number[] => []);
  let known = 0;
  tokens.forEach((word, i) => {
    const padded = "^" + word + "$", parts: number[] = [];
    const whole = index.get(word);
    if (whole !== undefined) { parts.push(whole, whole); known++; }
    for (let j = 0; j < word.length; j++) {
      const id = index.get("#" + padded.slice(j, j + 3));
      if (id !== undefined) parts.push(id);
    }
    const slot = Math.floor(i * (CTX - 1) / Math.max(tokens.length, CTX - 1));
    slots[slot].push(...(parts.length ? parts : [index.get("[unk]")!]));
  });
  slots[CTX - 1] = [index.get("[read]")!];
  const x = net.w["pos.weight"].slice();
  slots.forEach((s, t) => {
    if (!s.length) s.push(index.get("[pad]")!);
    const ids = s.slice(0, maxParts);
    for (const id of ids) for (let d = 0; d < D; d++) x[t * D + d] += net.w["tok.weight"][id * D + d] / Math.sqrt(ids.length);
  });
  const { stages, att, last } = readBlocks(net, x);
  const logits = linear(last, net.w["head.weight"], net.w["head.bias"], 1, D, labels.length);
  const scores = Object.fromEntries(labels.map((label, i) => [label, 1 / (1 + Math.exp(-logits[i]))]));
  return { stages, att, scores, logits, tokens, known };
}

// Preserve the 16 × 32 sculpture. Each radial block pools five adjacent channels.
// All four attention heads and all sixteen positions pass through unaltered.
export function project({ stages, att }: Reading) {
  const group = D / 32;
  return { att, stages: stages.map(x => {
    const y = new Float32Array(x.length / group);
    for (let i = 0; i < x.length; i++) y[Math.floor(i / group)] += x[i] / group;
    return y;
  }) };
}
