"""Guards that keep the front end easy to look after: no colour written out as numbers outside
tokens.css, a weight budget for the page, one sticker per line in the sprite, the two copies of the
Dark look in step, the fingerprint used when a section moves, and node-backed tests that cannot be
skipped unseen. None of these looks at a lesson's words."""

import hashlib
import os
import re
import subprocess
import sys
from pathlib import Path

from drill.content.build import PAGE_PARTS, TOKENS, build_page, page_fingerprint, page_source

ROOT = Path(__file__).resolve().parent.parent


def _style(page: str) -> str:
    """The page's own CSS: pictures (data URIs) and comments taken out, so only rules are left.
    page_source() still has the /*TOKENS*/ marker in place of tokens.css, so no token's own value is in here."""
    css = "\n".join(re.findall(r"<style[^>]*>(.*?)</style>", page, re.S))
    return re.sub(r"/\*.*?\*/", "", re.sub(r"url\(\s*[\"']?data:[^)]*\)", "url()", css), flags=re.S)


# ---------- every colour is a token ----------
# A colour written as numbers in the page's CSS, by its red, green and blue: how many times it may
# appear, and why it is not a token. The numbers can only go down. To add a colour, add a token to
# tokens.css (docs/DESIGN_SYSTEM.md, "Add a token") and use var(--name), or mix one from a token:
# color-mix(in srgb, var(--name) 40%, transparent). Add a line here only for a colour that truly
# belongs to no token, and say why.
LITERAL_COLOURS_ALLOWED = {
    "0,0,0": (3, "plain black shadows under the study tray and the review card (page/pocket.css): a shadow, not a colour with a meaning"),
    "255,255,255": (2, "a faint white edge on the machine's function box in Dusk, and the review field's unlit progress dots, "
                       "which sit on the always-dark veil in every look"),
    "179,234,255": (3, "the pale tip of the ember on the current practice dot in Dusk (@keyframes dd-ember): between two tokens, equal to neither"),
    "125,160,255": (1, "the upper flare of the machine's function box while a row passes through, in Dusk: equal to no token"),
    "19,18,28": (1, "the machine's function box in Dusk: the pop surface's colour, a little more solid than --pop-bg, and a mix can only make it less so"),
    "91,140,255": (2, "the review field's glow (.focus::before, page/pocket.css). The field is dark in every look and has no "
                      "theme of its own, so --fx-glow would turn it Light's deep blue in Light"),
    "139,92,246": (1, "the violet in that same review field glow, for the same reason"),
}
# Black and white as hex are the alpha of a mask and the flash, burst and edge inside the motion effects.
HEX_ALLOWED = {"#000": 8, "#fff": 6}


def test_no_colour_is_written_out_as_numbers_outside_the_tokens():
    """House rule: every colour is a token in tokens.css. This fails on a new rgb(), rgba(), hsl() or hex
    colour in the page's CSS. The few that are allowed are listed above, each with its reason."""
    css = _style(page_source())
    assert not re.search(r"\bhsla?\(\s*[0-9]", css), "no hsl() colours: use a token"
    found: dict[str, int] = {}
    for r, g, b in re.findall(r"\brgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)", css):
        found[f"{r},{g},{b}"] = found.get(f"{r},{g},{b}", 0) + 1
    new = {c: n for c, n in found.items() if n > LITERAL_COLOURS_ALLOWED.get(c, (0, ""))[0]}
    assert not new, (f"colours written as numbers, and how often: {new}. Use var(--token), or "
                     "color-mix(in srgb, var(--token) N%, transparent) for a see-through one (tests/test_page_upkeep.py says how)")
    gone = {c: (n, found.get(c, 0)) for c, (n, _) in LITERAL_COLOURS_ALLOWED.items() if found.get(c, 0) < n}
    assert not gone, f"fewer than allowed (allowed, found): {gone}. Good: lower the number in LITERAL_COLOURS_ALLOWED so it cannot come back"
    hexes: dict[str, int] = {}
    for h in re.findall(r"(?<![\w&])#[0-9a-fA-F]{3,8}\b(?=[^{}]*[;}])", css):
        hexes[h.lower()] = hexes.get(h.lower(), 0) + 1
    assert set(hexes) <= set(HEX_ALLOWED), f"hex colours in the page's CSS: {sorted(set(hexes) - set(HEX_ALLOWED))}. Use a token"
    assert all(hexes[h] <= HEX_ALLOWED[h] for h in hexes), f"more black or white than before: {hexes}, allowed {HEX_ALLOWED}"


def test_glows_that_copied_a_token_now_read_it():
    """The Dusk and Light glows once repeated a token's colour as numbers. They mix it from the token now,
    so a change to the token reaches them, and the colour drawn is the same."""
    page = page_source()
    rule = lambda start: next(line for line in page.splitlines() if line.startswith(start))
    key = rule(':root[data-theme="dusk"] .keyidea {')
    for want in ("background: var(--aside-bg)", "border: 1px solid var(--aside-line)", "box-shadow: var(--aside-shadow)", "backdrop-filter: var(--aside-blur)"):
        assert want in key, want
    assert "color-mix(in srgb, var(--fx-glow) 55%, transparent)" in rule(':root[data-theme="dusk"] .stk.now:not(.next) .stg')
    assert "color-mix(in srgb, var(--accent) 35%, transparent)" in rule(':root[data-theme="light"] .stk.now:not(.next) .stg')
    assert "color-mix(in srgb, var(--hint) 30%, transparent)" in rule(':root[data-theme="dusk"] .callout.ahead')
    assert "color-mix(in srgb, var(--track) 75%, transparent)" in rule(':root[data-theme="dusk"] .sl-view::before')
    aura = page[page.index("@keyframes pk-aura {"):page.index("/* the focus field")]
    assert "rgba(" not in aura and all(f"var(--fx-{name})" in aura for name in ("glow", "core", "mix"))
    # the review field keeps its own night colours: it has no theme selector, so a token would recolour it in Light
    assert "rgba(91, 140, 255, .16), rgba(139, 92, 246, .08)" in rule("  background: radial-gradient(circle, rgba(91")


def test_a_box_changes_only_the_tokens_we_know_about():
    """A rule in the page may give a token its own value inside one box (the Platform track's book makes
    --accent teal). A glow mixed from that token changes colour inside the box, so "the colour drawn is the
    same" has to be checked there too, not only against tokens.css. This lists every such place. A new one
    fails here: check each rule that reads the token inside that box, then add it."""
    names = set(re.findall(r"(--[a-z0-9-]+)\s*:", TOKENS.read_text(encoding="utf-8")))
    found = {}
    for selector, body in re.findall(r"([^{}]+)\{([^{}]*)\}", _style(page_source())):
        changed = {name for name in re.findall(r"(?:^|[;\s])(--[a-z0-9-]+)\s*:", body) if name in names}
        if changed:
            found.setdefault(" ".join(selector.split()), set()).update(changed)
    assert found == {
        # the track's book: teal is the track's colour. The glows moved onto --accent that are drawn inside it
        # are the current sticker's (a stronger .track rule already draws it teal) and none other.
        ".book.room.track": {"--accent", "--accent-ink", "--accent-soft", "--line"},
        # the trust mark's pop-up takes its mark's own colour
        ".cbpop": {"--mark", "--mark-glow"},
        # less see-through when the device asks for it: the whole Dusk look, not one box
        ':root[data-theme="dusk"]': {"--pop-bg", "--pop-blur", "--aside-blur", "--aside-bg"},
    }, found
    # the mini stickers, whose glow was the one drawn inside the track's book, left the map with the folded
    # topics' rows of small shapes: no rule for them may stay behind
    assert ".ministk" not in page_source()


# ---------- the two copies of the Dark look ----------
def test_the_dark_look_is_the_same_in_both_places_it_is_written():
    """tokens.css writes Dark twice on purpose: once for the device's own dark setting and once for
    data-theme="dark", so a page that loads the tokens without the look script still goes dark. Nothing
    else keeps the two the same, so this does."""
    tokens = TOKENS.read_text(encoding="utf-8")
    system = tokens.split('@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) {', 1)[1].split("} }", 1)[0]
    chosen = tokens.split(':root[data-theme="dark"] {', 1)[1].split("}", 1)[0]
    assert "--bg:" in system and "color-scheme: dark" in system
    assert system.split() == chosen.split(), "change both Dark blocks in tokens.css together: they must hold the same values"


# ---------- the sprite ----------
def test_the_sprite_keeps_one_symbol_per_line():
    """Lesson pull requests each add a sticker. One <symbol> per line means two of them never edit the same line."""
    lines = (PAGE_PARTS / "sprite.svg").read_text(encoding="utf-8").splitlines()
    crowded = [f"line {n}: {line.count('<symbol ')} symbols, starting {line[:48]}" for n, line in enumerate(lines, 1) if line.count("<symbol ") > 1]
    assert not crowded, "put each <symbol> on a line of its own in page/sprite.svg:\n" + "\n".join(crowded)
    assert sum(line.count("<symbol ") for line in lines) > 300, "the sprite still holds the icons and every lesson's sticker"


# ---------- the page's weight ----------
# Ceilings in bytes, each set on 2026-12-22 from the measured size plus about a tenth, rounded up.
# Measured that day: the CSS without its pictures 250,716; tokens.css 14,247; the main script without
# the lessons 581,759; the thirteen picture sheets 1,709,258; the whole built page 8,621,962.
# The same day the two paper crane pictures for the empty screens added 84,364 bytes of pictures, inside the ceiling.
# To raise one on purpose: measure again (the failure message prints the size), set the ceiling to
# that plus about a tenth, and say in the pull request what the new weight buys the learner.
# Lessons are meant to grow, so the whole-page ceiling is the one that will need raising most often.
# Raised since: tokens.css to 18,000 (measured 16,358) for the twelve durations of the welcome's scene,
# so that every loop on Home's top takes its time from a token.
# The script to 710,000 (measured 644,160): page/coach.js, the coach on Home, the map, Quick practice and the done screen.
# Then to 735,000 (measured 664,639): page/guest.js, which greets an honoured guest. Every learner downloads its
# 19,600 bytes and only a guest's page runs it; it is in the page so the one file stays whole on every host.
# Pictures to 2,090,000 (measured 1,891,488): the empty screens' cranes and the welcome's six pictures were
# each inside the old ceiling and went 11,488 bytes over it together.
# CSS to 300,000 (measured 299,703) and pictures to 2,400,000 (measured 2,381,902), set just above the measured sizes:
# the painted journey. The first phase's welcome is a snowy street whose hotel windows show which lessons are done
# (page/street.css, three pictures), and the first lesson is told in painted scenes (page/scene-story.css, seven pictures).
# Music (measured 233,550): the two clips of page/music.js. Drill-server sends them only when music is on; the
# single-file page carries them.
# CSS to 302,000 (measured about 301,000): the music button. Page to 9,800,000 (measured 9,724,832): the painted
# journey's pictures and the two clips fitted under the old ceiling one at a time, not together.
BUDGET = {"css": 302_000, "tokens": 18_000, "script": 735_000, "pictures": 2_400_000, "music": 260_000, "page": 9_800_000}


def test_the_page_stays_inside_its_weight_budget():
    """The page is one file that a phone downloads whole, so its weight is checked like any other promise."""
    page = page_source()
    scripts = [chunk.split("</script>", 1)[0] for chunk in page.split("<script>")[1:]]
    size = {
        "css": len(_style(page).encode("utf-8")),
        "tokens": TOKENS.stat().st_size,
        "script": max(len(s.encode("utf-8")) for s in scripts),
        "pictures": sum(p.stat().st_size for p in PAGE_PARTS.glob("*.webp")),
        "music": sum(p.stat().st_size for p in PAGE_PARTS.glob("*.m4a")),
        "page": len(build_page().encode("utf-8")),
    }
    over = {name: (size[name], BUDGET[name]) for name in BUDGET if size[name] > BUDGET[name]}
    assert not over, (f"over the weight budget (size, ceiling) in bytes: {over}. If the weight is worth it, raise the "
                      "ceiling in tests/test_page_upkeep.py as the comment there says; if not, trim what was added")
    assert all(size[name] > BUDGET[name] // 2 for name in BUDGET), f"a measure fell by half, so it probably stopped measuring: {size}"


# ---------- the fingerprint for a moved section ----------
def test_the_fingerprint_is_the_hash_of_the_page_with_its_parts_filled_in():
    """Moving a section into page/ must not change the page. The fingerprint is how that is checked:
    the same before and after the move (docs/FRONTEND.md, "How to move a section")."""
    from typer.testing import CliRunner

    from drill.cli import app

    want = hashlib.sha256(page_source().encode("utf-8")).hexdigest()
    assert page_fingerprint() == want and re.fullmatch(r"[0-9a-f]{64}", want)
    said = CliRunner().invoke(app, ["build-page", "--fingerprint"])
    assert said.exit_code == 0 and said.output.strip() == want, "the command prints the fingerprint and nothing else, and builds nothing"


# ---------- names that must not leak ----------
def test_the_script_that_sets_the_look_keeps_its_name_to_itself():
    """Every script on the page shares one set of top-level names. The small script that sets the look
    before the page draws once declared a top-level `t`; one more `let t` anywhere would have stopped
    the whole page. It works inside a block now."""
    first = page_source().split("<script>", 1)[1].split("</script>", 1)[0]
    body = re.sub(r"/\*.*?\*/", "", first, flags=re.S).strip()
    assert body.startswith("{") and body.endswith("}"), "the look script is one block"
    assert not re.search(r"^(let|const|var|function)\b", body, re.M), "nothing declared at the top level"
    assert 'setAttribute("data-theme", look === "light" ? "light" : "dusk")' in body, "Dusk unless Light was chosen, as before"


# ---------- tests that need node ----------
def _run_a_node_test(tmp_path: Path, ci: str) -> subprocess.CompletedProcess:
    (tmp_path / "test_needs_node.py").write_text(
        'import pytest\n\ndef test_page_logic():\n    pytest.skip("node is not installed")\n\n'
        'def test_other_skip():\n    pytest.skip("no denylist here")\n', encoding="utf-8")
    env = {k: v for k, v in os.environ.items() if k != "CI"} | {"PYTHONPATH": str(ROOT / "tests"), "PYTHONUTF8": "1"}
    if ci:
        env["CI"] = ci
    return subprocess.run([sys.executable, "-m", "pytest", "-q", "-p", "conftest", "-p", "no:cacheprovider", "--rootdir", str(tmp_path),
                           "-c", os.devnull, str(tmp_path / "test_needs_node.py")], capture_output=True, text=True, timeout=120, env=env, cwd=tmp_path)


def test_a_missing_node_fails_in_ci_and_is_said_out_loud_everywhere_else(tmp_path):
    """Most of the page's logic is checked by running it in node. Where nobody reads the summary line (CI),
    a test skipped for want of node fails; on your own computer the run ends by saying what was not checked.
    A skip for any other reason is left alone."""
    here = _run_a_node_test(tmp_path, "")
    assert here.returncode == 0, here.stdout + here.stderr
    assert "2 skipped" in here.stdout and "Tests that run the page's own script were SKIPPED because node is not installed (or is too old): 1." in here.stdout
    ci = _run_a_node_test(tmp_path, "true")
    assert ci.returncode == 1, ci.stdout + ci.stderr
    assert "1 failed, 1 skipped" in ci.stdout and "CI=true, so a skipped page test is a failure" in ci.stdout
