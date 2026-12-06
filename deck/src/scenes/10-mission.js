// 10-mission.js: Your mission: who you are, the two tasks, the three goals (ROUND8-OVERVIEW 1.1, 8; Version 11).
// Words: ROUND8-OVERVIEW.md section 8, exactly. Build plan: ROUND8-V7-PLAN.md sections 2, 4.4 and 5.
(() => {
  const U = Deck.util, PL = Deck.place;
  const camAt = PL.camAt, PH = PL.phonePose, PHS = PL.phonePoseAt;
  const CAM = (look, d, el, az, phone, fog) => ({ pos: camAt(look, d, el, az), look, fov: 34, fog: fog || [34, 136], phone });
  const CAMS = {
    above: CAM([1.0, 0.6, -0.4], 18, 62, 10, PH([1.2, 0.6, -0.6], 20, 64, 0), [40, 160]),
    // the yard behind your desk; a phone: you and dev-shared in the strip under the mission card
    // (Version 8, ROUND8-VISUAL mission.0) dev-shared is the subject: whole, under the card on a phone
    missionDesk: CAM([-3.6, 1.2, 3.6], 17, 14, -30, PHS([0.5, 0.7, -0.8], 12.5, 20, -16, 250)),
  };

  Deck.place.stop({
    id: "mission",
    station: "mission",
    stationName: "Your mission",
    title: "Your mission",
    zone: "databricks",
    cams: CAMS,
    beats: [
      {
        // (D131) one main quest, two tickets, one requester: the word the story uses (STORY.md part 1, "your
        // first ticket") and the person who asks, named once here and on each chapter card
        // (D132) a quest you are given, not two tickets in hand on day one: the second's cause comes a week later
        words: "You join the team. Your main quest: two tickets.",
        mood: "morning",
        cam: "missionDesk",
        camFrom: "above",
        zone: "databricks",
        dur: 6,
        // R12: "SQL warehouse" is said inline on the card; this puts it first in the Terms list
        term: {
          word: "SQL warehouse",
          means: "compute that answers a team's SQL queries, on one or more clusters (groups of machines)",
        },
        // (D152) the mission card says what is to come, so it uses words the codex teaches later; each one
        // here is plain English, or the line says what it means
        taughtLater: {
          "sets up and runs what they use": "Runs is plain English here: looks after. A run on a stack, the noun, is taught at path.5",
          "add an option so it can add clusters": "The sentence says what the option is for, adding clusters; job.1 teaches the word",
          "a new option teams can ask for": "The goal's line says what the option is, something teams can ask for; job.1 teaches the word",
          "test it before they use it": "Plain English here, try it out first; job.6 teaches a test, and why it matters",
          "a failed run": "A goal the deck will teach, said on the card that lists them all; a run is taught at path.5, long before chapter 3",
          "a warehouse · running": "Running is the warehouse's own state in Databricks, shown on its name: it is on",
        },
        card: {
          kind: "mission",
          header: "YOUR MISSION",
          title: "You've joined the AI/ML platform team.",
          rows: [
            "Teams use Databricks to query data and build models. Your team sets up and runs what they use, like SQL warehouses (compute that answers a team's SQL queries), and changes it only through code.",
            // (D132) the second ticket is the data scientist's second ask, a week later (chapter 2's card); "in three
            // places" meant the three repos, while the tour's "three places" are GitHub, Spacelift and Databricks
            // (D139) and the last part: a ticket of your own, done yourself (45-ticket.js). (D140) Named, and
            // apart from the main quest's two: "Last, one is all yours." had no noun and read as a third of the two
            // (D164) the requester has no name: a data scientist (he/him), with no job title
            "**Your main quest, two tickets.** First, a data scientist asks for a SQL warehouse. Second, a week later, he finds it slow when busy: you add an option so it can add clusters (more groups of machines). After those two, a ticket of your own.",
          ],
          lead: "**By the end you'll know**",
          how: "Tap Next or swipe to go on. When something glows, tap it. ⊕ marks an optional extra.",
          button: "Start",
        },
      },
    ],
    update(s, o) {
      // (Version 8, ROUND8-VISUAL mission.0) a query goes in, an answer comes out, twice: teams already
      // use what you will look after. dev-shared lit; the empty bays dim; you small, unnamed
      o.focus({ databricks: 1, azure: 0.5, spacelift: 0, github: 0 }).desks("databricks");
      o.dev.pose("still").you(0);
      o.change.record({});
      o.subject(["unit.shared"]);
      o.units.shared.set({ state: "running" }).name("dev-shared, a warehouse · Running");
      o.queries("shared", 2 * U.seq(s.p, 0.28, 0.95)); // (review M1) once the camera has come to rest
    },
  });
})();
