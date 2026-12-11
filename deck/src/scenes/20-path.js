// 20-path.js: Chapter 1, goal 1: from a file to a warehouse (ROUND8-OVERVIEW 8, path.0 to path.8).
// (D109) path.3 is new, "How do you know the entry is right?": the steps after it moved up by one
// (the pull request is path.4 now, the record path.8; Deck.stepMoves in 05-place.js has the old names).
// Words: ROUND8-OVERVIEW.md section 8, exactly (Version 11). Pictures: design/ROUND8-VISUAL.md
// section 3: one subject, centred, the rest dimmed; one motion, cause then effect.
(() => {
  const U = Deck.util, PL = Deck.place;
  const camAt = PL.camAt, PH = PL.phonePose, PHS = PL.phonePoseAt;
  const CAM = (look, d, el, az, phone, fog) => ({ pos: camAt(look, d, el, az), look, fov: 34, fog: fog || [34, 136], phone });
  const MAP = { config: 1, wrapper: 1, admin: 1, code: 1, module: 1 };
  const CAMS = {
    // path.0: dev-shared and the empty bay, above a phone's sheet
    bayCard: CAM([1.7, 0.6, -0.6], 13, 24, -10, PHS([2.4, 0.6, -0.9], 12, 26, -8, -200)),
    start: CAM([-9.8, 0.5, 1.4], 15, 20, -16, PH([-8.4, -0.2, 1.6], 26, 30, -56, 36), [34, 150]),
    // path.1: the road, from the config repo's file to dev-shared (a phone: the grounds stacked up the frame)
    road: Object.assign({}, PL.cams.far, { phone: PHS([-4.8, 0.3, 0.9], 40, 54, -62, 30) }),
    // path.2 (ROUND8-VISUAL deskRepo): you at the lower left, your monitor and the config repo in one frame
    deskRepo: CAM([-11.2, 0.6, 1.4], 10.5, 30, 2, PHS([-11.6, 0.5, 0.8], 10, 34, -20, 40), [30, 120]),
    // path.3 (D109): the entry and the runbook repo's code card at reading size (05-place.js "config.big",
    // "code.big"), in the room under the screen; a phone: both under its docked screen
    lookup: CAM([-9.85, 0.55, -0.5], 8.6, 22, -4, PHS([-10.75, 0.6, -0.55], 7.6, 22, -2, 30), [24, 110]),
    // path.4: close on the config repo's branch line and `main`, where your entry is checked and merged
    deskMain: CAM([-11.0, 0.4, 0.2], 9, 34, -2, PHS([-11.25, 0.4, -0.05], 8, 42, -4, 60), [30, 120]),
    // path.5 (ROUND8-VISUAL meet): both repos low, the admin and service piles above, where the two meet
    meet: CAM([-7.4, 0.3, 0.4], 15.5, 34, -4, PHS([-4.6, 0.8, 1.4], 14, 40, -22, 10)),
    // path.6 (planBay): the service pile at the left, the empty bay centred
    planBay: CAM([0.3, 0.4, 0.2], 13.5, 26, -6, PHS([2.6, 0.5, -0.9], 11, 30, -14, 60)),
    // path.7: dev-data-science, large; dev-shared dim beside it
    newOne: CAM([2.4, 0.6, -0.6], 9.5, 20, -8, PHS([2.9, 0.6, -0.8], 8.5, 24, -8, 40)),
    // (D88) path.7's opening: the confirm gate, the plaza and the teammate's desk in front of it, the
    // empty bay behind, so the teammate's Confirm is seen before Terraform makes the warehouse
    newConfirm: CAM([-0.9, 0.3, 3.4], 15.5, 40, -2, PHS([-1.1, 0.3, 4.7], 17, 50, -6, 40)),
    // path.8 (threeEnds): the config repo, the record card and dev-data-science; a phone stacks them up the frame
    threeEnds: Object.assign({}, PL.cams.far, { phone: PHS([-3.5, 0.4, 0.4], 56, 66, -112, -40) }),
  };
  // (D53, draft D) the cutscenes' own poses: path.0's slow push on the bay; path.7 from a step back,
  // pushed in as the write rides, snapped closer as the outline turns solid
  CAMS.bayCardIn = PL.closer(CAMS.bayCard, 0.86, 0.95);
  CAMS.newWide = PL.closer(CAMS.newOne, 1.28, 1.2);
  CAMS.newClose = PL.closer(CAMS.newOne, 0.76, 0.9);
  // the warehouse's size about its own base (path.7's anticipation and snap); every frame, so it is pure
  const BASE = {};
  const unitScale = (o, id, k) => {
    const w = o.raw && o.raw.units && o.raw.units[id];
    if (!w || !w.group) return;
    if (BASE[id] == null) BASE[id] = w.group.scale.x;
    w.group.scale.setScalar(BASE[id] * k);
  };
  let SCR = null;
  // a move's pointer and tap (ROUND8-V7-PLAN 2.5)
  const point = (o, s, AT, target, after) => {
    const did = o.didIt();
    if (did === "you") o.screen.pointer(s.p < AT ? target + ">" : null, U.seq(s.p, 0.02, AT - 0.04));
    else o.screen.pointer(s.p < AT ? target + ">" : target, U.seq(s.p, 0.02, AT - 0.04), U.seq(after, 0, 0.06));
  };
  // the road from the config repo's file to dev-shared (path.1): down the page, along the front, through the crossing
  const ROAD = ["repo.config", [-11.3, 0, 2.9], [-2.0, 0, 2.9], [-1.1, 0, 0.35], "side.shared"];
  // (D109) what the runbook repo's code reads from an entry in chapter 1: two keys, no third yet
  // (example/before/runbook-repo/stack-types/databricks-service/config.tf, lines 33 and 34)
  const READS = { size: 1, auto_stop_mins: 1, max_clusters: null };

  Deck.place.stop({
    id: "path",
    station: "path",
    stationName: "File to Databricks",
    title: "File to Databricks",
    zone: "github",
    model: [
      { at: 1, add: ["workspace"] },
      { at: 2, add: ["config"] },
      { at: 3, add: ["code"] }, // (D109) the runbook repo's code is first read here, to look the keys up
      { at: 4, add: ["pr"] },
      { at: 5, add: ["wrapper", "module", "admin", "stack"] },
      { at: 6, add: ["terraform"] },
      { at: 7, add: ["warehouse"] },
      { at: 8, add: ["state"], goal: 1 },
    ],
    cams: CAMS,
    beats: [
      {
        words: "Chapter 1: you add an entry to a file to get a warehouse.",
        mood: "morning",
        cam: "bayCardIn", // (D53) where its cutscene comes to rest
        camFrom: "yardDesk",
        zone: "databricks",
        dur: 6,
        // (D53) a title card: bars throughout; the camera comes from your desk and keeps one slow push on the bay
        cine: { keys: [[0, "yardDesk"], [0.4, "bayCard"], [1, "bayCardIn"]], bars: [0, 1] },
        card: {
          kind: "chapter",
          goal: 1,
          title: "From a file to a warehouse",
          // (D131) the main quest's first ticket, and who asked: a data scientist, as the mission card says
          // (D164: no name). (D132) the label "Main quest, ticket 1." is the page's (quest: true), so the line
          // keeps to 150: "for the data science team" would take it to 161, and the entry's name says the team
          quest: true,
          youll: "A data scientist asked for a SQL warehouse. You'll add one entry to a file and watch each step until the warehouse exists in Databricks.",
        },
      },
      {
        words: "Files in GitHub list what Databricks should have.",
        objective: "Watch: how a file in GitHub becomes a warehouse",
        // (D121) why files, before how they become a warehouse
        // (D149) "a click", not "a UI click": the word UI is not met before manual.0
        caption: "In files, a change is reviewed before it happens; a click is not.",
        path3: "all", // (D65) the map: all three stops lit, as the floor names them
        // (D152) "goes through Spacelift": it said "runs in Spacelift", and a run is path.5's word
        // (D154) in full sentences: the practice is named by a verb ("this is called"), and the list of
        // places has its "and" (it read "...match the files: infrastructure as code" and "goes through
        // Spacelift, ends in Databricks")
        note: "A tool, Terraform, makes Databricks match the files; this is called infrastructure as code. A change starts in GitHub, goes through Spacelift and ends in Databricks.",
        // (D152) the district's sign and the map's label say "Terraform runs here": the verb, plain English
        taughtLater: {
          "Terraform runs here": "The verb, plain English: Terraform does its work here. A run, the noun, is taught at path.5",
        },
        mood: "survey",
        cam: "road",
        camFrom: "start",
        zone: false,
        dur: 10,
        term: [{
          word: "infrastructure as code",
          means: "files list what should exist, and a tool, Terraform, creates, changes or deletes things to match",
        }, {
          // (D106) the model on this step names it: each environment's own space in Databricks
          // (D152) without "environment", path.2's word
          // (D153) and without UAT, which path.2's "environment" spells out the next step: one a stage
          word: "workspace",
          means: "a Databricks space for warehouses, notebooks and jobs, one for each stage of the work. Its users and the data its teams query are managed outside it",
        }],
      },
      {
        // (D106) the entry named once, here; every later step says "the `data-science` entry"
        words: "Add the entry `data-science` to __DECK_ENV_DEV__'s warehouses file.",
        objective: "Add the `data-science` entry",
        map: ["go config"], // the minimap (34-map.js, D54)
        // (D154) a sentence with its verb: it read "YAML: plain values, no code."
        caption: "YAML holds plain values, not code. Its indentation is the structure.",
        // (D77) YAML's indentation, said early: it is the structure, and what catches a slip
        // (D152) "a check names the line": the config check is path.3's, where you first run it
        // (D154) the owner, 2026-12-05, at "the entry sits two spaces under `warehouses:`, its values two
        // more": "Is this proper English, 'its values two more'?" It was not: a clause with no verb and no
        // noun. Each level said in full, and what breaks the file said as far as it is true (PyYAML 6.0.3 on
        // the example's warehouses file: values all at three or all at five spaces load; one value a space
        // out from the others fails and names that line; a value two spaces out loads, as an entry of its
        // own, so "One space off breaks the file" and "a line out of step breaks it" were both too broad).
        // The caption says indentation is the structure; how you know the entry is right is the next step
        note: "The __DECK_REPO_CONFIG_TITLE__ says what each environment has, in YAML. The entry sits two spaces under `warehouses:`, and its values sit two spaces under the entry. A value one space out of line with the other values breaks the file.",
        mood: "desk",
        cam: "deskRepo",
        zone: "github",
        dur: 9,
        // (D173) STORY.md rule 13: four new words, each first needed here, where you write the entry (ROUND8.md D173)
        fourWords: "You write the entry here: in the config repo, in dev's file (an environment), in YAML, whose indentation the caption says is its structure. Each is first needed here, and each is used on this step's screen",
        term: [{
          word: "__DECK_REPO_CONFIG_TITLE__",
          // (D167) where the repos are first met: the example is a smaller version of a real setup (WORKPLACE.md), so
          // nobody takes its paths, keys and scripts for their team's
          means: "the repo whose files say what each environment, such as __DECK_ENV_DEV__, should have. This deck's repos are a smaller example of a real setup",
        }, {
          // (D152) "its own stacks" gave way: a stack is path.5's word, and its meaning says "one environment"
          word: "environment",
          means: "__DECK_ENV_DEV__, UAT (user acceptance testing) or prod: each has its own folder of config files and its own Databricks workspace",
          taughtLater: {
            "user acceptance testing": "The name UAT stands for, said once; a test, taught at job.6, is another thing",
          },
        }, {
          word: "YAML",
          means: "a plain text format for values, like `cluster_size: 2X-Small`; no code",
        }, {
          word: "indentation",
          means: "the spaces at a line's start. In YAML they say what belongs to what: use spaces, never tabs, two for each level",
        }],
        doit: {
          at: 0.3,
          target: "row-7",
          // (D111) the line named by what it is (it read "tap the glowing line")
          say: "Your move: tap the new entry's line",
          done: "✓ The data-science entry is in the warehouses file.",
        },
      },
      {
        // (D109) the owner's question: how do you know what you wrote is right? Three moves, in the order
        // a careful newcomer makes them: start from an entry that works (a start, not proof); look its
        // keys up where they are written, in the runbook repo's code, the one place that reads an entry
        // (example/before/runbook-repo/stack-types/databricks-service/config.tf: lines 33 and 34 read the
        // two keys; `max_clusters` comes in chapter 2); then run the config check yourself, before the
        // pull request (example/config-repo/scripts/check_config.py, as its own first lines say to run
        // it; what it printed: content/captured-r8/check-config-entry-pass.txt)
        // (D115) what each value allows is no longer in that file: the runbook code hands each entry to
        // the workspace module, and the rules are the module's (example/before/module-repo/variables.tf,
        // the module at 1.0.0: lines 58 and 65 are the rules' own words)
        // (the headline asks, and the step's move answers: tap the line, look it up)
        words: "How do you know the entry is right?",
        objective: "Look up the entry's keys, then check it",
        // (what the move brings: where the keys are read, and where the rules for their values are.
        // D115: it read "Keys live in the runbook repo. The module repo builds the workspace.")
        // (D154) "its rules" named no owner (the runbook repo's? each key's?): the keys' rules
        // (D167) the runbook repo checks values too (validations.tf), and the module repo again, on purpose
        caption: "The __DECK_REPO_RUNBOOK_TITLE__ reads the keys. It and the __DECK_REPO_MODULE_TITLE__ check values.",
        // (the first sentence is the three moves. The check reads names only: `size: Tiny` passes it, and
        // the code's rule stops the plan with its own message; run on the example, FACTS-R8 section 13)
        // (D117) the look-up has two places, and the note names both by their files: the keys in the runbook
        // repo's parsing code, the rules for their values in the module repo's file of inputs (at the
        // version the runbook code asks for: the screen's row says so)
        // (the first sentence is the three moves, as it was: a phone shows it alone. What the check cannot do
        // is on the check's own screen: it reads names only, a wrong value passes it, the plan refuses it)
        // (D154) the second clause with its own verb: it read "rules, in the module repo's `variables.tf`" (three
        // characters more, so the narration keeps its lines at 400 wide: ", and their rules are in" took one
        // more, and the picture under it moved onto the code card's lettering)
        // (D167) the three checks in order, in words met by now (the owner's assistant, WORKPLACE.md: keys recognised,
        // values that satisfy the rules, then the plan): the config check, this example's own script, for the keys; the
        // runbook's validations.tf and the module's variables.tf for the values (both on purpose: the screen's heads say
        // why); then what will change, which path.4's preview and path.6's plan show
        // ("this deck's own script": the build refuses "this example's" on screen, D1, so the deck says whose it is
        // in its own words; "first ... then", as "order" is job.13's word)
        // (as long as it was: the narration keeps the room of all its words, and a longer one moved the picture under the
        // move's chip on a 400px phone; D156: the module's file of inputs is named here, a link to its row in What's in each repo)
        // (D168) and why the module checks again, in the note every size can open: it guards its input from any code (the
        // runbook's message names your file: its head on a wide screen and its row in What's in each repo). "this deck's
        // script" gave way (the codex word "config check" says whose it is): a longer narration put the picture's lettering
        // under the move's chip on a 400px phone (the audit's lettering-ui)
        // (D171) each check by its repo, in a full sentence: "then `variables.tf` again, for any code" was clipped (again
        // what, for which code?), and its two files had no repo. The module's file of inputs keeps its name, a link to its
        // row in What's in each repo (D156); the runbook's `validations.tf` is named on the screen under its repo's head.
        // No longer than it was: a longer narration (the files and the order, 202 characters) put the picture's lettering
        // under the move's chip on a 400px phone (the audit's lettering-ui, as at D168), and the screen's heads say "first"
        // and "again". The first sentence, all a phone shows before More, is as it was
        note: "Three checks: keys the code reads, values the rules allow, then what will change. The config check finds unknown keys; the __DECK_REPO_RUNBOOK_TITLE__ and the __DECK_REPO_MODULE_TITLE__'s `__DECK_FILE_MODULE_INPUTS__` refuse a wrong value.",
        // (D152) the words this step uses before the codex teaches them, each said plainly here
        taughtLater: {
          rules: "Plain English here, and the screen shows the two rules in their own words (size must be one of ...); job.5 teaches the word where you write one",
          "run the config check": "To run a check is to start it, plain English. A run on a stack, the noun, is taught at path.5",
          "your check runs": "The check starts, plain English. A run on a stack, the noun, is taught at path.5",
          "it runs again": "The check starts again, plain English. A run on a stack, the noun, is taught at path.5",
        },
        mood: "desk",
        cam: "lookup",
        zone: "github",
        dur: 12,
        // (D173) STORY.md rule 13: four new words, each first needed here, one idea, how you know the entry is right
        // (ROUND8.md D173)
        fourWords: "One idea, how you know the entry is right: you look its keys up in the runbook repo's code (the move), run the config check yourself, and the caption says the module repo checks values again. Each is first needed here",
        term: [{
          // (D109) here, where its code is first read; path.5 says what the code does with the entry
          // (D116) one verb for each repo: this one's code reads an entry and hands it on, the module
          // repo's makes the warehouse (it read "says how each thing is made", beside "makes each
          // warehouse": a newcomer could not say which of the two repos makes one)
          // (D152) "uses the same code": it said "runs", and a run is path.5's word
          word: "__DECK_REPO_RUNBOOK_TITLE__",
          means: "the repo whose code reads each entry and hands it on to be made; every environment, prod included, uses the same code, so a team writes only an entry",
        }, {
          // (D110) here, where the caption first names it (it was job.2's, two steps after chapter 1's
          // card offers it as an answer). Said without "module", which job.2 still teaches
          // (D115) it makes each warehouse now, and holds the rules: it said "builds a workspace itself:
          // its network, its storage. Nothing about warehouses is in it"
          // (D116) without "used at a version": the story needs versions in chapter 2, where job.2's
          // "module" says "reuses at a version"
          word: "__DECK_REPO_MODULE_TITLE__",
          // (D118) and what a version is, once, before path.3's and path.5's notes use the word
          // (D166) one idea: a version. The range is taught at job.8 (D173), where the module's versions are met
          // (D168) the runbook repo checks values first (path.3's caption): this one checks them again, for any code
          means: "the repo whose code makes each warehouse and checks its values again, for any code. Runbook code uses a numbered copy of it: a version",
          taughtLater: {
            rules: "Plain English here: what values each key may have, shown on this step's screen in the rules' own words; job.5 teaches the word",
          },
        }, {
          word: "key",
          means: "the name before the colon in a YAML line, like `cluster_size`. The runbook code names each key an entry may use, and its value when an entry has none",
        }, {
          // (D109) here, where you first run it; it was path.4's (the pull request runs it again)
          // (D152) "each change sent for review": a pull request is path.4's word
          // (D158) where it lives and that a pull request runs it too, behind the word (the step says what it is
          // and why): example/config-repo/scripts/check_config.py; .github/workflows/ci.yml runs it on pull_request
          word: "config check",
          // (D167) the example's own script (WORKPLACE.md: say it is the example's; whether a team has one is a team-check row)
          means: "this deck's own script in the __DECK_REPO_CONFIG_TITLE__, `check_config.py`: each key must be one the runbook code reads. Each pull request runs it too",
          taughtLater: {
            "each pull request runs it": "Where the check starts again; path.4, the next step, teaches the pull request. A run on a stack, the noun, is taught at path.5",
          },
        }],
        // (D110) the done line says what the tap did, and that the check is still to come: it shows
        // from the tap on, seconds before the check is on the screen ("The check passes." stood here
        // before any check was seen). The result is the check's own OK line, and the nameplate's tick
        doit: {
          at: 0.3,
          target: "line-33",
          // (D171) "the size line" did not say the entry's or the code's: the line by its number, as the code card shows it
          // ("tap the code's size line" made the chip wider, over the picture's lettering on a 400px phone)
          say: "Your move: tap line 33",
          done: "✓ Both keys are ones the code reads. Now your check runs.",
        },
      },
      {
        words: "The `data-science` entry is checked, reviewed and merged.",
        objective: "Watch: a pull request, checked then merged",
        // (D121) why a pull request and a review, before how
        // (D152) the owner, 2026-12-05, at "before the stacks run it": "How would they even know what this
        // means at this point? Runs a stack?" A stack and a run are path.5's words: the caption says what the
        // checks come before in the words met so far
        caption: "Checks and a teammate's review catch a slip before Databricks changes.",
        map: ["go main"], // the minimap (34-map.js, D54)
        // (D106) pull request, branch, merge and `main` said before they are used
        // (D109) the config check was run by you one step before: here it runs again, and the plan is the last check
        // (D152) said for a learner who has met files, the entry, the config check and the pull request:
        // `main` by what it is for (path.1's "Terraform makes Databricks match the files"), and the preview
        // by what it shows. path.6, where a plan is taught (a run at path.5), names it: a proposed run's plan
        note: "A pull request asks to merge your branch into `__DECK_BRANCH__`, the branch Databricks is made to match. The config check runs again, and a preview shows the new warehouse and who may use it. A teammate reviews, then you merge.",
        taughtLater: {
          "the config check runs again": "The check starts again, plain English. A run on a stack, the noun, is taught at path.5",
        },
        mood: "github",
        cam: "deskMain",
        zone: "github",
        dur: 8,
        term: [{
          word: "pull request",
          means: "a request to merge a branch's changes into `__DECK_BRANCH__`; checks run on it and a teammate reviews it first",
          taughtLater: {
            "checks run on it": "Checks start on it, plain English. A run on a stack, the noun, is taught at path.5",
          },
        }, {
          // (D152) `main` by what it is for, as the narration says it: a stack is path.5's word
          // (D153) and where that is true: the config repo's (job.9 merges the module repo's, and nothing changes)
          word: "branch",
          means: "your own copy of a repo's files to change; in the __DECK_REPO_CONFIG_TITLE__, `__DECK_BRANCH__` is the branch Databricks is made to match",
        }, {
          word: "merge",
          means: "joining a branch's changes into `__DECK_BRANCH__`, after its checks pass and a teammate reviews it. Wait for both: GitHub can let you merge sooner",
        }],
        // (D152) "proposed run" is path.6's word now, where a plan is taught; here it is the preview
        explore: {
          // (D154) with its verb: it read "Spacelift's preview: `1 to add`, your warehouse." (the ⊕ stands on
          // the row "Spacelift: preview", so "The preview" for the room: 90 characters at most)
          "cell.spacelift": "`2 to add`: your warehouse and who may use it. Anyone in Spacelift can open the preview.",
        },
      },
      {
        // (D116) what this code does with the entry, in the codex's verb: it reads it and hands it on
        // (it read "says how warehouses are made", over a row that said the module repo's file
        // "makes each warehouse": two repos each said to make it). The note's first sentence says to whom
        words: "The __DECK_REPO_RUNBOOK_TITLE__'s code reads the entry and hands it on.",
        objective: "Watch: which code reads the entry",
        map: ["go service"], // the minimap (34-map.js, D54)
        // (D154) two sentences with their verbs: it read "HCL, Terraform's language. Same code in every
        // environment, prod too."
        caption: "HCL is Terraform's language. __DECK_ENV_DEV_CAP__, UAT and prod all run this code.",
        // (D106) who watches what, planted once: chapter 2 and the runbook merges lean on it
        // (D117) and the third repo's tie, in the same sentence: this code uses the module repo's at a set version
        // (D118) what a version is, in the sentence a phone shows; and what you change: only the entry
        // ("Today you change neither" read as the config repo and this code, and the entry is in the config repo)
        note: "__DECK_ENV_DEV_CAP__'s service stack runs this code: it hands the `data-science` entry to the __DECK_REPO_MODULE_TITLE__'s code, at a version (a numbered copy). Stacks watch the __DECK_REPO_CONFIG_TITLE__ and copy this code in each run. You change only the entry.",
        mood: "spacelift",
        cam: "meet",
        camFrom: "github",
        zone: "spacelift",
        dur: 12,
        // (D109) the runbook repo's own term is path.3's now, where its code is first read
        // (D131) and the codex's "How it connects" is planted here (Deck.repoMap.at, 05-place.js): the event
        // is the stack reading your merged entry and the runbook code it copies in. The book is marked New,
        // and the codex opens at the page on this step
        // (D152) and a run, here where the note first needs it ("copy this code in each run"; it was path.6's),
        // said without path.6's plan and path.7's apply and Confirm
        term: [{
          word: "stack",
          means: "where Spacelift runs Terraform for one part of one environment. Its settings say how it runs (repo, branch, folder); the config files say what to make",
          see: "stack", // (D160) a link to the codex's "How Spacelift runs your change", at this row
        }, {
          word: "run",
          means: "one go of Terraform on a stack: it works out what would change, then makes those changes once a teammate agrees",
        }],
        // (V9, ROUND8.md D58, brief D) the admin stack's role is on its label; the ⊕ says the rest
        // (D152) in words met by now: it said "Your team runs it and confirms its runs" (Confirm is path.7's word)
        explore: {
          admin: "It holds each stack's settings. Your team looks after it and agrees to its changes.",
        },
        coach: "admin",
      },
      {
        words: "First, Terraform makes a plan.",
        objective: "Watch: the plan, before anything is made",
        map: ["plan analytics~add:analytics"], // the minimap (34-map.js, D54)
        // (V9, ROUND8.md D58, brief C.4 and D) the merge's tracked run, on screen (C1.3)
        caption: "Your merge started this tracked run, in __DECK_ENV_DEV__ only: its folder changed.",
        // (D146) the first plan you read, so the first mark: `+` on its resource line is the warehouse to make.
        // The codex's "Reading a plan's symbols" (Deck.planSymbols) is planted here, its `+` rows lit
        // (D152) and the pull request's preview, named now that a run (path.5) and a plan are taught: the codex's
        // "proposed run" (it was path.4's, defined there through these two words). For the room, "to match
        // the files" gave way (the plan's codex word and path.8 say what a plan compares) and "so" became a colon
        // (D153) the step says the preview was a proposed run, the word this step teaches (only the codex said it,
        // and ticket.3's row and caption say "proposed run" next); for the room, "is seen before it costs anything"
        // became "seen here costs nothing"
        note: "A run starts with a plan: what Terraform would add, change or destroy. Nothing is made yet: a mistake here costs nothing. Its `+` lines are your warehouse and who may use it: your pull request's proposed run previewed them.",
        taughtLater: {
          "+ resource": "Quoted from the plan, and the sentence says what the line is: the new warehouse. Job.3 teaches the word",
          applying: "One of the run's states in a row, as Spacelift names them, after the plan's. The next step, path.7, shows the apply",
          "the confirm gate": "The picture's gate, where the plan waits for a teammate. The next step, path.7, teaches Confirm",
          "a teammate confirms": "Plain English: a teammate says yes. The next step, path.7, teaches Confirm",
        },
        mood: "spacelift",
        cam: "planBay",
        zone: "spacelift",
        dur: 10,
        // (D152) the tracked run said in this step's words: "apply" and "Confirm" are path.7's, and "default
        // branch" job.4's word. A run is path.5's word now
        term: [{
          word: "plan",
          means: "the first part of a run: what Terraform would add, change or destroy; its summary line counts them",
        }, {
          word: "tracked run",
          means: "a run on `__DECK_BRANCH__`, started by a merge or the Trigger button. Its changes are made once a teammate agrees, or at once if its stack has autodeploy on",
          see: "start-merge", // (D160)
        }, {
          // (D152) from path.4, where it was defined through "plan" and "run", taught here: the preview on your
          // pull request was one ("anyone with Spacelift access can open it" stays on path.4's ⊕)
          word: "proposed run",
          means: "the plan-only run a pull request gets: the preview you saw on yours. Its green tick means the plan ran, even if it destroys something",
          see: "start-pr", // (D160)
        }],
      },
      {
        words: "A teammate confirms the plan. Terraform makes the warehouse.",
        objective: "Watch: a teammate confirms the plan",
        map: ["go analytics"], // the minimap (34-map.js, D54)
        // (D154) the cost in a sentence: it read "About $3.00 an hour (example cost)."; and the name said as
        // a name ("`dev-data-science`, dev plus the entry's name" left the reader to supply "named")
        caption: "`dev-data-science` exists now, at an example cost of $3.00 an hour.",
        note: "The plan waits until a teammate confirms it, so a second person reads it before anything real changes. Then the apply makes `dev-data-science`, whose name is __DECK_ENV_DEV__ plus the entry's name. It starts to cost money.",
        mood: "build",
        cam: "newOne",
        zone: "databricks",
        dur: 9,
        // (D53) a step back on the dashed outline; a push-in as the write rides to it; a snap closer
        // as it turns solid (the warehouse is real); hold; back out for the counter and the first query
        // (D88) it opens on the confirm (the gate, the plaza, the teammate), then glides to the step back
        // on the outline: the confirm comes first, then the apply; the keys after are D53's, later by 0.08
        cine: { keys: [[0, "newConfirm"], [0.13, "newConfirm"], [0.2, "newWide"], [0.36, "newOne", "push"], [0.38, "newOne"], [0.41, "newClose", "snap"], [0.64, "newClose"], [0.82, "newOne"]], bars: [0.16, 0.88], hits: [0.38] },
        term: [{
          word: "Confirm and Discard",
          means: "a waiting plan's choice: Confirm applies it, with no way to stop it; Discard throws it away. By team practice a teammate confirms, not the author",
          see: "unconfirmed", // (D160) the status a waiting plan shows
        }, {
          word: "apply",
          means: "the part of a run that makes the plan real: Terraform creates, changes or deletes things in Databricks",
        }],
      },
      {
        words: "Terraform saves a record of what it made.",
        objective: "Watch: the file, record and warehouse match",
        map: ["go none"], // the minimap (34-map.js, D54)
        note: "The record is called state, kept in cloud storage. Without it, Terraform could not tell what it already made. Each plan compares the file, the record and the warehouse.",
        mood: "vault",
        cam: "threeEnds",
        zone: false,
        dur: 11,
        term: {
          word: "state",
          // (D169) maintain: one state per stack (admin-wrapper/stacks.tf 58-71: key <env>/<stack-type>.tfstate), and why,
          // so a mistake on one cannot reach another's record; "in cloud storage" and "compares" are the step's own note
          means: "Terraform's record of what it made, one per stack, so a mistake on one can't change what another stack made. It can hold passwords: keep it secret",
        },
      },
    ],
    update(s, o) {
      SCR = Deck.screens;
      const p = s.p, b = s.beat;
      o.units.shared.set({ state: "running" });
      unitScale(o, "analytics", 1);
      if (b === 0) {
        // an empty place waits for the data science team's warehouse: its outline draws round and glows once
        o.focus({ databricks: 1, azure: 0.5, spacelift: 0, github: 0 });
        o.subject(["unit.analytics"]);
        o.change.record({}); // (review M2) no teal thread before path.8 introduces it
        o.bay("analytics", U.seq(p, 0.1, 0.5) * (1 + 0.6 * Math.sin(Math.PI * U.seq(p, 0.5, 0.8))));
        o.label("empty", "the data science team's warehouse goes here");
        return;
      }
      if (b === 1) {
        // a file in GitHub says what exists in Databricks: one thread from the config repo's file,
        // along the road, ties onto dev-shared (cause: the file lights; effect: the warehouse it names)
        o.focus({ github: 1, databricks: 1, spacelift: 0.35, azure: 0.35 });
        o.subject(["repo.config", "unit.shared"]);
        o.change.record({});
        // (review M3) the file lifts once the camera has come to rest
        const lift = U.seq(p, 0.25, 0.38), k = U.inOut(U.seq(p, 0.4, 0.85));
        o.repo("config", lift);
        o.entry("config.rise", { a: U.seq(p, 0.25, 0.36), blue: 0, s: 0.9 });
        if (k > 0) o.change.link(ROAD, k, { color: "track", thickness: o.isPhone() ? 0.11 : 0.06, alpha: 1 });
        // (D65) the map, once: the three stops named in plain words, their floors named too
        // (D91) the three places named by their district signs, in turn, not by labels on the things in them
        o.zoneNames({ github: U.seq(p, 0.25, 0.32), spacelift: U.seq(p, 0.5, 0.57), databricks: U.seq(p, 0.8, 0.87), azure: o.isPhone() ? 0 : 0.55 * U.seq(p, 0.6, 0.7) });
        o.floorNames({ github: 0.4, spacelift: 0.4 * U.seq(p, 0.45, 0.55), databricks: 0.4 * U.seq(p, 0.75, 0.85), azure: 0.08 });
        o.bay("shared", U.seq(p, 0.8, 0.9));
        return;
      }
      if (b === 2) {
        // you ask by writing one entry; its name becomes the warehouse's name
        const AT = 0.3, after = U.seq(p, AT, 1);
        o.focus("github").desks("github");
        o.subject(["repo.config"]);
        o.dev.pose(after > 0 ? "typing" : "reading").you(1).typed(U.seq(after, 0, 0.36));
        o.change.record({});
        // (review S1) the tile stands on the config repo's branch as you type: a bar per typed line,
        // then the name tag: the entry's name becomes the warehouse's
        const ty = after > 0 ? U.seq(after, 0, 0.36) : null;
        if (after > 0) o.entry("config.branch", { a: U.seq(after, 0, 0.06), bars: Math.max(1, Math.ceil(3 * U.seq(after, 0, 0.36) - 0.001)), label: after < 0.9 ? "your entry" : 0 });
        o.nameTag(after > 0.38 ? "dev-data-science" : null, "tile", U.seq(after, 0.38, 0.46));
        o.label("config", after >= 0.6 ? "__DECK_REPO_CONFIG_TITLE__ · what each environment has" : 0);
        // (D152) the runbook repo's plate waits for path.3, where its code is read and its name taught
        o.label("code", 0);
        o.screen.show(SCR.editor({ ghost: true, typing: ty, title: "__DECK_REPO_CONFIG_TITLE__ · __DECK_ENV_DEV__ · warehouses.yml", foot: null, gloss: after > 0.38 ? { 7: "→ `dev-data-science`" } : undefined })).from("repo.config");
        point(o, s, AT, "row-7", after);
        return;
      }
      if (b === 3) {
        // (D109) is the entry right? The entry you wrote stands beside the code that reads it, the
        // runbook repo's, whose lines are on the screen (D115: with the module repo's two rules under
        // them). Your tap looks the keys up: each of the entry's
        // two lines reaches the socket that reads it and seats (cause: the look-up; effect: both keys
        // are ones the code reads). Then the config check runs on your own computer: its command,
        // typed, and what it printed (the screen changes to it once both keys have seated). One motion
        const AT = 0.3, after = U.seq(p, AT, 1), ph = o.isPhone();
        const a = U.seq(p, 0.05, 0.16), check = after >= 0.46, passed = after >= 0.72;
        o.focus("github");
        o.subject(["repo.config", "repo.code"]);
        o.change.record({});
        // (a) the entry started from its neighbour, `shared`: the same two keys; (c) checked by you
        // (a phone: two short nameplates side by side, each over its own piece)
        o.entry("config.big", { a, label: a < 0.5 ? 0 : ph ? "your entry" : passed ? "your entry · ✓ config check" : "your entry · same keys as shared" });
        // (D158) a phone: no plate on the code card. The docked screen's title names the runbook repo's file while
        // its lines are read, and the caption names the repo; the screens gained a line (what the check is), and in
        // the room left under them the plate stood on the card's own lettering
        o.codeCard("code.big", { a, sockets: READS, label: 0 });
        // (the entry's own nameplate says whose it is: the config repo's plate would stand on it; a phone
        // names the code card on the card itself, as job.1 does)
        o.label("config", 0);
        if (ph) o.label("code", 0);
        // (b) the look-up: `size`, then `auto_stop_mins`
        const k1 = U.seq(after, 0.03, 0.2), k2 = U.seq(after, 0.13, 0.3);
        o.pin(1, "size", k1);
        o.pin(2, "auto_stop_mins", k2);
        if (!check) {
          // the real lines: 33 and 34 of the runbook code read the entry's two keys. (D115) The rules
          // for their values are the module repo's: lines 58 and 65 of its variables.tf, at the version
          // the runbook code asks for (1.0.0), are the rules' own words (the plan prints them when a
          // value is refused). Each file is named over its own lines, at every size: the title is the
          // runbook repo's file, and a row of its own names the module repo's (D116: a phone's title
          // read "config.tf · the module repo's rules", one file's name over four lines of two files,
          // in one gutter of line numbers)
          const lit = k2 >= 1 ? 4 : k1 >= 1 ? 2 : after > 0 ? 1 : 0;
          o.screen.show(SCR.editor({ source: "service-config-before", range: [33, 34], phone: [33, 34],
            tree: false, above: false, squeeze: true,
            gloss: ph ? undefined : { 33: lit >= 1 ? "reads `cluster_size` from your entry" : "", 34: lit >= 2 ? "reads `auto_stop_mins`" : "" },
            // (D167) values are checked twice, on purpose: first the runbook repo's own list of sizes (validations.tf
            // line 11, whose message names your file and entry: plan-refused-size), then the module's rule (variables.tf
            // line 58), which guards its input whatever code calls it. The auto stop rule (line 65) gave way: the README's
            // table and the codex keep it. A phone: the list in one row, the rule in two, so the screen keeps its height
            more: [{ source: "example/before/runbook-repo/stack-types/databricks-service/validations.tf", lines: [11], phone: true, dim: lit < 4,
              head: ph ? "__DECK_REPO_RUNBOOK_TITLE__ · validations.tf, first:" : "__DECK_REPO_RUNBOOK_TITLE__ · validations.tf · first, in your file's words:",
              trim: { 11: "\"Medium\"," }, clip: { 11: "\"Medium\"," }, rows: { 11: 2 } },
            { source: "module-variables-before", lines: [58], phone: true, dim: lit < 4,
              head: ph ? "__DECK_REPO_MODULE_TITLE__ · __DECK_FILE_MODULE_INPUTS__, again:" : "__DECK_REPO_MODULE_TITLE__ · __DECK_FILE_MODULE_INPUTS__ at 1.0.0 · checks again:",
              // (a wide screen keeps one row a rule; a phone shows it from its key's name on)
              trim: { 58: "2X-Small, X-Small," },
              // (D158) a phone shows more of the sizes, in two rows: the check's screen after it gains a line
              // (what the check is), and the two keep one height, so nothing under them moves
              // (D167) a phone: the module's rule in one row, as far as "one of:" (the runbook's list above it has the sizes)
              cut: { 58: "cluster_size must be" }, clip: { 58: "one of:" } }],
            title: "__DECK_REPO_RUNBOOK_TITLE__'s code · stack-types/databricks-service/__DECK_FILE_PARSING__", titlePhone: "__DECK_REPO_RUNBOOK_TITLE__ · __DECK_FILE_PARSING__" })).from("repo.code");
          point(o, s, AT, "line-33", after);
        } else {
          // the check: its command typed, then what it printed (nothing more moves in the picture: both
          // keys are seated; a wide screen's nameplate gains its tick as the line prints)
          // (D110) what the check cannot do stands on the screen, under its OK line: the rules were shown
          // one screen before, and a check that then passes reads as if it had tested them. It reads
          // names only (`size: Tiny` passes it: FACTS-R8 13.2); the plan refuses a wrong value
          // (D158) the owner, 2026-12-05, at this screen: "Where is this script coming from? What's it doing?", then, of
          // an answer full of words not met yet: "Would the user understand this?" In words met by path.3 only: the
          // title says where it comes from (the config repo: scripts/check_config.py, beside the command), and the
          // line under what it printed says what "the layers" are (the runbook code's parts: check_config.py reads
          // stack-types/*/*.tf) and what it does and why (a key no part reads fails it; Terraform never looks at
          // such a key, so it would do nothing). How to run it yourself, and what makes a key required, are Look
          // it up's; where it lives and that a pull request runs it too, the codex word's
          o.screen.show(SCR.localCheck({ source: "check-config-entry-pass", typing: U.seq(after, 0.48, 0.62), out: passed,
            // (a short window takes the phone's title, so its title bar keeps one row)
            title: o.isMid() ? "your computer · the __DECK_REPO_CONFIG_TITLE__'s script" : "your computer · the config check, a script in the __DECK_REPO_CONFIG_TITLE__", titlePhone: "your computer · the __DECK_REPO_CONFIG_TITLE__'s script",
            gloss: "the layers are the runbook code's parts; the check fails a key none of them reads, as that key would do nothing",
            also: { source: "check-config-entry-typo", from: "unknown key", lead: "a misspelt key, `auto_stop_min`, would fail it:" },
            // (D152) in the words met by now: the rules, shown one screen before, refuse a wrong value (a plan
            // is path.6's word); and the check runs again before the review (a pull request is path.4's)
            // (D154) each "it" one thing: "a wrong value passes it, and the rules refuse it" read, by its
            // parallel, as the rules refusing the check. As long as before (68), so a phone keeps one line
            say: ["it reads names only: the rules, not this check, refuse a wrong value",
              "it runs again by itself, before a teammate reviews the entry"],
            // (a phone: one line of the two, so the docked screen keeps the height of the code before it;
            // the next step says the check runs again on the pull request. D116: the whole sentence,
            // with its subject: the code before it is one row taller, the row that names the module
            // repo's file)
            // (D158) and, before it, what "the layers" are and what the check does: one row of three lines, the
            // wide gloss without its "why" (the code before it gains a row: more of the sizes). (D159) the check
            // named, not "it" after "the layers", its why kept, and "names only" (D154), in the three lines the row had
            sayPhone: "the layers are the runbook code's parts. A key no layer reads would do nothing, so the check fails it. It reads names only; the rules refuse a wrong value" })).from(null);
        }
        return;
      }
      if (b === 4) {
        // your entry is checked and reviewed before it joins `main`; the drawn pointer opens the pull request
        const open = U.seq(p, 0.16, 0.2), opened = p >= 0.2;
        o.focus("github").desks("github");
        o.subject(["repo.config"]);
        o.dev.pose(p < 0.2 ? "typing" : "reading").you(1);
        o.mate.show(1);
        o.change.record({});
        const chk = U.seq(p, 0.24, 0.36), rev = U.seq(p, 0.45, 0.55), down = U.seq(p, 0.62, 0.85);
        if (chk > 0 && chk < 1) o.change.read([-11.95, 0.45, -0.3], [-10.55, 0.45, -0.3], chk);
        const word = rev >= 1 ? "your entry · ✓ check · ✓ review" : chk >= 1 ? "your entry · ✓ check" : "your entry";
        o.entry({ from: "config.branch", to: "config.main", k: down, hop: 0.2 }, { label: word });
        o.label("main", down >= 1 ? 1 : 0);
        o.screen.show(SCR.pullRequest({ open: opened ? undefined : "wait", state: down >= 0.5 ? "Merged" : "Open", review: rev > 0.5 ? "reviewed" : "waiting",
          // (D109) the check prints here what it printed on your own computer one step before
          // (D152) Spacelift's row by what it is here, a preview: "proposed run" is path.6's word
          // (D153) at every size: the narration's preview, and path.6's "previewed it", are seen on a phone too. A
          // phone's row is one line, with no stack name before it (a stack is the next step's word)
          checks: [{ state: chk > 0.5 ? "passed" : "queued", namePhone: "config check", source: "check-config-entry-pass" }], spacelift: { state: chk > 0.5 ? "2 to add" : "in progress", dim: true, name: "Spacelift: preview", namePhone: "Spacelift: preview" }, phone: ["title", "check", "spacelift", "review"] })).from("dev");
        if (!opened) o.screen.pointer("open-pr", U.seq(p, 0.02, 0.15), open);
        return;
      }
      if (b === 5) {
        // the stack makes the warehouse from two halves that arrive together: what (your entry, from
        // the config repo) and how (the runbook repo's code, which does not change)
        o.focus({ github: 1, spacelift: 1, databricks: 0.3 });
        o.subject(["repo.config", "repo.code", "stack.admin", "stack.service"]);
        // (V9, ROUND8.md D56, brief C.2) the service stack reads your entry from the config repo itself
        // (the thin line it watches); the admin stack stands in the picture, out of the entry's way
        o.links(Object.assign({ watched: 1 }, MAP), 0.3);
        o.change.record({}); // (review) no record thread before the state step teaches state
        // (D67 draft) nothing flies: the stack READS both repos. A pulse runs along each repo's cable
        // into the service stack (once the camera has come to rest), and a socket lights when it lands
        const read = U.seq(p, 0.22, 0.55);
        o.cables({ config: read, code: read });
        const lit = p < 0.56 ? 0 : p < 0.62 ? 1 : p < 0.68 ? 2 : p < 0.74 ? 3 : p < 0.8 ? 4 : 5;
        // (review) one subject: the runbook code and the service stack that runs it. The config repo,
        // off the subject, is not named here; the admin stack keeps its short name (its ⊕ says the rest)
        o.label("service", p > 0.56 ? "service stack · read your entry and the code" : 0).label("admin", p > 0.86 ? "admin stack · makes stacks" : 0);
        if (!o.isPhone()) o.label("config", p > 0.2 && p < 0.6 ? "__DECK_REPO_CONFIG_TITLE__ · your entry" : 0);
        if (!o.isPhone()) o.label("code", p > 0.6 ? "__DECK_REPO_RUNBOOK_TITLE__ · reads entries" : 0);
        // (D115) the runbook code's own lines, as they are in chapter 1: config.tf reads every entry
        // (31), names it (32) and reads its two keys (33, 34); main.tf hands the result to the module
        // repo's code (143), which makes each warehouse. (review E1) and one cluster for every entry,
        // whatever it says, where chapter 2 starts: that line is the module repo's now (warehouses.tf
        // line 10, at 1.0.0), under a row that names its file
        // (D116) a phone too: it said "main.tf hands them on:", to nobody, and the one cluster, the
        // cause of chapter 2's ticket, was on a wide screen alone. A phone's rows are the two keys
        // read, the line that hands them to the module repo, and that repo's line with its one
        // cluster; the name's line (32) gives its two rows to it (path.2 and path.7 say the name)
        const L = [31, 32, 33, 34, 143], phone = o.isPhone();
        const gloss = phone
          ? { 33: "its size", 34: "its auto stop" }
          : { 31: "for every entry under `warehouses:`", 32: "one warehouse: __DECK_ENV_DEV__ plus the entry's name", 33: "its size from the entry", 34: "its auto stop from the entry" };
        o.screen.show(SCR.editor({ source: "service-config-before", range: [31, 34], phone: [33, 34],
          dim: L.filter((n, i) => i >= lit), gloss, foot: null, tree: false, above: false, squeeze: true,
          trim: { 31: "for entry, w in" },
          more: [
            { source: "service-main-before", lines: [143], phone: true, dim: lit < 5, head: phone ? "main.tf hands them to the __DECK_REPO_MODULE_TITLE__:" : "main.tf hands them to the __DECK_REPO_MODULE_TITLE__'s code:" },
            // (D156) the file's first use on a phone says what it holds, as a wide screen's does: it read "module
            // repo · warehouses.tf:", a bare name ("there": the module repo the row above
            // names; "them": the warehouses it hands on). It keeps one line at 390 wide, so the screen shows every
            // row: "module repo · warehouses.tf makes them:" took two, and the screen left its last two rows out)
            { source: "module-warehouses-before", lines: [10], phone: true, dim: lit < 5, head: phone ? "__DECK_FILE_MODULE_WAREHOUSES__ there makes them:" : "__DECK_REPO_MODULE_TITLE__ · __DECK_FILE_MODULE_WAREHOUSES__, which makes each warehouse:", gloss: { 10: phone ? "always 1 cluster" : "always one cluster, whatever the entry says" } },
          ],
          title: "__DECK_REPO_RUNBOOK_TITLE__'s code · HCL · stack-types/databricks-service/__DECK_FILE_PARSING__", titlePhone: "__DECK_REPO_RUNBOOK_TITLE__'s code · HCL" })).from("repo.code");
        return;
      }
      if (b === 6) {
        // a plan is a preview, drawn dashed: nothing is real. (V9, D56, brief C.2) your merge started
        // the tracked run: a blue dot runs from the config repo down the line the stack watches; a
        // read comes back amber from the empty bay; a bone dashed outline rises
        const pressed = p >= 0.16;
        o.focus({ spacelift: 1, databricks: 1, azure: 0.6 }).desks("spacelift");
        o.subject(["stack.service", "unit.analytics"]);
        o.dev.pose("reading").you(1);
        o.change.record({}); // (review) no record thread before the state step teaches state
        const go = U.seq(p, 0.04, 0.17);
        if (go > 0 && go < 1) o.ride("watched.service", go, "typed");
        const pk = U.seq(p, 0.22, 0.82);
        o.plan(pk, [["card", "empty"], ["analytics", "empty"]], { add: "analytics" });
        o.nameTag(pk > 0.8 ? "dev-data-science" : null, "analytics", U.seq(pk, 0.8, 0.95));
        if (pk > 0.9) o.units.analytics.name("planned, not made");
        const planned = pk >= 0.7;
        // (D88) the run lane: planning, then waiting at the gate (amber) once the plan waits, as the screen says
        o.runStage(planned ? 2 : 1);
        // (D87) the stack that makes the plan, then the gate the plan waits at, named as cards
        o.callout("service", U.seq(p, 0.08, 0.16)).callout("gate", U.seq(pk, 0.7, 0.8));
        o.screen.show(SCR.run({ state: !pressed ? null : planned ? "Unconfirmed" : "Planning", by: "started by your merge", head: { by: pressed, pill: true },
          buttons: planned ? "dim" : "wait", ctlSay: "waits, holding the stack", // (V9, D58) an Unconfirmed run holds the stack (D4)
          // (D146) with its resource line, whose `+` the note teaches (line 21 of the capture). A phone says it
          // in one row, mark first, in the name line's place (the line itself takes two rows there, and the
          // screen then covered the outline's name)
          // (D147) and on a phone too, the first setting's own `+` under it (line 22, `+ auto_stop_mins = 10`),
          // said for its level as job.13's phone says its two `~`: the codex's setting `+` row is lit here, and
          // a phone showed no setting line
          // (D165) the plan adds two: the warehouse's permission beside it (its `+ resource` line, 9: the # line
          // over it names the module, which job.2 teaches) stands first on a wide screen, so `2 to add` counts what
          // the screen shows; the warehouse's cluster_size line (23) gives it its row
          // (D166) the permission's line with its own plain words, on a phone too: `2 to add` counts two `+ resource`
          plan: { source: "plan-create", lines: [[9], [21, 22], [34], [62]], phone: [[9], [21, 22], [62]], ids: { 9: "perm" }, plain: { 9: "`+ resource` its permission: the users' group may use it", 21: "`+ resource` `dev-data-science`, a new warehouse", 22: "`+ auto_stop_mins` this setting's first value, 10" }, wait: !planned, hot: 62, band: "plain" }, phone: ["head", "plan", "ctl"] })).from("dev");
        return;
      }
      if (b === 7) {
        // (D88) confirm first, then apply: the run waits at the gate (amber) for a breath, a teammate
        // confirms from their own desk (the pulse runs from their monitor to the gate, which swings
        // open), and only then does the apply start (from p 0.16)
        o.runStage(p < 0.03 ? 2 : 3, { confirm: U.seq(p, 0.03, 0.15) });
        const opening = 1 - U.seq(p, 0.14, 0.2);
        if (opening > 0) o.desks("spacelift").phone("mate").districtLight("spacelift", opening).mate.show(opening);
        if (opening > 0) o.dev.show(0);
        // applying makes the plan real: a write runs in, the outline turns solid, one block lights
        const m = o.seq.create.at(U.seq(p, 0.16, 0.84));
        const tl = o.tl.week1, rec = tl.atClock(Deck.cost.clock(U.lerp(10, 10 + 1 / 60, U.seq(p, 0.7, 0.96))));
        // (the opening lights Spacelift too: the gate and the plaza are where the confirm happens)
        o.focus(opening > 0 ? { databricks: 1, azure: 0.5, spacelift: opening } : { databricks: 1, azure: 0.5 });
        o.subject(["unit.analytics"]);
        o.bay("analytics", m.bay);
        o.change.record({}); // (review) no record thread before the state step teaches state
        o.change.set(m.requestOn ? "apply.write" : "apply.read", m.requestOn ? m.request : m.reads[0]);
        const unit = Object.assign({}, m.unit, { record: 0, query: 0 });
        if (!(unit.exist > 0)) unit.plan = 1;
        // (D53) anime timing on the one real event, the write landing (the outline starts to turn
        // solid at 0.364: 0.3 of the create sequence): anticipation (it draws in a little), the snap (a touch over size), the hold
        const LAND = 0.364, ant = U.seq(p, LAND - 0.025, LAND), snap = U.seq(p, LAND, LAND + 0.01), settle = U.seq(p, LAND + 0.01, LAND + 0.07);
        if (!s.reduced || p < 1) unitScale(o, "analytics", p < LAND ? 1 - 0.035 * U.inOut(ant) : 1 + 0.045 * (1 - U.out(settle)) * snap);
        if (o.raw.units.analytics) Deck.cine.focus(o.raw.units.analytics.group.parent, o.raw.units.analytics.at("center"));
        o.units.analytics.set(unit).name(m.unit.exist > 0.3 ? (m.word ? "dev-data-science · " + m.word : "dev-data-science") : false);
        if (m.unit.costShow > 0) o.cost.analytics(rec, o.costSay(tl, rec), m.unit.costShow);
        // (D87) once it stands, its card: new, and what the entry asked for
        o.callout("unit.analytics", U.seq(p, 0.84, 0.94), { tag: "new", lines: ["small · stops after 10 idle minutes"] });
        o.queries("analytics", 0.92 * U.seq(p, 0.82, 0.99));
        return;
      }
      // the file, the record and the warehouse are tied and agree: a write lands on the record, then
      // a thread from your entry through the record's row to dev-data-science, each end named as reached
      const tl = o.tl.week1, rec = tl.atClock("10:01");
      const kw = U.seq(p, 0.12, 0.35), kt = U.seq(p, 0.35, 0.85);
      o.focus({ azure: 1, databricks: 1, github: 0.6, spacelift: 0.3 });
      o.subject(["repo.config", "unit.analytics"]);
      o.change.set(null).record({});
      if (kw > 0 && kw < 1) o.change.write("stack", "row.analytics", kw);
      o.card.rows([1, U.out(U.seq(kw, 0.85, 1))]).write(kw > 0 && kw < 1 ? 1 : 0);
      o.tie("shared", 1).tie("analytics", U.inOut(kt));
      o.entry("config.main", { a: 1, blue: 0, s: 0.8 });
      o.units.analytics.set({ exist: 1, record: kt > 0 ? 1 : 0, state: "running" }).name(kt >= 0.85 ? "the warehouse · dev-data-science" : "dev-data-science");
      o.zoneNames({}); // (review N11, D34) no Azure name here: "a record kept in cloud storage"
      o.label("config", kt > 0.05 && kt < 0.5 ? "the file" : 0);
      // (D87) the record as the board's card: Terraform's state, one row for each warehouse (its
      // label "state" stands under it, and shows if a phone has no room for the card)
      o.label("card", kt >= 0.45 ? (kt < 0.8 ? "the record · state" : "state") : 0);
      o.callout("state", U.seq(kt, 0.45, 0.6), { title: kt < 0.8 ? "the record · Terraform's state" : "Terraform's state", lines: ["one row for each warehouse", "kept in cloud storage"] });
      o.cost.analytics(rec, o.costSay(tl, rec));
      o.agree("analytics", U.seq(p, 0.86, 1));
      o.screen.show(SCR.places({ title: "file, record, warehouse: each plan compares them", record: "the record", phoneOne: true, n: kt > 0 ? (kt >= 1 ? 3 : kt >= 0.5 ? 2 : 1) : 0 })).from(null);
    },
  });
})();
