#!/usr/bin/env python3
"""Build the redesigned site.

1. Renders the homepage (index.html) from content/home.json (edited in Decap CMS).
2. Re-skins every other page: swaps the old WordPress header/footer for the new
   ones and links the shared redesign stylesheet/script. Page content is left as
   is, so those pages stay editable as raw HTML in Decap. Safe to run repeatedly.

Usage: python3 tools/redesign/build.py [--out-dir DIR] [--preview] [--asset PATH] [--home-only]
Needs Jinja2 (pip install jinja2).
"""
import argparse, datetime, json, pathlib, re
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

    home = env.get_template("home.html.j2").render(**common)
    if a.preview:
        home = relativize(home, 0)
    (out / "index.html").write_text(home, encoding="utf-8")
    print("wrote", out / "index.html")
    if a.home_only:
        return

    header = env.get_template("_header.html.j2").render(**dict(common, nav_items=data.get("site_nav"), logo_href=(base or "") + "/"))
    footer = env.get_template("_footer.html.j2").render(**common)
    n = 0
    for src in sorted(ROOT.rglob("index.html")):
        rel = src.relative_to(ROOT).as_posix()
        if rel in SKIP or rel.startswith((".git/", "tools/", "assets/", "wp-")):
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
