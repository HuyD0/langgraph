// The overlay: words, narration, the real-file panels, the rail of stops,
// the controls, the list of chapters (Review a chapter) and the key help.

const D = Deck;
const UI = (D.ui = {});
const $ = (id) => document.getElementById(id);
const esc = D.esc; // the one escaper (00-core.js): & < > " for text and attributes
// The deck is one overview (ROUND8.md D16): no levels, no detail pages. A deck whose scenes still
// name more than one `chapter` (the Round 7 scenes) gets the chapter's name in the top line and
// one section per chapter in "Review a chapter"; a deck with one chapter shows neither.
D.CHAPTERS = [
  { key: "orientation", name: "The ticket", blurb: "One ticket, taken all the way through" },
  { key: "system", name: "The platform", blurb: "The four zones, and every part the change passes" },
  { key: "deep", name: "The path", blurb: "One ticket, from one line in a file to a running warehouse" },
];
// what the deck is made of, worked out once (UI.init): chapters in use, detail pages, steps, terms
const DECK = { chapters: 1, details: false, steps: 0, startOf: Object.create(null), terms: [], last: null };
function measureDeck() {
  const story = D.story || [];
  DECK.chapters = new Set(story.map((s) => s.chapter)).size || 1;
  DECK.details = (D.order || []).some((s) => s.act === "detail");
  DECK.steps = 0;
  // (Version 12, D51 point 3) an optional stop after the story (Go deeper) has its own count: the
  // story's steps are DECK.steps ("7 / 29"); the optional stop's start after them
  let all = 0;
  for (const sc of story) {
    DECK.startOf[sc.id] = all;
    all += sc.beats.length;
    if (!sc.optional) DECK.steps += sc.beats.length;
  }
  DECK.last = story[story.length - 1] || null;
  DECK.mainLast = story.filter((sc) => !sc.optional).pop() || null;
  DECK.optional = story.filter((sc) => sc.optional);
  DECK.moves = 0;
  DECK.explores = 0;
  for (const sc of story) for (const b of sc.beats) {
    if (b && b.doit) DECK.moves++;
    if (b && b.explore && Object.keys(b.explore).length) DECK.explores++;
  }
  DECK.gl = D.goalList && D.goals && D.goals.list.length ? D.goalList(story) : null;
  DECK.goals = !!(DECK.gl && DECK.gl.goals.some((g) => g.card));
  const t = D.termList ? D.termList(story) : { list: [], problems: [] };
  DECK.terms = t.list;
  for (const msg of t.problems) D.fail("terms", new Error(msg));
}
// the last step of the story: the end of the deck (the control there reads "Start again")
UI.atEnd = function () {
  const sc = D.current && D.order ? D.current() : null;
  return !!sc && (sc === DECK.last || (!!sc.optional && UI.runOf(sc).pop() === sc)) && D.state.beat === sc.beats.length - 1;
};
// The optional stops a learner reads as one run: the next level's stops together (`level: "next"`), any other
// optional stop by itself. Its last step is an end, and its steps are counted through
UI.runOf = (sc) => (!sc || !sc.optional ? [] : sc.level === "next" ? D.story.filter((s) => s.level === "next") : [sc]);
const optionalName = (sc) => (sc.level === "next" ? "the next level" : sc.stationName || sc.title);
// Version 7: no question ever blocks (ROUND8-INTERACTION section 5): Next on a question nobody
// answered shows the answer, and a second Next goes on. The last step's control reads "Start
// again" once nothing on it waits (a move to make, a question to settle). Kept for old callers.
UI.endWaits = () => !!(UI.atEnd() && D.waiting && D.waiting());
// The rail names only the stops reached so far (ROUND8-OVERVIEW 11.4 item 12: a later stop's
// name would show a term before it is taught). Every stop keeps its dot; a stop not reached yet
// has no name and no title. "Reached": the furthest stop opened in this visit, and never less
// than the stop on screen (a still picture shows the stops up to its own).
UI.reached = -1;
UI.isReached = (st) => !!st && st.index <= UI.reached;
// where a step is in the whole path: 1 .. steps (a detail page: its stop's last step)
UI.stepNumber = function (sc, b) {
  if (!sc) return 0;
  if (sc.act === "detail") {
    const st = D.stations[sc.station], story = st && D.byId[st.story];
    return story ? DECK.startOf[story.id] + story.beats.length : 0;
  }
  return (DECK.startOf[sc.id] || 0) + b + 1;
};
// (D179, the owner's decision 8 on the opening plan) a step is counted within its chapter, "Step 3 of 15", wherever
// a learner reads its number: the top line, Pick up, a replay link, Seen in, Taught in, Back to your place, the
// codex's links and Review a chapter. A story step after its chapter's card, up to the step that reaches the chapter's
// goal, is counted in that chapter (the card's "N steps" are those); Go deeper's steps after its card, in Go deeper.
// A card, your own ticket (D139: nothing there is counted) and a page behind a stop have no count. The chapter
// marks beside the count still draw the whole journey (chapterLine).
//   UI.chapterStep(scene, step) -> { k, of, chapter: n } | { k, of, stop: "Go deeper" } | null
UI.chapterStep = function (sc, b) {
  if (!sc || sc.act === "detail" || sc.practice) return null;
  const beat = sc.beats && sc.beats[b];
  if (!beat || beat.card) return null;
  if (sc.optional) {
    let k = 0, of = 0;
    for (const s of UI.runOf(sc)) s.beats.forEach((x, i) => {
      if (!x || x.card) return;
      of++;
      if (DECK.startOf[s.id] + i <= DECK.startOf[sc.id] + b) k++;
    });
    return { k, of, stop: optionalName(sc) };
  }
  const gl = DECK.gl, i = (DECK.startOf[sc.id] || 0) + b;
  if (!gl) return null;
  for (const g of gl.goals) if (g.card && g.reached && i > g.card.index && i <= g.reached.index) return { k: i - g.card.index, of: g.steps, chapter: g.n };
  return null;
};
// how a step is named in a replay link or a list: "step 4 of chapter 1", "step 3 of Go deeper"; a card by
// what it is ("your mission", "the start of chapter 2", "Mission complete"); your own ticket by its name
// (a deck with no chapters, as a stand-in build: "step 6", its place in the deck)
UI.stepLabel = function (sc, b) {
  const c = UI.chapterStep(sc, b);
  if (c) return "step " + c.k + " of " + (c.chapter ? "chapter " + c.chapter : c.stop);
  const card = sc && sc.beats && sc.beats[b] && sc.beats[b].card;
  if (DECK.gl && card && card.kind === "mission") return "your mission";
  if (DECK.gl && card && card.kind === "final") return "Mission complete";
  if (DECK.gl && card && card.kind === "chapter") return "the start of " + (card.optional ? optionalName(sc) : "chapter " + card.goal);
  if (DECK.gl && sc && sc.practice) return "your own ticket";
  if (sc && sc.optional) return (sc.stationName || sc.title) + " " + (b + 1);
  return "step " + UI.stepNumber(sc, b);
};
UI.isOptional = (sc) => !!(sc && sc.optional);
// (Version 12) the deck ends in an optional stop with Mission complete before it: the last step's
// control reads "Back to Mission complete" (Start again stays on its sheet)
UI.endIsOptional = function () {
  const sc = D.current && D.order ? D.current() : null;
  return !!(sc && sc.optional && UI.finalStep && UI.finalStep());
};
// (Version 12) the final card's step ("end.0"), for Back to Mission complete
UI.finalStep = function () {
  const f = DECK.gl && DECK.gl.final;
  return f ? { id: f.scene, beat: f.beat } : null;
};
// Back to Mission complete (Go deeper's card and its last sheet, Back on its first step): the final
// card with its rows shown, the score as it was (its checks are not asked again)
UI.backToFinal = function () {
  const f = UI.finalStep();
  if (!f) return;
  // someone who came straight here from an old link has not finished: back to the first step they have not done
  if (!UI.finalReached()) {
    const to = D.stepList(D.story).find((s) => !s.optional && !D.state.learned[s.scene + "." + s.beat]);
    return void D.nav.goto(to ? to.scene : D.story[0].id, to ? to.beat : 0);
  }
  if (UI.checkSkip) UI.checkSkip(f.id, f.beat);
  D.nav.goto(f.id, f.beat);
};
UI.finalReached = function () {
  const f = UI.finalStep();
  return !!f && (!!D.state.learned[f.id + "." + f.beat] || !!(UI.finalSeen && UI.finalSeen()));
};
// the terms taught up to and including a step, in the order taught
UI.termsAt = function (sc, b) {
  const n = UI.stepNumber(sc, b);
  return DECK.terms.filter((t) => (DECK.startOf[t.scene] || 0) + t.step + 1 <= n);
};
// zoneFor(scene, step): the zone the page's top line names at a step: the step's own `zone` if
// it has the key (false, null or "" there means none: all four are in view), else the scene's.
// A detail scene takes its story stop's zone, at the stop's last step.
D.zoneFor = function (sc, b) {
  if (!sc) return null;
  if (sc.act === "detail") {
    const st = D.stations && D.stations[sc.station], story = st && D.byId[st.story];
    return story && story !== sc ? D.zoneFor(story, story.beats.length - 1) : null;
  }
  const beat = sc.beats && sc.beats[b];
  const z = beat && "zone" in beat ? beat.zone : sc.zone;
  return typeof z === "string" && D.zones && D.zones[z] ? z : null;
};
const chapterName = (k) => (D.CHAPTERS.find((c) => c.key === k) || { name: "" }).name;
const rich = (s) => esc(s == null ? "" : s).replace(/`([^`]+)`/g, "<code>$1</code>");
// (D95) a word the codex defines, met by now, marked in the running text (dotted, the structure teal):
// a tap shows its meaning in place. At most two a block, the longer words first, each once; never
// inside code; common words that are also terms (plan, test, ...) are left plain
const TW_SKIP = new Set(["plan", "test", "order", "option", "default", "owner", "log", "api", "yaml", "tag", "module", "merge", "apply", "branch"]);
function linkTerms(html, sc, b) {
  if (!html || !UI.termsAt || !sc || sc.act === "detail") return html;
  const met = UI.termsAt(sc, b).filter((t) => !TW_SKIP.has(String(t.word).toLowerCase()) && !/__DECK_/.test(t.word) && t.word.length >= 4);
  met.sort((a, c) => c.word.length - a.word.length);
  const parts = html.split(/(<code>[\s\S]*?<\/code>|<[^>]+>)/);
  let n = 0;
  const used = new Set();
  for (const t of met) {
    if (n >= 2) break;
    const w = String(t.word).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), re = new RegExp("\\b(" + w + "s?)\\b", "i");
    for (let i = 0; i < parts.length; i++) {
      if (!parts[i] || parts[i][0] === "<" || used.has(t.word)) continue;
      const m = re.exec(parts[i]);
      if (!m) continue;
      // (D135) the marked word becomes a part of its own, an element the next term skips: kept in the
      // text, a shorter term found it inside the longer one's mark ("provider" in "generic REST provider",
      // deep.6) and broke the narration's markup
      parts.splice(i, 1, parts[i].slice(0, m.index), '<span class="tw" role="button" tabindex="0" data-tw="' + esc(t.word) + '">' + m[1] + "</span>", parts[i].slice(m.index + m[1].length));
      used.add(t.word);
      n++;
      break;
    }
  }
  return linkFiles(parts.join(""), UI.stepNumber(sc, b));
}
UI.linkTerms = linkTerms;
// (D156) a file's name in running text (the narration, a caption, Training's rows), written as code, whose
// row of "What's in each repo" is met by now and is the one that name means (`link`): marked as a defined
// word is, and a tap shows that row's line in place, with the way to it in the codex (UI.showTerm). So a
// name such as `warehouses.tf` is never bare: what the file holds is one tap away
const fileRows = () => {
  const F = D.repoFiles;
  return F && Array.isArray(F.repos) ? F.repos.flatMap((r) => (r.rows || []).map((x) => Object.assign({ repo: r.name }, x))) : [];
};
function linkFiles(html, n) {
  if (!html || html.indexOf("<code>") < 0) return html;
  const rows = fileRows().filter((x) => x.link);
  if (!rows.length) return html;
  return html.replace(/<code>([^<]+)<\/code>/g, (m, name) => {
    const x = rows.find((r) => esc(r.f) === name);
    if (!x || !ladderMet(x.at, n)) return m;
    return '<code><span class="tw tf" role="button" tabindex="0" data-tf="' + esc(x.id) + '">' + name + "</span></code>";
  });
}
// (D98) Normal or Hard: which questions the chapter checks ask. Normal is the default; the choice is
// kept in this browser ("deck.mode"); ?mode=hard for a picture or a test. Nothing is locked.
let MODE = null;
UI.mode = function () {
  if (MODE) return MODE;
  let m = "normal";
  try {
    const q = new URLSearchParams(location.search).get("mode");
    m = q === "hard" || q === "normal" ? q : localStorage.getItem("deck.mode") === "hard" ? "hard" : "normal";
  } catch (e) {}
  return (MODE = m);
};
UI.setMode = function (m) {
  MODE = m === "hard" ? "hard" : "normal";
  try {
    localStorage.setItem("deck.mode", MODE);
  } catch (e) {}
  document.body.dataset.mode = MODE;
  const sc = D.current && D.current();
  if (sc && UI.refreshCard) UI.refreshCard(sc, D.state.beat);
  // (D104) every switch on the page shows the choice, Help's too, open or not (Help is not built
  // again: each rebuild added a click listener, and a closed Help kept the old choice)
  for (const b of document.querySelectorAll("button.mode-b")) {
    const on = b.dataset.mode === MODE;
    b.setAttribute("aria-checked", on ? "true" : "false");
    b.tabIndex = on ? 0 : -1;
  }
  // said, not shown: the tick already shows the choice, and a toast lay over Go on on a phone
  UI.say((MODE === "hard" ? "Hard chosen. " : "Normal chosen. ") + MODE_SAYS[MODE]);
};
const MODE_SAYS = {
  normal: "Get a clue after a miss.",
  hard: "Get a clue only if you ask.",
};
// (D102) two described choices, a radio group: what each mode means, said where it is chosen.
// (D104) `where` ("card", "help" or, D179, "check") keeps the label's id unique; the chosen one is the group's one
// Tab stop, and the arrow keys move the choice inside the group
UI.modeSwitch = function (where) {
  const m = UI.mode(), id = "mode-l-" + (where || "card");
  const b = (k, w, say) => '<button type="button" class="mode-b" role="radio" data-mode="' + k + '" aria-checked="' + (m === k) + '" tabindex="' + (m === k ? 0 : -1) + '"><b>' + w + "</b><span>" + say + "</span></button>";
  return '<div class="mode-sw"><p class="mode-l" id="' + id + '">Questions</p><div class="mode-pick" role="radiogroup" aria-labelledby="' + id + '">' +
    b("normal", "Normal", MODE_SAYS.normal) + b("hard", "Hard", MODE_SAYS.hard) + "</div></div>";
};
// choose a mode from one of its buttons; the keyboard stays on the chosen one, in the same place
// (the card is drawn again, so the button is found again there)
function pickMode(b, mode) {
  const box = b.closest("#help, #card");
  UI.setMode(mode);
  const again = (box || document).querySelector('button.mode-b[data-mode="' + mode + '"]');
  if (again) again.focus({ preventScroll: true });
}
document.addEventListener("click", (e) => {
  const b = e.target.closest && e.target.closest("button.mode-b");
  if (b) {
    e.stopPropagation();
    pickMode(b, b.dataset.mode);
  }
}, true);
// (D104) inside the radio group the arrow keys (and Home, End) change the choice and never reach
// the deck's own keys: Right on a choice moved the deck on
document.addEventListener("keydown", (e) => {
  const b = e.target && e.target.closest && e.target.closest("button.mode-b");
  if (!b || e.metaKey || e.ctrlKey || e.altKey || !/^(Arrow(Left|Right|Up|Down)|Home|End)$/.test(e.key)) return;
  e.preventDefault();
  e.stopPropagation();
  const all = [...b.closest('[role="radiogroup"]').querySelectorAll("button.mode-b")], i = all.indexOf(b), k = e.key;
  const j = k === "Home" ? 0 : k === "End" ? all.length - 1 : (i + (k === "ArrowRight" || k === "ArrowDown" ? 1 : -1) + all.length) % all.length;
  pickMode(b, all[j].dataset.mode);
}, true);
// the meaning, in place: a small card under the word, with a link into the codex; Esc, a tap
// elsewhere or the word again closes it
UI.showTerm = function (el) {
  let pop = document.getElementById("twpop");
  if (pop && !pop.hidden && pop._for === el) return void UI.hideTerm();
  // (D156) a file's name: its row of "What's in each repo" (its name, its repo, its line)
  const f = el.dataset.tf ? fileRows().find((x) => x.id === el.dataset.tf) : null;
  const t = f ? null : DECK.terms.find((x) => x.word === el.dataset.tw);
  if (!t && !f) return;
  if (!pop) {
    pop = document.createElement("div");
    pop.id = "twpop";
    pop.setAttribute("role", "dialog");
    document.body.appendChild(pop);
    pop.addEventListener("click", (e) => {
      const go = e.target.closest("[data-tw-codex]"), gf = e.target.closest("[data-tf-codex]"), gs = e.target.closest("[data-tw-see]");
      if (gs) {
        // (D160) the word that asked is the way back, as a file's name is
        const from = pop._for;
        UI.hideTerm();
        if (UI.openRunAt) UI.openRunAt(gs.dataset.twSee, from);
      } else if (go) {
        UI.hideTerm();
        if (UI.openTermAt) UI.openTermAt(go.dataset.twCodex);
      } else if (gf) {
        // (D156) the file's name that asked is the way back: from Training, the panel steps aside and
        // comes back when the codex closes (UI.trainingAside)
        const from = pop._for;
        UI.hideTerm();
        if (UI.openFileAt) UI.openFileAt(gf.dataset.tfCodex, from);
      }
    });
  }
  pop.setAttribute("aria-label", f ? "What this file holds" : "What this word means");
  pop.innerHTML = f
    ? '<p class="twp-w twp-f">' + rich("`" + f.f + "` · " + f.repo) + '</p><p class="twp-m">' + rich(f.t) + '</p><button type="button" class="twp-go" data-tf-codex="' + esc(f.id) + '">In the codex</button>'
    : '<p class="twp-w">' + rich(t.word) + '</p><p class="twp-m">' + rich(t.means) + "</p>" + termCode(t) + '<button type="button" class="twp-go" data-tw-codex="' + esc(t.word) + '">In the codex</button>' +
      // (D160) a Spacelift word: the page that shows the whole of it, at its row, once that row is met
      (t.see && UI.runRowMet && UI.runRowMet(t.see) ? '<button type="button" class="twp-go twp-see" data-tw-see="' + esc(t.see) + '">See how Spacelift runs it</button>' : "");
  pop.hidden = false;
  pop._for = el;
  const r = el.getBoundingClientRect(), vw = window.innerWidth, vh = window.innerHeight, pw = Math.min(320, vw - 32);
  pop.style.width = pw + "px";
  const ph = pop.offsetHeight;
  const l = Math.max(16, Math.min(vw - 16 - pw, r.left + r.width / 2 - pw / 2));
  const top = r.bottom + 8 + ph <= vh - 8 ? r.bottom + 8 : Math.max(8, r.top - 8 - ph);
  pop.style.transform = "translate(" + Math.round(l) + "px," + Math.round(top) + "px)";
};
// (D169) a word's own lines of code (term.code: the moved block's four), under its meaning, in its popover and its
// codex row: one sideways-scrolling block, every line as written (the questions' .ck-code), its source above it
function termCode(t) {
  if (!t || !Array.isArray(t.code) || !t.code.length) return "";
  return (t.codeSrc ? '<p class="tw-src">' + rich(t.codeSrc) + "</p>" : "") + '<div class="ck-code tw-code" role="region" tabindex="0" aria-label="' + esc(t.word + ", as code") + '"><pre class="ck-ctx">' + t.code.map((l) => "<span>" + esc(l) + "</span>").join("\n") + "</pre></div>";
}
UI.hideTerm = function () {
  const pop = document.getElementById("twpop");
  if (pop && !pop.hidden) {
    pop.hidden = true;
    if (pop._for && pop._for.isConnected) pop._for.focus({ preventScroll: true });
    pop._for = null;
  }
};
document.addEventListener("click", (e) => {
  const w = e.target.closest && e.target.closest(".tw");
  if (w) {
    e.stopPropagation();
    // (D156) a file's name inside a Training row's box: the tap shows its line and leaves the tick alone
    if (w.closest("label")) e.preventDefault();
    return void UI.showTerm(w);
  }
  if (!(e.target.closest && e.target.closest("#twpop"))) UI.hideTerm();
}, true);
document.addEventListener("keydown", (e) => {
  const w = e.target.closest && e.target.closest(".tw");
  if (w && (e.key === "Enter" || e.key === " ")) {
    e.preventDefault();
    e.stopImmediatePropagation();
    return void UI.showTerm(w);
  }
  if (e.key === "Escape" && document.getElementById("twpop") && !document.getElementById("twpop").hidden) {
    e.stopImmediatePropagation();
    UI.hideTerm();
  }
}, true);
D.rich = rich;

const svg = (d) =>
  '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  d.split("|").map((p) => '<path d="' + p + '"/>').join("") +
  "</svg>";
const ICON = {
  prev: svg("M15 5l-7 7 7 7"),
  next: svg("M9 5l7 7-7 7"),
  down: svg("M12 4v15|M5.5 12.5L12 19l6.5-6.5"),
  up: svg("M12 20V5|M5.5 11.5L12 5l6.5 6.5"),
  notes: svg("M4 5h16v11H10l-5 4v-4H4z|M8 9h8|M8 12.5h5"),
  help: svg("M9.2 9a2.9 2.9 0 115 2c-.9.9-2.2 1.5-2.2 3|M12 17.6v.2"),
  terms: svg("M12 6.6C9.6 5.2 7 5 4 5.6v12.6c3-.6 5.6-.4 8 1|M12 6.6c2.4-1.4 5-1.6 8-1v12.6c-3-.6-5.6-.4-8 1|M12 6.6v12.6"),
  again: svg("M5.2 12a6.8 6.8 0 1 0 2-4.8|M4.6 4.6v3.6h3.6"),
  hand: svg("M8 13V5.5a1.5 1.5 0 013 0V12|M11 11.5V4.5a1.5 1.5 0 013 0V12|M14 12V6.5a1.5 1.5 0 013 0V13|M17 13v-1.5a1.5 1.5 0 013 0V15a6 6 0 01-6 6h-1.5a6 6 0 01-4.8-2.4L4.6 14.3a1.5 1.5 0 012.4-1.8L8 14"),
  // (D141) Practice: a dumbbell, the plain sign for exercise, in the bar's own stroke
  practice: svg("M7 6.5h2v11H7z|M15 6.5h2v11h-2z|M4 9h3v6H4z|M17 9h3v6h-3z|M9 12h6"),
};

let panelCache = Object.create(null);
let idleTimer = 0;

UI.error = function (msg) {
  const box = $("errors");
  if (!box) return;
  box.hidden = false;
  box.textContent += (box.textContent ? "\n" : "") + msg;
  document.documentElement.setAttribute("data-deck-errors", String(D.errors.length));
};

UI.toast = function (msg) {
  const t = $("toast");
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(UI._toast);
  UI._toast = setTimeout(() => (t.hidden = true), 2600);
};

// (D133) "Back to your place, step N": on a look-up (a link, or a step opened from Look it up), while the
// step on screen is not the saved place. One tap goes there and the look-up ends. A wide screen shows it
// above the step's words; a phone, whose words have no room to spare, in the top rows where the goal
// rings stand (they give way to it: a look-up is not the learner's progress), as "Back to your place"
// alone (style.css). Not on a card (the card is the step: a chapter card and the final card show it in
// their save line's place, cardHtml, D134), never on a still picture, and it gives way to the check's
// own way back ("Back to the check")
UI.lookbackShow = function () {
  const el = $("lookback");
  if (!el) return;
  const L = D.lookup && D.lookup.on(), S = D.state, sc = D.current && D.current();
  const ck = document.getElementById("ckback");
  const show = !!(L && L.at && sc && !S.still && sc.act !== "detail" && sc.id + "." + S.beat !== L.at && !cardKind() && !(ck && !ck.hidden));
  // a phone's way back stands fixed in the top rows: it lives outside the step's words, which move as
  // a step comes in (a moving parent would carry a fixed child with it); a wide screen's is the words' first
  const home = window.innerWidth <= 760 ? document.body : $("words");
  if (show && home && el.parentElement !== home) home.insertBefore(el, home.firstChild);
  if (show) {
    const [id, b] = String(L.at).split(".");
    const where = D.byId[id] ? UI.stepLabel(D.byId[id], parseInt(b, 10) || 0) : "";
    if (el.dataset.t !== where) {
      el.dataset.t = where;
      el.innerHTML = '<span class="lb-arrow" aria-hidden="true">↩</span><span>Back to your place' + (where ? '<span class="lb-step">, ' + esc(where) + "</span>" : "") + "</span>";
      el.setAttribute("aria-label", "Back to your place" + (where ? ", " + where : ""));
    }
  }
  if (el.hidden === show) {
    el.hidden = !show;
    document.body.classList.toggle("has-lookback", show);
  }
};

// (D104) words for a screen reader only (page.html's #say, a status): what a choice did, with
// nothing put over the page
UI.say = function (msg) {
  const el = $("say");
  if (!el) return;
  // (emptied first, then filled a moment later, so the same words said twice are read twice)
  el.textContent = "";
  clearTimeout(UI._say);
  UI._say = setTimeout(() => (el.textContent = msg), 60);
};

// (D104) Start again asks a second time, as Training's Reset does: it clears the answers, the moves
// and the saved place, and it stood where Next is. A small dialog over the page; "Keep them" has
// the keyboard, Esc and a tap outside keep too, and nothing is cleared until "Clear and start again"
const ASK = { on: false, from: null, keyFn: null };
UI.askOpen = () => ASK.on;
UI.askRestart = function (from) {
  if (ASK.on) return;
  let el = $("ask");
  if (!el) {
    el = document.createElement("div");
    el.id = "ask";
    el.setAttribute("role", "alertdialog");
    el.setAttribute("aria-modal", "true");
    el.setAttribute("aria-labelledby", "ask-h");
    el.setAttribute("aria-describedby", "ask-w");
    el.innerHTML =
      '<div class="ask-in"><p class="ask-h" id="ask-h">Start again?</p><p class="ask-w" id="ask-w">This clears your answers and your saved place.</p>' +
      '<div class="ask-btns"><button type="button" class="ask-keep">Keep them</button><button type="button" class="ask-clear">Clear and start again</button></div></div>';
    document.body.appendChild(el);
    el.addEventListener("click", (e) => {
      e.stopPropagation();
      if (e.target.closest(".ask-clear")) {
        askClose(false);
        D.nav.restart();
      } else if (e.target.closest(".ask-keep") || e.target === el) askClose(true);
    });
  }
  ASK.on = true;
  ASK.from = from || null;
  el.hidden = false;
  ASK.keyFn = (e) => {
    const bs = [...el.querySelectorAll("button")], i = bs.indexOf(document.activeElement);
    e.stopImmediatePropagation();
    if (e.key === "Escape") return e.preventDefault(), askClose(true);
    if (e.key === "Tab" || /^Arrow/.test(e.key)) {
      e.preventDefault();
      const back = e.shiftKey || e.key === "ArrowLeft" || e.key === "ArrowUp";
      bs[(Math.max(0, i) + (back ? bs.length - 1 : 1)) % bs.length].focus({ preventScroll: true });
      return;
    }
    // Enter and Space press the button that has the keyboard; every other key does nothing here
    if (!((e.key === "Enter" || e.key === " ") && i >= 0)) e.preventDefault();
  };
  window.addEventListener("keydown", ASK.keyFn, true);
  el.querySelector(".ask-keep").focus({ preventScroll: true });
};
function askClose(giveBack) {
  if (!ASK.on) return;
  ASK.on = false;
  $("ask").hidden = true;
  window.removeEventListener("keydown", ASK.keyFn, true);
  ASK.keyFn = null;
  if (giveBack && ASK.from && ASK.from.isConnected) ASK.from.focus({ preventScroll: true });
  ASK.from = null;
}

UI.init = function () {
  measureDeck();
  // the controls: back, on (at the end: "Start again"), then narration, Practice, the book, "?".
  // "Details" is there only in a deck that has detail pages.
  // (D141) the tools in the order of the deck's journey, primer, rehearsal, reference (the owner,
  // 2026-12-04): Practice, the book; Practice beside the book, as its peer. The chapters are a row of
  // Practice (Review a chapter), not a button of the bar
  $("controls").innerHTML =
    '<button id="b-prev" type="button" aria-label="Previous step" title="Previous step (Left arrow)">' + ICON.prev + "</button>" +
    (DECK.details ? '<button id="b-dig" type="button" class="wide" title="Go down to the details (Down arrow)">' + ICON.down + "<span>Details</span></button>" : "") +
    '<button id="b-next" type="button" class="primary" aria-label="Next step" title="Next step (Right arrow or Space)"><span class="nx-say">Next</span>' + ICON.next + "</button>" +
    '<span class="sep" aria-hidden="true"></span>' +
    '<button id="b-notes" type="button" aria-pressed="true" aria-label="Narration" title="Show or hide the narration (N)">' + ICON.notes + "</button>" +
    (homeItems().length ? '<button id="b-practice" type="button" aria-label="Practice" aria-haspopup="dialog" aria-expanded="false" title="Practice: try it yourself (P)">' + ICON.practice + '<i class="pr-dot" aria-hidden="true"></i></button>' : "") +
    (DECK.terms.length ? '<button id="b-terms" type="button" aria-label="Codex: tools and terms" aria-haspopup="dialog" title="Codex: tools and terms (T)">' + ICON.terms + "</button>" : "") +
    '<button id="b-help" type="button" aria-label="Keys and colours" title="Keys and colours (?)">' + ICON.help + "</button>";
  if ($("b-practice")) $("b-practice").onclick = () => UI.togglePracticeHome();

  $("b-prev").onclick = () => D.nav.prev();
  // (Version 12, ROUND8-INTERACTION 11 row 7) the end of an optional stop (Go deeper): back to
  // Mission complete, never a restart from the control in Next's place
  $("b-next").onclick = () => (UI.atEnd() && !D.waiting() ? (UI.endIsOptional() ? UI.backToFinal() : UI.askRestart($("b-next"))) : D.nav.next());
  if ($("b-dig")) $("b-dig").onclick = () => (D.current().act === "detail" ? D.nav.up() : D.nav.dig());
  if ($("b-terms")) $("b-terms").onclick = () => UI.toggleTerms();
  $("b-notes").onclick = () => UI.toggleNotes();
  // (D79) the narration's More and Less
  // (D125) the ladder's strip opens the codex at its layer
  if ($("ladder")) $("ladder").addEventListener("click", (e) => UI.openLayer(e.currentTarget.dataset.layer, e.currentTarget));
  // (D133) back to your place, from a look-up; the keyboard goes on to Next (a card's own button, if a card)
  if ($("lookback"))
    $("lookback").addEventListener("click", () => {
      if (!D.lookup || !D.lookup.back()) return;
      if (!cardKind()) $("b-next").focus({ preventScroll: true });
    });
  $("note").addEventListener("click", (e) => {
    const btn = e.target.closest && e.target.closest(".n-more");
    if (btn) setMore(!moreOpen);
  });
  // (D87) Look around sits in the controls' row, first, so it always stands with them
  if ($("look")) {
    $("controls").insertBefore($("look"), $("controls").firstChild);
    $("look").onclick = () => UI.toggleLook();
  }
  $("b-help").onclick = () => UI.toggleHelp();
  if ($("shiftGuide")) D.desk.tools($("controls"));
  $("choice").addEventListener("click", (e) => {
    const p = e.target.closest("button[data-pick]");
    // (D112) a double tap never answers twice: the card scrolls when the clue comes (a short phone has
    // no room under the choices), so another choice may stand where the finger came down; a second
    // tap in the same place within 0.7 s does nothing (33-check.js keeps the place and the time)
    const q = p || e.target.closest("button[data-retry], button[data-show], button[data-hint]");
    const on = q && D.current() ? "step:" + D.current().id + "." + D.state.beat : "";
    if (q && UI.tapTwice && UI.tapTwice(e, on)) return;
    if (q && UI.tapNote) UI.tapNote(e, on);
    // (D187) the links a phone draws once a choice is tapped may stand where that choice was: the second tap of a double tap opens none of them
    if (!q && D.current() && UI.tapTwice && e.target.closest("button[data-res], button[data-sit], button[data-all]") && UI.tapTwice(e, "step:" + D.current().id + "." + D.state.beat)) return;
    if (p) return D.pick(parseInt(p.dataset.pick, 10));
    if (e.target.closest("button[data-retry]")) return void D.retry();
    if (e.target.closest("button[data-hint]")) {
      const sc = D.current(), b = D.state.beat, key = sc.id + "." + b;
      if (UI.feedbackMiss) UI.feedbackMiss(key, null, true);
      return void UI.showClue(sc, b, D.state.clued[key], { requested: true });
    }
    if (e.target.closest("button[data-show]")) return void D.showAnswer();
    // (D144) "↓ What each choice does": the list under the choices, brought into view, the keyboard on it
    if (e.target.closest("button[data-res]")) {
      // (D187) on a phone the list opens as a sheet over the page: nothing is added under the choices
      if (phoneQuestion()) return void UI.openResults(e.target.closest("button[data-res]"));
      const res = $("choice").querySelector(".pq-res:not([hidden])");
      if (res) {
        bringChoice(res);
        const pane = $("choice"), pr = pane.getBoundingClientRect(), r = res.getBoundingClientRect();
        if (r.top < pr.top + 30) pane.scrollTop += r.top - pr.top - 30;
        UI.fitChoice();
        res.focus({ preventScroll: true });
      }
      return;
    }
    // (D187) "The situation" opens and closes the folded situation; "Show all choices" brings back the folded choices
    const sit = e.target.closest("button[data-sit]");
    if (sit) {
      const ch = $("choice"), open = ch.dataset.sit !== "1", list = ch.querySelector("ol"), y = list ? list.getBoundingClientRect().top : 0;
      if (open) ch.dataset.sit = "1";
      else delete ch.dataset.sit;
      sit.setAttribute("aria-expanded", open ? "true" : "false");
      UI.fitQuestion();
      // while a choice can still be tapped (a clue is showing), the page scrolls by what the choices would have moved
      if (list && !document.body.classList.contains("picked") && $("mid")) $("mid").scrollTop += list.getBoundingClientRect().top - y;
      return;
    }
    if (e.target.closest("button[data-all]")) {
      $("choice").dataset.all = "1";
      const f = $("choice").querySelector(".why");
      if (f) (f.tabIndex = -1), f.focus({ preventScroll: true });
      UI.fitQuestion();
      const m = $("mid"), r = f && f.getBoundingClientRect(), v = m && m.getBoundingClientRect();
      if (r && v && r.bottom > v.bottom) m.scrollTop += r.bottom - v.bottom; // the coach's line stays in view under the choices come back
      return;
    }
    // (D139) your own ticket: "A clue", "Go back" after a choice's what-if, "Do it again"
    const dz0 = e.target.closest("button[data-doit=clue]");
    if (dz0) return void UI.practiceClue();
    if (e.target.closest("button[data-whatif=hint]"))
      return void UI.showWhatIf(D.current(), D.state.beat, Number($("choice").dataset.whatif), true);
    if (e.target.closest("button[data-whatif]")) return void UI.whatIfBack();
    if (e.target.closest("button[data-again]")) return void (D.nav.again && D.nav.again(D.current().id));
    // (D149) a step's way to the codex page it plants (ticket.8: Check how your team does it)
    const bk = e.target.closest("button[data-book]");
    // (D160) at one row of the page (predict.see)
    if (bk && bk.dataset.sr) return void (UI.openRunAt && UI.openRunAt(bk.dataset.sr, bk));
    if (bk) return void (UI.openTermAt && UI.openTermAt(bk.dataset.book, bk));
    // a move's chip: the hand and its words are the viewer's own tap; "Play it for me" is the skip
    const dz = e.target.closest("button[data-doit]");
    if (dz) return void (dz.dataset.doit === "you" ? tapMove() : D.doit("auto"));
    if (e.target.closest("button[data-act]")) D.nav.next();
  });
  buildCard();
  buildPeek();
  // watch again: a small ↺ after the step's pips (wide screens; on a phone it is in the drawer), or R
  const pips = $("pips");
  if (pips && !$("b-again")) {
    pips.insertAdjacentHTML("afterend", '<button id="b-again" type="button" aria-label="Watch this step again" title="Watch this step again (R)">' + ICON.again + "</button>");
    $("b-again").onclick = () => D.nav.replay();
  }

  // the rail: every stop on the path, always in view
  const rail = $("rail");
  rail.innerHTML = D.stationList
    .filter((s) => !s.world)
    .map((s) => '<li data-st="' + esc(s.key) + '" data-ch="' + esc(s.chapter) + '"><button type="button" title="' + esc(s.name) + '"><i></i><span>' + esc(s.name) + "</span></button></li>")
    .join("");
  rail.addEventListener("click", (e) => {
    const li = e.target.closest("li[data-st]");
    if (!li) return;
    // on a phone only the current stop shows: it opens the drawer (the strip, and the stops)
    if (li.classList.contains("on") && D.strip && D.strip.hasDrawer()) return void D.strip.toggleDrawer();
    D.nav.goto(D.stations[li.dataset.st].story);
  });

  buildOverview();
  buildHelp();
  buildTerms();
  buildTraining();
  buildPracticeHome(); // (D141)
  probeDrill(); // (D141) is Daily Drill beside the deck?

  let notesOn = true;
  try {
    notesOn = localStorage.getItem("deck.notes") !== "off";
  } catch (e) {}
  setNotes(notesOn);

  window.addEventListener("keydown", onKey);
  // Version 7 (ROUND8.md D44 point 3): a tap on the picture never moves the deck on or back, so a
  // missed tap on a ⊕ name or a move's control never skips a step. It only closes an open ⊕ line.
  // Swipes, the Next and Back buttons and every key stay. A card (it covers the picture) swipes too.
  // One listener pair on the window, so a swipe that starts on a name (the #labels layer) or a card
  // and ends on the picture still counts (R18: the input that dismisses the coach mark also acts).
  // (D105) a code block that scrolls sideways (.ck-code) is never a swipe: its drag scrolls it
  const swipeFrom = (t) => t && t.closest && (t.id === "stage" || t.closest("#labels") || t.closest("#card")) && !t.closest("button, a, input, select, textarea, .ck-code");
  let down = null;
  window.addEventListener("pointerdown", (e) => {
    down = swipeFrom(e.target) ? { x: e.clientX, y: e.clientY, stage: e.target.id === "stage" } : null;
  });
  window.addEventListener("pointerup", (e) => {
    if (!down) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y, was = down;
    down = null;
    // (D140) a tap, on your own ticket's move: on its screen but off its control, one quiet line answers it
    if (Math.abs(dx) < 12 && Math.abs(dy) < 12) return void (was.stage && (UI.unpeek(), UI.practiceMiss(e)));
    if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 48) dx < 0 ? goOn() : D.nav.prev();
    else if (Math.abs(dy) > 60 && DECK.details) dy < 0 ? D.nav.dig() : D.nav.up(); // only a deck with detail pages has an up and a down
  });
  window.addEventListener("pointercancel", () => (down = null));
  // Your own ticket on a phone: the screen itself takes the tap, and the right line's 44px of room
  // reaches over the lines beside it. The line under the finger decides, not the room around it
  window.addEventListener("click", (e) => {
    if (e.target.id === "stage" || !e.target.closest?.(".pp") || e.target.closest("button, a")) return;
    if (!UI.practiceMiss(e)) return;
    e.stopPropagation();
    e.preventDefault();
  }, true);
  // any touch or key: the idle clocks start again; a tap outside an open ⊕ line closes it
  window.addEventListener(
    "pointerdown",
    (e) => {
      D.poke();
      if (UI.peekOpen() && !(e.target.closest && e.target.closest("#peek, .has-x"))) UI.unpeek();
    },
    true
  );
  window.addEventListener("keydown", () => D.poke(), true);

  const wake = () => {
    document.body.classList.remove("idle");
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => document.body.classList.add("idle"), 3600);
  };
  if (window.matchMedia && window.matchMedia("(hover: hover)").matches) {
    window.addEventListener("pointermove", wake);
    window.addEventListener("keydown", wake);
    wake();
  }
};

// "Next" from a key or a swipe. A move waiting on the step plays by itself and a question shows
// its answer first (D.nav.next). At the end of the deck it never restarts by itself: it hands the
// keyboard to "Start again" (the final card's, or the control's), so one more Space or Enter (or
// a tap on it) starts again.
function goOn(key) {
  // (D104) a key on a chapter card whose check nobody has touched: the first press goes to its
  // first question (it used to pass every question without a word); the next one goes on
  if (key === true && UI.checkOffer && UI.checkOffer()) return;
  // (Version 8) the final card's checks: Next goes past them to its rows
  if (D.waiting() || !UI.atEnd() || (UI.checks && UI.checks.replayFrom) || (UI.checkPending && UI.checkPending())) return D.nav.next();
  const b = document.querySelector("#card:not([hidden]) .cd-btns button.primary") || document.querySelector("#cksheet:not([hidden]) .ck-recap button.primary") || $("b-next");
  if (b) b.focus({ preventScroll: true });
}
UI.goOn = goOn;

// (D79) less on screen at once: the narration shows its first sentence; "More" shows the rest and
// "Less" hides it again. The choice is kept in this browser ("deck.more"), so a learner who always
// wants all of it gets all of it. A note whose question is its last sentence (and not the headline)
// shows whole, so the question is never behind "More".
let moreOpen = false;
try {
  moreOpen = localStorage.getItem("deck.more") === "open";
} catch (e) {}
function splitNote(s) {
  // a code span and "e.g." never end a sentence: masked to the same length, then cut in the text itself
  const mask = s.replace(/`[^`]*`/g, (m) => "x".repeat(m.length)).replace(/\b(e\.g|i\.e|etc|vs)\./g, (m) => m.slice(0, -1) + "x");
  const m = /[.?!]["')\]\u201d]*\s+(?=\S)/.exec(mask);
  return m ? [s.slice(0, m.index + m[0].length).trimEnd(), s.slice(m.index + m[0].length)] : [s, ""];
}
UI.splitNote = splitNote;
function fillNote(beat) {
  const note = $("note"), text = beat.note || "";
  let [one, rest] = splitNote(text);
  if (rest && /\?$/.test(text.trim()) && !/\?$/.test(beat.words || "")) (one = text), (rest = "");
  // two layers in one place: all of it (unseen while closed, so the narration keeps its room and the
  // picture never moves when More is tapped) and the first sentence over it, at the bottom
  // (D95) defined words marked, in each layer
  const sc = D.current(), bi = D.state.beat, L = (h) => linkTerms(h, sc, bi);
  note.innerHTML = rest
    ? '<span class="n-all" id="n-all">' + L(rich(one) + " " + rich(rest)) + ' <button type="button" class="n-more" aria-controls="n-all">Less</button></span>' +
      '<span class="n-one">' + L(rich(one)) + ' <button type="button" class="n-more" aria-controls="n-all">More</button></span>'
    : L(rich(one));
  setMore(moreOpen, true);
}
function setMore(open, quiet) {
  moreOpen = !!open;
  const notes = $("notes"), btns = $("note").querySelectorAll(".n-more");
  notes.classList.toggle("has-more", btns.length > 0);
  notes.classList.toggle("more-open", moreOpen);
  for (const btn of btns) {
    btn.setAttribute("aria-expanded", moreOpen ? "true" : "false");
    btn.title = btn.textContent === "Less" ? "Show only the first sentence" : "Show the rest of the narration";
  }
  if (quiet) return;
  // the shown button keeps the keyboard's place
  const shown = [...btns].find((x) => x.getClientRects().length && getComputedStyle(x).visibility !== "hidden");
  if (shown && document.activeElement && document.activeElement.classList.contains("n-more")) shown.focus({ preventScroll: true });
  try {
    localStorage.setItem("deck.more", moreOpen ? "open" : "closed");
  } catch (e) {}
  if (D.kit && D.kit._labelsDirty) D.kit._labelsDirty(); // the narration's height changed: lay the labels out again
}
UI.setMore = setMore;
UI.fillNote = fillNote;
UI.moreOpen = () => moreOpen;

function setNotes(on) {
  document.body.classList.toggle("no-notes", !on);
  $("b-notes").setAttribute("aria-pressed", on ? "true" : "false");
  if (D.kit && D.kit._labelsDirty) D.kit._labelsDirty();
  try {
    localStorage.setItem("deck.notes", on ? "on" : "off");
  } catch (e) {}
}
UI.setNotes = setNotes;
UI.toggleNotes = () => setNotes(document.body.classList.contains("no-notes"));

function onKey(e) {
  if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key !== "Escape" && e.target && e.target.closest && e.target.closest(".fb")) return; // (35-feedback.js) its keys are its own
  const tag = e.target && e.target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
  const k = e.key;
  const overlay = !$("overview").hidden || !$("help").hidden || !$("terms").hidden || trainingOpen() || practiceOpen() || !!(D.map && D.map.bigOpen && D.map.bigOpen()) || resultsOpen();
  if (k === "Escape") {
    if (UI.peekOpen()) UI.unpeek();
    else if (D.look && D.look.on() && !overlay) D.look.close();
    else if (D.strip && D.strip.drawerOpen()) D.strip.drawer(false);
    else if (overlay) closeOverlays();
    // the mission card is the cover page: Esc starts, as Start does (D133: and ends a look-up, as Start does)
    else if (cardKind() === "mission") {
      if (D.lookup && !UI.resumeAt) D.lookup.end();
      D.nav.next();
    }
    e.preventDefault();
    return;
  }
  if (overlay) {
    if (k === "?" || k === "h" || k === "H" || k === "t" || k === "T" || k === "m" || k === "M" || k === "p" || k === "P") {
      closeOverlays();
      e.preventDefault();
    }
    return;
  }
  const onButton = tag === "BUTTON" || tag === "A" || tag === "SUMMARY";
  // (D105) inside a code block that scrolls sideways, Left, Right, Home and End scroll it (the
  // browser's own), never the deck
  if (/^(ArrowLeft|ArrowRight|Home|End)$/.test(k) && e.target && e.target.closest && e.target.closest(".ck-code")) return;
  // (D108) the keyboard is inside an open question block: the arrows move between its answers, and no
  // key moves the deck on from there with questions left (33-check.js says which it took)
  if (UI.checkKey && UI.checkKey(e)) return void e.preventDefault();
  let used = true;
  if (k === "ArrowRight" || k === "PageDown" || (k === " " && !onButton) || (k === "Enter" && !onButton)) goOn(true);
  else if (k === "ArrowLeft" || k === "PageUp" || k === "Backspace") D.nav.prev();
  // a deck with detail pages: down into them and back up. A deck with none: Down and Up are next and back
  else if (k === "ArrowDown") DECK.details ? D.nav.dig() : goOn(true);
  else if (k === "ArrowUp") DECK.details ? D.nav.up() : D.nav.prev();
  else if (k === "Home") D.nav.first();
  else if (k === "End") D.nav.last();
  else if (k >= "1" && k <= "4" && !$("choice").hidden && $("choice").dataset.kind === "predict") D.pick(parseInt(k, 10) - 1);
  else if (k === "n" || k === "N") UI.toggleNotes();
  else if (k === "r" || k === "R") D.nav.replay();
  else if ((k === "m" || k === "M") && D.map && D.map.on) D.map.toggleBig();
  else if ((k === "t" || k === "T") && DECK.terms.length) UI.toggleTerms();
  else if ((k === "p" || k === "P") && $("b-practice")) UI.togglePracticeHome(); // (D141)
  else if (k === "?" || k === "h" || k === "H") UI.toggleHelp();
  else if (k === "f" || k === "F") {
    const el = document.documentElement;
    try {
      if (document.fullscreenElement) document.exitFullscreen();
      else if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
    } catch (err) {}
  } else used = false;
  if (used) e.preventDefault();
}

// (D108) the question's "In the codex" link that opened the codex: the keyboard goes back to it
// (D130) termsBack: the link was inside the Training panel (Trace the change, a Test yourself), which
// stepped aside for the codex: closing the codex brings the panel back (UI.trainingBack)
let termsFrom = null, termsBack = null;
function termsOpener() {
  const el = termsFrom;
  termsFrom = null;
  return el && document.contains(el) && el.getClientRects().length ? el : $("b-terms");
}
function closeOverlays() {
  // the keyboard goes back to the control that opened what was open
  // (D83) Training gives the keyboard back to what opened it: the codex's row, the final card's link
  if (resultsOpen()) return void UI.closeResults(); // (D187)
  if (trainingOpen()) return void closeTraining();
  if (practiceOpen()) return void closePracticeHome(); // (D141)
  // (D141) "Review a chapter", opened from Practice or the final card: the keyboard goes back there
  if (!$("overview").hidden) return void closeReview();
  const back = !$("terms").hidden ? termsBack : null;
  termsBack = null;
  const from = !$("terms").hidden ? termsOpener() : $("b-help");
  // (D54) the bigger map closes itself and gives the keyboard back to the small map
  if (D.map && D.map.bigOpen && D.map.bigOpen()) return void D.map.closeBig();
  $("help").hidden = true;
  $("terms").hidden = true;
  if ($("b-terms")) $("b-terms").setAttribute("aria-expanded", "false");
  if (back && UI.trainingBack) return void UI.trainingBack(back);
  (from || $("b-help")).focus({ preventScroll: true });
}

// (D141) "Review a chapter" (Practice and the final card): every stop by chapter, where a stop
// opens as a look-up (your place is kept, and Back to your place returns), as Look it up's steps do.
// OV.from: the control that opened it, which gets the keyboard back on Close (Practice, opened again,
// when it came from there). Nothing else opens the list
const OV = { from: null, review: false, draw: null, drawn: "" };
function reviewMode(on) {
  OV.review = !!on;
  if (on && OV.draw) OV.draw(); // (D142) its line and which stops it offers, drawn as it opens
}
// (D142) how far the learner has been, as a place in the story: the place a look-up keeps (or would keep),
// the step on screen when moving through the deck, and every step learned (this visit's and those kept in
// this browser). A link from outside opens everything, as it lights the whole codex
function reviewReach() {
  const S = D.state;
  if (HOME.all || (S.lookup && S.lookup.all)) return Infinity;
  const place = D.lookup && D.lookup.place ? D.lookup.place() : "";
  let far = place ? stepIndex(place) : 0;
  if (!S.lookup) far = Math.max(far, nowIndex());
  for (const k in S.learned || {}) if (S.learned[k] && D.byId[k.split(".")[0]]) far = Math.max(far, stepIndex(k));
  return far;
}
UI.openReview = function (from) {
  const ov = $("overview");
  if (!ov) return;
  $("help").hidden = true;
  $("terms").hidden = true;
  hideTraining();
  hidePracticeHome();
  reviewMode(true);
  OV.from = from || null;
  ov.hidden = false;
  const cur = D.current();
  ov.querySelectorAll("button[data-id]").forEach((b) => b.setAttribute("aria-current", b.dataset.id === cur.id ? "true" : "false"));
  // (D141) Review a chapter opens at its top: its title and line, then chapter 1's first stop
  ov.scrollTop = 0;
  const first = ov.querySelector("button[data-id]");
  if (first) first.focus({ preventScroll: true });
};
function closeReview() {
  const from = OV.from;
  OV.from = null;
  $("overview").hidden = true;
  reviewMode(false);
  if (homeBackTo(from, "review-a-chapter")) return;
  const to = from && document.contains(from) && from.getClientRects().length ? from : $("b-practice") || $("b-help");
  if (to) to.focus({ preventScroll: true });
}

UI.toggleHelp = function () {
  $("overview").hidden = true;
  $("terms").hidden = true;
  hideTraining();
  hidePracticeHome();
  const h = $("help");
  h.hidden = !h.hidden;
  if (!h.hidden) {
    h.scrollTop = 0;
    h.querySelector("button").focus({ preventScroll: true });
  }
};

// "Review a chapter"'s list: every stop of the path as a card (its picture, its name, its first words). A deck
// that still has more than one chapter gets one section per chapter, headed by the chapter's name;
// detail pages, in a deck that has them, come last.
function buildOverview() {
  const ov = $("overview");
  const thumbs = window.__DECK_THUMBS || {};
  const card = (sc) => {
    const st = D.stations[sc.station];
    const first = sc.act === "detail" ? sc.beats[0] && sc.beats[0].callout : sc.beats[0] && sc.beats[0].words;
    const th = thumbs[sc.id] ? '<span class="th" style="background-image:url(' + thumbs[sc.id] + ')"></span>' : "";
    // where the stop is in its chapter: "steps 4 to 6" (D179: counted within the chapter, as the top line counts)
    // (a deck with no chapters: its place in the deck, "steps 4 to 6")
    const ks = sc.act === "detail" ? [] : sc.beats.map((_, i) => (DECK.gl ? UI.chapterStep(sc, i) : { k: UI.stepNumber(sc, i) })).filter(Boolean);
    const where = sc.optional ? "optional · " + ks.length + " steps" : ks.length ? (ks.length === 1 ? "step " + ks[0].k : "steps " + ks[0].k + " to " + ks[ks.length - 1].k) : "";
    return (
      '<li><button type="button" data-id="' + esc(sc.id) + '">' + th +
      '<span class="n">' + esc(st ? st.name : "") + (where ? '<span class="at"> · ' + where + "</span>" : "") + "</span>" +
      '<span class="t">' + esc(sc.title) + "</span>" +
      (first ? '<span class="w">' + rich(first) + "</span>" : "") +
      "</button></li>"
    );
  };
  const detail = D.order.filter((s) => s.act === "detail");
  let groups = D.CHAPTERS.map((c) => ({ c, list: D.order.filter((s) => s.act !== "detail" && s.chapter === c.key) })).filter((x) => x.list.length);
  // Version 7: a deck with goals is grouped by its chapters (the mission, chapter 1 .. 3, the
  // ending): "Review a chapter" on the final card opens this list
  const gl = DECK.gl;
  if (gl && gl.chapters.length > 1) {
    const N = gl.goals.length;
    groups = gl.chapters
      .map((ch) => ({
        c: ch.n === "optional" ? { name: ch.title || "Go deeper", blurb: "optional" } : { name: ch.n === 0 ? "Your mission" : ch.n > N ? endingName(ch) : "Chapter " + ch.n + " of " + N, blurb: ch.title || (ch.n > 0 && ch.n <= N ? gl.goals[ch.n - 1].short : "") },
        list: D.story.filter((s) => {
          const i = DECK.startOf[s.id];
          return i >= ch.from && i <= ch.to;
        }),
      }))
      .filter((x) => x.list.length);
  }
  // (D142) Review a chapter offers only what the learner has seen: a stop not reached yet is the same card,
  // dashed and in the muted ink, saying "Not reached yet", and no button (as Practice's rows not open yet)
  const shut = (sc) => {
    const st = D.stations[sc.station];
    return (
      '<li><div class="ov-shut" data-shut="' + esc(sc.id) + '"><span class="n">' + esc(st ? st.name : "") + "</span>" +
      '<span class="t">' + esc(sc.title) + '</span><span class="w">Not reached yet</span></div></li>'
    );
  };
  // (D141) "Review a chapter": each stop opened as a look-up. (D142) Its line promises a kept
  // place only when the look-up will keep one (there is a place to go back to)
  OV.draw = () => {
    const far = reviewReach();
    const reached = (sc) => {
      const story = sc.act === "detail" ? D.byId[(D.stations[sc.station] || {}).story] : sc;
      return !story || (DECK.startOf[story.id] || 0) <= far;
    };
    const place = D.lookup && D.lookup.place ? D.lookup.place() : "";
    const key = "r" + far + ":" + place;
    if (OV.drawn === key) return;
    OV.drawn = key;
    const item = (sc) => (reached(sc) ? card(sc) : shut(sc));
    ov.innerHTML =
      '<div class="ov-in"><header><h2>Review a chapter</h2><button type="button" id="ov-close">Close</button></header>' +
      '<p class="ov-review">Tap a stop to read it again.' + (place ? " Your place is kept: Back to your place returns there." : "") + "</p>" +
      groups.map((x) => "<section>" + (groups.length > 1 ? "<h3>" + esc(x.c.name) + (x.c.blurb ? " · " + esc(x.c.blurb) : "") + "</h3>" : "") + "<ol>" + x.list.map(item).join("") + "</ol></section>").join("") +
      (detail.length ? "<section><h3>Behind each stop: the files and the output (press Down at a stop)</h3><ol>" + detail.map(item).join("") + "</ol></section>" : "") +
      "</div>";
  };
  OV.drawn = "";
  ov.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-id]");
    if (b) {
      ov.hidden = true;
      OV.from = null;
      reviewMode(false);
      if (D.lookup) D.lookup.go(b.dataset.id, 0); // (D141) your place is kept
      else D.nav.goto(b.dataset.id);
    } else if (e.target.id === "ov-close") closeOverlays();
  });
}

function buildHelp() {
  const hasStrip = D.strip && D.platformModel && D.scenes.some((sc) => Array.isArray(sc.model) && sc.model.length);
  const rows = [["Right arrow, Space or swipe left", "Next step"], ["Left arrow or swipe right", "Previous step"]];
  // what a finger does (shown first on a touch screen, where there are no keys). Version 7: a tap on
  // the picture does nothing, so a missed tap never skips a step. (D179) "the blue Next button": a phone's Next
  // shows its word in place of its arrow once a step is done (E3), and stands second from the left, not bottom right
  const touch = [["Swipe left, or the blue Next button", "Next step"], ["Swipe right, or the back arrow", "Previous step"], ["Tapping the picture", "Does nothing: a missed tap never skips a step"]];
  const moves = DECK.moves > 0, names = DECK.explores > 0;
  if (moves) {
    rows.push(["Your move: tap the glowing control", "Or press Next and it plays by itself"]);
    touch.push(["Your move: tap the glowing control", "Or tap Play it for me, or Next"]);
  }
  // (D139) your own ticket: nothing glows until you ask
  if (D.story && D.story.some((s) => s.practice)) {
    rows.push(["Your own ticket: nothing glows", "Tap A clue, and the control glows"]);
    touch.push(["Your own ticket: nothing glows", "Tap A clue, and the control glows"]);
  }
  if (names) {
    rows.push(["Tap a \u2295 name", "One plain line: what it is"]);
    touch.push(["Tap a \u2295 name", "One plain line: what it is"]);
  }
  if (DECK.goals) touch.push(["Tap the rings at the top", "Your goals, and how far you are"]);
  rows.push(["R", "Watch this step again"]);
  if (DECK.details) {
    rows.push(["Down arrow or swipe up", "Go behind this stop: its files and output"], ["Up arrow or swipe down", "Back up to the story"]);
    touch.push(["Swipe up", "Go behind this stop: its files and output"], ["Swipe down", "Back up to the story"]);
  }
  rows.push(["N", "Show or hide the narration"]);
  if (DECK.terms.length) {
    // (D133) and Look it up, the page to start from when stuck. (D137) And your roles: a question's
    // chip names its role, and the codex is where all of them are
    const book = "Codex: Look it up, the four tools, " + (Array.isArray(D.roles) && D.roles.length ? "your roles " : "") + "and every term";
    rows.push(["T", book]);
    touch.push(["Tap the book, bottom right", book]);
  }
  // (D141) Practice has its own button, beside the book (it was "T, then Training")
  if (homeItems().length) {
    rows.push(["P", "Practice: try what the story taught yourself"]);
    touch.push(["Tap the dumbbell, beside the book", "Practice: try what the story taught yourself"]);
  }
  if (D.map && D.map.has && D.map.has()) {
    const mapHelp = D.chapters?.enabled() ? "Your chapters, stopping points and the platform diagram" : "The bigger map: where things are, and a jump to a chapter or a mistake";
    rows.push(["M", mapHelp]);
    touch.push(["Tap the map", mapHelp]);
  }
  rows.push(["Esc", "Close what is open"], ["F", "Full screen"], ["Home, End", "First and last step"]);
  if (hasStrip) touch.push(["Tap the stop's name, top right", "The platform so far, and the stops"]);
  const dl = (list) => "<dl>" + list.map((r) => "<dt>" + esc(r[0]) + "</dt><dd>" + esc(r[1]) + "</dd>").join("") + "</dl>";
  // keys and colours side by side on a wide screen, so the whole key fits without scrolling; on a
  // phone the order is: the platform so far, places, colours, then touch and keys (style.css)
  $("help").innerHTML =
    '<div class="help-in"><section class="help-keys"><p class="help-tour"><button type="button" id="help-tour">Show me around again</button></p>' + UI.modeSwitch("help") + '<h2 class="kbd">Keys</h2><div class="kbd">' + dl(rows) + '</div><h2 class="touch">Touch</h2><div class="touch">' + dl(touch) + "</div>" +
    '</section><section class="help-colours"><h2>Colours</h2><p class="key-lead">The same look means the same thing at every stop.</p>' + colourKey() +
    '<p class="key-note">Screens are drawings of the real ones, with their real words. A screen tagged <b>sample</b> shows output written like a real run&rsquo;s, not captured from one. Cost figures are illustrative.</p>' +
    "</section>" + placesKey() + stripKey() + '<button type="button" id="help-close" class="help-close">Close</button><button type="button" class="help-close end">Close</button></div>';
  // (D104) wired once, however often Help is built
  if ($("help")._wired) return;
  $("help")._wired = true;
  $("help").addEventListener("click", (e) => {
    if (e.target.classList.contains("help-close") || e.target.id === "help") closeOverlays();
    // (D90) the tour again, on the step you are on
    if (e.target.id === "help-tour" && UI.tour) {
      closeOverlays();
      UI.tour.replay();
    }
  });
}

// ---- The codex (ROUND8.md D17 point 4; D81): the four tool cards, then every term in the deck ----
// A step declares  term: { word, means }  (or a list). The codex lists every term of the deck, by
// chapter: a term met so far (taught at this step or before it, or on a step learned in any visit)
// shows its meaning and a "Seen in step N" link that replays that step; a term not met yet is an
// unlit row, its word and "Not met yet", with no meaning to hold now. The terms this step teaches are
// marked New. Above them, Deck.toolCards (05-place.js): what each tool does, never does, and the
// mistake to watch for. Opened by the book beside "?" (or T); closed by Close, Esc, T, or a tap
// outside it. While closed it is not on the page.
const TOOL_ROWS = [["does", "Does"], ["never", "Never"], ["watch", "Watch for"]];
// (D84) a card is lit, like a term, once its `at` step (the step teaching the last term it leans on)
// is met; until then it shows only its name and "Not met yet". n: the step number on screen
function toolCardsHtml(n) {
  const cards = Array.isArray(D.toolCards) ? D.toolCards : [];
  if (!cards.length) return "";
  return (
    '<h3 class="codex-h">The tools</h3><div class="tool-cards">' +
    cards
      .map((c) => {
        const ink = c.zone === "track" ? "var(--track-ink)" : "var(--z-" + esc(c.zone) + "-ink)";
        const met = (id) => { const [sid, sb] = String(id || "").split("."); return !id || !D.byId[sid] || termMet({ scene: sid, step: parseInt(sb, 10) || 0 }, n); };
        if (!met(c.at)) return '<article class="tool-card unmet"><h4>' + esc(c.name) + '</h4><p class="tc-unmet">Not met yet</p></article>';
        // (D106) the "Watch for" row names a chapter 3 mistake: unlit until that mistake is met
        const later = !met(c.watchAt);
        return (
          // (D160) a line under the name on what kind of tool it is (`kindLine`)
          '<article class="tool-card" style="--tc:' + ink + '"><h4>' + esc(c.name) + "</h4>" + (c.kindLine ? '<p class="tc-kind">' + rich(c.kindLine) + "</p>" : "") + "<dl>" +
          TOOL_ROWS.map((r) => '<div class="tc-row' + (r[0] === "watch" && later ? " tc-later" : "") + '"><dt>' + r[1] + "</dt><dd>" + (r[0] === "watch" && later ? metIn(c.watchAt) : rich(c[r[0]])) + "</dd></div>").join("") +
          "</dl></article>"
        );
      })
      .join("") +
    "</div>"
  );
}
// (D107) the safety net: under the tool cards, every check a change meets, in that order, one row each:
// what it catches and what it cannot. A row is lit once its step (`at`) is met, as a term is; until
// then only its name and "Not met yet". Under the rows, the one idea they add up to (once the first
// row is lit and its own step, Deck.safetyNetNoteAt, is met: D153). The questions of the kind "Which check catches it" rest on it, and a question whose
// term is "the safety net" opens the codex here (openTermAt)
function safetyNetHtml(n) {
  const rows = Array.isArray(D.safetyNet) ? D.safetyNet : [];
  if (!rows.length) return "";
  const met = (id) => { const [sid, sb] = String(id || "").split("."); return !id || !D.byId[sid] || termMet({ scene: sid, step: parseInt(sb, 10) || 0 }, n); };
  return (
    '<h3 class="codex-h">The safety net</h3><p class="sn-lead">Each check, in the order a change meets it.</p><ol class="sn-list">' +
    rows
      .map((r, i) =>
        met(r.at)
          ? '<li class="sn-row"><dl><dt><i>' + (i + 1) + "</i>" + rich(r.name) + '</dt><dd class="sn-yes"><b>Catches</b> ' + rich(r.catches) + '</dd><dd class="sn-no"><b>Can' + "'" + 't</b> ' + rich(r.cant) + "</dd></dl></li>"
          : '<li class="sn-row unmet"><dl><dt><i>' + (i + 1) + "</i>" + rich(r.name) + '</dt><dd class="tc-unmet">Not met yet</dd></dl></li>'
      )
      .join("") +
    "</ol>" +
    // (D153) from its own step (Deck.safetyNetNoteAt), where the last word it uses is taught
    (D.safetyNetNote && rows.some((r) => met(r.at)) && met(D.safetyNetNoteAt) ? '<p class="sn-note">' + rich(D.safetyNetNote) + "</p>" : "")
  );
}
// (D131) "How it connects": the three repos, what each holds and who reads it, then how far a change
// in each reaches. Planted at Deck.repoMap.at (path.12, D180: the stack reads your merged entry and copies
// the runbook code in); until then its heading and "Met in chapter 1". Each reach row is lit at its own
// step, as a safety net row is. On its planting step it is marked New, the book too, and the codex
// opens at it. A question whose term is "how it connects" opens it (openTermAt)
const mapHere = () => {
  const M = D.repoMap, sc = D.current && D.current();
  return !!(M && sc && sc.act !== "detail" && sc.id + "." + D.state.beat === M.at);
};
// a list of "what" and its line, each lit at its own step, "Not met yet" until then
const rmRows = (rows, n) => rows.map((r) => (ladderMet(r.at, n)
  ? '<li class="rm-row"><dl><dt>' + rich(r.what) + "</dt><dd>" + rich(r.t) + "</dd></dl></li>"
  : '<li class="rm-row unmet"><dl><dt>' + rich(r.what) + '</dt><dd class="tc-unmet">Not met yet</dd></dl></li>')).join("");
function mapHtml(n) {
  const M = D.repoMap;
  if (!M || !Array.isArray(M.repos) || !M.repos.length) return "";
  const head = '<h3 class="codex-h">How it connects' + (mapHere() ? ' <span class="term-new">New</span>' : "") + "</h3>";
  if (!ladderMet(M.at, n)) return head + '<p class="tc-unmet ld-unmet">' + metIn(M.at) + "</p>";
  return (
    head + '<p class="sn-lead">The three repos: what each holds, and who reads it.</p><ol class="rm-list rm-repos">' +
    M.repos.map((r, i) => '<li class="rm-row"><dl><dt><i aria-hidden="true">' + (i + 1) + "</i>" + rich(r.name) + '</dt><dd class="rm-holds"><b>Holds</b> ' + rich(r.holds) + '</dd><dd class="rm-read"><b>Who reads it</b> ' + rich(r.read) + "</dd></dl></li>").join("") +
    "</ol>" +
    // (D167) the four roles, from the YAML down to the provider; an environment's stacks and the one that runs after
    // another; then how far a change reaches, other teams too: the owner's order (one team's change, the shared code,
    // the module, the stacks, then the blast radius), each row lit at its own step
    (M.roles && M.roles.length ? '<h4 class="ld-h">Who does what</h4><ol class="rm-list rm-roles">' + rmRows(M.roles, n) + "</ol>" : "") +
    (M.stacks && M.stacks.length ? '<h4 class="ld-h">An environment\'s stacks</h4><ol class="rm-list rm-stacks">' + rmRows(M.stacks, n) + "</ol>" : "") +
    '<h4 class="ld-h">How far a change reaches</h4><ol class="rm-list rm-reach">' + rmRows(M.reach || [], n) + "</ol>"
  );
}
// (D156) "What's in each repo" (Deck.repoFiles, 05-place.js): each repo's folders and files as a tree, each
// with its plain line, lit at the step that first shows or uses it; until then its name and "Not met yet"
// on one line, so the tree's shape is there from the start. Under them, how the files get their names, each
// line once it is lit. Planted at path.5 (D180; until then, when it is met); New there and at each later step that
// lights a row or a line (fileSteps), as Reading a plan's symbols is. A file's name in the narration or in
// Training opens it at that file's row (UI.openFileAt)
function filesHtml(n) {
  const F = D.repoFiles;
  if (!F || !Array.isArray(F.repos) || !F.repos.length) return "";
  const head = '<h3 class="codex-h">What\'s in each repo' + (pagesHere().includes(".codex-files") ? NEW_MARK : "") + "</h3>";
  if (!ladderMet(F.at, n)) return head + '<p class="tc-unmet ld-unmet">' + metIn(F.at) + "</p>";
  // (D157) on a later step that lights rows or lines of it (fileSteps), those are marked New and tinted, so
  // what changed is in sight among thirty rows (the codex and its jump line open at the first: filesFirst)
  const k = fileStepHere(), fresh = (x) => !!k && x.at === k;
  const row = (x) => {
    const lit = ladderMet(x.at, n), d = Math.max(0, Math.min(3, x.d | 0)), nw = lit && fresh(x);
    return '<li class="rf-row' + (/\/$/.test(x.f) ? " dir" : "") + (lit ? "" : " unmet") + (nw ? " new" : "") + '" style="--d:' + d + '" data-tf-row="' + esc(x.id) + '"><dl><dt><code>' + esc(x.f) + "</code>" + (nw ? NEW_MARK : "") + "</dt>" +
      (lit ? "<dd>" + rich(x.t) + tableHtml(x.table, n) + "</dd>" : '<dd class="tc-unmet">Not met yet</dd>') + "</dl></li>";
  };
  const names = (F.names || []).filter((r) => ladderMet(r.at, n));
  return (
    head + '<p class="sn-lead">' + rich(F.lead) + "</p>" +
    F.repos.map((r) => '<h4 class="ld-h">' + rich(r.name) + '</h4><ol class="rf-list">' + (r.rows || []).map(row).join("") + "</ol>").join("") +
    (names.length ? '<h4 class="ld-h">How the files get their names</h4>' + names.map((r) => '<p class="rf-note' + (fresh(r) ? ' new">' : '">') + rich(r.t) + (fresh(r) ? NEW_MARK : "") + "</p>").join("") : "")
  );
}
// (D158) a file's own table under its line (the environment folder's README: "What a warehouse entry may say"):
// its rows read from the file itself, never retyped, their first two columns (the key, the values it allows),
// under the head's words, each row once its step is met. { source, lines, head: [two words], rows: [{ line, at }] }
function tableHtml(tb, n) {
  if (!tb || !Array.isArray(tb.rows) || !Array.isArray(tb.head) || typeof D.lines !== "function") return "";
  const cells = (no) => {
    const l = D.lines(tb.source, [[no, no]]);
    const t = l && l[0] ? String(l[0].t).trim() : "";
    return /^\|/.test(t) ? t.replace(/^\||\|$/g, "").split("|").map((c) => c.trim()).slice(0, 2) : null;
  };
  const head = tb.head, rows = tb.rows.filter((r) => ladderMet(r.at, n)).map((r) => cells(r.line)).filter(Boolean);
  if (!rows.length) return "";
  return '<table class="rf-table"><thead><tr>' + head.map((c) => "<th>" + rich(c) + "</th>").join("") + "</tr></thead><tbody>" +
    rows.map((c) => "<tr>" + c.map((x) => "<td>" + rich(x) + "</td>").join("") + "</tr>").join("") + "</tbody></table>";
}
// the steps after its planting that light a row or a line of "What's in each repo"
function fileSteps() {
  const F = D.repoFiles;
  if (!F) return [];
  const all = fileRows().concat(F.names || []).map((r) => r && r.at);
  return [...new Set(all.filter((a) => typeof a === "string" && a !== F.at))];
}
// (D157) the step on screen, when it is one of fileSteps (a later step that lights more of the page), or ""
function fileStepHere() {
  const sc = D.current && D.current();
  if (!sc || sc.act === "detail" || !D.repoFiles) return "";
  const k = sc.id + "." + D.state.beat;
  return fileSteps().includes(k) ? k : "";
}
// (D157) where the codex shows a page it opens at, or its jump line brings up: its top, or, for What's in
// each repo on a step that lights more of it, its first row or line marked New, with a row of the tree above
// it, so what is new is what you see first (it opened at the config repo's rows, lit since path.5)
function pageScrollTop(box, list, pg) {
  // (D160) and How Spacelift runs your change, the same way: its first row marked New
  // (D175) and How Terraform makes a change
  const first = pg.classList.contains("codex-files") ? pg.querySelector(".rf-row.new, .rf-note.new") : pg.classList.contains("codex-run") || pg.classList.contains("codex-tf") ? pg.querySelector(".sr-row.new, .sr-note.new") : null;
  if (!first) return Math.max(0, pg.offsetTop - list.offsetTop - 12);
  return Math.max(0, list.scrollTop + first.getBoundingClientRect().top - list.getBoundingClientRect().top - 56);
}
// UI.openFileAt(id, from): the codex at "What's in each repo", scrolled to one file's row, lit
UI.openFileAt = function (id, from) {
  UI.openTermAt("what's in each repo", from);
  const box = $("terms"), list = box && box.querySelector(".terms-list");
  const row = box && box.querySelector('.rf-row[data-tf-row="' + CSS.escape(String(id || "")) + '"]');
  if (!row || !list) return;
  const sec = box.querySelector(".codex-files");
  if (sec) sec.classList.remove("lit");
  list.scrollTop = Math.max(0, list.scrollTop + row.getBoundingClientRect().top - list.getBoundingClientRect().top - 64);
  for (const r of box.querySelectorAll(".rf-row.now")) r.classList.remove("now");
  row.classList.add("now");
  void row.offsetWidth;
  row.classList.add("lit");
  fillJump();
};
// (D160) "How Spacelift runs your change" (Deck.spaceliftRun, 05-place.js): Spacelift as one picture. Its
// groups of rows (a stack, what starts a run, one run step by step, how it stops early, and, lit at ticket.8,
// what your team's own stacks may set up their own way: D161) and notes, each row
// lit at the step that first shows or says it, "Not met yet" until then, so the page's shape is there from
// the start. The steps' group is drawn as a sequence: a strip of the statuses in the order a run shows them,
// then the same statuses numbered, each with what it means. Planted at path.11 (D180; until then, when it is met);
// New there and at each later step that lights a row (runSteps), those rows marked New, as What's in each
// repo marks its rows. A term's `see` and a question's `see` open it at one row (UI.openRunAt)
const RUN_INK = { Unconfirmed: "warn", Finished: "pass", Failed: "fail", Discarded: "off" };
const runRows = () => {
  const R = D.spaceliftRun;
  return R && Array.isArray(R.groups) ? R.groups.flatMap((g) => g.rows || []).concat(R.notes || []) : [];
};
function runHtml(n) {
  const R = D.spaceliftRun;
  if (!R || !Array.isArray(R.groups) || !R.groups.length) return "";
  const head = '<h3 class="codex-h">How Spacelift runs your change' + (pagesHere().includes(".codex-run") ? NEW_MARK : "") + "</h3>";
  if (!ladderMet(R.at, n)) return head + '<p class="tc-unmet ld-unmet">' + metIn(R.at) + "</p>";
  const k = runStepHere(), fresh = (x) => !!k && x.at === k;
  // a status's name as a pill, in the run screen's ink; numbered in the steps' group
  const pill = (x) => '<span class="sr-pill' + (RUN_INK[x.name] ? " " + RUN_INK[x.name] : "") + '">' + rich(x.name) + "</span>";
  const row = (x, i, g) => {
    const lit = ladderMet(x.at, n), nw = lit && fresh(x);
    const name = g.steps ? '<i aria-hidden="true">' + (i + 1) + "</i>" + pill(x) : g.status ? pill(x) : rich(x.name);
    return '<li class="rm-row sr-row' + (lit ? "" : " unmet") + (nw ? " new" : "") + '" data-sr-row="' + esc(x.id) + '"><dl><dt>' + name + (nw ? NEW_MARK : "") + "</dt>" +
      (lit ? "<dd>" + rich(x.t) + "</dd>" : '<dd class="tc-unmet">Not met yet</dd>') + "</dl></li>";
  };
  // the sequence at a glance: each status in the order a run shows it, dim until its row is lit (the rows
  // under it say the same, so a screen reader hears them there)
  // (each arrow kept with the status after it, so a line never ends on an arrow)
  const strip = (rows) => '<p class="sr-flow" aria-hidden="true">' + rows.map((x, i) => '<span class="sr-at">' + (i ? '<span class="sr-to">\u2192</span>' : "") + '<span class="sr-pill' + (RUN_INK[x.name] ? " " + RUN_INK[x.name] : "") + (ladderMet(x.at, n) ? "" : " dim") + '">' + esc(x.name) + "</span></span>").join("") + "</p>";
  const notes = (R.notes || []).filter((x) => ladderMet(x.at, n));
  // (D161) the notes are about one run, so they stand under its lists; a group marked `last` (your team's own
  // stacks) comes after them
  const group = (list) => list.map((g) => '<h4 class="ld-h">' + rich(g.title) + "</h4>" + (g.steps ? strip(g.rows || []) : "") +
    '<ol class="rm-list rm-reach sr-list' + (g.steps ? " sr-steps" : "") + '">' + (g.rows || []).map((x, i) => row(x, i, g)).join("") + "</ol>").join("");
  return (
    head + '<p class="sn-lead">' + rich(R.lead) + "</p>" +
    group(R.groups.filter((g) => !g.last)) +
    notes.map((x) => '<p class="sr-note' + (fresh(x) ? " new" : "") + '" data-sr-row="' + esc(x.id) + '">' + rich(x.t) + (fresh(x) ? NEW_MARK : "") + "</p>").join("") +
    group(R.groups.filter((g) => g.last))
  );
}
// the steps after its planting that light a row or a note of "How Spacelift runs your change"
function runSteps() {
  const R = D.spaceliftRun;
  if (!R) return [];
  return [...new Set(runRows().map((r) => r && r.at).filter((a) => typeof a === "string" && a !== R.at))];
}
// the step on screen, when it is one of runSteps (a later step that lights more of the page), or ""
function runStepHere() {
  const sc = D.current && D.current();
  if (!sc || sc.act === "detail" || !D.spaceliftRun) return "";
  const k = sc.id + "." + D.state.beat;
  return runSteps().includes(k) ? k : "";
}
// UI.openRunAt(id, from): the codex at "How Spacelift runs your change", scrolled to one row, lit. A term's
// "See how Spacelift runs it" and a question's link (predict.see) open it so
UI.openRunAt = function (id, from) {
  UI.openTermAt("how spacelift runs your change", from);
  const box = $("terms"), list = box && box.querySelector(".terms-list");
  const row = box && box.querySelector('.codex-run [data-sr-row="' + CSS.escape(String(id || "")) + '"]');
  if (!row || !list) return;
  const sec = box.querySelector(".codex-run");
  if (sec) sec.classList.remove("lit");
  list.scrollTop = Math.max(0, list.scrollTop + row.getBoundingClientRect().top - list.getBoundingClientRect().top - 64);
  for (const r of box.querySelectorAll(".codex-run .now")) r.classList.remove("now");
  row.classList.add("now");
  void row.offsetWidth;
  row.classList.add("lit");
  fillJump();
  // (D161) a link inside the codex is drawn again as the codex fills, so the keyboard had nowhere to be: the
  // row it opened takes it, and the next Tab goes on from there (a codex just opened keeps its own focus)
  const a = document.activeElement;
  if (!a || a === document.body || !a.isConnected) {
    row.setAttribute("tabindex", "-1");
    row.focus({ preventScroll: true });
  }
};
// (D160) a row of the page, by its id, once the page and the row are met: what a link to it needs
function runRowMet(id, n) {
  const R = D.spaceliftRun, x = runRows().find((r) => r.id === id);
  return !!(R && x && ladderMet(R.at, n) && ladderMet(x.at, n));
}
UI.runRowMet = (id) => {
  const sc = D.current && D.current();
  return !!sc && runRowMet(id, UI.stepNumber(sc, D.state.beat));
};
// (D175) "How Terraform makes a change" (Deck.terraformModel, 05-place.js): the model of infrastructure as code, in
// the Spacelift page's form. Its lead (why first), its groups of rows (what the code says; what happens in each run)
// and its notes, each row lit at the step that first shows or says it, "Not met yet" until then. A row's `code` is
// lines of an embedded example file, read from the file itself (Deck.lines), never retyped, in a sideways-scrolling
// region as a word's code is (termCode), with what each part of them is under it. Planted at path.12 (D180; until then,
// when it is met); New there and at each later step that lights a row (tfSteps), those rows marked New
const tfRows = () => {
  const T = D.terraformModel;
  return T && Array.isArray(T.groups) ? T.groups.flatMap((g) => g.rows || []).concat(T.notes || []) : [];
};
function tfCode(c, name) {
  if (!c || typeof D.lines !== "function") return "";
  const l = D.lines(c.source, c.lines) || [];
  if (!l.length) return "";
  const reading = (c.reading || []).map((r) => '<li><code>' + esc(r.find) + "</code> " + rich(r.t) + "</li>").join("");
  return (c.head ? '<p class="tw-src">' + rich(c.head) + "</p>" : "") +
    '<div class="ck-code tw-code tf-code" role="region" tabindex="0" aria-label="' + esc(name + ", as code") + '"><pre class="ck-ctx">' +
    l.map((x) => "<span" + (x.dim ? ' class="dim"' : "") + ">" + esc(x.t) + "</span>").join("\n") + "</pre></div>" +
    (reading ? '<ul class="tf-read">' + reading + "</ul>" : "");
}
function tfHtml(n) {
  const T = D.terraformModel;
  if (!T || !Array.isArray(T.groups) || !T.groups.length) return "";
  const head = '<h3 class="codex-h">How Terraform makes a change' + (pagesHere().includes(".codex-tf") ? NEW_MARK : "") + "</h3>";
  if (!ladderMet(T.at, n)) return head + '<p class="tc-unmet ld-unmet">' + metIn(T.at) + "</p>";
  const k = tfStepHere(), fresh = (x) => !!k && x.at === k;
  const row = (x) => {
    const lit = ladderMet(x.at, n), nw = lit && fresh(x);
    return '<li class="rm-row sr-row tf-row' + (lit ? "" : " unmet") + (nw ? " new" : "") + '" data-tf-model="' + esc(x.id) + '"><dl><dt>' + rich(x.name) + (nw ? NEW_MARK : "") + "</dt>" +
      (lit ? "<dd>" + rich(x.t) + tfCode(x.code, x.name.replace(/`/g, "")) + "</dd>" : '<dd class="tc-unmet">Not met yet</dd>') + "</dl></li>";
  };
  const notes = (T.notes || []).filter((x) => ladderMet(x.at, n));
  return (
    head + '<p class="sn-lead">' + rich(T.lead) + "</p>" +
    T.groups.map((g) => '<h4 class="ld-h">' + rich(g.title) + '</h4><ol class="rm-list rm-reach sr-list tf-list">' + (g.rows || []).map(row).join("") + "</ol>").join("") +
    notes.map((x) => '<p class="sr-note tf-note' + (fresh(x) ? " new" : "") + '" data-tf-model="' + esc(x.id) + '">' + rich(x.t) + (fresh(x) ? NEW_MARK : "") + "</p>").join("")
  );
}
// the steps after its planting that light a row or a note of "How Terraform makes a change"
function tfSteps() {
  const T = D.terraformModel;
  if (!T) return [];
  return [...new Set(tfRows().map((r) => r && r.at).filter((a) => typeof a === "string" && a !== T.at))];
}
// the step on screen, when it is one of tfSteps (a later step that lights more of the page), or ""
function tfStepHere() {
  const sc = D.current && D.current();
  if (!sc || sc.act === "detail" || !D.terraformModel) return "";
  const k = sc.id + "." + D.state.beat;
  return tfSteps().includes(k) ? k : "";
}
// (D146) "Reading a plan's symbols": the mark at the start of a plan's line, on a resource's line (what
// happens to the whole thing) and on a setting's line (what happens to that one value), and why a
// setting can make a whole resource be replaced. Planted at the first plan you read (Deck.planSymbols.at,
// path.13, D180); each row is lit at the step that shows it, "Not met yet" until then, as the safety net's are.
// On its planting step it is marked New, the book too; it gives way to the step's own New words, as Look
// it up does. A question whose term is "reading a plan's symbols" opens it (openTermAt)
// (D147) marked New again, the book too, at each later step that lights a row or a line of it
// (signSteps); out of sight above the step's New words, the jump line names it (fillJump)
const SIGN_INK = { "+": "add", "~": "chg", "-": "del", "-/+": "del" };
function signsHtml(n) {
  const P = D.planSymbols;
  if (!P || !Array.isArray(P.resource) || !P.resource.length) return "";
  const head = '<h3 class="codex-h">Reading a plan\'s symbols' + (pageHere() === ".codex-signs" ? NEW_MARK : "") + "</h3>";
  if (!ladderMet(P.at, n)) return head + '<p class="tc-unmet ld-unmet">' + metIn(P.at) + "</p>";
  const mark = (m) => '<code class="ps-mark">' + (SIGN_INK[m] ? '<b class="pm ' + SIGN_INK[m] + '">' + esc(m) + "</b>" : esc(m)) + "</code>";
  const rows = (list) =>
    '<ol class="rm-list rm-reach ps-list">' +
    list.map((r) => (ladderMet(r.at, n)
      ? '<li class="rm-row"><dl><dt>' + mark(r.mark) + "</dt><dd>" + rich(r.t) + "</dd></dl></li>"
      : '<li class="rm-row unmet"><dl><dt>' + mark(r.mark) + '</dt><dd class="tc-unmet">Not met yet</dd></dl></li>')).join("") +
    "</ol>";
  const lines = (list) => (list || []).filter((r) => ladderMet(r.at, n)).map((r) => '<p class="sn-note">' + rich(r.t) + "</p>").join("");
  return (
    head + '<p class="sn-lead">' + rich(P.lead) + "</p>" +
    '<h4 class="ld-h">On a <code>resource</code> line</h4>' + rows(P.resource) +
    '<h4 class="ld-h">On a setting line</h4>' + rows(P.setting) + lines(P.note) +
    ((P.why || []).some((r) => ladderMet(r.at, n)) ? '<h4 class="ld-h">Why a whole resource is replaced</h4>' + lines(P.why) : "")
  );
}
// (D133) the codex's pages, each by its word (the word a question's "In the codex", a Look it up link
// and "#codex/<word>" name it by), its section and the step that plants it: the step a link opens
// under the codex, and the one whose New mark it carries (How it connects, Look it up, the checklist)
const NEW_MARK = ' <span class="term-new">New</span>';
function codexPages() {
  const first = (list) => (list || []).map((r) => r && r.at).filter((a) => typeof a === "string").sort((a, b) => stepIndex(a) - stepIndex(b))[0] || "";
  return [
    { word: "look it up", sel: ".codex-look", at: D.lookItUp ? D.lookItUp.at : "", plants: true },
    { word: "how it connects", sel: ".codex-map", at: D.repoMap ? D.repoMap.at : "", plants: true },
    // (D156) planted at path.5 (D180; Look it up at path.6, the step's own page there); after How it
    // connects in the codex, the three repos then what is in each
    { word: "what's in each repo", sel: ".codex-files", at: D.repoFiles ? D.repoFiles.at : "", plants: true, also: fileSteps() },
    // (D160) planted at path.11 (D180; How it connects at path.12, the step's own page there): the repos,
    // then what is in each, then how Spacelift runs a change through them
    // (D175) planted at path.12, with How it connects: after the repos and their files, how Terraform turns their code into a change,
    // then how Spacelift runs it
    { word: "how terraform makes a change", sel: ".codex-tf", at: D.terraformModel ? D.terraformModel.at : "", plants: true, also: tfSteps() },
    { word: "how spacelift runs your change", sel: ".codex-run", at: D.spaceliftRun ? D.spaceliftRun.at : "", plants: true, also: runSteps() },
    { word: "the safety net", sel: ".codex-net", at: first(D.safetyNet) },
    { word: "reading a plan's symbols", sel: ".codex-signs", at: D.planSymbols ? D.planSymbols.at : "", plants: true, also: signSteps() },
    // (D158) planted at job.1, chapter 2's first designing step, before Before you merge (job.5)
    { word: "a good change", sel: ".codex-good", at: D.goodChange ? D.goodChange.at : "", plants: true },
    { word: "before you merge", sel: ".codex-before", at: D.ladder ? first(D.ladder.before) : "" },
    { word: "checklist for a change", sel: ".codex-check", at: D.checklist ? D.checklist.at : "", plants: true },
    { word: "where is the problem?", sel: ".codex-ladder", at: D.ladder ? D.ladder.at : "" },
    { word: "check how your team does it", sel: ".codex-team", at: D.teamCheck ? D.teamCheck.at : "", plants: true }, // (D148)
  ].filter((p) => p.at);
}
function stepIndex(id) {
  const [sid, sb] = String(id || "").split(".");
  return (DECK.startOf[sid] || 0) + (parseInt(sb, 10) || 0);
}
// (D147) the steps after its planting that light a row or a line of "Reading a plan's symbols"
function signSteps() {
  const P = D.planSymbols;
  if (!P) return [];
  const all = [].concat(P.resource || [], P.setting || [], P.note || [], P.why || []).map((r) => r && r.at);
  return [...new Set(all.filter((a) => typeof a === "string" && a !== P.at))];
}
// the page planted on the step on screen (its selector), or "" (D147: or a page it lights more of)
// (D156) every such page, in the codex's order: two can be New on one step (path.12 plants How it connects and How
// Terraform makes a change, and lights files; D180). The first is the one the codex
// opens at and the jump line names; each one's heading carries New
function pagesHere() {
  const sc = D.current && D.current();
  if (!sc || sc.act === "detail") return [];
  const k = sc.id + "." + D.state.beat;
  // (D160) a page planted here comes before one only lit more here, so the step's own page is the one the codex
  // opens at and the jump line names (path.13 plants Reading a plan's symbols and lights How Spacelift runs your
  // change, which stands before it in the codex)
  const all = codexPages().filter((x) => x.plants && (x.at === k || (x.also || []).includes(k)));
  return all.filter((x) => x.at === k).concat(all.filter((x) => x.at !== k)).map((x) => x.sel);
}
function pageHere() {
  return pagesHere()[0] || "";
}
// "Met in chapter N": the chapter of a step, for a page not met yet
function metIn(at) {
  const gl = DECK.gl, i = stepIndex(at);
  const ch = gl && gl.chapters.find((c) => typeof c.n === "number" && c.n > 0 && c.n <= gl.goals.length && i >= c.from && i <= c.to);
  const sc = D.byId[String(at || "").split(".")[0]];
  return ch ? "Met in chapter " + ch.n : sc && sc.level === "next" ? "Met in the next level" : "Not met yet";
}
// UI.codexPlace("look-it-up") -> { word, id, beat }: a word of the codex or one of its pages, by the
// way a link writes it (D.links.slug), and the step that teaches or plants it; null when there is none
UI.codexPlace = function (slug) {
  const want = D.links ? D.links.slug(slug) : String(slug || "");
  if (!want) return null;
  const p = codexPages().find((x) => D.links.slug(x.word) === want);
  if (p) {
    const [id, b] = p.at.split(".");
    return D.byId[id] ? { word: p.word, id, beat: parseInt(b, 10) || 0 } : null;
  }
  const t = DECK.terms.find((x) => D.links.slug(x.word) === want);
  return t && D.byId[t.scene] ? { word: t.word, id: t.scene, beat: t.step } : null;
};
// (D133) "Look it up": the questions people ask while they work (Deck.lookItUp, 05-place.js), each with
// the step or page that answers it. A row is lit at its `at`; a link shows once its own step is met. A
// step's link opens it as a look-up (the place you were is kept: Back to your place returns); a page's
// opens the codex there. Planted at path.6 (D180); before it, its heading and "Met in chapter 1"
const LOOK_SAY = { "how terraform makes a change": "How Terraform makes a change", "how spacelift runs your change": "How Spacelift runs your change","a good change": "A good change", "what's in each repo": "What's in each repo", "check how your team does it": "Check how your team does it", "reading a plan's symbols": "Reading a plan's symbols", "how it connects": "How it connects", "where is the problem?": "Where is the problem?", "the safety net": "The safety net", "before you merge": "Before you merge", "checklist for a change": "Checklist for a change", words: "The words, below" };
function lookHtml(n) {
  const L = D.lookItUp;
  if (!L || !Array.isArray(L.rows) || !L.rows.length) return "";
  const head = '<h3 class="codex-h">Look it up' + (pageHere() === ".codex-look" ? NEW_MARK : "") + "</h3>";
  if (!ladderMet(L.at, n)) return head + '<p class="tc-unmet ld-unmet">' + metIn(L.at) + "</p>";
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const link = (g) => {
    // (D141) an item of Practice, once it is open
    if (g.practice) {
      const it = homeItems().find((x) => x.id === g.practice);
      if (!it || !homeIsOpen(it)) return "";
      return '<button type="button" class="lk-go lk-page" data-practice="' + esc(it.id) + '"><span class="lk-say">' + rich(g.say || it.name) + '</span><span class="lk-where">In Practice</span></button>';
    }
    // (D158) a row of What's in each repo (its id), once that row is lit: it opens the codex there (UI.openFileAt)
    if (g.file) {
      const row = fileRows().find((x) => x.id === g.file);
      if (!row || !ladderMet(row.at, n) || !ladderMet(D.repoFiles.at, n)) return "";
      return '<button type="button" class="lk-go lk-page lk-file" data-file="' + esc(g.file) + '"><span class="lk-say">' + rich(g.say || row.f) + '</span><span class="lk-where">In the codex</span></button>';
    }
    if (g.page) {
      const p = codexPages().find((x) => x.word === g.page);
      if (g.page !== "words" && (!p || !ladderMet(p.at, n))) return "";
      return '<button type="button" class="lk-go lk-page" data-word="' + esc(g.page) + '"><span class="lk-say">' + rich(g.say || LOOK_SAY[g.page] || g.page) + '</span><span class="lk-where">In the codex</span></button>';
    }
    const [sid, sb] = String(g.step || "").split("."), sc = D.byId[sid], b = parseInt(sb, 10) || 0;
    if (!sc || !sc.beats[b] || !ladderMet(g.step, n)) return "";
    const said = g.say || String(sc.beats[b].words || sc.title || "").replace(/\*\*/g, "");
    return '<button type="button" class="lk-go lk-step" data-scene="' + esc(sid) + '" data-step="' + b + '"><span class="lk-say">' + rich(said) + '</span><span class="lk-where">' + esc(cap(UI.stepLabel(sc, b))) + "</span></button>";
  };
  return (
    head + '<p class="sn-lead">' + rich(L.lead) + '</p><ol class="lk-list">' +
    L.rows.map((r) => (ladderMet(r.at, n)
      ? '<li class="lk-row"><p class="lk-q">' + rich(r.q) + '</p><p class="lk-a">' + rich(r.a) + '</p><div class="lk-links">' + (r.go || []).map(link).join("") + "</div></li>"
      : '<li class="lk-row unmet"><p class="lk-q">' + rich(r.q) + '</p><p class="tc-unmet">Not met yet</p></li>')).join("") +
    "</ol>"
  );
}
// (D133) the checklist for a change (Deck.checklist): chapter 1's stages in Trace the change's words, each
// with what you do there, numbered as the safety net is; under them Training's line on UAT and prod.
// Planted at job.14; before it, its heading and "Met in chapter 2"
function checklistHtml(n) {
  const C = D.checklist;
  if (!C || !Array.isArray(C.rows) || !C.rows.length) return "";
  const head = '<h3 class="codex-h">Checklist for a change' + (pageHere() === ".codex-check" ? NEW_MARK : "") + "</h3>";
  if (!ladderMet(C.at, n)) return head + '<p class="tc-unmet ld-unmet">' + metIn(C.at) + "</p>";
  return (
    head + '<p class="sn-lead">' + rich(C.lead) + '</p><ol class="cl-list">' +
    C.rows.map((r, i) => '<li class="cl-row"><dl><dt><i aria-hidden="true">' + (i + 1) + "</i>" + rich(r.stage) + "</dt><dd>" + rich(r.t) + "</dd></dl></li>").join("") +
    "</ol>" + (D.checklistAfter ? '<p class="sn-note">' + rich(D.checklistAfter) + "</p>" : "")
  );
}
// (D148) "Check how your team does it" (Deck.teamCheck): what the deck cannot know about your team, as
// questions to ask a teammate, in groups, numbered through so "the first five" can be found; each row's
// link opens the step where the deck shows its example's way, as a look-up (Look it up's own buttons, so
// the codex's click handler and Back to your place work the same). Planted at ticket.8; before it, its
// heading and when it is met
function teamHtml(n) {
  const T = D.teamCheck;
  if (!T || !Array.isArray(T.groups) || !T.groups.length) return "";
  const head = '<h3 class="codex-h">Check how your team does it' + (pageHere() === ".codex-team" ? NEW_MARK : "") + "</h3>";
  if (!ladderMet(T.at, n)) return head + '<p class="tc-unmet ld-unmet">' + metIn(T.at) + "</p>";
  const link = (from) => {
    const [sid, sb] = String(from || "").split("."), sc = D.byId[sid], b = parseInt(sb, 10) || 0;
    if (!sc || !sc.beats[b] || !ladderMet(from, n)) return "";
    return '<button type="button" class="lk-go lk-step" data-scene="' + esc(sid) + '" data-step="' + b + '"><span class="lk-say">How the deck does it</span><span class="lk-where">' + esc(UI.stepLabel(sc, b).replace(/^./, (c) => c.toUpperCase())) + "</span></button>";
  };
  let i = 0;
  return (
    head + '<p class="sn-lead">' + rich(T.lead) + "</p>" +
    T.groups.map((g) =>
      '<h4 class="ld-h">' + rich(g.title) + "</h4>" + (g.at && !ladderMet(g.at, n) ? '<p class="tc-unmet ld-unmet">' + metIn(g.at) + "</p>" : '<ol class="lk-list tm-list">' +
      (g.rows || []).map((r) => '<li class="lk-row tm-row"><p class="lk-a"><i aria-hidden="true">' + ++i + "</i><span>" + rich(r.t) + '</span></p><div class="lk-links">' + link(r.from) + "</div></li>").join("") +
      "</ol>")).join("")
  );
}
// (D125) "Where is the problem?": the layers a change passes through, each with what goes wrong
// there and what a failed run's log says when it is that layer, then the five questions for every
// problem. Planted when the first thing goes wrong in the week on call (Deck.ladder.at): until then
// its heading and one line, "Met in chapter 3". A step's `layer` opens it here (the strip)
function ladderMet(id, n) {
  const [sid, sb] = String(id || "").split(".");
  return !id || !D.byId[sid] || termMet({ scene: sid, step: parseInt(sb, 10) || 0 }, n);
}
function ladderHtml(n) {
  const L = D.ladder;
  if (!L || !Array.isArray(L.rows) || !L.rows.length) return "";
  if (!ladderMet(L.at, n)) return '<h3 class="codex-h">Where is the problem?</h3><p class="tc-unmet ld-unmet">' + metIn(L.at) + "</p>";
  const ink = (z) => (z === "track" ? "var(--track-ink)" : "var(--z-" + esc(z) + "-ink)");
  return (
    '<h3 class="codex-h">Where is the problem?</h3><p class="sn-lead">The layers a change passes through, in order. Find the layer first.</p><ol class="ld-list">' +
    L.rows.map((r, i) => '<li class="ld-row" data-layer="' + esc(r.id) + '" style="--ld:' + ink(r.zone) + '"><dl><dt><i aria-hidden="true">' + (i + 1) + "</i>" + rich(r.name) + '</dt><dd class="ld-what">' + rich(r.what) + '</dd><dd class="ld-log"><b>In a log</b> ' + rich(r.log) + "</dd></dl></li>").join("") +
    '</ol><h4 class="ld-h">The same five questions, every time</h4><ol class="ld-routine">' + (L.routine || []).map((t) => "<li>" + rich(t) + "</li>").join("") + "</ol>"
  );
}
// (D136) "Your roles": each kind of question as a role on the team (Deck.roles, 05-place.js), in the
// order the story first asks them: its mark, its name, and its kind in plain words. A role is lit once
// a question of its kind has been answered in this browser, right or not (33-check.js keeps it); until
// then it is unlit, as an unmet term is, and says so to a screen reader. No count and no level: what
// you have done, never a score
// (D137) planted where the first question with a role is asked (job.0's card, chapter 2): before it,
// its heading and "Met in chapter 2", as Where is the problem? is planted, unless a role is already lit
// (a warm-up on a return, or answers kept from before)
function rolesHtml(n) {
  const list = Array.isArray(D.roles) ? D.roles : [];
  if (!list.length || !UI.roleLit || !UI.roleMark) return "";
  const at = D.rolesAt;
  if (at && !ladderMet(at, n)) return '<h3 class="codex-h">Your roles</h3><p class="tc-unmet ld-unmet">' + metIn(at) + "</p>";
  return (
    '<h3 class="codex-h">Your roles</h3>' + (D.rolesLead ? '<p class="sn-lead">' + rich(D.rolesLead) + "</p>" : "") + '<dl class="ro-list">' +
    list
      .map((r) => {
        const on = UI.roleLit(r.cat);
        return '<div class="ro-row' + (on ? " on" : "") + '" data-cat="' + esc(r.cat) + '"><dt>' + UI.roleMark(r, "ro-mark") + esc(r.name) + '<span class="vh">' + (on ? ", lit" : ", not lit yet") + "</span></dt><dd>" + esc(r.cat) + "</dd></div>";
      })
      .join("") +
    "</dl>"
  );
}
// (D158) "A good change" (Deck.goodChange, 05-place.js): the six qualities of a good change, numbered as the
// checklist's stages are, each with its line from chapter 2's change and, once its step is met, a link that
// opens that step as a look-up (Look it up's own buttons, so the codex's click handler and Back to your
// place work the same). Planted at job.1, where job.1's card lists them; before it, its heading and when it
// is met. Nothing on it is ticked or counted. The practice ticket's lens (ticket.2) opens it
function goodHtml(n) {
  const G = D.goodChange;
  if (!G || !Array.isArray(G.rows) || !G.rows.length) return "";
  const head = '<h3 class="codex-h">A good change' + (pagesHere().includes(".codex-good") ? NEW_MARK : "") + "</h3>";
  if (!ladderMet(G.at, n)) return head + '<p class="tc-unmet ld-unmet">' + metIn(G.at) + "</p>";
  const link = (g) => {
    const [sid, sb] = String((g && g.at) || "").split("."), sc = D.byId[sid], b = parseInt(sb, 10) || 0;
    if (!sc || !sc.beats[b] || !ladderMet(g.at, n)) return "";
    return '<button type="button" class="lk-go lk-step" data-scene="' + esc(sid) + '" data-step="' + b + '"><span class="lk-say">' + rich(g.say || "") + '</span><span class="lk-where">' + esc(UI.stepLabel(sc, b).replace(/^./, (c) => c.toUpperCase())) + "</span></button>";
  };
  // (D169) `also`: more of the quality, each one sentence, shown once its step is met (none before: the row's own
  // line stands alone until then), with a link to the page that shows it whole where it names one
  const pageLink = (g) => {
    const p = g && g.page ? codexPages().find((x) => x.word === g.page) : null;
    if (!p || !ladderMet(p.at, n)) return "";
    return '<button type="button" class="lk-go lk-page" data-word="' + esc(g.page) + '"><span class="lk-say">' + rich(g.say || LOOK_SAY[g.page] || g.page) + '</span><span class="lk-where">In the codex</span></button>';
  };
  const also = (r) => {
    const met = (Array.isArray(r.also) ? r.also : []).filter((x) => x && ladderMet(x.at, n));
    if (!met.length) return "";
    return '<ul class="gc-also">' + met.map((x) => "<li>" + rich(x.t) + (x.go ? '<div class="lk-links">' + pageLink(x.go) + "</div>" : "") + "</li>").join("") + "</ul>";
  };
  return (
    head + '<p class="sn-lead">' + rich(G.lead) + "</p>" + (G.entry ? '<p class="sn-lead gc-entry">' + rich(G.entry) + "</p>" : "") + '<ol class="cl-list gc-list">' +
    G.rows.map((r, i) => '<li class="cl-row gc-row"><dl><dt><i aria-hidden="true">' + (i + 1) + "</i>" + rich(r.name) + "</dt><dd>" + rich(r.t) + '<div class="lk-links">' + link(r.go) + "</div>" + also(r) + "</dd></dl></li>").join("") +
    "</ol>"
  );
}
// (D125) "Before you merge": the habits chapter 2 names where it uses them, one line each, lit at its step
function beforeHtml(n) {
  const L = D.ladder, rows = L && Array.isArray(L.before) ? L.before : [];
  if (!rows.length) return "";
  return (
    '<h3 class="codex-h">Before you merge</h3><p class="sn-lead">Habits that stop a problem before it happens.</p><ol class="ld-routine ld-before">' +
    rows.map((r) => (ladderMet(r.at, n) ? "<li>" + rich(r.t) + "</li>" : '<li class="unmet"><span class="tc-unmet">Not met yet</span></li>')).join("") +
    "</ol>"
  );
}
// (D125) under the caption: a chapter 3 step's layer on a small strip of the ladder (`layer`, a row
// id of Deck.ladder), a tap opening the codex at "Where is the problem?" with that row lit; and one
// line, "Prevent it" (`prevent`: chapter 3, after its mistake) or "Before you merge" (the habit of
// Deck.ladder.before whose `at` is this step: chapter 2, where it uses that habit)
function fillLadder(beat, id) {
  const lad = $("ladder"), g = $("guard"), L = D.ladder;
  const rows = L && Array.isArray(L.rows) ? L.rows : [];
  const at = beat && beat.layer ? rows.findIndex((r) => r.id === beat.layer) : -1;
  if (lad) {
    lad.hidden = at < 0;
    if (at >= 0) {
      const r = rows[at], ink = r.zone === "track" ? "var(--track-ink)" : "var(--z-" + esc(r.zone) + "-ink)";
      lad.style.setProperty("--ld", ink);
      lad.dataset.layer = r.id;
      lad.innerHTML = '<span class="ls-pips" aria-hidden="true">' + rows.map((x, i) => "<i" + (i === at ? ' class="on"' : i < at ? ' class="up"' : "") + "></i>").join("") + '</span><span class="ls-t">Where is the problem? <b>' + esc(r.name) + '</b> <span class="ls-more">· the five questions</span></span>';
      lad.setAttribute("aria-label", "Where is the problem? " + r.name + ". Opens the layers and the five questions in the codex");
    } else lad.innerHTML = "";
  }
  if (g) {
    const habit = beat && L && Array.isArray(L.before) ? L.before.filter((h) => h.at === id)[0] : null;
    // (D158) the review lens (beat.lens: your own ticket's ticket.2, before the pull request): the line is a quiet
    // button that opens the codex at the page it names, A good change. It makes no move and ticks or counts nothing
    const lens = beat && beat.lens && LOOK_SAY[beat.lens] && !beat.prevent && !habit ? beat.lens : "";
    const t = beat && (beat.prevent ? ["Prevent it", beat.prevent] : habit ? ["Before you merge", habit.t] : lens ? ["Before the pull request", "Check your change against the six qualities"] : null);
    g.hidden = !t;
    g.innerHTML = !t ? "" : lens
      ? '<button type="button" class="gd-lens" data-book="' + esc(lens) + '"><b>' + t[0] + "</b> <span>" + rich(t[1]) + '</span> <span class="gd-where">' + esc(LOOK_SAY[lens]) + ", in the codex</span></button>"
      : "<b>" + t[0] + "</b> " + rich(t[1]);
    if (lens && !g.dataset.lens) {
      g.dataset.lens = "1";
      g.addEventListener("click", (e) => {
        const bk = e.target.closest("button[data-book]");
        if (bk && UI.openTermAt) UI.openTermAt(bk.dataset.book, bk);
      });
    }
    document.body.classList.toggle("has-guard", !!t);
  }
  document.body.classList.toggle("has-ladder", at >= 0);
}
UI.openLayer = function (id, from) {
  UI.openTermAt("where is the problem?", from);
  const box = $("terms");
  if (!box) return;
  for (const el of box.querySelectorAll(".ld-row")) el.classList.toggle("now", el.dataset.layer === id);
};
function buildTerms() {
  const box = $("terms");
  if (!box) return;
  box.innerHTML =
    '<div class="terms-in"><header><h2>Codex</h2><p class="terms-count"></p><button type="button" class="terms-close">Close</button></header>' +
    '<p class="terms-lead"></p><button type="button" class="codex-jump"></button>' +
    // (D134) Look it up first of all, above the tool cards: it is where someone stuck starts, so the
    // codex's top (where the jump line's "up" goes) is it
    '<div class="terms-list" tabindex="0">' + (D.lookItUp ? '<section class="codex-look" data-word="look it up" aria-label="Look it up"></section>' : "") +
    (Array.isArray(D.toolCards) && D.toolCards.length ? '<section class="codex-tools" aria-label="The four tools"></section>' : "") +
    // (D131) the pages in the order the story plants them: How it connects (chapter 1) and the safety
    // net beside it, Before you merge (chapter 2), Where is the problem? (chapter 3). (D133) the checklist
    // after Before you merge (job.14)
    (D.repoMap ? '<section class="codex-map" data-word="how it connects" aria-label="How it connects"></section>' : "") +
    // (D156) planted at path.5 (D180); beside How it connects: the three repos, then what is in each
    (D.repoFiles ? '<section class="codex-files" data-word="what\'s in each repo" aria-label="What\'s in each repo"></section>' : "") +
    // (D175) planted at path.12, with How it connects: after the repos and their files, how Terraform makes a change
    (D.terraformModel ? '<section class="codex-tf" data-word="how terraform makes a change" aria-label="How Terraform makes a change"></section>' : "") +
    // (D160) planted at path.11, before How it connects (path.12): after the repos, how Spacelift runs a change through them
    (D.spaceliftRun ?'<section class="codex-run" data-word="how spacelift runs your change" aria-label="How Spacelift runs your change"></section>' : "") +
    (Array.isArray(D.safetyNet) && D.safetyNet.length ? '<section class="codex-net" data-word="the safety net" aria-label="The safety net"></section>' : "") +
    // (D146) planted at path.13, the first plan you read, after How it connects (path.12)
    (D.planSymbols ? '<section class="codex-signs" data-word="reading a plan\'s symbols" aria-label="Reading a plan\'s symbols"></section>' : "") +
    // (D158) planted at job.1: after the pages of chapter 1, before chapter 2's habits
    (D.goodChange ? '<section class="codex-good" data-word="a good change" aria-label="A good change"></section>' : "") +
    (D.ladder ? '<section class="codex-before" data-word="before you merge" aria-label="Before you merge"></section>' : "") +
    (D.checklist ? '<section class="codex-check" data-word="checklist for a change" aria-label="Checklist for a change"></section>' : "") +
    (D.ladder ? '<section class="codex-ladder" data-word="where is the problem?" aria-label="Where is the problem?"></section>' : "") +
    // (D148) planted at ticket.8, where your own ticket ends, after the week on call's page
    (D.teamCheck ? '<section class="codex-team" data-word="check how your team does it" aria-label="Check how your team does it"></section>' : "") +
    // (D136) your roles, beside Practice (D141: it was Training): both are about you, not about the platform
    (Array.isArray(D.roles) && D.roles.length ? '<section class="codex-roles" aria-label="Your roles"></section>' : "") +
    practiceRowHtml() + '<div class="codex-terms"></div></div></div>';
  box.querySelector(".terms-list").addEventListener("scroll", fillJump, { passive: true });
  box.addEventListener("click", (e) => {
    // (D84) the jump line: up to the tool cards and Training, or down to this step's New term(s)
    const jump = e.target.closest(".codex-jump");
    if (jump) {
      const list = box.querySelector(".terms-list");
      if (jump.dataset.to === "up") list.scrollTop = 0;
      else if (jump.dataset.to === "new") list.scrollTop = newTermsTop(box);
      else if (jump.dataset.to === "page") {
        // (D147) up to the page this step plants or lights, as the codex opens at one (toggleTerms)
        // (D176) or to the New page the line names (jumpNext), above or below
        const sel = jump.dataset.page || pageHere(), pg = sel && box.querySelector(sel);
        if (pg) {
          list.scrollTop = pageScrollTop(box, list, pg);
          jumpSeen.set.add(sel);
        }
      }
      fillJump();
      return;
    }
    // (D83) the way into Training: the codex gives way to it, and Close comes back here. (D141) The row is
    // Practice's now: it opens Practice, its one home
    const tr = e.target.closest(".train-open");
    if (tr) return void UI.openPracticeHome(tr);
    // (D134) a word's "Seen in step N" opens that step as a look-up, as Look it up's links do: the place
    // is kept, and Back to your place returns (it moved the saved place, with no way back)
    // (D160) a Spacelift word's "See how Spacelift runs it": the page, at that word's row
    const sr = e.target.closest(".term-see");
    if (sr) return void UI.openRunAt(sr.dataset.sr, sr);
    const seen = e.target.closest(".term-seen");
    if (seen) {
      closeOverlays();
      if (D.lookup) D.lookup.go(seen.dataset.scene, parseInt(seen.dataset.step, 10) || 0);
      return;
    }
    // (D133) Look it up: a step's link opens it as a look-up (your place is kept, and Back to your place
    // returns); a page's link opens the codex at that page, "The words, below" at the words
    const lk = e.target.closest(".lk-go");
    if (lk) {
      // (D141) a Practice item: it opens as from Practice's own panel (its Close comes back to the codex)
      if (lk.dataset.practice) return void UI.practiceGo(lk.dataset.practice, lk);
      // (D158) a file's row in What's in each repo (Look it up's "The README's table of keys")
      if (lk.dataset.file) return void UI.openFileAt(lk.dataset.file, lk);
      if (lk.classList.contains("lk-step")) {
        closeOverlays();
        if (D.lookup) D.lookup.go(lk.dataset.scene, parseInt(lk.dataset.step, 10) || 0);
        return;
      }
      if (lk.dataset.word === "words") {
        const list = box.querySelector(".terms-list"), w = box.querySelector(".codex-terms");
        if (list && w) list.scrollTop = Math.max(0, w.offsetTop - list.offsetTop - 12);
        fillJump();
        return;
      }
      return void UI.openTermAt(lk.dataset.word, lk);
    }
    if (e.target.classList.contains("terms-close") || e.target === box) closeOverlays();
  });
}
// (D139) what comes after the last chapter: your own ticket, then Mission complete (it was Mission complete alone)
function endingName(ch) {
  const st = D.story.filter((s) => s.practice && DECK.startOf[s.id] >= ch.from && DECK.startOf[s.id] <= ch.to);
  return st.length ? (st[0].stationName || "A ticket of your own") + ", then Mission complete" : "Mission complete";
}
// the chapters the codex groups its terms by (as "Review a chapter" names them): [{ name, from, to }]
function codexGroups() {
  const gl = DECK.gl, N = gl ? gl.goals.length : 0;
  if (!gl || gl.chapters.length < 2) return [{ name: "", from: 0, to: Infinity }];
  return gl.chapters.map((ch) => ({
    name: ch.n === "optional" ? (ch.title || "Go deeper") + " (optional)" : ch.n === 0 ? "Your mission" : ch.n > N ? endingName(ch) : "Chapter " + ch.n + (ch.title ? ": " + ch.title : ""),
    from: ch.from,
    to: ch.to,
  }));
}
// is a term met: taught at the step on screen or before it, or on a step learned (any visit) or seen (this visit)
// (D133) in a visit opened by a link from outside, every one: it was opened to look something up
function termMet(t, n) {
  const at = (DECK.startOf[t.scene] || 0) + t.step + 1, key = t.scene + "." + t.step, S = D.state;
  if (S.lookup && S.lookup.all) return true;
  return at <= n || !!(S.learned && S.learned[key]) || !!(S.seen && S.seen[key]);
}
function fillTerms() {
  const box = $("terms"), sc = D.current();
  if (!box || !sc) return;
  const n = UI.stepNumber(sc, D.state.beat), all = DECK.terms.length;
  const story = sc.act === "detail" ? D.byId[D.stations[sc.station].story] : sc;
  const nowB = sc.act === "detail" ? (story ? story.beats.length - 1 : -1) : D.state.beat;
  const met = DECK.terms.filter((t) => termMet(t, n)).length;
  const tools = box.querySelector(".codex-tools");
  if (tools) tools.innerHTML = toolCardsHtml(n);
  const map = box.querySelector(".codex-map");
  if (map) map.innerHTML = mapHtml(n);
  const files = box.querySelector(".codex-files"); // (D156)
  if (files) files.innerHTML = filesHtml(n);
  const tf = box.querySelector(".codex-tf"); // (D175)
  if (tf) tf.innerHTML = tfHtml(n);
  const run = box.querySelector(".codex-run"); // (D160)
  if (run) run.innerHTML = runHtml(n);
  const net = box.querySelector(".codex-net");
  if (net) net.innerHTML = safetyNetHtml(n);
  const signs = box.querySelector(".codex-signs"); // (D146)
  if (signs) signs.innerHTML = signsHtml(n);
  const good = box.querySelector(".codex-good"); // (D158)
  if (good) good.innerHTML = goodHtml(n);
  const lad = box.querySelector(".codex-ladder");
  if (lad) lad.innerHTML = ladderHtml(n);
  const bef = box.querySelector(".codex-before");
  if (bef) bef.innerHTML = beforeHtml(n);
  // (D133)
  const look = box.querySelector(".codex-look");
  if (look) look.innerHTML = lookHtml(n);
  const chk = box.querySelector(".codex-check");
  if (chk) chk.innerHTML = checklistHtml(n);
  const team = box.querySelector(".codex-team"); // (D148)
  if (team) team.innerHTML = teamHtml(n);
  const roles = box.querySelector(".codex-roles"); // (D136)
  if (roles) roles.innerHTML = rolesHtml(n);
  box.querySelector(".terms-count").textContent = met + " of " + all + " terms met";
  box.querySelector(".terms-lead").textContent = met
    ? "A term lights up here at the step that explains it." + (met < all ? " Unlit ones come later: nothing to learn yet." : "")
    : "No terms yet. Each one lights up here at the step that explains it.";
  const row = (t) => {
    const on = termMet(t, n), isNew = on && story && t.scene === story.id && t.step === nowB;
    const where = UI.stepLabel(D.byId[t.scene], t.step);
    if (!on) return '<div class="term unmet" data-word="' + esc(t.word) + '"><dt>' + rich(t.word) + '</dt><dd>Not met yet</dd></div>';
    const seenBtn = '<button type="button" class="term-seen" data-scene="' + esc(t.scene) + '" data-step="' + t.step + '" aria-label="Seen in ' + esc(where) + ': watch it again">Seen in ' + esc(where) + "</button>";
    // (D160) a Spacelift word's way to the page that shows the whole of it, at its row, once that row is met
    const see = t.see && runRowMet(t.see, n) ? '<button type="button" class="term-see" data-sr="' + esc(t.see) + '">See how Spacelift runs it</button>' : "";
    return (
      '<div class="term met' + (isNew ? " new" : "") + '" data-word="' + esc(t.word) + '"><dt>' + rich(t.word) + (isNew ? ' <span class="term-new">New</span>' : "") + "</dt><dd>" + rich(t.means) + termCode(t) +
      (see ? '<span class="term-links">' + seenBtn + see + "</span>" : seenBtn) + "</dd></div>"
    );
  };
  const groups = codexGroups()
    .map((g) => ({ g, list: DECK.terms.filter((t) => { const i = (DECK.startOf[t.scene] || 0) + t.step; return i >= g.from && i <= g.to; }) }))
    .filter((x) => x.list.length);
  box.querySelector(".codex-terms").innerHTML = groups
    .map((x) => '<section class="codex-group">' + (x.g.name ? '<h3 class="codex-h">' + esc(x.g.name) + "</h3>" : "") + "<dl>" + x.list.map(row).join("") + "</dl></section>")
    .join("");
}
// auditTerms(): for tools/audit.mjs. Opens the codex as the control does, measures it and closes it
// again: { count (terms in the deck), shown (terms met and listed with their meaning now), rows (every
// term row, met or not), panel, close (the first Close control), texts: [{ what, size, upper, l, t, r,
// b }], taps: [{ what, l, t, r, b }] (each "Seen in" link's tap area), scrolls }. Rows below the
// list's fold are measured as laid out (they scroll into view).
UI.auditTerms = function () {
  const box = $("terms");
  if (!box || !DECK.terms.length) return { count: 0 };
  const was = !box.hidden;
  if (!was) UI.toggleTerms();
  const r = (el) => {
    if (!el || el.hidden) return null;
    const b = el.getBoundingClientRect();
    return { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom) };
  };
  const texts = [], taps = [];
  for (const el of box.querySelectorAll("h2, h3, h4, .terms-count, .terms-lead, dt, dd, .terms-close, .term-seen, .term-new, .tc-unmet, .codex-jump:not(.off)")) {
    if (el.hidden || !el.textContent.trim()) continue;
    const cs = getComputedStyle(el);
    // a dd's own words (not the link inside it)
    const what = (el.firstChild && el.firstChild.nodeType === 3 ? el.firstChild.textContent : el.textContent).trim().slice(0, 40);
    texts.push(Object.assign({ what, size: Math.round(parseFloat(cs.fontSize) * 10) / 10, upper: cs.textTransform === "uppercase" }, r(el)));
  }
  for (const el of box.querySelectorAll(".term-seen")) {
    const b = el.getBoundingClientRect(), after = getComputedStyle(el, "::after");
    const h = Math.max(b.height, parseFloat(after.height) || 0);
    taps.push({ what: el.textContent.trim(), l: Math.round(b.left), t: Math.round(b.top + b.height / 2 - h / 2), r: Math.round(b.right), b: Math.round(b.top + b.height / 2 + h / 2) });
  }
  // (D84) the jump line, when it has something to say
  const jump = box.querySelector(".codex-jump:not(.off)");
  if (jump) taps.push(Object.assign({ what: jump.textContent.trim().slice(0, 40) }, r(jump)));
  const list = box.querySelector(".terms-list");
  const out = {
    count: DECK.terms.length,
    shown: box.querySelectorAll(".term.met").length,
    rows: box.querySelectorAll(".term").length,
    tools: box.querySelectorAll(".tool-card").length,
    panel: r(box.querySelector(".terms-in")),
    close: r(box.querySelector(".terms-close")),
    texts,
    taps,
    scrolls: list.scrollHeight > list.clientHeight + 1,
  };
  if (!was) closeOverlays();
  return out;
};
// (D84) the codex's jump line, pinned between the lead and the list, so nothing in the codex is out
// of sight without a sign of it: scrolled down past the tool cards, it says they are above; at the
// top with this step's New term(s) below the fold, it says so. Otherwise it keeps its room, empty,
// so the list never moves when it changes
// (D176) every page that is New on a step gets its turn on the jump line. It named only the step's first New page
// and its New words, so a second or third New page was never led to (path.12 plants How it connects and How Terraform
// makes a change; job.3 lights a row of What's in each repo and the Terraform page's provider row). The pages that
// have been in view since the codex opened on this step are kept here; while one has not been, the line names it,
// with an arrow for where it is, before the words (the next one below first, then one above). Once each has been in view the line is as it was (D84, D147)
let jumpSeen = { k: "", set: new Set() };
const jumpMark = (pg) => (pg.classList.contains("codex-files") ? pg.querySelector(".rf-row.new, .rf-note.new") : pg.classList.contains("codex-run") || pg.classList.contains("codex-tf") ? pg.querySelector(".sr-row.new, .sr-note.new") : null) || pg;
function jumpNext(box, list) {
  const sc = D.current && D.current(), k = sc ? sc.id + "." + D.state.beat : "";
  if (jumpSeen.k !== k) jumpSeen = { k, set: new Set() };
  const lr = list.getBoundingClientRect();
  const rest = [];
  const here = pagesHere();
  for (const sel of here) {
    const pg = box.querySelector(sel);
    if (!pg) continue;
    const top = jumpMark(pg).getBoundingClientRect().top;
    if (top >= lr.top - 4 && top < lr.bottom - 24) jumpSeen.set.add(sel);
    else if (!jumpSeen.set.has(sel)) rest.push({ sel, pg, top, up: top < lr.top });
  }
  // Look it up leads the codex, so the line's "up" lands on it (D134): where it is the step's own page (path.6) and
  // has not been in view, that "up" comes first; it is never named as a page
  if (here[0] === ".codex-look" && rest.some((x) => x.sel === ".codex-look")) return null;
  const look = rest.findIndex((x) => x.sel === ".codex-look");
  if (look >= 0) rest.splice(look, 1);
  // the nearest one below first, so the pages come in the order they stand in on the way down to the words; then
  // one above, the step's own page first (pagesHere's order, D160)
  return rest.filter((x) => !x.up).sort((a, b) => a.top - b.top)[0] || rest[0] || null;
}
function fillJump() {
  const box = $("terms");
  if (!box || box.hidden) return;
  const btn = box.querySelector(".codex-jump"), list = box.querySelector(".terms-list");
  if (!btn || !list) return;
  const lr = list.getBoundingClientRect(), terms = box.querySelector(".codex-terms");
  const above = terms && list.scrollTop > 4 && terms.getBoundingClientRect().top - lr.top < 2;
  const fresh = box.querySelectorAll(".term.new"), first = fresh[0];
  const below = !above && first && first.getBoundingClientRect().top > lr.bottom - 24;
  // (D147) a page this step plants or lights more of (pageHere), out of sight above the words: the line
  // says it is New and a tap brings it into view, as "New at this step" does for words below (the plan's
  // step's jump line, path.13 since D180, named Look it up, the tools, the safety net and Practice, never the page it planted). Look
  // it up leads the codex, so the line's "up" already lands on it (D134)
  const next = jumpNext(box, list); // (D176) a New page not yet in view comes first
  const pgSel = next ? next.sel : pageHere(), pg = next ? next.pg : above && pgSel && pgSel !== ".codex-look" ? box.querySelector(pgSel) : null;
  const pgUp = !!next || (!!pg && pg.getBoundingClientRect().bottom < lr.top + 24);
  const to = pgUp ? "page" : above ? "up" : below ? "new" : "";
  btn.dataset.to = to;
  btn.dataset.page = pgUp ? pgSel : "";
  // (D134) once Look it up is met it leads the line, as it leads the codex (where someone stuck starts)
  // (D137) and your roles, once its tiles show: it sits above the words, beside Training
  const net = !!box.querySelector(".codex-net");
  // (D141) Practice, where Training was
  const up = [].concat(box.querySelector(".codex-look .lk-list") ? ["Look it up"] : [], [net ? "the tools" : "the tool cards"], net ? ["the safety net"] : [], box.querySelector(".codex-roles .ro-list") ? ["your roles"] : [], box.querySelector(".codex-train") ? ["Practice"] : []);
  const upSay = up.length > 1 ? up.slice(0, -1).join(", ") + " and " + up[up.length - 1] : up[0];
  btn.innerHTML = pgUp
    ? '<span aria-hidden="true">' + (next && !next.up ? "\u2193" : "\u2191") + '</span> New at this step: ' + esc(LOOK_SAY[pg.dataset.word] || pg.getAttribute("aria-label") || "")
    : above
    ? '<span aria-hidden="true">\u2191</span> ' + upSay.charAt(0).toUpperCase() + upSay.slice(1)
    : below
      ? '<span aria-hidden="true">\u2193</span> New at this step: ' + [...fresh].map((el) => el.querySelector("dt").childNodes[0].textContent.trim()).map(esc).join(", ")
      : "";
  btn.classList.toggle("off", !to);
  btn.tabIndex = to ? 0 : -1;
  btn.setAttribute("aria-hidden", to ? "false" : "true");
}
UI.fillJump = fillJump;
// how far the list scrolls to show this step's New term(s): just far enough, with the chapter's
// heading when that fits, never cutting a row at the top edge (D81)
function newTermsTop(box) {
  const list = box.querySelector(".terms-list"), fresh = box.querySelectorAll(".term.new"), last = fresh[fresh.length - 1];
  let top = 0;
  if (last) {
    const lr = list.getBoundingClientRect(), br = last.getBoundingClientRect();
    const bottom = br.bottom - lr.top + list.scrollTop;
    if (bottom > list.clientHeight) {
      const y = (el) => el.getBoundingClientRect().top - lr.top + list.scrollTop;
      const need = bottom - list.clientHeight + 8, firstTop = y(fresh[0]);
      const g = fresh[0].closest(".codex-group"), h = g && g.querySelector(".codex-h");
      const hTop = h ? y(h) : firstTop;
      if (hTop >= need - 8 && bottom - hTop <= list.clientHeight) top = hTop;
      else {
        top = firstTop;
        for (const el of box.querySelectorAll(".codex-h, .term")) {
          const t = y(el);
          if (t >= need) { top = Math.min(t, firstTop); break; }
        }
      }
    }
  }
  return Math.max(0, top);
}
// (D93) the codex opened at one word (a question's "In the codex" link): scrolled to it, briefly lit
// (D108) `from`: the link that asked; closing the codex gives the keyboard back to it, not to the book
UI.openTermAt = function (word, from) {
  const box = $("terms");
  if (!box || !DECK.terms.length) return;
  const back = UI.trainingAside ? UI.trainingAside(from) : null; // (D130) before the codex hides Training
  if (box.hidden) UI.toggleTerms();
  else fillTerms(); // (D133) a link followed with the codex open may light it all
  // (D133) a page's link inside the codex keeps the book as the way back
  termsFrom = from ? (box.contains(from) ? termsFrom : from) : null;
  termsBack = back;
  const want = String(word || "").toLowerCase();
  // (D107) "the safety net" is the codex's list of checks, not a term: the same link opens it
  // (D133) and the other pages: Look it up, the checklist
  const rowEl = [...box.querySelectorAll(".term[data-word], .codex-look[data-word], .codex-map[data-word], .codex-files[data-word], .codex-tf[data-word], .codex-run[data-word], .codex-net[data-word], .codex-ladder[data-word], .codex-before[data-word], .codex-check[data-word], .codex-signs[data-word], .codex-good[data-word], .codex-team[data-word]")].find((r) => r.dataset.word.toLowerCase() === want);
  if (!rowEl) return;
  const list = box.querySelector(".terms-list");
  if (list) list.scrollTop = Math.max(0, rowEl.offsetTop - list.offsetTop - 12);
  rowEl.classList.remove("lit");
  void rowEl.offsetWidth;
  rowEl.classList.add("lit");
  fillJump();
};

UI.toggleTerms = function () {
  const box = $("terms");
  if (!box || !DECK.terms.length) return;
  $("overview").hidden = true;
  $("help").hidden = true;
  hideTraining();
  hidePracticeHome();
  box.hidden = !box.hidden;
  if ($("b-terms")) $("b-terms").setAttribute("aria-expanded", box.hidden ? "false" : "true");
  const back = termsBack;
  termsBack = null;
  if (!box.hidden) {
    jumpSeen = { k: "", set: new Set() }; // (D176) each opening starts the jump line's turns again
    fillTerms();
    // the codex scrolls inside the card (the header, Close and the jump line stay). It opens at its
    // top, on the tool cards, unless this step teaches a term: then it scrolls just far enough to show
    // the New one(s), and the jump line says the tool cards and Training are above (D84)
    const list = box.querySelector(".terms-list");
    // (D131) on the step that plants "How it connects", the codex opens at it (its New term, if any,
    // is then below: the jump line says so). (D133) The same for Look it up and the checklist. (D134)
    // Look it up gives way to the step's own New words (path.6's key, D180): it keeps its New mark, and
    // the jump line names it, above
    const here = pageHere();
    // (D146) and Reading a plan's symbols, planted on path.13 with New words of its own
    // (D156) and What's in each repo, which lights rows on steps that teach words of their own (job.2)
    // (D160) and How Spacelift runs your change, which lights rows on steps that teach words of their own
    // (D175) and How Terraform makes a change, the same way
    const map = here && !((here === ".codex-look" || here === ".codex-signs" || here === ".codex-files" || here === ".codex-run" || here === ".codex-tf") && box.querySelector(".term.new")) ? box.querySelector(here) : null;
    list.scrollTop = map ? pageScrollTop(box, list, map) : newTermsTop(box);
    fillJump();
    box.querySelector("button").focus({ preventScroll: true });
  } else {
    termsFrom = null;
    if (back && UI.trainingBack) return void UI.trainingBack(back); // (D130)
    if ($("b-terms")) $("b-terms").focus({ preventScroll: true });
  }
};

// ---- "Your first option, for real: steps to tick off" (ROUND8.md D83, where it was "Training: your
// first feature"; D141 renamed it, and made it an item of Practice) ----
// Chapter 2 done for real, in the learner's own dev (sandbox) environment: Deck.training's rows
// (05-place.js) in the story's order, each a box to tick, one plain line, and a quiet link that plays
// the step that taught it. The ticks are kept in this browser ("deck.train", every access in
// try/catch; without storage they last while the page is open). (D156) No count: the line under the title
// is empty until a tick, then says the ticks are kept (it said "N of M done", a count, against the deck's
// rule of no counts or scores); it keeps its room, so the list never moves. Reset clears the ticks only
// after a second tap ("Clear ticks"). (D141) Opened from Practice
// (its panel, the final card's "Keep practising", Look it up); closed by Close, Esc or a tap outside,
// back to what opened it. Start again and Start from the beginning leave the ticks alone: they are the
// learner's real work. Internal names (Training, deck.train, the row ids) are kept
const STEPS_NAME = "Your first option, for real: steps to tick off";
const TRAIN_KEY = "deck.train";
const TRAIN = { done: null, from: null, asking: false };
// an extra exercise under the Training list (Deck.trainingTrace): no box to tick and never kept, asked again each time
function trainingTraceHtml() {
  const T = D.trainingTrace;
  if (!T || !UI.checkBlock) return "";
  const on = TRAIN.testing === T.id;
  return (
    '<li class="train-step"><div class="train-text"><span class="train-do">' + rich(T.do) + '</span><span class="train-how">' + rich(T.how) + "</span></div>" +
    '<button type="button" class="train-test" data-train-test="' + esc(T.id) + '" aria-expanded="' + on + '">Try it</button><div class="train-ck" data-train-ck="' + esc(T.id) + '">' + (on ? UI.checkBlock("train." + T.id) : "") + "</div></li>"
  );
}
const trainRows = () => (Array.isArray(D.training) ? D.training : []);
function trainLoad() {
  if (TRAIN.done) return TRAIN.done;
  let list = [];
  try {
    const v = JSON.parse(localStorage.getItem(TRAIN_KEY) || "[]");
    if (Array.isArray(v)) list = v.filter((x) => typeof x === "string");
  } catch (e) {}
  TRAIN.done = new Set(list);
  return TRAIN.done;
}
function trainSave() {
  const ids = trainRows().map((r) => r.id).filter((id) => TRAIN.done.has(id));
  try {
    if (ids.length) localStorage.setItem(TRAIN_KEY, JSON.stringify(ids));
    else localStorage.removeItem(TRAIN_KEY);
  } catch (e) {}
}
const trainingCount = () => {
  const d = trainLoad();
  return trainRows().filter((r) => d.has(r.id)).length;
};
// (D156) words that count nothing: nothing until a tick; then, where this browser keeps them, that it does
// (where it can't, the lead has said so before the first tick)
const trainingDoneLine = () => (trainingCount() && D.store && D.store.works && D.store.works() ? "Your ticks are kept in this browser" : "");
const trainingOpen = () => !!$("training") && !$("training").hidden;
// `aside` (D142): the panel only steps aside (a Look again, the codex) and comes back; any other close of
// Trace the change ends a new try that has no move yet, which is then done as it was (33-check.js)
function hideTraining(aside) {
  const box = $("training");
  const was = !!box && !box.hidden && TRAIN.trace;
  if (box) box.hidden = true;
  TRAIN.asking = false;
  if (was && !aside && UI.traceSettle) UI.traceSettle();
}
// the codex's way in: one row under your roles. (D141) It was Training's; now it opens Practice, Training's
// home with the rest of what you can try yourself, so there is one home
function practiceRowHtml() {
  if (!homeItems().length) return "";
  const lead = splitNote(String(D.practice.lead || ""))[0];
  return (
    '<section class="codex-train" aria-label="Practice"><h3 class="codex-h">Practice</h3>' +
    '<button type="button" class="train-open"><b>Practice</b><span class="train-sub">' + rich(lead) + "</span></button></section>"
  );
}
function buildTraining() {
  const box = $("training");
  if (!box || !trainRows().length) return;
  box.innerHTML =
    '<div class="train-in"><header><h2>' + STEPS_NAME + '</h2><button type="button" class="train-close">Close</button></header>' +
    '<p class="train-count" aria-live="polite"></p><p class="train-lead"></p>' +
    '<div class="train-list" tabindex="0"><ol class="train-steps"></ol>' + (D.trainingAfter ? '<p class="train-after">' + rich(D.trainingAfter) + "</p>" : "") + '<div class="train-foot"></div></div>' +
    // (D129) Trace the change, opened from the final card: this panel holds the exercise alone
    '<div class="train-trace" hidden></div></div>';
  box.addEventListener("change", (e) => {
    const cb = e.target.closest('input[type="checkbox"]');
    if (!cb) return;
    const d = trainLoad();
    if (cb.checked) d.add(cb.value);
    else d.delete(cb.value);
    trainSave();
    cb.closest(".train-step").classList.toggle("done", cb.checked);
    TRAIN.asking = false;
    fillTrainingCount();
  });
  box.addEventListener("click", (e) => {
    const tt = e.target.closest(".train-test");
    if (tt) {
      const id = tt.dataset.trainTest;
      TRAIN.testing = TRAIN.testing === id ? null : id;
      if (TRAIN.testing && UI.checkReset) UI.checkReset("train." + id);
      UI.refreshTraining();
      const f = box.querySelector('[data-train-ck="' + id + '"] .ck-opts button');
      if (f) f.focus({ preventScroll: true });
      return;
    }
    // (D134) as the codex's "Seen in": a look-up, the place kept with the way back
    const seen = e.target.closest(".train-seen");
    if (seen) {
      TRAIN.from = null;
      hideTraining();
      if (D.lookup) D.lookup.go(seen.dataset.scene, parseInt(seen.dataset.step, 10) || 0);
      return;
    }
    const foot = (sel) => {
      fillTrainingFoot();
      const b = box.querySelector(sel);
      if (b) b.focus({ preventScroll: true });
    };
    if (e.target.closest(".train-reset")) return void ((TRAIN.asking = true), foot(".train-keep"));
    if (e.target.closest(".train-keep")) return void ((TRAIN.asking = false), foot(".train-reset"));
    if (e.target.closest(".train-clear")) {
      trainLoad().clear();
      trainSave();
      TRAIN.asking = false;
      fillTraining();
      const first = box.querySelector('input[type="checkbox"]');
      if (first) first.focus({ preventScroll: true });
      return;
    }
    if (e.target.closest(".train-close") || e.target === box) closeTraining();
  });
}
function fillTrainingCount() {
  const box = $("training");
  if (!box) return;
  box.querySelector(".train-count").textContent = trainingDoneLine();
  fillTrainingFoot();
}
function fillTrainingFoot() {
  const f = $("training").querySelector(".train-foot"), n = trainingCount();
  f.innerHTML = !n
    ? ""
    : TRAIN.asking
      ? '<p class="train-ask-clear">Clear all your ticks?</p><button type="button" class="train-clear">Clear ticks</button><button type="button" class="train-keep">Keep them</button>' // (D156) no count
      : '<button type="button" class="train-reset">Reset</button>';
}
// (D94) the Test yourself blocks again (a pick, the clue, Next), without moving the list
UI.refreshTraining = function () {
  const box = $("training");
  if (!box || box.hidden) return;
  if (TRAIN.trace) return fillTrace();
  for (const el of box.querySelectorAll("[data-train-ck]")) {
    const id = el.dataset.trainCk;
    el.innerHTML = TRAIN.testing === id && UI.checkBlock ? UI.checkBlock("train." + id) : "";
    const btn = box.querySelector('[data-train-test="' + id + '"]');
    if (btn) btn.setAttribute("aria-expanded", TRAIN.testing === id && el.innerHTML ? "true" : "false");
  }
};
function fillTraining() {
  const box = $("training");
  if (!box) return;
  const d = trainLoad(), keeps = !!(D.store && D.store.works && D.store.works());
  // (D141) why before how: what the list is for, then where and how. (D142) "as the story taught them": its
  // rows come from chapters 1, 2 and 3 (a teammate confirms; the week on call's plan and log), so it is no
  // chapter's alone, and it opens at Mission complete, once each row's "Taught in" step is behind the learner
  box.querySelector(".train-lead").textContent =
    "The real steps for adding an option, as the story taught them, so none is missed when you add your first one. Do them in your own __DECK_ENV_DEV__ (sandbox) environment and tick each one" +
    // (D156) that this browser keeps them is said under the title once there is a tick; that it can't, here, before
    (keeps ? "." : ". This browser can't keep them, so they last while the page is open.");
  // (D156) a file's name in a row opens its line, and its row of What's in each repo (linkFiles)
  const cur = D.current && D.current(), at = cur ? UI.stepNumber(cur, D.state.beat) : 0;
  box.querySelector(".train-steps").innerHTML = trainRows()
    .map((r, i) => {
      const [sid, sb] = String(r.at || "").split("."), sc = D.byId[sid], b = parseInt(sb, 10) || 0;
      const where = sc ? UI.stepLabel(sc, b) : "", on = d.has(r.id);
      return (
        '<li class="train-step' + (on ? " done" : "") + '"><label class="train-tick"><input type="checkbox" value="' + esc(r.id) + '"' + (on ? " checked" : "") + ">" +
        '<span class="train-box" aria-hidden="true">' + CHECK + '</span><span class="train-text"><span class="train-do"><span class="train-n">' + (i + 1) + ".</span> " + rich(r.do) + "</span>" +
        (r.ask ? '<span class="train-ask">Ask your team how</span>' : "") + '<span class="train-how">' + linkFiles(rich(r.how), at) + "</span></span></label>" +
        (sc ? '<button type="button" class="train-seen" data-scene="' + esc(sid) + '" data-step="' + b + '" aria-label="Taught in ' + esc(where) + ': watch it again">Taught in ' + esc(where) + "</button>" : "") +
        // (D94) one question to test yourself on this row, asked again (never kept), opened in place
        (r.test && D.checks && D.checks.byId("W." + r.test) ? '<button type="button" class="train-test" data-train-test="' + esc(r.id) + '" aria-expanded="' + (TRAIN.testing === r.id ? "true" : "false") + '">Test yourself</button><div class="train-ck" data-train-ck="' + esc(r.id) + '">' + (TRAIN.testing === r.id && UI.checkBlock ? UI.checkBlock("train." + r.id) : "") + "</div>" : "") +
        "</li>"
      );
    })
    .join("") + trainingTraceHtml();
  // (D130, D139) Trace the change and your own ticket stood here as "Any time" lines; (D141) they are
  // items of Practice now, beside this one, so this list holds the real steps alone
  fillTrainingCount();
}
// UI.openTraining(from): from the codex's row or the final card's link; Close gives the keyboard
// back there (to the codex, opened again, when it came from the codex)
UI.openTraining = function (from) {
  const box = $("training");
  if (!box || !trainRows().length) return;
  traceMode(false);
  $("overview").hidden = true;
  $("help").hidden = true;
  $("terms").hidden = true;
  hidePracticeHome();
  if ($("b-terms")) $("b-terms").setAttribute("aria-expanded", "false");
  TRAIN.from = from || document.activeElement;
  TRAIN.asking = false;
  fillTraining();
  box.hidden = false;
  box.querySelector(".train-list").scrollTop = 0;
  box.querySelector(".train-close").focus({ preventScroll: true });
};
// (D129) Trace the change in the Training panel: its own title, the exercise in place of the list
// (the final card's, kept in this browser: 33-check.js). Close, Esc or a tap outside close it, as
// Training's do; the keyboard goes back to the card's Trace the change line
function traceMode(on) {
  const box = $("training");
  TRAIN.trace = !!on;
  TRAIN.cases = null;
  if (!box || !box.firstChild) return;
  box.querySelector("h2").textContent = on ? "Trace the change" : STEPS_NAME;
  for (const sel of [".train-count", ".train-lead", ".train-list"]) box.querySelector(sel).hidden = !!on;
  box.querySelector(".train-trace").hidden = !on;
  box.setAttribute("aria-label", on ? "Trace the change" : STEPS_NAME);
}
// (D141) the exercise's last view names its way back: to Practice, to Mission complete, or to your ticket's card
UI.traceBackSay = function () {
  const f = TRAIN.from;
  if (f && f.closest && f.closest("#practice")) return "Back to practice";
  if (f && f.closest && f.closest("#terms")) return "Back to the codex";
  const k = cardKind();
  return k === "final" ? "Back to Mission complete" : k === "mission" ? "Back to your mission" : k === "ticket" ? "Back to your ticket" : "Close";
};
function fillTrace() {
  const el = $("training").querySelector(".train-trace");
  if (el && TRAIN.cases) el.innerHTML = UI.checkBlock("cases." + TRAIN.cases.id);
  else if (el && UI.traceHtml) el.innerHTML = UI.traceHtml(UI.traceHost ? UI.traceHost() : "ticket.0", "panel"); // (D139) your own ticket's card holds it
}
// `from` (D141): the control that opened it when that was not your ticket's own line (Practice's row, the
// final card's, Look it up's): Close gives the keyboard back there
UI.openTrace = function (from, cases) {
  const box = $("training");
  if (!box || !UI.traceHtml) return;
  $("overview").hidden = true;
  $("help").hidden = true;
  $("terms").hidden = true;
  hidePracticeHome();
  TRAIN.from = from || null;
  traceMode(true);
  if (cases) {
    TRAIN.cases = cases;
    box.querySelector("h2").textContent = cases.name;
    box.setAttribute("aria-label", cases.name);
  }
  fillTrace();
  box.hidden = false;
  box.querySelector(".train-trace").scrollTop = 0;
  const first = box.querySelector(".train-trace .ck-q") || box.querySelector(".train-close");
  first.focus({ preventScroll: true });
};
// (D130) a replay ("Look again") or the codex asked from inside the Training panel: the panel steps
// aside, so the step or the codex is seen and not played behind it, and says how it comes back: the
// Trace the change exercise, or Training's list with its Test yourself open, the keyboard on the link
// that asked (UI.trainingBack: Back to the check, the codex closed)
UI.trainingAside = function (el) {
  if (!el || !el.closest || !el.closest("#training") || !trainingOpen()) return null;
  const d = el.dataset || {};
  // (D156) or a file's name in a row, whose codex row was asked for
  const memo = { cases: TRAIN.cases, trace: !!TRAIN.trace, from: TRAIN.from, testing: TRAIN.testing || null, again: d.step ? '[data-ck="replay"][data-step="' + CSS.escape(d.step) + '"]' : d.term ? '[data-ck="term"][data-term="' + CSS.escape(d.term) + '"]' : d.tf ? '.tf[data-tf="' + CSS.escape(d.tf) + '"]' : "" };
  hideTraining(true);
  if (memo.trace) traceMode(false);
  return memo;
};
UI.trainingBack = function (memo) {
  if (!memo) return;
  if (memo.trace) UI.openTrace(memo.from, memo.cases); // (D141) with what opened it: Practice's row comes back
  else {
    TRAIN.testing = memo.testing;
    UI.openTraining(memo.from);
  }
  const box = $("training"), el = memo.again ? [...box.querySelectorAll(memo.again)].find((x) => x.getClientRects().length) : null;
  if (!el) return;
  el.scrollIntoView({ block: "center" });
  el.focus({ preventScroll: true });
};
function closeTraining() {
  const from = TRAIN.from, wasTrace = TRAIN.trace, cases = TRAIN.cases;
  hideTraining();
  TRAIN.from = null;
  if (wasTrace) {
    traceMode(false);
    // (D141) opened from Practice (its panel, or Look it up's link): back to Practice, on its row
    if (homeBackTo(from, cases?.id || "trace-the-change")) return;
    // (D130) opened over the final check, and done: its line is gone, so the question has the keyboard
    // (D141) opened from a card's own row (the final card's Keep practising): back to that row
    const mine = from && document.contains(from) && from.getClientRects().length ? from : null;
    const to = mine || document.querySelector("#card:not([hidden]) .tr-line button") || document.querySelector("#card:not([hidden]) .ck .ck-q") || $("b-practice") || $("b-help");
    if (to) to.focus({ preventScroll: false });
    return;
  }
  // (D141) opened from Practice: back to Practice, on its row
  if (homeBackTo(from, "your-first-option")) return;
  if (from && from.closest && from.closest("#terms")) {
    UI.toggleTerms();
    const row = $("terms").querySelector(".train-open");
    if (row) row.focus({ preventScroll: false });
    return;
  }
  const to = from && document.contains(from) ? from : $("b-practice") || $("b-help");
  if (to) to.focus({ preventScroll: true });
}
UI.closeTraining = () => trainingOpen() && closeTraining();
// for Deck.test.reset (a fresh visit keeps nothing): the ticks forgotten here and in this browser
UI.trainingForget = function () {
  TRAIN.done = new Set();
  trainSave();
  if (trainingOpen()) fillTraining();
};
// auditTraining(): for tools/audit.mjs. Opens Training as the codex does, measures it and closes it:
// { rows, panel, close, texts: [{ what, size, upper, l, t, r, b }], taps: [{ what, l, t, r, b }] (each
// box's row and each "Taught in" link's tap area), sw, vw }
UI.auditTraining = function () {
  const box = $("training");
  if (!box || !trainRows().length) return { rows: 0 };
  const was = trainingOpen();
  if (!was) UI.openTraining(null);
  const r = (el) => {
    if (!el) return null;
    const b = el.getBoundingClientRect();
    return { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom) };
  };
  const texts = [], taps = [];
  for (const el of box.querySelectorAll("h2, .train-count, .train-lead, .train-do, .train-how, .train-ask, .train-close, .train-seen, .train-after")) {
    if (!el.textContent.trim()) continue;
    const cs = getComputedStyle(el);
    texts.push(Object.assign({ what: el.textContent.trim().slice(0, 40), size: Math.round(parseFloat(cs.fontSize) * 10) / 10, upper: cs.textTransform === "uppercase" }, r(el)));
  }
  for (const el of box.querySelectorAll(".train-tick")) taps.push(Object.assign({ what: el.textContent.trim().slice(0, 40) }, r(el)));
  for (const el of box.querySelectorAll(".train-seen")) {
    const b = el.getBoundingClientRect(), after = getComputedStyle(el, "::after");
    const h = Math.max(b.height, parseFloat(after.height) || 0);
    taps.push({ what: el.textContent.trim(), l: Math.round(b.left), t: Math.round(b.top + b.height / 2 - h / 2), r: Math.round(b.right), b: Math.round(b.top + b.height / 2 + h / 2) });
  }
  // (D84) Reset, then Clear ticks and Keep them, measured with one box ticked (put back after)
  const d = trainLoad(), had = new Set(d), first = trainRows()[0];
  if (first && !d.has(first.id)) {
    d.add(first.id);
    fillTraining();
    for (const sel of [".train-reset", ".train-clear", ".train-keep"]) {
      if (sel === ".train-clear") (TRAIN.asking = true), fillTrainingFoot();
      const el = box.querySelector(sel);
      if (el) taps.push(Object.assign({ what: el.textContent.trim() }, r(el)));
    }
    d.clear();
    for (const x of had) d.add(x);
    TRAIN.asking = false;
    fillTraining();
  }
  const list = box.querySelector(".train-list");
  const out = { rows: box.querySelectorAll(".train-step").length, want: trainRows().length, panel: r(box.querySelector(".train-in")), close: r(box.querySelector(".train-close")), texts, taps, scrolls: list.scrollHeight > list.clientHeight + 1, sw: document.documentElement.scrollWidth, vw: window.innerWidth };
  if (!was) {
    TRAIN.from = null;
    hideTraining();
  }
  return out;
};

// ---- (D141) Practice: the rehearsal's home, with its own button beside the book in the bar ----
// The deck is primer (the chapters), rehearsal (Practice) and reference (the book): the owner,
// 2026-12-04; and 2026-12-05, of the final card's quiet link into Training: "too discrete ... how does one
// return to that ... it looks inconvenient just being tucked there", then "rather practice had its own
// button". Deck.practice's items (05-place.js), in one order everywhere: this panel, the final card's
// "Keep practising", the codex's row (it opens this panel), Look it up. The button is there from the
// first step, quiet: an item not open yet says when it opens, in its own words (D142: the story's event
// that offers it), so the bar never changes shape. An item opens when the learner reaches its `at` by
// moving through the deck (never by a look-up), and stays open in this browser, Start again too; until
// the panel is opened, the button carries a small mark (and the item, in the panel, "New"), never a
// number. Each row says what it is for, then its state in words ("Not started", "Part done: go on",
// "Done: do it again", "Any time"; D143: "Seen: try it yourself" for your own ticket when Next played
// most of it, as its last step says "You saw a whole ticket."): no count, score or time. A visit opened
// by a link from outside ("#practice", "#practice/<item>", 90-boot.js; or a codex link) opens every item,
// as it lights every page of the codex. Kept as "deck.practice" ({ open: [ids], seen: [ids] }), every access in try/catch; an
// id the deck does not have is ignored. Close, Esc, P or a tap outside close it, and the keyboard goes
// back to what opened it (the button, the codex's row, the return card's Keep practising)
const HOME_KEY = "deck.practice";
const HOME = { open: null, seen: null, all: false, from: null };
const homeItems = () => (D.practice && Array.isArray(D.practice.items) ? D.practice.items.filter((x) => x && x.id) : []);
const HOME_SAY = { none: "Not started", part: "Part done: go on", done: "Done: do it again", seen: "Seen: try it yourself", any: "Any time" };
const practiceOpen = () => !!$("practice") && !$("practice").hidden;
function homeLoad() {
  if (HOME.open) return;
  HOME.open = new Set();
  HOME.seen = new Set();
  try {
    const v = JSON.parse(localStorage.getItem(HOME_KEY) || "null"), known = new Set(homeItems().map((x) => x.id));
    if (v && typeof v === "object" && !Array.isArray(v)) for (const k of ["open", "seen"]) if (Array.isArray(v[k])) for (const id of v[k]) if (typeof id === "string" && known.has(id)) HOME[k].add(id);
  } catch (e) {}
}
function homeSave() {
  if (D.state.still) return;
  try {
    localStorage.setItem(HOME_KEY, JSON.stringify({ open: [...HOME.open], seen: [...HOME.seen] }));
  } catch (e) {}
}
// the step on screen, as a place in the story (-1 for a page behind a stop)
function nowIndex() {
  const sc = D.current && D.order ? D.current() : null;
  return !sc || sc.act === "detail" ? -1 : (DECK.startOf[sc.id] || 0) + D.state.beat;
}
// The step an item opens at was reached. An optional part opens its items only from its own steps: Go deeper
// comes after the next level in the order, and choosing it is not doing the next level
function homeReached(it) {
  const n = nowIndex(), sc = D.byId[it.at.split(".")[0]], now = D.current && D.current();
  if (n < 0 || n < stepIndex(it.at)) return false;
  return !sc || !sc.optional || (!!now && !!now.optional && now.level === sc.level);
}
function homeIsOpen(it) {
  homeLoad();
  const S = D.state;
  if (HOME.all || (S.lookup && S.lookup.all) || HOME.open.has(it.id) || (S.learned && S.learned[it.at])) return true;
  return !S.lookup && homeReached(it);
}
const homeIsNew = (it) => (homeLoad(), !HOME.all && HOME.open.has(it.id) && !HOME.seen.has(it.id));
// its state, in words: Trace the change and your own ticket from what this browser keeps; the steps from their ticks
function homePhase(it) {
  if (it.opens === "steps") {
    const n = trainingCount(), N = trainRows().length;
    return !n ? "none" : n < N ? "part" : "done";
  }
  if (it.opens === "trace") return UI.tracePhase ? UI.tracePhase() : "none";
  if (it.opens === "ticket") {
    // (D143) done with most of it played by Next: "Seen", as the ticket's last step says "You saw"
    const t = D.practiceTicket ? D.practiceTicket() : null;
    return !t ? "none" : t.phase === "done" && t.seen ? "seen" : t.phase;
  }
  return "any";
}
// not open yet: when it opens. (D142) In the item's own words (`when`), the story's event that offers it;
// without them, by the story's own marks (a chapter's card is "after" the chapter before it)
function homeOpensWords(it) {
  if (it && typeof it.when === "string" && it.when) return it.when;
  const sid = String((it && it.at) || "").split(".")[0], gl = DECK.gl;
  const g = gl && gl.goals.find((x) => x.card && x.card.scene === sid);
  if (g && g.n > 1) return "Opens after chapter " + (g.n - 1);
  const sc = D.byId[sid];
  return "Opens at " + (sc ? sc.stationName || sc.title : "the end");
}
function homeRowHtml(it, fresh) {
  const head = '<span class="pr-name">' + rich(it.name) + (fresh ? NEW_MARK : "") + '</span><span class="pr-why">' + rich(it.why) + "</span>";
  if (!homeIsOpen(it)) return '<li><div class="pr-item shut">' + head + '<span class="pr-state">' + esc(homeOpensWords(it)) + "</span></div></li>";
  const ph = homePhase(it);
  return '<li><button type="button" class="pr-item" data-practice="' + esc(it.id) + '" data-ph="' + ph + '">' + head + '<span class="pr-state">' + esc(HOME_SAY[ph] || "") + "</span></button></li>";
}
// (D141) Daily Drill, only where its app is beside the deck (probeDrill): a link, in the same tab
const drillRowHtml = () =>
  DRILL_LINK && DRILL.here ? '<li><a class="pr-item pr-drill" href="' + esc(DRILL_LINK) + '"><span class="pr-name">Practise in Daily Drill</span><span class="pr-why">The app this deck sits in: more lessons and questions on the platform.</span></a></li>' : "";
const homeListHtml = (fresh) => '<ol class="pr-items">' + homeItems().map((it) => homeRowHtml(it, !!(fresh && fresh.has(it.id)))).join("") + drillRowHtml() + "</ol>";
// the final card's block: the same rows, under "Keep practising"
const keepPractisingHtml = () => (homeItems().length ? '<section class="cd-practice" aria-labelledby="cd-prh"><h3 class="cd-prh" id="cd-prh">Keep practising</h3>' + homeListHtml(null) + "</section>" : "");
// (D142) the final card's line to it: the block brought to the top of the card's scrolling part, the
// keyboard on its first row; the line gives way (its room kept) while the block's heading is in sight or
// above it. Each frame (UI.frame), as the card's fades are
function keepJump() {
  const card = $("card"), pane = card && card.querySelector(".cd-scroll"), block = pane && pane.querySelector(".cd-practice");
  if (!block) return;
  // (its heading clear of the top edge's fade, 30px)
  pane.scrollTop += block.getBoundingClientRect().top - pane.getBoundingClientRect().top - 30;
  const first = block.querySelector("button.pr-item, a.pr-item");
  if (first) first.focus({ preventScroll: true });
  keepJumpSync();
}
function keepJumpSync() {
  const card = $("card"), j = card && !card.hidden ? card.querySelector(".cd-jump") : null;
  if (!j) return;
  const pane = card.querySelector(".cd-scroll"), head = pane && pane.querySelector(".cd-prh");
  if (!pane || !head || !pane.clientHeight) return;
  const pr = pane.getBoundingClientRect(), hr = head.getBoundingClientRect();
  const off = hr.bottom <= pr.bottom - 4;
  if (j.classList.contains("off") === off) return;
  j.classList.toggle("off", off);
  const b = j.querySelector("button");
  if (b) {
    b.tabIndex = off ? -1 : 0;
    b.setAttribute("aria-hidden", off ? "true" : "false");
  }
}
UI.keepJumpSync = keepJumpSync; // (for tools/walk.mjs, which draws no frames between its taps)
function buildPracticeHome() {
  const box = $("practice");
  if (!box || !homeItems().length) return;
  box.innerHTML =
    '<div class="train-in pr-in"><header><h2>Practice</h2><button type="button" class="train-close pr-close">Close</button></header>' +
    '<p class="train-lead pr-lead">' + rich(D.practice.lead || "") + '</p><div class="train-list pr-list" tabindex="0"></div></div>';
  box.addEventListener("click", (e) => {
    const it = e.target.closest("button[data-practice]");
    if (it) return void UI.practiceGo(it.dataset.practice, it);
    if (e.target.closest(".pr-close") || e.target === box) closePracticeHome();
  });
}
function fillPracticeHome(fresh) {
  const list = $("practice") && $("practice").querySelector(".pr-list");
  if (list) list.innerHTML = homeListHtml(fresh);
}
function hidePracticeHome() {
  const box = $("practice");
  if (box) box.hidden = true;
  if ($("b-practice")) $("b-practice").setAttribute("aria-expanded", "false");
}
// the button's mark: something opened that the panel has not shown yet
function homeMark() {
  const b = $("b-practice");
  if (!b) return;
  const fresh = homeItems().some((it) => homeIsNew(it));
  if (b.classList.contains("has-new") === fresh && b.dataset.t) return;
  b.dataset.t = "1";
  b.classList.toggle("has-new", fresh);
  b.setAttribute("aria-label", fresh ? "Practice, something new to try" : "Practice");
  b.title = (fresh ? "Something new to try. " : "") + "Practice: try it yourself (P)";
}
UI.openPracticeHome = function (from) {
  const box = $("practice");
  if (!box || !homeItems().length) return;
  $("overview").hidden = true;
  $("help").hidden = true;
  $("terms").hidden = true;
  if ($("b-terms")) $("b-terms").setAttribute("aria-expanded", "false");
  hideTraining();
  if (OV.review || OV.from) (OV.from = null), reviewMode(false);
  // what opened since the panel was last seen: "New" this time, and seen from now on
  const fresh = new Set(homeItems().filter(homeIsNew).map((it) => it.id));
  for (const id of fresh) HOME.seen.add(id);
  if (fresh.size) homeSave();
  HOME.from = from || $("b-practice");
  fillPracticeHome(fresh);
  box.hidden = false;
  if ($("b-practice")) $("b-practice").setAttribute("aria-expanded", "true");
  homeMark();
  box.querySelector(".pr-list").scrollTop = 0;
  box.querySelector(".pr-close").focus({ preventScroll: true });
};
UI.togglePracticeHome = () => (practiceOpen() ? closePracticeHome() : UI.openPracticeHome($("b-practice")));
UI.closePracticeHome = () => practiceOpen() && closePracticeHome();
function closePracticeHome() {
  const from = HOME.from;
  HOME.from = null;
  hidePracticeHome();
  // opened from the codex's row: back to the codex, on that row (as Training did, D83)
  if (from && from.closest && from.closest("#terms")) {
    UI.toggleTerms();
    const row = $("terms").querySelector(".train-open");
    if (row) row.focus({ preventScroll: false });
    return;
  }
  const to = from && document.contains(from) && from.getClientRects().length ? from : $("b-practice");
  if (to) to.focus({ preventScroll: true });
}
// an item opened from Practice's panel (or Look it up's link to it) and closed: back there, on its row
function homeBackTo(from, id) {
  if (!from || !from.closest) return false;
  if (from.closest("#practice")) {
    UI.openPracticeHome(HOME.from);
    const row = $("practice").querySelector('[data-practice="' + id + '"]');
    if (row) row.focus({ preventScroll: false });
    return true;
  }
  if (from.closest("#terms") && from.dataset && from.dataset.practice) {
    if ($("terms").hidden) UI.toggleTerms();
    const lk = $("terms").querySelector('.lk-go[data-practice="' + id + '"]');
    if (lk) {
      lk.scrollIntoView({ block: "center" });
      lk.focus({ preventScroll: true });
    }
    return true;
  }
  return false;
}
// an item's way in: the steps (their panel), Trace the change (your own ticket's, kept), your own ticket (its
// first stage not done, as a look-up: your place is kept; done, it starts afresh), Review a chapter (the
// chapters' list, each stop a look-up). `from`: the control that asked, which gets the keyboard back
UI.practiceGo = function (id, from) {
  const it = homeItems().find((x) => x.id === id);
  if (!it || !homeIsOpen(it)) return false;
  homeLoad();
  if (HOME.open.has(it.id) && !HOME.seen.has(it.id)) {
    HOME.seen.add(it.id);
    homeSave();
  }
  homeMark();
  if (it.opens === "cases") {
    UI.checkReset("cases." + it.id);
    UI.openTrace(from, it);
    return true;
  }
  if (it.opens === "steps") return UI.openTraining(from), true;
  if (it.opens === "trace") return !!(UI.traceGo && UI.traceGo(from));
  if (it.opens === "review") return UI.openReview(from), true;
  if (it.opens === "ticket") {
    hidePracticeHome();
    HOME.from = null;
    hideTraining();
    for (const id2 of ["overview", "help", "terms"]) $(id2).hidden = true;
    return !!(D.practiceTicketGo && D.practiceTicketGo(HOME.all));
  }
  return false;
};
// (90-boot.js) a link from outside: Practice, or one of its items, with every item open for this visit
UI.practiceLink = function (item) {
  if (!homeItems().length) return false;
  HOME.all = true;
  homeMark();
  const it = item ? homeItems().find((x) => x.id === item) : null;
  if (it) return UI.practiceGo(it.id, null);
  UI.openPracticeHome($("b-practice"));
  return true;
};
// each step: an item whose step was reached by moving through the deck opens (kept), and the mark follows
UI.practiceOnShow = function () {
  if (!homeItems().length) return;
  homeLoad();
  const S = D.state;
  if (!S.still && !S.lookup) {
    let changed = false;
    for (const it of homeItems())
      if (!HOME.open.has(it.id) && (homeReached(it) || (S.learned && S.learned[it.at]))) {
        HOME.open.add(it.id);
        changed = true;
      }
    if (changed) homeSave();
  }
  homeMark();
  if (practiceOpen()) fillPracticeHome(null);
};
// for Deck.test.reset (a fresh visit keeps nothing)
UI.practiceHomeForget = function () {
  HOME.open = new Set();
  HOME.seen = new Set();
  HOME.all = false;
  try {
    localStorage.removeItem(HOME_KEY);
  } catch (e) {}
  homeMark();
};
// for tools/walk.mjs and tools/audit.mjs: the items as the panel says them
UI.practiceState = () => homeItems().map((it) => ({ id: it.id, name: it.name, open: homeIsOpen(it), fresh: homeIsNew(it), state: homeIsOpen(it) ? HOME_SAY[homePhase(it)] || "" : homeOpensWords(it) }));
// auditPractice(): for tools/audit.mjs. Opens Practice as its button does, measures it and closes it:
// { rows, want, panel, close, texts, taps, sw, vw }, as auditTraining
UI.auditPractice = function () {
  const box = $("practice");
  if (!box || !homeItems().length) return { rows: 0 };
  const was = practiceOpen();
  if (!was) UI.openPracticeHome(null);
  const r = (el) => {
    if (!el) return null;
    const b = el.getBoundingClientRect();
    return { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom) };
  };
  const texts = [], taps = [];
  for (const el of box.querySelectorAll("h2, .pr-lead, .pr-name, .pr-why, .pr-state, .pr-close")) {
    if (!el.textContent.trim()) continue;
    const cs = getComputedStyle(el);
    texts.push(Object.assign({ what: el.textContent.trim().slice(0, 40), size: Math.round(parseFloat(cs.fontSize) * 10) / 10, upper: cs.textTransform === "uppercase" }, r(el)));
  }
  for (const el of box.querySelectorAll(".pr-item")) taps.push(Object.assign({ what: el.querySelector(".pr-name").textContent.trim().slice(0, 40), shut: el.classList.contains("shut") }, r(el)));
  const out = { rows: box.querySelectorAll(".pr-item:not(.pr-drill)").length, want: homeItems().length, panel: r(box.querySelector(".pr-in")), close: r(box.querySelector(".pr-close")), texts, taps, sw: document.documentElement.scrollWidth, vw: window.innerWidth };
  if (!was) {
    HOME.from = null;
    hidePracticeHome();
  }
  return out;
};

// "Places": the four zones' marks, names and one-line meanings (ROUND8-ZONES.md 1.5).
function placesKey() {
  const ids = Object.keys(D.zones || {});
  if (!ids.length || !(D.parts && D.parts.zoneMark)) return "";
  return (
    '<section class="help-places"><h2>Places</h2><ul class="places">' +
    ids.map((id) => '<li style="color:var(--z-' + esc(id) + '-ink)">' + D.parts.zoneMark(id, 18) + "<b>" + esc(D.zones[id].name) + "</b><span>" + esc(D.zones[id].sub) + "</span></li>").join("") +
    '</ul><p class="places-note">Places are told apart by their ground. Their tint means nothing else.</p></section>'
  );
}
// What each mark of the strip means, each with its real glyph (only in a deck that has a strip: 32-strip.js).
function stripKey() {
  if (!D.strip || !D.strip.keyHtml || !D.platformModel || !D.scenes.some((sc) => Array.isArray(sc.model) && sc.model.length)) return "";
  return '<section class="help-strip"><h2>' + esc(D.strip.NAME) + "</h2>" + D.strip.keyHtml() + (D.map && D.map.has && D.map.has() ? D.map.keyHtml() : "") + "</section>";
}

// The colour key ("one colour, one meaning"): a small drawing of each look and what it means.
// The colours come from Deck.tokens through kit.C, so the key and the picture never disagree.
function colourKey() {
  const T = D.tokens, C = (D.kit && D.kit.C) || {};
  const col = (k) => T[C[k]] || T[k] || k;
  const sw = (inner) => '<svg viewBox="0 0 44 24" width="44" height="24" aria-hidden="true">' + inner + "</svg>";
  const dot = (c) => '<path d="M6 12h20" stroke="' + c + '" stroke-width="1.6" stroke-linecap="round" opacity=".45"/><circle cx="31" cy="12" r="5" fill="' + c + '"/>';
  const items = [
    [sw('<path d="M3 18h38" stroke="' + col("structure") + '" stroke-width="2.4"/><path d="M8 7h28" stroke="' + col("thread") + '" stroke-width="1.2"/>'), "Teal: structure; a thin teal line (a thread) means on record"],
    [sw('<rect x="6" y="4" width="32" height="16" rx="2" fill="none" stroke="' + col("planned") + '" stroke-width="2" stroke-dasharray="5 3.5"/>'), "Dashed: planned, not created yet"],
    [sw('<rect x="6" y="4" width="32" height="16" rx="2" fill="none" stroke="' + col("removal") + '" stroke-width="2" stroke-dasharray="3 3"/>'), "Grey dashed: planned to be destroyed"],
    [sw('<path d="M5 12h34" stroke="' + col("typed") + '" stroke-width="3.2" stroke-linecap="round"/>'), "Blue: what you typed"],
    [sw('<path d="M13 12.5l5.5 5.5L31 6" fill="none" stroke="' + col("pass") + '" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>'), "Green: passed, or done"],
    [sw('<circle cx="22" cy="12" r="7" fill="' + col("manual") + '"/>'), "Red: a mistake (the red creature marks it), a manual change, or a failure"],
    [sw('<rect x="7" y="6" width="30" height="12" rx="6" fill="' + T.hintBg + '" stroke="' + col("warn") + '" stroke-width="1.6"/><path d="M14 12h16" stroke="' + col("warn") + '" stroke-width="2.4" stroke-linecap="round"/>'), "Amber: look again"],
    [sw(dot(col("read"))), "White dot: a read (a plan looks at what is really there; it changes nothing)"],
    [sw(dot(col("write"))), "Purple dot: a write (an apply changes what is really there)"],
  ];
  // a story's own identity hues (a thing's own look, not a meaning: Deck.colourKeyExtra, set by a
  // place, [{ color, words }]): a page with that rim and folded corner
  for (const x of D.colourKeyExtra || [])
    items.push([sw('<path d="M12 3h15l5 5v13H12z" fill="none" stroke="' + x.color + '" stroke-width="2" stroke-linejoin="round"/><path d="M27 3v5h5" fill="' + x.color + '" stroke="' + x.color + '" stroke-width="1.2"/>'), x.words]);
  return '<ul class="key">' + items.map((it) => "<li>" + it[0] + "<span>" + esc(it[1]) + "</span></li>").join("") + "</ul>";
}

// rects(): where the page's own words are, in px, for the label layout and the audit.
// [{ id, kind, l, t, r, b, lines: [{ l, t, r, b }, ...], size (font px), text }]. `lines` are the
// boxes of the lines of text as set (a short last line is a short box), so a label may use the
// free room beside a short line. kind: "headline" | "caption" | "choice" | "note" | "controls" |
// "top" | "callout" | "panel" | "legend" | "strip" (the platform so far) | "striplabel" (its one
// label) | "board" (a page panel, kit.panel) | "screen" (a page panel on the stage: `stage: true`).
UI.rects = function () {
  const out = [];
  const vis = (el) => el && !el.hidden && el.offsetParent !== null && getComputedStyle(el).visibility !== "hidden";
  const box = (b) => ({ l: b.left, t: b.top, r: b.right, b: b.bottom });
  const lineBoxes = (el) => {
    const rg = document.createRange();
    rg.selectNodeContents(el);
    const rows = [];
    for (const q of rg.getClientRects()) {
      if (q.width < 1 || q.height < 1) continue;
      const mid = (q.top + q.bottom) / 2;
      const row = rows.find((x) => mid > x.t && mid < x.b);
      if (row) {
        row.l = Math.min(row.l, q.left);
        row.r = Math.max(row.r, q.right);
        row.t = Math.min(row.t, q.top);
        row.b = Math.max(row.b, q.bottom);
      } else rows.push(box(q));
    }
    return rows;
  };
  const add = (id, kind, el, asBlock) => {
    if (!vis(el)) return;
    const b = el.getBoundingClientRect();
    if (b.width < 1 || b.height < 1) return;
    const lines = asBlock ? [box(b)] : lineBoxes(el);
    if (!lines.length) return;
    out.push(Object.assign(box(b), { id, kind, lines, size: parseFloat(getComputedStyle(el).fontSize) || 0, text: (el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 140) }));
  };
  add("headline", "headline", $("headline"));
  add("caption", "caption", $("caption"));
  add("ladder", "caption", $("ladder"));
  add("guard", "caption", $("guard"));
  // a part's opening line is judged as the step's words, like the caption
  add("part", "caption", $("part"));
  // (D79) the objective line over the headline is judged as the step's words too
  add("objective", "caption", $("objective"));
  const ask = $("words");
  if (ask && ask.dataset.ask === "1" && document.body.classList.contains("mode-story")) {
    // the "Think first" chip is drawn by CSS (::before): the room above the headline
    const w0 = ask.getBoundingClientRect(), hl = $("headline").getBoundingClientRect(), ob = $("objective");
    // (D79) the chip stands under the objective line, when there is one
    const w = { left: w0.left, top: ob && !ob.hidden ? ob.getBoundingClientRect().bottom + 4 : w0.top };
    if (hl.top - w.top > 8) out.push({ id: "think", kind: "choice", l: w.left, t: w.top, r: w.left + 110, b: hl.top - 4, lines: [{ l: w.left, t: w.top, r: w.left + 110, b: hl.top - 4 }], size: 12, text: "Think first", chrome: true });
  }
  // a card (Version 7): the labels keep off it, and the audit knows it
  add("card", "card", document.querySelector("#card:not([hidden]) .cd-in"), true);
  const choice = $("choice");
  // a move's chip keeps its room from the step's start (empty until the hold): the labels keep off it all along
  if (vis(choice) && choice.dataset.kind === "doit") add("choice.doit", "choice", choice.querySelector(".doit"), true);
  if (vis(choice)) {
    let i = 0;
    for (const el of choice.querySelectorAll("button, .why, .lead, .face")) add("choice." + i++, "choice", el, el.tagName === "BUTTON" || el.classList.contains("why") || el.classList.contains("face"));
    // (D112) a question's whole card (kind "qcard"): its situation, its lines and its ask are words to
    // read too, so the page's labels keep off all of it. Only its buttons and its why were listed, and
    // on a phone a scene label was laid across the situation ("config repo · YAML" over job.10's)
    if (choice.dataset.kind === "predict") add("qcard", "qcard", choice, true);
  }
  if (!document.body.classList.contains("no-notes") && !document.body.classList.contains("picked")) add("note", "note", $("note"));
  if (!document.body.classList.contains("bare")) {
    let i = 0;
    for (const el of document.querySelectorAll("#controls button")) add("controls." + i++, "controls", el, true);
    for (const el of document.querySelectorAll("#rail li")) if (vis(el)) add("rail." + (el.dataset.st || i++), "top", el.firstChild || el, true);
  }
  add("eyebrow", "top", $("eyebrow"));
  add("callout", "callout", $("callout"));
  for (const el of document.querySelectorAll("#panels .panel")) if (vis(el)) add("panel." + el.dataset.key, "panel", el, true);
  for (const o of out) if (o.kind === "top") o.chrome = true;
  // page furniture drawn by other files: the strip and its label, and the page panels
  if (D.strip && D.strip.rects) for (const r of D.strip.rects()) out.push(r);
  if (D.map && D.map.rects) for (const r of D.map.rects()) out.push(r); // the minimap (kind "map", 34-map.js)
  if (D.kit && D.kit._panelRects) for (const r of D.kit._panelRects()) out.push(r);
  return out;
};

// emptyBox(): the largest empty area beside the open panels, in px ({ x, y, w, h }), or null.
// The detail camera puts the stop's own picture there, small and dimmed (90-boot.js).
UI.emptyBox = function () {
  const set = $("panels").firstChild;
  if (!set || $("panels").hidden) return null;
  const W = window.innerWidth, H = window.innerHeight;
  let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
  // offset* ignore the arriving animation's transform; #hud sits at the window's corner
  const rect = (el) => {
    let x = 0, y = 0, n = el;
    while (n && n.id !== "hud") {
      x += n.offsetLeft;
      y += n.offsetTop;
      n = n.offsetParent;
    }
    return { x, y, w: el.offsetWidth, h: el.offsetHeight };
  };
  for (const p of set.children) {
    if (p.hidden) continue;
    const q = rect(p);
    l = Math.min(l, q.x);
    t = Math.min(t, q.y);
    r = Math.max(r, q.x + q.w);
    b = Math.max(b, q.y + q.h);
  }
  if (!(r > l)) return null;
  const m = 28;
  const boxes = [{ x: r + m, y: t, w: W - m - (r + m), h: b - t }];
  const words = [$("callout"), $("notes")].filter((e) => e && !e.hidden).map(rect);
  const right = words.reduce((a, q) => Math.max(a, q.x + q.w), 0);
  const ctrl = rect($("controls"));
  boxes.push({ x: right + m, y: b + 12, w: W - m - (right + m), h: Math.min(H, ctrl.y) - 12 - (b + 12) });
  // room for a picture, not a sliver: at least 260 x 240 px and not a thin strip (Round 7:
  // a backdrop squeezed under the panels showed half a door; no backdrop is better than that)
  const fit = boxes.filter((q) => q.w >= 260 && q.h >= 240 && q.w / q.h <= 2.6 && q.h / q.w <= 2.6);
  if (!fit.length) return null;
  fit.sort((p, q) => q.w * q.h - p.w * p.h);
  return fit[0];
};

// ---- panels: real files and real output ------------------------------------

// A panel's header names the repo a file lives in, then its path inside that repo (Round 8, D7):
// "config-repo/environments/dev.yml" -> "config repo · environments/dev.yml". Never a path to
// open, never "the example's ...". A panel's own `title` wins.
const REPO_NAMES = [
  // presentation/example/, laid out like the platform's four repos
  ["config-repo/", "__DECK_REPO_CONFIG_TITLE__"],
  ["admin-wrapper/", "__DECK_REPO_ADMIN_TITLE__"],
  ["runbook-repo/", "__DECK_REPO_RUNBOOK_TITLE__"],
  ["module-repo/", "__DECK_REPO_MODULE_TITLE__"],
  // the Round 7 sources, until the detail scenes are moved over
  ["terraform-sandbox-config/", "__DECK_REPO_CONFIG_TITLE__"],
  ["terraform-runbook/", "__DECK_REPO_RUNBOOK_TITLE__"],
  ["terraform-workspace-module/", "__DECK_REPO_MODULE_TITLE__"],
  ["src/config_validation/", "config check"],
  ["stacks/", "stack settings"],
  [".github/workflows/", "__DECK_REPO_CONFIG_TITLE__ · .github/workflows"],
];
function exampleName(path) {
  let p = String(path || "").replace(/^(presentation\/)?example\//, "");
  let note = "";
  if (p.startsWith("before/")) {
    p = p.slice(7);
    note = ", before the change";
  }
  const g = /^gotchas\/[^/]+\//.exec(p);
  if (g) p = p.slice(g[0].length);
  for (const [pre, say] of REPO_NAMES) if (p.startsWith(pre)) return say + note + " · " + p.slice(pre.length);
  return p;
}

// The header of a panel. Its small tag is the step's own (`tag: { <panel key>: "..." }` on a
// step), else the panel's `tag`, else the source's (a capture no tool printed carries "sample
// output"), else there is none. A command line shows only when the step, the panel or the source
// gives a `cmd` (`cmd: false` on a panel leaves it out; a plan's source has none).
const pick = (beat, name, key) => {
  const v = beat && beat[name];
  return v && typeof v === "object" ? v[key] : undefined;
};
function panelHead(p, beat) {
  const def = p.def, src = p.src || {};
  const stepTag = pick(beat, "tag", p.key), stepCmd = pick(beat, "cmd", p.key);
  const tag = stepTag !== undefined ? stepTag : def.tag !== undefined ? def.tag : src.tag;
  const tagHtml = (cls) => (tag ? '<span class="tag' + cls + '">' + esc(tag) + "</span>" : "");
  // one header order everywhere (the same as kit.panel): the title, then the tag at the right
  let html = "", say = "";
  if (def.kind === "table") {
    html = (def.title ? "<strong>" + esc(def.title) + "</strong>" : "") + tagHtml("");
    say = def.title || "Table";
  } else if (def.kind === "term") {
    // output: its title (where it was printed: "dev-databricks-service · tracked run · plan"), then
    // the command line if the step, the panel or the source gives one
    const cmd = stepCmd !== undefined ? stepCmd : def.cmd !== undefined ? def.cmd : src.cmd;
    const title = def.title || src.title || "";
    html = (title ? '<code class="path">' + esc(title) + "</code>" : "") + (cmd ? '<code class="cmd">' + esc(cmd) + "</code>" : "") + tagHtml(" tool");
    say = title || (cmd ? "Output of " + cmd : "Output");
  } else {
    const name = def.title || src.title || exampleName(src.display);
    // on a phone a title longer than 44 characters keeps the repo and the file's name
    const cut = / · /.test(name) && name.length > 44 && name.lastIndexOf("/") > name.indexOf(" · ") ? name.slice(0, name.indexOf(" · ") + 3) + "…" + name.slice(name.lastIndexOf("/")) : "";
    html = '<code class="path' + (cut ? " has-short" : "") + '"><span class="full">' + esc(name) + "</span>" + (cut ? '<span class="short">' + esc(cut) + "</span>" : "") + "</code>" + tagHtml("");
    say = name;
  }
  if (p.headHtml !== html) {
    p.head.innerHTML = p.headHtml = html;
    p.head.hidden = !html;
  }
  p.body.setAttribute("aria-label", say);
}

function buildPanel(key, def, sc) {
  const el = document.createElement("article");
  el.className = "panel kind-" + def.kind;
  el.dataset.key = key;
  const head = document.createElement("header");
  head.className = "phead";
  const body = document.createElement("div");
  body.className = "pbody";
  body.tabIndex = 0;
  const lines = new Map();

  let src = null;
  if (def.kind === "table") {
    let html = '<table class="tbl">';
    if (def.head) html += "<thead><tr>" + def.head.map((h) => "<th>" + rich(h) + "</th>").join("") + "</tr></thead>";
    html += "<tbody>" + (def.rows || []).map((r, i) => '<tr data-n="' + (i + 1) + '">' + r.map((c) => "<td>" + rich(c) + "</td>").join("") + "</tr>").join("") + "</tbody></table>";
    body.innerHTML = html;
    body.querySelectorAll("tr[data-n]").forEach((tr) => lines.set(+tr.dataset.n, tr));
  } else {
    src = D.sources[def.source];
    if (!src) {
      D.fail("panel " + sc.id + "/" + key, new Error("unknown source " + def.source));
      body.textContent = "Missing source: " + def.source;
    } else {
      const lang = def.lang || (def.kind === "term" ? "term" : D.langOf(def.source));
      const raw = src.text.replace(/\r\n/g, "\n").replace(/\n$/, "").split("\n");
      const html = D.highlight(src.text, lang);
      // output keeps the tool's colours on its marks only (+, -, ~ and ->), as Terraform prints
      // them and as kit.panel shows a plan: the rest of the line stays in the normal ink
      // text outside the highlighter's tags: a long address may break after a dot or before a
      // bracket (never inside a word), and on a small screen Terraform's run of alignment spaces
      // before "=" is one space (the rest sits in .al, hidden there by style.css)
      const wbr = (D.kit && D.kit._wbr) || ((t) => t);
      const outside = (h, fn) => h.replace(/(^|>)([^<]+)/g, (m, a, t) => a + fn(t));
      for (let i = 0; i < html.length; i++) {
        if (lang === "term") {
          const m = /^<span class="t-(add|del|chg)">(\s*)(\S+)([\s\S]*)<\/span>$/.exec(html[i]);
          if (m) html[i] = m[2] + '<b class="pm ' + m[1] + '">' + m[3] + "</b>" + m[4].replace(/ -&gt; /g, ' <b class="pm chg">-&gt;</b> ');
          html[i] = outside(html[i], (t) => wbr(t).replace(/(\S) ( +)(= )/, '$1 <span class="al">$2</span>$3'));
        } else html[i] = outside(html[i], wbr);
      }
      // the line you typed (the panel's `typed: [[44, 44]]`) is blue, as in the story's own panel
      const typed = (n) => Array.isArray(def.typed) && def.typed.some((r) => (Array.isArray(r) ? n >= r[0] && n <= r[1] : n === r));
      const lead = (n) => /^ */.exec(raw[n - 1] || "")[0].length;
      // a capture's own range (Round 8 sources): its header line, and the "[exit code N]" line the
      // capture script added, are not output, so they are never counted as "lines not shown"
      const lo = src.range ? src.range[0] : 1, hi = src.range ? src.range[1] : html.length;
      const ranges = (def.lines || [[lo, hi]]).map((r) => [Math.max(1, r[0]), Math.min(html.length, r[1])]);
      let out = "", last = lo - 1;
      const gapRow = (n) => '<div class="gap">' + (n === 1 ? "1 line not shown" : n + " lines not shown") + "</div>";
      for (const [a, b] of ranges) {
        if (a - last - 1 > 0) out += gapRow(a - last - 1);
        // a wrapped line hangs two characters in from where its own text starts (as in kit.panel)
        for (let n = a; n <= b; n++) out += '<div class="ln' + (typed(n) ? " typed" : "") + '" data-n="' + n + '"><span class="no">' + n + '</span><span class="tx" style="--in:' + lead(n) + '">' + (html[n - 1] || "") + " </span></div>";
        last = b;
      }
      if (Math.max(hi, last) - last > 0) out += gapRow(hi - last);
      body.innerHTML = out;
      body.querySelectorAll(".ln").forEach((d) => lines.set(+d.dataset.n, d));
    }
  }
  el.append(head, body);
  const p = { key, def, src, el, head, body, lines, headHtml: null };
  panelHead(p, null);
  return p;
}

function panelsFor(sc) {
  if (panelCache[sc.id]) return panelCache[sc.id];
  const set = { el: document.createElement("div"), panels: {} };
  set.el.className = "pset";
  for (const key of Object.keys(sc.panels || {})) {
    const p = buildPanel(key, sc.panels[key], sc);
    set.panels[key] = p;
    set.el.append(p.el);
  }
  return (panelCache[sc.id] = set);
}

function applyBeat(sc, beat, instant) {
  const set = panelsFor(sc);
  const box = $("panels");
  if (box.firstChild !== set.el) box.replaceChildren(set.el);
  const keys = Object.keys(set.panels);
  const show = beat.show || keys;
  let visible = 0;
  for (const key of keys) {
    const p = set.panels[key];
    const on = show.indexOf(key) >= 0;
    p.el.hidden = !on;
    if (!on) continue;
    visible++;
    panelHead(p, beat); // a step may carry its own tag or command line for a panel
    const ranges = (beat.focus && beat.focus[key]) || null;
    p.el.classList.toggle("has-focus", !!ranges);
    let firstHl = null, lastHl = null;
    p.lines.forEach((node, n) => {
      const hit = !!ranges && ranges.some((r) => n >= r[0] && n <= r[1]);
      node.classList.toggle("hl", hit);
      if (hit) {
        if (!firstHl) firstHl = node;
        lastHl = node;
      }
    });
    const body = p.body;
    const scrollTo = () => {
      let top = 0;
      if (firstHl) {
        const span = lastHl.offsetTop + lastHl.offsetHeight - firstHl.offsetTop;
        top = span >= body.clientHeight ? firstHl.offsetTop - 8 : firstHl.offsetTop - (body.clientHeight - span) * 0.38;
      }
      top = Math.max(0, top);
      if (instant || !body.scrollTo) body.scrollTop = top;
      else body.scrollTo({ top, behavior: "smooth" });
    };
    scrollTo();
    if (instant) requestAnimationFrame(scrollTo);
  }
  set.el.dataset.count = String(Math.min(2, Math.max(1, visible)));
}

function restart(el) {
  el.classList.remove("swap");
  void el.offsetWidth;
  el.classList.add("swap");
}

// fitHeadline(): a long headline steps down in size (and gets a little wider) until the words
// block leaves the picture its room: on a wide screen the block ends in the top half; on a phone
// the headline takes at most three lines (Round 8 polish). Round 8: a 13ch column at full size set long sentences
// in five or six lines, down to two thirds of the screen, on top of the picture.
// data-fit on #headline is 0 (full size), 1 or 2; the sizes are in style.css.
UI.fitHeadline = function () {
  const h = $("headline"), body = document.body;
  if (!h) return;
  h.dataset.fit = "0";
  if (!body.classList.contains("mode-story") || body.classList.contains("has-predict")) return;
  const phone = window.innerWidth <= 760, vh = window.innerHeight;
  const tooTall = () => {
    if (phone) return h.offsetHeight > 3.3 * parseFloat(getComputedStyle(h).lineHeight); // three lines at most (31-look.js)
    const words = $("words");
    return words.offsetTop + words.offsetHeight > vh * 0.5 && h.offsetHeight > 2.3 * parseFloat(getComputedStyle(h).lineHeight);
  };
  for (let fit = 1; fit <= 2 && tooTall(); fit++) h.dataset.fit = String(fit);
};
// (D181) the top line keeps to its row: where the zone's name, the count and the stop's name do not fit side by side (a
// 390px phone on chapter 1's Spacelift and Databricks steps: "Step 11 of 15" ran under "File to Databricks"), the
// zone's name gives way and its mark, in the zone's ink, stays
UI.fitTop = function () {
  const e = $("eyebrow"), c = $("count");
  if (!e) return;
  e.classList.remove("tight");
  if (!c || c.hidden || !c.getClientRects().length) return;
  const on = [...document.querySelectorAll("#rail li.on")].find((x) => x.getClientRects().length);
  const room = on ? on.getBoundingClientRect().left - 2 : window.innerWidth - 2;
  if (c.getBoundingClientRect().right > room) e.classList.add("tight");
};
window.addEventListener("resize", () => {
  UI.fitTop();
  UI.fitHeadline();
  if (UI.fitChoice) UI.fitChoice();
  if (D.kit && D.kit._labelsDirty) D.kit._labelsDirty();
});

// (D87) the chapter marks: a thin line of the whole story beside the count, filled as far as this
// step, with a small upright mark where each chapter starts (a stop whose first step is a chapter's
// card). Drawing only: the count says the numbers; the marks carry none, so nothing reads as a score.
function chapterLine(sc, b, detail) {
  const el = $("chline");
  if (!el) return;
  const n = detail ? 0 : UI.stepNumber(sc, b), N = DECK.steps;
  const on = !!n && !sc.optional && N > 1;
  el.hidden = !on;
  if (!on) return;
  if (!el.dataset.built) {
    el.dataset.built = "1";
    for (const s of D.story || []) {
      const c = s.beats && s.beats[0] && s.beats[0].card;
      if (s.optional || !c || typeof c !== "object" || c.kind !== "chapter") continue;
      const m = document.createElement("b");
      m.className = "chl-mark";
      m.dataset.at = String(DECK.startOf[s.id] + 1);
      m.style.left = ((DECK.startOf[s.id] / (N - 1)) * 100).toFixed(2) + "%";
      el.appendChild(m);
    }
  }
  el.querySelector(".chl-fill").style.width = (((n - 1) / (N - 1)) * 100).toFixed(2) + "%";
  let cur = null;
  for (const m of el.querySelectorAll(".chl-mark")) {
    m.classList.toggle("was", +m.dataset.at <= n);
    if (+m.dataset.at <= n) cur = m;
    m.classList.remove("on");
  }
  if (cur) cur.classList.add("on");
}
UI.chapterLine = () => [...document.querySelectorAll("#chline .chl-mark")].map((m) => +m.dataset.at);

// (D87) Look around this district: one quiet text link on a story step whose zone is a district
// (D.look.zoneOf); while the viewer looks round, the same control reads "Back to the step"
const LOOK_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5"/><path d="M20 9V4h-5"/><path d="M4 15v5h5"/><path d="M20 15v5h-5"/></svg>';
UI.lookChanged = function () {
  const el = $("look");
  if (!el || !D.look) return;
  const sc = D.current ? D.current() : null;
  const z = sc ? D.look.zoneOf(sc, D.state.beat) : null, on = D.look.on();
  const show = !!(on || z) && !document.body.classList.contains("bare");
  el.hidden = !show;
  document.body.classList.toggle("looking", !!on);
  // a phone opens it from the drawer (the stop's name in the top line)
  const dl = document.querySelector("#drawer .dr-look");
  if (dl) {
    dl.hidden = !z || !!on;
    const dk = z ? "look:" + z : "";
    if (z && dl.dataset.k !== dk) {
      dl.dataset.k = dk;
      dl.innerHTML = LOOK_ICON + "<span>Look around</span>";
      dl.setAttribute("aria-label", "Look around the " + D.zones[z].name + " district");
    }
  }
  if (!show) return;
  const name = esc(D.zones[on || z].name);
  const k = (on ? "back:" : "look:") + name;
  if (el.dataset.k !== k) {
    el.dataset.k = k;
    el.innerHTML = on ? ICON.prev + "<span>Back to the step</span>" : LOOK_ICON + "<span>Look around " + name + "</span>";
    el.setAttribute("aria-label", on ? "Back to the step" : "Look around the " + name + " district");
    el.title = on ? "Back to the step (Esc)" : "See the whole " + name + " district; the step waits";
    el.classList.toggle("back", !!on);
    if (D.kit && D.kit._labelsDirty) D.kit._labelsDirty();
  }
};
UI.toggleLook = function () {
  if (!D.look) return;
  const wasOn = !!D.look.on();
  if (wasOn) D.look.close();
  else D.look.open(D.look.zoneOf(D.current(), D.state.beat));
  const el = $("look");
  if (el && !el.hidden) el.focus({ preventScroll: true });
  // said to a screen reader only (a toast would cover the control on a phone)
  const say = $("look-say");
  if (say) say.textContent = D.look.on() ? "Looking around " + D.zones[D.look.on()].name + ". The step waits; Back to the step, or Escape, goes on." : "Back to the step.";
};

// show(scene, beatIndex, { instant }): put this step's words and panels on screen.
UI.show = function (sc, b, o) {
  o = o || {};
  const beat = sc.beats[b] || {};
  if (UI.unpeek) UI.unpeek();
  const st = D.stations[sc.station];
  const detail = sc.act === "detail";
  const body = document.body;
  body.classList.toggle("mode-detail", detail);
  body.classList.toggle("mode-story", !detail);
  body.dataset.scene = sc.id;

  // the top line: the zone the picture stands on (its mark and name, in the zone's ink), the
  // stop's name, and how far along the path this step is ("7 / 30", then one pip per step of the
  // stop). A step's own `zone` wins over its scene's; a detail scene takes its stop's.
  const zid = D.zoneFor(sc, b), zel = $("zone");
  if (zel) {
    zel.innerHTML = zid && D.parts && D.parts.zoneMark ? '<span class="zchip" style="color:var(--z-' + zid + '-ink)">' + D.parts.zoneMark(zid, 16) + "<b>" + esc(D.zones[zid].name) + "</b></span>" : "";
    zel.hidden = !zel.innerHTML;
    if (zid) zel.dataset.zone = zid;
    else delete zel.dataset.zone;
    $("eyebrow").classList.toggle("has-zone", !!zid);
  }
  // (D65) where this step is on the way from file to warehouse: three stops. A step lights the stop
  // of its zone (GitHub 1, Spacelift 2, Azure or Databricks 3); its own `path3` wins: "all" (the map
  // step), a list of stops ([2, 3]: Go deeper's drift steps), or false. A card shows no path.
  const p3 = $("path3");
  if (p3) {
    const STOP = { github: 1, spacelift: 2, azure: 3, databricks: 3 };
    const spec = detail || beat.card ? false : beat.path3 !== undefined ? beat.path3 : STOP[zid] ? [STOP[zid]] : false;
    const lit = spec === "all" ? [1, 2, 3] : Array.isArray(spec) ? spec : [];
    // (D152) Spacelift's stop by what works there, Terraform (path.1's word): the line stands from path.1 on,
    // and a run is path.10's word (D180)
    const W3 = [["GitHub", "the file"], ["Spacelift", "Terraform"], ["Databricks", "the warehouse"]];
    p3.innerHTML = W3.map((w, i) => {
      const on = lit.indexOf(i + 1) >= 0;
      // the whole stop once, for a screen reader; the pill's parts are drawing only
      // (D80) a small tick once every story step in the district is learned
      return '<li data-d="' + ["github", "spacelift", "databricks"][i] + '" class="' + (on ? "on" : "") + '"' + (on && lit.length === 1 ? ' aria-current="step"' : "") + '><span class="vh">Stop ' + (i + 1) + " of 3: " + esc(w[0]) + ", " + esc(w[1]) + (on ? " (here)" : "") + '</span><span class="vh p3s"></span><i aria-hidden="true">' + (i + 1) + '</i><b aria-hidden="true">' + esc(w[0]) + '</b><span class="p3w" aria-hidden="true"> · ' + esc(w[1]) + '</span><s class="p3t" aria-hidden="true">' + CHECK + "</s></li>";
    }).join("");
    UI.districtsLit();
    p3.hidden = !lit.length;
    $("eyebrow").classList.toggle("has-path3", !!lit.length);
  }
  // a chapter's name only in a deck that still has more than one (the overview has none)
  const act = $("act");
  act.innerHTML = detail ? 'Behind this stop<span class="wide-only"> · the files and the output</span>' : DECK.chapters > 1 ? esc(chapterName(sc.chapter)) : "";
  act.hidden = !act.innerHTML;
  body.dataset.chapter = sc.chapter;
  $("where").textContent = st && !st.world ? st.name : "";
  const end = !detail && UI.atEnd() && !(D.waiting && D.waiting());
  body.classList.toggle("at-end", end);
  if (st && !st.world && !detail) UI.reached = Math.max(UI.reached, st.index);
  const count = $("count");
  if (count) {
    const n = detail ? 0 : UI.stepNumber(sc, b);
    // (D179, decision 8) "Step 3 of 15": the step's place in its chapter (UI.chapterStep), in Go deeper its place
    // there. A card says its chapter itself and shows none; (D139) your own ticket shows no number: nothing there
    // is counted (its dots, the pips, say where you are). A deck with no chapters counts its steps, "7 / 29"
    const c = detail ? null : UI.chapterStep(sc, b);
    if (c) {
      count.textContent = "Step " + c.k + " of " + c.of;
      count.hidden = false;
      count.setAttribute("aria-label", (c.chapter ? "Chapter " + c.chapter : c.stop.replace(/^./, (x) => x.toUpperCase())) + ", step " + c.k + " of " + c.of);
    } else if (!detail && !DECK.gl && !sc.practice && n && DECK.steps > 1) {
      count.textContent = n + " / " + DECK.steps;
      count.hidden = false;
      count.setAttribute("aria-label", "Step " + n + " of " + DECK.steps);
    } else {
      count.textContent = "";
      count.hidden = true;
      count.removeAttribute("aria-label");
    }
  }
  chapterLine(sc, b, detail);
  UI.fitTop();
  UI.lookChanged();
  $("pips").innerHTML = sc.beats.length > 1 ? sc.beats.map((_, i) => "<i" + (i === b ? ' class="on"' : i < b ? ' class="was"' : "") + "></i>").join("") : "";

  // a part's opening line (ROUND8-OVERVIEW section 2): the top line of the part's first step's words
  const part = $("part");
  if (part) {
    part.innerHTML = !detail && beat.part ? rich(beat.part) : "";
    part.hidden = !part.innerHTML;
  }
  // (D79) the objective: what the learner is doing on this step, as a goal, over the headline. A
  // card shows none (the card says what its chapter is for), nor does a page behind a stop.
  // (D140) your own ticket's last step, when most of its moves were played by Next: "You saw a whole
  // ticket." and its goal, not "You did" (beat.seen; 90-boot.js Deck.practiceMine)
  const seenAll = !detail && sc.practice && beat.seen && D.practiceMine ? (({ mine, total }) => mine * 2 < total)(D.practiceMine(sc.id)) : false;
  const obj = $("objective");
  if (obj) {
    const goal = !detail && !beat.card && beat.objective ? (seenAll ? beat.seen.objective : beat.objective) : "";
    obj.querySelector(".ob-t").innerHTML = rich(goal);
    obj.hidden = !goal;
    // (D179) a new step starts undone: the frame marks it done once it is learned
    if (obj.classList.contains("is-done")) objectiveDone(obj, false);
  }
  const h = $("headline");
  h.innerHTML = rich(detail ? sc.title : (seenAll ? beat.seen.words : beat.words) || sc.title);
  // one headline face everywhere (Round 7): a step's `face` is ignored
  h.dataset.face = "head";
  $("words").dataset.ask = !detail && beat.ask ? "1" : "0";
  const cap = $("caption");
  cap.innerHTML = !detail && beat.caption ? linkTerms(rich(beat.caption), sc, b) : ""; // (D95) defined words marked
  cap.hidden = !cap.innerHTML;
  fillLadder(detail ? null : beat, sc.id + "." + b);

  // Version 7: a card step (the mission, a chapter, the final card) shows its card; its words are
  // the page's headline for Review a chapter and links, not drawn while the card shows
  const cardDef = !detail && beat.card && typeof beat.card === "object" ? beat.card : null;
  showCard(cardDef, sc, b, o);
  // a prediction: choices under the words; a move: its chip; an act: one button that does the next step
  document.body.classList.remove("picked");
  document.body.classList.remove("asking");
  document.body.classList.remove("clued");
  document.body.classList.toggle("has-doit", !detail && !!beat.doit);
  // a question with choices: a smaller headline, so the choices, the narration and the picture all fit
  document.body.classList.toggle("has-predict", !detail && !!beat.predict);
  // (D82) a mistake's question in chapter 3 is an encounter: an "Encounter" tag in the mistake red heads
  // the question, the scene falls back further, and a wrong pick can be seen again
  const enc = !detail && !!beat.predict && !!beat.encounter;
  document.body.classList.toggle("encounter", enc);
  const choice = $("choice");
  if (D.find) D.find.close();
  choice.replaceChildren();
  choice.hidden = true;
  delete choice.dataset.hold; // (D112) a new card takes the room it has
  delete choice.dataset.sit; // (D187) and starts with nothing folded or opened by hand
  delete choice.dataset.all;
  delete choice.dataset.whatif; // (a what-if left by Previous, not by "Go back", is not the next question's)
  choice.classList.remove("rep-seen");
  clearInterval(repWatch);
  UI.closeResults(true);
  if (!detail && beat.predict) {
    const key = sc.id + "." + b;
    const picked = D.state.picks[key];
    choice.hidden = false;
    choice.dataset.kind = "predict";
    // (D111) every question stands on its own. The card shows, always in this order: the situation
    // (predict.lead: who did what and where, by real names), the lines the learner would be looking
    // at (predict.ctx, under predict.src), the ask in bold (predict.q), then the choices, each with
    // a second line where it is a name (predict.sub). Nothing it needs is left in the narration
    const pr = beat.predict, tint = UI.tintLine || esc;
    choice.innerHTML =
      // the portrait slot only where a guide's face exists (Round 7); Round 8 has no portrait (GROUNDED 6.2)
      '<div class="coach">' + (D.guideFace ? '<span class="face"></span>' : "") +
      (enc ? '<div class="lead-row"><span class="enc-tag">Encounter</span>' : "") + '<p class="lead"><i class="q-dot" aria-hidden="true"></i>' + (sc.practice ? "Your call · tap a choice" : "Your turn · tap an answer") + "</p>" + (enc ? "</div>" : "") + "</div>" + // (D139) your own ticket's decision has no answer to get right
      // (D187) on a phone the situation folds to this row once the answer is in (and, as a last step, while a
      // clue shows on a small screen); a lead that only repeats the step's panel (predict.leadRepeats) is read
      // out but not drawn there
      (pr.lead && !pr.leadRepeats ? '<button type="button" class="q-sit" data-sit="1" aria-expanded="false" aria-controls="pq-lead">The situation</button>' : "") +
      (pr.lead ? '<p class="pq-lead' + (pr.leadRepeats ? " rep" : "") + '" id="pq-lead">' + rich(pr.lead) + "</p>" : "") +
      (pr.ctx && pr.src ? '<p class="ck-src">' + esc(pr.src) + "</p>" : "") +
      (pr.ctx ? '<div class="ck-code" role="region" tabindex="0" aria-label="' + esc(pr.src || "Output") + '"><pre class="ck-ctx">' + pr.ctx.map((t) => (UI.codeLine ? UI.codeLine(t, "span") : tint(t))).join(UI.codeLine ? "" : "\n") + "</pre></div>" : "") +
      (pr.q ? '<p class="pq-ask" id="pq-ask">' + rich(pr.q) + "</p>" : "") +
      "<ol" + (pr.sub ? ' class="pq-subs"' : "") + (pr.q ? ' aria-labelledby="pq-ask"' : "") + ">" +
      pr.options.map((t, i) => '<li><button type="button" data-pick="' + i + '"><kbd>' + (i + 1) + "</kbd><span>" + (pr.sub ? '<span class="pq-o">' + rich(t) + '</span><span class="pq-sub">' + rich(pr.sub[i] || "") + "</span>" : rich(t)) + "</span></button></li>").join("") +
      '</ol><p class="why" hidden></p>' +
      // (D144) what each choice does (predict.results): filled and shown with the why, once answered
      (Array.isArray(pr.results) ? '<ul class="pq-res" hidden></ul>' : "");
    UI.setFace("clue");
    // (D69) an open question: the scene falls back (dim, a soft blur) until an answer is picked
    document.body.classList.toggle("asking", picked == null);
    // (D187) a lead that repeats the step's screen gives way to it only once the screen shows it: the plan's rows
    // come some seconds after the choices, and until then the lead is the only place the facts stand (D111)
    if (pr.lead && pr.leadRepeats) {
      const want = String(pr.screen[pr.screen.length - 1] || "").replace(/\s+/g, " ").trim();
      const seen = () => {
        const dock = $("dock");
        // (innerText: what is drawn. The rows are in the page before they are shown)
        if (!want || !dock || !(dock.innerText || "").replace(/\s+/g, " ").includes(want)) return false;
        clearInterval(repWatch);
        choice.classList.add("rep-seen");
        UI.fitQuestion();
        return true;
      };
      if (!seen()) repWatch = setInterval(seen, 250);
    }
    if (picked != null) UI.showPick(sc, b, picked, { revealed: !!D.state.revealed[key], back: true });
    else UI.fitQuestion(); // (D187) a question drawn again ("See it again", a replay) gives way for itself, not for the clue it had
  } else if (!detail && beat.doit && sc.practice) {
    // (D139) your own ticket: the move says the stage, never where to tap; nothing glows until the
    // learner asks for a clue (a quiet button, 44px), and the chip itself is no button (a tap on it
    // makes no move). No "Play it for me": Next still plays a move, as everywhere, and nothing blocks
    const key = sc.id + "." + b, asked = !!PRACTICE.clued[key];
    choice.hidden = false;
    choice.dataset.kind = "doit";
    choice.innerHTML =
      '<div class="doit is-practice" data-state="wait">' +
      '<p class="dz-say">' + ICON.hand + "<span>" + rich(beat.doit.say || "Your move") + "</span></p>" +
      '<button type="button" class="dz-clue" data-doit="clue" aria-expanded="' + asked + '"' + (asked ? " hidden" : "") + ">A clue</button>" +
      '<p class="dz-cluetext" aria-live="polite"' + (asked ? "" : " hidden") + ">" + rich(beat.doit.clue || "") + "</p>" +
      '<p class="dz-miss" aria-live="polite" hidden></p>' + // (D140) a tap on the screen that misses the control (UI.practiceMiss)
      '<p class="dz-done" aria-live="polite"></p></div>';
    UI._chipState = "";
  } else if (!detail && beat.doit && beat.find && D.find) {
    // the learner finds a line, then decides (43-find.js draws the words here)
    choice.hidden = false;
    choice.dataset.kind = "find";
    D.find.open(choice);
  } else if (!detail && beat.doit) {
    // a move: the chip's room is there from the step's start, empty until the hold (nothing moves)
    choice.hidden = false;
    choice.dataset.kind = "doit";
    const instruction=beat.doit.say || "Your move";
    const action=$("shiftGuide") ? instruction.replace(/^Your move: /,"").replace(/^tap the line with /,"Check ").replace(/^tap the line that drifted/,"Find the changed line") : instruction;
    choice.innerHTML =
      '<div class="doit" data-state="wait">' +
      '<button type="button" class="dz-say" data-doit="you">' + ICON.hand + "<span>" + rich(action) + "</span></button>" +
      '<button type="button" class="dz-skip" data-doit="auto">Play it for me</button>' +
      '<p class="dz-done" aria-live="polite"></p></div>';
    UI._chipState = "";
  } else if (!detail && beat.again && sc.practice) {
    // (D139) your own ticket's last step: the same ticket again, a quiet button (Next stays the way on)
    choice.hidden = false;
    choice.dataset.kind = "again";
    choice.innerHTML = '<p class="pr-again"><button type="button" class="pr-againbtn" data-again="1">Do it again</button><span>the same ticket, from its card</span></p>' +
      // (D149) the codex page this step plants (beat.book), a second quiet button: it opens the codex there
      (beat.book && LOOK_SAY[beat.book] ? '<p class="pr-again"><button type="button" class="pr-againbtn" data-book="' + esc(beat.book) + '">' + esc(LOOK_SAY[beat.book]) + "</button><span>in the codex</span></p>" : "");
  } else if (!detail && beat.act) {
    choice.hidden = false;
    choice.dataset.kind = "act";
    choice.innerHTML = '<button type="button" class="act" data-act="1">' + ICON.hand + "<span>" + rich(beat.act) + "</span></button>";
  }

  const call = $("callout");
  call.innerHTML = detail && beat.callout ? rich(beat.callout) : "";
  call.hidden = !call.innerHTML;

  fillNote(beat);

  const pan = $("panels");
  pan.hidden = !detail;
  if (detail) applyBeat(sc, beat, !!o.instant);
  else pan.replaceChildren();

  if (!o.instant) {
    restart($("words"));
    restart($("notes"));
    if (detail) restart(call);
    if (detail && o.sceneChanged) restart(pan);
  }

  const dig = $("b-dig"); // only in a deck that has detail pages
  const hasDetail = st && st.details && st.details.length > 0;
  if (dig && detail) {
    dig.innerHTML = ICON.up + "<span>Back up</span>";
    dig.disabled = false;
    dig.title = "Back up to the story (Up arrow)";
  } else if (dig) {
    dig.innerHTML = ICON.down + "<span>Details</span>";
    dig.disabled = !hasDetail;
    dig.title = hasDetail ? "Go behind this stop: its files and output (Down arrow)" : "This stop has no details";
  }
  $("b-prev").disabled = D.state.idx === 0 && b === 0;
  // the end of the deck is never a dead end: the last step's control reads "Start again"
  const next = $("b-next");
  const endBack = end && UI.endIsOptional();
  const endKey = end ? (endBack ? "back" : "1") : "0";
  if (next.dataset.endKey !== endKey) {
    next.dataset.endKey = endKey;
    next.dataset.end = end ? "1" : "0";
    // (D179, E3) Next's word is always in its markup, keeping its room; it shows once Next is ready (UI.frame)
    next.innerHTML = endBack ? ICON.prev + '<span><span class="wide-only">Back to </span>Mission complete</span>' : end ? ICON.again + "<span>Start again</span>" : '<span class="nx-say">Next</span>' + ICON.next;
    next.classList.toggle("wide", end);
    next.classList.toggle("again", end);
    next.setAttribute("aria-label", endBack ? "Back to Mission complete" : end ? "Start again" : "Next step");
    next.title = endBack ? "Back to Mission complete" : end ? "Start again from the first step" : "Next step (Right arrow or Space)";
  }
  // (Version 7: never disabled at the end: a question there is answered by Next, then Start again)
  next.disabled = !end && D.state.idx === D.order.length - 1 && b === sc.beats.length - 1 && !(D.waiting && D.waiting());
  next.classList.remove("ready", "say");
  UI._ready = false;
  // Terms: the book is marked on a step that teaches a term; an open list follows the step
  const tb = $("b-terms");
  if (tb) {
    const fresh = !detail && (DECK.terms.some((t) => t.scene === sc.id && t.step === b) || !!pageHere()); // (D131) and the page "How it connects" (D133) or Look it up, or the checklist
    tb.classList.toggle("has-new", fresh);
    tb.title = (fresh ? "A new term on this step. " : "") + "Codex: tools and terms (T)";
    if (!$("terms").hidden) fillTerms();
  }
  UI.practiceOnShow(); // (D141) an item of Practice opens when its step is reached

  if (D.strip && D.strip.onShow) D.strip.onShow(sc); // "the platform so far" follows the step (32-strip.js)
  if (D.map && D.map.onShow) D.map.onShow(sc); // the minimap follows the step too (34-map.js, D54)
  UI.fitHeadline();
  UI.fitChoice(); // (D111) a question's card keeps to its room
  // (D112) a question left with its clue showing comes back with it: the missed choice struck and
  // the clue in sight, as it was left. The card was drawn from the answers alone, so it came back
  // looking untouched, and one wrong tap then gave the whole answer (the clue had been used up)
  if (!detail && beat.predict && D.state.picks[sc.id + "." + b] == null && D.state.clued && D.state.clued[sc.id + "." + b] != null && !D.state.still)
    UI.showClue(sc, b, D.state.clued[sc.id + "." + b], { back: true });
  if (D.kit && D.kit._labelsDirty) D.kit._labelsDirty(); // the words changed: lay the page labels out again
  const curIndex = st ? st.index : -1;
  document.querySelectorAll("#rail li").forEach((li) => {
    const s = D.stations[li.dataset.st];
    li.hidden = s.chapter !== sc.chapter; // every stop of the path (of this chapter, in a deck that still has more than one)
    // (Version 12) an optional stop (Go deeper) is on the rail only once Mission complete is reached
    if (!li.hidden && D.byId[s.story] && D.byId[s.story].optional && DECK.mainLast) li.hidden = !(UI.isReached(D.stations[DECK.mainLast.station]) || s.key === sc.station);
    // only a stop reached so far is named (its dot stays): a later stop's name is not shown yet
    const named = UI.isReached(s) || (detail && s.key === sc.station);
    if (li.dataset.named !== (named ? "1" : "0")) {
      li.dataset.named = named ? "1" : "0";
      li.classList.toggle("ahead", !named);
      const btn = li.firstChild, span = btn.querySelector("span");
      if (span) span.textContent = named ? s.name : "";
      btn.title = named ? s.name : "";
      btn.setAttribute("aria-label", named ? s.name : "a later stop");
    }
    li.classList.toggle("on", s.key === sc.station);
    li.classList.toggle("was", !detail && s.index < curIndex);
    li.classList.toggle("deep", detail && s.key === sc.station);
    const btn = li.firstChild;
    if (s.key === sc.station) btn.setAttribute("aria-current", "step");
    else btn.removeAttribute("aria-current");
  });
  UI.fitTop(); // (D181) again, with the rail's stop named for this step
};

// (D93) a first wrong pick on a step's question: that choice struck, a clue, the others still open,
// and a quiet "Show the answer" (which keeps the first pick). Nothing kept against the learner.
// (D112) `o.back`: the step was left with its clue showing and is come back to (UI.show): the card
// is drawn as it was left, and the keyboard stays where the way there put it
UI.showClue = function (sc, b, i, o) {
  const beat = sc.beats[b], choice = $("choice");
  const btns = choice.querySelectorAll("button[data-pick]");
  const was = whyPlace(choice);
  btns.forEach((btn, k) => {
    if (k === i) {
      btn.disabled = true;
      btn.classList.add("wrong");
    }
  });
  const why = choice.querySelector(".why");
  // an encounter can also see the moment again, choices open; any question can be told the answer
  why.innerHTML = UI.mode() === "hard" && !o?.requested
    ? 'Not quite. <button type="button" class="retry" data-hint="1">Ask for a clue</button>'
    : '<b>A clue</b> ' + rich(beat.predict.wrong?.[i] || beat.predict.clue) + (beat.encounter ? ' <button type="button" class="retry" data-retry="1">See it again</button>' : "") + ' <button type="button" class="retry" data-show="1">Show the answer</button>';
  why.className = "why clue";
  D.mentor.show(why,"clue");
  why.hidden = false;
  // (D111) the clue stands in the narration's place, never under it (a short phone showed the clue
  // behind the narration: it was passed unread, and the second tap gave the whole answer)
  document.body.classList.add("clued");
  const f = choice.querySelector("button[data-pick]:not([disabled])");
  if (f && !(o && o.back)) f.focus({ preventScroll: true });
  settleWhy(choice, was, !!(o && o.back));
  if (D.kit && D.kit._labelsDirty) D.kit._labelsDirty();
};
// (D112) a step's clue or why, and the choices' place. Under the choices where the card has the room
// to grow (a wide screen, a tall phone): nothing above them moves. Where it has not (a short phone:
// the card ends at the controls), under them it could only be read by scrolling the card, which
// moved the choices up by 31px, and another choice then stood where the finger had come down. There
// it stands above the choices, in a card that keeps the height it had (data-hold, which fitChoice
// keeps to), and the card scrolls by exactly what was added, so the choices do not move: the
// situation gives its room to the clue. A card come back to (`back`) is drawn as before, its clue
// or why under the choices and brought into view
function whyPlace(choice) {
  const ol = choice.querySelector("ol"), why = choice.querySelector(".why");
  return { y: ol ? ol.getBoundingClientRect().top : 0, h: choice.getBoundingClientRect().height, shown: !!why && !why.hidden };
}
function settleWhy(choice, was, back) {
  const why = choice.querySelector(".why"), ol = choice.querySelector("ol");
  const lead = choice.querySelector(".pq-lead");
  if (lead) lead.style.marginBottom = "";
  // (D144) what each choice does stands last: after the why where it is under the choices, after the
  // choices where the why stands above them (a short phone), so the choices never move for it
  const res = choice.querySelector(".pq-res:not([hidden])");
  const toEnd = () => { if (res && why && ol) (why.compareDocumentPosition(ol) & Node.DOCUMENT_POSITION_FOLLOWING ? ol : why).after(res); };
  toEnd();
  UI.fitChoice();
  // In the station on phones the whole lesson scrolls together. Keep the
  // choices anchored at the bottom and let the clue take space from the art.
  if (ol && why && phoneQuestion()) {
    // (D187) while a choice can still be tapped the clue stands above the choices, so none of them moves
    // under the finger (D112); once none can, the coach's line stands after them and the ask stays with
    // its choices. Then the step gives way, only as far as it must, to fit above the controls
    const answered = UI.placeQuestion();
    const mid=$("mid"), view=mid.getBoundingClientRect(), r=why.getBoundingClientRect();
    if (answered) { if (r.bottom > view.bottom) mid.scrollTop += r.bottom-view.bottom; }
    // a clue: the page scrolls by exactly what the choices would have moved, so they stay under the finger even
    // where the clue makes the step taller than its room (its first line may then stand above the top edge)
    else if (!back && was.y) mid.scrollTop += ol.getBoundingClientRect().top-was.y;
    else mid.scrollTop += Math.min(r.top-view.top, Math.max(0,ol.getBoundingClientRect().bottom-view.bottom));
    return;
  }
  if (back || !ol || !why) return void bringChoice(why);
  if (!was.shown && why.previousElementSibling === ol && choice.scrollHeight > choice.clientHeight + 1) {
    ol.before(why);
    toEnd();
    choice.dataset.hold = String(Math.round(was.h));
    UI.fitChoice();
  }
  if (why.nextElementSibling !== ol) return void bringChoice(why);
  choice.scrollTop += ol.getBoundingClientRect().top - was.y;
  // (its first line in view, clear of the fade: only where the room above the choices is too small do they move)
  const pr = choice.getBoundingClientRect(), r = why.getBoundingClientRect();
  if (r.top < pr.top + 30) choice.scrollTop += r.top - pr.top - 30;
  // (D174) whole lines only: the situation gives its room to the clue, and at 390x690 its last line stood cut in half at
  // the card's top edge. Where the top edge cuts it, the room under it grows by the cut part and the card scrolls by the
  // same, so the ask, the clue and the choices do not move and the situation leaves whole (the headline and the step's
  // screen above still say it; scrolling the card up shows it)
  const top = choice.getBoundingClientRect().top, lr = lead ? lead.getBoundingClientRect() : null;
  if (lr && lr.top < top - 1 && lr.bottom > top + 1) {
    const d = Math.ceil(lr.bottom - top);
    lead.style.marginBottom = (parseFloat(getComputedStyle(lead).marginBottom) || 0) + d + "px";
    choice.scrollTop += d;
  }
  UI.fitChoice();
}
// ---- (D187) a question on a phone: what stands where, and what gives way ----
// The phone layout here is the station's (the whole step scrolls in #mid, its words anchored at the
// bottom). The rule, in docs/DESIGN_SYSTEM.md ("A question on a phone"):
//   - a clue above the choices while they can be tapped, the coach's line after them once they cannot;
//   - once answered, the choices nobody touched fold away and the situation folds to a row;
//   - "What each choice does" opens as a sheet;
//   - where the step is still taller than its room, it gives way in a fixed order and stops as soon as
//     it fits: the fade above the words, the headline, (answered only) the missed choices' rows, which
//     the coach's line then names, and (a clue only) the situation.
// Every fold is a class or an attribute read by style.css inside the phone query, so a wider window
// draws the card whole. Nothing here makes the type smaller or cuts a panel row
function phoneQuestion() {
  const choice = $("choice");
  return !!choice && !choice.hidden && choice.dataset.kind === "predict" && innerWidth <= 760 && document.body.classList.contains("station-lesson");
}
const Q_TIERS = ["q-t0", "q-t1", "q-t2", "q-t3", "q-t4"];
let repWatch = 0;
UI.fitQuestion = function () {
  const body = document.body, mid = $("mid");
  body.classList.remove(...Q_TIERS);
  if (!mid || !phoneQuestion()) return;
  const choice = $("choice");
  const answered = body.classList.contains("picked"), clue = !answered && body.classList.contains("clued");
  const over = () => mid.scrollHeight - mid.clientHeight > 1;
  const steps = ["q-t0", "q-t1"];
  if (answered && !choice.dataset.all && choice.querySelector("li.q-missed")) steps.push("q-t2");
  if (clue && !choice.dataset.sit && choice.querySelector(".q-sit")) steps.push("q-t3");
  steps.push("q-t4"); // the last of the room above the words
  for (const s of steps) {
    if (!over()) break;
    body.classList.add(s);
  }
  if (D.kit && D.kit._labelsDirty) D.kit._labelsDirty();
};
// the coach's line in its place for the state the question is in; true once the question is answered
UI.placeQuestion = function () {
  if (!phoneQuestion()) return void UI.fitQuestion();
  const choice = $("choice"), why = choice.querySelector(".why"), ol = choice.querySelector("ol");
  const answered = document.body.classList.contains("picked");
  if (why && ol && !why.hidden && !choice.dataset.whatif) {
    if (answered && why.previousElementSibling !== ol) ol.after(why);
    else if (!answered && why.nextElementSibling !== ol) ol.before(why);
    const res = choice.querySelector(".pq-res");
    if (res && answered) why.after(res);
  }
  UI.fitQuestion();
  return answered;
};
// "What each choice does", as a sheet over the page: every choice by its number and its words, then
// what it does. The keyboard goes to Close and comes back to the link; Escape and a tap outside close it
const resultsOpen = () => !!$("qsheet") && !$("qsheet").hidden;
let resultsFrom = null;
UI.openResults = function (from) {
  const sheet = $("qsheet"), sc = D.current && D.current(), beat = sc && sc.beats[D.state.beat], pr = beat && beat.predict;
  if (!sheet || !pr || !Array.isArray(pr.results)) return;
  sheet.innerHTML =
    '<div class="qs-in" tabindex="-1"><header><h2 id="qs-h">What each choice does</h2><button type="button" class="mb-x qs-x">Close</button></header><ol class="qs-rows">' +
    pr.results.map((t, k) => "<li" + (k === pr.answer ? ' class="right"' : "") + '><kbd aria-hidden="true">' + (k + 1) + '</kbd><div><p class="qs-o">' + rich(pr.options[k]) + (k === pr.answer ? ' <span class="qs-tag">The answer</span>' : "") + '</p><p class="qs-r">' + rich(t) + "</p></div></li>").join("") +
    "</ol></div>";
  if (!sheet.dataset.wired) {
    sheet.dataset.wired = "1";
    sheet.addEventListener("click", (e) => {
      if (e.target === sheet || e.target.closest(".qs-x")) UI.closeResults();
    });
    sheet.addEventListener("keydown", (e) => {
      if (e.key === "Escape") (e.preventDefault(), e.stopPropagation(), UI.closeResults());
      // the keyboard stays in the sheet: Close is its one control
      else if (e.key === "Tab") (e.preventDefault(), sheet.querySelector(".qs-x").focus({ preventScroll: true }));
    });
  }
  resultsFrom = from || null;
  sheet.hidden = false;
  if ($("hud")) $("hud").inert = true; // the page behind is out of reach of the keyboard and a screen reader
  sheet.querySelector(".qs-x").focus({ preventScroll: true });
};
UI.closeResults = function (quiet) {
  const sheet = $("qsheet");
  if (!sheet || sheet.hidden) return;
  sheet.hidden = true;
  sheet.replaceChildren();
  if ($("hud")) $("hud").inert = false;
  const el = resultsFrom;
  resultsFrom = null;
  if (quiet) return;
  (el && document.contains(el) && el.getClientRects().length ? el : $("b-next")).focus({ preventScroll: true });
};
window.addEventListener("resize", () => {
  if (resultsOpen() && innerWidth > 760) UI.closeResults();
  UI.placeQuestion();
});
// (D111) a question's card keeps to the room between its own top and the controls: on a short phone
// it scrolls inside (never under the buttons), and what is to be read next (the clue, then the why)
// is brought into view, moved no further than needed
UI.fitChoice = function () {
  const choice = $("choice");
  if (!choice || choice.hidden || choice.dataset.kind !== "predict" || (innerWidth <= 760 && document.body.classList.contains("station-lesson"))) {
    if (choice && choice.style.maxHeight) choice.style.maxHeight = "";
    if (choice && choice.dataset.more) choice.dataset.more = "";
    return;
  }
  const ctl = $("controls"), cr = ctl ? ctl.getBoundingClientRect() : null;
  const box = choice.getBoundingClientRect(), top = box.top;
  // a phone: the controls lie under the card. A wide screen: the window's bottom, less a margin, or
  // the narration's top while it shows under the card (it gives its place to the clue and the why)
  let floor = window.innerHeight - 16;
  if (cr && cr.height && window.innerWidth <= 760) floor = cr.top - 8;
  else {
    const notes = $("notes"), note = $("note");
    const one = notes && notes.classList.contains("has-more") && !notes.classList.contains("more-open") && note ? note.querySelector(".n-one") : null;
    const nr = notes && note && getComputedStyle(notes).visibility !== "hidden" ? (one || note).getBoundingClientRect() : null;
    if (nr && nr.height > 1 && nr.left < box.right && nr.right > box.left) floor = Math.min(floor, nr.top - 12);
  }
  // (D112) a card that holds its height (its clue or why stands above its choices) grows no further
  const hold = parseFloat(choice.dataset.hold) || Infinity;
  const max = Math.max(160, Math.floor(Math.min(floor - top, hold))) + "px";
  if (choice.style.maxHeight !== max) choice.style.maxHeight = max;
  // an edge with more of the card beyond it fades, so a card that scrolls never looks cut off
  const y = choice.scrollTop, more = choice.scrollHeight - choice.clientHeight;
  const m = more > 1 ? (y > 2 ? "t" : "") + (y < more - 2 ? "b" : "") : "";
  if ((choice.dataset.more || "") !== m) choice.dataset.more = m;
};
// (D112) clear of the fade at the card's edge (28px, style.css): it stopped 6px inside the edge, so
// the last line of a clue or a why stood under the fade
function bringChoice(el) {
  const pane = $("choice");
  if (!pane || !el || pane.scrollHeight <= pane.clientHeight + 1) return;
  const pr = pane.getBoundingClientRect(), r = el.getBoundingClientRect();
  if (r.bottom > pr.bottom - 30) pane.scrollTop += r.bottom - pr.bottom + 30;
  else if (r.top < pr.top + 30) pane.scrollTop += r.top - pr.top - 30;
}

UI.showPick = function (sc, b, i, o) {
  const beat = sc.beats[b];
  const revealed = !!(o && o.revealed);
  // the last step's question: once answered, its control reads "Start again"
  const nb = $("b-next");
  if (UI.atEnd() && D.current() === sc && D.state.beat === b && nb && nb.dataset.end !== "1") setTimeout(() => UI.show(sc, b, { instant: true }), 0);
  // the explanation takes the narration's place, so the two never collide
  const choice = $("choice");
  const held = choice.contains(document.activeElement); // (D187) the keyboard was in the card before its choices closed
  const was = whyPlace(choice); // (D112) before anything changes: the "Your turn" tag goes with the answer
  document.body.classList.add("picked");
  document.body.classList.remove("asking", "clued");
  const btns = choice.querySelectorAll("button[data-pick]");
  // (D111) every choice stays where it stood, readable: the right one green, each one that was
  // missed (the first miss, struck when the clue came, and a second) red. None is taken away
  const key = sc.id + "." + b, S = D.state;
  const first = S.clued && S.clued[key] != null ? S.clued[key] : null;
  // "Show the answer" after the clue: the learner asked to be told, so the why stands under "The
  // answer" in the track ink, as when Next gave it; the choice they missed stays struck
  const told = revealed || !!(S.told && S.told[key]);
  // (D139) your own ticket's decision: no right and no wrong marks. The choice made is blue (yours), the
  // why says what happens next, in the track ink; Next's answer stands under "Shown for you"
  if (Array.isArray(beat.predict.whatIf)) {
    delete choice.dataset.whatif;
    const list = choice.querySelector("ol");
    if (list) list.hidden = false;
    btns.forEach((btn, k) => {
      btn.disabled = true;
      btn.classList.remove("right", "wrong", "picked");
      btn.classList.toggle("mine", k === i);
    });
    const w = choice.querySelector(".why");
    w.innerHTML = (revealed ? '<b class="lbl">Shown for you</b>' : "") + rich(beat.predict.why || "");
    w.className = "why told";
    w.hidden = false;
    choice.dataset.revealed = revealed ? "1" : "0";
    if (D.kit && D.kit._labelsDirty) D.kit._labelsDirty();
    settleWhy(choice, was, !!(o && o.back));
    return;
  }
  const missed = [];
  btns.forEach((btn, k) => {
    btn.disabled = true;
    btn.classList.toggle("right", k === beat.predict.answer);
    btn.classList.toggle("wrong", !revealed && (k === i || k === first) && k !== beat.predict.answer);
    btn.classList.toggle("picked", !revealed && k === i);
    // (D187) for a phone's folds: a choice nobody touched, and a choice that was missed
    const li = btn.closest("li"), miss = btn.classList.contains("wrong");
    if (li) (li.classList.toggle("q-rest", k !== beat.predict.answer && !miss && k !== i), li.classList.toggle("q-missed", miss));
    if (miss) missed.push(k);
  });
  // the misses in the order they were made: the first (struck when the clue came), then the last pick
  if (missed.length === 2 && first !== null && missed[0] !== first) missed.reverse();
  delete choice.dataset.all;
  const why = choice.querySelector(".why");
  // answered by Next (nobody picked): the right one is marked and the why stands under "The
  // answer", never "Not quite" (ROUND8-INTERACTION section 5)
  // (D111) a last pick that missed names the answer, as a card's question does ("The answer: ...")
  why.innerHTML = (told ? '<b class="lbl">The answer</b>' : i === beat.predict.answer ? "<b>Right.</b> " : "<b>The answer: " + rich(beat.predict.options[beat.predict.answer]) + ".</b> ") + (!told && beat.predict.wrong?.[i] ? rich(beat.predict.wrong[i]) + " " : "") + rich(beat.predict.why || "");
  // (D82) an encounter costs nothing: a wrong pick can see the moment again, its choices open (no count
  // of tries, nothing kept against the learner); the right answer only explains
  if (beat.encounter && !revealed && i !== beat.predict.answer)
    why.insertAdjacentHTML("beforeend", ' <button type="button" class="retry" data-retry="1">See it again</button>');
  // (D160) predict.see: a quiet link under the why, once answered, to the row of How Spacelift runs your change
  // that says the whole of it (merge.0: what starts a run). Never before the answer: the row would give it away
  if (beat.predict.see && UI.runRowMet && UI.runRowMet(beat.predict.see))
    why.insertAdjacentHTML("beforeend", ' <button type="button" class="res-go see-go" data-book="how spacelift runs your change" data-sr="' + esc(beat.predict.see) + '">See how Spacelift runs it</button>');
  // (D187) where a small phone folds a missed choice's row away, the coach's line says which it was
  if (missed.length) {
    const said = (k) => "“" + rich(beat.predict.options[k]) + "”";
    const lbl = why.querySelector("b.lbl");
    const say = '<span class="q-miss">' + (missed.length === 2 ? "You tried " + said(missed[0]) + ", then " + said(missed[1]) + "." : (i === beat.predict.answer ? "You tried " + said(missed[0]) + ", then got it right." : "You picked " + said(missed[0]) + ".")) + " </span>";
    if (lbl) lbl.insertAdjacentHTML("afterend", say);
    else why.insertAdjacentHTML("afterbegin", say);
  }
  // a question with no list of what each choice does keeps a way back to every choice
  if (!Array.isArray(beat.predict.results) && choice.querySelector("li.q-rest, li.q-missed"))
    why.insertAdjacentHTML("beforeend", ' <button type="button" class="retry q-all" data-all="1">Show all choices</button>');
  why.hidden = false;
  // (D144) what each choice does, by the choices' numbers, the right one's number green: under the
  // why, never before the answer (as second lines they would give it away)
  const res = choice.querySelector(".pq-res");
  if (res && Array.isArray(beat.predict.results)) {
    res.innerHTML = beat.predict.results.map((t, k) => '<li' + (k === beat.predict.answer ? ' class="right"' : "") + '><kbd aria-hidden="true">' + (k + 1) + "</kbd><span>" + rich(t) + "</span></li>").join("");
    res.setAttribute("aria-label", "What each choice does");
    res.tabIndex = -1;
    res.hidden = false;
    // a quiet link at the why's end names the list and brings it into view: on a short phone it stands
    // under the choices, below the card's edge (as D142's "↓ Keep practising" line on the final card)
    why.insertAdjacentHTML("beforeend", ' <button type="button" class="res-go" data-res="1"><span class="res-down" aria-hidden="true">↓ </span>What each choice does</button>');
  }
  choice.dataset.revealed = revealed ? "1" : "0";
  UI.setFace(i === beat.predict.answer ? "right" : "answer");
  if (D.kit && D.kit._labelsDirty) D.kit._labelsDirty();
  why.className = "why " + (told ? "told" : i === beat.predict.answer ? "pass" : "fail");
  D.mentor.show(why,!told && i === beat.predict.answer ? "pass":"clue");
  settleWhy(choice, was, !!(o && o.back));
  // (D187) the keyboard was on a choice that a phone has folded away: it goes to the coach's line
  const act = document.activeElement;
  if (!(o && o.back) && held && phoneQuestion() && (!act || act === document.body || act.disabled || !act.getClientRects().length)) (why.tabIndex = -1), why.focus({ preventScroll: true });
};

// the guide's portrait (Daily Drill's hzFace): blindfolded for the question, then right or the answer
UI.setFace = function (mood) {
  const slot = document.querySelector("#choice .face");
  if (!slot || !D.guideFace) return;
  slot.replaceChildren(D.guideFace(mood));
  slot.dataset.mood = mood;
};

UI.ready = function () {
  const l = $("loading");
  if (l) l.hidden = true;
  document.documentElement.setAttribute("data-deck-ready", "1");
};

UI.noWebGL = function () {
  document.body.classList.add("no-webgl");
};

// =================================================================================================
// Version 7: the page teaches someone alone with the link (design/ROUND8-INTERACTION.md, D39 to
// D44; the contract is design/ROUND8-V7-PLAN.md 2.4). Cards, a move's chip, the ⊕ names and their
// peek, the coach mark, Next breathing, minutes, and what the tools measure of them.
// =================================================================================================

const cardRich = (s) => rich(s).replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>");
const plain = (s) => String(s == null ? "" : s).replace(/\*\*/g, "");
const CIRCLED = ["①", "②", "③", "④", "⑤"];
// (Version 12) the final card's line into Go deeper: its own words (card.deeper), its "about N
// minutes" computed from Go deeper's steps, as the mission card's is
const stops = (list) => {
  const n = list.reduce((k, o) => k + D.byId[o.scene].beats.filter((x) => x && !x.card).length, 0), m = Math.max(1, Math.round(list.reduce((k, o) => k + UI.minutes(o.from, o.to), 0)));
  return n + " steps · about " + m + " min";
};
// one of Mission complete's two ways on, as a button that says what it is and how long it takes
const way = (act, name, what, len, main) =>
  '<button type="button" data-act="' + act + '" class="cd-way' + (main ? " primary" : "") + '"><b>' + name + "</b><span>" + rich(what || "") + "</span><small>" + len + "</small></button>";
// (D61) the final card's way on to practice: words.json's drill.link, put in by the build (empty:
// no link). Daily Drill's copy sets "./", its home, so a viewer who finished goes on to its open
// questions and tutor in the same tab.
const DRILL_LINK = "__DECK_DRILL_LINK__";
// (D141) "Practise in Daily Drill" only where the Daily Drill app is really beside the deck: its server
// answers GET ./api/health with JSON whose "deck" is true (the page that serves the deck). (D142) Any other
// answer, or none, leaves the row out, wherever the page is hosted (the deck's own container answers 404;
// the published page, served by a host that is not Daily Drill's, gets no such JSON); a page opened as a
// file does not ask. So the row shows only once that answer comes (it led nowhere elsewhere). Asked
// quietly; until then the final card says what comes next, your team's reference
const DRILL = { here: false };
function probeDrill() {
  // (a still picture, ?still=..., never asks: UI.init runs before boot marks the page still)
  if (!DRILL_LINK || D.state.still || /[?&]still=/.test(location.search) || typeof fetch !== "function" || !/^https?:$/.test(location.protocol)) return;
  // Answers are saved only once this has answered (35-feedback.js), and a server whose database was asleep can take a
  // while: a slow or failing one is asked again, a few times. No answer at all (another host, no connection): once more
  const ask = (n) => {
    const again = (most, wait) => n < most && setTimeout(() => ask(n + 1), wait);
    const ctl = typeof AbortController === "function" ? new AbortController() : null;
    const t = setTimeout(() => ctl && ctl.abort(), 20000);
    fetch("./api/health", { cache: "no-store", credentials: "same-origin", headers: { accept: "application/json" }, signal: ctl ? ctl.signal : undefined })
      .then((r) => (r && r.status >= 500 ? void again(3, 4000 * (n + 1)) : r && r.ok ? r.json().catch(() => null) : null))
      .then((j) => {
        clearTimeout(t);
        if (UI.feedbackConnect) UI.feedbackConnect(j); // are answers and thumbs saved here?
        if (!j || j.deck !== true) return;
        DRILL.here = true;
        if (practiceOpen()) fillPracticeHome(null);
        const sc = D.current && D.order ? D.current() : null;
        if (sc && cardKind() === "final") UI.refreshCard(sc, D.state.beat);
      })
      .catch(() => {
        clearTimeout(t);
        again(ctl && ctl.signal.aborted ? 3 : 1, 4000 * (n + 1));
      });
  };
  try {
    ask(0);
  } catch (e) {}
}
UI.drillHere = () => DRILL.here; // for tools/walk.mjs
// (D141) the return card of someone who finished: the saved place is Mission complete or past it (Go deeper)
function finishedReturn() {
  const f = UI.finalStep && UI.finalStep(), sc = f && D.byId[f.id];
  if (!sc || !UI.resumeAt) return false;
  return !!UI.resumeIn || UI.resumeAt >= UI.stepNumber(sc, f.beat) || !!(D.state.learned && D.state.learned[f.id + "." + f.beat]);
}
const SAVE_GLYPH = '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><path d="M4 2.5h8v11l-4-3-4 3z"/></svg>';
const CHECK = '<svg viewBox="0 0 12 12" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 6.6l2.7 2.7L10 3.2"/></svg>';
UI.beat = () => beatOf(); // (D90) the tour asks what the step is
const beatOf = () => {
  const sc = D.current && D.order ? D.current() : null;
  return sc && sc.act !== "detail" ? sc.beats[D.state.beat] || null : null;
};
const keyOf = () => D.current().id + "." + D.state.beat;
const isPhone = () => (D.world && D.world.NARROW_MAX ? !!D.world.narrow : window.innerWidth <= 760);

// ---- minutes (ROUND8-INTERACTION 6.3): computed, so the cards and the drawer stay true ----
// UI.minutes(from, to): the minutes the story's steps from..to take (indexes from 0), unrounded
UI.minutes = (from, to) => (D.minutes ? D.minutes(D.story, from, to) : 0);
// (D179: the chapter cards' "about 2.5 min" is gone; Go deeper's card and Mission complete's line round to the minute)
// the current step's place in the whole story, from 0
UI.stepIndex = () => {
  const sc = D.current();
  return sc && sc.act !== "detail" ? UI.stepNumber(sc, D.state.beat) - 1 : -1;
};
// UI.goalInfo(): the goals as the drawer and the rings say them: [{ n, short, long, learned,
// state: "not started" | "k of N steps" | "reached", reached, started, card, at }]
UI.goalInfo = function () {
  const gl = DECK.gl;
  if (!gl) return [];
  const i = UI.stepIndex();
  return gl.goals.map((g) => {
    const reached = !!g.reached && (i > g.reached.index || (i === g.reached.index && D.strip && D.strip.goalOn && D.strip.goalOn(g.n)));
    const started = !!g.card && i >= g.card.index;
    const k = started && g.card ? Math.min(g.steps, i - g.card.index) : 0;
    return { n: g.n, short: g.short, long: g.long, learned: g.learned, reached, started, card: g.card, state: reached ? "reached" : started ? k + " of " + g.steps + " steps" : "not started" };
  });
};

// (D80) the route bar's ticks: a stop whose district is fully learned (D.lit) carries a small tick
UI.districtsLit = function () {
  const p3 = $("path3");
  if (!p3 || !D.lit) return;
  for (const li of p3.querySelectorAll("li[data-d]")) {
    const done = D.lit(li.dataset.d) >= 1;
    li.classList.toggle("learned", done);
    const sr = li.querySelector(".p3s");
    if (sr) sr.textContent = done ? " (learned)" : "";
  }
};

// ---- the cards (the mission, a chapter, the final card): steps of their own ----
function buildCard() {
  const el = $("card");
  if (!el) return;
  el.addEventListener("click", (e) => {
    // (D141) a row of Keep practising (the final card): its item, from here
    const pr = e.target.closest("button[data-practice]");
    if (pr) return void UI.practiceGo(pr.dataset.practice, pr);
    const b = e.target.closest("button[data-act]");
    if (!b) return;
    const act = b.dataset.act;
    if (act === "practice") return void UI.openPracticeHome(b); // (D141) the return card's Keep practising
    // (D133) Start on the mission card begins the deck: a look-up that came here is over, its place saved again
    // Practice finished: the one primary goes on to chapter 1; replay is its own link
    // A shift left part way (a replay that was exited too) resumes first: the card says "Resume your first shift"
    if (act === "start") return void (D.lookup && D.lookup.end(), !D.shift.begun() && D.chapters?.practised?.() ? D.nav.next() : D.shift.open());
    if (act === "shift-again") return void (D.lookup && D.lookup.end(), D.shift.open());
    // Mission complete's two ways on, by the stop they open (never by its place in the order)
    if (act === "nextlevel") return void openOptional((s) => s.level === "next");
    if (act === "deeper") return void openOptional((s) => s.level !== "next");
    if (act === "resume") return void D.nav.resume();
    if (act === "night-watch") return D.nightWatch.open(b);
    if (act === "first-train") return D.firstTrain.open(b);
    if (act === "chapters") return D.chapters.open();
    // (D134) a chapter card's or the final card's way back, on a look-up
    if (act === "lookback") return void (D.lookup && D.lookup.back());
    if (act === "skipcheck") return void (UI.checkNext && UI.checkNext());
    if (act === "warm" || act === "warmback") {
      UI.warmOpen = act === "warm";
      if (D.current && D.current()) UI.refreshCard(D.current(), D.state.beat);
      const f = $("card").querySelector(UI.warmOpen ? ".ck-q" : 'button[data-act="warm"]');
      if (f) f.focus({ preventScroll: true });
      return;
    }
    if (act === "over") {
      if (D.store) D.store.forget();
      if (UI.checksForget) UI.checksForget();
      UI.resumeAt = 0;
      if (D.lookup) D.lookup.end(); // (D133)
      return void D.nav.next();
    }
    // (D104) Space or Enter on Go on (a click with no pointer: detail 0) while the card's check is
    // untouched: its first question first, as the deck's own keys do; a tap on Go on goes on
    if (act === "next") return void (e.detail === 0 && UI.checkOffer && UI.checkOffer() ? 0 : D.nav.next());
    // (D102) the tour, chosen: it opens on the first story step once that has settled
    if (act === "tourgo") return void (UI.tour && UI.tour.queue(), D.nav.next());
    if (act === "again") return void UI.askRestart(b);
    if (act === "checklist") return void (UI.openTermAt && UI.openTermAt("checklist for a change", b));
    if (act === "back") return void UI.backToFinal();
    // (D142) the final card's line to Keep practising: its block brought to the top of the card, the
    // keyboard on its first row
    if (act === "keepjump") return void keepJump();
    if (act === "goal") {
      const g = DECK.gl && DECK.gl.goals[parseInt(b.dataset.goal, 10) - 1];
      if (g && g.card) D.nav.goto(g.card.scene, g.card.beat);
    }
  });
}
const cardKind = () => {
  const el = $("card");
  return el && !el.hidden ? el.dataset.kind || "" : "";
};
UI.cardKind = cardKind;
// (D179) a goal's chapter by its card's own title ("From a file to a warehouse"); its long line where it has no card
const chapterTitle = (g) => {
  const at = g && g.card, sc = at && D.byId[at.scene], c = sc && sc.beats[at.beat] && sc.beats[at.beat].card;
  return (c && c.title) || (g && g.long) || "";
};
// the header's small ring (the chapter's goal)
const ringGlyph = (n) =>
  '<svg class="cd-ring" viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" stroke-width="2"/><text x="10" y="13.6" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">' + n + "</text></svg>";
function cardHtml(c, sc, b) {
  const gl = DECK.gl, goals = gl ? gl.goals : (D.goals && D.goals.list) || [];
  const btn = (act, words, primary, extra) => '<button type="button" data-act="' + act + '"' + (primary ? ' class="primary"' : "") + (extra || "") + ">" + words + "</button>";
  // (D80) a save point: one calm line on a chapter card and the final card, above the buttons. It
  // says the place is saved only when this browser can keep it. (D134) On a look-up nothing is saved, so
  // no line says it is: with a place kept, the line is the way back to it, in the words the steps' own
  // way back uses (one tap goes there, as Pick up does from the mission card); with none (a fresh
  // browser), no line: the place is saved once the learner goes on
  const look = D.lookup && D.lookup.on();
  const savePoint = () => {
    if (look) {
      const [lid, lb] = String(look.at || "").split("."), where = D.byId[lid] ? UI.stepLabel(D.byId[lid], parseInt(lb, 10) || 0) : "";
      return where ? '<p class="cd-save cd-backline"><button type="button" data-act="lookback" class="cd-back"><span class="lb-arrow" aria-hidden="true">↩</span><span>Back to your place, ' + esc(where) + "</span></button></p>" : "";
    }
    return '<p class="cd-save">' + SAVE_GLYPH + "<span>" + (D.store && D.store.works && D.store.works() ? "A good place to stop. Your place is saved." : "A good place to stop.") + "</span></p>";
  };
  if (c.kind === "mission") {
    const resume = UI.resumeAt > 1;
    // In the illustrated build, introduce the short simulation the Start button actually opens.
    // A returning learner continues with the chapter and saved ticket from the course.
    if (!resume && $("shiftRooms")) c = {
      ...c, title: "After the last train",
      rows: [
        "The rail team finished its report 15 minutes ago. **Why are we still paying for the computer?**",
        "Take your first shift: change one timer, catch a risky change and check the result.",
      ],
      lead: "**After your first shift, two chapters:**", after: "",
      how: "About 4 minutes · 6 stops · No coding needed",
    };
    // (D124) the warm-up is one tap away, never under the card's fold: a quiet link under "Pick up"
    // opens it in the card's whole space, with Pick up still the one button and a way back
    const warm = resume && UI.checkForCard ? UI.checkForCard(c, sc, b).html : "";
    // (D179) the place by its chapter's count, as the top line says it: "Pick up at step 4 of chapter 2"
    const where = UI.resumeLabel || "step " + UI.resumeAt;
    const pick = btn("resume", UI.resumeIn ? "Pick up in " + esc(UI.resumeIn) : (where === "your own ticket" ? "Pick up in " : "Pick up at ") + esc(where), true);
    // (D137) "Your answer isn't kept or scored": it said "Nothing is kept", while the answer lights its
    // kind's role (D136), which is kept
    if (warm && UI.warmOpen)
      return (
        '<div class="cd-scroll is-resume is-warm"><p class="cd-warmhead">Optional: a warm-up question from last time. Your answer isn’t kept or scored.</p>' + warm + "</div>" +
        '<div class="cd-btns">' + pick + '<button type="button" data-act="warmback" class="cd-link">Back to your mission</button></div>'
      );
    return (
      '<div class="cd-scroll' + (resume ? " is-resume" : "") + '">' +
      // (D80) a returning viewer: where they were, before anything else
      (resume && UI.placeMoved ? '<p class="cd-lasttime">The course has a new order. Adding an option is now the next level, at the end. Your answers are kept.</p>' : resume && UI.lastTime ? '<p class="cd-lasttime"><b>Last time:</b> ' + rich(UI.lastTime) + "</p>" : "") +
      '<p class="cd-head">' + esc(plain(c.header || "YOUR MISSION")) + "</p>" +
      '<h2 class="cd-title">' + cardRich(plain(c.title || "")) + "</h2>" +
      (Array.isArray(c.rows) ? c.rows.map((r) => '<p class="cd-row">' + cardRich(r) + "</p>").join("") : "") +
      (c.lead ? '<p class="cd-lead">' + cardRich(plain(c.lead)) + "</p>" : "") +
      // (D179, the opening plan's E4) the journey: the three chapters by their cards' own titles (one name each,
      // STORY.md rule 4), each with its ring's glyph, so the rings at the top right are named once; the lessons wait
      // for their chapters (the final card keeps them). The markup stays li[data-goal]: the lines still fly into the
      // rings when the card gives way (showCard)
      (goals.length ? '<ol class="cd-goals">' + goals.map((g) => '<li data-goal="' + g.n + '"><b class="cd-n">' + CIRCLED[g.n - 1] + "</b><span>" + rich(chapterTitle(g)) + "</span></li>").join("") + "</ol>" : "") +
      // (D179) what comes after the journey, on its own line ("After them, you take a ticket of your own.")
      (c.after ? '<p class="cd-row cd-after">' + cardRich(c.after) + "</p>" : "") +
      // (D123) no total time: where saving works, the line says the learner may stop at any step. (D179, E4) The
      // "how" row is gone: Next shows its word (E3), a move's chip names its line, and the coach mark says what ⊕ is
      (!resume && D.store && D.store.works && D.store.works() ? '<p class="cd-how cd-place"><span class="cd-stop">Stop whenever you like. Your place is saved on this device.</span>' + (UI.feedbackNote ? UI.feedbackNote() : "") + (c.how ? " " + cardRich(c.how) : "") + "</p>" : c.how ? '<p class="cd-how">' + cardRich(c.how) + "</p>" : "") +
      "</div>" +
      '<div class="cd-btns">' +
      // (D141) a learner who finished: Keep practising, next to Start from the beginning (one tap to Practice)
      (resume ? pick + (warm ? '<button type="button" data-act="warm" class="cd-link">Try a warm-up question (optional)</button>' : "") + (finishedReturn() ? '<button type="button" data-act="practice" class="cd-keep">Keep practising</button>' : "") + '<button type="button" data-act="over" class="cd-link">Start from the beginning</button>' : $("shiftRooms")
        ? (D.chapters?.practised?.() && !D.shift.begun()
            ? btn("start", "Go on to chapter 1", true) + '<button type="button" data-act="shift-again" class="cd-link">Practise again</button>'
            : btn("start", D.shift.begun() ? "Resume your first shift" : "Start your first shift", true) + '<button type="button" data-act="next" class="cd-link">I know the basics</button>')
        : btn("start", esc(plain(c.button || "Start")), true)) +
      (D.chapters?.enabled() ? '<button type="button" class="cd-link" data-act="chapters">Chapter map &amp; games</button>' : "") +
      "</div>"
    );
  }
  // (D139) your own ticket's card: drawn as a chapter's title card (its look: k-chapter), headed "A ticket of
  // your own", with "Last chapter:", the ask (who and why now, then what), what is different this time, and
  // Trace the change's line, its opening task. One primary, Go on. No length or minutes: nothing is timed
  if (c.kind === "ticket")
    return (
      '<div class="cd-scroll">' +
      '<p class="cd-head"><span>A TICKET OF YOUR OWN</span></p>' +
      (c.recap ? '<p class="cd-lastch"><i class="cd-tick">' + CHECK + '</i><span><b>Last chapter:</b> ' + rich(c.recap) + "</span></p>" : "") +
      '<h2 class="cd-title">' + cardRich(plain(c.title || "")) + "</h2>" +
      (c.youll ? '<p class="cd-youll">' + (c.quest ? '<b class="cd-quest is-aside">' + esc(c.quest) + "</b> " : "") + cardRich(c.youll) + "</p>" : "") +
      (c.ask ? '<p class="cd-youll cd-ask">' + cardRich(c.ask) + "</p>" : "") +
      (c.how ? '<p class="cd-youll cd-tkhow">' + cardRich(c.how) + "</p>" : "") +
      (UI.checkForCard ? UI.checkForCard(c, sc, b).html : "") +
      "</div>" +
      '<div class="cd-btns">' + btn("next", "Go on", true) + savePoint() + "</div>"
    );
  if (c.kind === "chapter" && c.optional) {
    // (Version 12, D51 point 3) Go deeper's own card: optional, no goal; Go on, or back to Mission complete
    const run = UI.runOf(sc), stops = gl && gl.optional ? gl.optional.filter((x) => run.some((s) => s.id === x.scene)) : [];
    // (counted as the top line counts it, the steps after this card: D179, "Step 1 of 7"; timed as Mission
    // complete's line times it. Its minutes stay until the owner asks: the opening plan's decision 3)
    const nOpt = run.reduce((n, s) => n + s.beats.filter((x) => x && !x.card).length, 0);
    const len = stops.length && nOpt > 1 ? nOpt + " steps · about " + Math.max(1, Math.round(UI.minutes(stops[0].from, stops[stops.length - 1].to))) + " min" : "";
    return (
      '<div class="cd-scroll">' +
      '<p class="cd-head"><span>' + esc(plain(c.header || "OPTIONAL")) + "</span></p>" +
      '<h2 class="cd-title">' + cardRich(plain(c.title || "")) + "</h2>" +
      (c.youll ? '<p class="cd-youll">' + cardRich(c.youll) + "</p>" : "") +
      (len ? '<p class="cd-len">' + esc(len) + "</p>" : "") +
      "</div>" +
      '<div class="cd-btns">' + btn("next", "Go on", true) + (UI.finalStep() ? btn("back", "Back to Mission complete", false) : "") + "</div>"
    );
  }
  // (D180, the opening plan's E6 and section 5) a chapter card that asks the last chapter's questions (job.0) faces two
  // ways, so it has two moments, in the order of time: first the look-back, while its check is neither done nor skipped
  // (moment 1: the questions, one at a time, with the questions' mode under the first one's choices, and nothing between
  // the learner and the question), then the chapter's start (moment 2). Next, Skip and the last question's "Go on to
  // chapter 2" show moment 2 (33-check.js); nothing on moment 1 goes past it to the chapter's first step
  if (c.kind === "chapter" && c.goal > 1 && UI.lookBackOpen && UI.lookBackOpen(sc, b)) {
    const was = c.goal - 1;
    return (
      '<div class="cd-scroll is-look cd-review" data-moment="1">' +
      '<p class="cd-head">' + ringGlyph(was) + '<i class="cd-tick">' + CHECK + "</i><span>Chapter " + was + " review</span></p>" +
      (c.lookIntro && !$("shiftRooms") ? '<p class="cd-lookin">' + cardRich(c.lookIntro) + "</p>" : "") +
      (UI.checkForCard ? UI.checkForCard(c, sc, b).html : "") +
      "</div>" +
      // (on a look-up, the way back to the learner's place, as every chapter card has; no Go on: the question is the task)
      (look && look.at ? '<div class="cd-btns">' + savePoint() + "</div>" : "")
    );
  }
  if (c.kind === "chapter") {
    const g = goals[c.goal - 1], prev = goals[c.goal - 2];
    const route = D.chapters?.enabled() && g && c.goal <= 2;
    const previous = route && prev && D.chapters.progress(c.goal - 1);
    const finished = previous && previous.count === previous.total;
    // (D179, the opening plan's decision 3) "15 steps", no minutes: the figure was a fluent reader's, and a time
    // that is wrong for the learner would make her feel slow; the steps give the chapter's size
    const len = g && g.card && g.reached ? g.steps + " steps" : "";
    return (
      '<div class="cd-scroll"' + (c.goal > 1 && sc.beats[b] && sc.beats[b].lookBack ? ' data-moment="2"' : "") + ">" +
      '<p class="cd-head">' + ringGlyph(c.goal) + "<span>CHAPTER " + c.goal + " OF " + Math.max(goals.length, c.goal) + "</span>" +
      (route ? '<span class="chapter-size">' + esc(len) + '</span>' : "") +
      "</p>" +
      // (D131) orientation at the boundary: what the last chapter did, in one line ("Last chapter:", the
      // card's `recap`), then the new chapter's title and its quest, then any check. It stands at every
      // size, a phone with a check too (the Done row it replaces gave way there, D108); the lessons
      // themselves stay on the final card and in the drawer
      (prev && c.recap ? '<p class="cd-lastch' + (finished ? ' earned' : '') + '">' +
        (finished || !route ? '<i class="cd-tick">' + CHECK + '</i>' : "") +
        (finished ? '<span><b>Chapter ' + (c.goal - 1) + ' complete.</b> ' + rich(c.recap[0].toUpperCase() + c.recap.slice(1)) :
          '<span><b>Last chapter:</b> ' + rich(c.recap)) + '</span></p>' : "") +
      // (review N1) the new chapter's title and purpose first, so a phone shows them above the
      // fold; then its Check yourself under that
      '<h2 class="cd-title">' + cardRich(plain(c.title || "")) + "</h2>" +
      // (D132) the quest's label is the page's, as the header is (Deck.questLabel, 05-model.js): the main
      // quest's ticket in the blue of what is next, numbered by the goal; any other label (chapter 3's
      // week on call, which is no ticket) in the card's own ink, quieter
      (c.youll ? '<p class="cd-youll">' + (D.questLabel && D.questLabel(c) ? '<b class="cd-quest' + (c.quest === true ? "" : " is-aside") + '">' + esc(D.questLabel(c)) + "</b> " : "") + cardRich(c.youll) + "</p>" : "") +
      (route ? D.chapters.opening(c.goal) : len ? '<p class="cd-len">' + esc(len) + "</p>" : "") +
      // (the optional game's station ticket, under the chapter's steps: its own panel, apart from the one primary)
      (route && !look && (c.goal === 1 || c.goal === 2) ? D.chapters.ticket(c.goal === 1 ? "first-train" : "night-watch", "data-act") : "") +
      // (D102) chapter 1's card: the questions' mode, chosen before the first question (also under "?")
      // (D179, E7) where the step says: modeSwitch "card" draws it here; "check" under the card's first question's
      // choices (33-check.js), where the choice first matters (the opening plan moves it to job.0's look-back)
      (sc.beats[b] && sc.beats[b].modeSwitch === "card" ? '<div class="cd-setup">' + UI.modeSwitch("card") + "</div>" : "") +
      // (Version 8, D47) the closing chapter's Check yourself, under its lesson
      (UI.checkForCard ? UI.checkForCard(c, sc, b).html : "") +
      "</div>" +
      // (the save point stands beside Go on: no extra height on a phone's card)
      // (chapter 1's card is the deck's second step: no stop is due there yet. (D141) On a look-up it has the
      // way back, as every chapter card has: Review a chapter opens chapter 1 there. (D142) And no tour there:
      // a look-up reads a step again, it never starts the tour; the way back gets the room, its own row on a
      // phone, where the three squeezed it to a sliver)
      '<div class="cd-btns">' + btn("next", route && !look ? "Start chapter " + c.goal : "Go on", true) +
      (c.goal === 1 && UI.tour && !look ? '<button type="button" data-act="tourgo">' + (route ? "With a short tour" : "Go on with a short tour") + '</button>' : "") + (c.goal > 1 || (look && look.at) ? savePoint() : "") + "</div>"
    );
  }
  // the final card: (Version 8, D47) chapter 3's Check yourself and the final check first, in the
  // goals' rows' place; the rows, and the score under them, once the block is done or skipped
  // Mission complete has three moments: the celebration, the last questions, then what to do next. Once the
  // questions are answered or skipped the card opens on the last one
  const ck = UI.checkForCard ? UI.checkForCard(c, sc, b) : { html: "", gate: false, score: "", after: "" };
  if (!ck.gate) UI.finalAsked = true;
  if (UI.finalAtStart(sc, b)) {
    const own = D.practiceMine ? D.practiceMine("ticket") : { mine: 0, total: 0 };
    return (
      '<div class="cd-scroll" data-moment="1"><h2 class="cd-title">' + cardRich(plain(c.title || "Mission complete.")) + "</h2>" +
      '<p class="cd-youll">' + cardRich(own.mine * 2 < own.total ? c.watched : c.celebrate) + "</p>" +
      '<ol class="cd-goals done">' + goals.map((g) => '<li><i class="cd-tick">' + CHECK + "</i><span><b>" + rich(chapterTitle(g) || g.short) + "</b></span></li>").join("") + "</ol></div>" +
      '<div class="cd-btns">' + btn("next", "Answer the last " + UI.finalQuestions(sc, b), true) + '<button type="button" data-act="skipcheck" class="cd-link">Skip the questions</button></div>'
    );
  }
  if (ck.gate) {
    return '<div class="cd-scroll cd-review"><h2 class="cd-head"><span>Final review</span></h2>' + ck.html + "</div>";
  }
  const optional = (gl && gl.optional) || [], level = (o) => D.byId[o.scene].level === "next";
  const deeper = optional.find((o) => !level(o)) || null, upper = optional.find(level) || null;
  const first = D.firstTicket;
  return (
    '<div class="cd-scroll">' +
    // (no header line by default: the title says it, and the top line names the stop)
    (c.header ? '<p class="cd-head">' + esc(plain(c.header)) + "</p>" : "") +
    // (the keyboard starts at the title: nothing here is the one thing to do)
    '<h2 class="cd-title" tabindex="-1">' + cardRich(plain(c.title || "Mission complete.")) + "</h2>" +
    // (Version 12 review) the score first, so a phone shows it without scrolling
    (ck.score || "") +
    // the short list for a real first ticket (Deck.firstTicket), and the way to the codex's whole one
    (upper || deeper
      ? '<h3 class="cd-sub cd-bonus">Optional, when you like</h3><div class="cd-ways">' + (upper ? way("nextlevel", "Next level", c.nextLevel, stops(optional.filter(level)), true) : "") + (deeper ? way("deeper", "Go deeper", c.deeper, stops([deeper]), !upper) : "") + "</div>"
      : "") +
    (first ? '<details class="cd-list"><summary>' + rich(first.title) + ": " + first.rows.length + ' steps to take with you</summary><ol class="cd-first">' + first.rows.map((r) => "<li>" + rich(r) + "</li>").join("") + '</ol><p class="cd-row">' + rich(first.note) + '</p><p class="cd-row"><button type="button" data-act="checklist" class="cd-link">See the whole checklist</button></p></details>' : "") +
    (goals.length
      ? '<ol class="cd-goals done">' +
        // a phone shows each goal by its short name (its row opens the chapter); the lesson on a wide screen
        goals.map((g) => '<li><button type="button" data-act="goal" data-goal="' + g.n + '" aria-label="Review chapter ' + g.n + '"><i class="cd-tick">' + CHECK + "</i><span><b>" + rich(chapterTitle(g) || g.short) + '</b><span class="cd-learned"> · ' + rich(g.learned) + "</span></span></button></li>").join("") +
        "</ol>"
      : "") +
    // (D140) the last line says what comes next, your team's reference. (D141) Daily Drill's link, and the
    // quiet link into Training that ended this line, are rows of "Keep practising" now (Daily Drill's only
    // where its app answers beside the deck)
    (c.last ? '<p class="cd-last">' + cardRich(c.last) + ' <span class="cd-next">Next: ask your teammate for your team\'s reference, its own notes on these three repos.</span></p>' : "") +
    // (D130) Trace the change's line, past the final check: after the summary, which keeps its place
    (ck.after || "") +
    // (D141) Keep practising: Practice's items, each a 44px row with what it is for and its state
    keepPractisingHtml() +
    "</div>" +
    // (D142) Keep practising, named where the card always shows it: under its scrolling part, a quiet line
    // that brings the block up (it was only reached by scrolling past the summary, so a phone never showed
    // it). Not a button that competes with the one primary; once the block's heading is in sight it gives
    // way, keeping its room, so the card never moves (keepJumpSync)
    (homeItems().length ? '<p class="cd-jump"><button type="button" data-act="keepjump" class="cd-jumpbtn"><span aria-hidden="true">↓</span> Keep practising: ways to try it yourself</button></p>' : "") +
    savePoint() +
    // (D141) Review a chapter is a row of Keep practising now: its list opens each stop as a look-up
    '<div class="cd-btns">' + (upper || deeper ? '<button type="button" data-act="again" class="cd-link">Start again</button>' : btn("again", "Start again", true)) + "</div>"
  );
}
const openOptional = (test) => {
  const sc = D.story.find((s) => s.optional && test(s));
  if (sc) D.nav.goto(sc.id, 0);
};
// Mission complete's first moment, the celebration: until the learner asks for the questions, skips them, or has
// asked for them before (UI.finalSeen). A still picture shows it unless it asks for the questions (?check=)
UI.finalAtStart = function (sc, b) {
  const bt = sc && sc.beats && sc.beats[b];
  if (!bt || !bt.card || bt.card.kind !== "final" || UI.finalAsked) return false;
  if (D.state.still) return !/[?&]check=/.test(location.search);
  return !(UI.finalSeen && UI.finalSeen());
};
// Next (a tap, a key or a swipe) on the celebration asks for the questions: true when it did
UI.finalStart = function () {
  const sc = D.current(), b = D.state.beat;
  if (cardKind() !== "final" || !UI.finalAtStart(sc, b)) return false;
  UI.finalAsked = true;
  if (UI.finalSeenNow) UI.finalSeenNow();
  UI.refreshCard(sc, b);
  UI.say("Final review. " + UI.finalQuestions(sc, b) + ".");
  const q = document.querySelector("#card .ck-q");
  if (q) q.focus({ preventScroll: true });
  return true;
};
// (Version 8) draw the step's card again (a check was answered or skipped)
UI.refreshCard = function (sc, b) {
  const el = $("card");
  if (!el || el.hidden) return;
  const beat = sc.beats[b] || {};
  if (!beat.card) return;
  const sy = el.querySelector(".cd-scroll") ? el.querySelector(".cd-scroll").scrollTop : 0;
  const was = el.querySelector('.cd-scroll[data-moment="1"]');
  el.innerHTML = '<div class="cd-in">' + cardHtml(beat.card, sc, b) + "</div>";
  const sc2 = el.querySelector(".cd-scroll");
  // (D180) moment 1 gave way to moment 2: the chapter's start opens at its top, and the picture's queue builds from now
  // (05-place.js o.lookedBackFor); Take it, back to moment 1, keeps the place in the questions
  const moved = !!was !== !!el.querySelector('.cd-scroll[data-moment="1"]');
  if (was && moved && beat.card.kind === "chapter") UI.lookClosedAt = D.state.t;
  if (sc2) sc2.scrollTop = moved ? 0 : sy;
  // (D182) the dialog's name says which moment it shows ("Chapter 2" while it looked back on chapter 1), and a screen
  // reader hears the chapter's start when it comes (#say still held the check's offer)
  el.setAttribute("aria-label", cardLabel(beat.card, sc, b));
  if (was && moved && beat.card.kind === "final") UI.say("Mission complete. What to do next.");
  else if (was && moved) UI.say("Chapter " + beat.card.goal + " starts: " + plain(beat.card.title || "") + ".");
};
// (D182) a card's name for a screen reader: job.0's moment 1 is the last chapter's look-back
function cardLabel(c, sc, b) {
  if (c.kind === "chapter" && c.goal > 1 && UI.lookBackOpen && UI.lookBackOpen(sc, b)) return "Chapter " + (c.goal - 1) + " review";
  if (c.kind === "final" && !UI.finalAtStart(sc, b) && UI.checkForCard && UI.checkForCard(c, sc, b).gate) return "Final review";
  return c.kind === "mission" ? "Your mission" : c.kind === "final" ? "Mission complete" : c.kind === "ticket" ? "A ticket of your own" : c.optional ? plain(c.title || "Optional") : "Chapter " + c.goal;
}
// showCard(card, scene, step): put the step's card up, or take the last one down. Leaving the
// mission card forwards flies its three goal lines into the rings (FLIP, about 600 ms; a fade
// under reduced motion), so the rings visibly are the goals.
function showCard(c, sc, b, o) {
  const el = $("card");
  if (!el) return;
  const was = el.hidden ? "" : el.dataset.kind || "";
  // (deck 7 fix: the step after the mission card is itself a card, path.0's chapter card, so the
  // flight runs whenever the mission card gives way, to no card or to another kind)
  const fly = was === "mission" && (!c || c.kind !== "mission") && !D.state.still ? [...el.querySelectorAll(".cd-goals li")].map((li) => ({ n: +li.dataset.goal, r: li.getBoundingClientRect(), node: li.cloneNode(true) })) : null;
  document.body.classList.toggle("has-card", !!c);
  document.body.dataset.card = c ? c.kind : "";
  if (!c) {
    el.hidden = true;
    el.dataset.kind = "";
    el.replaceChildren();
    if (fly && fly.length) requestAnimationFrame(() => flyGoals(fly));
    return;
  }
  const key = sc.id + "." + b + ":" + (UI.resumeAt || 0);
  if (el._key !== key || el.hidden) {
    el._key = key;
    UI.warmOpen = false;
    UI.lookClosedAt = null; // (D180) a card entered: its picture plays with the step (o.lookedBackFor)
    el.dataset.kind = c.kind;
    // (D139) your own ticket's card has a chapter card's look
    el.className = "card k-" + c.kind + (c.kind === "ticket" ? " k-chapter" : "");
    el.setAttribute("aria-label", cardLabel(c, sc, b));
    el.innerHTML = '<div class="cd-in">' + cardHtml(c, sc, b) + "</div>";
    el.hidden = false;
    if (!o.instant) restart(el.firstChild);
    // (D110) a check already begun: its question on show is brought into view (33-check.js)
    if (UI.checkOpened) UI.checkOpened(sc, b);
  }
  if (fly && fly.length) requestAnimationFrame(() => flyGoals(fly));
  if (!D.state.still) {
    const first = el.querySelector(".cd-review .ck-q, .cd-btns button.primary, .cd-title[tabindex]");
    // (D104) never taken back from something in the card that got the keyboard meanwhile (a key
    // pressed before this frame: the check's first question)
    // (D130) nor from the Training panel, back over the card (Back to the check from a replay it asked for)
    // (D133) nor from the codex, open over the card ("#codex/<word>" opens it on the step that teaches it)
    if (first && document.activeElement !== first) requestAnimationFrame(() => !el.contains(document.activeElement) && !trainingOpen() && $("terms").hidden && first.focus({ preventScroll: true }));
  }
}
function flyGoals(list) {
  const rings = D.strip && D.strip.ringRects ? D.strip.ringRects() : [];
  if (!rings.length) return;
  const reduced = D.state.reduced;
  for (const it of list) {
    const to = rings[it.n - 1];
    if (!to) continue;
    const f = document.createElement("div");
    f.className = "cd-fly";
    f.append(...it.node.childNodes);
    f.style.left = it.r.left + "px";
    f.style.top = it.r.top + "px";
    f.style.width = it.r.width + "px";
    document.body.appendChild(f);
    const dx = to.l + (to.r - to.l) / 2 - (it.r.left + 12), dy = to.t + (to.b - to.t) / 2 - (it.r.top + it.r.height / 2);
    const anim = reduced
      ? f.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, easing: "ease-out", fill: "forwards" })
      : f.animate([{ transform: "none", opacity: 1 }, { transform: "translate(" + dx + "px," + dy + "px) scale(0.18)", opacity: 0.15 }], { duration: 600 + it.n * 60, easing: "cubic-bezier(0.5, 0, 0.2, 1)", fill: "forwards" });
    anim.onfinish = () => {
      f.remove();
      if (D.strip && D.strip.pulseRing) D.strip.pulseRing(it.n);
    };
  }
}

// ---- (D139) your own ticket: a clue only when asked for; a choice's what-if, and the way back ----
// PRACTICE.clued: the steps whose clue was asked for (this visit only: never kept, never counted)
const PRACTICE = { clued: Object.create(null) };
UI.practiceClue = function () {
  const sc = D.current(), b = beatOf();
  if (!sc || !sc.practice || !b || !b.doit) return;
  PRACTICE.clued[sc.id + "." + D.state.beat] = true;
  const box = document.querySelector("#choice .doit"), btn = box && box.querySelector(".dz-clue"), say = box && box.querySelector(".dz-cluetext");
  if (say) say.hidden = false;
  if (btn) btn.hidden = true;
  const miss = box && box.querySelector(".dz-miss"); // (D140) the clue answers what the miss line pointed to
  if (miss) miss.hidden = true;
  FR.tapKey = ""; // the control glows from now on (UI.beforeLayout)
  // the keyboard goes to the clue's words (a screen reader reads them), then on to the control
  if (say && !D.state.still) {
    say.setAttribute("tabindex", "-1");
    say.focus({ preventScroll: true });
  }
};
UI.practiceClued = (key) => !!PRACTICE.clued[key];
// (D140) a tap on the move's screen that misses its control. Nothing glows before a clue, so a miss met
// with silence could not be told from a page that does not work: one quiet line answers it, and A clue
// pulses once. Never a mark, never kept or counted. Only a tap that reaches the picture under a screen on
// show (the screens take no taps but their control's: the control, a ⊕ and every button keep their own)
UI.practiceMiss = function (e) {
  const sc = D.current && D.order ? D.current() : null, b = beatOf();
  if (!sc || !sc.practice || !b || !b.doit || b.card || D.state.still || D.didIt() !== null) return false;
  if (!e || !e.target) return false;
  const x = e.clientX, y = e.clientY;
  const onScreen = !!D.kit && D.kit._panels().some((P) => {
    const r = P.el.getBoundingClientRect();
    return r.width > 2 && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  });
  const box = document.querySelector("#choice .doit.is-practice"), line = box && box.querySelector(".dz-miss");
  if (!onScreen || !line) return false;
  // A plan can show the right thing on more than one line: its `#` line as well as the setting. Each one
  // makes the move. A line that only looks right says why it is not the one
  const on = (id) => D.kit._panels().some((P) => {
    const el = P.find(id), r = el && el.getBoundingClientRect();
    return !!r && r.width > 2 && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  });
  if (on(b.doit.target) && e.target.id !== "stage") return false; // the control answers its own tap
  if ((b.doit.also || []).some(on)) {
    tapMove();
    return true;
  }
  const why = Object.keys(b.doit.miss || {}).find(on);
  if (!why && e.target.closest(".tap-me")) return false; // in the room around the right line: its own tap
  const asked = !!PRACTICE.clued[sc.id + "." + D.state.beat];
  line.textContent = why ? b.doit.miss[why] : asked ? "That is not the one to tap. The clue says which." : "That is not the one to tap. A clue can help.";
  line.hidden = false;
  const btn = box.querySelector(".dz-clue");
  if (btn && !btn.hidden) {
    btn.classList.remove("nudge");
    void btn.offsetWidth; // (the pulse plays again on the next miss)
    btn.classList.add("nudge");
  }
  if (UI.fitChoice) UI.fitChoice();
  return true;
};
UI.practiceForget = function (id) {
  for (const k of Object.keys(PRACTICE.clued)) if (!id || k.split(".")[0] === id) delete PRACTICE.clued[k];
};
// a wrong choice on your own ticket's decision: the choices give way to what would have happened, in
// plain words, and "Go back" (the choices again, as they were: nothing struck, nothing kept)
UI.showWhatIf = function (sc, b, i, requested) {
  const beat = sc.beats[b], choice = $("choice");
  const list = choice.querySelector("ol"), why = choice.querySelector(".why");
  if (!beat || !beat.predict || !list || !why) return;
  choice.dataset.whatif = String(i);
  list.hidden = true;
  why.className = "why whatif";
  why.innerHTML = UI.mode() === "hard" && !requested
    ? 'Not quite. <button type="button" class="wi-back" data-whatif="hint">Ask for a clue</button> <button type="button" class="wi-back" data-whatif="back">Go back</button>'
    : '<b class="lbl">If you chose “' + rich(beat.predict.options[i]) + "”</b> " + rich(beat.predict.whatIf[i]) + ' <button type="button" class="wi-back" data-whatif="back">Go back</button>';
  why.hidden = false;
  const back = why.querySelector(".wi-back");
  if (back && !D.state.still) back.focus({ preventScroll: true });
  if (UI.fitChoice) UI.fitChoice();
};
UI.whatIfBack = function () {
  const choice = $("choice"), i = parseInt(choice.dataset.whatif, 10);
  delete choice.dataset.whatif;
  const list = choice.querySelector("ol"), why = choice.querySelector(".why");
  if (list) list.hidden = false;
  if (why) (why.hidden = true), (why.className = "why"), (why.innerHTML = "");
  const btn = choice.querySelector('button[data-pick="' + (i >= 0 ? i : 0) + '"]');
  if (btn) btn.focus({ preventScroll: true });
  if (UI.fitChoice) UI.fitChoice();
};

// ---- a move: the chip, the control's tap, what the page says after ----
function tapMove() {
  if (!D.doit("you")) return;
  const t = D.kit && D.kit._tapTarget ? D.kit._tapTarget() : null;
  if (t && t.el) {
    t.el.classList.add("tapped");
    setTimeout(() => t.el.classList.remove("tapped"), 500);
  }
}
UI.tapMove = tapMove;
UI.doitDone = function () {
  UI._chipState = "";
};
function chipState() {
  const b = beatOf();
  if (!b || !b.doit) return "";
  const did = D.didIt();
  if (did) return "done-" + did;
  return D.holding() ? "hold" : "wait";
}

// ---- ⊕ names: one plain line in the narration's place ----
function buildPeek() {
  const pk = $("peek");
  if (!pk) return;
  pk.addEventListener("click", (e) => {
    if (e.target.closest(".pk-x")) UI.unpeek();
  });
}
const PEEK = { open: false, src: null, key: "" };
UI.peekOpen = () => PEEK.open;
// peek(name, line, { label, el }): the line shows where the narration is, the name in bold, with
// an × of 44px. It closes on ×, a tap elsewhere, Esc, Next (which also goes on) and a step change.
UI.peek = function (name, line, src) {
  const pk = $("peek");
  if (!pk) return;
  if (PEEK.open && PEEK.src && PEEK.src.el === (src && src.el)) return UI.unpeek();
  UI.unpeek();
  pk.querySelector(".pk-n").textContent = name || "";
  pk.querySelector(".pk-l").innerHTML = rich(line || "");
  pk.hidden = false;
  PEEK.open = true;
  PEEK.src = src || null;
  if (src && src.el) src.el.classList.add("sel");
  document.body.classList.add("peeking");
  if (D.kit && D.kit._labelsDirty) D.kit._labelsDirty();
  // (deck 7 round 2) the line never covers the name it explains: when the tapped name sits where the
  // line shows (path.1's "GitHub", path.8's "state" on a phone), the line rises above it
  pk.style.transform = "";
  const lift = () => {
    if (!PEEK.open || !src || !src.el || !src.el.getBoundingClientRect) return;
    const a = src.el.getBoundingClientRect(), r = pk.getBoundingClientRect();
    if (a.width && a.bottom > r.top && a.top < r.bottom && a.right > r.left && a.left < r.right) pk.style.transform = "translateY(" + -Math.round(r.bottom - a.top + 8) + "px)";
  };
  requestAnimationFrame(lift);
};
UI.unpeek = function () {
  if (!PEEK.open) return;
  const pk = $("peek");
  if (pk) (pk.hidden = true), (pk.style.transform = "");
  if (PEEK.src && PEEK.src.el) PEEK.src.el.classList.remove("sel");
  PEEK.open = false;
  PEEK.src = null;
  document.body.classList.remove("peeking");
  if (D.kit && D.kit._labelsDirty) D.kit._labelsDirty();
};
// peekKey(key): open the ⊕ of that explore key on the current step (a still picture's ?peek=, the tools)
UI.peekKey = function (key) {
  const b = beatOf();
  const map = (b && b.explore) || {};
  // the key is looked up among the step's own keys, never used to index the map as given
  const k = key === "1" || key === "first" ? Object.keys(map)[0] : Object.keys(map).find((x) => x === key);
  if (!k || !map[k] || !D.kit) return false;
  const st = D.kit._exploreState({ [k]: map[k] })[0];
  if (!st || !st.el) return false;
  // (deck 7: a label | value row or a check row is named as a tap names it: "config check")
  // (D132) a numbered card's row by its bold name, as a tap names it (10-kit.js)
  const own = !st.label && st.el.querySelector ? st.el.querySelector(":scope > .sc-lbl") || st.el.querySelector(".sc-cn") || st.el.querySelector(".sc-cdn") : null;
  const name = st.label ? st.label.name() : ((own && own.textContent) || st.el.textContent || "").replace(/⊕/g, "").replace(/\s+/g, " ").trim();
  UI.peek(name, map[k], { label: st.label, el: st.el });
  PEEK.key = k;
  return true;
};

// ---- what the page sets before each layout: the move's control, the ⊕ names ----
const FR = { step: "", xmap: null, coach: "", tapKey: "" };
UI.beforeLayout = function () {
  const sc = D.current && D.order ? D.current() : null;
  if (!sc || !D.kit || !D.kit._explore) return;
  const b = beatOf(), key = sc.id + "." + D.state.beat;
  const ok = b && !b.card && !b.predict && b.explore && typeof b.explore === "object";
  if (FR.step !== key) {
    FR.step = key;
    const labels = {}, cells = {};
    if (ok) for (const k of Object.keys(b.explore)) (/^cell\./.test(k) ? cells : labels)[k.replace(/^cell\./, "")] = b.explore[k];
    FR.labels = labels;
    FR.coach = ok && typeof b.coach === "string" ? b.coach : "";
    for (const P of D.kit._allPanels()) {
      P.explore(null);
      for (const id of Object.keys(cells)) P.explore(id, cells[id]);
    }
  }
  D.kit._explore(FR.labels, FR.coach);
  // the move's control: tappable from the step's start, pulsing at the hold; nothing once made
  const target = b && b.doit && !b.find && b.doit.target && D.didIt() === null ? String(b.doit.target) : "";
  // (D139) your own ticket: the control takes taps from the start, but glows only once a clue is asked for
  const pulse = !!target && D.holding() && (!sc.practice || !!PRACTICE.clued[key]);
  const tk = target + (pulse ? "+" : "-");
  if (FR.tapKey !== tk) {
    FR.tapKey = tk;
    for (const P of D.kit._allPanels()) P.tap(target || null, tapMove, { pulse, label: target ? plain(b.doit.say || "Your move") : "" });
  }
};

// ---- once a frame, after the layout: the chip, Next breathing, the word "Next", the coach mark ----
UI.frame = function () {
  const sc = D.current && D.order ? D.current() : null;
  if (!sc) return;
  const b = beatOf(), S = D.state;
  // the move's chip
  const st = chipState();
  if (st !== UI._chipState) {
    UI._chipState = st;
    const box = document.querySelector("#choice .doit");
    if (box && b && b.doit) {
      box.dataset.state = st.startsWith("done") ? "done" : st;
      const done = box.querySelector(".dz-done");
      // (D139) your own ticket says "Shown for you." (it shows the move; nothing is played for a score)
      // (D139) the words in one span: a done line with `code` in it stays one line of text (the row is a flex row)
      done.innerHTML = st === "done-you" ? '<i class="dz-tick">' + CHECK + "</i><span>" + rich(String(b.doit.done || "").replace(/^✓\s*/, "")) + "</span>" : st === "done-auto" ? "<span>" + (sc.practice ? "Shown for you. " : "Played for you. ") + rich(String(b.doit.done || "").replace(/^✓\s*/, "")) + "</span>" : "";
      // (deck 7 round 2: a viewer who let it play is told what it found too: job.4 rests on job.3's "defaults to 1")
      done.classList.toggle("auto", st === "done-auto");
      if(st==="done-you" && keyOf()!=="path.4") D.mentor.show(done,"pass");
    }
  }
  // (D155) the move's done line gives way to the narration opened over it: on a short phone the
  // words of a long step reach down to the narration's room (path.2 at 390x690: the code card's
  // seven lines), and the chip showed through the narration's first lines. Less brings it back
  // (D181) It gives way to the narration's first sentence too, More closed, where the two would cross: on a 390x690
  // phone path.4's words (the headline's three lines, the caption, the entry's four lines each read out whole) reach
  // down to it, and the done line, two lines once played, stood on the sentence that says what YAML and indentation
  // are. The narration wins, as with More open; the objective's done sign says the move is done
  const dbox = document.querySelector("#choice .doit");
  // (D182) and while the move waits for her, the chip wins: where its words would cross the narration's sentence in
  // sight, the narration gives way until the move is made (then the done line gives way to it, above). On a 390x690 phone
  // path.4's chip, "Your move: tap the new entry's line", stood under the narration's first sentence, three lines there,
  // and what to do at the deck's first move could not be read. Nothing moves: the narration keeps its room, unseen
  const notesEl = $("notes");
  let give = false;
  if (dbox && notesEl && dbox.dataset.state === "hold") {
    const nt = $("note"), all = nt && (moreOpen ? nt.querySelector(".n-all") : nt.querySelector(".n-one") || nt);
    const parts = [...dbox.querySelectorAll(".dz-say, .dz-skip")].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== "hidden").map((e) => e.getBoundingClientRect());
    if (all && all.getClientRects().length && parts.length) {
      const rg = document.createRange();
      rg.selectNodeContents(all);
      const boxes = moreOpen ? [all.getBoundingClientRect()] : [...rg.getClientRects()];
      give = parts.some((c) => boxes.some((a) => a.width > 0 && c.bottom > a.top && c.top < a.bottom && c.right > a.left && c.left < a.right));
    }
  }
  if (notesEl && notesEl.classList.contains("give-way") !== give) notesEl.classList.toggle("give-way", give);
  if (dbox) {
    let under = false;
    if (dbox.dataset.state === "done") {
      const nt = $("note"), all = nt && (moreOpen ? nt.querySelector(".n-all") : nt.querySelector(".n-one") || nt), dn = dbox.querySelector(".dz-done");
      if (all && dn && all.getClientRects().length && dn.getClientRects().length && getComputedStyle(all).visibility !== "hidden") {
        // (D181) More closed: the first sentence's own lines, not the box it sits in (its leading reached 2px over a done
        // line that stood clear, merge.1 at 390x690); More open: the opened narration's box, as D155 had it
        const rg = document.createRange();
        rg.selectNodeContents(all);
        const c = dn.getBoundingClientRect(), boxes = moreOpen ? [all.getBoundingClientRect()] : [...rg.getClientRects()];
        under = boxes.some((a) => a.width > 0 && c.bottom > a.top && c.top < a.bottom && c.right > a.left && c.left < a.right);
      }
    }
    if (dbox.classList.contains("under-note") !== under) dbox.classList.toggle("under-note", under);
  }
  // (deck 7 fix) a move's caption tells what the move brings (path.5's summary, merge.1's
  // `2 to change`): it keeps its room, unseen, until the move is made
  const capEl = $("caption");
  if (capEl) {
    const waits = !!(b && b.doit) && !st.startsWith("done");
    // (D126) a step whose caption is its point (`capFirst`, merge.3) keeps it in sight while the move waits
    const hideCap = waits && !b.capFirst ? "hidden" : "";
    if (capEl.style.visibility !== hideCap) capEl.style.visibility = hideCap;
    // (D126) on such a step the move finds the evidence (merge.3: the log's line), so the layer's strip
    // waits for the move, as a question's waits for the pick
    const ev = waits && !!b.capFirst;
    if (document.body.classList.contains("doit-wait") !== ev) document.body.classList.toggle("doit-wait", ev);
    // (D159) the review lens (ticket.2) keeps its room, unseen, until the move is made: the move is the
    // step's one task, and the lens is what to read before the pull request
    const lw = waits && !!b.lens;
    if (document.body.classList.contains("lens-wait") !== lw) document.body.classList.toggle("lens-wait", lw);
  }
  UI.lookbackShow(); // (D133) it gives way to "Back to the check", which comes and goes by the frame
  const skip = document.querySelector("#choice .doit .dz-skip");
  if (skip) {
    const bright = st === "hold" && (S.heldFor >= 6 || !!S.nudged[keyOf()]);
    if (skip.classList.contains("bright") !== bright) skip.classList.toggle("bright", bright);
  }
  // Next breathes when the step has finished and nothing else asks for the viewer
  const next = $("b-next");
  // (D108) nor while a sheet's questions wait: the sheet asks for the viewer, not Next
  const ready = !!next && sc.act !== "detail" && S.p >= 1 && S.delay <= 0 && !D.waiting() && !cardKind() && !PEEK.open && !UI.atEnd() && !next.disabled && !UI.touring && !(UI.checkWaits && UI.checkWaits());
  // (D179, the opening plan's E3) and says its word "Next" beside the arrow whenever it is ready, at every size (it
  // was once, after 20 s idle, on a phone). The word keeps its room while it is unseen, so nothing moves when it shows
  if (ready !== UI._ready) {
    UI._ready = ready;
    next.classList.toggle("ready", ready);
    next.classList.toggle("say", ready && next.dataset.end !== "1");
  }
  // (D179, E2) the step says it is done: once it is learned (played to its end, its move made, its question
  // answered: the deck's own "learned", D80), the objective's diamond becomes a tick in the pass green and its label
  // reads Done; its words stay. A still picture at the step's end is done as the learner would see it
  const obj = $("objective");
  if (obj) {
    const done = !!b && !b.card && sc.act !== "detail" && S.p >= 1 && S.delay <= 0 && !D.waiting() && (S.still || !!(S.learned && S.learned[keyOf()]));
    if (obj.classList.contains("is-done") !== done) objectiveDone(obj, done);
  }
  if (!UI.touring) coachMark(b);
  if (UI.tour) UI.tour.frame(); // (D90) the first-visit tour
  if (UI.checkFrame) UI.checkFrame();
  keepJumpSync(); // (D142) the final card's line to Keep practising gives way once the block is in sight
  // (D111) a question's card keeps to its room as the screen above it settles (its rows, the fonts)
  if (b && b.predict && sc.act !== "detail") UI.fitChoice();
};
// (D179, E2) the objective's label and mark: "Objective" and the blue diamond, or "Done" and the pass-green tick. Both
// words stand in one cell (style.css), so the label keeps the width of the longer and the line never rewraps: on a
// 400px phone an objective near its 48 characters took two rows beside "Objective" and one beside "Done", and
// everything under it moved up
function objectiveDone(obj, done) {
  obj.classList.toggle("is-done", done);
}
// any input: the coach mark goes (and is remembered). (D179) The word "Next" stays while Next is ready
UI.poked = function () {
  if (UI._coachOn) {
    UI._coachOn = false;
    const c = $("coach");
    if (c) c.hidden = true;
    D.state.tips.coach = true;
    if (D.store) D.store.save("tips");
  }
};
// the one-time coach mark, by the step's coach ⊕ once the step has finished: "⊕ marks an optional extra. Tap one
// to read more, or go on." (D179, the opening plan's E8: the legend left the mission card for the first ⊕ she meets,
// where it means something). It keeps off the words, the screen's lines and the controls.
// (D179) Its ⊕ is a page label (its key) or a cell of a screen ("cell.<id>", path.4's preview row): a cell's coach
// stands under or over the cell's row where those are clear, else under or over the whole screen, pointing at the ⊕
function coachAnchor(b) {
  const key = b && b.coach;
  if (!key || !D.kit) return null;
  if (/^cell\./.test(key)) {
    const st = D.kit._exploreState ? D.kit._exploreState({ [key]: 1 })[0] : null;
    if (!st || !st.shown || !st.el) return null;
    const P = (D.kit._allPanels ? D.kit._allPanels() : []).find((x) => x.el && x.el.contains(st.el));
    return { el: st.el, glyph: st.el.querySelector(".pp-x"), panel: P ? P.el : null };
  }
  const L = D.kit.labelByKey(key);
  const on = !!L && L._shown === true && !L._hid && L.el.classList.contains("has-x") && !(D.world && D.world.flying && D.world.flying());
  return on ? { el: L.el, glyph: L.el.querySelector(".l2d-x"), panel: null } : null;
}
function coachMark(b) {
  const c = $("coach");
  if (!c) return;
  const S = D.state;
  const A = b && b.coach && !S.tips.coach && S.p >= 1 && S.delay <= 0 && !PEEK.open ? coachAnchor(b) : null;
  if (!A) {
    if (!c.hidden) c.hidden = true;
    UI._coachOn = false;
    return;
  }
  if (c.hidden) c.hidden = false;
  UI._coachOn = true;
  const lr = A.el.getBoundingClientRect(), cw = c.offsetWidth, ch = c.offsetHeight, vw = window.innerWidth, vh = window.innerHeight;
  // (D179) the narration by the words it shows: with More closed, its first sentence (as UI.fitChoice reads it).
  // Its whole room (D79) stood 100px above that sentence on a 390x690 phone, so no place was clear and the mark fell
  // back onto the pull request's review row; any input, More's tap too, takes the mark away
  const notes = $("notes"), note = $("note");
  const one = notes && note && notes.classList.contains("has-more") && !notes.classList.contains("more-open") ? note.querySelector(".n-one") : null;
  const oneR = one ? one.getBoundingClientRect() : null;
  const avoid = UI.rects()
    .filter((u) => ["headline", "caption", "note", "controls", "screen", "board", "choice", "strip", "top"].includes(u.kind))
    .map((u) => (u.kind === "note" && oneR && oneR.height > 1 ? Object.assign({}, u, { lines: [{ l: oneR.left, t: oneR.top, r: oneR.right, b: oneR.bottom }] }) : u));
  const gr = A.glyph ? A.glyph.getBoundingClientRect() : null;
  const gx = gr ? gr.left + gr.width / 2 : lr.right - 8;
  const place = (top) => {
    const l = Math.max(16, Math.min(vw - 16 - cw, gx - cw / 2));
    return { l, t: top, r: l + cw, b: top + ch };
  };
  const pr = A.panel ? A.panel.getBoundingClientRect() : null;
  // (D181) last, under the screen with a smaller gap, the arrow at its edge: on a 390x690 phone path.9's pull request,
  // each row read out whole, ends 59px over the narration's box, and the mark (54px) fell back onto the review row
  const tries = [place(lr.bottom + 12), place(lr.top - 12 - ch)].concat(pr ? [place(pr.bottom + 12), place(pr.top - 12 - ch), place(pr.bottom + 4)] : []);
  const clear = (r) => r.t >= 8 && r.b <= vh - 8 && !avoid.some((u) => u.lines.some((q) => q.l < r.r && q.r > r.l && q.t < r.b && q.b > r.t));
  const best = tries.find(clear) || tries[0];
  const k = tries.indexOf(best);
  c.dataset.side = k === 1 || k === 3 ? "above" : "below";
  c.style.transform = "translate(" + Math.round(best.l) + "px," + Math.round(best.t) + "px)";
  c.style.setProperty("--ax", Math.round(Math.max(14, Math.min(cw - 14, gx - best.l))) + "px");
}

// ---- for tools/audit.mjs and tools/walk.mjs: the interactive pieces as they stand now ----
UI.auditUI = function () {
  const sc = D.current(), b = beatOf(), S = D.state;
  // (a fixed element, the coach mark, has no offsetParent: hidden is judged by [hidden] and the box)
  const box = (el) => {
    if (!el || el.closest("[hidden]") || getComputedStyle(el).display === "none" || getComputedStyle(el).visibility === "hidden") return null;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 ? { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom) } : null;
  };
  const texts = (root, sel) => {
    const out = [];
    for (const el of root.querySelectorAll(sel)) {
      if (el.closest("[hidden]") || !el.textContent.trim() || el.offsetParent === null) continue;
      const cs = getComputedStyle(el);
      out.push(Object.assign({ what: el.textContent.trim().slice(0, 40), size: Math.round(parseFloat(cs.fontSize) * 10) / 10, upper: cs.textTransform === "uppercase" }, box(el)));
    }
    return out;
  };
  const out = { id: sc.id, beat: S.beat, vw: window.innerWidth, vh: window.innerHeight, phone: isPhone(), p: S.p, did: D.didIt(), holding: D.holding(), waiting: D.waiting() };
  // the card
  const card = $("card");
  if (card && !card.hidden) {
    const inner = card.querySelector(".cd-in"), scroll = card.querySelector(".cd-scroll");
    const top = $("top").getBoundingClientRect(), strip = D.strip && D.strip.rects ? D.strip.rects().find((r) => r.kind === "strip") : null;
    out.card = {
      kind: card.dataset.kind, rect: box(inner), scrolls: !!scroll && scroll.scrollHeight > scroll.clientHeight + 1,
      buttons: [...card.querySelectorAll(".cd-btns button")].map((x) => ({ text: x.textContent.trim(), rect: box(x) })),
      texts: texts(card, ".cd-head span, .cd-head, .cd-title, .cd-row, .cd-lead, .cd-goals li span, .cd-how, .cd-done span, .cd-lastch span, .cd-youll, .cd-len, .cd-last, .cd-lasttime, .cd-save, .cd-btns button"),
      save: ((card.querySelector(".cd-save") || {}).textContent || "").trim(),
      // (D179, the opening plan 1.5) a look-back's question: its ask and its choices in the card's view without scrolling
      lookBack: !!(b && b.lookBack && card.querySelector(".ck .ck-q")),
      askInView: (() => {
        const sv = scroll ? scroll.getBoundingClientRect() : inner ? inner.getBoundingClientRect() : null, q = card.querySelector(".ck .ck-q"), o = card.querySelector(".ck .ck-opts");
        const seen = (el) => { if (!el || !sv) return false; const r = el.getBoundingClientRect(); return r.top >= sv.top - 1 && r.bottom <= sv.bottom + 1; };
        return seen(q) && seen(o);
      })(),
      lastTime: ((card.querySelector(".cd-lasttime") || {}).textContent || "").trim(),
      above: Math.round(Math.max(top.bottom, strip ? strip.b : 0)),
    };
  }
  // the rings
  out.rings = D.strip && D.strip.ringAudit ? D.strip.ringAudit() : null;
  // the move
  if (b && b.doit) {
    const t = D.kit._tapTarget(), chip = document.querySelector("#choice .doit");
    const d = { target: b.doit.target, found: !!t, chip: box(chip), chipShown: !!chip && getComputedStyle(chip.querySelector(".dz-say")).visibility !== "hidden", state: chip ? chip.dataset.state : "", done: chip ? chip.querySelector(".dz-done").textContent : "" };
    if (t) {
      const r = t.el.getBoundingClientRect(), a = getComputedStyle(t.el, "::after");
      const hw = Math.max(r.width, parseFloat(a.width) || 0), hh = Math.max(r.height, parseFloat(a.height) || 0);
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      d.rect = box(t.el);
      d.hit = { l: Math.round(cx - hw / 2), t: Math.round(cy - hh / 2), r: Math.round(cx + hw / 2), b: Math.round(cy + hh / 2) };
      d.pulse = t.el.classList.contains("tap-pulse");
      const pr = t.panel.el.getBoundingClientRect();
      d.panel = { l: Math.round(pr.left), t: Math.round(pr.top), r: Math.round(pr.right), b: Math.round(pr.bottom) };
      const at = document.elementFromPoint(cx, cy);
      d.top = at ? (t.el.contains(at) ? "target" : at.closest(".l2d") ? "a label" : at.closest("#card") ? "the card" : at.closest("#controls") ? "the controls" : at.tagName.toLowerCase() + (at.id ? "#" + at.id : "")) : "nothing";
    }
    out.doit = d;
  }
  // the ⊕ names
  const map = b && b.explore && !b.card && !b.predict ? b.explore : null;
  out.explore = map
    ? D.kit._exploreState(map).map((x) => {
        const g = x.el && x.el.querySelector(".l2d-x, .pp-x");
        return { key: x.key, kind: x.kind, shown: x.shown, rect: x.shown ? box(x.el) : null, glyph: x.shown ? box(g) : null };
      })
    : [];
  // the peek
  const pk = $("peek");
  if (PEEK.open && pk) {
    const tx = pk.querySelector(".pk-t"), lh = parseFloat(getComputedStyle(tx).lineHeight) || 20;
    out.peek = { key: PEEK.key, rect: box(pk), lines: Math.round(tx.getBoundingClientRect().height / lh), close: box(pk.querySelector(".pk-x")), text: pk.textContent.replace(/\s+/g, " ").trim().slice(0, 140) };
  }
  out.coach = box($("coach"));
  const next = $("b-next");
  out.next = { ready: !!next && next.classList.contains("ready"), say: !!next && next.classList.contains("say"), end: !!next && next.dataset.end === "1", disabled: !!next && next.disabled };
  return out;
};
