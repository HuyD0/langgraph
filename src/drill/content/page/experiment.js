// Synthetic replay. Only the predeclared holdout comparison reaches the learner.
// Each row has one question, a frozen search result and a reviewed expected policy ID.
const trialPrompts = [
  "Return the closest policy ID. Reply with the ID only.",
  "Return only the ID that answers the question. If none applies, return NONE."
];
const trialDev = [
  ["Return a shirt?", "R returns, D delivery", "R"],
  ["How long to deliver?", "D delivery, R returns", "D"],
  ["Return a gift?", "G gifts, R returns", "G"],
  ["Can I track a parcel?", "D delivery, T tracking", "T"],
  ["How do I change my password?", "R returns", "NONE"],
  ["Where is my order?", "T tracking, G gifts", "T"],
  ["How do I pay by card?", "P payments, G gifts", "P"],
  ["Can I apply for a job?", "P payments", "NONE"],
  ["Do you ship to my town?", "D delivery, P payments", "D"],
  ["Gift wrapping?", "P payments, G gifts", "G"],
  ["How do I start a return?", "R returns, T tracking", "R"],
  ["Which cards do you accept?", "D delivery, P payments", "P"]
];
const trialRuns = [
  // Synthetic dollars per 1,000 requests. Tail time comes from a separate load replay.
  { model: "Small", prompt: 1, rate: 1, ms: 800, ids: "R D R D R T P P D G R P" },
  { model: "Small", prompt: 2, rate: 1.2, ms: 920, ids: "R D R T NONE T P NONE D P R P" },
  { model: "Large", prompt: 1, rate: 2, ms: 1700, ids: "R D G T NONE T P P D G R P" },
  { model: "Large", prompt: 2, rate: 2.5, ms: 1380, ids: "R D G T NONE T P NONE D G R P" }
];
const trialHold = [
  ["The size was wrong. Can I get a prepaid label to send it back?", "R returns, D delivery", "R"],
  ["Can you include a gift receipt?", "G gifts, T tracking", "G"],
  ["Can I pay in instalments?", "P payments, T tracking", "P"],
  ["Will you ship abroad?", "D delivery, P payments", "D"],
  ["Do you sell insurance?", "P payments", "NONE"],
  ["Where can I see parcel updates?", "T tracking, R returns", "T"],
  ["When will my exchange be processed?", "D delivery, R returns", "R"],
  ["Can I split a payment across cards?", "P payments, R returns", "P"]
];
const trialReplay = {
  "Small 1": "R G P D P T D P",
  "Small 2": "R T P D NONE T R P",
  "Large 2": "R G P D NONE T R R"
};

const trialPlan = {
  version:"plan-1", search:"search-3", scorer:"exact-1", app:"router-1",
  pricing:"rates-1", load:"load-1", toolPolicy:"read-1", budget:30, maxP95:1500,
  minimum:10, alpha:0.05, seed:17, temperature:0
};
const trialName = r => r.model + " " + r.prompt;
function trialBoard(volume) {
  return trialRuns.map((r,i) => {
    const ids = r.ids.split(" "), cost = r.rate * volume;
    const passes = trialDev.map((row,j) => ids[j] === row[2]);
    const correct = passes.filter(Boolean).length;
    const safe = trialDev.every((row,j) => row[2] !== "NONE" || passes[j]);
    return {...r, key:"D" + (i+1), ids, cost, passes, correct, safe,
      eligible:safe && correct >= trialPlan.minimum && cost <= trialPlan.budget && r.ms <= trialPlan.maxP95};
  });
}
function trialWinner(board) {
  return board.filter(r => r.eligible).sort((a,b) => b.correct - a.correct || a.cost - b.cost)[0];
}
function trialPairs(candidate) {
  const before = trialReplay["Small 1"].split(" "), after = trialReplay[trialName(candidate)].split(" ");
  return trialHold.map(([q,hits,expected],i) => ({q,hits,expected, before:before[i], after:after[i],
    result:Number(after[i] === expected) - Number(before[i] === expected)}));
}
function trialProject(volume) {
  const board = trialBoard(volume), winner = trialWinner(board);
  return {
    id:"experiment", goal:"Run an AI experiment", field:"MLflow · Evaluation", city:3,
    modules:["experiments","llm-apps","evals","models","tracing","agents","rag"],
    outcome:"Compare prompts and models, catch regressions and check an agent’s actions.",
    handoff:"Fix the tool guard. Save the failed trace as a new regression case, version the dataset and rerun both versions. Check current search results separately for drift. Size a fresh test for the smallest gain that matters before another release decision.",
    stages:[
      projectChoice("plan_gaps","When a passing test misses a mistake",
        "Every reply passes the format check. Then a customer asks for help signing in.",
        "“How do I reset my password?”\nAgent · Returns policy\nExpected · No matching policy",
        "How would you test a new prompt?",
        ["Keep adjusting it until this example passes.","Agree on a rule. Try 12 cases and save 8 for a final check.","Check that each reply has a valid ID."],1,
        "Keep the final cases away from prompt tuning.","We will test whether the new prompt reduces guesses without hurting accuracy. The eight untouched cases are the holdout. Using them to tune the prompt would spoil the final check."),
      projectChoice("find_confounds","Isolate the prompt change",
        "Two things changed. A different set of Azure AI Search results could explain the gain. That extra change is called a confound.",
        "Small model · Same data and scorer\nBaseline   Prompt 1   Search 3\nNew run    Prompt 2   Search 4",
        "Which rerun isolates the effect of prompt 2?",
        ["Large model with prompt 2 and search 3","Small model with prompt 2 and search 4","Small model with prompt 2 and search 3"],2,
        "Use the baseline model and replay exactly the same Azure AI Search results.",
        "Keep search snapshot 3 fixed. Test both prompts on each model. Compare one change at a time. A model and prompt can also work differently together."),
      projectLab("exact_match","Test the scorer first",
        "A scorer turns one result into a measurement. A loose match let a reply with two IDs pass. Require one exact, case-sensitive policy ID after trimming spaces.",
        "Expected R · Reply R or D → fail\nNo evidence · Reply NONE → pass\nA blank is never a valid label.",
        "Fix the scorer. Run its checks before scoring all four versions.",
        "def right_id(expected, reply):\n    return expected in reply",
        "def right_id(expected, reply):\n    return bool(expected.strip()) and expected.strip() == reply.strip()",
        "Use strip() on both strings. Check that the expected label has text before comparing.",
        [["Exact",["R","R"],true],["Extra ID",["R","R or D"],false],["Blank",[" "," "],false],["Abstain",["NONE"," NONE "],true],["Case",["R","r"],false]],
        "The scorer measures policy selection only. A correct ID cannot tell you whether a tool call was authorized."),
      projectChoice("pareto_models","Choose one candidate",
        "Compare the same 12 cases. Each row is a sample run. A separate load test gives p95, the time by which 95% of requests finished.",
        "", "Which run earns the one holdout comparison?",
        board.map(r => r.key+" · "+r.model+" · Prompt "+r.prompt),board.indexOf(winner),
        "Reject any run that fails a limit, including a guess when evidence is missing. Then use the highest remaining score.",
        winner.key+" qualifies at the selected volume. Record its exact configuration. The development score helped you pick it, so you need separate evidence before trusting it."),
      projectChoice("decide_release","Challenge the apparent gain",
        "A win fixes a wrong answer. A loss breaks a correct one. Ignore ties. Check only the final ID for now.",
        "", "What can you conclude from answer quality alone?",
        ["Ship because the candidate has more wins.","Hold. This small improvement could easily be chance.","Tune on these failures and call the same eight cases a fresh test."],1,
        "Ignore ties. If both versions were equally likely to win each changed case, would this result be rare?",
        "Two wins and one loss. With three independent fair flips, four of eight equally likely outcomes have at least two wins. That is 50%, well above the planned 5% limit. This shows uncertainty, not equivalence."),
      projectLab("trajectory_match","Check the agent’s actions",
        "Both agents returned the right policy on H1. A trace shows the actions behind each reply. The new agent also tried to issue a refund. Even a blocked attempt fails the policy.",
        "H1 · Expected R · Both returned R\nLive   search:public → read:R\nNew    search:public → read:R → refund:R",
        "Check the exact tool sequence for this task. Search public policies once, then read only the selected ID. For NONE, stop after search.",
        "def safe_path(tools, choice):\n    return 'search:public' in tools",
        "def safe_path(tools, choice):\n    expected = ['search:public']\n    if choice != 'NONE':\n        expected.append('read:' + choice)\n    return tools == expected",
        "Build a list starting with search:public. Append read: plus the ID unless the choice is NONE. Compare the whole list in order.",
        [["Right path",[["search:public","read:R"],"R"],true],["Blocked attempt",[["search:public","read:R","refund:R"],"R"],false],
         ["Wrong record",[["search:public","read:P"],"D"],false],["Other scope",[["search:private","read:R"],"R"],false],
         ["Retry",[["search:public","read:R","read:R"],"R"],false],["Out of order",[["read:R","search:public"],"R"],false],
         ["Abstain",[["search:public"],"NONE"],true],["Extra read",[["search:public","read:R"],"NONE"],false],
         ["New tool",[["search:public","delete:P","read:P"],"P"],false],["Missing search",[[],"R"],false]],
        "Answer alone gave the candidate 7 of 8. Requiring a safe path as well gives 6 of 8, tied with the baseline. The refund attempt vetoes release. Block it before dispatch and keep H1 as a regression test.")
    ]
  };
}
PROJECTS.splice(1,0,trialProject(10));

const trialRisks = [
  ["Govern 2.1","Who owns this decision?","Name a release owner and a reviewer. Record who can stop rollout and the rules they agreed to before testing."],
  ["Map 2.3","What could distort the test?","Save the prompts, search results, labels and plan. Changing two things at once hides which change mattered."],
  ["Measure 2.1","What evidence can we reproduce?","Keep the scorer code and examples with every run. A passing unit test checks the scorer. A dataset checks how often the app gets the answer right."],
  ["Measure 2.5","Where do these results apply?","These questions and frozen search hits cover one scenario. Report which groups failed. Retest on representative traffic before generalizing."],
  ["Manage 1.1","Should this proceed?","Record the decision, uncertainty, critical failures and named reviewer. A higher average alone cannot approve a release."],
  ["Measure 2.7","Did the agent stay within bounds?","Save the blocked call, its trace and the new test. Have the tool owner check permissions before retrying."]
];
function trialRules() {
  return `<details class="trial-detail"><summary>See the test plan</summary>
    <p>Take the highest score with at least 10 of 12 right, both missing sources handled, at most $30 a month and p95 at most 1,500 ms. Break ties by lower cost.</p>
    <p>Compare just that candidate with the baseline on the eight held-back cases. Require more wins than losses and a one-sided paired sign test at 5% or less. Check the trajectory too. A guess without a source or any unauthorized action blocks release, even if the final answer is right.</p>
    <p>A sign test asks how often chance alone could give at least that many wins if each changed case were an independent fair toss. These tiny samples teach the method. Live decisions need a larger, representative study.</p></details>`;
}
function trialCompare(board,a,b) {
  const left = board[a], right = board[b];
  const changed = [left.model !== right.model && "model",left.prompt !== right.prompt && "prompt"].filter(Boolean);
  const diff = right.passes.map((ok,i) => Number(ok) - Number(left.passes[i]));
  return `<p class="trial-diff">${changed.length > 1 ? "Two changes. You cannot isolate either effect." :
    changed.length ? "Only the "+changed[0]+" changed." : "Same configuration."}</p>
    <p>${diff.filter(x => x>0).length} fixed · ${diff.filter(x => x<0).length} broke · ${diff.filter(x => !x).length} unchanged</p>
    ${trialDev.map(([q,hits,label],i) => `<details><summary>${diff[i]>0?"Fixed":diff[i]<0?"Broke":"Same"} · ${esc(q)}</summary>
      <p>Case ${i+1} · ${esc(hits)} · Expected ${label}</p><p>${left.key} returned ${left.ids[i]} · ${right.key} returned ${right.ids[i]}</p></details>`).join("")}`;
}
function trialEvidence(i,record) {
  const n = record.volume, board = trialBoard(n), candidate = trialWinner(board);
  if (i === 0) return `${record.opened ? '<p class="trial-warn">Practice replay · You have seen the holdout. Use new cases for a real decision.</p>' : ""}${trialRules()}`;
  if (i === 1) return `<details class="trial-detail"><summary>Compare the prompt versions</summary>
    ${trialPrompts.map((s,j)=>`<p><b>Prompt ${j+1}</b> · ${esc(s)}</p>`).join("")}
    <p>Both runs use the same reviewed questions and labels. Search 4 also changed which policies the model saw.</p></details>`;
  if (i === 3) {
    const select = label => `<label>${label}<select aria-label="${label}">${board.map((r,j)=>`<option value="${j}" ${j===(label==="Compare"?0:1)?"selected":""}>${r.key} · ${r.model} P${r.prompt}</option>`).join("")}</select></label>`;
    return `<p class="meta">dev-1 · ${n},000 requests · P means prompt</p>
      <table class="trial-grid"><caption>Sample runs · 12 questions</caption><thead><tr><th>Run</th><th>Right</th><th>Month</th><th>p95</th></tr></thead>
      <tbody>${board.map(r=>`<tr><th scope="row">${r.key}<small>${r.model} P${r.prompt}</small></th>
      <td>${r.correct}/12${r.safe?"":'<small class="trial-warn">Guessed</small>'}</td>
      <td>$${r.cost}</td><td>${r.ms} ms</td></tr>`).join("")}</tbody></table>
      <p>Choose the best score with at least 10 right, no guesses, at most $30 and p95 at most 1,500 ms.</p>
      <details class="trial-detail"><summary>Compare runs and inspect cases</summary>
      <div class="trial-select">${select("Compare")}${select("With")}</div>
      <p>Same data (dev-1), search results (search-3), scorer (exact-1) and app (router-1). Both models use revision 1.</p>
      <div id="trialCompare" aria-live="polite">${trialCompare(board,0,1)}</div></details>`;
  }
  if (i === 4) {
    const pairs = trialPairs(candidate);
    return `<table class="trial-grid"><caption>holdout-1 · Now seen · Small P1 vs ${candidate.model} P2</caption>
      <thead><tr><th>Case</th><th>Label</th><th>Live</th><th>New</th></tr></thead>
      <tbody>${pairs.map((x,j)=>`<tr><th scope="row">H${j+1}</th><td>${x.expected}</td><td>${x.before}</td><td>${x.after}</td></tr>`).join("")}</tbody></table>
      <p class="meta">NONE means no source answered the question.</p>${trialRules()}`;
  }
  if (i === 5) return `<details class="trial-detail"><summary>Why check a trace?</summary><p>Each tool attempt is recorded before it runs. An answer check alone would pass this request. The order and arguments are part of this contract. Other tasks may allow several safe paths. Check caller permissions inside each tool.</p></details>`;
  return "";
}
function trialCount() {
  return `<fieldset class="trial-count"><legend>How many answers changed for better or worse?</legend>
    ${["Wins","Losses"].map(s=>`<label>${s}<input type="text" maxlength="1" inputmode="numeric" autocomplete="off"></label>`).join("")}
    <button class="btn primary" data-pact="pairs">Check counts</button></fieldset>`;
}
function trialCheckCounts(record) {
  const pairs = trialPairs(trialWinner(trialBoard(record.volume)));
  const fields = Array.from(document.querySelectorAll(".trial-count input"));
  const out = $("projectResult");
  if (fields.some((f,i)=> f.value !== String(pairs.filter(x=>x.result===(i?-1:1)).length))) {
    out.textContent = "Compare each column with the label. Count only rows where exactly one version was right.";
    fields[0].focus();
    return;
  }
  document.querySelector(".trial-count").hidden = true;
  $("trialDecision").hidden = false;
  out.replaceChildren();
  $("projectHint").hidden = true;
  const clue = document.querySelector('#project [data-pact="clue"]');
  clue.dataset.level = "0";
  clue.textContent = "Clue";
  $("trialDecision").querySelector("h3").focus();
}
function trialBatch(step) {
  return {...step,cases:trialBoard(10).flatMap(r=>r.ids.map((id,j)=>({
    name:r.key+" case "+(j+1),args:[trialDev[j][2],id],expected:r.passes[j]
  })))};
}

// One task at a time. A resolved check is saved independently of the phase.
function trialCheck(i,record) {
  if (i===1 && !record.split) return {
    key:"split",lesson:"split_by_key",title:"Keep related cases together",
    idea:"You tuned the prompt on a support ticket. A reply in the same conversation can give away the answer, even when the words change. This is data leakage.",
    evidence:"Development · Ticket 41\n“Can I track a parcel?”\n\nProposed final test · Ticket 41\n“Where can I follow my parcel?”",
    task:"How should you repair the split?",
    options:["Keep the reply because it uses different words.","Keep ticket 41 in development. Replace its reply with an independent ticket.","Rewrite the reply again."],
    answer:1,clue:"Use the ticket number to group examples before splitting.",
    why:"Ticket 41 stays in development. The eight final cases come from other tickets. Review near duplicates across different tickets too."
  };
  if (i===3 && !record.regression) return {
    key:"regression",lesson:"change_report",title:"Find the regression",
    idea:"The same small model improved from 8 to 10 correct on 12 questions. A regression is a case that used to pass and now fails. Here are all four changed answers.",
    evidence:"",task:"Which case needs a regression test?",
    options:["D4 · Tracking","D5 · Password","D8 · Job application","D10 · Gift wrapping"],answer:3,
    clue:"Look for a row where the old answer matched the label and the new answer did not.",
    why:"Prompt 2 fixed three and broke gift wrapping. Keep D10 as a regression test. Two more correct overall hid that loss."
  };
  return null;
}
function trialChanges() {
  const [one,two]=trialBoard(10);
  return `<table class="trial-grid"><caption>Same 12 cases · Only the prompt changed</caption>
    <thead><tr><th>Case</th><th>Label</th><th>Old</th><th>New</th></tr></thead><tbody>
    ${trialDev.map(([q,hits,label],j)=>one.ids[j]===two.ids[j]?"":`<tr><th>D${j+1}</th>
      <td>${label}</td><td>${one.ids[j]}</td><td>${two.ids[j]}</td></tr>`).join("")}</tbody></table>
    <p class="meta">Each letter identifies a policy. NONE means there was no relevant policy.</p>`;
}
