"""The platform deck: its source in ``deck/``, its built page in ``src/drill/content/deck.html``.

``deck/`` is a copy of a deck authored elsewhere (deck/README.md). ``node deck/build.mjs`` builds the
page on a developer machine or a CI runner, never on the app: ``deck/**`` is not synced, and there is
no ``package.json`` at the root, which would make Databricks Apps run npm on every deploy.

The words a viewer reads for the branch, the environment's folder, the repos and the stacks are
tokens (``__DECK_BRANCH__``) with public defaults in ``deck/words.json``; a work copy builds its own
page from an overlay with ``--words`` (docs/PORTING.md). The tests below need Node for the builds
and skip without it.
"""

from __future__ import annotations

import json
import re
import shutil
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
DECK = ROOT / "deck"
PAGE = ROOT / "src" / "drill" / "content" / "deck.html"
WORDS = json.loads((DECK / "words.json").read_text(encoding="utf-8"))
TOKEN = re.compile(r"__DECK_([A-Z0-9_]+?)(?:_CAP)?__")
OVERLAY = ROOT / "content-packs" / "internal" / "deck"


def token_name(key: str) -> str:
    return key.upper().replace(".", "_")


def node() -> str:
    found = shutil.which("node")
    if not found:
        pytest.skip("node is not installed (the deck's build needs Node 18 or newer)")
    return found


def build(*args: str) -> subprocess.CompletedProcess:
    return subprocess.run([node(), "deck/build.mjs", *args], cwd=ROOT, capture_output=True, text=True, timeout=300)


def test_there_is_no_package_json_at_the_root():
    """Databricks Apps runs npm install and npm run build when the app has one; the deck needs neither."""
    assert not (ROOT / "package.json").exists()


def test_the_built_page_is_there_and_small_enough_to_sync():
    assert PAGE.is_file(), "src/drill/content/deck.html is missing: node deck/build.mjs, then commit it"
    assert PAGE.stat().st_size <= 8_000_000, "the deck must stay well under the 10 MB a synced file may be"
    assert PAGE.read_text(encoding="utf-8").startswith("<title>"), "whole_page() moves the leading title and links into the head"


def test_the_guides_drawing_functions_are_still_in_horizon_js():
    """The deck embeds horizon.js and calls these four (the build checks it too, with Node)."""
    horizon = (ROOT / "src" / "drill" / "content" / "page" / "horizon.js").read_text(encoding="utf-8")
    for name in ("hzSorcerer", "hzFace", "hzDriftStack", "hzSpirit"):
        assert re.search(rf"^(?:function|const) {name}\b", horizon, re.M), f"horizon.js has no function {name}; the deck's guide calls it"


def test_every_word_has_a_token_and_every_token_a_word():
    seen = set()
    for folder in ("src", "example", "content"):
        for path in (DECK / folder).rglob("*"):
            if path.is_file() and path.suffix not in {".jpg", ".png"}:
                seen.update(TOKEN.findall(path.read_text(encoding="utf-8", errors="replace")))
    seen.update(TOKEN.findall((DECK / "build.mjs").read_text(encoding="utf-8")))
    assert seen == {token_name(k) for k in WORDS}


def test_the_committed_page_is_what_the_build_makes():
    """A change to deck/ or to horizon.js needs the page built again (node deck/build.mjs)."""
    r = build("--verify")
    assert r.returncode == 0, (r.stdout + r.stderr)[-2000:]


def test_a_canary_set_of_words_replaces_every_word_a_viewer_reads(tmp_path):
    """Every value a made-up code, so any default word left in a file's title or path was never a token.
    (``main.tf`` and the ``file.*`` words are file names: a file's own title keeps its real name.)"""
    # each the length of its default, so every length budget the build checks stays the same
    # "file.*" words keep their own names: they are file names, and the deck checks what it says about
    # them (a line calls variables.tf a standard name only while it is one: build.mjs, "what's in each repo")
    canary = {k: "./" if k == "drill.link" else v if k.startswith("file.") else ("ZZ" + "abcdefghijklmnopqrstuvwxyz"[i] + "x" * len(v))[: max(3, len(v))] for i, (k, v) in enumerate(WORDS.items())}
    (tmp_path / "words.json").write_text(json.dumps(canary), encoding="utf-8")
    out = tmp_path / "deck.html"
    r = build("--words", str(tmp_path / "words.json"), "--out", str(out))
    assert r.returncode == 0, (r.stdout + r.stderr)[-2000:]
    page = out.read_text(encoding="utf-8")
    assert not re.search(r"__DECK_[A-Z0-9_]+__", page)
    for k, v in canary.items():
        assert v in page, f"no {k} in the page"
    start = page.index("window.__DECK_SOURCES=") + len("window.__DECK_SOURCES=")
    sources, _ = json.JSONDecoder().raw_decode(page[start:])
    assert sources, "the page embeds no sources"
    # "file.*" words are file names (like main.tf): a file's own title keeps its real name
    defaults = [v for k, v in WORDS.items() if k != "drill.link" and not k.startswith("file.")]
    left = []
    for key, rec in sources.items():
        for field in ("title", "short", "display", "tag", "cmd"):
            text = (rec.get(field) or "").replace("main.tf", "")
            left += [f"{key} {field}: {w}" for w in defaults if re.search(rf"(?<![\w-]){re.escape(w)}(?![\w-])", text)]
    assert not left, "default words in what a viewer reads:\n" + "\n".join(left)


def test_the_build_writes_into_a_pack_folder_only_when_it_has_its_pack_yaml(tmp_path):
    """The app reads every folder DRILL_CONTENT_PACKS names as a pack: one without pack.yaml stops it at
    start-up, so the build never makes one."""
    out = tmp_path / "content-packs" / "internal" / "deck" / "deck.html"
    done = build("--out", str(out))
    assert done.returncode == 1 and "has no pack.yaml" in done.stderr
    assert not (tmp_path / "content-packs").exists()


@pytest.mark.skipif(not ((ROOT / "UPSTREAM").is_file() and (OVERLAY / "words.json").is_file()), reason="only in a work copy with a deck overlay")
def test_the_work_copys_deck_is_what_its_words_make():
    """After an upstream merge that touches deck/ or horizon.js, the overlay page is built again."""
    r = build("--words", str(OVERLAY / "words.json"), "--out", str(OVERLAY / "deck.html"), "--verify")
    assert r.returncode == 0, (r.stdout + r.stderr)[-2000:]
