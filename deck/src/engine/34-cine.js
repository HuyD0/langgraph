// Cutscene language (style draft D): a step may carry `cine`, the camera's own timing and framing.
// Nothing here changes what happens in a step; it changes how the step is shot.
//   cine: {
//     keys:   [[p, "cam", ease], ...]  the camera inside the step: at p it stands at that cams entry
//             (its phone pose on a phone); between two keys it moves with the second key's ease:
//               "glide"  ease in and out (a plain move)
//               "push"   anticipation: a small pull back (8% of the move), then in, landing soft
//               "snap"   very fast out, long settle (a cut that still moves)
//             Two keys on one cam are a hold. Before the first key: at the first; after the last: at the last.
//     bars:   [a, b]   letterbox bars over that part of the step (b >= 1: they stay to the end)
//     freeze: [a, b]   the world holds still from a to b (a freeze-frame): every scene's update sees
//             the step's progress stopped at a, and its clock stopped; the camera keeps its keys.
//             After b the rest of the step is played over what is left (so it still ends at 1)
//     hits:   [p, ...] a short impact at each p: the picture's edges darken for a breath;
//             [p, "warn"]: the edges warm to amber for that breath (the colour key's "look again":
//             the drift's alarm only, so it means one thing)
//     phoneBars: false  no bars on a phone (a step whose short picture a pair of bars would only crop)
//   }
// Deck.cine.held: true while a freeze-frame holds the world, live (a counter shows its exact figure)
// Deck.cine.focus(object, [x, y, z]): a scene names the point the step's moment happens at (a point in
// that object's space), every frame; the vignette and a freeze's impact lines centre on it.
// Reduced motion (D53): no push-ins, freezes or bars: the step is at p = 1 at once, so the camera
// stands at its last key (a cut, not a move), and the overlay draws nothing. Still pictures are drawn
// exactly as the frame at p (at p = 1: bars only if they reach the end; no freeze, no hits).
(() => {
  const D = Deck, U = D.util;
  const C = (D.cine = {});
  const ease = {
    glide: (t) => U.inOut(t),
    // anticipation (a small pull back), then a confident move in with a soft landing
    push: (t) => {
      const a = 0.24;
      if (t < a) return -0.08 * Math.sin((Math.PI * t) / a);
      const u = (t - a) / (1 - a);
      return 1 - Math.pow(1 - u, 3);
    },
    snap: (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -11 * t)),
  };
  C.ease = ease;
  // the camera pose at p from a beat's keys: keys already resolved to poses [{ p, pose, ease }]
  C.poseAt = function (keys, p, lerpPose) {
    if (!keys || !keys.length) return null;
    if (p <= keys[0].p) return keys[0].pose;
    for (let i = 1; i < keys.length; i++) {
      const k0 = keys[i - 1], k1 = keys[i];
      if (p <= k1.p) {
        const t = k1.p > k0.p ? (p - k0.p) / (k1.p - k0.p) : 1;
        return lerpPose(k0.pose, k1.pose, (ease[k1.ease] || ease.glide)(t));
      }
    }
    return keys[keys.length - 1].pose;
  };
  // the progress a scene sees: held during the freeze, the rest played over what is left
  C.sceneP = function (cine, p) {
    const f = cine && cine.freeze;
    if (!f) return p;
    const a = f[0], b = f[1];
    if (p < a) return p;
    if (p <= b) return a;
    return a + ((p - b) * (1 - a)) / Math.max(1e-6, 1 - b);
  };
  C.frozen = (cine, p) => !!(cine && cine.freeze && p > cine.freeze[0] && p < cine.freeze[1]);
  C.held = false;
  const phoneOff = (cine) => cine.phoneBars === false && !!(D.world && D.world.narrow);
  // 0..1 amounts of the overlay's three parts at p
  C.amounts = function (cine, p) {
    const out = { bars: 0, freeze: 0, flash: 0, hit: 0, warn: 0, lines: 0 };
    if (!cine) return out;
    if (cine.bars && !phoneOff(cine)) {
      const a = cine.bars[0], b = cine.bars[1];
      const inK = a <= 0 ? 1 : U.smooth(U.seq(p, a, a + 0.05));
      const outK = b >= 1 ? 0 : U.smooth(U.seq(p, b - 0.05, b));
      out.bars = inK * (1 - outK);
    }
    if (cine.freeze) {
      const a = cine.freeze[0], b = cine.freeze[1], len = b - a;
      // in at once (the impact), held, eased out over the last third
      if (p > a && p < b) {
        out.freeze = 1 - U.smooth(U.seq(p, b - len / 3, b));
        out.flash = 1 - U.out(U.seq(p, a, a + Math.min(0.03, len / 3)));
        // (held a little longer than the draft's: live, the first 0.2 of a 1.2 s freeze went by unseen)
        out.lines = 1 - U.smooth(U.seq(p, a + 0.35 * len, a + 0.85 * len));
      }
    }
    for (const h0 of cine.hits || []) {
      const h = Array.isArray(h0) ? h0[0] : h0, warn = Array.isArray(h0) && h0[1] === "warn";
      // a warning holds longer than a hit: it rises at once and fades over a breath
      const k = U.seq(p, h, h + (warn ? 0.12 : 0.05));
      const v = k > 0 && k < 1 ? Math.sin(Math.PI * Math.sqrt(k)) : 0;
      if (warn) out.warn = Math.max(out.warn, v);
      else out.hit = Math.max(out.hit, v);
    }
    // the freeze-frame thickens the bars a little: the frame is held
    if (out.freeze > 0 && !phoneOff(cine)) out.bars = Math.max(out.bars, 1) * (1 + 0.35 * out.freeze);
    return out;
  };
  let focus = null;
  C.focus = function (obj, pt) {
    if (!obj || !pt || typeof THREE === "undefined") return void (focus = null);
    focus = (focus || new THREE.Vector3()).set(pt[0], pt[1], pt[2]);
    obj.updateWorldMatrix(true, false);
    obj.localToWorld(focus);
    focus.has = true;
  };
  // the overlay: two bars and a vignette, made once, under the page labels
  let el = null, last = "", band0 = null;
  C.mount = function () {
    if (el || typeof document === "undefined") return;
    const stage = document.getElementById("stage");
    if (!stage) return;
    el = document.createElement("div");
    el.id = "cine";
    el.setAttribute("aria-hidden", "true");
    el.innerHTML = '<i class="cn-bar cn-top"></i><i class="cn-bar cn-bot"></i><i class="cn-vig"></i><i class="cn-warn"></i><i class="cn-flash"></i><svg class="cn-lines" viewBox="-200 -200 400 400" width="400" height="400">' + Array.from({ length: 18 }, (_, i) => { const a = (i / 18) * Math.PI * 2 + (i % 2 ? 0.09 : 0), r0 = i % 3 ? 112 : 100, r1 = i % 3 ? 150 : 172; return '<line x1="' + (r0 * Math.cos(a)).toFixed(1) + '" y1="' + (r0 * Math.sin(a)).toFixed(1) + '" x2="' + (r1 * Math.cos(a)).toFixed(1) + '" y2="' + (r1 * Math.sin(a)).toFixed(1) + '"/>'; }).join("") + "</svg>";
    stage.insertAdjacentElement("afterend", el);
  };
  // rects(): the step's letterbox bars where they stand at their fullest (a freeze thickens them), in
  // page pixels, worked out as apply() places them; [] when the step has no bars or motion is reduced.
  // For tools/audit.mjs (rule map-ui: the minimap keeps clear of them on a phone, D54)
  C.rects = function () {
    if (typeof document === "undefined" || !D.current || (D.state && D.state.reduced)) return [];
    const sc = D.current(), b = sc && sc.beats ? sc.beats[D.state.beat] : null, cine = b && b.cine;
    if (!cine || !cine.bars || phoneOff(cine)) return [];
    const W = window.innerWidth, H = window.innerHeight, narrow = !!(D.world && D.world.narrow);
    const k = cine.freeze ? 1.35 : 1;
    if (!narrow) {
      const h = H * 0.09 * k;
      return [{ l: 0, t: 0, r: W, b: h }, { l: 0, t: H - h, r: W, b: H }];
    }
    let top = 0, bot = 0;
    if (!document.body.classList.contains("has-card")) {
      const vis = (id) => {
        const e = document.getElementById(id);
        if (!e || e.hidden) return null;
        const r = e.getBoundingClientRect();
        return r.height > 2 ? r : null;
      };
      const up = vis("dock") || vis("words"), dn = vis("notes") || vis("bottom");
      top = up ? Math.round(up.bottom + 8) : 0;
      bot = dn ? Math.round(H - dn.top + 8) : 0;
    }
    const h = Math.round(U.clamp((H - top - bot) * 0.1, 16, 34)) * k;
    return [{ l: 0, t: top, r: W, b: top + h }, { l: 0, t: H - bot - h, r: W, b: H - bot }];
  };
  // apply(amounts, reduced, cut): cut true while the step on screen is a cutscene (it has `cine`)
  C.apply = function (am, reduced, cut) {
    if (!el) C.mount();
    if (!el) return;
    const stage = document.getElementById("stage");
    if (reduced) am = { bars: 0, freeze: 0, flash: 0, hit: 0, warn: 0, lines: 0 };
    const fr = am.freeze, fl = am.flash, ht = am.hit, wn = am.warn;
    if (document.body.classList.contains("cine-cut") !== !!(cut && !reduced)) document.body.classList.toggle("cine-cut", !!(cut && !reduced));
    const narrow = !!(D.world && D.world.narrow);
    // where the moment is on screen (the camera may move while the world holds)
    let fx = 55, fy = 52;
    const cam = D.world && D.world.camera;
    if (focus && focus.has && cam && (fr > 0 || ht > 0 || wn > 0)) {
      const v = focus.clone().project(cam);
      if (v.z < 1) (fx = U.clamp((v.x * 0.5 + 0.5) * 100, 10, 90)), (fy = U.clamp((0.5 - v.y * 0.5) * 100, 10, 90));
    }
    focus = null;
    // a phone's top and bottom are the page's words: its bars frame the picture between them (under
    // the docked screen, over the narration). Measured every frame they show: the docked screen and
    // the narration change height from step to step
    // (measured at most every 0.2 s, and at once on a new step: reading the boxes costs a layout. A
    // still picture measures every frame: its first frame still has the last step's docked screen laid
    // out, and a picture is taken a frame or two later)
    let barTop = 0, barBot = 0;
    if (narrow && am.bars > 0.001 && !document.body.classList.contains("has-card")) {
      const now = performance.now(), stepKey = (D.state ? D.state.idx + "." + D.state.beat : "") + "|" + window.innerHeight;
      if (!band0 || band0.key !== stepKey || now - band0.at > 200 || (D.state && D.state.still)) {
        const vis = (id) => {
          const e = document.getElementById(id);
          if (!e || e.hidden) return null;
          const r = e.getBoundingClientRect();
          return r.height > 2 ? r : null;
        };
        const up = vis("dock") || vis("words"), dn = vis("notes") || vis("bottom");
        band0 = { key: stepKey, at: now, top: up ? Math.round(up.bottom + 8) : 0, bot: dn ? Math.round(window.innerHeight - dn.top + 8) : 0 };
      }
      barTop = band0.top;
      barBot = band0.bot;
    }
    // a phone's bars take a tenth of the picture between the words each (16 to 34px): a short picture
    // under a tall docked screen keeps most of its room
    const band = window.innerHeight - barTop - barBot, barH = narrow ? Math.round(U.clamp(band * 0.1, 16, 34)) : 0;
    const key = [am.bars, fr, fl, ht, wn, fx, fy, am.lines].map((x) => x.toFixed(3)).join("|") + "|" + barTop + "|" + barBot + "|" + barH + (narrow ? "n" : "") + (cut ? "c" : "");
    if (key === last) return;
    last = key;
    el.style.setProperty("--bar-top", barTop + "px");
    el.style.setProperty("--bar-bot", barBot + "px");
    if (barH) el.style.setProperty("--bar-h", barH + "px");
    else el.style.removeProperty("--bar-h");
    el.style.setProperty("--bars", am.bars.toFixed(4));
    el.style.setProperty("--vig", Math.max(0.85 * fr, 0.7 * ht).toFixed(4));
    el.style.setProperty("--warn", wn.toFixed(4));
    el.style.setProperty("--fx", fx.toFixed(2) + "%");
    el.style.setProperty("--fy", fy.toFixed(2) + "%");
    // the impact lines: on at the freeze, eased away over its first half
    el.style.setProperty("--lines", (reduced ? 0 : am.lines).toFixed(4));
    el.style.setProperty("--flash", fl.toFixed(4));
    document.body.classList.toggle("cine-on", am.bars > 0.01);
    // the freeze-frame: the picture drained of most colour (the red creature and counter keep a little),
    // a touch more contrast; no filter at all otherwise (a filter on a WebGL canvas costs a phone)
    if (stage) stage.style.filter = fr > 0.002 ? "saturate(" + (1 - 0.35 * fr).toFixed(3) + ") contrast(" + (1 + 0.14 * fr).toFixed(3) + ") brightness(" + (1 + 0.16 * fl - 0.06 * fr).toFixed(3) + ")" : "";
  };
})();
