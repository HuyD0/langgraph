// Each developer exercise uses the regular Build step's Python runtime and test harness.
// The editable draft stays in this tab. Only the id of a passing example is saved.
const quickLabs = [
  {
    title: "Check the facts", term: "Exact match", next: "exact_match",
    theory: "A language model predicts likely words. It can write a convincing invitation with the wrong time. To test it, compare the facts in its reply with a trusted example.",
    detail: "Here the day, time and place are already separate fields. Compare all three. Matching the whole sentence would reject harmless wording changes.",
    goal: "Return True only when all the fields match. Run the code first to see which mistakes it misses.",
    fn: "matches", starter: 'def matches(note, reply):\n    return note["day"] == reply["day"]',
    solution: 'def matches(note, reply):\n    return note == reply',
    clue: "Python can compare two dictionaries directly. Equality checks every key and value, regardless of order.",
    cases: [null, { time: "11 am" }, { place: "library" }, { day: "Sunday" }].map((difference, i) => {
      const note = { day: "Saturday", time: "10 am", place: "park" };
      return { name: ["Same facts", "Wrong time", "Wrong place", "Wrong day"][i], args: [note, { ...note, ...difference }], expected: !difference };
    }),
    takeaway: "Checking only the day missed a changed time or place. These tests check each field separately.",
  },
  {
    title: "Build the request", term: "Prompt templates", next: "fill_template",
    theory: "A prompt is the instruction you send to a model. A template holds the fixed wording and leaves space for inputs that change.",
    detail: "The app builds the request before it calls the model. You can test that step locally. A passing test tells you the request is right. You still have to check the reply.",
    goal: "Use the place passed to the function. Keep Saturday and 10 am fixed in every request.",
    fn: "request", starter: 'def request(place):\n    return "Meet at the park on Saturday at 10 am."',
    solution: 'def request(place):\n    return "Meet at the " + place + " on Saturday at 10 am."',
    clue: "Replace the fixed word park with the place parameter. Keep a space on each side of the inserted word.",
    cases: ["park", "library", "café"].map(place =>
      ({ name: place, args: [place], expected: "Meet at the " + place + " on Saturday at 10 am." })),
    takeaway: "The meeting place is an input. The request changes with it, while the date and time stay fixed.",
  },
  {
    title: "Test the cutoff", term: "Boundary tests", next: "plan_saw_change",
    theory: "A Terraform plan previews what would change. In this example, Spacelift runs Terraform and shows a shorter idle limit for a Databricks SQL warehouse.",
    plan: "~ auto_stop_mins = 30 → 10",
    detail: "A boundary test checks either side of a cutoff and the cutoff itself. Model the rule in Python before reviewing the change. This simplified timer ignores shutdown delays.",
    goal: "Return True while the warehouse runs. It should stop as soon as idle minutes reach the limit.",
    fn: "running", starter: "def running(idle, limit):\n    return idle <= limit",
    solution: "def running(idle, limit):\n    return idle < limit",
    clue: "At exactly 10 minutes with a limit of 10, running should be False. Which comparison excludes equality?",
    cases: [[9, 10, true], [10, 10, false], [11, 10, false], [15, 30, true], [30, 30, false]].map(([idle, limit, expected]) =>
      ({ name: idle + " min, limit " + limit, args: [idle, limit], expected })),
    takeaway: "The comparison must exclude the limit itself. Check the plan and the deployed warehouse separately.",
  },
];
const quickDrafts = quickLabs.map(lab => ({ code: lab.starter, help: 0, result: null }));
function drawQuickLab() {
  const index = quickState.task, lab = quickLabs[index], draft = quickDrafts[index];
  const lesson = knownLesson(lab.next);
  $("quickLab").innerHTML = `<section>
    <h2>${lab.term}</h2><p>${lab.theory}</p>
    ${lab.plan ? `<pre class="syn">${hlPython(lab.plan)}</pre>` : ""}
    <p>${lab.detail}</p>
    <details><summary>Test inputs and expected results</summary>
    ${lab.cases.map(c => `<p><b>${c.name}</b><code>${esc(callText(lab,c))}</code>Expected <code>${esc(py(c.expected))}</code></p>`).join("")}</details>
    </section>
    <section><h2><label for="quickEditor">Fix the Python</label></h2><p>${lab.goal}</p>
      <textarea id="quickEditor" spellcheck="false" autocomplete="off" autocorrect="off" autocapitalize="off" rows="4"></textarea>
      <div class="quick-tools"><button class="btn primary" data-quick="test">${ic("play")} Run tests</button>
        <button class="linkbtn" data-quick="help"></button><button class="linkbtn" data-quick="reset">Reset</button></div>
      <div id="quickHint"></div><div id="quickTests" role="status"></div>
      ${lesson ? `<button class="linkbtn" data-open="${esc(lesson)}">Full lesson · ${esc(LESSONS[lesson].title)} ${ic("arrowr")}</button>` : ""}
    </section>`;
  $("quickEditor").value = draft.code;
  $("quickEditor").oninput = event => {
    draft.code = event.target.value;
    draft.result = null;
    $("quickTests").replaceChildren();
  };
  quickLabHint();
  if (draft.result) showQuickTests(lab, draft.result);
}
function quickLabHint() {
  const lab = quickLabs[quickState.task], draft = quickDrafts[quickState.task];
  const button = $("quickLab").querySelector("[data-quick=help]");
  button.textContent = ["Clue", "Show solution", "Hide solution"][draft.help];
  $("quickHint").innerHTML = draft.help ? lab.clue + (draft.help === 2 ? `<pre class="syn">${hlPython(lab.solution)}</pre>` : "") : "";
}
function quickTestResult(lab, out, error) {
  if (error) return { error };
  const lines = out.split("\n");
  const rows = lab.cases.map((c,i) => {
    const text = lines.find(line => line.startsWith("@@" + i + "|")) || "";
    const [,status,...value] = text.split("|");
    return { name: c.name, pass: status === "ok", got: short(value.join("|") || "No result", 120), expected: py(c.expected) };
  });
  return { rows, passed: rows.filter(row => row.pass).length };
}
function showQuickTests(lab, result) {
  const out = $("quickTests");
  if (result.error) { out.textContent = result.error; return; }
  const failed = result.rows.find(row => !row.pass);
  const detail = failed
    ? `<p>${esc(failed.name)} returned <code>${esc(failed.got)}</code>. Expected <code>${esc(failed.expected)}</code>.</p>`
    : `<p>${lab.takeaway}</p><button class="linkbtn" data-quick="notes">View in Notebook ${ic("arrowr")}</button>`;
  out.innerHTML = `<b class="${failed ? "quick-miss" : "match"}">${result.passed} of ${result.rows.length} tests passed</b>${detail}`;
}
async function testQuickCode(button) {
  const out = $("quickTests");
  if (busy) { out.textContent = "Python is busy. Try again in a moment."; return; }
  const index = quickState.task, draft = quickDrafts[index], lab = quickLabs[index], code = draft.code;
  button.disabled = busy = true;
  out.textContent = pythonReady() ? "Running…" : "Loading Python…";
  try {
    if (!await loadPython()) {  // the first run fetches Python (loadPython in page.html)
      if (out.isConnected) out.textContent = PY_MISSING + " You can still read the test cases and the solution.";
      return;
    }
    if (!out.isConnected || draft.code !== code) return;
    out.textContent = "Running…";
    const { out: text, error } = await runPython(harness(lab, code));
    if (!out.isConnected || draft.code !== code) return;
    draft.result = quickTestResult(lab, text, error);
    showQuickTests(lab, draft.result);
    if (draft.result.passed === lab.cases.length) saveQuick("code" + index);
  } catch {
    if (out.isConnected) out.textContent = "Python couldn’t run this example. Reset the code and try again.";
  } finally {
    button.disabled = busy = false;
  }
}
