// The one place for the address, the profiles and the contact details. See docs/custom-domain.md and docs/adding-content.md.
export type Contact = {
  linkedin: string; github: string;
  /** Leave null until the address exists and is approved. The email line, mailto link and copy button appear with it. */
  email: string | null;
  /** Approved files in static/cv/. An empty list shows no CV link anywhere. */
  cv: { language: "English" | "French"; file: string; download: string }[];
  location: string | null;
};
export const contact: Contact = {
  linkedin: "https://www.linkedin.com/in/souhail-elfahi",
  github: "https://github.com/souhail-elfahi",
  email: null,
  cv: [],
  location: "Lille, France",
};
export const site = {
  /** No trailing slash. Canonical links, previews, sitemap, robots.txt and structured data all read this. */
  origin: "https://souhail-elfahi.github.io",
  /** Where the two companion sites live. They are deployed from their own repositories. */
  companions: "https://souhail-elfahi.github.io",
  name: "Souhail Elfahi",
  title: "Souhail Elfahi, machine learning and econometrics",
  description: "Master's student in Data Science for Economics at Université de Lille. I build data models and check what they can't tell you. Five projects, each with its assumptions and limits.",
  share: "/img/share.png",
};
