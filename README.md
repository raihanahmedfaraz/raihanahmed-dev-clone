# raihanahmed.dev clone

Static copy of https://raihanahmed.dev, edited with Decap CMS at `/admin/`.

- `.github/workflows/mirror.yml` re-snapshots the live WordPress site (run it from the Actions tab).
- Everything at the repository root is the deployed site.

## Redesigned homepage (branch `claude/project-thread-0s40uy`)

- Content lives in `content/home.json`, edited in Decap under **Homepage**.
- `tools/redesign/home.html.j2` is the template; `assets/redesign/` holds the CSS and JS.
- The blog is built from `content/posts/*.md` (one Markdown file per post, edited in Decap under **Blog posts**) and `content/blog.json` (**Blog settings**). The build writes every post, `/articles/`, the category, author and date archive pages. New posts get a page at `/<slug>/` automatically.
- About, Mentorship, Contact and the three inquiry forms come from `content/about.json`, `content/mentorship.json` and `content/forms.json` (Decap **Pages**). Forms post to `forms/send.php`, which saves each message outside the web root (`../form-submissions/`) and also emails it when `forms/.config.php` (server only) sets `$FORM_TO`.
- The mega menu (Menu button on every page), the portrait toys and the little "boop" lines come from `content/menu.json` (Decap **Pages → Menu & playful bits**). The code is in `assets/redesign/play.js` and `play.css`.
- `.github/workflows/build-home.yml` re-renders all of that on every content change. Locally: `pip install jinja2 markdown pyyaml && python3 tools/redesign/build.py`.
- Note: the "Mirror live site" workflow overwrites `index.html`, the blog pages and `admin/config.yml` with WordPress copies, so it should leave those alone once this redesign is merged.
