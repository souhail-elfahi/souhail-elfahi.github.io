import { LanguageButton, useLanguage } from "./language.tsx";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { notes } from "../content/index.ts";
import { contact, site } from "../site.ts";
import { Studio, openStudio } from "./Studio.tsx";

export function Shell({ path, children }: { path: string; children: ReactNode }) {
  const { t } = useLanguage();
  const main = [["/#experiments", t("Projects", "Projets")], ["/#experience", t("Experience", "Expérience")], ["/lab/", t("Lab", "Labo")], ["/about/", t("About", "À propos")], ...(notes.length ? [["/notes/", "Notes"]] : []), ["#contact", "Contact"]];
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => { // <details> opens and closes by itself. This adds Escape, a click outside, and closing after a choice.
    const el = menu.current!, close = (back: boolean) => { if (!el.open) return; el.open = false; if (back) el.querySelector("summary")!.focus(); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") close(true); }, down = (e: Event) => { const inside = el.contains(e.target as Node); if (!inside) close(false); }, choose = (e: Event) => { if ((e.target as Element).closest("a")) close(false); };
    addEventListener("keydown", key); addEventListener("pointerdown", down); addEventListener("focusin", down); el.addEventListener("click", choose);
    return () => { removeEventListener("keydown", key); removeEventListener("pointerdown", down); removeEventListener("focusin", down); el.removeEventListener("click", choose); };
  }, []);
  const link = ([href, text]: string[]) => <a key={href} href={href.startsWith("/#") && path === "/" ? href.slice(1) : href} aria-current={href === path ? "page" : undefined}>{text}</a>;
  return <>
    <a className="skip" href="#main">{t("Skip to content", "Aller au contenu")}</a>
    <header className="top">
      <a className="me" href="/" aria-label={t("Portfolio of ", "Portfolio de ") + site.name} aria-current={path === "/" ? "page" : undefined}><img src="/img/souhail.webp" alt="" width="36" height="36" />Portfolio</a>
      <Studio path={path}/>
      <nav aria-label={t("Main", "Navigation principale")} className="wide">{main.map(link)}</nav>
      <nav aria-label={t("Main", "Navigation principale")} className="narrow">{link(main[0])}{link(main.at(-1)!)}
        <details ref={menu}><summary>Menu</summary><div data-lenis-prevent="">{main.slice(0,-1).map(link)}<a href={contact.github}>GitHub</a><a href={contact.linkedin}>LinkedIn</a>
          <button className="link live" onClick={()=>{menu.current!.open=false; menu.current!.querySelector("summary")!.focus(); openStudio("commands");}}>{t("Commands", "Commandes")}</button>
        </div></details></nav>
      <LanguageButton />
    </header>
    <main id="main" tabIndex={-1}>{children}</main>
    <Contact />
  </>;
}

function Contact() {
  const { t } = useLanguage();
  const [said, setSaid] = useState<"copied" | "failed">(), email = contact.email;
  const copy = async () => { try { await navigator.clipboard.writeText(email!); setSaid("copied"); } catch { setSaid("failed"); } };
  return <footer className="contact" aria-labelledby="contact">
    <h2 id="contact" tabIndex={-1}>Contact</h2>
    <div><p className="who">{site.name}{contact.location && <span>{contact.location}</span>}</p>
      {email && <p className="email"><a href={`mailto:${email}`}>{email}</a><button type="button" className="btn live" onClick={copy}>{t("Copy address", "Copier l’adresse")}</button><span role="status">{said === "copied" ? t("Address copied.", "Adresse copiée.") : said === "failed" ? t("Couldn’t copy the address. Select it and copy it by hand.", "Impossible de copier l’adresse. Vous pouvez la sélectionner et la copier manuellement.") : null}</span></p>}
      <ul>
        <li><a href={contact.linkedin}>LinkedIn</a><span>{t("Messages. LinkedIn may ask you to sign in.", "Envoyez-moi un message. LinkedIn peut vous demander de vous connecter.")}</span></li>
        <li><a href={contact.github}>GitHub</a><span>{t("Browse the code for each project.", "Retrouvez le code de chaque projet.")}</span></li>
        {contact.cv.map(c => <li key={c.file}><a href={c.file} download={c.download}>CV</a><span>{c.language === "French" ? t("French", "Français") : t("English", "Anglais")}, PDF</span></li>)}
      </ul></div>
  </footer>;
}
