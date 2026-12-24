// The kit: every scene builds its picture from these parts, so the whole floor
// looks like one place. All sizes are world units (a folder is about 2.6 wide).
// Everything returned is a THREE.Object3D whose origin is documented per part.

const D = Deck, T = D.tokens;
const kit = (D.kit = {});

kit.maxAniso = 1;
kit.init = function (renderer) {
  kit.maxAniso = renderer ? renderer.capabilities.getMaxAnisotropy() : 1;
  if (kit._wrapShift) kit._wrapShift(); // see setSubject, below
};

kit.color = (c) => new THREE.Color(T[c] || c);

// C: the colours by what they MEAN (Round 7: one colour, one meaning). Each value is a token
// name, so it works anywhere a colour is taken: kit.text(.., { color: kit.C.write }),
// kit.path(.., { color: kit.C.write }), kit.travel(.., { color: kit.C.read }).
// The help overlay ("?") shows the same key to the viewer.
kit.C = {
  structure: "track", // teal: the floor line, shelf frames
  thread: "track", //    teal: the thin lines "described in code" and "on record" (kit.wire, kit.thread)
  planned: "track", //   dashed (the dash is the meaning; kit.ghost)
  removal: "muted", //   grey dashed: planned to be removed (kit.leaving)
  typed: "accent", //    blue: what you typed
  pass: "pass", //       green check: passed, done
  hand: "fail", //       red: a manual change, made by clicking in the UI (the red creature)
  manual: "fail", //     (the same red, by its Round 8 name)
  fail: "fail", //       red: a failure
  write: "write", //     apply writing through the provider: its own strong colour
  read: "read", //       a read (refresh) through the provider: a cool white light of its own (not teal)
  warn: "hint", //       amber: look again: something differs from the record, or changed since it was checked
  differs: "hint", //    (the same amber, by its other name)
  real: "bone", //       a real, built thing (neutral)
};

// A matte, slightly rough surface. Pass a token name ("bone") or a hex string.
kit.mat = function (color, o) {
  return new THREE.MeshStandardMaterial(
    Object.assign({ color: kit.color(color), roughness: 0.82, metalness: 0.0 }, o || {})
  );
};

// A flat-coloured, unlit material: for marks and lines that must keep their token colour.
kit.flat = function (color, o) {
  return new THREE.MeshBasicMaterial(Object.assign({ color: kit.color(color), toneMapped: false }, o || {}));
};

function shadowed(mesh) {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// box(w, h, d, color): origin at the centre.
kit.box = function (w, h, d, color, o) {
  return shadowed(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), kit.mat(color || "bone", o)));
};

// slab(w, h, d, r, color): a rounded rectangle w x h (in X and Y), d thick (Z). Origin at the centre.
kit.slab = function (w, h, d, r, color, o) {
  r = Math.min(r == null ? 0.08 : r, w / 2 - 0.001, h / 2 - 0.001);
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x + w, y + h - r);
  s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  s.lineTo(x + r, y + h);
  s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + r);
  s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 5 });
  g.translate(0, 0, -d / 2);
  return shadowed(new THREE.Mesh(g, kit.mat(color || "bone", o)));
};

// cyl(radius, height, color): upright cylinder, origin at the centre.
kit.cyl = function (r, h, color, o) {
  return shadowed(new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 40), kit.mat(color || "bone", o)));
};

// text(string, options): words drawn on a transparent plane that faces +Z.
//   size   line height in world units (default 0.4)
//   font   "mono" (default) | "head" | "display" | "body" | "moment"
//   color  token name or hex (default fg)
//   weight font weight; align "left" | "center" | "right" for multi-line text
//   anchor "center" (default) | "left" | "right": where x = 0 sits on the plane
//   bg     optional token/hex painted behind the words as a rounded label
// The result has userData.w and userData.h (its size in world units).
kit.text = function (str, o) {
  o = o || {};
  const size = o.size || 0.4;
  const fontKey = o.font || "mono";
  const weight = o.weight || (fontKey === "head" || fontKey === "display" ? 800 : fontKey === "moment" ? 400 : 600);
  const lines = String(str).split("\n");
  const leading = o.leading || 1.22;
  let px = o.px || 80;
  const cv = document.createElement("canvas");
  const c = cv.getContext("2d");
  const fontOf = (p) => weight + " " + p + "px " + D.fonts[fontKey];
  c.font = fontOf(px);
  let wpx = 1;
  for (const l of lines) wpx = Math.max(wpx, c.measureText(l).width);
  if (wpx > 3600) {
    px = Math.floor((px * 3600) / wpx);
    c.font = fontOf(px);
    wpx = 1;
    for (const l of lines) wpx = Math.max(wpx, c.measureText(l).width);
  }
  const pad = Math.ceil(px * (o.pad == null ? (o.bg ? 0.42 : 0.14) : o.pad));
  cv.width = Math.ceil(wpx + pad * 2);
  cv.height = Math.ceil(lines.length * px * leading + pad * 2);
  c.font = fontOf(px);
  c.textBaseline = "middle";
  const align = o.align || "left";
  c.textAlign = align;
  if (o.bg) {
    c.fillStyle = T[o.bg] || o.bg;
    const r = Math.min(px * 0.3, cv.height / 2);
    c.beginPath();
    c.moveTo(r, 0);
    c.arcTo(cv.width, 0, cv.width, cv.height, r);
    c.arcTo(cv.width, cv.height, 0, cv.height, r);
    c.arcTo(0, cv.height, 0, 0, r);
    c.arcTo(0, 0, cv.width, 0, r);
    c.closePath();
    c.fill();
  }
  c.fillStyle = T[o.color] || o.color || T.fg;
  lines.forEach((l, i) => {
    const x = align === "center" ? cv.width / 2 : align === "right" ? cv.width - pad : pad;
    c.fillText(l, x, pad + (i + 0.5) * px * leading);
  });
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = kit.maxAniso;
  const k = size / (px * leading);
  const w = cv.width * k, h = cv.height * k;
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    toneMapped: false,
    depthWrite: false,
    side: o.double ? THREE.DoubleSide : THREE.FrontSide,
  });
  const geo = new THREE.PlaneGeometry(w, h);
  if (o.anchor === "left") geo.translate(w / 2, 0, 0);
  else if (o.anchor === "right") geo.translate(-w / 2, 0, 0);
  const m = new THREE.Mesh(geo, mat);
  m.userData.w = w;
  m.userData.h = h;
  m.userData.isText = true;
  // what the lettering says and how tall one line is (world units): the layout and the audit
  // (Deck.test.rects) read these to know what is written where, and how small it gets on screen
  m.userData.str = String(str);
  m.userData.em = size / leading;
  m.userData.rows = lines.length;
  m.userData.inset = pad * k; // the empty margin around the letters (world units)
  m.renderOrder = 3;
  return m;
};

// lines([...], options): one text plane per line, left-aligned, stacked downwards
// from y = 0. Each item is a string or { t: "text", c: color, b: bold }.
// Returns a Group; children[i] is line i, so a scene can fade or move single lines.
kit.lines = function (list, o) {
  o = o || {};
  const size = o.size || 0.22;
  const g = new THREE.Group();
  list.forEach((item, i) => {
    const it = typeof item === "string" ? { t: item } : item;
    const m = kit.text(it.t === "" ? " " : it.t, {
      size,
      font: o.font || "mono",
      color: it.c || o.color || "ink",
      weight: it.b ? 700 : o.weight || 500,
      anchor: "left",
      pad: 0.04,
      leading: 1.0,
      px: o.px || 64,
    });
    m.position.y = -(i + 0.5) * size * (o.gap || 1.32);
    g.add(m);
  });
  g.userData.lineHeight = size * (o.gap || 1.32);
  return g;
};

// sheet({ w, h, lines, size, color, ink }): a sheet of paper with typed lines.
// Faces +Z, origin at the centre. userData.text is the kit.lines group.
kit.sheet = function (o) {
  o = o || {};
  const w = o.w || 3.2, h = o.h || 4.2;
  const g = new THREE.Group();
  const paper = kit.slab(w, h, 0.045, 0.05, o.color || "paper", { roughness: 0.92 });
  g.add(paper);
  g.userData.paper = paper;
  if (o.lines) {
    const margin = o.margin == null ? 0.3 : o.margin;
    const t = kit.lines(o.lines, { size: o.size || 0.2, color: o.ink || "ink", font: o.font, gap: o.gap });
    t.position.set(-w / 2 + margin, h / 2 - margin, 0.03);
    g.add(t);
    g.userData.text = t;
  }
  g.userData.size = { w, h };
  return g;
};

// folder({ label, tag, w, h, color }): a file folder standing upright.
// Origin at the bottom centre, front faces +Z. tag: true adds the small teal
// tab that stands for the marker file Terraform writes into a managed folder.
kit.folder = function (o) {
  o = o || {};
  const w = o.w || 2.6, h = o.h || 1.9, d = o.d || 0.18;
  const col = o.color || "bone";
  const g = new THREE.Group();
  const back = kit.slab(w, h, d * 0.38, 0.09, col);
  back.position.set(0, h / 2, -d * 0.31);
  const tab = kit.slab(w * 0.38, h * 0.2, d * 0.38, 0.07, col);
  tab.position.set(-w / 2 + w * 0.19 + 0.05, h + h * 0.04, -d * 0.31);
  const front = kit.slab(w, h * 0.86, d * 0.38, 0.09, o.front || (col === "bone" ? "boneLight" : col));
  front.position.set(0, h * 0.43, d * 0.31);
  g.add(back, tab, front);
  if (o.label) {
    const t = kit.text(o.label, { size: o.labelSize || 0.3, font: "mono", weight: 600, color: o.ink || "ink" });
    const maxW = w * 0.86;
    if (t.userData.w > maxW) t.scale.setScalar(maxW / t.userData.w);
    t.position.set(0, h * 0.45, d * 0.5 + 0.014);
    g.add(t);
    g.userData.label = t;
  }
  if (o.tag) {
    const tag = kit.slab(0.62, 0.34, 0.05, 0.06, "track", { emissive: kit.color("track"), emissiveIntensity: 0.45, roughness: 0.5 });
    tag.position.set(w / 2 - 0.5, h * 0.86 + 0.07, 0);
    g.add(tag);
    g.userData.tag = tag;
  }
  g.userData.parts = { back, tab, front };
  g.userData.size = { w, h, d };
  return g;
};

// outline(target, options): the blueprint version of a thing, drawn as bars
// along its edges. target is a geometry or any object built from the kit.
//   color (default track), thickness (0.035), dash (0.22; 0 = solid line), gap (0.14)
// The result takes the target's position, rotation and scale; add it to the
// same parent. Use kit.fade(outline, a) to draw it in or out.
kit.outline = function (target, o) {
  o = o || {};
  const th = o.thickness || 0.035;
  const dash = o.dash == null ? 0.22 : o.dash;
  const gap = o.gap == null ? 0.14 : o.gap;
  const segs = [];
  const addGeom = (geom, m4) => {
    const e = new THREE.EdgesGeometry(geom, o.angle || 28);
    const p = e.attributes.position;
    for (let i = 0; i < p.count; i += 2) {
      const a = new THREE.Vector3().fromBufferAttribute(p, i);
      const b = new THREE.Vector3().fromBufferAttribute(p, i + 1);
      if (m4) {
        a.applyMatrix4(m4);
        b.applyMatrix4(m4);
      }
      segs.push([a, b]);
    }
    e.dispose();
  };
  const root = target.isBufferGeometry ? null : target;
  if (!root) addGeom(target, null);
  else {
    root.updateWorldMatrix(true, true);
    const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
    root.traverse((ch) => {
      if (!ch.isMesh || !ch.geometry || ch.userData.isText || ch.userData.isOutline || ch.isInstancedMesh) return;
      addGeom(ch.geometry, new THREE.Matrix4().multiplyMatrices(inv, ch.matrixWorld));
    });
  }
  const im = kit._bars(segs, { color: o.color, opacity: o.opacity, thickness: th, dash, gap });
  if (root) {
    im.position.copy(root.position);
    im.quaternion.copy(root.quaternion);
    im.scale.copy(root.scale);
  }
  return im;
};

// path(points, options): a dashed or solid line through a list of [x, y, z] points.
kit.path = function (points, o) {
  const segs = [];
  for (let i = 0; i < points.length - 1; i++)
    segs.push([new THREE.Vector3(...points[i]), new THREE.Vector3(...points[i + 1])]);
  return kit._bars(segs, o);
};

// _bars(segments, options): shared by outline() and path(). One thin box per dash.
kit._bars = function (segs, o) {
  o = o || {};
  const th = o.thickness || 0.035;
  const dash = o.dash == null ? 0.22 : o.dash;
  const gap = o.gap == null ? 0.14 : o.gap;
  const pieces = [];
  for (const [a, b] of segs) {
    const len = a.distanceTo(b);
    if (len < 1e-4) continue;
    if (!dash || len < dash * 0.9) {
      pieces.push([a, b]);
      continue;
    }
    const n = Math.max(1, Math.round(len / (dash + gap)));
    const step = len / n;
    const dl = (step * dash) / (dash + gap);
    for (let i = 0; i < n; i++) {
      const s = (i * step + (step - dl) / 2) / len;
      pieces.push([a.clone().lerp(b, s), a.clone().lerp(b, s + dl / len)]);
    }
  }
  const mat = new THREE.MeshBasicMaterial({
    color: kit.color(o.color || "track"),
    transparent: true,
    opacity: o.opacity == null ? 1 : o.opacity,
    toneMapped: false,
  });
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, Math.max(1, pieces.length));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), ux = new THREE.Vector3(1, 0, 0);
  const dir = new THREE.Vector3(), mid = new THREE.Vector3(), sc = new THREE.Vector3();
  pieces.forEach(([a, b], i) => {
    dir.subVectors(b, a);
    const len = dir.length();
    dir.normalize();
    q.setFromUnitVectors(ux, dir);
    mid.addVectors(a, b).multiplyScalar(0.5);
    sc.set(len + th * 0.5, th, th);
    m4.compose(mid, q, sc);
    im.setMatrixAt(i, m4);
  });
  im.count = pieces.length;
  im.instanceMatrix.needsUpdate = true;
  im.frustumCulled = false;
  im.userData.isOutline = true;
  return im;
};

// check(size, color) and cross(size, color): flat verdict marks facing +Z, origin at the centre.
// Use "pass" for check and "fail" for cross: those colours mean only that.
kit.check = function (size, color) {
  size = size || 1;
  const g = new THREE.Group();
  const m = kit.flat(color || "pass");
  const a = new THREE.Mesh(new THREE.BoxGeometry(size * 0.42, size * 0.13, size * 0.06), m);
  a.rotation.z = -Math.PI / 4;
  a.position.set(-size * 0.2, -size * 0.12, 0);
  const b = new THREE.Mesh(new THREE.BoxGeometry(size * 0.8, size * 0.13, size * 0.06), m);
  b.rotation.z = Math.PI / 4;
  b.position.set(size * 0.16, size * 0.05, 0);
  g.add(a, b);
  return g;
};
kit.cross = function (size, color) {
  size = size || 1;
  const g = new THREE.Group();
  const m = kit.flat(color || "fail");
  const a = new THREE.Mesh(new THREE.BoxGeometry(size * 0.9, size * 0.13, size * 0.06), m);
  a.rotation.z = Math.PI / 4;
  const b = new THREE.Mesh(new THREE.BoxGeometry(size * 0.9, size * 0.13, size * 0.06), m);
  b.rotation.z = -Math.PI / 4;
  g.add(a, b);
  return g;
};

// fade(object, a): set the opacity of everything inside an object (0 hides it).
// Safe to call every frame.
kit.fade = function (obj, a) {
  a = a < 0 ? 0 : a > 1 ? 1 : a;
  obj.visible = a > 0.004;
  if (!obj.visible) return obj;
  obj.traverse((ch) => {
    const mats = ch.material ? (Array.isArray(ch.material) ? ch.material : [ch.material]) : null;
    if (!mats) return;
    for (const m of mats) {
      if (m.userData.baseOpacity == null) {
        m.userData.baseOpacity = m.opacity;
        m.userData.wasTransparent = m.transparent;
        m.userData.baseDepthWrite = m.depthWrite;
      }
      m.opacity = m.userData.baseOpacity * a;
      const see = a < 0.995;
      m.transparent = m.userData.wasTransparent || see;
      m.depthWrite = see ? false : m.userData.baseDepthWrite;
    }
    if (ch.isMesh) {
      if (ch.userData.baseCast == null) ch.userData.baseCast = ch.castShadow;
      ch.castShadow = ch.userData.baseCast && a > 0.6;
    }
  });
  return obj;
};

// tint(object, color, k): blend the base colour of every lit material inside an
// object towards a colour (k = 0 keeps the original, 1 is fully the colour).
kit.tint = function (obj, color, k) {
  const c = kit.color(color);
  obj.traverse((ch) => {
    const m = ch.material;
    if (!m || !m.isMeshStandardMaterial) return;
    if (!m.userData.baseColor) m.userData.baseColor = m.color.clone();
    m.color.copy(m.userData.baseColor).lerp(c, k);
  });
  return obj;
};

// glow(object, color, k): make lit materials inside an object emit a colour (k = 0 is off).
kit.glow = function (obj, color, k) {
  const c = kit.color(color);
  obj.traverse((ch) => {
    const m = ch.material;
    if (!m || !m.isMeshStandardMaterial) return;
    m.emissive.copy(c);
    m.emissiveIntensity = k;
  });
  return obj;
};

// pad({ w, d }): the plate a station stands on, with a blueprint border.
// Lies on the ground, origin at the centre.
kit.pad = function (o) {
  o = o || {};
  const w = o.w || 18, d = o.d || 11;
  const g = new THREE.Group();
  const plate = kit.slab(w, d, 0.06, 0.45, o.color || "plate", { roughness: 0.96 });
  plate.rotation.x = -Math.PI / 2;
  plate.position.y = 0.03;
  plate.castShadow = false;
  g.add(plate);
  const edge = kit.outline(plate, { color: o.edge || "trackLine", thickness: 0.05, dash: 0, angle: 60 });
  edge.position.y += 0.012;
  g.add(edge);
  g.userData.plate = plate;
  g.userData.pad = true; // the floor plate: not part of the subject a detail backdrop frames
  return g;
};

// table({ w, d, h }): a simple drafting table. Origin at the floor under its centre;
// the top surface is at y = h.
kit.table = function (o) {
  o = o || {};
  const w = o.w || 8, d = o.d || 4.6, h = o.h || 1.1;
  const g = new THREE.Group();
  const top = kit.slab(w, d, 0.14, 0.12, o.color || "slate", { roughness: 0.7 });
  top.rotation.x = -Math.PI / 2;
  top.position.y = h - 0.07;
  g.add(top);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const leg = kit.box(0.16, h - 0.14, 0.16, o.legs || "slateLight");
      leg.position.set(sx * (w / 2 - 0.35), (h - 0.14) / 2, sz * (d / 2 - 0.35));
      g.add(leg);
    }
  g.userData.top = top;
  g.userData.h = h;
  return g;
};

// ---------------------------------------------------------------------------
// The drawing grammar. These four looks mean the same thing at every stop:
//   wire(obj)     thin continuous teal line  = described in code, not planned yet
//   ghost(obj)    dashed teal outline        = planned (a plan proposes to add it)
//   a solid thing with a shadow              = it exists
//   thread(a, b)  thin teal line to the ledger = Terraform has it on record (state)
//   leaving(obj)  dashed muted outline       = planned to be removed
// ---------------------------------------------------------------------------
kit.wire = (obj, o) => kit.outline(obj, Object.assign({ color: "track", thickness: 0.022, dash: 0 }, o || {}));
kit.ghost = (obj, o) => kit.outline(obj, Object.assign({ color: "track", thickness: 0.04, dash: 0.22, gap: 0.14 }, o || {}));
kit.leaving = (obj, o) => kit.outline(obj, Object.assign({ color: "muted", thickness: 0.04, dash: 0.1, gap: 0.12 }, o || {}));

// thread(from, to, { sag }): a thin teal line between two [x, y, z] points, hanging slightly.
kit.thread = function (a, b, o) {
  o = o || {};
  const sag = o.sag == null ? 0.25 : o.sag;
  const pts = [];
  const n = 14;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(Math.PI * t) * sag, a[2] + (b[2] - a[2]) * t]);
  }
  return kit.path(pts, { color: o.color || "track", thickness: o.thickness || 0.024, dash: 0, opacity: o.opacity == null ? 0.85 : o.opacity });
};

// plot({ w, d, label }): the workspace, a low square platform with a teal kerb
// and its name lettered in front. Origin on the floor at its centre; things
// standing on it go at y = userData.top.
kit.plot = function (o) {
  o = o || {};
  const w = o.w || 9, d = o.d || 4.4;
  const g = new THREE.Group();
  const base = kit.slab(w, d, 0.12, 0.18, "slate", { roughness: 0.9 });
  base.rotation.x = -Math.PI / 2;
  base.position.y = 0.06;
  g.add(base);
  const kerb = kit.outline(base, { color: "track", thickness: 0.05, dash: 0, angle: 60 });
  kerb.position.y += 0.04;
  g.add(kerb);
  if (o.label !== false) {
    const sign = kit.text(o.label || "workspaces/__DECK_ENV_DEV__", { size: 0.3, weight: 600, color: "trackInk" });
    sign.rotation.x = -Math.PI / 2;
    sign.position.set(-w / 2 + sign.userData.w / 2 + 0.1, 0.05, d / 2 + 0.42);
    g.add(sign);
    g.userData.sign = sign;
  }
  g.userData.top = 0.12;
  g.userData.size = { w, d };
  return g;
};

// ledger({ rows, title, w }): state, as an upright slab with one lettered row per
// resource. Faces +Z, origin on the floor at its centre.
//   userData.rows[i]    the text of row i (fade it in when the row is written)
//   userData.anchors[i] [x, y, z] in the ledger's own space: the right end of row i,
//                       where a thread starts. Add the ledger's position to it.
kit.ledger = function (o) {
  o = o || {};
  const rows = o.rows || [];
  const size = o.size || 0.2;
  const w = o.w || 5.4;
  const rowH = size * 1.7;
  const h = Math.max(1.6, 0.9 + Math.max(rows.length, o.minRows || 2) * rowH + 0.35);
  const g = new THREE.Group();
  const post = kit.box(0.5, 0.5, 0.36, "slateLight");
  post.position.set(0, 0.25, 0);
  const slab = kit.slab(w, h, 0.16, 0.1, "slate", { roughness: 0.75 });
  slab.position.set(0, 0.5 + h / 2, 0);
  g.add(post, slab);
  const title = kit.text(o.title || "STATE", { size: 0.24, weight: 700, color: "trackInk" });
  title.position.set(-w / 2 + 0.3 + title.userData.w / 2, 0.5 + h - 0.42, 0.09);
  g.add(title);
  const file = kit.text(o.file || "state/__DECK_ENV_DEV__.tfstate", { size: 0.16, weight: 500, color: "muted" });
  file.position.set(w / 2 - 0.3 - file.userData.w / 2, 0.5 + h - 0.42, 0.09);
  g.add(file);
  g.userData.rows = [];
  g.userData.anchors = [];
  rows.forEach((r, i) => {
    const t = kit.text(r, { size, weight: 500, color: "fg", anchor: "left", pad: 0.05 });
    const y = 0.5 + h - 0.95 - i * rowH;
    t.position.set(-w / 2 + 0.3, y, 0.09);
    g.add(t);
    g.userData.rows.push(t);
    g.userData.anchors.push([w / 2, y, 0.02]);
  });
  g.userData.size = { w, h: 0.5 + h };
  return g;
};

// slip({ lines, w, h, pin }): the request, a sheet of paper with a blue pin.
// Blue (accent) marks what YOU typed. userData.text.children[i] is line i.
kit.slip = function (o) {
  o = o || {};
  const g = kit.sheet(o);
  if (o.pin !== false) {
    const pin = new THREE.Mesh(new THREE.SphereGeometry(0.1, 20, 14), kit.mat("accent", { roughness: 0.35, emissive: kit.color("accent"), emissiveIntensity: 0.35 }));
    pin.position.set(0, g.userData.size.h / 2 - 0.16, 0.08);
    pin.castShadow = true;
    g.add(pin);
    g.userData.pin = pin;
  }
  return g;
};

// handmade({ label }): a folder someone made by clicking in the UI. Same shape, darker, no teal tag
// and no thread: Terraform has no record of it.
kit.handmade = function (o) {
  o = o || {};
  return kit.folder({ label: o.label || "hand_made", color: "slateLight", front: "slateLight", ink: "fg", w: o.w, h: o.h });
};

// sign(text, { size, color, post }): a small label on a post. Origin at the foot of the post.
kit.sign = function (str, o) {
  o = o || {};
  const g = new THREE.Group();
  const ph = o.post == null ? 0.8 : o.post;
  if (ph > 0) {
    const post = kit.box(0.05, ph, 0.05, "slateLight");
    post.position.y = ph / 2;
    g.add(post);
  }
  const t = kit.text(str, { size: o.size || 0.26, weight: 600, color: o.color || "fg", bg: o.bg || "plate", double: true });
  t.position.y = ph + t.userData.h / 2;
  g.add(t);
  g.userData.label = t;
  return g;
};

// lamp(r): a small round lamp for a row of checks. Colour it from update():
//   kit.lamp.set(lamp, "pass" | "fail" | "line", brightness 0..1)
kit.lamp = function (r) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r || 0.14, 24, 16), kit.mat("line", { roughness: 0.4 }));
  m.castShadow = true;
  return m;
};
kit.lamp.set = function (lamp, color, k) {
  const c = kit.color(color);
  lamp.material.color.copy(kit.color("line")).lerp(c, k);
  lamp.material.emissive.copy(c);
  lamp.material.emissiveIntensity = 2.4 * k;
};

// lot(): THE standard picture of the workspace and its record. The State, Plan,
// Approve, Apply and Remove stops all start from this, so the place is the same
// every time you come back to it. Add the returned group to your scene group,
// then show and hide the handles from update() with kit.fade().
//
//   group        add this to your scene (origin = the stop's origin)
//   plot         the workspace platform; ledger: the STATE slab
//   platform     the /platform folder (solid, managed, always there)
//   demo         the /iac_lab_demo folder, solid            (starts hidden)
//   demoGhost    its dashed "planned" outline, folder part   (starts hidden)
//   demoTagGhost the dashed outline of its tag (marker file) (starts hidden)
//   demoLeaving  its muted "to be removed" outline           (starts hidden)
//   handmade     the hand_made folder                        (starts hidden)
//   rows[0..3]   ledger rows: 0,1 = /platform (shown), 2,3 = /iac_lab_demo (start hidden)
//   threads[0..3] the thread from each row to its thing (2,3 start hidden)
//   at           useful points in the group's space: { platform, demo, handmade, ledger } as [x, y, z]
kit.lot = function () {
  const g = new THREE.Group();
  const plot = kit.plot({ w: 8.2, d: 4.4 });
  plot.position.set(1.5, 0, 0.2);
  g.add(plot);
  const top = plot.userData.top;
  const px = 1.5 - 2.4, dx = 1.5 + 0.5, hx = 1.5 + 3.1, fz = 0.1;

  const platform = kit.folder({ label: "/platform", tag: true });
  platform.position.set(px, top, fz);
  g.add(platform);

  const demo = kit.folder({ label: "/iac_lab_demo", tag: true });
  demo.position.set(dx, top, fz);
  g.add(demo);

  // outlines are made from a copy without its tag, so folder and tag can appear separately
  const shape = kit.folder({ label: "/iac_lab_demo", tag: true });
  shape.position.copy(demo.position);
  const tag = shape.userData.tag;
  shape.remove(tag);
  tag.position.add(shape.position);
  const demoGhost = kit.ghost(shape);
  const demoTagGhost = kit.ghost(tag, { dash: 0.12, gap: 0.08 });
  const demoLeaving = new THREE.Group();
  demoLeaving.add(kit.leaving(shape), kit.leaving(tag, { dash: 0.08, gap: 0.08 }));
  const ghostName = kit.text("/iac_lab_demo", { size: 0.3, weight: 600, color: "track" });
  ghostName.position.set(dx, top + 1.9 * 0.45, fz + 0.12);
  const ghostGroup = new THREE.Group();
  ghostGroup.add(demoGhost, ghostName);
  g.add(ghostGroup, demoTagGhost, demoLeaving);

  const handmade = kit.handmade({});
  handmade.scale.setScalar(0.78);
  handmade.position.set(hx, top, fz + 0.75);
  handmade.rotation.y = -0.22;
  g.add(handmade);

  const ledger = kit.ledger({
    w: 4.7,
    size: 0.17,
    minRows: 4,
    rows: ['local_folder["/platform"]', 'folder_marker["/platform"]', 'local_folder["/iac_lab_demo"]', 'folder_marker["/iac_lab_demo"]'],
  });
  ledger.position.set(-6.1, 0, -0.5);
  ledger.rotation.y = 0.3;
  g.add(ledger);
  ledger.updateMatrix();
  const anchor = (i) => new THREE.Vector3(...ledger.userData.anchors[i]).applyMatrix4(ledger.matrix).toArray();
  const folderPoint = (x) => [x - 1.3, top + 0.95, fz + 0.12];
  const tagPoint = (x) => [x + 0.8, top + 1.9 * 0.86 + 0.26, fz];
  const threads = [
    kit.thread(anchor(0), folderPoint(px)),
    kit.thread(anchor(1), tagPoint(px), { sag: 0.1 }),
    kit.thread(anchor(2), folderPoint(dx), { sag: 0.45 }),
    kit.thread(anchor(3), tagPoint(dx), { sag: 0.15 }),
  ];
  for (const t of threads) g.add(t);

  const rows = ledger.userData.rows;
  for (const h of [demo, ghostGroup, demoTagGhost, demoLeaving, handmade, rows[2], rows[3], threads[2], threads[3]]) kit.fade(h, 0);
  return {
    group: g, plot, ledger, platform, demo, demoGhost: ghostGroup, demoTagGhost, demoLeaving, handmade, rows, threads,
    at: { platform: [px, top, fz], demo: [dx, top, fz], handmade: [hx, top, fz + 0.75], ledger: [-6.1, 0, -0.5], top },
  };
};

// ---------------------------------------------------------------------------
// THE STACK: three versions of the truth, one above the other.
//   top     WHAT YOU WROTE          code and YAML, in Git
//   mid     WHAT TERRAFORM REMEMBERS state
//   bot     WHAT IS REALLY THERE     the workspace, reached only through a provider
// Every resource is a column through all three. A plan is where a column breaks.
// kit.stack() builds it with every variant of every column present but hidden,
// so a scene's update() only shows and hides handles with kit.fade().
//
// Handles (all start hidden unless marked [shown]):
//   group, layers.{top,mid,bot} (each {slab, title, sub}), Y.{top,mid,bot} (surface heights)
//   door: the provider, a frame on the right end between bot and mid:
//        door.group [shown], door.label ("provider  hashicorp/local"), door.labelDbx ("provider  databricks/databricks"),
//        door.up (arrows upward: refresh, a read), door.down (arrows downward: apply, a write), door.key (the sign-in badge, blue)
//   each column also has tagGhost (the marker file alone, planned) and lostGhost (a planned create drawn over the real folder)
//   cols.platform, cols.demo, cols.handmade: see column() below
//   at: x of each column: { platform, demo, handmade }, W, D
kit.stack = function () {
  const W = 17, D = 5.2;
  const Y = { bot: 0.12, mid: 3.5, top: 6.9 };
  const X = { platform: -5.6, demo: -1.6, handmade: 2.6 };
  const g = new THREE.Group();
  const layers = {};

  const layer = (key, y, title, sub, tint) => {
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(W, 0.08, D),
      new THREE.MeshStandardMaterial({ color: kit.color(tint), transparent: true, opacity: 0.5, roughness: 0.55, depthWrite: false })
    );
    slab.position.y = y - 0.04;
    slab.receiveShadow = true;
    const edge = kit.outline(slab, { dash: 0, thickness: 0.045, color: "track", opacity: 0.75 });
    const t = kit.text(title, { size: 0.46, weight: 700, color: "fg", anchor: "right" });
    t.position.set(W / 2 - 0.25, y + 0.72, D / 2 + 0.02);
    const s = kit.text(sub, { size: 0.27, weight: 500, color: "trackInk", anchor: "right" });
    s.position.set(W / 2 - 0.25, y + 0.26, D / 2 + 0.02);
    const lg = new THREE.Group();
    lg.add(slab, edge, t, s);
    g.add(lg);
    layers[key] = { group: lg, slab, edge, title: t, sub: s };
  };
  layer("top", Y.top, "WHAT YOU WROTE", "the files in GitHub", "slate");
  layer("mid", Y.mid, "STATE", "Terraform's record of what it built", "slate");
  layer("bot", Y.bot, "WHAT IS REALLY THERE", "the workspace", "slateLight");

  // the door: the provider. The only way between what Terraform remembers and what is really there.
  const door = { group: new THREE.Group() };
  {
    const dx = W / 2 + 1.1;
    const h = Y.mid - Y.bot;
    const post = (z) => {
      const p = kit.box(0.18, h, 0.18, "slateLight");
      p.position.set(dx, Y.bot + h / 2, z);
      return p;
    };
    const lintel = kit.box(0.18, 0.18, 2.4, "slateLight");
    lintel.position.set(dx, Y.mid - 0.09, 0);
    door.group.add(post(-1.1), post(1.1), lintel);
    const frame = kit.outline(lintel, { dash: 0, thickness: 0.03, color: "track" });
    door.group.add(frame);
    door.label = kit.text("provider  hashicorp/local", { size: 0.26, weight: 600, color: "trackInk", bg: "plate" });
    door.label.position.set(dx, Y.mid + 0.42, 0);
    door.labelDbx = kit.text("provider  databricks/databricks", { size: 0.26, weight: 600, color: "trackInk", bg: "plate" });
    door.labelDbx.position.copy(door.label.position);
    door.group.add(door.label, door.labelDbx);
    // read (refresh) goes up on the back post, write (apply) comes down on the front post
    const arrows = (dir, z, color) => {
      const ag = new THREE.Group();
      for (let i = 0; i < 3; i++) {
        const y = Y.bot + 0.7 + i * 0.85;
        ag.add(kit.path([[dx - 0.3, y, z], [dx, y + 0.42 * dir, z], [dx + 0.3, y, z]], { dash: 0, thickness: 0.055, color }));
      }
      const t = kit.text(dir > 0 ? "read: refresh" : "write: apply", { size: 0.2, weight: 600, color, bg: "plate" });
      t.position.set(dx + (dir > 0 ? -1.75 : 1.75), Y.bot + 1.95, z);
      ag.add(t);
      return ag;
    };
    door.up = arrows(1, -0.75, kit.C.read);
    door.down = arrows(-1, 0.75, kit.C.write);
    door.key = kit.text("sign-in:\nnever in GitHub", { size: 0.2, weight: 600, color: "accent", bg: "accentSoft", align: "center" });
    door.key.position.set(dx, Y.bot + 0.55, 1.6);
    door.group.add(door.up, door.down, door.key);
    g.add(door.group);
    for (const h2 of [door.labelDbx, door.up, door.down, door.key]) kit.fade(h2, 0);
  }

  // one resource = one column. Every look it can have is built now and hidden.
  // Round 7: the verdicts are page labels (kit.mirror): the lettering on the shelf's front edge
  // was about 8px in the wide shots. The handle is still the 3D text: kit.fade it as before.
  const verdictOf = (x, text, color) => {
    const t = kit.text(text, { size: 0.34, weight: 700, color, bg: "plate", align: "center" });
    t.position.set(x, Y.bot + 0.34, D / 2 + 0.5);
    g.add(t);
    kit.fade(t, 0);
    kit.mirror(t, text, { color, bg: "plate", size: 15 });
    return t;
  };
  const column = (key, label) => {
    const x = X[key];
    const c = { x };
    // top: what you wrote
    const wireBase = kit.folder({ label, tag: true, w: 2.2, h: 1.55 });
    wireBase.position.set(x, Y.top, 0);
    c.wire = kit.wire(wireBase, { thickness: 0.03 });
    c.wireLabel = kit.text(label, { size: 0.22, color: "accent", weight: 700 });
    c.wireLabel.position.set(x, Y.top + 0.7, 0.14);
    c.wireGone = kit.leaving(wireBase, { thickness: 0.03, dash: 0.1, gap: 0.12 });
    // mid: the record
    c.card = kit.text(key === "platform" ? '["/platform"]\nlocal_folder + folder_marker' : '["/iac_lab_demo"]\nlocal_folder + folder_marker', { size: 0.25, weight: 600, color: "fg", bg: "surface", align: "center" });
    c.card.position.set(x, Y.mid + c.card.userData.h / 2 + 0.02, 0);
    const cardSlab = kit.slab(c.card.userData.w, c.card.userData.h, 0.06, 0.08, "surface");
    cardSlab.position.copy(c.card.position);
    c.cardGhost = kit.ghost(cardSlab, { thickness: 0.03, dash: 0.14, gap: 0.1 });
    c.cardMinus = kit.text("to destroy", { size: 0.2, weight: 700, color: "muted", bg: "plate" });
    c.cardMinus.position.set(x, Y.mid + c.card.userData.h + 0.35, 0);
    kit.mirror(c.cardMinus, "to destroy", { color: "muted", bg: "plate", size: 14 });
    // bottom: the real thing
    c.solid = kit.folder({ label, tag: true, w: 2.2, h: 1.55 });
    c.solid.position.set(x, Y.bot, 0);
    const ghostBase = kit.folder({ label, tag: true, w: 2.2, h: 1.55 });
    ghostBase.position.set(x, Y.bot, 0);
    c.ghost = kit.ghost(ghostBase, { thickness: 0.035, dash: 0.16, gap: 0.12 });
    c.leaving = kit.leaving(ghostBase, { thickness: 0.035, dash: 0.1, gap: 0.12 });
    // lost state: the planned "create" sits ON the real folder (same filename), so the ghost coincides with it
    const lostBase = kit.folder({ label, tag: true, w: 2.2, h: 1.55 });
    lostBase.position.set(x, Y.bot - 0.02, 0.02);
    lostBase.scale.setScalar(1.07);
    c.lostGhost = kit.ghost(lostBase, { thickness: 0.04, dash: 0.16, gap: 0.12 });
    // the marker file alone, planned: a dashed tag (drift's repair)
    const tagOnly = kit.folder({ label, tag: true, w: 2.2, h: 1.55 });
    tagOnly.position.set(x, Y.bot, 0);
    const tg = tagOnly.userData.tag;
    tagOnly.remove(tg);
    tg.position.add(tagOnly.position);
    c.tagGhost = kit.ghost(tg, { thickness: 0.035, dash: 0.1, gap: 0.08 });
    c.driftBadge = kit.text('owner_group: "someone-else"', { size: 0.2, weight: 700, color: "hint", bg: "hintBg" });
    c.driftBadge.position.set(x, Y.bot + 1.55 + 0.45, 0.2);
    // beams between the layers
    const zb = -0.9;
    c.beamA = kit.path([[x, Y.top, zb], [x, Y.mid + 1.0, zb]], { dash: 0, thickness: 0.07, color: "track", opacity: 0.85 });
    c.beamAdash = kit.path([[x, Y.top, zb], [x, Y.mid + 1.0, zb]], { dash: 0.18, gap: 0.14, thickness: 0.07, color: "track", opacity: 0.8 });
    c.beamB = kit.path([[x, Y.mid, zb], [x, Y.bot + 1.6, zb]], { dash: 0, thickness: 0.07, color: "track", opacity: 0.85 });
    c.beamBdash = kit.path([[x, Y.mid, zb], [x, Y.bot + 1.6, zb]], { dash: 0.18, gap: 0.14, thickness: 0.07, color: "track", opacity: 0.8 });
    c.beamBdrift = kit.path([[x, Y.mid, zb], [x, Y.bot + 1.6, zb]], { dash: 0.14, gap: 0.16, thickness: 0.07, color: "hint", opacity: 0.95 });
    c.beamLost = kit.path([[x, Y.top, zb], [x, Y.bot + 1.6, zb]], { dash: 0.18, gap: 0.14, thickness: 0.07, color: "track", opacity: 0.8 });
    // verdicts lettered on the front of the bottom layer
    c.vInStep = verdictOf(x, "in step", "pass");
    c.vToAdd = verdictOf(x, "+ to add", "track");
    c.vDrift = verdictOf(x, "changed in the UI", "hint");
    c.vToRemove = verdictOf(x, "- to destroy", "muted");
    c.vNoRecord = verdictOf(x, "not on record", "muted");
    for (const k of Object.keys(c)) {
      const h = c[k];
      if (h && h.isObject3D) {
        g.add(h);
        kit.fade(h, 0);
      }
    }
    return c;
  };
  const cols = { platform: column("platform", "/platform"), demo: column("demo", "/iac_lab_demo") };
  {
    const x = X.handmade;
    const hm = kit.handmade({ w: 2.2, h: 1.55 });
    hm.position.set(x, Y.bot, 0);
    g.add(hm);
    kit.fade(hm, 0);
    cols.handmade = { x, solid: hm, vNoRecord: verdictOf(x, "not on record", "muted") };
  }
  return { group: g, layers, Y, door, cols, at: X, W, D };
};

// planTag({ id }): the saved plan's id on a tag, over eight boxes you "type" into.
//   boxes[i]  the typed characters (start hidden; fade them in one by one)
kit.planTag = function (o) {
  o = o || {};
  const id = o.id || "87ca9ed6";
  const g = new THREE.Group();
  const back = kit.slab(3.4, 1.5, 0.08, 0.1, "plate");
  g.add(back);
  const cap = kit.text("plan id", { size: 0.18, weight: 600, color: "muted" });
  cap.position.set(-1.7 + 0.2 + cap.userData.w / 2, 0.52, 0.05);
  const idt = kit.text(id, { size: 0.42, weight: 700, color: "fg" });
  idt.position.set(0, 0.2, 0.05);
  g.add(cap, idt);
  g.userData.boxes = [];
  const bw = 0.36;
  for (let i = 0; i < 8; i++) {
    const x = -1.4 + 0.2 + i * bw;
    const box = kit.slab(bw - 0.06, 0.42, 0.04, 0.05, "surface");
    box.position.set(x, -0.38, 0.05);
    const ch = kit.text(id[i], { size: 0.3, weight: 700, color: "accent" });
    ch.position.set(x, -0.38, 0.09);
    g.add(box, ch);
    kit.fade(ch, 0);
    g.userData.boxes.push(ch);
  }
  g.userData.id = idt;
  return g;
};


// svgPlane(svgText, { height, width }): a picture drawn from SVG markup onto a transparent plane
// facing +Z, origin at the bottom centre. The image loads asynchronously; Deck.pending holds the
// promises, and still pictures wait for them.
Deck.pending = Deck.pending || [];
kit.svgPlane = function (svg, o) {
  o = o || {};
  const vb = /viewBox="([-\d.]+)\s+([-\d.]+)\s+([\d.]+)\s+([\d.]+)"/.exec(svg);
  const aspect = vb ? +vb[3] / +vb[4] : 1;
  const h = o.height || 2, w = o.width || h * aspect;
  const px = o.px || 768;
  const cv = document.createElement("canvas");
  cv.width = Math.round(px * Math.min(1, aspect));
  cv.height = Math.round(px / Math.max(1, aspect));
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = kit.maxAniso;
  const img = new Image();
  Deck.pending.push(
    new Promise((res) => {
      img.onload = () => {
        cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
        tex.needsUpdate = true;
        res();
      };
      img.onerror = () => res();
    })
  );
  img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  const geo = new THREE.PlaneGeometry(w, h);
  geo.translate(0, h / 2, 0);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, depthWrite: false, side: THREE.DoubleSide }));
  m.userData.isText = true;
  m.userData.isPicture = true; // a drawing, not lettering (the audit does not measure it as words)
  m.renderOrder = 3;
  m.userData.w = w;
  m.userData.h = h;
  return m;
};


// ---------------------------------------------------------------------------
// label2d(text, options): a label drawn by the PAGE (HTML), not by the 3D picture, pinned to a
// point in your scene. It stays the same size on screen (14px or more), so it reads on a phone
// where 3D lettering turns to texture. Use it for the words a step asks you to read: shelf
// names, owner values, a verdict.
//   at      [x, y, z] in the parent's space (default [0, 0, 0])
//   parent  the object it is pinned to (your group, or a part that moves); it follows that
//           object every frame and hides whenever the object or anything above it is hidden
//           (kit.fade(obj, 0) hides its labels too)
//   size    font size in px (default 15, never below 14)
//   color   token or hex (default "fg");  bg: token or hex for a chip behind it (default "plate"; false = none)
//   font    "mono" (default) | "body";  weight (default 600)
//   align   "center" (default) | "left" | "right": which edge of the label sits on the point
//   valign  "middle" (default) | "top" | "bottom"
//   offset  [px, py]: moves it on screen after pinning (px right, py down)
//   follow  a 3D object (usually the parent): the label also takes that object's kit.fade, so a
//           scene that fades the object fades its label with it (set() still multiplies; it
//           starts at 1 for a following label)
// Layout (Round 8). The engine keeps labels clear of each other and of the page's own words
// (headline, caption, choices, narration, controls, top bar), inside the screen, and, where it
// can, off 3D lettering they do not belong to. A label that has to move away from its point
// gets a thin leader line back to it. On a phone, a label with no room at all is left out
// (lowest priority first) instead of sitting on another; the audit lists those.
//   priority  a number (default 0). Higher is placed first and keeps its place; lower moves, or
//             on a phone is the first to be left out
//   collide   false: leave this label exactly where the scene put it; it takes no part in the
//             layout (use it for two labels that cross-fade on one spot, or a board that is
//             meant to cover the picture)
//   covers    a 3D object (or a list): lettering inside it may sit under this label (the label
//             stands for it). kit.mirror sets this for you
//   leader    false: never draw the leader line;  leaderDot: false: a plain leader with no dot at
//             its point (a counter on a stem: the stem already shows where it belongs)
//   maxMove   how far it may move from its point, in px (default 220; 190 on a phone)
//   stem      true: (D87) the leader is drawn whenever the label stands off its point (its offset
//             puts it there on purpose, as a call-out card does), not only once the layout moved it
//   key       the label's name for the page (Version 7): el.dataset.key. A step's `explore` names
//             a label by its key (kit.labelByKey) to give it a ⊕ and one plain line
// Returns { el, anchor, set(alpha), text(str), at(x, y, z), explore(line), key }. Call set(alpha)
// from update() every frame, as with kit.fade (it starts at 0, hidden). Backticks in the text make
// `code`.
//   explore(line, { coach })   (Version 7; the engine calls it from a step's `explore`, a scene
//             never needs to) a ⊕ after the words: the label takes taps (role="button", a 44px
//             tall hit area that does not count in the layout) and a tap shows `line` in the
//             narration's place (Deck.ui.peek). explore(null) takes it away. It survives text()
// Labels are hidden in the detail scenes, follow the still pictures exactly, and sit under the
// headline and the narration.
// ---------------------------------------------------------------------------
const L2D = { list: [], legends: [], box: null, v: null, ui: [], uiAt: -1e9, soft: [], cards: [], pins: [], softAt: -1e9, frame: 0, calm: 0, dirty: true, fresh: true, offs: null };
kit._layoutOn = !(typeof location !== "undefined" && /[?&]layout=0\b/.test(location.search));
// the page's words moved (a new step, the narration toggled): lay the labels out again
kit._labelsDirty = function () {
  L2D.uiAt = -1e9;
  L2D.fresh = true;
  L2D.stamp = (L2D.stamp || 0) + 1; // the page panels look again too (placePanels)
};
if (typeof window !== "undefined")
  window.addEventListener("resize", () => {
    L2D.dirty = true;
    kit._labelsDirty();
  });
function labelLayer() {
  if (L2D.box && L2D.box.isConnected) return L2D.box;
  let box = document.getElementById("labels");
  if (!box) {
    box = document.createElement("div");
    box.id = "labels";
    box.setAttribute("aria-hidden", "true");
    const stage = document.getElementById("stage");
    if (stage && stage.parentNode) stage.parentNode.insertBefore(box, document.getElementById("hud") || stage.nextSibling);
    else document.body.appendChild(box);
  }
  return (L2D.box = box);
}
kit.label2d = function (str, o) {
  o = o || {};
  const el = document.createElement("span");
  el.className = "l2d";
  const size = Math.max(14, o.size || 15);
  el.style.fontSize = size + "px";
  el.style.color = T[o.color] || o.color || T.fg;
  if (o.bg !== false) el.style.background = T[o.bg || "plate"] || o.bg;
  else el.classList.add("bare");
  if (o.font === "body") el.style.fontFamily = D.fonts.body;
  if (o.weight) el.style.fontWeight = String(o.weight);
  if (o.key) el.dataset.key = String(o.key);
  el.style.display = "none";
  labelLayer().appendChild(el);
  const anchor = new THREE.Object3D();
  anchor.name = "label2d";
  if (o.at) anchor.position.set(o.at[0], o.at[1], o.at[2]);
  if (o.parent) o.parent.add(anchor);
  const ax = o.align === "left" ? 0 : o.align === "right" ? -100 : -50;
  const ay = o.valign === "top" ? 0 : o.valign === "bottom" ? -100 : -50;
  const off = o.offset || [0, 0];
  const L = {
    el,
    anchor,
    alpha: o.follow ? 1 : 0,
    follow: o.follow || null,
    tx: ax,
    ty: ay,
    off,
    kind: "label",
    priority: o.priority || 0,
    collide: o.collide !== false,
    covers: o.covers ? (Array.isArray(o.covers) ? o.covers : [o.covers]) : [],
    leader: o.leader !== false,
    leaderDot: o.leaderDot !== false,
    stem: !!o.stem,
    maxMove: o.maxMove || 0,
    _dirty: true,
    set(a) {
      L.alpha = a < 0 ? 0 : a > 1 ? 1 : a;
      return L;
    },
    text(s) {
      const v = String(s == null ? "" : s);
      if (v === L._text) return L;
      L._text = v;
      if (D.rich) el.innerHTML = D.rich(v);
      else el.textContent = v;
      if (L._x) el.appendChild(xGlyph("l2d-x"));
      L._dirty = true;
      return L;
    },
    at(x, y, z) {
      anchor.position.set(x, y, z);
      return L;
    },
    get key() {
      return el.dataset.key || "";
    },
    // the label's own words, without the ⊕ (what the peek names in bold)
    name() {
      // (what is drawn: a zone's name label carries its sub-line, hidden on most steps)
      return (el.innerText || el.textContent || "").replace(/\u2295/g, "").replace(/\s+/g, " ").trim();
    },
    explore(line, eo) {
      const v = line ? String(line) : "";
      const coach = !!(eo && eo.coach);
      if (v === (L._x || "") && coach === !!L._coach) return L;
      L._x = v;
      L._coach = coach;
      const g = el.querySelector(":scope > .l2d-x");
      if (v && !g) el.appendChild(xGlyph("l2d-x"));
      if (!v && g) g.remove();
      el.classList.toggle("has-x", !!v);
      el.classList.toggle("coach", coach && !!v);
      if (v) {
        el.setAttribute("role", "button");
        el.tabIndex = 0;
        el.setAttribute("aria-label", L.name() + ": what it is");
      } else {
        el.removeAttribute("role");
        el.removeAttribute("tabindex");
        el.removeAttribute("aria-label");
        el.classList.remove("sel");
      }
      L._dirty = true;
      kit._labelsDirty();
      return L;
    },
  };
  // a tap on a label with a ⊕ shows its line (the engine's; never moves the step on or back)
  const open = (e) => {
    if (!L._x) return;
    e.stopPropagation();
    e.preventDefault();
    if (D.ui && D.ui.peek) D.ui.peek(L.name(), L._x, { label: L, el });
  };
  el.addEventListener("click", open);
  el.addEventListener("keydown", (e) => {
    if (L._x && (e.key === "Enter" || e.key === " ")) open(e);
  });
  L.text(str);
  L.id = L2D.list.length + 1;
  L2D.list.push(L);
  return L;
};
// the ⊕ glyph after a name that can be tapped
function xGlyph(cls) {
  const g = document.createElement("i");
  g.className = cls;
  g.setAttribute("aria-hidden", "true");
  g.textContent = "\u2295";
  return g;
}
// kit.labelByKey(key): the page label with that key (kit.label2d's `key`, el.dataset.key); the one
// on show when there are several. null when there is none. kit.labelsByKey(key): all of them.
kit.labelsByKey = (key) => L2D.list.filter((L) => L.el.dataset.key === key);
kit.labelByKey = function (key) {
  let any = null;
  for (const L of L2D.list) {
    if (L.el.dataset.key !== key) continue;
    if (L._shown === true && !L._hid) return L;
    any = any || L;
  }
  return any;
};
// kit._explore(map, coachKey): every label gets the ⊕ its key has in map (a step's `explore`), and
// every other label none. Called by the page before each layout; cheap when nothing changed.
kit._explore = function (map, coachKey) {
  map = map || {};
  for (const L of L2D.list) {
    const k = L.el.dataset.key;
    const want = k && Object.prototype.hasOwnProperty.call(map, k) ? map[k] : null;
    if ((want || "") !== (L._x || "") || (!!want && (k === coachKey) !== !!L._coach)) L.explore(want, { coach: k === coachKey });
  }
};
// kit._exploreState(map): for the tools: each key of a step's explore and whether its ⊕ is on
// show: [{ key, kind: "label" | "cell", shown, el }]
kit._exploreState = function (map) {
  const out = [];
  for (const key of Object.keys(map || {})) {
    if (/^cell\./.test(key)) {
      const id = key.slice(5);
      let el = null;
      for (const P of PANELS) if (P._shown) el = el || P.find(id);
      const shown = !!el && el.offsetParent !== null && el.classList.contains("has-x");
      out.push({ key, kind: "cell", shown, el });
    } else {
      const L = kit.labelByKey(key);
      const shown = !!L && L._shown === true && !L._hid && (L._a == null || L._a > 0.05) && L.el.classList.contains("has-x");
      out.push({ key, kind: "label", shown, el: L ? L.el : null, label: L });
    }
  }
  return out;
};

// ---------------------------------------------------------------------------
// legend(items, options): for a recap, or any picture with many things to name. Small numbered
// pins sit on the picture and ONE tidy list of the names is set in free space (on a phone:
// under the caption), so six long labels never have to sit on six small cards.
//   items    [{ at: [x, y, z], text: "config file", parent, n, color }, ...]  (parent defaults to
//            options.parent; n defaults to 1, 2, 3 ...; text may use `code`)
//   options  parent  the object the pins are pinned to (they follow and hide with it)
//            title   a small heading over the list (optional)
//            place   "auto" (default) | "left" (under the headline) | "right" | "bottom" (bottom right)
//            start   the first number (default 1);  size: the list's font size in px (default 15, never below 14)
// Returns { el, items, set(alpha), item(i).set(alpha), reveal(k) }:
//   set(a)      the whole legend, pins and list (call it every frame from update(); starts hidden)
//   item(i)     one pin and its row: item(i).set(a)
//   reveal(k)   shows the first k items; a fraction fades the next one in (reveal(2.5): two shown,
//               the third half-way)
// The list always keeps room for every row, so it does not jump as rows appear.
// ---------------------------------------------------------------------------
kit.legend = function (items, o) {
  o = o || {};
  const el = document.createElement("div");
  el.className = "l2d-legend";
  el.style.display = "none";
  el.style.fontSize = Math.max(14, o.size || 15) + "px";
  const esc = (s) => (D.rich ? D.rich(s) : escText(s));
  if (o.title) {
    const t = document.createElement("p");
    t.innerHTML = esc(o.title);
    el.appendChild(t);
  }
  const ol = document.createElement("ol");
  if ((items || []).length > 3) ol.className = "two"; // two columns on a phone
  ol.style.setProperty("--rows", String(Math.ceil((items || []).length / 2)));
  el.appendChild(ol);
  labelLayer().appendChild(el);
  const start = o.start == null ? 1 : o.start;
  const G = { el, kind: "legend", alpha: 0, place: o.place || "auto", parent: o.parent || null, items: [], id: "legend" + (L2D.legends.length + 1), _dirty: true };
  (items || []).forEach((it, i) => {
    const n = String(it.n == null ? start + i : it.n);
    const pin = kit.label2d(n, { parent: it.parent || o.parent, at: it.at, size: 14, weight: 700, color: "ink", bg: it.color || o.color || "bone", priority: 1000, maxMove: 44 });
    pin.el.classList.add("pin");
    pin.kind = "pin";
    const li = document.createElement("li");
    li.innerHTML = "<i>" + n + "</i><span>" + esc(it.text || "") + "</span>";
    if (it.color || o.color) li.firstChild.style.background = T[it.color || o.color] || it.color || o.color;
    ol.appendChild(li);
    const item = {
      pin,
      li,
      alpha: 1,
      set(a) {
        item.alpha = a < 0 ? 0 : a > 1 ? 1 : a;
        return item;
      },
    };
    G.items.push(item);
  });
  G.set = (a) => {
    G.alpha = a < 0 ? 0 : a > 1 ? 1 : a;
    return G;
  };
  G.item = (i) => G.items[i];
  G.reveal = (k) => {
    G.items.forEach((it, i) => it.set(k - i));
    return G;
  };
  L2D.legends.push(G);
  return G;
};


// ---------------------------------------------------------------------------
// panel(lines, options): the page panel. A block of lines the viewer must be able to read: a
// file in an editor, a pull request's check, a run and its plan, a list in the workspace, a
// checklist. The same text block everywhere: a header row (a small title, a small tag at the
// right), rows in code type, a footer slot.
//
// Where it goes (the engine decides; a scene only gives the point):
//   a wide screen     pinned beside its point `at`, joined to it by a hairline with a dot (the same
//                     stem the page labels have). It never sits on the page's words: it takes the
//                     other side of its point, or moves up to 80px, and if there is still no room
//                     it goes to the side column
//   a small window    (1000px wide or less, or 560px tall or less; a phone on its side): the side
//                     column, top right under the top line; the words keep to the left of it
//   a phone           docked at full width under the caption, above the choices
// In the last two the panel shows its `phone` lines, at 14px, in five rows at most (four above
// choices). Lines are never shortened: a long line wraps at a space (a long address may also
// break after a dot or before a bracket) and its next rows hang two characters in. The label
// layout keeps every page label clear of a panel, and the audit measures it.
//
//   lines    a list; each line is a string, or
//            { t: "text", typed, dim, strong, no, mark, pill, lang, phone }
//              typed   true: blue, what you typed (and nothing else is blue)
//              dim     true: muted (a comment, a "⋯" for lines left out)
//              strong  true: bold (a summary line)
//              no      the number in the gutter (else options.numbers counts up)
//              mark    "+" or "-": the mark a diff puts before a line (a gutter of its own)
//              pill    { t: "Failed", kind: "fail" }: a small state pill at the line's right end.
//                      kind: "pass" | "fail" | "warn" | "busy" | "off" (the colour key's meanings)
//              lang    "plan" for this line only (or "" to switch the panel's lang off for it)
//              phone   false: leave this line out on a phone
//            or a row of another kind (kit.panel.rows):
//            { row: "cells", cells: ["Name", "Size", "State", "Auto stop"], head: true }   one row of a list or table
//            { row: "buttons", buttons: ["Confirm", { t: "Discard", off: true }] }         drawn buttons (not for clicking)
//   options  parent   (needed) the object the panel belongs to: it hides with it
//            at       [x, y, z] in parent's space: the point it is pinned to. Put it ON the thing
//                     the panel belongs to; the panel stands beside it
//            of       that thing (a 3D object): the panel keeps off it when it can
//            title    a small title in the header: "config repo · environments/dev.yml"
//            tag      a small tag at the header's right: "sample output"; or a list of tags,
//                     one small tag each: ["Tracked run", "sample output"]
//            lang     "plan": Terraform's marks in Terraform's colours: only the mark (+, ~, -, ->)
//                     is coloured, the line stays in the normal ink; the summary line bold;
//                     "# ..." lines muted. Default: plain
//            numbers  the first line's number: a gutter of line numbers, as in an editor
//            font     "mono" (default) | "body" (prose: a checklist); with "body", backticks make `code`
//            cols     for "cells" rows: the columns' widths as a CSS grid template ("1.6fr 1fr 1fr 1fr")
//            width    the most it may be wide, in characters (default 64); never over 40% of a wide screen
//            size     font size in px on a wide screen (default 15, never under 14; small screens use 14)
//            align    "left" (default: the panel stands right of its point) | "right" (left of it) |
//                     "center" (on it, or with valign "top"/"bottom" under/over it)
//            valign   "middle" (default) | "top" | "bottom";  offset: [px, py]
//            follow   a 3D object: the panel also takes that object's kit.fade
//            phone    the lines to show on a phone and in a small window instead
//          for a screen (ROUND8-GROUNDED 2.2, 9.6):
//            stage    true: on a wide screen the panel takes the free top-right room (left edge at
//                     46% of the width, 32px from the right, under the top line and the strip, at
//                     most 46% of the height) instead of standing beside its point; the headline
//                     keeps the left 45%, and the picture's subject moves into the room under both.
//                     On a phone and in a small window it docks like any panel
//            shift    false: with `stage`, leave the picture's subject where the scene's camera put it
//            from     [[x, y, z], [x, y, z]]: two points in `parent`'s space (the top corners of a
//                     monitor's face, or two points on the thing itself). The panel draws two
//                     call-out hairlines from them to its own bottom corners (on a phone: to its
//                     bottom edge), in place of the single stem. Also panel.from(points, object)
//            zone     a zone id: the zone's mark and name start the header, and the rim takes the
//                     zone's edge tint. Left out: a plain rim (the editor: your own machine)
//            clock    a clock cell in the header: "09:14"
//          and on a line (any kind of row):
//            hot      "amber": an amber band (look again) | "plain": a quiet band (the row the step is about)
//            mistake  true: the creature's small red mark in that row's gutter
//            caret    true: a blue caret after the line's text (a line being typed)
//            chars    how many characters of `t` show (a line being typed: give the whole line in
//                     `t` and count up; the rest keeps its room unseen, so nothing moves)
//            id       a name for the row, so the pointer can find it: panel.pointer("merge", k, press).
//                     A button and a cell take `id` too
//            sep      true: a thin rule above the row (a new part of the screen starts)
//            minRows  n: the row keeps the height of n rows of text whatever it holds (a line that
//                     prints later, a control swapped for words), so nothing under it moves
//            wait     true: the row keeps its room but is not seen yet (any row kind: a control
//                     that comes later in the step); set it false at the moment it shows
// Returns { el, head, body, foot, anchor, set(alpha), lines(list, phoneList), reveal(k),
//           line(i).set(alpha), title(str), tag(str), zone(id), clock(str), at(x, y, z),
//           from(points, object), pointer(id, k, press, fromId), find(id), band() }.
//   set(a)        every frame from update(), like kit.fade (it starts at 0, hidden)
//   lines(list)   new lines; call it every frame if you like: only what changed is redrawn
//   reveal(k)     the first k lines show; a fraction fades the next one in. Lines not yet shown
//                 keep their room, so the panel does not jump
//   from(pts, obj) the call-out's two points, in obj's space (default: the panel's parent); null: none.
//                 Safe every frame (to move it from one monitor to another inside a step)
//   pointer(id, k, press, fromId)   a small pointer travels to the row, cell or button with that
//                 id: k 0..1 is how far it has come (from the panel's lower right corner, or from
//                 the thing named fromId), press 0..1 presses what it points at (the pressed
//                 look from 0.5). pointer(null) hides it. Every frame, like set()
//   find(id)      the element with that id, or null (for engine work)
//   band()        { l, t, r, b, cx, cy }: the room left for the picture under a staged panel, in px
//   tap(id, fn, { pulse, label })   (Version 7, the engine's: a scene never calls it) the element
//                 with that id takes taps: pointer-events, role="button", tabindex 0, the class
//                 tap-me (a 44px hit area at least) and, with pulse, the soft blue pulsing ring.
//                 fn() runs on a tap, Enter or Space. tap(null) clears it. Safe every frame: a row
//                 drawn again gets it again
//   explore(id, line)   (Version 7, the engine's) the cell or row with that id gets a ⊕ and a tap
//                 shows `line` in the narration's place (Deck.ui.peek). explore(id, null) clears
//                 it; explore(null) clears every one
// To extend: add a row kind to kit.panel.rows and give a line { row: "<kind>", ... }. A kind is a
// function (def, panel, index) -> an element or a string of HTML (it is redrawn whenever `def`
// changes), or { sig(def, panel) -> string, make(def, panel, index) -> element } to say yourself
// when it must be redrawn. kit.panel.html has the helpers (esc, pill, plan, wbr, rich). Put
// controls in `foot` and extra header cells in `head`.
// ---------------------------------------------------------------------------
const PANELS = [];
const PAN = { frame: 0, words: [], all: [], wordsAt: -1e9, mode: "", sideW: 0, shift: null, base: null, raw: null, key: "", dockH: -1, stamp: -1, calm: 0, staged: false };
// the stage: the top-right room a screen takes on a wide screen (ROUND8-GROUNDED 2.2)
const STAGE = { left: 0.46, right: 32, top: 56, maxW: 0.52, maxH: 0.46, words: 0.45 };
const isPanelKind = (k) => k === "board" || k === "screen";
const SMALL_ROWS = 7, SMALL_ROWS_ASK = 4; // rows a docked panel may take on a small screen; above choices (Round 8 overview, Version 6: five, four on a question step)
// one escaper for text and attributes (00-core.js: & < > and ")
const escText = D.esc, escAttr = D.esc;
// where a panel goes at this window size: "flow" (a phone: docked under the caption), "side"
// (a small window: the side column) or "pin" (beside its point)
const panelMode = (w, h) => (w <= 760 || (w <= 1000 && h > w) ? "flow" : w <= 1000 || h <= 560 ? "side" : "pin");
kit._panelMode = panelMode;
kit.panel = function (lines, o) {
  o = o || {};
  const el = document.createElement("section");
  el.className = "pp" + (o.font === "body" ? " body-face" : "");
  el.style.display = "none";
  if (o.width) el.style.setProperty("--pp-w", o.width + "ch");
  if (o.cols) el.style.setProperty("--pp-cols", o.cols);
  const head = document.createElement("header"), body = document.createElement("div"), foot = document.createElement("footer");
  head.className = "pp-head";
  body.className = "pp-body";
  foot.className = "pp-foot";
  el.append(head, body, foot);
  const anchor = new THREE.Object3D();
  anchor.name = "panel";
  if (o.at) anchor.position.set(o.at[0], o.at[1], o.at[2]);
  if (o.parent) o.parent.add(anchor);
  else D.fail("kit.panel", new Error("a panel needs `parent`, the object it belongs to"));
  const P = {
    el, head, body, foot, anchor,
    id: PANELS.length + 1,
    alpha: o.follow ? 1 : 0,
    follow: o.follow || null,
    of: o.of || null,
    tx: o.align === "center" ? -0.5 : o.align === "right" ? -1 : 0,
    ty: o.valign === "top" ? 0 : o.valign === "bottom" ? -1 : -0.5,
    off: o.offset || [0, 0],
    lang: o.lang === "term" ? "plan" : o.lang || "",
    rich: o.font === "body",
    numbers: o.numbers == null || o.numbers === false ? null : o.numbers,
    size: o.size ? Math.max(14, o.size) : 0,
    stage: !!o.stage, shift: o.shift !== false,
    _src: [], _srcPhone: o.phone || null, _rows: [], _la: [], _reveal: Infinity, _title: null, _tag: null, _zone: null, _clock: null, _dirty: true, _asked: 0, _cut: 0, _drawn: 0, _cap: 0, _mode: "",
    _from: null, _ptr: null, _ptrKey: "", _box: null, _band: null,
    set(a) {
      P.alpha = a < 0 ? 0 : a > 1 ? 1 : a;
      return P;
    },
    lines(list, phoneList) {
      P._src = list || [];
      if (phoneList !== undefined) P._srcPhone = phoneList;
      return P;
    },
    reveal(k) {
      P._reveal = k;
      return P;
    },
    line(i) {
      return {
        get el() {
          return P._rows[i] ? P._rows[i].el : null;
        },
        set(a) {
          P._la[i] = a < 0 ? 0 : a > 1 ? 1 : a;
          return this;
        },
      };
    },
    title(str) {
      setHead(P, { title: str == null ? "" : String(str) });
      return P;
    },
    link(url) {
      setHead(P, { link: url == null ? "" : String(url) });
      return P;
    },
    tag(str) {
      setHead(P, { tag: str == null ? "" : Array.isArray(str) ? str.filter(Boolean).map(String) : String(str) });
      return P;
    },
    zone(id) {
      setHead(P, { zone: id && D.zones && D.zones[id] ? id : "" });
      return P;
    },
    clock(str) {
      setHead(P, { clock: str == null ? "" : String(str) });
      return P;
    },
    at(x, y, z) {
      anchor.position.set(x, y, z);
      return P;
    },
    // the call-out: two points in obj's space (default: the panel's parent); null for none
    from(pts, obj) {
      P._from = pts && pts.length === 2 ? { pts, obj: obj || anchor.parent } : null;
      return P;
    },
    // a pointer that travels to the thing with this id and presses it
    pointer(id, k, press, fromId) {
      P._ptr = id == null || id === false ? null : { id: String(id), k: k == null ? 1 : k < 0 ? 0 : k > 1 ? 1 : k, press: press || 0, from: fromId == null ? "" : String(fromId) };
      return P;
    },
    find(id) {
      for (const n of P.body.querySelectorAll("[data-id]")) if (n.dataset.id === String(id)) return n;
      for (const n of P.foot.querySelectorAll("[data-id]")) if (n.dataset.id === String(id)) return n;
      return null;
    },
    band() {
      return P._band;
    },
    tap(id, fn, to) {
      P._tap = id == null || id === false ? null : { id: String(id), fn: fn || null, pulse: !!(to && to.pulse), label: (to && to.label) || "" };
      return P;
    },
    explore(id, line) {
      if (id == null) P._xmap = null;
      else {
        P._xmap = P._xmap || Object.create(null);
        if (line) P._xmap[String(id)] = String(line);
        else delete P._xmap[String(id)];
      }
      return P;
    },
  };
  setHead(P, { title: o.title || "", tag: Array.isArray(o.tag) ? o.tag.filter(Boolean).map(String) : o.tag || "", zone: o.zone && D.zones && D.zones[o.zone] ? o.zone : "", clock: o.clock == null ? "" : String(o.clock) });
  if (o.from) P.from(o.from);
  P.lines(lines);
  PANELS.push(P);
  return P;
};
// the header: the zone's mark and name (a screen), the title, then at the right the clock and the
// tag. One order everywhere; what does not fit one row wraps under the title, never off the panel.
function setHead(P, h) {
  // a tag may be a list of tags ("Tracked run", "sample output"): one small tag each, in order
  const title = h.title != null ? h.title : P._title || "", tag = h.tag != null ? (Array.isArray(h.tag) ? h.tag.join("\u0001") : h.tag) : P._tag || "";
  const zone = h.zone != null ? h.zone : P._zone || "", clock = h.clock != null ? h.clock : P._clock || "";
  // a link out to the real page the screen stands for (job.3: the Terraform Registry): "open ↗"
  const link = h.link != null ? h.link : P._link || "";
  if (title === P._title && tag === P._tag && zone === P._zone && clock === P._clock && link === P._link) return;
  P._link = link;
  P._title = title;
  P._tag = tag;
  P._zone = zone;
  P._clock = clock;
  const z = zone && D.zones ? D.zones[zone] : null;
  P.head.innerHTML =
    (z ? '<span class="pp-zone" style="color:' + z.ink + '">' + (D.parts && D.parts.zoneMark ? D.parts.zoneMark(zone, 16) : "") + "<b>" + escText(z.name) + "</b></span>" : "") +
    (title ? '<span class="pp-title">' + escText(title) + "</span>" : "") +
    (clock || tag || link ? '<span class="pp-right">' + (clock ? '<span class="pp-clock">' + escText(clock) + "</span>" : "") + (tag ? tag.split("\u0001").map(tagHtml).join("") : "") +
      (/^https:\/\//.test(link) ? '<a class="pp-link" href="' + escText(link).replace(/"/g, "&quot;") + '" target="_blank" rel="noopener noreferrer" aria-label="open the real page in a new tab">open <span aria-hidden="true">↗</span></a>' : "") + "</span>" : "");
  // the rim takes the zone's edge tint (a tint, not a meaning); no zone: the plain rim
  P.el.style.borderColor = z ? z.edge : "";
  if (z) P.el.dataset.zone = zone;
  else delete P.el.dataset.zone;
  P._dirty = true;
}
// one header tag. On a phone (31-look.js) a screen's title bar keeps one short tag: "Tracked run"
// (the run's kind) is left out, and "sample output" reads "sample"
const tagHtml = (t) =>
  /^tracked run$/i.test(t)
    ? '<span class="tag tg-kind">' + escText(t) + "</span>"
    : /^sample output$/i.test(t)
      ? '<span class="tag"><span class="tg-w">' + escText(t) + '</span><span class="tg-p">sample</span></span>'
      : /^v\d+\.\d+\.\d+$/.test(t)
        ? '<span class="tag tg-ver">' + escText(t) + "</span>" // a version, as GitHub writes a tag: v1.141.0
        : '<span class="tag">' + escText(t) + "</span>";
// a long token (an address such as databricks_sql_endpoint.team["analytics"]) may break after a
// dot or before a bracket, so a row never ends in the middle of a word; and a closing brace or
// bracket never stands alone on the next row (the space before it does not break)
// (Round 8, Version 6: also after an underscore, so enhanced_security_monitoring_enabled breaks
// between its words on a phone, never inside one)
// (a token's length counts an escaped " as one character, as before the shared escaper)
const wbr = (escaped) => escaped.replace(/[^ ]{25,}/g, (tok) => tok.replace(/&quot;/g, '"').length < 25 ? tok : tok.replace(/\.(?=[^.\s])/g, ".<wbr>").replace(/([^[])\[/g, "$1<wbr>[").replace(/([A-Za-z0-9])_(?=[A-Za-z0-9])/g, "$1_<wbr>"));
const brk = (s) => wbr(escText(s)).replace(/(\S) ([{}[\]()]{1,2})$/, "$1\u00a0$2");
kit._wbr = wbr; // the detail panels (30-ui.js) break long addresses the same way
// one line of a plan, as Terraform prints it: only the mark is coloured (+ add, - destroy,
// ~ change, -> becomes); the rest of the line stays in the normal ink. `text` has no indent.
function planHtml(text) {
  if (/^#( |$)/.test(text)) return '<span class="t-dim">' + brk(text) + "</span>";
  if (/^(Plan:|Apply complete!|No changes\.)/.test(text)) return '<b class="t-strong">' + escText(text) + "</b>";
  let m = /^(Error:)(.*)$/.exec(text);
  if (m) return '<b class="pm del">Error:</b><b class="t-strong">' + escText(m[2]) + "</b>";
  let out = "";
  m = /^(-\/\+|\+\/-|[+~-])(?= |$)/.exec(text);
  if (m) {
    out = '<b class="pm ' + (m[1] === "+" ? "add" : m[1] === "-" ? "del" : "chg") + '">' + escText(m[1]) + "</b>";
    text = text.slice(m[1].length);
  }
  return out + brk(text).replace(/ -&gt; /g, ' <b class="pm chg">-&gt;</b> ');
}
kit._planHtml = planHtml;
const PILLS = { pass: 1, fail: 1, warn: 1, busy: 1, off: 1 };
const pillHtml = (p) => {
  if (!p) return "";
  const t = typeof p === "string" ? p : p.t, k = typeof p === "string" ? "" : p.kind;
  return '<span class="pill' + (PILLS[k] ? " " + k : "") + '">' + escText(t == null ? "" : t) + "</span>";
};
// kit.panel.gutterMark: the creature's small red mark for a row that says `mistake: true`, as a
// function (px) -> a string of inline SVG. Left unset, the panel takes Deck.parts.creatureMark
// (26-screens.js) when it is there, and else the plain mark below.
const plainMark = (px) =>
  '<svg viewBox="0 0 18 18" width="' + px + '" height="' + px + '" aria-hidden="true"><path d="M3.2 14.6V8.2a5.8 5.8 0 0 1 11.6 0v6.4l-1.95-1.5-1.9 1.5-1.95-1.5-1.95 1.5-1.9-1.5z" fill="' + T.fail + '"/><circle cx="6.9" cy="8.3" r="1.25" fill="' + T.bg + '"/><circle cx="11.1" cy="8.3" r="1.25" fill="' + T.bg + '"/></svg>';
const gutterMark = (px) => {
  const fn = kit.panel.gutterMark || (D.parts && D.parts.creatureMark) || plainMark;
  try {
    return fn(px) || plainMark(px);
  } catch (e) {
    return plainMark(px);
  }
};
// what every row may carry, whatever its kind: a band, the creature's mark, a name for the pointer
const rowExtras = (d) => (d.hot === "amber" || d.hot === "plain" ? d.hot : "") + "\u0001" + (d.id == null ? "" : d.id) + "\u0001" + (d.mistake ? 1 : 0) + "\u0001" + (d.caret ? 1 : 0) + "\u0001" + (d.sep ? 1 : 0) + "\u0001" + (d.minRows || "") + "\u0001" + (d.wait ? 1 : 0);
function dressRow(el, d) {
  if (d.hot === "amber" || d.hot === "plain") el.classList.add("hot", "hot-" + d.hot);
  if (d.id != null) el.dataset.id = String(d.id);
  // a thin rule above the row: the start of a new part of the screen
  if (d.sep) el.classList.add("sep");
  // the row keeps the height of n rows of text, whatever it holds (a line that prints later, a
  // control that is swapped for words): nothing under it moves
  if (d.minRows > 1) el.style.minHeight = (d.minRows * 1.45).toFixed(2) + "em";
  // a row that comes later in the step: its room is kept, unseen, so nothing moves when it shows.
  // The first of a run of waiting rows shows one muted "…" (the room is not a hole in the screen)
  if (d.wait) el.classList.add("pp-wait");
  if (d.mistake) {
    el.classList.add("mistake");
    el.insertAdjacentHTML("afterbegin", '<span class="pp-cm" aria-hidden="true">' + gutterMark(18) + "</span>");
  }
}
// a row kind is a function (def, panel, index) -> element or HTML, or { sig, make }
function rowKind(name) {
  const k = kit.panel.rows[name] || kit.panel.rows.line;
  return typeof k === "function" ? { fn: k } : k;
}
let rowSigN = 0;
function rowSig(k, d, P) {
  if (k.sig) return k.sig(d, P);
  try {
    return JSON.stringify(d) + (P._small ? "\u0001s" : "");
  } catch (e) {
    return "\u0002" + ++rowSigN;  // not JSON-able: a fresh signature, so the row is drawn again
  }
}
function rowMake(k, name, d, P, i) {
  let el = k.make ? k.make(d, P, i) : k.fn(d, P, i);
  if (el == null || typeof el === "string") {
    const row = document.createElement("div");
    row.innerHTML = el || "";
    el = row;
  }
  if (!el.classList.contains("pp-ln")) el.classList.add("pp-ln", "pp-row", "pp-" + name);
  return el;
}
// The kinds of row a panel can hold.
//   line     a line of text (the default)
//   cells    one row of a list or a table: { row: "cells", cells: [...], head: true }. A cell is a
//            string or { t, pill: { t, kind }, strong, dim, typed }. Columns line up across rows
//            (options.cols gives their widths)
//   buttons  drawn buttons, as on the product's screen: { row: "buttons", buttons: ["Confirm",
//            { t: "Discard", primary: false, off: true }] }. They are a picture, not controls
kit.panel.rows = {
  line: {
    sig: (d, P) => [d.t, d.typed ? 1 : 0, d.dim ? 1 : 0, d.strong ? 1 : 0, d.lang == null ? P.lang : d.lang, d.no == null ? "" : d.no, d.mark || "", d.pill ? JSON.stringify(d.pill) : "", P._gutter ? 1 : 0, P._marks ? 1 : 0, P._small ? 1 : 0, d.chars == null ? "" : d.chars, d.gloss || "", d.glossWait ? 1 : 0].join("\u0001"),
    make(d, P, i) {
      let text = String(d.t == null ? "" : d.t).replace(/\t/g, "  ");
      const lang = d.lang == null ? P.lang : d.lang;
      // a small screen: Terraform's run of alignment spaces before "=" is one space
      if (P._small && lang === "plan") text = text.replace(/(\S) {2,}(= )/, "$1 $2");
      const lead = /^ */.exec(text)[0].length, rest = text.slice(lead);
      const row = document.createElement("div");
      row.className = "pp-ln" + (d.typed ? " typed" : "") + (d.dim ? " dim" : "") + (d.strong ? " strong" : "");
      const no = d.no != null ? d.no : P.numbers != null ? P.numbers + i : null;
      let html, caret = d.caret ? '<i class="pp-caret" aria-hidden="true"></i>' : "";
      if (d.chars != null) {
        // a line being typed: the first `chars` characters show, the caret stands after them, and
        // the rest keeps its room unseen, so the line wraps as the finished line does and nothing
        // moves while it is typed
        const full = rest.replace(/(\S) ([{}[\]()]{1,2})$/, "$1\u00a0$2"), n = Math.max(0, Math.min(full.length, Math.round(d.chars) - lead));
        html = escText(full.slice(0, n)) + caret + (n < full.length ? '<span class="pp-ghost">' + escText(full.slice(n)) + "</span>" : "");
        if (!full) html = "​" + caret;
        caret = "";
      } else if (!rest) html = "​";
      else if (lang === "plan") html = planHtml(rest);
      else if (P.rich && D.rich) html = D.rich(rest);
      else html = brk(rest);
      // a panel with line numbers keeps the gutter on every row (a "⋯" row has no number)
      row.innerHTML =
        (P._gutter ? '<span class="no">' + (no != null ? escText(no) : "") + "</span>" : "") +
        (P._marks ? '<span class="mk' + (d.mark === "+" ? " add" : d.mark === "-" ? " del" : "") + '">' + escText(d.mark || "") + "</span>" : "") +
        '<span class="pp-tx" style="--in:' + lead + '">' + html + caret + (d.gloss ? ' <span class="pp-gloss"' + (d.glossWait ? ' style="visibility:hidden"' : "") + ">" + (D.rich ? D.rich(String(d.gloss)) : escText(d.gloss)) + "</span>" : "") + "</span>" + pillHtml(d.pill);
      // (D179) glossWait: the gloss keeps its room, unseen, until its line is whole (a command still being typed)
      return row;
    },
  },
  cells: {
    sig: (d) => JSON.stringify([d.cells, d.head ? 1 : 0, d.dim ? 1 : 0, d.typed ? 1 : 0]),
    make(d, P) {
      const row = document.createElement("div");
      row.className = "pp-ln pp-cells" + (d.head ? " head" : "") + (d.dim ? " dim" : "") + (d.typed ? " typed" : "");
      row.style.setProperty("--n", String((d.cells || []).length || 1));
      row.innerHTML = (d.cells || [])
        .map((c) => {
          const o = c && typeof c === "object" ? c : { t: c };
          const say = o.t == null ? "" : P.rich && D.rich ? D.rich(String(o.t)) : escText(o.t);
          return '<span class="c' + (o.strong ? " strong" : "") + (o.dim ? " dim" : "") + (o.typed ? " typed" : "") + '"' + (o.id != null ? ' data-id="' + escAttr(o.id) + '"' : "") + ">" + (o.pill ? pillHtml(o.pill) : say) + "</span>";
        })
        .join("");
      return row;
    },
  },
  buttons: {
    sig: (d) => JSON.stringify(d.buttons || []),
    make(d) {
      const row = document.createElement("div");
      row.className = "pp-ln pp-btns";
      row.innerHTML = (d.buttons || [])
        .map((b) => {
          const o = b && typeof b === "object" ? b : { t: b };
          return '<span class="btn' + (o.primary ? " primary" : "") + (o.off ? " off" : "") + (o.pressed ? " pressed" : "") + '"' + (o.id != null ? ' data-id="' + escAttr(o.id) + '"' : "") + ">" + escText(o.t == null ? "" : o.t) + "</span>";
        })
        .join("");
      return row;
    },
  },
};
// helpers for a row kind of your own (kit.panel.rows.<kind>)
//   esc(text)       text safe to put in HTML          pill({ t, kind })   a state pill
//   plan(text)      one plan line, Terraform's marks coloured             wbr(escaped)   break points for a long address
//   rich(text)      text with `code` in backticks     mark(px)            the creature's small red mark
kit.panel.html = { esc: escText, attr: escAttr, pill: (p) => pillHtml(p), plan: (t) => planHtml(t), wbr: (t) => wbr(t), rich: (t) => (D.rich ? D.rich(t) : escText(t)), mark: (px) => gutterMark(px || 18) };
const dropMore = (P) => {
  if (P._more) {
    P._more.remove();
    P._more = null;
  }
  for (const r of P._rows)
    if (r.cutOff) {
      r.el.style.display = "";
      r.cutOff = false;
    }
};
// bring a panel's rows in line with the lines its scene gave: only what changed is redrawn
function syncPanel(P, small) {
  let want = small && P._srcPhone ? P._srcPhone : P._src;
  if (small && !P._srcPhone && want.some((d) => d && d.phone === false)) want = want.filter((d) => !(d && d.phone === false));
  P._asked = want.length;
  P._gutter = P.numbers != null || want.some((d) => d && d.no != null);
  P._marks = want.some((d) => d && d.mark);
  // a row with the creature's mark: every row keeps the gutter it stands in
  const mist = want.some((d) => d && d.mistake);
  if (mist !== !!P._mist) {
    P._mist = mist;
    P.el.classList.toggle("has-mist", mist);
    P._dirty = true;
    P._fit = false;
  }
  if (P._small !== small) P._fit = false;
  P._small = small;
  const n = Math.min(want.length, 60);
  const rows = P._rows;
  let inPrev = 0, touched = false;
  for (let i = 0; i < n; i++) {
    let d = typeof want[i] === "string" || want[i] == null ? { t: want[i] == null ? "" : want[i] } : want[i];
    // a "⋯" row (lines left out) stands where the lines around it start
    if (!d.row && typeof d.t === "string" && /^\s*⋯\s*$/.test(d.t) && !/^ /.test(d.t)) d = Object.assign({}, d, { t: " ".repeat(inPrev) + "⋯" });
    else if (!d.row && typeof d.t === "string" && d.t.trim()) {
      const m = /^( *)([+~-] )?/.exec(d.t);
      inPrev = m[1].length + (m[2] ? 2 : 0);
    }
    const name = d.row || "line", kind = rowKind(name);
    const sig = name + "\u0002" + rowSig(kind, d, P) + "\u0002" + rowExtras(d);
    if (rows[i] && rows[i].sig === sig) continue;
    if (!touched) dropMore(P);
    touched = true;
    const el = rowMake(kind, name, d, P, i);
    dressRow(el, d);
    // a "⋯" row (lines left out) is a short row, about half a line (Round 8 polish, 31-look.js)
    if (!d.row && typeof d.t === "string" && /^\s*⋯\s*$/.test(d.t)) el.classList.add("pp-ellip");
    if (rows[i]) P.body.replaceChild(el, rows[i].el);
    else P.body.appendChild(el);
    // a closing summary line is kept when lines have to be left out
    rows[i] = { sig, el, a: null, keep: !!d.strong || /^\s*(Plan:|No changes\.|Apply complete!)/.test(String(d.t || "")) };
  }
  if (rows.length > n && !touched) dropMore(P);
  while (rows.length > n) {
    P.body.removeChild(rows.pop().el);
    touched = true;
  }
  if (touched) {
    P._dirty = true;
    P._fit = false;
    P._ptrKey = ""; // the pointer looks for its row again
  }
}
// fitRows(P, cap): a small screen shows `cap` rows of a panel at most (a wrapped line takes two).
// Lines past that are left out, a muted row says how many, and a closing summary line is kept.
// The audit reports a panel that had to leave lines out: give it a `phone` list that fits.
function fitRows(P, cap) {
  dropMore(P);
  P._cap = cap;
  P._cut = 0;
  P._fit = true;
  const rows = P._rows;
  if (!rows.length) return (P._drawn = 0);
  const lh = parseFloat(getComputedStyle(P.body).lineHeight) || 20;
  const need = rows.map((r) => Math.max(1, Math.round(r.el.offsetHeight / lh)));
  const total = need.reduce((a, b) => a + b, 0);
  P._drawn = total;
  // (D179, the opening plan 1.5) for the audit's panel-lines: the most rows one gloss takes, and how many of the rows are
  // lines of a file (a row with its number). (D180) The gloss's own rows, as the plan's 1.5 says it ("each gloss whole and
  // up to 2 rows"): D179 counted the line and its gloss together, so a printed line that wraps by itself (path.7's OK
  // line) could carry no gloss at all on a phone. An inline gloss's rows are its line boxes; a gloss on a row of its own
  // (.sc-rgl) is its height in its own line height
  const glossRows = rows.map((r) => {
    let most = 0;
    for (const g of r.el.querySelectorAll(".pp-gloss")) {
      const boxes = g.getClientRects().length;
      const glh = parseFloat(getComputedStyle(g).lineHeight) || lh;
      most = Math.max(most, boxes > 1 ? boxes : Math.max(1, Math.round(g.getBoundingClientRect().height / glh)));
    }
    return most;
  });
  P._tall = glossRows.length ? Math.max(...glossRows) : 0;
  P._fileLines = rows.filter((r) => {
    const no = r.el.querySelector(":scope > .no");
    return !!no && !!no.textContent.trim();
  }).length;
  if (!cap || total <= cap) return;
  const last = rows.length - 1, keep = rows[last].keep && need[last] < cap - 1 ? need[last] : 0;
  const end = keep ? last : last + 1;
  let room = cap - 1 - keep, n = 0;
  while (n < end && need[n] <= room) room -= need[n++];
  for (let i = n; i < end; i++) {
    rows[i].el.style.display = "none";
    rows[i].cutOff = true;
  }
  P._cut = end - n;
  P._drawn = cap - room;
  P._ptrKey = "";
  const more = document.createElement("div");
  more.className = "pp-ln dim more";
  more.innerHTML = (P._gutter ? '<span class="no"></span>' : "") + (P._marks ? '<span class="mk"></span>' : "") + '<span class="pp-tx">⋯ ' + (P._cut === 1 ? "1 line" : P._cut + " lines") + " not shown</span>";
  P.body.insertBefore(more, rows[end] ? rows[end].el : null);
  P._more = more;
  P._dirty = true;
}
const visibleUpTo = (obj, scene) => {
  // every object above it must be visible, up to the scene itself
  let o = obj;
  while (o) {
    if (!o.visible) return false;
    if (o === scene) return true;
    o = o.parent;
  }
  return false;
};
// the page's own words (and the strip), for the panels: refreshed when the page changed
function pageWords(fresh) {
  if (fresh || PAN.frame - PAN.wordsAt > 20) {
    const all = D.ui && D.ui.rects ? D.ui.rects() : [];
    // (D112) a question's whole card ("qcard") is for the labels only: the screens keep the places they had
    PAN.all = all.filter((u) => !isPanelKind(u.kind) && u.kind !== "qcard");
    PAN.words = [];
    for (const u of PAN.all) if (u.kind !== "panel" && u.kind !== "callout") for (const ln of u.lines) PAN.words.push(ln);
    PAN.wordsAt = PAN.frame;
  }
  return PAN.words;
}
const hitsAny = (b, list, g) => {
  for (const u of list) if (hit(b, u, g)) return true;
  return false;
};
// moves a pinned panel may make to get clear of the page's words: up to 80px, nearest first
let NUDGES = null;
function nudges() {
  if (NUDGES) return NUDGES;
  NUDGES = [];
  for (let dx = -80; dx <= 80; dx += 8) for (let dy = -80; dy <= 80; dy += 8) if (Math.hypot(dx, dy) <= 80) NUDGES.push([dx, dy, Math.hypot(dx, dy)]);
  NUDGES.sort((a, b) => a[2] - b[2] || a[1] - b[1] || a[0] - b[0]);
  return NUDGES;
}
const PIN_GAP = 26, PIN_GUTTER = 24;
// where candidate i puts a panel, before any nudge: beside its point on the side `align` names,
// then the other side, then over and under it
function pinAt(P, i, ax, ay, w, h) {
  const pw = P._w, ph = P._h, mid = ay - ph / 2;
  let x, y;
  if (P.tx === -0.5) {
    // centred on its point (valign "middle"), or under ("top") or over ("bottom") it
    const y0 = P.ty === -0.5 ? mid : P.ty === 0 ? ay + PIN_GAP : ay - PIN_GAP - ph;
    const y1 = P.ty === 0 ? ay - PIN_GAP - ph : ay + PIN_GAP;
    x = i < 2 ? ax - pw / 2 : i === 2 ? ax + PIN_GAP : ax - PIN_GAP - pw;
    y = i === 0 ? y0 : i === 1 ? y1 : mid;
  } else {
    const right = P.tx === 0, y0 = P.ty === -0.5 ? mid : P.ty === 0 ? ay : ay - ph;
    x = i === 0 ? (right ? ax + PIN_GAP : ax - PIN_GAP - pw) : i === 1 ? (right ? ax - PIN_GAP - pw : ax + PIN_GAP) : ax - pw / 2;
    y = i < 2 ? y0 : i === 2 ? ay - PIN_GAP - ph : ay + PIN_GAP;
  }
  if (i === 0) {
    x += P.off[0];
    y += P.off[1];
  }
  return [Math.max(PIN_GUTTER, Math.min(x, w - PIN_GUTTER - pw)), Math.max(12, Math.min(y, h - 12 - ph))];
}
// the best place for a pinned panel: { i (candidate), dx, dy (its nudge) }, or null (no room)
function pinSlot(P, ax, ay, w, h, words, others, obj) {
  const pw = P._w, ph = P._h, onPoint = P.tx === -0.5 && P.ty === -0.5;
  let best = null;
  for (let i = 0; i < 4; i++) {
    const at = pinAt(P, i, ax, ay, w, h);
    for (const n of nudges()) {
      const cost0 = i * 70 + n[2];
      if (best && cost0 >= best.cost) break;
      const b = { l: at[0] + n[0], t: at[1] + n[1], r: at[0] + n[0] + pw, b: at[1] + n[1] + ph };
      if (b.l < PIN_GUTTER - 0.5 || b.r > w - PIN_GUTTER + 0.5 || b.t < 12 || b.b > h - 12) continue;
      if (hitsAny(b, words, 8) || hitsAny(b, others, 8)) continue;
      let cost = cost0;
      // its own point under it (unless it is meant to sit on its point)
      if (!(onPoint && i === 0) && ax > b.l + 10 && ax < b.r - 10 && ay > b.t + 10 && ay < b.b - 10) cost += 400;
      // the thing it belongs to: at most a third of it may be under the panel
      if (obj) {
        const ow = Math.min(b.r, obj.r) - Math.max(b.l, obj.l), oh = Math.min(b.b, obj.b) - Math.max(b.t, obj.t);
        if (ow > 0 && oh > 0 && ow * oh > obj.area / 3) cost += 300;
      }
      if (!best || cost < best.cost) best = { i, dx: n[0], dy: n[1], cost };
      if (cost === cost0) break; // nothing in the way: the nearest free place of this candidate
    }
  }
  return best;
}
// the box on screen of the thing a panel belongs to (options.of)
const _b3 = { box: null, v: null };
function ofBox(obj, camera, w, h) {
  const box = (_b3.box || (_b3.box = new THREE.Box3())).setFromObject(obj), v = _b3.v || (_b3.v = new THREE.Vector3());
  if (box.isEmpty()) return null;
  let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
  for (let i = 0; i < 8; i++) {
    v.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).project(camera);
    if (v.z > 1) return null;
    const x = (v.x * 0.5 + 0.5) * w, y = (-v.y * 0.5 + 0.5) * h;
    l = Math.min(l, x);
    r = Math.max(r, x);
    t = Math.min(t, y);
    b = Math.max(b, y);
  }
  return { l, t, r, b, area: Math.max(1, (r - l) * (b - t)) };
}
function stem(P, on, ax, ay, x, y) {
  if (!on) {
    if (P._stem && P._stemOn) {
      P._stem.style.display = "none";
      P._stemOn = false;
    }
    return;
  }
  // from the point to the nearest edge of the panel
  const nx = Math.max(x, Math.min(ax, x + P._w)), ny = Math.max(y, Math.min(ay, y + P._h));
  const len = Math.hypot(nx - ax, ny - ay);
  if (len < 7) return stem(P, false);
  if (!P._stem) {
    P._stem = document.createElement("i");
    P._stem.className = "l2d-lead pp-stem";
    P.el.parentNode.insertBefore(P._stem, P.el.parentNode.firstChild);
  }
  P._stem.style.display = "";
  P._stemOn = true;
  P._stem.style.width = len.toFixed(1) + "px";
  P._stem.style.transform = "translate(" + ax.toFixed(1) + "px," + ay.toFixed(1) + "px) rotate(" + Math.atan2(ny - ay, nx - ax).toFixed(4) + "rad)";
  P._stem.style.opacity = ((P._a == null ? 1 : P._a) * 0.85).toFixed(3);
}
// The picture's subject (the point the camera looks at) is moved into the free room when the
// page's words would cover it: on a phone, the band between the words (with a docked panel) and
// the narration; in a small window, the room left of the side column. Deck.world.setShift is
// the engine's own call for this; kit keeps the engine's own value and puts it back afterwards.
function wrapShift() {
  const W = D.world;
  if (PAN.raw || !W || typeof W.setShift !== "function") return !!PAN.raw;
  PAN.raw = W.setShift;
  W.setShift = function (x, y, instant) {
    PAN.base = [x, y];
    PAN.raw.call(W, PAN.shift ? PAN.shift[0] : x, PAN.shift ? PAN.shift[1] : y, instant);
  };
  return true;
}
kit._wrapShift = wrapShift;
function setSubject(pt, w, h, instant) {
  if (!wrapShift()) return;
  const want = pt ? [pt.x / w - 0.5, pt.y / h - 0.5] : null;
  const same = (a, b) => (!a && !b) || (a && b && Math.abs(a[0] - b[0]) < 0.004 && Math.abs(a[1] - b[1]) < 0.004);
  if (same(want, PAN.shift)) return;
  PAN.shift = want;
  const base = PAN.base || (w <= 760 ? [0, 0.02] : [0.12, 0.03]);
  PAN.raw.call(D.world, want ? want[0] : base[0], want ? want[1] : base[1], !!instant);
}
// where the subject should stand, in px, or null to leave the engine's own framing
function freeRoom(mode, w, h, docked, sideBox) {
  const all = PAN.all;
  let wordsB = 0, noteT = h, ctrlT = h;
  for (const u of all) {
    if (u.kind === "headline" || u.kind === "caption" || u.kind === "choice" || u.kind === "striplabel" || u.kind === "strip") wordsB = Math.max(wordsB, u.b);
    else if (u.kind === "note") noteT = Math.min(noteT, u.t);
    else if (u.kind === "controls") ctrlT = Math.min(ctrlT, u.t);
  }
  const dock = document.getElementById("dock");
  if (docked && dock && !dock.hidden) wordsB = Math.max(wordsB, dock.getBoundingClientRect().bottom);
  const floor = Math.min(noteT, ctrlT);
  if (mode === "flow") {
    const base = PAN.base || [0, 0.02];
    if (!docked && wordsB + 16 <= (0.5 + base[1]) * h) return null; // the words leave the subject alone
    if (floor - wordsB < 24) return null;
    return { x: w / 2, y: (wordsB + floor) / 2 };
  }
  if (mode === "side" && sideBox) {
    // left of the side column, between the words and the narration; or, if that is a sliver, under the column
    const a = { l: PIN_GUTTER, r: sideBox.l - 16, t: wordsB + 8, b: floor - 8 }, b = { l: sideBox.l, r: w - PIN_GUTTER, t: sideBox.b + 10, b: ctrlT - 10 };
    const area = (q) => Math.max(0, q.r - q.l) * Math.max(0, q.b - q.t);
    const q = area(a) >= area(b) ? a : b;
    if (q.b - q.t < 24 || q.r - q.l < 60) return null;
    return { x: (q.l + q.r) / 2, y: (q.t + q.b) / 2 };
  }
  return null;
}
// where a staged panel goes on a wide screen: { l, t, r, maxH }. Under the top line, and under the
// strip's row in a deck that has a strip (also before the strip has appeared, so the screen stands
// in one place from the first step to the last).
function stageRoom(w, h) {
  let top = STAGE.top;
  for (const u of PAN.all) if (u.kind === "top") top = Math.max(top, u.b + 10);
  if (D.strip && D.strip.on && D.strip.wideBottom) top = Math.max(top, D.strip.wideBottom() + 8);
  const r = w - STAGE.right;
  const l = Math.max(Math.round(w * STAGE.left), Math.round(r - w * STAGE.maxW));
  // (D65) a small window (a tablet, 1024x768): a little more of the height, so a long page keeps its lines
  return { l, t: Math.round(top), r, maxH: Math.round(h * (w < 1200 && h < 800 ? 0.54 : STAGE.maxH)) };
}
// the room left for the picture under a staged panel (its box b), in px
function stageBand(b, w, h) {
  let wordsB = 0, floor = h;
  for (const u of PAN.all) {
    if (u.kind === "headline" || u.kind === "caption" || u.kind === "choice") wordsB = Math.max(wordsB, u.b);
    else if (u.kind === "note" || u.kind === "controls") floor = Math.min(floor, u.t);
  }
  const q = { l: Math.round(w * 0.14), t: Math.round(Math.max(b.b + 10, Math.min(wordsB, h * 0.47))), r: w, b: Math.round(floor - 6) };
  q.cx = (q.l + q.r) / 2;
  q.cy = (q.t + q.b) / 2;
  return q;
}
// a docked panel's box on the page (offset*, so a step's arriving animation does not move it)
function flowBox(el) {
  let x = 0, y = 0, n = el;
  while (n && n.id !== "hud") {
    x += n.offsetLeft;
    y += n.offsetTop;
    n = n.offsetParent;
  }
  return { l: x, t: y, r: x + el.offsetWidth, b: y + el.offsetHeight };
}
// The call-out: two hairlines from two points in the picture (the top corners of a monitor's
// face, or two points on the thing itself) to the panel's bottom corners; on a phone to its
// bottom edge. One small SVG per panel, rewritten only while something moves.
function callout(P, on, camera, w, h, flow) {
  const q = P._from, R = P._box;
  if (!on || !q || !R || !q.obj) {
    if (P._call && P._callOn) {
      P._call.style.display = "none";
      P._callOn = false;
    }
    return;
  }
  const v = L2D.v || (L2D.v = new THREE.Vector3());
  q.obj.updateWorldMatrix(true, false);
  const pt = [];
  for (let i = 0; i < 2; i++) {
    v.set(q.pts[i][0], q.pts[i][1], q.pts[i][2]).applyMatrix4(q.obj.matrixWorld).project(camera);
    if (!(v.z > -1 && v.z < 1)) return callout(P, false);
    pt.push([(v.x * 0.5 + 0.5) * w, (-v.y * 0.5 + 0.5) * h]);
  }
  // a point out of the picture: no call-out (two hairlines running off the edge read as a glitch)
  // (a point must stand inside the picture, 6px clear of its edge: lines that end on the edge
  // read as falling off it)
  const off = (c) => c[0] < 6 || c[0] > w - 6 || c[1] < 6 || c[1] > h - 6;
  if (off(pt[0]) || off(pt[1])) return callout(P, false);
  // the edge of the panel that faces the thing: a neck 160px wide (a phone: 120px) on that edge,
  // at the place nearest the thing, so the call-out is a narrow wedge, not a beam over the picture
  const mx = (pt[0][0] + pt[1][0]) / 2, my = (pt[0][1] + pt[1][1]) / 2, NW = flow ? 120 : 160;
  const along = (c, lo, hi) => {
    const half = Math.min(NW, hi - lo) / 2, m = Math.max(lo + half, Math.min(hi - half, c));
    return [m - half, m + half];
  };
  let A, B, s;
  if (my >= R.b) (s = along(mx, R.l, R.r)), (A = [s[0], R.b]), (B = [s[1], R.b]);
  else if (mx < R.l) (s = along(my, R.t, R.b)), (A = [R.l, s[0]]), (B = [R.l, s[1]]);
  else if (mx > R.r) (s = along(my, R.t, R.b)), (A = [R.r, s[0]]), (B = [R.r, s[1]]);
  else if (my < R.t) (s = along(mx, R.l, R.r)), (A = [s[0], R.t]), (B = [s[1], R.t]);
  else return callout(P, false); // the thing is under the panel
  // the two lines never cross
  const d2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const flip = d2(A, pt[0]) + d2(B, pt[1]) > d2(A, pt[1]) + d2(B, pt[0]);
  const p0 = flip ? pt[1] : pt[0], p1 = flip ? pt[0] : pt[1];
  const f = (c) => c[0].toFixed(1) + " " + c[1].toFixed(1);
  const fill = "M" + f(p0) + "L" + f(A) + "L" + f(B) + "L" + f(p1) + "Z", lines = "M" + f(p0) + "L" + f(A) + "M" + f(p1) + "L" + f(B);
  if (!P._call) {
    const NS = "http://www.w3.org/2000/svg";
    P._call = document.createElementNS(NS, "svg");
    P._call.setAttribute("class", "pp-call");
    P._call.setAttribute("aria-hidden", "true");
    P._call.append(document.createElementNS(NS, "path"), document.createElementNS(NS, "path"));
    P._call.firstChild.setAttribute("class", "fill");
    // under the page labels (#labels, the same box as #boards): a label over the thing the call-out
    // reaches (a cost counter, a name) covers the hairlines, never the other way round
    const home = document.getElementById("labels") || document.getElementById("boards");
    if (home) home.insertBefore(P._call, home.firstChild);
  }
  if (!P._callOn) {
    P._call.style.display = "";
    P._callOn = true;
  }
  if (P._callD !== lines) {
    P._callD = lines;
    P._call.firstChild.setAttribute("d", fill);
    P._call.lastChild.setAttribute("d", lines);
  }
  const op = P._a == null || P._a >= 0.995 ? "" : P._a.toFixed(3);
  if (P._callOp !== op) P._call.style.opacity = P._callOp = op;
}
// The pointer: a small bone arrow inside the panel that travels to the row, cell or button with
// a given id and presses it. Where its target is, is measured only when the panel was redrawn.
function pointer(P) {
  const q = P._ptr;
  const unpress = () => {
    if (P._ptrTo && P._ptrTo.el && P._ptrTo.el.isConnected) P._ptrTo.el.classList.remove("pressed");
  };
  if (!q || !P._shown) {
    if (P._ptrEl && P._ptrOn) {
      P._ptrEl.style.display = "none";
      P._ptrOn = false;
      unpress();
      P._ptrKey = "";
    }
    return;
  }
  if (!P._ptrEl) {
    P._ptrEl = document.createElement("i");
    P._ptrEl.className = "pp-ptr";
    P._ptrEl.setAttribute("aria-hidden", "true");
    P._ptrEl.innerHTML = '<svg viewBox="0 0 20 22" width="20" height="22"><path d="M2.5 1.8v15.4l4.2-3.9 2.9 6.6 2.9-1.3-2.9-6.4h5.7z"/></svg>';
    P._ptrEl.style.display = "none";
    P.el.appendChild(P._ptrEl);
  }
  const key = q.id + "\u0001" + q.from;
  if (P._ptrKey !== key) {
    unpress();
    P._ptrKey = key;
    const box = P.el.getBoundingClientRect();
    // where the pointer's tip goes for a target id:
    //   "id"          a whole row: just after its last character (it never covers the words it
    //                 points at); a button, a cell, a control: its middle (it presses it)
    //   "id>"         beside that element, to its right (a pointer resting by the buttons)
    //   "id@text"     under the first character of `text` in that row (docs.0: the `0` of `0 -> 10`)
    const spot = (idq) => {
      let id = idq, mode = "", needle = "";
      const at = id.indexOf("@");
      if (at > 0) {
        needle = id.slice(at + 1);
        id = id.slice(0, at);
        mode = "text";
      } else if (id.slice(-1) === ">") {
        id = id.slice(0, -1);
        mode = "beside";
      }
      const el = P.find(id);
      if (!el || el.offsetParent === null) return null;
      const b = el.getBoundingClientRect();
      if (b.width < 1) return null;
      // (a resting pointer's tip stands at the top of the row, so its body lies beside the row's
      // own words and never hangs over the row below: deck5 check, the art director's finding 10)
      if (mode === "beside") return { el, x: b.right + 12 - box.left, y: b.top + 2 - box.top, rest: true };
      if (mode === "text" || el.classList.contains("pp-ln")) {
        // the row's visible text, node by node (a row's words may be split over several spans)
        const nodes = [];
        const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        for (let n = tw.nextNode(); n; n = tw.nextNode()) if (n.parentElement && n.parentElement.offsetParent !== null && getComputedStyle(n.parentElement).visibility !== "hidden") nodes.push(n);
        const rg = document.createRange();
        let rect = null;
        if (mode === "text") {
          const all = nodes.map((n) => n.textContent).join("");
          let i = all.indexOf(needle);
          if (i < 0) i = all.indexOf(needle.trim().charAt(0));
          for (const n of nodes) {
            if (i < 0) break;
            if (i < n.textContent.length) {
              rg.setStart(n, i);
              rg.setEnd(n, i + 1);
              const q = rg.getBoundingClientRect();
              if (q.width > 0) rect = { x: q.left + q.width / 2 - 2, y: q.bottom - 3 };
              break;
            }
            i -= n.textContent.length;
          }
        }
        if (!rect) {
          // just after the last character that is not a space
          let last = null;
          for (const n of nodes) {
            const t = n.textContent, j = t.search(/\S\s*$/);
            if (j < 0) continue;
            rg.setStart(n, j);
            rg.setEnd(n, j + 1);
            for (const q of rg.getClientRects()) if (q.width > 0 && (!last || q.bottom > last.bottom + 2 || (Math.abs(q.bottom - last.bottom) <= 2 && q.right > last.right))) last = q;
          }
          if (last) rect = { x: Math.min(last.right + 12, b.right - 22), y: last.top + 1 };
        }
        if (rect) return { el, x: rect.x - box.left, y: rect.y - box.top, rest: mode !== "text" };
      }
      return { el, x: b.left + b.width / 2 - box.left, y: b.top + b.height / 2 - box.top };
    };
    P._ptrTo = spot(q.id);
    P._ptrFrom = (q.from && spot(q.from)) || { x: P.el.clientWidth - 30, y: P.el.clientHeight - 10 };
  }
  const to = P._ptrTo;
  if (!to) {
    if (P._ptrOn) {
      P._ptrEl.style.display = "none";
      P._ptrOn = false;
    }
    return;
  }
  if (!P._ptrOn) {
    P._ptrEl.style.display = "";
    P._ptrOn = true;
  }
  const e = D.util.inOut(q.k), fr = P._ptrFrom;
  // (Version 7) held at a move with no input for 6 s: the resting pointer taps the air beside the
  // control once (Deck.state.nudge goes 0 -> 1 -> 0), and never presses it
  const nd = to.rest && q.k >= 1 && D.state && D.state.nudge > 0 ? D.state.nudge : 0;
  const x = fr.x + (to.x - fr.x) * e - nd * 7, y = fr.y + (to.y - fr.y) * e + nd * 2, down = q.press > 0.5;
  const tf = "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px) scale(" + (down ? 0.86 : 1 - nd * 0.14).toFixed(3) + ")";
  if (P._ptrTf !== tf) P._ptrEl.style.transform = P._ptrTf = tf;
  if (to.el.classList.contains("pressed") !== down && !(to.rest && down)) to.el.classList.toggle("pressed", down);
}
// once a frame, before the labels are laid out (they keep clear of the panels)
function placePanels(camera, scene, hideAll, w, h, st) {
  if (!PANELS.length && !PAN.raw) return;
  PAN.frame++;
  const v = L2D.v || (L2D.v = new THREE.Vector3());
  const mode = panelMode(w, h), small = mode !== "pin";
  const state = D.state || {};
  const key = state.idx + "." + state.beat + "@" + w + "x" + h;
  const stepChanged = key !== PAN.key;
  PAN.key = key;
  // look again (places, rows, the subject) only when something changed: a new step, the page's
  // words, the window, or the camera coming to rest. Never every frame.
  let rested = false;
  if (st.moving) PAN.calm = 0;
  else {
    const was = PAN.calm;
    PAN.calm += st.dt || 0.016;
    rested = was < 0.5 && PAN.calm >= 0.5;
  }
  let fresh = !!(st.still || L2D.dirty || mode !== PAN.mode || stepChanged || PAN.stamp !== (L2D.stamp || 0) || rested);
  PAN.stamp = L2D.stamp || 0;
  PAN.mode = mode;
  const boards = document.getElementById("boards"), dock = document.getElementById("dock");
  const ask = document.body.classList.contains("has-predict");
  let docked = 0, changed = false;
  const live = [];
  for (const P of PANELS) {
    let a = P.alpha;
    if (P.follow) a *= followAlpha(P.follow);
    let show = !hideAll && a > 0.004 && visibleUpTo(P.anchor, scene);
    if (show) {
      P.anchor.getWorldPosition(v);
      v.project(camera);
      if (mode === "pin" && !(v.z > -1 && v.z < 1)) show = false;
      P._ax = (v.x * 0.5 + 0.5) * w;
      P._ay = (-v.y * 0.5 + 0.5) * h;
    }
    const home = mode === "flow" ? dock : boards;
    if (!show || !home) {
      if (P._shown) {
        P.el.style.display = "none";
        P._shown = false;
        stem(P, false);
        callout(P, false);
        pointer(P);
        changed = true;
      }
      continue;
    }
    if (stepChanged) P._sideKey = "";
    // a wide screen: a staged panel takes the stage; any other stands beside its point
    const pm = mode === "pin" ? (P.stage ? "stage" : P._sideKey === key ? "side" : "pin") : mode;
    if (P.el.parentNode !== home || P._mode !== pm) {
      if (P.el.parentNode !== home) {
        stem(P, false);
        if (P._stem) {
          P._stem.remove();
          P._stem = null;
        }
        home.appendChild(P.el);
      }
      P.el.style.transform = "";
      P.el.style.fontSize = !small && P.size ? P.size + "px" : "";
      P.el.style.width = "";
      P.el.classList.toggle("side", pm === "side");
      P.el.classList.toggle("stage", pm === "stage");
      P._mode = pm;
      P._slot = null;
      P._stageW = null;
      P._box = null;
      P._band = null;
      P._dirty = true;
      P._fit = false;
      P._ptrKey = "";
    }
    syncPanel(P, small);
    if (!P._shown) {
      P.el.style.display = "";
      P._shown = true;
      P._dirty = true;
    }
    // which lines show: reveal(k) and line(i).set(a)
    for (let i = 0; i < P._rows.length; i++) {
      const r = P._rows[i];
      let la = P._reveal - i;
      la = la < 0 ? 0 : la > 1 ? 1 : la;
      if (P._la[i] != null) la = Math.min(la, P._la[i]);
      if (r.a !== la) {
        r.a = la;
        r.el.classList.toggle("off", la <= 0.004);
        r.el.style.opacity = la >= 0.995 ? "" : la.toFixed(3);
      }
    }
    P._a = a;
    const op = a >= 0.995 ? "" : a.toFixed(3);
    if (P._op !== op) P.el.style.opacity = P._op = op;
    if (P._dirty) changed = true;
    live.push(P);
  }
  if (dock) {
    const n = mode === "flow" ? live.length : 0;
    if (dock.hidden !== !n) {
      dock.hidden = !n;
      changed = true;
    }
  }
  if (changed) fresh = true;
  let sideBox = null, stageBox = null, stageShift = false;
  // the headline keeps the left 45% while a screen is on the stage
  const staged = mode === "pin" && live.some((P) => P._mode === "stage");
  if (staged !== PAN.staged) {
    PAN.staged = staged;
    document.body.classList.toggle("has-stage", staged);
    if (D.ui && D.ui.fitHeadline) D.ui.fitHeadline();
    changed = true;
    fresh = true;
  }
  if (mode === "flow") {
    // a phone: docked in the page's own column; five rows at most, four above choices
    // (43-find.js) a plan whose lines are buttons, each a finger high, shows every line it is given
    const cap = document.body.classList.contains("finding") ? 40 : ask ? SMALL_ROWS_ASK : SMALL_ROWS;
    for (const P of live) {
      if (!P._fit || P._cap !== cap || L2D.dirty) {
        fitRows(P, cap);
        P._box = null;
      }
      stem(P, false);
      if (P._dirty) P._box = null;
      P._dirty = false;
      docked++;
    }
  } else if (live.length) {
    const words = pageWords(fresh);
    const placed = [];
    // 0. the stage: the free top-right room, under the top line and the strip
    for (const P of live) {
      if (P._mode !== "stage") continue;
      const R = stageRoom(w, h);
      const width = R.r - R.l;
      if (P._stageW !== width) {
        P.el.style.width = width + "px";
        P._stageW = width;
        P._dirty = true;
        P._fit = false;
      }
      // as tall as its rows, and never taller than the room: past that, lines are left out
      // (the audit says so). Measured only when the panel or the window changed
      if (P._dirty || L2D.dirty || !P._fit || P._w == null) {
        const lh = parseFloat(getComputedStyle(P.body).lineHeight) || 21, headH = P.head.offsetHeight + P.foot.offsetHeight + 14;
        const cap = document.body.classList.contains("finding") ? 40 : Math.max(3, Math.floor((R.maxH - headH) / lh));
        if (!P._fit || P._cap !== cap || L2D.dirty) fitRows(P, cap);
        P._w = P.el.offsetWidth;
        P._h = P.el.offsetHeight;
      }
      const b = { l: R.r - P._w, t: R.t, r: R.r, b: R.t + P._h };
      if (!P._box || P._box.l !== b.l || P._box.t !== b.t || P._box.b !== b.b) {
        P.el.style.transform = "translate(" + b.l.toFixed(1) + "px," + b.t.toFixed(1) + "px)";
        P._ptrKey = "";
      }
      P._box = b;
      placed.push(b);
      stageBox = stageBox ? { l: Math.min(stageBox.l, b.l), t: Math.min(stageBox.t, b.t), r: Math.max(stageBox.r, b.r), b: Math.max(stageBox.b, b.b) } : b;
      if (fresh || !P._band) P._band = stageBand(b, w, h);
      if (P.shift) stageShift = true;
      stem(P, false);
      P._dirty = false;
    }
    // 1. beside their points
    for (const P of live) {
      if (P._mode !== "pin") continue;
      if (P._cap || P._cut) fitRows(P, 0);
      if (P._dirty || L2D.dirty || P._w == null) {
        P._w = P.el.offsetWidth;
        P._h = P.el.offsetHeight;
        P._slot = null;
      }
      const ax = P._ax, ay = P._ay;
      let s = P._slot, at = null, b = null;
      if (s && !fresh) {
        // does the place it has still hold? (looser than a new search, so it does not hop about)
        at = pinAt(P, s.i, ax, ay, w, h);
        b = { l: at[0] + s.dx, t: at[1] + s.dy, r: at[0] + s.dx + P._w, b: at[1] + s.dy + P._h };
        if (b.l < 0 || b.r > w || b.t < 0 || b.b > h || hitsAny(b, words, 2) || hitsAny(b, placed, 2)) s = null;
      } else s = null;
      if (!s) {
        const obj = P.of ? ofBox(P.of, camera, w, h) : null;
        s = P._slot = pinSlot(P, ax, ay, w, h, words, placed, obj);
        if (s) {
          at = pinAt(P, s.i, ax, ay, w, h);
          b = { l: at[0] + s.dx, t: at[1] + s.dy, r: at[0] + s.dx + P._w, b: at[1] + s.dy + P._h };
        }
      }
      if (!s) {
        // no room beside its point: the side column, for the rest of this step
        P._sideKey = key;
        P._mode = "side";
        P.el.classList.add("side");
        P._dirty = true;
        stem(P, false);
        continue;
      }
      placed.push(b);
      P.el.style.transform = "translate(" + b.l.toFixed(1) + "px," + b.t.toFixed(1) + "px)";
      P._box = b;
      // a panel with a call-out has its two hairlines in place of the stem
      stem(P, !P._from && !(P.tx === -0.5 && P.ty === -0.5 && s.i === 0), ax, ay, b.l, b.t);
      P._dirty = false;
    }
    // 2. the side column: top right, under the top line and the strip
    const side = live.filter((P) => P._mode === "side");
    if (side.length) {
      let top = 0, noteT = h, noteR = 0, ctrlT = h;
      for (const u of PAN.all) {
        if (u.kind === "top" || u.kind === "strip" || u.kind === "striplabel") top = Math.max(top, u.b);
        else if (u.kind === "note") (noteT = Math.min(noteT, u.t)), (noteR = Math.max(noteR, u.r));
        else if (u.kind === "controls") ctrlT = Math.min(ctrlT, u.t);
      }
      let y = Math.max(12, top + 10), l = w;
      for (const P of side) {
        if (P._dirty || L2D.dirty || P._w == null || !P._fit) {
          P._w = P.el.offsetWidth;
        }
        const x = w - PIN_GUTTER - P._w;
        const floor = (noteR > x - 12 ? Math.min(noteT, ctrlT) : ctrlT) - 10;
        if (small) {
          // rows by the room there is, seven at most
          const lh = parseFloat(getComputedStyle(P.body).lineHeight) || 20, headH = P.head.offsetHeight + P.foot.offsetHeight + 14;
          const cap = Math.max(3, Math.min(SMALL_ROWS, Math.floor((floor - y - headH) / lh)));
          if (!P._fit || P._cap !== cap || L2D.dirty) fitRows(P, cap);
        } else if (P._cap || P._cut || !P._fit) fitRows(P, 0);
        P._w = P.el.offsetWidth;
        P._h = P.el.offsetHeight;
        P.el.style.transform = "translate(" + (w - PIN_GUTTER - P._w).toFixed(1) + "px," + y.toFixed(1) + "px)";
        const b = { l: w - PIN_GUTTER - P._w, t: y, r: w - PIN_GUTTER, b: y + P._h };
        P._box = b;
        sideBox = sideBox ? { l: Math.min(sideBox.l, b.l), t: sideBox.t, r: b.r, b: b.b } : b;
        l = Math.min(l, b.l);
        y += P._h + 8;
        stem(P, false);
        P._dirty = false;
      }
    }
  }
  // the words keep to the left of the side column
  const sideW = sideBox ? Math.round(sideBox.r - sideBox.l + 20) : 0;
  if (sideW !== PAN.sideW) {
    PAN.sideW = sideW;
    document.body.classList.toggle("has-side", !!sideW);
    document.body.style.setProperty("--side-w", sideW + "px");
    if (D.ui && D.ui.fitHeadline) D.ui.fitHeadline();
    changed = true;
    fresh = true;
  }
  // the subject keeps out from under the words: only looked at again when the page changed
  if (fresh) {
    if (hideAll) setSubject(null, w, h, true);
    else {
      if (mode === "flow" || sideBox || stageBox) pageWords(true);
      let pt = small ? freeRoom(mode, w, h, docked, sideBox) : null;
      if (stageBox) {
        // a screen on the stage: the subject stands in the middle of the room under it and the words
        const band = stageBand(stageBox, w, h);
        for (const P of live) if (P._mode === "stage") P._band = band;
        if (stageShift && band.b - band.t > 24) pt = { x: band.cx, y: band.cy };
      }
      setSubject(pt, w, h, st.still || st.reduced);
    }
  }
  // the call-outs and the pointers, now that every panel has its place
  for (const P of live) {
    if (mode === "flow" && (fresh || !P._box)) {
      P._box = flowBox(P.el);
      P._ptrKey = "";
    }
    callout(P, !!P._from, camera, w, h, mode === "flow");
    pointer(P);
    decorate(P);
  }
  for (const P of PANELS) if (!P._shown && (P._tapEl || (P._xEls && P._xEls.size))) decorate(P, true);
  if (changed) kit._labelsDirty(); // the page's words moved, or a panel changed size: lay the labels out again
}
// The page's own affordances on a screen (Version 7): the move's control (panel.tap) and the ⊕
// cells (panel.explore). The rows are drawn again whenever their words change, so this looks
// every frame (cheap: it touches the page only when the element or what it wants changed).
function decorate(P, off) {
  const q = off ? null : P._tap;
  let el = q ? P.find(q.id) : null;
  if (el && el.offsetParent === null) el = null;
  if (P._tapEl && P._tapEl !== el) {
    const o = P._tapEl;
    o.classList.remove("tap-me", "tap-pulse");
    o.removeAttribute("role");
    o.removeAttribute("tabindex");
    o.removeAttribute("aria-label");
    o._deckTap = null;
    P._tapEl = null;
  }
  if (el) {
    if (P._tapEl !== el) {
      P._tapEl = el;
      el.classList.add("tap-me");
      el.setAttribute("role", "button");
      el.tabIndex = 0;
      if (!el._deckTapOn) {
        el._deckTapOn = true;
        const go = (e) => {
          if (!el._deckTap) return;
          e.stopPropagation();
          e.preventDefault();
          el._deckTap();
        };
        el.addEventListener("click", go);
        el.addEventListener("keydown", (e) => (e.key === "Enter" || e.key === " ") && go(e));
      }
    }
    el._deckTap = q.fn;
    if (q.label && el.getAttribute("aria-label") !== q.label) el.setAttribute("aria-label", q.label);
    if (el.classList.contains("tap-pulse") !== q.pulse) el.classList.toggle("tap-pulse", q.pulse);
  }
  // the ⊕ cells: never inside a control that still waits for the viewer's tap
  const want = off ? null : P._xmap;
  const now = new Set();
  if (want)
    for (const id of Object.keys(want)) {
      const c = P.find(id);
      // never on a row that keeps its room unseen (a row that comes later in the step), nor inside
      // a control that still waits for the viewer's tap
      if (!c || (P._tapEl && P._tapEl.contains(c)) || c.offsetParent === null || getComputedStyle(c).visibility === "hidden") continue;
      now.add(c);
      if (c._deckX === want[id] && c.querySelector(":scope .pp-x")) continue;
      c._deckX = want[id];
      if (!c.querySelector(".pp-x")) {
        // inside the row's text, never a grid cell of its own (a label | value row would wrap)
        // (the three-things card: after its label, "the file ⊕", so a wrapped value never pushes it to a line of its own)
        const tx = c.querySelector(":scope > .pp-tx") || (c.classList.contains("pp-pl") && c.querySelector(":scope > .sc-lbl")) || c.querySelector(":scope > .sc-ctl-in") || c;
        // (D179) before a row's gloss line (a pull request's check row), so the ⊕ stays on the row it opens
        const gl = tx.querySelector(":scope > .sc-rgl");
        if (gl) tx.insertBefore(xGlyph("pp-x"), gl);
        else tx.appendChild(xGlyph("pp-x"));
      }
      c.classList.add("has-x");
      c.setAttribute("role", "button");
      c.tabIndex = 0;
      if (!c._deckXOn) {
        c._deckXOn = true;
        const open = (e) => {
          if (!c._deckX) return;
          e.stopPropagation();
          e.preventDefault();
          // a label | value row is named by its label ("the file"), not by its whole line
          // (deck 7: a check row is named by its check's name, not "✓config checkpassed")
          // (D132) and a numbered card's row by its bold name ("4 · Then, with your team: UAT, then prod")
          const lab = c.querySelector(":scope > .sc-lbl") || c.querySelector(".sc-cn") || c.querySelector(".sc-cdn");
          const name = ((lab && lab.textContent.trim()) || c.textContent || "").replace(/\u2295/g, "").replace(/\s+/g, " ").trim();
          if (D.ui && D.ui.peek) D.ui.peek(name, c._deckX, { el: c });
        };
        c.addEventListener("click", open);
        c.addEventListener("keydown", (e) => (e.key === "Enter" || e.key === " ") && open(e));
      }
    }
  for (const c of P._xEls || []) {
    if (now.has(c)) continue;
    c._deckX = null;
    c.classList.remove("has-x", "sel");
    c.removeAttribute("role");
    c.removeAttribute("tabindex");
    const g = c.querySelector(".pp-x");
    if (g) g.remove();
  }
  P._xEls = now;
}
// kit._panels(): every panel on show now (for the page: where a move's control is)
kit._panels = () => PANELS.filter((P) => P._shown);
kit._allPanels = () => PANELS;
// kit._tapTarget(): the move's control on show now: { el, panel } or null
kit._tapTarget = function () {
  for (const P of PANELS) if (P._shown && P._tapEl && P._tapEl.isConnected) return { el: P._tapEl, panel: P };
  return null;
};
// kit._panelRects(): the page panels on show, in the shape of UI.rects() (kind "board"; a staged
// panel: kind "screen"), with mode ("pin" | "stage" | "side" | "flow"), docked (anything but
// "pin": the engine chose the place), rows (lines drawn), asked (lines the
// scene gave for this screen), drawn (rows of text they take), cap (rows this screen allows; 0:
// no limit), cut (lines left out) and clipped (words run past its edge).
kit._panelRects = function () {
  const out = [];
  for (const P of PANELS) {
    if (!P._shown) continue;
    const b = P.el.getBoundingClientRect();
    if (b.width < 2 || b.height < 2) continue;
    const box = { l: b.left, t: b.top, r: b.right, b: b.bottom };
    out.push(
      Object.assign(
        {
          // a panel on the stage is a "screen" (in every window size); any other is a "board"
          id: (P.stage ? "screen." : "board.") + P.id, kind: P.stage ? "screen" : "board", stage: P.stage, lines: [Object.assign({}, box)], size: parseFloat(getComputedStyle(P.body).fontSize) || 0,
          text: (P._title ? P._title + ": " : "") + (P.body.textContent || "").replace(/\s+/g, " ").trim().slice(0, 100),
          rows: P._rows.length, asked: P._asked, drawn: P._drawn, cap: P._cap, cut: P._cut, mode: P._mode, docked: P._mode !== "pin", tall: P._tall || 0, fileLines: P._fileLines || 0,
          callout: !!P._callOn, pointer: P._ptrOn && P._ptr ? P._ptr.id : "", band: P._band || null,
          clipped: P.el.scrollWidth > P.el.clientWidth + 1, alpha: P._a == null ? 1 : P._a, ax: P._ax, ay: P._ay,
        },
        box
      )
    );
  }
  return out;
};
// kit._subject(): where the camera's look-at point is on the screen now, in px ({ x, y }), for
// the audit (the picture's subject must not be under the page's words)
kit._subject = function () {
  const W = D.world;
  if (!W || !W.ok || !W.view || !W.camera) return null;
  const look = W.view().look, v = new THREE.Vector3(look[0], look[1], look[2]).project(W.camera);
  return { x: (v.x * 0.5 + 0.5) * window.innerWidth, y: (-v.y * 0.5 + 0.5) * window.innerHeight, shifted: !!PAN.shift };
};

// ---- the layout ------------------------------------------------------------
const hit = (a, b, g) => a.l < b.r + g && a.r > b.l - g && a.t < b.b + g && a.b > b.t - g;
// candidate moves away from where the scene put a label: a grid of steps, nearest first
function offsets() {
  if (L2D.offs) return L2D.offs;
  const out = [];
  for (let dx = -300; dx <= 300; dx += 10) for (let dy = -240; dy <= 240; dy += 8) out.push([dx, dy, Math.hypot(dx, dy)]);
  out.sort((a, b) => a[2] - b[2] || a[1] - b[1] || a[0] - b[0]);
  return (L2D.offs = out);
}
function hideLabel(L) {
  if (L._shown !== false) {
    L.el.style.display = "none";
    L._shown = false;
    L._slot = null;
    L._cx = L._cy = 0;
  }
  if (L._line && L._lineOn) {
    L._line.style.display = "none";
    L._lineOn = false;
  }
}
// the best free place for one label: { dx, dy } from where the scene put it, or null
function findPlace(L, placed, w, h, phone) {
  const M = phone ? 6 : 4, lw = L._w, lh = L._h, hx = L._hx, hy = L._hy;
  const max = L.maxMove || (phone ? 190 : 220);
  const ui = L2D.ui, soft = L2D.soft, legends = L2D.legendBoxes || [];
  let best = null;
  const box = { l: 0, t: 0, r: 0, b: 0 };
  for (const c of offsets()) {
    if (c[2] > max || (best && c[2] >= best.cost)) break;
    box.l = hx + c[0];
    box.t = hy + c[1];
    box.r = box.l + lw;
    box.b = box.t + lh;
    // inside the screen (a label wider than the screen keeps its left edge in)
    if (box.t < M || box.b > h - M) continue;
    if (lw <= w - 2 * M ? box.l < M || box.r > w - M : Math.abs(box.l - M) > 5) continue;
    let bad = false;
    for (const u of ui)
      if (hit(box, u, 6)) {
        bad = true;
        break;
      }
    if (bad) continue;
    for (const p of placed)
      if (hit(box, p, 3)) {
        bad = true;
        break;
      }
    if (bad) continue;
    for (const p of legends)
      if (hit(box, p, 6)) {
        bad = true;
        break;
      }
    if (bad) continue;
    // lettering it does not belong to: it may sit there, at a price
    let pay = 0;
    for (const s of soft) {
      if (L._mine && L._mine.has(s.id)) continue;
      const ow = Math.min(box.r, s.r) - Math.max(box.l, s.l), oh = Math.min(box.b, s.b) - Math.max(box.t, s.t);
      if (ow >= 5 && oh >= 3) pay += 100;
      if (pay >= 300) break;
    }
    // a small card it does not belong to: a label must not blanket it
    if (pay < 300)
      for (const cd of L2D.cards) {
        if (L._mine && L._mine.has(cd.id)) continue;
        const ow = Math.min(box.r, cd.r) - Math.max(box.l, cd.l), oh = Math.min(box.b, cd.b) - Math.max(box.t, cd.t);
        if (ow <= 0 || oh <= 0) continue;
        if (ow * oh >= 0.3 * cd.area) pay += 100;
        else if (cd.area < 8 * lw * lh && ow * oh >= 0.1 * cd.area) pay += 45; // a card about the label's own size: better beside it
      }
    // a person or the creature it does not belong to: never under a label while there is another place
    if (L2D.figs && L2D.figs.length)
      for (const f of L2D.figs) {
        if (L._fig === f.id) continue;
        const ow = Math.min(box.r, f.r) - Math.max(box.l, f.l), oh = Math.min(box.b, f.b) - Math.max(box.t, f.t);
        if (ow > 3 && oh > 3) pay += 600;
      }
    // another label's pin point under it
    for (const p of L2D.pins) if (p !== L && p._ax > box.l - 2 && p._ax < box.r + 2 && p._ay > box.t - 2 && p._ay < box.b + 2) pay += 30;
    const cost = c[2] + pay;
    if (!best || cost < best.cost) best = { dx: c[0], dy: c[1], cost };
    if (!pay) break;
  }
  return best;
}
const boxAt = (L, s) => ({ l: L._hx + s.dx, t: L._hy + s.dy, r: L._hx + s.dx + L._w, b: L._hy + s.dy + L._h, of: L });
// is a remembered place still good? (looser than findPlace, so a label does not hop about
// while the camera breathes)
function stillGood(L, s, placed, w, h) {
  const b = boxAt(L, s);
  if (b.t < 0 || b.b > h || (L._w <= w && (b.l < 0 || b.r > w))) return false;
  for (const u of L2D.ui) if (hit(b, u, -3)) return false;
  for (const p of placed) if (hit(b, p, -1)) return false;
  for (const p of L2D.legendBoxes || []) if (hit(b, p, 0)) return false;
  return true;
}
// where the legend's list goes: free space, never on the page's own words
function placeLegend(G, w, h, phone, uiAll, fresh) {
  const el = G.el;
  if (G._dirty || L2D.dirty) {
    el.style.maxWidth = phone ? w - 32 + "px" : "";
    el.style.width = phone ? w - 32 + "px" : "";
    G._w = el.offsetWidth;
    G._h = el.offsetHeight;
    G._dirty = false;
    fresh = true;
  }
  if (!fresh && G._at) return G._at;
  const by = (k) => uiAll.filter((u) => u.kind === k);
  const bottomOf = (list) => list.reduce((a, u) => Math.max(a, u.b), 0);
  const topOf = (list, d) => list.reduce((a, u) => Math.min(a, u.t), d);
  const words = bottomOf(by("headline").concat(by("caption"), by("choice"), phone ? by("board").concat(by("screen")) : []));
  const top = bottomOf(by("top").concat(by("strip"), by("striplabel")));
  const noteTop = topOf(by("note"), h - 90), ctrlTop = topOf(by("controls"), h - 70);
  const g = phone ? 16 : 24;
  let cands;
  if (phone) cands = [[g, words + 10]];
  else {
    const all = { left: [g, words + 18], right: [w - g - G._w, top + 26], bottom: [w - g - G._w, ctrlTop - G._h - 18], low: [g, noteTop - G._h - 22] };
    cands = G.place !== "auto" && all[G.place] ? [all[G.place]] : [all.left, all.right, all.bottom, all.low];
  }
  let best = null;
  for (let i = 0; i < cands.length; i++) {
    const b = { l: cands[i][0], t: cands[i][1], r: cands[i][0] + G._w, b: cands[i][1] + G._h };
    let bad = 0;
    if (b.l < 0 || b.t < 0 || b.r > w || b.b > h) bad += 1e7;
    for (const u of L2D.ui) if (hit(b, u, 4)) bad += 1e6;
    for (const s of L2D.soft) {
      const ow = Math.min(b.r, s.r) - Math.max(b.l, s.l), oh = Math.min(b.b, s.b) - Math.max(b.t, s.t);
      if (ow > 0 && oh > 0) bad += ow * oh;
    }
    for (const p of L2D.pins) if (p._ax > b.l - 14 && p._ax < b.r + 14 && p._ay > b.t - 14 && p._ay < b.b + 14) bad += 4000;
    if (!best || bad < best.bad) best = { bad, b };
  }
  return (G._at = best.b);
}

// Called by the engine once per frame, after the camera has moved (90-boot.js).
//   st: { still, moving, dt, reduced }  still: a still picture (lay out from scratch, no easing);
//   moving: the camera or the step's animation is still going
kit._placeLabels = function (camera, scene, hideAll, st) {
  // page furniture first, so the labels are laid out around it in the same frame: the strip
  // ("the platform so far", 32-strip.js) follows the step, and the page panels take their places
  if (D.strip && D.strip.tick) D.strip.tick();
  if (D.map && D.map.tick) D.map.tick(); // the minimap follows the step's progress (34-map.js, D54)
  // a phone: the page's one rule (Deck.world.narrow: 760px wide or less)
  const w = window.innerWidth, h = window.innerHeight, phone = D.world && D.world.NARROW_MAX ? !!D.world.narrow : w <= 760;
  st = st || {};
  placePanels(camera, scene, hideAll, w, h, st);
  if (!L2D.list.length && !L2D.legends.length) {
    L2D.dirty = false;
    return;
  }
  const v = L2D.v || (L2D.v = new THREE.Vector3());
  const frame = ++L2D.frame;
  const attached = (obj) => visibleUpTo(obj, scene);

  // a legend's pins take the legend's own alpha and their row's
  for (const G of L2D.legends)
    for (const it of G.items) {
      it.pin.group = G;
      it.pin.alpha = it.alpha;
    }
  // 1. which labels are on show, their pin points and sizes
  const shown = [];
  for (const L of L2D.list) {
    let a = L.alpha;
    if (L.follow) a *= followAlpha(L.follow);
    if (L.group) a *= L.group.alpha;
    let show = !hideAll && a > 0.004 && attached(L.anchor);
    L._dropped = null;
    if (show) {
      L.anchor.getWorldPosition(v);
      v.project(camera);
      show = v.z > -1 && v.z < 1;
    }
    let px = 0, py = 0;
    if (show) {
      px = (v.x * 0.5 + 0.5) * w;
      py = (-v.y * 0.5 + 0.5) * h;
      // what it names is off the screen: no label (the audit lists the near misses)
      if (kit._layoutOn && L.collide && (px < 0 || px > w || py < 0 || py > h)) {
        show = false;
        if (px > -0.2 * w && px < 1.2 * w && py > -0.2 * h && py < 1.2 * h) L._dropped = "off-screen";
      }
    }
    if (!show) {
      hideLabel(L);
      continue;
    }
    const isNew = L._shown !== true;
    if (isNew) {
      L.el.style.display = "";
      L._shown = true;
      L._new = true;
    }
    if (L._dirty || L2D.dirty || isNew || st.still) {
      L._w = L.el.offsetWidth;
      L._h = L.el.offsetHeight;
      L._dirty = false;
    }
    L._ax = px;
    L._ay = py;
    L._a = a;
    L._hx = px + L.off[0] + (L.tx / 100) * L._w;
    L._hy = py + L.off[1] + (L.ty / 100) * L._h;
    shown.push(L);
  }
  // legends: on show when their pins' parent is
  const legends = [];
  for (const G of L2D.legends) {
    const on = !hideAll && G.alpha > 0.004 && (G.parent ? attached(G.parent) : G.items.some((it) => it.pin._shown));
    for (const it of G.items) {
      const o = it.alpha >= 0.995 ? "" : Math.max(0, it.alpha).toFixed(3);
      if (it._o !== o) it.li.style.opacity = it._o = o;
    }
    if (!on) {
      if (G._shown !== false) {
        G.el.style.display = "none";
        G._shown = false;
        G._at = null;
      }
      continue;
    }
    if (G._shown !== true) {
      G.el.style.display = "";
      G._shown = true;
      G._dirty = true;
    }
    legends.push(G);
  }

  // 2. the layout: only when something needs a place
  const active = kit._layoutOn ? shown.filter((L) => L.collide) : [];
  if (st.moving) L2D.calm = 0;
  else {
    const was = L2D.calm;
    L2D.calm += st.dt || 0.016;
    if (was < 0.5 && L2D.calm >= 0.5) L2D.fresh = true; // things have come to rest: settle once, from scratch
  }
  const fresh = st.still || L2D.fresh || L2D.dirty;
  L2D.pins = active;
  if (active.length || legends.length) {
    if (fresh || frame - L2D.uiAt > 20) {
      const all = D.ui && D.ui.rects ? D.ui.rects() : [];
      L2D.uiAll = all;
      L2D.ui = [];
      for (const u of all) if (u.kind !== "panel" && u.kind !== "callout") for (const ln of u.lines) L2D.ui.push(ln);
      L2D.uiAt = frame;
    }
    const need = fresh || active.some((L) => !L._slot) || legends.some((G) => !G._at);
    if (need && (fresh || frame - L2D.softAt > 8)) {
      L2D.soft = kit._lettering(camera, scene).filter((t) => !t.floor && !t.decor);
      // the cards that lettering is written on (each once)
      const seen = new Map();
      for (const t of L2D.soft) if (t.cardBox && !seen.has(t.card)) seen.set(t.card, { id: t.card, l: t.cardBox.l, t: t.cardBox.t, r: t.cardBox.r, b: t.cardBox.b, area: (t.cardBox.r - t.cardBox.l) * (t.cardBox.b - t.cardBox.t), texts: [] });
      for (const t of L2D.soft) if (seen.has(t.card)) seen.get(t.card).texts.push(t.id);
      L2D.cards = [...seen.values()];
      // the people and the creature (kit.figure): a label keeps off a figure that is not its own
      L2D.figs = FIGURES.length ? kit._figures(camera, scene) : [];
      L2D.softAt = frame;
    }
    // legends first: the labels then keep clear of them
    L2D.legendBoxes = [];
    for (const G of legends) L2D.legendBoxes.push(placeLegend(G, w, h, phone, L2D.uiAll || [], fresh));
    // what each label may cover
    for (const L of active) {
      // worked out again whenever the layout starts from scratch: what a label may cover changes with
      // the step (its covers, the cards on show), and a set kept from an earlier step would make the
      // same step lay out differently depending on where it was reached from
      if (L._mine && !fresh) continue;
      L._fig = figureOf(L.anchor);
      L._mine = new Set();
      const p = L.anchor.parent;
      if (p && p.userData.isText) L._mine.add(p.id);
      if (L.follow && L.follow.userData.isText) L._mine.add(L.follow.id);
      for (const c of L.covers) if (c && c.traverse) c.traverse((ch) => (ch.userData.isText || ch.isMesh) && L._mine.add(ch.id));
    }
    // a label that stands for lettering may sit on that lettering's card
    for (const cd of L2D.cards) for (const L of active) if (L._mine.size && cd.texts.some((id) => L._mine.has(id))) L._mine.add(cd.id);
    const order = active.slice().sort((a, b) => b.priority - a.priority || a.id - b.id);
    const placed = [], later = [];
    // a. labels that keep the place they have
    if (!fresh)
      for (const L of order) {
        if (L._slot && !L._slot.out && !L._slot.stuck && stillGood(L, L._slot, placed, w, h)) placed.push(boxAt(L, L._slot));
        else if (L._slot && (L._slot.out || L._slot.stuck) && frame % 12) {
          // no room last time: look again a few times a second, not every frame
          if (L._slot.stuck) placed.push(boxAt(L, L._slot));
        } else later.push(L);
      }
    else for (const L of order) later.push(L);
    // b. each of the others takes its own best place if nobody has it; c. the rest fit around
    const wait = [];
    for (const L of later) {
      const c = findPlace(L, [], w, h, phone);
      if (c && !placed.some((p) => hit(boxAt(L, c), p, 3))) {
        L._slot = c;
        placed.push(boxAt(L, c));
      } else wait.push(L);
    }
    for (const L of wait) {
      const c = findPlace(L, placed, w, h, phone);
      if (c) {
        L._slot = c;
        placed.push(boxAt(L, c));
      } else if (phone || h < 500) L._slot = { dx: 0, dy: 0, out: true }; // no room on a phone (or a phone on its side): leave it out
      else {
        // no room: stay where the scene put it, inside the screen (the audit will say so)
        const dx = Math.max(4 - L._hx, Math.min(0, w - 4 - L._w - L._hx)), dy = Math.max(4 - L._hy, Math.min(0, h - 4 - L._h - L._hy));
        L._slot = { dx, dy, cost: 0, stuck: true };
        placed.push(boxAt(L, L._slot));
      }
    }
    L2D.fresh = false;
  }
  L2D.dirty = false;

  // 3. put everything where it belongs
  const k = st.still || st.reduced ? 1 : 1 - Math.exp(-(st.dt || 0.016) * 9);
  for (const L of shown) {
    const s = L._slot && kit._layoutOn && L.collide ? L._slot : null;
    if (s && s.out) {
      L._dropped = "no room";
      L.el.style.visibility = "hidden";
      L._hid = true;
      if (L._line && L._lineOn) {
        L._line.style.display = "none";
        L._lineOn = false;
      }
      continue;
    }
    if (L._hid) {
      L.el.style.visibility = "";
      L._hid = false;
      L._new = true;
    }
    const tx = s ? s.dx : 0, ty = s ? s.dy : 0;
    if (L._new || k >= 1 || L._cx == null) {
      L._cx = tx;
      L._cy = ty;
      L._new = false;
    } else {
      L._cx += (tx - L._cx) * k;
      L._cy += (ty - L._cy) * k;
      if (Math.abs(tx - L._cx) < 0.3) L._cx = tx;
      if (Math.abs(ty - L._cy) < 0.3) L._cy = ty;
    }
    const x = L._hx + L._cx, y = L._hy + L._cy;
    L._mx = L._cx;
    L._my = L._cy;
    L.el.style.transform = "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px)";
    const op = L._a >= 0.995 ? "" : L._a.toFixed(3);
    if (L._op !== op) L.el.style.opacity = L._op = op;
    // the leader: from the pin point to the nearest edge of the label, once it has moved off its point
    let lead = false;
    if (L.leader && (L.stem || Math.abs(L._cx) > 1 || Math.abs(L._cy) > 1)) {
      const nx = Math.max(x, Math.min(L._ax, x + L._w)), ny = Math.max(y, Math.min(L._ay, y + L._h));
      const len = Math.hypot(nx - L._ax, ny - L._ay);
      if (len > 7) {
        lead = true;
        if (!L._line) {
          L._line = document.createElement("i");
          L._line.className = "l2d-lead" + (L.leaderDot ? "" : " nodot");
          labelLayer().insertBefore(L._line, labelLayer().firstChild);
        }
        const ang = Math.atan2(ny - L._ay, nx - L._ax);
        L._line.style.display = "";
        L._lineOn = true;
        L._line.style.width = len.toFixed(1) + "px";
        L._line.style.transform = "translate(" + L._ax.toFixed(1) + "px," + L._ay.toFixed(1) + "px) rotate(" + ang.toFixed(4) + "rad)";
        L._line.style.opacity = (L._a * 0.85).toFixed(3);
      }
    }
    if (!lead && L._line && L._lineOn) {
      L._line.style.display = "none";
      L._lineOn = false;
    }
    L._lead = lead;
  }
  for (const G of legends) {
    const b = G._at;
    if (!b) continue;
    G.el.style.transform = "translate(" + b.l.toFixed(1) + "px," + b.t.toFixed(1) + "px)";
    const op = G.alpha >= 0.995 ? "" : G.alpha.toFixed(3);
    if (G._op !== op) G.el.style.opacity = G._op = op;
  }
};
// kit._labelRects(): every page label that is on screen now, for the audit:
// [{ id, text, l, t, r, b, ax, ay (its pin point), size (px), alpha, kind ("label" | "pin" |
// "legend"), attach: [ids of the 3D lettering it stands for or may cover], moved (px from where
// the scene put it), leader, priority, collide }], and kit._labelRects.dropped(): the labels the
// layout left out: [{ id, text, why: "no room" | "off-screen" }].
kit._labelRects = function () {
  const out = [];
  for (const L of L2D.list) {
    if (L._shown !== true || L._hid) continue;
    const b = L.el.getBoundingClientRect();
    if (b.width <= 0) continue;
    const attach = [];
    const p = L.anchor.parent;
    if (p && p.userData && p.userData.isText) attach.push(p.id);
    if (L.follow && L.follow.userData && L.follow.userData.isText) attach.push(L.follow.id);
    for (const c of L.covers || []) if (c && c.traverse) c.traverse((ch) => (ch.userData.isText || ch.isMesh) && attach.push(ch.id));
    out.push({
      id: L.id, text: L.el.textContent, l: b.left, t: b.top, r: b.right, b: b.bottom, ax: L._ax || 0, ay: L._ay || 0,
      size: parseFloat(L.el.style.fontSize) || 15, alpha: L._a == null ? 1 : L._a, kind: L.kind || "label", attach,
      moved: Math.round(Math.hypot(L._mx || 0, L._my || 0)), leader: !!L._lead, priority: L.priority || 0, collide: L.collide !== false,
      zone: L.zone || null, // a zone's name (22-zones.js): the audit does not count the subject zone's name as a label
      figure: figureOf(L.anchor), // the person or creature it is pinned to (kit.figure), or 0
    });
  }
  for (const G of L2D.legends) {
    if (G._shown !== true) continue;
    const b = G.el.getBoundingClientRect();
    out.push({ id: G.id, text: G.el.textContent, l: b.left, t: b.top, r: b.right, b: b.bottom, ax: b.left, ay: b.top, size: parseFloat(G.el.style.fontSize) || 15, alpha: G.alpha, kind: "legend", attach: [], moved: 0, leader: false, priority: 1000, collide: true });
  }
  return out;
};
kit._labelRects.dropped = () => L2D.list.filter((L) => L._dropped).map((L) => ({ id: L.id, text: L.el.textContent, why: L._dropped, priority: L.priority || 0 }));

// ---------------------------------------------------------------------------
// figure(object, kind): says that a 3D object is a person or the creature, so the page keeps its
// words off it: a page label never sits on a figure it does not belong to (the layout moves the
// label), and the audit reports a figure that stands under a screen, a panel or a label, or is
// cut by the screen's edge.
//   kind   "developer" | "teammate" | "creature" (any word; it is the name the audit prints)
// Call it once, where the figure is built. The same as setting object.userData.figure = kind,
// but the label layout only knows the figures registered here. A label pinned to the figure
// itself (its parent, or anything above it, is the figure) is the figure's own and may touch it.
// Returns the object.
// kit._figures() -> the figures drawn now: [{ id, kind, l, t, r, b (px), alpha }].
// ---------------------------------------------------------------------------
const FIGURES = [];
kit.figure = function (obj, kind) {
  if (!obj || !obj.isObject3D) return obj;
  obj.userData.figure = kind || "figure";
  if (!FIGURES.includes(obj)) FIGURES.push(obj);
  return obj;
};
const _fb = { box: null, tmp: null, v: null };
// the box on screen of what is really drawn of an object (visible meshes, lines and sprites)
function drawnBox(obj, camera, w, h) {
  const box = (_fb.box || (_fb.box = new THREE.Box3())).makeEmpty(), tmp = _fb.tmp || (_fb.tmp = new THREE.Box3()), v = _fb.v || (_fb.v = new THREE.Vector3());
  obj.updateWorldMatrix(true, true);
  const walk = (o) => {
    if (!o.visible) return;
    const g = o.geometry;
    if (g && (o.isMesh || o.isLine || o.isPoints || o.isSprite)) {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      if (mats.some((m) => m && m.visible !== false && !(m.transparent && m.opacity < 0.05))) {
        if (!g.boundingBox) g.computeBoundingBox();
        if (g.boundingBox && isFinite(g.boundingBox.min.x)) box.union(tmp.copy(g.boundingBox).applyMatrix4(o.matrixWorld));
      }
    }
    for (const c of o.children) walk(c);
  };
  walk(obj);
  if (box.isEmpty()) return null;
  let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
  for (let i = 0; i < 8; i++) {
    v.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).project(camera);
    if (v.z > 1) return null;
    const x = (v.x * 0.5 + 0.5) * w, y = (-v.y * 0.5 + 0.5) * h;
    l = Math.min(l, x);
    r = Math.max(r, x);
    t = Math.min(t, y);
    b = Math.max(b, y);
  }
  return { l, t, r, b };
}
kit._figures = function (camera, scene) {
  const W = D.world;
  camera = camera || (W && W.camera);
  scene = scene || (W && W.scene);
  if (!camera || !scene) return [];
  const w = window.innerWidth, h = window.innerHeight, out = [];
  for (const obj of FIGURES) {
    if (!visibleUpTo(obj, scene)) continue;
    const a = followAlpha(obj);
    if (a < 0.15) continue;
    const b = drawnBox(obj, camera, w, h);
    if (!b || b.r < 0 || b.l > w || b.b < 0 || b.t > h) continue;
    out.push({ id: obj.id, kind: obj.userData.figure, l: b.l, t: b.t, r: b.r, b: b.b, alpha: a });
  }
  return out;
};
// the figure a label belongs to (its anchor hangs under it), or 0
const figureOf = (obj) => {
  for (let o = obj; o; o = o.parent) if (o.userData && o.userData.figure) return o.id;
  return 0;
};

// how far kit.fade has an object faded in (0..1), from its first material
function followAlpha(obj) {
  if (!obj.visible) return 0;
  let m = null;
  obj.traverse((ch) => {
    if (!m && ch.material) m = Array.isArray(ch.material) ? ch.material[0] : ch.material;
  });
  if (!m || m.userData.baseOpacity == null) return 1;
  return m.userData.baseOpacity > 0 ? Math.min(1, m.opacity / m.userData.baseOpacity) : 1;
}
// mirror(text3d, options): puts a page label (label2d, 14px+) on a small lettered 3D text and
// hides the lettering itself, so it reads on any screen. The label follows the text: where it
// is, whether it is shown, and its kit.fade. Options as label2d (text defaults to the 3D text's).
kit.mirror = function (t, str, o) {
  o = Object.assign({ parent: t, at: [0, 0, 0], follow: t, size: 15 }, o || {});
  t.traverse((ch) => {
    if (ch.material) (Array.isArray(ch.material) ? ch.material : [ch.material]).forEach((m) => (m.visible = false));
  });
  t.userData.label = kit.label2d(str, o);
  return t.userData.label;
};

// ---------------------------------------------------------------------------
// Measuring what is on screen (for the label layout and for tools/audit.mjs).
//
// kit._lettering(camera, scene, { occlusion }) -> every piece of 3D lettering (kit.text) that
// is drawn now: [{ id, text, l, t, r, b (its box on screen, px), px (how tall one line of its
// letters is on screen), rows, alpha, card (id of the slab it is written on, or its own id),
// floor (the floor's own stop names), decor, occ (0..1: how much of it sits behind something;
// only with occlusion: true), obj }].
// Left out: lettering that is hidden or faded under 15%, faces away, is behind the camera or
// wholly off screen, pictures (kit.svgPlane), and lettering replaced by a page label (kit.mirror).
// Mark lettering that is only texture, never meant to be read, with userData.decor = true.
// ---------------------------------------------------------------------------
const MEAS = {};
function shownMaterial(o) {
  const m = Array.isArray(o.material) ? o.material[0] : o.material;
  if (!m || m.visible === false) return 0;
  return m.transparent || m.opacity < 1 ? m.opacity : 1;
}
// the screen box (px) of an object's own geometry; null when any corner is behind the camera
function screenBox(o, camera, w, h) {
  const g = o.geometry;
  if (!g) return null;
  if (!g.boundingBox) g.computeBoundingBox();
  const bb = g.boundingBox, v = MEAS.v || (MEAS.v = new THREE.Vector3());
  let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
  for (let i = 0; i < 8; i++) {
    v.set(i & 1 ? bb.max.x : bb.min.x, i & 2 ? bb.max.y : bb.min.y, i & 4 ? bb.max.z : bb.min.z).applyMatrix4(o.matrixWorld).project(camera);
    if (v.z > 1 || v.z < -1) return null;
    const x = (v.x * 0.5 + 0.5) * w, y = (-v.y * 0.5 + 0.5) * h;
    if (x < l) l = x;
    if (x > r) r = x;
    if (y < t) t = y;
    if (y > b) b = y;
    if (bb.max.z === bb.min.z && i === 3) break; // a flat plane has four corners
  }
  return { l, t, r, b };
}
kit._lettering = function (camera, scene, opt) {
  opt = opt || {};
  const out = [];
  if (!camera || !scene) return out;
  const w = window.innerWidth, h = window.innerHeight;
  const marks = D.world && D.world.marks;
  const texts = [], solids = [];
  const walk = (o, floor, decor) => {
    if (!o.visible) return;
    if (o === marks) floor = true;
    if (o.userData.decor) decor = true;
    if (o.userData.isText) {
      if (!o.userData.isPicture && o.userData.str != null) texts.push([o, floor, decor]);
    } else if (opt.occlusion && o.isMesh && !o.isSprite && !o.userData.isOutline && o.geometry) {
      const a = shownMaterial(o);
      if (a >= 0.6) solids.push(o);
    }
    for (const c of o.children) walk(c, floor, decor);
  };
  scene.updateMatrixWorld();
  walk(scene, false, false);
  const c = MEAS.c || (MEAS.c = new THREE.Vector3()), n = MEAS.n || (MEAS.n = new THREE.Vector3()), u = MEAS.u || (MEAS.u = new THREE.Vector3());
  const camPos = camera.getWorldPosition(MEAS.cp || (MEAS.cp = new THREE.Vector3()));
  const ray = opt.occlusion ? MEAS.ray || (MEAS.ray = new THREE.Raycaster()) : null;
  for (const [o, floor, decor] of texts) {
    const alpha = shownMaterial(o);
    if (alpha < 0.15) continue;
    const box = screenBox(o, camera, w, h);
    if (!box || box.r < 0 || box.l > w || box.b < 0 || box.t > h) continue;
    const g = o.geometry, bb = g.boundingBox;
    c.set((bb.min.x + bb.max.x) / 2, (bb.min.y + bb.max.y) / 2, 0).applyMatrix4(o.matrixWorld);
    // a one-sided plane seen from behind is not drawn
    const mat = Array.isArray(o.material) ? o.material[0] : o.material;
    if (mat.side === THREE.FrontSide) {
      n.set(0, 0, 1).transformDirection(o.matrixWorld);
      if (n.dot(u.copy(camPos).sub(c)) <= 0) continue;
    }
    // how tall one line of letters is on screen: the letter height, taken up the plane, in px
    const em = o.userData.em || o.userData.h || 0.2;
    u.set((bb.min.x + bb.max.x) / 2, (bb.min.y + bb.max.y) / 2 + em, 0).applyMatrix4(o.matrixWorld).project(camera);
    const ux = (u.x * 0.5 + 0.5) * w, uy = (-u.y * 0.5 + 0.5) * h;
    u.copy(c).project(camera);
    const cx = (u.x * 0.5 + 0.5) * w, cy = (-u.y * 0.5 + 0.5) * h;
    const px = Math.hypot(ux - cx, uy - cy);
    // the letters themselves: the plane without its empty margin (so a chip's padding does not count)
    const ins = Math.min(((o.userData.inset || 0) / em) * px, (box.r - box.l) * 0.3, (box.b - box.t) * 0.3);
    const item = { id: o.id, text: o.userData.str, l: box.l + ins, t: box.t + ins, r: box.r - ins, b: box.b - ins, px, rows: o.userData.rows || 1, alpha, card: o.id, floor, decor, occ: 0, obj: o };
    // the slab it is written on: the nearest mesh beside it (or beside a group above it) whose
    // box on screen holds the lettering's middle
    let up = o.parent, best = null, bestArea = Infinity;
    for (let lvl = 0; up && lvl < 3 && !best; lvl++, up = up.parent) {
      for (const sib of up.children) {
        if (!sib.isMesh || sib.userData.isText || sib.userData.isOutline || sib.userData.pad || !sib.visible || shownMaterial(sib) < 0.15) continue;
        const sb = screenBox(sib, camera, w, h);
        if (!sb || cx < sb.l || cx > sb.r || cy < sb.t || cy > sb.b) continue;
        const area = (sb.r - sb.l) * (sb.b - sb.t);
        if (area > w * h * 0.35) continue; // a floor plate, not a card
        if (area < bestArea) {
          bestArea = area;
          best = sib;
          item.cardBox = sb;
        }
      }
    }
    if (best) item.card = best.id;
    if (ray) {
      // behind something solid? five points of the lettering, each tested with a ray
      const dist0 = camPos.distanceTo(c);
      let blocked = 0, tried = 0;
      for (const [fx, fy] of [[0.5, 0.5], [0.2, 0.5], [0.8, 0.5], [0.5, 0.25], [0.5, 0.75]]) {
        u.set(bb.min.x + (bb.max.x - bb.min.x) * fx, bb.min.y + (bb.max.y - bb.min.y) * fy, 0).applyMatrix4(o.matrixWorld);
        const d = camPos.distanceTo(u);
        ray.set(camPos, u.sub(camPos).normalize());
        ray.near = 0.05;
        ray.far = d - Math.max(0.04, dist0 * 0.004);
        tried++;
        let hit = false;
        try {
          hit = ray.intersectObjects(solids, false).length > 0;
        } catch (e) {}
        if (hit) blocked++;
      }
      item.occ = tried ? blocked / tried : 0;
    }
    out.push(item);
  }
  return out;
};

// ---------------------------------------------------------------------------
// travel(points, options): a dot with a soft glow that moves along a line through
// [x, y, z] points. Use it to show something going somewhere: a read coming up through the
// provider, a write going down through it. The scene says where the dot is, every frame:
//   const dot = kit.travel([[9.6, 0.6, 0.75], [9.6, 3.4, 0.75]], { color: kit.C.write });
//   group.add(dot);
//   ... in update(): dot.userData.go(U.inOut(U.seq(p, 0.2, 0.8)), 1);   // go(progress 0..1, alpha 0..1)
//   color  token or hex (default kit.C.read);  size: the dot's radius (default 0.13)
//   glow   the glow's width as a multiple of the dot (default 7)
//   trail  how many fading dots follow it (default 3; 0 = none)
//   over   true (default): drawn over posts and shelves, so nothing hides it
// Do not kit.fade() it: go(p, 0) hides it.
// ---------------------------------------------------------------------------
let glowTex = null;
function glowTexture() {
  if (glowTex) return glowTex;
  const n = 128, cv = document.createElement("canvas");
  cv.width = cv.height = n;
  const c = cv.getContext("2d");
  const g = c.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.22, "rgba(255,255,255,0.55)");
  g.addColorStop(0.55, "rgba(255,255,255,0.14)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  c.fillStyle = g;
  c.fillRect(0, 0, n, n);
  glowTex = new THREE.CanvasTexture(cv);
  glowTex.colorSpace = THREE.SRGBColorSpace;
  return glowTex;
}
kit.travel = function (points, o) {
  o = o || {};
  const color = o.color || kit.C.read;
  const r = o.size || 0.13;
  const over = o.over !== false;
  const pts = points.map((p) => (p.isVector3 ? p.clone() : new THREE.Vector3(p[0], p[1], p[2])));
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1]));
  const total = cum[cum.length - 1] || 1;
  const pointAt = (t, out) => {
    const d = Math.max(0, Math.min(1, t)) * total;
    let i = 1;
    while (i < cum.length - 1 && cum[i] < d) i++;
    const seg = cum[i] - cum[i - 1] || 1;
    return out.copy(pts[i - 1]).lerp(pts[Math.min(i, pts.length - 1)], (d - cum[i - 1]) / seg);
  };
  const g = new THREE.Group();
  const make = (k) => {
    const part = new THREE.Group();
    const dot = new THREE.Mesh(new THREE.SphereGeometry(r * k, 18, 12), kit.flat(color, { transparent: true, depthTest: !over }));
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glowTexture(), color: kit.color(color), transparent: true, depthWrite: false, depthTest: !over, blending: THREE.AdditiveBlending, toneMapped: false })
    );
    glow.scale.setScalar(r * k * (o.glow || 7));
    part.add(glow, dot);
    part.renderOrder = over ? 7 : 3;
    dot.renderOrder = glow.renderOrder = part.renderOrder;
    g.add(part);
    return { part, dot, glow };
  };
  const head = make(1);
  const trail = [];
  for (let i = 0; i < (o.trail == null ? 3 : o.trail); i++) trail.push(make(0.72 - i * 0.14));
  const tmp = new THREE.Vector3();
  const gap = Math.min(0.06, (r * 2.2) / total);
  g.userData.go = function (p, a) {
    a = a == null ? 1 : Math.max(0, Math.min(1, a));
    g.visible = a > 0.004;
    if (!g.visible) return g;
    const put = (it, t, k) => {
      it.part.visible = t >= 0;
      if (!it.part.visible) return;
      pointAt(t, tmp);
      it.part.position.copy(tmp);
      it.dot.material.opacity = a * k;
      it.glow.material.opacity = a * k * 0.85;
    };
    put(head, p, 1);
    trail.forEach((it, i) => put(it, p > 0 && p < 1 ? p - gap * (i + 1) : -1, 0.55 - i * 0.15));
    return g;
  };
  g.userData.pointAt = (t) => pointAt(t, new THREE.Vector3()).toArray();
  g.userData.go(0, 0);
  return g;
};
