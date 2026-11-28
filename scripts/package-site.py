#!/usr/bin/env python3
"""Build a public-only static site, preserving the existing archive routes."""
from pathlib import Path
import shutil

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
FILES = ("index.html", "404.html", "about.html", "contact.html", "CNAME",
         "robots.txt", "sitemap.xml", "llms.txt", "google9c93946ee08d2485.html",
         "favicon.ico", "favicon.svg", "favicon-32.png", "favicon-192.png",
         "favicon-512.png", "apple-touch-icon.png")
DIRECTORIES = ("assets", "css", "js", "fonts", "images", "work", "blog", "videos", "media", "games", "previews")

def public_files():
    for name in FILES:
        yield ROOT / name
    for name in DIRECTORIES:
        for path in (ROOT / name).rglob("*"):
            if path.is_file() and not any(part.startswith((".", "_")) for part in path.relative_to(ROOT).parts):
                yield path
    yield ROOT / "output/pdf/Claudia_Ochoa_Resume.pdf"

def main():
    sources = list(public_files())
    for source in sources:
        if not source.is_file():
            raise SystemExit(f"Missing required public file: {source}")
    expected = {p.relative_to(ROOT) for p in sources}
    # Only prune this generated output, never source/archive directories.
    if DIST.exists():
        for path in DIST.rglob("*"):
            if path.is_file() and path.relative_to(DIST) not in expected:
                path.unlink()
    for source in sources:
        target = DIST / source.relative_to(ROOT)
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(source, target)
    print(f"Packaged {len(sources)} files: cloud homepage and retained archives. Documentation, drafts, tools, and workers excluded.")

if __name__ == "__main__":
    main()
