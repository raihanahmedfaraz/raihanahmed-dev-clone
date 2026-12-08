#!/usr/bin/env python3
"""Build the redesigned site.

1. Renders the homepage (index.html) from content/home.json (edited in Decap CMS).
2. Renders the blog from content/posts/*.md + content/blog.json: every post,
   /articles/, category, author and date archive pages.
3. Renders About, Mentorship, Contact and the inquiry forms from content/*.json.
4. Re-skins every other page: swaps the old WordPress header/footer for the new
   ones and links the shared redesign stylesheet/script. Page content is left as
   is, so those pages stay editable as raw HTML in Decap. Safe to run repeatedly.

Usage: python3 tools/redesign/build.py [--out-dir DIR] [--preview] [--asset PATH] [--home-only]
Needs Jinja2, Markdown and PyYAML (pip install jinja2 markdown pyyaml).
"""
import argparse, datetime, json, pathlib, re
import markdown, yaml
from jinja2 import Environment, FileSystemLoader, select_autoescape
from markupsafe import Markup

ROOT = pathlib.Path(__file__).resolve().parents[2]
HERE = pathlib.Path(__file__).resolve().parent
SKIP = {"index.html", "admin/index.html", "forma/index.html"}   # forma is a standalone embed
FONTS = ('<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>'
         '<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&family=Inter:wght@400..700'
         '&family=JetBrains+Mono:wght@400;500&family=Reenie+Beanie&display=swap" rel="stylesheet">')


def fix_paths(v, base):
    if isinstance(v, str) and base and v.startswith("/") and not v.startswith("//"):
        return base + v
    if isinstance(v, dict):
        return {k: fix_paths(x, base) for k, x in v.items()}
    if isinstance(v, list):
        return [fix_paths(x, base) for x in v]
    return v


def strip_block(html, start_pat, tag):
    """Remove the first element matching start_pat (balanced on `tag`)."""
    m = re.search(start_pat, html)
    if not m:
        return html, False
    depth, i = 0, m.start()
    for t in re.finditer(r"<(/?)%s\b[^>]*>" % tag, html[m.start():]):
        depth += -1 if t.group(1) else 1
        if depth == 0:
            end = m.start() + t.end()
            return html[:i] + html[end:], True
    return html, False


def replace_marked(html, name, new):
    pat = re.compile(r"<!--rd:%s-->.*?<!--/rd:%s-->" % (name, name), re.S)
    block = "<!--rd:%s-->%s<!--/rd:%s-->" % (name, new, name)
    if pat.search(html):
        return pat.sub(lambda _: block, html), True
    return html, False


def skin_page(html, header, footer, asset, rel_root):
    head_bits = FONTS + '<link rel="stylesheet" href="%ssite.css"><link rel="stylesheet" href="%spages.css">' % (asset, asset)
    html, ok = replace_marked(html, "head", head_bits)
    if not ok:
        html = html.replace("</head>", "<!--rd:head-->%s<!--/rd:head-->\n</head>" % head_bits, 1)
    had_header = 'elementor-location-header' in html or "<!--rd:header-->" in html
    html, _ = strip_block(html, r'<header[^>]*elementor-location-header', "header")
    html, _ = strip_block(html, r'<footer[^>]*elementor-location-footer', "footer")
    if had_header:
        html, ok = replace_marked(html, "header", '<span id="top"></span>' + header)
        if not ok:
            html = re.sub(r"(<body[^>]*>)", lambda m: m.group(1) + "\n<!--rd:header--><span id=\"top\"></span>%s<!--/rd:header-->" % header, html, count=1)
        html, ok = replace_marked(html, "footer", footer)
        if not ok:
            html = html.replace("</body>", "<!--rd:footer-->%s<!--/rd:footer-->\n</body>" % footer, 1)
    tail = '<div class="grain" aria-hidden="true"></div><script src="%ssite.js" defer></script>' % asset
    html, ok = replace_marked(html, "tail", tail)
    if not ok:
        html = html.replace("</body>", "<!--rd:tail-->%s<!--/rd:tail-->\n</body>" % tail, 1)
    if "rd-page" not in html:
        html = re.sub(r'<body([^>]*)class="', r'<body\1class="rd-page ', html, count=1)
    return html


def relativize(html, depth):
    """Preview only: root-relative URLs -> relative, and folder links -> folder/index.html."""
    up = "../" * depth or "./"

    def href(m):
        url = m.group(2)
        path, hashmark, frag = url.partition("#")
        if path.endswith("/"):
            path += "index.html"
        return m.group(1) + up + path.lstrip("/") + hashmark + frag

    html = re.sub(r'(href=["\'])(/(?!/)[^"\'?]*)', href, html)
    html = re.sub(r'((?:src|content|action|data-src|data-bg|data-lazy-src)=["\'])/(?!/)', lambda m: m.group(1) + up, html)
    html = re.sub(r'(srcset=["\'])([^"\']*)', lambda m: m.group(1) + re.sub(r'(^|,\s*)/(?!/)', lambda k: k.group(1) + up, m.group(2)), html)
    html = re.sub(r"url\((['\"]?)/(?!/)", lambda m: "url(" + m.group(1) + up, html)
    return html


def slugify(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def load_posts(base_dir):
    posts = []
    for f in sorted((base_dir / "content" / "posts").glob("*.md")):
        text = f.read_text(encoding="utf-8")
        m = re.match(r"^---\s*\n(.*?)\n---\s*\n?(.*)$", text, re.S)
        fm, body = (yaml.safe_load(m.group(1)) or {}, m.group(2)) if m else ({}, text)
        if fm.get("draft"):
            continue
        d = fm.get("date") or datetime.date.today()
        if isinstance(d, str):
            d = datetime.date.fromisoformat(d[:10])
        if isinstance(d, datetime.datetime):
            d = d.date()
        cats = fm.get("categories") or ([fm["category"]] if fm.get("category") else ["Notes"])
        md = markdown.Markdown(extensions=["extra", "sane_lists", "toc"],
                               extension_configs={"toc": {"toc_depth": "2-3", "slugify": lambda v, sep: slugify(v)}})
        html = md.convert(body)
        stem = lambda u: re.sub(r"-\d+x\d+(?=\.\w+$)", "", u.rsplit("/", 1)[-1])
        cover = fm.get("image", "")
        first = re.search(r'(<p>)?<img [^>]*src="([^"]+)"[^>]*/?>(</p>)?', html)
        if cover and first and first.start() < 600 and stem(first.group(2)) == stem(cover):
            html = html[:first.start()] + html[first.end():]   # the cover already shows it
        html = re.sub(r"<img ", '<img loading="lazy" ', html)
        toc = []
        def walk(tokens):
            for t in tokens:
                toc.append({"id": t["id"], "name": re.sub(r"<[^>]+>", "", t["name"]), "level": t["level"]})
                walk(t.get("children", []))
        walk(md.toc_tokens)
        levels = sorted({t["level"] for t in toc})
        for t in toc:
            t["level"] = levels.index(t["level"]) + 1
        slug = fm.get("slug") or f.stem
        words = len(re.sub(r"<[^>]+>", " ", html).split())
        p = dict(slug=slug, url=f"/{slug}/", abs_url=f"https://raihanahmed.dev/{slug}/",
                 title=fm.get("title", slug), date=d, date_iso=d.isoformat(),
                 date_h=f"{d:%B} {d.day}, {d.year}", categories=cats, cat_slugs=[slugify(c) for c in cats],
                 image=fm.get("image", ""), excerpt=fm.get("excerpt", ""),
                 read_time=fm.get("read_time") or max(1, round(words / 220)),
                 seo_title=fm.get("seo_title") or f"{fm.get('title', slug)} – Raihan Ahmed",
                 seo_description=fm.get("seo_description") or fm.get("excerpt", ""),
                 html=html, toc=[t for t in toc if t["level"] <= 2])
        p["ld"] = json.dumps({"@context": "https://schema.org", "@type": "BlogPosting", "headline": p["title"],
                              "datePublished": p["date_iso"], "image": p["image"], "description": p["excerpt"],
                              "author": {"@type": "Person", "name": "Raihan Ahmed", "url": "https://raihanahmed.dev/"}},
                             ensure_ascii=False).replace("</", "<\\/")
        posts.append(p)
    posts.sort(key=lambda p: p["date"], reverse=True)
    for i, p in enumerate(posts):
        p["next"] = posts[i - 1] if i > 0 else None
        p["prev"] = posts[i + 1] if i + 1 < len(posts) else None
    return posts


def render_blog(env, common, blog, posts):
    """Yield (relative path, html) for every blog page."""
    names = list(dict.fromkeys(list(blog.get("categories") or []) + [c for p in posts for c in p["categories"]]))
    all_cats = [dict(name=c, slug=slugify(c), n=sum(slugify(c) in p["cat_slugs"] for p in posts)) for c in names]
    arch = env.get_template("archive.html.j2")
    base = dict(common, blog=blog, all_cats=all_cats, og_type="website", body_class="", page_image=posts[0]["image"] if posts else "")

    def archive(url, posts_, h1, h2, sub, title, desc, active="all", kicker="", crumb=False):
        return url.strip("/") + "/index.html", arch.render(**dict(base, posts=posts_, heading1=h1, heading2=h2, sub=sub,
                                                               page_title=title, page_desc=desc, page_url=url,
                                                               active_cat=active, kicker=kicker, crumb=crumb))

    yield archive("/articles/", posts, blog["title1"], blog["title2"], blog.get("sub", ""),
                  blog.get("seo_title", "Articles"), blog.get("seo_description", ""))
    for c in all_cats:
        ps = [p for p in posts if c["slug"] in p["cat_slugs"]]
        yield archive(f"/category/{c['slug']}/", ps, c["name"] + ".", blog["title2"], "",
                      f"{c['name']} – Raihan Ahmed", f"Articles about {c['name'].lower()} by Raihan Ahmed.",
                      active=c["slug"], kicker=c["name"], crumb=True)
    yield archive("/author/raihanx/", posts, blog["author"]["name"] + ".", blog["author"]["role"], blog["author"]["bio"],
                  f"{blog['author']['name']} – Articles", blog.get("seo_description", ""), crumb=True)
    for fmt, key in (("%Y", lambda d: d.strftime("%Y")), ("%B %Y", lambda d: d.strftime("%Y/%m")), ("%B %-d, %Y", lambda d: d.strftime("%Y/%m/%d"))):
        groups = {}
        for p in posts:
            groups.setdefault(key(p["date"]), []).append(p)
        for k, ps in groups.items():
            label = ps[0]["date"].strftime(fmt)
            yield archive(f"/{k}/", ps, label + ".", blog["title2"], "", f"{label} – Raihan Ahmed",
                          f"Articles from {label} by Raihan Ahmed.", kicker=label, crumb=True)
    tpl = env.get_template("post.html.j2")
    for p in posts:
        more = [q for q in posts if q is not p and set(q["cat_slugs"]) & set(p["cat_slugs"])]
        more += [q for q in posts if q is not p and q not in more]
        yield p["slug"] + "/index.html", tpl.render(**dict(base, post=p, more=more[:3], og_type="article",
                                                         page_title=p["seo_title"], page_desc=p["seo_description"],
                                                         page_url=p["url"], page_image=p["image"],
                                                         body_class="is-post"))


def render_inner(env, common, blog):
    """About, Mentorship and the contact/inquiry form pages, from content/*.json."""
    load = lambda n: json.loads((ROOT / "content" / f"{n}.json").read_text(encoding="utf-8"))
    about, ment, forms = load("about"), load("mentorship"), load("forms")
    base = dict(common, blog=blog, forms=forms, og_type="website", body_class="is-inner")
    yield "about-raihan-ahmed/index.html", env.get_template("about.html.j2").render(**dict(
        base, about=about, page_title=about["seo_title"], page_desc=about["seo_description"],
        page_url="/about-raihan-ahmed/", page_image=about["portrait"], nav_key="about-raihan-ahmed/"))
    yield "mentorship/index.html", env.get_template("mentorship.html.j2").render(**dict(
        base, mentorship=ment, page_title=ment["seo_title"], page_desc=ment["seo_description"],
        page_url="/mentorship/", page_image=ment["image"], nav_key="mentorship/"))
    tpl = env.get_template("form.html.j2")
    for pg in forms["pages"]:
        nav = "mentorship/" if pg["slug"] == "mentorship-inquiry" else "contact/"
        yield f"{pg['slug']}/index.html", tpl.render(**dict(
            base, page=pg, page_title=pg["seo_title"], page_desc=pg["seo_description"],
            page_url=f"/{pg['slug']}/", page_image="", nav_key=nav, body_class="is-form"))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out-dir", default=str(ROOT))
    ap.add_argument("--content", default=str(ROOT / "content" / "home.json"))
    ap.add_argument("--preview", action="store_true", help="make every URL relative (for a static preview host)")
    ap.add_argument("--asset", default="/assets/redesign/")
    ap.add_argument("--home-only", action="store_true")
    ap.add_argument("--search-meta", default="")
    a = ap.parse_args()
    out = pathlib.Path(a.out_dir)
    base = ""

    data = fix_paths(json.loads(pathlib.Path(a.content).read_text(encoding="utf-8")), base)
    env = Environment(loader=FileSystemLoader(HERE), autoescape=select_autoescape(["html", "j2"]),
                      trim_blocks=True, lstrip_blocks=True)
    common = dict(**data, base=base, asset=a.asset, year=datetime.date.today().year,
                  icon=lambda n: Markup(""), search_meta=a.search_meta)

    posts = load_posts(ROOT)
    blog = json.loads((ROOT / "content" / "blog.json").read_text(encoding="utf-8"))
    menu_path = ROOT / "content" / "menu.json"
    if menu_path.exists():
        menu = fix_paths(json.loads(menu_path.read_text(encoding="utf-8")), base)
        cat_names = list(dict.fromkeys(list(blog.get("categories") or []) + [c for p in posts for c in p["categories"]]))
        common.update(menu=menu, menu_posts=posts[:int(menu.get("posts_count", 2))],
                      menu_cats=[dict(name=c, slug=slugify(c)) for c in cat_names])
    nav_common = dict(common, nav_items=data.get("site_nav"), logo_href=(base or "") + "/")
    hero_svg = ""
    src = (data.get("hero") or {}).get("portrait", "")
    if src.endswith(".svg") and (ROOT / src.lstrip("/")).exists():
        hero_svg = (ROOT / src.lstrip("/")).read_text(encoding="utf-8")
        hero_svg = re.sub(r'\swidth="\d+" height="\d+"', ' preserveAspectRatio="xMidYMax meet"', hero_svg, count=1)   # sized by CSS when inline
    home = env.get_template("home.html.j2").render(**dict(common, hero_svg=Markup(hero_svg),
                                                          latest_posts=posts[:int(data["articles"].get("count", 6))]))
    if a.preview:
        home = relativize(home, 0)
    (out / "index.html").write_text(home, encoding="utf-8")
    print("wrote", out / "index.html")
    if a.home_only:
        return

    generated = set()
    for rel, html in render_blog(env, nav_common, blog, posts):
        generated.add(rel)
        if a.preview:
            html = relativize(html, rel.count("/"))
        dst = out / rel
        dst.parent.mkdir(parents=True, exist_ok=True)
        dst.write_text(html, encoding="utf-8")
    print(f"blog: {len(posts)} posts, {len(generated)} pages")
    for rel, html in render_inner(env, nav_common, blog):
        generated.add(rel)
        if a.preview:
            html = relativize(html, rel.count("/"))
        dst = out / rel
        dst.parent.mkdir(parents=True, exist_ok=True)
        dst.write_text(html, encoding="utf-8")

    header = env.get_template("_header.html.j2").render(**nav_common)
    footer = env.get_template("_footer.html.j2").render(**common)
    n = 0
    for src in sorted(ROOT.rglob("index.html")):
        rel = src.relative_to(ROOT).as_posix()
        if rel in SKIP or rel in generated or rel.startswith((".git/", "tools/", "assets/", "wp-")):
            continue
        html = src.read_text(encoding="utf-8")
        new = skin_page(html, header, footer, a.asset, "")
        if a.preview:
            new = relativize(new, rel.count("/"))
        dst = out / rel
        dst.parent.mkdir(parents=True, exist_ok=True)
        if dst.exists() and dst.read_text(encoding="utf-8") == new:
            continue
        dst.write_text(new, encoding="utf-8")
        n += 1
    print("skinned", n, "pages")


if __name__ == "__main__":
    main()
