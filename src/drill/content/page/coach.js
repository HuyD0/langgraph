// ---------- the coach, everywhere ----------
// One round portrait button on Home, the lesson map, Quick practice and the done screen. It opens a
// drawer (a sheet on a phone) with one or two questions for that screen, whose answers are written
// here from the learner's own saved progress and the lesson's own text, so they show at once with no
// model. Where a tutor model is running, a box takes a typed question too. Inside an open lesson
// there is no second launcher: "Ask about this lesson" (page/ask.js) is the way in.
// He may speak first, in one line, in three moments only (coachMaySpeak), and at most once a visit: once
// in a page load, and once in a day on this device, so a reload or a second tab does not bring him back.
// Using the coach is never a learning action: nothing here opens a lesson's record (it reads
// progress.lessons, never lp()), marks a day or counts on the leaderboard, and a typed question is
// sent as feature "coach", which the server traces but keeps out of the activity log.
const COACH_DAY = 86400000;
const COACH_QUIET_DAYS = 7;  // after the learner closes one of his lines, he says nothing first for this long
const COACH_AWAY_DAYS = 5;   // "Welcome back" needs this many days since the last study day
const COACH_LINES = {
  wrong: { line: "Try looking at it another way.", chip: "Give me a clue" },
  back: { line: "Welcome back. Ready when you are.", chip: "Remind me where I was" },
  done: { line: "That is one more skill you can use.", chip: "Why this matters" },
};
// Home's own heading already says "Welcome back." to a learner with a lesson under way, so there he says this instead.
const COACH_BACK_SAVED = "Your place is saved. Ready when you are.";
// What is saved, with the learner's progress (so it follows them to every device and host):
// progress.coach = { mute: true or false, quiet: when they last closed one of his lines }.
function coachSaved(p) {
  const c = p && p.coach;
  return { mute: !!(c && c.mute === true), quiet: c && Number.isFinite(c.quiet) && c.quiet > 0 ? c.quiet : 0 };
}
// This device keeps its own small copy too (COACH_KEY), which every tab reads: { mute, quiet, said }. Only the
// coach writes it (a press here, or a merge with the account), so a tab that is behind cannot put an old value
// back the way its copy of the whole progress could. said is the day he last spoke first on this device.
const COACH_KEY = "drill-coach";
function coachDevice() {
  try { const v = JSON.parse(store.get(COACH_KEY) || "null"); return v && typeof v === "object" && !Array.isArray(v) ? v : null; } catch { return null; }
}
function coachKept() { const d = coachDevice(); return d ? coachSaved({ coach: d }) : coachSaved(progress); }
function coachKeep(saved, more) { store.set(COACH_KEY, JSON.stringify(Object.assign({ said: String((coachDevice() || {}).said || "") }, saved, more))); }
// A press on the switch or on a line's close button: the newest change, whatever this tab last read (stampKeys).
function coachSave(change) {
  progress.coach = Object.assign(coachKept(), change);
  coachKeep(progress.coach);
  stampKeys(Object.keys(change).map(k => "coach." + k));
  saveProgress();
}
// His settings may have changed somewhere else: in the account (merged: this tab has just merged it in, so its
// copy is the newest and this device keeps it), or in another tab here. A line on show goes if he is muted or
// in a quiet spell now, and the open drawer's switch shows what is true.
function coachSettle(merged) {
  if (merged && (progress.coach || coachDevice())) coachKeep(coachSaved(progress));
  const k = coachKept();
  if (!$("coachSay").hidden && (k.mute || coachQuiet(k, Date.now()))) coachHush();
  $("coachMute").setAttribute("aria-checked", String(k.mute));
}
// A closing time more than a day ahead of this device's clock is not believed, so a wrong clock cannot silence him for ever.
function coachQuiet(saved, now) { return saved.quiet > 0 && saved.quiet <= now + COACH_DAY && now < saved.quiet + COACH_QUIET_DAYS * COACH_DAY; }
// Whole days since the last study day (progress.days holds YYYY-MM-DD); 0 when there is none yet.
function coachAway(days, now) {
  const last = (Array.isArray(days) ? days : []).filter(d => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d)).sort().pop();
  if (!last) return 0;
  const [y, m, d] = last.split("-").map(Number);
  return Math.max(0, Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()) - new Date(y, m - 1, d)) / COACH_DAY));
}
// Which of the coach's screens is showing, or null where he has no button (an open lesson, a project,
// search, the leaderboard). view is the <main> on screen; Quick practice and the lesson map are drawn inside Home.
function coachScreen(view, quick, map) { return view === "done" ? "done" : view !== "home" ? null : quick ? "quick" : map ? "map" : "home"; }
// The corner needs an empty strip beside the page: a window at least 1340px wide and 860px tall. Anything
// smaller, and every phone, gets the button in the top bar, where it covers nothing.
const coachPlace = roomy => roomy ? "corner" : "top";
// May he speak first? Three moments, and silence everywhere else. s is what is true right now (coachNow):
// spoken: he has already spoken in this visit (this page load, or today on this device); muted; quiet: inside the 7 days after a line was closed;
// open: a drawer, sheet or dialog is open; typing: the keyboard is in a text box; view and screen: where
// the learner is; step: the lesson's step (1 is Check); wrongs: wrong answers on this Check question so far;
// clue: its clue or answer is already showing; away: days since the last study day; fresh: the lesson was
// finished for the first time.
function coachMaySpeak(kind, s) {
  if (!Object.hasOwn(COACH_LINES, kind) || s.spoken || s.muted || s.quiet || s.open || s.typing) return false;
  if (kind === "wrong") return s.view === "lesson" && s.step === 1 && s.wrongs === 2 && !s.clue;
  if (kind === "back") return s.view === "home" && s.screen === "home" && s.away >= COACH_AWAY_DAYS;
  return s.view === "done" && s.fresh === true;
}

// ---- the answers written ahead: plain sentences made from the learner's real state ----
// Every value that comes from a lesson, a pack or saved progress goes through esc() (or md(), which
// escapes first) before it enters the answer's markup.
const coachName = t => "“" + esc(t) + "”";
const coachPara = (...html) => html.filter(Boolean).map(h => `<p>${h}</p>`).join("");
// Where Home stands today, worked out the way renderHome does, and the words on its one button.
// greeting is Home's own heading, so his line can avoid saying the same words under it.
function coachDay() {
  const tid = todayLesson(), go = !!(tid && started(tid)), step = go ? savedCount(progress.lessons[tid].step, 3) : 0;
  const fresh = !progress.days.length && !Object.keys(progress.solved).length && !ALL_LESSONS.some(started);
  const finished = finishedToday() || null, day = welcomeDay(tid, go, step, finished), names = tid ? stepNames(tid) : STEPS, m = tid && modOf[tid];
  const say = welcomeWords({ fresh, go, dawn: day.dawn, plat: !!(tid && trackOf[tid]), donePlat: day.donePlat, step, weekday: WEEKDAYS[new Date().getDay()],
    focus: progress.focus, canChange: false, stepName: names[step], lesson: tid ? LESSONS[tid].title : "", module: "" });
  return { tid, go, step, fresh, dawn: day.dawn, finished, names, label: say.label || "", greeting: say.greeting || "",
    title: tid ? LESSONS[tid].title : "", module: m ? m.title : "", nth: m ? m.lessons.indexOf(tid) + 1 : 0, of: m ? m.lessons.length : 0,
    done: finished ? LESSONS[finished].title : "" };
}
const COACH_ALL_DONE = "You have finished every lesson on your path. The lesson map shows all of them, and you can open any one again.";
function coachToday(d) {
  if (!d.tid) return coachPara(COACH_ALL_DONE);
  if (d.dawn && d.done) return coachPara(`Today you finished ${coachName(d.done)}. The next lesson is ${coachName(d.title)}, and it can wait until tomorrow.`);
  return coachPara(`Today’s lesson is ${coachName(d.title)}. It is lesson ${d.nth} of ${d.of} in ${coachName(d.module)}, and it takes about 20 minutes.`);
}
function coachWhere(d) {
  if (!d.tid) return coachPara(COACH_ALL_DONE);
  const button = `The ${coachName(d.label)} button`;
  if (d.fresh) return coachPara(`This is your first assignment, so you start at the ${esc(d.names[0])} step. ${button} takes you there.`);
  if (d.dawn && d.done) return coachPara(`You finished all four steps of ${coachName(d.done)} today. ${button} starts the next lesson when you want it.`);
  if (d.go) return coachPara(`You are in ${coachName(d.title)}, at step ${d.step + 1} of 4, which is ${esc(d.names[d.step])}. ${button} takes you back there.`);
  return coachPara(`You have not started ${coachName(d.title)} yet. ${button} opens it at the ${esc(d.names[0])} step.`);
}
function coachNext(d) {
  if (!d.tid) return coachPara(COACH_ALL_DONE);
  const ph = phaseOf[modOf[d.tid].id], plat = !!trackOf[d.tid];
  // the map has a tab for each path: the lesson may be on the one that is not showing
  const from = plat === (mapView === "platform") ? "this map" : `the map’s ${esc(plat ? PATH_NAMES.platform : PATH_NAMES.ai)} tab`;
  return coachPara(`Your next lesson is ${coachName(d.title)}, in the ${esc(ph.name)}${plat ? "" : " phase"}. You can open it from ${from}, or with the main button on Home.`);
}
// Quick practice has three fixed tasks; an open "On the job" task gets its own situation back, never its answer.
const COACH_IDEAS = [
  "An AI reply can change a detail that was in your notes, such as a time or a place. So you check the reply against your notes before you use it.",
  "An app puts your choice into a request and sends that request to the model. The parts you did not choose stay the same every time.",
  "A warehouse runs data queries, and it costs money even when nobody is using it. A timer stops it after some idle minutes: a shorter timer saves money, but the next request may wait for a restart.",
];
function coachIdea() {
  const job = !$("jobPanel") || $("jobPanel").hidden ? null : workCases[lastJob];
  if (job) return coachPara(`This task is ${coachName(job.title)}. Here is the situation again.`, esc(job.context));
  return coachPara(esc(COACH_IDEAS[savedCount(quickState.task, COACH_IDEAS.length - 1)]));
}
function coachLearned(id) { const L = LESSONS[id]; return coachPara(`You finished ${coachName(L.title)}. Here is its idea, in words you could say out loud.`, md(L.angle[2])); }
// Where the lesson says its idea is used: the practice questions' note when the learner did those, else the exercise's.
function coachWork(id) {
  const p = byId[id] || {}, sol = progress.solved[id];
  return (sol && sol.mode === "practice" && p.practice && p.practice.realworld) || p.realworld || "";
}
// "Why this matters": where the lesson says its idea is used. A lesson with no such note gets its idea back instead.
function coachWhy(id) {
  const work = coachWork(id);
  return work ? coachPara("Here is where the lesson says you will use it.", md(work)) : coachLearned(id);
}
// The questions for one screen: [{ q, a() }], one or two. a() returns markup made as above.
function coachChips(screen, id) {
  if (screen === "home") return [{ q: "What am I learning today?", a: () => coachToday(coachDay()) }, { q: "Remind me where I was", a: () => coachWhere(coachDay()) }];
  if (screen === "map") return [{ q: "What should I learn next?", a: () => coachNext(coachDay()) }];
  if (screen === "quick") return [{ q: "Remind me of the idea", a: coachIdea }];
  if (screen !== "done" || !id || !LESSONS[id]) return [];
  const chips = [{ q: "What did I just learn?", a: () => coachLearned(id) }];
  if (coachWork(id)) chips.push({ q: "How does this apply at work?", a: () => coachPara(md(coachWork(id))) });
  return chips;
}

// ---- the button and where it sits ----
const coachBtns = [...document.querySelectorAll("[data-coach-btn]")];
const coachRoomy = matchMedia("(min-width: 1340px) and (min-height: 860px)");
let coachView = "home", coachAt = "";  // the <main> on screen (show), and the view and screen he was last drawn for
// While the page still waits for progress saved in an account (progressDue), he has no button: an answer made
// from this device's empty copy would be untrue, and a press on Mute would be undone by the copy that arrives.
const coachOn = () => progressDue ? null : coachScreen(coachView, quickMode, mapView);
const coachButton = () => coachBtns.find(b => !b.hidden && getComputedStyle(b).display !== "none") || null;
// Called whenever the screen may have changed (show, renderHome, progressKnown) or the window changed size.
function coachSync(view) {
  if (view) coachView = view;
  const screen = coachOn(), root = document.documentElement, at = coachView + ":" + screen;
  root.dataset.coach = coachPlace(coachRoomy.matches);
  for (const b of coachBtns) b.hidden = !screen;
  coachLift();
  if (at === coachAt) return;
  coachAt = at;  // another screen: a line he said belongs to the one before, and so does an open drawer
  coachHush();
  if (!$("coachDrawer").hidden) coachClose(false);
}
// Above the bottom bar, when one is on screen (a lesson, the done screen): nothing of the coach lies over its button.
function coachLift() { const foot = $("foot"); document.documentElement.style.setProperty("--coach-lift", foot.hidden ? "0px" : foot.offsetHeight + "px"); }
coachRoomy.addEventListener("change", () => coachSync());
addEventListener("resize", () => coachSync());

// ---- he speaks first: one line, one chip, a close button ----
let coachSpoke = false, coachSaid = null;  // one line a page load; the line on show: { kind, id, q }
function coachNow() {
  const kept = coachKept(), at = document.activeElement, check = cur && cur.kind === "lesson" && cur.step === 1 ? (progress.lessons[cur.id] || {}).checks : null, q = check ? check.at : 0;
  return { spoken: coachSpoke || (coachDevice() || {}).said === today(), muted: kept.mute, quiet: coachQuiet(kept, Date.now()), view: coachView, screen: coachOn(),
    open: !$("coachDrawer").hidden || !$("drawer").hidden || pkOpen || !$("focus").hidden || !$("search").hidden || !!document.querySelector("dialog[open]"),
    typing: !!(at && at.closest && at.closest("input, textarea, select, [contenteditable]")),
    step: cur && cur.kind === "lesson" ? cur.step : null,
    wrongs: check ? (check.tried[q] || []).length : 0, clue: !!(check && (check.help[q] || check.solved[q])),
    away: coachAway(progress.days, new Date()), fresh: false };
}
function coachSpeak(kind, more) {
  if (!coachMaySpeak(kind, Object.assign(coachNow(), more))) return false;
  const say = COACH_LINES[kind], box = $("coachSay");
  coachSpoke = true;
  coachKeep(coachKept(), { said: today() });
  coachSaid = { kind, id: cur ? cur.id : null, q: kind === "wrong" ? progress.lessons[cur.id].checks.at : 0 };
  // an honoured guest hears the same moment in the hero's fond words (guestLine in page/guest.js: "" for everyone else)
  $("coachLine").textContent = guestLine(kind) || (kind === "back" && coachDay().greeting.startsWith("Welcome back") ? COACH_BACK_SAVED : say.line);
  $("coachSayChip").textContent = say.chip;
  box.classList.toggle("in-lesson", kind === "wrong");
  box.classList.toggle("under-bar", kind === "back");  // on Home the corner's row holds "Browse lessons": his line goes under the top bar at every width
  coachLift();
  box.hidden = false;
  for (const b of coachBtns) b.classList.add("spoke");
  return true;
}
// Something else was his one unprompted line on this visit: an honoured guest's greeting on Home (page/guest.js).
function coachSpent() { coachSpoke = true; if (!$("coachSay").hidden) coachHush(); }
function coachHush() {
  coachSaid = null;
  $("coachSay").hidden = true;
  for (const b of coachBtns) b.classList.remove("spoke");
}
// After a line goes away, the keyboard goes back to the coach's button, or in a lesson to the question.
function coachRefocus() {
  const b = coachButton();
  if (b) b.focus({ preventScroll: true }); else keepFocus($("paneText").querySelector(".q"));
}
// The learner closed his line: he stays silent for 7 days.
function coachDismiss() { coachHush(); coachSave({ quiet: Date.now() }); coachRefocus(); }
// The line about a Check question belongs to that question while it is unsolved and has no clue showing.
function coachStep() {
  const w = coachSaid;
  if (!w || w.kind !== "wrong") return;
  const st = cur && cur.kind === "lesson" && cur.id === w.id && cur.step === 1 ? (progress.lessons[w.id] || {}).checks : null;
  if (!st || st.at !== w.q || st.solved[w.q] || st.help[w.q]) coachHush();
}
// "Give me a clue" on his line is the lesson's own clue (checkHelp), exactly as if its own link was
// pressed. It never goes on to the answer: with a clue already showing, it does nothing more.
function coachClue() {
  const w = coachSaid;
  coachHush();
  if (!w || !cur || cur.kind !== "lesson" || cur.id !== w.id || cur.step !== 1) return;
  const st = checkState(cur.id);
  if (st.at === w.q && !st.solved[w.q] && !st.help[w.q]) checkHelp(); else revealFeedback($("paneText"));
}
function coachSayChip() {
  const w = coachSaid;
  if (!w) return;
  if (w.kind === "wrong") { coachClue(); return; }
  coachOpen();
  if (w.kind === "back") coachAsk({ q: COACH_LINES.back.chip, a: () => coachWhere(coachDay()) });
  else if (w.id && LESSONS[w.id]) coachAsk({ q: COACH_LINES.done.chip, a: () => coachWhy(w.id) });
}
// Finishing a lesson for the first time: he speaks once the done screen's own moment has played.
function coachDone(id, fresh) {
  coachLift();  // the bottom bar has its done-screen buttons now
  if (!fresh) return;
  setTimeout(() => { if (cur && cur.kind === "done" && cur.id === id) coachSpeak("done", { fresh: true }); }, tokenMs("--dur-big"));
}
// Coming back after days away: once the backend has said what is saved, and never on Home's first paint.
function coachBack() { setTimeout(() => coachSpeak("back"), tokenMs("--dur-big")); }

// ---- the drawer ----
let coachList = [], coachTurn = null, coachBusy = false;  // this screen's questions; the answer on show; a typed question is on its way
const coachSession = "coach-" + Date.now().toString(36);
const COACH_STUCK = "Read the key idea in the lesson’s Learn step once more. When the AI tutor is switched on, the coach can explain it another way here.";
const COACH_STUCK_QUICK = "Read the task’s own words once more. When the AI tutor is switched on, the coach can explain it another way here.";
function coachOpen() {
  const screen = coachOn();
  if (!screen || !$("coachDrawer").hidden) return;
  coachHush();
  coachList = coachChips(screen, cur && cur.kind === "done" ? cur.id : null);
  $("coachChips").innerHTML = coachList.map((c, i) => `<button class="chipbtn" type="button" data-coach-ask="${i}" aria-pressed="false">${esc(c.q)}</button>`).join("");
  $("coachForm").hidden = !sample;   // typing needs a tutor model; the note says so where there is none
  $("coachType").hidden = !!sample;
  $("coachMute").setAttribute("aria-checked", String(coachKept().mute));
  if (!coachBusy) coachTurn = null;  // a typed question that is still on its way keeps its place, and its answer shows when it comes
  coachShow();
  if (coachBusy) coachSetBusy(true);  // a typed question from before is still on its way
  coachLift();
  $("coachDrawer").hidden = false; $("coachDim").hidden = false;
  for (const b of coachBtns) b.setAttribute("aria-expanded", "true");
  $("coachClose").focus({ preventScroll: true });
}
function coachClose(refocus = true) {
  if ($("coachDrawer").hidden) return;
  $("coachDrawer").hidden = true; $("coachDim").hidden = true;
  for (const b of coachBtns) b.setAttribute("aria-expanded", "false");
  const b = refocus && coachButton();
  if (b) b.focus({ preventScroll: true });
}
// One answer at a time: the question, the answer, then "Got it" or "Still stuck".
function coachAnswerHtml(t) {
  if (!t) return "";
  const done = !t.streaming && !t.failed;
  const verdict = !done ? "" : t.resolved === true ? `<span class="askgot">${ic("check")}Got it</span>`
    : t.resolved === false ? (t.more ? `<p class="coach-more">${esc(t.more)}</p>` : "")
    : `<div class="coach-fb"><button class="chipbtn" type="button" data-coach-fb="got">Got it</button><button class="chipbtn" type="button" data-coach-fb="stuck">Still stuck</button></div>`;
  return `<p class="coach-q">${esc(t.q)}</p><div class="coach-a" id="coachA">${t.html || (t.a ? fmt(t.a) : `<p class="thinking">Thinking…</p>`)}</div>${verdict}`;
}
function coachShow() {
  const box = $("coachAnswer"), t = coachTurn, sc = $("coachDrawer").querySelector(".coach-scroll");
  box.innerHTML = coachAnswerHtml(t);
  for (const b of $("coachChips").querySelectorAll("[data-coach-ask]")) b.setAttribute("aria-pressed", String(!!t && coachList[+b.dataset.coachAsk]?.q === t.q));
  // when the drawer is too short to show it all, the answer gets the whole scrolling part to itself: it is made
  // as tall as that part and scrolled to its top, so no row above it is left cut in half
  box.style.minHeight = "";
  if (t && sc.scrollHeight > sc.clientHeight) {
    box.style.minHeight = Math.max(0, sc.clientHeight - (parseFloat(getComputedStyle(box.parentElement).paddingBottom) || 0)) + "px";
    sc.scrollTop = box.offsetTop;
  } else sc.scrollTop = 0;
}
// A question with an answer written ahead: shown at once, no model, nothing sent anywhere.
function coachAsk(chip) {
  if (coachBusy) return;
  coachTurn = { q: chip.q, html: chip.a(), request: "", prepared: true };
  coachShow();
}
// Got it or Still stuck, kept the way Ask keeps them (sendFeedback, name "resolved", feature "coach"):
// in the learner's own saved feedback list, and for a model's answer on that answer's trace too.
// An answer written ahead has no trace, so its question goes in as the note and nothing is sent to a server.
// Adding to that list never counts as a newer edit of the learner's own use case (sendFeedback).
function coachVerdict(got) {
  const t = coachTurn;
  if (!t || t.resolved != null || t.streaming || t.failed) return;
  t.resolved = got;
  sendFeedback(t.request, "coach", "resolved", got, t.prepared ? t.q : "");
  if (!got && sample) { coachAskLive("Still stuck", { how: "Your last answer didn't help them. Explain the same idea again, more simply and in fewer words: one everyday comparison, then one short example. Do not repeat your last answer's wording. End by asking if that makes sense.", last: t }); return; }
  if (!got) t.more = coachOn() === "quick" ? COACH_STUCK_QUICK : COACH_STUCK;
  coachShow();
  $("coachAnswer").focus({ preventScroll: true });  // the pressed button is gone: focus stays in the drawer, on the answer
}
function coachSetBusy(on) {
  coachBusy = on;
  for (const el of $("coachDrawer").querySelectorAll("[data-coach-ask], #coachForm button, #coachInput")) el.disabled = on;
}
// The lesson a typed question is about: the one just finished, or today's. Quick practice has none, and
// neither has a learner who has finished every lesson.
const coachLesson = screen => screen === "done" ? (cur && cur.kind === "done" ? cur.id : null) : screen === "quick" ? null : todayLesson();
const COACH_ALL_DONE_WHERE = { home: "They are on Home, with every lesson on their path finished.", map: "They are on the lesson map, with every lesson on their path finished." };
const COACH_WHERE = { home: "They are on Home, before opening today's lesson, which is the lesson below.", map: "They are on the lesson map, choosing what to learn. Their next lesson is the one below.",
  quick: "They are in Quick practice, a two-minute task outside the lessons.", done: "They have just finished the lesson below." };
// What the tutor is told about that lesson: its own words, the way "Ask about this lesson" tells it (askContext).
function coachContext(id, p) {
  const L = LESSONS[id], setting = modOf[id].setting;
  return `Lesson: ${L.title}
What the lesson says:
${L.learn.join("\n")}
The angle to explain it: ${L.angle[0]}. ${L.angle[1]}
${p && p.fn ? "The lesson's coding exercise writes `" + p.fn + "`." : ""}${setting ? "\nSetting (every example stays in it): " + setting : ""}`;
}
// A typed question, where a tutor model is running. It goes the way "Ask about this lesson" goes (the
// same sample(), the same two guards so no model hands out an exercise, the same tracing and feedback),
// but as feature "coach": the server traces it and counts it against the day's allowance, and keeps it
// out of the activity log, so it is never work on a lesson and never makes a weekly note due.
async function coachAskLive(question, opts = {}) {
  const screen = coachOn(), q = question.trim().slice(0, 500);
  if (!sample || coachBusy || !screen || !q) return;
  const id = coachLesson(screen), p = id ? byId[id] : null, fn = p && p.fn ? p.fn : "", last = opts.last || (coachTurn && !coachTurn.failed ? coachTurn : null);
  const guarded = !opts.how && ((!!fn && q.includes(fn)) || SOLUTION_ASK.test(q));
  const how = guarded ? "They are asking for an exercise's answer. Do not write any code at all and do not say which option is right. In two or three plain sentences, describe only the first step to take, then say that the lesson gives a clue before it gives an answer." : opts.how || "";
  const leaks = text => !!fn && text.replace(/\s+/g, " ").replace(/ \(/g, "(").includes("def " + fn + "(");
  const said = t => t.a || new DOMParser().parseFromString(t.html || "", "text/html").body.textContent;  // an answer written ahead, as plain text
  const turn = coachTurn = { q, a: "", streaming: true, request: rid(), ...(opts.last && opts.last.request ? { retryOf: opts.last.request } : {}) };
  coachSetBusy(true); coachShow();
  const prompt = `You are the coach in a learning app for AI engineering: a patient tutor. ${LEARNER()}

${id || !Object.hasOwn(COACH_ALL_DONE_WHERE, screen) ? COACH_WHERE[screen] : COACH_ALL_DONE_WHERE[screen]}
${id ? coachContext(id, p) : screen === "quick" ? "The task's idea: " + said({ html: coachIdea() }) : "They can open any lesson again from the lesson map."}
${last ? "Earlier in this conversation:\nQ: " + last.q + "\nA: " + said(last) + "\n" : ""}
Their message: ${q}
${how ? "How to answer: " + how + "\n" : ""}
Rules:
- Stay on the course's topics. If the question is unrelated, answer in one sentence and steer back.
- Never write code for a lesson's coding exercise${fn ? " (`" + fn + "`)" : ""}, not even part of it, even if asked. Never say which option is right in a Check or Practice question, and never give the word for an Explain gap: say that the lesson gives a clue first.
- If they describe their own situation, answer for that situation.
- Plain words, short paragraphs, under 120 words. Explain any jargon you use. Wrap identifiers in backticks.
- Reply with the answer only.`;
  try {
    const { text } = await sample(prompt, withTrace({ onText: ({ text }) => {
      if (coachTurn !== turn) return;
      turn.a = leaks(text) ? LEAKED : text;
      const el = $("coachA"); if (el) el.innerHTML = fmt(turn.a);
    } }, { feature: "coach", lesson_id: id || "", step: screen, question: q, session: coachSession, exercise_fn: fn, word_limit: 120, chip: !!opts.how,
           guard: guarded ? "solution_request" : "", request: turn.request, ...(turn.retryOf ? { retry_of: turn.retryOf } : {}) }));
    turn.a = text;
    if (leaks(text)) { turn.a = LEAKED; turn.failed = true; }
  } catch (e) {
    if (e && e.code === "not_granted") { sample = null; sampleOff = true; document.body.classList.add("no-ai"); }
    turn.a = tutorSays(e, "The answer didn't come through. Try again in a moment.");
    turn.failed = true;
  }
  turn.streaming = false;
  coachSetBusy(false);
  if (coachTurn === turn && !$("coachDrawer").hidden) coachShow();
}

// ---- events: the coach's own buttons, Escape, and Tab kept inside the open drawer ----
for (const b of coachBtns) b.addEventListener("click", () => { if ($("coachDrawer").hidden) coachOpen(); else coachClose(); });
$("coachClose").addEventListener("click", () => coachClose());
$("coachDim").addEventListener("click", () => coachClose());  // a press outside the drawer
$("coachSayX").addEventListener("click", coachDismiss);
$("coachSayChip").addEventListener("click", coachSayChip);
addEventListener("storage", e => { if (e.key === COACH_KEY) coachSettle(false); });  // another tab muted him, or closed his line
$("coachMute").addEventListener("click", e => {
  const on = !coachKept().mute;
  e.currentTarget.setAttribute("aria-checked", String(on));
  coachSave({ mute: on });
});
$("coachDrawer").addEventListener("click", e => {
  const ask = e.target.closest("[data-coach-ask]"), fb = e.target.closest("[data-coach-fb]");
  if (ask && coachList[+ask.dataset.coachAsk]) coachAsk(coachList[+ask.dataset.coachAsk]);
  else if (fb) coachVerdict(fb.dataset.coachFb === "got");
});
$("coachForm").addEventListener("submit", e => {
  e.preventDefault();
  const input = $("coachInput"), q = input.value;
  if (!q.trim() || coachBusy) return;
  input.value = ""; coachAskLive(q);
});
// Where Tab goes from `at` in an open drawer whose controls are `stops`, in order: round to the other end
// from the last and the first, and back inside from anywhere else. null leaves Tab to the browser.
function coachTab(stops, at, back) {
  if (!stops.length) return null;
  const i = stops.indexOf(at);
  if (i < 0) return back ? stops[stops.length - 1] : stops[0];
  if (back && i === 0) return stops[stops.length - 1];
  if (!back && i === stops.length - 1) return stops[0];
  return null;
}
document.addEventListener("keydown", e => {
  const drawer = $("coachDrawer");
  if (e.key === "Escape") {
    if (!drawer.hidden) { e.stopImmediatePropagation(); coachClose(); }  // the drawer first, and nothing behind it
    // his line, but only when Escape is not for something else that is open (the Notebook, the study list, a review,
    // search, the bar for picked words, a word's tip, a "you met this in" or trust note, a dialog)
    else if (!$("coachSay").hidden && $("drawer").hidden && !pkOpen && $("focus").hidden && $("search").hidden && $("selbar").hidden
      && !tipFor && !cbOpen && !trustOpen && !document.querySelector("dialog[open]")) coachDismiss();
    return;
  }
  if (e.key !== "Tab" || drawer.hidden) return;
  const stops = [...drawer.querySelectorAll("button, input")].filter(el => !el.disabled && el.getClientRects().length);
  const at = drawer.contains(document.activeElement) ? document.activeElement : null;
  // from the answer itself (it takes focus after Got it), Tab goes to the next control after it, or round to the first
  const beside = at && !stops.includes(at) ? (e.shiftKey ? stops.filter(el => at.compareDocumentPosition(el) & 2).pop() : stops.find(el => at.compareDocumentPosition(el) & 4)) : null;
  const to = beside || coachTab(stops, at, e.shiftKey);
  if (to) { e.preventDefault(); to.focus(); }
}, true);
