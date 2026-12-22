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

  // The original monitor's transform still anchors the enlarged code window.
  // The opening console has its own display because the map is out of shot.
  function consoleDetails(g, monitor, sx, mh) {
    const b = Deck.miniature(), metal = 0x445670, dark = 0x152338, glass = 0x0a152a;
    const edge = 0x7796af, light = 0x77eee6, warm = 0xf9bd6c;
    const x = -0.325*sx;
    b.box(x,1.045,0,3.16,0.11,1.32,metal);
    b.box(x,1.102,0,3.09,0.023,1.265,0x304061);
    b.box(x,0.97,0.475,3.06,0.142,0.296,dark);
    b.box(x,1.052,0.666,3.14,0.024,0.021,edge);
    b.box(x,0.537,0.313,2.96,0.93,0.44,glass);
    for (let i = 0; i < 3; i++) {
      const xx = x + (i-1)*0.969;
      b.box(xx,0.535,0.553,0.941,0.809,0.072,metal);
      b.box(xx,0.525,0.595,0.898,0.747,0.032,dark);
      for (let k = 0; k < 6; k++) b.box(xx,0.282+0.058*k,0.617,0.7,0.026,0.025,glass);
      b.box(xx,0.763,0.622,0.614,0.11,0.051,glass);
      for (let k=0;k<7;k++) b.box(xx-0.23+k*0.078,0.765,0.654,0.049,0.036,0.01,k===i ? warm : k%2 ? edge : light,0,true);
    }
    for (let i = 0; i < 2; i++) {
      const xx = x+(i-0.5)*3.01;
      b.box(xx,0.51,0,0.116,1,1.19,metal);
      b.box(xx,0.5,0.617,0.069,0.98,0.06,edge);
      b.box(xx,0.965,0.663,0.082,0.039,0.026,warm,0,true);
    }
    // Keycaps, channel faders, three rotary knobs and a steel travel mug.
    b.box(-0.964*sx,1.13,-0.337,1.25,0.042,0.415,glass);
    for (let i=0;i<14;i++) for (let j=0;j<4;j++) {
      b.box(-0.964*sx + (i-6.5)*0.084,1.169,-0.48+j*0.091,0.072,0.033,0.074,i===13?light:i<2?metal:edge);
    }
    b.box(-0.791*sx,1.13,0.257,1.787,0.041,0.449,dark);
    for (let i=0;i<10;i++) {
      const xx = sx*(-1.59 + i*0.117);
      b.box(xx,1.155,0.254,0.018,0.012,0.36,glass);
      b.box(xx,1.178,0.16+0.042*(i%5),0.084,0.044,0.07,i===4?warm:edge);
    }
    for (let i=0;i<3;i++) {
      const xx=sx*(-0.323+0.144*i);
      b.rod([xx,1.142,0.28],[xx,1.231,0.28],0.061,metal,0.059);
      b.rod([xx,1.228,0.28],[xx,1.24,0.28],0.049,light,0.049,true);
    }
    const mug = sx*0.964;
    b.rod([mug,1.112,0.362],[mug,1.405,0.362],0.085,0xb2674d,0.107, false,16);
    b.rod([mug,1.39,0.362],[mug,1.436,0.362],0.113,glass,0.107,false,16);
    b.rod([mug,1.212,0.362],[mug,1.29,0.362],0.097,0xffddb3,0.102,false,16);
    b.mesh(g,"Signal console");
    const frame = Deck.miniature();
    frame.box(0,0.1,-0.045,0.124,0.204,0.096,metal);
    frame.box(0,0.046,-0.02,0.53,0.058,0.32,metal);
    frame.box(0,mh,0,1.57,1.021,0.101,metal);
    frame.box(0,mh,0.038,1.53,0.98,0.052,glass);
    frame.box(0,mh+0.507,0,1.54,0.025,0.108,edge);
    frame.box(0,mh-0.477,0.068,0.33,0.009,0.005,edge);
    frame.box(0.668,mh-0.474,0.067,0.05,0.014,0.01,light,0,true);
    frame.mesh(monitor,"Monitor housing");
    const canvas = document.createElement("canvas");
    canvas.width=640; canvas.height=384;
    const ctx = canvas.getContext("2d"), tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace=THREE.SRGBColorSpace;
    const material = new THREE.MeshBasicMaterial({map:tex,toneMapped:false});
    const display = new THREE.Mesh(new THREE.PlaneGeometry(1.447,0.868),material);
    display.position.set(0,mh,0.069);
    monitor.add(display);
    let last="";
    return st => {
      const intro = Deck.current()?.id === "mission";
      const key = [intro,st.lit,Math.round(st.bars*3),Math.round(st.typed*4)].join("-");
      if (key===last) return;
      last=key;
      ctx.fillStyle="#071629"; ctx.fillRect(0,0,640,384);
      ctx.fillStyle="#16354a"; ctx.fillRect(0,0,640,76);
      ctx.font="bold 36px system-ui"; ctx.fillStyle="#c2dbe8"; ctx.fillText(intro?"SQL warehouse":"Platform",30,52);
      if (intro) {
        ctx.font="600 48px monospace"; ctx.fillStyle="white"; ctx.fillText("dev-shared",32,156);
        ctx.fillStyle="#5de9cb"; ctx.beginPath(); ctx.arc(51,219,13,0,Math.PI*2);ctx.fill();
        ctx.font="bold 42px system-ui";ctx.fillText("Running",84,234);
        for (let i=0;i<27;i++) {
          ctx.fillStyle=i<11 ? "#7ec8e9" : "#2a6980";
          ctx.fillRect(35+21*i,347,16,i<11?-40-40*Math.abs(Math.sin(i*1.71)):-10);
        }
      } else {
        for (let i=0;i<3;i++) {
          if (st.bars<=i) continue;
          ctx.fillStyle=i===2&&st.typed>0 ? "#9de2fc" : "#98b7d4";
          ctx.fillRect(i===0?44:84,124+i*76,[363,471,384][i]*Math.min(1,st.bars-i),24);
        }
      }
      material.color.setScalar(0.08+0.92*st.lit);
      tex.needsUpdate=true;
    };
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

    // Seated desk. Standing operators get the full console when seated by sit().
    const T = N.top;
    const darkParts = () => {
      const monitorParts = [
        { w: N.monW, h: N.monH, d: 0.06, at: [0, mh, 0], parent: monitor.matrix }, // the monitor: body, neck, foot
        { w: 0.1, h: N.monUp + 0.1, d: 0.05, at: [0, (N.monUp + 0.1) / 2, -0.05], parent: monitor.matrix },
        { w: 0.5, h: 0.03, d: 0.3, at: [0, 0.015, -0.03], parent: monitor.matrix },
      ];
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
    const body = new THREE.Mesh(boxes(darkParts()), k.mat(N.BODY, { roughness: 0.78 }));
    body.castShadow = true;
    body.receiveShadow = true;
    const edgeOpts = { color: "boneLight", thickness: 0.016, dash: 0, opacity: 0.55, angle: 40 };
    const edges = k.outline(body.geometry, edgeOpts);
    g.add(body, edges);
    let standing = false, personTop = 0, consolePaint = null;
    // the standing form: built once, the first time a standing person is put at the desk
    const toStanding = () => {
      if (standing) return;
      standing = true;
      g.remove(body, edges);
      monitor.remove(face, bars);
      body.geometry.dispose();
      edges.geometry?.dispose();
      consolePaint = consoleDetails(g,monitor,sx,mh);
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
      if (consolePaint) return consolePaint(st);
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
