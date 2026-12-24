// Friday is optional practice. Keep its evidence and progress separate from the
// course bookmark, the chapter stopping point and the scored review questions.
const storageKey = "deck.friday.v1";
const skills = {
  read: "Read a plan",
  trace: "Trace the change",
  advise: "Choose a safe action",
  verify: "Check the live result",
};
const steps = [
  "learn",
  "brief",
  "trace",
  "contact",
  "advise",
  "resolved",
  "predict",
  "recommend",
  "run",
  "verify",
  "investigate",
  "evidence",
  "recheck",
  "result",
  "debrief",
];
function fresh(replay = false, mismatchFirst = false) {
  return { step: "learn", replay, mismatchFirst, ticket: 0, inspected: false, history: false, practice: {} };
}
function restore(data) {
  if (!data || !steps.includes(data.step) || ![0, 1].includes(data.ticket)) return fresh();
  const practice = {};
  for (const skill of Object.keys(skills)) {
    const mark = data.practice?.[skill];
    if (!mark || !steps.includes(mark.step) || ![0, 1].includes(mark.ticket)) continue;
    const q = decision({ step: mark.step, ticket: mark.ticket, replay: data.replay === true });
    if (q?.skill === skill) practice[skill] = { step: mark.step, ticket: mark.ticket, retry: mark.retry === true };
  }
  return {
    step: data.step,
    replay: data.replay === true,
    ticket: data.ticket,
    inspected: data.inspected === true,
    history: data.history === true,
    mismatchFirst: data.mismatchFirst === true,
    practice,
  };
}
function load() {
  try {
    return Deck.state.still ? fresh() : restore(JSON.parse(localStorage.getItem(storageKey)));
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
  // The boot script creates Deck.state after the scene files load.
  state ??= load();
  if (state.step === "debrief") return "Friday’s shift · Debrief";
  if (state.step === "learn") return "Friday’s shift · Practice";
  return (
    "Resume Friday · " +
    (steps.indexOf(state.step) < steps.indexOf("predict") ? "With Nao" : "Ticket " + (state.ticket + 1) + " of 2")
  );
}

// Each ticket starts with its own 30-minute warehouse. Swap the requests on
// replay so the player also sees a successful run with matching evidence.
function finance(s) {
  const shorten = s.ticket === (s.replay ? 0 : 1);
  const expected = shorten ? 10 : 30;
  const corrected = s.step === "recheck" || s.step === "result";
  const mismatch = s.ticket === (s.mismatchFirst ? 0 : 1);
  const actual = mismatch && !corrected ? (shorten ? 30 : 10) : expected;
  return {
    mismatch,
    id: s.ticket ? "__DECK_ENV_DEV__-finance-b" : "__DECK_ENV_DEV__-finance-a",
    request: shorten
      ? "Shut this warehouse off after 10 minutes without work."
      : "We take a 20-minute break. No one uses the warehouse then, but we need it to stay on.",
    shorten,
    expected,
    actual,
    matches: actual === expected,
  };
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
const replies = {
  brief: ["site", "match", "fixed"],
  contact: ["call", "confirm"],
  advise: ["stay", "shrink"],
};
function decision(s) {
  const ticket = finance(s);
  switch (s.step) {
    case "brief":
      return {
        skill: "read",
        question: "What can you tell Nao?",
        options: replies.brief.map((k) => lines[k]),
        right: 1,
        next: "trace",
        misses: ["You could blame the wrong person.", "", "You could report a fix before it happens."],
        clue: "Does the plan name who changed the size or show that the change was applied?",
        answer: "The sizes differ. The plan shows what Terraform found and proposes, but it doesn’t tell us why.",
      };
    case "trace":
      return {
        skill: "trace",
        question: "Where can you check who changed it?",
        options: ["Inspect the live size", "Read the file history", "Check the audit log"],
        right: 2,
        next: "contact",
        icons: ["warehouse", "file", "log"],
        clue: "Look for a record of actions inside Databricks.",
        answer:
          "The audit log records the action and the account that made the change. Ask a teammate with access if you can’t open it.",
      };
    case "contact":
      return {
        skill: "trace",
        question: "What do you do next?",
        options: ["Ask the job’s owner why", "Recommend shrinking it now"],
        right: 0,
        next: "advise",
        icons: ["chat", "send"],
        misses: ["", "Shrinking now might slow a report."],
        clue: "The log names the account. Does it tell you what the team needs?",
        answer: "Ask the owner why the size changed before you recommend shrinking the warehouse.",
      };
    case "advise":
      return {
        skill: "advise",
        question: "What do you recommend?",
        options: ["Keep Small until 19:00", "Review a return to 2X-Small"],
        right: s.replay ? 1 : 0,
        next: "resolved",
        icons: ["pause", "repeat"],
        misses: ["You’d keep extra capacity running longer than needed.", "Shrinking now could slow the report."],
        clue: "Does the owner still need the extra capacity?",
        answer: s.replay
          ? "Review a fresh plan to return to 2X-Small. The old schedule is off."
          : "Keep Small until 19:00. Review a fresh plan after the report finishes.",
      };
    case "predict":
      return {
        skill: "read",
        question: ticket.shorten
          ? "With the proposed timer, when would the warehouse shut off?"
          : "Would the proposed timer keep the warehouse on for the whole break?",
        options: ticket.shorten
          ? ["After 10 minutes without work", "After 30 minutes without work"]
          : ["Yes, it would still be on.", "No, it would shut off early."],
        right: ticket.shorten ? 0 : 1,
        next: "recommend",
        misses: ticket.shorten
          ? ["", "That’s the current wait. The plan would shorten it."]
          : ["They’d come back to a stopped warehouse. Check the proposed wait.", ""],
        clue: ticket.shorten
          ? "Which timer is on the right of the arrow?"
          : "Compare the proposed wait with the length of the break.",
        answer:
          "The new timer would stop the warehouse after 10 minutes without work." +
          (ticket.shorten ? "" : " That’s halfway through the break."),
      };
    case "recommend":
      return {
        skill: "advise",
        question: "Which timer should you recommend?",
        options: ["Keep the 30-minute timer", "Use the 10-minute timer"],
        right: ticket.shorten ? 1 : 0,
        next: "run",
        icons: ["chat", "send"],
        misses: [
          "You’d keep the warehouse running longer than requested.",
          "The warehouse would stop halfway through the break.",
        ],
        clue: "Which wait would meet this team’s request?",
        answer: ticket.shorten
          ? "Send the plan for review. It matches the requested 10 minutes."
          : "Keep 30 minutes. That covers the full break. Ask the team to correct the file so the next plan won’t shorten it.",
      };
    case "verify":
    case "recheck":
      return {
        skill: "verify",
        question: "Does the live timer meet the request?",
        options: ["Yes, it matches.", "No, it needs another look."],
        right: ticket.matches ? 0 : 1,
        next: ticket.matches ? "result" : "investigate",
        misses: ["You’d mark an unmet request as complete.", "You’d reopen a change that already meets the request."],
        clue: "Compare the timer in Databricks with the team’s request, even if the run finished.",
        answer: ticket.matches
          ? ticket.shorten
            ? "Yes. The live timer is the requested 10 minutes."
            : "Yes. The live 30-minute timer covers the entire break."
          : ticket.shorten
            ? "No. It still waits 30 minutes. Finance asked for 10."
            : "No. It would stop 10 minutes into a 20-minute break.",
      };
    case "investigate":
      return {
        skill: "verify",
        question: "What should you do before closing the ticket?",
        options: ["Run the same plan again", "Check the run log and recent edits"],
        right: 1,
        next: "evidence",
        misses: ["You could overwrite a later change or repeat the same mistake.", ""],
        clue: "How could you tell whether someone edited the timer after the run?",
        answer:
          "Compare the run log and audit log for this warehouse. Check with the owner before confirming another run.",
      };
    default:
      return null;
  }
}

const path = {
  chat: "M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-8l-6 4v-4H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM7 9h9m-9 4h6",
  arrow: "M3 12h18m-7-7 7 7-7 7",
  back: "M20 12H4m7-7-7 7 7 7",
  arrow2: "m9 5 7 7-7 7",
  clue: "M9 18h6m-5 3h4m1-6c0-2 3-2 3-7a6 6 0 0 0-12 0c0 5 3 5 3 7z",
  file: "M5 2h10l4 4v16H5zM8 8h4m-4 4h8m-8 4h6",
  repeat: "M4 5v6h6m-6 0a8 8 0 1 1 2 7",
  log: "M16 2H3v18h6M6 6h7m-7 4h3m11 5a4.5 4.5 0 1 0-9 0 4.5 4.5 0 1 0 9 0m-1 3 4 4",
  warehouse: "M3 20h18M4 20V8l8-5 8 5v12M8 20V12h8v8m-8-4h8",
  check: "m4 12 5 5L20 6",
  send: "M2 11 21 3l-6 18-4-7zM11 14 21 3",
  pause: "M8 5v14m8-14v14",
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
    '</p></div><div class="ticket"><svg aria-hidden="true" width="44" height="44" viewBox="0 0 48 48" stroke="currentColor" stroke-width="2" fill="none"><path d="M15 3h18l12 12v18L33 45H15L3 33V15zM16 10l4 28m8-28 4 28M10 15h27M11 21h27M12 27h27M13 33h27"/></svg><span>Solo ticket</span><strong>Finance</strong></div><button id="skip-film">Skip ' +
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
    show("predict");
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

let dialog, launcher, clips, pending, city;
let hint,
  line,
  finding,
  voiced = false;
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
const go = (key, text) => action(key, text + icon("arrow"), "go");
const title = (s) => '<h1 tabindex="-1">' + s + "</h1>";
const note = (s) => '<p class="explain">' + s + "</p>";
const detail = (s) => '<p class="detail">' + s + "</p>";
const proof = (head, text) => '<div class="proof"><b>' + head + "</b>" + text + "</div>";
const panel = (head, id, content) =>
  '<div class="record"><div class="recname">' + head + "<code>" + id + "</code></div>" + content + "</div>";
const reading = (head, value) => "<div><small>" + head + "</small><b>" + value + "</b></div>";
const plan = (id, unit, before, after, explanation) =>
  panel(
    "Terraform plan",
    id,
    '<div class="read">' +
      reading(unit === "Timer" ? "Current timer" : "Size found", before) +
      icon("arrow") +
      reading("Proposed " + unit.toLowerCase(), after) +
      "</div>" +
      detail(explanation || (id === warehouse
        ? "Small has more power than 2X-Small."
        : "The timer starts when work stops. When it runs out, the warehouse shuts off.")),
  );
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
const log = () =>
  panel(
    "Databricks audit log",
    "17:31",
    proof(
      "Warehouse resized to Small",
      "<code>" + warehouse + "</code>" + detail("The reports-job account made this change automatically."),
    ),
  );
function question(q) {
  const buttons = q.options.map((text, i) => {
    const seen = state.step === "trace" && ((i === 0 && state.inspected) || (i === 1 && state.history));
    const end = seen ? '<small class="visited">Read</small>' : icon("arrow2");
    return (
      '<button type="button" data-pick="' + i + '">' + (q.icons ? icon(q.icons[i]) + text + end : text) + "</button>"
    );
  });
  return (
    title(q.question) +
    '<div class="answers' +
    (q.icons ? " commands" : "") +
    '">' +
    buttons.join("") +
    '</div><div class="tip" role="status"></div><div class="help">' +
    action("hint", "Ask for a clue") +
    (state.step === "predict" && !state.ticket ? action("film", "Replay handoff") : "") +
    "</div>"
  );
}
function solo(t) {
  const request = say("Finance", "Ticket " + (state.ticket + 1) + " of 2", null, t.request);
  const prediction = t.shorten
    ? "With this plan, the warehouse would shut off after 10 minutes without work."
    : "With this plan, the warehouse would shut off halfway through the 20-minute break.";
  const status = t.shorten ? "Run finished" : "Unconfirmed";
  const live = (extra) =>
    panel(
      "Databricks",
      t.id,
      '<div class="read single">' + reading("Live auto stop", t.actual + " min") + "</div>" + detail(extra),
    );
  switch (state.step) {
    case "predict":
    case "recommend":
      return [request + plan(t.id, "Timer", "30 min", "10 min", state.step === "recommend" ? prediction : "")];
    case "run":
      return [
        say("You", "Finance", t.shorten ? "okFinance" : "holdFinance") +
          panel(
            "Spacelift",
            t.id,
            proof(
              status,
              t.shorten
                ? "The reviewer confirmed the plan. The run finished."
                : "The reviewer put the run on hold. The team needs to correct the file so the next plan keeps 30 minutes.",
            ),
          ),
        title("Check the result.") +
          note("Look up the live timer for this warehouse in Databricks.") +
          go("verify", "Inspect the live timer"),
      ];
    case "verify":
      return [request + live("Spacelift · " + status)];
    case "investigate":
      return [request + live("The timer doesn’t meet the request. We don’t yet know why.")];
    case "evidence":
      return [
        request +
          panel(
            "Change history",
            t.id,
            proof(
              "18:05 · Spacelift run log",
              t.shorten
                ? "The reviewer confirmed the plan. The run set the timer to 10 minutes."
                : "The run is on hold. The timer stayed at 30 minutes.",
            ) + proof("18:12 · Databricks audit log", "A scheduled job set the timer to " + t.actual + " minutes."),
          ),
        title("A job changed the timer.") +
          note("The person who manages that job stopped it. The team reviewed and applied a fresh plan.") +
          go("recheck", "Check the live timer again"),
      ];
    case "recheck":
      return [request + live("After the team applied the new plan.")];
    case "result":
      return [
        request + live("You checked the live setting against the ticket."),
        title(t.shorten ? "The timer matches." : "The break is covered.") +
          note(
            t.shorten
              ? "The warehouse will stop after 10 idle minutes, as requested."
              : "A 30-minute timer keeps it on through the team’s 20-minute break.",
          ) +
          (state.ticket ? go("debrief", "Review your shift") : go("next", "Check a different warehouse")),
      ];
    case "debrief": {
      const summary = Object.entries(skills)
        .map(([key, name]) => {
          const mark = state.practice[key];
          if (!mark) return proof(name, "<strong>On your own</strong>");
          const q = decision({ ...state, ...mark });
          const where =
            steps.indexOf(mark.step) < steps.indexOf("predict") ? "With Nao" : "Ticket " + (mark.ticket + 1);
          return (
            '<details class="review"><summary><b>' +
            name +
            "</b><em>" +
            (mark.retry ? "Retried" : "Used help") +
            " ›</em></summary>" +
            detail(where + " · " + q.question) +
            note(q.answer) +
            "</details>"
          );
        })
        .join("");
      const next = Object.keys(state.practice).length
        ? "Select a marked decision to review it."
        : "You compared both requests with live settings without a clue or a retry.";
      return [
        say("Friday", "Debrief", null, "You checked both tickets and caught a later edit.") +
          panel("Your decisions", "2 tickets", summary),
        title("Shift complete.") +
          note(next) +
          go("map", "Return to the map") +
          '<div class="help">' +
          action("retry", "Try a different shift") +
          "</div>",
      ];
    }
  }
}
function content() {
  const sizes = plan(warehouse, "Size", "Small", "2X-Small");
  switch (state.step) {
    case "learn":
      return [
        say("Learn", "Platform", "learn") + plan("__DECK_ENV_DEV__-sales", "Timer", "5 min", "15 min"),
        title("Read the arrow.") +
          note(
            "A SQL warehouse answers questions about data. Terraform proposes changing its timer from 5 to 15 minutes. A plan alone changes nothing.",
          ) +
          note("Nao reviews changes in Spacelift. Help her decide whether to confirm a run in this simulation.") +
          go("brief", "Start Friday’s shift"),
      ];
    case "brief":
      return [nao(finding || "opening") + sizes];
    case "trace":
      if (finding === "live")
        return [
          nao("live") +
            panel(
              "Databricks",
              warehouse,
              proof("Live size", "Small. This shows the size now. It doesn’t name the account that changed it."),
            ),
        ];
      if (finding === "file")
        return [
          nao("file") +
            panel(
              "File history",
              "warehouses.yml",
              proof("Last edit · 30 days ago", "2X-Small. The file history only records edits to the file."),
            ),
        ];
      return [nao("find") + sizes];
    case "contact":
      return [nao(finding || "log") + log()];
    case "advise":
      return [say("Report owner", "17:45", state.replay ? "mistake" : "needed") + sizes];
    case "resolved":
      return [
        nao(state.replay ? "restore" : "wait") + sizes,
        title(state.replay ? "You caught a scheduling mistake." : "The report can run at Small.") +
          note(
            state.replay
              ? "The team will review a fresh plan and check the size after the run."
              : "After 19:00, the team will check that the report finished before reviewing a fresh plan.",
          ) +
          go("film", "Take the Finance ticket"),
      ];
    default:
      return solo(finance(state));
  }
}

function notes() {
  const reached = (id) => steps.indexOf(state.step) >= steps.indexOf(id);
  const list = [proof("Plan · " + warehouse, "Terraform found Small and proposes 2X-Small.")];
  if (state.history) list.push(proof("File history", "The last edit was 30 days ago."));
  if (state.inspected) list.push(proof("Warehouse", "The live size was Small."));
  if (reached("contact")) list.push(proof("Audit log · 17:31", "The reports-job account changed the size to Small."));
  if (reached("advise")) list.push(proof("Report owner · 17:45", lines[state.replay ? "mistake" : "needed"]));
  if (reached("resolved")) list.push(proof("Your recommendation", lines[state.replay ? "shrink" : "stay"]));
  if (reached("predict")) {
    for (let ticket = 0; ticket <= state.ticket; ticket++) {
      const t = finance({ ...state, ticket });
      const checked = ticket < state.ticket || reached("result");
      list.push(proof(t.id, t.request + (checked ? " You verified " + t.expected + " min." : "")));
      if (t.mismatch && (checked || reached("evidence")))
        list.push(
          proof(t.id + " · 18:12", "A scheduled job changed the timer after the run. The owner stopped the job."),
        );
    }
  }
  $("#records").innerHTML = list.join("");
  $("#note-total").textContent = list.length;
  $("#shift-log-button").hidden = state.step === "learn";
}
function show(step) {
  state.step = step;
  save();
  hint = 0;
  finding = null;
  draw();
}
function draw() {
  const q = decision(state);
  const main = $("#friday");
  main.dataset.scene = state.step;
  main.classList.toggle("talking", ["brief", "trace", "contact", "resolved"].includes(state.step));
  const [left, right] = content();
  $("#encounter").innerHTML =
    '<article class="source">' +
    left +
    '</article><article class="prompt slide">' +
    (q ? question(q) : right) +
    "</article>";
  notes();
  $("h1").focus({ preventScroll: true });
  dialog.scrollTop = 0;
  speak(line);
}
function help(q, miss) {
  const b = $('[data-action="hint"]');
  const tip = $(".tip");
  if (!miss && hint === 2) {
    tip.textContent = "";
    hint = 0;
    b.textContent = "Ask for a clue";
    return;
  }
  if (!state.practice[q.skill]) state.practice[q.skill] = { step: state.step, ticket: state.ticket, retry: !!miss };
  save();
  const hard = Deck.ui.mode() === "hard";
  if (miss && hard) {
    tip.textContent = miss;
    hint = 0;
    b.textContent = "Ask for a clue";
  } else if (miss || !hint) {
    tip.textContent = (miss ? miss + " " : "") + q.clue;
    hint = 1;
    b.textContent = "Show answer";
  } else {
    tip.textContent = q.answer;
    hint = 2;
    b.textContent = "Hide answer";
  }
  if (b.getBoundingClientRect().bottom > innerHeight) b.scrollIntoView({ block: "nearest" });
}
function respond(q, n) {
  if (n === q.right) return show(q.next);
  if (state.step === "trace") {
    // Looking up a file or a live setting is useful investigation, not a miss.
    if (n === 0) state.inspected = true;
    else state.history = true;
    finding = n === 0 ? "live" : "file";
    hint = 0;
    save();
    draw();
    return;
  }
  if (state.step === "brief" || state.step === "contact") {
    finding = state.step === "contact" ? "ask" : n === 0 ? "guess" : "early";
    draw();
  }
  help(q, q.misses[n]);
}
function finishReply() {
  if (!pending) return;
  const done = pending;
  pending = null;
  silence();
  done();
}
function choose(button) {
  const q = decision(state);
  const n = Number(button.dataset.pick);
  const key = replies[state.step]?.[n];
  if (!voiced || !key) return respond(q, n);
  // Play only the chosen reply. The next speaker waits for it, but Skip,
  // mute or an unavailable audio device must never block the decision.
  const main = $("#friday"),
    box = $(".conversation"),
    prompt = $(".prompt");
  const previous = box.innerHTML,
    previousLine = line;
  main.classList.add("replying");
  button.classList.add("chosen");
  prompt.inert = true;
  box.innerHTML =
    '<div class="speaker"><strong>You</strong><span>' +
    (key === "call" ? "Calling the owner" : "To Nao") +
    '</span></div><p class="say" role="status">' +
    lines[key] +
    "</p>" +
    '<button type="button" class="skip-reply" data-action="skip" aria-label="Skip line">' +
    icon("arrow2") +
    "</button>";
  $(".skip-reply").focus({ preventScroll: true });
  if (box.getBoundingClientRect().top < 0) dialog.scrollTop = 0;
  pending = () => {
    prompt.inert = false;
    main.classList.remove("replying");
    button.classList.remove("chosen");
    box.innerHTML = previous;
    line = previousLine;
    button.focus({ preventScroll: true });
    respond(q, n);
  };
  speak(key, finishReply);
}
function leave() {
  finishReply();
  silence();
  dialog.close();
  city.sync();
  launcher.textContent = label();
  launcher.focus({ preventScroll: true });
}
function click(event) {
  const b = event.target.closest("button");
  if (!b || b.closest("form") || $("#shift-film")) return;
  if (b.dataset.pick != null && !pending) return choose(b);
  switch (b.dataset.action) {
    case "skip":
      return finishReply();
    case "play":
      voiced = true;
      updateSpeaker();
      return speak(line);
    case "voice":
      voiced = !voiced;
      updateSpeaker();
      return pending ? finishReply() : speak(line);
    case "notes":
      finishReply();
      silence();
      $("#friday-notes").showModal();
      return city.sync();
    case "map":
      return leave();
    case "hint":
      return help(decision(state));
    case "film":
      return runHandoff();
    case "next":
      state.ticket = 1;
      return show("predict");
    case "retry":
      state = fresh(!state.replay, state.replay ? !state.mismatchFirst : state.mismatchFirst);
      return show("learn");
    case "brief":
    case "verify":
    case "recheck":
    case "debrief":
      return show(b.dataset.action);
  }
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
  dialog.addEventListener("click", click);
  dialog.addEventListener("cancel", (e) => {
    e.preventDefault();
    if ($("#skip-film")) $("#skip-film").click();
    else leave();
  });
  for (const type of ["touchstart", "touchend", "pointerdown", "pointerup", "keydown"]) {
    dialog.addEventListener(type, (e) => {
      e.stopPropagation();
      if (type !== "keydown" || $("#shift-film") || $("#friday-notes").open) return;
      if (e.key === "Escape" && pending) {
        e.preventDefault();
        finishReply();
        return;
      }
      if (e.key === "m" || e.key === "M") return leave();
      if (!e.target.matches("[data-pick]") || !["ArrowDown", "ArrowUp"].includes(e.key)) return;
      e.preventDefault();
      const choices = [...dialog.querySelectorAll("[data-pick]")];
      choices[(choices.indexOf(e.target) + (e.key === "ArrowDown" ? 1 : -1) + choices.length) % choices.length].focus();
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
  dialog.showModal();
  show(state.step);
  city.sync();
}
Deck.friday = { available: () => !!document.getElementById("friday-art"), open, label };
