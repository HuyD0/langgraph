// ---------- the street: the Frame phase's own scene ----------
// While Home offers a lesson of the first phase (or says it was finished today), the welcome stands on this
// snowy street instead of the rooftops. The hotel has one window for each lesson of the module "use-case":
// a finished lesson's window is lit and stays lit, the next lesson's glows softly, and the others are dark.
// Pressing the scene's button flies in through that window (streetFlight), and the done screen shows the
// window's light coming on (streetDone). page/street.css draws and moves all of it. It is all decoration:
// aria-hidden, and it never takes a tap. What it shows comes from saved progress; nothing new is saved.

const STREET_MODULE = "use-case";
// Where each lesson's window is on the painting, in lesson order: the centre and size of its
// painted frame, on a picture 1000 wide and 667 high.
const ST_FRAME = [1000, 667];
const ST_WINDOWS = [[639.8, 273.3, 46.2, 90.7], [640.7, 454.8, 43.6, 97.1], [557.1, 276.7, 23.1, 74.2], [556.9, 425.4, 22.7, 80.7], [513.4, 277.4, 20.7, 67.3], [513.6, 409.8, 17.8, 71.1], [782.8, 271.8, 54.4, 109.8]];
const streetLessons = () => MOD[STREET_MODULE] ? MOD[STREET_MODULE].lessons.slice(0, ST_WINDOWS.length) : [];
const streetHas = id => !!id && phaseIdx(id) === 0;
// Which lesson the welcome's scene is about: the one offered, or on a done day the one just finished. With no
// lesson left (tid is null) the path is complete, and the rooftops stay.
const streetScene = (tid, dawn, finished) => !!tid && streetHas(dawn ? finished : tid);
// One state for each window: "st-lit" (done), "st-next" (the lesson offered now) or "" (dark).
const streetLights = next => streetLessons().map(id => isDoneL(id) ? "st-lit" : id === next ? "st-next" : "");

const stShare = (n, of) => +(n / of * 100).toFixed(3) + "%";
function streetWindow([x, y, w, h], n, state) {
  const [W, H] = ST_FRAME;
  const pane = uiNode("span", "st-win st-w" + (n + 1) + (state ? " " + state : ""), uiNode("b"), uiNode("i", "st-night"), uiNode("i", "st-lamp"));
  for (const [k, v] of [["left", stShare(x - w / 2, W)], ["top", stShare(y - h / 2, H)], ["width", stShare(w, W)], ["height", stShare(h, H)]]) pane.style.setProperty(k, v);
  return pane;
}
// The painting: the street, and the hotel with its windows standing in front of it. Both planes are the same
// size and in the same place, so they fit together at rest and part a little when they move at their own rates.
function streetArt(lights) {
  const art = uiNode("div", "st-art", uiNode("div", "wl-par st-far"), uiNode("div", "wl-par st-near", ...lights.map((state, n) => streetWindow(ST_WINDOWS[n], n, state))));
  art.setAttribute("aria-hidden", "true");
  return art;
}
const streetSnow = where => uiNode("div", "wl-layer wl-par st-snow " + where, uiNode("i"));
// The welcome's scene, moved to the street. The hero and the dark side for the words are the welcome's own and are left alone.
function streetDress(scene, lights) {
  const one = sel => scene.querySelector(sel);
  for (const sel of [".wl-neons", ".wl-motes", ".wl-flash"]) one(sel).remove();
  scene.prepend(streetArt(lights));
  one(".wl-rain.back").replaceWith(streetSnow("back"));
  one(".wl-rain.front").replaceWith(streetSnow("front"));
  one(".wl-figure").before(uiNode("div", "wl-layer wl-par st-sky", uiNode("i", "st-crane")));
}

// ---- the flight ----
// The lesson itself opens at once, underneath. This plays on top of it: the street comes closer, the paper crane
// goes in at the window, and the window's light fills the screen and clears over the lesson. It never takes a
// tap, so a press goes straight to the lesson, and any press or key, or a hidden tab, ends it there and then.
let streetEnd = null;  // ends the flight that is playing
// How long (ms) a slow device may take to draw the first frame.
const STREET_LATE = 1000;
// The scene's one button. For a lesson of the first phase this opens it, exactly as any other button does, then
// plays the flight over it; for anything else it does nothing and says so, and the page opens the lesson as usual.
function streetOpen(button) {
  const id = knownLesson(button.dataset.open), fly = streetFlight(id);
  if (!fly) return false;
  openLesson(id);
  fly();
  return true;
}
// Asked while Home is still on screen, to see where the window is. It gives back what plays the flight, or null.
function streetFlight(id) {
  if (!streetHas(id) || !motionOn()) return null;
  const n = Math.max(0, streetLessons().indexOf(id)), brief = started(id);  // a later Frame lesson has no window of its own: it goes in at the first
  const seen = document.querySelector(`#home .st-win.st-w${n + 1}`), r = seen && seen.getBoundingClientRect();
  return () => streetFly(n, brief, r ? [r.left + r.width / 2, r.top + r.height / 2] : [innerWidth * .6, innerHeight * .35]);
}
// How the painting covers the screen with window n as near as it can be to `from`, and how far that window then has to travel to the middle.
function streetAim(n, from, vw, vh) {
  const [W, H] = ST_FRAME, [x, y] = ST_WINDOWS[n], width = Math.max(vw, vh * W / H) * 1.04, height = width * H / W;
  const left = Math.min(0, Math.max(vw - width, from[0] - x / W * width)), top = Math.min(0, Math.max(vh - height, from[1] - y / H * height));
  return { width, left, top, dx: vw / 2 - left - x / W * width, dy: vh / 2 - top - y / H * height };
}
function streetFly(n, brief, from) {
  if (streetEnd) streetEnd();
  const aim = streetAim(n, from, innerWidth, innerHeight), [x, y] = ST_WINDOWS[n];
  const art = streetArt(streetLessons().map((id, k) => k === n || isDoneL(id) ? "st-lit" : ""));
  const fly = uiNode("div", "st-fly" + (brief ? " brief" : ""), art, uiNode("i", "st-crane"), uiNode("i", "st-light"));
  fly.setAttribute("aria-hidden", "true");
  for (const [k, v] of [["width", aim.width], ["left", aim.left], ["top", aim.top]]) art.style.setProperty(k, v.toFixed(1) + "px");
  for (const [k, v] of [["--wx", stShare(x, ST_FRAME[0])], ["--wy", stShare(y, ST_FRAME[1])], ["--dx", aim.dx.toFixed(1) + "px"], ["--dy", aim.dy.toFixed(1) + "px"]]) fly.style.setProperty(k, v);
  // It is over when the light has cleared, however late the browser drew its first frame: a clock started here could take
  // the light away while it is still full, which is a flash. The timer is only for a flight that never gets to its end.
  const stop = new AbortController(), timer = setTimeout(() => streetEnd && streetEnd(), tokenMs(brief ? "--dur-flight-again" : "--dur-flight") + STREET_LATE);
  fly.addEventListener("animationend", e => { if (e.target === fly && streetEnd) streetEnd(); }, { signal: stop.signal });
  streetEnd = () => { streetEnd = null; clearTimeout(timer); stop.abort(); fly.remove(); };
  for (const type of ["pointerdown", "keydown", "wheel"]) addEventListener(type, () => streetEnd && streetEnd(), { capture: true, passive: true, signal: stop.signal });
  document.addEventListener("visibilitychange", () => streetEnd && streetEnd(), { signal: stop.signal });
  document.body.append(fly);
}

// ---- the done screen ----
// A finished lesson that has a window: its picture is the hotel, and that window's light comes on. Null for every other lesson.
function streetDone(id) {
  const n = streetLessons().indexOf(id);
  if (n < 0) return null;
  const art = streetArt(streetLessons().map(x => isDoneL(x) ? "st-lit" : ""));
  art.querySelector(".st-win.st-w" + (n + 1)).classList.add("st-new");
  return art;
}
