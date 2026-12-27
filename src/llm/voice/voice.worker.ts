// Elfy's own model: 27.5M parameters, trained from random numbers by Souhail, run on this device.
// Loaded only when someone talks to her. Nothing typed here leaves the page.
import first from "./elfy-a.bin?url";
import second from "./elfy-b.bin?url";
import { open, type Elfy } from "./engine.js";
import { speak, type Prompt } from "./policy.ts";

export type VoiceRequest = { warm: true } | { warm?: false; serial: number; prompt: Prompt };
export type VoiceResponse = { serial: number } & ({ text: string; done: boolean } | { failed: true });

let pending: Promise<Elfy> | undefined;
async function load() {
  const parts = await Promise.all([first, second].map(async url => {
    const response = await fetch(url);
    if (!response.ok) throw new Error("Elfy model unavailable");
    return new Uint8Array(await response.arrayBuffer());
  }));
  const bytes = new Uint8Array(parts[0].length + parts[1].length);
  bytes.set(parts[0]);
  bytes.set(parts[1], parts[0].length);
  const model = open(bytes.buffer);
  // Measure this device once: 8 prompt tokens + 8 generated, greedy.
  const start = performance.now();
  let steps = model.encode("Hello, how are you today?").length + 1;
  for (const _ of model.reply(["Hello, how are you today?"], { n: 8, temperature: 0, penalty: 1 })) steps++;
  msPerToken = (performance.now() - start) / steps;
  return model;
}
let msPerToken = 0;

self.onmessage = async ({ data }: MessageEvent<VoiceRequest>) => {
  try {
    const elfy = await (pending ??= load());
    if (data.warm) return;
    const { serial, prompt } = data;
    const text = speak(elfy, prompt, Math.random, msPerToken);
    self.postMessage((text ? { serial, text, done: true } : { serial, failed: true }) satisfies VoiceResponse);
  } catch {
    pending = undefined;
    if (!data.warm) self.postMessage({ serial: data.serial, failed: true } satisfies VoiceResponse);
  }
};
