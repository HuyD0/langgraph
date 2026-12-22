// One independent decision at a time. The related steps point into the original curriculum.
// The learner's reasoning stays in this tab, separate from lessons and saved practice.
const workCases = {
  release: {
    name: "Check a new AI reply", field: "LLMOps", city: 3,
    title: "Release the new prompt?", source: "Release report",
    context: "You changed the instructions for an invitation writer. Both versions saw the same 500 examples, kept aside for this test. A release must pass every time check.",
    evidence: "                  Old    New\nCorrect replies   460    482\nTime checks       20/20  19/20\n\nCase 17 · expected 10 am\nOld reply · Meet at 10 am.\nNew reply · Meet at 11 am.",
    question: "What would you recommend in your release note?",
    clue: "Compare the rule with the time checks, then find the example that changed.",
    answer: "Hold the release. The new prompt gets 22 more replies right overall, but fails a required check. In case 17 it changes 10 am to 11 am. Keep the old version live, turn the failure into a repeatable test and verify the fix on fresh examples.",
    next: "must_pass_gate",
    steps: ["why_ai_wrong", "smoke_set", "resolve_prompt", "must_pass_gate", "prompt_rollout", "failure_counts"],
  },
  trace: {
    name: "Debug an AI app", field: "AI engineering", city: 2,
    title: "Where did the place go?", source: "Request trace",
    context: "A user picked the library. The app looked up the event and asked a language model to write an invitation. A trace records each step.",
    evidence: "Input     library\nLookup    library, Sat, 10 am\nTemplate  invite v3\nSent      Invite us for Sat at 10 am.\nReply     Meet at the park on Sat at 10 am.",
    question: "Which step would you fix first, and why?",
    clue: "Look for the first step where a known fact disappears.",
    answer: "Inspect how invite v3 builds the request. The lookup found the library, but the text sent to the model omits it. Pass the venue into the template, then test the rendered request with two different places. Check the reply separately.",
    next: "resolve_prompt",
    steps: ["gather_requirements", "replay_tools", "fill_template", "exact_match", "prompt_rollout", "trace_table_row"],
  },
  plan: {
    name: "Review an infrastructure change", field: "Platform", city: "t",
    title: "Approve this plan?", source: "Spacelift run",
    context: "The request is to shorten the idle timer on the development warehouse only. Spacelift shows this Terraform plan before anyone applies it.",
    evidence: "Requested workspace   dev\nRun workspace         prod\nResource              sql_warehouse\n~ auto_stop_mins      30 → 10\n\nPlan: 1 to change",
    question: "What would you tell the person about to apply it?",
    clue: "Check the target of the change as well as the new value.",
    answer: "Stop before applying. The timer value matches the request, but this run targets production. Check which stack and workspace use the development files. Run a fresh plan there and verify the target and the single timer change before approval.",
    next: "plan_saw_change",
    steps: ["which_repo", "read_a_run", "plan_saw_change", "who_confirms", "drift_detection"],
  },
  cutoff: {
    name: "Tune a spam filter", field: "Classical ML", city: 0,
    title: "Which cutoff costs less?", source: "Validation results",
    context: "A spam filter blocks messages above a chosen score. Each missed spam costs one minute to clear. Each real message blocked by mistake costs ten minutes to recover.",
    evidence: "Same 1,000 messages\n\nCutoff  Missed  Real blocked\n  0.4       10             8\n  0.7       30             2",
    question: "Which cutoff would you test next, and how much time would it save?",
    clue: "Count ten minutes for each blocked real message, then add one minute per missed spam.",
    answer: "Test 0.7. It costs 30 minutes for missed spam and 20 for blocked messages, or 50 minutes total. At 0.4 the total is 90 minutes. That saves 40 minutes on this sample. Confirm the choice once on separate test data before shipping.",
    next: "best_threshold",
    steps: ["precision_recall", "cv_folds", "validate_rows", "calibration_table", "promote_model", "failure_counts"],
  },
  promote: {
    name: "Release a trained model", field: "MLOps", city: 4,
    title: "Replace the spam filter?", source: "Model registry",
    context: "The registry tracks each trained version. Both filters ran on the same unseen messages at the same cutoff. Release only if fewer spam messages get through and no more real messages are blocked.",
    evidence: "              Live  Candidate\nModel version   12         13\nTest data       B7         B7\nSpam missed     30         15\nReal blocked     2          6",
    question: "Which version should serve users, and what evidence supports it?",
    clue: "The release rule has two conditions. Check each one on the same test data.",
    answer: "Keep version 12 live. Version 13 misses 15 fewer spam messages, but it blocks six real messages instead of two. Record both results with the run and data version. Investigate the new errors on development data before another release test.",
    next: "promote_model",
    steps: ["split_by_key", "best_run", "process_new", "change_report", "promote_model", "burn_rate"],
  },
};
const jobDrafts = new Map();
let lastJob = null;
function jobShortcut() {
  return jobDrafts.get(lastJob)?.trim()
    ? `<button class="quick-return" data-resume-job>${ic("briefcase")}<span>Resume task</span></button>`
    : `<button class="quick-return" data-pick-job>${ic("briefcase")}<span>On the job</span></button>`;
}
function pickJob(trigger) {
  const picker = $("jobPicker");
  picker.innerHTML = `<div class="pick-head"><h2 id="jobPickerTitle">What do you want to try?</h2>
    <button class="btn quiet" aria-label="Close tasks">${ic("x")}</button></div>
    <p class="meta">One decision with sample data. Your daily path stays the same.</p>
    ${Object.entries(workCases).map(([id, job]) => `<button class="job-choice" data-job-id="${id}">
      <span>${job.name}<small>${job.field}${jobDrafts.get(id)?.trim() ? " · Draft" : ""}</small></span>${ic("arrowr")}</button>`).join("")}`;
  picker.onclick = e => {
    const button = e.target.closest("button");
    if (!button) return;
    picker.close();
    if (button.dataset.jobId) openJob(button.dataset.jobId);
  };
  trigger.focus({ preventScroll: true });
  picker.showModal();
}
function jobLesson(id, expanded) {
  const lesson = knownLesson(id);
  if (!lesson) return "";
  const section = trackOf[lesson] ? modOf[lesson].title : PHASES[phaseIdx(lesson)].name;
  const label = expanded ? section : "Full lesson";
  const notebook = D.real.lessons[lesson] ? " · Notebook" : "";
  return `<button class="linkbtn job-link" data-open="${esc(lesson)}"><span>${esc(label)}${notebook}</span>${esc(LESSONS[lesson].title)} ${ic("arrowr")}</button>`;
}
function openJob(id) {
  const job = workCases[id];
  if (!job) return;
  lastJob = id;
  if (!$("quickPractice")) openQuick("");
  quickMode = true;
  const panel = $("jobPanel");
  $("quickActivity").hidden = true;
  panel.hidden = false;
  $("quickPractice").setAttribute("aria-labelledby", "jobTitle");
  panel.innerHTML = `<div class="job-head">
      <button class="linkbtn" data-quick="back">${ic("arrowl")} Practice</button>
      <button class="linkbtn" data-pick-job>Browse tasks ${ic("chevron")}</button>
    </div>
    <div class="job-case">
      <div class="quick-view" data-city="${job.city}">
        <div><span class="eyebrow">${PLACES[job.city]} · ${job.field}</span><h1 id="jobTitle" tabindex="-1">${job.title}</h1></div>
      </div>
      <div class="job-body">
        <section><h2>${job.source}</h2><p>${job.context}</p><pre>${esc(job.evidence)}</pre></section>
        <section><h2><label for="jobReason">${job.question}</label></h2>
          <textarea rows="3" id="jobReason" aria-describedby="jobPrivacy" placeholder="Use the evidence to explain your decision."></textarea>
          <small id="jobPrivacy">Self-review only. Your draft stays in this tab.</small>
          <div class="quick-tools"><button class="btn primary" id="jobCompare" disabled>Compare reasoning</button>
          <button class="linkbtn" id="jobClue" aria-expanded="false">Clue</button></div>
          <p id="jobHint" hidden>${job.clue}</p>
          <div id="jobReview" role="status"></div>
          ${jobLesson(job.next, false)}
        </section>
      </div>
      <details class="job-steps"><summary>${job.city === "t" ? "Related platform lessons" : "How this fits the six phases"}</summary>
        ${job.steps.map(step => jobLesson(step, true)).join("")}</details>
    </div>`;
  const field = $("jobReason"), compare = $("jobCompare"), clue = $("jobClue");
  field.value = jobDrafts.get(id) || "";
  compare.disabled = !field.value.trim();
  field.oninput = () => {
    jobDrafts.set(id, field.value);
    compare.disabled = !field.value.trim();
  };
  clue.onclick = () => {
    $("jobHint").hidden = !$("jobHint").hidden;
    clue.setAttribute("aria-expanded", String(!$("jobHint").hidden));
    clue.textContent = $("jobHint").hidden ? "Clue" : "Hide clue";
  };
  compare.onclick = () => {
    $("jobReview").innerHTML = `<b>One way to reason through it</b><p>${job.answer}</p>`;
    $("jobReview").scrollIntoView({ block: "nearest" });
  };
  window.scrollTo(0, 0);
  $("jobTitle").focus({ preventScroll: true });
}
function backToPractice() {
  $("jobPanel").hidden = true;
  $("quickActivity").hidden = false;
  $("quickPractice").setAttribute("aria-labelledby", "quickTitle");
  $("quickTitle").focus({ preventScroll: true });
  window.scrollTo(0, 0);
}
