// Small things the overview's story stands on the platform, beside what 22-zones.js draws
// (ROUND8-OVERVIEW 11.1 and 11.4; built for the shared place, src/scenes/05-place.js). Each is drawn
// in the deck's line style (a dark body, thin bone edges), unlit where it carries a meaning, and
// every setter SETS an absolute value, safe every frame. API for scene writers: design/api/world.md
// section 8 (and the shared place's own section in design/ROUND8-BUILDERS.md).
//
//   Deck.parts.plug(kit, { size })        the provider's plug mark, for a stack's front face
//                                         (docs.0, whole.0): where Terraform runs, the provider
//                                         that talks to one service
//       plug.group   add it at a pile's front face, facing +Z (origin: the middle of its back)
//       plug.set(a)  0..1 the whole mark;  plug.light(k) 0..1 brighter edges (the step is about it)
//   Deck.parts.plug(kit, { size, outline: true })  the same plug as edges only, no body: the
//                                         stand-in (the mock provider) the tests visit (job.3)
//   Deck.parts.slabs(kit, { n, w, d })    the workspace's other parts (the cluster policy, groups):
//       n low plain slabs, dim, unlabelled (whole.0). (Version 7: the shared place no longer
//       draws them; kept for the proof scene)
//       sl.group; sl.set(a)
//   Deck.parts.pullRequest(kit, { size })  (Version 7) a small pull request: an upright sheet with
//       GitHub's branch mark on its face, standing on a repo's branch line (job.8, job.6, rename.2,
//       end.0: "a small pull request lands on the config repo", "merges", "closes")
//       pr.group     origin on the ground under the middle of the sheet, its face towards +Z
//       pr.set(a)    0..1 the whole sheet;  pr.grey(k) 0..1 its rim and mark go grey (closed)
//       pr.top       [x, y, z] in its own space: the middle of its top edge (a label's point)

const D = Deck;
D.parts = D.parts || {};

const DARK = "#1b1a27";
const edgesOf = (kit, obj, op) => {
  const e = kit.outline(obj, { color: "bone", thickness: 0.014, dash: 0, opacity: op, angle: 20 });
  e.userData.isOutline = true;
  return e;
};

D.parts.plug = function (kit, o) {
  o = o || {};
  const s = o.size || 1;
  // outline: true draws the plug with a dashed rim (the mock provider, module.2: a stand-in that
  // answers like the real one and touches no cloud). Both are dark blocks with the deck's ink rim,
  // standing a little proud of the face they are on: white prongs read as notches cut in a pile
  const outline = !!o.outline;
  const g = new THREE.Group();
  g.name = outline ? "plug-outline" : "plug";
  const body = new THREE.Group();
  const proud = outline ? 0 : 0.06 * s;
  // the plug: a body, two prongs, a short cord out of the bottom
  const bw = 0.26 * s, bh = 0.17 * s, bd = 0.06 * s;
  const shell = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), kit.mat(DARK, { roughness: 0.9 }));
  shell.position.set(0, 0, bd / 2 + proud);
  body.add(shell);
  const prongs = [];
  for (const dx of [-0.055 * s, 0.055 * s]) {
    const geo = new THREE.BoxGeometry(0.035 * s, 0.07 * s, 0.035 * s);
    const p = new THREE.Mesh(geo, kit.mat(DARK, { roughness: 0.9 }));
    p.position.set(dx, bh / 2 + 0.035 * s, bd / 2 + proud);
    body.add(p);
    prongs.push(p);
  }
  const cord = new THREE.Mesh(new THREE.BoxGeometry(0.025 * s, 0.09 * s, 0.02 * s), kit.flat("bone", { transparent: true, opacity: 0.6 }));
  cord.position.set(0, -bh / 2 - 0.045 * s, bd / 2 + proud);
  if (!outline) body.add(cord);
  g.add(body);
  const edges = [];
  // the rim: solid ink for the real plug; dashed, like the deck's "not real" lines, for the mock
  const rim = (geo, at) => {
    const e = kit.outline(geo, { color: "bone", thickness: outline ? 0.014 : 0.012, dash: outline ? 0.035 : 0, gap: 0.025, opacity: 0.55, angle: 20 });
    e.userData.isOutline = true;
    e.position.copy(at);
    g.add(e);
    edges.push(e);
  };
  rim(shell.geometry, shell.position);
  for (const p of prongs) rim(p.geometry, p.position);
  if (outline) rim(cord.geometry, cord.position);
  let a = 1, k = 0;
  const apply = () => {
    kit.fade(g, a);
    if (a > 0.004) for (const e of edges) if (e.material) e.material.opacity = (0.45 + 0.5 * k) * a;
  };
  const api = {
    group: g,
    outline,
    set(v) {
      a = v < 0 ? 0 : v > 1 ? 1 : v || 0;
      apply();
      return api;
    },
    light(v) {
      k = v < 0 ? 0 : v > 1 ? 1 : v || 0;
      apply();
      return api;
    },
  };
  api.set(0);
  return api;
};

// (Version 8: Deck.parts.versionCards, the module repo's released versions, is gone with the
// module part of the story, ROUND8.md D34)

D.parts.slabs = function (kit, o) {
  o = o || {};
  const n = o.n || 2, w = o.w || 1.2, d = o.d || 0.8, gap = o.gap || 0.35;
  const g = new THREE.Group();
  g.name = "slabs";
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.12, d), kit.mat("#1f1c22", { roughness: 0.95 }));
    m.position.set((i - (n - 1) / 2) * (w + gap), 0.06, 0);
    g.add(m);
    const e = edgesOf(kit, m, 0.32);
    e.position.copy(m.position);
    g.add(e);
  }
  let a = 1;
  const api = {
    group: g,
    set(v) {
      a = v < 0 ? 0 : v > 1 ? 1 : v || 0;
      kit.fade(g, a);
      return api;
    },
  };
  api.set(0);
  return api;
};

// (Version 7) a small pull request, standing on a repo's branch line. Not lettered: its mark is
// GitHub's branch drawing (two dots on a line, one off to the side), so it reads as "a pull
// request" from far off; the place's label `pr` names it where a step needs words.
const PR_MARK = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><g fill="none" stroke="#eeedf4" stroke-width="1.5"><circle cx="4.5" cy="3.5" r="1.8"/><circle cx="4.5" cy="12.5" r="1.8"/><circle cx="11.5" cy="12.5" r="1.8"/><path d="M4.5 5.3v5.4M11.5 10.7V7.2c0-1.6-1-2.6-2.6-2.6H7.2"/><path d="M8.6 3.1L7 4.6l1.6 1.5"/></g></svg>';
D.parts.pullRequest = function (kit, o) {
  o = o || {};
  const s = o.size || 1;
  const g = new THREE.Group();
  g.name = "pull-request";
  const body = new THREE.Group();
  const W = 0.62 * s, H = 0.46 * s, T = 0.04 * s, lift = 0.03 * s;
  const geo = new THREE.BoxGeometry(W, H, T);
  const sheet = new THREE.Mesh(geo, kit.mat(DARK, { roughness: 0.9 }));
  sheet.position.set(0, lift + H / 2, 0);
  sheet.castShadow = true;
  body.add(sheet);
  const rim = kit.outline(geo, { color: "bone", thickness: 0.016 * s, dash: 0, opacity: 0.8, angle: 20 });
  rim.userData.isOutline = true;
  rim.position.copy(sheet.position);
  body.add(rim);
  const mark = kit.svgPlane(PR_MARK, { height: H * 0.62, px: 256 });
  mark.position.set(0, lift + H * 0.19, T / 2 + 0.004);
  body.add(mark);
  // leaning back a little, as a card propped on the page
  body.rotation.x = -0.22;
  g.add(body);
  const bone = kit.color("bone"), grey = kit.color("muted"), tmp = new THREE.Color();
  let a = 1, gk = 0;
  const apply = () => {
    kit.fade(g, a);
    if (a <= 0.004) return;
    const m = rim.material;
    if (m && m.color) m.color.copy(tmp.copy(bone).lerp(grey, gk));
    if (m) m.opacity = (0.8 - 0.4 * gk) * a;
    if (mark.material) mark.material.opacity = (1 - 0.65 * gk) * a;
  };
  const api = {
    group: g,
    top: [0, lift + H * Math.cos(0.22), -H * Math.sin(0.22)],
    set(v) {
      a = v < 0 ? 0 : v > 1 ? 1 : v || 0;
      apply();
      return api;
    },
    grey(v) {
      gk = v < 0 ? 0 : v > 1 ? 1 : v || 0;
      apply();
      return api;
    },
  };
  api.set(0);
  return api;
};
