// A separate, device-local path. Projects never mark a lesson done or sync source code.
const projectKey = "drill-projects-v1";
function readProjects() {
  const book = { last: "" };
  let saved;
  try { saved = JSON.parse(store.get(projectKey)); } catch { saved = null; }
  for (const project of PROJECTS) {
    const raw = saved?.[project.id];
    const record = book[project.id] = { count: 0, code: {} };
    for (const [i, step] of project.stages.entries()) {
      const text = raw?.code?.[i];
      if (step.fn && typeof text === "string" && text.length <= 4000) record.code[i] = text;
      if (i === record.count && Number.isInteger(raw?.count) && raw.count > i && (!step.fn || record.code[i]))
        record.count++;
    }
    if (saved?.last === project.id) book.last = project.id;
  }
  return book;
}
const projectBook = readProjects();
let activeProject = null, projectIndex = 0, projectReturn = false, projectSaved = true;
function saveProject() {
  const text = JSON.stringify(projectBook);
  store.set(projectKey, text);
  projectSaved = store.get(projectKey) === text;
  if ($("projectStorage")) $("projectStorage").textContent = projectStorage();
}
const projectStorage = () => projectSaved ? "Project progress stays on this device." : "Storage unavailable. Keep this tab open to save your place.";
function projectLink() {
  const last = PROJECTS.find(p => p.id === projectBook.last);
  const resume = last && projectBook[last.id].count < last.stages.length;
  return `<button class="quick-return" data-projects="${resume ? last.id : ""}">${ic("layers")} ${resume ? "Resume · " + esc(last.goal) : "Explore projects"} ${ic("arrowr")}</button>`;
}
function projectView() {
  cur = null;
  projectReturn = false;
  show("project");
  $("projectCoach").hidden = true;
}
function listProjects() {
  projectView();
  activeProject = null;
  $("projectContent").innerHTML = `<header class="project-intro">
    <span class="eyebrow">Azure Databricks · MLflow</span><h1 id="projectTitle" tabindex="-1">What do you want to do?</h1>
    <p>New to AI? Start with an answer you can check. Each project takes six steps. Switch whenever you like.</p>
    </header><section class="project-list" aria-label="Choose a project">${PROJECTS.map(p => {
      const n = projectBook[p.id].count;
      return `<button data-projects="${p.id}" class="project-pick">
        <span class="panorama" aria-hidden="true" data-city="${p.city}"></span>
        <span><span class="eyebrow">${esc(p.field)}</span><strong>${esc(p.goal)}</strong>
        <span class="meta">${n === 6 ? "Completed · Review" : n ? "Resume · " + n + " of 6 done" : esc(p.outcome)}</span></span>${ic(n === 6 ? "check" : "arrowr")}</button>`;
    }).join("")}</section>${projectNote()}`;
  $("projectTitle").focus({preventScroll:true});
}
function projectNote() {
  return `<p class="meta" id="projectStorage">${projectStorage()}</p>`;
}
function projectLessons(p) {
  const groups = D.modules.filter(m => p.modules.includes(m.id));
  return `<details class="project-lessons"><summary>Related lessons · ${groups.reduce((n,m) => n + m.lessons.length, 0)}</summary>
    ${groups.map(m => `<details><summary>${esc(m.title)} · ${m.lessons.length}</summary>
      ${m.lessons.map(id => `<button class="linkbtn" data-open="${esc(id)}">${isDoneL(id) ? ic("check") : ""}${esc(LESSONS[id].title)}</button>`).join("")}
    </details>`).join("")}</details>`;
}
function projectScene(city, tag, title) {
  return `<div class="quick-view" data-city="${city}">
    <div class="quick-weather" aria-hidden="true">${Array.from({length:12}, (_, i) =>
      `<i style="left:${(i * 29 + 3) % 97}%;top:${i * 37 % 90}%;animation-delay:-${i * .23}s"></i>`).join("")}</div>
    <div><span class="eyebrow">${PLACES[city]} · ${esc(tag)}</span>
    <h1 id="projectTitle" tabindex="-1">${esc(title)}</h1></div></div>`;
}
function projectRoute(n) {
  return `<nav class="project-route" aria-label="Project steps">${PHASES.map((ph,i) =>
    `<button data-stage="${i}" ${i > n ? "disabled" : ""} ${i === projectIndex ? 'aria-current="step"' : ""}
      aria-label="${esc(ph.name)}${i < n ? " complete" : ""}">
      ${i < n ? ic("check") : `<svg viewBox="-12 -12 24 24" aria-hidden="true">${phShape(i,9)}</svg>`}
      ${esc(ph.name.split(" ")[0])}</button>`).join("")}</nav>`;
}
function projectStep(id, position) {
  const p = PROJECTS.find(item => item.id === id);
  if (!p) { listProjects(); return; }
  const record = projectBook[id], i = position ?? record.count;
  if (!Number.isInteger(i) || i < 0 || i > record.count) return;
  projectView();
  activeProject = p;
  projectBook.last = p.id;
  projectIndex = i;
  saveProject();
  const step = p.stages[i], finished = !step, passed = i < record.count;
  const city = id === "platform" ? "t" : Math.min(i,5);
  $("projectContent").innerHTML = `<div class="project-sheet">
    ${projectScene(city, finished ? "Project complete" : p.field, p.goal)}
    ${projectRoute(record.count)}
    ${finished ? projectFinish(p, record) : `<div class="project-body"><section>
      <span class="eyebrow">${i + 1} of 6 · ${esc(PHASES[i].name)}</span>
      <h2>${esc(step.title)}</h2><p>${esc(step.idea)}</p>
      <div class="project-evidence">${esc(step.evidence)}</div>
      ${step.fn ? projectInputs(p,record) : ""}
    </section><section>
      <h3>${esc(step.task)}</h3>
      ${passed ? `<div class="project-correct">${step.fn ? `<pre>${esc(record.code[i])}</pre>` : esc(step.options[step.answer])}</div>`
        : step.fn ? `<textarea id="projectEditor" rows="6" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" maxlength="4000" aria-label="Edit Python"></textarea>`
        : step.options.map((option, j) => `<button class="project-answer" data-answer="${j}">${esc(option)}${ic("arrowr")}</button>`).join("")}
      <div class="project-tools">${!passed && step.fn ? `<button class="btn primary" data-pact="run">${ic("play")} Run tests</button><button class="linkbtn" data-pact="reset">Reset</button>` : ""}
      ${!passed ? '<button class="linkbtn" data-pact="clue">Clue</button>' : ""}</div>
      <div id="projectHint" hidden></div><div id="projectResult" role="status"></div>
    </section></div>`}</div>
    <div class="project-shelf"><button class="linkbtn" data-projects="">${ic("layers")} All projects</button>
    ${step && knownLesson(step.lesson) ? `<button class="linkbtn" data-open="${step.lesson}">${ic("book")} Lesson · ${esc(LESSONS[step.lesson].title)}</button>` : ""}</div>
    ${projectLessons(p)}${projectNote()}
    <details class="project-clear"><summary>Start this project over</summary>
    <p>This removes the saved steps and code for this project on this device. Your lessons stay as they are.</p>
    <button class="linkbtn" data-pact="restart">Clear this project and restart</button></details>`;
  if (passed) showProjectPass(step, "");
  const coach = $("projectCoach");
  if (step && coach.dataset.native && knownLesson(step.lesson)) {
    coach.dataset.lesson = step.lesson;
    coach.hidden = false;
  }
  const editor = $("projectEditor");
  if (editor) {
    editor.value = record.code[i] ?? step.starter;
    editor.oninput = () => {
      record.code[i] = editor.value;
      $("projectResult").replaceChildren();
      saveProject();
    };
  }
  $("projectTitle").focus({preventScroll:true});
}
function projectInputs(p, record) {
  const step = p.stages[projectIndex];
  const prior = projectCode(p, record, projectIndex);
  return `${prior ? `<details><summary>Your earlier Python</summary><pre>${esc(prior)}</pre></details>` : ""}
    <details><summary>What the tests expect</summary>${step.cases.map(c =>
      `<pre>${esc(callText(step,c))}\n→ ${esc(py(c.expected))}</pre>`).join("")}</details>`;
}
function projectCode(p, record, end) {
  return p.stages.slice(0, end).map((step,i) => step.fn ? record.code[i] : "").filter(Boolean).join("\n\n");
}
function projectFinish(p, record) {
  const platform = p.id === "platform", notebook = projectNotebook(p,record.code);
  return `<div class="project-body"><section>
    <span class="eyebrow">6 of 6 · Practice complete</span>
    <h2>${platform ? "Verify the warehouse" : "Take it to Azure Databricks"}</h2>
    <p>${platform ? "This Python rule checks sample settings only. It makes no infrastructure changes." :
    "You used sample data here. Review the Python, then run it in a development notebook with MLflow 3 and permission to log experiments. Workspace compute can cost money."}</p>
    ${platform ? "" : `<p>${p.id === "ops" ? "Open the evaluation results. Find the reply that changed the time." : p.id === "agent" ? "Inspect the MLflow traces. Two of the three requests should be refused." : p.id === "model" ? "Compare blocked real mail and missed spam in both runs. Which error would you accept?" : p.id === "rag" ? "Compare the sample hit rates in MLflow. Optional Azure AI Search, Databricks AI Search and model calls stay off until configured and may cost extra. Compare only like-for-like runs." : "Compare the two runs in your MLflow experiment. Check the sample size before drawing a conclusion."}</p>`}
    <h3>Try it independently</h3><p>${esc(p.handoff)}</p>
    <button class="linkbtn" data-projects="">Choose another project ${ic("arrowr")}</button>
    </section><section><h3>${platform ? "Python check" : "Notebook code"}</h3>
    <textarea id="projectExport" rows="13" aria-label="Review the Python" readonly spellcheck="false">${esc(notebook)}</textarea>
    <button class="btn primary" data-pact="copy">Copy Python</button><div id="projectResult" role="status"></div></section></div>`;
}
function showProjectPass(step, status) {
  $("projectResult").innerHTML = `<strong>${ic("check")} ${esc(status || "Complete")}</strong>
    <p>${esc(step.why)}</p><button class="btn primary" data-pact="next">${projectIndex === 5 ? "Finish project" : "Next · " + esc(PHASES[projectIndex+1].name.split(" ")[0])} ${ic("arrowr")}</button>`;
}
function passProject(step, status) {
  const record = projectBook[activeProject.id];
  record.count = projectIndex + 1;
  saveProject();
  for (const b of $("projectContent").querySelectorAll("[data-answer]")) {
    b.disabled = true;
    if (+b.dataset.answer === step.answer) b.classList.add("project-correct");
  }
  if ($("projectEditor")) $("projectEditor").readOnly = true;
  $("projectHint").hidden = true;
  $("projectContent").querySelector(".project-tools").hidden = true;
  $("projectContent").querySelector(".project-route").outerHTML = projectRoute(record.count);
  showProjectPass(step, status);
  $("projectResult").querySelector("button").focus({preventScroll:true});
  $("projectResult").scrollIntoView({block:"nearest"});
}
async function runProjectTests(button, step) {
  const out = $("projectResult"), editor = $("projectEditor");
  if (busy || typeof Sk === "undefined") {
    out.textContent = busy ? "Python is busy. Try again in a moment." : "Python didn’t load. Reload and try again.";
    return;
  }
  const text = editor.value, record = projectBook[activeProject.id];
  record.code[projectIndex] = text;
  const code = projectCode(activeProject, record, projectIndex+1);
  const labs = activeProject.stages.slice(0, projectIndex+1).filter(s => s.fn);
  button.disabled = busy = true;
  out.textContent = "Running tests…";
  try {
    let passed = 0;
    for (const lab of labs) {
      const result = await runPython(harness(lab, code));
      if (!out.isConnected || editor.value !== text) return;
      const check = quickTestResult(lab, result.out, result.error);
      if (check.error) { out.textContent = check.error; return; }
      const miss = check.rows.find(r => !r.pass);
      if (miss) {
        out.textContent = `${check.passed} of ${check.rows.length} passed · ${lab.fn} · ${miss.name} returned ${miss.got}. Expected ${miss.expected}.`;
        return;
      }
      passed += check.passed;
    }
    passProject(step, passed + " tests passed");
  } catch {
    if (out.isConnected) out.textContent = "Python couldn’t finish. Check your code and run it again.";
  } finally { button.disabled = busy = false; }
}
async function projectAction(button) {
  const {projects, stage, answer, pact} = button.dataset;
  if (projects != null) { projectStep(projects); return; }
  if (!activeProject) return;
  const id = activeProject.id, step = activeProject.stages[projectIndex];
  if (stage != null) { projectStep(id, +stage); return; }
  if (pact === "restart") {
    projectBook[id] = { count: 0, code: {} };
    projectStep(id);
    return;
  }
  if (pact === "next") { projectStep(id, projectIndex + 1); return; }
  if (pact === "copy") {
    const source = $("projectExport"), status = $("projectResult");
    try { await navigator.clipboard.writeText(source.value); status.textContent = "Copied. Review before running."; }
    catch { source.focus(); source.select(); status.textContent = "Code selected. Use Copy on your device."; }
    return;
  }
  if (!step || projectIndex < projectBook[id].count) return;
  if (answer != null) {
    if (+answer === step.answer) passProject(step, "Correct");
    else {
      button.setAttribute("aria-invalid","true");
      $("projectResult").textContent = step.clue + " Try again.";
    }
  }
  if (pact === "run") await runProjectTests(button,step);
  if (pact === "reset") {
    $("projectEditor").value = step.starter;
    $("projectEditor").dispatchEvent(new Event("input"));
  }
  if (pact === "clue") {
    const hint = $("projectHint");
    const level = ((Number(button.dataset.level) || 0) + 1) % 3;
    button.dataset.level = level;
    button.textContent = ["Clue","Show answer","Hide answer"][level];
    hint.hidden = level === 0;
    hint.innerHTML = esc(step.clue) + (level === 2 ? `<pre>${esc(step.fn ? step.solution : step.options[step.answer])}</pre>` : "");
  }
}
function backFromLesson() {
  if (projectReturn && activeProject) projectStep(activeProject.id,projectIndex);
  else goHome();
}
