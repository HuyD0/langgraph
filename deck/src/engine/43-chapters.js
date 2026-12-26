// The training route and the technical diagram answer different questions.
// Derive the chapter boundaries from the same goal cards as the step counter.
// Store step IDs, never indexes. A review can visit another stop without moving the bookmark.
const D = Deck, UI = D.ui, storageKey = "deck.route.v1";
const key = step => step.scene + "." + step.beat;
const enabled = () => !!document.getElementById("shiftRooms") && (D.map.on || D.map.has());
let dialog, selected, target, stop, pausedBefore, itinerary;
let record;
function read() {
  if (record) return record;
  let saved;
  try { saved = JSON.parse(localStorage.getItem(storageKey)); } catch {}
  record = {
    passed: new Set(Array.isArray(saved?.passed) ? saved.passed : []),
    stop: typeof saved?.stop === "string" ? saved.stop : "",
    // After a restart: the steps learned since then. Null until the learner has started again.
    again: Array.isArray(saved?.again) ? new Set(saved.again) : null
  };
  return record;
}
function save() {
  if (D.state.still) return;
  try { localStorage.setItem(storageKey, JSON.stringify({...record, passed: [...record.passed], again: record.again && [...record.again]})); } catch {}
}
// Starting again clears the chapters too. The lights on the diagram stay lit, so the steps
// learned before the restart are still in D.state.learned and no longer count here.
function reset() {
  const data = read();
  data.stop = "";
  data.passed.clear();
  data.again = new Set();
  save();
}
// Called for a step that has played to its end.
function learned(at) {
  const { again } = read();
  if (!again || again.has(at)) return;
  again.add(at);
  save();
}
const sections = {
  path: [
    ["path.4", "Write the request", "Find the team’s file and add its warehouse entry."],
    ["path.8", "Check the settings", "Find the rules that decide whether the file is valid."],
    ["path.10", "Request a review", "Follow the checks and the review before the change is merged."],
    ["path.15", "Follow the run", "Compare the request, the plan and the warehouse that gets made."]
  ],
  trouble: [
    ["failed.1", "A failed run", "Find what stopped the run and decide what to fix.", "Monday"],
    ["manual.1", "A setting changed", "The live warehouse and the file disagree. What happened?", "Tuesday"],
    ["undo.2", "Undo a live change", "The warehouse stops too soon. How would you put the old setting back?", "Wednesday"],
    ["rename.2", "Review a rename", "Check what a new name would do to a warehouse that people use.", "Thursday"],
    ["rename.3", "Review the week", "Look back at the four incidents and how the team handled them.", "Friday"]
  ]
};
function route() {
  if (itinerary) return itinerary;
  const steps = D.stepList(D.story), { goals, final, optional } = D.goalList(D.story);
  const chapters = goals.map(g => ({
    number: g.n, id: g.card.scene, start: steps[g.card.index],
    title: D.esc(steps[g.card.index].def.card.title),
    label: "Chapter " + g.n, steps: steps.slice(g.card.index + 1, g.reached.index + 1)
  }));
  const ticket = steps[goals.at(-1).reached.index + 1];
  const project = { id: ticket.scene, start: ticket, label: "Final task", title: "Your ticket and final review",
    steps: steps.slice(ticket.index + 1, final.index + 1) };
  const more = optional.map(op => ({ id: op.scene, start: steps[op.from], label: "Optional training",
    title: D.esc(op.name), steps: steps.slice(op.from, op.to + 1).filter(x => !x.def.card) }));
  itinerary = { chapters, project, more, all: [...chapters, project, ...more] };
  return itinerary;
}
function covered(s) {
  const { passed, again } = read(), at = key(s);
  return passed.has(at) || (again ? again.has(at) : !!D.state.learned[at]);
}
function complete(part) {
  return part.steps.every(covered) && (part !== route().project || UI.finalAnswered());
}
// Use the same task boundaries for the title, the selected stop and the map.
// The first chapter follows a request. The second follows the days on call.
const shortNames = {
  "path.4":"Write", "path.8":"Check", "path.10":"Review", "path.15":"Run",
  "failed.1":"Failure", "manual.1":"Setting", "undo.2":"Undo", "rename.2":"Rename", "rename.3":"Recap"
};
function opening(number) {
  const part = route().chapters[number - 1];
  const names = sections[part.id];
  let start = 0;
  const stops = names.map(([end, title, , day], index) => {
    const last = part.steps.findIndex(step => key(step) === end);
    const numbers = start === last ? String(last + 1) : (start + 1) + "–" + (last + 1);
    const range = (start === last ? "Step " : "Steps ") + numbers;
    const done = part.steps.slice(start, last + 1).every(covered);
    const planned = read().stop === end && !D.lookup.on();
    start = last + 1;
    const label = (day ? day + ". " : "") + title + ". " + range +
      (done ? ". Complete" : "") + (planned ? ". Your stopping point" : "");
    return '<li class="' + (done ? "visited " : "") + (planned ? "planned" : "") + '" aria-label="' + D.esc(label) +
      '" style="--order:' + index + '"><i aria-hidden="true">' + (done ? mark : "") + '</i><b>' +
      shortNames[end] + '</b><small>' + (day ? day.slice(0,3) : numbers) + '</small></li>';
  });
  return '<ol class="chapter-stops' + (number === 2 ? " week" : "") + '" aria-label="' +
    (number === 1 ? "Steps in this chapter" : "Your week on call") + '">' + stops.join("") + '</ol>';
}
function progress(number) {
  const {steps} = route().chapters[number - 1];
  return {count: steps.filter(covered).length, total: steps.length};
}
function contains(part, at) {
  return key(part.start) === at || part.steps.some(s => key(s) === at);
}
// Called only after pending decisions and checks have had their turn at Next.
// A quick Next counts as visiting that step. Jumping past it does not.
function advance() {
  const s = D.state;
  if (!enabled() || s.still || s.lookup) return;
  const at = s.atKey;
  const part = route().all.find(p => contains(p, at));
  if (!part) return;
  const data = read(), first = !data.passed.has(at);
  data.passed.add(at);
  const reached = data.stop === at;
  if (reached) data.stop = "";
  if (first || reached) save();
  return { reached, part, celebrate: first && part.number && key(part.steps.at(-1)) === at && complete(part) };
}
function arrived(event) {
  if (!event) return;
  if (event.celebrate) {
    const bar = document.querySelector("#chline .chl-fill");
    bar?.animate([{filter:"brightness(2)"}, {filter:"none"}], 360);
    UI.say?.(event.part.label + " complete.");
  }
  if (event.reached) {
    open(event.celebrate ? event.part.label + " complete" : "You reached your stopping point", event.celebrate && event.part);
    if (event.celebrate) dialog.querySelector(".done[data-part=" + event.part.id + "] .route-pin")
      ?.animate([{transform:"scale(.65)"}, {transform:"scale(1.15)"}, {transform:"scale(1)"}], 320);
  }
}

const mark = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="m4 10 4 4 8-8"/></svg>';
const train = '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="4" y="2" width="12" height="13" rx="2.5"/><path d="M4 9h12M7 12h1m4 0h1M7 15l-3 3m9-3 3 3"/></svg>';
const trace = '<button type="button" class="route-trace" data-route="diagram">Where does my change go? ↗</button>';
// A game can already be cleared while another run is in progress.
// Each game owns that record. The route only reads it.
const games = {
  friday: {name:"Friday’s shift", get mission() { return D.friday; }, art: () => document.querySelector('[data-view="signal"]')?.src},
  "first-train": {name:"First Train", get mission() { return D.firstTrain; }, art: () => document.querySelector('[data-view="sunrise"]')?.src},
  "night-watch": {name:"Night Watch", get mission() { return D.nightWatch; },
    art: () => document.getElementById("friday-art")?.content.querySelectorAll("img")[2]?.src}
};
function availableGames() {
  const ids = ["first-train", "night-watch"];
  if (D.friday?.available()) ids.push("friday");
  return ids;
}
function totals() {
  const {chapters} = route();
  const count = availableGames().filter(id => games[id].mission.cleared).length;
  return chapters.filter(complete).length + ' of ' + chapters.length + ' chapters complete' +
    (count ? ' · <span>' + count + (count === 1 ? ' game' : ' games') + ' cleared</span>' : '');
}
// Prefer the game the learner just left when several are in progress. Never write a lesson bookmark.
const lastGameKey = "deck.last-game.v1";
let lastGame;
function shortcut() {
  if (!lastGame) {
    try { lastGame = localStorage.getItem(lastGameKey); } catch {}
  }
  const choices = availableGames();
  const resume = id => games[id].mission.label().startsWith("Resume");
  const id = choices.includes(lastGame) && resume(lastGame) ? lastGame :
    choices.find(resume) || choices.find(k => !games[k].mission.cleared) || "first-train";
  return {id, label: games[id].mission.label()};
}
const replayIcon = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3.6 10a8.5 8.5 0 1 1 1.3 6M3.6 4v6h6"/></svg>';
function ticketLabel(id, compact) {
  const text = games[id].mission.label();
  if (!compact) return text;
  const resume = text.startsWith("Resume");
  return '<span class="ticket-name">' + games[id].name + '</span><span class="ticket-seal">Cleared</span>' +
    '<span class="ticket-action">' + (resume ? 'Resume' : 'Replay ' + replayIcon) + '</span>';
}
function ticket(id, attr) {
  const game = games[id], done = game.mission.cleared, art = game.art();
  const map = attr === "data-route";
  // Friday also lets the learner read the previous result before starting a new shift.
  const debrief = map && id === "friday" && game.mission.label().endsWith("Debrief");
  return '<div class="station-ticket' + (done ? " done" : "") + '" data-ticket="' + id + '">' +
    (art ? '<img class="ticket-art" alt="" src="' + art + '">' : "") +
    '<div class="ticket-text"><small><span class="ticket-note">Optional game</span><span class="ticket-done">Optional game · complete</span></small>' +
    '<button type="button" class="ticket-go" ' + attr + '="' + id + '">' + ticketLabel(id, map && done) + '</button></div>' +
    '<i class="ticket-check" aria-hidden="true">' + mark + '</i>' +
    (map && id === "friday" ? '<button type="button" data-route="debrief"' + (debrief ? '' : ' hidden') + '>Debrief</button>' : '') + '</div>';
}
// Keep the same focus target and selected stopping point when a game closes.
function refresh(id) {
  lastGame = id;
  if (!D.state.still) {
    try { localStorage.setItem(lastGameKey, id); } catch {}
  }
  const button = document.querySelector("#card [data-game-shortcut]");
  if (button) {
    const next = shortcut();
    button.dataset.act = next.id;
    button.textContent = next.label;
  }
  const game = games[id].mission, done = game.cleared;
  for (const el of document.querySelectorAll('.station-ticket[data-ticket="' + id + '"]')) {
    const button = el.querySelector(".ticket-go");
    const compact = button.dataset.route && done;
    const before = compact && !el.classList.contains("done") && el.offsetHeight;
    el.classList.toggle("done", done);
    button.innerHTML = ticketLabel(id, compact);
    const debrief = el.querySelector('[data-route="debrief"]');
    if (debrief) debrief.hidden = !game.label().endsWith("Debrief");
    if (before) el.animate([{height:before+"px"}, {height:el.offsetHeight+"px"}], {duration:280,easing:"ease-out"});
  }
  if (dialog?.open) {
    const summary = dialog.querySelector("header p"), next = totals();
    if (next !== summary.innerHTML) summary.innerHTML = next;
  }
}
function row(part, current, at) {
  const done = complete(part);
  const i = part.steps?.findIndex(s => key(s) === at) ?? -1;
  const state = done ? "Complete" : i >= 0 && part.number ? "Step " + (i + 1) + " of " + part.steps.length :
    contains(part, at) || part.steps.some(covered) ? "In progress" : part.number ? part.steps.length + " steps" : "Not started";
  if (done && part.number && part !== current) {
    return '<button type="button" data-part="' + part.id + '" class="route-node done review">' +
      '<span class="route-pin" aria-hidden="true">' + mark + '</span><small>' + part.label + ' · Complete</small>' +
      '<strong>' + part.title + '</strong><span class="route-review">Review</span></button>';
  }
  const glyph = done ? mark : current === part ? train : part.number || "◇";
  return '<button type="button" data-part="' + part.id + '" class="route-node' + (done ? " done" : "") +
    (current === part ? " current" : "") + '"><span class="route-pin" aria-hidden="true">' + glyph +
    '</span><small>' + (part.number ? "Learn · " : "") + part.label + ' · ' + state + '</small><strong>' + part.title + '</strong></button>';
}
function plan(part, i, review) {
  const steps = part.steps, n = steps.length;
  if (review) return '<div class="route-kicker">' + part.label + ' · Complete</div><h2>' + part.title +
    '</h2><p>Revisit the ' + n + ' steps in this chapter. You can return to your saved step at any time.</p>';
  const [end, title, description, day] = sections[part.id].find(([id]) => steps.findIndex(s => key(s) === id) >= i);
  const last = steps.findIndex(s => key(s) === end);
  const button = (j, label) => '<button type="button" data-stop="' + key(steps[j]) + '">' + label +
    '<small>' + (i === j ? "Step " + (i + 1) : "Steps " + (i + 1) + "–" + (j + 1)) + '</small></button>';
  const meter = steps.map((s,k) => '<i class="' + (k === i ? "now" : covered(s) ? "read" : "") + '"></i>').join("");
  const choices = last < n - 1 ? button(last, "After this task") : "";
  return '<div class="route-kicker">' + part.label + (day ? " &nbsp; / &nbsp; " + day : "") +
    '</div><h2>' + title + '</h2><p>' + description + '</p><div class="route-meter" role="img" aria-label="Step ' +
    (i + 1) + ' of ' + n + '">' + meter + '</div><div class="route-until">Where do you want to stop?</div>' +
    '<div class="route-options" role="group" aria-label="Stopping point">' + choices + button(n - 1, "Finish chapter " + part.number) + '</div>';
}
function pickStop(button) {
  stop = button.dataset.stop;
  for (const b of dialog.querySelectorAll("[data-stop]")) b.setAttribute("aria-pressed", String(b === button));
}

const descriptions = {
  ticket: "Handle the reports team’s request, verify the result and answer the final questions.",
  job: "Let a team ask for a different number of clusters.",
  merge: "Add a label to each warehouse so cost reports name it.",
  deep: "See how Terraform talks to Databricks and how to read a run."
};
function select(part, focus) {
  selected = part;
  const at = D.lookup.place() || D.state.atKey;
  const resumable = contains(part, at);
  const review = !resumable && complete(part);
  const area = dialog.querySelector(".route-work");
  stop = "";
  let content, action;
  const i = resumable ? part.steps.findIndex(s => key(s) === at) : review ? -1 : part.steps.findIndex(s => !covered(s));
  target = i > 0 || (resumable && i === 0) ? part.steps[i] : part.start;
  if (part === route().project && !resumable && !review && i === -1) target = part.steps.at(-1);
  if (part.number) {
    content = plan(part, Math.max(i, 0), review);
    // The map only opens the briefing; the card's own button starts the chapter
    action = review ? "Review chapter " + part.number : target === part.start ? "Go to chapter " + part.number : "Continue at step " + (i + 1);
  } else {
    content = '<div class="route-kicker">' + part.label + '</div><h2>' + part.title + '</h2><p>' + descriptions[part.id] + '</p>';
    action = review ? "Review" : resumable || target !== part.start ? "Continue" : "Start";
  }
  const back = D.lookup.on()?.at && D.current().id !== "mission";
  const returning = back && resumable;
  if (returning) {
    content = '<div class="route-kicker">' + part.label + '</div><h2>' + part.title + '</h2><p>Your place is saved while you review.</p>';
    action = "Back to your saved step";
  }
  // The chapter's one primary button. The optional game's ticket is listed on the map, apart from it.
  area.innerHTML = content + '<button type="button" class="route-go" data-route="' + (returning ? "return" : "go") + '">' + action + ' →</button>' +
    (back && !returning ? '<button type="button" class="route-back" data-route="return">Back to your saved step</button>' : "");
  const options = [...area.querySelectorAll("[data-stop]")];
  if (options.length) pickStop(options.find(b => b.dataset.stop === read().stop) || options[0]);
  for (const b of dialog.querySelectorAll("[data-part]:not(.review)")) b.setAttribute("aria-pressed", String(b.dataset.part === part.id));
  if (focus) {
    area.focus({preventScroll:true});
    area.scrollIntoView({block:"nearest"});
  }
}
function close() {
  if (!dialog?.open) return;
  dialog.close();
  D.state.paused = pausedBefore;
}
function midCourse(at) {
  const { chapters, project } = route();
  return at !== key(project.steps.at(-1)) && [...chapters, project].some(p => contains(p, at));
}
function go() {
  close();
  const at = D.lookup.place();
  // A finished part is a review. Optional training taken in the middle of the course is a side trip.
  // Both keep the learner's saved step.
  if (at && !contains(selected, at) && (complete(selected) || (route().more.includes(selected) && midCourse(at))))
    return D.lookup.go(target.scene, target.beat);
  read().stop = stop;
  save();
  if (key(target) === at) {
    if (D.lookup.on()) return D.lookup.back();
    if (UI.resumeAt) return D.nav.resume();
    return;
  }
  D.lookup.end();
  D.nav.goto(target.scene, target.beat);
}
function click(e) {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.part) {
    const part = route().all.find(p => p.id === b.dataset.part);
    if (b.classList.contains("review")) {
      close();
      return D.lookup.go(part.start.scene, part.start.beat);
    }
    return select(part, true);
  }
  if (b.dataset.stop) return pickStop(b);
  switch (b.dataset.route) {
    case "close": return close();
    case "go": return go();
    case "return": close(); return D.lookup.back();
    case "pause": close(); return D.lookup.go("mission", 0);
    case "night-watch": return D.nightWatch.open(b);
    case "first-train": return D.firstTrain.open(b);
    case "debrief": return D.friday.open(b);
    case "friday": return D.friday.open(b, true);
    case "diagram": close(); return D.map.openBig(true);
  }
}
function open(message, finished) {
  if (!enabled() || dialog?.open) return;
  if (!dialog) {
    dialog = document.createElement("dialog");
    dialog.id = "chapters";
    dialog.setAttribute("aria-labelledby", "route-heading");
    document.body.append(dialog);
    dialog.addEventListener("click", click);
    dialog.addEventListener("cancel", e => { e.preventDefault(); close(); });
    for (const type of ["pointerdown","pointerup","touchstart","touchend","keydown"]) {
      dialog.addEventListener(type, e => {
        e.stopPropagation();
        if (e.key === "m" || e.key === "M") close();
      });
    }
  }
  const {chapters, project, more, all} = route();
  const at = D.lookup.place() || D.state.atKey;
  const current = all.find(p => contains(p, at)) ||
    chapters.find(p => !complete(p)) || project;
  const extra = more.map(p => {
    const available = UI.finalReached() || UI.isReached(D.stations[D.byId[p.id].station]);
    return available ? '<button type="button" data-part="' + p.id + '">' + p.title +
      (complete(p) ? ' ✓' : '') + '</button>' : '<p>' + p.title + ' · After the final task</p>';
  }).join("");
  const saved = D.store.works() ? "Games and lessons save separately on this device." : "Storage is off. Leave this tab open to keep your place.";
  const result = finished ? '<small>' + (finished.number === 1 ?
    "You traced a request to a live warehouse." :
    "You reviewed four incidents and their fixes.") + '</small>' : "";
  dialog.innerHTML = '<div class="route-inner"><header><div class="route-kicker"><span class="route-icon" aria-hidden="true">' + train +
    '</span> Akihabara &nbsp;/&nbsp; Platform</div><h1 id="route-heading" tabindex="-1">Learn &amp; play</h1><p aria-live="polite">' + totals() +
    '</p><button type="button" class="route-close" data-route="close" aria-label="Close chapter map">×</button></header>' +
    (message ? '<div class="route-stop" role="status"><div>' + message + result + '</div><button type="button" data-route="pause">Pause here</button></div>' : '') +
    '<div class="route-grid"><div><nav class="route-panel" aria-label="Training route">' +
    // The games are listed from the first open, each under its chapter, so they are found without selecting one
    [...chapters, project].map(part => row(part, current, at) + (part.number === 1 ? ticket("first-train", "data-route") :
      part.number === 2 ? ticket("night-watch", "data-route") : "")).join("") +
    (D.friday?.available() ? ticket("friday", "data-route") : "") +
    '<details ' + (more.includes(current) ? "open" : "") + '><summary>Optional training</summary>' + extra +
    '</details></nav></div><div><section class="route-work" aria-label="Plan your session" tabindex="-1"></section>' +
    '<p class="route-note">' + saved + '</p></div>' + trace + '</div></div>';
  select(current, false);
  pausedBefore = !!D.state.paused;
  D.state.paused = true;
  dialog.showModal();
  dialog.querySelector("#route-heading").focus({preventScroll:true});
  dialog.scrollTop = 0;
}
D.chapters = { enabled, shortcut, opening, progress, open, close, isOpen: () => !!dialog?.open, advance, arrived, learned, reset, ticket, refresh };
