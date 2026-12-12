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
        // (D177) a sentence with its verb: it read "Your main quest: two tickets."
        words: "You join the team. Your main quest has two tickets.",
        mood: "morning",
        cam: "missionDesk",
        camFrom: "above",
        zone: "databricks",
        dur: 6,
        // R12: "SQL warehouse" is said inline on the card; this puts it first in the Terms list
        term: {
          word: "SQL warehouse",
          // (D177) "compute" as a noun and a bare "SQL" needed a meaning of their own: machines, and what a query is
          // (D184) the plain words first and the name at the end of its clause; "It has" after plural machines, "which are
          // questions about data" and "each a group of machines" were read twice
          // (D185) "about its data, called SQL queries": was the data or the questions called that? The questions' name is a
          // sentence of its own, and the machines are said again where "them" would now point at the questions (150 at most)
          means: "machines in Databricks that answer questions about a team's data. Those questions are called SQL queries. The machines work in groups called clusters",
        },
        // (D152) the mission card says what is to come, so it uses words the codex teaches later; each one
        // here is plain English, or the line says what it means
        // (D179) the card's journey names the chapters by their titles (30-ui.js, E4): the goals' long lines are no
        // longer drawn here, so their two entries went, and chapter 2's title came
        // (D180) "add an option for more" left with the cluster sentence (the opening plan 2.1, row 9): job.0 says it
        taughtLater: {
          "Add a new option teams can ask for": "Chapter 2's title, said on the card that names the journey's chapters; job.1, the chapter's first step, teaches the word",
          "a failed run": "Chapter 3's title, said on the card that names the journey's chapters; a run is taught in chapter 1, long before chapter 3",
          "a warehouse · running": "Running is the warehouse's own state in Databricks, shown on its name: it is on",
        },
        card: {
          kind: "mission",
          header: "YOUR MISSION",
          title: "You've joined the AI/ML platform team.",
          rows: [
            // (D177) the warehouse's meaning in a clause of its own, in plain words (it sat in brackets mid-sentence, and
            // called a warehouse "compute"); "only by editing files": path.2 says YAML is plain values, not code, two
            // steps after this card said "only through code"
            // (four lines at 400 wide, as it was: "Your team changes them" a second time took a fifth, and with the row
            // below a line longer too, a returning learner's card no longer fitted a 400x860 phone)
            // (D180, the opening plan 2.1) "You change them only by editing files, never by clicking." went to path.1's
            // caption, beside its reason: it is not needed before she starts
            // (D184) what a warehouse does in plain words, with no meaning hung after a colon; "what they use" named nothing
            "Teams use Databricks to ask questions of their data and to build models. Your team sets up and looks after the machines they use, such as SQL warehouses, which answer those questions.",
            // (D132) the second ticket is the data scientist's second ask, a week later (chapter 2's card); "in three
            // places" meant the three repos, while the tour's "three places" are GitHub, Spacelift and Databricks
            // (D139) and the last part: a ticket of your own, done yourself (45-ticket.js). (D140) Named, and
            // apart from the main quest's two: "Last, one is all yours." had no noun and read as a third of the two
            // (D164) the requester has no name: a data scientist (he/him), with no job title
            // (D177) each sentence with its verb; a ticket said once as what it is, an ask for work; and the link from
            // "slow when busy" to "an option for more": the warehouse has one cluster (the module's code sets 1: job.4)
            // (five lines at 400 wide, as it was: "First," gave way, as "A week later" says the order)
            // (D179) "After those two, you take a ticket of your own." left this row for the card's `after` line, under
            // the journey it follows (the opening plan's E4)
            // (D180, the opening plan 2.1, rows 8 and 9) each ticket by its place ("In the first", "In the second"); the second's
            // cluster and its option went to chapter 2's card (job.0), which says "cluster" with its cause
            // (D184) the owner's example of a roundabout phrase: "each an ask for work" had no verb and said less than "ticket"
            // did. What a ticket is, after the colon; who sends both, so "he" has its man in the sentence before
            "**Your main quest has two tickets: two written requests for work from a data scientist.** In the first, he asks for a SQL warehouse. In the second, a week later, he says the warehouse is slow when it is busy.",
          ],
          // (D179, the opening plan's E4 and the owner's decision 4) the journey: the page draws the three chapters'
          // titles under this lead, then `after`. The long goals ("By the end you'll know") wait for their chapters and the
          // final card. The "how" row went: Next shows its word on every finished step, the first move's chip names its
          // line, and the coach mark on the first ⊕ says what it marks
          lead: "**Your journey has three chapters:**",
          // (D184) "them" was the chapters, two lines up past their titles: named
          after: "After the three chapters, you take a ticket of your own.",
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
