// The desk: where a person works. A dark table, a keyboard, a chair and a monitor whose face
// shows three short bars (lines of a file). One for the developer, one for the teammate
// (design/ROUND8-GROUNDED.md, sections 2.4, 6 and 9.4; the API for scene writers is
// design/api/people.md).
//
// The desk is seen from the side: the chair at one end, then the keyboard, then the monitor.
// The person is a flat picture in profile (Deck.parts.developer, or Deck.parts.teammate with
// seated: true) and looks along the desk at the monitor; the monitor is turned towards the
// camera so its face can be read.
//
// Deck.parts.desk(kit, { side, turn }) -> {
//   group,             add to your scene; origin on the floor under the middle of the table. The
//                      camera stands on its +Z side. Move it; turn it by at most 0.3
//   side,              "left" (default): the chair at the left end, the person looks to the right.
//                      "right": the mirror image. Use "left" for the developer's desk at the left
//                      of the picture and "right" for the teammate's at the right: both look inwards
//   set({ lit, bars, typed }),   the monitor's face, every key optional:
//                      lit    0..1  the face is on (default 1)
//                      bars   0..3  how many of the three short bars show; a fraction fades the
//                             next one in (default 3)
//                      typed  0..1  the third bar is blue: the line you typed, not merged yet (default 0)
//   fade(a),           0..1, the whole desk (every frame, like kit.fade)
//   monitor,           the monitor (an Object3D), for scr.from(desk.monitor, desk.edge)
//   edge,              the two top corners of the monitor's face, in the monitor's own space
//   seat,              [x, y, z] in the group's PARENT space: where the person is (their origin)
//   sit(person),       puts a person there, looking at the monitor: person.group.position, and
//                      person.setFacing(...) when the person has one. Call it in build(), and again
//                      if you move the desk
//   at(name),          a point in the group's PARENT space: "screen" (the middle of the monitor's
//                      face: a dot leaves from here), "keys", "head" (just over the person's head:
//                      a label), "seat"
//   W, D, top,         2.3, 1.15, 1.1: the table's width, depth and the height of its top
// }
// Cost: 4 draw calls (the dark parts merged, their edge lines, the face, the three bars), about
// 2,000 triangles (nearly all of them the edge lines), no texture, no light.

Deck.parts = Deck.parts || {};

(function () {
  const kit = Deck.kit;
  const N = {
    W: 2.3, D: 1.15, top: 1.1, // the table
    seatX: -1.5, seatTop: 0.51, // the chair, on the left end (side "left")
    keysX: -0.6, // the keyboard's middle
    // the standing desk (the developer's, D20): he stands behind it at standX, standZ, facing the
    // camera; the top reaches out to standL at the chair's end; a wider keyboard at the back, a
    // little to his left of his middle (standKeysDX), where his two hands come down on it
    standX: -1.05, standZ: -0.74, standL: -1.8, standKeysW: 1.3, standKeysZ: -0.42, standKeysDX: 0.08,
    // the monitor: where it stands and how far its face is turned from the camera to the person.
    // Round 8 polish: 0.8 (46 degrees), so the face is about 44 degrees off the person's sightline
    // and they look at it, not at its edge, while a camera up to 20 degrees to the desk's right
    // still sees the face and its bars
    monX: 0.5, monZ: -0.1, monTurn: 0.8,
    monW: 1.5, monH: 0.95, monUp: 0.16, // its size (the spec's), and how far its lower edge is above the table
    FACE_OFF: "#100f18", FACE_ON: "#272438", BAR: "#8d88a4", BODY: "#1e1c2b",
  };
  // one geometry from several boxes, each { w, h, d, at: [x, y, z], ry }
  const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(1, 1, 1), tmpP = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  function boxes(list) {
    const pos = [], nor = [];
    for (const b of list) {
      const g = new THREE.BoxGeometry(b.w, b.h, b.d).toNonIndexed();
      tmpM.compose(tmpP.set(b.at[0], b.at[1], b.at[2]), tmpQ.setFromAxisAngle(Y, b.ry || 0), tmpS);
      if (b.parent) tmpM.premultiply(b.parent);
      g.applyMatrix4(tmpM);
      pos.push(...g.attributes.position.array);
      nor.push(...g.attributes.normal.array);
      g.dispose();
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    out.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    return out;
  }

  Deck.parts.desk = function (kit_, o) {
    const k = kit_ || kit;
    o = o || {};
    const sx = o.side === "right" ? -1 : 1; // mirror in X
    const g = new THREE.Group();
    g.userData.desk = sx < 0 ? "right" : "left";
    if (o.turn) g.rotation.y = o.turn;

    // the monitor's place: an empty object the face and the bars hang on, and scr.from() reads
    const monitor = new THREE.Object3D();
    monitor.name = "monitor";
    monitor.position.set(sx * N.monX, N.top, N.monZ);
    monitor.rotation.y = -sx * N.monTurn;
    monitor.updateMatrix();
    g.add(monitor);
    const mh = N.monUp + N.monH / 2; // the face's middle, above the table

    // every dark part, merged: the table, the keyboard, the chair (seated only), the monitor's
    // body and stand. Two forms: seated (the teammate's) and standing (the developer's, chosen when
    // desk.sit() is given a person with `standing`). Only what is under the monitor's face differs:
    // the monitor, its face, its edge and the table's top height are the same in both.
    const T = N.top;
    const darkParts = (standing) => {
      const monitorParts = [
        { w: N.monW, h: N.monH, d: 0.06, at: [0, mh, 0], parent: monitor.matrix }, // the monitor: body, neck, foot
        { w: 0.1, h: N.monUp + 0.1, d: 0.05, at: [0, (N.monUp + 0.1) / 2, -0.05], parent: monitor.matrix },
        { w: 0.5, h: 0.03, d: 0.3, at: [0, 0.015, -0.03], parent: monitor.matrix },
      ];
      if (standing) {
        // the standing desk: the same top, longer at the chair's end so both his hands are over
        // it; no chair; the keyboard at the back, in front of him (he stands behind the desk)
        const L0 = N.standL, mid = (L0 + N.W / 2) / 2, w = N.W / 2 - L0;
        return [
          { w, h: 0.07, d: N.D, at: [sx * mid, T - 0.035, 0] },
          { w: 0.07, h: T - 0.07, d: 0.07, at: [sx * (L0 + 0.25), (T - 0.07) / 2, 0] },
          { w: 0.07, h: T - 0.07, d: 0.07, at: [sx * 0.86, (T - 0.07) / 2, 0] },
          { w: 0.09, h: 0.05, d: 0.92, at: [sx * (L0 + 0.25), 0.025, 0] },
          { w: 0.09, h: 0.05, d: 0.92, at: [sx * 0.86, 0.025, 0] },
          { w: N.standKeysW, h: 0.035, d: 0.3, at: [sx * (N.standX + N.standKeysDX), T + 0.0175, N.standKeysZ] }, // the keyboard
        ].concat(monitorParts);
      }
      return [
        { w: N.W, h: 0.07, d: N.D, at: [0, T - 0.035, 0] }, // the top
        { w: 0.07, h: T - 0.07, d: 0.07, at: [sx * -0.42, (T - 0.07) / 2, 0] }, // two legs, each on a foot
        { w: 0.07, h: T - 0.07, d: 0.07, at: [sx * 0.86, (T - 0.07) / 2, 0] },
        { w: 0.09, h: 0.05, d: 0.92, at: [sx * -0.42, 0.025, 0] },
        { w: 0.09, h: 0.05, d: 0.92, at: [sx * 0.86, 0.025, 0] },
        { w: 0.72, h: 0.035, d: 0.3, at: [sx * N.keysX, T + 0.0175, 0.0] }, // the keyboard
        { w: 0.62, h: 0.07, d: 0.58, at: [sx * N.seatX, N.seatTop - 0.035, 0] }, // the chair: seat, back, post, base
        { w: 0.06, h: 0.74, d: 0.54, at: [sx * (N.seatX - 0.33), N.seatTop + 0.43, 0] },
        { w: 0.08, h: N.seatTop - 0.11, d: 0.08, at: [sx * N.seatX, (N.seatTop - 0.07 + 0.04) / 2, 0] },
        { w: 0.52, h: 0.04, d: 0.52, at: [sx * N.seatX, 0.02, 0] },
      ].concat(monitorParts);
    };
    const body = new THREE.Mesh(boxes(darkParts(false)), k.mat(N.BODY, { roughness: 0.78 }));
    body.castShadow = true;
    body.receiveShadow = true;
    const edgeOpts = { color: "boneLight", thickness: 0.016, dash: 0, opacity: 0.55, angle: 40 };
    let edges = k.outline(body.geometry, edgeOpts);
    g.add(body, edges);
    let standing = false, personTop = 0;
    // the standing form: built once, the first time a standing person is put at the desk
    const toStanding = () => {
      if (standing) return;
      standing = true;
      const old = body.geometry;
      body.geometry = boxes(darkParts(true));
      old.dispose();
      const e2 = k.outline(body.geometry, edgeOpts);
      e2.visible = edges.visible;
      g.remove(edges);
      if (edges.geometry) edges.geometry.dispose();
      g.add(e2);
      edges = e2;
    };

    // the monitor's face (unlit: a screen that is on stays on at night), and the three bars
    const faceMat = k.flat(N.FACE_ON);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(N.monW - 0.1, N.monH - 0.1), faceMat);
    face.position.set(0, mh, 0.0315);
    monitor.add(face);
    const BARS = [
      { w: 0.5, x: 0, y: 0.19 },
      { w: 0.86, x: 0.1, y: 0.03 },
      { w: 0.8, x: 0.1, y: -0.13 }, // the third: the line you typed
    ];
    const bars = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 0.085), k.flat("#ffffff"), 3);
    const m4 = new THREE.Matrix4();
    BARS.forEach((b, i) => {
      m4.makeScale(b.w, 1, 1);
      m4.setPosition(-0.56 + b.x + b.w / 2, mh + b.y, 0.034);
      bars.setMatrixAt(i, m4);
    });
    bars.frustumCulled = false;
    monitor.add(bars);

    const cOff = k.color(N.FACE_OFF), cOn = k.color(N.FACE_ON), cBar = k.color(N.BAR), cTyped = k.color(k.C.typed), c = new THREE.Color(), cf = new THREE.Color();
    const st = { lit: 1, bars: 3, typed: 0 };
    const paint = () => {
      const lit = st.lit < 0 ? 0 : st.lit > 1 ? 1 : st.lit;
      cf.copy(cOff).lerp(cOn, lit);
      faceMat.color.copy(cf);
      for (let i = 0; i < 3; i++) {
        const a = Math.max(0, Math.min(1, st.bars - i)) * lit;
        c.copy(cBar);
        if (i === 2) c.lerp(cTyped, st.typed < 0 ? 0 : st.typed > 1 ? 1 : st.typed);
        // a bar fades by taking the face's own colour: one draw call for the three, each its own strength
        c.lerpColors(cf, c, a);
        bars.setColorAt(i, c);
      }
      bars.instanceColor.needsUpdate = true;
    };
    paint();

    const out = new THREE.Vector3();
    const toParent = (x, y, z) => {
      g.updateMatrix();
      out.set(x, y, z).applyMatrix4(g.matrix);
      return [out.x, out.y, out.z];
    };
    const api = {
      group: g,
      side: sx < 0 ? "right" : "left",
      monitor,
      // the two top corners of the monitor's face, left then right as the camera sees them
      edge: [[-N.monW / 2, mh + N.monH / 2, 0.03], [N.monW / 2, mh + N.monH / 2, 0.03]],
      W: N.W, D: N.D, top: N.top,
      set(v) {
        if (v) {
          if (v.lit != null) st.lit = v.lit;
          if (v.bars != null) st.bars = v.bars;
          if (v.typed != null) st.typed = v.typed;
        }
        paint();
        return api;
      },
      fade(a) {
        k.fade(g, a);
        return api;
      },
      // where the person's origin goes: the chair, or (once a standing person is at the desk)
      // the floor behind the desk where they stand
      get seat() {
        return standing ? toParent(sx * N.standX, 0, N.standZ) : toParent(sx * N.seatX, 0, 0);
      },
      get standing() {
        return standing;
      },
      sit(person) {
        if (person.standing) {
          toStanding();
          personTop = person.top || 0;
        }
        const p = api.seat;
        person.group.position.set(p[0], p[1], p[2]);
        if (person.setFacing) person.setFacing(sx);
        return api;
      },
      at(name) {
        if (name === "seat") return api.seat;
        if (name === "keys") return standing ? toParent(sx * (N.standX + N.standKeysDX), N.top + 0.04, N.standKeysZ) : toParent(sx * N.keysX, N.top + 0.04, 0);
        if (name === "head") return standing ? toParent(sx * N.standX, Math.max(2.3, personTop * 1.24), N.standZ) : toParent(sx * (N.seatX + 0.02), 2.3, 0);
        if (name === "screen") {
          monitor.updateMatrix();
          out.set(0, mh, 0.04).applyMatrix4(monitor.matrix);
          return toParent(out.x, out.y, out.z);
        }
        throw new Error('Deck.parts.desk: at("' + name + '") is not a point. Use "screen", "keys", "head" or "seat"');
      },
    };
    return api;
  };
  Deck.parts.desk.dims = N;
})();
