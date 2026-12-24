// A step the learner settles in moves (beat.find; manual.1 only): find the line in the real plan, decide what to do
// about it, then, once the answer is read, let the run go on. The step's clock holds until that last press (90-boot.js
// D.doit asks step() below), so the scene, the painting and the words all read one word: phase().
//   "before"    nothing found: a station board: what the file, the last run and the warehouse say, the last one not known yet
//   "found"     the line is found: the last cell lights up, and the learner decides
//   "asked"     she asked; the answer is on the page for as long as the learner needs to read it
//   "confirming" another teammate presses Confirm
//   "applying"  the run is putting the setting back
//   "done"      it is back: the board agrees and the lamp is green
const D = Deck, $ = (id) => document.getElementById(id);
const CONFIRMED = 0.28, FINISHED = 0.66; // of the step's progress
const TICK = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10.5l4 4 8-9" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const rich = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
const fresh = () => ({ found: "", glowed: false, asked: "", misses: 0, line: "", clue: false, notYet: false, tried: false });
const SETTLE = 400; // ms after a tap changed the screen in which a second tap is the same double tap, not a new answer
let redo = null; // "Watch this step again": what the step was marked as before, while it plays afresh
let changed = -SETTLE;
let at = fresh(), key = "", tags, top, box, aim = null, drawn = "", noteFor = "";

const beatNow = () => { const s = D.current(); return s && s.beats[D.state.beat]; };
const hard = () => !!(D.ui.mode && D.ui.mode() === "hard");
function phase() {
  const S = D.state;
  if (D.didIt() !== null) return S.p < CONFIRMED ? "confirming" : S.p < FINISHED ? "applying" : "done";
  if (S.still) return S.doitMode === "found" || S.doitMode === "asked" ? S.doitMode : "before";
  return at.asked ? "asked" : at.found ? "found" : "before";
}
// what D.doit is told: "" while something is still to settle, else how the step was settled. "you" only when the
// learner did both: found the line, and chose to ask
function step(how) {
  changed = performance.now();
  if (!at.found) {
    at.found = how;
    at.glowed = how === "you" && glowing();
    at.line = "";
    return "";
  }
  if (!at.asked) {
    at.asked = how;
    return "";
  }
  const own = at.found === "you" && at.asked === "you", was = redo && redo.was;
  redo = null;
  return own || was === "you" ? "you" : "auto"; // a mark once earned stays earned
}
const glowing = () => !hard() && at.misses > 1;
const settling = () => performance.now() - changed < SETTLE;
// the last words are true to how the learner got here. After a reload only the mark is known, not each part
function ending(f) {
  const own = D.didIt() === "you";
  if (D.state.still) return own ? f.end.own : f.end.shown;
  if (!at.found) return own ? f.end.kept : f.end.recap;
  if (at.found === "auto") return at.asked === "auto" ? f.end.shown : f.end.lineShown;
  if (at.asked === "auto") return f.end.askShown;
  return at.tried ? f.end.confirmed : at.glowed ? f.end.glowed : f.end.own;
}
function tapLine(id) {
  const f = beatNow().find, now = phase();
  if (D.state.still || settling()) return;
  if (now !== "before") return;
  if (id === beatNow().doit.target) return void D.doit("you");
  at.misses++;
  changed = performance.now();
  // [what the line does tell you, where to look instead]: Hard gives the first half only
  at.line = f.miss[id][0] + (hard() || !f.miss[id][1] ? "" : " " + f.miss[id][1]);
  if (!hard()) at.clue = true; // Normal: the first miss brings the clue, the second lets the line glow
}
function decide(i) {
  if (i === 0) return void D.doit("you");
  at.notYet = at.tried = true;
  changed = performance.now();
}
// ---- the words: over the plan (tags and task), and under it (what the tap or the choice brings) ----
const CELLS = ["In the file", "At the last run", "Right now"];
function drawTags(now) {
  const off = now === "found" || now === "asked" || now === "confirming" || now === "applying";
  const third = now === "before" ? "?" : off ? "Never" : "10 min";
  tags.dataset.now = now;
  tags.innerHTML = CELLS.map((name, i) => {
    const v = i < 2 ? "10 min" : third;
    return '<li class="drift-cell' + (i === 2 ? " is-real" + (off ? " is-off" : now === "before" ? " is-asking" : " is-back") : "") + '"><span>' + name + "</span><b>" + (v === "?" ? '<span aria-hidden="true">?</span><span class="vh">not known yet</span>' : v) + "</b></li>";
  }).join("");
}
function drawBox(f, now) {
  const say = (t, cls) => '<p class="' + cls + '">' + rich(t) + "</p>";
  if (now === "before") {
    box.innerHTML =
      (at.clue ? say(f.clue, "fd-clue").replace("<p", '<p tabindex="-1"') : "") +
      '<p class="fd-help">' + (at.clue ? "" : '<button type="button" data-find="clue">A clue</button>') + '<button type="button" data-find="show">Play it for me</button></p>';
  } else if (now === "found") {
    // after a run confirmed too soon, the words over the plan ask the question again: it is not written twice
    box.innerHTML = '<p class="fd-ask' + (at.notYet ? " vh" : "") + '" id="fd-ask" tabindex="-1">' + rich(f.ask) + '</p><div class="fd-choices" role="group" aria-labelledby="fd-ask">' +
      f.choices.map((c, i) => '<button type="button" data-find="choice" data-i="' + i + '"' + (i === 1 && at.notYet ? ' class="tried"' : "") + ">" + esc(c) + "</button>").join("") + "</div>" +
      (at.found === "auto" ? '<p class="fd-help"><button type="button" data-find="show">Play it for me</button></p>' : "");
  } else if (now === "done") {
    const own = at.found ? at.found === "you" && at.asked === "you" : D.didIt() === "you";
    box.innerHTML = '<div tabindex="-1" class="fd-end' + (own ? " is-own" : "") + '"><p>' + rich(ending(f)) + "</p></div>" + say(f.check, "fd-check");
    if (own && !D.state.still) D.mentor.show(box.querySelector(".fd-end"), "pass");
    else if (own) box.querySelector(".fd-end").insertAdjacentHTML("afterbegin", '<i class="reaction pass" aria-hidden="true"></i>');
  } else
    box.innerHTML = '<blockquote class="fd-reply" tabindex="-1">' + rich(f.reply[1]) + "</blockquote>" +
      (now === "applying" ? "" : say(f.asked, "fd-then") + '<button type="button" class="fd-go" data-find="go"' + (now === "confirming" ? " disabled" : "") + ">" + esc(f.go) + "</button>");
}
function draw(beat) {
  const f = beat.find, now = phase(), was = tags.dataset.now;
  const sig = [now, at.line, at.misses, at.clue, at.notYet, hard(), D.didIt()].join("|");
  if (sig === drawn) return now;
  const held = box.contains(document.activeElement) || document.activeElement?.classList?.contains("find-line");
  drawn = sig;
  document.body.dataset.find = now === "before" && (at.line || at.clue) ? "helped" : now;
  if (was !== now) drawTags(now);
  // the words over the plan answer the last tap: a wrong line, or a run confirmed too soon
  const missed = now === "before" ? (at.line ? (hard() ? "Not quite. " : "") + at.line : "") : now === "found" && at.notYet ? f.notYet : "";
  const line = missed || { before: f.task, found: f.found, asked: f.reply[0], confirming: f.reply[0], applying: f.applying, done: f.done }[now];
  if (top.dataset.t !== line) {
    top.dataset.t = line;
    top.className = "fd-top" + (now === "done" ? " is-done" : missed ? " is-miss" : "");
    top.innerHTML = now === "done" ? "<i>" + TICK + "</i><span>" + rich(line) + "</span>" : rich(line);
  }
  drawBox(f, now);
  const words = now === "done" ? "after" : "before";
  if (noteFor !== words) {
    noteFor = words;
    D.ui.fillNote(words === "after" ? Object.assign({}, beat, { note: f.note }) : beat);
  }
  // the keyboard stays on a wrong line; it moves only when the thing it stood on is gone
  if (held && !D.state.still && (was !== now || document.activeElement === document.body)) box.querySelector("[tabindex]")?.focus({ preventScroll: true });
  // what the tap brought is brought into sight, if the screen is too short for all of it
  if (was && was !== "" && !D.state.still) requestAnimationFrame(() => box?.lastElementChild?.scrollIntoView({ block: "nearest" }));
  return now;
}
// every line that can be tapped, right or wrong, is the same kind of button: nothing tells them apart
function lines(beat, now) {
  const glow = now === "before" && glowing();
  for (const P of D.kit._panels())
    for (const id of beat.find.lines) {
      const el = P.find(id);
      if (!el) continue;
      const button = id === "confirm" || id === "discard", live = now === "before";
      if (!el.classList.contains("find-line")) el.classList.add("find-line");
      if (el.classList.contains("tap-me") !== live) {
        el.classList.toggle("tap-me", live);
        if (live) el.setAttribute("role", "button"), (el.tabIndex = 0);
        else el.removeAttribute("role"), el.removeAttribute("tabindex");
      }
      if (!button) el.classList.toggle("tap-pulse", glow && id === beat.doit.target);
    }
}
addEventListener("click", (e) => {
  const b = tags && e.target.closest?.(".find-box [data-find]");
  if (b) {
    if (D.state.still || settling()) return;
    const what = b.dataset.find;
    if (what === "clue") (at.clue = true), (changed = performance.now());
    else if (what === "show") D.doit("auto");
    else if (what === "go") D.doit("you");
    else decide(Number(b.dataset.i));
    return;
  }
  const line = tags && e.target.closest?.(".find-line.tap-me");
  if (line) tapLine(line.dataset.id);
});
addEventListener("keydown", (e) => {
  if (!tags || D.state.still) return;
  const press = e.key === "Enter" || e.key === " ", line = e.target.classList?.contains("find-line");
  const open = phase() !== "done";
  // a key held down is one press: it never answers the question that came up under it
  if (e.repeat && open && (press || e.key === "ArrowRight")) return e.preventDefault(), e.stopPropagation();
  if (press && line) {
    e.preventDefault();
    e.stopPropagation();
    return tapLine(e.target.dataset.id);
  }
  // Space and Enter mean "go on" in the rest of the deck. While there is a line to find, a question to answer or a
  // reply to read, they press only what has the keyboard. The right arrow still goes on, on purpose
  const on = e.target.closest?.("button,a,summary,input,textarea,select,[role=button],[role=dialog]");
  const asideOpen = ["overview", "help", "terms"].some((id) => $(id) && !$(id).hidden);
  if (press && open && !on && !asideOpen) e.preventDefault(), e.stopPropagation();
}, true);
D.find = {
  phase, step,
  // "Watch this step again" (90-boot.js replay): from the question mark, with both moves to make. The mark the step
  // had comes back if the learner leaves before the end
  again() {
    const S = D.state, k = D.current().id + "." + S.beat;
    redo = { key: k, was: S.done[k] || (redo && redo.was), fresh: true };
    delete S.done[k];
  },
  // the step comes on screen (30-ui.js): the room for its words, over and under the plan
  open(choice) {
    this.close();
    if (redo) redo.fresh = false;
    const now = D.current().id + "." + D.state.beat;
    if (key !== now || D.didIt() === null) at = fresh();
    key = now;
    document.body.classList.add("finding");
    const words = document.createElement("div");
    words.id = "findTop";
    words.innerHTML = '<ol class="drift-board" aria-label="Idle time before the warehouse stops"></ol><p class="fd-top"></p>';
    words.insertAdjacentHTML("afterbegin", '<p class="fd-over">' + esc(beatNow().find.over) + "</p>");
    $("headline").after(words);
    [, tags, top] = words.children;
    box = document.createElement("div");
    box.className = "find-box";
    choice.append(box);
    drawn = noteFor = "";
    aim = null;
  },
  close() {
    if (redo && !redo.fresh) {
      if (redo.was && !D.state.done[redo.key]) D.state.done[redo.key] = redo.was;
      redo = null;
    }
    $("findTop")?.remove();
    document.body.classList.remove("finding");
    delete document.body.dataset.find;
    tags = top = box = null;
  },
  frame(beat) {
    if (!tags) return "";
    const now = draw(beat);
    lines(beat, now);
    return now;
  },
  // where the painting's centre goes, so its lower lamp (0.077 of its side under the centre) hangs in the clear
  // room: on a phone between the top buttons and the heading, on a wide screen between the plan and the controls
  lamp(dt, side, phone) {
    let y;
    if (phone) {
      const words = $("headline").getBoundingClientRect().top, bar = $("top").getBoundingClientRect().bottom;
      y = (Math.min(bar, 52) + words) / 2;
    } else {
      const P = D.kit._panels()[0], under = P ? P.el.getBoundingClientRect().bottom : innerHeight * 0.5;
      y = (under + innerHeight) / 2 - 12;
    }
    y -= side * 0.08;
    aim = aim == null || Math.abs(aim - y) > 200 ? y : THREE.MathUtils.damp(aim, y, 9, dt);
    return aim;
  },
};
