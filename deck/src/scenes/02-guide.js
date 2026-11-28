// People and the creature (Round 8: design/ROUND8.md D12, D13 and D20; design/ROUND8-GROUNDED.md
// sections 6, 7 and 9.4). The API for scene writers, with examples and rules: design/api/people.md.
//
// THE DEVELOPER is "you": a developer on the platform team, at a standing desk, at a screen. He
// is drawn as THE SORCERER from the user's Daily Drill app, by the app's own code
// (vendor/daily-drill/horizon.js, window.__DD.hzSorcerer, unchanged), as Round 7 drew him: the
// white spiky hair, the blindfold, the dark robe with the blue outline, his blue glow, and behind
// him the calm aura of Round 7 (the three rings round his head, the dashed halo, a few sparks).
// What made him a fighter in action is left out: no orb, no beam, no strike, no swirl or dome of
// the stronger stages, no unveiling. He faces the camera from behind his desk and does three
// things, each one of the app's own arm drawings:
//   typing    the app's third stage's arms: both hands down on the desk at the keyboard
//   reading   the app's second stage's arms: his hands together under his chin, considering
//   still     the app's first stage (Round 7's "calm"): a hand at the blindfold, the other at his
//             side; one eye glows under the lifted band. The look the user knows
//
// Deck.parts.developer(kit, { height, label }) -> {
//   group,               add to your scene; origin on the floor between his feet. A flat picture that
//                        faces +Z: the camera stands on that side. Put him at a desk: desk.sit(dev)
//                        (he stands behind it, facing the camera)
//   pose(name, k, from), "typing" | "reading" | "still". k 0..1 (default 1) moves to it from
//                        `from` (default: the pose last shown in full): only the arms change, the
//                        aura stays. Call it every frame
//   tap(s),              while the typing pose shows, a hand moves on the keys. s is the scene
//                        state (s.t, s.reduced); under reduced motion, or with no s, it holds still
//   fade(a),             0..1, the whole figure, his aura and his label (every frame, like kit.fade)
//   label(a),            0..1, the page label over the aura ("you"); hidden until you call it
//   setFacing(dir),      1 (default) or -1: the drawing mirrored. desk.sit(dev) sets it
//   tag,                 that page label (kit.label2d); null with label: false
//   H, top, standing,    the height asked for (2.6), the top of his hair (0.86 H: 2.24), true
// }
// height: the height asked for (default 2.6, the teammate's); he stands with his hair's top at
// 0.86 of it, so at the desk his eyes are level with the top of the monitor and his hands come
// down to the back of the desk. His aura reaches 1.05 H above the floor (2.73) and 0.36 H to
// either side of him. label: the words of the page label (default "you"); false for none. The
// label sits just over his hair, inside the top of his aura.
//
// Deck.parts.developerMark(px) -> an inline picture (an <img>, as a string): the Sorcerer's portrait
//   (the app's hzFace, blindfolded), for a person chip on a screen ("you"). px: its height (default 18).
// Deck.guideFace(mood) -> an <img> element: the same portrait for the question's choices (30-ui.js
//   puts it in #choice .face). mood "clue" (the question) or "right"; any other mood shows "clue",
//   so his eyes are never shown (D20: no unveiling).
//
// THE CREATURE is the deck's red creature, the mark of "a mistake is happening here", drawn as Round
// 7 drew it: the Platform track's drift stack, by the app's own code (window.__DD.hzDriftStack,
// whole): three stacked crooked boxes outlined in red, with eyes, a toothed mouth, hatching and
// its two thin legs, each ending in a small square foot (D20). The legs touch nothing: they are
// not the cable GROUNDED 7 bans. Its red is the colour key's red (Deck.tokens.fail). It is 0.8
// tall (about as tall as a warehouse unit's body, 0.84) and 1.69 wide feet to feet (its boxes
// 0.83). It stands beside or sits on the thing a mistake harms and leaves when the safeguard acts.
// It does not grow, climb, reach or break.
//
// Deck.parts.creature(kit) -> {
//   group,               add to your scene (the same parent as the thing it sits on)
//   sitOn(point),        [x, y, z] in the group's parent space, a point on top of the thing about
//                        0.3 in from its left end (a unit: w.at("corner")). On a wide screen, when
//                        the point is on a unit with room at its left (no other unit there), it
//                        stands on the ground beside the unit's left end, its top about level with
//                        the lid: clear of a screen's call-out lines (they land on the lid) and of
//                        the cost counter. Otherwise (a phone; a pile; a unit with a neighbour at
//                        its left; any other point) it sits on the top's left end, its boxes a
//                        little over the edge, so they keep clear of a unit's cost counter. It
//                        always turns to face the camera
//   set(a),              0..1, shown or hidden (every frame; it starts hidden)
//   leave(k, dir),       0..1: it tips off the object and fades. The whole move is 0.4 seconds:
//                        leave(U.seq(p, at, at + 0.4 / dur)). dir -1 (default) tips to the left, 1 to the right
//   enter(k, dir),       (Version 7) 0..1: it steps into its place (k 1: there, the default). On the
//                        ground it walks in from the side dir says (-1 the left, the default; 1 the
//                        right), a few short steps (the page's `main` counts as ground); on a raised top
//                        (a unit's lid, a repo's files) it climbs up from below that side's edge. It fades in over the first quarter.
//                        Never scaled (D20). A pure function of k: a still at any k is right
//   H, W,                0.8 and 1.69: its size in the scene, W feet to feet (Deck.parts.creature.H,
//                        .W; .BW 0.83, its boxes' width)
// }
// On a phone it is never drawn under 56px tall: the engine enlarges it for that, by 1.4 times at
// most. One draw call.
// Deck.parts.creature.mark(px) -> an inline picture (an <img>, as a string): the same creature,
//   small (default 18px square: its boxes and the first part of each leg), for a screen row's
//   gutter (Deck.parts.creatureMark, 26-screens.js).
//
// LEGACY, for the Round 7 scenes only, deleted with them: Deck.parts.guide(kit) (the standing
// figure with its stances and orb: setStance, setPower, setStrike) and Deck.parts.spirit(kit)
// (setHp). A Round 8 scene never calls them. Removed in Round 8: the card and everything done
// with it (carry, present, takeBack, setDown, stepBack, hold, openArms, hand, handAt,
// faceTowards, setSway on the guide), the creature's cable and its moves (arm, armAt, setRise,
// setWatch, setLean, setRecoil, setTip, levels).
//
// Nothing here touches THREE or the page outside a function, so the build can read this file.

Deck.parts = Deck.parts || {};

// the app's Dusk tokens (src/drill/content/tokens.css, :root[data-theme="dusk"])
const DUSK =
  "--fx-core:#d4f8ff;--fx-glow:#5b8cff;--fx-veil:#030308;--fx-red:#e5484d;--fx-mix:#8b5cf6;--fx-cyan:#3ee6ff;" +
  "--path:#8b5cf6;--track:#34d8c4;--accent:#5b8cff;--line:#2b2836;--hz-ink:#8b5cf6;" +
  "--glow-current:0 0 10px rgba(91,140,255,.55),0 0 22px rgba(139,92,246,.25);" +
  "--ease-out:cubic-bezier(.2,.7,.3,1);--ease-in:cubic-bezier(.6,0,.9,.4);--dur-moment:900ms;";

// One standalone SVG document the app's CSS can style: :root carries data-theme="dusk", the
// drawing sits inside .horizon > .cu as in the banner. Animations are frozen at rest, because
// the picture is drawn once onto a texture.
function ddSvg(inner, viewBox, wrapClass, extraCss, vars) {
  const css = (window.__DD_CSS || "") + "*{animation:none!important;transition:none!important}" + (extraCss || "");
  const v = DUSK + (vars || "");
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" data-theme="dusk" viewBox="${viewBox}" style="${v}">` +
    `<style>:root{${v}}${css}</style>` +
    `<g class="horizon${wrapClass ? " " + wrapClass : ""}"><g class="cu">${inner}</g></g></svg>`
  );
}

// ---------------------------------------------------------------------------
// The plain figure: the teammate's drawing (Deck.parts.personSvg)
// ---------------------------------------------------------------------------
// Round 8 polish (the art director's ruling on the proof), kept for the teammate (15-teammate.js):
// a plain figure seated in profile. The body, face and hands in the surface colour (#13121c) with
// a thin edge (the teammate's: bone at 60%, mixed over the body, so nothing is see-through); the
// hair one smooth rounded cap in the line colour (#2b2836); no white face, no eye, no mouth: only
// the profile's line, with the nose; mittens for hands. No glow, no spikes. Since D20 the
// developer is the Sorcerer (below), so this drawing is the teammate's alone (its default edge
// is still the blue it had as the developer's; the teammate passes its own, MATE).
const DEV = { ink: "#4d74d2", coat: "#13121c", hair: "#2b2836" };
const MATE_INK = "#838090";
// The drawing is in the app's own units: the standing figure is 66.4 tall, so is this one's
// measure. x runs the way the figure looks, y up from the floor, the hip joint at (0, 17).
const DEV_STAND = 66.4;
const DEV_VB = [-14, -60, 36, 61]; // x, y, w, h in SVG units (y down): the floor is y = 0
// lean: degrees forward about the hip. head: degrees the head tips back (chin up) about the neck.
// arm: elbow, wrist, hand (the near arm). far: the far forearm and hand, where they show.
const DEV_POSE = {
  typing: { lean: 4, head: 0, arm: [[6.0, 30.8], [14.3, 30.6], [16.4, 30.7]], far: [[10.0, 30.4], [17.4, 30.7], [19.1, 30.8]] },
  typing2: { lean: 4, head: 0, arm: [[5.9, 31.0], [14.1, 31.4], [16.0, 31.9]], far: [[10.0, 30.4], [17.6, 30.5], [19.4, 30.4]] },
  // leaning in on a forearm that rests along the desk's edge, the head up to the screen
  reading: { lean: 13, head: 9, arm: [[9.6, 30.4], [13.6, 30.2], [14.7, 30.2]], far: [[10.4, 30.5], [15.2, 30.3], [15.8, 30.3]] },
  // sitting back, the hands in the lap (the far arm lies behind the near one)
  still: { lean: -5, head: 0, arm: [[-0.4, 29.85], [6.5, 25.2], [8.0, 24.0]], far: [[1.5, 27.6], [6.5, 25.2], [8.0, 24.0]] },
};
function devSvg(P, ink) {
  if (typeof P === "string") P = DEV_POSE[P];
  const C = { ink: ink || DEV.ink, coat: DEV.coat, hair: DEV.hair };
  const f = (v) => (Math.round(v * 100) / 100).toString();
  const pts = (list) => list.map(([x, y]) => f(x) + "," + f(-y)).join(" ");
  const poly = (list, fill, stroke, sw) => `<polygon points="${pts(list)}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>`;
  const ol = (list) => poly(list, C.coat, C.ink, 0.6);
  // a sleeve is a tube: a wide stroke in the outline's blue, a narrower one in the coat's colour
  const tube = (list) => {
    const d = "M" + list.map(([x, y]) => f(x) + "," + f(-y)).join(" L");
    return `<path d="${d}" fill="none" stroke="${C.ink}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${C.coat}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`;
  };
  const hand = ([x, y], r) => `<circle cx="${f(x)}" cy="${f(-y)}" r="${r}" fill="${C.coat}" stroke="${C.ink}" stroke-width="0.6"/>`;
  // the shoulder moves with the lean: (0.4, 38.2) turned about the hip
  const a = (P.lean * Math.PI) / 180, sx0 = 0.4, sy0 = 38.2 - 17;
  const sh = [sx0 * Math.cos(a) + sy0 * Math.sin(a), 17 + sy0 * Math.cos(a) - sx0 * Math.sin(a)];
  const leg = ol([[-4, 13.4], [10.4, 13.4], [10.7, 2.6], [15.3, 2.6], [15.9, 16.4], [15.2, 19.3], [11.5, 20.5], [-4, 20.3]]);
  const shoe = ol([[10.4, 2.8], [15.5, 3.0], [18.6, 0.9], [18.6, 0], [10.2, 0]]);
  const coat = ol([[-5.4, 14.8], [-5.9, 24], [-5.4, 36.2], [-2.8, 40.3], [2.4, 40.4], [4.6, 37], [4.9, 27], [5.6, 15]]);
  const seam = `<path d="M${f(3.3)},${f(-39.2)} Q${f(4.0)},${f(-30)} ${f(4.3)},${f(-16.4)}" fill="none" stroke="${C.ink}" stroke-width="0.3" opacity="0.9"/>`;
  const collar = ol([[-2.4, 39.5], [2.7, 39.7], [3.3, 42.7], [-2.8, 42.6]]);
  // the head in profile: the face's outline with the nose in it, nothing drawn inside
  const head =
    `<ellipse cx="0.8" cy="-46.9" rx="3.3" ry="3.9" fill="${C.coat}" stroke="${C.ink}" stroke-width="0.6"/>` +
    poly([[3.85, 47.5], [5.05, 46.2], [3.8, 45.5]], C.coat, C.ink, 0.6) +
    `<rect x="3.0" y="-47.3" width="1.0" height="1.7" fill="${C.coat}"/>`; // the nose joins the face
  // short hair: one smooth rounded cap over the top and the back of the head
  const hair = `<path d="M4.0,-48.3 C4.3,-50.6 2.7,-51.9 0.6,-51.9 C-1.9,-51.9 -3.4,-50.4 -3.4,-47.9 C-3.4,-46.4 -2.9,-45.2 -2.2,-44.5 C-1.5,-45.3 -1.3,-46.6 -1.0,-47.6 C0.6,-47.6 2.6,-47.7 4.0,-48.3 Z" fill="${C.hair}" stroke="${C.ink}" stroke-width="0.6" stroke-linejoin="round"/>`;
  const upper = `<g transform="rotate(${f(P.lean)} 0 -17)">${coat}${seam}${collar}<g transform="rotate(${f(-P.head)} 0.5 -42)">${head}${hair}</g></g>`;
  const far = P.far ? tube([P.far[0], P.far[1]]) + hand(P.far[2], 1.4) : "";
  const arm = tube([sh, P.arm[0], P.arm[1]]) + hand(P.arm[2], 1.55);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${DEV_VB.join(" ")}">${far}${leg}${shoe}${upper}${arm}</svg>`;
}

// Deck.parts.personSvg(pose, ink): the one figure's drawing as an SVG string ("typing", "reading",
// "still"), for the teammate (15-teammate.js) and anything else that must look like a person here.
// ink: the edge colour, already mixed over the body (default the developer's blue at 80%).
// Deck.parts.personSvg.VB, .STAND: its view box and the standing height in its units (66.4).
Deck.parts.personSvg = (pose, ink) => devSvg(pose, ink);
Deck.parts.personSvg.VB = DEV_VB;
Deck.parts.personSvg.STAND = DEV_STAND;
Deck.parts.personSvg.MATE = MATE_INK;

// ---------------------------------------------------------------------------
// The developer: the Sorcerer (D20)
// ---------------------------------------------------------------------------
// Every line of him is the app's: hzSorcerer(x, ground, tx, ty, power, pose, unveiled) at the
// origin. Its `power` picks the stage, and the stage picks the arms (horizon.js: under 1/3 the
// first, under 2/3 the second, else the third); pose 5 is the app's quiet halo. Two pictures are
// cut from its output, along the groups it draws:
//   the aura    Round 7's: power 0.2, pose 5 (the rings round his head, the halo, the sparks),
//               without its orb (h-orb) and its beam (h-beam)
//   the body    the h-body group of the stage the pose names, in the hero group that gives it the
//               app's blue glow: legs, robe, arms, collar, face, blindfold, hair, hands
// Drawing units: y up from the floor between his feet (SVG y is down), his hair's top at 54.45.
const SO_HAIR = 66.4 * 0.82; // the app draws him 66.4 tall at a scale of 0.82
// x, y, w, h (SVG units): the aura (its outer ring is 20.3 round the head, its halo reaches 2.5
// below the floor) with a little room for its glow; the floor at y = 0. Kept tight: the picture's
// box is what the audit measures as the figure
const SO_VB = [-22.5, -67.2, 45, 70.4];
const SO_AURA = 0.2; // Round 7's calm: the aura as the user knows it
const SO_POSE = { typing: 0.9, reading: 0.5, still: 0.2 }; // the power whose stage has the pose's arms
const SO_TOP = 0.86; // his hair's top, as a share of the height asked for
function soDraw(power) {
  return window.__DD.hzSorcerer(0, 0, 40, -30, power, 5, false);
}
const SO_BODY_RE = /<g class="h-body">[\s\S]*?<\/g>/;
// the aura: everything the app draws round him, minus his body, the orb and the beam
function soAuraSvg() {
  if (!window.__DD) return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${SO_VB.join(" ")}"></svg>`;
  const s = soDraw(SO_AURA).replace(SO_BODY_RE, "").replace(/<circle class="h-orb[^>]*\/>/g, "").replace(/<path class="h-beam[^>]*\/>/g, "");
  return ddSvg(s, SO_VB.join(" "));
}
// the body in one pose. lift: a hand raised a little off the keys (typing's second picture)
function soBodySvg(pose, lift) {
  if (!window.__DD) return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${SO_VB.join(" ")}"></svg>`;
  const s = soDraw(SO_POSE[pose]);
  const hero = /^<g class="hero[^>]*>/.exec(s)[0];
  let body = SO_BODY_RE.exec(s)[0];
  if (lift) {
    // the app's hands are the last two pictures in the body: lift the first (his left, on the
    // viewer's right) off the keys by a unit
    const hands = body.match(/<path class="skin"[^>]*\/>/g) || [];
    if (hands.length >= 2) {
      const h = hands[hands.length - 2];
      body = body.replace(h, `<g transform="translate(0 -1.1)">${h}</g>`);
    }
  }
  return ddSvg(hero + body + "</g>", SO_VB.join(" "));
}

Deck.parts.developer = function (kit, opts) {
  opts = opts || {};
  // He stands with his hair's top at 0.86 H: at the desk built for a person of H (its top 1.1, the
  // monitor's face 1.26 to 2.21), his eyes are level with the top of the screen and his hands
  // come down to the back of the desk, where the keyboard is. (0.86, not 1: a taller figure and
  // aura went under a phone's screen in the builders' pictures)
  const H = opts.height || 2.6, top = SO_TOP * H, u = top / SO_HAIR;
  const g = new THREE.Group();
  g.userData.person = "you";
  // The page keeps its words off a figure, and the audit measures it (kit.figure). Both read how
  // far a figure is faded in from its FIRST material, so that is a material of its own here: it
  // carries fade()'s value and draws nothing (the pictures come and go with the pose).
  const carrier = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ transparent: true }));
  carrier.visible = false;
  carrier.material.userData.baseOpacity = 1;
  g.add(carrier);
  if (kit.figure) kit.figure(g, "developer");
  const fig = new THREE.Group(); // mirrored by setFacing
  g.add(fig);
  const place = (pl, z) => {
    // the drawing's floor (y = 0, x = 0) sits on the group's origin
    pl.position.set((SO_VB[0] + SO_VB[2] / 2) * u, -(SO_VB[1] + SO_VB[3]) * u, z);
    fig.add(pl);
    return pl;
  };
  const px = 640;
  const aura = place(kit.svgPlane(soAuraSvg(), { height: SO_VB[3] * u, px }), -0.02);
  aura.renderOrder = 2;
  const planes = {};
  for (const name of Object.keys(SO_POSE)) planes[name] = place(kit.svgPlane(soBodySvg(name), { height: SO_VB[3] * u, px }), 0);
  planes.typing2 = place(kit.svgPlane(soBodySvg("typing", true), { height: SO_VB[3] * u, px }), 0);
  let tag = null;
  // over his hair, inside the top of his aura (above it, a phone's screen is often just there)
  const tagAt = [0, top + 0.1, 0.02];
  if (opts.label !== false) tag = kit.label2d(opts.label || "you", { parent: g, at: tagAt, size: 14, font: "body", color: "fg", bg: "plate", valign: "bottom" });
  let alpha = 1, labelA = 0, settled = "still", to = "still", from = "still", mix = 1, tapping = false, tapT = 0;
  const w = {};
  const apply = () => {
    for (const n in planes) w[n] = 0;
    if (from === to || mix >= 1) w[to] = 1;
    else {
      // only the arms differ between two poses: the new one comes in over the old, the old goes
      w[from] = Math.min(1, (1 - mix) * 2);
      w[to] = Math.min(1, mix * 2);
    }
    // a hand on the keys: two pictures, changed a few times a second, unevenly
    if (tapping && w.typing >= 1 && Math.sin(tapT * 23) + Math.sin(tapT * 8.7) > 0.25) {
      w.typing2 = 1;
      w.typing = 0;
    }
    for (const n in planes) kit.fade(planes[n], alpha * w[n]);
    kit.fade(aura, alpha);
    carrier.material.opacity = alpha;
    g.visible = alpha > 0.004;
    if (tag) tag.set(alpha * labelA);
  };
  const api = {
    group: g,
    tag,
    H,
    top,
    standing: true,
    pose(name, k, fromName) {
      if (name === "typing2" || !SO_POSE[name]) throw new Error('Deck.parts.developer: pose("' + name + '") is not a pose. Use "typing", "reading" or "still"');
      k = k == null ? 1 : k < 0 ? 0 : k > 1 ? 1 : k;
      to = name;
      from = fromName && SO_POSE[fromName] ? fromName : settled;
      mix = k;
      if (k >= 1) settled = name;
      apply();
      return api;
    },
    tap(s) {
      tapping = !!(s && !s.reduced && s.t != null);
      tapT = tapping ? s.t : 0;
      apply();
      return api;
    },
    fade(a) {
      alpha = a < 0 ? 0 : a > 1 ? 1 : a;
      apply();
      return api;
    },
    label(a) {
      labelA = a < 0 ? 0 : a > 1 ? 1 : a;
      apply();
      return api;
    },
    setFacing(dir) {
      fig.scale.x = dir < 0 ? -1 : 1;
      return api;
    },
  };
  apply();
  return api;
};
Deck.parts.developer.HAIR = SO_HAIR;

// The Sorcerer's portrait (the app's hzFace) as one standalone picture. mood: "clue" or "right";
// his eyes are never shown (D20: no unveiling), so any other mood is drawn as "clue".
const FACE_CACHE = {};
function faceUri(mood) {
  mood = mood === "right" ? "right" : "clue";
  if (FACE_CACHE[mood]) return FACE_CACHE[mood];
  if (!window.__DD) return "";
  const html = window.__DD.hzFace(mood);
  const inner = html.slice(html.indexOf(">", html.indexOf("<svg")) + 1, html.lastIndexOf("</svg>"));
  // the app frames the portrait (.horizon.hface): its border and background are the page's here
  // (#choice .face in style.css); the drawing is the app's, with the face's own stylesheet rules
  const svg = ddSvg(inner, "0 0 52 60", "hface " + mood).replace("<svg ", '<svg width="52" height="60" ');
  return (FACE_CACHE[mood] = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg));
}

// The developer's portrait as a small inline picture, for a person chip on a screen.
Deck.parts.developerMark = function (px) {
  px = px || 18;
  const src = faceUri("clue");
  if (!src) return "";
  // the portrait's head and shoulders, a little taller than wide (52 x 60)
  const w = Math.round((px * 52) / 60);
  return `<img class="dev-mark" src="${src}" width="${w}" height="${px}" alt="" aria-hidden="true" style="vertical-align:middle;border-radius:3px;background:#131c35">`;
};

// The portrait beside a question's choices (30-ui.js: UI.setFace puts it in #choice .face).
Deck.guideFace = function (mood) {
  const img = document.createElement("img");
  img.alt = "";
  img.setAttribute("aria-hidden", "true");
  img.src = faceUri(mood);
  return img;
};

// ---------------------------------------------------------------------------
// The creature: the drift stack (D20)
// ---------------------------------------------------------------------------
// The app's hzDriftStack(cx, base, scale, hp) at the origin, whole (hp 1: every eye open, no
// crack), styled by the app's stylesheet with the colour key's red for its red. Its two thin legs
// (.limb, each ending in a small square foot) are drawn, as Round 7 drew them (D20): they touch
// nothing (the cable GROUNDED 7 bans is the one that bit the dial). Its hit flash (.hit, invisible
// at rest) is not drawn.
// Drawing units: x -34..32 and y up 0..64 for its three boxes, x -66..69 with its feet (SVG y is down).
const CR_VB = [-67.4, -65.6, 138.2, 66.8]; // the whole drawing with room for its edge (kept tight: the audit measures this box)
const CR_BOX = [-34, 32, 64]; // the boxes' left and right ends and their height
const CR_FEET = [-66, 69]; // the outer edges of its two feet
const CR_H = 0.8, CR_UNIT = CR_H / CR_BOX[2];
const CR_BW = (CR_BOX[1] - CR_BOX[0]) * CR_UNIT; // the boxes' width: 0.83
const CR_W = (CR_FEET[1] - CR_FEET[0]) * CR_UNIT; // the whole width, feet to feet: 1.69
const CR_CX = (CR_BOX[0] + CR_BOX[1]) / 2; // its origin: the middle of the boxes' base
const CR_MIN_PX = 56, CR_MAX_GROW = 2.6; // (deck 6: 1.4 left it about 25px in the wide phone frames)
// On top of a thing: how far its boxes hang over the left end of what they sit on, about a fifth
// of their width (0.14 + the 0.02 the point is short of 0.34 x a fitted unit's scale), so the boxes
// end about 0.66 in from that end (on a phone a unit's cost counter starts further right)
const CR_OVER = CR_BW / 6;
const CR_CSS = ".horizon .cu .hit{display:none}";
function crRed() {
  return (Deck.tokens && Deck.tokens.fail) || "#ff8f9e";
}
function creatureSvg(viewBox, extraCss) {
  if (!window.__DD) return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}"></svg>`;
  return ddSvg(window.__DD.hzDriftStack(0, 0, 1, 1), viewBox, "", CR_CSS + (extraCss || ""), "--fx-red:" + crRed() + ";");
}

Deck.parts.creature = function (kit) {
  const g = new THREE.Group();
  g.userData.creature = true;
  if (kit.figure) kit.figure(g, "creature");
  const pl = kit.svgPlane(creatureSvg(CR_VB.join(" ")), { height: CR_VB[3] * CR_UNIT, px: 512 });
  // drawn about the middle of its boxes' base: (CR_CX, 0) of the drawing is the plane's own origin
  pl.geometry.translate((CR_VB[0] + CR_VB[2] / 2 - CR_CX) * CR_UNIT, -(CR_VB[1] + CR_VB[3]) * CR_UNIT, 0);
  pl.renderOrder = 4;
  g.add(pl);
  let alpha = 0, gone = 0, side = -1, beside = false, come = 1, from = -1, onTop = false;
  const pos = new THREE.Vector3(), scl = new THREE.Vector3(), q = new THREE.Quaternion(), cam = new THREE.Vector3(), fwd = new THREE.Vector3(), size = new THREE.Vector2();
  const Yax = new THREE.Vector3(0, 1, 0), m = new THREE.Matrix4();
  // It turns to the camera (about the upright axis only) and, on a phone, is never drawn under
  // 56px tall. Both are worked out as it is drawn, from the camera that draws it.
  pl.onBeforeRender = function (renderer, scene, camera) {
    g.matrixWorld.decompose(pos, q, scl);
    cam.setFromMatrixPosition(camera.matrixWorld);
    let grow = 1;
    if (camera.isPerspectiveCamera) {
      camera.getWorldDirection(fwd);
      const depth = Math.max(0.01, (pos.x - cam.x) * fwd.x + (pos.y - cam.y) * fwd.y + (pos.z - cam.z) * fwd.z);
      renderer.getSize(size);
      const px = ((CR_H * scl.y) / depth) * camera.projectionMatrix.elements[5] * (size.y / 2);
      if (Deck.world && Deck.world.narrow && px > 1 && px < CR_MIN_PX) grow = Math.min(CR_MAX_GROW, CR_MIN_PX / px);
      g.userData.px = px * grow; // how tall it is drawn, in px (for the audit and for tests)
    }
    q.setFromAxisAngle(Yax, Math.atan2(cam.x - pos.x, cam.z - pos.z));
    scl.multiplyScalar(grow);
    m.compose(pos, q, scl);
    pl.updateMatrix();
    pl.matrixWorld.multiplyMatrices(m, pl.matrix);
  };
  const apply = () => {
    // leaving: it tips over its boxes' outer bottom corner, slips down a little (off a top; on the
    // ground it only tips) and fades
    // (D53: off a top it is carried past the edge and drops, so it reads as knocked off, not a blink)
    const e = gone * gone * (3 - 2 * gone), a = 1.2 * e, r = CR_BW * 0.5;
    pl.rotation.z = -side * a;
    pl.position.set(side * (r * (1 - Math.cos(a)) + (beside ? 0.18 : 0.5) * e), beside ? 0 : -r * Math.sin(a) * 0.6 - 0.75 * e * e, 0);
    // (Version 7) entering: on the ground a few short steps in from the side (a small bob each
    // step); on a top it comes up from below the edge on that side, then steps on
    let fa = 1;
    if (come < 1) {
      const u = come < 0 ? 0 : come, w = 1 - u * u * (3 - 2 * u);
      if (beside || !onTop) {
        pl.position.x += from * 1.7 * w;
        pl.position.y += 0.07 * Math.abs(Math.sin(Math.PI * 4 * u)) * w;
      } else {
        const up = Math.min(1, u / 0.6), up2 = up * up * (3 - 2 * up), over = u < 0.6 ? 1 : 1 - (u - 0.6) / 0.4;
        pl.position.x += from * (0.75 * over * over);
        pl.position.y += -0.85 * (1 - up2);
      }
      fa = Math.min(1, u / 0.25);
    }
    kit.fade(pl, alpha * fa * (1 - Math.pow(gone, 1.4)));
    g.visible = pl.visible;
  };
  const api = {
    group: g,
    H: CR_H,
    W: CR_W,
    sitOn(point) {
      // Beside a unit (wide screens): on the ground at the unit's left, its right foot 0.05 short
      // of the unit's body, its top about level with the lid. That keeps it out of the wedge of a
      // screen's call-out (its lines land on the lid, 0.7 either side of the middle) and under the
      // cost counter. The ground and the body's end are read from the unit itself (its group,
      // named "unit", beside this one under the same parent).
      const u = !(Deck.world && Deck.world.narrow) && unitAt(g.parent, point);
      if (u) {
        beside = true;
        g.position.set(u.left - 0.05 - (CR_FEET[1] - CR_CX) * CR_UNIT, u.ground, point[2]);
      } else {
        // On top (a phone, whose frames keep no room at a unit's left; a pile; any other point):
        // the point is about 0.3 in from the left end of the top (a unit's corner: 0.34); the
        // middle of its boxes' base goes so that about a fifth of them hangs over that end
        beside = false;
        g.position.set(point[0] - 0.32 + CR_BW / 2 - CR_OVER, point[1], point[2]);
      }
      // on a raised top (a unit's lid, a repo's files, a pile): entering climbs; on the ground it walks
      onTop = !beside && point[1] > 0.3;
      apply();
      return api;
    },
    set(a) {
      alpha = a == null ? 1 : a < 0 ? 0 : a > 1 ? 1 : a;
      apply();
      return api;
    },
    leave(k, dir) {
      gone = !k || k < 0 ? 0 : k > 1 ? 1 : k;
      side = dir > 0 ? 1 : -1;
      apply();
      return api;
    },
    // (Version 7) enter(k, dir): k 0 not yet there, 1 there (the default); dir the side it comes
    // from (-1 the left, 1 the right). Every frame, after sitOn
    enter(k, dir) {
      come = k == null ? 1 : k < 0 ? 0 : k > 1 ? 1 : k;
      from = dir > 0 ? 1 : -1;
      apply();
      return api;
    },
  };
  apply();
  return api;
};
// The unit whose top a point is on (a unit's group is named "unit": 24-warehouse.js), if it has
// room at its left for the creature: no other unit's plinth within the creature's width of its own.
// -> { left: the x of its body's left end, ground: the y its plinth stands on }, or null.
// The unit's own measures, at scale 1: body 1.9 wide, plinth 2.2 wide and 1.3 deep.
function unitAt(parent, p) {
  if (!parent) return null;
  let best = null;
  for (const c of parent.children) {
    if (c.name !== "unit") continue;
    const s = c.scale.x, o = c.position;
    if (Math.abs(p[0] - o.x) > 0.95 * s || Math.abs(p[2] - o.z) > 0.65 * s + 0.1) continue;
    if (p[1] < o.y + 0.3 * s || p[1] > o.y + 4 * s) continue;
    if (!best || Math.abs(p[0] - o.x) < Math.abs(p[0] - best.position.x)) best = c;
  }
  if (!best) return null;
  const s = best.scale.x, o = best.position, left = o.x - 0.95 * s;
  const from = left - 0.05 - CR_W - 0.1; // the room it needs, with a little to spare
  for (const c of parent.children) {
    if (c === best || c.name !== "unit") continue;
    const cs = c.scale.x, co = c.position;
    if (Math.abs(co.z - o.z) > 0.65 * (s + cs)) continue; // not in the same row
    if (co.x + 1.1 * cs > from && co.x - 1.1 * cs < left) return null; // in the way
  }
  return { left, ground: o.y };
}
Deck.parts.creature.H = CR_H;
Deck.parts.creature.W = CR_W;
Deck.parts.creature.BW = CR_BW;
Deck.parts.creature.LEAVE = 0.4; // seconds the leave takes

// The same creature as a small mark (18px: the gutter of a screen's row; 16px on the recap card):
// the app's drawing, its lines drawn heavier so they read at that size. A picture (<img>) so the
// app's stylesheet styles it without reaching the page.
const MARK_CACHE = {};
const MARK_VB = "-47 -67 90 72";
Deck.parts.creature.mark = function (px) {
  px = px || 18;
  if (!MARK_CACHE[px]) {
    const css =
      ".horizon .cu .body{stroke-width:4}.horizon .cu .mouth{stroke-width:3}.horizon .cu .teeth{stroke-width:2.4}" +
      ".horizon .cu .eyew{stroke-width:1.4}.horizon .cu .hatch{stroke-width:2.2}.horizon .cu .limb{stroke-width:3.2}" +
      ':root[data-theme="dusk"] .horizon .cu .eye{filter:none}';
    // a window on the boxes and the first part of each leg (the whole of the legs would make the
    // boxes too small to read at 18px); it is wider than tall, so the picture sits in the middle
    // of its square
    const svg = creatureSvg(MARK_VB, css).replace("<svg ", `<svg width="${px}" height="${px}" `);
    MARK_CACHE[px] = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  }
  return `<img class="creature-mark" src="${MARK_CACHE[px]}" width="${px}" height="${px}" alt="" aria-hidden="true" style="vertical-align:middle">`;
};
if (!Deck.parts.creatureMark) Deck.parts.creatureMark = Deck.parts.creature.mark;

// ---------------------------------------------------------------------------
// LEGACY (Round 7 scenes only; deleted with them). A Round 8 scene never calls these.
// ---------------------------------------------------------------------------
const STANCE = {
  calm: { power: 0.2, unveiled: false },
  sign: { power: 0.5, unveiled: false },
  open: { power: 0.9, unveiled: false },
  unveiled: { power: 1, unveiled: true },
};
const FIG_VB = "-46 -88 92 96"; // the figure plus his aura; his feet at y = 0
const FIG_H = 96, FIG_BELOW = 8; // drawing units below his feet

Deck.parts.guide = function (kit) {
  const DD = window.__DD;
  const g = new THREE.Group();
  const H = 3.4;
  const planes = {};
  // the group's children stay in this order (10-incident.js reads them by index): calm, sign,
  // open, unveiled, the orb, its halo
  for (const [name, st] of Object.entries(STANCE)) {
    const svg = DD ? ddSvg(DD.hzSorcerer(0, 0, 40, -30, st.power, 5, st.unveiled), FIG_VB) : `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${FIG_VB}"></svg>`;
    const pl = kit.svgPlane(svg, { height: H, px: 900 });
    pl.position.y = -FIG_BELOW * (H / FIG_H) + 0.05;
    g.add(pl);
    planes[name] = pl;
  }
  const k = H / FIG_H;
  const hand = new THREE.Vector3(17 * 0.82 * k, 29 * 0.82 * k, 0.02);
  const orb = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), kit.flat("#5b8cff", { transparent: true, opacity: 0.9 }));
  const halo = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), kit.flat("#5b8cff", { transparent: true, opacity: 0.2, depthWrite: false }));
  orb.position.copy(hand);
  halo.position.copy(hand);
  g.add(orb, halo);
  let beam = null;
  let shown = "calm";
  const api = {
    group: g,
    setStance(name, t) {
      t = t == null ? 1 : Math.max(0, Math.min(1, t));
      if (!planes[name]) return;
      const from = name === shown ? null : shown;
      for (const [n, pl] of Object.entries(planes)) kit.fade(pl, n === name ? t : n === from ? 1 - t : 0);
      if (t >= 0.5) shown = name;
    },
    setPower(p) {
      p = Math.max(0, Math.min(1, p));
      const r = 0.04 + 0.12 * p;
      orb.scale.setScalar(r);
      halo.scale.setScalar(r * 1.5);
      kit.fade(orb, p > 0.02 ? 0.5 + 0.5 * p : 0);
      kit.fade(halo, p > 0.02 ? 0.2 + 0.3 * p : 0);
    },
    setStrike(s, at) {
      if (beam) {
        g.remove(beam);
        beam.geometry.dispose();
        beam = null;
      }
      if (!at || s <= 0.001) return;
      const from = g.localToWorld(hand.clone());
      const to = new THREE.Vector3(...at);
      if (g.parent) g.parent.localToWorld(to);
      const end = from.clone().lerp(to, Math.min(1, s * 1.4));
      const a = g.worldToLocal(from), b = g.worldToLocal(end);
      beam = kit.path([a.toArray(), b.toArray()], { color: "#d4f8ff", thickness: 0.06, dash: 0, opacity: s > 0.7 ? 1 - (s - 0.7) / 0.3 : 1 });
      g.add(beam);
    },
  };
  api.setStance("calm", 1);
  api.setPower(0);
  return api;
};

const SP_VB = "-72 -74 144 84";
Deck.parts.spirit = function (kit) {
  const DD = window.__DD;
  const g = new THREE.Group();
  const H = 1.7;
  const make = (hp) => {
    if (!DD) return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${SP_VB}"></svg>`;
    const inner = hp > 0
      ? DD.hzDriftStack(0, 0, 1, hp)
      : `<ellipse cx="0" cy="2" rx="22" ry="3" class="stain"/>` + Array.from({ length: 10 }, (_, i) => `<path class="bit" d="M${-14 + (i % 5) * 7 + ((i % 3) - 1) * 9},${-40 + Math.floor(i / 5) * 14 - (i % 4) * 5} l5,-4 4,6 -7,3z"/>`).join("");
    return ddSvg(inner, SP_VB);
  };
  // whole, cracked, broken (10-incident.js reads the group's children by index)
  const states = [1, 0.5, 0].map((hp) => {
    const pl = kit.svgPlane(make(hp), { height: H, px: 700 });
    pl.position.y = -(10 / 84) * H + 0.05;
    g.add(pl);
    return pl;
  });
  const api = {
    group: g,
    setHp(hp) {
      hp = Math.max(0, Math.min(1, hp));
      const x = (1 - hp) * 2, i0 = Math.min(1, Math.floor(x)), f = x - i0;
      states.forEach((m, i) => kit.fade(m, i === i0 ? 1 - f : i === i0 + 1 ? f : 0));
    },
  };
  api.setHp(1);
  return api;
};
