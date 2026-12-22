"""Package the public course for WebKit. Run through ios/prepare.sh from a checkout."""

from __future__ import annotations

import json
import re
import shutil
from pathlib import Path

from drill.content import build
from drill.server.wrapper import whole_page

ROOT = Path(__file__).resolve().parents[1]
SKULPT = ROOT / "scripts/skulpt-check/node_modules/skulpt"


def offline(page: str) -> str:
    """Use the system font fallbacks and resolve all links relative to the app bundle."""
    page = re.sub(r'<link [^>]*href="https://fonts\.(?:googleapis|gstatic)\.com[^"]*"[^>]*>', "", page)
    return (page.replace("https://cdn.jsdelivr.net/npm/skulpt@1.2.0/dist/", "")
            .replace('const APP_URL = "./"', 'const APP_URL = "index.html"')
            .replace("var LESSONS_BASE = './'", "var LESSONS_BASE = 'index.html'")
            .replace('id="backToDrill" href="./"', 'id="backToDrill" href="index.html"'))


def coach_config(client: str, lessons: dict) -> dict:
    """Only a public integration ID and the public Learn paragraphs may reach native code."""
    if not re.fullmatch(r"clid_[A-Za-z0-9]{24}", client):
        raise ValueError("Expected a public Claude app integration ID in CoachClient.txt. Never use a key.")
    return {"client": client, "lessons": {
        key: {"id": key, "title": lesson["title"], "learn": lesson["learn"]}
        for key, lesson in lessons.items()
    }}


def package(out: Path, skulpt: Path, *, client: str = "") -> None:
    out.mkdir(parents=True, exist_ok=True)
    data = build.build_data()
    config = out.parent / "Coach.json"
    config.unlink(missing_ok=True)
    if client:
        config.write_text(json.dumps(coach_config(client, data["lessons"]), ensure_ascii=False), encoding="utf-8")
    home = whole_page(build.build_page(data)).replace('<html lang="en">', '<html lang="en" data-bundled-deck>', 1)
    deck = (build.HERE / "deck.html").read_text(encoding="utf-8")
    pages = {"index.html": home,
             "deck.html": whole_page(deck.replace('"./#track-platform"', '"index.html#track-platform"')),
             "blueprint.html": build.standalone(build.blueprint_source()),
             **{name: build.standalone(src) for name, src in build.story_sources().items()}}
    for name, page in pages.items():
        (out / name).write_text(offline(page), encoding="utf-8")
    for name in ("skulpt.min.js", "skulpt-stdlib.js"):
        shutil.copyfile(skulpt / "dist" / name, out / name)
    shutil.copyfile(skulpt / "LICENSE", out / "Skulpt-LICENSE.txt")


if __name__ == "__main__":
    import os

    path = ROOT / "ios/CoachClient.txt"
    enabled = path.is_file() and os.getenv("DRILL_IOS_OFFLINE") != "1"
    package(ROOT / "dist/ios/Course", SKULPT, client=path.read_text(encoding="utf-8").strip() if enabled else "")
