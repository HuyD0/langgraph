"""The street (page/street.js, page/street.css): the welcome's scene while Home is about a lesson of the first
phase, the hotel window each lesson of "use-case" owns, the flight into it, and the light on the done screen.
The page's own functions are lifted from the source and run by node against stand-in elements."""

from __future__ import annotations

import base64
import re

from test_welcome import BASE, keyframes, run

from drill.content.build import PAGE_PARTS, build_page, page_source
from drill.content.modules.use_case import MODULE

JS = (PAGE_PARTS / "street.js").read_text(encoding="utf-8")
CSS = (PAGE_PARTS / "street.css").read_text(encoding="utf-8")
# Where the painting shows each lesson's window, in lesson order: the middle, on a picture of 1000 by 667.
PAINTED = [(640, 272), (640, 454), (556, 276), (556, 425), (513, 277), (511, 408), (783, 272)]
# Each picture, and the rule in page.html that puts it on the elements page/street.js draws.
PICTURES = {"sapporo-street": ".st-far, .st-far::before, .st-far::after", "sapporo-hotel": ".st-near, .st-near::after, .st-win > i", "paper-crane": ".st-crane"}

# A path of two phases and a track, with saved progress a test can set.
PATH = """
  const MOD = { "use-case": { id: "use-case", lessons: ["u1", "u2", "u3", "u4", "u5", "u6", "u7"] } };
  const done = new Set(), opened = new Set();
  const isDoneL = id => done.has(id), started = id => opened.has(id) || done.has(id);
  const phaseIdx = id => id[0] === "p" ? null : id[0] === "d" ? 1 : 0;   // u and f: Frame; d: Design; p: the Platform track
"""
NAMES = ("STREET_MODULE", "ST_FRAME", "ST_WINDOWS", "streetLessons", "streetHas", "streetScene", "streetLights")
ART = (*NAMES, "uiNode", "stShare", "streetWindow", "streetArt")


def test_the_street_is_the_scene_for_the_first_phase_and_nothing_else():
    got = run("""
      return { offered: streetScene("u1", false, undefined), later: streetScene("f1", false, undefined), otherPhase: streetScene("d1", false, "u7"),
        platform: streetScene("p1", false, undefined), doneToday: streetScene("d1", true, "f9"), doneElsewhere: streetScene("u2", true, "p1"),
        complete: streetScene(null, true, "u7") };
    """, *NAMES, before=PATH)
    assert got == {"offered": True, "later": True, "otherPhase": False, "platform": False, "doneToday": True, "doneElsewhere": False, "complete": False}, \
        "a done day is about the lesson just finished, any other day about the lesson offered, and a finished path keeps the rooftops"
    page = page_source()
    home = page[page.index("function renderHome("):page.index("// ---------- build it for real")]
    assert "if (streetScene(tid, dawn, finishedToday())) {" in home and "streetDress(hello.querySelector(\".wl-scene\"), streetLights(tid));" in home
    waiting = page[page.index("function renderWaiting("):page.index("async function progressKnown(")]
    assert "street" not in waiting, "while progress may still arrive the scene is today's"


def test_each_window_shows_its_own_lessons_progress():
    got = run("""
      const none = streetLights("u1"); ["u1", "u3"].forEach(id => done.add(id));
      return { none, some: streetLights("u2"), elsewhere: streetLights("p1") };
    """, *NAMES, before=PATH)
    assert got["none"] == ["st-next", "", "", "", "", "", ""]
    assert got["some"] == ["st-lit", "st-next", "st-lit", "", "", "", ""], "a finished lesson's window stays lit, the next one glows"
    assert got["elsewhere"] == ["st-lit", "", "st-lit", "", "", "", ""], "with the next lesson elsewhere no window is marked next"
    windows = re.search(r"const ST_WINDOWS = \[(\[.*\])\];", JS)
    assert windows and len(re.findall(r"\[", windows[1])) == len(MODULE.lessons) == 7, "one window for each lesson of the module"


def rules(css: str) -> list[tuple[str, dict[str, str]]]:
    """Each rule outside a media query, in order: its selector, and its declarations by name."""
    css = re.sub(r"/\*.*?\*/", "", css, flags=re.S)
    css = re.sub(r"@(?:media|keyframes)[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}", "", css)
    return [(sel.strip(), dict(re.findall(r"([\w-]+)\s*:\s*([^;]+)", body))) for sel, body in re.findall(r"([^{}]+)\{([^{}]*)\}", css)]


def said(selector: str, prop: str) -> str | None:
    """What the last rule with exactly this selector says about one property."""
    return next((d[prop].strip() for sel, d in reversed(rules(CSS)) if sel == selector and prop in d), None)


def test_each_lesson_lights_its_own_window_on_the_painting():
    windows = run("return ST_WINDOWS;", "ST_WINDOWS")
    assert len(windows) == len(PAINTED) == len(MODULE.lessons)
    for n, ((x, y, w, h), (px, py)) in enumerate(zip(windows, PAINTED, strict=True), 1):
        assert abs(x - px) <= 4 and abs(y - py) <= 4, f"lesson {n} is not on its own window"
        assert 15 < w < 60 and 60 < h < 115, f"window {n} is not the size of a painted window"


def test_a_window_is_drawn_lit_when_its_lesson_is_done_and_dark_until_then():
    assert said(".st-lamp", "opacity") == "0" and said(".st-win b", "opacity") == "0", "a window starts dark"
    assert said(".st-win.st-lit .st-lamp", "opacity") == "1", "a finished lesson's window shows its lit glass"
    assert float(said(".st-win.st-lit b", "opacity") or 0) > .4, "and light on the wall around it"
    for part in (".st-lamp", "b"):
        assert "infinite" in (said(f".st-win.st-next {part}", "animation") or ""), "the next lesson's window breathes"
    # windows 1 and 2 are painted lit: dark glass and a shade cover them until their lesson is done
    first_two = ".st-win:is(.st-w1, .st-w2)"
    assert said(".st-night", "display") == "none" and said(f"{first_two} .st-night", "display") == "block"
    assert said(f"{first_two}::before", "content") == '""' and "var(--sky)" in said(f"{first_two}::before", "background")
    assert said(f"{first_two}.st-lit .st-night", "display") == "none" and said(f"{first_two}.st-lit::before", "display") == "none"
    order = [sel for sel, _ in rules(CSS)]
    assert order.index(".st-night") < order.index(f"{first_two} .st-night") < order.index(f"{first_two}.st-lit .st-night")


def test_the_painting_never_takes_a_tap():
    for part in (".st-art", ".st-fly"):
        assert said(part, "pointer-events") == "none", part
    assert "pointer-events: auto" not in CSS and "pointer-events: all" not in CSS


def test_on_a_phone_both_rows_of_windows_stand_in_the_clear():
    """The windows must be above the dark behind the words, inside the scene, and left of the hero's hand."""
    phone = CSS[CSS.index("@media (max-width: 700px)"):]
    height, left, top = (float(n) for n in re.search(r"\.wl-street \.st-art \{ height: (\d+)px; right: auto; left: max\((-?\d+)px, 100% - \d+px\); top: (-?\d+)px;", phone).groups())
    clear = float(re.search(r"\.wl-street \.wl-scrim \{ background: linear-gradient\(180deg, transparent (\d+)px", phone)[1])
    dark = float(re.search(r"var\(--sky\) (\d+)px\); \}", phone)[1])
    welcome = (PAGE_PARTS / "welcome.css").read_text(encoding="utf-8")
    words = float(re.search(r"\.wl-say \{ max-width: none;[^}]*padding: (\d+)px", welcome)[1])
    scale = height / 667
    assert clear < words and top + height >= dark, "the dark is full before the painting ends"
    for n, (x, y, w, h) in enumerate(run("return ST_WINDOWS;", "ST_WINDOWS")[:6], 1):
        assert top + (y - h / 2) * scale > 0 and left + (x - w / 2) * scale > 0, f"window {n} is cut off"
        faded = top + (y + h / 2) * scale - clear
        assert faded <= h * scale * .25, f"window {n} is under the dark"
        assert left + (x + w / 2) * scale < 110, f"window {n} is behind the hero's hand"


def line(value: str, of: float) -> float:
    """What "calc(271px + 78.3%)", "-19%" or "155px" comes to, when 100% is `of`."""
    parts = re.findall(r"([+-]?) ?(\d+(?:\.\d+)?)(px|%)", value)
    assert parts and re.fullmatch(r"(?:calc\()?[-+ \d.px%]+\)?", value), value
    return sum((-1 if sign == "-" else 1) * float(n) * (1 if unit == "px" else of / 100) for sign, n, unit in parts)


def dark(x: float, width: float) -> float:
    """How dark the side behind the words is at x, from 0 to 1 (the first gradient of the scrim)."""
    side = said(".wl-street .wl-scrim", "background").split("linear-gradient(90deg, ")[1].split("radial-gradient")[0]
    at = [(0.0, .95)]
    for share, percent, most in re.findall(r"(?:var\(--sky\) (\d+)%, transparent\)|transparent) min\(([\d.]+)%, (\d+)px\)", side):
        at.append((min(float(percent) / 100 * width, float(most)), float(share or 0) / 100))
    assert len(at) == 6
    for (a, before), (b, after) in zip(at, at[1:]):
        if x <= b:
            return before + (after - before) * (x - a) / (b - a)
    return 0


def test_on_a_desktop_windows_3_to_6_stand_in_the_clear_at_every_height():
    """The scene is 1160px wide, and as high as 46% of the window: 420px on a laptop, 497 at 1080, 540 on the biggest screens.
    The hero is painted in a square 1.22 scenes high at the right edge; his hand starts 12.7% across it (measured in Chrome)."""
    width = 1160
    for scene in (420, 483, 497, 540):
        high, top = (line(said(".wl-street .st-art", p), scene) for p in ("height", "top"))
        wide = high * 1000 / 667
        left = width - line(said(".wl-street .st-art", "right"), width) - wide
        assert said(".wl-street .st-art", "transform") is None
        assert top + high >= scene + 7, f"at {scene}px the painting ends inside the scene when it leans"
        hand = width - 1.22 * scene * (1 - .127)
        for n, (x, y, w, h) in enumerate(run("return ST_WINDOWS;", "ST_WINDOWS")[:6], 1):
            x, y, w, h = (v / 1000 * wide for v in (x, y, w, h))
            assert top + y - h / 2 > 0 and top + y + h / 2 < scene, f"window {n} is cut off at {scene}px"
            assert dark(left + x, width) < .25, f"window {n} is under the dark behind the words at {scene}px"
            if n > 2:
                assert left + x + w / 2 < hand, f"window {n} is behind the hero's hand at {scene}px"


def test_on_an_upright_tablet_the_next_lessons_row_stands_above_the_words():
    tablet = re.search(r"@media \(min-width: 701px\) and \(max-width: 999px\) and \(min-height: 1000px\) \{(.*?)\n\}", CSS, re.S)[1]
    first, later = (re.search(rf"\.wl-street{more} \{{ --band: ([^;]+);", tablet)[1] for more in ("", re.escape(".returning:not(.dawn, .gs-words)")))
    # The most the words take there, measured in Chrome: they stand in the middle of the scene, so what is left is halved.
    for scene in (460, 471, 497, 540):
        for band, words in ((first, 377), (later, 327)):
            assert 40 < line(band, scene) <= (scene - words) / 2, f"at {scene}px the dark begins under the first words"
    art = re.search(r"\.wl-street \.st-art \{([^}]*)\}", tablet)[1]
    lower = re.search(r"\.st-art:has\(:is\(\.st-w2, \.st-w4, \.st-w6\)\.st-next\) \{ transform: translate\(-64%, -(\d+)%\)", tablet)[1]
    upper = re.search(r"transform: translate\(-64%, -(\d+)%\)", art)[1]
    assert "top: calc(var(--band) / 2)" in art
    for n, (_, y, _, _) in enumerate(run("return ST_WINDOWS;", "ST_WINDOWS"), 1):
        row = float(lower if n in (2, 4, 6) else upper)
        assert abs(y / 667 * 100 - row) < 4.5, f"window {n} is not in the band when its lesson is next"
    assert "mask: linear-gradient(180deg, transparent calc(var(--band) - 22px), var(--sky) var(--band))" in tablet


def test_where_the_words_reach_the_first_windows_they_carry_their_own_dark():
    narrow = re.search(r"@media \(min-width: 1000px\) and \(max-width: 1099px\) \{(.*?)\}\n", CSS, re.S)[1]
    desk = re.search(r"@media \(min-width: 1000px\) \{\n(.*?)\n\}", CSS, re.S)[1]
    assert int(re.search(r"\.wl-warm \{ max-width: (\d+)px", narrow)[1]) <= 400, "the small line turns before the first window"
    assert re.search(r"h1, [^{]*\.wl-lesson \{ text-shadow: ", desk) and desk.count("var(--sky)") >= 8, "the greeting carries its own dark"


def test_the_painting_is_decoration_with_each_window_in_its_place():
    got = run("""
      const art = streetArt(["st-lit", "st-next", "", "", "", "", ""]), near = art.children[1];
      return { attrs: art.attrs, planes: art.children.map(c => c.className), panes: near.children.map(p => [p.className, p.style.props]), markup: all(art).filter(n => n.html).length, text: text(art) };
    """, *ART, before=PATH)
    assert got["attrs"] == {"aria-hidden": "true"} and got["text"] == "" and got["markup"] == 0
    assert got["planes"] == ["wl-par st-far", "wl-par st-near"], "the hotel stands in front of the street"
    assert [name for name, _ in got["panes"]][:3] == ["st-win st-w1 st-lit", "st-win st-w2 st-next", "st-win st-w3"]
    assert got["panes"][0][1] == {"left": "61.67%", "top": "34.175%", "width": "4.62%", "height": "13.598%"}


def test_the_painting_is_put_into_the_welcomes_scene():
    """streetDress on a scene with the welcome's own layers: what is left, in order from the back."""
    got = run("""
      const layer = c => { const n = el("div"); n.className = "wl-layer " + c; n.remove = () => scene.children.splice(scene.children.indexOf(n), 1);
        n.replaceWith = x => scene.children.splice(scene.children.indexOf(n), 1, x); n.before = x => scene.children.splice(scene.children.indexOf(n), 0, x); return n; };
      const scene = el("div"); scene.prepend = n => scene.children.unshift(n);
      scene.children = ["hello-sweep", "wl-par wl-neons", "wl-par wl-haze", "wl-par wl-rain back", "wl-scrim", "wl-par wl-figure", "wl-par wl-rain front", "wl-par wl-motes", "wl-flash"].map(layer);
      scene.querySelector = sel => scene.children.find(n => sel.split(".").filter(Boolean).every(c => n.className.split(" ").includes(c)));
      streetDress(scene, ["st-lit", "st-next", "", "", "", "", ""]);
      const near = scene.children[0].children[1];
      return { layers: scene.children.map(n => n.className), flakes: scene.children.filter(n => n.className.includes("st-snow")).map(n => n.children.map(c => c.tag)),
        crane: scene.children.find(n => n.className.includes("st-sky")).children.map(n => n.className), panes: near.children.map(n => n.className) };
    """, *ART, "streetSnow", "streetDress", before=PATH)
    assert got["layers"] == ["st-art", "wl-layer hello-sweep", "wl-layer wl-par wl-haze", "wl-layer wl-par st-snow back", "wl-layer wl-scrim", "wl-layer wl-par st-sky",
                             "wl-layer wl-par wl-figure", "wl-layer wl-par st-snow front"], "the painting is at the back, snow for the rain, the crane behind the hero, and no neon, motes or flash"
    assert got["flakes"] == [["i"], ["i"]] and got["crane"] == ["st-crane"]
    assert got["panes"][:2] == ["st-win st-w1 st-lit", "st-win st-w2 st-next"] and len(got["panes"]) == 7


def test_the_words_and_the_hero_are_the_welcomes_own():
    assert "wl-say" not in JS and "wl-cut" not in JS + CSS and "wl-breathe" not in JS + CSS and "wl-blink" not in JS + CSS, "the hero is never redrawn, resized or restyled here"
    assert not re.search(r"\.wl-figure\s*[,{]", CSS)
    assert "innerHTML" not in JS and "insertAdjacentHTML" not in JS, "everything is built as elements"
    for part in (".wl-neons", ".wl-motes", ".wl-flash", ".wl-rain.back", ".wl-rain.front", ".wl-figure"):
        assert part in JS and f'class="wl-layer{" wl-par" if part != ".wl-flash" else ""} {part[1:].replace(".", " ")}"' in page_source(), f"{part} is still a layer of the welcome's scene"
    assert BASE  # the welcome's words are tested in test_welcome.py; the street changes none of them


FLY = PATH + """
  const listeners = [], timers = [], body = [];
  let hidden = false, box = { left: 700, top: 200, width: 40, height: 80 };
  const motionOn = () => !hidden, innerWidth = 1366, innerHeight = 860;
  const tokenMs = name => ({ "--dur-flight": 1500, "--dur-flight-again": 360 })[name];
  const listen = where => (type, f, o) => { const l = { where, type, f, o }; listeners.push(l); o.signal.addEventListener("abort", () => listeners.splice(listeners.indexOf(l), 1)); };
  const addEventListener = listen("window"); document.addEventListener = listen("document");
  const setTimeout = (f, ms) => { timers.push({ f, ms }); return timers.length; }, clearTimeout = n => { if (timers[n - 1]) timers[n - 1].off = true; };
  document.querySelector = () => box && { getBoundingClientRect: () => box };
  const make = document.createElement; document.createElement = tag => { const n = make(tag); n.addEventListener = (type, f, o) => { n.on = { type, f, o }; }; return n; };
  document.body = { append(n) { body.push(n); n.remove = () => body.splice(body.indexOf(n), 1); } };
"""
FLYING = (*ART, "streetFlight", "streetAim", "streetFly", "STREET_LATE")


def test_the_scenes_button_opens_a_frame_lesson_first_and_then_plays_the_flight():
    got = run("""
      const out = {}, press = id => { calls.length = 0; const took = streetOpen({ dataset: { open: id } }), drawn = body.length; if (streetEnd) streetEnd(); return [took, [...calls], drawn]; };
      for (const id of ["u1", "f1", "d1", "p1", "nope"]) out[id] = press(id);
      opened.add("u1"); hidden = true; out.hiddenTab = press("u1");
      return out;
    """, *FLYING, "streetOpen", before="let streetEnd = null;" + FLY + """
      const calls = [], knownLesson = id => id === "nope" ? null : id, openLesson = id => calls.push([id, body.length]);
    """)
    assert got["u1"] == [True, [["u1", 0]], 1], "the lesson is open before anything plays over it"
    assert got["f1"] == [True, [["f1", 0]], 1], "a later Frame lesson goes in at the first window"
    assert all(got[k] == [False, [], 0] for k in ("d1", "p1", "nope", "hiddenTab")), "anything else is left to the page's own line, unopened here"
    page = page_source()
    events = page[page.index("// ---------- events ----------"):]
    first, fly, plain = (events.index(s) for s in ('if (t.closest("[data-first-path]")) firstPath();', 'const go = t.closest(".wl-go"); if (go && streetOpen(go)) return;', 'const open = t.closest("[data-open]")'))
    assert first < fly < plain


def test_the_flight_is_short_ends_at_a_press_and_leaves_nothing_behind():
    got = run("""
      const out = {};
      const play = id => { streetFlight(id)(); const f = body[0]; return { cls: f.className, hidden: f.attrs["aria-hidden"], ms: timers.at(-1).ms, types: listeners.map(l => l.type), n: body.length }; };
      const clean = () => [body.length, listeners.length, streetEnd === null, timers.at(-1).off === true];
      out.first = play("u1"); const fly = body[0];
      fly.on.f({ target: fly.children[0] }); out.child = body.length; fly.on.f({ target: fly }); out.cleared = clean();
      play("u1"); timers.at(-1).f(); out.timed = clean();
      opened.add("u1"); out.again = play("u1");
      out.ends = {};
      for (const type of ["pointerdown", "keydown", "wheel", "visibilitychange"]) { if (!body.length) play("u1"); listeners.find(l => l.type === type).f(); out.ends[type] = clean(); }
      play("u1"); play("u1"); out.twice = body.length; streetEnd();
      out.passive = (play("u1"), listeners.filter(l => l.where === "window").every(l => l.o.passive));
      return out;
    """, *FLYING, before="let streetEnd = null;" + FLY)
    assert got["child"] == 1 and got["cleared"] == [0, 0, True, True], "it is over when its own light has cleared, not one of its parts"
    assert got["first"]["ms"] == 2500 and got["again"]["ms"] == 1360, "the timer only catches a flight that never ends: it leaves a late first frame a second"
    assert got["first"]["cls"] == "st-fly" and got["first"]["hidden"] == "true" and got["first"]["n"] == 1
    assert got["again"]["cls"] == "st-fly brief", "a lesson opened before gets the short one"
    assert sorted(got["first"]["types"]) == ["keydown", "pointerdown", "visibilitychange", "wheel"]
    assert got["timed"] == [0, 0, True, True] and all(v == [0, 0, True, True] for v in got["ends"].values()), got["ends"]
    assert got["twice"] == 1 and got["passive"], "one at a time, and a press is only noticed, never held back"
    assert "preventDefault" not in JS and "stopPropagation" not in JS
    tokens = (PAGE_PARTS.parent / "tokens.css").read_text(encoding="utf-8")
    assert int(re.search(r"--dur-flight: (\d+)ms", tokens)[1]) <= 1500 and int(re.search(r"--dur-flight-again: (\d+)ms", tokens)[1]) < 400
    fly = re.search(r"\.st-fly \{([^}]*)\}", CSS)[1]
    assert "pointer-events: none" in fly and "position: fixed" in fly and "overflow: hidden" in fly


def test_the_flight_goes_in_at_the_lessons_own_window_and_it_is_lit():
    got = run("""
      done.add("u1"); const lights = id => { streetFlight(id)(); const f = body[0], near = f.children[0].children[1]; streetEnd();
        return [near.children.map(p => p.className.includes("st-lit")), f.style.props["--wx"]]; };
      return ["u3", "f1"].map(lights);
    """, *FLYING, before="let streetEnd = null;" + FLY)
    assert got == [[[True, False, True] + [False] * 4, "55.71%"], [[True] + [False] * 6, "63.98%"]], "its light fills the screen, so it must be on"


def test_the_painting_covers_the_screen_and_brings_the_window_to_the_middle():
    got = run("""
      const out = [];
      for (const [vw, vh] of [[375, 812], [320, 640], [1366, 860], [2560, 1080]]) for (let n = 0; n < 7; n++) for (const from of [[0, 0], [vw * .6, vh * .3], [vw, vh]]) {
        const a = streetAim(n, from, vw, vh), h = a.width * 667 / 1000, [x, y] = ST_WINDOWS[n];
        out.push([a.left <= 0 && a.top <= 0 && a.left + a.width >= vw - .01 && a.top + h >= vh - .01,
          Math.abs(a.left + x / 1000 * a.width + a.dx - vw / 2) < .01 && Math.abs(a.top + y / 667 * h + a.dy - vh / 2) < .01]);
      }
      return out;
    """, *FLYING, before="let streetEnd = null;" + FLY)
    assert len(got) == 84 and all(covers and centred for covers, centred in got)


def test_the_done_screen_lights_the_lessons_window_and_says_so():
    got = run("""
      ["u1", "u2"].forEach(id => done.add(id));
      let marked = null; const none = streetDone("f1");
      const make = document.createElement;
      document.createElement = tag => { const n = make(tag); n.querySelector = sel => ({ classList: { add: c => { marked = [sel, c]; } } }); return n; };
      const art = streetDone("u2");
      return { none, marked, states: art.children[1].children.map(p => p.className) };
    """, *ART, "streetDone", before=PATH)
    assert got["none"] is None, "every other lesson keeps its panorama"
    assert got["marked"] == [".st-win.st-w2", "st-new"] and got["states"][:3] == ["st-win st-w1 st-lit", "st-win st-w2 st-lit", "st-win st-w3"]
    page = page_source()
    screen = page[page.index("function showDone("):page.index("let toastTimer")]
    assert "const street = streetDone(id);" in screen and 'panorama.dataset.city = doneN === ids.length ? "dawn" : city;' in screen
    assert 'if (street) { panorama.classList.add("st-view"); panorama.append(street); } else panorama.dataset.city' in screen, "the hotel is put on the screen"
    assert re.search(r"uiNode\([^\n]*newstk[^\n]*panorama", screen), "in the box that holds the sticker"
    for part, frames in ((".st-lamp", "st-on"), ("b", "st-on-halo")):
        assert (said(f".st-win.st-new {part}", "animation") or "").startswith(f"{frames} var(--dur-big) "), "and the light comes on"
    assert said(".st-view .st-art", "width") and said(".newstk .panorama.st-view", "background") == "var(--sky)"
    assert screen.count("You lit this lesson’s window in the hotel, and it stays lit.") == 1


def test_the_streets_loops_follow_the_house_rules():
    frames = keyframes(CSS)
    assert len(frames) >= 10
    for name, body in frames.items():
        props = set(re.findall(r"([a-z-]+)\s*:", re.sub(r"[\d.%,\s]+\{", "{", body)))
        assert props <= {"transform", "opacity"}, (name, props)
    used = re.findall(r"animation: (st-[\w-]+)", CSS)
    assert set(used) == set(frames), "every movement is used, and every one used exists"
    loops = [rule for rule in re.findall(r"animation:[^;}]*", CSS) if "infinite" in rule]
    assert loops and all("var(--since, 0ms)" in rule for rule in loops), "a redraw of Home carries on where the loops were"
    for rule in re.findall(r"(?:animation|transition)[\w-]*\s*:[^;}]*", CSS):
        assert not re.search(r"(?<![\w-])\d*\.?\d+m?s\b", rule.replace("var(--since, 0ms)", "")), f"a duration written out instead of a token: {rule}"
    for name in re.findall(r"\.st-(?:fly|light)[^{]*\{([^}]*)\}", CSS):
        assert "infinite" not in name, "the flight plays once"
    assert "prefers-reduced-motion" not in CSS and "data-theme" not in CSS, "motion for everyone, and one night scene in every look"
    assert not re.search(r"(?<![\w&])#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(", CSS), "every colour is a token"
    tokens = (PAGE_PARTS.parent / "tokens.css").read_text(encoding="utf-8")
    for name in set(re.findall(r"var\((--[\w-]+)", CSS)) - {"--since", "--wx", "--wy", "--dx", "--dy", "--fly", "--near", "--far", "--amp", "--band"}:
        assert f" {name}:" in tokens, name


def test_the_streets_pictures_ride_in_the_page_once_each():
    source, html = page_source(), build_page()
    template = (PAGE_PARTS.parent / "page.html").read_text(encoding="utf-8")
    drawn = set(run("""
      return [streetArt(["", "", "", "", "", "", ""]), uiNode("i", "st-crane")].flatMap(n => all(n)).flatMap(n => n.className.split(" "));
    """, *ART, before=PATH))
    for name, selector in PICTURES.items():
        assert re.findall(rf"^(.*) \{{ background-image:\n/\*INCLUDE page/{name}\.webp\*/\n  ; \}}", template, re.M) == [selector], f"{name} is on the elements it belongs to"
        assert set(re.findall(r"\.([\w-]+)", selector)) <= drawn, f"{name}: the page draws those elements"
        image = (PAGE_PARTS / f"{name}.webp").read_bytes()
        assert image.startswith(b"RIFF") and image[8:12] == b"WEBP", name
        data = 'url("data:image/webp;base64,' + base64.b64encode(image).decode("ascii") + '")'
        assert source.count(data) == 1 and html.count(data) == 1, name
    assert ".wl-hero.wl-street::before, .wl-street .hello-sweep { display: none; }" in CSS, "the rooftop picture is not decoded behind the street"
