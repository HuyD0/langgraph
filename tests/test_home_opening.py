"""How Home opens (page.html, "Home's opening"): its parts arrive in order once, a redraw never replays
that, saved progress that arrives late only fades in what changed, and a returning learner whose progress
is still on its way from the account is never shown the first visit. The page's own functions are lifted
from the source and run by node against stand-in elements."""

from __future__ import annotations

import json
import re
import shutil
import subprocess

import pytest

from drill.content.build import PAGE_PARTS, page_source

# Stand-in elements: a class name, some text and children are all the opening reads.
HARNESS = r"""
let clock = 0; const performance = { now: () => clock };
const moves = [];
const fxMove = (el, frames, dur, ease, delay = 0) => moves.push([el.name, dur, ease, delay, "transform" in frames[0]]);
const tokenMs = name => ({ "--dur-enter": 220, "--dur-step": 400, "--dur-swap-out": 90 })[name] || 0;
function node(className, text = "", children = []) {
  return { name: className.split(" ")[0], get className() { return className; }, children, hidden: false, isConnected: true,
    get innerHTML() { return text + children.map(c => c.className + c.innerHTML).join(""); },
    classList: { contains: c => className.split(" ").includes(c), add: c => { className += " " + c; } },
    querySelectorAll: sel => children.filter(c => sel.split(", ").some(s => s.replace(".", "") === c.name)) };
}
const home = { children: [], hidden: false, replaceChildren(...kids) { this.children = kids; for (const k of kids) if (k.name === "atlas") k.children.push(node("trail", "drawn after"));  } };
const $ = () => home;
const draw = ({ title = "Welcome back.", lesson = "First lesson" } = {}) => [
  node("daily", "", [node("hello returning", "", [node("hello-sweep"), node("wl-eyebrow", "AI"), node("h1", title), node("wl-lesson", lesson), node("wl-meta", "Lesson 1 of 7"), node("primary", "Start")]), node("next", lesson),
    node("resume-nav", "Browse lessons"), node("quick-links", "", [node("pill-a", "a"), node("pill-b", "b"), node("pill-c", "c")]), node("studyrow", "study")]),
  node("atlas", "map")];
const took = () => moves.splice(0);
"""


def run(js: str, names: tuple[str, ...] = ("homeParts", "mountHome")) -> object:
    node = shutil.which("node")
    if not node:
        pytest.skip("node is not installed")
    page = page_source()
    code = [page[page.index("const homeKey = "):].split("\n", 1)[0], "let homeAt = null, homeWas = new Set();"]
    for name in names:
        i = page.index(f"function {name}(")
        code.append(page[i:page.index("\n}\n", i) + 2])
    script = HARNESS + "\n".join(code) + "\n(async () => { const out = await (async () => { " + js + " })(); console.log(JSON.stringify(out)); })();"
    out = subprocess.run([node, "-e", script], capture_output=True, text=True, encoding="utf-8")
    assert out.returncode == 0, out.stderr[-1500:]
    return json.loads(out.stdout)


def test_home_arrives_in_order_once_and_a_redraw_never_replays_it():
    got = run("""
      mountHome(...draw(), false); const arrival = took();
      clock = 100; mountHome(...draw(), false); const partWay = took();   // the backend answered while Home was arriving
      clock = 1000; mountHome(...draw(), false); const redraw = took();   // any later redraw: after a save, a setting, ...
      mountHome(...draw({ lesson: "Another lesson" }), false); const changed = took();
      homeAt = null; clock = 5000; mountHome(...draw(), false);           // back on Home from another screen
      return { arrival, partWay, redraw, changed, again: took().length };
    """)
    order = [["hello", 0], ["next", 60], ["resume-nav", 110], ["pill-a", 150], ["pill-b", 180], ["pill-c", 210], ["studyrow", 210], ["atlas", 60]]
    assert [[name, delay] for name, _, _, delay, _ in got["arrival"]] == order
    assert all(dur == "--dur-enter" and ease == "--ease-enter" for _, dur, ease, _, _ in got["arrival"])
    assert [rises for *_, rises in got["arrival"]] == [True] * 7 + [False], "the map only fades"
    assert [[name, delay] for name, _, _, delay, _ in got["partWay"]] == [[name, delay - 100] for name, delay in order], \
        "a redraw part-way through carries on from where the arrival was"
    assert got["redraw"] == [] and got["changed"] == [], "a plain redraw moves nothing, whatever it draws"
    assert got["again"] == len(order), "coming back to Home is an arrival again"


def test_late_progress_fades_in_only_what_changed_and_never_the_banners_picture():
    got = run("""
      mountHome(...draw(), false); took();
      clock = 3000; mountHome(...draw(), true); const same = took();
      mountHome(...draw({ title: "Done for today.", lesson: "Another lesson" }), true);
      return { same, changed: took() };
    """)
    assert got["same"] == [], "progress that changes nothing on Home moves nothing"
    assert got["changed"] == [[name, "--dur-tap", "--ease-swap", 0, False] for name in ("h1", "wl-meta", "next")], \
        "the greeting, the line under the title and the card fade in; the lesson title, the button, the banner itself (its picture) and everything unchanged stay put"


WAITING = r"""
let progressDue = true, cur = null, homeAt = 0;
const drawn = [], held = node("daily waiting");
const document = { hidden: false, querySelector: sel => sel === "#home > .daily.waiting" && held.isConnected ? held : null };
const motionOn = () => !document.hidden, renderHome = late => { drawn.push(late); held.isConnected = false; };
const synced = [], coachSync = () => synced.push(progressDue);  // the coach's button waits for saved progress too (page/coach.js)
"""


def test_progress_known_draws_home_once_and_fades_the_held_words_out_first():
    page = page_source()
    known = page[page.index("async function progressKnown("):]
    known = known[:known.index("\n}\n") + 2]
    got = run(WAITING + known + """
      clock = 50; await progressKnown(); const quick = [drawn.slice(), held.className, progressDue];   // an answer before the words show
      await progressKnown(); const twice = drawn.length;                                              // the timer, or boot's end, afterwards
      progressDue = true; held.isConnected = true; clock = 2500;
      const slow = progressKnown(), leaving = held.className; await slow;
      progressDue = true; held.isConnected = true; cur = { kind: "lesson" }; await progressKnown();    // a lesson is open: Home is not drawn under it
      return { quick, twice, leaving, drawn, due: progressDue, synced };
    """, names=())
    assert got["synced"] == [False, False, False], "the coach is told each time the wait ends, after it has ended, and not by a call that finds it over"
    assert got["quick"] == [[True], "daily waiting", False] and got["twice"] == 1
    assert got["leaving"] == "daily waiting leaving", "the held words fade out before Home is drawn"
    assert got["drawn"] == [True, True] and got["due"] is False


def test_a_returning_learner_is_never_shown_the_first_visit_while_progress_is_on_its_way():
    """Nothing saved on this device and an account that has not answered yet: Home holds its shape. The
    first visit (the welcome with "Start your first assignment") is only drawn once progress is known."""
    page = page_source()
    home = page[page.index("function renderHome("):]
    wait, quick = "if (homeWaits(preview)) { renderWaiting(); return; }", "if (quickMode) {"
    assert wait in home and home.index(wait) < home.index(quick) < home.index("welcomeWords("), "the wait is decided before the first visit is"
    assert re.search(r"let progressDue = !!window\.claude \|\| /\^https\?:\$/\.test\(location\.protocol\);", page), \
        "opened as a file with no backend, nothing can arrive: Home opens as it always did"
    waiting = page[page.index("function renderWaiting("):page.index("async function progressKnown(")]
    assert "focuspick" not in waiting and "renderQuick" not in waiting and 'helloNode("hello returning")' in waiting
    assert '"Looking for your saved progress."' in waiting
    boot = page[page.index("// ---------- boot ----------"):]
    assert 'show("home"); renderHome();\nsetTimeout(progressKnown, PROGRESS_WAIT);' in boot, "the wait always ends"
    assert "})().finally(() => { accountKnown(); return progressKnown(); });" in boot, "no backend, no account or a failed read ends it at once"
    assert "await connectProgress(db.doc(\"data/users/\" + id + \"/progress\"), () => { known = progressKnown(); });" in boot
    quick_js = (PAGE_PARTS / "quick.js").read_text(encoding="utf-8")
    assert "homeAt = null;" in quick_js, "leaving Quick practice for Home is an arrival"


def test_the_banners_loops_only_move_transform_and_opacity_and_keep_their_place_across_redraws():
    page = page_source()
    for name, props in (("hello-drift", {"transform"}), ("hello-rim", {"opacity"}), ("hello-sweep", {"opacity", "transform"}), ("home-wait", {"opacity"})):
        body = re.search(rf"@keyframes {name} \{{((?:[^{{}}]*\{{[^{{}}]*\}})*)\s*\}}", page).group(1)
        assert set(re.findall(r"([a-z-]+)\s*:", re.sub(r"[\d%,\s]+\{|from\s*\{|to\s*\{", "{", body))) == props, name
    assert ".hello::before { transform: scale(1.06); animation: hello-drift var(--dur-drift) var(--ease-drift) var(--since, 0ms) infinite alternate; }" in page
    assert "animation: hello-rim var(--dur-breathe) var(--ease-breathe) var(--since, 0ms) infinite;" in page
    assert "animation: hello-sweep var(--dur-sweep) var(--ease-enter) var(--since, 0ms) infinite;" in page
    assert 'hello.style.setProperty("--since", -Math.round(performance.now()) + "ms");' in page, "a redrawn banner carries on, it does not start again"
    sweep = next(line for line in page.splitlines() if line.startswith(".hello-sweep::before"))
    rules = page[page.index(".hello-sweep::before"):page.index("@keyframes hello-drift")]
    assert "width: 38%" in rules and "var(--accent)" in rules and "pointer-events: none" in page[page.index(".hello-sweep {"):page.index(".hello-sweep::before")]
    assert sweep and "prefers-reduced-motion" not in page[page.index("/* home */"):page.index(".next {")]


def test_home_asked_for_again_during_the_wait_still_waits():
    """The Home button, the phone's Map shortcut back to Home and a redraw all set quickMode to false. That must
    not end the wait and show the first visit early; opening the map or Quick practice does leave it."""
    node = shutil.which("node")
    if not node:
        pytest.skip("node is not installed")
    page = page_source()
    i = page.index("const homeWaits = ")
    script = "let progressDue = true, quickMode = null, mapView = null;\n" + page[i:page.index(";\n", i) + 1] + """
      const out = { boot: homeWaits(true) };
      quickMode = false; out.homeAgain = homeWaits(true);
      quickMode = true; out.quick = homeWaits(true); quickMode = false;
      mapView = "ai"; out.map = homeWaits(true); mapView = null;
      out.somethingSaved = homeWaits(false);
      progressDue = false; out.known = homeWaits(true);
      console.log(JSON.stringify(out));"""
    out = subprocess.run([node, "-e", script], capture_output=True, text=True, encoding="utf-8")
    assert out.returncode == 0, out.stderr[-1500:]
    assert json.loads(out.stdout) == {"boot": True, "homeAgain": True, "quick": False, "map": False, "somethingSaved": False, "known": False}
