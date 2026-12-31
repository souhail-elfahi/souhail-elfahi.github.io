import { useLanguage } from "./language.tsx";
// Elfy reads on a worker. The 3D view uses the forward pass for portfolio questions.
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { projectIn, projects } from "../content/index.ts";
import { scene, tellNext } from "../engine/scene.ts";
import type { Note, Turn } from "../llm/answer.ts";
import type { Request, Response } from "../llm/reader.worker.ts";
import type { VoiceRequest, VoiceResponse } from "../llm/voice/voice.worker.ts";
import { recordSpeech } from "../llm/history.ts";
import { MODEL } from "../llm/config.ts";
import notes from "../llm/notes.json";
// Elfy's logo, the file as supplied: placed in the page as it is, so it stays sharp and its eyes and brackets can move.
import logo from "./Elfy-Terminal.svg?raw";

const ASK = [
  ["Why hire him?", "Why hire Souhail?"],
  ["Experience", "What experience does he have?"],
  ["Surprise me", "Surprise me"],
  ["Python projects", "Which projects use Python?"],
  ["Research", "What has he researched?"],
  ["Strongest project", "Show me his strongest project"],
  ["Tell me a joke", "Tell me a joke"],
  ["Machine learning", "What is machine learning?"],
  ["Compare projects", "Compare LASSO and StageHunt"],
];
const ASK_FR = [
  ["Pourquoi le recruter ?", "Pourquoi recruter Souhail ?"],
  ["Expérience", "Quelle expérience professionnelle a-t-il ?"],
  ["Surprenez-moi", "Surprends-moi"],
  ["Projets Python", "Quels projets utilisent Python ?"],
  ["Recherche", "Sur quoi a-t-il travaillé dans ses recherches ?"],
  ["Projet phare", "Quel est son meilleur projet ?"],
  ["Une blague", "Raconte-moi une blague"],
  ["Apprentissage automatique", "Qu’est-ce que l’apprentissage automatique ?"],
  ["Comparer les projets", "Compare le LASSO et StageHunt"],
];
const frenchLabels: Record<string, string> = {
  "About Elfy": "À propos d’Elfy", "Train a model": "Entraîner un modèle", "Train your own": "Entraîner un modèle",
  Studies: "Études", Education: "Formation", Experience: "Expérience", Skills: "Compétences",
  "Insurance pricing": "Tarification d’assurance", "LASSO and Ridge": "LASSO et Ridge", "Live transformer": "Transformer en direct",
};
const FRENCH_DEMOS = ["Sinistres sans montant ?", "Offres en double ?", "Pourquoi le LASSO ?", "Comment modifier l’attention ?", "Les jeunes conducteurs ?", "Quelle université ?"];
const DEMOS = ["Missing claims?", "Duplicate offers?", "Why LASSO?", "Push attention?", "Young drivers?", "Which university?"];
const code = { en: "en", darija: "ary-Latn", fr: "fr" };
const topics = notes.filter(n => "ask" in n) as Note[];
const follow = {
  en: ["Which tools?", "Limitations?", "Tell me more"],
  darija: ["Chno sta3mel?", "Chno lmochkil?", "Zid fesser lia"],
  fr: ["Quels outils ?", "Quelles limites ?", "Plus de détails"],
};
const reading = {
  en: "Elfy’s own model, reading the card above. Checked against it word for word.",
  darija: "Elfy 9rat lfiche li fo9. Mt7e99e9 kelma b kelma.",
  fr: "Le modèle d’Elfy, à partir de la fiche ci-dessus. Vérifié mot à mot.",
};
const own = {
  en: "In Elfy’s own words. She can be wrong.",
  darija: "B klam Elfy. Y9der ykoun ghalet.",
  fr: "Avec les mots d’Elfy. Elle peut se tromper.",
};
const examples = { en: "Give me an example", darija: "3tini chi mital", fr: "Donne-moi un exemple" };
const Face = ({ nod }: { nod?: boolean }) => <span className={nod ? "face nod" : "face"} aria-hidden="true" dangerouslySetInnerHTML={{ __html: logo }} />;

type Suggestion = { key: string; label: string; question: string };
function Ideas({ chips, ask, busy }: { chips: Suggestion[]; ask(question: string): void; busy: boolean }) {
  const { t } = useLanguage();
  const row = useRef<HTMLDivElement>(null);
  const [before, setBefore] = useState(false), [after, setAfter] = useState(false);
  const order = chips.map(c => c.key).join("|");
  useEffect(() => {
    const el = row.current!;
    const measure = () => {
      setBefore(el.scrollLeft > 1);
      setAfter(el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
    };
    el.scrollLeft = 0;
    el.addEventListener("scroll", measure);
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    for (const chip of el.children) observer.observe(chip);
    measure();
    return () => { observer.disconnect(); el.removeEventListener("scroll", measure); };
  }, [order]);
  function move(direction: number, keyboard: boolean) {
    const el = row.current!;
    const buttons = Array.from(el.querySelectorAll("button"));
    const next = direction > 0
      ? buttons.find(b => b.offsetLeft + b.offsetWidth > el.scrollLeft + el.clientWidth - 60)
      : buttons.reverse().find(b => b.offsetLeft < el.scrollLeft + 60);
    if (!next) return;
    if (keyboard) next.focus({ preventScroll: true });
    const target = direction > 0 ? next.offsetLeft - 72 : next.offsetLeft + next.offsetWidth + 72 - el.clientWidth;
    const end = el.scrollWidth - el.clientWidth;
    const left = direction > 0 ? (target > end - 72 ? end : target) : (target < 72 ? 0 : target);
    el.scrollTo({ left, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }
  return <div className="idea-strip live" role="group" aria-label={t("Questions to try", "Questions à essayer")}>
    {before && <button className="earlier" aria-label={t("Previous questions", "Questions précédentes")} onClick={e => move(-1, e.detail === 0)}>‹</button>}
    <div className="ideas" ref={row}>
      {chips.map(c => <button type="button" className="chip" key={c.key} disabled={busy} onClick={() => ask(c.question)}>{c.label}</button>)}
    </div>
    {after && <button className="later" aria-label={t("More questions", "Autres questions")} onClick={e => move(1, e.detail === 0)}>›</button>}
  </div>;
}

export function Chat({ children }: { children: ReactNode }) {
  const copy = useLanguage();
  const { language, t } = copy;
  const currentCopy = useRef(copy);
  currentCopy.current = copy;
  const linkLabel = (label: string, url: string) => {
    if (language === "en") return label;
    const project = projects.find(p => url === `/projects/${p.slug}/`);
    return project ? projectIn(project, language).shortTitle : frenchLabels[label] ?? label;
  };
  const [turns, setTurns] = useState<Turn[]>([]), [draft, setDraft] = useState("");
  const panel = useRef<HTMLElement>(null), box = useRef<HTMLDivElement>(null), field = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false), [failed, setFailed] = useState(false), [writing, setWriting] = useState(false);
  const voice = useRef<Worker | null>(null), written = useRef<Turn | null>(null), readingFor = useRef<number | null>(null);
  const worker = useRef<Worker | null>(null), serial = useRef(0), idle = useRef(true);
  const talking = turns.length > 0;
  // Full screen while there is something to say: a draft, a question on its way, or a conversation.
  // Text is always saved at once; only the switch between the two layouts waits for the animation.
  const [full, setFull] = useState(false), [held, setHeld] = useState(0);
  const fullNow = useRef(full), moving = useRef<ViewTransition | null>(null);
  /** Runs a change that opens or closes the full-screen chat, as one morph between the two layouts. */
  const morph = (change: () => void, opening: boolean) => {
    const root = document.documentElement, from = panel.current!.getBoundingClientRect();
    if (opening) setHeld(from.height);
    const go = document.startViewTransition?.bind(document);
    if (!go || matchMedia("(prefers-reduced-motion: reduce)").matches) { flushSync(change); scene.wake(900); return; }
    root.dataset.morph = opening ? "open" : "close";
    const shape = (r: DOMRect) => `inset(${r.top.toFixed(1)}px ${(innerWidth - r.right).toFixed(1)}px ${(innerHeight - r.bottom).toFixed(1)}px ${r.left.toFixed(1)}px round 22px)`;
    moving.current?.skipTransition();
    const move = go(() => flushSync(change));
    moving.current = move;
    // A view transition freezes clicks until it ends; never let one outlive its animation.
    const guard = setTimeout(() => move.skipTransition(), 950);
    move.ready.then(() => {
      const card = opening ? from : panel.current!.getBoundingClientRect(), whole = "inset(0px 0px 0px 0px round 0px)";
      const timing = { duration: 760, easing: "cubic-bezier(.16, 1, .3, 1)", fill: "both" } as const;
      const back = [{ transform: "scale(1)", filter: "blur(0px) brightness(1)", borderRadius: "0px" }, { transform: "scale(.93)", filter: "blur(7px) brightness(.4)", borderRadius: "26px" }];
      root.animate({ clipPath: opening ? [shape(card), whole] : [whole, shape(card)], opacity: opening ? [.85, 1] : [1, .6] }, { ...timing, pseudoElement: opening ? "::view-transition-new(root)" : "::view-transition-old(root)" });
      root.animate(opening ? back : [...back].reverse(), { ...timing, pseudoElement: opening ? "::view-transition-old(root)" : "::view-transition-new(root)" });
    }).catch(() => {});
    move.finished.finally(() => { clearTimeout(guard); if (moving.current !== move) return; moving.current = null; delete root.dataset.morph; scene.wake(900); });
  };
  const want = (next: boolean) => { if (next !== fullNow.current) { fullNow.current = next; morph(() => setFull(next), next); } };
  const close = () => want(false);
  useEffect(() => { // Escape and the phone's Back button close it; the conversation stays
    if (!full) { if (history.state?.elfy) history.back(); return; }
    if (!history.state?.elfy) history.pushState({ ...history.state, elfy: true }, "");
    // everything behind the chat is out of reach of the keyboard and screen readers while it covers the page
    const behind = [...document.querySelectorAll<HTMLElement>("body > *, main > *, .hero > *")].filter(e => !e.contains(panel.current) && !e.classList.contains("elfy-hold"));
    behind.forEach(e => (e.inert = true));
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    addEventListener("keydown", key); addEventListener("popstate", close);
    return () => { behind.forEach(e => (e.inert = false)); removeEventListener("keydown", key); removeEventListener("popstate", close); };
  }, [full]);
  const replaceLast = (turn: Turn) => setTurns(before => [...before.slice(0, -1), turn]);
  // Elfy's own model is a large download, so it starts only when someone reaches for the chat.
  function wake() {
    if (voice.current) return voice.current;
    const w = new Worker(new URL("../llm/voice/voice.worker.ts", import.meta.url), { type: "module" });
    const fallBack = () => { if (written.current) replaceLast(written.current); written.current = null; setWriting(false); setBusy(false); };
    w.onerror = () => { readingFor.current = null; fallBack(); w.terminate(); voice.current = null; };
    w.onmessage = ({ data }: MessageEvent<VoiceResponse>) => {
      // A grounded reading is an extra line under the card, added only if it passed the word-for-word check.
      if (readingFor.current !== null) {
        if (data.serial !== readingFor.current) return;
        readingFor.current = null;
        if ("failed" in data || data.serial !== serial.current) return;
        const text = data.text;
        setTurns(before => {
          const last = before.at(-1);
          // the conversation record holds exactly what was shown, including this extra line
          return last ? [...before.slice(0, -1), { ...last, context: recordSpeech(last.context, text, true), replies: [...last.replies, { text, source: reading[last.lang] }] }] : before;
        });
        return;
      }
      const turn = written.current;
      if (data.serial !== serial.current || !turn) return;
      if ("failed" in data) { fallBack(); return; }
      replaceLast({ ...turn, context: recordSpeech(turn.context, data.text), replies: [{ text: data.text, source: own[turn.lang] }] });
      if (data.done) { written.current = null; setWriting(false); setBusy(false); }
    };
    w.postMessage({ warm: true } satisfies VoiceRequest);
    return voice.current = w;
  }
  useEffect(() => () => voice.current?.terminate(), []);
  useEffect(() => {
    let index = 0;
    const fail = () => { setFailed(true); setBusy(false); };
    try {
      const w = new Worker(new URL("../llm/reader.worker.ts", import.meta.url), { type: "module" });
      worker.current = w;
      w.onerror = fail;
      w.onmessage = ({ data }: MessageEvent<Response>) => {
        if (data.serial !== serial.current || (data.demo && !idle.current)) return;
        if ("error" in data) { fail(); return; }
        if (data.trace) {
          scene.reader = data.trace;
          scene.wake(1700);
        }
        const { t } = currentCopy.current;
        const reply = data.turn.replies[0];
        const source = reply?.source ?? reply?.note?.title ?? reply?.links?.map(l => l.label).join(" + ");
        const label = data.voice ? "Elfy" : data.trace ? t("Topic", "Sujet") : source ? "Source" : data.calculator ? t("Tool", "Outil") : "Elfy";
        const topic = data.voice && !data.demo ? t("Elfy’s own model", "Modèle d’Elfy")
          : data.trace?.topic ? t(data.trace.topic, frenchLabels[data.trace.topic] ?? data.trace.topic)
          : source ?? (data.calculator ? t("Calculator", "Calculatrice") : "Elfy");
        tellNext({ question: data.demo ? data.turn.asked : label, topic });
        setFailed(false);
        if (data.demo) return;
        setDraft("");
        if (!data.voice) { setTurns(before => [...before, data.turn]); setBusy(false); return; }
        // Grounded reading: the card shows at once; her own model's reading of it may follow underneath.
        if (data.voice.notes) {
          setTurns(before => [...before, data.turn]); setBusy(false);
          readingFor.current = data.serial;
          wake().postMessage({ serial: data.serial, prompt: data.voice } satisfies VoiceRequest);
          return;
        }
        // Her own model answers. The written reply stays ready in case she cannot, or is only guessing.
        written.current = data.turn;
        setWriting(true);
        setTurns(before => [...before, { ...data.turn, replies: [{ text: "…" }] }]);
        wake().postMessage({ serial: data.serial, prompt: data.voice } satisfies VoiceRequest);
      };
      const demo = () => {
        if (!idle.current || (scene.reader && (scene.paused || scene.still || !scene.visible || scene.covered || document.hidden))) return;
        const { language } = currentCopy.current;
        const questions = language === "fr" ? FRENCH_DEMOS : DEMOS;
        w.postMessage({ asked: questions[index++ % questions.length], language, demo: true, serial: serial.current } satisfies Request);
      };
      demo();
      const timer = window.setInterval(demo, 3900);
      return () => { clearInterval(timer); w.terminate(); scene.reader = null; };
    } catch { fail(); }
  }, []);
  useEffect(() => { // bring the newest question to the top, so its answer reads from the start
    const last = box.current!.querySelector<HTMLElement>(".turn:last-child");
    box.current!.scrollTo({ top: last ? last.offsetTop : 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }, [turns.length]);
  useEffect(() => { // on a phone, the first question brings the whole panel into view
    if (talking && matchMedia("(max-width: 899px)").matches) panel.current!.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }, [talking]);
  const ask = (question: string) => {
    if (!question.trim() || !worker.current || busy) return;
    idle.current = false;
    setBusy(true);
    worker.current.postMessage({ asked: question.trim(), previous: turns.at(-1)?.context, language, demo: false, serial: ++serial.current } satisfies Request);
    want(true);
  };
  const submit = (e: FormEvent) => { e.preventDefault(); ask(draft); };
  const restart = () => { serial.current++; idle.current = true; written.current = null; readingFor.current = null; setWriting(false); setBusy(false); setTurns([]); setDraft(""); want(false); };
  const lang = turns.at(-1)?.lang ?? language;
  const read = new Set(turns.flatMap(t => t.context.topics));
  const project = topics.some(n => n.link.startsWith("/projects/") && turns.at(-1)?.context.topics.includes(n.id));
  const concept = turns.at(-1)?.context.concept;
  const prompts = project ? follow[lang] : concept && concept.detail !== "example" ? [examples[lang]] : [];
  const chips = talking ? [
    ...prompts.filter(q => q !== turns.at(-1)?.asked).map(q => ({ key: q, label: q, question: q })),
    ...topics.filter(n => !read.has(n.id)).map(n => ({ key: n.id, label: t(n.chip!, frenchLabels[n.chip!] ?? n.chip!), question: n.ask![lang] })),
  ].slice(0, 5) : (language === "fr" ? ASK_FR : ASK).map(([label, question]) => ({ key: label, label, question }));

  return <>{full && <div className="elfy-hold" aria-hidden="true" style={{ height: held }} />}<section className="elfy" ref={panel} data-talking={talking || undefined} data-full={full || undefined} aria-labelledby="model-name" aria-modal={full || undefined} role={full ? "dialog" : undefined}>
    <div className="elfy-head">
      <Face key={turns.length} nod={talking} />
      <h2 id="model-name">{MODEL.name}</h2>
      <p className="elfy-state" role="status">{failed ? t("Model unavailable", "Modèle indisponible") : writing ? t("Writing…", "Rédaction…") : busy ? t("Reading…", "Lecture…") : t("On device", "Sur votre appareil")}</p>
      {talking && <button type="button" className="link" onClick={restart}>{t("New chat", "Nouvelle conversation")}</button>}
      {full && <button type="button" className="elfy-close" onClick={close} aria-label={t("Back to the site", "Retour au site")}><span aria-hidden="true">✕</span><small>Esc</small></button>}
    </div>
    {children}
    <div className="talk" ref={box} tabIndex={0} role="log" aria-label={t(`Conversation with ${MODEL.name}`, `Conversation avec ${MODEL.name}`)}>
      {!talking && <div className="greet">
        <p className="big">{t("Hey, I'm ", "Bonjour, moi c’est ")}{MODEL.name}.</p>
        <p>{t("I’m an AI Souhail built from scratch: 27.5M parameters, in your browser. He’s training my 500M+ successor, open source when done.", "Souhail m’a créée de zéro : une IA de 27,5 millions de paramètres, dans votre navigateur. Il entraîne mon successeur (500M+), bientôt open source.")}</p>
        <p>{t("What are you curious about?", "Qu’aimeriez-vous savoir ?")}</p>
      </div>}
      {turns.map((t, i) => <div className="turn" key={i}>
        <p className="mine" lang={code[t.lang]}>{t.asked}</p>
        {t.replies.map((r, j) => <div className="theirs" key={j}>
          <Face />
          <div>
            <p lang={code[t.lang]}>{r.text}</p>
            {r.links && <ul>{r.links.map(l => <li key={l.url}><a href={l.url}>{linkLabel(l.label, l.url)}</a></li>)}</ul>}
            {r.note?.link && <a className="from" href={r.note.link}>{linkLabel(r.note.title, r.note.link)} →</a>}
            {r.source && <small className="glossary-source" lang={code[t.lang]}>{r.source}</small>}
          </div>
        </div>)}
      </div>)}
    </div>
    <Ideas chips={chips} ask={ask} busy={busy} />
    <form className="composer live" onSubmit={submit}>
      <input ref={field} name="question" autoComplete="off" enterKeyHint="send" aria-label={t(`Ask ${MODEL.name} a question`, `Poser une question à ${MODEL.name}`)} placeholder={t(`Message ${MODEL.name}`, `Écrire à ${MODEL.name}`)} value={draft} readOnly={busy} maxLength={600} onChange={e => { const v = e.target.value; setDraft(v); want(v.trim() !== "" || busy || talking); }} />
      <button type="submit" aria-label={t("Send", "Envoyer")} disabled={busy || !draft.trim()}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6" /></svg></button>
    </form>
    <p className="elfy-small">{failed ? t("I couldn’t load the model. Try again.", "Le modèle n’a pas pu se charger. Réessayez.") : <>{t("Runs locally. I can make mistakes.", "Je tourne sur votre appareil et je peux me tromper.")} <a href="/elfy.html">{t("Models and limits", "Modèles et limites")}</a></>}</p>
  </section></>;
}
