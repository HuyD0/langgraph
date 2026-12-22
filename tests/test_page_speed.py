"""The page opens without waiting for what it does not need yet, and answers a press without redoing work.

Python (Skulpt) is fetched the first time it is needed and never leaves Run stuck; boot draws Home once per
piece of news, not once per flag; the watcher that colours code boxes ignores changes that cannot hold one;
and a streamed answer redraws its own box. The page's own code is lifted from the source and run by node
where it can be."""

from __future__ import annotations

import json
import shutil
import subprocess

import pytest

from drill.content.build import PAGE_PARTS, STORY, page_source


def node_run(script: str) -> object:
    node = shutil.which("node")
    if not node:
        pytest.skip("node is not installed")
    out = subprocess.run([node, "-e", script], capture_output=True, text=True, encoding="utf-8")
    assert out.returncode == 0, out.stderr[-1500:]
    return json.loads(out.stdout)


# A stand-in for the page around loadPython: script tags that the test loads or fails by hand, and a timer
# the test fires by hand.
PYTHON_HARNESS = r"""
const tags = [], timers = [];
const document = { createElement: () => { const tag = { gone: false, remove() { tag.gone = true; } }; return tag; },
                   head: { appendChild: tag => tags.push(tag) } };
globalThis.setTimeout = f => { timers.push(f); return timers.length; };
globalThis.clearTimeout = () => {};
const tick = () => new Promise(done => setImmediate(done));
/*CODE*/
(async () => { const out = await (async () => { /*TEST*/ })(); console.log(JSON.stringify(out)); })();
"""


def python_loader(test: str) -> object:
    page = page_source()
    code = page[page.index("const PY_FILES = "):page.index("async function runPython(")]
    return node_run(PYTHON_HARNESS.replace("/*CODE*/", code).replace("/*TEST*/", test))


def test_python_is_fetched_when_first_needed_not_while_the_page_opens():
    page = page_source()
    assert '<script src="https://cdn.jsdelivr.net' not in page, "a script tag for Python holds up Home on every visit"
    assert page.count("https://cdn.jsdelivr.net/npm/skulpt@1.2.0/dist/skulpt.min.js") == 1
    assert page.count("https://cdn.jsdelivr.net/npm/skulpt@1.2.0/dist/skulpt-stdlib.js") == 1
    assert 'typeof Sk === "undefined"' not in page, "a run path gives up instead of fetching Python: use loadPython()"
    step = page[page.index("function setStep("):page.index("// One primary action per step.")]
    assert "if (i === 2 && !pk) { renderMine(); renderReal(); loadPython(); }" in step, "opening Build fetches Python quietly, ahead of the first Run"
    got = python_loader("""
      const first = loadPython(), again = loadPython(); await tick();   // two presses share one fetch
      const asked = tags.length, src = tags[0].src;
      globalThis.Sk = {}; tags[0].onload(); await tick();          // the engine, then its library
      const second = tags[1].src; Sk.builtinFiles = { files: {} }; tags[1].onload();
      const ready = [await first, await again];
      const after = tags.length; const later = await loadPython();
      return { asked, src, second, ready, later, added: tags.length - after };
    """)
    assert got["asked"] == 1 and got["src"].endswith("skulpt.min.js") and got["second"].endswith("skulpt-stdlib.js"), "one file at a time, in order"
    assert got["ready"] == [True, True] and got["later"] is True and got["added"] == 0, "once loaded, it is never fetched again"


def test_python_that_cannot_load_says_so_and_the_next_press_tries_again():
    got = python_loader("""
      const first = loadPython(); await tick(); tags[0].onerror(); const failed = await first;   // blocked, or offline
      const removed = tags[0].gone, before = tags.length;
      const second = loadPython(); await tick(); const retried = tags.length - before;
      timers[timers.length - 1](); const stalled = await second;                   // never answers: the wait runs out
      const third = loadPython(); await tick();
      globalThis.Sk = {}; tags[tags.length - 1].onload(); await tick();
      Sk.builtinFiles = { files: {} }; tags[tags.length - 1].onload();
      return { failed, removed, retried, stalled, third: await third };
    """)
    assert got["failed"] is False and got["removed"], "a failed fetch is reported and its tag is taken out"
    assert got["retried"] == 1, "the next press fetches again"
    assert got["stalled"] is False, "a fetch that never answers ends, so Run is never left waiting"
    assert got["third"] is True
    page = page_source()
    start = page.index("async function runTests() {")
    run = page[start:page.index("\n}\n", start)]
    assert run.index("await loadPython()") < run.index("busy = false; for (const b of runBtns())") < run.index("if (!ready)"), \
        "the Run buttons come back before the page says Python did not load"
    assert 'setResult("fail", "Python did not load", PY_MISSING)' in run
    for part in ("quick-code.js", "project.js"):
        text = (PAGE_PARTS / part).read_text(encoding="utf-8")
        assert "if (!await loadPython())" in text and "PY_MISSING" in text and "button.disabled = busy = false" in text, part
    message = page[page.index('const PY_MISSING = "') + len('const PY_MISSING = "'):].split('"', 1)[0]
    assert message == "Python could not load on this network. Check your connection, then run it again."


def test_boot_draws_home_once_for_everything_the_backend_says():
    page = page_source()
    boot = page[page.index("// ---------- boot ----------"):]
    backend = boot[boot.index("const { s, db, user } = backend;"):boot.index("if (db && user) {")]
    assert backend.count("renderHome()") == 1 and "if (redraw && !cur) renderHome();" in backend
    assert backend.index("if (redraw && !cur) renderHome();") < backend.index('dispatchEvent(new Event("deckready"))')
    for flag in ("teamOn = true", "moreDecks = backend.decks", "deckOn = true", '$("deckNav").hidden = false'):
        assert backend.index(flag) < backend.index("if (redraw && !cur) renderHome();"), flag
    first = boot[:boot.index("(async () => {")]
    assert "renderGlossary()" not in first and "renderGrowth()" not in first, "the Notebook is drawn when it opens"
    assert "renderStudy();" in first, "Home shows the study list row, so that one stays"
    notebook = (PAGE_PARTS / "notebook.js").read_text(encoding="utf-8")
    assert "if (!nbDrawn) { nbDrawn = true; renderGrowth(); renderGlossary(); }" in notebook
    assert "const SEARCH_INDEX = " not in page and page.count("searchIndex()") == 2, "the search index is made on first use"


def test_the_code_watcher_ignores_changes_that_cannot_hold_a_code_box():
    page = page_source()
    start = page.index("const NO_CODE_INSIDE = ")
    code = page[start:page.index("{ let queued = false;", start)]
    got = node_run(code + """
      const el = (inside, fx) => ({ nodeType: 1, closest: sel => sel === NO_CODE_INSIDE && inside ? {} : null, matches: () => !!fx });
      const text = parent => ({ nodeType: 3, parentElement: parent });
      const rec = (target, added = [], removed = [], type = "childList") => ({ target, addedNodes: added, removedNodes: removed, type });
      console.log(JSON.stringify([
        noCodeChange(rec(el(true))),                                   // the editor's colouring, the banner's drawing
        noCodeChange(rec(text(el(true)), [], [], "characterData")),
        noCodeChange(rec(el(false), [el(false, true)])),               // an effect added to a lesson
        noCodeChange(rec(el(false), [], [el(false, true)])),           // and taken away
        noCodeChange(rec(el(false), [el(false)])),                     // a real change: a step was drawn
        noCodeChange(rec(el(false), [el(false, true), el(false)])),
        noCodeChange(rec(text(el(false)), [], [], "characterData")),
        noCodeChange(rec(el(false), [text(el(false))])),               // plain text put into a box
      ]));""")
    assert got == [True, True, True, True, False, False, False, False]
    watch = page[page.index("{ let queued = false;"):].split("\n", 4)
    assert "records.every(noCodeChange)" in "\n".join(watch[:4]) and "childList: true, subtree: true, characterData: true" in "\n".join(watch[:4])
    colour = page[page.index("function colourCode() {"):start]
    assert "scrollWidth" not in colour, "colourCode measures every box again on every change: use wideNow on the changed ones"


def test_home_measures_every_sticker_before_marking_any():
    page = page_source()
    start = page.index("function markTrails() {")
    trails = page[start:page.index("\n}\n", start)]
    assert trails.count("offsetTop") == 1 and "tops = kids.map(k => k.offsetTop)" in trails and "tops[i + 1] === tops[i]" in trails


def test_answers_that_arrive_after_a_lesson_is_open_add_ask_and_leave_the_step_alone():
    """The prepared answers are the last block in the page. A lesson drawn before them gains its questions
    when they arrive, and nothing else on the step is drawn again."""
    page = page_source()
    assert 'document.addEventListener("DOMContentLoaded", askArrives);' in page
    assert "setStep(cur.step, true); });" not in page, "a late block must not redraw the whole step"
    ask = (PAGE_PARTS / "ask.js").read_text(encoding="utf-8")
    code = ask[ask.index("let PREP = null;"):ask.index("// His face says what kind of reply it is")]
    got = node_run(r"""
      let boxText = null, sample = null, askBusy = false, solved = [false];
      const askThreads = {}, cur = { kind: "lesson", id: "a", step: 0 };
      const document = { readyState: "loading" };
      const pane = { hidden: false, html: "<p>picture on step 3</p>", writes: 0, swaps: 0,
        querySelector(sel) {
          if (sel !== ".asklesson" || !pane.html.includes('class="asklesson"')) return null;
          return { querySelector: () => pane.html.includes("data-askq") ? {} : null,
                   set outerHTML(h) { pane.swaps++; pane.html = pane.html.slice(0, pane.html.indexOf("<section")) + h; } };
        },
        insertAdjacentHTML(where, h) { pane.writes++; pane.where = where; pane.html += h; },
        set innerHTML(h) { throw new Error("the whole step was drawn again"); } };
      const $ = id => id === "prepData" ? (boxText === null ? null : { textContent: boxText }) : id === "paneText" ? pane : null;
      const esc = s => s, askThreadHtml = () => "", askChips = () => [{ q: "What is it?", key: "explain:idea" }];
      const checkState = () => ({ at: 0, solved }), checkQs = () => [[]];
    """ + code + r"""
      const out = {};
      out.early = askPanel();                                   // the lesson is drawn before the block exists
      askArrives(); out.stillNone = pane.writes;                // nothing to add yet
      boxText = JSON.stringify({ a: { "explain:idea": { q: "What is it?", a: "An answer." } } });
      document.readyState = "interactive";
      askArrives();
      out.writes = pane.writes; out.where = pane.where;
      out.kept = pane.html.startsWith("<p>picture on step 3</p>"); out.chip = pane.html.includes('data-askq="0"');
      askArrives(); out.again = pane.writes + pane.swaps;       // its questions are drawn: left alone
      pane.html = "<p>question</p>"; pane.writes = 0; cur.step = 1;
      askArrives(); out.unsolved = pane.writes;                 // Check keeps Ask back until the answer is right
      solved = [true]; askArrives(); out.solved = pane.writes;
      pane.html = "<p>old</p>"; pane.writes = 0; pane.hidden = true; cur.step = 2;
      askArrives(); out.hidden = pane.writes;                   // the code editor is showing: this pane is not
      console.log(JSON.stringify(out));
    """)
    assert got == {"early": "", "stillNone": 0, "writes": 1, "where": "beforeend", "kept": True, "chip": True,
                   "again": 1, "unsolved": 0, "solved": 1, "hidden": 0}


def test_a_streamed_study_answer_redraws_its_own_box():
    study = (PAGE_PARTS / "study-list.js").read_text(encoding="utf-8")
    start = study.index("async function streamInto(")
    stream = study[start:study.index("\n}\n", start)]
    assert "const box = document.getElementById(liveId(it));" in stream
    assert "if (box) box.innerHTML = liveHtml(s);" in stream and "else renderStudy();" in stream
    assert study.count('id="${esc(liveId(it))}"') == 2, "the explanation and the follow-up answer each carry the id"
    live = next(line for line in study.splitlines() if line.startswith("const liveHtml = "))
    assert "${esc(s.q)}" in live and live.count("fmt(") == 2, "what the model writes still goes through fmt, and the question through esc"


def test_the_film_draws_a_paused_sky_once_and_measures_only_when_sizes_change():
    engine = (STORY / "engine.js").read_text(encoding="utf-8")
    assert "if (F.paused && !B.wait) { if (skyDirty || view.stale) drawSky(F.fade); return; }" in engine
    assert "function setPaused(v) { F.paused = v; skyDirty = true;" in engine
    assert 'addEventListener("resize", () => { view.stale = true; });' in engine
    assert '$("bar-top-h")' not in engine and engine.count(".offsetHeight") == 1 and engine.count("canvas.clientWidth") == 1
    start = engine.index("function drawSky(fade) {")
    sky = engine[start:engine.index("\n}\n", start)]
    assert "if (view.stale) measure();" in sky and "clientWidth" not in sky
