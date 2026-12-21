# souhail-elfahi.github.io

My portfolio, built with [Hugo](https://gohugo.io). Live at https://souhail-elfahi.github.io/

    hugo server -D                            # preview at http://localhost:1313, drafts included
    hugo new content projects/my-project.md   # add a project
    hugo new content notes/my-note.md         # add a note (Notes appears in the menu after the first one)

To give a project a live figure, set `demo: name` in its front matter, add `layouts/_partials/demo-name.html`, and register `name` in `assets/js/main.js`.

Images go in `static/img/`. Every push to `main` redeploys the site.

## Checks

    node tests/lasso.test.mjs                      # browser LASSO against the thesis results
    python tests/dedup_check.py ../stagehunt       # browser matching rules against StageHunt's dedup.py

The Commit Mono font is under the SIL Open Font License (`static/fonts/OFL.txt`).
