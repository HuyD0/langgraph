// A local simulation. The shift never reads or advances a lesson or a chapter.
const storageKey = "deck.friday.v2";
const records = ["file", "live", "log"];
const tickets = ["__DECK_ENV_DEV__-finance-a", "__DECK_ENV_DEV__-finance-b"];
const assets = ["A", "B"];
function fresh(replay = false) {
  return {
    phase: "brief", replay, evidence: [], called: false, released: false,
    selected: 0, result: null, lanes: tickets.map(() => ({
      stage: "plan", changed: false, file: 10, draft: 10, live: 30, audit: null, job: false, investigated: false, stopped: false,
    })),
  };
}
const validTimer = n => Number.isInteger(n) && n >= 5 && n <= 30 && n % 5 === 0;
const short = (s, i) => i === (s.replay ? 0 : 1);
const meets = (s, i, n) => short(s, i) ? n === 10 : n > 20;
const correct = (s, i) => {
  const t = s.lanes[i];
  return t.stage === "checked" && t.file === t.live && meets(s, i, t.live) && !t.job;
};
const ready = s => s.lanes.every((_, i) => correct(s, i));
const committed = s => s.lanes.every(t => ["sent", "checked"].includes(t.stage));
const timedOut = (timer, minute) => minute >= timer;

// A finished run is a record of what happened then. An independent schedule
// can still change Live. Only the first successful change on one line races it.
function move(s, key, value) {
  if (s.phase === "end") return key === "again" ? fresh(!s.replay) : s;
  if (s.phase === "brief") {
    if (records.includes(key)) {
      s.evidence = s.evidence.filter(k => k !== key).concat(key);
    } else if (key === "call" && s.evidence.includes("log")) {
      s.called = true;
    } else if (s.called && key === (s.replay ? "replan" : "wait")) {
      s.released = true;
    } else if (s.released && key === "handoff") {
      s.phase = "finance";
    }
    return s;
  }
  const i = s.selected, t = s.lanes[i];
  if (key === "a" || key === "b") s.selected = key === "a" ? 0 : 1;
  if (key === "edit" && (t.stage === "plan" || (t.stage === "checked" && !t.job))) t.stage = "edit";
  if (key === "dial" && t.stage === "edit" && validTimer(value)) t.draft = value;
  if (key === "review" && t.stage === "edit") {
    t.file = t.draft;
    t.stage = "plan";
  }
  if (key === "send" && t.stage === "plan") {
    t.changed = t.file !== t.live;
    t.live = t.file;
    t.stage = "sent";
    if (t.changed && !t.stopped && short(s, i) && meets(s, i, t.file)) {
      t.job = true;
      t.live = 30;
    }
  }
  if (key === "inspect" && t.stage === "sent") t.stage = "checked";
  if (key === "trace" && t.stage === "checked" && t.job) t.audit = 0;
  if (key === "seek" && t.job && t.audit !== null && Number.isInteger(value) && value >= 0 && value <= 10) {
    t.audit = value;
    if (value >= 7) t.investigated = true;
  }
  if (key === "stop" && t.investigated && t.job) {
    t.stopped = true;
    t.audit = null;
    t.job = false;
    t.stage = "plan";
  }
  // The break happens once. Repairing tomorrow's timer cannot change today's story.
  if (key === "break" && !s.result && committed(s)) s.result = s.lanes.map(lane => lane.live);
  if (key === "report" && s.result && ready(s)) s.phase = "end";
  return s;
}

function migrate(data) {
  const s = fresh(data?.replay === true);
  const oldSteps = ["trace", "contact", "advise", "resolved", "predict", "recommend", "run",
    "verify", "investigate", "evidence", "recheck", "result", "debrief"];
  const step = oldSteps.indexOf(data?.step);
  if (step < 0 || ![0, 1].includes(data.ticket)) return fresh();
  if (step >= 1) s.evidence.push("log");
  s.called = step >= 2;
  s.released = step >= 3;
  if (step < 4) return s;
  s.phase = "finance";
  s.selected = data.ticket;
  // Keep completed requests. Re-open the active request at its plan, since
  // the old multiple-choice answers were never actual operations on a timer.
  for (let i = 0; i < 2; i++) {
    if (i < data.ticket || data.step === "debrief" || data.step === "result") {
      const n = short(s, i) ? 10 : 30;
      Object.assign(s.lanes[i], { file: n, draft: n, live: n, stage: "checked" });
    }
  }
  if (data.step === "debrief") s.phase = "end";
  return s;
}
function restore(s) {
  if (!s || !["brief", "finance", "end"].includes(s.phase) || ![0, 1].includes(s.selected) ||
      ![s.called, s.released, s.replay].every(v => typeof v === "boolean") ||
      !Array.isArray(s.evidence) || !s.evidence.every(k => records.includes(k)) ||
      (s.called && !s.evidence.includes("log")) || (s.released && !s.called) ||
      (s.phase !== "brief" && !s.released) ||
      !(s.result === null || (Array.isArray(s.result) && s.result.length === 2 && s.result.every(validTimer))) ||
      !Array.isArray(s.lanes) || s.lanes.length !== 2 || !s.lanes.every(t =>
        t && validTimer(t.live) && validTimer(t.file) && validTimer(t.draft) &&
        (t.audit === null || (t.job && t.stage === "checked" && Number.isInteger(t.audit) && t.audit >= 0 && t.audit <= 10)) &&
        ["plan", "edit", "sent", "checked"].includes(t.stage) &&
        [t.job, t.investigated, t.stopped, t.changed].every(v => typeof v === "boolean") &&
        (!t.job || (!t.stopped && ["sent", "checked"].includes(t.stage)))) ||
      (s.phase === "end" && !ready(s))) return fresh();
  return s;
}
function load() {
  try {
    if (Deck.state.still) return fresh();
    const data = localStorage.getItem(storageKey);
    return data ? restore(JSON.parse(data)) : migrate(JSON.parse(localStorage.getItem("deck.friday.v1") || "null"));
  } catch {
    return fresh();
  }
}
let state;
function save() {
  if (Deck.state.still) return;
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {
    /* Keep the in-tab state. */
  }
}
function label() {
  state ??= load();
  if (state.phase === "end") return "Friday’s shift · Debrief";
  if (state.phase === "finance") return "Resume Friday · Finance";
  return state.evidence.length ? "Resume Friday · With Nao" : "Friday’s shift · Practice";
}

const lines = {
  opening: "Wait… nobody’s touched this file in a month. Where’d this resize come from?",
  guess: "Yeah, I thought so too. Could’ve been a script, though.",
  early: "Hang on. I haven’t confirmed anything. Look at the arrow.",
  find: "Okay, I’ll hold off. Can you see which account changed it?",
  file: "Huh. Same size in the file all month.",
  live: "Small. Yeah, that’s what the plan found, too.",
  log: "Oh! It was an automated job. I almost blamed the last person who edited the file.",
  ask: "Wait. What if they still need the bigger warehouse?",
  wait: "Whew. I was this close to hitting confirm. I’ll wait till seven.",
  restore: "That would’ve run again tomorrow. Glad you called. Let’s check the new plan.",
  pass: "Hey. You take Finance. I’ll back you up.",
  learn: "Auto stop turns off a warehouse after it sits idle. The timer sets how long it waits.",
  site: "Someone changed it on the website.",
  match: "The sizes don’t match. I can’t tell why yet.",
  fixed: "Oh, Terraform already fixed it.",
  call: "Hey, why’d your job resize the warehouse?",
  confirm: "I’d go ahead and confirm.",
  stay: "Let’s keep it at Small till seven.",
  shrink: "Let’s review a plan to go back to 2X-Small.",
  holdFinance: "Wait. They need twenty minutes. Let’s hold this run and ask for a plan that keeps thirty.",
  okFinance: "Ten minutes. That’s what they asked for.",
  needed: "Oh, you caught me. Yeah, I scheduled it. We need that extra power till the report wraps at seven.",
  mistake: "That one’s on me. An old schedule ran. I’ve turned it off. Our usual size is fine.",
};

const warehouse = "__DECK_ENV_DEV__-data-science";
const path = {
  arrow: "M3 12h18m-7-7 7 7-7 7",
  arrow2: "m9 5 7 7-7 7",
  clue: "M9 18h6m-5 3h4m1-6c0-2 3-2 3-7a6 6 0 0 0-12 0c0 5 3 5 3 7z",
  file: "M5 2h10l4 4v16H5zM8 8h4m-4 4h8m-8 4h6",
  repeat: "M4 5v6h6m-6 0a8 8 0 1 1 2 7",
  log: "M16 2H3v18h6M6 6h7m-7 4h3m11 5a4.5 4.5 0 1 0-9 0 4.5 4.5 0 1 0 9 0m-1 3 4 4",
  warehouse: "M3 20h18M4 20V8l8-5 8 5v12M8 20V12h8v8m-8-4h8",
};
const icon = (n) =>
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" aria-hidden="true"><path d="' +
  path[n] +
  '"/></svg>';
const speakIcon = (on) =>
  '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M3 9v6h4l6 5V4L7 9Z"/><path d="' +
  (on ? "M16 8q4 4 0 8M19 5q7 7 0 14" : "m17 10 5 5m0-5-5 5") +
  '"/></svg>';

function runHandoff() {
  speak("pass");
  const cut = document.createElement("div");
  cut.id = "shift-film";
  cut.setAttribute("role", "dialog");
  cut.setAttribute("aria-modal", "true");
  cut.setAttribute("aria-label", "Nao hands you the Finance ticket");
  cut.innerHTML =
    '<div class="painting"></div><div class="trackview"></div><canvas aria-hidden="true"></canvas><div class="line"><b>Nao</b><p>' +
    lines.pass.replace(" I’ll", "<br>I’ll") +
    '</p></div><div class="ticket"><svg aria-hidden="true" width="44" height="44" viewBox="0 0 48 48" stroke="currentColor" stroke-width="2" fill="none"><path d="M15 3h18l12 12v18L33 45H15L3 33V15zM16 10l4 28m8-28 4 28M10 15h27M11 21h27M12 27h27M13 33h27"/></svg><span>Two requests</span><strong>Finance</strong></div><button id="skip-film">Skip ' +
    icon("arrow2") +
    "</button>";
  dialog.append(cut);
  city.sync();
  $("#friday").inert = true;
  const cn = cut.querySelector("canvas"),
    ctx = cn.getContext("2d");
  const token = (k) => getComputedStyle(document.documentElement).getPropertyValue(k).trim();
  const pale = token("--sky-title"),
    edge = token("--track-ink"),
    warm = token("--sky-dawn");
  const a = cut.querySelector(".painting"),
    b = cut.querySelector(".trackview"),
    line = cut.querySelector(".line"),
    tag = cut.querySelector(".ticket");
  const clip = (x) => Math.min(1, Math.max(0, x));
  const smooth = (x) => {
    x = clip(x);
    return x * x * (3 - 2 * x);
  };
  let w = 0,
    h = 0,
    start,
    raf,
    done = false;
  function render(ms) {
    if (w !== cut.clientWidth || h !== cut.clientHeight) {
      w = cut.clientWidth;
      h = cut.clientHeight;
      let scale = Math.min(2, devicePixelRatio);
      cn.width = w * scale;
      cn.height = h * scale;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
    }
    const street = smooth((ms - 2740) / 200),
      lead = smooth(ms / 160);
    line.style.opacity = smooth((ms - 100) / 170) * (1 - street);
    tag.style.opacity = smooth((ms - 2790) / 180);
    let u = 1 - Math.pow(1 - clip((ms - 2750) / 460), 3);
    tag.style.transform =
      "translate(-50%,-50%) perspective(750px) translateY(" + (1 - u) * 65 + "px) rotateX(" + (1 - u) * -50 + "deg)";
    ctx.clearRect(0, 0, w, h);
    ctx.lineCap = "round";
    let seconds = ms / 1000;
    for (let j = 1; j < Math.ceil((w * h) / 1400); j++) {
      const near = 0.28 + (0.72 * ((j * 197) % 89)) / 89;
      const velocity = 440 + near * 800;
      const y = ((j * 113.59 + seconds * velocity) % (h + 90)) - 40;
      const x = ((j * 163.25 + w + 80 - y * 0.055 + 18 * Math.sin(j * 0.12)) % (w + 50)) - 25;
      const alpha = x > w * 0.29 && x < w * 0.75 ? 0.27 : 1;
      ctx.globalAlpha = (0.035 + 0.16 * near) * alpha * lead;
      ctx.strokeStyle = x < w * 0.16 ? warm : j % 4 === 0 ? edge : pale;
      ctx.lineWidth = 0.28 + 0.75 * near * near;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - near * 1.7, y + velocity / 52);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    const fadeOut = 1 - smooth((ms - 3820) / 180);
    b.style.opacity = street * fadeOut;
    a.style.opacity = lead * (1 - street);
    tag.style.opacity *= fadeOut;
    cn.style.opacity = fadeOut;
  }
  function finish() {
    if (done) return;
    done = true;
    cancelAnimationFrame(raf);
    cut.remove();
    city.sync();
    silence();
    $("#friday").inert = false;
    dialog.removeEventListener("keydown", key);
    act("handoff");
  }
  function key(e) {
    if (e.key === "Escape") {
      e.preventDefault();
      finish();
    } else if (e.key === "Tab") {
      e.preventDefault();
      $("#skip-film").focus();
    }
  }
  function tick(t) {
    if (start == null) start = t;
    let dt = t - start;
    if (dt >= 4000) {
      finish();
      return;
    }
    render(dt);
    raf = requestAnimationFrame(tick);
  }
  cut.querySelector("#skip-film").onclick = finish;
  dialog.addEventListener("keydown", key);
  cut.querySelector("#skip-film").focus({ preventScroll: true });
  render(0);
  raf = requestAnimationFrame(tick);
}

let dialog, launcher, clips, city, line, voiced = false;
const $ = (selector) => dialog.querySelector(selector);
let player;
function silence() {
  if (!player) return;
  player.onended = player.onerror = null;
  player.pause();
}
function speak(key, done) {
  silence();
  line = key;
  if (!voiced || !key || document.hidden) return done?.();
  if (!player) player = new Audio();
  const fail = () => {
    if (player.onerror !== fail) return;
    voiced = false;
    updateSpeaker();
    done?.();
  };
  if (!clips[key]) {
    voiced = false;
    updateSpeaker();
    return done?.();
  }
  player.src = clips[key];
  player.onended = done || null;
  player.onerror = fail;
  player.play().catch(fail);
}
function updateSpeaker() {
  const b = $("#speech");
  b.innerHTML = speakIcon(voiced);
  b.setAttribute("aria-label", voiced ? "Mute dialogue" : "Turn on dialogue");
  b.setAttribute("aria-pressed", String(voiced));
}
const action = (key, text, cls = "") =>
  '<button type="button" class="' + cls + '" data-action="' + key + '">' + text + "</button>";
function say(who, role, key, copy) {
  line = key;
  return (
    '<div class="conversation"><div class="speaker"><strong>' +
    who +
    "</strong><span>" +
    role +
    "</span></div>" +
    '<p class="say">' +
    (key ? lines[key] : copy) +
    "</p>" +
    (key
      ? '<button type="button" class="again-line" data-action="play" aria-label="Play this line">' +
        icon("repeat") +
        "</button>"
      : "") +
    "</div>"
  );
}
const nao = (k) => say("Nao", "Reviewer", k);
let hint = 0, minute = 0, frame, playing = false, preview = false;
const selected = () => state.lanes[state.selected];
const request = i => short(state, i)
  ? "Shut us down after 10 minutes without work. Every extra minute costs us."
  : "We’re taking a 20-minute break. Keep the warehouse on until we get back.";
const evidence = {
  file: ["File history", "2X-Small · Last edited 30 days ago."],
  live: ["Live warehouse", "Small · More power than 2X-Small."],
  log: ["Audit log · 17:31", "The reports-job account set the size to Small automatically."],
};
const pair = (name, text) => '<div class="proof"><b>' + name + "</b>" + text + "</div>";
const kicker = str => '<div class="eyebrow">' + str + "</div>";
const heading = text => '<h1 tabindex="-1">' + text + "</h1>";
const commands = str => '<div class="commands">' + str + "</div>";
const mainAction = (key, str) => action(key, str + icon("arrow"), "go");
const detail = str => '<p class="detail">' + str + "</p>";
function advice(clue, step) {
  return '<div class="advice">' + (hint ? detail(hint === 1 ? clue : step) : "") +
    action("hint", hint === 0 ? icon("clue") + "Clue" : hint === 1 ? "Show move" : "Hide help") + "</div>";
}

function briefing() {
  const found = state.evidence.includes("log");
  const last = state.evidence.at(-1);
  const plan = kicker(warehouse + " · Terraform plan") +
    '<div class="size"><span>Live<b>Small</b></span>' + icon("arrow") +
    "<span>Proposed<b>2X-Small</b></span></div>";
  if (state.released) return [
    nao(state.replay ? "restore" : "wait"),
    heading("Finance is calling.") + plan +
    detail(state.replay ? "The owner stopped the schedule. A fresh plan is ready for review." :
      "The report keeps its extra power. Nao will check a fresh plan at seven.") +
    commands(mainAction("film", "Take the shift")),
  ];
  if (state.called) return [
    say("Report owner", "On the line", state.replay ? "mistake" : "needed"),
    heading("Hold the resize.") + plan +
    detail("Terraform can resize the warehouse. Its plan only shows the proposed change.") +
    commands(mainAction(state.replay ? "replan" : "wait", state.replay ? "Get a fresh plan" : "Schedule review for 7 pm")),
  ];
  return [
    nao(last || "opening"),
    heading("Trace the resize.") + plan +
    detail("A warehouse runs data jobs. Small has more power. Find out who changed it before Nao confirms the cut.") +
    '<div class="tools">' + records.map((key, i) =>
      action(key, icon(["file", "warehouse", "log"][i]) + ["File", "Live", "Audit log"][i], last === key ? "lit" : "")
    ).join("") + "</div>" +
    (last ? pair(...evidence[last]) : "") +
    (found ? commands(mainAction("call", "Call the report owner")) :
      advice("The audit log records who made each change.", "Open the audit log.")),
  ];
}

function story() {
  if (!state.result) return "";
  const long = state.replay ? 1 : 0;
  const keep = state.result[long], stop = state.result[1 - long];
  return (keep <= 20 ? "The crew had to restart " + assets[long] + "." : "The crew returned to a running warehouse.") +
    (stop > 10 ? " " + assets[1 - long] + " ran " + (Math.min(20, stop) - 10) + " extra idle minutes during the break." :
      stop < 10 ? " " + assets[1 - long] + " shut off too soon." : " " + assets[1 - long] + " stopped on time.");
}
function debrief() {
  const clean = state.result?.every((n, i) => meets(state, i, n));
  return [
    say("Finance", "Shift report", null, story() || "Both requests were resolved on your previous shift."),
    kicker("Akihabara · End of shift") + heading(!state.result ? "Shift complete." :
      clean ? "Right on time." : "Back on track.") +
    state.lanes.map((t, i) => pair(tickets[i] + " · Live " + t.live + " min",
      short(state, i) ? "Stops after 10 idle minutes." : "Gives the crew " + (t.live - 20) + " minutes to spare.")).join("") +
    detail(state.lanes.some(t => t.stopped) ?
      "You stopped an old schedule. A finished run couldn’t tell you what changed afterward." :
      "Both live timers now match the requests.") +
    commands(mainAction("again", "Take another shift")),
  ];
}

function timerFor(t, i) {
  if (playing && !preview) return state.result[i];
  if (t.stage === "edit") return t.draft;
  return t.stage === "checked" ? t.live : t.file;
}
function lane(t, i) {
  const duration = timerFor(t, i);
  const mode = (playing && !preview) || t.stage === "checked" ? "Live" :
    t.stage === "sent" ? "Run" : t.stage === "edit" ? "File" : "Plan";
  const what = short(state, i) ? "Off at 10" : "On through 20";
  return '<button class="lane" data-action="' + (i ? "b" : "a") + '" aria-pressed="' +
    (state.selected === i) + '"' + (playing ? " disabled" : "") + '>' +
    '<span class="badge">' + assets[i] + '</span><span class="rail">' +
    '<span class="spec"><b>' + what + "</b><span>" + mode + ' <strong>' + duration + " min</strong></span></span>" +
    '<span class="track" aria-hidden="true"><i></i></span></span><span class="power"></span></button>';
}
function board() {
  return '<div class="lines">' + state.lanes.map(lane).join("") + "</div>";
}
function clock() {
  return '<label class="clock"><span>' + (playing && !preview ? "Crew break" : "Preview time without work") +
    '</span><output></output><input aria-label="Preview minutes without work" type="range" min="0" max="20" value="' +
    minute + '"' + (playing ? " disabled" : "") + "></label>";
}
function returnTime(i) {
  return assets[i] + " would shut off just as the crew gets back. They need it on when they return.";
}
function editEffect(i, timer) {
  if (short(state, i)) return "Shorter waits cost less. Match Finance’s requested time.";
  if (timer === 20) return returnTime(i);
  if (timer < 20) return assets[i] + " would shut off " + (20 - timer) + " minutes before the crew gets back.";
  return timer === 25 ? "The crew has 5 minutes to spare before auto stop." :
    "The crew has 10 minutes to spare. Waiting longer can cost more.";
}
function prediction(t, i) {
  const id = assets[i];
  if (minute < 1) return "Auto stop shuts " + id + " off after " + t.live + " minutes without work. The file asks for " + t.file + ".";
  const live = " Live is still " + t.live + " min.";
  if (t.live === t.file) return "Live already matches the file. No change to apply.";
  if (minute < t.file) return id + " would still be on at minute " + Math.floor(minute) + "." + live;
  if (!short(state, i) && t.file <= 20) return editEffect(i, t.file) + live;
  return id + " would shut off at minute " + t.file + "." + live;
}
function light() {
  const t = selected();
  const details = $(".prediction");
  if (details) {
    const message = prediction(t, state.selected);
    if (message !== details.textContent) details.textContent = message;
  }
  const event = $(".consequence");
  if (event) {
    const keep = state.replay ? 1 : 0, stop = 1 - keep;
    const off = i => minute >= timerFor(state.lanes[i], i);
    const text = off(keep) ? assets[keep] + " went dark. The crew is still away." :
      off(stop) ? assets[stop] + " shut off. " + assets[keep] + " is still on for the crew." :
      minute > 10 ? assets[stop] + " is still running past the 10-minute limit." : "Both warehouses are on. No one is using them.";
    if (event.textContent !== text) event.textContent = text;
  }
  const range = $(".dial input, .audit input");
  if (range) {
    const progress = (range.value - range.min) / (range.max - range.min);
    range.style.setProperty("--progress", progress * 100 + "%");
  }
  if ($(".audit")) {
    $(".audit output").textContent = "+" + t.audit + " min";
    const seen = t.audit >= 7;
    const text = seen ? "Audit log · At +7 min an old schedule reset the timer to 30 min." :
      "Run log · Terraform set 10 min. No later edits yet.";
    if ($(".event").textContent !== text) $(".event").textContent = text;
    $('[data-action="stop"]').hidden = !seen;
    $(".seek").hidden = seen;
  }
  const output = $(".clock output"), time = Math.floor(minute) + " / 20 min";
  if (output && output.textContent !== time) output.textContent = time;
  const bar = $(".clock input");
  if (bar) {
    bar.value = Math.floor(minute);
    bar.style.setProperty("--progress", minute * 5 + "%");
    bar.setAttribute("aria-valuetext", Math.floor(minute) + " idle minutes");
  }
  dialog.querySelectorAll(".lane").forEach((node, i) => {
    const n = timerFor(state.lanes[i], i);
    const off = timedOut(n, minute);
    node.classList.toggle("off", off);
    const power = node.querySelector(".power"), duration = node.querySelector("strong");
    const status = off ? "Off" : "On";
    if (power.textContent !== status) power.textContent = status;
    if (duration.textContent !== n + " min") duration.textContent = n + " min";
    node.style.setProperty("--limit", Math.min(n, 20) * 5 + "%");
    node.style.setProperty("--elapsed", Math.min(minute, n) * 5 + "%");
  });
}
function controls(t, i) {
  if (t.audit !== null) return (
    '<label class="audit">Time since the run<output></output>' +
    '<input type="range" aria-label="Minutes since the run" min="0" max="10" value="' + t.audit + '"></label>' +
    '<div class="event" aria-live="polite"></div>' +
    commands('<span class="seek">Slide forward to find the change.</span>' + mainAction("stop", "Call owner & replan"))
  );
  const other = action(i ? "a" : "b", "Open " + assets[1 - i]);
  if (t.stage === "edit") return (
    '<label class="dial">Auto stop in file<output>' + t.draft + ' min</output>' +
    '<input type="range" min="5" max="30" step="5" aria-label="Auto stop in minutes" value="' + t.draft + '"></label>' +
    '<p class="detail effect" role="status">' + editEffect(i, t.draft) + "</p>" +
    commands(mainAction("review", "Review new plan")) +
    advice("The timer starts when work stops.", short(state, i) ? "Set 10 minutes." : "25 or 30 minutes will cover the break.")
  );
  if (t.stage === "plan") {
    const same = t.live === t.file;
    return '<p class="detail prediction"></p>' +
      commands(action("preview", "Preview", "go") + action("edit", "Edit file") +
        action("send", same ? "Keep timer" : "Send & apply")) +
      advice("Compare when the lights go out with the team’s request.",
        meets(state, i, t.file) ? "Send the plan for Nao to confirm or keep the matching timer." :
        "Edit the file and set " + (short(state, i) ? "10" : "25 or 30") + " minutes. Review the new plan.");
  }
  let text, buttons;
  if (t.stage === "sent") {
    text = (t.changed ? "Nao confirmed. Terraform applied " + t.file + " min." : "Run finished with no changes.") +
      " Check the timer in the warehouse.";
    buttons = mainAction("inspect", "Check Live");
  } else if (t.job) {
    text = "Run log · " + t.file + " min. Live now reads " + t.live + " min. Something changed.";
    buttons = mainAction("trace", "Trace the change");
  } else if (!correct(state, i)) {
    text = short(state, i) ? "The timer misses Finance’s 10-minute limit." : editEffect(i, t.live);
    buttons = mainAction("edit", "Repair file");
  } else {
    text = "Live checked · " + t.live + " min. " + (short(state, i) ? "No extra idle time." : "The whole break is covered.");
    buttons = ready(state) ? "" : other;
  }
  if (!state.result && committed(state)) {
    buttons += ready(state) ? mainAction("break", "Start the break") : action("break", "Start break");
  }
  if (state.result && ready(state)) buttons = mainAction("report", "Hand back the shift");
  return detail(text) + commands(buttons);
}
function finance() {
  const i = state.selected, t = selected();
  // The file dial replaces the clock. Always show the crew's return while
  // editing, including when a saved edit is reopened or the player switches rows.
  const editing = !playing && t.stage === "edit";
  if (editing) minute = 20;
  const problem = state.result && !ready(state);
  const showStory = state.result && !playing && (ready(state) || state.lanes.every((l, j) => l.live === state.result[j]));
  const source = playing && !preview ? say("Finance", "On break", null, "We’ll be back in twenty minutes.") :
    !playing && t.stopped && t.stage === "plan" ? say("Operations", "Job stopped", null,
      "The owner stopped the old schedule. The timer is still 30 minutes. Here’s a fresh plan.") :
    showStory ? say("Finance", "Crew returned", null, story()) :
    say("Finance " + assets[i], "Request", null, request(i));
  let name = "Cover the break.";
  if (state.result) name = problem ? "Check both timers." : "Shift secured.";
  if (t.stage === "edit") name = "Set the timer.";
  if (t.audit !== null) name = "Trace the change.";
  if (playing) name = preview ? "Preview only." : "The crew steps out.";
  return [source, kicker(tickets[i] + (editing ? " · At minute 20" : " · Auto stop")) + heading(name) + board() +
    ((t.stage === "edit" || t.audit !== null) && !playing ? "" : clock()) +
    (playing ? '<p class="detail consequence" role="status"></p>' +
      commands(action("skip", "Jump to return")) : controls(t, i))];
}
function notes() {
  const list = [pair("Plan · " + warehouse, "Terraform found Small and proposed 2X-Small. A plan alone changes nothing.")];
  for (const k of state.evidence) list.push(pair(...evidence[k]));
  if (state.called) list.push(pair("Report owner", lines[state.replay ? "mistake" : "needed"]));
  if (state.phase !== "brief") {
    list.push(pair("Auto stop", lines.learn));
    state.lanes.forEach((t, i) => {
      list.push(pair(tickets[i], request(i)));
      if (t.investigated) list.push(pair("Audit · " + assets[i], t.stopped ? "The owner stopped the old schedule." : "A scheduled job changed the timer."));
      if (t.stage === "checked") list.push(pair("Live · " + assets[i], t.live + " min"));
    });
    if (state.result && !playing) list.push(pair("Break report", story()));
  }
  $("#records").innerHTML = list.join("");
  $("#note-total").textContent = list.length;
}
function draw() {
  const root = $("#friday");
  const before = line;
  const [left, right] = state.phase === "brief" ? briefing() : state.phase === "end" ? debrief() : finance();
  root.dataset.scene = state.phase !== "finance" ? state.phase : selected().stage === "checked" ? "verify" : "predict";
  root.classList.toggle("talking", state.phase !== "finance" && (!state.called || state.released));
  root.classList.toggle("smile", state.released);
  $("#encounter").innerHTML = left + '<article class="desk">' + right + "</article>";
  notes();
  light();
  $("h1").focus({ preventScroll: true });
  dialog.scrollTop = 0;
  if (line !== before) speak(line);
}
function stopClock() {
  cancelAnimationFrame(frame);
  playing = preview = false;
}
function startClock(test = false) {
  let last;
  preview = test;
  playing = true;
  minute = 0;
  draw();
  function tick(now) {
    if (last && !document.hidden && !$("#friday-notes").open) minute += Math.min(80, now - last) / (preview ? 160 : 260);
    last = now;
    if (minute >= 20) return act("skip");
    light();
    frame = requestAnimationFrame(tick);
  }
  frame = requestAnimationFrame(tick);
}
// Use the existing learner lines for the call and briefing. Never block
// play on the length of a recording, a missing clip or a hidden tab.
let reply;
function finishReply() {
  if (!reply) return;
  const key = reply;
  reply = null;
  silence();
  act(key, true);
}
function leave() {
  reply = null;
  stopClock();
  silence();
  dialog.close();
  city.sync();
  launcher.textContent = label();
  launcher.focus({ preventScroll: true });
}
function act(key, answered = false) {
  if (key === "map") return leave();
  if (reply) {
    if (key === "voice") {
      voiced = false;
      updateSpeaker();
    }
    finishReply();
    if (key !== "notes") return;
  }
  if (voiced && !answered && ["call", "wait", "replan"].includes(key)) {
    reply = key;
    const clip = key === "call" ? "call" : key === "wait" ? "stay" : "shrink";
    $(".desk").inert = true;
    $(".conversation").innerHTML = '<div class="speaker"><strong>You</strong></div>' +
      '<p class="say" role="status">' + lines[clip] + '</p>' +
      '<button class="again-line" data-action="skip-line" aria-label="Skip line">' + icon("arrow2") + "</button>";
    $(".again-line").focus({ preventScroll: true });
    return speak(clip, finishReply);
  }
  if (key === "voice" || key === "play") {
    voiced = key === "play" || !voiced;
    updateSpeaker();
    return speak(line);
  }
  if (key === "notes") {
    silence();
    $("#friday-notes").showModal();
    $("#records").scrollTop = 0;
    return city.sync();
  }
  if (key === "film") return runHandoff();
  if (key === "preview") return startClock(true);
  if (key === "hint") {
    hint = (hint + 1) % 3;
    draw();
    return $('[data-action="hint"]').focus({ preventScroll: true });
  }
  if (key === "skip") stopClock();
  hint = 0;
  state = move(state, key);
  save();
  if (key === "break" && state.result) return startClock();
  if (key === "skip" || key === "inspect" || key === "review") minute = 20;
  if (key === "again" || key === "handoff") minute = 0;
  draw();
}
function mount() {
  dialog = document.createElement("dialog");
  dialog.id = "friday-shift";
  dialog.setAttribute("aria-label", "Friday’s shift in Akihabara");
  dialog.innerHTML =
    '<main id="friday"><header><span>Friday</span>' +
    '<button id="speech" data-action="voice"></button>' +
    '<button id="shift-log-button" data-action="notes">Notes <b id="note-total"></b></button>' +
    action("map", "Map") +
    '</header><canvas class="station" aria-hidden="true"></canvas><div class="cast" aria-hidden="true"></div><section id="encounter"></section>' +
    '<dialog id="friday-notes" aria-labelledby="notehead"><h2 id="notehead">Shift notes</h2><div id="records"></div>' +
    '<form method="dialog"><button>Close</button></form></dialog></main>';
  const art = document.getElementById("friday-art").content.querySelectorAll("img");
  const rail = document.querySelector('[data-view="rail"]');
  for (const [name, img] of [
    ["reviewer", art[0]],
    ["transfer", art[1]],
    ["ride", rail],
    ["viaduct", art[2]],
  ]) {
    dialog.style.setProperty("--" + name, 'url("' + img.src + '")');
  }
  try {
    clips = JSON.parse(document.getElementById("friday-voices").textContent);
  } catch {
    clips = {};
  }
  updateSpeaker();
  dialog.addEventListener("click", e => {
    const b = e.target.closest("[data-action]");
    if (b && !$("#shift-film") && !$("#friday-notes").open) act(b.dataset.action);
  });
  dialog.addEventListener("input", e => {
    if (e.target.closest(".dial")) {
      move(state, "dial", Number(e.target.value));
      $(".dial output").textContent = selected().draft + " min";
      $(".effect").textContent = editEffect(state.selected, selected().draft);
      save();
    } else if (e.target.closest(".audit")) {
      move(state, "seek", Number(e.target.value));
      save();
    } else minute = Number(e.target.value);
    light();
  });
  dialog.addEventListener("cancel", e => {
    e.preventDefault();
    if ($("#skip-film")) $("#skip-film").click();
    else leave();
  });
  for (const type of ["touchstart", "touchend", "pointerdown", "pointerup", "keydown"]) {
    dialog.addEventListener(type, e => {
      e.stopPropagation();
      if (type !== "keydown" || $("#shift-film") || $("#friday-notes").open) return;
      if (reply && e.key === "Escape") {
        e.preventDefault();
        finishReply();
      } else if (e.key === "m" || e.key === "M") leave();
    });
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      finishReply();
      silence();
    }
  });
  window.addEventListener("pagehide", silence);
  document.body.append(dialog);
  city = Deck.viaduct($(".station"));
}
function open(button) {
  state ??= load();
  if (!dialog) mount();
  launcher = button;
  minute = state.result ? 20 : 0;
  line = undefined;
  dialog.showModal();
  draw();
  city.sync();
}
Deck.friday = {
  available: () => !!document.getElementById("friday-art"), open, label,
  get active() { return !!dialog?.open; },
};
