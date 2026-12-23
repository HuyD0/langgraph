"""The iPhone build should work from the bundle, even without a server or Wi-Fi."""

import base64
import json
import re
import runpy
from pathlib import Path

import pytest

from drill.content.build import PAGE_PARTS, story_sources


def test_offline_course_bundles_the_public_page_and_its_dependencies(tmp_path):
    prepare = runpy.run_path(str(Path(__file__).resolve().parents[1] / "ios" / "prepare.py"))
    skulpt, out = tmp_path / "skulpt", tmp_path / "Course"
    (skulpt / "dist").mkdir(parents=True)
    (skulpt / "LICENSE").write_text("licence")
    scripts = ["skulpt.min.js", "skulpt-stdlib.js"]
    for script in scripts:
        (skulpt / "dist" / script).write_text(script)
    prepare["package"](out, skulpt)
    home = (out / "index.html").read_text(encoding="utf-8")
    assert 'name="viewport"' in home and '"use_case_score"' in home
    assert (out / "Skulpt-LICENSE.txt").read_text() == "licence"
    for sheet in ("book", "welcome-city", "welcome-hero", "welcome-blink", "welcome-quick", "welcome-job", "welcome-projects", "dawn", "portraits", "emblems", "districts", "crossings", "platform", "atlas", "station", "arrivals", "sapporo-window", "station-seals"):
        data = base64.b64encode((PAGE_PARTS / f"{sheet}.webp").read_bytes()).decode("ascii")
        assert home.count("data:image/webp;base64," + data) == 1
    for script in scripts:  # the page fetches Python the first time it is needed, by a name beside itself in the bundle
        assert f'"{script}"' in home and (out / script).read_text() == script
    assert "cdn.jsdelivr.net" not in home, "the offline copy still asks another site for Python"
    for name in story_sources():
        assert 'const APP_URL = "index.html"' in (out / name).read_text(encoding="utf-8")
    assert "data-bundled-deck" in home.split("<head>", 1)[0]
    assert 'href="deck.html?from=drill"' in home
    deck = (out / "deck.html").read_text(encoding="utf-8")
    assert 'id="stage"' in deck and 'window.__DECK_SOURCES=' in deck
    assert "basics=map" in home and "basics=tour" in home
    assert "Meet Azure Databricks" in deck and "Has the live timer changed yet?" in deck
    assert "Try the practice ticket" in deck and "deck.platformBasics.v1" in deck
    assert "Back to Daily Drill" in deck and '"index.html#track-platform"' in deck
    assert "PLATFORM_ART" not in deck and "EMBLEMS_ART" not in deck and "/*COURSE_TOKENS*/" not in deck
    for sheet in ("emblems", "platform"):
        assert base64.b64encode((PAGE_PARTS / f"{sheet}.webp").read_bytes()).decode("ascii") in deck
    for scene in ("rooms", "shifts", "handoff", "signal", "rail", "dispatch", "vault", "junction", "sunrise"):
        source = PAGE_PARTS.parents[1] / "server" / "scenes" / f"{scene}.webp"
        encoded = base64.b64encode(source.read_bytes()).decode("ascii")
        assert deck.count(encoded) == 1 and encoded not in home
    shift = (PAGE_PARTS.parents[1] / "server" / "scenes" / "shift.bin").read_bytes()
    assert len(shift) == 6 * 129**2 and deck.count(base64.b64encode(shift).decode("ascii")) == 1
    vertices = PAGE_PARTS.parents[1] / "server" / "scenes" / "handoff.bin"
    assert deck.count(base64.b64encode(vertices.read_bytes()).decode("ascii")) == 1
    blueprint = (out / "blueprint.html").read_text(encoding="utf-8")
    assert "var LESSONS_BASE = 'index.html'" in blueprint and 'id="backToDrill" href="index.html"' in blueprint
    for page in out.glob("*.html"):
        assert not re.search(r'<(?:script|link|img)\b[^>]*?(?:src|href)="https?://', page.read_text(encoding="utf-8"))
    assert not (tmp_path / "Coach.json").exists()


def test_coach_only_packages_public_lessons_and_a_public_registration(tmp_path):
    prepare = runpy.run_path(str(Path(__file__).resolve().parents[1] / "ios" / "prepare.py"))
    fake = "clid_" + "a" * 24
    for invalid in ("my private value", fake + "\nother", "sk-" + "x" * 48):
        with pytest.raises(ValueError) as error:
            prepare["coach_config"](invalid, {})
        assert invalid not in str(error.value)
    skulpt = tmp_path / "skulpt"
    (skulpt / "dist").mkdir(parents=True)
    (skulpt / "LICENSE").write_text("licence")
    for name in ("skulpt.min.js", "skulpt-stdlib.js"):
        (skulpt / "dist" / name).write_text(name)
    course = tmp_path / "Course"
    prepare["package"](course, skulpt, client=fake)
    config = tmp_path / "Coach.json"
    data = json.loads(config.read_text(encoding="utf-8"))
    assert set(data) == {"client", "lessons"} and data["client"] == fake
    assert "use_case_score" in data["lessons"]
    for key, row in data["lessons"].items():
        assert set(row) == {"id", "title", "learn"} and row["id"] == key and row["learn"]
    assert all(fake.encode() not in path.read_bytes() for path in course.iterdir())
    prepare["package"](course, skulpt)
    assert not config.exists()


def test_bundle_review_rejects_key_files_and_embedded_credentials_without_printing_them(tmp_path):
    verify = runpy.run_path(str(Path(__file__).resolve().parents[1] / "ios/verify_bundle.py"))["verify"]
    (tmp_path / "DailyDrill").write_bytes(b"binary")
    (tmp_path / "Course").mkdir()
    (tmp_path / "Course/index.html").write_bytes(b"page")
    verify(tmp_path)
    for name, value in [("config.p8", "dummy"), ("DailyDrill", "sk-" + "ant-" + "a" * 40),
                        ("Course/index.html", "clid_" + "a" * 24)]:
        path = tmp_path / name
        path.write_text(value)
        with pytest.raises(ValueError) as error:
            verify(tmp_path)
        assert value not in str(error.value)
        if path.suffix == ".p8":
            path.unlink()
        else:
            path.write_text("clean")
