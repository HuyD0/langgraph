// 36-tour.js: the first-visit tour (ROUND8.md D90). Seven stops, one control each: the three places,
// the objective line, the narration, Next and Back, Practice (D141), the book, and "?". The control is lit and the
// rest dimmed; a small card beside it says what it is for, with Skip, Back and Next.
//
// For a newcomer with low executive function: no timers, nothing moves on by itself, Skip and
// Escape always close it, it never starts on a move or a question, the card never covers what it
// points at, and a tap on the dimmed picture does nothing but give Next one gentle pulse.
//
// When: once, on a first visit (taken at boot, before the first step: UI.tour.fresh), on the first
// story step that has settled with no card, no move, no question and nothing open. Again from "?"
// ("Show me around again"), on the step you are on. Kept in deck.tips as { tour: true }.
// Tests: the tools' pages carry window.__deckTools (tools/cdp.mjs), so the tour never starts by
// itself there unless the address has ?tour=on. ?tour=0 turns it off for one load. ?tour=N with
// ?still= shows stop N, frozen, for the audit and shots. Deck.test.tour(n) opens stop n (0 closes).

const D = Deck, UI = D.ui;
const $ = (id) => document.getElementById(id);
const q = new URLSearchParams(location.search);
const QT = q.get("tour");

const T = { on: false, stops: [], i: 0, replay: false, wait: false, fromCard: false, stable: 0, keyFn: null, prevFocus: null, frozen: false, still: QT && /^[1-9]$/.test(QT) ? +QT : 0 };

const isPhone = () => (D.world && D.world.NARROW_MAX ? !!D.world.narrow : window.innerWidth <= 760);
const shown = (el) => {
  if (!el || el.hidden || el.closest("[hidden]")) return false;
  const cs = getComputedStyle(el);
  if (cs.display === "none" || cs.visibility === "hidden") return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
};
const rectOf = (el) => {
  const r = el.getBoundingClientRect();
  return { l: r.left, t: r.top, r: r.right, b: r.bottom };
};
const union = (a, b) => ({ l: Math.min(a.l, b.l), t: Math.min(a.t, b.t), r: Math.max(a.r, b.r), b: Math.max(a.b, b.b) });

// the picture between the words and the narration: where the districts are
function pictureRect() {
  const vw = window.innerWidth, w = $("words"), bt = $("bottom");
  const top = w && shown(w) ? w.getBoundingClientRect().bottom + 8 : 120;
  const bot = bt ? bt.getBoundingClientRect().top - 8 : window.innerHeight - 140;
  return { l: 16, t: top, r: vw - 16, b: Math.max(top + 40, bot) };
}

// the stops, worked out once when the tour opens (so the count never changes mid-tour)
function buildStops() {
  const out = [];
  const bar = $("path3"), wide = window.innerWidth >= 1010 && shown(bar);
  out.push({
    id: "route",
    target: () => {
      if (wide && shown(bar)) return rectOf(bar);
      const p = pictureRect();
      return p.b - p.t >= 120 ? p : rectOf($("top"));
    },
    // (D139) and where the deck ends: a ticket of your own, through all three, done yourself
    words: wide
      ? "Your change travels through three places: GitHub, then Spacelift, then Databricks. This bar lights up the place each step is in. At the end, you take a ticket through them yourself."
      : "Your change travels through three places: GitHub, then Spacelift, then Databricks. The picture shows each one as you get there. At the end, you take a ticket through them yourself.",
  });
  // (D180, the opening plan's E9 and 6.3) the objective's job, and its done sign (E2: its label reads DONE, with a tick)
  if (shown($("objective"))) out.push({ id: "objective", target: () => rectOf($("objective")), words: "This line says what to do or watch for. When the step is done, it says Done." });
  if (document.body.classList.contains("no-notes") && $("b-notes")) out.push({ id: "notes", target: () => rectOf($("b-notes")), words: "The narration is off. Tap this button to turn it back on." });
  else if (shown($("notes")))
    out.push({
      id: "notes",
      target: () => rectOf($("notes")),
      // (D180, the opening plan 6.3) the narration's one job in the opening: its first sentence says each new word in plain
      // words (the plan's 1.2). With no More on the step (path.1, where the tour opens), the line says no more than that
      words: $("notes").classList.contains("has-more") ? "The narration says what each new word means. Tap More for the rest, and Less to fold it away." : "The narration says what each new word means.",
    });
  if ($("b-prev") && $("b-next")) out.push({ id: "nav", target: () => union(rectOf($("b-prev")), rectOf($("b-next"))), words: "The blue arrow goes to the next step, and the arrow beside it goes back. The deck never moves on by itself." });
  // (D141) Practice, beside the book: where it lives, and its mark, in one line
  if ($("b-practice") && shown($("b-practice"))) out.push({ id: "practice", target: () => rectOf($("b-practice")), words: "Practice lives here: a place to try what the story taught, yourself. A dot on it means something new has opened." });
  if ($("b-terms") && shown($("b-terms"))) out.push({ id: "book", target: () => rectOf($("b-terms")), words: "The book explains the four tools and every new word." }); // (D132) no repo map named: the tour plays at chapter 1's card, before any repo is; path.12 plants the page (D180). (D141) Training is Practice's now
  if ($("b-help")) out.push({ id: "help", target: () => rectOf($("b-help")), words: "Stuck? Tap ? to see what every colour and button means, or to take this tour again." });
  return out;
}

// ---- the pieces on the page, made once ----
let block, hole, card, live;
function make() {
  if (card) return;
  block = document.createElement("div");
  block.id = "tour-block";
  block.hidden = true;
  hole = document.createElement("div");
  hole.id = "tour-hole";
  hole.hidden = true;
  hole.setAttribute("aria-hidden", "true");
  card = document.createElement("div");
  card.id = "tour";
  card.hidden = true;
  card.setAttribute("role", "dialog");
  card.setAttribute("aria-modal", "true");
  card.setAttribute("aria-labelledby", "tour-h");
  card.setAttribute("aria-describedby", "tour-w");
  card.innerHTML =
    '<div class="cd-in"><div class="tr-scroll"><p class="tr-head" id="tour-h"></p><p class="tr-words" id="tour-w"></p></div>' +
    '<div class="cd-btns"><button type="button" class="cd-link tr-skip">Skip the tour</button><span class="tr-gap"></span>' +
    '<button type="button" class="tr-back">Back</button><button type="button" class="primary tr-next">Next</button></div></div>';
  live = document.createElement("p");
  live.className = "vh";
  live.setAttribute("aria-live", "polite");
  card.appendChild(live);
  document.body.append(block, hole, card);
  card.querySelector(".tr-skip").addEventListener("click", () => close(true));
  card.querySelector(".tr-back").addEventListener("click", () => go(T.i - 1));
  card.querySelector(".tr-next").addEventListener("click", () => (T.i >= T.stops.length - 1 ? close(false) : go(T.i + 1)));
  // a tap on the dimmed picture or the lit control: nothing moves; Next breathes once, so the tap did something
  const nudge = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const nx = card.querySelector(".tr-next");
    nx.classList.remove("ready");
    void nx.offsetWidth;
    nx.classList.add("ready");
    clearTimeout(T.nudgeT);
    T.nudgeT = setTimeout(() => nx.classList.remove("ready"), 1300);
  };
  block.addEventListener("pointerdown", nudge);
  block.addEventListener("click", (e) => (e.preventDefault(), e.stopPropagation()));
  block.addEventListener("touchstart", (e) => e.stopPropagation(), { passive: true });
  block.addEventListener("wheel", (e) => (e.preventDefault(), e.stopPropagation()), { passive: false });
}

// ---- open, move, close ----
function setInert(on) {
  for (const id of ["hud", "card", "labels"]) {
    const el = $(id);
    if (!el) continue;
    if (on) el.setAttribute("inert", "");
    else el.removeAttribute("inert");
  }
  const w = $("words");
  if (w) w.setAttribute("aria-live", on ? "off" : "polite");
}

function start(opts) {
  opts = opts || {};
  make();
  T.stops = buildStops();
  if (!T.stops.length) return false;
  T.on = true;
  T.replay = !!opts.replay;
  T.wait = false;
  T.frozen = !!opts.frozen;
  T.prevFocus = document.activeElement;
  UI.touring = true;
  if (UI.unpeek) UI.unpeek();
  document.body.classList.add("touring");
  block.hidden = hole.hidden = card.hidden = false;
  setInert(true);
  T.keyFn = onKey;
  window.addEventListener("keydown", T.keyFn, true);
  go(Math.min(Math.max(0, (opts.at || 1) - 1), T.stops.length - 1), true);
  if (!T.frozen) requestAnimationFrame(() => card.querySelector(".tr-next").focus({ preventScroll: true }));
  return true;
}

function go(i, first) {
  if (i < 0 || i >= T.stops.length) return;
  T.i = i;
  const st = T.stops[i], n = T.stops.length, last = i === n - 1;
  card.querySelector("#tour-h").textContent = "Show me around · " + (i + 1) + " of " + n;
  card.querySelector("#tour-w").textContent = st.words;
  card.querySelector(".tr-back").hidden = i === 0;
  card.querySelector(".tr-next").textContent = last ? "Done" : "Next";
  card.dataset.stop = st.id;
  if (!first) live.textContent = "Step " + (i + 1) + " of " + n + ". " + st.words;
  place();
}

function close(skipped) {
  if (!T.on) return;
  T.on = false;
  UI.touring = false;
  document.body.classList.remove("touring");
  block.hidden = hole.hidden = card.hidden = true;
  setInert(false);
  window.removeEventListener("keydown", T.keyFn, true);
  T.keyFn = null;
  if (!T.replay && !T.frozen) {
    D.state.tips.tour = true;
    if (D.store) D.store.save("tips");
    UI.tour.fresh = false;
  }
  if (!T.frozen && UI.toast) UI.toast("Tour closed. Tap ? to see it again.");
  const back = T.replay ? $("b-help") : $("b-next");
  if (back && !T.frozen) back.focus({ preventScroll: true });
}

function onKey(e) {
  e.stopImmediatePropagation();
  const inCard = card.contains(document.activeElement) && document.activeElement.tagName === "BUTTON";
  if (e.key === "Escape") return e.preventDefault(), close(true);
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    if (inCard) return void document.activeElement.click(); // the focused button: Skip skips, Back goes back
    return T.i >= T.stops.length - 1 ? close(false) : go(T.i + 1);
  }
  if (e.key === "ArrowRight") return e.preventDefault(), T.i >= T.stops.length - 1 ? close(false) : go(T.i + 1);
  if (e.key === "ArrowLeft") return e.preventDefault(), go(T.i - 1);
  if (e.key === "Tab") {
    e.preventDefault();
    const bs = [...card.querySelectorAll("button")].filter((b) => !b.hidden);
    const k = bs.indexOf(document.activeElement);
    const nk = k < 0 ? bs.length - 1 : (k + (e.shiftKey ? -1 : 1) + bs.length) % bs.length;
    bs[nk].focus({ preventScroll: true });
    return;
  }
  e.preventDefault();
}

// the hole round the target, and the card beside it: never over the hole, always on screen
function place() {
  if (!T.on) return;
  const st = T.stops[T.i];
  let r = st.target();
  const vw = window.innerWidth, vh = window.innerHeight, pad = 8;
  const h = { l: Math.max(4, r.l - pad), t: Math.max(4, r.t - pad), r: Math.min(vw - 4, r.r + pad), b: Math.min(vh - 4, r.b + pad) };
  hole.style.transform = "translate(" + Math.round(h.l) + "px," + Math.round(h.t) + "px)";
  hole.style.width = Math.round(h.r - h.l) + "px";
  hole.style.height = Math.round(h.b - h.t) + "px";
  const inner = card.querySelector(".cd-in");
  const cw = Math.min(isPhone() ? vw - 32 : 340, vw - 32);
  inner.style.width = cw + "px";
  const ch = inner.offsetHeight;
  const clamp = (l, t) => ({ l: Math.max(16, Math.min(vw - 16 - cw, l)), t: Math.max(16, Math.min(vh - 16 - ch, t)) });
  const hits = (p) => p.l < h.r + 6 && p.l + cw > h.l - 6 && p.t < h.b + 6 && p.t + ch > h.t - 6;
  const cx = (h.l + h.r) / 2 - cw / 2, cy = (h.t + h.b) / 2 - ch / 2;
  const topBar = $("top") ? $("top").getBoundingClientRect().bottom + 8 : 16;
  const tries = isPhone()
    ? [clamp(16, (h.t + h.b) / 2 > vh / 2 ? topBar : h.b + 12), clamp(16, h.t - 12 - ch), clamp(16, h.b + 12), clamp(16, topBar)]
    : [clamp(h.r + 16, cy), clamp(h.l - 16 - cw, cy), clamp(cx, h.b + 16), clamp(cx, h.t - 16 - ch)];
  const best = tries.find((p) => !hits(p)) || tries[0];
  card.style.transform = "translate(" + Math.round(best.l) + "px," + Math.round(best.t) + "px)";
  T.at = { hole: h, card: { l: best.l, t: best.t, r: best.l + cw, b: best.t + ch } };
}

// ---- each frame (UI.frame calls it): start when the moment is right; keep the hole on its target ----
function canStart() {
  const S = D.state, b = UI.beat ? UI.beat() : null;
  if (S.still || document.body.classList.contains("bare")) return false;
  if (UI.cardKind && UI.cardKind()) return false;
  if (D.world && D.world.flying && D.world.flying()) return false;
  for (const id of ["help", "terms", "overview", "training", "practice"]) if ($(id) && !$(id).hidden) return false;
  if (D.map && D.map.bigOpen && D.map.bigOpen()) return false;
  // asked for from "?": any settled-enough step that is not a card (a move or a question waits for after)
  if (T.wait) return S.delay <= 0;
  if (!(S.p >= 1 && S.delay <= 0)) return false;
  if (D.waiting && D.waiting()) return false;
  if (b && (b.predict || b.check || b.card)) return false;
  if (b && b.doit) return false;
  if ($("loading") && shown($("loading"))) return false;
  for (const id of ["help", "terms", "overview", "training", "practice"]) if ($(id) && !$(id).hidden) return false;
  if (UI.peekOpen && UI.peekOpen()) return false;
  if (D.strip && D.strip.drawerOpen && D.strip.drawerOpen()) return false;
  if (D.map && D.map.bigOpen && D.map.bigOpen()) return false;
  return true;
}

function frame() {
  if (T.on) return place();
  // a frozen stop for the audit and shots (?still=...&tour=N)
  if (T.still && D.state.still) {
    if (++T.stable >= 3) {
      const n = T.still;
      T.still = 0;
      start({ at: n, frozen: true, replay: true });
    }
    return;
  }
  // (D102) only when chosen (chapter 1's "Go on with a short tour", or "?"), never by itself
  if (!T.wait) return;
  if (canStart()) {
    if (++T.stable >= 3) {
      T.stable = 0;
      // (D104) chosen on chapter 1's card: when it closes the keyboard goes to Next, to carry on;
      // only a tour asked for under "?" gives it back to "?"
      start({ replay: !T.fromCard });
      T.fromCard = false;
    }
  } else T.stable = 0;
}

// ---- "Show me around again" (from "?") ----
function replay() {
  T.fromCard = false;
  if (UI.cardKind && UI.cardKind()) {
    T.wait = true;
    if (UI.toast) UI.toast("The tour will start after this card.");
    return;
  }
  T.wait = true;
  T.stable = 0;
}

UI.tour = {
  fresh: false,
  frame,
  start,
  replay,
  queue: () => ((T.wait = true), (T.fromCard = true), (T.stable = 0)),
  close,
  open: () => T.on,
  auto: () => QT !== "0" && !(window.__deckTools && QT !== "on"),
  // for tools/audit.mjs and tools/walk.mjs
  state: () => (T.on ? { on: true, n: T.i + 1, of: T.stops.length, stop: T.stops[T.i].id, words: T.stops[T.i].words, hole: T.at && T.at.hole, card: T.at && T.at.card, buttons: [...card.querySelectorAll("button")].filter((b) => !b.hidden).map((b) => { const r = b.getBoundingClientRect(); return { text: b.textContent.trim(), w: Math.round(r.width), h: Math.round(r.height) }; }), focus: document.activeElement && card.contains(document.activeElement) ? document.activeElement.textContent.trim() : "" } : { on: false, fresh: UI.tour.fresh, wait: T.wait }),
};
