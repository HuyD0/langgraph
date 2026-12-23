// Deck core: the scene registry, small math helpers and the colour tokens.
// Every file in src/ is wrapped by build.mjs as (function (Deck, THREE) { ... }).
// Scene files call Deck.scene({...}) at the top level and must not touch THREE
// outside build()/update(), so the build can read them without a browser.

const D = Deck;
D.version = "0.1.0";
D.SPACING = 30; // world units between two stations on the path

// The deck's one HTML escaper (CodeQL: one complete escaper, not one per file): & < > and the
// double quote, so the same text is safe as an element's text and inside a "..." attribute.
// null and undefined are the empty string.
const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };
D.esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ESC[c]);

// How this visit arrived from Daily Drill, read once. Its server opens the deck with a query
// (?from=drill, with &basics=map, &basics=tour or &ticket=...). A host that passes a file only its
// name and a plain #name says the same in the hash: #drill, #drill-basics-map, #drill-basics-tour,
// #drill-ticket-map, #drill-ticket-tour. The query wins; the hash is read only without ?from=drill.
// A hash read this way is taken off the address at once (it names no step of the deck), and
// D.entry.hash stays true so a host that refuses that change still counts as an address with no link.
// The server's query stays in the address, so a reload there still knows the way back. The #name does
// not, so it is kept for this tab (sessionStorage "deck.entry", the same key the course's shell reads
// for its return link) and read again when the deck is loaded with neither. Without storage a reload
// only loses the way back.
D.entry = (() => {
  const e = { from: null, basics: null, ticket: null, hash: false };
  const KEY = "deck.entry", NAME = /^#drill(?:-(basics|ticket)-(map|tour))?$/;
  try {
    const q = new URLSearchParams(location.search);
    e.from = q.get("from");
    e.basics = q.get("basics");
    e.ticket = q.get("ticket");
  } catch (err) {}
  if (e.from === "drill") return e;
  try {
    let m = NAME.exec(location.hash);
    if (m) {
      e.hash = true;
      try {
        sessionStorage.setItem(KEY, m[0]);
      } catch (err) {}
      try {
        history.replaceState(history.state, "", location.pathname + location.search);
      } catch (err) {}
    } else {
      try {
        m = NAME.exec(sessionStorage.getItem(KEY) || "");
      } catch (err) {}
    }
    if (!m) return e;
    e.from = "drill";
    e.basics = e.ticket = null;
    if (m[1] === "basics") e.basics = m[2];
    else if (m[1] === "ticket") e.ticket = m[2];
  } catch (err) {}
  return e;
})();

D.scenes = [];
D.byId = Object.create(null);

D.scene = function (def) {
  if (!def || typeof def.id !== "string") throw new Error("Deck.scene: a scene needs an id");
  if (!/^[a-z][a-z0-9-]*$/.test(def.id)) throw new Error("Deck.scene: id must be kebab-case: " + def.id);
  if (D.byId[def.id]) throw new Error("Deck.scene: duplicate id " + def.id);
  def.act = def.act || "story";
  def.beats = def.beats || [];
  D.byId[def.id] = def;
  D.scenes.push(def);
  return def;
};

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);

D.util = {
  clamp01,
  clamp: (x, a, b) => (x < a ? a : x > b ? b : x),
  lerp: (a, b, t) => a + (b - a) * t,
  // seq(p, a, b): how far p has travelled through the part [a, b] of a beat, 0..1.
  // Use it to stage several things inside one beat: seq(p, 0, .4), seq(p, .3, .8), ...
  seq: (p, a, b) => clamp01((p - a) / (b - a)),
  inOut: (x) => {
    x = clamp01(x);
    return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  },
  out: (x) => 1 - Math.pow(1 - clamp01(x), 3),
  in: (x) => Math.pow(clamp01(x), 3),
  // pop: arrives with a small overshoot that settles (the design system's ease-pop)
  pop: (x) => {
    x = clamp01(x);
    const c1 = 1.70158, c3 = c1 + 1;
    return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
  },
  smooth: (x) => {
    x = clamp01(x);
    return x * x * (3 - 2 * x);
  },
};

// Daily Drill design system, Dusk theme. Three colours carry a verdict and
// mean only that: pass (passed, done), fail (failed, wrong), hint (warning).
// track (teal) is the Platform track's blueprint line: planned, drawn, managed.
D.tokens = {
  bg: "#07070f",
  fog: "#0b0a18",
  surface: "#13121c",
  sunk: "#0c0b14",
  line: "#2b2836",
  fg: "#eeedf4",
  muted: "#a7a2b5",
  accent: "#5b8cff",
  accentInk: "#0a1233",
  accentSoft: "#1c1a26",
  pass: "#7fd6b0",
  passBg: "#10261f",
  fail: "#ff8f9e",
  failBg: "#351723",
  hint: "#e8c47a",
  hintBg: "#2a2517",
  track: "#34d8c4",
  trackSoft: "#0e2422",
  trackLine: "#1d4743",
  trackInk: "#8ccfc5",
  // the write arrow: apply writing through the provider. A strong colour used for nothing else
  // (not bone, not blue: blue is what you typed). Scenes say kit.C.write, not this name.
  write: "#e07cff",
  writeSoft: "#2a1433",
  // the read (refresh): what is really there, read back up through the provider. Its own colour,
  // a cool white light (not teal: teal is the structure; not the write's orchid). kit.C.read.
  read: "#f2f6ff",
  readSoft: "#20232e",
  // materials of the 3D floor (neutral on purpose: they carry no verdict)
  paper: "#e4e1ee",
  ink: "#161a26",
  bone: "#cdc9de",
  boneLight: "#dedbeb",
  slate: "#2b2941",
  slateLight: "#3d3a58",
  plate: "#151424",
};

// Faces for text drawn in the 3D picture (kit.text). The page headline has ONE face, head:
// the engine ignores a step's `face` (Round 7: one headline face everywhere).
D.fonts = {
  head: '"Kaisei Tokumin", Georgia, serif',
  moment: '"Yuji Boku", "Kaisei Tokumin", Georgia, serif',
  display: '"Bricolage Grotesque", "Avenir Next", system-ui, sans-serif',
  body: '"IBM Plex Sans", system-ui, -apple-system, sans-serif',
  mono: '"JetBrains Mono", ui-monospace, "SF Mono", Menlo, monospace',
};

D.errors = [];
D.fail = function (where, err) {
  const msg = where + ": " + (err && err.message ? err.message : String(err));
  D.errors.push(msg);
  if (typeof console !== "undefined") console.error("[deck] " + msg, err);
  if (D.ui && D.ui.error) D.ui.error(msg);
};

// ---------------------------------------------------------------------------
// Round 8: zones and moods (design/ROUND8-ZONES.md). Data only: the drawing is in
// src/engine/22-zones.js (Deck.parts.zone) and src/engine/20-world.js (Deck.world.mood).
// ---------------------------------------------------------------------------

// The four zones. A zone is a ground you stand on, told apart by outline, pattern and height
// first and by tint last. Zone colours are low-saturation tints used ONLY on ground plates, their
// line work and their names: never on an arrow, a travelling dot, a check, a chip or a thread.
//   ink     pattern lines, the mark, the name, the moving part of the ambient motion
//   edge    the outline, kerb and rim lines
//   ground / groundLit   the plate, in the background and as the subject
//   pool    only the soft additive light pool and the yard's ripple
//   mark    the zone's small drawing on a 32 x 32 grid: o = outline (stroke 2.6), i = inside
//           (stroke 2.2), dots = filled dots [x, y, radius]
//   top     how high the zone's top surface is above what it stands on (the same at every size)
D.zones = {
  github: {
    name: "GitHub", sub: "files say what should exist", mood: "github", top: 0.09,
    ink: "#5fed83", edge: "#1f9d47", ground: "#0d1a12", groundLit: "#13281a", pool: "#8cf2a6",
    mark: { o: "M6 4 H19 L26 11 V28 H6 Z", i: "M10 14 H22 M10 19 H22 M10 24 H22", dots: [] },
  },
  spacelift: {
    name: "Spacelift", sub: "Terraform runs here", mood: "spacelift", top: 0.19,
    ink: "#b79cff", edge: "#7c47fc", ground: "#171721", groundLit: "#22203a", pool: "#94ffeb",
    mark: { o: "M4 16 A12 12 0 1 0 28 16 A12 12 0 1 0 4 16 Z", i: "M9.5 16 A6.5 6.5 0 1 0 22.5 16 A6.5 6.5 0 1 0 9.5 16 Z", dots: [[16, 16, 1.8]] },
  },
  azure: {
    // (D152) "Terraform's record": path.1 shows this sign, and the record's name, state, is path.8's word
    // (D177) what Azure is, on the sign that first names it: "under the workspace" pointed at a thing, and never said
    // Azure is the cloud
    name: "Azure", sub: "the cloud under Databricks · keeps Terraform's record", mood: "azure", top: 0.36,
    ink: "#5ea0ef", edge: "#0078d4", ground: "#0e1726", groundLit: "#17253d", pool: "#50e6ff",
    mark: { o: "M7 9 H25 V17 H29 V26 H3 V17 H7 Z", i: "M8 24.5 L12.5 19 M15 24.5 L19.5 19 M22 24.5 L26.5 19", dots: [] },
  },
  databricks: {
    name: "Databricks", sub: "this is what's real", mood: "databricks", top: 0.1,
    ink: "#ff8f78", edge: "#e0482f", ground: "#0b2026", groundLit: "#143d4a", pool: "#ff9e94",
    mark: {
      o: "M10 4 H22 A6 6 0 0 1 28 10 V22 A6 6 0 0 1 22 28 H10 A6 6 0 0 1 4 22 V10 A6 6 0 0 1 10 4 Z", i: "",
      dots: [[11.5, 11.5, 2.1], [20.5, 11.5, 2.1], [11.5, 20.5, 2.1], [20.5, 20.5, 2.1]],
    },
  },
};
// the same colours as plain tokens, so kit.color("zAzureInk") works:
// zGithubInk, zGithubEdge, zGithubGround, zGithubGroundLit, zGithubPool, and so on for each zone
for (const id in D.zones)
  for (const k of ["ink", "edge", "ground", "groundLit", "pool"]) D.tokens["z" + id[0].toUpperCase() + id.slice(1) + k[0].toUpperCase() + k.slice(1)] = D.zones[id][k];

// The moods: one named set of values for the world (sky, fog, floor and grid, lights, air).
// The world blends from one to the next as the camera travels (Deck.world.mood). Every row:
//   sky [top, mid, horizon], band (how far up the horizon glow reaches, 0..1),
//   fog colour, fog [near, far] for the default camera,
//   floor colour, minor grid line [colour, alpha], major grid line [colour, alpha], cells [minor, major] in world units,
//   key light [colour, strength], keyFrom [dx, dy, dz] from the stop, hemisphere [sky colour, strength],
//   rim [colour, strength], exposure, air [colour, alpha, count, drift x, y, z per second] or null for clear air,
//   and, only where a mood needs them (last argument, an object):
//     lift  0..1: how far the four grounds (Deck.parts.zone) rise from their night colours towards
//           daylight. Only firstlight and morning have it: there the ground changes, not only the sky.
//     fill  [colour, strength]: a soft light from where the camera stands, so faces that look at the
//           camera (lettered cards, a warehouse's front) do not go black when the key light comes
//           from behind (gate) or is low and weak (night, void). No shadow, no extra light in the
//           scene: it is the light the engine already has for views from under the floor.
const mood = (sky, band, fogColor, fog, floor, minor, major, cells, key, keyFrom, hemi, rim, exposure, air, x) =>
  ({ sky, band, fogColor, fog, floor, minor, major, cells, key, keyFrom, hemi, rim, exposure, air, lift: (x && x.lift) || 0, fill: (x && x.fill) || null });
D.moods = {
  ticket:     mood(["#04040a", "#0d0c22", "#16133a"], 0.40, "#0b0a18", [30, 120], "#11101f", ["#26605a", 0.60], ["#34d8c4", 0.34], [1, 4],   ["#fff0dc", 2.5], [9, 16, 11],  ["#aab6ff", 0.95], ["#34d8c4", 0.75], 1.08, ["#cfd6ff", 0.16, 60, 0.05, 0.03, 0]),
  survey:     mood(["#03050b", "#0a1020", "#1a2a40"], 0.50, "#0a0e18", [70, 300], "#0f111c", ["#465468", 0.50], ["#788caa", 0.42], [2, 8],   ["#e6eeff", 2.1], [2, 22, 6],   ["#b8c8ff", 1.10], ["#34d8c4", 0.40], 1.08, null),
  // (Version 12, D51 point 3) Go deeper: under the hood. The yard and the service pile lit, cool
  // and low; a soft fill so the plug's face and the warehouse's front stay readable
  hood:       mood(["#020409", "#070d1a", "#122036"], 0.35, "#080c14", [40, 170], "#0d0f18", ["#3c4a60", 0.45], ["#6a7ea0", 0.34], [1, 4],   ["#dde8ff", 2.3], [4, 18, 8],   ["#a8b8e0", 0.95], ["#5aa0c8", 0.55], 1.06, ["#c8d8f0", 0.10, 40, 0, 0.02, 0], { fill: ["#b8c8e8", 0.6] }),
  github:     mood(["#050604", "#0e110c", "#222a1a"], 0.40, "#0c0e0b", [26, 95],  "#12140f", ["#1f6b3a", 0.50], ["#3fb950", 0.36], [0.5, 2], ["#fff2d8", 2.7], [-7, 13, 12], ["#c4ccb4", 0.80], ["#5fed83", 0.50], 1.08, ["#e6e2c8", 0.14, 40, 0.03, 0.02, 0]),
  spacelift:  mood(["#050409", "#0e0c18", "#241d3c"], 0.40, "#0c0a12", [34, 130], "#13111b", ["#4a3a8a", 0.50], ["#9a70ff", 0.36], [1, 4],   ["#f0ecff", 2.2], [0, 20, 5],   ["#c4bce0", 1.00], ["#b79cff", 0.80], 1.08, ["#d8d0f0", 0.12, 40, 0.25, 0, 0]),
  azure:      mood(["#03050a", "#08111a", "#14283a"], 0.30, "#090d13", [22, 85],  "#0e1218", ["#1d4f7c", 0.50], ["#3094ff", 0.36], [1.5, 6], ["#dcecff", 2.3], [14, 8, 6],   ["#9fb8d0", 0.75], ["#5ea0ef", 0.90], 1.08, ["#c8dcec", 0.12, 50, 0, -0.06, 0]),
  databricks: mood(["#070504", "#15100c", "#30211a"], 0.45, "#0f0c0b", [36, 150], "#15110f", ["#1b5162", 0.50], ["#618794", 0.36], [1, 4],   ["#ffe6cc", 2.9], [8, 15, 10],  ["#d8c4b4", 0.95], ["#ff8f78", 0.60], 1.08, ["#f0dccc", 0.16, 70, 0.02, 0.08, 0]),
  desk:       mood(["#040503", "#0b0d09", "#1b2115"], 0.30, "#0a0c09", [18, 60],  "#131510", ["#1f6b3a", 0.55], ["#3fb950", 0.30], [0.5, 2], ["#ffedcc", 3.0], [-6, 10, 9],  ["#c4ccb4", 0.60], ["#5fed83", 0.35], 1.08, ["#f0e8cc", 0.18, 40, 0.02, 0.03, 0]),
  checkpoint: mood(["#040506", "#0b0e10", "#1c2424"], 0.35, "#0a0c0c", [24, 90],  "#111412", ["#4c5a4c", 0.50], ["#869882", 0.40], [1, 4],   ["#eef4ff", 2.6], [0, 18, 3],   ["#c0ccc4", 0.85], ["#5fed83", 0.60], 1.08, null, { fill: ["#d0d8d4", 0.6] }),
  control:    mood(["#050409", "#0e0c18", "#241d3c"], 0.45, "#0c0a12", [40, 160], "#13111b", ["#4a3a8a", 0.50], ["#9a70ff", 0.36], [1, 4],   ["#f0ecff", 2.2], [0, 20, 5],   ["#c4bce0", 1.00], ["#b79cff", 1.00], 1.08, ["#d8d0f0", 0.12, 40, 0.25, 0, 0]),
  drafting:   mood(["#040607", "#0b1012", "#18262a"], 0.40, "#0a0d0e", [30, 120], "#101414", ["#4a6260", 0.60], ["#80a8a0", 0.42], [0.5, 2], ["#f4f6ff", 2.4], [4, 20, 8],   ["#c0d0cc", 1.05], ["#5fed83", 0.40], 1.08, null),
  bench:      mood(["#060504", "#100e0a", "#262016"], 0.35, "#0d0c0a", [22, 80],  "#151310", ["#5c5644", 0.50], ["#9c9478", 0.34], [1, 4],   ["#ffe8c8", 2.8], [-12, 7, 6],  ["#ccc4b0", 0.70], ["#5fed83", 0.70], 1.08, ["#f0e4cc", 0.14, 30, 0.02, 0.05, 0]),
  gate:       mood(["#040408", "#0a0a14", "#1e2030"], 0.30, "#0a0a10", [16, 70],  "#101018", ["#46485c", 0.45], ["#8084a0", 0.32], [1, 4],   ["#e8ecff", 1.6], [-6, 10, -8], ["#b0b4d0", 1.30], ["#b79cff", 1.20], 1.08, ["#d0d4e8", 0.12, 60, 0, 0, 0.2], { fill: ["#c8ccea", 1.2] }),
  projection: mood(["#020308", "#060814", "#0e1226"], 0.30, "#07080f", [24, 80],  "#0b0b14", ["#26605a", 0.42], ["#34d8c4", 0.26], [0.5, 2], ["#fff0dc", 1.1], [9, 16, 11],  ["#aab6ff", 0.60], ["#34d8c4", 0.90], 1.08, ["#c8d0e8", 0.10, 30, 0, 0, 0], { fill: ["#c0c8f0", 0.5] }),
  held:       mood(["#040308", "#0b0914", "#1c1730"], 0.30, "#0a0810", [20, 75],  "#110f18", ["#4a3a8a", 0.35], ["#9a70ff", 0.26], [1, 4],   ["#f4f0ff", 2.6], [3, 18, 4],   ["#c4bce0", 0.55], ["#b79cff", 0.50], 1.08, ["#d8d0f0", 0.12, 40, 0, 0, 0], { fill: ["#d0c8e8", 0.5] }),
  build:      mood(["#080605", "#18110c", "#38261c"], 0.50, "#110d0b", [40, 170], "#17120f", ["#1b5162", 0.55], ["#618794", 0.42], [1, 4],   ["#ffe2c2", 3.3], [6, 14, 10],  ["#e0ccb8", 1.05], ["#ff8f78", 0.80], 1.12, ["#f0e0d0", 0.22, 110, 0, 0.35, 0]),
  vault:      mood(["#020409", "#060e16", "#102030"], 0.22, "#070b10", [18, 70],  "#0c1016", ["#1d4f7c", 0.45], ["#3094ff", 0.30], [1.5, 6], ["#d8e8ff", 2.0], [12, 7, 5],   ["#90a8c0", 0.65], ["#5ea0ef", 1.00], 1.08, ["#c8dcec", 0.10, 40, 0, -0.03, 0], { fill: ["#b8cce0", 0.6] }),
  night:      mood(["#030304", "#090909", "#161516"], 0.20, "#080707", [16, 60],  "#100d0c", ["#4a3c34", 0.30], ["#7a6458", 0.22], [1, 4],   ["#c8d4ff", 1.5], [-12, 6, 7],  ["#8890a8", 1.00], ["#ff8f78", 0.25], 1.08, ["#c8c8d8", 0.10, 25, 0, 0, 0], { fill: ["#b0b8d8", 0.8] }),
  void:       mood(["#020203", "#030305", "#06070a"], 0.10, "#050507", [12, 46],  "#09090c", ["#3c4048", 0.12], ["#5a606c", 0.10], [1.5, 6], ["#d0d8e8", 1.2], [-12, 6, 7],  ["#8890a0", 0.75], ["#5ea0ef", 0.20], 1.08, null, { fill: ["#b0b8d0", 0.7] }),
  crosswind:  mood(["#050409", "#100d1a", "#2a2244"], 0.50, "#0d0b14", [26, 100], "#14121c", ["#4a3a8a", 0.50], ["#9a70ff", 0.40], [1, 4],   ["#f0ecff", 2.3], [-10, 9, 8],  ["#c4bce0", 0.90], ["#b79cff", 1.00], 1.08, ["#d8d0f0", 0.20, 140, 2.4, 0.05, 0.3]),
  review:     mood(["#040509", "#0c0f1c", "#1e2840"], 0.50, "#0b0d16", [50, 220], "#11121c", ["#464e68", 0.50], ["#8490b4", 0.40], [1, 4],   ["#f4f4ff", 2.6], [3, 18, 9],   ["#c0c8f0", 1.10], ["#34d8c4", 0.50], 1.08, null),
  firstlight: mood(["#06070f", "#161629", "#4a4058"], 0.60, "#262332", [80, 420], "#38364a", ["#5c5a78", 0.50], ["#a8a4c4", 0.40], [2, 8],   ["#ffe2c8", 4.6], [-16, 6.5, 6], ["#c8c8f0", 0.95], ["#34d8c4", 0.50], 1.14, ["#e8e4f4", 0.16, 90, 0.02, 0.06, 0], { lift: 0.8 }),
  // Round 8 polish: the morning is told by the sky and the long soft light, not by a pale floor
  // (a lavender floor washed the grounding out): the floor stays dark, the grid at bone 8%
  morning:    mood(["#1d1b2e", "#100f1c", "#0a0913"], 0.30, "#0c0b14", [60, 260], "#12111b", ["#cdc9de", 0.06], ["#cdc9de", 0.08], [1, 4],   ["#fff0e0", 3.2], [-12, 11, 8],  ["#c8c8ec", 1.05], ["#34d8c4", 0.40], 1.10, ["#e8e4f4", 0.10, 40, 0.04, 0.02, 0], { lift: 0.15 }),
  // (Version 7) the light changing inside a step (Deck.world.moodBlend, 05-place.js o.light):
  //   afternoon  job.11: the same week's afternoon, a low warm sun from the right, the yard golden
  //   deepnight  manual.0: the night deepening towards 03:00, darker and bluer than night; the fill
  //              light keeps a warehouse's front and the counter readable
  afternoon:  mood(["#0b0805", "#1f150d", "#4a2f1a"], 0.55, "#120e0b", [40, 170], "#17120f", ["#6e5644", 0.50], ["#b08a70", 0.40], [1, 4],   ["#ffcf9a", 3.2], [14, 8, 6],   ["#e0c8b0", 1.00], ["#d89a6a", 0.85], 1.12, ["#f4dcc0", 0.18, 90, 0.02, 0.06, 0]),
  //   encounter  (D82) a mistake's question, chapter 3 (05-place.js o.encounter): the light falls and the
  //              fog closes in near the camera, so the subject stays faintly readable and the rest
  //              goes dark; a fill light keeps the creature and a warehouse's front from going black
  encounter:  mood(["#020102", "#060305", "#0f070a"], 0.10, "#080506", [8, 40],   "#0a0809", ["#3a2c2e", 0.20], ["#5c4648", 0.14], [1, 4],   ["#c8c4dc", 1.2], [-12, 6, 7],  ["#746c84", 0.70], ["#ff8f9e", 0.22], 1.04, ["#d0bcc4", 0.12, 30, 0, 0.02, 0], { fill: ["#a8a2c4", 0.75] }),
  deepnight:  mood(["#010102", "#040406", "#0b0b10"], 0.12, "#050506", [14, 52],  "#0b0a0a", ["#3a302c", 0.24], ["#5c4e46", 0.16], [1, 4],   ["#a8b8ff", 1.1], [-12, 6, 7],  ["#6c7490", 0.75], ["#7e6a5a", 0.18], 1.04, ["#b8bcd8", 0.08, 18, 0, 0, 0], { fill: ["#9aa4cc", 0.75] }),
};

// ---------------------------------------------------------------------------
// The platform's one standard layout (Round 8): the four grounds side by side, and on them the few
// things that really exist: the repos on GitHub's page, the stacks on Spacelift's dial, the opening
// in the yard's kerb where reads and writes cross into Databricks, the bays, the state file's
// corner of the footing; and beside them (never on a ground) the developer's and the teammate's
// desks. Numbers only, no drawing, so a scene file may call it at its top level:
//   const L = Deck.platformLayout({ scale: 1 });
// Deck.parts.platform (22-zones.js) builds exactly this. design/api/world.md has the picture.
//
//   Deck.platformLayout({ scale, at })
//     scale   1 = full size: 26.4 units from GitHub's left edge to Azure's right edge (27.6 with the
//             guide line). Sizes and places scale; the grounds' heights do not.
//     at      [x, z]: where the layout's origin sits in your scene (default [0, 0])
//   returns (every point is [x, y, z] in your scene's space, y on the surface it names):
//     zones    { github, spacelift, azure, databricks }: each { id, x, z, w, d, r, top, lift }
//     points   the named points (world.md has the table): "<zone>.front" ".center" ".back";
//              "repo" "repo.code" "branch" "merge" "main" on the page; "stack.admin"
//              "stack.foundation" "stack.service" ("stack" is the same as "stack.service") on the
//              dial; "crossing" in the yard's kerb; "bay.shared" "bay.analytics" "bay.spare",
//              "scratch"; "state", "azure.in", "azure.side" on the footing; and on the floor
//              "dev.github" "dev.spacelift" "dev.databricks" ("dev" = "dev.github") and
//              "mate.github" "mate.spacelift" "mate.databricks" ("mate" = "mate.spacelift")
//     repos    { config, code, module, admin }: each { id, at, top, front, w, h, d, n }  (a stack of
//              file cards; Deck.parts.platform draws config and code unless it is asked for more)
//     lines    { main, branch }: the two thin lines on the page, each a list of points
//     stacks   { admin, foundation, service }: each { id, at, top, w, d, h, n }  (a pile of slabs)
//     links    { handoff, foundation, service }: the teal guide lines main -> admin stack -> layer stacks
//     desks    { dev: { github, spacelift, databricks }, mate: { ... } }: each { at, side }
//     bays     { shared, analytics, spare }: each { id, x, z, w, d, at, front, eyelet }
//     scratch  { at, turn }: where scratch-test stands, and how far it is turned off the grid (radians)
//     lane     { shared, analytics, spare }: three points from the crossing to the front of that bay
//     route(from, to, o)   the way a dot goes between two named points (or [x, y, z]): a list of
//              points, through the crossing when it goes into the yard (see below)
//     guide    { x0, x1, z, y }: the one teal guide line along the front of all four
//     bounds   { x0, x1, z0, z1 }, width, depth
//     cams     { all, far, desk, github, spacelift, crossing, databricks, pair, azure }: tested
//              poses, each with a phone pose, ready to put in a scene's cams
// ---------------------------------------------------------------------------
D.platformLayout = function (opts) {
  const o = opts || {};
  const s = o.scale > 0 ? o.scale : 1;
  const ax = (o.at && o.at[0]) || 0, az = (o.at && o.at[1]) || 0;
  const Z = D.zones;
  const r3 = (v) => Math.round(v * 1000) / 1000;
  // ROUND8-ZONES.md section 4, at full size, in the layout's own space
  const raw = {
    github: { x: -10.6, z: 0.6, w: 5.4, d: 6.6 },
    spacelift: { x: -4.9, z: 1.4, r: 2.5 },
    azure: { x: 5.6, z: 0, w: 15, d: 9 },
    databricks: { x: 3.6, z: -0.7, w: 9.4, d: 6 }, // on the footing: back and left; the front right corner stays bare
  };
  const zones = {};
  for (const id in raw) {
    const q = raw[id], round = id === "spacelift";
    const w = round ? q.r * 2 : q.w, d = round ? q.r * 2 : q.d;
    const lift = id === "databricks" ? Z.azure.top : 0;
    zones[id] = { id, x: r3(ax + q.x * s), z: r3(az + q.z * s), w: r3(w * s), d: r3(d * s), r: round ? r3(q.r * s) : 0, lift, top: r3(Z[id].top + lift) };
  }
  // a point on a zone: (dx, dz) from its centre, at full size; up: above the surface (scaled)
  const on = (id, dx, dz, up) => [r3(zones[id].x + dx * s), r3(zones[id].top + (up || 0) * s), r3(zones[id].z + dz * s)];
  const fl = (x, z) => [r3(ax + x * s), 0, r3(az + z * s)]; // a point on the neutral floor
  const points = {};
  for (const id in zones) {
    points[id + ".front"] = on(id, 0, raw[id].r || raw[id].d / 2);
    points[id + ".center"] = on(id, 0, 0);
    points[id + ".back"] = on(id, 0, -(raw[id].r || raw[id].d / 2));
  }

  // ---- GitHub's page: the repos (a small stack of file cards each) and the two thin lines ----
  // the config repo back left, with its branch above main; the code repo back right
  const REPO = { w: 0.9, h: 1.1, d: 0.5, n: 4 }; // card width and height, how deep the stack is, how many cards
  const repos = {};
  // (the overview: two more repos on the same back row, drawn only when a platform asks for them:
  // the workspace module's repo at the right, and the admin stack's own code at the left, dim and
  // never named, design/system-map.md)
  for (const [id, dx, dz] of [["config", -1.0, -1.7], ["code", 1.05, -2.0], ["module", 2.15, -1.25], ["admin", -2.05, -2.2]]) {
    const at = on("github", dx, dz);
    repos[id] = { id, at, top: on("github", dx, dz + REPO.d / 2, REPO.h), front: on("github", dx, dz + REPO.d / 2 + 0.02, REPO.h * 0.62), w: r3(REPO.w * s), h: r3(REPO.h * s), d: r3(REPO.d * s), n: REPO.n };
  }
  points.repo = repos.config.at;
  points["repo.code"] = repos.code.at;
  points["repo.module"] = repos.module.at;
  points["repo.admin"] = repos.admin.at;
  const LY = 0.03; // the lines lie just above the page
  const gl = (dx, dz) => [r3(zones.github.x + dx * s), r3(zones.github.top + LY), r3(zones.github.z + dz * s)];
  const lines = {
    main: [gl(-1.9, -0.35), gl(2.7, -0.35)], // from under the repo to the page's right edge, towards Spacelift
    branch: [gl(-1.55, -0.35), gl(-1.15, -0.95), gl(0.9, -0.95), gl(1.3, -0.35)], // leaves main, runs above it, comes back
  };
  points.branch = on("github", -0.1, -0.95); // where a commit lands: the middle of the branch line
  points.merge = on("github", 1.3, -0.35); //   where the branch comes back into main
  points.main = on("github", 2.7, -0.35); //    main's right end, on the page's edge: where a merged change leaves GitHub

  // ---- Spacelift's dial: one small pile of slabs per stack ----
  const PILE = { w: 1.0, d: 0.72, h: 0.46, n: 3 };
  const stacks = {};
  for (const [id, dx, dz] of [["admin", -1.05, -0.7], ["foundation", 0.55, -1.35], ["service", 1.2, 0]]) {
    const at = on("spacelift", dx, dz);
    stacks[id] = { id, at, top: on("spacelift", dx, dz, PILE.h), w: r3(PILE.w * s), d: r3(PILE.d * s), h: r3(PILE.h * s), n: PILE.n };
    points["stack." + id] = at;
  }
  points.stack = stacks.service.at; // the layer stack a run is on: dev-databricks-service

  // ---- Databricks' yard: the one opening in its kerb, the bays, scratch-test ----
  points.crossing = on("databricks", -4.7, 1.05); // on the yard's left edge, facing Spacelift: reads and writes cross here
  points.state = [r3(ax + 10.7 * s), zones.azure.top, r3(az + 2.3 * s)]; // the footing's bare front corner
  points["azure.in"] = [r3(ax - 1.72 * s), zones.azure.top, r3(az + 2.75 * s)]; // where a dot from Spacelift comes onto the footing's bare front
  points["azure.side"] = [r3(ax + 10.9 * s), zones.azure.top, r3(az - 1.8 * s)]; // the workspace's Azure side: the footing's bare right part
  const bays = {}, lane = {};
  const bayRow = [["shared", -3.1], ["analytics", -0.7], ["spare", 1.7]];
  for (const [id, dx] of bayRow) {
    const at = on("databricks", dx, -0.3);
    // front: the middle of the front face of a unit fitted to the bay (Deck.parts.unit(kit, { bay }),
    // which stands at 0.8545 of the layout's scale); eyelet: the back right corner of its plinth,
    // where the thread to the state file starts. Both match w.at("front") / w.at("eyelet").
    bays[id] = { id, x: at[0], z: at[2], w: r3(2.0 * s), d: r3(1.8 * s), at, front: on("databricks", dx, -0.3 + 0.555, 0.427), eyelet: on("databricks", dx + 0.855, -0.3 - 0.47, 0.079) };
    points["bay." + id] = at;
    const y = r3(zones.databricks.top + 0.05);
    lane[id] = [[points.crossing[0], y, points.crossing[2]], [at[0], y, points.crossing[2]], [at[0], y, r3(at[2] + 0.9 * s)]];
  }
  points.scratch = on("databricks", 3.65, -1.75);
  const scratch = { at: points.scratch, turn: 0.12 };

  // ---- the desks: on the neutral floor in front of a ground, the developer's to its left, the
  // teammate's to its right. Never on a ground. `at` is where Deck.parts.desk's group goes. ----
  const desks = { dev: {}, mate: {} };
  for (const [who, zone, x] of [["dev", "github", -12.9], ["mate", "github", -7.3], ["dev", "spacelift", -7.9], ["mate", "spacelift", 0.4], ["dev", "databricks", -3.4], ["mate", "databricks", 9.6]]) {
    desks[who][zone] = { at: fl(x, 7.3), side: who === "dev" ? "left" : "right" };
    points[who + "." + zone] = desks[who][zone].at;
  }
  points.dev = points["dev.github"];
  points.mate = points["mate.spacelift"];
  // old names (Round 7 scenes): the same places under the names they had. New scenes do not use them.
  points.gate = points.crossing;
  points.board = points.repo;
  points.prgate = points.merge;
  points.desk = points["stack.admin"];
  points.post = points["stack.service"];

  // the teal guide lines a merged change follows: main's end -> the admin stack -> each layer stack
  const rimTo = (x, z, in_) => {
    // the point on the dial's rim (in_ inside it) on the line from the dial's middle towards (x, z)
    const c = zones.spacelift, dx = x - c.x, dz = z - c.z, l = Math.hypot(dx, dz) || 1, rr = c.r - (in_ || 0);
    return [r3(c.x + (dx / l) * rr), c.top, r3(c.z + (dz / l) * rr)];
  };
  const SY = zones.spacelift.top + LY;
  const flat = (p, y) => [p[0], r3(y), p[2]];
  const links = {
    handoff: [flat(points.main, LY), flat(rimTo(points.main[0], points.main[2]), LY), flat(rimTo(points.main[0], points.main[2]), SY), flat(stacks.admin.at, SY)],
    foundation: [flat(stacks.admin.at, SY), flat(stacks.foundation.at, SY)],
    service: [flat(stacks.admin.at, SY), flat(stacks.service.at, SY)],
  };

  // ---- route(from, to, { hover }): the way a dot goes from one place to another ----
  // from, to: a point's name, or [x, y, z]. A name ends at the thing itself: "stack.*" at the top of
  // the pile, "bay.*" at the front of the unit in it, "repo" at the front card, "state" just above
  // the footing's corner; every other name hovers `hover` (0.24) above its surface. A literal point
  // is used as it is. Into or out of the yard the way goes through the crossing; onto the footing's
  // bare part through "azure.in"; from GitHub to Spacelift along main to its end. Returns the corner
  // points (a new list of [x, y, z]); Deck.parts.change rounds the corners.
  const zoneOf = (name, p) => {
    if (typeof name === "string") {
      if (/^(repo|branch|merge|main|github)/.test(name)) return "github";
      if (/^(stack|spacelift)/.test(name)) return "spacelift";
      if (/^(crossing|bay|scratch|databricks)/.test(name)) return "databricks";
      if (/^(state|azure)/.test(name)) return "azure";
      if (/^(dev|mate)/.test(name)) return "floor";
    }
    const inBox = (q) => Math.abs(p[0] - q.x) <= q.w / 2 && Math.abs(p[2] - q.z) <= q.d / 2;
    if (inBox(zones.databricks)) return "databricks";
    if (inBox(zones.azure)) return "azure";
    if (Math.hypot(p[0] - zones.spacelift.x, p[2] - zones.spacelift.z) <= zones.spacelift.r) return "spacelift";
    if (inBox(zones.github)) return "github";
    return "floor";
  };
  const route = (from, to, ro) => {
    const hov = ro && ro.hover != null ? ro.hover : 0.24;
    const end = (v) => {
      if (Array.isArray(v)) return { name: "", p: [v[0], v[1], v[2]], zone: zoneOf(null, v) };
      const m = /^(stack|bay|repo)(?:\.(.+))?$/.exec(v);
      let p;
      if (m && m[1] === "stack") p = (stacks[m[2] || "service"] || {}).top;
      else if (m && m[1] === "bay") p = (bays[m[2]] || {}).front;
      else if (m && m[1] === "repo") p = (repos[m[2] || "config"] || {}).front;
      else if (points[v]) p = [points[v][0], points[v][1] + hov, points[v][2]];
      if (!p) throw new Error('Deck.platformLayout.route: no point "' + v + '" (' + Object.keys(points).join(", ") + ")");
      return { name: v, p: p.slice(), zone: zoneOf(v, p) };
    };
    const A = end(from), B = end(to);
    const up = (p, h) => [p[0], r3(p[1] + (h == null ? hov : h)), p[2]];
    const arc = (a, b, h) => [a, [r3((a[0] + b[0]) / 2), r3(Math.max(a[1], b[1]) + h), r3((a[2] + b[2]) / 2)], b];
    // one direction of each pair; the other is the same way back
    const go = (a, b) => {
      const k = a.zone + ">" + b.zone;
      if (k === "github>github") {
        if (a.name === "branch" && (b.name === "merge" || b.name === "main")) return [a.p, up(lines.branch[2], hov - LY), up(points.merge), ...(b.name === "main" ? [b.p] : [])];
        return [a.p, b.p];
      }
      if (k === "github>spacelift") {
        const rim = rimTo(points.main[0], points.main[2]);
        const pre = a.name === "branch" ? [a.p, up(lines.branch[2], hov - LY), up(points.merge)] : a.name === "main" ? [] : [a.p];
        return [...pre, up(points.main), up(rim), b.p];
      }
      if (k === "spacelift>spacelift") return arc(a.p, b.p, 0.3 * s);
      if (k === "spacelift>databricks") {
        const c = points.crossing, step = [zones.azure.x - zones.azure.w / 2, zones.azure.top, c[2]];
        const way = [a.p, up(rimTo(step[0], step[2], 0.15 * s)), up(step), up(c)];
        if (b.name === "crossing") return way;
        return [...way, [b.p[0], r3(c[1] + hov), c[2]], b.p];
      }
      if (k === "spacelift>azure") {
        const inn = points["azure.in"], way = [a.p, up(rimTo(inn[0], inn[2], 0.15 * s)), up(inn)];
        if (b.name === "azure.in") return way;
        const yardR = zones.databricks.x + zones.databricks.w / 2;
        if (b.p[0] > yardR) way.push([r3(yardR + 0.8 * s), r3(inn[1] + hov), inn[2]]); // along the yard's front, round its corner
        if (b.p[0] > yardR && b.p[2] < zones.databricks.z + zones.databricks.d / 2 - 1.5 * s) way.push([r3(yardR + 0.8 * s), r3(inn[1] + hov), b.p[2]]);
        return [...way, b.p];
      }
      return null;
    };
    let way = go(A, B);
    if (!way) {
      const back = go(B, A);
      way = back ? back.reverse() : arc(A.p, B.p, Math.min(0.7, 0.2 + 0.06 * Math.hypot(B.p[0] - A.p[0], B.p[2] - A.p[2])));
    }
    return way.map((p) => [r3(p[0]), r3(p[1]), r3(p[2])]);
  };

  const bounds = { x0: r3(ax - 13.3 * s), x1: r3(ax + 13.1 * s), z0: r3(az - 4.5 * s), z1: r3(az + 4.5 * s) };
  const guide = { x0: r3(ax - 13.9 * s), x1: r3(ax + 13.7 * s), z: r3(az + 5.4 * s), y: 0.035 };
  // cameras, composed at full size and scaled with the layout
  const P3 = (v) => [r3(ax + v[0] * s), r3(v[1] * s), r3(az + v[2] * s)];
  const cam = (pos, look, fov, fog, phone) => {
    const c = { pos: P3(pos), look: P3(look), fov, fog: [r3(fog[0] * s), r3(fog[1] * s)] };
    if (phone) c.phone = { pos: P3(phone.pos), look: P3(phone.look), fov: phone.fov || fov, exact: phone.exact !== false, fog: [r3((phone.fog || fog)[0] * s), r3((phone.fog || fog)[1] * s)] };
    return c;
  };
  const cams = {};
  for (const name in D.platformLayout.CAMS) {
    const c = D.platformLayout.CAMS[name];
    cams[name] = cam(c.pos, c.look, c.fov, c.fog, c.phone);
  }
  return { scale: s, at: [ax, az], zones, points, repos, lines, stacks, links, desks, bays, scratch, lane, route, guide, bounds, width: r3(26.4 * s), depth: r3(9 * s), cams };
};
// The standard cameras, at full size, in the layout's own space.
// Every pose is composed AROUND ITS LOOK POINT: the page puts that point in the middle of the room
// the words and the screen leave (a wide screen: the lower part, under the headline and the screen
// in the top right; a phone: the band between the docked screen and the narration), so the subject
// sits low on a wide screen with the top right free, and in the lower part of a phone.
//   desk        the developer at the desk, GitHub's page behind
//   github      the page with the repo and its two lines; wide: the developer's desk at the left
//   spacelift   the dial with its stacks; wide: the desk at the left, the yard's first bays at the right
//   crossing    the dial's rim, the gap and the opening in the yard's kerb, the first bay behind it
//   databricks  the yard on the footing, the bays across the picture; phone: from the crossing to
//               dev-data-science, both warehouses whole
//   pair        dev-shared and dev-data-science side by side, close (a phone: the two fill the width)
//   azure       the footing's bare front corner with the state file, the yard's edge behind
//   all         all four grounds; phone: along the line from behind GitHub, so the four stack up the screen
//   far         all four from further off with the horizon in the picture
// at(look, d, el, az): a camera d away from `look`, el degrees above the ground, az degrees round
// from straight in front (negative: from the left).
const camAt = (look, d, el, az) => {
  const e = (el * Math.PI) / 180, a = ((az || 0) * Math.PI) / 180, r = (v) => Math.round(v * 100) / 100;
  return [r(look[0] + d * Math.sin(a) * Math.cos(e)), r(look[1] + d * Math.sin(e)), r(look[2] + d * Math.cos(a) * Math.cos(e))];
};
const CAM = (look, d, el, az, fov, fog, ph) => ({ pos: camAt(look, d, el, az), look, fov, fog, phone: ph ? { pos: camAt(ph[0], ph[1], ph[2], ph[3]), look: ph[0], fov: ph[4], fog: ph[5] || fog } : undefined });
D.platformLayout.CAMS = {
  all: CAM([0.2, 0.4, 2.2], 33, 15, -18, 34, [45, 180], [[0.4, 0, 0.3], 45, 21, -90, 36, [60, 240]]),
  far: { pos: [-21, 10, 37], look: [1, 2.4, 0], fov: 34, fog: [60, 240], phone: { pos: [-38, 13, 4], look: [2, 2.5, 0.3], fov: 46, fog: [60, 240] } },
  desk: CAM([-11.6, 1.1, 4.6], 12.5, 13, 6, 34, [30, 120], [[-12.9, 1.0, 5.6], 15.5, 20, 6, 40, [34, 136]]),
  github: CAM([-8.4, 0.8, 2.6], 19, 15, 0, 34, [34, 136], [[-10.6, 0.5, 0.8], 19, 27, 0, 40, [34, 136]]),
  spacelift: CAM([-2.0, 0.8, 2.6], 18, 15, 0, 34, [34, 136], [[-4.9, 0.5, 1.4], 17.5, 30, 0, 40, [34, 136]]),
  crossing: CAM([-1.8, 0.6, 1.2], 13.5, 20, -28, 34, [30, 120], [[-0.9, 0.6, 0.4], 16, 26, -24, 40, [34, 136]]),
  // (Round 8 polish: the phone poses of databricks and pair come closer, so the two units fill a
  // 400px phone's width, each about 140px wide, with a gap between them)
  databricks: CAM([2.6, 0.8, 0.4], 16, 17, -8, 34, [32, 128], [[1.7, 0.8, -0.5], 15.0, 24, 0, 40, [34, 136]]),
  pair: CAM([1.7, 0.9, -0.5], 11, 15, -10, 34, [30, 120], [[1.7, 1.0, -0.6], 13.4, 19, 0, 40, [30, 120]]),
  azure: CAM([8.4, 0.8, 1.4], 14.5, 20, 10, 34, [32, 128], [[9.4, 0.7, 1.5], 18, 25, 6, 40, [40, 160]]),
};
