// ---------- an honoured guest ----------
// A deployment can name a few people the hero greets specially (docs/CONTENT_PACKS.md, "Honoured guests").
// The server tells only that person's page, in the answer that says who is signed in (localBackend), so for
// everyone else, and on every host with no sign-in, `guest` stays null and nothing here draws or speaks.
// What the guest gets: hearts, a warm rim and a beating orb on the welcome, the hero's fond greeting, with a
// gift a plate that takes a press, a few hearts from the tick of a right answer in Check, and hearts on the
// done screen. page/guest.css draws and loops all of it.
// The iPhone app has no server: a build for one's own phone can carry that phone's guest in the page itself
// (guestInBundle, ios/prepare.py). It is checked by the same rules.
// Three promises this file keeps:
// - Nothing about a guest leaves this device. No request, event, trace, saved progress or leaderboard row
//   is made or changed here; the guest's own switch is kept on this device only (GUEST_KEY).
// - Every word from the server goes in as text (uiNode, textContent), after its length and characters are
//   checked again (guestClean). The style and the gift only pick an entry of a fixed list.
// - The lesson is untouched: no step, wording, order or timing changes, and everything drawn here ignores
//   the pointer except the plate, which is hidden wherever it would lie on the words (guestGiftFits).
const GUEST_NAME_MAX = 40, GUEST_LINE_MAX = 120, GUEST_SETS_MAX = 8;
const GUEST_KEY = "drill-guest";  // "off" while the guest has switched the hearts and fond lines off on this device
// Characters that never belong in a line a person reads: control and hidden format characters.
const GUEST_UNSEEN = /[\u0000-\u001f\u007f-\u009f\u00ad\u061c\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff\ufff9-\ufffb]/;
const GUEST_STACK = /\p{M}{3}/u;  // three accent marks in a row would draw over the line above
const GUEST_STYLES = { hearts: true };
// The hero's lines, with the guest's name said once in each set. offer is the line above the greeting.
const GUEST_FOND = [
  n => ({ offer: "I was hoping it would be you.", greeting: `Hello again, ${n}.`, warm: "Even the rain is nicer with you here. Your lesson is ready." }),
  n => ({ offer: "I kept your seat.", greeting: `There you are, ${n}.`, warm: "Seeing you is the best part of my day. Your lesson is ready." }),
  n => ({ offer: "You are here. Now the day can start.", greeting: `Welcome back, ${n}.`, warm: "I saved the next step for you. I like learning it with you." }),
];
const GUEST_GIFTS = {
  cheesecake: { label: "Take the cheesecake", tap: "Good choice. I already ate mine. Fine, I ate two.", offers: [
    n => ({ offer: "I saved you the last slice. I had to fight for it, and I never lose.", greeting: `For you, ${n}.`, warm: "Eat first. Your lesson will wait for you." }),
    n => ({ offer: "Basque cheesecake, burnt on top on purpose. Like all my best ideas.", greeting: `Look at this, ${n}.`, warm: "I chose it myself. Your lesson is ready." }),
    n => ({ offer: "I stood in a queue for this. Me, in a queue. That is how much I like you.", greeting: `Welcome back, ${n}.`, warm: "It was worth the wait. So is this lesson." }),
    n => ({ offer: "Sweets first, lesson second. Teacher’s orders.", greeting: `Dessert time, ${n}.`, warm: "One bite, then one lesson. I will be here." }),
  ] },
};
const GUEST_BACK = ["I missed you. Your lesson is ready whenever you are.", "It is so good to see you again. I missed you, and your place in the lesson is saved."];
const GUEST_DONE = [n => `You finished it, ${n}. I am very proud of you, and I am not hiding it well.`, () => "Lesson done. I am proud of you. The next one will wait until you want it."];

// One short line from the server, trimmed, or "" when it is not text, too long, or holds a hidden character.
function guestText(value, most) {
  if (typeof value !== "string") return "";
  const text = value.trim();
  return text && [...text].length <= most && !GUEST_UNSEEN.test(text) && !GUEST_STACK.test(text) ? text : "";
}
// What the server sent, checked again: { name, style, gift, sets: [{ offer, greeting, warm }], tap }, or null.
// A set with a bad line is left out; a style or gift that is not in the fixed lists picks nothing.
function guestClean(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const name = guestText(raw.name, GUEST_NAME_MAX);
  if (!name || typeof raw.style !== "string" || !Object.hasOwn(GUEST_STYLES, raw.style)) return null;
  const gift = typeof raw.gift === "string" && Object.hasOwn(GUEST_GIFTS, raw.gift) ? raw.gift : null;
  const sets = (Array.isArray(raw.lines) ? raw.lines.slice(0, GUEST_SETS_MAX) : [])
    .map(s => s && typeof s === "object" ? { offer: guestText(s.offer, GUEST_LINE_MAX), greeting: guestText(s.greeting, GUEST_LINE_MAX), warm: guestText(s.warm, GUEST_LINE_MAX) } : null)
    .filter(s => s && s.offer && s.greeting && s.warm);
  return { name, style: raw.style, gift, sets, tap: gift ? guestText(raw.tap, GUEST_LINE_MAX) : "" };
}
// The words on the welcome for the guest `g`, or null where Home keeps its own.
// t: { lesson: there is a lesson to open, fresh: a first visit, dawn: today's lesson is done, muted: the coach
//   is muted, plate: the gift is on show, took: it was pressed, away: days since the last study day, day: a
//   whole number that changes once a day, so the same set shows all day }
// Home's own words stay on a first visit, on a finished day and when every lesson is done: they tell the
// learner something the fond lines do not. A muted coach says no fond lines either.
// The guest's own sets go with the plate when there is a gift (they are the offers); where the plate has
// no room, the built-in fond lines show instead, so no line offers a plate that is not there.
function guestWords(g, t) {
  if (!g || !t.lesson || t.fresh || t.dawn || t.muted) return null;
  const built = t.plate ? GUEST_GIFTS[g.gift].offers : GUEST_FOND;
  const sets = g.sets.length && (t.plate || !g.gift) ? g.sets : built.map(line => line(g.name));
  const set = sets[t.day % sets.length];
  return { eyebrow: t.plate && t.took ? g.tap || GUEST_GIFTS[g.gift].tap : set.offer, greeting: set.greeting,
    warm: t.away >= COACH_AWAY_DAYS ? GUEST_BACK[t.day % GUEST_BACK.length] : set.warm };
}

let guest = null, guestArrived = false, guestTook = false;  // who the server named; the arrival has played; the plate was pressed
const guestOn = () => !!guest && store.get(GUEST_KEY) !== "off";
const guestDay = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / COACH_DAY);
// Between a phone and a wide page the hero stands right beside the words, and the plate would lie on them.
const guestMid = matchMedia("(min-width: 701px) and (max-width: 1179px)"), guestPhone = matchMedia("(max-width: 700px)");
const guestGiftFits = () => !guestMid.matches;
// The backend has answered (boot): keep what it said about a guest, if anything. True when there is one.
function guestArrive(raw) {
  guest = guestClean(raw);
  guestSettle(false);
  return !!guest;
}
// The guest written into this copy of the page (<html data-bundled-guest>, the iPhone app only), or null.
function guestInBundle() {
  try { return JSON.parse(document.documentElement.getAttribute("data-bundled-guest") || "null"); } catch { return null; }
}
// The switch shows what is true; with redraw, the screen on show is drawn again with or without the hearts.
function guestSettle(redraw) {
  $("guestOwn").hidden = !guest;
  $("guestSwitch").setAttribute("aria-checked", String(guestOn()));
  if (!guest || !redraw) return;
  guestArrived = false;
  if (!cur) renderHome(true);
  else if (cur.kind === "done") guestDone($("done").querySelector(".donehead"));
}
// The coach's own line in a moment, in the guest's words, or "" for everyone else (coachSpeak).
function guestLine(kind) {
  if (!guestOn()) return "";
  const day = guestDay();
  return kind === "done" ? GUEST_DONE[day % GUEST_DONE.length](guest.name) : kind === "back" ? GUEST_BACK[day % GUEST_BACK.length] : "";
}

// ---- the hearts: every number below is a fixed part of the drawing ----
// A rising heart: where it starts (% of the hero's box), its size (px), its share of --dur-heart, how far
// into its rise it already is (ms), how far it travels (% of the box), its lean (px), its share of
// --dur-heart-sway, its peak opacity and its colour token. Five pass behind the hero, seven in front.
const GUEST_BEHIND = [[22.1, 49.9, 11, 1.22, 0, -15.8, -54, 10, 1, .39, "love-pale"], [22.2, 55.7, 10, 1.12, 6120, 9.8, -51.8, 7, 1, .39, "love-dusk"],
  [24.1, 54.2, 10, .88, 3790, -8.7, -51, 9, 1, .51, "love-dusk"], [25.4, 56.3, 10, 1.02, 3290, -11.8, -49.3, 9, .84, .51, "love"],
  [25.8, 53.7, 12, 1.05, 2250, 6.9, -48.8, 8, .89, .38, "love-dusk"]];
const GUEST_AHEAD = [[28.7, 51.1, 14, 1.15, 3120, -3.8, -56.7, 10, .68, .83, "love-dusk"], [31, 58.6, 14, 1.18, 1920, -22.9, -49.6, 8, 1.11, .78, "love"],
  [21, 54.1, 11, .8, 440, 7.4, -59.9, 5, .95, .85, "love"], [21.3, 50.9, 12, .75, 4510, -21.6, -51.1, 9, 1.05, .81, "love"],
  [23.5, 51.4, 12, .85, 4140, -21.3, -56, 9, 1.11, .85, "love-dusk"], [29.7, 53.1, 13, 1, 1080, -12.8, -48.3, 9, .95, .79, "love-dusk"],
  [22, 52.8, 11, .97, 3680, 5.9, -54, 9, 1.05, .77, "love"]];
// A heart that jumps out once: its direction (degrees), how far (px), its size (px), its wait (ms), its colour token.
const GUEST_ARRIVE = [[-170, 104, 12, 0, "love"], [-152, 134, 13, 60, "love-dusk"], [-134, 96, 10, 20, "love-dusk"], [-118, 146, 14, 100, "love"],
  [-104, 112, 12, 40, "love"], [-90, 140, 13, 120, "love"], [-78, 118, 10, 80, "love-dusk"]];
const GUEST_TAKE = [[-168, 112, 12, 0, "love"], [-142, 146, 14, 50, "love-dusk"], [-118, 124, 12, 20, "love"], [-98, 150, 13, 80, "love-dusk"], [-80, 114, 12, 40, "love"]];
const GUEST_RIGHT = [[-112, 18, 10, 0], [-58, 19, 10, 80], [-28, 18, 10, 40]];
// A heart on the done screen: where across (%), size (px), how far into its rise (ms), lean (px), peak opacity, colour token.
const GUEST_UP = [[8, 12, 0, 5, .85, "love-pale"], [35, 14, 1000, 6, .85, "love-pale"], [17, 10, 2000, 3, .85, "love"], [44, 14, 3000, 5, .85, "love"], [26, 11, 4000, 4, .85, "love"]];
const GUEST_UP_SHARE = .77;  // a done-screen heart's share of --dur-heart

// The same shape as fixed markup, for an effect (fxOn takes markup): no class, so the tick's colour is not taken.
const GUEST_HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-heart"/></svg>';
// The heart shape, from the page's own sprite; with core, a paler heart inside it, as if lit.
function guestShape(core) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const use = () => { const u = document.createElementNS(svg.namespaceURI, "use"); u.setAttribute("href", "#i-heart"); return u; };
  svg.append(use());
  if (core) {
    const inner = use();
    inner.setAttribute("class", "gs-core");
    inner.setAttribute("transform", "translate(12 11.2) scale(.56) translate(-12 -12)");
    svg.append(inner);
  }
  return svg;
}
const guestVars = (el, vars) => { for (const [k, v] of Object.entries(vars)) el.style.setProperty(k, v); return el; };
function guestHearts(cls, hearts, core) {
  const drift = uiNode("div", "gs-drift", ...hearts.map(([x, y, s, k, dl, dx, dy, w, j, o, c]) =>
    guestVars(uiNode("span", "gs-heart", uiNode("i", "", guestShape(core))),
      { "--x": x + "%", "--y": y + "%", "--s": s + "px", "--k": k, "--dl": -dl + "ms", "--dx": dx + "%", "--dy": dy + "%", "--w": w + "px", "--j": j, "--o": o, "--c": `var(--${c})` })));
  const layer = uiNode("div", "wl-layer wl-par gs-hearts " + cls, uiNode("div", "gs-figbox", drift));
  layer.setAttribute("aria-hidden", "true");
  return layer;
}
function guestPop(cls, hearts) {
  const pop = uiNode("span", "gs-pop " + cls, ...hearts.map(([, , s, , c]) => guestVars(uiNode("i", "", guestShape(true)), { "--s": s + "px", "--c": `var(--${c})` })));
  pop.setAttribute("aria-hidden", "true");
  return pop;
}
// The hearts of `pop` jump out once and fade: each along its own direction, a little way on a phone.
function guestBurst(pop, hearts, dur, wait) {
  const far = guestPhone.matches ? .58 : 1;
  [...pop.children].forEach((el, n) => {
    const [a, r, , bd] = hearts[n], at = (d, size) => `rotate(${a}deg) translate3d(${d}px, 0, 0) rotate(${-a}deg) scale(${size})`;
    fxMove(el, [{ opacity: 0, transform: at(4, .3) }, { opacity: 1, transform: at(r * far * .5, 1.2), offset: .16 }, { opacity: .9, offset: .6 },
      { opacity: 0, transform: at(r * far, .85) }], dur, "--ease-out", wait + bd);
  });
}

// ---- the welcome ----
// Before the words are drawn (renderHome): the guest's own words go into `say`, and what the scene should
// show comes back, or null for everyone else. t: { lesson, fresh, dawn }, as renderHome worked them out.
function guestSay(say, t) {
  if (!guestOn()) return null;
  const may = !!t.lesson && !t.fresh && !t.dawn && !coachKept().mute;
  const plate = may && !!guest.gift && guestGiftFits();
  const words = guestWords(guest, { ...t, muted: !may, plate, took: guestTook, away: coachAway(progress.days, new Date()), day: guestDay() });
  if (words) {
    Object.assign(say, words);
    coachSpent();  // the hero's fond line is his one unprompted line on this visit (page/coach.js)
  }
  return { words: !!words, plate };
}
// After the words are drawn: the hearts behind and in front of the hero, the heart in his eye, and the plate.
// The scene is decoration and takes no tap; the plate is a real button, so it sits outside the scene,
// after the words, where the keyboard reaches the lesson's own button first.
function guestScene(hello, fond) {
  const scene = hello.querySelector(".wl-scene"), figure = scene.querySelector(".wl-figure"), glint = scene.querySelector(".wl-glint");
  hello.classList.add("gs-on");
  hello.classList.toggle("gs-words", fond.words);
  hello.classList.toggle("gs-gifted", fond.plate);
  figure.before(guestHearts("back", GUEST_BEHIND, false));
  glint.after(uiNode("span", "gs-eye", guestShape(false)));
  const ahead = guestHearts("front", GUEST_AHEAD, true), front = uiNode("div", "gs-front");
  ahead.firstChild.append(guestPop("arrive", GUEST_ARRIVE));
  if (fond.plate) front.append(guestPlate());
  front.append(ahead);
  hello.append(front);
  if (fond.words) {
    // the line above the greeting is a sentence now, so the path control moves to the end of the lesson's line
    const change = hello.querySelector(".wl-eyebrow .wl-change"), meta = hello.querySelector(".wl-meta"), line = hello.querySelector(".wl-eyebrow > span");
    if (change && meta) meta.append(change);
    if (line && fond.plate) line.setAttribute("aria-live", "polite");  // a press on the plate changes this line
  }
  if (!guestArrived) { guestArrived = true; guestOpen(hello, fond.plate); }
}
function guestPlate() {
  const halo = uiNode("i", "gs-halo"), shadow = uiNode("i", "gs-shadow"), ring = uiNode("i", "gs-ring"), streak = uiNode("i", "gs-streak"), bob = uiNode("span", "gs-bob");
  for (const el of [halo, shadow, ring, streak, bob]) el.setAttribute("aria-hidden", "true");
  const plate = uiNode("button", "gs-plate", bob);
  plate.type = "button";
  plate.dataset.guestTake = "";
  plate.setAttribute("aria-label", GUEST_GIFTS[guest.gift].label);
  return uiNode("div", "wl-layer wl-par gs-gift", uiNode("div", "gs-figbox", streak,
    uiNode("div", "gs-plate-at", uiNode("div", "gs-plate-in", halo, shadow, ring, plate, guestPop("take", GUEST_TAKE)))));
}
// The arrival, once: the orb throws the plate up to the hero's fingertips, hearts jump out, then the steady
// hearts fade in. Nothing here waits on the words or the button, which are on screen from the first frame.
function guestOpen(hello, plate) {
  const one = sel => hello.querySelector(sel), wait = plate ? 320 : 0;
  if (plate) {
    fxMove(one(".gs-plate-in"), [{ opacity: 0, transform: "translate3d(60%, 72%, 0) scale(.14)" }, { opacity: 1, transform: "translate3d(0, -2%, 0) scale(1.07)", offset: .7 },
      { opacity: 1, transform: "none" }], "--dur-moment");
    fxMove(one(".gs-streak"), [{ opacity: 0, transform: "rotate(-40deg) scaleY(0)" }, { opacity: .9, transform: "rotate(-40deg) scaleY(1)", offset: .45 },
      { opacity: 0, transform: "rotate(-40deg) scaleY(1)" }], "--dur-step");
    fxMove(one(".wl-orb"), [{ opacity: 1, transform: "scale(1)" }, { opacity: 1, transform: "scale(1.7)", offset: .45 }, { opacity: .55, transform: "scale(1)" }], "--dur-moment", "--ease-in");
  }
  guestBurst(one(".gs-pop.arrive"), GUEST_ARRIVE, "--dur-big", wait);
  for (const drift of hello.querySelectorAll(".gs-drift")) fxMove(drift, [{ opacity: 0 }, { opacity: 1 }], "--dur-step", "--ease-out", wait + 380);
}
// A press on the plate: it bounces, a ring opens behind it, hearts jump out and the hero says his tap line.
function guestTake(plate) {
  const hello = plate.closest(".wl-hero"), box = plate.closest(".gs-plate-in");
  if (!guest || !guest.gift || !hello || !box) return;
  guestTook = true;
  fxMove(box.querySelector(".gs-ring"), [{ opacity: .7, transform: "scale(.8)" }, { opacity: 0, transform: "scale(1.5)" }], "--dur-step");
  fxMove(plate, [{ transform: "scale(1)" }, { transform: "scale(.9)", offset: .28 }, { transform: "scale(1.1)", offset: .62 }, { transform: "scale(1)" }], "--dur-step");
  guestBurst(box.querySelector(".gs-pop.take"), GUEST_TAKE, tokenMs("--dur-moment") * 1.4, 0);
  const line = hello.querySelector(".wl-eyebrow > span");
  if (line) line.textContent = guest.tap || GUEST_GIFTS[guest.gift].tap;
}

// ---- the other moments ----
// A right answer in Check: three small hearts pop from the tick, once. The verdict, its words and the
// next button are already drawn and are not moved, covered or delayed.
function guestRight(pane) {
  if (!guestOn()) return;
  const verdict = pane.querySelector(".verdict.ok");
  if (verdict) fxOn(verdict, "love", GUEST_RIGHT.map(([a, r, s, bd]) => `<i style="--a:${a}deg;--r:${r}px;--s:${s}px;--bd:${bd}ms">${GUEST_HEART}</i>`).join(""), verdict.querySelector(".ic"));
}
// The done screen: hearts rise over the picture side of its banner, behind its words.
function guestDone(head) {
  if (!head) return;
  head.querySelectorAll(":scope > .gs-up").forEach(el => el.remove());
  if (!guestOn()) return;
  const up = uiNode("span", "gs-up", ...GUEST_UP.map(([x, s, dl, w, o, c]) =>
    guestVars(uiNode("i", "", guestShape(false)), { "--x": x + "%", "--s": s + "px", "--k": GUEST_UP_SHARE, "--dl": -dl + "ms", "--w": w + "px", "--o": o, "--c": `var(--${c})` })));
  up.setAttribute("aria-hidden", "true");
  up.style.setProperty("--since", -Math.round(performance.now()) + "ms");
  head.append(up);
}

// ---- events: the plate, a right answer, the guest's own switch, another tab, and a window that changes width ----
$("home").addEventListener("click", e => { const plate = e.target.closest("[data-guest-take]"); if (plate) guestTake(plate); });
// A press on a Check option: the lesson's own code marks it, saves it and draws the verdict, untouched and
// first. Only after that does this look at what was drawn: if the pressed option is now the right one, hearts.
$("paneText").addEventListener("click", e => {
  const opt = e.target.closest(".opts > .opt");
  if (!opt || !guestOn()) return;
  const k = opt.dataset.opt;
  setTimeout(() => { const right = $("paneText").querySelector(".opts > .opt.right"); if (right && right.dataset.opt === k) guestRight($("paneText")); }, 0);
});
$("guestSwitch").addEventListener("click", () => {
  if (!guest) return;
  if (guestOn()) store.set(GUEST_KEY, "off"); else store.remove(GUEST_KEY);
  guestSettle(true);
});
addEventListener("storage", e => { if (e.key === GUEST_KEY) guestSettle(true); });
guestMid.addEventListener("change", () => { if (guestOn() && guest.gift && !cur) renderHome(true); });
