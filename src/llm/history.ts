import type { Dialog } from "./dialog.ts";

export function recordSpeech(context:Dialog,text:string):Dialog {
  const recent=[...(context.recent??[])];
  if(recent.length) recent[recent.length-1]={...recent.at(-1)!,answer:text};
  return {...context,recent};
}
