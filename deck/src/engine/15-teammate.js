// The teammate: a second, plainer person. Confirm is never your own (the developer is you), so
// where a second person reviews, confirms or discards, the scene shows this figure. A flat,
// quiet silhouette in the floor's own materials: no glow, no face, no effects, so it never reads
// as the developer. The API for scene writers: design/api/people.md.
//
// Deck.parts.teammate(kit, { height, label, labelAt, seated, side }) -> {
//   group,             add to your scene; origin on the floor (standing: at the feet; seated: under
//                      the hip), faces +Z (the camera stands on that side)
//   figure,            the silhouette
//   tag,               its "teammate" tag: a page label (kit.label2d, 14px); null with label: false
//   badge, chip,       the green check, and its "Confirmed" page label (hidden until setConfirm)
//   fade(a),           0..1, the whole figure (call it every frame from update(), like kit.fade)
//   setConfirm(k),     0..1, the green check and "Confirmed" coming in
//   setFacing(dir),    seated only: 1 looks to +X, -1 to -X. desk.sit(mate) sets it
//   H, top,            the standing height asked for, and the top of the head as drawn
// }
// height defaults to 2.6: the developer's. label: false drops the tag; label: "author" changes
// its word. labelAt: [x, y, z] pins the tag elsewhere on the figure (its own space).
//
// seated: true (Round 8) draws the developer's own figure (Deck.parts.personSvg, 02-guide.js) with a
// bone edge instead of blue, SEATED and in profile, a forearm on the desk (Round 8 polish: one
// figure style for both people; the grey silhouette is only the fallback with no 02-guide.js), for
// the teammate's own desk: Deck.parts.desk(kit, { side: "right" }).sit(mate). Its
// head is as high as the seated developer's. Its tag sits over its head; the check and
// "Confirmed" stand behind its shoulder, on the side away from the monitor. side: "right"
// (default: it looks to -X) or "left" says which way it looks before desk.sit turns it.
// Without seated it is the standing figure of Round 7, unchanged: the tag on its chest.

Deck.parts = Deck.parts || {};
const D_ = Deck;

// The seated silhouette, in the developer's drawing units (a standing figure is 66.4 tall; x runs
// the way it looks, y up from the floor, the hip joint at (0, 17)). One outline: the back, the
// shoulders, an arm that rests on the desk, the thigh, the shin and the shoe; a round head above.
const TM_STAND = 66.4, TM_HEAD = [0.3, 49.3, 4.8];
function seatedShapes(u) {
  const b = new THREE.Shape();
  const P = (x, y) => [x * u, y * u];
  b.moveTo(...P(-5.6, 13.4));
  b.lineTo(...P(10.4, 13.4)); // under the thigh
  b.lineTo(...P(10.5, 0)); // down the shin, the shoe
  b.lineTo(...P(18.4, 0));
  b.lineTo(...P(18.4, 1.3));
  b.lineTo(...P(15.7, 3.3));
  b.lineTo(...P(15.9, 16.4)); // up to the knee
  b.quadraticCurveTo(...P(15.9, 20.5), ...P(11.6, 20.5));
  b.lineTo(...P(5.6, 20.4)); // the lap
  b.lineTo(...P(5.1, 26.9)); // the arm, out to the desk and back
  b.lineTo(...P(15.9, 29.0));
  b.quadraticCurveTo(...P(17.9, 29.5), ...P(17.5, 30.9));
  b.quadraticCurveTo(...P(17.2, 32.2), ...P(15.6, 32.0));
  b.lineTo(...P(6.6, 31.3));
  b.lineTo(...P(5.3, 36.6)); // the chest, the shoulders
  b.quadraticCurveTo(...P(4.6, 40.8), ...P(0.6, 40.8));
  b.lineTo(...P(-1.8, 40.8));
  b.quadraticCurveTo(...P(-5.9, 40.8), ...P(-6.0, 36.6));
  b.lineTo(...P(-6.1, 24)); // the back
  b.lineTo(...P(-5.6, 13.4));
  const h = new THREE.Shape();
  h.absarc(TM_HEAD[0] * u, TM_HEAD[1] * u, TM_HEAD[2] * u, 0, Math.PI * 2, false);
  return [b, h];
}

Deck.parts.teammate = function (kit, o) {
  o = o || {};
  const H = o.height || 2.6;
  const seated = !!o.seated, u = H / TM_STAND;
  const g = new THREE.Group();
  g.userData.person = "teammate";
  if (kit.figure) kit.figure(g, "teammate"); // the page keeps its words off it; the audit measures it

  let geo, top;
  const bw = H * 0.27, bh = H * 0.56;
  const depth = 0.07;
  if (seated) {
    geo = new THREE.ExtrudeGeometry(seatedShapes(u), { depth, bevelEnabled: false, curveSegments: 10 });
    top = (TM_HEAD[1] + TM_HEAD[2]) * u;
  } else {
    // one flat shape: rounded shoulders and body, a round head above, a small gap for the neck
    const body = new THREE.Shape();
    const r = H * 0.15;
    body.moveTo(-bw, 0);
    body.lineTo(bw, 0);
    body.lineTo(bw, bh - r);
    body.absarc(bw - r, bh - r, r, 0, Math.PI / 2, false);
    body.lineTo(-bw + r, bh);
    body.absarc(-bw + r, bh - r, r, Math.PI / 2, Math.PI, false);
    body.lineTo(-bw, 0);
    const headR = H * 0.135;
    const head = new THREE.Shape();
    head.absarc(0, bh + H * 0.045 + headR, headR, 0, Math.PI * 2, false);
    geo = new THREE.ExtrudeGeometry([body, head], { depth, bevelEnabled: false, curveSegments: 24 });
    top = bh + H * 0.045 + 2 * headR;
  }
  geo.translate(0, 0, -depth / 2);
  const fig = new THREE.Group();
  const PS = D_.parts.personSvg;
  if (seated && PS) {
    // Round 8 polish: the SAME figure as the developer (02-guide.js), its edge bone at 60%, in the
    // reading pose (leaning in, a forearm on the desk): one style for both people, no grey mannequin
    const VB = PS.VB, uu = H / PS.STAND;
    const pl = kit.svgPlane(PS("reading", PS.MATE), { height: VB[3] * uu, px: 512 });
    pl.position.set((VB[0] + VB[2] / 2) * uu, -(VB[1] + VB[3]) * uu + 0.012, 0);
    fig.add(pl);
    geo.dispose();
  } else {
    const figure = new THREE.Mesh(geo, kit.mat("#a29dba", { roughness: 0.9 }));
    figure.castShadow = true;
    figure.receiveShadow = true;
    // a thin pale rim so it reads against the dark floor
    const rim = kit.outline(geo, { color: "boneLight", thickness: 0.022, dash: 0, opacity: 0.55, angle: 40 });
    fig.add(figure, rim);
  }
  g.add(fig);

  // the tag and "Confirmed" are page labels (kit.label2d): 14px or more on any screen, so they
  // read on a phone (Round 7: the lettered 3D tag was about 6px there)
  let tag = null;
  if (o.label !== false) {
    // standing: on the chest (at the feet it sank into the shade under the narration and controls).
    // seated: over the head, as the developer's "you" (the chest is where the desk and the arm are)
    const at = o.labelAt || (seated ? [TM_HEAD[0] * u, top + 0.14, 0] : [0, bh * 0.5, 0.12]);
    tag = kit.label2d(o.label || "teammate", { parent: g, at, size: 14, color: "fg", bg: "plate", font: "body", valign: seated && !o.labelAt ? "bottom" : "middle" });
  }

  // "Confirmed": a green check, and the word as a page label next to it. Standing: beside the
  // head. Seated: behind the shoulder, the word on the side away from the figure
  const badge = new THREE.Group();
  const check = kit.check(seated ? 0.36 : 0.42);
  badge.add(check);
  g.add(badge);
  const mkChip = (align, dx) => kit.label2d("Confirmed", { parent: badge, at: [dx, 0, 0], size: 14, weight: 700, color: "pass", bg: "passBg", font: "body", align });
  // seated: one label for each way it can look (a page label's side is fixed when it is made)
  const chips = seated ? { "-1": mkChip("left", 0.28), "1": mkChip("right", -0.28) } : null;
  let facing = seated ? (o.side === "left" ? 1 : -1) : 1;
  const chipStanding = seated ? null : mkChip("left", 0.3);
  const place = () => {
    if (!seated) {
      badge.position.set(bw * 0.55, bh + H * 0.33, 0.08);
      return;
    }
    fig.scale.x = facing;
    badge.position.set(-facing * 10.2 * u, 43.5 * u, 0.08);
    if (tag && !o.labelAt) tag.at(facing * TM_HEAD[0] * u, top + 0.14, 0);
  };
  place();

  let alpha = 1, confirm = 0;
  const apply = () => {
    kit.fade(fig, alpha);
    if (tag) tag.set(alpha);
    kit.fade(badge, alpha * confirm);
    if (chips) {
      chips[String(facing)].set(alpha * confirm);
      chips[String(-facing)].set(0);
    } else chipStanding.set(alpha * confirm);
    badge.scale.setScalar(0.85 + 0.15 * confirm);
  };
  apply();
  const api = {
    group: g,
    figure: fig,
    tag,
    badge,
    get chip() {
      return chips ? chips[String(facing)] : chipStanding;
    },
    H,
    top,
    seated,
    fade(a) {
      alpha = a < 0 ? 0 : a > 1 ? 1 : a;
      apply();
      return api;
    },
    setConfirm(k) {
      confirm = k < 0 ? 0 : k > 1 ? 1 : k;
      apply();
      return api;
    },
    setFacing(dir) {
      if (!seated) return api; // the standing figure is the same from both sides
      facing = dir < 0 ? -1 : 1;
      place();
      apply();
      return api;
    },
  };
  return api;
};
