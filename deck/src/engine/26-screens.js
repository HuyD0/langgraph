// The screens: what is on somebody's monitor at a step, drawn flat by the page with the
// product's real words (Round 8: design/ROUND8-GROUNDED.md sections 2, 3 and 9.1; design/ROUND8.md
// D12 to D18; words from content/FACTS-SURFACES.md). The API for scene writers is
// design/api/screens.md.
//
//   Deck.parts.screen(kit, opts)      the one screen of a scene: a kit.panel on the stage   -> scr
//   Deck.screens.<builder>(o)         a pure function: the fields of one product screen, as
//                                     { zone, title, titlePhone, tag, clock, cols, lines, phone, strip }
//   Deck.parts.stateGlyph(state, px)  the State drawing: ring = Stopped, ring and turning arc =
//                                     Starting or Stopping, ring and filled dot = Running
//   Deck.parts.creatureMark(px)       the creature's small red drawing, for a row's gutter
//
// Rules this file keeps:
//   - a builder is a pure function of what it is given: no state, no DOM, nothing animated by
//     itself. A scene calls it every frame and passes the result to scr.show(), which compares a
//     key and touches the page only when something changed (kit.panel redraws only the rows that
//     changed);
//   - every word on a control or a state is the product's own (FACTS-SURFACES); words that are
//     the deck's own are dim `say` rows; text no tool printed carries the tag "sample output";
//   - plan, apply, file and check lines come from the embedded sources by key and line number
//     (Deck.lines), never retyped;
//   - blue is only what you typed; one band (`hot`) and one creature mark (`mistake`) a screen;
//   - a row that changes inside a step keeps its height (a line not printed yet keeps its room;
//     a button swapped for words stays as tall), so nothing moves on a phone;
//   - each builder gives a `phone` list of five rows or fewer, four on a question step (a wrapped
//     line counts as two; ROUND8-OVERVIEW Version 6).
//   - (Version 7) every control a step's move taps and every cell a step's ⊕ names has an id
//     (design/api/screens.md section 11): a row's `id`, or a piece of a row's text given an id by
//     the row's `cells: [{ id, t }]` (wrapped in a span by Deck.parts.screen, every frame). The
//     page attaches the taps and the ⊕ (10-kit.js); a builder only names them. This file's own
//     row looks are in its own <style> (SCREEN_CSS), never in style.css

const D = Deck;
D.parts = D.parts || {};
const SC = (D.screens = D.screens || {});
let showN = 0; // fresh keys for a screen spec that is not JSON-able (show())

// ---------------------------------------------------------------------------
// Words and names used by more than one screen (FACTS-SURFACES; design/ROUND8.md D2)
// ---------------------------------------------------------------------------
const W = (SC.WORDS = {
  stack: "__DECK_STACK_SERVICE__",
  foundation: "__DECK_STACK_FOUNDATION__",
  adminStack: "__DECK_STACK_ADMIN__",
  repo: "__DECK_REPO_CONFIG_NAME__",
  branch: "add-data-science-warehouse",
  prTitle: "Add data science warehouse (__DECK_ENV_DEV__)",
  check: "config keys match the layers", // the job's real name (ci.yml:17)
  workflow: "ci",
  workspace: "dbx-dev",
  account: "sttfstatedev0000",
  container: "tfstate",
  blob: "__DECK_ENV_DEV__/databricks-service.tfstate",
  // (ROUND8.md D62) your team's warehouses file in dev's folder; dev.yml is gone
  file: "example/config-repo/environments/dev/platform-team/warehouses.yml",
  before: "example/before/config-repo/environments/dev/platform-team/warehouses.yml",
  // the two mistake copies of the file: their keys are looked up by their ending (keyOf)
  typo: "mistyped-key/config-repo/environments/dev/platform-team/warehouses.yml",
  rename: "renamed-key/config-repo/environments/dev/platform-team/warehouses.yml",
  ticket: "the data science team needs a SQL warehouse in __DECK_ENV_DEV__",
  terraformName: "`databricks_sql_endpoint` is Terraform's name for a SQL warehouse",
  teammateOnly: "a teammate confirms, not the author",
});
// Spacelift's run states (FACTS-SURFACES 4.3), and nothing else
const RUN_STATES = ["Queued", "Ready", "Preparing", "Initializing", "Planning", "Unconfirmed", "Confirmed", "Applying", "Finished", "Discarded", "Failed", "Stopped", "Canceled", "Skipped"];
// a warehouse's states (FACTS-SURFACES 7.2), as the UI writes them
const WH_STATES = { stopped: "Stopped", starting: "Starting", running: "Running", stopping: "Stopping" };
SC.RUN_STATES = RUN_STATES;
SC.WAREHOUSE_STATES = Object.keys(WH_STATES).map((k) => WH_STATES[k]);

// one escaper for text and attributes (00-core.js: & < > and ")
const esc = D.esc, attr = D.esc;
// `code` in backticks, **bold**; nothing else
const rich = (t) =>
  esc(t)
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>");
// a value that must not break at its hyphen (2X-Small, add-data-science-warehouse, sttfstatedev0000)
// (a dot stays a place to break: a long file name may wrap after "databricks-foundation.")
const nobreak = (html) => html.replace(/([A-Za-z0-9_]+(?:-[A-Za-z0-9_]+)+)/g, '<span class="sc-nw">$1</span>').replace(/\.(?=[a-z])/g, ".<wbr>");

// ---------------------------------------------------------------------------
// Deck.parts.stateGlyph(state, px): the State drawing, as an inline SVG string. One drawing for
// the State cell on a screen and the lamp on the unit (24-warehouse.js builds its lamp from
// SHAPES): on a 16 x 16 grid, a ring of radius 5.6 and stroke 1.8; Running adds a filled dot of
// radius 3.2; Starting and Stopping add a quarter arc (12 to 3 o'clock) of stroke 2.4 that turns
// (a still picture and reduced motion show it standing at 12 to 3). Colour: currentColor.
// ---------------------------------------------------------------------------
const GLYPH_OF = { stopped: "ring", starting: "arc", stopping: "arc", running: "dot" };
D.parts.stateGlyph = function (state, px) {
  px = px || 16;
  const kind = GLYPH_OF[String(state || "").toLowerCase()] || "ring";
  return (
    '<svg class="sg sg-' + kind + '" viewBox="0 0 16 16" width="' + px + '" height="' + px + '" aria-hidden="true">' +
    '<circle cx="8" cy="8" r="5.6" fill="none" stroke="currentColor" stroke-width="1.8"' + (kind === "arc" ? ' opacity=".45"' : "") + "/>" +
    (kind === "dot" ? '<circle cx="8" cy="8" r="3.2" fill="currentColor"/>' : "") +
    (kind === "arc" ? '<path class="sg-arc" d="M8 2.4A5.6 5.6 0 0 1 13.6 8" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>' : "") +
    "</svg>"
  );
};
// the numbers, for a 3D lamp drawn from the same shapes (16 x 16 grid, centre 8, 8)
D.parts.stateGlyph.SHAPES = { grid: 16, ring: { r: 5.6, stroke: 1.8 }, dot: { r: 3.2 }, arc: { r: 5.6, stroke: 2.4, from: 0, to: 90, turn: 1.1 } };
D.parts.stateGlyph.kind = (state) => GLYPH_OF[String(state || "").toLowerCase()] || "ring";

// ---------------------------------------------------------------------------
// Deck.parts.creatureMark(px): the creature's small red drawing (18px: a row's gutter). It is
// the creature's own mark from 02-guide.js (Deck.parts.creature.mark), read when it is called;
// a build without that file gets the same drawing from here, so a mark is never another creature.
// ---------------------------------------------------------------------------
function ownCreatureMark(px) {
  px = px || 18;
  const red = (D.tokens && D.tokens.fail) || "#ff8f9e", dark = "#0b0a12", white = "#f1fbff";
  const box = (x, y, w, h) => '<path d="M' + (x + 1.1) + "," + y + " H" + (x + w - 1.1) + " Q" + (x + w) + "," + y + " " + (x + w) + "," + (y + 1.1) + " V" + (y + h) + " H" + x + " V" + (y + 1.1) + " Q" + x + "," + y + " " + (x + 1.1) + "," + y + 'Z" fill="' + dark + '" stroke="' + red + '" stroke-width="1.15" stroke-linejoin="round"/>';
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" class="creature-mark" viewBox="0 0 18 18" width="' + px + '" height="' + px + '" aria-hidden="true" style="vertical-align:middle">' +
    box(0.9, 11.6, 15.4, 5.6) + box(3.4, 6.0, 13.8, 5.6) + box(1.9, 0.8, 11.4, 5.2) +
    '<circle cx="5.9" cy="3.5" r="1.45" fill="' + white + '"/><circle cx="6.2" cy="3.5" r="0.6" fill="' + red + '"/>' +
    '<circle cx="12.6" cy="8.7" r="1.15" fill="' + white + '"/><circle cx="12.85" cy="8.7" r="0.5" fill="' + red + '"/>' +
    '<path d="M4.4,13.7 l1.15,1.3 1.15,-1.3 1.15,1.3 1.15,-1.3 1.15,1.3 1.15,-1.3 1.15,1.3 1.15,-1.3" fill="none" stroke="' + white + '" stroke-width="0.75"/>' +
    "</svg>"
  );
}
D.parts.creatureMark = function (px) {
  const c = D.parts.creature;
  return c && typeof c.mark === "function" ? c.mark(px || 18) : ownCreatureMark(px);
};

// the person chip's small picture: the developer's head (02-guide.js), or a plain head
function personMark(who) {
  if (who === "you" && typeof D.parts.developerMark === "function") return D.parts.developerMark(18);
  return '<svg viewBox="0 0 18 18" width="18" height="18" aria-hidden="true"><circle cx="9" cy="7" r="3.4" fill="currentColor" opacity=".8"/><path d="M2.8 17.2c.6-3.6 3.1-5.6 6.2-5.6s5.6 2 6.2 5.6z" fill="currentColor" opacity=".8"/></svg>';
}

// ---------------------------------------------------------------------------
// The row kinds a screen is made of (kit.panel.rows; registered once, when the page has a kit).
// Every kind is plain data in, HTML out; hot, mistake, id, sep and minRows work on all of them.
// ---------------------------------------------------------------------------
const PILL = { pass: 1, fail: 1, warn: 1, busy: 1, off: 1 };
const pill = (p) => {
  if (!p) return "";
  const t = typeof p === "string" ? p : p.t, k = typeof p === "string" ? "" : p.kind;
  return '<span class="pill' + (PILL[k] ? " " + k : "") + '"' + (p.id != null ? ' data-id="' + attr(p.id) + '"' : "") + ">" + esc(t) + "</span>";
};
const btn = (b) => {
  const o = b && typeof b === "object" ? b : { t: b };
  return '<span class="btn' + (o.primary ? " primary" : "") + (o.off ? " off" : "") + (o.pressed ? " pressed" : "") + '"' + (o.id != null ? ' data-id="' + attr(o.id) + '"' : "") + ">" + esc(o.t) + "</span>";
};
const chip = (who, t) => '<span class="sc-who">' + personMark(who) + "<b>" + esc(who) + "</b></span>" + (t ? '<span class="sc-words">' + rich(t) + "</span>" : "");
// a line of code: its number, its diff mark, its text (a line being typed: `chars` show, the
// rest keeps its room unseen, a caret after the typed part)
// a long name may break after an underscore or a dot, never inside a word
// (D105) and before a "[", as the panels break an address (10-kit.js), so
// local.team_names[dirname(f)] breaks before its index, not inside a name
const codeBreaks = (h) => (D.kit && D.kit._wbr ? D.kit._wbr(h) : h);
function codeHtml(d) {
  const text = String(d.t == null ? "" : d.t);
  const lead = /^ */.exec(text)[0].length, rest = text.slice(lead);
  let html;
  const caret = d.caret ? '<i class="pp-caret" aria-hidden="true"></i>' : "";
  if (d.chars != null) {
    const n = Math.max(0, Math.min(rest.length, Math.round(d.chars) - lead));
    html = esc(rest.slice(0, n)) + caret + (n < rest.length ? '<span class="pp-ghost">' + esc(rest.slice(n)) + "</span>" : "");
  } else html = (rest ? codeBreaks(esc(rest)) : "​") + caret;
  return (
    (d.mistake ? '<span class="sc-cm" aria-hidden="true">' + D.parts.creatureMark(18) + "</span>" : "") +
    '<span class="no">' + (d.no != null ? esc(d.no) : "") + "</span>" +
    '<span class="mk' + (d.mark === "+" ? " add" : d.mark === "-" ? " del" : "") + '">' + esc(d.mark || "") + "</span>" +
    '<span class="pp-tx" style="--in:' + lead + '">' + html + (d.gloss ? ' <span class="pp-gloss">' + rich(String(d.gloss)) + "</span>" : "") + "</span>"
  );
}
function track(d) {
  // chips: [{ t, done, lit, kind, phone }] ; lit kinds: on, warn, pass, fail, gone. A chip with
  // phone: false is left out on a phone (the track there: the chip before, the current, the next)
  const draw = (list) =>
    list
      .map((c, i) => {
        const cls = c.done ? " done" : c.lit ? " lit " + (c.kind || "on") : " later";
        return (i ? '<i class="sc-sep" aria-hidden="true">›</i>' : "") + '<span class="sc-chip' + cls + '"' + (c.id ? ' data-id="' + attr(c.id) + '"' : "") + ">" + (c.done ? "✓ " : "") + esc(c.t) + "</span>";
      })
      .join("");
  const all = d.chips || [], few = all.filter((c) => c.phone !== false);
  return few.length === all.length ? draw(all) : '<span class="sc-wide sc-trk">' + draw(all) + '</span><span class="sc-phone sc-trk">' + draw(few) + "</span>";
}
function dayCells(cells, tone) {
  let h = "";
  for (let i = 0; i < 24; i++) {
    const v = Math.max(0, Math.min(1, +cells[i] || 0));
    const tn = Array.isArray(tone) ? (tone[i] ? "red" : "bone") : tone || "bone";
    h += '<i class="' + (v > 0 ? "on " + tn : "") + '"' + (v > 0 && v < 1 ? ' style="--f:' + v.toFixed(2) + '"' : "") + "></i>";
  }
  return h;
}

// GitHub's branch-or-tag selector's small drawing: two dots on a line, one off to the side
const BRANCH_ICON = '<svg class="sc-bri" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><circle cx="4.5" cy="3.5" r="1.8" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="4.5" cy="12.5" r="1.8" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="11.5" cy="5" r="1.8" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M4.5 5.3v5.4M11.5 6.8c0 3-4.5 2.2-6.5 4" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>';
const KINDS = {
  // a heading row: { row: "title", t, by, badge: { t, kind }, side: { who, t } }
  title: (d) =>
    '<span class="sc-t">' + rich(d.t || "") + "</span>" +
    (d.by ? '<span class="sc-by">' + rich(d.by) + "</span>" : "") +
    (d.side ? '<span class="sc-side">' + chip(d.side.who, d.side.t) + "</span>" : "") +
    (d.button ? '<span class="sc-tbtn">' + btn(d.button) + "</span>" : "") +
    (d.badge ? pill(d.badge) : ""),
  // a person and what they did: { row: "who", who: "you" | "teammate" | "someone", t, done: { t, kind } }
  who: (d) => chip(d.who || "someone", d.t) + (d.done ? pill(typeof d.done === "string" ? { t: d.done, kind: "pass" } : d.done) : ""),
  // the deck's own words, dim: { row: "say", t, typed } (styled apart from the product's: italic, a
  // thin bar); typed: a piece of t drawn blue, what is yours (module.4's "your branch")
  say: (d) => {
    const t = String(d.t || ""), i = d.typed ? t.indexOf(d.typed) : -1;
    const html = i < 0 ? rich(t) : rich(t.slice(0, i)) + '<span class="sc-typed">' + rich(d.typed) + "</span>" + rich(t.slice(i + d.typed.length));
    return '<span class="pp-tx">' + html + "</span>";
  },
  // the product's own small print (a pull request's "you merged 1 commit into main ..."): { row: "meta", t }
  // (D179, E12) gloss: its plain reading after it, whole
  // (D180) glossWait: the gloss keeps its room, unseen, until the line it reads out is true (path.10: "now in `main`" once
  // merged), so the row never changes its height
  meta: (d) => '<span class="pp-tx">' + rich(d.t || "") + (d.gloss ? ' <span class="pp-gloss"' + (d.glossWait ? ' style="visibility:hidden"' : "") + ">" + rich(String(d.gloss)) + "</span>" : "") + "</span>",
  // a run's states: { row: "track", chips: [{ t, done, lit, kind, phone }] }
  track: (d) => track(d),
  // a label and a control: { row: "field", label, value, mono, glyph: state, box: { on, id }, num: { t, off }, t, after }
  field: (d) => {
    let ctl = "";
    if (d.glyph) ctl += '<span class="sc-st">' + D.parts.stateGlyph(d.glyph, 16) + esc(WH_STATES[String(d.glyph).toLowerCase()] || d.glyph) + "</span>";
    if (d.box) ctl += '<span class="sc-box' + (d.box.on ? " on" : "") + '"' + (d.box.id ? ' data-id="' + attr(d.box.id) + '"' : "") + ">" + (d.box.on ? '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M3.2 8.4l3 3 6.6-7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>' : "") + "</span>";
    if (d.value != null) ctl += '<span class="' + (d.mono ? "sc-mono" : "sc-val") + '">' + nobreak(esc(d.value)) + "</span>";
    if (d.t != null || d.num) ctl += '<span class="sc-ftx' + (d.off ? " off" : "") + (d.warn ? " warn" : "") + '">' + esc(d.t || "") + (d.num ? ' <span class="sc-num' + (d.num.off ? " off" : "") + '">' + esc(d.num.t) + "</span> " : "") + esc(d.after || "") + "</span>";
    return '<span class="sc-lbl">' + esc(d.label || "") + '</span><span class="sc-ctl-in">' + ctl + "</span>";
  },
  // a strip of 24 cells: { row: "day", label, cells: [24 x 0..1], tone: "bone" | "red" | [24 x 0/1: red], ends: ["03:00", "03:00"] }
  day: (d) =>
    '<span class="sc-lbl">' + esc(d.label || "") + "</span>" +
    (d.ends ? '<span class="sc-ends"><span>' + esc(d.ends[0]) + "</span><span>" + esc(d.ends[1]) + "</span></span>" : '<span class="sc-cells">' + dayCells(d.cells || [], d.tone) + "</span>"),
  // a check on a pull request: { row: "check", name, lead, state, required, dim }
  check: (d) => {
    const st = String(d.state || "");
    // a finished proposed run with no changes reports success: GitHub draws it with the green tick
    // (FACTS-SURFACES 2.3); its pill still says No changes
    // (V9, ROUND8.md D56) a finished proposed run whose plan has changes ("1 to add") reports success
    // too: the tick, but a plain pill (a plan's + is never the pass colour)
    const sums = /\bto (add|change|destroy)\b/.test(st);
    const icon = st === "passed" || st === "No changes" || sums ? "✓" : st === "failed" ? "✕" : st === "in progress" ? "◌" : "○";
    const kind = st === "passed" || st === "No changes" ? "pass" : st === "failed" ? "fail" : st === "in progress" ? "busy" : "";
    return (
      '<span class="sc-ic ' + (kind || "q") + (d.dim ? " dim" : "") + '" aria-hidden="true">' + icon + "</span>" +
      '<span class="sc-cn' + (d.dim ? " dim" : "") + '">' + (d.lead ? '<span class="sc-lead">' + esc(d.lead) + "</span> · " : "") + nobreak(esc(d.name || "")) + (d.sub ? ' <span class="sc-by">' + esc(d.sub) + "</span>" : "") + (d.required ? ' <span class="sc-req">Required</span>' : "") + "</span>" +
      pill({ t: st, kind }) +
      // (D179, the opening plan E12) the check's plain reading, whole, on a line of its own under it
      (d.gloss ? '<span class="pp-gloss sc-rgl">' + rich(String(d.gloss)) + "</span>" : "")
    );
  },
  // output a tool printed, one line: { row: "out", t, tone: "fail" | "dim", chars }
  // (D179, the opening plan E11) gloss: its plain reading beside it, whole (glossWait: its room kept, unseen, until
  // the line is printed); the gloss is the deck's words, in the gloss's own ink, never the output's tone
  out: (d) => {
    const t = String(d.t || "");
    const n = d.chars == null ? t.length : Math.max(0, Math.min(t.length, Math.round(d.chars)));
    return '<span class="pp-tx' + (d.tone ? " sc-" + d.tone : "") + '">' + (esc(t.slice(0, n)) || "​") + (n < t.length ? '<span class="pp-ghost">' + esc(t.slice(n)) + "</span>" : "") +
      (d.gloss ? ' <span class="pp-gloss"' + (d.glossWait || n < t.length ? ' style="visibility:hidden"' : "") + ">" + rich(String(d.gloss)) + "</span>" : "") + "</span>";
  },
  // a run in a stack's list: { row: "run", title, by, state, kind, delta: [add, change, destroy], blockedBy, none }
  run: (d) =>
    '<span class="sc-r1"><span class="sc-t">' + rich(d.title || "") + "</span>" + pill({ t: d.state, kind: d.kind }) + "</span>" +
    '<span class="sc-r2"><span class="sc-by">' + rich(d.by || "") + "</span>" +
    (d.none ? ' <span class="sc-mono">No changes.</span>' : d.delta ? ' <span class="sc-delta sc-wide"><b class="pm add">+' + d.delta[0] + '</b> <b class="pm chg">~' + d.delta[1] + '</b> <b class="pm del">-' + d.delta[2] + "</b></span>" : "") +
    (d.blockedBy ? ' <span class="sc-by">blocked by</span> <span class="sc-t2">' + rich(d.blockedBy) + "</span>" : "") +
    "</span>",
  // a stack's setting: { row: "env", name, value, typed (the part you typed, blue), secret }
  env: (d) => {
    let v = "";
    if (d.secret) v = '<span class="pill off">secret</span>';
    else {
      const val = String(d.value == null ? "" : d.value), i = d.typed ? val.indexOf(d.typed) : -1;
      const fmt = (s) => nobreak(esc(s)).replace(/([,:])(?=[^ ])/g, "$1<wbr>");
      v = i < 0 ? fmt(val) : fmt(val.slice(0, i)) + '<span class="sc-typed">' + fmt(d.typed) + "</span>" + fmt(val.slice(i + d.typed.length));
    }
    return '<span class="sc-en">' + esc(d.name || "") + '</span><span class="sc-ev">' + v + "</span>";
  },
  // tabs, and a control at their right: { row: "tabs", tabs: [...], on, button: { t, id, primary, off } }
  tabs: (d) => (d.tabs || []).map((t) => '<span class="sc-tab' + (t === d.on ? " on" : "") + (d.phone && t !== d.on ? " sc-wide" : "") + '">' + esc(t) + "</span>").join("") + (d.button ? '<span class="sc-right">' + btn(d.button) + "</span>" : ""),
  // controls, or the words that stand where they were (the same height): { row: "ctl", buttons, who, t, done, right }
  ctl: (d) =>
    (d.buttons ? d.buttons.map(btn).join("") : "") +
    (d.who ? chip(d.who, d.t) + (d.done ? pill(typeof d.done === "string" ? { t: d.done, kind: "pass" } : d.done) : "") : d.t ? '<span class="sc-note">' + rich(d.t) + "</span>" : "") +
    (d.right ? '<span class="sc-note sc-right sc-wide">' + rich(d.right) + "</span>" : ""),
  // a row of a list: { row: "tbl", head, cells: [{ t, glyph, mono, dim, strong, sub, cls, phone }], show }
  tbl: (d) => {
    const row = document.createElement("div");
    row.className = "pp-ln pp-row pp-tbl" + (d.head ? " head" : "");
    const show = d.show == null ? 1 : d.show;
    if (show < 1) row.style.opacity = show.toFixed(2);
    if (show <= 0) row.style.visibility = "hidden";
    row.innerHTML = tblCells(d);
    return row;
  },
  _tblCellsUnused: null,
};
function tblCells(d) {
  return (d.cells || [])
      .map((c) => {
        const o = c && typeof c === "object" ? c : { t: c };
        const body = o.glyph ? '<span class="sc-st">' + D.parts.stateGlyph(o.glyph, 16) + esc(WH_STATES[String(o.glyph).toLowerCase()] || o.t || o.glyph) + "</span>" : o.pill ? pill(o.pill) : nobreak(esc(o.t == null ? "" : o.t)) || "​";
        return '<span class="c' + (o.mono ? " mono" : "") + (o.dim ? " dim" : "") + (o.strong ? " strong" : "") + (o.phone === false ? " sc-wide" : "") + (o.cls ? " " + o.cls : "") + '"' + (o.id != null ? ' data-id="' + attr(o.id) + '"' : "") + ">" + body + (o.sub ? '<span class="sc-sub">' + esc(o.sub) + "</span>" : "") + "</span>";
      })
      .join("");
}
Object.assign(KINDS, {
  // the editor, wide: the repo's file list beside the code. { row: "ed", tree: { t, sel, m, head, dim }, line: { no, t, mark, typed, chars, caret, dim } }
  ed: (d) => {
    const t = d.tree || {}, l = d.line || {};
    return (
      '<span class="sc-tree' + (t.sel ? " sel" : "") + (t.head ? " head" : "") + (t.dim ? " dim" : "") + '"><span class="sc-tn" style="--in:' + (t.in || 0) + '">' + esc(t.t || "") + "</span>" + (t.m ? '<span class="sc-m">' + esc(t.m) + "</span>" : "") + "</span>" +
      '<span class="sc-code' + (l.typed ? " typed" : "") + (l.dim ? " dim" : "") + '">' + codeHtml(l) + "</span>"
    );
  },
  // a breadcrumb, and a version drop-down at its right: { row: "crumb", parts: [...], version }
  crumb: (d) =>
    '<span class="sc-crumbs">' + (d.parts || []).map((p, i) => (i ? '<i aria-hidden="true">/</i>' : "") + "<span>" + esc(p) + "</span>").join("") + "</span>" +
    (d.version ? '<span class="sc-drop" data-id="' + attr(d.versionId || "version") + '">' + esc(d.version) + ' <i aria-hidden="true">▾</i>' +
      // the drop-down opened: it lies over the page under it, as a real one does
      (d.menu ? '<span class="sc-menu"><span class="sc-search">Search version</span>' + d.menu.map((m) => '<span class="sc-mi' + (m.on ? " on" : "") + '" data-id="' + attr(m.id) + '">' + esc(m.t) + "</span>").join("") + "</span>" : "") +
      "</span>" : ""),
  // the documentation page, wide: the left list beside the page. { row: "docs", nav: {...}, main: {...} }
  docs: (d) => docsHtml(d),
  // a page's ON THIS PAGE headings on one wrapping row: { row: "otp", sections: [...] }
  otp: (d) => '<span class="pp-tx"><span class="sc-otp">ON THIS PAGE</span> ' + (d.sections || []).map((s) => '<span class="sc-sec" data-id="sec:' + attr(s) + '">' + esc(s) + "</span>").join(' <i class="sc-dot" aria-hidden="true">·</i> ') + "</span>",
  // a row of the three-places card: { row: "pl", label, parts: [{ t, mono, typed, dim, num, glyph }], show }
  pl: (d) =>
    '<span class="sc-lbl">' + esc(d.label || "") + '</span><span class="sc-ctl-in">' +
    (d.parts || []).map((p) => (p.glyph ? '<span class="sc-st">' + D.parts.stateGlyph(p.glyph, 16) + esc(WH_STATES[String(p.glyph).toLowerCase()] || p.glyph) + "</span>" : p.num ? '<span class="sc-num">' + esc(p.t) + "</span>" : '<span class="' + (p.mono ? "sc-mono" : "sc-val") + (p.typed ? " sc-typed" : "") + (p.dim ? " sc-dim" : "") + '">' + nobreak(esc(p.t)).replace(/([,:])(?=[^ ])/g, "$1<wbr>") + "</span>")).join(" ") +
    "</span>",
  // a row of the deck's own card: { row: "cd", name, t, wide: [cells], dimmed, num }
  // num: a small number before the name, matching a number drawn in the picture (scene.2's repos)
  cd: (d) =>
    '<span class="pp-tx' + (d.dimmed ? " sc-off" : "") + '">' + (d.num != null ? '<span class="sc-cdnum">' + esc(String(d.num)) + "</span>" : "") + '<b class="sc-cdn">' + rich(d.name || "") + "</b>" + (d.t ? ' <i class="sc-dot" aria-hidden="true">·</i> ' + rich(d.t) : "") +
    (d.wide ? '<span class="sc-cdx sc-wide">' + d.wide.map((c) => rich(c)).join(' <i class="sc-dot" aria-hidden="true">·</i> ') + "</span>" : "") +
    "</span>",
  // GitHub's branch-or-tag selector, and a path after it: { row: "ghref", ref, typed, path: [..] }
  ghref: (d) =>
    '<span class="sc-drop sc-ghref' + (d.typed ? " sc-typed" : "") + '" data-id="ref">' + BRANCH_ICON + " " + esc(d.ref || "__DECK_BRANCH__") + ' <i aria-hidden="true">▾</i></span>' +
    // (Version 7) the deck's chip beside the picker ("the version your runs use"): its room is kept
    // until it lands (chip.show 0..1)
    (d.chip ? ' <span class="sc-vchip" data-id="' + attr(d.chip.id || "version-chip") + '" style="opacity:' + (d.chip.show == null ? 1 : Math.max(0, Math.min(1, d.chip.show))).toFixed(2) + '">' + rich(d.chip.t) + "</span>" : "") +
    (d.path ? '<span class="sc-crumbs">' + d.path.map((p, i) => (i ? '<i aria-hidden="true">/</i>' : "") + "<span>" + esc(p) + "</span>").join("") + "</span>" : ""),
  // a file in GitHub's list: { row: "ghfile", t, note }
  ghfile: (d) => '<span class="sc-ghf" aria-hidden="true"><svg width="12" height="15" viewBox="0 0 12 15"><path d="M1.5 1h6l3 3v10h-9z M7.5 1v3h3" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg></span><span class="sc-mono">' + nobreak(esc(d.t || "")) + "</span>" + (d.note ? ' <span class="sc-by">' + rich(d.note) + "</span>" : ""),
  // one argument of a resource's page: { row: "arg", name, mark, t }
  // (Version 8) note: the deck's dim words after it ("your line set this"), a dim tail after the
  // line's own words (not a column at the right, which a phone squeezed); dim: the line muted
  arg: (d) => '<span class="pp-tx"' + (d.dim ? ' style="opacity:.55"' : "") + '><code class="sc-an">' + esc(d.name) + "</code> - " + (d.mark ? '<span class="sc-am"' + (d.markId ? ' data-id="' + attr(d.markId) + '"' : "") + ">" + esc(d.mark) + "</span> " : "") + nobreak(rich(d.t || "")) + (d.note ? ' <span class="sc-by">' + rich(d.note) + "</span>" : "") + "</span>",
  // a plan line with one value drawn red (what is really there after a manual change):
  // { row: "plan", t, red: "0" } (the rest as a line with lang "plan")
  plan: {
    sig: (d, P) => JSON.stringify([d.t, d.red, d.strong, d.dim, P._small ? 1 : 0]),
    make(d, P, i) {
      const base = D.kit.panel.rows.line;
      const el = base.make(Object.assign({}, d, { lang: "plan" }), P, i);
      if (d.red != null) {
        const tx = el.querySelector(".pp-tx");
        // the value just before the first " -> " mark, when the line reads "= <red> ->": drawn red,
        // built from the data (the line's own markup is left as it is)
        const tail = "= " + String(d.red) + " ";
        for (const mark of tx ? tx.querySelectorAll("b.pm.chg") : []) {
          const prev = mark.previousSibling;
          if (!prev || prev.nodeType !== 3 || !prev.nodeValue.endsWith(tail)) continue;
          const red = document.createElement("b");
          red.className = "sc-red";
          red.textContent = String(d.red);
          prev.nodeValue = prev.nodeValue.slice(0, -(tail.length - 2));
          tx.insertBefore(red, mark);
          tx.insertBefore(document.createTextNode(" "), mark);
          break;
        }
      }
      return el;
    },
  },
});
// (Version 7) a row with a link in it: { row: "linkrow", lead, t, link: { t, id, pressed }, dim }
// (job.6's config pull request: "Spacelift · service stack · `Proposed run`" and "open the run")
KINDS.linkrow = (d) =>
  '<span class="sc-cn' + (d.dim ? " dim" : "") + '">' + (d.lead ? '<span class="sc-lead">' + esc(d.lead) + "</span> · " : "") + rich(d.t || "") + "</span>" +
  // the link on a line of its own, at the right: on a phone it no longer crowds "Proposed run" (job.6)
  (d.link ? '<span class="sc-linkwrap"><span class="sc-link' + (d.link.pressed ? " pressed" : "") + '"' + (d.link.id ? ' data-id="' + attr(d.link.id) + '"' : "") + ">" + esc(d.link.t) + "</span></span>" : "");
// (Version 7) a line of a file shown on another screen, its number and a piece of it blue (what
// you typed): { row: "devline", no, t, typed } (job.11's run: dev's line 44 asking for 3 clusters)
KINDS.devline = (d) => {
  const t = String(d.t || "");
  const lead = /^ */.exec(t)[0].length, body = t.slice(lead);
  const j = d.typed ? body.indexOf(d.typed) : -1;
  const html = j < 0 ? esc(body) : esc(body.slice(0, j)) + '<span class="sc-typed">' + esc(d.typed) + "</span>" + esc(body.slice(j + d.typed.length));
  return '<span class="no">' + esc(d.no == null ? "" : d.no) + '</span><span class="mk">' + esc(d.mark || "") + '</span><span class="pp-tx sc-mono' + (d.typed ? "" : d.dim ? " sc-dimtx" : "") + '" style="--in:' + Math.min(lead, 4) + '">' + html + "</span>";
};
delete KINDS._tblCellsUnused;
function docsHtml(d) {
  const n = d.nav || {}, m = d.main || {};
  const nav =
    '<span class="sc-dnav">' +
    '<span class="sc-filter" data-id="filter">' + (n.filter ? (n.typed ? '<b class="sc-typed">' + esc(n.filter.slice(0, n.typedN == null ? n.filter.length : n.typedN)) + '</b><span class="pp-ghost">' + esc(n.filter.slice(n.typedN == null ? n.filter.length : n.typedN)) + "</span>" : "<b>" + esc(n.filter) + "</b>") : "Filter") + "</span>" +
    (n.items || []).map((it) => '<span class="sc-ni' + (it.on ? " on" : "") + (it.open ? " open" : "") + '" style="--in:' + (it.in || 0) + '"' + (it.id ? ' data-id="' + attr(it.id) + '"' : "") + ">" + (it.open != null ? '<i aria-hidden="true">' + (it.open ? "▾" : "▸") + "</i>" : "") + (it.code ? "<code>" + esc(it.t) + "</code>" : esc(it.t)) + "</span>").join("") +
    "</span>";
  const main =
    '<span class="sc-dmain">' +
    '<span class="sc-dt" data-id="doc-title"><code>' + esc(m.name || "") + "</code> " + esc(m.kind || "Resource") + "</span>" +
    (m.otp ? '<span class="sc-otp">ON THIS PAGE</span>' : "") +
    '<span class="sc-secs' + (m.otp ? " otp" : "") + '">' + (m.sections || []).map((s) => '<span class="sc-sec' + (s === m.open ? " on" : "") + '" data-id="sec:' + attr(s) + '">' + esc(s) + (m.gloss && m.gloss[s] ? ' <em class="sc-gl">' + rich(m.gloss[s]) + "</em>" : "") + "</span>").join('<i aria-hidden="true">·</i>') + "</span>" +
    "</span>";
  return nav + main;
}
SC.KINDS = KINDS;
function register(kit) {
  if (!kit || !kit.panel || !kit.panel.rows || kit.panel.rows.__screens) return;
  for (const k in KINDS) kit.panel.rows[k] = KINDS[k];
  kit.panel.rows.__screens = true;
}
if (typeof document !== "undefined" && D.kit) register(D.kit);

// ---------------------------------------------------------------------------
// Small helpers for builders
// ---------------------------------------------------------------------------
const hasLines = () => typeof D.lines === "function" && typeof D.source === "function";
// a source's full key from the end of it ("mistyped-key/config-repo/environments/dev/platform-team/warehouses.yml")
const KEYS = {};
const keyOf = (k) => {
  if (k && SC.FILES[k]) k = SC.FILES[k];
  if (!k || (hasLines() && D.source(k))) return k;
  if (KEYS[k]) return KEYS[k];
  if (hasLines() && D.source("example/" + k)) return (KEYS[k] = "example/" + k);
  // the shortest key that ends with it: "module-repo/variables.tf" is the module repo's own file,
  // not its "before" copy (ask for "before/module-repo/variables.tf" for that one)
  const all = Object.keys(D.sources || {}).filter((x) => x.slice(-k.length - 1) === "/" + k).sort((a, b) => a.length - b.length);
  return (KEYS[k] = all[0] || k);
};
// Short names for the files the overview's screens show (any full key, or the end of one, works too)
SC.FILES = {
  "warehouses.yml": "example/config-repo/environments/dev/platform-team/warehouses.yml",
  "warehouses.yml-before": "example/before/config-repo/environments/dev/platform-team/warehouses.yml",
  // (D139) your own ticket: the file with chapter 2's 3 clusters (line 10) and the reports entry (11 to 13)
  "warehouses.yml-practice": "example/practice/config-repo/environments/dev/platform-team/warehouses.yml",
  "env.yml": "example/config-repo/environments/dev/env.yml",
  "foundation-main": "example/runbook-repo/stack-types/databricks-foundation/main.tf",
  "foundation-main-before": "example/before/runbook-repo/stack-types/databricks-foundation/main.tf",
  "foundation-variables": "example/runbook-repo/stack-types/databricks-foundation/variables.tf",
  // (D115) the service layer calls the workspace module: main.tf's line 135 asks for its version
  // (v0.2.1 before chapter 2's change, v0.3.0 after), line 147 hands it the warehouses
  "service-main": "example/runbook-repo/stack-types/databricks-service/main.tf",
  "service-main-before": "example/before/runbook-repo/stack-types/databricks-service/main.tf",
  "service-variables": "example/runbook-repo/stack-types/databricks-service/variables.tf",
  // (D62) the layer reads the YAML itself: the new option is a line of config.tf
  "service-config": "example/runbook-repo/stack-types/databricks-service/config.tf",
  "service-config-before": "example/before/runbook-repo/stack-types/databricks-service/config.tf",
  "service-tests": "example/runbook-repo/stack-types/databricks-service/tests/warehouses.tftest.hcl",
  // (D115) the workspace module: what a warehouse may carry and the rules for its values
  // (variables.tf), the warehouse itself (warehouses.tf); "-before" is the module at v0.2.1
  "module-variables": "example/module-repo/variables.tf",
  "module-variables-before": "example/before/module-repo/variables.tf",
  "module-warehouses": "example/module-repo/warehouses.tf",
  "module-warehouses-before": "example/before/module-repo/warehouses.tf",
  "module-changelog": "example/module-repo/CHANGELOG.md",
  "module-tests": "example/module-repo/tests/warehouses.tftest.hcl",
};
// the four repos: the words on screen, and the GitHub names (content/FACTS-R8.md section 1)
const REPO_WORDS = { "config-repo": "__DECK_REPO_CONFIG_TITLE__", "admin-wrapper": "__DECK_REPO_ADMIN_TITLE__", "runbook-repo": "__DECK_REPO_RUNBOOK_TITLE__", "module-repo": "__DECK_REPO_MODULE_TITLE__" };
const REPO_NAMES = { "config-repo": "__DECK_REPO_CONFIG_NAME__", "admin-wrapper": "__DECK_REPO_ADMIN_NAME__", "runbook-repo": "__DECK_REPO_RUNBOOK_NAME__", "module-repo": "__DECK_REPO_MODULE_NAME__" };
SC.REPOS = { words: REPO_WORDS, names: REPO_NAMES };
// where a file is: { key, dir, inside, folder, copy ("" | "before" | a gotcha's name), repo (words), name (GitHub) }
const fileOf = (key) => {
  const k = keyOf(key) || "";
  const m = /^example\/(?:(before|practice)\/|gotchas\/([^/]+)\/)?([^/]+)\/(.+)$/.exec(k);
  if (!m) return null;
  const inside = m[4], i = inside.lastIndexOf("/");
  return { key: k, dir: m[3], inside, folder: i < 0 ? "" : inside.slice(0, i), base: inside.slice(i + 1), copy: m[1] || m[2] || "", repo: REPO_WORDS[m[3]] || m[3], name: REPO_NAMES[m[3]] || m[3], prefix: k.slice(0, k.length - inside.length) };
};
// a file's title, "module repo · variables.tf"; short: at most `max` characters, keeping the repo,
// the file's name and as many folders just above it as fit
const fileTitle = (key, max) => {
  const f = fileOf(key);
  if (!f) return titleOf(key);
  const full = f.repo + " · " + f.inside;
  if (!max || full.length <= max) return full;
  const segs = f.inside.split("/");
  let keep = 1;
  while (keep + 1 < segs.length && (f.repo + " · …/" + segs.slice(-(keep + 1)).join("/")).length <= max) keep++;
  return f.repo + " · …/" + segs.slice(-keep).join("/");
};
// a phone's form of a long line: from a given piece of it, or from just after its last "/", with
// "…" in front ("…databricks-workspace-module.git?ref=v0.2.1\"")
const cutText = (t, how) => {
  const text = String(t || "").replace(/^\s+/, "");
  let i = -1;
  if (typeof how === "string") i = text.indexOf(how);
  else i = text.lastIndexOf("/") + 1;
  return i > 0 ? "…" + text.slice(i) : text;
};
const cutFor = (cut, no) => {
  if (cut == null || cut === false) return null;
  if (typeof cut === "number") return cut === no ? true : null;
  if (Array.isArray(cut)) return cut.indexOf(no) >= 0 ? true : null;
  if (typeof cut === "object" && cut[no] != null) return cut[no] === true ? true : String(cut[no]);
  return null;
};
// the line diff of two files (longest common subsequence): [{ op: " " | "-" | "+", t, a, b }],
// a and b the line's number in the first and the second file
function lineDiff(A, B) {
  const n = A.length, m = B.length, W2 = m + 1;
  const L = new Uint16Array((n + 1) * (m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i * W2 + j] = A[i] === B[j] ? L[(i + 1) * W2 + j + 1] + 1 : Math.max(L[(i + 1) * W2 + j], L[i * W2 + j + 1]);
  const out = [];
  let i = 0, j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && A[i] === B[j]) out.push({ op: " ", t: A[i], a: ++i, b: ++j });
    // (a removed line before the line that takes its place, as GitHub prints them)
    else if (i < n && (j >= m || L[(i + 1) * W2 + j] >= L[i * W2 + j + 1])) out.push({ op: "-", t: A[i], a: ++i });
    else out.push({ op: "+", t: B[j], b: ++j });
  }
  return out;
}
SC.lineDiff = lineDiff;
// the lines of a source, or [] (the build's own sandbox has no page)
const lines = (key, ranges, o) => (hasLines() ? D.lines(keyOf(key), ranges, o) || [] : []);
const lineOf = (key, n) => {
  const l = lines(key, [[n, n]], { numbers: true });
  return l[0] ? l[0].t : "";
};
// a whole capture's text, header and all (for its "[exit code N]" line)
const rawText = (key) => {
  const s = hasLines() ? D.source(key) : null;
  return s ? s.text.replace(/\r\n/g, "\n").split("\n") : [];
};
const tagOf = (key) => {
  const s = hasLines() ? D.source(key) : null;
  return s && s.tag ? s.tag : "";
};
// a line no tool printed yet keeps its room: the whole text, unseen
const ghost = (line, shown) => (shown ? line : Object.assign({}, line, { chars: 0 }));
// rows of the phone list, by the names the builder gave its rows
const pick = (rows, names) => {
  const out = [];
  for (const n of names) for (const r of rows) if (r._part === n) out.push(r);
  return out;
};
const strip = (rows) => rows.map((r) => {
  const o = Object.assign({}, r);
  delete o._part;
  delete o._full;
  delete o._m;
  return o;
});
function done(spec) {
  // _part is the builder's own name for a row (for its phone list): not shown, not kept
  spec.lines = strip(spec.lines);
  if (spec.phone) spec.phone = strip(spec.phone);
  if (spec.strip) spec.strip = strip(spec.strip);
  if (spec.stripPhone) spec.stripPhone = strip(spec.stripPhone);
  return spec;
}
// 0..1 rounded, so a fading row is redrawn a few times, not every frame
const q = (v) => (v == null ? 1 : Math.round(Math.max(0, Math.min(1, v)) * 20) / 20);
const titleOf = (key) => (hasLines() && D.source(keyOf(key)) ? D.source(keyOf(key)).title : "__DECK_REPO_CONFIG_TITLE__ · environments/__DECK_ENV_DEV__.yml");

// ---------------------------------------------------------------------------
// The builders: one per entry of ROUND8-GROUNDED section 3 (and the ticket, and the docs page)
// ---------------------------------------------------------------------------

// The ticket, as one line on the developer's monitor (GROUNDED 6.2; ROUND8-OVERVIEW ticket.0).
// The deck's own drawing of a ticket: a plain bone rim (no zone, no product's mark).
//   { t, state: "Open" | "Closed", who, words, clock: "09:00" }
//   phone and wide: [1] the ticket's words in bold, [2] the state pill, the person and "assigned to you"
SC.ticket = function (o) {
  o = o || {};
  const state = o.state || "Open";
  const rows = [{ row: "title", t: "**" + (o.t || W.ticket) + "**", id: "ticket", _part: "title" }];
  if (o.who !== null) rows.push({ row: "who", who: o.who || "you", t: o.words || (state === "Closed" ? "closed it" : "assigned to you"), done: { t: state, kind: state === "Closed" ? "pass" : "" }, id: "state", _part: "who" });
  return done({ zone: null, title: "ticket", clock: o.clock || "", lines: rows, phone: null });
};

// The editor: the file (GROUNDED 3.1). Any file of the four repos (SC.FILES has short names).
//   { source, range: [42, 44] | [[47, 47], [49, 52], 59], phone: [49, 51], typed: [44], typing: null | 0..1,
//     caret, mistake: 42, hot: 44, dim: [47, 59], cut: 17 | [17] | { 17: "databricks-workspace-module" },
//     above: true, tree: true, branch, foot: { who, t, done } | null, more: [{ source, lines, dim, typed, head }],
//     clock }
//   range    the lines shown on a wide screen: one [from, to] pair, or a list of pairs and single
//            numbers (a dim "⋯" row stands between two that do not meet)
//   phone    the line numbers a phone shows (default: every line of `range`; never a "⋯" row)
//   typed    the lines you typed: blue, with a "+" (default: lines 7-9 of warehouses.yml when in range;
//            none for any other file)
//   typing   0..1: the last typed line types in (the rest keeps its room; a caret while below 1).
//            (Version 8) Or a piece of that line: typed as far as the end of that piece, the caret
//            after it, held there (job.2: "optional(number, " while the viewer chooses)
//   gloss    (Version 8) the deck's dim words after a line: { 81: "your week-1 line set this" }
//   dim      lines drawn muted (a comment the step is not about)
//   cut      on a phone, a long line starts at a piece of it, or just after its last "/", with "…"
//            in front ("…databricks-workspace-module.git?ref=v0.2.1\""). A wide screen shows it whole
//   clip     on a phone, a long line ends after a piece of it, with "…": { 17: "(default `false`," }
//   trim     the same at every size: { 118: "on the workspace:" } (a wide screen keeps one row for it)
//   rows     (D109) on a phone, a line keeps the height of n rows whatever it wraps to: { 59: 2 }
//            (a docked screen that another follows stays the same height at every width)
//   elide    on a phone, a piece in the middle of a line gives way to "…": { 49: "enhanced_security" }
//            ("dynamic \"…_compliance\" {"), or [a, b]: everything between the first a and the
//            last b ({ 118: ["\"", "\""] }: description = "…")
//   more     rows under the code, wide only: lines of another source (a test's result, a CHANGELOG
//            line), by number, never retyped; head: "CHANGELOG.md" puts a dim row naming it above them.
//            phone: true shows them on a phone too (headPhone: false: without the head, where the
//            title bar names the other file). (D115) trim, cut, clip and rows as the code's own,
//            by line number; dim: true or a list of line numbers; elide: { 135: ['"', "?ref="] }
//            at every size: what stands between the two pieces gives way to "…"
//   tree     the repo's file list beside the code (wide): the repo, the branch when one is given,
//            the file's folder and its neighbours. false: none
//   foot     the person row under the code: warehouses.yml has "you" · "on branch …" unless foot: null;
//            other files have none unless given
//   The title is the file's: "editor · module repo · variables.tf"; a phone's title is at most 44
//   characters ("runbook repo · …/databricks-foundation/main.tf" drops "editor · " first).
//   (Version 7)
//   ghost    true: the last typed line is a ghost row until it is typed: an empty dashed blue row
//            with its "+", its room kept (path.2's move target). With ghost, that line's id is
//            "row-<n>" ("row-44"), typed or not; set typing (0..1) once the move is released
//   cells    { <line>: [{ id, t }] }: pieces of a line given ids, for a step's ⊕ ("cell-analytics":
//            "analytics"), on the line once it is wholly shown (wide and phone)
//   title, titlePhone   the title bar's words (path.2: "config repo · dev's file"; a wide screen
//            may add the path)
//   (D179, the opening plan E10)
//   branchLine  false: the file list leaves out its "⎇ branch" row (before a branch is taught)
//   tree     a list of the step's own rows for the file list: [{ t, in, gloss, dim, id }] (in: the indent in
//            characters). With code: false the list stands alone (path.2a: where the entry goes): each row is drawn
//            as a line, its gloss read out beside it at every size, whole; a dim row has none. A phone shows the
//            rows that have a gloss (or those whose words `phone` lists)
SC.editor = function (o) {
  o = o || {};
  if (o.code === false) return treeAlone(o);
  const key = keyOf(o.source || W.file);
  const isDev = key === W.file || key === W.before || /config-repo\/environments\/dev\/platform-team\/warehouses\.yml$/.test(key);
  // (Version 8, ROUND8.md D46; D62) the team's warehouses file is block-style YAML, as the real one:
  // your entry is three lines, 7 to 9 (its name, then its two settings), under `shared`'s 4 to 6
  const range = o.range || (isDev ? [3, 9] : null);
  const ranges = !range ? null : range.length === 2 && typeof range[0] === "number" && typeof range[1] === "number" ? [range] : range;
  const typed = o.typed || (key === W.file ? [7, 8, 9].filter((n) => !ranges || ranges.some((r) => (typeof r === "number" ? r === n : n >= r[0] && n <= (r[1] == null ? r[0] : r[1])))) : []);
  const dims = o.dim || [];
  const last = typed.length ? typed[typed.length - 1] : null;
  // a number typing (0..1) runs through the typed lines in order, one after another
  const typingOf = (no) => {
    if (o.typing == null || typeof o.typing === "string" || typeof o.typing === "object") return no === last ? o.typing : null;
    const i = typed.indexOf(no);
    if (i < 0) return null;
    const n = typed.length, k = Math.max(0, Math.min(1, o.typing * n - i));
    return k;
  };
  const code = lines(key, ranges, { numbers: true }).map((l) => {
    if (l.no == null) return { t: l.t, dim: true, _part: "gap" }; // the "⋯" between two ranges
    const tr = o.trim && o.trim[l.no], ti = tr ? l.t.indexOf(tr) : -1;
    const d = { t: ti >= 0 ? l.t.slice(0, ti + tr.length) + " …" : l.t, no: l.no, _part: "code", _full: l.t };
    if (typed.indexOf(l.no) >= 0) {
      d.typed = true;
      d.mark = "+";
    }
    if (dims.indexOf(l.no) >= 0) d.dim = true;
    const ty = typingOf(l.no);
    if (ty != null) {
      const lead = /^ */.exec(l.t)[0].length;
      if (ty && typeof ty === "object") {
        // (review N15) { from: piece, k }: typing goes on from the end of a piece already shown (job.9:
        // the line stays whole up to "optional(number, " after the pick, and types the rest)
        const at0 = l.t.indexOf(ty.from), from = at0 < 0 ? lead : at0 + ty.from.length;
        const k = Math.max(0, Math.min(1, ty.k || 0));
        d.chars = Math.round(from + (l.t.length - from) * k);
        d.caret = k < 1;
      } else if (typeof ty === "string") {
        const at = l.t.indexOf(ty);
        if (at < 0 && D.fail) D.fail("Deck.screens.editor", new Error('typing: "' + ty + '" is not in line ' + l.no));
        d.chars = at < 0 ? l.t.length : at + ty.length;
        d.caret = true;
      } else {
        d.chars = Math.round(lead + (l.t.length - lead) * ty);
        // the caret on the line being typed (or the last, at the end)
        const cur = typed.find((n) => (typingOf(n) || 0) < 1);
        if ((ty < 1 && cur === l.no) || (o.caret && l.no === last) || (ty >= 1 && l.no === last && o.typing < 1 && cur == null)) d.caret = true;
        if (ty <= 0) d.chars = 0;
      }
    } else if (o.caret && l.no === last) d.caret = true;
    if (o.gloss && o.gloss[l.no]) d.gloss = o.gloss[l.no];
    // (D180) a gloss on a line not yet wholly typed keeps its room, unseen, so the screen never grows as the line types in
    // (path.4: the entry's three lines and their readings)
    if (d.gloss && d.chars != null && d.chars < l.t.length) d.glossWait = true;
    if (o.mistake === l.no) d.mistake = true;
    if (o.hot === l.no) d.hot = "plain";
    d.id = "line-" + l.no;
    // (Version 7) the ghost rows: the lines you will type, empty dashed rows until they are typed;
    // (Version 8) the first typed line's row carries the move's id ("row-46"), the others their own
    if (o.ghost && typed.indexOf(l.no) >= 0) {
      d.id = "row-" + l.no;
      if (o.typing == null || o.typing === 0) {
        d.chars = 0;
        d.caret = false;
        d.cls = "sc-ghostrow";
      }
    }
    // (Version 7) cells: pieces of the line with ids (a step's ⊕), once the line is wholly shown
    if (o.cells && o.cells[l.no] && (d.chars == null || d.chars >= l.t.length)) d.cells = o.cells[l.no];
    return d;
  });
  const f = fileOf(key);
  const branch = o.branch || (isDev ? W.branch : null);
  const foot = o.foot === null || (!isDev && !o.foot) ? null : Object.assign({ who: "you", t: branch ? "on branch `" + branch + "`" : "" }, o.foot || {});
  const footRow = foot ? { row: "ctl", who: foot.who, t: foot.t, done: foot.done, sep: true, id: "foot", _part: "foot" } : null;
  const first = code.filter((d) => d.no != null)[0];
  const above = first ? first.no - 1 : 0;
  // rows of other sources under the code, wide only
  const more = [];
  for (const m of o.more || []) {
    // head: a dim row naming the other source above its lines ("CHANGELOG.md"), so its line numbers
    // are not read as the file's own
    // (review E1) phone: true shows them on a phone too; mark ("-" | "+") and gloss ({ no: words }) as the code's
    // (D115) headPhone: false keeps the head off a phone; a line of another source may be trimmed,
    // cut and clipped as the code's own lines are (path.3: the module repo's two rules)
    if (m.head) more.push({ t: m.head, dim: true, phone: !!m.phone && m.headPhone !== false, _part: "more" });
    for (const l of lines(m.source, m.lines || null, { numbers: m.numbers })) {
      // the "⋯" between two of its lines that do not meet: wide only, as the code's own
      if (l.no == null && l.t === "⋯") {
        more.push({ t: l.t, dim: true, _part: "more" });
        continue;
      }
      const tr = m.trim && m.trim[l.no], ti = tr ? l.t.indexOf(tr) : -1;
      const dimmed = Array.isArray(m.dim) ? m.dim.indexOf(l.no) >= 0 : m.dim;
      const r = { t: ti >= 0 ? l.t.slice(0, ti + tr.length) + " …" : l.t, no: l.no, dim: dimmed || l.dim, typed: m.typed || undefined, phone: !!m.phone, _part: "more", _full: l.t, _m: m };
      // elide: [a, b]: at every size, what stands between the first a and the last b gives way to
      // "…" (a module's source line: source = "…?ref=v0.3.0")
      const el = m.elide && m.elide[l.no];
      // (D159) of the trimmed line when it has a trim (job.5's rule: its message as far as "between 1 and 4.")
      if (Array.isArray(el)) {
        const base = r.t, i = base.indexOf(el[0]), j = base.lastIndexOf(el[1]);
        if (i >= 0 && j > i) r.t = r._full = base.slice(0, i + el[0].length) + "…" + base.slice(j);
      }
      if (m.mark) r.mark = m.mark;
      if (m.gloss && m.gloss[l.no]) r.gloss = m.gloss[l.no];
      if (m.id) r.id = m.id + "-" + l.no;
      more.push(r);
    }
  }
  // wide: the repo's file list beside the code
  let tree;
  if (Array.isArray(o.tree)) tree = o.tree.map((r) => ({ t: r.t, in: r.in || 0, dim: r.dim || undefined, sel: r.sel || undefined, head: r.head || undefined }));
  else if (isDev && !f.copy) {
    tree = [
      { t: W.repo, head: true },
      { t: "⎇ " + branch, dim: true },
      { t: "environments/" },
      { t: "__DECK_ENV_DEV__/", in: 2 },
      { t: "env.yml", in: 4 },
      { t: "platform-team/", in: 4 },
      { t: "warehouses.yml", in: 6, sel: true, m: typed.length ? "M" : "" },
      { t: "scripts/check_config.py" },
    ];
  } else if (f) {
    // the file's folder and its neighbours (at most five), from the embedded files of the same copy
    const sib = Object.keys(D.sources || {})
      .filter((k) => k.indexOf(f.prefix) === 0 && !/^(before|gotchas)\//.test(k.slice(f.prefix.length)))
      .map((k) => k.slice(f.prefix.length))
      .filter((p) => p.slice(0, p.lastIndexOf("/") + 1) === (f.folder ? f.folder + "/" : ""))
      .sort();
    let i = Math.max(0, sib.indexOf(f.inside));
    const from = Math.max(0, Math.min(i - 2, sib.length - 5));
    tree = [{ t: f.name, head: true }];
    if (branch) tree.push({ t: "⎇ " + branch, dim: true });
    if (f.folder) tree.push({ t: f.folder + "/" });
    for (const p of sib.slice(from, from + 5)) tree.push({ t: p.slice(p.lastIndexOf("/") + 1), in: f.folder ? 2 : 0, sel: p === f.inside, m: p === f.inside && typed.length ? "M" : "" });
  } else tree = [];
  // (D179, E10) no branch row before a branch is taught
  if (o.branchLine === false) tree = tree.filter((r) => !/^⎇ /.test(String(r.t || "")));
  // (D173) say: the deck's own words straight under the code (before another file's lines), at every size, lit in
  // turn as the docs' numbered rows are (job.8: what a version's number says and what line 131 asks for; job.10: the
  // line's plain reading): [{ t, id, hot, dim, wait, rows, phone }]. wait keeps a row's room until it shows, so a
  // docked screen never grows; phone: false keeps it off a phone
  const says = (o.say || []).filter((s) => s && s.t).map((s, i) => ({ row: "say", t: s.t, id: s.id || "say-" + i, hot: s.hot ? "plain" : undefined, dim: s.dim || undefined, wait: s.wait || undefined, minRows: s.rows || undefined, cls: "sc-step", phone: s.phone !== false, _part: "say" }));
  const wideCode = (o.above !== false && above > 0 ? [{ t: "⋯  " + above + " lines above", dim: true }] : []).concat(code, more);
  let wide;
  if (o.tree !== false && tree.length) {
    wide = [];
    const n = Math.max(tree.length, wideCode.length);
    for (let i = 0; i < n; i++) {
      const l = wideCode[i] || { t: "" };
      const r = { row: "ed", tree: tree[i] || {}, line: { no: l.no, t: l.t, mark: l.mark, typed: l.typed, chars: l.chars, caret: l.caret, dim: l.dim, gloss: l.gloss } };
      if (l.mistake) r.line.mistake = true; // the mark stands by the line's number, not by the file list
      if (l.hot) r.hot = l.hot;
      if (l.id) r.id = l.id;
      if (l.cells) r.cells = l.cells;
      if (l.cls) r.cls = l.cls;
      wide.push(r);
    }
  } else wide = wideCode.slice(0, wideCode.length - more.length).concat(says, more).map((l) => Object.assign({}, l));
  // (D173) with the file list beside the code, the deck's rows go under it all
  if (o.tree !== false && tree.length) wide.push(...says);
  if (footRow) wide.push(footRow);
  // a phone: the lines it names (cut where asked), never a "⋯" row; the chip and its pill fit one
  // row only without the branch's name (the title bar has the file)
  const want = o.phone || null;
  const phoneCode = code
    .filter((d) => d.no != null && (!want || want.indexOf(d.no) >= 0))
    .map((d) => {
      if (o.rows && o.rows[d.no] > 1) d = Object.assign({}, d, { minRows: o.rows[d.no] });
      const c = cutFor(o.cut, d.no), cl = o.clip && o.clip[d.no], el = o.elide && o.elide[d.no];
      // elide: a piece in the middle gives way to "…" (a phone's rows are few)
      if (el) {
        // (from the whole line: a trim for the wide screen does not cut what a phone elides)
        const full = d._full || d.t;
        let t = full, a = -1, z = -1; // [a, z): the piece that gives way to "…"
        if (Array.isArray(el)) {
          const i = t.indexOf(el[0]), j = t.lastIndexOf(el[1]);
          if (i >= 0 && j > i) (a = i + el[0].length), (z = j);
        } else if (t.indexOf(el) >= 0) (a = t.indexOf(el)), (z = a + el.length);
        if (a >= 0) {
          t = full.slice(0, a) + "…" + full.slice(z);
          // (D111) a line still being typed stays so on a phone: what is typed so far, counted in the
          // elided line (job.9 showed its whole line, the default's value with it, while its question
          // was open: the elided line had lost how far it was typed)
          const typing = d.chars != null && d.chars < full.length;
          const n = !typing ? undefined : d.chars <= a ? d.chars : d.chars >= z ? d.chars - (z - a) + 1 : a + 1;
          d = Object.assign({}, d, { t, chars: n, caret: typing ? d.caret : undefined });
        }
      }
      // clip: the line ends after a piece of it, with "…" (a phone's rows are few)
      if (cl) {
        const i = d.t.indexOf(cl);
        if (i >= 0) d = Object.assign({}, d, { t: d.t.slice(0, i + cl.length) + " …", chars: undefined, caret: undefined });
      }
      if (c) return Object.assign({}, d, { t: cutText(d.t, c === true ? null : c), chars: undefined, caret: undefined });
      // (Version 8) squeeze: a phone closes the code's aligning runs of spaces ("name      = ..." -> "name = ...")
      // (D111) a line still being typed keeps how far (counted in the squeezed line)
      if (o.squeeze && d.t) {
        const sq = (x) => x.replace(/(\S) {2,}(?=\S)/g, "$1 ");
        const typing = d.chars != null && d.chars < d.t.length;
        d = Object.assign({}, d, { t: sq(d.t), chars: typing ? sq(d.t.slice(0, d.chars) + "\u0001").length - 1 : undefined });
      }
      // a phone: half the indent (every character counts on a 400px screen); (review, D46) never
      // for YAML, whose two-space indent is its structure and whose lines are short
      if (/\.ya?ml$/.test(key)) return d;
      // (D173) flush: no indent at all, so a long line stays one row (job.10's whole `try(...)` line at 390 wide)
      const lead = /^ */.exec(d.t)[0].length, keep = o.flush ? 0 : Math.ceil(lead / 2);
      return lead > (o.flush ? 0 : 1) ? Object.assign({}, d, { t: d.t.slice(lead - keep), chars: d.chars == null ? undefined : Math.max(0, d.chars - (lead - keep)) }) : d;
    });
  const phoneFoot = footRow && foot.done ? Object.assign({}, footRow, { t: null }) : footRow;
  // (review E1) another file's rows a phone shows too (job.9: main.tf's line 163, before and after)
  const phoneMore = more.filter((r) => r.phone).map((r) => {
    const m = r._m || {}, cl = r.no != null && m.clip && m.clip[r.no], c = r.no != null ? cutFor(m.cut, r.no) : null;
    let d = m.rows && m.rows[r.no] > 1 ? Object.assign({}, r, { minRows: m.rows[r.no] }) : r;
    if (cl || c) {
      // (from the whole line: a trim for the wide screen does not cut what a phone shows)
      let x = r._full != null ? r._full : r.t;
      const i = cl ? x.indexOf(cl) : -1;
      if (i >= 0) x = x.slice(0, i + cl.length) + " …";
      if (c) x = cutText(x, c === true ? null : c);
      return Object.assign({}, d, { t: x });
    }
    return o.squeeze && d.t ? Object.assign({}, d, { t: d.t.replace(/(\S) {2,}(?=\S)/g, "$1 ").replace(/^ +/, "") }) : d;
  });
  // (D173) the deck's rows straight under the code they read, before another file's lines
  const phone = phoneCode.concat(says.filter((r) => r.phone), phoneMore, phoneFoot ? [phoneFoot] : []);
  const title = o.title || "editor · " + fileTitle(key);
  const titlePhone = o.titlePhone || (title.length <= 44 ? title : fileTitle(key, 44));
  return done({ zone: null, title, titlePhone, clock: o.clock || "", lines: wide, phone, strip: code.filter((d) => d.no != null).slice(-1).concat(footRow ? [footRow] : []) });
};

// (D179, the opening plan E10) the editor's file list alone, read out row by row (path.2a: the config repo's files for
// dev, before the entry is written): { tree: [{ t, in, gloss, dim, id }], title, titlePhone, phone: [row words] }.
// Each row is a line: its name at its indent, its gloss beside it, whole, at every size (a phone wraps it to two
// rows). A phone shows the rows with a gloss, or the rows whose words `phone` lists. No code, no branch row
function treeAlone(o) {
  const rows = (Array.isArray(o.tree) ? o.tree : []).filter((r) => r && r.t).map((r, i) => {
    const d = { t: " ".repeat(Math.max(0, r.in || 0)) + r.t, dim: r.dim || undefined, id: r.id || "tree-" + i, _part: "tree", _words: r.t };
    if (r.gloss && !r.dim) d.gloss = r.gloss;
    return d;
  });
  const want = Array.isArray(o.phone) ? o.phone : null;
  const phone = rows.filter((r) => (want ? want.indexOf(r._words) >= 0 : !!r.gloss)).map((r) => Object.assign({}, r));
  for (const r of rows.concat(phone)) delete r._words;
  return done({ zone: null, title: o.title || "editor · " + W.repo, titlePhone: o.titlePhone, clock: o.clock || "", lines: rows, phone });
}

// The editor: the diff (GROUNDED 3.2). The diff is worked out from the two files, as `diff -u`
// prints it (three lines of context).
//   { variant: "add" | "typo" | "rename", before, after, typed: true, mistake: "+" | "-" | null, hot }
SC.diff = function (o) {
  o = o || {};
  const v = o.variant || "add";
  const pair = { add: [W.before, W.file], typo: [W.file, W.typo], rename: [W.file, W.rename] }[v] || [W.before, W.file];
  const A = o.before || pair[0], B = o.after || pair[1];
  const a = lines(A, null, { numbers: true }).map((l) => l.t), b = lines(B, null, { numbers: true }).map((l) => l.t);
  let p = 0;
  while (p < a.length && p < b.length && a[p] === b[p]) p++;
  let s = 0;
  while (s < a.length - p && s < b.length - p && a[a.length - 1 - s] === b[b.length - 1 - s]) s++;
  const from = Math.max(0, p - 3), aEnd = Math.min(a.length, a.length - s + 3), bEnd = Math.min(b.length, b.length - s + 3);
  const hunk = "@@ -" + (from + 1) + "," + (aEnd - from) + " +" + (from + 1) + "," + (bEnd - from) + " @@";
  const typed = o.typed != null ? o.typed : v !== "rename"; // a teammate's change is not blue
  const rows = [{ t: hunk, dim: true, _part: "hunk" }];
  for (let i = from; i < p; i++) rows.push({ t: a[i], mark: " ", _part: "ctx" });
  for (let i = p; i < a.length - s; i++) rows.push({ t: a[i], mark: "-", _part: "del", mistake: o.mistake === "-" || undefined, hot: o.hot === "-" ? "amber" : undefined });
  for (let i = p; i < b.length - s; i++) rows.push({ t: b[i], mark: "+", typed: typed || undefined, _part: "add", mistake: o.mistake === "+" || undefined, hot: o.hot === "+" ? "amber" : undefined, id: "added" });
  for (let i = b.length - s; i < bEnd; i++) rows.push({ t: b[i], mark: " ", _part: "ctx" });
  return done({ zone: null, title: "editor · __DECK_ENV_DEV__/platform-team/warehouses.yml · changes", lines: rows, phone: pick(rows, ["hunk", "del", "add"]) });
};

// The pull request (GROUNDED 3.3, FACTS-SURFACES 2).
//   { repo, title, branch, state: "Open" | "Merged", clock, diff: true | false | { before, after, typed, cut, phone },
//     checks: [{ name, state, required, out, dim, mistake, hot }] | [], spacelift: { state, dim, mistake, hot } | null,
//     review: "waiting" | "reviewed" | null, reviewer: "a teammate", merge: "off" | "ready" | "pressed" | "merged",
//     meta: false, focus, phone: [part names] }
//   repo     the repo's GitHub name: "platform-config" (default) or "databricks-runbook", ...
//   diff     true (default, the config repo): line 7 of warehouses.yml, blue. An object: the lines that
//            differ between two copies of a file, worked out line by line, each with its number:
//            { before: "foundation-main-before", after: "foundation-main", typed: true (default:
//            your change, blue), cut: [17] (a phone's form of a long line, as the editor's),
//            phone: [17] (the "+" lines a phone shows, by number; default the first) }. Blank lines
//            are left out. Wide also shows the file's path, dim, and the "-" lines
//   checks   [] for none (a repo whose only checks are its own: the runbook and module repos)
//            (D109) a check may name the capture its output line is taken from, `source`: chapter
//            1's pull request prints what the check printed then ("check-config-entry-pass": two
//            warehouse keys), not what it prints after chapter 2's option
//   spacelift  null: no proposed run (only the config repo's pull requests get one). Its row is named
//            "Spacelift: proposed run"; `name` names it otherwise (D152: path.4's "Spacelift: preview",
//            before a run is taught). `namePhone`: a phone's one-line form, its name with no stack
//            name before it (D153: path.4's, a step before a stack is taught)
//   Part names for `phone`: title, meta, path, del, diff, check, out, spacelift, review, merge.
//   (Version 7)
//   (D179, the opening plan E12)
//   glosses  { meta, check, spacelift }: the row's plain reading, whole, at every size the row shows (GitHub's line
//            under the title, the config check, the preview), as the editor's lines have theirs. (D180) metaWait: true keeps
//            GitHub's line's gloss unseen, its room kept, until it is true (path.10's "now in `main`", once merged)
//   spacelift.lead  false: no stack's name before "Spacelift: preview" (before a stack is taught: path.4a, path.4b)
//   open     "wait" | "pressed": the pull request is not opened yet (path.3's move): the title row
//            holds the button "Open pull request" (id "open-pr", the deck's own words) in the
//            badge's place, and every row under it keeps its room, unseen. Leave it out once the
//            move is released: the badge, the check, the review show (the same rows, the same room)
SC.pullRequest = function (o) {
  o = o || {};
  const merged = o.merge === "merged" || o.state === "Merged";
  const state = merged ? "Merged" : o.state || "Open";
  const GL = o.glosses && typeof o.glosses === "object" ? o.glosses : {};
  const repo = o.repo || W.repo, ownRepo = repo === W.repo;
  const rows = [];
  const pre = o.open === "wait" || o.open === "pressed";
  rows.push(pre
    ? { row: "title", t: o.title || W.prTitle, button: { t: "Open pull request", primary: true, pressed: o.open === "pressed", id: "open-pr" }, id: "title", cls: "sc-btnroom", _part: "title" }
    : { row: "title", t: o.title || W.prTitle, badge: { t: state, kind: merged ? "pass" : "" }, id: "title", cls: "sc-btnroom", _part: "title" });
  // GitHub's own line under the title: "wants to merge" while open, "merged" once merged
  // (Round 8 polish: the file list is left out; the diff row under it shows the line)
  const branch = o.branch || (ownRepo ? W.branch : null);
  if (o.meta !== false && branch)
    rows.push({ row: "meta", t: "you " + (merged ? "merged" : "want to merge") + " 1 commit into `__DECK_BRANCH__` from `" + branch + "`", phone: false, gloss: GL.meta || undefined, glossWait: (GL.meta && GL.metaWait) || undefined, _part: "meta" });
  let phoneDiff = null;
  if (o.diff && typeof o.diff === "object") {
    const df = o.diff, A = keyOf(df.before), B = keyOf(df.after);
    const a = lines(A, null, { numbers: true }).map((l) => l.t), b = lines(B, null, { numbers: true }).map((l) => l.t);
    const typed = df.typed !== false;
    const ch = lineDiff(a, b).filter((x) => x.op !== " " && String(x.t).trim() !== "");
    const fb = fileOf(B);
    if (fb) rows.push({ row: "say", t: fb.inside, phone: false, id: "path", _part: "path" });
    for (const x of ch) {
      if (x.op === "-") rows.push({ t: x.t, no: x.a, mark: "-", dim: true, phone: false, id: "del-" + x.a, _part: "del" });
      else rows.push({ t: x.t, no: x.b, mark: "+", typed: typed || undefined, id: "diff-" + x.b, _part: "diff" });
    }
    const plus = ch.filter((x) => x.op === "+");
    const want = df.phone || (plus[0] ? [plus[0].b] : []);
    phoneDiff = plus
      .filter((x) => want.indexOf(x.b) >= 0)
      .map((x) => {
        const c = cutFor(df.cut, x.b);
        return { t: c ? cutText(x.t, c === true ? null : c) : x.t, no: x.b, mark: "+", typed: typed || undefined, id: "diff-" + x.b, _part: "diff" };
      });
  } else if (o.diff !== false) {
    const t = lineOf(W.file, 7);
    rows.push({ t, no: 7, mark: "+", typed: true, id: "diff", _part: "diff" });
  }
  const checks = o.checks || (ownRepo ? [{ state: "passed" }] : []);
  checks.forEach((c, i) => {
    const st = c.state || "queued";
    const fin = st === "passed" || st === "failed";
    rows.push({ row: "check", name: c.name || W.check, state: st, required: c.required || st === "failed", dim: c.dim, sep: i === 0, mistake: c.mistake, hot: c.hot, gloss: (i === 0 && GL.check) || undefined, id: i ? "check-" + i : "check", _part: "check" });
    if (c.out !== false) {
      // its output, under it: the room is kept until the check has finished
      const key = c.source || (st === "failed" ? "check-config-mistyped-key" : "check-config-pass");
      const t = typeof c.out === "string" ? c.out : (lines(key, [[2, 2]])[0] || {}).t || "";
      rows.push({ row: "out", t, tone: st === "failed" ? "fail" : "", chars: fin ? null : 0, id: "check-out", _part: "out" });
    }
  });
  const sp = o.spacelift === undefined ? (ownRepo ? { state: "No changes", dim: true } : null) : o.spacelift;
  if (sp) rows.push({ row: "check", lead: sp.lead === false ? undefined : W.stack, name: sp.name || "Spacelift: proposed run", state: sp.state || "No changes", dim: sp.dim, mistake: sp.mistake, hot: sp.hot, gloss: GL.spacelift || undefined, id: "spacelift", _part: "spacelift" });
  if (o.review !== null) {
    const r = o.review || "waiting";
    rows.push({ row: "who", who: o.reviewer || "a teammate", t: r === "reviewed" ? "" : "review", done: { t: r, kind: r === "reviewed" ? "pass" : "" }, sep: !checks.length && !sp ? true : undefined, id: "review", _part: "review" });
  }
  const m = o.merge || (merged ? "merged" : "off");
  rows.push(
    m === "merged"
      ? Object.assign({ row: "ctl", t: "merged by you", id: "merged", minRows: 1, _part: "merge" }, o.revert ? { buttons: [{ t: "Revert", pressed: o.revert === "pressed", id: "revert" }] } : {})
      : { row: "ctl", buttons: [{ t: "Merge pull request", primary: m !== "off", off: m === "off", pressed: m === "pressed", id: "merge" }], _part: "merge" }
  );
  const checkDone = checks.every((c) => c.state === "passed" || c.state === "failed");
  let focus = o.focus;
  if (!focus) {
    if (sp && (sp.mistake || sp.hot || sp.dim === false)) focus = "spacelift";
    else if (!checkDone || checks.some((c) => c.state === "failed")) focus = "check";
    else focus = "merge";
  }
  const names = o.phone || { check: ["title", "diff", "check", "out"], spacelift: ["title", "diff", "check", "spacelift"], review: ["title", "diff", "check", "review", "merge"], merge: ["title", "diff", "check", "review", "merge"] }[focus] || ["title", "diff", "check", "review", "merge"];
  let phone = pick(rows, names);
  // a check's phone name (the overview's "config check": the check's own name is wide only)
  phone = phone.map((r) => {
    if (r._part === "spacelift" && sp.namePhone) return Object.assign({}, r, { name: sp.namePhone, lead: undefined });
    const c = r._part === "check" && checks[r.id === "check" ? 0 : +String(r.id).slice(6)];
    return c && c.namePhone ? Object.assign({}, r, { name: c.namePhone }) : r;
  });
  // the diff's phone form (cut, only the lines it names) in place of its wide rows
  if (phoneDiff) {
    const at = phone.findIndex((r) => r._part === "diff");
    phone = phone.filter((r) => r._part !== "diff");
    if (at >= 0) phone.splice(at, 0, ...phoneDiff);
  }
  // (Version 7) not opened yet: every row under the title keeps its room, unseen
  if (pre) {
    for (const r of rows) if (r._part !== "title") r.wait = true;
    for (const r of phone) if (r._part !== "title") r.wait = true;
  }
  // a phone's title names the repo in the deck's words ("config repo"): the GitHub name is wide only,
  // and a phone never maps it to those words (deck5 check, the newcomer's finding 12)
  const dir = Object.keys(REPO_NAMES).filter((k) => REPO_NAMES[k] === repo)[0];
  const titlePhone = dir && REPO_WORDS[dir] ? REPO_WORDS[dir] + " · pull request" : undefined;
  return done({ zone: "github", title: repo + " · pull request", titlePhone, clock: o.clock || "", lines: rows, phone });
};

// (Version 7) the config repo's preview pull request (job.6, end.0; ROUND8.md D38 point 2): a pull
// request that tells the stack to use your branch; its plan is your branch's plan; it is never
// merged. The deck's own drawing of GitHub's page, high level (D31): no file or variable name.
//   { title, state: "Open" | "Closed", link: "wait" | "pressed" | null, clock }
//   Rows: [1] the title, the badge [2] "Spacelift · service stack · `Proposed run`" with the
//   link "open the run" (id "open-run": job.6's move) [3] dim "for the preview only"
SC.previewPullRequest = function (o) {
  o = o || {};
  const state = o.state || "Open";
  const rows = [
    { row: "title", t: o.title || "Preview max_clusters (do not merge)", badge: { t: state, kind: state === "Closed" ? "off" : "" }, id: "title", _part: "title" },
    { row: "linkrow", lead: "Spacelift", t: "service stack · `Proposed run`", link: o.link === null ? null : { t: "open the run", id: "open-run", pressed: o.link === "pressed" }, sep: true, minRows: 2, id: "spacelift", _part: "run" },
    // (its room as tall as the run that follows it at the tap: the screen keeps its height)
    { row: "say", t: o.say || "for the preview only", id: "preview-say", minRows: o.room == null ? 2.15 : o.room, _part: "say" },
  ];
  return done({ zone: "github", title: W.repo + " · pull request", titlePhone: "__DECK_REPO_CONFIG_TITLE__ · pull request", clock: o.clock || "", lines: rows, phone: rows });
};

// The check's output, alone (GROUNDED 3.4).
//   { state: "passed" | "failed" | "in progress" | "queued", exit: true }
SC.checkOutput = function (o) {
  o = o || {};
  const st = o.state || "passed", fin = st === "passed" || st === "failed";
  const key = st === "failed" ? "check-config-mistyped-key" : "check-config-pass";
  const cmd = lines("example/config-repo/.github/workflows/ci.yml", [[40, 40]])[0];
  const out = lines(key, [[2, 2]])[0] || { t: "" };
  const raw = rawText(key), exit = raw.filter((l) => /^\[exit code \d+\]$/.test(l))[0] || "";
  const rows = [
    { row: "check", name: "config keys are read by the layers", state: st, required: st === "failed", id: "step", _part: "step" },
    { t: cmd ? cmd.t.trim().replace(/^run:\s*/, "") : "", dim: true, phone: false, _part: "cmd" },
    { row: "out", t: out.t, tone: st === "failed" ? "fail" : "", chars: fin ? null : 0, id: "out", _part: "out" },
  ];
  if (o.exit !== false && exit) rows.push({ row: "out", t: exit.replace(/^\[|\]$/g, ""), tone: "dim", chars: fin ? null : 0, _part: "exit" });
  return done({ zone: "github", title: W.workflow + " / " + W.check, lines: rows, phone: null });
};

// (D109) The config check as you run it on your own computer, before the pull request (path.3):
// the command, as the example's script says to run it, and what it printed. Your own machine, as
// the editor is: a plain rim, no zone. Nothing is retyped: the command is the capture's own first
// line (the command that printed it), the output the capture's own lines.
//   { source: a capture of the check ("check-config-entry-pass"), typing: 0..1 (the command typed
//     in; default 1: whole), out: false (the output keeps its room, unseen, until the command is
//     whole and this is not false),
//     also: { source, line, from, lead } (wide only, under a thin rule: the deck's dim words `lead`,
//     then one line of another capture of the check, from the piece `from` on: what a misspelt key prints),
//     say: the deck's own dim line last, or (D110) a list of such lines (wide only), sayPhone: a phone's own short last line
//     (path.3: with it the docked screen is as tall as the editor it follows, so nothing moves),
//     title, titlePhone, clock,
//     (D158) gloss: the deck's dim line straight under what it printed, wide only (path.3: what the check does and
//     why, and its own word "layers" in words met by then; a phone says it in its sayPhone, the one row it has) }
//   Ids the pointer can travel to: "cmd" (the command), "out" (what it printed), "also"
//   (D179, the opening plan E11) glosses: { cmd, out, also }: each row's plain reading beside it, whole, at every size
//     (a phone wraps it to two rows), shown once the row is: the command's, the OK line's and the misspelt line's.
//     With glosses a phone shows the rows `phone` names, by part: "cmd", "out", "also-lead" (the `also` lead row) and
//     "also". Default: the OK line, the lead and the misspelt line; the command's line is left out. The lead stays
//     with the misspelt line: without it a phone showed "OK" and an "unknown key" line as if one run printed both.
//     `say`, `sayPhone` and `gloss`
//     are the old wide-only and phone-only rows: a phone's shorter wording is what clipped the rows (the opening plan
//     1.5), so a screen with glosses takes none of them (the page reports the mix as an error, which the walk refuses)
SC.localCheck = function (o) {
  o = o || {};
  const key = o.source || "check-config-pass";
  const src = hasLines() ? D.source(keyOf(key)) : null;
  const cmd = "$ " + ((src && src.cmd) || "");
  const typing = o.typing == null ? 1 : Math.max(0, Math.min(1, o.typing));
  const shown = o.out !== false && typing >= 1;
  const out = (lines(key, [[2, 2]])[0] || { t: "" }).t;
  const raw = rawText(key), failed = raw.some((l) => /^\[exit code [1-9]\d*\]$/.test(l));
  const G = o.glosses && typeof o.glosses === "object" ? o.glosses : null;
  if (G && (o.say || o.sayPhone || o.gloss) && D.fail) D.fail("Deck.screens.localCheck", new Error("glosses with say, sayPhone or gloss: a phone's shorter wording is what clipped the rows; give each row its gloss"));
  const rows = [
    { t: cmd, typed: true, chars: typing >= 1 ? null : Math.round(2 + (cmd.length - 2) * typing), caret: (typing > 0 && typing < 1) || undefined, id: "cmd", _part: "cmd" },
    { row: "out", t: out, tone: failed ? "fail" : "", chars: shown ? null : 0, id: "out", _part: "out" },
  ];
  if (G && G.cmd) Object.assign(rows[0], { gloss: G.cmd, glossWait: typing < 1 || undefined });
  if (G && G.out) Object.assign(rows[1], { gloss: G.out, glossWait: !shown || undefined });
  if (o.gloss) rows.push({ row: "say", t: o.gloss, phone: false, wait: !shown || undefined, id: "gloss", _part: "gloss" });
  if (o.also) {
    const n = o.also.line || 2, al = (lines(o.also.source, [[n, n]])[0] || { t: "" }).t, i = o.also.from ? al.indexOf(o.also.from) : -1;
    rows.push({ row: "say", t: o.also.lead || "", sep: true, phone: !!G, wait: !shown || undefined, _part: G ? "also-lead" : "also" });
    rows.push({ row: "out", t: i > 0 ? "…" + al.slice(i) : al, tone: "dim", chars: shown ? null : 0, phone: !!G, id: "also", _part: "also", gloss: G && G.also ? G.also : undefined, glossWait: (G && G.also && !shown) || undefined });
  }
  for (const t of [].concat(o.say || [])) if (t) rows.push({ row: "say", t, phone: false, wait: !shown || undefined, _part: "say" });
  const phone = G
    ? pick(rows, Array.isArray(o.phone) ? o.phone : ["out", "also-lead", "also"])
    : pick(rows, ["cmd", "out"]).concat(o.sayPhone ? [{ row: "say", t: o.sayPhone, wait: !shown || undefined, _part: "say" }] : []);
  return done({ zone: null, title: o.title || "your computer · the config check", titlePhone: o.titlePhone, clock: o.clock || "", lines: rows, phone });
};

// The Spacelift stack: its runs, or its settings (GROUNDED 3.5).
//   { stack, tab: "Tracked runs" | "PRs" | "Environment", runs: [{ title, by, state, delta, blockedBy, none, mistake, hot }],
//     env: [{ name, value, typed, secret, mistake, hot }], trigger: null | "show" | "pressed" }
//   A run with wait: true keeps its room unseen (the run a Trigger click starts, later in the step).
SC.stack = function (o) {
  o = o || {};
  const tab = o.tab || (o.env ? "Environment" : "Tracked runs");
  const rows = [{ row: "tabs", tabs: ["Tracked runs", "PRs", "Environment"], on: tab, phone: true, button: o.trigger ? { t: "Trigger", primary: true, pressed: o.trigger === "pressed", id: "trigger" } : null, _part: "tabs" }];
  const kindOf = (s) => (s === "Unconfirmed" ? "warn" : s === "Finished" ? "pass" : s === "Failed" ? "fail" : s === "Discarded" ? "off" : /Planning|Preparing|Initializing|Applying|Confirmed|Ready/.test(s) ? "busy" : "");
  if (tab !== "Environment")
    (o.runs || []).forEach((r, i) =>
      rows.push({ row: "run", title: r.title || W.prTitle, by: r.by || "triggered by you", state: r.state || "Queued", kind: kindOf(r.state || "Queued"), delta: r.delta, none: r.none, blockedBy: r.blockedBy, mistake: r.mistake, hot: r.hot, wait: r.wait || undefined, id: r.id || "run-" + i, _part: "run" })
    );
  else {
    // (D62) the stack's environment variables, as a scene gives them: the config no longer
    // arrives here (the layers read the YAML themselves), so there is no default row
    (o.env || []).forEach((e, i) =>
      rows.push({ row: "env", name: e.name, value: e.value, typed: e.typed && String(e.value || "").indexOf(e.typed) >= 0 ? e.typed : null, secret: e.secret, mistake: e.mistake, hot: e.hot, id: "env-" + (e.name || i), sep: i === 0, _part: "env" })
    );
  }
  const runs = rows.filter((r) => r._part === "run");
  const phone = [rows[0]].concat(runs.slice(0, 2), rows.filter((r) => r._part === "env").slice(0, 2));
  return done({ zone: "spacelift", title: "stack " + (o.stack || W.stack), lines: rows, phone });
};

// The run, proposed or tracked, with its plan and its apply (GROUNDED 3.6 to 3.8).
//   { stack, kind: "Tracked run" | "Proposed run", title, by, state, watching, clock, trigger,
//     plan: { source, lines, phone, pin, hot, band: "amber" | "plain", red, mistake, say, wait, squeeze } | null,
//     apply: { source, lines, n, current, phone: "done", clip } | null, error: [lines] | null,
//     buttons: "show" | "confirm" | "discard" | "wait" | null, confirmedBy, discardedBy, note, mistake: "confirm" | "discard",
//     head: { title, by, pill } | false, phone: [part names] }
//   stack    "dev-databricks-service" (default) or "dev-databricks-foundation" (Deck.screens.WORDS.foundation)
//   plan.mistake  the creature's mark beside that line, wide only (phoneMark: true on a phone too)
//   plan     any capture: plan-create, plan-hand-change-analytics, plan-max-clusters-lost,
//            foundation-plan-feature-on, sample-foundation-plan-replace ... A plan that says
//            "No changes." runs Planning › Finished (nothing to confirm). A capture of sample output
//            adds the tag "sample output"
//   apply.clip  on a phone, an apply line ends after this piece of it, with "…" ("after 9s")
//   trigger  "show" | "pressed": the stack's Trigger button, beside who started the run
//   head     a phone's first row: the run's title in bold (title: true), who started it (by: true,
//            or other words: "confirmed by a teammate"), and the state as a pill (pill: true).
//            Default { by: true, pill: true }
//   phone    the rows a phone shows, in order, by name: "head", "track", "plan", "apply", "ctl",
//            "state" (the state alone, as a chip), "error". Default: head, the plan (or the
//            apply), ctl
//   On a phone the plan's lines lose their indent and the runs of spaces before "=" (plan.squeeze:
//   false keeps them; "all" squeezes a wide screen's lines too, for a long line on a laptop).
//   notes    (Version 8) the deck's own dim rows: [{ t, typed, at: "top" | "end", phone, id }].
//            "top" stands under the title row (and first on a phone): job.4's "runbook code: your
//            branch" (typed: "your branch", blue); "end" stands under everything, wide only unless
//            phone: true ("the team's how-to pages have the exact steps"); wait: true keeps a
//            note's room, unseen, until it shows (job.6's "closed without merging")
//   (Version 7)
//   buttons  also "dim": Confirm · Discard drawn dim, as a picture of what will come, with no
//            ids (path.6: not a control yet)
//   ctlSay   words that stand in the buttons' room once they are gone (rename.1: "the rename is
//            still on `main`"), dim, the same height. (deck 7) With buttons: "dim", words beside
//            the dim buttons, on a phone too (path.6: "a teammate decides")
//   confirmPlain  (deck 7) Confirm drawn as a plain button, not the filled main one (rename.0,
//            rename.1: Discard is the move, and Confirm must not look like the way on)
//   config   { line: 7, add: "max_clusters: 3", id }: a first row with the team's file's line, the
//            piece `add` blue, on a new line under it (job.11)
//   plan.ids    { <line>: "<id>" }: ids for plan lines (job.11 "change-max", manual.1
//               "change-autostop"), for a step's ⊕
//   plan.join   [[a, b]]: line b joins line a's row (one wrapped sentence, one row; merge.3)
//   plan.plain  { <line>: "words" }: a phone shows the deck's plain words in that line's place, in
//               its band (rename.0: "`data-science` will be destroyed"); a wide screen the line
//   The head row's state pill has the id "state-chip" (path.6's ⊕)
//   titlePhone  the title bar on a phone (default "service stack" for dev's service stack)
SC.run = function (o) {
  o = o || {};
  const kind = o.kind || "Tracked run", proposed = /^Proposed/.test(kind);
  // (deck 7) state: null: no run yet (a held Trigger): the state's room is kept, unseen
  const noRun = o.state === null;
  const state = o.state || "Planning";
  if (RUN_STATES.indexOf(state) < 0 && D.fail) D.fail("Deck.screens.run", new Error('"' + state + '" is not one of Spacelift\'s run states: ' + RUN_STATES.join(", ")));
  const plan = o.plan || null;
  // a plan that finds nothing to do: its run goes Planning › Finished
  const planSays = (src) => lines(src || "plan-create").some((l) => /^\s*No changes\./.test(l.t));
  const noOp = proposed || (plan && (/no-changes/.test(plan.source || "") || planSays(plan.source))) || o.noChanges;
  // the short track, and where the real state stands on it
  const short = noOp ? ["Planning", "Finished"] : ["Planning", "Unconfirmed", "Applying", "Finished"];
  const after = !!o.confirmedBy || !!o.apply;
  let at, word = state, lit = "on";
  if (/^(Queued|Ready|Initializing|Planning|Stopped|Canceled|Skipped)$/.test(state) || (state === "Preparing" && !after)) at = 0;
  else if (state === "Unconfirmed") (at = 1), (lit = "warn");
  else if (/^(Confirmed|Applying|Preparing)$/.test(state)) at = noOp ? 1 : 2;
  else if (state === "Finished") (at = short.length - 1), (lit = "pass");
  else if (state === "Discarded") (at = noOp ? 1 : 2), (lit = "gone");
  else if (state === "Failed") (at = o.failedAt != null ? o.failedAt : plan ? short.length - 2 : 0), (lit = "fail");
  if (/^(Stopped|Canceled|Skipped)$/.test(state)) lit = "gone";
  const terminal = /^(Discarded|Failed|Stopped|Canceled|Skipped)$/.test(state);
  // (Version 7) the lit chip has the id "state-chip" on a wide screen (the phone's is the head row's pill)
  const chips = short.map((t, i) => (i < at ? { t, done: true } : i === at ? { t: word, lit: true, kind: lit, id: "state-chip" } : { t }));
  const shown = terminal ? chips.slice(0, at + 1) : chips;
  // on a phone the chip before, the current chip and the chip after
  shown.forEach((c, i) => {
    if (Math.abs(i - at) > 1) c.phone = false;
  });
  const by = o.by || (proposed ? "push to `" + W.branch + "`" : "triggered by you");
  const trig = o.trigger ? { t: "Trigger", primary: true, pressed: o.trigger === "pressed", id: "trigger" } : null;
  const rows = [];
  // title: "" leaves the run's title out (a run that is not from your pull request: a teammate's, the stack's)
  rows.push({ row: "title", t: o.title != null ? o.title : W.prTitle, by, side: o.watching ? { who: "you", t: "watching" } : null, button: trig, id: "title", cls: "sc-btnroom", _part: "title" });
  const trackRow = { row: "track", chips: shown, id: "state", wait: noRun || undefined, _part: "track" };
  rows.push(trackRow);
  // a phone's first row: the title or who started it, and the state (ROUND8-OVERVIEW: "[1] chip Unconfirmed")
  const pillKind = { Unconfirmed: "warn", Finished: "pass", Failed: "fail", Discarded: "off", Applying: "busy", Planning: "busy", Confirmed: "busy", Preparing: "busy", Initializing: "busy" }[state] || "";
  const hd = o.head === false ? null : Object.assign({ title: false, by: true, pill: true }, o.head || {});
  const headRow = hd
    ? { row: "title", t: hd.title ? (o.title != null ? o.title : W.prTitle) : "", by: hd.by === true ? by : typeof hd.by === "string" ? hd.by : null, badge: hd.pill ? { t: state, kind: pillKind, id: "state-chip" } : null, button: trig, id: "head", cls: "sc-btnroom", _part: "head" }
    : null;
  const stateRow = { row: "track", chips: [{ t: state, lit: true, kind: lit }], id: "state-chip", wait: noRun || undefined, _part: "state" };
  if (proposed) rows.push({ row: "say", t: "a preview: it cannot apply", phone: false, _part: "say" });
  // the plan: lines of a capture, by number, never retyped
  let applyOn = !!(o.apply && (o.apply.n == null || o.apply.n > 0));
  let phonePlan = null;
  const squeeze = (t) => String(t).replace(/^\s+/, "").replace(/ {2,}=/g, " =");
  if (plan) {
    const src = plan.source || "plan-create";
    const pinned = (o.pinned || applyOn) && plan.pin !== false;
    const want = pinned ? plan.pin || plan.phone || plan.lines : plan.lines;
    const phoneWant = plan.phone || want;
    const strong = [];
    const make = (want, part, gaps, phone) =>
      lines(src, want, { strong, gaps }).map((l, i, all) => {
        const d = { t: (phone && plan.squeeze !== false) || plan.squeeze === "all" ? squeeze(l.t) : l.t, lang: "plan", _part: part };
        if (l.dim || l.t === "⋯") d.dim = true;
        const num = numberAt(src, want, i, all, gaps);
        if (num != null) d._no = num;
        if (/^\s*(Plan:|No changes\.)/.test(l.t)) (d.strong = true), (d.id = "summary");
        else if (/^\s*# .*(will be|must be)/.test(l.t) && !d.id) d.id = "key";
        if (num != null && plan.hot === num) d.hot = plan.band || "amber";
        // (a phone leaves the creature's mark out unless plan.phoneMark: the mark widens the gutter,
        // and when it goes inside the step the rows would wrap again and move)
        if (num != null && plan.mistake === num && (!phone || plan.phoneMark)) d.mistake = true;
        if (num != null && plan.red != null && plan.hot === num) (d.row = "plan"), (d.red = plan.red);
        if (state === "Discarded") d.dim = true;
        // (Version 7) ids for a step's ⊕; a phone's plain words in a line's place
        if (num != null && plan.ids && plan.ids[num]) d.id = plan.ids[num];
        if (phone && num != null && plan.plain && plan.plain[num]) Object.assign(d, { row: "say", t: plan.plain[num], lang: undefined, cls: "sc-plain" });
        // plan.wait: the plan is not printed yet (the run is still Planning); its rows keep their room
        if (plan.wait) d.wait = true;
        return d;
      });
    // (D126) plan.join [[a, b]]: line b's words go on line a's row, so one sentence that the capture
    // wraps is one row (merge.3's tap target): the capture's own words, never retyped
    const join = (list) => {
      for (const [a, b] of plan.join || []) {
        const ra = list.find((d) => d._no === a), rb = list.find((d) => d._no === b);
        if (ra && rb && !rb.row) (ra.t = ra.t.replace(/\s+$/, "") + " " + String(rb.t).trim()), list.splice(list.indexOf(rb), 1);
      }
      return list;
    };
    const pl = join(make(want, "plan"));
    // first use: one line of the deck's own words, after the plan's last line (Round 8 polish:
    // never between the product's lines)
    if (plan.say) pl.push({ row: "say", t: W.terraformName, phone: false, wait: plan.wait || undefined, _part: "say" });
    pl.forEach((d) => rows.push(d));
    // a phone: no "⋯" row between the lines (every row counts there)
    phonePlan = join(make(phoneWant, "plan", false, true));
  }
  // the apply's lines: they print one by one (`n`); a line not printed yet keeps its room
  let applyRows = [];
  if (o.apply) {
    const ap = o.apply, src = ap.source || "sample-apply-create";
    const all = lines(src, ap.lines || null).filter((l) => l.t.trim());
    const n = ap.n == null ? all.length : ap.n;
    applyRows = all.map((l, i) => ghost({ t: l.t, lang: "plan", strong: /^Apply complete!/.test(l.t) || undefined, id: "apply-" + i, sep: i === 0 || undefined, _part: "apply" }, i < n));
    applyRows.forEach((d) => rows.push(d));
    applyOn = true;
  }
  if (o.error) o.error.forEach((t, i) => rows.push({ t, lang: "plan", sep: i === 0 || undefined, id: i ? undefined : "error", _part: "error" }));
  // the controls: Confirm and Discard while the run is Unconfirmed; then who confirmed, in the same room
  const btns = o.buttons !== undefined ? o.buttons : state === "Unconfirmed" ? "show" : null;
  let ctl = null;
  // "wait": the buttons' room is kept, unseen (a run still Planning that will be Unconfirmed in
  // the same step: on a phone nothing may move)
  if (btns === "dim")
    ctl = { row: "ctl", buttons: [{ t: "Confirm", off: true }, { t: "Discard", off: true }], t: o.ctlSay || undefined, id: o.ctlSay ? "ctl-say" : undefined, sep: true, _part: "ctl" };
  else if (btns)
    ctl = { row: "ctl", wait: btns === "wait" || undefined, buttons: [{ t: "Confirm", primary: !o.confirmPlain, pressed: btns === "confirm", id: "confirm" }, { t: "Discard", pressed: btns === "discard", id: "discard" }], right: o.note !== false ? W.teammateOnly : null, mistake: o.mistake === "confirm" || o.mistake === "discard" || undefined, sep: true, _part: "ctl" };
  // (Version 8) a room kept for "dim" buttons with their words: the same height before and after
  if (btns === "wait" && o.ctlSay) Object.assign(ctl, { buttons: [{ t: "Confirm", off: true }, { t: "Discard", off: true }], t: o.ctlSay, right: null });
  else if (o.ctlSay) ctl = { row: "ctl", t: o.ctlSay, sep: true, id: "ctl-say", _part: "ctl" };
  else if (o.confirmedBy) ctl = { row: "ctl", who: o.confirmedBy, t: "confirmed", sep: true, id: "confirmed", _part: "ctl" };
  else if (state === "Discarded" && o.discardedBy) ctl = { row: "ctl", who: o.discardedBy, t: "discarded", sep: true, id: "discarded", _part: "ctl" };
  if (ctl) rows.push(ctl);
  // phone: the rows it names, in order
  let applyPhone = [];
  if (applyOn && applyRows.length && o.apply.phone === "done") {
    // apply.phone "done": a phone shows only the plan's summary and `Apply complete!` (its room kept)
    const sum = (phonePlan || []).filter((d) => d.strong);
    applyPhone = sum.concat(applyRows.filter((d) => /^Apply complete!/.test(d.t)));
  } else if (applyOn && applyRows.length) {
    // apply.clip: on a phone, a long apply line ends after this piece of it, with "…" (as the
    // editor's clip): clip: "after 9s" leaves out the line's "[id=…]"
    const cl = o.apply.clip;
    const clipped = cl ? applyRows.map((d) => {
      const i = d.t.indexOf(cl);
      return i >= 0 && i + cl.length < d.t.length ? Object.assign({}, d, { t: d.t.slice(0, i + cl.length) + " …" }) : d;
    }) : applyRows;
    const printed = clipped.filter((d) => d.chars !== 0);
    const doneRow = clipped.filter((d) => /^Apply complete!/.test(d.t))[0];
    const steps = clipped.filter((d) => d !== doneRow);
    // the last printed line (or, before any, the line that will print last): "Creation complete ..."
    const cur = printed.filter((d) => d !== doneRow).slice(-1)[0] || Object.assign({}, steps[steps.length - 1] || steps[0], { chars: 0 });
    // the current line stands in a room as tall as the longest of them, so nothing moves
    const tall = Math.max.apply(null, steps.map((d) => Math.ceil((d.t.length + 2) / 41)).concat([1]));
    applyPhone = [Object.assign({}, cur, { minRows: tall, id: "apply-now", sep: undefined })].concat(doneRow ? [doneRow] : []);
  }
  const names = o.phone || ["head"].concat(applyPhone.length ? ["apply"] : ["plan"], o.error ? ["error"] : [], ["ctl"]);
  let phone = [];
  for (const n of names) {
    if (n === "head" && headRow) phone.push(headRow);
    else if (n === "track") phone.push(trackRow);
    else if (n === "state") phone.push(stateRow);
    else if (n === "plan" && phonePlan) phone = phone.concat(phonePlan.filter((d) => d._part !== "say"));
    else if (n === "apply") phone = phone.concat(applyPhone);
    else if (n === "error") phone = phone.concat(rows.filter((r) => r._part === "error"));
    else if (n === "ctl" && ctl) phone.push(Object.assign({}, ctl, { right: null }));
  }
  // the deck's own rows (notes): at the top, under the title; at the end, under everything
  const notes = (o.notes || []).map((n, i) => ({ row: "say", t: n.t, typed: n.typed || undefined, id: n.id || "note-" + i, wait: n.wait || undefined, _part: "note", _at: n.at === "end" ? "end" : "top", phone: n.phone }));
  // (Version 8, D46; D62) the data science team's entry in its warehouses file, block style: its name's
  // line (7, dim) and the one line added under it (10, blue: from the capture's scratch copy, FACTS-R8 10.3)
  if (o.config) {
    const cf = o.config, no = cf.line || 7, raw = lineOf(W.file, no) || "";
    // (review N6) headed as the config repo's file, so it never reads as Spacelift's
    const rows = [{ row: "say", t: cf.head || "__DECK_REPO_CONFIG_TITLE__ · __DECK_ENV_DEV__ · warehouses.yml", id: (cf.id || "devline") + "-head", _part: "note", _at: "top" }, { row: "devline", no, t: raw.replace(/^\s+/, "  "), dim: true, id: cf.id || "devline", _part: "note", _at: "top" }];
    if (cf.add) rows.push({ row: "devline", no: cf.addNo || 10, t: "    " + cf.add, typed: cf.add, mark: "+", id: (cf.id || "devline") + "-add", _part: "note", _at: "top" });
    notes.unshift(...rows);
  }
  const tops = notes.filter((n) => n._at === "top"), ends = notes.filter((n) => n._at === "end");
  if (tops.length) rows.splice(1, 0, ...tops);
  for (const n of ends) rows.push(n);
  phone = tops.filter((n) => n.phone !== false).concat(phone, ends.filter((n) => n.phone === true));
  // the strip: the title bar and its first two rows (the state, and the one current line)
  const current = applyRows.filter((d) => d.chars !== 0).slice(-1)[0];
  const stripRows = [trackRow].concat(current ? [Object.assign({}, current, { sep: undefined })] : rows.filter((r) => r.id === "summary").slice(0, 1));
  const tags = [kind];
  const planTag = plan ? tagOf(keyOf(plan.source || "plan-create")) || tagOf("captured-r8/" + (plan.source || "plan-create")) : "";
  const applyTag = applyOn && o.apply ? tagOf(keyOf(o.apply.source || "sample-apply-create")) || tagOf("captured-r8/" + (o.apply.source || "sample-apply-create")) : "";
  if (planTag || applyTag || o.error) tags.push("sample output");
  // (Version 7) a phone's title is the deck's word for the stack, "service stack" (ROUND8-OVERVIEW
  // section 8: "service stack (wide: dev-databricks-service)"), so the title bar keeps one row
  return done({ zone: "spacelift", runState: noRun ? null : state, title: o.stack || W.stack, titlePhone: o.titlePhone || (!o.stack || o.stack === W.stack ? "service stack" : o.stack), tag: tags, clock: o.clock || "", lines: rows, phone, strip: stripRows });
};
// the line number of the i-th line Deck.lines gave for `want` (gaps give a "⋯" row with none)
function numberAt(src, want, i, all, gaps) {
  if (!want) return null;
  const list = [];
  const rs = want.length === 2 && typeof want[0] === "number" && typeof want[1] === "number" ? [want] : want;
  let prev = 0;
  for (const r of rs) {
    const a = typeof r === "number" ? r : r[0], b = typeof r === "number" ? r : r.length > 1 ? r[1] : r[0];
    if (prev && a > prev + 1 && gaps !== false) list.push(null);
    for (let n = a; n <= b; n++) list.push(n);
    prev = b;
  }
  return list.length === all.length ? list[i] : null;
}

// The storage container: the state files and their lease (GROUNDED 3.9).
//   { account, container, folder, blobs: [{ name, lease: "Available" | "Leased", deleted, gone, mistake }], showDeleted: null | false | true }
SC.container = function (o) {
  o = o || {};
  const rows = [];
  if (o.showDeleted != null) rows.push({ row: "field", label: "Show deleted blobs", box: { on: !!o.showDeleted, id: "show-deleted" }, _part: "toggle" });
  rows.push({ row: "tbl", head: true, cells: ["Name", "Lease state"], _part: "head" });
  rows.push({ row: "tbl", cells: [{ t: o.folder || "__DECK_ENV_DEV__/", mono: true, cls: "folder" }, ""], _part: "folder" });
  (o.blobs || [{ name: "databricks-foundation.tfstate", lease: "Available" }, { name: "databricks-service.tfstate", lease: "Available" }]).forEach((b) => {
    const gone = b.gone || (b.deleted && !o.showDeleted);
    rows.push({
      row: "tbl",
      cells: [{ t: gone ? "" : b.name, mono: true, dim: !!b.deleted, cls: "in" }, gone ? "" : { pill: b.deleted ? { t: "Deleted", kind: "off" } : { t: b.lease || "Available", kind: b.lease === "Leased" ? "busy" : "" } }],
      mistake: b.mistake, hot: b.hot, id: "blob-" + b.name, _part: "blob",
    });
  });
  return done({ zone: "azure", title: "storage account " + (o.account || W.account) + " · container " + (o.container || W.container), cols: "minmax(0, 1fr) max-content", lines: rows, phone: rows.filter((r) => r._part !== "folder") });
};

// A blob's earlier versions (GROUNDED 3.9). The ids are the times the blob was written (synthetic).
//   { blob, versions: [{ id, current, sel }], button: null | "show" | "pressed" }
SC.versions = function (o) {
  o = o || {};
  const vs = o.versions || [{ id: "2026-11-27 10:41:07", current: true }, { id: "2026-11-27 09:58:12" }, { id: "2026-11-26 16:20:44" }];
  const rows = [{ row: "tabs", tabs: ["Overview", "Versions"], on: "Versions", _part: "tabs" }, { row: "tbl", head: true, cells: ["Version", ""], _part: "head" }];
  vs.forEach((v, i) => rows.push({ row: "tbl", cells: [{ t: v.id, mono: true }, v.current ? { pill: { t: "Current version" } } : ""], hot: v.sel ? "plain" : undefined, mistake: v.mistake, id: "version-" + i, _part: "version" }));
  if (o.button !== null) rows.push({ row: "ctl", buttons: [{ t: "Make current version", primary: true, pressed: o.button === "pressed", off: !vs.some((v) => v.sel), id: "make-current" }], sep: true, _part: "ctl" });
  return done({ zone: "azure", title: "container " + W.container + " / " + (o.blob || W.blob), cols: "minmax(0, 1fr) max-content", lines: rows, phone: null });
};

// The state file's own lines: sample output in Terraform's state format (GROUNDED 3.10).
//   { blob, serial: 12, instances: [{ key, id, name, mins, show }], hot: key }
SC.stateFile = function (o) {
  o = o || {};
  // an instance named by a known key takes that warehouse's values for what it leaves out
  // ({ key: "analytics", show: k } is enough)
  const KNOWN = { shared: { key: "shared", id: "0000000000000001", name: "dev-shared", mins: 10 }, analytics: { key: "analytics", id: "0000000000000002", name: "dev-data-science", mins: 10 } };
  const ins = (o.instances || [KNOWN.shared, KNOWN.analytics]).map((i) => Object.assign({}, KNOWN[i.key] || {}, i));
  const rows = [
    { t: "{", _part: "open" },
    { t: '  "version": 4,', _part: "version" },
    { t: '  "serial": ' + (o.serial == null ? 12 : o.serial) + ",", id: "serial", _part: "serial" },
    { t: '  "resources": [', _part: "res" },
    { t: '    { "module": "module.workspace", "type": "databricks_sql_endpoint", "name": "team",', _part: "type" },
    { t: '      "instances": [', _part: "inst" },
  ];
  const hot = o.hot != null ? o.hot : null;
  const last = ins.filter((i) => q(i.show) > 0).slice(-1)[0];
  const focus = hot || (last ? last.key : null);
  ins.forEach((it, i) => {
    const on = q(it.show) > 0;
    const end = i === ins.length - 1 ? " }" : " },";
    const a = { t: '        { "index_key": "' + it.key + '",', hot: hot === it.key ? "plain" : undefined, id: "key-" + it.key, _part: "key" };
    const b = { t: '          "attributes": { "id": "' + it.id + '", "name": "' + it.name + '", "auto_stop_mins": ' + it.mins + " }" + end, hot: hot === it.key ? "plain" : undefined, id: "attrs-" + it.key, _part: focus === it.key ? "attrs-focus" : "attrs" };
    rows.push(ghost(a, on), ghost(b, on));
  });
  // a phone (Round 8 polish): the serial, then the one instance the step is about in three short
  // lines (its key, its name, auto_stop_mins), with a "⋯" at the depth in between
  const f = ins.filter((i) => i.key === focus)[0];
  let phone;
  if (f) {
    const on = q(f.show) > 0, hk = hot === f.key ? "plain" : undefined;
    phone = [
      rows[2],
      { t: "    ⋯", dim: true },
      ghost({ t: '        { "index_key": "' + f.key + '",', hot: hk, id: "key-" + f.key }, on),
      ghost({ t: '          "name": "' + f.name + '",', hot: hk }, on),
      ghost({ t: '          "auto_stop_mins": ' + f.mins + " }", hot: hk }, on),
    ];
  } else phone = pick(rows, ["serial", "key", "attrs-focus"]).sort((x, y) => rows.indexOf(x) - rows.indexOf(y));
  return done({ zone: "azure", title: o.blob || W.blob, tag: "sample output", lines: rows, phone });
};

// The SQL Warehouses list (GROUNDED 3.11): Name, State, Size, in the yard's order.
//   { workspace, rows: [{ name, state, size, show, mistake }], hot: name, create: false | "show" | "pressed" }
SC.warehouses = function (o) {
  o = o || {};
  const list = o.rows || [{ name: "dev-shared", state: "running", size: "2X-Small" }];
  const rows = [];
  if (o.create) rows.push({ row: "ctl", buttons: [{ t: "Create SQL warehouse", primary: true, pressed: o.create === "pressed", id: "create" }], _part: "create" });
  rows.push({ row: "tbl", head: true, cells: ["Name", "State", { t: "Size", phone: false }], _part: "head" });
  list.forEach((r) => {
    const show = q(r.show);
    rows.push({
      row: "tbl",
      cells: [{ t: r.name, mono: true, strong: true, sub: r.size || "2X-Small" }, { glyph: r.state || "stopped" }, { t: r.size || "2X-Small", phone: false }],
      show, mistake: r.mistake, hot: o.hot === r.name ? "plain" : undefined, id: "wh-" + r.name, _part: "row",
    });
  });
  return done({ zone: "databricks", title: "SQL Warehouses · " + (o.workspace || W.workspace), cols: "minmax(0, 1.5fr) minmax(0, 1fr) minmax(0, 0.8fr)", lines: rows, phone: rows });
};

// A warehouse's own page (GROUNDED 3.11): its fields, Auto Stop, Save, the clock, the day strip.
//   { name, size, state, autoStop: { on, mins }, save: null | "Save" | "Saved" | "pressed", clock,
//     day: { from, to, fromLabel, toLabel, running, queries, waste }, say, mistake: true, hot: "autostop", tapRow }
//   The day strip is the page's Monitoring tab, as the deck draws it: its rows are the tab's own
//   charts' names, "Clusters" (running) and "Running queries"; fromLabel / toLabel are the words at
//   its two ends ("Tue 09:00"), from and to the times its cells count from.
SC.warehouse = function (o) {
  o = o || {};
  const name = o.name || "dev-shared";
  const as = Object.assign({ on: true, mins: 10 }, o.autoStop || {});
  // (D140) tapRow: the whole Auto Stop row is the "autostop" control (its label, the box, the minutes and
  // the words), for a move that reads the setting (your own ticket's ticket.7); without it, the box alone,
  // which manual.0's pointer unticks
  const bx = o.tapRow ? undefined : "autostop", rid = o.tapRow ? "autostop" : undefined;
  const rows = [
    { row: "field", label: "Name", value: name, mono: true, phone: false, _part: "name" },
    { row: "field", label: "Cluster size", value: o.size || "2X-Small", phone: false, _part: "size" },
    { row: "field", label: "State", glyph: o.state || "running", id: "state", _part: "state" },
    // (deck 7 fix) switched off it reads as off: "Off: never stops", amber, the minutes gone
    as.on
      ? { row: "field", label: "Auto Stop", box: { on: true, id: bx }, t: "After", num: { t: String(as.mins) }, after: "minutes of inactivity", hot: o.hot === "autostop" ? "plain" : undefined, id: rid, _part: "autostop" }
      : { row: "field", label: "Auto Stop", box: { on: false, id: bx }, t: "Off: never stops", warn: true, mistake: o.mistake || undefined, hot: o.hot === "autostop" ? "plain" : undefined, id: rid, _part: "autostop" },
  ];
  // (Version 8, D48 point 1) Scaling, as the form names it (minimum and maximum clusters, FACTS-SURFACES
  // 7.5), and how many clusters are running now (the deck's own words for the Monitoring tab's chart)
  if (o.scaling) rows.push({ row: "field", label: "Scaling", t: "Min " + o.scaling.min + " · Max " + o.scaling.max + " clusters", hot: o.hot === "scaling" ? "plain" : undefined, id: "scaling", _part: "scaling" });
  if (o.running != null) rows.push({ row: "field", label: "Clusters", t: o.running + " running" + (o.runningSay ? " · " + o.runningSay : ""), id: "running-now", hot: o.hot === "running" ? "plain" : undefined, _part: "running" });
  if (o.save) rows.push({ row: "ctl", buttons: [{ t: o.save === "Saved" ? "Saved" : "Save", primary: o.save !== "Saved", off: o.save === "Saved", pressed: o.save === "pressed", id: "save" }], sep: true, _part: "save" });
  if (o.day) {
    const d = o.day;
    rows.push({ row: "day", label: "Monitoring", ends: [d.fromLabel || d.from, d.toLabel || d.to], sep: true, _part: "day" });
    // running cells are red where the cost is caused by a mistake (waste: true, or the times it covers)
    const red = d.waste === true ? "red" : Array.isArray(d.waste) ? SC.cells(d.waste, d.from, d.to).map((v) => (v >= 0.5 ? 1 : 0)) : "bone";
    rows.push({ row: "day", label: "Clusters", cells: SC.cells(d.running, d.from, d.to), tone: red, id: "running", _part: "day" });
    rows.push({ row: "day", label: "Running queries", cells: SC.cells(d.queries, d.from, d.to), tone: "bone", id: "queries", _part: "day" });
  }
  // (deck 7) sayWait: the line keeps its room, unseen, until its time (manual.0: "No queries since 17:00." only once it is night)
  if (o.say) rows.push({ row: "say", t: o.say, id: "say", wait: o.sayWait || undefined, _part: "say" });
  return done({ zone: "databricks", title: "SQL Warehouses / " + name, clock: o.clock || "", lines: rows, phone: rows.filter((r) => r.phone !== false) });
};
// Deck.screens.cells(spec, from, to): 24 cells (0..1 each) for a day strip, from
//   an array of 24 numbers (given as is), "all" / "none", or a list of [start, end] times of day
//   ([["09:14", "18:05"]]): each cell is the part of its hour (from `from`) that is inside a range
SC.cells = function (spec, from, to) {
  if (Array.isArray(spec) && (spec.length === 0 || typeof spec[0] === "number")) return spec.slice(0, 24).concat(new Array(Math.max(0, 24 - spec.length)).fill(0));
  if (spec === "all") return new Array(24).fill(1);
  if (!spec || spec === "none") return new Array(24).fill(0);
  const h = (t) => (D.cost && D.cost.hours ? D.cost.hours(t) : +String(t).split(":")[0] + +String(t).split(":")[1] / 60);
  const f = h(from || "00:00");
  const rel = (t) => (((h(t) - f) % 24) + 24) % 24;
  const out = new Array(24).fill(0);
  for (const r of spec) {
    let a = rel(r[0]), b = rel(r[1]);
    if (b <= a) b += 24;
    b = Math.min(b, 24);
    for (let i = 0; i < 24; i++) out[i] = Math.min(1, out[i] + Math.max(0, Math.min(i + 1, b) - Math.max(i, a)));
  }
  return out;
};

// The provider's documentation: a resource's page on the Terraform Registry, schematic, no logo
// (ROUND8.md D18; FACTS-SURFACES 12). Words: short pieces of the page, quoted exactly.
//   { version: "1.145.0", latest: "1.145.0", menu: false, open: "Argument reference",
//     args: ["name", "cluster_size", "auto_stop_mins"], hot: "auto_stop_mins", mistake, filter: "" }
const DOC_SECTIONS = ["Example usage", "Argument reference", "Attribute reference", "Access control", "Timeouts", "Import", "Related resources"];
const DOC_ARGS = {
  // the page's own sentences, in short pieces (FACTS-SURFACES 12.5); phone: what a phone row shows
  name: { mark: "(Required)", t: "Name of the SQL warehouse. Must be unique.", phone: "" },
  cluster_size: { mark: "(Required)", t: 'The size of the clusters … "2X-Small", … "5X-Large".', phone: "" },
  auto_stop_mins: { t: "Idle minutes before the warehouse stops. … Use `0` to disable autostop.", phone: "Use `0` to disable autostop." },
  // (Version 8, D48) the setting chapter 2 looks for: no marker (optional), and its default (FACTS-SURFACES 12.5, line 39)
  max_num_clusters: { t: "Maximum number of clusters … Defaults to `1`. …", phone: "Defaults to `1`." },
  min_num_clusters: { t: "Minimum number of available clusters … Defaults to `1`.", phone: "" },
  id: { t: "the unique ID of the SQL warehouse." },
  jdbc_url: { t: "JDBC connection string." },
  state: { t: "The current state of the …" }, // (the page's own words cut at "…" where they say "endpoint" in prose, D13)
};
// the other arguments of the section, dim on a wide screen (names only)
const DOC_OTHER = ["min_num_clusters", "max_num_clusters", "tags", "enable_serverless_compute", "warehouse_type"];
// the deck's own dim glosses beside two headings (ROUND8-OVERVIEW docs.1, wide only)
const DOC_GLOSS = { "Example usage": "a block to copy", "Attribute reference": "what you get back, such as `id`" };
SC.DOC_SECTIONS = DOC_SECTIONS;
// ---- the provider's own repository on GitHub (FACTS-SURFACES 15; schematic, no logo: 15, X1) ----
// the file docs/resources/sql_endpoint.md at a tag: its headings' lines (15.2, the same at
// v1.141.0 and v1.145.0), its argument lines (12.5, 15.2) and the start of its example (15.2)
const GH = {
  repo: "databricks/terraform-provider-databricks",
  file: "docs/resources/sql_endpoint.md",
  heads: [[5, "# databricks_sql_endpoint Resource"], [13, "## Example usage"], [32, "## Argument reference"], [59, "## Attribute reference"]],
  // the example block's first lines (the file's lines 17-18, FACTS-SURFACES 15.2)
  // (the page's own words, cut at "…" where they say "endpoint" in prose: the deck never does, D13)
  example: ['resource "databricks_sql_endpoint" "this" {', '  name             = "…"'],
  args: {
    // whole: the file's line, exactly; phone: the same line with "…" where words are left out
    name: { mark: "(Required)", t: "Name of the SQL warehouse. Must be unique.", phone: "Name of the SQL warehouse. …" },
    cluster_size: { mark: "(Required)", t: 'The size of the clusters … "2X-Small", … "5X-Large".', phone: "The size of the clusters …" },
    auto_stop_mins: { t: "Idle minutes before the warehouse stops. Defaults to `120` for PRO/CLASSIC and `10` for REALTIME. Use `0` to disable autostop. REALTIME requires `0` or at least `5`.", phone: "… Defaults to `120` for PRO/CLASSIC … Use `0` to disable autostop.", short: "Idle minutes before the warehouse stops. …" },
    // (Version 8) line 39: no marker; the words before "Defaults to `1`." are not in the facts
    // (ROUND8-OVERVIEW 9.4 issue 8), so the line starts with "…"
    max_num_clusters: { t: "… Defaults to `1`. Must be `1` for REALTIME warehouses.", phone: "… Defaults to `1`. …" },
    id: { t: "the unique ID of the SQL warehouse." },
    jdbc_url: { t: "JDBC connection string." },
  },
};
SC.GITHUB_DOCS = GH;
const argRow = (name, a, phoneText, o, idOf) => ({ row: "arg", name, mark: a.mark, t: phoneText ? (a.phone != null ? a.phone : a.t) : a.t, id: idOf || "arg-" + name, hot: o.hot === name ? o.band || "plain" : undefined, mistake: o.mistake === name || undefined });
// site: "github": the provider's repository at a tag (Version 8: ref.0, job.1)
//   { site: "github", view: "file" | "section", ref: "v1.141.0" | "main", picked: true, clock,
//     fileNote, line, lineNote, args, more, hot, band: "plain" | "amber", mistake }
//   file      (ref.0) [1] the branch-or-tag selector (blue once you picked it) [2] the file's path,
//             with fileNote dim after it ("a warehouse's old name") [3] its `## Argument reference`
//             line [4-5] the argument `line` (default "auto_stop_mins"), cut with "…", with
//             lineNote dim after it ("your line set this"). Wide adds the title line,
//             `## Example usage` above row 3, `## Attribute reference` under row 5,
//             `CHANGELOG.md` · dim "when each setting arrived", and the deck's dim line "the
//             Terraform Registry shows this same file as a page".
//             Ids: "ref", "file", "doc-title", "sec:Example usage", "sec:Argument reference",
//             "sec:Attribute reference", "arg-<line>", "changelog"
//   section   (job.1) the file rendered at its Argument reference (title bar "GitHub · sql_endpoint.md ·
//             Argument reference", the tag as a chip): `args` (default name, cluster_size,
//             max_num_clusters), each with the page's own words, cut with "…" on a phone; `more`:
//             wide-only rows under them, [{ name, dim: true, note }] (the `auto_stop_mins` line with
//             "the `auto_stop_mins: 10` you typed is this one"). Ids: "arg-<name>"
//   (Version 7)
//   chip      (file) the deck's chip beside the picker, "the version your runs use" (id
//             "version-chip"): a string, or { t, show: 0..1 } (its room kept while 0)
//   secNote   (file) dim words after `## Argument reference` ("every setting")
//   fileNotePhone, secNotePhone, lineNotePhone   (file) a phone's own shorter notes ("" for none):
//             with all three notes the arg line does not fit a phone's five rows
//   ids       (section) { <arg>: "<id>" } in place of "arg-<name>" (job.3: max_num_clusters ->
//             "max-clusters"); each "(Required)" mark has the id "req-<name>"
//   title, titlePhone, tag   (section) the title bar's words and its tag
function githubDocs(o) {
  const ref = o.ref || "v1.141.0";
  const view = o.view === "section" ? "section" : "file";
  if (view === "file") {
    const head = (n) => GH.heads.filter((h) => h[0] === n)[0];
    const sec = (n, extra) => Object.assign({ t: head(n)[1], no: n, id: n === 5 ? "doc-title" : "sec:" + head(n)[1].replace(/^#+ /, "") }, extra || {});
    const ln = o.line || "auto_stop_mins", a = GH.args[ln];
    if (!a && D.fail) D.fail("Deck.screens.docs", new Error('line: "' + ln + '" is not one of ' + Object.keys(GH.args).join(", ")));
    const argWide = Object.assign(argRow(ln, a || { t: "" }, false, o), { note: o.lineNote || undefined, phone: false, t: (a && a.short) || (a && a.t) || "" });
    // (Version 7) a phone's own (shorter) dim notes: fileNotePhone, secNotePhone, lineNotePhone ("" for none)
    const pn = (k) => (o[k + "Phone"] != null ? o[k + "Phone"] || undefined : o[k] || undefined);
    const argPhone = Object.assign(argRow(ln, a || { t: "" }, true, o), { note: pn("lineNote"), t: (a && a.short) || (a && a.phone) || "" });
    const rows = [
      { row: "ghref", ref, typed: !!o.picked || undefined, path: ["terraform-provider-databricks"], chip: o.chip ? (typeof o.chip === "string" ? { t: o.chip } : o.chip) : undefined, id: "ref" },
      { row: "ghfile", t: GH.file, note: o.fileNote || undefined, id: "file", sep: true },
      sec(5, { phone: false }),
      sec(13, { phone: false }),
      sec(32, o.secNote ? { gloss: o.secNote } : undefined),
      argWide,
      sec(59, { phone: false }),
      { row: "ghfile", t: "CHANGELOG.md", note: "when each setting arrived", id: "changelog", sep: true, phone: false },
      { row: "say", t: "the Terraform Registry shows this same file as a page", phone: false },
    ];
    // (a phone: the path starts at "…/" when it carries a note, so the row stays one row)
    const phone = rows.filter((r) => r.phone !== false).map((r) => (r.row === "ghref" ? Object.assign({}, r, { path: null }) : r.id === "file" && r.note ? Object.assign({}, r, { t: "…/" + GH.file.split("/").pop(), note: pn("fileNote") }) : r.no === 32 && r.gloss ? Object.assign({}, r, { gloss: pn("secNote") }) : r));
    phone.push(argPhone);
    return done({ zone: null, title: "GitHub · " + GH.repo, titlePhone: "GitHub · terraform-provider-databricks", clock: o.clock || "", lines: rows, phone });
  }
  const names = o.args || ["name", "cluster_size", "max_num_clusters"];
  for (const n of names) if (!GH.args[n] && D.fail) D.fail("Deck.screens.docs", new Error('args: "' + n + '" is not one of ' + Object.keys(GH.args).join(", ")));
  // (Version 7) ids: { max_num_clusters: "max-clusters" } (job.3's move target); a "(Required)"
  // mark has the id "req-<name>" (job.3's ⊕ cells)
  const own = (n) => ((o.ids && o.ids[n]) ? { id: o.ids[n] } : {});
  const mk = (n) => (GH.args[n] && GH.args[n].mark ? { markId: "req-" + n } : {});
  const rows = [];
  names.forEach((n, i) => rows.push(Object.assign(argRow(n, GH.args[n] || { t: "" }, false, o), { sep: i === 0 || undefined }, own(n), mk(n))));
  // (a `more` row is the line's short form, cut with "…": ROUND8-OVERVIEW section 7, job.1 wide)
  for (const m of o.more || []) rows.push(Object.assign(argRow(m.name, GH.args[m.name] || { t: "" }, false, o), { dim: m.dim || undefined, note: m.note || undefined, phone: false, t: (GH.args[m.name] && GH.args[m.name].short) || (GH.args[m.name] || {}).t || "" }));
  // (cluster_size on a phone: its mark and "…", one row: ROUND8-OVERVIEW job.1 row 3)
  const phone = names.map((n) => Object.assign(argRow(n, GH.args[n] || { t: "" }, true, o), n === "cluster_size" ? { t: "…" } : {}, own(n), mk(n)));
  // (Version 7) title: job.3's "GitHub · warehouses' page · settings"; tag: the deck's chip "the
  // version your runs use" in the title bar (default: the tag's name)
  return done({ zone: null, title: o.title || "GitHub · sql_endpoint.md · Argument reference", titlePhone: o.titlePhone || o.title || "GitHub · sql_endpoint.md", tag: o.tag || ref, clock: o.clock || "", lines: rows, phone });
}

// Deck.screens.docs(o)
//   site     "github": the provider's own repository at a tag (above). Otherwise: the
//            Databricks provider's page on the Registry, as follows. (Version 8: the azurerm page
//            is gone, D34: no Azure resource is in the story)
//   view     "section" (default): a section of the page open, its arguments (docs.2)
//            "find": the way to the page: the Filter box, the list, the page's title and its
//            ON THIS PAGE headings, the version (docs.1)
//   filter   the words in the Filter box ("sql_endpoint" in "find"); typed: blue
//   typing   0..1: how much of the filter is typed yet (its room is kept)
//   glosses  false: no deck glosses beside headings (wide, "find")
//   Ids the pointer can travel to: "filter", "nav-resource", "doc-title", "sec:<heading>", "arg-<name>", "version"
SC.docs = function (o) {
  o = o || {};
  if (o.site === "github") return githubDocs(o);
  if (o.provider === "azurerm" && D.fail) D.fail("Deck.screens.docs", new Error('provider: "azurerm" is gone in Version 8 (ROUND8.md D34): no Azure resource is shown'));
  const latest = o.latest || "1.145.0", version = o.version || latest, old = version !== latest;
  const view = o.view === "find" ? "find" : "section";
  const open = view === "find" ? null : o.open || "Argument reference";
  const names = o.args || (open === "Attribute reference" ? ["id", "jdbc_url", "state"] : ["name", "cluster_size", "auto_stop_mins"]);
  const args = names.map((n) => Object.assign({ row: "arg", name: n, id: "arg-" + n, hot: o.hot === n ? "amber" : undefined, mistake: o.mistake === n || undefined }, DOC_ARGS[n] || { t: "" }));
  const menu = o.menu ? (o.versions || [latest, "1.144.0", "1.143.0", "1.142.0", "1.141.0"]).map((v) => ({ t: "Version " + v + (v === latest ? " (latest)" : ""), id: "v-" + v, on: v === version })) : null;
  const verWords = "Version " + version + (old ? "" : " (latest)");
  const crumb = { row: "crumb", parts: ["Providers", "databricks", "databricks", "v" + version], version: verWords, menu, _part: "crumb" };
  const tabs = { row: "tabs", tabs: ["Overview", "Documentation"], on: "Documentation", _part: "tabs" };
  // ((review N3) tabs: false leaves the Overview/Documentation row out, for the method's rows' room)
  const rows = o.tabs === false ? [crumb] : [crumb, tabs];
  const filter = o.filter != null ? o.filter : view === "find" ? "sql_endpoint" : "";
  const typedN = o.typing == null ? filter.length : Math.round(filter.length * Math.max(0, Math.min(1, o.typing)));
  const main = {
    name: "databricks_sql_endpoint", kind: "Resource", sections: DOC_SECTIONS, open,
    otp: view === "find", gloss: view === "find" && o.glosses !== false ? DOC_GLOSS : null,
    banner: old ? { t: "Newer Version Available", say: version + " · latest " + latest, link: "Go to latest version" } : null,
  };
  // the left list, as far as the page you are on: the topic, its Resources, the page itself
  const nav = {
    filter, typed: view === "find", typedN,
    items: [
      { t: "Databricks SQL", open: true },
      { t: "Resources", open: true, in: 1 },
      { t: "databricks_sql_endpoint", code: true, on: true, in: 2, id: "nav-resource" },
    ],
  };
  // an older version: the box above the page says so, with the link to the latest
  if (main.banner) rows.push({ row: "say", t: "**" + main.banner.t + "** · " + main.banner.say + " · " + main.banner.link, id: "banner", hot: "plain", _part: "banner" });
  // (Version 8, D48) the deck's own rows above the page: the lookup's plain steps, each lit in turn
  const notes = (o.notes || []).map((nt, i) => ({ row: "say", t: nt.t, id: nt.id || "step-" + i, hot: nt.hot ? "plain" : undefined, wait: nt.wait || undefined, dim: nt.dim || undefined, cls: "sc-step", _part: "note", _phone: nt.phone !== false }));
  notes.forEach((r, i) => (o.notes[i].wide === false ? null : rows.push(r)));
  rows.push({ row: "docs", nav, main, _part: "page" });
  let phone;
  if (view === "find") {
    // a phone: the Filter box, the entry it leaves, the page's title, its headings, the version
    // ((Version 8) o.otp false: no headings row; the deck's step rows first)
    // ((review N3) o.phoneNav false: the step rows and the Filter box only, each its own row)
    phone = notes.filter((n) => n._phone).concat([{ row: "env", name: "Filter", value: filter, typed: filter.slice(0, typedN) || null, id: "filter" }],
      o.phoneNav === false ? [] : [
      { row: "field", label: "Resources", value: "databricks_sql_endpoint", mono: true, id: "nav-resource" },
      { row: "title", t: "`databricks_sql_endpoint` Resource", id: "doc-title" },
    ], o.otp === false ? [] : [{ row: "otp", sections: DOC_SECTIONS, id: "sections" }], o.versionRow === false ? [] : [{ row: "meta", t: verWords, id: "version" }]);
  } else {
    // the open section's rows, the width of the page under it
    args.forEach((a, i) => rows.push(Object.assign({}, a, { sep: i === 0 || undefined, _part: "arg" })));
    if (open === "Argument reference" && !o.args) rows.push({ row: "meta", t: DOC_OTHER.map((n) => "`" + n + "`").join(" · ") + " …", _part: "other" });
    // a phone: the open section's name and its rows (only the row the step is about keeps its sentence)
    phone = notes.filter((n) => n._phone).concat([{ row: "title", t: open, id: "section" }]).concat(
      args.filter((a) => (o.phoneArgs ? o.phoneArgs.indexOf(a.name) >= 0 : true)).map((a) => Object.assign({}, a, { t: a.phone != null ? (a.hot ? a.phone : "") : a.t })),
    );
  }
  // (Version 8) the deck's glosses beside an argument (job.4: "your entry's `size` goes here")
  for (const r of rows.concat(phone)) if (r.row === "arg" && o.gloss && o.gloss[r.name]) r.note = o.gloss[r.name];
  const title = o.title || "Terraform Registry · " + (view === "find" ? "databricks/databricks · Documentation" : "databricks_sql_endpoint Resource");
  // the real page, one tap away (the latest version's; the page has its own version picker)
  const link = "https://registry.terraform.io/providers/databricks/databricks/latest/docs" + (view === "find" ? "" : "/resources/sql_endpoint");
  return done({ zone: null, title, titlePhone: o.titlePhone || (view === "find" ? "Terraform Registry · databricks" : "Registry · sql_endpoint"), tag: o.tag || undefined, link, clock: o.clock || "", lines: rows, phone });
};

// The three places of one warehouse: the deck's own card, not a product's screen (ROUND8-OVERVIEW
// scene.3, path.4; GROUNDED section 8). A plain bone rim, no zone, no product mark, no call-out.
//   { which: "analytics" | "shared", record: "state" | "Terraform's record", n: 0..3 rows shown (their
//     room is kept), agree: true | false, state: "running" | "stopped", typed: false }
//   Rows: [1-2] "the file" · the warehouse's line of warehouses.yml (7 for analytics, 4 for shared; blue
//   only with typed: true), [3] the record (`record`'s word) · its name, [4] "really there" · its
//   name and State, [5] dim: "all three agree" (agree: default true for analytics, false for shared)
SC.places = function (o) {
  o = o || {};
  const which = o.which === "shared" ? "shared" : "analytics";
  // (Version 8, D46) the entry, block style: its name's line, then its two settings under it
  // (the unit's code name stays "analytics"; the warehouse a viewer reads is dev-data-science)
  const name = which === "shared" ? "dev-shared" : "dev-data-science", no = which === "shared" ? 4 : 7;
  const n = o.n == null ? 3 : o.n;
  const record = o.record || "state";
  const fileLine = (lineOf(W.file, no) || "").trim();
  const sub = [no + 1, no + 2].map((k) => (lineOf(W.file, k) || "").trim());
  const keep = (row, i) => (n > i ? row : Object.assign({}, row, { wait: true }));
  const phone = !!(D.world && D.world.narrow);
  const fileRows = phone
    ? [keep({ row: "pl", label: "the file", parts: [{ t: fileLine, mono: true, typed: !!o.typed }], id: "file" }, 0), keep({ row: "pl", label: "", parts: [{ t: sub.join(" · "), mono: true }], id: "file-2" }, 0)]
    : [keep({ row: "pl", label: "the file", parts: [{ t: fileLine, mono: true, typed: !!o.typed }], id: "file" }, 0)].concat(sub.map((t, i) => keep({ row: "pl", label: "", parts: [{ t: "  " + t, mono: true }], id: "file-" + (i + 2) }, 0)));
  const rows = [
    ...fileRows,
    keep({ row: "pl", label: record, parts: [{ t: name, mono: true }], id: "state" }, 1),
    keep({ row: "pl", label: "really there", parts: [{ t: name, mono: true }, { glyph: o.state || "running" }], id: "workspace" }, 2),
  ];
  const agree = o.agree == null ? which === "analytics" : !!o.agree;
  if (agree) rows.push({ row: "say", t: "all three agree", id: "agree", wait: n < 3 || undefined });
  // (review S4) a phone: only the end being reached, and the agree row under it (two rows, the
  // same height all through the step), so the picture above the note keeps its room
  let phoneRows = null;
  if (o.phoneOne) {
    const at = n <= 1 ? Object.assign({}, rows[0], { wait: n < 1 || undefined }) : n === 2 ? rows.find((r) => r.id === "state") : rows.find((r) => r.id === "workspace");
    phoneRows = [Object.assign({}, at, { wait: at.wait && n >= 1 ? undefined : at.wait })].concat(agree ? [rows[rows.length - 1]] : []);
  }
  // the label column as wide as its longest word, so a long one ("Terraform's record") keeps one row
  // (+1.4em: a step's ⊕ stands after the label)
  const lab = Math.max(6.2, Math.max("the file".length, record.length, "really there".length) * 0.5 + 0.6) + 1.4;
  return done({ zone: null, title: o.title || "file, record, warehouse", tag: "sample output", cols: lab.toFixed(1) + "em minmax(0, 1fr)", lines: rows, phone: phoneRows });
};

// The deck's own card (ROUND8-OVERVIEW scene.2, end.0, end.1): a plain bone rim, no zone, no
// product mark, no call-out (give it from(null)). A title and two to five rows of "name · words"
// ((D158) six: job.1's card of a good change's six qualities, one line each on a phone).
//   { title, rows: [{ name, t, wide: ["cell", ...], id, minRows }], n: rows lit (the rest dim, their room
//     kept; default all), hot: i (a quiet band on row i), mark: i (the creature's mark beside row i),
//     say: [{ t, after: i, phone: false }] (the deck's own dim line under row i; wide only unless
//     phone: true), tag, clock }
//   wide     dim cells a wide screen adds under the row's words, joined by " · "
//   minRows  (D131) the row keeps the height of n rows of text (n may be a fraction): a docked
//            card that follows or precedes a run on a phone keeps the run's height, so nothing moves
//   phone    (D180) the rows a phone shows, by index ([2, 3]: path.11's folder and run rows), each whole, with the
//            `say` lines under them that have phone: true; default every row. A phone shows fewer rows, never shorter words
//   Ids the pointer can travel to: "row-0" ... (or the row's own id)
SC.card = function (o) {
  o = o || {};
  const list = o.rows || [];
  if (list.length < 2 || list.length > 6) D.fail && D.fail("Deck.screens.card", new Error("a card has two to six rows, not " + list.length));
  const n = o.n == null ? list.length : o.n;
  const wide = [], phone = [];
  const says = o.say || [];
  const onPhone = (i) => !Array.isArray(o.phone) || o.phone.indexOf(i) >= 0;
  list.forEach((r, i) => {
    const row = { row: "cd", name: r.name, t: r.t, num: Array.isArray(o.numbers) ? o.numbers[i] : o.numbers ? i + 1 : undefined, dimmed: i >= n || undefined, hot: o.hot === i ? "plain" : undefined, mistake: o.mark === i || undefined, minRows: r.minRows || undefined, id: r.id || "row-" + i };
    wide.push(Object.assign({}, row, { wide: r.wide && r.wide.length ? r.wide : undefined }));
    if (onPhone(i)) phone.push(row);
    for (const sy of says.filter((x) => x.after === i)) {
      const sr = { row: "say", t: sy.t, wait: i >= n || undefined };
      wide.push(sr);
      if (sy.phone) phone.push(sr);
    }
  });
  return done({ zone: null, title: o.title || "", tag: o.tag || "", clock: o.clock || "", lines: wide, phone });
};

// every builder's result says which screen it is (for tests and the page: data-screen)
for (const k of ["ticket", "editor", "diff", "pullRequest", "previewPullRequest", "checkOutput", "localCheck", "stack", "run", "container", "versions", "stateFile", "warehouses", "warehouse", "docs", "places", "card"]) {
  const f = SC[k];
  SC[k] = function (o) {
    const r = f(o);
    r.kind = k;
    return r;
  };
}

// ---------------------------------------------------------------------------
// Deck.parts.recap(kit, opts): the recap card of the stop `known` (ROUND8-OVERVIEW section 7).
// A page label of a new kind: three short lines headed Spot, Habit and Do, standing on the
// object where the mistake happened. The audit counts it as ONE label (GROUNDED 2.6).
//   opts   parent   the object it stands on (your group, or the unit's group)
//          at       [x, y, z] in the parent's space: the top of that object
//          lines    { spot, habit, do } (backticks make `code`); also settable later
//          priority (default 8): it is the step's subject, so it keeps its place
//   card.set(a)          every frame, 0..1 (it starts hidden)
//   card.lines({ spot, habit, do })   safe every frame
//   card.mark(a)         0..1: the creature's small mark beside the first line (flashed once)
//   card.at(x, y, z)     move its point;  card.label: the kit.label2d underneath
// ---------------------------------------------------------------------------
D.parts.recap = function (kit, opts) {
  opts = opts || {};
  const L = kit.label2d("", { parent: opts.parent, at: opts.at || [0, 0, 0], size: 15, font: "body", color: "fg", bg: "plate", valign: "bottom", offset: [0, -10], priority: opts.priority == null ? 8 : opts.priority, maxMove: 150 });
  L.el.classList.add("recap");
  let key = "", markA = -1, markEl = null;
  const api = {
    label: L,
    set(a) {
      L.set(a);
      return api;
    },
    lines(o) {
      o = o || {};
      const k = [o.spot, o.habit, o.do].join("\u0001");
      if (k === key) return api;
      key = k;
      // the creature's mark sits in the heading's own room, after "Spot": the line's words never move
      const row = (h, t, mark) => '<span class="rc-row"><span class="rc-h">' + h + (mark ? '<span class="rc-m">' + D.parts.creatureMark(16) + "</span>" : "") + '</span><span class="rc-t">' + rich(t || "") + "</span></span>";
      L.el.innerHTML = row("Spot", o.spot, true) + row("Habit", o.habit) + row("Do", o.do);
      markEl = L.el.querySelector(".rc-m");
      markA = -1;
      api.mark(0);
      L._text = k;
      L._dirty = true;
      return api;
    },
    mark(a) {
      a = a < 0 ? 0 : a > 1 ? 1 : a || 0;
      if (markEl && Math.abs(a - markA) > 0.01) {
        markA = a;
        markEl.style.opacity = a.toFixed(2);
      }
      return api;
    },
    at(x, y, z) {
      L.at(x, y, z);
      return api;
    },
  };
  if (opts.lines) api.lines(opts.lines);
  return api;
};

// ---------------------------------------------------------------------------
// Deck.parts.screen(kit, opts): the one screen of a scene. It wraps one kit.panel on the stage.
//   opts   parent  (needed) the scene's group
//          of      the thing it is about (a monitor, a unit): labels keep off it
//          shift   false: leave the camera's subject where the scene put it
// ---------------------------------------------------------------------------
// (Version 7) this file's own row looks (never in style.css): the ghost row, a link, the version
// chip, dev's line on a run, a cell a step names
const SCREEN_CSS =
  ".pp-ln.sc-ghostrow{outline:1.5px dashed var(--accent);outline-offset:-3px;border-radius:4px;background:rgba(91,140,255,.07)}" +
  ".pp-ln.sc-ghostrow .mk{color:var(--accent)}" +
  // (wide: the editor's row holds the file list too; only the code's half is the ghost)
  ".pp-ln.pp-ed.sc-ghostrow{outline:none;background:none}" +
  ".pp-ln.pp-ed.sc-ghostrow .sc-code{outline:1.5px dashed var(--accent);outline-offset:-2px;border-radius:4px;background:rgba(91,140,255,.07)}" +
  ".sc-link{color:var(--accent);text-decoration:underline;text-underline-offset:3px;font-weight:600;white-space:nowrap}" +
  ".sc-link.pressed{opacity:.7}" +
  ".sc-linkwrap{display:block;text-align:right;margin-top:4px}" +
  ".sc-linkwrap .sc-link{display:inline-block;padding:0 4px}" +
  ".sc-vchip{display:inline-block;margin-left:6px;padding:0 6px;border-radius:10px;font:500 1em/1.45 var(--body);color:var(--accent);box-shadow:0 0 0 1px rgba(91,140,255,.5);white-space:nowrap;vertical-align:middle}" +
  ".pp-ln.pp-devline{font-family:var(--mono)}" +
  ".sc-cell{border-radius:3px}" +
  // a title row that holds a button in one state and a pill or words in the next keeps the
  // button's height in both, so a docked screen does not move at the tap (path.4, path.6, merge.1)
  ".pp-ln.sc-btnroom{min-height:1.93em}" +
  // (deck 7) a setting switched off reads as off, in the look-again colour (manual.0's Auto Stop)
  ".sc-ftx.warn{color:var(--hint);font-weight:600}";
function screenCss() {
  if (typeof document === "undefined" || document.getElementById("screens-v7-css")) return;
  const st = document.createElement("style");
  st.id = "screens-v7-css";
  st.textContent = SCREEN_CSS;
  (document.head || document.body).appendChild(st);
}
// (Version 7) wrap the first run of text t inside el in a span with that id (a cell a step names);
// the text may run over several text nodes (a <wbr> splits a long name)
function wrapText(el, t, id) {
  const root = el.querySelector(".pp-tx") || el;
  const nodes = [];
  const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = tw.nextNode(); n; n = tw.nextNode()) nodes.push(n);
  let all = "";
  const starts = nodes.map((n) => {
    const at = all.length;
    all += n.nodeValue;
    return at;
  });
  const i = all.indexOf(t);
  if (i < 0) return false;
  const j = i + t.length;
  const find = (pos, end) => {
    for (let k = 0; k < nodes.length; k++) {
      const a = starts[k], b = a + nodes[k].nodeValue.length;
      if (end ? pos > a && pos <= b : pos >= a && pos < b) return [nodes[k], pos - a];
    }
    return null;
  };
  const A = find(i, false), B = find(j, true);
  if (!A || !B) return false;
  const r = document.createRange();
  r.setStart(A[0], A[1]);
  r.setEnd(B[0], B[1]);
  const span = document.createElement("span");
  span.className = "sc-cell";
  span.dataset.id = id;
  span.appendChild(r.extractContents());
  r.insertNode(span);
  return true;
}
D.parts.screen = function (kit, opts) {
  opts = opts || {};
  register(kit);
  screenCss();
  const panel = kit.panel([], { parent: opts.parent, stage: true, shift: opts.shift, of: opts.of });
  const st = { key: "", spec: null, strip: false, cols: null };
  function apply() {
    const sp = st.spec;
    if (!sp) return;
    const useStrip = st.strip && sp.strip;
    panel.zone(sp.zone || null);
    // a phone's own title, when the builder gave one (at most 44 characters: one row)
    const narrow = !!(D.world && D.world.narrow);
    panel.title((narrow && sp.titlePhone) || sp.title || "");
    panel.tag(sp.tag || "");
    panel.link(sp.link || "");
    panel.clock(sp.clock || "");
    const cols = sp.cols || null;
    if (cols !== st.cols) {
      st.cols = cols;
      if (cols) panel.el.style.setProperty("--pp-cols", cols);
      else panel.el.style.removeProperty("--pp-cols");
    }
    panel.el.dataset.screen = sp.kind || "";
    if (useStrip) panel.lines(sp.strip, sp.stripPhone || sp.strip);
    else panel.lines(sp.lines || [], sp.phone || null);
  }
  // (Version 7) a row's own look (cls) and its named cells (cells: [{ id, t }]): applied to the
  // rows on show, every frame (a row the panel redraws comes back plain; this puts them back)
  function dress() {
    const sp = st.spec;
    if (!sp || typeof document === "undefined") return;
    const rows = [].concat(sp.lines || [], sp.phone || []);
    for (const r of rows) {
      if (r.id == null || (!r.cells && !r.cls)) continue;
      const els = panel.el.querySelectorAll('[data-id="' + String(r.id).replace(/["\\]/g, "\\$&") + '"]');
      for (const el of els) {
        if (!el.classList.contains("pp-ln")) continue;
        if (r.cls && !el.classList.contains(r.cls)) el.classList.add(r.cls);
        for (const c of r.cells || []) if (c && c.id && !el.querySelector('[data-id="' + c.id + '"]')) wrapText(el, c.t, c.id);
      }
    }
  }
  const api = {
    panel,
    get el() {
      return panel.el;
    },
    // what is on it: a builder's result. Safe every frame: the page is touched only when it changed
    show(spec) {
      let key;
      try {
        key = JSON.stringify(spec) + (D.world && D.world.narrow ? "|n" : "");
      } catch (e) {
        key = "\u0002" + ++showN;  // not JSON-able: a fresh key, so the screen is drawn again
      }
      if (key !== st.key) {
        st.key = key;
        st.spec = spec || null;
        apply();
      }
      dress();
      return api;
    },
    set(a) {
      panel.set(a);
      return api;
    },
    // 0: the full screen; 1: the strip (the title bar and the builder's two strip rows)
    strip(k) {
      const on = (k || 0) >= 0.5;
      if (on !== st.strip) {
        st.strip = on;
        apply();
      }
      return api;
    },
    // the call-out: from(object, [[x, y, z], [x, y, z]]) or from([[...], [...]], object); null: none
    from(a, b) {
      if (a == null) panel.from(null);
      else if (Array.isArray(a)) panel.from(a, b);
      else panel.from(b, a);
      return api;
    },
    pointer(id, k, press, fromId) {
      panel.pointer(id, k, press, fromId);
      return api;
    },
    find: (id) => panel.find(id),
    band: () => panel.band(),
    // [x, y] for Deck.world.setShift: the camera's look point in the middle of the room left
    shift() {
      const b = panel.band();
      if (!b || typeof window === "undefined") return null;
      return [b.cx / window.innerWidth - 0.5, b.cy / window.innerHeight - 0.5];
    },
  };
  return api;
};
