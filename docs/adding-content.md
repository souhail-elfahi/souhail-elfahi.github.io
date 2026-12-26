# Adding content

Each project or article is one typed file. TypeScript refuses a build when a required field is missing.

Files in `src/content/projects/` and `src/content/notes/` are public. Files in `src/content/drafts/` only load with `npm run dev` and never reach a build. To publish a draft, move the file.

## A project

1. Copy `src/content/projects/lasso-ridge.tsx` into `src/content/drafts/` under a new name.
2. Fill in `project`. The fields are described in `src/content/types.ts`.
   - `slug` makes the address, `/projects/<slug>/`. Don't change it once it is public.
   - `order` places it in the list and decides the "Next" link of the project before it.
   - `result` and `assumption` open the page. Take both from the project's own results.
   - `baselines`, `evaluation`, `provenance`, `references`, `disclosure`, `published` and `updated` are optional. An empty one shows nothing.
3. Write the four parts:
   - `Row`: the small figure in the list of work.
   - `Figure`: the figure beside the title.
   - `Demo`: optional, under the title.
   - `Body`: the case study.
4. Reuse `Plot`, `Table`, `Code`, `Shot` and `Part` from `src/ui/charts.tsx` and `src/ui/bits.tsx`.
5. Move the file to `src/content/projects/`.
6. Add its preview image to `tools/shots.mjs` and run `npm run build`, `node tools/shots.mjs --share`, then `npm run build` again.
7. Add its slug to the lists in `tests/site.test.mjs` and `tests/browser.test.mjs`, then run all the tests. The site test also checks the order.

The word "Five" in the descriptions in `src/site.ts` and `src/routes.ts` is typed by hand. Change it too.

The lab doesn't depend on the list of projects. Adding one changes nothing there.

## An article

Create `src/content/drafts/my-article.tsx`, then move it to `src/content/notes/` when it is ready:

```tsx
import { Code, Part } from "../../ui/bits.tsx";
import type { Note } from "../types.ts";

export const note: Note = {
  slug: "my-article", title: "Title", description: "One sentence for search engines and previews.",
  published: "2027-01-15",
  Body: () => <>
    <Part h="First section"><p>Text.</p><Code>{"python example.py"}</Code></Part>
  </>,
};
```

The first article creates `/notes/`, its menu link and its sitemap entries. Without one, the section doesn't exist.

## The CV

1. Put the approved PDF in `static/cv/`, for example `static/cv/souhail-elfahi-cv.pdf`. Everything in `static/` is public once deployed, so check the file for a phone number or home address first.
2. In `src/site.ts`, set:

   ```ts
   cv: [{ language: "English", file: "/cv/souhail-elfahi-cv.pdf", download: "souhail-elfahi-cv.pdf" }],
   ```

"View CV" then replaces "Contact me" on the home page, and the contact section gets a CV line. To replace the CV, overwrite the PDF and keep its name. Old links keep working.

## Email and location

Both are in `src/site.ts`. `email: null` hides the address, its mail link and its copy button. `location: null` hides the location.

## The model and its data

| To change | Run | Then |
|---|---|---|
| The transformer | `python model/train.py`, then `python model/references.py` | `npm run figures`, `npm test`. The site quotes its numbers, so read every sentence about it again. |
| Project data in the lab | `python tools/fields.py <folder with the project repositories>` | `npm test` |
| StageHunt's matching rules | `python tests/dedup_check.py <stagehunt folder>` | |
