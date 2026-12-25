"""A lesson's Learn step told as a story in painted scenes (model.beat, page/scene-story.js, page/scene-story.css):
what a story may hold, that the lesson's own paragraphs are untouched beside it, what each press shows, that
there is one primary button at a time, that no words can become markup, and that its pictures and loops follow
the house rules. The page's own functions are lifted from the source and run by node."""

from __future__ import annotations

import json
import re
import shutil
import subprocess

import pytest

from drill.content.build import PAGE_PARTS, build_data, page_source
from drill.content.model import GLASS_CORNERS, STORY_SCENES, STORY_SPEAKERS, STORY_SPOTS, beat, check_story, choice, glass, papertag, sheet

LESSON = "use_case_score"
# Each picture, and the rule in page.html that puts it on the element page/scene-story.js draws.
PICTURES = {"office": ".story-office .story-base i", "yuki": ".story-office .story-yuki i", "office-front": ".story-office .story-front i", "yuki-face": ".story-face",
            "suitcases": ".story-stage.cases-soon .story-suitcases .story-base i", "suitcase-right": ".story-stage.cases-soon .story-right i",
            "suitcase-left": ".story-stage.cases-soon .story-left i"}
JS = (PAGE_PARTS / "scene-story.js").read_text(encoding="utf-8")
CSS = (PAGE_PARTS / "scene-story.css").read_text(encoding="utf-8")


@pytest.fixture(scope="module")
def data() -> dict:
    return build_data()


@pytest.fixture(scope="module")
def story(data) -> list[dict]:
    return data["lessons"][LESSON]["story"]


def said(story: list[dict]) -> str:
    """Every word a learner can be told, in order."""
    out = []
    for b in story:
        out += [text for _, text, *_ in b["says"]] + [b["button"] or "", b["reply"] or ""]
        out += [c["text"] + " " + c["reply"] for c in b["choices"] or []]
    return " ".join(out)


# ---------- what a story may hold ----------
YES, NO = choice("Yes.", "Right.", right=True), choice("No.", "Here is a clue.")
SAY = ("teacher", "Which one?")
MAP = glass("Value", "Doable", [("Research", "Fix it"), ("Accelerate", "Start"), ("Shelve", "Stop"), ("Incubate", "Learn")])
BOTH = [papertag("top-left", "One idea"), papertag("top-right", "Another")]
PILE = [papertag("papers", "200 messages")]
PAPER = sheet(("The guest wrote", "a cap"), ("We gave back", "a hat"))


@pytest.mark.parametrize("make, why", [
    (lambda: beat("attic", "wide", SAY), "unknown scene"),
    (lambda: beat("office", "moon", SAY), "unknown camera"),
    (lambda: beat("suitcases", "papers", SAY), "unknown camera"),
    (lambda: beat("office", "wide", ("narrator", "Hello.")), "unknown speaker"),
    (lambda: beat("office", "wide", ("yuki", " ")), "can't be empty"),
    (lambda: beat("office", "wide"), "needs a passage"),
    (lambda: beat("office", "wide", SAY, choices=[NO, NO]), "one right choice"),
    (lambda: beat("office", "wide", SAY, choices=[YES, YES]), "one right choice"),
    (lambda: beat("office", "wide", SAY, choices=[YES]), "two to four choices"),
    (lambda: beat("office", "wide", SAY, choices=[YES, NO], button="Go"), "not both"),
    (lambda: beat("office", "wide", SAY, reply="Good."), "answers a button"),
    (lambda: beat("office", "wide", SAY, button="Go", gate="Testable"), "need something to answer"),
    (lambda: beat("office", "wide", SAY, choices=[YES, choice("No.", "Clue.", caught=True)]), "only a suitcase"),
    (lambda: beat("office", "papers", SAY, tags=[papertag("top-left", "An idea")]), "needs a glass map"),
    (lambda: choice("No.", " "), "a reply"),
    (lambda: papertag("ceiling", "3 hours"), "unknown spot"),
    (lambda: papertag("papers", "3 hours", look="gold"), "unknown tag look"),
    (lambda: glass("Value", "Doable", [("Research", "Fix it")]), "four corners"),
    (lambda: beat("office", "window", SAY, choices=[YES, NO], turn=True), "a turn needs a glass map"),
    (lambda: beat("office", "window", SAY, glass=MAP, button="Go", reply="Good.", after=BOTH, turn=True), "a turn needs a glass map, choices"),
    (lambda: beat("office", "window", SAY, glass=MAP, choices=[YES, NO], after=BOTH[:1], turn=True), "both top corners"),
    (lambda: beat("office", "window", SAY, glass=MAP, choices=[YES, NO], tags=BOTH, turn=True), "both top corners"),
    (lambda: beat("office", "shelves", SAY, button="Go", reply="Good.", after=PILE, sheet=PAPER), "lifts from the papers"),
    (lambda: beat("office", "papers", SAY, choices=[YES, NO], after=PILE, sheet=PAPER), "a button, a reply"),
    (lambda: beat("office", "papers", SAY, button="Go", reply="Good.", sheet=PAPER), "a tag there after it"),
    (lambda: sheet(("The guest wrote", " "), ("We gave back", "a hat")), "each side of a sheet"),
    (lambda: sheet(("The guest wrote", "a cap"), ("", "a hat")), "each side of a sheet"),
    (lambda: check_story("x", [beat("office", "wide", SAY, button="Go")] * 2), "the last has neither"),
    (lambda: check_story("x", [beat("office", "wide", SAY)] * 2), "part 1"),
])
def test_a_mistake_in_a_story_fails_loudly(make, why):
    with pytest.raises(AssertionError, match=re.escape(why)):
        make()


def test_the_page_can_show_every_scene_camera_and_spot():
    for scene, cameras in STORY_SCENES.items():
        assert f'.story-stage[data-scene="{scene}"] .story-{scene}' in CSS
        for camera in cameras:
            assert f'.story-stage[data-camera="{camera}"] {{ --x:' in CSS, camera
    for spot in STORY_SPOTS:
        assert f'.story-tag[data-spot="{spot}"]' in CSS, spot


def test_the_page_and_the_model_agree_on_who_speaks_and_where_the_corners_are():
    got = play([beat("office", "wide", SAY)], "return { who: STORY_WHO, corners: STORY_CORNERS };")
    assert got == {"who": STORY_SPEAKERS, "corners": list(GLASS_CORNERS)}, "change both lists together"


def test_the_glass_map_and_the_caught_suitcase_can_be_seen():
    css = re.sub(r"/\*.*?\*/", "", CSS, flags=re.S)
    hidden, shown = rule(".story-glass", css), rule(".story-stage.glassy .story-glass", css)
    assert "opacity: 0; visibility: hidden;" in hidden and "opacity: 1; visibility: visible;" in shown, "the map appears in the parts that have one"
    slid = re.search(r"transform: translate3d\(([\d.]+)%, ([\d.]+)%, 0\) scale\(([\d.]+)\)", rule(".story-stage.caught .story-left > i", css))
    assert slid and float(slid[2]) >= 3 and float(slid[3]) > 1.05, "the wrong suitcase slides towards you"
    assert "opacity: 0;" in rule(".story-ring > i", css)
    ring = re.search(r"opacity: ([\d.]+); transform: none;", rule(".story-stage.caught .story-ring > i", css))
    assert ring and float(ring[1]) > .8, "and the ring stops it"
    for cls, name in (("caught", "caught"), ("glassy", "glass"), ("cases-soon", "suitcases")):
        assert re.search(rf'stage\.classList\.(?:toggle|add)\("{cls}"[^\n]*', JS), name


# ---------- the first lesson's story ----------
def test_the_story_sits_beside_the_lessons_own_paragraphs(data, story):
    learn = data["lessons"][LESSON]["learn"]
    assert len(learn) == 5 and learn[0].startswith("Most AI projects that fail went wrong before any code")
    assert not any("Yuki" in p for p in learn), "the text view, search, the tutor and the MCP tools read the paragraphs, unchanged"
    assert [i for i, entry in data["lessons"].items() if "story" in entry] == [LESSON]
    assert len(story) == 8 and [bool(b["choices"]) for b in story] == [False, True, False, False, True, False, True, False]


def test_the_story_teaches_what_the_paragraphs_teach_in_their_order(data, story):
    words = said(story)
    steps = ["use case in one line", "**gate**", "it is cheaper and never wrong", "you cannot test it", "causes real harm and nobody checks",
             "**Value**", "**Doable**", "**accelerate**", "pilot, a small first trial with real users", "**Research**", "**incubate**", "**shelve**",
             "**automate**", "**augment**", "AI drafts, a person decides"]
    at = [words.index(s) for s in steps]
    assert at == sorted(at), "the lesson's own order"
    assert [b["gate"] for b in story if b["gate"]] == ["No rule fits", "Testable", "Person checks"]
    example = data["lessons"][LESSON]["example"][1].lower()
    for idea in ("contract review", "meeting summaries", "staffing"):
        assert idea in words.lower() and idea in example, "the other corners use the lesson's own example"


def test_the_passages_say_what_the_picture_shows(story):
    """The picture is hidden from screen readers, so no fact may live only on a paper tag."""
    words = said(story).lower()
    for fact in ("three hours a day", "one hour a day", "navy umbrella", "dark blue parasol", "200 old messages", "contract review", "staffing forecast", "meeting summaries"):
        assert fact in words, fact
    assert 'class="story-stage" aria-hidden="true"' in JS and "pointer-events: none" in CSS
    panels = play(story, """
      const at = (n, f = () => {}) => { storyState("L").at = n; storyAim(box, "L"); f(); return storyPanel("L"); };
      return { map: at(5), placed: at(5, () => storyAct("go")), question: at(6), clue: at(6, () => storyPick(0)), office: at(0) };
    """)
    corners = "The map has four corners. " + " ".join(f"{name}: {line}." for name, line in story[6]["glass"]["corners"])
    for name in ("map", "question"):
        words = re.search(r'<div class="story-say">.*?<p class="sr">([^<]*)</p></div>', panels[name], re.S)
        assert words and words[1] == corners, f"{name}: what each corner means is said before anyone is asked about it"
    assert all('class="sr"' not in panels[name] for name in ("placed", "clue", "office")), "and only then"
    assert re.search(r"^\.sr, [^{]*\{ position: absolute; width: 1px;", page_source(), re.M)


# ---------- what each press shows ----------
HARNESS = r"""
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const md = s => esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
const ic = name => `<svg data-ic="${name}"></svg>`;
const withTrust = (id, text, wrap) => wrap(md(text));
const performance = { now: () => clock.now }, motionOn = () => true, closeTrust = () => {}, closeCb = () => {};
const clock = { now: 1234 }; let feet = 0; const renderFoot = () => { feet++; };
const focused = [], keepFocus = el => { focused.push(el && el.name); }, fxMove = () => {}, scrolled = [];
const steps = [], setStep = i => { steps.push(i); };
let attempts = 0;
const markMapIntro = () => { attempts++; };
// where things are on a 375x667 phone, and how far a press scrolls
const rects = { ".story-stage": { top: 76 }, ".story-panel": { top: 285 }, ".story-go, .opts": { bottom: 560 }, ".top": { bottom: 61 }, foot: { top: 602 } }, scrollBy = o => { scrolled.push(o.top); };
const part = name => ({ name, dataset: {}, innerHTML: "", replaceChildren() { this.innerHTML = ""; }, scrollIntoView(o) { scrolled.push([name, o.block]); }, getBoundingClientRect: () => rects[name],
  set outerHTML(v) { this.shown = v; }, classes: new Set(), classList: { }, hidden: null });
const box = part("story"), kids = {}, moving = [];  // moving: the animations the stage says are playing
// what is there only while something turns (.story-once), wherever it was drawn, and taking it away
const ONCE = /<div class="story-sheet story-once">.*?<\/div><\/div>|<i class="story-[a-z]+ story-once"><\/i>/g;
const once = () => [".story-tags", ".story-glass"].flatMap(at => (kid(at).innerHTML.match(ONCE) || []).map(html => ({ html, isConnected: true, remove() { kid(at).innerHTML = kid(at).innerHTML.replace(html, ""); } })));
const kid = sel => { if (!kids[sel]) { const k = kids[sel] = part(sel); k.classList = { toggle: (c, on) => on ? k.classes.add(c) : k.classes.delete(c), add: c => k.classes.add(c), remove: c => k.classes.delete(c) };
  k.querySelector = kid; k.getAnimations = () => moving; k.querySelectorAll = once; } return kids[sel]; };
box.querySelector = kid;
const example = part("example"), foot = part("foot"), pane = { querySelector: sel => sel === ".story" ? box : kid(sel) };
const $ = id => id === "paneText" ? pane : id === "foot" ? foot : example;
const presses = [], downs = [], document = { querySelector: part, addEventListener(type, f) { if (type === "click") presses.push(f); else downs.push(f); } };
// a press as the page gets it: the button's own data, and when it was pressed
const press = (dataset, at) => presses.forEach(f => f({ timeStamp: at, target: { closest: () => ({ dataset }) } }));
const cur = { kind: "lesson", id: "L", step: 0 };
const panel = () => kid(".story-panel").shown, stage = () => kid(".story-stage");
const primaries = html => (html.match(/btn primary/g) || []).length;
"""


def play(story: list[dict], js: str) -> object:
    node = shutil.which("node")
    if not node:
        pytest.skip("node is not installed")
    script = HARNESS + "const LESSONS = " + json.dumps({"L": {"story": story}, "plain": {}}) + ";\n" + JS + "\n(async () => console.log(JSON.stringify(await (async () => { " + js + " })())))();"
    out = subprocess.run([node, "-e", script], capture_output=True, text=True, encoding="utf-8")
    assert out.returncode == 0, out.stderr[-1500:]
    return json.loads(out.stdout)


def test_a_learner_can_go_all_the_way_through_with_one_primary_at_a_time(story):
    seen = play(story, """
      const log = [], note = () => log.push({ part: STORY.get("L").at + 1, primaries: primaries(storyPanel("L")), running: storyRunning("L"), html: storyPanel("L"),
        scene: stage().dataset.scene, camera: stage().dataset.camera, gates: kid(".story-gates").innerHTML, soon: stage().classes.has("cases-soon"), example: example.hidden });
      storyAim(box, "L"); note();
      for (let n = 0; n < 40 && storyRunning("L"); n++) {
        const b = LESSONS.L.story[STORY.get("L").at], open = b.choices && !storyPart("L").solved;
        if (open) storyPick(b.choices.findIndex(c => c.right)); else storyAct("go");
        note();
      }
      storyAct("go"); note();
      return { log, feet, focused, saved: steps };
    """)
    log = seen["log"]
    assert [s["part"] for s in log] == [1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8], "a reply, then the next part; pressing on at the end does nothing"
    for s in log:
        asks = "data-story-pick" in s["html"]
        assert s["primaries"] == (1 if s["running"] and not asks else 0), "the panel's button while the story runs, none while it asks, and the bottom bar's at the end"
        assert f"Part {s['part']} of 8" in s["html"] and 'data-story="text"' in s["html"]
        assert ('data-story="prev"' in s["html"]) == (s["part"] > 1)
        assert (s["gates"] != "") == (s["part"] in (3, 4, 5)) and s["soon"] == (s["part"] >= 4), "the suitcases' pictures are asked for one part early"
    assert [s["example"] for s in log[1:]] == [True] * 12 + [False] * 2, "the example waits for the end of the story"
    assert "Gate 1" in log[3]["gates"] and "No rule fits" in log[4]["gates"] and "Person checks" in log[8]["gates"]
    assert seen["feet"] == len(log) - 2 and seen["saved"] == [], "the bottom bar follows every press, and nothing is saved"
    assert set(seen["focused"]) == {".story-say"}, "each press lands on the new passage, which reads it once"
    assert "aria-live" not in JS


def test_a_wrong_choice_gives_a_clue_and_stays_wrong(story):
    got = play(story, """
      storyState("L").at = 4;
      storyPick(0); const once = panel(), caught = stage().classes.has("caught"), tried = [...storyPart("L").tried];
      storyPick(0); storyPick(9); storyPick(NaN); const same = storyPart("L").tried.length;
      storyPick(1); const right = panel(), let_go = !stage().classes.has("caught");
      storyPick(0); return { attempts, once, caught, tried, same, right, let_go, after: storyPart("L"), tags: kid(".story-tags").innerHTML };
    """)
    assert got["attempts"] == 2, "only the first wrong choice and the correct retry count as attempts"
    assert "I stopped it" in got["once"] and 'class="opt wrong" data-story-pick="0" disabled' in got["once"] and "btn primary" not in got["once"]
    assert 'class="portrait clue"' in got["once"] and got["caught"] and got["tried"] == [0] and got["same"] == 1
    assert "AI must not decide it." in got["right"] and 'class="portrait right"' in got["right"] and got["let_go"]
    assert got["after"] == {"tried": [0], "solved": True} and "checked by a person" in got["tags"]


def test_the_map_turns_once_and_only_after_a_fresh_right_answer(story):
    assert [b["turn"] for b in story] == [False] * 6 + [True, False]
    got = play(story, """
      const out = {}, now = () => [stage().classes.has("story-turn"), once().map(o => o.html.match(/story-(\\w+)/)[1])];
      storyState("L").at = 6; storyAim(box, "L"); out.asked = now();
      storyPick(0); out.wrong = now();
      storyPick(1); out.right = now(); out.panel = panel(); out.focus = focused.at(-1);
      storyAct("go"); out.moved_on = [...now(), STORY.get("L").at + 1];
      storyAct("prev"); out.back = [...now(), STORY.get("L").at + 1]; out.tags = kid(".story-glass").innerHTML;
      storyAim(box, "L"); out.redrawn = now();
      return out;
    """)
    still = [False, []]
    assert got["asked"] == got["wrong"] == got["redrawn"] == still
    assert got["right"] == [True, ["pane", "dot", "dot"]]
    assert "Continue" in got["panel"] and "Both ideas are worth a lot, but only Yuki's is doable now." in got["panel"] and got["focus"] == ".story-say", "the words do not wait for the turn"
    assert got["moved_on"] == [*still, 8] and got["back"] == [*still, 7], "pressing on halfway takes everything of the turn away, and going back plays nothing"
    for idea in ("Yuki's idea", "Contract review", "Staffing forecast", "Meeting summaries"):
        assert idea in got["tags"], "the finished map is the flat one"


def test_a_message_turns_over_once_after_the_button(story):
    paper = story[3]["sheet"]
    assert [bool(b["sheet"]) for b in story] == [i == 3 for i in range(8)]
    for fact in (paper["front"][1], paper["back"][1], "gave back"):
        assert fact in story[3]["reply"], "both sides' facts are in the passage"
    got = play(story, """
      const out = {}, now = () => once().length, st = storyState("L");
      st.at = 3; storyAim(box, "L"); out.asked = now();
      clock.now += 5000; press({ story: "go" }, clock.now); out.pressed = now(); out.html = kid(".story-tags").innerHTML; out.panel = panel();
      press({ story: "go" }, clock.now + 120); out.twice = [now(), st.at + 1];
      press({ story: "go" }, clock.now + 450); out.moved_on = [now(), st.at + 1];
      st.at = 3; storyAim(box, "L"); out.redrawn = now();
      storyAct("prev"); out.back = [now(), st.at + 1, storyPart("L").solved];
      return out;
    """)
    assert got["asked"] == 0 and got["pressed"] == 1 and got["redrawn"] == 0
    assert got["html"].index("The guest wrote") < got["html"].index("We gave back") < got["html"].index("200 messages")
    assert "This guest asked for a navy umbrella" in got["panel"] and "Continue" in got["panel"]
    assert got["twice"] == [1, 4], "a double-click still shows the reply"
    assert got["moved_on"] == [0, 5] and got["back"] == [0, 4, False]


def test_the_turn_cleans_up_by_itself_and_never_on_a_hidden_page(story):
    got = play(story, """
      const later = () => { let end; const finished = new Promise((ok, bad) => { end = [ok, bad]; }); return { finished, end }; };
      const tick = () => new Promise(r => setTimeout(r, 0)), now = () => [stage().classes.has("story-turn"), once().length], out = {};
      const names = ["story-turn", "story-over", "story-land"];
      for (const last of names) for (const [name, at, press] of [["turn", 6, () => storyPick(1)], ["sheet", 3, () => storyAct("go")]]) {
        STORY.clear();
        const moves = [...names.filter(n => n !== last), last].map(animationName => ({ animationName, ...later() }));
        moving.splice(0, 9, ...moves, { animationName: "story-lamp", ...later() });  // a loop never ends, and nothing waits for it
        storyState("L").at = at; storyAim(box, "L"); press(); await tick(); const seen = [now()];
        for (const [n, m] of moves.entries()) { m.end[n % 2](); await tick(); seen.push(now()); }
        out[name + " " + last] = seen;
      }
      return out;
    """)
    assert len(got) == 6
    for name, seen in got.items():
        assert seen == [[True, 3] if name.startswith("turn") else [False, 1]] * 3 + [[False, 0]], f"{name}: gone when the last movement ends, or is stopped halfway"
    assert "fresh && motionOn()" in JS
    assert "storyAim(box, id);" in JS.split("function storyLearnPane(")[1].split("\n}")[0], "opening the step plays nothing"


def test_the_eye_is_level_with_the_two_top_ideas():
    """Seen from any other height, the nearer idea would look higher on the map, and so more valuable."""
    css = re.sub(r"/\*.*?\*/", "", CSS, flags=re.S)
    phone = css.split("@media")[0]
    top, _, bottom, _ = px("inset", rule(".story-corners", phone))
    assert "perspective: 900px;" in rule(".story-glass", phone)
    desk = css.split("@media (min-width: 700px) {")[1].split("@media")[0]
    assert px("perspective", rule(".story-glass", desk))[0] >= 3000, "a nearer eye cuts the pane's lower corner off at the frame (measured in Chrome at 727px wide)"
    share, shift = re.search(r"perspective-origin: 50% calc\((\d+)% \+ ([\d.]+)px\)", rule(".story-glass", phone)).groups()
    dot = rule(".story-dot", phone)
    assert "left: 25%; top: 25%;" in dot
    assert "left: 75%;" in rule(".story-dot + .story-dot", phone) and "top" not in rule(".story-dot + .story-dot", phone)
    assert int(share) == 25 and float(shift) == top + (0 - top - bottom) * .25, "a quarter of the way down the map"
    assert "perspective-origin" not in css.split("@media", 1)[1] and "inset" not in rule(".story-corners", css.split("@media", 1)[1])
    assert "transform-style: preserve-3d" in rule(".story-corners", phone)
    assert "opacity" not in re.search(r"@keyframes story-turn \{(.*?)\}\s*\}", phone)[1], "fading the map itself would flatten it"
    turn, back = (re.findall(r"([\d%, ]+) \{ transform: rotateY\((-?\d+)deg\)", re.search(rf"@keyframes {name} \{{(.*?)\}}\s*\}}", phone)[1]) for name in ("story-turn", "story-round"))
    assert [(at, -int(by)) for at, by in turn] == [(at, int(by)) for at, by in back], "the markers turn the other way at the same moment, so they stay round"


def test_every_movement_is_used_and_the_turn_moves_all_its_parts():
    phone = re.sub(r"/\*.*?\*/", "", CSS, flags=re.S).split("@media")[0]
    made, used = set(re.findall(r"@keyframes ([\w-]+)", CSS)), set(re.findall(r"(?:animation:|,) (story-[\w-]+) [v0c]", phone))
    assert used == made, "every movement is used, and every one used exists"
    moves = lambda selector: re.findall(r"story-[\w-]+", re.search(r"animation: ([^;]+);", rule(selector, phone))[1])  # noqa: E731
    assert moves(".story-turn .story-corners") == ["story-turn"] and moves(".story-dot") == ["story-seen", "story-round"] and moves(".story-pane, .story-dot") == ["story-seen"]
    assert moves(".story-turn .story-corners > div > :is(b, small), .story-turn .story-across") == ["story-words"], "the words make way for the turn"
    # an idea already on the map fades once with the words, a new one waits for them, and neither lands again when the class goes
    assert rule(".story-turn .story-corners .story-tag", phone).strip() == "animation: story-land 0s, story-words var(--turn) linear;"
    assert rule(".story-turn .story-corners .fresh", phone).strip() == "animation: story-land 0s, story-come var(--turn) linear;"
    frames = lambda name: re.search(rf"@keyframes {name} \{{((?:[^{{}}]*\{{[^{{}}]*\}})*)", phone)[1]  # noqa: E731
    assert "0%, 82% { opacity: 0 }" in frames("story-come") and "20%, 82% { opacity: 0 }" in frames("story-words") and "20%, 82% { opacity: 1 }" in frames("story-seen")
    assert "var(--ease-pop) var(--turn) backwards" in rule(".story-turn .story-corners > div:nth-child(n+3) .story-tag", phone), "the two lower ideas land after the turn"


def test_only_a_new_idea_waits_for_the_words(story):
    got = play(story, """
      storyState("L").at = 6; storyAim(box, "L"); storyPick(1);
      const fresh = [...kid(".story-glass").innerHTML.matchAll(/story-tag \\w+( fresh)?".*?<b>(.*?)<\\/b>/g)].map(m => [m[2], !!m[1]]);
      return fresh;
    """)
    assert dict(got) == {"Contract review": True, "Yuki's idea": False, "Staffing forecast": True, "Meeting summaries": True}


def test_the_message_has_two_sides_and_shows_one_at_a_time():
    css = re.sub(r"/\*.*?\*/", "", CSS, flags=re.S).split("@media")[0]
    assert "perspective: 700px;" in rule(".story-sheet", css) and "animation: story-lift var(--over)" in rule(".story-sheet", css)
    assert "transform-style: preserve-3d;" in rule(".story-sheet > div", css) and "animation: story-over var(--over)" in rule(".story-sheet > div", css)
    side = rule(".story-sheet span", css)
    assert " -webkit-backface-visibility: hidden;" in side and " backface-visibility: hidden;" in side, "or both sides show at once, one of them mirrored"
    assert rule(".story-sheet span + span", css).strip() == "transform: rotateY(180deg);", "the back is written on the back"
    over = re.search(r"@keyframes story-over \{(.*?)\}\s*\}", css)[1]
    assert over.split() == "0%, 36% { transform: none } 54%, 100% { transform: rotateY(180deg)".split(), "the front holds, and then the back"
    length = re.search(r"--over: (calc\([^;]+\));", rule(".story-sheet", css))[1]
    assert f"animation-delay: {length};" in rule(".story-sheet ~ .story-tag", css), "the tag lands when the message has sunk back"


def test_an_answer_scrolls_only_as_far_as_the_next_button_needs(story):
    got = play(story, """
      const at = (stage, panel, end) => storyShift({ stage, panel, end, above: 75, below: 588 });
      storyState("L").at = 6; storyAim(box, "L"); rects[".story-go, .opts"].bottom = 640; storyPick(1); storyAct("go");
      return { clear: at(76, 285, 560), under: at(76, 285, 640), back: at(-60, 150, 425), some: at(-60, 150, 560), tall: at(-100, 120, 900), scrolled };
    """)
    assert got["clear"] == 0 and got["under"] == 52, "just enough for the button to clear the bottom bar"
    assert got["back"] == -135 and got["some"] == -28, "and back up to the picture that is about to move, as far as the button allows"
    assert got["tall"] == 45, "words taller than the screen start at their top"
    assert got["scrolled"] == [52, ["story", "start"]], "another part starts at the top of its picture"


def test_a_double_click_shows_the_reply_and_does_not_skip_it(story):
    got = play(story, """
      const st = storyState("L"), seen = {}, where = () => [st.at + 1, storyPart("L").solved, storyPart("L").tried.length];
      for (const at of [2, 3, 5]) {
        st.at = at; clock.now += 5000; storyAim(box, "L");
        press({ story: "go" }, clock.now); press({ story: "go" }, clock.now + 120); press({ story: "go" }, clock.now + 390);
        const twice = where(); press({ story: "go" }, clock.now + 401); seen[at + 1] = [twice, where()];
      }
      // the second half of a double-click on Continue neither answers the next question nor presses its button
      st.at = 3; st.parts = []; storyPart("L").solved = true; clock.now += 5000;
      press({ story: "go" }, clock.now); press({ storyPick: "0" }, clock.now + 200); seen.question = where();
      press({ storyPick: "0" }, clock.now + 450); seen.answered = where();
      // the ways out and back are never held up
      press({ story: "prev" }, clock.now + 10); seen.back = where();
      // the mouse going down a second time selects no word, on a button or where one just was; later it does, as anywhere
      const down = (detail, at, inside) => { let stopped = false; downs.forEach(f => f({ detail, timeStamp: at, target: { closest: s => inside.includes(s) }, preventDefault() { stopped = true; } })); return stopped; };
      seen.downs = [down(2, clock.now + 120, [".story"]), down(2, clock.now + 5000, [".story", "button"]), down(1, clock.now + 120, [".story", "button"]), down(2, clock.now + 5000, [".story"]), down(2, clock.now + 120, [])];
      return seen;
    """)
    for part in ("3", "4", "6"):
        assert got[part] == [[int(part), True, 0], [int(part) + 1, False, 0]], "the reply stays until it is pressed on purpose, and then moves on at once"
    assert got["question"] == [5, False, 0] and got["answered"] == [5, False, 1] and got["back"][0] == 4
    assert got["downs"] == [True, True, False, False, False], "and the double-click selects no words"


def test_previous_part_shows_a_button_parts_opening_again(story):
    got = play(story, """
      const st = storyState("L"), out = {}; const back = () => { storyAct("prev"); return [st.at + 1, panel()]; };
      st.at = 2; storyAct("go"); out.reply = panel(); out.from_reply = back(); out.gates = kid(".story-gates").innerHTML;
      storyAct("go"); storyAct("go"); out.from_next = back(); out.before = back();
      st.at = 5; storyAct("go"); storyAct("go"); out.map = back();
      st.at = 4; storyPick(1); storyAct("go"); out.question = back();
      return out;
    """)
    gate, search = "pass-or-fail check", "Search for the exact words"
    assert gate not in got["reply"], "the reply does not say it again"
    for at, html in (got["from_reply"], got["from_next"]):
        assert at == 3 and gate in html and search in html
    assert "Gate 1" in got["gates"] and "No rule fits" not in got["gates"]
    assert got["before"][0] == 2, "and one more press goes to the part before"
    assert got["map"][0] == 6 and "it is what the problem costs" in got["map"][1] and "the data is ready" in got["map"][1]
    assert got["question"][0] == 5 and "Continue" in got["question"][1], "a question that was answered stays answered"


def test_a_swipe_on_the_story_never_leaves_learn_before_the_last_part(story):
    """The page's own touch handlers, with a swipe that starts on the story and one that starts below it."""
    page = page_source()
    handlers = page[page.index("// swipe between steps on touch screens"):page.index("// swipe between steps on touch screens") + 1600].split("\n\n")[0]
    assert handlers.count("addEventListener(") == 2
    got = play(story, """
      const on = {}, coarse = { matches: true }, window = { getSelection: () => null }, $ = id => ({ hidden: id !== "lesson" });
      { const document = { addEventListener: (type, f) => { on[type] = f; } };
        """ + handlers + """ }
      const st = storyState("L"), where = () => [st.at + 1, storyPart("L").solved, steps.splice(0)];
      const swipe = (dx, inside, dy = 0) => { on.touchstart({ touches: [{ clientX: 200, clientY: 300 }], target: { closest: s => inside && s === ".story" ? {} : null } });
        on.touchend({ changedTouches: [{ clientX: 200 + dx, clientY: 300 + dy }] }); return where(); };
      const out = {}; storyAim(box, "L");
      out.first = [swipe(-120, true), swipe(120, true)];
      st.at = 1; out.second = [swipe(-120, true), swipe(120, true)];
      st.at = 3; storyAct("go"); out.reply = [where(), swipe(-120, true), swipe(120, true), swipe(120, true)];
      st.at = 2; out.below = swipe(-120, false); out.scroll = swipe(120, true, 200);
      st.at = 7; out.last = [swipe(-120, true), swipe(120, true)];
      cur.step = 1; out.check = [swipe(120, false), swipe(-120, false)];
      return out;
    """)
    assert got["first"] == [[1, False, []]] * 2, "left does nothing, and there is no part before the first"
    assert got["second"] == [[2, False, []], [1, False, []]], "left stays, right is the part before"
    assert got["reply"] == [[4, True, []], [4, True, []], [4, False, []], [3, False, []]], "one passage at a time, as Previous part does"
    assert got["below"] == [3, False, [1]] and got["scroll"] == [3, False, []], "anywhere else a swipe changes the step as it always did"
    assert got["last"] == [[8, False, [1]], [7, False, []]], "on the last part left opens Check"
    assert got["check"] == [[7, False, [0]], [7, False, [2]]], "the other steps are unchanged"


def test_the_lessons_trust_mark_is_in_the_story(data):
    """withTrust looks for the exact phrase, so a story that words it differently loses the mark."""
    for id, entry in data["lessons"].items():
        if entry.get("story") and entry.get("trust"):
            texts = [t for b in entry["story"] for t in [s[1] for s in b["says"]] + [b["reply"] or ""] + [c["reply"] for c in b["choices"] or []]]
            assert sum(t.count(entry["trust"][1]) for t in texts) == 1, id


def test_reading_it_as_text_and_coming_back(story):
    got = play(story, """
      storyState("L").at = 3; const before = [storyShown("L"), storyRunning("L"), storyShown("plain"), storyBackHtml({})];
      storyAct("text"); const text = [storyShown("L"), storyRunning("L"), storyBackHtml(LESSONS.L).includes('data-story="story"')];
      storyAct("story"); const landed = [...focused]; storyAct("prev");
      return { before, text, at: storyState("L").at, steps, landed };
    """)
    assert got["before"] == [True, True, False, ""] and got["text"] == [False, False, True], "as text, the bottom bar is the primary again"
    assert got["at"] == 2 and got["steps"] == [0, 0], "it comes back to the same part"
    assert got["landed"] == [".intro", ".story-say"], "the keyboard and a screen reader land on the words that took their place"


def test_no_words_can_become_markup():
    bad = '<img src=x onerror=1>"'
    evil = [beat("office", "papers", ("yuki", bad, bad), tags=[papertag("papers", bad, above=bad, below=bad)], choices=[choice(bad, bad), choice("b" + bad, bad, right=True)], gate=bad),
            beat("office", "window", ("teacher", bad), glass=glass(bad, bad, [(bad, bad)] * 4), button=bad, reply=bad, after=[papertag("top-left", bad)]),
            beat("office", "papers", SAY, button="Go", reply=bad, sheet=sheet((bad, bad), (bad, bad)), after=[papertag("papers", bad)]),
            beat("office", "warm", ("teacher", bad))]
    html = play(evil, """
      const out = []; const keep = () => out.push(storyPanel("L"), kid(".story-tags").innerHTML, kid(".story-glass").innerHTML, kid(".story-gates").innerHTML);
      storyAim(box, "L"); keep(); storyPick(0); keep(); storyPick(1); keep(); storyAct("go"); keep(); storyAct("go"); keep(); storyAct("go"); storyAct("go"); keep(); return out.join("\\n");
    """)
    assert "&lt;img src=x" in html and "<img" not in html and html.count('class="story-sheet') == 1
    assert not re.search(r"<[a-z][^>]*onerror", html), "never inside a tag either"


# ---------- in the page ----------
def test_the_story_is_wired_into_the_learn_step_and_the_bottom_bar():
    page = page_source()
    learn = page.split("function learnPane()")[1].split("\n}")[0]
    assert "if (storyShown(cur.id)) return storyLearnPane(L);" in learn and "${storyBackHtml(L)}${withTrust(cur.id, first" in learn
    foot = page.split("function renderFoot()")[1].split("\n}")[0]
    assert 'else if (i === 0) { quiet = storyRunning(cur.id); label = quiet ? "Skip to Check" : "Next: Check"; }' in foot
    pane = JS.split("function storyLearnPane(")[1].split("\n}")[0]
    for part in ("walkHtml(L.walk)", "L.stack", "againHtml(id)", "checkedNote(L)", "askPanel()", 'id="storyExample"'):
        assert part in pane, f"{part}: everything that follows Learn still follows the story"
    assert "withTrust(id, text" in JS, "trust marks and sticker callbacks work in a passage"
    assert "saveProgress" not in JS and "store.set" not in JS and "lp(" not in JS, "where you are in the story is for this visit only"


def test_the_pictures_are_whole_frames_included_once():
    template = (PAGE_PARTS.parent / "page.html").read_text(encoding="utf-8")
    drawn = play([beat("office", "wide", ("yuki", "Hello."), button="Go"), beat("suitcases", "both", SAY)], """
      storyAim(box, "L"); return [storyStage() + storyPanel("L"), [...stage().classes]];
    """)
    classes = set(" ".join(re.findall(r'class="([^"]*)"', drawn[0])).split()) | set(drawn[1])
    for name, selector in PICTURES.items():
        assert re.findall(rf"^(.*) \{{ background-image:\n/\*INCLUDE page/{name}\.webp\*/\n  ; \}}", template, re.M) == [selector], f"{name} is on the element it belongs to"
        assert set(re.findall(r"\.([\w-]+)", selector)) <= classes, f"{name}: the page draws that element"
        image = (PAGE_PARTS / f"{name}.webp").read_bytes()
        assert image.startswith(b"RIFF") and image[8:12] == b"WEBP" and template.count(f"/*INCLUDE page/{name}.webp*/") == 1, name
    for rule in re.findall(r"^(\.story[^{]*suitcases[^{]*|\.story-stage\.cases-soon[^{]*)\{ background-image:", template, re.M):
        assert ".cases-soon" in rule, "the suitcases are fetched and decoded only when their part is near"
    assert "<img" not in JS, "backgrounds: the words never wait for a picture"


def test_the_loops_move_only_transform_and_opacity_and_every_value_is_a_token():
    frames = dict(re.findall(r"@keyframes ([\w-]+) \{((?:[^{}]*\{[^{}]*\})*)\s*\}", CSS))
    assert len(frames) >= 5
    for name, body in frames.items():
        assert set(re.findall(r"([a-z-]+)\s*:", body)) <= {"transform", "opacity"}, name
    loops = [r for r in re.findall(r"animation:[^;}]*", CSS) if "infinite" in r]
    assert len(loops) == 4 and all("var(--since, 0ms)" in r and "var(--dur-" in r for r in loops)
    for line in CSS.splitlines():
        if "infinite" in line:
            assert line.startswith('.story-stage[data-scene="office"]'), "a loop runs only in the scene on show"
    assert "content-visibility: auto" in CSS, "and stops while the stage is scrolled off the screen"
    assert not re.search(r"(?<![\w&])#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(", CSS), "every colour is a token"
    assert "prefers-reduced-motion" not in CSS, "motion plays for everyone"
    tokens = (PAGE_PARTS.parent / "tokens.css").read_text(encoding="utf-8")
    own = {"--x", "--y", "--z", "--k", "--s", "--d", "--px", "--py", "--half", "--since", "--paper", "--turn", "--over", "--pile"}
    for name in set(re.findall(r"var\((--[\w-]+)", CSS)) - own:
        assert f" {name}:" in tokens, name


# ---------- it can be read, and it fits ----------
def token(name: str) -> tuple[float, ...]:
    tokens = (PAGE_PARTS.parent / "tokens.css").read_text(encoding="utf-8")
    found = set(re.findall(rf"{name}: #([0-9a-f]{{6}});", tokens))
    assert len(found) == 1, f"{name}: the picture is the same night in both looks"
    value = found.pop()
    return tuple(int(value[i:i + 2], 16) for i in (0, 2, 4))


def light(colour: tuple[float, ...]) -> float:
    parts = [v / 255 / 12.92 if v / 255 <= .04045 else ((v / 255 + .055) / 1.055) ** 2.4 for v in colour]
    return .2126 * parts[0] + .7152 * parts[1] + .0722 * parts[2]


def test_words_on_the_frosted_glass_can_be_read_over_anything():
    """The worst case: pure white behind the glass, under its palest sheen. The painting is always darker."""
    rule = re.search(r"\.story-glass \{([^}]*)\}", CSS)[1]
    layers = [(token(name), int(share) / 100) for name, share in re.findall(r"var\((--[\w-]+)\) (\d+)%, transparent\)", rule.split("transition")[0].split("box-shadow")[0])]
    sheen, _, base = layers
    behind = (255.0, 255.0, 255.0)
    for colour, share in (base, sheen):
        behind = tuple(c * share + b * (1 - share) for c, b in zip(colour, behind))
    small = re.search(r"\.story-corners small \{[^}]*color: var\((--[\w-]+)\)", CSS)[1]
    for words in (small, "--sky-title"):
        assert (light(token(words)) + .05) / (light(behind) + .05) >= 4.5, words
    assert "blur(" in CSS and base[1] <= .75, "it still reads as frosted glass, not as a dark panel"
    assert ".has {" not in CSS.split("@media")[0], "no glow behind a corner's words: the paper tag is the lamplight"


def rule(selector: str, css: str) -> str:
    return " ".join(re.findall(rf"(?:^|\}}|\n)\s*{re.escape(selector)} \{{([^}}]*)\}}", css))


def px(prop: str, body: str) -> list[float]:
    return [float(v.removesuffix("px")) for v in re.search(rf"(?:^|[ ;]){prop}: ([^;]+);", body)[1].split()]


def test_the_first_part_ends_above_the_bottom_bar():
    """Measured in Chrome: the stage starts at 280px on a 375x812 phone and at 295px at 1366x860, and the bottom bar
    takes 65px. The passage is four lines on the phone and two on the desktop, under a 26px line with the name."""
    phone, desk = CSS.split("@media")[0], CSS.split("@media (min-width: 700px) {")[1].split("@media")[0]
    w, h = map(float, re.search(r"aspect-ratio: ([\d.]+) / ([\d.]+)", rule(".story-stage", phone)).groups())
    panel, gap = rule(".story-panel", phone), px("gap", rule(".story", phone))[0]
    between, line, button, row = px("gap", panel)[0], 17 * 1.5, 48, 44
    end = 280 + 343 * h / w + gap + px("padding", panel)[0] + 26 + 4 * line + between + button + between + px("margin", rule(".story-row", phone))[0] + row
    assert end <= 812 - 65, f"the phone's last row ends at {end:.0f}px"

    assert "grid-template-columns: auto minmax(0, 1fr)" in rule(".story-panel:has(.story-go)", desk), "the row sits beside the button"
    w, h = map(float, re.search(r"aspect-ratio: ([\d.]+) / ([\d.]+)", rule(".story-stage", desk)).groups())
    panel = rule(".story-panel", desk)
    end = 295 + 727 * h / w + gap + px("padding", panel)[0] + 26 + 2 * line + px("gap", panel)[0] + button
    assert end <= 860 - 65, f"the desktop's last row ends at {end:.0f}px"


def test_the_camera_fits_each_stages_shape():
    """--half is half the stage's height as a share of the painting's, which is 3 by 2."""
    pairs = re.findall(r"--half: ([\d.]+);[^}]*?aspect-ratio: ([\d.]+) / ([\d.]+)", CSS)
    assert len(pairs) == 3
    for half, w, h in pairs:
        assert float(half) == pytest.approx(float(h) / float(w) * .75)


FACE_LEFT = .517  # the left edge of Yuki's hair and jaw, as a share of the painting's width (measured in Chrome)


def test_the_messages_tag_is_clear_of_yukis_face_on_a_phone():
    phone = CSS.split("@media")[0]
    x, z = map(float, re.search(r'data-camera="papers"\] \{ --x: ([\d.]+); --y: [\d.]+; --z: ([\d.]+)', phone).groups())
    scale = 1 + (z - 1) * 1.03  # Yuki's layer is a little nearer
    face = 343 * (.5 + (FACE_LEFT - max(x, .5 / scale)) * scale)
    left = float(re.search(r'data-spot="papers"\] \{ left: ([\d.]+)%', phone)[1]) / 100 * 343
    assert float(re.search(r"\.story-sheet \{[^}]*left: ([\d.]+)%", phone)[1]) / 100 * 343 + 172 <= face - 8, "nor does the message that turns over reach her"
    assert left + 184 <= face - 8, "the tag is 184px wide there (measured), and her jaw needs room"


def test_a_double_click_on_the_button_that_opens_the_lesson_does_not_press_the_storys_own(story):
    """Home's button and "Help Yuki" can lie in the same place, so the second press would skip part 1's words."""
    got = play(story, """
      const st = storyState("L"); clock.now = 9000; storyDrawnAt = clock.now;
      press({ story: "go" }, clock.now + 150); const soon = st.at; press({ story: "go" }, clock.now + 450); return [soon, st.at];
    """)
    assert got == [0, 1]
    body = JS[JS.index("function storyLearnPane("):JS.index("const storyBackHtml")]
    assert "storyDrawnAt = performance.now();" in body, "opening the lesson counts as new words"


def test_home_asks_for_the_first_scene_once_and_only_where_pictures_are_files(story):
    """So the flight clears onto a finished painting. The suitcases wait for their own part, and the single-file page asks for nothing."""
    got = play(story, """
      const asked = [], bodies = []; let images = "url(\\"https://x/art/a.webp\\")", drawn = "";
      globalThis.Image = class { set src(u) { asked.push(u); } };
      globalThis.getComputedStyle = () => ({ backgroundImage: images });
      document.createElement = () => ({ set innerHTML(v) { drawn = v; }, querySelectorAll: s => { bodies.push(s); return [1, 2]; }, remove() { bodies.push("gone"); } });
      document.body = { append(n) { bodies.push(n.hidden); } };
      storyWarm(null); storyWarm("plain"); const none = asked.length;
      storyWarm("L"); storyWarm("L"); const files = [...asked];
      storyWarmed = null; asked.length = 0; images = "url(\\"data:image/webp;base64,AA\\")"; storyWarm("L");
      return { none, files, data: asked, bodies, drawn };
    """)
    assert got["none"] == 0 and got["files"] == ["https://x/art/a.webp"] * 2 and got["data"] == []
    assert got["bodies"][:3] == [True, ".story-office i, .story-face", "gone"] and "cases-soon" not in got["drawn"]
    assert re.search(r"^ *setTimeout\(\(\) => storyWarm\(tid\), STORY_WARM\);$", page_source(), re.M), "a line that runs, not one in a comment"
