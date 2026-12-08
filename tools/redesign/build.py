#!/usr/bin/env python3
"""Render the redesigned homepage from content/home.json (edited in Decap CMS).

Usage: python3 tools/redesign/build.py [--out index.html] [--base ""] [--asset /assets/redesign/]
Needs Jinja2 (pip install jinja2).
"""
import argparse, datetime, json, pathlib
from jinja2 import Environment, FileSystemLoader, select_autoescape
from markupsafe import Markup

ROOT = pathlib.Path(__file__).resolve().parents[2]
HERE = pathlib.Path(__file__).resolve().parent

ICONS = {
    "spark": '<svg viewBox="0 0 24 24"><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/></svg>',
    "code": '<svg viewBox="0 0 24 24"><path d="m8 7-5 5 5 5M16 7l5 5-5 5M14 4l-4 16"/></svg>',
    "chart": '<svg viewBox="0 0 24 24"><path d="M3 20h18M6 16l4-5 4 3 6-8M16 6h4v4"/></svg>',
}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=str(ROOT / "index.html"))
    ap.add_argument("--content", default=str(ROOT / "content" / "home.json"))
    ap.add_argument("--base", default="", help="prefix for site-root links and images (preview builds)")
    ap.add_argument("--asset", default="/assets/redesign/")
    a = ap.parse_args()

    data = json.loads(pathlib.Path(a.content).read_text(encoding="utf-8"))
    base = a.base.rstrip("/")

    def fix(v):  # prefix root-relative paths for preview builds
        if isinstance(v, str) and base and v.startswith("/") and not v.startswith("//"):
            return base + v
        if isinstance(v, dict):
            return {k: fix(x) for k, x in v.items()}
        if isinstance(v, list):
            return [fix(x) for x in v]
        return v

    data = fix(data)
    env = Environment(loader=FileSystemLoader(HERE), autoescape=select_autoescape(["html", "j2"]),
                      trim_blocks=True, lstrip_blocks=True)
    html = env.get_template("home.html.j2").render(
        **data, base=base, asset=a.asset, year=datetime.date.today().year,
        icon=lambda n: Markup(ICONS.get(n, ICONS["spark"])),
        link=lambda h: h,
    )
    pathlib.Path(a.out).write_text(html, encoding="utf-8")
    print("wrote", a.out)


if __name__ == "__main__":
    main()
