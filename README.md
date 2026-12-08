# raihanahmed.dev clone

Static copy of https://raihanahmed.dev, edited with Decap CMS at `/admin/`.

- `.github/workflows/mirror.yml` re-snapshots the live WordPress site (run it from the Actions tab).
- Everything at the repository root is the deployed site.

## Redesigned homepage (branch `claude/project-thread-0s40uy`)

- Content lives in `content/home.json`, edited in Decap under **Homepage**.
- `tools/redesign/home.html.j2` is the template; `assets/redesign/` holds the CSS and JS.
- `.github/workflows/build-home.yml` re-renders `index.html` on every content change. Locally: `pip install jinja2 && python3 tools/redesign/build.py`.
- Note: the "Mirror live site" workflow overwrites `index.html` with the WordPress homepage, so it should skip `index.html` once this redesign is merged.
