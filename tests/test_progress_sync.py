"""Saving progress to the account (page.html, "progress"): two tabs or devices must not wipe each other's work,
a failed save must say so, and one failed read at the start must not turn the account off for the whole visit.
The page's own saving code is lifted from the source and run by node, once per tab, against a stand-in account
copy that can be made to fail."""

from __future__ import annotations

import json
import shutil
import subprocess

import pytest

from drill.content.build import PAGE_PARTS, page_source

START, END = "// ---------- progress (account when signed in, this browser otherwise) ----------", "const started = id => "

# A stand-in for the account copy (db.doc(...) on claude.ai or drill-server): get() and set() of one document,
# each of which can be made to fail.
HARNESS = r"""
const toasts = [], timers = [];
let clock = 1000; Date.now = () => ++clock;  // a steady clock: each save is later than the one before
globalThis.setTimeout = (f) => { timers.push(f); return timers.length; };
globalThis.clearTimeout = () => {};
function account(start) {
  let data = start === undefined ? null : structuredClone(start);
  const doc = { fail: { get: false, set: false }, writes: 0,
    get: async () => { if (doc.fail.get) throw new Error("offline"); const copy = structuredClone(data); return { exists: copy !== null, data: () => copy }; },
    set: async d => { if (doc.fail.set) throw new Error("offline"); const copy = structuredClone(d);  // sent now
                      if (doc.slow) await doc.slow; const gate = doc.gate; doc.gate = null; if (gate) await gate;  // gate: hold this one write
                      doc.writes++; data = copy; },
    now: () => data };
  return doc;
}
function tab(saved) {
  const store = saved || new Map(), localStorage = { getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, v) };
  const migrateAliases = () => {}, renderTop = () => {}, renderHome = () => {}, cur = null;
  const settled = [], coachSettle = merged => settled.push(merged);  // page/coach.js: told after each merge with the account
  let feedbackTo = null;
  /*BOARD*/
  const toast = msg => toasts.push(msg);
  /*CODE*/
  /*MINE*/
  if (saved) loadLocal();  // as the page does when it opens
  return { get progress() { return progress; }, lp, saveProgress, connectProgress, firstPath, accountKnown, saved: () => JSON.parse(store.get("drill-progress") || "null"),
           mine, saveMine, sendFeedback, stampKeys, settled,
           reopen: () => tab(new Map(store)) };  // the same browser opening the page again: its saved copies, a fresh page
}
"""


def run(js: str) -> object:
    node = shutil.which("node")
    if not node:
        pytest.skip("node is not installed")
    page = page_source()
    code = page[page.index(START):page.index(END)]
    board = (PAGE_PARTS / "board.js").read_text(encoding="utf-8")
    merge_board = board[board.index("function mergeBoard("):board.index("function boardTrim(")]  # the real one
    # your own use case and the ratings kept beside it (further down the page): the real functions
    mine = "\n".join([page[(i := page.index("const mine = () => ")):page.index("\n", i)], "let mineTimer = null;",
                      page[(i := page.index("function saveMine() {")):page.index("\n}\n", i) + 2],
                      page[(i := page.index("function sendFeedback(")):page.index("\n}\n", i) + 2]])
    script = HARNESS.replace("/*CODE*/", code).replace("/*BOARD*/", merge_board).replace("/*MINE*/", mine) + "\n(async () => { const out = await (async () => { " + js + " })(); console.log(JSON.stringify(out)); })();"
    out = subprocess.run([node, "-e", script], capture_output=True, text=True, encoding="utf-8")
    assert out.returncode == 0, out.stderr[-1500:]
    return json.loads(out.stdout)


def test_two_tabs_saving_one_after_the_other_keep_both_lessons():
    got = run("""
      const doc = account();
      const a = tab(), b = tab();
      await a.connectProgress(doc); await b.connectProgress(doc);  // both open, both read the same copy
      a.lp("first").done = true; await a.saveProgress();          // finished in one tab
      b.lp("second").step = 2; await b.saveProgress();             // the other tab saves later
      return { lessons: doc.now().lessons, bHas: !!b.progress.lessons.first };
    """)
    assert got["lessons"]["first"]["done"] is True, "the later tab's save wiped a lesson finished in the other"
    assert got["lessons"]["second"]["step"] == 2
    assert got["bHas"], "the tab that saved later also has the other tab's lesson now"


def test_with_no_other_writer_a_save_is_written_as_it_is():
    """A reset (try a Check question again, a gotcha cleared) is kept: the merge runs only when someone else saved."""
    got = run("""
      const doc = account();
      const a = tab();
      a.progress.gotchas.lesson = "picked";
      await a.connectProgress(doc);
      delete a.progress.gotchas.lesson; await a.saveProgress();
      return doc.now().gotchas;
    """)
    assert got == {}


def test_a_failed_save_says_so_once_keeps_it_here_and_tries_again():
    got = run("""
      const doc = account();
      const a = tab();
      await a.connectProgress(doc);
      doc.fail.set = true;
      a.lp("x").done = true; await a.saveProgress(); await a.saveProgress();
      const failedToasts = toasts.slice(), here = a.saved().lessons.x.done, retries = timers.length;
      doc.fail.set = false;
      await timers[timers.length - 1]();  // the retry, half a minute later
      return { failedToasts, here, retries, after: toasts.slice(failedToasts.length), there: doc.now().lessons.x.done };
    """)
    assert len(got["failedToasts"]) == 1 and "Not saved to your account" in got["failedToasts"][0], got["failedToasts"]
    assert got["here"] is True, "kept in this browser"
    assert got["retries"] >= 1, "a retry is planned"
    assert got["after"] == ["Saved to your account."] and got["there"] is True


def test_one_failed_read_at_the_start_does_not_turn_the_account_off():
    got = run("""
      const doc = account({ solved: {}, days: [], lessons: { other: { step: 3, checked: null, done: true } }, gotchas: {} });
      const a = tab();
      doc.fail.get = true;
      const joined = await a.connectProgress(doc);
      a.lp("here").done = true; await a.saveProgress();           // saved in this browser only, for now
      const writesWhileDown = doc.writes, saidSo = toasts.length;
      doc.fail.get = false;
      await a.saveProgress();                                      // the next save reads the account and joins it
      return { joined, writesWhileDown, saidSo, lessons: doc.now().lessons, mine: Object.keys(a.progress.lessons).sort() };
    """)
    assert got["joined"] is False and got["writesWhileDown"] == 0, "never write before the account copy is read"
    assert got["saidSo"] == 1
    assert got["lessons"]["other"]["done"] is True and got["lessons"]["here"]["done"] is True
    assert got["mine"] == ["here", "other"]


def test_the_account_copy_is_known_as_soon_as_it_is_merged_before_the_save_that_follows():
    got = run("""
      const doc = account({ solved: {}, days: ["2026-10-01"], lessons: { other: { step: 3, checked: null, done: true } }, gotchas: {} });
      const a = tab(); let seen = null;
      const joined = await a.connectProgress(doc, () => { seen = { lessons: Object.keys(a.progress.lessons), days: a.progress.days.length, writes: doc.writes }; });
      const failing = account({}); failing.fail.get = true; let called = false;
      const b = tab(); await b.connectProgress(failing, () => { called = true; });
      return { joined, seen, writes: doc.writes, called };
    """)
    assert got["joined"] is True and got["seen"] == {"lessons": ["other"], "days": 1, "writes": 0} and got["writes"] == 1
    assert got["called"] is False, "a failed read is not an answer"


def test_saves_asked_for_while_one_runs_end_with_the_latest_progress():
    got = run("""
      const doc = account();
      const a = tab();
      await a.connectProgress(doc);
      a.lp("one").step = 1; const first = a.saveProgress();
      a.lp("one").step = 2; const second = a.saveProgress();      // asked for while the first is still running
      await Promise.all([first, second]);
      return doc.now().lessons.one.step;
    """)
    assert got == 2


def test_a_burst_of_saves_is_one_at_a_time_not_one_write_each():
    """Every step of a lesson saves. Saves run one at a time, and the ones asked for meanwhile become one more."""
    got = run("""
      const doc = account();
      const a = tab();
      await a.connectProgress(doc);
      const before = doc.writes;
      await Promise.all([1, 2, 3, 4, 5].map(n => { a.lp("one").step = n; return a.saveProgress(); }));
      return { writes: doc.writes - before, step: doc.now().lessons.one.step };
    """)
    assert got == {"writes": 2, "step": 5}


def test_a_reset_stays_reset_after_another_tab_has_saved():
    """The merge starts from the copy both tabs last saw, so what this tab cleared on purpose doesn't come back."""
    got = run("""
      const doc = account();
      const a = tab(), b = tab();
      a.progress.gotchas.g = "picked"; a.progress.current = "L";
      a.lp("L").checks = { at: 2, solved: [0, 1], tried: [], help: [], marks: [] };
      await a.connectProgress(doc); await b.connectProgress(doc);
      b.lp("other").done = true; await b.saveProgress();            // someone else saves first
      delete a.progress.gotchas.g; a.progress.current = null;       // then this tab clears things on purpose
      a.lp("L").checks = { at: 0, solved: [], tried: [], help: [], marks: [] };
      await a.saveProgress();
      const afterA = structuredClone(doc.now());
      b.lp("other").step = 4; await b.saveProgress();               // and the other tab, which never touched them, saves again
      return { afterA, now: doc.now() };
    """)
    for copy in (got["afterA"], got["now"]):
        assert copy["gotchas"] == {} and copy["current"] is None, "a cleared value came back"
        assert copy["lessons"]["L"]["checks"]["at"] == 0
        assert copy["lessons"]["other"]["done"] is True
    assert got["now"]["lessons"]["other"]["step"] == 4


def test_an_older_tab_never_takes_back_what_the_other_one_did():
    got = run("""
      const doc = account();
      const a = tab(), b = tab();
      await a.connectProgress(doc); await b.connectProgress(doc);
      a.lp("L").checks = { at: 2, solved: [0, 1], tried: [], help: [], marks: [] }; a.lp("L").step = 3; await a.saveProgress();
      b.lp("M").step = 1; await b.saveProgress();                   // b has the old copy of L and never touched it
      return doc.now().lessons;
    """)
    assert got["L"]["checks"]["at"] == 2 and got["L"]["step"] == 3 and got["M"]["step"] == 1


def test_viewing_learn_survives_another_tab_saving_the_preview():
    got = run("""
      const doc = account(), a = tab(), b = tab();
      await a.connectProgress(doc); await b.connectProgress(doc);
      a.lp("L").opened = true; await a.saveProgress();
      b.lp("L"); await b.saveProgress();
      const c = tab(); c.lp("L"); await c.connectProgress(doc);
      return [doc.now().lessons.L.opened, c.lp("L").opened, c.lp("L").step];
    """)
    assert got == [True, True, 0]


def test_both_tabs_change_the_same_lesson():
    got = run("""
      const doc = account();
      const a = tab(), b = tab();
      await a.connectProgress(doc); await b.connectProgress(doc);
      a.lp("L").done = true; a.lp("L").step = 3; await a.saveProgress();
      b.lp("L").step = 1; await b.saveProgress();
      return doc.now().lessons.L;
    """)
    assert got["done"] is True and got["step"] == 3, "done anywhere stays done; the further step counts"


def test_a_change_made_while_a_save_is_on_its_way_is_sent_next_and_never_undone():
    """With one tab: clear something while a write is still sending, then save again."""
    got = run("""
      const doc = account();
      const a = tab();
      a.progress.gotchas.g = "picked";
      await a.connectProgress(doc);
      let release; doc.slow = new Promise(r => { release = r; });
      a.lp("x").step = 1; const first = a.saveProgress();
      await new Promise(r => setImmediate(r));                       // the write has left, and is still on its way
      delete a.progress.gotchas.g; const second = a.saveProgress();
      release(); doc.slow = null; await Promise.all([first, second]);
      await a.saveProgress();
      return { there: doc.now().gotchas, here: a.progress.gotchas };
    """)
    assert got == {"there": {}, "here": {}}


def test_the_leaderboard_waits_for_the_account_copy():
    """A row built from this device's progress alone may be behind: boardSave waits until the account is read."""
    board = (PAGE_PARTS / "board.js").read_text(encoding="utf-8")
    assert "if (!boardOn() || progressWaiting) return;" in board


def test_two_saves_that_cross_never_lose_a_finished_lesson():
    """Tab b reads, tab a reads and writes, then b's write (made from its older read) lands. a's finished lesson
    is missing from the account for a moment, but nothing treats that as deleted: lessons only ever grow."""
    got = run("""
      const doc = account();
      const a = tab(), b = tab();
      await a.connectProgress(doc); await b.connectProgress(doc);
      let release; doc.gate = new Promise(r => { release = r; });
      b.lp("second").step = 1; const bSave = b.saveProgress();      // b's write leaves, and is held
      await new Promise(r => setImmediate(r));
      a.lp("first").done = true; await a.saveProgress();             // a reads and writes meanwhile
      release(); await bSave;                                        // b's older write lands last
      a.lp("third").step = 1; await a.saveProgress();
      return { account: Object.keys(doc.now().lessons).sort(), aFirst: !!(a.progress.lessons.first || {}).done,
               done: !!doc.now().lessons.first.done };
    """)
    assert got == {"account": ["first", "second", "third"], "aFirst": True, "done": True}


def test_leaving_the_leaderboard_sticks_when_the_other_tab_counts_a_question():
    got = run("""
      const doc = account();
      const a = tab(), b = tab();
      a.progress.board = { on: true, snooze: null, asked: {}, reviews: {}, trial: {} };
      await a.connectProgress(doc); await b.connectProgress(doc);
      b.progress.board.on = false; await b.saveProgress();          // leave in one tab
      a.progress.board.asked["2026-11-11"] = 1; await a.saveProgress();  // a question counted in the other
      return doc.now().board;
    """)
    assert got["on"] is False, "leaving came undone"
    assert got["asked"] == {"2026-11-11": 1}, "the count still joins"


def test_a_lessons_check_attempts_are_never_mixed_from_two_tabs():
    got = run("""
      const doc = account();
      const a = tab(), b = tab();
      a.lp("L").checks = { at: 2, solved: [0, 1], tried: [], help: [], marks: [] };
      await a.connectProgress(doc); await b.connectProgress(doc);
      const fresh = { at: 0, solved: [], tried: [], help: [], marks: [] };
      a.lp("L").checks = structuredClone(fresh); await a.saveProgress();        // try again here
      b.lp("L").checks = { at: 2, solved: [0, 1], tried: [], help: [2], marks: [] }; await b.saveProgress();  // a clue there
      return { now: doc.now().lessons.L.checks, fresh, bs: b.progress.lessons.L.checks };
    """)
    assert got["now"] in (got["fresh"], got["bs"]), f"a mix of two attempts: {got['now']}"


def test_a_save_that_lands_late_never_rolls_back_what_this_tab_did_since():
    """Both tabs are on lesson L. b's save is held; meanwhile a finishes L (its sentence, its Explain record, its
    Check attempts), clears a gotcha, joins the leaderboard and moves on. Then b's older write lands."""
    got = run("""
      const doc = account();
      const a = tab(), b = tab();
      for (const t of [a, b]) { t.lp("L").step = 1; t.progress.gotchas.g = "picked"; t.progress.board = { on: false, snooze: null, asked: {}, reviews: {}, trial: {} }; }
      await a.connectProgress(doc); await b.connectProgress(doc);
      let release; doc.gate = new Promise(r => { release = r; });
      b.lp("M").step = 1; const bSave = b.saveProgress();
      await new Promise(r => setImmediate(r));
      Object.assign(a.lp("L"), { done: true, step: 3, checked: 2, said: "In my words.", explain: { wrong: 0, clues: 0, answers: 0, done: true },
                                 checks: { at: 3, solved: [0, 1, 2], tried: [], help: [], marks: [] } });
      delete a.progress.gotchas.g; a.progress.board.on = true; a.progress.current = "N";
      await a.saveProgress();
      release(); await bSave;                                      // b's older write lands last
      await a.saveProgress();
      const n = doc.now();
      return { L: n.lessons.L, M: !!n.lessons.M, gotchas: n.gotchas, on: n.board.on, current: n.current, aSaid: a.progress.lessons.L.said };
    """)
    assert got["L"]["done"] is True and got["L"]["said"] == "In my words." and got["L"]["checked"] == 2
    assert got["L"]["checks"]["solved"] == [0, 1, 2] and got["L"]["explain"]["done"] is True
    assert got["gotchas"] == {} and got["on"] is True and got["current"] == "N" and got["M"] is True
    assert got["aSaid"] == "In my words."


def test_a_lesson_only_opened_in_one_tab_takes_nothing_from_the_other():
    got = run("""
      const doc = account();
      const a = tab(), b = tab();
      await a.connectProgress(doc); await b.connectProgress(doc);
      Object.assign(a.lp("L"), { done: true, step: 3, checked: 2 }); await a.saveProgress();
      b.lp("L"); await b.saveProgress();                            // b opens L: { step: 0, checked: null, done: false }
      return doc.now().lessons.L;
    """)
    assert got["checked"] == 2 and got["done"] is True


def test_a_copy_with_no_leaderboard_doesnt_undo_a_join():
    got = run("""
      const doc = account();
      const a = tab(), b = tab();
      await a.connectProgress(doc); await b.connectProgress(doc);
      a.progress.board = { on: true, snooze: null, asked: {}, reviews: {}, trial: {} }; await a.saveProgress();
      delete b.progress.board; b.lp("x").step = 1; await b.saveProgress();
      return doc.now().board.on;
    """)
    assert got is True


def test_a_tab_opened_later_keeps_the_time_stamps():
    """The stamps say which change is newer; a tab that joins the account copy must keep them, or its next merge guesses."""
    got = run("""
      const doc = account();
      const a = tab();
      a.progress.gotchas.g = "picked";
      await a.connectProgress(doc);
      delete a.progress.gotchas.g; await a.saveProgress();          // a reset, stamped
      const b = tab(); await b.connectProgress(doc);                 // a tab opened afterwards
      b.lp("x").step = 1; await b.saveProgress();
      return { stamped: "g:g" in (doc.now().stamps || {}), inB: "g:g" in (b.progress.stamps || {}) };
    """)
    assert got == {"stamped": True, "inB": True}


def test_an_old_copy_on_a_device_doesnt_bring_back_resets_made_elsewhere():
    """The phone's browser keeps an older copy. On the laptop the learner tries the Check again, clears a gotcha and
    moves on. When the phone opens again, it has changed nothing, so it claims nothing."""
    got = run("""
      const doc = account();
      const phone = tab();
      phone.lp("L").checks = { at: 3, solved: [0, 1, 2], tried: [], help: [], marks: [] };
      phone.progress.gotchas.g = "picked"; phone.progress.current = "L";
      await phone.connectProgress(doc);                              // saved: the account has the phone's copy
      const laptop = tab(); await laptop.connectProgress(doc);
      laptop.lp("L").checks = { at: 0, solved: [], tried: [], help: [], marks: [] };
      delete laptop.progress.gotchas.g; laptop.progress.current = "N"; await laptop.saveProgress();
      const again = phone.reopen(); await again.connectProgress(doc);  // the phone's page opens again, with its old copy
      laptop.lp("N").step = 1; await laptop.saveProgress();
      const n = doc.now();
      return { at: n.lessons.L.checks.at, gotchas: n.gotchas, current: n.current, phone: again.progress.current };
    """)
    assert got == {"at": 0, "gotchas": {}, "current": "N", "phone": "N"}


def test_a_device_whose_clock_is_behind_still_wins_with_a_later_change():
    got = run("""
      const doc = account();
      const a = tab(), b = tab();
      await a.connectProgress(doc); await b.connectProgress(doc);
      a.lp("L").checks = { at: 0, solved: [], tried: [], help: [], marks: [] }; await a.saveProgress();   // "try again"
      clock -= 100000;                                               // b's clock is well behind
      b.lp("x").step = 1; await b.saveProgress();                     // b sees a's change...
      b.lp("L").checks = { at: 2, solved: [0, 1], tried: [], help: [], marks: [] }; await b.saveProgress();  // ...then answers
      a.lp("y").step = 1; await a.saveProgress();
      return doc.now().lessons.L.checks.at;
    """)
    assert got == 2


def test_a_change_merged_in_from_another_tab_is_never_claimed_as_this_tabs():
    """a takes in b's cleared gotcha. c then picks a new answer. a's next save must not re-claim the clearing as its
    own (a newer stamp) and undo c's newer choice."""
    got = run("""
      const doc = account();
      const a = tab(), b = tab(), c = tab();
      for (const t of [a, b, c]) t.progress.gotchas.g = "first";
      await a.connectProgress(doc); await b.connectProgress(doc); await c.connectProgress(doc);
      delete b.progress.gotchas.g; await b.saveProgress();           // b clears it
      a.lp("x").step = 1; await a.saveProgress();                     // a takes that in
      c.progress.gotchas.g = "second"; await c.saveProgress();        // c picks again, later
      a.lp("y").step = 1; await a.saveProgress();
      return doc.now().gotchas;
    """)
    assert got == {"g": "second"}


def test_practice_examples_combine_across_devices_without_awarding_lessons_or_days():
    got = run("""
      const doc = account();
      const a = tab(), b = tab();
      await a.connectProgress(doc); await b.connectProgress(doc);
      a.progress.examples = ["timer", "reply2", "code0"];
      await a.saveProgress();
      b.progress.examples = ["reply2", "invite1", "untrusted"];
      await b.saveProgress();
      const c = tab(); await c.connectProgress(doc);
      const {examples, days, lessons, current, solved} = c.progress;
      return {examples, days, lessons, current, solved};
    """)
    assert got == {"examples": ["code0", "invite1", "reply2", "timer"], "days": [], "lessons": {}, "current": None, "solved": {}}


def test_a_save_nobody_waits_for_is_on_this_device_at_once_and_still_reaches_the_account():
    """Run tests shows its result without waiting for the account (runTests calls saveProgress and moves on).
    The copy on this device is written before saveProgress waits for anything, the account copy follows,
    and a failure is still said once."""
    got = run("""
      const doc = account();
      const a = tab();
      await a.connectProgress(doc);
      a.progress.solved.sum = { count: 1 }; const pending = a.saveProgress();   // not waited for
      const here = a.saved().solved.sum.count, thereYet = !!(doc.now().solved || {}).sum;
      await pending;
      doc.fail.set = true;
      a.progress.solved.next = { count: 1 }; const failing = a.saveProgress();  // not waited for, and the account is down
      const kept = a.saved().solved.next.count;
      await failing;
      return { here, thereYet, there: doc.now().solved.sum.count, kept, toasts };
    """)
    assert got["here"] == 1 and not got["thereYet"], "this device has it before the account answers"
    assert got["there"] == 1, "the account copy still gets the save"
    assert got["kept"] == 1 and got["toasts"] == ["Not saved to your account yet. Kept on this device."]


def test_run_tests_shows_the_result_before_the_account_answers():
    page = page_source()
    start = page.index("async function runTests() {")
    body = page[start:page.index("\n}\n", start)]
    assert "await saveProgress" not in body, "the result waits for the account again"
    assert body.index("saveProgress(); renderTop();") < body.index('$("machine").scrollIntoView'), "save here first, then show the result"


def _step_save_line() -> str:
    page = page_source()
    step = page[page.index("function setStep("):page.index("// One primary action per step.")]
    return next(line for line in step.splitlines() if "saveProgress()" in line)


def test_an_answer_in_check_saves_once_and_opening_a_step_always_saves():
    """Each Check answer saves and then redraws its step (setStep(1, true)). The redraw saves again only if the
    furthest step moved; any other setStep saves, which is what records a lesson being opened."""
    node = shutil.which("node")
    if not node:
        pytest.skip("node is not installed")
    script = """
      let saves = 0; const saveProgress = () => { saves++; };
      const rec = { step: 1, done: false }, lp = () => rec, cur = { kind: "lesson", id: "L" };
      const step = (i, keep) => { const before = saves; /*LINE*/ return [saves - before, rec.step]; };
      const out = [step(1, true), step(2, true), step(2, false), step(0, false)];
      rec.done = true; out.push(step(3, true), step(3, false));
      console.log(JSON.stringify(out));
    """.replace("/*LINE*/", _step_save_line())
    out = subprocess.run([node, "-e", script], capture_output=True, text=True, encoding="utf-8")
    assert out.returncode == 0, out.stderr[-1500:]
    same, moved, opened, back, done_redraw, done_open = json.loads(out.stdout)
    assert same == [0, 1], "redrawing the step an answer was given on saved a second time"
    assert moved == [1, 2], "a redraw that moves the furthest step is saved"
    assert opened == [1, 2] and back == [1, 2], "opening a step saves, and going back never lowers the furthest step"
    assert done_redraw == [0, 2] and done_open == [1, 2], "a finished lesson keeps its step"
    page = page_source()
    redraws = [line for line in page.splitlines() if "setStep(1, true)" in line]
    assert len(redraws) == 4 and all("saveProgress(); setStep(1, true)" in line for line in redraws), \
        "every redraw of Check after an answer must save first: setStep(1, true) does not"


def test_start_lesson_1_never_replaces_a_path_saved_in_the_account():
    """A returning learner on a new device can be shown the first visit (the wait for the account ran out, or
    the first read failed). Pressing "Start your first assignment" then must not write the default AI path over the path
    their account holds, whether or not that copy has time stamps."""
    got = run("""
      const out = {};
      const press = async (start, slow) => {
        const doc = account(start), a = tab();
        a.firstPath(); a.progress.current = "l1"; a.lp("l1").step = 0; await a.saveProgress();  // pressed before the account answered
        const before = a.progress.focus || null;
        if (slow) { doc.fail.get = true; await a.connectProgress(doc); a.accountKnown(); doc.fail.get = false; await a.saveProgress(); }
        else { await a.connectProgress(doc); a.accountKnown(); }
        return { before, here: a.progress.focus, account: doc.now().focus };
      };
      const base = { solved: {}, days: ["2026-10-01"], lessons: { p9: { step: 2, checked: null } }, gotchas: {}, current: "p9" };
      out.stamped = await press({ ...base, focus: "platform", stamps: { focus: 500, current: 500 } });
      out.otherStamps = await press({ ...base, focus: "platform", stamps: { "L:p9": 500 } });
      out.noStamps = await press({ ...base, focus: "both" });
      out.failedRead = await press({ ...base, focus: "both" }, true);
      out.newLearner = await press(undefined);          // an account with nothing saved: the default is saved
      out.emptyPath = await press({ ...base });         // an account that never picked a path
      const alone = tab(); alone.firstPath(); const waiting = alone.progress.focus || null; alone.accountKnown();
      out.noAccount = [waiting, alone.progress.focus, (alone.saved() || {}).focus];
      const late = tab(); late.accountKnown(); late.firstPath(); out.afterBoot = late.progress.focus;
      const joined = tab(); await joined.connectProgress(account()); joined.firstPath(); out.afterJoin = joined.progress.focus;
      return out;
    """)
    for case in ("stamped", "otherStamps"):
        assert got[case] == {"before": None, "here": "platform", "account": "platform"}, case
    for case in ("noStamps", "failedRead"):
        assert got[case] == {"before": None, "here": "both", "account": "both"}, case
    assert got["newLearner"] == {"before": None, "here": "ai", "account": "ai"}, "with nothing in the account, the AI path the welcome showed is saved"
    assert got["emptyPath"] == {"before": None, "here": "ai", "account": "ai"}
    assert got["noAccount"] == [None, "ai", "ai"], "with no account, the path is saved on this device as soon as that is known"
    assert got["afterBoot"] == "ai" and got["afterJoin"] == "ai", "once the account is in, or is not coming, the press saves at once"


def test_the_coachs_mute_and_quiet_spell_follow_the_learner_and_each_change_sticks():
    """progress.coach (page/coach.js) holds the mute switch and when one of his lines was last closed. Each is
    its own change: muting in one tab and closing a line in another keep both, and unmuting later is not undone
    by a tab that still holds the older value."""
    got = run("""
      const doc = account();
      const a = tab(), b = tab();
      await a.connectProgress(doc); await b.connectProgress(doc);
      const before = "coach" in doc.now();
      a.progress.coach = { mute: true, quiet: 0 }; await a.saveProgress();        // mute in one tab
      b.progress.coach = { mute: false, quiet: 5000 }; b.lp("x").opened = true; await b.saveProgress();  // close a line in the other (its mute is the old value)
      const both = structuredClone(doc.now().coach);
      const c = tab(); await c.connectProgress(doc);                                 // another device opens later
      const elsewhere = structuredClone(c.progress.coach);
      c.progress.coach.mute = false; await c.saveProgress();                         // unmute there
      a.lp("y").opened = true; await a.saveProgress();                               // the first tab saves something else
      return { before, both, elsewhere, after: doc.now().coach, lessons: Object.keys(doc.now().lessons).sort() };
    """)
    assert got["before"] is False, "a learner who never touched the coach saves nothing about him"
    assert got["both"] == {"mute": True, "quiet": 5000}
    assert got["elsewhere"] == {"mute": True, "quiet": 5000}
    assert got["after"] == {"mute": False, "quiet": 5000}, "unmuting came undone"
    assert got["lessons"] == ["x", "y"]


def test_a_rating_in_a_tab_that_is_behind_does_not_wipe_a_use_case_typed_elsewhere():
    """`mine` (the learner's own use case, with the ratings they gave) merges as a whole and the newer copy
    wins. "Got it" on an answer, also on one of the coach's, adds a rating: that must not count as a newer edit,
    or a press in a tab opened earlier would put back the old use case over one typed since on another device."""
    got = run("""
      const doc = account();
      const a = tab(), b = tab();
      a.mine().usecase = "old words"; a.saveMine(); await a.connectProgress(doc);
      await b.connectProgress(doc);
      b.mine().usecase = "new words, typed on the other device"; b.saveMine(); await b.saveProgress();
      const stale = a.mine().usecase;
      a.sendFeedback("", "coach", "resolved", true, "What am I learning today?"); await a.saveProgress();   // the tab that is behind
      const out = { stale, account: doc.now().mine.usecase, here: a.progress.mine.usecase, timers: timers.length, rated: doc.now().mine.feedback.length };
      // on one device with nothing newer elsewhere, the rating is kept and saved
      const solo = account(), c = tab();
      await c.connectProgress(solo);
      c.mine().usecase = "mine"; c.saveMine(); await c.saveProgress();
      const at = c.progress.mine.updatedAt;
      c.sendFeedback("req-1", "ask_lesson", "resolved", false, ""); await c.saveProgress();
      out.solo = { kept: solo.now().mine.feedback.map(f => [f.feature, f.request, f.name, f.value]), usecase: solo.now().mine.usecase, sameTime: c.progress.mine.updatedAt === at };
      return out;
    """)
    assert got["stale"] == "old words"
    assert got["account"] == "new words, typed on the other device", "a rating pressed in the older tab wiped the newer use case"
    assert got["here"] == "new words, typed on the other device"
    assert got["rated"] == 1, "the rating is kept beside the newer use case"
    assert got["timers"] >= 1, "the rating is still saved shortly after, like every change to `mine`"
    assert got["solo"] == {"kept": [["ask_lesson", "req-1", "resolved", False]], "usecase": "mine", "sameTime": True}


def test_ratings_given_in_two_tabs_are_all_kept_once_each_oldest_first():
    """Ratings leave the use case's `updatedAt` alone, so two copies can hold different ratings under the same time.
    Every merge joins them: a later save of ordinary progress never drops a rating, and none is doubled."""
    got = run("""
      const notes = d => (d.mine.feedback || []).map(f => f.rationale);
      const doc = account(), a = tab(), b = tab();
      a.mine().usecase = "words"; a.saveMine(); await a.connectProgress(doc); await b.connectProgress(doc);
      a.sendFeedback("", "coach", "resolved", true, "one"); await a.saveProgress();
      b.lp("x").opened = true; await b.saveProgress();                               // only lesson progress, in the other tab
      const kept = notes(doc.now());
      b.sendFeedback("", "coach", "resolved", false, "two"); await b.saveProgress();
      a.sendFeedback("", "coach", "resolved", true, "three"); await a.saveProgress();
      await b.saveProgress(); await a.saveProgress();
      const all = notes(doc.now()), usecase = doc.now().mine.usecase;
      // a first merge between copies with no time stamps (mergeProgress), and one with nothing under `mine`
      const old = account({ solved: {}, days: [], lessons: {}, gotchas: {}, mine: { usecase: "there", updatedAt: 5, feedback: [{ at: 1, rationale: "there" }] } });
      const c = tab(new Map([["drill-progress", JSON.stringify({ solved: {}, days: [], lessons: {}, gotchas: {}, mine: { feedback: [{ at: 2, rationale: "here" }] } })]]));
      await c.connectProgress(old);
      const bare = account({ solved: {}, days: [], lessons: {}, gotchas: {}, stamps: { focus: 1 } }), d = tab(); await d.connectProgress(bare);
      // the list stays at 300, and the oldest go first
      const many = n => Array.from({ length: 200 }, (_, i) => ({ at: 2 * i + n, rationale: String(2 * i + n) }));
      const full = account({ solved: {}, days: [], lessons: {}, gotchas: {}, stamps: { focus: 1 }, mine: { feedback: many(0) } }), e = tab();
      e.mine().feedback = many(1); await e.connectProgress(full);
      const list = notes(full.now());
      return { kept, all, usecase, old: [notes(old.now()), old.now().mine.usecase], bare: "mine" in bare.now(), full: [list.length, list[0], list[299]] };
    """)
    assert got["kept"] == ["one"], "a save of lesson progress in the other tab dropped the rating"
    assert got["all"] == ["one", "two", "three"] and got["usecase"] == "words"
    assert got["old"] == [["there", "here"], "there"]
    assert got["bare"] is False, "a learner with nothing under `mine` still saves nothing there"
    assert got["full"] == [300, "100", "399"]


def test_a_merge_tells_the_coach_and_a_pressed_setting_is_the_newest_change_in_a_tab_that_is_behind():
    """The coach keeps a small copy of his settings on the device (page/coach.js): he is told after each merge
    with the account (coachSettle). And a press on his switch is stamped by the press (stampKeys): a tab that is
    behind already held the value it sets, so comparing with what it last stamped would see no change."""
    got = run("""
      const doc = account();
      const a = tab(), b = tab();
      await a.connectProgress(doc); await b.connectProgress(doc);
      const joined = [a.settled.length, b.settled.length];
      a.progress.coach = { mute: true, quiet: 0 }; await a.saveProgress();              // muted in one tab
      b.progress.coach = { mute: false, quiet: 0 }; b.stampKeys(["coach.mute"]); await b.saveProgress();   // unmuted in the tab that never saw the mute
      const account1 = structuredClone(doc.now().coach);
      a.lp("x").opened = true; await a.saveProgress();
      return { joined, account1, first: a.progress.coach, told: a.settled.length > joined[0] && a.settled.every(m => m === true) };
    """)
    assert got["joined"] == [1, 1], "told when the account copy is first merged in"
    assert got["account1"] == {"mute": False, "quiet": 0}, "the unmute pressed in the tab that was behind came undone"
    assert got["first"] == {"mute": False, "quiet": 0} and got["told"], "the first tab takes the newer change, and the coach is told"
