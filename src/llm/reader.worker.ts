// One local download. Messages, neural activations and conversation state never leave this page.
import url from "./elfy.bin?url";
import type { answer, Context, Turn } from "./answer.ts";
import { loadReader, type Reader } from "./reader.ts";
import { compose } from "./companion.ts";
import type { Prompt } from "./voice/policy.ts";

export type Request = { asked: string; previous?: Context; language?: "en" | "fr"; demo: boolean; serial: number };
export type Response = { serial: number; demo: boolean } &
  ({ turn: Turn; trace: ReturnType<typeof answer>["trace"]; calculator: boolean; voice?: Prompt } | { error: true });
let pending: Promise<Reader> | undefined;
async function load() {
  const response = await fetch(url);
  if (!response.ok) throw new Error("Elfy checkpoint unavailable");
  return loadReader(new Uint8Array(await response.arrayBuffer()));
}
self.onmessage = async ({ data }: MessageEvent<Request>) => {
  const { serial, demo, asked, language } = data;
  const previous = data.previous ?? (language === "fr" ? { lang: language, topics: [], seen: [] } : undefined);
  try {
    const { trace, replies, lang, context, details, voice } = compose(asked, await (pending ??= load()), previous);
    self.postMessage({ serial, demo, trace, calculator: details.includes("calculator"), voice, turn: { asked, replies, lang, context } } satisfies Response);
  } catch {
    pending = undefined;
    self.postMessage({ serial, demo, error: true } satisfies Response);
  }
};
