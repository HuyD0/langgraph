// The fixed camera shared by Friday and Night Watch. The canvas and painting share the same view box and
// cover crop. All coordinates below are measured on the 1915 × 821 painting.
Deck.viaduct = function (canvas, dispatch) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return { sync() {} };
  const root = getComputedStyle(document.documentElement);
  const ink = name => root.getPropertyValue("--" + name).trim();
  const [dark, shadow, slate, steel, water, teal, sky, paper, gold, pink, violet] =
    ["tour-ink", "tour-shadow", "tour-slate", "tour-steel", "tour-water", "tour-teal",
     "sky-rim", "sky-title", "tour-lamp", "city-orchid", "tour-violet"].map(ink);
  const { sin, cos, PI } = Math;

  function glow(x, y, w, h, color, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(w, h);
    const light = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    light.addColorStop(0, color);
    light.addColorStop(1, "transparent");
    ctx.fillStyle = light;
    ctx.globalAlpha = alpha;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }

  // A train moves at constant speed along the curve. Its apparent length,
  // track height and the depth of the visible cab change with distance.
  const track = x => 350 + .000075 * (x - 300) ** 2;
  const height = x => 19 + .000058 * x * x;
  const project = u => 780 * Math.tan(Math.min(1.25, Math.max(-.25, u)));
  function carriage(left, right, index) {
    const front = index === 0;
    const length = right - left;
    const h = height(right), y = track(right);
    const alpha = Math.min(1, .73 + right / 4000);
    const point = (x, z) => {
      const pos = left + length * x;
      return [pos, track(pos) - height(pos) * z];
    };
    function band(start, end, bottom, top, color, brightness = 1) {
      ctx.beginPath();
      ctx.moveTo(...point(start, top));
      ctx.lineTo(...point(end, top));
      ctx.lineTo(...point(end, bottom));
      ctx.lineTo(...point(start, bottom));
      ctx.closePath();
      ctx.globalAlpha = alpha * brightness;
      ctx.fillStyle = color;
      ctx.fill();
    }
    band(0, 1, 0, .96, dark);
    band(.012, .988, .12, .95, slate);
    band(.014, .985, .57, .87, steel, .11);
    band(.014, .985, .18, .26, dark, .30);
    for (const x of [.07,.79]) {
      band(x, x+.15, .019, .11, shadow);
      band(x+.016, x+.14, .029, .066, slate, .55);
    }
    band(.025, .96, .94, .985, shadow);
    band(.12, .39, .97, 1.015, slate);
    band(.58, .85, .97, 1.015, slate);
    band(.014, .985, .87, .925, steel, .56);
    band(.014, .985, .275, .36, water);
    band(.014, .985, .36, .375, teal, .44);
    band(.014, .985, .125, .162, shadow);
    band(.014, .985, .17, .18, steel, .56);
    for (let i=0; i<4; ++i) {
      const a = .03 + i*.24;
      // Recessed sliding doors, two lit panes and a wider passenger window.
      band(a, a+.085, .17, .843, shadow);
      band(a+.004, a+.081, .20, .82, slate);
      band(a+.041, a+.044, .18, .82, dark);
      for (const b of [a+.012, a+.051]) band(b, b+.023, .49, .765, sky, .48);
      const brightness = .58 + .12 * sin(index*14+i*9);
      band(a+.099, a+.219, .434, .807, dark);
      band(a+.105, a+.214, .46, .783, sky, brightness);
      band(a+.106, a+.213, .737, .778, paper, .42);
      band(a+.157, a+.162, .455, .78, shadow, .75);
      band(a+.108, a+.204, .465, .53+.055*cos(index+i), slate, .47);
      band(a+.124, a+.132, .51, .73, paper, .21);
      band(a+.181, a+.190, .535, .728, paper, .13);
      band(a+.013, a+.073, .794, .811, steel, .60);
      band(a+.104, a+.128, .84, .862, steel, .68);
    }
    if (!front) return;

    // The cab's far edge sits on the other rail. Both headlamps illuminate
    // the carriage and wet rails. The painted signal is masked out below.
    ctx.save();
    ctx.translate(right-1, y);
    ctx.scale(h, h);
    function face(x, top, w, depth, r, color, strength=1) {
      ctx.beginPath();
      ctx.roundRect(x, top, w, depth, r);
      ctx.fillStyle = color;
      ctx.globalAlpha = alpha * strength;
      ctx.fill();
    }
    face(0,-.99,.72,.94,.08,dark);
    face(.012,-.966,.70,.82,.075,steel);
    face(.034,-.921,.66,.52,.045,shadow);
    face(.06,-.805,.61,.36,.015,water,.47);
    face(.07,-.798,.265,.34,.01,slate);
    face(.08,-.79,.23,.31,.01,sky,.16);
    face(.386,-.798,.253,.34,.01,shadow);
    face(.395,-.79,.232,.31,.01,sky,.13);
    face(.19,-.90,.34,.057,.01,water,.89);
    for(let i=0; i<7;i++) face(.213+.043*i,-.892,.03,.03,.004,sky,.8);
    face(.028,-.941,.66,.017,.008,paper,.54);
    face(.033,-.422,.65,.021,.006,dark);
    face(.061,-.307,.602,.093,.023,slate);
    face(.24,-.296,.24,.072,.012,dark);
    face(.282,-.278,.156,.025,.008,steel,.55);
    face(.06,-.185,.593,.019,.008,shadow,.8);
    face(.158,-.104,.404,.019,.008,steel,.5);
    face(.019,-.389,.682,.054,.005,water);
    face(.137,-.121,.46,.115,.014,shadow);
    face(.263,-.092,.19,.087,.012,dark);
    ctx.globalCompositeOperation="lighter";
    for (const x of [.116,.596]) {
      face(x-.045,-.294,.09,.064,.012,gold);
      glow(x,-.26,.18,.17,gold,.48);
      glow(x+.11,.012,.26,.033,gold,.32);
    }
    ctx.restore();
  }

  // Cut openings in the train layer so the painted gantries, red lamps
  // and the post at the right stay in front of every passing carriage.
  const trackMask = new Path2D();
  trackMask.rect(0, 0, 1915, 821);
  for (const [x, width] of [[130,4],[219,4],[322,6],[431,5],[550,6],[667,6],[789,7],[917,11],[1129,16]]) {
    trackMask.rect(x, 225, width, 242);
  }
  for (const x of [1180,1549]) {
    trackMask.rect(x-3, 388, 6, 95);
    trackMask.roundRect(x-9, 356, 18, 32, 8);
  }
  trackMask.moveTo(1687,200);
  trackMask.lineTo(1768,200);
  trackMask.lineTo(1751,615);
  trackMask.lineTo(1660,615);
  trackMask.closePath();
  function train(t) {
    const u = (.883 + t * .064) % 2.29;
    ctx.save();
    ctx.clip(trackMask,"evenodd");
    for (let i=7; i>=0; --i) {
      const end = u - i*.123;
      if (end < 0 || end > 1.32) continue;
      carriage(project(end-.122), project(end), i);
    }
    ctx.restore();
  }

  // Highlights travel along the existing painted filaments. Leave all
  // decisions and the signal independent of the animation clock.
  const path = new Path2D("M327 308 Q349 298 379 316 T463 307 T542 304 Q566 263 601 296 T677 293 Q709 269 741 289 T818 254 Q845 239 871 279 Q894 279 917 234 Q962 179 998 232 T1081 226 C1164 91 1263 54 1333 125 S1459 162 1516 88 Q1564 40 1668 12");
  function lights(t) {
    ctx.save();
    ctx.globalCompositeOperation="lighter";
    for (const [x,y,w,h] of [[624,328,32,19],[180,275,17,32],[1634,375,21,15]]) {
      const pulse = .5 + .5*sin(t*1.12+x);
      ctx.fillStyle = pulse>.5 ? sky : pink;
      ctx.globalAlpha = .42 * Math.abs(2*pulse-1);
      ctx.fillRect(x,y,w,h);
      glow(x+w/2,y+h/2,w*2,h*3,sky,.32*pulse);
      glow(x+w/2,y+h/2,w*2,h*3,pink,.32*(1-pulse));
    }
    ctx.lineCap="round";
    for (const [width, strength, length, speed, offset] of [[32,.07,130,100,0],[16,.12,100,100,0],[7,.2,75,100,0],[2,.38,46,100,0],[1,.38,32,145,240]]) {
      ctx.setLineDash([length,445-length]);
      ctx.lineDashOffset = offset-t*speed+length/2;
      ctx.globalAlpha = strength;
      ctx.strokeStyle = width>3 ? teal : sky;
      ctx.lineWidth = width;
      ctx.stroke(path);
    }
    ctx.setLineDash([]);
    for (let i=0; i<18; i++) {
      const x=1100+((i*47+t*28)%532);
      const y=142+57*sin((x-920)/87)-.12*(x-1100)+12*sin(2*t+i);
      glow(x,y,3,3,teal,.28+.23*sin(t*2+i));
    }
    ctx.restore();
  }

  function rain(t) {
    ctx.save();
    ctx.globalCompositeOperation="lighter";
    for (let i=0;i<220;i++) {
      const near = (i*31%71)/71;
      const y = (i*117.2+t*(270+480*near))%870;
      const x = (i*733.1+19*sin(i))%1945-y*.072;
      ctx.globalAlpha=.052+.13*near;
      ctx.strokeStyle=sky;
      ctx.lineWidth=.48+.68*near;
      ctx.beginPath();
      ctx.moveTo(x,y);
      ctx.lineTo(x-1.5*near,y+9+14*near);
      ctx.stroke();
    }
    // Broken streaks and perspective rings, confined to the three wet
    // patches at the bottom of the frame. Each impact starts a second wave.
    for (const [cx,cy,rx,ry,color] of [[1112,661,160,36,sky],[1345,704,214,63,teal],[445,695,76,22,violet]]) {
      for(let i=1;i<=24;i++){
        const x=cx+rx*sin(i*64+cy), y=cy+ry*cos(i*7);
        const pulse=sin(t*2.4+i*41);
        glow(x,y,17+10*pulse,2,color,.13+.11*pulse);
      }
      for(let i=0;i<5;i++){
        const age=t*.73+i*.23+cx, n=Math.floor(age);
        const x=cx+rx*.93*sin(i*7.7+n*3.7), y=cy+ry*cos(n*2.4+i);
        const p=age-n;
        if (p<.13) glow(x,y,5,6,color,.44*(1-p/.13));
        for(const delay of [0,.19]){
          const f=p-delay;
          if(f<=0) continue;
          const r=2+32*Math.sqrt(f);
          ctx.strokeStyle=color;
          ctx.lineWidth=1.75;
          ctx.globalAlpha=.54*(1-p)**2;
          ctx.beginPath();
          ctx.ellipse(x,y,r,r*.19,0,0,2*PI);
          ctx.stroke();
        }
      }
    }
    ctx.restore();
  }

  const dialog = canvas.closest("dialog");
  let frame, last, time=0, departedAt;
  // The signal room holds a train at the platform until the crew receives its report.
  // Friday keeps its continuous loop, independent of the player's decisions.
  function journey() {
    if (!dispatch) return time;
    if (!dispatch.ready()) departedAt=undefined;
    else departedAt ??= time;
    return 1.4 + (departedAt === undefined ? 0 : Math.min(20,(time-departedAt)*2.7));
  }
  function draw() {
    ctx.clearRect(0,0,1915,821);
    lights(time);
    train(journey());
    rain(time);
  }
  function tick(now) {
    if (now-last >= 1000/30) {
      time += Math.min(.1,(now-last)/1000);
      last=now;
      draw();
    }
    frame=requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    if (!dialog.open || document.hidden || dialog.querySelector("#shift-film, #friday-notes[open]")) return;
    const scale=canvas.clientWidth<900 ? .5 : 1;
    canvas.width=Math.ceil(1915*scale);
    canvas.height=Math.ceil(821*scale);
    ctx.setTransform(scale,0,0,scale,0,0);
    draw();
    last=performance.now();
    if (dispatch || !Deck.state.still) frame=requestAnimationFrame(tick);
  }
  document.addEventListener("visibilitychange",sync);
  dialog.querySelector("#friday-notes")?.addEventListener("close",sync);
  return {sync};
};
