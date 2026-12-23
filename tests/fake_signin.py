"""A made-up sign-in provider, for tests/test_identity.py: the shape a real one has, and nothing real in it.

A real provider lives in a package of its own and checks a signed token. This one knows three
tokens by heart. It is named through ``DRILL_IDENTITY=fake_signin:who``, exactly as a real one is.
"""

from __future__ import annotations

from drill.server.identity import Identity, SignedOut

PEOPLE = {"tok-sam": "Sam@Example.com ", "tok-kim": Identity("kim@example.com", "Kim")}
calls: list[str] = []  # one entry per time the server asked, so a test can count


def who(request):
    calls.append(request.url.path)
    scheme, _, token = request.headers.get("authorization", "").partition(" ")
    if scheme.lower() != "bearer" or not token:
        return None  # no token: nobody
    if token == "tok-broken":
        raise RuntimeError("the check itself failed, holding " + token)  # must count as a refusal, and never be logged
    if token not in PEOPLE:
        raise SignedOut("not a token this provider gave out")
    return PEOPLE[token]


# Public settings for the page's sign-in helper, passed on by /api/health as they are.
who.auth = {"audience": "daily-drill-test", "sign_in_at": "https://login.example/start"}


def quiet(request):
    """A provider with no note for the page: for example one that reads a header its own proxy sets."""
    return request.headers.get("x-test-person")


def lying(request):
    return 42  # not a person


not_a_function = "text"


def bad_note(request):
    return None


bad_note.auth = {"when": object()}  # not plain data


async def slow(request):
    """An async function: the server calls a provider plainly, so this would hand back a promise, never a person."""
    return "sam@example.com"
