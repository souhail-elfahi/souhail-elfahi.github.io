import { DedupDemo, presets, verdicts } from "../../ui/demos.tsx";
import { classify } from "../../lib/dedup.js";
import { Part, Shot } from "../../ui/bits.tsx";
import { contact } from "../../site.ts";
import type { Project } from "../types.ts";

const github = `${contact.github}/stagehunt`;
const Row = () => <figure className="matches"><ol>{presets.map(({ name, v }) => { const r = classify({ title: v[0], company: v[1], city: v[2], site: "linkedin" }, { title: v[3], company: v[4], city: v[5], site: "indeed" }, +v[6]);
  return <li key={name}><span>{v[0]}<small>{v[1]}</small></span><i aria-hidden="true" className={r.verdict ?? "none"} /><span>{v[3]}<small>{v[4]}</small></span><b>{verdicts(r.verdict)}</b></li>; })}</ol>
  <figcaption>Four made-up pairs of offers, judged by the pipeline's own rules.</figcaption></figure>;
const Figure = () => <Shot eager src="/img/stagehunt-cockpit.png" w={1416} h={629} alt="Dashboard in Google Sheets with daily and weekly goals, counts by application status, priority offers and an application funnel" caption="The dashboard tab in Google Sheets, in French, with placeholder company names." />;

export const project: Project = {
  id: "002", slug: "stagehunt", order: 5, title: "StageHunt, an internship search pipeline", shortTitle: "StageHunt", category: "Data engineering",
  description: "A pipeline that collects internship offers in France, recognises the same offer across job sites, scores each one and keeps a Google Sheet in sync. A person sends every application.",
  question: "The same offer appears on several job sites under different titles. Can a pipeline tell which ones match?",
  metric: "Scheduled every 3 hours",
  result: "It merges matching offers, flags possible reposts instead of guessing, and never sends an application by itself.",
  assumption: { label: "Main limit", text: "It relies on unofficial endpoints, and scraping LinkedIn and Indeed is against their terms of use. I keep it to personal use at low volume." },
  dataset: "Internship offers from LinkedIn and Indeed, France",
  method: "Collect, clean, link records, score from 0 to 100, sync to Google Sheets, notify on Telegram.", evaluation: "11 test files that run offline, with no API key and no real data.",
  limitations: ["It runs on Windows only and is built for the French market.", "Scraping LinkedIn and Indeed is against their terms of use. I keep it to personal use at low volume.", "It depends on unofficial endpoints, so a change on a job site can break a search."],
  stack: ["Python", "Google Sheets API", "Apify", "Telegram", "pytest"], github, links: [{ label: "Matching rules", url: `${github}/blob/main/dedup.py` }], references: [{ label: "JobSpy, the open-source scraping library it uses", url: "https://github.com/speedyapply/JobSpy" }],
  reproduce: { text: "The tests run offline. The README explains the full setup.", code: "pip install -r requirements.txt\npython -m playwright install chromium\npython -m pytest -q" },
  disclosure: "Built with Claude Code.", share: "/img/share-stagehunt.png",
  Row, Figure, Demo: DedupDemo,
  Body: () => <>
    <Part h="The problem"><p>I built this for my own internship search. It started as a spreadsheet with thirteen statuses and five house rules. The same offer often showed up on two sites, most offers didn't fit, and follow-ups got forgotten.</p></Part>
    <Part h="How it works"><ol><li><strong>Collect.</strong> It is configured to search every three hours, from 8:00 to 20:00.</li><li><strong>Clean.</strong> It keeps internships with a data-related title and links records that describe the same offer, even when the title or company name differs.</li><li><strong>Score.</strong> Each offer gets a score from 0 to 100 based on skills, type of job, place, pay and freshness.</li><li><strong>Sync.</strong> New offers go into a Google Sheet, which is backed up before every write. The tool fills its own columns and leaves my notes alone.</li><li><strong>Notify.</strong> New offers arrive on Telegram, with my priority area first.</li></ol></Part>
    <Part h="Built to fail safely"><ul><li>If Google Sheets can't be reached, offers wait on disk and are added on the next run.</li><li>If LinkedIn says there are too many requests, the tool backs off for longer each time, then tries again with a single request.</li><li>When two offers match but the companies don't, both rows stay and get a warning.</li></ul></Part>
    <Part h="A person decides"><ul><li>It can pre-fill an application form, but it never sends one. I click Send.</li><li>The CV generator only uses facts I approved line by line. If a paragraph can't be traced back to them, the build stops.</li></ul></Part>
  </>,
};
