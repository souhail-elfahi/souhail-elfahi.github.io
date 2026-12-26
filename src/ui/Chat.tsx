// The right side of the home page: Elfy, with the 3D model above the conversation.
// While Elfy is in training, every answer is a note Souhail wrote. Nothing is generated.
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { scene } from "../engine/scene.ts";
import { answer, type Lang, type Note } from "../llm/answer.ts";
import { MODEL } from "../llm/config.ts";
import notes from "../llm/notes.json";
// Elfy's logo, the file as supplied: placed in the page as it is, so it stays sharp and its eyes and brackets can move.
import logo from "./Elfy-Terminal.svg?raw";

const ASK = ["What has Souhail built?", "Who are you?", "chno howa StageHunt?"];
const SORRY = {
  en: "I'm still in training, so I can't answer that yet. Try his projects, studies, skills or how to reach him.",
  darija: "Mazal kant3ellem, ma n9derch njaweb 3la had chi daba. Swwlni 3la les projets, l9raya, les compétences wla kifach tttasl bih.",
};
const LIST = { en: "These are Souhail's projects. Ask me about any of them.", darija: "Hadou les projets dyal Souhail. Swwlni 3la li bghiti." };
type Reply = { text: string; note?: Note; links?: { label: string; url: string }[] };
type Turn = { asked: string; lang: Lang; replies: Reply[] };
const code = { en: "en", darija: "ary-Latn" };
const topics = notes.filter(n => "ask" in n) as Note[];
const projects = topics.filter(n => n.link.startsWith("/projects/"));

function reply(asked: string): Turn {
  const { lang, found, list } = answer(asked, notes);
  const replies = found.length ? found.map(n => ({ text: n[lang], note: n, links: n.links }))
    : list ? [{ text: LIST[lang], links: projects.map(n => ({ label: n.title, url: n.link })) }] : [{ text: SORRY[lang] }];
  return { asked, lang, replies };
}
const Face = ({ nod }: { nod?: boolean }) => <span className={nod ? "face nod" : "face"} aria-hidden="true" dangerouslySetInnerHTML={{ __html: logo }} />;

export function Chat({ children }: { children: ReactNode }) {
  const [turns, setTurns] = useState<Turn[]>([]), [draft, setDraft] = useState("");
  const panel = useRef<HTMLElement>(null), box = useRef<HTMLDivElement>(null), field = useRef<HTMLInputElement>(null);
  const talking = turns.length > 0;
  useEffect(() => { // bring the newest question to the top, so its answer reads from the start
    const last = box.current!.querySelector<HTMLElement>(".turn:last-child");
    box.current!.scrollTo({ top: last ? last.offsetTop : 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }, [turns]);
  useEffect(() => { // on a phone, the first question brings the whole panel into view
    if (talking && matchMedia("(max-width: 899px)").matches) panel.current!.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }, [talking]);
  const ask = (question: string) => {
    if (!question.trim()) return;
    setTurns(before => [...before, reply(question.trim())]);
    setDraft("");
    scene.burst = performance.now() + 1800; scene.wake(2000); // the Lab model takes a few quick steps of its own
  };
  const submit = (e: FormEvent) => { e.preventDefault(); ask(draft); };
  const restart = () => { setTurns([]); setDraft(""); if (matchMedia("(pointer: fine)").matches) field.current!.focus({ preventScroll: true }); };
  const lang = turns.at(-1)?.lang ?? "en";
  const read = new Set(turns.flatMap(t => t.replies.map(r => r.note?.id)));
  const chips = talking ? topics.filter(n => !read.has(n.id)).slice(0, 5).map(n => ({ key: n.id, label: n.chip!, question: n.ask![lang] })) : ASK.map(q => ({ key: q, label: q, question: q }));

  return <section className="elfy" ref={panel} data-talking={talking || undefined} aria-labelledby="model-name">
    <div className="elfy-head">
      <Face key={turns.length} nod={talking} />
      <h2 id="model-name">{MODEL.name}</h2>
      <p className="elfy-state">In training</p>
      {talking && <button type="button" className="link" onClick={restart}>New chat</button>}
    </div>
    {children}
    <div className="talk" ref={box} tabIndex={0} role="log" aria-label={`Conversation with ${MODEL.name}`}>
      {!talking && <div className="greet">
        <p className="big">Hey, I'm {MODEL.name}.</p>
        <p>A language model Souhail is training from scratch. Ask me about his work, in English or <span lang="ary-Latn">Darija</span>.</p>
      </div>}
      {turns.map((t, i) => <div className="turn" key={i}>
        <p className="mine" lang={code[t.lang]}>{t.asked}</p>
        {t.replies.map((r, j) => <div className="theirs" key={j}>
          <Face />
          <div>
            <p lang={code[t.lang]}>{r.text}</p>
            {r.links && <ul>{r.links.map(l => <li key={l.url}><a href={l.url}>{l.label}</a></li>)}</ul>}
            {r.note?.link && <a className="from" href={r.note.link}>Souhail's note · {r.note.title} →</a>}
          </div>
        </div>)}
      </div>)}
    </div>
    <div className="ideas live" role="group" aria-label="Questions to try">{chips.map(c => <button type="button" className="chip" key={c.key} onClick={() => ask(c.question)}>{c.label}</button>)}</div>
    <form className="composer live" onSubmit={submit}>
      <input ref={field} name="question" autoComplete="off" enterKeyHint="send" aria-label={`Ask ${MODEL.name} a question`} placeholder={`Message ${MODEL.name}`} value={draft} maxLength={300} onChange={e => setDraft(e.target.value)} />
      <button type="submit" aria-label="Send" disabled={!draft.trim()}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6" /></svg></button>
    </form>
    <p className="elfy-small">The 500M-parameter model is still training. These answers are notes Souhail wrote.</p>
  </section>;
}
