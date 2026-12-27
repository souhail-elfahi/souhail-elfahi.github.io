// Elfy's own model: 27.5M parameters, trained from random numbers by Souhail, run on this device.
// Loaded only when someone talks to her. Nothing typed here leaves the page.
import first from "./elfy-a.bin?url";
import second from "./elfy-b.bin?url";
import { open, type Elfy } from "./engine.js";

export type VoiceRequest = { warm: true } | { warm?: false; serial: number; history: string[]; creative: boolean };
export type VoiceResponse = { serial: number } & ({ text: string; done: boolean } | { failed: true });

// Below this average log-probability over her first words she is guessing, and the written reply
// is shown instead. Measured on the released weights: her solid answers sit above -0.2.
const SURE = -.3, LOOK = 12;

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
  return open(bytes.buffer);
}

// A full answer ends on a sentence, even when it reaches the length limit.
const whole = (text: string) => /[.!?…»"”)]$/.test(text) ? text : text.match(/^[\s\S]*[.!?…]/)?.[0] ?? text;

self.onmessage = async ({ data }: MessageEvent<VoiceRequest>) => {
  try {
    const elfy = await (pending ??= load());
    if (data.warm) return;
    const { serial, history } = data;
    let text = "", sum = 0, count = 0, trusted = data.creative;
    for (const piece of elfy.reply(history, { n: 90, temperature: .3 })) {
      text = piece.text;
      if (!trusted && count < LOOK) {
        sum += piece.sure;
        if (++count < LOOK) continue;
        if (sum / count < SURE) break;
        trusted = true;
      }
      self.postMessage({ serial, text, done: false } satisfies VoiceResponse);
    }
    trusted ||= count > 0 && sum / count >= SURE;
    self.postMessage((trusted && text ? { serial, text: whole(text), done: true } : { serial, failed: true }) satisfies VoiceResponse);
  } catch {
    pending = undefined;
    if (!data.warm) self.postMessage({ serial: data.serial, failed: true } satisfies VoiceResponse);
  }
};
