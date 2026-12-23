"""The lesson map's states: the current lesson's border, ring and breathing glow, a done lesson's fill and
tick, quieter lessons that are not started yet, and the lines between lessons. These read the assembled
page, and run the sticker's own functions in node."""

import json
import re
import shutil
import subprocess
from pathlib import Path

import pytest

from drill.content.build import page_source

LITERAL_COLOUR = re.compile(r"#[0-9a-fA-F]{3,8}\b|rgba?\(")


def cut(page: str, start: str, end: str) -> str:
    return page[page.index(start):page.index(end, page.index(start))]


def rule(page: str, start: str) -> str:
    return next(line for line in page.splitlines() if line.strip().startswith(start))


def rules(page: str, start: str) -> list[str]:
    return [line for line in page.splitlines() if line.strip().startswith(start)]


def keyframes(page: str, name: str) -> str:
    return re.search(rf"@keyframes {re.escape(name)} \{{((?:[^{{}}]*\{{[^{{}}]*\}})*)\s*\}}", page).group(1)


def run_js(js: str, extra: str) -> object:
    node = shutil.which("node")
    if not node:
        pytest.skip("node is not installed")
    script = extra + "\nconsole.log(JSON.stringify((() => { " + js + " })()));"
    out = subprocess.run([node, "-e", script], capture_output=True, text=True, encoding="utf-8")
    assert out.returncode == 0, out.stderr[-800:]
    return json.loads(out.stdout)


def map_rules(page: str) -> list[str]:
    """Every rule that paints a state of the map."""
    starts = (".stk.done", ".stk.now", ".stk.ahead", ".stk .halo", ".stk .tick", ".stk.link", ".stk.soon", "@keyframes map-breathe")
    return [line for line in page.splitlines() if line.strip().startswith(starts)]


def test_the_map_takes_its_colour_from_the_path_it_shows():
    page = page_source()
    assert rule(page, ".stk, .smini {").startswith(".stk, .smini { --map: var(--path);"), "the AI path is violet"
    assert rule(page, ".track .stk, .smini.track {").startswith(".track .stk, .smini.track { --map: var(--track);"), "the Platform track is teal"
    painted = map_rules(page)
    assert len(painted) >= 18
    for line in painted:
        assert not LITERAL_COLOUR.search(line), f"a colour written out, not a token: {line}"


def test_the_current_lesson_has_a_thicker_border_and_the_next_one_a_ring_and_a_glow():
    page = page_source()
    assert ".stk.now { --seal: var(--accent); --enamel: var(--accent-soft); }" in page
    assert ".stk.now .sh { stroke-width: 2; }" in page, "a 2px border in the colour for what's next"
    ring, glow = rule(page, ".stk .halo .ring {"), rule(page, ".stk .halo .glow {")
    # the ring's line is centred on the sticker's edge, so 12 wide shows 6 outside it
    assert "stroke: color-mix(in srgb, var(--accent) 14%, transparent); stroke-width: 12;" in ring and "fill: none" in ring
    assert "drop-shadow(0 0 24px color-mix(in srgb, var(--accent) 38%, transparent))" in glow
    # inside the track "what's next" is teal, because the room swaps the accent there
    assert "--accent: var(--track);" in rule(page, ".book.room.track {")


def test_the_ring_and_glow_breathe_by_fading_a_layer_and_nothing_else():
    page = page_source()
    fx = page.split("/* fx: start */")[1].split("/* fx: end */")[0]
    assert "@keyframes map-breathe" not in fx, "a loop lives outside the fx block"
    props = set(re.findall(r"([a-z-]+)\s*:", re.sub(r"[\d%,\s]+\{", "{", keyframes(page, "map-breathe"))))
    assert props and props <= {"opacity", "transform"}, props
    halo = rule(page, ".stk .halo {")
    assert "animation: map-breathe 2.4s ease-in-out infinite" in halo and "pointer-events: none" in halo
    assert page.count("map-breathe") == 2, "one loop, on one layer"
    for line in rules(page, ".stk.now") + rules(page, ".stk.next"):
        assert "animation" not in line, f"the sticker itself holds still: {line}"
    assert "prefers-reduced-motion" not in "".join(map_rules(page)), "motion plays for everyone"


def test_a_done_lesson_has_the_paths_colour_a_thin_border_and_a_tick_clear_of_its_picture():
    page = page_source()
    assert ".stk.done { --seal: var(--map); --enamel: color-mix(in srgb, var(--map) 22%, var(--surface)); }" in page
    assert ".stk .sh { stroke-width: 1.5; fill: var(--enamel); stroke: var(--seal); }" in page
    assert ".stk.done .lbl { color: var(--fg); }" in page
    assert ".stk.done .no::before" not in page, "the tick is its own badge now, not a mark in the number"
    tick = rule(page, ".stk .tick {")
    for want in ("background: var(--map)", "color: var(--surface)", "pointer-events: none", "border-radius: 50%"):
        assert want in tick, want
    # The sticker is 56px wide and starts 4px down, so its middle is at 50% across and 32px down. The largest
    # picture is 24 * 1.15 wide, so it reaches 13.8px from the middle. The tick starts further out than that.
    top, left = int(re.search(r"top: (\d+)px", tick).group(1)), int(re.search(r"left: calc\(50% \+ (\d+)px\)", tick).group(1))
    reach = 24 * 1.15 / 2
    assert left >= reach and top - 32 >= reach, "the tick starts beyond the picture's corner"
    assert left + int(re.search(r"width: (\d+)px", tick).group(1)) / 2 <= 28, "and its middle is still on the sticker"


def test_a_lesson_not_started_is_quieter_but_never_looks_locked():
    page = page_source()
    ahead = rules(page, ".stk.ahead")
    assert ".stk.ahead .sh { fill: color-mix(in srgb, var(--enamel) 45%, var(--surface)); stroke: color-mix(in srgb, var(--seal) 45%, transparent); }" in ahead
    assert ".stk.ahead .ico { stroke: var(--seal); }" in ahead, "its picture keeps its full colour"
    for line in ahead:
        assert "dasharray" not in line, "a broken outline means unavailable"
        assert "cursor" not in line and "pointer-events" not in line and "filter" not in line, line
        if "opacity" in line:
            assert line.startswith(".stk.ahead .rim {"), f"only the fine inner line fades: {line}"
    # its name is plain secondary text at full strength, a pair scripts/contrast.py holds to 4.5:1
    label = rule(page, ".stk .lbl {")
    assert "color: var(--muted)" in label and "opacity" not in label
    contrast = (Path(__file__).resolve().parents[1] / "scripts" / "contrast.py").read_text(encoding="utf-8")
    assert '("muted", "surface", 4.5, "secondary text on a card")' in contrast
    assert "cursor: pointer" in rule(page, ".stk {") and "min-height: 44px" in rule(page, ".stk {")
    assert ".stickers button.stk:hover .lbl { color: var(--fg); text-decoration: underline; }" in page


def test_an_unavailable_lesson_still_looks_different_and_recedes_further():
    page = page_source()
    assert ".stk.soon { cursor: default; opacity: .45; }" in page, "the whole placeholder fades, name and all"
    assert ".stk.soon .sh { fill: none; stroke: var(--muted); stroke-dasharray: 2 4; }" in page, "and only it has a broken outline"
    assert sum("stroke-dasharray" in line for line in rules(page, ".stk")) == 1
    assert '<span class="stk soon" role="img"' in page, "it is a picture with a name, never a button"


def test_the_lines_between_lessons_are_2px_and_light_up_after_a_done_lesson():
    page = page_source()
    line = rule(page, ".stk.link::after {")
    assert "height: 2px" in line and "background: color-mix(in srgb, var(--map) 28%, transparent)" in line and "opacity" not in line
    active = rule(page, ".stk.done.link::after {")
    assert "background: var(--map)" in active and "box-shadow: 0 0 6px color-mix(in srgb, var(--map) 70%, transparent)" in active
    assert "animation" not in line + active, "the lines hold still"
    assert ".stk.done.link::before { background: var(--map); }" in page, "the diamond in the middle follows its line"


def test_the_sticker_draws_the_ring_only_on_next_and_the_tick_only_on_done():
    page = page_source()
    svg = cut(page, "function stickerSvg(", "\n}\n") + "\n}\n"
    make = cut(page, "function sticker(", "\n}\n") + "\n}\n"
    shape = cut(page, "function phShape(", "\n}\n") + "\n}\n"
    out = run_js("""
      const html = Object.fromEntries(["d", "n", "s", "a"].map(id => [id, sticker(id)]));
      html.preview = sticker("n", true); html.rail = stickerSvg("d", "done", 18);
      return html;
    """, extra="""
      const TRACK_SHAPE = 6, LESSONS = { d: { title: "Done one" }, n: { title: "Next one" }, s: { title: "Started one" }, a: { title: "Later one" } };
      const esc = s => String(s), trackOf = {}, modOf = { d: { id: "m" }, n: { id: "m" }, s: { id: "m" }, a: { id: "m" } }, MOD_ICON = {};
      const LESSON_PIC = new Set(["d"]), shapeOf = () => 3, shIcon = () => '<use class="ico"/>';
      const isDoneL = id => id === "d", started = id => id === "s", nextFor = () => "n", nextLesson = () => "n", lessonNo = id => "1." + id;
      const stickerState = id => isDoneL(id) ? "done" : id === "n" || started(id) ? "now" : "ahead";
    """ + shape + svg + make)
    count = lambda html, cls: html.count(f'class="{cls}"')  # noqa: E731
    assert count(out["n"], "ring") == 1 and count(out["n"], "glow") == 1 and 'class="stk now next"' in out["n"]
    assert out["n"].index('class="halo"') < out["n"].index('class="stg"'), "the ring and glow sit under the sticker"
    for other in ("d", "s", "a", "preview", "rail"):
        assert "halo" not in out[other], other
    assert out["d"].count('<span class="tick" aria-hidden="true"></span>') == 1
    assert all("tick" not in out[k] for k in ("n", "s", "a", "preview", "rail"))
    # the shape and the words are what they were: one outline, one inner line, the number, the full title
    for key, state, said, number in (("d", "done", "done", "1.d"), ("n", "now next", "next", "Next"), ("s", "now", "in progress", "1.s"), ("a", "ahead", "not started", "1.a")):
        html = out[key]
        assert html.startswith(f'<button class="stk {state}" data-open="{key}"') and f', {said}"' in html
        assert count(html, "sh") == 1 and count(html, "rim") == 1 and f'<span class="no">{number}</span>' in html
        assert html.endswith(f'<span class="lbl">{LABELS[key]}</span></button>')
        assert html.count('transform="rotate(45)"') == (4 if key == "n" else 2), "every layer has the phase's own shape"


def test_on_a_phone_the_tick_sits_on_the_rows_sticker_not_on_the_title():
    page = page_source()
    phone = cut(page, "@media (max-width: 560px) {\n  .map-head h2", "\n}\n")
    row = phone[phone.index(".atlas .stickers .stk {"):]
    assert "grid-template-columns: 36px minmax(0,1fr) auto" in row and "gap: 10px" in row and "padding: 6px" in row and "min-height: 52px" in row
    tick = rule(phone, ".atlas .stickers .stk .tick {")
    left = int(re.search(r"left: (\d+)px", tick).group(1))
    down = int(re.search(r"top: calc\(50% \+ (\d+)px\)", tick).group(1))
    size = int(re.search(r"width: (\d+)px", rule(page, ".stk .tick {")).group(1))
    # The sticker is 36px wide and starts 6px in, so its middle is 24px across and at the row's middle down.
    # Its picture is drawn at 36/56 of its desktop size. The tick's middle is measured from the sticker's middle.
    across, below, reach = left + size / 2 - 24, down + size / 2, 24 * 1.15 / 2 * 36 / 56
    assert across > reach and below > reach, "the tick's middle is beyond the picture's corner"
    assert ((across - reach) ** 2 + (below - reach) ** 2) ** 0.5 >= size / 2, "so the tick does not cover the picture"
    assert across <= 18, "and its middle is still on the sticker"
    assert left + size + 2 <= 6 + 36 + 10, "the tick and its edge end before the title starts"
    assert down + size + 2 <= 52 / 2, "and they stay inside the shortest row"


def test_the_lesson_tagged_next_keeps_the_current_look_when_a_later_lesson_is_open():
    page = page_source()
    own = "\n".join((rule(page, "const nextInOrder ="), cut(page, "function nextLesson(", "\n}\n") + "\n}", rule(page, "const nextFor ="),
                     cut(page, "function stickerState(", "\n}\n") + "\n}", cut(page, "function phShape(", "\n}\n") + "\n}",
                     cut(page, "function stickerSvg(", "\n}\n") + "\n}", cut(page, "function sticker(", "\n}\n") + "\n}"))
    out = run_js("""
      return { first: sticker("a"), open: sticker("b"), later: sticker("c"), states: ["a", "b", "c"].map(stickerState) };
    """, extra="""
      const TRACK_SHAPE = 6, ORDER = ["a", "b", "c"], LESSONS = { a: { title: "First" }, b: { title: "Open" }, c: { title: "Later" } };
      // the learner opened "b" before finishing "a": "b" is the one they are on, "a" is still Next in order
      const progress = { current: "b", lessons: { b: { opened: true } } };
      const esc = s => String(s), trackOf = {}, modOf = { a: { id: "m" }, b: { id: "m" }, c: { id: "m" } }, MOD_ICON = {};
      const LESSON_PIC = new Set(), shapeOf = () => 0, shIcon = () => '<use class="ico"/>', lessonNo = id => "1." + id;
      const isDoneL = id => !!(progress.lessons[id] && progress.lessons[id].done), started = id => !!(progress.lessons[id] && progress.lessons[id].opened);
    """ + own)
    assert out["states"] == ["ahead", "now", "ahead"], "the page's own state follows the lesson that is open"
    assert out["first"].startswith('<button class="stk now next" data-open="a"'), "Next has the current look, never the quiet one"
    assert 'class="halo"' in out["first"] and '<span class="no">Next</span>' in out["first"] and ', next"' in out["first"]
    assert out["open"].startswith('<button class="stk now" data-open="b"') and "halo" not in out["open"]
    assert out["later"].startswith('<button class="stk ahead" data-open="c"') and "halo" not in out["later"]


def test_a_platform_lessons_sticker_on_the_done_screen_takes_the_tracks_colour():
    page = page_source()
    done = cut(page, 'const sticker = uiNode("span", "stk done");', "if (after) {")
    assert 'uiNode("section", "newstk", panorama' in done
    assert 'if (trackOf[id]) screen.querySelector(".newstk").classList.add("track");' in done
    assert ".track .stk, .smini.track { --map: var(--track);" in page, "which is the rule that turns a sticker teal"


LABELS = {"d": "Done one", "n": "Next one", "s": "Started one", "a": "Later one"}
