import type { Context, Lang } from "./answer.ts";
import type { Memory } from "./memory.ts";

// The state carried from one turn to the next. Conversation memory (the full log and the fact ledger) lives in
// memory.ts; questions about it are answered in recall.ts.
export type Dialog = Context & Memory & {
  lesson?: string;
  prefer?: Lang;
  recent?: { question: string; answer: string }[];
};
