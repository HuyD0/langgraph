"""The iPhone build should work from the bundle, even without a server or Wi-Fi."""

import base64
import datetime
import html
import json
import os
import re
import runpy
import shutil
import subprocess
import sys
from pathlib import Path
from types import SimpleNamespace

import pytest
import yaml
from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.x509.oid import NameOID

from drill.content.build import PAGE_PARTS, film_files, page_source

IOS = Path(__file__).resolve().parents[1] / "ios"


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
    for sheet in ("book", "welcome-city", "welcome-hero", "welcome-blink", "welcome-quick", "welcome-job", "welcome-projects", "dawn", "portraits", "emblems", "districts", "crossings", "platform", "atlas", "station", "arrivals", "sapporo-window", "station-seals", "sapporo-street", "sapporo-hotel", "paper-crane", "office", "yuki", "office-front", "yuki-face", "suitcases", "suitcase-right", "suitcase-left"):
        data = base64.b64encode((PAGE_PARTS / f"{sheet}.webp").read_bytes()).decode("ascii")
        assert home.count("data:image/webp;base64," + data) == 1
    for script in scripts:  # the page fetches Python the first time it is needed, by a name beside itself in the bundle
        assert f'"{script}"' in home and (out / script).read_text() == script
    assert "cdn.jsdelivr.net" not in home, "the offline copy still asks another site for Python"
    for name in film_files():  # a fresh bundle: the films are not in the app, and Home does not point at them
        assert not (out / name).exists(), name
    assert "the-watch" not in home
    assert "data-bundled-deck" in home.split("<head>", 1)[0]
    assert 'href="deck.html?from=drill"' in home
    deck = (out / "deck.html").read_text(encoding="utf-8")
    assert 'id="stage"' in deck and 'window.__DECK_SOURCES=' in deck
    assert "basics=map" in home and "basics=tour" in home
    assert "Learn · Chapter 1" in deck and "deck.first-train.v1" in deck and "deck.night-watch.v1" in deck
    assert "deck.shift.v1" not in deck and "deck.platformBasics.v1" not in deck and "deck.firstTicket.v1" not in deck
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


def test_the_cab_clip_plays_inside_the_page():
    """iPhone opens a video full screen unless both the tag and the app allow it to play in place. The setting
    is read when the web view is made, so it must come first."""
    shell = (IOS.parent / "src/drill/server/deck-shell.html").read_text(encoding="utf-8")
    clip = re.search(r'<video id="cabLoop"[^>]*?src=', shell).group(0)
    assert " playsinline " in clip and " muted " in clip
    app = (IOS / "DailyDrill/DailyDrillApp.swift").read_text(encoding="utf-8")
    setting = "configuration.allowsInlineMediaPlayback = true"
    assert app.count(setting) == 1
    assert app.index(setting) < app.index("WKWebView(frame: .zero, configuration: configuration)")


def test_a_repeat_package_removes_only_the_films_it_knows_by_name(tmp_path):
    """A bundle made before the films were left out still has them. Only their exact names go."""
    prepare = runpy.run_path(str(IOS / "prepare.py"))
    skulpt = tmp_path / "skulpt"
    (skulpt / "dist").mkdir(parents=True)
    (skulpt / "LICENSE").write_text("licence")
    for name in ("skulpt.min.js", "skulpt-stdlib.js"):
        (skulpt / "dist" / name).write_text(name)
    course = tmp_path / "Course"
    course.mkdir()
    for name in film_files():
        (course / name).write_text("an old film")
    (course / "the-watch-draft.html").write_text("not a name the build knows")
    (course / "notes.txt").write_text("kept")
    prepare["package"](course, skulpt)
    assert [name for name in film_files() if (course / name).exists()] == []
    assert (course / "the-watch-draft.html").read_text() == "not a name the build knows"
    assert (course / "notes.txt").read_text() == "kept"
    assert (course / "index.html").exists() and (course / "blueprint.html").exists()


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


def test_the_coach_has_one_way_to_claude_and_a_gateway_build_holds_no_registration(tmp_path):
    prepare = runpy.run_path(str(IOS / "prepare.py"))
    verify = runpy.run_path(str(IOS / "verify_bundle.py"))["verify"]
    host, client = "gateway.example.com", "clid_" + "a" * 24
    for bad in ("https://" + host, host + "/path", host + ":8443", "me@" + host, host + "\nother", "Gateway.example.com",
                "localhost", "-a.example.com", "a." * 130 + "com", "sk-" + "x" * 48):
        with pytest.raises(ValueError) as error:
            prepare["coach_config"]("", {}, gateway=bad)
        assert bad not in str(error.value)
    for both in ((client, host), ("", "")):
        with pytest.raises(ValueError):
            prepare["coach_config"](both[0], {}, gateway=both[1])
    assert prepare["coach_config"]("", {}, gateway=host) == {"gateway": host, "lessons": {}}

    (tmp_path / "DailyDrill").write_bytes(b"binary")
    (tmp_path / "Course").mkdir()
    page, config = tmp_path / "Course/index.html", tmp_path / "Coach.json"
    page.write_text("page")
    for good in ({"gateway": host, "lessons": {}}, {"client": client, "lessons": {}}):
        config.write_text(json.dumps(good))
        verify(tmp_path)
    for wrong in ({"gateway": host, "client": client, "lessons": {}}, {"gateway": "https://" + host, "lessons": {}},
                  {"gateway": None, "lessons": {}}, {"lessons": {}}):
        config.write_text(json.dumps(wrong))
        with pytest.raises(ValueError):
            verify(tmp_path)
    config.write_text(json.dumps({"gateway": host, "lessons": {}}))
    page.write_text(f"see {host}")
    with pytest.raises(ValueError) as error:
        verify(tmp_path)
    assert host not in str(error.value)


def test_the_gateway_address_stays_out_of_git_and_is_removed_after_a_release():
    assert "CoachGateway.txt" in (IOS / ".gitignore").read_text(encoding="utf-8").splitlines()
    workflow = (IOS.parent / ".github/workflows/ios-testflight.yml").read_text(encoding="utf-8")
    assert "ios/CoachGateway.txt" in workflow.split("- name: Clean up signing")[1]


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


def test_a_phones_own_guest_is_in_its_copy_only_when_named(tmp_path):
    prepare = runpy.run_path(str(IOS / "prepare.py"))
    skulpt = tmp_path / "skulpt"
    (skulpt / "dist").mkdir(parents=True)
    (skulpt / "LICENSE").write_text("licence")
    for name in ("skulpt.min.js", "skulpt-stdlib.js"):
        (skulpt / "dist" / name).write_text(name)
    guest = prepare["own_guest"]('{"name": "Avery \\"A\\" & Co", "style": "hearts", "gift": "cheesecake"}')
    assert guest == {"name": 'Avery "A" & Co', "style": "hearts", "gift": "cheesecake", "lines": [], "tap": None}, "no address"
    prepare["package"](tmp_path / "Course", skulpt, guest=guest)
    home = (tmp_path / "Course/index.html").read_text(encoding="utf-8")
    found = re.search(r'<html lang="en" data-bundled-deck data-bundled-guest="([^"]*)">', home)
    assert found and json.loads(html.unescape(found.group(1))) == guest, "one attribute, closed where it should be"
    for page in ("deck.html", "blueprint.html"):
        assert "Avery" not in (tmp_path / "Course" / page).read_text(encoding="utf-8")
    prepare["package"](tmp_path / "Course", skulpt)
    plain = (tmp_path / "Course/index.html").read_text(encoding="utf-8")
    assert "data-bundled-guest=" not in plain and "Avery" not in plain


@pytest.mark.parametrize("text", ["not json Zelda", "[]", '{"name": "Zelda"}', '{"name": "<b>Zelda", "style": "hearts"}',
                                  '{"name": "Zelda", "style": "hearts", "who": "zelda@example.com"}', '{"name": "Zelda", "style": "stars"}'])
def test_a_bad_guest_stops_the_build_without_repeating_it(text):
    prepare = runpy.run_path(str(IOS / "prepare.py"))
    with pytest.raises(ValueError) as error:
        prepare["own_guest"](text)
    assert "Guest.json" in str(error.value) and "zelda" not in str(error.value).lower()


def test_the_coach_portrait_is_the_shared_sheet_and_only_a_coach_build_bundles_it(tmp_path):
    prepare = runpy.run_path(str(IOS / "prepare.py"))
    skulpt = tmp_path / "skulpt"
    (skulpt / "dist").mkdir(parents=True)
    (skulpt / "LICENSE").write_text("licence")
    for name in ("skulpt.min.js", "skulpt-stdlib.js"):
        (skulpt / "dist" / name).write_text(name)
    portrait = tmp_path / "coach-portraits.webp"
    prepare["package"](tmp_path / "Course", skulpt, client="clid_" + "a" * 24)
    assert portrait.read_bytes() == (PAGE_PARTS / "portraits.webp").read_bytes()
    prepare["package"](tmp_path / "Course", skulpt)
    assert not portrait.exists()
    project = yaml.safe_load((IOS / "project.yml").read_text(encoding="utf-8"))
    assert "DailyDrillTests" in project["targets"] and project["targets"]["DailyDrill"]["scheme"]["testTargets"][0] == "DailyDrillTests"
    coach = yaml.safe_load((IOS / "coach.yml").read_text(encoding="utf-8"))
    assert {"path": "../dist/ios/coach-portraits.webp", "buildPhase": "resources"} in coach["targets"]["DailyDrill"]["sources"]


COACH_VOICE = ["welcome", "quiz", "example", "clue", "correct", "explain"]


def test_the_coach_voice_is_a_folder_resource_of_the_coach_build_only():
    coach = yaml.safe_load((IOS / "coach.yml").read_text(encoding="utf-8"))
    assert {"path": "CoachVoice", "type": "folder", "buildPhase": "resources"} in coach["targets"]["DailyDrill"]["sources"]
    assert "CoachVoice" not in (IOS / "project.yml").read_text(encoding="utf-8"), "the offline build bundles no clips"


def test_the_coach_voice_clips_and_lines_match_what_the_app_reads():
    folder = IOS / "CoachVoice"
    assert folder.is_dir(), "ios/CoachVoice must hold the six clips and lines.json"
    names = sorted(path.name for path in folder.iterdir())
    assert names == sorted([f"{key}.mp3" for key in COACH_VOICE] + ["lines.json"])
    lines = json.loads((folder / "lines.json").read_text(encoding="utf-8"))
    assert set(lines) == set(COACH_VOICE)
    spans = 0
    for key, row in lines.items():
        assert set(row) == {"text", "mouth"} and row["text"].strip(), key
        previous_end = 0.0
        for pair in row["mouth"]:
            assert len(pair) == 2, key
            assert all(type(value) in (int, float) for value in pair), f"{key}: a timing must be a number, not a boolean"
            assert 0 <= pair[0] < pair[1], key
            assert pair[0] >= previous_end, f"{key}: mouth ranges overlap or are out of order"
            previous_end = pair[1]
        spans += len(row["mouth"])
    # One span per syllable opening: the supplied audio has 50 of them across the six clips.
    assert spans == 50
    swift = (IOS / "DailyDrill/CoachVoice.swift").read_text(encoding="utf-8")
    assert re.findall(r"^    case (\w+)\s*$", swift, re.M) == COACH_VOICE, "the app's clip keys match the folder"


def test_the_guest_file_stays_out_of_git_and_out_of_shared_builds():
    assert "Guest.json" in (IOS / ".gitignore").read_text(encoding="utf-8").splitlines()
    assert 'DRILL_IOS_GUEST="${DRILL_IOS_GUEST:-0}" ios/prepare.sh' in (IOS / "testflight.sh").read_text(encoding="utf-8")
    assert "--test ]]; then export DRILL_IOS_GUEST=0; fi" in (IOS / "sim.sh").read_text(encoding="utf-8")


def test_the_page_reads_its_own_guest_before_the_first_drawing_and_survives_a_bad_one():
    page = page_source()
    assert page.index("guestArrive(guestInBundle());") < page.index('show("home"); renderHome();\nsetTimeout(progressKnown')
    node = shutil.which("node")
    if not node:
        pytest.skip("node is not installed")
    start = page.index("function guestInBundle() {")
    js = page[start:page.index("\n}\n", start) + 2] + """
      let value; const document = { documentElement: { getAttribute: () => value } }, out = [];
      for (value of [null, "", "{broken", '{"name":"Avery"}']) out.push(guestInBundle());
      console.log(JSON.stringify(out));"""
    out = subprocess.run([node, "-"], input=js, capture_output=True, text=True, encoding="utf-8", timeout=30)
    assert out.returncode == 0, out.stderr[-500:]
    assert json.loads(out.stdout) == [None, None, None, {"name": "Avery"}]


WORKFLOW = IOS.parent / ".github/workflows/ios-testflight.yml"


def test_the_upload_workflow_runs_only_by_hand_from_main_with_pinned_actions():
    """It holds the keys to the Apple account in a public repository."""
    flow = yaml.safe_load(WORKFLOW.read_text(encoding="utf-8"))
    assert list(flow[True]) == ["workflow_dispatch"]  # YAML reads the key `on` as true
    assert flow["permissions"] == {"contents": "read"}
    job = flow["jobs"]["upload"]
    assert job["if"] == "github.ref == 'refs/heads/main'"
    uses = [step["uses"] for step in job["steps"] if "uses" in step]
    assert uses and all(re.fullmatch(r"[\w./-]+@[0-9a-f]{40}", name) for name in uses)
    # A secret reaches a step as a variable, never as text pasted into its script.
    assert not [step for step in job["steps"] if "${{" in step.get("run", "")]


def test_the_upload_workflow_never_shows_or_keeps_the_build_log():
    text = WORKFLOW.read_text(encoding="utf-8")
    assert "RequestException" in (IOS / "revoke_certificate.py").read_text(encoding="utf-8")
    assert "upload-artifact" not in text and "archive.log" not in text and "upload.log" not in text
    script = (IOS / "testflight.sh").read_text(encoding="utf-8")
    shown = [line for line in script.splitlines() if re.search(r"\b(cat|tail|head|tee)\b.*\.log", line)]
    assert not shown and "set -x" not in script


@pytest.mark.skipif(sys.platform == "win32", reason="a bash script for the Mac")
def test_an_upload_key_is_all_or_nothing(tmp_path):
    """Half a key stops at once, before any build, and never repeats the values."""
    ios = tmp_path / "ios"
    ios.mkdir()
    shutil.copy(IOS / "testflight.sh", ios)
    (ios / "Local.xcconfig").write_text("", encoding="utf-8")
    env = {"PATH": os.environ["PATH"], "DRILL_ASC_KEY_ID": "KEYID12345"}
    done = subprocess.run(["bash", str(ios / "testflight.sh"), "--check"], env=env, capture_output=True, text=True)
    assert done.returncode == 1 and "together" in done.stderr and "KEYID12345" not in done.stdout + done.stderr


def _certificate(name: str, serial: int, start: datetime.datetime) -> bytes:
    key = ec.generate_private_key(ec.SECP256R1())
    subject = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, name)])
    return (x509.CertificateBuilder().subject_name(subject).issuer_name(subject).public_key(key.public_key())
            .serial_number(serial).not_valid_before(start).not_valid_after(start + datetime.timedelta(days=365))
            .sign(key, hashes.SHA256()).public_bytes(serialization.Encoding.PEM))


class _Apple:
    """Stands in for App Store Connect: what it lists, and what it was asked to delete."""

    def __init__(self, serials):
        self.serials, self.deleted = serials, []

    def get(self, *_, **__):
        data = [{"id": f"id-{s}", "attributes": {"serialNumber": s, "name": "Avery Example"}} for s in self.serials]
        return SimpleNamespace(ok=True, status_code=200, json=lambda: {"data": data})

    def delete(self, url, **_):
        self.deleted.append(url.rsplit("/", 1)[1])
        return SimpleNamespace(status_code=204)


def test_only_the_certificate_this_job_made_is_revoked():
    script = runpy.run_path(str(IOS / "revoke_certificate.py"))
    now = datetime.datetime.now(datetime.timezone.utc).replace(microsecond=0)
    started, old = int(now.timestamp()), now - datetime.timedelta(days=30)
    pem = (_certificate("Apple Development: Avery Example", 0xABC1, now)
           + _certificate("Apple Development: Avery Example", 0xABC2, old)
           + _certificate("Apple Distribution: Avery Example", 0xABC3, now))
    mine = script["made_by_this_job"](pem, started)
    assert mine == {"ABC1"}
    assert script["made_by_this_job"](pem, 0) == set() == script["made_by_this_job"](b"", started)

    apple = _Apple(["ABC2", "0ABC1"])
    script["revoke"].__globals__["requests"] = apple
    said = script["revoke"](mine, {})
    assert apple.deleted == ["id-0ABC1"] and "Avery" not in said and "ABC1" not in said
    # Two that fit: it cannot tell which is this job's, so it touches neither.
    apple.deleted.clear()
    assert script["revoke"]({"ABC1", "ABC2"}, {}).startswith("::warning::") and not apple.deleted
