"""How the lesson's feedback and reward moments feel: the answer motion in Check, the clue that slides
down, the step that slides in from the side you are heading to, the done screen's order and its tick,
the Explain gaps and the bottom bar. These read the assembled page, and run its small helpers in node."""

import json
import re
import shutil
import subprocess

import pytest

from drill.content.build import page_source


def cut(page: str, start: str, end: str) -> str:
    return page[page.index(start):page.index(end, page.index(start))]


def run_js(js: str, extra: str) -> object:
    node = shutil.which("node")
    if not node:
        pytest.skip("node is not installed")
    script = extra + "\nconsole.log(JSON.stringify((() => { " + js + " })()));"
    out = subprocess.run([node, "-e", script], capture_output=True, text=True, encoding="utf-8")
    assert out.returncode == 0, out.stderr[-800:]
    return json.loads(out.stdout)


def keyframes(page: str, name: str) -> str:
    return re.search(rf"@keyframes {re.escape(name)} \{{((?:[^{{}}]*\{{[^{{}}]*\}})*)\s*\}}", page).group(1)


def test_a_step_slides_in_from_the_side_you_are_heading_to_and_never_past_the_screen():
    page = page_source()
    step = cut(page, "function setStep(", "// One primary action per step.")
    assert "translateX(${stepSlide(pane, i > was)}px)" in step, "forward comes from the right, Back from the left"
    assert "translateY(6px)" not in step, "the old rise is replaced, not played as well"
    slide = cut(page, "function stepSlide(", "\n}\n") + "\n}\n"
    out = run_js("""
      const pane = right => ({ getBoundingClientRect: () => ({ right }) });
      return [stepSlide(pane(700), true), stepSlide(pane(359), true), stepSlide(pane(375), true), stepSlide(pane(400), true), stepSlide(pane(359), false)];
    """, extra="const document = { documentElement: { clientWidth: 375 } };\n" + slide)
    assert out[1:] == [16, 0, 0, -28], "on a phone the pane only uses the room beside it, so nothing scrolls sideways"
    assert out[0] == 0
    wide = run_js("return stepSlide({ getBoundingClientRect: () => ({ right: 1063 }) }, true);",
                  extra="const document = { documentElement: { clientWidth: 1366 } };\n" + slide)
    assert wide == 28
    assert '.stepper.entering .stepbtn[aria-current="step"] i { animation: step-fill var(--dur-step) var(--ease-out); }' in page
    assert "clip-path" in keyframes(page, "step-fill"), "the bar fills from the left and is left as it was"


def test_the_move_helper_takes_a_curve_token_and_a_plain_duration():
    page = page_source()
    move = cut(page, "function fxMove(", "\n}\n") + "\n}\n"
    out = run_js("""
      const seen = [], el = { animate: (frames, o) => seen.push(o) };
      fxMove(el, []); fxMove(el, [], "--dur-slide", "--ease-pop"); fxMove(el, [], 320);
      hidden = true; fxMove(el, [], 320);
      return seen;
    """, extra="""
      let hidden = false; const motionOn = () => !hidden;
      const tokens = { "--dur-step": "400ms", "--dur-slide": "260ms", "--ease-out": " cubic-bezier(.2, .7, .3, 1)", "--ease-pop": " cubic-bezier(.2, 1.5, .4, 1)" };
      const document = { documentElement: {} }, getComputedStyle = () => ({ getPropertyValue: n => tokens[n] || "" });
    """ + move)
    assert out == [
        {"duration": 400, "easing": "cubic-bezier(.2, .7, .3, 1)"},
        {"duration": 260, "easing": "cubic-bezier(.2, 1.5, .4, 1)"},
        {"duration": 320, "easing": "cubic-bezier(.2, .7, .3, 1)"},
    ], "nothing moves in a hidden tab"


def test_a_check_answer_moves_once_on_the_press_and_the_clue_slides_down():
    page = page_source()
    pick = cut(page, "function checkPick(", "\n}\n")
    assert pick.rstrip().endswith("checkFeel(k, k === ans);"), "the motion follows the redraw the answer caused"
    feel = cut(page, "function checkFeel(", "\n}\n") + "\n}\n"
    out = run_js("""
      const moved = [], sealed = [];
      const opts = [0, 1, 2].map(k => ({ dataset: { opt: String(k) }, k }));
      const $ = () => ({ querySelectorAll: () => opts });
      const fxMove = (el, frames, dur, ease) => moved.push([el.k, frames.map(f => f.transform || f.opacity), dur, ease || null]);
      const fxOn = (el, name) => sealed.push([el.k, name]);
      const FX = { seal: () => "" };
      /*FEEL*/
      checkFeel(2, false); const wrong = moved.splice(0);
      checkFeel(1, true);
      return { wrong, sealedWrong: sealed.length - 1, sealed, right: moved };
    """.replace("/*FEEL*/", feel), extra="")
    assert out["wrong"] == [[2, [f"translateX({x}px)" for x in (0, -6, 6, -4, 4, 0)], 320, None]], "only the option pressed shakes"
    assert out["sealed"] == [[1, "seal"]], "the seal still stamps the right answer, and only that"
    assert out["right"][0] == [1, ["none", "scale(1.02)", "none"], "--dur-slide", "--ease-pop"]
    assert out["right"][1:] == [[0, [1, 0.45], "--dur-tap", None], [2, [1, 0.45], "--dur-tap", None]], "the others step back"
    assert "#paneText > .opts:has(.opt.right) .opt:not(.right) { opacity: .45; }" in page, "and they stay back on a later redraw"
    assert ".opt.right, .opt.wrong { border-width: 1.5px; padding: 11.5px; }" in page, "the heavier line does not move the text"
    # the clue: asked for with the press, so it slides once; revealFeedback is told by each of the three callers
    reveal = cut(page, "function revealFeedback(", "\n}\n")
    assert "if (newClue) clueIn(pane);" in reveal
    assert 'revealFeedback($("paneText"), st.help[i] === 1);' in cut(page, "function checkHelp(", "\n}\n")
    assert 'revealFeedback($("paneText"), CLZ.help === 1);' in page and 'revealFeedback($("flowBox"), QF.help === 1);' in page
    # the left rule has to out-rank the bubble's own `border`: the same :is() prefix (so the same weight), later in the page
    bubble, left = ":is(.hcoach, .qfbox .hcoach) :is(.verdict, .snote, .clzclue) {", ":is(.hcoach, .qfbox .hcoach) .clzclue { border-left: 3px solid var(--hint); }"
    assert page.count(bubble) == 1 and page.count(left) == 1, "a clue always carries the hint rule on its left"
    assert page.index(left) > page.index(bubble), "the bubble's border is a shorthand, so the left rule comes after it"
    assert not re.search(r"\.clzclue\s*\{[^}]*\bborder(-left)?\s*:", page[page.index(left) + len(left):]), "and nothing later sets the clue's left border again"


def test_the_coach_replies_use_the_card_surface_and_leave_the_verdict_tokens_solid():
    page = page_source()
    rule = next(line for line in page.splitlines() if line.startswith(":is(.hcoach, .qfbox .hcoach) :is(.verdict, .snote, .clzclue) {"))
    assert "var(--card-bg)" in rule and "var(--aside-shadow)" in rule and "color-mix(in srgb, var(--tone)" in rule
    assert not re.search(r"#[0-9a-fA-F]{3,8}\b|rgba?\(", rule), "the tint is mixed from the token, never a copied colour"
    assert ".hcoach :is(.verdict, .snote).ok { --tone: var(--pass); }" in page and ".hcoach :is(.verdict, .snote).no { --tone: var(--fail); }" in page
    assert ".verdict.ok { background: var(--pass-bg); }" in page and ".clzclue {" in page, "outside the coach the solid fills are unchanged"


def test_the_done_screen_puts_the_reward_first_and_keeps_one_primary_button():
    page = page_source()
    done = cut(page, "function showDone(", "\n}\n")
    # the screen is built from nodes (tests/test_page_safety.py), so the order is the order they are appended in
    body = done[done.index("const screen = document.createDocumentFragment();"):]
    assert '$("done").replaceChildren(screen);' in body
    order = [body.index(piece) for piece in ("screen.append(header", "fromHtml(promo)", 'uiNode("section", "newstk", panorama', "resultHtml(res)", 'uiNode("section", "next"',
                                             "boardDoneLine(id)", '"In this lesson"', 'uiNode("div", "keyidea"')]
    assert order == sorted(order), "hero, new grade, sticker and painting, then the result, next time, the board line, the recap and the sentence"
    assert 'panorama.dataset.city = doneN === ids.length ? "dawn" : city;' in done, "the sticker card and its painting are the same ones, moved up"
    assert "primary" not in done, "the only primary on the done screen is the bar's"
    foot = cut(page, "function renderFoot(", "\n}\n")
    assert foot.count('"btn primary"') == 2 and 'prev.className = "btn quiet"' in foot
    # the tick: its ring draws itself, then pulses once; these are entrances inside the fx block, so they never loop
    fx = page.split("/* fx: start */")[1].split("/* fx: end */")[0]
    assert '<svg class="dring" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="23" pathLength="1"/></svg>' in done
    assert "fx-ring-draw 480ms var(--ease-out) both" in fx and "fx-ring-pulse 650ms 480ms ease-out both" in fx
    assert "stroke-dashoffset: 1" in keyframes(page, "fx-ring-draw")
    pulse = keyframes(page, "fx-ring-pulse")
    assert "scale(1.35)" in pulse and "opacity: .55" in pulse and "opacity: 0" in pulse
    assert ".donehead { border-radius: 20px; }" in page and "@media (max-width: 560px) { .donehead { min-height: 180px; } }" in page


def test_the_score_is_also_a_row_of_pills_that_matches_the_words():
    page = page_source()
    pills = cut(page, "function resultPills(", "\n}\n") + "\n}\n"
    score = cut(page, "function resultScore(", "\n}\n") + "\n}\n"
    out = run_js("""
      const r = { rows: [["Check", ["sign", "knot", "sign"]], ["Practice", null], ["Explain", ["curtain", "sign"]]] };
      const html = resultPills(r);
      return [resultScore(r), (html.match(/<i/g) || []).length, (html.match(/class="own"/g) || []).length, html.includes('aria-hidden="true"'),
              html.includes('style="--k:4"'), resultPills({ rows: [["Check", "earlier"], ["Practice", null]] })];
    """, extra=pills + score)
    assert out == ["3 of 5 on your own", 5, 3, True, True, ""], "one pill per mark, green for each one done on your own"
    assert "${resultPills(r)}" in cut(page, "function resultHtml(", "\n}\n")
    assert '<strong class="resscore">${esc(resultScore(r))}</strong>' in page, "the words stay: the pills are a picture of them"
    assert "calc(var(--k, 0) * 55ms" in page and ".respills i { flex: 0 1 28px; min-width: 10px; height: 8px; border-radius: 99px;" in page
    assert ".respills i.own { background: var(--pass); }" in page


def test_explain_gaps_and_word_chips_are_full_size_and_answer_a_press():
    page = page_source()
    gap = next(line for line in page.splitlines() if line.startswith(".cloze .gap.now {"))
    for want in ("min-width: 96px", "min-height: 44px", "border: 1.5px dashed var(--accent)", "border-radius: 10px", "color-mix(in srgb, var(--accent) 8%, transparent)"):
        assert want in gap, want
    chip = next(line for line in page.splitlines() if line.startswith(".clzchip {"))
    assert "min-height: 44px" in chip and "border-radius: 99px" in chip and "transition: transform var(--dur-tap)" in chip
    assert ".clzchip:not(.no):active { transform: scale(.95); }" in page, "a crossed-out word does not answer a press"
    assert ".cloze .gap.filled { border: 1.5px solid var(--pass); border-radius: 10px; }" in page
    pick = cut(page, "function clozePick(", "\n}\n")
    assert 'placed = [...box.querySelectorAll(".gap.filled")].pop()' in pick, "the word just placed, also when later gaps follow it"
    assert 'fxMove(placed, [{ transform: "scale(.92)" }, { transform: "none" }], "--dur-tap", "--ease-pop");' in pick


def test_loops_added_for_feedback_only_change_opacity_and_scale():
    """A loop runs for as long as the screen is open, so it must be cheap: outside the fx block (where
    nothing may loop), and moving only opacity and transform, which the browser can do without redrawing."""
    page = page_source()
    fx = page.split("/* fx: start */")[1].split("/* fx: end */")[0]
    for name in ("gap-pulse", "ink-flame"):
        assert f"@keyframes {name}" not in fx
        props = set(re.findall(r"([a-z-]+)\s*:", re.sub(r"[\d%,\s]+\{", "{", keyframes(page, name))))
        assert props and props <= {"opacity", "transform"}, (name, props)
    assert "animation: gap-pulse 2.4s ease-in-out infinite" in page
    # Light keeps its ink flame: the button holds the low flame, a layer over it holds the high one and only fades
    flame = [line for line in page.splitlines() if line.startswith(':root[data-theme="light"] .btn.primary:not([disabled])')]
    assert len(flame) == 2 and "animation" not in flame[0] and "::after" in flame[1] and "animation: ink-flame 3.2s ease-in-out infinite" in flame[1]
    assert all("rgba(" not in line and "var(--accent)" in line for line in flame), "the flame's colour is the accent token"


def test_the_bottom_bar_has_one_primary_and_quiet_44px_neighbours():
    page = page_source()
    assert ".foot .btn { min-height: 48px; white-space: nowrap; }" in page and ".foot .btn.primary { border-radius: 12px; }" in page
    assert ".foot .btn:not(.primary) { min-height: 44px; background: none; }" in page, "Back and Skip are never below a 44px target"
    assert ".foot .btn.quiet { font-size: 14px; font-weight: 500; }" in page
    foot = cut(page, "function renderFoot(", "\n}\n")
    assert 'label = "Skip to " + stepNames(cur.id)[2]; quiet = true;' in foot and 'next.className = quiet ? "btn quiet" : "btn primary";' in foot
    assert 'mid.textContent = "Skip"' in foot and '<button class="btn quiet" id="midBtn" hidden></button>' in page
