#!/usr/bin/env python3
"""Mirror https://raihanahmed.dev into the repository root as a static site.

Run by .github/workflows/mirror.yml on a GitHub runner (needs open internet).
"""
import os, re, shutil, subprocess, sys, urllib.parse, urllib.request
from pathlib import Path

HOST = "raihanahmed.dev"
ORIGIN = f"https://{HOST}"
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"
REPO = Path(__file__).resolve().parents[2]
WORK = Path("/tmp/mirror")
KEEP = {".git", ".github", "admin", "oauth", "tools", "README.md", ".htaccess", ".gitignore"}
# On the Hostinger account the live WordPress files sit next to us; lazy-loaded
# plugin/theme scripts (webpack chunks) are copied from there, read-only.
LOCAL_WP = Path(os.path.expanduser("~/domains/raihanahmed.dev/public_html"))
TEXT_EXT = {".html", ".css", ".js", ".json", ".xml", ".svg", ".txt"}


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()


def sitemap_urls():
    found, queue, seen = set(), [], set()
    for sm in ("sitemap_index.xml", "wp-sitemap.xml", "sitemap.xml"):
        queue.append(f"{ORIGIN}/{sm}")
    while queue:
        u = queue.pop()
        if u in seen:
            continue
        seen.add(u)
        try:
            body = get(u).decode("utf-8", "replace")
        except Exception as e:
            print("sitemap miss", u, e)
            continue
        for loc in re.findall(r"<loc>\s*([^<\s]+)\s*</loc>", body):
            loc = loc.replace("&amp;", "&")
            if not loc.startswith(ORIGIN):
                continue
            if loc.endswith(".xml"):
                queue.append(loc)
            else:
                found.add(loc)
    return sorted(found)


def wget(urls, recursive):
    args = ["wget", "--no-verbose", "--page-requisites", "--adjust-extension",
            "--no-host-directories", f"--domains={HOST}", "-e", "robots=off",
            f"--user-agent={UA}", "--tries=3", "--timeout=30", "--wait=0.2",
            "--reject-regex", r"(wp-json|xmlrpc\.php|/feed/?|wp-login|/wp-admin|replytocom|/comments/|\?p=|/embed/?$)",
            "--directory-prefix", str(WORK), "--no-clobber"]
    if recursive:
        args += ["--recursive", "--level=inf"]
    else:
        args += ["--force-directories"]
    subprocess.run(args + list(urls), check=False)


def strip_query_names():
    for p in sorted(WORK.rglob("*"), key=lambda x: -len(str(x))):
        if p.is_file() and "?" in p.name:
            clean = p.with_name(p.name.split("?", 1)[0])
            if not clean.exists():
                p.rename(clean)
            else:
                p.unlink()


ASSET_RE = re.compile(r"(?:https?:)?(?:\\?/\\?/)" + re.escape(HOST).replace("\\.", "\\.") +
                      r"((?:\\?/)[^\s\"'()<>,\\]*?\.(?:png|jpe?g|gif|webp|avif|svg|ico|css|js|woff2?|ttf|eot|otf|mp4|webm|pdf|json))")
REL_RE = re.compile(r"[\"'(=\s](/wp-(?:content|includes)/[^\s\"'()<>,\\?#]+\.(?:png|jpe?g|gif|webp|avif|svg|ico|css|js|woff2?|ttf|eot|otf|mp4|webm|pdf|json))")
CHUNK_RE = re.compile(r"[\"']([\w.-]+\.bundle(?:\.min)?\.js)[\"']")


def missing_assets():
    want = set()
    for p in WORK.rglob("*"):
        if not p.is_file() or p.suffix.lower() not in TEXT_EXT:
            continue
        t = p.read_text("utf-8", "replace")
        for m in ASSET_RE.findall(t):
            want.add(m.replace("\\/", "/"))
        for m in REL_RE.findall(t):
            want.add(m)
        # srcset entries
        for srcset in re.findall(r"srcset=[\"']([^\"']+)", t):
            for part in srcset.split(","):
                u = part.strip().split(" ")[0]
                if HOST in u:
                    want.add(urllib.parse.urlparse(u).path)
        # Elementor / webpack lazy chunks live next to the file that names them
        if p.suffix == ".js" and "/wp-content/" in str(p):
            for c in CHUNK_RE.findall(t):
                want.add("/" + str((p.parent / c).relative_to(WORK)))
    return sorted(u for u in want if not (WORK / u.lstrip("/")).exists())


def copy_local_js():
    if not LOCAL_WP.is_dir():
        print("no local WordPress copy, skipping lazy chunks")
        return
    n = 0
    for kind in ("plugins", "themes"):
        base = WORK / "wp-content" / kind
        if not base.is_dir():
            continue
        for d in base.iterdir():
            src = LOCAL_WP / "wp-content" / kind / d.name / "assets"
            if not src.is_dir():
                continue
            for f in src.rglob("*"):
                if f.is_file() and f.suffix in (".js", ".css", ".json", ".woff", ".woff2", ".ttf", ".svg"):
                    dst = WORK / f.relative_to(LOCAL_WP)
                    if not dst.exists():
                        dst.parent.mkdir(parents=True, exist_ok=True)
                        shutil.copy2(f, dst)
                        n += 1
    print(f"copied {n} plugin/theme asset files from the local WordPress folder")


def rewrite_urls():
    pats = [
        (f"https://{HOST}", ""), (f"http://{HOST}", ""), (f"//{HOST}", ""),
        (f"https:\\/\\/{HOST}", ""), (f"http:\\/\\/{HOST}", ""),
        (f"https%3A%2F%2F{HOST}", ""), (f"https://www.{HOST}", ""),
    ]
    for p in WORK.rglob("*"):
        if not p.is_file() or p.suffix.lower() not in TEXT_EXT:
            continue
        t = p.read_text("utf-8", "replace")
        o = t
        for a, b in pats:
            t = t.replace(a, b)
        # an emptied href="" for the home link should point to /
        t = re.sub(r'(href|action)=(["\'])\2', r"\1=\2/\2", t)
        if t != o:
            p.write_text(t, "utf-8")


SITE = "https://capable-olive-cassowary-35.hostingersite.com"


def write_decap_config():
    pages = sorted(p for p in REPO.rglob("index.html")
                   if not ({".git", ".github", "admin", "oauth"} & set(p.relative_to(REPO).parts)))
    lines = [
        "# Generated by .github/scripts/mirror.py after each snapshot.",
        "backend:",
        "  name: github",
        "  repo: raihanahmedfaraz/raihanahmed-dev-clone",
        "  branch: main",
        f"  base_url: {SITE}",
        "  auth_endpoint: oauth/auth.php",
        "",
        f"site_url: {SITE}",
        f"display_url: {SITE}",
        "media_folder: wp-content/uploads/cms",
        "public_folder: /wp-content/uploads/cms",
        "",
        "collections:",
        "  - name: pages",
        "    label: Pages",
        "    format: raw-html",
        "    extension: html",
        "    editor:",
        "      preview: false",
        "    files:",
    ]
    for i, p in enumerate(pages):
        rel = p.relative_to(REPO).as_posix()
        url = "/" + rel[: -len("index.html")]
        lines += [
            f"      - name: page{i}",
            f"        label: \"{url}\"",
            f"        file: {rel}",
            "        fields:",
            "          - { name: body, label: HTML, widget: code, default_language: html, output_code_only: true, allow_language_selection: false }",
        ]
    (REPO / "admin" / "config.yml").write_text("\n".join(lines) + "\n")
    print(f"Decap config lists {len(pages)} pages")


def main():
    shutil.rmtree(WORK, ignore_errors=True)
    WORK.mkdir(parents=True)
    pages = sitemap_urls()
    print(f"{len(pages)} sitemap URLs")
    wget([ORIGIN + "/"] + pages, recursive=True)
    for p in ("robots.txt", "favicon.ico"):
        wget([f"{ORIGIN}/{p}"], recursive=False)
    strip_query_names()
    for rnd in range(3):
        miss = missing_assets()
        print(f"pass {rnd}: {len(miss)} missing assets")
        if not miss:
            break
        wget([ORIGIN + u for u in miss], recursive=False)
        strip_query_names()
    copy_local_js()
    rewrite_urls()
    if not (WORK / "index.html").exists():
        sys.exit("Mirror failed: no index.html")
    # replace previous snapshot in the repo root, keeping CMS + tooling
    for item in REPO.iterdir():
        if item.name in KEEP:
            continue
        shutil.rmtree(item) if item.is_dir() else item.unlink()
    for item in WORK.iterdir():
        dest = REPO / item.name
        if item.name in KEEP:
            continue
        shutil.move(str(item), str(dest))
    write_decap_config()
    print("Files:", sum(1 for _ in REPO.rglob("*") if ".git" not in _.parts))


if __name__ == "__main__":
    main()
