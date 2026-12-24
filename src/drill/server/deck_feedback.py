"""What people do on the platform deck, turned into events the managers' reports read.

The deck (``/deck.html``) posts to ``POST /api/deck`` (:class:`DeckBody`), one small body per action:

    opened    the deck was opened (one per visit)
    chapter   a chapter was finished (``chapter``: 1, 2)
    answered  a question was answered, or its answer shown: ``picks`` are the choices tapped, in order
    rated     thumbs up or down on a question or a chapter, with the reasons and the note, if any.
              Each change sends the whole rating again, so the newest row is the one that counts;
              ``value`` "none" takes the rating back

The page sends only ids and numbers, plus the note its learner typed. The words of a question, its choices
and its right answer come from this server's own copy of the deck: the build writes them into the page
(``deck/build.mjs``, the ``deck-questions`` block). They are kept with each event as they stood, so a
reworded question never rewrites what an earlier answer was about; ``code`` is the build's fingerprint of
the question, its choices and its right answer, so the reports can keep the old and the new apart. A rating
says nothing of what the person had answered: ``deck_ratings`` finds that by person, question and code.
"""

from __future__ import annotations

import hashlib
import json
import re
from typing import Any, Literal

from pydantic import BaseModel, Field

QUESTIONS = re.compile(r'<script type="application/json" id="deck-questions">(.*?)</script>', re.S)

# The reasons under a thumbs down: what the page sends -> the words a report shows. The page's own labels are
# in deck/src/engine/35-feedback.js; tests/test_deck_feedback.py checks that the two lists match.
REASONS: dict[str, dict[str, str]] = {
    "question": {
        "unclear_question": "Unclear question",
        "unclear_explanation": "Unclear explanation",
        "disagree": "Disagree with answer",
        "not_taught": "Not taught yet",
        "too_easy": "Too easy",
        "too_hard": "Too hard",
        "broke": "Something broke",
    },
    "chapter": {
        "hard_to_follow": "Hard to follow",
        "fact_wrong": "A fact looks wrong",
        "too_slow": "Too slow",
        "too_fast": "Too fast",
        "no_use": "Cannot see how to use it",
        "broke": "Something broke",
    },
}


class DeckBody(BaseModel):
    """One thing someone did on the platform deck. See the module's own text for the actions."""

    action: Literal["opened", "chapter", "answered", "rated"]
    who: str = Field(default="", max_length=320)  # whose this is, as /api/health named them when the page opened
    visit: str = Field(pattern=r"^[a-z0-9-]{1,40}$")
    question: str = Field(default="", max_length=60)
    code: str = Field(default="", max_length=16)  # the question's wording as this page has it (see Deck.event)
    chapter: int = Field(default=0, ge=0, le=9)
    mode: Literal["normal", "hard"] = "normal"
    phone: bool = False
    picks: list[int] = Field(default_factory=list, max_length=6)  # the choices tapped, in order
    clue: bool = False  # the clue was shown
    shown: bool = False  # the answer was shown before it was found
    value: Literal["up", "down", "none"] = "none"
    reasons: list[str] = Field(default_factory=list, max_length=8)
    note: str = Field(default="", max_length=500)


class Deck:
    """The questions in one deck page, by id, and the page's version (a short fingerprint of its text)."""

    def __init__(self, page: str | None):
        self.version = hashlib.sha256((page or "").encode("utf-8")).hexdigest()[:8]
        self.questions: dict[str, dict] = {}
        self.chapters: list[str] = []
        found = QUESTIONS.search(page or "")
        if not found:
            return  # a deck built before the block was there: nothing can be recorded, and the page says so
        try:
            data = json.loads(found[1])
            self.questions = {q["id"]: q for q in data["questions"]}
            self.chapters = [str(c) for c in data["chapters"]]
        except (ValueError, KeyError, TypeError):
            self.questions, self.chapters = {}, []

    @property
    def records(self) -> bool:
        return bool(self.questions)

    def event(self, body: DeckBody) -> tuple[str, dict[str, Any]] | None:
        """``(kind, detail)`` for one action, or ``None`` when it names something this deck does not have."""
        detail: dict[str, Any] = {"visit": body.visit, "version": self.version, "mode": body.mode, "phone": body.phone}
        if body.action == "opened":
            return "deck_opened", detail
        if body.question:
            q = self.questions.get(body.question)
            # A page opened before the deck changed, or an answer that waited in a browser since: its numbers
            # would be read as the new choices, so it is refused rather than misread
            if q is None or body.code != q["code"] or any(not 0 <= p < len(q["options"]) for p in body.picks):
                return None
            detail.update(question=q["id"], code=q["code"], asked=q["q"], chapter=q.get("chapter") or 0)
            # A decision on your own ticket (scored: false) has no right or wrong, so none is worked out
            if q.get("scored", True):
                detail["right"] = q["options"][q["answer"]]
            if body.action == "answered" and "right" in detail and (body.picks or body.shown):
                detail.update(
                    picked=[q["options"][p] for p in body.picks],
                    first_right=bool(body.picks) and body.picks[0] == q["answer"],
                    last_right=bool(body.picks) and body.picks[-1] == q["answer"], clue=body.clue, shown=body.shown)
        elif 1 <= body.chapter <= len(self.chapters):
            detail.update(chapter=body.chapter, chapter_name=self.chapters[body.chapter - 1])
        else:
            return None
        if body.action == "chapter":
            return None if body.question else ("deck_chapter", detail)
        if body.action == "answered":
            return ("deck_answered", detail) if "picked" in detail else None
        words = REASONS["question" if body.question else "chapter"]
        if any(r not in words for r in body.reasons):
            return None
        detail["value"] = body.value
        if body.value == "down":  # the reasons and the note belong to a thumbs down
            detail["reasons"] = [words[r] for r in dict.fromkeys(body.reasons)]
            detail["note"] = body.note.strip()
        return "deck_rated", detail
