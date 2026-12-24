// The story's data that the page and the build both read. Data only: no THREE, no page.
// build.mjs runs this file (after 00-core.js) before it runs the scene files, so a scene file
// may call Deck.platform.define(...) at its top level; the page's strip (32-strip.js) and its
// Terms list (30-ui.js) read the same data.
//
// 1. The platform model: what "the platform so far" is made of.
//
//   Deck.platform.define({ parts, ticks, notes })      once, at the top of the FIRST scene file
//     parts   the parts of the platform, in the order their dots stand, zone by zone. Either a
//             list by zone:   { github: ["config", "pr"], spacelift: ["admin", "stacks", "confirm"],
//                               azure: ["state"], databricks: ["workspace", { id: "warehouse", blue: true }] }
//             or a flat list: [{ id: "config", zone: "github" }, ..., { id: "warehouse", zone: "databricks", blue: true }]
//             `blue: true` marks the one part your line added (its dot fills blue)
//     ticks   how many mistakes are caught on the way (one tick each). Left out: the highest
//             `lamp` any scene's model declares
//     notes   how many lines the "Before Confirm" checklist gains. Left out: the highest `note`
//             any scene's model declares
//   A deck that never calls it keeps the default parts below.
//
//   Deck.platformModel   what the strip and the build read:
//     zones       the four marks, in their fixed order (ids of Deck.zones)
//     parts       [{ id, zone, blue }]
//     lamps       the number of ticks (the name the build knows it by); `ticks` is the same number
//     notes       the number of checklist lines
//     you         the id of the last mark, filled when a scene's model entry says `you: true`
//     labelKinds  what a model entry's label must start with
//
// 2. Terms: every term the deck teaches, in the order taught.
//
//   a step declares   term: { word: "plan", means: "Terraform's preview of what it would change" }
//   or a list         term: [{ word, means }, { word, means }]
//   Deck.termList(scenes) -> { list: [{ word, means, scene, step, n, see }], problems: [string] }
//     see (D160): the row id of the codex's "How Spacelift runs your change" the word links to, or ""
//     scenes: story scenes in deck order (detail scenes are skipped). n is the term's place in
//     the list, from 1. problems: a term with no word or no meaning, a meaning over 120
//     characters, the same word taught twice.
//
// 2b. (D152) Taught before used: a codex word a learner reads on a step is taught at that step or before.
//
//   Deck.codexFinder(scenes) -> { words: [{ word, at, index }], find(text) }
//     at: "scene.step" where the word is taught; index: that step's place in Deck.stepList(scenes)
//     find(text) -> [{ word, at, index, found, from, to }]: every codex word in the text, matched
//     whole, never inside a name (`stack-types`, `max_clusters`, `dev-shared`), with its plural and
//     verb forms (stacks, runs, ran, planned, applies), the longest first and never two over the
//     same letters: "proposed run" is one word, and "module repo" is not "module"
//   Deck.taughtLater(o) -> [{ says, why }]: a step's (or a term's) words that may stand before their
//     codex word is taught, lower-cased:  taughtLater: { "<the words as written>": "<why they can stand>" }
//   Deck.allowedBy(hit, text, allows) -> the allowance whose words, in the text, hold the hit, or null
//   The build reads a step's data, its update()'s words and the codex's meanings with these; the
//   layout audit (tools/audit.mjs, rule "taught") reads what the page draws.

const ZONES = ["github", "spacelift", "azure", "databricks"];
const DEFAULT_PARTS = [
  { id: "config", zone: "github" },
  { id: "pr", zone: "github" },
  { id: "runbook", zone: "github" },
  { id: "module", zone: "github" },
  { id: "wrapper", zone: "github" },
  { id: "stacks", zone: "spacelift" },
  { id: "confirm", zone: "spacelift" },
  { id: "admin", zone: "spacelift" },
  { id: "policies", zone: "spacelift" },
  { id: "machine", zone: "spacelift" },
  { id: "state", zone: "azure" },
  { id: "azure-side", zone: "azure" },
  { id: "service", zone: "databricks" },
  { id: "warehouse", zone: "databricks", blue: true },
];
const given = { ticks: null, notes: null, defined: false };
// the highest number any scene's model gives one of these keys
const highest = (keys) => {
  let n = 0;
  for (const sc of Deck.scenes || []) for (const e of Array.isArray(sc.model) ? sc.model : []) for (const k of keys) if (e && Number.isInteger(e[k]) && e[k] > n) n = e[k];
  return n;
};

Deck.platformModel = {
  zones: ZONES,
  parts: DEFAULT_PARTS,
  // the ticks: an explicit number (Deck.platform.define({ ticks })), else the highest the story lights
  get lamps() {
    return given.ticks != null ? given.ticks : highest(["lamp"]);
  },
  get ticks() {
    return this.lamps;
  },
  get notes() {
    return given.notes != null ? given.notes : highest(["note"]);
  },
  you: "you",
  labelKinds: ["added:", "part:", "safeguard:", "noted:"],
};

Deck.platform = {
  define(o) {
    o = o || {};
    if (given.defined) throw new Error("Deck.platform.define: the platform is already defined. Call it once, at the top of the first scene file");
    const count = (name, v) => {
      if (v == null) return null;
      if (!Number.isInteger(v) || v < 0 || v > 12) throw new Error("Deck.platform.define: " + name + " must be a whole number from 0 to 12, not " + JSON.stringify(v));
      return v;
    };
    const ticks = count("ticks", o.ticks), notes = count("notes", o.notes);
    let parts = null;
    if (o.parts != null) {
      const flat = [];
      if (Array.isArray(o.parts)) for (const p of o.parts) flat.push(typeof p === "string" ? { id: p } : p);
      else if (typeof o.parts === "object") {
        for (const z of Object.keys(o.parts)) {
          if (!ZONES.includes(z)) throw new Error('Deck.platform.define: parts names "' + z + '", which is not a zone (' + ZONES.join(", ") + ")");
          if (!Array.isArray(o.parts[z])) throw new Error("Deck.platform.define: parts." + z + ' must be a list of part ids, for example ["config", "pr"]');
          for (const p of o.parts[z]) flat.push(typeof p === "string" ? { id: p, zone: z } : Object.assign({}, p, { zone: z }));
        }
      } else throw new Error("Deck.platform.define: parts must be a list, or a list for each zone");
      const seen = new Set();
      parts = [];
      for (const p of flat) {
        if (!p || typeof p.id !== "string" || !/^[a-z][a-z0-9-]*$/.test(p.id)) throw new Error("Deck.platform.define: a part needs an id in kebab-case, not " + JSON.stringify(p && p.id));
        if (!ZONES.includes(p.zone)) throw new Error('Deck.platform.define: part "' + p.id + '" needs a zone (' + ZONES.join(", ") + "), not " + JSON.stringify(p.zone));
        if (seen.has(p.id)) throw new Error('Deck.platform.define: two parts share the id "' + p.id + '"');
        seen.add(p.id);
        parts.push({ id: p.id, zone: p.zone, blue: !!p.blue });
      }
      if (!parts.length) throw new Error("Deck.platform.define: parts is empty");
      if (parts.length > 16) throw new Error("Deck.platform.define: " + parts.length + " parts; the strip has room for 16");
      if (parts.filter((p) => p.blue).length > 1) throw new Error("Deck.platform.define: only one part may be blue (the part your line added)");
      // the dots stand zone by zone, in the zones' fixed order
      parts.sort((a, b) => ZONES.indexOf(a.zone) - ZONES.indexOf(b.zone));
    }
    given.defined = true;
    given.ticks = ticks;
    given.notes = notes;
    if (parts) Deck.platformModel.parts = parts;
    return Deck.platformModel;
  },
};

// ---- terms ----
Deck.termList = function (scenes) {
  const list = [], problems = [], first = Object.create(null);
  for (const sc of scenes || []) {
    if (!sc || sc.act === "detail") continue;
    (sc.beats || []).forEach((b, i) => {
      if (!b || b.term == null) return;
      const where = sc.id + " step " + i;
      for (const t of Array.isArray(b.term) ? b.term : [b.term]) {
        if (!t || typeof t.word !== "string" || !t.word.trim() || typeof t.means !== "string" || !t.means.trim()) {
          problems.push(where + ': a term needs a word and what it means: term: { word: "plan", means: "Terraform\'s preview of what it would change" }');
          continue;
        }
        const key = t.word.trim().toLowerCase();
        if (first[key]) {
          problems.push(where + ': the term "' + t.word + '" is already taught at ' + first[key] + "; a term is defined once");
          continue;
        }
        first[key] = where;
        if (t.means.length > 150) problems.push(where + ': the meaning of "' + t.word + '" is ' + t.means.length + " characters; at most 150 (the story's longest, term 13, is 142)");
        // (D160) see: a row of the codex's "How Spacelift runs your change" (Deck.spaceliftRun) the word links to
        // (D169) code: a few lines that show the word as it is written in code (the moved block's four); codeSrc: whose
        const code = Array.isArray(t.code) && t.code.length && t.code.every((l) => typeof l === "string") ? t.code.slice() : null;
        list.push({ word: t.word.trim(), means: t.means.trim(), scene: sc.id, step: i, n: list.length + 1, see: typeof t.see === "string" ? t.see : "", code, codeSrc: code && typeof t.codeSrc === "string" ? t.codeSrc : "" });
      }
    });
  }
  return { list, problems };
};

// ---- 2b. (D152) taught before used ----
const IRREGULAR = { run: ["ran"] };
// a codex word's forms: its last word as a plural or a verb; "Confirm and Discard" is each of the two
// too, and "your branch's plan" is "branch's plan" too
const formsOf = (word) => {
  const out = new Set();
  const whole = word.toLowerCase().replace(/`/g, "").replace(/\s+/g, " ").trim();
  const cores = [whole, whole.replace(/^(?:a|an|the|your) /, "")].concat(whole.indexOf(" and ") > 0 ? whole.split(" and ") : []);
  for (const core of cores) {
    out.add(core);
    const m = /^(.*?)([a-z]+)$/.exec(core);
    if (!m) continue;
    const head = m[1], l = m[2];
    const add = (t) => out.add(head + t);
    if (/[^aeiou]y$/.test(l)) {
      add(l.slice(0, -1) + "ies");
      add(l.slice(0, -1) + "ied");
      add(l + "ing");
    } else if (/(?:s|x|z|ch|sh)$/.test(l)) {
      add(l + "es");
      add(l + "ed");
      add(l + "ing");
      if (/[^s]s$/.test(l)) add(l.slice(0, -1)); // "unexpected lines": one line too
    } else {
      // run -> running, plan -> planned, tag -> tagged: one vowel, then one last consonant
      const stem = /e$/.test(l) ? l.slice(0, -1) : /^[^aeiou]*[aeiou][^aeiouwxy]$/.test(l) ? l + l.slice(-1) : l;
      add(l + "s");
      add(stem + "ed");
      add(stem + "ing");
    }
    for (const t of IRREGULAR[l] || []) add(t);
  }
  return Array.from(out);
};
const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "[\\s\\u00a0]+");
Deck.codexFinder = function (scenes) {
  const steps = Deck.stepList(scenes);
  const words = Deck.termList(scenes).list.map((t) => {
    const at = t.scene + "." + t.step;
    const forms = formsOf(t.word).sort((a, b) => b.length - a.length);
    // never inside a name: no letter, digit, _, - or / on either side (a "." only after it: the end of a sentence)
    const re = new RegExp("(?<![\\p{L}\\p{N}_/.-])(?:" + forms.map(escRe).join("|") + ")(?![\\p{L}\\p{N}_/-])", "giu");
    return { word: t.word, at, index: steps.findIndex((s) => s.scene + "." + s.beat === at), re };
  });
  const find = (text) => {
    const all = [];
    for (const w of words) {
      w.re.lastIndex = 0;
      for (let m = w.re.exec(text); m; m = w.re.exec(text)) all.push({ word: w.word, at: w.at, index: w.index, found: m[0], from: m.index, to: m.index + m[0].length });
    }
    all.sort((a, b) => b.to - b.from - (a.to - a.from) || a.from - b.from);
    const kept = [];
    for (const h of all) if (!kept.some((k) => h.from < k.to && k.from < h.to)) kept.push(h);
    return kept.sort((a, b) => a.from - b.from);
  };
  return { words: words.map((w) => ({ word: w.word, at: w.at, index: w.index })), find };
};
Deck.taughtLater = (o) => (o && o.taughtLater && typeof o.taughtLater === "object" ? Object.keys(o.taughtLater).map((k) => ({ says: k.toLowerCase().replace(/\s+/g, " ").trim(), why: o.taughtLater[k] })) : []);
Deck.allowedBy = function (hit, text, allows) {
  const low = text.toLowerCase();
  for (const a of allows || [])
    for (let k = low.indexOf(a.says); k >= 0; k = low.indexOf(a.says, k + 1)) if (k <= hit.from && hit.to <= k + a.says.length) return a;
  return null;
};

// ---- 3. Goals, cards and minutes (Version 7: design/ROUND8-V7-PLAN.md 2.1 to 2.4, 3.1) ----------
//
//   Deck.goals.define({ goals: [{ short, long, learned }, ...] })   once, beside Deck.platform.define
//     short    the ring's name and the final card's row ("file to Databricks")
//     long     the mission card's line and the drawer's sentence ("how a change gets from a file to Databricks")
//     learned  the lesson: the next chapter card's "Done ✓" row, the final card's row, the drawer
//   One to three goals (the page draws three rings). The build reads it too.
//
//   A step opens a goal's chapter with  card: { kind: "chapter", goal: n, title, quest, youll }  and a
//   model entry  { at, goal: n }  says which step reaches it. Ring 3's segments are the `lamp`
//   entries (the old ticks).
//
//   Deck.goalList(story) -> { goals, mission, final, chapters, problems }
//     goals     [{ n, short, long, learned, card, reached, segments, steps }]: card and reached are
//               { scene, beat, index } (index: the step's place in the whole story, from 0) or null;
//               segments: the lamp entries in deck order; steps: the steps after the card up to and
//               including the one that reaches it (the card's "7 steps")
//     mission   { scene, beat, index } of the mission card, or null; final: the final card's
//     chapters  [{ n, from, to, title }]: what "Review a chapter" groups by. n 0 is what comes before the
//               first chapter card (the mission), n = goals.length + 1 what comes after the last
//               goal is reached (the ending); from and to are step indexes
//     problems  [string]: what the build reports (a goal with no card or no step that reaches it,
//               a goal reached before its card, two cards for one goal ...)
//   Deck.stepList(story) -> [{ scene, beat, index, def, optional }] every story step in order (an
//               optional stop's last: see below)
//   Deck.minutes(story, from, to) -> minutes (a number, not rounded) the steps from..to take, each:
//     the longer of its dur (default 1.8 s) and its words at 3.3 words a second (headline,
//     caption, note, card words; R11), + 12 s a question + 6 s a move + 8 s a card (ROUND8-INTERACTION 6.3)

const GOALS = { list: [], defined: false };
Deck.goals = {
  get list() {
    return GOALS.list;
  },
  get defined() {
    return GOALS.defined;
  },
  define(o) {
    if (GOALS.defined) throw new Error("Deck.goals.define: the goals are already defined. Call it once, beside Deck.platform.define");
    const list = o && o.goals;
    if (!Array.isArray(list) || list.length < 1 || list.length > 3) throw new Error("Deck.goals.define: goals must be a list of one to three goals, each { short, long, learned }");
    const out = [];
    list.forEach((g, i) => {
      for (const k of ["short", "long", "learned"])
        if (!g || typeof g[k] !== "string" || !g[k].trim()) throw new Error("Deck.goals.define: goal " + (i + 1) + " needs " + k + " (a string)");
      out.push({ n: i + 1, short: g.short.trim(), long: g.long.trim(), learned: g.learned.trim() });
    });
    GOALS.list = out;
    GOALS.defined = true;
    return out;
  },
};

// (Version 12, ROUND8.md D51 point 3) a stop marked optional: true (Go deeper) comes after the
// story's last step and is no part of the story: its steps are listed last, each with optional:
// true; the goals, the chapters' lengths and the deck's minutes never count them
//   Deck.stepList(story) -> [{ scene, beat, index, def, optional }]
//   Deck.mainSteps(story) -> the same, the story's own steps only (optional stops left out)
Deck.stepList = function (story) {
  const out = [];
  for (const sc of story || []) {
    if (!sc || sc.act === "detail") continue;
    (sc.beats || []).forEach((b, i) => out.push({ scene: sc.id, beat: i, index: out.length, def: b || {}, optional: !!sc.optional, level: sc.level }));
  }
  return out;
};
Deck.mainSteps = (story) => Deck.stepList(story).filter((s) => !s.optional);
// the optional stops' steps, as { scene, title, from, to } per stop (indexes in Deck.stepList)
Deck.optionalStops = function (story) {
  const out = [], steps = Deck.stepList(story);
  for (const sc of story || []) {
    if (!sc || sc.act === "detail" || !sc.optional) continue;
    const mine = steps.filter((s) => s.scene === sc.id);
    if (mine.length) out.push({ scene: sc.id, name: sc.stationName || sc.title || sc.id, from: mine[0].index, to: mine[mine.length - 1].index, steps: mine.length });
  }
  return out;
};

Deck.goalList = function (story) {
  const steps = Deck.mainSteps(story);
  const at = (sc, b) => steps.find((s) => s.scene === sc && s.beat === b) || null;
  const pos = (s) => (s ? { scene: s.scene, beat: s.beat, index: s.index } : null);
  const problems = [];
  const goals = GOALS.list.map((g) => ({ n: g.n, short: g.short, long: g.long, learned: g.learned, card: null, reached: null, segments: [], steps: 0 }));
  let mission = null, final = null;
  for (const s of steps) {
    const c = s.def.card;
    if (!c || typeof c !== "object") continue;
    const where = s.scene + "." + s.beat;
    if (c.kind === "mission") {
      if (mission) problems.push(where + ": a second mission card (the first is " + mission.scene + "." + mission.beat + ")");
      else mission = pos(s);
    } else if (c.kind === "final") {
      if (final) problems.push(where + ": a second final card (the first is " + final.scene + "." + final.beat + ")");
      else final = pos(s);
    } else if (c.kind === "chapter") {
      const g = goals[c.goal - 1];
      if (!g) problems.push(where + ": card.goal " + JSON.stringify(c.goal) + " is not a goal (1 to " + goals.length + ")");
      else if (g.card) problems.push(where + ": goal " + g.n + " has a second chapter card (the first is " + g.card.scene + "." + g.card.beat + ")");
      else g.card = pos(s);
    }
  }
  for (const sc of story || []) {
    if (!sc || sc.act === "detail" || sc.optional || !Array.isArray(sc.model)) continue;
    for (const e of sc.model) {
      if (!e || !Number.isInteger(e.at)) continue;
      const s = at(sc.id, e.at);
      if (!s) continue;
      const where = sc.id + "." + e.at;
      if (e.goal !== undefined) {
        const g = goals[e.goal - 1];
        if (!g) problems.push(where + ": goal " + JSON.stringify(e.goal) + " is not a goal (1 to " + goals.length + ")");
        else if (g.reached) problems.push(where + ": goal " + g.n + " is reached twice (first at " + g.reached.scene + "." + g.reached.beat + ")");
        else g.reached = pos(s);
      }
      if (Number.isInteger(e.lamp) && goals.length) goals[goals.length - 1].segments.push({ lamp: e.lamp, scene: s.scene, beat: s.beat, index: s.index });
    }
  }
  for (const g of goals) {
    g.segments.sort((a, b) => a.index - b.index);
    if (g.card && g.reached) {
      if (g.reached.index <= g.card.index) problems.push("goal " + g.n + " is reached at " + g.reached.scene + "." + g.reached.beat + ", before its chapter card (" + g.card.scene + "." + g.card.beat + ")");
      g.steps = Math.max(0, g.reached.index - g.card.index);
    }
  }
  // the chapters, for "Review a chapter": the mission, each goal's chapter, the ending
  const chapters = [];
  const firstCard = goals.map((g) => g.card).filter(Boolean).sort((a, b) => a.index - b.index);
  if (steps.length && goals.length && firstCard.length) {
    if (firstCard[0].index > 0) chapters.push({ n: 0, from: 0, to: firstCard[0].index - 1, title: "" });
    const cards = goals.filter((g) => g.card).sort((a, b) => a.card.index - b.card.index);
    cards.forEach((g, i) => {
      const next = cards[i + 1] ? cards[i + 1].card.index - 1 : g.reached && g.reached.index >= g.card.index ? g.reached.index : steps.length - 1;
      chapters.push({ n: g.n, from: g.card.index, to: next, title: (steps[g.card.index].def.card || {}).title || "" });
    });
    const last = chapters[chapters.length - 1];
    if (last.to < steps.length - 1) chapters.push({ n: goals.length + 1, from: last.to + 1, to: steps.length - 1, title: "" });
  }
  // (Version 12) the optional stops after the story (Go deeper): their own group, n "optional"
  const optional = Deck.optionalStops(story);
  for (const op of optional) chapters.push({ n: "optional", from: op.from, to: op.to, title: op.name, scene: op.scene });
  return { goals, mission, final, chapters, problems, steps: steps.length, optional };
};

// (D132) a chapter card's quest label, drawn by the page in front of its "You'll" line, as it draws the
// header: `quest: true` is the main quest's ticket, numbered by the card's goal ("Main quest, ticket 2.");
// a string is another label (chapter 3's "Next: your week on call."); none, no label
Deck.questLabel = (c) => (!c || c.kind !== "chapter" ? "" : c.quest === true ? "Main quest, ticket " + c.goal + "." : typeof c.quest === "string" ? c.quest : "");
// the words a step says, for the minutes (a card's words are the card's)
const WORDS_RE = /[\p{L}\p{N}]/u;
const wordsIn = (s) => (typeof s === "string" ? s.replace(/[`*]/g, "").split(/\s+/).filter((w) => WORDS_RE.test(w)).length : 0);
Deck.stepWords = function (b) {
  if (!b) return 0;
  const c = b.card;
  if (c && typeof c === "object") {
    let n = wordsIn(c.header) + wordsIn(c.title) + wordsIn(c.lead) + wordsIn(c.after) + wordsIn(c.how) + wordsIn(Deck.questLabel(c)) + wordsIn(c.youll) + wordsIn(c.last);
    for (const r of Array.isArray(c.rows) ? c.rows : []) n += wordsIn(r);
    const goals = GOALS.list;
    // (D179) the mission card names each chapter by its title now; its long line stands in for it here (a title's
    // words are a chapter card's, which this step does not see)
    if (c.kind === "mission") for (const g of goals) n += wordsIn(g.long);
    if (c.kind === "chapter" && !c.optional && goals[c.goal - 2]) n += wordsIn(goals[c.goal - 2].learned);
    if (c.kind === "final") for (const g of goals) n += wordsIn(g.short) + wordsIn(g.learned);
    return n;
  }
  let n = wordsIn(b.words) + wordsIn(b.caption) + wordsIn(b.note);
  // (D111) a step's own question is read whole: its situation and its ask too
  if (b.predict) n += wordsIn(b.predict.lead) + wordsIn(b.predict.q) + wordsIn(b.predict.why) + (Array.isArray(b.predict.options) ? b.predict.options.reduce((a, o) => a + wordsIn(o), 0) : 0);
  if (b.doit) n += wordsIn(b.doit.say) + wordsIn(b.doit.done);
  return n;
};
Deck.minutes = function (story, from, to) {
  const steps = Deck.stepList(story);
  if (from == null) from = 0;
  // (Version 12) left out, `to` is the story's last step: an optional stop is not in the deck's minutes
  if (to == null) to = steps.filter((x) => !x.optional).length - 1;
  let sec = 0;
  for (let i = Math.max(0, from); i <= Math.min(steps.length - 1, to); i++) {
    const b = steps[i].def;
    // R11 (ROUND8-V7-PLAN 8): the viewer reads while the picture plays, so a step takes the longer
    // of its picture (dur) and its reading time, plus the fixed costs below
    sec += Math.max(typeof b.dur === "number" && b.dur > 0 ? b.dur : 1.8, Deck.stepWords(b) / 3.3);
    if (b.predict) sec += 12;
    if (b.doit) sec += 6;
    if (b.card) sec += 8;
    // (Version 8, D47) a Check yourself: about 10 s a question for a viewer who takes it
    // (D111) and the time to read its situation first (its lead; a moment more where it shows lines)
    if (Array.isArray(b.check)) for (const id of b.check) {
      const c = CHECKS.byId[id];
      sec += 10 + (c ? wordsIn(c.lead) / 3.3 + (c.ctx ? 3 : 0) : 0);
    }
  }
  return sec / 60;
};

// 5. (Version 8, ROUND8.md D47) Check yourself and the final check: data only, beside Deck.goals.
//
//   Deck.checks.define([{ id, q, options, answer, why, replay: ["path.2", ...], final }])   once
//     id       "C1.1" ... (a chapter's) or "F1" ... (the final check's: final: true)
//     q        the question (70 characters or fewer); options: three short, parallel answers (28 or
//              fewer); answer: the index of the right one; why: one or two sentences shown after
//              the pick; replay: the steps that taught it ("<stop>.<step>"), each before the check
//     (D93, D107) cat: its kind, one of the build's seven; clue: shown after a first miss, never
//              the why's own words; term: a codex word taught before it, or "the safety net"
//     (D108) show: the order the options stand in on the page, as a list of their indexes
//              ([2, 0, 1]: the third first). For a question that has shipped: its options keep their
//              indexes (a stored pick is an index), and only where they stand changes. Left out: as written
//     (D111) every question stands on its own. Its card shows, in this order: lead, the situation
//              in one or two plain sentences that name things by their real names (170 characters or
//              fewer; every question has one); ctx, one to five lines the learner would be looking
//              at (an entry, a plan, a test run; 72 characters or fewer each), under src, which says
//              what they are; q, the ask; then the options. sub: a second line under each option,
//              for options that are names of checks, tools, stacks, repos or places: what that thing
//              is or looks at, in the codex's words (44 characters or fewer; all of them or none)
//   A step carries its checks by id: check: ["C1.1", "C1.2"] (job.0's card; job.14 and rename.2, story
//   steps, show theirs in a sheet); the final card's five are the final check's (final: true).
//   checkHard: the same card's questions in Hard mode. The page draws them (33-check.js); the picks
//   stay in the viewer's browser only, under the ids.
//   (D129) kind: "order" or "sort", a task of Trace the change (33-check.js), carried on a step by
//     trace: [...] and traceHard: [...] (the final card), never by check. options: the stages, written
//     in the right order (5 to 10, 28 characters or fewer, each with its sub); show: where they stand
//     before they are moved; answer: an order task's 0, a sort task's one stage that changes something
//     real. The where-to-look cases in the same lists are pick-one questions as any other.
//     (D168) A task may carry head (its own head, as "A SETTING'S PATH"), item (what it orders, "place";
//     "stage" when none) and pool (the label over what is left to place)
//   (D162) level: what the question asks of the learner, for the build's count (never shown): 1 recall,
//     a fact a step states, asked back in that step's own situation; 2 the deck's own example, what was
//     taught applied to the story's entries and runs, in a situation it showed or one step from it; 3 a new
//     case, the same stack in a situation the deck never shows, so the idea must be carried over. Every
//     question has one; each chapter's Normal questions hold two or more of level 3 (the build checks)
//   Deck.checks.retired = ["C1.6", ...]   ids that once named a question and are gone: none is ever
//     given to a new question (the build checks), and a pick stored under one is ignored
const CHECKS = { list: [], byId: Object.create(null), defined: false };
Deck.checks = {
  get list() {
    return CHECKS.list;
  },
  get defined() {
    return CHECKS.defined;
  },
  retired: [],
  // (D94) "W.<id>": the same question, asked again (a warm-up on return, Training's Test yourself),
  // its pick kept apart and never stored
  byId: (id) => {
    if (CHECKS.byId[id]) return CHECKS.byId[id];
    const m = /^W\.(.+)$/.exec(String(id || ""));
    const c = m && CHECKS.byId[m[1]];
    if (!c) return null;
    return (CHECKS.byId[id] = Object.freeze(Object.assign({}, c, { id, final: false, again: true })));
  },
  define(list) {
    if (CHECKS.defined) throw new Error("Deck.checks.define: the checks are already defined. Call it once, beside Deck.goals.define");
    if (!Array.isArray(list) || !list.length) throw new Error("Deck.checks.define: give a list of checks, each { id, q, options, answer, why, replay }");
    for (const c of list) {
      if (!c || typeof c.id !== "string" || !c.id) throw new Error("Deck.checks.define: every check needs an id");
      if (CHECKS.byId[c.id]) throw new Error("Deck.checks.define: check " + c.id + " is defined twice");
      if (typeof c.q !== "string" || !Array.isArray(c.options) || !Number.isInteger(c.answer) || typeof c.why !== "string" || !Array.isArray(c.replay))
        throw new Error("Deck.checks.define: check " + c.id + " needs q, options, answer (an index), why and replay (a list of step ids)");
      // (D108) show: each option's index once, no more and no less
      if (c.show !== undefined && !(Array.isArray(c.show) && c.show.length === c.options.length && c.options.every((_, j) => c.show.includes(j))))
        throw new Error("Deck.checks.define: check " + c.id + ": show lists each option's index once (three options: [2, 0, 1])");
      // (D111) sub: each option's second line, one for every option or none at all (the build checks)
      const one = Object.freeze({ wrong: c.wrong ? c.wrong.slice() : null, id: c.id, q: c.q, options: c.options.slice(), answer: c.answer, why: c.why, replay: c.replay.slice(), final: !!c.final, cat: typeof c.cat === "string" ? c.cat : "", clue: typeof c.clue === "string" ? c.clue : "", term: typeof c.term === "string" ? c.term : "", spot: !!c.spot, src: typeof c.src === "string" ? c.src : "", hard: !!c.hard, ctx: Array.isArray(c.ctx) ? c.ctx.slice() : null, lead: typeof c.lead === "string" ? c.lead : "", show: Array.isArray(c.show) ? c.show.slice() : null, sub: Array.isArray(c.sub) ? c.sub.slice() : null, from: Array.isArray(c.from) ? c.from.slice() : null, kind: c.kind === "order" || c.kind === "sort" ? c.kind : "", key: Array.isArray(c.key) ? c.key.slice() : null, ctxKey: Array.isArray(c.ctxKey) ? c.ctxKey.slice() : null, level: Number.isInteger(c.level) ? c.level : 0, head: c.kind && typeof c.head === "string" ? c.head : "", item: c.kind && typeof c.item === "string" ? c.item : "", pool: c.kind && typeof c.pool === "string" ? c.pool : "" }); // (D168) head, item, pool: a Trace the change task's own head and words for what it orders (T11's places) // (D162) level: 1 recall, 2 the deck's own example, 3 a new case // (D129) kind: a Trace the change task // (D118) from: a spot question's lines, each one's place // (D146) key, ctxKey: the words each line turns on (the walk finds them on a phone)
      CHECKS.list.push(one);
      CHECKS.byId[c.id] = one;
    }
    CHECKS.defined = true;
  },
};

// 6. (D109) Steps that moved. A step is named by its place in its stop ("path.3": the stop `path`,
// its fourth step), and this browser keeps such names: the saved place, the steps learned, the
// moves made. A step added inside a stop moves the steps after it up by one, so a name kept by the
// deck as it was before would point at the wrong step. Each such change is written down once:
//
//   Deck.stepMoves = [{ v: 1, was: { path: 8 }, map: { "path.3": "path.4", ... } }]     (05-place.js, beside the checks)
//     v     the change's number: 1, 2, 3 ... in the order the changes were made; never renumbered
//     was   how many steps each stop the change touches had before it (the build checks the map by it)
//     map   every step that moved, its name before the change -> its name after it
//   Deck.stepKeyNow(key, from) -> today's name of the step `key` named when the changes up to
//     number `from` had been made (0: none of them). A name no later change moved comes back as it is
//   Deck.stepMovesLatest() -> the number of the last change (0: there is none)
// The page brings the names it kept forward when it opens, once (90-boot.js: "deck.steps" holds the
// number of the last change it has applied). The build checks the list (build.mjs).
Deck.stepMoves = [];
const stepMoveList = () => (Array.isArray(Deck.stepMoves) ? Deck.stepMoves : []).filter((m) => m && Number.isInteger(m.v) && m.map && typeof m.map === "object");
Deck.stepMovesLatest = () => stepMoveList().reduce((n, m) => Math.max(n, m.v), 0);
Deck.stepKeyNow = function (key, from) {
  let k = String(key);
  const since = Number.isInteger(from) && from > 0 ? from : 0;
  for (const m of stepMoveList().filter((x) => x.v > since).sort((a, b) => a.v - b.v)) if (Object.prototype.hasOwnProperty.call(m.map, k)) k = String(m.map[k]);
  return k;
};
