"""The platform deck: its source in ``deck/``, its built page in ``src/drill/content/deck.html``.

``deck/`` is a copy of a deck authored elsewhere (deck/README.md). ``node deck/build.mjs`` builds the
page on a developer machine or a CI runner, never on the app: ``deck/**`` is not synced, and there is
no ``package.json`` at the root, which would make Databricks Apps run npm on every deploy.

The words a viewer reads for the branch, the environment's folder, the repos and the stacks are
tokens (``__DECK_BRANCH__``) with public defaults in ``deck/words.json``; a work copy builds its own
page from an overlay with ``--words`` (docs/PORTING.md). The tests below need Node for the builds
and skip without it.
"""

from __future__ import annotations

import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
DECK = ROOT / "deck"
PAGE = ROOT / "src" / "drill" / "content" / "deck.html"
WORDS = json.loads((DECK / "words.json").read_text(encoding="utf-8"))
TOKEN = re.compile(r"__DECK_([A-Z0-9_]+?)(?:_CAP)?__")
OVERLAY = ROOT / "content-packs" / "internal" / "deck"


def token_name(key: str) -> str:
    return key.upper().replace(".", "_")


def node() -> str:
    found = shutil.which("node")
    if not found:
        pytest.skip("node is not installed (the deck's build needs Node 18 or newer)")
    return found


def build(*args: str) -> subprocess.CompletedProcess:
    return subprocess.run([node(), "deck/build.mjs", *args], cwd=ROOT, capture_output=True, text=True, timeout=300)


def test_there_is_no_package_json_at_the_root():
    """Databricks Apps runs npm install and npm run build when the app has one; the deck needs neither."""
    assert not (ROOT / "package.json").exists()


def test_the_built_page_is_there_and_small_enough_to_sync():
    assert PAGE.is_file(), "src/drill/content/deck.html is missing: node deck/build.mjs, then commit it"
    assert PAGE.stat().st_size <= 8_000_000, "the deck must stay well under the 10 MB a synced file may be"
    assert PAGE.read_text(encoding="utf-8").startswith("<title>"), "whole_page() moves the leading title and links into the head"


def test_the_guides_drawing_functions_are_still_in_horizon_js():
    """The deck embeds horizon.js and calls these four (the build checks it too, with Node)."""
    horizon = (ROOT / "src" / "drill" / "content" / "page" / "horizon.js").read_text(encoding="utf-8")
    for name in ("hzSorcerer", "hzFace", "hzDriftStack", "hzSpirit"):
        assert re.search(rf"^(?:function|const) {name}\b", horizon, re.M), f"horizon.js has no function {name}; the deck's guide calls it"


def test_standalone_guide_has_the_same_drawings_without_course_state():
    horizon = (PAGE.parent / "page/horizon.js").read_text(encoding="utf-8")
    guide = PAGE.read_text(encoding="utf-8").split("window.__DD=", 1)[1].split(";window.__DD_CSS=", 1)[0]
    for unused in ("horizonHtml", "horizonStrike", "hzCoach", "hzFigure", "drill-hz-won"):
        assert unused not in guide
    # Run the isolated guide first. A dependency on a course-only global must fail.
    draw = """
      function draw(g) {
        return [g.hzFace("answer"), g.hzDriftStack(320, 96, .5, .4), g.hzSpirit(20, 30, 1, .5),
                ...[0, .5, 1].map(power => g.hzSorcerer(30, 90, 200, 60, power, 2))];
      }
    """
    probe = (draw + "const actual = draw(" + guide + ");\n{\n" + horizon +
             "\nconst expected = draw({hzFace, hzDriftStack, hzSpirit, hzSorcerer});\n"
             "require('node:assert/strict').deepEqual(actual, expected);\n}")
    subprocess.run([node()], input=probe, text=True, check=True, timeout=20)


def test_every_word_has_a_token_and_every_token_a_word():
    seen = set()
    for folder in ("src", "example", "content"):
        for path in (DECK / folder).rglob("*"):
            if path.is_file() and path.suffix not in {".jpg", ".png"}:
                seen.update(TOKEN.findall(path.read_text(encoding="utf-8", errors="replace")))
    seen.update(TOKEN.findall((DECK / "build.mjs").read_text(encoding="utf-8")))
    assert seen == {token_name(k) for k in WORDS}


def test_the_committed_page_is_what_the_build_makes():
    """A change to deck/ or to horizon.js needs the page built again (node deck/build.mjs)."""
    r = build("--verify")
    assert r.returncode == 0, (r.stdout + r.stderr)[-2000:]


def test_warehouse_key_check_and_plan_have_different_jobs(tmp_path):
    """Run the checker learners see. A valid key can still have an invalid value."""
    example = DECK / "example"
    config = tmp_path / "config"
    shutil.copytree(example / "config-repo", config)
    path = config / "environments/dev/platform-team/warehouses.yml"
    before = path.read_text(encoding="utf-8")

    def check(edit):
        path.write_text(before.replace("auto_stop_mins: 10", edit, 1), encoding="utf-8")
        return subprocess.run(
            [sys.executable, str(config / "scripts/check_config.py"), "--runbook", str(example / "runbook-repo")],
            capture_output=True, text=True, timeout=15,
        )

    assert check("auto_stop_mins: 20").returncode == 0
    assert check("auto_stop_mins: 0").returncode == 0
    typo = check("auto_stop_min: 10")
    assert typo.returncode == 1 and "auto_stop_min" in typo.stdout
    module = example / "module-repo/variables.tf"
    assert "w.auto_stop_mins >= 1" in module.read_text(encoding="utf-8")


def test_the_training_review_covers_the_questions_and_every_practice_step():
    """A change to the bank or the practice checklist needs a corresponding review."""
    review = (ROOT / "docs/PLATFORM_TRAINING_REVIEW.md").read_text(encoding="utf-8")
    source = (DECK / "src/scenes/05-place.js").read_text(encoding="utf-8")
    questions = source.split("const CHECKS = [", 1)[1].split("\n  ];", 1)[0]
    checks = re.findall(r'^\s*\{ id: "([^"]+)"', questions, re.M)
    prompts = sum(p.read_text(encoding="utf-8").count("predict: {") for p in (DECK / "src/scenes").glob("*.js"))
    items, practice = review.split("## Practice checklist")
    grades = r"^\| ([^|]+) \| [ABC] \| [ABC] \|"
    reviewed = re.findall(grades, items, re.M)
    assert sorted(checks) == sorted(x for x in reviewed if not x.startswith("P-"))
    assert prompts == sum(x.startswith("P-") for x in reviewed)
    rows = source.split("Deck.training = [", 1)[1].split("\n  ];", 1)[0]
    assert len(re.findall(grades, practice, re.M)) == rows.count("{ id: ")
    # Every practice task has a lesson. Only tasks with a matching question offer a quiz.
    assert rows.count(" at: ") == rows.count("{ id: ")
    links = re.findall(r'test: "([^"]+)"', rows)
    assert len(links) == 10 and set(links) <= set(checks)


def test_the_deck_has_no_list_of_all_slides_and_still_reviews_a_chapter():
    """The bar's grid button, its O key and its help rows are gone; the reference book still opens chapter review."""
    page = PAGE.read_text(encoding="utf-8")
    shell = (ROOT / "src/drill/server/deck-shell.html").read_text(encoding="utf-8")
    for gone in ("All slides", "b-over", "toggleOverview", "Tap the grid", "O or Esc"):
        assert gone not in page, gone
    assert "b-over" not in shell
    # No key opens a list: O is not read anywhere, and Esc only closes what is open.
    assert 'k === "o"' not in page and 'k === "O"' not in page and 'get("overview")' not in page
    # Review a chapter is a row of Lesson review and of the final card, and draws the same list of stops.
    assert '<div id="overview" role="dialog" aria-label="Review a chapter" hidden></div>' in page
    assert 'opens: "review"' in page and "UI.openReview = function" in page
    assert "<h2>Review a chapter</h2>" in page and "window.__DECK_THUMBS" in page
    assert '["Esc", "Close what is open"]' in page


def test_a_canary_set_of_words_replaces_every_word_a_viewer_reads(tmp_path):
    """Every value a made-up code, so any default word left in a file's title or path was never a token.
    (``main.tf`` and the ``file.*`` words are file names: a file's own title keeps its real name.)"""
    # each the length of its default, so every length budget the build checks stays the same
    # "file.*" words keep their own names: they are file names, and the deck checks what it says about
    # them (a line calls variables.tf a standard name only while it is one: build.mjs, "what's in each repo")
    canary = {k: "./" if k == "drill.link" else v if k.startswith("file.") else ("ZZ" + "abcdefghijklmnopqrstuvwxyz"[i] + "x" * len(v))[: max(3, len(v))] for i, (k, v) in enumerate(WORDS.items())}
    (tmp_path / "words.json").write_text(json.dumps(canary), encoding="utf-8")
    out = tmp_path / "deck.html"
    r = build("--words", str(tmp_path / "words.json"), "--out", str(out))
    assert r.returncode == 0, (r.stdout + r.stderr)[-2000:]
    page = out.read_text(encoding="utf-8")
    assert not re.search(r"__DECK_[A-Z0-9_]+__", page)
    for k, v in canary.items():
        assert v in page, f"no {k} in the page"
    start = page.index("window.__DECK_SOURCES=") + len("window.__DECK_SOURCES=")
    sources, _ = json.JSONDecoder().raw_decode(page[start:])
    assert sources, "the page embeds no sources"
    # "file.*" words are file names (like main.tf): a file's own title keeps its real name
    defaults = [v for k, v in WORDS.items() if k != "drill.link" and not k.startswith("file.")]
    left = []
    for key, rec in sources.items():
        for field in ("title", "short", "display", "tag", "cmd"):
            text = (rec.get(field) or "").replace("main.tf", "")
            left += [f"{key} {field}: {w}" for w in defaults if re.search(rf"(?<![\w-]){re.escape(w)}(?![\w-])", text)]
    assert not left, "default words in what a viewer reads:\n" + "\n".join(left)


def test_the_build_writes_into_a_pack_folder_only_when_it_has_its_pack_yaml(tmp_path):
    """The app reads every folder DRILL_CONTENT_PACKS names as a pack: one without pack.yaml stops it at
    start-up, so the build never makes one."""
    out = tmp_path / "content-packs" / "internal" / "deck" / "deck.html"
    done = build("--out", str(out))
    assert done.returncode == 1 and "has no pack.yaml" in done.stderr
    assert not (tmp_path / "content-packs").exists()


@pytest.mark.skipif(not ((ROOT / "UPSTREAM").is_file() and (OVERLAY / "words.json").is_file()), reason="only in a work copy with a deck overlay")
def test_the_work_copys_deck_is_what_its_words_make():
    """After an upstream merge that touches deck/ or horizon.js, the overlay page is built again."""
    r = build("--words", str(OVERLAY / "words.json"), "--out", str(OVERLAY / "deck.html"), "--verify")
    assert r.returncode == 0, (r.stdout + r.stderr)[-2000:]


def test_your_own_ticket_knows_every_line_it_answers():
    """A right line it does not accept, or a hint for a line that is not there, would mislead a learner."""
    ticket = (DECK / "src/scenes/45-ticket.js").read_text(encoding="utf-8")
    on_screen = set(re.findall(r'\d+: "(plan-[a-z]+)"', ticket))
    named = set(re.findall(r'target: "(plan-[a-z]+)"', ticket))
    for more in re.findall(r"also: \[(.*?)\]", ticket):
        named.update(re.findall(r'"(plan-[a-z]+)"', more))
    for hints in re.findall(r"miss: \{(.*?)\}", ticket):
        named.update(re.findall(r'"(plan-[a-z]+)":', hints))
    assert {"plan-made", "plan-changed", "plan-sum", "plan-mine"} <= named
    assert named == on_screen


ORDER = ["mission", "path", "trouble", "failed", "manual", "undo", "rename", "ticket", "end", "job", "merge", "deep"]


def _stops():
    """Every stop in the order the page plays them: the scene files by name, then the stops in each."""
    text = "\n".join(f.read_text(encoding="utf-8") for f in sorted((DECK / "src/scenes").glob("*.js")))
    return re.findall(r"Deck\.place\.stop\(\{\s*id: \"([a-z]+)\"", text), text


def test_chapter_stops_follow_next_and_leave_the_bookmark_alone():
    """Visiting a step in Review or jumping ahead should not spend a planned stop."""
    source = (DECK / "src/engine/43-chapters.js").read_text(encoding="utf-8")
    setup = """
    const assert = require("node:assert/strict");
    const document = {getElementById: () => ({}), addEventListener() {}};
    const saved = new Map();
    const localStorage = {getItem: k => saved.get(k), setItem: (k,v) => saved.set(k,v)};
    const state = {learned: {}, atKey: "path.4"};
    const steps = [];
    for (const [scene, count] of [["path",16], ["trouble",1], ["failed",2], ["manual",2],
                                  ["undo",3], ["rename",4], ["ticket",9], ["end",1]]) {
      for (let beat=0; beat<count; ++beat) steps.push({scene, beat, index:steps.length, def:{card:{title:scene}}});
    }
    let answered = false;
    const Deck = {
      state, map: {on:true}, lookup: {on: () => state.lookup}, esc: String, ui: {finalAnswered: () => answered}, stepList: () => steps,
      goalList: () => ({goals: [{n:1, card:steps[0], reached:steps[15]},
                               {n:2, card:steps[16], reached:steps[27]}], final:steps.at(-1), optional:[]})
    };
    saved.set("deck.at", "undo.0");
    saved.set("deck.route.v1", JSON.stringify({stop:"path.4", shift:true}));
    """
    check = """
    const [one, two] = route().chapters;
    // The opening card prefers an unfinished game, including after a reload or a chapter restart.
    let first = "Play First Train", watch = "Play Night Watch", friday = "Play Friday’s shift";
    Object.assign(Deck, {firstTrain:{label:()=>first}, nightWatch:{label:()=>watch},
      friday:{available:()=>true, label:()=>friday}});
    assert.equal(shortcut().id, "first-train");
    assert.equal(totals(), "0 of 2 chapters complete");
    watch = "Resume Night Watch";
    assert.deepEqual(shortcut(), {id:"night-watch", label:watch});
    document.querySelector = () => null;
    document.querySelectorAll = () => [];
    friday = "Resume Friday · Finance";
    refresh("friday");
    lastGame = undefined;
    assert.deepEqual(shortcut(), {id:"friday", label:friday});
    friday = "Friday’s shift · Debrief";
    Deck.friday.cleared = true;
    assert.equal(shortcut().id, "night-watch");
    assert.match(totals(), /^0 of 2 chapters complete.*1 game cleared/);
    assert.match(ticket("friday", "data-route"), /Replay.*data-route="debrief">Debrief/);
    first = "Replay First Train";
    Deck.firstTrain.cleared = true;
    assert.match(totals(), /2 games cleared/);
    assert.match(ticket("first-train", "data-route"), /First Train.*Cleared.*Replay/);
    assert.match(ticket("first-train", "data-act"), /Replay First Train/);
    first = "Resume First Train";
    assert.match(ticket("first-train", "data-route"), /First Train.*Cleared.*Resume/);
    assert.equal(shortcut().id, "first-train");
    assert.equal(saved.get("deck.at"), "undo.0");
    assert.equal(JSON.parse(saved.get("deck.route.v1")).stop, "path.4");
    for (const part of [one,two]) {
      for (const i of part.steps.keys()) assert.match(plan(part, i), /data-stop/);
    }
    assert.deepEqual(progress(1), {count:0, total:15});
    assert.doesNotMatch(row(one, one, "mission.0"), /In progress|Practice/);
    assert.match(row(one, one, "mission.0"), /Learn · Chapter 1 · 15 steps/);
    assert.equal("shift" in read(), false);
    assert.equal(read().stop, "path.4");
    assert.match(opening(1), /planned.*Steps 1–4. Your stopping point/);
    assert.match(opening(2), /Friday. Review the week. Step 11/);
    assert.match(plan(two, 4), /Steps 5–7/);
    assert.match(plan(two, 4), /Steps 5–11/);
    state.lookup = {at: "undo.0"};
    assert.doesNotMatch(opening(1), /planned/);
    assert.equal(advance(), undefined);
    state.lookup = null;
    assert.equal(advance().reached, true);
    assert.equal(advance().reached, false);
    state.atKey = "path.15";
    assert.equal(advance().celebrate, false);
    assert.equal(complete(one), false);
    assert.deepEqual(progress(1), {count:2, total:15});
    assert.doesNotMatch(opening(1), /planned|visited/);
    for (const step of two.steps.slice(0,-1)) state.learned[key(step)] = true;
    assert.deepEqual(progress(2), {count:10, total:11});
    state.atKey = "rename.3";
    assert.equal(advance().celebrate, true);
    assert.deepEqual(progress(2), {count:11, total:11});
    assert.match(totals(), /^1 of 2 chapters complete.*2 games cleared/);
    assert.match(row(two, one, "path.3"), /Chapter 2 · Complete.*Review/);
    assert.equal(opening(2).match(/visited/g).length, 5);
    assert.equal(advance().celebrate, false);
    assert.equal(saved.get("deck.at"), "undo.0");
    assert.equal(JSON.parse(saved.get("deck.route.v1")).stop, "");
    for (const step of route().project.steps) state.learned[key(step)] = true;
    assert.equal(complete(route().project), false);
    answered = true;
    assert.equal(complete(route().project), true);
    // Optional training keeps the saved step in the middle of the course, but not after its end.
    const moves = [];
    let place = "path.3";
    Object.assign(Deck.lookup, {place: () => place, go: (...to) => moves.push(["look", ...to]), end(){}});
    Deck.nav = {goto: (...to) => moves.push(["move", ...to])};
    const course = {id:"merge", steps:[{scene:"merge", beat:0}], start:{scene:"merge", beat:0}};
    route().more.push(course);
    [selected, target] = [course, course.start];
    record.stop = "path.4";
    go();
    assert.equal(record.stop, "path.4");
    place = "end.0"; go();
    assert.deepEqual(moves, [["look","merge",0], ["move","merge",0]]);
    // Starting again: the lights stay on, but no chapter is done until it is done again.
    reset();
    answered = false;
    assert.ok(state.learned["ticket.8"]);
    for (const part of route().all) assert.equal(complete(part), false);
    assert.deepEqual([progress(1).count, progress(2).count], [0, 0]);
    assert.match(totals(), /^0 of 2 chapters complete.*2 games cleared/);
    record = undefined;  // the same after a reload
    assert.deepEqual([progress(1).count, progress(2).count], [0, 0]);
    learned("path.1");
    record = undefined;
    assert.equal(progress(1).count, 1);
    for (const step of one.steps.slice(0,-1)) learned(key(step));
    state.atKey = "path.15";
    assert.equal(advance().celebrate, true);
    for (const step of route().project.steps) learned(key(step));
    answered = true;
    assert.equal(complete(route().project), true);
    """
    subprocess.run([node()], input=(setup + source + check).encode("utf-8"), check=True, timeout=20)


def test_first_train_keeps_the_lesson_separate_and_requires_a_safe_file_and_confirmation():
    engine = DECK / "src/engine"
    clock = (engine / "46-idle.js").read_text(encoding="utf-8")
    mission = (engine / "47-first-train.js").read_text(encoding="utf-8")
    setup = """
    const assert = require("node:assert/strict");
    const Deck = {};
    const saves = new Map([["deck.at","undo.0"],["deck.route.v1","lesson"]]);
    const localStorage = {getItem:k=>saves.get(k), setItem:(k,v)=>saves.set(k,v)};
    """
    check = """
    const sample = Deck.idle.sample;
    assert.equal(sample(10,9.99).off,false);
    assert.equal(sample(10,10).off,true);
    assert.equal(sample(10,15).idle,10);
    assert.equal(sample(20,15).idle,15);
    assert.equal(sample(20,15).off,false);
    assert.deepEqual(load(),initial());
    assert.deepEqual(restore({at:"dawn",timer:10,copy:false}),initial());
    assert.deepEqual(restore({at:"plan",timer:10,copy:true,long:true}),initial(true));
    assert.deepEqual(restore({at:"bogus",timer:10}),initial());
    assert.match(label(),/Play/);
    state=initial(); save(); state=undefined;
    assert.match(label(),/Resume/);  // Opening the file already started the mission.
    // A saved draft from the old picker can contain the same name on both lines.
    // The player was checking the already correct timer when they left.
    const duplicate={...initial(),copy:true,timer:10,sizeKey:"auto_stop_mins",timeKey:"auto_stop_mins"};
    const timerEdit=restore({...duplicate,at:"lookup",field:"timeKey",repo:"runbook"});
    assert.deepEqual(move(timerEdit,"back"),duplicate);
    const wrongTimer=move(timerEdit,"cluster_size");
    assert.equal(move(wrongTimer,"apply").timeKey,"auto_stop_mins");
    const confirmed=move(timerEdit,"auto_stop_mins");
    assert.equal(confirmed.at,"lookup");
    assert.deepEqual(move(confirmed,"sizeKey"),move(duplicate,"sizeKey"));
    const sizeEdit=move(duplicate,"sizeKey");
    assert.equal(sizeEdit.repo,"runbook");
    assert.equal(move(sizeEdit,"apply").sizeKey,"auto_stop_mins");
    const proposed=move(sizeEdit,"cluster_size");
    assert.equal(proposed.at,"lookup");
    assert.equal(proposed.sizeKey,"auto_stop_mins");
    assert.deepEqual(restore(proposed),proposed);
    assert.equal(restore({...proposed,pick:"other"}).pick,null);
    assert.equal(move(move(proposed,"module"),"apply").sizeKey,"auto_stop_mins");
    assert.deepEqual(move(proposed,"back"),duplicate);
    assert.deepEqual(move(restore(proposed),"back"),duplicate);
    const corrected=move(proposed,"apply");
    assert.deepEqual(corrected,{...duplicate,sizeKey:"cluster_size"});
    assert.equal(move(corrected,"send").at,"preview");
    let s = initial();
    for (const long of [false,true]) {
      assert.equal(s.long,long);
      const draft=scene(s);
      assert.match(draft[6],/Restore entry/);
      assert.match(draft[3],new RegExp(target(s)+" idle minutes"));
      assert.doesNotMatch(draft[6],/lever/);
      assert.match(scene(move(s,"switch"))[6],/Remove entry/);
      if (!long) assert.match(scene(move(s,"switch"))[4],/runbook/);
      assert.equal(move(s,"merge"),s);
      assert.equal(move(s,"send"),s); // A misspelled key cannot make a plan.
      const field=long?"sizeKey":"timeKey";
      const lookup=move(s,field);
      for (const repo of ["config","module"]) {
        const page=move(lookup,repo);
        assert.equal(move(page,"cluster_size"),page);
        assert.deepEqual(restore(page),page);
      }
      const docs=move(lookup,"runbook");
      const bad=move(docs,keys[long?1:0]);
      assert.equal(move(bad,"send"),bad);
      assert.equal(move(bad,"apply")[field],s[field]);
      const choice=move(docs,keys[long?0:1]);
      assert.equal(choice[field],s[field]);
      assert.equal(choice.at,"lookup");
      s=move(choice,"apply");
      assert.equal(s.at,"yard");
      s=move(s,"send");
      assert.match(planLines(s),/2 to destroy/);
      assert.equal(move(s,"review"),s);
      // Editing a proposed change returns to that same draft, including its timer.
      const edit = move(s,"revise");
      assert.deepEqual(edit,{...s,at:"yard"});
      s=move(edit,"switch");
      s=move(s,"send");
      assert.match(planLines(s),/0 to destroy/);
      assert.equal(move(s,"review"),s);
      const editTimer = move(s,"revise");
      assert.equal(editTimer.copy,true);
      assert.equal(editTimer.timer,s.timer);
      s=move(editTimer,"timer");
      s=move(move(s,"send"),"review");
      assert.equal(s.at,"review");
      assert.equal(move(s,"signal"),s);
      s=move(s,"merge");
      assert.equal(s.at,"plan");
      assert.equal(move(s,"blocked"),s);
      assert.equal(move(s,"arrive"),s);
      state=s; save(); state=undefined;
      assert.deepEqual(load(),s);
      assert.match(label(),/Resume/);
      if (!long) {
        assert.equal(move(s,"signal"),s);
        assert.equal(move(s,"flag-add"),s);
        const flagged=move(s,"flag-delete");
        assert.deepEqual(restore(flagged),flagged);
        assert.equal(move(flagged,"signal"),flagged);
        assert.deepEqual(move(flagged,"replan"),s);
        s=move(flagged,"restore");
        assert.equal(s.at,"yard");
        assert.equal(s.copy,false);
        assert.equal(s.cleared,false);
        assert.deepEqual(restore(s),s);
        const unchanged=move(s,"send");
        assert.equal(move(unchanged,"review"),unchanged);
        s=move(move(move(s,"switch"),"send"),"review");
        assert.equal(s.cleared,false);
        assert.deepEqual(restore(s),s);
        s=move(s,"merge");
        assert.equal(s.cleared,true);
        assert.deepEqual(restore(s),s);
      } else assert.equal(move(s,"flag-delete"),s);
      s=move(s,"signal");
      assert.equal(s.at,"apply");
      assert.deepEqual(restore(s),move(s,"arrive"));
      s=move(s,"arrive");
      assert.match(scene(s)[5],/Run on shared.*Run on data-science/);
      assert.equal(move(s,"shared"),s);
      s=move(s,"run");
      assert.equal(s.at,"idle");
      assert.equal(sample(s.timer,15).off,!long);
      assert.equal(move(s,"deliver",9),s);
      s=move(s,"deliver",15);
      assert.equal(s.at,"update");
      s=move(s,"depart");
      assert.equal(s.at,"dawn");
      state=s; save(); state=undefined;
      assert.equal(load().at,"dawn");
      assert.match(label(),/Replay/);
      assert.equal(Deck.firstTrain.cleared,true);
      s=move(s,"again");
      state=s; save(); state=undefined;
      assert.equal(Deck.firstTrain.cleared,true);
      assert.match(label(),/Resume/);
    }
    assert.deepEqual(s,{...initial(),won:true});
    assert.equal(saves.get("deck.at"),"undo.0");
    assert.equal(saves.get("deck.route.v1"),"lesson");
    """
    script = setup + "{" + clock + "}\n" + mission + check
    subprocess.run([node()], input=script.encode("utf-8"), check=True, timeout=20)


def test_night_watch_requires_evidence_repairs_the_file_and_leaves_lessons_alone():
    source = (DECK / "src/engine/48-night-watch.js").read_text(encoding="utf-8")
    setup = """
    const assert = require("node:assert/strict"), Deck = {};
    const saved = new Map([["deck.at","retry.0"],["deck.route.v1","lesson"],
                           ["deck.first-train.v1","other game"]]);
    const localStorage = {getItem:k=>saved.get(k), setItem:(k,v)=>saved.set(k,v)};
    """
    check = """
    assert.deepEqual(load(),initial());
    assert.deepEqual(restore({...initial(),phase:"away"}),initial());
    assert.deepEqual(restore({...initial(),at:"missing"}),initial());
    assert.deepEqual(restore({...initial(),audit:2}),initial());
    assert.match(label(),/Play/);
    let s=initial();
    const step=(op,v)=>{
      s=move(s,op,v);
      store(s);
      assert.deepEqual(load(),s);
      if (s.phase!=="away") {
        assert.match(board(s),/data-where="live"/);
        assert.doesNotMatch(board(s),/undefined/);
      }
    };
    const go=at=>step("travel",at);
    const oldReplay=restore({phase:"rename",at:"run",dial:8,scanned:true,audit:2,repeat:true});
    assert.match(board(oldReplay),/Delete/); // Older replays always used a rename.
    for (const sync of [false,true]) {
      const t=sync?6:5;
      assert.equal(briefing(s)[0],"01");
      go("file");
      assert.match(label(),/Resume/);
      for (const bad of [0,3,-1,121,2.5]) {
        step("dial",bad);
        step("push");
        assert.equal(s.phase,"fault");
        assert.equal(readout(s).live,10);
      }
      step("dial",t);
      step("push");
      assert.equal(readout(s).live,10);
      step("review");
      assert.equal(readout(s).live,sync?10:t);
      assert.equal(readout(s).access,sync);
      assert.equal(move(s,"replan"),s);
      const visitOnly=restore({...s,scanned:true,attached:undefined});
      assert.equal(visitOnly.scanned,false);
      assert.match(board(visitOnly),/log-grant/);
      const missing=sync?"timer":"grant", done=sync?"grant":"timer";
      step("log-"+done);
      go("live");
      step("match-"+done);
      step("match-"+missing);
      go("run");
      assert.equal(move(s,"replan"),s);
      step("log-"+missing);
      go("live");
      assert.match(board(s),sync?/Auto Stop · Denied/:/Crew access · Denied/);
      step("match-"+done);
      assert.equal(s.scanned,false);
      step("match-"+missing);
      go("run");
      step("replan");
      assert.equal(s.phase,"retry");
      step("send");
      assert.equal(readout(s).access,true);
      step("report");
      assert.equal(readout(s).live,0);
      assert.equal(briefing(s)[0],"02");
      assert.equal(move(s,"replan"),s);
      go("file");
      assert.equal(move(s,"revert"),s);
      go("live");
      step(sync?"contact-night":"contact-ops");
      assert.equal(s.audit,0);
      step(sync?"contact-ops":"contact-night");
      go("run");
      step("replan");
      if (sync) {
        step("send");
        assert.equal(s.phase,"short");
        assert.equal(readout(s).live,t);
        go("file");
      } else {
        step("discard");
        assert.equal(readout(s).live,0);
      }
      step("diff-grant");
      assert.equal(move(s,"revert"),s);
      step("diff-timer");
      step("revert");
      assert.equal(readout(s).file,t);
      step("merge");
      assert.equal(readout(s).file,10);
      assert.equal(readout(s).live,sync?t:0);
      step("send");
      assert.equal(s.phase,"rename");
      assert.equal(s.at,"live");
      assert.equal(briefing(s)[0],"03");
      assert.match(board(s),/Warehouse/);
      assert.doesNotMatch(board(s),/10 min/);
      go("file");
      assert.match(board(s),sync?/Granted → Removed/:/data-science-team/);
      go("run");
      assert.match(board(s),sync?/Remove/:/Delete/);
      assert.equal(move(s,"send"),s);
      step("discard");
      assert.equal(readout(s).renamed,!sync);
      assert.match(board(s),sync?/Access removed/:/data-science-team/);
      step("replan");
      assert.equal(s.phase,"rename");
      step("discard");
      go("file");
      step("diff-timer");
      assert.equal(move(s,"revert"),s);
      step(sync?"diff-grant":"diff-name");
      step("revert");
      assert.equal(readout(s).renamed,!sync);
      step("merge");
      assert.equal(s.phase,"verify");
      assert.equal(briefing(s)[0],"04");
      assert.deepEqual(readout(s),{file:10,live:10,renamed:false,access:true});
      assert.equal(move(s,"report"),s);
      go("live");
      step("report");
      assert.equal(s.synced,sync);
      assert.match(label(),/Replay/);
      assert.equal(Deck.nightWatch.cleared,true);
      step("replay");
      state=undefined;
      assert.equal(Deck.nightWatch.cleared,true);
      assert.match(label(),/Resume/);
    }
    assert.deepEqual(s,{...initial(),won:true});
    // At the cutoff, a restart is already needed.
    for (const repeat of [false,true]) {
      const atLimit={...initial(repeat),dial:repeat?8:7};
      assert.equal(warm(atLimit),false);
      assert.equal(warm({...atLimit,dial:atLimit.dial+1}),true);
    }
    // Covering the break on the first try keeps that timer and skips a second repair.
    go("file");
    step("dial",8);
    step("push");
    step("review");
    step("log-grant");
    go("live");
    step("match-grant");
    go("run");
    step("replan");
    step("send");
    step("report");
    go("live");
    step("contact-night");
    go("run");
    step("replan");
    step("send");
    assert.equal(s.phase,"rename");
    assert.equal(readout(s).live,8);
    assert.equal(briefing(s)[0],"03");
    go("run");
    step("discard");
    go("file");
    step("diff-name");
    step("revert");
    step("merge");
    go("live");
    step("report");
    assert.equal(s.phase,"away");
    assert.equal(readout(s).file,8);
    saved.delete("deck.night-watch.v1");
    assert.deepEqual([...saved],[["deck.at","retry.0"],["deck.route.v1","lesson"],
                                  ["deck.first-train.v1","other game"]]);
    """
    subprocess.run([node()], input=(setup + source + check).encode("utf-8"), check=True, timeout=20)


def test_friday_operates_both_warehouses_and_preserves_the_break_outcome():
    """Direct the dispatch desk in both orders, with a clean handoff and a recovery."""
    source = (DECK / "src/engine/44-friday.js").read_text(encoding="utf-8")
    setup = """
    const assert = require("node:assert/strict");
    const Deck = {state:{}};
    const saved = new Map([["deck.at","undo.0"],["deck.route.v1","prior"]]);
    const localStorage = {getItem:k=>saved.get(k), setItem:(k,v)=>saved.set(k,v)};
    """
    check = """
    assert.equal(label(), "Play Friday’s shift");
    assert.equal(state, undefined); // Reading a ticket does not start the mission.
    state = load();
    assert.deepEqual(state, fresh());
    assert.equal(meets(state,0,20),false);
    assert.equal(meets(state,0,25),true);
    assert.equal(meets(state,1,25),false);
    const doMove = (k, value) => {
      state = move(state, k, value);
      save();
      assert.deepEqual(load(), state);
    };
    const choose = i => doMove(i ? "b" : "a");
    const play = seq => seq.split(" ").forEach(doMove);
    for (const reverse of [false,true]) for (const early of [false,true]) {
      const runFirst=state.replay;
      play("call handoff");
      assert.equal(state.called,false);
      play("log call");
      doMove(runFirst?"wait":"replan");
      assert.equal(state.released,false);
      doMove(runFirst?"replan":"wait");
      doMove("handoff");
      assert.equal(state.phase,"finance");
      if (early) doMove("break");
      const original=state.result?.slice();
      for (const i of reverse?[1,0]:[0,1]) {
        choose(i);
        assert.equal(state.desk,"live");
        const t=selected();
        const first = !state.lanes.some(l=>l.verified);
        assert.equal(!!coach(i,t),first && !runFirst);
        assert.match(finance()[0],short(state,i)?/10 minutes/:/20-minute/);
        assert.doesNotMatch(finance()[0],short(state,i)?/20-minute/:/10 minutes/);
        play("live send-live report");
        assert.equal(t.verified,false);
        assert.equal(state.phase,"finance");
        play("git access merge");
        assert.equal(t.merged,false);
        if (scheduled(state,i)) {
          assert.equal(lastRun(state,i),timer(state,i));
          assert.notEqual(live(state,i),lastRun(state,i));
          play("timer merge");
          assert.equal(t.merged,false);
          play("run plan send live send-live");
          assert.equal(t.overwritten,true);
          assert.match(auditView(i,t),/Again/);
          assert.equal(t.verified,false);
          play("operator run send");
          assert.equal(t.applied,false);
          doMove("plan");
        } else {
          assert.equal(timer(state,i),live(state,i));
          play("run plan send");
          assert.equal(t.applied,false);
          play("git timer merge");
          assert.equal(t.merged,true);
          assert.notEqual(timer(state,i),live(state,i));
          play("discard send");
          assert.equal(t.applied,false);
          doMove("plan");
        }
        play("send send-live");
        assert.equal(t.verified,false);
        assert.equal(live(state,i),wanted(state,i));
        assert.match(runView(i,t),/Verify in Live/);
        play("live send-live");
        assert.equal(t.verified,true);
      }
      if (!early) {
        doMove("report");
        assert.equal(state.phase,"finance");
      }
      play("radio break");
      assert.equal(state.breakMinute,0);
      state.breakMinute=7.5;
      save();
      assert.equal(load().breakMinute,7.5);
      play("skip report");
      assert.equal(state.breakMinute,undefined);
      assert.equal(state.phase,"end");
      assert.deepEqual(state.result,early?original:[wanted(state,0),wanted(state,1)]);
      assert.match(story(),early?/restart/:/on time/);
      assert.equal(Deck.friday.cleared,true);
      doMove("again");
      assert.notEqual(state.replay,runFirst);
      state=undefined;
      assert.equal(Deck.friday.cleared,true);
      assert.match(label(),/Resume/);
      state=load();
    }
    assert.equal(saved.get("deck.at"),"undo.0");
    assert.equal(saved.get("deck.route.v1"),"prior");
    assert.equal(migrate({step:"recommend",ticket:1}).selected,1);
    const priorShift={phase:"finance",selected:1,result:[10,30],
      lanes:[{stage:"checked",live:25,file:25},{stage:"plan"}]};
    const resume=migrate(priorShift);
    assert.equal(resume.lanes[0].verified,true);
    assert.equal(live(resume,0),25);
    assert.equal(resume.lanes[1].verified,false);
    assert.deepEqual(resume.result,priorShift.result);
    assert.equal(migrate({step:"debrief",ticket:1}).phase, "end");
    assert.deepEqual(restore({...fresh(), lanes:[{},{}]}), fresh());
    assert.deepEqual(restore({...fresh(), result:[10, "invalid"]}), fresh());
    Deck.state.still = true;
    const prior = saved.get(storageKey);
    state = fresh(); save();
    assert.equal(saved.get(storageKey), prior);
    Deck.state.still = false;
    saved.set(storageKey, "{");
    assert.deepEqual(load(), fresh());
    localStorage.setItem = localStorage.getItem = () => {throw Error("storage disabled")};
    save();
    assert.deepEqual(load(), fresh());
    """
    subprocess.run([node()], input=(setup + source + check).encode("utf-8"), check=True, timeout=20)


def test_train_only_moves_during_live_work():
    """Pause with the plan, the question and the tab, and release the video texture on exit."""
    source = (DECK / "src/engine/37-set.js").read_text(encoding="utf-8")
    setup = """
    const assert = require("node:assert/strict");
    let playing = false, checking = false, disposed = false;
    const listeners = {addEventListener(){}, removeEventListener(){}};
    const video = {...listeners, readyState:0, currentTime:0, HAVE_CURRENT_DATA:2,
      play(){playing=true; return Promise.resolve()}, pause(){playing=false}};
    const document = {...listeners, getElementById: () => video, body:{classList:{contains:()=>checking}}};
    const Deck = {state:{p:.3}, cine:{}, shift:{}};
    const THREE = {MathUtils:{}, VideoTexture:class {dispose(){disposed=true}}};
    """
    check = """
    const painting = {};
    const uniforms = {ink:{value:painting}, tile:{value:{clone(){},set(){},copy(){}}}};
    const cab = cabWindow(uniforms);
    cab.frame(null);
    assert.equal(uniforms.ink.value, painting);
    assert.equal(playing, false);
    video.readyState = 4;
    Deck.state.delay = -.01;  // A frame can carry the entry delay just past zero.
    cab.frame("Planning");
    assert.ok(playing && uniforms.ink.value === painting);
    video.currentTime = .1;
    cab.frame("Planning");
    assert.ok(playing && uniforms.ink.value instanceof THREE.VideoTexture);
    for (const flag of ["paused", "looking", "still", "delay"]) {
      Deck.state[flag]=true; cab.frame("Planning"); assert.equal(playing, false);
      Deck.state[flag]=false; cab.frame("Planning"); assert.equal(playing, true);
    }
    for (const phase of ["Unconfirmed", "Finished", "Failed", undefined]) {
      cab.frame(phase); assert.equal(playing, false);
    }
    checking=true; cab.frame("Applying"); assert.equal(playing, false);
    checking=false; cab.frame("Applying"); assert.equal(playing, true);
    document.hidden=true; cab.frame("Applying"); assert.equal(playing, false);
    document.hidden=false; cab.frame("Applying");
    cab.dispose();
    assert.ok(disposed && !playing && uniforms.ink.value === painting);
    // The next cab step opens while the clip is paused. Without an upload its window is black.
    cabWindow(uniforms).frame("Unconfirmed");
    assert.ok(!playing && uniforms.ink.value instanceof THREE.VideoTexture);
    assert.equal(uniforms.ink.value.needsUpdate, true);
    """
    subprocess.run([node()], input=(setup + source + check).encode("utf-8"), check=True, timeout=20)


def test_warehouse_values_follow_the_run():
    """A valid plan can change while the live timer stays the same."""
    source = (DECK / "src/engine/40-journey.js").read_text(encoding="utf-8")
    probe = """
    const assert = require("node:assert/strict");
    for (const [p,active] of [[0,0],[.16,1],[.42,1],[.43,2],[1,2],[0,0]]) {
      assert.equal(evidence("path",14,p).active,active);
      assert.equal(setting("path",14,{p}).light,active===2 ? "running" : "rest");
    }
    const attempts = [0,1,2,3].map(retryRows => evidence("failed",1,1,{retryRows}).values);
    assert.deepEqual(attempts, [["—","10 min"],["—","10 min"],["Checking","10 min"],["5 min","10 min"]]);
    for (const [restoreState,live] of [["Unconfirmed","5 min"],["Applying","Updating"],["Finished","10 min"]]) {
      assert.equal(evidence("undo",2,1,{restoreState}).values[2], live);
    }
    for (const [id,beat] of [["failed",0],["manual",0],["manual",1],["undo",1]]) {
      assert.equal(evidence(id,beat,1,{}), undefined);
    }
    """
    code = "const Deck = {};\n" + source + probe
    subprocess.run([node()], input=code.encode("utf-8"), check=True, timeout=20)


def test_a_step_seen_again_after_a_restart_reaches_the_chapters():
    """The light is already on, so the chapters must hear of the step before that early return."""
    boot = (DECK / "src/engine/90-boot.js").read_text(encoding="utf-8")
    learn = boot[boot.index("function learnNow() {"):boot.index("const beatNow")]
    probe = """
    const heard = [], S = {p:1, delay:0, learned:{"path.1":true}}, UI = {}, keyNow = () => "path.1";
    const D = {current: () => ({act:"story"}), waiting: () => false, chapters: {learned: k => heard.push(k)}};
    """ + learn + """
    learnNow();
    require("node:assert/strict").deepEqual(heard, ["path.1"]);
    """
    subprocess.run([node()], input=probe.encode("utf-8"), check=True, timeout=20)


def test_the_tag_plan_shows_what_the_learner_is_asked_to_check():
    """merge.1 says to check that only the tags change, so both sizes show both warehouses' tags."""
    scene = (DECK / "src/scenes/57-tags.js").read_text(encoding="utf-8")
    capture = (DECK / "content/captured-r8/plan-tag-warehouse.txt").read_text(encoding="utf-8").splitlines()
    call = re.search(r'source: "plan-tag-warehouse", lines: (\[\[.*?\]\]), phone: (\[\[.*?\]\]),.*?plain: (\{.*?\})', scene, re.S)
    desktop, phone = ([n for r in json.loads(g) for n in range(r[0], r[-1] + 1)] for g in call.groups()[:2])
    shown = "\n".join(capture[n - 1] for n in desktop)
    for want in ("+ custom_tags {", 'value = "dev-data-science"', 'value = "dev-shared"', "Plan: 0 to add, 2 to change"):
        assert want in shown
    # A phone has room for one line about the tags. It names both warehouses, above the plan's own count.
    assert phone == [17, 40]
    for want in ("dev-data-science", "dev-shared", "warehouse` tag"):
        assert want in call.group(3)


def test_the_first_plan_shows_both_additions_above_its_question_on_a_phone():
    """path.13 asks about "The 2 things the plan lists". A phone shows four rows above a question and the plan's
    summary can wrap to two, so the run's head leaves one row for the two resources."""
    kit = (DECK / "src/engine/10-kit.js").read_text(encoding="utf-8")
    assert "SMALL_ROWS_ASK = 4;" in kit, "the row limit moved: check path.13 on a phone again"
    scene = (DECK / "src/scenes/20-path.js").read_text(encoding="utf-8")
    step = scene[scene.index('by: "started by your merge", head: { by: pressed, pill: true }'):]
    step = step[:step.index("return;")]
    phone = json.loads(re.search(r"phone: (\[\[.*?\]\])", step).group(1))
    assert len(phone) == 2, "a third row is cut above the question"
    plain = re.search(rf'plain: \{{ {phone[0][0]}: "([^"]*)"', step).group(1)
    # The step's answer calls them this too. "Permission" here means a teammate's go-ahead.
    assert "new warehouse" in plain and "who may use it" in plain and plain.count("`+") == 2
    assert len(plain.replace("`", "")) <= 44, "longer than one row on a phone"
    capture = (DECK / "content/captured-r8/plan-create.txt").read_text(encoding="utf-8").splitlines()
    assert capture[phone[1][0] - 1].startswith("Plan: 2 to add")
    assert '+ resource "databricks_permissions"' in capture[8]
    assert '+ resource "databricks_sql_endpoint"' in capture[phone[0][0] - 1]


def test_station_place_and_light_follow_the_step():
    """A new camera position cannot change what a plan, paused run or stopped wheel means."""
    node = shutil.which("node")
    if not node:
        pytest.skip("node is not installed")
    source = (DECK / "src/engine/40-journey.js").read_text(encoding="utf-8")
    for key, value in WORDS.items():
        source = source.replace(f"__DECK_{token_name(key)}__", value)
    config = (2, "GitHub · config repo", None)
    module = (2, "GitHub · module repo", None)
    runbook = (2, "GitHub · runbook repo", None)
    local = (2, "Your computer", None)
    waiting = (3, "Signal room", "unlit")
    danger = (3, "Signal room", "red")
    expected = {
        "path.3": config, "path.4": config, "path.6": runbook, "path.7": local,
        "path.8": module, "path.9": config, "path.10": config,
        "path.14": (1, "Azure Databricks", "rest"), "path.15": (2, "Terraform’s record", None),
        "trouble.0": waiting, "failed.0": danger, "failed.1": config,
        "undo.0": (1, "Azure Databricks", "rest"), "undo.1": config, "undo.2": (4, "Spacelift", None),
        "rename.1": danger, "rename.2": config,
        "ticket.0": (0, "Akihabara station", None), "ticket.1": config, "ticket.2": local, "ticket.3": config,
        "job.1": config, "job.3": (4, "Terraform Registry", None), "job.4": (1, "Terraform Registry", "rest"),
        "job.5": module, "job.6": local, "job.7": module, "job.8": runbook,
        "job.9": (2, "Module registry", None), "job.10": (0, "GitHub · runbook repo", None),
        "job.13": config, "job.14": (1, "Azure Databricks", None),
        "merge.0": (0, "GitHub · runbook repo", None), "merge.2": waiting,
        "deep.5": (2, "Terraform provider", None), "deep.6": (2, "Terraform provider", None),
    }
    after = {"path.14": (1, "Azure Databricks", "running"), "undo.2": (4, "Azure Databricks", None), "rename.1": waiting}
    check = """
    const output = {};
    for (const key of KEYS) {
      const [id, index] = key.split(".");
      output[key] = [false, true, false].map(moved => {
        const {room, name, light} = Deck.journey.setting(id, +index, {moved, p: Number(moved)});
        return [room, name, light];
      });
    }
    console.log(JSON.stringify(output));
    """
    code = "const Deck = {};\n" + source + "\nconst KEYS = " + json.dumps(list(expected)) + ";\n" + check
    got = json.loads(subprocess.check_output([node, "-e", code], encoding="utf-8", timeout=30))
    for key, start in expected.items():
        assert [tuple(frame) for frame in got[key]] == [start, after.get(key, start), start], key


def test_the_story_keeps_its_order_and_ends_before_the_next_level():
    """A file renamed in deck/src/scenes changes the story's order, so the order is pinned here."""
    stops, text = _stops()
    assert stops == ORDER
    assert re.findall(r'level: "(\w+)"', text) == ["next", "next"], "job and merge are the next level"


def test_saved_places_follow_the_steps_that_moved():
    """merge.3 and merge.4 became failed.0 and failed.1; a place kept under an old name still opens its step."""
    _, text = _stops()
    assert '{ v: 6, was: { merge: 5 }, map: { "merge.3": "failed.0", "merge.4": "failed.1" } }' in text
    boot = (DECK / "src/engine/90-boot.js").read_text(encoding="utf-8")
    assert '{ "job.0": "trouble.0", "job.14": "job.12" }' in boot


def test_the_undo_plan_is_its_capture_with_one_value_changed():
    """The one sample output written by hand differs from the captured plan in its title line and one number."""
    folder = DECK / "content/captured-r8"
    sample = (folder / "sample-plan-undo.txt").read_text(encoding="utf-8").splitlines()
    capture = (folder / "plan-hand-change-analytics.txt").read_text(encoding="utf-8").splitlines()
    assert len(sample) == len(capture) and sample[0].startswith("SAMPLE OUTPUT: written by hand")
    changed = [(a, b) for a, b in zip(capture[1:], sample[1:], strict=True) if a != b]
    assert len(changed) == 1 and changed[0][1] == changed[0][0].replace("0 -> 10", "5 -> 10")


def test_the_celebration_is_remembered_by_its_own_mark():
    """Its last questions were asked elsewhere before, so a kept answer must never hide Mission complete,
    and an old link into the next level must not use it up for someone who has not finished."""
    ui = (DECK / "src/engine/30-ui.js").read_text(encoding="utf-8")
    at_start = ui.split("UI.finalAtStart = function", 1)[1].split("\n};", 1)[0]
    assert "UI.finalSeen()" in at_start and "picks" not in at_start
    back = ui.split("UI.backToFinal = function", 1)[1].split("\n};", 1)[0]
    assert back.index("UI.finalReached()") < back.index("UI.checkSkip")


def test_the_finish_keeps_the_keyboard_and_the_screen_reader():
    """Space on the folded list opened the next level; skipping the questions said "Chapter undefined starts" and
    dropped the keyboard; starting again never showed the celebration a second time."""
    ui = (DECK / "src/engine/30-ui.js").read_text(encoding="utf-8")
    check = (DECK / "src/engine/33-check.js").read_text(encoding="utf-8")
    assert 'tag === "SUMMARY"' in ui
    assert 'if (was && moved && beat.card.kind === "final") UI.say("Mission complete. What to do next.")' in ui
    assert '<h2 class="cd-title" tabindex="-1">' in ui and ".cd-title[tabindex]" in check
    forget = check.split("UI.checksForget = function", 1)[1].split("\n  };", 1)[0]
    assert "UI.finalAsked = false" in forget


def test_an_optional_practice_item_opens_only_from_its_own_part():
    """Go deeper comes after the next level in the order, so its steps opened the next level's checklist."""
    ui = (DECK / "src/engine/30-ui.js").read_text(encoding="utf-8")
    reached = ui.split("function homeReached(it)", 1)[1].split("\n}", 1)[0]
    assert "now.level === sc.level" in reached
    assert ui.count("homeReached(it)") == 3, "both places that open an item ask the same question"


def test_the_drift_step_answers_every_line_a_learner_can_tap() -> None:
    """Tuesday's step (beat.find): each tappable plan line but the right one says what it tells you."""
    text = (DECK / "src" / "scenes" / "40-mistakes.js").read_text(encoding="utf-8")
    start = text.index("        find: {")
    find = text[start : text.index("        term: [{", start)]
    lines = re.findall(r'"([a-z-]+)"', re.search(r"lines: \[(.*?)\]", find)[1])
    target = re.search(r'target: "([a-z-]+)"', text[start:])[1]
    miss = re.findall(r'^\s*"?([a-z-]+)"?: \[', find[find.index("miss: {") : find.index("found:")], re.M)
    assert target in lines
    assert sorted(miss) == sorted(set(lines) - {target})
    # asking comes first, and confirming too soon gets its own reason
    assert re.search(r'choices: \["Ask who', find) and "notYet:" in find


def test_extra_cases_are_reachable_in_practice_and_have_distinct_feedback_ids():
    source = (DECK / "src/scenes/05-place.js").read_text(encoding="utf-8")
    cases = [q for row in re.findall(r'cases: (\[[^\]]+\])', source) for q in json.loads(row)]
    assert len(cases) == len(set(cases)) == 14
    page = PAGE.read_text(encoding="utf-8")
    payload = re.search(r'<script [^>]*id="deck-questions"[^>]*>([^<]*)</script>', page)
    assert payload
    questions = json.loads(payload[1])["questions"]
    ids = {q["id"] for q in questions}
    assert len(ids) == len(questions) and set(cases) <= ids
    assert ids.isdisjoint({"C3.11", "F15", "H16", "H35", "T6"})
    assert {"C3.13", "F16", "H38", "H39", "T12"} <= ids


# ---- a question on a phone (docs/DESIGN_SYSTEM.md, "A question on a phone") ----
# These pin the rule's parts in the source and the built page. How the page then lays out (nothing
# moves under the finger, every state fits) needs a browser: `node scripts/question-fit.mjs`.


def _phone_rule() -> tuple[str, str]:
    ui = (DECK / "src" / "engine" / "30-ui.js").read_text(encoding="utf-8")
    css = (DECK / "src" / "style.css").read_text(encoding="utf-8")
    return ui, css[css.index("(D187) a question on a phone") :]


def test_a_clue_stands_above_the_choices_and_the_answer_after_them() -> None:
    """While a choice can still be tapped the clue goes above the choices, so none moves under the
    finger; once none can, the coach's line goes after them, in the page and not only by a style."""
    ui, css = _phone_rule()
    place = ui[ui.index("UI.placeQuestion = function") : ui.index("const resultsOpen")]
    assert "if (answered && why.previousElementSibling !== ol) ol.after(why);" in place
    assert "else if (!answered && why.nextElementSibling !== ol) ol.before(why);" in place
    # the choices keep their place by the page scrolling exactly what they would have moved
    assert "mid.scrollTop += ol.getBoundingClientRect().top-was.y;" in ui
    assert not re.search(r"(?<![-\w])order\s*:", css), "the coach's line is moved in the page, never by a style's order"
    # a question drawn before the phone layout was on takes its places when it comes on
    journey = (DECK / "src" / "engine" / "40-journey.js").read_text(encoding="utf-8")
    assert "D.ui.placeQuestion?.(); // (30-ui.js, D187) the step's phone layout is whole now" in journey


def test_a_question_gives_way_in_one_order_and_only_on_a_phone() -> None:
    """The fade above the words, the headline, a missed choice's row (answered only), the situation
    (a clue only): in that order, each only while the step is still taller than its room."""
    ui, css = _phone_rule()
    fit = ui[ui.index("UI.fitQuestion = function") : ui.index("UI.placeQuestion = function")]
    assert 'const steps = ["q-t0", "q-t1"];' in fit
    assert fit.index('steps.push("q-t2")') < fit.index('steps.push("q-t3")')
    assert 'if (answered && !choice.dataset.all && choice.querySelector("li.q-missed")) steps.push("q-t2");' in fit
    assert 'if (clue && !choice.dataset.sit && choice.querySelector(".q-sit")) steps.push("q-t3");' in fit
    assert "if (!over()) break;" in fit
    assert fit.index('steps.push("q-t3")') < fit.index('steps.push("q-t4")')
    # every fold is inside the phone query and names the phone layout, so a wide window draws the card whole
    phone = css[css.index("@media (max-width: 760px)") :]
    for sel in ("li.q-rest", "li.q-missed", ".rep-seen .pq-lead.rep", ".q-t1 #headline", ".pq-res { display: none; }"):
        assert sel in phone and sel not in css[: css.index("@media (max-width: 760px)")], sel
    for line in phone.splitlines():
        if "{" in line and not line.lstrip().startswith(("/*", "@media", "all:", "border:")):
            assert "body.station-lesson" in line, line
    assert "font-size" not in phone, "giving way never makes the type smaller"
    # a missed choice's row folds only once the question is answered: a row is never taken from a list still in use
    assert "body.station-lesson.picked.q-t2 #choice:not([data-all]) li.q-missed { display: none; }" in phone


def test_folded_choices_can_be_read_again() -> None:
    """A fold never loses a choice: a question with a list of what each choice does opens it as a
    sheet with every choice; one without keeps a "Show all choices" link. A missed choice's row is
    named in the coach's line, in the order the misses were made."""
    ui, _ = _phone_rule()
    assert "if (phoneQuestion()) return void UI.openResults(" in ui
    sheet = ui[ui.index("UI.openResults = function") : ui.index("UI.closeResults = function")]
    assert "rich(pr.options[k])" in sheet and "rich(t)" in sheet
    assert 'if (e.key === "Escape")' in sheet and 'e.key === "Tab"' in sheet
    assert "|| resultsOpen();" in ui and "if (resultsOpen()) return void UI.closeResults();" in ui
    assert "if (!Array.isArray(beat.predict.results) && choice.querySelector(\"li.q-rest, li.q-missed\"))" in ui
    assert '"You tried " + said(missed[0]) + ", then " + said(missed[1]) + "."' in ui
    assert "if (missed.length === 2 && first !== null && missed[0] !== first) missed.reverse();" in ui
    # a what-if left on one question is not the next question's (it kept the clue from its place)
    assert "delete choice.dataset.whatif; // (a what-if left by Previous" in ui
    page = PAGE.read_text(encoding="utf-8")
    assert '<div id="qsheet" role="dialog" aria-modal="true" aria-labelledby="qs-h" hidden></div>' in page


def test_only_the_first_plan_leaves_its_situation_undrawn_on_a_phone() -> None:
    """`leadRepeats` is for a situation that only repeats the step's own screen: today the first
    plan's (path.13), whose screen shows the plan's summary and the run's status. The words stay in
    the page for a screen reader."""
    flagged = [p.name for p in sorted((DECK / "src" / "scenes").glob("*.js")) if "leadRepeats: true" in p.read_text(encoding="utf-8")]
    assert flagged == ["20-path.js"]
    path = (DECK / "src" / "scenes" / "20-path.js").read_text(encoding="utf-8")
    block = path[path.index("leadRepeats: true") : path.index("leadRepeats: true") + 900]
    assert "What has changed in Databricks so far?" in block and "screen: [" in block
    ui, css = _phone_rule()
    assert "(pr.leadRepeats ? \" rep\" : \"\")" in ui
    assert "body.station-lesson #choice.rep-seen .pq-lead.rep { position: absolute; width: 1px;" in css
    # the situation is drawn until the screen shows the same facts: the plan's rows come after the choices
    assert 'if (!seen()) repWatch = setInterval(seen, 250);' in ui and 'choice.classList.add("rep-seen");' in ui
    build = (DECK / "build.mjs").read_text(encoding="utf-8")
    assert "pr.leadRepeats !== true || !pr.lead || !Array.isArray(pr.screen)" in build
