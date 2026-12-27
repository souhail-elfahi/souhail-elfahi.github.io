# Read first: docs/elfy/CONTINUATION-v2.md (Claude, 27 Dec 2026)

The v2 work after this note is summarised there: branches, artifacts, results, rollback and next steps. The text below is the earlier pause note, kept as it was.

# Claude continuation | Souhail asked to pause here

Read ../elfy-acceptance/ORIGINAL-REQUEST.txt, then docs/elfy/browser.md. Work in C:/Users/souha/projects/elfy-release on feature/elfy-27m. The older souhail-elfahi.github.io sibling is stale and supplies only a shared browser harness. Nothing deployed. First save 448ef05, rollback base 6aed474. Keep the existing website and original weights. Do not overwrite the v1 runs or original logs.

Local preview http://127.0.0.1:4617/ and /elfy.html. To restart run node preview.mjs from ../elfy-acceptance. From release root npm.cmd run build, npm.cmd test, npm.cmd run test:site, npm.cmd run test:browser, node tools/elfy/evaluate.mjs resume, python tools/elfy/verify_catalog.py. Repeat tests after resume. From sibling elfy-acceptance run node browser.mjs resume then node score.mjs resume and python check-code.py resume. Use new names. All transcripts, screenshots and scripts remain there. No upload or deployment requested.

Evidence in docs/elfy/*.json. Original weights reproduced, software 32 to 105 of 105 development cases. Independent Edge 8 to 19 to 23 of 23 after targeted fixes. Last fresh recruiter wording only 9/12. Record uncertainty, no world record. Production unchanged. Training code tools/elfy with ../story-model/.venv/Scripts/python.exe and original ../story-model/runs/night/final.pt, tokenizer-elfy.json and model.py. All five CUDA stages completed. Checkpoints, int8 exports, data and logs in ../elfy-runs/v1. Lower curriculum loss 5.15 to 1.09 but original and tool each only 1/18 independent raw probes. Do NOT ship the new checkpoints. Check anchor.py and anchor-training.json for latest regularized experiment and verify completion before continuing. Training input notes.json hash predates the UI update, use 6aed474 for original. No external new corpus downloaded. Inspect scripts before rerunning as several write fixed paths. Preserve evidence by creating a v2 run directory.

Paused on explicit user request. Remaining work includes completing independent review of the anchor experiment, full regression checks and final audit, architecture, personality, dataset, experiment, scaling and handoff reports per original request. Check git status and residual outputs. The siblings are intentionally outside git, keep them together. No portable archive was made.
