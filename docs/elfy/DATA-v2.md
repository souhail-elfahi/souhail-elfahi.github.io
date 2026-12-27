# Dataset card: v2 grounded-reading curriculum

Built by `tools/elfy/v2/ground_data.py` (seed 20261227). Files live in `../elfy-runs/v2/data/` (outside git);
`manifest.json` there records row counts, SHA-256 of every split and the title-overlap check.

## Task

The user turn contains 1–3 short encyclopedia passages and a question:

    Notes:
    [1] <title>: <lead, up to 3 sentences / 70 words>
    [2] ...

    Question: <question>

The target is either the relevant passage's first sentence (or first two when the first is under 14 words), copied, or a
fixed abstention when the asked entity is absent from the notes:
"My notes don't cover that, so I won't guess." / "Mes notes n'en parlent pas, donc je préfère ne pas deviner."

Why this task: a 27.5M network cannot store much world knowledge, but locating and restating the relevant evidence is a
*skill* that transfers to any notes. Elfy's product already retrieves the right card; the network's job becomes reading it.

## Sources

| Source | Licence | Revision / file | Use |
|---|---|---|---|
| Simple English Wikipedia (wikimedia/wikipedia 20231101.simple) | CC BY-SA 3.0 / GFDL | local copy downloaded 26 Dec 2026 by `story-model/fetch.sh` (`main` at that date; file `train-00000-of-00001.parquet`), already used in the original pre-training | 165,639 usable train articles |
| French Wikipedia (wikimedia/wikipedia 20231101.fr) | CC BY-SA 3.0 / GFDL | revision `b04c8d1ceb2f5cd4588862100d08de323dccfbaa`, file `train-00004-of-00017.parquet`, SHA-256 `0b4eecda234b178cb4fa8bdcbfffae431cfb4e46543b0234707005ba55749074` | 97,336 usable train articles |

Only the lead paragraph of each article is used. Attribution: text from Wikipedia contributors, under CC BY-SA. Model
weights trained on it are not a redistribution of the text, but any published sample answers quoting Wikipedia keep the
licence.

## Splits and contamination controls

- Split by a hash of the folded title: 3% test, 3% valid, 94% train. Same title in English and French lands in the same
  split. Measured overlap of titles: train–test 0, train–valid 0.
- Every term of Elfy's lesson cards and portfolio note titles (136 terms), plus Souhail, Elfahi, Elfy and StageHunt, is
  blocked from article titles, so the transfer test on Elfy's own cards (`elfy-acceptance/v2/grounded-elfy.json`) is not
  trained on, even indirectly.
- No question from any frozen suite (`tools/elfy/suite.jsonl`, the browser set, `voice-tests.json`, `anchor.json`,
  recruiter sets) is used: questions are template-generated about Wikipedia titles.

| Split | Rows | thing | person | place | absent (abstain) |
|---|---:|---:|---:|---:|---:|
| train | 65,999 | 35,761 | 12,578 | 4,574 | 13,087 |
| valid | 600 | 331 | 121 | 30 | 118 |
| test | 600 | 330 | 118 | 31 | 121 |

## Known biases and defects

- **Templated questions** ("What is X?", "Qui était X ?", 4–10 templates per kind): the model learns question *shapes*
  from a small set. The hand-written transfer test is the guard against over-reading the wiki score.
- **Extractive targets**: the network learns to select and copy, not to paraphrase or combine passages.
- French Wikipedia leads sometimes lose dates removed with templates ("né à Paris le et mort…"). Left as-is and documented.
- Wikipedia lead sentences are encyclopedic; this pushes tone toward neutral definitions.
- Abstention is a single fixed sentence per language: a decision, not a style.

## Replay data (against forgetting)

Each step also trains on 6 random 256-token windows from the original night run's chat-practice mixture
(`story-model/data/elfy/*.bin`, weights copied from `night/night.py`), with plain next-token loss. Those files are the
original curriculum; their provenance is in `story-model/night/*.py` and `fetch.sh`.
