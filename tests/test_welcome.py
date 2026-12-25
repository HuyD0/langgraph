"""The welcome at the top of Home (page/welcome.js, page/welcome.css, renderHome in page.html): what it
says in each moment, that it has exactly one primary button, that a first visit starts on the AI path and
can change it, that every way off Home is still there, and that its pictures and loops follow the house
rules. The page's own functions are lifted from the source and run by node against stand-in elements."""

from __future__ import annotations

import base64
import json
import re
import shutil
import subprocess

import pytest

from drill.content.build import PAGE_PARTS, build_page, page_source

PICTURES = ("welcome-city", "welcome-hero", "welcome-blink", "welcome-quick", "welcome-job", "welcome-projects")

# Stand-in elements: enough of the DOM for uiNode and the welcome's builders. Text goes in as text;
# markup set through innerHTML is kept as written, so a test can tell the two apart.
HARNESS = r"""
function el(tag) {
  const node = { tag, className: "", children: [], dataset: {}, attrs: {}, html: "", type: "",
    style: { props: {}, setProperty(k, v) { this.props[k] = v; }, getPropertyValue(k) { return this.props[k] || ""; } },
    append(...kids) { for (const k of kids) this.children.push(k && k.fragment ? k.fragment : k); },
    setAttribute(k, v) { this.attrs[k] = String(v); }, hasAttribute(k) { return k in this.attrs; },
    set innerHTML(v) { this.html = v; }, get innerHTML() { return this.html; },
    get content() { return { fragment: { tag: "#markup", html: this.html, children: [], className: "", dataset: {}, attrs: {} } }; } };
  return node;
}
const document = { createElement: el, createElementNS: (_, tag) => el(tag) };
const all = (node, out = []) => { if (node && typeof node === "object") { out.push(node); (node.children || []).forEach(c => all(c, out)); } return out; };
const text = node => typeof node === "string" ? node : (node.children || []).map(text).join("");
const performance = { now: () => 1234 };
const PATH_NAMES = { ai: "AI engineering", platform: "AI/ML platform", both: "Mix both" };
const ic = name => `<svg data-ic="${name}"></svg>`;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
"""


def lifted(page: str, *names: str) -> str:
    code = []
    for name in names:
        if f"function {name}(" in page:
            i = page.index(f"function {name}(")
            code.append(page[i:page.index("\n}\n", i) + 2])
        else:
            i = page.index(f"const {name} = ")
            code.append(page[i:page.index(";\n", i) + 1])
    return "\n".join(code)


def run(js: str, *names: str, before: str = "") -> object:
    node = shutil.which("node")
    if not node:
        pytest.skip("node is not installed")
    script = HARNESS + before + lifted(page_source(), *names) + "\n(async () => { const out = await (async () => { " + js + " })(); console.log(JSON.stringify(out)); })();"
    out = subprocess.run([node, "-e", script], capture_output=True, text=True, encoding="utf-8")
    assert out.returncode == 0, out.stderr[-1500:]
    return json.loads(out.stdout)


BASE = '{ fresh: false, go: false, dawn: false, plat: false, step: 0, weekday: "Tuesday", focus: "ai", canChange: true, stepName: "Learn", lesson: "Is this a good AI use case?", module: "Use case and fit · Lesson 1 of 7" }'


def test_the_welcome_says_the_right_thing_in_each_moment():
    got = run(f"""
      const base = {BASE};
      return {{ returning: welcomeWords({{ ...base, go: true, step: 3, stepName: "Explain" }}),
        first: welcomeWords({{ ...base, fresh: true, preview: true, focus: undefined }}),
        firstPlatform: welcomeWords({{ ...base, fresh: true, plat: true, focus: "platform" }}),
        bothPlatform: welcomeWords({{ ...base, fresh: true, plat: true, focus: "both" }}),
        both: welcomeWords({{ ...base, fresh: true, focus: "both" }}),
        mixing: welcomeWords({{ ...base, plat: true, focus: "both" }}),
        done: welcomeWords({{ ...base, dawn: true, lesson: "Write the use case down", module: "Use case and fit · Lesson 2 of 7" }}),
        newDay: welcomeWords(base),
        platform: welcomeWords({{ ...base, plat: true, go: true, step: 1, stepName: "Check", focus: "platform" }}),
        complete: welcomeWords({{ ...base, lesson: "", module: "" }}),
        onePath: welcomeWords({{ ...base, canChange: false }}) }};
    """, "ASSIGNMENT", "welcomeWords")
    r = got["returning"]
    assert (r["eyebrow"], r["greeting"], r["label"], r["change"]) == ("AI · Step 4 of 4", "Welcome back.", "Continue at Explain", "Switch path")
    assert r["lesson"] == "Is this a good AI use case?" and r["meta"] == "Use case and fit · Lesson 1 of 7" and "warm" not in r
    f = got["first"]
    assert (f["eyebrow"], f["greeting"], f["label"], f["change"]) == ("Learning: AI", "Welcome to Daily Drill.", "Start your first assignment", "Choose path")
    for welcome in (f, got["firstPlatform"], got["both"], got["bothPlatform"]):
        assert "20 minutes" in welcome["meta"] and "coding experience" in welcome["meta"]
        assert "Lesson 1 of" not in welcome["meta"]
        assert welcome["label"] == "Start your first assignment"
    for ai in (f, got["both"]):
        assert "AI engineer" in ai["warm"] and "Yuki" in ai["warm"] and "one hour" not in ai["warm"]
    for platform in (got["firstPlatform"], got["bothPlatform"]):
        assert "AI/ML platform engineer" in platform["warm"] and "file" in platform["warm"]
        assert "Yuki" not in platform["warm"] and "dropped" not in platform["warm"].lower()
    assert f["changeSay"] == "Choose path. Now: AI engineering"
    assert got["firstPlatform"]["changeSay"] == "Switch path. Now: AI/ML platform"
    assert got["both"]["eyebrow"] == "Mix both · AI" and got["mixing"]["eyebrow"] == "Mix both · AI/ML platform"
    d = got["done"]
    assert (d["eyebrow"], d["greeting"], d["label"]) == ("AI · All 4 steps done", "Done for today.", "Keep going")
    assert d["lesson"] == "Next: Write the use case down" and d["warm"] == "You finished today’s lesson. You can stop here, or start the next one now."
    n = got["newDay"]
    assert (n["eyebrow"], n["greeting"], n["label"]) == ("AI · About 20 minutes", "Tuesday’s lesson.", "Start today’s lesson")
    assert got["platform"]["eyebrow"] == "AI/ML platform · Step 2 of 4" and got["platform"]["label"] == "Continue at Check"
    assert got["complete"]["greeting"] == "Path complete." and "label" not in got["complete"], "with no lesson left there is no button to press"
    assert got["onePath"]["change"] == "", "a course with one path offers no path to change to"
    for state in got.values():  # plain words in full sentences: every warm line ends a sentence
        assert state.get("warm", ".").endswith(".")


def test_home_guide_can_be_reopened_without_losing_the_lesson():
    assert "welcomeGuide(fresh, !!tid, fresh ? cards : null)" in page_source()
    got = run("""
      const read = (fresh, lesson) => {
        const guide = welcomeGuide(fresh, lesson, fresh ? uiNode("button", "wl-card", "Quick practice") : null);
        const browse = all(guide).find(e => "browseLessons" in e.dataset);
        return [!!guide.open, text(guide), browse?.type, all(guide).find(e => e.tag === "a")?.attrs.href];
      };
      const fresh = read(true, true), returning = read(false, true);
      deckOn = false;
      return { fresh, returning, finished: read(false, false) };
    """, "uiNode", "guideMapIcon", "welcomeGuide", before="let deckOn=true; const deckLink=href=>href;")
    assert not got["fresh"][0] and "More ways to practise" in got["fresh"][1]
    assert "Quick practice" in got["fresh"][1] and "Quick practice" not in got["returning"][1]
    assert not got["returning"][0] and "Continue with the lesson" in got["returning"][1]
    assert not got["finished"][0] and "Every lesson is done" in got["finished"][1]
    assert all(row[2] == "button" for row in got.values())
    assert got["fresh"][3] == got["returning"][3] == "deck.html?from=drill"
    assert got["finished"][3] is None


def test_each_ordinary_state_has_exactly_one_primary_button_and_the_words_go_in_as_text():
    got = run(f"""
      const base = {BASE}, out = {{}};
      const states = {{ returning: {{ ...base, go: true, step: 3, stepName: "Explain" }}, first: {{ ...base, fresh: true, preview: true, focus: undefined }}, done: {{ ...base, dawn: true }},
        complete: {{ ...base, lesson: "", module: "" }}, nasty: {{ ...base, lesson: '<img src=x onerror=alert(1)>', module: '"><script>' }} }};
      for (const [name, t] of Object.entries(states)) {{
        const say = welcomeWords(t);
        if (say.label) {{ const start = uiNode("button", "btn primary wl-go", say.label, uiIcon("arrowr")); start.dataset.open = "lesson_id"; say.start = start; }}
        const hello = helloNode("hello returning"); hello.append(welcomeSay(say));
        const daily = uiNode("div", "daily", hello, welcomeCards(), welcomeCities(true));
        const nodes = all(daily), primary = nodes.filter(n => / primary /.test(" " + n.className + " "));
        const say_ = nodes.find(n => n.className === "wl-say");
        out[name] = {{ primary: primary.length, label: primary.map(text), open: primary.map(n => n.dataset.open), inSay: say_.children.includes(primary[0]),
          words: say_.children.map(c => [c.tag, c.className, text(c)]), markup: all(say_).filter(n => n.tag === "#markup" || n.html).length,
          scene: nodes.find(n => n.className === "wl-scene").attrs, hero: hello.className, since: hello.style.props["--since"], lean: [hello.style.props["--mx"], hello.style.props["--my"]] }};
      }}
      return out;
    """, "uiNode", "uiIcon", "ASSIGNMENT", "welcomeWords", "welcomeSay", "welcomeScene", "welcomeLean", "helloNode", "welcomeCards", "welcomeCities", "badge", "badgeSvg",
        before="""
      const WL_SCENE = "<i></i>"; let wlAt = [0.25, -0.5];
      const jobResumes = () => false, projectResumes = () => null, phState = i => i === 0 ? "now" : "", phShape = () => "<circle/>", shIcon = () => "", PH_ICON = [];
      const PHASES = [{ name: "Frame" }, { name: "Design" }], PLACES = { 0: "Sapporo", 1: "Tokyo" };
    """)
    for name in ("returning", "first", "done"):
        state = got[name]
        assert state["primary"] == 1 and state["inSay"], f"{name}: exactly one primary button, inside the scene's words"
        assert state["open"] == ["lesson_id"]
    assert got["returning"]["label"] == ["Continue at Explain"] and got["first"]["label"] == ["Start your first assignment"] and got["done"]["label"] == ["Keep going"]
    assert got["complete"]["primary"] == 0
    assert [tag for tag, _, _ in got["returning"]["words"]] == ["p", "h1", "h2", "p", "button"], "eyebrow, greeting, lesson title, its line, the button"
    assert [tag for tag, _, _ in got["first"]["words"]] == ["p", "h1", "p", "h2", "p", "button"]
    nasty = got["nasty"]
    assert nasty["markup"] == 0, "nothing in the words is set as markup"
    assert ["h2", "wl-lesson", "<img src=x onerror=alert(1)>"] in nasty["words"], "a title with markup in it is shown as written, as text"
    assert got["first"]["scene"] == {"aria-hidden": "true"}, "the scene is decoration"
    assert got["first"]["hero"] == "hello returning wl-hero" and got["first"]["since"] == "-1234ms" and got["first"]["lean"] == ["0.250", "-0.500"]


def test_the_cards_and_cities_keep_every_shortcut_home_had():
    got = run("""
      const show = nav => nav.children.map(b => ({ tag: b.tag, type: b.type, cls: b.className, data: b.dataset, text: text(b), current: b.attrs["aria-current"] || null,
        markup: all(b).filter(n => n.tag === "#markup").map(n => n.html) }));
      const plain = show(welcomeCards());
      resumesJob = true; lastProject = { id: "model", goal: "Train a <b>classifier</b>" };
      return { plain, resuming: show(welcomeCards()), cities: show(welcomeCities(true)), unmarked: show(welcomeCities(false)) };
    """, "uiNode", "uiIcon", "welcomeCards", "welcomeCities", "badge", "badgeSvg", before="""
      let resumesJob = false, lastProject = null;
      const jobResumes = () => resumesJob, projectResumes = () => lastProject, phState = i => i === 1 ? "now" : "", shIcon = () => "", PH_ICON = [];
      const phShape = (i, r) => `<circle class="sh" r="${r}"/>`;
      const PHASES = ["Frame", "Design", "Build", "Evaluate", "Ship", "Monitor"].map(name => ({ name })), PLACES = { 0: "Sapporo", 1: "Tokyo", 2: "Nara", 3: "Osaka", 4: "Kobe", 5: "Kyoto", t: "Akihabara" };
    """)
    plain, resuming = got["plain"], got["resuming"]
    assert [c["data"] for c in plain] == [{"quickOpen": ""}, {"pickJob": ""}, {"projects": ""}], "the same three routes the pills used"
    assert [c["text"] for c in plain] == ["Quick practiceAnswer a few questions in two minutes.", "On the jobPractise a task from a real working day.", "Explore projectsBuild one thing, step by step."]
    assert all(c["tag"] == "button" and c["type"] == "button" and "primary" not in c["cls"] and "wl-glass" in c["cls"] for c in plain)
    assert [c["data"] for c in resuming] == [{"quickOpen": ""}, {"resumeJob": ""}, {"projects": "model"}]
    assert resuming[2]["text"] == "Resume projectTrain a <b>classifier</b>" and resuming[2]["markup"] == [], "a project's goal is shown as text"
    cities = got["cities"]
    assert [c["data"] for c in cities] == [{"phaseGo": str(i)} for i in range(6)] or [c["data"] for c in cities] == [{"phaseGo": i} for i in range(6)]
    assert [c["text"] for c in cities] == ["FrameSapporo", "DesignTokyo", "BuildNara", "EvaluateOsaka", "ShipKobe", "MonitorKyoto"], "the page's own phase and place names"
    assert [c["current"] for c in cities] == [None, "true", None, None, None, None] and "now" in cities[1]["cls"].split()
    assert all(len(c["markup"]) == 1 and c["markup"][0].startswith("<svg") for c in cities), "only the phase shape is markup"
    assert all(c["current"] is None for c in got["unmarked"]), "on the Platform track no city of the AI path is marked"


def test_a_first_visit_starts_on_the_ai_path_and_can_change_it():
    page = page_source()
    home = page[page.index("function renderHome("):page.index("// ---------- build it for real")]
    assert "if (quickMode) {\n    renderQuick();" in home, "a first visit sees the welcome; Quick practice opens when it is asked for"
    assert 'if (preview) start.dataset.firstPath = "";' in home
    events = page[page.index("// ---------- events ----------"):]
    first = 'if (t.closest("[data-first-path]")) firstPath();'
    assert first in events and events.index(first) < events.index('const open = t.closest("[data-open]")'), "the path is settled before the lesson opens and saves"
    got = run("""
      const shown = [];
      for (const focus of [undefined, "platform", "__proto__"]) { progress.focus = focus; changePath({ focus() {} }); shown.push(picker.html); }
      return shown;
    """, "pathChoices", "changePath", before="""
      const LESSONS = { a: { title: "An <AI> lesson" }, p: { title: "A platform lesson" } }, started = id => id === "p";
      const todayLesson = f => ({ ai: "a", platform: "p", both: null })[f];
      const progress = {}, quiet = {}, picker = { html: "", set innerHTML(v) { this.html = v; }, querySelector: sel => sel === ".quiet" ? quiet : { focus() {} }, showModal() {}, open: true };
      const $ = () => picker;
    """)
    new, chosen, odd = got
    for shown in got:
        assert "What should Home show next?" in shown
        assert "This only changes your next lesson. Every lesson stays open, and your progress is kept." in shown, "the picker says what a choice does"
        for name in ("AI engineering", "AI/ML platform", "Mix both"):
            assert f"<b>{name}</b>" in shown
        # each card names the lesson it leads to: a new one, one already started, and none left
        assert "Next: An &lt;AI&gt; lesson" in shown and "Continue: A platform lesson" in shown and "Every lesson is done." in shown
    assert new.count("data-focus-pick=") == 3 and re.search(r'data-focus-pick="ai" data-arrival="0" aria-current="true"', new)
    assert re.search(r'data-focus-pick="platform" data-arrival="t" aria-current="true"', chosen)
    assert re.search(r'data-focus-pick="ai" data-arrival="0" aria-current="true"', odd), "a saved choice that is not one of the three counts as none"


def test_mix_both_stays_on_one_subject_for_a_few_lessons():
    """Up to five lessons on one path, then up to five on the other, turning sooner when a topic is finished."""
    got = run("""
      const walk = n => { const out = []; for (let k = 0; k < n; k++) { const id = todayLesson("both"); if (!id) break; out.push(id); finish(id); } return out.join(" "); };
      const fresh = walk(22);
      reset(); ["a1", "a2"].forEach(finish); progress.lessons.a1.first.again = true; progress.lastKind = "platform";   // an old Platform lesson done again
      const redone = todayLesson("both");
      reset(); ["a1", "a2", "a3", "a4", "a5", "a6"].forEach(finish);
      const chosenLate = [todayLesson("both"), todayLesson("ai"), todayLesson("platform")];
      reset(); finish("a1"); progress.lessons.p1 = { opened: true }; progress.current = "p1";
      const open = todayLesson("both");
      reset(); progress.lessons = { a1: { done: true }, a2: { done: true } }; progress.lastKind = "ai";   // finished before the times were saved
      const untimed = todayLesson("both");
      reset(); progress.lessons = { a1: { done: true, first: { date: "2026-12-20" } }, p1: { done: true, first: { date: "2026-12-21" } } };
      const dated = todayLesson("both");
      return { fresh, redone, chosenLate, open, untimed, dated };
    """, "MIX_RUN", "mixNext", "todayLesson", before="""
      const MOD = { A: { id: "A", lessons: ["a1","a2","a3","a4","a5","a6","a7"] }, B: { id: "B", lessons: ["b1","b2"] }, P: { id: "P", lessons: ["p1","p2","p3"] }, Q: { id: "Q", lessons: ["q1","q2","q3","q4","q5","q6"] } };
      const modOf = {}; Object.values(MOD).forEach(m => m.lessons.forEach(id => { modOf[id] = m; }));
      const AI = [...MOD.A.lessons, ...MOD.B.lessons], PL = [...MOD.P.lessons, ...MOD.Q.lessons], ALL_LESSONS = [...AI, ...PL];
      const trackOf = Object.fromEntries(PL.map(id => [id, {}])), TRACKS = [{}], progress = {};
      let clock; const reset = () => { clock = 0; Object.assign(progress, { lessons: {}, current: null, focus: "both", lastKind: null }); }; reset();
      const lp = id => progress.lessons[id] || {}, isDoneL = id => !!lp(id).done, started = id => !!lp(id).opened, knownLesson = id => id;
      const nextLesson = () => AI.find(id => !isDoneL(id)) || null, trackNext = () => PL.find(id => !isDoneL(id)) || null;
      const finish = id => { progress.lessons[id] = { done: true, first: { date: "2026-12-22", at: ++clock } }; progress.lastKind = trackOf[id] ? "platform" : "ai"; };
    """)
    # five of topic A; topic P (three) ends early; the rest of A; five of Q; topic B; the last of Q
    assert got["fresh"] == "a1 a2 a3 a4 a5 p1 p2 p3 a6 a7 q1 q2 q3 q4 q5 b1 b2 q6"
    assert got["redone"] == "a3", "doing an old lesson again does not change the turn"
    assert got["chosenLate"] == ["p1", "a7", "p1"], "someone who has done plenty of AI starts on the platform; each choice can be asked about"
    assert got["open"] == "p1", "a lesson already started is finished first"
    assert got["untimed"] == "p1", "progress from before the times were saved keeps its old turn"
    assert got["dated"] == "p2", "a finish with only a date still counts"


def test_every_way_off_home_is_still_there():
    page = page_source()
    home = page[page.index("function renderHome("):page.index("// ---------- build it for real")]
    welcome = (PAGE_PARTS / "welcome.js").read_text(encoding="utf-8")
    events = page[page.index("// ---------- events ----------"):page.index("// ---------- boot ----------")]
    # drawn on Home, and handled by the page's one click handler
    for drawn, handled in (("change.dataset.changePath", "[data-change-path]"), ("quick.dataset.quickOpen", "[data-quick-open]"), ('"resumeJob" : "pickJob"', "[data-pick-job]"),
                           ('"resumeJob" : "pickJob"', "[data-resume-job]"), ("project.dataset.projects", "[data-projects]"), ("stop.dataset.phaseGo", "[data-phase-go]"),
                           ("review.dataset.reviewStart", "[data-review-start]"), ("browse.dataset.browseLessons", "[data-browse-lessons]"), ("start.dataset.open = tid;", "[data-open]")):
        assert drawn in home + welcome, drawn
        assert handled in events, handled
    for part in ("deckStartHtml()", "aiOffNote()", "studyRowHtml()", "boardCardHtml()", "TEAM_LINE", '"Progress stays on this device."', "data-map=\"platform\"", "railHtml("):
        assert part in home, part
    for control in ('id="homeBtn"', 'id="week"', 'id="mapJump"', 'id="deckNav"', 'id="searchBtn"', 'id="nbBtn"', '<dialog id="pathPicker"'):
        assert control in page, control
    assert home.count('"btn primary') == 1 and '"btn primary' not in welcome, "Home makes one primary button"
    assert "focuspick" not in home and "lessonSteps(" in welcome


def test_the_deck_card_is_one_link_to_the_deck_with_no_play_control():
    """The Home card is one link to the regular deck, named Start shift. It carries no film or play control.
    The page-wide check that the course never links to the films is in test_story.py."""
    page = page_source()
    start = page[page.index("const deckStartHtml = "):]
    start = start[:start.index('` : "";')]
    assert start.count("<a ") == 1 and start.count("</a>") == 1, "one link for the whole card"
    assert 'aria-label="Start shift, Platform deck, 4-minute simulation"' in start, "the link's name"
    assert 'deckLink("deck.html?from=drill")' in start, "the regular deck link, not the map or the tour"
    assert "film" not in start.lower() and 'ic("play")' not in start, "the card has no film or play control"
    pointer = page[page.index("const deckPointerHtml = "):]
    pointer = pointer[:pointer.index('` : "";')]
    assert 'ic("play")' not in pointer, "the lesson pointer has no play control either"


def test_the_welcomes_pictures_are_files_in_the_page_parts_and_ride_in_the_single_page():
    source, html = page_source(), build_page()
    for name in PICTURES:
        image = (PAGE_PARTS / f"{name}.webp").read_bytes()
        assert image.startswith(b"RIFF") and image[8:12] == b"WEBP", name
        assert f"/*INCLUDE page/{name}.webp*/" in (PAGE_PARTS.parent / "page.html").read_text(encoding="utf-8"), name
        data = 'url("data:image/webp;base64,' + base64.b64encode(image).decode("ascii") + '")'
        assert source.count(data) == 1 and html.count(data) == 1, f"{name}: once in the single page, which is what claude.ai and the offline bundle carry"
    assert not (PAGE_PARTS / "skyline.webp").exists() and "skyline" not in source, "the old banner picture is gone, not shipped unused"
    style = source[source.index("<style>"):source.index("</style>")]
    assert all(style.count(f"wl-{cls}") for cls in ("hero::before", "cut", "blink", "card-pic.quick", "card-pic.job", "card-pic.projects"))
    assert "<img" not in (PAGE_PARTS / "welcome.js").read_text(encoding="utf-8"), "the pictures are backgrounds: the words and the button never wait for them"


def keyframes(css: str) -> dict[str, str]:
    return {name: body for name, body in re.findall(r"@keyframes ([\w-]+) \{((?:[^{}]*\{[^{}]*\})*)\s*\}", css)}


def test_the_welcomes_loops_move_only_transform_and_opacity_and_use_tokens():
    css = (PAGE_PARTS / "welcome.css").read_text(encoding="utf-8")
    frames = keyframes(css)
    assert len(frames) >= 15
    for name, body in frames.items():
        props = set(re.findall(r"([a-z-]+)\s*:", re.sub(r"[\d.%,\s]+\{|from\s*\{|to\s*\{", "{", body)))
        assert props <= {"transform", "opacity"}, (name, props)
    plain = re.sub(r'url\("data:[^"]*"\)', "url()", css)
    for rule in re.findall(r"(?:animation|transition)(?:-duration)?\s*:[^;}]*", plain):
        assert not re.search(r"(?<![\w-])\d*\.?\d+m?s\b", re.sub(r"var\(--sd, 0ms\)|var\(--since, 0ms\)", "", rule)), f"a duration written out instead of a token: {rule}"
    for name in set(re.findall(r"animation: (wl-[\w-]+)", css)):
        assert name in frames, name
    loops = [rule for rule in re.findall(r"animation:[^;}]*", css) if "infinite" in rule]
    assert loops and all("var(--since, 0ms)" in rule for rule in loops), "every loop keeps its place when Home is redrawn"
    assert "prefers-reduced-motion" not in css, "motion plays for everyone"
    assert not re.search(r"(?<![\w&])#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(", plain), "every colour is a token"
    tokens = (PAGE_PARTS.parent / "tokens.css").read_text(encoding="utf-8")
    for name in set(re.findall(r"var\((--[\w-]+)", css)) - {"--mx", "--my", "--amp", "--x", "--s", "--k", "--dl", "--dx", "--c", "--sd", "--since", "--rim"}:
        assert f"  {name}:" in tokens or f" {name}:" in tokens, name


def test_the_scenes_opening_never_hides_the_words_or_the_button():
    got = run("""
      const part = name => ({ name });
      const say = { children: ["eyebrow", "h1", "title", "meta", "button"].map(part) }, bars = [0, 1, 2, 3].map(k => part("bar" + k));
      const hero = { querySelector: sel => sel === ".wl-say" ? say : part(sel), parentElement: { querySelectorAll: () => bars } };
      welcomeOpen(hero, 0); const arrival = moves.splice(0);
      welcomeOpen(hero, 600); const partWay = moves.splice(0);
      welcomeOpen(hero, 5000);
      return { arrival, partWay, late: moves.length };
    """, "welcomeOpen", before="""
      const moves = [];
      const fxMove = (el, frames, dur, ease, delay) => moves.push([el.name, Object.keys(frames[0]).sort().join("+"), dur, delay]);
      const tokenMs = name => ({ "--dur-enter": 220, "--dur-step": 400 })[name] || 0;
    """)
    words = [m for m in got["arrival"] if m[0] in ("eyebrow", "h1", "title", "meta", "button")]
    assert [m[1] for m in words] == ["transform"] * 5, "the words and the button only move: they are never faded out"
    assert [m[3] for m in words] == [0, 40, 80, 120, 160]
    faded = {m[0] for m in got["arrival"] if "opacity" in m[1]}
    assert faded == {".wl-neons", ".wl-haze", ".wl-rain.back", ".wl-rain.front", ".wl-motes", ".wl-figure-in", "bar0", "bar1", "bar2", "bar3"}, "only scenery and the step bars fade in"
    assert {m[0] for m in got["partWay"]} == {".wl-neons", ".wl-haze", ".wl-rain.back", ".wl-rain.front", ".wl-motes", ".wl-figure-in"} and all(m[3] < 0 for m in got["partWay"]), \
        "a redraw part-way through carries on from where the opening was"
    assert got["late"] == 0, "a later redraw moves nothing"
    page = page_source()
    mount = page[page.index("function mountHome("):page.index("function helloNode(")]
    assert 'if (el.classList.contains("wl-hero") && since < WELCOME_OPEN) welcomeOpen(el, since);' in mount
    css = (PAGE_PARTS / "welcome.css").read_text(encoding="utf-8")
    assert ".wl-scene, .wl-layer { position: absolute; inset: 0; pointer-events: none; }" in css, "the scene never takes a tap meant for the button"
    assert ".wl-say { position: relative; z-index: 2;" in css, "the words sit above every layer of the scene"


def test_done_for_today_needs_a_lesson_finished_today():
    """A study day alone is not a finished lesson: a review, Quick practice or a pack exercise marks the day
    too. Home then shows the ordinary day, and never ticks the steps of a lesson that was not opened."""
    got = run("""
      const day = (tid, go, step, lessons) => { saved = lessons; return welcomeDay(tid, go, step, finishedToday()); };
      const words = d => welcomeWords({ fresh: false, go: false, dawn: d.dawn, plat: true, donePlat: d.donePlat, step: 0, weekday: "Tuesday", focus: "both",
        canChange: true, stepName: "Learn", lesson: "The next lesson", module: "Module · Lesson 2 of 7" });
      const practised = day("l2", false, 0, { l1: { done: true, first: { date: "2026-12-21" } } });  // yesterday's lesson; today only practice
      const finished = day("p1", false, 0, { l1: { done: true, first: { date: "2026-12-22" } } });   // on Both: an AI lesson done, a Platform one next
      const kept = day("l2", true, 2, { l1: { done: true, first: { date: "2026-12-22" } }, l2: {} }); // pressed Keep going and started the next
      const complete = day(null, false, 0, {});
      const at = (n) => ({ done: true, first: { date: "2026-12-22", at: n } });
      const both = day("p1", false, 0, { l1: at(1000), p1: at(2000), l2: at(3000) });                  // on Both: AI, Platform, then AI again
      const untimed = day("l2", false, 0, { l1: at(1000), p1: { done: true, first: { date: "2026-12-22" } } });
      return { both, bothSays: words(both).eyebrow, untimed: untimed.route, practised, practisedSays: words(practised), finished, finishedSays: words(finished), kept, complete };
    """, "finishedToday", "welcomeDay", "welcomeWords", before="""
      let saved = {};
      const ALL_LESSONS = ["l1", "l2", "p1"], trackOf = { p1: "platform" }, today = () => "2026-12-22";
      const lp = id => saved[id] || {}, isDoneL = id => !!lp(id).done;
    """)
    assert got["practised"] == {"dawn": False, "route": "l2", "at": 0}, "no lesson finished today: the ordinary day, steps of today's lesson not ticked"
    assert (got["practisedSays"]["greeting"], got["practisedSays"]["label"]) == ("Tuesday’s lesson.", "Start today’s lesson")
    assert "finished" not in json.dumps(got["practisedSays"])
    assert got["finished"] == {"dawn": True, "route": "l1", "at": 4, "donePlat": False}, "the steps stay lit for the lesson that was done"
    assert got["finishedSays"]["greeting"] == "Done for today." and got["finishedSays"]["eyebrow"] == "AI · All 4 steps done", \
        "the eyebrow names the path of the finished lesson, not of the next one"
    assert got["both"] == {"dawn": True, "route": "l2", "at": 4, "donePlat": False}, "the latest lesson to end, not the last in the course's order"
    assert got["bothSays"] == "AI · All 4 steps done"
    assert got["untimed"] == "l1", "a lesson finished before the time was saved counts as earliest"
    assert "f.at = Date.now()" in (PAGE_PARTS / "share.js").read_text(encoding="utf-8"), "finishing a lesson saves when it ended"
    assert got["kept"] == {"dawn": False, "route": "l2", "at": 2}
    assert got["complete"] == {"dawn": True, "route": None, "at": 4}
    page = page_source()
    home = page[page.index("function renderHome("):page.index("// ---------- build it for real")]
    assert "welcomeDay(tid, go, step, finishedToday())" in home and "if (route) daily.append(welcomeRoute(route, at));" in home
    assert "progress.days.includes(today())" not in home, "a study day alone never decides what Home says"


def test_narrow_windows_keep_the_words_whole():
    css = (PAGE_PARTS / "welcome.css").read_text(encoding="utf-8")
    assert "@media (max-width: 999px) { .wl-cards { grid-template-columns: minmax(0, 1fr); } }" in css, "under the wide page the cards stack, so their sentences are not cut"
    assert "@media (min-width: 701px) and (max-width: 999px) { .wl-figure { right: -16%; } .wl-say { max-width: 54%; } }" in css, "the hero does not stand on the words"
    for rule in (".wl-say .wl-lesson {", ".wl-say .wl-meta {"):
        body = css[css.index(rule):css.index("}", css.index(rule))]
        assert "overflow-wrap: anywhere" in body and "max-width: 100%" in body, f"{rule} one long unbroken word wraps instead of being cut off"
    assert not re.search(r"--sd: -?\d", css), "the cards' sheens are spaced by shares of --dur-sheen, not by bare times"


def test_choose_a_daily_path_in_quick_practice_opens_the_path_picker():
    quick = (PAGE_PARTS / "quick.js").read_text(encoding="utf-8")
    assert '${progress.focus || progress.current ? "Back to lessons" : "Choose path"}' in quick
    click = quick[quick.index("function quickClick("):]
    opens = 'const change = quick === "path" && !(progress.focus || progress.current) && $("home").querySelector("[data-change-path]");\n    if (change) changePath(change);'
    assert opens in click and click.index("goHome(") < click.index(opens), "the button that says Choose path goes Home and opens the picker there"


def test_first_story_praises_the_goal_only_after_a_correct_decision():
    got = run("""
        const beat = { says: [["teacher", "What should change?"]], choices: [
          { reply: "Try again." }, { right: true, reply: "This is the goal." }] };
        const reply = (solved, tried, first) => storySays(beat, { solved, tried }, first).says[0][1];
        return [reply(false, [], true), reply(false, [0], true), reply(true, [0], true), reply(true, [], false)];
    """, "STORY_FIRST_WIN", "storySays")
    assert got[:2] == ["What should change?", "Try again."]
    assert got[2] == "Good call. You set a clear goal. This is the goal."
    assert got[3] == "This is the goal."


def test_platform_feedback_distinguishes_a_correct_choice_from_a_revealed_answer():
    got = run("""
        const show = (id, at, solved, help) => {
          cur.id = id;
          state = { at, solved: [solved, solved], tried: [], help: [help, help] };
          return checkPane();
        };
        return [show("field_status", 0, false, 1), show("field_status", 0, true, 2),
                show("field_status", 0, true, 0), show("field_status", 0, true, 1),
                show("field_status", 1, true, 0), show("other", 0, true, 0)];
    """, "checkPane", before="""
        const cur = {}, q = ["Question", ["One", "Two"], 1, "Reason"];
        let state;
        const checkQs = () => [q, q], checkState = () => state, checkOrder = () => [0, 1],
          checkClue = () => "A clue", checkDone = () => false, lessonCoach = (_, text, extra) => text + (extra || ""),
          askPanel = () => "", md = text => text;
    """)
    assert "Give me a clue" not in got[0] and "Tell me the answer" in got[0]
    assert "The answer is B." in got[1]
    assert ["You found where the setting stopped." in pane for pane in got] == [False, False, True, True, False, False]


def test_only_a_new_learner_attempt_queues_the_map_intro_and_it_survives_a_redraw():
    page = page_source()
    assert 'if (fresh) start.dataset.assignment = "";' in page
    click = page[page.index('if (t.closest("[data-first-path]"))'):page.index('const bld = t.closest("[data-build]")')]
    got = run("""
        const t = { closest: sel => [".wl-go", "[data-assignment]", "[data-open]"].includes(sel) ? {dataset: {open: "field_status"}} : null };
        let opened;
        const streetOpen = () => false, knownLesson = id => id, openLesson = id => { opened = id; };
        const click = () => {
    """ + click + """
        };
        markMapIntro();
        const returning = welcomeMapNote();
        saved.set("drill-map-intro", "1");
        click();
        markMapIntro();
        const legacy = welcomeMapNote();
        saved.clear();
        click();
        const before = welcomeMapNote();
        markMapIntro();
        mapView = "platform";
        const browsing = welcomeMapNote();
        mapView = null;
        const note = welcomeMapNote(), again = welcomeMapNote();
        mapIntroOn = false;
        startMapIntro();
        markMapIntro();
        return [returning, before, browsing, text(note), text(again),
                all(note).filter(e => e.tag === "button").map(e => Object.keys(e.dataset)),
                welcomeMapNote(), legacy, opened];
    """, "uiNode", "startMapIntro", "markMapIntro", "welcomeMapNote", before="""
        let mapView = null, mapIntroOn = false;
        const saved = new Map(), store = { get: k => saved.get(k), set: (k, v) => saved.set(k, v), remove: k => saved.delete(k) };
    """)
    assert got[:3] == [None, None, None]
    assert got[3] == got[4] and "Open map" in got[3] and "Got it" in got[3]
    assert got[5] == [["browseLessons"], ["mapIntroOk"]]
    assert got[6:] == [None, None, "field_status"]
