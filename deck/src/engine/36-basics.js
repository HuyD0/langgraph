// The platform story is available before the first ticket. It never writes lesson or quiz progress.
const ui = Deck.ui;
const chapters = [
  ["Team", "Azure Databricks", "How many trains ran late?",
    "A rail team uses <strong>Azure Databricks</strong>, a cloud service for working with data and building AI. Its shared work area is called a <strong>workspace</strong>.",
    "The team asks its question in SQL, a language for working with data. A <strong>SQL warehouse</strong> provides the computing power to find the answer.",
    "See what stays on"],
  ["Idle time", "SQL warehouse", "Can you cut the idle time?",
    "The report finished 15 minutes ago. The warehouse is <strong>idle</strong>, waiting for more work. Each minute it stays on can cost money.",
    "Try both <strong>Auto Stop</strong> settings. Each sets how long the warehouse waits before it shuts down. The report stays safe.",
    "See how settings are shared"],
  ["File", "Your platform team", "Keep a shared record",
    "As a <strong>platform engineer</strong>, you help teams run their tools reliably. They want the warehouse to stop after 10 idle minutes.",
    "You propose the setting in a file so others can review it. Describing how resources should be set up in files that tools can read is <strong>infrastructure as code (IaC)</strong>.",
    "Preview the change"],
  ["Plan", "Spacelift and Terraform", "A preview before anyone acts",
    "<strong>Spacelift</strong> coordinates the work. It starts a <strong>run</strong>, a series of steps to check a change.",
    "<strong>Terraform</strong> compares the shared settings with the current warehouse. Its <strong>plan</strong> previews the changes.",
    "See what happens next"],
  ["Verify", "Azure Databricks", "Check what actually changed",
    "In this example, a teammate reviews the plan after the file is accepted. They confirm the change in Spacelift. Terraform <strong>applies</strong> it, which updates the warehouse.",
    "You open the warehouse in Databricks and check that Auto Stop now says <strong>10 minutes</strong>. A finished run alone cannot tell you whether you got the result you wanted.",
    "Try the practice ticket"]
];
let box, button, fromMap, scene = 0, timer = 20, feedback = "";
const saved = "deck.platformBasics.v1";
try {
  const n = Number(sessionStorage.getItem(saved));
  if (Number.isInteger(n) && n > 0 && n < chapters.length) scene = n;
} catch {}
ui.basicsLabel = () => scene ? "Resume story" : "Start the story";
ui.openBasics = () => ui.openTicket(true);
function position(n) {
  scene = n;
  try { sessionStorage.setItem(saved, String(n)); } catch {}
  const entry = document.querySelector('#card [data-act="basics"]');
  if (entry) entry.textContent = ui.basicsLabel();
}
// The terrain and train illustration are decorative. All state and numbers are also text.
const train = `<svg class="bs-train" viewBox="0 0 360 94" fill="none" aria-hidden="true">
  <path d="M0 75h360M0 81h360M0 8h360M45 0v76m273-76v76M45 31 71 8m247 23L292 8" stroke="currentColor" opacity=".5"/>
  <g stroke="currentColor" stroke-width="1.6">
    <path d="M19 30q0-8 9-8h224c28 0 38 9 55 19l24 14q17 11-3 13H19z" fill="var(--sunk)"/>
    <path d="M26 29h201v16H26zM267 29h10l34 18h-25z" fill="currentColor" opacity=".7"/>
    <path d="M52 26v22m28-22v22m29-22v22m31-22v22m28-22v22m30-22v22" stroke="var(--sunk)" stroke-width="6"/>
    <path d="M239 29h16v36h-16zM22 56h214m25 0h58M129 21l-10-7 9-6h18"/>
    <path d="M20 60h213m29 0h35" stroke-width="3"/><path d="M315 56h9" stroke="var(--fg)" stroke-width="4"/>
    <path d="M38 72h18m39 0h18m83 0h18m46 0h18" stroke-width="4"/>
  </g></svg>`;
const line = (what, value) => `<div class="bs-line"><span>${what}</span><strong>${value}</strong></div>`;
function exhibit() {
  if (scene === 0) return `<div class="bs-place">Akihabara · Sample rail report</div>${train}
    <div class="bs-split">${line("Trains today","120")}${line("Late arrivals","8")}</div>`;
  if (scene === 1) return `<div class="bs-place">15 minutes since the report ran</div>
    <div class="bs-state" role="status"></div>
    <div class="bs-scale" aria-hidden="true"><i></i><span>0</span><span>10</span><span>15</span><span>20 min</span></div>
    <div class="bs-switch" role="group" aria-label="Compare Auto Stop timers">${button("10","10 min")}${button("20","20 min")}</div>`;
  if (scene === 2) return `<div class="bs-place">Auto Stop · A proposed change</div>
    ${line("Live warehouse","20 min")}${line("Shared file","10 min")}<small>The live timer is still 20 minutes.</small>`;
  if (scene === 3) return `<div class="bs-place">Spacelift · Waiting for review</div>
    ${line("Terraform plan","20 → 10 min")}${line("Warehouses to update","1")}${line("Warehouses to delete","0")}`;
  return `<div class="bs-place">Databricks · After the run</div>
    ${line("Shared file","10 min")}${line("Warehouse Auto Stop","10 min")}<small>✓ The two settings match.</small>`;
}
function updateTimer() {
  const stopped = timer === 10;
  box.classList.toggle("bs-off", stopped);
  for (const b of box.querySelectorAll(".bs-switch button")) b.setAttribute("aria-pressed", String(Number(b.dataset.ticket) === timer));
  box.querySelector(".bs-state").innerHTML = stopped
    ? "<strong>Stopped</strong>10 minutes of idle time. You saved 5 minutes."
    : "<strong>Still running</strong>15 minutes of idle time. Stops in 5 minutes.";
}
function render() {
  const [stage, owner, title, intro, body, next] = chapters[scene];
  const check = scene === 3;
  const solved = feedback === "why";
  box.classList.remove("bs-off");
  box.innerHTML = `<header><b>Story · ${scene + 1} of ${chapters.length}</b>
      ${fromMap ? button("map","Back to map") : button("close","Close")}</header>
    <ol aria-label="Story progress">${chapters.map(([name],i) =>
      `<li${scene === i ? ' aria-current="step"' : ""} class="${scene > i ? "done" : ""}">${name}</li>`).join("")}</ol>
    <div class="bs-scroll"><div class="bs-content">
      <section class="bs-visual" aria-label="${stage} example">${exhibit()}</section>
      <section class="bs-copy">
        <div class="bs-place">${owner}</div>
        <h2 id="ft-title" tabindex="-1">${title}</h2>
        <p>${intro}</p><p>${body}</p>
        ${check ? `<div class="bs-question"><h3>Has the live timer changed yet?</h3>
          ${!solved ? `<div>${button("yes","Yes")}${button("no","No")}</div>` : ""}
          <p role="status" tabindex="-1">${solved ? "No. The plan proposes 10 minutes. The warehouse still uses 20 until the change is applied." : feedback}
          </p>${feedback && !solved ? button("answer","Show the answer") : ""}</div>` : ""}
      </section>
    </div></div>
    <footer>${scene ? button("previous","Back") : button("practice", "Skip to practice")}
      ${!check || solved ? button(scene === chapters.length-1 ? "practice" : "forward", next, "primary") : button("forward","Skip question")}
    </footer>`;
  if (scene === 1) updateTimer();
  if (check && feedback) {
    const message = box.querySelector('[role="status"]');
    message.focus({preventScroll:true});
    message.scrollIntoView({block:"nearest"});
  } else box.querySelector("h2").focus({preventScroll:true});
}
ui.showStory = (el, makeButton, map) => {
  box = el;
  button = makeButton;
  fromMap = map;
  feedback = "";
  render();
};
ui.storyAction = act => {
  if (act === "10" || act === "20") {
    timer = Number(act);
    return updateTimer();
  }
  if (act === "yes") feedback = "Clue · Look at the run status. Did a teammate confirm the change?";
  else if (act === "no" || act === "answer") feedback = "why";
  else if (act === "forward" || act === "previous") {
    feedback = "";
    position(Math.max(0, Math.min(chapters.length - 1, scene + (act === "forward" ? 1 : -1))));
  } else return;
  render();
};
ui.leaveStory = () => position(0);
