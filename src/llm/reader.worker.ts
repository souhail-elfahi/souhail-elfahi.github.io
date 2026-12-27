// One local download. Messages, neural activations and conversation state never leave this page.
import url from "./elfy.bin?url";
import { localAnswer, portfolioAnswer, type answer, type Context, type Turn } from "./answer.ts";
import { loadReader, type Reader } from "./reader.ts";
import { forVoice, isCreative } from "./voice/route.ts";

export type Request = { asked: string; previous?: Context; demo: boolean; serial: number };
export type Response = { serial: number; demo: boolean } &
  ({ turn: Turn; trace: ReturnType<typeof answer>["trace"]; calculator: boolean; voice: boolean; creative: boolean } | { error: true });
let pending: Promise<Reader> | undefined;
async function load() {
  const response = await fetch(url);
  if (!response.ok) throw new Error("Elfy checkpoint unavailable");
  return loadReader(new Uint8Array(await response.arrayBuffer()));
}
self.onmessage = async ({ data }: MessageEvent<Request>) => {
  const { serial, demo, asked, previous } = data;
  try {
    const result = localAnswer(asked, previous) ?? portfolioAnswer(asked, await (pending ??= load()), previous);
    const { trace, replies, lang, context, details } = result;
    self.postMessage({ serial, demo, trace, calculator: details.includes("calculator"), voice: forVoice(asked, result), creative: isCreative(asked), turn: { asked, replies, lang, context } } satisfies Response);
  } catch {
    pending = undefined;
    self.postMessage({ serial, demo, error: true } satisfies Response);
  }
};
