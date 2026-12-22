"""Who is asking: the one place the server decides whose rows a request reads and writes.

Every route asks here, through :func:`who_is_asking` and the three helpers built on it
(:func:`user_id`, :func:`signed_in`, :func:`owner_for`). Nothing else in the server reads an
identity header or a token.

**The default** is the header rule: a login proxy in front of the server (a Databricks App's, or
your own) signs people in and names them in ``x-forwarded-email`` (``DRILL_USER_HEADER`` picks
another header). The header is only believed behind such a login (:func:`behind_login`), so
nobody on the home Wi-Fi can claim to be someone else.

**The plug point** is ``DRILL_IDENTITY=package.module:function``. It names a function of your
own, in a package of your own, that answers the same question another way, for example by checking
a signed token the page sends in ``Authorization``. This file knows nothing about any identity
provider: it only loads the function and holds it to the contract below. docs/PORTING.md
("Sign-in from your own identity provider") is the guide.

The contract of a provider::

    def who(request: Request) -> Identity | str | None

- Return the person's key: the text their rows are saved under. Return the **same email the
  header rule gave** (any case; it is trimmed and lowercased here), or everyone's progress starts
  empty. An :class:`Identity` can carry a display name beside the key.
- Return ``None`` (or ``""``, or raise :class:`SignedOut`) when the request names nobody, or its
  token is missing, expired or wrong. The routes that save or read a person's rows then answer 401.
- It is called once per request and on the server's event loop for some routes, so it must be
  quick: check a token with keys it already holds, and never wait on the network in the usual case.
- Any other error it raises counts as nobody (a refusal), never as a pass. Only the error's type
  is logged: never a token, a header or who was asking.
- Optional: an ``auth`` attribute on the function, a dict of **public** settings for the page's
  sign-in helper (see :func:`auth_note`). /api/health answers anyone, so never put a secret there.

With ``DRILL_IDENTITY`` set the server counts as behind a login, the header is never consulted,
and there is no fallback to it: a function that cannot be loaded stops the server when it starts.
The server remembers the setting it started with (:func:`pin`): if the setting later changes or
disappears, every request counts as nobody until it is put back or the server restarts.

Three answers count as nobody whatever the provider meant: the name of the app's own account
(``local``, or ``DRILL_OWNER``), a key longer than the store can save, and one with a line break or
another control character in it.
"""

from __future__ import annotations

import hashlib
import importlib
import inspect
import json
import logging
import os
import re
from dataclasses import dataclass
from typing import Any, Callable, Union

from fastapi import HTTPException, Request

log = logging.getLogger("drill.server.identity")

# The 401 body for a request that names nobody. The page shows ``text``; ``code`` is how it knows.
SIGNED_OUT = {"code": "signed_out", "text": "You're not signed in. Reload the page to sign in again."}

# "package.module:function": Python names joined by dots, one colon, one function name. Nothing else
# is accepted, so the setting can name an attribute of an importable module and can do no more.
SPEC = re.compile(r"^[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z_][A-Za-z0-9_]*)*:[A-Za-z_][A-Za-z0-9_]*$")


@dataclass(frozen=True)
class Identity:
    """One signed-in person, as a provider names them.

    ``key`` is what their rows are saved under (their email, as the header rule gave it).
    ``name`` is what to call them on screen; the server does not use it yet, so it may stay empty.
    """

    key: str
    name: str = ""


class SignedOut(Exception):
    """A provider raises this to refuse a request: no token, an expired one, or one it does not accept."""


class IdentityError(RuntimeError):
    """``DRILL_IDENTITY`` names something that cannot be used. Raised when the server starts, never on a request."""


Provider = Callable[[Request], Union[Identity, str, None]]

_loaded: dict[str, Provider] = {}  # by the setting's text; filled by start(), read on requests


def header_identity(request: Request) -> str | None:
    """The default provider: the value of ``DRILL_USER_HEADER`` (default ``x-forwarded-email``), as a login proxy set it."""
    return request.headers.get(os.getenv("DRILL_USER_HEADER", "x-forwarded-email"), "")


def spec() -> str:
    """The ``DRILL_IDENTITY`` setting, trimmed. Empty means the header rule."""
    return os.getenv("DRILL_IDENTITY", "").strip()


def load(text: str) -> Provider:
    """Import the provider ``text`` names (``package.module:function``) and check it. Raises :class:`IdentityError`."""
    if not SPEC.fullmatch(text):
        raise IdentityError(f"DRILL_IDENTITY must look like package.module:function (letters, digits, underscores and dots); got {text!r}.")
    module_name, _, name = text.partition(":")
    try:
        module = importlib.import_module(module_name)
    except Exception as exc:  # noqa: BLE001 - whatever the import raised, the server must not start without its sign-in
        raise IdentityError(f"DRILL_IDENTITY names the module {module_name!r}, which could not be imported "
                            f"({type(exc).__name__}: {exc}). Is its package installed where the server runs?") from exc
    found = getattr(module, name, None)
    if not callable(found):
        raise IdentityError(f"DRILL_IDENTITY names {name!r} in {module_name!r}, which is not a function there.")
    if inspect.iscoroutinefunction(found) or inspect.iscoroutinefunction(getattr(found, "__call__", None)):
        raise IdentityError(f"DRILL_IDENTITY names {text}, an async function. The server calls it plainly and would "
                            "never wait for its answer, so everyone would be refused: make it a plain 'def'.")
    note = getattr(found, "auth", None)
    if note is not None:
        try:
            ok = isinstance(note, dict) and isinstance(json.loads(json.dumps(note)), dict)
        except (TypeError, ValueError):
            ok = False
        if not ok:
            raise IdentityError(f"The 'auth' attribute of {text} must be a dict of plain public settings (text, numbers, lists, dicts).")
    return found


def start() -> Provider:
    """Load the provider once, when the server starts, so a bad setting stops it there with a plain message.

    Requests never import anything: they use what this loaded. Returns the provider in use.
    """
    text = spec()
    if not text:
        return header_identity
    if text not in _loaded:
        _loaded[text] = load(text)
        log.info("Sign-in comes from %s (DRILL_IDENTITY); the identity header is not read.", text)
    return _loaded[text]


LOCAL = "local"  # the store's name for the owner of a computer with no sign-in; never a person's key
KEY_MAX = 320    # the most the store's owner column holds


def pin(app: Any, own_account: str = "") -> None:
    """Remember, on ``app``, the setting it started with and the name of its own account.

    Called once by ``create_app``. From then on this app's requests are answered by that provider or by
    nobody: an environment that changes under a running server can neither bring the header rule back
    nor name another function. ``own_account`` is the store's own owner (the account that holds the
    shared answer cache and the team's daily count): no provider answer makes a person that account.
    """
    app.state.drill_identity = spec()
    app.state.drill_own_account = frozenset({LOCAL, (own_account or "").strip().lower()} - {""})


def _pinned(request: Request) -> str:
    """The setting the app answering ``request`` started with ("" for the header rule)."""
    app = request.scope.get("app")
    return getattr(getattr(app, "state", None), "drill_identity", "") or ""


def behind_login_for(request: Request) -> bool:
    """:func:`behind_login`, and also true for an app that started with a provider whatever the setting says now."""
    return behind_login() or bool(_pinned(request))


def behind_login() -> bool:
    """Do people sign in before the server believes who they are? Always in a Databricks App; with a provider
    named in ``DRILL_IDENTITY``; elsewhere only if ``DRILL_TRUST_USER_HEADER=1`` (a login proxy of your own)."""
    return bool(os.getenv("DATABRICKS_APP_NAME", "").strip()) or os.getenv("DRILL_TRUST_USER_HEADER", "") == "1" or bool(spec())


def _ask(request: Request) -> str:
    text, pinned = spec(), _pinned(request)
    if not text and not pinned:
        named: Any = header_identity(request)
        return named.strip().lower() if isinstance(named, str) else ""
    provider = _loaded.get(text) if text == pinned else None
    if provider is None:  # the setting changed after the server started: refuse, never import on a request
        log.error("DRILL_IDENTITY is not what the server started with; refusing requests until it is put back or the server restarts.")
        return ""
    try:
        named = provider(request)
    except SignedOut:
        return ""
    except Exception as exc:  # noqa: BLE001 - a broken check is a refusal, never a pass
        log.warning("The sign-in check failed (%s); the request counts as signed out.", type(exc).__name__)
        return ""
    if isinstance(named, Identity):
        named = named.key
    if inspect.isawaitable(named):
        if inspect.iscoroutine(named):
            named.close()  # never waited for: an async provider names nobody
        return ""
    key = named.strip().lower() if isinstance(named, str) else ""
    if not key:
        return ""
    if len(key) > KEY_MAX or not key.isprintable():
        log.warning("The sign-in check gave a key that cannot be saved (too long, or with a control character); the request counts as signed out.")
        return ""
    own = getattr(getattr(request.scope.get("app"), "state", None), "drill_own_account", frozenset({LOCAL}))
    if key in own:
        log.warning("The sign-in check gave the name of the app's own account; the request counts as signed out.")
        return ""
    return key


def who_is_asking(request: Request) -> str:
    """The key of whoever sent this request, trimmed and lowercased, or ``""`` for nobody.

    This is the one function that decides it. The provider is asked once per request; the answer
    is kept for the rest of it in the request's own scope, which belongs to this one request. (Not in
    ``request.state``: that starts from a state the web server holds for every request.)
    """
    kept = request.scope.get(_KEPT)
    if not isinstance(kept, str):
        kept = request.scope[_KEPT] = _ask(request)
    return kept


_KEPT = "drill.who"


def short_id(key: str) -> str:
    """The short id a person's key goes by on the page and on the leaderboard, so no email reaches anyone else's page."""
    return hashlib.sha1(key.encode("utf-8"), usedforsecurity=False).hexdigest()[:16]  # a short id, not a secret


def user_id(request: Request) -> str:
    """The id the page saves progress under. ``local`` when the request names nobody, else a short hash of the key.

    Not gated on :func:`behind_login`, as before this file existed: the page only ever uses it to name
    a document inside the rows :func:`owner_for` picked, so a header sent to a home server changes a
    document's name and nobody's rows.
    """
    who = who_is_asking(request)
    return short_id(who) if who else "local"


def signed_in(request: Request) -> bool:
    """Does this request say who is asking? Always true without a login (everyone is the computer's owner)."""
    return not behind_login_for(request) or bool(who_is_asking(request))


def owner_for(request: Request, default: str) -> str:
    """Whose rows this request reads and writes: the signed-in person behind a login, else ``default``.

    Behind a login, a request that says nobody is refused (401): ``default`` there is the app's own account,
    which holds the team's daily count and the shared answer cache, and no learner may act as it.
    """
    if not behind_login_for(request):
        return default
    who = who_is_asking(request)
    if not who:
        raise HTTPException(401, SIGNED_OUT)
    return who


def auth_note() -> dict | None:
    """What /api/health tells the page about signing in, or ``None`` when there is nothing to tell.

    Only a provider that carries an ``auth`` dict has a note. Its presence means "send a token
    with every /api request"; ``settings`` are passed to the page's sign-in helper as they are, so
    the page never learns which identity provider is behind them. Public values only.
    """
    provider = _loaded.get(spec()) if spec() else None
    note = getattr(provider, "auth", None)
    if not isinstance(note, dict):
        return None
    return {"kind": "token", "settings": dict(note)}
