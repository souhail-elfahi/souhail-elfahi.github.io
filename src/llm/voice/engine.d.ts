export type Elfy = {
  simd: boolean;
  encode(text: string): number[];
  reply(history: string[], options?: { n?: number; temperature?: number; topK?: number; penalty?: number; random?: () => number }): Generator<{ id: number; text: string; sure: number }>;
};
export function open(buffer: ArrayBufferLike): Elfy;
