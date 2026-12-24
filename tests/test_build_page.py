"""The build pastes the content into one <script> block (build.render_page). Nothing a lesson says
may be able to end that block early: a browser acts on </script> and <!-- wherever it meets them,
so the build writes every "<" in the JSON as the escape \\u003c, which JSON and JavaScript both read
back as "<"."""

from __future__ import annotations

import base64
import json

import pytest

from drill.content.build import PAGE_PARTS, build_data, build_page


@pytest.fixture(scope="module")
def data() -> dict:
    return build_data()


def _embedded_json(html: str) -> str:
    """The text pasted at /*DATA*/{}: between `const D = ` and the line that reads it."""
    start = html.index("const D = ") + len("const D = ")
    return html[start:html.index(";\nconst BANK = D.bank", start)]



def _prepared_json(html: str) -> str:
    """The text pasted at /*PREPARED*/{}: the tutor's prepared answers, in a block the browser keeps as plain text."""
    start = html.index('<script type="application/json" id="prepData">') + len('<script type="application/json" id="prepData">')
    return html[start:html.index("</script>", start)]


def _script_blocks(html):
    """The text of each <script> block, cut the way a browser does: at the first </script> after it opens."""
    return [chunk.split("</script>", 1)[0] for chunk in html.split("<script>")[1:]]


def test_lesson_text_cannot_end_the_script_block(data):
    tricky = json.loads(json.dumps(data))
    tricky["modules"][0]["blurb"] = "stops at </script> and <!-- here"
    html = build_page(tricky)
    blocks = _script_blocks(html)
    data_block = next(b for b in blocks if "const D = " in b)
    assert "const BANK = D.bank" in data_block, "the blurb ended the data script early"
    assert len(blocks) == len(_script_blocks(build_page(data)))
    embedded = _embedded_json(html)
    assert "<" not in embedded and "\\u003c/script>" in embedded
    assert json.loads(embedded)["modules"][0]["blurb"] == "stops at </script> and <!-- here"


def test_the_real_content_round_trips_through_the_page(data):
    html = build_page(data)
    assert {**json.loads(_embedded_json(html)), "prepared": json.loads(_prepared_json(html))} == data


def test_the_prepared_answers_stay_in_the_page_but_out_of_what_it_reads_as_it_opens(data):
    """Two fifths of the content is answers that only Ask reads. They travel in the one page, as plain text
    the browser does not run, after the script, and page/ask.js reads them the first time a lesson shows Ask."""
    html = build_page(data)
    assert "prepared" not in json.loads(_embedded_json(html)), "the answers are back in the data the page reads at once"
    assert json.loads(_prepared_json(html)) == data["prepared"] and data["prepared"], "the page lost its prepared answers"
    assert html.count('id="prepData"') == 1 and "/*PREPARED*/" not in html
    assert html.index("const BANK = D.bank") < html.index('<script type="application/json" id="prepData">'), "the block comes after the script, so Home never waits for it"
    ask = (PAGE_PARTS / "ask.js").read_text(encoding="utf-8")
    assert "D.prepared" not in ask and 'JSON.parse(box.textContent)' in ask and 'const box = $("prepData");' in ask
    assert 'if (document.readyState === "loading") return {};' in ask, "a block that has only half arrived is read again, not taken as empty for good"


def test_a_prepared_answer_cannot_end_its_block(data):
    tricky = json.loads(json.dumps(data))
    lesson = next(iter(tricky["prepared"]))
    chip = next(iter(tricky["prepared"][lesson]))
    tricky["prepared"][lesson][chip]["a"] = "stops at </script> and <!-- here"
    html = build_page(tricky)
    text = _prepared_json(html)
    assert "<" not in text and "\\u003c/script>" in text
    assert json.loads(text)[lesson][chip]["a"] == "stops at </script> and <!-- here"
    assert html.count("</script>") == build_page(data).count("</script>"), "the answer ended a script block early"


def test_single_file_page_embeds_the_art_once_without_requiring_an_image_route(data):
    html = build_page(data)
    for name in ("welcome-city", "welcome-hero", "welcome-blink", "welcome-quick", "welcome-job", "welcome-projects", "dawn", "portraits", "book", "emblems", "districts", "crossings", "platform", "atlas", "station", "arrivals", "sapporo-window", "station-seals", "sapporo-street", "sapporo-hotel", "paper-crane", "office", "yuki", "office-front", "yuki-face", "suitcases", "suitcase-right", "suitcase-left"):
        image = (PAGE_PARTS / f"{name}.webp").read_bytes()
        assert image.startswith(b"RIFF") and image[8:12] == b"WEBP"
        assert html.count("data:image/webp;base64," + base64.b64encode(image).decode("ascii")) == 1


def test_the_platform_deck_is_offered_only_when_available(data):
    """Home and the first platform lesson link to the deck when served or bundled."""
    page = build_page(data)
    for name in ("deckStartHtml", "deckPointerHtml"):
        body = page[page.index(f"const {name} = "):]
        assert body.split("\n", 1)[0].count("deckOn") == 1, f"{name} must check deckOn first"
    # the pointer's lesson is the platform track's first lesson, so there must be one
    track = next(t for t in data["tracks"] if t["id"] == "platform")
    first_module = next(m for m in data["modules"] if m["id"] == track["modules"][0])
    assert first_module["lessons"], "the platform track's first module has no lessons"
