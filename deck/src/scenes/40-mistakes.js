// 40-mistakes.js: Chapter 3, goal 3: three mistakes, and how to spot them (ROUND8-OVERVIEW 8, trouble.0 to rename.2).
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
    codeMerge: Object.assign({}, PL.cams.previewDesk, { phone: PHS([-7.2, 0.3, 0.6], 25, 40, -6, 50) }),
    // manual.0 (deck 7 round 3: a phone pulled back so dev-analytics' thread is in the frame: dashed amber
    // where it drifted, beside dev-shared's solid one)
    night: CAM([4.6, 1.0, -0.3], 14, 20, -8, PHS([3.6, 0.6, 0.2], 15, 28, -10, 40)),
    catch: CAM([-2.2, 0.2, 2.6], 20, 21, -10, PH([-0.4, 1.0, 0.4], 24, 28, -38)),
    // rename.0, rename.1: the service pile, two bays, dev-analytics' front left whole (the stall)
    // (deck 7: a phone holds dev-analytics higher, clear of the narration, so what Confirm would do shows)
    stall: CAM([-4.4, 0.3, 2.4], 25, 22, 8, PHS([3.2, 0.6, -0.4], 15, 28, -16, 30)),
    renameFrom: CAM([-7.0, 0.6, 0.8], 15, 32, -8, PH([-7.6, 0.6, 0.2], 24, 46, 62)),
    // (review S10) a phone: path.7's pose, the config repo at the bottom and dev-analytics at the top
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
  // (rename.1 wide: the push leans toward dev-analytics, at the right of the stall pose)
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
    stationName: "Three mistakes",
    title: "Three mistakes",
    cams: CAMS,
    beats: [
      {
        words: "Chapter 3: three mistakes, and how to spot them.",
        mood: "review",
        cam: "creatureCardIn", // (D53) where its cutscene comes to rest
        zone: false,
        dur: 6,
        // (D53) a title card: bars throughout, one slow push as the creature walks in
        cine: { keys: [[0, "creatureCard"], [1, "creatureCardIn"]], bars: [0, 1] },
        card: {
          kind: "chapter",
          goal: 3,
          title: "Three mistakes, and how to spot them",
          youll: "Each costs money or harms a warehouse a team uses. You'll see how to spot each in a plan, and what to do; a red creature marks it.",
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
    stationName: "After a code merge",
    title: "After a code merge",
    zone: "github",
    model: [{ at: 1, lamp: 1 }],
    cams: CAMS,
    beats: [
      {
        words: "You merge a runbook change. Which run starts by itself?",
        caption: "Your change tags each warehouse with its entry's name.",
        map: ["go runbook", "ping runbook", "reach prod~unchecked"], // the minimap (34-map.js, D54)
        note: "The next week you check your branch's plan, then merge a small runbook change: it gives each warehouse a tag, a label with its entry's name. Then you go to lunch without starting anything.",
        mood: "github",
        cam: "codeMerge",
        zone: "github",
        dur: 8,
        predict: {
          options: ["The service stack's run", "Every stack's run", "No run at all"],
          answer: 2,
          why: "A config merge starts runs; a runbook merge starts none, as in chapter 2. Your change waits, then goes out unchecked inside the next run anyone starts, in any environment, prod too.",
        },
      },
      {
        words: "After a runbook merge, start __DECK_ENV_DEV__'s run and read it all.",
        map: ["go service", "plan yard~change:shared,change:analytics", "ping none"], // the minimap (34-map.js, D54)
        caption: "Waiting ships it unchecked. Its plan: `2 to change`, your tag only.",
        note: "No run started: a runbook merge starts none. Wait, and your code goes out unchecked inside someone else's change. Start __DECK_ENV_DEV__'s run now and read its whole plan; UAT's and prod's next plans show it too.",
        mood: "spacelift",
        cam: "mergeRun",
        zone: "spacelift",
        dur: 13,
        doit: {
          at: 0.34,
          target: "trigger",
          say: "Your move: start the run",
          done: "✓ You started the run. Its plan shows only your change.",
        },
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
        if (o.answered()) o.creature.on("main.code").enter(U.seq(k, 0.3, 0.8));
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
    model: [{ at: 1, lamp: 2 }],
    cams: CAMS,
    beats: [
      {
        words: "Tuesday: someone turns off auto stop in the Databricks UI.",
        map: ["go none", "ping analytics"], // the minimap (34-map.js, D54)
        note: "It was a click, not a change in a file. The file still says to stop after 10 idle minutes, so the warehouse has drifted from it. It runs all night.",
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
          means: "when what's really there no longer matches the files and the record; a click in the UI is the usual cause",
        },
      },
      {
        words: "The next plan shows the manual change.",
        map: ["plan analytics~drift:analytics", "ping none"], // the minimap (34-map.js, D54)
        caption: "It cost $72.00 since Tue 09:00; with auto stop it would be $24.50.",
        note: "Nothing alerts you to drift, but the next plan shows it. Ask who made the change and why. If it was a mistake, Confirm sets 10; if the team wants it, change the file.",
        mood: "crosswind",
        cam: "catch",
        zone: "spacelift",
        dur: 9,
        explore: {
          "name.analytics": "Who switched it off? The Databricks audit log shows who changed what.",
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
        o.units.analytics.set(Object.assign({}, MADE, rec.unit)).name(saved ? "dev-analytics · drifted from its file" : "Running");
        // (D53) the freeze-frame's vignette and impact lines centre on the creature and the counter above it
        if (o.raw.units.analytics) Deck.cine.focus(o.raw.units.analytics.group.parent, o.raw.units.analytics.at("top"));
        o.cost.analytics(rec, o.costSay(o.tl.week3, rec));
        o.light("deepnight", U.seq(p, 0.55, 0.95));
        const wed = p >= 0.6;
        o.screen.show(SCR.warehouse({ name: "dev-analytics", state: "running", autoStop: { on: !off, mins: 10 }, mistake: saved || undefined, save: saved ? "Saved" : p >= 0.21 ? "pressed" : "Save",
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
      o.creature.on("analytics").leave(U.seq(p, 0.7, 0.8));
      o.repo("config", 0.3);
      o.screen.show(SCR.run({ title: "", by: "triggered by a teammate", state: p > 0.5 ? "Finished" : "Unconfirmed", clock: "Wed 08:50", head: { by: false, pill: true }, buttons: p > 0.5 ? "dim" : "show",
        // (deck 7 round 2) the run is confirmed only after asking: the words say so beside it
        ctlSay: p > 0.5 ? "you asked: it was a mistake" : undefined,
        plan: { source: "plan-hand-change-analytics", lines: [[10], [18]], phone: [[10], [18]], hot: 10, red: "0", ids: { 10: "change-autostop" } }, notes: [{ t: "the warehouse says 0 (off), the file 10", at: "top", phone: true },
          // (Version 12 review) what a real plan prints above such a change (the captures, from tests, have no refresh)
          { t: "a real plan prints \u201cNote: Objects have changed outside of Terraform\u201d above this", at: "end", id: "drift-note" }], phone: ["head", "plan", "ctl"] })).from(null); // a teammate's run: no call-out from your monitor (deck 7 round 2: its two lines ran off behind the narration)
      if (p < 0.5) o.screen.pointer("confirm", U.seq(p, 0.3, 0.45), U.seq(p, 0.45, 0.5));
    },
  });

  Deck.place.stop({
    id: "rename",
    station: "rename",
    stationName: "A rename",
    title: "A rename",
    zone: "spacelift",
    model: [{ at: 2, lamp: 3, goal: 3 }],
    cams: CAMS,
    beats: [
      {
        words: "A teammate renamed an entry. What do you do with the run?",
        map: ["ping config", "plan yard~destroy:analytics,add:spare"], // the minimap (34-map.js, D54)
        note: "Thursday, a teammate renamed the entry `analytics` to `analytics-team`. Its pull request's plan showed the destroy, but nobody caught it, and it merged. Its tracked run waits for you, while the analytics team uses `dev-analytics`.",
        mood: "held",
        cam: "stall",
        zone: "spacelift",
        dur: 8,
        predict: {
          options: ["Confirm: it's only a rename", "Confirm, then rename it back", "Discard the run"],
          answer: 2,
          why: "The plan would destroy `analytics`, the warehouse `dev-analytics`: a new entry name means a new warehouse. Confirm deletes the one the analytics team uses, and renaming back only makes another; Discard changes nothing.",
        },
      },
      {
        words: "Discard the run: dev-analytics is not deleted.",
        caption: "Terraform knows a warehouse by its entry's name: new name, new one.",
        map: ["plan none"], // the minimap (34-map.js, D54)
        note: "Discard throws the run away, so nothing changes in Databricks. But the new name is still in the __DECK_REPO_CONFIG_TITLE__, so the next run plans the same delete.",
        mood: "held",
        cam: "stall",
        zone: "spacelift",
        dur: 9,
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
          tag: "Renaming an entry safely is a later topic: Terraform must be told it's the same warehouse.",
        },
      },
      {
        words: "Put the old name back in the __DECK_REPO_CONFIG_TITLE__.",
        map: ["go config", "go service", "plan yard", "ping none"], // the minimap (34-map.js, D54)
        caption: "The next plan says `No changes.`",
        note: "Tell your teammate, and put the old name back in a pull request: its plan says `No changes`. Once it is merged, its tracked run says `No changes` too, so there is nothing to confirm.",
        mood: "review",
        cam: "fix",
        camFrom: "renameFrom",
        zone: "spacelift",
        dur: 16,
      },
    ],
    update(s, o) {
      SCR = Deck.screens;
      const p = s.p, b = s.beat;
      o.units.analytics.set(MADE);
      o.units.shared.set({ state: "running" });
      o.tags(1, 0, false);
      const plan = (st, ctl, btns) => SCR.run({ title: "", by: "started by their merge", state: st, head: { by: false, pill: true }, buttons: btns || (st === "Unconfirmed" ? "show" : null), ctlSay: ctl, confirmPlain: true,
        plan: { source: "plan-rename-key", lines: [[9], [100]], phone: [[9], [100]], hot: 9, plain: { 9: "`analytics` will be destroyed" } }, phone: ["head", "plan", "ctl"] });
      if (b === 0) {
        o.focus({ spacelift: 1, databricks: 1, azure: 0.5 }).desks("spacelift");
        o.subject(["stack.service", "unit.analytics", "unit.spare"]);
        // the renamed entry, its tag now analytics-team, rides in on the line the service stack watches
        // (V9, D56: no admin stack on the way); the warehouse's own name pulls loose
        const rideIn = U.seq(p, 0.02, 0.2);
        if (rideIn < 1) o.entry({ from: { ride: "watched.service", k: 0.8 }, to: "service.entry", k: rideIn, hop: 0.4 }, { tag: null, label: "the renamed entry" });
        o.nameTag(rideIn < 1 ? "analytics-team" : "analytics", rideIn < 1 ? "tile" : "analytics", rideIn < 1 ? 1 : 1 - U.seq(p, 0.3, 0.45));
        o.plan(U.seq(p, 0.05, 0.45), [["shared", "same"], ["analytics", "differs"]], {});
        o.tie("shared", 1).tie("analytics", 1, { file: U.seq(p, 0.3, 0.4) });
        const t = o.answeredFor(), k = t < 0 ? 0 : Math.min(1, t / 4);
        o.units.analytics.set({ leaving: k }).name(k > 0.05 ? "if Confirmed: dev-analytics deleted" : "dev-analytics · in use");
        o.units.spare.set({ exist: 0, plan: U.seq(k, 0.3, 1) }).name(k > 0.5 ? "if Confirmed: a new dev-analytics-team" : false);
        if (k > 0.5) o.nameTag("analytics-team", "spare", U.seq(k, 0.5, 0.8));
        o.queue("analytics", 4, 1, { stall: k });
        if (o.answered()) o.creature.on("analytics").enter(k);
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
        o.units.analytics.set({ leaving: 1 - k }).name(k > 0.5 ? "Running" : "if Confirmed: dev-analytics deleted");
        o.units.spare.set({ exist: 0, plan: 1 - k });
        if (k < 0.1) o.units.spare.name("if Confirmed: a new dev-analytics-team");
        o.queue("analytics", 4, 1 + 3 * U.seq(after, 0.4, 0.95), { stall: 1 - k });
        o.tags(1, U.seq(after, 0.5, 0.65), false).label("tag", after > 0.5 ? "name in the file: `analytics`" : 0);
        // (a phone: the warehouse's own name "Running" and the file's name tag already stand over it; a
        // third, blue name tag only piled up on the roof)
        if (!o.isPhone()) o.nameTag("dev-analytics", "analytics", U.seq(after, 0.55, 0.7));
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
      o.focus({ github: 1, spacelift: 1, databricks: 1, azure: 0.5 }).desks("spacelift");
      o.subject(["repo.config", "stack.admin", "stack.service", "unit.analytics"]);
      o.links(Object.assign({ watched: 1 }, MAP), 0.3);
      // (V9, ROUND8.md D56, brief C.1 and C.2) your fix is a config pull request; its proposed run's
      // plan says No changes (the warehouse never lost its name). It merges, your entry, its name
      // analytics again, rides the line the service stack watches, and the merge's own tracked run
      // plans No changes too: nothing to confirm. (review S10) the pull request lands once the
      // camera has come to rest
      const land = U.seq(p, 0.1, 0.16), merged = U.seq(p, 0.36, 0.42);
      o.pr("config", land, merged > 0 ? "merged" : "open", merged);
      o.label("pr", p > 0.18 && p < 0.4 ? "your fix · its plan: No changes" : 0);
      // your fix: the entry rides from the config repo to the service stack
      const f1 = U.seq(p, 0.42, 0.56), f2 = U.seq(p, 0.56, 0.62);
      if (p >= 0.42 && f2 < 1) o.entry(f1 < 1 ? { ride: "watched.service", k: f1 } : { from: { ride: "watched.service", k: 1 }, to: "service.entry", k: f2, hop: 0.3 }, { label: "your fix" });
      else if (f2 >= 1) o.entry("service.entry", { a: 1 - U.seq(p, 0.66, 0.72) });
      if (p >= 0.42) o.nameTag("analytics", "tile", f2 >= 1 ? 1 - U.seq(p, 0.66, 0.72) : 1);
      const started = p >= 0.62, pk = U.seq(p, 0.64, 0.9);
      o.plan(pk, [["shared", "same"], ["analytics", "same"]], {});
      o.tie("shared", 1).tie("analytics", 1, { file: 1 - U.seq(p, 0.9, 0.97) });
      // (D53) the creature waits on the config repo's files, where the rename still is, and leaves as the thread re-ties
      o.creature.on("repo.config").enter(U.seq(p, 0, 0.08)).leave(U.seq(p, 0.92, 0.98));
      // (a phone's wide frame draws it small at the picture's foot: it says why it is back)
      if (o.isPhone() && p > 0.04 && p < 0.36) o.label("creature", "still merged: the rename");
      o.label("service", 1);
      o.agree("analytics", U.seq(p, 0.88, 0.98));
      o.units.analytics.name(p > 0.9 ? "dev-analytics · matches its file again" : "dev-analytics · Running");
      o.dev.pose(p < 0.36 ? "typing" : "reading").you(1);
      // the merge's tracked run: no run until the merge, then Planning, then Finished with No changes
      // (its rows kept from the step's start, so the docked screen keeps its height on a phone)
      const fin = pk >= 0.72;
      o.screen.show(SCR.run({ title: started ? "Put back the name analytics" : "", by: started ? "started by the merge" : "\u00a0", state: !started ? null : fin ? "Finished" : "Planning", head: { by: started, pill: started },
        buttons: fin ? null : "wait", ctlSay: fin ? "No changes: nothing to confirm" : undefined,
        plan: { source: "plan-no-changes", lines: [[2]], phone: [[2]], wait: pk < 0.7, hot: 2, band: "plain" }, phone: ["head", "plan", "ctl"] })).from("dev");
    },
  });
})();
