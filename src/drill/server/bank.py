"""The lessons and exercises the Daily Drill page shows, for the server and the MCP tools.

The content is :func:`drill.content.build_data`, the same dict the page embeds, so the page
and the tools can never disagree about what a lesson is.
"""

from __future__ import annotations

import copy
import html
import logging
import re
from collections.abc import Iterable
from pathlib import Path

from drill.content import build_data, render_page
from drill.content.build import blueprint_source, story_sources

log = logging.getLogger("drill.server")

# The platform deck, built by deck/build.mjs (deck/README.md) and committed. A work copy's overlay
# may hold its own, with its own words, at <pack folder>/deck/deck.html (docs/PORTING.md).
DECK_FILE = Path(__file__).resolve().parents[1] / "content" / "deck.html"


def read_deck(folders: Iterable[Path] | None = None) -> str | None:
    """The first usable deck file, overlay first (see :attr:`Bank.deck`), or ``None``.

    ``folders`` are the content pack folders to look in first. Left out, they are the server's own
    (``DRILL_CONTENT_PACKS``). The page's build (:func:`drill.content.build.deck_page`) names its own
    instead, the ``--pack`` folders and nothing from the environment, so a public build writes the
    committed deck only; the rule for which file wins stays this one."""
    from drill.content.packs import pack_dirs

    try:
        paths = [Path(d) / "deck" / "deck.html" for d in (pack_dirs() if folders is None else folders)]
    except OSError as e:  # a pack folder that can't be looked at: the public deck still can
        log.warning("the content pack folders can't be looked at for a deck (%s)", e)
        paths = []
    for path in paths + [DECK_FILE]:
        try:
            if not path.is_file():
                continue
            text = path.read_text(encoding="utf-8")
        except (OSError, UnicodeDecodeError) as e:  # is_file() raises too when a parent can't be searched
            log.warning("the platform deck at %s can't be read (%s); skipping it", path, e)
            continue
        if not text.strip():
            log.warning("the platform deck at %s is empty; skipping it", path)
            continue
        return text
    log.info("no usable platform deck (looked for %s); serving none", DECK_FILE)
    return None


# More decks beside the platform deck (deck/README.md, "More decks"): each is built by
# `node deck/build.mjs --deck <name>` into DECKS_DIR/<name>.html and committed. A work copy's overlay may hold
# its own, with its own words, at <pack folder>/decks/<name>/deck.html (docs/PORTING.md). A name is lowercase
# letters, digits and dashes, so it is safe in a URL and never a path.
DECKS_DIR = Path(__file__).resolve().parents[1] / "content" / "decks"
DECK_NAME = re.compile(r"[a-z0-9][a-z0-9-]{0,39}")


def _usable_page(path: Path) -> str | None:
    """The text of a deck page, or ``None`` (with one log line when it can't be read or is empty)."""
    try:
        if not path.is_file():
            return None
        text = path.read_text(encoding="utf-8")
    except (OSError, UnicodeDecodeError) as e:  # is_file() raises too when a parent can't be searched
        log.warning("the deck at %s can't be read (%s); skipping it", path, e)
        return None
    if not text.strip():
        log.warning("the deck at %s is empty; skipping it", path)
        return None
    return text


def _read_decks() -> dict[str, str]:
    """Every other deck by name, each from its first usable file, overlay first (see :attr:`Bank.decks`)."""
    from drill.content.packs import pack_dirs

    places: dict[str, list[Path]] = {}
    try:
        for pack in pack_dirs():
            folder = pack / "decks"
            if folder.is_dir():
                for sub in sorted(folder.iterdir()):
                    if DECK_NAME.fullmatch(sub.name):
                        places.setdefault(sub.name, []).append(sub / "deck.html")
    except OSError as e:  # a pack folder that can't be looked at: the public decks still can
        log.warning("the content pack folders can't be looked at for decks (%s)", e)
    try:
        if DECKS_DIR.is_dir():
            for page in sorted(DECKS_DIR.glob("*.html")):
                if DECK_NAME.fullmatch(page.stem):
                    places.setdefault(page.stem, []).append(page)
    except OSError as e:
        log.warning("the deck folder %s can't be looked at (%s)", DECKS_DIR, e)
    decks: dict[str, str] = {}
    for name in sorted(places):
        text = next((t for t in map(_usable_page, places[name]) if t is not None), None)
        if text is not None:
            decks[name] = text
    return decks


def deck_title(text: str, fallback: str) -> str:
    """A deck page's own title (its ``<title>``), for a link to it; ``fallback`` when it has none."""
    found = re.search(r"<title>(.*?)</title>", text[:8000], re.S | re.I)
    title = html.unescape(found.group(1)).strip() if found else ""
    return title or fallback


def _options(ask: dict) -> list[str]:
    """What a practice question offers: its options, the plan's rows to tap, or nothing for Fix the YAML."""
    if ask.get("pick"):
        return [c["address"] for c in ask["evidence"]["changes"]]
    return ask.get("options", [])


class Bank:
    """Modules in path order, lessons by id, exercises by id."""

    def __init__(self, data: dict, packs: list | None = None):
        self.data = data
        self.packs = packs or []  # content packs shown on this server (DRILL_CONTENT_PACKS)
        self.modules: list[dict] = data["modules"]
        self.lessons: dict[str, dict] = data["lessons"]
        self.problems: dict[str, dict] = {p["id"]: p for p in data["bank"]}
        self.learn: dict[str, dict] = data.get("learn", {})
        self._page: str | None = None
        self._blueprint: str | None = None
        self._films: dict[str, str] | None = None
        self._deck: str | None = None
        self._deck_read = False
        self._decks: dict[str, str] | None = None

    @classmethod
    def load(cls) -> "Bank":
        """The curriculum, plus any content packs ``DRILL_CONTENT_PACKS`` names (none by default)."""
        from drill.content import modules
        from drill.content.packs import load_packs

        loaded = modules.load()
        packs = load_packs(taken={lesson["id"] for m in loaded for lesson in m.lessons})
        return cls(build_data(loaded, packs), packs)

    def pack_asset(self, pack_id: str, path: str) -> str | None:
        """The file on disk for one of a loaded pack's assets, or ``None``: only files its lessons name."""
        if ".." in path.split("/"):
            return None  # never a step up, whatever the lesson files say
        pack = next((p for p in self.packs if p.id == pack_id), None)
        return pack.assets.get(path) if pack else None

    @property
    def page(self) -> str:
        """The page with this content embedded, rendered once."""
        if self._page is None:
            self._page = render_page(self.data)
        return self._page

    @property
    def blueprint(self) -> str:
        """The Unity Gateway blueprint, a second page served next to the first, read once."""
        if self._blueprint is None:
            self._blueprint = blueprint_source()
        return self._blueprint

    @property
    def films(self) -> dict[str, str]:
        """The films ("The Watch": the overview and one per phase), pages of their own, built once, by file name."""
        if self._films is None:
            self._films = story_sources()
        return self._films

    @property
    def deck(self) -> str | None:
        """The platform deck, a page of its own, read once: a content pack folder's ``deck/deck.html``
        first (a work copy's own words), else :data:`DECK_FILE`. A file that can't be read or is empty
        is skipped with one log line, so a broken overlay falls back to the public deck. ``None`` when
        no file is usable: the server starts without the deck rather than not at all. Never raises."""
        if not self._deck_read:
            self._deck_read = True
            self._deck = read_deck()
        return self._deck

    @property
    def decks(self) -> dict[str, str]:
        """The other decks by name (``/decks/<name>.html``), read once. For each name, a content pack
        folder's ``decks/<name>/deck.html`` comes first (a work copy's own words), else :data:`DECKS_DIR`'s
        ``<name>.html``. A file that can't be read or is empty is skipped, as for :attr:`deck`. Never raises."""
        if self._decks is None:
            self._decks = _read_decks()
        return self._decks

    def order(self) -> list[str]:
        """Every lesson id, in the order the path shows them."""
        return [lesson_id for module in self.modules for lesson_id in module["lessons"]]

    def module_of(self, lesson_id: str) -> dict | None:
        return next((m for m in self.modules if lesson_id in m["lessons"]), None)

    @property
    def renamed(self) -> dict[str, str]:
        """Old lesson id -> its new id: a core lesson's from ``aliases``, a pack lesson's from its own ``pack.aliases``."""
        out = dict(self.data.get("aliases") or {})
        for lesson_id, lesson in self.lessons.items():
            for old in (lesson.get("pack") or {}).get("aliases") or []:
                out[old] = lesson_id
        return out

    def migrate(self, progress: dict | None) -> dict:
        """A copy of saved progress with renamed lessons under their new ids, by the page's own rule
        (migrateAliases in page/packs.js): the old entry moves to the new id, or is joined into it when both
        exist (done in either is done, the further step counts), and the old id is dropped, so nothing
        counts the lesson twice or logs it as done again."""
        out = copy.deepcopy(progress or {})
        lessons, solved, gotchas = out.get("lessons") or {}, out.get("solved") or {}, out.get("gotchas") or {}
        for old, new in self.renamed.items():
            if old == new:
                continue
            if isinstance(lessons.get(old), dict):
                o, n = lessons.pop(old), lessons.get(new)
                if not isinstance(n, dict):
                    lessons[new] = o
                else:
                    joined = {**n, "done": bool(n.get("done") or o.get("done")), "step": max(n.get("step") or 0, o.get("step") or 0)}
                    if "filled" in n or "filled" in o:
                        joined["filled"] = max(n.get("filled") or 0, o.get("filled") or 0)
                    if n.get("first") or o.get("first"):
                        joined["first"] = n.get("first") or o.get("first")
                    lessons[new] = joined
            if old in solved:
                solved.setdefault(new, solved[old])
                del solved[old]
            if gotchas.get(old) is not None:
                if gotchas.get(new) is None:
                    gotchas[new] = gotchas[old]
                del gotchas[old]
            if out.get("current") == old:
                out["current"] = new
        return out

    def next_lesson(self, progress: dict | None) -> str | None:
        """The first lesson not marked done, or ``None`` when the path is finished."""
        done = self.migrate(progress).get("lessons", {})
        for lesson_id in self.order():
            if not done.get(lesson_id, {}).get("done"):
                return lesson_id
        return None

    def card(self, lesson_id: str) -> dict:
        """One lesson as a compact dict: what to read, the Check questions, the exercise, the Explain angle.

        The Check answers and the model Explain sentence are left out on purpose: the agent reading
        this card is helping someone learn, so it marks a pick with :meth:`check_answer` and gets the
        sentence from ``mark_done``, after the lesson is done. The clue for each extra question stays:
        a clue is help, not the answer.
        """
        if lesson_id not in self.lessons:
            raise KeyError(f"No lesson called {lesson_id!r}. Try list_lessons().")
        lesson = self.lessons[lesson_id]
        problem = self.problems[lesson_id]
        learn = self.learn.get(lesson_id, {})
        module = self.module_of(lesson_id) or {}
        question, options = lesson["check"][:2]
        pattern, text, _say, classic = lesson["angle"][:4]
        if problem.get("practice") and lesson.get("pack"):  # a content-pack lesson: a practice exercise, not code
            extra = lesson["pack"]
            return {
                "id": lesson_id, "title": lesson["title"], "module": module.get("title"), "learn": lesson["learn"],
                "objective": extra["objective"],
                "check": {"question": question, "options": options},
                "practice": {"kind": extra["practice"]["kind"], "prompt": extra["practice"]["prompt"]},
                "explain": {"reasoning": text},
            }
        cases = problem.get("cases", [])
        sample = next((c for c in cases if c.get("sample")), cases[0] if cases else None)
        card = {
            "id": lesson_id,
            "title": lesson["title"],
            "module": module.get("title"),
            "learn": lesson["learn"],
            "example": {"title": lesson["example"][0], "text": lesson["example"][1]},
            "check": {"question": question, "options": options},
            "more_checks": [{"question": q, "options": o, "clue": c} for q, o, _r, _w, c in lesson.get("more") or []],
            "exercise": {
                "title": problem["title"],
                "prompt": problem["prompt"],
                "pattern": problem.get("pattern"),
                "function": problem["fn"],
                "starter": problem["starter"],
                "scaffold": learn.get("guided"),
                "sample_case": sample,
            },
            "interview": {"pattern": pattern, "angle": text, "classic": classic},
        }
        if problem.get("practice"):  # the Build step opens on questions; the Python exercise stays as the other way
            practice = problem["practice"]
            card["practice"] = {"intro": practice["intro"],
                                "questions": [{"question": a["question"], "options": _options(a)} for a in practice["asks"]]}
        if lesson.get("stack"):
            card["in_your_stack"] = {"title": lesson["stack"][0], "code": lesson["stack"][1]}
        return card

    def checks(self, lesson_id: str) -> list[tuple[str, list[str], int, str]]:
        """A lesson's Check questions in page order: the first one, then the extra ones.
        Each is ``(question, options, right option's position, why)``."""
        if lesson_id not in self.lessons:
            raise KeyError(f"No lesson called {lesson_id!r}. Try list_lessons().")
        lesson = self.lessons[lesson_id]
        question, options, right, why = lesson["check"][:4]
        return [(question, options, right, why), *((q, o, r, w) for q, o, r, w, _clue in lesson.get("more") or [])]

    def check_answer(self, lesson_id: str, question: int = 1, picked: int = 0) -> dict:
        """Mark one Check pick: ``question`` counts from 1 in page order, ``picked`` is the option's
        position counting from 0. Says whether it was right, and why, like the page does after a pick."""
        checks = self.checks(lesson_id)
        if not 1 <= question <= len(checks):
            raise ValueError(f"{lesson_id} has {len(checks)} Check question(s): pick one from 1 to {len(checks)}.")
        text, options, right, why = checks[question - 1]
        if not 0 <= picked < len(options):
            raise ValueError(f"That question has {len(options)} options: pick one from 0 to {len(options) - 1}.")
        return {"lesson_id": lesson_id, "question": question, "of": len(checks), "asked": text,
                "picked": options[picked], "right": picked == right, "why": why}

    def explain_sentence(self, lesson_id: str) -> str:
        """The model sentence the Explain step works towards ("say it like this")."""
        if lesson_id not in self.lessons:
            raise KeyError(f"No lesson called {lesson_id!r}. Try list_lessons().")
        return self.lessons[lesson_id]["angle"][2]
