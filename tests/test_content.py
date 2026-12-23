"""The Daily Drill page's content must be solvable, complete, plain, and the same everywhere.

Every lesson's exercise is checked twice: its reference solution, and its fill-in-the-blanks
scaffold with the intended answers filled in, both against the exercise's own cases. The
page is then built in memory, which also fails if Big-O notation appears in anything the
learner reads, or if the app includes exercises outside the lesson paths.
"""

from __future__ import annotations

import json
import re
from pathlib import Path

import pytest

from drill.content import big_o_leftovers, build_data, build_page, check_exercises
from drill.content import modules
from drill.content.model import Module
from drill.problems import ALL_PROBLEMS
from drill.content.build import page_source


@pytest.fixture(scope="module")
def loaded() -> list[Module]:
    return modules.load()


@pytest.fixture(scope="module")
def data(loaded) -> dict:
    return build_data(loaded)


@pytest.mark.parametrize("module_id", modules.ORDER)
def test_every_exercise_and_scaffold_passes_its_own_cases(module_id):
    assert check_exercises(modules.load([module_id])) > 0


def test_modules_are_in_order_and_lessons_are_unique(loaded):
    assert [m.id for m in loaded] == modules.ORDER
    ids = [lesson_id for m in loaded for lesson_id in m.lesson_ids]
    assert len(ids) == len(set(ids)), "a lesson id appears twice"
    lifecycle_modules = [mid for _, _, ms in modules.LIFECYCLE for mid in ms]
    track_modules = [mid for _, _, _, ms in modules.TRACKS for mid in ms]
    assert lifecycle_modules == modules.PATH, "the path teaches the stages in order, so PATH follows LIFECYCLE"
    assert modules.ORDER == modules.PATH + track_modules, "every module is in one lifecycle stage or one track, path first"
    assert len(set(modules.ORDER)) == len(modules.ORDER), "a module is in only one place"


def test_the_path_has_six_phases_one_sticker_shape_each():
    # The page gives each phase its own sticker shape and rail icon, six of each (phShape, PH_ICON).
    assert len(modules.LIFECYCLE) == 6, "a seventh phase needs a seventh sticker shape and icon in page.html"


def test_every_module_has_an_icon_for_its_stickers():
    # Each sticker shows its module's icon inside its phase's shape.
    page = page_source()
    icons = page.split("const MOD_ICON = {", 1)[1].split("};", 1)[0]
    named = set(re.findall(r'"?([a-z-]+)"?\s*:', icons))
    missing = [mid for mid in modules.ORDER if mid not in named]
    assert not missing, f"MOD_ICON has no icon for {missing}"


def test_lesson_numbers_are_never_written_into_text():
    """A lesson's number (1.2, P3.1) moves whenever a lesson is inserted before it, which happened twice
    in one week. So learner-facing text and the content's own notes name a lesson by title or id, and
    the page works the number out from the id (lessonNo) when it has to show one."""
    from drill.content.build import PAGE_PARTS, PAGE_TEMPLATE

    content = Path(modules.__file__).parent
    files = sorted(content.glob("*.py")) + sorted((content.parent / "checks").glob("*.py")) + [PAGE_TEMPLATE] + sorted(PAGE_PARTS.glob("*.js"))
    files += [content.parent / name for name in ("callbacks.py", "trust.py", "diagrams.py")]
    written = re.compile(r"\b(?:[Ll]essons?|[Rr]evisit)\s+P?\d+\.\d+\b")
    bracketed = re.compile(r"(?<![\w.(`$])\(P?[1-9]\.\d{1,2}\)")  # "(1.3)" in prose: a phase number, never 0.x
    hits = []
    for f in files:
        for n, line in enumerate(f.read_text(encoding="utf-8").splitlines(), 1):
            notes = f.name in ("callbacks.py", "trust.py", "diagrams.py")  # the notes files, where "(1.3)" crept in
            if written.search(line) or (notes and bracketed.search(line)):
                hits.append(f"{f.relative_to(content.parent.parent.parent)}:{n}: {line.strip()[:80]}")
    assert not hits, "name the lesson, not its number (numbers move):\n" + "\n".join(hits)


def test_every_lesson_picture_belongs_to_a_real_lesson():
    # A lesson's own sticker picture is a sprite symbol "s-<lesson id>"; a typo would silently fall back.
    page = page_source()
    pictures = re.findall(r'<symbol id="s-([a-z0-9_]+)"', page)
    lessons = {lid for m in modules.load(modules.ORDER) for lid in m.lesson_ids}
    assert pictures, "no lesson pictures found"
    assert len(pictures) == len(set(pictures)), "a lesson has two pictures"
    assert not set(pictures) - lessons, f"pictures for lessons that don't exist: {set(pictures) - lessons}"
    missing = sorted(lessons - set(pictures))
    assert not missing, f"lessons without a sticker picture (add a s-<id> symbol line to page/sprite.svg): {missing}"


def test_every_lesson_has_its_own_exercise_and_learn_panel(data):
    lessons = set(data["lessons"])
    assert {p["id"] for p in data["bank"]} == set(data["learn"]) == lessons


def test_interview_bank_stays_out_of_the_app(data):
    assert "classics" not in data
    assert not {p.id for p in ALL_PROBLEMS}.intersection(p["id"] for p in data["bank"])
    assert all(lesson["angle"][3] is None for lesson in data["lessons"].values())
    html = build_page(data)
    for retired in ("Practice sets", "Classic interview problems", "data-practice=", "data-classic=", "openPractice("):
        assert retired not in html
    assert "data-quick-open" in html


def test_no_big_o_in_learner_facing_text(data):
    assert big_o_leftovers(data) == []


def test_page_embeds_the_content(data):
    html = build_page(data)
    assert "/*DATA*/" not in html
    assert json.dumps(data["modules"][0]["title"]) in html


def test_page_embeds_the_design_tokens(data):
    """tokens.css is the one place colors and fonts live; the page must use only names it defines."""
    from pathlib import Path

    here = Path(__file__).parent.parent / "src" / "drill" / "content"
    tokens, page = (here / "tokens.css").read_text(encoding="utf-8"), page_source()
    defined = set(re.findall(r"(--[a-z][a-z0-9-]*)\s*:", tokens))
    used = set(re.findall(r"var\((--[a-z][a-z0-9-]*)", page))
    page_local = set(re.findall(r"(?<!var\()(--[a-z][a-z0-9-]*)", page))  # e.g. --toph, set by the script
    assert used <= defined | page_local, f"used but never defined: {sorted(used - defined - page_local)}"
    html = build_page(data)
    assert "/*TOKENS*/" not in html and "--accent: #2346d1" in html


def test_every_gotcha_has_a_lesson_and_code_to_spot(data):
    """Each card is a "Spot the gotcha" challenge in one lesson, or a Build-step habit."""
    lessons = set(data["lessons"])
    shown_in: dict[str, str] = {}
    habits = []
    for card in data["aiGotchas"] + data["iacGotchas"] + data["rules"]:
        title, why, before, after, where = card
        assert title and why, card
        if where.startswith("build:"):
            habits.append(where)
            continue
        assert where in lessons, f"{title!r} points at {where!r}, which is not a lesson"
        assert where not in shown_in, f"{where} has two gotchas: {shown_in[where]!r} and {title!r}"
        assert before and after and before != after, f"{title!r} needs code before and after"
        shown_in[where] = title
    assert sorted(habits) == ["build:error", "build:fail", "build:pass"]


def test_the_page_only_looks_up_elements_that_exist():
    """A removed element that the script still looks up breaks the page silently (the Notebook did)."""

    page = page_source()
    static = set(re.findall(r'id="([A-Za-z0-9_-]+)"', page))
    # Home also builds elements directly. Count literal IDs assigned to those nodes only.
    created = set(re.findall(r"const (\w+) = uiNode\(", page))
    static.update(value for var, value in re.findall(r'(\w+)\.id = "([A-Za-z0-9_-]+)";', page) if var in created)
    looked_up = set(re.findall(r'\$\("([A-Za-z0-9_-]+)"\)', page))
    assert looked_up <= static, f"looked up but not on the page: {sorted(looked_up - static)}"
    tabs = re.findall(r'data-nb="([a-z]+)"', page)
    assert tabs and all(f'id="nb-{t}"' in page for t in tabs), "every Notebook tab needs its nb-<tab> pane"


def test_every_machine_fits_its_example(data):
    """The machine animates the sample case, so it must sort exactly the input rows into its bins."""

    key = lambda r: json.dumps(r, sort_keys=True)
    machines = [p for p in data["bank"] if p.get("machine")]
    assert {p["id"] for p in machines} >= {"split_by_key", "validate_rows"}
    for p in machines:
        m, case = p["machine"], next(c for c in p["cases"] if c.get("sample"))
        rows, out = case["args"][0], case["expected"]
        assert isinstance(rows, list) and rows and all(isinstance(r, dict) for r in rows), p["id"]
        assert isinstance(out, list) and len(out) == len(m["bins"]), f"{p['id']}: one returned list per bin"
        assert sorted(key(r) for g in out for r in g) == sorted(key(r) for r in rows), f"{p['id']}: the bins hold exactly the input rows"
        field = m["label_field"] or case["args"][m["label_arg"]]
        assert all(field in r for r in rows), f"{p['id']}: every row has the pill's field {field!r}"
        if m["leak_arg"] is not None:
            assert isinstance(case["args"][m["leak_arg"]], str), f"{p['id']}: leak_arg names a field"



def test_every_build_it_for_real_card_points_at_a_real_notebook_section():
    from pathlib import Path

    from drill.content import real

    lessons = {lid for m in modules.load(modules.ORDER) for lid in m.lesson_ids}
    root = Path(__file__).resolve().parents[1] / "notebooks"
    for lesson_id, (notebook, section, uses) in real.REAL.items():
        assert lesson_id in lessons, f"no lesson {lesson_id}"
        assert notebook in real.NOTEBOOKS and uses, lesson_id
        cells = json.loads((root / f"{notebook}.ipynb").read_text(encoding="utf-8"))["cells"]
        headings = {line[3:].strip() for c in cells if c["cell_type"] == "markdown" for line in "".join(c["source"]).splitlines() if line.startswith("## ")}
        assert section in headings, f"{lesson_id}: {notebook} has no section {section!r}"


def test_the_use_case_questions_agree_with_the_python_answer(loaded):
    """Lesson 1.1's practice questions and its Python exercise must place every idea the same way."""
    from drill.content.modules import use_case

    ex = next(e["exercise"] for m in loaded for e in m.lessons if e["id"] == "use_case_score")
    namespace: dict = {}
    exec(ex["solution"], namespace)  # noqa: S102 - our own reference solution
    rows = [{"id": i["name"], "name": i["name"], "value": i["value"], "doable": i["doable"], "gate": i["gate"]} for i in use_case.IDEAS]
    lists = namespace[ex["fn"]](rows)
    code_bin = {r["id"]: name for name, got in zip(ex["machine"]["bins"], lists) for r in got}
    ids = [w for w, _ in use_case.WHERE]
    for idea, a in zip(use_case.IDEAS, ex["practice"]["asks"]):
        assert code_bin[idea["name"]] == ("shelve" if idea["bin"] == "gate" else idea["bin"]), idea["name"]
        assert (idea["bin"] == "gate") == bool(idea["gate"]), idea["name"]
        assert ids[a["answer"]] == idea["bin"] and idea["name"] in a["evidence"]["who"], idea["name"]
        assert a["wrong"][a["answer"]] is None and all(a["wrong"][k] for k in range(len(ids)) if k != a["answer"]), idea["name"]
    assert {i["bin"] for i in use_case.IDEAS} == set(ids), "every place gets at least one idea"


def test_motion_effects_keep_their_promises():
    """Every effect the script plays has its look, and the looks stay cheap: they never loop or blur,
    each root ends with fx-end (when the script removes it), and the engine checks motion first."""

    page = page_source()
    fx = page.split("/* fx: start */")[1].split("/* fx: end */")[0]
    assert "infinite" not in fx and "blur(" not in fx, "effects must end on their own and stay cheap to draw"
    played = set(re.findall(r'fxScreen\("([a-z]+)"', page)) | set(re.findall(r'fxOn\(.*?, "([a-z]+)", FX\.', page))
    assert played >= {"space", "merge", "spark", "bloom", "curtain", "heal", "smoke", "seal", "unveil", "room"}
    for name in played:
        assert f".fx-{name} " in fx, f"fx {name!r} is played but has no .fx-{name} rules"
        assert re.search(rf"\b{name}: ", page.split("const FX = {")[1].split("};")[0]), f"FX.{name} has no markup"
    defined = set(re.findall(r"@keyframes ([a-z-]+)", page))
    used = {n for decl in re.findall(r"animation:([^;}]+)", fx) for n in re.findall(r"\b(fx-[a-z-]+)", decl)}
    assert used <= defined, f"animations with no keyframes: {sorted(used - defined)}"
    engine = page.split("// ---------- motion: short effects")[1].split("const FX = {")[0]
    for fn in ("fxScreen", "fxOn", "fxMove"):
        body = engine.split(f"function {fn}(")[1].split("\n}")[0]
        assert "motionOn()" in body and "try {" in body, f"{fn} must check motion and never throw"
    assert 'e.animationName !== "fx-end"' in engine and "FX_LIMIT" in engine


def test_every_look_has_the_motion_tokens():
    """Effects read their colours from tokens, so each theme must define them (light, dark twice, dusk)."""
    from pathlib import Path

    tokens = (Path(__file__).parent.parent / "src" / "drill" / "content" / "tokens.css").read_text(encoding="utf-8")
    for name in ("--fx-core", "--fx-glow", "--fx-veil", "--fx-red", "--fx-mix", "--fx-cyan"):
        assert tokens.count(name + ":") == 4, name
    for name in ("--path", "--path-bg", "--path-line", "--path-ink"):
        assert tokens.count(name + ":") == 4, name
    for name in ("--dur-tap", "--dur-step", "--dur-moment", "--dur-big", "--dur-slide", "--ease-out", "--ease-in", "--ease-pop",
                 "--dur-enter", "--dur-swap-out", "--dur-drift", "--dur-breathe", "--dur-sweep", "--ease-enter", "--ease-swap", "--ease-drift", "--ease-breathe"):
        assert tokens.count(name + ":") == 1, name


def test_phase_tabs_are_one_piece_with_their_room():
    """Home's phases are a real tab list joined to the room below, and only the room's title shape glows."""

    page = page_source()
    rail = page.split("function railHtml(")[1].split("\n}")[0]
    assert 'role="tablist"' in rail and 'role="tab"' in rail and "aria-selected" in rail and 'aria-controls="phasePanel"' in rail
    assert 'badgeSvg(i, 11, st === "done" ? "done" : "")' in rail, "the tabs never get the glowing 'now' badge"
    assert 'id="phasePanel" role="tabpanel"' in page and "aria-labelledby=\"phtab${nidx}\"" in page
    assert '.rail.phtabs [role=tab]' in page and '"ArrowLeft"' not in rail, "arrow keys are handled once, outside railHtml"
    assert "ArrowRight" in page.split("the phase tabs: arrows")[1].split("});")[0]
    for rule in (".phasebox {", ".phasebox.here {", ".rail.phtabs {", ".rail.phtabs .sleeve {", ".book.room {"):
        assert rule in page, rule
    assert 'class="phasebox' in page and "data-showing=" in page, "the box must not carry data-phase, or any tap inside it would switch phase"


def test_the_phase_banner_follows_progress_and_stays_decorative(tmp_path):
    """The banner over each phase room has a scene per phase, and its spirit weakens as lessons get done:
    whole with nothing done, fewer open eyes and cracks part way, broken up when the phase is finished."""
    import shutil
    import subprocess

    from drill.content.build import PAGE_TEMPLATE

    parts = PAGE_TEMPLATE.parent / "page"
    css = (parts / "horizon.css").read_text(encoding="utf-8")
    assert not re.search(r"#[0-9a-fA-F]{3,8}\b", css), "the banner's colours are tokens"
    page = page_source()
    assert "${horizonHtml(nidx, pg.d, pg.n)}" in page and "horizonDraw(from)" in page
    node = shutil.which("node")
    if not node:
        pytest.skip("node is not installed")
    probe = (parts / "horizon.js").read_text(encoding="utf-8") + """
const n = s => (s.match(/class="eye"/g) || []).length;
console.log(JSON.stringify({
  phases: [HZ.length, HZ_ENERGY.length, HZ_AT.length],
  whole: HZ_AT.map((_, i) => n(hzCurse(i, 1))),
  half: HZ_AT.map((_, i) => [n(hzCurse(i, .4)), hzCurse(i, .4).includes('class="crack"')]),
  done: HZ_AT.map((_, i) => [n(hzCurse(i, 0)), hzCurse(i, 0).includes('class="stain"')]),
  finale: (() => { const saved = {}; globalThis.store = { get: k => saved[k] || null, set: (k, v) => { saved[k] = v; } };
    const mk = seen => { const cu = { html: "", insertAdjacentHTML(_, h) { this.html += h; } };
      const band = { cu, cls: new Set(), classList: { add: c => band.cls.add(c), remove: c => band.cls.delete(c) }, querySelector: () => cu, isConnected: seen, getClientRects: () => seen ? [1] : [] }; return band; };
    const hero = hzSorcerer(30, 90, 10, 20, 1, 4), play = (band, key) => horizonFinale(band, key, [10, 20], hero), won = () => saved["drill-hz-won"] || "[]";
    const one = mk(true), two = mk(true), gone = mk(false), late = mk(true), back = mk(true);
    play(one, "p0"); const first = one.cu.html; play(two, "p0"); const early = won(), again = two.cu.html.includes('class="blast"') && two.cls.has("finale");   // Home is drawn again while it plays
    play(gone, "p1");                                                                    // the learner leaves before it ends
    globalThis.document = { querySelectorAll: () => [], querySelector: () => null };
    horizonFinaleEnd("p0"); horizonFinaleEnd("p1"); play(late, "p0"); play(back, "p1");
    return { drawn: first.includes('class="bit"') && first.includes('class="burst"') && first.includes('class="blast"') && first.includes('data-pose="4"'),
      again, early, kept: won(), settled: !two.cls.has("finale"), once: late.cu.html === "" && !late.cls.has("finale"), replays: back.cu.html.includes('class="blast"') && back.cls.has("finale") }; })(),
  html: horizonHtml(2, 3, 4),
  hero: [hzHero(0, 1).match(/r="([\\d.]+)" opacity/)[1], hzHero(0, .2).match(/r="([\\d.]+)" opacity/)[1]].map(Number),
  track: [hzTrackCurse(1).includes('class="eye"'), hzTrackCurse(0).includes('class="stain"'), hzTrackCurse(.5).includes('class="band"')],
  awake: [hzHero(0, .5, true).includes('class="h-eye-blue"'), hzHero(0, .5, true).includes('class="band"'), n(hzCurse(0, 1) + hzHero(0, 1, true)), hzHero(0, .5).includes('class="h-eye-blue"'), horizonHtml(0, 0, 4).includes('data-awakened="false"')],
  stages: [0, .5, .9].map(p => hzSorcerer(30, 90, 200, 60, p, 0).match(/data-stage="(\\d)"/)[1]),
  face: [hzFace("answer").includes('class="h-eye-blue"'), hzFace("clue").includes('class="h-eye-blue"'), (hzCoach("answer", "x").match(/class="eye"/g) || []).length, hzTrackCurse(1).includes('class="body" d="M')],
}));"""
    (tmp_path / "hz.js").write_text(probe, encoding="utf-8")
    out = json.loads(subprocess.run([node, str(tmp_path / "hz.js")], capture_output=True, text=True, encoding="utf-8", check=True).stdout)
    assert out["phases"] == [len(modules.LIFECYCLE)] * 3, "one scene, one energy layer and one spirit place per phase"
    assert all(w == 9 for w in out["whole"])
    assert all(0 < e < 9 and crack for e, crack in out["half"])
    assert all(e == 0 and stain for e, stain in out["done"]), "a finished phase leaves only a stain"
    assert out["finale"]["drawn"], "the finale breaks the spirit apart"
    assert out["finale"]["again"] and out["finale"]["early"] == "[]", "a redraw of Home while the finale plays starts it again, and nothing is remembered yet"
    assert out["finale"]["kept"] == '["p0"]' and out["finale"]["settled"] and out["finale"]["once"], "a finale seen to the end is remembered, then never plays again"
    assert out["finale"]["replays"], "a finale the learner left before the end plays on the next visit"
    assert 'aria-hidden="true"' in out["html"] and 'data-hp="0.250"' in out["html"]
    assert out["hero"][1] > out["hero"][0], "the sorcerer's flame grows as lessons get done"
    assert out["track"] == [True, True, True], "the platform track has its own banner, spirit and sorcerer"
    assert out["awake"] == [True, False, 9, False, True], "tapping the hero lifts his blindfold; his blue eyes never count as the spirit's"
    assert out["stages"] == ["0", "1", "2"], "the hero has three stages that follow progress"
    assert out["face"] == [True, False, 0, True], "the blindfold comes off only for the answer; his eyes never count as the spirit's"
    assert '${horizonHtml("t", d, ids.length)}' in page


def test_a_practice_lesson_explains_itself_to_someone_who_practised(loaded):
    """Explain must not tell a learner who answered questions about the Python they never wrote."""
    for mod in loaded:
        for entry in mod.lessons:
            pr = entry["exercise"]["practice"]
            if not pr or not pr["explain"]:
                continue
            assert not re.search(r"\b(Python|elif)\b", pr["explain"]), entry["id"]


def test_a_practice_lesson_explains_itself_to_someone_who_answered(loaded):
    """Explain must not tell a learner who answered practice questions about code they never wrote."""
    for mod in loaded:
        for entry in mod.lessons:
            practice = entry["exercise"]["practice"]
            if not practice:
                continue
            assert practice["explain"], f"{entry['id']}: a practice set needs explain text"
            assert "Python" not in practice["explain"] and "elif" not in practice["explain"], entry["id"]
            for a in practice["asks"]:
                assert a["clue"] and a["why"], f"{entry['id']}: every question needs a clue and a why"


def test_the_right_practice_option_is_not_the_one_that_stands_out(loaded):
    """If the right option is always the longest, a learner can pick it without reading the evidence.
    The page shuffles the order (checkOrder), so length is what's left to keep fair."""
    for mod in loaded:
        for entry in mod.lessons:
            practice = entry["exercise"]["practice"]
            for i, a in enumerate((practice or {}).get("asks", [])):
                opts = a.get("options") or []
                if a.get("pick") or not opts:
                    continue
                right, others = len(opts[a["answer"]]), [len(o) for k, o in enumerate(opts) if k != a["answer"]]
                assert right <= 1.3 * max(others), f"{entry['id']} question {i + 1}: the right option is much the longest"


def test_picture_cards_use_icons_the_page_has(loaded):
    """Every icon a picture card names is a symbol in page.html's sprite, and every card reads as text too."""
    from drill.content.model import ICONS, _icons, picture_text

    page = page_source()
    have = set(re.findall(r'<symbol id="i-([a-z0-9-]+)"', page))
    for mod in loaded:
        for entry in mod.lessons:
            cards = entry.get("cards") or []
            missing = sorted(set(_icons(cards)) - have)
            assert not missing, f"{entry['id']}: no icon in page.html for {missing}"
            unnamed = sorted(set(_icons(cards)) - set(ICONS))
            assert not unnamed, f"{entry['id']}: give {unnamed} a meaning in ICONS (model.py) and docs/PAGE.md"
            for c in cards:
                assert c["picture"] is None or picture_text(c["picture"]), f"{entry['id']}: {c['heading']} has no words"
    page_md = (Path(__file__).resolve().parents[1] / "docs" / "PAGE.md").read_text(encoding="utf-8")
    assert all(f"| `{k}` |" in page_md for k in ICONS), "docs/PAGE.md lists every icon and its meaning"


def test_practice_lessons_explain_what_the_learner_did(loaded):
    """After practice questions, the Explain step names the way of thinking the learner used and where
    they'll use it, instead of the Python exercise's method and its "at work" line, which they never saw."""
    code_words = re.compile(r"\b(your code|the code|function|loop|list of|returns?|dict|lowercases?|Python)\b", re.I)
    for mod in loaded:
        for entry in mod.lessons:
            practice = entry["exercise"]["practice"]
            if not practice:
                continue
            lid = entry["id"]
            assert practice.get("pattern"), f"{lid}: practice(pattern=...) names how the learner worked it out"
            assert practice.get("realworld"), f"{lid}: practice(realworld=...) says where they'll use it"
            assert practice["pattern"] != entry["angle"]["pattern"], f"{lid}: the practice pattern is still the code's"
            for field in ("pattern", "realworld"):
                hit = code_words.search(practice[field])
                assert not hit, f"{lid}: practice {field} talks about code ({hit.group(0)!r})"
            for h, t in practice.get("gotchas") or []:
                assert h and t, f"{lid}: a practice gotcha needs a heading and a sentence"


def test_every_look_is_readable():
    """Text, results, the primary button and code colours meet contrast minimums in light, dark and dusk."""
    import importlib.util
    from pathlib import Path

    path = Path(__file__).parent.parent / "scripts" / "contrast.py"
    spec = importlib.util.spec_from_file_location("contrast", path)
    contrast = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(contrast)
    rows = contrast.check()
    assert len(rows) == 3 * len(contrast.PAIRS), "every pair checked in every look"
    bad = [f"{look}: {fg} on {bg} is {r:.2f}:1, needs {m}" for look, fg, bg, r, m, _ in rows if r < m]
    assert not bad, bad


def test_every_trust_mark_sits_on_real_words(loaded, data):
    """Each trust note belongs to a real lesson and its phrase is in that lesson's Learn text exactly once,
    without cutting through **bold** or `code`, so the page can put the ember right after it."""

    from drill.content.model import TRAITS
    from drill.content.trust import NOTES

    learn = {entry["id"]: entry["learn"] for mod in loaded for entry in mod.lessons}
    assert len(NOTES) >= 30 and set(n["trait"] for n in NOTES.values()) == set(TRAITS), "every trait has at least one mark"
    for lesson_id, note in NOTES.items():
        assert lesson_id in learn, f"trust note for unknown lesson {lesson_id}"
        hits = [p for p in learn[lesson_id] if note["phrase"] in p]
        assert len(hits) == 1 and hits[0].count(note["phrase"]) == 1, f"{lesson_id}: phrase must appear exactly once"
        before = hits[0].split(note["phrase"])[0] + note["phrase"]
        assert before.count("**") % 2 == 0 and before.count("`") % 2 == 0, f"{lesson_id}: phrase cuts through markup"
        assert re.fullmatch(r"(Govern|Map|Measure|Manage) \d+(\.\d+)?", note["rmf"]), f"{lesson_id}: rmf like 'Measure 2.10'"
        for field in ("view", "tip"):
            assert 20 < len(note[field]) < 160 and "*" not in note[field], f"{lesson_id}: {field} should be one short plain line"
        assert data["lessons"][lesson_id]["trust"][0] == note["trait"]
    assert data["traits"] == TRAITS


def test_trust_marks_are_wired_into_the_learn_step():
    """The page places each mark after its phrase, keeps its own colours, and an opened mark rests.
    Motion is for everyone (the owner's choice): no Motion switch, and the device's reduced-motion
    setting isn't followed, so opening the mark is what stops its embers."""
    from pathlib import Path

    root = Path(__file__).parent.parent / "src" / "drill" / "content"
    page, tokens = page_source(), (root / "tokens.css").read_text(encoding="utf-8")
    learn = page.split("function learnPane()")[1].split("\n}")[0]
    assert "withTrust(cur.id, first" in learn and "withTrust(cur.id, p" in learn
    for name in ("--mark", "--mark-glow"):
        assert tokens.count(name + ":") == 4, name
    assert ".trustmark:not(.seen) .em {" in page and "prefers-reduced-motion" not in page and "data-motion-pick" not in page
    assert 'store.set("drill-trust-seen"' in page and "aria-expanded" in page.split("function trustMarkHtml")[1].split("\n}")[0]


def test_placeholders_are_coming_soon_not_lessons(loaded, data):
    """A planned lesson has a title and a line, never an exercise, and never shares an id with a real lesson."""
    lesson_ids = {lid for m in loaded for lid in m.lesson_ids}
    for m in loaded:
        for p in m.planned:
            assert set(p) == {"id", "title", "blurb"} and p["title"] and p["blurb"], (m.id, p)
            assert p["id"] not in lesson_ids, f"{p['id']} is both a lesson and a placeholder"
    shown = {p["id"] for m in data["modules"] for p in m["planned"]}
    assert shown and not (shown & set(data["lessons"])), "placeholders reach the page, and never as lessons"


def test_the_platform_track_has_a_real_lesson_in_every_module(loaded):
    """Each track module opens with a lesson you can do, so a placeholder is never all there is."""
    by_id = {m.id: m for m in loaded}
    for _, _, _, mids in modules.TRACKS:
        for mid in mids:
            assert by_id[mid].lessons, f"{mid} has only placeholders"


def test_a_sentence_with_gaps_is_stored_plain_and_in_pieces():
    from drill.content.model import cloze

    plain, pieces = cloze("I find everything [[downstream|upstream|beside it::Which way?]] of it, then wait for [[inputs|outputs|logs::What it needs.]].")
    assert plain == "I find everything downstream of it, then wait for inputs."
    assert pieces[1] == {"answer": "downstream", "wrong": ["upstream", "beside it"], "clue": "Which way?"}
    assert cloze("No gaps here.") == ("No gaps here.", [])
    with pytest.raises(AssertionError):  # help is a clue first, so every gap needs one
        cloze("One [[gap|a|b]] and [[two|c|d::ok]].")


def test_every_explain_gap_is_answerable_and_the_plain_sentence_reads_right():
    from drill.content.build import build_data

    with_gaps = 0
    for lid, lesson in build_data()["lessons"].items():
        pattern, text, say, classic, pieces = lesson["angle"]
        if not pieces:
            continue
        with_gaps += 1
        assert "[[" not in say and "]]" not in say, lid
        assert "".join(p if isinstance(p, str) else p["answer"] for p in pieces) == say, lid
        for g in (p for p in pieces if not isinstance(p, str)):
            assert len({g["answer"], *g["wrong"]}) == 3, (lid, g)
            assert g["answer"].lower() not in g["clue"].lower(), f"{lid}: the clue gives away {g['answer']!r}"
    assert with_gaps == len(build_data()["lessons"]), "every lesson's Explain sentence has gaps"


def test_every_platform_module_tells_the_tutor_its_setting():
    """Without a setting, "give me a harder one" drifts to generic web-app examples."""

    data = build_data()
    track = next(t for t in data["tracks"] if t["id"] == "platform")
    by_id = {m["id"]: m for m in data["modules"]}
    for mid in track["modules"]:
        assert "Azure Databricks" in by_id[mid]["setting"], mid
    assert "modOf[cur.id].setting" in page_source(), "the tutor's lesson context must include the setting"


def test_the_frontend_guide_and_screen_gallery_match_the_code():
    """docs/FRONTEND.md's map names page.html's section markers, and docs/screens/README.md shows
    every shot scripts/screenshots.mjs takes: renaming one without the other fails here."""
    from pathlib import Path

    root = Path(__file__).resolve().parents[1]
    page = page_source()
    guide = (root / "docs/FRONTEND.md").read_text(encoding="utf-8")
    table = guide.split("## Map of the script", 1)[1].split("\n## ", 1)[0]
    markers = [m for cell in re.findall(r"^\| `([^`]+)`(?: / `([^`]+)`)? \|", table, re.M) for m in cell if m]
    assert len(markers) >= 20
    for marker in markers:
        assert f"// ---------- {marker}" in page, f"docs/FRONTEND.md names a section page.html doesn't have: {marker}"

    shots = re.findall(r'^\s*\["([a-z0-9-]+)",', (root / "scripts/screenshots.mjs").read_text(encoding="utf-8"), re.M)
    gallery = (root / "docs/screens/README.md").read_text(encoding="utf-8")
    assert len(shots) >= 10
    for name in shots:
        assert f"({name}.webp)" in gallery, f"docs/screens/README.md doesn't show {name}"
        assert (root / "docs/screens" / f"{name}.webp").exists(), f"run scripts/screenshots.mjs: {name}.webp is missing"


def test_fast_changing_lessons_say_when_they_were_checked():
    # Databricks products are renamed and moved often, so these lessons carry the day their
    # facts were checked and the pages they were checked against; the page shows both.
    import datetime

    from drill.content.freshness import STALE_DAYS, freshness
    # ...and every platform-track lesson, which teaches products (Spacelift, Terraform, Unity Catalog) that change
    dated = {"workspace", "access", "databricks-ai"} | {mid for _, _, _, ms in modules.TRACKS for mid in ms}
    for mod in modules.load():
        for lesson in mod.lessons:
            if mod.id in dated:
                assert lesson["checked"] and lesson["sources"], f"{lesson['id']} needs checked= and sources="
    page = page_source()
    assert f"const STALE_DAYS = {STALE_DAYS};" in page, "the page and drill content stale agree on when to warn"
    later = freshness(modules.load(), datetime.date(2030, 1, 1))
    total = sum(len(m.lesson_ids) for m in modules.load())
    assert not later["fresh"] and later["due"] and len(later["due"]) + len(later["never"]) == total, "every sourced lesson comes due as time passes"
    assert all(r["sources"] for r in later["due"]) and not any(r["sources"] for r in later["never"]), "only lessons with sources age"
    assert "old = sources.length > 0 && age > STALE_DAYS" in page, "the page warns only on sourced lessons"
    data = build_data(modules.load())
    assert data["lessons"]["masked_columns"]["checked"][1][0][1].startswith("https://")
    assert all(lesson["checked"][0] for lesson in data["lessons"].values()), "every lesson has a date on the page"


def test_the_page_script_parses(data, tmp_path):
    # A clash of names or a stray bracket stops the whole page, and no other test runs its script.
    import shutil
    import subprocess
    node = shutil.which("node")
    if not node:
        pytest.skip("node is not installed")
    html = build_page(data)
    script = max((part.split("</script>", 1)[0] for part in html.split("<script>")[1:]), key=len)  # the page's own code
    (tmp_path / "page.js").write_text(script, encoding="utf-8")
    result = subprocess.run([node, "--check", str(tmp_path / "page.js")], capture_output=True, text=True, encoding="utf-8")
    assert result.returncode == 0, result.stderr[-800:]


def test_every_walkthrough_screen_can_be_drawn_and_explained():
    """A lesson's walkthrough screens (model.screen) each need a renderer in page.html, and every
    numbered callout needs its step: screen() checks the numbers, this checks the page."""
    from drill.content.model import SCREEN_KINDS

    page = page_source()
    views = re.search(r"const SL_VIEW = \{(.*?)\n\};", page, re.S).group(1)
    for kind in SCREEN_KINDS:
        assert re.search(rf"^\s*{kind}: d =>", views, re.M), f"page.html can't draw a {kind!r} screen"
    walks = [(lid, w) for lid, lesson in build_data()["lessons"].items() for w in lesson.get("walk", [])]
    assert walks, "the Spacelift run lesson has a walkthrough"
    for lid, w in walks:
        assert w["steps"] and w["caption"], lid


def test_new_components_get_dusk_from_surface_tokens_not_their_own_rules():
    """Dusk's glass, shadows and glow come from the surface tokens in tokens.css (--card-*,
    --aside-*, --glow-*). A Dusk-only rule that sets a background, shadow or blur on a new
    component means that component looks flat in every other place a new look is added: use the
    tokens instead. The ones below predate the tokens."""
    from drill.content.build import PAGE_TEMPLATE

    known = {".btn.primary", ".btn.primary.soft", ".callout.ahead", ".drawer", ".foot", ".keyidea", ".mfn",
             ".mfn.busy", '.stepbtn[aria-current="step"] i', '[data-theme="dusk"] .stepbtn[aria-current="step"] i',
             ".top", "body"}
    page = page_source()
    css = page[page.index("<style>"):page.index("</style>")]
    new = set()
    for sel, body in re.findall(r"([^{}]+)\{([^{}]*)\}", css):
        if 'data-theme="dusk"' not in sel or not re.search(r"(^|;)\s*(background|box-shadow|backdrop-filter)\s*:", body):
            continue
        for part in sel.split(","):
            if 'data-theme="dusk"' in part:
                new.add(re.sub(r"\s+", " ", part.strip().split("]", 1)[1].strip()))
    assert not new - known, f"use the surface tokens (--card-bg, --aside-bg, --glow-current...) instead of Dusk-only rules for: {sorted(new - known)}"
    tokens = (PAGE_TEMPLATE.parent / "tokens.css").read_text(encoding="utf-8")
    for name in ("--card-bg", "--card-shadow", "--aside-bg", "--aside-blur", "--glow-current", "--glow-look"):
        assert tokens.count(name + ":") >= 2, f"{name} needs a default and a Dusk value in tokens.css"


def test_practice_sets_can_be_drawn_and_answered():
    """Platform lessons can practise on real evidence (model.practice): the page needs a drawing
    for every kind of evidence, and every question a valid answer and a clue."""
    from drill.content.model import EVIDENCE_KINDS

    page = page_source()
    for kind in EVIDENCE_KINDS:
        assert f'e.kind === "{kind}"' in page, f"page.html can't draw {kind!r} evidence"
    sets = [(p["id"], p["practice"]) for p in build_data()["bank"] if p.get("practice")]
    assert len(sets) >= 6
    for pid, pr in sets:
        for a in pr["asks"]:
            if a.get("kind") == "fix":
                continue
            n = len(a["evidence"]["changes"]) if a["pick"] else len(a["options"])
            assert 0 <= a["answer"] < n and a["clue"] and a["why"], pid


def test_each_practice_question_shows_what_it_asks_about():
    """One screen per question, and no scrolling back: a question about the last screen's card
    or plan shows it again. model.practice refuses one with no evidence unless it's marked alone."""
    from drill.content.model import ask, evidence, practice

    card = evidence("code", text='"success": "faster answers",')
    leaning = ask("Is it still a gap?", ["No", "Yes"], answer=1, clue="Could a pilot count it?", why="It has no number.")
    with pytest.raises(AssertionError, match="show its evidence"):
        practice(intro="x", asks=[ask("Which box?", ["a", "b"], answer=0, clue="c", why="w", evidence=card), leaning])
    practice(intro="x", asks=[leaning | {"evidence": card}, leaning | {"alone": True}])
    for pid, pr in [(p["id"], p["practice"]) for p in build_data()["bank"] if p.get("practice")]:
        for a in pr["asks"]:
            assert a.get("kind") == "fix" or a["evidence"] or a.get("alone"), f"{pid}: {a['question'][:50]}"


def test_every_fix_the_yaml_question_starts_broken_and_can_be_fixed():
    """The starting YAML must fail the check (else there's nothing to fix) and the model answer
    must pass it, goals included. content/yaml_rules.py runs the same checks as the page."""
    from drill.content.yaml_rules import problems

    fixes = [(p["id"], a) for p in build_data()["bank"] if p.get("practice") for a in p["practice"]["asks"] if a.get("kind") == "fix"]
    assert len(fixes) >= 3
    for pid, a in fixes:
        assert problems(a["start"], a["rules"], a["goal"]), f"{pid}: the starting YAML already passes"
        assert problems(a["answer"], a["rules"], a["goal"]) == [], f"{pid}: the model answer fails: {problems(a['answer'], a['rules'], a['goal'])}"


def test_every_page_part_is_included_exactly_once():
    # page.html keeps some sections in src/drill/content/page/ and pulls each in with a line of its
    # own, /*INCLUDE page/<file>*/, at the spot it belongs. A part nobody includes would silently
    # vanish from the page; a part included twice would run twice.

    from drill.content.build import PAGE_PARTS, PAGE_TEMPLATE
    template = PAGE_TEMPLATE.read_text(encoding="utf-8")
    included = re.findall(r"^/\*INCLUDE (page/[A-Za-z0-9_.-]+)\*/$", template, re.M)
    on_disk = sorted(f"page/{p.name}" for p in PAGE_PARTS.iterdir() if p.is_file())
    assert sorted(included) == on_disk, f"included {sorted(included)}, but page/ holds {on_disk}"
    assert len(included) == len(set(included)), "a part is included twice"
    assert "/*INCLUDE" not in page_source(), "every include is filled in"


def test_practice_mode_hides_the_code_parts():
    """With practice questions on, the Python task, editor and results step aside (one thing per screen)."""
    from drill.content import build

    page = build.page_source()
    assert '$("paneBuild").classList.toggle("flowing", on)' in page
    assert "#paneBuild.flowing .codeonly { display: none !important; }" in page


def test_the_explain_pane_only_uses_names_it_defines():
    """Every `${name ? ...}` choice in anglePane uses a name declared there (a leftover name from a
    removed feature crashed every lesson's Explain step once, and the page still parsed)."""
    page = page_source()
    body = page[page.index("function anglePane() {"):]
    body = body[:body.index("\n}\n")]
    names = set()
    for stmt in re.findall(r"\b(?:const|let)\s+([^;]*);", body):
        names |= set(re.findall(r"(?:^|,)\s*(\w+)\s*=(?!=)", stmt))
        for group in re.findall(r"^\[([^\]]*)\]", stmt):
            names |= set(re.findall(r"\w+", group))
    for used in set(re.findall(r"\$\{(\w+) \?", body)):
        assert used in names, f"anglePane uses {used!r} without declaring it"


def test_the_notebooks_and_the_glossary_keep_to_plain_words_for_speed():
    """The milestone notebooks' prose and docs/CONCEPTS.md follow the course's first rule too: how
    work grows is said in plain words (one walk through the data, checking every pair), never as
    Big-O notation."""
    from pathlib import Path

    root = Path(__file__).resolve().parents[1]
    texts = {"docs/CONCEPTS.md": (root / "docs" / "CONCEPTS.md").read_text(encoding="utf-8")}
    for path in sorted((root / "notebooks").glob("*.ipynb")):
        cells = json.loads(path.read_text(encoding="utf-8"))["cells"]
        texts[f"notebooks/{path.name}"] = "\n".join("".join(c["source"]) for c in cells if c["cell_type"] == "markdown")
    leftovers = sorted(name for name, text in texts.items() if "O(n" in text)
    assert not leftovers, f"Big-O notation in what the learner reads: {leftovers}"
