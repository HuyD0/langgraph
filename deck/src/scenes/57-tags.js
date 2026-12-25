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
    id: "merge",
    station: "merge",
    stationName: "Tag every warehouse",
    title: "Tag every warehouse",
    zone: "github",
    optional: true,
    level: "next",
    model: [],
    cams: CAMS,
    beats: [
      {
        // (D111) the question stands on its own: its card says what merged and where; the headline is
        // the event, the ask is the card's. (D112) and which repo the stacks watch, in chapter 1's words
        words: "Next, you merge another runbook change.",
        objective: "Predict what your runbook merge starts",
        // (D88) a ticket for the change, and the point said: what follows a code merge, not the tag
        // (D131) a side quest, never a second main ticket; its pay-off is Tuesday's cost by name (manual.1)
        caption: "Cost reports can't show each warehouse by name yet, so you give each one a label with its name.",
        // (D152) every sentence here says what a tag is: a label, for cost reports; merge.1 teaches the word
        taughtLater: {
          tag: "Each sentence here says what a tag is, a label for cost reports, or follows one that does; merge.1, next, teaches the word",
        },
        map: ["go runbook", "ping runbook", "reach prod~unchecked"], // the minimap (34-map.js, D54)
        // (D154) "The change is small": it read "A small change; what matters is what follows."
        note: "You tag each warehouse in the runbook code: a label, `warehouse = <its name>`. The change is small; what matters is what follows. You merge it.",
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
          lead: "So cost reports name each warehouse, you merge a label on each, called a tag, into the __DECK_REPO_RUNBOOK_TITLE__. Each of your stacks has settings like the ones on screen.",
          q: "Which stack starts a run when you merge this change?",
          wrong: ["The service stack watches a different file. Compare the two repositories.", "Shared code can reach every stack later. Check which repository starts a run now.", null],
          clue: "Which repo do the stacks' settings name, and which repo did you merge into?",
          screen: ["__DECK_ENV_DEV__'s service stack · its settings", "repository · __DECK_REPO_CONFIG_TITLE__", "branch · __DECK_BRANCH__", "folder · environments/__DECK_ENV_DEV__/"],
          options: ["The service stack", "Every stack", "None of the stacks"],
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
        check: ["C3.12"], checkHard: ["F10"], ticket: "Who else uses the code?",
        words: "Start the run and read the whole plan.",
        objective: "Start the run and read the whole plan",
        map: ["go service", "plan yard~change:shared,change:analytics", "ping none"], // the minimap (34-map.js, D54)
        // (D154) who checked, and what the lines are, in a sentence: it read "Every line checked: your tags only."
        caption: "Check that only your tags change before a teammate confirms.",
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
        // (D168) other teams' stacks too, as job.11's blast radius taught: C3.12 asks it on this chapter's card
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
          done: "✓ You started the run. Check the plan when it appears.",
        },
      },
      // (D72) the rule taught on its own step: a plan's lines that are not yours, sorted by cause
      {
        check: ["F4"], checkHard: ["H47"], ticket: "Extra changes in a plan",
        words: "Flip side: a teammate's unrun merge is in your plan.",
        objective: "Watch: who owns each line, before Confirm",
        map: ["go service", "plan yard~change:shared,change:analytics", "ping none"],
        caption: "Your next plan also shows their runbook change. Don't confirm yet. Changes like these reach every team, so pair with a teammate on your first one.",
        layer: "spacelift",
        // (D149) what to tell them. "whoever confirms", as merge.1 says: DevOps confirm prod's runs, but the
        // deck does not name who confirms UAT's (the team page's second row asks)
        prevent: "Start your run when you merge; tell whoever confirms UAT and prod your lines.",
        note: "You have met a line that was not yours. Here the cause is a teammate's runbook merge that no run has applied yet. Ask them to read the plan: Confirm if they say it's right, otherwise Discard.",
        mood: "spacelift",
        cam: "mergeRun",
        zone: "spacelift",
        dur: 14,
        recap: "To add an option: module (accept, test, release), runbook code (a default that changes nothing, plan, merge, run), then the entry.",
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
      // The caption asks for a check, so the plan shows each warehouse and the tag it gets.
      const fin = after > 0.78, planned = after > 0.24;
      o.screen.show(SCR.run({ title: "", state: !did ? null : fin ? "Finished" : planned ? "Unconfirmed" : "Planning", trigger: did ? null : "show", head: { by: !!did, pill: !!did },
        buttons: fin ? null : planned ? "dim" : "wait", ctlSay: planned && !fin ? "a teammate confirms or discards" : undefined, confirmedBy: fin ? "a teammate" : undefined, note: false,
        plan: { source: "plan-tag-warehouse", lines: [[15, 17], [31, 33], [40]], phone: [[17], [40]], join: [[16, 17], [32, 33]],
          plain: { 17: "`~ dev-data-science` and `~ dev-shared` · each adds a `warehouse` tag" }, wait: !planned, hot: 40, band: "plain" }, phone: ["head", "plan", "ctl"] })).from("dev");
      point(o, s, AT, "trigger", after);
    },
  });

})();
