"""Answers and thumbs on the platform deck: what the page sends, what the server keeps, and who may send it.

The server names every question, choice and reason from its own copy of the deck, so nothing a browser makes
up can reach a manager's report; the deck itself sends nothing unless this server says it can save.
"""

from __future__ import annotations

import json
import re
import shutil
import subprocess
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from drill.content.build import SIGN_IN_MARK, deck_with_sign_in
from drill.server.api import create_app
from drill.server.bank import DECK_FILE, Bank
from drill.server.deck_feedback import REASONS, Deck, DeckBody
from drill.server.router import ModelRouter
from drill.server.store import DocStore

ROOT = Path(__file__).resolve().parents[1]
ENGINE = ROOT / "deck" / "src" / "engine"
PAGE = DECK_FILE.read_text(encoding="utf-8")
SAM = {"x-forwarded-email": "Sam@Example.com"}
OK = {"visit": "dk-1"}


@pytest.fixture(scope="module")
def bank() -> Bank:
    return Bank.load()


@pytest.fixture
def store(tmp_path) -> DocStore:
    return DocStore(f"sqlite:///{tmp_path / 'd.db'}")


@pytest.fixture
def client(store, bank, monkeypatch) -> TestClient:
    monkeypatch.setenv("DATABRICKS_APP_NAME", "daily-drill")
    return TestClient(create_app(store=store, router=ModelRouter(None, None, store), bank=bank, with_mcp=False))


def question(scored: bool = True) -> dict:
    return next(q for q in Deck(PAGE).questions.values() if q.get("scored", True) is scored and len(q["options"]) > 2)


# -- the questions the build writes into the page ----------------------------------------

def test_the_deck_page_lists_every_question_with_its_answer():
    deck = Deck(PAGE)
    assert deck.records and len(deck.questions) >= 60 and len(deck.chapters) == 2
    for q in deck.questions.values():
        assert len(q["code"]) == 8, q["id"]
        assert q["q"].endswith(("?", ".")) and 0 <= q["answer"] < len(q["options"]) <= 6, q["id"]
        assert "`" not in q["q"] + "".join(q["options"]), "plain words: a report has no code marks"
        assert 0 <= q["chapter"] <= len(deck.chapters)
    assert Deck(None).records is False and Deck("<title>An older deck</title>").records is False
    assert Deck(PAGE + " ").version != deck.version, "any change to the deck is a new version"


def test_the_reasons_on_the_page_are_the_reasons_the_server_knows():
    source = (ENGINE / "35-feedback.js").read_text(encoding="utf-8")
    why = source.split("const WHY = {", 1)[1].split("\n  };", 1)[0]
    for kind, words in REASONS.items():
        block = re.search(rf"{kind}: \{{(.*?)\}}", why)[1]
        assert re.findall(r'(\w+): "', block) == list(words), kind
        assert not any("," in w for w in words.values()), "a report joins the reasons with commas and splits them again"


# -- POST /api/deck ----------------------------------------------------------------------

def test_each_action_is_kept_under_the_person_with_the_servers_own_words(client, store, bank):
    q = question()
    wrong = (q["answer"] + 1) % len(q["options"])
    for body in ({"action": "opened"}, {"action": "answered", "question": q["id"], "code": q["code"], "picks": [wrong, q["answer"]], "clue": True, "mode": "hard", "phone": True},
                 {"action": "rated", "question": q["id"], "code": q["code"], "value": "down",
                  "reasons": ["unclear_question", "too_hard"], "note": "  What is a key?  "},
                 {"action": "chapter", "chapter": 1}, {"action": "rated", "chapter": 1, "value": "up"}):
        assert client.post("/api/deck", json={**OK, **body}, headers=SAM).json() == {"ok": True}, body
    rows = store.for_owner("sam@example.com").events()
    assert [r["kind"] for r in rows] == ["deck_opened", "deck_answered", "deck_rated", "deck_chapter", "deck_rated"]
    assert all(r["lesson_id"] == "" and r["detail"]["visit"] == "dk-1" and r["detail"]["version"] == Deck(bank.deck).version for r in rows)
    answered, rated, chapter = rows[1]["detail"], rows[2]["detail"], rows[4]["detail"]
    assert answered["asked"] == q["q"] and answered["picked"] == [q["options"][wrong], q["options"][q["answer"]]]
    assert answered["right"] == q["options"][q["answer"]] and answered["mode"] == "hard" and answered["phone"] is True
    assert (answered["first_right"], answered["last_right"], answered["clue"], answered["shown"]) == (False, True, True, False)
    assert rated["reasons"] == ["Unclear question", "Too hard"] and rated["note"] == "What is a key?" and rated["asked"] == q["q"]
    assert answered["code"] == rated["code"] == q["code"] and rated["right"] == answered["right"] and "picked" not in rated, "the reports find the answer by person, question and code"
    assert chapter["chapter_name"] == Deck(PAGE).chapters[0] and chapter["value"] == "up" and "note" not in chapter


def test_what_one_person_did_is_never_saved_under_another(client, store):
    """The sign-in can change while the deck is open: what waits says whose it is, and the server checks."""
    q = question()
    mine = {**OK, "action": "answered", "question": q["id"], "code": q["code"], "picks": [0], "who": "ada@example.com"}
    assert client.post("/api/deck", json=mine, headers=SAM).json() == {"ok": False, "other": True}
    assert store.for_owner("sam@example.com").events() == [] and store.for_owner("ada@example.com").events() == []
    assert client.post("/api/deck", json={**mine, "who": "sam@example.com"}, headers=SAM).json() == {"ok": True}
    assert len(store.for_owner("sam@example.com").events()) == 1


def test_a_question_or_reason_the_deck_does_not_have_is_dropped(client, store):
    q, code = question()["id"], question()["code"]
    for body in ({"action": "answered", "question": q, "code": "0ld", "picks": [0]}, {"action": "rated", "question": q, "value": "up"},
                 {"action": "answered", "question": "made up", "picks": [0]}, {"action": "answered", "question": q, "code": code, "picks": [99]},
                 {"action": "answered", "question": q, "code": code, "picks": [-1]}, {"action": "answered", "question": q, "code": code},
                 {"action": "answered"}, {"action": "chapter", "chapter": 9}, {"action": "chapter"}, {"action": "chapter", "question": q, "chapter": 1},
                 {"action": "rated", "value": "up"}, {"action": "rated", "question": q, "code": code, "value": "down", "reasons": ["Call Sam a slacker"]},
                 {"action": "rated", "chapter": 1, "value": "down", "reasons": ["too_easy"]}):
        assert client.post("/api/deck", json={**OK, **body}, headers=SAM).json() == {"ok": False, "unknown": True}, body
    for body in ({"action": "deleted"}, {"action": "opened", "visit": "<script>"}, {"action": "rated", "question": q, "code": code, "value": "sideways"},
                 {"action": "rated", "question": q, "code": code, "value": "down", "note": "x" * 501}, {"action": "opened", "mode": "easy"}):
        assert client.post("/api/deck", json={**OK, **body}, headers=SAM).status_code == 422, body
    assert client.post("/api/deck", content=b"{" + b" " * 9000, headers={**SAM, "content-type": "application/json"}).status_code == 413
    assert store.for_owner("sam@example.com").events() == []


def test_a_decision_with_no_right_answer_is_rated_but_never_marked():
    deck, q = Deck(PAGE), question(scored=False)
    assert deck.event(DeckBody(action="answered", visit="v", question=q["id"], code=q["code"], picks=[0])) is None
    _, detail = deck.event(DeckBody(action="rated", visit="v", question=q["id"], code=q["code"], value="up"))
    assert not {"right", "first_right", "picked"} & detail.keys()


def test_a_rating_that_is_up_or_taken_back_carries_no_reasons_or_note():
    for value in ("up", "none"):
        _, detail = Deck(PAGE).event(DeckBody(action="rated", visit="v", question=question()["id"], code=question()["code"], value=value, reasons=["too_easy"], note="left over"))
        assert detail["value"] == value and "note" not in detail and "reasons" not in detail


def test_ok_is_said_only_when_the_row_was_written(client, store, monkeypatch):
    """The page says "Thanks. That's saved." on this answer, so it may not be said for a row that was lost."""
    monkeypatch.setattr(DocStore, "log", lambda self, *a, **k: False)
    assert client.post("/api/deck", json={**OK, "action": "opened"}, headers=SAM).json() == {"ok": False}


def test_health_says_whether_this_deck_can_be_recorded(client, store, bank, monkeypatch):
    assert client.get("/api/health").json()["deck_feedback"] is True
    monkeypatch.setattr(bank, "_deck", "<title>An older deck</title>")
    older = TestClient(create_app(store=store, router=ModelRouter(None, None, store), bank=bank, with_mcp=False))
    health = older.get("/api/health").json()
    assert health["deck"] is True and health["deck_feedback"] is False


def test_the_sign_in_helper_has_a_place_in_the_deck_and_an_older_deck_still_opens():
    assert PAGE.count(SIGN_IN_MARK + "\n<script>\n") == 1, "on its own line, just before the deck's script"
    assert "<script>\nwindow.drillAuth = 1;\n</script>\n<script>\n" in deck_with_sign_in(PAGE, "window.drillAuth = 1;")
    assert SIGN_IN_MARK not in deck_with_sign_in(PAGE)
    assert deck_with_sign_in("<title>Older</title>", "x") == "<title>Older</title>"


# -- what the page sends (35-feedback.js, run in Node) -------------------------------------

STUBS = """
const sent = [], log = [], kept = {}, session = {};
const store = o => ({ getItem: k => k in o ? o[k] : null, setItem: (k, v) => { o[k] = v; }, removeItem: k => { delete o[k]; } });
globalThis.localStorage = store(kept); globalThis.sessionStorage = store(session);
const ids = { textContent: JSON.stringify({ chapters: ["One", "Two"], questions: [{ id: "C1", code: "aa" }, { id: "C2", code: "bb" }] }) };
globalThis.document = { addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], getElementById: id => id === "deck-questions" ? ids : null };
globalThis.window = { addEventListener() {}, innerWidth: 1200 };
globalThis.Deck = { state: {}, ui: { mode: () => "hard" } };
globalThis.fetch = async (path, init = {}) => { sent.push([path, (init.headers || {}).Authorization || null, init.body ? JSON.parse(init.body) : null]);
  return { ok: true, json: async () => path === "./api/health" ? { owner: "sam@example.com" } : { ok: true } }; };
const HEALTH = { deck: true, deck_feedback: true, app: false, owner: "local", store: "sqlite", store_fallback: false, team: false };
const mine = () => JSON.parse(kept["deck.feedback"]).people.local;
const wait = () => new Promise(done => setTimeout(done, 20));
"""


def run_deck(script: str) -> object:
    node = shutil.which("node")
    if not node:
        pytest.skip("node is not installed")
    source = (ENGINE / "35-feedback.js").read_text(encoding="utf-8")
    code = f"{STUBS}\n{source}\nconst UI = Deck.ui;\n(async () => {{ {script} }})().then(r => console.log(JSON.stringify(r)));"
    out = subprocess.run([node, "-e", code], capture_output=True, text=True, encoding="utf-8", timeout=60)
    assert out.returncode == 0, out.stderr[-1500:]
    return json.loads(out.stdout)


def test_an_answer_given_before_the_server_answered_is_still_sent():
    got = run_deck("""
      UI.feedbackMiss("C1", 2, true); UI.feedbackAnswered("C1", { pick: 0 }); UI.feedbackMiss("C1", 1, true);
      await UI.feedbackConnect(HEALTH); await wait();
      UI.feedbackAnswered("not-in-this-deck", { pick: 0 }); await wait();
      return { sent, note: UI.feedbackNote(), visit: session["deck.visit"] };""")
    assert [(p, a, b["action"]) for p, a, b in got["sent"]] == [("./api/deck", None, "opened"), ("./api/deck", None, "answered")]
    body = got["sent"][1][2]
    assert body == {"action": "answered", "question": "C1", "code": "aa", "picks": [2, 0], "clue": True, "shown": False, "mode": "hard", "phone": False, "visit": got["visit"], "who": "local"}
    DeckBody(**body)  # the server's own rules accept it
    assert got["note"] == "", "on your own computer nobody else can read it, so nothing says they can"


def test_no_answer_is_lost_while_the_server_is_slow_to_say_hello():
    got = run_deck("""
      for (let i = 0; i < 60; i++) UI.feedbackMiss("C1", 0, true);
      UI.feedbackAnswered("C1", { pick: 1 });
      await UI.feedbackConnect(HEALTH); await wait();
      return sent.map(x => [x[2].action, x[2].question]);""")
    assert got == [["opened", None], ["answered", "C1"]], "wrong picks must not crowd the answer out"


def test_a_first_miss_is_told_even_when_the_page_forgets_it():
    """"See it again" and a reload both clear the clue on the page. The first pick was still wrong."""
    got = run_deck("""
      kept["deck.feedback"] = JSON.stringify({ last: "local", people: { local: { miss: { C1: { code: "aa", picks: [1], clue: true }, C2: { code: "old", picks: [1], clue: true } } } } });
      await UI.feedbackConnect(HEALTH);
      UI.feedbackAnswered("C1", { pick: 0 }); UI.feedbackAnswered("C2", { pick: 0 }); await wait(); UI.feedbackAnswered("C1", { pick: 0 }); await wait();
      return sent.filter(x => x[2].action === "answered").map(x => [x[2].question, x[2].picks, x[2].clue]);""")
    assert got == [["C1", [1, 0], True], ["C2", [0], False], ["C1", [0], False]], "C2 was changed since: its old miss says nothing about it"


def test_an_answer_that_cannot_be_sent_waits_and_goes_later_in_order():
    got = run_deck("""
      let mode = "down"; const real = fetch;
      fetch = async (p, i) => { if (mode === "down") throw new Error("offline"); const r = await real(p, i); return mode === "busy" ? { ok: false, status: 503 } : r; };
      await UI.feedbackConnect(HEALTH); UI.feedbackAnswered("C1", { pick: 1 }); await wait();
      const waiting = mine().out.length;
      mode = "busy"; UI.feedbackAnswered("C1", { pick: 0 }); await wait(); sent.length = 0;
      mode = "up"; UI.feedbackAnswered("C2", { pick: 0 }); await wait();
      return { waiting, sent: sent.map(x => [x[2].action, x[2].question, x[2].picks]), left: mine().out };""")
    assert got["waiting"] == 2, "a later answer to a question whose first still waits adds nothing"
    assert got["left"] == []
    assert got["sent"] == [["opened", None, None], ["answered", "C1", [1]], ["answered", "C2", [0]]]


def test_nothing_is_sent_under_the_person_who_signed_in_since():
    got = run_deck("""
      const real = fetch; let person = "local";
      fetch = async (p, i) => { const r = await real(p, i); return JSON.parse(i.body).who === person ? r : { ok: true, status: 200, json: async () => ({ ok: false, other: true }) }; };
      await UI.feedbackConnect(HEALTH); await wait(); person = "sam";
      UI.feedbackAnswered("C1", { pick: 1 }); UI.feedbackAnswered("C2", { pick: 0 }); await wait();
      const kept_ = mine().out.length; person = "local"; sent.length = 0; UI.feedbackAnswered("C2", { pick: 0 }); await wait();
      return { kept: kept_, sent: sent.map(x => [x[2].who, x[2].question]), left: mine().out.length };""")
    assert got == {"kept": 2, "sent": [["local", "C1"], ["local", "C2"]], "left": 0}


def test_a_long_time_without_a_connection_drops_no_first_answer():
    got = run_deck("""
      let up = false; const real = fetch; fetch = async (p, i) => { if (!up) throw new Error("offline"); return real(p, i); };
      await UI.feedbackConnect(HEALTH);
      for (let i = 0; i < 80; i++) UI.feedbackAnswered("C1", { pick: 1 });
      UI.feedbackAnswered("C2", { pick: 0 }); await wait(); up = true; UI.feedbackAnswered("C2", { pick: 0 }); await wait();
      return sent.map(x => [x[2].action, x[2].question]);""")
    assert got == [["opened", None], ["answered", "C1"], ["answered", "C2"]]


def test_an_answer_the_server_will_never_know_is_not_sent_for_ever():
    got = run_deck("""
      const real = fetch; fetch = async (p, i) => { const r = await real(p, i); return { ok: true, status: 200, json: async () => ({ ok: false, unknown: true }) }; };
      await UI.feedbackConnect(HEALTH); UI.feedbackAnswered("C1", { pick: 1 }); await wait();
      return { sent: sent.length, left: mine().out };""")
    assert got == {"sent": 2, "left": []}


def test_what_another_tab_saved_is_kept_and_another_persons_is_not():
    got = run_deck("""
      await UI.feedbackConnect(HEALTH); await wait();
      const other = JSON.parse(kept["deck.feedback"]); other.people.local.rows.C2 = { code: "bb", v: "down", why: [], note: "" }; kept["deck.feedback"] = JSON.stringify(other);
      UI.feedbackAnswered("C1", { pick: 1 }); await wait();
      return mine().rows;""")
    assert list(got) == ["C2"]
    got = run_deck("""
      const sams = { rows: { C1: { code: "aa", v: "up", why: [], note: "" } }, miss: { C1: { code: "aa", picks: [1] } }, out: [{ n: "1", body: { action: "answered" } }], told: {}, theirs: [] };
      kept["deck.feedback"] = JSON.stringify({ last: "sam", people: { sam: sams } });
      kept["deck.done"] = JSON.stringify({ "trouble.0": "seen" }); session["deck.visit"] = "dk-sams";
      await UI.feedbackConnect(HEALTH); await wait();
      const theirs = mine().theirs; UI.feedbackLearned("trouble.0");
      return { sent: sent.map(x => [x[2].action, x[2].visit === "dk-sams"]), mine: mine(), theirs, sams: JSON.stringify(JSON.parse(kept["deck.feedback"]).people.sam) === JSON.stringify(sams) };""")
    assert got["sent"] == [["opened", False]], "a visit of their own, and nothing of the other person's under this name"
    assert got["mine"]["rows"] == {} and got["mine"]["miss"] == {} and got["sams"], "what the other person has not sent yet waits for them"
    assert got["theirs"] == ["trouble.0"], "a chapter somebody else finished is not told under this person's name"
    assert got["mine"]["theirs"] == [], "until this person finishes it too"


def test_answers_wait_until_the_page_has_said_who_can_see_them():
    got = run_deck("""
      const line = { getClientRects: () => [1] }; let shown = false;
      document.querySelectorAll = s => s.includes(".fb-who") && shown ? [line] : [];
      UI.feedbackAnswered("C1", { pick: 1 });
      await UI.feedbackConnect({ ...HEALTH, store: "postgres", team: true }); await wait();
      const before = sent.map(x => x[2].action); shown = true; UI.feedbackDraw(); await wait();
      const told = sent.length; UI.feedbackAnswered("C2", { pick: 0 }); await wait();
      return { before, told, after: sent.map(x => [x[2].action, x[2].question]) };""")
    assert got["before"] == ["opened"] and got["told"] == 1
    assert got["after"] == [["opened", None], ["answered", "C1"], ["answered", "C2"]]


@pytest.mark.parametrize("health", ["{ deck: true }", "null", "{ ...HEALTH, deck_feedback: false }", "{ ...HEALTH, app: true, owner: null }",
                                    "{ ...HEALTH, owner: null, auth: { kind: 'token' } }"])
def test_nothing_is_sent_where_it_could_not_be_saved(health):
    got = run_deck(f"UI.feedbackAnswered('C1', {{ pick: 0 }}); await UI.feedbackConnect({health}); await wait(); return sent;")
    assert got == []


def test_managers_are_named_only_where_their_reports_are_on():
    got = run_deck("await UI.feedbackConnect({ ...HEALTH, store: 'postgres', app: true, owner: 'sam@example.com', team: true }); return UI.feedbackNote();")
    assert "Managers can see your answers, with your name." in got
    got = run_deck("await UI.feedbackConnect({ ...HEALTH, store: 'postgres', app: true, owner: 'sam@example.com' }); return UI.feedbackNote();")
    assert "Your answers are saved with your name." in got and "Managers" not in got


def test_with_a_sign_in_helper_every_action_carries_its_token_and_the_deck_never_signs_in():
    got = run_deck("""
      const auth = { kind: "token", settings: { audience: "x" } };
      window.drillAuth = { start: async s => log.push(["start", s]), token: async () => "first", signIn: async () => log.push("signIn") };
      await UI.feedbackConnect({ ...HEALTH, owner: null, app: true, auth }); await wait();
      return { sent: sent.map(([p, a]) => [p, a]), log, who: JSON.parse(kept["deck.feedback"] || "{}").who || null };""")
    assert got["sent"] == [["./api/health", "Bearer first"], ["./api/deck", "Bearer first"]]
    assert got["log"] == [["start", {"audience": "x"}]]


def test_a_note_that_could_not_be_saved_never_reaches_the_log(store, caplog):
    with store.engine.begin() as conn:
        conn.exec_driver_sql("DROP TABLE events")
    assert store.for_owner("sam@example.com").log("deck_rated", note="PRIVATE WORDS") is False
    assert "Could not record deck_rated" in caplog.text and "PRIVATE WORDS" not in caplog.text and "sam@example.com" not in caplog.text


def test_requesting_a_clue_records_the_original_choice_once():
    got = run_deck("""
      await UI.feedbackConnect(HEALTH);
      UI.feedbackMiss("C1", 2, false);
      UI.feedbackMiss("C1", null, true);
      UI.feedbackAnswered("C1", { pick: 0 });
      UI.feedbackMiss("C2", 0, false);
      UI.feedbackAnswered("C2", { pick: 1 }); await wait();
      return sent.filter(x => x[2].action === "answered").map(x => [x[2].question, x[2].picks, x[2].clue]);""")
    assert got == [["C1", [2, 0], True], ["C2", [0, 1], False]]
