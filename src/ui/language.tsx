import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

export type Language = "en" | "fr";
const preferenceKey = "portfolio-language";

export type Copy = (english: string, french: string) => string;
const LanguageContext = createContext<{ language: Language; t: Copy; open(): void; trigger: React.RefObject<HTMLButtonElement | null> }>({
  language: "en", t: english => english, open: () => {}, trigger: { current: null },
});

export function useLanguage() {
  return useContext(LanguageContext);
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>("en");
  const [asking, setAsking] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let saved: string | null = null;
    try { saved = localStorage.getItem(preferenceKey); } catch { /* The dialog still works with storage disabled. */ }
    if (saved === "en" || saved === "fr") setLanguage(saved);
    else setAsking(true);
  }, []);

  useEffect(() => { document.documentElement.lang = language; }, [language]);
  useEffect(() => {
    const element = dialog.current!;
    if (asking && !element.open) element.showModal();
    if (!asking && element.open) element.close();
  }, [asking]);

  const copy = useMemo(() => ({ language, t: (english: string, french: string) => language === "fr" ? french : english, open: () => setAsking(true), trigger }), [language]);
  function choose(choice: Language) {
    setLanguage(choice);
    try { localStorage.setItem(preferenceKey, choice); } catch { /* Use the choice for this page. */ }
    setAsking(false);
  }

  return <LanguageContext.Provider value={copy}>
    {children}
    <dialog ref={dialog} className="language-dialog" aria-labelledby="language-title" data-lenis-prevent=""
      onClose={() => { setAsking(false); trigger.current?.focus({ preventScroll: true }); }}>
      <h2 id="language-title"><span lang="en">Choose your language</span><span lang="fr">Choisissez votre langue</span></h2>
      <div className="acts">
        <button type="button" className="btn" lang="en" aria-pressed={language === "en"} onClick={() => choose("en")}>English</button>
        <button type="button" className="btn" lang="fr" aria-pressed={language === "fr"} onClick={() => choose("fr")}>Français</button>
      </div>
    </dialog>
  </LanguageContext.Provider>;
}

export function LanguageButton() {
  const { language, open, t, trigger } = useLanguage();
  return <button ref={trigger} type="button" className="language-trigger link live" onClick={open}
    aria-label={t("Change language", "Changer de langue")} aria-haspopup="dialog">{language.toUpperCase()}</button>;
}
