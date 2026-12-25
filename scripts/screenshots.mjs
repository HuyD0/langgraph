// Retake the screen gallery in docs/screens/ from a running drill-server, with the Google Chrome
// already on this computer (headless, through its DevTools protocol). No packages to install.
//
//   DRILL_TRACING=0 DRILL_RETRIEVAL=off DRILL_PORT=8791 DRILL_DATABASE_URL=sqlite:///.drill/screens.db uv run drill-server   # a fresh, throwaway database
//   node scripts/screenshots.mjs http://127.0.0.1:8791          # every shot
//   node scripts/screenshots.mjs http://127.0.0.1:8791 board    # only the shots named *board*
//
// Each shot opens the page at one size and look, runs a few lines of the page's own functions to
// reach a screen (openLesson, setStep, ...), and saves a .webp, after effects have finished.
// Add a shot here and a row in docs/screens/README.md together.

import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { checkChapterReview, compare, reference, report } from "./design-review.mjs";

const BASE = process.argv[2] || "http://127.0.0.1:8791";
const ONLY = process.argv[3] || "";  // retake only the shots whose names contain this, e.g. "board"
const REVIEW = ONLY === "--review";
const OUT = fileURLToPath(new URL("../docs/screens/", import.meta.url));
const CHROME = process.env.CHROME || {
  darwin: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  win32: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
}[process.platform] || "google-chrome";
const PHONE = { width: 375, height: 812, mobile: true };
const DESKTOP = { width: 1366, height: 860, mobile: false };

// A few saved items, so the study list has something to show on a fresh database.
const STUDY = `for (const t of ["A gate is a question that can stop an idea outright.", "terraform plan shows what would change, before anything does.", "The runbook reads the team's YAML."]) await addItem(t, "screens");`;
// Two finished lessons with their first-time marks, so the Notebook's Results tab has rows to show.
const RESULTS = `lp("use_case_score").first = { check: ["sign"], build: ["sign", "sign"], explain: ["sign", "sign"], day: 1, date: dayKey(new Date(Date.now() - 86400000)), streak: 1, gate: false };
  lp("split_requirements").first = { check: ["sign", "knot"], build: ["sign", "knot", "sign"], explain: ["sign", "curtain"], day: 2, date: today(), streak: 2, gate: false };`;

// The leaderboard with example people: your week from two lessons today, and a stand-in for the
// board's rows (the page's own boardApi), so the shots never depend on who else is in the database.
const BOARD = `lp("use_case_score").first = { check: ["sign", "sign", "knot"], build: ["sign", "sign"], explain: ["sign", "sign"], day: 1, date: today() };
  lp("split_requirements").first = { check: ["sign", "knot"], build: ["sign", "knot", "sign"], explain: ["sign", "curtain"], day: 1, date: today() };
  progress.board = { on: true, asked: { [today()]: 3 } };
  const mon = mondayOf(today()), last = addDays(mon, -7), me = boardRow(progress, ALL_LESSONS.filter(isDoneL).length, today());
  const R = (id, name, pts, t, l, trial) => ({ id, name, row: { v: 1, grade: me.grade, week: { week: mon, pts, tally: t, days: 3, asked: 1, spark: 0 },
    last: { week: last, pts: l[0], days: l[1], tally: [l[2], 0, 0], asked: l[3], spark: l[4] }, trial: trial ? { date: today(), marks: trial } : null } });
  const people = [R("p", "Priya Nair", 96, [14, 3, 1], [140, 6, 30, 1, 2], ["sign", "sign", "knot"]), R("s", "Sam Kim", 71, [11, 5, 2], [120, 5, 22, 0, 1], ["sign", "knot", "curtain"]),
    R("j", "Jordan Lee", 40, [8, 2, 3], [90, 4, 12, 2, 0]), R("m", "Mei Tan", 22, [6, 4, 2], [60, 3, 8, 0, 0], ["knot", "sign", "sign"]), R("o", "Omar Diaz", 300, [30, 2, 0], [10, 1, 2, 0, 0])];
  people[4].row.grade = me.grade + 1;
  boardApi = { list: async () => ({ me: "me", rows: [...people, { id: "me", name: "", row: { ...me, last: { ...me.last, asked: 9 } } }] }), save: async () => {}, leave: async () => {} };
  $("boardSetting").hidden = false; await boardRefresh();`;

// name, size, look, then the page script that reaches the screen (it may be async).
const PROJECT_START = `
  const prior = structuredClone(progress);
  const choose = selector => { const b = document.querySelector(selector); if (!b) throw Error(selector); b.click(); };
  choose("[data-projects]");
  if ($("project").hidden || document.querySelectorAll(".project-pick").length !== 8) throw Error("Project list");
  const startModel = () => {
    choose('[data-projects="model"]');
    choose('[data-answer="0"]');
    if (projectBook.model.count) throw Error("Wrong choice accepted");
    choose('[data-answer="1"]'); choose('[data-pact="next"]');
    choose('[data-answer="2"]'); choose('[data-pact="next"]');
    if (projectIndex !== 2 || readProjects().model.count !== 2) throw Error("Resume position");
  };
`;
const EXPERIMENT = PROJECT_START + `
  choose('[data-projects="experiment"]');
  const next = a => { choose('[data-answer="'+a+'"]'); choose('[data-pact="next"]'); };
  const solve = async () => {
    const step=activeProject.stages[projectIndex];
    const b=document.querySelector('[data-pact="run"]');
    await runProjectTests(b,step);
    if ($("projectResult").querySelector("button")) throw Error("Accepted starter");
    $("projectEditor").value=step.solution;
    await runProjectTests(b,step);
    choose('[data-pact="next"]');
  };
  const experimentRuns = async (n=10) => {
    const seen=readProjects().experiment.opened;
    next(1);
    choose('[data-answer="0"]');
    if (readProjects().experiment.split) throw Error("Leak accepted");
    next(1);
    if (!readProjects().experiment.split) throw Error("Split missing");
    next(2);
    await solve();
    if (!$("projectContent").innerText.includes("regression")) throw Error("Check regression");
    choose('[data-answer="3"]');
    choose('[data-volume="'+n+'"]');
    if (projectIndex!==3 || document.querySelector(".trial-count") || readProjects().experiment.opened !== seen) throw Error("Holdout leaked");
    if (activeProject.stages[3].answer !== (n === 10 ? 3 : 1)) throw Error("Candidate selection");
  };
`;
const weekIntro = `
  Deck.byId.path.beats.forEach((_, i) => { Deck.state.learned["path." + i] = true; });
  document.querySelector('[data-ck="skip"]').click();`;
const applyingUndo = 'await Deck.test.still("undo", 2, .58, 2.4);';
const weekRecap = `
  for (const id of ["failed","manual","undo","rename"]) {
    Deck.byId[id].beats.forEach((_, i) => { Deck.state.learned[id + "." + i] = true; });
  }
  await Deck.test.still("rename", 3, 1, 2.4);`;

const SHOTS = [
  ["project-experiment-phone-dusk", PHONE, "dusk", EXPERIMENT + `
    choose("#project [data-trust]");
    if ($("projectRisk").hidden) throw Error("Missing NIST explanation");
    at(".project-route");
  `],
  ["project-experiment-desktop-light", DESKTOP, "light", EXPERIMENT + `
    await experimentRuns();
    choose(".trial-detail summary");
    const other=document.querySelectorAll(".trial-select select")[1];
    other.value="3";other.dispatchEvent(new Event("change"));
    if (!$("trialCompare").innerText.includes("Two changes")) throw Error("Confounded comparison");
    at(".project-body");
  `],
  ["project-experiment-phone-light", PHONE, "light", EXPERIMENT + `
    await experimentRuns(20);next(1);
    choose('[data-pact="pairs"]');
    if (!$("trialDecision").hidden || !readProjects().experiment.opened) throw Error("Unscored pairs");
    at(".project-body");
  `],
  ["project-experiment-desktop-dusk", DESKTOP, "dusk", EXPERIMENT + `
    await experimentRuns();next(3);
    const counts = document.querySelectorAll(".trial-count input");
    counts[0].value="2";counts[1].value="1";choose('[data-pact="pairs"]');
    if ($("trialDecision").hidden) throw Error("Pair counts not checked");
    next(1); await solve();
    if (!$("projectExport").value.includes("mlflow.genai.evaluate")) throw Error("Missing evaluation");
    choose('[data-pact="restart"]');
    if (!readProjects().experiment.opened || !$("projectContent").innerText.includes("seen the holdout")) throw Error("Reused holdout");
    await experimentRuns(20);next(1);
    const updated = document.querySelectorAll(".trial-count input");
    updated[0].value="2";updated[1].value="1";choose('[data-pact="pairs"]');next(1);
  `],
  ["project-list-desktop-dusk", DESKTOP, "dusk", PROJECT_START],
  ["project-list-phone-light", PHONE, "light", PROJECT_START],
  ["project-train-desktop-light", DESKTOP, "light", PROJECT_START + `
    startModel(); await runProjectTests(document.querySelector('[data-pact="run"]'),activeProject.stages[2]);
    if (!$("projectResult").textContent.includes("1 of 3")) throw Error("Starter should fail");
  `],
  ["project-search-desktop-dusk", DESKTOP, "dusk", PROJECT_START + `
    choose('[data-projects="rag"]'); choose('[data-answer="1"]'); choose('[data-pact="next"]');
    choose('.project-shelf [data-open]'); if ($("lesson").hidden || cur.id !== "pick_search_service") throw Error("Related lesson");
    $("backPath").click(); if ($("project").hidden || projectIndex !== 1) throw Error("Back to project");
  `],
  ["project-goal-phone-dusk", PHONE, "dusk", PROJECT_START + `
    choose('[data-projects="facts"]');
  `],
  ["project-code-phone-light", PHONE, "light", PROJECT_START + `
    startModel();
    for (const i of [2,3]) {
      $("projectEditor").value = activeProject.stages[i].solution;
      $("projectEditor").dispatchEvent(new Event("input"));
      await runProjectTests(document.querySelector('[data-pact="run"]'),activeProject.stages[i]);
      if (readProjects().model.count !== i+1) throw Error("Test result");
      if (i === 2) choose('[data-pact="next"]');
    }
    if (!$("projectResult").textContent.includes("6 tests passed")) throw Error("Regression checks");
    at("#projectEditor");
  `],
  ["project-finish-desktop-dusk", DESKTOP, "dusk", PROJECT_START + `
    startModel();
    for (let i = 2; i < 6; i++) {
      const step = activeProject.stages[i];
      if (step.fn) {
        $("projectEditor").value = step.solution;
        await runProjectTests(document.querySelector('[data-pact="run"]'),step);
      } else choose('[data-answer="' + step.answer + '"]');
      choose('[data-pact="next"]');
    }
    if (!$("projectExport").value.includes("mlflow.log_metric") || JSON.stringify(progress) !== JSON.stringify(prior)) throw Error("Project handoff or lesson drift");
  `],
  ...[["desktop", DESKTOP], ["phone", PHONE]].flatMap(([device, size]) => ["dusk", "light"].map(look => ["quick-" + device + "-" + look, size, look, `
      goHome();
      const guide = document.querySelector("#home .wl-guide");
      if (!guide.open) guide.querySelector("summary").click();
      document.querySelector("#home .wl-card[data-quick-open]").click();
      if (!$("quickPractice")) throw Error("The Quick practice card should open a short task.");
    `])),
  ["quick-code-desktop-light", DESKTOP, "light", `
    document.querySelector('[data-quick="code"]').click();
    await testQuickCode(document.querySelector('[data-quick="test"]'));
    if (!$("quickTests").textContent.includes("2 of 4")) throw Error("Starter should miss two cases");
    if (practiceIds(progress).length) throw Error("Failing tests saved an example");`],
  ["quick-code-phone-dusk", PHONE, "dusk", `
    document.querySelector('[data-topic="1"]').click();
    document.querySelector('[data-quick="code"]').click();
    $("quickEditor").value = quickLabs[1].solution;
    $("quickEditor").dispatchEvent(new Event("input"));
    await testQuickCode(document.querySelector('[data-quick="test"]'));
    if (!practiceIds(progress).includes("code1")) throw Error("Passing code missing from Notebook");
    at("#quickEditor");`],
  ["quick-release-desktop-dusk", DESKTOP, "dusk", `
    document.querySelector('[data-quick="job"]').click();
    if (!$("jobCompare").disabled || $("jobReview").textContent) throw Error("Expected an independent decision");
    $("jobClue").click();
    if ($("jobHint").hidden || $("jobReview").textContent) throw Error("Clue should not reveal the answer");`],
  ["quick-cutoff-phone-light", PHONE, "light", `
    document.querySelector('[data-quick="job"]').click();
    document.querySelector('[data-pick-job]').click();
    document.querySelector('[data-job-id="cutoff"]').click();
    if (!document.querySelector('#jobPanel [data-open="best_threshold"]')) throw Error("Missing threshold lesson");
    $("jobReason").value = "Test 0.7 to save 40 minutes.";
    $("jobReason").dispatchEvent(new Event("input"));
    $("jobCompare").click();
    if (!$("jobReview").textContent.includes("40 minutes") || JSON.stringify(progress).includes("save 40"))
      throw Error("Review missing, or private draft copied to progress");
    // Follow the real lesson route and return without losing the decision or seeding the gallery.
    const prior = structuredClone(progress);
    document.querySelector('#jobPanel [data-open="best_threshold"]').click();
    if (cur?.id !== "best_threshold") throw Error("Wrong lesson");
    $("backPath").click();
    document.querySelector('[data-resume-job]').click();
    if (!$("jobReason").value.includes("save 40")) throw Error("Lost the decision");
    progress = prior;
    $("jobCompare").click();
    window.scrollTo(0,0);`],
  ["quick-pick-phone-dusk", PHONE, "dusk", `
    document.querySelector('[data-quick="job"]').click();
    document.querySelector('[data-pick-job]').click();
    if (!$("jobPicker").open) throw Error("Browse tasks should open");`],
  ["quick-reply-phone-dusk", PHONE, "dusk", `
    document.querySelector('[data-fact="0"]').click();
    if (!$("quickFeedback").textContent.includes("matches")) throw Error("A matching fact should be explained");
    const clue = document.querySelector('[data-quick="clue"]');
    clue.click();
    if (document.querySelector('[data-quick="fix"]')) throw Error("Clue gave away the answer");
    clue.click();
    document.querySelector('[data-quick="fix"]').click();
    if (!$("quickWork").querySelector(".quick-thread")) throw Error("Correction did not trace the fact");
    await syncing;`],
  ["quick-invite-desktop-dusk", DESKTOP, "dusk", `
    document.querySelector('[data-topic="1"]').click();
    document.querySelector('[data-venue="1"]').click();
    document.querySelector('[data-quick="write"]').click();
    if (!$("quickMessage").innerText.includes("library")) throw Error("Missing place");
    document.querySelector('.quick-draft summary').click();
    await syncing;`],
  ["quick-timer-phone-light", PHONE, "light", `
    document.querySelector('[data-topic="2"]').click();
    const forward = document.querySelector('[data-minutes="5"]');
    forward.click(); forward.click();
    if (!$("quickFeedback").innerText.includes("5 minutes")) throw Error("Wrong savings");
    await syncing;`],
  ["quick-notes-phone-dusk", PHONE, "dusk", `
    progress.examples = ["reply0", "invite1", "timer"];
    openNotebook("results"); document.querySelector('#quickNotes summary').click();`],
  ["home-phone-dusk", PHONE, "dusk", `goHome();`],
  ["home-desktop-dusk", DESKTOP, "dusk", `goHome();`],
  ["home-phone-light", PHONE, "light", `goHome();`],
  ["home-desktop-light", DESKTOP, "light", `goHome();`],
  ["home-platform-phone-dusk", PHONE, "dusk", `progress.focus = "platform"; goHome();`],
  ["home-platform-desktop-light", DESKTOP, "light", `progress.focus = "platform"; goHome();`],
  // Today's lesson finished: the welcome turns to first light and offers the next lesson.
  ...[["desktop", DESKTOP], ["phone", PHONE]].map(([device, size]) => ["home-done-" + device + "-dusk", size, "dusk", `
    progress.focus = "ai"; Object.assign(lp("use_case_score"), { opened: true, step: 3, done: true, first: { date: today(), day: 1 } }); progress.days = [today()]; goHome();
    if (document.querySelector("#home .wl-say h1").textContent !== "Done for today." || document.querySelectorAll("#home .wl-route .stepbtn.done").length !== 4) throw Error("Done for today");`]),
  ["switch-path-phone-light", PHONE, "light", `progress.focus = "both"; goHome(); document.querySelector("[data-change-path]").click();`],
  ["first-lesson-phone-dusk", PHONE, "dusk", `progress.focus = "both"; goHome();`],
  // The resume fixture has a tutor regardless of the local model service.
  ["resume-phone-dusk", PHONE, "dusk", `aiOff = false; progress.focus = "ai"; progress.current = "use_case_score";
    const lesson = LESSONS[progress.current], original = lesson.title;
    lesson.title = '<em>Sample & "text"</em>'; lp(progress.current).step = 1; goHome();
    const title = document.querySelector("#home .wl-lesson");
    if (title.childElementCount || title.textContent !== lesson.title || document.querySelector("#home .hello [data-open]").dataset.open !== progress.current)
      throw Error("Resume must display the literal title and open the saved lesson");
    lesson.title = original; goHome();`],
  ["resume-desktop-light", DESKTOP, "light", `aiOff = false; progress.focus = "ai"; progress.current = "use_case_score"; lp(progress.current).step = 1; goHome();`],
  ["phase-room-phone-dusk", PHONE, "dusk", `progress.focus = "ai"; goHome("ai"); at(".map-head");`],
  ["track-phone-dusk", PHONE, "dusk", `progress.focus = "ai"; goHome("platform"); at(".map-head");`],
  ["track-desktop-light", DESKTOP, "light", `progress.focus = "ai"; goHome("platform"); at(".map-head");`],
  // Sample the same instant of the opening animation, then test the live controls.
  ["deck-desktop-dusk", DESKTOP, "dusk", 'await Deck.test.still("mission", 0);', "deck.html?from=drill"],
  ["deck-phone-dusk", PHONE, "dusk", 'await Deck.test.still("mission", 0);', "deck.html?from=drill"],
  ...[["desktop", DESKTOP], ["phone", PHONE]].map(([device, size]) => [
    "chapters-" + device + "-dusk", size, "dusk", `
      for (const id of ["path", "failed", "manual"]) {
        Deck.byId[id].beats.forEach((_, i) => { Deck.state.learned[id + "." + i] = true; });
      }
      Deck.chapters.shiftDone();
      document.querySelector("#map").click();
      const map = document.querySelector("#chapters[open]");
      if (!map || map.scrollWidth > map.clientWidth || !map.querySelector('[data-stop="undo.2"]') ||
          !map.querySelector('[data-stop="rename.3"]') || !map.querySelector('[data-part="path"].done'))
        throw Error("Missing chapter progress or session choices");
      for (const el of map.querySelectorAll("button,summary")) {
        const r = el.getBoundingClientRect();
        if (r.height && (r.height < 44 || r.width < 44 || r.left < 0 || r.right > innerWidth))
          throw Error("Chapter control size: " + el.innerText);
      }`, "deck.html?from=drill&still=undo.0"
  ]),
  ...["brief", "predict", "verify"].flatMap(step => [["desktop", DESKTOP], ["phone", PHONE]].map(([device, size]) => [
    "friday-" + step + "-" + device + "-dusk", size, "dusk", `
      const tap = selector => document.querySelector(selector).click();
      const act = action => tap('#friday [data-action="' + action + '"]');
      tap("#map");
      tap('#chapters [data-route="friday"]');
      if ("${step}" !== "brief") {
        act("log"); act("call"); act("wait"); act("film"); tap("#skip-film");
        act("git");
      }
      if ("${step}" === "verify") {
        act("timer"); act("merge"); act("send"); act("live"); act("send-live");
        act("b"); act("operator"); act("run"); act("plan");
      }
      if (document.querySelector("#friday").dataset.scene !== "${step}") throw Error("Wrong Friday scene");
    `, "deck.html?from=drill&still=undo.0"
  ])),
  ...["intro","yard","lookup","preview","review","idle","dawn"].flatMap(stop => [["desktop",DESKTOP],["phone",PHONE]].map(([device,size]) => [
    "train-" + stop + "-" + device + "-dusk", size, "dusk", `
      const save = "deck.first-train.v1";
      if ("${stop}" === "intro") localStorage.removeItem(save);
      else if ("${stop}" === "lookup") localStorage.setItem(save, JSON.stringify({
        at:"lookup", field:"sizeKey", repo:"runbook", timer:10, copy:true,
        sizeKey:"auto_stop_mins", timeKey:"auto_stop_mins"
      }));
      else if (["review","dawn"].includes("${stop}")) localStorage.setItem(save, JSON.stringify({
        at:"${stop}"==="dawn"?"update":"review", copy:true, timer:10, repairing:"${stop}"==="review", cleared:"${stop}"==="dawn"
      }));
      else localStorage.setItem(save, JSON.stringify({at:"${stop}", copy:"${stop}"==="idle", long:false,
        timer:"${stop}"==="yard"?20:10, timeKey:"${stop}"==="yard"?"auto_stop_min":"auto_stop_mins"}));
      document.querySelector('#card [data-act="chapters"]').click();
      document.querySelector('#chapters [data-route="first-train"]').click();
      const game = document.querySelector("#first-train[open]");
      if ("${stop}" === "dawn") game.querySelector('[data-play="depart"]').click();
      if (game?.dataset.stop !== "${stop}") throw Error("Missing First Train stage");
      if ("${stop}" === "idle") game.querySelector(".idle-play").click();
      localStorage.removeItem(save);
    `, "deck.html?from=drill"
  ])),
  ...["fault","rename"].flatMap(phase => [["desktop",DESKTOP],["phone",PHONE]].map(([device,size]) => [
    "watch-" + phase + "-" + device + "-dusk", size, "dusk", `
      const save = "deck.night-watch.v1";
      localStorage.removeItem(save);
      if ("${phase}" === "rename")
        localStorage.setItem(save, JSON.stringify({phase:"rename",at:"run",dial:5,scanned:true,audit:2}));
      document.querySelector('#card [data-act="chapters"]').click();
      document.querySelector('#chapters [data-part="trouble"]').click();
      document.querySelector('#chapters [data-route="night-watch"]').click();
      const game = document.querySelector("#night-watch[open]");
      if (game?.dataset.scene !== "${phase}") throw Error("Missing Night Watch incident");
      localStorage.removeItem(save);
    `, "deck.html?from=drill"
  ])),
  ["chapter-open-desktop-dusk", DESKTOP, "dusk", "", "deck.html?from=drill&still=path.0"],
  ["chapter-open-phone-dusk", PHONE, "dusk", "", "deck.html?from=drill&still=path.0"],
  ["chapter-week-desktop-dusk", DESKTOP, "dusk", weekIntro, "deck.html?from=drill&still=trouble.0"],
  ["chapter-week-phone-dusk", PHONE, "dusk", weekIntro, "deck.html?from=drill&still=trouble.0"],
  ["chapter-retry-desktop-dusk", DESKTOP, "dusk", "", "deck.html?from=drill&still=failed.1"],
  ["chapter-retry-phone-dusk", PHONE, "dusk", "", "deck.html?from=drill&still=failed.1"],
  ["chapter-undo-desktop-dusk", DESKTOP, "dusk", applyingUndo, "deck.html?from=drill&still=undo.2"],
  ["chapter-undo-phone-dusk", PHONE, "dusk", applyingUndo, "deck.html?from=drill&still=undo.2"],
  ["chapter-recap-desktop-dusk", DESKTOP, "dusk", weekRecap, "deck.html?from=drill&still=rename.3"],
  ["chapter-recap-phone-dusk", PHONE, "dusk", weekRecap, "deck.html?from=drill&still=rename.3"],
  ...["guide","hall","file","signal","verify","dawn"].flatMap((stop,n) => [["desktop",DESKTOP],["phone",PHONE]].map(([device,size]) => [
    "night-" + stop + "-" + device + "-dusk", size, "dusk", `
      sessionStorage.removeItem("deck.shift.v1");
      // An earlier scene in this disposable profile may already have completed practice.
      (document.querySelector('#card [data-act="shift-again"]') || document.querySelector('#card [data-act="start"]')).click();
      const shift = document.querySelector("#night[open]");
      const pick = act => shift.querySelector('[data-shift="' + act + '"]').click();
      const path = [["next"],["short","find"],["propose","fix","next"],["pause","merge","notyet","apply","verify"],["next"]];
      for (const action of path.slice(0,${n}).flat()) pick(action);
      if (shift.dataset.stop !== "${n}") throw Error("Shift stopped at " + shift.dataset.stop);
      sessionStorage.removeItem("deck.shift.v1");`, "deck.html?from=drill"
  ])),
  ["walk-dispatch-desktop-dusk", DESKTOP, "dusk", "", "deck.html?from=drill&still=path.1"],
  ["walk-dispatch-phone-dusk", PHONE, "dusk", "", "deck.html?from=drill&still=path.1"],
  ["walk-dispatch-file-desktop-dusk", DESKTOP, "dusk", "", "deck.html?from=drill&still=path.4&doit=wait"],
  ["walk-dispatch-file-phone-dusk", PHONE, "dusk", "", "deck.html?from=drill&still=path.4&doit=wait"],
  ["walk-dispatch-engine-desktop-dusk", DESKTOP, "dusk", "", "deck.html?from=drill&still=path.14"],
  ["walk-dispatch-engine-phone-dusk", PHONE, "dusk", "", "deck.html?from=drill&still=path.14"],
  ["walk-junction-desktop-dusk", DESKTOP, "dusk", "", "deck.html?from=drill&still=trouble.0"],
  ["walk-junction-phone-dusk", PHONE, "dusk", "", "deck.html?from=drill&still=trouble.0"],
  ["walk-drift-desktop-dusk", DESKTOP, "dusk", "", "deck.html?from=drill&still=manual.1"],
  ["walk-drift-phone-dusk", PHONE, "dusk", "", "deck.html?from=drill&still=manual.1"],
  ["walk-ticket-desktop-dusk", DESKTOP, "dusk", "", "deck.html?from=drill&still=ticket.0"],
  ["walk-ticket-phone-dusk", PHONE, "dusk", "", "deck.html?from=drill&still=ticket.0"],
  ["walk-sunrise-desktop-dusk", DESKTOP, "dusk", "", "deck.html?from=drill&still=end.0"],
  ["walk-sunrise-phone-dusk", PHONE, "dusk", "", "deck.html?from=drill&still=end.0"],
  ["final-check-desktop-dusk", DESKTOP, "dusk", "", "deck.html?from=drill&still=end.0&check=open"],
  ["final-check-phone-dusk", PHONE, "dusk", "", "deck.html?from=drill&still=end.0&check=open"],
  ["review-desktop-dusk", DESKTOP, "dusk", "", "deck.html?from=drill&still=trouble.0&check=open"],
  ["review-phone-dusk", PHONE, "dusk", "", "deck.html?from=drill&still=trouble.0&check=open"],
  ["review-plan-desktop-dusk", DESKTOP, "dusk", "", "deck.html?from=drill&mode=hard&still=trouble.0&check=open"],
  ["review-plan-phone-dusk", PHONE, "dusk", "", "deck.html?from=drill&mode=hard&still=trouble.0&check=open"],
  ["tour-desktop-dusk", DESKTOP, "dusk", `goHome(); document.querySelector("[data-tour]").click();`],
  ["tour-phone-dusk", PHONE, "dusk", `goHome(); openCityTour(2);`],
  ["tour-desktop-light", DESKTOP, "light", `goHome(); openCityTour(5);`],
  ["tour-phone-light", PHONE, "light", `goHome("platform"); document.querySelector("[data-tour]").click();`],
  ["platform-desktop-dusk", DESKTOP, "dusk", `progress.focus = "platform"; goHome(); at(".map-head");`],
  ["evaluate-desktop-dusk", DESKTOP, "dusk", `progress.focus = "ai"; goHome(); document.querySelector('[data-phase="3"]').click(); at(".map-head");`],
  ["design-phone-light", PHONE, "light", `progress.focus = "ai"; goHome("ai"); document.querySelector('[data-phase="1"]').click(); at(".map-head");`],
  ["build-map-desktop-light", DESKTOP, "light", `progress.focus = "ai"; goHome(); document.querySelector('[data-phase="2"]').click(); at(".map-head");`],
  ["ship-desktop-dusk", DESKTOP, "dusk", `progress.focus = "ai"; goHome(); document.querySelector('[data-phase="4"]').click(); at(".map-head");`],
  ["monitor-phone-dusk", PHONE, "dusk", `progress.focus = "ai"; goHome("ai"); document.querySelector('[data-phase="5"]').click(); at(".map-head");`],
  ["lesson-learn-phone-dusk", PHONE, "dusk", `openLesson("use_case_score", 0);`],
  ["lesson-learn-desktop-light", DESKTOP, "light", `openLesson("use_case_score", 0);`],
  ["lesson-platform-desktop-dusk", DESKTOP, "dusk", `openLesson("field_status", 0);`],
  ["lesson-platform-phone-light", PHONE, "light", `openLesson("field_status", 0);`],
  ["learn-stops-phone-dusk", PHONE, "dusk", `openLesson("field_status", 0); at(".terms");`],
  ["learn-cards-phone-dusk", PHONE, "dusk", `openLesson("well_architected", 0); at(".pcard:nth-of-type(3)");`],
  ["learn-cards-phone-light", PHONE, "light", `openLesson("split_requirements", 0); at(".pcard:nth-of-type(2)");`],
  ["learn-terms-phone-dusk", PHONE, "dusk", `openLesson("team_roles", 0); at(".pcard:nth-of-type(3)");`],
  ["learn-terms-phone-light", PHONE, "light", `openLesson("fit_for_purpose", 0); at(".pcard:nth-of-type(1)");`],
  ["trust-mark-phone-dusk", PHONE, "dusk", `openLesson("redact_pii", 0); document.querySelector(".trustmark").click(); at(".trustpop");`],
  ["diagram-phone-light", PHONE, "light", `openLesson("slowest_chain", 0); at(".dgfig"); document.querySelectorAll(".grow, .pop, .late").forEach(e => e.getAnimations().forEach(a => a.finish()));`],
  ["callback-phone-dusk", PHONE, "dusk", `lp("well_architected").done = true; openLesson("backoff_delays", 0); document.querySelector(".cbmark").click(); at(".cbmark");`],
  ["look-again-phone-light", PHONE, "light", `lp("well_architected").done = true; openLesson("backoff_delays", 0); [...document.querySelectorAll("[data-again]")].find(b => !/Reliability/.test(b.textContent)).click(); at("#againCard");`],
  ["lesson-check-phone-dusk", PHONE, "dusk", `delete lp("split_requirements").checks; lp("split_requirements").checked = null; openLesson("split_requirements", 1);
     document.querySelector("#aheadNote [data-aheadok]")?.click(); checkPick(LESSONS.split_requirements.check[2]); checkNext(); checkPick(2); checkHelp(); at("#paneText .q");`],
  ["build-code-desktop-dusk", DESKTOP, "dusk", `openLesson("chunk_text", 2);`],
  ["explain-gaps-phone-dusk", PHONE, "dusk", `lp("runs_after").filled = 0; openLesson("runs_after", 3);
     [...document.querySelectorAll(".clzchip")].find(b => b.textContent === "it uses").click();
     document.querySelector("[data-clz-help]").click(); at(".cloze");`],
  ["explain-done-phone-light", PHONE, "light", `lp("runs_after").filled = 2; openLesson("runs_after", 3); at(".cloze");`],
  ["done-screen-phone-dusk", PHONE, "dusk", `
     const answer = '<em>My answer & "notes"</em>', lesson = lp("field_status"), previous = lesson.said;
     lesson.said = answer;
     showDone("field_status", null, false);
     const quote = document.querySelector("#done .keyidea p");
     if (quote.childElementCount || quote.textContent !== answer || document.querySelector("#done [data-build]")?.dataset.build !== "field_status")
       throw Error("Completion must show a literal reflection and offer the skipped exercise");
     lesson.said = previous;
     progress.solved.field_status = true; lp("field_status").filled = 3;
     lp("field_status").first = { check: ["sign"], build: ["sign", "knot", "sign"], explain: ["sign", "sign", "curtain"] };
     openLesson("field_status", 3); goNext();
     const dots = [...document.querySelectorAll("#week i")];
     if (dots.length !== 7 || dots.some(dot => dot.getBoundingClientRect().width < 7.5)) throw Error("The week's seven dots must stay whole beside the coach's button");`],
  // The coach outside a lesson (page/coach.js): his drawer with an answer written ahead, and the two lines he may say first.
  ["coach-drawer-desktop-dusk", DESKTOP, "dusk", `progress.focus = "ai"; lp("use_case_score").opened = true; lp("use_case_score").step = 2; goHome();
     sample = async () => ({ text: "" });  // a tutor model is running here, so the box for a typed question shows
     coachButton().click(); document.querySelector('[data-coach-ask="1"]').click();
     if (document.activeElement.id !== "coachClose" || !document.querySelector("#coachAnswer [data-coach-fb]")) throw Error("The coach's drawer must take focus and show its answer");`],
  ["coach-drawer-phone-light", PHONE, "light", `progress.focus = "ai"; goHome("ai"); sample = null;  // no tutor model: the note shows in place of the box
     coachButton().click(); document.querySelector('[data-coach-ask="0"]').click();`],
  ["coach-back-desktop-light", DESKTOP, "light", `progress.focus = "ai"; lp("use_case_score").opened = true; lp("use_case_score").step = 2;
     progress.days = [dayKey(new Date(Date.now() - 6 * 86400000))]; progress.coach = { mute: false, quiet: 0 }; goHome();
     coachSpoke = false; store.remove("drill-coach");  // a new visit on this device: he has said nothing yet today
     if (!coachSpeak("back") || !$("coachSay").classList.contains("under-bar")) throw Error("After six days away the coach says one line, under the top bar");
     const line = $("coachSay").getBoundingClientRect();
     for (const el of document.querySelectorAll("#home a, #home button")) { const r = el.getBoundingClientRect(); if (r.width && r.left < line.right && line.left < r.right && r.top < line.bottom && line.top < r.bottom) throw Error("The coach's line lies over " + el.textContent.trim()); }`],
  ["coach-clue-phone-dusk", PHONE, "dusk", `progress.coach = { mute: false, quiet: 0 }; delete lp("use_case_score").checks; lp("use_case_score").checked = null; coachSpoke = false; store.remove("drill-coach");
     openLesson("use_case_score", 1);
     for (let n = 0; n < 2; n++) { [...document.querySelectorAll("#paneText .opt:not([disabled])")].find(o => +o.dataset.opt !== LESSONS.use_case_score.check[2]).click(); await new Promise(r => setTimeout(r, 400)); }
     if ($("coachSay").hidden || !$("coachSay").classList.contains("in-lesson")) throw Error("The second wrong answer brings the coach's line");`],
  // An honoured guest (page/guest.js): a made-up person, told to the page the way the server would tell it. Their own
  // lines are given so the picture does not change with the day, and the arrival is skipped so nothing is mid-flight.
  ["guest-welcome-desktop-dusk", DESKTOP, "dusk", `progress.focus = "ai"; lp("use_case_score").opened = true; lp("use_case_score").step = 3; progress.days = [today()];
     store.remove("drill-guest"); guestArrived = true;
     guestArrive({ name: "Avery", style: "hearts", gift: "cheesecake", lines: [{ offer: "I saved you the last slice. I had to fight for it, and I never lose.", greeting: "For you, Avery.", warm: "Eat first. Your lesson will wait for you." }] });
     goHome();
     const plate = document.querySelector(".gs-plate").getBoundingClientRect(), hits = r => r.width && r.left < plate.right && plate.left < r.right && r.top < plate.bottom && plate.top < r.bottom;
     for (const el of document.querySelectorAll(".wl-say > *")) { const words = document.createRange(); words.selectNodeContents(el); if (hits(el.matches("button") ? el.getBoundingClientRect() : words.getBoundingClientRect())) throw Error("The plate lies over " + el.textContent.trim()); }
     if (hits(document.querySelector(".wl-blink").getBoundingClientRect())) throw Error("The plate lies over the hero's face");
     if (document.querySelectorAll("#home .btn.primary").length !== 1) throw Error("Home keeps one primary button");`],
  ["guest-welcome-phone-light", PHONE, "light", `progress.focus = "ai"; lp("use_case_score").opened = true; lp("use_case_score").step = 3; progress.days = [today()];
     store.remove("drill-guest"); guestArrived = true;
     guestArrive({ name: "Avery", style: "hearts", gift: "cheesecake", lines: [{ offer: "I saved you the last slice. I had to fight for it, and I never lose.", greeting: "For you, Avery.", warm: "Eat first. Your lesson will wait for you." }] });
     goHome();
     const plate = document.querySelector(".gs-plate").getBoundingClientRect(), hits = r => r.width && r.left < plate.right && plate.left < r.right && r.top < plate.bottom && plate.top < r.bottom;
     for (const el of document.querySelectorAll(".wl-say > *")) { const words = document.createRange(); words.selectNodeContents(el); if (hits(el.matches("button") ? el.getBoundingClientRect() : words.getBoundingClientRect())) throw Error("The plate lies over " + el.textContent.trim()); }
     if (document.documentElement.scrollWidth > innerWidth) throw Error("Home must not scroll sideways");`],
  ["sticker-phone-light", PHONE, "light", `progress.solved.field_status = true; lp("field_status").filled = 3;
     openLesson("field_status", 3); goNext(); at(".newstk");`],
  ["walkthrough-phone-dusk", PHONE, "dusk", `openLesson("read_a_run", 0); at(".walk figure:nth-of-type(2)");`],
  ["practice-phone-dusk", PHONE, "dusk", `openLesson("folder_access", 2); at(".shead");`],
  ["practice-clue-phone-light", PHONE, "light", `openLesson("folder_access", 2); qfHelp(); at(".qfbox .q");`],
  ["study-row-phone-dusk", PHONE, "dusk", `${STUDY} goHome(); at(".resume-nav");`],
  ["study-list-phone-dusk", PHONE, "dusk", `${STUDY} goHome(); openPocket();`],
  ["search-landing-phone-dusk", PHONE, "dusk", `goHome(); openSearch();`],
  ["search-phone-dusk", PHONE, "dusk", `goHome(); openSearch(); $("searchIn").value = "leakage"; renderSearch();`],
  ["search-empty-phone-dusk", PHONE, "dusk", `goHome(); openSearch(); $("searchIn").value = "zzzz"; renderSearch();
    if (!document.querySelector("#search .emptycard")) throw Error("Missing empty search card");`],
  ["study-empty-desktop-light", DESKTOP, "light", `goHome(); studyItems = []; openPocket();  // earlier shots saved items: empty the list for this picture only
    if (!document.querySelector(".emptycard")) throw Error("Missing empty study list card");`],
  ["notebook-results-phone-dusk", PHONE, "dusk", `${RESULTS} openNotebook("results");`],
  ["notebook-settings-phone-light", PHONE, "light", `openNotebook("settings");`],
  ["board-invite-phone-dusk", PHONE, "dusk", `progress.board = {}; boardApi = { list: async () => ({ me: "me", rows: [] }), save: async () => {}, leave: async () => {} };
     boardShared = true; $("boardSetting").hidden = false; await boardRefresh(); goHome(); at(".lb-home");`],
  ["board-home-phone-dusk", PHONE, "dusk", `${BOARD} goHome(); at(".lb-home");`],
  ["board-phone-dusk", PHONE, "dusk", `${BOARD} openBoard();`],
  ["board-seals-phone-light", PHONE, "light", `${BOARD} openBoard(); at(".seal-grid");`],
  ["board-desktop-dusk", DESKTOP, "dusk", `${BOARD} openBoard();`],
  ["board-big-phone-dusk", PHONE, "dusk", `${BOARD} const big = Array.from({ length: 60 }, (_, i) => R("x" + i, "Learner " + (i + 1), 200 - i * 3, [9, 2, 1], [0, 0, 0, 0, 0]));
     const list = boardApi.list; boardApi.list = async () => { const got = await list(); return { ...got, rows: [...got.rows, ...big] }; };
     await boardRefresh(); openBoard();`],
  ["trial-phone-dusk", PHONE, "dusk", `${BOARD} openBoard(); document.querySelector("[data-trial-start]").click();
     document.querySelectorAll("[data-trial-opt]")[0].click(); document.querySelector("[data-trial-help]")?.click(); at("#trialBox");`],
  // The first lesson's story: the map, once it has turned and the four ideas are on it.
  ["lesson-story-desktop-dusk", DESKTOP, "dusk", `openLesson("use_case_score", 0); storyState("use_case_score").at = 6; storyDraw("use_case_score", true); storyPick(1);
     for (let n = 0; n < 60 && document.querySelector(".story-once"); n++) await new Promise(r => setTimeout(r, 100));
     if (document.querySelector(".story-once") || document.querySelectorAll(".story-corners .story-tag").length !== 4) throw Error("The map must come back flat with its four ideas");`],
  // Last, because it finishes the first lesson: the hotel window that lesson lights.
  ["done-street-phone-dusk", PHONE, "dusk", `progress.solved.use_case_score = true; lp("use_case_score").filled = 3;
     lp("use_case_score").first = { check: ["sign"], build: ["sign", "knot", "sign"], explain: ["sign", "sign", "curtain"] };
     openLesson("use_case_score", 3); goNext();
     if (!document.querySelector("#done .st-view .st-win.st-w1.st-new.st-lit")) throw Error("The first lesson's window must be lit");`],
];

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function main() {
  if (REVIEW && !["127.0.0.1", "localhost", "[::1]"].includes(new URL(BASE).hostname))
    throw new Error("Compare reference images only against a local preview.");
  mkdirSync(OUT, { recursive: true });
  const profile = mkdtempSync(join(tmpdir(), "drill-shots-"));
  // Use Chrome's private DevTools pipe. Reference images stay in this process and its child.
  const chrome = spawn(CHROME, ["--headless=new", "--remote-debugging-pipe", `--user-data-dir=${profile}`,
    "--hide-scrollbars", "--force-color-profile=srgb", "about:blank"],
    { stdio: ["ignore", "ignore", "ignore", "pipe", "pipe"] });
  const gone = new Promise(resolve => chrome.once("close", resolve));
  try {
    const [, , , input, output] = chrome.stdio, waiting = new Map(), events = [];
    let id = 0, sessionId, buffer = "", failure;
    const fail = error => {
      failure = error;
      for (const request of waiting.values()) request.reject(error);
      waiting.clear();
    };
    chrome.once("error", fail);
    input.on("error", fail);
    output.on("error", fail);
    output.once("end", () => fail(new Error("Chrome closed its debug pipe. Check CHROME.")));
    // A chunk may contain several NUL-delimited messages or part of a screenshot.
    output.setEncoding("utf8").on("data", chunk => {
      const messages = (buffer + chunk).split("\0");
      buffer = messages.pop();
      for (const message of messages) {
        const d = JSON.parse(message);
        const request = waiting.get(d.id);
        if (!request) {
          if (d.sessionId === sessionId && d.method === "Page.loadEventFired") events.push(d);
          continue;
        }
        waiting.delete(d.id);
        if (d.error) request.reject(new Error(`${request.method}: ${d.error.message}`));
        else request.resolve(d.result);
      }
    });
    const send = (method, params = {}) => new Promise((ok, bad) => {
      if (failure) return bad(failure);
      waiting.set(++id, { method, resolve: ok, reject: bad });
      input.write(JSON.stringify({ id, method, params, sessionId }) + "\0");
    });
    const { targetId } = await send("Target.createTarget", { url: "about:blank" });
    ({ sessionId } = await send("Target.attachToTarget", { targetId, flatten: true }));
    await send("Page.enable");
    for (const [name, size, look, script, path] of SHOTS.filter(([n]) => REVIEW ? reference.has(n) : n.includes(ONLY))) {
      await send("Emulation.setDeviceMetricsOverride", { ...size, deviceScaleFactor: 2 });
      // The look is read from storage before the page draws. Motion always plays, so shots wait it out.
      await send("Page.addScriptToEvaluateOnNewDocument", { source: `try { localStorage.setItem("drill-theme", "${look}"); } catch {}` });
      events.length = 0;
      await send("Page.navigate", { url: path ? new URL(path, BASE).href : BASE });
      for (let i = 0; i < 100 && !events.some(e => e.method === "Page.loadEventFired"); i++) await sleep(100);
      await sleep(900);  // boot: progress and data
      const page = `(async () => { const at = sel => { const el = document.querySelector(sel); if (el) { el.scrollIntoView({ block: "start" }); if (sel !== ".map-head") scrollBy(0, -70); } };
        ${name.startsWith("quick-") || name.startsWith("project-") ? "progressDoc = null;" : ""}
        ${name.startsWith("quick-") ? 'openQuick("");' : ""}
        ${script}
        ${name.startsWith("project-") ? "store.remove(projectKey); progress = prior; saveLocal();" : ""}
        ${name.startsWith("quick-") ? "delete progress.examples; saveLocal();" : ""} })()`;
      const r = await send("Runtime.evaluate", { expression: page, awaitPromise: true });
      if (r.exceptionDetails) throw new Error(`${name}: ${r.exceptionDetails.exception?.description || r.exceptionDetails.text}`);
      await sleep(1800);  // the longest effect (finishing a lesson) is 1.6 s
      if (path) {
        let ready = '!!document.querySelector("#card.k-mission .cd-btns .primary")';
        if (name.startsWith("chapters-")) {
          ready = '!!document.querySelector("#chapters[open] .route-go") && !Deck.test.state().errors.length';
        } else if (name.startsWith("friday-")) {
          ready = '!!document.querySelector("#friday-shift[open] .desk") && !Deck.test.state().errors.length';
        } else if (name.startsWith("watch-")) {
          ready = '!!document.querySelector("#night-watch[open] .port") && !Deck.test.state().errors.length';
        } else if (/^train-(intro|yard|lookup|preview|review|dawn)-/.test(name)) {
          ready = '!!document.querySelector("#first-train[open] .commands button") && Deck.world.ok && !Deck.test.state().errors.length';
        } else if (name.startsWith("train-")) {
          ready = '!!document.querySelector("#first-train[open] .courier") && Deck.world.ok && !Deck.test.state().errors.length';
        } else if (name.startsWith("chapter-")) {
          const selector = name.includes("-open-") ? ".chapter-stops li" :
            name.includes("-week-") ? ".cd-lastch.earned + .cd-title" :
            name.includes("-recap-") ? ".week-result.earned" : "#journey.recovery .run-evidence";
          ready = 'Deck.world.ok && !Deck.test.state().errors.length && !!document.querySelector(' + JSON.stringify(selector) + ')';
        } else if (name.startsWith("night-")) {
          ready = '!!document.querySelector("#night[open] .view:not([hidden])") && Deck.shift.active && Deck.world.ok';
        } else if (name.startsWith("walk-")) {
          const scene = new URL(path, BASE).searchParams.get("still").split(".")[0];
          ready = 'window.Deck?.test.state().webgl && Deck.current().id === ' + JSON.stringify(scene);
        } else if (name.startsWith("final-check-")) {
          ready = '!!document.querySelector("#card.k-final .cd-review .ck-q")';
        } else if (name.startsWith("review-")) {
          ready = '!!document.querySelector("#card.k-chapter .cd-review .ck-q") && !document.querySelector("#card .cd-youll, #card .cd-done")';
        }
        if (!(await send("Runtime.evaluate", { expression: ready })).result.value)
          throw new Error(name + " did not open the platform tour");
      }
      const width = await send("Runtime.evaluate", { expression: "document.documentElement.scrollWidth" });
      if (width.result.value > size.width) throw new Error(`${name} needs ${width.result.value}px at ${size.width}px`);
      const { data } = await send("Page.captureScreenshot", { format: "webp", quality: 82 });
      if (REVIEW) {
        if (name.startsWith("deck-")) await send("Runtime.evaluate", { expression: "Deck.test.live()" });
        await compare(send, OUT, name, data);
        if (name.startsWith("review-")) {
          // Exercise the hit target in the rendered review, including any overlays.
          const point = await send("Runtime.evaluate", {
            expression: `(() => {
              const b = document.querySelector("#returnCourse").getBoundingClientRect();
              return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
            })()`, returnByValue: true
          });
          for (const type of ["mousePressed", "mouseReleased"])
            await send("Input.dispatchMouseEvent", { type, ...point.result.value, button: "left", clickCount: 1 });
          const home = '!!document.querySelector("#homeBtn") && !document.querySelector("#returnCourse")';
          for (let i = 0; i < 100; i++) {
            if ((await send("Runtime.evaluate", { expression: home })).result.value) break;
            if (i === 99) throw Error(name + " could not return to Daily Drill");
            await sleep(100);
          }
        }
        continue;
      }
      writeFileSync(join(OUT, `${name}.webp`), Buffer.from(data, "base64"));
      console.log(`saved docs/screens/${name}.webp`);
    }
    if (REVIEW) {
      report();
      await send("Page.addScriptToEvaluateOnNewDocument", { source: 'localStorage.removeItem("deck.check");' });
      for (const size of [DESKTOP, PHONE]) for (const mode of ["normal", "hard"]) {
        const label = "Chapter review · " + size.width + "px · " + mode;
        await send("Emulation.setDeviceMetricsOverride", { ...size, deviceScaleFactor: 2 });
        const url = new URL("deck.html?from=drill&mode=" + mode + "#trouble", BASE);
        await send("Page.navigate", { url: url.href });
        const ready = 'location.href === ' + JSON.stringify(url.href) + ' && !!document.querySelector(".cd-review .ck-q")';
        for (let i = 0; i < 150; i++) {
          if ((await send("Runtime.evaluate", { expression: ready })).result.value) break;
          await sleep(100);
        }
        const r = await send("Runtime.evaluate", { expression: "(" + checkChapterReview + ")()", awaitPromise: true });
        if (r.exceptionDetails) throw new Error(label + " " + r.exceptionDetails.exception?.description);
        console.log(label + " passed");
      }
    }
  } finally {
    chrome.kill();
    await gone;  // Chrome writes to its profile until it exits
    try { rmSync(profile, { recursive: true, force: true }); } catch {}
  }
}

main().catch(e => { console.error(e.message); process.exit(1); });
