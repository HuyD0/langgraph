"""Empty screens: Search with no results and a Study list with nothing saved draw one shared card, a
centred glass card with the paper crane, one heading, one muted line and one button. These read the
assembled page and run the card's two small functions in node."""

import json
import re
import shutil
import subprocess

import pytest

from drill.content.build import PAGE_PARTS, PAGE_TEMPLATE, page_source


def cut(page: str, start: str, end: str) -> str:
    return page[page.index(start):page.index(end, page.index(start))]


def run_js(js: str, extra: str) -> object:
    node = shutil.which("node")
    if not node:
        pytest.skip("node is not installed")
    script = extra + "\nconsole.log(JSON.stringify((() => { " + js + " })()));"
    out = subprocess.run([node, "-e", script], capture_output=True, text=True, encoding="utf-8")
    assert out.returncode == 0, out.stderr[-800:]
    return json.loads(out.stdout)


def empty_css() -> str:
    """The card's rules as page.html holds them, with the two pictures still as their include lines."""
    return cut(PAGE_TEMPLATE.read_text(encoding="utf-8"), "/* ---------- empty screens:", "</style>")


# A document just big enough for emptyState(): it records what was made, and how each word went in.
FAKE_DOCUMENT = """
const document = { createElement: tag => ({ tag, className: "", attrs: {}, dataset: {}, children: [],
  setAttribute(k, v) { this.attrs[k] = v; }, append(...kids) { this.children.push(...kids); },
  set innerHTML(v) { throw new Error("the empty card never writes markup"); } }) };
"""
EMPTY_JS = (PAGE_PARTS / "empty.js").read_text(encoding="utf-8")


def test_the_card_is_built_from_nodes_and_every_word_goes_in_as_text():
    typed = '<img src=x onerror="alert(1)">'
    card = run_js(f"return emptyState({{ title: 'No results for ' + {json.dumps(typed)}, line: 'A muted line.', label: 'Clear the search', go: 'clear' }});",
                  extra=FAKE_DOCUMENT + EMPTY_JS)
    art, heading, line, button = card["children"]
    assert card["className"] == "emptycard" and len(card["children"]) == 4, "the picture, one heading, one line, one button"
    assert art["className"] == "empty-art" and art["attrs"] == {"aria-hidden": "true"} and "textContent" not in art, "the crane is decoration"
    assert heading["tag"] == "h3" and heading["textContent"].endswith(typed), "what was typed is shown as the text it is"
    assert line["tag"] == "p" and line["className"] == "empty-line" and line["textContent"] == "A muted line."
    assert button["tag"] == "button" and button["type"] == "button" and button["textContent"] == "Clear the search"
    assert button["className"].split() == ["btn", "primary", "empty-go"], "the one button is the page's main button"
    assert button["dataset"] == {"emptyGo": "clear"}
    assert "innerHTML" not in EMPTY_JS and "insertAdjacentHTML" not in EMPTY_JS and "esc(" not in EMPTY_JS, "text nodes need no escaping"


def test_the_card_is_centred_glass_with_a_120px_crane_and_a_17px_heading():
    css = empty_css()
    card = re.search(r"^\.emptycard \{([^}]*)\}", css, re.M).group(1)
    assert "padding: 36px 24px" in card and "text-align: center" in card and "justify-items: center" in card
    for token in ("var(--card-bg)", "var(--card-line)", "var(--card-shadow)", "var(--aside-blur)"):
        assert token in card, f"the card's surface comes from {token}, so Dusk gets its glass"
    assert "min-width: 0" in card, "the card can shrink inside a 375px phone"
    art = re.search(r"^\.emptycard \.empty-art \{([^}]*)\}", css, re.M).group(1)
    assert "width: 120px; height: 120px; opacity: .9" in art and "background-size: contain" in art
    assert ".emptycard .empty-h { margin: 0; max-width: 100%; font: 600 17px/1.3 var(--body)" in css
    assert "overflow-wrap: anywhere" in css, "a long word in the search box wraps instead of pushing the page sideways"
    assert re.search(r"\.emptycard \.empty-line \{[^}]*color: var\(--muted\)", css)
    assert re.search(r"\.emptycard \.empty-go \{[^}]*min-height: 48px", css), "the button is at least a 44px tap target"
    assert "prefers-reduced-motion" not in css


def test_each_look_has_its_own_crane_and_light_only_swaps_the_picture():
    css = empty_css()
    for name in ("empty-crane-dusk.webp", "empty-crane-light.webp"):
        data = (PAGE_PARTS / name).read_bytes()
        assert data[:4] == b"RIFF" and data[8:12] == b"WEBP", f"{name} is a WebP picture"
        assert css.count(f"/*INCLUDE page/{name}*/") == 1
    dusk, light = css.index("empty-crane-dusk.webp"), css.index("empty-crane-light.webp")
    assert css.rindex("{", 0, dusk) == css.index(".emptycard .empty-art {") + len(".emptycard .empty-art "), "Dusk, the default look, is the base rule"
    assert css[css.rindex("\n", 0, css.rindex("{", 0, light)) + 1:].startswith(':root[data-theme="light"] .emptycard .empty-art { background-image:')
    page = page_source()
    assert page.count('url("data:image/webp;base64,') == len(list(PAGE_PARTS.glob("*.webp"))), "each picture is in the page once"


def test_search_with_no_results_shows_the_card_and_offers_to_clear_the_search():
    page = page_source()
    search = cut(page, "function renderSearch()", "function openSearch()")
    assert "out.replaceChildren(emptyState({ title: `No results for “${q}”.`" in search
    assert 'label: "Clear the search", go: "clear"' in search
    assert "Try fewer words, or a function name like retrieve." in search
    assert "Nothing matches" not in search and 'class="empty"' not in search, "the old plain line is gone"
    assert "${q}" not in search.replace("`No results for “${q}”.`", ""), "the typed words reach the page only through the card's text"


def test_a_study_list_with_nothing_saved_shows_the_card_and_points_at_todays_lesson():
    page = page_source()
    study = cut(page, "function renderStudy()", "function openPocket(")
    nothing = cut(study, "if (!studyItems.length) {", "const q = ")
    assert "box.replaceChildren(emptyState({" in nothing and "innerHTML" not in nothing
    assert 'title: "Nothing is saved yet."' in nothing
    assert "Select any text in a lesson, or a line of your code, and choose Save to study list." in nothing
    assert 'label: todayLesson() ? "Go to today’s lesson" : "Back to Home", go: "today"' in nothing
    head = cut(page, '<section class="pocket"', "</section>")
    assert head.count("btn primary") == 1 and 'id="pkStart" hidden' in head
    assert '$("pkStart").hidden = !due.length;' in page, "with nothing saved the sheet's own main button is hidden, so the card's is the only one"
    assert 'class="btn quiet" id="searchClose"' in page, "Search's own Close stays a quiet button"


def test_the_buttons_go_somewhere_useful():
    go = cut(EMPTY_JS, "function emptyGo(", "\n}\n") + "\n}\n"
    out = run_js("""
      emptyGo("clear");
      today = "m1_a"; emptyGo("today");
      today = null; emptyGo("today");
      emptyGo("something else");
      return { did, box: box.value, word: wordOpen };
    """, extra="""
      const did = [], box = { value: "zzzz", focus: () => did.push("focus the search box") };
      let wordOpen = "token", today = null;
      const $ = id => box, renderSearch = () => did.push("draw search: " + JSON.stringify(box.value));
      const todayLesson = () => today, closePocket = () => did.push("close the study list");
      const openLesson = id => did.push("open " + id), goHome = () => did.push("home");
    """ + go)
    assert out == {"box": "", "word": None, "did": [
        'draw search: ""', "focus the search box",
        "close the study list", "open m1_a",
        "close the study list", "home"]}
    page = page_source()
    assert 'const eg = t.closest("[data-empty-go]"); if (eg) { emptyGo(eg.dataset.emptyGo); return; }' in page
