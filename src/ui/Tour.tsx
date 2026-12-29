// A guided demo for each Lab experiment. It lights up one control, works it in front of the visitor and says,
// in everyday words, what just happened. It drives the page's own controls, so nothing in it is staged.
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { View } from "../lab/state.ts";
import { useLanguage, type Copy } from "./language.tsx";
import "./tour.css";

export type Experiment = Exclude<View, "train"> | "rule" | "memorize";
type Tools = {
  press(selector: string, index?: number): boolean;
  /** Moves a slider through these values, one after the other, so the eye can follow. */
  sweep(selector: string, values: number[]): Promise<void>;
  wait(ms: number): Promise<void>;
};
type Step = {
  /** The first of these that exists is lit. */
  at: string[];
  title: string;
  text: string;
  run?(tools: Tools): void | Promise<void>;
  /** Puts back what run changed, when the visitor moves on. */
  undo?(tools: Tools): void;
};

const range = (from: number, to: number, n = 24) => Array.from({ length: n + 1 }, (_, i) => +(from + ((to - from) * i) / n).toFixed(2));
const reset = (tools: Tools) => tools.press(".controls .acts > button.btn:not(.solid)", 0);

function steps(t: Copy): Record<Experiment, Step[]> {
  const examples = ".points > .row > button", ask = ".points .slider-line input", head = ".points .heads button";
  return {
    transformer: [
      { at: [".points .plane"], title: t("You give it dots", "Vous lui donnez des points"), text: t("Each white dot is a measurement. The blue line is the model’s guess for everything in between. It has never seen these dots before.", "Chaque point blanc est une mesure. La ligne bleue est la réponse du modèle pour tout ce qui se trouve entre eux. Il n’a jamais vu ces points."), run: (x) => void x.press(examples, 0) },
      { at: [".points .plane"], title: t("Change the dots, it changes its mind", "Changez les points, il change d’avis"), text: t("Watch: a straight line, then a wave. No retraining. It just reads the new dots and answers.", "Regardez : une droite, puis une onde. Aucun réentraînement : il lit les nouveaux points et répond."), run: async (x) => { x.press(examples, 1); await x.wait(1400); x.press(examples, 2); }, undo: (x) => void x.press(examples, 0) },
      { at: [".points .plane"], title: t("The shade is its doubt", "La zone ombrée, c’est son doute"), text: t("A thin shade means “I’m fairly sure”. A wide one means “it could be many things”. Here it has only two dots, so it admits it doesn’t know.", "Une zone fine veut dire « j’en suis assez sûr ». Une zone large, « ça pourrait être bien des choses ». Avec deux points, il reconnaît qu’il ne sait pas."), run: (x) => void x.press(examples, 3), undo: (x) => void x.press(examples, 0) },
      { at: [".points .plane"], title: t("Ask it a question", "Posez-lui une question"), text: t("The dotted line asks: “what is y right here?” (the slider below moves it). Watch it cross the jump.", "La ligne pointillée demande : « que vaut y ici ? » (le curseur en dessous la déplace). Regardez-la traverser le saut."), run: (x) => x.sweep(ask, [...range(-0.6, 0.7), ...range(0.7, 0.1, 10)]), undo: (x) => void x.sweep(ask, [0.1]) },
      { at: [".stage"], title: t("Watch it think", "Regardez-le réfléchir"), text: t("Each spoke is one of your dots, plus one for the question. The lit one is the dot it relies on most right now.", "Chaque rayon est un de vos points, plus un pour la question. Celui qui s’allume est le point sur lequel il s’appuie le plus."), run: (x) => x.sweep(ask, range(-0.7, 0.7)), undo: (x) => void x.sweep(ask, [0.1]) },
      { at: [".points figcaption"], title: t("Is it any good?", "Est-il bon ?"), text: t("The dashed line is the best answer mathematically possible. The closer the blue one is to it, the better the model did.", "La ligne en tirets est la meilleure réponse mathématiquement possible. Plus la bleue s’en approche, mieux le modèle a fait.") },
      { at: [".points .heads"], title: t("Now break it", "Maintenant, cassez-le"), text: t("These buttons are parts of the model. I’m switching one off: its answer drifts away from the best one.", "Ces boutons sont des parties du modèle. J’en désactive une : sa réponse s’éloigne de la meilleure."), run: (x) => void x.press(head, 0), undo: (x) => void x.press(head, 0) },
      { at: [".points .plane"], title: t("Your turn", "À vous"), text: t("Click the chart to add a dot, drag it to move it, click it to remove it. Or press “Hidden curve” and try to guess the shape.", "Cliquez sur le graphique pour ajouter un point, glissez-le pour le déplacer, cliquez dessus pour le retirer. Ou appuyez sur « Courbe cachée » et devinez la forme.") },
    ],
    rule: [
      { at: [".rule-lab .examples"], title: t("A secret rule", "Une règle secrète"), text: t("Four letters go in, four come out. These examples show the rule. A brand-new model, right now, knows nothing about it.", "Quatre lettres entrent, quatre sortent. Ces exemples montrent la règle. Un modèle tout neuf, pour l’instant, n’en sait rien.") },
      { at: [".rule-lab .teach", ".rule-lab .compare"], title: t("Teach it, live", "Apprenez-lui, en direct"), text: t("I pressed the button: it is now learning inside your browser. Watch its guess go from nonsense to right. Press Next whenever you like.", "J’ai appuyé sur le bouton : il apprend maintenant dans votre navigateur. Regardez sa réponse passer du charabia à la bonne. Passez à la suite quand vous voulez."), run: (x) => void x.press(".rule-lab .teach .solid:not(:disabled)") },
      { at: [".rule-score", ".rule-lab .teach"], title: t("Did it really get it?", "A-t-il vraiment compris ?"), text: t("It is tested on letter groups it never practised. Memorising would fail here. (If training isn’t finished, this appears when it is.)", "On le teste sur des groupes de lettres jamais vus à l’entraînement. Apprendre par cœur échouerait ici. (Si l’entraînement n’est pas fini, le score apparaîtra ensuite.)") },
      { at: [".rule-lab .compare", ".rule-lab .teach"], title: t("Take away its eyes", "Retirez-lui les yeux"), text: t("“Attention” is how it looks back at the letters you typed. Switched off, the answer falls apart.", "L’« attention » lui permet de regarder les lettres saisies. Sans elle, la réponse s’effondre."), run: (x) => void x.press(".rule-lab .compare .solid:not(:disabled)"), undo: (x) => void x.press(".rule-lab .compare .solid:not(:disabled)") },
    ],
    memorize: [
      { at: [".train textarea"], title: t("Give it your words", "Donnez-lui vos mots"), text: t("Type any few sentences. A tiny model will try to learn them by heart. Your text never leaves your device.", "Écrivez quelques phrases. Un minuscule modèle va essayer de les apprendre par cœur. Votre texte reste sur votre appareil.") },
      { at: [".train .acts"], title: t("Press train", "Lancez l’entraînement"), text: t("I pressed it for you. It starts from complete ignorance.", "J’ai appuyé pour vous. Il part de l’ignorance totale."), run: (x) => void x.press(".train .acts .solid:not(:disabled)") },
      { at: [".train .wrote"], title: t("From noise to your sentences", "Du bruit à vos phrases"), text: t("This is what it writes right now. Bright words are correct. Watch them light up.", "Voici ce qu’il écrit en ce moment. Les mots lumineux sont justes. Regardez-les s’allumer.") },
      { at: [".train .meter"], title: t("Keeping score", "Le score"), text: t("How many words it gets right, how long it has practised, and how wrong it still is.", "Combien de mots sont justes, depuis combien de temps il s’entraîne et à quel point il se trompe encore.") },
      { at: [".train .heads"], title: t("Break it", "Cassez-le"), text: t("Each button is a part that looks back at earlier words. Switch some off and see what it forgets.", "Chaque bouton est une partie qui regarde les mots précédents. Désactivez-en et voyez ce qu’il oublie.") },
    ],
    convolution: [
      { at: [".aim canvas"], title: t("A table drawn as a picture", "Un tableau dessiné comme une image"), text: t("These pixels are numbers from one of my projects. Filters like the ones in image recognition will look at it.", "Ces pixels sont les nombres d’un de mes projets. Des filtres, comme en reconnaissance d’images, vont le regarder.") },
      { at: [".aim"], title: t("Shine a light on it", "Éclairez-le"), text: t("I add a spot of light and move it. Follow the blue patch through the layers in the figure.", "J’ajoute une tache de lumière et je la déplace. Suivez la zone bleue à travers les couches de la figure."), run: async (x) => { await x.sweep("[name=light]", [1.2]); await x.sweep("[name=col]", range(4, 27, 20).map(Math.round)); await x.sweep("[name=row]", range(16, 6, 10).map(Math.round)); }, undo: reset },
      { at: [".tally"], title: t("Which picture does it look like now?", "À quelle image ressemble-t-il ?"), text: t("The filters compare what they see with each project’s own picture. Too much light and the winner can change.", "Les filtres comparent ce qu’ils voient à l’image de chaque projet. Avec trop de lumière, le gagnant peut changer."), run: (x) => x.sweep("[name=light]", range(0, 1.5)), undo: reset },
    ],
    diffusion: [
      { at: ["[name=noise]"], title: t("Drown the data in noise", "Noyez les données dans le bruit"), text: t("Image generators learn by doing this backwards. Watch the shape dissolve as I raise the noise.", "Les générateurs d’images apprennent à faire ce chemin à l’envers. Regardez la forme se dissoudre quand j’augmente le bruit."), run: (x) => x.sweep("[name=noise]", range(0, 1, 40)), undo: reset },
      { at: [".tally"], title: t("Can you still tell which data it was?", "Peut-on encore reconnaître les données ?"), text: t("With little noise the answer is clear. With a lot, all projects become equally likely: the information is gone.", "Avec peu de bruit, la réponse est nette. Avec beaucoup, tous les projets deviennent aussi probables : l’information a disparu."), run: (x) => x.sweep("[name=noise]", range(0.05, 0.95, 40)), undo: reset },
    ],
    regression: [
      { at: [".stage"], title: t("A flat sheet through the results", "Une feuille plane à travers les résultats"), text: t("Each block is a result from a project. The tiled sheet is the flat surface that stays closest to all of them.", "Chaque bloc est un résultat d’un projet. La feuille de tuiles est le plan le plus proche de tous à la fois.") },
      { at: ["[name=weight]"], title: t("Add one heavy, invented point", "Ajoutez un point lourd et inventé"), text: t("Watch the sheet: as this single point gets heavier, it drags the whole fit towards itself.", "Regardez la feuille : plus ce seul point pèse, plus il attire tout l’ajustement vers lui."), run: async (x) => { await x.sweep("[name=y]", [95]); await x.sweep("[name=weight]", range(0, 300, 30).map((v) => Math.round(v / 5) * 5)); }, undo: reset },
      { at: ["table.fit"], title: t("The conclusions move too", "Les conclusions bougent aussi"), text: t("Compare the two columns. One strange observation can change what a model tells you, which is why you check.", "Comparez les deux colonnes. Une seule observation étrange peut changer ce que dit un modèle : d’où l’importance de vérifier."), run: (x) => x.sweep("[name=y]", range(95, 5, 30).map(Math.round)), undo: reset },
    ],
  };
}

const find = (list: string[]) => list.map((s) => document.querySelector<HTMLElement>(s)).find((e) => e && e.getClientRects().length) ?? null;
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export function Tour({ experiment }: { experiment: Experiment }) {
  const { t } = useLanguage();
  const list = steps(t)[experiment];
  const [at, setAt] = useState<number | null>(null);
  const [box, setBox] = useState<DOMRect | null>(null);
  const run = useRef(0), start = useRef<HTMLButtonElement>(null), card = useRef<HTMLDivElement>(null);
  const current = useRef(list);
  current.current = list;

  const tools = useCallback((token: number): Tools => {
    const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, still() ? 30 : ms));
    return {
      wait,
      press(selector, index = 0) {
        if (token !== run.current) return false;
        const e = document.querySelectorAll<HTMLElement>(selector)[index];
        e?.click();
        return !!e;
      },
      async sweep(selector, values) {
        for (const value of still() ? values.slice(-1) : values) {
          if (token !== run.current) return;
          const e = document.querySelector<HTMLInputElement>(selector);
          if (!e) return;
          // React listens to the native setter followed by an input event, exactly as if a hand moved it
          Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(e, String(value));
          e.dispatchEvent(new Event("input", { bubbles: true }));
          await wait(70);
        }
      },
    };
  }, []);

  const go = useCallback((next: number | null, from: number | null) => {
    const token = ++run.current;
    if (from !== null) current.current[from]?.undo?.(tools(token));
    setAt(next);
    if (next === null) { setBox(null); start.current?.focus({ preventScroll: true }); }
  }, [tools]);

  useEffect(() => { setAt(null); setBox(null); run.current++; }, [experiment]);
  useEffect(() => () => void run.current++, []);

  useEffect(() => {
    if (at === null) return;
    const step = current.current[at], token = run.current;
    let shown: HTMLElement | null = null, frame = 0;
    // follow the lit control while the page scrolls, grows or finishes training
    const follow = () => {
      const e = find(step.at);
      if (e && e !== shown) {
        shown = e;
        const tall = e.getBoundingClientRect().height > innerHeight * 0.55;
        e.scrollIntoView({ block: tall ? "start" : "center", behavior: still() ? "instant" : "smooth" });
      }
      const r = e?.getBoundingClientRect() ?? null;
      setBox((old) => (r && old && r.x === old.x && r.y === old.y && r.width === old.width && r.height === old.height ? old : r));
      frame = requestAnimationFrame(follow);
    };
    follow();
    const begin = setTimeout(() => { if (token === run.current) void step.run?.(tools(token)); }, still() ? 0 : 500);
    card.current?.focus({ preventScroll: true });
    return () => { cancelAnimationFrame(frame); clearTimeout(begin); };
  }, [at, tools]);

  useEffect(() => {
    if (at === null) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") go(null, at); };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [at, go]);

  const step = at === null ? null : list[at];
  // the card stays clear of what is lit: below or above it, and on the other side of a wide screen
  const high = box ? box.top + box.height / 2 > innerHeight * 0.55 : false;
  const left = box ? box.left + box.width / 2 > innerWidth * 0.55 : false;

  return <>
    <button ref={start} type="button" className="tour-start live" onClick={() => go(0, at)}><span aria-hidden="true">▶</span>{t("Show me how it works", "Montrez-moi comment ça marche")}<small>{t("about a minute", "environ une minute")}</small></button>
    {step && at !== null && createPortal(<>
      {box && <div className="tour-light" aria-hidden="true" style={{ left: box.left - 8, top: box.top - 8, width: box.width + 16, height: box.height + 16 }} />}
      <div ref={card} className="tour-card" role="dialog" aria-label={t("Guided demo", "Visite guidée")} tabIndex={-1} data-high={high || undefined} data-left={left || undefined}>
        <p className="tour-count"><span className="tour-dots" aria-hidden="true">{list.map((_, i) => <i key={i} data-on={i <= at || undefined} />)}</span><span>{at + 1} / {list.length}</span></p>
        <div aria-live="polite"><h2>{step.title}</h2><p>{step.text}</p></div>
        <p className="tour-acts">
          <button type="button" className="link" onClick={() => go(null, at)}>{t("Close", "Fermer")}</button>
          {at > 0 && <button type="button" className="btn" onClick={() => go(at - 1, at)}>{t("Back", "Retour")}</button>}
          <button type="button" className="btn solid" onClick={() => go(at + 1 < list.length ? at + 1 : null, at)}>{at + 1 < list.length ? t("Next", "Suivant") : t("I’ll try it", "J’essaie")}</button>
        </p>
      </div>
    </>, document.body)}
  </>;
}
