// 45-ticket.js: a ticket of your own (D139), after chapter 3 and before Mission complete. The owner
// approved a practice ticket (2026-12-04): one new ticket in the same story, done end to end by the
// learner, with less help than the chapters. Its cause is earlier in the story (the week on call's
// side quest: each warehouse tagged with its name, so the cost report shows it by name, and dev-shared
// is many teams' at once); its pay-off is the final card's summary, which names it.
//
// The stages are chapter 1's, in Trace the change's words (T1, the card's opening task): the ticket,
// a branch and the entry, the config check, the proposed run's plan, a teammate's review, the merge,
// Confirm, the warehouse's own page. Each stage is a move on a real screen (26-screens.js, from the
// example's files and the captures made by example/_capture/capture-practice.sh):
//   ticket.0  the ticket (a card), and Trace the change: put the stages in order
//   ticket.1  write the entry        example/practice/.../warehouses.yml, lines 11-13
//   ticket.2  the config check       content/captured-r8/check-config-practice-pass.txt
//   ticket.3  the pull request       its button; its checks
//   ticket.4  the proposed plan      content/captured-r8/plan-practice-proposed.txt (`1 to add`)
//   ticket.5  decide: confirm?       content/captured-r8/plan-practice-tracked.txt (`1 to add, 1 to change`)
//   ticket.6  stop and look          the same plan: the line you did not ask for (dev-shared, 0 -> 10)
//   ticket.7  the warehouse's page   dev-reports: auto stop after 10 minutes
//   ticket.8  you did a whole ticket: your own moves, in order; next, your team's reference
// ONE THING IS NOT RIGHT: between your pull request's plan and the merge, dev-shared's auto stop was
// turned off in the UI, so the tracked run's plan holds a line you did not ask for (a drift line,
// manual.1's lesson, from a real capture). The right move is to stop and look before anyone confirms.
// LESS HELP: nothing glows until the learner asks for a clue (doit.clue); no "Play it for me" (Next
// still plays a move, as everywhere: nothing blocks); the narration never says the next move. Nothing
// is marked, counted, scored or timed. The practice moves are the stop's own (`practice: true`): the
// chapters keep their seven (build.mjs).
(() => {
  const U = Deck.util, PL = Deck.place;
  const camAt = PL.camAt, PHS = PL.phonePoseAt;
  const CAM = (look, d, el, az, phone, fog) => ({ pos: camAt(look, d, el, az), look, fov: 34, fog: fog || [34, 136], phone });
  const MAP = { config: 1, wrapper: 1, admin: 1, code: 1, module: 1 };
  const MADE = { exist: 1, record: 1, state: "running" };
  const CAMS = {
    // ticket.0: the three bays, the empty one where dev-reports will stand (rename's stall pose); a
    // phone: the bays above the card
    bays: CAM([-0.2, 0.4, 1.0], 21, 22, 8, PHS([2.6, 0.6, -0.4], 15, 28, -16, -190)),
    // ticket.1, ticket.2: you at the lower left, your monitor and the config repo (path.2's deskRepo)
    deskRepo: CAM([-11.2, 0.6, 1.4], 10.5, 30, 2, PHS([-11.6, 0.5, 0.8], 10, 34, -20, 40), [30, 120]),
    // ticket.3: the config repo's branch line and `main` (path.4's deskMain)
    deskMain: CAM([-11.0, 0.4, 0.2], 9, 34, -2, PHS([-11.25, 0.4, -0.05], 8, 42, -4, 60), [30, 120]),
    // ticket.4: the service pile at the left, the bays (path.6's planBay)
    planBay: CAM([0.3, 0.4, 0.2], 13.5, 26, -6, PHS([2.6, 0.5, -0.9], 11, 30, -14, 60)),
    // ticket.5, ticket.6: the service pile and the three warehouses (rename's stall)
    stall: CAM([-4.4, 0.3, 2.4], 25, 22, 8, PHS([3.2, 0.6, -0.4], 15, 28, -16, 10)),
    // ticket.7: the new warehouse, large (path.7's newOne, one bay along)
    newOne: CAM([4.6, 0.6, -0.6], 9.5, 20, -8, PHS([5.1, 0.6, -0.8], 8.5, 24, -8, 40)),
    // ticket.8: the whole road (path.8's threeEnds)
    road: Object.assign({}, PL.cams.far, { phone: PHS([-3.5, 0.4, 0.4], 56, 66, -112, -40) }),
  };
  CAMS.baysIn = PL.closer(CAMS.bays, 0.92, 0.95);
  let SCR = null;
  // your branch, and its pull request's title (26-screens.js WORDS has chapter 1's)
  const BRANCH = "add-reports-warehouse", TITLE = "Add reports warehouse (__DECK_ENV_DEV__)";
  // a move played by Next: the drawn pointer presses the control, so the viewer sees what was done.
  // Made by the learner, or waiting: no pointer (less help than the chapters)
  const shown = (o, s, AT, target, after) => {
    if (o.didIt() === "auto") o.screen.pointer(target, 1, U.seq(after, 0, 0.06));
    else o.screen.pointer(null);
  };
  // the stop's moves, as the learner made them (90-boot.js Deck.didAt): "you", "auto" or null
  const did = (k) => (typeof Deck.didAt === "function" ? Deck.didAt(k) : "you");
  const pickOf = (k) => (typeof Deck.pickAt === "function" ? Deck.pickAt(k) : { pick: 1, revealed: false });
  // the tracked run's plan, as the step shows it (plan-practice-tracked.txt: 9 the new warehouse's
  // `#` line, 23 its name, 51 dev-shared's `#` line, 53 dev-shared's change, 55 dev-shared's name, 61 the
  // summary; a wide screen three lines (a laptop holds no more), a phone the short ones). (D140) Where
  // dev-shared's change is shown, the line over it says whose it is: on a wide screen 63, not 21 (the only
  // `#` line in sight was dev-reports', so the change read as the new warehouse's); on a phone, 67.
  // (D165) the capture's lines since the warehouse's permission sits beside it (9, 21: the two adds; the
  // screens show the warehouse's, as before, and the caption says what `2 to add` counts)
  const tracked = (st, extra) => {
    const e = extra || {};
    return SCR.run(Object.assign({ title: TITLE, by: "started by your merge", state: st, head: { by: false, pill: true }, phone: ["head", "plan", "ctl"] }, e, {
      plan: Object.assign({ source: "plan-practice-tracked", lines: [[63], [65], [73]], band: "plain" }, e.plan || {}),
    }));
  };

  Deck.place.stop({
    id: "ticket",
    station: "ticket",
    stationName: "A ticket of your own",
    title: "A ticket of your own",
    zone: "github",
    practice: true,
    cams: CAMS,
    beats: [
      {
        words: "A ticket of your own: the reports team's warehouse.",
        mood: "review",
        cam: "baysIn",
        zone: false,
        dur: 6,
        cine: { keys: [[0, "bays"], [1, "baysIn"]], bars: [0, 1] },
        // (D139) Trace the change, the final card's exercise until now, is this ticket's opening task:
        // put the stages in order before you meet them (33-check.js draws its line on the card)
        // (D162) T5 and T8 retired (C2.9's and H29's cases again). (D163) T10, a run Queued behind the foundation stack, in T9's place
        // (D167) T11, a setting's path from the YAML to Databricks, after the stages: chapter 2's option, in story order
        trace: ["T1", "T4", "T7", "T6"],
        // (D168) in Hard, T3 (the stages max_clusters met, module first) apart from T11 (its path, entry first): T3 opens,
        // and T2's stages keep their sort, T4, next to them (D130)
        traceHard: ["T2", "T4", "T7", "T6"],
        card: {
          kind: "ticket",
          // "Last chapter:", as at every boundary (D131)
          recap: "your week on call: four problems, each one found and fixed.",
          title: "The reports team's own warehouse",
          // a label, quieter than the main quest's blue: this ticket is practice, not a third main ticket
          quest: "A ticket of your own.",
          // who asks, and why now: the week on call's side quest (each warehouse tagged with its name).
          // (D164) Who asks has no name and no job title: "someone from the reports team", then "the reports team"
          youll: "Many teams share `dev-shared`, so nobody can see what one team's work costs. Someone from the reports team wants a warehouse of their own.",
          ask: "The ticket: `dev-reports` in __DECK_ENV_DEV__, size `2X-Small`, stopping after 10 idle minutes.",
          // why the practice, then how it differs: less help than the chapters
          how: "You've watched each stage; now you do them. Nothing glows or says the next move until you ask for a clue.",
        },
      },
      {
        words: "Write the `reports` entry.",
        objective: "Write the entry the ticket asks for",
        map: ["go config"],
        // (shown once the move is made: what the entry is, and why that one was copied)
        // (D154) what is the same, named: it ended "asks for the same: small, 10 minutes."
        caption: "The entry copies `shared`, which asks for the same size and auto stop.",
        // (D154) with its verb, and "Its entry" for "It": it read "[the asker]'s ticket: `dev-reports` in dev, ..."
        note: "The reports team's ticket asks for `dev-reports` in __DECK_ENV_DEV__, size `2X-Small`, stopping after 10 idle minutes. Its entry goes in the same warehouses file as `data-science`, on your branch.",
        mood: "desk",
        cam: "deskRepo",
        zone: "github",
        dur: 9,
        doit: {
          at: 0.3,
          target: "row-10",
          say: "Your move: write the `reports` entry",
          clue: "Your entry goes under the last entry in the file: tap the first empty line, 10.",
          done: "✓ `reports`: `2X-Small`, stops after 10 idle minutes.",
        },
      },
      {
        words: "Check the entry before anyone else reads it.",
        objective: "Check the entry on your own computer",
        caption: "The check knows every key name; the plan shows what each value does.",
        // (why the check, before you run it: chapter 1 taught how, path.3)
        note: "The __DECK_REPO_CONFIG_TITLE__'s config check runs on your own computer too. It finds a misspelt key in seconds, before a teammate spends time on your pull request.",
        mood: "desk",
        cam: "deskRepo",
        zone: "github",
        dur: 8,
        // (D158) before anyone else reads it, the review lens: a quiet button under the move, "Check your change
        // against the six qualities", that opens the codex at A good change (planted at job.1). Nothing is ticked
        doit: {
          at: 0.3,
          target: "cmd",
          say: "Your move: run the config check",
          clue: "The config check's command is already typed in on your own computer: tap the command.",
          done: "✓ OK: every key in your entry is one the code reads.",
        },
      },
      {
        words: "Ask for your branch to be merged.",
        objective: "Ask a teammate and the checks to look",
        map: ["go main"],
        // (D154) whose checks: "Its" had nothing before it to stand for
        caption: "The pull request's checks run, and its proposed run makes a plan.",
        note: "Your branch, `add-reports-warehouse`, holds the entry. A pull request asks to merge it into `__DECK_BRANCH__`, so the checks and a teammate see it first.",
        mood: "github",
        cam: "deskMain",
        zone: "github",
        dur: 9,
        doit: {
          at: 0.3,
          target: "open-pr",
          say: "Your move: open the pull request",
          clue: "On your branch's page in GitHub, tap the button that asks to merge your branch.",
          done: "✓ Your pull request is open; its checks run.",
        },
      },
      {
        words: "Read your pull request's plan.",
        objective: "Find what the plan would make",
        map: ["plan yard~add:spare"],
        // (D154) with its verb: it read "`1 to add`: your warehouse only."; the rest as path.4 says it
        // (D165) `2 to add`: the warehouse and, beside it, its permission (the module's warehouses file)
        caption: "`2 to add` is yours alone: the warehouse and who may use it.",
        note: "The proposed run planned your branch: nothing is made yet. A `#` line names each thing it would add, change or destroy, and the summary line counts them.",
        mood: "spacelift",
        cam: "planBay",
        zone: "spacelift",
        dur: 10,
        doit: {
          at: 0.3,
          target: "plan-name",
          say: "Your move: find what it would make",
          clue: "Your entry asks for one warehouse: tap the line with that warehouse's name.",
          also: ["plan-made"],
          miss: { "plan-sum": "That line counts the changes. Which line names what would be made?" },
          // (D164) "the name the reports team asked for" took it past 60 characters: the ticket's card says the name
          done: "✓ `dev-reports`, the name the ticket asks for: `2 to add`.",
        },
      },
      {
        // the decision: the teammate asks whether to confirm. A wrong choice shows what would have
        // happened, in plain words, and lets the learner go back (predict.whatIf, 30-ui.js); nothing is
        // marked or kept against them
        words: "The next morning: your merge's run waits for a Confirm.",
        objective: "Decide what to tell your teammate",
        map: ["go service", "plan yard~add:spare,change:shared"],
        note: "Your teammate reviewed your pull request this morning, and you merged it. The merge started a tracked run in __DECK_ENV_DEV__, and its plan waits for a Confirm.",
        mood: "spacelift",
        cam: "stall",
        zone: "spacelift",
        dur: 8,
        predict: {
          lead: "Yesterday your pull request's plan said `2 to add`. Now your merge's tracked run waits as Unconfirmed, its plan above; your teammate asks whether to confirm it.",
          q: "What do you tell your teammate?",
          options: ["Yes, confirm it", "Not yet: I'll read it all", "Discard it; I'll start over"],
          answer: 1,
          // what each wrong choice would have done, in plain words; the learner then goes back
          whatIf: [
            "Confirm applies every line of the plan, not only yours. It would also change `dev-shared`, a warehouse other teams use, and nobody has asked why.",
            null,
            "Discard throws the run away: `dev-reports` is not made. The next run plans the same lines, so you still need to read them.",
          ],
          // (D145) in the situation's own words, yesterday's `1 to add`: "your entry only adds a warehouse"
          // is ticket.6's first sentence, the next step's, which follows on from here
          why: "Today's plan also says `1 to change`, where yesterday's said only `2 to add`. A plan shows every difference on the stack, so read every line first.",
          screen: ["Unconfirmed", "Plan: 2 to add, 1 to change, 0 to destroy."],
        },
      },
      {
        words: "Read every line before anyone confirms.",
        objective: "Find the line you did not ask for",
        map: ["plan yard~add:spare,change:shared"],
        // (shown once the move is made: whose the line is, when, and that the reports team agrees to 10. D140:
        // the Confirm is ticket.7's, which says it; the audit log, how you find whose, is in the note)
        // (D164) "the reports team" for the name took it to 84 of 70. `dev-shared` stays named (on a wide screen
        // the change read as the new warehouse's: D140's review), so "this morning" gives way: ticket.5 already
        // dates it, yesterday's plan against this morning's run
        // (D171) set it where: a click in the UI ("set" read as a file change, and the reports team had only asked for a
        // warehouse)
        caption: "`dev-shared`'s 0 was a UI click by the reports team; they agree to 10.",
        note: "Your entry adds only a warehouse and who may use it. Any other line needs a reason: find what caused it and whose it is before anyone confirms. For a click, the audit log says who.",
        mood: "spacelift",
        cam: "stall",
        zone: "spacelift",
        dur: 12,
        doit: {
          at: 0.3,
          target: "plan-change",
          say: "Your move: find the line not yours",
          clue: "Start with the summary, `1 to change`: your entry only adds, so find the line that changes something.",
          also: ["plan-changed", "plan-whose"],
          miss: { "plan-sum": "That line counts the changes. Which line shows the change?", "plan-mine": "That warehouse is yours: you asked for it. What else would change?" },
          // (D154) with its verb: it read "auto stop, 0 back to 10"
          done: "✓ It puts `dev-shared`'s auto stop back to 10: not yours.",
        },
      },
      {
        words: "Check the warehouse's own page.",
        objective: "Check it is there, as the reports team asked",
        map: ["go none"],
        caption: "A finished run is not proof: the warehouse's page shows what arrived.",
        note: "Your teammate confirmed, and the run finished: Terraform made `dev-reports` and put `dev-shared`'s 10 back. The warehouse's own page in Databricks shows what it really has.",
        mood: "build",
        cam: "newOne",
        zone: "databricks",
        dur: 9,
        doit: {
          at: 0.3,
          target: "autostop",
          // (D164) "what the reports team asked for" is past 36 characters: the ticket is what they asked
          say: "Your move: check the ticket's ask",
          clue: "The reports team asked for a warehouse that stops after 10 idle minutes: tap that setting.",
          // (D154) with its verb: it read "Auto stop after 10 minutes, as [the asker] asked."
          done: "✓ It stops after 10 idle minutes, as the reports team asked.",
        },
      },
      {
        words: "You did a whole ticket.",
        taughtLater: { "in order": "Plain English, first to last; job.13, in the next level, teaches order, the rule behind it" },
        objective: "Watch: your own moves, in order",
        map: ["go none"],
        caption: "Next: your team's reference.",
        // (D140) the reference named in the final card's words (its last line): your team's own notes on these
        // repos, which your teammate gives you once Mission complete is done. The deck stays a place to look
        // things up: Look it up and the checklist, in the codex
        note: "Your team's reference is your team's own notes on these repos and stacks: after Mission complete, ask your teammate for it. Keep this deck open to look things up.",
        mood: "review",
        cam: "road",
        zone: false,
        dur: 12,
        // "Do it again" (30-ui.js): the same ticket from its card, every move waiting again
        again: true,
        // (D149) the page this step plants, a quiet button under Do it again that opens the codex at it (the
        // brief: "a link from ticket.8 to the page, not more words"); the narration is unchanged
        book: "check how your team does it",
        // (D140) when most moves were played by Next, not the learner's (Deck.practiceMine), the headline and
        // the goal say what is true: the ticket was seen, its stages in order (30-ui.js; the rows drop "shown for you")
        seen: { words: "You saw a whole ticket.", objective: "Watch: its stages, in order" },
      },
    ],
    update(s, o) {
      SCR = Deck.screens;
      const p = s.p, b = s.beat;
      o.units.analytics.set(MADE);
      // dev-reports stands only once the run has applied (ticket.6's end)
      const made = b >= 7 || (b === 6 && o.didIt() !== null && p >= 0.62);
      o.units.spare.set(made ? MADE : { exist: 0, record: 0 }).name(made ? "dev-reports" : false);
      o.units.shared.set({ state: "running" });
      if (b === 0) {
        // the card's picture: the three bays, the third empty where the new warehouse will stand
        o.focus({ databricks: 1, azure: 0.5, spacelift: 0.2, github: 0.2 });
        o.subject(["unit.shared", "unit.analytics", "unit.spare"]);
        o.tie("shared", 1).tie("analytics", 1);
        o.bay("spare", U.seq(p, 0.2, 0.6));
        o.queries("shared", 2 * U.seq(p, 0.3, 0.95));
        return;
      }
      if (b === 1) {
        // you write the entry: its three lines type in under data-science's, on your branch
        const AT = 0.3, after = U.seq(p, AT, 1), ty = after > 0 ? U.seq(after, 0, 0.4) : null;
        o.focus("github").desks("github");
        o.subject(["repo.config"]);
        o.dev.pose(after > 0 ? "typing" : "reading").you(1).typed(ty == null ? 0 : ty);
        o.change.record({});
        if (after > 0) o.entry("config.branch", { a: U.seq(after, 0, 0.06), bars: Math.max(1, Math.ceil(3 * U.seq(after, 0, 0.4) - 0.001)), label: after < 0.9 ? "your entry" : 0 });
        o.nameTag(after > 0.42 ? "dev-reports" : null, "tile", U.seq(after, 0.42, 0.5));
        o.label("code", 0); // (the entry's file is the subject; the runbook repo's plate waits for no step here)
        o.screen.show(SCR.editor({ source: "warehouses.yml-practice", range: [4, 12], above: false, phone: [4, 5, 6, 10, 11, 12], typed: [10, 11, 12], ghost: true, typing: ty,
          branch: BRANCH, title: "__DECK_REPO_CONFIG_TITLE__ · __DECK_ENV_DEV__ · warehouses.yml", gloss: after > 0.45 && !o.isPhone() ? { 10: "→ `dev-reports`" } : undefined })).from("repo.config");
        shown(o, s, AT, "row-10", after);
        return;
      }
      if (b === 2) {
        // the config check on your own computer: the command waits, typed; your tap runs it
        const AT = 0.3, after = U.seq(p, AT, 1);
        o.focus("github").desks("github");
        o.subject(["repo.config"]);
        o.dev.pose(after > 0 ? "typing" : "reading").you(1);
        o.change.record({});
        o.entry("config.branch", { a: 1, label: after >= 0.3 ? "your entry · ✓ config check" : "your entry" });
        o.nameTag("dev-reports", "tile", 1); // (the tile's first row is the entry's own name: `reports:`)
        o.label("config", 0).label("code", 0); // (the screen is your computer's: no repo plates beside it, as many-labels asks)
        o.screen.show(SCR.localCheck({ source: "check-config-entry-pass", typing: 1, out: after >= 0.15 })).from(null);
        shown(o, s, AT, "cmd", after);
        return;
      }
      if (b === 3) {
        // the pull request: opened by your tap, then its check and its proposed run
        const AT = 0.3, after = U.seq(p, AT, 1), opened = o.didIt() !== null;
        o.focus("github").desks("github");
        o.subject(["repo.config"]);
        o.dev.pose(after > 0 ? "reading" : "typing").you(1);
        o.mate.show(1);
        o.change.record({});
        const chk = U.seq(after, 0.15, 0.4), run = U.seq(after, 0.35, 0.7);
        if (chk > 0 && chk < 1) o.change.read([-11.95, 0.45, -0.3], [-10.55, 0.45, -0.3], chk);
        o.entry("config.branch", { a: 1, label: chk >= 1 ? "your entry · ✓ check" : "your entry" });
        o.nameTag("dev-reports", "tile", 1);
        o.screen.show(SCR.pullRequest({ title: TITLE, branch: BRANCH, diff: false, open: opened ? undefined : "wait", state: "Open", review: "waiting",
          checks: [{ state: chk > 0.5 ? "passed" : "queued", namePhone: "config check", source: "check-config-entry-pass" }],
          spacelift: { state: run > 0.5 ? "2 to add" : "in progress", dim: true }, phone: ["title", "check", "spacelift", "review"] })).from("dev");
        shown(o, s, AT, "open-pr", after);
        return;
      }
      if (b === 4) {
        // your pull request's proposed run: its plan (nothing applied); then a teammate reviews and you merge
        const AT = 0.3, after = U.seq(p, AT, 1), d = o.didIt();
        o.focus({ spacelift: 1, databricks: 1, azure: 0.6, github: 0.5 }).desks("spacelift");
        o.subject(["stack.service", "unit.spare"]);
        o.dev.pose("reading").you(1);
        o.change.record({});
        o.plan(U.seq(p, 0.04, 0.3), [["shared", "same"], ["analytics", "same"], ["spare", "empty"]], { add: "spare" });
        o.nameTag(p > 0.3 ? "dev-reports" : null, "spare", U.seq(p, 0.3, 0.4));
        if (p > 0.3) o.units.spare.name("planned, not made");
        o.screen.show(SCR.run({ kind: "Proposed run", title: TITLE, by: "your pull request", state: "Finished", head: { by: false, pill: true }, buttons: null,
          plan: { source: "plan-practice-proposed", lines: [[20], [34], [62]], phone: [[34], [62]], hot: d ? 34 : undefined, band: "plain", ids: { 20: "plan-made", 34: "plan-name", 62: "plan-sum" } },
          phone: ["head", "plan"] })).from("dev");
        shown(o, s, AT, "plan-name", after);
        return;
      }
      if (b === 5) {
        // the tracked run waits; its plan holds one line more than yours. The picture says nothing about
        // it before the answer (dev-shared's edges turn amber only as the plan's summary does)
        o.focus({ spacelift: 1, databricks: 1, azure: 0.5, github: 0.4 }).desks("spacelift");
        o.subject(["stack.service", "unit.shared", "unit.spare"]);
        o.mate.show(1);
        if (o.isMid()) o.dev.away(1);
        else o.dev.pose("reading").you(1);
        o.links(Object.assign({ watched: 1 }, MAP), 0.3);
        o.runStage(2);
        o.plan(U.seq(p, 0.05, 0.45), [["shared", "differs"], ["analytics", "same"], ["spare", "empty"]], { add: "spare", change: ["shared"] });
        // after the answer: you read it, and the summary is banded amber (look again: 1 to change)
        if (o.answered()) o.dev.pose("reading").you(1);
        o.label("service", o.answered() ? "your run · you said: not yet" : "your run · Unconfirmed");
        o.screen.show(tracked("Unconfirmed", { buttons: "dim", ctlSay: o.answered() ? "you said: not yet" : "your teammate asks: confirm?", plan: { lines: [[21], [73]], phone: [[73]], hot: o.answered() ? 73 : undefined, band: "amber" } })).from(null);
        return;
      }
      if (b === 6) {
        // you read every line and find the one that is not yours; then your teammate confirms, and both apply
        const AT = 0.3, after = U.seq(p, AT, 1), d = o.didIt();
        o.focus({ spacelift: 1, databricks: 1, azure: 0.5, github: 0.4 }).desks("spacelift");
        o.subject(["stack.service", "unit.shared", "unit.spare"]);
        o.mate.show(1);
        o.dev.pose("reading").you(1);
        o.runStage(d && after >= 0.3 ? (after < 0.6 ? 3 : 0) : 2, { confirm: U.seq(after, 0.25, 0.35) });
        o.plan(1, [["shared", "differs"], ["analytics", "same"], ["spare", "empty"]], d && after >= 0.6 ? {} : { add: "spare", change: ["shared"] });
        const fin = d && after >= 0.6;
        o.screen.show(tracked(fin ? "Finished" : d && after >= 0.3 ? "Applying" : "Unconfirmed", {
          buttons: fin || (d && after >= 0.3) ? null : "dim", confirmedBy: fin ? "a teammate" : undefined, ctlSay: fin || (d && after >= 0.3) ? undefined : "you said: not yet",
          plan: { lines: [[63], [65], [73]], phone: [[35], [65], [67], [73]], hot: d ? 65 : undefined, ids: { 35: "plan-mine", 63: "plan-changed", 65: "plan-change", 67: "plan-whose", 73: "plan-sum" } } })).from(null);
        shown(o, s, AT, "plan-change", after);
        return;
      }
      if (b === 7) {
        // the warehouse's own page: dev-reports, as asked. (D140) The whole Auto Stop row takes the tap: the reports team asked
        // for 10 minutes, so "10" is what a learner taps, and the box alone was 18px
        const AT = 0.3, after = U.seq(p, AT, 1);
        o.focus({ databricks: 1, azure: 0.5 });
        o.subject(["unit.spare"]);
        o.queries("spare", 0.9 * U.seq(p, 0.5, 0.95));
        o.screen.show(SCR.warehouse({ name: "dev-reports", state: "running", size: "2X-Small", autoStop: { on: true, mins: 10 }, scaling: { min: 1, max: 1 }, hot: o.didIt() ? "autostop" : undefined, tapRow: true })).from(null);
        shown(o, s, AT, "autostop", after);
        return;
      }
      // ticket.8: your own moves, in order, one row a stage, lit in turn
      o.focus({ github: 0.7, spacelift: 0.8, databricks: 1, azure: 0.5 });
      o.subject(["unit.shared", "unit.analytics", "unit.spare"]);
      o.tie("shared", 1).tie("analytics", 1);
      o.light("afternoon", U.seq(p, 0.1, 0.9));
      const ph = o.isPhone(), n = p < 0.05 ? 0 : Math.min(5, 1 + Math.floor(U.seq(p, 0.05, 0.6) * 5));
      const you = (k) => did(k) === "you";
      const dc = pickOf("ticket.5"), waited = dc.pick === 1 && !dc.revealed;
      // a row's words: what you did, or for a move Next played, "shown for you" (honest, never a mark).
      // (D140) When most moves were Next's (the headline then says "You saw a whole ticket."), the rows are
      // the stages as they went, with no "shown for you" on each (it read as a list of what was not done)
      const m = typeof Deck.practiceMine === "function" ? Deck.practiceMine("ticket") : { mine: 1, total: 1 };
      const seen = m.mine * 2 < m.total;
      const said = (mine, yes, no) => (mine ? yes : seen ? no : "shown for you: " + no);
      const two = (a, b) => a + "; " + b;
      o.screen.show(SCR.card({ title: ph ? "your ticket, in order" : "your ticket: the reports team's warehouse", tag: ph ? "" : seen ? "its stages" : "your own moves", n: Math.min(5, n),
        rows: ph ? [
          { name: "1 · The entry", t: said(you("ticket.1"), "you wrote `reports`", "the entry"), id: "row-entry" },
          { name: "2 · The check", t: said(you("ticket.2"), "you ran it: OK", "it passed"), id: "row-check" },
          // (D154) each row a clause that names its thing, as the wide rows: "opened", "the other line" and
          // "10 minutes" each left a word to be supplied
          { name: "3 · Pull request", t: two(said(you("ticket.3"), "you opened it", "it was opened"), said(you("ticket.4"), "you read its plan", "its plan")), id: "row-pr" },
          { name: "4 · Before Confirm", t: said(waited && you("ticket.6"), "you waited and found `dev-shared`", "the line not yours"), id: "row-wait" },
          { name: "5 · Its page", t: said(you("ticket.7"), "you saw it stops after 10 minutes", "it stops after 10 minutes"), id: "row-page" },
        ] : [
          { name: "1 · The entry", t: said(you("ticket.1"), "you wrote `reports`: `2X-Small`, stops after 10 idle minutes", "the `reports` entry"), id: "row-entry" },
          { name: "2 · The config check", t: said(you("ticket.2"), "you ran it yourself: OK, every key is one the code reads", "it passed"), id: "row-check" },
          { name: "3 · The pull request and its plan", t: two(said(you("ticket.3"), "you opened it", "it was opened"), said(you("ticket.4"), "you found `dev-reports` in its plan, `2 to add`", "its plan, `2 to add`")), id: "row-pr" },
          { name: "4 · Before Confirm", t: said(waited && you("ticket.6"), "you said not yet, read every line and found `dev-shared`'s auto stop", "the line that was not yours"), id: "row-wait" },
          { name: "5 · Its own page", t: said(you("ticket.7"), "you checked it: auto stop after 10 minutes, as the reports team asked", "auto stop after 10 minutes"), id: "row-page" },
        ] })).from(null);
    },
  });
})();
