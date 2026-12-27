export type Elfy = {
  simd: boolean;
  reply(history: string[], options?: { n?: number; temperature?: number; random?: () => number }): Generator<{ id: number; text: string; sure: number }>;
};
export function open(buffer: ArrayBufferLike): Elfy;
