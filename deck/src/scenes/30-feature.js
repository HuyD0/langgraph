// 30-feature.js: Chapter 2, goal 2: add a new option, safely (ROUND8-OVERVIEW 8, job.0 to job.14).
// Words: ROUND8-OVERVIEW.md section 8, exactly (Version 11: D45, D46, D48, the cold read). Pictures:
// design/ROUND8-VISUAL.md section 3: teams ask, the code offers (the sockets), the option passed on
// through the provider, the default that changes nothing, then the option used and checked.
(() => {
  const U = Deck.util, PL = Deck.place;
  const camAt = PL.camAt, PHS = PL.phonePoseAt;
  const CAM = (look, d, el, az, phone, fog) => ({ pos: camAt(look, d, el, az), look, fov: 34, fog: fog || [34, 136], phone });
  const MAP = { config: 1, wrapper: 1, admin: 1, code: 1, module: 1 };
  const MADE = { exist: 1, record: 1, state: "running" };
  const CAMS = {
    // job.0, job.14 (ROUND8-VISUAL queue): dev-data-science and its queue (above the sheet on job.0's card)
    queueCard: CAM([2.6, 0.5, -0.3], 10.5, 24, -14, PHS([2.6, 0.5, -0.4], 11, 26, -14, -250)),
    queue: CAM([2.6, 0.5, -0.3], 10.5, 24, -14, PHS([2.8, 0.5, -0.5], 9.5, 26, -12, 60)),
    // job.1, job.6, job.13 (repoPair): the config repo and the runbook repo close, the gap between them centred
    repoPair: CAM([-10.5, 0.5, -0.5], 8.5, 24, -4, PHS([-10.55, 0.5, -0.6], 8.5, 30, -4, 60), [24, 110]),
    // (repo looks) job.1, job.13: the entry and the code card at reading size (05-place.js "config.big",
    // "code.big"); a phone: the entry above, the card below it
    sockets: CAM([-9.85, 0.55, -0.5], 8.6, 22, -4, PHS([-10.75, 0.6, -0.55], 7.5, 22, -2, 45), [24, 110]),
    // (D117) job.5: you at GitHub's desk and the module repo, where the change starts; job.6: the module
    // repo and the stand-in in front of it (o.mock(a, light, "module"))
    moduleDesk: CAM([-9.4, 0.6, -0.4], 8.4, 26, -6, PHS([-8.75, 0.45, -0.5], 8.2, 22, -6, 40), [24, 110]),
    moduleTests: CAM([-9.0, 0.5, 0.0], 8.5, 24, -2, PHS([-8.7, 0.5, 0.1], 8, 30, -4, 60), [24, 110]),
    testPair: CAM([-10.3, 0.5, -0.6], 8.5, 24, -2, PHS([-10.35, 0.5, -0.6], 8, 30, -4, 60), [24, 110]),
    // job.2: the three places a feature can go: the yard, the account, the module repo
    regions: CAM([-2.6, 0.3, 0.6], 25, 44, -4, PHS([-4.4, 0.3, -0.4], 52, 60, -70, -60)),
    // job.3: the plug on the service pile centred, the crossing and dev-data-science on its right
    plugRun: CAM([-0.6, 0.5, 0.6], 15, 30, -20, PHS([-1.4, 0.5, 0.4], 17, 38, -48, -30)),
    // job.4 (defaults): both warehouses' lids, front on, close
    defaults: CAM([1.0, 0.7, -0.6], 11, 22, -8, PHS([1.7, 0.7, -1.0], 12, 24, 0, 70)),
    // job.10 (branchCard): the code card on the runbook repo's branch line, above the choices
    // (repo looks: a phone holds the card whole between the choices and the narration)
    branchCard: CAM([-10.2, 0.6, -0.4], 8, 26, -6, PHS([-10.05, 0.45, -0.4], 8.2, 22, -6, 40), [24, 110]),
    // job.11: the place's preview, aimed lower; a phone higher and further so both warehouses clear the narration
    branchPlan: CAM([-4.2, -1.2, -0.2], 22.5, 36, -2, PHS([-1.6, 0.4, 0.4], 24, 46, -12, -40)),
    // job.12: previewDesk's wide pose; a phone holds you whole at your Spacelift desk, the pile and the runbook repo above
    startRun: Object.assign({}, PL.cams.previewDesk, { phone: PHS([-5.8, 0.4, 1.6], 17, 38, -14, 40) }),
  };
  // (D53, draft D) the cutscenes' own poses: job.0's slow push; job.11's push-in on your branch's run;
  // job.13's push on the third socket and the snap as the pin seats; job.14's push on the warehouse as it grows
// (D117) job.9, the release: job.2's wide pose again (the module repo, the stack, both warehouses)
  CAMS.release = CAMS.regions;
  // (D117) the module repo's version follows the story: 1.0.0 until job.9, the release, then 1.1.0 (D165)
  PL.moduleRelease = { stop: "job", beat: 9, before: "1.0.0", after: "1.1.0" };
  CAMS.queueCardIn = PL.closer(CAMS.queueCard, 0.86, 0.9);
  // (job.11 wide: the push leans toward the service stack and both warehouses, where the reads come back;
  // a phone keeps its pose: its picture under the docked run is short, and a push loses dev-data-science)
  CAMS.branchIn = CAM([-2.4, -0.8, -0.4], 19, 36, -2, CAMS.branchPlan.phone);
  // (V9, repo looks) job.13's push and snap now lean on the sockets pose: the entry and the code card at
  // reading size (05-place.js "config.big", "code.big"), so closer() keeps both, a phone too
  // (a phone pushes in less: the entry and the card keep their rims in the picture)
  CAMS.sockIn = PL.closer(CAMS.sockets, 0.86, 0.96);
  CAMS.sockSnap = PL.closer(CAMS.sockets, 0.8, 0.93);
  // (D158) job.1: the sockets pose; a phone a little further back, so under the card of a good change's six
  // qualities, docked from the step's start, the dropped line stays clear of the narration
  CAMS.socketsGood = Object.assign({}, CAMS.sockets, { phone: PHS([-10.75, 0.6, -0.55], 8, 22, -2, 45) });
  CAMS.queueIn = PL.closer(CAMS.queue, 0.78, 0.84);
  let SCR = null;
  // a move's pointer and tap (ROUND8-V7-PLAN 2.5)
  const point = (o, s, AT, target, after) => {
    const did = o.didIt();
    if (did === "you") o.screen.pointer(s.p < AT ? target + ">" : null, U.seq(s.p, 0.02, AT - 0.04));
    else o.screen.pointer(s.p < AT ? target + ">" : target, U.seq(s.p, 0.02, AT - 0.04), U.seq(after, 0, 0.06));
  };
  // the code's sockets before and after your option
  const BEFORE = { size: 1, auto_stop_mins: 1, max_clusters: 0 };
  const BRANCH = { size: 1, auto_stop_mins: 1, max_clusters: "branch" };
  const MERGED = { size: 1, auto_stop_mins: 1, max_clusters: 1 };

  Deck.place.stop({
    id: "job",
    station: "job",
    stationName: "Add an option",
    title: "Add an option",
    zone: "databricks",
    model: [
      { at: 2, add: ["workspace"] }, // (D180) the workspace, where the story first needs it (it was path.1's)
      { at: 3, add: ["provider"] },
      { at: 11, add: ["you"], label: "added: your branch's plan" },
      { at: 14, goal: 2 },
    ],
    cams: CAMS,
    beats: [
      {
        // (D116) "the code": the option is the module repo's code and the runbook repo's, so the card
        // names neither alone (it read "to the runbook repo's code" and "The runbook repo's code has
        // no option")
        // (D184) the chapter's title says what an option is for ("to the code": the mission card names no code, and path.12
        // said you change only the entry)
        words: "Chapter 2: add a new option teams can ask for.",
        mood: "desk",
        cam: "queueCardIn", // (D53) where its cutscene comes to rest
        // (D53) a title card: bars throughout, one slow push on the queue
        cine: { keys: [[0, "queueCard"], [1, "queueCardIn"]], bars: [0, 1] },
        zone: "databricks",
        dur: 6,
        // (D107) in the story's order: the folder, the look-up, the runs, how far it reached, the record
        // (D109: C1.10, where an entry's keys are written, in C1.7's place; Hard gains H26, what the config
        // check reads, after H12, whose config check passed while its plan failed)
        // (D162) seven: C1.11, a merge that changes no environment's folder (a new case), after how far a
        // change reaches; Hard's H35 in H1's place (an access list the example never had)
        check: ["C1.1", "C1.10", "C1.3", "C1.2", "C1.8", "C1.11", "C1.9"],
        checkHard: ["H16", "H12", "H26", "H35", "H17", "H3"], // (D98) Hard mode's
        // (D180, the owner's decision 2) the questions' mode, under the first look-back question's choices (moment 1,
        // 30-ui.js): where the choice first matters, never between the learner and the question. Also under "?"
        modeSwitch: "check",
        // (D94) one ticket the chapter's questions follow
        // (D112) dated: on a phone it stands straight under "A week later, ... slow when busy", and read
        // as a second ask of the same day. It is week one's, which also gives prod's entry (F2) a cause
        // (61 characters: one line on a wide card, as the old ticket was; a second line made a laptop's card scroll)
        // (D131) one main quest: the card's ticket is the chapter's (youll); the questions' line is headed
        // "Practice", quieter, and says what the questions are about, never a second ask
        // (D132) and whose ask they are about: the first, the warehouse. (D164) The requester has no name, and "for
        // the data scientist" took this line to two rows on a 400px phone, which with the card's longer line
        // left 193px of picture (230 at least): "your first entry" is ticket 1's, one row (232px, as before)
        // (D171) STORY's rule 4: chapter 1's questions on chapter 2's card say which work they look back on, over every
        // question (lookBack: 33-check.js draws the line over each, not only the first), in the same words each time.
        // One row at 390 wide over the first question too, headed "Check yourself" there on a phone ("looking back:
        // chapter 1, your first entry." took two, and left 213px of picture on a 400px phone, where 230 is the least)
        ticket: "looking back on your first entry.",
        lookBack: true,
        // (D152) the chapter's card names its subject before job.1 teaches the word, and says what it is for
        taughtLater: {
          option: "The card says what the option is for, more clusters, and the top line names the chapter by it; job.1, next, teaches the word",
        },
        card: {
          kind: "chapter",
          goal: 2,
          title: "Add a new option teams can ask for",
          // (D131) what the last chapter did, one line, above the title (30-ui.js: "Last chapter:")
          recap: "your entry became a warehouse.",
          // (D180, the opening plan 5) moment 1's line, under its head: what the questions are and that Skip goes on
          lookIntro: "Here are questions on chapter 1, one at a time. They're optional: Skip goes straight to chapter 2.",
          // (D117) the card promises the path the chapter now walks: three repos, from the far end back
          // (D131) the main quest's second ticket, asked by the same requester
          // (D132) its label "Main quest, ticket 2." is the page's (quest: true), so the line keeps to 150
          quest: true,
          // (D164) the same requester, with no name, "finds ... slow" as the mission card says it; "a new option",
          // the chapter's title's words, for "No code has an option ..., so you'll add one"
          // (D180, the opening plan 5) the cause, from the mission card: the warehouse runs on one group of machines,
          // called a cluster (plain words first, the term after them, STORY.md rule 7). "all three repos" rests on
          // path.5's map (180 characters, of 200)
          // (D184) the cause joined as a cause ("because"), not glued on with a colon as a second fact
          youll: "A week later, the data scientist finds the warehouse slow when it is busy, because it runs on only one group of machines, called a cluster. You'll add an option for more clusters, in all three repos.",
        },
      },
      {
        // (D177) the owner, 2026-12-06, at this step of version 57: "This wording is weird". One event, said one way in
        // the headline, the objective, the caption and the note (STORY.md rule 9): you try the line, and the config check
        // refuses it, because no runbook code reads that key. It read "the code ignores a new line" (objective) and "the
        // config check fails a `max_clusters` line" (note), two events with nothing joining them, and the headline used
        // `max_clusters: 3` before anyone had said who wrote that line or why
        words: "The `data-science` entry can't ask for more clusters yet.",
        // (one line on a 390px phone, as it was: a second took the picture's room under the docked card; "refused" is
        // the caption's verb and the picture's plate on the fallen line)
        // (D184) which line is the caption's now, straight under the headline ("Watch: why `max_clusters: 3` is refused"
        // took two rows at 390 wide, and the picture lost its room under the docked card)
        objective: "Watch: why a new line is refused",
        // (D154) in sentences with their verbs: it read "Config check: unknown key `max_clusters`." and
        // "...reads: today just `size` and `auto_stop_mins`."
        // (D168) the trade-off where it shows by default (the note's second sentence was behind More at every size)
        // (D177) the cause and its effect, both in sight: "teams write YAML, so code comes first" skipped the link (rule 8)
        // (D184) what she did comes first: the caption refused a line nobody had written yet (it was the bottom line's). One
        // sentence, in event order; with the narration below it, the picture keeps 120px under the docked card at 390x690
        caption: "You add `max_clusters: 3`, but no runbook code reads that key, so the config check refuses it. To make the key work, you change code every team uses.",
        // (D167) where chapter 2 begins, why the code has no option yet (WORKPLACE's trade-off): the YAML is a simpler
        // layer over Terraform, so a new Databricks setting reaches teams only once the code under it changes, which is
        // the chapter's journey (job.2's card names that code, repo by repo). The two keys it reads are on the code card
        // (no longer than it was: at 390x690 the narration keeps the room of all its words, and job.1's picture under the
        // docked card needs 120px)
        // (D177) the event first, in the sentence a phone shows (who wants more clusters, and why, is the chapter's card);
        // then the link said plainly, in two steps: an entry can use only keys the runbook code reads; teams write only
        // entries, so a new setting needs the code changed first ("fails a `max_clusters` line" was clipped). Four lines
        // at 390 wide, as it was: a fifth took the picture's room under the docked card ("when busy" and "in the entry"
        // gave way: the headline names the entry, and the chapter's card says when)
        // (D184) the step's word in a sentence in sight (it was only on a plate), and one name for one thing (key, setting and
        // option were three). Why a change to that code needs the six qualities is the card's own tag and row ("they keep
        // every team's warehouses safe"). Two lines shorter than it was at 390 wide, for the caption's line above (the
        // narration keeps the room of all its words, and the picture needs 120px under the docked card)
        // (D185) "which are called options" could hang on "reads": the keys get their name in a sentence of their own, the
        // pattern of path.10's "Adding a change to main is called a merge", and what that means for an entry follows
        note: "The keys the runbook code reads are called options. An entry may ask only for those.",
        mood: "github",
        cam: "socketsGood",
        camFrom: "yard",
        zone: "github",
        dur: 11,
        // (D158) the card of a good change's six qualities names one before its word is taught
        taughtLater: {
          tested: "The quality's own name on the card of six, plain English: shown to work before it is used; job.6 teaches a test",
        },
        term: {
          word: "option",
          // (D117) both repos' code: the runbook repo's reads it, the module repo's accepts it
          means: "a key the __DECK_REPO_RUNBOOK_TITLE__'s code reads, so a team's entry may use it, like `cluster_size`. The __DECK_REPO_MODULE_TITLE__'s code must accept it too",
        },
      },
      {
        // (D115) "goes through", not "goes in": the service stack's code reads the option and hands it
        // to the module repo's module, which sets it on the warehouse (the example: config.tf, main.tf's
        // module "workspace", the module's variables.tf and warehouses.tf)
        // (D117) the step follows the entry, and ends on the order the chapter is told in: none of the
        // three knows `max_clusters`, so the change starts at the far end and comes back
        words: "Follow the entry to find where a warehouse option lives.",
        objective: "Watch: where a warehouse option lives",
        // (D107) the one-line map of the three repos, which the questions on how it connects rest on
        // (the note and the card say the two stacks; path.5 says who watches what)
        // (D115) the module repo's code makes warehouses (it said "module makes workspaces")
        // (D116) one verb for each repo, as the codex has them: the runbook repo's code hands the entry
        // on, the module repo's makes it ("runbook how, module makes warehouses" read as two makers)
        // (D118) the step's point, where every size shows it without a tap: no repo knows the option, so the
        // change starts at the module (the note's "Neither knows..." is behind More; the card's three rows
        // say what each repo does, which the caption said before)
        // (D177) why the module comes first, said (rule 8): "start at the far end" gave the place and no reason. That
        // neither knows `max_clusters` is the note's first sentence, which a phone shows under the card (rule 16)
        caption: "The runbook code uses the module, so the module changes first.",
        // (D115) the service stack's code hands each entry to the module repo's module; the foundation
        // stack makes the workspace with code of its own (it said: from the module repo's module)
        // (D116) "in the runbook repo": the one sentence that ties the service stack's code to its repo
        // was lost here, and job.10 speaks of a branch of the runbook repo three steps on
        // (D117) the two stacks are the card's last row and the picture's two regions; the note is the path
        // (D177) the cause in the sentence a phone shows without More: neither knows the option (it was the second
        // sentence). Who hands what to whom is the card's rows, at every size, so the wedged "the module repo's code, the
        // workspace module, which makes" gave way; the order with its reason and its nouns ("module, then runbook, then
        // the entry" was a clipped list)
        note: "Neither the __DECK_REPO_RUNBOOK_TITLE__'s code nor the __DECK_REPO_MODULE_TITLE__'s workspace module knows `max_clusters`. What is used must exist first, so you start with the module, then the runbook code, then the entry.",
        mood: "survey",
        cam: "regions",
        zone: false,
        dur: 11,
        // (D110) the module repo's own word is path.5's now, where the story first names it
        // (D180, the opening plan 6.4) and the workspace, which left chapter 1: no step there says it in sight now, and
        // it is first needed here ("the foundation stack makes the workspace")
        fourWords: "Where a warehouse option lives: the module that makes the warehouse, the foundation stack that makes the workspace the warehouse is in, the workspace itself, and the setting's path the chapter walks. Each is first needed here",
        term: [{
          word: "module",
          // (D152) "values": an input is job.5's word
          // (D156) where the module's files first light (What's in each repo), the one Terraform fact behind
          // them, why before how: a module is a folder, Terraform reads its .tf files as one, and the names
          // are for people (HashiCorp, "Files and directories": FACTS-R8 section 19). "passing it values" gave
          // way: job.5's input says it ("a value a module accepts from the code that uses it")
          // (D169) optimize: reuse the module, never copy it, so a fix is made once (GRADUATION.md, M4); "each thing is
          // made alike" gave way to the why of reuse (150 characters)
          // (D177) who reads the files as one, and whom the names are for ("Its `.tf` files are read as one; names help people")
          means: "a folder of code that other code reuses at a version, not copies, so a fix is made once. Terraform reads its `.tf` files as one; names are for people",
        }, {
          // (D106, D152, D177) each environment's own space in Databricks; its meaning as chapter 1 had it, which leaves
          // nothing a step before job.2 relies on
          word: "workspace",
          means: "a space in Databricks for warehouses, notebooks and jobs; each stage of work has its own. People and data are set up outside it, for every workspace",
        }, {
          word: "foundation stack",
          means: "the stack that makes an environment's workspace in Azure, with code of its own; the service stack runs after it and fills the workspace",
        }, {
          // (D117) the path to walk when a setting gets lost (Hard's H29 walks it)
          word: "a setting's path",
          means: "the way a setting travels: the entry, the config check, the runbook code that reads it, the module, the provider, Databricks. Walk it when one is lost",
          // (D152) reported and left: the path is said whole where chapter 2 starts to walk it
          taughtLater: {
            "the provider": "Named here as one stop of the whole path, which chapter 2 walks from this step; job.3, next, teaches it",
          },
        }],
      },
      {
        words: "Look up the Databricks setting for more clusters.",
        objective: "Watch: how to find the setting in the docs",
        path3: [2], // (review) the provider, on the service stack in Spacelift
        // (D175) why before how (STORY.md rule 10): what the provider is for, in the sentence a phone shows, before the
        // five steps that look it up (it read "Use these five steps to find the setting for any new feature."). The
        // codex's How Terraform makes a change lights its provider row here; "API" is taught here (it was deep.1's)
        // (D176) "The module", job.2's last word, so the caption follows it and gives the reason this screen opens the
        // provider's page (it read "Terraform sets only what the provider can send to Databricks' API.")
        caption: "The module can set only what the provider sends to Databricks' API.",
        // (D152) the screen's fourth row asks it, and job.4, next, answers it
        taughtLater: {
          "its default": "The row's own plain question, the value a setting has when nobody writes one; job.4, next, teaches the word",
        },
        // (D116) whose code names the resource: the module repo's (warehouses.tf line 4), as job.2 has
        // just said (it read "Your code already names")
        // (D154) "pick the version": the page has one for each provider version ("read the version your runs
        // use" could be read as finding out which version)
        // (D177) what the Terraform Registry is (a website), whose settings ("Its page ... lists every setting") and the
        // version of what ("the version"). Five lines at 390 wide, as it was: "has a page for it listing every setting"
        // took a sixth; "your runs' provider version" is the screen's fifth row
        note: "First, check Databricks can do it. The __DECK_REPO_MODULE_TITLE__'s code names the resource: `databricks_sql_endpoint`, the old name for a SQL warehouse. The Terraform Registry website lists its settings; pick your runs' provider version.",
        mood: "desk",
        cam: "plugRun",
        zone: false,
        dur: 11,
        term: [{
          word: "provider",
          // (D169) maintain: the runbook code allows `>= 1.70, < 2.0` with no lock file (runbook-repo/stack-types/
          // databricks-service/versions.tf 4-9), so each run takes the newest 1.x (C2.12's case) and a 2.0, which may
          // break code, waits until a pull request moves the range: an upgrade made on purpose
          // (D170) said with no version numbers, which job.9 teaches, and with why a pull request: it may break code
          means: "Terraform's plugin for Databricks; its page lists every setting. Runs take its newest version; one that may break code waits for a pull request",
        }, {
          word: "resource",
          means: "one thing Terraform makes and tracks, like one warehouse; the provider names each kind, like `databricks_sql_endpoint`",
        }, {
          // (D175) from Go deeper's deep.1, where it was taught after the whole story: the caption says it here, and the
          // codex's How Terraform makes a change says what the provider sends there. Said plainly, the brief's words
          word: "API",
          means: "the addresses Databricks offers so programs can ask it to do things, such as make, read, change or delete a warehouse",
        }],
      },
      {
        // (D177) two clauses, each whole: "required, or optional and often has" had to be read twice
        words: "Some settings are required; others often have a default.",
        objective: "Watch: which settings are required",
        // (D116) whose code sets 1: the module's (warehouses.tf line 10 at 1.0.0; it read "Today's
        // code"). The line is touched, so it says what is missing in full, in the words the wording
        // rule's own commit (374c2d9, still to be picked into this branch) gives it
        // (D177) the setting's meaning as the sentence's own statement (it sat between commas), and "sets it to 1" names
        // what it sets. The setting you found stays first: it is the sentence a phone shows (STORY.md rule 16)
        note: "`max_num_clusters` is the most clusters Databricks may start when busy; it is optional, and its default is 1. A setting marked \"(Required)\" must be written; one you don't write takes its default. The module's code sets `max_num_clusters` to 1.",
        mood: "desk",
        cam: "defaults",
        zone: "databricks",
        dur: 9,
        term: { word: "default", means: "the value used when a setting is not set. The runbook code, a module and a provider can each have one; each is used only when no value reaches it",
          taughtLater: { reaches: "The plain verb, gets to; the codex's reach, taught at job.9, is how far a change goes" } },
      },
      {
        // (D117) NEW. The change starts at the far end (job.2): the module repo's code must accept the
        // option and set the provider's setting before any other code can pass it in. One idea: the
        // module's own lines (example/module-repo/variables.tf line 45, warehouses.tf line 10; at 1.0.0
        // line 10 said 1). The rule is the input's own (variables.tf lines 71 to 74), so it stands here,
        // with its reason; its tests are the next step's. The caption is the old job.5's: the two names
        // (D177) a sentence: "The module repo first: accept ..., then set it" was a fragment, and "it" was not said
        words: "First, the module accepts `max_clusters` as an input.",
        objective: "Watch: the module's new lines",
        caption: "Teams write `max_clusters`; Databricks gets `max_num_clusters`.",
        // (D118) the rule in the first sentence, the one a phone shows: the next step's card says "5 is
        // refused", and a phone has no row for the rule on this step's screen
        // (D177) "a slip such as 40" did not say a slip of what; "The warehouse's line then sets it" two "it" on
        note: "On a branch of the __DECK_REPO_MODULE_TITLE__, you add `max_clusters` as an input, with a rule: 1 to 4, because each cluster is billed. Without the rule, asking for 40 by mistake would pass. The warehouse gets it as `max_num_clusters`.",
        mood: "desk",
        cam: "moduleDesk",
        zone: "github",
        dur: 11,
        term: [{
          word: "input",
          means: "a value a module accepts from the code that uses it, listed in its `__DECK_FILE_MODULE_INPUTS__`; a value it does not list never reaches the module",
          taughtLater: { reaches: "The plain verb, gets to; the codex's reach, taught at job.9, is how far a change goes" },
        }, {
          word: "rule",
          means: "a check written in the code: it stops the plan, with its own message, when a value is outside what is allowed, like 1 to 4 clusters",
        }],
      },
      {
        // (D117) the tests are the module repo's, run here, in the present, before its pull request and
        // its release (D116 had them as a look back, after a step that already used the new version).
        // (D120) why before how (the owner, 2026-12-04; first shipped as D114 in version 45): the stake,
        // what a test is, then the run (the card's tag names the module repo; the counts are the capture's)
        words: "Before your code touches a real warehouse, you test it.",
        objective: "Watch: tests run on a stand-in for Databricks",
        // (D177) "here" named nothing: the module
        caption: "A mistake in the module could add billed clusters in prod too.",
        // (D121) why before how, one idea: why you test (this code runs everywhere and can't be tried on a
        // real warehouse), what a test is, and why a stand-in (example/module-repo/tests/warehouses.tftest.hcl
        // lines 1 to 11: mock_provider, nothing signs in). What each test proves, and why they stay, is job.7's
        // (D154) "You write 3 tests": "You write 3;" left the noun to be supplied
        note: "You can't try this code on real warehouses. A test feeds the code a made-up entry and says what should come out. You write 3 tests; `terraform test` runs them and 5 older ones on a stand-in, touching nothing real.",
        mood: "bench",
        cam: "moduleTests",
        zone: "github",
        dur: 10,
        term: [{
          // (D121) the word gains its why: they stay, and `terraform test` runs them all before each later change merges (the example has no job that runs them by itself)
          word: "test",
          means: "a small check you write once. Tests stay in the repo: run them all with `terraform test` before a pull request, so a break is caught before merging",
        }, {
          word: "stand-in",
          means: "a fake Databricks that tests talk to, so a run touches nothing real and costs nothing. Without one, a test makes real, billed resources by default",
        }],
      },
      {
        // (D121) NEW, split from job.6: what each of your tests proves, why they stay in the repo (the 4
        // older ones guard other people's options: one_warehouse_per_key, size_and_auto_stop..., auto_stop_zero
        // and the policy's), and what no test can tell: what changes in the real Databricks, the plan's job
        words: "Your 3 tests stay in the repo and guard `max_clusters`.",
        objective: "Watch: what your tests prove, now and later",
        // (D152) "a plan will": your branch's plan is job.11's word (a plan is path.6's)
        caption: "Tests can't show what changes in Databricks: a plan will.",
        // (D148) "should run": nothing in the example runs them by itself, and GitHub blocks a merge only where
        // a repo requires a check (NUANCE-AUDIT.md A9)
        note: "Whoever changes this code next should run all the tests: then a change that breaks `max_clusters` is caught before it merges. The 5 older tests are other people's: they guard their options from you.",
        mood: "bench",
        cam: "moduleTests",
        zone: "github",
        dur: 10,
      },
      {
        // (D173) NEW. STORY.md rule 12, the owner at the release (then job.8) of version 57: "Where is this coming from,
        // they might have never seen version or know of it?" Until here a version was said only in passing (path.5's "at
        // a version (a numbered copy)", the module's codex meaning), and job.3's is the provider's. The release relies on
        // three things, so they are met here first, why before how:
        //   why    every environment uses this one module (each service stack's code calls it: example/runbook-repo/
        //          stack-types/databricks-service/main.tf 129-131), so a change must get to them only once it is tested,
        //          as a numbered copy that never changes (CHANGELOG.md 10-16: each release is published to the module registry)
        //   what   the number says what kind of change it is (CHANGELOG.md 3-8, semantic versions, in plain words: a new
        //          first number may break code, a new middle one adds and breaks nothing, a new last one fixes); yours adds
        //          an option, so `1.1.0`
        //   how    line 131, `version = "~> 1.0"`, takes the newest 1.x at each run, never `2.0.0` (main.tf 121-128;
        //          HashiCorp, "Version Constraints": `~>` allows only the rightmost number to grow)
        // The words the release used to teach all at once (six) are taught where each is first needed: the version's number,
        // the module registry and the range here (three, STORY.md rule 13); the release, backward compatible and reach at
        // the release, next. job.3's version is the provider's: the note says, in one clause, that it is another thing
        // (two rows on a 390px phone: "prod too" took a third, and the picture under the docked screen lost its room; prod
        // is the note's)
        // (D174) the review of D173: "every environment uses this module" held for the runbook code too, which every
        // environment reads from main with no number (job.12), so the cause did not lead to the effect. The cause that
        // holds only for the module: each stack's runbook code calls it, a repo of its own, by number; and the problem a
        // number prevents, in the caption a phone shows: a half-done change would get to every stack ("stack", the word
        // job.9 goes on with; two rows on a 390px phone, as a third took the picture's room under the docked screen)
        words: "Each stack calls the module by number.",
        objective: "Watch: why a module has versions",
        // (the why: a change gets to each environment only as a tested copy that never changes; the term after its plain words)
        caption: "A half-done change would get to them all, so each asks for a version.",
        // (30 words: the narration keeps the room of all its words, and at 390x690 a longer one left the picture under the
        // docked screen short of 120px; "so stacks, prod's too, run code that passed its tests" gave way to the caption's why)
        // (D174) the contrast with the runbook code first (read from main); the story's own number is a row of the docked
        // screen now, which every size shows (it was this note's second sentence, behind More). Three rows at 390x690: the
        // narration keeps the room of all its words, and a fourth left the picture short of its 120px; "never changes" is
        // the module registry's word
        note: "Runbook code is read from `__DECK_BRANCH__`, but the module comes from the module registry. The provider has versions of its own.",
        mood: "survey",
        cam: "release",
        zone: false,
        dur: 12,
        term: [{
          // (D167) semantic versions, the promise a range trusts (example/module-repo/CHANGELOG.md 3-8: a new optional input
          // is a minor release, a renamed input or resource a major one; Spacelift's registry requires them)
          // (D169) the why first, what the number tells a reader, with the patch release (CHANGELOG.md 3-8)
          // (D173) taught here, where the module's version is first met: "a release's number" gave way, as a release is the
          // next step's word
          word: "version tag",
          // (D177) "adds and breaks nothing" could be read as "adds nothing": a new middle number only adds
          means: "a version's number, saying what kind of change: a new last number fixes, a new middle one only adds, a new first one may break code",
          taughtLater: { tag: "The version tag this meaning teaches, said short; merge.1's tag is another thing, a label on a resource" },
        }, {
          // (D166) the registry the runbook code asks, named apart from the Terraform Registry of job.3
          // (D173) "a module's releases" gave way to its versions: a release is the next step's word
          word: "module registry",
          // (D174) a version never changes once published, said here (job.8's narration gave its room to the picture)
          means: "Spacelift's list of a module's versions, each numbered and never changed, where runbook code asks for one. Not the Terraform Registry's provider pages",
        }, {
          // (D166) what `~>` does, with the contrast H29 turns on
          // (D169) what a range is for: fixes and additions come in by themselves, a breaking `2.0.0` waits until someone
          // moves the range on purpose (main.tf 118-128; CHANGELOG.md 10-16); the contrast H29 turns on stays
          // (D173) taught here, on main.tf's own line 131
          word: "range",
          means: "what runbook code asks the module registry for: `~> 1.0` takes each 1.x by itself, and `2.0.0` only once someone moves it; `~> 1.0.0` takes only 1.0.x",
        }],
      },
      {
        // (D117) NEW. The release, and the point the learner leaves with: nothing has changed anywhere
        // yet (content/captured-r8/plan-after-module-release.txt: main's runbook code still asks for
        // 1.0.0, and its plan says No changes). The chapter's half-way mark is said here, in the note
        // (no card of its own: the place is saved at every step). The screen's last card is the contrast:
        // how far a change in each repo reaches
        // (D166) what does not change is said with its noun: the code every run uses does change
        words: "You release the module as `1.1.0`. No warehouse changes.",
        objective: "Watch: a release that changes no warehouse",
        map: ["plan yard"], // the minimap (34-map.js, D54): a plan that finds nothing to change
        // (D118) the half-way mark where every size shows it: the caption (it was the note's last sentence,
        // behind More at 390x690, 400x860 and 1366x860)
        // (D154) "asks for it": "until the runbook code asks." left out what it asks for; "nothing" for the room
        // (D167) the release as a range makes it: published, taken by every stack's next run by itself, harmless
        // because of its default (it read "Half-way: each next run takes `1.1.0`, and no warehouse changes.")
        // (D168) the default named ("its default" stood near "each stack")
        // (D173) the owner's job.8 of version 57: the release relies on job.8's range, met now, and what it must not do is
        // said as what happens to whom: entries that don't set the option (it read "a default of 1 changes nothing")
        // (D174) the literal, not a summary: which entries ("old entries" left the learner to guess what made one old)
        caption: "Each stack takes it by itself: entries with no `max_clusters` keep 1.",
        // (D154) the release said with its verb ("you release it with ..."), and the last sentence too (it
        // read "Next, the runbook repo.")
        // (D166) the module registry and the range said where the release raises them (their codex words below),
        // and why the release was safe to publish with no plan read first: job.6's tests (40 words, 3 sentences)
        // (D167) why before how: the range takes it by itself (the cause), so it must change nothing (backward
        // compatible), and a change that breaks needs the first number moved, which `~> 1.0` never takes
        // (example/module-repo/CHANGELOG.md 3-16; the semantic versions are the codex word "version tag")
        // (D168) the first sentence, the one a phone shows, carries the why: backward compatible; and the rule for a
        // breaking change has its why: `~> 1.0` never takes `2.0.0` (blast radius moved to job.11: one new idea a step)
        // (D173) the cause first, in job.8's words (line 131's range takes it, at each stack's next run, by itself), then what
        // it must be: backward compatible, said as what it does to whom; a breaking change waits for `2.0.0`
        note: "The range `~> 1.0` takes `1.1.0` at each stack's next run, by itself. So it must be backward compatible: it changes nothing for entries that don't set `max_clusters`. A breaking change waits for `2.0.0`, which `~> 1.0` never takes.",
        mood: "survey",
        cam: "release",
        zone: false,
        dur: 13,
        term: [{
          word: "release",
          // (D158) maintain, named where a release is taught. (D159) what its CHANGELOG line really says: what
          // changed and what it means for code that uses it (example/module-repo/CHANGELOG.md 0.3.0: an entry with
          // no max_clusters gets 1, and "code that does not pass it plans no changes"); 0.3.0 gives no "what to do"
          // (D167) the CHANGELOG's value with a range: every stack takes a release by itself, so its line is how a team
          // learns what reached it
          // (D169) the why in the first clause (the owner, 2026-12-05: "They're new devs; they probably don't know the value
          // of the changelog or tagging"): one tested copy, so every stack runs what passed its tests, not whatever was merged
          // last; and the CHANGELOG's "what to do" (gotchas/module-rename/module-repo/CHANGELOG.md, 2.0.0's "What to do")
          // (D174) the act, not a second name for job.8's version: to release is to publish a new version
          means: "publishing a new version of a module to the module registry, after its tests pass. Its CHANGELOG line says what changed and what to do",
        }, {
          // (D167) the industry's word for what a release that every stack takes by itself must be
          word: "backward compatible",
          // (D177) "A release a range takes by itself must be" was a stack of clauses to unpick
          // (D178) "Stacks in range take each release unasked, so each must be": a release is in a stack's range, not a
          // stack "in range"; read as it stood, every release was taken and had to be (`2.0.0` may break, and `~> 1.0`
          // never takes it); and the sentence stopped before saying what each must be. Why it must be is the step's
          // own first two sentences, and the word "range"
          means: "keeps what used the old version working, like a new option whose default changes nothing. Every release in a stack's range must be backward compatible",
        }, {
          word: "reach",
          // (D155) each part with its noun and the step's own words ("every one" left the noun to be supplied)
          // (D166) no "minor" (untaught) and no "every team's" (no step tells a second team yet)
          // (D177) three sentences, each with its verb (the last clause had none, and a clause was wedged in it)
          // (D178) in whose range: a stack's ("a module release in range" left the owner out; a release is of a module,
          // the word above says so)
          means: "how far a change goes. An entry reaches one environment. A runbook merge or a release in a stack's range reaches every environment at its next run",
        }],
      },
      {
        // (D111) the owner's picture of this step ("An entry leaves your option out. What should it
        // get?"): the headline named neither the option nor what "get" meant, and the facts the answer
        // turns on were in the narration, behind More. The headline names the option; the question's
        // card says the situation (what the option is, that each cluster is billed, that entries written
        // before today leave it out, that prod runs this code too) and asks in one short line
        // (D117) third in the chapter now, after the module's release: the runbook repo's one pull request
        // reads the key (with a default that changes nothing) and moves the module's version
        // (D173) STORY.md rule 15, the owner at this step of version 57 ("Why does it need a default"): the headline gave the
        // answer away ("`max_clusters` needs a default.") and never said why. Now the problem first, in every part a phone
        // shows: no entry has the key yet, and the runbook code must read it (the headline); code that reads a key an
        // entry lacks stops the plan with an error (the question's situation, at every size; a wide card shows that error
        // as a plan printed it for another key, `auto_stop_mins`: content/captured-r8/plan-refused-missing-key.txt line 7,
        // "Unsupported attribute", the same error H22 and C2.14 turn on); so the line must say what to use, and the ask is
        // which value. The card shows the whole line, `try(w.max_clusters, `, with its plain reading, the value left to
        // the question
        words: "No entry has `max_clusters` yet; runbook code must read it.",
        objective: "Choose a default for `max_clusters`",
        map: ["go runbook"], // the minimap (34-map.js, D54)
        // (D154) with its verb: it read "One pull request: the line that reads it, and the module's version."
        // (D166) a person adds the line (a pull request "read" it)
        // (D173) no caption: it read "Your pull request adds the line that reads it; `main.tf` stays.", and `main.tf` and its
        // range are job.8's and job.9's now, each under its own title (STORY.md rule 14). The why ("code that reads a key an
        // entry lacks stops the plan") is the question's situation, which every size shows (a phone shows no caption while
        // a step's question is open), and a caption saying it again made the card run into the narration at 1280x720
        // (the narration no longer carries what the question needs: a phone shows the card in its place)
        // (D115) the branch reads the option; the module's code sets the Databricks setting, and the rule
        // is the module's (it said "You type the option ... It sets ...", "Your rule will allow")
        // (D116) who does what: you add a line, and the line reads the option ("You read the option"
        // had the learner read it)
        // (D173) who runs this code, and what is missing where: the why before the ask (40 words, 3 sentences)
        note: "On a branch of the __DECK_REPO_RUNBOOK_TITLE__, you add the line that reads `max_clusters`. Prod and every team's stack run this code, and no entry has the key yet. So the line must say what an entry without it gets.",
        mood: "desk",
        cam: "branchCard",
        zone: "github",
        dur: 8,
        predict: {
          // (D173) the situation says what the option is, that no entry has it, and what a missing key does to a plan (the
          // problem first); the ask names the entry by what it lacks, as the card's plain reading does
          // ("a missing key", not "a key an entry lacks": three lines on a 390px phone, so a clue shown again after Previous
          // and Next stays inside the card with the taller docked screen)
          lead: "`max_clusters` is the most clusters a busy warehouse may start, each one billed. No entry has it yet, and code that reads a missing key stops the plan.",
          q: "What should an entry with no `max_clusters` get?",
          // (the lead says prod runs this code: the clue points at who has asked for anything, not at prod again)
          // (D112) by the story's own cause: one team's warehouse is slow when busy ("No team has asked
          // for more clusters yet" went against the chapter's card and job.1)
          clue: "Only the data science team's warehouse needs more clusters. What should every other warehouse get?",
          // (D112) what the step's screen shows above the card while the question is open: for the page
          // reviewers read cold (tools/cards.mjs); the walk checks the screen says each
          // (D173) the whole line as far as the value, its plain reading, and the error a missing key gives (it showed
          // "try(…," and main.tf's range, which job.8 now teaches on a card of its own file)
          // (a wide screen also shows the error a plan stops with for a missing key: a phone's four rows above the choices hold
          // the line and its reading, and the situation says the error in words)
          screen: ["max_clusters = try(w.max_clusters,", "use the entry's max_clusters if it has one; if not, …"],
          options: ["3 clusters: room to grow", "1 cluster: the same as today", "An error: teams must choose"],
          answer: 1,
          // (D169) the two defaults said once, plainly, where the second is written: the runbook's `try(..., 1)` and the
          // module's `optional(number, 1)` (variables.tf 45) give the same 1, so neither layer changes a warehouse
          // (D170) the step's own `try` first, the line on the screen above; the module's line is not shown (job.5 cuts it
          // at "optional(number"), so it is said in words
          // (D173) the whole line, as the card now shows it; the error choice by what it does (the step says a missing key
          // stops the plan); the module's own default is on the wide screen once answered, with why there are two
          why: "`try(w.max_clusters, 1)` gives an entry with no `max_clusters` 1, as today, so no warehouse changes. A default of 3 could raise bills; an error would stop every plan.",
        },
      },
      {
        // (D116) which merge: the runbook one (the step before spoke of the module repo's pull request)
        words: "Before the runbook merge, see your branch's plan.",
        // (D154) what is triggered is a run, as the move says ("Trigger your branch" triggers nothing)
        objective: "Trigger your branch's run, then read its plan",
        map: ["go service", "plan yard", "go runbook"], // the minimap (34-map.js, D54)
        // (D166) what is new after job.9: the release planned No changes by its tests' default; this is your own code
        // (D167) every team's, the blast radius job.9's card named: the why of planning the branch first
        // (D168) the blast radius taught here, where the story raises it (it was job.9's, with six other new words), in
        // the caption a phone shows: other teams' stacks run this code too
        // (D177) "plan your branch" used plan as a verb, after a pile of nouns
        caption: "Your change's blast radius includes other teams: see its plan first.",
        // (D92) the team's way, confirmed by the owner: the stack's branch variable in Spacelift
        // (D104) a plan of No changes finishes with nothing to confirm or discard (as job.12's does)
        // (D148) a branch's plan that shows changes waits Unconfirmed: Discard it, since Confirm would apply
        // unmerged code (the team's rule, FACTS-R8 10.7); `No changes` still finishes by itself (the done line)
        // (D149) the condition first: this step's own plan says `No changes` and waits for nothing, so the
        // Discard is said as what to do if the run waits (40 words, 3 sentences)
        // (D154) "press Trigger": "trigger, read the plan" left out what is triggered. "Runbook pull requests"
        // gives the word back (40 words, 3 sentences, as before)
        note: "Runbook pull requests get no plan: no stack watches that repo. On __DECK_ENV_DEV__'s service stack, set `RUNBOOK_REF` to your branch, press Trigger, read the plan. If the run waits, Discard it, as Confirm would apply unmerged code; set `RUNBOOK_REF` back.", // (D177) why Discard: "as your branch isn't merged" skipped what Confirm would do
        mood: "spacelift",
        cam: "branchIn", // (D53) where its cutscene comes to rest
        zone: "spacelift",
        dur: 14, // (D106) two seconds more: the run, then its steps as a numbered card
        // (D53) held wide while you choose; after your tap a push-in as your branch's code rides to the
        // stack, held on the two warehouses as the reads come back teal
        // (a phone keeps its pose and has no bars: its picture under the docked run is short, and bars
        // with nothing moving only crop it)
        cine: { keys: [[0, "branchPlan"], [0.31, "branchPlan"], [0.52, "branchIn", "push"]], bars: [0.31, 0.97], phoneBars: false },
        term: [{
          // (D167) the industry's word beside the deck's "reach" (example/teams/sales; content/captured-r8/
          // plan-after-module-release-sales.txt, plan-tag-warehouse-sales.txt). (D168) taught here, not at job.9, and
          // said of some teams: the story's other teams (data science, reports) use your config repo
          word: "blast radius",
          means: "the industry's word for reach: all a change could harm. Some teams, like sales, keep their own config repo but share the runbook code and module",
        }, {
          word: "your branch's plan",
          means: "a run of your branch's code on __DECK_ENV_DEV__'s stack before you merge. Confirm would apply unmerged code, so Discard it if it waits, then set the branch back",
        }, {
          // (D148) each stack's own variable, changed on one stack and changed back (the owner, 2026-12-05: "We
          // change the branch variable in the stack"; example/admin-wrapper/stacks.tf)
          word: "branch variable",
          means: "`RUNBOOK_REF`: a variable on each stack that names the __DECK_REPO_RUNBOOK_TITLE__ branch its runs copy in. It is normally `__DECK_BRANCH__`",
          see: "branch-var", // (D160) a link to the codex's "How Spacelift runs your change", at this row
        }],
        doit: {
          at: 0.3,
          target: "trigger",
          // (D111) the control named by its own word, and what it starts
          say: "Your move: Trigger your branch's run",
          done: "✓ No changes, so it finished. RUNBOOK_REF is back on __DECK_BRANCH__.",
        },
      },
      {
        words: "Your runbook merge starts no run, so you start one.",
        objective: "Watch: a run started after your runbook merge",
        map: ["go service", "plan yard", "reach prod~nochange"], // the minimap (34-map.js, D54)
        // (V9, ROUND8.md D58, brief C.5 and D) the shared code's reach, on screen (C2.2, F4)
        // (D154) "it" named ("No stack watches it" stood for the runbook repo) and "at its next run" said whole
        // (D155) the repo named ("that repo" had nothing on screen to point to), and "it" is that repo
        // (D177) an environment reads nothing: each run copies the code in, path.5's words
        caption: "No stack watches the __DECK_REPO_RUNBOOK_TITLE__, but each run copies its code in.",
        // (D154) what the plan says, said with its verb (it read "to check `main`: `No changes`, as on your branch")
        note: "You start a run on __DECK_ENV_DEV__'s service stack to check `__DECK_BRANCH__`: its plan says `No changes`, as on your branch. Every other environment, prod included, takes the new code at its next run; the default changes nothing there.",
        mood: "spacelift",
        cam: "startRun",
        zone: "spacelift",
        dur: 10,
      },
      {
        // (D131) the ask is the chapter card's, a week old: this step is where the entry finally makes it
        // ("The data science team asks for up to 3 clusters." read as a new ask, after the code was done)
        words: "Now the `data-science` entry asks for up to 3 clusters.",
        objective: "Watch: `max_clusters: 3` added to the entry",
        // (D132) the run plays in the step's first 70% (its old ten seconds), then the steps' card stands at the end
        map: ["go none@0.08-0.14", "go config@0.14-0.18", "go service@0.18-0.39", "plan analytics~change:analytics@0.39-0.6"], // the minimap (34-map.js, D54)
        // (D147) "not replaced": the other half of "in place", which the codex's page lights here (its `-/+`
        // rows and why a whole resource is replaced), so the step raises the question those rows answer
        // (D154) a sentence with its subject: it read "Changed in place, not replaced: the same warehouse, up
        // to 3 clusters." (the headline says up to 3)
        caption: "The same warehouse changes in place: Terraform does not replace it.",
        // (D77) the order said outright: the code that reads an option, then the entry that uses it
        // (D117) the three in their order, the last one now
        // (D146) the first change to a warehouse that exists, so the plan's two levels: the resource line's
        // `~` (the same warehouse, changed in place) and the setting line's own `~` (that one value). The
        // codex's "Reading a plan's symbols" lights both here, and with them `-/+`, the other half of "in place"
        // The narration keeps the room of all its words, even closed: no taller than it was at 400 wide (four
        // lines), or the picture slid under it and the audit found the code card's lettering there
        // (D147) full sentences, each line's `~` with what it says ("on `resource`, the same warehouse changed
        // in place; on `max_num_clusters`, only its value" had no verbs), and the mark named, "a tilde", held
        // to the word before it by a no-break space (a lone `~` read as punctuation). Four lines at 400 and at
        // 390 wide, as before ("Its plan has two tildes, `~`: the `resource` line's says ..." took five)
        // (D154) the order said with its verb: it read "Module, then runbook, now the entry gets ..."
        // (D177) the mark in brackets, not between commas ("A tilde, `~`, on"); "its plan's" pointed at no plan named; and
        // why now: the runbook code reads the key ("After the module and the runbook code" was clipped). Four lines at
        // 400 wide, as it was ("Now that the runbook code reads `max_clusters`, ..." took a fifth)
        note: "Now the runbook code reads the key, so the entry gets `max_clusters: 3`. A tilde\u00a0(`~`) on the plan's `resource` line says the warehouse changes in place; one on `max_num_clusters` says only that value does.",
        mood: "github",
        cam: "sockets",
        zone: "github",
        dur: 14, // (D131) four seconds more: the entry's steps as a numbered card. (D132) The run first, the card at the end
        // (D53) a push on the third socket as the new line's pin reaches it; a snap closer as it seats; hold; back out
        // (D132) in the run's 70% of the step (each key was at 0.7 of its old place), back out before the card
        cine: { keys: [[0, "sockets"], [0.2, "sockets"], [0.35, "sockIn", "push"], [0.42, "sockIn"], [0.44, "sockSnap", "snap"], [0.59, "sockSnap"], [0.68, "sockets"]], bars: [0.2, 0.66], phoneBars: false, hits: [0.43] },
        // (V9, ROUND8.md D56, brief C.6) the line on environments, on the screen's file row (wide)
        term: [{
          word: "order",
          // (D112) "used", as the rest of the line says it (it read "what is read must exist first":
          // set beside "code that reads the entry" it pointed at the entry first)
          means: "what is used must exist first: a module's new version, then the runbook code that uses it, then the config entry that uses the code",
        }, {
          // (D106) here, not on job.14: a step with a check teaches no term. These steps, in prod, need one
          word: "change request",
          // (D177) the team's name in a sentence of its own ("DevOps, that team, merge" wedged it between commas)
          means: "the sign-off a prod change needs, so the team that runs prod agrees first. That team is DevOps: it merges the pull request and confirms its run",
        }],
        // (D132) on the card's fourth row, UAT and prod, which stands at the step's end (it was on the run's
        // file row, which the card now follows)
        explore: {
          // (D154) which folders: "Compare folders first." named neither them nor what comes after
          "cell.row-after": "Only __DECK_ENV_DEV__'s entry asks for 3: nothing copies it to UAT or prod. Compare the three folders.",
        },
      },
      {
        words: "The warehouse runs 3 clusters when busy, then returns to 1.",
        objective: "Check the warehouse grows, then shrinks back",
        map: ["go analytics", "go none", "grow analytics"], // the minimap (34-map.js, D54)
        // (V9, ROUND8.md D58, brief C.6 and D) prod's way, on screen (F2); the cost went to the note
        // (D154) with its verb: it read "UAT next, so ..."
        caption: "UAT is next, so users try it before prod; prod needs a change request.",
        // (D106) the proof is the warehouse's own page (C2.3); the caption says UAT and prod
        // (D131) and the main quest's pay-off, said by whom it was for: the data scientist's ask, a week old
        // (D147) the confirm and the finished run said here, since job.13's narration no longer says them, and
        // the warehouse named: "Its own page" came straight after job.13's `max_num_clusters`. "proves the
        // change", so it keeps four lines at 390 wide (with "arrived" it took five and lay over the screen's last row)
        // (D164) "as the data scientist asked" took it to five again, opened by More: a full sentence, "When busy,
        // it ran 3 clusters and the queue drained", says it in four (the hourly cost was cut to fit; path.3 gives the rate, FACTS-R8 8.3)
        note: "A teammate confirmed and the run finished, but only `dev-data-science`'s own page proves the change: Scaling max 3. When busy, it ran 3 clusters and no queries waited, as the data scientist asked.", // (D177) "the queue drained": a queue of what? Queries, as job.0's picture names them ("queries waiting"); four lines at 390 wide, as it was
        mood: "build",
        cam: "queue",
        camFrom: "yard",
        zone: "databricks",
        dur: 14,
        // (D53) in from the yard; a push-in as the second and third blocks slide in, held while the queue
        // drains; back out as it shrinks. (No amber frame: the warehouse's own amber edges say "changed in
        // place"; the frame's amber is the drift's alarm alone)
        cine: { keys: [[0, "yard"], [0.18, "queue"], [0.38, "queue"], [0.5, "queueIn", "push"], [0.72, "queueIn"], [0.86, "queue"]], bars: [0.18, 0.9] },
        // (D107) find, place, test, what tests can't tell, the entry, the proof
        // (D117) find, test, the release, the version's move, the entry, the proof (C2.7 and C2.5 gave their
        // places to C2.10 and C2.11); Hard gains H27, the setting that got lost
        // (D162) seven, two of them new cases: C2.12 (a newer provider's new default) after F3, the provider's
        // page; C2.14 (an option read with no default) in C2.11's place, the runbook code's step
        // (D169) C2.15 in C2.10's place (job.9's release): why a module is taken by release, not from a branch (a new
        // case; C2.10 asked back job.9's caption)
        check: ["F3", "C2.12", "C2.8", "C2.15", "C2.14", "C2.9", "C2.3"],
        // (D147) H4 last: what it needs (a setting's own `~`, `-/+`) is taught at job.13, the chapter's last
        // step, so it comes after the questions on job.3 to job.11, in the story's order (same ids, same picks)
        checkHard: ["H5", "H6", "H18", "H7", "H29", "H4"], // (D118) H29 in H27's place
        // (D112) "a new setting": Hard's first question here was a workspace's setting (H4), Normal's a warehouse's (F3).
        // (D147) H4 is no longer first, and it is a teammate's change to a setting the workspace has, not a new one
        // (D131) "Practice", never a second ticket: what the questions are about (F3 says the new setting)
        // (D132) tied to the ask it practises: the data scientist's second (D164: no name)
        ticket: "questions on adding a new option, as you did for the data scientist.",
      },
    ],
    update(s, o) {
      SCR = Deck.screens;
      const p = s.p, b = s.beat;
      o.units.analytics.set(MADE);
      o.units.shared.set({ state: "running" });
      o.change.record({ shared: 1, analytics: 1 });
      if (b === 0) {
        // a week later the warehouse is too slow when busy: queries arrive faster than one block takes them
        // (D180, the opening plan's E6) while the card looks back on chapter 1 (moment 1), chapter 1's end: the warehouse
        // running, no queue (the queue is chapter 2's cause, and showed before its sentence). It builds as the chapter's
        // start opens (moment 2), or with the step's own play when the step opens there
        o.focus({ databricks: 1, azure: 0.5 });
        o.subject(["unit.analytics"]);
        const since = o.lookedBackFor();
        const k1 = since < 0 ? 0 : since === Infinity ? U.seq(p, 0.25, 0.9) : U.seq(since, 0.3, 3.2);
        const k2 = since < 0 ? 0 : since === Infinity ? U.seq(p, 0.3, 0.9) : U.seq(since, 0.4, 3.2);
        o.queue("analytics", 6 * k1, 0.5 * k2);
        o.label("queue", k1 > 0.38 ? 1 : 0);
        return;
      }
      if (b === 1) {
        // (repo looks) teams can only ask for what the code offers: the entry (the config repo's
        // sheet, its YAML lines) pins its two lines into the code card's two ports (the runbook
        // repo's HCL lines); the third port is an empty slot. A line the code has no option for,
        // `max_clusters: 3`, slides into the entry, its pin finds no port, it greys and drops: ignored
        o.focus("github");
        o.subject(["repo.config", "repo.code"]);
        const a = U.seq(p, 0.06, 0.16), ph = o.isPhone();
        // (D158) so the code needs a change, the first you design: the card of the six qualities of a good change
        // (Deck.goodChange, 05-place.js, which the codex keeps as "A good change"), each with chapter 2's own example
        // in words met by now. A wide screen shows it once the line has dropped, in the room top right. A phone
        // docks it under the caption from the step's start, so nothing moves while the step is read (the audit's
        // rule "moves"); (D159) there it is two rows, so the picture plays in the room under it at 390x690
        const G = Deck.goodChange, good = !!G && (ph || p >= 0.9);
        // (V9, D55: a phone names the two cards themselves, "config repo · YAML", "runbook repo · HCL":
        // the piles' own nameplates stood at the screen's edges there)
        o.entry("config.big", { a, label: p < 0.4 ? "the data science team's entry" : ph ? "__DECK_REPO_CONFIG_TITLE__ · YAML" : 0,
          // (D158) a phone: the line falls half as far, so in the room under the docked card it stays clear of the narration
          stray: ph ? Math.min(0.8, U.seq(p, 0.4, 0.88)) : U.seq(p, 0.4, 0.88) });
        o.codeCard("code.big", { a, sockets: BEFORE, label: ph && p > 0.15 ? "__DECK_REPO_RUNBOOK_TITLE__ · HCL" : 0, lit: { size: U.seq(p, 0.3, 0.36), auto_stop_mins: U.seq(p, 0.38, 0.44) } });
        if (ph) o.label("config", 0).label("code", 0);
        // (review M5) the first pin once the camera has come to rest
        o.pin(1, "size", U.seq(p, 0.2, 0.32));
        o.pin(2, "auto_stop_mins", U.seq(p, 0.28, 0.4));
        o.pin(3, "max_clusters", U.seq(p, 0.47, 0.68), { miss: true });
        // (D158) a phone: the empty slot's plate gives way to the card (the slot's own lettering says no line reads it)
        o.label("more", p > 0.2 && !ph ? 1 : 0).label("module", 0);
        if (good) {
          const lc = (t) => t.charAt(0).toLowerCase() + t.slice(1), bare = (t) => lc(String(t).replace(/\.$/, ""));
          // (D159) a phone docks the card from the step's start, so it holds two rows only, why and where the six
          // are, and the room under it keeps the step's own picture: the line that drops is the step's subject
          // (D177) the owner, 2026-12-06, quoting this card: "a good change has six qualities / why · every team's
          // warehouses use this code / the six · in the codex: A good change". Which change and which code are said
          // (a code change; the code you'll change), and each row reads on its own (STORY.md rule 10): "why" said why
          // what, and "in the codex: A good change" was a pointer that never said what is there
          // (D178) what the six are for, with no word that points: "every team's warehouses use that code" had no code on
          // the card to point at (the title names a code change), the owner's "this code" with one word changed. The
          // tag stands beside the title on a 1280px screen, as it did
          o.screen.show(SCR.card({ title: "a good code change has six qualities", tag: ph ? "" : "they keep every team's warehouses safe",
            // (a phone: one line a row, so the picture keeps its room under the card. The first row says what the six
            // are for, in the codex page's own word, safe; the second says what the codex page holds)
            rows: ph ? [{ name: "the six are for", t: "keeping every team's warehouses safe", id: "good-why" }, { name: "all six", t: "the codex page A good change lists them", id: "good-where" }]
              : G.rows.map((r, i) => ({ name: lc(r.name), t: o.isMid() ? r.short : bare(r.t), id: "good-" + i })) })).from(null);
        }
        return;
      }
      if (b === 2) {
        // (D63) two layers, one row each, lit in turn: 1. the foundation stack makes the workspace
        // itself; 2. the service stack fills it with the runbook repo's code. (D115) That code hands the
        // warehouses to the module repo's module (a line from the module repo to the service stack: it
        // ran to the foundation stack). A warehouse is inside the workspace, so its option goes
        // through service code
        o.focus({ github: 0.6, spacelift: 0.7, databricks: 1, azure: 0.5 });
        // (D118) the picture follows the card's three rows, at every size: the config repo lights with row
        // 1, the runbook repo and the service stack with row 2, the module repo and its line with row 3.
        // (The foundation stack's region and its label stood here while the card lit "config repo": a
        // name the step's card never said. It keeps its codex word and, wide, the line under the card)
        o.subject(["repo.config", "repo.module", "repo.code", "stack.service", "unit.shared", "unit.analytics"]);
        const a1 = U.seq(p, 0.1, 0.24), a2 = U.seq(p, 0.3, 0.46), a3 = U.seq(p, 0.56, 0.7);
        o.repo("config", a1);
        o.region("workspace", a2);
        o.stack("service", a2).repo("code", a2).repo("module", a3);
        if (a3 > 0) o.change.link(["module.top", "service.top"], a3, { color: "boneLight", thickness: 0.04, alpha: 0.95, arrow: true });
        // (a phone: the card's rows name the repos; no room for more names on the picture)
        const ph = o.isPhone();
        // (D116) and the module repo, where the step's one line starts (wide: nothing named that box)
        o.label("foundation", 0).label("service", !ph && a2 > 0.5 ? 1 : 0).label("module", !ph && a3 > 0.5 ? 1 : 0);
        // (D117) the card follows the entry, repo by repo, with each one's files (it listed the two stacks:
        // the picture's two regions still name them, and the foundation stack's line stands under the card)
        const lit = p < 0.1 ? 0 : p < 0.3 ? 1 : p < 0.56 ? 2 : 3;
        o.screen.show(SCR.card({ title: "where a warehouse option lives", tag: ph ? "" : "none knows max_clusters yet", n: lit, hot: p >= 0.8 ? 2 : undefined,
          rows: ph ? [
            { name: "1 · __DECK_REPO_CONFIG_TITLE__", t: "the entry: what a team wants", id: "row-cfg" },
            // (D177) each row says what "it" is: "reads it, hands it on" and "accepts it, sets it" did not
            { name: "2 · __DECK_REPO_RUNBOOK_TITLE__", t: "reads the entry, hands it to the module", id: "row-svc" },
            { name: "3 · __DECK_REPO_MODULE_TITLE__", t: "accepts the entry's values, makes the warehouse", id: "row-mod" },
          ] : [
            { name: "1 · __DECK_REPO_CONFIG_TITLE__", t: "the entry says what each team wants", id: "row-cfg" },
            { name: "2 · __DECK_REPO_RUNBOOK_TITLE__ · the service stack's code", t: "`__DECK_FILE_PARSING__` reads the entry · `main.tf` hands it to the workspace module, at a version", id: "row-svc" },
            { name: "3 · __DECK_REPO_MODULE_TITLE__ · the workspace module", t: "`__DECK_FILE_MODULE_INPUTS__` lists what it accepts · `__DECK_FILE_MODULE_WAREHOUSES__` sets it on the warehouse", id: "row-mod" },
          ],
          // (D154) with its verb: it ended "with code of its own: not on a warehouse's path"
          // (D177) the step's own word, a setting's path ("a warehouse's path" was a second name for it)
          say: [{ t: "the foundation stack makes the workspace itself; its code is not on a setting's path", after: 2 }] })).from(null);
        return;
      }
      if (b === 3) {
        // the code passes each option on, through the provider, to a Databricks setting: the
        // auto_stop_mins socket lights, a line runs into the plug and out to the warehouse
        o.focus({ spacelift: 1, databricks: 1, azure: 0.4 });
        o.subject(["stack.service", "plug", "unit.analytics"]);
        o.plug(1, U.seq(p, 0.1, 0.3));
        o.codeCard("service.code", { sockets: BEFORE, lit: { auto_stop_mins: U.seq(p, 0.12, 0.3) } });
        const k1 = U.seq(p, 0.2, 0.45), k2 = U.seq(p, 0.45, 0.85);
        const cardPt = [-3.2, 0.67 + 0.45, 1.0];
        if (k1 > 0) o.change.link([cardPt, "plug.service"], k1, { color: "boneLight", thickness: 0.04, alpha: 0.95 });
        if (k2 > 0) o.change.link(["plug.service", [-2.4, 0, 1.9], [-1.1, 0, 0.35], "side.analytics"], k2, { color: "boneLight", thickness: 0.04, alpha: 0.95, arrow: true });
        o.label("plug", 1);
        // (D87, D88) once the line leaves the plug, the provider is named as a card at the plug, the
        // thing the story has called the provider (a phone keeps the plug's own label: the card would
        // push the warehouse's chip out)
        o.callout("provider", o.isPhone() ? 0 : U.seq(k2, 0.3, 0.5), { at: "plug" });
        o.chip("analytics", k2 >= 0.9 ? 1 : 0, "auto stop: 10 minutes");
        o.units.analytics.name(k2 > 0.3 && k2 < 0.9 ? "a Databricks setting" : false);
        // the screen: the Terraform Registry, the provider's page; the filter typed, the version the runs use
        // the lookup's method, five plain steps, each lit in turn (review N3, D48.3): steps 1 to 3 and
        // 5 here; step 4 (the setting under Argument reference) is the next step's
        const ty = U.seq(p, 0.34, 0.5), step = p < 0.18 ? 0 : p < 0.32 ? 1 : p < 0.66 ? 2 : p < 0.74 ? 3 : p < 0.86 ? 4 : 5;
        o.screen.show(SCR.docs({ view: "find", filter: "sql_endpoint", typing: ty, version: "1.141.0", latest: "1.141.0", otp: false, versionRow: false, glosses: false, phoneNav: false, tabs: false,
          notes: [
            { t: "① what you want: a busy warehouse adds clusters", id: "m1", hot: step === 0 },
            { t: "② what Databricks calls it: Scaling, max clusters", id: "m2", hot: step === 1 },
            // (D116) whose code: the module repo's (a short window says "the module's": one row there)
            { t: o.isMid() ? "③ its resource, in the module's code: `databricks_sql_endpoint`" : "③ its resource, from the __DECK_REPO_MODULE_TITLE__'s code: `databricks_sql_endpoint`", id: "m3", hot: step === 2, phone: false },
            // (Version 12) a phone's one-line forms of ③ and the last row, so the seven rows still fit
            { t: "③ in the module's code: `databricks_sql_endpoint`", id: "m3", hot: step === 2, wide: false },
            // (D154) "Its default?" kept: a question that names its thing; "What is its default?" took a second row
            // on a 400 wide phone, and the screen then left two of its seven rows out (the audit's panel-lines)
            { t: "④ under Argument reference: is it required? Its default?", id: "m4", hot: step === 3 },
            // (D152) "a run prints it": a log is merge.3's word
            { t: "⑤ the version your runs use, `v1.141.0`: a run prints it", id: "ver-chip", hot: step >= 4, phone: false },
            { t: "⑤ your runs' version, `v1.141.0`: a run prints it", id: "ver-chip", hot: step >= 4, wide: false },
            // (Version 12, D51 point 2) the deck's own last row, dim, lit after the version row; its
            // row is there from the step's start, so a phone's docked screen never grows
            // (D65) a short window leaves this one out (Go deeper says it again)
            { t: "No such setting? First check a newer provider version (more in Go deeper)", id: "m6", dim: step < 5, hot: step === 5, phone: false, wide: !o.isMid() },
            { t: "No setting? Try a newer provider version (Go deeper)", id: "m6", dim: step < 5, hot: step === 5, wide: false },
          ],
          // (the link "open ↗" sits in the title bar: a short window takes the short title, so the bar stays one row)
          title: o.isMid() ? "Terraform Registry · databricks" : "Terraform Registry · databricks/databricks · Documentation", titlePhone: "Terraform Registry · databricks" })).from("plug");
        if (p < 0.32) o.screen.pointer(step === 0 ? "m1" : "m2", U.seq(p, 0.02, 0.08));
        else if (p < 0.5) o.screen.pointer("filter", U.seq(p, 0.32, 0.36));
        else if (p < 0.7) o.screen.pointer(o.isPhone() ? "m3" : "nav-resource", U.seq(p, 0.5, 0.56));
        else if (p < 0.86) o.screen.pointer("ver-chip", U.seq(p, 0.74, 0.8));
        else if (o.isMid()) o.screen.pointer("ver-chip", U.seq(p, 0.74, 0.8)); // (review) the last row is left out there
        else o.screen.pointer("m6", U.seq(p, 0.86, 0.92));
        return;
      }
      if (b === 4) {
        // an optional setting left out takes its default; for the most clusters it is 1, which is
        // what every warehouse has today: a "1" rises over each one's block
        o.focus({ databricks: 1, spacelift: 0.5, azure: 0.4 });
        o.subject(["unit.shared", "unit.analytics", "plug"]);
        o.plug(1, 0);
        const r1 = U.seq(p, 0.2, 0.42), r2 = U.seq(p, 0.4, 0.62);
        if (r1 > 0 && r1 < 1) o.change.read("plug.service", "block.shared", r1);
        if (r2 > 0 && r2 < 1) o.change.read("plug.service", "block.analytics", r2);
        o.chip("shared", r1 >= 1 ? 1 : 0).chip("analytics", r2 >= 1 ? 1 : 0);
        o.label("empty", p > 0.7 ? "the module's code sets 1, the default" : 0);
        o.units.analytics.name(p > 0.7 ? "dev-data-science · 1 cluster" : false);
        // (D65) a short window (1024x768): the one setting the step is about, so the page fits
        const short = o.isMid();
        o.screen.show(SCR.docs({ view: "section", args: short ? ["max_num_clusters"] : ["name", "cluster_size", "max_num_clusters"], hot: p > 0.62 ? "max_num_clusters" : undefined, version: "1.141.0", latest: "1.141.0",
          notes: [{ t: "④ under Argument reference: is it required? Its default?", id: "m4", hot: true, wide: false }],
          gloss: { cluster_size: "your entry's `cluster_size` goes here" }, phoneArgs: ["name", "cluster_size", "max_num_clusters"], tag: "the version your runs use",
          title: "Terraform Registry · databricks_sql_endpoint Resource", titlePhone: "Registry · sql_endpoint" })).from(null);
        if (short) o.screen.pointer("arg-max_num_clusters", U.seq(p, 0.5, 0.58));
        else if (p < 0.3) o.screen.pointer("arg-name", U.seq(p, 0.02, 0.1));
        else if (p < 0.5) o.screen.pointer("arg-cluster_size", U.seq(p, 0.3, 0.36));
        else o.screen.pointer("arg-max_num_clusters", U.seq(p, 0.5, 0.58));
        return;
      }
      if (b === 5) {
        // (D117) the far end first: on a branch of the module repo you add the option to the input that
        // lists what a warehouse may carry, and the warehouse's line sets Databricks' setting from it.
        // The picture: you at GitHub's desk, your blue dot to the module repo, twice (the two edits)
        o.focus("github").desks("github");
        o.subject(["repo.module"]);
        o.dev.pose("typing").you(1);
        const k1 = U.seq(p, 0.1, 0.3), k2 = U.seq(p, 0.46, 0.62), ph = o.isPhone();
        o.repo("module", 0.4 + 0.6 * k1);
        if (k1 > 0 && k1 < 1) o.change.typed("from", "module.top", k1);
        if (k2 > 0 && k2 < 1) o.change.typed("from", "module.top", k2);
        o.label("module", "__DECK_REPO_MODULE_TITLE__ · your branch").label("code", 0).label("config", 0);
        // the screen: the module repo's two files, the lines themselves (example/module-repo/variables.tf
        // lines 44, 45 and 72; warehouses.tf line 10). Line 45 ends at "optional(number": what the module
        // does for a caller that passes no value is not this step's (the default is job.10's question)
        // (D159) a phone: line 44 gives way to the rule's own message (line 73, one row: what stands between its
        // quote and "between" gives way to "…"), straight under line 45 of the same file, so the codex's link "A
        // rule: 1 to 4 clusters" lands on the message at every size; the warehouses file's line follows it
        const rule = { source: "module-variables", lines: [73], dim: p < 0.74, trim: { 73: "between 1 and 4." } };
        o.screen.show(SCR.editor({ source: "module-variables", range: [44, 45], phone: [45], typed: [45], dim: [44], tree: false, squeeze: true, trim: { 45: "optional(number" },
          gloss: ph ? undefined : { 44: "what a warehouse may carry today", 45: "new: a team's entry may ask for it" },
          more: (ph ? [Object.assign({}, rule, { phone: true, headPhone: false, elide: { 73: ['"', "between"] } })] : []).concat([{ source: "module-warehouses", lines: [10], phone: true, mark: "+", typed: true, wait: k2 < 0.5 || undefined, head: ph ? "__DECK_REPO_MODULE_TITLE__ · __DECK_FILE_MODULE_WAREHOUSES__:" : "__DECK_REPO_MODULE_TITLE__ · __DECK_FILE_MODULE_WAREHOUSES__: it said 1; now the input sets it", gloss: ph ? undefined : { 10: "Databricks' name for it" } }]
            // (D158) hardened, named where it is shown: the rule, and its message says what to fix. (D159) the step's
            // own word "rule" (a second name, "guardrail", was taught nowhere); a phone shows the line above
            // (variables.tf line 73, as far as "between 1 and 4.": the rest of the message is "Leave it out for 1.",
            // the words D113 keeps off the page). The narration says 1 to 4 and why; the line says what a refused
            // value is told, which is what makes the rule easy to act on
            .concat(ph ? [] : [Object.assign({}, rule, { head: "hardened: the rule in __DECK_FILE_MODULE_INPUTS__, and its message says what to fix" })])),
          title: "__DECK_REPO_MODULE_TITLE__'s code" })).from("dev");
        return;
      }
      if (b === 6 || b === 7) {
        // (D117) the tests are the module repo's, so the picture is too (it stood on the runbook repo: a
        // pull request mark on its branch line, its code card): the module repo lit, the stand-in (the
        // provider's plug, drawn dashed) in front of it, three trips there and back, a tick for each
        // (D121) job.7 holds the same picture, every tick standing: its card says what each one proves
        const q = b === 7 ? 1 : p;
        o.focus({ github: 1, spacelift: 0.3 });
        o.subject(["repo.module", "mock"]);
        o.repo("module", 1);
        const spot = o.mockAt("module"), ph = o.isPhone();
        o.mock(1, 0.6, "module").label("mock", "stand-in for Databricks");
        if (b === 6) for (let i = 0; i < 3; i++) {
          const a = 0.22 + i * 0.22;
          o.change.read("module.top", spot, U.seq(p, a, a + 0.09));
          o.change.read(spot, "module.top", U.seq(p, a + 0.1, a + 0.19), { color: Deck.kit.C.thread });
        }
        // (D154) the first test said by what it gives, as the other two: "not set: 1 cluster" left out which
        // thing was not set (D119)
        o.ticks(q < 0.41 ? 0 : q < 0.63 ? 1 : q < 0.85 ? 2 : 3, ["no max_clusters: gets 1", "asks for 3: gets 3", "asks for 5: refused"]);
        // (the module repo's plate steps aside once the first tick stands by it: the card's tag names the repo)
        o.label("config", 0).label("code", 0).label("module", ph || q >= 0.41 ? 0 : "__DECK_REPO_MODULE_TITLE__ · your branch");
        // (D117) the run's own words: the three run lines and the count are the capture's (content/
        // captured-r8/test-module-pass-1.1.0.txt lines 11 to 13 and 17), never retyped
        const cap = (n) => { const l = Deck.lines ? Deck.lines("test-module-pass-1.1.0", [[n, n]]) : null; return l && l[0] ? String(l[0].t).trim() : ""; };
        const runs = [11, 12, 13].map((n) => "`" + cap(n).replace(/^run "|"\.\.\. pass$/g, "") + "`"), count = cap(17).replace(/^Success! |\.$/g, "").replace(", 0 failed", ", 0\u00a0failed");
        const n = p < 0.08 ? 0 : p < 0.36 ? 1 : p < 0.62 ? 2 : 3;
        if (b === 6) {
          // (D121) why you test, why on a stand-in, then how you run them
          // (review) what a test is sits on the card itself, not only behind More; the phone's rows keep
          // their subjects (a fake Databricks; your 3 and 4 older)
          const n4 = p < 0.08 ? 0 : p < 0.3 ? 1 : p < 0.5 ? 2 : p < 0.7 ? 3 : 4;
          o.screen.show(SCR.card({ title: "why you test, and how", tag: "__DECK_REPO_MODULE_TITLE__", n: n4,
            // (D154) each row a clause with its verb and its nouns: "a made-up entry in, what should come out",
            // "nothing real, seconds, no cost" and "your 3 and 4 older" each left a word to be supplied
            rows: ph ? [
              { name: "why test", t: "you can't try new code on real warehouses", id: "row-why" }, // (D177) "it" named nothing on the card
              { name: "a test", t: "a check you write once: it feeds the code a made-up entry and says what should come out", id: "row-test" },
              { name: "on a stand-in", t: "a fake Databricks: it touches nothing real, is quick and costs nothing", id: "row-stand" },
              { name: "run them", t: "`terraform test`: your 3 tests and 5 older ones: `" + count + "`", id: "row-cmd" },
            ] : [
              { name: "why test", t: "this code runs in every environment, prod too, and can't be tried on a real warehouse", id: "row-why" },
              { name: "a test", t: "a check you write once: it feeds the code a made-up entry and says what should come out", id: "row-test" },
              { name: "on a stand-in", t: "a fake Databricks: nothing real is touched, a run takes seconds and costs nothing", id: "row-stand" },
              { name: "run them · `terraform test`", t: "in the __DECK_REPO_MODULE_TITLE__'s folder, before its pull request · `" + count + "`: your 3 tests, 5 old ones", id: "row-cmd" },
            ],
            titlePhone: "why you test, and how" })).from(null);
          return;
        }
        // (D121) job.7: what each test proves, why they stay, what no test can tell
        o.screen.show(SCR.card({ title: "what your tests prove", tag: "__DECK_REPO_MODULE_TITLE__", n,
          rows: ph ? [
            // (D154) as the wide row says them: "3 gives 3" left out who asks
            { name: "they prove", t: "an entry with no `max_clusters` keeps 1 · asking for 3 gives 3 · asking for 5 is refused", id: "row-tests" },
            { name: "they stay", t: "whoever changes it next should run them", id: "row-stay" },
            { name: "they can't", t: "show what changes in Databricks", id: "row-cant" },
          ] : [
            { name: "the tests · tests/warehouses.tftest.hcl", t: "an entry with no `max_clusters` keeps 1 · asking for 3 gives 3 · asking for 5 is refused", wide: runs, id: "row-tests" },
            { name: "they stay in the repo", t: "whoever changes this code next should run them, so a break in `max_clusters` is caught before it merges · the 5 older tests guard other people's options", id: "row-stay" },
            { name: "what they can't tell", t: "what changes in the real Databricks: that is the plan's job", id: "row-cant" },
          ],
          titlePhone: "what your tests prove" })).from(null);
        return;
      }
      if (b === 8) {
        // (D173) the module's numbered versions, before the release relies on them. The picture is the release's own (the
        // next step keeps the camera): the module repo at `1.0.0` (its box's tag), the service stack whose code calls it,
        // and the line between them, dim, the version it asks for. The screen: main.tf's two lines that pick the module
        // (example/before/runbook-repo/stack-types/databricks-service/main.tf 130 and 131), under main.tf's own title
        // (STORY.md rule 14), and the deck's words under them, lit in turn: what a version's number says, then what line
        // 131 asks for. A phone has no glosses: the two rows say it there too, and keep their room from the start, so the
        // docked screen never grows
        o.focus({ github: 1, spacelift: 0.8, databricks: 0.6, azure: 0.4 });
        o.subject(["repo.module", "repo.code", "stack.service"]);
        const ph = o.isPhone(), num = U.seq(p, 0.2, 0.26), yrs = U.seq(p, 0.35, 0.41), rng = U.seq(p, 0.5, 0.56);
        o.moduleTag("1.0.0");
        o.repo("module", 1).repo("code", 0.4 + 0.6 * U.seq(p, 0.44, 0.56)).stack("service", U.seq(p, 0.44, 0.6));
        o.links({ module: [1, 0.3 + 0.3 * rng] });
        o.label("module", ph ? 0 : 1).label("service", !ph && p > 0.5 ? 1 : 0).label("code", 0).label("config", 0);
        // (a phone: line 131 alone, under main.tf's own title; the note's first sentence names the module registry, which
        // line 130's address is. Six rows, so the picture keeps its room under the docked screen at 390x690)
        o.screen.show(SCR.editor({ source: "service-main-before", range: [130, 131], phone: [131], tree: false, above: false, squeeze: true, hot: rng >= 1 ? 131 : undefined,
          gloss: ph ? undefined : { 130: "from the module registry, by name" },
          say: [
            // what the number says (CHANGELOG.md 3-8, in plain words)
            // (D177) "adds and breaks nothing" could be read as "adds nothing": only adds, as the codex word says it
            { t: "A new first number may break code; a new middle one only adds; a new last one fixes.", id: "ver-number", hot: num >= 1 && yrs < 1, wait: num < 1, rows: ph ? 2 : undefined },
            // (D174) the story's own number, a real three-part one, with the word it teaches, the version tag, where every
            // size shows it (it was the note's second sentence, behind More; a phone showed only line 131's two numbers):
            // the next headline releases `1.1.0`. One row on a 390px phone
            { t: "Your change adds, so its version tag is `1.1.0`.", id: "ver-yours", hot: yrs >= 1 && rng < 1, wait: yrs < 1 },
            // what line 131 asks for, every run (main.tf 121-128)
            // (D174) with the word it teaches, the range; one row on a 390px phone, so the picture keeps its 120px under the
            // docked screen ("never `2.0.0`" took a second: "1.x" says it after the row on the first number, and the
            // release's note says it in words, `~> 1.0` never takes `2.0.0`)
            // (D177) a sentence with its verb, the word before its example: "`~> 1.0`, a range: the newest ..." wedged
            // the word between a comma and a colon (STORY.md rule 7)
            { t: "The range `~> 1.0` takes the newest 1.x at each run.", id: "ver-range", hot: rng >= 1, wait: rng < 1 },
          ],
          title: "__DECK_REPO_RUNBOOK_TITLE__ · stack-types/databricks-service/main.tf", titlePhone: "__DECK_REPO_RUNBOOK_TITLE__ · main.tf" })).from(null);
        if (p < 0.35) o.screen.pointer("ver-number", U.seq(p, 0.2, 0.26));
        else if (p < 0.5) o.screen.pointer("ver-yours", U.seq(p, 0.35, 0.41));
        else o.screen.pointer("line-131", U.seq(p, 0.5, 0.56));
        return;
      }
      if (b === 9) {
        // (D117) the release. The module repo's version turns to 1.1.0 (D165: published to the registry,
        // where the runbook code's range "~> 1.0" takes it at each stack's next run); a plan reads both
        // warehouses and finds nothing to change (content/captured-r8/plan-after-module-release.txt).
        // Then the contrast, as a card
        o.focus({ github: 1, spacelift: 0.8, databricks: 0.9, azure: 0.4 });
        o.subject(["repo.module", "stack.service", "unit.shared", "unit.analytics"]);
        const tag = U.seq(p, 0.1, 0.22), ph = o.isPhone();
        o.moduleTag(tag >= 0.5 ? "1.1.0" : "1.0.0");
        o.repo("module", 0.5 + 0.5 * U.seq(p, 0.1, 0.3)).stack("service", U.seq(p, 0.36, 0.5));
        // (D167) the release reaches the stack at its next run, by itself (the range): the line from the module repo
        // brightens as the stack lights and its plan reads both warehouses (it stayed dim: nothing reached the stack)
        o.links({ module: [1, 0.3 + 0.7 * U.seq(p, 0.36, 0.5)] });
        const pk = U.seq(p, 0.4, 0.62);
        o.plan(pk, [["shared", "same"], ["analytics", "same"]], {});
        o.agree("shared", U.seq(p, 0.5, 0.6)).agree("analytics", U.seq(p, 0.56, 0.66));
        // (a phone: the card and the caption say it; the name stood on the caption's last words at 390x690)
        o.units.analytics.name(!ph && p > 0.62 ? "nothing changes" : false);
        o.label("module", ph ? 0 : tag >= 0.5 ? "__DECK_REPO_MODULE_TITLE__ · released" : 1).label("service", !ph && p > 0.36 ? 1 : 0);
        if (p < 0.36) {
          // the CHANGELOG's own lines for 1.1.0 (example/module-repo/CHANGELOG.md 20, 24, 25), and the
          // line of main's runbook code that asks the registry for a range (example/before/.../main.tf 131)
          // (D169) the CHANGELOG's reason, one clause where it is shown: a teammate reads it in the release's review,
          // before every stack in range takes it (a phone has no glosses: its title bar says what the file is for)
          o.screen.show(SCR.editor({ source: "module-changelog", range: [[20, 20], [24, 25]], phone: [24], typed: [20], tree: false, clip: { 24: "on a warehouse" },
            gloss: ph ? undefined : { 20: "what changed and what to do, read in review before stacks take it" },
            // (D173) STORY.md rule 14, the owner at this card: one file under its own title. The CHANGELOG under the CHANGELOG's,
            // and main.tf's line 131, the range job.8 taught, under its own repo and file, at every size (the phone's head
            // read "runbook code asks for any 1.x:", under a card the owner read as the module repo's CHANGELOG)
            more: [{ source: "service-main-before", lines: [131], phone: true, dim: true, head: ph ? "__DECK_REPO_RUNBOOK_TITLE__ · main.tf:" : "__DECK_REPO_RUNBOOK_TITLE__ · main.tf on __DECK_BRANCH__: its range takes 1.1.0 too" }],
            // (D169) a phone has no glosses: its title bar says what the CHANGELOG is for (the headline names the module)
            title: "__DECK_REPO_MODULE_TITLE__ · CHANGELOG.md", titlePhone: "CHANGELOG.md: read before stacks take it" })).from(null); // (D170) the why, not what it holds
        } else if (p < 0.72) {
          o.screen.show(SCR.run({ title: "", state: pk >= 0.9 ? "Finished" : "Planning", head: { by: true, pill: false }, buttons: null,
            plan: { source: "plan-after-module-release", lines: [[2]], phone: [[2]], wait: pk < 0.85, hot: 2, band: "plain" }, phone: ["head", "plan", "state"],
            // (D166) the release's own way back, where the release happens (job.12's is the runbook merge's)
            // (D177) which repo the pull request is in: the runbook repo, whose code asks for the version
            notes: [{ t: "the way back: if `1.1.0` goes wrong, a runbook pull request asks for exactly `1.0.0`", at: "end", phone: true, wait: pk < 0.9, id: "way-back-release" }] })).from(null);
        } else {
          // the contrast, one line for each repo: how far a change in it reaches
          // (D168) the teams row and the tag "a change's blast radius" went to job.11's word: one new idea a step, and a
          // phone never showed them. Each row says what it reaches in full ("every team's, in its range" had no noun)
          o.screen.show(SCR.card({ title: "how far a change reaches", tag: "", hot: 2,
            // (D154) each row names what it reaches: "every one" and "none, until asked for" left the
            // environment and the asker to be supplied, and "no one" (wide) said nobody, a person
            rows: ph ? [
              // (a phone keeps three rows, so the card is no taller than the run before it, which the audit's rule
              // "moves" asks; the caption says "next run")
              { name: "an entry", t: "one environment", id: "row-entry" },
              { name: "a runbook merge", t: "every environment", id: "row-runbook" },
              { name: "a module release", t: "every environment in its range", id: "row-module" },
            ] : [
              { name: "a config entry", t: "reaches one environment: the one whose folder it is in", id: "row-entry" },
              { name: "a runbook merge", t: "is read from `__DECK_BRANCH__` at every run: every environment, at its next run", id: "row-runbook" },
              // (D166) the phone's row and this one say the same; no "major release" (H28 states its own `~> 2.0`)
              { name: "a module release", t: "is taken by every environment in its range, at its next run", id: "row-module" },
            ] })).from(null);
        }
        return;
      }
      if (b === 10) {
        // your new option goes into the code on your branch only: a dashed blue socket
        o.focus("github").desks("github");
        // (D117) the module repo beside it: once answered, a line from it to your branch's card, the version
        // your branch now asks for
        o.subject(["repo.code", "repo.module"]);
        o.dev.pose("typing").you(1);
        const t = o.answeredFor(), k = t < 0 ? 0 : Math.min(1, t / 4);
        o.codeCard("code.branch", { sockets: BRANCH, lit: { max_clusters: o.answered() ? U.seq(k, 0.6, 1) : 0 } });
        if (o.answered()) o.change.typed("from", "branch.code", U.seq(k, 0.35, 0.7));
        if (o.answered() && k > 0.5) o.change.link(["module.top", "branch.code"], U.seq(k, 0.5, 0.9), { color: "boneLight", thickness: 0.04, alpha: 0.95, arrow: true });
        // (a phone: the card's own nameplate says whose code and which branch, over the card, so no
        // label lies on it)
        const ph = o.isPhone();
        o.label("branch", ph ? 0 : 1).label("socket", o.answered() && k > 0.7 && !ph ? 1 : 0);
        o.label("code", ph ? 0 : "__DECK_REPO_RUNBOOK_TITLE__ · your branch");
        if (ph) o.codeCard("code.branch", { sockets: BRANCH, lit: { max_clusters: o.answered() ? U.seq(k, 0.6, 1) : 0 }, label: "__DECK_REPO_RUNBOOK_TITLE__ · your branch" });
        // (review E1; D62) the option in config.tf, the line that reads it from a team's entry
        // (D111) the default's value is the question's answer: while the question is open the line is
        // typed only as far as the comma, the caret after it, on a phone too, and nothing on the screen
        // says 1. Once answered, the value types in
        // (D173) STORY.md rule 15: the whole line as far as the value (a phone elided `w.max_clusters` to "…", and the
        // owner read "try(…," with no way to tell what it did), and its plain reading under it, the value left to the
        // question; then why the line needs one: the error a plan stops with when an entry lacks a key the code reads, as a
        // plan printed it for `auto_stop_mins` (content/captured-r8/plan-refused-missing-key.txt line 7, on config.tf's
        // line 34), under its own head. main.tf's range is job.8's and job.9's, each under main.tf's own title (STORY.md
        // rule 14), so it left this card. Once answered, a wide screen adds the module's own default (variables.tf 45),
        // with why there are two: yours keeps an older entry's plan from stopping; the module's guards any other code
        const PRE = "max_clusters   = try(w.max_clusters, ";
        const done = o.answered(), typedIn = done && k >= 0.4;
        o.screen.show(SCR.editor({ source: "service-config", range: [34, 35], phone: [35], typed: [35], typing: done ? { from: PRE, k: U.seq(k, 0, 0.4) } : PRE, dim: [34], tree: false, squeeze: true, flush: true,
          // (D154) "an entry with no max_clusters gets 1": "not set, it is 1" left out which thing is not set (D119)
          gloss: ph ? undefined : { 34: "an option your entry uses", 35: typedIn ? "yours: an entry with no max_clusters gets 1, and its plan goes on" : "a new option: read from a team's entry" },
          // (the value is the question's: "…" until the pick, as the line's own caret stands where it goes; one row on a
          // 390px phone, so the docked screen leaves the question's card its room)
          say: [{ t: "use the entry's `max_clusters` if it has one; if not, " + (typedIn ? "1." : "…"), id: "try-reading", hot: true }],
          // (a phone: four rows above the choices, the line and its reading; the question's situation says the error in words)
          more: (ph ? [] : [{ source: "captured-r8/plan-refused-missing-key", lines: [7], dim: true, id: "missing",
            head: "a plan's error when an entry lacks a key the code reads, such as auto_stop_mins:" }])
            .concat(!ph && done ? [{ source: "module-variables", lines: [45], dim: true, head: "__DECK_REPO_MODULE_TITLE__ · __DECK_FILE_MODULE_INPUTS__ at 1.1.0: the module's own default", gloss: { 45: "for any other code that calls the module" } }] : []),
          title: "__DECK_REPO_RUNBOOK_TITLE__ · stack-types/databricks-service/__DECK_FILE_PARSING__", titlePhone: "__DECK_REPO_RUNBOOK_TITLE__ · __DECK_FILE_PARSING__" })).from("dev");
        return;
      }
      if (b === 11) {
        // your branch's plan: the stack runs your branch's code, and nothing would change
        const AT = 0.3, after = U.seq(p, AT, 1), did = o.didIt();
        o.focus({ github: 1, spacelift: 1, databricks: 0.9, azure: 0.4 });
        o.subject(["repo.config", "repo.code", "stack.service", "unit.shared", "unit.analytics"]);
        o.links(MAP, 0.3);
        // (D106) the run plays a little faster, so its four steps can stand as a card at the end
        const close = U.seq(after, 0.62, 0.74), arrow = U.seq(after, 0.02, 0.16) * (1 - close); // (D92: no config pull request lands any more)
        o.links({ code: 1, "branch.service": arrow }, 1);
        const ride = U.seq(after, 0.16, 0.32);
        o.codeCard(ride <= 0 ? "code.branch" : ride < 1 ? { ride: "branch.service", k: ride } : "service.code", { sockets: BRANCH, label: ride > 0 && ride < 1 ? "your branch's code" : 0, a: 1 - U.seq(after, 0.66, 0.76) });
        const pk = U.seq(after, 0.32, 0.6);
        o.plan(pk, [["shared", "same"], ["analytics", "same"]], {});
        o.agree("shared", U.seq(after, 0.46, 0.58)).agree("analytics", U.seq(after, 0.58, 0.7));
        o.units.analytics.name(after > 0.6 ? "nothing changes" : false);
        // (D92) the stack's Environment: RUNBOOK_REF typed to your branch, then Trigger; the run plans
        // your branch's code (No changes) and finishes with no Confirm (D104), and RUNBOOK_REF goes back to the main branch
        // (D106) once it has finished, the four steps as a numbered card (as merge.2's and merge.3's)
        const steps = did && after >= 0.78, lit = 1 + Math.floor(3.999 * U.seq(after, 0.78, 0.9));
        if (!did) o.screen.show(SCR.stack({ tab: "Environment", env: [{ name: "RUNBOOK_REF", value: "add-max-clusters", typed: "add-max-clusters", hot: true }], trigger: "show" })).from("dev");
        else if (steps) o.screen.show(SCR.card({ title: "your branch's plan: the steps", tag: o.isPhone() ? "" : "__DECK_ENV_DEV__'s service stack", n: o.isPhone() ? lit + (lit >= 4 ? 1 : 0) : lit, hot: lit >= 4 ? (o.isPhone() ? 4 : 3) : undefined,
          // (a phone: no tag, and five one-line rows, so the docked screen keeps the run's height)
          rows: o.isPhone() ? [
            { name: "1 · Set `RUNBOOK_REF`", t: "to your branch", id: "row-ref" },
            { name: "2 · Trigger", t: "a run of your code", id: "row-trigger" },
            { name: "3 · Read the plan", t: "`No changes`", id: "row-read" },
            { name: "· It finishes", t: "nothing to confirm", id: "row-done" },
            { name: "4 · Set it back", t: "to `__DECK_BRANCH__`", id: "row-back" },
          ] : [
            { name: "1 · Set `RUNBOOK_REF`", t: "to your branch, `add-max-clusters`, in the stack's Environment", id: "row-ref" },
            { name: "2 · Trigger", t: "a run of your branch's code, before you merge", id: "row-trigger" },
            { name: "3 · Read the plan", t: "`No changes`: it finishes, with nothing to confirm", id: "row-read" },
            { name: "4 · Set it back", t: "`RUNBOOK_REF` = `__DECK_BRANCH__`: its runs use `__DECK_BRANCH__`'s code again", id: "row-back" },
          ] })).from(null);
        else o.screen.show(SCR.run({ title: "Plan of add-max-clusters", kind: "Tracked run", by: "triggered by you", state: after < 0.6 ? "Planning" : "Finished", head: false,
          plan: { source: "plan-branch-max-clusters", lines: [[2]], phone: [[2]], hot: 2, band: "plain", wait: after < 0.58 },
          notes: [{ t: "RUNBOOK_REF = add-max-clusters", typed: "add-max-clusters", id: "branch-row", at: "top", wait: after < 0.04 }, { t: "finished · RUNBOOK_REF back to __DECK_BRANCH__", at: "end", phone: true, wait: close <= 0 }],
          phone: ["plan", "state"] })).from("dev");
        point(o, s, AT, "trigger", after);
        return;
      }
      if (b === 12) {
        // a merge in the runbook repo starts nothing: stillness; then you start the run
        o.focus({ github: 1, spacelift: 1, databricks: 0.6 }).desks("spacelift");
        o.subject(["repo.code", "stack.service"]);
        o.links(MAP, 0.3);
        const slide = U.seq(p, 0.1, 0.28);
        const press = U.seq(p, 0.5, 0.54), pressed = p >= 0.55, pk = U.seq(p, 0.68, 0.95);
        const rideK = U.seq(p, 0.58, 0.7);
        o.codeCard(slide < 1 ? { from: "code.branch", to: "code.main", k: slide, hop: 0.15 } : rideK <= 0 ? "code.main" : rideK < 1 ? { ride: "code.service", k: rideK } : "service.code", { sockets: slide > 0.6 ? MERGED : BRANCH });
        o.still(p > 0.3 && p < 0.55 ? 1 : 0);
        o.dev.pose(p > 0.44 ? "typing" : "still").you(1);
        o.start(U.seq(p, 0.55, 0.62));
        o.plan(pk, [["shared", "same"], ["analytics", "same"]], {});
        o.label("main", p > 0.3 && p < 0.55 ? "merged, but no run starts" : 0);
        o.label("service", p >= 0.55 ? (p < 0.75 ? "you start it" : 1) : 0);
        // (D166) this run follows the runbook merge, so its way back reverts that merge; the release's own way back
        // (ask for exactly 1.0.0) is on job.9's run, where the release happens
        // (D158) resilient, named where the new code has reached every environment: the way back is a pull request
        // ((D159) with its condition, "if 1.1.0 goes wrong": this run plans No changes, so a bare "go back" had no why)
        // that asks for the exact version that worked (example/runbook-repo/.../main.tf line 128: "Rolling back:
        // ask for the exact version that worked"). At 1.0.0 the module does not list max_clusters, so Terraform drops it with no error, and its
        // warehouses file sets 1 again. Its room is kept from the step's start, so the docked screen never grows
        o.screen.show(SCR.run({ title: "", state: !pressed ? null : pk >= 0.72 ? "Finished" : "Planning", trigger: pressed ? null : press > 0.5 ? "pressed" : "show", head: { by: pressed, pill: false },
          buttons: null, plan: { source: "plan-no-changes", lines: [[2]], phone: [[2]], wait: pk < 0.7, hot: 2, band: "plain" }, phone: ["head", "plan", "state"],
          // (D177) "reverts" is taught nowhere: undoes; and "it" is the new code
          notes: [{ t: "resilient: if the new code goes wrong, a pull request undoes your runbook change", at: "end", phone: true, wait: pk < 0.9, id: "way-back" }] })).from("dev");
        if (!pressed) o.screen.pointer("trigger", U.seq(p, 0.4, 0.5), press);
        return;
      }
      if (b === 13) {
        // the new option used: the data science team's entry gains one line, which pins into the now-solid
        // third socket where chapter 2's first thread found nothing (job.1 reversed)
        o.focus("github");
        o.subject(["repo.config", "repo.code"]);
        // (D132) the run plays in the step's first 70% (q: its own time, 0 to 1, as when the step was ten
        // seconds), then the steps' card comes in and stands until the learner moves on
        const q = Math.min(1, p / 0.7);
        const grow = U.seq(q, 0.12, 0.3);
        const ph = o.isPhone();
        o.entry("config.big", { bars: grow > 0.5 ? 4 : 3, label: q < 0.6 ? "the data science team's entry" : ph ? "__DECK_REPO_CONFIG_TITLE__ · YAML" : 0 });
        o.codeCard("code.big", { sockets: MERGED, label: ph ? "__DECK_REPO_RUNBOOK_TITLE__ · HCL" : 0, lit: { size: 1, auto_stop_mins: 1, max_clusters: q > 0.62 ? 1 : 0 } });
        if (ph) o.label("config", 0).label("code", 0);
        o.pin(1, "size", 1);
        o.pin(2, "auto_stop_mins", 1);
        o.pin(3, "max_clusters", U.seq(q, 0.32, 0.62));
        // (V9 final, art MUST-FIX 10) one apricot plate at a time: the entry's own until 0.6, then the repo's
        if (!o.isPhone()) o.label("config", q >= 0.6 ? "__DECK_REPO_CONFIG_TITLE__ · what each environment has" : 0).label("code", "__DECK_REPO_RUNBOOK_TITLE__ · reads entries");
        o.label("module", 0);
        const planned = q > 0.66;
        // (D131) "as in chapter 1" said as steps: a numbered card, each row in its Training row's words
        // (Deck.training: entry, confirm, page; then Deck.trainingAfter). The last two rows are what comes
        // next: the page (job.14), UAT and prod. A phone's card keeps the run's height (its last row's
        // room), so the docked screen does not move when the card comes in.
        // (D132) After the run, at the step's end, as rename.2's and job.11's steps follow their runs: it
        // opened the step and the run covered it four seconds in, before anyone could read it, for good.
        // Now it stays until Next, the ⊕ on its UAT and prod row. Its title says which rows chapter 1 did:
        // it never opened the warehouse's own page (job.14) nor went to UAT or prod
        if (p >= 0.7) {
          const lit = 1 + Math.floor(3.999 * U.seq(p, 0.72, 0.88));
          // (D154) the title and row 2 with their verbs: "1 and 2 as in chapter 1", "one warehouse, in place"
          // (D155) the noun said: "1 and 2 are chapter 1's" left the reader to supply chapter 1's what; "the
          // entry's steps: 1 and 2 are as in chapter 1" took two lines on a phone, and the card grew as it came in
          o.screen.show(SCR.card({ title: "steps 1 and 2 are the same as in chapter 1", tag: ph ? "" : "__DECK_ENV_DEV__ first, then UAT and prod", n: lit, hot: lit >= 4 ? 3 : undefined,
            rows: ph ? [
              { name: "1 · Add the option", t: "to the entry; run the check", id: "row-entry" },
              // (D177) what is confirmed: the plan ("a change in place" did not say; the caption says in place, and
              // with both the row took two lines and the card left its last row out)
              { name: "2 · A teammate confirms", t: "the plan", id: "row-confirm" },
              { name: "3 · Check its own page", t: "Scaling: max 3", id: "row-page" },
              { name: "4 · Then UAT, then prod", t: "one pull request each; prod's also needs a change request", id: "row-after", minRows: 4.29 },
            ] : [
              { name: "1 · Add the option to a team's entry", t: "look up its key in the __DECK_REPO_RUNBOOK_TITLE__'s code, run the config check yourself, then open a config pull request", id: "row-entry" },
              { name: "2 · A teammate confirms its plan", t: "read it together first: one warehouse changed in place, up to 3 clusters", id: "row-confirm" },
              { name: "3 · Check the warehouse's own page", t: "in Databricks its Scaling says max 3: the proof it arrived", id: "row-page" },
              { name: "4 · Then, with your team: UAT, then prod", t: "one pull request each · prod's also needs a change request; DevOps merges it and confirms its run", id: "row-after" },
            ] })).from(null);
          return;
        }
        o.screen.show(SCR.run({ title: "", by: "started by the merge", state: planned ? "Finished" : "Planning", head: { by: false, pill: true }, buttons: null, confirmedBy: planned ? "a teammate" : undefined, ctlSay: planned ? undefined : "a teammate confirms or discards", config: { line: 7, add: "max_clusters: 3", addNo: 10 },
          // (D146) the resource's line (9) over the setting's (11): a wide screen shows them as printed, one
          // inside the other; a phone says each level in the deck's words, mark first, and the summary's counts
          // in one row (the line took two there, and the screen ran out of rows before "a teammate
          // confirmed"; left out, the screen was a row shorter than the steps' card that follows it)
          plan: { source: "plan-max-clusters-3", lines: [[9], [11], [18]], phone: [[9], [11], [18]], plain: { 9: "`~ resource` the same warehouse, changed in place", 11: "`~ max_num_clusters` this setting only, 1 → 3", 18: "`0 to add, 1 to change, 0 to destroy`" }, hot: 18, band: "plain", wait: !planned }, phone: ["plan", "ctl"] })).from(null);
        return;
      }
      // it grows when busy, and shrinks back: applied in place (amber edges, a write, no twin), the
      // queue builds, a second and a third block slide in, the queue drains, back to one; the next
      // plan's read comes back teal
      o.focus({ databricks: 1, azure: 0.5 });
      o.subject(["unit.analytics"]);
      // (review M9) the change in place plays once the camera has come to rest
      const amber = U.seq(p, 0.2, 0.26) * (1 - U.seq(p, 0.34, 0.38));
      const wr = U.seq(p, 0.28, 0.36);
      o.units.analytics.set({ differs: amber });
      if (wr > 0 && wr < 1) o.change.write("plug.service", "bay.analytics", wr);
      const grow = U.seq(p, 0.38, 0.55), shrink = U.seq(p, 0.72, 0.85);
      o.clusters("analytics", 1 + 2 * grow - 2 * shrink);
      o.queue("analytics", 6, 6 * U.seq(p, 0.38, 0.72));
      const rd = U.seq(p, 0.86, 0.96);
      o.plan(rd, [["analytics", "same"]], {});
      o.agree("analytics", U.seq(p, 0.92, 1));
      const word = p < 0.38 ? "up to 3 clusters" : p < 0.72 ? (grow >= 1 ? "3 clusters" : "up to 3 clusters") : shrink >= 1 ? "back to 1 cluster" : "3 clusters";
      o.units.analytics.name("dev-data-science · " + word);
      // (D87) its card: what the entry asks for now, chapter 2's change on its last line
      // (D88) a phone shows no card: it would cover the three clusters on the lid, the step's subject
      o.callout("unit.analytics", o.isPhone() ? 0 : U.seq(p, 0.04, 0.12), ["2X-Small · stops after 10 idle minutes", "up to 3 clusters when busy"]);
      o.light("afternoon", U.seq(p, 0.35, 0.9));
      const running = Math.round(1 + 2 * grow - 2 * shrink);
      // the warehouse's own page: Scaling up to 3, the clusters running now; then the next plan's words
      o.screen.show(SCR.warehouse({ name: "dev-data-science", state: "running", scaling: { min: 1, max: 3 }, running, runningSay: running > 1 ? "busy" : p > 0.7 ? "quiet again" : "quiet",
        hot: p > 0.38 && p < 0.86 ? "running" : p < 0.38 ? "scaling" : undefined, say: "Next plan: `No changes.` The file, the record and the warehouse match.", sayWait: rd < 0.72 })).from(null);
    },
  });
})();
