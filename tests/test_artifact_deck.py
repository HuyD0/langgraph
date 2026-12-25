"""The platform deck on the claude.ai artifact: a file published beside the page, found by the page.

On drill-server the server says the deck is there (``/api/health``), and the phone bundle carries it.
On claude.ai there is no server: the build writes ``dist/deck.html`` as a whole document, it is
published beside the page, and the page asks for that file once (``fileBeside`` in
``page/backends.js``) before it shows the deck's entry points. Links there use a plain ``#name``
instead of a query, the way the blueprint's do, and the deck reads either (``Deck.entry``).
Fast, no network: the page's and the deck's own functions run in Node with stand-ins.
"""

from __future__ import annotations

import json
import shutil
import subprocess
from pathlib import Path

import pytest

from drill.content import build, deck_file
from drill.content.build import PAGE_PARTS, page_source
from drill.server import bank as bank_module
from drill.server.wrapper import whole_page

ROOT = Path(__file__).resolve().parents[1]
BACKENDS = (PAGE_PARTS / "backends.js").read_text(encoding="utf-8")
DECK_CORE = (ROOT / "deck" / "src" / "engine" / "00-core.js").read_text(encoding="utf-8")
SHELL = (ROOT / "src" / "drill" / "server" / "deck-shell.html").read_text(encoding="utf-8")


def node_run(script: str) -> object:
    node = shutil.which("node")
    if not node:
        pytest.skip("node is not installed")
    out = subprocess.run([node, "-e", script], capture_output=True, text=True, encoding="utf-8", timeout=60)
    assert out.returncode == 0, out.stderr[-1500:]
    return json.loads(out.stdout)


def cut(text: str, start: str, end: str) -> str:
    """The part of ``text`` from ``start`` up to and including the first ``end`` after it."""
    a = text.index(start)
    return text[a:text.index(end, a) + len(end)]


# ---- the build -----------------------------------------------------------------------------------

def test_the_build_writes_the_deck_beside_the_page_as_the_whole_document_the_server_sends(tmp_path):
    build.write(tmp_path)
    text = (tmp_path / "deck.html").read_text(encoding="utf-8")
    head = text.split("</head>")[0]
    assert text.startswith("<!doctype html>") and '<meta charset="utf-8">' in head and 'name="viewport"' in head
    assert "<title>" in head and text.rstrip().endswith("</html>")
    assert text == whole_page(bank_module.DECK_FILE.read_text(encoding="utf-8")), "the file to publish is the page /deck.html serves"
    assert 'id="stage"' in text and "returnCourse" in text, "the deck, inside the course's own shell (styles, art, the return link)"
    assert len(text.encode("utf-8")) < 32 * 1024 * 1024, "one file of an artifact is at most 32 MiB"


def test_the_build_writes_no_deck_when_there_is_none_and_takes_an_old_one_away(tmp_path, monkeypatch):
    monkeypatch.delenv("DRILL_CONTENT_PACKS", raising=False)
    monkeypatch.setattr(deck_file, "DECK_FILE", tmp_path / "no-deck.html")
    out = tmp_path / "out"
    out.mkdir()
    (out / "deck.html").write_text("left by an earlier build", encoding="utf-8")
    build.write(out)
    assert not (out / "deck.html").exists(), "a deck that is no longer built must not be left to publish"
    assert (out / "daily-drill.html").is_file() and (out / "blueprint.html").is_file()


def overlay(tmp_path: Path) -> Path:
    pack = tmp_path / "pack"
    (pack / "deck").mkdir(parents=True)
    (pack / "deck" / "deck.html").write_text("<title>Our deck</title>\n<p>our words</p>", encoding="utf-8")
    return pack


def test_a_plain_build_writes_the_committed_deck_even_when_a_pack_is_configured(tmp_path, monkeypatch):
    """The public output never holds a pack (tests/test_packs.py): nor a pack's own deck."""
    pack = overlay(tmp_path)
    monkeypatch.setenv("DRILL_CONTENT_PACKS", str(pack))
    assert bank_module.read_deck() == "<title>Our deck</title>\n<p>our words</p>", "the server does read the environment"
    committed = whole_page(bank_module.DECK_FILE.read_text(encoding="utf-8"))
    assert build.deck_page() == committed
    out = tmp_path / "public"
    monkeypatch.chdir(ROOT)
    assert build.main(["--out", str(out)]) == 0
    text = (out / "deck.html").read_text(encoding="utf-8")
    assert text == committed and "our words" not in text


def test_a_pack_build_writes_that_packs_own_deck_by_the_servers_rule(tmp_path, monkeypatch):
    monkeypatch.delenv("DRILL_CONTENT_PACKS", raising=False)
    pack = overlay(tmp_path)
    assert build.deck_page([pack]) == whole_page("<title>Our deck</title>\n<p>our words</p>")
    assert build.deck_page([tmp_path / "no-pack"]) == whole_page(bank_module.DECK_FILE.read_text(encoding="utf-8")), \
        "a pack with no deck of its own gets the committed one"
    out = tmp_path / "private"
    build.write(out, packs=[pack])
    assert "our words" in (out / "deck.html").read_text(encoding="utf-8")
    source = (ROOT / "src" / "drill" / "content" / "build.py").read_text(encoding="utf-8")
    assert "deck_file.read_deck(list(packs))" in source, "one rule for which deck wins, shared with the server"
    assert "drill.server.bank" not in source.replace(":func:`drill.server.bank", ""), "the build must not import the bank: the bank imports the build"
    assert "page, _ = write(out, data, args.pack)" in source, "the build's own --pack folders, nothing from the environment"


def test_the_deck_is_a_file_of_its_own_never_inside_the_page():
    page = page_source()
    assert "__DECK_SOURCES" not in page and 'id="stage"' not in page
    assert "deck.html" in page  # the page only links to it


# ---- the page: is deck.html beside it? ------------------------------------------------------------

def test_the_page_asks_for_the_file_only_on_claude_ai_and_waits_for_nothing():
    page = page_source()
    assert page.count('fileBeside("deck.html")') == 1 and page.count("fileBeside(") == 2, "asked in one place; defined once"
    boot = page[page.index("// ---------- boot ----------"):]
    ask = 'if (window.claude && !deckOn) fileBeside("deck.html").then(there => { if (there) deckFound(); });'
    assert ask in boot, "only where claude.ai's capabilities are, and not where the deck is already known (the phone bundle)"
    assert "await fileBeside" not in page, "nothing waits for the answer"
    assert boot.index("show(\"home\"); renderHome();") < boot.index(ask), "Home is drawn first"
    local = BACKENDS[BACKENDS.index("async function localBackend()"):]
    assert "fileBeside" not in local, "the server already says whether it has a deck"
    probe = cut(BACKENDS, "async function fileBeside(name) {", "\n}\n")
    assert "headers" not in probe and "Range" not in probe, "no extra request headers: nothing the host must allow first"
    assert 'method: "HEAD"' in probe


PROBE_HARNESS = r"""
const calls = [];
let aborted = 0;
globalThis.AbortController = class { constructor() { this.signal = { aborted: false }; } abort() { if (!this.signal.aborted) { this.signal.aborted = true; aborted++; } } };
const answer = (status) => ({ ok: status >= 200 && status < 300, status });
async function probe(make) {
  calls.length = 0; aborted = 0;
  if (make) globalThis.fetch = (name, opts = {}) => { calls.push([name, opts.method || "GET", Object.keys(opts).sort().join(",")]); return make(opts.method || "GET"); };
  else delete globalThis.fetch;
  let threw = false, got = null;
  try { got = await fileBeside("deck.html"); } catch { threw = true; }
  return { got, threw, calls: calls.map(c => c[1]), names: [...new Set(calls.map(c => c[0]))], opts: [...new Set(calls.map(c => c[2]))], aborted };
}
"""


def test_the_probe_says_yes_only_for_a_file_that_is_there_and_never_throws():
    probe = cut(BACKENDS, "async function fileBeside(name) {", "\n}\n")
    got = node_run(PROBE_HARNESS + probe + r"""
    (async () => {
      const out = {};
      out.present = await probe(async () => answer(200));
      out.missing = await probe(async () => answer(404));
      out.gone = await probe(async () => answer(410));
      out.network = await probe(async () => { throw new TypeError("Failed to fetch"); });
      out.sync = await probe(() => { throw new Error("blocked"); });
      out.noHead = await probe(async m => answer(m === "HEAD" ? 405 : 200));
      out.noHeadMissing = await probe(async m => answer(m === "HEAD" ? 405 : 404));
      out.headThrows = await probe(async m => { if (m === "HEAD") throw new TypeError("refused"); return answer(200); });
      out.nothing = await probe(async () => undefined);
      out.noFetch = await probe(null);
      const keep = globalThis.AbortController; delete globalThis.AbortController;
      out.noAbort = await probe(async m => answer(m === "HEAD" ? 405 : 200));
      out.noAbortHead = await probe(async () => answer(200));
      globalThis.AbortController = keep;
      console.log(JSON.stringify(out));
    })();
    """)
    assert all(case["threw"] is False for case in got.values()), got
    yes = {name for name, case in got.items() if case["got"] is True}
    assert yes == {"present", "noHead", "headThrows", "noAbortHead"}, got
    assert all(case["got"] is False for name, case in got.items() if name not in yes), got
    # one request when the host answers HEAD; a second, GET, only when HEAD was refused
    assert got["present"]["calls"] == ["HEAD"] and got["missing"]["calls"] == ["HEAD"] and got["gone"]["calls"] == ["HEAD"]
    assert got["noHead"]["calls"] == ["HEAD", "GET"] and got["headThrows"]["calls"] == ["HEAD", "GET"]
    assert got["noHead"]["aborted"] == 1, "the GET is stopped once its headers are in, so the deck is not downloaded"
    assert got["noAbort"]["calls"] == ["HEAD"] and got["noAbort"]["got"] is False, "no way to stop a GET: don't start one"
    assert got["noFetch"]["calls"] == []
    for case in got.values():
        assert case["names"] in ([], ["deck.html"]), "only the file beside the page, by its relative name"
        assert all("headers" not in o for o in case["opts"]), case


PAGE_HARNESS = r"""
const drawn = [], events = [];
const nav = { hidden: true, href: "deck.html?from=drill", getAttribute(n) { return this[n]; }, setAttribute(n, v) { this[n] = v; } };
const quick = { href: "deck.html?from=drill&basics=map", getAttribute(n) { return this[n]; }, setAttribute(n, v) { this[n] = v; } };
const tour = { dispatchEvent: e => events.push(e.type) };
class Event { constructor(type) { this.type = type; } }
const $ = id => ({ deckNav: nav, cityTour: tour })[id];
const document = { documentElement: { hasAttribute: () => BUNDLED }, querySelectorAll: sel => { selectors.push(sel); return [nav, quick]; } };
const selectors = [];
let cur = null;
const renderHome = () => drawn.push([deckOn, nav.hidden]);
const ic = () => "";
const firstPlatformLesson = () => "first";
"""


def page_deck_code() -> str:
    page = page_source()
    return cut(page, "let deckOn = ", "\n}\n") + cut(page, "const deckStartHtml = ", "` : \"\";\n") + cut(page, "const deckPointerHtml = ", "` : \"\";\n")


def test_finding_the_file_turns_on_every_entry_point_with_one_redraw():
    got = node_run("const BUNDLED = false;" + PAGE_HARNESS + page_deck_code() + r"""
    const before = { on: deckOn, start: deckStartHtml(), pointer: deckPointerHtml("first"), link: deckLink("deck.html?from=drill&amp;basics=tour") };
    deckFound();
    deckFound();  // a second answer changes nothing
    console.log(JSON.stringify({ before, on: deckOn, navHidden: nav.hidden, nav: nav.href, quick: quick.href, drawn, events, selectors,
      start: deckStartHtml(), pointer: deckPointerHtml("first"),
      links: ["deck.html?from=drill", "deck.html?from=drill&amp;basics=map", "deck.html?from=drill&amp;basics=tour", "deck.html?from=drill&basics=map"].map(deckLink) }));
    """)
    assert got["before"] == {"on": False, "start": "", "pointer": "", "link": "deck.html?from=drill&amp;basics=tour"}, "hidden, and the server's links, until the file is found"
    assert got["on"] is True and got["navHidden"] is False
    assert got["drawn"] == [[True, False]], "one redraw, after the flag and the top bar's button are set"
    assert got["events"] == ["deckready"], "the city tour, if open, shows its deck button"
    assert got["nav"] == "deck.html#drill" and got["quick"] == "deck.html#drill-basics-map", "links already on the page are put right"
    assert got["selectors"] == ['a[href^="deck.html?from=drill"]']
    assert got["links"] == ["deck.html#drill", "deck.html#drill-basics-map", "deck.html#drill-basics-tour", "deck.html#drill-basics-map"]
    assert 'href="deck.html#drill"' in got["start"] and 'href="deck.html#drill"' in got["pointer"]
    assert "?" not in "".join(got["links"]), "claude.ai: a file's name and a plain #name only"


def test_a_lesson_on_screen_is_left_alone_when_the_file_is_found():
    got = node_run("const BUNDLED = false;" + PAGE_HARNESS + page_deck_code() + r"""
    cur = { kind: "lesson" };
    deckFound();
    console.log(JSON.stringify({ on: deckOn, drawn, navHidden: nav.hidden }));
    """)
    assert got == {"on": True, "drawn": [], "navHidden": False}


def test_the_server_and_the_phone_bundle_keep_their_links():
    got = node_run("const BUNDLED = true;" + PAGE_HARNESS + page_deck_code() + r"""
    deckFound();  // the deck is already known: nothing changes
    console.log(JSON.stringify({ on: deckOn, drawn, start: deckStartHtml(), link: deckLink("deck.html?from=drill&amp;basics=map"), nav: nav.href }));
    """)
    assert got["on"] is True and got["drawn"] == []
    assert 'href="deck.html?from=drill"' in got["start"] and got["link"] == "deck.html?from=drill&amp;basics=map" and got["nav"] == "deck.html?from=drill"
    page = page_source()
    assert page.count("deckPlain = true") == 1 and "deckOn = deckPlain = true" in cut(page, "function deckFound() {", "\n}\n"), \
        "only the file found beside the page switches the links"
    # every link to the deck the page draws goes through deckLink; the top bar's fixed one is put right by deckFound
    assert page.count("deck.html?from=drill") - page.count('deckLink("deck.html?from=drill') == 2
    assert 'id="deckNav" href="deck.html?from=drill" hidden' in page


# ---- the deck: the same three answers from a query or from a plain #name ----------------------------

ENTRY_HARNESS = r"""
function entry(search, hash, state, kept) {
  const replaced = [];
  const store = kept === undefined ? {} : { "deck.entry": kept };
  const location = { search, hash, pathname: "/deck.html" };
  const history = state === "refuses" ? { state: null, replaceState() { throw new Error("no"); } }
    : { state: null, replaceState(s, t, url) { replaced.push(url); location.hash = ""; } };
  const sessionStorage = state === "no storage" ? { getItem() { throw new Error("no"); }, setItem() { throw new Error("no"); } }
    : { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } };
  const D = {};
  ENTRY_CODE
  return { ...D.entry, replaced, hashNow: location.hash, kept: store["deck.entry"] ?? null };
}
"""


def test_the_deck_reads_where_the_visit_came_from_in_a_query_or_a_plain_hash():
    code = cut(DECK_CORE, "D.entry = (() => {", "})();\n")
    got = node_run(ENTRY_HARNESS.replace("ENTRY_CODE", code) + r"""
    console.log(JSON.stringify({
      none: entry("", ""),
      query: entry("?from=drill", ""),
      queryMap: entry("?from=drill&basics=map", ""),
      queryTour: entry("?from=drill&basics=tour", "#job"),
      queryTicket: entry("?from=drill&ticket=map", ""),
      queryWins: entry("?from=drill", "#drill-basics-map"),
      hash: entry("", "#drill"),
      hashMap: entry("", "#drill-basics-map"),
      hashTour: entry("", "#drill-basics-tour"),
      hashTicket: entry("", "#drill-ticket-tour"),
      hashStuck: entry("", "#drill-basics-map", "refuses"),
      step: entry("", "#job.3"),
      other: entry("?mode=hard", "#drill-basics-elsewhere"),
      elsewhere: entry("?from=elsewhere&basics=map", ""),
    }));
    """)
    e = lambda case: {k: got[case][k] for k in ("from", "basics", "ticket")}  # noqa: E731
    assert e("none") == {"from": None, "basics": None, "ticket": None}
    assert e("query") == e("hash") == {"from": "drill", "basics": None, "ticket": None}
    assert e("queryMap") == e("hashMap") == e("hashStuck") == {"from": "drill", "basics": "map", "ticket": None}
    assert e("queryTour") == e("hashTour") == {"from": "drill", "basics": "tour", "ticket": None}
    assert e("queryTicket") == {"from": "drill", "basics": None, "ticket": "map"}
    assert e("hashTicket") == {"from": "drill", "basics": None, "ticket": "tour"}
    assert e("queryWins") == {"from": "drill", "basics": None, "ticket": None} and got["queryWins"]["replaced"] == [], "the server's query is read as before"
    assert got["step"]["from"] is None and got["step"]["replaced"] == [] and got["step"]["hashNow"] == "#job.3", "a link to a step is left alone"
    assert got["other"]["from"] is None and got["other"]["hashNow"] == "#drill-basics-elsewhere"
    assert got["elsewhere"]["from"] == "elsewhere" and got["elsewhere"]["basics"] == "map", "as before: only from=drill counts where it is used"
    for case in ("hash", "hashMap", "hashTour", "hashTicket"):
        assert got[case]["hash"] is True and got[case]["replaced"] == ["/deck.html"] and got[case]["hashNow"] == "", case
    assert got["hashStuck"]["hash"] is True and got["hashStuck"]["hashNow"] == "#drill-basics-map", "a host that refuses the change still gets its answers"
    assert all(got[case]["hash"] is False for case in ("none", "query", "queryMap", "queryTour", "queryWins", "step", "other"))


def test_a_reload_of_the_deck_alone_still_knows_the_way_back():
    """On claude.ai the #name is taken off the address, so the tab remembers it; the server's query stays."""
    code = cut(DECK_CORE, "D.entry = (() => {", "})();\n")
    got = node_run(ENTRY_HARNESS.replace("ENTRY_CODE", code) + r"""
    console.log(JSON.stringify({
      arrive: entry("", "#drill-basics-tour"),
      reload: entry("", "", null, "#drill-basics-tour"),
      reloadAtStep: entry("", "#job.3", null, "#drill"),
      newer: entry("", "#drill", null, "#drill-basics-map"),
      query: entry("?from=drill", "", null, "#drill-basics-map"),
      junk: entry("", "", null, "#drill-basics-elsewhere"),
      noStore: entry("", "#drill-basics-map", "no storage"),
      noStoreReload: entry("", "", "no storage"),
    }));
    """)
    e = lambda case: {k: got[case][k] for k in ("from", "basics", "ticket")}  # noqa: E731
    assert got["arrive"]["kept"] == "#drill-basics-tour"
    assert e("reload") == {"from": "drill", "basics": "tour", "ticket": None} and got["reload"]["hash"] is False
    assert e("reloadAtStep") == {"from": "drill", "basics": None, "ticket": None}
    assert got["reloadAtStep"]["hashNow"] == "#job.3" and got["reloadAtStep"]["replaced"] == [], "the deck's own step link is left alone"
    assert e("newer") == {"from": "drill", "basics": None, "ticket": None} and got["newer"]["kept"] == "#drill", "the newest visit wins"
    assert e("query") == {"from": "drill", "basics": None, "ticket": None} and got["query"]["kept"] == "#drill-basics-map", "the server never reads or writes it"
    assert e("junk") == {"from": None, "basics": None, "ticket": None}
    assert e("noStore") == {"from": "drill", "basics": "map", "ticket": None}, "without storage the visit itself still works"
    assert e("noStoreReload") == {"from": None, "basics": None, "ticket": None}
    # the shell's return link asks the same question, and can't throw without storage
    shown = node_run(r"""
    const run = (search, hash, protocol, kept) => {
      const location = { search, hash, protocol };
      const sessionStorage = kept === "throws" ? { getItem() { throw new Error("no"); } } : { getItem: () => kept ?? null };
      """ + cut(SHELL, "const fromCourse = () => {", "\n};\n") + r"""
      return fromCourse();
    };
    console.log(JSON.stringify([run("?from=drill", "", "https:"), run("", "#drill-basics-map", "https:"), run("", "", "https:", "#drill"),
      run("", "#job.3", "https:", "#drill-basics-tour"), run("", "", "file:", "throws"),
      run("", "", "https:"), run("", "", "https:", "throws"), run("", "#job.3", "https:", "elsewhere")]));
    """)
    assert shown == [True, True, True, True, True, False, False, False]


def test_every_reader_in_the_deck_uses_the_one_answer():
    engine = ROOT / "deck" / "src" / "engine"
    shift, boot = ((engine / name).read_text(encoding="utf-8") for name in ("39-shift.js", "90-boot.js"))
    assert 'const origin=()=>Deck.entry.from==="drill"?Deck.entry.basics||Deck.entry.ticket:null;' in shift
    assert 'if (!still && !asked && D.entry.from === "drill") {' in boot
    assert 'if (["map", "tour"].includes(D.entry.basics || D.entry.ticket)) D.shift.open();' in boot
    for text in (shift, boot, DECK_CORE):
        assert 'get("from")==="drill"' not in text.replace(" ", "")
    # a first visit still gets the deck's own short tour when it arrived by the plain #name
    assert "!(location.hash.length > 1 && !(D.entry.hash && /^#drill(-|$)/.test(location.hash)))" in boot
    built = (ROOT / "src" / "drill" / "content" / "deck.html").read_text(encoding="utf-8")
    assert "D.entry = (() =>" in built or "D.entry = (() =\\u003e" in built or "D.entry=" in built, "node deck/build.mjs, then commit deck.html"


def test_the_first_shift_never_opens_over_a_place_the_address_names():
    """The way back is remembered for the tab, so a later link to a step, a word or Practice, or a
    reload further on, must not bring the first shift back. The deck's own first step is its start."""
    boot = (ROOT / "deck/src/engine/90-boot.js").read_text(encoding="utf-8")
    rule = next(line for line in boot.splitlines() if line.strip().startswith("asked = "))
    asked = node_run("""
      const indexOfId = id => ["mission", "job"].indexOf(id);
      const ask = link => { let asked = false; RULE; return asked; };
      console.log(JSON.stringify([
        ask(null), ask({ id: "mission", beat: 0 }), ask({ id: "mission", beat: 1 }), ask({ id: "job", beat: 0 }),
        ask({ codex: "plan" }), ask({ practice: "" }), ask({ practice: "one" }),
      ]));
    """.replace("RULE", rule))
    assert asked == [False, False, True, True, True, True, True]


def test_the_return_links_work_without_a_query():
    """The films' way back, which works on claude.ai: a relative "./" and a plain #name."""
    line = next(ln for ln in SHELL.splitlines() if "location.protocol === \"file:\") return true;" in ln)
    assert 'new URLSearchParams(location.search).get("from") === "drill"' in line, "the server's query, as before"
    assert "/^#drill(-|$)/.test(location.hash)" in line, "and the plain #name"
    assert 'back.href = location.protocol === "file:" ? "index.html" : "./";' in SHELL
    shift = (ROOT / "deck" / "src" / "engine" / "39-shift.js").read_text(encoding="utf-8")
    # Reopen the shift from several launchers without reloading the same deck.
    routes = node_run("""
      const Deck = {entry: {from: "drill", basics: "tour"}}, location = {protocol:"file:"};
      let fromChapters=false, state={at:1};
    """ + shift[shift.index("const origin="):shift.index("const lines=")] + """
      const back = () => { returnToMap(); return [exitName(),location.href]; };
      const tour = back();
      Deck.entry.basics = "map";
      location.protocol = "https:";
      const map = back();
      fromChapters = true;
      const chapter = exitName();
      fromChapters = false;
      Deck.entry.basics = null;
      const practice = exitName();
      state.at = 5;
      console.log(JSON.stringify([tour,map,chapter,practice,exitName()]));
    """)
    assert routes == [["Back to map", "index.html#tour-platform"], ["Back to map", "./#track-platform"],
                      "Back to chapter map", "Exit shift", "Back to briefing"]
    engine = (build.STORY / "engine.js").read_text(encoding="utf-8")
    assert 'href="${APP_URL}#${esc(B.start.lesson)}"' in engine and 'const APP_URL = "./"' in "".join(build.story_sources().values())
    page = page_source()
    assert 'raw === "tour-platform"' in page and "TRACKS.find(tr => tr.key === raw)" in page, "the page opens both #names the deck returns with"
