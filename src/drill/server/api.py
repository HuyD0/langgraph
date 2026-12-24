"""The web door: serves the Daily Drill page from this machine and answers its requests.

    uv run drill-server
    # http://localhost:8787, on this computer only (DRILL_HOST=0.0.0.0 lets a phone on the same Wi-Fi in)

The page is the same file that is published on claude.ai. There it talks to the
artifact's ``sample`` and ``db`` capabilities; here it talks to these routes, which hand
the work to the model router (Ollama first) and the document store (SQLite). The MCP door
is mounted on the same server at ``/mcp``, so Claude Code can use the tools over HTTP:
only while the server keeps to this computer (two of the tools run the code they are sent,
and the door has no sign-in), and not in a Databricks App, where every learner is a
different person and the MCP door cannot yet tell them apart.

Settings: ``DRILL_HOST`` (default 127.0.0.1, the address that means "this computer only";
0.0.0.0 means every address this computer has, so a phone on the same network can reach it,
and so can every other device there: see :func:`listen_host`), ``DRILL_PORT`` (default 8787),
``DRILL_GUEST_PREVIEW`` (off by default: an address from a pack's ``guests`` list, to look at that
honoured guest's greeting on this computer with no sign-in; ignored behind a login and when the
server listens beyond this computer: see :func:`guest_preview`).

In a Databricks App the server listens on every address, because the platform reaches it from
outside; the platform picks the port (``DATABRICKS_APP_PORT``) and signs people in
before they reach us, saying who they are in ``x-forwarded-email``; each request then reads
and writes that person's progress. The header is only believed behind such a login
(``behind_login``), so nobody on the home Wi-Fi can claim to be someone else. Who is asking is
decided in one place, :mod:`drill.server.identity`, which ``DRILL_IDENTITY`` can point at a
sign-in check of your own.
"""

from __future__ import annotations

import asyncio
import base64
import contextlib
import datetime
import gzip
import hashlib
import ipaddress
import logging
import os
import re
import time
from collections import OrderedDict
from typing import Any, AsyncIterator, Callable, Literal

from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, Response, StreamingResponse
from pydantic import BaseModel, ConfigDict, Field
from starlette.middleware.gzip import GZipMiddleware

from drill.config import PROJECT_ROOT
from drill.server.bank import Bank, deck_title
from drill.server.deck_feedback import Deck, DeckBody
from drill.server import identity
from drill.server.guard import LimitReached, PersonLimits, is_off_topic, with_rules
from drill.server.router import PAGE_TIERS, ModelRouter, NoModelAvailable, PromptTooLong, estimate_tokens, parse_json, to_messages
from drill.server import activity, team
from drill.server import retrieve
from drill.server.retrieve import Retriever
from drill.server.identity import behind_login, owner_for, signed_in, user_id  # who is asking lives there
from drill.server.store import DocStore, open_store
from drill.server.wrapper import whole_page  # the doctype and viewport wrapper; the deck's image uses it too

log = logging.getLogger("drill.server")

# Cheap protective headers for every answer: the browser must not guess a file's type from
# its bytes, must not tell other sites where a link came from, and no site may frame the page.
SECURITY_HEADERS = [
    (b"x-content-type-options", b"nosniff"),
    (b"referrer-policy", b"no-referrer"),
    (b"content-security-policy", b"frame-ancestors 'none'"),
]


class SecurityHeaders:
    """Plain ASGI middleware adding :data:`SECURITY_HEADERS` to every HTTP response."""

    def __init__(self, app: Any):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)

        async def send_with_headers(message):
            if message["type"] == "http.response.start":
                message = {**message, "headers": [*message.get("headers", []), *SECURITY_HEADERS]}
            await send(message)

        return await self.app(scope, receive, send_with_headers)

# The biggest request body each route takes, in bytes. A progress document for every lesson
# is well under 1 MB; a tutor request is a lesson's text plus the learner's code.
BODY_LIMITS = {"/api/docs/": 2_000_000, "/api/ask": 400_000, "/api/feedback": 20_000, "/api/board": 8_000, "/api/deck": 8_000}
# The tiers the page may ask for. "complex" starts with the hosted (paid) model, so only the
# server's own features choose it; the page never sends it, and a request that does gets "default".


class BodyLimit:
    """Refuses a request body bigger than its route's limit with 413, before it is read into memory.

    Plain ASGI middleware: a stated ``Content-Length`` that is too big is refused at once, and a
    body sent without one is counted as it arrives.
    """

    def __init__(self, app: Any, limits: dict[str, int]):
        self.app, self.limits = app, limits

    def limit_for(self, path: str) -> int | None:
        return next((n for prefix, n in self.limits.items() if path.startswith(prefix)), None)

    @staticmethod
    def route_path(scope) -> str:
        """The path as the routes see it: without the prefix the app is mounted under, if any (``root_path``)."""
        path, root = scope.get("path", ""), scope.get("root_path", "")
        return path[len(root):] if root and path.startswith(root + "/") else path

    async def __call__(self, scope, receive, send):
        limit = self.limit_for(self.route_path(scope)) if scope["type"] == "http" else None
        if limit is None:
            await self.app(scope, receive, send)
            return
        stated = dict(scope.get("headers") or []).get(b"content-length")
        if stated is not None and stated.isdigit() and int(stated) > limit:
            await self._too_big(send, limit)
            return
        # No length given (or a short one): read the body here, counting, then hand it on.
        chunks, size = [], 0
        while True:
            message = await receive()
            if message["type"] != "http.request":
                return  # the client went away: nothing to answer
            size += len(message.get("body", b""))
            if size > limit:
                await self._too_big(send, limit)
                return
            chunks.append(message.get("body", b""))
            if not message.get("more_body"):
                break
        body, sent = b"".join(chunks), False

        async def replay():
            nonlocal sent
            if sent:
                return await receive()  # after the body: wait for a disconnect, as usual
            sent = True
            return {"type": "http.request", "body": body, "more_body": False}

        await self.app(scope, replay, send)  # every way out of here returns nothing

    @staticmethod
    async def _too_big(send, limit: int) -> None:
        import json

        detail = {"detail": {"code": "too_large", "text": f"That is too big to save or send: the most is {limit // 1000:,} KB."}}
        payload = json.dumps(detail).encode("utf-8")
        await send({"type": "http.response.start", "status": 413,
                    "headers": [(b"content-type", b"application/json"), (b"content-length", str(len(payload)).encode())]})
        await send({"type": "http.response.body", "body": payload})


# What the learner reads when no model could answer, by the router's reason (``NoModelAvailable.reason``).
# The Ollama text only helps someone running the server on their own machine: in an app the
# learner can't start anything or edit .env, so they are told to ask whoever runs it.
NO_MODEL_TEXT = {
    "budget": "The tutor has used today's allowance for everyone. It comes back tomorrow.",
    "upstream": "The tutor's model is not answering right now. Try again in a minute.",
    "none": "No model is running. Start Ollama (`ollama serve`) or set a hosted model in .env, then try again.",
    "none_app": "No tutor model is set up for this app. Ask whoever runs it.",
}


def no_model(reason: str) -> dict:
    """The 503 body for a tutor request no model could answer, in words the learner can act on."""
    if reason == "none" and behind_login():
        reason = "none_app"
    return {"code": "unavailable", "text": NO_MODEL_TEXT.get(reason, NO_MODEL_TEXT["upstream"])}


# Features whose plain questions are traced and counted against the day's allowance like any other, but
# leave no ``asked`` row in the activity log. The coach (the round button outside a lesson) is one: using it
# is never a learning action, so it never counts as work on a lesson, never makes someone an active learner
# and never makes a weekly note due. The label comes from the page, so it is believed only for a request
# that could not be work on a lesson (``is_quiet``), and it never hides a refused off-topic request.
QUIET_FEATURES = frozenset({"coach"})
QUIET_STEPS = frozenset({"home", "map", "quick", "done"})  # the coach's own screens: never a lesson's step
QUIET_REMEMBERED = 4000  # answers whose "Got it" may still come; the oldest are forgotten first
QUIET_ID_LENGTH = 80


def is_quiet(trace: Any) -> bool:
    """True for a request that leaves no ``asked`` row: a quiet feature, asked from one of its own screens,
    and not a hint. A lesson question or a hint that only carries the label is logged like any other."""
    if not isinstance(trace, dict):
        return False
    feature, step = trace.get("feature"), trace.get("step")
    return (isinstance(feature, str) and feature in QUIET_FEATURES and trace.get("hint_level") is None
            and isinstance(step, str) and step in QUIET_STEPS)


class QuietAnswers:
    """The request ids of the quiet answers this server gave, per person, for a while.

    ``/api/feedback`` skips its activity row only for one of these, so a rating of a lesson's answer
    cannot be kept out of the log by sending the coach's label with it. Bounded: the oldest go first.
    """

    def __init__(self, limit: int = QUIET_REMEMBERED) -> None:
        self._limit = limit
        self._seen: OrderedDict[tuple[str, str], None] = OrderedDict()

    def remember(self, user: str, request_id: Any) -> None:
        if not isinstance(request_id, str) or not request_id or len(request_id) > QUIET_ID_LENGTH:
            return
        self._seen[(user, request_id)] = None
        self._seen.move_to_end((user, request_id))
        while len(self._seen) > self._limit:
            self._seen.popitem(last=False)

    def has(self, user: str, request_id: str) -> bool:
        return (user, request_id) in self._seen


class ServedBody(BaseModel):
    """A prepared answer the page showed (no model asked): ``trace`` as in /api/ask, and the answer."""

    answer: str = Field(max_length=4000)
    model: str = Field(default="prepared", max_length=100)
    trace: dict = Field(default_factory=dict)


class BlueprintBody(BaseModel):
    """One thing someone did on the Unity Gateway blueprint (``/blueprint.html``), for the activity report.

    ``opened`` the page (``came_from`` says whether from inside Daily Drill or a shared link), ``layer``
    reached a step for the first time in this visit, ``finished`` reached the whole system, ``lesson``
    tapped a lesson link. ``visit`` groups one visit's rows; ``seen`` is how many of the ten layers it had shown.
    The page sends only numbers and ids: the server names the layer from its own copy of the blueprint.
    """

    action: Literal["opened", "layer", "finished", "lesson"]
    visit: str = Field(pattern=r"^[a-z0-9-]{1,40}$")
    step: int = Field(default=0, ge=0, le=11)
    seen: int = Field(default=0, ge=0, le=10)
    lesson: str = Field(default="", max_length=120)
    came_from: Literal["", "drill", "link"] = ""


class FeedbackBody(BaseModel):
    """A person's feedback on one answer: ``request`` is the id the page sent with it."""

    request: str
    feature: str = Field(default="", max_length=40)  # what the answer was for; a rating of the coach's own answer leaves no activity row
    name: str = Field(max_length=60)
    value: bool | int | float | str
    rationale: str | None = Field(default=None, max_length=1000)
    source: Literal["human", "code"] = "human"  # code: a signal the page noticed, not something the learner said


class AskBody(BaseModel):
    """What the page sends: a prompt (or messages), the tier it would like, and whether it wants JSON back.

    ``trace`` says what the request is for (feature, lesson_id, step, question, session...),
    so its MLflow trace can be found again; see ``observe.CONTEXT_KEYS``.
    """

    model_config = ConfigDict(populate_by_name=True)

    prompt: str | None = None
    messages: list[dict[str, Any]] | None = None
    tier: str = "default"
    json_mode: bool = Field(False, alias="json")
    trace: dict[str, Any] | None = None


def listen_host() -> str:
    """The address the server listens on: ``DRILL_HOST`` if set; else 0.0.0.0 (every address this computer has) in
    a Databricks App, where the platform reaches the server from outside and signs people in first; else 127.0.0.1,
    the address only this computer can reach."""
    chosen = os.getenv("DRILL_HOST", "").strip()
    if chosen:
        return chosen
    return "0.0.0.0" if os.getenv("DATABRICKS_APP_PORT", "").strip() else "127.0.0.1"  # noqa: S104  # nosec B104 - only in the app, behind its sign-in


def this_computer_only(host: str) -> bool:
    """Does listening on ``host`` keep the server to this computer? Yes for a loopback address (127.x.x.x or ::1:
    it never leaves the computer) and the name ``localhost``; no for anything else, or anything unreadable."""
    host = host.strip().lower()
    if host == "localhost":
        return True
    try:
        return ipaddress.ip_address(host).is_loopback
    except ValueError:
        return False


def page_address(host: str, port: int) -> str:
    """What to type into a browser on this computer to open the page, when the server listens on ``host``: the
    address itself, or ``localhost`` (``[::1]`` the IPv6 way) when it listens on every address, which is not one a
    browser can open."""
    host = host.strip()
    try:
        ip = ipaddress.ip_address(host)
    except ValueError:
        return f"http://{host}:{port}"  # a name, such as localhost
    if ip.version == 6:
        return f"http://[{'::1' if ip.is_unspecified else host}]:{port}"
    return f"http://{'localhost' if ip.is_unspecified or host == '127.0.0.1' else host}:{port}"


def blueprint_layer_names(source: str) -> list[str]:
    """The blueprint's step names in order (``name: '...'`` in its LAYERS list): Start, the ten layers, the whole system."""
    return re.findall(r"\{ slug: '[a-z]+',[^{}]*?\bname: '([^']+)'", source or "")


def guest_preview(host: str) -> str:
    """The address ``DRILL_GUEST_PREVIEW`` names, trimmed and in lower case, or "" when the setting is off or refused.

    The setting lets the owner of a pack look at an honoured guest's greeting on their own computer, where
    nobody signs in. It is refused behind a login, where only the person's own sign-in may say who they are,
    and when the server listens beyond this computer, where every device on the network would be greeted by
    name. A refusal is one warning that never repeats the address.
    """
    who = os.getenv("DRILL_GUEST_PREVIEW", "").strip().lower()
    if not who:
        return ""
    if behind_login():
        log.warning("DRILL_GUEST_PREVIEW is ignored behind a login: only a person's own sign-in says who they are")
        return ""
    if not this_computer_only(host):
        log.warning("DRILL_GUEST_PREVIEW is ignored while the server listens beyond this computer")
        return ""
    return who


def no_store(response: Response) -> None:
    """An answer that says who is asking is for that person only: no browser or proxy may keep it."""
    response.headers["Cache-Control"] = "no-store"


# The server's own records in a person's rows: ``usage/<date>`` counts the day's tutor tokens (drill.server.guard)
# and ``cache/`` holds kept answers (drill.server.router). The page never writes them, so the documents routes
# refuse to change them: otherwise a learner could reset their own daily allowance.
RESERVED = ("usage", "cache")


def reserved(path: str) -> bool:
    """Is ``path`` one of the server's own records (its first part is a name in :data:`RESERVED`)?"""
    return path.split("/", 1)[0] in RESERVED


BOARD_DAYS = 15  # rows older than this are last week's at best: the board never needs them
# What a row may hold. Everyone's page draws everyone's row, so each part must be the kind the
# page itself saves (boardRow in page/board.js); tests/test_board.py keeps these in step with the page.
BOARD_COUNTS = ("days", "asked", "spark", "lessons", "reviews")  # a week's other counts, beside its points and its tally of three
BOARD_MAX = 1_000_000  # far more than a week can hold, and small enough that the number still fits in its place on the board
BOARD_GRADES = 5  # a grade is a place in the page's GRADES: 0 to 4
BOARD_MARKS = ("sign", "knot", "curtain")  # the page's MARKS
BOARD_TRIAL = 3  # the daily trial's questions (TRIAL_QS)


def board_id(owner: str) -> str:
    """The id a leaderboard row goes by: a short hash, so nobody's email reaches anyone else's page."""
    return identity.short_id(owner)


def board_name(owner: str) -> str:
    """The name shown on the board: ``DRILL_BOARD_NAME``, else the work email's first part ("sam.kim" is Sam Kim)."""
    named = os.getenv("DRILL_BOARD_NAME", "").strip()
    if named:
        return named[:200]
    words = [w for w in owner.split("@", 1)[0].replace("_", ".").replace("-", ".").split(".") if w]
    return " ".join(w.capitalize() for w in words)[:200] or "Someone"


def _board_count(value: Any, what: str, most: int = BOARD_MAX) -> int:
    """A whole number from 0 to ``most``, else ``ValueError``. True, NaN, Infinity and text are not one."""
    whole = isinstance(value, int) or (isinstance(value, float) and value.is_integer())  # NaN and Infinity are never whole
    if isinstance(value, bool) or not whole or not 0 <= value <= most:
        raise ValueError(f"In a leaderboard row, {what} must be a whole number from 0 to {most:,}.")
    return int(value)


def _board_date(value: Any, what: str) -> str:
    """A real day written YYYY-MM-DD, else ``ValueError``. The year is 1000 or later, the same
    as the page's own check (``boardDate``), so the two refuse the same dates."""
    wrong = ValueError(f"In a leaderboard row, {what} must be a real day written like 2026-10-19.")
    if not (isinstance(value, str) and re.fullmatch(r"[1-9][0-9]{3}-[0-9]{2}-[0-9]{2}", value)):
        raise wrong
    try:
        datetime.date.fromisoformat(value)  # the shape is right, but is it a real day? (2026-02-30 is not)
    except ValueError:
        raise wrong from None
    return value


def _board_week(week: Any, whose: str, missing: str) -> dict[str, Any]:
    """One week of a row (this week's or last week's), rebuilt from the parts the page saves.
    ``missing`` is what to say when it is not a week at all (not an object, or one with no points)."""
    if not isinstance(week, dict) or "pts" not in week:
        raise ValueError(missing)
    tally = week.get("tally")
    if not isinstance(tally, list) or len(tally) != 3:
        raise ValueError(f"In a leaderboard row, {whose} tally must be three whole numbers.")
    out: dict[str, Any] = {"week": _board_date(week.get("week"), f"{whose} date"), "pts": _board_count(week["pts"], f"{whose} pts"),
                           "tally": [_board_count(n, f"{whose} tally") for n in tally]}
    out.update({k: _board_count(week[k], f"{whose} {k}") for k in BOARD_COUNTS if k in week})
    return out


def board_checked(row: Any) -> dict[str, Any]:
    """A leaderboard row rebuilt from the parts the page saves, each one checked; anything else is dropped.

    Everyone's page draws everyone's row, so a part of the wrong kind (text where a count goes, a
    grade that does not exist, a mark the page does not know) is a ``ValueError`` that says which.
    Only this week's date, points and tally must be there; the rest may be left out.
    """
    if not isinstance(row, dict):
        raise ValueError("A leaderboard row needs this week's points.")
    out: dict[str, Any] = {}
    if "v" in row:
        out["v"] = _board_count(row["v"], "v")
    out["week"] = _board_week(row.get("week"), "this week's", "A leaderboard row needs this week's points.")
    if "last" in row:  # last week may be left out, so its message never says the row "needs" it
        out["last"] = None if row["last"] is None else _board_week(
            row["last"], "last week's", "In a leaderboard row, last week must be null, left out, or hold its date, points and tally.")
    if "grade" in row:
        out["grade"] = None if row["grade"] is None else _board_count(row["grade"], "the grade", BOARD_GRADES - 1)
    if "trial" in row:
        trial = row["trial"]
        if trial is not None:
            marks = trial.get("marks", []) if isinstance(trial, dict) else None
            if not isinstance(marks, list) or len(marks) > BOARD_TRIAL or any(m not in BOARD_MARKS for m in marks):
                raise ValueError(f"In a leaderboard row, the trial must be a date and at most {BOARD_TRIAL} marks, each one of: {', '.join(BOARD_MARKS)}.")
            trial = {"date": _board_date(trial.get("date"), "the trial's date"), "marks": list(marks)}
        out["trial"] = trial
    return out


def board_row(row: dict[str, Any]) -> dict[str, Any]:
    """The leaderboard row the page may save (:func:`board_checked`); one with a part of the wrong kind is refused."""
    try:
        return board_checked(row)
    except ValueError as err:
        raise HTTPException(400, {"code": "bad_request", "text": str(err)}) from None


def board_stored(row: Any) -> dict[str, Any] | None:
    """A row read back from the table, or None when it would be refused today: one saved before
    rows were checked, or written to the table by hand, must never reach anyone's page."""
    try:
        return board_checked(row)
    except ValueError:
        return None


class IdleStop:
    """Stops this Databricks App after ``minutes`` with no requests, so it stops billing.

    An app can't scale to zero (it bills about 0.5 DBU an hour while running, whether anyone
    is studying or not), so the next best thing is to switch itself off. Progress is in
    Lakebase, so nothing is lost; ``drill cloud start`` brings it back. The app's service
    principal needs CAN_MANAGE on the app, which ``drill cloud deploy`` grants.
    """

    def __init__(self, name: str, minutes: float, stop: Any = None, clock: Any = None):
        import time

        self.name, self.seconds = name, minutes * 60
        self.clock = clock or time.monotonic
        self.last = self.clock()
        self._stop = stop

    @classmethod
    def from_env(cls) -> "IdleStop | None":
        name = os.getenv("DATABRICKS_APP_NAME", "").strip()
        minutes = float(os.getenv("DRILL_IDLE_STOP_MINUTES", "0") or 0)
        return cls(name, minutes) if name and minutes > 0 else None

    def seen(self) -> None:
        self.last = self.clock()

    def check(self) -> bool:
        """Stop the app if it has been idle long enough; True when it asked to stop."""
        if self.clock() - self.last < self.seconds:
            return False
        log.info("No requests for %.0f minutes: stopping %s to save money", self.seconds / 60, self.name)
        try:
            if self._stop:
                self._stop(self.name)
            else:
                from databricks.sdk import WorkspaceClient

                WorkspaceClient().apps.stop(self.name)  # returns once asked; the platform does the rest
        except Exception as exc:  # noqa: BLE001
            log.warning("Could not stop the app (%s); does its service principal have CAN_MANAGE on it?", exc)
            self.last = self.clock()  # try again after another quiet spell, not every minute
            return False
        return True


def cached_page(text: str) -> Callable[[Request], Response]:
    """The one way this server sends a whole HTML page: the main page, the blueprint, the films and the decks.

    ``text`` is the finished page. The work is done once, here, when the server starts: the ETag names
    this exact text, so a reload only downloads the page again when it changed (``no-cache`` means "ask
    first", not "never keep"), and the gzip copy is made once, because compressing 5 MB for every visitor
    was most of the server's work when a whole team arrived at once (the load test). GZipMiddleware
    leaves an encoded answer alone. Every answer says ``Vary: Accept-Encoding`` once, so a cache in
    front of the server never hands one form to a browser that asked for the other: this function
    sets it on the gzip answer and on the 304, and GZipMiddleware sets it on the uncompressed page
    (setting it here too would send the header twice). A further encoding would be added here and
    nowhere else.
    """
    raw = text.encode("utf-8")
    etag = '"' + hashlib.sha1(raw, usedforsecurity=False).hexdigest() + '"'  # a cache tag, not a secret
    small = gzip.compress(raw, 6)
    headers = {"ETag": etag, "Cache-Control": "no-cache"}
    varies = {**headers, "Vary": "Accept-Encoding"}
    kind = "text/html; charset=utf-8"

    def answer(request: Request) -> Response:
        offered = [t.strip().removeprefix("W/") for t in request.headers.get("if-none-match", "").split(",")]
        if etag in offered or "*" in offered:
            return Response(status_code=304, headers=varies)
        if "gzip" in request.headers.get("accept-encoding", ""):
            return Response(small, media_type=kind, headers={**varies, "Content-Encoding": "gzip"})
        return Response(raw, media_type=kind, headers=headers)

    return answer


def create_app(
    store: DocStore | None = None,
    router: ModelRouter | None = None,
    bank: Bank | None = None,
    with_mcp: bool = True,
    port: int | None = None,
    retriever: Retriever | None = None,
    host: str | None = None,
) -> FastAPI:
    store = store or open_store()
    bank = bank or Bank.load()
    # Who is asking (drill.server.identity): the provider DRILL_IDENTITY names is loaded here, once, so a
    # setting that cannot be used stops the server now instead of refusing (or worse, passing) every request.
    identity.start()
    router = router or ModelRouter.from_env(store)
    # Finding the right lesson for a question that comes with none (drill.server.retrieve).
    retriever = retriever or Retriever.from_env(bank.data)
    port = port or int(os.getenv("DRILL_PORT", "8787"))
    limits = PersonLimits.from_env(shared=behind_login())  # each person's share, where people share one allowance
    quiet_answers = QuietAnswers()  # the coach's answers given since this server started (see is_quiet)

    mcp_app = None
    # In a Databricks App every learner is a different person and the MCP door cannot yet tell them apart: no /mcp there.
    # And none when the server listens beyond this computer: the door has no sign-in and two of its tools run the code
    # they are sent. Without an address from the caller we work it out as main() does, so DRILL_HOST=0.0.0.0 leaves
    # /mcp out whoever builds the app.
    host = host or listen_host()
    if with_mcp and not behind_login() and this_computer_only(host):
        from drill.server import mcp as mcp_door

        mcp_door.configure(store=store, router=router, bank=bank, retriever=retriever)
        mcp_app = mcp_door.http_app(port, host)

    idle = IdleStop.from_env()

    # Honoured guests (docs/CONTENT_PACKS.md): read once from the loaded packs and never changed, so nothing
    # about one person's request is kept for the next. Only /api/health reads it, and only for the person asking.
    from drill.content.packs import guest_list

    guests = guest_list(bank.packs)
    preview_guest = guest_preview(host) if guests else ""

    def guest_for(request: Request) -> dict | None:
        """The honoured guest who is asking, as the object their own page is sent, or ``None`` for everyone else."""
        if identity.behind_login_for(request):
            who = identity.who_is_asking(request)  # the one place that decides it: "" for nobody
        else:
            who = preview_guest  # nobody signs in here: no guest, unless the owner switched the preview on
        return guests.get(who) if who else None

    async def watch_idle() -> None:
        while True:
            await asyncio.sleep(60)
            if idle.check():
                return

    @contextlib.asynccontextmanager
    async def lifespan(_: FastAPI) -> AsyncIterator[None]:
        watcher = asyncio.create_task(watch_idle()) if idle else None
        retriever.start()  # embeds the lessons on a background thread (or reads them back): start-up never waits
        notes = None
        if team.enabled(store):  # the manager's view: lessons table, managers' read access, weekly notes
            team.prepare(store, bank)
            notes = asyncio.create_task(team.keep_summaries(store, router, bank))
        try:
            if mcp_app is None:
                yield
            else:
                from drill.server import mcp as mcp_door

                async with mcp_door.server.session_manager.run():
                    yield
        finally:
            for task in (watcher, notes):
                if task:
                    task.cancel()
            if hasattr(router.observer, "flush_signals"):  # held quiet signals are written before the app stops
                router.observer.flush_signals()

    app = FastAPI(title="Daily Drill", lifespan=lifespan)
    app.state.store, app.state.router, app.state.bank, app.state.retriever = store, router, bank, retriever
    identity.pin(app, store.owner)  # this app answers by the setting it started with, and nobody becomes its own account
    app.add_middleware(BodyLimit, limits=BODY_LIMITS)
    # Text responses benefit from gzip. Large HTML responses are compressed once at startup.
    app.add_middleware(GZipMiddleware, minimum_size=1000)
    app.add_middleware(SecurityHeaders)  # outermost, so even a 413 from BodyLimit carries the headers

    if idle:
        @app.middleware("http")
        async def note_activity(request: Request, call_next):
            idle.seen()
            return await call_next(request)

    def mine(request: Request) -> DocStore:
        """The store as whoever is asking: the signed-in person in an app, ``store.owner`` elsewhere."""
        return store.for_owner(owner_for(request, store.owner))

    # -- the page ------------------------------------------------------------

    # Rendered once. The ETag names this exact text, so a reload only downloads the page again
    # when the content or the wrapper changed; ``no-cache`` means "ask first", not "never keep".
    # The single-file and offline builds carry their own illustrations. On the web, let CSS
    # load just the pictures in use, and reuse unchanged ones across lesson updates.
    paintings: dict[str, bytes] = {}

    def art_url(match: re.Match[str]) -> str:
        image = base64.b64decode(match[1], validate=True)
        key = hashlib.sha256(image).hexdigest()
        paintings[key] = image
        return f'url("art/{key}.webp")'

    served = re.sub(r'url\("data:image/webp;base64,([A-Za-z0-9+/=]+)"\)', art_url, whole_page(bank.page))

    @app.get("/art/{key}.webp", include_in_schema=False)
    def painting(key: str) -> Response:
        if key not in paintings:
            raise HTTPException(status_code=404)
        return Response(paintings[key], media_type="image/webp",
                        headers={"Cache-Control": "private, max-age=31536000, immutable"})

    # The two music clips the same way: a learner who never turns the music on never downloads them.
    sounds: dict[str, bytes] = {}

    def sound_url(match: re.Match[str]) -> str:
        clip = base64.b64decode(match[1], validate=True)
        key = hashlib.sha256(clip).hexdigest()
        sounds[key] = clip
        return f'"music/{key}.m4a"'

    served = re.sub(r'"data:audio/mp4;base64,([A-Za-z0-9+/=]+)"', sound_url, served)

    @app.get("/music/{key}.m4a", include_in_schema=False)
    def music(key: str) -> Response:
        if key not in sounds:
            raise HTTPException(status_code=404)
        return Response(sounds[key], media_type="audio/mp4",
                        headers={"Cache-Control": "private, max-age=31536000, immutable"})

    app.add_api_route("/", cached_page(served), methods=["GET"], name="page")

    # The Unity Gateway blueprint: a second page, served the same way (rendered once, ETag, gzip).
    app.add_api_route("/blueprint.html", cached_page(whole_page(bank.blueprint)), methods=["GET"], name="blueprint")

    # The films ("The Watch": /the-watch.html and /the-watch-<phase>.html): pages of their own, served the
    # same way. They only play; nothing is recorded, so watching never counts as studying.
    def film_route(name: str, source: str) -> None:
        app.add_api_route(f"/{name}", cached_page(whole_page(source)), methods=["GET"], include_in_schema=False)

    for name, source in bank.films.items():
        film_route(name, source)

    # The platform deck (/deck.html): a page of its own, served the same way, from memory. Serving it touches
    # no store, warehouse or model; the page then posts what its learner does (/api/deck, below). With no
    # deck file there is no route, and the server starts as before. Bank.deck is None or non-empty text.
    if bank.deck is not None:
        dialogue: dict[str, bytes] = {}

        def friday_url(kind: str, data: bytes) -> str:
            key = hashlib.sha256(data).hexdigest()
            if kind == "image/webp":
                paintings[key] = data
                return f"art/{key}.webp"
            dialogue[key] = data
            return f"art/{key}.mp3"

        @app.get("/art/{key}.mp3", include_in_schema=False)
        def spoken_line(key: str) -> Response:
            if key not in dialogue:
                raise HTTPException(status_code=404)
            return Response(dialogue[key], media_type="audio/mpeg",
                            headers={"Cache-Control": "private, max-age=31536000, immutable"})

        served_deck = whole_page(bank.deck, friday_url=friday_url)
        app.add_api_route("/deck.html", cached_page(served_deck), methods=["GET"], include_in_schema=False)
    deck = Deck(bank.deck)

    @app.post("/api/deck")
    async def deck_activity(body: DeckBody, request: Request) -> dict:
        """Record one action on the platform deck as an event (``deck_opened``, ``_chapter``, ``_answered``, ``_rated``)."""
        if body.who and body.who != owner_for(request, store.owner):  # somebody else has signed in since the page opened
            return {"ok": False, "other": True}
        found = deck.event(body)
        if found is None:  # a question (or its wording), choice or reason this deck does not have: no use sending it again
            return {"ok": False, "unknown": True}
        kind, detail = found
        # ok is what the page's "Thanks. That's saved." rests on, so it is true only once the row is written
        return {"ok": await asyncio.to_thread(mine(request).log, kind, "", **detail)}

    # The other decks (/decks/<name>.html), served the same way: one fixed route per deck found at start, so a
    # name that is not a deck is a 404 and no request ever names a file (Bank.decks).
    for name, source in bank.decks.items():
        film_route(f"decks/{name}.html", source)

    # The blueprint's steps by number (0 Start, 1 to 10 the layers, 11 the whole system), read from the page this
    # server sends, so a report shows the names the page showed and never words a browser made up.
    bp_layers = blueprint_layer_names(bank.blueprint)

    @app.post("/api/blueprint")
    async def blueprint_activity(body: BlueprintBody, request: Request) -> dict:
        """Record one blueprint action as an event (kinds ``blueprint_opened``, ``_layer``, ``_finished``, ``_lesson``)."""
        detail: dict[str, Any] = {"visit": body.visit}
        lesson_id = ""
        if body.action == "opened":
            detail.update(step=body.step, came_from=body.came_from or "link")
        elif body.action == "layer":
            detail.update(step=body.step, layer=bp_layers[body.step] if body.step < len(bp_layers) else "", seen=body.seen)
        elif body.action == "finished":
            detail.update(seen=body.seen)
        else:  # a lesson link: only a lesson this course has, so a made-up id never reaches the report
            if body.lesson not in app.state.bank.lessons:
                return {"ok": False}
            lesson_id = body.lesson
            detail.update(step=body.step, layer=bp_layers[body.step] if body.step < len(bp_layers) else "")
        await asyncio.to_thread(mine(request).log, "blueprint_" + body.action, lesson_id, **detail)
        return {"ok": True}

    @app.get("/pack-assets/{pack_id}/{path:path}")
    def pack_asset(pack_id: str, path: str) -> FileResponse:
        """A screenshot or diagram from a loaded content pack. Only files a lesson names are served."""
        found = bank.pack_asset(pack_id, path)
        if not found:
            raise HTTPException(404, {"code": "not_found", "text": "No such pack file."})
        return FileResponse(found)

    @app.get("/api/health", dependencies=[Depends(no_store)])
    def health(request: Request) -> dict:
        # Answers anyone, signed in or not: the page reads it first, to learn whether a token is needed,
        # and the deck asks with none. So nothing personal unless the request says who is asking.
        answer = {
            "ok": True,
            "ai": router.available,
            "user": user_id(request),
            "models": router.describe(),
            "store": store.kind,
            "store_fallback": store.fallback,
            "owner": owner_for(request, store.owner) if signed_in(request) else None,
            "lessons": len(bank.lessons),
            # an honoured guest's own greeting: there for that person only, absent for everyone else (guest_for)
            **({"guest": g} if (g := guest_for(request)) else {}),
            "retrieval": retriever.describe(),  # finding a lesson for questions that come with none
            "team": team.enabled(store),  # true at work: managers see progress, study lists and questions
            "app": behind_login(),  # behind a login (the Databricks App): the learner can't start a model themselves
            "deck": bank.deck is not None,  # /deck.html is served: the platform track links to it
            "deck_feedback": deck.records,  # the deck's answers and thumbs can be saved (POST /api/deck)
            "decks": [{"name": n, "title": deck_title(s, n)} for n, s in bank.decks.items()],  # /decks/<name>.html
        }
        note = identity.auth_note()
        if note:  # only when DRILL_IDENTITY names a provider that wants a token from the page
            answer["auth"] = note
        return answer

    @app.get("/api/me")
    def me(request: Request) -> dict:
        return {"id": user_id(request)}

    # -- the tutor -----------------------------------------------------------

    @app.post("/api/ask", response_model=None)  # the return type names a Response, which is not a schema
    async def ask(body: AskBody, request: Request) -> StreamingResponse | dict:
        if body.messages is None and not (body.prompt or "").strip():
            raise HTTPException(400, {"code": "bad_request", "text": "Send a prompt or messages."})
        # The server's own rules go first, whatever the page sent (drill.server.guard).
        messages = with_rules(to_messages(body.messages if body.messages is not None else body.prompt))
        tier = body.tier if body.tier in PAGE_TIERS else "default"  # the page can't pick the paid model
        try:
            router.check_size(messages)
        except PromptTooLong as exc:
            raise HTTPException(413, {"code": "too_large", "text": str(exc)})
        docs = mine(request)
        if limits:
            try:
                await asyncio.to_thread(limits.check, docs)
            except LimitReached as exc:
                raise HTTPException(429, {"code": exc.code, "text": exc.text})
        # Store calls go to a worker thread: on Lakebase each is a network round trip, and
        # waiting here would hold up every other request the server is answering.
        if not await asyncio.to_thread(router.order, tier):
            raise HTTPException(503, no_model(router.unavailable_reason()))
        # MLflow's user field: the signed-in email in an app (the same owner Lakebase uses), "local" elsewhere.
        # "retrieval" is the server's own record of what it found, set below and nowhere else: one the page sent
        # is dropped, so a lesson ask or the use-case helper never carries a retrieval record.
        trace = body.trace or {}
        context = {**{k: v for k, v in trace.items() if k != "retrieval"}, "door": "page", "user": owner_for(request, "local")}
        detail = {k: trace[k] for k in ("feature", "step", "hint_level", "chip") if trace.get(k) is not None}
        if trace.get("question"):  # what they asked, for the manager's view (drill.server.team)
            detail["question"] = str(trace["question"])[:500]
        lesson_id = str(trace.get("lesson_id") or "")
        if retrieve.applies(str(trace.get("feature") or ""), lesson_id):
            # No lesson came with it: find the paragraphs that fit, and put them where a lesson page puts its lesson.
            # A lesson the page sent is never replaced, and the use-case helper never gets here (the managers' reports leave it out).
            messages, found = await find_for(messages, str(trace.get("question") or ""))
            detail.update(found.detail())
            context["retrieval"] = found.trace()
        quiet = is_quiet(trace)  # the coach: traced below, and no "asked" row
        if quiet:
            quiet_answers.remember(context["user"], trace.get("request"))
        else:
            await asyncio.to_thread(docs.log, "asked", lesson_id, **detail)

        async def answered(text: str, cached: bool) -> None:
            """Count a fresh answer against the person's day, and note an off-topic request."""
            if limits and not cached:
                await asyncio.to_thread(limits.spend, docs, estimate_tokens(messages, text)["total_tokens"])
            if is_off_topic(text):  # every refusal is recorded, whatever the request called itself
                await asyncio.to_thread(docs.log, "off_topic", lesson_id, **detail)

        if body.json_mode:
            try:
                answer = await router.ask(messages, tier, json_mode=True, context=context)
                await answered(answer.text, answer.cached)
                return {"value": parse_json(answer.text)}
            except NoModelAvailable as exc:
                raise HTTPException(503, no_model(exc.reason))
            except ValueError as exc:
                raise HTTPException(502, {"code": "bad_reply", "text": str(exc)})

        # Pull the first chunk before answering, so a model that is down turns into a
        # proper error instead of an empty stream.
        chunks = router.stream(messages, tier, context=context)
        try:
            first = await chunks.__anext__()
        except StopAsyncIteration:
            raise HTTPException(502, {"code": "bad_reply", "text": "The model returned nothing."})
        except NoModelAvailable as exc:
            raise HTTPException(503, no_model(exc.reason))

        async def deltas() -> AsyncIterator[str]:
            sent = ""
            chunk = first
            while True:
                if chunk.text.startswith(sent):
                    delta, sent = chunk.text[len(sent):], chunk.text
                    if delta:
                        yield delta
                if chunk.done:
                    await answered(chunk.text, chunk.cached)
                    break
                try:
                    chunk = await chunks.__anext__()
                except StopAsyncIteration:
                    break

        return StreamingResponse(
            deltas(),
            media_type="text/plain; charset=utf-8",
            headers={"Cache-Control": "no-store", "X-Accel-Buffering": "no"},
        )

    async def find_for(messages: list, question: str) -> tuple[list, "retrieve.Found"]:
        """The messages with what retrieval found added, and what it found. Fewer paragraphs when the
        prompt would go over the size limit; none, and the messages as they came, on any failure."""
        found = await retriever.search(question)

        def fits(hits: list[dict]) -> bool:
            try:
                router.check_size(retrieve.with_found(messages, hits))
                return True
            except PromptTooLong:
                return False

        retrieve.fit(found, fits)  # the messages on their own were checked before this (the 413 above)
        return retrieve.with_found(messages, found.hits), found

    @app.post("/api/served")
    async def served_answer(body: ServedBody, request: Request) -> dict:
        from drill.server.observe import default_observer

        trace = {**body.trace, "door": "page", "user": owner_for(request, "local")}
        # logged like a live answer's question, so the manager's view counts it the same way
        detail = {k: body.trace[k] for k in ("feature", "step", "chip") if body.trace.get(k) is not None}
        if body.trace.get("question"):
            detail["question"] = str(body.trace["question"])[:500]
        if not is_quiet(body.trace):
            await asyncio.to_thread(mine(request).log, "asked", str(body.trace.get("lesson_id") or ""), prepared=True, **detail)
        observer = router.observer if hasattr(router.observer, "served") else default_observer()
        logged = bool(observer and await asyncio.to_thread(observer.served, trace, body.answer, body.model))
        return {"ok": True, "logged": logged}

    @app.post("/api/feedback")
    async def feedback(body: FeedbackBody, request: Request) -> dict:
        from drill.server.observe import default_observer

        user = owner_for(request, "local")
        # No row for a rating of one of the coach's own answers (this server gave it, to this person). The
        # label alone is not enough: any other rating that carries it is logged, with the label beside it.
        if not (body.feature in QUIET_FEATURES and quiet_answers.has(user, body.request)):
            labelled = {"feature": body.feature} if body.feature in QUIET_FEATURES else {}
            await asyncio.to_thread(mine(request).log, "feedback", "", name=body.name, value=str(body.value)[:60], request=body.request, **labelled)
        # The router's own observer: the one that wrote the trace this feedback is about.
        observer = router.observer if hasattr(router.observer, "human_feedback") else default_observer()
        logged = bool(observer and observer.human_feedback(body.request, body.name, body.value, body.rationale, user, signal=body.source == "code"))
        return {"ok": True, "logged": logged}

    # -- documents: progress and the study list ------------------------------

    def _check(path: str) -> str:
        if not path or ".." in path.split("/") or path.startswith("/"):
            raise HTTPException(400, {"code": "bad_request", "text": "Bad document path."})
        return path

    def _writable(path: str) -> str:
        if reserved(_check(path)):
            raise HTTPException(403, {"code": "reserved", "text": "That record belongs to the server; the page can't change it."})
        return path

    @app.get("/api/docs/{path:path}")
    def get_doc(path: str, request: Request) -> dict:
        doc = mine(request).get(_check(path))
        return {"exists": doc is not None, "data": doc}

    def _log_progress(docs, before: dict | None, after: dict) -> None:
        # The page moves a renamed lesson's record to its new id: compared with the old copy read the same
        # way, that move is no news, so it isn't logged as the lesson done again.
        bank = app.state.bank
        for kind, lesson_id, detail in activity.progress_events(bank.migrate(before) if before else before, bank.migrate(after)):
            lesson = bank.lessons.get(lesson_id) if kind == "checked" else None
            if lesson and isinstance(detail.get("answer"), int):
                # the page shows Check options shuffled, so letters mean nothing later: keep the words
                options, right = lesson["check"][1], lesson["check"][2]
                if 0 <= detail["answer"] < len(options):
                    detail = {**detail, "picked": options[detail["answer"]], "right": options[right]}
            docs.log(kind, lesson_id, **detail)

    @app.put("/api/docs/{path:path}")
    def set_doc(path: str, doc: dict[str, Any], request: Request) -> dict:
        path, docs = _writable(path), mine(request)
        before = docs.get(path) if activity.is_progress(path) else None
        saved = docs.set(path, doc)
        if activity.is_progress(path):
            _log_progress(docs, before, saved)
        return {"data": saved}

    @app.patch("/api/docs/{path:path}")
    def update_doc(path: str, patch: dict[str, Any], request: Request) -> dict:
        path, docs = _writable(path), mine(request)
        before = docs.get(path) if activity.is_progress(path) else None
        saved = docs.update(path, patch)
        if activity.is_progress(path):
            _log_progress(docs, before, saved)
        return {"data": saved}

    @app.delete("/api/docs/{path:path}")
    def delete_doc(path: str, request: Request) -> dict:
        mine(request).delete(_writable(path))
        return {"ok": True}

    # -- the leaderboard (page/board.js): everyone who joined reads every row; each writes their own --

    @app.get("/api/board")
    def get_board(request: Request) -> dict:
        me = owner_for(request, store.owner)
        rows = store.board_rows(since=time.time() - BOARD_DAYS * 86400)
        # Checked again on the way out, and a row that fails is left out: one bad row must not break the board for everyone.
        shown = [(r, board_stored(r["row"])) for r in rows]
        return {"me": board_id(me), "rows": [{"id": board_id(r["owner"]), "name": r["name"], "row": row} for r, row in shown if row is not None]}

    @app.put("/api/board")
    def put_board(row: dict[str, Any], request: Request) -> dict:
        docs = mine(request)
        docs.board_set(board_name(docs.owner), board_row(row))
        return {"ok": True}

    @app.delete("/api/board")
    def leave_board(request: Request) -> dict:
        mine(request).board_leave()
        return {"ok": True}

    @app.get("/api/collections/{name:path}")
    def list_collection(name: str, request: Request) -> dict:
        return {"docs": [{"id": doc_id, "data": doc} for doc_id, doc in mine(request).list(_check(name))]}

    # Everything that is not a page or /api route goes to the MCP app, which answers at /mcp.
    if mcp_app is not None:
        app.mount("/", mcp_app)

    return app


def main() -> None:
    """``uv run drill-server``: load .env, build the page, serve."""
    import uvicorn
    from dotenv import load_dotenv

    load_dotenv(PROJECT_ROOT / ".env")
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
    # The server keeps to this computer unless DRILL_HOST says otherwise.
    # A Databricks App must listen on every address, on the port the platform gives it.
    in_app = os.getenv("DATABRICKS_APP_PORT", "").strip()
    host = listen_host()
    port = int(os.getenv("DRILL_PORT", "").strip() or in_app or "8787")
    app = create_app(port=port, host=host)
    here = page_address(host, port)
    if behind_login():
        log.info("Daily Drill at http://localhost:%s  (behind a login: no MCP door)", port)
    elif this_computer_only(host):
        log.info("Daily Drill at %s  (this computer only; MCP at %s/mcp)", here, here)
    else:
        log.warning("Daily Drill at %s on this computer. It is listening on %s, so every device on the same network "
                    "can open it too, with no sign-in. The MCP door at /mcp is left out; drill-mcp still works on "
                    "this computer.", here, host)
    uvicorn.run(app, host=host, port=port, log_level="warning")


if __name__ == "__main__":
    main()
