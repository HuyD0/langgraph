"""Package the public course for WebKit. Run through ios/prepare.sh from a checkout."""

from __future__ import annotations

import html
import json
import os
import re
import shutil
from pathlib import Path

from drill.content import build, packs
from drill.server.wrapper import whole_page

ROOT = Path(__file__).resolve().parents[1]
SKULPT = ROOT / "scripts/skulpt-check/node_modules/skulpt"


def offline(page: str) -> str:
    """Use the system font fallbacks and resolve all links relative to the app bundle."""
    page = re.sub(r'<link [^>]*href="https://fonts\.(?:googleapis|gstatic)\.com[^"]*"[^>]*>', "", page)
    return (page.replace("https://cdn.jsdelivr.net/npm/skulpt@1.2.0/dist/", "")
            .replace("var LESSONS_BASE = './'", "var LESSONS_BASE = 'index.html'")
            .replace('id="backToDrill" href="./"', 'id="backToDrill" href="index.html"'))


HOST = re.compile(r"(?=.{1,253}\Z)(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,63}")


def coach_config(client: str, lessons: dict, *, gateway: str = "") -> dict:
    """Only one public way to reach Claude and the public Learn paragraphs may reach native code."""
    if bool(client) == bool(gateway):
        raise ValueError("Give the coach one way to reach Claude: CoachGateway.txt or CoachClient.txt.")
    if gateway and not HOST.fullmatch(gateway):
        raise ValueError("Expected only the gateway's host name in CoachGateway.txt, without https:// or a path.")
    if client and not re.fullmatch(r"clid_[A-Za-z0-9]{24}", client):
        raise ValueError("Expected a public Claude app integration ID in CoachClient.txt. Never use a key.")
    return {**({"gateway": gateway} if gateway else {"client": client}), "lessons": {
        key: {"id": key, "title": lesson["title"], "learn": lesson["learn"]}
        for key, lesson in lessons.items()
    }}


def own_guest(text: str) -> dict:
    """The person this copy of the app greets (ios/Guest.json), checked like a pack's guest but with no address:
    on a phone there is no sign-in. A problem names the place and never repeats what was typed."""
    try:
        entry = json.loads(text)
    except ValueError:
        raise ValueError("Guest.json is not valid JSON.") from None
    if not isinstance(entry, dict) or "who" in entry:
        raise ValueError("Guest.json holds one guest: name, style and optionally gift, lines and tap. Leave out who.")
    problems: list[str] = []
    found = packs.check_guests([{**entry, "who": "phone@example.com"}], "Guest.json", problems)
    if problems:
        raise ValueError("; ".join(problems))
    return {key: value for key, value in found[0].items() if key != "who"}


def package(out: Path, skulpt: Path, *, client: str = "", gateway: str = "", guest: dict | None = None) -> None:
    out.mkdir(parents=True, exist_ok=True)
    # The films are not in the app. A bundle made before they were left out still has them: remove only
    # those exact names (build.film_files), never a pattern, so nothing else in the folder is touched.
    for name in build.film_files():
        (out / name).unlink(missing_ok=True)
    data = build.build_data()
    config = out.parent / "Coach.json"
    portrait = out.parent / "coach-portraits.webp"
    config.unlink(missing_ok=True)
    portrait.unlink(missing_ok=True)
    if client or gateway:
        config.write_text(json.dumps(coach_config(client, data["lessons"], gateway=gateway), ensure_ascii=False), encoding="utf-8")
        # The coach's one portrait sheet, reused as it is. Only a coach build bundles it.
        shutil.copyfile(build.PAGE_PARTS / "portraits.webp", portrait)
    own = f' data-bundled-guest="{html.escape(json.dumps(guest, ensure_ascii=False))}"' if guest else ""
    home = whole_page(build.build_page(data)).replace('<html lang="en">', f'<html lang="en" data-bundled-deck{own}>', 1)
    deck = (build.HERE / "deck.html").read_text(encoding="utf-8")
    pages = {"index.html": home,
             "deck.html": whole_page(deck.replace('"./#track-platform"', '"index.html#track-platform"')),
             "blueprint.html": build.standalone(build.blueprint_source())}
    for name, page in pages.items():
        (out / name).write_text(offline(page), encoding="utf-8")
    for name in ("skulpt.min.js", "skulpt-stdlib.js"):
        shutil.copyfile(skulpt / "dist" / name, out / name)
    shutil.copyfile(skulpt / "LICENSE", out / "Skulpt-LICENSE.txt")


if __name__ == "__main__":
    def coach_file(name: str) -> str:
        path = ROOT / "ios" / name
        return path.read_text(encoding="utf-8").strip() if path.is_file() and os.getenv("DRILL_IOS_OFFLINE") != "1" else ""

    # The gateway wins when both files are there. The build then holds no app registration at all.
    gateway = coach_file("CoachGateway.txt")
    client = "" if gateway else coach_file("CoachClient.txt")
    named = ROOT / "ios/Guest.json"
    guest = own_guest(named.read_text(encoding="utf-8")) if named.is_file() and os.getenv("DRILL_IOS_GUEST") != "0" else None
    package(ROOT / "dist/ios/Course", SKULPT, client=client, gateway=gateway, guest=guest)
    print("The coach goes through the gateway." if gateway else "The coach asks Claude directly." if client else "No AI coach.")
    print("This copy greets the guest in ios/Guest.json." if guest else "This copy greets nobody by name.")
