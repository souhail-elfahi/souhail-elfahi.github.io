import type { Dialog } from "./dialog.ts";
import { shown } from "./memory.ts";

/** Called when her own model's words are shown instead of the written reply (or, with append, under it),
 * so the conversation record holds exactly what the visitor saw. */
export function recordSpeech(context:Dialog,text:string,append=false):Dialog {
  const recent=[...(context.recent??[])];
  if(recent.length && !append) recent[recent.length-1]={...recent.at(-1)!,answer:text};
  return {...context,recent,log:shown(context,text,append)};
}
