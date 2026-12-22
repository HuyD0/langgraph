// Zones (Round 8, design/ROUND8-ZONES.md): the four grounds of the platform.
//
//   const z = Deck.parts.zone(kit, "databricks", { w: 18, d: 11 });
//   group.add(z.group);                 // origin on the floor, at the middle of the plate
//   z.set(presence, focus, s);          // every frame, from update(): presence 0..1, focus 0..1
//
// A zone is a ground you stand on. It is told apart by its outline, its surface pattern and its
// height first, and by its tint last:
//   github      "the page":    a sharp sheet with one folded corner, on a second sheet; ruled lines
//   spacelift   "the dial":    a round turntable with a double rim; rings and tick marks
//   azure       "the footing": a tall two-tier slab with cut corners; diagonal hatch, also on its front faces
//   databricks  "the yard":    a round-cornered plate with a kerb; plus marks and bay brackets
// Each has one mark (a tiny drawing of its own plate) inlaid on it, its name as a page label, a soft
// light pool and one slow ambient motion. No company logo or mascot is drawn anywhere.
// Colours come from Deck.zones (00-core.js). Zone colours are used on grounds only.

const D = Deck, U = D.util, W = D.world;
D.parts = D.parts || {};
const PI = Math.PI, TAU = PI * 2, SQ2 = Math.SQRT2;
const V2 = (x, y) => new THREE.Vector2(x, y);

// ---- colours ---------------------------------------------------------------
const rgbOf = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
// mix two hex colours as they are written (sRGB values), t = 0 gives a, 1 gives b
const mixHex = (a, b, t) => {
  const p = rgbOf(a), q = rgbOf(b);
  return "#" + p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, "0")).join("");
};

// ---- shared textures: made once, used by every zone ------------------------
// All of them are white on black and used as an alphaMap, so the material's colour is the ink.
const TEX = Object.create(null);
function tex(name, n, repeat, draw) {
  if (TEX[name]) return TEX[name];
  const cv = document.createElement("canvas");
  cv.width = cv.height = n;
  const c = cv.getContext("2d");
  c.fillStyle = "#000";
  c.fillRect(0, 0, n, n);
  c.fillStyle = c.strokeStyle = "#fff";
  draw(c, n);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.anisotropy = D.kit.maxAniso;
  return (TEX[name] = t);
}
// one ruled line across the tile (a tile is one line spacing tall)
const rulesTex = () => tex("rules", 64, true, (c, n) => c.fillRect(0, n / 2 - 3, n, 6));
// one 45 degree stroke from corner to corner (a tile is spacing x sqrt 2 wide)
const hatchDraw = (c, n) => {
  c.lineWidth = 3.7;
  for (let k = -1; k <= 1; k++) {
    c.beginPath();
    c.moveTo(k * n - 4, n + 4);
    c.lineTo((k + 1) * n + 4, -4);
    c.stroke();
  }
};
const hatchTex = () => tex("hatch", 64, true, hatchDraw);
const hatchFaceTex = () => tex("hatchFace", 64, true, hatchDraw); // the same tile for upright faces (its own repeat)
// one plus mark in the middle of the tile (a tile is one grid step)
const plusTex = () => tex("plus", 128, true, (c, n) => {
  c.fillRect(n / 2 - 14, n / 2 - 3, 28, 6);
  c.fillRect(n / 2 - 3, n / 2 - 14, 6, 28);
});
const poolTex = () => tex("pool", 128, false, (c, n) => {
  const g = c.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  g.addColorStop(0, "#fff");
  g.addColorStop(0.45, "#8a8a8a");
  g.addColorStop(1, "#000");
  c.fillStyle = g;
  c.fillRect(0, 0, n, n);
});
const ringTex = () => tex("ring", 128, false, (c, n) => {
  const g = c.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  g.addColorStop(0, "#000");
  g.addColorStop(0.6, "#000");
  g.addColorStop(0.84, "#fff");
  g.addColorStop(1, "#000");
  c.fillStyle = g;
  c.fillRect(0, 0, n, n);
});
// the zone's mark, from the paths in Deck.zones[id].mark (32 x 32 grid)
const markTex = (id) => tex("mark-" + id, 256, false, (c, n) => {
  const m = D.zones[id].mark;
  c.save();
  c.scale(n / 32, n / 32);
  c.lineJoin = c.lineCap = "round";
  c.lineWidth = 2.6;
  c.stroke(new Path2D(m.o));
  if (m.i) {
    c.lineWidth = 2.2;
    c.stroke(new Path2D(m.i));
  }
  for (const d of m.dots) {
    c.beginPath();
    c.arc(d[0], d[1], d[2], 0, TAU);
    c.fill();
  }
  c.restore();
});

// The same mark as an inline picture for the page (a name chip, the page line, the "?" list).
// It takes the colour of the text around it.
D.parts.zoneMark = function (id, px) {
  const z = D.zones[id];
  if (!z) return "";
  const m = z.mark, s = px || 18;
  return (
    '<svg class="zmark" viewBox="0 0 32 32" width="' + s + '" height="' + s + '" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="' + m.o + '"/>' +
    (m.i ? '<path d="' + m.i + '" stroke-width="2.2"/>' : "") +
    m.dots.map((d) => '<circle cx="' + d[0] + '" cy="' + d[1] + '" r="' + d[2] + '" fill="currentColor" stroke="none"/>').join("") +
    "</svg>"
  );
};

// ---- outlines --------------------------------------------------------------
// Plate space: x to the right, y to the BACK (the front edge, towards the camera, is y = -d / 2).
// Every outline is a counter-clockwise list of points.
const pagePts = (w, d, c) => [V2(-w / 2, -d / 2), V2(w / 2, -d / 2), V2(w / 2, d / 2 - c), V2(w / 2 - c, d / 2), V2(-w / 2, d / 2)];
const chamferPts = (w, d, c) => [
  V2(-w / 2 + c, -d / 2), V2(w / 2 - c, -d / 2), V2(w / 2, -d / 2 + c), V2(w / 2, d / 2 - c),
  V2(w / 2 - c, d / 2), V2(-w / 2 + c, d / 2), V2(-w / 2, d / 2 - c), V2(-w / 2, -d / 2 + c),
];
const circlePts = (r, n) => {
  const out = [];
  for (let i = 0; i < n; i++) out.push(V2(Math.cos((i / n) * TAU) * r, Math.sin((i / n) * TAU) * r));
  return out;
};
const roundPts = (w, d, r) => {
  const out = [], seg = 6;
  const corner = (cx, cy, a0) => {
    for (let i = 0; i <= seg; i++) out.push(V2(cx + Math.cos(a0 + (i / seg) * (PI / 2)) * r, cy + Math.sin(a0 + (i / seg) * (PI / 2)) * r));
  };
  corner(w / 2 - r, -d / 2 + r, -PI / 2);
  corner(w / 2 - r, d / 2 - r, 0);
  corner(-w / 2 + r, d / 2 - r, PI / 2);
  corner(-w / 2 + r, -d / 2 + r, PI);
  return out;
};
// the same convex outline, moved inwards by i
function insetPoly(pts, i) {
  if (!i) return pts.map((p) => p.clone());
  const n = pts.length, out = [];
  for (let k = 0; k < n; k++) {
    const a = pts[(k + n - 1) % n], b = pts[k], c = pts[(k + 1) % n];
    let n1x = -(b.y - a.y), n1y = b.x - a.x, n2x = -(c.y - b.y), n2y = c.x - b.x;
    const l1 = Math.hypot(n1x, n1y), l2 = Math.hypot(n2x, n2y);
    n1x /= l1;
    n1y /= l1;
    n2x /= l2;
    n2y /= l2;
    const m = i / (1 + n1x * n2x + n1y * n2y);
    out.push(V2(b.x + (n1x + n2x) * m, b.y + (n1y + n2y) * m));
  }
  return out;
}

// ---- geometry --------------------------------------------------------------
const shapeOf = (pts, hole) => {
  const s = new THREE.Shape(pts);
  if (hole) s.holes.push(new THREE.Path(hole));
  return s;
};
// a flat piece lying at height y (its UVs are the outline's own x and y)
function flatGeo(pts, hole, y) {
  const g = new THREE.ShapeGeometry(shapeOf(pts, hole));
  g.rotateX(-PI / 2);
  g.translate(0, y, 0);
  return g;
}
// a solid piece from height y0, h tall
function solidGeo(pts, hole, y0, h) {
  const g = new THREE.ExtrudeGeometry(shapeOf(pts, hole), { depth: h, bevelEnabled: false });
  g.rotateX(-PI / 2);
  g.translate(0, y0, 0);
  return g;
}
// a flat strip: lx long (along x before turning), lz wide, turned by rot about the upright axis
function stripGeo(cx, cz, lx, lz, rot, y) {
  const g = new THREE.PlaneGeometry(lx, lz);
  g.rotateX(-PI / 2);
  if (rot) g.rotateY(rot);
  g.translate(cx, y, cz);
  return g;
}
// several pieces as one geometry (one draw call)
function merge(list) {
  if (list.length === 1) return list[0];
  let n = 0;
  const parts = list.map((g) => {
    const q = g.index ? g.toNonIndexed() : g;
    n += q.attributes.position.count;
    return q;
  });
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  let o = 0;
  for (const q of parts) {
    pos.set(q.attributes.position.array, o * 3);
    if (q.attributes.normal) nor.set(q.attributes.normal.array, o * 3);
    if (q.attributes.uv) uv.set(q.attributes.uv.array, o * 2);
    o += q.attributes.position.count;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  for (const q of parts) q.dispose();
  for (const q of list) q.dispose();
  return g;
}
// UVs that run 0..1 across the plate, for the light pool
function unitUV(g, w, d) {
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, -p.getZ(i) / d + 0.5);
  return g;
}

// strengths (ROUND8-ZONES.md section 1), f = focus
const patA = (f) => 0.1 + 0.2 * f;
const edgeA = (f) => 0.13 + 0.28 * f;
const markA = (f) => 0.55 + 0.45 * f;
const poolA = (f) => 0.046 * f * U.clamp01((f - 0.5) / 0.2);
// heights of the line work above the surface it lies on (with polygonOffset as well)
const E = { pattern: 0.006, edge: 0.009, pool: 0.012, mark: 0.015, motion: 0.018 };
const turnTo = (a, b, k) => a + (((b - a + PI) % TAU + TAU) % TAU - PI) * k; // the short way round

// ---------------------------------------------------------------------------
// Deck.parts.zone(kit, id, opts)
//   id     "github" | "spacelift" | "azure" | "databricks"
//   opts   w, d      footprint (default 18 x 11). Spacelift is always a circle: r (default min(w, d) / 2)
//          lift      y of the surface it stands on (Databricks on Azure: lift: azure.top)
//          bays      Databricks only: [{ id, x, z, w, d }] (w and d default 2.6)
//          crossing  Databricks only: the ONE opening in the yard's kerb, on its left edge, where
//                    reads and writes cross. A number: how far towards the front it is from the
//                    middle of that edge (default 0.175 x d); { z, w }: the same and its width;
//                    false: a closed kerb. No gate, no bar: a plain gap with a sill line
//          stacks    Spacelift only: [{ id, x, z, w, d, h, n }]: a small pile of n slabs for a stack
//          links     Spacelift only: [[[x, z], [x, z]], ...]: thin teal lines on the dial, from stack to stack
//          repos     GitHub only: [{ id, x, z, w, h, d, n }]: a repo, a small stack of n upright file cards
//          lines     GitHub only: [[[x, z], [x, z], ...], ...]: thin teal lines on the page (main, a branch)
//                    (x, z in all of these: from the middle of the plate, z towards the front)
//          name      false: no name label; a string: other words (default: the zone's name)
//          sub       the small line under the name; false: none (default: the zone's own)
//          mark      false: no inlaid mark
//          inlay     false: no inlaid mark drawn, the name label where it would be beside it (D88)
//          markAt    [x, z] for the inlaid mark and the name; Spacelift also takes "front"
//          plate     Spacelift only: true for the square plate (D85) on the dial's box, no inlaid mark
//          look      "board" (D86): Azure and Databricks in the board's look: no hatch or plus marks;
//                    Azure's glass band, dot row and top grid (Deck.parts.platform: Databricks'
//                    yard without its inlaid mark too, D88)
// Returns
//   group, id, w, d, r, top (y of the top surface, in the group's space, lift included)
//   set(presence, focus, s)   every frame. presence 0 hides it. focus 1: the step is about this zone
//                             (lit ground, full pattern, light pool, ambient motion, name shown);
//                             focus 0: in view but in the background (dim, no pool, no motion, no name).
//                             s is the scene state (s.t drives the motion; s.reduced holds it still)
//   fade(a)                   presence only: keeps the focus and state of the last set()
//   subject(k)                focus only (k defaults to 1; subject(0) is the background look)
//   bay(id)                   { at: [x, y, z], w, d, light(k) }: light(k) after set(), every frame
//   stack(id)                 { at, top, w, d, h, light(k) }: at: the pile's foot, top: the middle of its
//                             top slab (a dot leaves from there). light(k): a run is on this stack
//   repo(id)                  { at, top, front, w, h, d, light(k) }: at: its foot, top: the top edge of
//                             the front card, front: the middle of the front card's face
//   anchor(name)              "front" | "back" | "left" | "right" | "center" | "title": [x, y, z] on the top
//                             surface; Databricks also "crossing": the middle of the opening in its kerb
//   label                     the name's kit.label2d (set() drives it; call label.set(a) after set() to override)
//   showSub(on)               false: the small line under the name stays hidden whatever the focus
//                             (an all-four view: Deck.parts.platform uses it). Default true
// kit.fade() on a parent group works if it is called after set().
// On a narrow screen (Deck.world.narrow: 760px wide or less) the patterns are bolder, the name sits
// at the middle of the front edge and the small line is not shown.
// In the moods that lift the ground (firstlight, morning: Deck.world.lift) the plate is lighter.
// ---------------------------------------------------------------------------
D.parts.zone = function (kit, id, opts) {
  const def = D.zones[id];
  if (!def) throw new Error('Deck.parts.zone: unknown zone "' + id + '" (github, spacelift, azure or databricks)');
  const o = opts || {};
  const round = id === "spacelift";
  const board = o.look === "board"; // (D86) Azure and Databricks in the board's look
  let w = o.w || 18, d = o.d || 11;
  const r = round ? o.r || Math.min(w, d) / 2 : 0;
  if (round) w = d = r * 2;
  const lift = o.lift || 0;
  const small = U.clamp(Math.min(w, d) / 8, 0.5, 1); // a small plate gets a smaller mark and margins
  const RO = lift > 0 ? -10 : -20; // drawn before every other see-through thing (a zone standing on a zone: after it)

  const group = new THREE.Group();
  group.name = "zone:" + id;
  group.userData.pad = true; // ground: not part of the subject a detail backdrop frames
  group.userData.zone = id;
  const inner = new THREE.Group();
  inner.position.y = lift;
  group.add(inner);
  // line work that is bolder on a phone is built twice; one set shows
  const desk = new THREE.Group(), phone = new THREE.Group();
  inner.add(desk, phone);

  const bodies = [], flats = [];
  const body = (geo, c0, c1) => {
    const m = kit.mat(c0, { roughness: 0.96 });
    const mesh = new THREE.Mesh(geo, m);
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    mesh.renderOrder = RO;
    inner.add(mesh);
    // c2: the same ground by daylight (the mood's lift), towards the zone's own edge colour
    bodies.push({ m, c0: kit.color(c0), c1: kit.color(c1), c2: kit.color(mixHex(c1, def.edge, board ? 0.14 : 0.62)) });
    return mesh;
  };
  // an unlit, see-through layer in a zone colour; fn(f) is its strength
  const flat = (geo, color, fn, order, extra, parent) => {
    const m = new THREE.MeshBasicMaterial(
      Object.assign({ color: kit.color(color), toneMapped: false, transparent: true, depthWrite: false, opacity: 0, polygonOffset: true, polygonOffsetFactor: -order, polygonOffsetUnits: -order }, extra || {})
    );
    const mesh = new THREE.Mesh(geo, m);
    mesh.renderOrder = RO + order;
    (parent || inner).add(mesh);
    const rec = { m, fn, mesh };
    flats.push(rec);
    return rec;
  };
  const glow = { blending: THREE.AdditiveBlending };

  let top = 0, outline = null, surface = 0; // surface: the inset of the outline of the top surface
  let titleAt = null, nameAt = null, motion = null;
  const bays = Object.create(null), bayList = [];
  const things = Object.create(null), thingList = []; // the piles (stacks) and the repos: things standing on the ground
  let crossAt = null;
  // a thing in the deck's line style: a dark body and thin bone edges. light(k) brightens its edges.
  const DARK = "#1b1a27", DARK_LIT = "#262436";
  const addThing = (kind, id, geo, rec) => {
    const m = kit.mat(DARK, { roughness: 0.9 });
    const mesh = new THREE.Mesh(geo, m);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    inner.add(mesh);
    const body = { m, c0: kit.color(DARK), c1: kit.color(DARK_LIT), c2: kit.color("#34324a") };
    bodies.push(body);
    const edges = kit.outline(geo, { color: "bone", thickness: 0.018, dash: 0, opacity: 0, angle: 20 });
    edges.material.depthWrite = false;
    inner.add(edges);
    const t = Object.assign(rec, { kind, id, k: 0, dm: 1, edges, body });
    t.light = (k) => {
      t.k = k < 0 ? 0 : k > 1 ? 1 : k;
      paintThing(t);
      return t;
    };
    // (Version 8, ROUND8-VISUAL P1) dim(a): this one thing at background strength (a 0..1, 1 = as
    // the zone draws it), its body and its edges; reset to 1 by every set(). After set(), every frame
    t.dim = (a) => {
      t.dm = a < 0 ? 0 : a > 1 ? 1 : a;
      const bm = t.body.m, op = st.p * t.dm, see = op < 0.995;
      bm.opacity = op;
      bm.transparent = see;
      bm.depthWrite = !see;
      bm.userData.baseOpacity = op;
      bm.userData.wasTransparent = see;
      bm.userData.baseDepthWrite = !see;
      paintThing(t);
      return t;
    };
    things[kind + ":" + id] = t;
    thingList.push(t);
    return t;
  };
  // flat strips along a list of [x, z] points lying at height y: one geometry
  const lineGeo = (pts, wd, y) => {
    const parts = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len < 1e-4) continue;
      parts.push(stripGeo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, len + wd * 0.6, wd, Math.atan2(-(b[1] - a[1]), b[0] - a[0]), y));
    }
    return parts.length ? merge(parts) : null;
  };

  if (id === "github") {
    // ---- the page: two sheets, the top one with its back-right corner folded ----
    const c = Math.min(1.8, 0.16 * Math.min(w, d));
    const page = pagePts(w, d, c);
    outline = (i) => insetPoly(page, i);
    top = 0.09;
    const under = solidGeo([V2(-w / 2, -d / 2), V2(w / 2, -d / 2), V2(w / 2, d / 2), V2(-w / 2, d / 2)], null, 0.01, 0.03);
    under.translate(-0.22, 0, -0.22);
    body(merge([under, solidGeo(page, null, 0.04, 0.05)]), def.ground, def.groundLit);
    const inR = 0.35 * small;
    flat(flatGeo(outline(inR), null, top + E.pattern), def.ink, patA, 1, { alphaMap: rulesTex() });
    // the double margin line, front to back
    const mx = -w / 2 + 1.0 * small, len = d - 2 * inR;
    flat(merge([stripGeo(mx, 0, 0.04, len, 0, top + E.pattern), stripGeo(mx + 0.14, 0, 0.04, len, 0, top + E.pattern)]), def.ink, (f) => patA(f) + 0.1, 1);
    // the folded corner: the flap lying on the page
    flat(flatGeo([V2(w / 2 - c, d / 2), V2(w / 2 - c, d / 2 - c), V2(w / 2, d / 2 - c)], null, top + E.edge), def.edge, (f) => 0.5 * edgeA(f), 2);
    flat(flatGeo(outline(0), outline(0.06), top + E.edge), def.edge, edgeA, 2, null, desk);
    flat(flatGeo(outline(0), outline(0.09), top + E.edge), def.edge, edgeA, 2, null, phone);
    titleAt = [-w / 2 + 1.95 * small, d / 2 - 1.55 * small];
    // the page is read line by line: one ruled line at a time brightens, top to bottom
    const bar = flat(new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2), def.ink, () => 0, 5);
    bar.mesh.position.y = top + E.motion;
    const xL = -w / 2 + inR, foldSum = w / 2 + d / 2 - c - inR * SQ2;
    motion = (t, f, isPhone) => {
      const P = isPhone ? 1.0 : 0.6;
      const kMax = Math.floor((d / 2 - inR) / P - 0.5), kMin = Math.ceil((-d / 2 + inR) / P - 0.5);
      const rows = kMax - kMin + 1, at = t / 0.9, row = Math.floor(at) % (rows + 2);
      if (rows < 1 || row >= rows) return 0; // the last two counts are the rest
      const y = (kMax - row + 0.5) * P, xR = Math.min(w / 2 - inR, foldSum - y);
      bar.mesh.scale.set(Math.max(0.01, xR - xL), 1, isPhone ? 0.11 : 0.07);
      bar.mesh.position.x = (xL + xR) / 2;
      bar.mesh.position.z = -y;
      return 0.5 * Math.sin(PI * (at - Math.floor(at))) * f;
    };
    motion.rec = bar;
    // a repo: a small stack of upright file cards, the front card with three short ruled lines
    const ruled = [];
    for (const q of o.repos || []) {
      const n = q.n || 4, cw = q.w || 0.9, chh = q.h || 1.1, cd = q.d || 0.5, parts = [];
      for (let i = 0; i < n; i++) {
        const g = new THREE.BoxGeometry(cw, chh * (1 - 0.05 * ((n - 1 - i) % 2)), 0.035);
        g.translate(q.x + (i % 2 ? 0.035 : -0.035) * cw, top + (chh * (1 - 0.05 * ((n - 1 - i) % 2))) / 2, q.z - cd / 2 + (cd * i) / Math.max(1, n - 1));
        parts.push(g);
      }
      const fz = q.z + cd / 2 + 0.022, fx = q.x + ((n - 1) % 2 ? 0.035 : -0.035) * cw;
      for (let i = 0; i < 3; i++) {
        const g = new THREE.PlaneGeometry(cw * (i === 2 ? 0.42 : 0.66), chh * 0.05);
        g.translate(fx - (i === 2 ? cw * 0.12 : 0), top + chh * (0.72 - 0.17 * i), fz);
        ruled.push(g);
      }
      addThing("repo", q.id, merge(parts), { at: [q.x, top + lift, q.z], top: [fx, top + lift + chh, q.z + cd / 2], front: [fx, top + lift + chh * 0.62, fz], w: cw, h: chh, d: cd });
    }
    if (ruled.length) flat(merge(ruled), "bone", (f) => 0.3 + 0.3 * f, 4, { polygonOffset: false });
    // the thin lines on the page: main, and a branch above it. Teal: structure
    const ln = (o.lines || []).map((pts) => lineGeo(pts, 0.055, top + E.motion)).filter(Boolean);
    if (ln.length) flat(merge(ln), "track", (f) => 0.4 + 0.45 * f, 5);
  } else if (id === "spacelift" && o.plate) {
    // ---- (D85) the plate: a square plate with rounded corners on the same box the dial had (2r
    // wide), a darker skirt, a faint square grid, a violet top edge, three corner brackets and a
    // ring hub in the middle. The sweep goes round the hub's glow ring (it passes under the stacks'
    // terraces) and still stops at the front and waits when a run is held ----
    const half = r, rad = 0.12;
    outline = (i) => roundPts(2 * (half - i), 2 * (half - i), Math.max(0.02, rad - i));
    surface = 0;
    top = 0.19;
    body(solidGeo(outline(0), null, 0, 0.17), "#0e0e17", "#15141f");
    body(solidGeo(outline(0), null, 0.17, top - 0.17), def.ground, def.groundLit);
    const GRID = "#3e3e56", SL_EDGE = "#9a70ff";
    for (const [set, step, lw, k] of [[desk, 0.25, 0.012, 1], [phone, 0.5, 0.02, 1.5]]) {
      // the grid: thin strips both ways, inside the plate
      const parts = [], len = 2 * half - 0.06;
      for (let v = -half + step; v < half - 1e-3; v += step) parts.push(stripGeo(v, 0, lw, len, 0, top + E.pattern), stripGeo(0, v, len, lw, 0, top + E.pattern));
      flat(merge(parts), GRID, (f) => patA(f) * 1.2, 1, null, set);
      // two quiet rings round the hub (the board's circles)
      flat(merge([1.65, 1.0].map((q) => flatGeo(circlePts(q + (lw * 2) / 2, 72), circlePts(q - (lw * 2) / 2, 72), top + E.pattern))), GRID, (f) => patA(f) + 0.1, 1, null, set);
      // the bright top edge
      flat(flatGeo(outline(0), outline(0.035 * k), top + E.edge), SL_EDGE, edgeA, 2, null, set);
      // three corner brackets (none at the front right corner, where the confirm plaza is)
      const arm = 0.29, th = 0.025 * k, c0 = half - 0.07, br = [];
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1]]) {
        const cx = sx * c0, cz = sz * c0;
        br.push(stripGeo(cx - (sx * arm) / 2, cz, arm, th, 0, top + E.mark), stripGeo(cx, cz - (sz * arm) / 2, th, arm, 0, top + E.mark));
      }
      flat(merge(br), def.ink, markA, 4, null, set);
    }
    // the offset line on the floor just outside the skirt's foot
    flat(flatGeo(outline(-0.06), outline(-0.03), E.edge), "#5d25e3", (f) => 0.35 + 0.25 * f, 2);
    // the ring hub: a dark basin, a raised violet ring, a thin white ring, a soft core and a dot
    const hub = (rr) => circlePts(rr, 48);
    flat(flatGeo(hub(0.3), null, top + 0.003), "#12121a", () => 0.92, 1);
    body(solidGeo(hub(0.27), hub(0.18), top, 0.012), "#5d25e3", "#7c47fc");
    flat(flatGeo(hub(0.295), hub(0.285), top + 0.013), "#ffffff", (f) => 0.25 + 0.15 * f, 3);
    flat(flatGeo(hub(0.15), null, top + 0.014), SL_EDGE, (f) => poolA(f) + 0.15, 3, glow);
    flat(flatGeo(hub(0.035), null, top + 0.015), "#f4f6ff", (f) => 0.6 + 0.4 * f, 4);
    // the hub's halo: a wide flat glow ring that runs under the terraces (their bodies hide it there)
    flat(flatGeo(hub(0.75), hub(0.55), top + 0.002), def.edge, (f) => 0.12 + 0.23 * f, 2, glow);
    titleAt = [0, 0];
    nameAt = [0, r - 0.12];
    // the sweep: a short bright arc on the halo, round the same way every time
    const SWL = 0.6;
    const arc = flat(new THREE.RingGeometry(0.56, 0.74, 24, 1, 0, SWL).rotateX(-PI / 2), def.ink, () => 0, 5);
    arc.mesh.position.y = top + 0.004;
    const FRONT = -PI / 2 - SWL / 2;
    motion = (t, f) => {
      // in the "held" mood (Confirm) the sweep stops at the front and waits
      // (a stop may hold it too: W.sweepHold 0..1, set by the place's o.sweep)
      arc.mesh.rotation.y = turnTo(-(t / 12) * TAU, FRONT, Math.max(W && W.moodMix ? W.moodMix("held") : 0, (W && W.sweepHold) || 0));
      return 0.85 * f;
    };
    motion.rec = arc;
    for (const q of o.stacks || []) {
      const n = q.n || 3, pw = q.w || 1.0, pd = q.d || 0.72, ph = q.h || 0.46, gap = ph * 0.07, th = (ph - gap * (n - 1)) / n, parts = [];
      const jig = [[0, 0], [0.045, -0.035], [-0.03, 0.03], [0.02, 0.02]];
      for (let i = 0; i < n; i++) {
        const g = new THREE.BoxGeometry(pw, th, pd);
        g.translate(q.x + jig[i % 4][0] * pw, top + th / 2 + i * (th + gap), q.z + jig[i % 4][1] * pw);
        parts.push(g);
      }
      const t = addThing("stack", q.id, merge(parts), { at: [q.x, top + lift, q.z], top: [q.x + jig[(n - 1) % 4][0] * pw, top + lift + ph, q.z + jig[(n - 1) % 4][1] * pw], w: pw, d: pd, h: ph });
      // (D88) on the plate a pile is the terrace's top tier: violet-tinted, not black
      t.body.c0.set("#2e2656");
      t.body.c1.set("#3b3170");
      t.body.c2.set("#4a3e8a");
      t.body.m.color.copy(t.body.c0);
    }
    const ln = (o.links || []).map((pts) => lineGeo(pts, 0.055, top + E.motion)).filter(Boolean);
    if (ln.length) flat(merge(ln), "track", (f) => 0.4 + 0.45 * f, 5);
  } else if (id === "spacelift") {
    // ---- the dial: a round turntable with a double rim ----
    const seg = r > 2.6 ? 72 : 44;
    const rimW = Math.min(0.3, r * 0.16);
    outline = (i) => circlePts(r - i, seg);
    surface = rimW;
    top = 0.19;
    body(solidGeo(outline(0), outline(rimW), 0, 0.12), mixHex(def.ground, def.edge, 0.35), mixHex(def.groundLit, def.edge, 0.35));
    body(solidGeo(outline(rimW), null, 0, top), def.ground, def.groundLit);
    for (const [set, lw] of [[desk, 0.05], [phone, 0.08]]) {
      const rings = [0.78 * r - 0.3, 0.52 * r - 0.3, 0.26 * r - 0.3].filter((q) => q > 0.35).map((q) => flatGeo(circlePts(q + lw / 2, seg), circlePts(q - lw / 2, seg), top + E.pattern));
      if (rings.length) flat(merge(rings), def.ink, (f) => patA(f) + 0.1, 1, null, set);
      const ticks = [], nT = r > 2.2 ? 24 : 12, ro = r - Math.max(0.42, rimW + 0.12);
      for (let i = 0; i < nT; i++) {
        const a = (i / nT) * TAU, len = (i % 3 === 0 ? 0.34 : 0.18) * (r > 2.2 ? 1 : 0.7);
        ticks.push(stripGeo(Math.cos(a) * (ro - len / 2), -Math.sin(a) * (ro - len / 2), len, lw, a, top + E.pattern));
      }
      flat(merge(ticks), def.ink, (f) => patA(f) + 0.2, 1, null, set);
      const k = set === phone ? 1.5 : 1;
      flat(merge([flatGeo(outline(0), outline(0.07 * k), 0.12 + E.edge), flatGeo(outline(rimW), outline(rimW + 0.05 * k), top + E.edge)]), def.edge, edgeA, 2, null, set);
    }
    titleAt = [0, 0];
    nameAt = [0, r - 0.12];
    // the sweep: a short bright arc goes round the rim, the same way every time
    const arc = flat(new THREE.RingGeometry(r - rimW + 0.03, r - 0.03, 24, 1, 0, 0.42).rotateX(-PI / 2), def.ink, () => 0, 5);
    arc.mesh.position.y = 0.12 + E.motion;
    const FRONT = -PI / 2 - 0.21;
    motion = (t, f) => {
      // in the "held" mood (Confirm) the sweep stops at the front and waits
      // (a stop may hold it too: W.sweepHold 0..1, set by the place's o.sweep)
      arc.mesh.rotation.y = turnTo(-(t / 12) * TAU, FRONT, Math.max(W && W.moodMix ? W.moodMix("held") : 0, (W && W.sweepHold) || 0));
      return 0.85 * f;
    };
    motion.rec = arc;
    // a stack: a small pile of slabs standing on the dial
    for (const q of o.stacks || []) {
      const n = q.n || 3, pw = q.w || 1.0, pd = q.d || 0.72, ph = q.h || 0.46, gap = ph * 0.07, th = (ph - gap * (n - 1)) / n, parts = [];
      const jig = [[0, 0], [0.045, -0.035], [-0.03, 0.03], [0.02, 0.02]];
      for (let i = 0; i < n; i++) {
        const g = new THREE.BoxGeometry(pw, th, pd);
        g.translate(q.x + jig[i % 4][0] * pw, top + th / 2 + i * (th + gap), q.z + jig[i % 4][1] * pw);
        parts.push(g);
      }
      addThing("stack", q.id, merge(parts), { at: [q.x, top + lift, q.z], top: [q.x + jig[(n - 1) % 4][0] * pw, top + lift + ph, q.z + jig[(n - 1) % 4][1] * pw], w: pw, d: pd, h: ph });
    }
    // thin teal lines on the dial, from stack to stack: one stack hands settings to the others
    const ln = (o.links || []).map((pts) => lineGeo(pts, 0.055, top + E.motion)).filter(Boolean);
    if (ln.length) flat(merge(ln), "track", (f) => 0.4 + 0.45 * f, 5);
  } else if (id === "azure") {
    // ---- the footing: two tiers, all four corners cut; the only plate with real height ----
    const c = Math.min(0.6, 0.1 * Math.min(w, d));
    const tier = Math.min(0.42, 0.07 * Math.min(w, d));
    const low = chamferPts(w, d, c);
    outline = (i) => insetPoly(low, i);
    surface = tier;
    top = 0.36;
    const up = outline(tier);
    body(solidGeo(low, null, 0, 0.2), mixHex(def.ground, "#000000", 0.12), mixHex(def.groundLit, "#000000", 0.12));
    body(solidGeo(up, null, 0.2, 0.16), def.ground, def.groundLit);
    if (!board) flat(flatGeo(outline(tier + 0.2), null, top + E.pattern), def.ink, (f) => 0.8 * patA(f), 1, { alphaMap: hatchTex() });
    // the hatched front faces: no other plate has one
    const P = 0.5 * SQ2;
    const face = (x0, x1, y0, h, z) => {
      const g = new THREE.PlaneGeometry(x1 - x0, h);
      g.translate((x0 + x1) / 2, y0 + h / 2, z);
      const p = g.attributes.position, uv = g.attributes.uv;
      for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / P, p.getY(i) / P);
      return g;
    };
    if (!board) flat(merge([face(low[0].x, low[1].x, 0, 0.2, d / 2 + 0.004), face(up[0].x, up[1].x, 0.2, 0.16, -up[0].y + 0.004)]), def.ink, (f) => 0.2 + 0.4 * f, 1, { alphaMap: hatchFaceTex() });
    else {
      // (D86) the board's look: the plates seen edge-on. A glass band round the upper tier's foot
      // (its cut corners too), a row of small lights along the lower tier's faces, and a faint
      // square grid on the top in place of the hatch
      flat(solidGeo(outline(tier - 0.006), outline(tier), 0.215, 0.05), "#0078d4", (f) => 0.55 + 0.35 * f, 1);
      const dots = [];
      for (let k = 0; k < low.length; k++) {
        const a = low[k], b = low[(k + 1) % low.length], len = Math.hypot(b.x - a.x, b.y - a.y), ux = (b.x - a.x) / len, uy = (b.y - a.y) / len;
        const n = Math.floor(len / 0.45);
        for (let i = 0; i < n; i++) {
          const t = (len - (n - 1) * 0.45) / 2 + i * 0.45, sx = a.x + ux * t + uy * 0.004, sy = a.y + uy * t - ux * 0.004;
          const g = new THREE.BoxGeometry(0.05, 0.03, 0.004);
          g.rotateY(Math.atan2(uy, ux));
          g.translate(sx, 0.1, -sy);
          dots.push(g);
        }
      }
      flat(merge(dots), "#50e6ff", (f) => 0.35 + 0.45 * f, 1);
      // a line x = c (or z = c) clipped to the convex top outline
      const span = (pts, axis, c) => {
        let lo = Infinity, hi = -Infinity;
        for (let k = 0; k < pts.length; k++) {
          const a = pts[k], b = pts[(k + 1) % pts.length], av = axis ? a.y : a.x, bv = axis ? b.y : b.x;
          if ((av - c) * (bv - c) > 0 || av === bv) continue;
          const t = (c - av) / (bv - av), o2 = axis ? a.x + (b.x - a.x) * t : a.y + (b.y - a.y) * t;
          lo = Math.min(lo, o2);
          hi = Math.max(hi, o2);
        }
        return hi > lo ? [lo, hi] : null;
      };
      const gp = outline(tier + 0.04);
      for (const [set, lw] of [[desk, 0.012], [phone, 0.02]]) {
        const parts = [];
        for (let c = -Math.floor(w / 2 / 0.9) * 0.9; c < w / 2; c += 0.9) {
          const sp = span(gp, 0, c);
          if (sp) parts.push(stripGeo(c, -(sp[0] + sp[1]) / 2, lw, sp[1] - sp[0], 0, top + E.pattern));
        }
        for (let c = -Math.floor(d / 2 / 0.9) * 0.9; c < d / 2; c += 0.9) {
          const sp = span(gp, 1, c);
          if (sp) parts.push(stripGeo((sp[0] + sp[1]) / 2, -c, sp[1] - sp[0], lw, 0, top + E.pattern));
        }
        flat(merge(parts), "#5ea0ef", (f) => 0.05 + 0.05 * f, 1, null, set);
      }
    }
    for (const [set, k] of [[desk, 1], [phone, 1.5]])
      flat(merge([flatGeo(outline(0), outline(0.07 * k), 0.2 + E.edge), flatGeo(outline(tier), outline(tier + 0.07 * k), top + E.edge)]), def.edge, edgeA, 2, null, set);
    titleAt = [-w / 2 + tier + 1.6 * small, d / 2 - tier - 1.55 * small];
    // a level line: a short glint slides along the front edge of the upper tier
    const glint = flat(stripGeo(0, 0, 1.2 * small, 0.05, 0, 0), def.ink, () => 0, 5);
    glint.mesh.position.set(0, top + E.motion, -up[0].y - 0.1);
    const gx0 = up[0].x + 0.7 * small, gx1 = up[1].x - 0.7 * small;
    motion = (t, f) => {
      const u = t / 14 - Math.floor(t / 14);
      glint.mesh.position.x = gx0 + (gx1 - gx0) * u;
      return 0.7 * Math.sin(PI * u) * f;
    };
    motion.rec = glint;
  } else {
    // ---- the yard: a round-cornered plate with a kerb, plus marks and bays ----
    const rad = Math.min(1.1, 0.2 * Math.min(w, d));
    outline = (i) => roundPts(w - 2 * i, d - 2 * i, Math.max(0.03, rad - i));
    top = 0.1;
    body(solidGeo(outline(0), null, 0, top), def.ground, def.groundLit);
    // the kerb, with ONE opening on the left edge (towards Spacelift): where reads and writes cross
    // into Databricks. A plain gap: no gate, no bar. z.anchor("crossing") is its middle.
    let open = null;
    if (o.crossing !== false) {
      const c = o.crossing, straight = d / 2 - rad - 0.05;
      const gw = Math.min(typeof c === "object" && c && c.w ? c.w : U.clamp(0.17 * d, 0.6, 1.1), 2 * straight);
      const zc = U.clamp(typeof c === "number" ? c : typeof c === "object" && c && c.z != null ? c.z : 0.175 * d, -straight + gw / 2, straight - gw / 2);
      open = { z: zc, w: gw };
      crossAt = [-w / 2, zc];
    }
    // a band between two insets of the outline; with the opening it is a C, not a ring
    const band = (i0, i1) => {
      if (!open) return shapeOf(outline(i0), outline(i1));
      const side = (i) => {
        const pts = outline(i), cut = pts.length - 7; // the left edge runs from the back-left corner's last point to the front-left corner's first
        return [V2(-w / 2 + i, -open.z - open.w / 2), ...pts.slice(cut), ...pts.slice(0, cut), V2(-w / 2 + i, -open.z + open.w / 2)];
      };
      return new THREE.Shape(side(i0).concat(side(i1).reverse()));
    };
    const bandFlat = (i0, i1, y) => {
      const g = new THREE.ShapeGeometry(band(i0, i1));
      g.rotateX(-PI / 2);
      g.translate(0, y, 0);
      return g;
    };
    const kerb = new THREE.ExtrudeGeometry(band(0, 0.16), { depth: 0.08, bevelEnabled: false });
    kerb.rotateX(-PI / 2);
    kerb.translate(0, top, 0);
    body(kerb, mixHex(def.ground, def.edge, 0.4), mixHex(def.groundLit, def.edge, 0.4));
    if (!board) flat(flatGeo(outline(0.5 * small), null, top + E.pattern), def.ink, (f) => patA(f) + 0.15, 1, { alphaMap: plusTex() }); // (D86: the board's floor is plain)
    flat(bandFlat(0.05, 0.11, top + 0.08 + E.edge), def.edge, edgeA, 2, null, desk);
    flat(bandFlat(0.035, 0.125, top + 0.08 + E.edge), def.edge, edgeA, 2, null, phone);
    if (open) {
      // the sill: a line across the opening, and at each end a tick that runs from the yard out
      // over the kerb's line onto the ground below: a doorway on a floor plan, nothing more
      const y = top + E.edge, x0 = -w / 2 + 0.08, tin = Math.min(0.5, open.w * 0.5), tout = Math.min(0.45, open.w * 0.45), yb = E.edge - (lift > 0 ? 0 : -0.001);
      for (const [set, lw] of [[desk, 0.055], [phone, 0.085]]) {
        const parts = [stripGeo(x0, open.z, lw, open.w + lw, 0, y)];
        for (const sg of [-1, 1]) parts.push(stripGeo(x0 + tin / 2, open.z + (sg * open.w) / 2, tin, lw, 0, y), stripGeo(-w / 2 - tout / 2 - 0.04, open.z + (sg * open.w) / 2, tout, lw, 0, yb));
        flat(merge(parts), def.ink, (f) => 0.6 + 0.4 * f, 2, null, set);
      }
    }
    titleAt = [-w / 2 + 1.6 * small, d / 2 - 1.55 * small];
    // bays: four corner brackets where a thing stands or will stand
    for (const b of o.bays || []) {
      const bw = b.w || 2.6, bd = b.d || 2.6, arm = Math.min(0.5, bw / 3, bd / 3), th = 0.06, y = top + E.edge, parts = [];
      for (const sx of [-1, 1])
        for (const sz of [-1, 1]) {
          const cx = b.x + (sx * bw) / 2, cz = b.z + (sz * bd) / 2;
          parts.push(stripGeo(cx - (sx * arm) / 2, cz, arm, th, 0, y), stripGeo(cx, cz - (sz * arm) / 2, th, arm, 0, y));
        }
      const brackets = flat(merge(parts), def.ink, () => 0, 2);
      const pool = flat(stripGeo(b.x, b.z, bw * 1.7, bd * 1.7, 0, top + E.pool), def.pool, () => 0, 3, Object.assign({ alphaMap: poolTex() }, glow));
      const bay = { id: b.id, at: [b.x, top + lift, b.z], w: bw, d: bd, k: 0, brackets, pool };
      // light(k): the "ground plate lights" moment. Call it after set(), every frame.
      bay.light = (k) => {
        bay.k = k < 0 ? 0 : k > 1 ? 1 : k;
        paintBay(bay);
        return bay;
      };
      bays[b.id] = bay;
      bayList.push(bay);
    }
    // a slow ripple from the middle of the yard: things here are running
    const ring = flat(new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2), def.pool, () => 0, 5, Object.assign({ alphaMap: ringTex() }, glow));
    ring.mesh.position.y = top + E.motion;
    const rMax = Math.max(0.5, Math.min(w, d) / 2 - 0.5);
    motion = (t, f) => {
      const u = t / 8 - Math.floor(t / 8), sc = Math.max(0.01, rMax * u);
      ring.mesh.scale.set(sc, 1, sc);
      // in the "night" mood the ripple has stopped
      return 0.1 * (1 - u) * f * (1 - (W && W.moodMix ? W.moodMix("night") : 0));
    };
    motion.rec = ring;
  }

  // ---- the light pool, the mark and the name (the same for all four) ----
  // (D85: the plate's pool is its own violet; mint is kept for "past the gate")
  flat(unitUV(flatGeo(outline(surface), null, top + E.pool), w, d), round && o.plate ? def.edge : def.pool, poolA, 3, Object.assign({ alphaMap: poolTex() }, glow));
  if (Array.isArray(o.markAt)) titleAt = o.markAt.slice();
  else if (round && o.markAt === "front") titleAt = [0, r * 0.6];
  const ms = 1.1 * small;
  // (D85) the plate has no inlaid mark: its front is the run's lane, and the floor name names it
  if (o.mark !== false && o.inlay !== false && !(round && o.plate)) {
    const mk = flat(stripGeo(0, 0, ms, ms, 0, 0), def.ink, markA, 4, { alphaMap: markTex(id) });
    mk.mesh.position.set(titleAt[0], top + E.mark, titleAt[1]);
  }
  // the name: a page label (15px on every screen), the mark first, then the word in the zone's ink.
  // Beside the inlaid mark on a wide screen; at the middle of the front edge on a phone.
  const builtPhone = !!W.narrow;
  const deskName = nameAt || [titleAt[0] + (o.mark === false ? 0 : ms / 2 + 0.28), titleAt[1]];
  const phoneName = [0, d / 2 - (round ? 0.12 : 0.35)];
  const centred = builtPhone || !!nameAt;
  let label = null, subEl = null, subOn = false;
  const nameStr = typeof o.name === "string" ? o.name : def.name, subStr = o.sub === false ? "" : typeof o.sub === "string" ? o.sub : def.sub;
  if (o.name !== false) {
    const at = builtPhone ? phoneName : deskName;
    label = kit.label2d(nameStr, { parent: inner, at: [at[0], top + 0.02, at[1]], size: 15, color: def.ink, font: "body", weight: 700, align: centred ? "center" : "left" });
    const dress = () => {
      const el = label.el;
      // (D91) a district's sign: its own look, apart from the labels on things (body type, the district's colour)
      el.classList.add("zsign");
      el.dataset.zone = id;
      el.style.setProperty("--zc", def.ink);
      el.insertAdjacentHTML("afterbegin", '<span style="display:inline-block;vertical-align:-4px;margin-right:6px;line-height:0">' + D.parts.zoneMark(id, 18) + "</span>");
      if (subStr) {
        subEl = document.createElement("span");
        subEl.textContent = subStr;
        subEl.style.cssText = "display:" + (subOn ? "block" : "none") + ";font-size:14px;font-weight:500;line-height:1.3;margin-top:2px;opacity:.86;text-align:" + (centred ? "center" : "left");
        el.appendChild(subEl);
      }
      label._dirty = true;
    };
    dress();
    const setText = label.text;
    label.text = (s) => {
      const before = label._text;
      setText(s);
      if (label._text !== before) dress();
      return label;
    };
    label.zone = id;
  }

  const buildings = board && D.stationBuildings(inner, id, w, d, top);
  const st = { p: 0, f: 0, s: null, phone: null, ea: 0, subOk: true };
  const setFlat = (m, a) => {
    m.opacity = a;
    m.visible = a > 0.003;
    m.userData.baseOpacity = a; // so kit.fade() on a parent, called after set(), multiplies the right value
    m.userData.wasTransparent = true;
    m.userData.baseDepthWrite = false;
  };
  function paintThing(t) {
    setFlat(t.edges.material, st.p * (0.34 + 0.26 * st.f + 0.4 * t.k) * (t.dm == null ? 1 : t.dm));
  }
  function paintBay(bay) {
    setFlat(bay.brackets.m, st.p * st.ea * (0.55 + 0.45 * bay.k) + st.p * (1 - st.ea) * bay.k);
    setFlat(bay.pool.m, st.p * 0.4 * bay.k);
  }

  const z = {
    group, inner, id, w, d, r, top: top + lift, label,
    // (D86) the outline moved inwards by i, zone-local in shape space: [x, y] with y = -z
    outline: (i) => outline(i || 0).map((p) => [p.x, p.y]),
    set(presence, focus, s) {
      const p = presence < 0 ? 0 : presence > 1 ? 1 : presence, f = focus < 0 ? 0 : focus > 1 ? 1 : focus;
      st.p = p;
      st.f = f;
      st.s = s || null;
      group.visible = p > 0.004;
      if (!group.visible) {
        if (label) label.set(0);
        return z;
      }
      const isPhone = !!W.narrow;
      if (isPhone !== st.phone) {
        st.phone = isPhone;
        desk.visible = !isPhone;
        phone.visible = isPhone;
        if (label) {
          const at = isPhone ? phoneName : deskName;
          label.at(at[0], top + 0.02, at[1]);
        }
      }
      // the bolder pattern set on a phone: the same tiles, further apart (the tiles are shared, so are the steps)
      if (id === "github") rulesTex().repeat.set(1, 1 / (isPhone ? 1.0 : 0.6));
      else if (id === "azure") {
        hatchTex().repeat.setScalar(1 / ((isPhone ? 1.1 : 0.7) * SQ2));
        hatchFaceTex().repeat.setScalar(isPhone ? 0.62 : 1);
      } else if (id === "databricks") plusTex().repeat.setScalar(1 / (isPhone ? 2.4 : 1.5));
      if (buildings) {
        kit.fade(buildings, p);
        buildings.material.color.setScalar(0.41 + 0.59 * f);
      }
      // the ground
      const see = p < 0.995, lift = W.lift || 0;
      for (const b of bodies) {
        b.m.color.copy(b.c0).lerp(b.c1, f);
        if (lift > 0.002) b.m.color.lerp(b.c2, lift);
        b.m.opacity = p;
        b.m.transparent = see;
        b.m.depthWrite = !see;
        b.m.userData.baseOpacity = p;
        b.m.userData.wasTransparent = see;
        b.m.userData.baseDepthWrite = !see;
      }
      st.ea = edgeA(f);
      for (const q of flats) setFlat(q.m, q.fn(f) * p * (board ? 0.55 : 1));
      for (const bay of bayList) {
        bay.k = 0;
        paintBay(bay);
      }
      for (const t of thingList) {
        t.k = 0;
        t.dm = 1;
        paintThing(t);
      }
      // the ambient motion: from the time alone; held still for reduced motion and still pictures
      if (motion) {
        const t = !s || s.reduced ? 2.4 : s.t;
        setFlat(motion.rec.m, f > 0.02 ? motion(t, f, isPhone) * p : 0);
      }
      // the name shows when the zone is the subject; the small line too, on a wide screen
      if (label) {
        label.set(p * U.clamp01((f - 0.5) / 0.25));
        // (D91) a sign the step names on purpose (o.zoneNames) says what the place does, on a phone too
        const want = !!subEl && (st.subOk === "always" || (st.subOk && f > 0.75 && !isPhone));
        if (subEl && want !== subOn) {
          subOn = want;
          subEl.style.display = want ? "block" : "none";
          label._dirty = true;
          if (kit._labelsDirty) kit._labelsDirty();
        }
      }
      return z;
    },
    fade(a) {
      return z.set(a, st.f, st.s);
    },
    subject(k) {
      return z.set(st.p, k == null ? 1 : k, st.s);
    },
    showSub(on) {
      st.subOk = on === "always" ? "always" : on !== false;
      return z;
    },
    focus: () => st.f,
    bay(bid) {
      const b = bays[bid];
      if (!b) throw new Error('zone "' + id + '": no bay "' + bid + '"');
      return b;
    },
    anchor(name) {
      const y = top + lift, hw = w / 2, hd = d / 2;
      if (name === "front") return [0, y, hd];
      if (name === "back") return [0, y, -hd];
      if (name === "left") return [-hw, y, 0];
      if (name === "right") return [hw, y, 0];
      if (name === "title") return [titleAt[0], y, titleAt[1]];
      if (name === "crossing") {
        if (!crossAt) throw new Error('zone "' + id + '": no crossing (only the Databricks yard has the opening in its kerb)');
        return [crossAt[0], y, crossAt[1]];
      }
      return [0, y, 0];
    },
    stack(sid) {
      const t = things["stack:" + sid];
      if (!t) throw new Error('zone "' + id + '": no stack "' + sid + '"');
      return t;
    },
    repo(rid) {
      const t = things["repo:" + rid];
      if (!t) throw new Error('zone "' + id + '": no repo "' + rid + '"');
      return t;
    },
  };
  z.set(0, 0, null);
  return z;
};
// (D86) the shape helpers, for a scene that draws on a zone in its outline's own shapes
D.parts.zone.geo = { merge, roundPts, insetPoly, V2 };

// ---------------------------------------------------------------------------
// Deck.parts.platform(kit, opts): the four grounds in the ONE standard layout, with the few things
// that really exist on them, so every scene shows the same platform.
// GitHub's page with its repos (a small stack of file cards each) and the two thin lines, the
// branch above main; Spacelift's dial with one small pile of slabs per stack; then Azure's footing
// with the Databricks yard standing on its back left part (one opening in the yard's kerb, facing
// Spacelift: the crossing) and state's place on the footing's bare front right corner. The numbers
// are Deck.platformLayout (00-core.js), which a scene file may also call at its top level.
//
//   const P = Deck.parts.platform(kit, { scale: 1 });
//   group.add(P.group);                       // do not move or scale P.group: use `at` and `scale`
//   thing.position.set(...P.at("state"));     // add your things to your own group
//   P.set("github", 1, s);                    // every frame, from update()
//
//   opts   scale   1 (default): full size, 26.4 wide
//          at      [x, z]: where the layout's origin sits in your scene (default [0, 0])
//          bays    which bays the yard draws, from "shared", "analytics", "spare" (their places are
//                  fixed whichever are drawn). Default: all three. false or []: none
//          repos   which repos GitHub's page holds, from "config", "code", "module" (the workspace
//                  module's repo), "admin" (the admin stack's own code). Default: config and code.
//                  false: none
//          stacks  which stacks stand on the dial, from "admin", "foundation", "service".
//                  Default: all three. false: none
//          links   false: no thin teal lines (main and its branch on the page; main's end to the
//                  admin stack; the admin stack to each layer stack). Default: drawn for what is there
//          guide   true: the one teal guide line along the front of all four
//          look    "board" (D86): Azure and Databricks in the board's look (Deck.parts.zone's look)
//          names   false: no name labels at all (default: names follow the rule under set)
//          plate   true: Spacelift's ground is the square plate (D85: rounded corners, a grid, corner
//                  brackets, a ring hub) on the same box as the round dial; default: the dial
//          sub     { azure: "holds state" }: other words for a zone's small line; false for none
//   returns
//     group                     add it to your scene's group
//     layout                    the Deck.platformLayout this was built from (points, bays, cams ...)
//     zones                     { github, spacelift, azure, databricks }: the four Deck.parts.zone
//     github, spacelift, azure, databricks    the same four, by name
//     at(name)                  [x, y, z] of a named point, in your scene's space (a fresh array);
//                               an unknown name throws and lists the names (world.md has the table)
//     bay(id)                   { id, at, front, eyelet, w, d, drawn, light(k) }: light(k) lights the
//                               bay's four marks and its ground (call it after set(), every frame)
//     stack(id)                 { id, at, top, w, d, h, drawn, light(k) }: "admin" | "foundation" |
//                               "service". light(k): a run is on this stack (after set(), every frame)
//     repo(id)                  { id, at, top, front, w, h, d, drawn, light(k) }: "config" | "code" |
//                               "module" | "admin"
//     desk(who, zone)           { at, side }: who "dev" | "mate"; zone "github" | "spacelift" |
//                               "databricks": where that person's desk stands, on the floor
//     route(from, to)           layout.route: the way a dot goes between two places
//     set(focus, presence, s)   every frame. presence 0..1 (default 1). focus says what the step is about:
//                                 "github" | "spacelift" | "azure" | "databricks"   that zone is the
//                                     subject (lit, its name and small line shown); the other three
//                                     are background (dim, no name)
//                                 null or "all"   all four are lit; all four names, no small line
//                                 "none"          all four are background: four dim outlines, no names
//                                 { github: 1, spacelift: 0.4 }   a focus 0..1 for each (left out: 0):
//                                     for lighting them one by one; names by focus, no small line
//     guideLine(k)              0..1: how much of the guide line is drawn, from the left (default 1).
//                               Call it before set()
//     scratch                   { at, turn }: where scratch-test stands and its turn in radians
//     lane                      { shared, analytics, spare }: points from the crossing to each bay's front
//     cams                      layout.cams
// While a platform is in the picture the floor's own guide line and printed stop names rest.
// Budget (measured, all four lit, three bays, both repos, three stacks): see design/api/world.md.
// ---------------------------------------------------------------------------
const ZONE_IDS = ["github", "spacelift", "azure", "databricks"];
const BAY_IDS = ["shared", "analytics", "spare"];
const REPO_IDS = ["config", "code", "module", "admin"], STACK_IDS = ["admin", "foundation", "service"];
const pickIds = (opt, all, what) => {
  const want = opt === false ? [] : Array.isArray(opt) ? opt : all;
  for (const b of want) if (!all.includes(b)) throw new Error("Deck.parts.platform: no " + what + ' "' + b + '" (' + all.join(", ") + ")");
  return all.filter((b) => want.includes(b));
};
D.parts.platform = function (kit, opts) {
  const o = opts || {};
  const L = D.platformLayout({ scale: o.scale, at: o.at });
  const sc = L.scale;
  const group = new THREE.Group();
  group.name = "platform";
  group.userData.pad = true; // ground: not part of the subject a detail backdrop frames
  const want = pickIds(o.bays, BAY_IDS, "bay");
  const wantRepos = pickIds(o.repos === undefined ? ["config", "code"] : o.repos, REPO_IDS, "repo"), wantStacks = pickIds(o.stacks, STACK_IDS, "stack");
  const linked = o.links !== false;
  const subs = o.sub || {};
  const zones = {};
  for (const id of ZONE_IDS) {
    const q = L.zones[id];
    const zo = { w: q.w, d: q.d, lift: q.lift };
    if (id === "spacelift") {
      zo.r = q.r;
      zo.markAt = "front"; // the middle of the dial stays free for the stacks
      if (o.plate) zo.plate = true; // (D85) the square plate in place of the round dial
      zo.stacks = wantStacks.map((b) => ({ id: b, x: L.stacks[b].at[0] - q.x, z: L.stacks[b].at[2] - q.z, w: L.stacks[b].w, d: L.stacks[b].d, h: L.stacks[b].h, n: L.stacks[b].n }));
      if (linked && wantStacks.includes("admin")) zo.links = ["foundation", "service"].filter((b) => wantStacks.includes(b)).map((b) => L.links[b].map((pt) => [pt[0] - q.x, pt[2] - q.z]));
    }
    if (id === "github") {
      zo.repos = wantRepos.map((b) => ({ id: b, x: L.repos[b].at[0] - q.x, z: L.repos[b].at[2] - q.z, w: L.repos[b].w, h: L.repos[b].h, d: L.repos[b].d, n: L.repos[b].n }));
      if (linked && wantRepos.includes("config")) zo.lines = [L.lines.main, L.lines.branch].map((ln) => ln.map((pt) => [pt[0] - q.x, pt[2] - q.z]));
    }
    // the footing's mark and name: at the front of its bare front strip, clear of the yard's own
    // mark and of the way a dot takes along the yard's front to the state file
    if (id === "azure") zo.markAt = [-1.2 * sc, 3.55 * sc - 0.21];
    if (id === "databricks") {
      zo.bays = want.map((b) => ({ id: b, x: L.bays[b].x - q.x, z: L.bays[b].z - q.z, w: L.bays[b].w, d: L.bays[b].d }));
      zo.crossing = L.points.crossing[2] - q.z; // the one opening in the kerb, at the layout's named point
    }
    if (o.look) zo.look = o.look; // (D86)
    // (D88) the board's yard has no inlaid mark: its pads, subnets and lake carry it
    if (o.look === "board" && id === "databricks") zo.inlay = false;
    if (o.names === false) zo.name = false;
    if (subs[id] != null) zo.sub = subs[id];
    const z = D.parts.zone(kit, id, zo);
    if (Math.abs(z.top - q.top) > 1e-6) throw new Error("Deck.parts.platform: Deck.zones." + id + ".top is " + D.zones[id].top + " but the zone is built " + (z.top - q.lift) + " high");
    z.group.position.set(q.x, 0, q.z);
    group.add(z.group);
    zones[id] = z;
  }

  // the teal line a merged change follows from main's end to the stack it reaches first: over the
  // floor to the dial's rim, then on the dial to the pile
  let handoff = null;
  const firstStack = wantStacks.includes("admin") ? "admin" : wantStacks.includes("service") ? "service" : wantStacks[0];
  if (linked && wantRepos.includes("config") && firstStack) {
    const H = L.links.handoff, end = L.stacks[firstStack].at, parts = [];
    const seg = (a, b2, y) => {
      const len = Math.hypot(b2[0] - a[0], b2[2] - a[2]);
      if (len > 1e-4) parts.push(stripGeo((a[0] + b2[0]) / 2, (a[2] + b2[2]) / 2, len + 0.03, 0.055, Math.atan2(-(b2[2] - a[2]), b2[0] - a[0]), y));
    };
    seg(H[0], H[1], H[0][1]);
    seg(H[2], end, H[2][1]);
    const m = new THREE.Mesh(merge(parts), kit.flat("track", { transparent: true, opacity: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }));
    m.renderOrder = -8;
    m.userData.noFrame = true;
    group.add(m);
    handoff = m;
  }

  // the guide line: one teal line along the front of all four, with chevrons at the two borders
  let guide = null;
  if (o.guide) {
    const G = L.guide, len = G.x1 - G.x0;
    const strip = (w, a) => {
      const g = new THREE.PlaneGeometry(len, w);
      g.rotateX(-PI / 2);
      g.translate(len / 2, 0, 0); // so it draws in from its left end
      const m = new THREE.Mesh(g, kit.flat("track", { transparent: true, opacity: a, depthWrite: false }));
      m.position.set(G.x0, G.y, G.z);
      m.renderOrder = -19;
      m.userData.noFrame = true;
      group.add(m);
      return { m, a };
    };
    const line = strip(0.09, 0.9), glow = strip(Math.max(0.5, 0.9 * sc), 0.07);
    const chev = [];
    for (const bx of [-7.65, -2.15]) {
      const x = L.at[0] + bx * sc, parts = [];
      for (let k = -1; k <= 1; k++)
        for (const sgn of [-1, 1]) {
          const g = new THREE.PlaneGeometry(0.5, 0.08);
          g.rotateX(-PI / 2);
          g.rotateY(sgn * 0.75); // the two bars meet at the right: ">", the path's order (GitHub to Databricks)
          g.translate(x + k * 0.55, G.y + 0.002, G.z + sgn * 0.17);
          parts.push(g);
        }
      const m = new THREE.Mesh(merge(parts), kit.flat("track", { transparent: true, opacity: 0.55, depthWrite: false }));
      m.renderOrder = -19;
      m.userData.noFrame = true;
      group.add(m);
      chev.push({ m, u: (x - G.x0) / len });
    }
    guide = { line, glow, chev, k: 1 };
  }
  const setMat = (m, a) => {
    m.opacity = a;
    m.visible = a > 0.003;
    m.userData.baseOpacity = a;
    m.userData.wasTransparent = true;
    m.userData.baseDepthWrite = false;
  };
  const inPicture = () => {
    for (let n = group; n; n = n.parent) if (!n.visible) return false;
    return true;
  };

  const bayOut = {}, thingOut = {};
  // a stack or a repo, in the scene's space (the layout's numbers), with the zone's light(k)
  const thing = (kind, id, table, ids, wanted, zone) => {
    const key = kind + ":" + id;
    if (thingOut[key]) return thingOut[key];
    const q = table[id];
    if (!q) throw new Error("Deck.parts.platform: no " + kind + ' "' + id + '" (' + ids.join(", ") + ")");
    const drawn = wanted.includes(id) ? zone[kind](id) : null;
    const out = Object.assign({}, q, { at: q.at.slice(), top: q.top.slice(), drawn: !!drawn });
    if (q.front) out.front = q.front.slice();
    out.light = (k) => {
      if (drawn) drawn.light(k);
      return out;
    };
    // (Version 8) dim(a): this repo or pile at background strength (ROUND8-VISUAL P1)
    out.dim = (a) => {
      if (drawn && drawn.dim) drawn.dim(a);
      return out;
    };
    return (thingOut[key] = out);
  };
  const P = {
    group, layout: L, zones, cams: L.cams, scratch: L.scratch, lane: L.lane, route: L.route, plate: !!o.plate,
    stack: (id) => thing("stack", id, L.stacks, STACK_IDS, wantStacks, zones.spacelift),
    repo: (id) => thing("repo", id, L.repos, REPO_IDS, wantRepos, zones.github),
    desk(who, zone) {
      const d = L.desks[who] && L.desks[who][zone || (who === "mate" ? "spacelift" : "github")];
      if (!d) throw new Error('Deck.parts.platform: desk("' + who + '", "' + zone + '"): who is "dev" or "mate", zone is "github", "spacelift" or "databricks"');
      return { at: d.at.slice(), side: d.side };
    },
    github: zones.github, spacelift: zones.spacelift, azure: zones.azure, databricks: zones.databricks,
    at(name) {
      const pt = L.points[name];
      if (!pt) throw new Error('Deck.parts.platform: no point "' + name + '" (' + Object.keys(L.points).join(", ") + ")");
      return pt.slice();
    },
    bay(id) {
      if (bayOut[id]) return bayOut[id];
      const b = L.bays[id];
      if (!b) throw new Error('Deck.parts.platform: no bay "' + id + '" (shared, analytics or spare)');
      const drawn = want.includes(id) ? zones.databricks.bay(id) : null;
      const out = { id, at: b.at.slice(), front: b.front.slice(), eyelet: b.eyelet.slice(), w: b.w, d: b.d, drawn: !!drawn };
      out.light = (k) => {
        if (drawn) drawn.light(k);
        return out;
      };
      return (bayOut[id] = out);
    },
    guideLine(k) {
      if (guide) guide.k = k < 0 ? 0 : k > 1 ? 1 : k;
      return P;
    },
    set(focus, presence, s) {
      const narrowNow = () => !!(D.world && D.world.narrow);
      const p = presence == null ? 1 : presence < 0 ? 0 : presence > 1 ? 1 : presence;
      const one = typeof focus === "string" && focus !== "all" && focus !== "none";
      if (one && !zones[focus]) throw new Error('Deck.parts.platform: set("' + focus + '"): not a zone (github, spacelift, azure, databricks, "all", "none" or null)');
      group.visible = p > 0.004;
      for (const id of ZONE_IDS) {
        const f = focus == null || focus === "all" ? 1 : focus === "none" ? 0 : one ? (focus === id ? 1 : 0) : +focus[id] || 0;
        // the small line under a name only when one zone is the subject
        // (D91) or always, on a sign the step names on purpose (P.subAlways, set by 05-place.js)
        zones[id].showSub(P.subAlways && P.subAlways[id] ? "always" : one).set(p, f, s);
        // a phone: no zone name in the picture (ROUND8-GROUNDED 2.6 and 10.1: the screen's title bar
        // and the page's top line name the zone), except in an all-four view
        // (also a map of the four, as ticket.2 lights them in turn: 05-place.js hides the names a
        // step does not ask for)
        if (narrowNow() && focus != null && typeof focus === "string" && focus !== "all" && zones[id].label) zones[id].label.set(0);
      }
      if (handoff) setMat(handoff.material, p * (0.4 + 0.45 * Math.max(zones.github.focus(), zones.spacelift.focus())));
      // one teal line, not two, and no floor lettering under the desks: while a platform is in the
      // picture the floor's own guide line and its printed stop names rest
      if (W.marks && p > 0.02 && inPicture()) W.marks.visible = false;
      if (guide) {
        const k = guide.k;
        guide.line.m.scale.x = guide.glow.m.scale.x = Math.max(0.0001, k);
        setMat(guide.line.m.material, p * guide.line.a * (k > 0.001 ? 1 : 0));
        setMat(guide.glow.m.material, p * guide.glow.a * (k > 0.001 ? 1 : 0));
        for (const c of guide.chev) setMat(c.m.material, p * 0.55 * U.clamp01((k - c.u) / 0.04));
      }
      return P;
    },
  };
  P.set("none", 0, null);
  return P;
};

// ---------------------------------------------------------------------------
// A place's own ground. A story scene may say  zone: "github"  : the engine then lays that zone
// instead of the plain plate (kit.pad), by the same rule (once per place, by the place's FIRST
// stop; pad: false there turns it off for the whole place; pad: { w, d } or pad: { r } sizes it),
// hands it to build() as ctx.zone, and calls zone.set(...) every frame before the scene's update().
// The ground is the subject (lit, its name shown) only in a step whose zone it is (Deck.zoneFor:
// the step's own `zone`, else the scene's); in every other step of the place it is in the
// background, with no name.
// zoneOptions: { ... } on the scene passes more options (bays, sub, markAt ...).
// A scene that shows more than one zone sets pad: false and builds Deck.parts.platform. `zone` on
// such a scene (or on a later stop of its place) only names the zone for the page's top line and
// the mood: no ground is laid for it. (Before: a later stop of the place that named a zone got a
// whole second ground laid under the picture, with its name in the middle of it.)
// This runs from W.buildFloor, which boot calls just before it builds the scenes.
// ---------------------------------------------------------------------------
function layPlaceZones() {
  if (!D.story || !D.stations) return;
  const padded = Object.create(null);
  for (const sc of D.story) {
    const stn = D.stations[sc.station];
    if (!stn || stn.world || stn.story !== sc.id || padded[stn.place]) continue;
    padded[stn.place] = true; // the place's first stop decides, also when it says pad: false
    if (sc.pad === false || typeof sc.zone !== "string" || !D.zones[sc.zone]) continue;
    const zopts = Object.assign({}, typeof sc.pad === "object" ? sc.pad : {}, sc.zoneOptions || {});
    sc.pad = false; // so boot lays no plain plate here
    const build = sc.build, update = sc.update;
    let zone = null;
    const make = (group) => {
      zone = D.parts.zone(D.kit, sc.zone, zopts);
      group.add(zone.group);
      sc._zone = zone;
      return zone;
    };
    if (!sc.objs)
      sc.build = function (ctx) {
        ctx.zone = make(ctx.group);
        return build ? build.call(sc, ctx) : {};
      };
    sc.update = function (s, objs) {
      if (!zone && sc._group) make(sc._group);
      // (a place that is not drawn now needs no work: the engine hides its group)
      if (zone && sc._group && sc._group.visible) {
        const cur = D.current ? D.current() : null;
        const named = cur && D.zoneFor && D.state ? D.zoneFor(cur, D.state.beat) : sc.zone;
        zone.set(1, s.low ? 0.35 : named === sc.zone ? 1 : 0.4, s);
      }
      if (update) update.call(sc, s, objs);
    };
  }
}
const buildFloor = W.buildFloor;
W.buildFloor = function (stations) {
  buildFloor(stations);
  if (W.ok) layPlaceZones();
};
