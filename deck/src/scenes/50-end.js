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
    model: [{ at: 0, pulse: ["goal:1", "goal:2~0.4", "goal:3~0.8"] }],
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
        check: ["F13", "F10", "F9", "F11", "F2"], // (D117) F13, the three-repo order, in F12's place
        checkHard: ["H21", "H22", "H24", "H23", "H25"],
        // (D129) Trace the change. One task a screen: put the stages in order, tap the one that changes
        // something real, then where to look first (33-check.js). Hard: chapter 1's route with drift
        // detection, then chapter 2's through the three repos
        // (D130) in the story's order: its line stands over the final check's first question (and after
        // the summary once the check is passed). The cases in the story's order: chapter 2's
        // `max_clusters` (T5, T7, and T8, the setting lost on its route through the three repos, Normal's
        // too), then Monday's plan (T6); in Hard the sort stands next to the stages it sorts (chapter 1's)
        trace: ["T1", "T4", "T5", "T7", "T8", "T6"],
        traceHard: ["T2", "T4", "T3", "T5", "T7", "T8", "T6"],
        // (D131) "Practice" (the label, 33-check.js): a solo feature to practise on, not a third ticket
        ticket: "your first solo feature: a new option, from the ask to prod.",
        card: {
          kind: "final",
          title: "Mission complete.",
          // (deck 7 round 2) the mission's two tasks are said done, before what you can now do
          // (D117) what you can now do alone: carry a change through all three repos
          // (D131) the main quest's two tickets done, said for whom: Priya, who asked
          last: "Priya's team has its warehouse, and it adds clusters when it's busy. Now you can carry a change through all three repos, safely.",
          // (Version 12, D51 point 3) the way into Go deeper (60-deeper.js); its minutes are computed
          deeper: "What the provider sends to Databricks, and how to read a run. Optional, about 3 minutes.",
        },
      },
    ],
    update(s, o) {
      const p = s.p;
      o.units.analytics.set(MADE);
      o.units.shared.set({ state: "running" });
      o.tags(1, 0, false);
      // the whole road, from the two halves to the warehouse: your entry and the code ride once more
      // and meet at the service stack (path.5's picture, small), then the way out to dev-data-science
      o.focus({ github: 1, spacelift: 1, databricks: 0.7, azure: 0.4 });
      o.subject(["repo.config", "repo.code", "stack.admin", "stack.service", "plug", "unit.analytics"]);
      o.links(Object.assign({ watched: 1 }, MAP), 0.3);
      const e1 = U.seq(p, 0.05, 0.25), e2 = U.seq(p, 0.25, 0.4), ck = U.seq(p, 0.12, 0.4);
      // (V9, D56) the entry rides the line the service stack watches, not through the admin stack
      o.entry(e1 < 1 ? { ride: "watched.service", k: e1 } : e2 < 1 ? { from: { ride: "watched.service", k: 1 }, to: "service.entry", k: e2, hop: 0.3 } : "service.entry", { s: 0.9 });
      o.codeCard(ck < 1 ? { ride: "code.service", k: ck } : "service.code", { s: 0.9, sockets: { size: 1, auto_stop_mins: 1, max_clusters: 1 } });
      if (p > 0.4) {
        o.pin(1, "size", U.seq(p, 0.4, 0.5));
        o.pin(2, "auto_stop_mins", U.seq(p, 0.45, 0.55));
        o.pin(3, "max_clusters", U.seq(p, 0.5, 0.6));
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
