// Stands in for src/site.ts in tests/site.test.mjs. Every value here is invented.
import type { Contact } from "../../src/site.ts";
export const contact: Contact = { linkedin: "https://www.linkedin.com/in/example", github: "https://github.com/example", email: "hello@example.com", cv: [{ language: "English", file: "/robots.txt", download: "example-cv.pdf" }], location: null };
export const site = { origin: "https://www.example.com", companions: "https://example.github.io", name: "Souhail Elfahi", title: "Souhail Elfahi, test", description: "Test build", share: "/img/share.png" };
