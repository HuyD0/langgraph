// 50-end.js: Mission complete, the final card (ROUND8-OVERVIEW 1.4, 8, end.0).
// Words: ROUND8-OVERVIEW.md section 8, exactly (Version 12). Pictures: design/ROUND8-VISUAL.md section 3.
// (Version 12, D52: the Friday question that was end.0 is the final check's F1; Mission complete,
// end.1 until then, is end.0. Its Next is Go deeper ›: 60-deeper.js)
(() => {
  const U = Deck.util, PL = Deck.place;
  const camAt = PL.camAt, PHS = PL.phonePoseAt;
  const CAM = (look, d, el, az, phone, fog) => ({ pos: camAt(look, d, el, az), look, fov: 34, fog: fog || [34, 136], phone });
  const MAP = { config: 1, wrapper: 1, admin: 1, code: 1, module: 1 };
  const MADE = { exist: 1, record: 1, state: "running" };
  const CAMS = {
    // end.0: the repo map and the crossing to dev-data-science (the out thread), above the final sheet
    // (Version 12 review: the card docks right on a wide screen, so the picture stands at its left: the
    // service stack where the two halves meet, the plug, the way out; a phone: the same line in the
    // strip above the sheet)
    mapOut: CAM([2.0, 0.3, 0.9], 23, 52, -6, PHS([-5.6, 0.3, 0.6], 42, 60, -20, -236)),
  };
  // (D53, draft D) the last cutscene: held on the whole road while it lights, then one slow push as
  // the provider's plug lights and holds
  // (wide: the push leans toward the service stack and its plug, left of the card)
  CAMS.mapIn = CAM([0.4, 0.3, 1.0], 20.5, 52, -6, PL.closer(CAMS.mapOut, 1, 0.93).phone);


  Deck.place.stop({
    id: "end",
    station: "end",
    stationName: "Mission complete",
    title: "Mission complete",
    zone: "github",
    model: [{ at: 0, pulse: ["goal:1", "goal:2~0.4"] }],
    cams: CAMS,
    beats: [
      {
        words: "Mission complete.",
        map: ["go none"], // the minimap (34-map.js, D54)
        mood: "github",
        cam: "mapIn", // (D53) where its cutscene comes to rest
        zone: "github",
        dur: 10,
        cine: { keys: [[0, "mapOut"], [0.76, "mapOut"], [0.94, "mapIn", "push"]], bars: [0, 1] },
        // (D107) five, not ten: chapter 3's went to rename.2. Your first solo feature, from the ask to prod:
        // how the repos connect, how far a change reaches, the runbook merge, which check catches what, prod
        // (D162) F14 (a stack with autodeploy on: where a person can still stop a mistake) in F9's place
        // (D163) so the five are: how the repos connect, how far a change reaches, where a person can still stop
        // it (a stack with autodeploy on), which check catches what, prod
        // (D175) so the five are: who talks to Databricks when a teammate confirms (a new case), how far a change reaches,
        // where a person can still stop it, which check catches what, prod. The three repos' order (F13, retired) is Hard's H21
        check: ["C1.1", "F14", "F11", "F15", "D5"],
        checkHard: ["H23", "F14", "H19", "F15", "D5"],
        // (D139) Trace the change, the exercise that stood here (D129, D130), is your own ticket's opening
        // task now (45-ticket.js, ticket.0's card): you put the stages in order, then meet each yourself
        // (D131) what the questions are about (the line over the first, 33-check.js), not a third ticket.
        // (D140) not "your first solo feature": it comes straight after a ticket of your own, so it named a
        // second one the first. A team's option, like chapter 2's, from the ask to prod.
        // (D142) the line is headed "Final check" on a phone, never "Practice"; on a wide screen it is these
        // words alone. (D143) So they open "questions on", as the chapter cards' lines do: a sentence there
        // (D163) F14 (a teammate's change to UAT's `env.yml`) is no team's option: the line says a change and its stacks
        ticket: "questions on a change, from the ask to Databricks.",
        card: {
          kind: "final",
          title: "Mission complete.",
          // the first moment, the celebration: her own ticket done by hand, or mostly watched (Deck.practiceMine)
          celebrate: "You took a whole ticket from GitHub to Databricks, and you stopped at a line that was not yours.",
          watched: "You followed a whole ticket from GitHub to Databricks. You can do it yourself any time.",
          nextLevel: "Change the code every team uses, so a busy warehouse can grow.",
          // (deck 7 round 2) the mission's two tasks are said done, before what you can now do
          // (D117) what you can now do alone: carry a change through all three repos
          // (D131) the main quest's two tickets done, said for whom: the data science team, which the data scientist is on
          // (D139) and the practice ticket, said as done: the reports team's warehouse, from the ask to its page
          // (D151) the team by its one name, as the rest of the deck says it; the data scientist (D164: no
          // name) stays the asker on chapter 2's card and in job.14's note ("as the data scientist asked")
          last: "You can now ask for a warehouse in a file, read its plan, stop when something looks wrong, and prove the result.",
          // (Version 12, D51 point 3) the way into Go deeper (60-deeper.js); its minutes are computed
          deeper: "See what Terraform sends to Databricks.",
        },
      },
    ],
    update(s, o) {
      const p = s.p;
      o.units.analytics.set(MADE);
      o.units.shared.set({ state: "running" });
      o.units.spare.set(MADE).name("dev-reports"); // the learner's own ticket, made
      // the whole road, from the two halves to the warehouse: your entry and the code ride once more
      // and meet at the service stack (path.5's picture, small), then the way out to dev-data-science
      o.focus({ github: 1, spacelift: 1, databricks: 0.7, azure: 0.4 });
      o.subject(["repo.config", "repo.code", "stack.admin", "stack.service", "plug", "unit.analytics"]);
      o.links(Object.assign({ watched: 1 }, MAP), 0.3);
      const e1 = U.seq(p, 0.05, 0.25), e2 = U.seq(p, 0.25, 0.4), ck = U.seq(p, 0.12, 0.4);
      // (V9, D56) the entry rides the line the service stack watches, not through the admin stack
      o.entry(e1 < 1 ? { ride: "watched.service", k: e1 } : e2 < 1 ? { from: { ride: "watched.service", k: 1 }, to: "service.entry", k: e2, hop: 0.3 } : "service.entry", { s: 0.9 });
      o.codeCard(ck < 1 ? { ride: "code.service", k: ck } : "service.code", { s: 0.9, sockets: { size: 1, auto_stop_mins: 1, max_clusters: 0 } });
      if (p > 0.4) {
        o.pin(1, "size", U.seq(p, 0.4, 0.5));
        o.pin(2, "auto_stop_mins", U.seq(p, 0.45, 0.55));
      }
      // (Version 12) the way out to dev-data-science, then the provider's plug last: it lights and stays
      // lit a moment, the thing Go deeper opens
      o.threads({ out: U.seq(p, 0.58, 0.8) });
      o.plug(1, U.seq(p, 0.8, 0.9));
      // (V9 final, art MUST-FIX 2 and 3) no nameplates here: in this wide shot the piles are small
      // (about 20px on a phone), and a plate there covered its pile or stood off it; the card says the rest
      o.label("config", 0).label("code", 0).label("codeFront", 0).label("module", 0).label("wrapper", 0);
    },
  });
})();
