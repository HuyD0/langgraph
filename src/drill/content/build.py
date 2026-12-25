"""Assemble the Daily Drill page from its parts.

    uv run drill build-page              # writes dist/daily-drill.html and dist/data.json
    uv run python -m drill.content.build # the same

The parts, and where each one lives:

- the learning path: one file per module in :mod:`drill.content.modules`
- the glossary, habits and gotchas: :mod:`drill.content.extras`
- the trust marks (responsible AI, privacy and NIST notes): :mod:`drill.content.trust`
- the sticker callbacks and Look again questions: :mod:`drill.content.callbacks`
- the Learn step's diagrams: :mod:`drill.content.diagrams`
- the page itself: ``page.html`` next to this file, with ``/*DATA*/{}`` where the content goes
- the films ("The Watch", an overview and one per phase): ``story/``, built by :func:`story_sources`

:func:`build_data` returns the content as one dict, which is what the page embeds and what
the local server and its MCP tools read, so they can never disagree about what a lesson is.
"""

from __future__ import annotations

import base64
import copy
import hashlib
import json
import re
import sys
from collections.abc import Iterable
from pathlib import Path
from typing import Any

from drill.content import callbacks, diagrams, extras, modules, real, review, trust
from drill.content.checks import more_checks
from drill.content.model import TRAITS, Module

HERE = Path(__file__).resolve().parent
PAGE_TEMPLATE = HERE / "page.html"
PAGE_PARTS = HERE / "page"  # parts of page.html kept in their own files, pulled in by /*INCLUDE page/<file>*/
TOKENS = HERE / "tokens.css"  # the design tokens, inlined into the page at /*TOKENS*/
BLUEPRINT = HERE / "blueprint.html"  # the Unity Gateway blueprint, a page of its own, shipped next to the main page

_INCLUDE = re.compile(r"^/\*INCLUDE (page/[A-Za-z0-9_.-]+)\*/$", re.M)


SIGN_IN_MARK = "<!--SIGN_IN_SCRIPT-->"  # a line of its own in page.html, blueprint.html and deck/src/page.html, just before the page's script


def with_sign_in(template: str, script: str = "") -> str:
    """``template`` with its sign-in marker replaced: by nothing, or by ``script`` in a ``<script>`` block of its own.

    The script is a content pack's sign-in helper (``sign_in_script`` in pack.yaml, read and checked by
    :func:`drill.content.packs.sign_in_script`). Only the server passes one, for the packs it was started
    with; ``drill build-page`` never does, so no page that is built to be published can carry one. It gets
    a block of its own, before the page's script: the helper is there when the page starts, and a mistake
    in it cannot stop the page's own script from running.
    """
    assert template.count(SIGN_IN_MARK) == 1, "the page needs its <!--SIGN_IN_SCRIPT--> marker exactly once"
    lowered = script.lower()
    assert "</script" not in lowered and "<!--" not in lowered, "a sign-in script may not hold </script or <!--"
    return template.replace(SIGN_IN_MARK + "\n", "<script>\n" + script.strip() + "\n</script>\n" if script.strip() else "", 1)


def deck_with_sign_in(deck: str, script: str = "") -> str:
    """The platform deck with a pack's sign-in helper in it, where one is needed and the deck has a place for it.

    A deck built before the marker was there (a work copy's own ``deck/deck.html``) is sent as it is: it
    still opens, and only its answers and thumbs are not saved."""
    return with_sign_in(deck, script) if SIGN_IN_MARK + "\n" in deck else deck


def blueprint_source(sign_in_script: str = "") -> str:
    """The Unity Gateway blueprint page, as one text (it has no parts and no content to embed)."""
    return with_sign_in(BLUEPRINT.read_text(encoding="utf-8"), sign_in_script)


# -- the films ("The Watch"): an overview cutscene and one short film per phase -------------------

STORY = HERE / "story"  # the films' template, engine, landmark actions and words (beats.js)
_STORY_PARTS = ("engine.js", "acts.js", "beats.js")


# claude.ai wraps only an artifact's main page; a file published beside it is served exactly as given.
_STANDALONE_HEAD = ('<!doctype html><html lang="en"><head><meta charset="utf-8">'
                    '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">')


def standalone(page: str) -> str:
    """A page of its own as a whole document, for a file published beside the page.

    The page's leading ``<title>``, ``<link>`` and ``<meta>`` lines go into ``<head>``, after a
    doctype, charset and viewport line, the way drill-server's ``whole_page`` sends it.
    """
    head, rest = [], page
    while rest.startswith(("<title>", "<link ", "<meta ")):
        line, _, rest = rest.partition("\n")
        head.append(line)
    return _STANDALONE_HEAD + "".join(head) + "</head><body>" + rest + "</body></html>"


def deck_page(packs: Iterable[Path] = ()) -> str | None:
    """The platform deck as a whole document, the page drill-server sends at ``/deck.html``; ``None``
    when there is no usable deck.

    ``packs`` are the content pack folders this build was given (``--pack``). With none, the deck is
    the committed ``deck.html`` and nothing else: like :func:`build_data`, nothing here reads the
    environment, so ``DRILL_CONTENT_PACKS`` can't put a pack's own deck into the public output. With
    some, a pack's ``deck/deck.html`` wins, as it does on the server.

    Both halves are the server's own: which file wins is :func:`drill.content.deck_file.read_deck`, and the
    wrapper (doctype, viewport, the course's styles, art and return link) is
    :func:`drill.server.wrapper.whole_page`. So the file to publish can't drift from the served one.
    """
    from drill.content import deck_file
    from drill.server.wrapper import whole_page  # imports nothing of ours, so no import loop

    deck = deck_file.read_deck(list(packs))
    return None if deck is None else whole_page(deck)


def film_key(phase_name: str) -> str:
    """A phase's film name: the first word of its name, lower case ("Build and trace" -> "build").

    The file is ``the-watch-<key>.html``. The course does not link to it, but it keeps its address for anyone who has one.
    """
    return phase_name.split()[0].lower()


def film_files() -> dict[str, str]:
    """Every film's file name and what it plays: the overview, then one film per phase, in path order."""
    return {"the-watch.html": "overview", **{f"the-watch-{film_key(n)}.html": film_key(n) for n, _, _ in modules.LIFECYCLE}}


def _story_course() -> dict:
    """What the films say about the course, read from the course itself: phases, their lines and modules."""
    mods = {m.id: m for m in modules.load()}

    def first(mid: str) -> dict:
        lesson = mods[mid].lessons[0]
        return {"lesson": lesson["id"] if isinstance(lesson, dict) else lesson.id, "title": mods[mid].title}

    phases = [{"key": film_key(n), "name": n, "line": t, "modules": [{"id": m, "title": mods[m].title} for m in ms], "first": first(ms[0])}
              for n, t, ms in modules.LIFECYCLE]
    return {"phases": phases, "first": phases[0]["first"]}


def story_sources() -> dict[str, str]:
    """Every film as one page each, keyed by file name (see :func:`film_files`).

    One template plays them all: tokens.css, the banners' own horizon.css and horizon.js and the
    page's sticker shapes (``phShape``) are stitched in unchanged, so the films draw Home's banners
    and never carry a colour of their own. Links between the films and the Start button are
    relative (``./#<lesson>``), so the same files work beside the page on claude.ai and on the server.
    """
    source = page_source()
    shape = re.search(r"^function phShape\(k, r\) \{\n.*?^\}\n", source, re.S | re.M)
    assert shape and "const TRACK_SHAPE = 6;" in source, "the films need phShape and TRACK_SHAPE from page.html"
    page = (STORY / "template.html").read_text(encoding="utf-8")
    parts = {
        "/*TOKENS*/": TOKENS.read_text(encoding="utf-8"),
        "/*HORIZON_CSS*/": (PAGE_PARTS / "horizon.css").read_text(encoding="utf-8"),
        "/*HORIZON_JS*/": (PAGE_PARTS / "horizon.js").read_text(encoding="utf-8"),
        "/*PH_SHAPE*/": "const TRACK_SHAPE = 6;\n" + shape.group(0),
        "/*COURSE*/null": json.dumps(_story_course(), ensure_ascii=False),
        **{f"/*{name.split('.')[0].upper()}*/": (STORY / name).read_text(encoding="utf-8") for name in _STORY_PARTS},
    }
    for marker, text in parts.items():
        assert page.count(marker) == 1, f"story/template.html needs {marker} exactly once"
        page = page.replace(marker, text)
    names = {film_key(n): n for n, _, _ in modules.LIFECYCLE}
    out = {}
    for file, film in film_files().items():
        title = "The Watch" if film == "overview" else f"The Watch: {names[film]}"
        assert page.count('/*FILM*/"overview"') == 1, 'story/template.html needs /*FILM*/"overview" exactly once'
        out[file] = page.replace('/*FILM*/"overview"', json.dumps(film)).replace("<title>The Watch</title>", f"<title>{title}</title>", 1)
    return out


def page_source() -> str:
    """page.html with its parts filled in: the whole page as one text, before tokens and content.

    Parts of the page live in ``page/`` (one file per section, like ``page/study-list.js``) and
    sit in page.html as a line of their own, ``/*INCLUDE page/study-list.js*/``, at the exact spot
    they belong: CSS order matters. The same comment form works inside <style> and <script>.
    A WebP part becomes a CSS image URL and an M4A part a JavaScript string with a data URL, so the art
    and the music travel with the single page too.
    Everything that reads the page (the build, the tests) reads it through here.
    """
    template = PAGE_TEMPLATE.read_text(encoding="utf-8")

    def part(m: re.Match) -> str:
        path = HERE / m.group(1)
        assert path.is_file(), f"page.html includes {m.group(1)}, which doesn't exist"
        if path.suffix == ".webp":
            return f'url("data:image/webp;base64,{base64.b64encode(path.read_bytes()).decode("ascii")}")'
        if path.suffix == ".m4a":
            return f'"data:audio/mp4;base64,{base64.b64encode(path.read_bytes()).decode("ascii")}"'
        text = path.read_text(encoding="utf-8")
        assert not _INCLUDE.search(text), f"{m.group(1)} includes another part; keep parts one level deep"
        return text[:-1] if text.endswith("\n") else text

    return _INCLUDE.sub(part, template)


def page_fingerprint() -> str:
    """The SHA-256 of page_source(), as 64 hex characters: the check for moving a section into ``page/``.

    Take it before the move and after: the two must be the same, because a move changes where the
    lines live and nothing else. It reads page.html and its parts only, not tokens.css and not the
    lessons, so it stays the same when content changes and is the same on every system.
    `uv run drill build-page --fingerprint` prints it (docs/FRONTEND.md, "How to move a section").
    """
    return hashlib.sha256(page_source().encode("utf-8")).hexdigest()

_EXERCISE_FIELDS = ("title", "topic", "difficulty", "fn", "prompt", "pattern", "target",
                    "realworld", "starter", "solution", "cases", "unordered", "machine", "practice")
_LEARN_FIELDS = ("concepts", "byhand", "why", "gotchas", "guided")
_SCAFFOLD_HEADER = "# Replace every ___ with real code, then run the tests."


def _without_none(d: dict) -> dict:
    return {k: v for k, v in d.items() if v is not None}


def _page_lesson(entry: dict, note: dict | None = None) -> dict:
    """The shape page.html reads: tuples as lists, in a fixed order."""
    ex, q, a = entry["example"], entry["check"], entry["angle"]
    out = {
        "title": entry["title"],
        "learn": list(entry["learn"]),
        "example": [ex["caption"], ex["code"]],
        "check": [q["question"], list(q["options"]), q["answer"], q["why"]] + ([q["clue"]] if q.get("clue") else []),
        # Keep the retired link slot so older readers still find the cloze at index 4.
        "angle": [a["pattern"], a["text"], a["say"], None, a.get("cloze") or []],
    }
    more = more_checks().get(entry["id"])
    if more:  # the Check step's questions 2 and 3, each with a clue (content/checks/)
        out["more"] = [[m["question"], list(m["options"]), m["answer"], m["why"], m["clue"]] for m in more]
    if entry["stack"]:
        out["stack"] = [entry["stack"]["title"], entry["stack"]["code"]]
    if entry.get("walkthrough"):
        out["walk"] = entry["walkthrough"]  # tool views redrawn with numbered callouts (model.screen)
    if entry.get("cards"):
        out["cards"] = entry["cards"]  # Learn as picture cards (model.card), drawn by page/cards.js
    if entry.get("story"):
        out["story"] = entry["story"]  # Learn as a story in painted scenes (model.beat), drawn by page/scene-story.js
    if note:
        out["trust"] = [note["trait"], note["phrase"], note["view"], note["tip"], note["rmf"], note["tevv"]]
    if entry["id"] in diagrams.DIAGRAMS:  # one picture in Learn, drawn by page/diagrams.js
        # picture cards carry their own pictures, one per card, and the page draws only those
        assert not entry.get("cards"), f"{entry['id']}: a lesson with picture cards takes no diagram; draw it as a card"
        out["diagram"] = diagrams.DIAGRAMS[entry["id"]]
    links = callbacks.CALLBACKS.get(entry["id"])
    if links:  # [to, phrase, idea, here] per sticker callback, and the one Look again question if any
        out["callbacks"] = [[c["to"], c["phrase"], c["idea"], c["here"]] for c in links]
        again = next(([c["to"], c["again"]] for c in links if c["again"]), None)
        if again:
            to, q = again
            out["again"] = [to, q["question"], list(q["options"]), q["answer"], q["why"], q["clue"]]
    # [day, sources]: a lesson checked against sources, or the content date with none.
    from drill.content.freshness import CONTENT_DATE
    out["checked"] = [entry.get("checked") or CONTENT_DATE, [list(s) for s in entry.get("sources") or []]]
    return out


def _track_setting(loaded: list[Module], track_modules: list[str]) -> str:
    """The world a track's modules are set in, so a pack joining the track tells the tutor the same."""
    return next((m.setting for m in loaded if m.id in track_modules and m.setting), "")


def build_data(loaded: list[Module] | None = None, packs: list | None = None, assets: str = "url") -> dict:
    """Everything the page, the server and the MCP tools show, as plain data.

    ``packs`` (from :func:`drill.content.packs.load_packs`) add their journeys as modules in the
    phase each pack names. Nothing here reads the environment: only callers that mean to show a
    pack pass one, so the public build never contains one. ``assets`` is ``"url"`` (the server
    serves pack files at ``pack-assets/<pack>/<path>``) or ``"inline"`` (a static page carries them).
    """
    loaded = loaded if loaded is not None else modules.load()
    packs = packs or []
    lifecycle = [[n, t, list(ms)] for n, t, ms in modules.LIFECYCLE]
    tracks = [[i, n, t, list(ms)] for i, n, t, ms in modules.TRACKS]
    loaded = list(loaded)
    for pack in packs:
        # A pack's journeys go after the last module of the phase or track it joins.
        joins = next((p[2] for p in lifecycle if p[0] == pack.phase), None)
        if joins is None:
            track = next(tr for tr in tracks if tr[0] == pack.phase)
            joins = track[3]
            for m in pack.modules:
                m.setting = m.setting or _track_setting(loaded, joins)
        after = max((i for i, m in enumerate(loaded) if m.id in joins), default=len(loaded) - 1)
        loaded[after + 1:after + 1] = pack.modules
        joins += [m.id for m in pack.modules]
    bank: dict[str, dict] = {}
    learn: dict[str, dict] = {}

    lessons: dict[str, dict] = {}
    for mod in loaded:
        for entry in mod.lessons:
            if entry.get("pack"):  # a pack lesson: a practice exercise instead of Python
                extra = entry["pack"]
                bank[entry["id"]] = {"id": entry["id"], "title": entry["title"], "topic": mod.title,
                                     "difficulty": extra["difficulty"], "fn": "", "prompt": extra["practice"]["prompt"],
                                     "pattern": entry["angle"]["pattern"], "target": extra["objective"],
                                     "cases": [], "practice": True}
                learn[entry["id"]] = {}
                lessons[entry["id"]] = {**_page_lesson(entry), "pack": _pack_assets(extra, assets)}
                continue
            ex = entry["exercise"]
            bank[entry["id"]] = _without_none({"id": entry["id"], **{k: ex[k] for k in _EXERCISE_FIELDS}})
            learn[entry["id"]] = _without_none({k: ex[k] for k in _LEARN_FIELDS})
            lessons[entry["id"]] = _page_lesson(entry, trust.NOTES.get(entry["id"]))

    data = json.loads(json.dumps({
        "modules": [{"id": m.id, "title": m.title, "blurb": m.blurb, "lessons": m.lesson_ids, "planned": m.planned, "setting": m.setting} for m in loaded],
        "lifecycle": [{"name": n, "text": t, "modules": ms} for n, t, ms in lifecycle],
        "aliases": modules.ALIASES,  # old core lesson ids -> current, so saved progress carries over
        "tracks": [{"id": i, "name": n, "text": t, "modules": ms} for i, n, t, ms in tracks],
        "lessons": lessons,
        "bank": list(bank.values()),
        "learn": learn,
        "traits": TRAITS,
        "glossary": extras.GLOSSARY,
        "rules": extras.RULES,
        "aiGotchas": extras.AI_GOTCHAS,
        "iacGotchas": extras.IAC_GOTCHAS,
        "review": review.data(),
        "real": real.data(),
        "skill": skill_files(),
    }, ensure_ascii=False))
    from drill import tutor_prepared

    # The tutor's answers to its standard questions, written ahead and checked, so Ask works with no model.
    data["prepared"] = tutor_prepared.served(data, packs=packs)  # a pack's own answers come from inside the pack
    return data


def _pack_assets(extra: dict, mode: str) -> dict:
    """Point a pack lesson's screenshots and diagram at where the page can load them."""
    if mode != "url":
        return extra
    from drill.content.packs import asset_slots

    extra = json.loads(json.dumps(extra))
    for holder, key in asset_slots(extra):
        holder[key] = f"pack-assets/{extra['pack']}/{holder[key]}"
    return extra


SKILL_DIR = Path(__file__).resolve().parents[3] / ".claude" / "skills" / "vet-ai-use-case"


def skill_files() -> dict:
    """The repo's vet-ai-use-case skill, file by file, for the lesson "Turn your vetting into a skill"."""
    if not SKILL_DIR.is_dir():  # installed without the repo around it: the lesson shows no files
        return {"name": "vet-ai-use-case", "path": ".claude/skills/vet-ai-use-case", "files": {}}
    files = {p.relative_to(SKILL_DIR).as_posix(): p.read_text(encoding="utf-8") for p in sorted(SKILL_DIR.rglob("*")) if p.is_file() and "__pycache__" not in p.parts}
    return {"name": "vet-ai-use-case", "path": ".claude/skills/vet-ai-use-case", "files": files}


def _inert_json(value: object) -> str:
    """JSON that is safe inside a <script> block, as data or as code.

    A browser ends the block at ``</script`` and changes how it reads the rest at ``<!--``, wherever they
    appear, so every "<" is written as the escape ``\\u003c``, which JSON.parse and JavaScript both read
    back as "<". The text may not hold the page's own content marker either.
    """
    text = json.dumps(value, ensure_ascii=False).replace("<", "\\u003c")
    assert "/*DATA*/{}" not in text, "prepared answers may not contain the page's /*DATA*/{} marker"
    return text


def render_page(data: dict, sign_in_script: str = "") -> str:
    """page.html with the design tokens and the content embedded: still one HTML file.

    ``sign_in_script`` is for the server alone (see :func:`with_sign_in`); a built page never has one.
    """
    template = with_sign_in(page_source(), sign_in_script)
    assert "/*DATA*/{}" in template, "page.html has lost its /*DATA*/{} marker"
    assert "/*TOKENS*/" in template, "page.html has lost its /*TOKENS*/ marker"
    assert template.count("/*PREPARED*/{}") == 1, "page.html needs its /*PREPARED*/{} marker exactly once"
    tokens = TOKENS.read_text(encoding="utf-8")
    # The tutor's prepared answers are two fifths of the content and are read only when a lesson shows Ask.
    # They stay in the one page, but in a block of their own that the browser keeps as plain text
    # (<script type="application/json">) until page/ask.js first reads it, so opening the page never waits on them.
    prepared, data = data.get("prepared") or {}, {k: v for k, v in data.items() if k != "prepared"}
    return (template
            .replace("/*TOKENS*/", tokens, 1)
            .replace("/*PREPARED*/{}", _inert_json(prepared), 1)
            # "<" is escaped so no lesson text can end the <script> block: </script> and <!-- are the two sequences a browser acts on.
            .replace("/*DATA*/{}", json.dumps(data, ensure_ascii=False).replace("<", "\\u003c")))


def build_page(data: dict | None = None) -> str:
    return render_page(data or build_data())


# -- checks ---------------------------------------------------------------------

_BIG_O = re.compile(r"\bO\((n|1|log|k|V|rows|capacity|total)")


def big_o_leftovers(data: dict) -> list[tuple[str, str]]:
    """Big-O notation in anything the learner reads. Code fields and the glossary are allowed."""
    found: list[tuple[str, str]] = []

    def walk(x: Any, path: str) -> None:
        if isinstance(x, str):
            if _BIG_O.search(x) and not any(s in path for s in ("solution", "starter", "guided")):
                if not path.startswith(".glossary"):
                    found.append((path, x[:90]))
        elif isinstance(x, list):
            for i, v in enumerate(x):
                walk(v, f"{path}[{i}]")
        elif isinstance(x, dict):
            for k, v in x.items():
                walk(v, f"{path}.{k}")

    walk(data, "")
    return found


def _run(code: str, fn: str, cases: list[dict], label: tuple) -> None:
    namespace: dict = {}
    exec(code, namespace)  # noqa: S102  # nosec B102 - our own reference solutions
    function = namespace[fn]
    for c in cases:
        got = function(*copy.deepcopy(c["args"]))
        assert got == c["expected"], (*label, c["args"], c["expected"], got)


def check_exercises(loaded: list[Module] | None = None) -> int:
    """Run every lesson's solution, and its scaffold with the blanks filled in, against its cases.

    Returns how many exercises were checked. Raises on the first one that fails.
    """
    loaded = loaded if loaded is not None else modules.load()
    checked = 0
    for mod in loaded:
        for entry in mod.lessons:
            ex = entry["exercise"]
            if ex is None:  # a pack lesson: practice, not Python
                continue
            _run(ex["solution"], ex["fn"], ex["cases"], (mod.id, entry["id"], "solution"))
            if ex["fills"] is not None:
                code = ex["guided"].replace(_SCAFFOLD_HEADER, "#")
                for fill in ex["fills"]:
                    assert "___" in code, (entry["id"], "more fills than blanks")
                    code = code.replace("___", fill, 1)
                assert "___" not in code, (entry["id"], "a blank was left unfilled")
                _run(code, ex["fn"], ex["cases"], (mod.id, entry["id"], "guided"))
            checked += 1
    return checked


# -- writing the files ----------------------------------------------------------

def write(out_dir: Path, data: dict | None = None, packs: Iterable[Path] = ()) -> tuple[Path, Path]:
    """Write ``daily-drill.html`` (to publish) and ``data.json`` (the same content as data).

    ``packs`` are the ``--pack`` folders, so a pack build writes that pack's own deck (:func:`deck_page`)."""
    data = data or build_data()
    out_dir.mkdir(parents=True, exist_ok=True)
    page, as_json = out_dir / "daily-drill.html", out_dir / "data.json"
    page.write_text(render_page(data), encoding="utf-8")
    as_json.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    # The blueprint and the films are pages of their own: the server serves them beside the page, and
    # these files, whole documents, are what to publish beside the page as artifact files of the same names.
    (out_dir / "blueprint.html").write_text(standalone(blueprint_source()), encoding="utf-8")
    for name, text in story_sources().items():
        (out_dir / name).write_text(standalone(text), encoding="utf-8")
    # The platform deck too, when there is one: published beside the page as deck.html, the page finds
    # it there and offers it (fileBeside in page/backends.js). With no deck, one left by an earlier
    # build is taken away, so it can't be published by mistake.
    deck = deck_page(packs)
    if deck is not None:
        (out_dir / "deck.html").write_text(deck, encoding="utf-8")
    else:
        (out_dir / "deck.html").unlink(missing_ok=True)
    return page, as_json


def main(argv: list[str] | None = None) -> int:
    import argparse

    from drill.config import PROJECT_ROOT

    parser = argparse.ArgumentParser(description="Build the Daily Drill page.")
    parser.add_argument("--out", type=Path, default=None, help="where to write (default: dist/, or dist/private/ with --pack)")
    parser.add_argument("--pack", type=Path, action="append", default=[],
                        help="include a content pack (repeatable). The page then holds the pack: never publish it publicly.")
    args = parser.parse_args(argv)

    from drill.content import packs as content_packs

    loaded = modules.load()
    checked = check_exercises(loaded)
    taken = {lesson["id"] for m in loaded for lesson in m.lessons}
    try:
        packs = content_packs.load_packs(args.pack, taken=taken) if args.pack else []
    except content_packs.PackError as exc:
        print("The content pack has problems:\n" + str(exc), file=sys.stderr)
        return 1
    data = build_data(loaded, packs, assets="inline")
    if packs:
        content_packs.inline_assets(data, packs)
    out = args.out or PROJECT_ROOT / "dist" / ("private" if packs else "")
    leftovers = big_o_leftovers(data)
    for path, text in leftovers:
        print("BIG-O:", path, text, file=sys.stderr)
    page, _ = write(out, data, args.pack)
    print(f"checked {checked} exercises; {len(data['lessons'])} lessons, {len(data['bank'])} problems -> {page}")
    if packs:
        print(f"Includes {', '.join(p.id for p in packs)}: this page holds private content. Don't publish it to a public place.")
    if leftovers:
        print("Big-O notation found in learner-facing text; see the BIG-O lines above.", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
