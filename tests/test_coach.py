"""The coach outside a lesson (page/coach.js, page/coach.css, its markup in page.html): where his button
shows, what his drawer offers on each screen, when he may speak first and when he stays silent, mute, the
keyboard, and that using him is never a learning action. The whole part is run by node against stand-in
elements, with the page's own welcome and escaping functions lifted from the source beside it."""

from __future__ import annotations

import json
import re
import shutil
import subprocess

import pytest

from drill.content.build import PAGE_PARTS, page_source

COACH_JS = PAGE_PARTS / "coach.js"
COACH_CSS = PAGE_PARTS / "coach.css"

# Stand-in elements: enough of the DOM for the coach. Each remembers what was set on it, and focus is logged.
HARNESS = r"""
const focusLog = [], saves = [], feedback = [], timers = [], asked = [], clues = [];
class El {
  constructor(id) { this.id = id; this.hidden = true; this.attrs = {}; this.names = new Set(); this.dataset = {}; this.listeners = {}; this.kids = [];
    this.innerHTML = ""; this.textContent = ""; this.value = ""; this.disabled = false; this.offsetHeight = 0; this.offsetTop = 0; this.scrollTop = 0; this.scrollHeight = 0; this.clientHeight = 0;
    const self = this;
    this.style = { props: {}, minHeight: "", setProperty(k, v) { this.props[k] = v; } };
    this.classList = { add: c => self.names.add(c), remove: c => self.names.delete(c), toggle: (c, on) => on ? self.names.add(c) : self.names.delete(c), contains: c => self.names.has(c) }; }
  setAttribute(k, v) { this.attrs[k] = String(v); } getAttribute(k) { return this.attrs[k]; }
  addEventListener(type, f) { (this.listeners[type] = this.listeners[type] || []).push(f); }
  fire(type, event = {}) { for (const f of this.listeners[type] || []) f(Object.assign({ target: this, currentTarget: this, preventDefault() {}, stopImmediatePropagation() {} }, event)); }
  focus() { focusLog.push(this.id); document.activeElement = this; }
  querySelector(sel) { return sel === ".coach-scroll" ? $("coachScroll") : sel === ".q" ? $("question") : null; }
  querySelectorAll() { return this.kids; }
  closest() { return null; } contains(x) { return x === this || this.kids.includes(x); } getClientRects() { return [1]; }
  compareDocumentPosition(x) { const a = this.order || 0, b = x.order || 0; return b > a ? 4 : b < a ? 2 : 0; }
}
const els = {};
const $ = id => els[id] || (els[id] = new El(id));
const topBtn = new El("coachTop"), cornerBtn = new El("coachCorner");
topBtn.place = "top"; cornerBtn.place = "corner";
let roomy = false, typing = null, dialogOpen = null;
const keydown = [];
const document = { documentElement: new El("root"), activeElement: null, body: { classList: { add() {} } },
  querySelectorAll: sel => sel === "[data-coach-btn]" ? [topBtn, cornerBtn] : [],
  querySelector: sel => sel === "dialog[open]" ? dialogOpen : null,
  addEventListener: (type, f) => { if (type === "keydown") keydown.push(f); } };
const matchMedia = q => ({ query: q, get matches() { return roomy; }, addEventListener() {} });
const windowOn = {};
const addEventListener = (type, f) => { (windowOn[type] = windowOn[type] || []).push(f); };
const getComputedStyle = b => ({ display: b.place && b.place !== document.documentElement.dataset.coach ? "none" : "grid", paddingBottom: "16px" });
const setTimeout = (f, ms) => { timers.push([f, ms]); return timers.length; };
class DOMParser { parseFromString(html) { return { body: { textContent: html.replace(/<[^>]+>/g, " ") } }; } }
for (const id of ["drawer", "focus", "search", "selbar", "coachDrawer", "coachDim", "coachSay", "jobPanel"]) $(id).hidden = true;
$("foot").hidden = true; $("foot").offsetHeight = 69;
$("coachAnswer").parentElement = $("coachBody");

// The page around the coach: just what he reads.
const STEPS = ["Learn", "Check", "Build", "Explain"], WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const PATH_NAMES = { ai: "AI engineering", platform: "Platform", both: "Both" };
const EVIL = '<img src=x onerror="alert(1)">';
const LESSONS = { one: { title: "Is this a good AI use case?", learn: ["Most projects fail **before** any code. " + EVIL], angle: ["Gates first", "", "\"I start from a real problem.\" " + EVIL] },
  two: { title: "Write the use case down " + EVIL, learn: ["Second."], angle: ["Card", "", "\"I write it down.\""] } };
const ALL_LESSONS = ["one", "two"], ORDER = ALL_LESSONS;
const modOf = { one: { id: "m", title: "Use case and fit", lessons: ["one", "two"] }, two: { id: "m", title: "Use case and fit", lessons: ["one", "two"] } };
const phaseOf = { m: { name: "Frame" } }, trackOf = {};
const byId = { one: { fn: "place_use_cases", realworld: "Teams sort ideas on a **map** like this. " + EVIL, practice: { realworld: "From the practice questions." } }, two: {} };
const workCases = { release: { title: "Release the new prompt?", context: "You changed the instructions. " + EVIL, answer: "Hold the release." } };
let progress = { days: [], solved: {}, lessons: {} }, cur = null, quickMode = false, mapView = null, pkOpen = false, lastJob = null, sample = null, sampleOff = true;
let progressDue = false, tipFor = null, cbOpen = null, trustOpen = null, day = "2026-12-22";
// This device's storage: one for every tab made by tabs() below, as in a browser.
const STORAGE = globalThis.STORAGE = globalThis.STORAGE || {};
const store = { get: k => Object.hasOwn(STORAGE, k) ? STORAGE[k] : null, set: (k, v) => { STORAGE[k] = String(v); }, remove: k => { delete STORAGE[k]; } };
const stamps = [];
const stampKeys = keys => stamps.push(...keys);
const quickState = { task: 0 };
const today = () => day;
const started = id => { const s = progress.lessons[id]; return !!(s && (s.opened || s.step > 0 || s.checked !== null || s.done)); };
const isDoneL = id => !!(progress.lessons[id] && progress.lessons[id].done);
const todayLesson = () => ALL_LESSONS.find(id => !isDoneL(id)) || null;
const finishedToday = () => ALL_LESSONS.filter(id => isDoneL(id) && progress.lessons[id].first && progress.lessons[id].first.date === today()).pop();
const savedCount = (value, max) => Number.isSafeInteger(value) ? Math.max(0, Math.min(max, value)) : 0;
const stepNames = () => ["Learn", "Check", "Practice", "Explain"];
const saveProgress = () => saves.push(structuredClone(progress.coach || null));
const sendFeedback = (...args) => feedback.push(args);
const ic = name => `<svg data-ic="${name}"></svg>`;
const fmt = text => "<p>" + esc(text) + "</p>";
const rid = () => "req-" + (asked.length + 1);
const tokenMs = () => 1600;
const keepFocus = el => { if (el) el.focus(); };
const revealFeedback = () => clues.push("reveal");
let check = { at: 0, solved: [], tried: [[1, 2]], help: [] };
const checkState = () => check, checkHelp = () => { check.help[check.at] = (check.help[check.at] || 0) + 1; clues.push("clue"); };
const LEARNER = () => "The learner is new to coding.";
const SOLUTION_ASK = /\b(solution|solve (it|this)|answer key)\b/i, LEAKED = "That answer is hidden.";
const withTrace = (opts, trace) => Object.assign({}, opts, { trace });
const tutorSays = (e, fallback) => fallback;
let fondLine = "";  // an honoured guest's line for a moment (page/guest.js); "" for everyone else
const guestLine = kind => kind === "done" ? fondLine : "";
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


def run(js: str) -> object:
    node = shutil.which("node")
    if not node:
        pytest.skip("node is not installed")
    page = page_source()
    script = (HARNESS + lifted(page, "esc", "inline", "md", "welcomeDay", "ASSIGNMENT", "welcomeWords") + "\n" + COACH_JS.read_text(encoding="utf-8")
              + "\n(async () => { const out = await (async () => { " + js + " })(); console.log(JSON.stringify(out)); })();")
    # sent on standard input: Windows allows a command line only about 32,000 characters
    out = subprocess.run([node, "-"], input=script, capture_output=True, text=True, encoding="utf-8")
    assert out.returncode == 0, out.stderr[-1500:]
    return json.loads(out.stdout)


def run_tabs(js: str) -> object:
    """Like run(), for more than one tab of one browser: makeTab() gives a page of its own (its own progress and
    variables) over the one storage of the device, and returns a function that runs code inside that page."""
    node = shutil.which("node")
    if not node:
        pytest.skip("node is not installed")
    page = page_source()
    tab = HARNESS + lifted(page, "esc", "inline", "md", "welcomeDay", "ASSIGNMENT", "welcomeWords") + "\n" + COACH_JS.read_text(encoding="utf-8")
    script = ("function makeTab() {\n" + tab + "\nreturn src => eval(src);\n}\n"
              "(async () => { const out = await (async () => { " + js + " })(); console.log(JSON.stringify(out)); })();")
    out = subprocess.run([node, "-"], input=script, capture_output=True, text=True, encoding="utf-8")
    assert out.returncode == 0, out.stderr[-1500:]
    return json.loads(out.stdout)


def cut(text: str, start: str, end: str) -> str:
    i = text.index(start)
    return text[i:text.index(end, i)]


# ---------- where the button shows ----------
def test_the_button_shows_on_home_the_map_quick_practice_and_done_and_never_in_a_lesson():
    got = run("""
      const seen = {};
      for (const [name, view, quick, map] of [["home", "home", false, null], ["map", "home", false, "ai"], ["quick", "home", true, null], ["done", "done", false, null],
          ["lesson", "lesson", false, null], ["project", "project", false, null], ["search", "search", false, null], ["board", "board", false, null]]) {
        quickMode = quick; mapView = map; coachSync(view);
        seen[name] = { screen: coachScreen(view, quick, map), hidden: [topBtn.hidden, cornerBtn.hidden] };
      }
      return seen;
    """)
    for name in ("home", "map", "quick", "done"):
        assert got[name] == {"screen": name, "hidden": [False, False]}, name
    for name in ("lesson", "project", "search", "board"):
        assert got[name] == {"screen": None, "hidden": [True, True]}, name


def test_the_corner_needs_a_roomy_window_and_everything_else_gets_the_top_bar():
    got = run("""
      const place = {};
      roomy = false; coachSync("home"); place.small = [document.documentElement.dataset.coach, coachButton().id];
      roomy = true; coachSync("home"); place.roomy = [document.documentElement.dataset.coach, coachButton().id];
      return { place, query: coachRoomy.query };
    """)
    assert got["place"] == {"small": ["top", "coachTop"], "roomy": ["corner", "coachCorner"]}
    assert got["query"] == "(min-width: 1340px) and (min-height: 860px)"
    css = COACH_CSS.read_text(encoding="utf-8")
    assert ':root[data-coach="top"] .coach-btn.corner, :root[data-coach="corner"] .coach-btn.top { display: none; }' in css


def test_the_markup_has_one_button_in_the_top_bar_one_in_the_corner_and_none_in_a_lesson():
    page = page_source()
    buttons = re.findall(r"<button[^>]*data-coach-btn[^>]*>", page)
    assert len(buttons) == 2
    for b in buttons:
        assert 'aria-label="Ask the coach"' in b and 'aria-controls="coachDrawer"' in b and 'aria-expanded="false"' in b and " hidden" in b
    header = cut(page, '<header class="top">', "</header>")
    assert header.count("data-coach-btn") == 1 and 'class="coach-btn top"' in header
    lesson = cut(page, '<main id="lesson"', "</main>")
    assert "coach-btn" not in lesson and "data-coach" not in lesson, "a lesson has no second launcher"
    ask = (PAGE_PARTS / "ask.js").read_text(encoding="utf-8")
    assert '<section class="asklesson" aria-label="Ask about this lesson"><h3>Ask about this lesson</h3>' in ask, "the lesson's own way in is unchanged"
    # the portrait is the welcome's cut-out and blink, not a second copy of either picture
    assert ".wl-cut, .coach-cut { background-image:" in page and ".wl-blink, .coach-blink { background-image:" in page
    assert not list(PAGE_PARTS.glob("coach*.webp"))
    drawer = cut(page, '<aside class="coach-drawer"', "</aside>")
    assert 'role="dialog" aria-modal="true" aria-labelledby="coachTitle"' in drawer
    assert '<strong id="coachTitle">Coach</strong><small>AI tutor · can be wrong</small>' in drawer
    assert 'id="coachMute" type="button" role="switch" aria-checked="false"' in drawer
    assert "The coach will not start talking on his own. You can still ask him anything." in drawer
    assert "You can type your own question here when the AI tutor is switched on." in drawer


# ---------- the drawer: the questions for each screen, and their answers ----------
STARTED = 'progress = { days: ["2026-12-20"], solved: {}, lessons: { one: { opened: true, step: 2, checked: 1, done: false } } };'


def test_each_screen_has_its_own_one_or_two_questions():
    got = run(f"""
      {STARTED}
      const qs = (screen, id) => coachChips(screen, id).map(c => c.q);
      return {{ home: qs("home"), map: qs("map"), quick: qs("quick"), done: qs("done", "one"), doneNoWork: qs("done", "two"), lesson: qs(null), none: qs("done", "gone") }};
    """)
    assert got["home"] == ["What am I learning today?", "Remind me where I was"]
    assert got["map"] == ["What should I learn next?"]
    assert got["quick"] == ["Remind me of the idea"]
    assert got["done"] == ["What did I just learn?", "How does this apply at work?"]
    assert got["doneNoWork"] == ["What did I just learn?"], "no work note in the lesson, so no question about it"
    assert got["lesson"] == [] and got["none"] == []


def test_the_answers_are_true_for_the_learners_own_state():
    got = run(f"""
      const both = () => coachChips("home").map(c => c.a());
      const out = {{}};
      out.fresh = both();
      {STARTED}
      out.started = both(); out.next = coachChips("map")[0].a();
      progress.lessons.one = {{ opened: true, step: 0, checked: null, done: false }}; progress.lessons.one.opened = false;
      progress = {{ days: ["2026-12-20"], solved: {{}}, lessons: {{}} }};
      out.newDay = both();
      progress = {{ days: [today()], solved: {{}}, lessons: {{ one: {{ step: 3, done: true, first: {{ date: today() }} }} }} }};
      out.dawn = both();
      progress.lessons.two = {{ step: 3, done: true, first: {{ date: today() }} }};
      out.allDone = both(); out.nextNone = coachChips("map")[0].a();
      return out;
    """)
    assert "This is your first assignment, so you start at the Learn step. The “Start your first assignment” button takes you there." in got["fresh"][1]
    assert got["fresh"][0] == "<p>Today’s lesson is “Is this a good AI use case?”. It is lesson 1 of 2 in “Use case and fit”, and it takes about 20 minutes.</p>"
    assert got["started"][1] == ("<p>You are in “Is this a good AI use case?”, at step 3 of 4, which is Practice. "
                                 "The “Continue at Practice” button takes you back there.</p>")
    assert got["next"].startswith("<p>Your next lesson is “Is this a good AI use case?”, in the Frame phase.")
    assert "You have not started “Is this a good AI use case?” yet. The “Start today’s lesson” button opens it at the Learn step." in got["newDay"][1]
    assert got["dawn"][0].startswith("<p>Today you finished “Is this a good AI use case?”. The next lesson is “Write the use case down")
    assert "You finished all four steps of “Is this a good AI use case?” today. The “Keep going” button starts the next lesson" in got["dawn"][1]
    assert got["allDone"][0] == got["allDone"][1] == got["nextNone"]
    assert got["allDone"][0].startswith("<p>You have finished every lesson on your path.")


def test_every_answer_is_escaped_before_it_enters_the_drawer():
    got = run("""
      progress = { days: [today()], solved: { one: { mode: "code" } }, lessons: { one: { step: 3, done: true, first: { date: today() } } } };
      const out = { home: coachChips("home").map(c => c.a()), map: coachChips("map")[0].a(), done: coachChips("done", "one").map(c => c.a()), why: coachWhy("one") };
      $("jobPanel").hidden = false; lastJob = "release"; out.job = coachChips("quick")[0].a();
      $("jobPanel").hidden = true; out.quick = [0, 1, 2, 9].map(n => { quickState.task = n; return coachChips("quick")[0].a(); });
      out.typed = coachAnswerHtml({ q: EVIL, a: EVIL, request: "r" });
      out.more = coachAnswerHtml({ q: "q", html: "<p>a</p>", resolved: false, more: EVIL });
      progress.solved.one = { mode: "practice" }; out.practised = coachChips("done", "one")[1].a();
      return out;
    """)
    everything = json.dumps(got)
    assert "<img" not in everything and "onerror=\\\"" not in everything, "lesson, pack and typed text never arrives as markup"
    assert "&lt;img src=x onerror=&quot;alert(1)&quot;&gt;" in got["home"][0], "the next lesson's title, escaped"
    assert got["why"].startswith("<p>Here is where the lesson says you will use it.</p>") and "<b>map</b>" in got["why"], "the lesson's own bold still shows"
    assert "Here is its idea, in words you could say out loud." in got["done"][0] and "<b>map</b>" in got["done"][1]
    assert got["practised"] == "<p>From the practice questions.</p>", "the note that goes with what the learner did"
    assert "Here is the situation again." in got["job"] and "Hold the release" not in got["job"], "an open task gets its situation back, never its answer"
    assert len(set(got["quick"][:3])) == 3 and got["quick"][3] == got["quick"][2], "one idea per Quick practice task"
    js = COACH_JS.read_text(encoding="utf-8")
    assert set(re.findall(r"\.innerHTML = ([^;]+);", js)) == {
        "coachList.map((c, i) => `<button class=\"chipbtn\" type=\"button\" data-coach-ask=\"${i}\" aria-pressed=\"false\">${esc(c.q)}</button>`).join(\"\")",
        "coachAnswerHtml(t)", "fmt(turn.a)"}, "every write of markup goes through esc(), md() or fmt()"
    for banned in ("insertAdjacentHTML", "outerHTML", "eval(", "new Function", "javascript:", "new RegExp", "document.write"):
        assert banned not in js, banned


def test_the_drawer_shows_a_prepared_answer_at_once_with_no_model_and_sends_nothing():
    got = run(f"""
      {STARTED}
      coachSync("home"); coachOpen();
      const chips = $("coachChips").innerHTML, note = [$("coachForm").hidden, $("coachType").hidden];
      $("coachDrawer").fire("click", {{ target: {{ closest: sel => sel === "[data-coach-ask]" ? {{ dataset: {{ coachAsk: "1" }} }} : null }} }});
      const answer = $("coachAnswer").innerHTML;
      $("coachDrawer").fire("click", {{ target: {{ closest: sel => sel === "[data-coach-fb]" ? {{ dataset: {{ coachFb: "stuck" }} }} : null }} }});
      return {{ chips, note, answer, after: $("coachAnswer").innerHTML, feedback, asked, saves, lessons: Object.keys(progress.lessons), days: progress.days }};
    """)
    assert got["chips"].count("data-coach-ask") == 2 and "What am I learning today?" in got["chips"]
    assert got["note"] == [True, False], "no tutor model: the note shows in place of the box"
    assert "Remind me where I was" in got["answer"] and 'data-coach-fb="got">Got it' in got["answer"] and 'data-coach-fb="stuck">Still stuck' in got["answer"]
    assert "Read the key idea in the lesson’s Learn step once more." in got["after"]
    # what is recorded: one entry in the learner's own feedback list, with the existing name, and no request id, so nothing goes to a server
    assert got["feedback"] == [["", "coach", "resolved", False, "Remind me where I was"]]
    assert got["asked"] == [] and got["saves"] == [], "no model was asked and nothing was saved"
    assert got["lessons"] == ["one"] and got["days"] == ["2026-12-20"], "no lesson record made, no study day marked"


def test_a_typed_question_goes_to_the_tutor_as_the_coach_with_the_exercise_guarded():
    got = run(f"""
      {STARTED}
      const answers = ["A pilot is a small first trial.", "def place_use_cases(ideas):\\n    pass"];
      sample = async (prompt, opts) => {{ asked.push({{ prompt, trace: opts.trace }}); const text = answers[asked.length - 1]; opts.onText({{ text }}); return {{ text }}; }};
      coachSync("home"); coachOpen();
      const box = [$("coachForm").hidden, $("coachType").hidden];
      await coachAskLive("  What is a pilot?  ");
      const first = structuredClone(coachTurn);
      coachVerdict(true);
      await coachAskLive("Give me the solution");
      return {{ box, first, second: structuredClone(coachTurn), traces: asked.map(a => a.trace), guard: asked[1].prompt.includes("Do not write any code at all"),
        rules: asked[0].prompt.includes("Never say which option is right"), context: asked[0].prompt.includes("Lesson: Is this a good AI use case?"), feedback, lessons: Object.keys(progress.lessons) }};
    """)
    assert got["box"] == [False, True], "a tutor model is running: the box shows and the note does not"
    assert got["first"]["q"] == "What is a pilot?" and got["first"]["a"] == "A pilot is a small first trial." and not got["first"].get("failed")
    first, second = got["traces"]
    assert first["feature"] == second["feature"] == "coach" and first["lesson_id"] == "one" and first["step"] == "home"
    assert first["guard"] == "" and second["guard"] == "solution_request" and got["guard"] and got["rules"] and got["context"]
    assert got["second"]["a"] == "That answer is hidden." and got["second"]["failed"], "code for the exercise never reaches the drawer"
    assert got["feedback"] == [["req-1", "coach", "resolved", True, ""]], "Got it goes on the answer's trace, as Ask's does"
    assert got["lessons"] == ["one"]


def test_no_answer_claims_a_count_its_text_does_not_keep():
    """A lesson's idea is often several sentences, and its first Learn paragraph is often a definition: the
    lead-in must be true for every lesson, so it promises neither "one sentence" nor "why"."""
    js = cut(COACH_JS.read_text(encoding="utf-8"), "// ---- the answers written ahead", "// ---- the button and where it sits")
    for claim in ("one sentence", "in a sentence", "in two sentences", "Here is why", "in the lesson’s own words"):
        assert claim not in js, claim
    got = run("""
      progress = { days: [today()], solved: {}, lessons: { one: { step: 3, done: true, first: { date: today() } } } };
      return { why: coachWhy("one"), noNote: coachWhy("two"), learned: coachLearned("two") };
    """)
    assert got["why"].startswith("<p>Here is where the lesson says you will use it.</p><p>Teams sort ideas")
    assert got["noNote"] == got["learned"], "a lesson with no work note gets its idea back, never an untrue lead-in"


def test_the_map_answer_names_the_tab_the_lesson_is_on():
    got = run("""
      progress = { days: ["2026-12-20"], solved: {}, lessons: {} };
      const next = () => coachChips("map")[0].a();
      const out = {};
      mapView = "ai"; out.aiOnAi = next(); mapView = "platform"; out.aiOnPlatform = next();
      trackOf.one = true; out.platOnPlatform = next(); mapView = "ai"; out.platOnAi = next();
      return out;
    """)
    assert "You can open it from this map, or" in got["aiOnAi"] and "You can open it from this map, or" in got["platOnPlatform"]
    assert "You can open it from the map’s AI engineering tab, or" in got["aiOnPlatform"]
    assert "You can open it from the map’s Platform tab, or" in got["platOnAi"]


def test_he_has_no_button_and_no_answers_while_saved_progress_is_still_on_its_way():
    """Until the account has answered (progressDue), this device's copy may be empty for a learner who is
    mid-lesson: an answer from it would be untrue, and a press on Mute would be undone by the copy that arrives."""
    got = run("""
      progressDue = true; coachSync("home");
      const waiting = { screen: coachOn(), hidden: [topBtn.hidden, cornerBtn.hidden] };
      topBtn.fire("click"); coachOpen();
      waiting.drawer = $("coachDrawer").hidden; waiting.chips = $("coachChips").innerHTML;
      progress.days = ["2026-12-01"]; waiting.spoke = coachSpeak("back");
      quickMode = true; coachSync(); waiting.quick = topBtn.hidden; quickMode = false;
      progressDue = false; coachSync();
      return { waiting, known: { screen: coachOn(), hidden: [topBtn.hidden, cornerBtn.hidden] }, saves: saves.length };
    """)
    assert got["waiting"] == {"screen": None, "hidden": [True, True], "drawer": True, "chips": "", "spoke": False, "quick": True}
    assert got["known"] == {"screen": "home", "hidden": [False, False]} and got["saves"] == 0
    known = cut(page_source(), "async function progressKnown(", "\n}\n")
    assert known.index("progressDue = false;") < known.index("coachSync();") < known.index("const held ="), "the button comes as soon as the wait ends, on every path"


def test_a_typed_question_with_no_lesson_left_is_sent_with_a_true_context():
    got = run("""
      progress = { days: [today()], solved: {}, lessons: { one: { step: 3, done: true }, two: { step: 3, done: true } } };
      sample = async (prompt, opts) => { asked.push({ prompt, trace: opts.trace }); return { text: "Pick any lesson." }; };
      coachSync("home"); coachOpen(); await coachAskLive("What now?");
      mapView = "ai"; coachSync("home"); coachOpen(); await coachAskLive("And here?");
      mapView = null; quickMode = true; coachSync("home"); coachOpen(); await coachAskLive("What is this task about?");
      return asked.map(a => ({ prompt: a.prompt, lesson: a.trace.lesson_id, step: a.trace.step }));
    """)
    home, on_map, quick = got
    assert "They are on Home, with every lesson on their path finished." in home["prompt"] and home["lesson"] == "" and home["step"] == "home"
    assert "They are on the lesson map, with every lesson on their path finished." in on_map["prompt"]
    for done in (home, on_map):
        assert "The task's idea" not in done["prompt"] and "the lesson below" not in done["prompt"] and "Lesson:" not in done["prompt"]
        assert "They can open any lesson again from the lesson map." in done["prompt"]
    assert "They are in Quick practice" in quick["prompt"] and "The task's idea:" in quick["prompt"] and "An AI reply can change a detail" in quick["prompt"]


def test_a_typed_question_on_its_way_survives_closing_and_opening_the_drawer():
    got = run(f"""
      {STARTED}
      let answer;
      sample = (prompt, opts) => new Promise(done => {{ answer = () => done({{ text: "A pilot is a small first trial." }}); }});
      coachSync("home"); coachOpen();
      const going = coachAskLive("What is a pilot?");
      coachClose(); coachOpen();
      const during = {{ busy: coachBusy, q: coachTurn && coachTurn.q, thinking: $("coachAnswer").innerHTML.includes("Thinking") }};
      answer(); await going;
      return {{ during, after: {{ busy: coachBusy, a: coachTurn && coachTurn.a, shown: $("coachAnswer").innerHTML.includes("A pilot is a small first trial.") }} }};
    """)
    assert got["during"] == {"busy": True, "q": "What is a pilot?", "thinking": True}
    assert got["after"] == {"busy": False, "a": "A pilot is a small first trial.", "shown": True}, "the answer that was paid for is shown"


def test_an_answer_gets_the_whole_scrolling_part_when_the_drawer_is_too_short():
    got = run(f"""
      {STARTED}
      const sc = $("coachScroll"), box = $("coachAnswer");
      coachSync("home"); coachOpen();
      sc.scrollHeight = 520; sc.clientHeight = 200; box.offsetTop = 120;
      coachAsk(coachList[0]);
      const short = [box.style.minHeight, sc.scrollTop];
      sc.scrollHeight = 180; coachAsk(coachList[1]);
      const fits = [box.style.minHeight, sc.scrollTop];
      sc.scrollHeight = 520; coachAsk(coachList[0]); coachClose(); coachOpen();
      return {{ short, fits, reopened: [box.style.minHeight, sc.scrollTop] }};
    """)
    assert got["short"] == ["184px", 120], "as tall as the scrolling part less its bottom padding, and scrolled to its top: no row cut in half above it"
    assert got["fits"] == ["", 0] and got["reopened"] == ["", 0]


# ---------- when he may speak first, and when he stays silent ----------
QUIET = "{ spoken: false, muted: false, quiet: false, open: false, typing: false }"


def test_he_speaks_first_in_exactly_three_moments():
    got = run(f"""
      const base = {QUIET};
      const may = (kind, s) => coachMaySpeak(kind, {{ ...base, ...s }});
      return {{
        wrong: may("wrong", {{ view: "lesson", step: 1, wrongs: 2, clue: false }}),
        back: may("back", {{ view: "home", screen: "home", away: 5 }}),
        done: may("done", {{ view: "done", fresh: true }}),
        firstWrong: may("wrong", {{ view: "lesson", step: 1, wrongs: 1, clue: false }}),
        thirdWrong: may("wrong", {{ view: "lesson", step: 1, wrongs: 3, clue: false }}),
        right: may("wrong", {{ view: "lesson", step: 1, wrongs: 0, clue: false }}),
        clueShowing: may("wrong", {{ view: "lesson", step: 1, wrongs: 2, clue: true }}),
        reading: may("wrong", {{ view: "lesson", step: 0, wrongs: 2 }}),
        build: may("wrong", {{ view: "lesson", step: 2, wrongs: 2 }}),
        explain: may("wrong", {{ view: "lesson", step: 3, wrongs: 2 }}),
        fourDays: may("back", {{ view: "home", screen: "home", away: 4 }}),
        backOnMap: may("back", {{ view: "home", screen: "map", away: 9 }}),
        backInQuick: may("back", {{ view: "home", screen: "quick", away: 9 }}),
        backInLesson: may("back", {{ view: "lesson", screen: null, away: 9 }}),
        redone: may("done", {{ view: "done", fresh: false }}),
        doneElsewhere: may("done", {{ view: "home", fresh: true }}),
        unknown: may("hello", {{ view: "home", screen: "home", away: 9, fresh: true }}),
        kinds: Object.keys(COACH_LINES), lines: COACH_LINES,
      }};
    """)
    assert got["wrong"] and got["back"] and got["done"]
    for name in ("firstWrong", "thirdWrong", "right", "clueShowing", "reading", "build", "explain", "fourDays", "backOnMap", "backInQuick",
                 "backInLesson", "redone", "doneElsewhere", "unknown"):
        assert got[name] is False, name
    assert got["kinds"] == ["wrong", "back", "done"]
    assert got["lines"] == {"wrong": {"line": "Try looking at it another way.", "chip": "Give me a clue"},
                            "back": {"line": "Welcome back. Ready when you are.", "chip": "Remind me where I was"},
                            "done": {"line": "That is one more skill you can use.", "chip": "Why this matters"}}
    assert all(len(v["line"]) <= 90 for v in got["lines"].values())
    # the three moments are the only places the page asks him to speak
    page = page_source()
    assert page.count("coachSpeak(") == 4, "its definition and three callers"
    assert 'if (k !== ans) coachSpeak("wrong");' in cut(page, "function checkPick(", "\n}\n")
    assert 'coachSpeak("done", { fresh: true })' in cut(page, "function coachDone(", "\n}\n")
    assert 'setTimeout(() => coachSpeak("back"), tokenMs("--dur-big"))' in cut(page, "function coachBack(", "\n")
    assert "booted.then(coachBack, coachBack);" in page, "after the backend has answered, never on Home's first paint"
    assert "coachDone(id, fresh);" in cut(page, "function goNext(", "\n}\n")


def test_each_silence_rule_holds_in_every_moment():
    got = run(f"""
      const moments = {{ wrong: {{ view: "lesson", step: 1, wrongs: 2, clue: false }}, back: {{ view: "home", screen: "home", away: 30 }}, done: {{ view: "done", fresh: true }} }};
      const out = {{}};
      for (const rule of ["spoken", "muted", "quiet", "open", "typing"])
        out[rule] = Object.entries(moments).map(([kind, s]) => coachMaySpeak(kind, {{ ...{QUIET}, ...s, [rule]: true }}));
      return out;
    """)
    assert got == {rule: [False, False, False] for rule in ("spoken", "muted", "quiet", "open", "typing")}


def test_what_is_true_right_now_is_read_from_the_page():
    got = run("""
      progress = { days: ["2026-12-01"], solved: {}, lessons: { one: { step: 1, checks: { at: 0, solved: [], tried: [[1, 2]], help: [] } } } };
      const out = {};
      cur = { kind: "lesson", id: "one", step: 1 }; coachSync("lesson");
      out.lesson = coachNow();
      $("drawer").hidden = false; out.notebook = coachNow().open; $("drawer").hidden = true;
      pkOpen = true; out.pocket = coachNow().open; pkOpen = false;
      $("focus").hidden = false; out.review = coachNow().open; $("focus").hidden = true;
      dialogOpen = {}; out.dialog = coachNow().open; dialogOpen = null;
      $("coachDrawer").hidden = false; out.own = coachNow().open; $("coachDrawer").hidden = true;
      document.activeElement = { closest: sel => sel.includes("textarea") ? {} : null }; out.typing = coachNow().typing;
      document.activeElement = { closest: () => null }; out.notTyping = coachNow().typing;
      progress.coach = { mute: true, quiet: 0 }; out.muted = coachNow().muted;
      progress.coach = { mute: false, quiet: Date.now() - 86400000 }; out.quiet = coachNow().quiet;
      return out;
    """)
    assert got["lesson"]["view"] == "lesson" and got["lesson"]["step"] == 1 and got["lesson"]["wrongs"] == 2 and got["lesson"]["clue"] is False
    assert got["lesson"]["open"] is False and got["lesson"]["muted"] is False and got["lesson"]["quiet"] is False and got["lesson"]["spoken"] is False
    for name in ("notebook", "pocket", "review", "dialog", "own", "typing", "muted", "quiet"):
        assert got[name] is True, name
    assert got["notTyping"] is False


def test_at_most_one_line_a_visit_and_a_line_never_opens_the_drawer_itself():
    got = run("""
      progress = { days: ["2026-12-01"], solved: {}, lessons: {} };
      coachSync("home");
      const first = coachSpeak("back");
      const shown = { hidden: $("coachSay").hidden, line: $("coachLine").textContent, chip: $("coachSayChip").textContent, drawer: $("coachDrawer").hidden, ring: topBtn.names.has("spoke") };
      coachHush();
      const again = coachSpeak("back");
      cur = { kind: "done", id: "one" }; coachSync("done");
      const done = coachSpeak("done", { fresh: true });
      return { first, shown, again, done, focus: focusLog };
    """)
    assert got["first"] is True
    assert got["shown"] == {"hidden": False, "line": "Welcome back. Ready when you are.", "chip": "Remind me where I was", "drawer": True, "ring": True}
    assert got["again"] is False and got["done"] is False, "one line in a visit, whatever happens next"
    assert got["focus"] == [], "his line never takes the keyboard"
    assert "coachOpen" not in cut(COACH_JS.read_text(encoding="utf-8"), "function coachSpeak(", "\n}\n")


def test_an_honoured_guests_fond_line_takes_the_place_of_his_line_under_the_same_limit():
    """For an honoured guest (page/guest.js) the done moment is said in the hero's fond words, and the fond
    greeting on Home is itself the one line of the visit (coachSpent), so nothing more is said after it."""
    got = run("""
      cur = { kind: "done", id: "one" }; coachSync("done");
      fondLine = "You finished it, Avery. I am very proud of you, and I am not hiding it well.";
      const spoke = coachSpeak("done", { fresh: true }), line = $("coachLine").textContent, chip = $("coachSayChip").textContent;
      const again = coachSpeak("done", { fresh: true });
      return { spoke, line, chip, again };
    """)
    assert got == {"spoke": True, "line": "You finished it, Avery. I am very proud of you, and I am not hiding it well.", "chip": "Why this matters", "again": False}
    got = run("""
      progress = { days: ["2026-12-01"], solved: {}, lessons: {} };
      coachSync("home");
      coachSpent();
      const back = coachSpeak("back");
      cur = { kind: "done", id: "one" }; coachSync("done");
      fondLine = "A fond line.";
      return { back, done: coachSpeak("done", { fresh: true }), hidden: $("coachSay").hidden };
    """)
    assert got == {"back": False, "done": False, "hidden": True}, "after the greeting on Home, the other moments have hearts and no words"
    assert '$("coachLine").textContent = guestLine(kind) || (' in COACH_JS.read_text(encoding="utf-8"), "textContent: the guest's line goes in as text"


def test_a_reload_or_a_second_tab_does_not_bring_his_line_back_the_same_day():
    """A visit is a page load, and on one device a day: what he said is remembered in the device's storage."""
    got = run_tabs("""
      const away = 'progress = { days: ["2026-12-01"], solved: {}, lessons: {} }; coachSync("home");';
      const a = makeTab(), b = makeTab();
      a(away); b(away);
      const out = { first: a('coachSpeak("back")'), secondTab: b('coachSpeak("back")'), secondTabSpoken: b("coachNow().spoken") };
      a('$("coachSayChip").fire("click")');   // the chip, not the close button: no quiet spell
      const reloaded = makeTab(); reloaded(away);
      out.reload = reloaded('coachSpeak("back")');
      out.doneSameDay = reloaded('cur = { kind: "done", id: "one" }; coachSync("done"); coachSpeak("done", { fresh: true })');
      out.quiet = reloaded("coachNow().quiet"); out.kept = JSON.parse(STORAGE["drill-coach"]);
      const tomorrow = makeTab(); tomorrow(away); tomorrow('day = "2026-12-23"');
      out.nextDay = tomorrow('coachSpeak("back")');
      return out;
    """)
    assert got["first"] is True
    assert got["secondTab"] is False and got["secondTabSpoken"] is True, "a second tab said it again"
    assert got["reload"] is False and got["doneSameDay"] is False, "a reload said it again"
    assert got["quiet"] is False and got["kept"] == {"said": "2026-12-22", "mute": False, "quiet": 0}, "only the day is kept: no quiet spell was started"
    assert got["nextDay"] is True, "another day is another visit"


def test_mute_and_a_closed_line_in_one_tab_hold_in_the_other_at_once():
    """A tab that is behind saves its whole progress to the device before the coach is asked to speak (checkPick),
    so the other tab's change is read from the coach's own small key, which only the coach writes."""
    got = run_tabs("""
      const lesson = 'progress = { days: [today()], solved: {}, lessons: { one: { step: 1, checks: check } } }; cur = { kind: "lesson", id: "one", step: 1 }; coachSync("lesson");';
      const out = {};
      const a = makeTab(), b = makeTab(), c = makeTab();
      a('progress = { days: [today()], solved: {}, lessons: {} }; coachSync("home"); coachOpen(); $("coachMute").fire("click")');
      b(lesson);
      out.muted = { now: b("coachNow().muted"), own: b("coachSaved(progress).mute"), speaks: b('coachSpeak("wrong")') };
      // the tab that is behind opens the drawer: the switch shows what is true, and its press is a change of its own
      b('cur = null; coachSync("home"); coachOpen()');
      out.behind = { shown: b('$("coachMute").attrs["aria-checked"]') };
      b('$("coachMute").fire("click")');
      Object.assign(out.behind, { after: b("structuredClone(progress.coach)"), stamped: b("stamps"), kept: JSON.parse(STORAGE["drill-coach"]).mute, first: a("coachNow().muted") });
      // a line on show in one tab goes when the other tab mutes him, or closes his line
      b(lesson); out.spoke = b('coachSpeak("wrong")');
      a('$("coachMute").fire("click")');
      b('windowOn.storage.forEach(f => f({ key: "some-other-key" }))'); out.otherKey = b('$("coachSay").hidden');
      b('windowOn.storage.forEach(f => f({ key: "drill-coach" }))'); out.afterMute = b('$("coachSay").hidden');
      a('$("coachMute").fire("click")'); a('coachSave({ quiet: Date.now() })');
      out.quiet = { other: c("coachNow().quiet"), own: c("coachSaved(progress).quiet") };
      // a merge with the account is the newest copy: this device keeps it, also when it unmutes him
      c('progress.coach = { mute: true, quiet: 0 }; coachSettle(true)');
      out.merged = { kept: JSON.parse(STORAGE["drill-coach"]), day: JSON.parse(STORAGE["drill-coach"]).said, muted: a("coachNow().muted") };
      c('progress.coach = { mute: false, quiet: 0 }; coachSettle(true)');
      out.unmuted = [a("coachNow().muted"), a("coachNow().quiet")];
      STORAGE["drill-coach"] = "not json"; out.broken = a("coachKept()"); STORAGE["drill-coach"] = "[1]"; out.odd = a("coachKept()"); out.own = a("coachSaved(progress)");
      return out;
    """)
    assert got["muted"] == {"now": True, "own": False, "speaks": False}, "muted in the other tab, and he still spoke"
    assert got["behind"] == {"shown": "true", "after": {"mute": False, "quiet": 0}, "stamped": ["coach.mute"], "kept": False, "first": False}
    assert got["spoke"] is True and got["otherKey"] is False and got["afterMute"] is True
    assert got["quiet"] == {"other": True, "own": 0}
    assert got["merged"]["kept"]["mute"] is True and got["merged"]["muted"] is True and got["merged"]["day"] == "2026-12-22", "the day he spoke is kept through a merge"
    assert got["unmuted"] == [False, False]
    assert got["broken"] == got["odd"] == got["own"], "a key that cannot be read counts as not there: the tab's own copy is used"
    page = page_source()
    assert "coachSettle(true);" in cut(page, "async function syncProgress(", "\n}\n") and "coachSettle(true);" in cut(page, "async function connectProgress(", "\n}\n")


def test_welcome_back_goes_under_the_bar_and_never_repeats_homes_own_heading():
    got = run(f"""
      const out = {{}};
      progress = {{ days: ["2026-12-01"], solved: {{}}, lessons: {{}} }};
      coachSync("home"); coachSpeak("back");
      out.notStarted = [$("coachLine").textContent, $("coachSay").names.has("under-bar"), coachDay().greeting];
      coachHush(); coachSpoke = false; store.remove("drill-coach");
      progress.lessons.one = {{ opened: true, step: 2, checked: 1, done: false }};
      coachSpeak("back");
      out.started = [$("coachLine").textContent, $("coachSay").names.has("under-bar"), coachDay().greeting, $("coachSayChip").textContent];
      coachHush(); coachSpoke = false; store.remove("drill-coach");
      cur = {{ kind: "done", id: "one" }}; coachSync("done"); coachSpeak("done", {{ fresh: true }});
      out.done = [$("coachLine").textContent, $("coachSay").names.has("under-bar")];
      return out;
    """)
    assert got["notStarted"][:2] == ["Welcome back. Ready when you are.", True] and got["notStarted"][2].endswith("’s lesson.")
    assert got["started"] == ["Your place is saved. Ready when you are.", True, "Welcome back.", "Remind me where I was"], "the heading above already says Welcome back"
    assert got["done"] == ["That is one more skill you can use.", False]
    css = COACH_CSS.read_text(encoding="utf-8")
    assert ".coach-say.under-bar { top: calc(var(--toph, 64px) + 12px); bottom: auto;" in css and ':root[data-coach="corner"] .coach-say.under-bar::after { display: none; }' in css
    # on a phone the words take the first row, and the chip and the close button share the second
    phone = css[css.index("@media (max-width: 700px)"):]
    assert ".coach-say:not(.in-lesson) .coach-line { flex-basis: 100%; }" in phone and ".coach-say:not(.in-lesson) .coach-x { margin-left: auto; }" in phone


def test_the_done_screens_bar_keeps_the_weeks_dots_whole_on_a_narrow_phone():
    """With his button in the bar the seven dots were squeezed to slivers at 375px. They never shrink now, and
    the done screen's bar (his button showing, no Map button) drops the app's words and keeps its picture."""
    css = COACH_CSS.read_text(encoding="utf-8")
    assert ".week i { flex: none; }" in css
    narrow = cut(css, "@media (max-width: 440px) {", "@keyframes coach-fade")
    assert ".top:has(.coach-btn.top:not([hidden])):has(#mapJump[hidden]) .brand { gap: 0; font-size: 0; }" in narrow
    assert ".top:has(.coach-btn.top:not([hidden])):has(#mapJump[hidden]) .brand::before { display: block; width: 30px; }" in narrow
    page = page_source()
    assert '$("mapJump").hidden = view !== "home";' in page, "the Map button shows on Home, the map and Quick practice only, so the rule above is the done screen's"
    assert '<button class="brand" id="homeBtn" aria-label="Daily Drill: go to your learning path">' in page, "the button keeps its name without its words"


def test_closing_a_line_keeps_him_silent_for_seven_days():
    got = run("""
      const day = 86400000, now = 1800000000000;
      const quiet = at => coachQuiet({ quiet: at }, now);
      progress = { days: ["2026-12-01"], solved: {}, lessons: {} };
      coachSync("home"); coachSpeak("back");
      $("coachSayX").fire("click");
      return { never: quiet(0), justNow: quiet(now), sixDays: quiet(now - 6.9 * day), sevenDays: quiet(now - 7 * day), eightDays: quiet(now - 8 * day),
        clockAhead: quiet(now + 30 * day), saved: saves.length, at: Date.now() - progress.coach.quiet < 5000, mute: progress.coach.mute,
        hidden: $("coachSay").hidden, quietNow: coachNow().quiet, focus: focusLog,
        away: [coachAway(["2026-12-17"], new Date(2026, 11, 22)), coachAway(["2026-12-18", "2026-12-01"], new Date(2026, 11, 22)), coachAway([], new Date()), coachAway(["x", 5, null], new Date()), coachAway(null, new Date()), coachAway(["2026-12-22"], new Date(2026, 11, 22, 23, 59))] };
    """)
    assert got["never"] is False and got["justNow"] and got["sixDays"]
    assert got["sevenDays"] is False and got["eightDays"] is False
    assert got["clockAhead"] is False, "a closing time far ahead of this device's clock is not believed"
    assert got["saved"] == 1 and got["at"] and got["mute"] is False and got["hidden"] and got["quietNow"]
    assert got["focus"] == ["coachTop"], "the keyboard goes back to his button"
    assert got["away"] == [5, 4, 0, 0, 0, 0]


def test_give_me_a_clue_is_the_lessons_own_clue_and_never_the_answer():
    got = run("""
      progress = { days: [today()], solved: {}, lessons: { one: { step: 1, checks: check } } };
      cur = { kind: "lesson", id: "one", step: 1 }; coachSync("lesson");
      const spoke = coachSpeak("wrong"), inLesson = $("coachSay").names.has("in-lesson");
      $("coachSayChip").fire("click");
      const once = [...clues], hidden = $("coachSay").hidden, drawer = $("coachDrawer").hidden;
      coachSaid = { kind: "wrong", id: "one", q: 0 }; $("coachSayChip").fire("click");   // the clue is showing by now
      return { spoke, inLesson, once, hidden, drawer, twice: clues, help: check.help };
    """)
    assert got["spoke"] and got["inLesson"]
    assert got["once"] == ["clue"] and got["hidden"] and got["drawer"], "the lesson's own clue, and the drawer stays shut"
    assert got["twice"] == ["clue", "reveal"] and got["help"] == [1], "pressed again it only shows the clue: never on to the answer"


def test_a_line_about_a_check_question_leaves_with_the_question():
    got = run("""
      progress = { days: [today()], solved: {}, lessons: { one: { step: 1, checks: check } } };
      cur = { kind: "lesson", id: "one", step: 1 }; coachSync("lesson"); coachSpeak("wrong");
      const out = {};
      coachStep(); out.same = $("coachSay").hidden;
      check.solved[0] = true; coachStep(); out.solved = $("coachSay").hidden;
      check.solved = []; $("coachSay").hidden = false; coachSaid = { kind: "wrong", id: "one", q: 0 };
      cur.step = 2; coachStep(); out.left = $("coachSay").hidden;
      $("coachSay").hidden = false; coachSaid = { kind: "done", id: "one", q: 0 }; coachSync("home"); out.screen = $("coachSay").hidden;
      return out;
    """)
    assert got == {"same": False, "solved": True, "left": True, "screen": True}


# ---------- mute ----------
def test_mute_is_saved_with_progress_and_silences_only_his_own_first_word():
    got = run("""
      progress = { days: ["2026-12-01"], solved: {}, lessons: {} };
      coachSync("home"); coachOpen();
      const before = $("coachMute").attrs["aria-checked"];
      $("coachMute").fire("click");
      const on = { checked: $("coachMute").attrs["aria-checked"], saved: structuredClone(progress.coach), saves: saves.length };
      coachClose();
      const silent = coachSpeak("back");
      coachOpen();
      const stillAsks = coachChips("home").length, shown = $("coachMute").attrs["aria-checked"];
      $("coachMute").fire("click");
      coachClose();
      return { before, on, silent, stillAsks, shown, off: structuredClone(progress.coach), speaks: coachSpeak("back"),
        odd: [coachSaved({ coach: "yes" }), coachSaved({ coach: { mute: "true", quiet: "soon" } }), coachSaved(null), coachSaved({ coach: { mute: true, quiet: -4 } })] };
    """)
    assert got["before"] == "false"
    assert got["on"] == {"checked": "true", "saved": {"mute": True, "quiet": 0}, "saves": 1}
    assert got["silent"] is False and got["stillAsks"] == 2 and got["shown"] == "true", "muted: he says nothing first, and can still be asked"
    assert got["off"] == {"mute": False, "quiet": 0} and got["speaks"] is True
    assert got["odd"] == [{"mute": False, "quiet": 0}, {"mute": False, "quiet": 0}, {"mute": False, "quiet": 0}, {"mute": True, "quiet": 0}], "a saved value of the wrong kind counts as unset"


# ---------- the keyboard ----------
def test_the_drawer_opens_takes_the_keyboard_traps_tab_and_gives_focus_back_on_escape():
    got = run("""
      progress = { days: ["2026-12-01"], solved: {}, lessons: {} };
      const stops = ["coachClose", "coachMute", "chip0", "chip1"].map((id, i) => { const b = $(id); b.order = i + 1; return b; });
      $("coachDrawer").kids = stops; $("coachAnswer").order = 3.5;
      $("coachDrawer").contains = x => stops.includes(x) || x === $("coachAnswer");
      const key = (k, shift = false) => { const e = { key: k, shiftKey: shift, target: { closest: () => null }, prevented: false, stopped: false, preventDefault() { this.prevented = true; }, stopImmediatePropagation() { this.stopped = true; } }; for (const f of keydown) f(e); return e; };
      const out = {};
      coachSync("home"); coachSpeak("back");
      topBtn.fire("click");
      out.open = { drawer: $("coachDrawer").hidden, dim: $("coachDim").hidden, expanded: [topBtn.attrs["aria-expanded"], cornerBtn.attrs["aria-expanded"]], focus: [...focusLog], line: $("coachSay").hidden };
      stops[3].focus(); out.tabLast = [key("Tab").prevented, document.activeElement.id];
      out.shiftFirst = [key("Tab", true).prevented, document.activeElement.id];
      stops[1].focus(); out.tabMiddle = key("Tab").prevented;
      $("coachAnswer").focus(); out.tabFromAnswer = [key("Tab").prevented, document.activeElement.id];
      $("coachAnswer").focus(); out.shiftFromAnswer = [key("Tab", true).prevented, document.activeElement.id];
      document.activeElement = { id: "outside" }; out.tabFromOutside = [key("Tab").prevented, document.activeElement.id];
      focusLog.length = 0;
      const esc_ = key("Escape");
      out.escape = { drawer: $("coachDrawer").hidden, dim: $("coachDim").hidden, expanded: topBtn.attrs["aria-expanded"], focus: [...focusLog], stopped: esc_.stopped };
      out.tabWhenShut = key("Tab").prevented;
      topBtn.fire("click"); $("coachDim").fire("click"); out.outside = $("coachDrawer").hidden;
      topBtn.fire("click"); $("coachClose").fire("click"); out.closeButton = [$("coachDrawer").hidden, focusLog[focusLog.length - 1]];
      topBtn.fire("click"); topBtn.fire("click"); out.toggle = $("coachDrawer").hidden;
      topBtn.fire("click"); cur = { kind: "lesson", id: "one", step: 0 }; focusLog.length = 0; coachSync("lesson"); out.leaving = [$("coachDrawer").hidden, focusLog.length];
      return out;
    """)
    assert got["open"] == {"drawer": False, "dim": False, "expanded": ["true", "true"], "focus": ["coachClose"], "line": True}
    assert got["tabLast"] == [True, "coachClose"] and got["shiftFirst"] == [True, "chip1"], "Tab goes round inside the drawer"
    assert got["tabMiddle"] is False, "between its ends the browser moves focus as usual"
    assert got["tabFromAnswer"] == [True, "chip1"] and got["shiftFromAnswer"] == [True, "chip0"]
    assert got["tabFromOutside"] == [True, "coachClose"]
    assert got["escape"] == {"drawer": True, "dim": True, "expanded": "false", "focus": ["coachTop"], "stopped": True}
    assert got["tabWhenShut"] is False
    assert got["outside"] is True and got["closeButton"] == [True, "coachTop"] and got["toggle"] is True
    assert got["leaving"] == [True, 0], "another screen closes the drawer and leaves the keyboard alone"


def test_escape_closes_his_line_only_when_nothing_else_is_open():
    got = run("""
      progress = { days: ["2026-12-01"], solved: {}, lessons: {} };
      const key = () => { const e = { key: "Escape", target: { closest: () => null }, preventDefault() {}, stopImmediatePropagation() {} }; for (const f of keydown) f(e); };
      coachSync("home"); coachSpeak("back");
      $("drawer").hidden = false; key();
      const withNotebook = { hidden: $("coachSay").hidden, saves: saves.length };
      $("drawer").hidden = true;
      const others = {};
      tipFor = {}; key(); others.tip = [$("coachSay").hidden, saves.length]; tipFor = null;
      cbOpen = {}; key(); others.callback = [$("coachSay").hidden, saves.length]; cbOpen = null;
      trustOpen = {}; key(); others.trust = [$("coachSay").hidden, saves.length]; trustOpen = null;
      $("selbar").hidden = false; key(); others.picked = [$("coachSay").hidden, saves.length]; $("selbar").hidden = true;
      dialogOpen = {}; key(); others.dialog = [$("coachSay").hidden, saves.length]; dialogOpen = null;
      key();
      return { withNotebook, others, alone: { hidden: $("coachSay").hidden, saves: saves.length, quiet: coachNow().quiet } };
    """)
    assert got["withNotebook"] == {"hidden": False, "saves": 0}, "Escape was for the Notebook"
    assert got["others"] == {name: [False, 0] for name in ("tip", "callback", "trust", "picked", "dialog")}, "Escape was for a tip, a note, picked words or a dialog"
    assert got["alone"] == {"hidden": True, "saves": 1, "quiet": True}


# ---------- never a learning action ----------
def test_using_the_coach_never_touches_a_lesson_a_study_day_or_the_leaderboard():
    js = COACH_JS.read_text(encoding="utf-8")
    code = re.sub(r"//[^\n]*", "", js)
    assert not re.search(r"\.(step|done|checked|opened|filled) = ", code), "he never writes to a lesson's record"
    for banned in ("lp(", "markDay(", "boardCount(", "servedTo", "progress.days.push", "progress.solved["):
        if banned == "progress.solved[":
            assert code.count(banned) == 1 and "sol = progress.solved[id]" in code, "read once, to pick the work note"
        elif banned == "lp(":
            assert not re.search(r"(?<!\w)lp\(", code), "he reads progress.lessons and never makes a lesson record"
        else:
            assert banned not in code, banned
    assert 'feature: "coach"' in code
    page = page_source()
    feedback = cut(page, "function sendFeedback(", "\n}\n")
    assert "if (feedbackTo && request) feedbackTo({ request, feature, name, value, rationale" in feedback, "no request id, nothing sent"
    # the only thing he saves is his own two settings, and they are merged like the leaderboard switch
    save = cut(js, "function coachSave(", "\n}\n")
    assert js.count("saveProgress()") == 1 and "progress.coach = Object.assign(coachKept(), change);" in save and "saveProgress();" in save
    assert 'stampKeys(Object.keys(change).map(k => "coach." + k));' in save, "a press is the newest change, also in a tab that is behind"
    assert re.findall(r"store\.set\(([^,]+),", js) == ["COACH_KEY"] and 'const COACH_KEY = "drill-coach";' in js, "one small key of his own on this device"
    assert 'st["coach." + k] = t;' in cut(page, "function stampChanges(", "\n}\n")
    assert 'either("coach.mute", mc.mute, tc.mute) === true' in cut(page, "function mergeSince(", "\n}\n")


# ---------- the house rules, in his styles ----------
def test_his_styles_use_tokens_move_only_opacity_and_transform_and_keep_44px_targets():
    css = COACH_CSS.read_text(encoding="utf-8")
    frames = {name: body for name, body in re.findall(r"@keyframes ([\w-]+) \{((?:[^{}]*\{[^{}]*\})*)\s*\}", css)}
    assert set(frames) == {"coach-blink", "coach-ring", "coach-in", "coach-fade"}
    for name, body in frames.items():
        props = set(re.findall(r"([a-z-]+)\s*:", re.sub(r"[\d.%,\s]+\{|from\s*\{|to\s*\{", "{", body)))
        assert props <= {"transform", "opacity"}, (name, props)
    for rule in re.findall(r"(?:animation|transition)(?:-duration)?\s*:[^;}]*", css):
        assert not re.search(r"(?<![\w-])\d*\.?\d+m?s\b", rule), f"a duration written out instead of a token: {rule}"
    assert not re.search(r"(?<![\w&])#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(", css), "every colour is a token"
    assert "prefers-reduced-motion" not in css, "motion plays for everyone"
    tokens = (PAGE_PARTS.parent / "tokens.css").read_text(encoding="utf-8")
    for name in set(re.findall(r"var\((--[\w-]+)", css)) - {"--cs", "--coach-lift", "--toph"}:
        assert f" {name}:" in tokens, name
    assert "--dur-coach-blink: 11000ms;" in tokens
    # the button, the switch and the drawer's chips are 44px to tap; the small chip and close button on his line reach 44px with a pad
    assert ".coach-btn.top { position: relative; flex: none; width: 44px; height: 44px;" in css
    assert ".coach-btn { position: fixed; z-index: 30; right: 24px; bottom: calc(24px + var(--coach-lift, 0px)); width: 48px; height: 48px;" in css
    assert ".coach-switch { position: relative; flex: none; width: 52px; height: 44px;" in css
    assert ".coach-drawer .chipbtn { min-height: 44px;" in css and ".coach-form .btn, .coach-form .field { min-height: 44px; }" in css
    assert ".coach-x { position: relative; flex: none; width: 28px; height: 28px;" in css and ".coach-x::after { content: \"\"; position: absolute; inset: -8px; }" in css
    assert "min-height: 28px;" in css and '.coach-say .chipbtn::after { content: ""; position: absolute; inset: -8px 0; }' in css
    # a glass drawer 340px wide; on a phone a sheet no taller than 44vh over a dim layer
    assert "width: 340px;" in css and "background: var(--card-bg); border: 1px solid var(--card-line);" in css and "backdrop-filter: var(--aside-blur);" in css
    assert css.count("box-shadow: var(--pop-shadow);") == 2, "the line and the drawer float: one shadow that is valid in every look"
    phone = css[css.index("@media (max-width: 700px)"):]
    assert "max-height: 44vh;" in phone and ".coach-dim { background: var(--scrim);" in phone
    # nothing of his may lie over the bottom bar's button: his button, line and drawer all sit above the bar when there is one
    assert css.count("var(--coach-lift, 0px)") >= 5
    assert 'coachBtn' not in css and ".primary" not in css, "he adds no primary button of his own"
    page = page_source()
    assert "btn primary" not in cut(page, "<!-- The coach, everywhere", '<div class="scrim" id="scrim"')
