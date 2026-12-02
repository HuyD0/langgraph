// The travelling change (design/ROUND8-GROUNDED.md, section 2.3: "what moves: the change, leg by
// leg"). The developer does not walk and carries nothing: what travels is the change, as ONE dot
// at a time, over the platform's named points (Deck.platformLayout, Deck.parts.platform):
//   blue          while it is your text: from the developer's monitor to the repo's branch line,
//                 into main at the merge, along the teal line to the stack on the dial
//   dashed teal   once a plan proposes it: one dashed line from the stack, through the crossing,
//                 to the bay (nothing blue is left: the change is now a plan)
//   purple        when the apply writes it: stack, across the gap, through the opening in the
//                 yard's kerb, into the bay; then stack to the state file
//   teal thread   once it is on record: from the warehouse's eyelet to its row in the state file
// Reads (white dots) and writes (purple dots) between Spacelift and Databricks or Azure are the
// same part: ch.read(from, to, k), ch.write(from, to, k).
//
//   const ch = Deck.parts.change(kit, { platform: P, parent: group, from: desk.at("screen") });
//   // update(s, o), every frame, AFTER P.set(...):
//   ch.set("commit", s.at(1));          // the leg, and how far through it (0..1)
//
// The scene gives the leg and a 0..1 progress; the part draws the dot, its short tail and what the
// change has left behind so far. It keeps no memory: set("apply", 0.4) alone draws everything the
// legs before "apply" left (the dashed line) and the purple dot 40% of the way, so a step can be
// opened in the middle of the deck, played backwards or caught as a still picture.
//
// The legs, in order (ch.legs). k runs 0..1 inside one leg; a leg named without k is at its end.
//   "typed"     nothing travels yet (the line is on the screen and on the monitor's face)
//   "commit"    blue: the monitor -> the repo's branch line; then it rests there
//   "check"     white: one sweep over the repo's front card (a read by the check); blue rests
//   "review"    nothing moves
//   "merge"     blue: along the branch line, down into main; rests where they meet
//   "handoff"   blue: along main to its end, over the floor to the dial, to the admin stack
//               (with admin: false: straight to the layer stack). Still blue: still your text
//   "settings"  blue: the admin stack -> the layer stack (with admin: false: nothing moves)
//   "plan"      three parts: "plan.state" white, stack -> state file and back; "plan.real" white,
//               stack -> each warehouse on record and back, through the crossing; "plan.line" the
//               dashed teal line draws from the stack to the bay and the blue dot fades
//   "confirm"   nothing moves (the dashed line waits)
//   "apply"     two parts: "apply.write" purple, stack -> through the crossing -> the bay, taking
//               up the dashed line as it goes; "apply.read" two white dots, the bay -> the stack
//   "record"    two parts: "record.write" purple, stack -> the new row of the state file;
//               "record.thread" the teal thread draws from the warehouse's eyelet to that row
//   "done"      nothing moves: the threads are what is left
//   "manual"    nothing moves, and that is the point: a change made in the UI comes through no path
//   "found"     white: stack -> the changed warehouse; it comes back amber, and that warehouse's
//               thread turns dashed amber (what is there differs from the record)
//   "putback"   purple: stack -> that warehouse; its thread is teal again
// A part of a leg can be named by itself: set("plan.line", k), set("apply.write", k).
//
// Deck.parts.change(kit, opts) -> ch
//   opts  platform   Deck.parts.platform(...) or a Deck.platformLayout(...): where the places are (needed)
//         parent     a group to add ch.group to (or add ch.group yourself)
//         from       [x, y, z]: where the change starts: the middle of the developer's monitor
//                    (Deck.parts.desk: desk.at("screen")). Default: above the "dev" desk point
//         to         the bay the new warehouse goes in (default "analytics")
//         known      the bays whose warehouses are on record already: a plan reads each, and each
//                    has its thread from the first leg on (default ["shared"])
//         manual     the bay whose warehouse gets the manual change (default "shared")
//         stack      the layer stack the run is on (default "service")
//         admin      false: the change goes from main straight to the layer stack. Default: it
//                    stops at the admin stack first when the platform draws one
//         points     { name: [x, y, z] }: your own end points, in the group's parent space, for
//                    "bay.<id>" (the front of your unit: w.at("front")), "eyelet.<id>"
//                    (w.at("eyelet")), "row.<id>" (the state card: st.anchor(i)) and "from"
//         threads    false: no threads are drawn (the state card's scene draws its own)
//         size       the dot's radius in world units (default 0.12 x the layout's scale, at least
//                    0.09). On screen the dot is never smaller than minPx
//         minPx      the smallest radius on screen, in px (default 6.5; a read is 0.8 of it)
//   ch.group                       add it to your scene's group (not needed with `parent`)
//   ch.legs                        the leg names, in order
//   ch.set(leg, k)                 every frame: the leg and its progress. set(null) or set("none"):
//                                  nothing of the journey is drawn (use read and write alone)
//   ch.read(from, to, k, o)        after set(), every frame while it shows: a white dot from one place
//   ch.write(from, to, k, o)       to another, k 0..1; write: a purple one. Places are a point's name
//                                  ("stack", "stack.admin", "state", "row.shared", "bay.shared",
//                                  "crossing", "azure.side", "branch", "from" ...) or [x, y, z]; the way
//                                  goes through the crossing by itself (layout.route).
//                                  o.color: another colour of the key, e.g. kit.C.warn for a read that
//                                  comes back with a difference; o.tail: false for no tail
//   ch.planned(bay, k, taken)      after set(): the dashed teal line from the stack to another bay, drawn
//                                  0..k from the stack; taken 0..1: how much a write has taken up
//   ch.thread(bay, a, differs)     after set(): that bay's thread, set directly: a 0..1 how much of it is
//                                  drawn; differs 0..1: dashed amber in place of teal
//   ch.link(pts, k, o)             after set(): a thin thread that lies on the ground like a cable,
//                                  through the places pts (names or [x, y, z]; the first and the last
//                                  are its ends, the ones between are ground points it passes), drawn
//                                  0..k from the first. o.color (default the thread's teal), o.alpha
//                                  (default 0.9; lower for a dim one), o.thickness (default 0.03),
//                                  o.arrow: true for a flat arrow head on the ground where the line
//                                  leaves the ground for its last end (it shows once drawn there)
//   ch.ride(pts, k, kind, o)       after set(): one dot (kind "read" | "write" | "typed") along a
//                                  link's own way, 0..1 from its first end (the same pts and
//                                  o.thickness as the link): a dot that follows the line on screen
//   ch.linkAt(pts, t, o)           (Version 7) [x, y, z]: the point t (0..1) along a link's own way
//   ch.pos()                       [x, y, z] of the dot that is moving now, or null: for the camera
//                                  or a label that rides it
//   ch.kind()                      "typed" | "read" | "write" | "" : what is moving now
//   ch.along(from, to, t)          [x, y, z]: the point t (0..1) of the way between two places
//   ch.fade(a)                     0..1: everything this part draws (default 1)
// Colours are the key's and nothing else, in unlit materials with no fog, so they are the same in
// every mood: blue = what you typed, white dot = a read, purple dot = a write, dashed teal =
// planned, teal thread = on record, amber = look again.
// Cost: one dot is 1 or 2 draw calls (a plain disc; a soft light round a white read); a tail of
// three marks only when a scene asks for one (o.tail: true); at most six dots are alive. On a
// phone a write spends its whole time in the part of its way the picture shows (Round 8 polish).
// The dashed line and each thread are 1 call each. Nothing is allocated per frame.

const D = Deck, U = D.util;
D.parts = D.parts || {};

const LEGS = ["typed", "commit", "check", "review", "merge", "handoff", "settings", "plan", "confirm", "apply", "record", "done", "manual", "found", "putback"];
// a part of a leg: [leg, from, to] of the leg's own progress
const SUBS = {
  "plan.state": ["plan", 0, 0.3], "plan.real": ["plan", 0.3, 0.7], "plan.line": ["plan", 0.7, 1],
  "apply.write": ["apply", 0, 0.6], "apply.read": ["apply", 0.62, 1],
  "record.write": ["record", 0, 0.6], "record.thread": ["record", 0.6, 1],
};
const KIND = { typed: { color: "typed", r: 1.12, px: 1 }, write: { color: "write", r: 1.08, px: 1 }, read: { color: "read", r: 0.86, px: 0.8 } };

// ---- textures: made once ----
let TEX = null;
function textures() {
  if (TEX) return TEX;
  const mk = (draw) => {
    const n = 64, cv = document.createElement("canvas");
    cv.width = cv.height = n;
    draw(cv.getContext("2d"), n);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  TEX = {
    // a disc in the material's colour with a dark rim, so a white dot reads on a pale floor too
    core: mk((c, n) => {
      c.fillStyle = "rgba(6,6,14,0.82)";
      c.beginPath();
      c.arc(n / 2, n / 2, n * 0.47, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#fff";
      c.beginPath();
      c.arc(n / 2, n / 2, n * 0.37, 0, Math.PI * 2);
      c.fill();
    }),
    // Round 8 polish: a plain disc with no rim, so a colour is exactly the key's (an amber dot
    // with a dark rim read olive); the floors are dark in every mood now
    plain: mk((c, n) => {
      c.fillStyle = "#fff";
      c.beginPath();
      c.arc(n / 2, n / 2, n * 0.37, 0, Math.PI * 2);
      c.fill();
    }),
    soft: mk((c, n) => {
      const g = c.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
      g.addColorStop(0, "rgba(255,255,255,0.9)");
      g.addColorStop(0.3, "rgba(255,255,255,0.32)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      c.fillStyle = g;
      c.fillRect(0, 0, n, n);
    }),
  };
  return TEX;
}

// ---- a way: a list of corner points made into a smooth, measured line ----
// The corners are rounded (radius r); at(t, out) gives the point t (0..1) of its length.
function makeWay(corners, r) {
  const V = corners.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
  const pts = [V[0].clone()];
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  for (let i = 1; i < V.length - 1; i++) {
    const p = V[i], l0 = p.distanceTo(V[i - 1]), l1 = p.distanceTo(V[i + 1]);
    const rr = Math.min(r, l0 * 0.45, l1 * 0.45);
    if (rr < 0.02) {
      pts.push(p.clone());
      continue;
    }
    a.copy(V[i - 1]).sub(p).setLength(rr).add(p);
    b.copy(V[i + 1]).sub(p).setLength(rr).add(p);
    for (let k = 0; k <= 6; k++) {
      const t = k / 6, u = 1 - t;
      pts.push(new THREE.Vector3(u * u * a.x + 2 * u * t * p.x + t * t * b.x, u * u * a.y + 2 * u * t * p.y + t * t * b.y, u * u * a.z + 2 * u * t * p.z + t * t * b.z));
    }
  }
  if (V.length > 1) pts.push(V[V.length - 1].clone());
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1]));
  const len = cum[cum.length - 1] || 1e-6;
  const at = (t, out) => {
    const d = (t < 0 ? 0 : t > 1 ? 1 : t) * len;
    let i = 1;
    while (i < cum.length - 1 && cum[i] < d) i++;
    const seg = cum[i] - cum[i - 1] || 1;
    return out.copy(pts[i - 1]).lerp(pts[Math.min(i, pts.length - 1)], (d - cum[i - 1]) / seg);
  };
  return { pts, cum, len, at };
}
// ---- a line of bars along a way: solid or dashed, drawn from u0 to u1 of its length ----
function makeBars(way, o) {
  const th = o.thickness, dash = o.dash || 0, gap = o.gap || 0;
  const pieces = []; // [u of its middle, matrix]
  const a = new THREE.Vector3(), b = new THREE.Vector3(), dir = new THREE.Vector3(), mid = new THREE.Vector3(), sc = new THREE.Vector3();
  const q = new THREE.Quaternion(), ux = new THREE.Vector3(1, 0, 0);
  const put = (d0, d1) => {
    way.at(d0 / way.len, a);
    way.at(d1 / way.len, b);
    dir.subVectors(b, a);
    const l = dir.length();
    if (l < 1e-5) return;
    q.setFromUnitVectors(ux, dir.normalize());
    mid.addVectors(a, b).multiplyScalar(0.5);
    sc.set(l + th * 0.4, th, th);
    pieces.push({ u: (d0 + d1) / 2 / way.len, m: new THREE.Matrix4().compose(mid, q, sc) });
  };
  if (dash) {
    const n = Math.max(1, Math.round(way.len / (dash + gap))), step = way.len / n, dl = (step * dash) / (dash + gap);
    for (let i = 0; i < n; i++) put(i * step + (step - dl) / 2, i * step + (step + dl) / 2);
  } else {
    // a solid line: one short bar per stretch of the (already smooth) way
    const n = Math.max(1, Math.ceil(way.len / 0.3));
    for (let i = 0; i < n; i++) put((i / n) * way.len, ((i + 1) / n) * way.len);
  }
  const mat = new THREE.MeshBasicMaterial({ color: D.kit.color(o.color), transparent: true, opacity: 0, toneMapped: false, fog: false, depthWrite: false });
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, Math.max(1, pieces.length));
  const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  mesh.frustumCulled = false;
  mesh.userData.isOutline = true;
  mesh.userData.noFrame = true;
  mesh.renderOrder = 6;
  mesh.visible = false;
  let r0 = -1, r1 = -1;
  return {
    mesh,
    // alpha, and the part of the length that is drawn (u0..u1). Matrices are rewritten only when the part changes
    set(alpha, u0, u1) {
      const on = alpha > 0.004 && u1 - u0 > 0.0005;
      mesh.visible = on;
      if (!on) return;
      mat.opacity = alpha;
      if (u0 !== r0 || u1 !== r1) {
        r0 = u0;
        r1 = u1;
        for (let i = 0; i < pieces.length; i++) mesh.setMatrixAt(i, pieces[i].u >= u0 && pieces[i].u <= u1 ? pieces[i].m : ZERO);
        mesh.instanceMatrix.needsUpdate = true;
      }
    },
  };
}

D.parts.change = function (kit, opts) {
  const o = opts || {};
  const L = o.platform && o.platform.layout ? o.platform.layout : o.platform;
  if (!L || !L.route || !L.points) throw new Error("Deck.parts.change: give it the platform: { platform: P } (a Deck.parts.platform or a Deck.platformLayout)");
  const sc = L.scale || 1;
  const toBay = o.to || "analytics", known = Array.isArray(o.known) ? o.known : ["shared"], manual = o.manual || "shared";
  const stackId = "stack." + (o.stack || "service");
  const viaAdmin = o.admin == null ? !(o.platform.stack && !o.platform.stack("admin").drawn) : !!o.admin;
  const own = Object.assign({}, o.points || {});
  if (o.from) own.from = o.from;
  for (const b of [toBay, manual].concat(known)) if (!L.bays[b]) throw new Error('Deck.parts.change: no bay "' + b + '" (' + Object.keys(L.bays).join(", ") + ")");
  const rowIds = known.concat(known.includes(toBay) ? [] : [toBay]);
  const R = Math.max(0.09, o.size || 0.12 * sc), MIN_PX = o.minPx || 6.5;
  const group = new THREE.Group();
  group.name = "change";
  group.userData.noFrame = true; // not part of the subject a backdrop frames
  if (o.parent) o.parent.add(group);

  // ---- places ----
  // a place's end point: your own (opts.points), else the layout's; a name the layout knows is
  // handed to layout.route as a name so the way is the standard one
  const place = (name) => {
    if (Array.isArray(name)) return name;
    if (own[name]) return own[name];
    if (name === "stack") return stackId;
    if (name === "from" || name === "monitor") {
      const d = L.points.dev;
      return [d[0] + 0.6 * sc, 1.75, d[2] - 0.1];
    }
    let m = /^row\.(.+)$/.exec(name);
    if (m) {
      const i = Math.max(0, rowIds.indexOf(m[1])), s0 = L.points.state;
      return [s0[0] - 0.3 * sc, s0[1] + (0.95 - 0.24 * i) * sc, s0[2] + 0.12 * sc];
    }
    m = /^eyelet\.(.+)$/.exec(name);
    if (m) {
      if (!L.bays[m[1]]) throw new Error('Deck.parts.change: no bay "' + m[1] + '"');
      return L.bays[m[1]].eyelet;
    }
    return name;
  };
  const ways = Object.create(null);
  const wayOf = (from, to) => {
    const key = (Array.isArray(from) ? from.join(",") : from) + ">" + (Array.isArray(to) ? to.join(",") : to);
    return ways[key] || (ways[key] = makeWay(L.route(place(from), place(to)), 0.34 * sc));
  };

  // ---- dots: a small pool; each is a core, a soft light and three tail marks ----
  const T = textures();
  const sprite = (map, add) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending }));
    s.renderOrder = add ? 8 : 9;
    s.visible = false;
    group.add(s);
    return s;
  };
  const pool = [];
  // (Version 7: six, so a ghost run, a plan and a ride can share one frame)
  for (let i = 0; i < 6; i++) pool.push({ core: sprite(T.plain), soft: sprite(T.soft, true), tail: [sprite(T.plain), sprite(T.plain), sprite(T.plain)] });
  let used = 0;
  const v = new THREE.Vector3(), v2 = new THREE.Vector3();
  const colors = Object.create(null);
  const colorOf = (c) => colors[c] || (colors[c] = kit.color(c));
  // world units per screen px at a point, from the camera the world draws with
  const perPx = (p) => {
    const cam = D.world && D.world.camera;
    if (!cam || typeof window === "undefined") return 0;
    group.updateWorldMatrix(true, false);
    v2.copy(p).applyMatrix4(group.matrixWorld);
    return (2 * v2.distanceTo(cam.position) * Math.tan((cam.fov * Math.PI) / 360)) / Math.max(1, window.innerHeight);
  };
  const st = { fade: 1, pos: null, kind: "", posV: new THREE.Vector3() };
  // one dot at t (0..1) of a way; moving: with its tail
  const emit = (kind, way, t, alpha, eo) => {
    if (used >= pool.length || alpha <= 0.004) return;
    const K = KIND[kind] || KIND.read, d = pool[used++];
    const col = colorOf(eo && eo.color ? eo.color : kit.C[K.color]);
    const rest = !!(eo && eo.rest);
    way.at(t, v);
    const wpp = perPx(v);
    // (deck 7: on a phone the dot is drawn 1.3 times as large on screen: at 13px it was lost)
    const r = Math.max(R * K.r * (rest ? 0.9 : 1), MIN_PX * (D.world && D.world.narrow ? 1.3 : 1) * K.px * wpp * (rest ? 0.92 : 1));
    const a = alpha * st.fade;
    d.core.visible = true;
    d.core.position.copy(v);
    d.core.scale.setScalar(r * 2 / 0.74); // the disc is 74% of the picture (the rest is its dark rim)
    d.core.material.color.copy(col);
    d.core.material.opacity = a;
    // a soft light only round a white read (an additive halo turned amber and purple muddy)
    d.soft.visible = kind === "read" && !(eo && eo.color);
    d.soft.position.copy(v);
    d.soft.scale.setScalar(r * (rest ? 4.2 : 5.5));
    d.soft.material.color.copy(col);
    d.soft.material.opacity = a * (rest ? 0.25 : 0.4);
    // Round 8 polish: one dot, no trail (three marks behind a dot read as three dots); a scene may
    // still ask for one with o.tail: true
    const tail = !rest && !!(eo && eo.tail === true) && t > 0 && t < 1;
    const gapT = (r * 1.9) / way.len;
    for (let i = 0; i < 3; i++) {
      const s = d.tail[i], tt = t - gapT * (i + 1);
      s.visible = tail && tt > 0;
      if (!s.visible) continue;
      way.at(tt, s.position);
      s.scale.setScalar((r * 2 / 0.74) * (0.72 - 0.16 * i));
      s.material.color.copy(col);
      s.material.opacity = a * (0.6 - 0.16 * i);
    }
    if (!rest) {
      st.pos = st.posV.copy(v);
      st.kind = kind;
    }
  };
  // the first point (0..1) of a way that is inside the picture, from the camera the world draws
  // with (a phone: the stack is often out of the picture, and a write spent most of its time there)
  const pv = new THREE.Vector3();
  const firstSeen = (way) => {
    const cam = D.world && D.world.camera;
    if (!cam) return 0;
    group.updateWorldMatrix(true, false);
    for (let i = 0; i <= 24; i++) {
      way.at(i / 24, pv);
      pv.applyMatrix4(group.matrixWorld).project(cam);
      if (pv.z > -1 && pv.z < 1 && Math.abs(pv.x) < 0.92 && Math.abs(pv.y) < 0.92) return Math.max(0, (i - 1) / 24);
    }
    return 0;
  };
  // a dot that travels a way once: in at the start, gone when it lands. On a phone a write starts
  // where its way comes into the picture, so the whole of its time is seen (Round 8 polish)
  const travel = (kind, from, to, k, eo) => {
    if (!(k > 0 && k < 1)) return;
    const way = wayOf(from, to);
    let t = U.smooth(k);
    if (kind === "write" && D.world && D.world.narrow) {
      const t0 = firstSeen(way);
      t = t0 + (1 - t0) * t;
    }
    emit(kind, way, t, U.clamp01(k / 0.05) * U.clamp01((1 - k) / 0.05), eo);
  };

  // ---- what the change leaves behind: the dashed line (planned) and the threads (on record) ----
  const lines = Object.create(null);
  const plannedLine = (bay) => {
    if (!lines[bay]) {
      lines[bay] = makeBars(wayOf("stack", "bay." + bay), { color: kit.C.planned, thickness: 0.045, dash: 0.2 * Math.max(0.8, sc), gap: 0.15 * Math.max(0.8, sc) });
      group.add(lines[bay].mesh);
    }
    return lines[bay];
  };
  const threads = Object.create(null);
  // a thread lies on the ground like a cable, never arches over the yard: from the eyelet off the
  // plinth's right side, forward through the gap to the next bay, along the front of the bays (each
  // bay its own lane, so two threads never lie on one another), over the yard's right kerb onto the
  // footing, round to the front of the state card and up to its row. Nothing crosses a unit, a
  // label's place under a plinth, or the counter over a unit.
  const groundWay = (a, b, bay) => {
    const Y = L.zones.databricks, bx = L.bays[bay], i = Math.max(0, ["shared", "analytics", "spare"].indexOf(bay));
    const y = Y.top + 0.015, ay = L.zones.azure.top + 0.015;
    const side = bx.x + bx.w / 2 + 0.02 * sc; // just outside the bay's right edge, in the gap to the next bay
    const lane = Y.z + Y.d / 2 - (0.42 + 0.14 * i) * sc; // near the yard's front kerb, in front of the name labels
    const xr = Y.x + Y.w / 2; // the yard's right kerb
    const fz = b[2] + 0.25 * sc; // in front of the card's face
    const pts = [a, [side, a[1], a[2]], [side, y, a[2]], [side, y, lane], [xr - 0.25 * sc, y, lane], [xr + 0.3 * sc, ay, lane], [b[0] - 0.45 * sc, ay, fz], [b[0] - 0.45 * sc, b[1], fz], b];
    return makeWay(pts, 0.14 * sc);
  };
  const threadOf = (bay) => {
    if (!threads[bay]) {
      const a = place("eyelet." + bay), b = place("row." + bay);
      const way = groundWay(a, b, bay);
      const t = { on: makeBars(way, { color: kit.C.thread, thickness: 0.03 }), differs: makeBars(way, { color: kit.C.warn, thickness: 0.036, dash: 0.16, gap: 0.11 }), a: 0, d: 0 };
      group.add(t.on.mesh, t.differs.mesh);
      threads[bay] = t;
    }
    return threads[bay];
  };
  // fromRow: drawn from the state file's end (the card -> the warehouse: the three places' thread,
  // 05-place.js o.tie), not from the eyelet
  const paintThread = (bay, a, differs, fromRow) => {
    const t = threadOf(bay);
    const dd = U.clamp01(differs || 0), aa = U.clamp01(a);
    const u0 = fromRow ? 1 - aa : 0, u1 = fromRow ? 1 : aa;
    t.on.set(0.9 * st.fade * (1 - dd), u0, u1);
    t.differs.set(0.95 * st.fade * dd, u0, u1);
  };
  // ---- links: a thread on the ground between any places (ch.link) ----
  const linkWays = Object.create(null);
  // the height of the ground at (x, z): the highest ground there, else the neutral floor
  // (D85) a platform built with Spacelift's square plate (plate: true) is tested by the box for
  // every ground (the plate stands on the same 5 x 5 box the round dial had), so a thread in one
  // of its corners lies on the plate; a platform with the round dial keeps the circle
  const square = !!(o.platform && o.platform.plate);
  const groundY = (x, z) => {
    let y = 0;
    for (const id in L.zones) {
      const q = L.zones[id];
      const inside = q.r && !square ? Math.hypot(x - q.x, z - q.z) <= q.r : Math.abs(x - q.x) <= q.w / 2 && Math.abs(z - q.z) <= q.d / 2;
      if (inside && q.top > y) y = q.top;
    }
    return y;
  };
  const coord = (name) => {
    if (Array.isArray(name)) return name;
    if (own[name]) return own[name];
    let m = /^repo\.(.+)$/.exec(name);
    if (m && L.repos[m[1]]) return L.repos[m[1]].top;
    m = /^stack\.(.+)$/.exec(name);
    if (m && L.stacks[m[1]]) return L.stacks[m[1]].top;
    if (name === "stack") return L.stacks[o.stack || "service"].top;
    m = /^bay\.(.+)$/.exec(name);
    if (m && L.bays[m[1]]) return L.bays[m[1]].front;
    const p = place(name);
    if (Array.isArray(p)) return p;
    if (L.points[name]) return L.points[name];
    throw new Error('Deck.parts.change.link: no place "' + name + '"');
  };
  // a link's way: down from its first end, along the ground through each point, up to its last
  // end. th: the cable's thickness. Its arrow head (o.arrow) lies flat on the ground at the last
  // ground point, pointing along the last stretch of ground: it shows once the line is drawn there
  // arc > 0: the first stretch (from the first end to the next place, on the ground) is a raised
  // arc that peaks arc above the straight way between them, not a cable on the ground: a link that
  // must read as "this is read by that" across two grounds (05-place.js, the repo map)
  const linkOf = (pts, th, arc, dash) => {
    const key = pts.map((q) => (Array.isArray(q) ? q.join(",") : q)).join(">") + "|" + th + (arc ? "|a" + arc : "") + (dash ? "|d" : "");
    if (linkWays[key]) return linkWays[key];
    const P = pts.map(coord);
    const lift = 0.025;
    const out = [P[0].slice()];
    const onGround = (q) => [q[0], groundY(q[0], q[2]) + lift, q[2]];
    let prev = onGround(P[0]);
    let i0 = 1;
    if (arc > 0 && P.length >= 2) {
      const a = P[0], b = onGround(P[Math.min(1, P.length - 1)]);
      const n = Math.max(8, Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.15));
      for (let j = 1; j <= n; j++) {
        const t = j / n;
        out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + arc * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]);
      }
      prev = b;
      i0 = 2;
      if (P.length === 2) out.pop(); // the last end is pushed below
    } else out.push(prev);
    for (let i = i0; i < P.length; i++) {
      const next = onGround(P[i]);
      const n = Math.max(1, Math.ceil(Math.hypot(next[0] - prev[0], next[2] - prev[2]) / 0.2));
      for (let j = 1; j <= n; j++) {
        const t = j / n, x = prev[0] + (next[0] - prev[0]) * t, z = prev[2] + (next[2] - prev[2]) * t;
        out.push([x, groundY(x, z) + lift, z]);
      }
      prev = next;
    }
    out.push(P[P.length - 1].slice());
    const way = makeWay(out, 0);
    const bars = makeBars(way, dash ? { color: kit.C.thread, thickness: th * 1.15, dash: 0.16, gap: 0.11 } : { color: kit.C.thread, thickness: th });
    group.add(bars.mesh);
    // the arrow head: at the last ground point, along the ground stretch before it
    const gi = out.length - 2;
    let pj = gi - 1;
    while (pj > 1 && Math.hypot(out[gi][0] - out[pj][0], out[gi][2] - out[pj][2]) < 0.25) pj--;
    const dx = out[gi][0] - out[pj][0], dz = out[gi][2] - out[pj][2];
    const len = Math.max(0.16, th * 6.5), wid = Math.max(0.13, th * 5.2);
    const tri = new THREE.Shape();
    tri.moveTo(0, 0);
    tri.lineTo(-len, wid / 2);
    tri.lineTo(-len, -wid / 2);
    tri.lineTo(0, 0);
    const hg = new THREE.ShapeGeometry(tri);
    hg.rotateX(-Math.PI / 2); // flat on the ground, its tip along +x
    const head = new THREE.Mesh(hg, new THREE.MeshBasicMaterial({ color: kit.color(kit.C.thread), transparent: true, opacity: 0, toneMapped: false, fog: false, depthWrite: false, side: THREE.DoubleSide }));
    head.position.set(out[gi][0], out[gi][1] + 0.006, out[gi][2]);
    head.rotation.y = Math.atan2(-dz, dx);
    head.renderOrder = 6;
    head.visible = false;
    head.userData.noFrame = true;
    group.add(head);
    // how far along the way (0..1) the arrow head stands
    let d = 0;
    for (let i = 1; i <= gi; i++) d += Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1], out[i][2] - out[i - 1][2]);
    return (linkWays[key] = { way, bars, color: null, head, uHead: Math.min(1, d / (way.len || 1)) });
  };

  const sweep = [];
  const sweepWay = () => {
    if (!sweep[0]) {
      const f = L.repos.config.front, w = L.repos.config.w;
      sweep[0] = makeWay([[f[0] - w * 0.42, f[1], f[2] + 0.04], [f[0] + w * 0.42, f[1], f[2] + 0.04]], 0);
    }
    return sweep[0];
  };

  const idx = (name) => LEGS.indexOf(name);
  const ch = {
    group, legs: LEGS.slice(),
    set(leg, k) {
      // nothing of last frame stays
      used = 0;
      st.pos = null;
      st.kind = "";
      for (const d of pool) {
        d.core.visible = d.soft.visible = false;
        for (const s of d.tail) s.visible = false;
      }
      for (const b in lines) lines[b].set(0, 0, 0);
      for (const b in threads) {
        threads[b].on.set(0, 0, 0);
        threads[b].differs.set(0, 0, 0);
      }
      for (const kk in linkWays) {
        linkWays[kk].bars.set(0, 0, 0);
        linkWays[kk].head.visible = false;
      }
      group.visible = st.fade > 0.004;
      if (leg == null || leg === "none" || !group.visible) return ch;
      k = k == null ? 1 : U.clamp01(k);
      if (SUBS[leg]) {
        const sub = SUBS[leg];
        k = sub[1] + (sub[2] - sub[1]) * k;
        leg = sub[0];
      }
      const at = idx(leg);
      if (at < 0) throw new Error('Deck.parts.change: no leg "' + leg + '". Legs: ' + LEGS.join(", ") + "; parts: " + Object.keys(SUBS).join(", "));
      const p = (name) => (at > idx(name) ? 1 : at === idx(name) ? k : 0); // like s.at(i), for a leg
      const pPlan = p("plan"), pApply = p("apply"), pRec = p("record"), pFound = p("found"), pBack = p("putback");

      // the blue dot: moving in its own legs, resting between them, gone once the plan's line is drawn
      const blue = [["commit", "from", "branch"], ["merge", "branch", "merge"], ["handoff", "merge", viaAdmin ? "stack.admin" : "stack"]];
      if (viaAdmin) blue.push(["settings", "stack.admin", "stack"]);
      const blueA = 1 - U.seq(pPlan, 0.7, 0.86);
      if (blueA > 0.004) {
        let cur = null;
        for (const b of blue) if (p(b[0]) > 0) cur = b;
        if (cur) {
          const kk = p(cur[0]), way = wayOf(cur[1], cur[2]);
          if (kk < 1) emit("typed", way, U.smooth(kk), blueA * U.clamp01(kk / 0.04));
          else if (!st.noRest) emit("typed", way, 1, blueA, { rest: true });
        }
      }
      // the check reads the file once
      const pc = p("check");
      if (pc > 0 && pc < 1) emit("read", sweepWay(), U.smooth(pc), U.clamp01(pc / 0.08) * U.clamp01((1 - pc) / 0.08), { tail: false });

      // the plan: read the state file, read each warehouse on record, then draw the dashed line
      if (pPlan > 0 && pPlan < 1) {
        const a = U.seq(pPlan, 0, 0.3);
        travel("read", "stack", "row." + (known[0] || toBay), U.seq(a, 0, 0.5));
        travel("read", "row." + (known[0] || toBay), "stack", U.seq(a, 0.5, 1));
        const b = U.seq(pPlan, 0.3, 0.7), n = Math.max(1, known.length);
        known.forEach((bay, i) => {
          const q = U.seq(b, i / n, (i + 1) / n);
          travel("read", "stack", "bay." + bay, U.seq(q, 0, 0.5));
          travel("read", "bay." + bay, "stack", U.seq(q, 0.5, 1));
        });
      }
      const drawn = U.smooth(U.seq(pPlan, 0.7, 1)), taken = U.smooth(U.seq(pApply, 0, 0.6));
      if (drawn > taken + 0.0005 && taken < 0.999) plannedLine(toBay).set(0.95 * st.fade, taken, drawn);

      // the apply: one write through the crossing into the bay; then the reads come back
      if (pApply > 0 && pApply < 1) {
        travel("write", "stack", "bay." + toBay, U.seq(pApply, 0, 0.6));
        travel("read", "bay." + toBay, "stack", U.seq(pApply, 0.62, 0.8));
        travel("read", "bay." + toBay, "stack", U.seq(pApply, 0.82, 1));
      }
      // the record: a write to the state file, then the thread
      if (pRec > 0 && pRec < 1) travel("write", "stack", "row." + toBay, U.seq(pRec, 0, 0.6));
      if (o.threads !== false) {
        const differs = U.seq(pFound, 0.45, 0.6) * (1 - U.seq(pBack, 0.7, 0.9));
        for (const bay of known) paintThread(bay, 1, bay === manual ? differs : 0);
        if (!known.includes(toBay)) {
          const tk = U.smooth(U.seq(pRec, 0.6, 1));
          if (tk > 0.001) paintThread(toBay, tk, toBay === manual ? differs : 0);
        }
      }
      // found: the read goes out white and comes back amber
      if (pFound > 0 && pFound < 1) {
        travel("read", "stack", "bay." + manual, U.seq(pFound, 0, 0.45));
        travel("read", "bay." + manual, "stack", U.seq(pFound, 0.5, 0.95), { color: kit.C.warn });
      }
      // put back: a write to that warehouse
      if (pBack > 0 && pBack < 1) travel("write", "stack", "bay." + manual, U.seq(pBack, 0, 0.7));
      return ch;
    },
    read(from, to, k, eo) {
      travel("read", from, to, k, eo);
      return ch;
    },
    write(from, to, k, eo) {
      travel("write", from, to, k, eo);
      return ch;
    },
    planned(bay, k, taken) {
      const a = U.clamp01(taken || 0), b = U.clamp01(k == null ? 1 : k);
      plannedLine(bay || toBay).set(b > a ? 0.95 * st.fade : 0, a, b);
      return ch;
    },
    thread(bay, a, differs, fromRow) {
      paintThread(bay, a == null ? 1 : a, differs, fromRow);
      return ch;
    },
    // (Version 8) typed(from, to, k): your blue dot travelling between two places by itself (a
    // runbook change: your monitor -> its branch line -> main); rest(at, kind): a dot resting at a
    // place ("typed": your change waiting there, as the legs leave one)
    typed(from, to, k, eo) {
      travel("typed", from, to, k, eo);
      return ch;
    },
    rest(at, kind, eo) {
      const p = coord(at);
      const way = wayOf(p, p);
      emit(kind === "write" || kind === "read" ? kind : "typed", way, 1, eo && eo.alpha != null ? U.clamp01(eo.alpha) : 1, Object.assign({ rest: true }, eo || {}));
      return ch;
    },
    link(pts, k, lo) {
      if (!Array.isArray(pts) || pts.length < 2) throw new Error("Deck.parts.change.link: give two places or more");
      const eo = lo || {};
      const l = linkOf(pts, eo.thickness || 0.03, eo.arc || 0, !!eo.dash);
      const c = eo.color || kit.C.thread;
      if (l.color !== c) {
        const col = kit.color(c);
        l.bars.mesh.material.color.copy(col);
        l.head.material.color.copy(col);
        l.color = c;
      }
      const kk = U.clamp01(k == null ? 1 : k);
      const al = (eo.alpha == null ? 0.9 : eo.alpha) * st.fade;
      l.bars.set(al, 0, kk);
      // the arrow head shows once the line has been drawn as far as it
      const ha = eo.arrow ? al * U.clamp01((kk - l.uHead + 0.02) / 0.04) : 0;
      l.head.visible = ha > 0.004 && group.visible;
      l.head.material.opacity = Math.min(1, ha * 1.05);
      return ch;
    },
    // ride(pts, k, kind, o): one dot travelling along a link's own way (the same pts as link(),
    // and the same o.thickness), 0..1 from its first end. kind "read" (white), "write" (purple) or
    // "typed" (blue); o.color: another colour of the key (kit.C.warn for a read that comes back
    // amber). A dot that rides a link follows the line the viewer sees, not the standard route
    ride(pts, k, kind, lo) {
      if (!(k > 0 && k < 1)) return ch;
      const eo = lo || {};
      const l = linkOf(pts, eo.thickness || 0.03, eo.arc || 0);
      emit(kind === "write" || kind === "typed" ? kind : "read", l.way, U.smooth(k), U.clamp01(k / 0.05) * U.clamp01((1 - k) / 0.05), eo);
      return ch;
    },
    // (Version 7) linkAt(pts, t, o): the point t (0..1) along a link's own way (the same pts and
    // o.thickness / o.arc as link()), for a label that rides a line (05-place.js: the ghost run)
    linkAt(pts, t, lo) {
      const eo = lo || {};
      const l = linkOf(pts, eo.thickness || 0.03, eo.arc || 0, !!eo.dash);
      return l.way.at(U.clamp01(t), v).toArray();
    },
    // noRest(true): a blue dot that has arrived is not drawn resting (05-place.js: not on the creature)
    noRest(on) {
      st.noRest = !!on;
      return ch;
    },
    pos: () => (st.pos ? [st.pos.x, st.pos.y, st.pos.z] : null),
    kind: () => st.kind,
    along(from, to, t) {
      return wayOf(from, to).at(t, v).toArray();
    },
    fade(a) {
      st.fade = U.clamp01(a);
      return ch;
    },
  };
  ch.set(null);
  return ch;
};
