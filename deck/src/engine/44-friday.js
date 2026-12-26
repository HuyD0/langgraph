// This shift owns its local save. File, last run, and current warehouse are
// separate records. No deck bookmark or lesson result is read or written.
const storageKey = "deck.friday.v3";
const records = ["file", "live", "log"];
const tickets = ["__DECK_ENV_DEV__-finance-a", "__DECK_ENV_DEV__-finance-b"];
const assets = ["A", "B"];
const desks = ["git", "run", "live", "radio"];
const short = (s, i) => i === (s.swap ? 0 : 1);
const wanted = (s, i) => short(s,i) ? 10 : 30;
const otherTimer = value => value === 10 ? 30 : 10;
const mismatch = (s,i) => otherTimer(wanted(s,i));
const scheduled = (s,i) => i === (s.replay ? 0 : 1);
const timer = (s,i) => scheduled(s,i) || s.lanes[i].merged ? wanted(s,i) : mismatch(s,i);
const lastRun = (s,i) => scheduled(s,i) || s.lanes[i].applied ? wanted(s,i) : mismatch(s,i);
const live = (s,i) => s.lanes[i].prior ?? (s.lanes[i].applied ? wanted(s,i) : mismatch(s,i));
const meets = (s,i,n) => short(s,i) ? n===10 : n>20;
const ready = s => s.lanes.every(t => t.verified);
function fresh(replay = false, swap = false) {
  return {
    phase:"brief", replay, swap, evidence:[], called:false, released:false,
    selected:0, result:null, desk:"live", lanes:tickets.map(()=>({
      merged:false, stopped:false, applied:false, verified:false, overwritten:false,
      pending:false, diff:null,
    })),
  };
}
// A finished run can be overwritten. A fresh plan alone cannot repair a
// mistaken file. The two causes swap on replay without changing the controls.
function move(s, key) {
  if (s.phase==="end") return key==="again" ? {...fresh(!s.replay, s.replay ? !s.swap : s.swap),won:true} : s;
  if (s.phase==="brief") {
    if (records.includes(key)) s.evidence=s.evidence.filter(k=>k!==key).concat(key);
    if (key==="call" && s.evidence.includes("log")) s.called=true;
    if (s.called && key===(s.replay?"replan":"wait")) s.released=true;
    if (key==="handoff" && s.released) s.phase="finance";
    return s;
  }
  if (desks.includes(key)) s.desk=key;
  if (key==="a" || key==="b") {
    s.selected=key==="a"?0:1;
    s.desk="live";
  }
  const i=s.selected, t=s.lanes[i];
  if (key==="break" && !s.result) {
    s.result=s.lanes.map((_,j)=>live(s,j));
    s.breakMinute=0;
  }
  if (key==="skip") delete s.breakMinute;
  if (key==="report" && ready(s) && s.result) {s.phase="end";delete s.breakMinute;}
  if (t.verified) return s;
  if (s.desk==="git") {
    if (key==="timer" || key==="access") t.diff=key;
    if (key==="close") t.diff=null;
    if (key==="merge" && t.diff==="timer" && !scheduled(s,i) && !t.merged) {
      t.merged=true;
      t.diff=null;
      t.pending=true;
      s.desk="run";
    }
  }
  if (s.desk==="live") {
    if (key==="operator" && scheduled(s,i)) {
      t.stopped=true;
      t.pending=false;
    }
    if (key==="send-live" && meets(s,i,live(s,i))) t.verified=true;
  }
  if (s.desk==="run") {
    if (key==="plan") t.pending=true;
    if (key==="discard") t.pending=false;
    if (key==="send" && t.pending && timer(s,i)!==live(s,i)) {
      t.pending=false;
      if (scheduled(s,i) && !t.stopped) t.overwritten=true;
      else t.applied=true;
    }
  }
  return s;
}
function restore(s) {
  if (!s || !["brief","finance","end"].includes(s.phase) || !desks.includes(s.desk) ||
      ![0,1].includes(s.selected) || ![s.called,s.released,s.replay,s.swap].every(v=>typeof v==="boolean") ||
      !Array.isArray(s.evidence) || !s.evidence.every(k=>records.includes(k)) ||
      (s.called && !s.evidence.includes("log")) || (s.released && !s.called) ||
      (s.phase!=="brief" && !s.released) ||
      !(s.result===null || (Array.isArray(s.result) && s.result.length===2 &&
        s.result.every(n=>Number.isInteger(n) && n>=5 && n<=30))) ||
      !Array.isArray(s.lanes) || s.lanes.length!==2 || !s.lanes.every((t,i)=>t &&
        [null,"timer","access"].includes(t.diff) &&
        (t.prior === undefined || (t.verified && [10,25,30].includes(t.prior))) &&
        [t.merged,t.stopped,t.applied,t.verified,t.overwritten,t.pending].every(v=>typeof v==="boolean") &&
        (!t.applied || (scheduled(s,i)?t.stopped:t.merged)) && (!t.verified || t.applied)) ||
      (s.phase==="end" && !ready(s))) return fresh();
  if (!s.result || s.phase!=="finance" || !Number.isFinite(s.breakMinute) ||
      s.breakMinute<0 || s.breakMinute>=20) delete s.breakMinute;
  return s;
}
// Keep prior handoffs and closed requests. Open work resumes at the matching
// warehouse, with evidence from the new incident, never a fabricated result.
function migrate(data) {
  const old=["learn","brief","trace","contact","advise","resolved","predict","recommend","run",
    "verify","investigate","evidence","recheck","result","debrief"];
  const n=old.indexOf(data?.step);
  const v2=["brief","finance","end"].includes(data?.phase);
  if (!v2 && n<0) return fresh();
  const s=fresh(false,data.replay===true);
  s.phase=v2?data.phase:n===14?"end":n>=6?"finance":"brief";
  s.selected=(v2?data.selected:data.ticket)===1?1:0;
  s.released=s.phase!=="brief" || (v2?data.released===true:n>=5);
  s.called=s.released || (v2?data.called===true:n>=4);
  if (v2 && Array.isArray(data.evidence)) s.evidence=data.evidence.filter(k=>records.includes(k));
  if ((s.called || (!v2 && n>=3)) && !s.evidence.includes("log")) s.evidence.push("log");
  if (v2 && Array.isArray(data.result)) s.result=data.result;
  s.lanes.forEach((t,i)=>{
    const prev=data.lanes?.[i];
    const closed=v2?prev?.stage==="checked" && prev.live===prev.file && !prev.job &&
      (short(s,i)?prev.live===10:[25,30].includes(prev.live)):i<s.selected || data.step==="result";
    if (s.phase==="end" || (s.phase==="finance" && closed)) {
      Object.assign(t,{verified:true,applied:true,prior:v2 && closed?prev.live:wanted(s,i),
        stopped:scheduled(s,i),merged:!scheduled(s,i)});
    }
  });
  return restore(s);
}
function load() {
  try {
    if (Deck.state.still) return fresh();
    const current=localStorage.getItem(storageKey);
    return current ? restore(JSON.parse(current)) :
      migrate(JSON.parse(localStorage.getItem("deck.friday.v2") || localStorage.getItem("deck.friday.v1") || "null"));
  } catch { return fresh(); }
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
  const saved = state ?? load();
  if (saved.phase === "end") return "Friday’s shift · Debrief";
  if (saved.phase === "finance") return "Resume Friday · Finance";
  return saved.evidence.length || saved.won || saved.replay ? "Resume Friday · With Nao" : "Play Friday’s shift";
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
let hint = 0, minute = 0, frame, playing = false, feedback = "";
const selected = () => state.lanes[state.selected];
const request = i => short(state, i)
  ? "Shut us down after 10 minutes without work. Every extra minute costs us."
  : "We’ll be idle for a 20-minute break. Set the timer longer so we won’t have to restart.";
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
    detail(state.replay ? "The owner stopped the schedule. Nao has the fresh plan." :
      "The report keeps its extra power until seven.") +
    detail("Two crews need different timers. Auto Stop turns off a warehouse after that many minutes without work. Check each crew’s request against Live.") +
    commands(mainAction("film", "Take the shift")),
  ];
  if (state.called) return [
    say("Report owner", "On the line", state.replay ? "mistake" : "needed"),
    heading("Clear the resize?") + plan +
    detail(feedback || "Nothing has changed yet. When can we safely review a smaller size?") +
    commands(action("replan","Review now") + action("wait","Hold until 7 pm")) +
    advice("Does the report still need that extra power?", state.replay ? "Review the new plan now." : "Hold until 7 pm."),
  ];
  return [
    nao(last || "opening"),
    heading("Trace the resize.") + plan +
    detail("Live shows the size now. Small has more computing power than 2X-Small. Find who increased it before I confirm the change.") +
    '<div class="tools">' + records.map((key, i) =>
      action(key, icon(["file", "warehouse", "log"][i]) + ["File", "Live", "Audit log"][i], last === key ? "lit" : "")
    ).join("") + "</div>" +
    (last ? pair(...evidence[last]) : "") +
    (found ? commands(mainAction("call", "Call the report owner")) :
      advice("The audit log records who made each change.", "Open the audit log.")),
  ];
}

function story() {
  if (!state.result) return "Both requests were closed on your previous shift.";
  const long = state.swap ? 1 : 0;
  const keep = state.result[long], stop = state.result[1 - long];
  return (keep <= 20 ? "We had to restart " + assets[long] + "." : assets[long] + " was still on when we got back.") +
    (stop > 10 ? " " + assets[1 - long] + " ran " + (Math.min(20, stop) - 10) + " extra idle minutes." :
      stop < 10 ? " " + assets[1 - long] + " shut off too soon." : " " + assets[1 - long] + " stopped on time.");
}
function debrief() {
  const clean = state.result?.every((n, i) => meets(state,i,n));
  return [
    say("Finance", "Shift report", null, story()),
    kicker("Akihabara · End of shift") + heading(!state.result ? "Shift complete." :
      clean ? "Right on time." : "Back on track.") +
    state.lanes.map((t, i) => pair(tickets[i] + " · Live " + live(state,i) + " min",
      t.prior ? "Verified on your earlier shift." : scheduled(state,i) ? "A job overwrote the last run. Stopping it kept the repair in place." :
        "The run matched the wrong file. Reverting the timer kept the crew’s access intact.")).join("") +
    commands(mainAction("again", "Take another shift")),
  ];
}
function lane(t, i) {
  const what = short(state, i) ? "Off at 10" : "On through 20";
  return '<div class="lane"><span class="badge">' + assets[i] + '</span><span class="rail">' +
    '<span class="spec"><b>' + what + "</b><span>Live <strong>" + state.result[i] + " min</strong></span></span>" +
    '<span class="track" aria-hidden="true"><i></i></span></span><span class="power"></span></div>';
}
function light() {
  if (!playing) return;
  const time = Math.floor(minute) + " / 20 min";
  if ($(".clock output").textContent !== time) $(".clock output").textContent = time;
  dialog.querySelectorAll(".lane").forEach((node, i) => {
    const n = state.result[i], off = minute >= n;
    node.classList.toggle("off", off);
    const power = node.querySelector(".power"), status = off ? "Off" : "On";
    if (power.textContent !== status) power.textContent = status;
    node.style.setProperty("--limit", Math.min(n, 20) * 5 + "%");
    node.style.setProperty("--elapsed", Math.min(minute, n) * 5 + "%");
  });
}
function response(key) {
  const i = state.selected, t = selected();
  if (state.phase === "brief") {
    if (key === "wait" && state.replay) return "The old job is off. Waiting leaves us paying for power nobody needs.";
    if (key === "replan" && !state.replay) return "The report is still running. Downsizing now could delay it.";
    return "";
  }
  if (key === "merge" && t.diff === "access") return "I held the revert. It would lock out the crew and leave the timer untouched.";
  if (key === "merge" && scheduled(state,i)) return "I held the revert. This file already matches the request. Check what changed after the run.";
  if (key === "merge") return "I merged your revert. Check the new plan against the request.";
  if (key === "operator") return "The owner stopped the old schedule. Live is still " + live(state,i) + " min.";
  if (key === "deploy") return "The run applied the file. Did another event change this timer later?";
  if (key === "send") return "I confirmed the run. Terraform applied " + timer(state,i) + " min. Did it stick?";
  if (key === "send-live" && !meets(state,i,live(state,i))) return short(state,i)
    ? "Finance needs it off at minute 10. At that point this warehouse would still be running."
    : "It would stop before the crew returns. They need more than 20 minutes.";
  return "";
}
function historyView(i, t) {
  const file = timer(state,i);
  if (t.merged) return pair("GitHub · Revert merged", "Auto Stop is " + file + " min in the file. Crew access stayed in place.") +
    commands(action(t.applied?"live":"run", t.applied?"Check Live":"Inspect the run"));
  if (t.diff) return pair("Preview revert · warehouses.yml", t.diff === "access" ?
    "Remove the Finance crew’s access." : "auto_stop_mins: " + file + " → " + otherTimer(file)) +
    commands(action("close","Back") + mainAction("merge","Request revert"));
  const change = action("timer","Auto stop · " + otherTimer(file) + " → " + file + " min");
  const grant = action("access","Grant crew access");
  return pair("GitHub · warehouses.yml", "Saved Auto Stop · " + file + " min") +
    '<div class="ledger">' + (i ? change + grant : grant + change) + "</div>" + detail("Tap an edit to preview a revert. It undoes just that edit.");
}
function runView(i, t) {
  const file = timer(state,i), now = live(state,i);
  if (!t.pending && (t.applied || (t.overwritten && !t.stopped))) return pair("Spacelift · Apply finished",
    "Terraform set Auto Stop to "+lastRun(state,i)+" min.") + commands(mainAction("live","Verify in Live"));
  if (!t.pending) return pair("Spacelift · Last run finished", "Terraform set auto stop to " + lastRun(state,i) + " min.") +
    commands(action("plan","Get fresh plan"));
  if (file === now) return pair("Terraform plan · No changes", "Live and File agree at " + now + " min. Does that meet the request?") +
    commands(action("discard","Close plan")+action("git","Inspect File"));
  return pair("Terraform plan · Auto stop", "Live " + now + " min → Proposed " + file + " min") +
    commands(action("discard","Discard run") + action("send","Ask Nao to confirm"));
}
function auditView(i, t) {
  const later = scheduled(state,i) && !t.applied;
  const log = action("deploy", (t.applied || t.overwritten ? "New run" : "18:05") + " · Terraform set " + lastRun(state,i) + " min") +
    (later ? (t.stopped ? detail("Job stopped after setting " + live(state,i) + " min.") :
      action("operator", (t.overwritten ? "Again" : "18:12") + " · Job set " + live(state,i) + " min<br>Call the job owner")) : "");
  return pair("Azure Databricks · Auto Stop", live(state,i) + " minutes without work") +
    '<div class="ledger" aria-label="Audit log">' + log + "</div>" +
    commands(t.stopped && !t.applied ? action("run","Inspect Run") :
      action("send-live","Send reading to Finance"));
}
// Teach each record in context on the first investigation. The next crew
// gets the same tools and only receives directions if the player asks.
function coach(i,t) {
  if (state.replay || state.lanes.some(l=>l.verified)) return "";
  if (t.applied) return state.desk==="live" ? "Compare the live timer with the request before you send it." : "";
  if (state.desk==="live") {
    if (t.overwritten && !t.stopped) return "The run finished. What changed the timer again?";
    if (t.stopped) return "The schedule stopped. The file still needs to be applied.";
    return "Live shows the current timer. Tap an event to investigate, or compare it with the saved setting in File.";
  }
  if (state.desk==="run" && !t.pending) return "Run shows what Terraform last applied. Live can change afterwards.";
  if (state.desk==="run" && timer(state,i)!==live(state,i)) return "This is a preview. Would the proposed timer meet the crew’s request?";
  return "";
}
function guidance(i,t) {
  if (t.applied) return advice("Did the repair last?", "Send the Live reading to Finance.");
  if (t.overwritten && !t.stopped) return advice("A job can overwrite a successful run.", "In Live, call the job owner. Then make a fresh plan in Run.");
  if (t.merged || t.stopped) return advice("The live timer still needs to change.",
    "Open Run. Get a fresh plan if needed, then ask Nao to confirm.");
  return advice("Compare the file and last run with Live." + (short(state,i) ? "" : " At 20 minutes it would stop just as they return. Leave extra time."),
    scheduled(state,i) ? "In Live, call the timer job owner. Then get a fresh plan in Run." :
      "In File, open the Auto Stop edit and request a revert.");
}
function finance() {
  const i = state.selected, t = selected();
  if (playing) return [
    say("Finance", "On break", null, "We’ll be back in twenty minutes."),
    heading("The crew steps out.") + '<div class="lines">' + state.lanes.map(lane).join("") +
    '</div><div class="clock">Time without work<output></output></div>' + commands(action("skip","Jump to return")),
  ];
  const radio = state.desk === "radio";
  const source = radio && state.result ? say("Finance","Crew returned",null,story()) :
    say("Finance " + assets[i], "Request", null, request(i));
  const strip = (name, keys, labels, active) => '<div class="channels" role="group" aria-label="' + name + '">' +
    keys.map((k,j) => '<button data-action="' + k + '" aria-pressed="' + (k === active) + '">' + labels[j] + '</button>').join("") + "</div>";
  const head = '<div class="assignment">' + heading(tickets[i]) +
    action(i?"a":"b", "Open " + assets[1-i] + (state.lanes[1-i].verified?" · Sent":"") ) + "</div>" +
    strip("Station",desks,["File","Run","Live","Radio"],state.desk);
  let body;
  if (radio) {
    body = pair("Nao · Dispatch", ready(state) ? "Finance has both live readings." :
      "Leaving early records both timers as they are. Later fixes won’t change this break.") +
      commands(!state.result ? (ready(state) ? mainAction("break","Start the break") : action("live","Keep working") + action("break","Leave early")) :
        ready(state) ? mainAction("report","Hand back the shift") : action("live","Return to Live"));
  } else if (t.verified) {
    body = pair("Finance · Reading received", "Confirmed " + live(state,i) + " min in " + assets[i] + ".") +
      commands(ready(state) ? mainAction("radio","Call dispatch") : mainAction(i ? "a" : "b","Take the other request"));
  } else {
    body = state.desk === "git" ? historyView(i,t) : state.desk === "run" ? runView(i,t) : auditView(i,t);
    const note = feedback || coach(i,t);
    if (note && !hint) body += '<p role="status" class="detail response">Nao · ' + note + "</p>";
    body += guidance(i,t);
  }
  return [source, '<div class="terminal">' + head + body + "</div>"];
}
function notes() {
  const list = [pair("Plan · " + warehouse, "Terraform found Small and proposed 2X-Small. A plan alone changes nothing.")];
  for (const k of state.evidence) list.push(pair(...evidence[k]));
  if (state.called) list.push(pair("Report owner", lines[state.replay ? "mistake" : "needed"]));
  if (state.phase !== "brief") {
    list.push(pair("Auto stop", lines.learn));
    state.lanes.forEach((t, i) => {
      list.push(pair(tickets[i], request(i)));
      if (t.stopped && !t.prior) list.push(pair("Audit · " + assets[i], "The owner stopped the old schedule."));
      if (t.merged && !t.prior) list.push(pair("GitHub · " + assets[i], "Nao merged the timer revert."));
      if (t.verified) list.push(pair("Live · " + assets[i], live(state,i) + " min"));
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
  root.dataset.scene = state.phase !== "finance" ? state.phase : state.desk === "run" ? "verify" : "predict";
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
  playing = false;
}
function startClock(from = 0) {
  let last;
  playing = true;
  minute = from;
  draw();
  function tick(now) {
    if (last && !document.hidden && !$("#friday-notes").open) minute += Math.min(80, now - last) / 260;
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
  if (playing) {
    state.breakMinute = minute;
    save();
  }
  reply = null;
  stopClock();
  silence();
  dialog.close();
  city.sync();
  Deck.chapters?.refresh("friday");
  const back = launcher.hidden ? launcher.parentElement.querySelector(".ticket-go") : launcher;
  back.focus({ preventScroll: true });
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
  if (key === "hint") {
    hint = (hint + 1) % 3;
    draw();
    return $('[data-action="hint"]').focus({ preventScroll: true });
  }
  if (key === "skip") stopClock();
  hint = 0;
  feedback = response(key);
  state = move(state, key);
  save();
  if (key === "break" && state.result) return startClock();
  if (key === "skip") minute = 20;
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
function open(button, replay = false) {
  state ??= load();
  if (replay && state.phase === "end") {
    state = move(state, "again");
    save();
  }
  if (!dialog) mount();
  launcher = button;
  $('[data-action="map"]').textContent = launcher.closest("#chapters") ? "Map" : "Exit";
  minute = state.result ? 20 : 0;
  line = undefined;
  dialog.showModal();
  if (state.breakMinute !== undefined) startClock(state.breakMinute);
  else draw();
  city.sync();
}
Deck.friday = {
  available: () => !!document.getElementById("friday-art"), open, label,
  get cleared() { const s = state ?? load(); return s.phase === "end" || s.won === true || s.replay; },
  get active() { return !!dialog?.open; },
};
