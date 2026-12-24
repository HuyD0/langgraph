"""Run the page's actual routing, progress and feedback functions on a short path."""

from __future__ import annotations

import json
import shutil
import subprocess

import pytest

from drill.content.build import page_source


def run(body: str):
    node = shutil.which("node")
    if not node:
        pytest.skip("node is not installed")
    page = page_source()
    code = []
    for name in ("MIX_RUN", "PLACES", "lp", "started", "isDoneL", "trackNext", "orderFor", "knownLesson", "stepNames", "STEP_ICON", "checkQs", "checkDone", "savedCount"):
        i = page.index(f"const {name} = ")
        code.append(page[i:page.index("\n", i)])
    for name in ("nextLesson", "mixNext", "todayLesson", "lessonSteps", "stepDone", "goNext", "lessonCoach",
                 "learnParagraph", "showCheckSkip", "showPracticeSkip", "visibleMap", "cityPanel", "cityFire", "cityOffset", "swipedPhase",
                 "landmarkMesh", "tourProject",
                 "checkOrder", "checkClue", "checkState", "checkHelp", "checkSolve", "timerComparison", "openSearch", "closeSearch"):
        i = page.index(f"function {name}(")
        code.append(page[i:page.index("\n}\n", i) + 2])
    harness = """
    const ORDER = ["a", "b"], TRACKS = [{lessons:["t", "u"]}], ALL_LESSONS = ORDER.concat(TRACKS[0].lessons);
    const trackOf = {t:{tr:TRACKS[0]}, u:{tr:TRACKS[0]}}, renamedTo = k => k;
    const progress = {lessons:{}, solved:{}, focus:"both", current:null};
    const STEPS = ["Learn","Check","Build","Explain"], byId = {a:{practice:{}}}, packOf = () => false;
    const LESSONS = {a:{check:["Question",["one","two","three"],1,"why"]}};
    let clock = 0, cur = {kind:"lesson", id:"a", step:3}, offered, searchFrom, searchY, wordOpen;
    const noop = () => {}, saveProgress = noop, markDay = noop, finishMarks = id => { lp(id).first ||= { date: "2026-12-22", at: ++clock }; }, fxScreen = noop,
      setStep = noop, firstMarks = noop, askGaveUp = noop, revealFeedback = noop, doneBloom = noop,
      showDone = (_, after) => offered = after, musicFinished = () => {}, building = () => false, canFinish = () => true,
      phaseOf = {m:{modules:["m"]}}, MOD = {m:{lessons:ALL_LESSONS}}, modOf = {a:{id:"m"},t:{id:"m"}},
      ic = () => "", md = text => text, coachDone = noop, coachSpeak = noop;
    const window = {scrollY:512, scrollTo:(x,y) => window.scrollY = y};
    let view = "board", focused;
    const document = {querySelector:() => ({id:view})}, show = name => {view = name; window.scrollY = 0;},
      closeNotebook = noop, renderSearch = noop, $ = id => ({hidden:view !== id, focus:() => focused=id, select:noop});
    """
    script = harness + "\n".join(code) + "\nconsole.log(JSON.stringify((() => {" + body + "})()));"
    result = subprocess.run([node, "-e", script], capture_output=True, text=True, encoding="utf-8")
    assert result.returncode == 0, result.stderr[-1400:]
    return json.loads(result.stdout)


def test_saved_step_and_filled_count_are_bounded_integers():
    assert run("""
      return [2, 12, -1, 1.5, "2", "<b>", null, {}, Infinity].map(x => savedCount(x, 3));
    """) == [2, 3, 0, 0, 0, 0, 0, 0, 0]


def test_learn_resumes_on_either_path_but_a_changed_preference_takes_precedence():
    assert run("""
      const untouched = started("a"); lp("a"); const preview = started("a");
      progress.current = "u"; lp("u").opened = true;
      const both = todayLesson(); progress.focus = "ai"; const ai = todayLesson();
      progress.focus = "platform"; const track = todayLesson();
      progress.current = "unknown"; return [untouched, preview, both, ai, track, todayLesson()];
    """) == [False, False, "u", "a", "u", "t"]


def test_finish_and_home_offer_the_same_next_lesson_when_mixing_both():
    assert run("""
      progress.current = "a"; lp("a").opened = true; goNext();
      const first = [offered, progress.current, todayLesson()];
      cur.id = "t"; lp("t").opened = true; goNext();
      return [first, offered, progress.current, todayLesson()];
    """) == [["b", "b", "b"], "u", "u", "u"], "one lesson in, Mix both stays on the same subject, on the finish screen and on Home"


def test_redoing_an_early_lesson_never_offers_a_finished_one_next():
    assert run("""
      progress.focus = "ai"; lp("b").done = true; goNext();        // a is redone after b was finished
      const redo = [offered, progress.current];
      cur.id = "t"; goNext();                                      // first time through: the next one in order
      const inOrder = [offered, progress.current];
      lp("u").done = true; goNext();                               // t again, with the rest of its track finished
      return [redo, inOrder, offered, progress.current];
    """) == [[None, None], ["u", "u"], None, None]


def test_preview_has_the_right_step_name_and_skipped_checks_stay_unmarked():
    preview, code, finished = run('lp("a").step = 2; return [lessonSteps("a", 2), lessonSteps("b", 0), lessonSteps("a", 4)];')
    assert '<li class="stepbtn" aria-current="step"><i></i><span>Practice' in preview
    assert preview.count('class="stepbtn done"') == 1 and '<li class="stepbtn"><i></i><span>Check' in preview
    assert "Build" in code and "Practice" not in code
    assert finished.count('class="stepbtn done"') == 4 and "aria-current" not in finished, "after a finished day every step is behind you"


def test_help_retains_authored_clues_and_never_rules_out_the_answer():
    assert run("""
      const q = LESSONS.a.check;
      for (const order of [[2,1,0], [1,0,2], [0,2,1]]) {
        for (let k = 0; k < 3; k++) {
          const [letter] = checkClue(["test", q[1], k], order, []).match(/[ABC](?=\\.)/);
          if (order["ABC".indexOf(letter)] === k) return false;
        }
      }
      const order = [1,0,2], st = checkState("a");
      checkHelp(); const first = [st.help[0], st.solved[0]];
      checkHelp(); return [first, st.solved[0], st.marks[0], lp("a").checked,
        checkClue([...q,"read the example"], order, []), checkClue(q, order, [2]).includes("rule out")];
    """) == [[1, False], True, "curtain", None, "read the example", False]


def test_one_portrait_accompanies_both_the_wrong_pick_and_its_clue():
    html = run('return lessonCoach("wrong", "Try again", "Look at the last line");')
    assert html.count('class="portrait ') == 1 and 'class="portrait clue"' in html
    assert "Try again" in html and "Look at the last line" in html
    assert run('return lessonCoach("wrong", "");') == ""


def test_a_list_of_definitions_keeps_the_words_and_inline_formatting():
    text = "Three stops. <b>Input</b> reads <code>x</code>. <b>Check</b> tests it. <b>Output</b> shows it."
    html = run(f"return learnParagraph({json.dumps(text)});")
    assert html.count("<li>") == 3
    assert html.replace('</p><ul class="terms" role="list"><li>', ' ').replace(
        '</li><li>', ' ').removeprefix('<p>').removesuffix('</li></ul>') == text
    assert run('return learnParagraph("Keep <b>this</b>. <b>And</b> this.");') == (
        "<p>Keep <b>this</b>. <b>And</b> this.</p>"
    )


def test_check_footer_offers_skip_after_a_first_try_or_clue():
    assert run("""
      const st = checkState("a"), fresh = showCheckSkip(st);
      st.tried[0] = [0]; const tried = showCheckSkip(st);
      st.tried[0] = []; st.help[0] = 1; const helped = showCheckSkip(st);
      st.help[0] = 0; st.solved[0] = true;
      return [fresh, tried, helped, showCheckSkip(st)];
    """) == [False, True, True, True]


def test_closing_search_restores_the_same_view_even_after_opening_it_twice():
    assert run("openSearch(); openSearch(); closeSearch(); return [view, window.scrollY, focused];") == [
        "board", 512, "searchBtn",
    ]


def test_browsing_maps_preserves_the_saved_path_and_stage():
    assert run("""
      progress.focus = "both"; progress.current = "t"; lp("t").step = 1;
      return [visibleMap(null, true, 1), visibleMap("ai", true, 1), visibleMap("platform", false, 1),
              visibleMap("platform", false, 0), progress.focus, todayLesson(), lp("t").step];
    """) == ["platform", "ai", "platform", "ai", "both", "t", 1]


def test_all_maps_change_to_dawn_after_the_last_lesson():
    assert run("""
      return [0,1,2,3,4,5,"t"].every(city =>
        cityPanel(city, 2, 3).includes('data-city="' + city + '"') &&
        cityPanel(city, 2, 3).includes('aria-label="Explore ' + PLACES[city] + ' in 3D"') &&
        !cityPanel(city, 2, 3).includes("3D tour") &&
        cityPanel(city, 3, 3).includes('data-city="dawn"') &&
        !cityPanel(city, 3, 3).includes("wisps"));
    """)


def test_tour_cities_have_distinct_geometry_and_a_perspective_camera():
    assert run("""
      const camera = {cos:1,sin:0,tilt:0,level:1,unit:90,x:0,y:0};
      const sites = [0,1,2,3,4,5,"t"].map(city => landmarkMesh(city, {}));
      const points = sites.map(site => site.flatMap(face => face.points));
      return points.every(pts => pts.every(p => tourProject(p,camera).every(Number.isFinite))
        && new Set(pts.map(p=>p[2])).size > 8 && new Set(pts.map(p=>p[1])).size > 8)
        && new Set(points.map(pts=>JSON.stringify(pts))).size === 7
        && tourProject([1,1,1],camera)[0] > tourProject([1,1,-1],camera)[0];
    """)


def test_practice_offers_skip_after_a_try_or_clue_and_hides_it_on_success():
    assert run("""
      const fresh = {i:0, solved:null, tried:[], help:0};
      return [{}, {tried:[1]}, {help:1}, {fails:1}, {help:2,solved:0}]
        .map(changes => showPracticeSkip({...fresh, ...changes}));
    """) == [False, True, True, True, False]


def test_scene_depth_stays_bounded_and_responds_to_scroll_and_pointer():
    assert run('''
      const r = {top:300, left:100, height:200, width:600};
      return [cityOffset(r,800,null), cityOffset({...r,top:100},800,null),
              cityOffset(r,800,{x:700,y:300}), cityOffset(r,800,{x:0,y:1000})];
    ''') == [[0, 0], [0, 0.5], [1, -1], [-1, 1]]


def test_horizontal_swipes_follow_phase_order_and_leave_vertical_scrolling_alone():
    assert run('''
      return [swipedPhase(0,6,-70,10), swipedPhase(4,6,90,2), swipedPhase(5,6,-100,0),
              swipedPhase(0,6,80,0), swipedPhase(2,6,-60,90), swipedPhase(1,6,8,0)];
    ''') == [1, 3, 5, 0, 2, 1]


def test_practice_compares_only_idle_time_and_stops_at_each_limit():
    assert run("""
      return [-1, 9, 10, 11, 15, 29, 30, 50].map(n => {
        const t = timerComparison(n);
        return [t.time, t.saved, t.oneRunning];
      });
    """) == [[0, 0, False], [9, 0, False], [10, 0, True], [11, 1, True], [15, 5, True],
             [29, 19, True], [30, 20, False], [40, 20, False]]


def test_practice_opens_real_lessons_in_curriculum_order_without_a_parallel_syllabus():
    from drill.content import build_data

    page = page_source()
    examples = page[page.index("const workCases = "):page.index("const jobDrafts = ")]
    examples += page[page.index("const quickLabs = "):page.index("const quickDrafts = ")]
    labs, jobs = run(examples + "return [quickLabs, Object.values(workCases)];")
    data = build_data()
    modules = {m["id"]: m["lessons"] for m in data["modules"]}
    phase_by_lesson = {
        lesson: i
        for i, phase in enumerate(data["lifecycle"])
        for module in phase["modules"]
        for lesson in modules[module]
    }
    assert {job["field"] for job in jobs} == {"MLOps", "LLMOps", "Classical ML", "AI engineering", "Platform"}
    assert len(labs) == 3
    for task in labs + jobs:
        assert task["next"] in data["lessons"]
    for job in jobs:
        assert job["question"].endswith("?") and job["clue"] and job["answer"] and job["evidence"]
        if job["field"] == "Platform":
            assert all(x in data["lessons"] and x not in phase_by_lesson for x in job["steps"])
        else:
            assert [phase_by_lesson[x] for x in job["steps"]] == list(range(len(data["lifecycle"])))
