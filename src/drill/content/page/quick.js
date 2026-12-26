// Quick practice uses the same examples in the course, on the server and offline.
// No model calls. Only completing an example writes to progress, never to a lesson.
let quickMode = null;  // null during boot until we know whether this is a returning learner
const quickTasks = [
  { name: "Everyday AI", title: "What changed?", city: 0, phase: "Evaluate", icon: "sparkle" },
  { name: "First app", title: "Make an invitation", city: 2, phase: "Build", icon: "code" },
  { name: "Platform", title: "When does it stop?", city: "t", phase: "Platform", icon: "layers" },
];
const quickStories = [
  { facts: ["Saturday", "10 am", "park"], wrong: "11 am", index: 1, clue: "Compare the times in the two lines." },
  { facts: ["Sunday", "2 pm", "library"], wrong: "museum", index: 2, clue: "Where would your friends go?" },
  { facts: ["Tuesday", "6 pm", "café"], wrong: "Thursday", index: 0, clue: "Check which day your friends would come." },
];
const quickPlaces = ["Park", "Library", "Café"];
const quickState = { task: 0, round: 0, place: 0, minutes: 5, lab: false };

function quickStamp(task, fresh = false) {
  return `<i class="quick-stamp${fresh ? " pressed" : ""}" data-stamp="${task}" aria-hidden="true"></i>`;
}
function quickNote(id) {
  if (id === "timer") return [2, "A 10-minute timer can save up to 20 minutes of idle time compared with a 30-minute timer. The next request may have to wait for a restart."];
  const n = Number(id.slice(-1));
  if (id.startsWith("code")) return [n, "Python tests passed. " + quickLabs[n].takeaway];
  if (id.startsWith("invite")) return [1, `You chose the ${quickPlaces[n].toLowerCase()}. The app put that place into the request and kept Saturday at 10 am.`];
  const s = quickStories[n];
  return [0, `You checked the reply against your notes and changed “${s.wrong}” to “${s.facts[s.index]}”.`];
}
function quickNotesHtml() {
  const ids = practiceIds(progress);
  if (!ids.length) return "";
  return `<section class="quick-log"><h3>Quick practice</h3>` + quickTasks.map((task, i) => {
    const matches = ids.filter(id => quickNote(id)[0] === i);
    if (!matches.length) return "";
    return `<details><summary>${quickStamp(i)}<span>${task.name}<small>${task.title}</small></span>${ic("chevron")}</summary>
      ${matches.map(id => `<p>${quickNote(id)[1]}</p>`).join("")}
      <button class="linkbtn" data-quick-open="${i}" data-with-code="${matches.some(id => id.startsWith("code"))}">Practice again ${ic("arrowr")}</button></details>`;
  }).join("") + "</section>";
}
function saveQuick(id) {
  const ids = practiceIds(progress);
  if (ids.includes(id)) return;
  progress.examples = practiceIds(progress, { examples: [id] });
  saveProgress();
}
function openQuick(task, withCode = false) {
  quickState.lab = withCode;
  quickState.minutes = 5;
  quickMode = true;
  if (task !== "") quickState.task = savedCount(Number(task), quickTasks.length - 1);
  cur = null;
  show("home");
  const mounted = !!$("quickPractice");
  renderHome();
  if (mounted) { backToPractice(); drawQuickTask(); }
  $("quickTitle").focus({ preventScroll: true });
}
function renderQuick() {
  // Account, artwork and deck availability can arrive while a learner is answering.
  if ($("quickPractice")) {
    $("quickPractice").querySelector("footer [data-projects]").outerHTML = projectLink();
    const ticket = $("quickTicket");
    if (ticket) ticket.hidden = !deckOn;
    return;
  }
  setMapJump(false);
  const practice = uiNode("section");
  practice.id = "quickPractice";
  practice.setAttribute("aria-labelledby", "quickTitle");
  practice.innerHTML = `
    <div class="quick-bar">
      <span class="eyebrow">${ic("clock")}2 min practice</span>
      <button class="linkbtn" data-quick="lessons">All lessons ${ic("arrowr")}</button>
    </div>
    <nav aria-label="Quick practice topics">${quickTasks.map((task,i) =>
      `<button data-topic="${i}">${ic(task.icon)}${task.name}</button>`).join("")}</nav>
    <div id="quickActivity"></div>
    <div id="jobPanel" hidden></div>
    <footer>${projectLink()}<button class="linkbtn" data-quick="path">${ic("compass")} ${progress.focus || progress.current ? "Back to lessons" : "Choose path"} ${ic("arrowr")}</button></footer>
  `;
  const held = !!document.querySelector("#home > .daily.waiting");  // Home was holding its shape for saved progress (renderWaiting)
  $("home").replaceChildren(practice);
  homeAt = null;  // Home itself is off screen now: its next draw is an arrival (mountHome)
  if (held) fxMove(practice, [{ opacity: 0 }, { opacity: 1 }], "--dur-tap", "--ease-swap");
  practice.addEventListener("click", quickClick);
  practice.addEventListener("input", event => {
    if (event.target.id === "quickRange") updateQuickTimer(+event.target.value);
  });
  drawQuickTask();
}
function drawQuickTask() {
  const n = quickState.task, task = quickTasks[n];
  for (const button of $("quickPractice").querySelectorAll("[data-topic]"))
    button.setAttribute("aria-pressed", String(+button.dataset.topic === n));
  const guide = [
    "Which underlined detail in the AI reply differs from your notes?",
    "Pick a place, then use the button to turn your plans into a message. This app uses sample replies.",
    "A warehouse runs data queries. It costs money even when idle. When does only one timer keep it running?",
  ];
  // The picture only moves while the learner is getting oriented.
  const flecks = n === 2 ? "" : Array.from({length: 21}, (_, i) =>
    `<i style="left:${(i * 23 + 5) % 97}%;top:${(i * 37) % 90}%;animation-delay:-${i * .23}s"></i>`).join("");
  $("quickActivity").innerHTML = `<div class="quick-view" data-city="${task.city}">
      <div class="quick-weather" aria-hidden="true">${flecks}</div>
      <button class="quick-art" data-tour="${task.city}" aria-haspopup="dialog"
        aria-label="Explore ${PLACES[task.city]} in 3D" title="Explore ${PLACES[task.city]}"></button>
      <div><span class="eyebrow">${PLACES[task.city]}</span><h1 id="quickTitle" tabindex="-1">${task.title}</h1></div>
    </div>
    <div class="quick-modes" role="group" aria-label="Practice format">
      <button data-quick="try">Try it</button>
      <button data-quick="code">${ic("code")} Theory &amp; code</button>
      <button data-quick="job">On the job ${ic("arrowr")}</button>
    </div>
    <div id="quickLab" hidden></div>
    <div class="quick-body">
      <div class="quick-instruction"><p>${guide[n]}</p>${n === 0 ? `<button class="linkbtn" data-quick="clue">${ic("bulb")} Clue</button>` : ""}</div>
      <div id="quickWork"></div>
      <div id="quickFeedback" role="status"></div>
      <div id="quickActions"></div>
    </div>`;
  if (n === 0) drawQuickReply();
  if (n === 1) drawQuickApp();
  if (n === 2) drawQuickTimer();
  quickFormat(quickState.lab);
}
function quickFormat(lab) {
  quickState.lab = lab;
  const area = $("quickActivity");
  const i = quickState.task;
  $("quickTitle").textContent = lab ? quickLabs[i].title
    : i === 0 && !$("quickWork").querySelector("[data-fact]") ? "Message corrected" : quickTasks[i].title;
  area.querySelector(".quick-body").hidden = lab;
  area.querySelector("[data-quick=try]").setAttribute("aria-pressed", String(!lab));
  area.querySelector("[data-quick=code]").setAttribute("aria-pressed", String(lab));
  $("quickLab").hidden = !lab;
  if (lab) {
    area.classList.add("quiet");
    drawQuickLab();
  }
}
function quickResult(id, message) {
  const task = quickState.task;
  const box = $("quickFeedback");
  if (!box.querySelector(".quick-stamp")) {
    box.innerHTML = `<button data-quick="notes">${quickStamp(task, true)}
      <span><b>${quickTasks[task].phase} · View in Notebook</b><span></span></span>${ic("chevron")}</button>`;
  }
  box.querySelector("span span").textContent = message;
  saveQuick(id);
}
// Trace the detail once. The line follows the gap between columns or the left margin
// on a phone, and is removed with the activity even if the animation is interrupted.
function quickThread(from, to) {
  const work = $("quickWork");
  work.querySelector(".quick-thread")?.remove();
  const frame = work.getBoundingClientRect(), a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
  const dest = to.closest(".quick-draft").getBoundingClientRect();
  const startX = a.left + a.width / 2 - frame.left, startY = a.bottom - frame.top + 2;
  const endX = b.left + b.width / 2 - frame.left, endY = b.bottom - frame.top + 2;
  const gutter = dest.left - frame.left - 10;
  const d = gutter > 0
    ? `M${startX} ${startY} C${gutter} ${startY} ${gutter} ${endY} ${endX} ${endY}`
    : `M${startX} ${startY} H0 Q-10 ${startY} -10 ${startY+10} V${endY-10} Q-10 ${endY} 0 ${endY} H${endX}`;
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.classList.add("quick-thread");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(svg.namespaceURI, "path");
  path.setAttribute("pathLength", "1");
  path.setAttribute("d", d);
  svg.append(path);
  svg.addEventListener("animationend", () => svg.remove(), { once: true });
  work.append(svg);
}
function drawQuickReply() {
  const s = quickStories[quickState.round];
  const word = i => `<button data-fact="${i}">${i === s.index ? s.wrong : s.facts[i]}</button>`;
  $("quickWork").innerHTML = `<section><h2>${ic("pencil")} Your notes</h2>
    <div class="quick-facts">${s.facts.map((text,i) => `<span data-note="${i}">${text}</span>`).join("")}</div></section>
    <section class="quick-draft"><h2>${ic("sparkle")} Sample AI reply</h2>
      <p>Let’s meet at the ${word(2)} on ${word(0)} at ${word(1)}.</p></section>`;
}
function quickPick(i, shown) {
  const s = quickStories[quickState.round], found = i === s.index;
  const hint = $("quickActivity").querySelector("[data-quick=clue]");
  for (const el of $("quickWork").querySelectorAll("[data-note],[data-fact]")) {
    el.classList.toggle("match", !found && +(el.dataset.note ?? el.dataset.fact) === i);
    el.classList.toggle("mismatch", found && +el.dataset.fact === i);
  }
  hint.hidden = found;
  $("quickFeedback").textContent = found
    ? `${shown ? "Check the " + ["day","time","place"][i] + "." : "You found it."} The reply says “${s.wrong}”. Your notes say “${s.facts[i]}”.`
    : `“${s.facts[i]}” matches. Check the other two details.`;
  $("quickActions").innerHTML = found ? `<button class="btn primary" data-quick="fix">Use ${s.facts[i]} ${ic("arrowr")}</button>` : "";
  if (found) $("quickActions").firstElementChild.focus();
}
function correctQuickReply() {
  const s = quickStories[quickState.round], i = s.index;
  const draft = $("quickWork").querySelector(".quick-draft");
  draft.querySelector("h2").innerHTML = ic("check") + " Your version";
  for (const b of draft.querySelectorAll("button")) {
    const el = document.createElement("span");
    el.textContent = s.facts[+b.dataset.fact];
    if (+b.dataset.fact === i) el.className = "match";
    b.replaceWith(el);
  }
  $("quickTitle").textContent = "Message corrected";
  $("quickActivity").querySelector(".quick-instruction p").textContent = "All three details now match. Check the facts before you send.";
  quickResult("reply" + quickState.round, quickNote("reply" + quickState.round)[1]);
  $("quickActions").innerHTML = `<button class="linkbtn" data-quick="another">${ic("reset")} Try another</button>
    <button class="btn primary" data-topic="1">Try the first app ${ic("arrowr")}</button>`;
  $("quickActions").lastElementChild.focus({preventScroll:true});
  quickThread($("quickWork").querySelector(`[data-note="${i}"]`), draft.querySelector(".match"));
}
function drawQuickApp() {
  $("quickWork").innerHTML = `<section><h2>${ic("clock")} Saturday · 10 am</h2>
      <div class="quick-places" role="group" aria-label="Meeting place">${quickPlaces.map((text,i) =>
        `<button data-venue="${i}" aria-pressed="${quickState.place === i}">${text}</button>`).join("")}</div>
      <button class="btn primary" data-quick="write">Write message ${ic("arrowr")}</button></section>
    <section class="quick-draft"><h2>${ic("chat")} Message preview</h2>
      <p id="quickMessage" aria-live="polite">Your message will appear here.</p>
      <details><summary>${ic("code")} See how it works</summary>
        <p>Python puts your choice into the request where you see <code>{place}</code>. A real app sends that request to an AI model, the part that writes the reply.</p>
        <code id="quickCode"></code></details></section>`;
  quickCode();
}
function quickCode() {
  const place = quickPlaces[quickState.place].toLowerCase();
  $("quickCode").textContent = `place = "${place}"\nrequest = f"Meet at the {place} on Saturday at 10 am."`;
}
function writeQuickMessage() {
  const place = quickPlaces[quickState.place].toLowerCase();
  $("quickMessage").innerHTML = `Let’s meet at the <b class="match">${place}</b> on Saturday at 10 am.`;
  const id = "invite" + quickState.place;
  quickResult(id, quickNote(id)[1] + " Try another place.");
  quickThread($("quickWork").querySelector("[aria-pressed=true]"), $("quickMessage").querySelector("b"));
}
function drawQuickTimer() {
  $("quickWork").innerHTML = `<section><h2><label for="quickRange">Minutes since the last request</label></h2>
      <div class="quick-time"><button class="btn" data-minutes="-5" aria-label="Go back five minutes">−</button>
        <output for="quickRange"></output><button class="btn" data-minutes="5" aria-label="Go forward five minutes">+</button></div>
      <input id="quickRange" type="range" min="0" max="40" step="1" value="${quickState.minutes}"></section>
    <section class="quick-draft"><h2>${ic("power")} Stop automatically after</h2>${[30,10].map(stop =>
      `<div class="quick-timer" data-stop="${stop}"><span>${stop} min</span><i><b></b></i><strong></strong></div>`).join("")}
      <small>Practice only. No live settings change.</small></section>`;
  $("quickActions").innerHTML = `<a class="btn" id="quickTicket" href="${deckLink("deck.html?from=drill&amp;basics=map")}"${deckOn ? "" : " hidden"}>Platform deck ${ic("arrowr")}</a>`;
  updateQuickTimer(quickState.minutes);
}
function timerComparison(minutes) {
  const time = Math.min(40, Math.max(0, minutes));
  return { time, saved: Math.min(30, time) - Math.min(10, time), oneRunning: time >= 10 && time < 30 };
}
function updateQuickTimer(minutes) {
  const { time, saved, oneRunning } = timerComparison(minutes);
  quickState.minutes = time;
  $("quickRange").value = time;
  $("quickRange").setAttribute("aria-valuetext", time + " minutes");
  const work = $("quickWork");
  work.querySelector("output").textContent = time + " min";
  work.querySelector("[data-minutes='-5']").disabled = time === 0;
  work.querySelector("[data-minutes='5']").disabled = time === 40;
  for (const rail of work.querySelectorAll("[data-stop]")) {
    const stop = +rail.dataset.stop;
    rail.classList.toggle("off", time >= stop);
    rail.querySelector("strong").textContent = time >= stop ? "Stopped" : "Running";
    rail.querySelector("b").style.width = Math.min(time, stop) / 40 * 100 + "%";
  }
  $("quickActivity").querySelector(".quick-view").style.setProperty("--light", time < 10 ? 1 : time < 30 ? .78 : .54);
  if (oneRunning) quickResult("timer", `Only the 30-minute setting is still running. ${saved ? "The shorter timer saved " + saved + (saved === 1 ? " minute." : " minutes.") : "The shorter timer just stopped the warehouse."} Restarting it can take time.`);
  else $("quickFeedback").textContent = time < 10 ? "Both are running. Move the clock forward." : "Both have stopped. The shorter timer saved 20 minutes. Move back to compare.";
}
function quickClick(event) {
  const b = event.target.closest("button");
  if (!b || b.hasAttribute("data-tour")) return;
  const { topic, quick, fact, venue, minutes } = b.dataset;
  if (quick === "job") { openJob(["release","trace","plan"][quickState.task]); return; }
  if (quick === "back") { backToPractice(); return; }
  if (quick === "lessons" || quick === "path") {
    goHome(quick === "lessons" ? (trackOf[todayLesson()] ? "platform" : "ai") : null);
    $("home").querySelector(".hello .primary, .wl-card")?.focus({preventScroll:true});
    // "Choose path" does what it says: with no choice saved yet, Home's picker opens (the same control as Choose path / Switch path on Home).
    const change = quick === "path" && !(progress.focus || progress.current) && $("home").querySelector("[data-change-path]");
    if (change) changePath(change);
    return;
  }
  quickMode = true;
  if (quick === "notes") {
    openNotebook("results");
    const entry = $("quickNotes").querySelector(`[data-stamp="${quickState.task}"]`)?.closest("details");
    if (entry) { entry.open = true; entry.scrollIntoView({ block: "nearest" }); }
    return;
  }
  if (quick === "try" || quick === "code") { quickFormat(quick === "code"); return; }
  if (quick === "test") { testQuickCode(b); return; }
  if (quick === "help") {
    const draft = quickDrafts[quickState.task];
    draft.help = draft.help === 2 ? 1 : draft.help + 1;
    quickLabHint();
    return;
  }
  if (quick === "reset") {
    const i = quickState.task;
    quickDrafts[i] = { code: quickLabs[i].starter, help: 0, result: null };
    drawQuickLab();
    $("quickEditor").focus();
    return;
  }
  if (topic !== undefined || quick === "another") {
    if (+topic === quickState.task) return;
    if (quick === "another") quickState.round = (quickState.round + 1) % quickStories.length;
    else quickState.task = +topic;
    drawQuickTask();
    if (quick === "another" || !b.closest("nav")) {
      $("quickTitle").focus({preventScroll:true});
      window.scrollTo(0,0);
    }
    return;
  }
  $("quickActivity").classList.add("quiet");
  if (fact !== undefined) quickPick(+fact, false);
  if (quick === "clue") {
    const s = quickStories[quickState.round];
    if (b.hasAttribute("data-shown")) quickPick(s.index, true);
    else {
      b.dataset.shown = "";
      b.textContent = "Show me";
      $("quickFeedback").textContent = s.clue;
    }
  }
  if (quick === "fix") correctQuickReply();
  if (venue !== undefined) {
    quickState.place = +venue;
    for (const place of $("quickWork").querySelectorAll("[data-venue]")) place.setAttribute("aria-pressed", String(place === b));
    $("quickWork").querySelector(".quick-thread")?.remove();
    $("quickMessage").textContent = "Your message will appear here.";
    $("quickFeedback").replaceChildren();
    quickCode();
  }
  if (quick === "write") writeQuickMessage();
  if (minutes !== undefined) updateQuickTimer(quickState.minutes + Number(minutes));
}
