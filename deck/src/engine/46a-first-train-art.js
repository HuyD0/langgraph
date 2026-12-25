// The First Train's sunrise. Two transparent canvases sit over the painted morning inside its box, and only add to it:
// a train canvas (normal blend, under the light) holds the train, sprites cut from the painting's own pixels that move
// down the rail over the old train; the light canvas (.sun, screen-blended by first-train.css) holds the sun, the energy
// and the river. The painting is never copied, tinted or moved. The mission's own frame(dt) drives both; nothing runs at load.
(function () {
  const VIEW_W = 965, VIEW_H = 413, SKY_BASE = 177, SUN = [608, 174];
  const PHONE = "(max-width:760px),(max-aspect-ratio:4/5)";
  const TAU = Math.PI * 2;
  const FLOW = 3.6; // seconds for one comet to climb the whole ribbon
  // The energy: a ribbon of cubic curves from the lead car up the sky (the quadratic end written as a cubic).
  const RIBBON = [
    [[501, 220], [495, 193], [429, 212], [433, 181]],
    [[433, 181], [438, 150], [451, 147], [413, 131]],
    [[413, 131], [374, 116], [355, 113], [371, 88]],
    [[371, 88], [386, 57], [462, 65], [476, 23]],
    [[476, 23], [481.33, 12.33], [479, 2.67], [469, -6]],
  ];
  // The visible river, in the same view. The sun's column and the glints are clipped to it.
  const WATER = [[546, 251], [630, 244], [690, 263], [707, 290], [637, 279], [608, 282], [608, 259], [599, 255], [595, 280], [586, 281], [547, 263]];
  const RAYS = [-50, -32, -14, 4, 21, 38, 54]; // degrees from straight up
  const COMETS = [0, 1 / 3, 2 / 3]; // three comets, spaced along the ribbon so one is always climbing
  // The train, in the painting's own pixels (1493 x 640). The cab's nose sits at x708..735. The first car's side runs from
  // x735 to x826, where the bridge's upright beam (826..835) hides the join. Past x826 only a narrow band of windows
  // under the arch is drawn (see drawTrain), so the cars can show through there and nowhere else.
  const NOSE = [[708, 372], [710, 356], [716, 349], [726, 346], [735, 346], [735, 384], [716, 386], [709, 380]];
  const CAR = [[735, 346], [826, 340], [826, 373], [735, 384]];
  const CAB_X = 826;
  // The rail the train runs on, from far to near (painting pixels). Its base is 386 at the nose.
  const RAIL = [[250, 484], [364, 455], [510, 425], [710, 386], [826, 373], [1131, 348], [1260, 339]];
  const SPEED = 48, CAR_LEN = 96; // the nose moves 48 world units a second at the start; one car is 96 world units long
  // World distance s from the cab's nose (0) maps to screen x = 708 + (1 - e^(-A s)) / A. Past S_LIM the line runs straight on,
  // so the speed levels off at about 70 px/s and never climbs without limit.
  const A = 0.0011, S_LIM = -350, K = Math.exp(-A * S_LIM), X_LIM = 708 + (1 - K) / A;
  // Foreground poles and the signal, copied from the painting over the moving train so they stay in front of it.
  const POLES = [[681.5, 335, 3.5, 86], [505, 352, 6, 101], [361, 380, 4, 101], [249, 382, 8, 129], [265, 414, 19, 76]];
  const wrap = (v, m) => ((v % m) + m) % m;
  // A fixed pseudo-random number from 0 to 1 for each seed, so the glints scatter the same way every time.
  const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const rgba = (c, a) => "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + Math.max(0, Math.min(1, a)).toFixed(3) + ")";
  // One cubic Bézier coordinate at s (0 to 1).
  const bez = (a, b, c, d, s) => { const u = 1 - s; return u * u * u * a + 3 * u * u * s * b + 3 * u * s * s * c + s * s * s * d; };

  // The ribbon as a list of points, sampled along each curve.
  function ribbon() {
    const out = [];
    for (const [a, b, c, d] of RIBBON) {
      for (let i = out.length ? 1 : 0; i <= 28; i++) {
        const t = i / 28, u = 1 - t;
        out.push([
          u * u * u * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c[0] + t * t * t * d[0],
          u * u * u * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c[1] + t * t * t * d[1],
        ]);
      }
    }
    return out;
  }
  // The distance from the foot of the ribbon to each point, so a comet can travel its length at an even pace.
  function lengths(path) {
    const cum = [0];
    for (let i = 1; i < path.length; i++) cum.push(cum[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
    return cum;
  }
  // The point a given distance up the ribbon.
  function at(path, cum, s) {
    let i = 1;
    while (i < cum.length - 1 && cum[i] < s) i++;
    const f = (s - cum[i - 1]) / (cum[i] - cum[i - 1] || 1);
    const a = path[i - 1], b = path[i];
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  }
  // A polyline as a Path2D, closed for a shape.
  function poly(pts, close) {
    const p = new Path2D();
    pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
    if (close) p.closePath();
    return p;
  }
  // The rail segment that x falls on (the first and last segments extend past their ends).
  function seg(x) {
    let i = 0;
    while (i < RAIL.length - 2 && x > RAIL[i + 1][0]) i++;
    return i;
  }
  const railY = x => {
    const i = seg(x), a = RAIL[i], b = RAIL[i + 1];
    return a[1] + ((x - a[0]) / (b[0] - a[0])) * (b[1] - a[1]);
  };
  // Screen x of a world distance s, and the reverse. Both are continuous at S_LIM.
  const worldX = s => (s < S_LIM ? X_LIM + (s - S_LIM) * K : 708 + (1 - Math.exp(-A * s)) / A);
  const worldS = x => (x < X_LIM ? S_LIM + (x - X_LIM) / K : -Math.log(1 - A * (x - 708)) / A);
  // The train's height grows from 38 px at the nose (x710) to 55 px nearer the camera (x250). Capped, so a long wait stays sane.
  // Past x826 (the bridge's beam) the cars keep shrinking with distance, down to 0.61.
  const scaleAt = x => (x > 826 ? Math.max(0.61, 0.9 - (x - 826) * 0.00068) : Math.min(1.45, Math.max(0.9, 1 + (0.447 * (710 - x)) / 460)));

  // A colour token as the browser resolves it: [r, g, b], or null when it cannot be read.
  let probe = null;
  function tint(name) {
    const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    if (!raw) return null;
    probe ??= document.createElement("canvas").getContext("2d");
    if (!probe) return null;
    probe.fillStyle = raw;
    const v = String(probe.fillStyle);
    const hex = /^#([0-9a-f]{6})$/i.exec(v);
    if (hex) {
      const n = parseInt(hex[1], 16);
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }
    const rgb = /^rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(v);
    return rgb ? [+rgb[1], +rgb[2], +rgb[3]] : null;
  }

  // The amber fan of one ray, drawn once: apex at the bottom centre, feathered at the top.
  function rayBand(warm) {
    const cv = document.createElement("canvas");
    cv.width = 240;
    cv.height = 720;
    const g = cv.getContext("2d");
    const grad = g.createRadialGradient(120, 720, 0, 120, 720, 720);
    grad.addColorStop(0, rgba(warm, 0.9));
    grad.addColorStop(0.45, rgba(warm, 0.28));
    grad.addColorStop(1, rgba(warm, 0));
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(120, 720);
    g.lineTo(0, 0);
    g.lineTo(240, 0);
    g.closePath();
    g.filter = "blur(9px)"; // softens the edges where the browser supports it
    g.fill();
    return cv;
  }
  // A soft round light, drawn once: the headlight's warm glow.
  function dotSprite(c) {
    const cv = document.createElement("canvas");
    cv.width = cv.height = 32;
    const g = cv.getContext("2d");
    const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    grad.addColorStop(0, rgba(c, 1));
    grad.addColorStop(0.3, rgba(c, 0.45));
    grad.addColorStop(1, rgba(c, 0));
    g.fillStyle = grad;
    g.fillRect(0, 0, 32, 32);
    return cv;
  }

  // Sunrise light and train over the painted morning. Returns null when there is no canvas to draw on.
  function sunrise(box, canvas, img) {
    if (!box || !canvas || !img || !canvas.getContext) return null;
    const ctx = canvas.getContext("2d");
    const sky = document.createElement("canvas").getContext("2d"); // the sky layer, faded at the skyline before it is added
    const train = document.createElement("canvas"); // the train: normal blend, mounted in the painting's box, hidden until the image is ready
    const tc = train.getContext("2d");
    if (!ctx || !sky || !tc) return null;
    train.className = "train";
    train.hidden = true;
    train.setAttribute("aria-hidden", "true");
    box.appendChild(train);
    const path = ribbon(), cum = lengths(path), total = cum[cum.length - 1];
    const ribbonPath = poly(path, false);
    const WATER_PATH = poly(WATER, true);
    const NOSE_PATH = poly(NOSE, true), CAR_PATH = poly(CAR, true);
    // Glints are scattered by seed, never on a grid. They cluster around the sun's column, where the reflection is brightest.
    const GLINTS = Array.from({ length: 46 }, (_, i) => {
      const y = 247 + hash(i + 9) * 36;
      const spread = 18 + (y - 247) * 2.2;
      const x = SUN[0] + (hash(i + 1) - 0.5) * 2 * spread * (0.35 + 0.65 * hash(i + 3));
      return {
        x, y,
        len: 3 + hash(i + 5) * 8,      // 3 to 11 units: short and fine
        rate: 1.2 + hash(i + 7) * 2.4, // how fast it flickers
        phase: hash(i + 11) * TAU,
        near: Math.max(0, 1 - Math.abs(x - SUN[0]) / 120),
      };
    });
    let on = false, t = 0, view = null, col = null, band = null, glow = null, shine = null, fade = null, lamp = null, seam = null;
    const breathe = () => 0.5 + 0.5 * Math.sin(t * 0.9);

    // Where the painting sits in the box, the same as the page's background rules: centred cover on a
    // desktop, and 58% from the left at 60% of the height on a phone. The three canvases share one size.
    function measure() {
      const W = box.clientWidth, H = box.clientHeight;
      if (!W || !H) {
        view = null;
        return;
      }
      const w = img.naturalWidth || 1493, h = img.naturalHeight || 640;
      const phone = !!window.matchMedia && window.matchMedia(PHONE).matches;
      let dw, dh, ox, oy;
      if (phone) {
        dh = H * 0.6;
        dw = (dh * w) / h;
        ox = (W - dw) * 0.58;
        oy = 0;
      } else {
        const s = Math.max(W / w, H / h);
        dw = w * s;
        dh = h * s;
        ox = (W - dw) / 2;
        oy = (H - dh) / 2;
      }
      const k = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = train.width = sky.canvas.width = Math.round(W * k);
      canvas.height = train.height = sky.canvas.height = Math.round(H * k);
      const fx = dw / w, fy = dh / h; // painting pixels to box pixels, before the screen density
      view = { k, sx: dw / VIEW_W, sy: dh / VIEW_H, ox, oy, fx, fy, srcL: -ox / fx };
    }

    // Colours and gradients are made once per show, from the page's tokens (so a theme change is picked up).
    function build() {
      const warm = tint("--sky-dawn"), pale = tint("--sky-title"), blue = tint("--track");
      const ink = tint("--tour-ink") || [6, 5, 12];
      col = warm && pale && blue ? { warm, pale, blue } : null;
      if (!col) return;
      band = rayBand(warm);
      glow = ctx.createRadialGradient(SUN[0], SUN[1], 0, SUN[0], SUN[1], 46);
      glow.addColorStop(0, rgba(warm, 0.9));
      glow.addColorStop(0.3, rgba(warm, 0.35));
      glow.addColorStop(1, rgba(warm, 0));
      shine = ctx.createLinearGradient(0, 250, 0, 286);
      shine.addColorStop(0, rgba(warm, 0));
      shine.addColorStop(0.45, rgba(warm, 1));
      shine.addColorStop(1, rgba(warm, 0));
      // Opaque down to the skyline, fading out just below it: the sun's glow has a soft edge, not a cut.
      fade = sky.createLinearGradient(0, SKY_BASE + 14, 0, SKY_BASE + 30);
      fade.addColorStop(0, "rgba(0,0,0,1)");
      fade.addColorStop(1, "rgba(0,0,0,0)");
      lamp = dotSprite(warm);
      seam = rgba(ink, 0.6); // the dark joint between two cars
    }

    // The sun, and the rays fanning up from it. Each ray sways on about a 7 second cycle and brightens and dims on about 8.
    function sunlight(g, c) {
      const breath = breathe();
      for (let i = 0; i < RAYS.length; i++) {
        const strength = 0.5 + 0.5 * Math.sin(t * 0.75 + i * 2.3);
        g.save();
        g.translate(SUN[0], SUN[1]);
        g.rotate(((RAYS[i] + 7 * Math.sin(t * 0.9 + i * 1.9)) * Math.PI) / 180);
        g.globalAlpha = 0.14 + 0.24 * strength;
        g.drawImage(band, -60, -360, 120, 360);
        g.restore();
      }
      g.globalAlpha = 0.5 + 0.12 * breath;
      g.fillStyle = glow;
      g.beginPath();
      g.arc(SUN[0], SUN[1], 46, 0, TAU);
      g.fill();
      g.globalAlpha = 0.25 + 0.08 * breath;
      g.fillStyle = c.paleS;
      g.beginPath();
      g.arc(SUN[0], SUN[1], 16 + 1.5 * breath, 0, TAU);
      g.fill();
    }

    // The energy in the sky: one continuous soft path up the sky, with three comets that climb it from the lead car. Each comet
    // is three dashes sharing one head: a long trail, a shorter middle and a short bright core, so the tail thins out.
    // Motes drift beside the ribbon, staggered so they never move as one.
    function energy(g, c) {
      g.lineJoin = "round";
      g.lineCap = "round";
      g.strokeStyle = c.blueS;
      g.lineWidth = 4;
      g.globalAlpha = 0.16 + 0.05 * breathe();
      g.stroke(ribbonPath);
      g.strokeStyle = c.paleS;
      g.lineWidth = 1.1;
      g.globalAlpha = 0.26;
      g.stroke(ribbonPath);
      const period = total + 1000; // longer than the ribbon, so each dash is the only one on it
      for (const phase of COMETS) {
        const head = wrap(t / FLOW + phase, 1) * total;
        for (const [len, w, a, colour] of [[64, 6, 0.22, c.blueS], [34, 2.6, 0.55, c.paleS], [12, 1.4, 1, c.paleS]]) {
          // The pattern is shifted so the dash covers [head - len, head] along the ribbon.
          g.setLineDash([len, period - len]);
          g.lineDashOffset = wrap(len - head, period);
          g.lineWidth = w;
          g.strokeStyle = colour;
          g.globalAlpha = a;
          g.stroke(ribbonPath);
        }
      }
      g.setLineDash([]);
      g.fillStyle = c.paleS;
      for (let m = 0; m < 7; m++) {
        const [x, y] = at(path, cum, wrap(t / 5.5 + m / 7, 1) * total);
        g.globalAlpha = 0.2 + 0.55 * Math.pow(Math.max(0, Math.sin(t * 2 + m * 1.7)), 2);
        g.beginPath();
        g.arc(x + 7 * Math.sin(t * 1.3 + m * 2.1), y + 5 * Math.cos(t * 0.9 + m * 1.7), 0.7, 0, TAU);
        g.fill();
      }
    }

    // The river: the sun's column first, then glints that flicker and sway on their own rhythm. Everything stays inside the river.
    function water(g, c) {
      g.save();
      g.clip(WATER_PATH);
      const breath = breathe(), wob = Math.sin(t * 1.4) * 5;
      for (const [wd, al] of [[12, 0.3], [20, 0.18], [30, 0.09]]) {
        g.globalAlpha = al * (0.8 + 0.2 * breath);
        g.fillStyle = shine;
        g.fillRect(SUN[0] - wd / 2 + wob, 250, wd, 36);
      }
      g.lineCap = "round";
      for (const q of GLINTS) {
        const sp = Math.pow(Math.max(0, Math.sin(t * q.rate + q.phase)), 4);
        const x = q.x + 4 * Math.sin(t * 1.5 + q.phase);
        const colour = Math.abs(q.x - SUN[0]) < 28 ? c.warmS : c.paleS;
        const a = (0.12 + 0.85 * sp) * (0.4 + 0.6 * q.near);
        const L = q.len * (0.5 + 0.5 * sp);
        // Three nested strokes make a spike that tapers: a long faint halo, a middle and a short bright core.
        for (const [reach, w, share] of [[1, 1.6, 0.25], [0.6, 0.9, 0.6], [0.25, 0.6, 1]]) {
          g.globalAlpha = a * share;
          g.strokeStyle = colour;
          g.lineWidth = w;
          g.beginPath();
          g.moveTo(x - L * reach, q.y);
          g.lineTo(x + L * reach, q.y);
          g.stroke();
        }
      }
      g.restore();
    }

    // A quieter reflection in the rooftop puddle: a faint sheen with two slow rings.
    function puddle(g, c) {
      const px = 610, py = 336;
      g.save();
      g.globalAlpha = 0.12;
      g.fillStyle = c.paleS;
      g.beginPath();
      g.ellipse(px, py, 16, 3, 0, 0, TAU);
      g.fill();
      g.strokeStyle = c.paleS;
      g.lineWidth = 0.7;
      for (let j = 0; j < 2; j++) {
        const f = wrap(t / 3.6 + j * 0.5, 1), rad = 4 + 22 * f;
        g.globalAlpha = 0.16 * (1 - f);
        g.beginPath();
        g.ellipse(px, py, rad, rad * 0.2, 0, 0, TAU);
        g.stroke();
      }
      g.globalAlpha = 0.3 * (0.5 + 0.5 * Math.sin(t * 1.9));
      g.fillStyle = c.paleS;
      g.fillRect(px + 12 * Math.sin(t * 0.7) - 2, py - 0.4, 4, 0.8);
      g.restore();
    }

    // Wind flecks drifting across the sky.
    function flecks(g, c) {
      g.save();
      g.strokeStyle = c.paleS;
      g.lineWidth = 0.9;
      for (let j = 0; j < 12; j++) {
        const x = wrap(j * 83.7 - t * (14 + (j % 4) * 6), 1000) - 20;
        const y = 24 + ((j * 47) % 140);
        g.globalAlpha = 0.25 * (0.5 + 0.5 * Math.sin(t * 1.1 + j));
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x - 8 - (j % 3) * 2, y + 1.4);
        g.stroke();
      }
      g.restore();
    }

    // The train canvas in the painting's pixel space: one painted pixel is fx by fy box pixels, times the screen density.
    function base() {
      const { k, fx, fy, ox, oy } = view;
      tc.setTransform(k * fx, 0, 0, k * fy, k * ox, k * oy);
    }
    // Puts painted pixels on the rail: the painted point (anchorU, anchorV) lands on the rail at x = X, the sprite is g times its
    // painted size, and its base is sheared from the slope it is painted at onto the rail's slope there.
    // Sets the transform so painted pixels land on the train canvas. A strip is source columns ua..ub, its bottom running from
    // ba to bb (painted), and its two ends land on the rail at xl and xr. The vertical scale sc is fixed for one strip.
    function aff(ua, ub, ba, bb, xl, xr, sc) {
      base();
      const spread = (xr - xl) / (ub - ua);
      const shear = (railY(xr) - railY(xl) - (bb - ba) * sc) / (ub - ua);
      tc.transform(spread, shear, 0, sc, xl - ua * spread, railY(xl) - ba * sc - ua * shear);
    }
    // A piece of the train: source columns u0..u1 with bottoms b0..b1, from x=xa to x=xb. It is cut into strips of `step` columns,
    // each clipped to the painted outline. Neighbouring strips share their ends exactly, so nothing shows between them.
    function piece(clip, u0, u1, b0, b1, xa, xb, scFixed, step) {
      const f = v => (v - u0) / (u1 - u0);
      for (let ua = u0; ua < u1; ua += step) {
        const ub = Math.min(ua + step, u1);
        const xl = xa + (xb - xa) * f(ua), xr = xa + (xb - xa) * f(ub);
        const ba = b0 + (b1 - b0) * f(ua), bb = b0 + (b1 - b0) * f(ub);
        tc.save();
        aff(ua, ub, ba, bb, xl, xr, scFixed ?? scaleAt(xl));
        tc.clip(clip);
        tc.drawImage(img, ua, 340, ub - ua, 46, ua, 340, ub - ua, 46);
        tc.restore();
      }
    }
    // The train: the cab's nose, then the cars behind it, each one 96 world units long, all in perspective and anchored on the rail.
    // Each car takes its own slot, so a car's far end is the next car's near end. The cars between the view's left edge and the
    // window band's far end are drawn; past the beam, only the narrow band of windows under the arch shows them.
    function drawTrain(d, leftS) {
      const sFirst = 27 - d;
      tc.setTransform(1, 0, 0, 1, 0, 0);
      tc.clearRect(0, 0, train.width, train.height);
      base();
      tc.save();
      tc.beginPath();
      tc.rect(-4000, 0, CAB_X + 4000, 640);
      tc.moveTo(834, 347); tc.lineTo(1131, 329); tc.lineTo(1260, 321); tc.lineTo(1260, 335); tc.lineTo(1131, 344); tc.lineTo(834, 368);
      tc.closePath(); // the window band under the arch, past the beam
      tc.clip();
      // The nose runs from the front (world distance -d) to the first car, and takes the first car's scale so it stays upright.
      const xn = worldX(-d), x0 = worldX(sFirst), g = scaleAt(x0);
      piece(NOSE_PATH, 708, 735, 386, 384, xn, x0, g, 9);
      base();
      tc.drawImage(lamp, xn - 3 * g, railY(xn) - 26 * g, 12 * g, 12 * g); // the headlight, on the moving front
      const sCab = worldS(1260); // the cars run on to the band's far end; CAB_X stays for the source texture mapping
      for (let n = Math.max(0, Math.floor((leftS - sFirst) / CAR_LEN) - 1); ; n++) {
        const sl = sFirst + CAR_LEN * n;
        if (sl >= sCab) break;
        const xl = worldX(sl), xr = worldX(sl + CAR_LEN);
        piece(CAR_PATH, 735, CAB_X, 384, 373, xl, xr, null, 13);
        tc.save();
        aff(735, CAB_X, 384, 373, xl, xr, scaleAt(xl));
        tc.fillStyle = seam;
        tc.fillRect(735, 346, 1.6, 38); // the door joint at the car's front
        tc.restore();
      }
      // Still clipped to the band: redraw the bridge's vertical bars over the cars, from the painting.
      base();
      for (const x of [856, 880, 904, 925, 946, 965, 984, 1003, 1021, 1039, 1056, 1073, 1088, 1103, 1118, 1131, 1156, 1179, 1217, 1248]) {
        tc.drawImage(img, x - 2, 319, 4, 53, x - 2, 319, 4, 53);
      }
      // The diagonal truss: three narrow strips, clipped from the painting once more.
      const truss = new Path2D();
      for (const quad of [[[830, 367], [894, 317], [899, 323], [835, 374]], [[831, 333], [858, 363], [854, 367], [828, 340]], [[1079, 300], [1084, 296], [1124, 346], [1117, 350]]]) {
        const q = new Path2D();
        q.moveTo(quad[0][0], quad[0][1]);
        for (const [px, py] of quad.slice(1)) q.lineTo(px, py);
        q.closePath();
        truss.addPath(q);
      }
      tc.save();
      tc.clip(truss);
      tc.drawImage(img, 0, 0);
      tc.restore();
      tc.restore();
    }
    // The poles and the signal, copied from the painting on top of the train, so they stay in front of it.
    function poles() {
      base();
      for (const [x, y, w, h] of POLES) tc.drawImage(img, x, y, w, h, x, y, w, h);
    }
    // Glints run along the rails in the train's direction, each on its own timing.
    function rails(c, g) {
      base();
      tc.lineCap = "round";
      tc.strokeStyle = c.warmS;
      tc.lineWidth = 0.9;
      for (let j = 0; j < 5; j++) {
        const x = CAB_X - wrap(t * 70 + j * 131, 430);
        const y = railY(x) + 2.5 * g;
        tc.globalAlpha = 0.12 + 0.4 * Math.pow(Math.max(0, Math.sin(t * 1.6 + j * 2.3)), 2);
        tc.beginPath();
        tc.moveTo(x - 4 * g, y);
        tc.lineTo(x + 4 * g, y);
        tc.stroke();
      }
      tc.globalAlpha = 1;
    }
    // The energy from the train: three blue threads rise from the first car's roof, sway sideways, and carry a cyan-white
    // head with a tapered trail. Each head climbs its own curve on its own timing and fades in and out at the ends.
    function lift(c, RX, RY) {
      base();
      tc.lineCap = "round";
      tc.strokeStyle = c.blueS;
      for (let i = 0; i < 3; i++) {
        const x0 = RX + 2 * i, y0 = RY;
        const x1 = RX - 14 + 16 * Math.sin(t * 0.9 + i * 2.1), y1 = RY - 56;
        const x2 = RX - 46 + 20 * Math.sin(t * 0.7 + i * 2.6 + 1), y2 = RY - 100;
        const x3 = RX - 62 - 8 * i + 10 * Math.sin(t * 0.5 + i), y3 = RY - 150 - 12 * i;
        const h = wrap(t * 0.42 + i / 3, 1), N = 10;
        const fadeIn = Math.sin(Math.PI * h);
        let px = x0, py = y0;
        for (let j = 1; j <= N; j++) {
          const s = Math.max(0, h - 0.34 * (1 - j / N));
          const x = bez(x0, x1, x2, x3, s), y = bez(y0, y1, y2, y3, s);
          const f = j / N; // 0 at the tail, 1 at the head
          tc.globalAlpha = (0.05 + 0.5 * f * f) * fadeIn;
          tc.lineWidth = 0.4 + 1.6 * f;
          tc.beginPath();
          tc.moveTo(px, py);
          tc.lineTo(x, y);
          tc.stroke();
          px = x;
          py = y;
        }
        tc.fillStyle = c.blueS;
        tc.globalAlpha = 0.35 * fadeIn;
        tc.beginPath();
        tc.arc(px, py, 3.2, 0, TAU);
        tc.fill();
        tc.fillStyle = c.paleS;
        tc.globalAlpha = 0.95 * fadeIn;
        tc.beginPath();
        tc.arc(px, py, 1.1, 0, TAU);
        tc.fill();
      }
      tc.globalAlpha = 1;
    }

    function draw() {
      const { k, sx, sy, ox, oy } = view;
      const c = { warmS: rgba(col.warm, 1), paleS: rgba(col.pale, 1), blueS: rgba(col.blue, 1) };
      const m = [k * sx, 0, 0, k * sy, k * ox, k * oy];
      // The sky goes on its own layer, clipped to the painting's view. It fades out just below the skyline, so no edge is cut.
      sky.setTransform(1, 0, 0, 1, 0, 0);
      sky.clearRect(0, 0, sky.canvas.width, sky.canvas.height);
      sky.setTransform(...m);
      sky.save();
      sky.beginPath();
      sky.rect(0, 0, VIEW_W, VIEW_H);
      sky.clip();
      sky.globalCompositeOperation = "lighter";
      sunlight(sky, c);
      sky.globalAlpha = 1;
      sky.globalCompositeOperation = "destination-in";
      sky.fillStyle = fade;
      sky.fillRect(0, 0, VIEW_W, VIEW_H);
      sky.restore();
      // The layers are added together on the canvas; the page's screen blend then lays the light over the painting.
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.globalCompositeOperation = "lighter";
      ctx.drawImage(sky.canvas, 0, 0);
      ctx.setTransform(...m);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, VIEW_W, VIEW_H);
      ctx.clip();
      energy(ctx, c);
      water(ctx, c);
      puddle(ctx, c);
      flecks(ctx, c);
      ctx.restore();
      // The train, under the light. Until the painting has loaded it stays hidden, so the page shows the painting alone.
      const ready = img.complete && img.naturalWidth > 0;
      train.hidden = !ready;
      if (!ready) return;
      const d = SPEED * t, X0 = worldX(27 - d), g = scaleAt(X0);
      drawTrain(d, worldS(view.srcL));
      poles();
      rails(c, g);
      lift(c, X0 + 25 * g, railY(X0) - 46 * g);
    }

    const onResize = () => {
      if (on) measure();
    };
    let ro = null;
    if (typeof ResizeObserver === "function") {
      ro = new ResizeObserver(onResize);
      ro.observe(box);
    }
    window.addEventListener("resize", onResize);

    return {
      // Driven by the mission's frame(dt). The clock is capped so a long pause never jumps the light or the train.
      frame(dt) {
        if (!on || !view || !col) return;
        t += Math.min(Math.max(dt, 0), 0.25);
        draw();
      },
      // Each arrival starts the light and the train from the beginning. The first frame is drawn at once.
      show(flag) {
        flag = !!flag;
        if (flag === on) return;
        on = flag;
        if (on) {
          t = 0;
          build();
          measure();
          if (view && col) draw();
        } else {
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          tc.setTransform(1, 0, 0, 1, 0, 0);
          tc.clearRect(0, 0, train.width, train.height);
          train.hidden = true;
        }
      },
      dispose() {
        on = false;
        window.removeEventListener("resize", onResize);
        ro?.disconnect();
        train.remove();
      },
    };
  }

  Deck.firstTrainArt = { sunrise };
})();
