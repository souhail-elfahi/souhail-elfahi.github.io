// Who answers: written facts, or Elfy's own model. The model never gets a question about
// Souhail, his projects or anything private, so it cannot make claims about them.
import { normalize, privateQuestion, projectMentions } from "../grounding.ts";

type Result = { details: string[]; found: { id: string }[]; list: boolean; trace: { topic: string } | null };
const identity = /^(?:who are you|what are you|what is your name|what s your name|chkoun nta|chno smitek|qui es tu|tu es qui)$/;
const aboutHim = /\b(?:souhail|elfahi|he|him|his|son parcours|ses|lui|dyalo|3ndo)\b/;
// Stories, quizzes and writing help. Many answers are right, so how sure she is tells nothing here.
const creative = /^(?:write|tell me (?:a|another) (?:short )?story|quiz me|test my knowledge|ask me a question|help me (?:say|ask|follow)|correct this|make this sound better|rewrite|give me three|raconte moi une histoire|tell me(?: the answer)?$|i don t know$|no idea(?: what is it)?$)\b/;
// Said back from the written phrases, which get these right every time.
const fixed = /^(?:salam labas|bslama|nchoufek|tsbah 3la khir|au revoir|a bientot)$/;
export const isCreative = (asked: string) => creative.test(normalize(asked));
const smallTalk = (id: string) => id === "hello" || id === "thanks";

export function forVoice(asked: string, { details, found, list, trace }: Result) {
  const q = normalize(asked);
  if (!q || privateQuestion(q) || details.includes("calculator") || fixed.test(q)) return false;
  if (identity.test(q) || (creative.test(q) && !aboutHim.test(q) && !projectMentions(q).length)) return true;
  if (found.length) return found.every(n => smallTalk(n.id));
  // Jokes have no note. Everything else without one is either a written list or unknown.
  if (details[0] === "conversation") return true;
  if (list || details.length || trace?.topic !== "Unknown") return false;
  return !aboutHim.test(q) && !projectMentions(q).length;
}
