---
title: StageHunt, a pipeline that finds internships
summary: Finds data internships in France five times a day, merges duplicates across job sites, scores each one against my profile and sends me the new ones on Telegram.
categories: [Data Engineering]
stack: [Python, Google Sheets API, Apify, Telegram, pytest]
weight: 20
brief:
  problem: "Internship offers were spread over several sites, often posted twice, and most didn't fit."
  did: "Wrote a Python pipeline that collects offers, merges duplicates, scores them and updates a Google Sheet."
  result: "It runs five times a day and sends only the new offers, best score first within each area."
demo: stagehunt
links:
  - {name: Code, url: "https://github.com/souhail-elfahi/stagehunt"}
---
## The problem

I built this for my own internship search. Offers were spread over LinkedIn and Indeed, the same one often showed up on both, and most didn't fit. Tracking them by hand was slow, and follow-ups got forgotten. So I made a tool to do the searching, sorting and reminding.

## How it works

1. **Collect.** Every three hours from 8:00 to 20:00, it searches for new offers.
2. **Clean.** It keeps internships with a data-related title and merges duplicates, even when the title or company name differs slightly between sites.
3. **Score.** Each offer gets a score from 0 to 100 based on skills, type of job, place, pay and freshness.
4. **Sync.** New offers go into a Google Sheet, which is backed up before every write. The tool fills its own columns and leaves my notes alone.
5. **Notify.** New offers arrive on Telegram, with my priority area first.

![Dashboard in Google Sheets with daily and weekly goals, counts by application status, priority offers and an application funnel](/img/stagehunt-cockpit.png "The dashboard tab, in French, with placeholder company names.")

## Built to fail safely

- If Google Sheets can't be reached, offers wait on disk and are added on the next run.
- If LinkedIn says there are too many requests, the tool backs off for longer each time, then tries again with a single request.
- The CV generator only uses facts I approved line by line. If a paragraph can't be traced back to them, the build stops.
- It can pre-fill an application form, but it never sends one. I click Send.
- 11 test files run offline, with no API key and no real data.

## Limitations

- It runs on Windows only and is built for the French market.
- Scraping LinkedIn and Indeed is against their terms of use. I keep it to personal use at low volume.
- It depends on unofficial endpoints, so a change on a job site can break a search.

I built it with Claude Code, and it uses the open-source library [JobSpy](https://github.com/speedyapply/JobSpy) for scraping.
