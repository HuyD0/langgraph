// The first ticket rehearses one existing setting. It shares no picks or navigation
// with the chapter checks. All evidence is illustrative, with no cloud connection.
const ui = Deck.ui, esc = Deck.esc;
const steps = [
  {
    name: "Edit", title: "Find the right setting",
    intro: "The team’s development space (dev) is for testing. Its settings file uses YAML, a way to pair each setting with a value. The timer is in minutes.",
    source: "warehouses.yml · __DECK_ENV_DEV__",
    lines: ["warehouses:", "  shared:", "    cluster_size: 2X-Small", "    auto_stop_mins: 20", "  finance:", "    cluster_size: 2X-Small", "    auto_stop_mins: 10"],
    ask: "Which edit meets the request?",
    options: ["Set cluster_size to Small", "Set auto_stop_mins to 10", "Set auto_stop_mins to 0"], answer: 1,
    clues: ["Size changes how much work the warehouse can do. Look for time instead.", "", "Zero disables the timer. How many minutes should it wait?"],
    why: "Keep the size and change only the idle time. The config check accepts the key, but you still need to see what the change would do.",
  }, {
    name: "Check", title: "Read what the check says",
    intro: "You save your edit on a copy of the files and ask the team to review it. This is called a pull request. A small program, the config check, reads the file first.",
    source: "config check · Failed",
    lines: ["  shared:", "    cluster_size: 2X-Small", "    auto_stop_min: 10", "✗ no code reads auto_stop_min"],
    ask: "What do you fix?",
    options: ["The spelling of the key", "The number of minutes", "Nothing: run the check again"], answer: 0,
    clues: ["", "10 is what the team asked for. Compare the name before the colon with the one you chose.", "The same file gives the same message. Which word does it name?"],
    why: "The key is auto_stop_mins, with an s. A setting with a misspelt name is skipped, so the timer would not change. Fix the name and the check passes.",
  }, {
    name: "Review", title: "Read the whole plan",
    intro: "Spacelift now runs Terraform, which previews what would change. This preview is the plan. A tilde (~) marks an update. A minus sign (−) marks a removal.",
    source: "New plan · shortened",
    lines: ["~ __DECK_ENV_DEV__-shared", "  auto_stop_mins: 20 → 10", "− __DECK_ENV_DEV__-finance will be destroyed", "1 to change, 1 to destroy"],
    ask: "What should you do before merging?",
    options: ["Merge because the time is right", "Rerun without changing the file", "Pause and investigate the deletion"], answer: 2,
    clues: ["The first change matches. Compare the second warehouse with the request.", "The same inputs can produce the same deletion. Which warehouse is outside the request?", ""],
    why: "The request covers only __DECK_ENV_DEV__-shared. Your edit also dropped the finance entry by mistake. Put it back, and the new plan has one update and no deletions.",
  }, {
    name: "Verify", title: "Check the result",
    intro: "The team merges the corrected file. A teammate checks the new plan and confirms it. Terraform now applies the change.",
    source: "Spacelift · after merge",
    lines: ["Environment: __DECK_ENV_DEV__", "Run: Finished", "1 changed, 0 destroyed"],
    ask: "Where can you verify the timer is now 10 minutes?",
    options: ["The merged file in GitHub", "The warehouse in Databricks", "The Finished status in Spacelift"], answer: 1,
    clues: ["The file shows what you requested. Where can you see the current value?", "", "Finished tells you the run ended. Which screen shows the actual timer?"],
    why: "Open __DECK_ENV_DEV__-shared in Databricks. Auto Stop shows 10 minutes and __DECK_ENV_DEV__-finance is still there. You can now report what you verified.",
  },
];
const key = "deck.firstTicket.v1";
const params = new URLSearchParams(location.search);
const origin = params.get("from") === "drill" ? params.get("basics") || params.get("ticket") : null;
const fromMap = origin === "tour" || origin === "map";
function returnToMap() {
  location.href = (location.protocol === "file:" ? "index.html" : "./") + (origin === "tour" ? "#tour-platform" : "#track-platform");
}
let step = 0, box;
try {
  const n = Number(sessionStorage.getItem(key));
  if (Number.isInteger(n) && n >= 0 && n <= steps.length) step = n;
} catch {}
ui.ticketLabel = () => step === steps.length ? "Replay practice" : step ? "Resume practice" : "Try practice";
function remember(n) {
  step = n;
  try { sessionStorage.setItem(key, String(n)); } catch {}
  const start = document.querySelector('#card [data-act="ticket"]');
  if (start) start.textContent = ui.ticketLabel();
}
function button(action, text, cls = "") {
  return '<button type="button" class="' + cls + '" data-ticket="' + action + '">' + esc(text) + '</button>';
}
function render() {
  const current = steps[step], inTraining = !document.getElementById("training").hidden;
  const label = current ? "Step " + (step + 1) + " of " + steps.length : "Ticket complete";
  box.dataset.step = String(step);
  box.innerHTML = `
    <header><b>Practice ticket · ${label}</b>${fromMap && !inTraining ? button("map", "Back to map") : button("close", "Close")}</header>
    <ol aria-label="Ticket progress">${steps.map((item, i) =>
      `<li${i === step ? ' aria-current="step"' : ""} class="${i < step ? "done" : ""}">${item.name}</li>`).join("")}</ol>
    <div class="ft-body">
      <section class="ft-task">
        <span class="ft-caption">Team request · __DECK_ENV_DEV__ only</span>
        <p>Stop <code>__DECK_ENV_DEV__-shared</code> after <strong>10 idle minutes</strong> instead of 20. Keep everything else the same.</p>
        ${current ? `<figure><figcaption>${esc(current.source)}</figcaption><pre>${current.lines.map(line => line.startsWith("−") ? `<mark>${esc(line)}</mark>` : esc(line)).join("\n")}</pre></figure>` :
          `<figure><figcaption>Example pull request note</figcaption><p>Shorten the idle time on __DECK_ENV_DEV__-shared from 20 to 10 minutes. The corrected plan updates one warehouse and removes none. After the run, check Auto Stop in Databricks.</p></figure>`}
      </section>
      <section>
        <h2 id="ft-title" tabindex="-1">${current ? current.title : "Your first change, explained"}</h2>
        ${current ? `<p>${esc(current.intro)}</p>
          <h3>${esc(current.ask)}</h3>
          <div class="ft-options">${current.options.map((o,i) => button(i, o)).join("")}</div>
          <div role="status" aria-live="polite"></div><div class="ft-actions"></div>` :
          `<p>You checked the input, caught a deletion and verified the timer. Use the note as a model for your own review.</p>
          <h3>Before a real change</h3><p>Ask which stack owns the warehouse and how it reads settings. A sandbox may have one fixed warehouse and use values synced by an admin stack. Check the run log with your reviewer.</p>
          <div class="ft-actions">${button(inTraining ? "close" : "tour", inTraining ? "Return to training" : "Continue to 3D walkthrough", "primary")}</div>`}
      </section>
    </div>
    <footer>${step ? button("back", "Back") : ""}<span>Simulation only · No live changes</span></footer>`;
  box.scrollTop = 0;
  box.querySelector("h2").focus({preventScroll: true});
}
function choose(action) {
  const item = steps[step], pick = Number(action);
  if (!item || (!item.options[pick] && action !== "answer")) return;
  const choices = box.querySelectorAll(".ft-options button");
  const feedback = box.querySelector('[role="status"]'), actions = box.querySelector(".ft-actions");
  if (pick !== item.answer && action !== "answer") {
    choices[pick].disabled = true;
    feedback.className = "ft-clue";
    feedback.textContent = "Clue · " + item.clues[pick];
    actions.innerHTML = button("answer", "Show the answer");
    box.querySelector(".ft-options button:enabled").focus({preventScroll: true});
  } else {
    choices.forEach((b,i) => {
      b.disabled = true;
      if (i === item.answer) { b.className = "correct"; b.textContent = "✓ " + item.options[i]; }
    });
    feedback.className = "ft-why";
    feedback.textContent = item.why;
    actions.innerHTML = button("next", step + 1 < steps.length ? "Next · " + steps[step + 1].name : "See your review note", "primary");
    actions.firstElementChild.focus({preventScroll: true});
  }
  actions.scrollIntoView({block: "nearest"});
}
ui.openTicket = function (basics = false) {
  if (!box) {
    box = document.createElement("dialog");
    box.id = "first-ticket";
    box.setAttribute("aria-labelledby", "ft-title");
    document.body.appendChild(box);
    // Leave native focus and Escape to the dialog. The deck has global key and swipe handlers.
    for (const type of ["keydown", "pointerdown", "pointerup"]) box.addEventListener(type, (e) => e.stopPropagation());
    box.addEventListener("click", (event) => {
      const target = event.target.closest("button[data-ticket]");
      if (!target || target.disabled) return;
      const act = target.dataset.ticket;
      if (act === "map") return returnToMap();
      if (act === "practice") {
        ui.leaveStory();
        box.classList.remove("basics");
        if (step === steps.length) remember(0);
        return render();
      }
      if (box.classList.contains("basics") && act !== "close") return ui.storyAction(act);
      if (act === "close" || act === "tour") {
        box.close();
        if (act === "tour") Deck.shift.open();
      } else if (act === "next" || act === "back") {
        remember(step + (act === "next" ? 1 : -1));
        render();
      } else choose(act);
    });
  }
  box.classList.toggle("basics", basics);
  if (!basics && step === steps.length) remember(0);
  box.showModal();
  if (basics) ui.showStory(box, button, fromMap);
  else render();
};
