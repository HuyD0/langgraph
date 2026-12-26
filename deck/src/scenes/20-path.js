// 20-path.js: Chapter 1, goal 1: from a file to a warehouse (ROUND8-OVERVIEW 8; the opening plan, D180).
// (D109) path.3 was new, "How do you know the entry is right?" (Deck.stepMoves entry 1).
// (D180) the opening plan (deck-work/fewer-words/OPENING-PLAN.md, section 3): each step carries one idea and at most two
// new words, each said in plain words on the same screen, so the chapter is 15 steps. path.1 is the plan's path.1a, and
// path.2 to path.12 its path.1b to path.5b; path.13 is the plan's one new question (it was path.6, "First, Terraform
// makes a plan."), path.14 and path.15 the two kept model steps (path.7 and path.8). Deck.stepMoves entry 5 in
// 05-place.js has the old names. The places, in reading order: objective (what to do or watch for), headline (what
// happened), caption (why), the narration's first sentence (the new word in plain words), the card (the evidence).
// Pictures: design/ROUND8-VISUAL.md section 3: one subject, centred, the rest dimmed; one motion, cause then effect.
(() => {
  const U = Deck.util, PL = Deck.place;
  const camAt = PL.camAt, PH = PL.phonePose, PHS = PL.phonePoseAt;
  const CAM = (look, d, el, az, phone, fog) => ({ pos: camAt(look, d, el, az), look, fov: 34, fog: fog || [34, 136], phone });
  const MAP = { config: 1, wrapper: 1, admin: 1, code: 1, module: 1 };
  const CAMS = {
    // path.0: dev-shared and the empty bay, above a phone's sheet
    bayCard: CAM([1.7, 0.6, -0.6], 13, 24, -10, PHS([2.4, 0.6, -0.9], 12, 26, -8, -200)),
    start: CAM([-9.8, 0.5, 1.4], 15, 20, -16, PH([-8.4, -0.2, 1.6], 26, 30, -56, 36), [34, 150]),
    // path.1, path.2: the road, from the config repo's file to dev-shared (a phone: the grounds stacked up the frame)
    road: Object.assign({}, PL.cams.far, { phone: PHS([-4.8, 0.3, 0.9], 40, 54, -62, 30) }),
    // path.3, path.4 (ROUND8-VISUAL deskRepo): you at the lower left, your monitor and the config repo in one frame
    deskRepo: CAM([-11.2, 0.6, 1.4], 10.5, 30, 2, PHS([-11.6, 0.5, 0.8], 10, 34, -20, 40), [30, 120]),
    // (D180) path.5: the three repos on GitHub's page, side by side, lit in turn as the card's rows come in
    repos: CAM([-9.6, 0.5, -1.0], 9.6, 30, -4, PHS([-9.7, 0.5, -1.1], 11, 36, -4, 40), [30, 120]),
    // path.6 to path.8 (D109): the entry and the runbook repo's code card at reading size (05-place.js "config.big",
    // "code.big"), in the room under the screen; a phone: both under its docked screen
    lookup: CAM([-9.85, 0.55, -0.5], 8.6, 22, -4, PHS([-10.75, 0.6, -0.55], 7.6, 22, -2, 30), [24, 110]),
    // path.9, path.10: close on the config repo's branch line and `main`, where your entry is checked and merged
    deskMain: CAM([-11.0, 0.4, 0.2], 9, 34, -2, PHS([-11.25, 0.4, -0.05], 8, 42, -4, 60), [30, 120]),
    // path.11, path.12 (ROUND8-VISUAL meet): both repos low, the admin and service piles above, where the two meet
    meet: CAM([-7.4, 0.3, 0.4], 15.5, 34, -4, PHS([-4.6, 0.8, 1.4], 14, 40, -22, 10)),
    // path.13 (planBay): the service pile at the left, the empty bay centred
    planBay: CAM([0.3, 0.4, 0.2], 13.5, 26, -6, PHS([2.6, 0.5, -0.9], 11, 30, -14, 60)),
    // path.14: dev-data-science, large; dev-shared dim beside it
    newOne: CAM([2.4, 0.6, -0.6], 9.5, 20, -8, PHS([2.9, 0.6, -0.8], 8.5, 24, -8, 40)),
    // (D88) path.14's opening: the confirm gate, the plaza and the teammate's desk in front of it, the
    // empty bay behind, so the teammate's Confirm is seen before Terraform makes the warehouse
    newConfirm: CAM([-0.9, 0.3, 3.4], 15.5, 40, -2, PHS([-1.1, 0.3, 4.7], 17, 50, -6, 40)),
    // path.15 (threeEnds): the config repo, the record card and dev-data-science; a phone stacks them up the frame
    threeEnds: Object.assign({}, PL.cams.far, { phone: PHS([-3.5, 0.4, 0.4], 56, 66, -112, -40) }),
  };
  // (D53, draft D) the cutscenes' own poses: path.0's slow push on the bay; path.14 from a step back,
  // pushed in as the write rides, snapped closer as the outline turns solid
  CAMS.bayCardIn = PL.closer(CAMS.bayCard, 0.86, 0.95);
  CAMS.newWide = PL.closer(CAMS.newOne, 1.28, 1.2);
  CAMS.newClose = PL.closer(CAMS.newOne, 0.76, 0.9);
  // the warehouse's size about its own base (path.14's anticipation and snap); every frame, so it is pure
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
  // the road from the config repo's file to dev-shared (path.1, path.2): down the page, along the front, through the crossing
  const ROAD = ["repo.config", [-11.3, 0, 2.9], [-2.0, 0, 2.9], [-1.1, 0, 0.35], "side.shared"];
  // (D109) what the runbook repo's code reads from an entry in chapter 1: two keys, no third yet
  // (example/before/runbook-repo/stack-types/databricks-service/config.tf, lines 33 and 34)
  const READS = { size: 1, auto_stop_mins: 1, max_clusters: null };
  // (D180) the entry beside the code card, both keys seated, from path.7 on (the look-up was path.6's move)
  const seated = (o, label) => {
    o.focus("github");
    o.subject(["repo.config", "repo.code"]);
    o.change.record({});
    o.entry("config.big", { a: 1, label: o.isPhone() ? "your entry" : label });
    o.codeCard("code.big", { a: 1, sockets: READS, label: 0 });
    o.label("config", 0);
    if (o.isPhone()) o.label("code", 0);
    o.pin(1, "size", 1);
    o.pin(2, "auto_stop_mins", 1);
  };

  Deck.place.stop({
    id: "path",
    station: "path",
    stationName: "File to Databricks",
    title: "File to Databricks",
    zone: "github",
    // (D180) each part of the strip at the step that first shows it (the opening plan 6.2); the workspace went to
    // job.2's, where the story first needs it (6.4)
    model: [
      { at: 3, add: ["config"] },
      { at: 5, add: ["code", "module"] }, // the three repos, together (path.5)
      { at: 9, add: ["pr"] },
      { at: 11, add: ["wrapper", "admin", "stack"] }, // what starts a run (path.11)
      { at: 13, add: ["terraform"] },
      { at: 14, add: ["warehouse"] },
      { at: 15, add: ["state"], goal: 1 },
    ],
    cams: CAMS,
    beats: [
      {
        modeSwitch: "card",
        words: "Chapter 1: you add an entry to a file to get a warehouse.",
        mood: "morning",
        cam: "bayCardIn", // (D53) where its cutscene comes to rest
        camFrom: "yardDesk",
        zone: "databricks",
        dur: 6,
        // (D53) a title card: bars throughout; the camera comes from your desk and keeps one slow push on the bay
        cine: { keys: [[0, "yardDesk"], [0.4, "bayCard"], [1, "bayCardIn"]], bars: [0, 1] },
        // (D180, the owner's decision 2) the questions' mode left this card: she cannot weigh "tap the real line, less
        // help" before she has seen a question. Normal is chosen for her; the switch stands under job.0's first look-back
        // question (modeSwitch: "check" there) and under "?"
        card: {
          kind: "chapter",
          goal: 1,
          title: "From a file to a warehouse",
          // (D131) the main quest's first ticket, and who asked: a data scientist, as the mission card says
          // (D164: no name). (D132) the label "Main quest, ticket 1." is the page's (quest: true)
          // (D180, the opening plan 4) the chapter's key word said in plain words, plain words first and the term after
          // them (STORY.md rule 7): "entry" was never said plainly in sight. (D182) "a few lines in a file that ask for it,
          // called an entry" left it open whether the file or the lines are the entry: the lines are named where they end
          // their clause, and the watching is a sentence of its own (176 characters, of 200)
          quest: "Your first ticket.",
          // (D184) she writes the lines; the data scientist did the asking ("ask for it in a file": ask whom?). The lines get
          // their name in a sentence of their own, and "each step" (the deck's, or the change's?) is the entry, followed
          youll: "A SQL warehouse provides the computing power for reports. To request one, you’ll add a few lines to a file. Follow those lines, called an entry, until the warehouse exists in Databricks.",
        },
      },
      {
        // (D180, the plan's path.1a) path.1's first half: why files, with the reason beside it
        words: "Files in GitHub list what Databricks should have.",
        // (the thing she can see happen: the file lights, then a thread to the warehouse it lists)
        // (D184) "a file": none had been shown when she reads this line, the first of the step
        objective: "Watch: a file, then the warehouse it lists",
        // (D121) why files, before how they become a warehouse. (D180) "never by clicking" came from the mission card,
        // next to its reason now (the opening plan 2.1, row 5)
        // (D184) the headline names GitHub, and what GitHub is stood on the bottom line, read last: it is the caption's first
        // sentence now, inside what happens (your team keeps the files there). The why says who reviews and before what
        // ("reviewed first" said neither); "never by clicking" is the practice's own sentence, the narration's
        // (D185) "editing them": the nearest plural was warehouses, the opposite of the point. The files are said again
        caption: "Your team keeps these files on a website called GitHub. You make or change warehouses only by editing the files, so a teammate can review each change before Databricks changes.",
        path3: "all", // (D65) the map: all three stops lit, as the tour's first stop names them
        // (D180) GitHub said in plain words (both readers: never explained), and the practice named by what it is,
        // "changing Databricks by changing files", not by a pointing "this" (D177). Terraform and the route are path.2's
        // (D184) one idea: the practice and its name (GitHub, glued on with "and", is the caption's)
        note: "Changing Databricks by changing files, never by clicking in it, is called infrastructure as code.",
        mood: "survey",
        cam: "road",
        camFrom: "start",
        zone: false,
        dur: 8,
        // (D180) "workspace" left chapter 1: no step here says it in sight now; job.2 teaches it where the story needs it
        term: [{
          word: "infrastructure as code",
          means: "keeping what should exist in files. A tool called Terraform then creates, changes or deletes things to match the files",
        }],
      },
      {
        // (D180, the plan's path.1b) path.1's second half: the files say what, a tool works out how, and where
        words: "A change goes from GitHub, through Spacelift, to Databricks.",
        objective: "Watch: the three places a change goes through",
        // ("not how to make it": it read "not the steps", which she could take for the deck's own steps. "a tool", so a
        // phone, whose narration is at the foot, never shows Terraform's name before its meaning)
        // (D184) the headline is the route, and "A tool" under it was read as Spacelift, the place the headline and the sign
        // had just named; its name waited for the bottom line. Each tool is named where it is first met, plain words first:
        // Terraform works out how, Spacelift is where your team uses it, and from there Databricks changes. "That tool" and
        // "the service where Terraform does its work" (the owner's example of a roundabout phrase) went
        caption: "A tool called Terraform works out how to make what the files say. Your team uses it on a website called Spacelift. From there, Terraform changes Databricks to match the files.",
        path3: "all",
        // (D184) the model of infrastructure as code, what and not how, with its "so" (D175's words)
        note: "The files say what should exist but not how to make it, so working out how is Terraform's job.",
        // (D152) the district's sign and the map's label say "Terraform runs here": the verb, plain English
        taughtLater: {
          "Terraform runs here": "The verb, plain English: Terraform does its work here. A run, the noun, is taught at path.10",
        },
        mood: "survey",
        cam: "road",
        zone: false,
        dur: 8,
      },
      {
        // (D180, the plan's path.2a) new: where the entry goes and why there, before she writes it. Who wants it is in
        // the objective (D178: the cause in sight, never "the card said it"); the caption says why dev
        check: ["C1.8"], ticket: "The folder for the request",
        words: "Your entry goes in the __DECK_REPO_CONFIG_TITLE__, in __DECK_ENV_DEV__'s folder.",
        objective: "Watch: where the data scientist's entry goes",
        map: ["go config"], // the minimap (34-map.js, D54)
        // (the stages are the reason the entry goes in dev's folder: their three examples in the same sentence. The
        // example has dev's folder only: the caption names UAT and prod, the picture not)
        // (D182, the owner's decision 6 by inference) the headline names the config repo and dev's folder, and what a repo
        // is stood on the bottom line, read last on a desktop: the caption says what the config repo is, in plain words,
        // with its folder for each stage of work, then why dev's. The stages' name, environment, is the narration's
        // (172 characters: the caption's limit is 180 now)
        // (D184) a dictionary opening ("The config repo is ...") under a headline that says where the entry goes, then a
        // list and a jump ("The ticket is for dev."). Now what happens first, the name where its clause ends, then why dev's
        // folder in the data scientist's own terms. The three stages' list is the word's, in the narration
        caption: "Entries go in a set of files in GitHub called the __DECK_REPO_CONFIG_TITLE__, with a folder for each stage of work. The data scientist wants his warehouse in __DECK_ENV_DEV__, where changes are tried first.",
        // (the term after its plain words, with the list it names; what each folder holds is the More)
        note: "Each stage of work is called an environment: __DECK_ENV_DEV__ to try changes, UAT for users to check them, prod for real use. Each environment's folder says what that environment should have.",
        mood: "desk",
        cam: "deskRepo",
        zone: "github",
        dur: 7,
        term: [{
          word: "__DECK_REPO_CONFIG_TITLE__",
          // (D167) where the repos are first met: the example is a smaller version of a real setup (WORKPLACE.md), so
          // nobody takes its paths, keys and scripts for their team's
          // (D184) the semicolon went, and the example's size is said as a fact about files, not as doubt about the setup
          means: "a repo, or set of files in GitHub, that says what each environment should have. A real team's config repo has more files than this one",
        }, {
          // (D180, the opening plan 6.4) "a stage of work", without the workspace, which left chapter 1
          word: "environment",
          means: "a stage of work with its own folder: __DECK_ENV_DEV__ to try changes, UAT for users to check them, prod for real use",
        }],
      },
      {
        // (D106) the entry named once, here; every later step says "the `data-science` entry"
        words: "Add the entry `data-science` to __DECK_ENV_DEV__'s warehouses file.",
        // (D180) who asked, in sight on a phone too (a phone shows a move's objective): D178's concern
        objective: "Add the entry the data scientist asked for",
        map: ["go config"], // the minimap (34-map.js, D54)
        // (D180) why those values, once the move is made: the entry is a copy of `shared` (said until now only at
        // ticket.1), and what its lines ask for, in plain words (the diagnosis's first "more words" item)
        // (D184) "You copied the `shared` entry above it": `shared` had not been met, "it" had no thing, and the past tense
        // was for a move still to come. `shared` is introduced first, and the copy is the entry's, in the present. What the
        // same is, the smallest size and a stop after 10 idle minutes, is lines 8 and 9's readings beside it, at every size:
        // with the list said here too, the caption's sixth row on a 400x860 phone put the docked file over the picture's
        // subject (the audit's subject-covered)
        caption: "Copy the size and timer from `shared`. An idle warehouse can still cost money. Here, Auto Stop shuts it off after 10 minutes without work.",
        // (D180) the two words, plain words first and each term after them ("called YAML", "called indentation"); the
        // caption it replaces said "plain values", and path.6 says what a value is. The More line is true of every line
        // of the entries (PyYAML 6.0.3 on the example's file: each of lines 4 to 9 a space in or out fails to load)
        // (D182) each name ends its own clause ("called YAML;", "are called indentation"): the sentence stacked two "called"
        // clauses between commas, and a reader went back to find what each name belonged to. One sentence still, so both
        // words stand in sight without More
        // (D184) one idea, how this file is written, with no semicolon: the plain words first, each name where its clause
        // ends, and "those spaces" with their thing just before them. "with no code" puzzled a reader looking at lines that
        // look like code to her, and "what belongs to what" said nothing she could see. Both words stay in sight
        // (D185) "in which ... : those spaces are called" was read twice, and "what the line belongs to" named nothing on the
        // screen. The first sentence holds the two names, each where its clause ends, with no colon; what the spaces show,
        // which entry a value is part of (lines 8 and 9 under line 7), is the next sentence
        note: "This file is written in a plain format called YAML, where the spaces that start a line are called indentation. They show which entry each line belongs to. A line one space off from the others breaks the file.",
        mood: "desk",
        cam: "deskRepo",
        zone: "github",
        dur: 9,
        term: [{
          word: "YAML",
          means: "a plain text format for values, like `cluster_size: 2X-Small`. It holds values, not code",
        }, {
          word: "indentation",
          means: "the spaces at the start of a line. In YAML they show which entry each line belongs to. Use two spaces more than the line it belongs under, never tabs",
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
        // (D109) the owner's question: how do you know what you wrote is right? (D180, the plan's path.3a) the step that
        // asks it shows the map of the three repos the answer needs. (D182) The three checks (D167's order: keys, values,
        // then what will change) are path.8's first sentence, with their terms; here the caption says why the repos matter
        words: "How do you know the entry is right?",
        objective: "Watch: three repos, and what each one holds", // (D184) "the three repos", when she had met one
        // ("a good start, not proof": example/config-repo/environments/dev/README.md 40 and 41)
        // (D182) one three a step: the caption listed three checks beside a card, an objective and plates of three repos,
        // and a reader could not tell which three to watch. The caption says why the repos matter (the entry is checked
        // against their code); the three checks are said with their terms at path.8, and each has its why on its own step
        // (D184) "A copy" of what (the copy was a step back), and "the code that reads it and makes the warehouse" read as one
        // code in two repos. The copy is said whole (the example's README's words), and the two codes apart
        caption: "Copying an entry that works is a good start, not proof. So you check your entry against the code that uses it, in two other repos: one reads entries, and one makes warehouses.",
        askNot: "A watch step: its caption starts the answer, and the Think first chip would be a second instruction.",
        // (D182) which repo holds which code, the plain words first and each repo's name after them (STORY.md rule 7: "the
        // runbook repo, whose code reads each entry," gave each name its meaning between commas after it)
        note: "The code that reads each entry is in the __DECK_REPO_RUNBOOK_TITLE__, and the code that makes each warehouse is in the __DECK_REPO_MODULE_TITLE__.",
        mood: "desk",
        cam: "repos",
        camFrom: "github",
        zone: "github",
        dur: 9,
        term: [{
          // (D116) one verb for each repo: this one's code reads an entry and hands it on, the module repo's makes the
          // warehouse. (D152) "uses the same code": a run is path.10's word
          word: "__DECK_REPO_RUNBOOK_TITLE__",
          // (D184) to whom it hands what ("hands it on to be made"), and no semicolon
          means: "the repo whose code reads each entry and hands its values to the __DECK_REPO_MODULE_TITLE__'s code. Every environment uses this code, so a team writes only an entry",
        }, {
          // (D110, D115, D116, D118) it makes each warehouse and holds the rules; a version, once (D166). (D168) the
          // runbook repo checks values first (path.8's card): this one checks them again, for any code
          word: "__DECK_REPO_MODULE_TITLE__",
          // (D184) the version's sentence whole ("Runbook code uses a numbered copy of it: a version" was clipped)
          means: "the repo whose code makes each warehouse. It checks the values it gets, whatever code sends them. Each numbered copy of it is called a version",
        }],
      },
      {
        // (D180, the plan's path.3b) path.3's move: each key looked up where it is read
        check: ["C1.10"], ticket: "Keys in the warehouse file",
        words: "Look up your entry's keys in the __DECK_REPO_RUNBOOK_TITLE__'s code.",
        objective: "Look up each key your entry uses",
        // (D182, the owner's decision 6 by inference) the headline asks her to look up keys, and what a key is stood on the
        // bottom line, read last; while the move waited the caption was hidden, so the headline, the chip and that line
        // were all a desktop showed. The caption is the key in plain words and why each is looked up, and it stands while
        // the move waits (capFirst, D126): why before how. What the look-up found is the done line's
        // (D184) the owner's example of a dictionary opening, "A key is ...": the caption starts from what she sees in her
        // entry, and the name comes where its sentence ends ("That name is the line's key")
        // (D185) the entry's own first line, `data-science:`, is a name and a colon too, and nobody looks it up: the lines
        // meant are the ones under it, as the entry's card shows them
        caption: "Each line under `data-science:` starts with a name and a colon, like `cluster_size:`. That name is the line's key. A key no code reads does nothing, so you look up each one.",
        capFirst: true,
        // (D180) "value" said plainly for the first time anywhere (path.8 and path.12 use it)
        // (D184) the plain words first and the name last, with no "and it is" tail; "this code" by its name
        note: "What the line asks for, like `2X-Small`, comes after the colon and is called its value. The keys an entry may use are the ones the __DECK_REPO_RUNBOOK_TITLE__'s code reads.",
        mood: "desk",
        cam: "lookup",
        zone: "github",
        dur: 8,
        term: [{
          word: "key",
          // (D185) "and a value for any it does not have" was not true of chapter 1's code (config.tf 33 and 34 read both keys
          // with no default; defaults come at job.4 and job.10), and its "it" was the entry's or the code's
          means: "the name before the colon in a YAML line, like `cluster_size`. An entry may use only the keys the runbook code reads",
        }],
        doit: {
          at: 0.3,
          target: "line-33",
          // (D171) the line by its number, as the code card shows it
          say: "Your move: tap line 33",
          // (D180) what the tap found; the check is path.7 now ("Now the config check runs." went)
          done: "✓ The code reads both keys: lines 33 and 34.",
        },
      },
      {
        // (D180, the plan's path.3c) path.3's check screen as its own step: what the check does for every key
        // (D184) "the config check" was named in the headline and the objective before anything said what it is (the owner's
        // example): the headline says what happens with plain words, and the caption names it
        words: "You run a program that checks every key, and it says OK.",
        objective: "Watch: what the program prints on your computer",
        // (true of the card's own example: a misspelt required key fails the plan, FACTS-R8 13.2, so the caption says
        // only what holds for any misspelt key, that the check names it early; "before a teammate reads your entry" is
        // ticket.2's own order, check then pull request)
        // (D184) under "it says OK", a caption about a misspelt key was a jump (the owner's example). The caption names the
        // program, in a sentence of its own, and says what OK means; a misspelt key is the narration's, said as what the
        // check would do
        // (D185) "dev's files" said less than the check does: check_config.py 91-106 reads every environment's folder, and the
        // story has three (path.3, job.13). Not "the config repo": its workflow file holds keys the check never reads
        caption: "This program is called the config check. It looks up every key in each environment's folder, as you did for your two keys. OK means the runbook code reads each one.",
        // ("script" with its plain words first, the real term after them; the codex word says where it lives)
        // (D182) what the check does first, and "called a script" where its clause ends: it stood between commas in the
        // middle of the sentence, and a reader read it twice
        // (D184) why the check matters, as what it would do, then where it lives with the word script where its clause ends.
        // "Your pull request runs it again" used a pull request two steps early: path.9's check row says it runs again
        note: "If a key were misspelt, like `auto_stop_min` with no final s, no code would read it, and the check would name it. The check is a small program in the __DECK_REPO_CONFIG_TITLE__, called a script.",
        // (D152) words this step uses before the codex teaches them, each said plainly here
        taughtLater: {
          "You run a program": "To run a program is to start it, plain English. A run, the noun, is taught at path.10",
          "runs the check": "Starts the check, plain English. A run, the noun, is taught at path.10",
        },
        mood: "desk",
        cam: "lookup",
        zone: "github",
        dur: 9,
        term: [{
          // (D109) here, where it first runs; (D158) where it lives and that a pull request runs it too, behind the word
          word: "config check",
          // (D167) the example's own script (WORKPLACE.md: say it is the example's; whether a team has one is a team-check row)
          // (D184) "this deck's own script" read as if the slides had a script: it is a program in the deck's own config repo
          means: "a small program in this deck's __DECK_REPO_CONFIG_TITLE__, `check_config.py`. It checks that each key is one the runbook code reads. GitHub uses it on changes too",
          taughtLater: {
            "each pull request runs it": "Where the check starts again; path.9 teaches the pull request. A run, the noun, is taught at path.10",
          },
        }],
      },
      {
        // (D180, the plan's path.3d) what the check cannot do, as this step's cause, in sight: the second of the three
        // checks. "the size", not "the values": validations.tf checks only missing keys and the size (27 to 51); the
        // auto stop's range is the module's alone (variables.tf 65), and the step shows neither
        // (D184) "the two rules" before any rule was shown (the owner's example), and "the size" of what
        check: ["H49"], ticket: "The two checks",
        words: "You look up two rules that check your entry's size.",
        objective: "Watch: the sizes the code allows", // (D184) "each rule" came before the headline met the two
        // (`cluster_size: Tiny` passes the check and is refused by validations.tf: FACTS-R8 13.2 and 13.3)
        // (D184) each "it" one thing: the check in the first sentence, a wrong size in the second, said again
        caption: "The config check reads only key names, so a wrong size like `Tiny` would get past it. These two rules refuse a wrong size before anything is made.",
        // (D167) the owner's order, with its terms now that path.6 has taught key and value (D182: path.5 no longer lists them);
        // the third is the preview the pull request shows next
        // (D184) "three things" on a step about two rules was a jump, and "your pull request's preview" came a step before the
        // pull request: the step's own place in the checks, then the third in what she does
        // (D185) "checked your entry twice" when she had looked up, run a program and read two rules, and "Your third check is
        // what your entry will change" called a check a change: two things checked, and the third thing to check
        note: "You have now checked two things: your entry's keys and its size. The third is what your entry will change in Databricks. You see those changes when you ask a teammate to review your entry.",
        taughtLater: {
          rules: "Plain English here, and the screen shows the two rules in their own words (size must be one of ...); job.5 teaches the word where you write one",
        },
        mood: "desk",
        cam: "lookup",
        zone: "github",
        dur: 8,
      },
      {
        // (D180, the plan's path.4a) path.4's first half: why a pull request, and the checks on it
        words: "You open a pull request for the `data-science` entry.",
        objective: "Watch: the checks on your change",
        // (D121) why a pull request and a review, before how. (D152) in the words met so far
        // (D182, the owner's decision 6 by inference) the headline names a pull request, and what one is stood on the bottom
        // line, read last on a desktop: it is the caption's first sentence now, the kept why after it, word for word
        // (D184) she wrote her entry on path.4, so "add your change to the files" made no sense until the bottom line said it
        // was on her own copy (v59's order, the copy first), and "the files Databricks is made to match" was the owner's
        // example of a roundabout phrase. The copy first, then what a pull request asks, inside the story
        // (D185) the screen says `main` twice ("merge 1 commit into main") while the caption said "the team's copy": the copy
        // is named where its clause ends, so the screen's word is met in the caption under the headline
        caption: "You wrote your entry on your own copy of the files, not on the team's copy, called `__DECK_BRANCH__`. A pull request asks to add your change to `__DECK_BRANCH__`, after checks and a teammate's review.",
        map: ["go main"], // the minimap (34-map.js, D54)
        // (D180) the branch as her own act, where it matters. `main` is path.10's caption's. (D182) "called a branch" ends
        // its sentence (it stood before a semicolon, with the pull request after it)
        // (D184) both copies named, so `main` is met before path.10 uses it; the why of the checks and the review is the More
        note: "Each copy of the files is called a branch: yours is `add-data-science-warehouse`, and the team's is `__DECK_BRANCH__`. Terraform makes Databricks match `__DECK_BRANCH__`, so the checks and the review catch a slip before Databricks changes.",
        taughtLater: {
          "want to merge": "GitHub's own words on its page, under the title; the next step, path.10, teaches merge",
          "Merge pull request": "GitHub's own button, dim until the checks and the review are done; the next step, path.10, teaches merge",
          "the check you ran": "Started, plain English: the check she started on her own computer at path.7. A run, the noun, is taught at path.10",
          "run again on its own": "Started again, plain English. A run, the noun, is taught at path.10, the next step",
        },
        mood: "github",
        cam: "deskMain",
        zone: "github",
        dur: 6,
        term: [{
          // (D180, the opening plan 6.4) "to add", not "to merge": merge is the next step's word
          word: "pull request",
          means: "a request to add a branch's changes to `__DECK_BRANCH__`, the team's copy. Checks run on it, and a teammate reviews it first",
          taughtLater: {
            "checks run on it": "Checks start on it, plain English. A run, the noun, is taught at path.10",
          },
        }, {
          // (D152) `main` by what it is for; (D153) and where that is true: the config repo's
          word: "branch",
          means: "a copy of a repo's files that you can change on your own. In the __DECK_REPO_CONFIG_TITLE__, Terraform makes Databricks match the branch `__DECK_BRANCH__`",
        }],
        // (D152) "proposed run" is path.13's word; here it is the preview
        explore: {
          // (D154) with its verb (90 characters at most)
          "cell.spacelift": "`2 to add`: your warehouse and who may use it. Anyone in Spacelift can open the preview.",
        },
        // (D179, the opening plan's E8) the one-time coach mark stands on the first ⊕ she meets, this row's, and says what
        // ⊕ marks: the legend left the mission card
        coach: "cell.spacelift",
      },
      {
        // (D180, the plan's path.4b) path.4's second half: why you merge only after both, and what the merge starts
        words: "The `data-science` entry is checked, reviewed and merged.",
        objective: "Watch: the review, then your change joins `__DECK_BRANCH__`", // (D184) "going in": into what?
        // (STORY.md rule 8: the "so" joins two things she can see: `main` is what Databricks is made to match)
        // (D182, the owner's decision 6 by inference) the headline says "merged", and what merging is stood on the bottom
        // line, read last on a desktop: the caption says it first, then what `main` is with why you wait for both (the "so"
        // joins two things she can see, STORY.md rule 8; `main`'s meaning is a clause of its own, not one after a comma)
        // (D184) the owner's example of a dictionary opening, "To merge is ...": what you do and why come first (path.9 said
        // what `main` is), and the name after them, pointing at the sentence just before
        caption: "You add your change to `__DECK_BRANCH__` only once the checks pass and a teammate reviews it, because Terraform makes Databricks match `__DECK_BRANCH__`. Adding a change to `__DECK_BRANCH__` is called a merge.",
        map: ["go main"], // the minimap (34-map.js, D54)
        // (D180) a run met here, where her merge starts one (it was path.5's word, behind a tapped word). (D182) "starts one
        // go of Terraform" was not true of the example: a merge into dev's folder starts a run on every one of dev's stacks
        // (admin-wrapper/stacks.tf 15-17, the push policy), as path.11's caption says ("starts their runs"); so the merge
        // starts Terraform, and each go of it is a run. The More line is the codex's merge's own warning
        // (D184) "each go of Terraform" was the owner's example of a roundabout phrase; "both" two places back is said whole
        // (D185) "set Terraform to work" and "each piece of that work" were as roundabout as "each go of Terraform", and path.12
        // uses "piece" for a block: a run is said as what she can picture, Spacelift starting Terraform. One sentence, so the
        // word stays in sight with its plain words. "each time Spacelift starts Terraform is called a run" took a third row
        // at 390 wide and lay over the pull request's review row: "each start" says it in two
        note: "Your merge makes Spacelift start Terraform, and each start is called a run. GitHub may let you merge before the checks pass or before a teammate reviews: wait for both.",
        mood: "github",
        cam: "deskMain",
        zone: "github",
        dur: 7,
        term: [{
          word: "merge",
          means: "adding a branch's changes to `__DECK_BRANCH__`, once its checks pass and a teammate has reviewed them. GitHub may let you merge sooner, so wait for both",
        }, {
          // (D180, the opening plan 6.4) "in Spacelift", not "on a stack": a stack is path.11's word
          word: "run",
          means: "each time Spacelift starts Terraform. A run works out what would change, then makes those changes once a teammate agrees",
        }],
      },
      {
        // (D180, the plan's path.5a) new: what starts a run, as a step's point, in sight (the diagnosis: job.11, job.12,
        // merge.0 and merge.1 lean on it; it was behind More at path.5). path.6's caption came here with its whole cause.
        // A merge into dev's folder starts runs on all of dev's stacks (admin-wrapper/stacks.tf 15-17, the push policy
        // 14-17 and 35-38): the caption says "their runs", the headline names the one that makes warehouses, no "only"
        words: "Your merge starts a run on __DECK_ENV_DEV__'s service stack.",
        objective: "Watch: the stack that makes __DECK_ENV_DEV__'s warehouses",
        // (D182, the owner's decision 6 by inference) the headline and the caption say "stack", and what a stack is stood on
        // the bottom line, about 650px under the headline at 1920x1080: the caption says it first, then why the merge
        // starts the stacks' runs. Which stack makes warehouses is the objective's and the plate's, and the narration's
        // (D184) the owner's example of a dictionary opening, "A stack is ...", with "one part of one environment" (which
        // part?), and why the headline names the service stack waited for the bottom line. Now the stacks met where
        // Spacelift does the work, and which one makes your warehouse; why every one of dev's stacks starts a run is the
        // narration's, in its own sentence (the example: admin-wrapper/stacks.tf 15-17, the push policy)
        // (D185) "each environment's work" did not say what work (the owner's rule on abstract phrases): Terraform makes each
        // environment with a few stacks (admin-wrapper/stacks.tf: one stack per environment and layer), and the service
        // stack makes the warehouses
        // (D186) "Terraform makes each environment with a few parts called stacks" could be read as Terraform making the
        // stacks (the card shows the admin stack that does), and "runs Terraform ... in a few parts" read like stages in time,
        // beside path.13's "the first part of a run". Now Spacelift splits each environment into stacks and runs each one
        caption: "Spacelift splits each environment into a few stacks and runs Terraform on each one. __DECK_ENV_DEV_CAP__'s service stack makes __DECK_ENV_DEV__'s warehouses, so its run is the one that makes yours.",
        map: ["go service"], // the minimap (34-map.js, D54)
        // (the stack's meaning is the caption's; the service stack is said as the part that makes warehouses; the tracked
        // run has a card row of its own)
        note: "__DECK_ENV_DEV_CAP__'s stacks all watch __DECK_ENV_DEV__'s folder, so a merge that changes a file there starts a run on every one of them.",
        mood: "spacelift",
        cam: "meet",
        camFrom: "github",
        zone: "spacelift",
        dur: 9,
        term: [{
          word: "stack",
          // (D177) a list of nouns in brackets gave way to a clause: its settings name its repo, branch and folder
          means: "a part in Spacelift that makes some of an environment's things, like its warehouses. Its settings name the repo, branch and folder it watches",
          see: "stack", // (D160) a link to the codex's "How Spacelift runs your change", at this row
        }, {
          word: "tracked run",
          // (D177) without "the Trigger button" and "autodeploy", neither met by now
          // (D184) "a run on main" when runs were said to be on stacks, and "Trigger" a bare name: the button said as one
          means: "a run started by a merge into `__DECK_BRANCH__`, or by Spacelift's Trigger button. It waits for a teammate to agree, unless its stack is set not to wait",
          see: "start-merge", // (D160)
        }],
        // (V9, ROUND8.md D58, brief D) the admin stack's role is on its label; the ⊕ says the rest (it stood on path.5,
        // the code's step; it is this step's now, where the stacks are met. No coach: path.9's ⊕ was the first)
        explore: {
          // (D184) "its" was the stack's or the settings'?; "the other stacks'", since the admin stack's own are not its own
          admin: "The admin stack holds the other stacks' settings. Changing them needs your team to agree.",
        },
      },
      {
        // (D116) what this code does with the entry, in the codex's verb: it reads it and hands it on
        words: "The __DECK_REPO_RUNBOOK_TITLE__'s code reads the entry and hands it on.",
        objective: "Watch: your values handed to the __DECK_REPO_MODULE_TITLE__", // (D184) handed to whom: the headline's "on"
        map: ["go service"], // the minimap (34-map.js, D54)
        // (D180) both facts were behind More, and the diagnosis calls the first the crux of chapters 2 and 3. "takes a
        // fresh copy ... from the runbook repo" says where the copy comes from (it read "copies this code in", and a
        // tester asked: into where?). "The code", not "It", which could be the run or the code
        // (D184) "Each run takes a fresh copy" opened on a new point the headline had not prepared: the copy is now her own
        // run's, the run path.11 started, copied as the code stands then (admin-wrapper/contexts.tf 77-84: each layer stack's
        // run clones it at RUNBOOK_REF), and the second sentence says why that matters to her
        // (D185) "as it is at that moment": which moment? It is when the run starts. And the headline's own action, reading the
        // entry and handing it on, is said under it, not left to the screen
        caption: "When your run starts, it copies this code from the __DECK_REPO_RUNBOOK_TITLE__. The code already reads both of your keys and hands their values on, so the entry is all you change.",
        // (D175) what the language says, the one clause on the step that names it, "not how to make it" as path.2 says
        // it; the block, the piece it is written in, plain words first
        // (D184) three things in one sentence, and an "it" that could be HCL or the blocks: the two words now, the language
        // and its pieces, and what HCL says (path.2's model) behind More in a sentence of its own
        // (D185) two ideas glued with "and", and "it" the code's or HCL's: one idea, how the code is written, with both words
        // in sight
        note: "This code is written in Terraform's language, called HCL, in pieces called blocks. Like your entry, HCL says what should exist, not how to make it. UAT's and prod's service stacks run this code too.",
        mood: "spacelift",
        cam: "meet",
        zone: "spacelift",
        dur: 10,
        // (D131) the codex's "How it connects" is planted here (Deck.repoMap.at, 05-place.js), and (D175) "How Terraform
        // makes a change", where HCL is named
        term: [{
          // (D175) the piece HCL is made of, where the language is first named
          word: "block",
          means: "a piece of Terraform code: its type, then its labels, then its settings between braces, `{ }`, each `key = value`",
        }],
      },
      {
        // (D180, the owner's decision 5: the plan's path.13) path.6 becomes her first decision in the story: it tests the
        // plan by evidence on the screen (the stages, the dashed outline), not by recalling a sentence. The rule is the
        // why, shown after the answer. It does not repeat C1.2 (a run waits while nobody confirms) or C1.3
        words: "First, Terraform makes a plan.",
        objective: "Choose what the run has changed so far", // (D184) "Answer what" is not said
        map: ["plan analytics~add:analytics"], // the minimap (34-map.js, D54)
        // (D146) the first plan she reads, so its first mark: `+` (the codex's "Reading a plan's symbols" is planted here).
        // A wide screen shows it before the answer; nothing a phone needs is in it (a phone hides it while the question
        // waits, and no size shows it after the answer: the why takes its place)
        note: "In a plan, a `+` at the start of a line marks a thing to add, like the warehouse `dev-data-science`.",
        taughtLater: {
          "+ resource": "Quoted from the plan, and the screen's plain words say what the line is: the new warehouse. Job.3 teaches the word",
          applying: "One of the run's stages in a row, as Spacelift names them, after the plan's. The next step, path.14, shows the apply",
          applied: "Plain English in a choice's result: made real. The next step, path.14, teaches apply",
          "the confirm gate": "The picture's gate, where the plan waits for a teammate. The next step, path.14, teaches Confirm",
          "a teammate confirms": "Plain English: a teammate says yes. The next step, path.14, teaches Confirm",
          "a teammate to confirm": "Plain English: for a teammate to say yes. The next step, path.14, teaches Confirm",
        },
        mood: "spacelift",
        cam: "planBay",
        zone: "spacelift",
        dur: 10,
        predict: {
          // (the situation shows the evidence and states no rule, STORY's question rule 2: the plan's meaning is the clue's.
          // "summary line", not "last line": the capture prints "Changes to Outputs" after it, plan-create 64 to 69)
          // (D184) "stage" meant dev, UAT or prod at path.3: the run's place is its status. And which line is the summary is
          // said by what it does (it is not the last: "Changes to Outputs" follows it)
          lead: "Your merge started a tracked run on __DECK_ENV_DEV__'s service stack. When planning finishes, the plan says `2 to add` and the run’s status is Unconfirmed.",
          // (D187) the panel above the card shows both facts (the plan's summary line, the status), so on a phone the
          // situation is read out but not drawn twice
          leadRepeats: true,
          q: "What has changed in Databricks so far?",
          wrong: ["Both changes still need permission to go ahead. Check the status above the plan.", null, "A stopped warehouse would already exist. Check whether the run got to Applying."],
          // (the first choice reads the evidence wrongly on purpose: it takes `2 to add` as done. D182: "What `2 to add`
          // counts" read as a phrase with no subject; the plan's two `+ resource` lines are what it names)
          options: ["The 2 things the plan lists", "Nothing yet", "The warehouse, not running"],
          answer: 1,
          clue: "A plan lists what Terraform would do. Which parts of the run have happened so far?",
          // (what the step's screen shows above the card while the question is open)
          screen: ["Planning › Unconfirmed › Applying › Finished", "Plan: 2 to add, 0 to change, 0 to destroy."],
          // (kept: path.6's model sentence, the diagnosis's KEEP list)
          why: "A plan shows what Terraform would add, change or destroy, and makes nothing, so a mistake here costs nothing.",
          // (`2 to add` counts the warehouse and its permission, plan-create 8 to 9 and 20 to 21: the users' group already
          // exists. The proposed run is said where every size shows it after the answer, in the answer's own row)
          results: [
            // (D184) "applied" is the next step's word: what has to happen first, in words met by now
            "`2 to add` counts what Terraform would add: the warehouse and who may use it. Neither exists before a teammate confirms the plan.",
            // (D184) the bridge back to the pull request said ("a plan too"), and the name where its clause ends
            "Nothing has changed: the tracked run waits at Unconfirmed. Your pull request's preview was a plan too, from a plan-only run called a proposed run.",
            "No warehouse exists yet, running or not: the plan lists it, but nothing has been made yet.",
          ],
        },
        term: [{
          word: "plan",
          // (D185) the line's name, which ticket.4, ticket.6's clue and the codex use, said where its clause ends
          means: "the first part of a run, which lists what Terraform would add, change or destroy. The line that counts them is called the summary line",
        }, {
          // (D152) from path.4, where it was defined through "plan" and "run", taught here: the preview on your pull
          // request was one ("anyone with Spacelift access can open it" stays on path.9's ⊕)
          word: "proposed run",
          means: "the run a pull request gets, which only plans: the preview you saw. Its green tick means the plan finished. It does not mean the plan is safe",
          see: "start-pr", // (D160)
        }],
      },
      {
        check: ["C1.3"], checkHard: ["H17"], ticket: "A teammate reviews the plan",
        words: "A teammate confirms the plan. Terraform makes the warehouse.",
        objective: "Watch: a teammate confirms the plan",
        map: ["go analytics"], // the minimap (34-map.js, D54)
        // (D180, the plan's path.14) the reason under the headline: the narration's first sentence moved up, and "apply"
        // said in plain words in sight (it was behind More, as "the apply makes")
        // (D184) "a second person" after whom, "first" before what: said
        caption: "The plan is a preview. A teammate checks it before Terraform applies it. Then check Auto Stop on the new warehouse in Azure Databricks.",
        // (D176) who makes the change: the run, signed in as the stacks' own account (admin-wrapper/contexts.tf 6-20; the
        // final card's F15 turns on it), now in sight on the warehouse's callout too. "Its name is dev plus the entry's
        // name." went: path.4's and path.12's glosses say it in sight (40 words)
        // (D184) the word, then a colon and another fact: the cost is a sentence of its own, behind More
        note: "Terraform then carries out the plan, which is called applying it. `dev-data-science` now exists: while it runs, it costs $3.00 an hour in this example. The run signs in to Databricks as the stacks' own account, not as a person.",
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
          means: "a waiting plan's two buttons. Confirm carries the plan out, which cannot be stopped. Discard throws it away. By team practice, a teammate confirms",
          see: "unconfirmed", // (D160) the status a waiting plan shows
        }, {
          word: "apply",
          means: "the part of a run that carries out the plan. Terraform creates, changes or deletes things in Databricks",
        }],
      },
      {
        words: "Terraform saves a record of what it made.",
        objective: "Watch: the file, record and warehouse match",
        map: ["go none"], // the minimap (34-map.js, D54)
        // (D177) STORY.md rule 16: what the record is for, in sight without More. The plain words first, the term after
        // them (rule 7). (D181, the owner's decision 6 by inference: E1 not built) the why stood alone on the bottom line,
        // the narration's first sentence, read last on a desktop; it is the caption now, under the headline, where every
        // other step's why stands. (D177 had no caption here: on a 390px phone one put the picture's plate "state" against
        // its last word. Looked at again at 390x690 and 400x860: the plates keep clear)
        // (D184) the name wedged between commas in a sentence that opened on a negative, read twice: what the record is for,
        // then its name, each in a sentence
        caption: "Terraform tracks warehouses in a record called state. Remove an entry and the next plan proposes deleting its warehouse.",
        // (what each plan does with the record, which manual.1's drift and the questions on state rely on, in one sentence
        // with where it is kept: the card's title says the comparison too, so the narration says it with the record first)
        // (D184) two facts apart: what each plan does with the record, and why, in sight; where it is kept, behind More
        note: "Each plan compares this record with the file and the warehouse, to find what must change. The record is kept in cloud storage.",
        mood: "vault",
        cam: "threeEnds",
        zone: false,
        dur: 11,
        term: {
          word: "state",
          // (D169) maintain: one state per stack (admin-wrapper/stacks.tf 58-71: key <env>/<stack-type>.tfstate)
          // (D184) "one" meant a record, then a stack: one thing for each
          means: "Terraform's record of what it made. Each stack has its own, so a mistake on one can't change another's. It can hold passwords: keep it secret",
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
        o.change.record({}); // (review M2) no teal thread before path.15 introduces it
        o.bay("analytics", U.seq(p, 0.1, 0.5) * (1 + 0.6 * Math.sin(Math.PI * U.seq(p, 0.5, 0.8))));
        o.label("empty", "the new warehouse goes here"); // (D184) no team was named yet: the card says "a data scientist"
        return;
      }
      if (b === 1 || b === 2) {
        // a file in GitHub says what exists in Databricks: one thread from the config repo's file,
        // along the road, ties onto dev-shared (cause: the file lights; effect: the warehouse it names)
        // (D180) path.1 the file and the warehouse it lists, GitHub's and Databricks' signs alone; path.2 the thread
        // again, the three places' signs in turn (path.1's old timing, Azure's sign off: it named "Terraform's
        // record", the record being path.15's)
        const first = b === 1;
        o.focus({ github: 1, databricks: 1, spacelift: first ? 0.35 : 1, azure: 0.35 });
        o.subject(["repo.config", "unit.shared"]);
        o.change.record({});
        // (review M3) the file lifts once the camera has come to rest
        const lift = first ? U.seq(p, 0.25, 0.38) : 1, k = U.inOut(first ? U.seq(p, 0.4, 0.85) : U.seq(p, 0.2, 0.85));
        o.repo("config", lift);
        o.entry("config.rise", { a: first ? U.seq(p, 0.25, 0.36) : 1, blue: 0, s: 0.9 });
        if (k > 0) o.change.link(ROAD, k, { color: "track", thickness: o.isPhone() ? 0.11 : 0.06, alpha: 1 });
        // (D65, D91) the places named by their district signs, in turn, not by labels on the things in them
        if (first) o.zoneNames({ github: U.seq(p, 0.25, 0.32), databricks: U.seq(p, 0.8, 0.87) });
        else o.zoneNames({ github: U.seq(p, 0.25, 0.32), spacelift: U.seq(p, 0.5, 0.57), databricks: U.seq(p, 0.8, 0.87) });
        o.floorNames(first ? { github: 0.4, spacelift: 0.08, databricks: 0.4 * U.seq(p, 0.75, 0.85), azure: 0.08 } : { github: 0.4, spacelift: 0.4 * U.seq(p, 0.45, 0.55), databricks: 0.4 * U.seq(p, 0.75, 0.85), azure: 0.08 });
        o.bay("shared", first ? U.seq(p, 0.8, 0.9) : 1);
        return;
      }
      if (b === 3) {
        // (D180) where the entry goes, before you write it: you at your desk, the config repo lit, its file lifted and
        // named as dev's folder (no UAT or prod tiles: the example has dev's folder only, and the caption names them)
        o.focus("github").desks("github");
        o.subject(["repo.config"]);
        o.dev.pose("reading").you(1);
        o.change.record({});
        const lit = U.seq(p, 0.12, 0.26);
        o.repo("config", lit);
        o.entry("config.rise", { a: lit, blue: 0, s: 0.9, label: p >= 0.5 ? "__DECK_ENV_DEV__'s folder" : 0 });
        o.label("config", p >= 0.3 ? "__DECK_REPO_CONFIG_TITLE__ · what each stage of work should have" : 0); // (D184) the caption's words
        o.label("code", 0);
        // (E10) the file list alone, each lit row read out; no branch row: a branch is path.9's word
        o.screen.show(SCR.editor({ code: false, branchLine: false, title: "__DECK_REPO_CONFIG_TITLE__ · the files for __DECK_ENV_DEV__",
          tree: [
            { t: "environments/__DECK_ENV_DEV__/", gloss: "__DECK_ENV_DEV__'s folder: what __DECK_ENV_DEV__ should have" },
            { t: "env.yml", in: 2, dim: true },
            { t: "platform-team/", in: 2, gloss: "your team's folder in __DECK_ENV_DEV__" },
            { t: "team.yml", in: 4, dim: true },
            { t: "warehouses.yml", in: 4, gloss: "your team's warehouses, with an entry for each" },
            { t: "scripts/check_config.py", dim: true },
          ] })).from("repo.config");
        return;
      }
      if (b === 4) {
        // you ask by writing one entry; its name becomes the warehouse's name
        const AT = 0.3, after = U.seq(p, AT, 1);
        o.focus("github").desks("github");
        o.subject(["repo.config"]);
        o.dev.pose(after > 0 ? "typing" : "reading").you(1);
        o.change.record({});
        // (review S1) the tile stands on the config repo's branch as you type: a bar per typed line,
        // then the name tag: the entry's name becomes the warehouse's
        const ty = after > 0 ? U.seq(after, 0, 0.36) : null;
        if (after > 0) o.entry("config.branch", { a: U.seq(after, 0, 0.06), bars: Math.max(1, Math.ceil(3 * U.seq(after, 0, 0.36) - 0.001)), label: after < 0.9 ? "your entry" : 0 });
        o.nameTag(after > 0.38 ? "dev-data-science" : null, "tile", U.seq(after, 0.38, 0.46));
        o.label("config", 0).label("code", 0);
        // (D180) the code alone (the file list is path.3's), lines 3 to 9, each read out whole at every size once it
        // stands: the list, the entry you copy, and your three lines, which ask for the smallest size and an auto stop
        // (2X-Small is the first and smallest size in the allowed list: environments/dev/README.md 31, validations.tf 11).
        // A phone: lines 4, 7, 8 and 9, each gloss whole (it dropped the warehouse's name, "names the warehouse")
        // (each gloss's room is kept, unseen, until its line is typed: the screen never grows. Each typed line's reading
        // fits one row under it on a 400px phone, so a phone shows the four lines in its seven rows: "the entry's name: the
        // warehouse will be called ..." and "it stops itself after 10 minutes with no queries" took two each, and pushed
        // line 9 out. "idle" is the caption's own plain word)
        o.screen.show(SCR.editor({ ghost: true, typing: ty, title: "__DECK_REPO_CONFIG_TITLE__ · __DECK_ENV_DEV__ · warehouses.yml", foot: null, tree: false, range: [3, 9], phone: [4, 7, 8, 9], dim: [5, 6],
          gloss: {
            3: "the list of your team's warehouses",
            4: "an entry that works: you copy it",
            // (D182) a whole phrase, as its neighbours read ("its size: ..."): "names the warehouse: ..." was a clause with no
            // subject. "the warehouse will be called ..." and "the warehouse's name: ..." took two rows at 390 wide, broke the
            // name at its hyphen and pushed line 9 out of a phone's seven rows; this one is no longer than the old gloss,
            // which fitted one row there
            // (D184) where "dev-" comes from, said where the name is first made (it waited for path.12's gloss); the picture's
            // tag shows the whole name as the line is typed. No longer than the old gloss, so one row on a phone
            // (D185) "dev plus this name" left her to work the name out; v62's reading gives it, and the picture's tag is the same
            7: "the warehouse name: `dev-data-science`",
            8: "its size: 2X-Small, the smallest",
            9: "it stops by itself after 10 idle minutes",
          } })).from("repo.config");
        point(o, s, AT, "row-7", after);
        return;
      }
      if (b === 5) {
        // (D180) the three repos, lit in turn as the card's rows come in: the config repo, then the runbook repo's code
        // (a thread from the entry to it), then the module repo's (on to it). Each plate says what its repo holds, in
        // the card's words; a phone leaves the plates to the card's rows (no room on the picture)
        o.focus("github");
        o.subject(["repo.config", "repo.code", "repo.module"]);
        o.change.record({});
        const a1 = U.seq(p, 0.08, 0.2), a2 = U.seq(p, 0.3, 0.42), a3 = U.seq(p, 0.54, 0.66);
        o.repo("config", a1).repo("code", a2).repo("module", a3);
        const k2 = U.seq(p, 0.32, 0.5), k3 = U.seq(p, 0.56, 0.74);
        if (k2 > 0) o.change.link(["repo.config", "repo.code"], k2, { color: "boneLight", thickness: 0.04, alpha: 0.95, arrow: true });
        if (k3 > 0) o.change.link(["repo.code", "repo.module"], k3, { color: "boneLight", thickness: 0.04, alpha: 0.95, arrow: true });
        const ph = o.isPhone();
        o.label("config", !ph && a1 > 0.5 ? "__DECK_REPO_CONFIG_TITLE__ · your entry" : 0);
        o.label("code", !ph && a2 > 0.5 ? "__DECK_REPO_RUNBOOK_TITLE__ · reads entries" : 0);
        o.label("module", !ph && a3 > 0.5 ? "__DECK_REPO_MODULE_TITLE__ · makes warehouses" : 0);
        const lit = p < 0.08 ? 0 : p < 0.3 ? 1 : p < 0.54 ? 2 : 3;
        // (the deck's own numbered list: the map of job.2 made whole, at the step that first needs it)
        o.screen.show(SCR.card({ title: "Three repos turn your entry into a warehouse", numbers: true, n: lit,
          rows: [
            { name: "__DECK_REPO_CONFIG_TITLE__", t: "Holds the entries: what each team wants in each environment.", id: "row-cfg" },
            { name: "__DECK_REPO_RUNBOOK_TITLE__", t: "Holds code that reads each entry and hands it to the __DECK_REPO_MODULE_TITLE__'s code.", id: "row-run" },
            { name: "__DECK_REPO_MODULE_TITLE__", t: "Holds code that makes each warehouse from the values the __DECK_REPO_RUNBOOK_TITLE__'s code hands it.", id: "row-mod" }, // (D184) handed what, by whom
          ] })).from(null);
        return;
      }
      if (b === 6) {
        // (D109) is the entry right? The entry you wrote stands beside the code that reads it, the runbook repo's, whose
        // lines are on the screen. Your tap looks the keys up: each of the entry's two lines reaches the socket that
        // reads it and seats (cause: the look-up; effect: both keys are ones the code reads). (D180) The step ends
        // there: the check is path.7's, the rules path.8's
        const AT = 0.3, after = U.seq(p, AT, 1), ph = o.isPhone();
        const a = U.seq(p, 0.05, 0.16);
        o.focus("github");
        o.subject(["repo.config", "repo.code"]);
        o.change.record({});
        o.entry("config.big", { a, label: a < 0.5 ? 0 : ph ? "your entry" : "your entry · same keys as the shared entry" }); // (D177) "same keys as shared" read as shared keys
        // (D158) a phone: no plate on the code card (the docked screen's title names the runbook repo's file)
        o.codeCard("code.big", { a, sockets: READS, label: 0 });
        o.label("config", 0);
        if (ph) o.label("code", 0);
        // the look-up: `size`, then `auto_stop_mins`
        const k1 = U.seq(after, 0.05, 0.35), k2 = U.seq(after, 0.25, 0.55);
        o.pin(1, "size", k1);
        o.pin(2, "auto_stop_mins", k2);
        // (D180) lines 33 and 34 alone, each read out whole at every size (a phone showed them with no gloss); the two
        // rules' parts moved to path.8
        o.screen.show(SCR.editor({ source: "service-config-before", range: [33, 34], phone: [33, 34],
          tree: false, above: false, squeeze: true,
          gloss: { 33: "reads `cluster_size` from your entry", 34: "reads `auto_stop_mins` from your entry" },
          // (D177) the file by what it does: its folder path, never met by now, gave way (What's in each repo has it)
          title: "__DECK_REPO_RUNBOOK_TITLE__'s code · __DECK_FILE_PARSING__, which reads each entry", titlePhone: "__DECK_REPO_RUNBOOK_TITLE__ · __DECK_FILE_PARSING__" })).from("repo.code");
        point(o, s, AT, "line-33", after);
        return;
      }
      if (b === 7) {
        // (D110, D158, D180) the config check on your own computer: its command typed, then what it printed (nothing more
        // moves in the picture: both keys are seated; a wide screen's nameplate gains its tick as the line prints). Each
        // row is read out whole beside it, at every size (E11): the command, the OK line (what "the layers" are, and its
        // two numbers: the keys the layers read, 17 of env.yml's and 2 of an entry's, check_config.py 112), and the
        // misspelt key a teammate would otherwise meet (check-config-entry-typo). The two `say` rows and the phone's
        // merged `sayPhone` went: "the check reads names only" is path.8's caption now, and "runs again" this step's More
        const passed = p >= 0.46;
        seated(o, passed ? "your entry · ✓ config check" : "your entry · same keys as the shared entry");
        // (the runbook code's plate rests from here: the entry's plate gains its tick beside it, and on a 1280x720 laptop the
        // two stood closer than 4px; path.6 named the code card, and the picture is the same)
        o.label("code", 0);
        o.screen.show(SCR.localCheck({ source: "check-config-entry-pass", typing: U.seq(p, 0.12, 0.34), out: passed,
          // (D182) one title at every size: "the config check, a script in the config repo" gave a term its meaning after a
          // comma (close to STORY.md rule 7); the headline names the config check, and the narration says what a script is
          title: "your computer · the __DECK_REPO_CONFIG_TITLE__'s script",
          glosses: {
            cmd: "starts the check, and tells it where to find the __DECK_REPO_RUNBOOK_TITLE__", // (D184) "with ... beside" said no why
            // (two rows at 400 wide, said whole at every size: the plan's second sentence, on the two numbers, took the
            // gloss to four rows; the line itself says what they count)
            // (D184) what OK says, then the script's word for the code's parts in a sentence of its own
            // (D185) "that code's parts layers": which word was the name? The parts first, then the check's word for them
            // (v62's "read by a part of the runbook code"). Which keys is the caption's: with "in each environment's folder"
            // here too, the reading took three rows on a phone (the audit), where two is the most
            out: "Every key is read by a part of the runbook code. The check calls those parts layers.",
            also: "No part of the runbook code reads `auto_stop_min`: the s at its end is missing.",
          },
          also: { source: "check-config-entry-typo", from: "unknown key", lead: "a misspelt key, `auto_stop_min`, is reported like this:" },
          // (a phone: the OK line and its reading, the step's event, in its seven rows; the misspelt key, its lead and its
          // reading took four more. The caption says what a misspelt key is and that the check names it)
          phone: ["out"] })).from(null);
        return;
      }
      if (b === 8) {
        // (D180) the second check: the two rules that refuse a wrong size, each under its own title (STORY.md rule 14),
        // lit in turn as you look each up. The runbook repo's validations.tf first (its message names your file and
        // entry: plan-refused-size), then the module's rule again (variables.tf 58), which guards its input whatever code
        // calls it (D167: on purpose). "(version 1.0.0)" left the head: a version is not met in sight in the opening
        const r1 = U.seq(p, 0.12, 0.26), r2 = U.seq(p, 0.46, 0.6);
        seated(o, "your entry · ✓ config check");
        o.label("code", 0); // (as path.7: the screen's title names the runbook repo)
        o.screen.show(SCR.editor({ source: "example/before/runbook-repo/stack-types/databricks-service/validations.tf", range: [11, 11], phone: [11],
          tree: false, above: false, squeeze: true, foot: null, dim: r1 < 1 ? [11] : [],
          // (a phone: each rule's line in one row, the evidence, its reading whole under it: both parts in seven rows)
          // (D181) a phone ends the list after the first size: at 390 it broke "X-Small" over two rows at its hyphen
          trim: { 11: "\"Medium\"," }, clip: { 11: "\"2X-Small\"," },
          // (D182) each reading says why its rule is there, the same words at every size: the runbook's message names your
          // file and entry (D168), and the module's code refuses a wrong size whichever code hands it one (D167, the plan's
          // own words). Both had been cut to their first half so a phone's seven rows held both rules. Whole, they fit
          // seven rows at 390 wide once this reading takes two rows (the plan's took three: "the sizes allowed", where it
          // said "the sizes an entry may ask for", and "naming") and the module's head takes one ("checks it again" took a
          // second row there; the reading's "too" says it again)
          gloss: { 11: "the sizes allowed; any other is refused with a message naming your file and entry" },
          more: [{ source: "module-variables-before", lines: [58], phone: true, dim: r2 < 1,
            head: "__DECK_REPO_MODULE_TITLE__ · __DECK_FILE_MODULE_INPUTS__",
            trim: { 58: "2X-Small, X-Small," }, cut: { 58: "cluster_size must be" }, clip: { 58: "one of:" },
            gloss: { 58: "the __DECK_REPO_MODULE_TITLE__'s code refuses any other size too, whichever code hands it the size" } }],
          // (D181) a phone's title names the repo and the file, as path.6's does (it read "runbook repo · …/validations.tf",
          // the file's folder path cut)
          title: "__DECK_REPO_RUNBOOK_TITLE__ · validations.tf checks the size first", titlePhone: "__DECK_REPO_RUNBOOK_TITLE__ · validations.tf" })).from("repo.code");
        return;
      }
      if (b === 9 || b === 10) {
        // your entry is checked and reviewed before it joins `main`. (D180) path.9: the drawn pointer opens the pull
        // request and the check runs (path.4's first half); path.10: the review, the hop onto `main`, and at the end a
        // dot leaving the config repo toward Spacelift: the run your merge starts (path.11 picks it up)
        const first = b === 9;
        const open = first ? U.seq(p, 0.2, 0.26) : 1, opened = !first || p >= 0.26;
        o.focus("github").desks("github");
        o.subject(["repo.config"]);
        o.dev.pose(first && p < 0.26 ? "typing" : "reading").you(1);
        o.mate.show(1);
        o.change.record({});
        const chk = first ? U.seq(p, 0.34, 0.6) : 1, rev = first ? 0 : U.seq(p, 0.08, 0.22), down = first ? 0 : U.seq(p, 0.32, 0.58), leave = first ? 0 : U.seq(p, 0.72, 0.94);
        if (chk > 0 && chk < 1) o.change.read([-11.95, 0.45, -0.3], [-10.55, 0.45, -0.3], chk);
        if (leave > 0 && leave < 1) o.ride("watched.service", 0.3 * leave, "typed");
        const word = rev >= 1 ? "your entry · ✓ check · ✓ review" : chk >= 1 ? "your entry · ✓ check" : "your entry";
        o.entry({ from: "config.branch", to: "config.main", k: down, hop: 0.2 }, { label: word });
        o.label("main", down >= 1 ? 1 : 0);
        const merged = down >= 0.5;
        // (D109) the check prints here what it printed on your own computer (path.7). (E12) Each row read out whole at
        // every size: the check run again, the preview (its stack's name left out: a stack is path.11's word), and once
        // merged, GitHub's own line (wide; its room kept until then)
        o.screen.show(SCR.pullRequest({ open: opened ? undefined : "wait", state: merged ? "Merged" : "Open", review: rev > 0.5 ? "reviewed" : "waiting",
          // (D184) path.9's GitHub line read out too: "merge", "commit" and `main` stood there with no reading (wide only)
          glosses: { meta: first ? "GitHub's words for asking to add your change to `__DECK_BRANCH__`" : "your branch's change, now in `__DECK_BRANCH__`", metaWait: !first && !merged, check: "the check you ran, run again on its own", spacelift: "what would change, shown before anything does" },
          checks: [{ state: chk > 0.5 ? "passed" : "queued", namePhone: "config check", source: "check-config-entry-pass" }],
          spacelift: { state: chk > 0.5 ? "2 to add" : "in progress", dim: true, name: "Spacelift: preview", namePhone: "Spacelift: preview", lead: false },
          // (D182) a phone's path.9 shows the two checks alone, its objective's: its caption says what a pull request is
          // now (two rows more at 390 wide), and the coach mark on the preview's ⊕ had no room under the screen. With the
          // review row out it stood 1px from the narration, so the title row goes too: the headline names the pull
          // request and the screen's head says it is one. The review is path.10's event, and its title row is there
          phone: first ? ["check", "spacelift"] : ["title", "check", "spacelift", "review"] })).from("dev");
        if (!opened) o.screen.pointer("open-pr", U.seq(p, 0.02, 0.18), open);
        return;
      }
      if (b === 11) {
        // (D180) what starts the run: your merge's dot rides the thin line dev's service stack watches, from the config
        // repo into the stack (path.6's opening, moved here); the stack lights and its run starts in the run lane. The
        // card is the deck's own drawing of the stack's settings (an illustration: the deck never shows the admin
        // wrapper's repo)
        o.focus({ github: 1, spacelift: 1, databricks: 0.3 });
        o.subject(["repo.config", "stack.service", "stack.admin"]);
        o.links(Object.assign({ watched: 1 }, MAP), 0.3);
        o.links({ "watched.service": [1, 1] });
        o.change.record({});
        const go = U.seq(p, 0.12, 0.38), lit = U.seq(p, 0.36, 0.46);
        if (go > 0 && go < 1) o.ride("watched.service", go, "typed");
        o.stack("service", lit);
        o.runStage(lit >= 1 ? 1 : 0);
        o.label("service", lit > 0.5 ? "__DECK_ENV_DEV__'s service stack · makes __DECK_ENV_DEV__'s warehouses" : 0).label("admin", p > 0.84 ? "admin stack · makes stacks" : 0);
        if (!o.isPhone()) o.label("config", p > 0.05 && p < 0.4 ? "__DECK_REPO_CONFIG_TITLE__ · your merge" : 0);
        const n = p < 0.4 ? 0 : p < 0.48 ? 1 : p < 0.56 ? 2 : p < 0.64 ? 3 : 4;
        // (a phone: the folder's row and the run's row, each whole, in its seven rows; the line under them, three rows more,
        // is wide only: the caption says a merge that changes a file there starts the runs)
        o.screen.show(SCR.card({ title: "__DECK_ENV_DEV__'s service stack · what starts its runs", tag: "its settings in Spacelift (an illustration)", n, phone: [2, 3],
          rows: [
            { name: "repo", t: "The stack reads the files in the __DECK_REPO_CONFIG_TITLE__.", id: "row-repo" },
            { name: "branch", t: "The stack watches merges into `__DECK_BRANCH__`.", id: "row-branch" },
            { name: "folder", t: "A merge starts a run only when it changes a file in `environments/__DECK_ENV_DEV__/`. UAT's and prod's stacks each watch their own folder.", id: "row-folder" },
            { name: "the run", t: "A run started by a merge is called a tracked run. It can change Databricks once a teammate agrees.", id: "row-run" }, // (D184) the name and the rule apart
          ],
          say: [{ t: "Your merge changed `environments/__DECK_ENV_DEV__/platform-team/warehouses.yml`, which is in this folder.", after: 3 }] })).from(null);
        return;
      }
      if (b === 12) {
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
        // (review) one subject: the runbook code and the service stack that runs it
        o.label("service", p > 0.56 ? "service stack · reads your entry and the code" : 0).label("admin", p > 0.86 ? "admin stack · makes stacks" : 0);
        if (!o.isPhone()) o.label("config", p > 0.2 && p < 0.6 ? "__DECK_REPO_CONFIG_TITLE__ · your entry" : 0);
        if (!o.isPhone()) o.label("code", p > 0.6 ? "__DECK_REPO_RUNBOOK_TITLE__ · reads entries" : 0);
        // (D115) the runbook code's own lines, as they are in chapter 1: config.tf reads every entry (31), names it (32)
        // and reads its two keys (33, 34); main.tf hands the result to the module repo's code (143), which makes each
        // warehouse with one group of machines, whatever the entry says (warehouses.tf line 10, at 1.0.0): where chapter
        // 2 starts. (D180) Each gloss whole at every size (a phone read "its size", "its auto stop", "always 1 cluster"
        // and "hands both to"); line 10's reads the line out without "cluster", which job.0 teaches with its cause. The
        // heads are the same at every size; a phone leaves line 143 and its head out (seven rows at most)
        // (a window under 800px tall: the screen may be 46% of it, 13 rows at 720, and every line here with its reading
        // takes 14: line 31, the loop, gives way. A phone, seven rows: line 33, and line 10 under its head, whole; line
        // 34 and line 143 with its head are wide only)
        const L = [31, 32, 33, 34, 143], short = !o.isPhone() && typeof window !== "undefined" && window.innerHeight < 800;
        o.screen.show(SCR.editor({ source: "service-config-before", range: short ? [32, 34] : [31, 34], phone: [33],
          dim: L.filter((n, i) => i >= lit),
          gloss: { 31: "for every entry under `warehouses:`", 32: "one warehouse: __DECK_ENV_DEV__ plus the entry's name", 33: "its size, from your entry", 34: "its auto stop, from your entry" },
          foot: null, tree: false, above: false, squeeze: true,
          trim: { 31: "for entry, w in" },
          more: [
            { source: "service-main-before", lines: [143], phone: false, dim: lit < 5, gloss: { 143: "your entry's values, handed on" },
              head: "main.tf hands them to the __DECK_REPO_MODULE_TITLE__'s code:" },
            // (D156, D175) the file says what it holds, and what makes them, a block (the codex reads it part by part)
            { source: "module-warehouses-before", lines: [10], phone: true, dim: lit < 5,
              head: "__DECK_REPO_MODULE_TITLE__ · __DECK_FILE_MODULE_WAREHOUSES__, whose block makes each warehouse:",
              // (D184) "whatever the entry says" read as a jump: nobody had asked for more machines yet. Chapter 2's card
              // says it with its cause
              gloss: { 10: "each warehouse gets one group of machines" } },
          ],
          // (D177) "code · HCL · path" was a pile of nouns, with a folder path never met by now
          title: "__DECK_REPO_RUNBOOK_TITLE__'s code, in HCL · __DECK_FILE_PARSING__", titlePhone: "__DECK_REPO_RUNBOOK_TITLE__'s code · HCL" })).from("repo.code");
        return;
      }
      if (b === 13) {
        // a plan is a preview, drawn dashed: nothing is real. (V9, D56, brief C.2) your merge started the tracked run (its
        // ride is path.11's now): a read goes out from the stack and comes back amber from the empty bay; a bone dashed
        // outline rises. (D180) Its label and the name tag come with the answer (the picture changes with it: the
        // audit's answer-early rule): before the pick the outline rises with no label
        const pressed = p >= 0.06;
        o.focus({ spacelift: 1, databricks: 1, azure: 0.6 }).desks("spacelift");
        o.subject(["stack.service", "unit.analytics"]);
        o.dev.pose("reading").you(1);
        o.change.record({}); // (review) no record thread before the state step teaches state
        const pk = U.seq(p, 0.12, 0.8);
        o.plan(pk, [["card", "empty"], ["analytics", "empty"]], { add: "analytics" });
        const told = o.answered();
        o.nameTag(told && pk > 0.8 ? "dev-data-science" : null, "analytics", U.seq(pk, 0.8, 0.95));
        if (told && pk > 0.9) o.units.analytics.name("planned, not made");
        const planned = pk >= 0.7;
        // (D88) the run lane: planning, then waiting at the gate (amber) once the plan waits, as the screen says
        o.runStage(planned ? 2 : 1);
        // (D87) the stack that makes the plan, then the gate the plan waits at, named as cards. (D180) The service
        // stack's card in this chapter's words: "puts warehouses in the workspace" said a word chapter 1 no longer has
        o.callout("service", U.seq(p, 0.02, 0.1), ["makes __DECK_ENV_DEV__'s warehouses"]).callout("gate", U.seq(pk, 0.7, 0.8));
        o.screen.show(SCR.run({ state: !pressed ? null : planned ? "Unconfirmed" : "Planning", by: "started by your merge", head: { by: pressed, pill: true },
          // (D180) the footer whole at every size (a phone read "waits for a teammate", clipped)
          // (D184) two facts, two sentences (C1.2 asks about the second)
          buttons: planned ? "dim" : "wait", ctlSay: "The run waits until a teammate confirms it. Until then, the stack's other runs wait behind it.",
          // (D146, D147, D165, D166) the resource lines and the summary, each read out: `2 to add` counts the two
          // `+ resource` lines the screen shows (the warehouse's permission, 9, and the warehouse, 21)
          plan: { source: "plan-create", lines: [[9], [21, 22], [34], [62]], ids: { 9: "perm" },
            plain: { 21: "`+` the new warehouse and `+` who may use it", 22: "`+ auto_stop_mins` set to 10, as your entry asks" }, wait: !planned, hot: 62, band: "plain",
            // A phone shows four rows above a question: the run's head, one row for both `+ resource` lines, and the
            // summary, which wraps to two in the app's system font. Two rows for the resources were cut there, and the
            // first choice asks about them. The footer is wide only.
            phone: [[21], [62]] }, phone: ["head", "plan"] })).from("dev");
        return;
      }
      if (b === 14) {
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
        // (D87) once it stands, its card: new, and what the entry asked for. (D180) And who made it: the run, signed in
        // as the stacks' own account (the final card's F15 turns on it; it was behind More only)
        // (D181) a phone's callout shows one line: the sign-in, which F15 relies on and which is behind More there (what
        // the entry asked for is path.4's caption)
        o.callout("unit.analytics", U.seq(p, 0.84, 0.94), { tag: "new", lines: ["2X-Small · stops after 10 idle minutes", "made by the run, signed in as the stacks' own account"], phone: "made by the run, signed in as the stacks' own account" });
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
      // (D180) the card's title a sentence (it read "file, record, warehouse: each plan compares them")
      o.screen.show(SCR.places({ title: "Each plan compares the file, the record and the warehouse", record: "the record", phoneOne: true, n: kt > 0 ? (kt >= 1 ? 3 : kt >= 0.5 ? 2 : 1) : 0 })).from(null);
    },
  });
})();
