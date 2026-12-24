"""Who is asking (drill.server.identity): the header rule stays exactly as it was, and a sign-in
provider of someone's own can take its place through ``DRILL_IDENTITY``.

The provider here is a fake one (tests/fake_signin.py), named the way a real one is. A downstream
copy plugs its own token check into the same three places these tests hold still: the provider
contract, the ``auth`` note in /api/health, and the page's ``apiFetch`` with its ``drillAuth``
helper. A change that breaks one of them fails here first.
"""
from __future__ import annotations

import logging
import re
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from starlette.applications import Starlette
from starlette.requests import Request
from starlette.routing import Mount

from drill.content.build import BLUEPRINT, PAGE_PARTS, page_source
from drill.server import identity
from drill.server.api import create_app
from drill.server.bank import Bank
from drill.server.router import ModelRouter
from drill.server.store import DocStore
from test_page_safety import run_backends

SAM_ID, KIM_ID = "9388e68e4617512c", "bb081606b6677351"  # sha1(email)[:16]: progress is saved under these, so they never change
SIGNED_OUT = {"code": "signed_out", "text": "You're not signed in. Reload the page to sign in again."}
HEALTH_KEYS = {"ok", "ai", "user", "models", "store", "store_fallback", "owner", "lessons", "retrieval", "team", "app", "deck", "deck_feedback", "decks"}
SETTINGS = ("DATABRICKS_APP_NAME", "DRILL_TRUST_USER_HEADER", "DRILL_USER_HEADER", "DRILL_IDENTITY")


def token(name: str) -> dict:
    return {"Authorization": f"Bearer tok-{name}"}


@pytest.fixture(scope="module")
def bank() -> Bank:
    return Bank.load()


@pytest.fixture
def store(tmp_path) -> DocStore:
    return DocStore(f"sqlite:///{tmp_path / 'drill.db'}")


@pytest.fixture
def serve(store, bank, monkeypatch):
    """Start the server with the given settings and no others: ``serve(DRILL_IDENTITY="fake_signin:who")``."""
    monkeypatch.syspath_prepend(str(Path(__file__).parent))  # where fake_signin.py is

    def start(with_mcp: bool = False, **env) -> TestClient:
        for name in SETTINGS:
            monkeypatch.delenv(name, raising=False)
        for name, value in env.items():
            monkeypatch.setenv(name, value)
        return TestClient(create_app(store=store, router=ModelRouter(None, None, store), bank=bank, with_mcp=with_mcp))

    return start


# -- with no provider named, nothing changed ----------------------------------------------------

def test_on_your_own_computer_everyone_is_still_the_owner(serve, store):
    client = serve()
    health = client.get("/api/health").json()
    assert set(health) == HEALTH_KEYS, "no new key by default: 'auth' appears only when a provider asks for a token"
    assert (health["user"], health["owner"], health["app"]) == ("local", store.owner, False)
    assert client.get("/api/me").json() == {"id": "local"}
    assert client.put("/api/docs/progress", json={"a": 1}).status_code == 200
    assert store.for_owner(store.owner).get("progress") == {"a": 1}
    # A header is not believed here: the rows stay the owner's. (It still names the page's id, as it always did.)
    named = client.get("/api/health", headers={"x-forwarded-email": "sam@example.com"}).json()
    assert (named["owner"], named["user"]) == (store.owner, SAM_ID)


@pytest.mark.parametrize("env", [{"DATABRICKS_APP_NAME": "daily-drill"}, {"DRILL_TRUST_USER_HEADER": "1"}], ids=["app", "own_proxy"])
def test_behind_a_login_the_header_names_the_person_and_the_saved_keys_are_the_old_ones(serve, store, env):
    client = serve(**env)
    sam, kim = {"x-forwarded-email": " Sam@Example.com "}, {"x-forwarded-email": "kim@example.com"}
    health = client.get("/api/health", headers=sam).json()
    assert set(health) == HEALTH_KEYS
    assert (health["owner"], health["user"], health["app"]) == ("sam@example.com", SAM_ID, True)
    assert client.get("/api/me", headers=kim).json() == {"id": KIM_ID}
    assert client.put("/api/docs/progress", json={"who": "sam"}, headers=sam).status_code == 200
    assert client.put("/api/docs/progress", json={"who": "kim"}, headers=kim).status_code == 200
    assert store.for_owner("sam@example.com").get("progress") == {"who": "sam"}
    assert store.for_owner("kim@example.com").get("progress") == {"who": "kim"}
    assert client.put("/api/board", json={}, headers=sam).status_code in (200, 400)
    assert client.get("/api/board", headers=sam).json()["me"] == SAM_ID
    nobody = client.get("/api/health").json()
    assert nobody["owner"] is None and nobody["user"] == "local"
    refused = client.get("/api/docs/progress")
    assert refused.status_code == 401 and refused.json() == {"detail": SIGNED_OUT}


def test_another_header_can_be_named(serve):
    client = serve(DRILL_TRUST_USER_HEADER="1", DRILL_USER_HEADER="x-person")
    assert client.get("/api/health", headers={"x-person": "sam@example.com"}).json()["owner"] == "sam@example.com"
    assert client.get("/api/health", headers={"x-forwarded-email": "sam@example.com"}).json()["owner"] is None


# -- a provider of your own (the fake one) ------------------------------------------------------

FAKE = {"DRILL_IDENTITY": "fake_signin:who"}


def test_health_answers_without_a_token_and_says_one_is_needed(serve):
    client = serve(**FAKE)
    health = client.get("/api/health")
    assert health.status_code == 200, "the page reads this before anyone has signed in, and the deck asks with no token"
    body = health.json()
    assert set(body) == HEALTH_KEYS | {"auth"}
    assert body["auth"] == {"kind": "token", "settings": {"audience": "daily-drill-test", "sign_in_at": "https://login.example/start"}}
    assert (body["owner"], body["user"], body["app"]) == (None, "local", True), "nothing personal for a request that names nobody"
    assert client.get("/api/me").json() == {"id": "local"}
    assert client.get("/").status_code == 200 and client.get("/blueprint.html").status_code == 200, "the pages themselves need no token"


def test_two_people_with_tokens_get_their_own_rows_under_the_same_keys_as_before(serve, store):
    client = serve(**FAKE)
    sam, kim = client.get("/api/health", headers=token("sam")).json(), client.get("/api/health", headers=token("kim")).json()
    # The provider answered "Sam@Example.com " and an Identity: both become the trimmed, lowercased key the header rule gave.
    assert (sam["owner"], sam["user"]) == ("sam@example.com", SAM_ID)
    assert (kim["owner"], kim["user"]) == ("kim@example.com", KIM_ID)
    assert client.put("/api/docs/progress", json={"who": "sam"}, headers=token("sam")).status_code == 200
    assert client.put("/api/docs/study/one", json={"who": "kim"}, headers=token("kim")).status_code == 200
    assert client.get("/api/docs/progress", headers=token("sam")).json() == {"exists": True, "data": {"who": "sam"}}
    assert client.get("/api/docs/progress", headers=token("kim")).json()["exists"] is False
    assert [d["id"] for d in client.get("/api/collections/study", headers=token("kim")).json()["docs"]] == ["one"]
    assert client.get("/api/collections/study", headers=token("sam")).json()["docs"] == []
    assert store.for_owner("sam@example.com").get("progress") == {"who": "sam"}
    assert store.for_owner(store.owner).get("progress") is None, "nothing was saved as the app's own account"
    assert client.get("/api/board", headers=token("kim")).json()["me"] == KIM_ID


CALLS = {
    "ask": lambda c, h: c.post("/api/ask", json={"prompt": "hi"}, headers=h),
    "served": lambda c, h: c.post("/api/served", json={"trace": {"feature": "ask_lesson"}, "answer": "a", "model": "m"}, headers=h),
    "feedback": lambda c, h: c.post("/api/feedback", json={"request": "r", "name": "helpful", "value": True}, headers=h),
    "blueprint": lambda c, h: c.post("/api/blueprint", json={"action": "finished", "visit": "v", "seen": 1}, headers=h),
    "deck": lambda c, h: c.post("/api/deck", json={"action": "opened", "visit": "v"}, headers=h),
    "get_doc": lambda c, h: c.get("/api/docs/progress", headers=h),
    "put_doc": lambda c, h: c.put("/api/docs/progress", json={"a": 1}, headers=h),
    "patch_doc": lambda c, h: c.patch("/api/docs/progress", json={"a": 1}, headers=h),
    "delete_doc": lambda c, h: c.delete("/api/docs/progress", headers=h),
    "collections": lambda c, h: c.get("/api/collections/study", headers=h),
    "board": lambda c, h: c.get("/api/board", headers=h),
    "board_put": lambda c, h: c.put("/api/board", json={}, headers=h),
    "board_leave": lambda c, h: c.delete("/api/board", headers=h),
}
REFUSED = {
    "no_token": {},
    "wrong_token": {"Authorization": "Bearer tok-nobody"},
    "not_a_bearer": {"Authorization": "Basic tok-sam"},
    "the_old_header_alone": {"x-forwarded-email": "sam@example.com"},
    "a_check_that_breaks": {"Authorization": "Bearer tok-broken"},
}


@pytest.mark.parametrize("call", CALLS.values(), ids=CALLS.keys())
@pytest.mark.parametrize("headers", REFUSED.values(), ids=REFUSED.keys())
def test_every_personal_route_refuses_a_request_the_provider_does_not_name(serve, store, call, headers):
    client = serve(**FAKE)
    res = call(client, headers)
    assert res.status_code == 401 and res.json() == {"detail": SIGNED_OUT}, res.text
    assert store.for_owner(store.owner).get("progress") is None and store.for_owner("sam@example.com").get("progress") is None


def test_a_check_that_breaks_is_a_refusal_and_the_token_is_never_logged(serve, caplog):
    client = serve(**FAKE)
    with caplog.at_level(logging.DEBUG):
        health = client.get("/api/health", headers=token("broken"))
        assert client.get("/api/docs/progress", headers=token("sam")).status_code == 200
    assert health.status_code == 200 and health.json()["owner"] is None
    assert "RuntimeError" in caplog.text, "the kind of failure is logged"
    assert "tok-" not in caplog.text and "sam@example.com" not in caplog.text.lower(), "never a token or who was asking"


def test_the_provider_is_asked_once_for_each_request(serve):
    import fake_signin

    client = serve(**FAKE)
    fake_signin.calls.clear()
    client.get("/api/health", headers=token("sam"))  # health asks who three ways: user, signed in, owner
    assert fake_signin.calls == ["/api/health"]


def test_a_provider_with_no_note_adds_nothing_to_health(serve):
    client = serve(DRILL_IDENTITY="fake_signin:quiet")
    body = client.get("/api/health", headers={"x-test-person": "sam@example.com"}).json()
    assert set(body) == HEALTH_KEYS and body["owner"] == "sam@example.com" and body["app"] is True


def test_an_answer_that_is_not_a_person_counts_as_nobody(serve):
    client = serve(DRILL_IDENTITY="fake_signin:lying")
    assert client.get("/api/docs/progress").status_code == 401


@pytest.mark.parametrize("spec", [
    "fake_signin",                    # no function named
    "fake_signin:who:who",
    "fake_signin:who()",
    "fake_signin:who.auth",
    "fake_signin.who",
    "os:system; rm",
    "../fake_signin:who",
    "fake signin:who",
    "no_such_package_anywhere:who",   # cannot be imported
    "fake_signin:nobody_here",        # no such name
    "fake_signin:not_a_function",
    "fake_signin:bad_note",           # its auth note is not plain data
    "fake_signin:slow",               # an async function: it would never be waited for
], ids=lambda s: s)
def test_a_provider_that_cannot_be_used_stops_the_server_when_it_starts(serve, spec):
    with pytest.raises(identity.IdentityError) as stopped:
        serve(DRILL_IDENTITY=spec)
    assert "DRILL_IDENTITY" in str(stopped.value) or "auth" in str(stopped.value)


def test_a_setting_that_changes_after_the_start_refuses_everyone(serve, monkeypatch):
    client = serve(**FAKE)
    monkeypatch.setenv("DRILL_IDENTITY", "fake_signin:never_loaded")
    assert client.get("/api/docs/progress", headers=token("sam")).status_code == 401, "nothing is imported on a request"
    assert client.get("/api/health", headers=token("sam")).json()["owner"] is None


def test_a_setting_that_is_taken_away_after_the_start_does_not_open_the_server(serve, store, monkeypatch):
    """The server started with a provider. If the setting then disappears, the header rule must not come
    back, and nobody may become the app's own account by sending no token at all."""
    client = serve(**FAKE)
    monkeypatch.delenv("DRILL_IDENTITY")
    assert client.put("/api/docs/progress", json={"a": 1}).status_code == 401
    assert client.put("/api/docs/progress", json={"a": 1}, headers=token("sam")).status_code == 401
    assert store.for_owner(store.owner).get("progress") is None, "nothing was saved as the app's own account"
    assert client.get("/api/health").json()["owner"] is None
    monkeypatch.setenv("DRILL_TRUST_USER_HEADER", "1")
    spoofed = client.get("/api/docs/progress", headers={"x-forwarded-email": "sam@example.com"})
    assert spoofed.status_code == 401, "the old header is never believed by a server that started with a provider"
    monkeypatch.setenv("DRILL_IDENTITY", "fake_signin:who")
    assert client.get("/api/docs/progress", headers=token("sam")).status_code == 200, "the setting it started with works again"


def test_a_setting_that_appears_after_the_start_is_not_loaded(serve, store):
    """Another test (or an earlier start in the same process) loaded the fake provider. A server that
    started without one must not pick it up from the environment on a request."""
    serve(**FAKE)
    client = serve()
    import os
    os.environ["DRILL_IDENTITY"] = "fake_signin:who"  # serve()'s monkeypatch puts it back
    try:
        assert client.get("/api/docs/progress", headers=token("sam")).status_code == 401
    finally:
        os.environ.pop("DRILL_IDENTITY", None)


def raw_request(app, shared: dict, name: str) -> Request:
    return Request({"type": "http", "method": "GET", "path": "/api/me", "query_string": b"", "scheme": "http",
                    "server": ("testserver", 80), "app": app, "state": shared,
                    "headers": [(b"authorization", f"Bearer tok-{name}".encode())]})


def test_one_request_never_answers_for_another_when_a_server_shares_its_state(serve):
    """The answer is kept for the rest of the request. It is kept on the request itself, never in the
    state a web server may hand to every request alike, where the first person would answer for everyone."""
    app, shared = serve(**FAKE).app, {}
    assert identity.who_is_asking(raw_request(app, shared, "sam")) == "sam@example.com"
    assert identity.who_is_asking(raw_request(app, shared, "kim")) == "kim@example.com"
    assert identity.who_is_asking(raw_request(app, shared, "nobody")) == ""


@pytest.mark.parametrize("owner, claimed", [("", "local"), ("", " LOCAL "), ("App@Example.com", "app@example.com")],
                         ids=["local", "local_any_case", "the_owner_setting"])
def test_no_provider_answer_makes_someone_the_apps_own_account(serve, bank, tmp_path, monkeypatch, owner, claimed):
    """The app's own account holds the shared answer cache and the team's daily count. A provider that
    answers with that account's name (say, from a name people choose themselves) names nobody."""
    for name in SETTINGS:
        monkeypatch.delenv(name, raising=False)
    monkeypatch.setenv("DRILL_IDENTITY", "fake_signin:quiet")
    monkeypatch.syspath_prepend(str(Path(__file__).parent))
    own = DocStore(f"sqlite:///{tmp_path / 'own.db'}", owner=owner or None)
    client = TestClient(create_app(store=own, router=ModelRouter(None, None, own), bank=bank, with_mcp=False))
    person = {"x-test-person": claimed}
    assert client.put("/api/docs/progress", json={"a": 1}, headers=person).status_code == 401
    assert own.get("progress") is None
    health = client.get("/api/health", headers=person).json()
    assert (health["owner"], health["user"]) == (None, "local")
    assert client.put("/api/docs/progress", json={"a": 1}, headers={"x-test-person": "sam@example.com"}).status_code == 200


def test_a_key_too_long_to_save_counts_as_nobody(serve):
    client = serve(DRILL_IDENTITY="fake_signin:quiet")
    assert client.get("/api/docs/progress", headers={"x-test-person": "a" * 310 + "@example.com"}).status_code == 401
    assert client.get("/api/docs/progress", headers={"x-test-person": "a" * 300 + "@example.com"}).status_code == 200


def test_the_setting_is_one_line_and_nothing_after_it(monkeypatch):
    monkeypatch.syspath_prepend(str(Path(__file__).parent))
    assert identity.load("fake_signin:who").__name__ == "who"
    with pytest.raises(identity.IdentityError):
        identity.load("fake_signin:who\n")


def test_with_a_provider_there_is_no_mcp_door(serve):
    assert not any(isinstance(r, Mount) for r in serve(with_mcp=True, **FAKE).app.routes), "the MCP door cannot tell people apart"
    assert identity.behind_login()


# -- under a path prefix -----------------------------------------------------------------------

def page_paths() -> list[str]:
    backends = (PAGE_PARTS / "backends.js").read_text(encoding="utf-8")
    return sorted(set(re.findall(r'apiFetch\("(api/[a-z]+)', backends + page_source())))


def test_the_pages_name_the_server_by_relative_paths_only():
    """A path that starts with a slash goes to the top of the site, which is another app when this one is
    served under a prefix. So every request and link in the pages is relative to the page's own address."""
    blueprint = BLUEPRINT.read_text(encoding="utf-8")
    for name, text in (("page.html and its parts", page_source()), ("blueprint.html", blueprint)):
        assert not re.findall(r"""["'`]/api/""", text), f"{name}: write api/..., with no slash in front"
        assert not re.findall(r"""(?:href|src|action)=["']/(?!/)|url\(["']?/(?!/)""", text), f"{name}: a link or picture starts at the site's top"
    assert page_paths() == ["api/ask", "api/board", "api/collections", "api/docs", "api/health", "api/me"]
    assert "fetch('api/health'" in blueprint and "fetch('api/blueprint'" in blueprint
    code = re.sub(r"^\s*//.*$", "", (PAGE_PARTS / "backends.js").read_text(encoding="utf-8"), flags=re.M)
    # One helper stands apart: on claude.ai, where nobody signs in, the page looks for a file published beside it.
    beside = re.search(r"^async function fileBeside\(.*?^\}\n", code, flags=re.M | re.S)[0]
    assert "api/" not in beside and beside.count("fetch(name, ") == beside.count("fetch(") == 2
    assert [ln for ln in page_source().replace(beside, "").splitlines() if "fileBeside(" in ln] == [
        '  if (window.claude && !deckOn) fileBeside("deck.html").then(there => { if (there) deckFound(); });'], "used only there"
    code = code.replace(beside, "")
    assert len(re.findall(r"(?<![A-Za-z])fetch\(", code)) == 3, \
        "only the wrapper calls fetch: once plain, once with a token, and once to ask api/health who signed in"
    assert code.count('fetch("api/health"') == 1, "the wrapper's own request names its path outright"


def test_the_whole_app_works_under_a_prefix(store, bank, monkeypatch):
    for name in SETTINGS:
        monkeypatch.delenv(name, raising=False)
    inner = create_app(store=store, router=ModelRouter(None, None, store), bank=bank, with_mcp=False)
    client = TestClient(Starlette(routes=[Mount("/drill", app=inner)]), base_url="http://testserver")
    page = client.get("/drill/")
    assert page.status_code == 200
    # What the browser would ask for: each relative path the page uses, joined to the page's address.
    for path in page_paths():
        url = "/drill/" + path + {"api/docs": "/progress", "api/collections": "/study"}.get(path, "")
        assert client.get(url).status_code == (405 if path == "api/ask" else 200), url  # the tutor takes a POST: the route is there
    assert client.get("/api/health").status_code == 404, "nothing answers at the top of the site"
    art = re.search(r'url\("(art/[0-9a-f]{64}\.webp)"\)', page.text)
    assert art and client.get("/drill/" + art[1]).status_code == 200
    for other in ("blueprint.html", "the-watch.html") + (("deck.html",) if bank.deck is not None else ()):
        assert client.get("/drill/" + other).status_code == 200, other
    assert client.post("/drill/api/blueprint", json={"action": "finished", "visit": "v", "seen": 1}).json() == {"ok": True}
    # The address without its last slash is sent on to the one with it, so relative paths resolve under the prefix.
    bare = client.get("/drill", follow_redirects=False)
    assert bare.status_code in (307, 308) and bare.headers["location"].endswith("/drill/")
    # The size limits still apply: they match the path the routes see, not the one with the prefix.
    big = client.put("/drill/api/board", content=b"x" * 9000, headers={"Content-Type": "application/json"})
    assert big.status_code == 413


# -- the page's side: apiFetch and the sign-in helper (run in node) ------------------------------

HEALTH = '{ ok: true, ai: false, store: "sqlite", store_fallback: false, app: true, team: false, user: "local", owner: null }'
RECORD = """
const sent = [], tokens = ["first", "second", "third"], log = [];
const reply = (status, body) => ({ ok: status < 400, status, json: async () => body });
const bearer = init => ((init && init.headers) || {}).Authorization || null;
"""


def test_with_no_helper_every_request_is_the_plain_fetch_it_was():
    got = run_backends(RECORD + f"""
      answer = async (...args) => {{ sent.push(args); return reply(200, args[0] === "api/health" ? {HEALTH} : {{ exists: false, data: null }}); }};
      const b = await localBackend();
      await b.db.doc("progress").get();
      setInterval = () => 0;
      return {{ sent, auth: auth === null, user: await b.user.id() }};""")
    assert got["sent"][0] == ["api/health", {"cache": "no-store"}]
    assert got["sent"][1] == ["api/docs/progress", {"method": "GET", "headers": {"Content-Type": "application/json"}}]
    assert len(got["sent"]) == 2 and got["auth"] and got["user"] == "local"


def test_a_server_that_wants_a_token_and_a_page_with_no_helper_still_behaves_as_before():
    got = run_backends(RECORD + f"""
      console.warn = text => log.push(text);
      answer = async (...args) => {{ sent.push(args); return reply(200, {{ ...{HEALTH}, auth: {{ kind: "token", settings: {{}} }} }}); }};
      const b = await localBackend();
      return {{ sent, log, local: b.local }};""")
    assert got["sent"] == [["api/health", {"cache": "no-store"}]] and got["local"] is True
    assert len(got["log"]) == 1 and "sign-in helper" in got["log"][0]


def test_with_a_helper_the_page_signs_in_first_and_sends_the_token_with_every_request():
    got = run_backends(RECORD + f"""
      globalThis.drillAuth = {{
        start: async settings => {{ log.push(["start", settings]); }},
        token: async () => "first",
        signIn: async () => {{ log.push(["signIn"]); }},
      }};
      answer = async (path, init) => {{
        sent.push([path, bearer(init), init.cache || init.method]);
        if (path === "api/health") return reply(200, {{ ...{HEALTH}, auth: {{ kind: "token", settings: {{ audience: "x" }} }}, ...(bearer(init) ? {{ user: "9388e68e4617512c", owner: "sam@example.com" }} : {{}}) }});
        return reply(200, {{ exists: true, data: {{ a: 1 }} }});
      }};
      const b = await localBackend();
      await b.db.doc("progress").set({{ a: 1 }});
      await b.feedback({{ request: "r" }});
      return {{ sent, log, user: await b.user.id() }};""")
    assert got["log"] == [["start", {"audience": "x"}]], "the helper gets the server's settings once, and nobody is sent to sign in twice"
    assert got["sent"] == [
        ["api/health", None, "no-store"],              # the first look, before anyone signed in
        ["api/health", "Bearer first", "no-store"],    # again as the person: this answer names them
        ["api/docs/progress", "Bearer first", "PUT"],
        ["api/feedback", "Bearer first", "POST"],
    ]
    assert got["user"] == "9388e68e4617512c", "progress is saved under the signed-in person's id, not 'local'"


def test_a_refused_request_signs_in_once_and_is_sent_once_more_never_in_a_loop():
    got = run_backends(RECORD + f"""
      let n = 0, always401 = false;
      globalThis.drillAuth = {{ token: async () => tokens[n], signIn: async () => {{ log.push("signIn"); n += 1; }} }};
      answer = async (path, init) => {{
        sent.push([path, bearer(init)]);
        if (path === "api/health") return reply(200, {{ ...{HEALTH}, auth: {{ kind: "token" }}, owner: "sam@example.com", user: "u" }});
        if (always401 || bearer(init) === "Bearer first") return reply(401, {{ detail: {{ code: "signed_out", text: "You're not signed in." }} }});
        return reply(200, {{ exists: false, data: null }});
      }};
      const b = await localBackend();
      // Two requests refused at the same moment share one sign-in; each is sent once more, with the new token.
      const before = sent.length;
      await Promise.all([b.db.doc("a").get(), b.db.doc("b").get()]);
      const retried = sent.slice(before), shared = log.length;
      // Now the server refuses whatever comes: one more sign-in, one more try, and the refusal goes back to the page.
      always401 = true;
      const mark = sent.length;
      let failure = null;
      try {{ await b.db.doc("progress").get(); }} catch (e) {{ failure = {{ code: e.code, server: e.server }}; }}
      const second = {{ sends: sent.length - mark, signIns: log.length - shared }};
      // That sign-in did not help, so the next refusals are not answered with another one: no loop, no stream of pop-ups.
      const mark3 = sent.length, signIns3 = log.length;
      await Promise.allSettled([b.db.doc("a").get(), b.db.doc("b").get(), b.db.doc("c").get()]);
      return {{ retried, shared, second, failure, later: {{ sends: sent.length - mark3, signIns: log.length - signIns3 }} }};""")
    # Between the sign-in and the second try, the page asks the server once who is signed in now.
    assert sorted(got["retried"]) == sorted([["api/docs/a", "Bearer first"], ["api/docs/b", "Bearer first"],
                                             ["api/health", "Bearer second"],
                                             ["api/docs/a", "Bearer second"], ["api/docs/b", "Bearer second"]])
    assert got["shared"] == 1
    assert got["second"] == {"sends": 3, "signIns": 1}, "the request is sent twice at most, with one look at who signed in"
    assert got["failure"] == {"code": "signed_out", "server": True}, "a second refusal goes back to the page as 'not signed in'"
    assert got["later"] == {"sends": 3, "signIns": 0}, "a sign-in that did not help is not tried again straight away"


def test_a_different_person_signing_in_part_way_through_gets_nothing_sent_again():
    """The page holds the first person's progress and document names. If the sign-in after a refusal
    comes back as someone else, sending the waiting save with their token would write the first
    person's work into the second person's rows. So nothing is sent again, and the page stays signed
    out until it is reloaded."""
    got = run_backends(RECORD + f"""
      let n = 0;
      const who = {{ "Bearer first": ["sam@example.com", "u-sam"], "Bearer second": ["kim@example.com", "u-kim"] }};
      globalThis.drillAuth = {{ token: async () => tokens[n], signIn: async () => {{ log.push("signIn"); n += 1; }} }};
      let expired = false;
      answer = async (path, init) => {{
        sent.push([path, bearer(init), init && init.method || "GET"]);
        if (path === "api/health") {{
          const [owner, user] = who[bearer(init)] || [null, "local"];
          return reply(200, {{ ...{HEALTH}, auth: {{ kind: "token" }}, owner, user }});
        }}
        if (!bearer(init) || (expired && bearer(init) === "Bearer first")) return reply(401, {{ detail: {{ code: "signed_out", text: "You're not signed in." }} }});
        return reply(200, {{ ok: true }});
      }};
      const b = await localBackend();
      const started = await b.user.id();
      expired = true;  // Sam's token runs out; the sign-in that follows is Kim's
      const mark = sent.length;
      let failure = null;
      try {{ await b.db.doc("data/users/u-sam/progress").set({{ solved: {{ a: 1 }} }}); }} catch (e) {{ failure = e.code; }}
      const after = sent.slice(mark);
      // From here on the page sends no token at all, so every personal request is refused until a reload.
      const mark2 = sent.length;
      await Promise.allSettled([b.db.doc("data/users/u-sam/progress").set({{}}), b.board.save({{}})]);
      return {{ started, failure, after, later: sent.slice(mark2), signIns: log.length, auth: auth === null }};""")
    assert got["started"] == "u-sam"
    assert got["after"] == [["api/docs/data/users/u-sam/progress", "Bearer first", "PUT"], ["api/health", "Bearer second", "GET"]], \
        "the save is never sent with the second person's token"
    assert got["failure"] == "signed_out" and got["signIns"] == 1 and got["auth"]
    assert all(token is None for _path, token, _method in got["later"]) and len(got["later"]) == 2


STORAGE = """
const kept = {};
globalThis.sessionStorage = { getItem: k => (k in kept ? kept[k] : null), setItem: (k, v) => { kept[k] = String(v); }, removeItem: k => { delete kept[k]; } };
"""


def test_a_sign_in_that_leaves_the_page_and_comes_back_refused_does_not_go_round_again():
    """A helper may sign in by sending the browser to the identity provider and back, which loads the page
    again. If the server still refuses the token it comes back with, a page that signed in on every load
    would go round for ever. The page remembers when it last started a sign-in (a time, in this tab) and
    does not start another one straight away. Later it may."""
    got = run_backends(RECORD + STORAGE + f"""
      let now = 1000000; Date.now = () => now;
      globalThis.drillAuth = {{ token: async () => "refused", signIn: async () => {{ log.push("signIn"); }} }};
      answer = async (path, init) => {{
        sent.push([path, bearer(init)]);
        if (path === "api/health") return reply(200, {{ ...{HEALTH}, auth: {{ kind: "token" }} }});   // owner: null, the token is refused
        return reply(401, {{ detail: {{ code: "signed_out", text: "You're not signed in." }} }});
      }};
      const loads = [];
      for (let i = 0; i < 4; i++) {{           // the page loads four times in a row, as a redirect loop would
        auth = null; signingIn = null; now += 1500;
        const b = await localBackend();
        await b.db.doc("progress").get().catch(() => {{}});
        loads.push(log.length);
      }}
      now += 60000;                             // a minute later, a refused request may start a sign-in again
      await (await localBackend()).db.doc("progress").get().catch(() => {{}});
      return {{ loads, later: log.length, kept: Object.values(kept) }};""")
    assert got["loads"] == [1, 1, 1, 1], "one sign-in, not one for every load"
    assert got["later"] == 2
    assert all(re.fullmatch(r"\d+", value) for value in got["kept"]), "only a time is kept in the tab, never a token"


def test_a_sign_in_that_worked_is_forgotten_so_the_next_one_is_not_held_back():
    got = run_backends(RECORD + STORAGE + f"""
      let docs = 0;
      globalThis.drillAuth = {{ token: async () => "first", signIn: async () => {{ log.push("signIn"); }} }};
      answer = async (path, init) => {{
        if (path === "api/health") return reply(200, {{ ...{HEALTH}, auth: {{ kind: "token" }}, owner: "sam@example.com", user: "u" }});
        docs += 1;                                  // the first and the third request find the token run out
        return docs === 1 || docs === 3 ? reply(401, {{ detail: {{ code: "signed_out", text: "no" }} }}) : reply(200, {{ exists: false, data: null }});
      }};
      const b = await localBackend();
      await b.db.doc("progress").get();             // refused, signed in, fine
      const after = Object.keys(kept).length;
      await b.db.doc("progress").get();             // refused again a moment later: this signs in again at once
      return {{ signIns: log.length, after, docs }};""")
    assert got == {"signIns": 2, "after": 0, "docs": 4}


def test_a_page_that_starts_with_nobody_signed_in_stays_signed_out_until_it_is_reloaded():
    """The page saves progress under the id the server gave when it started ("local" for nobody). A sign-in
    that only works later on must not save a person's work under that name: the learner reloads instead."""
    got = run_backends(RECORD + STORAGE + f"""
      let now = 1000000, good = false; Date.now = () => now;
      globalThis.drillAuth = {{ token: async () => (good ? "second" : "first"), signIn: async () => {{ log.push("signIn"); }} }};
      answer = async (path, init) => {{
        sent.push([path, bearer(init)]);
        if (path === "api/health") return reply(200, {{ ...{HEALTH}, auth: {{ kind: "token" }} }});   // owner: null
        return bearer(init) === "Bearer second" ? reply(200, {{ exists: false, data: null }}) : reply(401, {{ detail: {{ code: "signed_out", text: "no" }} }});
      }};
      const b = await localBackend();               // one sign-in, which does not help
      const user = await b.user.id(), mark = sent.length;
      now += 60000; good = true;                    // much later the helper could sign the person in
      let failure = null;
      try {{ await b.db.doc("data/users/" + user + "/progress").set({{ a: 1 }}); }} catch (e) {{ failure = e.code; }}
      return {{ user, signIns: log.length, later: sent.slice(mark), failure }};""")
    assert got == {"user": "local", "signIns": 1, "later": [["api/docs/data/users/local/progress", None]], "failure": "signed_out"}


def test_the_blueprint_sends_the_helpers_token_and_never_signs_in_itself():
    """The blueprint page has its own few lines for this (it does not carry apiFetch). They are run here as
    they are written in blueprint.html: with a helper each recorded action carries the token, with none
    the request is the plain one it was, and no sign-in is ever started from this page."""
    blueprint = BLUEPRINT.read_text(encoding="utf-8")
    lines = blueprint.split("  var visit = null, server = null, auth = null;", 1)[1].split("  function startVisit()", 1)[0]
    run = f"""
      const out = {{}};
      for (const [name, health, helper] of [
        ["plain", {HEALTH}, undefined],
        ["helper", {{ ...{HEALTH}, auth: {{ kind: "token", settings: {{ audience: "x" }} }} }}, {{ start: async s => {{ log.push(["start", s]); }}, token: async () => "first", signIn: async () => {{ log.push("signIn"); }} }}],
        ["no_token", {{ ...{HEALTH}, auth: {{ kind: "token" }} }}, {{ token: async () => null, signIn: async () => {{ log.push("signIn"); }} }}],
        ["helper_not_asked_for", {HEALTH}, {{ token: async () => "first", signIn: async () => {{ log.push("signIn"); }} }}],
      ]) {{
        sent.length = 0;
        answer = async (path, init) => {{ sent.push([path, bearer(init), init.method || init.cache]); return reply(path === "api/health" ? 200 : 401, health); }};
        await (async () => {{
          const window = {{ drillAuth: helper }}, history = {{ state: null, replaceState() {{}} }};
          var visit = {{ id: "bp-test", seen: {{}} }}, server = null, auth = null;
          {lines}
          report({{ action: "finished", seen: 1 }});
          await new Promise(done => setTimeout(done, 20));
        }})();
        out[name] = sent.slice();
      }}
      return {{ out, log }};"""
    got = run_backends(RECORD + run)
    plain = [["api/health", None, "no-store"], ["api/blueprint", None, "POST"]]
    assert got["out"] == {
        "plain": plain,
        "helper": [["api/health", None, "no-store"], ["api/blueprint", "Bearer first", "POST"]],
        "no_token": plain,               # the server refuses it (401): the visit is not recorded, and nothing else happens
        "helper_not_asked_for": plain,   # the server's health answer has no "auth": the helper is left alone
    }
    assert got["log"] == [["start", {"audience": "x"}]], "the helper gets the settings; a refusal never starts a sign-in here"


@pytest.mark.parametrize("path", ["https://elsewhere.example/api/docs/x", "//elsewhere.example/api/docs/x", "/api/docs/x",
                                  "api/docs/../../other/x", "api\\\\docs", "apiary/x", ""])
def test_a_request_and_its_token_only_ever_go_to_this_servers_own_api(path):
    """apiFetch adds the person's token, so it only takes a path under api/ beside the page: never a whole
    address, a path from the top of the site, or one that climbs out with '..' into another app on the same site."""
    got = run_backends(RECORD + f"""
      globalThis.drillAuth = {{ token: async () => "first", signIn: async () => {{}} }};
      answer = async (path, init) => {{ sent.push([path, bearer(init)]); return reply(200, {{ ...{HEALTH}, auth: {{ kind: "token" }}, owner: "sam@example.com" }}); }};
      await localBackend();
      const before = sent.length;
      let refused = false;
      try {{ await apiFetch({path!r}, {{}}); }} catch (e) {{ refused = e instanceof TypeError; }}
      auth = null;
      let plain = false;
      try {{ await apiFetch({path!r}, {{}}); }} catch (e) {{ plain = e instanceof TypeError; }}
      return {{ refused, plain, sent: sent.length - before }};""")
    assert got == {"refused": True, "plain": True, "sent": 0}


def test_a_helper_that_fails_never_breaks_the_page():
    got = run_backends(RECORD + f"""
      globalThis.drillAuth = {{ token: async () => {{ throw new Error("no"); }}, signIn: async () => {{ throw new Error("no"); }} }};
      answer = async (path, init) => {{ sent.push([path, bearer(init)]); return reply(200, {{ ...{HEALTH}, auth: {{ kind: "token" }} }}); }};
      const b = await localBackend();
      return {{ sent, local: !!(b && b.local) }};""")
    assert got["local"] and all(header is None for _, header in got["sent"]), "no token, so no header: the server answers 401 and the page says so"


def test_the_token_is_kept_out_of_addresses_storage_and_the_console():
    code = (PAGE_PARTS / "backends.js").read_text(encoding="utf-8")
    wrapper = code.split("let auth = null;", 1)[1].split("async function localBackend()", 1)[0]
    assert "Authorization" in wrapper
    for word in ("localStorage", "console.", "location", "document.cookie", "URL"):
        assert word not in wrapper, word
    # The tab's storage holds one thing: the time a sign-in was last started (a number), so a sign-in that
    # leaves the page and comes back refused is not started again at once.
    assert re.findall(r"sessionStorage\.(\w+)\(([^,)]*)", wrapper) == [("getItem", "SIGN_IN_KEY"), ("setItem", "SIGN_IN_KEY"), ("removeItem", "SIGN_IN_KEY")]
    assert "setItem(SIGN_IN_KEY, String(at))" in wrapper
