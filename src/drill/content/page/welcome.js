// ---------- the welcome: Home's top ----------
// The night scene behind the greeting, today's four steps, three picture cards and the six cities.
// page/welcome.css draws and moves all of it; renderHome decides the words. The scene is decoration
// (aria-hidden) and never takes a tap, so nothing here can cover or delay the lesson title or the button.

// One mote of light: where it starts across the scene (%), its size (px), its share of --dur-mote,
// how far into its rise it already is (ms), how far it drifts sideways (px), and its colour token.
const WL_MOTES = [[60, 7, 1.16, 10900, 23, "fx-cyan"], [42, 7, .9, 8600, -12, "fx-mix"], [40, 7, 1.13, 9700, -25, "sky-rim"], [95, 9, 1.08, 9100, -32, "fx-cyan"],
  [34, 5, 1.17, 8400, 18, "fx-cyan"], [65, 9, .78, 100, -22, "fx-mix"], [57, 7, 1.25, 11800, 18, "fx-cyan"], [64, 4, .63, 10700, 13, "fx-mix"],
  [56, 4, 1.15, 0, -34, "fx-cyan"], [61, 9, .85, 1000, -30, "fx-mix"]];
// The scene's layers, back to front (the city itself is the banner's ::before). Fixed markup: no lesson text, nothing saved.
const WL_SCENE = `<div class="wl-layer wl-par wl-neons"><i class="wl-neon n1"></i><i class="wl-neon n2"></i><i class="wl-neon n3"></i></div>
  <div class="wl-layer wl-par wl-haze"></div>
  <div class="wl-layer wl-par wl-rain back"><span><i></i></span></div>
  <div class="wl-layer wl-scrim"></div>
  <div class="wl-layer wl-par wl-figure"><div class="wl-figure-in"><div class="wl-breathe"><i class="wl-cut"></i><i class="wl-blink"></i><i class="wl-glint"></i><span class="wl-orb"><b></b><u></u></span></div></div></div>
  <div class="wl-layer wl-shade"></div>
  <div class="wl-layer wl-par wl-mist"></div>
  <div class="wl-layer wl-par wl-rain front"><span><i></i></span></div>
  <div class="wl-layer wl-par wl-motes">${WL_MOTES.map(([x, s, k, dl, dx, c]) => `<span class="wl-mote" style="--x:${x}%;--s:${s}px;--k:${k};--dl:-${dl}ms;--dx:${dx}px;--c:var(--${c})"></span>`).join("")}</div>
  <div class="wl-layer wl-flash"></div>`;
let wlAt = [0, 0], wlFrame = 0;  // where a desktop pointer is over the page, from -1 to 1 each way; the scene's layers lean away from it
function welcomeScene() {
  const scene = uiNode("div", "wl-scene");
  scene.setAttribute("aria-hidden", "true");
  scene.innerHTML = WL_SCENE;
  return scene;
}
function welcomeLean(hero) {
  hero.style.setProperty("--mx", wlAt[0].toFixed(3));
  hero.style.setProperty("--my", wlAt[1].toFixed(3));
}
$("home").addEventListener("pointermove", e => {
  if (e.pointerType === "touch") return;  // a phone has no pointer to follow: its layers sway by themselves (welcome.css)
  wlAt = [e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1];
  wlFrame = wlFrame || requestAnimationFrame(() => { wlFrame = 0; const hero = document.querySelector("#home .wl-hero"); if (hero) welcomeLean(hero); });
}, { passive: true });

// What the welcome says, as plain text. One of four moments: every lesson done (no lesson), a first visit
// (fresh), today's lesson done (dawn), or a lesson to start or carry on (go: it is started; step: where).
// label is the one primary button's words; no label means no button.
// On a done day the eyebrow is about the lesson that was finished (donePlat: it was a Platform lesson),
// which on Mix both may not be the path of the lesson that comes next (plat).
// t: { fresh, go, dawn, plat, donePlat, step, weekday, focus, canChange, stepName, lesson, module }
function welcomeWords(t) {
  const route = (t.dawn && t.donePlat !== undefined ? t.donePlat : t.plat) ? "AI/ML platform" : "AI", both = t.focus === "both", mix = "Mix both · " + route;  // short, so it fits a phone: the step is shown under the scene
  const say = { lesson: t.lesson, meta: t.module, change: t.canChange ? "Change what’s next" : "",
    changeSay: "Change what’s next. Now: " + (Object.hasOwn(PATH_NAMES, t.focus) ? PATH_NAMES[t.focus] : PATH_NAMES.ai) };
  if (!t.lesson) return Object.assign(say, { eyebrow: "Every lesson done", greeting: "Path complete.", warm: "You have finished every lesson. You can open any of them again on the map." });
  if (t.fresh) return Object.assign(say, { eyebrow: both ? mix : "Learning: " + route, greeting: "Welcome to Daily Drill.", label: "Start lesson 1",
    warm: "You learn by doing. One short lesson a day takes about 20 minutes." + (both ? " You will do a few AI lessons, then a few platform lessons." : "") });
  if (t.dawn) return Object.assign(say, { eyebrow: route + " · All 4 steps done", greeting: "Done for today.", label: "Keep going", lesson: "Next: " + t.lesson,
    warm: "You finished today’s lesson. You can stop here, or start the next one now." });
  return Object.assign(say, { eyebrow: both ? mix : route + " · " + (t.go ? "Step " + (t.step + 1) + " of 4" : "About 20 minutes"), greeting: t.go ? "Welcome back." : t.weekday + "’s lesson.",
    label: t.go ? "Continue at " + t.stepName : "Start today’s lesson" });
}
// The words on the scene's dark side. Every value is plain text and goes in as text (uiNode).
// w: { eyebrow, change, changeSay, greeting, warm, lesson, meta, start: the one primary button, made by renderHome }
function welcomeSay(w) {
  const dot = uiNode("i", "wl-pathdot");
  dot.setAttribute("aria-hidden", "true");
  const eyebrow = uiNode("p", "wl-eyebrow", dot, uiNode("span", "", w.eyebrow));
  if (w.change) {
    const change = uiNode("button", "wl-change", w.change);
    change.type = "button";
    change.dataset.changePath = "";
    change.setAttribute("aria-controls", "pathPicker");
    change.setAttribute("aria-label", w.changeSay);
    eyebrow.append(change);
  }
  const say = uiNode("div", "wl-say", eyebrow, uiNode("h1", "", w.greeting));
  if (w.warm) say.append(uiNode("p", "wl-warm", w.warm));
  if (w.lesson) say.append(uiNode("h2", "wl-lesson", w.lesson), uiNode("p", "wl-meta", w.meta));
  if (w.start) say.append(w.start);
  return say;
}
// Today's four steps under the scene, with the lesson's own step names. It shows where you are;
// the one button opens the lesson, so the steps themselves take no tap.
function welcomeRoute(id, step) {
  const route = uiNode("section", "wl-route wl-glass", uiNode("span", "wl-route-label", "Today’s lesson"));
  route.setAttribute("aria-label", "Today’s lesson, step by step");
  const steps = document.createElement("template");
  steps.innerHTML = lessonSteps(id, step);
  route.append(steps.content);
  return route;
}
// Quick practice, On the job and Explore projects: the same three shortcuts Home always had, as picture cards.
function welcomeCards() {
  const card = (cls, pic, icon, title, line) => {
    const art = uiNode("span", "wl-card-pic " + pic);
    art.setAttribute("aria-hidden", "true");
    const b = uiNode("button", "wl-card wl-glass" + cls, art,
      uiNode("span", "wl-card-txt", uiNode("span", "wl-card-t", uiIcon(icon), title), uiNode("span", "wl-card-d", line)));
    b.type = "button";
    return b;
  };
  const quick = card(" wl-ai", "quick", "sparkle", "Quick practice", "Answer a few questions in two minutes.");
  quick.dataset.quickOpen = "";
  const resumes = jobResumes();
  const job = resumes ? card("", "job", "briefcase", "Resume task", "Go back to the task you started.")
    : card("", "job", "briefcase", "On the job", "Practise a task from a real working day.");
  job.dataset[resumes ? "resumeJob" : "pickJob"] = "";
  const last = projectResumes();
  const project = card(" wl-track", "projects", "layers", last ? "Resume project" : "Explore projects", last ? last.goal : "Build one thing, step by step.");
  project.dataset.projects = last ? last.id : "";
  const nav = uiNode("nav", "quick-links wl-cards", quick, job, project);
  nav.setAttribute("aria-label", "More ways to practise");
  return nav;
}
// The six phases of the AI path, one city each, from the page's own phase and place data. A stop opens
// its phase on the lesson map; `mark` rings the phase the AI path is in.
function welcomeCities(mark) {
  const nav = uiNode("nav", "wl-cities");
  nav.setAttribute("aria-label", "The six phases of the path, one city each");
  PHASES.forEach((ph, i) => {
    const now = mark && phState(i) === "now";
    const stop = uiNode("button", "wl-stop" + (now ? " now" : ""));
    stop.type = "button";
    stop.dataset.phaseGo = i;
    if (now) stop.setAttribute("aria-current", "true");
    const shape = document.createElement("template");
    shape.innerHTML = badgeSvg(i, 9, now ? "now" : "");  // the map's own phase shape: drawn from numbers and icon names, no text
    stop.append(shape.content, uiNode("span", "", uiNode("b", "", ph.name), uiNode("small", "", PLACES[i])));
    nav.append(stop);
  });
  return nav;
}
// The scene's opening, once per arrival on Home (mountHome): the far lights come on, then the hero
// arrives, while the words settle one after another and the steps light up in order. The words and the
// button are on screen and can be pressed from the first frame: they only move, they never fade.
const WELCOME_OPEN = 900;  // how long after Home came on screen the scene's opening still has something to play, in ms
function welcomeOpen(hero, since) {
  const at = (el, wait, frames, dur = "--dur-enter") => { if (el && since < wait + tokenMs(dur)) fxMove(el, frames, dur, "--ease-enter", wait - since); };
  const one = sel => hero.querySelector(sel);
  for (const sel of [".wl-neons", ".wl-haze", ".wl-rain.back", ".wl-rain.front", ".wl-motes"]) at(one(sel), 300, [{ opacity: 0 }, {}], "--dur-step");
  at(one(".wl-figure-in"), 420, [{ opacity: 0, transform: "scale(1.03)" }, {}], "--dur-step");
  [...one(".wl-say").children].forEach((el, i) => at(el, 40 * i, [{ transform: "translateY(8px)" }, { transform: "none" }]));
  hero.parentElement.querySelectorAll(".wl-route .stepbtn > i").forEach((bar, k) => at(bar, 120 + 60 * k, [{ transform: "scaleX(0)", opacity: .2 }, {}]));
}
