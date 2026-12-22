// The SQL warehouse: "the unit" (Round 8: design/ROUND8-GROUNDED.md sections 4, 5 and 9.2;
// design/ROUND8.md D12, D13 and D14 with its amendment). The API for scene writers is
// design/api/unit.md.
//
// A warehouse is compute, so it is drawn as one low compute unit standing in a bay of the yard:
// a dark chassis on a plinth, drawn with thin bone lines like everything else that exists on the
// platform. Nothing on it is lettered. Each part is one thing a developer knows about a warehouse:
//   the plinth    the warehouse as it is defined: it stays when the compute stops
//   the body      compute
//   the lamp      its State, the same three shapes as the State cell on the screens:
//                 an empty ring = Stopped, a ring with a turning arc = Starting or Stopping,
//                 a ring with a filled dot = Running
//   the grille    twelve upright slits: dim when it is not running, bone when it is; they light
//                 one by one from the left while it starts and go out from the right while it stops
//   in and out    a query goes in at the left end (a small card), rows come out at the right
//   the eyelet    a small teal ring on the plinth's back right corner: it is in the state file.
//                 The thread to its row starts here (Deck.parts.recordThread, 27-state.js)
//   the cost      what it has cost so far, in money, at the deck's one fictional rate
//                 ($3.00 an hour while it runs): a page label over the unit whose digits roll
//                 while it runs and hold still once it is Stopped, with a small line that climbs
//                 (D14: it replaces the idle line; red only for cost caused by a mistake)
//
//   Deck.parts.unit(kit, opts)        the object, every state                         -> w
//   Deck.cost(hours)                  hours running -> dollars, at Deck.cost.RATE
//   Deck.cost.timeline(spans, opts)   a stretch of clock time -> cost, state, clock, the line
//   Deck.createSequence(form)         the create sequence, beat by beat, from one 0..1 value
//
// Rules this file keeps:
//   - w.set() SETS absolute values and is safe to call every frame; the picture is a pure
//     function of what it is given (the one exception is cosmetic: how fast the cost digits
//     spin is taken from the last frame; a still picture always shows the exact figure);
//   - geometry is shared by every unit; nothing is allocated while it plays;
//   - a unit is 6 draw calls or fewer while nothing is happening to it, and under 700 triangles;
//   - no glow, no gradient, no light, no texture. The only filled bright things are the lamp's
//     dot and the running slits.
// Removed with the Round 8 engine house: Deck.parts.warehouse, .site, .cable, .warehouseToken
// and two more (see REMOVED below). Calling one throws an error that names it.

const D = Deck, U = D.util, T = D.tokens;
D.parts = D.parts || {};
const c01 = U.clamp01, seq = U.seq, lerp = U.lerp;

// ---------------------------------------------------------------------------
// The cost: one fictional rate for the whole deck
// ---------------------------------------------------------------------------
// Deck.cost(hours): what a warehouse has cost after running that many hours. Every figure on a
// cost counter must come from the clock on the screen through this function.
D.cost = function (hours) {
  return Math.max(0, +hours || 0) * D.cost.RATE;
};
D.cost.RATE = 3; // dollars an hour while Running, Starting or Stopping. Illustrative, not a price
D.cost.NOTE = "Cost figures are illustrative."; // the one line the first step with a counter says
// Deck.cost.text(dollars) -> "$45.00"
D.cost.text = function (dollars) {
  const c = Math.floor(Math.max(0, dollars) * 100 + 1e-6);
  return "$" + Math.floor(c / 100) + "." + String(c % 100).padStart(2, "0");
};
// Deck.cost.clock(hours) -> "03:00": a time of day (24 hour, as the screens write it) from hours
// since midnight; it wraps at 24. Deck.cost.hours("09:14") -> 9.2333 is the other way.
D.cost.clock = function (hours) {
  let m = Math.round((((hours % 24) + 24) % 24) * 60);
  if (m >= 1440) m -= 1440;
  return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
};
D.cost.hours = function (clock) {
  if (typeof clock === "number") return clock;
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(clock || ""));
  if (!m) throw new Error('Deck.cost.hours: "' + clock + '" is not a time like "09:14"');
  return +m[1] + +m[2] / 60;
};
const COSTING = { running: true, starting: true, stopping: true, stopped: false };

// Deck.cost.timeline(spans, opts): a stretch of clock time, as a list of spans, so that the
// counter, the unit's state and the clock on the screen all come from one value.
//   spans  [{ hours | minutes, state: "running" | "starting" | "stopping" | "stopped", waste }]
//          in order. waste: true marks cost caused by a mistake (the counter is red there)
//   opts   from   the clock at the start: "18:05" (or hours since midnight). Default "00:00"
//          start  dollars already on the counter at the start (default 0)
//          top    dollars at the top of the small line (default: the figure at the end)
// Returns { hours, end, at(k), atHours(h), atClock("03:00", day) }. Each gives one record:
//   { hours, clock, day, state, k, cost, text, waste, live, line, unit }
//     hours  since the start;  clock "03:00";  day 0 on the first day, 1 after midnight ...
//     state, k   the unit's state there, and how far through a starting or stopping span
//     cost, text   dollars, and "$45.00"
//     waste  1 inside a span marked waste, else 0;   live  true while it is costing
//     line   what the counter's small line draws (pass it as costLine): { pts, waste, k }; its
//            pieces keep their history: bone for ordinary cost, red where a span is waste, flat
//            where it costs nothing
//   The clock is in whole minutes and the figure is the cost at that minute: they always agree.
//     unit   { state, k, cost, costWaste, costLine }: pass it to w.set (add costShow, t, reduced)
D.cost.timeline = function (spans, opts) {
  opts = opts || {};
  const from = D.cost.hours(opts.from == null ? 0 : opts.from), start = +opts.start || 0;
  const list = [];
  let h = 0, c = start;
  for (const s of spans || []) {
    const len = s.hours != null ? +s.hours : (+s.minutes || 0) / 60;
    if (!(len > 0)) throw new Error("Deck.cost.timeline: a span needs hours or minutes above 0");
    const state = s.state || "running";
    if (!(state in COSTING)) throw new Error('Deck.cost.timeline: unknown state "' + state + '" (running, starting, stopping, stopped)');
    const rate = COSTING[state] ? D.cost.RATE : 0;
    list.push({ h0: h, h1: h + len, c0: c, rate, state, waste: s.waste ? 1 : 0 });
    h += len;
    c += rate * len;
  }
  if (!list.length) throw new Error("Deck.cost.timeline: no spans");
  const total = h, top = Math.max(opts.top || 0, c, 0.01);
  // the whole line, once: x = the clock (0..1 of the stretch), y = dollars (0..1 of top). waste[i]
  // says whether the piece from pts[i] to pts[i + 1] is cost caused by a mistake (drawn red), and
  // a span that costs nothing is the flat tail
  const pts = [[0, start / top]], waste = [];
  for (const s of list) {
    pts.push([s.h1 / total, Math.min(1, (s.c0 + s.rate * (s.h1 - s.h0)) / top)]);
    waste.push(s.waste ? 1 : 0);
  }
  const api = {
    hours: total, end: c, top, spans: list,
    atHours(hh) {
      hh = Math.max(0, Math.min(total, hh));
      let s = list[list.length - 1];
      // a boundary belongs to the span that ends there, so the still at the end of a step shows
      // that step's colour and state, not the next one's
      for (const q of list)
        if (hh <= q.h1) {
          s = q;
          break;
        }
      // the clock shows whole minutes, and the figure is the cost at that same whole minute, so
      // the two never disagree by a cent (09:20 is $45.75, not $45.74)
      const abs = from + hh, absM = Math.floor(abs * 60 + 1e-6) / 60, hm = Math.max(s.h0, absM - from);
      const cost = s.c0 + s.rate * (hm - s.h0), k = (hh - s.h0) / (s.h1 - s.h0);
      const line = { pts, waste, k: hh / total };
      const turning = s.state === "starting" || s.state === "stopping";
      return {
        hours: hh, clock: D.cost.clock(absM), day: Math.floor(abs / 24 + 1e-9), state: s.state, k: turning ? k : 1,
        cost, text: D.cost.text(cost), waste: s.waste, live: s.rate > 0, line,
        unit: { state: s.state, k: turning ? k : 1, cost, costWaste: s.waste, costLine: line },
      };
    },
    at(k) {
      return api.atHours(c01(k) * total);
    },
    // the record at a time of day: atClock("03:00", 1) is three in the morning after the first midnight
    atClock(clock, day) {
      return api.atHours(D.cost.hours(clock) + 24 * (day || 0) - from);
    },
  };
  return api;
};

// ---------------------------------------------------------------------------
// Small builders, shared with 27-state.js (Deck.parts._lines)
// ---------------------------------------------------------------------------
const SHARED = Object.create(null); // geometry made once, used by every unit
const shared = (name, make) => SHARED[name] || (SHARED[name] = make());
const col = (c) => new THREE.Color(T[c] || c);
const mix = (a, b, k) => col(a).lerp(col(b), k);

// one bar of a line: a 1 x 1 x 1 square tube along X with no end caps (8 triangles)
const barGeo = () =>
  shared("bar", () => {
    const g = new THREE.CylinderGeometry(Math.SQRT1_2, Math.SQRT1_2, 1, 4, 1, true);
    g.rotateY(Math.PI / 4);
    g.rotateZ(Math.PI / 2);
    return g;
  });

// lineSet(cap): thin unlit lines as ONE instanced mesh with a colour per line, so a part's whole
// line work is one draw call. Lines can be hidden, thinned, moved and recoloured afterwards.
//   add(a, b, th, color, tz, flat) -> index   a, b: [x, y, z];  th: thickness;  tz: depth, if not
//                                             th;  flat: the ends are not lengthened to meet
//   show(i, n, on)  thick(i, n, f)  color(i, n, c)  move(i, a, b)  flush()
function lineSet(cap) {
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, toneMapped: false });
  const im = new THREE.InstancedMesh(barGeo(), mat, cap);
  im.count = 0;
  im.frustumCulled = false;
  im.userData.isOutline = true;
  const recs = [];
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), ux = new THREE.Vector3(1, 0, 0);
  const dir = new THREE.Vector3(), mid = new THREE.Vector3(), sc = new THREE.Vector3(), zero = new THREE.Matrix4().makeScale(0, 0, 0);
  let dm = false, dc = false;
  const put = (i) => {
    const r = recs[i];
    if (!r.on || r.f <= 0.001) im.setMatrixAt(i, zero);
    else {
      dir.subVectors(r.b, r.a);
      const len = dir.length();
      dir.normalize();
      q.setFromUnitVectors(ux, dir);
      mid.addVectors(r.a, r.b).multiplyScalar(0.5);
      sc.set(len + (r.cap ? r.th * 0.55 : 0), r.th * r.f, r.tz * r.f);
      m4.compose(mid, q, sc);
      im.setMatrixAt(i, m4);
    }
    dm = true;
  };
  const S = {
    mesh: im,
    get n() {
      return recs.length;
    },
    add(a, b, th, color, tz, flat) {
      if (recs.length >= cap) throw new Error("lineSet: more than " + cap + " lines");
      const i = recs.length;
      recs.push({ a: new THREE.Vector3(a[0], a[1], a[2]), b: new THREE.Vector3(b[0], b[1], b[2]), th, tz: tz == null ? th : tz, on: true, f: 1, cap: !flat });
      im.count = recs.length;
      put(i);
      im.setColorAt(i, color);
      dc = true;
      return i;
    },
    move(i, a, b) {
      recs[i].a.set(a[0], a[1], a[2]);
      recs[i].b.set(b[0], b[1], b[2]);
      put(i);
      return S;
    },
    show(i, n, on) {
      for (let k = i; k < i + n; k++)
        if (recs[k].on !== !!on) {
          recs[k].on = !!on;
          put(k);
        }
      return S;
    },
    thick(i, n, f) {
      for (let k = i; k < i + n; k++)
        if (recs[k].f !== f) {
          recs[k].f = f;
          put(k);
        }
      return S;
    },
    color(i, n, c) {
      for (let k = i; k < i + n; k++) im.setColorAt(k, c);
      dc = true;
      return S;
    },
    flush() {
      if (dm) im.instanceMatrix.needsUpdate = true;
      if (dc && im.instanceColor) im.instanceColor.needsUpdate = true;
      dm = dc = false;
      return S;
    },
  };
  return S;
}
D.parts._lines = lineSet;

// the points of a rounded rectangle w x h, radius r, n pieces to a corner; counter-clockwise
function roundRect(w, h, r, n) {
  const pts = [];
  const corner = (cx, cy, a0) => {
    for (let i = 0; i <= n; i++) {
      const a = a0 + ((Math.PI / 2) * i) / n;
      pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
  };
  corner(w / 2 - r, -h / 2 + r, -Math.PI / 2);
  corner(w / 2 - r, h / 2 - r, 0);
  corner(-w / 2 + r, h / 2 - r, Math.PI / 2);
  corner(-w / 2 + r, -h / 2 + r, Math.PI);
  return pts;
}

// ---------------------------------------------------------------------------
// The numbers of the unit (scene units; a person is 2.6 tall). GROUNDED 4.1
// ---------------------------------------------------------------------------
const N = {
  PW: 2.2, PH: 0.08, PD: 1.3, // the plinth
  BW: 1.9, BH: 0.6, BD: 1.0, R: 0.06, GAP: 0.05, // one body; GAP between two (units: 2). (D75) BH was 0.84: a low, wide pavilion, not a tall box
  lampX: -0.66, ringOut: 0.15, ringIn: 0.115, dot: 0.074, arcIn: 0.105, arcOut: 0.16, // the lamp: 0.30 across
  slits: 12, slitW: 0.03, slitH: 0.4, pitch: 0.105, slitX: -0.36, // the grille
  eye: 0.07, // the eyelet's radius
  fit: 0.94, // in a bay the plinth takes this much of the bay's width
};
// The lamp is the State cell's drawing (Deck.parts.stateGlyph): on its 16 x 16 grid the ring has
// radius 5.6 and stroke 1.8, the dot radius 3.2, the arc a quarter turn from 12 to 3 o'clock with
// stroke 2.4. The numbers above are those, with the ring 0.30 across.
const BODY = "#2b2941", PLINTH = "#1f1d30";
const KEYS = { a: 1, plan: 1, leaving: 1, exist: 1, state: 1, k: 1, query: 1, record: 1, write: 1, foreign: 1, cost: 1, costShow: 1, costWaste: 1, costLine: 1, costSay: 1, costHigh: 1, t: 1, reduced: 1, blocks: 1, queue: 1, served: 1, stall: 1, differs: 1, tag: 1, tagWord: 1, tagGlow: 1 };
// (Version 8, "place") the clusters: up to three blocks set into the lid, each a dark slab with
// bone edges and a lit strip on its front while the warehouse runs. x: where each stands on the lid
// (the first a little right of the middle, clear of the creature's boxes on the left end and of the
// cost counter's stem on the right); from: the side it slides in from (+1 the right, -1 the left)
const BLK = { w: 0.46, h: 0.17, d: 0.62, sink: 0.05, x: [0.1, 0.66, -0.46], from: [1, 1, -1], slide: 1.45 };
// the queue of query cards out in front of the unit's left corner, drifting a little left (unit-local): slot i, the
// way in, the way a card comes in from off the picture (front left). (Integration: the line ran
// diagonally to the left, in front of the next bay, and read as dev-shared's queue.)
// (deck 6: the line ran from the left corner out to the left, toward the next bay, and still read
// as dev-shared's; now it runs out toward the viewer and a little right, under this unit's front)
const QUEUE = { n: 7, x0: -0.05, dx: 0.12, z0: 0.35, dz: 0.36, from: [-2.2, 0.5, 2.4] };
const STATES = { stopped: 0, starting: 1, running: 2, stopping: 3 };
const GONE = { idle: 1, off: 1, lit: 1, lamp: 1, ghost: 1 };

function bodyGeo() {
  return shared("body", () => {
    const pts = roundRect(N.BW, N.BH, N.R, 2);
    const s = new THREE.Shape();
    s.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: N.BD, bevelEnabled: false });
    g.translate(0, 0, -N.BD / 2);
    return g;
  });
}

// the query card (a dark plate, a bone rim, two bone lines) as one geometry with vertex colours
function cardGeo() {
  return shared("card", () => {
    const W = 0.44, H = 0.3, t = 0.022, pos = [], colr = [];
    const quad = (x0, y0, x1, y1, z, c) => {
      pos.push(x0, y0, z, x1, y0, z, x1, y1, z, x0, y0, z, x1, y1, z, x0, y1, z);
      for (let i = 0; i < 6; i++) colr.push(c.r, c.g, c.b);
    };
    const plate = col("#1b192b"), bone = mix(BODY, "bone", 0.8);
    quad(-W / 2, -H / 2, W / 2, H / 2, 0, plate);
    quad(-W / 2, H / 2 - t, W / 2, H / 2, 0.002, bone);
    quad(-W / 2, -H / 2, W / 2, -H / 2 + t, 0.002, bone);
    quad(-W / 2, -H / 2, -W / 2 + t, H / 2, 0.002, bone);
    quad(W / 2 - t, -H / 2, W / 2, H / 2, 0.002, bone);
    quad(-0.14, 0.035, 0.12, 0.035 + 0.03, 0.002, bone);
    quad(-0.14, -0.065, 0.03, -0.065 + 0.03, 0.002, bone);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(colr, 3));
    return g;
  });
}

// ---------------------------------------------------------------------------
// The cost counter: a page label pinned over the unit. Real text (the audit measures it):
// "$" and digits in cells; a cell's next digit is drawn by CSS from data-n, so the label's own
// text is always the figure and nothing else.
// ---------------------------------------------------------------------------
let cssDone = false;
function costCss() {
  if (cssDone || typeof document === "undefined") return;
  cssDone = true;
  const st = document.createElement("style");
  st.id = "unit-cost-css";
  st.textContent =
    ".l2d.ucost{display:flex;align-items:center;gap:7px;padding:4px 9px 4px 8px;border-radius:8px;white-space:nowrap;letter-spacing:0;line-height:1;font-weight:700;font-variant-numeric:tabular-nums;box-shadow:0 0 0 1px rgba(205,201,222,.36)}" +
    ".l2d.ucost.waste{box-shadow:0 0 0 1px rgba(255,143,158,.6)}" +
    // the small line stands apart from the words, after a thin divider, so it never reads as a
    // stray "/" (the checks); a phone leaves it out: the figure and its words are the counter there
    ".ucost svg{flex:none;display:block;overflow:visible;box-sizing:content-box;padding-left:8px;border-left:1px solid rgba(205,201,222,.38)}" +
    "@media (max-width:760px){.ucost svg{display:none}}" +
    ".ucost .uc-n{display:flex;height:1.3em;overflow:hidden}" +
    ".ucost .uc-c{flex:none;width:1ch;height:1.3em;line-height:1.3em;text-align:center}" +
    ".ucost .uc-c.pt{margin:0 -.2ch}" +
    ".ucost .uc-d{position:relative;display:block;height:1.3em;will-change:transform}" +
    ".ucost .uc-d::after{content:attr(data-n);position:absolute;left:0;right:0;top:100%}" +
    // the words after the figure ("· since 18:00", "· stopped 09:10"): the same type, lighter
    ".ucost .uc-s{flex:none;font-weight:500;opacity:.78;margin-left:-1px}.ucost .uc-s:empty{display:none}";
  document.head.appendChild(st);
}
const SVGNS = "http://www.w3.org/2000/svg";
const LW = 44, LH = 16; // the small line's box, px (Round 8 polish: no knob, no baseline, no fill)
const lx = (x) => 1 + x * (LW - 2), ly = (y) => LH - 1.5 - y * (LH - 3);
const RAMP = [[0, 0], [1, 1]];

function costMeter(kit, parent, at) {
  costCss();
  const phone = D.world && D.world.narrow;
  const L = kit.label2d("", { parent, at, size: phone ? 18 : 19, color: "boneLight", bg: "plate", valign: "bottom", offset: [0, -2], priority: 3, leaderDot: false });
  const el = L.el;
  el.classList.add("ucost");
  el.textContent = "";
  const svg = document.createElementNS(SVGNS, "svg");
  svg.setAttribute("width", LW);
  svg.setAttribute("height", LH);
  svg.setAttribute("viewBox", "0 0 " + LW + " " + LH);
  svg.setAttribute("aria-hidden", "true");
  const mk = (tag, attrs) => {
    const e = document.createElementNS(SVGNS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    svg.appendChild(e);
    return e;
  };
  // three pieces of line: ordinary cost (bone), cost caused by a mistake (red), a ramp with no
  // history (the create: the label's own colour)
  const ln = (stroke, op) => mk("path", { fill: "none", stroke, "stroke-width": 1.5, "stroke-linejoin": "round", "stroke-linecap": "round", opacity: op });
  const pathB = ln(T.bone, 0.5), pathW = ln(T.fail, 1), path = ln("currentColor", 0.85);
  const fig = document.createElement("span");
  fig.className = "uc-n";
  const sayEl = document.createElement("span");
  sayEl.className = "uc-s";
  el.appendChild(fig); // the figure first, then its words, then the line
  el.appendChild(sayEl);
  el.appendChild(svg);
  let sayText = "";
  const cell = (cls, text) => {
    const c = document.createElement("span");
    c.className = "uc-c" + (cls ? " " + cls : "");
    const d = document.createElement("span");
    d.className = "uc-d";
    d.textContent = text;
    c.appendChild(d);
    return { c, d, text, next: "", y: "", o: "" };
  };
  const dollar = cell("", "$"), point = cell("pt", ".");
  // cells[i]: place i counted from the right: 0 and 1 are cents, 2 and up are dollars
  const cells = [cell("", "0"), cell("", "0"), cell("", "0")];
  const lay = () => {
    fig.textContent = "";
    fig.appendChild(dollar.c);
    for (let i = cells.length - 1; i >= 2; i--) fig.appendChild(cells[i].c);
    fig.appendChild(point.c);
    fig.appendChild(cells[1].c);
    fig.appendChild(cells[0].c);
    L._dirty = true;
  };
  lay();
  const setCell = (q, text, next, roll, dim) => {
    if (q.text !== text) q.d.textContent = q.text = text;
    if (q.next !== next) q.d.setAttribute("data-n", (q.next = next));
    const y = roll <= 0.001 ? "" : "translateY(" + (-roll * 100).toFixed(1) + "%)";
    if (q.y !== y) q.d.style.transform = q.y = y;
    const o = dim ? "0.62" : "";
    if (q.o !== o) q.d.style.opacity = q.o = o;
  };
  let lastCost = null, lastT = 0, speed = 0, lineKey = "", linePts = null, colorKey = "";
  // the line up to k of a polyline given in 0..1 (x: the clock, y: dollars); with `waste` (one
  // flag a piece) the red pieces go in their own path, so the line keeps its history
  const drawLine = (pts, k, waste) => {
    const parts = [[], [], []]; // bone, red, plain
    let px = null;
    const P = (x, y) => lx(x).toFixed(1) + " " + ly(y).toFixed(1);
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      if (a[0] > k) break;
      let bx = b[0], by = b[1];
      if (b[0] > k) {
        const f = (k - a[0]) / (b[0] - a[0] || 1);
        bx = k;
        by = a[1] + (b[1] - a[1]) * f;
      }
      const j = waste ? (waste[i - 1] ? 1 : 0) : 2;
      parts[j].push("M" + P(a[0], a[1]) + "L" + P(bx, by));
      px = bx;
      if (b[0] > k) break;
    }
    if (px == null) parts[waste ? 0 : 2].push("M" + P(pts[0][0], pts[0][1]) + "L" + P(pts[0][0] + 0.001, pts[0][1]));
    pathB.setAttribute("d", parts[0].join(""));
    pathW.setAttribute("d", parts[1].join(""));
    path.setAttribute("d", parts[2].join(""));
  };
  return {
    label: L,
    // cost: dollars; show 0..1; waste 0..1; line: null or { pts, k }; live: is it costing now;
    // t: seconds (for the spin); still: no motion (a still picture, or reduced motion);
    // say: the words after the figure ("since 18:00" is drawn "· since 18:00"), or none
    set(cost, show, waste, line, live, t, still, say) {
      L.set(show);
      const sw = say ? "· " + say : "";
      if (sw !== sayText) {
        sayText = sw;
        sayEl.textContent = sw;
        L._dirty = true;
      }
      if (show <= 0.004) {
        lastCost = null;
        return;
      }
      cost = Math.max(0, +cost || 0);
      const cents = Math.round(cost * 100 * 1e4) / 1e4;
      // how fast it is climbing, in cents a second, from the last frame
      const now = t || 0;
      if (still || lastCost == null) speed = 0;
      else if (now > lastT + 1e-4) {
        const inst = Math.abs(cents - lastCost) / (now - lastT);
        if (inst > 30000) speed = 0; // a cut to another figure, not a climb
        else speed += (inst - speed) * (inst < speed ? 0.5 : 0.35);
        if (speed < 0.02) speed = 0;
      }
      lastCost = cents;
      lastT = now;
      // digits: enough dollar cells for the figure
      const whole = Math.floor(cents + 1e-6), need = Math.max(3, 2 + String(Math.floor(whole / 100)).length);
      if (need !== cells.length) {
        while (cells.length < need) cells.push(cell("", "0"));
        while (cells.length > need) cells.pop();
        lay();
      }
      let base = 1;
      for (let i = 0; i < cells.length; i++, base *= 10) {
        const x = (cents + 1e-6) / base, fl = Math.floor(x), d = fl % 10, f = x - fl;
        const sp = speed / base; // digits a second at this place
        if (sp > 13) {
          // too fast to read: a steady upward roll, a little dimmer
          const ph = now * 11 + i * 0.37, n = Math.floor(ph);
          setCell(cells[i], String((n + i * 3) % 10), String((n + i * 3 + 1) % 10), ph - n, true);
        } else {
          // slow: hold, then roll over in about a fifth of a second; faster: roll all the way
          const w = Math.min(1, sp * 0.22);
          let roll = 0;
          if (w > 0.001) {
            const e = c01((f - (1 - w)) / w);
            roll = lerp(U.smooth(e), e, c01((w - 0.6) / 0.4));
          }
          setCell(cells[i], String(d), String((d + 1) % 10), roll, false);
        }
      }
      // colour: bone; red only for cost caused by a mistake
      const ck = waste > 0.5 ? "w" : "b";
      if (ck !== colorKey) {
        colorKey = ck;
        el.style.color = waste > 0.5 ? T.fail : T.boneLight;
        el.classList.toggle("waste", waste > 0.5);
      }
      // the line: the given one up to now, or a plain ramp that climbs with the figure. Not under
      // a dollar: a lone tick at $0.00 read as a broken chart (deck5 checks), and the plate is
      // then as wide as its words
      const spark = cost >= 1 ? "" : "none";
      if (svg.style.display !== spark) {
        svg.style.display = spark;
        L._dirty = true;
      }
      const given = !!(line && line.pts);
      const pts = given ? line.pts : RAMP;
      const k = given ? c01(line.k) : 1 - Math.exp(-Math.sqrt(cost) / 3);
      const lk = (given ? "t" : "r") + Math.round(k * 400);
      if (lk !== lineKey || pts !== linePts) {
        lineKey = lk;
        linePts = pts;
        drawLine(pts, k, given && line.waste ? line.waste : null);
      }
    },
  };
}

// ---------------------------------------------------------------------------
// Deck.parts.unit(kit, opts) -> w
//   opts   units  1 (2X-Small). A bigger size stacks more bodies; not used in Round 8
//          scale  1. The trial's small units: 0.4
//          bay    a bay of Deck.parts.platform (P.bay("shared")): stands the unit in it, at the
//                 size that fits it (the same as calling w.place(bay) after building)
//   w.group       add it to your scene's group. Origin on the ground, front towards +Z
//   w.set({...})  every frame; every key optional (design/api/unit.md has the table):
//                 a, plan, leaving, exist, state, k, query, record, write, foreign,
//                 cost, costShow, costWaste, costLine, costSay, t, reduced
//                 (costSay: the counter's words after the figure, "since 18:00" -> "$27.00 · since 18:00")
//   w.at(name)    a point in the group's PARENT space: "lamp" "top" "corner" "front" "in" "out"
//                 "eyelet" "lead" "name" "cost" "center"
//   w.place(bay)  stand it in a bay;  w.label(name)  its name, as a page label under the plinth
//   (D86) opts.look: { body, plinth } colours in place of the default violet grey
//   (Version 7) opts.key: a short id ("analytics"): its name label carries data-key "name.<key>"
//                 and its cost counter "cost.<key>", so the page can find them (a step's ⊕)
//   w.W, w.H, w.D 1.9, 0.92 with its plinth, 1.0 (at scale 1);  w.scale;  w.footprint [2.2, 1.3]
// Do not kit.fade() the unit's group: use the key `a` (the unit keeps its own opacities).
// ---------------------------------------------------------------------------
D.parts.unit = function (kit, o) {
  o = o || {};
  const units = Math.max(1, Math.round(o.units || 1));
  const g = new THREE.Group();
  g.name = "unit";
  let scale = o.scale > 0 ? o.scale : 1;
  if (o.bay) scale = (o.bay.w * N.fit) / N.PW;
  // lines keep about the same weight on screen when the unit is small, and are a little
  // heavier on a phone, where a unit is 120 to 170 px wide
  const narrow = !!(D.world && D.world.narrow);
  const lw = (narrow ? 1.3 : 1) / Math.pow(Math.min(1, Math.max(0.35, scale)), 0.6);
  const TOP = N.PH + units * N.BH + (units - 1) * N.GAP; // the top of the top body
  const fz = N.BD / 2 + 0.006; // just in front of the front face
  // (D86) opts.look { body, plinth }: the district's own colours (Databricks: navy); the edges,
  // slits and lamp are mixed from them with bone, so they stay readable
  const UB = (o.look && o.look.body) || BODY, UP = (o.look && o.look.plinth) || PLINTH;

  const C = {
    edge: mix(UB, "bone", 0.24), edgeP: mix(UP, "bone", 0.18),
    slitOff: mix(UB, "bone", 0.16), slitOn: col("#88d8df"), slitHot: col("boneLight"),
    ring: mix(UB, "bone", 0.72), ringOn: mix(UB, "bone", 0.9), dot: col("boneLight"),
    track: col("track"), write: col("write"), stem: mix(UB, "bone", 0.38), fail: col("fail"), warn: col("hint"),
  };

  // ---- what exists: the plinth and the body ----
  const plinth = new THREE.Mesh(shared("plinth", () => new THREE.BoxGeometry(N.PW, N.PH, N.PD)), kit.mat(UP, { roughness: 0.9 }));
  plinth.position.y = N.PH / 2;
  plinth.castShadow = plinth.receiveShadow = true;
  g.add(plinth);
  const bodyMat = kit.mat(UB, { roughness: 0.86 });
  const bodies = new THREE.Group();
  for (let j = 0; j < units; j++) {
    const b = new THREE.Mesh(bodyGeo(), bodyMat);
    b.position.y = N.PH + N.BH / 2 + j * (N.BH + N.GAP);
    b.castShadow = b.receiveShadow = true;
    bodies.add(b);
  }
  if (o.look) D.coolingPlant(bodies, N, units);
  g.add(bodies);

  // ---- its line work: one instanced mesh ----
  const segs = []; // the body's edges, to be sorted from the bottom up
  const te = 0.019 * lw;
  for (let j = 0; j < units; j++) {
    const y0 = N.PH + N.BH / 2 + j * (N.BH + N.GAP);
    const pts = roundRect(N.BW, N.BH, N.R, 2);
    for (const z of [N.BD / 2, -N.BD / 2])
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        const upright = Math.abs(a[0] - b[0]) < 1e-6 && Math.abs(a[1] - b[1]) > 0.3;
        const n = upright ? 4 : 1; // an upright edge is drawn in pieces, so it can rise
        for (let k = 0; k < n; k++) {
          const p = [lerp(a[0], b[0], k / n), y0 + lerp(a[1], b[1], k / n), z], q2 = [lerp(a[0], b[0], (k + 1) / n), y0 + lerp(a[1], b[1], (k + 1) / n), z];
          segs.push({ a: p, b: q2, y: (p[1] + q2[1]) / 2 + (z < 0 ? 0.001 : 0) });
        }
      }
    // the two top edges that run from front to back
    const ix = N.BW / 2 - N.R * 0.29, iy = y0 + N.BH / 2 - N.R * 0.29;
    for (const sx of [-1, 1]) segs.push({ a: [sx * ix, iy, N.BD / 2], b: [sx * ix, iy, -N.BD / 2], y: iy });
  }
  segs.sort((a, b) => a.y - b.y);
  const LS = lineSet(4 + segs.length + 6 + 2);
  const I = { plinth: 0, body: 4, eye: 4 + segs.length, stem: 4 + segs.length + 6, stemHi: 4 + segs.length + 7 };
  {
    const x = N.PW / 2, z = N.PD / 2, y = N.PH;
    const tp = 0.016 * lw;
    LS.add([-x, y, z], [x, y, z], tp, C.edgeP);
    LS.add([x, y, z], [x, y, -z], tp, C.edgeP);
    LS.add([x, y, -z], [-x, y, -z], tp, C.edgeP);
    LS.add([-x, y, -z], [-x, y, z], tp, C.edgeP);
  }
  for (const s of segs) LS.add(s.a, s.b, te, C.edge);
  // the eyelet: a small teal ring lying on the plinth's back right corner
  const EYE = [N.PW / 2 - 0.1, N.PH + 0.012, -N.PD / 2 + 0.1];
  for (let i = 0; i < 6; i++) {
    const a0 = (i / 6) * Math.PI * 2, a1 = ((i + 1) / 6) * Math.PI * 2;
    LS.add([EYE[0] + N.eye * Math.cos(a0), EYE[1], EYE[2] + N.eye * Math.sin(a0)], [EYE[0] + N.eye * Math.cos(a1), EYE[1], EYE[2] + N.eye * Math.sin(a1)], 0.026 * lw, C.track);
  }
  // the stem of the cost counter: a hairline from the top of the body to the figure
  // (Round 8 polish: a short plain stem, 12px or so, and on a phone over the right end of the lid,
  // so the counter hangs off the unit's top right corner, clear of the creature on the left)
  const COST = [narrow ? 0.62 : 0.45, TOP + 0.2, 0];
  LS.add([COST[0], TOP, 0], [COST[0], COST[1] - 0.02, 0], 0.01 * lw, C.stem);
  LS.show(I.stem, 1, false).flush();
  // a phone, while the creature sits on the lid (it takes the lid's whole width, legs and all):
  // the counter stands on a taller stem, over the creature's head, never on the unit's face
  // (costHigh: 1; 05-place.js sets it). The figure keeps that place for the whole step.
  const COST_HI = [COST[0], TOP + 1.02, 0];
  LS.add([COST_HI[0], TOP, 0], [COST_HI[0], COST_HI[1] - 0.02, 0], 0.01 * lw, C.stem);
  LS.show(I.stemHi, 1, false).flush();
  g.add(LS.mesh);

  // ---- the front of each body: the lamp and the grille ----
  const flatMat = (c) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false, transparent: true });
  const fit = new THREE.Group();
  g.add(fit);
  const ringGeo = shared("ring", () => new THREE.RingGeometry(N.ringIn, N.ringOut, 28));
  const dotGeo = shared("dot", () => new THREE.CircleGeometry(N.dot, 20));
  const arcGeo = shared("arc", () => new THREE.RingGeometry(N.arcIn, N.arcOut, 8, 1, 0, Math.PI / 2));
  const ringMat = flatMat(C.ring), dotMat = flatMat(C.dot);
  const lamps = [];
  for (let j = 0; j < units; j++) {
    const cy = N.PH + N.BH / 2 + j * (N.BH + N.GAP);
    const ring = new THREE.Mesh(ringGeo, ringMat), dot = new THREE.Mesh(dotGeo, dotMat), arc = new THREE.Mesh(arcGeo, dotMat);
    ring.position.set(N.lampX, cy, fz);
    dot.position.set(N.lampX, cy, fz + 0.002);
    arc.position.set(N.lampX, cy, fz + 0.002);
    fit.add(ring, dot, arc);
    lamps.push({ ring, dot, arc });
  }
  const NS = N.slits * units;
  const slits = new THREE.InstancedMesh(shared("slit", () => new THREE.PlaneGeometry(N.slitW, N.slitH)), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, transparent: true }), NS);
  slits.frustumCulled = false;
  {
    const m4 = new THREE.Matrix4();
    for (let j = 0; j < units; j++)
      for (let i = 0; i < N.slits; i++) {
        m4.makeTranslation(N.slitX + i * N.pitch, N.PH + N.BH / 2 + j * (N.BH + N.GAP), fz);
        slits.setMatrixAt(j * N.slits + i, m4);
        slits.setColorAt(j * N.slits + i, C.slitOff);
      }
  }
  fit.add(slits);
  const slitK = new Float32Array(N.slits).fill(-1); // what each slit shows now

  // ---- a query: a card in at the left, three rows out at the right (drawn only while it runs) ----
  const midY = N.PH + N.BH / 2;
  const card = new THREE.Mesh(cardGeo(), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, side: THREE.DoubleSide }));
  card.visible = false;
  // (integration) a single query card is bigger than a queued one, so it reads from further off
  card.scale.setScalar(narrow ? 3.6 : 1.7); // (deck 6: on a phone 1.7 was about 15px)
  g.add(card);
  const rows = new THREE.InstancedMesh(shared("row", () => new THREE.PlaneGeometry(0.5, 0.06)), new THREE.MeshBasicMaterial({ color: mix(UB, "bone", 0.85), toneMapped: false, transparent: true, side: THREE.DoubleSide }), 3);
  rows.frustumCulled = false;
  rows.visible = false;
  g.add(rows);
  const rowM = new THREE.Matrix4(), rowP = new THREE.Vector3(), rowQ = new THREE.Quaternion(), rowS = new THREE.Vector3();

  // ---- (Version 8) the clusters: blocks set into the lid, sliding in and out (key `blocks`) ----
  const blockGeo = shared("block", () => new THREE.BoxGeometry(BLK.w, BLK.h, BLK.d));
  const stripGeo = shared("blockStrip", () => new THREE.PlaneGeometry(BLK.w * 0.64, 0.034));
  const blocks = [];
  for (let i = 0; i < 3; i++) {
    const bg = new THREE.Group();
    bg.name = "block";
    const m = new THREE.Mesh(blockGeo, kit.mat(UB, { roughness: 0.86 }));
    m.castShadow = true;
    const e = kit.outline(blockGeo, { color: "bone", thickness: 0.016 * lw, dash: 0, opacity: 0.72, angle: 20 });
    e.userData.isOutline = true;
    const strip = new THREE.Mesh(stripGeo, flatMat(C.slitOn));
    strip.position.set(0, 0.01, BLK.d / 2 + 0.004);
    bg.add(m, e, strip);
    bg.position.set(BLK.x[i], TOP - BLK.sink + BLK.h / 2, 0);
    bg.visible = false;
    g.add(bg);
    blocks.push({ g: bg, strip, a: -1, x: -99, on: null });
  }

  // ---- (Version 8) the queue: query cards that come in from off the picture, wait in a line in
  // front of the left end and go in one at a time (keys `queue`, `served`) ----
  const qcards = [];
  for (let i = 0; i < QUEUE.n; i++) {
    const m = new THREE.Mesh(cardGeo(), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
    m.visible = false;
    m.renderOrder = 3;
    g.add(m);
    qcards.push(m);
  }
  // (Version 7) stall 0..1: the waiting cards bunch up against the grey dashes round the unit
  // (rename.0, after the answer: what Confirm would do), closer together and pressed to the front
  const slotAt = (w, out, st) => {
    const s0 = st || 0;
    return out.set(-N.BW / 2 + QUEUE.x0 + QUEUE.dx * w * (1 - 0.4 * s0) + (w % 2 ? 0.07 : -0.03) * s0, midY - 0.04 * s0 * (w % 2), N.PD / 2 + QUEUE.z0 - 0.19 * s0 + QUEUE.dz * w * (1 - 0.62 * s0));
  };
  const qa = new THREE.Vector3(), qb = new THREE.Vector3(), qIn = new THREE.Vector3(-N.BW / 2 - 0.16, midY, 0.14);

  // ---- (Version 8) the tag chip on the body's front, under the grille (key `tag`, `tagWord`) ----
  const tagGeo = shared("tagPlate", () => new THREE.PlaneGeometry(0.76, 0.16));
  const tagPlateMat = new THREE.MeshBasicMaterial({ color: col("#1b192b"), toneMapped: false, transparent: true });
  const tagG = new THREE.Group();
  tagG.name = "tag";
  const tagPlate = new THREE.Mesh(tagGeo, tagPlateMat);
  const tagRim = kit.outline(tagGeo, { color: "bone", thickness: 0.014 * lw, dash: 0, opacity: 0.6, angle: 20 });
  tagRim.userData.isOutline = true;
  tagG.add(tagPlate, tagRim);
  tagG.position.set(0.42, N.PH + 0.115, fz + 0.004);
  tagG.visible = false;
  g.add(tagG);
  const tagWords = {}; // the chip's lettering, one per word (wide only)
  const tagState = { a: -1, glow: -1, word: null };

  // ---- planned (dashed teal) and planned to be destroyed (grey dashes round the solid unit) ----
  // (Round 8 polish: one outline, not nested boxes: the body's seven edges a camera in front and
  // above sees, the front face and the top, and the plinth's footprint on the ground; no hidden
  // edges)
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const bx = N.BW / 2, bz = N.BD / 2, y0 = N.PH, px = N.PW / 2, pz = N.PD / 2, gy = 0.012;
  const ghostSegs = [
    [V(-bx, y0, bz), V(bx, y0, bz)], [V(bx, y0, bz), V(bx, TOP, bz)], [V(bx, TOP, bz), V(-bx, TOP, bz)], [V(-bx, TOP, bz), V(-bx, y0, bz)],
    [V(-bx, TOP, bz), V(-bx, TOP, -bz)], [V(-bx, TOP, -bz), V(bx, TOP, -bz)], [V(bx, TOP, -bz), V(bx, TOP, bz)],
    [V(-px, gy, pz), V(px, gy, pz)], [V(px, gy, pz), V(px, gy, -pz)], [V(px, gy, -pz), V(-px, gy, -pz)], [V(-px, gy, -pz), V(-px, gy, pz)],
  ];
  // (Version 8, ROUND8-VISUAL P6: teal means only "agree"; a planned outline is bone-white dashes)
  const ghost = kit._bars(ghostSegs, { color: "boneLight", thickness: 0.026 * lw, dash: 0.18, gap: 0.12 });
  const around = new THREE.Mesh(new THREE.BoxGeometry(N.PW + 0.16, TOP + 0.1, N.PD + 0.16));
  around.position.y = (TOP + 0.1) / 2;
  const leaving = kit.leaving(around, { thickness: 0.034 * lw });
  ghost.visible = leaving.visible = false;
  g.add(ghost, leaving);

  g.scale.setScalar(scale);
  if (o.bay) g.position.set(o.bay.at[0], o.bay.at[1], o.bay.at[2]);

  // ---- kept only to skip work that would change nothing ----
  const was = { all: 1, plinth: -1, body: -1, fit: -1, edges: -1, any: true, write: -1, differs: -1, foreign: null, lamp: "", stem: "", ghost: -1, leaving: -1 };
  let meter = null, nameLabel = null;
  const tmpC = new THREE.Color(), tmpC2 = new THREE.Color();
  const v3 = new THREE.Vector3();
  const POINTS = {
    lamp: [N.lampX, midY, N.BD / 2],
    top: [0, TOP, 0],
    corner: [-N.BW / 2 + 0.08 + 0.26, TOP, 0.14], // where the creature sits: on the lid, its left edge 0.08 in from the left corner (it is 0.52 wide)
    front: [0, midY, N.PD / 2], // in front of the middle of the front face: where a request lands, where a read leaves
    in: [-N.BW / 2 - 0.06, midY, 0.12],
    out: [N.BW / 2 + 0.06, midY, 0.12],
    eyelet: EYE,
    lead: [N.PW / 2 - 0.1, 0.03, N.PD / 2 + 0.26], // on the ground in front of the plinth's right corner: the thread passes here on its way to the state file
    name: [0, 0, N.PD / 2 + 0.2],
    cost: COST,
    center: [0, TOP / 2, 0],
    // (Version 8) the tag chip; the middle of the queue's line (a label's point); the lid's blocks
    tag: [0.42, N.PH + 0.115, N.BD / 2 + 0.01],
    queue: [-N.BW / 2 + QUEUE.x0 + QUEUE.dx * 4, midY - 0.2, N.PD / 2 + QUEUE.z0 + QUEUE.dz * 4], // (integration: by the line's far end, clear of the unit's name)
    blocks: [BLK.x[0], TOP + BLK.h, 0],
  };

  const api = {
    group: g, units, W: N.BW, H: TOP, D: N.BD, footprint: [N.PW, N.PD],
    get scale() {
      return g.scale.x;
    },
    // place(bay): stand the unit in a bay of the platform, at the size that fits it
    place(bay) {
      if (!bay || !bay.at) throw new Error('Deck.parts.unit: place(bay) needs a bay, as P.bay("shared") gives');
      g.position.set(bay.at[0], bay.at[1], bay.at[2]);
      g.scale.setScalar((bay.w * N.fit) / N.PW);
      return api;
    },
    // label(name): the unit's name as a page label under its plinth. Returns the label, with
    // word(w): the product's state word after the name ("dev-shared · Running"); null: the name alone
    label(name, lo) {
      if (nameLabel) return nameLabel;
      const L = kit.label2d(name, Object.assign({ parent: g, at: POINTS.name, size: narrow ? 14 : 15, color: "fg", bg: "plate", valign: "top", offset: [0, 7], priority: 2 }, lo || {}));
      if (o.key && L.el) {
        L.el.dataset.key = "name." + o.key;
      }
      L.word = (w) => L.text(w ? name + " · " + w : name);
      return (nameLabel = L);
    },
    at(name) {
      const p = POINTS[name];
      if (!p) throw new Error('Deck.parts.unit: at("' + name + '") is not a point. Use ' + Object.keys(POINTS).map((k) => '"' + k + '"').join(", "));
      g.updateMatrix();
      return v3.set(p[0], p[1], p[2]).applyMatrix4(g.matrix).toArray();
    },
    set(v) {
      v = v || {};
      for (const k in v)
        if (!KEYS[k]) throw new Error('Deck.parts.unit: set() has no key "' + k + '"' + (GONE[k] ? " (it was replaced: use plan, state, k, cost, costShow, costWaste)" : "") + ". Keys: " + Object.keys(KEYS).join(", "));
      const state = v.state || "stopped";
      if (!(state in STATES)) throw new Error('Deck.parts.unit: state "' + state + '" is not one of stopped, starting, running, stopping');
      const e = v.exist == null ? 1 : c01(v.exist);
      const t = v.reduced ? 0 : v.t || 0;
      const foreign = !!v.foreign;

      const all = v.a == null ? 1 : c01(v.a); // the whole unit

      // ---- planned, and planned to be destroyed ----
      const gh = c01(v.plan || 0) * all, lv = c01(v.leaving || 0) * all;
      if (gh !== was.ghost) kit.fade(ghost, (was.ghost = gh));
      if (lv !== was.leaving) kit.fade(leaving, (was.leaving = lv));

      // ---- being created: the plinth, then the body's edges from the bottom up, then its fittings ----
      const pa = seq(e, 0, 0.22) * all, ba = seq(e, 0.3, 0.9) * all, fa = seq(e, 0.82, 1) * all;
      if (pa !== was.plinth) kit.fade(plinth, (was.plinth = pa));
      if (ba !== was.body) kit.fade(bodies, (was.body = ba));
      if (fa !== was.fit) {
        was.fit = fa;
        fit.visible = fa > 0.004;
        ringMat.opacity = dotMat.opacity = slits.material.opacity = fa;
      }
      const nEdge = e >= 1 ? segs.length : Math.round(segs.length * seq(e, 0.2, 0.86));
      const rec = e >= 0.9 && !foreign ? c01(v.record == null ? 1 : v.record) : 0;
      if (all !== was.all) LS.mesh.material.opacity = was.all = all;
      const edgeKey = (pa > 0.004 ? 1 : 0) + nEdge * 2 + (rec > 0.5 ? 4096 : 0);
      if (edgeKey !== was.edges) {
        was.edges = edgeKey;
        LS.show(I.plinth, 4, pa > 0.004);
        LS.show(I.body, nEdge, true);
        LS.show(I.body + nEdge, segs.length - nEdge, false);
        LS.show(I.eye, 6, rec > 0.5);
        was.any = pa > 0.004 || (nEdge > 0 && all > 0.004);
      }
      // the purple edge while a write lands; 15% darker when it is in no file
      // (Version 8) differs: the body's edges amber (a plan found that this warehouse differs from
      // the file: it keeps its place and waits for the write that changes it)
      const wr = c01(v.write || 0), df = c01(v.differs || 0);
      if (wr !== was.write || foreign !== was.foreign || df !== was.differs) {
        was.write = wr;
        was.differs = df;
        const dk = foreign ? 0.85 : 1;
        LS.color(I.body, segs.length, tmpC.copy(C.edge).multiplyScalar(dk).lerp(C.warn, df * 0.9).lerp(C.write, wr));
        LS.color(I.plinth, 4, tmpC.copy(C.edgeP).multiplyScalar(dk).lerp(C.write, wr * 0.8));
        if (foreign !== was.foreign) {
          was.foreign = foreign;
          bodyMat.color.copy(col(UB)).multiplyScalar(dk);
          plinth.material.color.copy(col(UP)).multiplyScalar(dk);
          slitK.fill(-1);
        }
      }

      // ---- the lamp: ring, arc or dot ----
      const turning = state === "starting" || state === "stopping", running = state === "running";
      if (state !== was.lamp) {
        was.lamp = state;
        for (const L of lamps) {
          L.dot.visible = running;
          L.arc.visible = turning;
        }
        ringMat.color.copy(state === "stopped" ? C.ring : C.ringOn);
      }
      if (turning) for (const L of lamps) L.arc.rotation.z = -t * 3.2;

      // ---- the grille ----
      const k = v.k == null ? 1 : c01(v.k);
      const lit = running ? N.slits : state === "starting" ? k * N.slits : state === "stopping" ? (1 - k) * N.slits : 0;
      let qp = c01(v.query || 0);
      { const qn0 = Math.max(0, +v.queue || 0), sv0 = Math.max(0, Math.min(qn0, +v.served || 0)), f0 = sv0 - Math.floor(sv0); if (running && f0 > 0 && f0 < 1) qp = Math.max(qp, f0); }
      const band = running && qp > 0.28 && qp < 0.78 ? seq(qp, 0.28, 0.78) * (N.slits + 3) - 1.5 : -9;
      let dirty = false;
      for (let i = 0; i < N.slits; i++) {
        // 0 = dim, 1 = lit, up to 2 = the brighter band of a query passing
        let b = c01(lit - i);
        if (band > -5) b += Math.max(0, 1 - Math.abs(i - band) / 1.6);
        b = Math.round(b * 24) / 24;
        if (b !== slitK[i]) {
          slitK[i] = b;
          if (b <= 1) tmpC2.copy(C.slitOff).lerp(C.slitOn, b);
          else tmpC2.copy(C.slitOn).lerp(C.slitHot, b - 1);
          if (foreign) tmpC2.multiplyScalar(0.85);
          for (let j = 0; j < units; j++) slits.setColorAt(j * N.slits + i, tmpC2);
          dirty = true;
        }
      }
      if (dirty) slits.instanceColor.needsUpdate = true;

      // ---- (Version 8) the queue: cards arrive (queue, a count; its fraction is the card on its
      // way in from off the picture), wait in a line and go in (served, a count; its fraction is the
      // card going in, then the rows coming out). Nothing is remembered: the two numbers say it all
      const qn = Math.max(0, +v.queue || 0), sv = Math.max(0, Math.min(qn, +v.served || 0));
      const stall = c01(+v.stall || 0);
      const first = Math.floor(sv);
      let qServe = 0;
      for (let i = 0; i < QUEUE.n; i++) {
        const j = first + i, m = qcards[i];
        const arr = c01(qn - j), srv = c01(sv - j);
        if (!(arr > 0.001) || srv >= 0.42 || e < 1 || all < 0.004) {
          m.visible = false;
          continue;
        }
        let op = 1;
        if (srv > 0) {
          // from the head of the line into the unit's left end
          slotAt(0, qa);
          m.position.copy(qa).lerp(qIn, U.inOut(seq(srv, 0, 0.36)));
          op = 1 - seq(srv, 0.3, 0.42);
          qServe = srv;
        } else {
          slotAt(Math.max(0, j - sv), qb, stall);
          if (arr < 1) {
            qa.set(qb.x + QUEUE.from[0], qb.y + QUEUE.from[1], qb.z + QUEUE.from[2]);
            m.position.copy(qa).lerp(qb, U.out(arr));
            op = seq(arr, 0, 0.3);
          } else m.position.copy(qb);
        }
        m.visible = true;
        // a stalled card is a little dimmer: it is not getting in
        m.material.opacity = op * all * (1 - 0.25 * (srv > 0 ? 0 : stall));
      }
      // the card being served drives the rows out (and the band over the slits)
      if (qServe > 0 && running) qp = Math.max(qp, qServe);

      // ---- a query in, rows out ----
      const qOn = qp > 0.001 && qp < 0.999 && e >= 1;
      card.visible = qOn && qp < 0.42 && !(qServe > 0);
      if (card.visible) {
        // (integration) it comes from further off, in front of the next bay (never through it),
        // and turns in to the unit's left end
        const inK = U.inOut(seq(qp, 0.02, 0.38));
        // (deck 6: a phone's frame is narrow, so there the card starts nearer, in front and a little
        // above, where the portrait picture has room, and is seen all the way in)
        const sx = narrow ? -N.BW / 2 - 0.7 : -N.BW / 2 - 2.0, sz = narrow ? 2.6 : 1.7, sy = narrow ? 0.7 : 0.25;
        card.position.set(lerp(sx, -N.BW / 2 - 0.16, inK), midY + sy * (1 - inK), lerp(sz, 0.14, U.out(inK)));
        card.material.opacity = seq(qp, 0.02, 0.1) * (1 - seq(qp, 0.33, 0.41)) * all;
      }
      rows.visible = qOn && qp > 0.45;
      if (rows.visible) {
        for (let i = 0; i < 3; i++) {
          const rk = U.out(seq(qp, 0.46 + i * 0.09, 0.74 + i * 0.09));
          // (deck 6: a phone draws the answer rows bigger, so they read at its size)
          const rz = narrow ? 1.7 : 1;
          rowP.set(lerp(N.BW / 2 + 0.1, N.BW / 2 + 0.1 + 0.42 * rz, rk), midY + (0.13 - i * 0.13) * rz, 0.14);
          rowS.set(Math.max(0.001, rk) * rz, (rk > 0 ? 1 : 0.001) * rz, 1);
          rows.setMatrixAt(i, rowM.compose(rowP, rowQ, rowS));
        }
        rows.instanceMatrix.needsUpdate = true;
        rows.material.opacity = (1 - seq(qp, 0.93, 0.999)) * all;
      }

      // ---- (Version 8) the clusters: blocks on the lid; a fraction is the block sliding in (or out) ----
      const nb = v.blocks == null ? 1 : Math.max(0, Math.min(3, +v.blocks || 0));
      for (let i = 0; i < 3; i++) {
        const B = blocks[i], k = c01(nb - i);
        const a = seq(k, 0, 0.4) * fa;
        const x = BLK.x[i] + BLK.from[i] * BLK.slide * (1 - U.out(k));
        if (a !== B.a) kit.fade(B.g, (B.a = a));
        if (x !== B.x) B.g.position.x = B.x = x;
        const lit = running || state === "starting" ? 1 : 0;
        if (lit !== B.on) {
          B.on = lit;
          B.strip.material.color.copy(lit ? C.slitOn : C.slitOff);
        }
      }

      // ---- (Version 8) the tag chip, its word wide only ----
      const ta = c01(v.tag || 0) * fa, tg = c01(v.tagGlow || 0), tw = !narrow && v.tagWord ? String(v.tagWord) : null;
      if (tw && !tagWords[tw]) {
        const t = kit.text(tw, { size: 0.105, font: "mono", color: "bone" });
        t.position.set(0, 0, 0.003);
        t.visible = false;
        tagG.add(t);
        tagWords[tw] = t;
      }
      if (ta !== tagState.a || tg !== tagState.glow || tw !== tagState.word) {
        tagState.a = ta;
        tagState.glow = tg;
        tagState.word = tw;
        for (const w in tagWords) tagWords[w].visible = false;
        kit.fade(tagG, ta);
        if (ta > 0.004) {
          tagPlateMat.color.copy(col("#1b192b")).lerp(C.ring, 0.35 * tg);
          if (tagRim.material) tagRim.material.opacity = (0.6 + 0.4 * tg) * ta;
          if (tw) {
            const t = tagWords[tw];
            kit.fade(t, ta);
            t.scale.setScalar(1 + 0.08 * tg);
          }
        }
      }

      // ---- the cost counter ----
      const show = c01(v.costShow || 0) * (e >= 1 ? 1 : 0) * all;
      if (show > 0.004 && !meter) {
        meter = costMeter(kit, g, COST);
        // (Version 7) the page finds the counter by its key (a step's ⊕: "cost.analytics")
        if (o.key && meter.label && meter.label.el) {
          meter.label.el.dataset.key = "cost." + o.key;
        }
      }
      if (meter) {
        const hi = !!narrow && (v.costHigh || 0) > 0.5;
        if (meter._hi !== hi) {
          meter._hi = hi;
          const q = hi ? COST_HI : COST;
          meter.label.at(q[0], q[1], q[2]);
          meter.label._dirty = true;
          was.stem = null;
        }
        const waste = c01(v.costWaste || 0);
        const now = v.t != null ? v.t : typeof performance !== "undefined" ? performance.now() / 1000 : 0;
        meter.set(v.cost || 0, show, waste, v.costLine || null, state !== "stopped", now, !!v.reduced || !!(D.cine && D.cine.held), v.costSay || "");
        const sk = show > 0.004 ? (waste > 0.5 ? "w" : "b") : "";
        if (sk !== was.stem) {
          was.stem = sk;
          const si = meter._hi ? I.stemHi : I.stem;
          LS.show(I.stem, 1, !!sk && si === I.stem);
          LS.show(I.stemHi, 1, !!sk && si === I.stemHi);
          if (sk) LS.color(si, 1, sk === "w" ? C.fail : C.stem);
        }
      }
      LS.mesh.visible = was.any || !!was.stem; // nothing of it shows while it is only planned
      LS.flush();
      return api;
    },
  };
  api.set({});
  return api;
};
// the numbers, for a scene that needs them (a camera that frames a unit, a creature that sits on it)
D.parts.unit.dims = N;

// ---------------------------------------------------------------------------
// Removed in Round 8 (ROUND8-GROUNDED 9.2). A scene that still calls one fails, by name.
// (Two of the names are words the deck no longer says, so they are spelled in two pieces here.)
// ---------------------------------------------------------------------------
const REMOVED = ["warehouse", "blue" + "print", "lect" + "ern", "cable", "site", "warehouseToken"];
for (const name of REMOVED)
  D.parts[name] = function () {
    throw new Error("Deck.parts." + name + " was removed in Round 8. The warehouse is Deck.parts.unit(kit, opts)" + (name === "warehouseToken" ? ": use Deck.parts.unit(kit, { scale: 0.4 })" : name === "site" ? "; it stands in a bay of Deck.parts.platform" : "") + " (design/api/unit.md)");
  };

// ---------------------------------------------------------------------------
// Deck.createSequence(form): the create, beat by beat, from one 0..1 value (GROUNDED section 5).
// Each beat is tied to the real event that causes it, so a scene never re-times it.
//   form  "short"     7.0 s, one step (5.1): Creating... to two units side by side
//         "recorded"  5.5 s, the step after the short form: the state file, then the first query
//         "full"      26 s over several steps (5.2, F1 to F13)
//   opts  pace   clock minutes that pass in one second once it is Running (default 2), for the cost
// Returns { form, seconds, beats, span(a, b), at(k) }.
//   beats        [{ id, t0, t1, cause }]: the table, in seconds
//   span(a, b)   [k0, k1]: the part of 0..1 that beats a to b take. For a step that plays three
//                beats:  const [k0, k1] = seq.span("creating", "lands");  seq.at(U.lerp(k0, k1, s.at(i)))
//   at(k)        one record of everything, at k of the whole form (see design/api/unit.md)
// ---------------------------------------------------------------------------
const FORMS = {
  short: {
    done: ["confirm", "applying"],
    beats: [
      ["creating", 0.6, "the apply's first line: Creating..."],
      ["request", 1.4, "the one create request, sent to Databricks"],
      ["lands", 0.8, "Databricks accepts it: the warehouse exists"],
      ["starting", 1.8, "Starting; Terraform reads until it is Running"],
      ["running", 0.6, "Running; the apply's second line: Creation complete"],
      ["finished", 1.0, "the apply's last line; the run is Finished"],
      ["hold", 0.8, "two units side by side"],
    ],
  },
  recorded: {
    done: ["confirm", "applying", "creating", "request", "lands", "listed", "starting", "running", "complete", "finished"],
    after: 3.0, // seconds it has been Running when this form starts (the end of the short form)
    beats: [
      ["record", 3.0, "the new state is written to the state file"],
      ["query", 2.5, "the data science team runs its first query"],
    ],
  },
  full: {
    done: [],
    beats: [
      ["confirm", 2.0, "the teammate clicks Confirm"],
      ["applying", 1.5, "Confirmed, Preparing, Applying"],
      ["creating", 1.0, "the apply's first line: Creating..."],
      ["request", 2.5, "the one create request, sent to Databricks"],
      ["lands", 1.5, "the API's answer: an id, and the warehouse is Starting"],
      ["listed", 2.0, "the warehouse is now in the workspace's list"],
      ["starting", 3.0, "the provider reads the warehouse until it is Running"],
      ["running", 1.0, "Running"],
      ["complete", 1.5, "the apply's second line: Creation complete"],
      ["record", 3.0, "the new state is written to the state file"],
      ["finished", 1.0, "the apply's last line; the run is Finished"],
      ["query", 2.5, "the data science team runs its first query"],
      ["autostop", 3.5, "Auto Stop: ten idle minutes, then Stopping, Stopped"],
    ],
  },
};
D.createSequence = function (form, opts) {
  const F = FORMS[form || "short"];
  if (!F) throw new Error('Deck.createSequence: no form "' + form + '" (short, recorded, full)');
  opts = opts || {};
  const pace = opts.pace > 0 ? opts.pace : 2;
  const B = Object.create(null), beats = [];
  let T1 = 0;
  for (const [id, dur, cause] of F.beats) {
    const b = { id, t0: T1, t1: T1 + dur, cause };
    B[id] = b;
    beats.push(b);
    T1 += dur;
  }
  const done = new Set(F.done);
  // P(t, id, a, b): how far time t is through the part [a, b] (0..1) of that beat. A beat this
  // form does not have counts as finished if it lies before the form, and as not begun if after
  const P = (t, id, a, b) => {
    const q = B[id];
    if (!q) return done.has(id) ? 1 : 0;
    const d = q.t1 - q.t0;
    return seq(t, q.t0 + d * (a || 0), q.t0 + d * (b == null ? 1 : b));
  };
  const past = (t, id, a) => P(t, id, a, a + 1e-4) >= 1; // has time passed point a of that beat
  const full = form === "full";
  const nReads = full ? 3 : 2;
  const api = {
    form: form || "short", seconds: T1, beats, pace,
    span(a, b) {
      b = b == null ? a : b;
      if (!B[a] || !B[b]) throw new Error('Deck.createSequence("' + api.form + '"): no beat "' + (B[a] ? b : a) + '". Beats: ' + beats.map((q) => q.id).join(", "));
      return [B[a].t0 / T1, B[b].t1 / T1];
    },
    at(k) {
      const t = c01(k) * T1;
      let beat = beats[beats.length - 1];
      for (const q of beats)
        if (t < q.t1) {
          beat = q;
          break;
        }
      const lands = P(t, "lands"), isRunning = past(t, "running", 0);
      // Auto Stop (full form only): ten idle minutes, then Stopping, then Stopped
      const idle = P(t, "autostop", 0, 0.62), stopK = P(t, "autostop", 0.62, 0.88);
      let state = "stopped", sk = 1, word = null;
      if (lands >= 1) {
        if (!isRunning) (state = "starting"), (sk = P(t, "starting")), (word = "Starting");
        else if (stopK >= 1) word = "Stopped";
        else if (stopK > 0) (state = "stopping"), (sk = stopK), (word = "Stopping");
        else (state = "running"), (word = "Running");
      }
      // the clock since it was Running, in minutes, and what that has cost
      const sinceRun = B.running ? Math.max(0, t - B.running.t0) : done.has("running") ? (F.after || 0) + t : 0;
      let minutes = sinceRun * pace;
      if (B.autostop && t > B.autostop.t0) minutes = (B.autostop.t0 - B.running.t0) * pace + 10 * idle + 0.5 * stopK; // ten idle minutes, half a minute to stop
      // the apply's three lines: Creating... | Creation complete after 9s | Apply complete!
      const line = [P(t, "creating", 0, 0.6), B.complete ? P(t, "complete", 0, 0.4) : P(t, "running", 0.1, 0.7), P(t, "finished", 0, 0.4)];
      // Spacelift's word for the run
      let chip = "Unconfirmed";
      if (past(t, "confirm", 0.7)) chip = "Confirmed";
      if (past(t, "applying", 0.05)) chip = "Preparing";
      if (past(t, "applying", 0.5)) chip = "Applying";
      if (past(t, "finished", 0.35)) chip = "Finished";
      const reads = [];
      for (let i = 0; i < nReads; i++) {
        // short: they leave at 3.2 s and 4.0 s (0.4 s and 1.2 s into Starting); full: one a second
        const a = full ? (0.1 + i) / 3 : (0.4 + i * 0.8) / 1.8, len = full ? 0.8 / 3 : 0.6 / 1.8;
        reads.push(P(t, "starting", a, Math.min(1, a + len)));
      }
      const dotOn = P(t, "creating", full ? 0.3 : 0.5, 1) * (1 - P(t, "lands", 0, 0.25));
      // the figure is the cost at the whole minute (polish 3.1: figures step by five cents), so a
      // create that takes seconds reads $0.00, as its clock (10:00) says
      const cost = D.cost(Math.floor(minutes + 1e-6) / 60);
      return {
        t, k: c01(k), beat: beat.id, beatK: seq(t, beat.t0, beat.t1), cause: beat.cause,
        // the screen
        chip, line, lines: line[0] + line[1] + line[2],
        press: U.inOut(P(t, "confirm", 0.1, 0.55)), pressed: past(t, "confirm", 0.55) && !past(t, "confirm", 0.7) ? 1 : 0, confirmed: U.out(P(t, "confirm", 0.75, 1)),
        listed: B.listed ? P(t, "listed", 0, 0.4) : P(t, "starting", 0, 0.15), word, idleMinutes: 10 * idle,
        // the picture
        request: U.inOut(P(t, "request")), requestOn: dotOn, cam: U.inOut(P(t, "request")),
        bay: U.out(P(t, "lands", 0, 0.4)) * (1 - P(t, "starting", 0.3, 1)),
        reads, readOn: reads.map((r) => (r > 0 && r < 1 ? 1 : 0)),
        stateDot: U.inOut(P(t, "record", 0, 0.4)), stateDotOn: P(t, "record", 0, 0.05) * (1 - P(t, "record", 0.4, 0.5)),
        lock: P(t, "record", 0.3, 0.4) * (1 - P(t, "record", 0.75, 0.85)), row: U.out(P(t, "record", 0.4, 0.62)), version: U.out(P(t, "record", 0.45, 0.75)), thread: U.inOut(P(t, "record", 0.58, 0.98)),
        minutes, cost,
        // the unit: pass it to w.set (add t and reduced)
        unit: {
          plan: 1 - P(t, "lands", 0.15, 0.85), exist: P(t, "lands", 0, 0.95),
          write: P(t, "lands", 0, 0.1) * (1 - (B.listed ? P(t, "listed", 0, 0.3) : P(t, "starting", 0, 0.25))),
          state, k: sk, query: P(t, "query"), record: P(t, "record", 0.5, 0.6),
          cost, costShow: isRunning ? P(t, "running", 0, 0.5) : 0,
        },
      };
    },
  };
  return api;
};
