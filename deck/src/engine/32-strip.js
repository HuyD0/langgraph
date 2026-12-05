// The strip: "the platform so far" (ROUND8.md D13.5, D15, D16; design/api/page.md section 1).
// A small page element, the same at every step of every stop: four zone marks, one dot beside a
// mark for each part of the platform, one tick for each mistake the story catches (a tick turns
// green when you have seen that mistake caught) and, when the story places it, one last mark: you.
// What the parts are and how many ticks there are comes from the story (05-model.js:
// Deck.platform.define, Deck.platformModel), not from this file.
//
// Scenes never draw it. A story scene only declares what it adds, and at which step:
//
//   model: [{ at: 3, tile: "github", add: ["config"], label: "part: the config file" }, { at: 0, hold: true }]
//
//   at     the step (0 is the first)
//   tile   a zone id: its tile lights (adding a part lights its zone's tile too)
//   add    part ids (Deck.platformModel.parts): their dots fill; the blue part's dot fills blue
//   lamp   1 to the number of ticks: that tick turns green (a mistake caught)
//   note   a line of the "Before Confirm" checklist is gained (nothing on the strip changes)
//   label  the one label near the strip for that step only; starts with "part:", "safeguard:" or "noted:"
//   you    true: the last mark fills
//   hold   true: on a phone the strip stays in view for this whole step
//   pulse  a list of marks already on the strip that pulse once when the entry lands, one after
//          another (0.2 s apart): ["light:1"] (the known stop: that mistake's tick),
//          ["tile:github", "tile:spacelift", "tile:azure", "tile:databricks"] (the four places, in
//          path order). Changes nothing else; with what the entry adds, both pulse. A mark may
//          carry its own delay after the landing, in seconds: "light:2~2.1" (end.1: each tick
//          with its row)
//   land   0..1: when in the step the entry lands (default 2/3, the last third); end.1 lands at
//          its first row, so the ticks' delays can follow the rows
//   An entry with nothing but `at` (and maybe `hold`) changes nothing: the whole strip pulses once.
//
// The strip always shows the sum of every step before the current one, in rail order, whatever
// order the stops were opened in. The current step's own entry lands in the last third of the
// step's animation: the strip changes, what changed pulses once, and the label appears.
// Still pictures and reduced motion show the end state. In a detail scene Deck.strip.at() gives
// the strip of its story stop's last step; the page shows no strip there.
//
// When the strip first appears. If the deck's model begins with entries that carry nothing but
// `at`, they bring the strip in: before the first of them there is no strip; when it lands the
// tiles and dots appear; when a second one lands (if there is one) the ticks and the last mark
// appear. With no such leading entries the whole strip is there from the deck's first step.
// A deck in which no scene has a `model` has no strip at all (the Round 7 scenes).
//
// A question step (a step with `predict`): its entry lands when the viewer has picked an answer,
// not at two thirds, so a label can never give the answer away.
//
// On a phone the strip also sits in the rail's drawer (tap the stop's name in the top line, the
// strip or its label). Round 8 polish: on a phone the strip ALWAYS has a row of its own under the
// top line (as `hold: true` gave it before), so the top line and its step count are never
// replaced and nothing moves when a change lands; `hold` now matters only in a short window. The
// label has its own row under the top line, reserved from the start of a step that has one and
// empty until the entry lands. So the words, a docked panel and the choices never move inside a
// step. A window under 500px tall (a phone on its side) keeps the strip in the drawer only.
// A detail page shows no strip.
//
// The page: Deck.strip.at() gives a scene what is on the strip now (which mistakes have been
// caught, which parts are placed, the checklist's lines). Deck.strip.rects() is read by UI.rects(), so the label
// layout and the audit know the strip and its label as page furniture.
//
// Version 7: the goal rings (design/ROUND8-V7-PLAN.md 2.2; ROUND8-INTERACTION 1.2). A deck that
// calls Deck.goals.define gets three rings at the start of the strip's row: each lights at its
// chapter card, fills as an arc over the steps up to the one that reaches it, and turns solid
// green with a check when it is reached (a model entry { at, goal: n }, landing like a tick). The
// last ring is drawn in as many segments as there are ticks: the `lamp` entries light them, and
// the ticks themselves are not drawn (one set of marks, not two: D44 point 2). A goal reached on a
// step this visit never stood on (a deep link) is a green outline. On a phone the strip's row
// holds only the rings (the tiles, dots and labels are on wide screens and in the drawer). The
// rings are not shown on the mission card's step. A tap on a ring opens the drawer, whose first
// section is "Your goals". `pulse` takes the marks "goal:1" .. "goal:3".

const D = Deck;
const P = (D.strip = { on: false });
const $ = (id) => document.getElementById(id);
const esc = D.esc; // the one escaper (00-core.js): & < > " for text and attributes

P.NAME = "The platform so far";
// what each mark means, for "?" and the drawer: [glyph, words]
P.KEYS = [
  ["part on", "dot: a part of the platform"],
  ["tick on", "tick: a mistake caught"],
];
// two more, shown only where they apply: the one blue dot, and the last mark
P.KEY_BLUE = ["part on blue", "blue dot: the part your line added"];
P.KEY_YOU = ["you", "you, reading a teammate's plan"];
const LAND = 2 / 3; //  the change of a step lands in the last third of its animation
const STAY = 2000; //   ms the strip stays in view on a phone after a change
// a phone: the page's one rule (Deck.world.narrow: 760px wide or less)
const isPhone = () => (D.world && D.world.NARROW_MAX ? D.world.narrow : window.innerWidth <= 760);
const isShort = () => !isPhone() && window.innerHeight < 500; // a phone on its side

let M = null; //        Deck.platformModel
let RINGS = null; //    Deck.goalList(story) when the deck has goals and chapter cards (Version 7)
let TICKS = 0, NOTES = 0, HAS_YOU = false; // read once from the model (they are worked out from the story)
let table = null; //    scene id -> one row per step: { before, after, entry, lead }
let main = null, drawerView = null; // two drawings of the same strip: the page's, and the drawer's
const views = [];
const now = { key: "", step: "", row: null, landed: false, detail: false, state: null, label: "", kind: "", inUntil: 0, hold: false, cls: "", drawer: false, timer: 0 };

// ---- what the strip holds at every step ---------------------------------------
const EMPTY = () => {
  const lights = [];
  return { shown: 2, tiles: {}, parts: {}, lights, ticks: lights, notes: [], you: false, goals: {} };
};
const isBare = (e) => !e.tile && !(e.add && e.add.length) && !e.lamp && !e.note && !e.label && !e.you && !e.goal;
function grow(cur, e, lead) {
  const n = { shown: cur.shown, tiles: Object.assign({}, cur.tiles), parts: Object.assign({}, cur.parts), lights: cur.lights.slice(), notes: cur.notes.slice(), you: cur.you, goals: Object.assign({}, cur.goals) };
  if (Number.isInteger(e.goal) && e.goal >= 1) n.goals[e.goal] = true;
  n.ticks = n.lights; // the same list under its Round 8 name
  if (lead) n.shown = Math.max(n.shown, lead);
  if (e.tile && M.zones.includes(e.tile)) n.tiles[e.tile] = true;
  for (const id of e.add || []) {
    const part = M.parts.find((p) => p.id === id);
    if (!part) continue;
    n.parts[id] = true;
    n.tiles[part.zone] = true;
  }
  if (e.lamp >= 1 && e.lamp <= TICKS) n.lights[e.lamp - 1] = true;
  if (e.note >= 1 && e.note <= NOTES) n.notes[e.note - 1] = true;
  if (e.you) n.you = true;
  // anything real on the strip brings the strip with it
  if (!isBare(e) && n.shown < 2) n.shown = 2;
  return n;
}
function prepare() {
  M = D.platformModel || null;
  table = Object.create(null);
  const story = D.story || [];
  P.on = !!M && story.some((sc) => Array.isArray(sc.model) && sc.model.length);
  if (!P.on) return;
  TICKS = M.lamps || 0;
  NOTES = M.notes || 0;
  RINGS = D.goals && D.goals.list.length && D.goalList ? D.goalList(story) : null;
  if (RINGS && !RINGS.goals.some((g) => g.card)) RINGS = null;
  HAS_YOU = story.some((sc) => Array.isArray(sc.model) && sc.model.some((e) => e && e.you));
  // one entry per step (two entries on one step are merged), in rail order
  const perScene = story.map((sc) => {
    const byAt = {};
    for (const e of Array.isArray(sc.model) ? sc.model : []) {
      if (!e || !Number.isInteger(e.at) || e.at < 0 || e.at >= sc.beats.length) {
        D.fail("model of " + sc.id, new Error("an entry needs `at`, a step of this scene (0 to " + (sc.beats.length - 1) + ")"));
        continue;
      }
      if (e.label && !(M.labelKinds || []).some((k) => String(e.label).startsWith(k + " "))) D.fail("model of " + sc.id, new Error('label "' + e.label + '" must start with one of: ' + (M.labelKinds || []).join(" ")));
      for (const id of e.add || []) if (!M.parts.some((p) => p.id === id)) D.fail("model of " + sc.id, new Error('unknown part id "' + id + '"'));
      if (e.tile && !M.zones.includes(e.tile)) D.fail("model of " + sc.id, new Error('unknown zone "' + e.tile + '" in tile'));
      // a step whose FIRST entry is bare ({ at } alone) and whose next entry adds something keeps
      // the bare entry's meaning: the strip appears at that step (leading entries, below), with
      // what the second entry adds. model: [{ at: 2 }, { at: 2, add: ["workspace"], label: "..." }]
      if (byAt[e.at]) byAt[e.at] = Object.assign({}, byAt[e.at], e, { add: (byAt[e.at].add || []).concat(e.add || []), _leads: byAt[e.at]._leads });
      else byAt[e.at] = Object.assign({}, e, { _leads: isBare(e) && !e.hold });
    }
    return byAt;
  });
  // the leading entries that carry nothing but `at` bring the strip in: tiles first, then the ticks
  const flat = [];
  story.forEach((sc, i) => Object.keys(perScene[i]).map(Number).sort((a, b) => a - b).forEach((at) => flat.push(perScene[i][at])));
  let leads = 0;
  while (leads < flat.length && leads < 2 && ((isBare(flat[leads]) && !flat[leads].hold) || flat[leads]._leads)) {
    leads++;
    if (!isBare(flat[leads - 1])) break; // a leading entry that also adds something brings everything at once
  }
  let cur = EMPTY();
  cur.shown = leads ? 0 : 2;
  let seen = 0;
  story.forEach((sc, i) => {
    const rows = [];
    for (let b = 0; b < sc.beats.length; b++) {
      const e = perScene[i][b] || null;
      let lead = 0;
      if (e) {
        seen++;
        if (seen <= leads) lead = seen === leads ? 2 : 1; // the last leading entry brings the ticks (one alone: everything at once)
      }
      const after = e ? grow(cur, e, lead) : cur;
      rows.push({ before: cur, after, entry: e, lead });
      cur = after;
    }
    table[sc.id] = rows;
  });
}

// ---- drawing ------------------------------------------------------------------
const YOU =
  '<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<circle cx="8" cy="4.6" r="2.9"/><path d="M2.4 14.6c.3-3.2 2.5-5 5.6-5s5.3 1.8 5.6 5z"/></svg>';
// a tick: a small check mark (an outline until that mistake has been seen caught, then green)
const TICK = '<svg viewBox="0 0 12 12" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 6.6l2.7 2.7L10 3.2"/></svg>';
const mark = (z, px) => (D.parts && D.parts.zoneMark ? D.parts.zoneMark(z, px) : "");
// the words of each part, from the steps' own labels ("part: the code repo" -> "the code repo");
// a part placed with no label (dev-data-science, the blue one) is named here
let NAMES = null;
function partNames() {
  if (NAMES) return NAMES;
  // (deck 7 round 2) the names a viewer has met, never the parts' ids ("code", "stack", "pr")
  NAMES = { warehouse: "dev-data-science", config: "__DECK_REPO_CONFIG_TITLE__", code: "__DECK_REPO_RUNBOOK_TITLE__", pr: "pull request", wrapper: "admin stack's code", module: "__DECK_REPO_MODULE_TITLE__",
    admin: "admin stack", stack: "service stack", stacks: "service stack", terraform: "Terraform", provider: "provider", workspace: "Databricks", state: "state", you: "your branch's plan" };
  for (const sc of D.scenes || []) for (const m of Array.isArray(sc.model) ? sc.model : []) if (m && Array.isArray(m.add) && typeof m.label === "string" && /^part: /.test(m.label)) for (const id of m.add) NAMES[id] = m.label.slice(6);
  return NAMES;
}
// makeView(named): one drawing of the strip. named: each place's name is printed under its tile
// (the drawer's view; the page's has no words).
function makeView(named) {
  const el = document.createElement("div");
  const rings = !!RINGS && !named;
  el.className = "strip" + (named ? " named" : "") + (rings ? " has-rings" : "");
  el.setAttribute("role", rings ? "group" : "img");
  el.title = P.NAME;
  let html = rings ? ringsHtml() + '<span class="st-div" aria-hidden="true"></span>' : "";
  for (const z of M.zones)
    html +=
      '<span class="st-zone" data-zone="' + esc(z) + '"><span class="st-tile">' + mark(z, 20) + "</span>" +
      (named ? '<span class="st-name">' + esc((D.zones && D.zones[z] && D.zones[z].name) || z) + "</span>" : "") +
      '<span class="st-dots">' + M.parts.filter((p) => p.zone === z).map((p) => '<i data-part="' + esc(p.id) + '"' + (p.blue ? ' class="blue"' : "") + "></i>").join("") +
      "</span></span>";
  if ((TICKS && !RINGS) || HAS_YOU) html += '<span class="st-sep"></span>';
  if (TICKS && !RINGS) {
    html += '<span class="st-ticks">';
    for (let i = 1; i <= TICKS; i++) html += '<i data-tick="' + i + '">' + TICK + "</i>";
    html += "</span>";
  }
  if (HAS_YOU) html += '<span class="st-you">' + YOU + "</span>";
  el.innerHTML = html;
  const node = Object.create(null);
  el.querySelectorAll(".st-zone").forEach((n) => (node["tile:" + n.dataset.zone] = n));
  el.querySelectorAll("[data-part]").forEach((n) => (node["part:" + n.dataset.part] = n));
  el.querySelectorAll("[data-tick]").forEach((n) => (node["light:" + n.dataset.tick] = n));
  node.you = el.querySelector(".st-you");
  // the rings: a ring's own mark "goal:n"; with rings the ticks are the last ring's segments
  const ringEls = [...el.querySelectorAll(".ring[data-goal]")];
  for (const r of ringEls) node["goal:" + r.dataset.goal] = r;
  if (ringEls.length) for (let i = 1; i <= TICKS; i++) node["light:" + i] = ringEls[ringEls.length - 1];
  for (const r of ringEls)
    r.addEventListener("click", (e) => {
      e.stopPropagation();
      P.drawer(!now.drawer, { force: true, goals: true });
    });
  // a pulse plays once: its class goes when it has played (so nothing pulses again when a hidden
  // drawing comes into view)
  el.addEventListener("animationend", (e) => e.target.classList && e.target.classList.remove("pulse"));
  const v = {
    el,
    // apply(state, pulses): pulses is a list of the things that just changed ("part:config",
    // "tile:github", "light:1", "you", or "all" for the whole strip), or null for none
    apply(s, pulses) {
      el.classList.toggle("no-lights", s.shown < 2);
      for (const z of M.zones) node["tile:" + z].classList.toggle("on", !!s.tiles[z]);
      for (const p of M.parts) node["part:" + p.id].classList.toggle("on", !!s.parts[p.id]);
      if (!RINGS) for (let i = 1; i <= TICKS; i++) if (node["light:" + i]) node["light:" + i].classList.toggle("on", !!s.lights[i - 1]);
      el.classList.toggle("no-tiles", s.shown < 1);
      if (node.you) node.you.classList.toggle("on", !!s.you);
      // the drawer's view names the parts placed so far, place by place (the checks: "the drawer
      // shows dots, not part names")
      if (named) {
        const pn = document.querySelector("#drawer .dr-parts");
        if (pn) {
          const names = partNames();
          const html = M.zones
            .map((z) => {
              // (parts one label placed together, "part: the four repos", are named once)
              // (a phone never shows the admin stack's code or the module repo, so its drawer leaves them out)
              const narrow = D.world && D.world.narrow, wideOnly = { wrapper: 1, module: 1 };
              const on = [...new Set(M.parts.filter((q) => q.zone === z && s.parts[q.id] && !(narrow && wideOnly[q.id])).map((q) => esc(names[q.id] || q.id)))];
              return on.length ? "<b>" + esc((D.zones && D.zones[z] && D.zones[z].name) || z) + "</b> " + on.join(", ") : "";
            })
            .filter(Boolean)
            .join(" · ");
          if (pn._html !== html) pn.innerHTML = pn._html = html;
          pn.hidden = !html;
        }
      }
      const parts = M.parts.filter((p) => s.parts[p.id]).length, lights = s.lights.filter(Boolean).length;
      // (D135) with the rings, the ticks are the last ring's segments: the week on call's problems,
      // three mistakes and a failed run (whose skill, reading its log, is no mistake caught). (D137) Each
      // lights when its problem is fixed (merge.1, merge.4, manual.1, rename.2), Friday's word ("four
      // problems, four fixes"): "met" undercounted from merge.0 to merge.3
      el.setAttribute("aria-label", P.NAME + ": " + parts + " of " + M.parts.length + " parts" + (s.shown >= 2 && TICKS ? ", " + lights + " of " + TICKS + (RINGS ? " problems fixed" : " mistakes caught") : "") + (s.shown >= 2 && s.you ? ", and you" : "") + (RINGS ? ", goals reached: " + Object.keys(s.goals || {}).length + " of " + RINGS.goals.length : ""));
      for (const n of el.querySelectorAll(".pulse")) n.classList.remove("pulse");
      el.classList.remove("pulse");
      if (pulses && pulses.length) {
        void el.offsetWidth; // start the animation again
        // "tile:github~0.4": that mark pulses 0.4 s late (an entry's own pulse list, one after another)
        for (const it of pulses) {
          const [k, late] = it.split("~");
          if (k === "all") {
            el.classList.add("pulse");
            continue;
          }
          const n = node[k] && (k.startsWith("tile:") ? node[k].firstChild : k.startsWith("goal:") || (RINGS && !named && k.startsWith("light:")) ? node[k].querySelector("svg") : node[k]);
          if (!n) continue;
          n.style.animationDelay = late ? late + "s" : "";
          n.classList.add("pulse");
        }
      }
    },
    // rings(info): each ring's state, from ringInfo()
    rings(info) {
      for (const r of info || []) {
        const b = node["goal:" + r.n];
        if (!b) continue;
        if (b.dataset.state !== r.state) b.dataset.state = r.state;
        const arc = b.querySelector(".rg-arc");
        if (arc) {
          const d = (Math.round(r.frac * 1000) / 10).toFixed(1) + " 100";
          if (arc.getAttribute("stroke-dasharray") !== d) arc.setAttribute("stroke-dasharray", d);
        }
        if (r.segs) b.querySelectorAll(".rg-seg").forEach((sg, i) => sg.classList.toggle("on", !!r.segs[i]));
        const say = "Goal " + r.n + ": " + r.short + (r.state === "done" || r.state === "past" ? ", reached" : r.state === "on" ? ", in progress" : ", not started");
        if (b.getAttribute("aria-label") !== say) b.setAttribute("aria-label", say);
      }
      el.classList.toggle("rings-off", !info || !info.length);
    },
  };
  views.push(v);
  return v;
}
// the rings' drawing: a track, an arc that fills, a solid disc with a check once reached; the last
// ring in segments (one per tick). Its number is small text (class "no": the audit counts it as a mark)
function ringsHtml() {
  const n = RINGS.goals.length;
  const seg = (k, of) => {
    const gap = of > 1 ? 16 : 0, a0 = (k * 360) / of + gap / 2, a1 = ((k + 1) * 360) / of - gap / 2;
    const pt = (a) => [12 + 9.5 * Math.sin((a * Math.PI) / 180), 12 - 9.5 * Math.cos((a * Math.PI) / 180)].map((x) => x.toFixed(2)).join(" ");
    return '<path class="rg-seg" d="M' + pt(a0) + " A9.5 9.5 0 " + (a1 - a0 > 180 ? 1 : 0) + " 1 " + pt(a1) + '"/>';
  };
  return (
    '<span class="st-rings">' +
    RINGS.goals
      .map((g) => {
        const segs = g.n === n && TICKS > 0 ? TICKS : 0;
        return (
          '<button type="button" class="ring" data-goal="' + g.n + '" data-state="off"' + (segs ? ' data-segs="' + segs + '"' : "") + ' aria-label="Goal ' + g.n + ": " + esc(g.short) + '">' +
          '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><circle class="rg-disc" cx="12" cy="12" r="10.6"/>' +
          (segs ? Array.from({ length: segs }, (_, k) => seg(k, segs)).join("") : '<circle class="rg-track" cx="12" cy="12" r="9.5"/><circle class="rg-arc" cx="12" cy="12" r="9.5" pathLength="100" stroke-dasharray="0 100" transform="rotate(-90 12 12)"/>') +
          '<text class="no rg-n" x="12" y="15.9" text-anchor="middle">' + g.n + '</text><path class="rg-chk" d="M7.4 12.3l3.1 3.1 6-6.8"/></svg></button>'
        );
      })
      .join("") +
    "</span>"
  );
}
// each ring's state at the step on screen: off (before its chapter card), on (its chapter: the arc
// fills step by step), done (reached), past (reached on a step this visit never stood on)
function ringInfo(w, s) {
  if (!RINGS || w.detail) return null;
  const i = (D.ui && D.ui.stepNumber ? D.ui.stepNumber(w.story, w.b) : 1) - 1;
  if (RINGS.mission && i <= RINGS.mission.index) return [];
  return RINGS.goals.map((g) => {
    const reached = !!(s.goals && s.goals[g.n]);
    const started = !!g.card && i >= g.card.index;
    const frac = reached ? 1 : started && g.steps ? Math.max(0, Math.min(1, (i - g.card.index) / g.steps)) : 0;
    const seen = reached && g.reached && D.state.seen && (D.state.seen[g.reached.scene + "." + g.reached.beat] || D.state.still);
    const segs = g.n === RINGS.goals.length && TICKS ? Array.from({ length: TICKS }, (_, k) => !!s.lights[k]) : null;
    return { n: g.n, short: g.short, state: reached ? (seen ? "done" : "past") : started ? "on" : "off", frac, segs };
  });
}
// what differs between two states of the strip, as the names apply() pulses
function changes(a, b) {
  const out = [];
  for (const g of RINGS ? RINGS.goals : []) if (!(a.goals && a.goals[g.n]) && b.goals && b.goals[g.n]) out.push("goal:" + g.n);
  for (const z of M.zones) if (!a.tiles[z] && b.tiles[z]) out.push("tile:" + z);
  for (const p of M.parts) if (!a.parts[p.id] && b.parts[p.id]) out.push("part:" + p.id);
  for (let i = 1; i <= TICKS; i++) if (!a.lights[i - 1] && b.lights[i - 1]) out.push("light:" + i);
  if (!a.you && b.you) out.push("you");
  return out;
}
const kindOf = (label) => (/^part:/.test(label) ? "part" : /^safeguard:/.test(label) ? "safe" : /^noted:/.test(label) ? "note" : "");
function labelHtml(label) {
  const i = label.indexOf(":"), k = kindOf(label);
  return '<i class="g ' + k + '" aria-hidden="true">' + (k === "safe" ? TICK : "") + "</i><span><b>" + esc(label.slice(0, i + 1)) + "</b>" + esc(label.slice(i + 1)) + "</span>";
}
// keyHtml(): what each mark of the strip means, each with its real glyph (for "?" and the drawer)
P.keyHtml = function () {
  if (!M) init();
  if (!M) return "";
  const glyph = (k) =>
    k === "ring" ? '<span class="st-rings key"><i class="ring-k"></i></span>'
    : k === "you" ? '<span class="st-you on">' + YOU + "</span>"
    : k.startsWith("part") ? '<span class="st-dots"><i class="' + k.replace("part", "").trim() + '"></i></span>'
    : '<span class="st-ticks"><i class="' + k.replace("tick", "").trim() + '">' + TICK + "</i></span>";
  // one line: "dot: a part of the platform · tick: a mistake caught" (and, where the story has
  // them, the blue dot and the last mark)
  const rows = P.KEYS.filter((r) => !r[0].startsWith("tick") || (TICKS && !RINGS));
  if (RINGS) rows.unshift(["ring", "rings: your three goals"]);
  if (M.parts.some((p) => p.blue)) rows.push(P.KEY_BLUE);
  if (HAS_YOU) rows.push(P.KEY_YOU);
  // (the " · " between two of them is drawn by the style sheet, and not at the start of a row)
  // (D54) with the minimap, "dot" means your change there: the strip's marks are small circles here
  const say = (t) => (D.map && D.map.has && D.map.has() ? t.replace(/^dot:/, "small circle:").replace(/^blue dot:/, "blue circle:") : t);
  return '<p class="st-key"><span class="kvs">' + rows.map((r) => '<span class="kv"><span class="k" aria-hidden="true">' + glyph(r[0]) + "</span><span>" + esc(say(r[1])) + "</span></span>").join(" ") + "</span></p>";
};

function build() {
  const box = $("platform");
  if (!box || !M) return false;
  main = makeView(false);
  const label = document.createElement("p");
  label.className = "st-label";
  label.id = "strip-label";
  label.hidden = true;
  box.replaceChildren(main.el, label);
  // a phone: the strip and its label open the drawer, like the stop's name in the top line
  box.addEventListener("click", () => {
    if (P.hasDrawer()) P.toggleDrawer();
  });
  // the drawer (a phone): the strip with its places named, what its marks mean, and the stops
  const dr = $("drawer");
  if (dr) {
    drawerView = makeView(true);
    dr.innerHTML =
      '<div class="dr-back"></div><section class="dr-in" role="dialog" aria-label="' + esc(RINGS ? "Your goals" : P.NAME) + '">' +
      (RINGS ? '<section class="dr-goals"><div class="dr-row"><p class="dr-title">Your goals</p><button type="button" class="dr-replay">Watch this step again</button></div><ol class="dr-glist"></ol></section>' : "") +
      // (D87) a phone's way to Look around this district (its top and bottom lines have no room),
      // on the row of the strip's title
      '<div class="dr-row"><p class="dr-title">' + esc(P.NAME) + '</p><button type="button" class="dr-look" hidden></button></div>' +
      '<div class="dr-strip"></div><p class="dr-parts" hidden></p><p class="st-label dr-label" hidden></p>' + P.keyHtml() + '<ol class="dr-stops"></ol></section>';
    dr.querySelector(".dr-strip").appendChild(drawerView.el);
    dr.addEventListener("click", (e) => {
      if (e.target.closest(".dr-replay")) {
        P.drawer(false);
        return void D.nav.replay();
      }
      if (e.target.closest(".dr-look")) {
        P.drawer(false);
        return void (D.ui && D.ui.toggleLook && D.ui.toggleLook());
      }
      const b = e.target.closest("button[data-st]");
      if (b) {
        P.drawer(false);
        D.nav.goto(D.stations[b.dataset.st].story);
      } else if (!e.target.closest(".dr-in")) P.drawer(false);
    });
  }
  window.addEventListener("resize", () => {
    if (!P.hasDrawer()) P.drawer(false);
    now.key = "";
    now.step = ""; // drawn again as on arrival: no pulse
    P.tick();
  });
  return true;
}

// where the deck is on the strip now: the row of the current step, and whether its entry has
// landed. One object, filled again on every call (it runs every frame: nothing is allocated).
const W = { story: null, b: 0, row: null, landed: false, detail: false };
function where() {
  const st = D.state, cur = D.current && D.order && D.current();
  if (!cur || !table) return null;
  const detail = cur.act === "detail";
  const story = detail ? D.byId[D.stations[cur.station].story] : cur;
  const rows = table[story.id];
  if (!rows || !rows.length) return null;
  const b = detail ? rows.length - 1 : Math.max(0, Math.min(st.beat, rows.length - 1));
  W.story = story;
  W.b = b;
  W.row = rows[b];
  // a question step: the entry lands when the viewer has picked, so it cannot give the answer away
  const beat = story.beats[b];
  const land = W.row.entry && W.row.entry.land != null ? W.row.entry.land : LAND; // an entry's own `land`, or two thirds
  W.landed = detail || !W.row.entry || (beat && beat.predict ? st.picks[story.id + "." + b] != null : st.p >= land - 1e-6);
  W.detail = detail;
  return W;
}

// Deck.strip.at(): what is on the strip now: { shown (0 none, 1 tiles and dots, 2 all of it),
// tiles: { github: true }, parts: { config: true }, lights: [true, ...] (index 0 is tick 1),
// notes: [true, ...] (index 0 is checklist line 1), you }. The same object until the strip
// changes: read it, never change it. For a scene's update(): it follows the step's progress.
P.at = function () {
  if (!table) init();
  const w = P.on ? where() : null;
  return w ? (w.landed ? w.row.after : w.row.before) : EMPTY();
};
// Deck.strip.lit(n) (also .ticked(n)): is tick n green now, that is: has mistake n been seen
// caught?   Deck.strip.has(id): is that part placed now?
// Deck.strip.noted(n): has checklist line n been gained?
P.lit = (n) => !!P.at().lights[n - 1];
P.ticked = P.lit;
P.has = (id) => !!P.at().parts[id];
P.noted = (n) => !!P.at().notes[n - 1];

function init() {
  if (table) return;
  prepare();
  if (P.on && !build()) P.on = false;
  document.body.classList.toggle("has-strip", P.on);
  // with no 3D picture nothing calls tick() every frame: do it here
  if (P.on && !(D.world && D.world.ok)) {
    const loop = () => {
      P.tick();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
}

// UI.show calls this whenever the deck goes to a step.
P.onShow = function (sc) {
  init();
  if (!P.on) return;
  P.drawer(false);
  // the drawer lists the stops (of this chapter, in a deck that still has more than one)
  const ol = $("drawer") && $("drawer").querySelector(".dr-stops");
  if (ol && sc) {
    const here = sc.station;
    // only the stops reached so far are named (30-ui.js: UI.reached)
    const reached = (st) => !D.ui || !D.ui.isReached || D.ui.isReached(st) || st.key === here;
    ol.innerHTML = D.stationList
      .filter((s) => !s.world && s.chapter === sc.chapter && reached(s))
      .map((s) => '<li><button type="button" data-st="' + esc(s.key) + '"' + (s.key === here ? ' aria-current="step"' : "") + "><span>" + esc(s.name) + "</span></button></li>")
      .join("");
  }
  P.tick(); // the step's rows are reserved before the page's words are measured
};

// Called once a frame (from kit._placeLabels, before the labels are laid out). Cheap: it does
// nothing until the step, or whether its entry has landed, changes.
P.tick = function () {
  if (!P.on || !main) return;
  const w = where();
  if (!w) return;
  const st = D.state, t = performance.now();
  const quiet = st.still || st.reduced;
  const box = $("platform");
  if (w.row !== now.row || w.landed !== now.landed || w.detail !== now.detail || !now.key) {
    const stepId = w.story.id + "." + w.b + (w.detail ? "d" : "");
    const key = stepId + (w.landed ? "+" : "-");
    const same = now.step === stepId; // the entry landed while we watched (not: we arrived on a finished step)
    now.row = w.row;
    now.landed = w.landed;
    now.detail = w.detail;
    const s = w.landed ? w.row.after : w.row.before;
    const e = !w.detail && w.landed ? w.row.entry : null;
    const diff = e ? changes(w.row.before, w.row.after) : [];
    let pulses = null;
    if (e && same && !quiet && s.shown > 0 && !w.row.lead) pulses = diff.length ? diff : isBare(e) && !e.pulse ? ["all"] : null;
    // the entry's own pulse list (marks already there), after what it changed
    if (e && e.pulse && same && !quiet && s.shown > 0) pulses = (pulses || []).concat(e.pulse.map((k, i) => (e.pulse.length > 1 && k.indexOf("~") < 0 ? k + "~" + (i * 0.2).toFixed(1) : k)));
    // the drawer's drawing pulses only while it is open
    for (const v of views) v.apply(s, v === drawerView && !now.drawer ? null : pulses);
    now.rings = ringInfo(w, s);
    if (RINGS) main.rings(now.rings);
    now.state = s;
    // the label: its words are set from the step's start (its row is reserved); it shows when the entry lands
    const own = !w.detail && w.row.entry && w.row.entry.label ? w.row.entry.label : "";
    now.label = e && e.label ? e.label : "";
    for (const el of [$("strip-label"), $("drawer") && $("drawer").querySelector(".dr-label")]) {
      if (!el) continue;
      const isMain = el.id === "strip-label", say = isMain ? own : now.label;
      if (say) el.innerHTML = labelHtml(say);
      el.hidden = !say;
    }
    now.own = own;
    // a phone: the strip shows in place of the top line when a part or a safeguard lands (not for
    // a checklist line), and has its own row for the whole of a step that holds it
    const moved = e && (diff.length > 0 || w.row.lead > 0 || isBare(e));
    // (Round 8 polish: on a phone every step holds it, so the top line and its step count never
    // give their place to it; the strip has its own row under the top line)
    now.hold = !w.detail && (isPhone() || !!(w.row.entry && w.row.entry.hold));
    now.inUntil = moved && !now.hold ? (st.still ? Infinity : t + STAY) : 0;
    now.key = key;
    now.step = stepId;
    // the step whose entry brings the strip in: on a phone its row is kept from the step's start
    // (empty until the entry lands), so the words and the screen never move inside the step
    const coming = s.shown < 1 && !w.detail && w.row.lead > 0 && isPhone();
    const ringsOn = !!(now.rings && now.rings.length);
    box.hidden = (s.shown < 1 && !coming && !ringsOn) || w.detail || (!!RINGS && isPhone() && !ringsOn);
    document.body.classList.toggle("has-rings", !!RINGS);
    box.classList.toggle("coming", coming);
    if (coming) for (const v of views) if (v !== drawerView) v.apply(w.row.after, null);
    dirty();
  }
  const on = !w.detail && (now.state.shown > 0 || box.classList.contains("coming") || !!(now.rings && now.rings.length));
  const over = on && !now.hold && t < now.inUntil, held = on && now.hold;
  const cls = (over ? "over " : "") + (held ? "held " : "") + (now.own ? "has-label " : "") + (now.label ? "said" : "");
  if (cls !== now.cls) {
    now.cls = cls;
    box.classList.toggle("over", over);
    box.classList.toggle("held", held);
    box.classList.toggle("has-label", !!now.own);
    box.classList.toggle("said", !!now.label);
    document.body.classList.toggle("strip-over", over); // a phone: the top line gives its place to the strip
    dirty();
  }
};
// the strip or its label changed: the page labels are laid out again, now and once a fade has finished
function dirty() {
  if (D.kit && D.kit._labelsDirty) D.kit._labelsDirty();
  clearTimeout(now.timer);
  if (!D.state.still) now.timer = setTimeout(() => D.kit && D.kit._labelsDirty && D.kit._labelsDirty(), 380);
}

// ---- the drawer (a phone, or a short window) ---------------------------------------
P.drawer = function (open, o) {
  const dr = $("drawer");
  if (!dr || !P.on) return false;
  // a wide screen opens it too, from a ring (its "Your goals")
  open = !!open && (isPhone() || isShort() || !!(o && o.force && RINGS));
  if (open === now.drawer) return open;
  now.drawer = open;
  dr.hidden = !open;
  dr.classList.toggle("wide", open && !isPhone() && !isShort());
  // (the drawer lies over a card: a card is the page's top layer otherwise)
  document.body.classList.toggle("drawer-open", open);
  const btn = document.querySelector("#rail li.on button");
  if (btn) btn.setAttribute("aria-expanded", open ? "true" : "false");
  if (open) {
    fillGoals();
    if (drawerView && now.state) drawerView.apply(now.state, null);
    dr.querySelector(".dr-in").scrollTop = 0;
    const first = dr.querySelector("button[aria-current]") || dr.querySelector("button");
    if (first) first.focus({ preventScroll: true });
  }
  return open;
};
P.drawerOpen = () => now.drawer;
// the drawer's "Your goals": each goal's sentence, how far, its lesson once reached
function fillGoals() {
  const box = $("drawer") && $("drawer").querySelector(".dr-goals");
  if (!box || !RINGS || !D.ui || !D.ui.goalInfo) return;
  const info = D.ui.goalInfo();
  box.querySelector(".dr-glist").innerHTML = info
    .map(
      (g) =>
        '<li data-state="' + (g.reached ? "done" : g.started ? "on" : "off") + '"><i class="dr-n" aria-hidden="true">' + (g.reached ? TICK : g.n) + '</i><div><p class="dr-g">' + esc(g.long) +
        ' <span class="dr-s">' + esc(g.reached ? "\u2713 reached" : g.state) + "</span></p>" + (g.reached ? '<p class="dr-l">' + (D.rich ? D.rich(g.learned) : esc(g.learned)) + "</p>" : "") + "</div></li>"
    )
    .join("");
  // (D123) no countdown: the drawer never says how many minutes are left
}
// the rings on the page, in px, for the mission card's goals flying in (30-ui.js) and the audit
P.ringRects = function () {
  if (!main || !RINGS) return [];
  return [...main.el.querySelectorAll(".ring[data-goal]")].map((r) => {
    const b = r.getBoundingClientRect();
    return { l: b.left, t: b.top, r: b.right, b: b.bottom };
  });
};
P.pulseRing = function (n) {
  const r = main && main.el.querySelector('.ring[data-goal="' + n + '"] svg');
  if (!r || D.state.reduced) return;
  r.classList.remove("pulse");
  void r.getBoundingClientRect();
  r.classList.add("pulse");
};
// has goal n been reached on the step on screen (its entry landed)?
P.goalOn = (n) => !!P.at().goals[n];
P.hasRings = () => !!RINGS;
// ringAudit(): { shown, row: the rings' box, strip, rings: [{ n, state, l, t, r, b }] }
P.ringAudit = function () {
  if (!main || !RINGS) return null;
  const vis = (el) => el && el.offsetParent !== null && getComputedStyle(el).visibility !== "hidden";
  const box = (el) => {
    const b = el.getBoundingClientRect();
    return { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom) };
  };
  const row = main.el.querySelector(".st-rings");
  if (!vis(row) || main.el.classList.contains("rings-off") || $("platform").hidden) return { shown: false };
  return { shown: true, row: box(row), strip: box(main.el), rings: [...row.querySelectorAll(".ring")].map((r) => Object.assign({ n: +r.dataset.goal, state: r.dataset.state }, box(r))) };
};
P.toggleDrawer = () => P.drawer(!now.drawer);
// can the rail's current stop open the drawer? (a phone or a short window, and a deck that has a strip)
P.hasDrawer = () => P.on && (isPhone() || isShort()) && !!$("drawer");

// wideBottom(): on a wide screen, the bottom of the strip's row in px (a panel on the stage starts
// under it). The same number before the strip has appeared, so a screen stands in one place
// from the first step to the last. 0 on a phone, in a short window and in a deck with no strip.
P.wideBottom = function () {
  if (!P.on || isPhone() || isShort()) return 0;
  if (main && main.el.offsetParent !== null) {
    const b = main.el.getBoundingClientRect();
    if (b.height > 4) now.wideB = Math.round(b.bottom);
  }
  return now.wideB || 84;
};

// ---- for the label layout and the audit ---------------------------------------------
// rects(): the strip and its label as page furniture, in the shape of UI.rects():
// kind "strip" (id "strip") and kind "striplabel" (id "strip.label").
P.rects = function () {
  const out = [];
  if (!P.on || !main) return out;
  const seen = (el) => {
    if (!el || el.hidden || el.offsetParent === null) return null;
    const cs = getComputedStyle(el);
    if (cs.visibility === "hidden" || parseFloat(cs.opacity) < 0.02) return null;
    const b = el.getBoundingClientRect();
    return b.width > 4 && b.height > 4 ? { l: b.left, t: b.top, r: b.right, b: b.bottom } : null;
  };
  const a = seen(main.el);
  if (a) out.push(Object.assign({ id: "strip", kind: "strip", lines: [Object.assign({}, a)], size: 0, text: P.NAME, chrome: true }, a));
  const lab = $("strip-label"), b = seen(lab);
  if (b) out.push(Object.assign({ id: "strip.label", kind: "striplabel", lines: [Object.assign({}, b)], size: parseFloat(getComputedStyle(lab).fontSize) || 0, text: now.label }, b));
  return out;
};
// audit(): what tools/audit.mjs needs beyond rects(): the state, and where the strip lives in
// the drawer (a phone, a short window) the drawer, opened, measured and closed again:
// { on, shown, phone, short, over (it stands in place of the top line), held (it has its own
// row), label, width, drawer: { panel, strip, label, texts: [{ what, size, upper, l, t, r, b }] } }.
P.audit = function () {
  const out = { on: P.on, shown: now.state ? now.state.shown : 0, phone: isPhone(), short: isShort(), over: /over/.test(now.cls), held: /held/.test(now.cls), label: now.label, hold: now.hold, width: main ? Math.round(main.el.getBoundingClientRect().width) : 0 };
  if (!P.on || !out.shown || !P.hasDrawer()) return out;
  const was = now.drawer, dr = $("drawer");
  P.drawer(true);
  const box = (el) => {
    if (!el || el.hidden) return null;
    const b = el.getBoundingClientRect();
    return { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom) };
  };
  const texts = [];
  for (const el of dr.querySelectorAll(".dr-title, .dr-label span, .st-name, .st-key .kv > span:last-child, .dr-stops button span")) {
    if (el.closest("[hidden]") || !el.textContent.trim()) continue;
    const cs = getComputedStyle(el);
    texts.push(Object.assign({ what: el.textContent.trim().slice(0, 40), size: Math.round(parseFloat(cs.fontSize) * 10) / 10, upper: cs.textTransform === "uppercase" }, box(el)));
  }
  const inner = dr.querySelector(".dr-in");
  out.drawer = { panel: box(inner), strip: box(drawerView.el), label: box(dr.querySelector(".dr-label")), texts, scrolls: inner.scrollHeight > inner.clientHeight + 1 };
  P.drawer(was);
  return out;
};
