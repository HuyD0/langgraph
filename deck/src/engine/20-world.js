// The world: one long drafting floor. Stations stand along the X axis, a teal guide line runs
// past them, and one camera flies from stop to stop. The floor, the guide line and the props
// never change; the MOOD does (Round 8, design/ROUND8-ZONES.md): sky, fog, grid, light and air
// are blended from one named set of values (Deck.moods, in 00-core.js) to the next as the
// camera travels, so each place on the journey has its own feel.
// Also here: what counts as a narrow screen (W.narrow) and the camera pose for it (W.pose): a cams
// entry may carry a `phone` pose, and `exact: true` switches off the automatic widening.

const D = Deck, U = D.util, kit = D.kit;
const W = (D.world = { ok: false });

let renderer, scene, camera, key, rim, hemi, fog;
// widen: 1 = the automatic widening for a narrow window is on for this pose, 0 = off (exact: true)
const cur = { pos: null, look: null, fov: 34, fogN: 30, fogF: 120, widen: 1 };
const from = { pos: null, look: null, fov: 34, fogN: 30, fogF: 120, widen: 1 };
const to = { pos: null, look: null, fov: 34, fogN: 30, fogF: 120, widen: 1 };
let fly = { u: 1, dur: 1, lift: 0 };
const shift = { x: 0, y: 0, tx: 0, ty: 0 };
const focus = { x: 0, tx: 0 };

// ---------------------------------------------------------------------------
// A narrow screen, and the camera pose for it
//   W.narrow            true when the window is 760px wide or less: the page's own rule for its
//                       phone layout (style.css: @media (max-width: 760px)), where the words sit
//                       above and below the picture. The phone the tools test is 400 x 860.
//                       Everything in the world that differs on a phone reads this one value: the
//                       camera pose, the bolder zone patterns, where a zone's name sits, the air.
//   W.pose(cam, narrow) the pose a cams entry gives on this screen (narrow: default W.narrow).
//                       cam: { pos, look, fov, fog, exact, phone }. On a narrow screen `phone`
//                       replaces what it names and the rest falls back to the wide pose:
//                         phone: { pos, look, fov, fog, exact }   any subset
//                         phone: { look, k }    no pos: the camera keeps the wide pose's direction,
//                                               k times as far from the phone's look point (k: 1)
//                         phone: [k, dx, dy, dz]   the short form: the same, with the look point
//                                               moved by (dx, dy, dz)
//                       exact: true (on the pose, or inside phone for the phone only) switches off
//                       the automatic widening below: the camera is where the pose says.
//                       Returns a new { pos, look, fov, fog, exact, phone: true | false }.
// The widening: a pose is composed for a window 3:2 or wider. In a narrower window the engine
// keeps (almost) the same sideways view: it opens the lens, up to 60 degrees, then steps the
// camera back for the rest. A phone pose is widened too unless it says exact: true.
// ---------------------------------------------------------------------------
W.NARROW_MAX = 760;
Object.defineProperty(W, "narrow", { get: () => typeof window !== "undefined" && window.innerWidth <= W.NARROW_MAX });
W.pose = function (c, narrow) {
  if (narrow == null) narrow = W.narrow;
  const ph = narrow ? c.phone : null;
  const out = { pos: c.pos, look: c.look, fov: c.fov || 34, fog: c.fog, exact: !!c.exact, phone: false };
  if (!ph) return out;
  out.phone = true;
  let k = 1, pos = null;
  if (Array.isArray(ph)) {
    k = ph[0] || 1;
    out.look = [c.look[0] + (ph[1] || 0), c.look[1] + (ph[2] || 0), c.look[2] + (ph[3] || 0)];
  } else {
    if (ph.look) out.look = ph.look;
    if (ph.k != null) k = ph.k;
    if (ph.pos) pos = ph.pos;
    if (ph.fov) out.fov = ph.fov;
    if (ph.fog) out.fog = ph.fog;
    if (ph.exact != null) out.exact = !!ph.exact;
  }
  out.pos = pos || [0, 1, 2].map((i) => out.look[i] + (c.pos[i] - c.look[i]) * k);
  return out;
};

// ---------------------------------------------------------------------------
// Moods
//   W.mood(name, seconds)            blend to a mood over that many seconds (0: at once)
//   W.mood(name, { instant, dur })   the same, spelled out
//   W.moodName                       the mood the world is in, or on its way to
//   W.moodMix(name)                  0..1: how much of that mood is on screen now (zones use it:
//                                    the dial's sweep waits in "held", the yard's ripple stops in "night")
//   W.moodFor(scene, step)           which mood a step asks for (see below)
//   W.moodBlend(name, k)             (Version 7) the light inside one step: on top of the step's
//                                    own mood, blend k (0..1) of another mood. A pure function of
//                                    k, so a still picture at any p is right: job.11 "morning going
//                                    to afternoon" is W.moodBlend("afternoon", k), manual.0's night
//                                    that deepens W.moodBlend("deepnight", k). k 0 (or name null):
//                                    no blend. The shared place calls it every frame from o.light
//                                    (05-place.js) and resets it to 0 for a step that says nothing
// The engine sets the mood itself whenever the camera goes to a step (W.flyTo, W.jump), so a
// scene only NAMES its mood:  mood: "desk"  on the scene, or on one step to override it there.
//   W.lift                           0..1: how far the grounds are lifted towards daylight now (the
//                                    moods' `lift`, blended; zones read it: firstlight, morning)
// A mood is 56 numbers (colours as sRGB values 0..1); blending is a plain lerp of two such rows
// into a third, made once: nothing is allocated while a blend runs.
// ---------------------------------------------------------------------------
const MN = 56;
const I = { top: 0, mid: 3, hor: 6, band: 9, fog: 10, fogN: 13, fogF: 14, floor: 15, minor: 18, minorA: 21, major: 22, majorA: 25, key: 26, keyI: 29, keyFrom: 30, hemi: 33, hemiI: 36, rim: 37, rimI: 40, exp: 41, air: 42, airA: 45, airN: 46, drift: 47, low: 50, lift: 51, fill: 52, fillI: 55 };
const hexTo = (hex, a, i) => {
  const n = parseInt(String(hex).slice(1), 16);
  a[i] = ((n >> 16) & 255) / 255;
  a[i + 1] = ((n >> 8) & 255) / 255;
  a[i + 2] = (n & 255) / 255;
};
const PACK = Object.create(null);
function pack(name) {
  if (PACK[name]) return PACK[name];
  const m = D.moods[name], a = new Float32Array(MN);
  hexTo(m.sky[0], a, I.top);
  hexTo(m.sky[1], a, I.mid);
  hexTo(m.sky[2], a, I.hor);
  a[I.band] = m.band;
  hexTo(m.fogColor, a, I.fog);
  a[I.fogN] = m.fog[0];
  a[I.fogF] = m.fog[1];
  hexTo(m.floor, a, I.floor);
  hexTo(m.minor[0], a, I.minor);
  a[I.minorA] = m.minor[1];
  hexTo(m.major[0], a, I.major);
  a[I.majorA] = m.major[1];
  hexTo(m.key[0], a, I.key);
  a[I.keyI] = m.key[1];
  for (let k = 0; k < 3; k++) a[I.keyFrom + k] = m.keyFrom[k];
  hexTo(m.hemi[0], a, I.hemi);
  a[I.hemiI] = m.hemi[1];
  hexTo(m.rim[0], a, I.rim);
  a[I.rimI] = m.rim[1];
  a[I.exp] = m.exposure;
  hexTo(m.air ? m.air[0] : "#d8d8e8", a, I.air);
  if (m.air) {
    a[I.airA] = m.air[1];
    a[I.airN] = m.air[2];
    for (let k = 0; k < 3; k++) a[I.drift + k] = m.air[3 + k];
  }
  a[I.low] = m.keyFrom[1] < 9 ? 1 : 0; // a low sun: long shadows, so the shadow camera is widened
  a[I.lift] = m.lift || 0;
  hexTo(m.fill ? m.fill[0] : m.hemi[0], a, I.fill);
  a[I.fillI] = m.fill ? m.fill[1] : 0;
  return (PACK[name] = a);
}
const M = {
  name: "ticket", fromName: "ticket", from: new Float32Array(MN), to: null, cur: new Float32Array(MN),
  u: 1, dur: 1.2, follow: false, dip: false, dirty: true, cellA: [1, 4], cellB: [1, 4], wide: null, warned: Object.create(null),
  // (Version 7) the blend inside a step (W.moodBlend): the other mood's row and how much of it
  over: null, overName: null, overK: 0,
};
// a mood that counts as another for the zones' own motion (W.moodMix): the deepening night is night
const MOOD_LIKE = { deepnight: "night" };
// the parts of the world a mood drives (made in W.init and W.buildFloor)
const SKY = { uTop: { value: null }, uMid: { value: null }, uHorizon: { value: null }, uBelow: { value: null }, uBand: { value: 0.4 }, uShade: { value: 0 }, uRes: { value: null }, uTall: { value: 0 } };
const GRID = { uFloor: { value: null }, uMinor: { value: null }, uMajor: { value: null }, uMinorA: { value: 0.6 }, uMajorA: { value: 0.34 }, uCell: { value: null }, uGridMix: { value: 0 }, uShadeF: { value: 0 } };
const AIR = {
  uColor: { value: null }, uAlpha: { value: 0 }, uCount: { value: 0 }, uSize: { value: 2 }, uTime: { value: 0 }, uTwinkle: { value: 0.3 },
  uFocus: { value: null }, uOff: { value: null }, uBox: { value: null }, uPhone: { value: 0 }, uStreak: { value: 0 },
};
const AIR_MAX = 240;

W.moods = D.moods;
Object.defineProperty(W, "moodName", { get: () => M.name });
W.mood = function (name, opt) {
  if (!D.moods[name]) {
    if (!M.warned[name]) {
      M.warned[name] = true;
      D.fail("mood", new Error('unknown mood "' + name + '" (using "ticket")'));
    }
    name = "ticket";
  }
  let instant = false, dur = 1.2, follow = false;
  if (typeof opt === "number") {
    dur = opt;
    instant = !(opt > 0);
  } else if (opt) {
    instant = !!opt.instant;
    if (opt.dur > 0) dur = opt.dur;
    follow = !!opt.flight;
  }
  // still pictures and reduced motion land on the mood at once
  if (D.state && (D.state.still || D.state.reduced)) instant = true;
  const row = pack(name), cells = D.moods[name].cells;
  if (instant) {
    M.name = M.fromName = name;
    M.to = row;
    M.from.set(row);
    M.cur.set(row);
    M.u = 1;
    M.follow = M.dip = false;
    M.cellA = M.cellB = cells;
    M.dirty = true;
    return W;
  }
  if (name === M.name) return W; // already there, or on its way
  // a new mood: start from what is on screen now
  M.from.set(M.cur);
  if (M.u < 1 && U.inOut(M.u) > 0.5) M.cellA = M.cellB;
  M.cellB = cells;
  M.fromName = M.u >= 1 ? M.name : "";
  M.name = name;
  M.to = row;
  M.u = 0;
  M.dur = Math.max(0.05, dur);
  M.follow = M.dip = follow;
  M.dirty = true;
  return W;
};
Object.defineProperty(W, "lift", { get: () => M.cur[I.lift] });
W.moodMix = function (name) {
  const e = M.u >= 1 ? 1 : U.inOut(M.u);
  const is = (n) => n === name || MOOD_LIKE[n] === name;
  const base = (is(M.name) ? e : 0) + (is(M.fromName) && !is(M.name) ? 1 - e : 0);
  // a blend inside the step takes its share from whatever the mood is now
  return base * (1 - M.overK) + (M.overK > 0 && is(M.overName) ? M.overK : 0);
};
// (Version 7) the light inside one step: blend k of another mood on top of the step's own.
// Safe every frame; it touches the world only when the name or k changed
W.moodBlend = function (name, k) {
  let kk = !name || !(k > 0) ? 0 : k > 1 ? 1 : k;
  if (kk > 0 && !D.moods[name]) {
    if (!M.warned[name]) {
      M.warned[name] = true;
      D.fail("mood", new Error('W.moodBlend: unknown mood "' + name + '"'));
    }
    kk = 0;
  }
  kk = Math.round(kk * 400) / 400;
  const nm = kk > 0 ? name : null;
  if (nm === M.overName && kk === M.overK) return W;
  M.overName = nm;
  M.overK = kk;
  M.over = nm ? pack(nm) : null;
  M.dirty = true;
  return W;
};

// Which mood a step asks for, most specific first:
//   the step's own `mood`, the scene's `mood`, the mood of the step's zone (its own `zone`, else
//   the scene's: Deck.zoneFor), then "ticket".
// The deck is one overview: its scenes name their mood or their zone, and there are no levels.
// Only for the Round 7 scenes that are still in the tree (they name neither) two more places are
// looked in before "ticket": the table below, then the mood their chapter had.
// A detail scene (a deck may have none) takes its stop's mood as the story leaves it.
const OLD_CHAPTER_MOOD = { system: "survey" };
// the Round 7 stops, by scene id: "<mood>" or ["<mood>", { <step>: "<mood>" }]
W.placeMoods = {
  "s-map": "survey",
  "s-what-how": "github",
  "s-runner": "spacelift",
  "s-providers": "gate",
  "s-layers": "databricks",
  "s-record": ["azure", { 5: "survey" }],
  incident: ["night", { 0: "ticket", 4: "ticket" }],
  truths: "ticket",
  yaml: "desk",
  validate: "checkpoint",
  runbook: "drafting",
  module: "bench",
  test: "bench",
  provider: "gate",
  plan: "projection",
  approve: ["held", { 2: "crosswind", 3: "crosswind" }],
  apply: ["build", { 0: "projection" }],
  remove: "crosswind",
  drift: ["night", { 2: "databricks", 3: "databricks", 4: "databricks" }],
  lost: ["void", { 3: "vault" }],
  review: "review",
  platform: ["firstlight", { 0: "night", 4: "morning" }],
};
W.moodFor = function (sc, beat) {
  if (!sc) return "ticket";
  if (sc.act === "detail") {
    const st = D.stations && D.stations[sc.station], story = st && D.byId[st.story];
    return story && story !== sc ? W.moodFor(story, story.beats.length - 1) : "ticket";
  }
  const b = sc.beats && sc.beats[beat];
  if (b && b.mood) return b.mood;
  if (sc.mood) return sc.mood;
  // the zone the step is in: its own `zone` (false or null there: none, all four are in view), else the scene's
  const zid = b && "zone" in b ? b.zone : sc.zone;
  if (typeof zid === "string" && D.zones[zid]) return D.zones[zid].mood;
  const pm = W.placeMoods[sc.id];
  if (pm) return typeof pm === "string" ? pm : (pm[1] && pm[1][beat]) || pm[0];
  return OLD_CHAPTER_MOOD[sc.chapter] || "ticket";
};
// the mood of the step the deck is on now (S.idx and S.beat are set before the camera is sent)
function placeMood(opt) {
  if (!D.order || !D.state || !D.current) return;
  const sc = D.current();
  if (sc) W.mood(W.moodFor(sc, D.state.beat), opt);
}

function applyMood() {
  const e = M.u >= 1 ? 1 : U.inOut(M.u), c = M.cur, a = M.from, b = M.to;
  for (let i = 0; i < MN; i++) c[i] = a[i] + (b[i] - a[i]) * e;
  // (Version 7) the blend inside a step (W.moodBlend), on top of whatever the mood is now
  if (M.over && M.overK > 0) for (let i = 0; i < MN; i++) c[i] += (M.over[i] - c[i]) * M.overK;
  const SR = THREE.SRGBColorSpace;
  fog.color.setRGB(c[I.fog], c[I.fog + 1], c[I.fog + 2], SR);
  scene.background.copy(fog.color);
  hemi.color.setRGB(c[I.hemi], c[I.hemi + 1], c[I.hemi + 2], SR);
  hemi.intensity = c[I.hemiI];
  key.color.setRGB(c[I.key], c[I.key + 1], c[I.key + 2], SR);
  key.intensity = c[I.keyI];
  rim.color.setRGB(c[I.rim], c[I.rim + 1], c[I.rim + 2], SR);
  rim.intensity = c[I.rimI];
  renderer.toneMappingExposure = c[I.exp];
  // long shadows need a wider shadow camera (kept wide while either end of a blend is a low sun)
  const wide = b[I.low] > 0.5 || (e < 1 && a[I.low] > 0.01);
  if (wide !== M.wide) {
    M.wide = wide;
    const sc = key.shadow.camera;
    sc.left = wide ? -26 : -17;
    sc.right = wide ? 26 : 17;
    sc.top = wide ? 18 : 15;
    sc.bottom = wide ? -18 : -15;
    sc.updateProjectionMatrix();
  }
  if (SKY.uTop.value) {
    SKY.uTop.value.set(c[I.top], c[I.top + 1], c[I.top + 2]);
    SKY.uMid.value.set(c[I.mid], c[I.mid + 1], c[I.mid + 2]);
    SKY.uHorizon.value.set(c[I.hor], c[I.hor + 1], c[I.hor + 2]);
    SKY.uBelow.value.set(c[I.fog], c[I.fog + 1], c[I.fog + 2]);
    SKY.uBand.value = c[I.band];
    // a bright horizon (first light, morning) is dimmed where the page's words sit; the dark moods are not touched
    const hl = 0.2126 * Math.pow(c[I.hor], 2.2) + 0.7152 * Math.pow(c[I.hor + 1], 2.2) + 0.0722 * Math.pow(c[I.hor + 2], 2.2);
    SKY.uShade.value = 0.7 * U.smooth((hl - 0.03) / 0.05);
    // the same for a lifted floor (first light, morning): where the page's words sit the floor stays
    // dark enough for the grey caption (it is the floor, not the sky, that fills a phone's picture)
    const fl = 0.2126 * Math.pow(c[I.floor], 2.2) + 0.7152 * Math.pow(c[I.floor + 1], 2.2) + 0.0722 * Math.pow(c[I.floor + 2], 2.2);
    GRID.uShadeF.value = 0.72 * U.smooth((fl - 0.012) / 0.035);
    GRID.uFloor.value.set(c[I.floor], c[I.floor + 1], c[I.floor + 2]);
    GRID.uMinor.value.set(c[I.minor], c[I.minor + 1], c[I.minor + 2]);
    GRID.uMajor.value.set(c[I.major], c[I.major + 1], c[I.major + 2]);
    GRID.uMinorA.value = c[I.minorA];
    GRID.uMajorA.value = c[I.majorA];
    // a change of cell size cross-fades between two line sets: it never slides
    const same = M.cellA[0] === M.cellB[0] && M.cellA[1] === M.cellB[1];
    GRID.uCell.value.set(M.cellA[0], M.cellA[1], M.cellB[0], M.cellB[1]);
    GRID.uGridMix.value = same ? 0 : e;
    AIR.uColor.value.set(c[I.air], c[I.air + 1], c[I.air + 2]);
    AIR.uAlpha.value = c[I.airA];
  }
  if (e >= 1) {
    M.cellA = M.cellB;
    M.fromName = M.name;
    M.follow = M.dip = false;
    M.dirty = false;
  }
}

// Optional painted horizons supplied by the host. Keep the existing sky, grid and
// lighting when running the plain deck or when an image cannot be decoded.
const horizons = new Map();
const vista = {
  uViewA: { value: null }, uViewB: { value: null }, uBlend: { value: 1 },
  uPan: { value: null }, uAspect: { value: null }, uFocusX: { value: null },
  uWeather: { value: null }, uInterior: { value: null },
};
function initHorizons() {
  for (const image of document.querySelectorAll("img[data-stations]")) {
    const texture = new THREE.Texture(image);
    for (const station of image.dataset.stations.split(" ")) horizons.set(station, texture);
  }
  if (horizons.size) {
    vista.uPan.value = new THREE.Vector2();
    vista.uAspect.value = new THREE.Vector2();
    vista.uFocusX.value = new THREE.Vector2();
    vista.uWeather.value = new THREE.Vector3();
    vista.uInterior.value = new THREE.Vector2();
  }
}
function updateHorizon(dt, quiet) {
  const next = horizons.get(D.current().station);
  if (!next || !next.image.complete || !next.image.naturalWidth) {
    vista.uAspect.value.set(0, 0);
    vista.uViewB.value = null;
    vista.uBlend.value = 1;
    return;
  }
  const { uViewA: a, uViewB: b, uAspect: aspect, uBlend: blend } = vista;
  if (b.value !== next) {
    // Rapid Back/Next keeps the nearer of the two views. Only two samplers,
    // independent of the number of stops. Upload each texture on first use.
    if (!next.version) next.needsUpdate = true;
    a.value = blend.value < 0.5 ? a.value : b.value || next;
    b.value = next;
    aspect.value.set(a.value.image.naturalWidth / a.value.image.naturalHeight,
      next.image.naturalWidth / next.image.naturalHeight);
    vista.uFocusX.value.set(Number(a.value.image.dataset.focus || 0.5), Number(next.image.dataset.focus || 0.5));
    vista.uInterior.value.set(Number(a.value.image.hasAttribute("data-room")), Number(next.image.hasAttribute("data-room")));
    vista.uWeather.value.set(Number(a.value.image.dataset.rain || 0), Number(next.image.dataset.rain || 0), 0);
    blend.value = a.value === next ? 1 : 0;
  }
  blend.value = quiet ? 1 : Math.min(1, blend.value + dt / 1.2);
  vista.uWeather.value.z = quiet ? 0 : D.state.t;
  // The distant buildings move a fraction as far as the foreground during a pan.
  vista.uPan.value.set(0.046 * Math.tanh((camera.position.x - cur.look.x) / 14),
    0.02 * Math.tanh((camera.position.y - cur.look.y - 7) / 12));
}

// The floor can fill the entire viewport on an overhead shot. Sample the same
// painting on both sides of the skyline, after fog and output colour conversion.
// No overlay pass: models and labels in front of either surface stay untouched.
function horizonShader() {
  if (!horizons.size) return "vec3 horizon(vec3 c) { return c; }";
  return `
uniform sampler2D uViewA, uViewB;
uniform vec2 uPan, uAspect, uFocusX, uInterior;
uniform vec3 uWeather;
uniform float uBlend;
vec2 viewUV(vec2 sp, float aspect, float focusX) {
  float ratio = uRes.x / (uRes.y * aspect);
  vec2 span = min(vec2(0.9, 1.95), vec2(1.95 * ratio, 0.9 / ratio));
  // Pin the subject of an ultrawide shot to the phone's viewing window.
  float center = mix(0.5, focusX, 1.0 - smoothstep(0.4, 0.9, span.x));
  center = clamp(center, 0.05 + span.x * 0.5, 0.95 - span.x * 0.5);
  return vec2(center, 0.62) + (sp - vec2(0.5, mix(0.79, 0.84, uTall))) * span + uPan;
}
vec3 horizon(vec3 base) {
  if (uAspect.y == 0.0) return base;
  vec2 sp = gl_FragCoord.xy / uRes;
  float sky = smoothstep(0.53, 0.77, sp.y);
  float header = 1.0 - 0.93 * smoothstep(0.89, 0.98, sp.y);
  float words = mix(smoothstep(0.32, 0.62, sp.x), 1.0, uTall);
  // A faint inverted reflection on the grid below the skyline.
  float room = mix(uInterior.x, uInterior.y, smoothstep(0.0, 1.0, uBlend));
  vec2 sampleAt = vec2(sp.x, max(sp.y, 0.95 - 0.53 * sp.y));
  sampleAt.y = mix(sampleAt.y, mix(0.79 + (sp.y - 0.62) * 0.98, 0.84 + (sp.y - 0.73) * 0.91, uTall), room);
  vec3 art = texture2D(uViewB, viewUV(sampleAt, uAspect.y, uFocusX.y)).rgb;
  if (uBlend < 1.0) {
    vec3 prev = texture2D(uViewA, viewUV(sampleAt, uAspect.x, uFocusX.x)).rgb;
    art = mix(prev, art, smoothstep(0.0, 1.0, uBlend));
  }
  // Rain is part of the distant view only. Each sloping lane has its own
  // phase and speed, with a thin bright head and a fading tail.
  float rain = mix(uWeather.x, uWeather.y, uBlend);
  if (rain > 0.0 && sky > 0.0) {
    float x = (sp.x * uRes.x / uRes.y - sp.y * 0.14 + uPan.x) * 52.0;
    float seed = fract(sin(floor(x) * 37.3) * 1984.17);
    float drop = fract(sp.y * 3.0 + seed * 7.0 + uWeather.z * (1.45 + seed));
    float lane = abs(fract(x) - 0.08 - 0.84 * seed);
    art += 0.15 * rain * sky * (1.0 - smoothstep(0.0, 0.046, lane)) * (1.0 - smoothstep(0.0, 0.09, drop));
  }
  float weight = mix(0.13 * smoothstep(0.02, 0.4, sp.y), 0.96, sky);
  weight = mix(weight, 0.96 * smoothstep(0.02, 0.36, sp.y), room);
  return mix(base, art, weight * header * mix(0.13, 1.0, words));
}`;
}

W.init = function (canvas) {
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
  } catch (e) {
    W.ok = false;
    return false;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  kit.init(renderer);

  scene = new THREE.Scene();
  scene.background = kit.color("fog");
  fog = scene.fog = new THREE.Fog(kit.color("fog"), cur.fogN, cur.fogF);

  camera = new THREE.PerspectiveCamera(34, 16 / 9, 0.1, 2400);
  cur.pos = new THREE.Vector3(0, 6, 22);
  cur.look = new THREE.Vector3(0, 1.5, 0);
  for (const p of [from, to]) {
    p.pos = cur.pos.clone();
    p.look = cur.look.clone();
  }

  hemi = new THREE.HemisphereLight(0xaab6ff, 0x0b0a16, 0.95);
  scene.add(hemi);
  key = new THREE.DirectionalLight(0xfff0dc, 2.5);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = -17;
  key.shadow.camera.right = 17;
  key.shadow.camera.top = 15;
  key.shadow.camera.bottom = -15;
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 70;
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.03;
  key.shadow.radius = 5;
  scene.add(key, key.target);
  rim = new THREE.DirectionalLight(0x34d8c4, 0.75);
  scene.add(rim, rim.target);
  W.below = new THREE.DirectionalLight(0x8fb4ff, 0.0);
  scene.add(W.below, W.below.target);

  initHorizons();
  SKY.uRes.value = new THREE.Vector2(1600, 900);
  for (const u of [SKY.uTop, SKY.uMid, SKY.uHorizon, SKY.uBelow, GRID.uFloor, GRID.uMinor, GRID.uMajor, AIR.uColor, AIR.uFocus, AIR.uOff]) u.value = new THREE.Vector3();
  GRID.uCell.value = new THREE.Vector4(1, 4, 1, 4);
  AIR.uBox.value = new THREE.Vector3(34, 10, 22);

  W.renderer = renderer;
  W.scene = scene;
  W.dispatch = D.createDispatch(scene);
  W.camera = camera;
  W.root = new THREE.Group(); // every station group goes in here
  scene.add(W.root);
  W.ok = true;
  W.mood("ticket", 0);
  applyMood();
  W.resize();
  return true;
};

// The floor: one lit plane. Its colour and its two sets of grid lines (minor and major) are drawn
// by a few lines added to the standard material's shader, from the world position, so the lines
// take the light and the shadows exactly as a printed floor would, a mood can change their colour,
// strength and cell size, and a change of cell size cross-fades. Colours are mixed as sRGB values
// (as the old canvas texture did), so the "ticket" mood is the floor the deck always had:
// base #11101f, a line every 1 unit in rgba(38,96,90,0.6), every 4 units in rgba(52,216,196,0.34).
function floorMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, GRID, vista);
    sh.uniforms.uRes = SKY.uRes;
    sh.uniforms.uTall = SKY.uTall;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vGridP;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvGridP = (modelMatrix * vec4(transformed, 1.0)).xz;");
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
varying vec2 vGridP;
uniform vec3 uFloor, uMinor, uMajor;
uniform float uMinorA, uMajorA, uGridMix, uShadeF, uTall;
uniform vec4 uCell;
uniform vec2 uRes;
${horizonShader()}
// how much of this pixel a line of the given width covers, for lines every "cell" units
float gridLine(vec2 p, float cell, float width) {
  vec2 d = abs(fract(p / cell - 0.5) - 0.5) * cell;
  vec2 fw = max(fwidth(p), vec2(1e-5));
  vec2 dw = max(vec2(width), fw);
  vec2 a = (1.0 - smoothstep(dw * 0.5 - fw * 0.5, dw * 0.5 + fw * 0.5, d)) * clamp(vec2(width) / dw, 0.0, 1.0);
  // far away a cell is smaller than a pixel: settle on the average cover, no shimmer
  a = mix(a, vec2(clamp(width / cell, 0.0, 1.0)), smoothstep(0.3, 0.9, fw / cell));
  return max(a.x, a.y);
}
vec3 gridColor(vec2 cells) {
  float mn = gridLine(vGridP, cells.x, 0.0234 * sqrt(cells.x));
  float mj = gridLine(vGridP, cells.y, 0.047 * sqrt(cells.y * 0.25));
  vec3 c = mix(uFloor, uMinor, uMinorA * mn * (1.0 - mj));
  return mix(c, uMajor, uMajorA * mj);
}
vec3 gridToLinear(vec3 c) {
  return mix(pow(c * 0.9478672986 + 0.0521327014, vec3(2.4)), c * 0.0773993808, vec3(lessThanEqual(c, vec3(0.04045))));
}`
      )
      .replace(
        "#include <map_fragment>",
        `vec3 gridC = gridColor(uCell.xy);
if (uGridMix > 0.001) gridC = mix(gridC, gridColor(uCell.zw), uGridMix);
diffuseColor.rgb = gridToLinear(gridC);`
      )
      .replace(
        "#include <opaque_fragment>",
        `// the words' corner (the same shape as the sky's): the top-left of a wide screen, the top of a tall one
if (uShadeF > 0.001) {
  vec2 sp = gl_FragCoord.xy / uRes;
  float words = mix((1.0 - smoothstep(0.42, 0.7, sp.x)) * smoothstep(0.42, 0.66, sp.y), smoothstep(0.58, 0.72, sp.y), uTall);
  outgoingLight *= 1.0 - uShadeF * words;
}
#include <opaque_fragment>`
      )
      .replace("#include <fog_fragment>", "#include <fog_fragment>\ngl_FragColor.rgb = horizon(gl_FragColor.rgb);");
  };
  m.customProgramCacheKey = () => "deck-floor-grid";
  return m;
}

// The same grid, lines only, for the underside of the floor: from below the
// paper is glass and you look up at the stop standing on it.
function underTexture() {
  const n = 512, cv = document.createElement("canvas");
  cv.width = cv.height = n;
  const c = cv.getContext("2d");
  c.clearRect(0, 0, n, n);
  c.fillStyle = "rgba(11,10,24,0.34)";
  c.fillRect(0, 0, n, n);
  const minor = n / 8;
  c.strokeStyle = "rgba(52,216,196,0.38)";
  c.lineWidth = 2;
  for (let i = 1; i < 8; i++) {
    if (i === 4) continue;
    c.beginPath();
    c.moveTo(i * minor, 0);
    c.lineTo(i * minor, n);
    c.moveTo(0, i * minor);
    c.lineTo(n, i * minor);
    c.stroke();
  }
  c.strokeStyle = "rgba(52,216,196,0.8)";
  c.lineWidth = 4;
  for (const v of [0, n / 2, n]) {
    c.beginPath();
    c.moveTo(v, 0);
    c.lineTo(v, n);
    c.moveTo(0, v);
    c.lineTo(n, v);
    c.stroke();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = kit.maxAniso;
  return tex;
}

// The sky: a dome whose colour depends only on how high you look. Below the horizon it is the
// fog colour; above it the horizon glow fades to the mid colour and then to the top colour, and
// "band" is how far up the glow reaches. Colours go to the screen as the sRGB values they are.
function skyMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { ...SKY, ...vista },
    side: THREE.BackSide,
    fog: false,
    depthWrite: false,
    toneMapped: false,
    vertexShader: "varying vec3 vDir;\nvoid main() {\n  vDir = position;\n  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);\n}",
    fragmentShader: `uniform vec3 uTop, uMid, uHorizon, uBelow;
uniform float uBand, uShade, uTall;
uniform vec2 uRes;
${horizonShader()}
varying vec3 vDir;
void main() {
  float e = asin(clamp(normalize(vDir).y, -1.0, 1.0)) / 1.5707963;
  vec3 c = mix(uHorizon, uMid, smoothstep(0.0, 0.3 * uBand, e));
  c = mix(c, uTop, smoothstep(0.3 * uBand, uBand, e));
  c = mix(uBelow, c, smoothstep(-0.012, 0.0, e));
  // the words' corner: the top-left of a wide screen, the top of a tall one
  vec2 sp = gl_FragCoord.xy / uRes;
  float words = mix((1.0 - smoothstep(0.42, 0.7, sp.x)) * smoothstep(0.42, 0.66, sp.y), smoothstep(0.58, 0.72, sp.y), uTall);
  c *= 1.0 - uShade * words;
  // a little noise, under one step of colour, so the dark gradient does not band
  c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
  gl_FragColor = vec4(horizon(c), 1.0);
}`,
  });
}

// The air: one set of drifting specks for the whole deck, one draw call. Each speck has a fixed
// seed in a box around the stop; the vertex shader moves it by the drift and wraps it, so nothing
// pops. The specks fade out where the words are (the left of a wide screen; the top and bottom of
// a phone), and they are drawn before every other see-through thing, so they never sit on lettering.
function airPoints() {
  const seed = new Float32Array(AIR_MAX * 3), idx = new Float32Array(AIR_MAX);
  let h = 1234567;
  const rnd = () => {
    h = (h * 1664525 + 1013904223) >>> 0;
    return h / 4294967296;
  };
  for (let i = 0; i < AIR_MAX; i++) {
    seed[i * 3] = rnd();
    seed[i * 3 + 1] = rnd();
    seed[i * 3 + 2] = rnd();
    idx[i] = i;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(AIR_MAX * 3), 3));
  g.setAttribute("seed", new THREE.BufferAttribute(seed, 3));
  g.setAttribute("aI", new THREE.BufferAttribute(idx, 1));
  const m = new THREE.ShaderMaterial({
    uniforms: AIR,
    transparent: true,
    depthWrite: false,
    fog: false,
    toneMapped: false,
    vertexShader: `attribute vec3 seed;
attribute float aI;
uniform vec3 uFocus, uOff, uBox;
uniform float uAlpha, uCount, uSize, uTime, uTwinkle, uPhone, uStreak;
varying float vA;
void main() {
  vec3 p = uFocus + (fract(seed + (uOff - uFocus) / uBox) - 0.5) * uBox;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  vec2 ndc = gl_Position.xy / max(gl_Position.w, 1e-4);
  float wide = smoothstep(-0.16, 0.10, ndc.x);
  float tall = smoothstep(-0.44, -0.30, ndc.y) * (1.0 - smoothstep(0.20, 0.30, ndc.y));
  float twinkle = 1.0 + uTwinkle * sin(uTime * (0.35 + 0.5 * seed.x) + seed.y * 40.0);
  // the edge of the box is soft, so a speck that wraps fades out and in
  vec3 q = abs(fract(seed + (uOff - uFocus) / uBox) - 0.5) * 2.0;
  float edge = (1.0 - smoothstep(0.8, 1.0, q.x)) * (1.0 - smoothstep(0.8, 1.0, q.y)) * (1.0 - smoothstep(0.8, 1.0, q.z));
  vA = uAlpha * mix(wide, tall, uPhone) * twinkle * edge * clamp(uCount - aI, 0.0, 1.0);
  // nearer specks are larger (soft, out of focus); a fast sideways drift draws them out into streaks
  gl_PointSize = uSize * (0.8 + 0.8 * seed.z) * clamp(20.0 / max(gl_Position.w, 1.0), 1.0, 1.5) * (1.0 + 3.0 * uStreak);
}`,
    fragmentShader: `uniform vec3 uColor;
uniform float uStreak;
varying float vA;
void main() {
  float d = length((gl_PointCoord - 0.5) * vec2(2.0, 2.0 + 10.0 * uStreak));
  float a = vA * (1.0 - smoothstep(0.55, 1.0, d));
  if (a < 0.004) discard;
  gl_FragColor = vec4(uColor, a);
}`,
  });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false;
  pts.renderOrder = -30;
  pts.userData.noFrame = true;
  return pts;
}

// Lays out the floor once the number of stations is known.
//   stations: [{ key, x, name, num, tick }]   one per place. name "": nothing is printed there;
//   tick: false: no tick either (a deck whose stops all stand on one place)
W.buildFloor = function (stations) {
  if (!W.ok) return;
  const x0 = stations.length ? stations[0].x : 0;
  const x1 = stations.length ? stations[stations.length - 1].x : 0;
  const len = x1 - x0 + 520;
  // the lit floor reaches further than the fog of the clearest mood, so its far edge never shows
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0 + 2400, 2400), floorMaterial());
  ground.rotation.x = -Math.PI / 2;
  ground.position.set((x0 + x1) / 2, 0, 0);
  ground.receiveShadow = true;
  scene.add(ground);
  W.ground = ground;
  const utex = underTexture();
  utex.repeat.set(len / 8, 520 / 8);
  const under = new THREE.Mesh(
    new THREE.PlaneGeometry(len, 520),
    new THREE.MeshBasicMaterial({ map: utex, transparent: true, side: THREE.BackSide, depthWrite: false, toneMapped: false })
  );
  under.rotation.x = -Math.PI / 2;
  under.position.set((x0 + x1) / 2, -0.002, 0);
  under.renderOrder = 4;
  scene.add(under);

  const sky = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 16), skyMaterial());
  sky.position.set((x0 + x1) / 2, 0, 0);
  scene.add(sky);
  W.sky = sky;

  W.air = airPoints();
  scene.add(W.air);
  M.dirty = true;

  // the guide line: the path every request travels, from the first stop to the last.
  // The line, ticks, stop names and chevrons sit in W.marks, hidden while a detail scene is open
  // (the backdrop beside the panels shows the stop's own subject, not floor lettering).
  const marks = (W.marks = new THREE.Group());
  scene.add(marks);
  const z = 6.6;
  const line = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0 + 24, 0.09), kit.flat("track", { transparent: true, opacity: 0.9 }));
  line.rotation.x = -Math.PI / 2;
  line.position.set((x0 + x1) / 2, 0.035, z);
  marks.add(line);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0 + 24, 0.9), kit.flat("track", { transparent: true, opacity: 0.07 }));
  glow.rotation.x = -Math.PI / 2;
  glow.position.set((x0 + x1) / 2, 0.03, z);
  marks.add(glow);

  stations.forEach((s, i) => {
    // a tick and a printed label where each stop meets the line
    if (s.tick !== false) {
      const tick = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 1.1), kit.flat("track"));
      tick.rotation.x = -Math.PI / 2;
      tick.position.set(s.x - 8.2, 0.036, z - 0.5);
      marks.add(tick);
    }
    if (s.name) {
      const label = kit.text((s.num ? s.num + "  " : "") + s.name.toUpperCase(), { size: 0.5, font: "mono", weight: 600, color: "trackInk" });
      label.rotation.x = -Math.PI / 2;
      label.position.set(s.x - 7.9 + label.userData.w / 2, 0.04, z + 0.62);
      marks.add(label);
    }
    // chevrons towards the next stop
    if (i < stations.length - 1) {
      for (let k = 0; k < 3; k++) {
        const cx = s.x + D.SPACING / 2 - 1.2 + k * 1.2;
        for (const sgn of [-1, 1]) {
          const bar = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.09), kit.flat("track", { transparent: true, opacity: 0.55 }));
          bar.rotation.x = -Math.PI / 2;
          bar.rotation.z = sgn * 0.75;
          bar.position.set(cx, 0.037, z + sgn * 0.2);
          marks.add(bar);
        }
      }
    }
  });
};

W.resize = function () {
  if (!W.ok) return;
  const w = Math.max(1, window.innerWidth), h = Math.max(1, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  W.aspect = w / h;
  if (SKY.uRes.value) {
    renderer.getDrawingBufferSize(SKY.uRes.value);
    SKY.uTall.value = W.narrow ? 1 : 0; // the words are at the top of a phone
  }
};

// A pose is { pos: [x,y,z], look: [x,y,z], fov, fog: [near, far], exact } in world units.
// A pose's own fog is for the "ticket" mood; every other mood scales it (near / 30, far / 120).
// exact: true switches off the widening for a narrow window (see W.pose above).
function setPose(dst, pose) {
  dst.pos.set(pose.pos[0], pose.pos[1], pose.pos[2]);
  dst.look.set(pose.look[0], pose.look[1], pose.look[2]);
  dst.fov = pose.fov || 34;
  dst.fogN = pose.fog ? pose.fog[0] : 30;
  dst.fogF = pose.fog ? pose.fog[1] : 120;
  dst.widen = pose.exact ? 0 : 1;
}

W.distanceTo = function (pose) {
  if (!W.ok) return 0;
  return Math.hypot(pose.pos[0] - cur.pos.x, pose.pos[1] - cur.pos.y, pose.pos[2] - cur.pos.z);
};

W.jump = function (pose) {
  if (!W.ok) return;
  setPose(to, pose);
  setPose(cur, pose);
  setPose(from, pose);
  fly.u = 1;
  focus.x = focus.tx = pose.look[0];
  placeMood(0); // the place's mood, at once
};

W.flying = () => fly.u < 1;

// W.hold(pose): put the camera there at once and keep it there, without the place's mood starting
// again (a camera that moves inside a step, every frame: 90-boot.js, a beat's camFrom)
W.hold = function (pose) {
  if (!W.ok) return;
  setPose(to, pose);
  setPose(cur, pose);
  setPose(from, pose);
  fly.u = 1;
  focus.tx = pose.look[0];
};

W.flyTo = function (pose, dur, lift) {
  if (!W.ok) return;
  from.pos.copy(cur.pos);
  from.look.copy(cur.look);
  from.fov = cur.fov;
  from.fogN = cur.fogN;
  from.fogF = cur.fogF;
  from.widen = cur.widen;
  setPose(to, pose);
  fly = { u: 0, dur: Math.max(0.05, dur), lift: lift || 0 };
  focus.tx = pose.look[0];
  // the place's mood: it blends with the flight (and the fog closes in half-way); when the camera
  // hardly moves (two steps of one view) it blends by itself in 1.2 seconds
  const travel = from.pos.distanceTo(to.pos) + from.look.distanceTo(to.look);
  placeMood(travel > 0.5 ? { flight: true, dur: fly.dur } : { dur: 1.2 });
};

// How far the picture is pushed sideways so the words have room (story scenes
// on wide screens push the subject to the right; detail scenes do not).
W.setShift = function (x, y, instant) {
  shift.tx = x;
  shift.ty = y;
  if (instant) {
    shift.x = x;
    shift.y = y;
  }
};

// The camera as it is now, for the tools: where the pose says it is (pos, look, fov), whether the
// widening is on (widen 0..1), and what the widening made of it (lens, back: how many times as far).
const VIEW = { fov: 34, dolly: 1 };
W.view = function () {
  if (!W.ok) return null;
  return {
    pos: [cur.pos.x, cur.pos.y, cur.pos.z], look: [cur.look.x, cur.look.y, cur.look.z], fov: cur.fov, widen: cur.widen,
    lens: VIEW.fov, back: VIEW.dolly, narrow: W.narrow, aspect: W.aspect, flying: fly.u < 1,
    to: { pos: [to.pos.x, to.pos.y, to.pos.z], look: [to.look.x, to.look.y, to.look.z], fov: to.fov, exact: to.widen < 0.5 },
  };
};

W.tick = function (dt, t, still) {
  if (!W.ok) return;
  if (fly.u < 1) {
    fly.u = Math.min(1, fly.u + dt / fly.dur);
    const e = U.inOut(fly.u);
    cur.pos.lerpVectors(from.pos, to.pos, e);
    cur.pos.y += Math.sin(Math.PI * e) * fly.lift;
    cur.look.lerpVectors(from.look, to.look, U.inOut(Math.min(1, fly.u * 1.15)));
    cur.fov = U.lerp(from.fov, to.fov, e);
    cur.fogN = U.lerp(from.fogN, to.fogN, e);
    cur.fogF = U.lerp(from.fogF, to.fogF, e);
    cur.widen = U.lerp(from.widen, to.widen, e); // from a widened pose to an exact one: no jump
  }
  const k = still ? 1 : 1 - Math.exp(-dt * 4);
  shift.x += (shift.tx - shift.x) * k;
  shift.y += (shift.ty - shift.y) * k;
  focus.x += (focus.tx - focus.x) * (still ? 1 : 1 - Math.exp(-dt * 2.2));

  // the mood: follow the flight if it started with one, else run on its own clock
  const quiet = still || D.state.reduced;
  if (M.u < 1) {
    if (quiet) M.u = 1;
    else if (M.follow && fly.u < 1) M.u = Math.max(M.u, fly.u);
    else M.u = Math.min(1, M.u + dt / M.dur);
    M.dirty = true;
  }
  if (M.dirty) applyMood();
  const c = M.cur;

  // Narrow screens: keep (almost) the same sideways view. First open the lens,
  // up to 60 degrees, then step the camera back for the rest. A pose that says exact: true
  // is left as it is (cur.widen is 0 there, and blends while the camera flies).
  const aspect = W.aspect || 16 / 9, narrow = W.narrow;
  let fov = cur.fov, dolly = 1;
  if (aspect < 1.5 && cur.widen > 0.001) {
    const need = 1.5 / aspect;
    const t0 = Math.tan(THREE.MathUtils.degToRad(cur.fov / 2));
    const k = Math.min(need, Math.max(1, Math.tan(THREE.MathUtils.degToRad(30)) / t0));
    fov = U.lerp(cur.fov, THREE.MathUtils.radToDeg(2 * Math.atan(t0 * k)), cur.widen);
    dolly = U.lerp(1, need / k, cur.widen);
  }
  VIEW.fov = fov;
  VIEW.dolly = dolly;

  // a slow breath so a held frame is never dead still
  const bx = quiet ? 0 : Math.sin(t * 0.21) * 0.16;
  const by = quiet ? 0 : Math.sin(t * 0.17 + 1.3) * 0.09;
  camera.position.set(
    cur.look.x + (cur.pos.x - cur.look.x) * dolly + bx,
    cur.look.y + (cur.pos.y - cur.look.y) * dolly + by,
    cur.look.z + (cur.pos.z - cur.look.z) * dolly
  );
  camera.lookAt(cur.look);
  if (horizons.size) updateHorizon(dt, quiet);
  camera.fov = fov;
  const w = window.innerWidth, h = window.innerHeight;
  if (Math.abs(shift.x) > 0.001 || Math.abs(shift.y) > 0.001) camera.setViewOffset(w, h, -shift.x * w, -shift.y * h, w, h);
  else camera.clearViewOffset();
  camera.updateProjectionMatrix();

  // fog: the camera's own distances, scaled by the mood; while a change of place and a change of
  // mood run together it closes in by 30% half-way, like passing through weather
  // A mood's distances are for the default camera, about 15.5 from what it looks at. A camera
  // that stands further back keeps its subject as clear as that: a mood with nearer fog is
  // stretched by the extra distance, never past the camera's own fog.
  const dip = M.dip && M.u < 1 ? 1 - 0.3 * Math.sin(Math.PI * M.u) : 1;
  const reach = Math.max(1, cur.pos.distanceTo(cur.look) / 15.5);
  const rn = c[I.fogN] / 30, rf = c[I.fogF] / 120;
  fog.near = cur.fogN * dolly * (rn < 1 ? Math.min(1, rn * reach) : rn) * dip;
  fog.far = cur.fogF * dolly * (rf < 1 ? Math.min(1, rf * reach) : rf) * dip;

  // the key light and its shadow follow the stop the camera is looking at; the mood says where it stands
  key.position.set(focus.x + c[I.keyFrom], c[I.keyFrom + 1], c[I.keyFrom + 2]);
  key.target.position.set(focus.x, 0, 0);
  rim.position.set(focus.x - 10, 7, -12);
  rim.target.position.set(focus.x, 1, 0);
  // One more light, with two jobs. Under the floor: it lights the stop from below and in front.
  // Above it: the mood's fill, a soft light from where the camera stands (gate, night, void), so
  // faces that look at the camera never go black. It throws no shadow.
  const deep = U.clamp01(-camera.position.y / 3);
  if (deep > 0.001) {
    W.below.color.setHex(0x8fb4ff);
    W.below.intensity = 1.5 * deep;
    W.below.position.set(focus.x + 2, -9, 12);
    W.below.target.position.set(focus.x, 1.5, 0);
  } else {
    W.below.color.setRGB(c[I.fill], c[I.fill + 1], c[I.fill + 2], THREE.SRGBColorSpace);
    W.below.intensity = c[I.fillI];
    W.below.position.copy(camera.position);
    W.below.target.position.copy(cur.look);
  }

  // the air: where the box is, how far the specks have drifted, how many there are
  if (W.air) {
    const on = c[I.airA] > 0.003 && c[I.airN] > 0.5;
    W.air.visible = on;
    if (on) {
      const off = AIR.uOff.value;
      if (quiet) off.set(c[I.drift] * 2.4, c[I.drift + 1] * 2.4, c[I.drift + 2] * 2.4);
      else {
        off.x += c[I.drift] * dt;
        off.y += c[I.drift + 1] * dt;
        off.z += c[I.drift + 2] * dt;
      }
      AIR.uFocus.value.set(cur.look.x, 5.2, 1);
      AIR.uTime.value = quiet ? 2.4 : t;
      AIR.uPhone.value = narrow ? 1 : 0;
      // a phone's picture is small and the camera stands further back: half the specks, smaller and fainter
      AIR.uCount.value = narrow ? Math.min(120, c[I.airN] * 0.5) : c[I.airN];
      AIR.uAlpha.value = c[I.airA] * (narrow ? 0.75 : 1);
      W.air.geometry.setDrawRange(0, Math.min(AIR_MAX, Math.ceil(AIR.uCount.value)));
      AIR.uSize.value = (narrow ? 3 : 4.6) * renderer.getPixelRatio() * (h > 1000 && !narrow ? 1.4 : 1);
      AIR.uStreak.value = U.clamp01((Math.abs(c[I.drift]) - 0.3) / 2);
    }
  }

  W.dispatch?.update(w, h, t, quiet);
  if (!Deck.nightSet.titleCard(dt)) renderer.render(scene, camera);
};
