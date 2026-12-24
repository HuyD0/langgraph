"""Honoured guests: a pack may name a few people the hero greets specially (docs/CONTENT_PACKS.md).

Three things are held here. The list is checked strictly when a pack loads and no problem line repeats a
value. The server tells only the person asking, in /api/health, and nothing about a guest reaches a
page's data, a log line, the store, the leaderboard or another person's answer. The page (page/guest.js,
run by node against stand-ins) checks what it is sent again, writes every word as text, and keeps the
guest's own switch on the device. Every person here is made up, at example.com.
"""

from __future__ import annotations

import datetime
import json
import logging
import re
import shutil
import sqlite3
import subprocess
from pathlib import Path

import pytest
import yaml
from fastapi.testclient import TestClient

from drill.content import build, packs
from drill.content.build import PAGE_PARTS, page_source
from drill.server.api import create_app, guest_preview
from drill.server.bank import Bank
from drill.server.router import ModelRouter
from drill.server.store import DocStore

ROOT = Path(__file__).resolve().parents[1]
EXAMPLE = ROOT / "tests" / "fixtures" / "content-packs" / "example"
GUEST_JS = PAGE_PARTS / "guest.js"
GUEST_CSS = PAGE_PARTS / "guest.css"

# Made-up people. The name is not part of the address, so a search for it finds only a leak of the name.
AVERY = {"who": "Avery.Quill@Example.com ", "name": "Sunbeam", "style": "hearts", "gift": "cheesecake",
         "lines": [{"offer": "A slice of plum tart for you.", "greeting": "Good morning, Sunbeam.", "warm": "Your lesson is ready when you are."}],
         "tap": "I baked a spare one, just in case."}
BLAKE = {"who": "blake.rowan@example.com", "name": "Moonpath", "style": "hearts"}
SECRETS = ("avery.quill", "blake.rowan", "Sunbeam", "Moonpath", "plum tart", "a spare one")
ENV = ("DATABRICKS_APP_NAME", "DRILL_IDENTITY", "DATABRICKS_APP_PORT", "DRILL_TRUST_USER_HEADER", "DRILL_GUEST_PREVIEW", "DRILL_HOST", "DRILL_USER_HEADER", "DRILL_TEAM_SUMMARIES")


def as_avery(value: str = "avery.quill@example.com") -> dict:
    return {"x-forwarded-email": value}


@pytest.fixture
def pack_dir(tmp_path):
    """A copy of the fictional example pack with two made-up guests."""
    dest = tmp_path / "pack"
    shutil.copytree(EXAMPLE, dest)
    manifest = yaml.safe_load((dest / "pack.yaml").read_text(encoding="utf-8"))
    manifest["guests"] = [AVERY, BLAKE]
    (dest / "pack.yaml").write_text(yaml.safe_dump(manifest, allow_unicode=True), encoding="utf-8")
    return dest


@pytest.fixture
def served(pack_dir, tmp_path, monkeypatch):
    """client(env, host) gives a test client of a server that loaded the pack; the store's file is served.db."""
    for name in ENV:
        monkeypatch.delenv(name, raising=False)
    monkeypatch.setenv("DRILL_TRACING", "0")
    monkeypatch.setenv("DRILL_RETRIEVAL", "off")
    monkeypatch.setenv("DRILL_CONTENT_PACKS", str(pack_dir))
    store = DocStore(f"sqlite:///{tmp_path / 'served.db'}")
    bank = Bank.load()

    def client(env: dict | None = None, host: str | None = None) -> TestClient:
        for name, value in (env or {}).items():
            monkeypatch.setenv(name, value)
        return TestClient(create_app(store=store, router=ModelRouter(None, None, store), bank=bank, with_mcp=False, host=host))

    client.bank, client.db = bank, tmp_path / "served.db"
    return client


def checked(value) -> tuple[list[dict], list[str]]:
    problems: list[str] = []
    return packs.check_guests(value, "pack.yaml", problems), problems


# ---------- the list in pack.yaml ----------
def test_a_good_list_loads_with_the_address_trimmed_and_in_lower_case(pack_dir):
    pack = packs.load_pack(pack_dir, drafts=False)
    assert [g["who"] for g in pack.guests] == ["avery.quill@example.com", "blake.rowan@example.com"]
    assert pack.guests[0]["lines"] == AVERY["lines"] and pack.guests[0]["tap"] == AVERY["tap"] and pack.guests[0]["gift"] == "cheesecake"
    assert pack.guests[1] == {"who": "blake.rowan@example.com", "name": "Moonpath", "style": "hearts", "gift": None, "lines": [], "tap": None}
    sent = packs.guest_list([pack])
    assert set(sent) == {"avery.quill@example.com", "blake.rowan@example.com"}
    assert set(sent["avery.quill@example.com"]) == {"name", "style", "gift", "lines", "tap"}, "the address is the key only, never part of what is sent"


def test_a_pack_without_the_key_has_no_guests():
    assert packs.load_pack(EXAMPLE, drafts=False).guests == [] and packs.guest_list([packs.load_pack(EXAMPLE, drafts=False)]) == {}


BAD = {
    "not a list": {"who": "a@example.com"},
    "too many": [{"who": f"p{i}@example.com", "name": "Pat", "style": "hearts"} for i in range(21)],
    "not a mapping": ["avery@example.com"],
    "missing name": [{"who": "a@example.com", "style": "hearts"}],
    "unknown key": [{"who": "a@example.com", "name": "Pat", "style": "hearts", "nmae": "Pat"}],
    "a name used as a key": [{"who": "a@example.com", "name": "Pat", "style": "hearts", "zelda": "hearts"}],
    "name too long": [{"who": "a@example.com", "name": "P" * 41, "style": "hearts"}],
    "name not text": [{"who": "a@example.com", "name": 7, "style": "hearts"}],
    "name empty": [{"who": "a@example.com", "name": "  ", "style": "hearts"}],
    "line break in a name": [{"who": "a@example.com", "name": "Pat\nRow", "style": "hearts"}],
    "hidden direction mark": [{"who": "a@example.com", "name": "Pat\u202egnol", "style": "hearts"}],
    "markup in a name": [{"who": "a@example.com", "name": "<img src=x onerror=alert(1)>", "style": "hearts"}],
    "a tall stack of accents": [{"who": "a@example.com", "name": "P" + "\u0301" * 3, "style": "hearts"}],
    "unknown style": [{"who": "a@example.com", "name": "Pat", "style": "stars"}],
    "unknown gift": [{"who": "a@example.com", "name": "Pat", "style": "hearts", "gift": "pie"}],
    "who is not an address": [{"who": "local", "name": "Pat", "style": "hearts"}],
    "who with a space": [{"who": "a b@example.com", "name": "Pat", "style": "hearts"}],
    "who with two at signs": [{"who": "a@b@example.com", "name": "Pat", "style": "hearts"}],
    "who with a look-alike letter": [{"who": "\uff2dira@example.com", "name": "Pat", "style": "hearts"}],
    "who too long": [{"who": "a" * 250 + "@example.com", "name": "Pat", "style": "hearts"}],
    "the same person twice": [{"who": "a@example.com", "name": "Pat", "style": "hearts"}, {"who": " A@Example.com", "name": "Pat", "style": "hearts"}],
    "lines not a list": [{"who": "a@example.com", "name": "Pat", "style": "hearts", "lines": "Hello."}],
    "too many sets": [{"who": "a@example.com", "name": "Pat", "style": "hearts", "lines": [{"offer": "a", "greeting": "b", "warm": "c"}] * 9}],
    "a set with a missing line": [{"who": "a@example.com", "name": "Pat", "style": "hearts", "lines": [{"offer": "a", "greeting": "b"}]}],
    "a set with an extra line": [{"who": "a@example.com", "name": "Pat", "style": "hearts", "lines": [{"offer": "a", "greeting": "b", "warm": "c", "more": "d"}]}],
    "a line too long": [{"who": "a@example.com", "name": "Pat", "style": "hearts", "lines": [{"offer": "a" * 121, "greeting": "b", "warm": "c"}]}],
    "markup in a line": [{"who": "a@example.com", "name": "Pat", "style": "hearts", "lines": [{"offer": "\"><script>alert(2)</script>", "greeting": "b", "warm": "c"}]}],
    "tap without a gift": [{"who": "a@example.com", "name": "Pat", "style": "hearts", "tap": "Good choice."}],
}


@pytest.mark.parametrize("value", BAD.values(), ids=BAD.keys())
def test_a_bad_list_is_refused_and_no_guest_is_kept(value):
    guests, problems = checked(value)
    assert problems and guests == [], "one bad entry refuses the whole list"
    assert all(p.startswith("pack.yaml: guests") for p in problems), "every problem names the pack file and the place"


def test_no_problem_line_repeats_a_value():
    """A PackError is printed and logged, and these values are a person's address, name and lines."""
    told = ["zelda.okoro", "Zelda", "okoro", "A private line.", "nmae"]
    entry = {"who": "Zelda.Okoro@example.com extra", "name": "Zelda\nOkoro", "style": "Zelda", "gift": "okoro", "nmae": "Zelda", "zelda": "hearts",
             "lines": [{"offer": "A private line." * 20, "greeting": "Zelda", "okoro": "x"}], "tap": "A private line.\u202e"}
    _, problems = checked([entry, {"who": "zelda.okoro@example.com", "name": "Zelda <b>", "style": "hearts"}])
    assert len(problems) >= 6
    text = "\n".join(problems)
    assert not any(word in text for word in told), text


def test_a_bad_list_stops_the_pack_and_the_message_names_the_file(pack_dir):
    manifest = yaml.safe_load((pack_dir / "pack.yaml").read_text(encoding="utf-8"))
    manifest["guests"][0]["sytle"] = "hearts"
    (pack_dir / "pack.yaml").write_text(yaml.safe_dump(manifest), encoding="utf-8")
    with pytest.raises(packs.PackError) as err:
        packs.load_pack(pack_dir, drafts=False)
    assert "pack.yaml: guests[0] has a key that is not one of" in str(err.value) and "sytle" not in str(err.value)
    assert not any(word in str(err.value) for word in SECRETS)


def test_a_printed_pack_and_the_packs_report_hold_no_guest(pack_dir):
    pack = packs.load_pack(pack_dir, drafts=False)
    assert not any(word in repr(pack) for word in SECRETS), "repr(pack) may end up in a log or a failing test's output"
    report = "\n".join(packs.report([pack_dir]))
    assert "2 honoured guests" in report and not any(word in report for word in SECRETS), "a count, never a name"


# ---------- who is told ----------
def test_with_no_login_nobody_is_a_guest_whatever_a_header_claims(served):
    client = served()
    for header in ("x-forwarded-email", "X-Forwarded-Email", "x-forwarded-user", "x-forwarded-preferred-username"):
        answer = client.get("/api/health", headers={header: "avery.quill@example.com"})
        assert answer.status_code == 200 and "guest" not in answer.json(), header


def test_behind_a_login_only_that_person_gets_their_own_object(served):
    client = served({"DRILL_TRUST_USER_HEADER": "1"})
    avery = client.get("/api/health", headers=as_avery()).json()
    assert avery["guest"] == {"name": "Sunbeam", "style": "hearts", "gift": "cheesecake", "lines": AVERY["lines"], "tap": AVERY["tap"]}
    assert "avery.quill" not in json.dumps(avery["guest"]), "the object holds no address"
    assert client.get("/api/health", headers=as_avery("  AVERY.Quill@Example.COM ")).json()["guest"]["name"] == "Sunbeam", "trimmed, lower case"
    blake = client.get("/api/health", headers=as_avery("blake.rowan@example.com")).json()["guest"]
    assert blake == {"name": "Moonpath", "style": "hearts", "gift": None, "lines": [], "tap": None}
    for other in ("kim@example.com", "avery.quil@example.com", "xavery.quill@example.com", "avery.quill@example.com, kim@example.com", "", "   "):
        assert "guest" not in client.get("/api/health", headers=as_avery(other)).json(), other
    assert "guest" not in client.get("/api/health").json(), "a request that says nobody"


def test_with_a_sign_in_provider_only_its_answer_makes_a_guest(served, monkeypatch, caplog):
    """The greeting asks drill.server.identity like every other route, so a header cannot claim to be the guest
    once a provider decides who people are."""
    import fake_signin

    monkeypatch.setitem(fake_signin.PEOPLE, "tok-avery", "Avery.Quill@example.com")
    caplog.set_level(logging.DEBUG)
    client = served({"DRILL_IDENTITY": "fake_signin:who", "DRILL_GUEST_PREVIEW": "avery.quill@example.com"}, host="127.0.0.1")
    bearer = lambda token: {"Authorization": f"Bearer {token}"}  # noqa: E731
    assert client.get("/api/health", headers=bearer("tok-avery")).json()["guest"]["name"] == "Sunbeam"
    for headers in ({}, as_avery(), bearer("tok-nobody"), bearer("tok-broken"), {**as_avery(), **bearer("tok-sam")}):
        answer = client.get("/api/health", headers=headers)
        assert answer.status_code == 200 and "guest" not in answer.json() and answer.headers["cache-control"] == "no-store", headers
    monkeypatch.delenv("DRILL_IDENTITY")  # the setting goes missing while the server runs: nobody is the guest
    assert "guest" not in client.get("/api/health", headers=as_avery()).json()
    assert "avery" not in caplog.text.lower()


def test_one_persons_answer_is_never_kept_for_the_next(served):
    client = served({"DRILL_TRUST_USER_HEADER": "1"})
    order = ["avery.quill@example.com", "kim@example.com", "blake.rowan@example.com", "kim@example.com", "avery.quill@example.com", ""]
    names = [client.get("/api/health", headers=as_avery(who)).json().get("guest", {}).get("name") for who in order]
    assert names == ["Sunbeam", None, "Moonpath", None, "Sunbeam", None]


def test_the_answer_that_says_who_is_asking_is_never_cached(served):
    client = served({"DRILL_TRUST_USER_HEADER": "1"})
    for headers in (as_avery(), as_avery("kim@example.com"), {}, {**as_avery(), "accept-encoding": "gzip"}):
        answer = client.get("/api/health", headers=headers)
        assert answer.headers["cache-control"] == "no-store" and "etag" not in answer.headers
    assert 'apiFetch("api/health", { cache: "no-store" })' in (PAGE_PARTS / "backends.js").read_text(encoding="utf-8")


def test_the_preview_setting_is_off_by_default_and_works_only_on_this_computer(served, caplog):
    assert "guest" not in served(host="127.0.0.1").get("/api/health").json(), "off unless it is set"
    for host in ("127.0.0.1", "localhost", "::1"):
        assert served({"DRILL_GUEST_PREVIEW": " Avery.Quill@example.com "}, host=host).get("/api/health").json()["guest"]["name"] == "Sunbeam", host
    assert "guest" not in served({"DRILL_GUEST_PREVIEW": "kim@example.com"}, host="127.0.0.1").get("/api/health").json(), "an address the pack does not name"
    caplog.set_level(logging.DEBUG)
    for host in ("0.0.0.0", "::", "192.168.1.20", "not an address"):  # noqa: S104 - the addresses the preview must refuse
        caplog.clear()
        assert "guest" not in served({"DRILL_GUEST_PREVIEW": "avery.quill@example.com"}, host=host).get("/api/health").json(), host
        assert "DRILL_GUEST_PREVIEW is ignored" in caplog.text and "avery" not in caplog.text.lower(), "one warning, without the address"


def test_the_preview_setting_is_refused_behind_a_login(served, monkeypatch, caplog):
    caplog.set_level(logging.DEBUG)
    client = served({"DRILL_GUEST_PREVIEW": "avery.quill@example.com", "DRILL_TRUST_USER_HEADER": "1"}, host="127.0.0.1")
    assert "guest" not in client.get("/api/health", headers=as_avery("kim@example.com")).json(), "the preview never makes another person the guest"
    assert "guest" not in client.get("/api/health").json()
    assert client.get("/api/health", headers=as_avery()).json()["guest"]["name"] == "Sunbeam", "the guest's own sign-in still works"
    assert "ignored behind a login" in caplog.text and "avery" not in caplog.text.lower()
    monkeypatch.delenv("DRILL_TRUST_USER_HEADER")
    monkeypatch.setenv("DATABRICKS_APP_NAME", "daily-drill")
    assert guest_preview("127.0.0.1") == "", "a Databricks App is behind a login too"


def test_listening_on_every_address_by_default_setting_refuses_the_preview(served, monkeypatch):
    monkeypatch.setenv("DRILL_HOST", "0.0.0.0")  # noqa: S104 - the case under test
    assert "guest" not in served({"DRILL_GUEST_PREVIEW": "avery.quill@example.com"}).get("/api/health").json()


# ---------- where a guest must never appear ----------
def test_nothing_about_a_guest_is_logged_stored_or_shown_to_anyone_else(served, caplog):
    """The guest opens the page, saves progress, joins the board and asks for the activity the page asks
    for; then another person does the same. Logs at DEBUG, every row of the store and every other route
    hold no name, no line and no word for the feature, and no row holds a second person's address."""
    caplog.set_level(logging.DEBUG)
    client = served({"DRILL_TRUST_USER_HEADER": "1", "DRILL_TEAM_SUMMARIES": "1"})
    kim = as_avery("kim@example.com")
    for who in (as_avery(), kim):
        assert client.get("/api/health", headers=who).status_code == 200
        assert client.get("/", headers=who).status_code == 200
        assert client.get("/api/me", headers=who).status_code == 200
        client.put("/api/docs/data/users/x/progress", headers=who, json={"days": ["2026-12-22"], "lessons": {}, "solved": {}})
        monday = (datetime.date.today() - datetime.timedelta(days=datetime.date.today().weekday())).isoformat()
        assert client.put("/api/board", headers=who, json={"v": 1, "grade": 0, "week": {"week": monday, "pts": 19, "tally": [2, 1, 1]}}).status_code == 200
        assert client.post("/api/feedback", headers=who, json={"request": "r1", "feature": "coach", "name": "resolved", "value": True}).status_code == 200
        served_body = {"answer": "A gate is a question that can stop an idea.", "trace": {"feature": "ask", "lesson_id": "use_case_score", "question": "What is a gate?"}}
        assert client.post("/api/served", headers=who, json=served_body).status_code == 200
    words = [w for w in SECRETS if "@" not in w and "." not in w] + ["cheesecake", "honoured", "hearts"]
    assert not any(w.lower() in caplog.text.lower() for w in words), "a log line holds a guest's name, line or the feature"
    assert "avery.quill" not in caplog.text and "blake.rowan" not in caplog.text, "nothing personal is logged"
    for path in ("/", "/api/board", "/api/me", "/openapi.json", "/api/collections/study", "/pack-assets/example/pack.yaml"):
        for who in (kim, as_avery()):
            body = client.get(path, headers=who).text
            # the page itself carries the feature's own fixed words for everyone; no route carries a guest's
            assert not any(w in body for w in (words[:4] if path == "/" else words)), (path, "holds a guest's name, line or the feature")
    dump = "\n".join(sqlite3.connect(served.db).iterdump())
    assert "kim@example.com" in dump, "the dump is the real store: the people who saved are in it"
    assert not any(w in dump for w in words) and "blake.rowan" not in dump, "no event, document or board row says who is a guest"
    assert "guest" not in dump.lower()


def test_the_page_data_and_a_static_page_built_with_the_pack_hold_no_guest(served, pack_dir, tmp_path):
    assert not any(word in json.dumps(served.bank.data) for word in SECRETS), "the list is the server's only"
    out = tmp_path / "static"
    assert build.main(["--out", str(out), "--pack", str(pack_dir)]) == 0
    page = (out / "daily-drill.html").read_text(encoding="utf-8")
    assert not any(word in page for word in SECRETS)


def test_only_health_reads_the_list_and_no_other_module_knows_of_guests():
    api = (ROOT / "src/drill/server/api.py").read_text(encoding="utf-8")
    assert api.count("guest_for(request)") == 1 and api.count("guests.get(") == 1, "one reader, in /api/health"
    quiet = ["src/drill/insights", "src/drill/server/store.py", "src/drill/server/team.py", "src/drill/server/guard.py", "src/drill/server/router.py",
             "src/drill/server/bank.py", "src/drill/server/mcp.py", "src/drill/trace_scoring.py", "src/drill/cloud.py", "src/drill/content/build.py"]
    for place in quiet:
        path = ROOT / place
        for file in ([path] if path.is_file() else sorted(path.rglob("*")) if path.exists() else []):
            if file.is_file() and file.suffix in {".py", ".sql"}:
                assert "guest" not in file.read_text(encoding="utf-8").lower(), f"{file} mentions guests: events, reports and the page's data must not"


# ---------- the page ----------
HARNESS = r"""
const STORAGE = {}, calls = [], moved = [], effects = [];
const store = { get: k => Object.hasOwn(STORAGE, k) ? STORAGE[k] : null, set: (k, v) => { STORAGE[k] = String(v); }, remove: k => { delete STORAGE[k]; } };
class El { constructor(id) { this.id = id; this.hidden = false; this.attrs = {}; this.listeners = {}; }
  setAttribute(k, v) { this.attrs[k] = String(v); } addEventListener(t, f) { this.listeners[t] = f; }
  querySelector() { return null; } }
const els = {}, $ = id => els[id] || (els[id] = new El(id));
const later = [], setTimeout = f => { later.push(f); };
let mid = false, phone = false;
const matchMedia = q => ({ get matches() { return q.includes("701px") ? mid : phone; }, addEventListener() {} });
const windowOn = {}, addEventListener = (t, f) => { windowOn[t] = f; };
const COACH_DAY = 86400000, COACH_AWAY_DAYS = 5;
let muted = false, away = 0, spent = 0, cur = null, homes = 0;
const coachKept = () => ({ mute: muted, quiet: 0 }), coachAway = () => away, coachSpent = () => { spent++; };
const progress = { days: [], lessons: {}, solved: {} };
const renderHome = () => { homes++; };
const fxMove = (...a) => moved.push(a), fxOn = (...a) => effects.push(a), tokenMs = () => 900, uiNode = () => { throw Error("no drawing in this harness"); };
const fetch = () => { calls.push("fetch"); }, saveProgress = () => { calls.push("saveProgress"); }, sendFeedback = () => { calls.push("sendFeedback"); }, boardSave = () => { calls.push("boardSave"); };
"""
GOOD = {"name": "Avery", "style": "hearts", "gift": "cheesecake", "lines": [], "tap": None}


def run(js: str) -> object:
    node = shutil.which("node")
    if not node:
        pytest.skip("node is not installed")
    script = (HARNESS + GUEST_JS.read_text(encoding="utf-8")
              + "\n(async () => { const out = await (async () => { " + js + " })(); console.log(JSON.stringify(out)); })();")
    # sent on standard input: Windows allows a command line only about 32,000 characters
    out = subprocess.run([node, "-"], input=script, capture_output=True, text=True, encoding="utf-8")
    assert out.returncode == 0, out.stderr[-1500:]
    return json.loads(out.stdout)


def test_the_page_checks_again_what_the_server_sent():
    got = run("""
      const good = { name: "  Avery ", style: "hearts", gift: "cheesecake", tap: "Mine.", lines: [{ offer: "a", greeting: "b", warm: "c" }, { offer: "x".repeat(121), greeting: "b", warm: "c" }, { offer: "a", greeting: "b" }, "text", null] };
      const bad = [null, "Avery", [], {}, { name: "Avery" }, { name: "Avery", style: "stars" }, { name: "Avery", style: "__proto__" }, { name: "Avery", style: "constructor" },
        { name: 7, style: "hearts" }, { name: "", style: "hearts" }, { name: "x".repeat(41), style: "hearts" }, { name: "Av\\nery", style: "hearts" }, { name: "Av\\u202eery", style: "hearts" },
        { name: "A\\u0301\\u0301\\u0301", style: "hearts" }, { name: "Avery", style: ["hearts"] }];
      return { good: guestClean(good), bad: bad.map(guestClean), forty: guestClean({ name: "\\u{1F600}".repeat(40), style: "hearts" }) !== null,
        gifts: ["pie", "__proto__", "toString", 7, null].map(g => guestClean({ name: "Avery", style: "hearts", gift: g, tap: "Mine." })),
        many: guestClean({ name: "Avery", style: "hearts", lines: Array(20).fill({ offer: "a", greeting: "b", warm: "c" }) }).sets.length };
    """)
    assert got["good"] == {"name": "Avery", "style": "hearts", "gift": "cheesecake", "sets": [{"offer": "a", "greeting": "b", "warm": "c"}], "tap": "Mine."}
    assert got["bad"] == [None] * 15, "anything that is not a checked guest is nobody"
    assert got["forty"], "a name's length is counted in characters, as the server counts it"
    assert got["gifts"] == [{"name": "Avery", "style": "hearts", "gift": None, "sets": [], "tap": ""}] * 5, "an unknown gift picks nothing, and its tap line goes with it"
    assert got["many"] == 8


def test_markup_from_the_server_stays_plain_text_and_the_part_never_writes_markup_from_data():
    """The words go into `say` unchanged, and welcomeSay writes every one with uiNode, as text. The part
    itself has no way to turn data into markup: the one string it hands to an effect is fixed numbers."""
    evil = {"name": "<img src=x onerror=alert(1)>", "style": "hearts", "gift": "cheesecake", "tap": "<svg onload=alert(2)>",
            "lines": [{"offer": "\"><script>alert(3)</script>", "greeting": "<b>${7*7}</b>", "warm": "javascript:alert(4) url(x) ;}</style>"}]}
    got = run(f"""
      guestArrive({json.dumps(evil)});
      const say = {{ eyebrow: "AI", greeting: "Welcome back.", warm: "" }};
      const fond = guestSay(say, {{ lesson: true, fresh: false, dawn: false }});
      const fallback = guestWords(guestClean({{ name: {json.dumps(evil["name"])}, style: "hearts" }}), {{ lesson: true, day: 0, away: 0 }});
      return {{ say, fond, fallback }};
    """)
    assert got["say"] == {"eyebrow": evil["lines"][0]["offer"], "greeting": evil["lines"][0]["greeting"], "warm": evil["lines"][0]["warm"]}
    assert got["fallback"]["greeting"] == "Hello again, <img src=x onerror=alert(1)>.", "the name is put into the built-in line as text"
    js = GUEST_JS.read_text(encoding="utf-8")
    code = "\n".join(line.split("//")[0] for line in js.splitlines())
    for banned in ("innerHTML", "outerHTML", "insertAdjacentHTML", "document.write", "eval(", "new Function", "javascript:", "setAttribute(\"on", ".href =", "srcdoc"):
        assert banned not in code, f"page/guest.js uses {banned}"
    assert code.count("fxOn(") == 1 and "GUEST_RIGHT.map(([a, r, s, bd]) =>" in code and "${GUEST_HEART}</i>`" in code, "the effect's markup is numbers and one fixed shape"
    assert re.fullmatch(r"'<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><use href=\"#i-heart\"/></svg>'", re.search(r"const GUEST_HEART = (.+);", js).group(1))
    page = page_source()
    say = page[page.index("function welcomeSay(w) {"):page.index("// Today's four steps under the scene")]
    assert "innerHTML" not in say and 'uiNode("h1", "", w.greeting)' in say and 'uiNode("span", "", w.eyebrow)' in say and 'uiNode("p", "wl-warm", w.warm)' in say


def test_the_words_follow_the_day_the_gift_and_the_coachs_one_line_limit():
    got = run(f"""
      const g = guestClean({json.dumps(GOOD)}), own = guestClean({{ ...{json.dumps(GOOD)}, lines: [{{ offer: "Tart for you.", greeting: "Hello, A.", warm: "Ready." }}], tap: "Mine." }});
      const t = {{ lesson: true, fresh: false, dawn: false, muted: false, plate: true, took: false, away: 0, day: 0 }};
      const out = {{ offer: guestWords(g, t), fond: guestWords(g, {{ ...t, plate: false }}), next: guestWords(g, {{ ...t, day: 1 }}).greeting,
        took: guestWords(g, {{ ...t, took: true }}).eyebrow, ownTook: guestWords(own, {{ ...t, took: true }}).eyebrow, own: guestWords(own, t), ownNoRoom: guestWords(own, {{ ...t, plate: false }}).eyebrow,
        back: guestWords(g, {{ ...t, away: 5 }}).warm, near: guestWords(g, {{ ...t, away: 4 }}).warm,
        silent: [{{ lesson: false }}, {{ fresh: true }}, {{ dawn: true }}, {{ muted: true }}].map(x => guestWords(g, {{ ...t, ...x }})), nobody: guestWords(null, t) }};
      const lines = [...GUEST_FOND, ...GUEST_GIFTS.cheesecake.offers].map(f => f("N".repeat(40)));
      out.longest = Math.max(...lines.flatMap(s => [s.offer, s.greeting, s.warm]).map(s => s.length), ...GUEST_BACK.map(s => s.length), ...GUEST_DONE.map(f => f("N".repeat(40)).length), GUEST_GIFTS.cheesecake.tap.length);
      out.once = [...GUEST_FOND, ...GUEST_GIFTS.cheesecake.offers].map(f => f("Zq")).every(s => (s.offer + s.greeting + s.warm).split("Zq").length === 2);
      // the page: nobody yet, then the guest arrives
      out.before = [guestSay({{}}, {{ lesson: true }}), guestLine("done"), spent];
      guestArrive({json.dumps(GOOD)});
      const say = {{ eyebrow: "AI", greeting: "Welcome back.", warm: "" }};
      out.fondNow = guestSay(say, {{ lesson: true, fresh: false, dawn: false }}); out.spent = spent; out.say = say.greeting.includes("Avery");
      mid = true; out.midWidth = guestSay({{}}, {{ lesson: true, fresh: false, dawn: false }}); mid = false;
      muted = true; const plain = {{ greeting: "Welcome back." }}; out.mutedNow = guestSay(plain, {{ lesson: true, fresh: false, dawn: false }}); out.plain = plain.greeting; out.spentMuted = spent; muted = false;
      out.dawn = guestSay({{}}, {{ lesson: true, fresh: false, dawn: true }});
      out.lines = [guestLine("done"), guestLine("back"), guestLine("wrong")];
      return out;
    """)
    assert got["offer"]["greeting"] == "For you, Avery." and "last slice" in got["offer"]["eyebrow"], "with the plate, his offer"
    assert got["fond"] == {"eyebrow": "I was hoping it would be you.", "greeting": "Hello again, Avery.", "warm": "Even the cold is nicer with you here. Your lesson is ready."}
    assert got["next"] == "Look at this, Avery.", "another set the next day, the same one all day"
    assert got["took"] == "Good choice. I already ate mine. Fine, I ate two." and got["ownTook"] == "Mine."
    assert got["own"] == {"eyebrow": "Tart for you.", "greeting": "Hello, A.", "warm": "Ready."}
    assert got["ownNoRoom"] == "I was hoping it would be you.", "no line offers a plate that is not on show"
    assert got["back"].startswith("I missed you.") and got["near"] == "Eat first. Your lesson will wait for you."
    assert got["silent"] == [None] * 4 and got["nobody"] is None, "Home keeps its own words on a first visit, a finished day, with no lesson, and while the coach is muted"
    assert got["longest"] <= 130 and got["once"], "the name is said once in each set"
    assert got["before"] == [None, "", 0], "for everyone else: no words, no line, and the coach's limit is untouched"
    assert got["fondNow"] == {"words": True, "plate": True} and got["spent"] == 1 and got["say"], "the greeting is his one unprompted line on this visit"
    assert got["midWidth"] == {"words": True, "plate": False}, "from 701 to 1179px the plate would lie on the words"
    assert got["mutedNow"] == {"words": False, "plate": False} and got["plain"] == "Welcome back." and got["spentMuted"] == 2, "a muted coach says no fond line, and it counts as no line"
    assert got["dawn"] == {"words": False, "plate": False}
    assert got["lines"][0] and got["lines"][1].startswith(("I missed you", "It is so good")) and got["lines"][2] == ""


def test_the_guests_own_switch_turns_all_of_it_off_and_stays_on_the_device():
    got = run(f"""
      const out = {{}};
      $("guestSwitch").listeners.click(); out.nobody = [STORAGE["drill-guest"] ?? null, homes];
      out.hiddenFor = [guestArrive(null), $("guestOwn").hidden];
      out.shown = [guestArrive({json.dumps(GOOD)}), $("guestOwn").hidden, $("guestSwitch").attrs["aria-checked"], guestOn()];
      $("guestSwitch").listeners.click();
      out.off = [STORAGE["drill-guest"], $("guestSwitch").attrs["aria-checked"], guestOn(), homes, guestSay({{}}, {{ lesson: true }}), guestLine("done")];
      guestRight({{ querySelector() {{ throw Error("no hearts while it is off"); }} }});
      const head = {{ gone: 0, querySelectorAll() {{ return [{{ remove: () => {{ head.gone++; }} }}]; }}, append() {{ throw Error("no hearts while it is off"); }} }};
      guestDone(head); out.cleared = head.gone;
      windowOn.storage({{ key: "other" }}); out.otherKey = homes;
      delete STORAGE["drill-guest"]; windowOn.storage({{ key: "drill-guest" }}); out.otherTab = [$("guestSwitch").attrs["aria-checked"], homes];
      $("guestSwitch").listeners.click(); $("guestSwitch").listeners.click();
      out.on = [STORAGE["drill-guest"] ?? null, guestOn()];
      out.calls = calls; out.progress = JSON.stringify(progress);
      return out;
    """)
    assert got["nobody"] == [None, 0], "the switch does nothing for anyone who is not a guest"
    assert got["hiddenFor"] == [False, True] and got["shown"] == [True, False, "true", True]
    assert got["off"] == ["off", "false", False, 1, None, ""], "off: the plain app, with no words and no line"
    assert got["cleared"] == 1 and got["otherKey"] == 1 and got["otherTab"] == ["true", 2], "another tab's press reaches this one"
    assert got["on"] == [None, True]
    assert got["calls"] == [] and got["progress"] == '{"days":[],"lessons":{},"solved":{}}', "nothing is sent, and saved progress never says who is a guest"
    js = "\n".join(line.split("//")[0] for line in GUEST_JS.read_text(encoding="utf-8").splitlines())
    for word in ("fetch(", "saveProgress", "sendFeedback", "boardSave", "markDay", "lp(", "stampKeys", "withTrace", "sample(", "progress."):
        assert word not in js.replace("progress.days", ""), f"page/guest.js uses {word}: a guest must leave no trace in progress, events or the board"


def test_the_page_wires_the_guest_in_without_touching_the_lesson():
    page, backends = page_source(), (PAGE_PARTS / "backends.js").read_text(encoding="utf-8")
    assert "guest: health.guest || null," in backends and "claudeBackend" in backends
    claude = backends[backends.index("async function claudeBackend()"):backends.index("const VISIT")]
    assert "guest" not in claude, "the claude.ai page has no sign-in the server could match, so no guest"
    assert "if (guestArrive(backend.guest)) redraw = true;" in page
    home = page[page.index("function renderHome(late = false) {"):]
    assert home.index("const fond = guestSay(say,") < home.index("hello.append(welcomeSay(say), musicButton());") < home.index("if (fond) guestScene(hello, fond);")
    check = page[page.index("function checkPick(k) {"):page.index("// A clue that was just asked for slides down")]
    assert "guest" not in check, "the lesson's own Check code does not know about guests"
    assert 'guestDone(header);' in page and '<div class="coach-mute gs-own" id="guestOwn" hidden>' in page
    assert '<b id="guestSwitchLabel">Hearts and fond lines</b>' in page and "Only you ever see them." in page
    assert page.count('class="btn primary') == page.replace('id="guestOwn"', "").count('class="btn primary'), "no new primary button"
    js = GUEST_JS.read_text(encoding="utf-8")
    assert 'plate.setAttribute("aria-label", GUEST_GIFTS[guest.gift].label);' in js and 'label: "Take the cheesecake"' in js and 'uiNode("button", "gs-plate", bob)' in js
    assert 'matchMedia("(min-width: 701px) and (max-width: 1179px)")' in js


def test_the_styles_use_tokens_and_loops_move_only_transform_and_opacity():
    css, tokens = GUEST_CSS.read_text(encoding="utf-8"), (PAGE_PARTS.parent / "tokens.css").read_text(encoding="utf-8")
    frames = dict(re.findall(r"@keyframes ([\w-]+) \{((?:[^{}]*\{[^{}]*\})*)\s*\}", css))
    assert set(frames) == {"gs-rise", "gs-rise-gift", "gs-sway", "gs-beat", "gs-beat-core", "gs-eye", "gs-halo", "gs-bob", "gs-bob-s", "gs-pop", "gs-up"}
    for name, body in frames.items():
        props = set(re.findall(r"([a-z-]+)\s*:", re.sub(r"[\d.%,\s]+\{|from\s*\{|to\s*\{", "{", body)))
        assert props <= {"transform", "opacity"}, (name, props)
    for rule in re.findall(r"(?:animation|transition)(?:-duration)?\s*:[^;}]*", css):
        assert not re.search(r"(?<![\w-])\d*\.?\d+m?s\b", rule.replace("var(--since, 0ms)", "")), f"a duration written out instead of a token: {rule}"
    assert not re.search(r"(?<![\w&])#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(", css), "every colour is a token"
    assert "prefers-reduced-motion" not in css and "url(" not in css and "@import" not in css
    own = {"--amp", "--far", "--k", "--j", "--dl", "--x", "--y", "--s", "--c", "--o", "--w", "--dx", "--dy", "--a", "--r", "--bd", "--since", "--tipx", "--tipy", "--cw", "--rim", "--hold"}
    for name in set(re.findall(r"var\((--[\w-]+)", css)) - own:
        assert f"{name}:" in tokens, name
    for name in ("--love-deep", "--love", "--love-pale", "--love-dusk", "--gift-warm", "--dur-heart", "--dur-heart-sway", "--dur-heartbeat", "--dur-gift-halo", "--dur-gift-bob"):
        assert f"  {name}:" in tokens and f"var({name}" in css, f"{name} is defined and used"
    js = GUEST_JS.read_text(encoding="utf-8")
    assert not re.search(r"#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(", js), "no colour written out in the script"
    sizes = [int(n) for row in re.findall(r"const GUEST_(?:BEHIND|AHEAD) = (\[\[.*?\]\]);", js, re.S) for n in re.findall(r"\[[\d.]+, [\d.]+, (\d+),", row)]
    assert len(sizes) == 12 and min(sizes) >= 10 and max(sizes) <= 14, "five hearts behind and seven in front, 10 to 14px"
    assert ".gs-heart i, .gs-pop i { width: clamp(8px, calc(var(--s) * .72), 10px);" in css, "8 to 10px on a phone"
    assert "@media (min-width: 701px) and (max-width: 960px) { .gs-hearts { display: none; } }" in css
    assert ".gs-plate:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }" in css
    assert ".coach-mute.gs-own[hidden] { display: none; }" in css, "the switch's row is a grid, so its hidden state is written out"


def test_hearts_follow_a_right_answer_only_after_the_lesson_has_drawn_it():
    """The part listens for the press itself and looks only once the lesson's own code has run: the
    pressed option must now be the right one. A wrong answer, and anyone who is not a guest, get nothing."""
    got = run(f"""
      const pane = $("paneText"), out = {{}};
      let drawn = null;  // the option the lesson marked right, once it has drawn
      pane.querySelector = sel => sel === ".opts > .opt.right" ? (drawn === null ? null : {{ dataset: {{ opt: drawn }} }}) : sel === ".verdict.ok" ? {{ querySelector: () => "tick" }} : null;
      const press = k => pane.listeners.click({{ target: {{ closest: () => ({{ dataset: {{ opt: k }} }}) }} }});
      press("1"); out.nobody = later.length;
      guestArrive({json.dumps(GOOD)});
      press("1"); out.waits = [later.length, effects.length];
      drawn = "1"; later.pop()(); out.right = effects.map(e => [e[1], e[3]]); out.markup = effects[0][2];
      drawn = "1"; press("2"); later.pop()(); out.wrong = effects.length;
      pane.listeners.click({{ target: {{ closest: () => null }} }}); out.elsewhere = later.length;
      return out;
    """)
    assert got["nobody"] == 0 and got["waits"] == [1, 0], "nothing for anyone else, and nothing before the lesson's own code has run"
    assert got["right"] == [["love", "tick"]] and got["wrong"] == 1 and got["elsewhere"] == 0
    assert got["markup"].count("<i style=") == 3 and re.fullmatch(r'(<i style="--a:-?\d+deg;--r:\d+px;--s:\d+px;--bd:\d+ms"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-heart"/></svg></i>){3}', got["markup"])
