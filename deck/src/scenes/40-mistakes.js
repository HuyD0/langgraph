// 40-mistakes.js: Chapter 3, goal 3: your week on call, three mistakes and a failed run, each looked at by its layer (D125; trouble.0 to rename.3: D131 adds Friday's look back).
// Words: ROUND8-OVERVIEW.md section 8, exactly (Version 11). Pictures: design/ROUND8-VISUAL.md section 3.
(() => {
  const U = Deck.util, PL = Deck.place;
  const camAt = PL.camAt, PH = PL.phonePose, PHS = PL.phonePoseAt;
  const CAM = (look, d, el, az, phone, fog) => ({ pos: camAt(look, d, el, az), look, fov: 34, fog: fog || [34, 136], phone });
  const MAP = { config: 1, wrapper: 1, admin: 1, code: 1, module: 1 };
  const MADE = { exist: 1, record: 1, state: "running" };
  const CAMS = {
    // trouble.0: wide, the creature and both warehouses to the right of the centred card; a phone: the
    // creature, both threads and both units above the sheet
    creatureCard: CAM([-5.8, 0.8, 1.6], 21, 26, 0, PHS([0.4, 0.4, 2.6], 22, 34, -24, -190)),
    // (deck 7 round 2: a phone holds the service pile and both warehouses below the screen, where the plan's
    // dots and the tags land; the runbook repo and the creature on it stay at the left edge)
    // (deck 7 round 3: looking down more steeply, so both warehouses end clear of the narration)
    mergeRun: CAM([-4.0, -0.3, 2.6], 21, 32, -8, PHS([-3.4, 0.4, 1.4], 32, 52, -10, 20)),
    // merge.0: previewDesk's wide pose; (deck 7 round 3) a phone holds the runbook repo, the service stack
    // and your empty desk, so "no run started" lands on the stack the viewer may have picked
    // (D171) wide: previewDesk's pose looking 1.6 further left, so with the stack's settings on the screen (the side
    // column) your desk and the creature on the runbook repo stand clear of the question's choices on a tablet
    codeMerge: CAM([-6.0, 0.5, 2.0], 25.5, 34, -4, PHS([-7.2, 0.3, 0.6], 25, 40, -6, 50)),
    // manual.0 (deck 7 round 3: a phone pulled back so dev-data-science' thread is in the frame: dashed amber
    // where it drifted, beside dev-shared's solid one)
    night: CAM([4.6, 1.0, -0.3], 14, 20, -8, PHS([3.6, 0.6, 0.2], 15, 28, -10, 40)),
    catch: CAM([-2.2, 0.2, 2.6], 20.8, 21, -10, PH([-0.4, 1.0, 0.4], 24, 28, -38)),
    // rename.0, rename.1: the service pile, two bays, dev-data-science' front left whole (the stall)
    // (deck 7: a phone holds dev-data-science higher, clear of the narration, so what Confirm would do shows)
    stall: CAM([-4.4, 0.3, 2.4], 25, 22, 8, PHS([3.2, 0.6, -0.4], 15, 28, -16, 10)),
    renameFrom: CAM([-7.0, 0.6, 0.8], 15, 32, -8, PH([-7.6, 0.6, 0.2], 24, 46, 62)),
    // (review S10) a phone: path.8's pose, the config repo at the bottom and dev-data-science at the top
    fix: CAM([-3.0, 0.2, 2.0], 22, 20, -14, PHS([-3.5, 0.4, 0.4], 56, 66, -112, -40)),
  };
  // (D53, draft D) the cutscenes' own poses: trouble.0's slow push; manual.0 pushed in on the click,
  // closer still on the creature and the red counter for the freeze; rename.1's push on Discard
  // (trouble.0 wide: the card stands at the left now, so the push leans toward the creature in the open right half)
  CAMS.creatureCardIn = CAM([-3.8, 0.6, 2.4], 19.5, 26, 0, PL.closer(CAMS.creatureCard, 1, 0.92).phone);
  // (wide: not so close that the counter's leader lands it on the warehouse; a phone: only a little in,
  // so the drift's amber dashes beside the warehouse stay above the bottom bar)
  CAMS.nightClose = PL.closer(CAMS.night, 0.92, 0.93);
  CAMS.nightHit = PL.closer(CAMS.night, 0.84, 0.88);
  // (rename.1 wide: the push leans toward dev-data-science, at the right of the stall pose)
  CAMS.stallIn = CAM([-0.2, 0.4, 1.0], 19.5, 22, 8, PL.closer(CAMS.stall, 1, 0.86).phone);
  // undo.1: the config repo with your merged pull request on it, and the warehouse it changed
  CAMS.undoRepo = CAMS.fix;
  // the warehouses file as it stood while your 5 minutes was live (one number differs from today's file)
  const STOP5 = "example/gotchas/stop-5/config-repo/environments/dev/platform-team/warehouses.yml";
  let SCR = null;
  // a move's pointer and tap (ROUND8-V7-PLAN 2.5)
  const point = (o, s, AT, target, after) => {
    const did = o.didIt();
    if (did === "you") o.screen.pointer(s.p < AT ? target + ">" : null, U.seq(s.p, 0.02, AT - 0.04));
    else o.screen.pointer(s.p < AT ? target + ">" : target, U.seq(s.p, 0.02, AT - 0.04), U.seq(after, 0, 0.06));
  };

  Deck.place.stop({
    id: "trouble",
    station: "trouble",
    stationName: "Your week on call",
    title: "Your week on call",
    cams: CAMS,
    beats: [
      {
        // (D125) three mistakes and one skill, and one way to look at each: "Where is the problem?"
        words: "Chapter 2: your week on call, and where each problem is.",
        mood: "review",
        cam: "creatureCardIn", // (D53) where its cutscene comes to rest
        zone: false,
        dur: 6,
        // (D53) a title card: bars throughout, one slow push as the creature walks in
        cine: { keys: [[0, "creatureCard"], [1, "creatureCardIn"]], bars: [0, 1] },
        card: {
          kind: "chapter",
          goal: 2,
          title: "When a plan surprises you",
          // (D131) what the last chapter did, one line, above the title; the main quest ends there
          recap: "your entry became the warehouse `dev-data-science`.",
          lookIntro: "Try one last question about your first warehouse. Skip takes you to chapter 2.",
          // (D132) the quest done, the card says what follows and why: a label, quieter than a ticket's blue
          // (the week on call is no ticket); "Each problem", since the label now stands between the title and it
          quest: "Next: your week on call.",
          // (D135) three mistakes and one skill, said as they are: a mistake costs money or harms a
          // warehouse and the creature marks it; the failed run (merge.3) does neither (it stopped while
          // planning, and no creature stands on it), and what it teaches is reading its log. It said "Each
          // problem costs money ... A red creature marks it", of all four
          // (D137) "can": Monday's merge cost nothing yet (a later run could carry it unread); and every
          // "it" names its thing (D113: "learn to prevent it" stood after "a failed run's log"). "Its fix"
          // is Friday's word ("four problems, four fixes")
          youll: "Your team now looks after that warehouse. This week a run fails, someone changes a setting by clicking, one of your own changes must be undone, and a rename would delete the warehouse.",
        },
        check: ["C1.9"],
        checkHard: ["H38"],
        ticket: "looking back on your first entry.",
        lookBack: true,
      },
    ],
    update(s, o) {
      o.units.analytics.set(MADE);
      o.units.shared.set({ state: "running" });
      o.focus("all");
      o.subject([]);
      o.tie("shared", 1).tie("analytics", 1);
      o.creature.on([-1.6, 0.02, 4.4]).enter(U.seq(s.p, 0.1, 0.5));
    },
  });

  Deck.place.stop({
    id: "failed",
    station: "failed",
    stationName: "A failed run",
    title: "A failed run",
    zone: "spacelift",
    model: [{ at: 1, lamp: 1 }],
    cams: CAMS,
    beats: [
      // (D74) a run that fails. (D125) rebuilt, on the owner's question at version 44 ("What is this
      // trying to teach?": three orders, no reason, no log, every line a fragment): an event first (your
      // pull request's run fails, on its day, for a reason on the screen: the module's rule refusing 0,
      // content/captured-r8/plan-refused-zero.txt), one point in the caption, the log itself, and your
      // tap on the line that says what to fix. What to do is the next step
      {
        check: ["H31"], ticket: "A rule in the log",
        words: "Monday: your pull request's run fails.",
        objective: "Find the line in the log that says what to fix",
        map: ["go service", "ping none"],
        // (D154) said as far as it is true of a failed run: its log says where it stopped and the error that
        // stopped it, but not every error says what to fix (this one does: the narration and the move)
        caption: "When a run fails, its log says where it stopped and why.",
        // (D138) 5, not 10: the entry already says 10, so 10 would not stop it sooner
        // (D171) who wants it sooner and why, in the first sentence, all a phone shows before More (STORY rule 16)
        note: "To save money, the data scientist asks for `dev-data-science` to stop sooner; you type `auto_stop_mins: 0` where you meant 5. The run stopped while planning, so nothing changed. The lines under `Error:` name the rule and what to fix.",
        mood: "spacelift",
        cam: "mergeRun",
        zone: "spacelift",
        dur: 12,
        layer: "module",
        capFirst: true, // (D126) the point stays on screen while the move waits
        term: [{
          word: "log",
          means: "a run's own record of each step. Read it for where it stopped, the lines under `Error:` and whose file they name, and what finished before it",
        }, {
          word: "rule",
          means: "a check written in the code: it stops the plan, with its own message, when a value is outside what is allowed, like 0 where 1 to 120 is allowed",
        }],
        doit: {
          at: 0.3,
          target: "log-fix",
          say: "Your move: tap what to fix",
          done: "\u2713 That line is the rule: auto stop must be from 1 to 120.",
        },
      },
      // (D125) what to do after the failed run, once the learner has found the error line: a numbered
      // card, each line a full sentence, and the two facts a failed apply adds
      {
        check: ["C3.7"], ticket: "A failed run",
        words: "So you fix the entry, and a new run starts.",
        objective: "Watch: what to do after a failed run",
        map: ["go config", "go service", "ping none"],
        caption: "The failed plan changed nothing, and the stack is not blocked.",
        note: "Had the run failed while applying, what it had already made would stay. This time the checks pass. Until a teammate reviews the change and confirms its run, the warehouse still stops after 10 minutes.",
        mood: "spacelift",
        cam: "mergeRun",
        zone: "spacelift",
        dur: 13,
        layer: "module",
        prevent: "Look up the rule for a value before you write it in an entry.",
      },
    ],
    update(s, o) {
      SCR = Deck.screens;
      const p = s.p;
      o.units.analytics.set(MADE);
      o.units.shared.set({ state: "running" });
      if (s.beat === 0) {
        // (D125) your pull request's run, Failed while planning, and its log: the capture's lines, never
        // retyped (plan-refused-zero.txt 2, 9-10 as one row and 12-13: the error, the message, the module's rule
        // and its file; a phone line 13 alone. D126: no "on main.tf", which the ladder gives the runbook code)
        const AT = 0.3, after = U.seq(p, AT, 1), did = o.didIt();
        o.focus({ github: 0.6, spacelift: 1, databricks: 0.8 }).desks("spacelift");
        o.subject(["stack.service"]);
        o.dev.pose(after > 0 ? "typing" : "reading").you(1);
        o.label("service", "your run · Failed");
        o.screen.show(SCR.run({ kind: "Proposed run", title: "Stop dev-data-science sooner", by: "your pull request", state: "Failed", head: { by: false, pill: true }, buttons: null,
          plan: { source: "plan-refused-zero", lines: [[2, 2], [9, 10], [12, 13]], phone: [[2, 2], [9, 10], [13, 13]], join: [[9, 10]], hot: did ? 9 : undefined, band: "plain", ids: { 9: "log-fix" } },
          phone: ["head", "plan"] })).from("dev");
        point(o, s, AT, "log-fix", after);
        return;
      }
      if (s.beat === 1) {
        // (D125) what to do, after the learner found the error line: one numbered card, full sentences
        o.focus({ github: 0.8, spacelift: 1, databricks: 0.8 }).desks("spacelift");
        o.subject(["repo.config", "stack.service"]);
        o.dev.pose("typing").you(1);
        o.label("service", p < 0.5 ? "your run · Failed" : "a new run");
        const n = p < 0.08 ? 0 : p < 0.36 ? 1 : p < 0.64 ? 2 : 3;
        o.screen.show(SCR.card({ title: "after a failed run: what to do", tag: "an illustration", n, hot: p >= 0.86 ? 2 : undefined,
          rows: o.isPhone() ? [
            { name: "1 · Write the 5 you meant.", t: "The rule allows 1 to 120.", id: "row-fix" },
            { name: "2 · Push the fix to your branch.", t: "A new run starts by itself.", id: "row-again" },
            { name: "3 · Read the new plan.", t: "It changes auto stop to 5.", id: "row-plan" },
          ] : [
            { name: "1 · Write the 5 you meant in your entry.", t: "Put `auto_stop_mins: 5` where the 0 is; the __DECK_REPO_MODULE_TITLE__'s rule allows 1 to 120.", id: "row-fix" },
            { name: "2 · Push the fix to your branch.", t: "A new run starts by itself; the failed run does not block it.", id: "row-again" },
            { name: "3 · Read the new plan.", t: "It changes one setting on `dev-data-science`: auto stop to 5. The warehouse stays.", id: "row-plan" },
          ],
          titlePhone: "a failed run: what to do" })).from(null);
        return;
      }
    },
  });

  Deck.place.stop({
    id: "manual",
    station: "manual",
    stationName: "Drift",
    title: "Drift",
    zone: "databricks",
    model: [{ at: 1, lamp: 2 }],
    cams: CAMS,
    beats: [
      {
        words: "Tuesday: someone turns off auto stop in the Databricks UI.",
        objective: "Watch: a change made outside the files",
        map: ["go none", "ping analytics"], // the minimap (34-map.js, D54)
        layer: "state",
        // (D138) Monday's pull request asks for 5 and is not merged yet: the file on `main` still says 10
        note: "The Databricks UI is its web pages, where people change settings by clicking. This click changed no file: the file still says to stop after 10 idle minutes. So the warehouse has drifted, and it runs all night.",
        mood: "night",
        cam: "night",
        zone: "databricks",
        dur: 12,
        // (D53) held wide on the click and through the snap (the thread turns to amber dashes, the frame's
        // edges warm amber, the creature climbs on: the camera holds while it plays); then a push-in; a
        // snap closer on the creature and the counter, and the freeze-frame lands as the counter turns red
        // (17:10, when auto stop would have stopped it); then back out for the night
        cine: { keys: [[0, "night"], [0.36, "night"], [0.5, "nightClose", "push"], [0.56, "nightClose"], [0.6, "nightHit", "snap"], [0.7, "nightHit"], [0.88, "night"]], bars: [0.16, 0.94], freeze: [0.6, 0.7], hits: [[0.25, "warn"]] },
        term: {
          word: "drift",
          means: "when what's really there no longer matches the files and the record, usually after a UI click. Spacelift's drift detection checks on a schedule",
          see: "start-drift", // (D160) a link to the codex's "How Spacelift runs your change", at this row
        },
      },
      {
        // (D97) the owner's stacks have drift detection on: it is what finds the drift here
        words: "Drift detection catches the UI change.",
        objective: "Find the drifted line in its plan",
        map: ["plan analytics~drift:analytics", "ping none"], // the minimap (34-map.js, D54)
        layer: "state",
        // (D131) Monday's side quest pays off: the tag puts the warehouse in the cost report by name
        // (D132) a verb for each figure: the report shows what was billed; $24.50 is what auto stop would
        // have cost (09:00 to 17:10, FACTS-R8 8.5.5), which no report shows
        // (D171) whose tag: Monday's side quest ("By its tag" pointed at nothing unless you recalled it); the figure as it was
        // (find) that line now closes the step (find.note), once the setting is put back
        // (D94) the ⊕ line is gone (it lay on the developer once the step holds for the move): its fact is here
        // (D171) which stack, in the first sentence a phone shows, and 10 of what: the file's
        // (D172) the first sentence, all a phone shows before More, in one row: at 390x690 its two rows lay on the move's
        // chip. Which stack it planned is the second sentence's
        note: "Overnight, drift detection found that the real warehouse no longer matches the files. A teammate then started this run to see what would change. Terraform's record is from the last run, so the click did not change it.",
        // (find) the learner finds the line, then decides (43-find.js). Every line that can be tapped has a true answer
        find: {
          lines: ["change-autostop", "plan-kind", "plan-id", "plan-name", "summary", "confirm", "discard"],
          over: "Idle time before the warehouse stops",
          task: "How long can the real warehouse sit idle now? **Tap the plan line that shows it.**",
          clue: "Look for an arrow between two values. The left one is there now. The right one is what the run would put there.",
          // [what this line does tell you, where to look instead]. Hard says only the first
          miss: {
            "plan-kind": ["That tells you what kind of thing would change: a SQL warehouse.", "Find the setting that would change."],
            "plan-id": ["That is the warehouse's id, and it stays the same.", "Find the setting that would change."],
            "plan-name": ["That tells you which warehouse this is.", "Find the setting that would change."],
            summary: ["That tells you how many things would change.", "Now find the setting that would change."],
            confirm: ["Check exactly what the run will do before anyone confirms it."],
            discard: ["Discard would throw this plan away before you know what it found.", "Find the setting that would change first."],
          },
          found: "Auto stop is at 0 now, and 0 means off. The file still says 10. A difference like this is called **drift**.",
          ask: "Someone changed this by clicking in Databricks. What do you do first?",
          choices: ["Ask who changed it, and why", "Confirm the run"],
          notYet: "Not yet. Confirming would turn auto stop back on, but someone may have turned it off for a good reason. What would you do before that?",
          reply: ["Databricks keeps an **audit log**, a record of who changed what. You find the person and ask why.", "It was a mistake. Please put it back."],
          asked: "Now the run can go ahead. Another teammate confirms it, so a second person has checked the plan.",
          go: "Let a teammate confirm",
          applying: "Another teammate checked the plan and confirmed the run. The run is putting the 10 back.",
          done: "The setting is back. The warehouse stops after 10 idle minutes again.",
          check: "If a change is wanted, make it in the file. Otherwise, the next confirmed run puts the file's setting back.",
          // what the learner did, never more: 43-find.js ending() picks one
          end: {
            own: "You found the drift, and you asked before anyone confirmed.",
            glowed: "You asked before anyone confirmed. Next time, look for the arrow to find the line.",
            confirmed: "You got there. Next time, ask who made the change before you confirm the run.",
            lineShown: "The line was shown for you. You chose to ask who changed it.",
            askShown: "You found the line. The question was answered for you.",
            shown: "Shown for you: find the line, ask who changed it, then a teammate confirms.",
            kept: "You found the line, and you asked who changed it.",
            recap: "In this step: find the line, ask who changed it, then a teammate confirms.",
          },
          note: "Left on for 24 hours, the warehouse cost $72.00; with auto stop on, it would have cost $24.50. If someone started a new plan now, it would say \u201cNo changes\u201d.",
        },
        term: [{
          word: "unexpected lines",
          means: "plan lines you didn't cause, such as a change made in the UI, or merged code that no run has applied yet. Find the cause before anyone confirms",
        }, {
          word: "owner",
          means: "whoever caused a plan line. The audit log shows who clicked in the UI, a repo's history who merged, and the stack's runs whose run never finished",
        }],
        mood: "crosswind",
        cam: "catch",
        zone: "spacelift",
        dur: 10,
        // (D94) spot it: the learner finds the drifted line in the plan before anything is said about it
        doit: {
          at: 0.15,
          target: "change-autostop",
          say: "Your move: tap the line that drifted",
          done: "✓ That line puts the file's 10 back.",
        },
      },
    ],
    update(s, o) {
      SCR = Deck.screens;
      const p = s.p;
      o.units.shared.set({ state: "running" });
      if (s.beat === 0) {
        o.focus({ databricks: 1, azure: 0.6 });
        o.subject(["unit.analytics"]);
        // 09:14: the box is ticked; a pointer unticks it and saves (the click itself); then the creature
        const off = p >= 0.13, saved = p >= 0.24;
        o.creature.on("analytics").enter(U.seq(p, 0.24, 0.36));
        o.tie("shared", 1).tie("analytics", 1, { unit: U.seq(p, 0.24, 0.32) });
        const h = U.lerp(9.25, 27, U.seq(p, 0.3, 0.95));
        const rec = o.tl.week3.atClock(Deck.cost.clock(h), h >= 24 ? 1 : 0);
        // (deck 7 round 2) the disagreement named on the warehouse itself, on a phone too, where the thread is off the frame
        o.units.analytics.set(Object.assign({}, MADE, rec.unit)).name(saved ? "dev-data-science · drifted from its file" : "Running");
        // (D53) the freeze-frame's vignette and impact lines centre on the creature and the counter above it
        if (o.raw.units.analytics) Deck.cine.focus(o.raw.units.analytics.group.parent, o.raw.units.analytics.at("top"));
        o.cost.analytics(rec, o.costSay(o.tl.week3, rec));
        o.light("deepnight", U.seq(p, 0.55, 0.95));
        const wed = p >= 0.6;
        o.screen.show(SCR.warehouse({ name: "dev-data-science", state: "running", autoStop: { on: !off, mins: 10 }, mistake: saved || undefined, save: saved ? "Saved" : p >= 0.21 ? "pressed" : "Save",
          say: "No queries since 17:00.", sayWait: !wed, clock: wed ? "Wed 03:00" : "Tue 09:14" })).from(null);
        if (!saved) o.screen.pointer(off ? "save" : "autostop", off ? U.seq(p, 0.14, 0.2) : U.seq(p, 0.02, 0.09), off ? U.seq(p, 0.2, 0.23) : U.seq(p, 0.09, 0.12), off ? "autostop" : undefined);
        return;
      }
      o.focus({ spacelift: 1, databricks: 1, azure: 0.6 }).desks("spacelift");
      o.subject(["unit.analytics", "stack.service", "plug"]);
      // Wed 08:50 ($71.50, red) until the apply lands, then 10 idle minutes back: Stopped at 09:00 ($72.00)
      const now = Deck.find.phase(), over = now === "done", going = now === "applying", seen = now !== "before";
      const h = U.lerp(8 + 50 / 60, 9.02, U.seq(p, 0.66, 0.95));
      // the run's clock goes with the cost: it says 09:00 when the warehouse stops
      const late = over ? Math.min(60, Math.floor(h * 60 + 0.01) - 8 * 60) : 50, clock = late === 60 ? "Wed 09:00" : "Wed 08:" + late;
      const rec = o.tl.week3.atClock(Deck.cost.clock(h), 1);
      const word = { running: "Running", stopping: "Stopping", stopped: "Stopped" }[rec.unit && rec.unit.state] || "Running";
      o.units.analytics.set(Object.assign({}, MADE, rec.unit)).name(word);
      o.cost.analytics(rec, o.costSay(o.tl.week3, rec));
      const fix = U.seq(p, 0.3, 0.62);
      const wr = U.seq(p, 0.3, 0.62);
      if (wr > 0 && wr < 1) o.change.write("plug.service", "bay.analytics", wr);
      o.tie("shared", 1).tie("analytics", 1, { unit: 1 - fix });
      o.plan(U.seq(p, 0.02, 0.14), [["shared", "same"], ["analytics", "differs"]], { change: ["analytics"] });
      // (D87) the plan found it: an amber line from the changed warehouse back along the route to the
      // service stack (look again), and the warehouse's card says what changed, until the apply
      const back = 1 - U.seq(p, 0.5, 0.62);
      o.driftLine("analytics", U.seq(p, 0.3, 0.46), back);
      // (D88) a phone shows no card (it would hide the warehouse; the run's screen and the amber line
      // say it); a wide screen hangs it below and to the right, so the cost chip stays above the unit
      o.callout("unit.analytics", o.isPhone() ? 0 : U.seq(p, 0.3, 0.4) * back, { lines: ["changed in the UI: auto stop off", "the file still says 10 idle minutes"], below: true, offset: [140, 80] });
      // (D88) the 3D run matches the screen: Unconfirmed (the gate amber) until Confirm, applying while
      // the write rides, then Finished (at rest). The teammate started this run, so no line runs from
      // their monitor: its Confirm is the screen's (you, not the author)
      o.runStage(over ? 0 : going ? 3 : 2, { mateLine: false });
      o.creature.on("analytics").leave(U.seq(p, 0.7, 0.8));
      o.repo("config", 0.3);
      o.screen.show(SCR.run({ title: "", by: "triggered by a teammate", state: over ? "Finished" : going ? "Applying" : "Unconfirmed", clock, head: { by: false, pill: true },
        // Confirm is drawn plain: neither button may look like the way on before the learner knows what changed
        confirmPlain: true, note: false, buttons: over || going ? null : now === "confirming" && p > 0.24 ? "confirm" : "show", confirmedBy: over || going ? "another teammate" : undefined,
        // the capture's own lines, never retyped: what kind of thing, its setting, its id, its name, the count
        plan: { source: "plan-hand-change-analytics", lines: [[9, 13], [18]], phone: [[9, 12], [18]], gaps: false, hot: seen ? 10 : undefined, band: over ? "plain" : "amber", red: seen && !over ? "0" : undefined,
          ids: { 9: "plan-kind", 10: "change-autostop", 11: "plan-id", 12: "plan-name", 13: "plan-rest" } },
        phone: ["head", "plan", "ctl"] })).from(null);
      if (now === "confirming") o.screen.pointer("confirm", U.seq(p, 0.15, 0.23), U.seq(p, 0.23, 0.27));
    },
  });

  // Undoing a change that is already live: the same road as the change, taken again (a new pull request, its plan, a Confirm)
  Deck.place.stop({
    id: "undo",
    station: "undo",
    stationName: "Undoing a live change",
    title: "Undoing a live change",
    zone: "github",
    model: [{ at: 2, lamp: 3 }],
    cams: CAMS,
    beats: [
      {
        words: "Wednesday: your change to 5 goes live, but 5 is too short.",
        objective: "Watch: why a finished change must be undone",
        map: ["ping analytics"],
        caption: "Nothing failed: Databricks has the 5 you asked for. But a correct change can still not suit the people who use it.",
        note: "After Tuesday's bill, a teammate reviewed and confirmed your request for 5. But the data science team pauses between queries, so the warehouse stops each time and the next query waits. The data scientist asks for 10 back.",
        mood: "review",
        cam: "night",
        zone: "databricks",
        dur: 12,
        layer: "config",
      },
      {
        words: "You undo it the way you made it: with a pull request.",
        objective: "Start the pull request that undoes your change",
        map: ["go config"],
        caption: "The run has finished, so there is no plan to Discard. A click in the UI would be drift, so the file has to change back.",
        note: "GitHub puts a Revert button on your merged pull request. It opens a new pull request with the opposite change, so the entry says 10 again. A teammate reviews it like any other change.",
        mood: "github",
        cam: "undoRepo",
        zone: "github",
        dur: 12,
        layer: "config",
        term: {
          word: "revert",
          means: "to undo a merged change with a new pull request that puts the old lines back. It is checked, reviewed and planned like any change",
        },
        doit: {
          at: 0.3,
          target: "revert",
          say: "Your move: tap Revert",
          done: "✓ A new pull request is open. It puts 10 back.",
        },
      },
      {
        check: ["F6"], ticket: "Undoing a live change",
        words: "The undo gets a plan and a Confirm too.",
        objective: "Watch: the plan, then the 10 in Databricks",
        map: ["go main", "go service", "plan analytics~change:analytics", "ping none"],
        caption: "Read an undo's plan as carefully as any plan. This one changes one setting; undoing a change that added a warehouse would destroy that warehouse.",
        note: "Merging the new pull request changes only the file. Its run plans `5 -> 10`, a teammate confirms, and the warehouse's own page says 10 again. Then you tell the data scientist.",
        prevent: "Before you change a timer, ask how people use the warehouse.",
        mood: "spacelift",
        cam: "catch",
        zone: "spacelift",
        dur: 14,
        layer: "config",
      },
    ],
    update(s, o) {
      SCR = Deck.screens;
      const p = s.p, b = s.beat;
      o.units.shared.set({ state: "running" });
      o.tie("shared", 1).tie("analytics", 1);
      if (b === 0) {
        // the warehouse has stopped between two queries, so the next query waits for it to start
        o.focus({ databricks: 1, azure: 0.6 });
        o.subject(["unit.analytics"]);
        o.units.analytics.set(Object.assign({}, MADE, { state: "stopped" })).name("dev-data-science · Stopped");
        o.queue("analytics", 2, 0, { stall: U.seq(p, 0.3, 0.6) });
        o.screen.show(SCR.warehouse({ name: "dev-data-science", state: "stopped", autoStop: { on: true, mins: 5 }, hot: p > 0.4 ? "autostop" : undefined,
          say: "It stopped several times today, between queries.", clock: "Wed 15:00" })).from(null);
        return;
      }
      if (b === 1) {
        // your merged pull request and its Revert button; after your tap, the new pull request with the opposite change
        const AT = 0.3, after = U.seq(p, AT, 1), did = o.didIt() !== null;
        o.focus({ github: 1, spacelift: 0.5, databricks: 0.5 }).desks("github");
        o.subject(["repo.config"]);
        o.units.analytics.set(MADE);
        o.dev.pose(after > 0 ? "typing" : "reading").you(1);
        const land = U.seq(after, 0.05, 0.2), chk = U.seq(after, 0.3, 0.5), run = U.seq(after, 0.5, 0.75);
        o.pr("config", did ? land : 1, did ? "open" : "merged", did ? 0 : 1);
        o.screen.show(did && after > 0.05
          ? SCR.pullRequest({ title: "Revert \"Stop dev-data-science sooner\"", branch: "revert-stop-sooner", state: "Open", review: "waiting",
              diff: { before: STOP5, after: "warehouses.yml", typed: false, phone: [9] },
              checks: [{ state: chk > 0.5 ? "passed" : "queued", namePhone: "config check", source: "check-config-entry-pass" }],
              spacelift: { state: run > 0.5 ? "1 to change" : "in progress", dim: true }, phone: ["title", "diff", "check", "spacelift"] })
          : SCR.pullRequest({ title: "Stop dev-data-science sooner", branch: "stop-sooner", merge: "merged", revert: did ? "pressed" : "wait", review: "reviewed",
              diff: { before: "warehouses.yml", after: STOP5, typed: false, phone: [9] },
              checks: [{ state: "passed", namePhone: "config check", source: "check-config-entry-pass" }],
              spacelift: { state: "1 to change", dim: true }, phone: ["title", "diff", "check", "merge"] })).from("dev");
        point(o, s, AT, "revert", after);
        return;
      }
      // merged, planned, confirmed: then the warehouse's own page says 10 again
      const page = p > 0.72, fix = U.seq(p, 0.5, 0.66);
      o.focus({ github: 0.6, spacelift: 1, databricks: 1 }).desks("spacelift");
      o.subject(["stack.service", "unit.analytics"]);
      o.mate.show(1);
      o.units.analytics.set(MADE).name("dev-data-science · Running");
      o.plan(U.seq(p, 0.05, 0.35), [["shared", "same"], ["analytics", "differs"]], { change: ["analytics"] });
      if (fix > 0 && fix < 1) o.change.write("plug.service", "bay.analytics", fix);
      o.runStage(p < 0.5 ? 2 : p < 0.66 ? 3 : 0, { mateLine: false });
      o.agree("analytics", U.seq(p, 0.72, 0.85));
      o.screen.show(page
        ? SCR.warehouse({ name: "dev-data-science", state: "running", autoStop: { on: true, mins: 10 }, hot: "autostop", clock: "Wed 16:30" })
        : SCR.run({ title: "", by: "started by your merge", state: p > 0.66 ? "Finished" : "Unconfirmed", head: { by: false, pill: true }, buttons: p > 0.5 ? "dim" : "show", confirmedBy: p > 0.5 ? "a teammate" : undefined,
            plan: { source: "sample-plan-undo", lines: [[10], [18]], phone: [[10], [18]], band: "plain" }, phone: ["head", "plan", "ctl"] })).from(null);
    },
  });

  Deck.place.stop({
    id: "rename",
    station: "rename",
    // (D131) and Friday's look back at the week, its last step: the top line names both
    stationName: "A rename, then Friday",
    title: "A rename, then Friday",
    zone: "spacelift",
    // (D131) the fourth light at the rename's fix; the chapter's goal at Friday's look back, its last step
    model: [{ at: 2, lamp: 4 }, { at: 3, goal: 2 }],
    cams: CAMS,
    beats: [
      {
        // (D111) the card says who renamed what, what waits and who uses the warehouse; the plan's two
        // lines stand on the screen above it
        words: "Thursday: a rename waits for your Confirm.",
        objective: "Decide what to do with the waiting run",
        map: ["ping config", "plan yard~destroy:analytics,add:spare"], // the minimap (34-map.js, D54)
        layer: "state",
        // (D146) the first destroy you meet: its `-` on the resource line (the codex's "Reading a plan's symbols" lights it)
        // (D147) the mark named, "a minus sign", and held to the words on each side by no-break spaces: a
        // lone `-` in a sentence read as a dash ("A - marks what it would destroy"). "marks a destroy", so the
        // narration keeps its four lines at 390 and 400 wide ("the destroy" is its first sentence's word)
        note: "The rename's pull request showed the destroy in its plan, but nobody caught it, and it merged. So the last check left is yours: the plan of its tracked run, before Confirm. A minus sign,\u00a0`-`,\u00a0marks a destroy.",
        mood: "held",
        cam: "stall",
        zone: "spacelift",
        dur: 8,
        encounter: true, // (D82)
        predict: {
          // (D171) why the teammate renamed it: to match its team (STORY rule 7: no reason wedged between commas)
          lead: "A teammate renamed the entry `data-science` to `data-science-team` to match its team, and it merged. Its run waits for your Confirm; that team uses `dev-data-science`.",
          q: "What do you do with the waiting run?",
          wrong: ["Confirm would apply every deletion. Check the name beside the minus sign.", "The old warehouse could be gone before you change the name back. Look for the deletion in the plan.", null],
          // (D146) the mark that says it, which a phone's screen now shows first on the line
          // (D147) named, "a minus sign", and kept on one row with the words beside it (a phone broke the
          // line after "a -", which read as a broken hyphen). "On the screen", so the clue keeps its three
          // lines at 390 wide and the choices stay where they stood
          clue: "On the screen, a minus sign,\u00a0`-`,\u00a0marks what Confirm would destroy. Which warehouse is it?",
          options: ["Confirm: it's only a rename", "Confirm, then rename it back", "Discard the run"],
          answer: 2,
          // (D144) the owner, at this why in version 50: "Makes one more? Not sure about this explanation".
          // What really happens, by the captured plan (content/captured-r8/plan-rename-key.txt): the old
          // warehouse's `id` (line 18) and its connection path, which holds that id (lines 19 and 29), go
          // with it; the new one's are "(known after apply)" (67, 68): a new warehouse, a new id. A rename
          // back is one more rename: it destroys that warehouse too, and the warehouse called
          // `dev-data-science` it makes is new again. A warehouse is compute and holds no data (FACTS-R8
          // section 12), so nothing here says "empty": what is lost is the warehouse the team's tools connect to.
          // The why says the rule; `results` says what each choice does, once answered
          // (D145) "after Confirm": rename.2 renames back after a Discard and gets `No changes`, so the
          // why says when a rename back makes a new warehouse; and "for good", what Confirm's loss means.
          // Four lines at 390x690 with its link, so the choices stay where they stood ("Renaming back after
          // Confirm makes another new warehouse" took five, and moved them 2.2px)
          // (D149) "for good" said where it is true: no run brings the old warehouse back, while Look it up's
          // row lit here says Databricks can restore a deleted warehouse within 14 days (Microsoft, "Create a
          // SQL warehouse": "Contact your Databricks representative to restore deleted warehouses within 14 days.").
          // "the one in use" and "a new one" keep it to four lines at 390 and 400 wide with its link ("the
          // warehouse in use; no run brings it back ... a new warehouse." took five, and moved the choices 2.5px)
          // (D166) the second destroy named (STORY rule: a destroy says what goes with it): the plan's `2 to destroy`
          // is the warehouse and its permission. "No run brings it back" stays in the second result
          // (D171) "destroys ... who may use it" read as if people were destroyed: its list of users ("its list of who may
          // use it" took a fifth line at 390 wide, and moved the choices 2px)
          why: "A new entry name is a new warehouse to Terraform, so Confirm destroys the one in use and its list of users. A rename back after Confirm makes a new one.",
          // (D144) what each choice does, in the choices' order, under the why (or, where the why stands
          // above the choices, under them) once answered: never before, as second lines they would give
          // the answer away (D111)
          results: [
            "Confirm destroys `dev-data-science` while the data science team uses it, and makes `dev-data-science-team`.",
            // (D145) in words the story has taught: an id is taught in Go deeper only, and no step shows
            // the tools a team connects with
            // (D149) "never comes back" was false of Databricks' restore within 14 days; what is true is the run's
            "A rename back after Confirm destroys `dev-data-science-team` too and makes a new `dev-data-science`: no run brings back the warehouse the team used.",
            "Discard changes nothing in Databricks. Next, a pull request puts the name `data-science` back in the warehouses file.",
          ],
          // (D112) what the step's screen shows above the card (tools/cards.mjs prints it; the walk checks it)
          screen: ["dev-data-science will be destroyed", "Plan: 2 to add, 0 to change, 2 to destroy."],
        },
      },
      {
        words: "Discard the run: dev-data-science is not deleted.",
        objective: "Discard the run so nothing is deleted",
        // (D145) how Terraform tells warehouses apart, the reason under rename.0's why (it said the same
        // as that why), and the answer to H32's clue on rename.2's sheet
        // (D169) maintain: what Terraform knows a thing by is its address, and the `for_each` key in it is the entry's
        // name (module-repo/warehouses.tf 1-5: "Terraform knows each warehouse by its key"; the plan's
        // `team["dev-data-science"]`), so a new name is a new address
        // (D170) "address" was never taught: the name itself, as the plan prints it, shows the entry in it
        caption: "Terraform finds each warehouse in its record by a name, like `team[\"dev-data-science\"]`. A new name means a new warehouse.",
        map: ["plan none"], // the minimap (34-map.js, D54)
        // (D125) no strip here: on a phone it pushed the picture down under the labels; rename.2 lights it
        note: "The rename is still in the __DECK_REPO_CONFIG_TITLE__, so the next run plans the same delete. Discard only throws this run away: nothing changes in Databricks.",
        mood: "held",
        cam: "stall",
        zone: "spacelift",
        dur: 9,
        // (D121) the explore tag names a `moved` block: the word says what it is and what it prevents
        term: {
          word: "moved block",
          // (D169) "address", the caption's word. And its four lines, shown where the word is (its codex row and its
          // popover): the module's own block at 2.0.0 (example/gotchas/module-rename/module-repo/warehouses.tf 44-47),
          // checked offline (content/captured-r8/plan-module-rename-moved.txt: `has moved to`, 0 to add, 0 to destroy)
          // (D170) "name", the caption's word; the source line a full sentence that says this block is another case
          // (FACTS-R8 25.2: an entry's rename is not said to be kept this way)
          means: "lines of Terraform that tell it an old name is now a new one, so nothing is remade. Delete one too soon and a stack not yet moved destroys it",
          code: ["moved {", "  from = databricks_sql_endpoint.team", "  to   = databricks_sql_endpoint.warehouse", "}"],
          codeSrc: "From another example: the code's name `team` becomes `warehouse`",
        },
        // (D53) held wide while you choose; on Discard a short impact and a push-in on the warehouse as
        // what Confirm would do shrinks away and the creature is knocked off it; back out as the queries go in again
        cine: { keys: [[0, "stall"], [0.31, "stall"], [0.46, "stallIn", "push"], [0.74, "stallIn"], [0.92, "stall"]], bars: [0.31, 0.95], hits: [0.34] },
        doit: {
          at: 0.3,
          target: "discard",
          say: "Your move: Discard the run",
          done: "✓ You discarded the run. Nothing in Databricks changed.",
        },
        explore: {
          // (D106) no later step keeps a promise: name the real tool instead
          // (D169) the block's four lines are on its codex word (a ⊕ line holds three rows at most: the audit; and at 400x860
          // "its lines in the codex" put the line on the creature)
          tag: "Safe renames exist: a `moved` block, in the codex. Ask your team.",
        },
      },
      {
        words: "Put the old name back in the __DECK_REPO_CONFIG_TITLE__.",
        objective: "See the old name put back, then check yourself",
        // (D132) timed as the run is, in the step's first 72% (the beats shared 0.2 to 0.8 of eighteen seconds)
        map: ["go config@0.14-0.25", "go service@0.25-0.36", "plan yard@0.36-0.47", "ping none@0.47-0.58"], // the minimap (34-map.js, D54)
        caption: "The next plan says `No changes.`",
        layer: "state",
        prevent: "Never rename an entry. If you must, ask the team for a `moved` block.",
        // (D145) why the rename back is safe here, two steps after rename.0's "after Confirm": the run was
        // discarded, so the warehouse under the old name still exists
        note: "`dev-data-science` still exists, so tell your teammate and put the old name back in a pull request: its plan says `No changes`. Once it is merged, its tracked run says `No changes` too, so there is nothing to confirm.",
        mood: "review",
        cam: "fix",
        camFrom: "renameFrom",
        zone: "spacelift",
        // (D131) two seconds more: the run, then the fix's steps as a numbered card. (D132) Seven more: the
        // card stands whole for about eight seconds before the check's sheet rises (on a phone it covers it)
        dur: 25,
        // Close the week on call before the learner starts the independent ticket.
        check: ["C3.1", "C3.2"],
        checkHard: ["H33", "H15"],
        // (D131) "Practice": what the questions are about, never a new ticket
        // (D132) "like the ones": C3.7 (a teammate's failed apply) and C3.8 (next month) are no event of the week
        ticket: "questions on problems like the ones in your week on call.",
      },
      {
        // (D131) NEW. Chapter 3 ends with its own look back before the final card (the content review's
        // structural point 5; STORY.md part 3): Friday, the week's four problems on one card, each a light
        // of the last ring, in the order they were met, with its day, its layer (Deck.ladder's names) and
        // what you did. One idea: the same way of looking found each one. Nothing new is taught (no term),
        // so the learner leaves the chapter with less to hold in mind, not more
        words: "Friday: four problems this week, and each one's fix.",
        objective: "Watch: your week on call, one line each",
        // (D154) who found what: "Each time, finding its layer came first" gave "its" nothing to stand for
        caption: "Each time, you found where the problem was before you changed anything.",
        // (D132) the run that failed was that afternoon's pull request run (merge.3); the run started after
        // the merge was read and confirmed (merge.1)
        note: "On Monday a run failed, and on Tuesday a click turned off auto stop. On Wednesday you undid your own live change, and on Thursday you stopped a rename from deleting a warehouse. The next ticket is yours alone.",
        mood: "review",
        cam: "fix",
        zone: false,
        dur: 14,
      },
    ],
    update(s, o) {
      SCR = Deck.screens;
      const p = s.p, b = s.beat;
      o.units.analytics.set(MADE);
      o.units.shared.set({ state: "running" });
      const plan = (st, ctl, btns) => SCR.run({ title: "", by: "started by their merge", state: st, head: { by: false, pill: true }, buttons: btns || (st === "Unconfirmed" ? "show" : null), ctlSay: ctl, confirmPlain: true,
        // (D146) a wide screen shows the resource line with its `-` (36); a phone's plain words start with it
        // (D147) and the first setting's own `-` under it (37, `- auto_stop_mins = 10 -> null`): the codex's
        // setting `-` row is lit at rename.0, and no screen showed a setting losing its value. A phone keeps
        // its two rows: a third left the summary line out ("2 lines not shown"), the line the choice needs
        // (D165) the warehouse's permission is destroyed with it (line 9): `2 to destroy` counts both
        plan: { source: "plan-rename-key", lines: [[34], [36, 37], [125]], phone: [[34], [125]], hot: 34, plain: { 34: "`-` `dev-data-science` will be destroyed" } }, phone: ["head", "plan", "ctl"] });
      if (b === 0) {
        o.focus({ spacelift: 1, databricks: 1, azure: 0.5 }).desks("spacelift");
        // (D65) a short window: the choices stand where you sit, so the desk is left empty
        if (o.isMid()) o.dev.away(1);
        o.subject(["stack.service", "unit.analytics", "unit.spare"]);
        // the renamed entry, its tag now data-science-team, rides in on the line the service stack watches
        // (V9, D56: no admin stack on the way); the warehouse's own name pulls loose
        const rideIn = U.seq(p, 0.02, 0.2);
        if (rideIn < 1) o.entry({ from: { ride: "watched.service", k: 0.8 }, to: "service.entry", k: rideIn, hop: 0.4 }, { tag: null, label: "the renamed entry" });
        o.nameTag(rideIn < 1 ? "data-science-team" : "analytics", rideIn < 1 ? "tile" : "analytics", rideIn < 1 ? 1 : 1 - U.seq(p, 0.3, 0.45));
        o.plan(U.seq(p, 0.05, 0.45), [["shared", "same"], ["analytics", "differs"]], {});
        o.tie("shared", 1).tie("analytics", 1, { file: U.seq(p, 0.3, 0.4) });
        const t = o.answeredFor(), k = t < 0 ? 0 : Math.min(1, t / 4);
        o.units.analytics.set({ leaving: k }).name(k > 0.05 ? "if Confirmed: dev-data-science deleted" : "dev-data-science · in use");
        o.units.spare.set({ exist: 0, plan: U.seq(k, 0.3, 1) }).name(k > 0.5 ? "if Confirmed: a new dev-data-science-team" : false);
        if (k > 0.5) o.nameTag("data-science-team", "spare", U.seq(k, 0.5, 0.8));
        o.queue("analytics", 4, 1, { stall: k });
        // (D82) the encounter: the creature waits on the warehouse in use, faint in the fog; it stays.
        // (D111) A phone's frame has the warehouse under the question's card, and the card now keeps
        // every choice once answered (it kept two, and the picture came back above the why): the
        // creature would stand under the choices there, so on a phone it comes on with the next step,
        // where it is knocked off. The "Encounter" tag and the mist mark the mistake here
        o.creature.on("analytics").enter(o.isPhone() ? 0 : Math.max(U.seq(p, 0.45, 0.65), k));
        // (deck 7 round 2) the question's options are the choice here: the screen's Confirm and Discard
        // are drawn dim, so there is only one Discard to tap; rename.1 lights the screen's as the move
        o.screen.show(plan("Unconfirmed", o.answered() ? null : "your choice: below", "dim")).from(null);
        return;
      }
      if (b === 1) {
        const AT = 0.3, after = U.seq(p, AT, 1), did = o.didIt();
        o.focus({ spacelift: 1, databricks: 1, azure: 0.5 }).desks("spacelift");
        o.subject(["stack.service", "unit.analytics", "unit.spare"]);
        o.dev.pose(after > 0 ? "typing" : "reading").you(1);
        const k = U.seq(after, 0.1, 0.4);
        o.units.analytics.set({ leaving: 1 - k }).name(k > 0.5 ? "Running" : "if Confirmed: dev-data-science deleted");
        o.units.spare.set({ exist: 0, plan: 1 - k });
        if (k < 0.1) o.units.spare.name("if Confirmed: a new dev-data-science-team");
        o.queue("analytics", 4, 1 + 3 * U.seq(after, 0.4, 0.95), { stall: 1 - k });
        // (a phone: the warehouse's own name "Running" and the file's name tag already stand over it; a
        // third, blue name tag only piled up on the roof)
        if (!o.isPhone()) o.nameTag("dev-data-science", "analytics", U.seq(after, 0.55, 0.7));
        o.units.spare.name(k > 0.1 && k < 0.6 ? "You discarded the run: nothing changed" : false);
        o.tie("shared", 1).tie("analytics", 1, { file: 1 });
        // (D53, the judges' fix) Discard knocks the creature off the warehouse: it is safe. It tips off the
        // lid's edge and falls away; but the rename is still merged, so it is not gone: it comes back in
        // and stays where the picture shows the broken link (wide: on the file's amber dashed stretch;
        // a phone, whose frame holds no thread: on the ground beside the warehouse). rename.2 opens with
        // it on the config repo's files, where the rename is
        const off = U.seq(after, 0.06, 0.24);
        if (off < 1) o.creature.on("analytics").leave(off, 1);
        else o.creature.on(o.isPhone() ? [4.1, 0.46, -0.2] : [2.2, 0.36, 3.16]).enter(U.seq(after, 0.3, 0.46), 1);
        if (o.raw.units.analytics) Deck.cine.focus(o.raw.units.analytics.group.parent, o.raw.units.analytics.at("center"));
        o.screen.show(plan(did ? "Discarded" : "Unconfirmed", did ? "the rename is still on `__DECK_BRANCH__`" : null)).from("dev");
        point(o, s, AT, "discard", after);
        return;
      }
      if (b === 3) {
        // (D131) Friday: the week on one card, a row for each light of the last ring, lit in turn; the place
        // at rest (both warehouses running and tied to their files, no creature)
        o.focus({ github: 0.7, spacelift: 0.8, databricks: 1, azure: 0.5 });
        o.subject(["unit.shared", "unit.analytics"]);
        o.tie("shared", 1).tie("analytics", 1);
        o.agree("analytics", U.seq(p, 0.1, 0.25));
        o.units.analytics.name("dev-data-science · Running");
        o.light("afternoon", U.seq(p, 0.1, 0.9));
        const ph = o.isPhone(), n = p < 0.08 ? 0 : p < 0.3 ? 1 : p < 0.52 ? 2 : p < 0.74 ? 3 : 4;
        o.screen.show(SCR.card({ title: "your week: four problems, four fixes", tag: ph ? "" : "and where each one was", n,
          // (D154) a phone's rows in clauses, as the wide ones: "no run: start one", "its log: write ...",
          // "drift: put ..." each left a verb to be supplied
          rows: ph ? [
            // (D155) each with its noun: "the run" pointed back to nothing, "5" counted nothing and "it" read as
            // the rename, where what you discarded was its plan. Each kept to one line at 390 wide (about 38
            // characters beside its name): "you discarded its plan, put the name back" took two
            { name: "Mon · a failed run", t: "you read its log and wrote 5", id: "row-failed" },
            { name: "Tue · a UI change", t: "a run put the file's 10 back", id: "row-drift" },
            { name: "Wed · a live change", t: "a pull request put 10 back", id: "row-undo" },
            { name: "Thu · a rename", t: "you discarded its plan and undid it", id: "row-rename" },
          ] : [
            { name: "Monday · a failed run · the __DECK_REPO_MODULE_TITLE__", t: "its log named the rule, 1 to 120: you wrote the 5 you meant", id: "row-failed" },
            { name: "Tuesday · a change in the UI · State", t: "drift detection found it: a run put the file's 10 back", id: "row-drift" },
            { name: "Wednesday · a live change · Configuration", t: "5 was too short, so a new pull request put 10 back", id: "row-undo" },
            { name: "Thursday · a rename · State", t: "its plan would destroy `dev-data-science`: you discarded it and put the old name back", id: "row-rename" },
          ] })).from(null);
        return;
      }
      o.focus({ github: 1, spacelift: 1, databricks: 1, azure: 0.5 }).desks("spacelift");
      o.subject(["repo.config", "stack.admin", "stack.service", "unit.analytics"]);
      o.links(Object.assign({ watched: 1 }, MAP), 0.3);
      // (D132) q: the picture's own time, 0 to 1 over the step's first 72% (its eighteen seconds, as it
      // was), so the steps' card is whole from about 17 s and stands about eight seconds before the check's
      // sheet rises at the step's end. On a phone the sheet covers it: it was covered 1.4 s after its
      // last row lit
      const q = Math.min(1, p / 0.72);
      // (V9, ROUND8.md D56, brief C.1 and C.2) your fix is a config pull request; its proposed run's
      // plan says No changes (the warehouse never lost its name). It merges, your entry, its name
      // analytics again, rides the line the service stack watches, and the merge's own tracked run
      // plans No changes too: nothing to confirm. (review S10) the pull request lands once the
      // camera has come to rest
      const land = U.seq(q, 0.1, 0.16), merged = U.seq(q, 0.36, 0.42);
      o.pr("config", land, merged > 0 ? "merged" : "open", merged);
      o.label("pr", q > 0.18 && q < 0.4 ? "your fix · its plan: No changes" : 0);
      // your fix: the entry rides from the config repo to the service stack
      const f1 = U.seq(q, 0.42, 0.56), f2 = U.seq(q, 0.56, 0.62);
      if (q >= 0.42 && f2 < 1) o.entry(f1 < 1 ? { ride: "watched.service", k: f1 } : { from: { ride: "watched.service", k: 1 }, to: "service.entry", k: f2, hop: 0.3 }, { label: "your fix" });
      else if (f2 >= 1) o.entry("service.entry", { a: 1 - U.seq(q, 0.66, 0.72) });
      if (q >= 0.42) o.nameTag("analytics", "tile", f2 >= 1 ? 1 - U.seq(q, 0.66, 0.72) : 1);
      const started = q >= 0.62, pk = U.seq(q, 0.64, 0.9);
      o.plan(pk, [["shared", "same"], ["analytics", "same"]], {});
      o.tie("shared", 1).tie("analytics", 1, { file: 1 - U.seq(q, 0.9, 0.97) });
      // (D53) the creature waits on the config repo's files, where the rename still is, and leaves as the thread re-ties
      o.creature.on("repo.config").enter(U.seq(q, 0, 0.08)).leave(U.seq(q, 0.92, 0.98));
      // (a phone's wide frame draws it small at the picture's foot: it says why it is back)
      if (o.isPhone() && q > 0.04 && q < 0.36) o.label("creature", "still merged: the rename");
      o.label("service", 1);
      o.agree("analytics", U.seq(q, 0.88, 0.98));
      o.units.analytics.name(q > 0.9 ? "dev-data-science · matches its file again" : "dev-data-science · Running");
      o.dev.pose(q < 0.36 ? "typing" : "reading").you(1);
      // the merge's tracked run: no run until the merge, then Planning, then Finished with No changes
      // (its rows kept from the step's start, so the docked screen keeps its height on a phone)
      const fin = pk >= 0.72;
      // (D131) the fix as steps: once its run has finished, a numbered card, in the note's words (as job.11's
      // steps follow its run). The rename has no Training row: Training is chapter 2's feature
      if (q >= 0.86) {
        const lit = 1 + Math.floor(2.999 * U.seq(q, 0.86, 0.96)), ph = o.isPhone();
        o.screen.show(SCR.card({ title: "undoing the rename: the steps", tag: ph ? "" : "a config pull request", n: lit, hot: lit >= 3 ? 2 : undefined,
          rows: ph ? [
            { name: "1 · Tell your teammate", t: "why it was undone", id: "row-tell" },
            { name: "2 · Put the old name back", t: "its plan: `No changes`", id: "row-back" },
            // (a phone: this row keeps the run's room, so the docked screen does not move as the card comes in)
            { name: "3 · Merge it", t: "its tracked run: `No changes`, nothing to confirm", id: "row-merge", minRows: 2.66 },
          ] : [
            { name: "1 · Tell your teammate", t: "the rename would destroy `dev-data-science`: you discarded its run", id: "row-tell" },
            { name: "2 · Put the old name back, in a pull request", t: "`data-science` again: its proposed run's plan says `No changes`", id: "row-back" },
            { name: "3 · Merge it", t: "its tracked run says `No changes` too, so there is nothing to confirm", id: "row-merge" },
          ] })).from(null);
        return;
      }
      o.screen.show(SCR.run({ title: started ? "Put back the name data-science" : "", by: started ? "started by the merge" : "\u00a0", state: !started ? null : fin ? "Finished" : "Planning", head: { by: started, pill: started },
        buttons: fin ? null : "wait", ctlSay: fin ? "No changes: nothing to confirm" : undefined,
        plan: { source: "plan-no-changes", lines: [[2]], phone: [[2]], wait: pk < 0.7, hot: 2, band: "plain" }, phone: ["head", "plan", "ctl"] })).from("dev");
    },
  });
})();
