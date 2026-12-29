// Small pieces shared by the pages and the case studies.
import { useLanguage } from "./language.tsx";
import type { ReactNode } from "react";

export const Part = ({ h, id, children }: { h: string; id?: string; children: ReactNode }) => <section className="part" id={id}><h2>{h}</h2><div>{children}</div></section>;
export const Shot = ({ src, alt, caption, w, h, eager }: { src: string; alt: string; caption: string; w: number; h: number; eager?: boolean }) =>
  <figure className="shot"><img src={src} alt={alt} width={w} height={h} loading={eager ? undefined : "lazy"} /><figcaption>{caption}</figcaption></figure>;
export const Table = ({ caption, head, rows }: { caption: string; head: string[]; rows: ReactNode[][] }) =>
  { const { language } = useLanguage();
  const display = (cell: ReactNode) => language === "fr" && typeof cell === "string" && /^\d+\.\d+$/.test(cell) ? cell.replace(".", ",") : cell;
  return <div className="scroll" tabIndex={0} role="region" aria-label={caption}><table><caption>{caption}</caption><thead><tr>{head.map(h => <th key={h} scope="col">{h}</th>)}</tr></thead>
    <tbody>{rows.map((r, k) => <tr key={k}>{r.map((c, i) => i ? <td key={i}>{display(c)}</td> : <th key={i} scope="row">{display(c)}</th>)}</tr>)}</tbody></table></div>; }
export function French() {
  const { language } = useLanguage();
  return language === "fr" ? null : <> <span className="lang">(<span lang="fr">en français</span>)</span></>;
}
export const Code = ({ children, label }: { children: string; label?: string }) => {
  const { t } = useLanguage();
  return <pre tabIndex={0} role="region" aria-label={label ?? t("Commands", "Commandes")}><code>{children}</code></pre>;
};
