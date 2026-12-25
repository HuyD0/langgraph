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

// The first assignment, by the track of the lesson it opens (not the path picked), so Mix both gives the right role
// for today. Each is a role and a plain situation; neither gives the answer.
const ASSIGNMENT = {
  ai: "You’re an AI engineer. Let’s help Yuki decide if AI could help her hotel return lost items.",
  platform: "You’re an AI/ML platform engineer. Let’s find out why a setting in the team’s file had no effect.",
};
// What the welcome says, as plain text. One of four moments: every lesson done (no lesson), a first visit
// (fresh), today's lesson done (dawn), or a lesson to start or carry on (go: it is started; step: where).
// label is the one primary button's words; no label means no button.
// On a done day the eyebrow is about the lesson that was finished (donePlat: it was a Platform lesson),
// which on Mix both may not be the path of the lesson that comes next (plat).
// t: { fresh, go, dawn, plat, donePlat, step, weekday, focus, canChange, stepName, lesson, module }
function welcomeWords(t) {
  const route = (t.dawn && t.donePlat !== undefined ? t.donePlat : t.plat) ? "AI/ML platform" : "AI", both = t.focus === "both", mix = "Mix both · " + route;  // short, so it fits a phone: the step is shown under the scene
  // Before any path is saved the control says Choose path; after that, Switch path. Both open the same picker.
  const control = t.preview ? "Choose path" : "Switch path";
  const say = { lesson: t.lesson, meta: t.module, change: t.canChange ? control : "",
    changeSay: control + ". Now: " + (Object.hasOwn(PATH_NAMES, t.focus) ? PATH_NAMES[t.focus] : PATH_NAMES.ai) };
  if (!t.lesson) return Object.assign(say, { eyebrow: "Every lesson done", greeting: "Path complete.", warm: "You have finished every lesson. You can open any of them again on the map." });
  // A first visit: the coach's line, then the lesson title, then the time and the no-experience line in place of the module and count.
  if (t.fresh) return Object.assign(say, { eyebrow: both ? mix : "Learning: " + route, greeting: "Welcome to Daily Drill.", label: "Start your first assignment",
    warm: ASSIGNMENT[t.plat ? "platform" : "ai"], meta: "It takes about 20 minutes. You don’t need coding experience." });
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
// How to get around: a short native details under today's steps, closed. On a first visit (fresh) it also holds the
// three picture cards, so the quiet extras sit behind one disclosure; on a returning visit the cards stay outside it.
// Nothing about it is saved. Its links are the page's own: Browse lessons is the existing data-browse-lessons button,
// and the deck link goes through deckLink.
function guideMapIcon() {  // the same folded map as the Map button (#mapJump), drawn here without innerHTML
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", "ic");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(svg.namespaceURI, "path");
  path.setAttribute("d", "m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6-12v15");
  svg.append(path);
  return svg;
}
// hasLesson is false only when every lesson is done (the caller passes !!tid), so the purpose line never points at a lesson that is not there.
function welcomeGuide(fresh, hasLesson = true, cards = null) {
  const guide = uiNode("details", "wl-guide wl-glass", uiNode("summary", "", fresh ? "More ways to practise" : "How to get around"));
  const browse = uiNode("button", "linkbtn wl-guide-browse", guideMapIcon(), "Browse lessons");
  browse.type = "button";
  browse.dataset.browseLessons = "";
  const line = fresh ? "Start with the lesson above. You’ll see an example, try it and explain it in your own words."
    : hasLesson ? "Continue with the lesson above." : "Every lesson is done. Browse the map to open one again.";
  const links = uiNode("p", "wl-guide-links", browse);
  if (deckOn) {  // the platform deck is optional, so it is a text link beside Browse lessons, never a second primary button
    const practice = uiNode("a", "", "Try a practice shift");
    practice.setAttribute("href", deckLink("deck.html?from=drill"));
    practice.style.whiteSpace = "nowrap";  // one line at 375px: the link never wraps onto a second line
    links.append(practice);
  }
  const body = uiNode("div", "wl-guide-body", uiNode("p", "wl-guide-line", line), links,
    uiNode("p", "", "On the map, tap Daily Drill to return here."));
  if (cards) body.append(cards);
  guide.append(body);
  return guide;
}
// The map, introduced once, and only for someone who pressed a fresh assignment's starter. The device flag "drill-map-intro"
// goes "started" (that press) → "pending" (a real answer after it) → "shown" (the Home line was drawn; it never comes back).
// An account that never had the starter has no flag, so it never sees the line. A "1" from before this rule counts as shown.
// "Got it" or "Open map" clears the line for this visit. Nothing here touches saved progress, and the map view never shows it.
let mapIntroOn = false;
// The fresh assignment's starter was pressed on this device: the intro may start (once; a later press changes nothing).
function startMapIntro() {
  if (!store.get("drill-map-intro")) store.set("drill-map-intro", "started");
}
// Called on every real answer: only a device that started the intro moves on to pending.
function markMapIntro() {
  if (store.get("drill-map-intro") === "started") store.set("drill-map-intro", "pending");
}
function welcomeMapNote() {
  if (!mapIntroOn) {
    if (mapView || store.get("drill-map-intro") !== "pending") return null;
    mapIntroOn = true;
    store.set("drill-map-intro", "shown");
  }
  const open = uiNode("button", "linkbtn", "Open map");
  open.type = "button";
  open.dataset.browseLessons = "";
  const got = uiNode("button", "linkbtn", "Got it");
  got.type = "button";
  got.dataset.mapIntroOk = "";
  return uiNode("section", "wl-mapnote wl-glass", uiNode("p", "", "You can explore other lessons and come back to this one."), open, got);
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
