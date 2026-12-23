"""Reading comfort and small clarity fixes: the Learn text's line length and spacing, code boxes, the
progress line under the top bar inside a lesson, Light's lifted cards, Home's row of shortcuts, the
study list's rows, the board's key and the quiet Python link. These read the assembled page, and run
its small helpers in node."""

import json
import re
import shutil
import subprocess

import pytest

from drill.content.build import PAGE_TEMPLATE, page_source

LITERAL_COLOUR = re.compile(r"#[0-9a-fA-F]{3,8}\b|rgba?\(")


def cut(page: str, start: str, end: str) -> str:
    return page[page.index(start):page.index(end, page.index(start))]


def rule(page: str, start: str) -> str:
    return next(line for line in page.splitlines() if line.strip().startswith(start))


def run_js(js: str, extra: str) -> object:
    node = shutil.which("node")
    if not node:
        pytest.skip("node is not installed")
    script = extra + "\nconsole.log(JSON.stringify((() => { " + js + " })()));"
    out = subprocess.run([node, "-e", script], capture_output=True, text=True, encoding="utf-8")
    assert out.returncode == 0, out.stderr[-800:]
    return json.loads(out.stdout)


def test_learn_text_has_a_comfortable_line_and_marks_its_key_terms():
    page = page_source()
    assert ".prose p { margin: 0 0 18px; max-width: 62ch; }" in page, "about 62 characters to a line, 18px after a paragraph"
    assert ".prose + .prose { margin-top: 2px; }" in page, "each paragraph is its own box: 2px on the pane's 16px gap makes 18px"
    reading = ":is(.prose, .prose > .trusthost) > p, .prose .terms, :is(.pcard, .pcard > .trusthost) > p:not(.pc-after)"
    assert reading + " { line-height: 1.65; }" in page
    assert "@media (min-width: 700px) { " + reading + " { font-size: 17px; } }" in page, "one size up where there is room; 16px on a phone"
    term = rule(page, ":is(.intro, :is(.prose, .prose > .trusthost) > p,")
    for want in ("text-decoration-line: underline", "color-mix(in srgb, var(--accent) 45%, transparent)", "text-underline-offset: 4px"):
        assert want in term, want
    assert not LITERAL_COLOUR.search(term), "the line under a key term is mixed from the accent token"
    # typography only: the paragraphs are still the lesson's own, one box each, in the lesson's order
    learn = cut(page, "function learnPane() {", "\n}\n")
    assert 'rest.map((p, i) => `<div class="prose">${withTrust(cur.id, p, learnParagraph)}</div>' in learn


def test_code_boxes_scroll_sideways_and_fade_only_when_there_is_more_to_see():
    page = page_source()
    box = rule(page, "pre.code {")
    for want in ("tab-size: 2", "padding: 14px 16px", "border-radius: 12px", "font: 14px/1.55 var(--mono)"):
        assert want in box, want
    assert "pre.code.aligned { white-space: pre; overflow-x: auto; overflow-wrap: normal; }" in page
    assert page.count("mask-image: linear-gradient(90deg, #000 82%, transparent)") == 2, "one fade rule (and its -webkit- twin)"
    assert rule(page, "pre.code.aligned.more, .dtwrap.more {"), "the fade needs .more"
    assert "const wideNow = w => w.scrollWidth > w.clientWidth + 2 && w.scrollLeft + w.clientWidth < w.scrollWidth - 4;" in page, \
        ".more is set only while the box is wider than it shows and not yet scrolled to its end"


def test_a_line_under_the_top_bar_shows_how_far_through_the_lesson_you_are():
    page = page_source()
    line = cut(page, "function lessonLine(", "\n}\n") + "\n}\n"
    out = run_js("return [0, 1, 2, 3].map(i => lessonLine(i, false)).concat([lessonLine(0, true), lessonLine(9, false), lessonLine(-3, false)]);", extra=line)
    assert out == [0.125, 0.375, 0.625, 0.875, 1, 1, 0], "a quarter a step, half for the one you are on, full when the lesson is done"
    top = cut(page, '<header class="top">', "</header>")
    assert '<span class="lessonline" id="lessonLine" hidden aria-hidden="true"><b></b></span>' in top, "in the sticky bar; the stepper already says the step in words"
    assert '<div class="week" id="week" role="img" aria-label="This week"></div>' in top, "the week dots are still there"
    step = cut(page, "function setStep(", "// One primary action per step.")
    assert 'line.hidden = cur.kind !== "lesson";' in step, "a classic practice problem has no four steps, so no line"
    assert 'line.classList.toggle("track", !!trackOf[cur.id]); line.style.setProperty("--at", lessonLine(Math.max(i, s.step), s.done));' in step, \
        "going Back does not shorten the line"
    assert '$("lessonLine").hidden = view !== "lesson" || !cur || cur.kind !== "lesson";' in cut(page, "function show(view) {", "function goHome(")
    css = [l for l in page.splitlines() if l.startswith(".lessonline")]
    assert len(css) == 4 and not any(LITERAL_COLOUR.search(l) for l in css)
    assert "height: 3px" in css[0] and "top: 100%" in css[0], "3px, on the bar's lower edge: nothing in the bar moves or shrinks"
    assert "background: var(--path)" in css[1] and "transition: transform var(--dur-step) var(--ease-out)" in css[1], "violet for an AI lesson"
    assert css[3] == ".lessonline.track b { background: var(--track); }", "teal for a Platform lesson"
    assert rule(page, ".week i {") == ".week i { width: 8px; height: 8px; border-radius: 50%; background: var(--line); }"


def test_light_cards_lift_through_the_card_tokens():
    tokens = (PAGE_TEMPLATE.parent / "tokens.css").read_text(encoding="utf-8")
    light = tokens[tokens.index(":root {"):tokens.index("@media (prefers-color-scheme: dark)")]
    card = rule(light, "--card-bg: var(--surface);")
    assert "--card-line: var(--line);" in card, "the hairline edge"
    shadow = card.split("--card-shadow:", 1)[1].rstrip(";").strip()
    assert shadow != "none" and len(re.findall(r"rgba\(", shadow)) == 2, "two soft shadows: a tight one and a wide one"
    dusk = tokens[tokens.index(':root[data-theme="dusk"] {'):]
    assert "--card-shadow: inset 0 1px 0 rgba(199, 232, 255, .06), 0 10px 28px rgba(0, 0, 0, .32);" in dusk, "Dusk's glass is unchanged"
    page = page_source()
    assert rule(page, ".card {").startswith(".card { background: var(--card-bg); border: 1px solid var(--card-line); box-shadow: var(--card-shadow);")
    assert not re.search(r'data-theme="light"\][^{]*\.card\b[^{]*\{', page), "no Light-only rule for cards: the token does it for every card at once"


def test_the_card_shadow_only_joins_another_shadow_in_dusk():
    """While Light's card shadow was `none`, a list like `none, 0 0 26px ...` was not a valid shadow, so the
    banner, the chosen phase tab and the walkthrough's tool window drew no shadow outside Dusk. Now that Light
    has a real card shadow, those lists name --card-shadow-stack, which only Dusk fills in, and both dark
    looks keep their cards flat."""
    tokens = (PAGE_TEMPLATE.parent / "tokens.css").read_text(encoding="utf-8")
    light = tokens[tokens.index(":root {"):tokens.index("@media (prefers-color-scheme: dark)")]
    darks = tokens[tokens.index("@media (prefers-color-scheme: dark)"):tokens.index(':root[data-theme="dusk"] {')]
    dusk = tokens[tokens.index(':root[data-theme="dusk"] {'):]
    assert "--card-shadow-stack: initial;" in light and "--card-shadow-stack" not in darks
    assert "--card-shadow-stack: var(--card-shadow);" in dusk
    assert darks.count("--card-shadow: none;") == 2, "the system-dark block and the Dark look both say it"
    page = page_source()
    lists = [d.strip() for d in re.findall(r"box-shadow:([^;}]*var\(--card-shadow[^;}]*)", page) if "," in d.split("var(--card-shadow", 1)[0] + re.sub(r"^[^)]*\)", "", d.split("var(--card-shadow", 1)[1])]
    assert len(lists) == 3, lists
    assert all("var(--card-shadow-stack)" in d for d in lists), "a list with the plain card token would draw in Light too"


def test_floating_boxes_take_their_surface_from_the_pop_tokens():
    page = page_source()
    for start in (".stktip {", ".pk-menu > div {"):
        box = rule(page, start)
        for want in ("background: var(--pop-bg)", "border: 1px solid var(--pop-line)", "box-shadow: var(--pop-shadow)", "backdrop-filter: var(--pop-blur)"):
            assert want in box, (start, want)
        assert not LITERAL_COLOUR.search(box), start


def test_home_shortcuts_are_three_picture_cards_and_the_steps_name_what_comes_next():
    page = page_source()
    assert ".resume-nav, .job-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }" in page, \
        "the task panel's heading keeps its own layout"
    assert ".wl-cards { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }" in page, "one row of three equal cards on a desktop"
    phone = page[page.index("@media (max-width: 700px) {\n  .hello.wl-hero"):page.index("@keyframes wl-sway")]
    assert ".wl-cards { grid-template-columns: minmax(0, 1fr); gap: 10px; }" in phone, "one card per row on a phone"
    glass = rule(page, ".wl-glass {")
    for want in ("background: var(--card-bg)", "border: 1px solid var(--card-line)", "box-shadow: var(--card-shadow)"):
        assert want in glass, want
    assert "#quickPractice :is(button,summary,a), .quick-log :is(summary,button), .quick-return { cursor: pointer; min-height: 44px; }" in page
    assert ".quick-return { color: var(--path-ink);" in page, "the shortcuts inside Quick practice keep the path's violet ink"
    assert "-webkit-line-clamp: 2" in rule(page, ".wl-card-d {"), "a long project goal takes two lines, then ends in dots"
    cards = cut(page, "function welcomeCards(", "function welcomeCities(")
    for label in ('"Quick practice"', '"On the job"', '"Resume task"', '"Resume project" : "Explore projects"'):
        assert label in cards, label
    assert "Up next ·" not in page, "it read like the name of a lesson"
    # The step after the saved one is named by today's steps under the welcome, so the old "After Check: Practice" line is gone.
    assert "daily.append(welcomeRoute(" in page and "`After ${names[step]}" not in page
    assert 'const browse = uiNode("button", "linkbtn", "Browse lessons ", uiIcon("arrowr"));' in page and 'browse.dataset.browseLessons = "";' in page, \
        "Browse lessons stays reachable when resuming"


def test_a_saved_sentence_shows_two_lines_and_says_its_review_count_in_words():
    page = page_source()
    seals = cut(page, "function pkSeals(", "function pkRow(")
    helpers = [rule(page, start) for start in ("const savedCount = ", "const REVIEW_DAYS = ", "const reviewStage = ")]
    out = run_js("""
      return [pkSeals({ status: "open" }, true), pkSeals({ status: "got", stage: 1 }, true), pkSeals({ status: "got", stage: 1 })]
        .map(h => (h.match(/<small>([^<]*)<\\/small>/) || [null, null])[1]);
    """, extra="const esc = s => String(s);\n" + "\n".join(helpers) + "\n" + seals)
    assert out == ["Not reviewed yet", "Review 2 of 4", None], "the circles get their words; a row of saved code keeps only the circles"
    row = cut(page, "function pkRow(", "\n}\n")
    assert '<button class="pk-row${code ? "" : " say"}' in row and "${pkSeals(it, !code)}" in row
    assert ".pk-row .tx { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }" in page, "saved code stays on one line"
    text = rule(page, ".pk-row.say .tx {")
    assert "white-space: normal" in text and "-webkit-line-clamp: 2" in text
    assert ".pk-row.say .seals { grid-column: 2; }" in page, "the review count sits under the sentence"
    assert "padding-block: 9px" in rule(page, ".pk-row.say {"), "two lines need room above and below"


def test_the_board_explains_its_marks_where_they_are_first_seen():
    page = page_source()
    board = cut(page, "function renderBoard() {", "\n}\n")
    key = '<p class="reskey lb-key"><span class="pc-vh">What the marks mean: </span>${MARKS.map(m => `<span>${markTile(m)}${MARK_WORDS[m]}</span>`).join("")}</p>'
    assert key in board and board.index('<ol class="lb-rows">') < board.index(key) < board.index('id="trialBox"'), "under the rows, above the trial"
    assert 'aria-hidden' not in key, "the key is read out too"
    assert '<span role="img" aria-label="${n} ${MARK_WORDS[m]}" title="${n} ${MARK_WORDS[m]}">${markTile(m)}${n}</span>' in page, \
        "each count says what it counts without a hover"
    assert ".reskey { display: flex; flex-wrap: wrap;" in page, "the result card's own key, used again"


def test_python_is_the_quiet_way_out_of_a_practice_question():
    page = page_source()
    assert ".qfbox .sfoot [data-qf-mode] { color: var(--muted); font-weight: 400; }" in page
    assert page.count('<button class="linkbtn" data-qf-mode="code">${ic("code")}Rather write it in Python?</button>') == 4, "still one tap away, on every question"
    assert ".linkbtn, .qf-keys button, .asklesson .aafoot .chipbtn { min-height: 44px; }" in page


def test_sentences_in_a_lesson_are_not_set_under_13px_where_there_was_room():
    """The small labels raised in this pass. Drawings (the 340-unit diagrams, the pillar tags) keep their
    sizes: a bigger label there overflows its box. docs/DESIGN_SYSTEM.md lists what is left."""
    page = page_source()
    for start, want in ((".pc-step {", "font: 600 13px var(--mono)"), (".pc-pan span {", "font-size: 13px"), (".stktip .st {", "font-size: 13px"),
                        (".mfield small {", "font-size: 13px"), (".pk-t span {", "font-size: 13px"), (".pk-meta {", "font-size: 13px"),
                        (".fc-from {", "font-size: 13px")):
        assert want in rule(page, start), start
    assert ".qf-ev figcaption { font: 600 13px var(--mono);" in page and ".qf-chain small { display: block; font: 13px var(--mono);" in page
    assert "@media (max-width: 480px) { .pc-cols { gap: 4px; padding-inline: 4px; } .pc-chip { padding-inline: 3px; } }" in page, \
        "five pillars on a phone leave each tag room inside its pillar"


def test_homes_main_button_fills_its_card_on_narrow_windows_and_is_never_small_on_wide_ones():
    page = page_source()
    assert "@media (max-width: 768px) { .next .btn { justify-self: stretch; } }" in page, \
        "up to 768px the action is as wide as its card, not a short button with empty card beside it"
    assert "@media (min-width: 769px) { .next .btn.primary { min-width: 240px; } }" in page
    assert "@media (max-width: 560px) { .next .btn { justify-self: stretch; } }" not in page, "the old phone-only cut-off left 561 to 999px short"

