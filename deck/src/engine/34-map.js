// The minimap (ROUND8.md D54): the platform's floor seen from above, small, in a corner, on every
// step. The deck's own grounds in their own shapes and inks, left to right as in the 3D world:
// GitHub's page (folded corner), Spacelift's dial (double rim), Azure's footing (cut corners) with
// the Databricks yard standing on it, and, past a wall at the far end, production (other
// environments). On them, small: the config and runbook repos, the admin, service and foundation
// stacks, the provider's plug, the record (state), dev-shared, dev-data-science and the spare bay.
//
// The looks (the judges' fixes: a fog that is true, and that reads as fog):
//   not reached  the place is an empty outline (the story has not been there yet)
//   lit          the story has reached it: its own ground colour, its ink round the edge
//   pool         in the yard, each warehouse in Terraform's record stands in a pool of light: the
//                record remembers it, and the next plan reads it. A click that changes it (drift)
//                changes nothing here: nothing watches between runs; the next plan's ring finds it
//   fog          the rest of the yard: what is in no file and no record (scratch-test, a warehouse
//                made by clicking; a value a script set). No plan ever lifts it. A still, darker
//                ground with a stipple; what is in it shows only as a grey outline. It never drifts
// What is lit is never written in the scenes: it comes from the strip's model (Deck.strip.at()).
//
// A step says what moves on the map with one field, a list of beats played in order:
//
//   map: ["go service", "plan yard~change:analytics"]
//
//   go <place>     your change, the blue dot, rides the real route to it (config -> main -> admin
//                  stack -> service stack -> the bay; runbook -> service stack, never through the
//                  admin stack; plug -> the bay). From nowhere it drops in; "go none": it lands
//                  (fades into what it made)
//                  places: config main runbook admin service plug analytics none
//   plan <place>   a plan: a dashed ring over what it reads. The pools under it brighten (the plan
//                  reads the record, then each thing it points to); the fog stays. What it finds,
//                  after "~": add:<bay> change:<bay> (a dashed outline: planned), destroy:<bay> (red
//                  dashed), drift:<bay> (amber: differs from its file)
//                  places: yard analytics shared none      bays: shared analytics spare
//   fog <place>    a thing appears in the fog: (script) a value a script set, in no record
//                  places: script
//   ping <place>   the creature's mark where a mistake starts; "ping none": caught (a green check
//                  that fades). Two red rings grow round it only when a plan on the same step is what
//                  shows it: nothing on the platform raises the drift or an unrun merge
//                  places: runbook config analytics none
//   grow <place>   the warehouse's clusters: small pips grow by it, then shrink back (job.14)
//   reach prod     a faint dotted line from the runbook repo, through the dial, to production: every
//                  environment's next run takes the runbook repo's main. "~nochange" (job.12: the
//                  default keeps its plan at No changes) or "~unchecked" (merge.0: it goes out in
//                  whatever run comes next); the bigger map says which
//   "@0.3-0.6" after a beat: when in the step it plays (default: the beats share 0.2 to 0.8 in
//   order; a move's step plays them after its hold; a question's step after the pick)
//
// The map at a step is the sum of every step before it, in rail order (as the strip), plus the
// step's own beats as they land: a deep link, Back and Review a chapter always show the right map.
// Still pictures and reduced motion show each beat's end.
//
// Production is always drawn (D54: still, never changed in the story). ?prod=0 draws the map
// without it (one switch, if the user prefers it gone); ?map=0: the deck without the map.
//
// The page: a small button (#map): on a phone right of the goal rings, on a wide screen bottom
// right above the controls. In the course shell it opens the chapter planner. The planner links
// to the diagram (#mapbig), which opens directly in the plain export. M uses the same route.
// Deck.map.rects() gives it to UI.rects() as kind "map" (labels keep off it; tools/audit.mjs
// rule map-ui keeps it 6 px clear of the page's words, and of a cutscene's bars on a phone).

const D = Deck;
const MP = (D.map = { on: false });
const $ = (id) => (typeof document !== "undefined" ? document.getElementById(id) : null);
const esc = D.esc; // the one escaper (00-core.js): & < > " for text and attributes
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);

// ---- the grammar (build.mjs checks every step's map with Deck.map.parse) ----------------------
MP.PLACES = {
  go: ["config", "main", "runbook", "admin", "service", "plug", "analytics", "none"],
  plan: ["yard", "analytics", "shared", "none"],
  fog: ["script"],
  ping: ["runbook", "config", "analytics", "none"],
  grow: ["analytics"],
  reach: ["prod"],
};
MP.MARKS = { kinds: ["add", "change", "destroy", "drift"], bays: ["shared", "analytics", "spare"] };
MP.REACH = ["nochange", "unchecked"];
MP.parse = function (s) {
  if (typeof s !== "string") return { error: 'a map beat is a string, like "go service"' };
  const m = /^\s*([a-z]+)\s+([a-z]+)(?:~([a-z:,]+))?(?:@([0-9.]+)-([0-9.]+))?\s*$/.exec(s);
  if (!m) return { error: '"' + s + '" is not "<verb> <place>" (with ~marks and @from-to if needed)' };
  const verb = m[1], place = m[2];
  if (!MP.PLACES[verb]) return { error: 'unknown verb "' + verb + '": one of ' + Object.keys(MP.PLACES).join(", ") };
  if (!MP.PLACES[verb].includes(place)) return { error: '"' + verb + '" takes ' + MP.PLACES[verb].join(", ") + ', not "' + place + '"' };
  const out = { verb, place, marks: [], kind: null, from: null, to: null, src: s };
  if (verb === "reach") {
    if (!m[3] || !MP.REACH.includes(m[3])) return { error: '"reach prod" says what production\'s next run does: ~' + MP.REACH.join(" or ~") };
    out.kind = m[3];
  } else if (m[3]) {
    if (verb !== "plan" || place === "none") return { error: "only a plan carries marks (~kind:bay)" };
    for (const it of m[3].split(",")) {
      const [k, at] = it.split(":");
      if (!MP.MARKS.kinds.includes(k) || !MP.MARKS.bays.includes(at)) return { error: 'mark "' + it + '": kind ' + MP.MARKS.kinds.join("|") + ", bay " + MP.MARKS.bays.join("|") };
      out.marks.push({ kind: k, at });
    }
  }
  if (m[4] != null) {
    const a = parseFloat(m[4]), b = parseFloat(m[5]);
    if (!(a >= 0 && b <= 1 && a < b)) return { error: '"@' + m[4] + "-" + m[5] + '": from and to between 0 and 1, from before to' };
    out.from = a;
    out.to = b;
  }
  return out;
};

// ---- the drawing's numbers (viewBox units; 100 tall, 352 wide, 400 with production) ----------
const VB_H = 100, W_BASE = 352, W_PROD = 400;
const PT = {
  config: [32, 38], cmain: [32, 66], runbook: [56, 34], rmain: [56, 66], main: [86, 66],
  wrapper: [16, 30], module: [74, 28],
  admin: [116, 36], foundation: [134, 23], service: [144, 60], plug: [167, 54],
  cross: [190, 66], lshared: [212, 66], lanal: [246, 66], lspare: [278, 66],
  shared: [212, 42], analytics: [246, 42], spare: [278, 42], script: [216, 68], scratch: [286, 64],
  record: [322, 76], prod: [376, 50],
};
// the routes a change really takes (the dot never cuts across): a sub-path of one of these
const CHAINS = [
  ["config", "cmain", "rmain", "main", "admin", "service", "plug", "cross", "lshared", "lanal", "analytics"],
  ["runbook", "rmain", "main", "service"],
  ["plug", "cross", "lshared", "lanal", "analytics"],
];
function route(a, b) {
  let best = null;
  for (const c of CHAINS) {
    const i = c.indexOf(a), j = c.indexOf(b);
    if (i < 0 || j < 0 || i === j) continue;
    const r = i < j ? c.slice(i, j + 1) : c.slice(j, i + 1).reverse();
    if (!best || r.length < best.length) best = r;
  }
  return (best || [a, b]).map((k) => PT[k]);
}
function along(pts, t) {
  const seg = [];
  let len = 0;
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    seg.push(d);
    len += d;
  }
  let want = len * t;
  for (let i = 0; i < seg.length; i++) {
    if (want <= seg[i] || i === seg.length - 1) {
      const k = seg[i] ? Math.min(1, want / seg[i]) : 1;
      return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k];
    }
    want -= seg[i];
  }
  return pts[pts.length - 1];
}
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
// what Terraform's record holds (a plan reads these back; never the script's value, never scratch-test)
const RECORD = { shared: 1, analytics: 1 };
const AREA = { yard: ["shared", "analytics", "spare", "script", "scratch"], analytics: ["analytics"], shared: ["shared"] };
// where the creature's mark sits on each place: at its upper right, so your dot there still shows
const PING_AT = { runbook: [9, -10], config: [9, -10], analytics: [12, -9] };
// the plan's ring over each place it reads
const WARD = { yard: [242, 44, 64, 34], analytics: [246, 43, 25, 21], shared: [212, 43, 25, 21] };
// the places of the big map, with their line (a tap on a phone shows it under the map)
const NAMES = {
  config: ["__DECK_REPO_CONFIG_TITLE__", "what each environment has: your entry goes here"],
  runbook: ["__DECK_REPO_RUNBOOK_TITLE__", "reads each entry and hands it on: the code every environment runs"],
  admin: ["admin stack", "makes each stack and holds its settings; your team runs it"],
  service: ["service stack", "runs Terraform for __DECK_ENV_DEV__: plan, then apply"],
  record: ["the record", "Terraform's state, in Azure: what it made, and what the next plan reads back"],
  shared: ["dev-shared", "a warehouse in the record: the next plan reads it"],
  analytics: ["dev-data-science", "your warehouse, in the record: the next plan reads it, so a click that changes it is found"],
  scratch: ["scratch-test", "made by clicking: in no file and no record, so no plan ever sees it"],
  prod: ["UAT and prod", "each with its own files, stacks, record and workspace, on the same runbook code; nothing in this story runs there"],
};
// what production's line says, by the step's kind of runbook merge (D54; the engineer's fix for merge.0)
const REACH_SAY = {
  nochange: "its next run uses this code too: the default keeps its plan at <code>No changes</code>",
  unchecked: "its next run takes this merge too, unchecked, inside whatever change it carries",
};

// ---- what the map holds at every step --------------------------------------------------------
let table = null, spots = [], PROD = true, OFF = false;
const EMPTY = () => ({ dot: null, fog: {}, ping: null, caught: [] });
// (a plan is a moment: it is never folded in. The fog holds only what has no record, so no plan lifts it)
function fold(st, bt) {
  const n = { dot: st.dot, fog: Object.assign({}, st.fog), ping: st.ping, caught: st.caught.slice() };
  if (bt.verb === "go") n.dot = bt.place === "none" ? null : bt.place;
  else if (bt.verb === "fog") n.fog[bt.place] = true;
  else if (bt.verb === "ping") {
    if (bt.place === "none") {
      if (n.ping) n.caught.push(n.ping);
      n.ping = null;
    } else n.ping = bt.place;
  }
  return n;
}
function prepare() {
  table = Object.create(null);
  spots = [];
  const story = D.story || [];
  MP.on = !OFF && story.some((sc) => (sc.beats || []).some((b) => b && Array.isArray(b.map) && b.map.length));
  let cur = EMPTY();
  // what is lit: the parts the story's model has placed (as the strip), step by step
  let lit = {};
  for (const sc of story) {
    const rows = [];
    const adds = {};
    for (const e of Array.isArray(sc.model) ? sc.model : []) if (e && Number.isInteger(e.at)) adds[e.at] = (adds[e.at] || []).concat(e.add || []);
    sc.beats.forEach((b, i) => {
      const beats = (Array.isArray(b.map) ? b.map : []).map(MP.parse).filter((x) => !x.error);
      const kind = b.predict ? "predict" : b.doit ? "doit" : "plain";
      const at = b.doit && typeof b.doit.at === "number" ? b.doit.at : 0.4;
      const [a0, a1] = kind === "predict" ? [0.02, 0.95] : kind === "doit" ? [Math.min(0.85, at + 0.06), 0.92] : [0.2, 0.8];
      const free = beats.filter((x) => x.from == null);
      let k = 0;
      for (const bt of beats) {
        if (bt.from != null) (bt.a = bt.from), (bt.b = bt.to);
        else {
          const w = (a1 - a0) / free.length;
          bt.a = a0 + w * k;
          bt.b = a0 + w * (k + 1);
          k++;
        }
        if (bt.verb === "ping" && bt.place !== "none") spots.push({ place: bt.place, scene: sc.id, beat: i, optional: !!sc.optional });
      }
      const litBefore = lit;
      if (adds[i] && adds[i].length) {
        lit = Object.assign({}, lit);
        for (const id of adds[i]) lit[id] = true;
      }
      // loud: a plan on this step is what shows its mistake (the ping's rings); otherwise it lands quietly
      const loud = beats.some((x) => x.verb === "plan" && x.place !== "none");
      const row = { before: cur, beats, kind, loud, final: !!(b.card && b.card.kind === "final"), optional: !!sc.optional && sc.level !== "next", key: sc.id + "." + i, litBefore, litAfter: lit };
      for (const bt of beats) cur = fold(cur, bt);
      row.after = cur;
      rows.push(row);
    });
    table[sc.id] = rows;
  }
}

// the frame: what the map shows now (one object, filled again each frame)
function progress(row, sc, b) {
  const S = D.state;
  if (row.kind !== "predict") return S.p;
  const key = sc.id + "." + b;
  const picked = (S.picks && S.picks[key] != null) || (S.revealed && S.revealed[key]);
  if (!picked) return 0;
  if (S.still) return S.pickFor != null ? clamp01(S.pickFor / 2.2) : 1;
  const t0 = S.pickT && S.pickT[key];
  return t0 == null ? 1 : clamp01((S.t - t0) / 2.2);
}
function frameNow() {
  const cur = D.current && D.order && D.current();
  if (!cur || !table) return null;
  if (cur.act === "detail") return { hide: true };
  const rows = table[cur.id];
  if (!rows) return null;
  const bi = Math.max(0, Math.min(D.state.beat, rows.length - 1));
  const row = rows[bi];
  const q = progress(row, cur, bi);
  let s = row.before;
  const F = { key: row.key, row, dot: s.dot ? PT[s.dot].slice() : null, dotPlace: s.dot, dotA: 1, dotS: 1, ward: null, fog: Object.assign({}, s.fog), ping: s.ping, check: null, ticks: null, pips: 0, reach: null, moving: false };
  for (const bt of row.beats) {
    const t = clamp01((q - bt.a) / Math.max(1e-6, bt.b - bt.a));
    if (t <= 0) continue;
    if (bt.verb === "go") {
      const from = F.dotPlace, to = bt.place === "none" ? null : bt.place;
      if (t >= 1) {
        F.dotPlace = to;
        F.dot = to ? PT[to].slice() : null;
        F.dotA = 1;
        F.dotS = 1;
      } else {
        F.moving = true;
        if (!to) {
          // it lands: fades into what it made
          F.dot = from ? PT[from].slice() : null;
          F.dotA = 1 - ease(t);
          F.dotS = 1 - 0.4 * ease(t);
        } else if (!from) {
          // from nowhere: it drops in
          F.dot = PT[to].slice();
          F.dotA = ease(Math.min(1, t * 1.6));
          F.dotS = 1.9 - 0.9 * ease(t);
        } else {
          F.dot = along(route(from, to), ease(t));
          F.dotA = 1;
          F.dotS = 1;
        }
      }
    } else if (bt.verb === "plan") {
      F.ward = bt.place === "none" ? null : { place: bt.place, t, marks: bt.marks };
    } else if (bt.verb === "fog") {
      if (t >= 0.2) F.fog[bt.place] = true;
    } else if (bt.verb === "ping") {
      // fresh: it lands now (the first moments of its beat), not on arrival at a finished step
      if (bt.place === "none") {
        if (t >= 0.5 && F.ping) (F.check = F.ping), (F.ping = null), (F.checkFresh = t < 0.85);
      } else if (t >= 0.05) (F.ping = bt.place), (F.pingFresh = t < 0.5 && row.loud);
    } else if (bt.verb === "grow") {
      if (t < 1) F.pips = t;
    } else if (bt.verb === "reach") {
      if (t >= 0.2) F.reach = bt.kind;
    }
  }
  if (row.final) F.ticks = row.before.caught;
  // a step whose dot or plan moves lights its new places as its first beat starts (the dot never
  // rides through a dark place); a step with no beats lights them with the strip (2/3 of the step)
  F.parts = row.beats.length ? (q >= row.beats[0].a ? row.litAfter : row.litBefore) : null;
  return F;
}

// ---- drawing ----------------------------------------------------------------------------------
// each ground's own colours (00-core.js Deck.zones): its ink, its lit ground and its pool of light
const zoneVars = (z) => {
  const Z = (D.zones && D.zones[z]) || {};
  return "--ink:var(--z-" + z + "-ink);--gl:" + (Z.groundLit || "#26232f") + ";--pool:" + (Z.pool || "#cdc9de");
};
// a card (a repo): a page with a folded corner, w x h centred on (x, y)
const cardPath = (x, y, w, h) => {
  const l = x - w / 2, t = y - h / 2, c = Math.min(w, h) * 0.32;
  return "M" + l + "," + t + "H" + (l + w - c) + "L" + (l + w) + "," + (t + c) + "V" + (t + h) + "H" + l + "Z";
};
// a stack: a pile of three bars
const pile = (x, y, w) => [0, 1, 2].map((i) => '<rect x="' + (x - w / 2) + '" y="' + (y - 5 + i * 4.2) + '" width="' + w + '" height="3" rx="1"/>').join("");
const box = (x, y, w, h, cls, extra) => '<rect class="' + cls + '" x="' + (x - w / 2) + '" y="' + (y - h / 2) + '" width="' + w + '" height="' + h + '" rx="2.2"' + (extra || "") + "/>";
// a bay's corner brackets (the yard's painted bays)
const brackets = (x, y, w, h) => {
  const l = x - w / 2 - 3, t = y - h / 2 - 3, r = x + w / 2 + 3, b = y + h / 2 + 3, k = 4;
  return '<path d="M' + l + "," + (t + k) + "V" + t + "H" + (l + k) + "M" + (r - k) + "," + t + "H" + r + "V" + (t + k) + "M" + r + "," + (b - k) + "V" + b + "H" + (r - k) + "M" + (l + k) + "," + b + "H" + l + "V" + (b - k) + '"/>';
};
const CHECK = (x, y, s) => '<path d="M' + (x - 4.2 * s) + "," + (y + 0.2 * s) + "l" + 3 * s + "," + 3 * s + "l" + 5.6 * s + "," + -6.4 * s + '"/>';
let markSrc = null;
function creatureSrc() {
  if (markSrc !== null) return markSrc;
  try {
    const html = D.parts && D.parts.creatureMark ? D.parts.creatureMark(28) : "";
    const m = /src="([^"]+)"/.exec(html);
    markSrc = m ? m[1] : html && /^<svg/.test(html) ? "data:image/svg+xml;utf8," + encodeURIComponent(html.replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" ').replace(/xmlns="[^"]*" xmlns=/, "xmlns=")) : "";
  } catch (e) {
    markSrc = "";
  }
  return markSrc;
}

const ROAD = ["config", "cmain", "rmain", "main", "admin", "service", "plug", "cross", "lshared", "lanal", "analytics"];
const pts = (list) => list.map((k) => PT[k].join(",")).join(" ");
// production's line: down from the runbook repo, along main, through the dial (production's own
// stacks run there too), then along the floor's front edge to production's footing
const REACH_D = "M56,46V66H86L113,72Q132,98 151,72L170,97H376V74"; // (D85: passes under the square plate)

// one drawing of the map. big: the dialog's (never the phone's red dot)
function makeInst(big) {
  const P = big ? "mb" : "ms";
  const u = (id) => "url(#" + P + "-" + id + ")";
  const [yl, yt, yw, yh] = [184, 14, 118, 64]; // the yard
  const bays = ["shared", "analytics", "spare"];
  const svg =
    '<svg class="mp-svg" viewBox="0 0 ' + W_PROD + " " + VB_H + '" preserveAspectRatio="xMinYMid meet" aria-hidden="true" focusable="false" style="' + zoneVars("databricks") + '">' +
    "<defs>" +
    // the pool: the yard's own pool colour, soft-edged (the lit ground shows through the fog's hole)
    '<radialGradient id="' + P + '-pool"><stop offset="0" style="stop-color:var(--pool);stop-opacity:.5"/><stop offset=".55" style="stop-color:var(--pool);stop-opacity:.2"/><stop offset="1" style="stop-color:var(--pool);stop-opacity:0"/></radialGradient>' +
    '<pattern id="' + P + '-stip" width="3.4" height="3.4" patternUnits="userSpaceOnUse"><circle class="mp-stip" cx="1.7" cy="1.7" r=".62"/></pattern>' +
    '<pattern id="' + P + '-hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line class="mp-hatch" x1="0" y1="0" x2="0" y2="5"/></pattern>' +
    // the fog's soft holes: black in the middle (no fog), fading to none at the edge (a soft edge, no filter)
    '<radialGradient id="' + P + '-hole"><stop offset="0" stop-color="#000" stop-opacity="1"/><stop offset=".6" stop-color="#000" stop-opacity=".95"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>' +
    '<mask id="' + P + '-fog" maskUnits="userSpaceOnUse" x="0" y="0" width="' + W_PROD + '" height="' + VB_H + '"><rect x="0" y="0" width="' + W_PROD + '" height="' + VB_H + '" fill="#fff"/>' +
    ["shared", "analytics"].map((k) => '<ellipse class="mp-hole" data-k="' + k + '" cx="' + PT[k][0] + '" cy="' + PT[k][1] + '" rx="25" ry="21" fill="' + u("hole") + '"/>').join("") + "</mask>" +
    '<clipPath id="' + P + '-yard"><rect x="' + yl + '" y="' + yt + '" width="' + yw + '" height="' + yh + '" rx="9"/></clipPath>' +
    "</defs>" +
    // the grounds
    '<g class="mp-z" data-z="github" style="' + zoneVars("github") + '"><path class="mp-ground" d="M6,12H72L86,26V88H6Z"/><path class="mp-fold" d="M72,12V26H86"/></g>' +
    '<g class="mp-z" data-z="spacelift" style="' + zoneVars("spacelift") + '"><rect class="mp-ground" x="99" y="17" width="66" height="66" rx="4"/><rect class="mp-rim" x="104.5" y="22.5" width="55" height="55" rx="3"/></g>' +
    '<g class="mp-z" data-z="azure" style="' + zoneVars("azure") + '"><path class="mp-ground" d="M184,6H336L344,14V86L336,94H184L176,86V14Z"/><path class="mp-hatchfill" d="M184,6H336L344,14V86L336,94H184L176,86V14Z" fill="' + u("hatch") + '"/></g>' +
    '<g class="mp-z" data-z="databricks" style="' + zoneVars("databricks") + '"><rect class="mp-ground yard" x="' + yl + '" y="' + yt + '" width="' + yw + '" height="' + yh + '" rx="9"/>' +
    // the pools of light (in the record: what the next plan reads), under the fog's soft holes
    '<g clip-path="' + u("yard") + '">' + ["shared", "analytics"].map((k) => '<ellipse class="mp-pool" data-k="' + k + '" cx="' + PT[k][0] + '" cy="' + PT[k][1] + '" rx="27" ry="23" fill="' + u("pool") + '"/>').join("") + "</g>" +
    // the fog over the yard: a still, darker ground and a stipple, with the pools cut out softly
    '<g class="mp-fog" clip-path="' + u("yard") + '" mask="' + u("fog") + '"><rect class="mp-veil" x="' + yl + '" y="' + yt + '" width="' + yw + '" height="' + yh + '"/><rect x="' + yl + '" y="' + yt + '" width="' + yw + '" height="' + yh + '" fill="' + u("stip") + '"/></g>' +
    '<rect class="mp-rim" x="' + (yl + 3.5) + '" y="' + (yt + 3.5) + '" width="' + (yw - 7) + '" height="' + (yh - 7) + '" rx="6"/>' +
    '<g class="mp-bays">' + bays.map((k) => brackets(PT[k][0], PT[k][1], 22, 16)).join("") + "</g></g>" +
    // production (D54): past a solid wall, its own footing and a yard of its own, empty and still
    '<g class="mp-prod" style="' + zoneVars("databricks") + '"><path class="mp-wall" d="M349,8V92"/>' +
    '<path class="mp-pfoot" d="M359,26H393L398,31V69L393,74H359L354,69V31Z"/><rect class="mp-pyard" x="359" y="33" width="34" height="34" rx="5"/></g>' +
    // the road (path.1: the way a change goes, faint)
    '<polyline class="mp-road" points="' + pts(ROAD) + '"/><polyline class="mp-road rb" points="' + pts(["runbook", "rmain"]) + '"/>' +
    // the things
    '<g class="mp-i" data-i="wrapper"><path d="' + cardPath(PT.wrapper[0], PT.wrapper[1], 11, 14) + '"/></g>' +
    '<g class="mp-i" data-i="module"><path d="' + cardPath(PT.module[0], PT.module[1], 11, 14) + '"/></g>' +
    '<g class="mp-i" data-i="main"><path class="mp-main" d="M' + PT.cmain[0] + "," + PT.main[1] + "H" + (PT.main[0] - 1) + '"/></g>' +
    '<g class="mp-i" data-i="config"><path d="' + cardPath(PT.config[0], PT.config[1], 18, 22) + '"/><path class="mp-lines" d="M' + (PT.config[0] - 5) + "," + (PT.config[1] - 2) + "h9M" + (PT.config[0] - 5) + "," + (PT.config[1] + 2) + "h10M" + (PT.config[0] - 5) + "," + (PT.config[1] + 6) + 'h7"/></g>' +
    '<g class="mp-i" data-i="runbook"><path d="' + cardPath(PT.runbook[0], PT.runbook[1], 18, 22) + '"/><path class="mp-lines" d="M' + (PT.runbook[0] - 2) + "," + (PT.runbook[1] - 5) + "q-3,0 -3,3v1.6q0,1.4 -1.6,1.4q1.6,0 1.6,1.4v1.6q0,3 3,3M" + (PT.runbook[0] + 3) + "," + (PT.runbook[1] - 5) + "q3,0 3,3v1.6q0,1.4 1.6,1.4q-1.6,0 -1.6,1.4v1.6q0,3 -3,3" + '"/></g>' +
    '<g class="mp-i pile" data-i="foundation">' + pile(PT.foundation[0], PT.foundation[1], 13) + "</g>" +
    '<g class="mp-i pile" data-i="admin">' + pile(PT.admin[0], PT.admin[1], 17) + "</g>" +
    '<g class="mp-i pile" data-i="service">' + pile(PT.service[0], PT.service[1], 17) + "</g>" +
    '<g class="mp-i" data-i="plug"><rect x="' + (PT.plug[0] - 3) + '" y="' + (PT.plug[1] - 6) + '" width="6" height="12" rx="1.5"/></g>' +
    '<g class="mp-i" data-i="record"><path d="' + cardPath(PT.record[0], PT.record[1], 13, 15) + '"/><path class="mp-lines" d="M' + (PT.record[0] - 3.5) + "," + (PT.record[1] - 1) + "h6M" + (PT.record[0] - 3.5) + "," + (PT.record[1] + 2.5) + 'h5"/></g>' +
    '<g class="mp-i wh" data-i="shared">' + box(PT.shared[0], PT.shared[1], 22, 16, "mp-wh") + "</g>" +
    '<g class="mp-i wh" data-i="analytics">' + box(PT.analytics[0], PT.analytics[1], 22, 16, "mp-wh") + box(PT.analytics[0], PT.analytics[1], 9, 6, "mp-core") + "</g>" +
    // the arch (Go deeper: where the provider's calls cross into Databricks)
    '<path class="mp-arch" d="M' + (yl - 2) + ",74V60q0,-7 7,-7q7,0 7,7V74" + '"/>' +
    // in the fog, grey outlines only: a value a script set (deep.6), and scratch-test, a warehouse
    // made by clicking (the same shape as the others: it is a warehouse, just one no plan sees)
    '<g class="mp-ghost" data-k="script"><path d="M' + PT.script[0] + "," + (PT.script[1] - 6) + "l6,6l-6,6l-6,-6z" + '"/></g>' +
    '<g class="mp-ghost scratch" data-k="scratch">' + box(PT.scratch[0], PT.scratch[1], 20, 14, "") + "</g>" +
    // what a plan finds: planned (dashed), destroy (red dashed), drift (amber)
    '<g class="mp-marks">' + bays.map((k) => '<rect class="mp-mark" data-k="' + k + '" x="' + (PT[k][0] - 14) + '" y="' + (PT[k][1] - 11) + '" width="28" height="22" rx="3.5"/>').join("") + "</g>" +
    // the plan's ring over what it reads
    '<ellipse class="mp-ward" cx="0" cy="0" rx="10" ry="10" pathLength="100"/>' +
    // production's line at a runbook merge (dotted: dashed means planned in this deck)
    '<path class="mp-reach" d="' + REACH_D + '"/>' +
    // cluster pips (job.14)
    '<g class="mp-pips">' + [0, 1, 2].map((i) => '<circle data-n="' + i + '" cx="' + (PT.analytics[0] - 7 + i * 7) + '" cy="' + (PT.analytics[1] - 15) + '" r="2.4"/>').join("") + "</g>" +
    // your change
    (big ? '<g class="mp-dot"><circle class="halo" r="8.5"/><circle class="core" r="5.2"/></g>' : '<g class="mp-dot"><circle class="halo" r="13"/><circle class="core" r="8"/></g>') +
    // the ping, its check, and the final card's ticks
    '<g class="mp-ping"><g class="mp-rings"><circle class="r1" r="24"/><circle class="r2" r="24"/></g>' +
    '<circle class="mp-pm" r="8.5"/>' + '<image class="mp-cm" x="-11" y="-11" width="22" height="22" href=""/>' + "</g>" +
    '<g class="mp-check">' + CHECK(0, 0, 1.6) + "</g>" +
    '<g class="mp-ticks">' + [0, 1, 2].map((i) => '<g class="mp-tick" data-n="' + i + '"><circle r="7.5"/>' + CHECK(0, 0, 0.9) + "</g>").join("") + "</g>" +
    "</svg>";
  const el = document.createElement("div");
  el.className = "mp" + (big ? " big" : " small");
  el.innerHTML = svg;
  const q = (s) => el.querySelector(s), qa = (s) => [...el.querySelectorAll(s)];
  return {
    big,
    el,
    svg: q("svg"),
    zones: Object.fromEntries(qa(".mp-z").map((n) => [n.dataset.z, n])),
    icons: Object.fromEntries(qa(".mp-i").map((n) => [n.dataset.i, n])),
    pools: Object.fromEntries(qa(".mp-pool").map((n) => [n.dataset.k, n])),
    holes: Object.fromEntries(qa(".mp-hole").map((n) => [n.dataset.k, n])),
    ghosts: Object.fromEntries(qa(".mp-ghost").map((n) => [n.dataset.k, n])),
    marks: Object.fromEntries(qa(".mp-mark").map((n) => [n.dataset.k, n])),
    ward: q(".mp-ward"),
    dot: q(".mp-dot"),
    ping: q(".mp-ping"),
    rings: q(".mp-rings"),
    pm: q(".mp-pm"),
    cm: q(".mp-cm"),
    check: q(".mp-check"),
    ticks: qa(".mp-tick"),
    pips: qa(".mp-pips circle"),
    pipsG: q(".mp-pips"),
    road: qa(".mp-road"),
    arch: q(".mp-arch"),
    prod: q(".mp-prod"),
    reach: q(".mp-reach"),
    fog: q(".mp-fog"),
    cache: new Map(),
    step: "",
    pingKey: "",
    checkKey: "",
  };
}
// set an attribute or a class only when it changes (paint() runs every frame)
function att(inst, n, k, v) {
  let c = inst.cache.get(n);
  if (!c) inst.cache.set(n, (c = {}));
  if (c[k] === v) return;
  c[k] = v;
  if (k.startsWith(".")) n.classList.toggle(k.slice(1), !!v);
  else if (k.startsWith("--")) n.style.setProperty(k, v);
  else if (v == null) n.removeAttribute(k);
  else n.setAttribute(k, v);
}

const LIT = {
  github: ["config", "code", "wrapper", "module", "pr"],
  spacelift: ["terraform", "admin", "stack", "provider", "you"],
  azure: ["state"],
  databricks: ["workspace", "warehouse"],
};
// which part of the strip's model lights which thing on the map
const ICON_PART = { config: "config", runbook: "code", wrapper: "wrapper", module: "module", main: "config", admin: "admin", service: "stack", foundation: "stack", plug: "provider", record: "state", shared: "workspace", analytics: "warehouse" };

function paint(inst, F, parts) {
  const phone = isPhone();
  const W = PROD ? W_PROD : W_BASE;
  att(inst, inst.svg, "viewBox", "0 0 " + W + " " + VB_H);
  att(inst, inst.el, "--mw", String(W / VB_H));
  const lit = {};
  for (const z in LIT) lit[z] = LIT[z].some((p) => parts[p]);
  for (const z in inst.zones) att(inst, inst.zones[z], ".on", lit[z]);
  att(inst, inst.svg, ".deep", !!F.row.optional);
  // the things: hidden until their part is placed
  for (const k in inst.icons) att(inst, inst.icons[k], ".on", !!parts[ICON_PART[k]]);
  for (const n of inst.road) att(inst, n, ".on", !!parts.workspace);
  att(inst, inst.arch, ".on", !!F.row.optional);
  // the pools: each warehouse in the record, remembered between runs; a plan's ring reads it (brighter)
  const wardOn = F.ward && F.ward.t >= 0.25;
  for (const k of ["shared", "analytics"]) {
    const have = k === "shared" ? !!parts.workspace : !!parts.warehouse;
    const read = have && wardOn && AREA[F.ward.place].includes(k) && RECORD[k];
    att(inst, inst.pools[k], "class", "mp-pool" + (have ? " on" : "") + (read ? " read" : ""));
    att(inst, inst.holes[k], "class", "mp-hole" + (have ? " open" : ""));
  }
  att(inst, inst.fog, ".on", !!parts.workspace);
  att(inst, inst.ghosts.script, ".on", !!F.fog.script);
  att(inst, inst.ghosts.scratch, ".on", !!parts.workspace);
  // the plan's ring and what it finds
  const w = F.ward;
  att(inst, inst.ward, ".on", !!w);
  att(inst, inst.ward, ".held", !!(w && w.t >= 0.6));
  if (w) {
    const r = WARD[w.place];
    att(inst, inst.ward, "cx", r[0]);
    att(inst, inst.ward, "cy", r[1]);
    att(inst, inst.ward, "rx", r[2]);
    att(inst, inst.ward, "ry", r[3]);
  }
  for (const k in inst.marks) {
    const m = w && w.t >= 0.5 ? w.marks.find((x) => x.at === k) : null;
    att(inst, inst.marks[k], "class", "mp-mark" + (m ? " on " + m.kind : ""));
  }
  // production, and its line at a runbook merge
  att(inst, inst.prod, ".on", PROD);
  att(inst, inst.reach, ".on", PROD && !!F.reach);
  // pips
  att(inst, inst.pipsG, ".on", F.pips > 0);
  if (F.pips > 0) {
    const g = Math.sin(Math.PI * F.pips);
    inst.pips.forEach((c, i) => att(inst, c, "opacity", i === 1 ? "1" : (Math.round(g * 100) / 100).toString()));
  }
  // the dot
  att(inst, inst.dot, ".on", !!F.dot);
  if (F.dot) {
    att(inst, inst.dot, "transform", "translate(" + F.dot[0].toFixed(1) + " " + F.dot[1].toFixed(1) + ") scale(" + F.dotS.toFixed(2) + ")");
    att(inst, inst.dot, "opacity", F.dotA.toFixed(2));
  }
  // the ping: rings only when a plan shows it while you watch (never on arrival at a finished step,
  // never with reduced motion); the check fades only when it is caught while you watch
  const S = D.state, quiet = S.still || S.reduced;
  const unlive = () => inst.rings.classList.contains("live") && inst.rings.classList.remove("live");
  if (inst.step !== F.key) {
    inst.step = F.key;
    inst.pingKey = "";
    inst.checkKey = "";
    unlive();
  }
  att(inst, inst.ping, ".on", !!F.ping);
  if (F.ping) {
    const p = PT[F.ping], o = PING_AT[F.ping] || [0, 0];
    att(inst, inst.ping, "transform", "translate(" + (p[0] + o[0]) + " " + (p[1] + o[1]) + ")");
    const creature = (inst.big || !phone) && creatureSrc();
    att(inst, inst.ping, ".creature", !!creature);
    if (creature) att(inst, inst.cm, "href", creature);
    const k = F.key + F.ping;
    if (k !== inst.pingKey) {
      inst.pingKey = k;
      unlive();
      if (!quiet && F.pingFresh) {
        void inst.rings.getBoundingClientRect();
        inst.rings.classList.add("live");
      }
    }
  } else (inst.pingKey = ""), unlive();
  att(inst, inst.check, ".on", !!F.check);
  if (F.check) {
    const p = PT[F.check], o = PING_AT[F.check] || [0, 0];
    att(inst, inst.check, "transform", "translate(" + (p[0] + o[0]) + " " + (p[1] + o[1]) + ")");
    const k = F.key + F.check;
    if (k !== inst.checkKey) (inst.checkKey = k), (inst.checkFade = !quiet && !!F.checkFresh);
    att(inst, inst.check, ".fade", inst.checkFade);
  } else inst.checkKey = "";
  // the final card: a small green tick where each mistake was caught
  inst.ticks.forEach((t, i) => {
    const at = F.ticks && F.ticks[i];
    att(inst, t, ".on", !!at);
    if (at) att(inst, t, "transform", "translate(" + PT[at][0] + " " + (PT[at][1] + 13) + ")");
  });
}

// ---- the page ---------------------------------------------------------------------------------
const isPhone = () => (D.world && D.world.NARROW_MAX ? !!D.world.narrow : window.innerWidth <= 760);
const isShort = () => !isPhone() && window.innerHeight < 500;
let small = null, bigI = null, btn = null, dlg = null, built = false, last = null, lastSay = "";
const NOW = { hidden: true };

function readSwitches() {
  try {
    const qs = new URLSearchParams(location.search);
    OFF = qs.get("map") === "0";
    PROD = qs.get("prod") !== "0";
  } catch (e) {}
}

function build() {
  readSwitches();
  prepare();
  if (!MP.on) return false;
  const hud = $("hud");
  btn = $("map");
  if (!btn && hud) {
    btn = document.createElement("button");
    btn.id = "map";
    btn.type = "button";
    hud.appendChild(btn);
  }
  if (!btn) return false;
  btn.hidden = true;
  small = makeInst(false);
  // a small, still mark at its corner: it opens (the newcomer's "nothing shows it can be tapped")
  const cue = document.createElement("i");
  cue.className = "mp-open";
  cue.setAttribute("aria-hidden", "true");
  cue.innerHTML = '<svg viewBox="0 0 10 10"><path d="M5.6 1.4H8.6V4.4M8.6 1.4L5.4 4.6"/></svg>';
  btn.replaceChildren(small.el, cue);
  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    MP.openBig();
  });
  // the bigger map
  dlg = $("mapbig");
  if (!dlg) {
    dlg = document.createElement("div");
    dlg.id = "mapbig";
    dlg.setAttribute("role", "dialog");
    dlg.setAttribute("aria-label", "Map");
    dlg.hidden = true;
    document.body.appendChild(dlg);
  }
  bigI = makeInst(true);
  dlg.innerHTML =
    '<div class="mb-in"><header><h2>Map</h2><button type="button" class="mb-x">Close</button></header>' +
    '<div class="mb-map"><div class="mb-svg"></div><div class="mb-labels"></div><div class="mb-zones" aria-hidden="true"></div></div>' +
    '<p class="mb-say" aria-live="polite"></p>' +
    '<section class="mb-ch"><h3>Jump to a chapter</h3><ol class="mb-rows"></ol></section>' +
    '<section class="mb-key"><h3>What you see</h3><ul class="mb-legend"></ul></section>' +
    "</div>";
  dlg.querySelector(".mb-svg").appendChild(bigI.el);
  dlg.addEventListener("click", (e) => {
    const t = e.target;
    if (t === dlg || t.closest(".mb-x")) return void MP.closeBig();
    const j = t.closest("[data-go]");
    if (j) {
      const [sc, b] = j.dataset.go.split(".");
      MP.closeBig(true);
      D.nav.goto(sc, parseInt(b, 10) || 0);
      return;
    }
    const pl = t.closest("[data-place]");
    if (pl) sayPlace(pl.dataset.place);
  });
  dlg.addEventListener("keydown", (e) => {
    if (e.key === "Escape" || e.key === "m" || e.key === "M") {
      e.preventDefault();
      e.stopPropagation();
      MP.closeBig();
    } else if (e.key === "Tab") {
      // the keyboard stays in the dialog
      const f = [...dlg.querySelectorAll("button")].filter((b) => b.getClientRects().length);
      if (!f.length) return;
      const i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) (f[f.length - 1].focus(), e.preventDefault());
      else if (!e.shiftKey && i === f.length - 1) (f[0].focus(), e.preventDefault());
    }
  });
  window.addEventListener("resize", () => {
    if (small) small.cache.clear();
    MP.tick(true);
  });
  document.body.classList.add("has-map");
  return true;
}
// the legend: each look drawn as the map draws it, and one line each that agrees with every step
// (the newcomer's and the engineer's fix: a drifted warehouse stays lit; fog is only what has no record)
function legendHtml() {
  const g = (inner) => '<svg viewBox="0 0 30 20" width="30" height="20" aria-hidden="true" style="' + zoneVars("databricks") + '">' + inner + "</svg>";
  const dots = (x0, x1, y0, y1) => {
    let s = "";
    for (let x = x0; x <= x1; x += 3.4) for (let y = y0; y <= y1; y += 3.4) s += '<circle class="lg-stip" cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r=".7"/>';
    return s;
  };
  const fogPatch = '<rect x="1" y="1" width="28" height="18" rx="3" class="lg-fog"/>' + dots(3.5, 27, 3.5, 17);
  const rows = [
    [g('<circle cx="15" cy="10" r="8" class="lg-halo"/><circle cx="15" cy="10" r="5" class="lg-dot"/>'), "blue dot: your change, where it is now"],
    [g('<rect x="2" y="2" width="26" height="16" rx="3" class="lg-out"/>'), "outline: a place the story hasn't reached yet"],
    [g('<rect x="2" y="2" width="26" height="16" rx="3" class="lg-lit"/>'), "lit: a place the story has reached, in its own colour"],
    [g(fogPatch + '<ellipse cx="15" cy="10" rx="10" ry="8" class="lg-pool"/><rect x="10" y="7" width="10" height="6" rx="1.2" class="lg-wh"/>'), "pool of light: in Terraform's record, so the next plan reads it, even after a click changed it"],
    [g(fogPatch + '<rect x="10" y="6.5" width="10" height="7" rx="1.2" class="lg-ghost"/>'), "fog: in no file and no record, so no plan ever sees it (a warehouse made by clicking)"],
    [g('<ellipse cx="15" cy="10" rx="13" ry="8" class="lg-ward"/>'), "dashed ring: a plan reading each real thing in the record; what it finds shows on the thing: amber differs from its file, dashed is planned, red dashed is to be destroyed"],
    [g('<circle cx="15" cy="10" r="6" class="lg-ping"/>'), "red mark: a mistake, marked here for you (nothing on the platform raises it); green once it's caught"],
  ];
  return rows.map((r) => '<li><span class="k">' + r[0] + "</span><span>" + esc(r[1]) + "</span></li>").join("");
}
// the chapters and the three mistakes, each a jump
function fillBig() {
  if (!dlg) return;
  const ol = dlg.querySelector(".mb-rows");
  const story = D.story || [];
  const gl = D.goalList ? D.goalList(story) : null;
  const steps = D.stepList ? D.stepList(story) : [];
  const rows = [];
  const WHY = { failed: "a failed run", manual: "drift", undo: "an undo", rename: "the rename" };
  const mistakes = Object.keys(WHY).map((id) => steps.find((s) => s.scene === id)).filter(Boolean);
  if (gl)
    for (const ch of gl.chapters) {
      const first = steps[ch.from];
      if (!first) continue;
      if (ch.n === "optional") {
        if (!(D.ui && D.ui.isReached && D.stations[D.byId[first.scene].station] && D.ui.isReached(D.stations[D.byId[first.scene].station]))) continue;
        rows.push('<li><button type="button" data-go="' + first.scene + "." + first.beat + '"><b>+</b><span>' + esc(ch.title || "Go deeper") + "</span></button></li>");
      } else if (ch.n >= 1 && ch.n <= gl.goals.length) {
        const sub = ch.n === gl.goals.length && mistakes.length ? '<span class="mb-sub">' + mistakes.map((m) => '<button type="button" data-go="' + m.scene + "." + m.beat + '"><i class="pm" aria-hidden="true"></i>' + esc(WHY[m.scene]) + "</button>").join("") + "</span>" : "";
        rows.push('<li><button type="button" data-go="' + first.scene + "." + first.beat + '"><b>' + ch.n + "</b><span>" + esc(ch.title || gl.goals[ch.n - 1].short) + "</span></button>" + sub + "</li>");
      }
    }
  ol.innerHTML = rows.join("");
  dlg.querySelector(".mb-legend").innerHTML = legendHtml();
  const W = PROD ? W_PROD : W_BASE;
  const pc = (x, y) => "left:" + ((x / W) * 100).toFixed(2) + "%;top:" + ((y / VB_H) * 100).toFixed(2) + "%";
  // the places: a tap target on each (a phone says its name and line under the map); on a wide
  // screen each also carries its name, placed so no two names meet and none sits on a mark
  // (the two warehouses' names on two lines; scratch-test's under the yard, off its edge)
  const show = ["config", "runbook", "admin", "service", "record", "shared", "analytics", "scratch"].concat(PROD ? ["prod"] : []);
  const LAB = { config: [32, 53, 0], runbook: [56, 21, 1], admin: [116, 46, 0], service: [146, 70, 0], record: [322, 66, 1], shared: [212, 55, 0], analytics: [246, 64, 0], scratch: [286, 82, 0] };
  dlg.querySelector(".mb-labels").style.aspectRatio = String(W / VB_H);
  dlg.querySelector(".mb-labels").innerHTML =
    show.map((k) => '<button type="button" class="mb-pl" data-place="' + k + '" style="' + pc(PT[k][0], PT[k][1]) + '" aria-label="' + esc(NAMES[k][0]) + '"></button>').join("") +
    show.filter((k) => LAB[k]).map((k) => '<span class="mb-nm' + (LAB[k][2] ? " up" : "") + '" data-k="' + k + '" aria-hidden="true" style="' + pc(LAB[k][0], LAB[k][1]) + '">' + esc(NAMES[k][0]) + "</span>").join("");
  // the grounds' own names, always, on a phone too (the newcomer's fix): under the drawing
  const zx = (x) => ((x / W) * 100).toFixed(2) + "%";
  const Z = [["GitHub", 46, "c"], ["Spacelift", 132, "c"], ["Databricks<br>on Azure", 186, "l"]].concat(PROD ? [['UAT<br class="ph"> and prod', W - 2, "r"]] : []);
  dlg.querySelector(".mb-zones").innerHTML = Z.map(([t, x, a]) => '<span class="mb-zn ' + a + '" style="left:' + zx(x) + '">' + t + "</span>").join("");
}
function sayPlace(k) {
  const p = dlg && dlg.querySelector(".mb-say");
  if (!p || !NAMES[k]) return;
  p.innerHTML = "<b>" + esc(NAMES[k][0]) + "</b> · " + esc(NAMES[k][1]);
}
// one line: where your change is and what the step shows (the small map's label)
function sayState(F, parts) {
  if (!F) return "";
  const where = { config: "in the __DECK_REPO_CONFIG_TITLE__", main: "merged, on __DECK_BRANCH__", runbook: "in the __DECK_REPO_RUNBOOK_TITLE__", admin: "at the admin stack", service: "at the service stack", plug: "at the provider", analytics: "in dev-data-science" };
  const bits = [];
  if (F.dotPlace) bits.push("your change is " + (where[F.dotPlace] || F.dotPlace));
  if (F.ward) bits.push("a plan reads " + (F.ward.place === "yard" ? "the warehouses" : F.ward.place === "analytics" ? "dev-data-science" : "dev-shared"));
  if (F.ping === "analytics" && !F.ward) bits.push("dev-data-science was changed outside Terraform; nothing has noticed yet");
  else if (F.ping) bits.push("a mistake is marked at " + (F.ping === "analytics" ? "dev-data-science" : F.ping === "config" ? "the __DECK_REPO_CONFIG_TITLE__" : "the __DECK_REPO_RUNBOOK_TITLE__"));
  if (F.check) bits.push("the mistake is caught");
  if (F.reach) bits.push("UAT's and prod's next runs take this merge too");
  if (!bits.length) bits.push(parts.workspace ? "the places the story has reached are lit" : "nothing reached yet");
  return "Map of the platform: " + bits.join("; ");
}

MP.onShow = function () {
  if (!built) {
    built = true;
    if (!build()) MP.on = false;
  }
  // (UI.show runs before the step's progress is set back to its start: the map is drawn on the
  // next frame, so it never shows the step's end for one frame)
  if (MP.on) forceNext = true;
};
// once a frame, before the labels are laid out (10-kit.js, beside the strip's tick)
let forceNext = false;
MP.tick = function (force) {
  if (!MP.on || !small || !btn) return;
  if (forceNext) (force = true), (forceNext = false);
  const F = frameNow();
  const ringsRow = document.querySelector("#platform > .strip");
  const ringsOff = !ringsRow || ringsRow.classList.contains("rings-off") || ($("platform") && $("platform").hidden && isPhone());
  const drawer = D.strip && D.strip.drawerOpen && D.strip.drawerOpen();
  const hide = !F || F.hide || isShort() || ringsOff || drawer || document.body.classList.contains("bare") || cardClash(F);
  if (hide !== NOW.hidden || force) {
    NOW.hidden = hide;
    btn.hidden = hide;
    if (D.kit && D.kit._labelsDirty) D.kit._labelsDirty();
  }
  if (hide && (dlg.hidden || !F?.row)) return;
  if (!hide) fitPhone(F);
  const parts = F.parts || (D.strip && D.strip.at && D.strip.at().parts) || {};
  if (!hide) paint(small, F, parts);
  if (!dlg.hidden) {
    paint(bigI, F, parts);
    // a name gives way where the creature's mark stands now: it moves aside, it is never dimmed under it
    for (const n of dlg.querySelectorAll(".mb-nm")) n.classList.toggle("aside", n.dataset.k === F.ping);
  }
  const say = sayState(F, parts);
  if (say !== lastSay) {
    lastSay = say;
    btn.setAttribute("aria-label", D.chapters?.enabled() ? "Map. Open your chapters and saved step" : say + ". Open the bigger map");
  }
  last = F;
};
// a wide screen: a card (a chapter's, the final one) in a small window can reach the map's corner;
// then the map gives way for that step (where it would stand is worked out, never drawn first)
let clashKey = "", clashN = 0, clash = false;
function cardClash(F) {
  if (!F || F.hide || isPhone()) return false;
  const k = F.key + "|" + window.innerWidth + "x" + window.innerHeight;
  if (k !== clashKey) (clashKey = k), (clashN = 0), (clash = false);
  if (clashN++ > 24) return clash;
  const card = document.querySelector("#card:not([hidden]) .cd-in");
  if (!card) return (clash = false);
  const c = card.getBoundingClientRect(), W = window.innerWidth, H = window.innerHeight;
  const h = Math.min(80, Math.max(64, W * 0.046875)), w = (h * (PROD ? W_PROD : W_BASE)) / VB_H;
  const r = W - 24, b = H - 72, g = 6;
  clash = c.right > r - w - g && c.left < r + g && c.bottom > b - h - g && c.top < b + g;
  return clash;
}
// a phone: the map is 36px tall in the rings' row, unless a step's words rise into that row (a long
// headline lifts them): then it is shorter, never closer than 6px to them (min 26px). Measured for
// the first frames of each step (the headline is fitted after the step is shown), then left alone:
// nothing moves inside a step.
const NEAR = ["headline", "caption", "choice", "screen", "board", "note", "callout"];
let fitKey = "", fitN = 0, fitH = 0;
function fitPhone(F) {
  if (!isPhone()) {
    if (fitH) (btn.style.height = ""), (fitH = 0);
    return;
  }
  const k = F.key + "|" + window.innerWidth + "x" + window.innerHeight;
  if (k !== fitKey) (fitKey = k), (fitN = 0);
  if (fitN++ > 24 || !D.ui || !D.ui.rects) return;
  const FULL = 36, GAP = 6;
  const top = parseFloat(getComputedStyle(btn).top) || 47;
  const right = window.innerWidth - (parseFloat(getComputedStyle(btn).right) || 16);
  const left = right - (FULL * (PROD ? W_PROD : W_BASE)) / VB_H;
  let room = FULL;
  for (const u of D.ui.rects())
    if (NEAR.includes(u.kind)) for (const ln of u.lines) if (ln.r > left - GAP && ln.l < right + GAP && ln.b > top && ln.t < top + FULL + GAP) room = Math.min(room, ln.t - GAP - top);
  const h = Math.max(26, Math.floor(room));
  if (h !== fitH) {
    fitH = h;
    btn.style.height = h === FULL ? "" : h + "px";
    if (D.kit && D.kit._labelsDirty) D.kit._labelsDirty();
  }
}
MP.openBig = function (diagram = false) {
  if (!diagram && D.chapters?.enabled()) return D.chapters.open();
  if (!dlg || !MP.on) return;
  fillBig();
  dlg.hidden = false;
  document.body.classList.add("map-open");
  D.state.paused = true; // the step waits while the map is open
  if (bigI) bigI.cache.clear();
  MP.tick(true);
  const F = last;
  const p = dlg.querySelector(".mb-say");
  if (p) p.innerHTML = F && F.reach && PROD ? "<b>" + esc(NAMES.prod[0]) + "</b> · " + REACH_SAY[F.reach] : isPhone() ? "Tap a place to see what it is." : "";
  const x = dlg.querySelector(".mb-x");
  if (x) x.focus({ preventScroll: true });
};
MP.closeBig = function (quiet) {
  if (D.chapters?.isOpen()) return D.chapters.close();
  if (!dlg || dlg.hidden) return;
  dlg.hidden = true;
  document.body.classList.remove("map-open");
  D.state.paused = false;
  if (!quiet && btn && !btn.hidden) btn.focus({ preventScroll: true });
};
// does the deck draw a map at all? (for "?", before the first step is shown)
MP.has = function () {
  readSwitches();
  return !OFF && (D.scenes || D.story || []).some((sc) => (sc.beats || []).some((b) => b && Array.isArray(b.map) && b.map.length));
};
// what the map's looks mean, for "?" (the same lines as the bigger map's legend)
MP.keyHtml = () => '<h2 class="mp-keyh2">The map</h2><ul class="mb-legend">' + legendHtml() + "</ul>";
MP.bigOpen = () => !!(dlg && !dlg.hidden) || !!D.chapters?.isOpen();
MP.toggleBig = () => (MP.bigOpen() ? MP.closeBig() : MP.openBig());

// rects(): the small map as page furniture (kind "map"), in the shape of UI.rects()
MP.rects = function () {
  if (!MP.on || !btn || btn.hidden || getComputedStyle(btn).display === "none") return []; // (fixed: no offsetParent)
  const b = btn.getBoundingClientRect();
  if (b.width < 4 || b.height < 4) return [];
  const r = { l: b.left, t: b.top, r: b.right, b: b.bottom };
  return [Object.assign({ id: "map", kind: "map", lines: [Object.assign({}, r)], size: 0, text: "Map of the platform", chrome: true }, r)];
};
// audit(): for tools/audit.mjs (rule map-ui): where the map is, and the bigger map opened, measured
// and closed again: { on, shown, rect, big: { panel, close, texts: [{ what, size, upper, l, t, r, b }], scrolls } }
MP.audit = function (withBig) {
  const box = (el) => {
    if (!el) return null;
    const b = el.getBoundingClientRect();
    return { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom) };
  };
  const out = { on: MP.on, shown: !!(btn && !btn.hidden && getComputedStyle(btn).display !== "none"), rect: btn && !btn.hidden ? box(btn) : null };
  if (!withBig || !out.shown) return out;
  MP.openBig(true);
  const texts = [];
  for (const el of dlg.querySelectorAll("h2, h3, .mb-rows span, .mb-sub button, .mb-legend li > span:last-child, .mb-nm, .mb-zn, .mb-say, .mb-x")) {
    if (!el.textContent.trim() || !el.getClientRects().length) continue;
    const cs = getComputedStyle(el);
    texts.push(Object.assign({ what: el.textContent.trim().slice(0, 40), size: Math.round(parseFloat(cs.fontSize) * 10) / 10, upper: cs.textTransform === "uppercase" }, box(el)));
  }
  const inner = dlg.querySelector(".mb-in");
  out.big = { panel: box(inner), close: box(dlg.querySelector(".mb-x")), texts, scrolls: inner.scrollHeight > inner.clientHeight + 1, rows: [...dlg.querySelectorAll(".mb-rows > li > button, .mb-sub button")].map(box) };
  MP.closeBig(true);
  return out;
};
// the state at the step on screen, for tools and tests: { dot, ward, fog, ping, check, reach, prod }
MP.at = function () {
  const F = frameNow();
  return F && !F.hide ? { dot: F.dotPlace, ward: F.ward ? F.ward.place : null, fog: Object.keys(F.fog), ping: F.ping, check: F.check, reach: F.reach, prod: PROD } : null;
};
