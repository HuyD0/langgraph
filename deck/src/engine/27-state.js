// The state file as an object, and the thread that says "on record" (Round 8:
// design/ROUND8-GROUNDED.md sections 3.10, 9.3 and the replacement table). The API for scene
// writers is design/api/unit.md, section 5.
//
//   Deck.parts.stateCard(kit, opts)            one state file: an upright file card standing in
//                                              a shallow tray, with one bone bar per warehouse on
//                                              record. No lettering: its page label is "state file"
//   Deck.parts.container(kit, opts)            the storage container: one wider tray holding
//                                              several state cards (one per state file)
//   Deck.parts.recordThread(kit, from, to)     the teal thread from a unit's eyelet to its bar:
//                                              "this warehouse is in the state file". It goes
//                                              dashed amber when a plan finds a difference
//
// A metaphor is allowed here because state has no look of its own (ROUND8.md D12.3); it always
// stands next to the real thing: the state file's lines on a screen (Deck.screens.stateFile).
// Rules: every setter SETS an absolute value and is safe every frame; the card and its tray are
// 4 draw calls (card, tray, their line work, an earlier version when it shows); no light, no
// texture, no glow. Needs Deck.parts._lines from 24-warehouse.js.

const D = Deck, U = D.util, T = D.tokens;
D.parts = D.parts || {};
const c01 = U.clamp01;
const col = (c) => new THREE.Color(T[c] || c);
const mix = (a, b, k) => col(a).lerp(col(b), k);
const CARD0 = "#2b2941", TRAY0 = "#1f1d30";

// the numbers (scene units; a unit's body is 1.9 wide and 0.84 high)
const N = {
  CW: 1.1, CH: 1.4, CT: 0.05, fold: 0.24, // the card, and its folded top right corner
  TW: 1.7, TH: 0.12, TD: 0.7, sink: 0.05, // the tray, and how far up the tray's floor is
  row0: 0.44, rowGap: 0.24, barX0: -0.3, barX1: 0.38, dotX: -0.42, // rows, counted down from the top
  pitch: 1.4, // between two cards in a container
};
const cardGeo = (() => {
  let g = null;
  return () => {
    if (g) return g;
    const w = N.CW / 2, h = N.CH, c = N.fold, s = new THREE.Shape();
    s.moveTo(-w, 0);
    s.lineTo(w, 0);
    s.lineTo(w, h - c);
    s.lineTo(w - c, h);
    s.lineTo(-w, h);
    s.closePath();
    g = new THREE.ExtrudeGeometry(s, { depth: N.CT, bevelEnabled: false });
    g.translate(0, 0, -N.CT / 2);
    return g;
  };
})();

// ---------------------------------------------------------------------------
// Deck.parts.stateCard(kit, opts) -> st
//   opts   rows      how many bars the card has room for (default 2, at most 4): one per warehouse
//          versions  1: an earlier version can show behind the card (default 1; 0 for none)
//          tray      false: no tray of its own (it will stand in a Deck.parts.container)
//          scale     1
//   st.group             add it to your group. Origin on the ground under the middle of the tray;
//                        the card faces +Z
//   st.row(i).set(a)     0..1: bar i appearing (0 is the top bar). Bars start hidden
//   st.anchor(i)         [x, y, z] in the PARENT's space: the left end of bar i, where warehouse
//                        i's thread ends
//   st.lock(k)           0..1: the small lock mark, while a run writes the file
//   st.write(k)          0..1: the purple edge while a write lands
//   st.version(k)        0..1: a thinner copy slides out behind the card (the content before the
//                        write). With gone(1), version(1 -> 0) is that copy coming to the front
//   st.gone(k)           0..1: the card is gone (the file was deleted). The tray stays
//   st.at(name)          "name" | "top" | "front" | "lock" | "center": a point in the PARENT's space
//   st.label(text)       its page label under the tray (default "state file")
//   st.W, st.H           1.7 (the tray), 1.45
// ---------------------------------------------------------------------------
D.parts.stateCard = function (kit, o) {
  o = o || {};
  const nRows = Math.max(1, Math.min(4, o.rows == null ? 2 : o.rows));
  const hasTray = o.tray !== false, hasVer = (o.versions == null ? 1 : o.versions) > 0;
  const scale = o.scale > 0 ? o.scale : 1;
  const narrow = !!(D.world && D.world.narrow);
  const lw = (narrow ? 1.3 : 1) / Math.pow(Math.min(1, Math.max(0.35, scale)), 0.6);
  const g = new THREE.Group();
  g.name = "stateCard";
  const y0 = hasTray ? N.sink : 0; // the card's lower edge
  const fz = N.CT / 2 + 0.008;
  // (D86) o.colors { card, tray }: the district's own colours (Databricks on Azure: navy)
  const CARD = (o.colors && o.colors.card) || CARD0, TRAY = (o.colors && o.colors.tray) || TRAY0;
  const C = {
    edge: mix(CARD, "bone", 0.66), edgeT: mix(TRAY, "bone", 0.4), bar: mix(CARD, "bone", 0.82), title: mix(CARD, "bone", 0.36),
    track: col("track"), write: col("write"), lock: col("boneLight"), old: mix(CARD, "bone", 0.34),
  };

  const card = new THREE.Mesh(cardGeo(), kit.mat(CARD, { roughness: 0.86 }));
  card.position.y = y0;
  card.castShadow = card.receiveShadow = true;
  g.add(card);
  let tray = null;
  if (hasTray) {
    tray = new THREE.Mesh(new THREE.BoxGeometry(N.TW, N.TH, N.TD), kit.mat(TRAY, { roughness: 0.9 }));
    tray.position.y = N.TH / 2;
    tray.castShadow = tray.receiveShadow = true;
    g.add(tray);
  }
  let old = null;
  if (hasVer) {
    old = new THREE.Mesh(cardGeo(), kit.mat("#232136", { roughness: 0.9 }));
    old.scale.z = 0.5;
    old.visible = false;
    g.add(old);
  }

  // ---- the line work: one instanced mesh ----
  const LS = D.parts._lines(8 + 7 + 1 + nRows * 2 + 4 + 5);
  const I = {};
  const w = N.CW / 2, h = N.CH, c = N.fold, te = 0.019 * lw;
  I.tray = LS.n;
  if (hasTray) {
    const x = N.TW / 2, z = N.TD / 2, y = N.TH, tt = 0.016 * lw, ix = x - 0.07, iz = z - 0.07;
    for (const [a, b] of [[[-x, z], [x, z]], [[x, z], [x, -z]], [[x, -z], [-x, -z]], [[-x, -z], [-x, z]], [[-ix, iz], [ix, iz]], [[ix, iz], [ix, -iz]], [[ix, -iz], [-ix, -iz]], [[-ix, -iz], [-ix, iz]]])
      LS.add([a[0], y, a[1]], [b[0], y, b[1]], tt, C.edgeT);
  }
  // the card: its outline, the fold, a short dim bar where a file's first line is
  I.card = LS.n;
  const P2 = [[-w, 0], [w, 0], [w, h - c], [w - c, h], [-w, h]];
  for (let i = 0; i < 5; i++) LS.add([P2[i][0], y0 + P2[i][1], fz - 0.004], [P2[(i + 1) % 5][0], y0 + P2[(i + 1) % 5][1], fz - 0.004], te, C.edge);
  LS.add([w - c, y0 + h, fz], [w - c, y0 + h - c, fz], te * 0.8, C.edge);
  LS.add([w - c, y0 + h - c, fz], [w, y0 + h - c, fz], te * 0.8, C.edge);
  I.title = LS.add([N.dotX - 0.035, y0 + h - 0.2, fz], [-0.02, y0 + h - 0.2, fz], 0.05, C.title, 0.012, true);
  // rows: a teal dot (the thread's anchor) and a bone bar
  I.rows = LS.n;
  const rowY = (i) => y0 + h - N.row0 - i * N.rowGap;
  for (let i = 0; i < nRows; i++) {
    LS.add([N.dotX - 0.04, rowY(i), fz], [N.dotX + 0.04, rowY(i), fz], 0.08, C.track, 0.012, true);
    LS.add([N.barX0, rowY(i), fz], [N.barX1, rowY(i), fz], 0.07, C.bar, 0.012, true);
  }
  LS.show(I.rows, nRows * 2, false);
  // the lock: a small padlock, bottom right
  I.lock = LS.n;
  const LX = 0.3, LY = y0 + 0.2;
  LS.add([LX - 0.085, LY, fz], [LX + 0.085, LY, fz], 0.13, C.lock, 0.012, true);
  LS.add([LX - 0.05, LY + 0.06, fz], [LX - 0.05, LY + 0.15, fz], 0.026, C.lock, 0.012);
  LS.add([LX - 0.05, LY + 0.15, fz], [LX + 0.05, LY + 0.15, fz], 0.026, C.lock, 0.012);
  LS.add([LX + 0.05, LY + 0.15, fz], [LX + 0.05, LY + 0.06, fz], 0.026, C.lock, 0.012);
  LS.show(I.lock, 4, false);
  // the earlier version's outline (moves with it)
  I.old = LS.n;
  if (hasVer) {
    for (let i = 0; i < 5; i++) LS.add([0, 0, 0], [0, 0.01, 0], te * 0.8, C.old);
    LS.show(I.old, 5, false);
  }
  LS.flush();
  g.add(LS.mesh);
  g.scale.setScalar(scale);

  const rowA = new Float32Array(nRows).fill(0);
  const was = { lock: 0, write: -1, ver: -1, gone: 0, rows: "" };
  let gone = 0, nameLabel = null;
  const tmpC = new THREE.Color(), v3 = new THREE.Vector3();
  const rowApi = [];
  const paintRows = () => {
    const f = 1 - gone;
    for (let i = 0; i < nRows; i++) {
      const a = rowA[i] * f, on = a > 0.004;
      LS.show(I.rows + i * 2, 2, on);
      if (on) {
        // the dot pops in first, then the bar grows from the left
        LS.thick(I.rows + i * 2, 1, U.out(U.seq(a, 0, 0.4)) * f);
        const k = U.out(U.seq(a, 0.25, 1));
        LS.move(I.rows + i * 2 + 1, [N.barX0, rowY(i), fz], [N.barX0 + (N.barX1 - N.barX0) * Math.max(0.02, k), rowY(i), fz]);
        LS.thick(I.rows + i * 2 + 1, 1, f);
      }
    }
    LS.flush();
  };
  for (let i = 0; i < nRows; i++)
    rowApi.push({
      set(a) {
        a = c01(a);
        if (a !== rowA[i]) {
          rowA[i] = a;
          paintRows();
        }
        return rowApi[i];
      },
    });
  const POINTS = {
    name: [0, 0, (hasTray ? N.TD / 2 : N.CT) + 0.06],
    top: [0, y0 + h, 0],
    front: [0, hasTray ? N.TH : 0, hasTray ? N.TD / 2 : N.CT], // where a write arrives
    lock: [LX, LY + 0.05, fz],
    center: [0, y0 + h / 2, fz],
  };
  // a point of the card, in the space the scene put it in (through a container, if it is in one)
  const out = (p) => {
    g.updateMatrix();
    v3.set(p[0], p[1], p[2]).applyMatrix4(g.matrix);
    if (st._host && st._host !== g) {
      st._host.updateMatrix();
      v3.applyMatrix4(st._host.matrix);
    }
    return v3.toArray();
  };
  const st = {
    group: g, rows: nRows, W: N.TW, H: N.sink + N.CH, _host: null,
    row(i) {
      if (!rowApi[i]) throw new Error("Deck.parts.stateCard: no row " + i + " (it has " + nRows + ": 0 to " + (nRows - 1) + ")");
      return rowApi[i];
    },
    anchor(i) {
      if (i < 0 || i >= nRows) throw new Error("Deck.parts.stateCard: no row " + i + " (it has " + nRows + ": 0 to " + (nRows - 1) + ")");
      return out([N.dotX, rowY(i), fz + 0.01]);
    },
    at(name) {
      const p = POINTS[name];
      if (!p) throw new Error('Deck.parts.stateCard: at("' + name + '") is not a point. Use ' + Object.keys(POINTS).map((k) => '"' + k + '"').join(", "));
      return out(p);
    },
    label(text, lo) {
      if (nameLabel) return nameLabel;
      return (nameLabel = kit.label2d(text || "state file", Object.assign({ parent: g, at: POINTS.name, size: narrow ? 14 : 15, color: "fg", bg: "plate", valign: "top", offset: [0, 7], priority: 2 }, lo || {})));
    },
    lock(k) {
      k = c01(k) * (1 - gone);
      if (k !== was.lock) {
        was.lock = k;
        LS.show(I.lock, 4, k > 0.004).thick(I.lock, 4, U.out(k)).flush();
      }
      return st;
    },
    write(k) {
      k = c01(k);
      if (k !== was.write) {
        was.write = k;
        LS.color(I.card, 7, tmpC.copy(C.edge).lerp(C.write, k)).flush();
      }
      return st;
    },
    version(k) {
      if (!old) return st;
      k = c01(k);
      if (k !== was.ver) {
        was.ver = k;
        const e = U.inOut(k), dx = 0.11 * e, dy = y0 + 0.07 * e, dz = -0.02 - 0.13 * e;
        old.position.set(dx, dy, dz);
        kit.fade(old, k > 0.004 ? 1 : 0);
        LS.show(I.old, 5, k > 0.004);
        if (k > 0.004) for (let i = 0; i < 5; i++) LS.move(I.old + i, [dx + P2[i][0], dy + P2[i][1], dz + 0.014], [dx + P2[(i + 1) % 5][0], dy + P2[(i + 1) % 5][1], dz + 0.014]);
        LS.flush();
      }
      return st;
    },
    gone(k) {
      k = c01(k);
      if (k !== was.gone) {
        was.gone = gone = k;
        kit.fade(card, 1 - k);
        LS.thick(I.card, 8, 1 - k);
        paintRows();
      }
      return st;
    },
  };
  st.write(0);
  return st;
};
D.parts.stateCard.dims = N;

// ---------------------------------------------------------------------------
// Deck.parts.container(kit, { cards: [st1, st2], scale }) -> box
// The storage container: one shallow open tray holding one state card per state file, side by
// side. Build the cards with tray: false. Their anchor(i) and at(name) then give points in the
// space the CONTAINER's group is in, so threads can be built the same way.
//   box.group      add it to your group; origin on the ground under the middle of the tray
//   box.at(name)   "name" | "front" | "center": a point in the PARENT's space
//   box.label(text)   its page label under the tray;   box.W
// 2 draw calls of its own (the tray and its lines).
// ---------------------------------------------------------------------------
D.parts.container = function (kit, o) {
  o = o || {};
  const cards = o.cards || [];
  const scale = o.scale > 0 ? o.scale : 1;
  const narrow = !!(D.world && D.world.narrow);
  const lw = (narrow ? 1.3 : 1) / Math.pow(Math.min(1, Math.max(0.35, scale)), 0.6);
  const g = new THREE.Group();
  g.name = "container";
  const W = Math.max(1, cards.length) * N.pitch + 0.3;
  const TRAY = o.color || TRAY0; // (D86) o.color: the tray's colour
  const tray = new THREE.Mesh(new THREE.BoxGeometry(W, N.TH, N.TD), kit.mat(TRAY, { roughness: 0.9 }));
  tray.position.y = N.TH / 2;
  tray.castShadow = tray.receiveShadow = true;
  g.add(tray);
  const LS = D.parts._lines(8);
  const x = W / 2, z = N.TD / 2, y = N.TH, ix = x - 0.07, iz = z - 0.07, edge = mix(TRAY, "bone", 0.4);
  for (const [a, b] of [[[-x, z], [x, z]], [[x, z], [x, -z]], [[x, -z], [-x, -z]], [[-x, -z], [-x, z]], [[-ix, iz], [ix, iz]], [[ix, iz], [ix, -iz]], [[ix, -iz], [-ix, -iz]], [[-ix, -iz], [-ix, iz]]])
    LS.add([a[0], y, a[1]], [b[0], y, b[1]], 0.016 * lw, edge);
  LS.flush();
  g.add(LS.mesh);
  cards.forEach((st, i) => {
    st.group.position.set((i - (cards.length - 1) / 2) * N.pitch, N.sink, 0);
    st._host = g;
    g.add(st.group);
  });
  g.scale.setScalar(scale);
  const v3 = new THREE.Vector3();
  const POINTS = { name: [0, 0, N.TD / 2 + 0.06], front: [0, N.TH, N.TD / 2], center: [0, N.sink + N.CH / 2, 0] };
  let nameLabel = null;
  return {
    group: g, cards, W,
    at(name) {
      const p = POINTS[name];
      if (!p) throw new Error('Deck.parts.container: at("' + name + '") is not a point. Use "name", "front" or "center"');
      g.updateMatrix();
      return v3.set(p[0], p[1], p[2]).applyMatrix4(g.matrix).toArray();
    },
    label(text, lo) {
      if (nameLabel) return nameLabel;
      return (nameLabel = kit.label2d(text || "container", Object.assign({ parent: g, at: POINTS.name, size: narrow ? 14 : 15, color: "fg", bg: "plate", valign: "top", offset: [0, 7], priority: 2 }, lo || {})));
    },
  };
};

// ---------------------------------------------------------------------------
// Deck.parts.recordThread(kit, from, to, opts) -> th
// The thin teal thread "on record": from a unit's eyelet (w.at("eyelet")) to its bar on the
// state card (st.anchor(i)). Every point is in the space of the group you add th.group to.
//   opts   via        [[x, y, z], ...]: points it passes on the way. Give w.at("lead") (the front
//                     right corner of the unit's plinth): the thread then runs along the unit's
//                     side and straight over the ground to the card, in front of the other units
//          arch       how high it rises in the middle of its last, long stretch (default 0: a
//                     straight line). With no `via`, give an arch (0.6 or more) so that it passes
//                     over what stands between
//          scale      the unit's scale (w.scale), so the thread keeps the unit's line weight
//          thickness  default 0.02
//   th.group          add it to your group
//   th.set({ draw, differs, a })   every frame; every key optional
//                     draw     0..1: how much of it is drawn, from the unit to the card (default 1)
//                     differs  0..1: a plan found that what is really there differs from the
//                              record: the thread goes dashed and amber (default 0)
//                     a        0..1: the whole thread (default 1)
//   th.move(from, to, via)   new points (only if a unit or the card moves)
// 1 draw call.
// ---------------------------------------------------------------------------
D.parts.recordThread = function (kit, from, to, o) {
  o = o || {};
  const narrow = !!(D.world && D.world.narrow);
  const sc = o.scale > 0 ? o.scale : 1;
  const th = (o.thickness || 0.02) * (narrow ? 1.3 : 1) * Math.pow(Math.min(1, Math.max(0.35, sc)), 0.4); // the unit's own line weight
  const SEG = 28;
  const LS = D.parts._lines(SEG * 2);
  const teal = col("track"), amber = col("hint"), tmp = new THREE.Color();
  for (let i = 0; i < SEG; i++) LS.add([0, 0, 0], [0, 0.01, 0], th, teal);
  for (let i = 0; i < SEG; i++) LS.add([0, 0, 0], [0, 0.01, 0], th * 1.15, amber, null, true);
  // the way: straight stretches through `via`; the last stretch may rise in an arch
  const lay = (a, b, via) => {
    const pts = [a].concat(via || [], [b]);
    const len = [];
    let total = 0;
    for (let i = 1; i < pts.length; i++) {
      len.push(Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]));
      total += len[i - 1];
    }
    const arch = o.arch || 0, last = pts.length - 2;
    const at = (d) => {
      let i = 0;
      while (i < last && d > len[i]) d -= len[i++];
      const t = len[i] > 0 ? Math.min(1, d / len[i]) : 0, p = pts[i], q = pts[i + 1];
      return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t + (i === last ? Math.sin(Math.PI * t) * arch : 0), p[2] + (q[2] - p[2]) * t];
    };
    for (let i = 0; i < SEG; i++) {
      LS.move(i, at((i / SEG) * total), at(((i + 1) / SEG) * total));
      LS.move(SEG + i, at(((i + 0.22) / SEG) * total), at(((i + 0.78) / SEG) * total));
    }
    LS.flush();
  };
  lay(from, to, o.via);
  const g = new THREE.Group();
  g.name = "recordThread";
  g.add(LS.mesh);
  LS.mesh.userData.noFrame = true;
  const was = { key: "", tint: -1, a: -1 };
  const api = {
    group: g,
    set(v) {
      v = v || {};
      const draw = v.draw == null ? 1 : c01(v.draw), differs = c01(v.differs || 0), a = v.a == null ? 1 : c01(v.a);
      const n = Math.round(draw * SEG), dashed = differs >= 0.5;
      const key = n + (dashed ? "d" : "s");
      if (key !== was.key) {
        was.key = key;
        LS.show(0, n, !dashed).show(n, SEG - n, false);
        LS.show(SEG, n, dashed).show(SEG + n, SEG - n, false);
      }
      const tint = dashed ? 1 : Math.round(differs * 2 * 20) / 20;
      if (tint !== was.tint) {
        was.tint = tint;
        LS.color(0, SEG, tmp.copy(teal).lerp(amber, tint));
      }
      LS.flush();
      if (a !== was.a) kit.fade(g, (was.a = a));
      return api;
    },
    move(a, b, via) {
      lay(a, b, via);
      return api;
    },
  };
  api.set({});
  return api;
};
