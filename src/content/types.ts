import type { ComponentType, ReactNode } from "react";

export type Resource = { label: string; url: string; language?: "French" };
/** A published project. The file name doesn't matter: the slug makes the address and must never change once public. */
export type Project = {
  id: string; slug: string; order: number; title: string; shortTitle: string; category: string;
  /** For search engines and link previews. */
  description: string;
  question: string; result: string;
  metric?: string;
  /** The assumption or limit a reader must know before using the result. */
  assumption: { label: "Key assumption" | "Main limit"; text: string };
  dataset: string; provenance?: Resource;
  method: string; baselines?: string; evaluation?: string;
  limitations: ReactNode[]; stack: string[]; github: string; links: Resource[]; references?: Resource[];
  reproduce: { text?: string; code?: string };
  disclosure?: string; published?: string; updated?: string; share: string;
  /** `Row` sits in the list of work, `Figure` beside the title of the case study, `Demo` under it. */
  Row: ComponentType; Figure: ComponentType; Demo?: ComponentType; Body: ComponentType;
};
/** An article. The Notes section only exists once there is one. */
export type Note = { slug: string; title: string; description: string; published: string; updated?: string; references?: Resource[]; Body: ComponentType };
