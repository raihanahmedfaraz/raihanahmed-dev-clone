#!/usr/bin/env python3
"""One-off: turn the mirrored WordPress post pages into content/posts/<slug>.md
(front matter + Markdown) so the blog can be edited in Decap CMS.

Usage: python3 tools/redesign/import_posts.py [--ref origin/main] slug [slug ...]
Needs beautifulsoup4 and markdownify.
"""
import argparse, html as H, pathlib, re, subprocess, sys
from bs4 import BeautifulSoup
from markdownify import markdownify

ROOT = pathlib.Path(__file__).resolve().parents[2]


def meta(s, key):
    t = s.find("meta", attrs={"property": key}) or s.find("meta", attrs={"name": key})
    return H.unescape(t["content"]).strip() if t and t.get("content") else ""


def q(v):
    return '"' + str(v).replace("\\", "\\\\").replace('"', '\\"') + '"'


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--ref", default="")
    ap.add_argument("slugs", nargs="+")
    a = ap.parse_args()
    for slug in a.slugs:
        path = f"{slug}/index.html"
        raw = (subprocess.run(["git", "show", f"{a.ref}:{path}"], cwd=ROOT, capture_output=True, text=True, check=True).stdout
               if a.ref else (ROOT / path).read_text(encoding="utf-8"))
        s = BeautifulSoup(raw, "html.parser")
        title_el = s.select_one(".elementor-widget-theme-post-title .elementor-heading-title")
        title = title_el.get_text(" ", strip=True) if title_el else meta(s, "og:title")
        body = s.select_one(".elementor-widget-theme-post-content")
        body = body.select_one(".elementor-widget-container") or body
        for n in body.select("noscript, script, style"):
            n.decompose()
        for img in body.find_all("img"):
            src = img.get("data-lazy-src") or img.get("src", "")
            img.attrs = {"src": src, "alt": img.get("alt", "")}
        from bs4 import NavigableString
        for d in body.find_all("div"):
            if any(isinstance(c, NavigableString) and c.strip() for c in d.children):
                d.name = "p"          # Elementor text widgets hold bare text
            else:
                d.insert_before("\n\n"); d.insert_after("\n\n")
        for h1 in body.find_all("h1"):
            h1.name = "h2"
        md = markdownify(str(body), heading_style="ATX", bullets="-", strip=["div", "span", "figure"])
        md = re.sub(r"[ \t]+\n", "\n", md)
        md = re.sub(r"(\S)(!\[[^\]]*\]\([^)]+\))", r"\1\n\n\2", md)
        md = re.sub(r"(!\[[^\]]*\]\([^)]+\))(\S)", r"\1\n\n\2", md)
        md = re.sub(r"\n{3,}", "\n\n", md).strip() + "\n"
        md = re.sub(r"^(#+) \*\*(.+?)\*\*\s*$", r"\1 \2", md, flags=re.M)
        date = meta(s, "article:published_time")[:10]
        rt = re.sub(r"\D", "", meta(s, "twitter:data2")) or "3"
        image = meta(s, "og:image")
        fm = [
            "---",
            f"title: {q(title)}",
            f"date: {date}",
            "categories:", f"  - {q(meta(s, 'article:section') or 'Freelancing')}",
            f"image: {q(image)}",
            f"excerpt: {q(meta(s, 'og:description'))}",
            f"read_time: {rt}",
            f"seo_title: {q(s.title.get_text(strip=True) if s.title else title)}",
            f"seo_description: {q(meta(s, 'description') or meta(s, 'og:description'))}",
            "---",
            "",
        ]
        out = ROOT / "content" / "posts" / f"{slug}.md"
        out.write_text("\n".join(fm) + md, encoding="utf-8")
        print("wrote", out.relative_to(ROOT), len(md))


if __name__ == "__main__":
    main()
