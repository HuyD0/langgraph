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
        words: "Chapter 3: your week on call, and where each problem is.",
        mood: "review",
        cam: "creatureCardIn", // (D53) where its cutscene comes to rest
        zone: false,
        dur: 6,
        // (D53) a title card: bars throughout, one slow push as the creature walks in
        cine: { keys: [[0, "creatureCard"], [1, "creatureCardIn"]], bars: [0, 1] },
        card: {
          kind: "chapter",
          goal: 3,
          title: "Three mistakes and a failed run",
          // (D131) what the last chapter did, one line, above the title; the main quest ends there
          recap: "`dev-data-science` now adds up to 3 clusters when busy: your main quest is done.",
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
          youll: "A mistake can cost money or harm a warehouse; a red creature marks it. You'll read a failed run's log, and find each problem's layer and its fix.",
        },
        // (D152) the card says what the chapter will do, in words the chapter then teaches
        taughtLater: {
          "a failed run's log": "The card says what you will do in the chapter; log is plain English, a record, and merge.3 teaches it where you read one",
        },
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
    id: "merge",
    station: "merge",
    stationName: "Monday on call",
    title: "Monday on call",
    zone: "github",
    model: [{ at: 1, lamp: 1 }, { at: 4, lamp: 2 }], // (D125) the failed run's skill is chapter 3's second lamp
    cams: CAMS,
    beats: [
      {
        // (D111) the question stands on its own: its card says what merged and where; the headline is
        // the event, the ask is the card's. (D112) and which repo the stacks watch, in chapter 1's words
        words: "Monday: you merge a runbook change.",
        objective: "Predict what your runbook merge starts",
        // (D88) a ticket for the change, and the point said: what follows a code merge, not the tag
        // (D131) a side quest, never a second main ticket; its pay-off is Tuesday's cost by name (manual.1)
        caption: "Side quest: tag each warehouse, so cost reports show it by name.",
        // (D152) every sentence here says what a tag is: a label, for cost reports; merge.1 teaches the word
        taughtLater: {
          tag: "Each sentence here says what a tag is, a label for cost reports, or follows one that does; merge.1, next, teaches the word",
        },
        map: ["go runbook", "ping runbook", "reach prod~unchecked"], // the minimap (34-map.js, D54)
        // (D154) "The change is small": it read "A small change; what matters is what follows."
        note: "You tag each warehouse in the runbook code: a label, `warehouse = <its name>`. The change is small; what matters is what follows. You merge, then go to lunch.",
        mood: "github",
        cam: "codeMerge",
        zone: "github",
        dur: 8,
        layer: "spacelift", // (D125) the first thing to go wrong in the week on call: the ladder is planted here
        // (D82) a mistake's question is an encounter: the light falls and the fog closes in while it is open
        encounter: true,
        predict: {
          // (D112) a short phone never shows this step's caption or narration (the card has their room),
          // so the card itself says what a tag is and what it is for, and the one fact the answer turns
          // on: which repo the stacks watch (path.6). It was left to recall ("In chapter 1, your merge
          // in the config repo started a tracked run"), and the codex's "tracked run: started by a merge"
          // pointed the other way
          // (D132) and the side quest is named here, where a short phone shows it (the caption that names it
          // is hidden there while a step asks its question: style.css, body.has-predict #caption)
          // (D145) "by themselves only when": "start a run when it changes" left open that a runbook
          // merge starts one too, and the codex's "tracked run: started by a merge" says so
          // (D171) the situation stated the rule ("Stacks start a run by themselves only when the config repo changes")
          // and the ask asked it back, the owner's C1.11 pattern. The evidence is on the step's screen now, above the
          // card: dev's service stack's settings, the repo, branch and folder it watches (admin-wrapper/stacks.tf 15-17:
          // repository, branch, project_root), drawn from the step's start at every size (predict.screen says them); the
          // learner applies them. And the tag has its reason first, the term after its plain words
          lead: "Side quest: so cost reports name each warehouse, you merge a label on each, called a tag, into the __DECK_REPO_RUNBOOK_TITLE__. Each of your stacks has settings like the ones on screen.",
          q: "Which run does this merge start by itself?",
          clue: "Which repo do the stacks' settings name, and which repo did you merge into?",
          screen: ["__DECK_ENV_DEV__'s service stack · its settings", "repository · __DECK_REPO_CONFIG_TITLE__", "branch · __DECK_BRANCH__", "folder · environments/__DECK_ENV_DEV__/"],
          options: ["The service stack's run", "Every stack's run", "No run at all"],
          answer: 2,
          // (D104) "the tag change you merged": the caption has tied the tags to the ticket by now
          // (D145) a service stack's run: the tags are in the service stack's code (stack-types/
          // databricks-service/main.tf); a foundation stack's run never applies them (job.2)
          why: "No stack watches the __DECK_REPO_RUNBOOK_TITLE__, so your merge starts no run. The tag change waits on `__DECK_BRANCH__`, not applied, until anyone starts a service stack's run, prod's too.",
          // (D160) once answered, a quiet link under the why to the codex's "How Spacelift runs your change", at
          // the row on what starts a run (never before the answer: the row says it)
          see: "start-none",
        },
      },
      {
        words: "Nothing ran. Start the run yourself and read it all.",
        objective: "Start the run and read the whole plan",
        map: ["go service", "plan yard~change:shared,change:analytics", "ping none"], // the minimap (34-map.js, D54)
        // (D154) who checked, and what the lines are, in a sentence: it read "Every line checked: your tags only."
        caption: "You read every line: only your tags change. A teammate confirms.",
        layer: "spacelift",
        // (D154) "a run": a runbook merge has no run of its own ("start its run")
        prevent: "After a runbook merge, start a run straight away and read every line.",
        // (D71) the rule said outright: a plan shows every difference, whoever caused it
        // (D106) first sentence: the rule; then what UAT and prod do (they take it at their next run)
        // (D148) prod's next run is started and confirmed by someone else, who meets your lines unexplained. "Here:
        // `2 to change`, your tags only." gave way to it (the caption and the move's done line say it), so the
        // narration keeps its height on a 400 wide phone (five lines put the docked run over the subject)
        // (D149) what to tell them, as F9's why says it (D113: say what); "and read their plans" gave way, so the
        // narration keeps its length (the safety net's "Your branch's plan" row says to read UAT's and prod's)
        // (D168) other teams' stacks too, as job.10's blast radius taught: C3.12 asks it on this chapter's card
        note: "Read every line, not only yours: a plan shows every difference on the stack. UAT, prod and other teams' stacks take your tags at their next run: tell whoever confirms those runs which lines are yours.",
        term: {
          word: "tag",
          means: "a label on a resource, a key and a value. Databricks copies a warehouse's tags into its usage records, so cost reports show it by name, hours later",
        },
        mood: "spacelift",
        cam: "mergeRun",
        zone: "spacelift",
        dur: 13,
        doit: {
          at: 0.34,
          target: "trigger",
          say: "Your move: Trigger the run",
          done: "✓ You started the run. Its plan shows only your change.",
        },
      },
      // (D72) the rule taught on its own step: a plan's lines that are not yours, sorted by cause
      {
        words: "Flip side: a teammate's unrun merge is in your plan.",
        objective: "Watch: who owns each line, before Confirm",
        map: ["go service", "plan yard~change:shared,change:analytics", "ping none"],
        caption: "Your next plan also shows their runbook change. Don't confirm yet.",
        layer: "spacelift",
        // (D149) what to tell them. "whoever confirms", as merge.1 says: DevOps confirm prod's runs, but the
        // deck does not name who confirms UAT's (the team page's second row asks)
        prevent: "Start your run when you merge; tell whoever confirms UAT and prod your lines.",
        note: "A teammate merged runbook tags and went to lunch, as you nearly did. Your own lines are fine. Ask the teammate to read this plan: Confirm if they say it's right, otherwise Discard, and they fix their code.",
        mood: "spacelift",
        cam: "mergeRun",
        zone: "spacelift",
        dur: 14,
        term: [{
          word: "unexpected lines",
          means: "plan lines you didn't cause: code merged with no run, a change made in the UI, or a newer provider version. Find the cause before anyone confirms",
        }, {
          word: "owner",
          means: "whoever caused a plan line: the repo's history shows who merged code, the stack's runs show whose run never finished",
        }],
      },
      // (D74) a run that fails. (D125) rebuilt, on the owner's question at version 44 ("What is this
      // trying to teach?": three orders, no reason, no log, every line a fragment): an event first (your
      // pull request's run fails, on its day, for a reason on the screen: the module's rule refusing 0,
      // content/captured-r8/plan-refused-zero.txt), one point in the caption, the log itself, and your
      // tap on the line that says what to fix. What to do is the next step
      {
        words: "Afternoon: your next pull request's run fails.",
        objective: "Find the line in the log that says what to fix",
        map: ["go service", "ping none"],
        // (D154) said as far as it is true of a failed run: its log says where it stopped and the error that
        // stopped it, but not every error says what to fix (this one does: the narration and the move)
        caption: "When a run fails, its log says where it stopped and why.",
        // (D138) 5, not 10: the entry already says 10, so 10 would not stop it sooner
        // (D171) who wants it sooner and why, in the first sentence, all a phone shows before More (STORY rule 16)
        note: "To save money, the data scientist asks for `dev-data-science` to stop sooner; you type `auto_stop_mins: 0` where you meant 5. The run stopped while planning, so nothing changed. The block under `Error:` names the module's rule and what to fix.",
        mood: "spacelift",
        cam: "mergeRun",
        zone: "spacelift",
        dur: 12,
        layer: "module",
        capFirst: true, // (D126) the point stays on screen while the move waits
        term: {
          word: "log",
          means: "a run's own record of each step. Read it for where it stopped, the block under `Error:` and whose file it names, and what finished before it",
        },
        doit: {
          at: 0.3,
          target: "log-fix",
          say: "Your move: tap what to fix",
          done: "\u2713 That line is the module's rule: auto stop from 1 to 120.",
        },
      },
      // (D125) what to do after the failed run, once the learner has found the error line: a numbered
      // card, each line a full sentence, and the two facts a failed apply adds
      {
        words: "So you fix the entry, and a new run starts.",
        objective: "Watch: what to do after a failed run",
        map: ["go config", "go service", "ping none"],
        caption: "The failed plan changed nothing, and the stack is not blocked.",
        note: "Your run failed while planning, so nothing was made. Had it failed while applying, Terraform would not undo what it made: those things stay, and its record lists them. A new run can start once the file is fixed.",
        mood: "spacelift",
        cam: "mergeRun",
        zone: "spacelift",
        dur: 13,
        layer: "module",
        prevent: "Look up the module's rule for a value before you write it in an entry.",
      },
    ],
    update(s, o) {
      SCR = Deck.screens;
      const p = s.p;
      o.units.analytics.set(MADE);
      o.units.shared.set({ state: "running" });
      if (s.beat === 0) {
        o.focus({ github: 1, spacelift: 1, databricks: 0.5 }).desks("spacelift");
        o.subject(["repo.code", "stack.service"]);
        o.links(MAP, 0.3);
        const t = o.answeredFor(), k = t < 0 ? 0 : Math.min(1, t / 4);
        // your code card slides onto `main` and holds (the picture gives nothing away); after the
        // answer, stillness: nothing runs, your desk is empty, the card breathes, the creature climbs on
        const breathe = o.answered() ? 1 + 0.05 * Math.sin(Math.PI * 2 * U.seq(k, 0.3, 1) * 2) : 1;
        o.codeCard({ from: "code.branch", to: "code.main", k: U.seq(p, 0.05, 0.3), hop: 0.15 }, { sockets: { size: 1, auto_stop_mins: 1, max_clusters: 1 }, s: breathe, label: o.answered() && k > 0.4 ? "waiting on `__DECK_BRANCH__`" : 0 });
        if (o.answered()) o.still(U.seq(k, 0, 0.2));
        o.dev.away(o.answered() ? U.seq(k, 0, 0.3) : 0).you(1);
        // (D82) the encounter: the creature comes onto your change as it lands, faint in the fog, and
        // stays once the answer lifts it
        o.creature.on("main.code").enter(Math.max(U.seq(p, 0.35, 0.6), o.answered() ? U.seq(k, 0.3, 0.8) : 0));
        // (V9 final, art MUST-FIX 8) one plate on the runbook pile: its name, then "waiting on main" alone
        o.label("code", o.answered() && k > 0.4 ? 0 : 1);
        // (deck 7 round 3, D41) a wrong pick sees what it expected not happen: on the stack it named,
        // "no run started", while you are away and the creature marks your change
        const pick = o.picked(), wrong = pick === 0 || pick === 1, said = wrong ? U.seq(k, 0.1, 0.3) : 0;
        if (said > 0) o.label("service", "service stack · no run started");
        else if (!o.isPhone()) o.label("service", 1);
        // (a phone has room for one: there the service stack's label says it for every stack)
        if (pick === 1 && o.isPhone() && said > 0) o.label("service", "no stack's run started");
        else if (pick === 1) o.label("admin", said > 0 ? "admin stack · no run started" : 0);
        // (D171) the evidence the question turns on, from the step's start, at every size: what dev's service stack
        // watches (admin-wrapper/stacks.tf 15-17). predict.screen says the same lines (the walk checks them)
        o.screen.show(SCR.card({ title: "__DECK_ENV_DEV__'s service stack · its settings", tag: o.isPhone() ? "" : "an illustration", n: 3,
          rows: [{ name: "repository", t: "__DECK_REPO_CONFIG_TITLE__", id: "set-repo" }, { name: "branch", t: "`__DECK_BRANCH__`", id: "set-branch" }, { name: "folder", t: "`environments/__DECK_ENV_DEV__/`", id: "set-folder" }] })).from("stack.service");
        return;
      }
      if (s.beat === 3) {
        // (D125) your pull request's run, Failed while planning, and its log: the capture's lines, never
        // retyped (plan-refused-zero.txt 2, 9-10 as one row and 12-13: the error, the message, the module's rule
        // and its file; a phone line 13 alone. D126: no "on main.tf", which the ladder gives the runbook code)
        const AT = 0.3, after = U.seq(p, AT, 1), did = o.didIt();
        o.focus({ github: 0.6, spacelift: 1, databricks: 0.8 }).desks("spacelift");
        o.subject(["stack.service"]);
        o.dev.pose(after > 0 ? "typing" : "reading").you(1);
        o.label("service", "your run · Failed");
        o.screen.show(SCR.run({ kind: "Proposed run", title: "Stop dev-data-science sooner", by: "push to your branch", state: "Failed", head: { by: false, pill: true }, buttons: null,
          plan: { source: "plan-refused-zero", lines: [[2, 2], [9, 10], [12, 13]], phone: [[2, 2], [9, 10], [13, 13]], join: [[9, 10]], hot: did ? 9 : undefined, band: "plain", ids: { 9: "log-fix" } },
          phone: ["head", "plan"] })).from("dev");
        point(o, s, AT, "log-fix", after);
        return;
      }
      if (s.beat === 4) {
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
            { name: "1 · Write the 5 you meant in your entry.", t: "Put `auto_stop_mins: 5` where the 0 is; the module's rule allows 1 to 120.", id: "row-fix" },
            { name: "2 · Push the fix to your branch.", t: "A new run starts by itself; the failed run does not block it.", id: "row-again" },
            { name: "3 · Read the new plan.", t: "It changes one setting on `dev-data-science`: auto stop to 5, in place.", id: "row-plan" },
          ],
          titlePhone: "a failed run: what to do" })).from(null);
        return;
      }
      if (s.beat === 2) {
        // (D72) a waiting run and the sorting card: four kinds of line that are not yours, each with
        // its cause and what to do; the rows come one at a time, the last (a destroy) lit at the end
        o.focus({ github: 0.6, spacelift: 1, databricks: 0.8 }).desks("spacelift");
        o.subject(["stack.service", "unit.shared", "unit.analytics"]);
        o.mate.show(1);
        o.dev.pose("reading").you(1);
        o.runStage(2);
        o.label("service", "a run waits · Unconfirmed");
        const n = p < 0.08 ? 0 : p < 0.3 ? 1 : p < 0.52 ? 2 : p < 0.74 ? 3 : 4;
        o.screen.show(SCR.card({ title: "a plan line that isn't yours: what to do", tag: "an illustration", n, hot: p >= 0.86 ? 3 : undefined,
          // (a phone: each row on one line, so all four show)
          rows: o.isPhone() ? [
            { name: "1 · Don't confirm yet", t: "runs behind it wait", id: "row-wait" },
            { name: "2 · Find who caused it", t: "they read the plan", id: "row-owner" },
            // (D154) each row names its thing: "both apply" (both what?) and "then fix" (fix what?)
            { name: "3 · They say it's right", t: "Confirm: both changes apply", id: "row-confirm" },
            { name: "4 · Unsure, or it destroys", t: "Discard; they fix their code", id: "row-discard" },
          ] : [
            { name: "1 · Don't confirm yet", t: "nothing changes while the run waits · but runs behind it queue, so decide soon", id: "row-wait" },
            { name: "2 · Find who caused it", t: "the repo's history: who merged · the stack's runs: whose run never finished · ask them to read this plan", id: "row-owner" },
            { name: "3 · They say it's right", t: "Confirm: this one run applies their change and yours", id: "row-confirm" },
            { name: "4 · Unsure, or it destroys or replaces", t: "Discard: the stack is free, your merge stays · the fix is a new pull request, then a new run", id: "row-discard" },
          ],
          titlePhone: "not your line: what to do" })).from(null);
        return;
      }
      const AT = 0.34, after = U.seq(p, AT, 1), did = o.didIt();
      o.focus({ github: 1, spacelift: 1, databricks: 0.8 }).desks("spacelift");
      o.subject(["repo.code", "stack.service", "unit.shared", "unit.analytics"]);
      o.mate.show(1);
      o.links(MAP, 0.3);
      const gk = U.seq(p, 0.02, 0.3);
      o.ghostRun(gk, { card: true });
      // your code card: on `main`; carried off unread by someone else's run (the harm, "if you wait"),
      // back; then after your tap it rides in under your eye
      const carry = U.seq(gk, 0.36, 0.76), mine = U.seq(after, 0.04, 0.24);
      const MERGED = { size: 1, auto_stop_mins: 1, max_clusters: 1 };
      if (after > 0) o.codeCard(mine < 1 ? { ride: "code.service", k: mine } : "service.code", { sockets: MERGED, a: 1 - U.seq(after, 0.8, 0.95) });
      else if (carry > 0 && carry < 1) o.codeCard({ ride: "code.service", k: carry }, { sockets: MERGED, a: 0.6 });
      else o.codeCard("code.main", { sockets: MERGED });
      o.dev.pose(after > 0 ? "typing" : "reading").you(1);
      o.start(U.seq(after, 0.0, 0.12));
      o.plan(U.seq(after, 0.24, 0.7), [["shared", "differs"], ["analytics", "differs"]], { change: ["shared", "analytics"] });
      o.tags(U.seq(after, 0.78, 0.86), 0, false);
      o.creature.on("main.code").leave(U.seq(after, 0.86, 0.94));
      o.label("tag", after > 0.8 ? 1 : 0).label("service", after > 0 && after < 0.3 ? "your run" : 1);
      const fin = after > 0.78, planned = after > 0.24;
      o.screen.show(SCR.run({ title: "", state: !did ? null : fin ? "Finished" : planned ? "Unconfirmed" : "Planning", trigger: did ? null : "show", head: { by: !!did, pill: false },
        buttons: fin ? null : planned ? "dim" : "wait", ctlSay: planned && !fin ? "a teammate confirms or discards" : undefined, confirmedBy: fin ? "a teammate" : undefined, note: false,
        plan: { source: "plan-tag-warehouse", lines: [[8], [40]], phone: [[40]], wait: !planned, hot: 40, band: "plain" }, phone: ["head", "plan", "state", "ctl"] })).from("dev");
      point(o, s, AT, "trigger", after);
    },
  });

  Deck.place.stop({
    id: "manual",
    station: "manual",
    stationName: "Drift",
    title: "Drift",
    zone: "databricks",
    model: [{ at: 1, lamp: 3 }],
    cams: CAMS,
    beats: [
      {
        words: "Tuesday: someone turns off auto stop in the Databricks UI.",
        objective: "Watch: a change made outside the files",
        map: ["go none", "ping analytics"], // the minimap (34-map.js, D54)
        layer: "state",
        // (D138) Monday's pull request asks for 5 and is not merged yet: the file on `main` still says 10
        note: "It was a click, not a change in a file. The file on `main` still says to stop after 10 idle minutes (your pull request for 5 isn't merged yet), so the warehouse has drifted. It runs all night.",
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
        prevent: "Change the entry, never the UI: drift detection is the net, not the habit.",
        // (D131) Monday's side quest pays off: the tag puts the warehouse in the cost report by name
        // (D132) a verb for each figure: the report shows what was billed; $24.50 is what auto stop would
        // have cost (09:00 to 17:10, FACTS-R8 8.5.5), which no report shows
        // (D171) whose tag: Monday's side quest ("By its tag" pointed at nothing unless you recalled it); the figure as it was
        caption: "By Monday's tag, the report shows $72.00; auto stop would cost $24.50.",
        // (D94) the ⊕ line is gone (it lay on the developer once the step holds for the move): its fact is here
        // (D171) which stack, in the first sentence a phone shows, and 10 of what: the file's
        // (D172) the first sentence, all a phone shows before More, in one row: at 390x690 its two rows lay on the move's
        // chip. Which stack it planned is the second sentence's
        note: "Drift detection flagged `dev-data-science`. It planned __DECK_ENV_DEV__'s service stack overnight: ask who changed the warehouse (the audit log says) and why. If it was a mistake, a run puts the file's 10 back; if wanted, change the file.",
        mood: "crosswind",
        cam: "catch",
        zone: "spacelift",
        dur: 9,
        // (D94) spot it: the learner finds the drifted line in the plan before anything is said about it
        doit: {
          at: 0.3,
          target: "change-autostop",
          say: "Your move: tap the line that drifted",
          done: "✓ That line puts the file's 10 back.",
        },
      },
    ],
    update(s, o) {
      SCR = Deck.screens;
      const p = s.p;
      o.tags(1, 0, false);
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
      const h = U.lerp(8 + 50 / 60, 9.02, U.seq(p, 0.55, 0.95));
      const rec = o.tl.week3.atClock(Deck.cost.clock(h), 1);
      const word = { running: "Running", stopping: "Stopping", stopped: "Stopped" }[rec.unit && rec.unit.state] || "Running";
      o.units.analytics.set(Object.assign({}, MADE, rec.unit)).name(word);
      o.cost.analytics(rec, o.costSay(o.tl.week3, rec));
      const fix = U.seq(p, 0.5, 0.7);
      const wr = U.seq(p, 0.5, 0.62);
      if (wr > 0 && wr < 1) o.change.write("plug.service", "bay.analytics", wr);
      o.tie("shared", 1).tie("analytics", 1, { unit: 1 - fix });
      o.plan(U.seq(p, 0.05, 0.4), [["shared", "same"], ["analytics", "differs"]], { change: ["analytics"] });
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
      o.runStage(p < 0.5 ? 2 : p < 0.62 ? 3 : 0, { mateLine: false });
      o.creature.on("analytics").leave(U.seq(p, 0.7, 0.8));
      o.repo("config", 0.3);
      o.screen.show(SCR.run({ title: "", by: "triggered by a teammate", state: p > 0.5 ? "Finished" : "Unconfirmed", clock: "Wed 08:50", head: { by: false, pill: true }, buttons: p > 0.5 ? "dim" : "show",
        // (deck 7 round 2) the run is confirmed only after asking: the words say so beside it
        ctlSay: p > 0.5 ? "you asked: it was a mistake" : undefined,
        plan: { source: "plan-hand-change-analytics", lines: [[10], [18]], phone: [[10], [18]], hot: o.didIt() ? 10 : undefined, red: o.didIt() ? "0" : undefined, ids: { 10: "change-autostop" } }, notes: [{ t: "drift detection flagged it: the warehouse says 0, the file 10", at: "top", phone: true },
          // (Version 12 review) what a real plan prints above such a change (the captures, from tests, have no refresh)
          { t: "a real plan prints \u201cNote: Objects have changed outside of Terraform\u201d above this", at: "end", id: "drift-note" }], phone: ["head", "plan", "ctl"] })).from(null); // a teammate's run: no call-out from your monitor (deck 7 round 2: its two lines ran off behind the narration)
      if (p < 0.5) o.screen.pointer("confirm", U.seq(p, 0.3, 0.45), U.seq(p, 0.45, 0.5));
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
    model: [{ at: 2, lamp: 4 }, { at: 3, goal: 3 }],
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
        caption: "Terraform knows a warehouse by name, like `team[\"dev-data-science\"]`.",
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
          codeSrc: "This block is from another case, the module's `2.0.0` rename:",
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
        // (D107) chapter 3's questions, here as chapter 2's sit on job.13 (its own sheet, once the
        // picture has played): the week on call, in its order. The final card keeps five
        // (D125) C3.6 and C3.7 in C3.4's place: read a failed run's log, and what an apply that fails
        // leaves; C3.8, the habit that would have caught a problem met on call. C3.2 and F6 move to Go
        // deeper's sheet, so this one stays at six. Hard: one incident
        // question per encounter (H30, H31, H32) and a habit that would have prevented one (H33); H19,
        // H15, H20 and H11 move to Go deeper's Hard sheet, so this one stays at six
        // (D162) C3.9 (a state lock: never force it) in C3.6's place, the failed run; C3.11 (a setting that
        // forces a new workspace) in C3.5's, the plan that destroys: two new cases. Hard: H37 (a run Queued
        // behind the foundation stack's) for H30, after the failed runs; H32 retired (the rename's destroy is
        // asked at rename.0 and by F11)
        check: ["F4", "C3.12", "C3.9", "C3.7", "C3.1", "C3.11", "C3.8"], // (D167) C3.12: Monday's merge reaches another team
        checkHard: ["H31", "H10", "H37", "H33", "H28"], // (D117) H28: a module release that renames with no `moved` block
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
        caption: "For each problem, you first found its layer: Spacelift, Module, State.",
        // (D132) the run that failed was that afternoon's pull request run (merge.3); the run started after
        // the merge was read and confirmed (merge.1)
        note: "Monday, your runbook merge started no run, and that afternoon your next pull request's run failed. Tuesday, a click in the UI turned off auto stop. Thursday, a rename nearly deleted `dev-data-science`.",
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
      o.tags(1, 0, false);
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
        o.tags(1, U.seq(after, 0.5, 0.65), false).label("tag", after > 0.5 ? "its entry: `data-science`" : 0);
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
        o.screen.show(SCR.card({ title: "your week: four problems, four fixes", tag: ph ? "" : "each by its layer", n,
          // (D154) a phone's rows in clauses, as the wide ones: "no run: start one", "its log: write ...",
          // "drift: put ..." each left a verb to be supplied
          rows: ph ? [
            // (D155) each with its noun: "the run" pointed back to nothing, "5" counted nothing and "it" read as
            // the rename, where what you discarded was its plan. Each kept to one line at 390 wide (about 38
            // characters beside its name): "you discarded its plan, put the name back" took two
            { name: "Mon · a runbook merge", t: "it started no run, so you did", id: "row-merge" },
            { name: "Mon · a failed run", t: "you read its log and wrote 5 minutes", id: "row-failed" },
            { name: "Tue · a UI change", t: "a run put the file's 10 back", id: "row-drift" },
            { name: "Thu · a rename", t: "you discarded its plan and undid it", id: "row-rename" },
          ] : [
            { name: "Monday · a runbook merge · Spacelift", t: "it started no run: you started one and read every line before a teammate confirmed", id: "row-merge" },
            { name: "Monday · a failed run · Module", t: "its log named the module's rule, 1 to 120: you wrote the 5 you meant", id: "row-failed" },
            { name: "Tuesday · a change in the UI · State", t: "drift detection found it: a run put the file's 10 back; the file is where a change goes", id: "row-drift" },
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
      // (D131) the fix as steps: once its run has finished, a numbered card, in the note's words (as job.10's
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
