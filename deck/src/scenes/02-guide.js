// People and the creature (Round 8: design/ROUND8.md D12, D13 and D20; design/ROUND8-GROUNDED.md
// sections 6, 7 and 9.4). The API for scene writers, with examples and rules: design/api/people.md.
//
// The developer is a 3D figure with a head pivot, articulated arms and three poses.
// Deck.parts.developer(kit, {height, label}) returns a standing figure for desk.sit().
// Call pose("still" | "reading" | "typing", blend, from), tap(state), fade(a) and
// label(a) on each update. The portrait for inline hints remains an SVG.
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
// The guide stands at the origin facing +Z. Components use desk coordinates:
// the key tops are at 1.15, the collar at 1.85. Each joint has its own pivot.
Deck.parts.developer = function (kit, opts = {}) {
  const V = THREE.Vector3, H = opts.height || 2.6, top = H * 1.06;
  const g = new THREE.Group(), figure = new THREE.Group(), head = new THREE.Group();
  g.userData.person = "you";
  g.add(figure);
  figure.scale.setScalar(H / 2.6);
  const ink = 0x091024, navy = 0x222949, fold = 0x353c65, rim = 0x687eb0;
  const skin = 0xffdcc5, shadow = 0xd18b84, silver = 0xdcedff, white = 0xffffff;
  const body = Deck.miniature();
  for (const side of [-1,1]) {
    const x = side * 0.17;
    body.loft([[0.08,0.095,0.105,x],[0.19,0.117,0.123,x],[0.26,0.105,0.115,x],
      [0.5,0.123,0.129,x,0.025],[0.56,0.118,0.125,x,0.03],[0.61,0.14,0.148,x],
      [1.13,0.15,0.155,x*0.75]],navy);
    body.ball(x,0.095,0.05,0.123,0.092,0.207,ink);
    body.ball(x,0.042,0.053,0.128,0.039,0.21,fold);
    body.rod([x,0.14,0],[x,0.29,0],0.119,ink,0.112);
    body.rod([x,0.28,0],[x,0.292,0],0.118,rim);
  }
  body.loft([[0.94,0.28,0.19],[1.04,0.305,0.196],[1.22,0.243,0.177],[1.29,0.265,0.19],
    [1.38,0.25,0.183],[1.655,0.329,0.207],[1.718,0.308,0.179],[1.78,0.165,0.13]],navy,18);
  body.rod([0,1.71,0],[0,2.06,0],0.126,shadow,0.115);
  body.loft([[1.63,0.22,0.194],[1.75,0.255,0.217],[1.942,0.245,0.226]],fold,20,
    (p,j,t) => { p.y -= j * Math.pow(Math.max(0,Math.cos(t)),4) * 0.068; });
  body.loft([[1.912,0.247,0.226],[1.94,0.249,0.23],[1.94,0.208,0.19]],ink,20,
    (p,j,t) => { p.y -= Math.pow(Math.max(0,Math.cos(t)),4) * 0.136; });
  body.rod([-0.07,1.59,0.207],[0.16,1.81,0.18],0.015,ink);
  body.rod([-0.07,1.59,0.207],[-0.07,1.19,0.18],0.008,rim);
  body.ball(0.091,1.733,0.224,0.037,0.037,0.016,0xe6ba78);
  body.ball(0.087,1.745,0.238,0.016,0.014,0.009,0xfff0c4);
  body.mesh(figure,"High collar and uniform");
  figure.add(head);

  // Facial planes narrow at the jaw. The blindfold is a wrapped band lifted
  // above one eye. Hair has three overlapping rows of individually swept locks.
  const face = Deck.miniature();
  face.loft([[-0.264,0.024,0.043,0,0.128],[-0.232,0.104,0.132,0,0.058],
    [-0.148,0.207,0.194,0,0.035],[-0.035,0.252,0.231,0,0.01],
    [0.087,0.248,0.223],[0.18,0.225,0.22],[0.25,0.12,0.12]],skin,24);
  for (const sign of [-1,1]) {
    face.ball(sign*0.233,-0.066,-0.017,0.048,0.081,0.042,skin);
    face.ball(sign*0.257,-0.067,0.013,0.019,0.046,0.013,shadow);
  }
  face.rod([0,-0.05,0.23],[0,-0.108,0.259],0.013,skin,0.021);
  face.rod([0.003,-0.115,0.254],[0.028,-0.116,0.241],0.006,shadow,0.002);
  const smile = [[-0.076,-0.149,0.22],[-0.043,-0.169,0.224],[0.023,-0.169,0.228],[0.074,-0.15,0.22]];
  smile.slice(1).forEach((point,i) => face.rod(smile[i],point,0.007,0x692e49,0.006));
  face.ball(-0.008,-0.161,0.227,0.046,0.007,0.005,white,true);
  const lift = (p,j,t) => { p.y += 0.115 * Math.sin(t) + 0.036 * Math.cos(t); };
  face.loft([[-0.053,0.26,0.248],[-0.021,0.269,0.252],[0.05,0.271,0.253],[0.115,0.265,0.242]],ink,32,lift);
  for (const y of [-0.049,0.024,0.078]) {
    face.loft([[y,0.271,0.254],[y+0.009,0.269,0.256]],y<0?rim:fold,32,lift);
  }
  face.ball(0.117,-0.035,0.216,0.073,0.034,0.023,ink);
  face.ball(0.118,-0.037,0.22,0.063,0.023,0.025,0xe9feff,true);
  face.ball(0.111,-0.034,0.242,0.028,0.028,0.011,0x007dff,true);
  face.ball(0.111,-0.034,0.249,0.018,0.019,0.008,0x34fcff,true);
  face.ball(0.107,-0.03,0.256,0.008,0.009,0.005,white,true);
  face.rod([0.05,-0.017,0.238],[0.19,0.012,0.195],0.007,ink,0.012);
  face.mesh(head,"Face and lifted blindfold");
  const hair = Deck.miniature();
  hair.ball(0,0.183,-0.021,0.289,0.224,0.274,silver,false,18);
  for (let j = 0; j < 3; j++) {
    const count = [15,13,9][j];
    for (let i = 0; i < count; i++) {
      const t = (i+0.37*j)*2*Math.PI/count, x = Math.sin(t), z = Math.cos(t);
      const r = [0.19,0.136,0.068][j], spread = [0.4,0.33,0.22][j] + 0.04*Math.sin(i*39);
      const y = [0.059,0.17,0.26][j] + 0.06*z + 0.04*x;
      const tip = y + [0.195,0.271,0.283][j] + 0.071*Math.cos(11*i+j);
      hair.loft([[y,0.078,0.078,x*r,z*r],[y+0.115,0.103,0.092,x*(r+0.05),z*(r+0.055)],
        [tip-0.075,0.045,0.042,x*spread*0.87+0.03,z*spread*0.91-0.026],
        [tip,0,0,x*spread+0.046,z*spread-0.047]],j===0 ? 0xbed6fa : i%3===1 ? silver : white,6);
    }
  }
  for (const s of [-1,1]) {
    for (let i=0;i<3;i++) {
      const x=s*(0.186+0.039*i);
      hair.loft([[0.01+0.041*i+0.069*s,0,0,x-0.03,0.214-0.05*i],[0.18,0.061,0.075,x,0.18-0.052*i],
        [0.287,0.035,0.045,x+0.03,0.16-0.055*i]],silver,7);
    }
  }
  hair.mesh(head,"Layered hair");
  const glow = document.createElement("canvas");
  glow.width = glow.height = 96;
  const context = glow.getContext("2d"), halo = context.createRadialGradient(48,48,0,48,48,48);
  halo.addColorStop(0,"#edfeff"); halo.addColorStop(0.16,"#35dcff"); halo.addColorStop(0.43,"#0781ff77");
  halo.addColorStop(1,"#0055ff00");
  context.fillStyle = halo;
  context.fillRect(0,0,96,96);
  const eyeMat = new THREE.SpriteMaterial({map:new THREE.CanvasTexture(glow), transparent:true,
    blending:THREE.AdditiveBlending, depthWrite:false, toneMapped:false});
  const eye = new THREE.Sprite(eyeMat);
  eye.position.set(0.111,-0.034,0.267);
  head.add(eye);
  const shoulderY = 1.62, up = new V(0,1,0);
  const arms = [-1,1].map(side => {
    const sleeve = Deck.miniature(), cuff = Deck.miniature(), hand = Deck.miniature();
    sleeve.loft([[-0.17,0.032,0.035],[-0.04,0.118,0.128],[0.16,0.123,0.127],
      [0.61,0.104,0.118],[0.72,0.12,0.122],[0.96,0.103,0.112],[1.12,0.05,0.06]],navy);
    sleeve.rod([0,0.45,0],[0,0.5,0],0.113,fold,0.122);
    cuff.loft([[-0.17,0.023,0.023],[0,0.106,0.111],[0.3,0.118,0.12],
      [0.52,0.095,0.09],[0.64,0.108,0.108],[0.92,0.081,0.085],[1,0.079,0.08]],navy);
    cuff.rod([0,0.89,0],[0,0.98,0],0.087,fold,0.085);
    cuff.rod([0,0.956,0],[0,0.971,0],0.086,rim);
    hand.ball(0,0.054,0,0.061,0.083,0.039,skin);
    for (let i = 0; i < 4; i++) {
      const x = side*(i-1.5)*0.027;
      const h = [0.2,0.208,0.177,0.163][i];
      hand.rod([x,0.09,0],[x,h-0.04,0.004],0.016,skin,0.014);
      hand.rod([x,h-0.04,0.004],[x*0.94,h,-0.018],0.014,skin,0.01);
    }
    hand.rod([-side*0.041,0.033,0],[-side*0.081,0.105,-0.028],0.021,skin,0.015);
    const poses = side === 1 ? {
      still:[ [0.547,1.72,0.17],[0.296,2.086,0.228],[-0.11,0.17,-0.034] ],
      reading:[ [0.392,1.32,0.17],[0.126,1.742,0.31],[-0.12,0.15,-0.09] ],
      typing:[ [0.434,1.264,0.049],[0.29,1.209,0.306],[-0.12,-0.045,0.142] ]
    } : {
      still:[ [-0.432,1.344,0.023],[-0.417,1.174,0.336],[0.096,-0.014,0.163] ],
      reading:[ [-0.387,1.283,0.115],[-0.008,1.347,0.329],[0.182,0.023,-0.01] ],
      typing:[ [-0.374,1.277,0.041],[-0.219,1.214,0.29],[0.072,-0.06,0.179] ]
    };
    const upper = sleeve.mesh(figure,"Upper sleeve"), lower = cuff.mesh(figure,"Cuff");
    const palm = hand.mesh(figure,"Hand"), shoulder = new V(side*0.296,shoulderY,0);
    const elbow = new V(), wrist = new V(), direction = new V(), temp = new V();
    function align(part, start, end) {
      direction.subVectors(end,start);
      part.position.copy(start);
      part.scale.y = direction.length();
      part.quaternion.setFromUnitVectors(up,direction.normalize());
    }
    return (from, to, mix, breath, key) => {
      const joint = (p,i) => p.fromArray(poses[from][i]).lerp(temp.fromArray(poses[to][i]),mix);
      shoulder.y = shoulderY + breath;
      joint(elbow,0).y += breath * 0.7;
      joint(wrist,1).y += key + breath * (to === "typing" ? 0 : 1);
      align(upper,shoulder,elbow);
      align(lower,elbow,wrist);
      palm.position.copy(wrist);
      palm.quaternion.setFromUnitVectors(up,joint(direction,2).normalize());
    };
  });
  const tag = opts.label === false ? null : kit.label2d(opts.label || "you", {
    parent:g, at:[0,top + 0.04,0], size:14, font:"body", color:"fg", bg:"plate", valign:"bottom"
  });
  if (kit.figure) kit.figure(g,"developer");
  let alpha = 1, labelA = 0, settled = "still", to = "still", from = "still", mix = 1;
  const posePitch = { still:-0.075, reading:0.08, typing:0.26 };
  const poseYaw = { still:-0.28, reading:0.51, typing:0.19 };
  function poseAt(s) {
    if (alpha < 0.004) return;
    const state = Deck.state;
    const t = state && !state.still && !state.reduced ? state.t : 0;
    const breath = Math.sin(t*1.83)*0.012;
    const interpolate = angles => THREE.MathUtils.lerp(angles[from],angles[to],mix);
    head.position.set(0,2.081+breath,0.018);
    head.rotation.set(interpolate(posePitch)+0.026*Math.sin(t*1.8),interpolate(poseYaw)+0.095*Math.sin(t*0.84),0.068);
    const glow = Math.sin(t*3.1);
    eye.scale.set(0.29+0.048*glow,0.146+0.023*glow,1);
    arms.forEach((arm,i) => arm(from,to,mix,breath,s && to==="typing" ? Math.sin(t*17+i*3)*0.024 : 0));
  }
  const api = {
    group:g, tag, H, top, standing:true,
    pose(name,k=1,previous) {
      if (!Object.hasOwn(posePitch,name)) throw new Error("Unknown developer pose " + name);
      to = name;
      from = Object.hasOwn(posePitch,previous) ? previous : settled;
      mix = Math.min(1,Math.max(0,k));
      if (mix === 1) settled = to;
      poseAt(null);
      return api;
    },
    tap(s) { if (s) poseAt(s); return api; },
    fade(a) {
      if (a !== alpha) {
        alpha = a;
        kit.fade(figure,a);
        g.visible = a > 0.004;
        if (tag) tag.set(a*labelA);
      }
      return api;
    },
    label(a) { labelA = a; if (tag) tag.set(alpha*a); return api; },
    setFacing(dir) { figure.scale.x = (dir < 0 ? -1 : 1)*H/2.6; return api; }
  };
  poseAt(null);
  return api;
};
Deck.parts.developer.HAIR = 2.76;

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
