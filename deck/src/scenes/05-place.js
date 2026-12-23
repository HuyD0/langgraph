// THE SHARED PLACE (Version 7 of the deck: ROUND8-OVERVIEW Version 10, the 28-step self-guided
// story; the build plan is design/ROUND8-V7-PLAN.md). Not a stop: the one picture every stop of
// the story stands on, built ONCE, and the small API a stop drives. The five scene files
// (10-mission.js, 20-path.js, 30-feature.js, 40-mistakes.js, 50-end.js) declare their stops with
// Deck.place.stop({...}) and never build anything themselves. The guide for the builders is
// design/ROUND8-BUILDERS.md, section 5 "The shared place (05-place.js)".
//
// How the place is attached (world.md section 5; AUTHORING section 2):
//   - every stop is a Deck.scene with place: "platform"; the FIRST stop declared in the build (in
//     file order: 10-mission.js's stop in the deck, or the first stop of whatever files a
//     builder builds alone) gets pad: false and the place's build(); every later stop gets
//     objs: <that stop's id>. So each file can be built alone (--only 02-guide.js,05-place.js,x.js)
//     and the five files never name one another.
//   - a stop's update(s, o) runs only while that stop is on screen (the wrapper returns at once
//     otherwise). Before it runs, the place starts the frame from REST (below); the stop's calls on
//     `o` change that frame's description; after it, the place draws every part from the
//     description, once. Nothing is remembered between frames, so a stop arrived at from the step
//     before, from any other stop, played backwards or caught as a still picture is drawn the same.
//   - every call that moves something takes a 0..1 value and, said with nothing, leaves the place
//     at rest: a pure function of the step's progress (and o.didIt(), o.answered()).
//
// A stop's update, in short (every call is optional; what a step does not say stays at rest):
//   o.focus("spacelift")                 the grounds (P.set's focus)
//   o.zoneNames(["github", "databricks"])  which zones name themselves (on a phone too)
//   o.desks("spacelift")                 which pair of desks is in the picture (github | spacelift | databricks)
//   o.dev.pose("reading").you(1)         the developer at that desk; "you" over the head
//   o.units.analytics.set({ plan: 1 }).name("planned, not made")   a warehouse, and its name label
//   o.cost.analytics(record, "since 09:00")   the cost counter (a Deck.cost.timeline record)
//   o.links({ config: 1, "branch.service": k })   the repo map's arrows, drawn 0..1
//   o.plan(k, [["card", "empty"], ["analytics", "empty"]], { add: "analytics" })   the plan's one picture
//   o.tie("analytics", 1, { unit: 1 })   the three places' thread (file -> record -> warehouse), a stretch broken
//   o.pr("config", k, "closed", k2)      a small pull request on a repo's branch line
//   o.ghostRun(k)                        merge.1's harm: someone else's run carries your change in
//   o.creature.on("analytics").enter(k)  the creature, stepping onto what the mistake harms
//   o.light("afternoon", k)              the light changing inside the step
//   o.callout("state", a, ["one row ..."])   (D87) a board's call-out card for the step's subject
//   o.driftLine("analytics", k, a)       (D87) the drift the plan found: amber, back to the service stack
//   o.screen.show(Deck.screens.run({...})).from("dev")     the one screen, and whose it is
//   o.didIt()                            "you" | "auto" | null: how this step's move was released
// The full list is ROUND8-BUILDERS section 5.2; every call returns its own object, so calls chain.
(() => {
  const U = Deck.util;
  const L = Deck.platformLayout({ scale: 1 });
  const C = L.cams;

  // ---- the platform's parts and ticks, once for the deck (ROUND8-OVERVIEW section 4) ----
  // GitHub 5, Spacelift 5, Azure 1, Databricks 2; four ticks, one per mistake caught and one for the
  // failed run's log (D125).
  // The part ids a stop's model may add:
  //   github      config (the config repo), wrapper (the admin wrapper), code (the runbook repo),
  //               module (the module repo), pr (the pull request)
  //   spacelift   terraform, admin (the admin stack), stack (the layer stacks), provider, you (you,
  //               and your branch's plan: the last part, end.2)
  //   azure       state
  //   databricks  workspace, warehouse (dev-data-science: the one part your line added, its dot fills blue)
  Deck.platform.define({
    parts: {
      github: ["config", "wrapper", "code", "module", "pr"],
      spacelift: ["terraform", "admin", "stack", "provider", "you"],
      azure: ["state"],
      databricks: ["workspace", { id: "warehouse", blue: true }],
    },
    ticks: 4,
  });

  // ---- (Version 7) the three goals, exactly (ROUND8-OVERVIEW 1.1, 1.2, 1.4; ROUND8-V7-PLAN 3.1).
  // The mission card numbers the long lines, the chapter cards' "Done ✓" rows and the final card
  // use `learned`, the rings their `short`. Deck.goals belongs to the page (05-model.js); until the
  // page has it, the words wait in Deck.place.goals ----
  const GOALS = {
    goals: [
      { short: "file to Databricks", long: "how a change gets from a file to Databricks",
        learned: "An entry in the __DECK_REPO_CONFIG_TITLE__ says what should exist. Terraform plans it, a teammate confirms, and Terraform makes it and records it." },
      { short: "your week on call", long: "what to do when a run fails, a plan surprises you or a live change must be undone",
        learned: "First find where the problem is. Then fix the file, undo a live change with a new pull request, or Discard a plan that would delete a warehouse in use." },
    ],
  };
  if (Deck.goals && typeof Deck.goals.define === "function") Deck.goals.define(GOALS);

  // ---- (Version 8, ROUND8.md D47) Check yourself and the final check, exactly (ROUND8-OVERVIEW 1.6):
  // each answerable from the steps before it, each wrong option a real misunderstanding, each why
  // pointing back to the step that taught it (replay). Drawn by 33-check.js; the picks stay in the
  // viewer's browser ----
  const CHECKS = [
    // (D107) every question has a kind (`cat`), one of seven (the build checks): Where a change goes,
    // Reading a plan, Runs and confirming, Before you merge, Finding a setting, and two that test how the
    // platform fits together, not single facts: "How it connects" (which repo holds what, what reads
    // what, and how far a change reaches: one environment, or every one) and "Which check catches it"
    // (each check and test: what it catches, and what it cannot). Every question has a clue (never the
    // why's own words) and a term: a codex word, or "the safety net" (the codex's list of checks,
    // Deck.safetyNet below). Each card is in its story's order, under its ticket.
    // (D108) Where the right answer stands: spread over the three places on every card (the build
    // checks: never more than half of a card's pick-one answers in one place). A question that has
    // never shipped has its options written in that order. One that has shipped keeps them as written,
    // because a stored pick is an option's index, and takes `show`, the order they stand in on the page.
    // (D111) EVERY QUESTION STANDS ON ITS OWN (the owner, 2026-12-04: "I like the questions where
    // you're asking about the test but I don't think they are clearly set up or give enough
    // context/info to understand them"). A card shows, always in this order:
    //   lead   the situation: who did what and where, in one or two plain sentences, with real names
    //          ("the `data-science` entry in dev's warehouses file", never "an entry"; `max_clusters`,
    //          never "your option"). A fact the answer turns on stands here or in the lines, never in a
    //          narration two steps back
    //   ctx    what you are looking at, when the question turns on it: the entry, the tests, a plan's
    //          lines, in the tool's own format, under `src` (which says what they are, and "an
    //          illustration" where no tool printed them; content/FACTS-R8.md section 14 lists each)
    //   q      the ask: one short question that says what kind of answer is wanted
    //   sub    a second line under each choice, where the choices are names (of checks, tools, stacks,
    //          repos): what that thing is or looks at, in the codex's words. All of them or none
    // A clue never repeats the lead; a why never needs a word its card has not used. The ids are as
    // they were: a lead, lines or second lines, or an ask reworded without changing what is asked,
    // keeps the id, so every stored pick still means the same option.
    // (D112) the reviews of D111. A situation never says the answer's own word (C1.2's "waits"), nor
    // lists things in the answer's order (H21); an ask never repeats the label of the line to tap
    // (H3's "who" over "Who:"); lines never state the answer word for word (C3.5 shows the plan's
    // last line only); the word a clue turns on stands where a phone shows it (H12's last line is in
    // two, H19's and H24's addresses by their ends); and the story's days and people hold (H24: Monday's
    // run was in dev only; C2.9: the slip is yours, the Confirm a teammate's). Where a choice was
    // reworded its place and its meaning are as they were, so no id changed.
    // ---- chapter 1's, on job.0's card: the change from file to record ----
    { id: "C1.1", level: 2, cat: "Where a change goes", final: true,
      // (no lines: it is the first question a learner meets, on a card that also says what the chapter
      // is for, and the situation and the three choices say all it turns on)
      // (D112) said as week one's, in the past: the card it stands on opens "A week later", so the two
      // asks no longer read as one day's. (D132) The ticket line that dated it ("week one: ...") is now the
      // Practice line, so the lead says "In week one" itself, and names the team: on the card the only
      // team named before it was your own. (D151) By its one name, the data science team, as the rest of
      // the deck says it: the requester's name with "'s team" was a second name, and read as if the team were his
      // (two lines on a wide card, as it was: a third made a laptop's card scroll, which the layout audit refuses)
      // (D167) the owner's assistant (WORKPLACE.md, second batch), "partly accurate": each environment has its own
      // configuration, and prod gets the warehouse only after prod's entry goes through prod's process. The situation
      // and the ask are the owner's words; the right choice names the process in its second line, and the why the
      // steps. "All of them run the same runbook code" is gone: deployed versions may differ (a team-check row). The
      // choices keep their meanings and places (prod's entry, prod's own code, nothing), so a stored pick means the
      // same and the id stays. (No second lines: they made chapter 1's card taller than a phone's room, and its third
      // choice fell under the fold at 390x690; the why says prod's process)
      // (as long as it was: a longer situation left chapter 1's card under 230px of picture on a 400px phone)
      // (D168) each choice something that happens, with what goes where (D113): "Prod's own runbook code" answered the
      // old "What do you change?", and "Add it" put the warehouse in a folder. The why says prod's sign-off without the
      // word "change request", which job.13 teaches. The meanings and places are as they were, so the id stays
      lead: "The data science team has a SQL warehouse in __DECK_ENV_DEV__, made from the `data-science` entry. Now the team needs a warehouse like it in prod.",
      q: "How do you request the same warehouse in prod?", options: ["Write an entry for prod", "Write runbook code for prod", "Nothing: __DECK_ENV_DEV__'s entry does it"], answer: 0,
      why: "Each environment has its own folder, so prod needs its own entry, then prod's process: a pull request, its plan, prod's sign-off and a Confirm.", clue: "Does prod read __DECK_ENV_DEV__'s folder?", term: "environment", replay: ["path.3", "path.11"] },
    // (D109) the owner's question, in C1.7's place (YAML's indentation: its skill, which check catches a
    // slip in an entry, is asked again by C2.9): where an entry's keys and their rules are written. The
    // runbook repo's code is the one place that reads an entry (example/runbook-repo/stack-types/
    // databricks-service/config.tf: `w.cluster_size`, `w.auto_stop_mins`; D165: validations.tf beside it); the
    // module repo's code makes the workspace; Databricks never reads the YAML. Its answer stands third
    // (D108: the card's answers stay spread over the three places)
    // (D111) the entry's own three lines (example/config-repo/environments/dev/platform-team/
    // warehouses.yml, lines 7 to 9); each place named with what it is, in the codex's words
    // (D115) the ask is about the keys alone. The runbook repo's code is still the one place that
    // reads an entry, so the keys an entry may use are the ones its lines name (config.tf: `w.cluster_size`,
    // `w.auto_stop_mins`); the rules for their values moved to the module repo's variables.tf, so
    // "keys and allowed values" had no one right place any more. The choices, their order and the
    // right one are as they were (a stored pick means the same); the module repo's second line and
    // the why say what its code does now
    { id: "C1.10", level: 1, cat: "How it connects",
      ctxKey: ["data-science:", "cluster_size: 2X-Small", "auto_stop_mins: 10"], // (D146) the words the lines turn on, in sight at 390x690
      // (D171) said as week one's: on chapter 2's card nothing else said whose entry or when
      // (D184) "In week one": nothing had called chapter 1 that, and on job.0's look-back the card's "A week later" comes
      // after the questions, so the learner is still in that week. The same for C1.3 and C1.2
      lead: "When you wrote the `data-science` entry, with its two keys `cluster_size` and `auto_stop_mins`, you wanted to be sure both were keys an entry may use.",
      src: "__DECK_ENV_DEV__'s warehouses file · your entry",
      ctx: ["  data-science:", "    cluster_size: 2X-Small", "    auto_stop_mins: 10"],
      // (D184) the ask in a plain order, and "UI", never said in chapter 1, as Databricks' own pages
      q: "Where is the list of keys an entry may use?", options: ["The __DECK_REPO_MODULE_TITLE__'s code", "Databricks' own pages", "The __DECK_REPO_RUNBOOK_TITLE__'s code"], answer: 2,
      sub: ["makes each warehouse from the values it gets", "shows the warehouses that exist", "what every environment's stacks run"],
      // (D167) path.3 now shows the runbook's own check of values (validations.tf) beside the module's rule
      why: "The __DECK_REPO_RUNBOOK_TITLE__'s code is the one place that reads an entry, so its lines name each key. Both code repos hold rules for values, and Databricks never reads your entry.", clue: "What reads your entry's lines, key by key?", term: "key", replay: ["path.6", "path.8"] },
    // (D111) the plan's summary line as content/captured-r8/plan-create.txt prints it
    { id: "C1.3", level: 1, cat: "Runs and confirming",
      ctxKey: ["2 to add"], // (D146) the words the lines turn on, in sight at 390x690
      lead: "You opened a pull request for the `data-science` entry. Its proposed run planned the warehouse `dev-data-science` and who may use it, but made nothing.", // (D171) week one's; (D184) no "In week one" (C1.10), no semicolon
      src: "proposed run · the plan's last line · captured",
      ctx: ["Plan: 2 to add, 0 to change, 0 to destroy."],
      // (D184) "triggered": the Trigger button is never shown in chapter 1. Still a run on the admin stack, as it was
      q: "Which of these makes the warehouse?", options: ["The proposed run, confirmed", "The tracked run, confirmed", "A run on the admin stack"], answer: 1,
      sub: ["the plan-only run a pull request gets", "started by your merge, on `__DECK_BRANCH__`", "holds each stack's settings"],
      why: "A proposed run only plans. Your merge starts a tracked run on __DECK_ENV_DEV__'s stacks, and once a teammate confirms its plan, Terraform makes the warehouse.", clue: "Nothing is made before the merge. What starts after it?", term: "tracked run", replay: ["path.11", "path.13"] },
    { id: "C1.2", level: 2, cat: "Runs and confirming",
      // (D171) week one's, in the past: "now needs a Confirm" read as today's, a week later
      // (D184) no "In week one" (C1.10); "queue", a new word on the right choice, and the semicolons said in words
      lead: "You merged the `data-science` entry. The tracked run on __DECK_ENV_DEV__'s service stack planned `2 to add` and needed a Confirm, but your teammate was away all day.",
      q: "What happens to a run while nobody confirms it?", options: ["It applies itself, later", "Spacelift marks it Failed", "It waits, as do later runs"], answer: 2,
      why: "On __DECK_ENV_DEV__'s stacks nothing applies until someone presses Confirm, so the run waits, and the stack's later runs wait behind it. Databricks stays as it was.", clue: "Who must act before Terraform changes anything?", term: "Confirm and Discard", replay: ["path.13", "path.14"] },
    // (D107) how far a config change reaches: only the stacks that read that environment's folder
    // (D111) the change as a pull request shows it: the file's path, then the line taken out and the
    // line put in (the path and the entry are the example's; the change is an illustration)
    // (D171) the owner, at this card in version 57: "I don't understand where this change is coming from". The
    // change has an asker and a reason now, said as a what-if ("Say"): the story's own ask to stop sooner comes on
    // Monday on call (merge.3), and chapter 3's failed run needs the entry still at 10 (D138), so it is not week
    // one's. The path is said to be your team's file (platform-team's warehouses.yml holds the `data-science`
    // entry, as path.2 wrote it), and "UAT and prod have folders of their own", a fact that only set up a choice,
    // is in the lines: each environment's folder, and what changed there. Same ask, choices and answer: the id stays
    { id: "C1.8", level: 2, cat: "How it connects",
      // (D172) the data scientist's ask to stop sooner is Monday's (merge.3): on chapter 2's card, under ticket 2's "more
      // clusters", it came a week early and against the card's own quest. The cause is your team's, on the other entry in
      // the same file, `shared` (path.2; C1.9's lines), and the two "no file changed" lines are gone: they ruled UAT and
      // prod out before the ask. The path's `environments/dev/` is the folder. Same ask, choices and answer: the id stays
      ctxKey: ["environments/__DECK_ENV_DEV__/", "shared:", "auto_stop_mins: 5"], // (D146) the words the lines turn on, in sight at 390x690
      lead: "Say your team wants the `shared` warehouse to stop sooner when idle, to save money, so you change the `shared` entry in your team's file and merge.",
      src: "the __DECK_REPO_CONFIG_TITLE__ · what your merge changed (an illustration)",
      ctx: ["environments/__DECK_ENV_DEV__/platform-team/warehouses.yml", "   shared:", "-    auto_stop_mins: 10", "+    auto_stop_mins: 5"],
      q: "Which environments' warehouses can this merge change?", options: ["Only __DECK_ENV_DEV__'s", "__DECK_ENV_DEV_CAP__'s and UAT's", "__DECK_ENV_DEV_CAP__'s, UAT's and prod's"], answer: 0,
      // (D131) its term is the codex's "How it connects": who reads the config repo, and an entry's reach
      why: "Only __DECK_ENV_DEV__'s stacks read __DECK_ENV_DEV__'s folder, so only __DECK_ENV_DEV__'s warehouses can change. UAT's and prod's stacks read their own folders, where no file changed.", clue: "Which folder changed, and which stacks read it?", term: "how it connects", replay: ["path.11", "path.3"] },
    // (D162) NEW, a new case (level 3): what starts a run, for a merge the story never shows, one that changes
    // no environment's folder. The push policy (example/admin-wrapper/policies/deny_non_main_push.rego 14-17,
    // 35-38, 46) lets a push start a tracked run only on a stack whose project root (stacks.tf 15,
    // `environments/<env>`) holds a changed file, so a merge that changes only `scripts/check_config.py`
    // starts none. Spacelift's habit "a merge into the runbook repo starts no run" (job.12, merge.0) as a case
    // of its own: the same rule, in the config repo itself. The folders are the story's (uat and prod are
    // the environments C1.8 names; the example has dev's only), so the lines are an illustration
    // (D163) the situation says the push policy (a stack runs when a merge changes its environment's folder):
    // path.5 says stacks watch the config repo, and other teams' policy may start every stack
    // (D171) the owner, at this card in version 57: "this other question seems awkward". The situation stated the
    // rule ("Here, a stack runs only when ...") and the ask asked it back, "Here" pointing at nothing, and the merge
    // had no reason. The rule is now evidence: each environment's stacks and the folder they watch, as lines (the
    // example's project_root, admin-wrapper/stacks.tf 15), beside the merge's one file; the learner applies it. The
    // merge has an everyday reason, said as a what-if ("Say": no step shows it); the rule, which the card cannot
    // show, is the clue's (STORY: a needed fact goes in the clue), and the why says it is your team's setup (D163:
    // other teams' policies may start every stack). Same ask, choices and answer: the id stays
    { id: "C1.11", level: 3, cat: "Runs and confirming",
      ctxKey: ["environments/__DECK_ENV_DEV__/", "environments/prod/", "scripts/check_config.py"], // (D146) the words the lines turn on, in sight at 390x690
      lead: "Say a teammate improves the config check's error message, so their merge into the __DECK_REPO_CONFIG_TITLE__ changes only `scripts/check_config.py`.",
      // (D172) "watches" said in the source line: a cold reader took a tracked run as started by any merge
      src: "the folder each stack watches for changes, and the merge's file (an illustration)",
      ctx: ["__DECK_ENV_DEV__'s stacks     environments/__DECK_ENV_DEV__/", "UAT's stacks     environments/uat/", "prod's stacks    environments/prod/", "the merge        scripts/check_config.py"],
      q: "Which stacks start a tracked run from this merge?", options: ["Every stack", "Only __DECK_ENV_DEV__'s stacks", "None of them"], answer: 2,
      why: "In your team's setup, a stack starts a run only when a merge changes a file in its folder. The script is in no stack's folder, so no run starts.", clue: "A stack starts a run when a merge changes a file in the folder it watches. Is the script in one?", term: "stack", replay: ["path.11"] },
    // (D107) in C1.6's place (what state is for: recall): what the record and the file decide together.
    // example/runbook-repo/stack-types/databricks-service/main.tf: "taking one out removes that warehouse"
    // (D111) the file once the entry is gone: example/before/config-repo/environments/dev/
    // platform-team/warehouses.yml, lines 3 to 6
    // (D171) the owner, at this card in version 57: "the wording here is weird". The definition sat between commas
    // ("state, Terraform's record of what it made, lists it"): the plain words come first now, then the term; the
    // delete has a cause, said as a what-if (the story keeps the warehouse); and each choice says what happens to
    // what ("2 to destroy, permission too" was a count and a noun). The ask, the meanings and their places are as
    // they were (nothing, a destroy, a stop), so a stored pick means the same: the id stays
    { id: "C1.9", level: 3, cat: "Reading a plan",
      ctxKey: ["shared:", "auto_stop_mins: 10"], // (D146) the words the lines turn on, in sight at 390x690
      lead: "Say the data science team no longer needs its warehouse, so you delete its entry and merge. Terraform's record of what it made, called state, still lists the warehouse.",
      src: "__DECK_ENV_DEV__'s warehouses file · after your delete",
      ctx: ["warehouses:", "  shared:", "    cluster_size: 2X-Small", "    auto_stop_mins: 10"],
      q: "What would the next plan do to `dev-data-science`?", options: ["Nothing: state keeps it", "Destroy the warehouse", "Stop it, but keep it"], answer: 1,
      // (D166) the two destroys named: the warehouse and its permission, who may use it (plan-remove 8 and 21)
      why: "The record says Terraform made `dev-data-science`, and the file no longer asks for it, so the plan destroys the warehouse and the list of who may use it.", clue: "The record lists `dev-data-science`; the file no longer does. Which one wins?", term: "state", replay: ["path.13", "path.15"] },
    // (D98) Hard mode: the situations a platform team really meets, where the wrong move is plausible
    // and costly. A spot question shows the real lines (a plan, a log, a file): tap the one that answers.
    // Lines marked "an illustration" in src are written in Terraform's and Spacelift's own format, not
    // captured. Chapter 1's (job.0's card):
    // (D107) in H2's place, which gave its answer away twice (its source line named uat's stack, and a
    // second line, the stack's name, was also right): a line from another environment than yours
    // (D115) a warehouse's address starts `module.workspace.` now: the module repo's code makes it.
    // Whole, the # line is 85 characters (a line is 72 at most, and a phone would lose the name off its
    // edge), so the type in its middle gives way to "…": the start, which the why explains in one
    // clause, and the name both stand on a phone's screen. That every check passed is in the situation
    // (it was the why's second sentence). The line is still the first, so a stored pick means the same
    { id: "H16", level: 3, hard: true, spot: true, cat: "How it connects", src: "Plan after merge · example",
      key: ["uat-data-science", "+ resource", "+ auto_stop_mins", "+ cluster_size", "2 to add"], // (D146) the words each line turns on, in sight at 390x690
      // (D171) who asked for prod, said as a what-if: on chapter 2's card "You meant to add the warehouse in prod" came from nowhere
      lead: "You need a warehouse in prod. You copied the `data-science` entry and merged the change.",
      q: "Which line shows the target environment?",
      options: ["  # module.workspace.…team[\"uat-data-science\"] will be created", "  + resource \"databricks_sql_endpoint\" \"team\" {", "      + auto_stop_mins            = 10", "      + cluster_size              = \"2X-Small\"", "Plan: 2 to add, 0 to change, 0 to destroy."], answer: 0,
      clue: "A # line names the warehouse. Which environment starts its name?", term: "environment",
      // (D145) "this plan", "the # line": a # line names whatever the plan would add, change or destroy
      // (H1's names an access list, H4's the workspace), so the why says what this one names, no rule
      why: "In this plan, the # line names the warehouse: `module.workspace.` says the __DECK_REPO_MODULE_TITLE__'s code makes it. The name `uat-data-science` says the entry is in UAT's folder.", replay: ["path.4", "path.13"] },
    // (D99) a team added in UAT without its setup: the config check passes (it checks key names only),
    // the plan fails. Captured: Terraform 1.17.1 on the example's config.tf, a uat folder whose
    // data-science-team has warehouses.yml but no team.yml (design/ROUND8.md D99)
    // (D111) five lines: the capture's empty second line is left out (a question shows five at most)
    // (D112) "shortened": the capture's rule line (├───) is left out too, and its last line stands in
    // two, so the one word the question turns on, platform-team, is on a phone's screen (it lay off
    // its edge, and off a desktop card's). No word is changed. The situation says what the error's
    // last line is; each choice says what that file or code is (team.yml was only a name)
    // (D145) no copy from __DECK_ENV_DEV__: there the `data-science` entry sits in platform-team's
    // warehouses.yml (C1.8's path), so no data science team folder or team.yml exists to copy. The
    // learner makes the folder in UAT, as the capture's uat folder has it. The first choice's second line
    // says where team.yml sits, not what it does (that echoed the situation's "the teams the code knows")
    { id: "H12", level: 3, hard: true, cat: "Where a change goes", src: "proposed run · UAT's service stack · captured, shortened",
      ctxKey: ["Invalid index", "local.team_names[dirname(f)]", "\"platform-team\""], // (D146) the words the lines turn on, in sight at 390x690
      // (D171) who asked for UAT, said as a what-if
      // ("with the teams the code knows" gave way, to keep the lead to 170: the clue says the last line names teams)
      // (D172) what the error's last lines are: none of config.tf, locals or `team_names` is taught by job.0
      lead: "Say the data scientist wants the warehouse in UAT: you add a data science folder with a `warehouses.yml`. The config check passes; the plan's error names the known teams:",
      ctx: ["Error: Invalid index", "  on config.tf line 36, in locals:", "  36:         team           = local.team_names[dirname(f)]", "    │ local.team_names is object with", "    │   1 attribute \"platform-team\""],
      q: "What does UAT's folder lack?",
      options: ["A team.yml for data science", "A key in warehouses.yml", "UAT's own runbook code"], answer: 0,
      // (D146) what team.yml is, as the example's own file says ("A registered team."): the main path never
      // shows one, so "a team's other file" left the learner to guess what it does
      sub: ["registers the team, beside warehouses.yml", "a line the entry should have had", "code that only UAT would run"],
      clue: "Read the error's last line. Which team is not in it?", term: "environment",
      why: "A team with warehouses needs two files in its folder, team.yml and warehouses.yml. UAT's folder has a team.yml only for platform-team: add a team.yml for data science.", replay: ["path.3"] },
    // (D109) what the config check reads, and what it cannot: an entry with a wrong value and a misspelt
    // key. Run on the example (FACTS-R8 section 13): the check prints only "unknown key 'auto_stop_min'
    // (no layer reads it; typo?)" and that the required key is missing; `size: Tiny` alone passes it,
    // and the plan stops on the code's rule ("Each warehouse's size must be one of: ...")
    // (D110) four lines, not three: the file's own first key stands above the entry, so the clue (it
    // comes after two misses in Hard) still leaves a choice; with three lines it came when one was
    // left. H26 had not shipped (it is in no exported copy), so its lines could change under the same id
    // (D111) its lead is back, as the situation: who wrote the entry, and which two things are wrong
    // in it. What the check reads is left to the learner (and to the clue)
    { id: "H26", level: 2, hard: true, spot: true, cat: "Which check catches it", src: "__DECK_ENV_DEV__'s warehouses file · a copy of shared (an illustration)",
      key: ["warehouses:", "marketing:", "cluster_size: Tiny", "auto_stop_min: 10"], // (D146) the words each line turns on, in sight at 390x690
      lead: "The marketing team asked for a warehouse, so a teammate copied `shared` and got two lines wrong. The keys are `cluster_size` and `auto_stop_mins`; `Tiny` is no real size.", // (D171) who asked
      q: "Tap the slip that the config check refuses.",
      options: ["warehouses:", "  marketing:", "    cluster_size: Tiny", "    auto_stop_min: 10"], answer: 3,
      clue: "The check reads names, not values. Which name is wrong?", term: "config check",
      // (D167) path.3 shows the runbook's own check of sizes, validations.tf, which meets `Tiny` first (plan-refused-size)
      why: "The config check reads key names only, and no code reads `auto_stop_min`, with no s. `Tiny` passes it; the runbook's `validations.tf` refuses it when the plan runs.", replay: ["path.7", "path.8"] },
    // (D162) H35, in H1's place. H1 put an access list on a warehouse in dev's config files, which the
    // example has never had (module-repo/CHANGELOG.md: "Permissions on a warehouse: none are set yet"). The
    // one permission it has is the compute policy's (module-repo/policy.tf 18-25: `CAN_USE` for
    // `var.user_group`, dev's `dbx-dev-users`), and the provider's databricks_permissions owns the policy's
    // whole access: "changes made outside of Terraform will be reset". So the same lesson, a plan with
    // nothing destroyed that still takes access away, on what the example has: a group given the policy in
    // the UI. The lines are Terraform's own form, checked by an offline probe with the provider 1.141.0 and
    // a mocked provider (FACTS-R8 22.4); the address is the module's, shortened before its type
    // (D165) the example now has the warehouse's own permission: the module's warehouses file declares
    // databricks_permissions.warehouse_users beside each warehouse (example/module-repo/warehouses.tf 25-37,
    // `CAN_USE` for `var.user_group`), so H1's and H34's premise (an access list on a warehouse) is real again.
    // This question is unchanged; which one the card asks is the next chunk's (REAL-SHAPE-HANDOVER.md)
    { id: "H35", level: 3, hard: true, spot: true, cat: "Reading a plan", src: "plan · __DECK_ENV_DEV__'s service stack: - is taken away (an illustration)",
      key: ["policy_users will be updated in-place", "- access_control {", "\"finance\" -> null", "\"CAN_USE\" -> null", "0 to destroy"], // (D146) the words each line turns on, in sight at 390x690
      // (D171) the situation said `finance` was given it in the UI, so the line could be tapped unread: it says the
      // event (a change you did not make, in a run) and what `dbx-dev-users` is, and the why keeps "given in the UI".
      // Said as a what-if: week one's run planned only "2 to add" (path.6). The ask is one question
      // (D172) the kind before the name, no definition between commas; the why says who gave `finance` its use
      lead: "Say a plan shows a change you didn't make to the compute policy `dev-single-node`, which limits clusters. The __DECK_REPO_MODULE_TITLE__'s code lets one group use it: `dbx-dev-users`.",
      q: "Tap the line that names who loses access.",
      options: ["  # …databricks_permissions.policy_users will be updated in-place", "      - access_control {", "          - group_name       = \"finance\" -> null", "          - permission_level = \"CAN_USE\" -> null", "Plan: 0 to add, 1 to change, 0 to destroy."], answer: 2,
      clue: "A `-` takes something away. Which line names a group?", term: "plan",
      why: "The __DECK_REPO_MODULE_TITLE__'s code gives the policy to `dbx-dev-users` alone, so the apply removes `finance`'s access, given by a click. Ask who gave it and why before a Confirm.", replay: ["path.13", "path.15"] },
    // (D107) in H14's place (catalog rights: never taught): who confirms a waiting run
    // (D112) the entry, the file and the warehouse by name ("an entry for a new warehouse")
    { id: "H17", level: 2, hard: true, cat: "Runs and confirming",
      // (D171) who it is for, said as a what-if: on chapter 2's card a `marketing` merge of yours came from nowhere
      lead: "Say you merge a `marketing` entry for the marketing team into __DECK_ENV_DEV__'s warehouses file. An hour later, `dev-marketing` does not exist; your merge's run says Unconfirmed.",
      q: "What is your next move?", options: ["Trigger a new run", "Confirm it yourself", "Ask a teammate to confirm"], answer: 2,
      clue: "On your first entry, who pressed Confirm on your run?", term: "Confirm and Discard",
      why: "The run planned and waits for a Confirm; by team practice a teammate confirms, not the author. A new run would only queue behind it.", replay: ["path.13", "path.14"] },
    // (D104) Terraform writes a lock's holder as user@host, and Spacelift queues its own runs, so the
    // holder is a teammate's run from their own computer; the stem no longer repeats the "Who:" line's word
    // (D112) nor does the ask (D111's "names who holds the lock" did): it asks where the holder ran
    // Terraform, which is read off the line (a.teammate@their-computer), not matched to its label
    { id: "H3", level: 3, hard: true, spot: true, cat: "Runs and confirming", src: "run log · __DECK_ENV_DEV__'s service stack (an illustration)",
      key: ["Error acquiring the state lock", "Lock Info:", "OperationTypeApply", "a.teammate@their-computer", "2026-11-24 16:42:07"], // (D146) the words each line turns on, in sight at 390x690
      // (D171) why you started it, said as a what-if; "State, Terraform's record, is locked" wedged its definition (STORY rule 7)
      lead: "Say you press Trigger on __DECK_ENV_DEV__'s service stack to see your entry's plan again, and the plan stops at once. State is locked: one run at a time may write it.",
      q: "Tap the line that shows where the lock's holder ran Terraform.",
      options: ["Error: Error acquiring the state lock", "Lock Info:", "  Operation: OperationTypeApply", "  Who:       a.teammate@their-computer", "  Created:   2026-11-24 16:42:07 +0000 UTC"], answer: 3,
      clue: "You can't free a lock you don't hold. Who does?", term: "state",
      why: "A teammate ran Terraform on their own computer, outside the stack, and holds the lock. Ask them; never force it open while it may be writing, or the record can break.", replay: ["path.15", "path.14"] },
    // ---- chapter 2's, on job.14 (a story step: its own sheet, after the picture): find the setting,
    // place the code, test it, what tests can't tell, the entry, the proof ----
    // (D135) its second choice is the code that sets a warehouse's settings today: the module repo's
    // (warehouses.tf; job.3, which it replays, says "The module repo's code already names the
    // resource"). It named the runbook code, which reads an entry's keys and sets no setting. Same
    // place, same meaning (today's code), so a stored pick means the same
    { id: "F3", level: 1, cat: "Finding a setting",
      lead: "A team asks for a warehouse setting that today's code has never used. Before you write any code, you check that Terraform can set it at all.",
      q: "Where do you check that Terraform can set it?", options: ["The provider's page", "Today's module code", "Databricks' own UI"], answer: 0,
      sub: ["Terraform's plugin for Databricks, its docs", "the settings your warehouses use today", "what a person can set with clicks"],
      why: "The provider's Registry page lists every setting Terraform can make at your runs' version. Today's code shows only what it sets; the UI shows what clicks can set.", clue: "The provider is the plugin that talks to Databricks. Who lists its settings?", term: "provider", replay: ["job.3", "job.4"] },
    // (D162) H5's case, promoted to Normal (a new case, level 3: maintain). The runbook code allows the
    // provider `>= 1.70, < 2.0` and commits no lock file (example/runbook-repo/stack-types/
    // databricks-service/versions.tf 4-9; no .terraform.lock.hcl), so each run takes the newest version in
    // that range (HashiCorp, "Dependency Lock File"); a provider whose new version gives an unset, optional
    // setting a new default plans that change on every warehouse (job.4: a setting you don't write takes
    // its default). Normal is told the cause in the situation and asked the safe move; Hard's H5 asks the
    // cause, with less said. dev's two warehouses by chapter 2's end, so 2 change (an illustration)
    { id: "C2.12", level: 3, cat: "Reading a plan",
      ctxKey: ["\"dev-data-science\"] will be updated", "\"dev-shared\"] will be updated", "2 to change"], // (D146) the words the lines turn on, in sight at 390x690
      // (D174) the fact the answer turns on: the code leaves some settings to the provider's defaults; and the first choice
      // names the version too, so the right one is not the only one that does (same places, same meanings: the id stays)
      lead: "A new provider version came out, and with no lock file each run takes the newest. Your code leaves some settings to its defaults, and __DECK_ENV_DEV__'s next plan says:",
      src: "plan · __DECK_ENV_DEV__'s service stack (an illustration)",
      ctx: ["# team[\"dev-data-science\"] will be updated in-place", "# team[\"dev-shared\"] will be updated in-place", "Plan: 0 to add, 2 to change, 0 to destroy."],
      q: "What do you do before anyone confirms?", options: ["Confirm: the version is safe", "See what the version changed", "Discard it and run it again"], answer: 1,
      why: "A newer provider can change a setting's default on every warehouse, so read its CHANGELOG first. A committed lock file keeps one version until you update it.", clue: "Nothing of yours changed. What does each run take afresh?", term: "provider", replay: ["job.3", "job.4"] },
    // (D107) in F1's place: what passing tests cannot tell you, and the one check that can
    // (D111) the run's own lines (D115: the module repo's run, content/captured-r8/
    // test-module-pass-1.1.0.txt, lines 11 to 13 and its count line, 17)
    // (D112) without their two spaces of indent (a phone showed no line's "pass"); the rule is said in
    // the situation, and the choice says "asking 5 is refused", not "your rule"
    { id: "C2.8", level: 1, cat: "Which check catches it",
      ctxKey: ["defaults_to_one\"... pass", "passes_through\"... pass", "above_four_is_refused\"... pass", "8 passed, 0 failed"], // (D146) the words the lines turn on, in sight at 390x690
      // (D116) where the run was: the module repo ("your branch" names the runbook repo's branch
      // everywhere else, in this card's why too; the runbook branch's own run prints 5 passed)
      // (D145) the situation no longer says "on a stand-in, never on a real warehouse": that was the
      // answer in other words. It says the count's parts (job.6's "your 3 tests, 4 old ones"), so the
      // three lines and "7 passed" agree; the lines are the capture's, "shortened" (its other four runs
      // are left out). The clue asks where tests run, not which choice is no test's name
      lead: "You ran `terraform test` in the __DECK_REPO_MODULE_TITLE__ on its `max_clusters` code, with the rule of 1 to 4: your 3 tests and 5 older ones all passed.",
      src: "terraform test · the __DECK_REPO_MODULE_TITLE__ · captured, shortened",
      ctx: ["run \"max_clusters_defaults_to_one\"... pass", "run \"max_clusters_passes_through\"... pass", "run \"max_clusters_above_four_is_refused\"... pass", "Success! 8 passed, 0 failed."],
      // (D171) the third choice with its subject ("If no `max_clusters` gets 1" left the reader to guess what had none);
      // the same test, in the same place
      q: "What can these passing tests not tell you?", options: ["If asking for 5 is refused", "What changes in Databricks", "If the default is 1"], answer: 1,
      why: "These tests run the module's code on a stand-in, so they prove its rules but touch no real warehouse. Only your branch's plan shows what real warehouses would change.", clue: "Where do tests run: on real warehouses, or on a stand-in?", term: "the safety net", replay: ["job.6", "job.11"] },
    // (D117) NEW, in C2.7's place (which stack's code a storage setting belongs in: the step that taught
    // it, job.2, now follows the entry through the three repos). What a release changes: nothing, until
    // the runbook code asks for its version (content/captured-r8/plan-after-module-release.txt: main's
    // code at v0.2.1, the tag v0.3.0 released, "No changes"). The lines: example/before/runbook-repo/
    // stack-types/databricks-service/main.tf lines 134 and 135, the address before "?ref=" shortened
    // (D165) the module comes from the registry by a range now: main.tf lines 129 to 131, the source's
    // address shortened. Every stack's next run takes 1.1.0 (content/captured-r8/init-after-module-release.txt)
    // and plans No changes (plan-after-module-release.txt): the same answer, for the reason the why says
    // (D169) C2.15, in C2.10's place: the value of a release (the owner, 2026-12-05: "They're new devs; they
    // probably don't know the value of the changelog or tagging"). C2.10 asked back job.9's caption (a release in
    // range changes no warehouse: level 1). A new case (level 3): a teammate takes the module from its repo's main
    // branch to skip releasing. A Git source pins with `?ref=` and takes no `version` (HashiCorp, "Module Sources":
    // the `git::` prefix and `?ref=`; `version` is for registry sources only, FACTS-R8 23.1), and each Spacelift run
    // starts from nothing and fetches its modules again, so each run takes the branch as it is then: an unreleased,
    // unnumbered change, a breaking one too (CHANGELOG.md 3-8: a major release is what `~> 1.0` keeps out), reaches
    // every team's stacks (the runbook code is shared: example/teams/sales), with no CHANGELOG line to judge it by and
    // no version to ask for again (main.tf 128: "Rolling back: ask for the exact version that worked"). The lines:
    // main.tf 129-131 as they are (the source's address shortened), and their branch's line (an illustration; its
    // address shortened too, so the line stays one row on a 390px phone and `?ref=main` is read whole)
    { id: "C2.15", level: 3, cat: "How it connects",
      ctxKey: ["~> 1.0", "?ref=__DECK_BRANCH__"], // (D146) the words the lines turn on, in sight at 390x690
      // (D174) the ask is about a later change, so the answer is not the situation said again ("takes the module straight
      // from main", then "Whatever main holds then"); the choices keep their places and meanings (as now / nothing / main's
      // code), so a stored pick means the same and the id stays
      lead: "To skip releases, a teammate's runbook code takes the __DECK_REPO_MODULE_TITLE__'s `__DECK_BRANCH__` at each run. A month later, code that breaks warehouses is merged into that `__DECK_BRANCH__`.",
      src: "their branch's runbook code · main.tf (an illustration)",
      ctx: ["  module \"workspace\" {", "-   source  = \"spacelift.io/…/databricks\"", "-   version = \"~> 1.0\"", "+   source  = \"git::…?ref=__DECK_BRANCH__\""],
      q: "What do the stacks take at their next run?", options: ["Last month's code, as before", "Nothing until a new release", "The breaking code, as merged"], answer: 2,
      why: "Whatever was merged last, a breaking change too, reaches every team's stacks at their next run, with no number or CHANGELOG to judge it by and no version to go back to.",
      clue: "A release never changes once it is published. Does a branch?", term: "release", replay: ["job.8", "job.9"] }, // (D173) job.8: why numbered versions
    // (D162) C2.14, in C2.11's place. C2.11 asked back job.11's own point (why your branch's plan says No
    // changes: the default, 1). The same habit, a default that changes nothing, in a case the deck never
    // shows (a new case, level 3: enhance): a teammate's option read with no `try`. Terraform then needs the
    // key in every entry, and one without it stops the plan with "Unsupported attribute ... This object does
    // not have an attribute named" (config.tf's own header says so of a required key; checked offline,
    // FACTS-R8 22.3), in every environment once merged, since all run this code. `min_clusters`: the module
    // fixes `min_num_clusters = 1` (module-repo/warehouses.tf 9), so 1 is the default that changes nothing.
    // The lines: config.tf line 35 as it is, and the teammate's line under it (an illustration)
    // (D163) the situation says what `try` does, as H22 does: Normal never said it in words
    { id: "C2.14", level: 3, cat: "Before you merge",
      ctxKey: ["try(w.max_clusters, 1)", "= w.min_clusters"], // (D146) the words the lines turn on, in sight at 390x690
      // (D171) why the teammate reads it; the lines show where, with no `try` (the lead pointed at the faulty line)
      // (D172) the fact that decides it, on the card: the codex's "default" led a cold reader to the module's or the
      // provider's default; a line with no `try` gets no value to fall back on
      lead: "A team wants 2 clusters running, so a teammate's branch reads `min_clusters`, which no entry has yet. With no `try` around it, a line needs every entry to have its key.",
      src: "their branch's runbook code · config.tf (an illustration)",
      ctx: ["max_clusters   = try(w.max_clusters, 1)", "min_clusters   = w.min_clusters"],
      q: "What will their branch's plan on __DECK_ENV_DEV__'s stack do?", options: ["It stops with an error", "Each warehouse gets 1", "It plans no changes"], answer: 0,
      why: "With no `try`, every entry must have the key, so an entry without `min_clusters` stops the plan, in every environment once merged. Write `try(w.min_clusters, 1)`.", clue: "With no `try`, what can Terraform give an entry that has no `min_clusters`?", term: "default", replay: ["job.10", "job.11"] },
    // (D107) in C2.1's place: which check catches a misspelt key (example/config-repo/scripts/check_config.py:
    // "unknown key ... (no layer reads it; typo?)"), and what would happen without it
    // (D111) the entry with the slip (an illustration: the example's entry with one more line); each
    // check named with what it looks at, in the safety net's words
    // (D112) the slip is yours, as the entry is in the story (job.13), so the Confirm is a teammate's,
    // as the deck teaches (the author never confirms); the tests are named by the option, not "your
    // option's"; Confirm's second line no longer repeats the ask's "reads ... first"
    { id: "C2.9", level: 2, cat: "Which check catches it",
      ctxKey: ["max_cluster: 3"], // (D146) the words the lines turn on, in sight at 390x690
      lead: "The module accepts `max_clusters` and the runbook code reads it. You then add it to the `data-science` entry, misspell the key, and open a pull request.",
      src: "__DECK_ENV_DEV__'s warehouses file · your entry (an illustration)",
      ctx: ["  data-science:", "    cluster_size: 2X-Small", "    auto_stop_mins: 10", "    max_cluster: 3"],
      q: "Which check reads this file first?", options: ["The `max_clusters` tests", "A teammate's Confirm", "The config check"], answer: 2,
      sub: ["run the code on a stand-in", "a person reads the plan before it applies", "reads each key in the YAML files"],
      why: "No code reads `max_cluster`, so the config check fails the pull request. Tests check code, not entries; without the check, the runbook code would skip the key silently.", clue: "The slip is in a config file, not in code. What checks those?", term: "config check", replay: ["path.7", "job.1"] },
    // (D145) the situation says why Finished proves nothing about the 3: a run whose plan said `No
    // changes` (H29's lost setting, or a version not moved) says Finished too (Spacelift: a no-op run
    // moves to Finished). "A teammate confirmed the plan" is gone: a confirmed plan had changes, which
    // made the run's status look like proof
    { id: "C2.3", level: 1, cat: "Which check catches it",
      // (D171) the second sentence ruled "The run's Finished status" out before the ask: it is the clue's now, and the
      // situation says who the change is for
      lead: "For the data scientist, you added `max_clusters: 3` to __DECK_ENV_DEV__'s `data-science` entry and merged it. Its tracked run says Finished.",
      q: "Which of these proves the change reached Databricks?", options: ["The warehouse's own page", "The run's Finished status", "The merged pull request"], answer: 0,
      sub: ["Databricks: what the warehouse has now", "Spacelift: Terraform reported no error", "GitHub: the file change was accepted"],
      why: "The warehouse's own page shows what Databricks has now: Scaling, max 3. A merge or a finished run can't show what Databricks has.", clue: "A run whose plan said `No changes` says Finished too. Where would you see what the warehouse has right now?", term: "the safety net", replay: ["job.13", "job.14"] },
    // chapter 2's Hard:
    // (D104) the forced replace is on the workspace: the lines of content/captured-r8/sample-foundation-plan-replace.txt
    // (D115) the foundation stack's own code makes the workspace, so its address has no module in front
    // (D145) a pull request's plan is a proposed run's, which only plans: nothing waits to be discarded,
    // so the why says not to merge it
    // (D146) the owner, at this card in version 50 on a phone: "Why does this mean the whole workspace is
    // replaced? Isn't this ~ a symbol for in place change?" The answer line was cut at
    // "~ infrastructure_encryption_enab…" (its "# forces replacement" never in sight), the source line
    // said "~ is changed", and nothing on the main path taught `-/+` or that a setting's line has a mark of
    // its own. Now every line goes on under its start where it is too wide (33-check.js), the situation says
    // what `-/+` does (the card cannot show it), the source line no longer glosses `~`, the codex page
    // "Reading a plan's symbols" (Deck.planSymbols: planted at path.6, its `-/+` rows lit at job.13) is the
    // term, and the why says the two marks apart and what a deleted workspace takes with it (Microsoft's
    // "Delete a workspace": irreversible; back up notebooks and job configurations; Unity Catalog's workspace
    // catalog is kept, so the why names no data). The four lines and the answer are the same: the id stays
    // (D147) the setting's line indented as Terraform prints it (six spaces, under `-/+ resource`), so the
    // card shows that it sits inside the resource, the two levels the owner asked about (the build measures
    // a line without its indent). The clue names the two lines that say what happens, so "which line" can
    // only be the third: "Two lines say the workspace is replaced. Which one ..." led to `-/+` once lines 1
    // and 4 were missed. Same lines, same order, same answer: the id stays
    { id: "H4", level: 3, hard: true, spot: true, cat: "Reading a plan", src: "their branch's plan · __DECK_ENV_DEV__'s foundation stack (an illustration)",
      key: ["must be replaced", "-/+ resource", "# forces replacement", "1 to destroy"], // (D146) the words each line turns on, in sight at 390x690
      // (D171) why the teammate turns it off, and what infrastructure encryption is, in plain words before the term (as
      // C3.11 says it); "Its plan would destroy and remake the workspace" gave way: the ask and three of the lines say it
      // (D172) whose code: the foundation stack's own ("their runbook branch" clashed with the codex's "code of its own"),
      // and `env.yml`, never explained, gives way to what the branch does
      lead: "A teammate thinks __DECK_ENV_DEV__ needs no second layer of encryption, called infrastructure encryption. Their branch of the foundation stack's code turns it off in __DECK_ENV_DEV__.",
      q: "Tap the line that says why the whole workspace is replaced.",
      options: ["  # azurerm_databricks_workspace.this must be replaced", "-/+ resource \"azurerm_databricks_workspace\" \"this\" {", "      ~ infrastructure_encryption_enabled = true -> false # forces replacement", "Plan: 1 to add, 0 to change, 1 to destroy."], answer: 2,
      clue: "`must be replaced` and `-/+` say what happens to the workspace. Which line says why?", term: "reading a plan's symbols",
      why: "A setting's `~` says only that its value changes; `# forces replacement` says why the workspace is `-/+`. Don't merge: its notebooks and jobs would go for good.", replay: ["path.13", "job.13"] },
    // (D111) the plan's summary line stands on the card (an illustration); the why says "what the
    // version changed", not "changelog", a word the main story never uses
    // (D112) the situation rules the UI out itself (the clue did), and the right choice no longer is
    // the only one that repeats "provider"
    // (D148) a provider version moves with no file changed: the runbook code allows `>= 1.70, < 2.0` and commits
    // no lock file, so each run takes the newest (HashiCorp, the dependency lock file page). Nobody raises it
    { id: "H5", level: 3, hard: true, cat: "Reading a plan",
      ctxKey: ["2 to change"], // (D146) the words the lines turn on, in sight at 390x690
      // (D145) where the version was raised, so "no file changed" is no longer false (the runbook code's
      // versions.tf is a file): no entry changed. The UI choice says a click, a word the card needs not teach
      // (D171) "One came out" left the reader to work out what "one" was, and the definition sat between commas: the
      // event first, the rule (each run takes the newest) in the clue. Dev has two warehouses by chapter 2's end
      // (`shared` and `data-science`), not 3, as C2.12 counts them. Same ask and answer: the id stays
      // (D174) the fact that ties the new version to a default (the code leaves some settings to the provider's)
      // (the review's "state reads as before" did not fit the 170 characters a situation has)
      lead: "Last night, a new provider version came out; your code leaves some settings to its defaults. Nobody changed a file or a warehouse, yet __DECK_ENV_DEV__'s next plan isn't empty.",
      src: "plan · __DECK_ENV_DEV__'s service stack (an illustration)",
      ctx: ["Plan: 0 to add, 2 to change, 0 to destroy."],
      q: "Why do 2 warehouses change?", options: ["A setting got a new default", "A click in Databricks", "The state file broke"], answer: 0,
      clue: "Each run takes the newest provider its code allows. What can a new version bring with it?", term: "provider",
      why: "A newer provider can change the default of a setting your code doesn't set. Read what the version changed, then the plan; to keep the old value, set it in the code.", replay: ["job.3", "job.4"] },
    // (D104) Terraform's own words for a test that expected a failure and got none; the run names are
    // those of example/module-repo/tests/warehouses.tftest.hcl (D115: the rule's tests are the module's)
    // (D116) in the module repo, where the rule and its tests are (it said "on your branch")
    // (D171) eight tests, as C2.8 counts them (your 3 and 5 older ones), so one failed leaves 7 passed (it said 6, and
    // the comment seven); "shortened", since the other five runs are not shown; and why the rule was changed
    { id: "H6", level: 3, hard: true, spot: true, cat: "Which check catches it", src: "terraform test · the __DECK_REPO_MODULE_TITLE__ (an illustration, shortened)",
      key: ["defaults_to_one\"... pass", "passes_through\"... pass", "above_four_is_refused\"... fail", "Missing expected failure", "7 passed, 1 failed"], // (D146) the words each line turns on, in sight at 390x690
      // (D172) a cause that can fail the test: a new message alone leaves the condition refusing 5, so the test would pass
      lead: "You reword the rule for `max_clusters` and slip up in its condition. The test `max_clusters_above_four_is_refused` feeds in 5 and expects an error.",
      q: "Tap the line that says why that test failed.",
      options: ["  run \"max_clusters_defaults_to_one\"... pass", "  run \"max_clusters_passes_through\"... pass", "  run \"max_clusters_above_four_is_refused\"... fail", "Error: Missing expected failure", "Failure! 7 passed, 1 failed."], answer: 3,
      clue: "One test's run failed. Which line says what it expected?", term: "test",
      why: "The test asked for a value above 4 to be refused, and nothing refused it: the slip in the rule's condition lets 5 through. Fix the rule, not the test.", replay: ["job.6"] },
    // (D107) in H13's place (provider trivia): a change whose reach is wider than it looks. A default
    // reaches every entry that leaves the option out, in every environment (the `~` line as
    // content/captured-r8/plan-max-clusters-3.txt prints it)
    // (D111) each # line names its warehouse by the end of its address, at the left edge (as H10's and
    // H20's): whole, it was 77 characters, the warehouse's name off a phone's edge. The other plan
    // lines a card shows to read (F4, C3.1, C3.5, F11) are written the same way
    { id: "H18", level: 3, hard: true, cat: "How it connects", src: "your branch's plan · __DECK_ENV_DEV__'s service stack (an illustration)",
      ctxKey: ["\"dev-data-science\"] will be updated", "~ max_num_clusters = 1 -> 3", "\"dev-shared\"] will be updated in-place", "2 to change"], // (D146) the words the lines turn on, in sight at 390x690
      // (D171) said as a what-if: in the story your default was 1 and your branch's plan said No changes. "The module's
      // rule allows 1 to 4" only set up a choice, and the ask said the situation again; H5, on the same sheet, asks
      // "Why do 2 warehouses change?", so this one names what the lines show
      lead: "Say it went another way: no entry asks for `max_clusters` yet, and your runbook branch's plan on __DECK_ENV_DEV__'s service stack says:",
      ctx: ["# team[\"dev-data-science\"] will be updated in-place", "    ~ max_num_clusters = 1 -> 3", "# team[\"dev-shared\"] will be updated in-place", "    ~ max_num_clusters = 1 -> 3", "Plan: 0 to add, 2 to change, 0 to destroy."],
      q: "Why do both warehouses go from 1 to 3?",
      options: ["Someone used the UI", "Your default isn't 1", "The module allows up to 4"], answer: 1, // (D171) whose rule, now the lead no longer says it
      clue: "No entry sets `max_clusters`. So what does each entry get?", term: "default",
      why: "An entry with no `max_clusters` gets the default, so a default of 3 raises every warehouse's maximum to 3, prod's too once merged. Discard, and set the default to 1.", replay: ["job.10", "job.11"] },
    // (D117) NEW, Hard: the setting that got lost (the owner's support pattern). The entry asks, the
    // config check passes, the runbook code reads the key, and the plan says No changes with no error:
    // (D165: now a range that leaves 1.1.0 out, "~> 1.0.0", content/captured-r8/plan-max-clusters-range.txt)
    // the runbook code still asks for the module at v0.2.1, which does not list max_clusters, so
    // Terraform drops the value (content/captured-r8/plan-max-clusters-lost.txt line 2 and
    // check-config-max-clusters-lost.txt). The lines are the setting's path: the entry's line, config.tf
    // line 35, main.tf line 135 (before; its address shortened), the plan's first line
    // (D118) H29, in H27's place: H27 said "Your runbook change merged", but in the story (job.10) your
    // runbook pull request moved the version, so the card contradicted the step it follows. It is a
    // what-if now, said as one; each line carries the place it is from (`from`: the entry, config.tf,
    // main.tf, the plan), and the clue asks what the runbook code must ask the module for (H27's named
    // "the line that picks the version", the one line with a version in it)
    { id: "H29", level: 3, hard: true, spot: true, cat: "How it connects", src: "the setting's path, from the entry to the plan · shortened",
      key: ["max_clusters: 3", "try(w.max_clusters, 1)", "~> 1.0.0", "No changes."], // (D146) the words each line turns on, in sight at 390x690
      lead: "Say it went another way: the module's `1.1.0` accepts `max_clusters`, the `data-science` entry asks for 3, the config check passes, yet the plan says `No changes`.",
      q: "Tap the line where the setting was lost.",
      options: ["    max_clusters: 3", "max_clusters   = try(w.max_clusters, 1)", "  version = \"~> 1.0.0\"", "No changes. Your infrastructure matches the configuration."], answer: 2,
      from: ["the entry", "runbook code · config.tf", "runbook code · main.tf", "the plan"],
      clue: "The entry asked for 3, and the runbook code read it. Which module versions does that code allow?", term: "range",
      // (D166) the contrast in words the deck teaches (the range's codex meaning says it too); "patches" was untaught
      // (D169) the pay-off of a CHANGELOG and a version line: they are where you look when a setting is lost
      // (example/module-repo/CHANGELOG.md 20-30: `max_clusters` is 1.1.0's)
      why: "The CHANGELOG says `1.1.0` added `max_clusters`, but `~> 1.0.0` takes only 1.0.x, so the run takes `1.0.0` and drops the 3 with no error. Ask for `~> 1.0`.", replay: ["job.8", "job.9"] }, // (D173) job.8 teaches the range, job.9 the release and its CHANGELOG
    // (D111) what the stack shows once the run has finished (an illustration, in Spacelift's words)
    { id: "H7", level: 2, hard: true, cat: "Before you merge",
      ctxKey: ["RUNBOOK_REF = add-max-clusters", "Finished · No changes"], // (D146) the words the lines turn on, in sight at 390x690
      lead: "To see your branch's plan you set `RUNBOOK_REF` to your branch on __DECK_ENV_DEV__'s service stack and pressed Trigger. The plan said `No changes`, the run finished, and you log off.",
      src: "Spacelift · __DECK_ENV_DEV__'s service stack (an illustration)",
      ctx: ["RUNBOOK_REF = add-max-clusters", "Tracked run · Finished · No changes"],
      q: "What did you forget to do?", options: ["Set RUNBOOK_REF back", "Confirm the run", "Close a pull request"], answer: 0, show: [1, 2, 0],
      clue: "Which branch will the stack's next run use?", term: "branch variable",
      why: "While `RUNBOOK_REF` names your branch, every later run on that stack uses your unmerged code, unchecked. Set it back to `__DECK_BRANCH__` the moment you're done.", replay: ["job.11"] },
    // ---- (D107) chapter 3's, on rename.2 (the last step of chapter 3: its own sheet, as job.14's): the
    // week on call, in its order: a teammate's lines, a failed run, the drift, the rename, an undo ----
    // (D111) the plan's # lines by the end of their addresses, and its summary (an illustration)
    // (D112) the ask no longer rules two choices out by its own words ("before anyone confirms" against
    // "Confirm"; "ignore"); the third choice is the same wrong move, the plan thrown away unread
    // (D140) `marketing`, as in C3.5, H17, H26 and H32: `reports` is the reports team's ticket, the week after the week
    // on call (45-ticket.js), so no question before it makes or renames that entry (same ids: same answers)
    { id: "F4", level: 2, cat: "Reading a plan",
      // (D171) who asked for `marketing`, and the teammate's merge as an event; "nobody has read" gave the answer
      // away (the clue asked it back). The tags' own line is in the lines (plan-tag-warehouse.txt 14, `~ tags {`)
      lead: "The marketing team asks for a warehouse, so you add the entry `marketing`; its plan waits for a Confirm. A teammate merged runbook tags this morning and started no run.",
      src: "your entry's plan · __DECK_ENV_DEV__'s service stack (an illustration)",
      ctxKey: ["\"dev-marketing\"] will be created", "\"dev-data-science\"] will be updated", "\"dev-shared\"] will be updated in-place", "2 to add, 2 to change"], // (D146) the words the lines turn on, in sight at 390x690
      ctx: ["# warehouse_users[\"dev-marketing\"] will be created", "# team[\"dev-marketing\"] will be created", "# team[\"dev-data-science\"] will be updated in-place", "# team[\"dev-shared\"] will be updated in-place", "Plan: 2 to add, 2 to change, 0 to destroy."],
      q: "What do you do with the waiting plan?", options: ["Confirm: they're only tags", "Ask that teammate to read it", "Discard it, start a new run"], answer: 1,
      why: "The two updated lines are the teammate's tags, merged and never run, so that teammate reads this plan before anyone confirms. A new run would plan the same lines again.", clue: "Whose merge made the two updated lines, and has that person read them in a plan?", term: "unexpected lines", replay: ["merge.1", "merge.2"] },
    // (D167) NEW, a new case (level 3): blast radius across teams, after F4 (Monday's runbook tags in your plan).
    // Many teams keep config repos of their own and share one runbook repo and the module (the owner's setup,
    // WORKPLACE.md); the example's second team, sales, has its own config repo and dev workspace with the entry
    // `forecast` (example/teams/sales), and Monday's tag change plans `dev-forecast` updated in place though nobody
    // touched that repo (content/captured-r8/plan-tag-warehouse-sales.txt)
    // (D168) both sides named: your config repo by an entry the learner wrote, the sales team's by its own; the choices
    // say whose repo (they said "your team's" and "both teams'", groups the card had not named), and the clue points
    // where the lead does not: the tag is code, in no entry. Its meanings and places are as they were, so the id stays.
    // The why asks the sales team to read its plan, as job.11's habit says (one branch's plan shows one stack)
    // (D171) the situation said "both repos' stacks run that code" and then asked it back (the owner's C1.11 pattern).
    // The evidence is in the lines now: each dev service stack's RUNBOOK_REF, the runbook branch it copies in (each
    // stack has its own, `__DECK_BRANCH__` unless someone sets it: admin-wrapper/stacks.tf, contexts.tf 77-84); the
    // learner reads both and applies it. And the tag merge's reason, cost reports, as merge.0 gives it
    { id: "C3.12", level: 3, cat: "How it connects",
      ctxKey: ["RUNBOOK_REF = __DECK_BRANCH__"], // (D146) the words the lines turn on, in sight at 390x690
      lead: "You merged runbook code that tags every warehouse, for cost reports. Your config repo has `data-science`; the sales team's own config repo has `forecast`.",
      src: "Spacelift · two __DECK_ENV_DEV__ service stacks' settings (an illustration)",
      ctx: ["__DECK_ENV_DEV__'s service stack · RUNBOOK_REF = __DECK_BRANCH__", "sales team's __DECK_ENV_DEV__ service stack · RUNBOOK_REF = __DECK_BRANCH__"],
      q: "Which config repos' warehouses can your merge change?", options: ["Both repos' warehouses", "Only your repo's", "Only the sales team's"], answer: 0,
      why: "Both repos' stacks copy in the same runbook code, so your merge reaches `dev-forecast` too: its blast radius. Ask the sales team to read its plan before such a merge.", clue: "The tag is in the runbook code, not in any entry. Which runbook branch does each stack copy in?", term: "blast radius", replay: ["job.11", "merge.0"] },
    // (D125) a failed run (merge.3, merge.4). C3.4 asked the learner to recall "read the log"; these
    // make them read one.
    // (D162) C3.9, in C3.6's place. C3.6 asked merge.3's own log again, line for line (merge.3's move taps
    // the same line), so it is retired; H3's case, a state lock, comes to Normal (a new case, level 3:
    // maintain), asked as the move a learner must make: never force a lock that may be writing. Terraform
    // prints a lock's holder as user@host and its operation (H3's lines, an illustration); Spacelift runs
    // one tracked run at a time on a stack, so the holder is someone's Terraform run from their own
    // computer. HashiCorp, "State: Locking": force-unlock exists, and unlocking while someone else holds
    // the lock "could cause multiple writers" (FACTS-R8 22.2). The lead says the lock can be forced, so the
    // wrong move is one a newcomer can see
    // (D163) the why says the apply went around the stack (path.5: Spacelift runs Terraform in one place)
    { id: "C3.9", level: 3, cat: "Runs and confirming",
      ctxKey: ["Error acquiring the state lock", "OperationTypeApply", "a.teammate@their-computer"], // (D146) the words the lines turn on, in sight at 390x690
      // (D171) why you started it, said as a what-if (Monday's run, merge.1, planned); "A lock can be forced open" only
      // set up the first choice
      lead: "Say you start a run on __DECK_ENV_DEV__'s service stack. Its plan stops at once: state is locked, so only one run at a time can write it.",
      src: "run log · __DECK_ENV_DEV__'s service stack (an illustration)",
      ctx: ["Error: Error acquiring the state lock", "Lock Info:", "  Operation: OperationTypeApply", "  Who:       a.teammate@their-computer"],
      q: "What is safe to do about the lock?", options: ["Force it open, then run", "Ask that teammate, and wait", "Trigger the run again now"], answer: 1,
      why: "A teammate's apply from their own computer is writing state, outside the stack. Ask them to finish, and wait: forced open mid-write, the record can break.", clue: "Read the Operation line. Is anything writing state right now?", term: "state", replay: ["path.15", "failed.0"] },
    // (D125) what an apply that fails leaves behind: the "Creation complete" line (C3.4's lines, an
    // illustration in Terraform's own format; a warehouse's name is unique in its workspace, FACTS-R8 14.3)
    { id: "C3.7", level: 3, cat: "Runs and confirming",
      ctxKey: ["Creation complete after 9s", "\"dev-b\"]: Creating...", "internal error"], // (D146) the words the lines turn on, in sight at 390x690
      // (D171) who asked for `dev-a` and `dev-b`, and what they are
      lead: "Two teams each asked for a warehouse, so a teammate's confirmed run on __DECK_ENV_DEV__'s service stack was making `dev-a` and `dev-b`. The run says Failed, and its log ends:",
      src: "the failed run's log · its last lines (an illustration)",
      ctx: ["team[\"dev-a\"]: Creation complete after 9s", "team[\"dev-b\"]: Creating...", "Error: cannot create the warehouse: internal error"],
      q: "Which warehouse did this run finish making?", options: ["Only `dev-a`", "Neither: the run failed", "Both of them"], answer: 0,
      why: "`dev-a` finished before the error, so it exists and is in Terraform's record: a failed run keeps what it finished. Check Databricks for `dev-b` before the next run.", clue: "Which line says that something finished?", term: "log", replay: ["failed.0", "failed.1"] },
    // (D111) the plan's lines in the form content/captured-r8/plan-hand-change-analytics.txt prints a
    // drifted setting (an illustration: there it is auto stop, here the size)
    { id: "C3.1", level: 2, cat: "Reading a plan",
      ctxKey: ["will be updated in-place", "\"Small\" -> \"2X-Small\"", "1 to change"], // (D146) the words the lines turn on, in sight at 390x690
      lead: "Say a month goes by and nobody changes __DECK_ENV_DEV__'s warehouses file: the `data-science` entry still says `cluster_size: 2X-Small`. Yet a new plan wants to change the warehouse.",
      src: "plan · __DECK_ENV_DEV__'s service stack (an illustration)",
      ctx: ["# team[\"dev-data-science\"] will be updated in-place", "    ~ cluster_size = \"Small\" -> \"2X-Small\"", "Plan: 0 to add, 1 to change, 0 to destroy."],
      q: "Why does the plan change the size back?", options: ["The record lost its size", "Someone changed it in the UI", "A newer Terraform version"], answer: 1,
      why: "The file still says 2X-Small, so someone changed the warehouse itself, usually in the UI. That's drift: the plan puts the file's value back.", clue: "What can change without a pull request: file, record or warehouse?", term: "drift", replay: ["manual.0", "manual.1"] },
    { id: "C3.2", level: 2, cat: "Where a change goes",
      // (D171) which team and why; "the team's file", a file the learner never met, is the entry (same choice, same place)
      // (D172) a what-if: in the week on call the team asked to stop sooner, and the file stayed at 10
      lead: "Say the data science team raises `dev-data-science`'s auto stop to 30 minutes in the UI, to keep it on between their queries. Their entry still says `auto_stop_mins: 10`.",
      q: "What makes the 30 minutes stay?", options: ["Write 30 in the entry", "Confirm the next plan", "Edit the stack's settings"], answer: 0, show: [1, 2, 0],
      why: "Terraform makes Databricks match the files, so the next plan would put 10 back. Write `auto_stop_mins: 30` in the `data-science` entry, and 30 stays.", clue: "The entry still has the old value. What will the next plan do?", term: "drift", replay: ["manual.1", "path.12"] },
    // (D162) C3.11, in C3.5's place. C3.5 asked rename.0's own case again (a renamed entry destroys its
    // warehouse), one of five items on it; rename.0 and F11 keep it. H4's case comes to Normal (a new case,
    // level 3: optimize): a change that would replace a resource for nothing, and the smaller change, none.
    // The lines are H4's (content/captured-r8/sample-foundation-plan-replace.txt, typed in Terraform's form):
    // the # line, the setting's line with `# forces replacement`, the summary. Normal is asked the move;
    // Hard's H4 asks which line says why. Microsoft: infrastructure encryption is chosen when a workspace is
    // made, and cannot be added later; a deleted workspace's notebooks and jobs go with it (D146)
    // (D163) the situation says both changes: at HEAD the foundation layer fixes the setting (config.tf 27), and
    // check_config.py refuses an env.yml key no layer reads; only a branch that makes it a key (example/gotchas/
    // encryption-off) plans this. H4 the same
    { id: "C3.11", level: 3, cat: "Reading a plan",
      ctxKey: ["must be replaced", "# forces replacement", "1 to destroy"], // (D146) the words the lines turn on, in sight at 390x690
      // (D171) why the teammate wants it off, and what it is in plain words (the setting's line names it)
      // (D172) whose code (the foundation stack's own) and where `env.yml` is: the setting is a key of dev's config folder
      lead: "A teammate thinks __DECK_ENV_DEV__ needs no second layer of encryption, so their branch of the foundation stack's code reads it from __DECK_ENV_DEV__'s config folder, where `env.yml` says false.",
      src: "their branch's plan · __DECK_ENV_DEV__'s foundation stack (an illustration)",
      ctx: ["# azurerm_databricks_workspace.this must be replaced", "~ infrastructure_encryption_enabled = true -> false # forces replacement", "Plan: 1 to add, 0 to change, 1 to destroy."],
      q: "What do you ask your teammate to do?", options: ["Merge it: one value changes", "Merge, then Discard the run", "Keep encryption as it is"], answer: 2,
      why: "The setting's line ends `# forces replacement`: it can't change on an existing workspace, so the apply deletes it with its notebooks and jobs. Keep encryption on.", clue: "Read the end of the setting's line. What happens to the workspace?", term: "reading a plan's symbols", replay: ["job.13", "path.13"] },
    // (D73) undoing an applied change: no undo button, a pull request that undoes it
    { id: "F6", level: 2, cat: "Runs and confirming",
      // (D172) a what-if after the week on call, which had the team ask to stop sooner
      lead: "Say the data science team asked for `auto_stop_mins: 60`, and your pull request was merged, confirmed and applied. A week later, 60 costs them too much.",
      q: "How do you put the old value back?", options: ["A pull request undoing it", "Edit it back in the UI", "Discard its finished run"], answer: 0, show: [1, 2, 0],
      why: "The files are the truth, so a pull request that undoes the change, and its run, put the old value back. A UI edit would be drift, and a finished run can't be discarded.", clue: "What changes the files, and is reviewed first?", term: "infrastructure as code", replay: ["undo.1", "undo.2"] },
    // chapter 3's Hard:
    // (D107) in H9's place (recall of manual.1): a line you didn't cause, in your own entry's plan
    // (D112) each # line by the end of its address, as H20's, so "will be created" and "will be
    // updated" stand on a phone's screen (H24's too)
    // (D171) as your own ticket had it: your pull request's plan said `2 to add` (ticket.3), and `dev-shared`'s line came
    // the next morning, in the merge's tracked run (ticket.4, ticket.6). The card said the pull request's plan had it,
    // with `1 to add`. The lines are the tracked run's, in the plan's order (content/captured-r8/plan-practice-tracked.txt
    // 9, 21, 63 and 73, each # line by the end of its address). The line you did not cause is still the third, so a
    // stored pick means the same line: the id stays
    { id: "H19", level: 2, hard: true, spot: true, cat: "Reading a plan", final: true, src: "plan · your merge's tracked run · __DECK_ENV_DEV__'s service stack (an illustration)",
      key: ["warehouse_users[\"dev-reports\"]", "team[\"dev-reports\"] will be created", "\"dev-shared\"] will be updated in-place", "2 to add, 1 to change"], // (D146) the words each line turns on, in sight at 390x690
      lead: "In your own ticket, you added the `reports` entry to __DECK_ENV_DEV__'s warehouses file. The next morning, your merge's tracked run planned more than your warehouse:",
      q: "Tap the line you did not cause.",
      options: ["# warehouse_users[\"dev-reports\"] will be created", "# team[\"dev-reports\"] will be created", "# team[\"dev-shared\"] will be updated in-place", "Plan: 2 to add, 1 to change, 0 to destroy."], answer: 2,
      clue: "You added one warehouse. What else does the plan touch?", term: "unexpected lines",
      why: "Your entry only adds `dev-reports` and who may use it. Someone else changed `dev-shared`, in the UI or with code never run: find its owner before anyone confirms.", replay: ["ticket.6"] },
    // (D108) each line names its warehouse by the end of its address (`team["dev-a"]`, for Terraform's
    // `databricks_sql_endpoint.team["dev-a"]`): with the whole address a phone showed two lines that read
    // the same, the words that tell them apart off its edge
    // (D148) a create that fails part-way can leave a half-made warehouse, which Terraform marks tainted and
    // replaces at the next plan (HashiCorp, `terraform untaint`): the why no longer says `dev-b` was not made
    { id: "H10", level: 3, hard: true, spot: true, cat: "Runs and confirming", src: "apply · __DECK_ENV_DEV__'s service stack (an illustration)",
      key: ["\"dev-a\"]: Creating...", "Creation complete after 9s", "\"dev-b\"]: Creating...", "internal error"], // (D146) the words each line turns on, in sight at 390x690
      // (D171) who asked for them; "State is Terraform's record of what it has made" pointed at the "Creation complete" line
      lead: "Two teams each asked for a warehouse, so a confirmed run on __DECK_ENV_DEV__'s service stack was making `dev-a` and `dev-b`, when it stopped with an error.",
      q: "Tap the line that shows a warehouse is now in state.",
      options: ["team[\"dev-a\"]: Creating...", "team[\"dev-a\"]: Creation complete after 9s", "team[\"dev-b\"]: Creating...", "Error: cannot create the warehouse: internal error"], answer: 1,
      clue: "Which line says a warehouse finished being made?", term: "state",
      why: "`dev-a` was made and is in state; `dev-b` may be half-made. Fix the cause; the next plan makes `dev-b`, or replaces a half-made one: never finish it in the UI.", replay: ["path.15", "failed.0"] },
    { id: "H15", level: 3, hard: true, cat: "Reading a plan",
      lead: "Every morning drift detection flags the same change: a group's access to `dev-shared` is gone again. No file changed, and each day's run puts the access back.",
      q: "What do you do next?", options: ["Find what keeps changing it", "Confirm its run each day", "Turn drift detection off"], answer: 0,
      clue: "If nothing in the files changed, something else is writing.", term: "drift",
      why: "A change that comes back every day means two owners: the file, and a script or person that keeps removing the access. Find that script or person, and agree on one owner.", replay: ["manual.1"] },
    // (D162) H20 (a rename hidden in a tidy-up) is retired: rename.0 and F11 keep the rename's destroy
    // (D112) an entry alone does not make a second warehouse: it plans one with the same name, and
    // Databricks refuses the name (FACTS-R8 14.3). The situation says what a plan makes (a newcomer
    // expects it to notice the warehouse); the right choice says how, not only "tell Terraform"
    // (D147) its codex word and its Look again lead to deep.6, which teaches the `import` block (D146),
    // the step before this sheet: a learner stuck here was sent only to path.8
    { id: "H11", level: 2, hard: true, cat: "Where a change goes",
      // (D171) who made it and why; the second sentence was the rule that ruled a choice out (the clue says it)
      lead: "Someone from the data science team made `dev-adhoc` in the Databricks UI for a quick test; now the team relies on it. It has no entry and is not in state.",
      q: "How do you get Terraform to manage it?", options: ["Add to state, with an entry", "Add its entry and apply", "Delete it, then add it"], answer: 0, show: [1, 0, 2],
      clue: "An entry alone asks for a new warehouse. What tells Terraform that `dev-adhoc` already exists?", term: "import block",
      why: "An entry alone plans a second `dev-adhoc`, and the name is taken. An `import` block adds the real one to state, but fails on stacks without it: ask how to limit it.", replay: ["path.15", "deep.6"] },
    // (D117) NEW, Hard: a module release that is not harmless. 0.4.0 renames the warehouses' resource
    // with no `moved` block: the plan of every stack that moves to it destroys each warehouse and makes
    // it again (content/captured-r8/plan-module-rename.txt lines 58, 59, 149 and 191: `dev-shared`'s, the
    // shorter name, each # line by the end of its address, the "because" line in two so a phone shows
    // "will be destroyed" and "is not in configuration" whole; with the block,
    // plan-module-rename-moved.txt counts 0, 0, 0)
    // (D166) the "because" line in one again, its address shortened, to leave room for the permission's
    // "must be replaced" line within five
    { id: "H28", level: 3, hard: true, cat: "Reading a plan",
      ctxKey: ["team[\"dev-shared\"] will be destroyed", "is not in configuration", "warehouse[\"dev-shared\"] will be created", "4 to add, 0 to change, 4 to destroy"], // (D146) the words the lines turn on, in sight at 390x690
      // (D171) why the module renames (clearer code) and why your branch moves (to take the release)
      lead: "Module release `2.0.0` renames the warehouses' resource from `team` to `warehouse`, for clearer code. To take it, your runbook branch asks for `~> 2.0`; its plan says:",
      // (D166) the capture's stand-in provider shows each permission "updated in-place" (2 to add, 2 to change,
      // 2 to destroy: plan-module-rename.txt 10-22 and 210). The real provider makes every object id of
      // databricks_permissions, sql_endpoint_id among them, ForceNew (permissions/resource_permissions.go), so a
      // new warehouse id replaces each permission: the counts and the permission's line as a real plan prints them
      src: "your branch's plan · __DECK_ENV_DEV__'s service stack · shortened, counted as the real provider plans it",
      ctx: ["# …team[\"dev-shared\"] will be destroyed", "# (because …team is not in configuration)", "# …warehouse[\"dev-shared\"] will be created", "# …warehouse_users[\"dev-shared\"] must be replaced", "Plan: 4 to add, 0 to change, 4 to destroy."],
      q: "What should the release have had, to prevent this?", options: ["A higher version number", "A new entry for each one", "A `moved` block"], answer: 2,
      sub: ["the number says how big a change is", "one more line in each warehouses file", "tells Terraform the old name's new name"],
      clue: "Terraform knows each warehouse by a name like `team[\"dev-shared\"]`. What tells it a name changed?", term: "release", // (D170) "address" untaught
      // (D145) the result as a sentence with its subject (it was "destroy and create", no verb's subject)
      why: "With no `moved` block the new name is a new resource to Terraform, so every environment's plan destroys each warehouse and makes it again. Discard; ask for the block.", replay: ["rename.0", "job.11"] },
    // (D125) one incident question for each of chapter 3's encounters: two of the five questions of
    // "Where is the problem?" at once, the layer as the choice and the safe next step as its second line
    // (D162) H37, in H30's place. H30 asked Monday's own case again (a runbook merge starts no run: merge.0,
    // merge.1, F9), so it is retired; the Spacelift layer gets a case of its own (a new case, level 3): a
    // run Queued behind the stack it follows. The service stack depends on its environment's foundation
    // stack (example/admin-wrapper/stacks.tf 80-89; D165: the one dependency the template declares), and dev's foundation stack waits for a Confirm
    // (admin-wrapper/config/environments/dev.yml 16-17); the codex note lit at job.2 says a service stack's
    // run shows Queued while one on its foundation stack is still going (D161)
    // (D163) level 2: the codex note lit at job.2 says this case; T10 is its Normal form
    { id: "H37", level: 2, hard: true, cat: "Runs and confirming",
      lead: "Your entry's run on __DECK_ENV_DEV__'s service stack has said Queued all morning. On __DECK_ENV_DEV__'s foundation stack, a teammate's run has waited Unconfirmed since yesterday.",
      q: "Which layer is the problem in?", options: ["Configuration", "Spacelift", "State"], answer: 1, show: [0, 2, 1], // (D171) one question: each choice's second line says what to do there
      // (D172) each second line says what the layer holds: "ask the teammate to finish their run first" was the one that
      // named the situation's run. The ask keeps "layer": the routine on the page planted on Monday asks it so
      sub: ["your entry's YAML", "the stacks and their runs", "Terraform's record and its lock"],
      clue: "Which of the two stacks runs first, and has its run finished?", term: "where is the problem?",
      why: "The service stack runs after the foundation stack, so your run waits behind that Unconfirmed run. Ask the teammate to confirm or discard it; your entry is fine.", replay: ["job.2", "deep.7"] },
    { id: "H31", level: 2, hard: true, cat: "Runs and confirming",
      ctxKey: ["between 1 and 120", "validation rule", "modules/workspace/variables.tf"], // (D146) the words the lines turn on, in sight at 390x690
      // (D171) Monday afternoon's own failed run (merge.3), said so, with why you wanted 5; the second lines say what
      // each one does, no longer why the wrong ones are wrong ("not the module", "never sees this rule")
      lead: "On Monday, to stop `dev-data-science` sooner when idle, your pull request set `auto_stop_mins: 0` where you meant 5. Its run failed while planning, and its log ends:",
      src: "the failed run's log · captured, shortened",
      ctx: ["Each warehouse's auto_stop_mins must be between 1 and 120. 0 would …", "This was checked by the validation rule at", ".terraform/modules/workspace/variables.tf:64,3-13."],
      q: "Who owns that rule?", options: ["Your reviewer", "Databricks", "The module repo's owners"], answer: 2,
      sub: ["reads your pull request", "runs the warehouses", "keep the __DECK_REPO_MODULE_TITLE__'s code"],
      clue: "Which repo's file does the last line name?", term: "where is the problem?",
      why: "The log names the __DECK_REPO_MODULE_TITLE__'s own rule, which your team keeps for every environment. Put the 5 you meant in your entry; only that repo's owners would change the rule.", replay: ["failed.0", "failed.1"] },
    // (D162) H32 (a renamed entry, its layer) is retired: rename.0 and F11 keep the rename's destroy
    // (D125) prevention, Hard: the habit that would have stopped Tuesday's drift
    { id: "H33", level: 2, hard: true, cat: "Before you merge",
      // (D171) "Change the entry instead" is right only for a click someone wanted, and the card never said why they
      // clicked. Tuesday's own click was a mistake (manual.1: "you asked: it was a mistake"), so the wanted one is a
      // what-if on Tuesday's, with its reason
      lead: "Say Tuesday's click was on purpose: someone set `dev-data-science`'s auto stop to 60 minutes for slow work. The entry still says 10, so the next run puts 10 back.",
      // (D172) "this" could be the click, the drift or the 10 put back; turning drift detection off fits the last
      q: "What keeps the 60 minutes for good?", options: ["Confirm every drift plan", "Turn off drift detection", "Change the entry instead"], answer: 2, show: [2, 0, 1],
      clue: "Which change is reviewed, planned and kept?", term: "drift",
      why: "Write 60 in the entry: it is reviewed, planned and kept, where the next run undoes a click. The rule allows 1 to 120, so a never-stop 0 would be refused.", replay: ["manual.0", "manual.1"] },
    // ---- (D107) the final check's, on end.0's card: your first solo feature, from the ask to prod. Five,
    // one each: how the repos connect, how far a change reaches, the runbook merge that starts no run
    // (chapter 3's first mistake), which check catches what, and prod ----
    // (D117) NEW, in F12's place (it asked a pick of two, "runbook code, then the entry", with the module
    // said to accept the option already): the order of a new warehouse option across the three repos,
    // so "module" is no longer only a wrong answer. The situation lists the changes from the entry back,
    // not in the answer's order (as H21's, Hard's form of the same skill). F2, the card's last, is this
    // option's arrival in prod
    // (D175) NEW, in F13's place (F13, the three repos' order, is a Terraform repeat: job.2 and job.13 say it, and H21
    // asks it on this card in Hard; deck-work/final-review/GRADUATION.md: "Terraform repeats can be retired"). The model
    // of infrastructure as code, as a new case (level 3): who talks to Databricks when a teammate presses Confirm. The
    // provider, inside the run, signed in as the stacks' own account (runbook-repo/stack-types/databricks-service/
    // versions.tf 16-30; admin-wrapper/contexts.tf 6-60), so your own rights in Databricks don't matter. Databricks: "If
    // all processes that act on production data run using service principals, interactive users do not need any write,
    // delete, or modify privileges in production." The lines: init-after-module-release.txt lines 6 and 9 and
    // plan-max-clusters-3.txt's last line, one run's in the deck's own words (an illustration: no tool printed the three
    // together). No rule on the card: the lines show the provider installed in the run, and the clue asks whose sign-in
    // (D176) both people in the what-if (with only "your" rights in doubt, "whoever presses Confirm signs in" still gave
    // the right answer, as a teammate pressed it); the deciding fact, the run's own sign-in, is said at path.7 and in the
    // clue, and the codex link opens the page whose provider row says it (the word "provider" does not)
    { id: "F15", level: 3, cat: "How it connects", final: true,
      ctxKey: ["auto_stop_mins = 0 -> 10"],
      lead: "A teammate confirmed the run that put `dev-shared`'s 10 minutes back. Say neither of you may change __DECK_ENV_DEV__'s warehouses with your own Databricks sign-in.",
      src: "__DECK_ENV_DEV__'s run · lines from its plan (an illustration)",
      ctx: ["~ auto_stop_mins = 0 -> 10", "Plan: 2 to add, 1 to change, 0 to destroy."],
      q: "What would the apply have done?", options: ["Changed the warehouse", "Stopped: no one has rights", "Waited until one of you can"], answer: 0,
      why: "Terraform sends the change signed in as the stacks' own account, not as you or your teammate. So neither of you needs the right to change warehouses.",
      clue: "The run signs in to Databricks as the stacks' own account. Whose rights does it use?", term: "how terraform makes a change", replay: ["path.14"] },
    // (D107) in F8's place: how far a runbook change reaches, through a default (config.tf's
    // `try(w.max_clusters, 1)`: every environment's stacks copy the same code in)
    // (D111) the changed line: example/runbook-repo/stack-types/databricks-service/config.tf line 35,
    // its default 2 where the file has 1 (an illustration), without its indent
    { id: "F10", level: 2, cat: "How it connects",
      ctxKey: ["try(w.max_clusters, 2)"], // (D146) the words the lines turn on, in sight at 390x690
      // (D171) "Every environment runs this same code" was the answer, said before the ask: it is the clue's question now,
      // and the merge has an asker and a reason
      lead: "A teammate finds most warehouses slow when busy, so their runbook merge changes one line: an entry with no `max_clusters` now gets 2, not 1. Most entries don't set it.",
      src: "runbook code · config.tf, the changed line (an illustration)",
      ctx: ["max_clusters   = try(w.max_clusters, 2)"],
      q: "Which environments' warehouses change at their next run?", options: ["Only __DECK_ENV_DEV__'s, tested there", "None until a team asks", "__DECK_ENV_DEV_CAP__'s, UAT's and prod's"], answer: 2,
      // (D131) its term is the codex's "How it connects": a runbook merge's reach, every environment
      why: "Every environment's stacks run the same runbook code, so at each stack's next run every entry with no `max_clusters` gets the new default, 2, prod's too.", clue: "Which environments' stacks run the runbook code? Does a default wait for a team to ask?", term: "how it connects", replay: ["job.10", "job.12"] },
    // (D125) prevention, on chapter 3's sheet: a problem met on call, and the habit that would have
    // caught it before the merge (your branch's plan, job.11; the config check reads entries only, and
    // Confirm comes after the merge)
    // (D145) a default reaches only the entries that don't set the key: the `data-science` entry asks
    // for 3 since chapter 2 (job.13), so `dev-data-science` keeps 3. The situation and the why say "every
    // entry with no `max_clusters`", as F10 and H22 do
    { id: "C3.8", level: 2, cat: "Before you merge",
      // (D171) "Last month" could not be: `max_clusters` came in chapter 2, a week or two before. Said as a what-if,
      // with the teammate's reason; the clue says "the branch's code" (the merge is a teammate's, not yours)
      lead: "Say a teammate, to speed up one busy warehouse, merges runbook code that moves the `max_clusters` default from 1 to 2 for every entry with no `max_clusters`, prod's too.",
      q: "Which habit would catch it before the merge?", options: ["The config check", "A teammate's Confirm", "The branch's plan"], answer: 2,
      sub: ["reads each key in the YAML files", "a person reads a tracked run's plan", "the branch's code, planned on __DECK_ENV_DEV__'s stack"],
      why: "The branch's plan runs the unmerged code on __DECK_ENV_DEV__'s stack, so it shows each warehouse whose entry has no `max_clusters` going from 1 to 2. A Confirm comes after the merge.", clue: "Which of these runs the branch's code before the merge?", term: "the safety net", replay: ["job.11"] },
    // (D162) F14, in F9's place. F9 asked merge.0's own case again (a runbook merge starts no run, taught at
    // job.12, merge.0 and merge.1), so it is retired; Spacelift, the team's biggest gap, gets a case the
    // story never shows (a new case, level 3): a stack with autodeploy on. The stacks' template turns it on
    // for the foundation layer (example/admin-wrapper/config/templates/databricks.yml 27; stacks.tf 23-25),
    // and only dev's own settings turn it off (config/environments/dev.yml 16-17): a tracked run there
    // applies straight after its plan, with no Confirm (Spacelift, "Stack settings": autodeploy). So the
    // proposed run's plan, before the merge, is the last one a person reads
    // (D163) level 2: the team-check row (ticket.8) and the codex's autodeploy row say this case
    { id: "F14", level: 2, cat: "Runs and confirming", final: true,
      // (D171) what the pull request changes, and so why: a cost tag (env.yml's `tags:`, which the foundation layer reads:
      // runbook-repo/stack-types/databricks-foundation/config.tf 17)
      lead: "One of UAT's stacks applies a merged change by itself: this is called autodeploy. A teammate's pull request changes a setting for that stack, and its plan is ready.",
      q: "Who can stop a mistake before that stack applies it?", options: ["Whoever would press Confirm", "Whoever reads its plan now", "Whoever clicks Discard later"], answer: 1,
      why: "With autodeploy on, this stack applies straight after its plan, with no Confirm. So the pull request's plan is the last one a person reads before it applies.", clue: "With autodeploy on, does the tracked run wait for anyone?", term: "tracked run", replay: ["path.13", "path.14"] },
    // (D107) the automatic checks test how a change is written, not what it does: a destroy passes
    // every one of them (a renamed entry's keys are all known: check_config.py reads names only)
    // (D111) the plan's two lines as content/captured-r8/plan-rename-key.txt prints them (the # line
    // by the end of its address); each check named with what it looks at, in the safety net's words
    { id: "F11", level: 2, cat: "Which check catches it", final: true,
      ctxKey: ["\"dev-data-science\"] will be destroyed", "2 to destroy"], // (D146) the words the lines turn on, in sight at 390x690
      // (D171) Thursday's rename, said as the week on call's (rename.0: its pull request showed the destroy and merged),
      // with its reason; "so the config check passes" crossed a choice out. Its summary line as plan-rename-key.txt 125
      // prints it, and as rename.0's screen shows Thursday's plan: the warehouse and who may use it (it said 1 and 1, from
      // before D165 gave each warehouse its permission). Same answer: the id stays
      lead: "On Thursday of your week on call, a teammate's pull request renamed the `data-science` entry to `data-science-team`, to match the team's name. Every key is spelt right.",
      src: "the pull request's plan (an illustration)",
      ctx: ["# team[\"dev-data-science\"] will be destroyed", "Plan: 2 to add, 0 to change, 2 to destroy."],
      q: "Which check can stop the destroy?", options: ["The config check, run again", "Drift detection, that night", "A person reading the plan"], answer: 2,
      sub: ["reads each key in the YAML files", "finds changes made outside the files", "sees what the change would do"],
      why: "The config check reads key names; drift detection finds changes outside the files. Here, only a person sees the destroy, though some teams add a policy that flags it.", clue: "Is the destroy written in a file, or only in the plan?", term: "the safety net", replay: ["path.9", "rename.0"] },
    // (D163) the story's own option and person: the `data-science` entry's 3, the data scientist's ask (job.13),
    // not a second team with another value. (D164) "the data scientist" in the name's place took the lead to
    // 182 of 170: a semicolon and "but needs a sign-off" keep it to 167, with its gloss of a change request
    // (D162) its premise made true: it asked about `min_clusters: 2`, a key no code reads (example/runbook-
    // repo/stack-types/databricks-service/config.tf 33-36), so the config check would refuse it and it could
    // never "work in UAT". The key is `max_clusters`, which the runbook code reads and module 1.1.0 accepts
    // (1 to 4), as chapter 2 made it. What is asked, the choices, their order and the right one are as they
    // were, so a stored pick means the same: the id stays
    { id: "F2", level: 2, cat: "Where a change goes",
      // (D171) chapter 2's change, said so; "but needs a sign-off: a change request" was a loose fact no choice is about
      // (the why names the change request)
      lead: "Your `max_clusters: 3` works in __DECK_ENV_DEV__. Prod's folder has a `data-science` entry without that line, and prod's stacks run the same runbook code.",
      q: "What gets `max_clusters: 3` into prod?", options: ["Trigger prod's stack", "Add it to prod's entry", "Nothing: the code is in prod"], answer: 1,
      why: "The code is already in prod, but prod's entry needs the line `max_clusters: 3`: open its pull request and a change request. DevOps merges it and confirms its run.", clue: "Prod has its own folder. What is not in it yet?", term: "environment", replay: ["job.12", "job.14"] },
    // the final check's Hard: the same five skills, in cases with less help
    // (D112) H21's situation lists the three changes from the entry back, not in the answer's order
    { id: "H21", level: 2, hard: true, cat: "How it connects",
      // (D171) chapter 2's own option, said as the data scientist's; the changes still listed from the entry back
      lead: "The data scientist's `max_clusters` needed three changes: a line in his team's entry, runbook code handing it to the module, and a new module input.",
      q: "In which order did the three changes merge?", options: ["Config, runbook, module", "Module, runbook, config", "Runbook, module, config"], answer: 1,
      clue: "Which code uses the module, and what uses that code?", term: "order",
      why: "The runbook code uses the module, and entries use the runbook code, so each change must exist before the next one uses it: module, then runbook, then config.", replay: ["job.2", "job.13"] },
    // a change whose reach is wider than it looks: lines 33 to 36 of
    // example/runbook-repo/stack-types/databricks-service/config.tf, the default no longer 1 (shown
    // without their 8 spaces of indent, so a phone shows the default's line whole)
    // (D112) the situation says what `try( , 2)` means, so the line is read, not matched by its name
    // (D145) two lines have a default now, so the learner compares them: the tidy-up also gives
    // `auto_stop_mins` a default of 10, which reaches no entry, since every entry had to set that key
    // (config.tf line 34 reads it with no default; check_config.py calls it required). Only the one
    // line with `try` was the answer before. The answer, its place and the other lines' places are as
    // they were (a stored pick means the same line), so the id is kept
    { id: "H22", level: 3, hard: true, spot: true, cat: "How it connects", src: "runbook code · config.tf, after a tidy-up (an illustration)",
      key: ["w.cluster_size", "try(w.auto_stop_mins, 10)", "try(w.max_clusters, 2)", "local.team_names[dirname(f)]"], // (D146) the words each line turns on, in sight at 390x690
      // (D171) no algebra (`try(w.x, d)` with x and d); "Before, every entry set" read as if entries no longer did
      lead: "Before a teammate tidied the runbook code, the `max_clusters` default was 1. `try(w.auto_stop_mins, 10)` is an entry's value, or 10 if it has none: every entry sets one.",
      q: "Tap the line that changes warehouses in every environment.",
      options: ["cluster_size   = w.cluster_size", "auto_stop_mins = try(w.auto_stop_mins, 10)", "max_clusters   = try(w.max_clusters, 2)", "team           = local.team_names[dirname(f)]"], answer: 2,
      clue: "A default reaches only entries that don't set the key. Which key do most entries not set?", term: "default",
      why: "Every entry sets `auto_stop_mins`, so its default of 10 changes nothing. An entry with no `max_clusters` gets 2, not 1, in every environment: ask for 1 before the merge.", replay: ["job.10", "job.12"] },
    { id: "H24", level: 3, hard: true, spot: true, cat: "Reading a plan", src: "plan · prod's service stack (an illustration)",
      key: ["\"prod-finance\"] will be created", "+ name = \"prod-finance\"", "\"prod-shared\"] will be updated in-place", "2 to add, 1 to change"], // (D146) the words each line turns on, in sight at 390x690
      lead: "You merged name tags into the runbook code and started a run in __DECK_ENV_DEV__ only. Three days later, a teammate's `finance` entry in prod planned this:",
      q: "Tap the line your merge put in their plan.",
      options: ["# team[\"prod-finance\"] will be created", "    + name = \"prod-finance\"", "# team[\"prod-shared\"] will be updated in-place", "Plan: 2 to add, 1 to change, 0 to destroy."], answer: 2,
      clue: "Their entry adds a warehouse and who may use it. Which line did they not ask for?", term: "unexpected lines",
      why: "Your merge started no run in prod, so your tags waited there for the next run anyone started: theirs. Tell them that line is yours before anyone confirms.", replay: ["merge.0", "merge.2"] },
    // (D112) H24: on the story's Monday you did start a run, in dev (merge.1); prod's waited
    // (D111) each check named with what it looks at, in the safety net's words; the clue no longer
    // says the schedule (the second line does)
    { id: "H23", level: 3, hard: true, final: true, cat: "Which check catches it",
      // (D171) when (chapter 2's branch plan), and why the click
      // (D172) a what-if ("Say"): chapter 2 has no UI change, and saving money is Monday's cause
      lead: "Your `reports` pull request's plan showed only your own lines. Say someone later that day shortened a warehouse's auto stop in the UI, to try a shorter wait.",
      q: "Which check finds the UI change?", options: ["The config check", "Your pull request's plan", "Drift detection"], answer: 2,
      sub: ["reads each key in the YAML files", "one run of your branch, already finished", "plans a stack on its schedule"],
      clue: "No file changed, and nobody starts a run. What still looks?", term: "the safety net",
      why: "Your pull request's plan saw one moment, and the config check reads only files. Drift detection plans on a schedule, so it finds a change made outside the files later.", replay: ["path.13", "manual.1"] },
    // (D112) the situation no longer names DevOps just before asking who: each choice says who that is
    { id: "H25", level: 2, hard: true, cat: "Runs and confirming",
      // (D171) which entry and for whom; the change request's gloss no longer wedged between commas (job.13 teaches it)
      lead: "For the data scientist, your pull request puts `max_clusters: 3` in prod's entry; it is merged, and its change request is granted. Prod's run waits, Unconfirmed.",
      q: "Who confirms prod's run?", options: ["DevOps", "You", "Any teammate"], answer: 0,
      sub: ["the team that runs prod", "the change's author", "as on __DECK_ENV_DEV__'s stacks"],
      clue: "Confirm belongs to whoever runs the environment. Who runs prod?", term: "change request",
      why: "Prod needs a change request, and DevOps runs prod: they merge its pull request and confirm its run. In __DECK_ENV_DEV__ a teammate confirms; in prod, DevOps.", replay: ["job.13", "job.14"] },
    // Go deeper's own check, on deep.7: only what Go deeper taught
    // (D111) the drifted line and the summary as content/captured-r8/plan-hand-change-analytics.txt prints them
    { id: "D1", level: 1, cat: "Reading a plan",
      ctxKey: ["~ auto_stop_mins", "0 -> 10", "1 to change"], // (D146) the words the lines turn on, in sight at 390x690
      lead: "On Tuesday of your week on call, someone turned off `dev-data-science`'s auto stop in the UI. No file changed and state still says 10, yet the next plan shows it.", // (D171) Tuesday's click, said so
      src: "the next plan · __DECK_ENV_DEV__'s service stack · captured",
      ctx: ["      ~ auto_stop_mins            = 0 -> 10", "Plan: 0 to add, 1 to change, 0 to destroy."],
      q: "How does the plan find a change no file records?", options: ["It reads each warehouse", "It reads the state file only", "Databricks sends an alert"], answer: 0,
      why: "Before planning, the provider reads each warehouse through Databricks' API, then compares the answer with the file and the record.", clue: "The file says 10 and state says 10. Where else could the plan have seen the 0?", term: "drift", replay: ["deep.3"] },
    // (D145) the version your runs use is a year old, so "first" has a reason on the card; each choice
    // says what it is (a script was a name only); the why says "what later versions added", not
    // "changelog", a word the card never used
    { id: "D2", level: 2, cat: "Finding a setting",
      // (D171) which team, and the version's page without a chain of possessives
      // (D172) runs take the newest provider their range allows (codex "provider", H5's clue): no year-old version
      // (D174) the fact "first" turns on: newer provider versions exist, outside the range (the range was taught for the module)
      lead: "The data science team asks for a new Databricks feature. Your provider version's docs don't list it, and your code does not allow newer versions yet.",
      q: "What do you try first?", options: ["A provider feature request", "A newer provider version", "A script after the apply"], answer: 1,
      sub: ["ask the plugin's makers to add it", "a later release of the same plugin", "your own code, run after each apply"],
      why: "Newer provider versions add settings, so first read what later versions added. If none has it, try a resource that covers it, then a feature request; a script comes last.", clue: "Before asking anyone, what might already exist?", term: "provider", replay: ["deep.5"] },
    { id: "D3", level: 2, cat: "Reading a plan",
      // (D171) "the value is in no resource and not in state" was the why, word for word, before the ask: the clue asks
      // it now. The value is a team's, on its warehouse, and the UI change has a reason
      lead: "The provider has no setting for a value a team needs on its warehouse, so a teammate's script sets it after each apply. Later someone changes it in the UI to try another.",
      q: "Which plan notices the change?", options: ["The next plan, as drift", "Only the run that ran it", "No plan ever"], answer: 2,
      why: "A plan reads only what its resources cover, and a script's value is in no resource and not in state. So no plan ever sees it change.", clue: "A plan compares what it tracks. Does it track this value?", term: "plan", replay: ["deep.6"] },
    // (D130) the situation names the change, so the why's "not a failure in your YAML" answers it
    // (D145) the situation says what rules two choices out: a Queued run has not planned (nothing of
    // yours to confirm), and a run that finished, failed or was discarded holds nothing (Spacelift: a
    // tracked run takes the stack's lock; Finished, Failed and Discarded are terminal states)
    { id: "D4", level: 2, cat: "Runs and confirming",
      // (D171) the second sentence was the rule that gives the answer: it is the clue's now, and the merge has a cause
      // (D172) a what-if: the story never has this ask
      lead: "Say the data science team asked for a bigger `cluster_size`, and you merged that change an hour ago. Its run on __DECK_ENV_DEV__'s service stack still says Queued, not planned.",
      q: "What do you look for on the stack?", options: ["A teammate to Confirm yours", "An older run, Unconfirmed", "A failed run before it"], answer: 1,
      why: "Queued means waiting, not a failure in your YAML: the run waits behind the one holding the stack, often left Unconfirmed. Ask whoever started it to confirm or discard it.", clue: "A stack runs one run at a time, and a failed run is over. Which kind of run stops and waits for a person?", term: "Confirm and Discard", replay: ["deep.7"] },
    // (D129) the owner's support patterns, in the deck's own example. D5: an entry removed as
    // "housekeeping" (the plan's destroy: example/_capture/raw/plan-remove.log). H34: more access with
    // nothing destroyed (an illustration: the permissions resource is H1's)
    // (D130) H34 in the shape Terraform prints it: access_control is a set, so a changed level is the
    // old block taken away (-) and a new one added (+), never a "~ ... -> ..." line. The lines keep
    // their nesting with less indent (the # line none, a block 2, its settings 4), so a 390px phone
    // shows CAN_USE -> null and CAN_MANAGE whole
    // (D148) what a destroy takes: jobs, alerts and tools find a warehouse by its id, and a new one gets a new
    // id (Microsoft, the alerts page; the provider's databricks_job `warehouse_id`)
    { id: "D5", level: 3, cat: "Before you merge", final: true,
      // (D172) the warehouse and who may use it, as content/captured-r8/plan-remove.txt 70 counts a removed entry
      ctxKey: ["2 to destroy"], // (D146) the words the lines turn on, in sight at 390x690
      lead: "A teammate's pull request removes the `reports` entry from __DECK_ENV_DEV__'s warehouses file, as housekeeping. Its plan says `dev-reports` will be destroyed.",
      src: "plan · the pull request's proposed run · its last line",
      ctx: ["Plan: 0 to add, 0 to change, 2 to destroy."],
      q: "What do you check before anyone confirms?", options: ["Nothing: it's housekeeping", "That the config check passed", "Who uses it; did they agree?"], answer: 2, show: [0, 2, 1],
      clue: "Once `dev-reports` is destroyed, who would notice first?", term: "Confirm and Discard",
      why: "A destroy deletes `dev-reports`; jobs, alerts and tools that use its id stop working. Check who uses it, on a schedule too, and that they agreed, before anyone confirms.", replay: ["rename.0", "rename.1"] },
    // (D162) H36, in H34's place. H34 edited an access list on a warehouse in dev's config files, which the
    // example has never had (module-repo/CHANGELOG.md: "Permissions on a warehouse: none are set yet"). The
    // same lesson, more access with nothing destroyed, on what the example has: the users' rights on the
    // catalog, a list in the runbook code (example/runbook-repo/stack-types/databricks-service/main.tf
    // 102-111: `databricks_grant.catalog_users`, `USE_CATALOG` and `CREATE_SCHEMA`; its comment: "MANAGE and
    // APPLY_TAG stay with the owner group", the admin group). The lines are Terraform's own, printed by an
    // offline probe with the provider 1.141.0 and a mocked provider (FACTS-R8 22.4). Databricks: `MANAGE`
    // lets a principal manage privileges on the object
    // (D165) the example now has the warehouse's own permission: the module's warehouses file declares
    // databricks_permissions.warehouse_users beside each warehouse (example/module-repo/warehouses.tf 25-37,
    // `CAN_USE` for `var.user_group`), so H1's and H34's premise (an access list on a warehouse) is real again.
    // This question is unchanged; which one the card asks is the next chunk's (REAL-SHAPE-HANDOVER.md)
    { id: "H36", level: 3, hard: true, spot: true, cat: "Reading a plan", src: "their branch's plan · __DECK_ENV_DEV__'s service stack (an illustration)",
      key: ["catalog_users will be updated in-place", "~ privileges = [", "+ \"MANAGE\",", "(2 unchanged elements hidden)", "0 to destroy"], // (D146) the words each line turns on, in sight at 390x690
      // (D171) why the rights change, and what `dbx-dev-users` and a catalog are, with no definition between commas
      lead: "__DECK_ENV_DEV_CAP__'s users wait on admins for data, so a teammate's runbook pull request edits what the group `dbx-dev-users` may do in __DECK_ENV_DEV__'s catalog, where its tables live.",
      q: "No warehouse is destroyed. Tap the line that needs a second look.",
      options: ["# databricks_grant.catalog_users will be updated in-place", "  ~ privileges = [", "      + \"MANAGE\",", "        # (2 unchanged elements hidden)", "Plan: 0 to add, 1 to change, 0 to destroy."], answer: 2,
      clue: "Nothing is destroyed. Does anyone get more than they had?", term: "plan",
      why: "`MANAGE` lets all of `dbx-dev-users` decide who may use the catalog, which the code keeps for admins. No destroy does not mean no risk: agree to more access on purpose.", replay: ["path.13"] },
    // ---- (D129) Trace the change, (D139) your own ticket's opening task (ticket.0's trace and traceHard
    // lists; 33-check.js). T1: the stages a new entry meets, chapter 1's (path.2 to path.7; the page:
    // job.14). T2: the same and drift detection (Hard). T3: chapter 2's route through the three repos
    // (job.5 to job.14: the module, then the runbook code, then the entry). T4: which stage changes
    // something real (only the apply after Confirm). T5 to T8: where to look first. The stages are
    // written in their right order; `show` is where they stand before they are moved ----
    // (D130) T1, T2 and T4 speak of the stages a new entry meets (chapter 1 never showed the page;
    // job.14 did). A case that did not happen in the story says "Say it went another way". A choice's
    // second line says what that stage looks at, never how the case went (T5's way), so no case answers
    // itself. T8 is Normal's too: chapter 2's route.
    // (D140) They stand on the reports team's ticket card now, so they speak of that ticket, the one about to
    // be done (the `reports` entry, `dev-reports`): the card and the panel are one ticket. T6 is a case that
    // did not happen ("Say it went another way"): it named the reports team's own entry and said its plan
    // destroys `dev-shared`, which ticket.4's plan (`1 to add`) then contradicts. (D164) The person who asks
    // has no name: "someone from the reports team" on the card, then "the reports team"
    { id: "T1", level: 2, kind: "order", cat: "Where a change goes",
      lead: "The reports team's ticket asks for a `reports` entry, which becomes the warehouse `dev-reports`. Here are the stages a new entry meets, shuffled.",
      q: "Put the stages in the order a new entry meets them.",
      options: ["The ticket", "A branch and the entry", "The config check", "The proposed run's plan", "A teammate's review", "The merge", "Confirm", "The warehouse's own page"], answer: 0, show: [4, 2, 7, 0, 5, 1, 6, 3],
      sub: ["the reports team asks for a warehouse", "`reports` in the config repo's YAML", "you run it: is every key name known?", "your pull request's plan: nothing applied", "reads your entry and its plan", "starts the tracked run and its plan", "the apply: Terraform changes Databricks", "in Databricks: is it there, as asked?"],
      clue: "Which comes before anything is planned? And nothing real changes before Confirm.", term: "tracked run",
      why: "A change is written, checked, planned and reviewed before it merges, and only the Confirm after the tracked run's plan changes Databricks. The page shows it really did.", replay: ["path.7", "path.10", "path.13", "path.14", "manual.0"] },
    { id: "T2", level: 2, kind: "order", hard: true, cat: "Where a change goes",
      lead: "The reports team's ticket asks for a `reports` entry, which becomes the warehouse `dev-reports`. Here are the stages a new entry meets, and one after, shuffled.",
      q: "Put the stages in the order a new entry meets them.",
      options: ["The ticket", "A branch and the entry", "The config check", "The proposed run's plan", "A teammate's review", "The merge", "Confirm", "The warehouse's own page", "Drift detection"], answer: 0, show: [8, 4, 2, 7, 0, 5, 1, 6, 3],
      sub: ["the reports team asks for a warehouse", "`reports` in the config repo's YAML", "you run it: is every key name known?", "your pull request's plan: nothing applied", "reads your entry and its plan", "starts the tracked run and its plan", "the apply: Terraform changes Databricks", "in Databricks: is it there, as asked?", "later, on a schedule: finds UI changes"],
      clue: "Which comes before anything is planned? And what keeps watching once it's made?", term: "drift",
      why: "A change is written, checked, planned and reviewed before it merges; only Confirm changes Databricks. Then drift detection checks that nobody changes it in the UI.", replay: ["path.10", "path.14", "manual.1"] },
    { id: "T3", level: 1, kind: "order", hard: true, cat: "How it connects",
      lead: "`max_clusters` went through all three repos. Here are its stages, shuffled.",
      q: "Put the stages in the order `max_clusters` met them.",
      // (D171) "Runbook: read it, default" was a clipped noun pile (STORY rule 11): its second line says the default
      options: ["Module: accept and set it", "terraform test", "The module's release", "Runbook code reads it", "Your branch's plan", "Merge, then start a run", "The entry asks for 3", "The warehouse's own page"], answer: 0, show: [6, 1, 3, 7, 0, 4, 2, 5],
      sub: ["the input, its rule, the provider's setting", "the module's tests, on a stand-in", "published as `1.1.0`: each stack takes it", "a default of 1; its range takes `1.1.0`", "before the merge: expect `No changes`", "a runbook merge starts no run by itself", "`max_clusters: 3` in `data-science`", "in Databricks: Scaling says max 3"],
      clue: "Nothing can ask for `max_clusters` before the module accepts it and is released.", term: "version tag",
      why: "Each repo accepts `max_clusters` before the next one uses it: the module, then the runbook code that calls it, then the entry. Nothing changes until the entry asks for 3.", replay: ["job.5", "job.9", "job.10", "job.13"] },
    // (D167) NEW: a setting's path as a named skill (WORKPLACE.md, third batch: trace a setting from the YAML to the
    // exact provider resource; it shows where to make a change, and why a Databricks feature is not yet in the
    // config). The places `max_clusters` went through, as the example has them: the entry's line (warehouses.yml),
    // the config check (check_config.py reads the names the code reads), config.tf line 35, main.tf's module call
    // (`warehouses = local.warehouses`), the module's variables.tf (the input and its rule) and warehouses.tf
    // (`max_num_clusters = each.value.max_clusters`), the provider's `databricks_sql_endpoint`, the warehouse's page.
    // In the order the codex word "a setting's path" (job.2) gives them; level 2, the story's own option
    // (D168) its own head and words (33-check.js: head, item, pool), so it never reads as the stages task again, and the
    // lead says how it differs: the order the value travels, not the order you changed the repos (T3's)
    { id: "T11", level: 2, kind: "order", cat: "How it connects", head: "A SETTING'S PATH", item: "place", pool: "Places to put in order",
      lead: "The `data-science` entry's `max_clusters: 3` became `max_num_clusters`. Order the places by how the value travels, not by when you changed them.",
      q: "Put the setting's path in order, from the YAML to Databricks.",
      options: ["The entry's line", "The config check", "Runbook code reads it", "Runbook code passes it", "The module's input", "The module's warehouse", "The provider", "The warehouse's own page"], answer: 0, show: [5, 2, 7, 0, 3, 6, 1, 4],
      sub: ["`max_clusters: 3` in `data-science`", "is `max_clusters` a key the code reads?", "`try(w.max_clusters, 1)` in `__DECK_FILE_PARSING__`", "`main.tf` hands the warehouses to the module", "its input in `__DECK_FILE_MODULE_INPUTS__`, with a rule", "`__DECK_FILE_MODULE_WAREHOUSES__` sets `max_num_clusters`", "sends it for `databricks_sql_endpoint`", "in Databricks: Scaling says max 3"],
      clue: "Start where a team writes YAML, and end where Databricks shows it.", term: "a setting's path",
      // (D168) the codex word's list, the config check among it
      why: "The entry is checked by the config check, read and passed on by the runbook code, set by the module, and sent by the provider. Walk it to find where a setting belongs.", replay: ["job.2", "job.5", "job.10"] },
    { id: "T4", level: 2, kind: "sort", cat: "Runs and confirming",
      lead: "These are the stages your `reports` entry will meet, in order.", // (D171) "Most of them only read" gave the answer away
      q: "Tap each stage that changes the real warehouse.",
      options: ["The ticket", "A branch and the entry", "The config check", "The proposed run's plan", "A teammate's review", "The merge", "Confirm", "The warehouse's own page"], answer: 6,
      sub: ["the reports team asks for a warehouse", "`reports` in the config repo's YAML", "you run it: is every key name known?", "your pull request's plan: nothing applied", "reads your entry and its plan", "starts the tracked run and its plan", "the apply: Terraform changes Databricks", "in Databricks: is it there, as asked?"],
      clue: "Plans, checks and reviews only read. Which stage acts on Databricks?", term: "Confirm and Discard",
      why: "Only the apply after Confirm changes Databricks; plans, checks and reviews only read or report. So a slip caught before Confirm costs nothing.", replay: ["path.13", "path.14"] },
    // (D162) T5 (a misspelt `max_cluster`: which stage stops it) is retired: it asked C2.9's case again
    // word for word, and C2.9 stays. T8 (a setting lost at the module's version) too: H29 asks it, and stays.
    // (D163) T10 in T9's place. T9 asked D4's case (a run Queued behind an Unconfirmed run on its own stack),
    // which the codex's Queued row also states, and it put a what-if on the reports team's `reports` merge before the
    // learner writes that entry. T10 is H37's case in Normal, on the story's own option (as T7): a run Queued
    // with no run ahead of it on its own stack, held by dev's foundation stack, which the service stack runs
    // after (example/admin-wrapper/stacks.tf 80-89; the codex note lit at job.2). Level 2, as H37: the note
    // says it. Said as a case that did not happen (D130)
    { id: "T10", level: 2, cat: "Runs and confirming",
      lead: "Say you merged a change to the `data-science` entry. Its run on __DECK_ENV_DEV__'s service stack has said Queued all morning, and no other run waits on that stack.",
      q: "Where do you look first?", options: ["The entry's YAML", "The foundation stack's runs", "The config check"], answer: 1, show: [1, 0, 2],
      sub: ["the entry as merged in the config repo", "the stack the service stack runs after", "reads each key name in the YAML"],
      clue: "No run is ahead of yours on its own stack. Which stack's run must finish first?", term: "stack",
      why: "The service stack runs after __DECK_ENV_DEV__'s foundation stack, so a run left Unconfirmed there holds yours. Ask whoever started it to confirm or discard it.", replay: ["job.2", "deep.7"] },
    { id: "T6", level: 3, cat: "Reading a plan",
      lead: "Say Monday on call went another way: your pull request to stop `dev-data-science` sooner only sets `auto_stop_mins: 5`, yet its plan's summary line says `2 to destroy`.", // (D171) Monday's change, and why; (D172) a warehouse and its permission, as F11 and D5 count
      q: "Where do you see which warehouse would be destroyed?", options: ["The config check", "The warehouse's own page", "The plan's lines"], answer: 2,
      sub: ["reads each key name in the YAML", "shows the warehouse as it is now", "show what Databricks would change"],
      clue: "Which stage shows what a Confirm would delete?", term: "plan",
      why: "Only the plan shows what a Confirm would do, and that destroy would delete a warehouse a team uses. Stop, find whose change it is, and ask before anyone confirms.", replay: ["path.13", "rename.0"] },
    { id: "T7", level: 2, cat: "Runs and confirming",
      lead: "Say you changed `auto_stop_mins` from 10 to 5 in the `shared` entry and merged it an hour ago. The warehouse's page in Databricks still says 10 minutes.",
      q: "Where do you look first?", options: ["The tracked run", "The config check", "The entry's YAML"], answer: 0,
      sub: ["a merge starts it: a plan, then the apply", "reads each key name in the YAML", "the entry as merged in the config repo"],
      clue: "What must happen after the plan before anything changes?", term: "tracked run",
      why: "A merge only starts the tracked run, and its apply waits for a teammate's Confirm. If the run says Unconfirmed, ask a teammate to read its plan and confirm.", replay: ["path.13", "path.14"] },
  ];
  // (D107) ids that once named a question and are gone (replaced by a question with a new id, or left
  // out). None is ever given to a new question (the build checks): picks are stored under ids
  // (D109) C1.7 too: its place on chapter 1's card is C1.10's
  // (D117) C2.5, C2.7 and F12: chapter 2 is told through the three repos now, and their places are
  // C2.11's, C2.10's and F13's. A stored pick under a retired id is never read (33-check.js)
  // (D162) eleven more: the rename's destroy asked five times (rename.0, C3.5, H32, H20, F11) is asked twice,
  // rename.0 and F11; the exact repeats C3.6 (merge.3's), T5 (C2.9's) and T8 (H29's); Spacelift's repeats, F9
  // and H30 (merge.0's case), each in a new case's place (F14, H37); C2.11 (job.11's own point) in C2.14's;
  // H1 and H34, whose warehouse access lists the example never had, in H35's and H36's
  const RETIRED = ["C1.4", "C1.5", "C1.6", "C1.7", "C2.1", "C2.2", "C2.4", "C2.5", "C2.6", "C2.7", "C3.3", "C3.4", "F1", "F5", "F7", "F8", "F12", "H2", "H8", "H9", "H13", "H14", "H27", // (D118) H27: its place is H29's. (D125) C3.4: C3.6 and C3.7
    "C2.11", "C3.5", "C3.6", "F9", "H1", "H20", "H30", "H32", "H34", "T5", "T8", // (D162)
    "T9", // (D163) T9: D4's case again; T10 in its place
    "C2.10", // (D169) job.9's caption asked back; C2.15, the value of a release, in its place
    "F13"]; // (D175) the three repos' order, a Terraform repeat (H21 asks it in Hard); F15, who talks to Databricks, in its place
  if (Deck.checks && typeof Deck.checks.define === "function") {
    Deck.checks.define(CHECKS);
    Deck.checks.retired = RETIRED;
  }

  // ---- (D109) the steps that moved (05-model.js section 6). This browser keeps step names: the saved
  // place (deck.at), the steps learned and the moves made (deck.done), a step's own answer (deck.picks)
  // and the checks' finished blocks (deck.check). When a step is added inside a stop, the steps after it
  // take the next number, so each such change is written here once, and the page brings the kept names
  // forward as it opens (90-boot.js). `was`: how many steps each stop it touches had before the change.
  // Add a change at the end, with the next `v`; never edit one that has shipped ----
  Deck.stepMoves = [
    // 1. chapter 1 gains path.3, "How do you know the entry is right?": the pull request and every
    //    step after it move up by one
    { v: 1, was: { path: 8 }, map: { "path.3": "path.4", "path.4": "path.5", "path.5": "path.6", "path.6": "path.7", "path.7": "path.8" } },
    // 2. (D117) chapter 2 is told in the order the change is made: the module's own step is the new
    //    job.5, its release the new job.7 (job.6, the tests, keeps its number). The runbook repo's default
    //    (it was job.5) is job.8, and every step after it moves up by two
    { v: 2, was: { job: 11 }, map: { "job.5": "job.8", "job.7": "job.9", "job.8": "job.10", "job.9": "job.11", "job.10": "job.12" } },
    // 3. (D121) why before how: the tests get two steps. job.6 says why you test and why on a stand-in,
    //    and runs them; the new job.7 says what each test proves, why they stay, and what they cannot
    //    tell. The release (it was job.7) is job.8, and every step after it moves up by one
    { v: 3, was: { job: 13 }, map: { "job.7": "job.8", "job.8": "job.9", "job.9": "job.10", "job.10": "job.11", "job.11": "job.12", "job.12": "job.13" } },
    // 4. (D173) an idea is met before a step relies on it (STORY.md rule 12): the module's numbered versions get a
    //    step of their own, the new job.8, before the release relies on them. The release (it was job.8) is job.9,
    //    and every step after it moves up by one
    { v: 4, was: { job: 14 }, map: { "job.8": "job.9", "job.9": "job.10", "job.10": "job.11", "job.11": "job.12", "job.12": "job.13", "job.13": "job.14" } },
    // 5. (D180) the opening plan: each step of chapter 1 carries one idea and at most two new words, so the chapter grows
    //    from 8 steps to 15. Each old step goes to the new step that keeps its move or its headline: path.2's move is
    //    path.4, path.3's (tap line 33) path.6, the pull request path.10, the runbook code path.12, the plan path.13 (a
    //    question now), the confirm path.14 and the record path.15. path.1 keeps its number (the plan's path.1a). The new
    //    steps (path.2, 3, 5, 7, 8, 9, 11) start unlearned, as D109's path.3 did
    { v: 5, was: { path: 9 }, map: { "path.2": "path.4", "path.3": "path.6", "path.4": "path.10", "path.5": "path.12", "path.6": "path.13", "path.7": "path.14", "path.8": "path.15" } },
    { v: 6, was: { merge: 5 }, map: { "merge.3": "failed.0", "merge.4": "failed.1" } },
  ];
  // (D133) links to one exact step ("#path.3") began when the last change above was number 3. A link
  // with no "@<n>" is read as written then, so a step added later still opens the step the link meant
  // (90-boot.js, D.links); the deck writes "@<the last change>" on the links it makes ("@5" since D180). Never edit
  Deck.linksFrom = 3;

  // ---- (D133) "Look it up": the questions people ask while they work, each with the step or page that
  // answers it. Planted by an event (STORY.md rule 7): path.6, where you look something up for the first
  // time (the entry's keys; D180: it was path.3, which the opening plan split). In the order a change meets them, as the safety net is. A row
  // is lit at its `at` (its answer taught by then), "Not met yet" before; each link shows once its own step
  // is met. `go`: { step: "<scene>.<step>", say } (`say`: the link's words; the step's headline when there
  // is none) or { page: "<a codex page's word>" } ("words": the codex's words). In a visit opened by a link
  // every row is lit (30-ui.js). `q` at most 60 characters, `a` at most 150 and two sentences (the build
  // checks) ----
  Deck.lookItUp = {
    at: "path.6",
    // (D134) it follows path.5's own question (the lead said "When you're stuck", and nothing is stuck there)
    lead: "Questions like \"Is my entry right?\" come up as you work: start here for the step or page that answers each.",
    rows: [
      { q: "I have a ticket for a team's entry. What are the steps?", at: "ticket.7",
        a: "The same stages your `data-science` entry met, from the ticket to the warehouse's own page.",
        go: [{ page: "checklist for a change" }] },
      // (D158) the six qualities, planted at job.1 where you first design a change; "tested" is the quality's
      // own name there, before job.6 teaches a test
      { q: "How do I know my change is a good one?", at: "job.1",
        taughtLater: { tested: "The quality's own name, plain English: shown to work before it is used; job.6 teaches a test, the check you write" },
        a: "Check it against the six qualities: considered, designed, tested, hardened, resilient, and easy to use, work with and maintain.",
        go: [{ page: "a good change" }] },
      // (D152) each row's words, against the step that lights it: what stands before its codex word says why
      { q: "Which repo does this change go in, and in what order?", at: "job.2",
        taughtLater: { "in what order": "Plain English, which comes first; job.13 teaches order, the rule behind it" },
        a: "A team's entry goes in the __DECK_REPO_CONFIG_TITLE__. A new option starts in the module, then the runbook code, then the entry.",
        go: [{ page: "how it connects" }, { step: "job.2", say: "Where a warehouse option lives" }] },
      // (D167) a setting's path as a named skill (WORKPLACE.md, third batch): trace a setting from the YAML to the exact
      // provider resource; it shows where a change belongs, and why a Databricks setting is not in the YAML yet.
      // Practice has it too: Trace the change's T11
      { q: "Where does a setting go, from the YAML to Databricks?", at: "job.5",
        // (D168) the codex word's list, the config check and Databricks among it (one list everywhere)
        a: "Trace it: the entry, the config check, the runbook code, the module's input and resource, the provider, Databricks. It shows where a change belongs.",
        go: [{ step: "job.2", say: "Where a warehouse option lives" }, { practice: "your-first-option" }] },
      // (D173) which version a stack's run takes, and what its number says: job.8, where the module's versions are met
      // (main.tf 121-131: `~> 1.0`, the newest 1.x at each run; CHANGELOG.md 3-8)
      { q: "Which version of the module will a stack take?", at: "job.8",
        a: "The newest one its range allows: `~> 1.0` takes each 1.x at each run, never `2.0.0`. A new first number means it may break code.",
        go: [{ step: "job.8", say: "Why a module has versions" }] },
      // (D167) blast radius: other teams use the same runbook code and module. (D168) lit at job.11, where the word is
      // now taught (job.9 held seven new words), with a link to it
      { q: "Who else could my change reach?", at: "job.11",
        a: "An entry reaches its own environment. A runbook merge or a module release reaches every team that uses them: its blast radius.",
        go: [{ page: "how it connects" }, { step: "job.11", say: "Plan your branch: other teams too" }] },
      // (D167) resilient, with a range: a fix as a new release (each range takes it), or the exact version that worked
      // (main.tf 128); Spacelift's module registry: "Versions marked as bad cannot be downloaded or used by new
      // consumers" (FACTS-R8 24.2). Said as that registry's feature, not every team's
      { q: "A module release went wrong: how do I go back?", at: "job.9",
        a: "Publish a fixed version, which each range takes next run, or ask for exactly the version that worked. Spacelift's registry can also mark it bad.",
        go: [{ step: "job.9", say: "The module's release" }] },
      // (D156) after the repo, the file: the page What's in each repo (planted at path.5, D180: the three repos' step). Lit
      // with this page, at path.6: a row is never lit before its page is planted (the build)
      { q: "What does each file in a repo hold?", at: "path.6",
        a: "Each file holds one part of the repo, and its name usually says which. The codex page lists the three repos' files, with a line on each.",
        go: [{ page: "what's in each repo" }] },
      // (D158) easy to use: the environment folder's README has the keys and their values in a table, for
      // people (example/config-repo/environments/dev/README.md, "What a warehouse entry may say"); its link
      // opens the README's row in What's in each repo, which shows that table
      // (D167) the three checks, in order: keys the code reads, values the rules allow, then what will change. (D180) Lit
      // at path.8, where the second has its rules on the screen; its step is path.6, the look-up
      { q: "Is my entry right?", at: "path.8",
        a: "Copy an entry that works, then check its keys with the config check, its values against the rules (the folder's `README.md`), and what will change.",
        taughtLater: { rules: "Plain English here, as on path.8, whose screen shows the two rules in their own words; job.5 teaches the word", "run the config check": "To run a check is to start it, plain English. A run, the noun, is taught at path.10" },
        go: [{ step: "path.6" }, { file: "config.readme", say: "The README's table of keys" }] },
      // (D158) the owner, 2026-12-05, at the check's command (path.7 now): "Where is this script coming from? What's it doing?"
      // The step says what it is and why; how you run it yourself is here (check_config.py's "Run it" lines,
      // the README's "Check an entry before the pull request": PyYAML, which Python does not come with)
      { q: "How do I run the config check myself?", at: "path.7",
        taughtLater: { "run the config check": "To run a check is to start it, plain English. A run, the noun, is taught at path.10" },
        a: "From the __DECK_REPO_CONFIG_TITLE__, with the __DECK_REPO_RUNBOOK_TITLE__ beside it, enter `python3 scripts/check_config.py --runbook ../runbook-repo`. It needs PyYAML.",
        go: [{ step: "path.7", say: "The config check on your computer" }] },
      // (D158) what makes a key required, once a default is written in the runbook code (job.10: try(w.max_clusters,
      // 1)); check_config.py: a key read inside try(...) has a default, every other key is required
      { q: "Which keys must an entry have?", at: "job.10",
        a: "The runbook code gives some keys a default. A key with none, like `cluster_size`, is required: the config check fails an entry without it.",
        go: [{ step: "job.10" }] },
      // (path.13's word: "what Terraform would add, change or destroy; its summary line counts them").
      // (D134) a `#` line names each thing, as H16 and H20 teach; the lines under it are its settings
      // (a destroyed warehouse prints about 30 of them), so the summary counts things, not lines
      // (D146) and the mark at a line's start, on the codex's page for it
      // (D147) "symbol", the page's word and the plan's own ("Resource actions are indicated with the
      // following symbols"); and not "its": a `#` line has none, the symbol starts the line under it
      { q: "What does this plan line mean?", at: "path.13",
        a: "A plan lists what Terraform would do: a `#` line names each thing, the symbol at a line's start says what happens, and the summary line counts them.",
        go: [{ page: "reading a plan's symbols" }, { step: "path.13", say: "What a plan says" }] },
      // (merge.2: ask the line's owner to read the plan; manual.1: ask who changed it, and why)
      { q: "Something changed that I did not ask for: what now?", at: "manual.1",
        a: "Don't confirm yet. For a plan line you didn't cause, ask whose change it is; for a change in the UI, ask who made it and why.",
        go: [{ step: "manual.1", say: "A setting changed in the UI" }, { step: "merge.2", say: "Lines in your plan you didn't cause" }] },
      // (Training's row "log", in the same words). (D134) the log is how the layer is found, as "Where is
      // the problem?" says ("Find the layer first"); "the lines under `Error:`", merge.3's and its word's name ((D176) "block" is path.12's word for a piece of Terraform code)
      { q: "My run failed: what now?", at: "failed.0",
        a: "Read the run's log to find the problem's layer: where it stopped, the lines under `Error:` and whose file they name.",
        go: [{ step: "failed.0", say: "Reading a failed run's log" }, { page: "where is the problem?" }] },
      // (D148) three things a team's warehouse does that the story's own steps never show (NUANCE-AUDIT.md
      // C20 to C22). A destroyed warehouse: Microsoft, "Contact your Databricks representative to restore
      // deleted warehouses within 14 days." (the create page); its tables are Unity Catalog's, not the
      // warehouse's. Slow: "To reduce query latency, increase the size." and "You can increase the maximum
      // clusters if you want to handle more concurrent users for a given query." Running with auto stop on:
      // "SQL warehouses remain active when queries are running or fetching results." (the monitor page)
      { q: "How do I undo a change that is already live?", at: "undo.1",
        a: "Open a new pull request that takes the change back, read its plan, then ask a teammate to confirm. A finished run can't be discarded.",
        go: [{ step: "undo.1", say: "Undoing a live change" }] },
      { q: "A warehouse was destroyed by mistake: what now?", at: "rename.0",
        a: "The tables it read are safe; alerts and tools set to it stop working. Tell your team at once: they can ask Databricks to restore it within 14 days.",
        go: [{ step: "rename.0", say: "A line that destroys a warehouse" }] },
      { q: "A team says its warehouse is slow: what do I change?", at: "job.14",
        a: "Many queries waiting in a queue, shown on the warehouse's Monitoring tab, need more clusters. One query that is slow by itself needs a bigger size.",
        go: [{ step: "job.14", say: "A warehouse that grows when busy" }] },
      { q: "Auto stop is on, yet the warehouse keeps running: why?", at: "manual.0",
        a: "Anything that sends it queries keeps it running or starts it again: a schedule, an alert, a dashboard, a report tool. Its Monitoring tab shows which.",
        go: [{ step: "manual.0", say: "Auto stop turned off in the UI" }] },
      { q: "What does this word mean?", at: "path.6",
        a: "Every word the deck explains is in this codex, with the step that explains it.",
        go: [{ page: "words", say: "The words, below" }] },
      // (D141) where to try it yourself: each item of Practice (Deck.practice), its link shown once it is open
      { q: "Where can I practise what I learned?", at: "trouble.0",
        a: "In Practice, beside the book: each item opens when the story reaches it, and you can do it again any time.",
        taughtLater: { "the story reaches it": "The plain verb, gets to; the codex's reach, taught at job.9, is how far a change goes" },
        go: [{ practice: "review-a-chapter" }, { practice: "trace-the-change" }, { practice: "a-ticket-of-your-own" }, { practice: "your-first-option" }] },
      // (D148) the last: what the deck cannot know about your team, on the page planted where your own
      // ticket ends ("Next: your team's reference.")
      { q: "Does my team work the way this deck does?", at: "ticket.8",
        a: "Mostly, but some settings differ from team to team. The codex page \"Check how your team does it\" lists what to ask, and why.",
        go: [{ page: "check how your team does it" }] },
    ],
  };
  // ---- (D148) "Check how your team does it": what the deck cannot know about your team, as questions to ask
  // a teammate, so the deck never pretends its example's setting is how every team works (the owner,
  // 2026-12-05: "incorporate it in a meaningful way without just dumping all this into a learner";
  // NUANCE-AUDIT.md, tier D). Planted by the event that ends your own ticket (ticket.8, whose caption says
  // "Next: your team's reference.": STORY.md rule 7), so the book is New there and the codex opens at it.
  // Each row: one sentence that starts "Ask", says what to ask and why it matters, at most 200 characters;
  // `from`: the step where the deck shows its example's way (a link, "How the deck does it"), left out
  // where no step shows it. The first group, the ones to ask in your first week, is exactly five rows (the
  // build checks all of it). The sources of each row are in NUANCE-AUDIT.md, "Sources for the rows".
  // Two rows are the owner's (2026-12-05): which stacks a merge starts (the example's push policy is
  // Spacelift's default, only the stacks whose folder changed, as where they work), and how one stack is
  // pointed at your branch (each stack has its own `RUNBOOK_REF`, changed and changed back) ----
  Deck.teamCheck = {
    at: "ticket.8",
    // (D167) and the example is a smaller version of a real setup (WORKPLACE.md: so nobody assumes its paths, keys and scripts)
    lead: "This deck's example is a smaller version of a real setup, and each team sets these up its own way. Ask a teammate these.",
    groups: [
      { title: "Ask in your first week", rows: [
        { from: "path.14", t: "Ask which of your stacks have autodeploy on, because on those a merge applies at once with no Confirm, so the pull request's plan is the last one a person reads." },
        // (D149) "a version range", which no step explains, said as what it does
        // (D166) the deck's own example is a range (job.9): the question is which one your code uses
        { from: "path.11", t: "Ask which stacks a config merge starts runs on, because Spacelift's push policy decides: only the stacks whose folder changed, or every stack, prod's too." },
        { from: "path.10", t: "Ask which checks must pass and who must review before each repo's pull requests can merge, because GitHub blocks a merge only where the repo's rules require it." },
        { from: "path.7", t: "Ask whether your __DECK_REPO_CONFIG_TITLE__ has a key check like the config check, and whether it runs on every pull request, because Terraform ignores a key that no code reads, with no error." },
        { from: "manual.1", t: "Ask where your team reads the Databricks audit log and whether you can open it, because people who are not admins need access first, and you want it before you are on call." },
      ] },
      { title: "Runs and checks", rows: [
        // (D158) the example's config check runs on every pull request (config-repo/.github/workflows/ci.yml);
        // in the real repos it exists on a learning branch only (FACTS-R8 section 4), so ask
        { from: "manual.1", t: "Ask which stacks have drift detection and how often, and whether it starts its own run to undo a change, because that run waits for a Confirm or, with autodeploy on, applies at once." },
        // (D149) "a check", the deck's word for what runs on a pull request ("jobs" are Databricks jobs)
        { from: "rename.0", t: "Ask whether a guard, such as a Spacelift plan policy or Terraform's `prevent_destroy`, stops a plan that would destroy something teams depend on, and read every plan anyway." },
        { from: "path.9", t: "Ask whether your team allows the Deploy button on a pull request's Spacelift check in GitHub, because it starts a tracked run of code that is not merged yet." },
      ] },
      { title: "Warehouses and access", rows: [
        // (D149) each word said in its row: `CAN_MANAGE` is the right to change a warehouse's settings and who
        // may use it (Microsoft's SQL warehouse ACLs: edit, modify permissions), so manual.0's change in the UI
        // is its example; `CAN_USE` is said by its own because-clause. An import, taught only in Go deeper, is
        // said in the story's words, Terraform's record (path.15, the link)
        { from: "manual.0", t: "Ask whether a warehouse's access is set in code, and who holds `CAN_MANAGE`, the right to change its settings and access, because they, its owner and Databricks admins can change it in the UI." },
        { t: "Ask who grants a team the right to read tables, because `CAN_USE` only lets a team run queries on a warehouse, and reading a table is a separate grant." },
        { from: "path.15", t: "Ask how your team brings a warehouse made in the UI into Terraform's record, because runbook code that does it runs in every environment, and the first plan changes what the entry gets wrong." },
      ] },
      // (D167) the shared code and the teams that use it (WORKPLACE.md: about a dozen teams' config repos share one
      // runbook repo and the modules; the runbook validates as well as the module; whether every environment runs the
      // same runbook code is not known of the real setup, so the example's way is said as the example's)
      { title: "Shared code and other teams", rows: [
        { from: "path.8", t: "Ask what your runbook's validations file checks and whether its rules match the __DECK_REPO_MODULE_TITLE__'s, because rules that disagree fail a plan where nobody expects it." },
        { from: "path.12", t: "Ask which runbook code each environment's stacks copy in, because here every stack copies `__DECK_BRANCH__`'s, and your team may keep prod on an older version." },
      ] },
      // (D156) a file's name is a team's choice (What's in each repo, "How the files get their names"); its
      // link, path.5, where the three repos are met (D180: path.3 was split; the file that reads the entries is path.6's)
      { title: "Files and their names", rows: [
        { from: "path.5", t: "Ask what your team's files are called: names are a choice, so learn yours (for example, which file reads the entries)." },
      ] },
      // the next level's: met once you have changed the shared code yourself
      { title: "Before you change shared code", at: "merge.2", rows: [
        { from: "merge.1", t: "Ask who starts and confirms UAT's and prod's runs after a runbook merge, and whether that merge needs its own change request, since it reaches prod at prod's next run." },
        { from: "job.11", t: "Ask how your team points one stack at your branch, and who changes it back, because while that stack's `RUNBOOK_REF` names your branch, a teammate's run of it uses your branch too." },
        { from: "job.9", t: "Ask whether your runbook code takes the module by a range, like `~> 1.0`, or by one exact version, because with a range each new release reaches every environment at its next run." },
        { from: "job.6", t: "Ask whether a check runs the module's tests on every pull request, and whether they use a stand-in (`mock_provider`), because tests without one can make real, billed things." },
        { from: "job.3", t: "Ask whether the stack's code commits a lock file, `.terraform.lock.hcl`, because without one each run takes the newest provider version the code allows." },
        { from: "job.11", t: "Ask which teams' config repos use your runbook code and modules, because a runbook merge reaches all of them, and a module release each one whose range takes it." },
      ] },
    ],
  };
  // ---- (D133) the checklist for a change: chapter 1's stages, in Trace the change's own words (T1's
  // stages: the build checks they are the same), each with what you do there. Planted at job.14, where the
  // entry's change has reached the warehouse's own page and the same change is next made in UAT, then in
  // prod (its caption): the moment a list to follow again is needed. Under the rows, Training's line on UAT
  // and prod (Deck.trainingAfter), so both say one thing. `t` at most 80 characters (the build checks) ----
  Deck.checklist = {
    at: "ticket.7",
    lead: "The stages your `data-science` entry met, first to last, and what you do at each. Any change to an entry meets them again.",
    rows: [
      // (D158) considered, named: what the change reaches and what it costs, before you start
      { stage: "The ticket", t: "Know what is asked (team, environment, values), who it affects and its cost." },
      { stage: "A branch and the entry", t: "Copy an entry that works, then look up its keys and their rules." },
      { stage: "The config check", t: "Run it yourself before the pull request: every key name must be known." },
      { stage: "The proposed run's plan", t: "Read every line: it should show your change and nothing else." },
      { stage: "A teammate's review", t: "A teammate reads your entry and its plan." },
      { stage: "The merge", t: "It starts the tracked run, in that environment only." },
      { stage: "Confirm", t: "A teammate reads the plan and confirms; only then does Databricks change." },
      { stage: "The warehouse's own page", t: "In Databricks, check that it is there, as asked." },
    ],
  };

  // ---- (D158) "A good change": the six qualities of a good change, the owner's production-grade mindset
  // (deck-work/final-review/GRADUATION.md: "every change is considered, designed, tested, hardened, resilient,
  // and easy to use, work with and maintain"; not shipping to prod). Planted by an event (STORY.md rule 7):
  // job.1, where the code turns out to need a change and you first design one; job.1's card lists them (30-
  // feature.js), so a row's words are job.1's: chapter 2's own change in plain words, no word taught after
  // it (the build checks; "tested" is the quality's own name). `short`: the row as job.1's card shows it on
  // a phone (one line). `go`: the step where the quality is shown, a link once that step is met, its words
  // (`say`) checked against that step. The practice ticket's ticket.2 opens the page as its review lens
  // (`lens`, 45-ticket.js). Nothing on it counts or ticks ----
  // (D169) `also`: more of the quality, from the jobs of maintaining, enhancing and optimizing Terraform code
  // (deck-work's GRADUATION.md, M4), each one sentence lit at the step that shows it (`at`), with a link where a
  // page shows it whole (`go`: { page }). Shown under the row's line once met; never counted or ticked ----
  Deck.goodChange = {
    at: "job.1",
    // (D159) the lead says first why a change needs these (WHY BEFORE HOW): every team's warehouses come from the
    // same code. `entry`: how the six apply to an entry like your own, for the practice ticket's lens (ticket.2)
    // (D177) which code, and what "each" is: "the same code" named none, and "Each is shown" pointed at qualities the
    // lead had not named. The entry line with its verb ("For an entry like your own:" had none)
    // ("the runbook and module repos": the page is planted at job.1, and a module is job.2's word)
    // (D183) the two repos by their own words, as path.4 names them, so another word set names them too (220 characters at most)
    lead: "Every team's warehouses come from the same code in the __DECK_REPO_RUNBOOK_TITLE__ and __DECK_REPO_MODULE_TITLE__, so a change to it must be safe for all of them. A good change has six qualities, and the `max_clusters` change shows each one.",
    entry: "An entry like your own needs them too: you consider its environment and cost, run the config check, read the plan, and know another pull request can undo it.",
    rows: [
      { name: "Considered", short: "what it changes and what it costs",
        // (D167) and for which teams: other teams' stacks use the same code (job.9's card, blast radius)
        t: "You know what it changes, for which teams and environments, and what it costs: each extra cluster is billed.",
        go: { at: "job.9", say: "How far a change reaches" },
        // (D169) optimize: a plan small enough to read (merge.2: a teammate's unrun change in yours)
        also: [{ at: "merge.2", t: "One change per pull request keeps its plan small enough to read every line." }] },
      { name: "Designed", short: "older entries keep working as today",
        t: "Older entries keep working: an entry with no `max_clusters` keeps 1 cluster, as today.",
        go: { at: "job.10", say: "A default that changes nothing" },
        // (D169) optimize: reuse, not copies (job.2's module); no needless replacement (job.13 lights `-/+` on the page
        // of a plan's symbols); maintain: an address kept (rename.1's caption and its `moved` block)
        also: [
          { at: "job.2", t: "The workspace module is reused, not copied, so a fix is made in one place." },
          { at: "job.13", t: "A setting changed in place beats one that forces a replacement, which remakes the whole thing.", go: { page: "reading a plan's symbols", say: "Replaced: `-/+`" } },
          // (STORY rule 11: "only with" was not true everywhere: a state move is another way; the block is the deck's)
          { at: "rename.1", t: "Terraform knows a warehouse by name; a `moved` block can keep it through a rename." }, // (D170)
        ] },
      // (D177) "shown to work before a real warehouse" left out the verb, and "those checks" pointed at nothing named
      { name: "Tested", short: "shown to work before a warehouse uses it",
        taughtLater: { tested: "The quality's own name, plain English: shown to work before it is used; job.6 teaches a test, the check you write" },
        t: "You show it works before it touches a real warehouse, with checks that stay in the repo for whoever changes it next.",
        go: { at: "job.6", say: "Tests on a stand-in" } },
      // (D177) a slip of what: an entry that asks for 40 ("A slip, such as 40 clusters, is refused" was clipped, and
      // wedged its example between commas)
      { name: "Hardened", short: "asking for 40 clusters is refused",
        // (one line on job.1's card at 1280 wide, as it was: "An entry that asks for 40 clusters by mistake is refused,
        // with a message that says what to fix." took two)
        t: "Asking for 40 clusters by mistake is refused, with a message on what to fix.",
        go: { at: "job.5", say: "A rule: 1 to 4 clusters" },
        // (D169) maintain: versions move on purpose (runbook versions.tf `>= 1.70, < 2.0`)
        // (D170) only what is on purpose: a provider 1.x arrives by itself (C2.12), a 2.0 waits for a pull request. No
        // numbers (job.9 teaches them) and no Terraform 1.5.7 (met at ticket.8, on How Spacelift runs your change)
        also: [{ at: "job.3", t: "A provider version that may break code never arrives by itself: it waits for a pull request." }] },
      { name: "Resilient", short: "there is a way back if it goes wrong",
        // (D167) with a range: revert the runbook change, publish a fixed release that the range then takes, or ask for
        // exactly the version that worked (main.tf 128: "Rolling back: ask for the exact version that worked"). Spacelift's
        // registry can also mark a version bad, so new consumers cannot download it (its module registry page; FACTS-R8 24):
        // Look it up's row says so, as a registry's own feature
        // (D177) "revert" is taught nowhere by job.1, and "ask for exactly the version" had no one asking ("publish", as it
        // was: a release is job.9's word, and this row is on job.1's card)
        // (D184) job.1's card shows this row, and a version is job.8's: the same three ways back in words met by job.1
        t: "If it goes wrong, you can undo the merge, put out a fix, or go back to the code that worked.",
        go: { at: "job.12", say: "The way back" },
        // (D169) maintain: one state per stack (stacks.tf 58-71), so a mistake stays where it was made
        also: [{ at: "path.15", t: "Each stack keeps its own state, so a mistake on one stack can't change what another made." }] },
      { name: "Easy to use, work with and maintain", short: "a team writes one line",
        t: "A team writes only `max_clusters: 3`, and the next person can read what each change did, and why.",
        go: { at: "job.9", say: "A release and its CHANGELOG line" },
        // (D169) enhance: what a version number says (CHANGELOG.md 3-8), and the CHANGELOG's "what to do" (2.0.0's)
        also: [{ at: "job.9", t: "A release's number says what kind of change it is, and its CHANGELOG says what to do." }] },
    ],
  };

  // ---- (D136) question kinds as roles on the team. Each of the seven kinds (`cat`, the build's list)
  // is a role, with a name and a small mark: the question's chip shows the mark and the name, and keeps
  // the plain kind as its tooltip and its accessible name (33-check.js), and (D137) in sight under the
  // name, since a phone has no tooltip: so the role adds flavour and hides no meaning. In the codex, "Your roles" (30-ui.js) lists them, each lit once a question of its
  // kind has been answered in this browser, right or not. No level and no count, ever. The order is
  // the one the story first asks each kind in (job.0's card, chapter 1's questions: C1.1, C1.10, C1.3,
  // C1.9; job.14's sheet: F3, C2.8, C2.11). The first five names are the owner's (PLAN.md section 7); the two kinds added later
  // (D107) take Mapmaker (How it connects: the codex's map of the repos) and Inspector (Which check
  // catches it: the checks). `mark`: one SVG path on a 16 by 16 grid, drawn as a line in the chip's ink.
  // `name` at most 14 characters (the build checks) ----
  Deck.roles = [
    { cat: "Where a change goes", name: "Pathfinder", mark: "M8 14V2M8 3.5h4.5L14 5l-1.5 1.5H8M8 8H3.5L2 9.5 3.5 11H8" },
    { cat: "How it connects", name: "Mapmaker", mark: "M2 4l4-1.5 4 1.5 4-1.5v9.5l-4 1.5-4-1.5-4 1.5zM6 2.5V12M10 4v9.5" },
    { cat: "Runs and confirming", name: "Gatekeeper", mark: "M2.5 14V6.5L8 2.5l5.5 4V14M1.5 14h13M6 14V9h4v5" },
    { cat: "Reading a plan", name: "Scout", mark: "M1.5 8S4 3.5 8 3.5 14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8zM10 8a2 2 0 1 1-4 0 2 2 0 1 1 4 0z" },
    { cat: "Finding a setting", name: "Scholar", mark: "M8 4.5C6.6 3.4 4.5 3 2 3.2v9.3c2.5-.2 4.6.2 6 1.3 1.4-1.1 3.5-1.5 6-1.3V3.2c-2.5-.2-4.6.2-6 1.3zM8 4.5v9.3" },
    { cat: "Which check catches it", name: "Inspector", mark: "M11 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0zM10 10l4 4" },
    { cat: "Before you merge", name: "Quartermaster", mark: "M2.5 5.2L8 2.5l5.5 2.7v5.6L8 13.5l-5.5-2.7zM2.5 5.2L8 8l5.5-2.8M8 8v5.5" },
  ];
  Deck.rolesLead = "Each kind of question is a role on the team. A role lights up here once you have answered a question of its kind.";

  // ---- (ROUND8.md D81) the codex's four tool cards: what each tool does on this platform, what it
  // never does, and the one mistake to watch for. Each row at most 70 characters (the build checks),
  // plain words, true to the story's steps. `zone` picks the card's colour: a district's own, or
  // "track" (the platform's teal) for Terraform, which has no district of its own. `at` (D84): the step
  // that teaches the last term the card leans on; until then the card is unlit, its name and "Not met
  // yet", as an unlit term is. `watchAt` (D106): the chapter 3 step where its mistake is met; until
  // then its "Watch for" row says only "Met in chapter 3", so chapter 1 shows no lesson not yet taught ----
  // (D148) each row true everywhere or saying where (STORY.md rule 11): Spacelift's "never" no longer calls
  // the apply a Confirm's (a stack with autodeploy on applies a tracked run by itself: Spacelift's stack
  // settings); Terraform's says what a destroy takes with it (a workspace's notebooks and jobs: Microsoft's
  // "Delete a workspace"); Databricks' names the UI changes a plan undoes, those to a setting the code sets.
  // (D160) `kindLine`: a line under a card's name on what kind of tool it is (GRADUATION.md: "Spacelift: the
  // runner: it runs the infrastructure code"), at most 70 characters, no full stop
  Deck.toolCards = [
    { name: "GitHub", zone: "github", at: "path.10",
      does: "Keeps the three repos; a pull request is checked, reviewed, merged",
      never: "Never changes Databricks by itself: a Spacelift run does that",
      watch: "A runbook merge starts no run: start one, then read the whole plan", watchAt: "merge.0" },
    // (D160) its kind, in a line under its name: what sort of tool it is, so the idea outlives the tool
    { name: "Spacelift", zone: "spacelift", at: "path.14", kindLine: "The runner: it runs the infrastructure code",
      does: "Runs Terraform for each stack: a plan first, then apply on Confirm",
      never: "Never applies a proposed run: only a tracked run can apply",
      watch: "Plan lines you didn't cause: find their owner before Confirm", watchAt: "manual.1" },
    // (D175) its kind, as the codex's How Terraform makes a change says it: the code says what should exist, and
    // Terraform works out the steps (GRADUATION.md: "Terraform: the infrastructure-as-code tool")
    { name: "Terraform", zone: "track", at: "path.15", kindLine: "The infrastructure-as-code tool: it works out the steps itself",
      does:"Compares the files, its record and what is real, then plans the gap",
      // (D149) the thing that has insides named: "a destroy takes what's inside it" read as a warehouse's data,
      // which Look it up says is safe. A workspace's notebooks and jobs go with it (the codex's workspace word)
      never: "Never edits what it doesn't track; a workspace destroy takes all in it",
      // (D180, the opening plan 6.4) kept: rewording it lost D149's point, and the row's first half is path.15's lesson
      taughtLater: { "a workspace destroy": "The card's example of what a destroy takes with it, a workspace's notebooks and jobs (D149); job.2 teaches the workspace in the story, and the dotted word says what it is" },
      watch: "A renamed entry: the plan destroys the old one and makes a new one", watchAt: "rename.0" },
    { name: "Databricks", zone: "databricks", at: "path.13",
      does: "Runs the SQL warehouses that answer each team's queries",
      never: "Never reads your YAML: Terraform tells it what the files say",
      watch: "A UI change to a setting the code sets: the next plan would undo it", watchAt: "manual.0" },
  ];

  // ---- (D107) the codex's safety net: every check and test a change meets, in the order it meets
  // them, each with what it catches and what it cannot, true to the steps and to example/ (the config
  // check: config-repo/scripts/check_config.py and .github/workflows/ci.yml; `terraform test`:
  // module-repo/tests/ for the rules and the warehouse itself, runbook-repo/stack-types/
  // databricks-service/tests/ for what the layer reads and hands on). `at`: the step that teaches it (the row is
  // unlit until then). `name` at most 32 characters, `catches` and `cant` at most 70, read after
  // "Catches" and "Can't" (the build checks). `Deck.safetyNetNote`: the one idea under the list ----
  Deck.safetyNet = [
    // (D109) taught at path.7, where you run it yourself; the pull request (path.9) runs it again. It
    // reads names only: a value outside its rule passes it (`size: Tiny`: FACTS-R8 section 13)
    { name: "The config check", at: "path.7",
      catches: "A misspelt key or broken indentation, before and on the pull request",
      // (D152) reported and left: the row says where the check runs again, and path.9 teaches it
      taughtLater: { "on the pull request": "The row says where the check runs again; path.9, two steps on, teaches the pull request" },
      cant: "Judge a value, or what a change does: a rename's destroy passes it" },
    { name: "`terraform test`", at: "job.6",
      // (D152) "before it is used": a release is job.9's word, and the row is lit at job.6
      catches: "The module's code breaking its rules, on a stand-in, before it is used",
      cant: "Show what real warehouses would change" },
    { name: "A teammate's review", at: "path.10",
      // (D152) "its preview", as path.9 says it: a plan is path.13's word, and the row is lit at path.10
      catches: "What a second reader sees in the change and its preview",
      cant: "Catch a line nobody reads: a missed destroy still merges" },
    { name: "Your branch's plan", at: "job.11",
      catches: "What your runbook code, and the module release it takes, change in __DECK_ENV_DEV__",
      // (D167) nor other teams' stacks, which the same runbook code reaches (blast radius, job.9)
      cant: "Show other environments' or teams' changes: read their plans too" },
    { name: "Confirm", at: "path.14",
      catches: "Anything a person sees in the plan, before it applies",
      cant: "Help if nobody reads: it is only as good as the reading" },
    { name: "The warehouse's own page", at: "ticket.7",
      catches: "A change that never arrived, after the run finished",
      cant: "See a change made after you looked" },
    { name: "Drift detection", at: "manual.1",
      catches: "A UI click on a setting the code sets, at its next scheduled check",
      cant: "Say who or what caused it, a click or an unrun merge: ask first" },
  ];
  // (D149) the two checks it is true of, named: the page's other rows (a review, a plan, Confirm, the
  // warehouse's own page, drift detection) do not test how a change is written
  Deck.safetyNetNote = "The config check sees how a change is written. A person reading its plan sees what it does.";
  // (D153) shown from the step that teaches its last word, the tests (job.6; a plan is path.13's): it showed
  // once any row was lit, so from the config check on it spoke of tests and a plan not met yet. The build reads it here
  Deck.safetyNetNoteAt = "rename.0";

  // ---- (D131) the codex's "How it connects": the three repos, what each holds and who reads it, then
  // how far a change in each reaches. A page to come back to, planted by an event (STORY.md rule 7):
  // path.12 (D180; it was path.5), where the service stack reads your merged entry and the runbook code that hands it on.
  // Its repo rows are words met by then (the module repo's code makes each warehouse and holds the rules: path.5's
  // codex word; the stacks watch the config repo: path.11's caption; each run takes a copy of the runbook code: path.12's).
  // Each reach row is lit at the step that says it (`at`: path.12, where every row the page shows is met; job.9's card
  // says all three, in these words), "Not met yet" until then. A question
  // whose term is "how it connects" opens the codex here. `holds` and `read` at most 80 characters,
  // `t` at most 96 (the build checks) ----
  Deck.repoMap = {
    at: "path.12",
    repos: [
      { name: "__DECK_REPO_CONFIG_TITLE__",
        holds: "Each environment's entries, in YAML: what each team asks for.",
        // (D132) each stack's project_root is its environment's folder (example/admin-wrapper/stacks.tf), and
        // (D148) the push policy starts a run only on a stack whose project root holds a changed file
        // (example/admin-wrapper/policies/deny_non_main_push.rego, Spacelift's default made explicit; it tracked
        // every push to main on every stack before): a merge starts runs only where a folder changed (it read
        // "watch it: a merge there starts a run")
        read: "Each environment's stacks watch its own folder: a change there starts a run." },
      { name: "__DECK_REPO_RUNBOOK_TITLE__",
        holds: "The code every environment runs: it reads each entry and hands it on.",
        read: "Each run copies in its code on `__DECK_BRANCH__`; no stack watches it." },
      { name: "__DECK_REPO_MODULE_TITLE__",
        // (D167) "its own rules": the runbook repo checks values too (validations.tf), and the module checks again
        holds: "The code that makes each warehouse, and its own rules for the values.",
        taughtLater: { rules: "Plain English here, as on path.8, whose screen shows the two rules in their own words; job.5 teaches the word" },
        read: "The runbook code, at the version it asks for." },
    ],
    // (D167) the four roles, as the owner's assistant put them (WORKPLACE.md, third batch: provider resources are what
    // Terraform can manage; modules put related resources behind a reusable interface; the runbook carries the team's
    // conventions and runs things; the config repos give each environment its values, so teams don't write Terraform),
    // in plain sentences, from the YAML down, each lit where the story teaches its part: the config repo and the
    // runbook code at path.12 (the page's own step), the module at job.2, the provider and its resource at job.3
    roles: [
      // (D168) one config repo is met by path.12: the sales team's own is told at job.11
      { what: "The config repo", at: "path.12", t: "Gives each environment its values, so a team writes YAML, not Terraform." },
      { what: "The runbook code", at: "path.12", t: "Carries your team's ways: it reads each entry, fills in what it does not set, and hands it on." },
      { what: "A module", at: "job.2", t: "Puts things made together, like a warehouse and who may use it, in one folder other code reuses." },
      { what: "The provider", at: "job.3", t: "Its resources are what Terraform can manage, such as `databricks_sql_endpoint`." },
    ],
    // (D167) an environment's stacks, each in one plain sentence where the story first needs them (job.2, where the
    // foundation stack is taught; WORKPLACE.md, second batch): the account stack has a lifecycle of its own, and the one
    // declared dependency is foundation → service (example/admin-wrapper/stacks.tf 80-97), so the three never run as one chain
    stacks: [
      { what: "The account stack", at: "job.2", t: "Makes the environment's groups of people, in runs of its own: no stack is set to wait for it." },
      { what: "The foundation stack", at: "job.2", t: "Makes the workspace itself, in Azure." },
      { what: "The service stack", at: "job.2", t: "Makes what is inside the workspace, such as warehouses, and runs after the foundation stack." },
    ],
    reach: [
      { what: "A config entry", at: "path.12", t: "Reaches one environment: the one whose folder it is in.",
        taughtLater: { reaches: "The plain verb, gets to; job.9 teaches reach, how far a change goes, where all three rows are lit" } },
      { what: "A runbook merge", at: "job.9", t: "Reaches every environment, at its next run, prod too." },
      { what: "A module release", at: "job.9", t: "Reaches each environment whose range takes it, at its next run." },
      // (D167) the teams row: other teams' config repos are their own, the runbook code and the module are shared.
      // (D168) some teams, named by one: the story's other teams (data science, reports) use your config repo. Lit at
      // job.11, where blast radius is taught
      { what: "Some teams", at: "job.11", t: "Sales, for one, keeps its own config repo; a runbook merge or a module release reaches it too." },
    ],
  };

  // ---- (D156) the codex's "What's in each repo": each repo's folders and files, as the example has them,
  // one plain line each on what the file holds and why it is a file of its own; then how the files get
  // their names. The owner, 2026-12-05, at Training's row "add it to the input in variables.tf, ... in
  // warehouses.tf": "Is warehouses.tf explained, or what the module project structure looks like or how it
  // is structured?", then "Does it explain how the files get their names? Is there a standard?" Planted by
  // an event (STORY.md rule 7): path.5 (D180; it was path.3), where the three repos are met together. Each row is lit
  // at the step that first shows or uses its file, or opens its repo for it (`at`): the config repo's whole folder at
  // path.5 (its files shown at path.3); the runbook's `config.tf` at path.6, the config check at path.7, the runbook's
  // `validations.tf` and the module's file of inputs at path.8, `main.tf` and the warehouses file at path.12 (its
  // screen shows them);
  // the module's other files at job.2, where the module is taught, `versions.tf` at job.3 (the provider's
  // version), its tests at job.6 and its CHANGELOG at job.9, where the story opens them; the runbook's other
  // files at job.10, where you open it to change it. `f`: the name as the repo shows it (a folder ends in
  // "/"), `d`: how deep it sits under the row before it, `link`: the row a file's name in the narration or
  // in Training means (a tap on it shows this row's line: 30-ui.js), `t`: one or two sentences. `names`:
  // the lines on how files get their names, each lit at its step (HashiCorp: FACTS-R8 section 19). The
  // three names the work copy's words.json can change are tokens; the line that says which are standard
  // names (`std`), and the line that says a name is not one of the guide's (`own`), are checked by the build
  // against them, so each stays true under any words.json ----
  Deck.repoFiles = {
    at: "path.5",
    lead: "Each repo is a folder of files. Each file holds one part of the repo, and its name usually says which, so anyone can find it.",
    repos: [
      { name: "__DECK_REPO_CONFIG_TITLE__", rows: [
        { id: "config.env-folder", f: "environments/__DECK_ENV_DEV__/", d: 0, at: "path.5",
          t: "One folder for each environment, so a change in this folder is __DECK_ENV_DEV__'s alone." },
        // (D180, the opening plan 6.4) without the workspace, which left chapter 1: dev's env.yml has `location` and
        // `vnet_cidr`, its region and its network
        { id: "config.env", f: "env.yml", d: 1, at: "path.5",
          t: "What the whole environment needs, such as its region and its network, apart from any team's files." },
        { id: "config.team-folder", f: "platform-team/", d: 1, at: "path.5",
          t: "Your team's folder; each registered team has one. Its warehouses file lists the warehouses you make, `data-science` among them." },
        // (config.tf builds its list of teams from every */team.yml and looks each warehouses file's folder up
        // in it: a folder with no team.yml fails the plan with "Invalid index", C1.8's capture)
        { id: "config.team", f: "team.yml", d: 2, at: "path.5",
          t: "Registers the team by its name. Warehouses in a team folder with no `team.yml` make Terraform stop with an error." },
        { id: "config.warehouses", f: "warehouses.yml", d: 2, at: "path.5", link: true,
          t: "Your team's warehouse entries: the file you change. Each registered team has its own, so one team's change touches only its own." },
        // (example/config-repo/environments/dev/README.md: the keys, their values, how to run the check)
        // (D158) easy to use: its table of the keys, its rows as the README has them (lines 31 to 33: the key and the
        // values it allows; its third column, what an entry with no such key gets, is chapter 2's, and its head,
        // line 29, names that column in the words D113 keeps off the page, so `head` is its first two cells' own
        // words), each row lit where the story can use it: `size` and `auto_stop_mins` at path.6, `max_clusters` at
        // job.13, where an entry first asks for it. `lines`: what the build checks is on show
        { id: "config.readme", f: "README.md", d: 1, at: "path.6",
          t: "Which keys an entry may use, their values, and how to check an entry yourself. GitHub shows it under the folder's files.",
          table: { source: "example/config-repo/environments/dev/README.md", lines: [[31, 33]], head: ["Key", "Allowed values"],
            rows: [{ line: 31, at: "path.6" }, { line: 32, at: "path.6" }, { line: 33, at: "job.13" }] } },
        // (.github/workflows/ci.yml runs this script on each pull request and each push to main)
        { id: "config.check", f: "scripts/check_config.py", d: 0, at: "path.7",
          t: "The config check, as a script of its own: the check you start is the very one GitHub starts by itself." },
      ] },
      { name: "__DECK_REPO_RUNBOOK_TITLE__", rows: [
        // (stack-types/<STACK_TYPE>/: one layer each, foundation and service; "part of an environment" is the
        // stack word's own, path.11's, so the row is said in words met at path.6)
        { id: "runbook.service", f: "stack-types/databricks-service/", d: 0, at: "path.6",
          t: "One folder of code for each part of an environment. This one reads the warehouse entries and hands them on." },
        { id: "runbook.parsing", f: "__DECK_FILE_PARSING__", d: 1, at: "path.6", link: true,
          t: "Reads the environment's YAML, so it is where you look up an entry's keys and the value a key gets when it is not set." },
        { id: "runbook.main", f: "main.tf", d: 1, at: "path.12", link: true,
          t: "What this code makes, and the line that hands the entries to the __DECK_REPO_MODULE_TITLE__'s code, at a version." },
        // (variables.tf: config_dir, and the four values the foundation stack's outputs pass in)
        { id: "runbook.variables", f: "variables.tf", d: 1, at: "job.10",
          t: "The values this code takes in from outside, such as what the foundation stack made." },
        { id: "runbook.outputs", f: "outputs.tf", d: 1, at: "job.10",
          t: "What this code hands back after a run, such as each warehouse's id." },
        // (versions.tf: required_version, required_providers, the empty azurerm backend, the two provider blocks)
        // (D166) validations.tf (D165): the runbook's own checks of each entry, before the module's call
        // (D167) lit at path.8 (D180), whose screen shows its list of sizes above the module's rule: the second of the
        // three checks, values, is both repos', on purpose (validations.tf 1-7)
        // (D168) and why both: this one's message names your file and entry; the module guards its input from any code
        { id: "runbook.validations", f: "validations.tf", d: 1, at: "path.8",
          t: "Its own checks of each entry, so a message names your file and entry. The __DECK_REPO_MODULE_TITLE__ checks again, for any code." },
        { id: "runbook.versions", f: "versions.tf", d: 1, at: "job.10",
          t: "Which Terraform and provider versions it needs, where its state is kept, and which Databricks the provider talks to." },
        { id: "runbook.tests", f: "tests/", d: 1, at: "job.10",
          t: "Its tests, which check on a stand-in what the code reads from an entry and hands on." },
        // (network.tf, storage.tf, workspace.tf: named as the style guide's own examples are)
        { id: "runbook.foundation", f: "stack-types/databricks-foundation/", d: 0, at: "job.2",
          t: "The foundation stack's code, which makes the workspace itself, in files named for what they make, such as `network.tf`." },
        // (D166) the account layer (D165): the environment's account groups, on a lifecycle of their own
        { id: "runbook.account", f: "stack-types/databricks-account/", d: 0, at: "job.2",
          t: "The account stack's code, which makes the environment's groups of people, in a run of its own." },
      ] },
      { name: "__DECK_REPO_MODULE_TITLE__", rows: [
        { id: "module.variables", f: "__DECK_FILE_MODULE_INPUTS__", d: 0, at: "path.8", link: true,
          taughtLater: { rules: "Plain English here, as on path.8, whose screen shows the two rules in their own words; job.5 teaches the word" },
          t: "The values this code accepts and the rules for them, so this one file says what an entry may ask for." },
        { id: "module.warehouses", f: "__DECK_FILE_MODULE_WAREHOUSES__", d: 0, at: "path.12", link: true,
          t: "The warehouses this code makes, one for each entry, each setting under the name Databricks uses for it, and who may use each one." },
        // (policy.tf: the single-node compute policy and who may use it)
        { id: "module.policy", f: "policy.tf", d: 0, at: "job.2",
          t: "A compute policy, which limits the clusters people start for themselves. It is not about warehouses, so it has a file of its own." },
        { id: "module.outputs", f: "outputs.tf", d: 0, at: "job.2",
          t: "What the module hands back to the code that uses it, such as each warehouse's id." },
        { id: "module.readme", f: "README.md", d: 0, at: "job.2",
          t: "What the module makes, how code uses it, what a warehouse may carry, and how to change the module." },
        { id: "module.versions", f: "versions.tf", d: 0, at: "job.3",
          t: "Which versions of Terraform and of the provider the module needs." },
        { id: "module.tests", f: "tests/", d: 0, at: "job.6",
          t: "The module's tests, files ending `.tftest.hcl`, which `terraform test` runs." },
        { id: "module.changelog", f: "CHANGELOG.md", d: 0, at: "job.9", link: true,
          t: "What each release changed, and what code that uses the module must do about it." },
      ] },
    ],
    // how the files get their names: Terraform requires none (the language's "Files and directories" page),
    // HashiCorp's style guide recommends some ("File names"), and the module structure page names a minimal
    // module's files and a README. Which of the deck's names follow the guide is said of the names as the deck
    // shows them (the build checks the three that are tokens)
    names: [
      { at: "path.5", t: "Terraform needs no particular file names: it reads every `.tf` file at the top of a folder as one, so the names are for people. A folder inside it is not read with them: Terraform uses it only when code asks for it." },
      { at: "job.2", t: "There is a standard, and it is a recommendation: the style guide of HashiCorp, the company that makes Terraform, names `main.tf` for what the code makes, `variables.tf` for what it accepts and `outputs.tf` for what it hands back." },
      { at: "job.2", t: "It names `terraform.tf` for the versions the code needs and, as code grows, files named for what they hold, such as `network.tf`, so it is clear where each thing is." },
      { at: "job.2", t: "HashiCorp's page on module structure suggests `main.tf`, `variables.tf` and `outputs.tf` in every module, even when empty, and a README; none of them is required." },
      { at: "job.2", std: ["main.tf", "__DECK_FILE_MODULE_INPUTS__", "outputs.tf"], t: "In these repos, `main.tf`, `__DECK_FILE_MODULE_INPUTS__` and `outputs.tf` are standard names. In the module, `__DECK_FILE_MODULE_WAREHOUSES__` and `policy.tf`, named for what they hold, stand in place of a `main.tf`." },
      { at: "job.2", own: ["__DECK_FILE_PARSING__"], t: "The name `versions.tf` is an older one for the guide's `terraform.tf`. The __DECK_REPO_RUNBOOK_TITLE__'s `__DECK_FILE_PARSING__`, which reads the entries, is not one of the guide's names: these repos chose it, so ask what your team calls its files." },
      { at: "job.6", t: "Tests are files ending `.tftest.hcl`, which `terraform test` finds in its folder and in a `tests` folder inside it." },
    ],
  };

  // ---- (D160) the codex's "How Spacelift runs your change": Spacelift as one picture, the team's newest and
  // biggest gap (deck-work/final-review/GRADUATION.md; the approved plan's M2). Until now it was taught in
  // pieces: the stack and the tracked run (path.11), the proposed run (path.13), Confirm and Discard (path.14), the
  // branch variable (job.11), a runbook merge that starts no run (job.12, merge.0), a failed run (merge.3), drift
  // detection (manual.1) and the statuses (deep.7, optional). Planted by an event (STORY.md rule 7): path.11 (D180; it
  // was path.5), where the stack first appears and your merge starts its run. Each row is lit at the step that first shows or
  // says it, "Not met yet" until then, so the page's shape is there from the start; a later step that lights a
  // row marks it New (30-ui.js runHtml). Every fact is the example's (example/admin-wrapper: stacks.tf,
  // contexts.tf, policies.tf and policies/*.rego, config/templates/databricks.yml, config/environments/dev.yml)
  // or Spacelift's documentation, quoted in FACTS-R8 section 21. `groups`: titled lists; `steps: true` draws
  // the list as one run's statuses in the order Spacelift shows them, numbered, with a strip of them above
  // (deep.7's meanings, moved up to the main path; deep.7 keeps its own). `id`: what a term's `see` and a
  // question's `see` name, so their link opens the page at that row. `name` at most 28 characters, `t` one or
  // two full sentences of 200 characters or fewer (the build checks), every word taught by its row's step.
  // `status: true`: a group of statuses that end a run early, each name drawn as the run screen's pill ----
  Deck.spaceliftRun = {
    at: "path.11",
    // why before how: what Spacelift is for, in the story's words (the tool card's kind line says "the runner")
    lead: "Spacelift is the runner: it runs Terraform for your team in one place, so your entry gets to Databricks the same way as each change before it, where the team can see it.",
    groups: [
      { title: "A stack", rows: [
        // stacks.tf 13-15: repository = the config repo, branch = main, project_root = environments/<env>
        { id: "stack", at: "path.11", name: "Repo, branch, folder",
          t: "A stack watches one repo, one branch and one folder: the __DECK_REPO_CONFIG_TITLE__, `__DECK_BRANCH__`, and an environment's folder, such as `environments/__DECK_ENV_DEV__`." },
        // locals.tf (environment x layer = one stack, from config/templates/databricks.yml), stacks.tf 5
        { id: "admin", at: "path.11", name: "The admin stack",
          t: "The stacks are made by code too: the admin stack's runs make each environment's stacks from one template, a file listing the stacks every environment gets." },
        // (D167) an environment's stacks and the one declared dependency (admin-wrapper/config/templates/databricks.yml:
        // account, foundation and service layers; stacks.tf 80-97: spacelift_stack_dependency, service on foundation, and
        // none for the account layer). Lit at job.2, where the foundation stack is taught; WORKPLACE.md: never one chain
        { id: "layers", at: "job.2", name: "An environment's stacks",
          t: "Each environment has three: the account stack makes its groups of people, the foundation stack its workspace, and the service stack what is inside it." },
        { id: "after", at: "job.2", name: "One runs after another",
          t: "Spacelift is told one thing about them: the service stack runs after the foundation stack. The account stack runs on its own, so the three never run as one chain." },
        // stacks.tf 21-23 and the template (foundation true, service false); dev.yml turns foundation off
        { id: "autodeploy", at: "path.14", name: "Autodeploy",
          t: "Autodeploy is a setting: with it on, a tracked run applies straight after its plan, with no Confirm. __DECK_ENV_DEV_CAP__'s stacks have it off, so a plan with changes waits there for a Confirm." },
        // stacks.tf 37-54: each stack's own RUNBOOK_REF, ignore_changes = [value] (the owner, 2026-12-05)
        { id: "branch-var", at: "job.11", name: "`RUNBOOK_REF`",
          t: "Each stack has its own `RUNBOOK_REF`, which names the __DECK_REPO_RUNBOOK_TITLE__ branch its runs copy in. To plan a branch, your team sets it on one stack, presses Trigger, then sets it back to `__DECK_BRANCH__`." },
      ] },
      { title: "What starts a run", rows: [
        // the push policy's track rule (14-17, 35-38): a push to the tracked branch that changes a file under
        // the stack's project root. Spacelift: "By default, any push to the tracked branch that changes a file
        // in the project root triggers a tracked run"
        { id: "start-merge", at: "path.11", name: "A merge",
          t: "A merge into `__DECK_BRANCH__` starts a tracked run on each stack whose folder it changed: a change in __DECK_ENV_DEV__'s folder starts runs on __DECK_ENV_DEV__'s stacks only." },
        // the push policy's propose rules (19-27, 41-44). Spacelift: proposed runs are previews; they plan only
        { id: "start-pr", at: "path.13", name: "A pull request",
          t: "A pull request that changes a file in a stack's folder gets a proposed run there: a plan only, which can't change anything." },
        // Spacelift: "Tracked runs can be triggered manually by the user"; job.11 presses it first
        { id: "start-trigger", at: "path.11", name: "The Trigger button",
          t: "The Trigger button on a stack starts a tracked run there with no merge, when nothing else would start a run." },
        // job.12's headline: "Your runbook merge starts no run, so you start one." (merge.0 asks it). (D161)
        // lit at job.12, the step that says it (job.11's note is about pull requests), and each repo as far as
        // it is true: a module merge reaches no stack until the runbook code asks for its tag (job.9's note:
        // the runbook code still asks for v0.2.1, so a Trigger then plans no changes). (D165) A release reaches every
        // stack whose range takes it, at its next run (content/captured-r8/init-after-module-release.txt)
        { id: "start-none", at: "job.12", name: "The runbook and module repos",
          t: "A merge into the __DECK_REPO_RUNBOOK_TITLE__ starts no run, because no stack watches it, so someone presses Trigger. A release of the __DECK_REPO_MODULE_TITLE__ reaches every stack whose range takes it, at its next run." },
        // Spacelift's drift detection: proposed runs on a cron schedule; with reconcile, a tracked run. The drift
        // word (manual.0) names it; manual.1 shows it at work
        { id: "start-drift", at: "manual.0", name: "Drift detection",
          t: "On a stack that has it on, drift detection makes a plan on a schedule to find drift. It can also be set to start a tracked run to undo the drift." },
      ] },
      // Spacelift's run states, in the order they happen (the 3D board's pads; 26-screens.js RUN_STATES):
      // Ready, Preparing and Confirmed pass in a moment and are not listed (the heading says "step by step")
      { title: "One run, step by step", steps: true, rows: [
        { id: "queued", at: "path.14", name: "Queued",
          t: "The run waits its turn: a stack works on one tracked run at a time. The run ahead is often left Unconfirmed: ask whoever started it to confirm or discard it." },
        // (D161) a run's other wait, on the foundation stack, is a note lit at job.2, where that stack is taught
        // contexts.tf 79-86, before_init: Spacelift's Initializing ("Run's workspace is currently initializing")
        { id: "init", at: "path.12", name: "Initializing",
          // (D161) the code on main only: a stack naming another branch is job.11's (the RUNBOOK_REF row)
          t: "A hook, a few commands the stack runs before Terraform starts, copies the __DECK_REPO_RUNBOOK_TITLE__'s code on `__DECK_BRANCH__` in, beside the entries." },
        { id: "planning", at: "path.13", name: "Planning",
          t: "Terraform works out the plan: what it would add, change or destroy. Nothing changes yet, and a proposed run stops after this." },
        // Spacelift: "Planned successfully, but run reports changes. Waiting for the user to review"; a run with
        // no changes "transitions directly from planning to finished state"
        { id: "unconfirmed", at: "path.14", name: "Unconfirmed",
          t: "The plan has changes, so the run waits for a teammate to read it and press Confirm or Discard. A plan with no changes skips this and finishes." },
        { id: "applying", at: "path.14", name: "Applying",
          t: "Terraform makes the plan's changes in Databricks." },
        // (D161) what Finished means, at path.14; C2.3's lesson (Finished alone proves nothing arrived) is the
        // note lit at job.14, the step that teaches it
        { id: "finished", at: "path.14", name: "Finished",
          t: "The run ended with no error, and the plan's changes are made." },
      ] },
      { title: "Or it stops early", status: true, rows: [
        { id: "discarded", at: "path.14", name: "Discarded",
          t: "Someone pressed Discard: the plan was thrown away, and nothing changed." },
        // Spacelift: Failed is terminal. Lit at merge.4, whose caption says it ("the stack is not blocked"), the
        // step after the failure (merge.3 teaches the log, and its jump line keeps leading to Look it up: D134)
        { id: "failed", at: "failed.1", name: "Failed",
          // (D161) "nothing waits on": true of a proposed run too (merge.3's), which never held the stack
          t: "An error stopped the run, and its log says where and why. Nothing waits on a failed run, so a new run can start once the cause is fixed." },
      ] },
      // (D161) what no step of the story shows, lit at ticket.8 with Check how your team does it: a stack's
      // other settings, its contexts and its policies, true of the example and asked of your team's own
      { title: "For your team's own stacks", last: true, rows: [ // last: drawn after the notes, which are about one run
        // stacks.tf 17 (terraform_version), 23 (autodeploy), the environment variables 26-76
        { id: "settings", at: "ticket.8", name: "Settings",
          // (D169) maintain: the version moves on purpose (stacks.tf 19 is the admin stack's code; the policy below holds
          // a run on any other version for a teammate)
          t: "A stack's other settings say how it runs, such as its Terraform version, 1.5.7; the entries in its folder say what to make. A newer Terraform is a pull request to the admin stack's code." },
        // contexts.tf: the credential context (autoattach:azure) and the runbook context (autoattach:terraform)
        { id: "contexts", at: "ticket.8", name: "Contexts",
          t: "A context is a set of shared values and commands that stacks attach: here one holds what each run needs to sign in to Azure and Databricks, and one copies the __DECK_REPO_RUNBOOK_TITLE__'s code in." },
        // policies.tf: the push policy (deny_non_main_push.rego 14-48) and restrict_terraform_version.rego
        // (pinned 1.5.7; any other version waits for one approval: the story's teammate, STORY.md's people)
        { id: "policies", at: "ticket.8", name: "Policies",
          t: "Policies are short pieces of code each run must pass. Here one lets a push start a run only on a stack whose folder changed, and one holds a run on another Terraform version until a teammate agrees." },
      ] },
    ],
    // under the lists: the other lock, Terraform's own on state (FACTS-R8 section 6; H3's capture names "Who:")
    notes: [
      // (D176) the Terraform page's provider row (lit at job.3) points here as "Spacelift's Initializing": this is what
      // it finds. Spacelift's Initializing runs the before_init hooks, then `terraform init`
      // (content/captured-r8/init-after-module-release.txt: "Initializing provider plugins...")
      { id: "init-provider", at: "job.3", t: "After the hook, Initializing runs `terraform init`, which installs the provider the run uses." },
      { id: "lock", at: "path.15", t: "Terraform also locks state, its record, during a run, so two runs never write it at once. A run that finds it locked stops with an error that says who holds the lock." },
      // (D161) deep.7's other cause of Queued: stacks.tf 78-86 (the service stack depends on the foundation stack)
      { id: "queued-foundation", at: "job.2", t: "A service stack's run also shows Queued while a run on its environment's foundation stack is still going, because the service stack runs after it." },
      // (D161) C2.3's lesson, at job.14, the step whose note says only the warehouse's page proves the change
      { id: "finished-proof", at: "ticket.7", t: "A run whose plan had no changes says Finished too, so Finished alone doesn't prove your change arrived: check the warehouse's own page." },
    ],
  };

  // ---- (D175) the codex's "How Terraform makes a change": the model of infrastructure as code, once, in plain words
  // (the owner, 2026-12-06, after reading another assistant's account of how Terraform works: "is this ever
  // explained?" It was not, only in pieces: path.12's "HCL is Terraform's language", the module word's `.tf` files, the
  // provider word, apply, state, the Spacelift page's Initializing row, and Go deeper's "data source: a read-only
  // block" with "block" never taught). The part of the job that outlives the tools (deck-work/final-review/
  // GRADUATION.md: agnostic means foundational awareness, naming no other tool). Shaped like How Spacelift runs your
  // change: why first (the lead), then rows, each lit where the story first shows or says it, "Not met yet" until
  // then, and New on a later step that lights it. Planted by an event (STORY.md rule 7): path.12 (D180; it was path.5),
  // where the stack runs the runbook code and its narration names HCL. Every row is true of the example (content/FACTS-R8.md section 29 gives
  // each file and line) and of HashiCorp's or Databricks' own docs, quoted there:
  //   what      "The Terraform language is declarative, describing an intended goal rather than the steps to reach
  //             that goal." (developer.hashicorp.com/terraform/language)
  //   hcl       "Code in the Terraform language is stored in plain text files with the .tf file extension."; "A block
  //             has a type"; "Each block type defines how many labels must follow the type keyword."; "An argument
  //             assigns a value to a particular name" (language/files, language/syntax/configuration). The block
  //             read part by part is example/module-repo/warehouses.tf lines 4-8, drawn from the file itself
  //   provider  "Terraform relies on plugins called providers to interact with cloud providers, SaaS providers, and
  //             other APIs."; `terraform init` "will automatically find, download, and install the necessary provider
  //             plugins" (language/providers, cli/commands/init; content/captured-r8/init-after-module-release.txt:
  //             "Installing databricks/databricks v1.141.0"); "The goal of the Databricks Terraform provider is to
  //             support all Databricks REST APIs" (learn.microsoft.com/azure/databricks/dev-tools/terraform/). Signed
  //             in as the deployment service principal, its secret or token from a Spacelift context, nothing secret in
  //             the code (runbook-repo/stack-types/databricks-service/versions.tf 16-30; admin-wrapper/contexts.tf 6-60)
  //   plan      `terraform plan` "Reads the current state of any already-existing remote objects", "Compares the
  //             current configuration to the prior state", "Proposes a set of change actions" (cli/commands/plan)
  //   apply     "executes the operations proposed in a Terraform plan"; state: "it records the identity of that remote
  //             object against a particular resource instance" (cli/commands/apply, language/state)
  // `code`: lines of an embedded example file, never retyped, and what each part of them is (`reading`: each `find` a
  // piece of the lines, the build checks). `name` at most 28 characters, `t` one or two full sentences of 200 or fewer,
  // every word taught by its row's step (the build checks, as for the Spacelift page) ----
  Deck.terraformModel = {
    at: "path.12",
    // why before how: what the model spares a team, tied to the story's warehouse
    // (D176) "So no step can be skipped or forgotten" was true only of the steps inside one apply: a run itself can be
    // forgotten (job.12, merge.2), so the lead says what the model spares a person, and of each run
    lead: "Nobody writes the steps that make your warehouse: each run, Terraform works them out from code that says what should exist. So nobody has to remember them.",
    groups: [
      { title: "What the code says", rows: [
        // the general idea, said once, naming no other tool (GRADUATION.md: awareness, not other tools)
        { id: "what", at: "path.12", name: "What, not how",
          t: "The code says what should exist, such as one warehouse for each entry. Terraform works out how from what exists now; infrastructure as code works this way, whatever the tool." },
        // warehouses.tf 4-8: the block's type, its two labels, its settings (path.12's screen shows its line 10)
        { id: "hcl", at: "path.12", name: "HCL, in `.tf` files",
          t: "Terraform code is written in HCL, in files whose names end `.tf`. Each piece is a block: its type, then its labels, then its settings between braces, each `key = value`.",
          code: { source: "example/module-repo/warehouses.tf", lines: [[4, 8], 23], // (its closing brace after a "⋯")
            head: "__DECK_REPO_MODULE_TITLE__ · __DECK_FILE_MODULE_WAREHOUSES__, the block that makes each warehouse:",
            reading: [
              { find: "resource", t: "the block's type: something Terraform makes and keeps track of" },
              { find: "\"databricks_sql_endpoint\"", t: "its first label, the kind of thing: a SQL warehouse" },
              { find: "\"team\"", t: "its second label: the name Terraform knows it by" },
              { find: "for_each", t: "a setting Terraform reads itself: one warehouse for each entry" },
              { find: "name", t: "and the warehouse's own settings, each `key = value`" },
            ],
            taughtLater: { resource: "The block's type, quoted from the code, and its line says what it is: something Terraform makes and keeps track of. Job.3 teaches the word" } } },
      ] },
      { title: "What happens in each run", rows: [
        // lit at job.3, where the provider is taught; "API" is taught there (it was Go deeper's deep.1)
        { id: "provider", at: "job.3", name: "The provider",
          t: "Terraform installs it at `terraform init`, as a run starts (Spacelift's Initializing). It turns each change into requests to Databricks' API, signed in as the stacks' own account, not as you." },
        // path.15's note says it: "Each plan compares the file, the record and the warehouse."
        // (D176) "the files", as path.15's screen and the Terraform tool card name the first of the three ("the code"
        // read as another thing beside path.15's "the file"); and a difference counts only in what the files set: a
        // setting they don't set takes whatever Databricks has (an optional, computed setting: FACTS-R8 section 29)
        { id: "plan", at: "path.15", name: "A plan compares three things",
          t: "It compares the files, what state recorded, and what Databricks now has for each thing state lists. Each difference in what the files set becomes a line of the plan; with none, it says `No changes`." },
        { id: "apply", at: "path.15", name: "Apply, then state",
          t: "Apply asks Databricks to make each change in the plan. State then records what came back, such as each warehouse's id, for the next plan to compare." },
      ] },
    ],
    // under the lists: the plan's third thing at work, where the story shows it (manual.1: a click in the UI, and the plan
    // that puts the file's value back)
    notes: [
      // (D176) only a setting the files set: a UI change to one they don't set gives no plan line, and no apply undoes it
      { id: "drift", at: "manual.1", t: "So a setting the files set, changed in the UI, shows up as a line of the next plan: Databricks no longer matches the files, and the apply would put the files' value back." },
    ],
  };

  // ---- (D146) the codex's "Reading a plan's symbols": the mark at the start of a plan's line, read at two
  // levels (the owner, at H4 in version 50: "Isn't this ~ a symbol for in place change?"). A resource's
  // line says what happens to the whole thing; each setting's line under it has a mark of its own, for
  // that one value, so a `~` setting line stands in a change in place and in a replacement alike. The
  // marks are HashiCorp's ("Understand plan output", the `terraform plan` page: + create, - destroy, ~
  // update in-place, -/+ destroy and then re-create); `# forces replacement` and "must be replaced" are
  // how a plan prints a replacement (content/captured-r8/sample-foundation-plan-replace.txt, typed in that
  // form). Why a setting forces one: Terraform "destroys and re-creates resources whose arguments have
  // changed but cannot be updated in-place due to remote API limitations" (its "Resource behavior" page);
  // the azurerm page says of infrastructure_encryption_enabled "Changing this forces a new resource to be
  // created."; Microsoft: "You must enable infrastructure encryption at workspace creation; you cannot add
  // infrastructure encryption to an existing workspace." A warehouse's max clusters and auto stop change
  // in place (plan-max-clusters-3.txt, plan-hand-change.txt). Planted at the first plan you read
  // (path.13: STORY.md rule 7, an event); each row lit at the step that shows its mark: `+` at path.13
  // (plan-create.txt), the two `~` at job.13 (plan-max-clusters-3.txt), and with them `-/+`, the other
  // half of "in place"; `-` at rename.0 (plan-rename-key.txt), and the rename's difference at rename.1,
  // where the `moved` block is taught. Every row one full sentence; the build checks the lengths. The word
  // "resource" is job.3's: what path.13 lights says "it" and "a warehouse", and `resource` only as the line's own word ----
  // (D147) The reviews of D146. The lead no longer says every line starts with a mark: a `#` line, the
  // summary and a setting that does not change have none (plan-max-clusters-3.txt lines 10, 12 and 13), and
  // the page's word is "symbol", the plan's own ("Resource actions are indicated with the following
  // symbols") and its title's. `# forces replacement` is shown where it stands, at a line's end, and its
  // row names the line that says `-/+` (it said "its line", which could be the setting's). The note holds
  // only for the line that ends `# forces replacement`: the sample's other `~` lines in the same `-/+`
  // (id, workspace_id, workspace_url, storage_account_name, "-> (known after apply)") change because of the
  // replacement and do not cause it. The resource's `-` is lit at job.13 with `-/+`, which is explained by it
  // (it stood "Not met yet" over it); rename.0 still shows the first `-` on screen
  Deck.planSymbols = {
    at: "path.13",
    lead: "A symbol at a line's start says what happens: on a `resource` line, to the whole thing; on a setting line, to that one value. A setting with no symbol keeps its value.",
    taughtLater: { resource: "Quoted from the plan, as path.13's screen quotes it, where its plain words say the line is the new warehouse; job.3 teaches the word" },
    resource: [
      { mark: "+", at: "path.13", t: "Terraform will make it: it does not exist yet." },
      { mark: "~", at: "manual.1", t: "Terraform will change it in place: the same warehouse stays, and only the settings marked under it change." },
      // (D149) "gone for good" said where it is true: Databricks can restore a deleted warehouse within 14 days
      // (Look it up), but no Terraform run brings back what it destroyed
      { mark: "-", at: "rename.0", t: "Terraform will destroy it, and no Terraform run brings it back." },
      { mark: "-/+", at: "job.13", t: "Terraform will destroy it, then make a new one in its place; the `#` line over it says `must be replaced`." },
    ],
    setting: [
      { mark: "+", at: "path.13", t: "This setting gets its first value: in a warehouse being made, every setting is marked `+`." },
      { mark: "-", at: "rename.0", t: "This setting loses its value, `-> null`: in a warehouse being destroyed, every setting is marked `-`." },
      { mark: "~", at: "manual.1", t: "This setting's value changes, old -> new; the `resource` line above it says if that happens in place or in a new resource." },
      { mark: "… # forces replacement", at: "job.13", t: "At the end of a setting line, it says this setting can't change on a resource that already exists, so the `resource` line above it says `-/+`." },
    ],
    note: [
      { at: "job.13", t: "So a setting line marked `~` can stand inside a resource marked `-/+`: its value changes, and when its line ends `# forces replacement`, that change is what forces the new resource." },
    ],
    why: [
      { at: "job.13", t: "This is how Terraform works: each kind of resource has settings that are fixed once it is made, and the provider's page says so of each: \"Changing this forces a new resource to be created.\"" },
      { at: "job.13", t: "Which settings depends on the resource and the cloud: Azure lets a workspace's infrastructure encryption be chosen only when it is made; a warehouse's max clusters and auto stop change in place." },
      { at: "job.13", t: "A workspace made again is a new one: the old one's notebooks and jobs are deleted with it, for good. Don't change such a setting; if it must change, plan the move to a new workspace with your team." },
      { at: "rename.1", t: "A renamed entry is different: its name changes, so the plan has a `-` for the old warehouse and a `+` for a new one. A `moved` block keeps the warehouse; it can't help a setting that forces a new resource." },
    ],
  };

  // ---- (D125) "Where is the problem?": one way to look at every problem, planted when the first
  // thing goes wrong in the week on call (merge.0) and used at each problem after it (a step's `layer`
  // lights its row on the strip under the headline; the strip opens this page). The layers a change
  // passes through, in that order: what goes wrong in each, and what a failed run's log says when it
  // is that layer (`log`, true to the captures: check-config-mistyped-key.txt, test-service-fail.txt,
  // plan-refused-zero.txt, H3's state lock). `zone`: the district the layer lives in (the platform's
  // teal for Terraform's own record). `routine`: the same five questions for every problem. `before`:
  // the habits chapter 2 names where it uses them (a step's `habit`), each lit once its step is met.
  // The build checks the lengths ----
  Deck.ladder = {
    at: "failed.0",
    rows: [
      { id: "config", name: "Configuration", zone: "github",
        what: "The YAML entry: a key, a value or its indentation is wrong.",
        log: "The config check names your file and the key it does not know." },
      { id: "checks", name: "Checks", zone: "github",
        what: "The config check, `terraform test` or a review stops the change.",
        taughtLater: { "terraform test": "A command's name, on the page that lists every check; job.6, in the next level, teaches it", "A failed test names its test file": "The same command's output: plain English, a test is a check; job.6 teaches it" },
        log: "A failed test names its test file and the run inside it." },
      { id: "spacelift", name: "Spacelift", zone: "spacelift",
        what: "The stack and its runs: no run started, a run queued, a Confirm unread.",
        log: "The stack's list of runs says which run waits, and who started it." },
      { id: "runbook", name: "Runbook code", zone: "github",
        what: "It reads the entry, fills in what it does not set and passes it on.",
        log: "An error on config.tf, or on main.tf with no __DECK_REPO_MODULE_TITLE__ rule under it." },
      // (D169) on call, "what changed?": the module's CHANGELOG says, release by release (its rules are its log line's)
      { id: "module", name: "The __DECK_REPO_MODULE_TITLE__", zone: "github",
        what: "It checks the values it gets, then makes the warehouse.",
        log: "“validation rule at .terraform/modules/…” is the __DECK_REPO_MODULE_TITLE__'s." },
      { id: "state", name: "State", zone: "track",
        what: "What Terraform already tracks: a renamed entry, drift, a locked record.",
        // (D152) reported and left: the page is planted on Monday with the whole week's layers
        taughtLater: { drift: "One of the week's problems, named on the page planted on Monday; manual.0, on Tuesday, teaches it where it happens" },
        log: "“Error acquiring the state lock” is the state." },
      { id: "cloud", name: "Provider and cloud", zone: "databricks",
        what: "Databricks and Azure: access, limits and their own errors.",
        taughtLater: { Provider: "The row's short name; its own line says what it covers, Databricks and Azure, and job.3 teaches the word" },
        log: "An error from Databricks itself, such as a name already taken." },
      { id: "verify", name: "Verify", zone: "databricks",
        what: "The warehouse's own page shows a setting that never arrived.",
        log: "No error: the run finished, and the page says what is real." },
    ],
    routine: [
      "Which layer is the problem in?",
      "What is the evidence: the line, the run or the page?",
      "What is the likely cause?",
      "What is the safe next step? Often: don't Confirm, Discard, ask.",
      "Who owns it: you, your reviewer, the __DECK_REPO_MODULE_TITLE__'s team or cloud admins?",
    ],
    // (D154) each habit, drawn on its step as "Before you merge", says what it counts: "before any entry asks"
    // (asks for what?), "before it merges" (a value does not merge; its change does), "start its run" (a
    // runbook merge has no run)
    before: [
      { at: "job.5", t: "Change the module, then the runbook code, before any entry asks for the option." },
      { at: "job.7", t: "Give a new option a rule and tests, so a bad value fails before its change merges." },
      // (D166) no "minor version" (untaught), and the condition H29 teaches: only a stack whose range takes it
      // (D167) backward compatible, the word job.9 teaches: a release the range takes by itself must change nothing
      { at: "job.9", t: "Keep a release backward compatible: every stack whose range takes it gets it at its next run." },
      { at: "job.10", t: "Give a new option a default that changes nothing, so older entries keep working." },
      // (D167) the owner's assistant (WORKPLACE.md): before a shared change merges, find who uses it, keep it backward
      // compatible, and read plans for more than one team. job.11, where the caption names every team's environments
      // (D168) what the learner can do: one branch's plan shows one stack (the Spacelift page's RUNBOOK_REF row)
      { at: "job.11", t: "Find which teams use the runbook code: your plan shows one stack, so ask them to read theirs." },
      { at: "job.12", t: "After a runbook merge, start a run yourself and read every line." },
    ],
  };

  // ---- (ROUND8.md D83) Training: your first feature. Chapter 2 done for real, in the learner's own
  // dev (sandbox) environment: the real steps of shipping a new warehouse option, in the story's
  // order, each a box to tick (kept in this browser), one plain line, and the step that taught it
  // (`at`, a step id). `ask`: the team's own way is still to confirm (FACTS-R8 10.7), so the row
  // says "Ask your team how". `do` at most 52 characters, `how` at most 120 (the build checks)
  // (D116) the rows name the module repo: followed as they stood (a runbook branch, "a default and a
  // rule", the tests), a new option's setting never arrives: the plan says No changes while the config
  // check passes (content/captured-r8/plan-max-clusters-lost.txt), and the rule and its refused-value
  // test cannot be written in the runbook repo at all. Ids and order kept; the module's branch, its
  // release and the version's move get rows of their own once steps teach them ----
  // (D117) in the order the change is made: the setting, the module (its lines, its tests, its release),
  // the runbook code (a branch, the default, the version's move, the pull request, your branch's plan,
  // the run), the entry, the proof. Three new rows, each taught by its own step: `module`, `release`,
  // `version`. The other ids are as they were (a tick is kept under its id); `branch` stands where the
  // runbook work now starts, and `option` is the default alone (the module's part is `module`'s)
  Deck.training = [
    { id: "registry", test: "F3", at: "job.3",
      do: "Find the setting on the provider's Registry page",
      how: "On the Terraform Registry, open `databricks_sql_endpoint` at your runs' version: a run's log names it." },
    { id: "module", at: "job.5",
      do: "In the __DECK_REPO_MODULE_TITLE__: accept the option, then set it",
      // (D158) maintain: the module's README has a table of what a warehouse may carry (module-repo/README.md,
      // "What a warehouse may carry (0.3.0)"), so a new option gets its row there in the same change
      how: "On a branch: accept it in `__DECK_FILE_MODULE_INPUTS__` with its rule, set it in `__DECK_FILE_MODULE_WAREHOUSES__`, and add it to the README's table." },
    { id: "tests", test: "C2.8", at: "job.6",
      do: "Run the __DECK_REPO_MODULE_TITLE__'s tests: `terraform test`",
      how: "In the __DECK_REPO_MODULE_TITLE__, one case each: no `max_clusters` gives 1, a normal value (3) gives 3, the rule refuses 5." },
    // (D169) Test yourself: C2.15 (why a stack takes a release, not a branch; C2.10 is retired)
    { id: "release", test: "C2.15", at: "job.9",
      do: "Release the module: a version, a CHANGELOG line",
      // (D158) maintain. (D159) what its CHANGELOG line really says (CHANGELOG.md 0.3.0: what was added, that an
      // entry with no max_clusters gets 1); that it reaches nothing until the runbook code asks is the version row's
      // (D167) a range takes it by itself, so the number says it breaks nothing and the CHANGELOG line tells each team
      how: "After its pull request merges, as `1.1.0`: it adds and breaks nothing. Its CHANGELOG line tells each team what changed." },
    { id: "branch", at: "job.10",
      do: "Make a branch in the __DECK_REPO_RUNBOOK_TITLE__",
      how: "The service stack's code reads the option, so its runbook change starts on a branch of its own." },
    // (D162) Test yourself: the option row tests C2.14 (why the default must change nothing), the run row
    // C1.11 (which merge starts a run: F9 is retired)
    // (D163) the version row C2.10 (what a release changes until the runbook code asks for its version; it
    // was Hard's H29, which a Normal learner met with Hard's withheld clue), the log row C3.7 (a failed
    // apply's log: what finished; C3.9, a state lock, tested no part of the row's "how")
    { id: "option", test: "C2.14", at: "job.10",
      do: "Read the option, with a default that changes nothing",
      how: "`try(w.max_clusters, 1)` in `__DECK_FILE_PARSING__`: an entry that doesn't set it keeps 1 cluster, as today." },
    // (D169) C2.15: what the range lets each stack's run take, against a branch (C2.10 is retired)
    // (D170) no Test yourself: C2.15 asks about a branch, not what a range takes, and the release row tests it already
    // (D173) taught at job.8, where line 131's range is met (it was the default's step, which said `main.tf` stays)
    { id: "version", at: "job.8",
      do: "Check the module's range takes your release",
      // (D118) whose plan: the entry's, once an entry asks ("the plan says No changes" read as a failure
      // sign, two rows before No changes is what the run row tells you to expect)
      how: "`~> 1.0` in `main.tf` takes any 1.x. A run before your release, or a range without it, drops `max_clusters: 3`." },
    { id: "pr", at: "job.11",
      do: "Open the runbook pull request",
      how: "Say what the option does and that the module's tests pass; a teammate reviews it. It gets no plan." },
    { id: "branchplan", at: "job.11",
      do: "See your branch's plan before you merge",
      how: "On __DECK_ENV_DEV__'s service stack, set `RUNBOOK_REF` to your branch, trigger, read the plan. Discard it if it waits; set it back." },
    { id: "run", test: "C1.11", at: "job.12",
      do: "Merge, then start the run yourself",
      how: "Your merge reaches every environment, prod too, but starts no run. Start __DECK_ENV_DEV__'s service stack run: expect `No changes`." },
    { id: "plan", test: "F4", at: "merge.2",
      do: "Read the whole plan before anyone confirms",
      how: "Your lines, and any you didn't cause: find who owns each one and ask them to read it." },
    // (D109) the look-up and your own run of the check, in path.6's and path.7's words; its Test yourself is C1.10
    { id: "entry", test: "C1.10", at: "job.13",
      do: "Add the option to a team's entry",
      how: "Look up its key in the __DECK_REPO_RUNBOOK_TITLE__'s code, run the config check yourself, then open a config pull request." },
    { id: "confirm", test: "C1.2", at: "path.14",
      do: "A teammate confirms its plan",
      how: "Read it together first: one warehouse changed in place, up to 3 clusters." },
    { id: "page", test: "C2.3", at: "job.14",
      do: "Check the warehouse's own page",
      how: "In Databricks its Scaling says max 3. A run also says Finished when its plan said `No changes` and sent nothing." },
    // (D125) last: the skill chapter 3 teaches at merge.3, what to read a failed run's log for, for
    // when a run of this feature fails
    { id: "log", test: "C3.7", at: "failed.0",
      do: "Read a failed run's log",
      // ((D134) "the lines under `Error:`", as merge.3 and the word "log" name it)
      how: "Find where it stopped (planning or applying), the lines under `Error:` and whose file they name, and what finished." },
  ];
  // (D84) what comes after the sandbox: real UAT and prod work, done with the team, so it is a plain
  // line under the list, not a box to tick alone
  Deck.trainingTrace = { id: "option-path", trace: true, at: "merge.2", tasks: ["T11"], tasksHard: ["T3", "T11"],
    do: "Put a setting's path in order",
    how: "Order the places `max_clusters` passed through, from the entry to Databricks." };
  // the short list Mission complete ends on, for a real first ticket. The whole one is the codex's (Deck.checklist)
  Deck.firstTicket = {
    title: "For your first real ticket",
    rows: [
      "Ask which stack makes the warehouse, and which file that stack reads.",
      "Copy an entry that works, then change only what the ticket asks for.",
      "Run your team's config check, if it has one, before you open the pull request.",
      "Read every line of the plan. If a line is not yours, find its owner first.",
      "Ask a teammate to review the change, and later to confirm its run.",
      "Open the warehouse's own page, check it has what was asked, then tell the person who asked.",
    ],
    note: "Your team may give you a practice space first, called a sandbox. It can work differently: your edit to the file may not change the warehouse by itself. Ask your reviewer to read the run's log with you.",
  };
  Deck.checklistAfter = "Then, with your team: UAT, then prod, one pull request each. Ask a teammate what else prod needs before you open its pull request.";
  Deck.trainingAfter = "Then, with your team: UAT, then prod, one pull request each. Prod's also needs a change request; DevOps merges it and confirms its run.";
  // (D141) Trace the change and your own ticket, which stood under this list as "Any time" lines (D130,
  // D139), are Practice's own items now (Deck.practice, below): one home for practice

  // ---- (D141) Practice: the deck's rehearsal, with its own button beside the book (the reference) in the
  // bar. The owner, 2026-12-04: the deck is primer, rehearsal and reference; 2026-12-05: the rehearsal was
  // "too discrete ... just being tucked there", so it gets a home as easy to reach as the reference. One
  // list, in one order everywhere (the bar's panel, the final card's "Keep practising", the codex's row,
  // Look it up). (D142) The order is the story's, the order the items open in, so the one that has just
  // opened is the last open row, marked New, and the rows not open yet read forward in time: any chapter
  // again, the warm-up your own ticket opens with, the whole ticket again, then the real steps for real.
  // `id`: the link "#practice/<id>" and the name kept in this browser (never reused); `name`: one name
  // everywhere; `why`: what it is for, one sentence, before how (STORY.md rule 10); `at`: the story step
  // where it opens, the event that offers it (STORY.md rule 7): chapter 2's card, your own ticket's card
  // (which offers Trace the change), its last step "You did a whole ticket." (which offers Do it again), and
  // Mission complete, once every row of the steps has been taught; `when`: what a row not open yet says,
  // in the story's own words; `opens`: what a tap opens (30-ui.js). Nothing in it counts, scores or times:
  // its state is said in words. A row not open yet is on show too (saying when it opens), so no `why`
  // names what the story has not met yet (no reports team and no `reports` before it asks: D140). `name` and
  // `when` at most 48 characters, `why` at most 120 and one sentence, the lead at most 130 (the build checks).
  // (D143) The ticket's `when` says it opens to be done again: it is read for eight steps while the learner
  // is doing that very ticket, and "Opens once you finish your own ticket" read as if it were shut to them ----
  Deck.practice = {
    lead: "Try for yourself what the story taught, then use its real steps when you do it for real. Each one opens when the story reaches it.",
    items: [
      { id: "review-a-chapter", opens: "review", at: "trouble.0", when: "Opens after chapter 1", name: "Review a chapter",
        why: "Read a chapter's steps again when something is unclear." },
      { id: "trace-the-change", opens: "trace", at: "ticket.0", when: "Opens with your own ticket", name: "Trace the change",
        // (D167) and a setting's path, from the YAML to Databricks (T11), a named skill (WORKPLACE.md, third batch)
        why: "Put a change's stages in order, so you know where to look first." },
      { id: "a-ticket-of-your-own", opens: "ticket", at: "ticket.8", when: "Opens to do again once you finish it", name: "A ticket of your own",
        why: "Do a whole ticket yourself, with less help, before a real one: a new warehouse, from the ask to its page." },
      { id: "your-first-option", opens: "steps", at: "merge.2", when: "Opens at the end of the next level", name: "Your first option, for real: steps to tick off",
        why: "When you add your first option in your own __DECK_ENV_DEV__ environment, tick each real step so none is missed." },
    ],
  };

  // ---- cameras: every one with a phone pose ----
  // camAt(look, d, el, az): a camera d away from `look`, el degrees above the ground, az degrees
  // round from straight in front (negative: from the left)
  const camAt = (look, d, el, az) => {
    const e = (el * Math.PI) / 180, r = ((az || 0) * Math.PI) / 180;
    const k = (x) => Math.round(x * 100) / 100;
    return [k(look[0] + d * Math.sin(r) * Math.cos(e)), k(look[1] + d * Math.sin(e)), k(look[2] + d * Math.cos(r) * Math.cos(e))];
  };
  const PH = (look, d, el, az, fov) => ({ pos: camAt(look, d, el, az), look, fov: fov || 40, exact: true });
  // (deck 5's scene files) a phone pose that puts `subject` px pixels below the middle of a 400 x
  // 860 picture (the room under a docked screen is the lower part of the picture)
  const PHS = (subject, d, el, az, px) => {
    const e = (el * Math.PI) / 180, r = ((az || 0) * Math.PI) / 180;
    const up = [-Math.sin(e) * Math.sin(r), Math.cos(e), -Math.sin(e) * Math.cos(r)];
    const lift = d * Math.tan((((px || 0) / (860 / 40)) * Math.PI) / 180);
    return PH(subject.map((v, i) => Math.round((v + up[i] * lift) * 100) / 100), d, el, az, 40);
  };
  const CAM = (look, d, el, az, fov, phone, fog) => ({ pos: camAt(look, d, el, az), look, fov: fov || 34, fog: fog || [34, 136], phone });
  const dd = L.desks.dev;
  // the proof's run camera: both Spacelift desks in front, the dial between them, the yard behind
  const RUN_LOOK = [-2.1, 0.8, 3.7];
  const RUN = { pos: camAt(RUN_LOOK, 18.2, 25, 0), look: RUN_LOOK, fov: 34, fog: [34, 136] };
  // a phone pose that holds you at your Spacelift desk (you 96px tall or more), the dial behind
  const DEV_S = PH([dd.spacelift.at[0] + 0.5, 0.9, dd.spacelift.at[2] - 2.0], 16.5, 30, -44); // you at the Spacelift desk, the dial behind
  // the developer at the Databricks desk, the yard behind (mission.0)
  const YARD_DESK_LOOK = [-0.2, 0.9, 3.4];
  const YARD_DESK = CAM(YARD_DESK_LOOK, 15.5, 17, -14, 34, PH([dd.databricks.at[0] + 1.6, 0.9, dd.databricks.at[2] - 4.1], 13.5, 22, -28));
  // the service pile close, GitHub's page at the left edge (the creature 56px or more on a phone)
  const STACK_LOOK = [-4.2, 0.6, 1.4];
  const STACK = CAM(STACK_LOOK, 12.5, 22, -12, 34, PH([-3.7, 0.5, 1.4], 9.5, 30, -6));
  // the admin stack and the service pile, and the way between them (path.5, path.6)
  const PILES = CAM([-5.0, 0.5, 1.2], 13, 24, -8, 34, PH([-5.0, 0.5, 0.9], 11, 34, 0));
  // GitHub's repos close: config, runbook and module, the stand-in between the first two (job.10)
  const REPOS = CAM([-10.4, 0.8, 0.2], 12.5, 18, -4, 34, PH([-10.2, 0.7, -0.6], 11.5, 26, 0));
  // the four grounds side by side, filling the width (path.1, path.8, trouble.0: "the road you
  // travelled"). A phone: along the guide line from GitHub's front left, the four grounds stacked
  // up the portrait frame, a little below the middle
  // (deck 7 round 2: a phone 30px higher, so path.1's "GitHub" name stands clear of the narration)
  const FAR = CAM([0.2, 0.3, 1.4], 26.5, 21, -4, 34, PHS([-2.6, 0.3, 0.8], 46, 52, -70, 40), [45, 180]);
  // (Version 7) the branch's plan (job.6): high in front of the dial, the config repo and the
  // runbook repo's branch line at the left, the service pile in the middle, both warehouses at the
  // right. A phone looks from the yard's front right back along the line: both warehouses near,
  // at the bottom of the picture (under a docked five-row screen, each about 90px wide or more),
  // the service pile above them and GitHub's repos furthest, under the screen
  const PREVIEW_LOOK = [-4.2, 0.4, -0.2];
  const PREVIEW = CAM(PREVIEW_LOOK, 22.5, 36, -2, 34, PHS([-1.0, 0.4, -0.7], 28, 38, 70, 30)); // (the phone pose lifted above a 5-line narration, as job.6's branchPlan)
  // the same, widened to hold your Spacelift desk (job.11, merge.0); a phone: your desk in front, the
  // pile and the runbook repo above
  const PREVIEW_DESK = CAM([-4.4, 0.5, 2.0], 25.5, 34, -4, 34, PHS([-8.9, 0.6, 2.6], 19.5, 34, -12, 110));
  // the same, widened to hold you whole at the Databricks desk, as on the first day (end.0); a
  // phone: you whole at the lower left, the warehouses above, clear of the question's "why"
  const PREVIEW_YOU = CAM([-4.0, 0.6, 2.3], 26, 30, -2, 34, PHS([-2.0, 0.9, 3.4], 20, 30, -18, 110));
  const CAMS = {
    // standard poses (world.md section 2): each with its tested phone pose
    all: C.all, far: FAR, desk: C.desk, github: C.github, spacelift: C.spacelift, crossing: C.crossing, yard: C.databricks, pair: C.pair, azure: C.azure,
    // GitHub's repos close (job.10)
    repos: REPOS,
    // Spacelift, read at a desk with the yard in view (the proof's RUN); a phone: you at your desk
    // (Trigger, Discard)
    you: Object.assign({}, RUN, { phone: DEV_S }),
    // the service pile close; the admin and service piles (path.5, path.6)
    stack: STACK,
    piles: PILES,
    // the developer at the Databricks desk, the yard behind (mission.0)
    yardDesk: YARD_DESK,
    // the repo map (end.1): GitHub's page and Spacelift's dial from the front left, every arrow
    // from a repo to a pile in the picture; a phone: the same, closer and higher
    map: CAM([-7.7, 0.3, 0.9], 15.5, 56, -8, 34, PHS([-8.4, 0.3, 0.0], 31, 54, -30, -20)),
    // (Version 7) the branch's plan and the two steps that come back to it
    preview: PREVIEW,
    previewDesk: PREVIEW_DESK,
    previewYou: PREVIEW_YOU,
  };

  // ---- the story's clocks: built in build() (Deck.cost exists only in the page) ----
  // ROUND8-OVERVIEW section 6. Each is a Deck.cost.timeline; o.tl.<name>.atClock("03:00", day),
  // day 1 = the day after the first midnight.
  //   week1   dev-data-science, Mon of week 1: created at 10:00 and running ($0.00 at 10:00, $0.05 at 10:01)
  //   week3   dev-data-science, Tue 09:00 of week 3 to Wed: a query starts it at 09:00; auto stop would
  //           have stopped it at 17:10 ($24.50), so the cost is red from there until the apply
  //           lands at Wed 08:50 ($71.50); bone again, Stopping at 08:58, Stopped at 09:00 ($72.00)
  const TL = {
    week1: { from: "10:00", since: "10:00", spans: [{ hours: 8, state: "running" }] },
    week3: {
      from: "09:00", since: "09:00",
      spans: [
        { minutes: 490, state: "running" }, //                   09:00 to 17:10: queries until 17:00, ten idle minutes
        { minutes: 940, state: "running", waste: true }, //      17:10 to 08:50: auto stop off, it runs on (red)
        { minutes: 8, state: "running" }, //                     08:50 to 08:58: the apply wrote 10 back (bone again)
        { minutes: 2, state: "stopping" }, //                    08:58 to 09:00
        { hours: 3, state: "stopped" }, //                       $72.00, frozen
      ],
    },
  };

  // ---- the repo map's arrows (ROUND8-OVERVIEW section 3; scene.2, end.1): each a thin teal arc
  // that leaves a repo's top, rises over the page and lands on the dial in front of its pile, then
  // runs into the pile's face with a flat arrow head (deck5 checks: the lanes on the page read as a
  // circuit board, the user's "the relationship between the repos"). Teal on the page means only
  // "is read by": the page's own two lines are drawn in its dim green. Each arc has its own height,
  // so no two lie on one another. The runbook repo's one arc lands between the piles and forks
  // there, on the dial, to the two layer piles ----
  const LINKS = (() => {
    const S_ = L.stacks, dialTop = L.zones.spacelift.top;
    const g = (x, z) => [x, 0, z]; // a ground point (its height is the ground's)
    // a point on a pile's face, at its foot (the line runs into it): side "left" | "right" | "front" | "back", at u (-0.5..0.5 along the face)
    const face = (id, side, u) => {
      const p = S_[id], y = dialTop + 0.02;
      if (side === "left") return [p.at[0] - p.w / 2 - 0.01, y, p.at[2] + (u || 0) * p.d];
      if (side === "right") return [p.at[0] + p.w / 2 + 0.01, y, p.at[2] + (u || 0) * p.d];
      if (side === "front") return [p.at[0] + (u || 0) * p.w, y, p.at[2] + p.d / 2 + 0.01];
      return [p.at[0] + (u || 0) * p.w, y, p.at[2] - p.d / 2 - 0.01];
    };
    // where an arc lands: a ground point `out` in front of a face point
    const before = (f, side, out) => (side === "left" ? g(f[0] - out, f[2]) : side === "right" ? g(f[0] + out, f[2]) : side === "front" ? g(f[0], f[2] + out) : g(f[0], f[2] - out));
    const A = S_.admin, F = S_.foundation, Sv = S_.service;
    const cfgEnd = face("admin", "left", 0.22), wrEnd = face("admin", "left", -0.22);
    // the runbook repo's arc lands here, between the admin pile and the layer piles, and forks
    const fork = g((A.at[0] + A.w / 2 + F.at[0] - F.w / 2) / 2, (F.at[2] + F.d / 2 + Sv.at[2] - Sv.d / 2) / 2 + 0.05);
    const fEnd = face("foundation", "left", 0.2), sEnd = face("service", "left", -0.1);
    // (D115) the module repo's arrow lands on the service pile: its code calls the workspace module
    // (it landed on the foundation pile, which makes the workspace with code of its own now)
    const mEnd = face("service", "back", 0.15);
    // (Version 7) your branch's own fork and landing: in front of the runbook repo's, so the two arrows
    // lie side by side and the `main` arrow is never covered
    const bFork = g(fork[0] + 0.1, fork[2] + 0.3), bEnd = face("service", "left", 0.12);
    const out = {
      // the config repo -> the admin stack (it reads every environment file)
      config: ["repo.config", before(cfgEnd, "left", 0.42), cfgEnd],
      // the admin wrapper -> the admin stack (its own code)
      wrapper: ["repo.admin", before(wrEnd, "left", 0.42), wrEnd],
      // the module repo -> the service layer only (at the version it asks for), into its back face
      module: ["repo.module", before(mEnd, "back", 0.4), mEnd],
      // the runbook repo -> each layer stack (its code is copied in at every run): one arc, then a fork on the dial
      "code.foundation": ["repo.code", fork, before(fEnd, "left", 0.2), fEnd],
      "code.service": ["repo.code", fork, before(sEnd, "left", 0.25), sEnd],
      // the config repo -> each layer stack: the one repo they watch (thin, dim; path.1)
      "watched.foundation": ["repo.config", g(fork[0] - 0.1, fork[2] - 0.2), face("foundation", "left", 0.4)],
      "watched.service": ["repo.config", g(fork[0] - 0.1, fork[2] - 0.2), g(fork[0] + 0.1, Sv.at[2] - 0.05), face("service", "left", 0.15)],
      // the admin stack -> each layer stack (it makes them, with their settings): on the dial only
      "admin.foundation": [face("admin", "right", -0.25), face("foundation", "left", 0.4)],
      "admin.service": [face("admin", "right", 0.2), g(A.at[0] + A.w / 2 + 0.5, A.at[2] + 0.35), face("service", "left", 0.33)],
      // (Version 7: job.6, end.0) your branch -> the service pile: while a config pull request
      // tells the stack to use your runbook branch, a blue arrow from the page's branch line in
      // front of the runbook repo to the pile, BESIDE the runbook repo's own arrow (code.service),
      // which never moves: it starts in front of that one and stays in front of it all the way (its
      // own fork a little in front, its own landing on the pile's face in front of code.service's,
      // a lower arc), so on screen the two never cross. Blue: your change, not merged
      "branch.service": ["branch.code", bFork, before(bEnd, "left", 0.25), bEnd],
    };
    // each arc's height: the further its repo, the higher (the four never lie on one another)
    const arc = { config: 1.5, wrapper: 2.1, module: 0.9, "code.foundation": 1.2, "code.service": 1.2, "branch.service": 0.95, "watched.foundation": 1.0, "watched.service": 1.0 };
    // (Version 7, end.1) the service pile out to dev-data-science, through the crossing in the yard's kerb
    const cr = L.points.crossing;
    const outWay = [face("service", "right", 0.1), g(cr[0] - 0.4, cr[2]), g(cr[0] + 0.6, cr[2]), "side.analytics"];
    return { ways: out, arc, thin: { "watched.service": 1, "watched.foundation": 1, module: 1 }, color: { "branch.service": "accent" }, fork, sEnd, before, out: outWay };
  })();
  // (Version 7) merge.1's ghost run: someone else's run, a dashed line from the teammate's
  // Spacelift monitor along the dial's front to the service pile; and the way your waiting dot is
  // carried, from the runbook repo's `main` on the page along that repo's own arrow into the pile
  const GHOST = (() => {
    const m = L.desks.mate.spacelift.at, g = (x, z) => [x, 0, z];
    return {
      line: ["desk.mate", g(m[0] - 0.7, m[2] - 1.2), g(-1.9, 3.2), g(-3.0, 2.35), "stack.service"],
      carry: ["main.code", LINKS.fork, LINKS.before(LINKS.sEnd, "left", 0.25), LINKS.sEnd],
    };
  })();
  // a link's name, and the ways it stands for ("admin" is both of the admin stack's arrows)
  const LINK_GROUPS = { admin: ["admin.foundation", "admin.service"], code: ["code.foundation", "code.service"], watched: ["watched.foundation", "watched.service"] };
  const linkIds = (id) => {
    if (LINK_GROUPS[id]) return LINK_GROUPS[id];
    if (LINKS.ways[id]) return [id];
    throw new Error('05-place.js: no link "' + id + '" (' + Object.keys(LINK_GROUPS).concat(Object.keys(LINKS.ways)).join(", ") + ")");
  };

  // (Version 8) the file's stretch of the three places' thread (o.tie): from the config repo, down
  // onto the page, forward and along the front of the dial and the yard (clear of every pile and
  // unit), to the warehouse's row on the state card. dev-shared's lane, then dev-data-science' a
  // little further forward, so the two lie side by side
  const TIE = (() => {
    const g = (x, z) => [x, 0, z], rc = L.repos.config;
    const out = {};
    ["shared", "analytics"].forEach((bay, i) => {
      const z = 3.0 + 0.16 * i;
      out[bay] = ["repo.config", g(rc.at[0] + 0.3 + 0.16 * i, z), g(L.points.state[0] - 1.1 + 0.16 * i, z), "row." + bay];
    });
    return out;
  })();

  // the page's two thin teal lines (main, and a branch above it), as the zone drew them before
  function R_pageLines(kit, group) {
    const y = L.zones.github.top + 0.018;
    // (the page's own dim green, not the map's teal: teal on the page means only "is read by")
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color("#8fa266"), transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false });
    for (const ln of [L.lines.main, L.lines.branch])
      for (let i = 1; i < ln.length; i++) {
        const a = ln[i - 1], b = ln[i], len = Math.hypot(b[0] - a[0], b[2] - a[2]);
        const m = new THREE.Mesh(new THREE.PlaneGeometry(len + 0.05, 0.055), mat);
        m.rotation.x = -Math.PI / 2;
        m.rotation.z = Math.atan2(-(b[2] - a[2]), b[0] - a[0]);
        m.position.set((a[0] + b[0]) / 2, y, (a[2] + b[2]) / 2);
        m.renderOrder = -8;
        m.userData.noFrame = true;
        group.add(m);
      }
  }

  // ------------------------------------------------------------------------------------------
  // (Version 8) the pieces that teach (ROUND8-VISUAL section 4: P2 to P12). Built once, drawn from
  // the frame's description in drawPieces. World units: a repo's file card is 0.9 x 1.1
  // ------------------------------------------------------------------------------------------
  const GY = L.zones.github.top + 0.02;
  // where the tile and the card stand (a name, or [x, y, z])
  const SPOTS = {
    "config.rise": [-11.0, GY, -0.62], "config.branch": [-11.25, GY, -0.35], "config.main": [-11.25, GY, 0.25],
    "code.rise": [-10.1, GY, -0.62], "code.branch": [-10.05, GY, -0.35], "code.main": [-9.55, GY, 0.25],
    "admin.top": [-5.95, L.stacks.admin.top[1] + 0.02, 0.62],
    "service.entry": [-4.2, L.stacks.service.top[1] + 0.02, 1.8], "service.code": [-3.2, L.stacks.service.top[1] + 0.02, 1.0],
  };
  // (repo looks) job.1 and job.13: the entry and the code card at reading size, side by side on a
  // wide screen; on a phone the entry above and to the left, the card below it
  const BIG = {
    "config.big": { wide: [-11.45, GY + 0.22, -0.45], phone: [-11.33, GY + 0.45, -0.55] },
    "code.big": { wide: [-8.95, GY, -0.2], phone: [-10.16, GY, -0.55] },
  };
  const spot = (at) => {
    if (Array.isArray(at)) return at;
    if (BIG[at]) return BIG[at][Deck.world && Deck.world.narrow ? "phone" : "wide"];
    return SPOTS[at] || null;
  };
  // (repo looks) one fixed look per repo, wherever it appears: its pile in GitHub's zone, its face,
  // its card (the entry is the config repo's, the code card the runbook repo's) and its nameplate.
  // hue: the nameplate's edge, its chip and a thin rim on the pile and the card. Two muted hues no
  // meaning in the colour key uses (blue: typed, red: manual and failure, green: passed, teal:
  // structure, amber: look again, purple: a write): apricot for the config repo (YAML), violet for
  // the runbook repo (HCL; a little less saturated than the accent blue, so "your change" stays the
  // loudest blue). The module repo keeps its quiet amber; the admin wrapper stays small and grey.
  // (V9, D55) a phone's nameplate is the name and its language, "config repo · YAML", "runbook repo ·
  // HCL": the chip's words in the line (its box is not drawn there), never a cut "· what" / "· how"
  // (D135) the module repo's verb is the codex's, the repo map's and job.2's: it makes each warehouse
  // ("what a workspace holds" stood beside the config repo's "what each environment has": two names a
  // newcomer could not tell apart, and the one plate that broke D116's one verb for each repo)
  const LOOK = {
    config: { hue: "#df9466", chip: "YAML", name: "__DECK_REPO_CONFIG_TITLE__", sub: "what each environment has" },
    code: { hue: "#a598e6", chip: "HCL", name: "__DECK_REPO_RUNBOOK_TITLE__", sub: "reads entries" },
    module: { hue: "#8a7040", edge: "#b0955e", chip: "HCL · 1.0.0", name: "__DECK_REPO_MODULE_TITLE__", sub: "makes each warehouse" },
    admin: { hue: "#8d8a9c", chip: "HCL · Rego", name: "__DECK_REPO_ADMIN_TITLE__", sub: "the admin stack's own code" },
  };
  // (the "?" colour key names the two identity hues: a repo's own look, not a meaning)
  Deck.colourKeyExtra = [
    { color: LOOK.config.hue, words: "Apricot rim, YAML: the __DECK_REPO_CONFIG_TITLE__ and your entry in it (what each environment has)" },
    { color: LOOK.code.hue, words: "Violet rim, HCL: the __DECK_REPO_RUNBOOK_TITLE__ and its code (it reads each entry and hands it on)" },
  ];
  function buildPieces(kit, group, R, narrow) {
    const flatMat = (c, a) => new THREE.MeshBasicMaterial({ color: kit.color(c), transparent: true, opacity: a == null ? 1 : a, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
    // (each mark drawn after the plate it stands on: renderOrder by its height off the plate)
    const quad = (w, h, mat, x, y, z) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      m.position.set(x || 0, y || 0, z || 0);
      m.userData.noFrame = true;
      m.renderOrder = z ? 12 : 10;
      return m;
    };
    const rimOf = (w, h, color, th) => {
      const pts = [[-w / 2, 0, 0.004], [w / 2, 0, 0.004], [w / 2, h, 0.004], [-w / 2, h, 0.004], [-w / 2, 0, 0.004]];
      const im = kit.path(pts, { color, thickness: th || 0.022, dash: 0 });
      im.material.depthWrite = false;
      im.renderOrder = 11;
      return im;
    };
    const out = {};
    // (repo looks) a card's plate writes depth when the card is whole, so a face or a tag behind it
    // never shows through (kit.fade turns it off while the card fades)
    const solidMat = (c, a) => {
      const m = flatMat(c, a);
      m.depthWrite = true;
      m.userData.baseOpacity = m.opacity;
      m.userData.wasTransparent = true;
      m.userData.baseDepthWrite = true;
      return m;
    };
    // your monitors, where your entry starts (path.2) and your runs leave from
    SPOTS.desk = R.seats["dev.github"].desk.at("screen");
    SPOTS["desk.spacelift"] = R.seats["dev.spacelift"].desk.at("screen");
    // (repo looks) a line of real file text in mono: white letters tinted by its material's colour,
    // one plane per text it has shown (made once, then switched). x, y: its left end's middle
    const textRow = (parent, x, y, em, ro, top) => {
      const g = new THREE.Group();
      g.position.set(x, y, 0.009);
      parent.add(g);
      const by = {};
      let cur = null;
      const r = {
        g, w: 0, col: new THREE.Color(1, 1, 1), a: 1,
        set(str) {
          if (str === cur) return r;
          if (cur != null && by[cur]) by[cur].visible = false;
          cur = str == null ? null : String(str);
          if (!cur) return (r.w = 0), r;
          let m = by[cur];
          if (!m) {
            m = by[cur] = kit.text(cur, { size: em * 1.22, font: "mono", color: "#ffffff", anchor: "left", pad: 0.06, weight: 600 });
            m.material.color.copy(r.col);
            m.material.userData.baseOpacity = r.a;
            m.material.userData.wasTransparent = true;
            m.material.userData.baseDepthWrite = false;
            if (top) m.material.depthTest = false;
            m.userData.noFrame = true;
            m.renderOrder = ro || 13;
            g.add(m);
          }
          m.visible = true;
          r.w = m.userData.w;
          return r;
        },
        tint(c) {
          r.col.copy(c);
          for (const k in by) by[k].material.color.copy(c);
          return r;
        },
        // its own opacity (before the piece's fade multiplies it)
        alpha(a) {
          r.a = a;
          for (const k in by) by[k].material.userData.baseOpacity = a;
          return r;
        },
      };
      return r;
    };
    // a rounded rectangle's outline points (centre cx, cy; z), for kit.path and for its fill
    const rrPts = (cx, cy, w, h, rad, z) => {
      const pts = [];
      const cs = [[cx + w / 2 - rad, cy + h / 2 - rad, 0], [cx - w / 2 + rad, cy + h / 2 - rad, 90], [cx - w / 2 + rad, cy - h / 2 + rad, 180], [cx + w / 2 - rad, cy - h / 2 + rad, 270]];
      for (const [x, y, a0] of cs) for (let i = 0; i <= 4; i++) {
        const a = ((a0 + 22.5 * i) * Math.PI) / 180;
        pts.push([x + rad * Math.cos(a), y + rad * Math.sin(a), z || 0]);
      }
      pts.push(pts[0]);
      return pts;
    };
    const rrFill = (cx, cy, w, h, rad, mat, z) => {
      const sh = new THREE.Shape(rrPts(cx, cy, w, h, rad, 0).map(([x, y]) => new THREE.Vector2(x, y)));
      const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), mat);
      m.position.z = z || 0.006;
      m.userData.noFrame = true;
      m.renderOrder = 11;
      return m;
    };
    const lineOf = (pts, color, th, dash, gap) => {
      const im = kit.path(pts, { color, thickness: th, dash: dash || 0, gap });
      im.material.depthWrite = false;
      im.renderOrder = 12;
      return im;
    };
    // a page's folded corner, top right, in the repo's hue
    const dogEar = (w, h, c, hue) => {
      const sh = new THREE.Shape([new THREE.Vector2(w / 2 - c, h), new THREE.Vector2(w / 2, h - c), new THREE.Vector2(w / 2 - c, h - c)]);
      const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), flatMat(hue, 0.9));
      m.position.z = 0.007;
      m.userData.noFrame = true;
      m.renderOrder = 12;
      return m;
    };
    // ---- P2 the entry tile, the config repo's look (repo looks): a page with an apricot rim and a
    // folded corner, its lines REAL YAML in block style (never braces): the entry's name, then its
    // settings, indented. A fourth line for job.13's added one and job.1's line that does nothing.
    // The old bars stay for Go deeper's form card (blueBar), which is not a config file ----
    // (D165) TE was 0.068: the size key is `cluster_size` now, the provider's own name, and its row is the longest
    const TW = 0.98, TH = 0.74, TE = 0.056;
    const tile = new THREE.Group();
    tile.name = "entry-tile";
    tile.add(quad(TW, TH, solidMat("#15141f", 0.97), 0, TH / 2, 0));
    tile.add(rimOf(TW, TH, LOOK.config.hue, 0.024));
    tile.add(dogEar(TW, TH, 0.12, LOOK.config.hue));
    const bars = [];
    const barAt = [[0.36, -0.13, 0.78], [0.46, -0.03, 0.58], [0.4, -0.06, 0.4], [0.3, -0.11, 0.22]];
    barAt.forEach(([w, dx, y], i) => {
      const m = quad(w, 0.075, flatMat(i === 0 ? "bone" : "accent", 1), dx + (i ? 0.08 : 0), TH * y, 0.008);
      tile.add(m);
      bars.push(m);
    });
    const YAML = ["data-science:", "  cluster_size: 2X-Small", "  auto_stop_mins: 10", "  max_clusters: 3"];
    const rowY = [0.6, 0.45, 0.3, 0.15], rowX = -TW / 2 + 0.04;
    const rows = YAML.map((t, i) => textRow(tile, rowX, rowY[i], TE, i === 3 ? 15 : 13, i === 3).set(t));
    // (job.1) the line that does nothing is struck through as it greys (a thin rule across it)
    const strikeGeo = new THREE.PlaneGeometry(1, 0.008);
    strikeGeo.translate(0.5, 0, 0);
    const strike = new THREE.Mesh(strikeGeo, flatMat("muted", 1));
    strike.position.set(0.05, 0, 0.003);
    strike.userData.noFrame = true;
    strike.renderOrder = 16;
    strike.material.depthTest = false;
    strike.visible = false;
    rows[3].g.add(strike);
    // (and a dark slip behind it as it falls, so it reads on the page's ground)
    const slipGeo = new THREE.PlaneGeometry(1, 0.1);
    slipGeo.translate(0.5, 0, 0);
    const slip = new THREE.Mesh(slipGeo, flatMat("#15141f", 0.92));
    slip.position.set(0.02, 0, -0.002);
    slip.userData.noFrame = true;
    slip.renderOrder = 14;
    slip.material.depthTest = false;
    slip.material.userData.baseOpacity = 0.92;
    slip.visible = false;
    rows[3].g.add(slip);
    group.add(tile);
    kit.fade(tile, 0);
    out.tile = { g: tile, bars, rows, YAML, rowY, rowX, W: TW, H: TH, barAt, strike, slip };
    // its riding label and the name tag
    R.labels.entry = kit.label2d("your entry", { parent: tile, at: [0, TH + 0.06, 0], size: narrow ? 14 : 15, color: "fg", bg: "plate", valign: "bottom", offset: [0, -8] });
    R.labels.entry._base = "your entry";
    // (repo looks) the entry is the config repo's look: its label carries the repo's edge
    R.labels.entry.el.classList.add("rplate");
    R.labels.entry.el.style.setProperty("--rh", LOOK.config.hue);
    R.labels.entry._chip = LOOK.config.chip;
    // (repo looks, job.1) the line that does nothing, where it fell
    // (under the fallen line's left end, on the entry's side of the picture, never by the card)
    // (D177) "refused", the step's own word for what happens to the line (job.1's caption: no runbook code reads
    // `max_clusters`, so the config check refuses it): the plate read "ignored", a second name for one event
    R.labels.ignored = kit.label2d("refused", { parent: tile, at: [0, 0, 0], size: narrow ? 14 : 15, color: "fg", bg: "plate", align: "left", valign: "top", offset: [0, 4], leader: false });
    R.labels.ignored._base = "refused";
    R.nameTag = kit.label2d("`dev-data-science`", { parent: group, at: [0, 0, 0], size: narrow ? 14 : 15, color: "fg", bg: "plate", valign: "top", offset: [0, 6], leader: false });
    R.nameTag.el.classList.add("nametag");
    // ---- P3 the code card, the runbook repo's look (repo looks): a violet-rimmed card of REAL HCL
    // lines, each option's line with a port at its left (a socket: where an entry's line plugs in,
    // named by the entry's key). (D115) The lines are the runbook code's own, where it reads each key
    // of an entry (config.tf, lines 31 and 33 to 35, shortened with "…"): the warehouse resource they
    // were taken from is the module repo's now. The third port, before your option, is a clear empty
    // slot beside a comment, the deck's own, that says no line reads the key. Its line never shows
    // the default's value (job.10's question asks for it). A wide screen shows the whole lines; a
    // phone what the code reads only (no tiny text) ----
    const KE = 0.064, KA = KE * 0.6, PW = 13 * KA + 0.06, PH = 0.125, KX = 0.05, ROWG = 0.07;
    const HCL = {
      wide: { head: "for entry, w in yamldecode(…).warehouses :", size: "cluster_size = w.cluster_size", auto_stop_mins: "auto_stop_mins = w.auto_stop_mins",
        fixed: "", note: "# no line reads max_clusters", max_clusters: "max_clusters = try(w.max_clusters, …)", W: KX + PW + ROWG + 42 * KA + 0.06, H: 0.84, y: [0.53, 0.35, 0.17], hy: 0.72 },
      // (a phone: each port with its line under it, so the card is narrow enough to stand beside the
      // entry; the empty slot's comment in its line's place)
      phone: { head: null, size: "w.cluster_size", auto_stop_mins: "w.auto_stop_mins", fixed: "", note: "# not read yet", max_clusters: "w.max_clusters", W: KX + 20 * 0.055 * 0.6 + 0.09, H: 0.92, y: [0.84, 0.58, 0.32], under: 0.125, em: 0.055, noteDy: 0 },
    };
    const SOCK = ["size", "auto_stop_mins", "max_clusters"], PORT = { size: "cluster size", auto_stop_mins: "auto stop", max_clusters: "max clusters" };
    const card = new THREE.Group();
    card.name = "code-card";
    const variant = (vk) => {
      const V = HCL[vk], g = new THREE.Group();
      g.add(quad(V.W, V.H, solidMat("#15141f", 0.97), 0, V.H / 2, 0));
      g.add(rimOf(V.W, V.H, LOOK.code.hue, 0.024));
      const x0 = -V.W / 2 + KX, px = x0 + PW / 2, tx = V.under ? x0 : x0 + PW + ROWG;
      const head = V.head ? textRow(g, x0, V.hy, KE * 0.82).set(V.head).tint(colOf("muted")) : null;
      const sockets = {}, lines = {};
      SOCK.forEach((name, i) => {
        const y = V.y[i];
        const solid = lineOf(rrPts(px, y, PW, PH, 0.05, 0.01), "bone", 0.016);
        const empty = lineOf(rrPts(px, y, PW, PH, 0.05, 0.01), "boneLight", 0.022);
        const dashed = lineOf(rrPts(px, y, PW, PH, 0.05, 0.01), "accent", 0.02, 0.05, 0.03);
        const back = rrFill(px, y, PW, PH, 0.05, flatMat("#0e0d18", 1), 0.005);
        const core = rrFill(px, y, PW, PH, 0.05, flatMat("track", 0.3), 0.007);
        const flash = lineOf(rrPts(0, 0, PW + 0.06, PH + 0.06, 0.07, 0.012), "track", 0.02);
        flash.position.set(px, y, 0);
        const word = textRow(g, px, y, KE * 0.92, 14).set(PORT[name]);
        word.g.position.x = px - word.w / 2;
        const line = textRow(g, tx, V.under ? y - V.under : y, V.em || KE);
        // (the third: before your option, a comment in the line's place: no line reads the key)
        if (name === "max_clusters") {
          const fw = line.set(V.fixed).w;
          line.set(null);
          line.note = textRow(g, V.under ? tx : tx + fw + 0.04, V.under ? y - V.under - V.noteDy : y, V.em || KE).set(V.note).tint(colOf("muted"));
        }
        for (const m of [back, solid, empty, dashed, core, flash]) g.add(m);
        // (a pin lands at the port's left end)
        sockets[name] = { solid, empty, dashed, core, flash, back, word, x: x0, y };
        lines[name] = line;
      });
      card.add(g);
      return { g, V, sockets, lines, head, x0, px };
    };
    const cv = { wide: variant("wide"), phone: variant("phone") };
    group.add(card);
    kit.fade(card, 0);
    out.card = { g: card, v: cv, HCL, sockets: cv.wide.sockets, W: HCL.wide.W, H: HCL.wide.H };
    R.labels.codecard = kit.label2d("the code", { parent: card, at: [0, HCL.wide.H + 0.06, 0], size: narrow ? 14 : 15, color: "fg", bg: "plate", valign: "bottom", offset: [0, -8] });
    R.labels.codecard._base = "the code";
    // (a nameplate when a step names it so: the card is the runbook repo's look; job.10 on a phone)
    R.labels.codecard.el.classList.add("rplate");
    R.labels.codecard.el.style.setProperty("--rh", LOOK.code.hue);
    R.labels.codecard._chip = LOOK.code.chip;
    // the empty slot's own label ("max clusters · no option yet", under it) and a port's ("new option · on your branch")
    R.labels.more = kit.label2d("max clusters · no option yet", { parent: card, at: [0, 0, 0], size: narrow ? 14 : 15, color: "fg", bg: "plate", valign: "top", offset: [0, 10] });
    R.labels.more._base = "max clusters · no option yet";
    R.labels.socket = kit.label2d("new option · on your branch", { parent: card, at: [0, 0, 0], size: narrow ? 14 : 15, color: "fg", bg: "plate", valign: "top", offset: [0, 10] });
    R.labels.socket._base = "new option · on your branch";
    // (review N9; repo looks: the ports carry their names now, so these two are kept for `explore` only)
    for (const [name, words] of [["size", "cluster size"], ["auto_stop_mins", "auto stop"]]) {
      const lb = kit.label2d(words, { parent: card, at: [HCL.wide.W / 2 + 0.03, HCL.wide.y[SOCK.indexOf(name)], 0.02], size: 14, color: "fg", bg: "plate", align: "left", offset: [4, 0] });
      lb._base = words;
      R.labels["sock." + name] = lb;
    }
    // ---- P4 pins: a thread of short pieces (dashed: every other one) and a disc at its head ----
    const NP = 14;
    out.pins = [];
    for (let i = 0; i < 3; i++) {
      const pg = new THREE.Group();
      const mat = flatMat("bone", 1);
      const segs = [];
      for (let j = 0; j < NP; j++) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat);
        pg.add(m);
        segs.push(m);
      }
      // (repo looks) drawn over the cards it joins, never cut by a card's plate
      mat.depthTest = false;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 8), mat);
      pg.add(head);
      // (repo looks) a small dot where it leaves the line, a little after the line's last letter
      const tail = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 6), mat);
      pg.add(tail);
      pg.traverse((c) => (c.renderOrder = 14));
      group.add(pg);
      pg.visible = false;
      out.pins.push({ g: pg, mat, segs, head, tail });
    }
    // ---- P8 the repos themselves (repo looks), drawn here rather than by the zone (it draws only the
    // admin wrapper, grey, as before): each repo its own shape, its own hue, its face its own file.
    //   config   a single upright sheet, a form-like page: real YAML on it, an apricot rim and corner
    //   code     a thick stack of code pages: real HCL on the front one, a violet rim
    //   module   a closed box with a version tag, in its quiet amber, at low contrast (the workspace
    //            module, used at a version: its code makes each warehouse)
    // Each face shows four lines on a wide screen and two larger ones on a phone. The lettering is
    // texture (decor): the nameplates (page labels) are what a viewer reads ----
    out.repos = {};
    const GT = L.zones.github.top;
    const pileOf = (id, parts) => {
      const q = L.repos[id], g = new THREE.Group(), mat = kit.mat("#1b1a27", { roughness: 0.9 });
      for (const [w, h, d, x, y, z] of parts) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        m.position.set(q.at[0] + x, GT + y, q.at[2] + z);
        m.castShadow = true;
        m.receiveShadow = true;
        g.add(m);
      }
      group.add(g);
      const look = LOOK[id];
      const edges = kit.outline(g, { color: look.edge || look.hue, thickness: 0.018, dash: 0, opacity: 0, angle: 20 });
      edges.material.depthWrite = false;
      group.add(edges);
      return (out.repos[id] = { id, g, mat, edges, face: null, faceV: null, q });
    };
    // a face: a plate on the pile's front, a rim in the hue, and its lines (wide and phone sets)
    const faceOf = (rec, zf, fw, fh, sets, o) => {
      const q = rec.q, fg = new THREE.Group();
      fg.position.set(q.at[0], GT, zf);
      fg.add(quad(fw, fh, solidMat("#16151f", 1), 0, fh / 2, 0));
      fg.add(rimOf(fw, fh, LOOK[rec.id].hue, 0.02));
      if (o && o.ear) fg.add(dogEar(fw, fh, 0.14, LOOK[rec.id].hue));
      const v = {};
      for (const k in sets) {
        const sg = new THREE.Group();
        const { lines, em, top, step, dim } = sets[k];
        lines.forEach((t, i) => textRow(sg, -fw / 2 + 0.06, top - step * i, em, 13).set(t).tint(colOf(dim && dim.includes(i) ? "muted" : "boneLight")));
        fg.add(sg);
        v[k] = sg;
      }
      fg.userData.decor = true; // texture: never measured as words (the nameplate says it)
      group.add(fg);
      rec.face = fg;
      rec.faceV = v;
      return fg;
    };
    {
      // config: one sheet, standing at the front of its place, a little thicker than a card
      const q = L.repos.config, th = 0.05, zf = q.at[2] + q.d / 2 - th / 2;
      const rec = pileOf("config", [[q.w, q.h, th, 0, q.h / 2, zf - q.at[2]]]);
      faceOf(rec, zf + th / 2 + 0.004, q.w * 0.94, q.h * 0.95, {
        wide: { lines: ["warehouses:", "  data-science:", "    cluster_size: 2X-Small", "    auto_stop_mins: 10"], em: 0.058, top: q.h * 0.78, step: 0.15 },
        phone: { lines: ["data-science:", "  cluster_size: 2X-Small"], em: 0.08, top: q.h * 0.7, step: 0.22 },
      }, { ear: true });
    }
    {
      // code: seven pages, deeper than the others' were
      const q = L.repos.code, n = 7, z0 = -q.d / 2 - 0.12, z1 = q.d / 2 - 0.0175, parts = [];
      for (let i = 0; i < n; i++) {
        const h = q.h * (1 - 0.045 * ((n - 1 - i) % 2));
        parts.push([q.w, h, 0.035, (i % 2 ? 0.03 : -0.03) * q.w, h / 2, z0 + ((z1 - z0) * i) / (n - 1)]);
      }
      const rec = pileOf("code", parts);
      const fx = ((n - 1) % 2 ? 0.03 : -0.03) * q.w;
      faceOf(rec, q.at[2] + z1 + 0.0175 + 0.004, q.w * 0.92, q.h * 0.92, {
        wide: { lines: ["for entry, w in …", "cluster_size = …", "auto_stop_mins = …", 'module "workspace" {'], em: 0.054, top: q.h * 0.76, step: 0.15, dim: [0] },
        phone: { lines: ["cluster_size = …", "auto_stop_mins = …"], em: 0.07, top: q.h * 0.66, step: 0.2 },
      });
      rec.face.position.x += fx;
    }
    {
      // admin wrapper: small and grey, as the zone drew it, but no bars: four plain pages, its face a
      // few faint real lines (the admin stack's code and its Rego rules), its nameplate quiet
      const q = L.repos.admin, n = 4, parts = [];
      for (let i = 0; i < n; i++) {
        const h = q.h * (1 - 0.05 * ((n - 1 - i) % 2));
        parts.push([q.w, h, 0.035, (i % 2 ? 0.035 : -0.035) * q.w, h / 2, -q.d / 2 + (q.d * i) / (n - 1)]);
      }
      const rec = pileOf("admin", parts);
      faceOf(rec, q.at[2] + q.d / 2 + 0.022, q.w * 0.9, q.h * 0.9, {
        wide: { lines: ['resource "spacelift_stack"', "package spacelift"], em: 0.05, top: q.h * 0.72, step: 0.15, dim: [0, 1] },
        phone: { lines: [], em: 0.05, top: 0, step: 0 },
      });
      rec.face.position.x += ((n - 1) % 2 ? 0.035 : -0.035) * q.w;
    }
    {
      // module: a closed box, its lid, and a version tag on its front
      const q = L.repos.module, bh = q.h * 0.82, bd = q.d + 0.1;
      const rec = pileOf("module", [[q.w, bh, bd, 0, bh / 2, 0], [q.w + 0.06, 0.08, bd + 0.06, 0, bh + 0.04, 0]]);
      const tg = new THREE.Group();
      tg.position.set(q.at[0] + q.w * 0.12, GT + bh * 0.52, q.at[2] + bd / 2 + 0.005);
      tg.add(quad(0.42, 0.17, flatMat("#1a1710", 1), 0, 0, 0));
      tg.add(lineOf(rrPts(0, 0, 0.42, 0.17, 0.04, 0.004), LOOK.module.edge, 0.016));
      // (D117) kept: the tag follows the story (1.0.0 until chapter 2's release, then 1.1.0: o.moduleTag)
      R.moduleTag = textRow(tg, -0.18, 0, 0.07, 13).set("1.0.0").tint(colOf(LOOK.module.edge));
      tg.userData.decor = true;
      group.add(tg);
      rec.face = tg;
      rec.faceV = null;
    }
    // ---- (D70) each repo's plot and its hologram: the repos told apart at a glance, by what is in
    // them. The plot is a rounded pad on GitHub's floor in the repo's hue, a row of small squares on
    // its front edge (the district's building block). The hologram floats over the repo: a few real
    // lines of the kind of file it holds, in its hue, two thin beams up from the repo's top. All of
    // it is backdrop (decor): the nameplates are what a viewer reads. A phone shows the plots only ----
    out.holo = {};
    {
      const HOLO = {
        config: { rise: 0.22, lines: ["warehouses:", "  data-science:", "    cluster_size: 2X-Small", "    auto_stop_mins: 10"] },
        // (D115) the runbook code calls the module at a version; the module repo holds the resource
        code: { rise: 0.3, lines: ['module "workspace" {', '  version = "~> 1.0"', "  warehouses = local…", "}"] },
        module: { rise: 0.22, lines: ['resource "…_sql_endpoint" {', "  for_each = var.warehouses", "}"] },
        admin: { rise: 0.28, lines: ['resource "spacelift_stack"', '  branch = "main"'] },
      };
      for (const id in HOLO) {
        const q = L.repos[id];
        if (!q) continue;
        const hue = LOOK[id].edge || LOOK[id].hue, H = HOLO[id];
        const pad = new THREE.Group(), pw = q.w + 0.56, pd = q.d + 0.8;
        pad.rotation.x = -Math.PI / 2;
        pad.position.set(q.at[0], GT + 0.012, q.at[2]);
        pad.add(rrFill(0, 0, pw, pd, 0.2, flatMat(hue, 0.2)));
        pad.add(lineOf(rrPts(0, 0, pw, pd, 0.2, 0.008), hue, 0.035));
        for (let i = 0; i < 5; i++) pad.add(rrFill(-pw / 2 + 0.2 + i * 0.17, -pd / 2 + 0.17, 0.12, 0.12, 0.03, flatMat(hue, 0.22 + 0.17 * i), 0.01));
        pad.userData.decor = true;
        pad.userData.noFrame = true;
        group.add(pad);
        const hw = Math.max(1.5, q.w * 1.35), hh = 0.2 + H.lines.length * 0.17, y0 = GT + q.h + H.rise, zb = q.at[2] - 0.12;
        const hg = new THREE.Group();
        hg.position.set(q.at[0], y0, zb);
        hg.rotation.x = -0.16;
        hg.add(quad(hw, hh, flatMat("#0b0b14", 0.72), 0, hh / 2, -0.004));
        hg.add(quad(hw, hh, flatMat(hue, 0.3), 0, hh / 2, 0));
        hg.add(rimOf(hw, hh, hue, 0.045));
        hg.add(quad(hw, 0.07, flatMat(hue, 0.9), 0, hh + 0.035, 0.002)); // its title bar, solid in the hue
        // a hologram's scan lines, and its lines of file text a little lighter than the hue
        for (let k = 1; k < 6; k++) hg.add(quad(hw - 0.06, 0.006, flatMat(hue, 0.4), 0, (hh * k) / 6, 0.002));
        const ink = new THREE.Color(hue).lerp(new THREE.Color("#ffffff"), 0.7);
        H.lines.forEach((s, i) => textRow(hg, -hw / 2 + 0.08, hh - 0.17 - i * 0.17, 0.056, 13).set(s).tint(ink));
        const beams = new THREE.Group();
        for (const sx of [-1, 1]) beams.add(lineOf([[q.at[0] + (sx * q.w) / 2, GT + q.h, q.at[2]], [q.at[0] + (sx * hw) / 2, y0, zb]], hue, 0.03));
        const g = new THREE.Group();
        g.add(hg, beams);
        g.userData.decor = true;
        g.userData.noFrame = true;
        group.add(g);
        out.holo[id] = { g, hg, pad, y0, ph: id.length * 1.7 };
      }
    }
    // ---- (D70) what each stack builds, as a hologram over its pile on Spacelift's dial. The
    // foundation stack builds the footing (Azure's blue: a slab, its dashed boundary, a storage
    // drum); the service stack builds what stands on it (the same slab, faint, and two warehouses in
    // Databricks' lava); the admin stack builds the two stacks (two small piles in Spacelift's
    // violet). So the picture says it: the foundation's work carries the service's. Backdrop (decor) ----
    out.builds = {};
    {
      const AZ = Deck.zones.azure.ink, DB = Deck.zones.databricks.ink, SL = Deck.zones.spacelift.ink;
      const wire = (g, geo, at, color, a) => {
        const e = kit.outline(geo, { color, thickness: 0.016, dash: 0, opacity: a == null ? 1 : a });
        e.position.set(...at);
        e.material.depthWrite = false;
        e.userData.noFrame = true;
        g.add(e);
        return e;
      };
      const slab = (g, a) => {
        wire(g, new THREE.BoxGeometry(1.3, 0.07, 0.9), [0, 0.035, 0], AZ, a);
        const dash = lineOf(rrPts(0, 0, 1.1, 0.7, 0.02, 0).map(([x, y]) => [x, 0.075, y]), AZ, 0.012, 0.07, 0.05);
        dash.material.opacity = a;
        g.add(dash);
      };
      const SHAPES = {
        foundation: (g) => {
          slab(g, 1);
          wire(g, new THREE.CylinderGeometry(0.13, 0.13, 0.16, 20), [0.38, 0.155, 0.18], AZ, 1);
        },
        service: (g) => {
          slab(g, 0.4);
          for (const dx of [-0.3, 0.2]) {
            wire(g, new THREE.BoxGeometry(0.36, 0.22, 0.26), [dx, 0.185, 0], DB, 1);
            const f = quad(0.36, 0.22, flatMat(DB, 0.16), dx, 0.185, 0.131);
            g.add(f);
          }
        },
        admin: (g) => {
          for (const dx of [-0.3, 0.3]) for (let k = 0; k < 3; k++) wire(g, new THREE.BoxGeometry(0.34, 0.05, 0.28), [dx, 0.04 + k * 0.09, 0], SL, 1);
        },
      };
      for (const id in SHAPES) {
        const q = L.stacks[id];
        if (!q) continue;
        const g = new THREE.Group(), hg = new THREE.Group(), y0 = q.at[1] + q.h + (id === "admin" ? 0.75 : 0.95);
        hg.position.set(q.at[0], y0, q.at[2]);
        SHAPES[id](hg);
        const hue = id === "foundation" ? AZ : id === "service" ? DB : SL;
        for (const sx of [-1, 1]) g.add(lineOf([[q.at[0] + (sx * q.w) / 2, q.at[1] + q.h, q.at[2]], [q.at[0] + sx * 0.65, y0, q.at[2]]], hue, 0.012));
        g.add(hg);
        g.userData.decor = true;
        g.userData.noFrame = true;
        group.add(g);
        out.builds[id] = { g, hg, y0, ph: id.length };
      }
    }
    // holograms keep their hue at a distance: no fog on them
    // (and each material remembers its own opacity, so a fade never compounds from frame to frame)
    const keep = (m) => {
      if (!m.material) return;
      m.material.fog = false;
      if (m.material.userData.baseOpacity == null) m.material.userData.baseOpacity = m.material.opacity;
      m.material.userData.wasTransparent = true;
    };
    for (const set of [out.holo, out.builds]) for (const k in set) {
      set[k].g.traverse(keep);
      if (set[k].pad) set[k].pad.traverse(keep);
    }
    // ---- P10 the agree rings: a brief teal ring round a warehouse's plinth ----
    out.agree = {};
    for (const id of ["shared", "analytics"]) {
      const b = L.bays[id];
      const m = new THREE.Mesh(new THREE.RingGeometry(1.05, 1.17, 48), flatMat("track", 1));
      m.rotation.x = -Math.PI / 2;
      m.position.set(b.x, L.zones.databricks.top + 0.03, b.z + 0.1);
      m.userData.noFrame = true;
      group.add(m);
      m.visible = false;
      out.agree[id] = m;
    }
    // ---- P9 the still ring: a static bone ring round the service pile while nothing runs
    // (review S8: visible at phone size) ----
    {
      const q = L.stacks.service, r0 = Math.max(q.w, q.d) * 0.62;
      const m = new THREE.Mesh(new THREE.RingGeometry(r0, r0 + 0.1, 48), flatMat("bone", 0.8));
      m.rotation.x = -Math.PI / 2;
      m.position.set(q.at[0], q.at[1] + 0.045, q.at[2]); // (D85: above the terrace's upper tier)
      m.userData.noFrame = true;
      group.add(m);
      m.visible = false;
      out.still = m;
    }
    // ---- P7 the "1" chips over a warehouse's block ----
    for (const id of ["shared", "analytics"]) {
      R.labels["chip." + id] = kit.label2d("1", { parent: group, at: R.units[id].at("blocks"), size: narrow ? 15 : 16, color: "fg", bg: "plate", valign: "bottom", offset: [0, -10] });
      R.labels["chip." + id]._base = "1";
    }
    // ---- P12 the regions of job.2 (the workspace, the account, the foundation stack): outlines on
    // the ground. (D115) "the workspace itself" is the foundation stack's alone: it ran from the module
    // repo to that stack, whose code used the module then ----
    const yz = L.zones.databricks, sz = L.zones.spacelift, fp = L.stacks.foundation;
    const rect = (x0, z0, x1, z1, y) => [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [x0, y, z0]];
    const REG = {
      workspace: rect(yz.x - yz.w / 2 - 0.25, yz.z - yz.d / 2 - 0.25, yz.x + yz.w / 2 + 0.25, yz.z + yz.d / 2 + 0.25, yz.top + 0.03),
      account: rect(sz.x - 0.4, yz.z - yz.d / 2 - 0.65, yz.x + yz.w / 2 + 0.65, sz.z + sz.d / 2 + 0.3, 0.42),
      foundation: rect(fp.at[0] - 0.85, fp.at[2] - 0.7, fp.at[0] + 0.85, fp.at[2] + 0.7, 0.24),
    };
    // (review D49: dashes mean "planned, not real" everywhere else, so a region is a solid bone edge
    // round a tinted fill; the three tints differ so the two that overlap never look alike)
    out.regions = {};
    const TINT = { workspace: "#3d6f8f", account: "#7a5fa8", foundation: "#8a7040" };
    for (const k in REG) {
      const im = kit.path(REG[k], { color: "bone", thickness: 0.06, dash: 0 });
      im.material.depthWrite = false;
      im.material.transparent = true;
      im.userData.noFrame = true;
      const r = REG[k], x0 = r[0][0], z0 = r[0][2], x1 = r[2][0], z1 = r[2][2];
      const fill = new THREE.Mesh(new THREE.PlaneGeometry(Math.abs(x1 - x0), Math.abs(z1 - z0)), new THREE.MeshBasicMaterial({ color: TINT[k], transparent: true, opacity: 0, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
      fill.rotation.x = -Math.PI / 2;
      fill.position.set((x0 + x1) / 2, r[0][1] - 0.005, (z0 + z1) / 2);
      fill.userData.noFrame = true;
      fill.renderOrder = 2;
      im.userData.fill = fill;
      group.add(fill);
      fill.visible = false;
      group.add(im);
      im.visible = false;
      out.regions[k] = im;
    }
    const regAt = { workspace: [yz.x - 1.2, yz.top, yz.z + yz.d / 2 + 0.3], account: [sz.x + 1.6, 0.42, sz.z + sz.d / 2 + 0.3], foundation: [fp.at[0], 0.24, fp.at[2] + 0.75] };
    const regWords = { workspace: "inside a workspace · service stack", account: "the whole account · service stack", foundation: "the workspace itself · foundation stack" };
    for (const k in regAt) {
      R.labels["region." + k] = kit.label2d(regWords[k], { parent: group, at: regAt[k], size: narrow ? 14 : 15, color: "fg", bg: "plate", valign: "top", offset: [0, 6] });
      R.labels["region." + k]._base = regWords[k];
    }
    return out;
  }

  // ------------------------------------------------------------------------------------------
  // (Version 12, ROUND8-VISUAL section 4, P13 to P16) Go deeper's pieces: the API arch at the
  // yard's crossing, the method chips and the words that ride a call, the stones of deep.5, the
  // two small things of deep.6 (one made by a resource, tied to a record; one made by a script),
  // the dashed cluster slots of deep.4. Built once; at rest none is shown
  // ------------------------------------------------------------------------------------------
  function buildDeep(kit, group, R, narrow) {
    const flatMat = (c, a) => new THREE.MeshBasicMaterial({ color: kit.color(c), transparent: true, opacity: a == null ? 1 : a, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
    const noFrame = (g, ro) => g.traverse((m) => ((m.userData.noFrame = true), ro != null && (m.renderOrder = ro)));
    const out = {};
    const cr = L.points.crossing, ytop = L.zones.databricks.top;
    // ---- P13 the arch: two thin bone posts and a flat span across the road where every call
    // enters Databricks (the yard's crossing). drawn 0..1: one post, the span, the other post ----
    // (it stands on the footing's top, a little under the yard's kerb, and turns square to the road
    // a call takes from the plug to dev-data-science, so the road runs under its span)
    const AH = 1.55, AW = 1.9, T = 0.075, base = L.zones.azure.top;
    const arch = new THREE.Group();
    arch.name = "api-arch";
    arch.position.set(cr[0], base, cr[2]);
    arch.rotation.y = Math.atan2(0.39, 0.92);
    const amat = flatMat("bone", 1);
    const postGeo = new THREE.BoxGeometry(T, AH, T);
    postGeo.translate(0, AH / 2, 0);
    const pL = new THREE.Mesh(postGeo, amat), pR = new THREE.Mesh(postGeo, amat);
    pL.position.set(0, 0, -AW / 2);
    pR.position.set(0, 0, AW / 2);
    const spanGeo = new THREE.BoxGeometry(T, T, AW + T);
    spanGeo.translate(0, 0, (AW + T) / 2);
    const span = new THREE.Mesh(spanGeo, amat);
    span.position.set(0, AH, -AW / 2 - T / 2);
    arch.add(pL, pR, span);
    noFrame(arch, 12);
    group.add(arch);
    arch.visible = false;
    out.arch = { g: arch, pL, pR, span, mat: amat, H: AH, W: AW };
    const lab = (key, text, at, lo) => {
      R.labels[key] = kit.label2d(text, Object.assign({ parent: group, at, size: narrow ? 14 : 15, color: "fg", bg: "plate", valign: "bottom", offset: [0, -8] }, lo || {}));
      R.labels[key]._base = text;
      R.labels[key].el.dataset.key = key;
      return R.labels[key];
    };
    lab("arch", "Databricks' REST API", [cr[0], base + AH + 0.04, cr[2]]);
    // ---- P14 the method chips (POST, GET, POST …/edit, DELETE) and the words that ride a call
    // ("request", "reply: its id"): page labels moved to a point each frame ----
    for (let i = 0; i < 4; i++) lab("method." + i, "", [0, 0, 0], { valign: "bottom", offset: [0, -10] }).el.classList.add("method");
    for (let i = 0; i < 3; i++) lab("say." + i, "", [0, 0, 0], { valign: "bottom", offset: [0, -12] });
    // ---- P16 the stones of deep.5: six numbered discs on the road between the pile and the arch,
    // each (1 to 4) with a mark the viewer knows: the plug ("a newer one"), a socket (another
    // resource), a white read (a data source), a small pull request (ask); 5 at the road's edge and
    // 6 off it, dim ----
    const pl = R.plugAt, gy = (x, z) => {
      const inZ = (zn) => Math.abs(x - zn.x) <= zn.w / 2 && Math.abs(z - zn.z) <= zn.d / 2;
      return inZ(L.zones.databricks) ? L.zones.databricks.top : inZ(L.zones.azure) ? L.zones.azure.top : inZ(L.zones.spacelift) ? L.zones.spacelift.top : 0;
    };
    const STONE_AT = [[-3.15, 2.65], [-2.45, 2.2], [-1.85, 1.65], [-1.3, 1.1], [-0.35, 0.95], [-1.15, 2.95]];
    out.stones = STONE_AT.map(([x, z], i) => {
      const g = new THREE.Group();
      g.position.set(x, gy(x, z) + 0.02, z);
      const disc = new THREE.Mesh(new THREE.CircleGeometry(0.24, 28), flatMat("#1b1a27", 0.96));
      disc.rotation.x = -Math.PI / 2;
      const rim = new THREE.Mesh(new THREE.RingGeometry(0.22, 0.27, 32), flatMat("bone", 1));
      rim.rotation.x = -Math.PI / 2;
      rim.position.y = 0.004;
      g.add(disc, rim);
      const num = kit.text(String(i + 1), { size: 0.26, font: "mono", color: "bone" });
      num.position.set(0, 0.2, 0);
      const up = new THREE.Group();
      up.add(num);
      g.add(up);
      let mark = null;
      if (i === 0) {
        mark = Deck.parts.plug(kit, { size: 0.75 });
        mark.group.position.set(0.36, 0.14, 0);
      } else if (i === 1) {
        mark = { group: new THREE.Mesh(new THREE.RingGeometry(0.075, 0.11, 28), flatMat("bone", 1)) };
        mark.group.position.set(0.36, 0.2, 0);
      } else if (i === 2) {
        mark = { group: new THREE.Mesh(new THREE.CircleGeometry(0.075, 20), flatMat("read", 1)) };
        mark.group.position.set(0.36, 0.2, 0);
      } else if (i === 3) {
        mark = Deck.parts.pullRequest(kit, { size: 0.5 });
        mark.group.position.set(0.38, 0, 0);
      }
      if (mark) up.add(mark.group);
      noFrame(g, 13);
      group.add(g);
      g.visible = false;
      return { g, up, rim, num, mark };
    });
    // ---- P16 deep.6's two small things beside dev-data-science: the left made by a resource (a
    // second, plain plug on the pile's right face; tied by a teal thread to a new row of a small
    // record card beside the pile), the right made by a script (a grey line from your desk that goes
    // round the pile); an amber ring under the left one once a plan has read it ----
    const cubeGeo = new THREE.BoxGeometry(0.34, 0.34, 0.34);
    const cube = (x, z) => {
      const g = new THREE.Group();
      g.position.set(x, ytop + 0.17, z);
      const m = new THREE.Mesh(cubeGeo, kit.mat("#1b1a27", { roughness: 0.9 }));
      const e = kit.outline(cubeGeo, { color: "bone", thickness: 0.016, dash: 0, opacity: 0.9, angle: 20 });
      g.add(m, e);
      group.add(g);
      g.visible = false;
      return g;
    };
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.36, 36), flatMat("hint", 1));
    ring.rotation.x = -Math.PI / 2;
    noFrame(ring, 3);
    group.add(ring);
    ring.visible = false;
    const sv = L.stacks.service;
    const plug2 = Deck.parts.plug(kit, { size: narrow ? 1.5 : 1.1 });
    plug2.group.rotation.y = Math.PI / 2;
    plug2.group.position.set(sv.at[0] + sv.w / 2 + 0.01, sv.at[1] + sv.h * 0.45, sv.at[2] - 0.1);
    group.add(plug2.group);
    plug2.set(0);
    // the small record card: an upright dark card with a bone rim and two rows (the second new)
    const RW = 0.62, RH = 0.66;
    const rec = new THREE.Group();
    rec.position.set(-4.3, L.zones.spacelift.top, 2.5);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(RW, RH), flatMat("#15141f", 0.97));
    face.position.set(0, RH / 2, 0);
    rec.add(face);
    const rimPts = [[-RW / 2, 0, 0.004], [RW / 2, 0, 0.004], [RW / 2, RH, 0.004], [-RW / 2, RH, 0.004], [-RW / 2, 0, 0.004]];
    const rimL = kit.path(rimPts, { color: "bone", thickness: 0.02, dash: 0 });
    rimL.material.depthWrite = false;
    rec.add(rimL);
    const rows = [0.62, 0.36].map((y, i) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.075), flatMat(i ? "track" : "boneLight", 1));
      m.position.set(0, RH * y, 0.008);
      rec.add(m);
      return m;
    });
    noFrame(rec, 11);
    group.add(rec);
    rec.visible = false;
    out.made = { left: cube(1.75, 1.45), right: cube(3.95, 0.55), ring, plug2, rec, rows, RH };
    // ---- deep.4's two dashed cluster slots on dev-data-science' lid, beside its one block ----
    const u = R.units.analytics, bt = u.at("blocks"), us = u.scale || 1;
    out.slots = [0.56, -0.56].map((dx) => {
      const w = 0.46 * us, d = 0.62 * us, x = bt[0] + dx * us, y = bt[1] + 0.01, z = bt[2];
      const im = kit.path([[x - w / 2, y, z - d / 2], [x + w / 2, y, z - d / 2], [x + w / 2, y, z + d / 2], [x - w / 2, y, z + d / 2], [x - w / 2, y, z - d / 2]], { color: "boneLight", thickness: 0.025, dash: 0.07, gap: 0.05 });
      im.material.depthWrite = false;
      im.material.transparent = true;
      im.userData.noFrame = true;
      im.renderOrder = 14;
      group.add(im);
      im.visible = false;
      return im;
    });
    // the points a call travels (wide and phone alike): the plug's face, under the arch's span,
    // dev-data-science' front; the left and right small things; your Spacelift desk
    const ua = u.at("front");
    const plugFront = [pl[0], pl[1] + 0.02, pl[2] + 0.18];
    const archMid = [cr[0], ytop + 0.5, cr[2]];
    out.pts = {
      plug: plugFront,
      arch: archMid,
      bay: ua,
      // plug -> arch -> dev-data-science, and the way back (the same line, reversed)
      out: [plugFront, [pl[0] + 1.2, ytop + 0.42, pl[2] - 0.45], archMid, [cr[0] + 1.6, ytop + 0.55, cr[2] - 0.5], ua],
      gate: [plugFront, [pl[0] + 1.2, ytop + 0.42, pl[2] - 0.45], archMid],
      left: [out.made.left.position.x, ytop + 0.4, out.made.left.position.z],
      right: [out.made.right.position.x, ytop + 0.4, out.made.right.position.z],
      plug2: [plug2.group.position.x + 0.15, plug2.group.position.y, plug2.group.position.z],
      record: [rec.position.x, rec.position.y + RH * 0.36, rec.position.z + 0.02],
      recordTop: [rec.position.x, rec.position.y + RH + 0.04, rec.position.z],
      desk: R.seats["dev.spacelift"].desk.at("screen"),
      stones: out.stones.map((st) => [st.g.position.x, st.g.position.y + 0.55, st.g.position.z]),
    };
    return out;
  }

  // the yaw that turns an upright card at `at` to face the camera (a card reads front on)
  let v3a = null;
  const faceCam = (g) => {
    const cam = Deck.world && Deck.world.camera;
    if (!cam) return 0;
    v3a = v3a || new THREE.Vector3();
    cam.getWorldPosition(v3a);
    return Math.atan2(v3a.x - g.position.x, v3a.z - g.position.z);
  };
  // a point on a card's face: dx along it, y up it (the card turned by its yaw)
  const onFace = (g, dx, y, dz) => {
    const r = g.rotation.y, s = g.scale.x;
    return [g.position.x + Math.cos(r) * dx * s + Math.sin(r) * (dz || 0) * s, g.position.y + y * s, g.position.z - Math.sin(r) * dx * s + Math.cos(r) * (dz || 0) * s];
  };
  // where a tile or a card is this frame: a spot, a point, { from, to, k } (with a small hop) or
  // { ride: <a map arrow>, k } (along the arrow the viewer sees)
  function placeOf(R, at) {
    if (!at) return null;
    if (typeof at === "string" || Array.isArray(at)) return spot(at);
    if (at.ride) {
      const w = LINKS.ways[at.ride];
      if (!w) throw new Error('05-place.js: { ride: "' + at.ride + '" } is not a map arrow');
      const p = R.change.linkAt(w, U.inOut(U.clamp01(at.k || 0)), { thickness: 0.034, arc: LINKS.arc[at.ride] || 0 });
      return [p[0], Math.max(p[1], GY), p[2]];
    }
    if (at.from) {
      const a = placeOf(R, at.from), b = placeOf(R, at.to), k = U.inOut(U.clamp01(at.k || 0));
      if (!a || !b) return a || b;
      return [U.lerp(a[0], b[0], k), U.lerp(a[1], b[1], k) + (at.hop == null ? 0.45 : at.hop) * Math.sin(Math.PI * k), U.lerp(a[2], b[2], k)];
    }
    return null;
  }

  // ------------------------------------------------------------------------------------------
  // build: the whole picture, once
  // ------------------------------------------------------------------------------------------
  function build(ctx) {
    const { kit, group } = ctx;
    const narrow = !!(Deck.world && Deck.world.narrow);
    // (links: false: the place draws the page's two lines itself, below, and the repo map's arrows
    // stand in for the zone's fixed lines from main to the admin stack and on to the layer piles)
    // (repo looks) the zone draws no repo: the config, runbook and module repos each have their own
    // shape and hue, and the admin wrapper its small grey pile, all drawn by buildPieces (P8)
    // (the admin wrapper's pile too, since the round's last draft: plain grey pages, no bars)
    const P = Deck.parts.platform(kit, { scale: 1, bays: ["shared", "analytics", "spare"], repos: [], guide: true, links: false, plate: true, look: "board" });
    group.add(P.group);
    // the page's two thin lines: main, and your branch above it (path.0, path.1)
    R_pageLines(kit, group);
    const R = { P, group, kit }; // the built parts (the escape hatch: o.raw)

    // a desk and a person at each place where somebody works: GitHub, Spacelift, Databricks
    const seat = (who, zone) => {
      const d = P.desk(who, zone), desk = Deck.parts.desk(kit, { side: d.side });
      desk.group.position.set(...d.at);
      const person = who === "dev" ? Deck.parts.developer(kit, { height: 2.6 }) : Deck.parts.teammate(kit, { height: 2.6, seated: true });
      group.add(desk.group, person.group);
      desk.sit(person);
      return { desk, person, zone, who };
    };
    R.seats = {};
    for (const zone of ["github", "spacelift", "databricks"]) {
      R.seats["dev." + zone] = seat("dev", zone);
      R.seats["mate." + zone] = seat("mate", zone);
    }

    // the three warehouses: dev-shared, dev-data-science, and the spare bay's (a planned one only)
    R.units = {};
    R.names = {};
    for (const [id, name] of [["shared", "dev-shared"], ["analytics", "dev-data-science"], ["spare", "dev-data-science-team"]]) {
      // (D86) navy, the board's Databricks look; no lava on the lid (the pads carry the district's colour)
      R.units[id] = Deck.parts.unit(kit, { bay: P.bay(id), key: id, look: { body: "#1b3139", plinth: "#0f2329" } }); // (key: data-key "name.<id>", "cost.<id>")
      group.add(R.units[id].group);
      R.names[id] = R.units[id].label(name);
      R.names[id]._base = name;
    }

    // the state files: this stack's card (dev-shared, then dev-data-science) and the Azure side's, dim,
    // in one open tray on the footing's bare front corner
    const sc = R.units.shared.scale;
    // (D86) in the board's navy; the bars stay bone, the write edge purple
    const CARDS = { card: "#17253d", tray: "#0e1726" };
    R.card = Deck.parts.stateCard(kit, { rows: 2, tray: false, colors: CARDS });
    R.card2 = Deck.parts.stateCard(kit, { rows: 1, tray: false, colors: CARDS });
    R.tray = Deck.parts.container(kit, { cards: [R.card, R.card2], scale: sc, color: CARDS.tray });
    R.tray.group.position.set(...P.at("state"));
    group.add(R.tray.group);
    R.card2.row(0).set(1);

    // where the plug stands: on the service pile's front face; the stand-in (the mock provider) on
    // the page, in the gap between the config repo and the runbook repo, a little in front
    const plugAt = (id) => {
      const q = L.stacks[id];
      return [q.at[0], q.at[1] + q.h * 0.45, q.at[2] + q.d / 2 + 0.01];
    };
    const rc = L.repos.config, rk = L.repos.code;
    const mockAt = [(rc.at[0] + rc.w / 2 + rk.at[0] - rk.w / 2) / 2, L.zones.github.top + 0.45, (rc.at[2] + rk.at[2]) / 2 + 0.35];
    // (Version 8) the runbook repo's own places on the page's lines: its branch line in front of it
    // (a commit lands there), and main in front of it (a merge lands there)
    const gz = L.zones.github, gy = gz.top + 0.03;
    const branchCode = [rk.at[0] - 0.5, gy, L.points.branch[2]];
    const mainCode = [rk.at[0], gy, L.lines.main[0][2]];
    R.pts = { branchCode, mainCode };
    const sideOf = (id) => {
      const b = L.bays[id];
      return [b.x - b.w / 2 + 0.12, L.zones.databricks.top + 0.06, b.z + 0.35];
    };
    // the change: from the developer's GitHub monitor; the units' and the card's own points
    R.change = Deck.parts.change(kit, {
      platform: P, parent: group, from: R.seats["dev.github"].desk.at("screen"),
      points: {
        "bay.shared": R.units.shared.at("front"), "eyelet.shared": R.units.shared.at("eyelet"),
        "bay.analytics": R.units.analytics.at("front"), "eyelet.analytics": R.units.analytics.at("eyelet"),
        "bay.spare": R.units.spare.at("front"),
        "row.shared": R.card.anchor(0), "row.analytics": R.card.anchor(1),
        // where a link thread meets a warehouse: the plinth's left side, low (o.change.link)
        "side.shared": sideOf("shared"), "side.analytics": sideOf("analytics"),
        // the state card's front, low (a link to state: create.3)
        "card.front": R.tray.at("name"),
        // the provider's plug on the service pile, the stand-in on the page, the yard's front
        "plug.service": plugAt("service"), mock: mockAt,
        // (D63) the module repo's top and a pile's: job.2's line from the module repo (D115: to the
        // service pile, whose code calls the module)
        "module.top": L.repos.module.top, "foundation.top": L.stacks.foundation.top, "service.top": L.stacks.service.top,
        yard: [L.zones.databricks.x, L.zones.databricks.top + 0.1, L.zones.databricks.z + L.zones.databricks.d / 2 - 0.3],
        // (Version 8) the runbook repo's branch line and main; your Spacelift desk's monitor
        "branch.code": branchCode, "main.code": mainCode,
        "desk.spacelift": R.seats["dev.spacelift"].desk.at("screen"),
        // (Version 7) the top of a warehouse's first cluster block (job.3's thread lands on it);
        // the teammate's Spacelift monitor (merge.1's ghost run leaves from it)
        "block.shared": R.units.shared.at("blocks"), "block.analytics": R.units.analytics.at("blocks"),
        "desk.mate": R.seats["mate.spacelift"].desk.at("screen"),
      },
    });

    // the creature (one; it sits where the step's mistake is)
    R.creature = Deck.parts.creature(kit);
    group.add(R.creature.group);

    // the provider's plug on the service pile's front face (ref.0, job.1, end.0): the databricks
    // provider. (Version 8: the foundation pile has none; no Azure resource is in the story, D34)
    R.plug = Deck.parts.plug(kit, { size: narrow ? 2.2 : 1.6 }); // (1.6: big enough to be the subject of a step; a phone 2.2, deck 6)
    R.plug.group.position.set(...plugAt("service"));
    R.plugAt = plugAt("service");
    group.add(R.plug.group);
    // the stand-in (the mock provider): the same plug as an outline only, on the page between the
    // config repo and the runbook repo, where your tests' dots visit it (job.3)
    R.mock = Deck.parts.plug(kit, { size: 2.4, outline: true }); // (2.4: the subject of job.3, as big as the gap allows)
R.mock.group.position.set(mockAt[0], mockAt[1], mockAt[2]);
    // (D117) its two places: on the page between the config and runbook repos, or in front of the module repo
    { const qm = L.repos.module; R.mockSpots = { page: mockAt.slice(), module: [qm.at[0] - 1.05, mockAt[1], qm.at[2] + qm.d / 2 + 1.45] }; R.mockSpot = "page"; }
    group.add(R.mock.group);

    // (Version 7) a small pull request for each repo a story's pull request lands on: the config
    // repo (job.6, rename.2, end.0) and the runbook repo (job.10). Each stands on its repo's branch
    // line and, merged, slides onto `main` (o.pr)
    R.prs = {};
    for (const id of ["config", "code"]) {
      R.prs[id] = Deck.parts.pullRequest(kit, { size: narrow ? 1.25 : 1 });
      group.add(R.prs[id].group);
    }
    // where each stands: on its branch line, a little to the right of where a commit's dot rests;
    // merged: where that line meets `main`
    R.prAt = {
      // (the config repo's: on the page's two lines right in front of that repo, clear of the
      // runbook repo's branch line, where your branch's dot rests)
      config: { branch: [rc.at[0] - 0.25, gy, L.lines.branch[1][2]], main: [rc.at[0] - 0.25, gy, L.lines.main[0][2]] },
      code: { branch: [branchCode[0] + 0.62, branchCode[1], branchCode[2] - 0.05], main: [mainCode[0] + 0.55, mainCode[1], mainCode[2] + 0.05] },
    };

    // the place's own page labels (o.label(key, a | "text")): each built once, hidden until asked
    const lab = (key, text, at, lo) => {
      R.labels[key] = kit.label2d(text, Object.assign({ parent: group, at, size: narrow ? 14 : 15, color: "fg", bg: "plate", valign: "bottom", offset: [0, -8] }, lo || {}));
      R.labels[key]._base = text; // o.label(key, 1) after o.label(key, "other words") shows these again
      return R.labels[key];
    };
    R.labels = {};
    // (D65) each ground's name, large and flat on its front edge, in its own ink, like a map's
    R.floorNames = {};
    const FLOOR_INK = { github: "#5fed83", spacelift: "#b79cff", azure: "#5ea0ef", databricks: "#ff8f78" };
    // (D88) in the boards' look the districts' middles stay clear: Databricks' yard has no floor word
    // (its pads, subnets and lake carry it; the page label and the minimap keep its name), and
    // Spacelift's name is lettered small on the plate's front skirt, with its subtitle, upright
    for (const id of ["github", "spacelift", "azure", "databricks"]) {
      const z = L.zones[id];
      if (!z || !Deck.zones || !Deck.zones[id]) continue;
      if (id === "databricks") continue;
      if (id === "spacelift") {
        const m = kit.text((String(Deck.zones[id].name) + " · " + String(Deck.zones[id].sub || "")).toUpperCase(), { size: 0.11, font: "display", color: FLOOR_INK[id], weight: 800, pad: 0.02 });
        const maxW = z.r * 1.3;
        if (m.userData.w > maxW) m.scale.setScalar(maxW / m.userData.w);
        // centred on the plate's front face (z.z + z.r), left of the confirm plaza
        m.position.set(z.x - 0.35, z.top / 2, z.z + z.r + 0.006);
        m.material.opacity = 0;
        m.renderOrder = 2;
        m.userData.noFrame = true;
        m.userData.floorName = id;
        m.userData.skirt = 0.75; // its strength's ceiling (draw)
        m.userData.decor = true;
        group.add(m);
        R.floorNames[id] = m;
        continue;
      }
      const m = kit.text(String(Deck.zones[id].name).toUpperCase(), { size: Math.min(0.95, z.w * 0.1), font: "display", color: FLOOR_INK[id], weight: 800, pad: 0.04 });
      m.rotation.x = -Math.PI / 2;
      if (z.r) {
        // (review) a round ground (the dial): inside its flat face, toward the front, clear of the rim
        // and the tick ring: the widest chord at that depth, not the bounding square
        const rf = z.r * 0.66, dz = z.r * 0.36, chord = 2 * Math.sqrt(Math.max(0.01, rf * rf - dz * dz));
        if (m.userData.w > chord) m.scale.setScalar(chord / m.userData.w);
        m.position.set(z.x, z.top + 0.015, z.z + dz);
      } else {
        if (m.userData.w > z.w * 0.86) m.scale.setScalar((z.w * 0.86) / m.userData.w);
        m.position.set(z.x, z.top + 0.015, z.z + z.d / 2 - (m.userData.h * m.scale.y) / 2 - 0.25);
      }
      m.material.opacity = 0;
      m.renderOrder = 1;
      m.userData.noFrame = true;
      m.userData.floorName = id;
      m.userData.decor = true; // a map's backdrop, not words a step asks you to read (the audit leaves it out)
      group.add(m);
      R.floorNames[id] = m;
    }
    // (D66) each ground's landmark is a SYMBOL of what the ground does, at its back, in the deck's
    // line-art look: lines and marks in the ground's ink, any body opaque and dark with ink edges,
    // quietened by colour (never see-through). GitHub: a commit graph, a branch leaving `main` and
    // merging back (what your entry does by pull request). Spacelift: a run's three stages as gates on
    // the dial, plan (a dashed outline), confirm (a tick), apply (a solid block). (D86) Databricks:
    // none now: the lake and its table yard (R.district.databricks) say it. Azure: none (its footing is it).
    R.landmarks = {};
    {
      const DARK = new THREE.Color("#14131d"), DIM = new THREE.Color("#0c0b12");
      for (const id of ["github"]) {
        const z = L.zones[id];
        if (!z) continue;
        const g = new THREE.Group();
        const edges = [];
        const bodyMat = kit.mat("#14131d");
        const inkMat = kit.flat(FLOOR_INK[id]);
        const INK = new THREE.Color(FLOOR_INK[id]);
        const add = (m) => ((m.userData.noFrame = true), g.add(m), m);
        // an ink bar from a to b (a line with thickness), an ink ball, a dark body with ink edges
        const bar = (a, b, r) => {
          const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b), len = va.distanceTo(vb);
          const m = add(new THREE.Mesh(new THREE.CylinderGeometry(r || 0.03, r || 0.03, len, 8), inkMat));
          m.position.copy(va).add(vb).multiplyScalar(0.5);
          m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize());
          return m;
        };
        const ball = (at, r) => {
          const m = add(new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), inkMat));
          m.position.set(...at);
          return m;
        };
        const body = (geo, at) => {
          const m = add(new THREE.Mesh(geo, bodyMat));
          m.position.set(...at);
          const e = kit.outline(geo, { color: FLOOR_INK[id], thickness: 0.026, dash: 0 });
          e.position.copy(m.position);
          add(e);
          edges.push(e);
          return m;
        };
        const y = z.top;
        if (id === "github") {
          // the commit graph, drawn flat on the ground along the back, like a map's symbol (standing,
          // it rose behind the panels in the close shots): main, a branch that leaves it, gains two
          // commits and merges back; the merge commit is the larger ball
          const zm = z.z - z.d / 2 + 0.75, zb = z.z - z.d / 2 + 0.3, gy = y + 0.06, x0 = z.x - z.w * 0.4, x1 = z.x + z.w * 0.4, R0 = 0.045, B0 = 0.1;
          bar([x0, gy, zm], [x1, gy, zm], R0);
          const step = (x1 - x0) / 6;
          for (let i = 0; i <= 6; i++) if (i !== 4) ball([x0 + i * step, gy, zm], B0);
          bar([x0 + step, gy, zm], [x0 + step * 1.6, gy, zb], R0);
          bar([x0 + step * 1.6, gy, zb], [x0 + step * 3.4, gy, zb], R0);
          bar([x0 + step * 3.4, gy, zb], [x0 + step * 4, gy, zm], R0);
          ball([x0 + step * 2, gy, zb], B0);
          ball([x0 + step * 3, gy, zb], B0);
          ball([x0 + step * 4, gy, zm], B0 * 1.6);
        } else if (id === "databricks") {
          // the data: a stack of disks at the back, the tables a warehouse answers queries from
          const back = z.z - z.d / 2 + 0.6;
          for (const dx of [-z.w * 0.3, z.w * 0.3]) for (let k = 0; k < 4; k++) body(new THREE.CylinderGeometry(0.42, 0.42, 0.16, 28), [z.x + dx, y + 0.08 + k * 0.22, back]);
        }
        g.userData.landmark = id;
        group.add(g);
        R.landmarks[id] = { group: g, bodyMat, inkMat, INK, edges, beacon: null, a: -1, lit: null };
      }
      R.landmarkDim = (lm, a) => {
        lm.bodyMat.color.copy(DIM).lerp(DARK, a);
        lm.inkMat.color.copy(DIM).lerp(lm.INK, 0.25 + 0.75 * a);
      };
    }
    // (D70 stage two) the districts' own pieces, low and symbolic, each from what its product is.
    //   GitHub      a review gate over the branch (a low frame, its panel striped like a diff), a
    //               pull request's pink arc from the branch's head to the merge, the merge junction
    //               (purple rings: purple is "merged" there)
    //   Spacelift   the circuit (a dashed track round the dial) and the confirm gate on the run's
    //               lane: shut and amber while a run waits (o.runStage(2)), open and mint once
    //               confirmed (3); the run's own pads under PLAN, CONFIRM, APPLY
    //   Databricks  the table yard at the back (two groups of low tiles, raw and curated, a dot and a
    //               stripe on each) inside one lava band, the catalog; a scalloped waterline in front
    //   Azure       the resource group's dashed boundary round the footing, and the vault's square
    //               bin round the state tray
    // All backdrop (decor). Each district's group fades with its ground (the landmarks' rule).
    R.district = {};
    R.gate = null;
    {
      const flat = (c, a) => {
        const m = new THREE.MeshBasicMaterial({ color: kit.color(c), transparent: true, opacity: a == null ? 1 : a, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide });
        m.userData.baseOpacity = m.opacity;
        m.userData.wasTransparent = true;
        m.userData.baseDepthWrite = false;
        return m;
      };
      const mk = (id) => {
        const g = new THREE.Group();
        g.userData.decor = true;
        g.userData.noFrame = true;
        group.add(g);
        R.district[id] = { g, a: -1 };
        return g;
      };
      const put = (g, geo, mat, at, rx) => {
        const m = new THREE.Mesh(geo, mat);
        m.position.set(...at);
        if (rx) m.rotation.x = rx;
        m.userData.noFrame = true;
        m.renderOrder = 2;
        g.add(m);
        return m;
      };
      const FLATX = -Math.PI / 2;
      const tube = (g, pts, mat, r) => {
        const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q))), Math.max(12, pts.length * 6), r, 6, false), mat);
        m.userData.noFrame = true;
        g.add(m);
        return m;
      };
      {
        // GitHub: the same numbers as its commit graph above
        const z = L.zones.github, g = mk("github"), y = z.top;
        const zm = z.z - z.d / 2 + 0.75, zb = z.z - z.d / 2 + 0.3, x0 = z.x - z.w * 0.4, step = (z.w * 0.8) / 6;
        const PURPLE = flat("#a371f7", 0.95), PINK = flat("#db61a2", 0.95), GREEN = flat("#3fb950", 0.95), RED = flat("#f85149", 0.9), FRAME = flat(FLOOR_INK.github, 0.9), DARKP = flat("#0d1a12", 0.95);
        // the merge junction: two flat purple rings round the merge commit
        const mx = x0 + step * 4;
        put(g, new THREE.RingGeometry(0.2, 0.26, 40), PURPLE, [mx, y + 0.02, zm], FLATX);
        put(g, new THREE.RingGeometry(0.4, 0.425, 48), flat("#a371f7", 0.5), [mx, y + 0.02, zm], FLATX);
        put(g, new THREE.SphereGeometry(0.105, 16, 12), PURPLE, [mx, y + 0.2, zm]);
        // the pull request's arc, from the branch's head over the gate to the merge
        tube(g, [[x0 + step * 2, y + 0.1, zb], [x0 + step * 3, y + 0.75, (zb + zm) / 2 - 0.1], [mx, y + 0.24, zm]], PINK, 0.014);
        // the review gate: two posts, a lintel, and a panel striped like a diff
        const gx = x0 + step * 2.55;
        for (const dz of [-0.2, 0.2]) put(g, new THREE.BoxGeometry(0.04, 0.34, 0.04), FRAME, [gx, y + 0.17, zb + dz]);
        put(g, new THREE.BoxGeometry(0.05, 0.04, 0.46), FRAME, [gx, y + 0.36, zb]);
        put(g, new THREE.BoxGeometry(0.02, 0.2, 0.34), DARKP, [gx, y + 0.22, zb]);
        [GREEN, RED, GREEN].forEach((m, i) => put(g, new THREE.BoxGeometry(0.03, 0.035, 0.26 - (i === 1 ? 0.08 : 0)), m, [gx, y + 0.29 - i * 0.065, zb - (i === 1 ? 0.04 : 0)]));
      }
      {
        // (D85) Spacelift: the circuit (a run's way round the plate), its eight station pads, the
        // confirm gate on the right-hand lane and, in front of the plate, the confirm plaza a
        // teammate's Confirm lands on. The run comes in at the front left (from GitHub), passes the
        // pads along the front, waits at the gate, and once a teammate has confirmed goes on down
        // the right-hand lane. The front lane and every pad stay off the band z 2.8 to 3.25, where
        // path.1's road and the three places' threads (o.tie) lie on the plate.
        const z = L.zones.spacelift, g = mk("spacelift"), y = z.top;
        const LX = -6.95, RX = -2.7, BZ = -0.7, FZ = 3.55, CR = 0.85, GZ = 2.55;
        const C = { fl: [LX + CR, FZ - CR], fr: [RX - CR, FZ - CR], br: [RX - CR, BZ + CR], bl: [LX + CR, BZ + CR] };
        // the loop's centre line, from the Queued pad (30 degrees round the front left corner) in the
        // direction a run goes: the front, the front right corner, the right lane, the back, the left
        const arcPts = (c, a0, a1, n) => {
          const out = [];
          for (let i = 0; i <= n; i++) {
            const a = a0 + ((a1 - a0) * i) / n;
            out.push([c[0] + CR * Math.cos(a), c[1] + CR * Math.sin(a)]);
          }
          return out;
        };
        const PI = Math.PI, loop = [];
        const addPts = (pts) => {
          for (const q of pts) if (!loop.length || Math.hypot(q[0] - loop[loop.length - 1][0], q[1] - loop[loop.length - 1][1]) > 1e-4) loop.push(q);
        };
        addPts(arcPts(C.fl, (2 * PI) / 3, PI / 2, 4));
        addPts(arcPts(C.fr, PI / 2, 0, 12));
        addPts(arcPts(C.br, 0, -PI / 2, 12));
        addPts(arcPts(C.bl, -PI / 2, -PI, 12));
        addPts(arcPts(C.fl, PI, (2 * PI) / 3, 4));
        // arc length along the loop, and a stretch of it between two lengths
        const sAt = [0];
        for (let i = 1; i < loop.length; i++) sAt.push(sAt[i - 1] + Math.hypot(loop[i][0] - loop[i - 1][0], loop[i][1] - loop[i - 1][1]));
        const sOf = (x, zz) => {
          let best = 0, bd = 1e9;
          for (let i = 0; i < loop.length - 1; i++) {
            const a = loop[i], b = loop[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
            const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (zz - a[1]) * dz) / l2)), px = a[0] + dx * t, pz = a[1] + dz * t, d = Math.hypot(px - x, pz - zz);
            if (d < bd) (bd = d), (best = sAt[i] + t * Math.sqrt(l2));
          }
          return best;
        };
        const ptAt = (sv) => {
          for (let i = 1; i < loop.length; i++)
            if (sAt[i] >= sv) {
              const t = (sv - sAt[i - 1]) / (sAt[i] - sAt[i - 1] || 1);
              return [loop[i - 1][0] + (loop[i][0] - loop[i - 1][0]) * t, loop[i - 1][1] + (loop[i][1] - loop[i - 1][1]) * t];
            }
          return loop[loop.length - 1].slice();
        };
        const stretch = (s0, s1) => {
          const out = [ptAt(s0)];
          for (let i = 0; i < loop.length; i++) if (sAt[i] > s0 + 1e-4 && sAt[i] < s1 - 1e-4) out.push(loop[i]);
          out.push(ptAt(s1));
          return out;
        };
        // a flat ribbon wd wide along a list of [x, z] points, at height yy
        const ribbon = (pts, wd, yy) => {
          const pos = [], idx = [];
          for (let i = 0; i < pts.length; i++) {
            const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
            let dx = b[0] - a[0], dz = b[1] - a[1];
            const l = Math.hypot(dx, dz) || 1;
            (dx /= l), (dz /= l);
            const nx = -dz * (wd / 2), nz = dx * (wd / 2);
            pos.push(pts[i][0] + nx, yy, pts[i][1] + nz, pts[i][0] - nx, yy, pts[i][1] - nz);
            if (i) idx.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i);
          }
          const geo = new THREE.BufferGeometry();
          geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
          geo.setIndex(idx);
          return geo;
        };
        const add = (c, a) => {
          const m = flat(c, a);
          m.blending = THREE.AdditiveBlending;
          return m;
        };
        const mesh = (geo, mat, order) => {
          const m = new THREE.Mesh(geo, mat);
          m.userData.noFrame = true;
          m.renderOrder = order == null ? 2 : order;
          g.add(m);
          return m;
        };
        const pathIn = (parent, pts, c, a, th, dash, gap) => {
          const e = kit.path(pts, { color: c, thickness: th, dash: dash || 0, gap: gap || 0 });
          e.material.depthWrite = false;
          e.material.fog = false;
          e.material.opacity = a;
          e.material.userData.baseOpacity = a;
          e.material.userData.wasTransparent = true;
          e.material.userData.baseDepthWrite = false;
          e.userData.noFrame = true;
          e.renderOrder = 3;
          parent.add(e);
          return e;
        };
        // the four stretches: BACK (quiet), BEFORE (Queued to Planning), WAIT (Planning to the gate),
        // AFTER (the gate down the right lane). Each has its own materials, so draw() can tone it
        const sPlan = sOf(-4.0, FZ), sGate = sOf(RX, GZ), sBack = sOf(RX, BZ + CR), sEnd = sAt[sAt.length - 1];
        const lane = (s0, s1, edge, core, dashC, dashA, glowC, glowA) => {
          const pts = stretch(s0, s1), L3 = pts.map((q) => [q[0], y + 0.0055, q[1]]);
          const o = { edge: flat(edge, 0.9), core: flat(core, 0.95), glow: glowC ? add(glowC, glowA) : null };
          if (o.glow) mesh(ribbon(pts, 0.38, y + 0.002), o.glow, 1);
          mesh(ribbon(pts, 0.26, y + 0.003), o.edge, 2);
          mesh(ribbon(pts, 0.19, y + 0.004), o.core, 2);
          o.dash = pathIn(g, L3, dashC, dashA, 0.02, 0.09, 0.09).material;
          o.base = { edge: 0.9, core: 0.95, glow: glowA || 0, dash: dashA };
          o.col = { edge: new THREE.Color(edge), glow: glowC ? new THREE.Color(glowC) : null, dash: new THREE.Color(dashC), core: new THREE.Color(core) };
          return o;
        };
        R.circuit = {
          back: lane(sBack, sEnd, "#3e3e56", "#1b1b28", "#6b6b8c", 0.75, null, 0),
          before: lane(0, sPlan, "#7862f7", "#221f36", "#f4f6ff", 0.9, "#7c47fc", 0.2),
          wait: lane(sPlan, sGate, "#7862f7", "#221f36", "#f4f6ff", 0.9, "#7c47fc", 0.2),
          after: lane(sGate, sBack, "#7862f7", "#221f36", "#d9ccff", 0.8, "#7c47fc", 0.16),
          AMBER: new THREE.Color("#f0a62a"), MINT: new THREE.Color("#33ffd9"), MINT_DASH: new THREE.Color("#94ffeb"), MINT_CORE: new THREE.Color("#12272a"),
        };
        // the entry chevrons at the front left: where a run comes in from GitHub (your merge starts it)
        {
          const ch = [], cm = flat("#9a70ff", 0.6);
          for (let k = 0; k < 3; k++) {
            const cx = -7.3 + k * 0.1;
            for (const sg of [-1, 1]) {
              const m = mesh(new THREE.PlaneGeometry(0.12, 0.025), cm, 3);
              m.rotation.x = FLATX;
              m.rotation.z = (-sg * PI) / 4;
              m.position.set(cx - 0.042, y + 0.007, FZ - sg * 0.042);
              ch.push(m);
            }
          }
          R.circuit.chev = cm;
        }
        // a run's eight states, one pad each, in the order they happen: Queued, Preparing,
        // Initializing, Planning (before the gate), Unconfirmed (waiting at the gate), Confirmed,
        // Applying, Finished (past it). Lit as far as the run has come (o.runStage): 1 the first
        // four, 2 the fifth in amber, 3 all eight. None stands under a pile
        const PADS = [[-6.525, 3.436], [-5.7, FZ], [-4.85, FZ], [-4.0, FZ], [-3.125, 3.436], [RX, 2.1], [RX, 1.25], [RX, 0.4]];
        // (D88) the board's pads: a violet-filled disc with a violet ring; the inner ring and dot say
        // how far the run has come (white, amber at Unconfirmed, mint past the gate)
        const padBody = flat("#2a1f55", 0.95), padRing = flat("#9a70ff", 0.9), dashRing = (rr, n) => {
          const segs = [];
          for (let k = 0; k < n; k++) {
            const a0 = (k / n) * 2 * PI, a1 = a0 + (0.55 * 2 * PI) / n;
            segs.push([new THREE.Vector3(Math.cos(a0) * rr, 0, Math.sin(a0) * rr), new THREE.Vector3(Math.cos(a1) * rr, 0, Math.sin(a1) * rr)]);
          }
          return segs;
        };
        R.runDots = [];
        PADS.forEach(([px, pz], i) => {
          const pg = new THREE.Group();
          pg.position.set(px, 0, pz);
          pg.userData.noFrame = true;
          g.add(pg);
          const dm = flat(FLOOR_INK.spacelift, 0.35), gm = add(FLOOR_INK.spacelift, 0.35);
          const part = (geo, mat, yy, order, flatOn) => {
            const m = new THREE.Mesh(geo, mat);
            m.position.y = yy;
            if (flatOn) m.rotation.x = FLATX;
            m.userData.noFrame = true;
            m.renderOrder = order;
            pg.add(m);
            return m;
          };
          part(new THREE.CircleGeometry(i >= 5 ? 0.22 : 0.24, 28), gm, y + 0.006, 1, true);
          part(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 28), padBody, 0.211, 3);
          part(new THREE.RingGeometry(0.2, 0.232, 36), padRing, 0.228, 4, true);
          part(new THREE.RingGeometry(0.16, 0.185, 32), dm, 0.228, 4, true);
          part(new THREE.CircleGeometry(0.045, 16), dm, 0.229, 4, true);
          const dr = kit._bars(dashRing(0.14, 12), { color: FLOOR_INK.spacelift, thickness: 0.012, dash: 0 });
          dr.material.depthWrite = false;
          dr.material.fog = false;
          dr.material.opacity = 0.5;
          dr.material.userData.baseOpacity = 0.5;
          dr.material.userData.wasTransparent = true;
          dr.material.userData.baseDepthWrite = false;
          dr.position.y = 0.229;
          dr.userData.noFrame = true;
          dr.renderOrder = 4;
          pg.add(dr);
          R.runDots.push({ mat: dm, glow: gm, m: pg });
        });
        // the confirm gate, across the right-hand lane, facing the camera and the plaza: held shut
        // (amber) while the run waits; a teammate's Confirm arrives from the plaza along its reach and
        // the panel swings up (mint)
        const gateG = new THREE.Group();
        gateG.userData.noFrame = true;
        g.add(gateG);
        const postM = flat("#3b2396", 0.95), capM = flat("#9a70ff", 0.95);
        for (const dx of [-0.22, 0.22]) {
          const pm = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.34, 0.05), postM);
          pm.position.set(RX + dx, y + 0.17, GZ);
          const cp = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.06), capM);
          cp.position.set(RX + dx, y + 0.365, GZ);
          for (const m of [pm, cp]) (m.userData.noFrame = true), (m.renderOrder = 3), gateG.add(m);
        }
        const pivot = new THREE.Group();
        pivot.position.set(RX - 0.22, y + 0.21, GZ);
        const barMat = flat("#5d25e3", 0.72), slatM = flat("#b79cff", 0.9), lockM = flat("#ffffff", 1);
        const panel = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.16, 0.025), barMat);
        panel.position.set(0.22, 0, 0);
        pivot.add(panel);
        for (const dy of [-0.045, 0, 0.045]) {
          const sl = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.008), slatM);
          sl.position.set(0.22, dy, 0.0135);
          pivot.add(sl);
        }
        const lock = new THREE.Mesh(new THREE.CircleGeometry(0.035, 16), lockM);
        lock.position.set(0.22, 0, 0.015);
        pivot.add(lock);
        pivot.traverse((m) => ((m.userData.noFrame = true), (m.renderOrder = 4)));
        gateG.add(pivot);
        const poolG = new THREE.Mesh(new THREE.CircleGeometry(1, 24), add("#7c47fc", 0.3));
        poolG.scale.set(0.275, 0.1, 1);
        poolG.rotation.x = FLATX;
        poolG.position.set(RX, y + 0.006, GZ);
        poolG.userData.noFrame = true;
        poolG.renderOrder = 1;
        gateG.add(poolG);
        R.gate = { g: gateG, pivot, mat: barMat, lock: lockM, WAIT: new THREE.Color("#f0b429"), OPEN: new THREE.Color("#33ffd9"), REST: new THREE.Color("#5d25e3"), LOCK: new THREE.Color("#ffffff"), k: 0, at: [RX, y + 0.21, GZ + 0.016] };
        // the confirm plaza: a low landing between the plate and the road, nearest the teammate's
        // desk, where a teammate's Confirm lands. Spacelift's ink at rest; amber only while a run
        // waits; its pad mint once the teammate has confirmed
        const plz = new THREE.Group();
        plz.userData.noFrame = true;
        g.add(plz);
        const PX = -3.0, PZ = 4.3, PW = 1.2, PD = 0.7, PY = 0.02;
        const pm = (geo, mat, at, order, flatOn) => {
          const m = new THREE.Mesh(geo, mat);
          m.position.set(...at);
          if (flatOn) m.rotation.x = FLATX;
          m.userData.noFrame = true;
          m.renderOrder = order;
          plz.add(m);
          return m;
        };
        const P_ = {
          floor: add("#b79cff", 0.12), slab: flat("#1e1b22", 0.96), edgeGlow: add("#b79cff", 0.3), lampGlow: add("#b79cff", 0.25),
          post: flat("#5d25e3", 0.9), bulb: flat("#b79cff", 1), rim: flat("#b79cff", 0.9), inner: flat("#b79cff", 0.18),
        };
        pm(new THREE.PlaneGeometry(1.8, 1.2), P_.floor, [PX, 0.008, PZ], 0, true);
        pm(new THREE.BoxGeometry(PW, PY, PD), P_.slab, [PX, PY / 2, PZ], 2);
        const ex0 = PX - PW / 2, ex1 = PX + PW / 2, ez0 = PZ - PD / 2, ez1 = PZ + PD / 2;
        P_.edge = pathIn(plz, [[ex0, PY + 0.004, ez1], [ex1, PY + 0.004, ez1], [ex1, PY + 0.004, ez0]], "#b79cff", 0.9, 0.03).material;
        pm(new THREE.PlaneGeometry(PW, 0.08), P_.edgeGlow, [PX, 0.006, ez1 + 0.05], 1, true);
        pm(new THREE.PlaneGeometry(0.08, PD), P_.edgeGlow, [ex1 + 0.05, 0.006, PZ], 1, true);
        const i0 = 0.06;
        P_.outline = pathIn(plz, [[ex0 + i0, PY + 0.003, ez0 + i0], [ex1 - i0, PY + 0.003, ez0 + i0], [ex1 - i0, PY + 0.003, ez1 - i0], [ex0 + i0, PY + 0.003, ez1 - i0], [ex0 + i0, PY + 0.003, ez0 + i0]], "#7862f7", 0.8, 0.012, 0.08, 0.06).material;
        // the confirm pad: a rim, a soft inner disc, a turning dashed ring and four crosshair ticks
        const CZ = 4.22;
        pm(new THREE.RingGeometry(0.18, 0.2, 32), P_.rim, [PX, PY + 0.005, CZ], 4, true);
        pm(new THREE.CircleGeometry(0.14, 24), P_.inner, [PX, PY + 0.004, CZ], 3, true);
        const ring = kit._bars(dashRing(0.165, 8), { color: "#b79cff", thickness: 0.01, dash: 0 });
        ring.material.depthWrite = false;
        ring.material.fog = false;
        ring.position.set(PX, PY + 0.006, CZ);
        ring.userData.noFrame = true;
        ring.renderOrder = 4;
        plz.add(ring);
        P_.ring = ring;
        P_.ringMat = ring.material;
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) pm(new THREE.PlaneGeometry(dx ? 0.07 : 0.012, dz ? 0.07 : 0.012), P_.rim, [PX + dx * 0.245, PY + 0.005, CZ + dz * 0.245], 4, true);
        // four lamps at the corners
        for (const [lx, lz] of [[-3.55, 4.0], [-2.45, 4.0], [-3.55, 4.6], [-2.45, 4.6]]) {
          pm(new THREE.CylinderGeometry(0.018, 0.018, 0.22, 8), P_.post, [lx, PY + 0.11, lz], 3);
          pm(new THREE.SphereGeometry(0.035, 12, 8), P_.bulb, [lx, PY + 0.245, lz], 4);
          pm(new THREE.CircleGeometry(0.1, 16), P_.lampGlow, [lx, PY + 0.004, lz], 2, true);
        }
        P_.g = plz;
        P_.tone = null;
        P_.at = [PX, PY + 0.015, CZ];
        R.plaza = P_;
      }
      {
        // (D86) Databricks in the board's look, all low (under 0.1 over the yard; the lake's wall
        // 0.1) and backdrop:
        //   the lake      the lakehouse the tables live in: a basin at the back, navy terraces down to
        //                 water, its lava wall rim and a lava glow round it (the bright parts, so they
        //                 show over the lids). It stops short of points.scratch: scratch-test stands
        //                 on its shore
        //   the catalog   one lava band on the water round the table yard: raw tiles, an arrow,
        //                 curated tiles (the tables a warehouse answers queries from)
        //   the subnets   two dotted lines inlaid on the yard's floor (Azure's network; no words)
        //   the pads      a navy inlay under each warehouse; its lava edge, front bars and glow come
        //                 WITH the warehouse (R.pads, draw: from the unit's exist and a)
        //   the bridge    the road from Spacelift's plate up onto the footing to the crossing: a ramp,
        //                 lava on its edges only, a dashed bone centre line and a bone arrow
        // Skipped: the medallion cylinders, the words (no step teaches them)
        const z = L.zones.databricks, g = mk("databricks"), y = z.top, GEO = Deck.parts.zone.geo, LW = narrow ? 1.5 : 1;
        const glowMat = (c, a) => {
          const m = flat(c, a);
          m.blending = THREE.AdditiveBlending;
          return m;
        };
        const rr = (w, d, r) => GEO.roundPts(w, d, Math.max(0.01, r));
        // a flat sheet (or a ring, with a hole) lying at yy, centred (cx, cz); shape space y = -z
        const sheet = (parent, cx, cz, pts, hole, yy, mat, order) => {
          const sh = new THREE.Shape(pts);
          if (hole) sh.holes.push(new THREE.Path(hole));
          const geo = new THREE.ShapeGeometry(sh);
          geo.rotateX(-Math.PI / 2);
          geo.translate(cx, yy, cz);
          const m = put(parent, geo, mat, [0, 0, 0]);
          if (order != null) m.renderOrder = order;
          return m;
        };
        // a solid ring between two outlines, from y0, h tall
        const ring = (parent, cx, cz, outer, inner, y0, h, mat) => {
          const sh = new THREE.Shape(outer);
          if (inner) sh.holes.push(new THREE.Path(inner));
          const geo = new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false });
          geo.rotateX(-Math.PI / 2);
          geo.translate(cx, y0, cz);
          return put(parent, geo, mat, [0, 0, 0]);
        };
        // a line through [x, y, z] points; loop(): closed, round shape points
        const line = (parent, pts3, color, th, a, dash, gap) => {
          const m = kit.path(pts3, { color, thickness: th * LW, dash: dash || 0, gap: gap || 0, opacity: a });
          m.material.depthWrite = false;
          m.material.fog = false;
          m.userData.noFrame = true;
          parent.add(m);
          return m;
        };
        const loop = (parent, cx, cz, pts, yy, color, th, a, dash, gap) => {
          const P3 = pts.map((q) => [cx + q.x, yy, cz - q.y]);
          P3.push(P3[0]);
          return line(parent, P3, color, th, a, dash, gap);
        };
        const flatPiece = (geo, x, yy, zz) => {
          geo.rotateX(-Math.PI / 2);
          geo.translate(x, yy, zz);
          return geo;
        };

        // ---- the lake ----
        const LX0 = -0.55, LX1 = 6.6, LZ0 = -3.42, LZ1 = -2.2, lw = LX1 - LX0, ld = LZ1 - LZ0, lcx = (LX0 + LX1) / 2, lcz = (LZ0 + LZ1) / 2, LR = 0.4;
        const out = rr(lw, ld, LR), ins = (i) => GEO.insetPoly(out, i);
        sheet(g, lcx, lcz, rr(lw + 0.3, ld + 0.3, LR + 0.15), out, y + 0.002, glowMat("#ff3621", 0.35));
        // (D88) the wall and terraces are low (0.04, 0.025, 0.015), so the water and the catalog's
        // band show from the low cameras (the 0.1 wall hid them behind dev-shared)
        ring(g, lcx, lcz, out, ins(0.07), y, 0.04, flat("#0b2026", 0.95)); // the wall
        loop(g, lcx, lcz, ins(0.03), y + 0.042, "#ff3621", 0.028, 0.95);
        ring(g, lcx, lcz, ins(0.07), ins(0.15), y, 0.025, flat("#1b3139", 0.95)); // terrace 1
        loop(g, lcx, lcz, ins(0.15), y + 0.027, "#ff5f46", 0.016, 0.95);
        ring(g, lcx, lcz, ins(0.15), ins(0.22), y, 0.015, flat("#0b2026", 0.95)); // terrace 2
        loop(g, lcx, lcz, ins(0.22), y + 0.017, "#ff9e94", 0.012, 0.7);
        sheet(g, lcx, lcz, rr(lw - 0.44, ld - 0.44, 0.18), null, y + 0.01, flat("#12566b", 0.95));
        const shimmer = glowMat("#2a8fa8", 0.28);
        sheet(g, lcx, lcz, rr(lw - 0.64, ld - 0.64, 0.1), null, y + 0.012, shimmer);
        R.lake = { mat: shimmer };
        // the shoreline: a scalloped line along the water's back edge, and a light strip under it
        {
          const sz = LZ0 + 0.22, sx0 = LX0 + 0.5, sx1 = LX1 - 0.5, pts3 = [];
          for (let x = sx0; x <= sx1 + 1e-6; x += 0.03) pts3.push([x, y + 0.016, sz + 0.02 + 0.06 * Math.abs(Math.sin((Math.PI * (x - sx0)) / 0.12))]);
          put(g, flatPiece(new THREE.PlaneGeometry(sx1 - sx0, 0.08), (sx0 + sx1) / 2, y + 0.013, sz + 0.05), flat("#2fa3bd", 0.45), [0, 0, 0]);
          line(g, pts3, "#eeede9", 0.012, 0.75);
        }
        // ---- the catalog's band and the table yard on the water ----
        // (D88) the band is a raised slab (0.06), and on it ONE row of larger tiles along its length:
        // three raw tables in bone, a bone arrow, three curated tables in lava-light (the board's
        // amber dot is lava-light: amber means waiting). They read as two groups from every camera
        {
          const cx = 3.6, cz = -2.81, BW = 4.9, BD = 0.6, BH = 0.06, cat = rr(BW, BD, 0.12), yt = y + BH;
          ring(g, cx, cz, cat, null, y, BH, flat("#0b2026", 0.95));
          loop(g, cx + 0.03, cz + 0.03, cat, yt + 0.001, "#bd2b26", 0.05, 0.9);
          loop(g, cx, cz, cat, yt + 0.004, "#ff3621", 0.04, 0.95);
          const TW = 0.55, TD = 0.28, TH = 0.03, STEP = 0.66;
          const tiles = (gx, top, edge, bar) => {
            const T = [], E = [], B = [];
            for (let i = 0; i < 3; i++) {
              const tx = gx + (i - 1) * STEP, b = new THREE.BoxGeometry(TW, TH, TD);
              b.translate(tx, yt + TH / 2, cz);
              T.push(b);
              for (const [ex, ez, lx, lz] of [[0, -TD / 2 + 0.008, TW, 0.016], [0, TD / 2 - 0.008, TW, 0.016], [-TW / 2 + 0.008, 0, 0.016, TD], [TW / 2 - 0.008, 0, 0.016, TD]]) E.push(flatPiece(new THREE.PlaneGeometry(lx, lz), tx + ex, yt + TH + 0.002, cz + ez));
              for (const dz of [-0.06, 0.0, 0.06]) B.push(flatPiece(new THREE.PlaneGeometry(TW * 0.62, 0.022), tx, yt + TH + 0.003, cz + dz));
            }
            put(g, GEO.merge(T), flat(top, 0.95), [0, 0, 0]);
            put(g, GEO.merge(E), flat(edge, 0.95), [0, 0, 0]);
            put(g, GEO.merge(B), flat(bar, 0.85), [0, 0, 0]);
          };
          tiles(cx - 1.42, "#2b3d44", "#eeede9", "#cfcac0"); // raw: bone
          tiles(cx + 1.42, "#4a2421", "#ff9e94", "#ffc4bc"); // curated: lava-light
          const ARW = flat("#eeede9", 0.95);
          put(g, flatPiece(new THREE.PlaneGeometry(0.22, 0.03), cx - 0.04, yt + 0.004, cz), ARW, [0, 0, 0]);
          put(g, flatPiece(new THREE.CircleGeometry(0.075, 3), cx + 0.1, yt + 0.004, cz), ARW, [0, 0, 0]);
        }
        // ---- the subnets, inlaid on the floor (drawn before the bays' brackets, so under them) ----
        {
          const SUB = "#83b9f9", yy = y + 0.006;
          const back = loop(g, 3.6, -2.805, rr(8.5, 1.33, 0.5), yy, SUB, 0.016, 0.55, 0.03, 0.09);
          // the front one is open on the left, where the crossing is
          const front = line(g, [[-0.3, yy, 0.75], [7.85, yy, 0.75], [7.85, yy, -2.06], [-0.75, yy, -2.06], [-0.75, yy, -0.3]], SUB, 0.016, 0.55, 0.03, 0.09);
          back.renderOrder = front.renderOrder = -9.4;
        }
        // ---- the pads under the two warehouses ----
        R.pads = {};
        for (const id of ["shared", "analytics"]) {
          const b = L.bays[id];
          if (!b) continue;
          const cz = b.z, PW = 2.3, PD = 2.1;
          sheet(g, b.x, cz, rr(PW, PD, 0.08), null, y + 0.003, flat("#0b2026", 0.75), -9.5);
          const pg = new THREE.Group();
          pg.userData.decor = true;
          pg.userData.noFrame = true;
          group.add(pg);
          loop(pg, b.x, cz, rr(PW, PD, 0.08), y + 0.006, "#ff5f46", 0.03, 0.95);
          loop(pg, b.x, cz, GEO.insetPoly(rr(PW, PD, 0.08), 0.07), y + 0.006, "#ff9e94", 0.012, 0.35);
          const bars = [];
          let x = b.x - (0.6 + 0.6 + 0.55 + 0.24) / 2;
          for (const len of [0.6, 0.6, 0.55]) {
            const geo = new THREE.PlaneGeometry(len, 0.022);
            geo.translate(x + len / 2, y + 0.003 + 0.011, cz + PD / 2 + 0.004);
            bars.push(geo);
            x += len + 0.12;
          }
          put(pg, GEO.merge(bars), flat("#ff3621", 0.95), [0, 0, 0]);
          const gm = glowMat("#ff3621", 0.16);
          put(pg, new THREE.PlaneGeometry(2.8, 2.5), gm, [b.x, y + 0.001, cz], FLATX);
          R.pads[id] = { g: pg, glow: gm, a: -1 };
        }
        // ---- the light bridge: from Spacelift's plate (its edge x -2.4, top 0.19) up onto the
        // footing to the crossing's opening (x -1.12; 0.9 wide, about the opening) ----
        {
          const zc = L.points.crossing[2], z0 = zc - 0.45, Y0 = 0.195, Y1 = L.zones.azure.top + 0.015, XA = -2.4, XB = L.zones.azure.x - L.zones.azure.w / 2 + 0.42, XC = -1.12;
          const prof = new THREE.Shape([new THREE.Vector2(XA, 0), new THREE.Vector2(XC, 0), new THREE.Vector2(XC, Y1), new THREE.Vector2(XB, Y1), new THREE.Vector2(XA, Y0)]);
          const geo = new THREE.ExtrudeGeometry(prof, { depth: 0.9, bevelEnabled: false });
          geo.translate(0, 0, z0);
          put(g, geo, flat("#132238", 0.96), [0, 0, 0]).renderOrder = 1;
          const edge = (zz, color, th, a, dash, gap) => line(g, [[XA, Y0 + 0.004, zz], [XB, Y1 + 0.004, zz], [XC, Y1 + 0.004, zz]], color, th, a, dash, gap);
          edge(z0 + 0.02, "#ff5f46", 0.02, 0.9);
          edge(z0 + 0.88, "#ff5f46", 0.02, 0.9);
          edge(zc, "#eeede9", 0.03, 0.85, 0.14, 0.1);
          // its sides lit in Azure's blue (the footing it climbs), the bone arrow into the crossing,
          // a soft cyan glow under it
          for (const zz of [z0 - 0.003, z0 + 0.903]) line(g, [[XA, Y0 * 0.5, zz], [XB, Y1 * 0.6, zz], [XC, Y1 * 0.6, zz]], "#0078d4", 0.02, 0.7);
          put(g, flatPiece(new THREE.CircleGeometry(0.07, 3), -1.22, Y1 + 0.006, zc), flat("#eeede9", 0.9), [0, 0, 0]);
          put(g, new THREE.PlaneGeometry(0.6, 1.3), glowMat("#50e6ff", 0.16), [-2.15, 0.012, zc], FLATX);
          put(g, new THREE.PlaneGeometry(0.42, 1.3), glowMat("#50e6ff", 0.16), [-1.69, 0.205, zc], FLATX);
        }
      }
      {
        // (D76) the neon pass: what makes a ground a lit district. Each ground gets a bright rim on
        // its top edge, a curtain of light rising from that edge (additive, fading upward) and a soft
        // pool of its colour on the floor round it; its subtitle is lettered under its name. The
        // road along the front is a wide lit band with a dashed centre line.
        R.neon = {};
        const NEON = { github: "#3fff7a", spacelift: "#b06cff", azure: "#2f9bff", databricks: "#ff5a3c" };
        const add = (c, a) => {
          const m = flat(c, a);
          m.blending = THREE.AdditiveBlending;
          return m;
        };
        // a strip of light standing on the segment a-b: full colour at the foot, nothing at the top
        const curtain = (g, a, b, h, hue, alpha) => {
          const geo = new THREE.BufferGeometry();
          geo.setAttribute("position", new THREE.Float32BufferAttribute([a[0], a[1], a[2], b[0], b[1], b[2], b[0], b[1] + h, b[2], a[0], a[1] + h, a[2]], 3));
          const c = new THREE.Color(hue);
          geo.setAttribute("color", new THREE.Float32BufferAttribute([c.r, c.g, c.b, c.r, c.g, c.b, 0, 0, 0, 0, 0, 0], 3));
          geo.setIndex([0, 1, 2, 0, 2, 3]);
          const m = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: alpha, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide });
          m.userData.baseOpacity = alpha;
          m.userData.wasTransparent = true;
          m.userData.baseDepthWrite = false;
          const mesh = new THREE.Mesh(geo, m);
          mesh.userData.noFrame = true;
          mesh.renderOrder = 3;
          g.add(mesh);
        };
        for (const id of ["github", "spacelift", "azure", "databricks"]) {
          const z = L.zones[id], g = new THREE.Group(), hue = NEON[id], y = z.top + 0.012;
          g.userData.decor = true;
          g.userData.noFrame = true;
          group.add(g);
          R.neon[id] = { g, a: -1 };
          if (z.r && id !== "spacelift") {
            // (D85: Spacelift's ground is a square plate now, lit like the others below)
            // the dial: a bright ring on its rim, a wider soft one outside, a low cylinder of light
            put(g, new THREE.RingGeometry(z.r - 0.05, z.r + 0.03, 96), flat(hue, 0.95), [z.x, y, z.z], FLATX);
            put(g, new THREE.RingGeometry(z.r + 0.03, z.r + 0.75, 96), add(hue, 0.16), [z.x, 0.012, z.z], FLATX);
            const cyl = new THREE.CylinderGeometry(z.r + 0.02, z.r + 0.02, 0.55, 96, 1, true), cc = new THREE.Color(hue), cols = [];
            const pos = cyl.attributes.position;
            for (let k = 0; k < pos.count; k++) (pos.getY(k) > 0 ? cols.push(0, 0, 0) : cols.push(cc.r, cc.g, cc.b));
            cyl.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
            const cm = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide });
            cm.userData.baseOpacity = 0.5;
            cm.userData.wasTransparent = true;
            cm.userData.baseDepthWrite = false;
            put(g, cyl, cm, [z.x, y + 0.275, z.z]);
          } else if (id === "azure" || id === "databricks") {
            // (D86) the board's look: the rim follows the ground's own outline. Azure: along the upper
            // tier's cut corners, bright on the front and right, dim on the back and left, no curtain
            // (the glass band on the tier is its light). Databricks: round the yard's rounded corners,
            // broken at the crossing's opening, with a low curtain
            const W3 = (q, yy) => [z.x + q[0], yy, z.z - q[1]], LW = narrow ? 1.5 : 1;
            const rimLine = (pts, c, th, a) => {
              const m = kit.path(pts, { color: c, thickness: th * LW, dash: 0, opacity: a });
              m.material.depthWrite = false;
              m.material.fog = false;
              m.userData.noFrame = true;
              g.add(m);
              return m;
            };
            if (id === "azure") {
              // (the chamfer's points: 0 and 1 the front edge, 2 and 3 the right, then the back and the left)
              const up = P.azure.outline(0.42).map((q) => W3(q, y));
              rimLine([up[0], up[1], up[2], up[3]], "#50e6ff", 0.035, 0.95);
              rimLine([up[3], up[4], up[5], up[6], up[7], up[0]], "#5ea0ef", 0.02, 0.5);
              put(g, new THREE.PlaneGeometry(16.5, 10.5), add("#0078d4", 0.12), [z.x, 0.01, z.z], FLATX);
            } else {
              const pts = P.databricks.outline(0), cut = pts.length - 7, hw = z.w / 2, oz = L.points.crossing[2] - z.z, ow = Math.min(1.1, Math.max(0.6, 0.17 * z.d));
              const loc = [[-hw, -oz - ow / 2]].concat(pts.slice(cut), pts.slice(0, cut), [[-hw, -oz + ow / 2]]);
              const P3 = loc.map((q) => W3(q, y));
              rimLine(P3, hue, 0.06, 0.95);
              // one curtain along the whole broken outline: full colour at the foot, nothing at 0.3
              const pos = [], col = [], idx = [], c = new THREE.Color(hue);
              for (let k = 0; k < P3.length; k++) {
                const a = P3[k];
                pos.push(a[0], a[1], a[2], a[0], a[1] + 0.3, a[2]);
                col.push(c.r, c.g, c.b, 0, 0, 0);
                if (k) idx.push(2 * k - 2, 2 * k, 2 * k + 1, 2 * k - 2, 2 * k + 1, 2 * k - 1);
              }
              const geo = new THREE.BufferGeometry();
              geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
              geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
              geo.setIndex(idx);
              const cm = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide });
              cm.userData.baseOpacity = 0.35;
              cm.userData.wasTransparent = true;
              cm.userData.baseDepthWrite = false;
              const cmesh = new THREE.Mesh(geo, cm);
              cmesh.userData.noFrame = true;
              cmesh.renderOrder = 3;
              g.add(cmesh);
            }
          } else {
            const x0 = z.x - z.w / 2, x1 = z.x + z.w / 2, z0 = z.z - z.d / 2, z1 = z.z + z.d / 2, P4 = [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]];
            // (D85) Spacelift's plate: a finer rim, a lower curtain, a pool that stops short of its neighbours
            const sl = id === "spacelift";
            const rim = kit.path(P4.concat([P4[0]]), { color: hue, thickness: id === "azure" ? 0.05 : sl ? 0.06 : 0.08, dash: 0 });
            rim.material.depthWrite = false;
            rim.material.fog = false;
            rim.userData.noFrame = true;
            g.add(rim);
            for (let k = 0; k < 4; k++) curtain(g, P4[k], P4[(k + 1) % 4], id === "azure" ? 0.4 : sl ? 0.5 : 0.7, hue, id === "azure" ? 0.3 : sl ? 0.45 : 0.5);
            // (the footing carries Databricks: only a floor pool for the grounds that stand on the floor)
            if (id !== "databricks") put(g, new THREE.PlaneGeometry(z.w + (sl ? 1.0 : 1.5), z.d + (sl ? 1.0 : 1.5)), add(hue, 0.07), [z.x, 0.01, z.z], FLATX);
          }
          // the ground's subtitle, lettered small under its name on the floor
          const fn = R.floorNames[id];
          if (fn && Deck.zones[id].sub && !fn.userData.skirt) {
            const st = kit.text(String(Deck.zones[id].sub).toUpperCase(), { size: 0.2, font: "display", color: hue, weight: 700, pad: 0.03 });
            st.rotation.x = FLATX;
            const half = (fn.userData.h * fn.scale.y) / 2;
            st.position.set(fn.position.x, fn.position.y, fn.position.z + half + 0.2);
            const maxW = (z.r ? z.r * 1.1 : z.w * 0.8);
            if (st.userData.w > maxW) st.scale.setScalar(maxW / st.userData.w);
            st.userData.noFrame = true;
            st.userData.decor = true;
            st.material.fog = false;
            st.material.userData.baseOpacity = 0.9;
            g.add(st);
          }
          // the name itself in the district's own neon
          if (fn) {
            fn.material.color.set(hue);
            fn.material.fog = false;
          }
        }
        // (D85, replacing D78's) a stack is a terrace: two thin violet tiers under each pile (the
        // pile is the top tier), each tier's top edge lit, a short mark on each front face, a soft
        // violet glow on the plate round it. No tier overlaps another; blue and mint are not used
        // (blue is your move, mint is past the gate): the labels tell the stacks apart. A pile a run
        // reaches lights its upper edge (draw: the stack's light)
        R.terraces = {};
        {
          for (const id of ["admin", "foundation", "service"]) {
            const q = L.stacks[id];
            if (!q) continue;
            const g = new THREE.Group(), base = q.at[1];
            g.userData.decor = true;
            g.userData.noFrame = true;
            group.add(g);
            let topEdge = null;
            // (D88) each tier 0.07 high (0.02 read as a flat slab), a violet-tinted body, edges 0.035
            // (lit tops, darker sides: the steps read from every camera)
            [[0.4, 0.07, 0, "#3f3288", "#9a70ff"], [0.2, 0.07, 0.07, "#4c3da4", "#b79cff"]].forEach(([grow, h, y0, body, hue], k) => {
              const w = q.w + grow, d = q.d + grow, geo = new THREE.BoxGeometry(w, h, d), side = flat("#231c48", 0.97), topM = flat(body, 0.97);
              put(g, geo, [side, side, topM, side, side, side], [q.at[0], base + y0 + h / 2, q.at[2]]);
              const yt = base + y0 + h + 0.003, P4 = [[q.at[0] - w / 2, yt, q.at[2] - d / 2], [q.at[0] + w / 2, yt, q.at[2] - d / 2], [q.at[0] + w / 2, yt, q.at[2] + d / 2], [q.at[0] - w / 2, yt, q.at[2] + d / 2]];
              const e = kit.path(P4.concat([P4[0]]), { color: hue, thickness: 0.035, dash: 0 });
              e.material.depthWrite = false;
              e.material.fog = false;
              e.userData.noFrame = true;
              e.renderOrder = 3; // (D88) after the tiers' bodies (2), or they paint over it
              g.add(e);
              if (k === 1) topEdge = { mat: e.material, base: new THREE.Color(hue), white: new THREE.Color("#ffffff"), k: -1 };
              // the side mark: a short lit strip on the front face, at its left
              const sm = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.008), flat(hue, 0.9));
              sm.position.set(q.at[0] - w / 2 + 0.2, base + y0 + h / 2, q.at[2] + d / 2 + 0.002);
              sm.userData.noFrame = true;
              sm.renderOrder = 3;
              g.add(sm);
            });
            put(g, new THREE.PlaneGeometry(q.w + 1.0, q.d + 1.0), add("#7c47fc", 0.12), [q.at[0], base + 0.004, q.at[2]], FLATX);
            // (D88) the board's top: an inset square and a small core dot on the pile's lid, in violet ink
            {
              const tp = q.top, yy = tp[1] + 0.006, iw = q.w * 0.42, idp = q.d * 0.5;
              const sq = [[tp[0] - iw / 2, yy, tp[2] - idp / 2], [tp[0] + iw / 2, yy, tp[2] - idp / 2], [tp[0] + iw / 2, yy, tp[2] + idp / 2], [tp[0] - iw / 2, yy, tp[2] + idp / 2]];
              const e = kit.path(sq.concat([sq[0]]), { color: "#b79cff", thickness: 0.022, dash: 0 });
              e.material.depthWrite = false;
              e.material.fog = false;
              e.userData.noFrame = true;
              g.add(e);
              put(g, new THREE.CircleGeometry(0.05, 20), flat("#b79cff", 0.95), [tp[0], yy, tp[2]], FLATX);
              put(g, new THREE.CircleGeometry(0.13, 24), add("#9a70ff", 0.25), [tp[0], yy - 0.001, tp[2]], FLATX);
            }
            R.terraces[id] = { g, a: -1, topEdge };
          }
        }
        // the road: a lit band along the guide line, a dashed centre line on it
        {
          const gd = L.guide, g = new THREE.Group(), len = gd.x1 - gd.x0, mid = (gd.x0 + gd.x1) / 2;
          g.userData.decor = true;
          g.userData.noFrame = true;
          group.add(g);
          put(g, new THREE.PlaneGeometry(len, 0.9), add("#35e6ff", 0.13), [mid, 0.011, gd.z], FLATX);
          for (const dz of [-0.45, 0.45]) put(g, new THREE.PlaneGeometry(len, 0.035), flat("#35e6ff", 0.8), [mid, 0.013, gd.z + dz], FLATX);
          const nd = Math.floor(len / 0.9);
          for (let k = 0; k < nd; k++) put(g, new THREE.PlaneGeometry(0.45, 0.05), flat("#bff6ff", 0.75), [gd.x0 + 0.45 + k * 0.9, 0.014, gd.z], FLATX);
          R.neon.road = { g, a: -1 };
        }
      }
      {
        // (D75) the route: the one line along the front is the road the story travels. Two district
        // gates stand on it, where GitHub hands over to Spacelift and Spacelift to Databricks (each
        // in the colour of the district it opens into), and a ring on the road marks the district
        // the step is in. A gate is lit once the story has passed it.
        const gd = L.guide, g = new THREE.Group();
        g.userData.decor = true;
        g.userData.noFrame = true;
        group.add(g);
        R.route = { g, gates: [], here: null, zoneAt: {} };
        const zs = L.zones, xs = [(zs.github.x + zs.github.w / 2 + zs.spacelift.x - zs.spacelift.r) / 2, (zs.spacelift.x + zs.spacelift.r + zs.azure.x - zs.azure.w / 2) / 2];
        [FLOOR_INK.spacelift, "#ff8f78"].forEach((hue, k) => {
          const mat = flat(hue, 0.9), x = xs[k];
          if (k === 1) {
            // (D86) the gate into Databricks in the board's look: dark posts with lava edges and a
            // lava cap, a lintel lit bone once the story is past it (lava-dim before: red is never
            // the light that says go), a dashed bone line under it
            const postMat = flat("#1b3139", 0.95), lint = flat("#eeede9", 0.9);
            for (const dz of [-0.6, 0.6]) {
              const geo = new THREE.BoxGeometry(0.14, 1.5, 0.14);
              put(g, geo, postMat, [x, 0.75, gd.z + dz]);
              const e = kit.outline(geo, { color: "#ff5f46", thickness: 0.02, dash: 0, opacity: 0.9 });
              e.position.set(x, 0.75, gd.z + dz);
              e.material.depthWrite = false;
              e.material.fog = false;
              e.userData.noFrame = true;
              g.add(e);
              put(g, new THREE.BoxGeometry(0.15, 0.03, 0.15), flat("#ff5f46", 0.95), [x, 1.5, gd.z + dz]);
            }
            put(g, new THREE.BoxGeometry(0.16, 0.14, 1.34), lint, [x, 1.55, gd.z]);
            const dl = kit.path([[x, 1.465, gd.z - 0.52], [x, 1.465, gd.z + 0.52]], { color: "#eeede9", thickness: 0.02, dash: 0.1, gap: 0.08, opacity: 0.8 });
            dl.material.fog = false;
            dl.userData.noFrame = true;
            g.add(dl);
            put(g, new THREE.PlaneGeometry(0.5, 1.1), flat("#ff5f46", 0.18), [x, 0.012, gd.z], FLATX);
            R.route.gates.push({ mat: lint, ON: new THREE.Color("#eeede9"), OFF: new THREE.Color("#ff5f46").multiplyScalar(0.45) });
            return;
          }
          for (const dz of [-0.6, 0.6]) put(g, new THREE.BoxGeometry(0.14, 1.5, 0.14), mat, [x, 0.75, gd.z + dz]);
          put(g, new THREE.BoxGeometry(0.16, 0.14, 1.34), mat, [x, 1.55, gd.z]);
          put(g, new THREE.PlaneGeometry(0.5, 1.1), flat(hue, 0.18), [x, 0.012, gd.z], FLATX);
          R.route.gates.push({ mat, ON: new THREE.Color(hue), OFF: new THREE.Color(hue).multiplyScalar(0.6) });
        });
        const ringMat = flat("#ffffff", 0.9);
        R.route.here = put(g, new THREE.RingGeometry(0.28, 0.36, 40), ringMat, [zs.github.x, 0.02, gd.z], FLATX);
        R.route.zoneAt = { github: zs.github.x, spacelift: zs.spacelift.x, azure: zs.databricks.x, databricks: zs.databricks.x };
        R.route.order = { github: 0, spacelift: 1, azure: 2, databricks: 2 };
        R.route.x = zs.github.x;
      }
      {
        // (D86) Azure in the board's look (the cloud underneath; one resource group holds the
        // workspace and the storage account the state lives in):
        //   the resource group  a glowing dashed boundary just inside the upper tier, open at the
        //                       front for the floor name and at the left where the bridge comes in,
        //                       with an outlined tab (a sign, not a button)
        //   the network         a dashed line and a faint fill round the yard
        //   the vault           the storage account round the state tray: a lip, a sunk floor, rails
        //                       between the bins, two other bins (other containers: dim), a cyan glow
        //                       under the tray (bright only when the state is the subject: draw), its
        //                       tag, and the lock lamp: amber while a run writes the state
        const z = L.zones.azure, g = mk("azure"), y = z.top, LW = narrow ? 1.5 : 1;
        const glowMat = (c, a) => {
          const m = flat(c, a);
          m.blending = THREE.AdditiveBlending;
          return m;
        };
        const line = (pts3, color, th, a, dash, gap) => {
          const m = kit.path(pts3, { color, thickness: th * LW, dash: dash || 0, gap: gap || 0, opacity: a });
          m.material.depthWrite = false;
          m.material.fog = false;
          m.userData.noFrame = true;
          g.add(m);
          return m;
        };
        const glowAlong = (pts3, wd, mat) => {
          for (let k = 0; k < pts3.length - 1; k++) {
            const a = pts3[k], b = pts3[k + 1], len = Math.hypot(b[0] - a[0], b[2] - a[2]);
            const m = put(g, new THREE.PlaneGeometry(len + wd, wd), mat, [(a[0] + b[0]) / 2, a[1] - 0.003, (a[2] + b[2]) / 2], FLATX);
            m.rotation.z = Math.atan2(-(b[2] - a[2]), b[0] - a[0]);
          }
        };
        const zc = L.points.crossing[2], gapA = zc - 0.5, gapB = zc + 0.5; // where the bridge comes in
        // the resource group
        {
          const fn = R.floorNames.azure, half = fn ? (fn.userData.w * fn.scale.x) / 2 + 0.3 : 2.0, fx = fn ? fn.position.x : z.x;
          const X0 = -1.4, X1 = 12.6, Z0 = -4.0, Z1 = 4.0, yy = y + 0.008;
          const A = [[fx - half, yy, Z1], [X0, yy, Z1], [X0, yy, gapB]], B = [[X0, yy, gapA], [X0, yy, Z0], [X1, yy, Z0], [X1, yy, Z1], [fx + half, yy, Z1]];
          const gm = glowMat("#0078d4", 0.22);
          for (const pts of [A, B]) {
            line(pts, "#0078d4", 0.045, 0.95, 0.24, 0.14);
            glowAlong(pts, 0.2, gm);
          }
          // the tab: an outlined sign in the front right corner
          const tx = 11.05, tz = 3.8, tw = 3.0, td = 0.48; // (D88) letters twice the size
          put(g, new THREE.PlaneGeometry(tw, td), flat("#0e1726", 0.9), [tx, y + 0.01, tz], FLATX);
          line([[tx - tw / 2, y + 0.012, tz - td / 2], [tx + tw / 2, y + 0.012, tz - td / 2], [tx + tw / 2, y + 0.012, tz + td / 2], [tx - tw / 2, y + 0.012, tz + td / 2], [tx - tw / 2, y + 0.012, tz - td / 2]], "#0078d4", 0.02, 0.95, 0.08, 0.05);
          const tl = kit.text("RESOURCE GROUP", { size: 0.3, font: "display", color: "#9fb8d0", weight: 800, pad: 0.03 });
          tl.rotation.x = FLATX;
          tl.position.set(tx, y + 0.014, tz);
          if (tl.userData.w > tw - 0.2) tl.scale.setScalar((tw - 0.2) / tl.userData.w);
          tl.userData.noFrame = true;
          tl.userData.decor = true;
          tl.material.fog = false;
          tl.material.opacity = tl.material.userData.baseOpacity = 0.8;
          g.add(tl);
        }
        // the network round the yard
        {
          const X0 = -1.32, X1 = 8.52, Z0 = -3.92, Z1 = 2.52, yy = y + 0.006;
          line([[X0, yy, gapB], [X0, yy, Z1], [X1, yy, Z1], [X1, yy, Z0], [X0, yy, Z0], [X0, yy, gapA]], "#50e6ff", 0.022, 0.7, 0.16, 0.12);
          put(g, new THREE.PlaneGeometry(X1 - X0, Z1 - Z0), flat("#0078d4", 0.06), [(X0 + X1) / 2, y + 0.004, (Z0 + Z1) / 2], FLATX);
        }
        // the vault round the tray
        const s = P.at("state");
        {
          const VX0 = 9.05, VX1 = 12.35, VZ0 = 0.75, VZ1 = 3.45, lip = 0.08, cx = (VX0 + VX1) / 2, cz = (VZ0 + VZ1) / 2, iw = VX1 - VX0 - 2 * lip, id = VZ1 - VZ0 - 2 * lip;
          // (D88) the lip lights cyan when the state is the subject (draw)
          const lipMat = flat("#0c1a30", 0.95);
          R.vaultLip = { mat: lipMat, REST: new THREE.Color("#0c1a30"), LIT: new THREE.Color("#50e6ff"), k: -1 };
          for (const [bx, bz, bw, bd] of [[cx, VZ0 + lip / 2, VX1 - VX0, lip], [cx, VZ1 - lip / 2, VX1 - VX0, lip], [VX0 + lip / 2, cz, lip, id], [VX1 - lip / 2, cz, lip, id]])
            put(g, new THREE.BoxGeometry(bw, 0.05, bd), lipMat, [bx, y + 0.025, bz]);
          const rect = (x0, z0, x1, z1, yy) => [[x0, yy, z0], [x1, yy, z0], [x1, yy, z1], [x0, yy, z1], [x0, yy, z0]];
          line(rect(VX0 + 0.04, VZ0 + 0.04, VX1 - 0.04, VZ1 - 0.04, y + 0.052), "#5ea0ef", 0.016, 0.9);
          line(rect(VX0 - 0.06, VZ0 - 0.06, VX1 + 0.06, VZ1 + 0.06, y + 0.005), "#0078d4", 0.02, 0.5);
          put(g, new THREE.PlaneGeometry(iw, id), flat("#081020", 0.95), [cx, y + 0.002, cz], FLATX);
          const grid = [];
          for (let x = VX0 + lip + 0.3; x < VX1 - lip; x += 0.3) {
            const q = new THREE.PlaneGeometry(0.008, id);
            q.rotateX(FLATX);
            q.translate(x, y + 0.004, cz);
            grid.push(q);
          }
          for (let zz = VZ0 + lip + 0.3; zz < VZ1 - lip; zz += 0.3) {
            const q = new THREE.PlaneGeometry(iw, 0.008);
            q.rotateX(FLATX);
            q.translate(cx, y + 0.004, zz);
            grid.push(q);
          }
          put(g, Deck.parts.zone.geo.merge(grid), flat("#5ea0ef", 0.14), [0, 0, 0]);
          // the rails between the bins
          for (const rz of [1.72, 2.88]) {
            put(g, new THREE.BoxGeometry(iw, 0.03, 0.05), flat("#1b2c4a", 0.95), [cx, y + 0.015, rz]);
            put(g, new THREE.PlaneGeometry(iw, 0.012), flat("#33507e", 0.9), [cx, y + 0.031, rz], FLATX);
          }
          // the other bins (other containers, other files): dim, at half strength
          line(rect(9.45, 0.98, 10.75, 1.55, y + 0.006), "#83b9f9", 0.016, 0.3, 0.05, 0.1);
          line(rect(11.0, 0.98, 12.05, 1.55, y + 0.006), "#5ea0ef", 0.016, 0.25);
          for (const bz of [1.16, 1.36]) put(g, new THREE.PlaneGeometry(0.5, 0.03), flat("#5ea0ef", 0.2), [11.525, y + 0.006, bz], FLATX);
          // the glow under the tray (draw: bright only when the state is the subject)
          R.trayGlow = { mat: glowMat("#50e6ff", 0.08), k: -1 };
          put(g, new THREE.PlaneGeometry(2.9, 0.9), R.trayGlow.mat, [s[0], y + 0.004, s[2]], FLATX);
          const tag = kit.text("STORAGE · STATE", { size: 0.3, font: "display", color: "#50e6ff", weight: 800, pad: 0.03 });
          tag.rotation.x = FLATX;
          if (tag.userData.w > iw - 0.3) tag.scale.setScalar((iw - 0.3) / tag.userData.w);
          tag.position.set(s[0], y + 0.006, VZ1 - lip - 0.06 - (tag.userData.h * tag.scale.y) / 2);
          tag.userData.noFrame = true;
          tag.userData.decor = true;
          tag.material.fog = false;
          tag.material.opacity = tag.material.userData.baseOpacity = 0.8;
          g.add(tag);
          // (D88) the vault's sheet: one row for each warehouse that stands (draw: from the unit's
          // exist), a lit cyan strip on the vault's floor in front of the stack's state card, a bone
          // dot at its left; a row grows in from its dot as its warehouse is made
          R.vaultRows = [];
          const tsc = R.tray.group.scale.x, cardX = s[0] - 0.7 * tsc, tagTop = tag.position.z - (tag.userData.h * tag.scale.y) / 2;
          ["shared", "analytics"].forEach((uid, i) => {
            const rg = new THREE.Group(), rz = tagTop - 0.08 - (1 - i) * 0.14, rx0 = cardX - 0.6 * tsc;
            rg.position.set(rx0, y + 0.008, rz);
            rg.userData.noFrame = true;
            g.add(rg);
            const strip = new THREE.PlaneGeometry(1.2 * tsc, 0.075);
            strip.translate(0.6 * tsc, 0, 0);
            const sm = put(rg, strip, flat("#50e6ff", 1), [0, 0, 0], FLATX);
            sm.renderOrder = 3;
            const dot = put(rg, new THREE.CircleGeometry(0.05, 14), flat("#eeede9", 1), [-0.1, 0.001, 0], FLATX);
            dot.renderOrder = 3;
            rg.visible = false;
            R.vaultRows.push({ g: rg, strip: sm, id: uid, k: -1 });
          });
        }
        // the lock lamp, beside the tray's right end: slate at rest, amber with a halo while a run
        // writes the state (o.runStage(3), which only follows a teammate's Confirm)
        {
          const lx = 12.18, lz = s[2];
          put(g, new THREE.BoxGeometry(0.025, 0.32, 0.025), flat("#1b2c4a", 0.95), [lx, y + 0.16, lz]);
          const lockMat = flat("#3b5878", 0.95);
          put(g, new THREE.BoxGeometry(0.12, 0.09, 0.035), lockMat, [lx, 0.72, lz]);
          put(g, new THREE.TorusGeometry(0.035, 0.01, 6, 16, Math.PI), lockMat, [lx, 0.765, lz]);
          const halo = put(g, new THREE.CircleGeometry(0.22, 28), glowMat("#f0b429", 0.5), [lx, 0.72, lz + 0.03]);
          halo.visible = false;
          R.lock = { mat: lockMat, ON: new THREE.Color("#f0b429"), OFF: new THREE.Color("#3b5878"), halo };
        }
      }
    }
    // (D67 draft) Spacelift's symbol is a run's three stages, painted flat on the dial under its name:
    // PLAN > CONFIRM > APPLY, the stage a run is at lit (o.runStage(1 | 2 | 3)); none lit at rest
    // (D85) each word beside the part of the circuit where it happens: PLAN on the plate's front
    // margin under the pads before the gate, CONFIRM on the confirm plaza, APPLY inside the front
    // right corner, beside the lane past the gate. None on the band z 2.8 to 3.25 (path.1's road,
    // the places' threads)
    R.runLane = [];
    {
      const z = L.zones.spacelift;
      const words = [["PLAN", 0.15, -5.275, z.top + 0.008, 3.79], ["CONFIRM", 0.15, -3.0, 0.026, 4.55], ["APPLY", 0.17, -3.24, z.top + 0.008, 2.33]];
      words.forEach(([w, size, x, yy, zz]) => {
        const m = kit.text(w, { size, font: "display", color: FLOOR_INK.spacelift, weight: 800, pad: 0.04 });
        m.rotation.x = -Math.PI / 2;
        m.position.set(x, yy, zz);
        m.material.opacity = 0.2;
        m.renderOrder = 5; // (D88) over the pads' glow, so PLAN reads between them
        m.userData.noFrame = true;
        m.userData.decor = true;
        group.add(m);
        R.runLane.push(m);
      });
    }
    // (D85) a teammate confirms your run, from their own desk: only while a run waits (o.runStage(2))
    // and as it is confirmed (3), a floor line from the teammate's Spacelift monitor, in front of
    // the district gate, straight across the road to the confirm plaza's pad, then a dotted reach
    // up to the gate's lock. A pulse runs along it; when it reaches the lock the gate swings open.
    // Nothing runs from your desk: you never confirm your own run. The teammate does not move (D28)
    {
      const ball = new THREE.Group();
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), kit.flat("#ffffff"));
      const halo = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 12), kit.flat("#ffffff", { transparent: true, opacity: 0.3, depthWrite: false }));
      ball.add(core, halo);
      ball.visible = false;
      ball.userData.noFrame = true;
      ball.userData.decor = true;
      group.add(ball);
      const pz = R.plaza.at, gt = R.gate.at;
      R.confirm = {
        pulse: ball, k: 0,
        line: ["desk.mate", [-1.6, 0, 6.4], [pz[0], 0, 6.4], [pz[0], 0, 4.75], pz.slice()],
        reach: [gt.slice(), pz.slice()],
      };
    }
    // (D67 draft) the repos' lines into the service stack are cables: a pulse runs along each when
    // the stack reads (o.cables({ config: k, code: k })), and a socket on the stack lights when it lands
    R.pulses = {};
    R.sockets = {};
    for (const [key, way] of [["config", "watched.service"], ["code", "code.service"]]) {
      const hue = LOOK[key].hue;
      const ball = new THREE.Group();
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 12), kit.flat(hue));
      const halo = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), kit.flat(hue, { transparent: true, opacity: 0.28, depthWrite: false }));
      ball.add(core, halo);
      ball.visible = false;
      ball.userData.noFrame = true;
      group.add(ball);
      R.pulses[key] = ball;
      const end = LINKS.ways[way][LINKS.ways[way].length - 1];
      const mat = kit.flat("#1c1a26");
      const sock = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.2, 0.15), mat);
      sock.position.set(end[0] - 0.015, L.zones.spacelift.top + 0.16, end[2]);
      sock.userData.noFrame = true;
      group.add(sock);
      R.sockets[key] = { mat, off: new THREE.Color("#1c1a26"), on: new THREE.Color(hue), a: -1 };
    }
    const rp = (id) => L.repos[id].top;
    const sv = L.stacks.service;
    lab("config", "__DECK_REPO_CONFIG_TITLE__", rp("config"));
    lab("wrapper", "__DECK_REPO_ADMIN_TITLE__", rp("admin"));
    lab("code", "__DECK_REPO_RUNBOOK_TITLE__", rp("code"));
    // (repo looks) the module repo's nameplate leans right, away from the runbook repo beside it
    lab("module", "__DECK_REPO_MODULE_TITLE__", [L.repos.module.at[0] - L.repos.module.w / 2 + 0.05, L.repos.module.top[1], L.repos.module.top[2]], { align: "left", offset: [-6, -8] });
    // (deck 6, end.0) a repo's label on the page in front of it, clear of the repos behind
    const rf = (id, dx) => [L.repos[id].at[0] + (dx || 0), L.zones.github.top, L.repos[id].at[2] + L.repos[id].d / 2 + 0.35];
    lab("codeFront", "__DECK_REPO_RUNBOOK_TITLE__ · reads entries · your option", rf("code", 0.3), { valign: "top", offset: [0, 6] });
    // (repo looks) the three repos' nameplates: an edge and a chip in the repo's hue (its file
    // type); the module repo's quiet. The chip is a child the labels' loop keeps after the words
    for (const [key, id] of [["config", "config"], ["code", "code"], ["codeFront", "code"], ["module", "module"], ["wrapper", "admin"]]) {
      const el = R.labels[key].el;
      el.classList.add("rplate");
      if (id === "module" || id === "admin") el.classList.add("quiet");
      el.style.setProperty("--rh", LOOK[id].hue);
      R.labels[key]._chip = LOOK[id].chip;
      R.labels[key]._repo = id;
    }
    // "your branch" names the runbook repo's branch line, where your branch's arrow leaves
    lab("branch", "your branch", R.pts.branchCode, { valign: "top", offset: [0, 8] });
    lab("main", "`__DECK_BRANCH__`: the merged files", L.points.main, { valign: "top", offset: [0, 8] });
    // (the two labels of path.5 stood edge to edge over their piles: each leans away from the other)
    lab("service", "service stack", L.stacks.service.top, { offset: [30, -22] });
    lab("admin", "admin stack", L.stacks.admin.top, { offset: [-26, -10] });
    // (D65) path.1's map: the run's ground named in plain words, beside GitHub's and Databricks'
    lab("dial", "Spacelift · Terraform runs here", [L.zones.spacelift.x, L.zones.spacelift.top, L.zones.spacelift.z + L.zones.spacelift.d * 0.3], { valign: "top", offset: [0, 10] });
    // (D63) job.2's two layers: the pile that builds the workspace, named where the module repo's line lands
    lab("foundation", "foundation stack", L.stacks.foundation.top, { offset: [-30, -10] });
    lab("plug", "databricks provider", [sv.at[0] + 0.25, sv.at[1] + sv.h * 0.45, sv.at[2] + sv.d / 2], { valign: "middle", align: "left", offset: [12, 0] });
    // (Version 8) the stand-in, its label at its left (its ticks stand over it)
    // (deck 6: at its left the label sat on the config repo's files, so that repo read as the
    // stand-in; now it hangs under the plug, on the page in front of it)
    lab("mock", "stand-in", [mockAt[0], L.zones.github.top, mockAt[2] + 0.55], { valign: "top", offset: [0, 6] });
    lab("card", "state", R.tray.at("name"), { valign: "top", offset: [0, 8] }); // (path.8: "state"; the record card)
    lab("empty", "the data science team's warehouse goes here", L.bays.analytics.front, { valign: "top", offset: [0, 10] });
    // a unit's own labels: "queries waiting" over dev-data-science' queue, and one on its tag chip
    // ("new tag", "key: analytics"): o.label("queue", 1), o.label("tag", "key: analytics")
    lab("queue", "queries waiting", R.units.analytics.at("queue"), { valign: "top", offset: [0, 16] });
    // (Version 7) the config pull request (it rides on the sheet: o.pr("config", ...)); someone
    // else's run (it rides with merge.1's ghost run: o.ghostRun); the creature (it stands over it)
    R.labels.pr = kit.label2d("config pull request", { parent: R.prs.config.group, at: R.prs.config.top, size: narrow ? 14 : 15, color: "fg", bg: "plate", valign: "bottom", offset: [0, -10] });
    R.labels.pr._base = "config pull request";
    // (deck 7 round 2) what would happen, not what does: "if you wait"
    lab("ghost", "if you wait: someone else's run takes your change too", [0, 0, 0], { valign: "bottom", offset: [0, -14] });
    R.labels.creature = kit.label2d("the creature", { parent: R.creature.group, at: [0, 0.95, 0], size: narrow ? 14 : 15, color: "fg", bg: "plate", valign: "bottom", offset: [0, -6] });
    R.labels.creature._base = "the creature";
    // (deck 6: under the chip it stood 4px above the unit's own name; now it stands up and to the
    // right of the chip, its leader back to it)
    lab("tag", "new tag", R.units.analytics.at("tag"), { valign: "bottom", offset: [narrow ? 30 : 46, narrow ? -44 : -58] });
    // (Version 8) the stand-in's ticks: up to three small green ticks over it, one per test that
    // passed (job.3). A drawn mark, one page label
    // (V9 final, art MUST-FIX 5) centred over the stand-in, above its two posts, clear of both repos' faces
    R.ticks = kit.label2d("", { parent: group, at: [mockAt[0], mockAt[1] + 0.9, mockAt[2]], size: 14, bg: false, valign: "bottom", align: "center", offset: [0, -4], leader: false });
    // (deck 7: with its cases' words the block ends just right of the stand-in, clear of "runbook repo" at its right)
    R.ticks.el.classList.add("rticks");
    R.ticks._text = "ticks";
    R.ticks._n = -1;
    // the stack's settings, as a small tag hanging off its front (path.2); a typed word blue
    R.labels.settings = kit.label2d("", { parent: group, at: [sv.at[0] + sv.w * 0.5, sv.at[1] + sv.h * 0.2, sv.at[2] + sv.d / 2], size: 14, color: "fg", bg: "plate", align: "left", valign: "top", offset: [6, 6] });
    R.labels.settings.el.classList.add("settag");

    // (D87) the call-out cards, as on the district boards: a small dark card, a bold name and one or
    // two plain lines, joined by a thin leader with a dot to what it describes. Each stands for one
    // thing and takes the place of that thing's own label while it shows (o.callout(key, a, words)).
    // A warehouse's card is headed by its name label's words; its lines follow the story (the step
    // says them). Hidden until a step (or Look around) asks; two at most on a phone.
    R.callouts = {};
    {
      const crY = L.zones.azure.top + 0.02, cz = L.points.crossing[2];
      const DEF = {
        state: { at: () => R.card.at("top"), title: "Terraform's state", lines: ["one row for each warehouse", "kept in cloud storage"], hides: ["card"], ink: "#5ea0ef", dx: -1 },
        admin: { at: () => L.stacks.admin.top, title: "admin stack", lines: ["makes the other stacks"], hides: ["admin"], ink: "#b79cff", dx: -1 },
        foundation: { at: () => L.stacks.foundation.top, title: "foundation stack", lines: ["builds the workspace"], hides: ["foundation"], ink: "#b79cff", dx: -1 },
        // (D180) "makes dev's warehouses": "puts warehouses in the workspace" used a word chapter 1 no longer has
        service: { at: () => L.stacks.service.top, title: "service stack", lines: ["makes __DECK_ENV_DEV__'s warehouses"], hides: ["service"], ink: "#b79cff", dx: 1 },
        gate: { at: () => (R.gate ? R.gate.at : [-2.7, 0.4, 2.55]), title: "the confirm gate", lines: ["a teammate confirms"], hides: [], ink: "#b79cff", dx: 1 },
        provider: { at: () => [-1.6, crY, cz], title: "databricks provider", lines: ["Terraform's plugin for Databricks"], hides: ["plug"], ink: "#ff8f78", dx: 1 },
        "unit.shared": { at: () => R.units.shared.at("top"), title: null, lines: ["made before you came · on record"], unit: "shared", ink: "#ff8f78", dx: -1 },
        "unit.analytics": { at: () => R.units.analytics.at("top"), title: null, lines: ["2X-Small · stops after 10 idle minutes"], unit: "analytics", ink: "#ff8f78", dx: 1 },
      };
      for (const key in DEF) {
        const d = DEF[key];
        const co = kit.label2d("", { parent: group, at: d.at(), size: 15, font: "body", color: "fg", bg: "plate", align: d.dx < 0 ? "right" : "left", valign: "bottom", offset: [d.dx * (narrow ? 22 : 36), narrow ? -26 : -34], priority: 5, maxMove: narrow ? 170 : 240, stem: true });
        co.el.classList.add("callout");
        co.el.style.setProperty("--rh", d.ink);
        // the card's ⊕ (a step's explore) is the thing's own: it carries the key of the label it stands in for
        co.el.dataset.key = d.unit ? "name." + d.unit : d.hides[0] || "callout." + key;
        co.name = () => co._title || "";
        co._title = d.title || "";
        R.callouts[key] = { L: co, def: d, k: "" };
      }
    }

    // (Version 7) every label the page may give a ⊕ carries its key (data-key), so the page finds it
    // by the name a step's `explore` uses (Deck.place.keys): the place's own labels by their key,
    // the zones' names "zone.<id>", the warehouses' names and counters "name.<id>", "cost.<id>"
    // (24-warehouse.js sets those two)
    const keyIt = (L2, key) => {
      if (!L2 || !L2.el) return;
      L2.el.dataset.key = key; // (10-kit.js reads it back as L.key)
    };
    for (const key in R.labels) keyIt(R.labels[key], key);
    for (const id of ZONES) if (P[id] && P[id].label) keyIt(P[id].label, "zone." + id);

    // ---- (Version 8, ROUND8-VISUAL section 4) the pieces that teach: your entry as a tile, the
    // runbook repo's code as a card with its sockets, pins, the name tag, the repos' faces, the "1"
    // chips, the agree rings and the three regions of "where a feature goes". Each is drawn from the
    // frame's description (rest: none shown) ----
    R.v8 = buildPieces(kit, group, R, narrow);
    // (Version 12) Go deeper's pieces
    R.deep = buildDeep(kit, group, R, narrow);
    for (const key of ["entry", "codecard", "more", "socket", "sock.size", "sock.auto_stop_mins", "region.workspace", "region.account", "region.foundation", "chip.shared", "chip.analytics", "agree"]) if (R.labels[key]) keyIt(R.labels[key], key);

    // the one screen
    R.screen = Deck.parts.screen(kit, { parent: group });

    // the story's clocks and the create's two sequences (Deck.cost exists here, in the page)
    R.tl = {};
    for (const k in TL) {
      const tl = (R.tl[k] = Deck.cost.timeline(TL[k].spans, { from: TL[k].from }));
      tl.since = TL[k].since;
      // atClock gives a boundary minute to the span that ENDS there (Stopping at Wed 09:00);
      // atClockAfter gives it to the span that starts there: atClockAfter("09:00", 1) is Stopped,
      // $72.00, "stopped 09:00"
      tl.atClockAfter = (clock, day) => tl.atHours(Deck.cost.hours(clock) + 24 * (day || 0) - Deck.cost.hours(TL[k].from) + 1e-4);
    }
    R.seq = { create: Deck.createSequence("short", { pace: 0.25 }), record: Deck.createSequence("recorded", { pace: 0.25 }) };

    return makeApi(R);
  }

  // ------------------------------------------------------------------------------------------
  // rest: the description every frame starts from. A part the step does not mention is drawn so.
  // ------------------------------------------------------------------------------------------
  // (D117) which version the module repo's tag shows on this step: the release's "after" from the
  // release step on (and in every stop the story plays after it), its "before" until then
  function moduleVerAt(s) {
    const rel = Deck.place && Deck.place.moduleRelease;
    if (!rel) return "1.0.0";
    try {
      const cur = Deck.current && Deck.current(), story = Deck.story || [];
      const i = cur ? story.findIndex((x) => x.id === cur.id) : -1, j = story.findIndex((x) => x.id === rel.stop);
      if (i < 0 || j < 0) return rel.before;
      return i > j || (i === j && s.beat >= rel.beat) ? rel.after : rel.before;
    } catch (e) {
      return rel.before;
    }
  }
  function rest(s) {
    let zone = null;
    try {
      const cur = Deck.current && Deck.current();
      zone = cur && Deck.zoneFor ? Deck.zoneFor(cur, s.beat) : null;
    } catch (e) {}
    return {
      focus: zone || "all", zoneName: null, zoneNames: false, guide: 0,
      // (D65) the ground's own name, large on its floor: the step's zone lit, the others faint
      stepZone: zone, floorNames: null, cables: null, runStage: 0,
      light: { stack: {}, repo: {}, bay: {} },
      desks: null, phoneWho: "dev",
      dev: { a: 1, pose: "still", k: 1, from: null, bars: 3, typed: 0, you: 0, tap: false, away: 0 },
      mate: { a: 0, tag: "teammate", bars: 3 },
      units: { shared: { exist: 1, record: 1, state: "stopped" }, analytics: { exist: 0, record: 0 }, spare: { exist: 0, record: 0 } },
      names: { shared: null, analytics: null, spare: null },
      cost: { shared: null, analytics: null, spare: null },
      card: { rows: [1, 0], write: 0, other: 1 },
      change: { leg: null, k: 1, record: { shared: 1, analytics: 0 }, recordSaid: false, dots: [], planned: [], threads: [], links: [], rides: [] },
      creature: { at: null, a: 0, leave: 0, dir: -1, enter: 1, from: -1 },
      screen: { spec: null, strip: 0, from: "dev", ptr: null },
      labels: {}, settings: null, plug: { a: 0, light: 0 }, mock: { a: 0, light: 0, at: null }, ticks: 0,
      // (D117) the module's version tag, by where the story is: Deck.place.moduleRelease = { stop, beat,
      // before, after } (30-feature.js: chapter 2's release). A step may say it itself: o.moduleTag
      moduleVer: moduleVerAt(s),
      links: {}, threads: {}, starts: [], ties: [], plans: [], sweep: 0,
      // (Version 7) the pull requests, merge.1's ghost run, the light inside the step
      prs: {}, ghost: 0, blend: null, encounter: 0,
      // (D87) the call-out cards a step shows, in the order it asked: [{ key, a, words }]; the drift's
      // amber line back to the plan (o.driftLine)
      callouts: [], drift: null,
      // (Version 8, ROUND8-VISUAL section 4) the pieces that teach
      subject: null, entry: null, code: null, pins: [], nameTag: null, agree: {}, regions: {}, still: 0,
      // (Version 12) Go deeper's pieces
      deep: { arch: null, methods: [], says: [], calls: [], stones: null, made: null, slots: 0 },
    };
  }

  // ------------------------------------------------------------------------------------------
  // the API a stop drives: every call writes into this frame's description (v)
  // ------------------------------------------------------------------------------------------
  function makeApi(R) {
    let v = null; // this frame's description
    const o = { raw: R, P: R.P, L, cams: CAMS, tl: R.tl, seq: R.seq };
    const need = () => {
      if (!v) throw new Error("05-place.js: call o.<part> only inside a stop's update (Deck.place.stop)");
      return v;
    };
    o.focus = (focus, zoneName) => {
      need().focus = focus;
      if (zoneName !== undefined) v.zoneName = zoneName === true ? (typeof focus === "string" ? focus : null) : zoneName;
      return o;
    };
    // which zones name themselves (their name labels), on a phone too:
    //   o.zoneNames(true)                      all four (the names follow the zones' own focus)
    //   o.zoneNames(["github", "databricks"])   these, whatever the focus (path.1's phone)
    //   o.zoneNames({ github: a, databricks: b })   these, at alphas 0..1 (names appearing in turn)
    // Said with nothing: one zone name at most, only in the step that enters that zone, and none on
    // a phone (GROUNDED 2.6)
    // (D67 draft) o.cables({ config: k, code: k }): the two repos' cables into the service stack, a pulse
    // at k (0..1) along each; o.runStage(n): the run lane's lit stage (1 plan, 2 confirm, 3 apply; 0 none)
    o.cables = (m) => ((need().cables = m || null), o);
    // o.runStage(n, { mateLine: false, confirm: k }): (D88) mateLine false: the stage without the
    // teammate's line from their monitor (manual.1: the teammate started the run, so its Confirm is
    // not theirs to give); confirm: the teammate's Confirm at k 0..1, timed by the step (the pulse
    // to the lock 0..0.6, the gate's swing 0.55..1) instead of eased by the frame
    // (D88) o.districtLight(id, a): a district's own pieces (its board look: the pads, the gate, the
    // plaza, the terraces, its neon) at least at a, though the step is in another district (path.7's
    // opening: Spacelift's gate and plaza, where the teammate's Confirm lands)
    o.districtLight = (id, a) => ((need().districtA = Object.assign({}, v.districtA || {}, { [id]: a == null ? 1 : a })), o);
    o.runStage = (n, opt) => {
      need().runStage = n || 0;
      v.runMate = !(opt && opt.mateLine === false);
      v.confirmK = opt && opt.confirm != null ? U.clamp01(opt.confirm) : null;
      return o;
    };
    // (D65) the floor names' strengths for this step, { github: a, ... } (default: the step's zone 0.42, the rest 0.07)
    o.floorNames = (m) => ((need().floorNames = m || null), o);
    o.zoneNames = (which) => {
      need();
      if (which === false || which == null) v.zoneNames = false;
      else if (which === true) v.zoneNames = true;
      else if (Array.isArray(which) || typeof which === "object") {
        const m = {};
        const list = Array.isArray(which) ? which.map((id) => [id, 1]) : Object.keys(which).map((id) => [id, which[id]]);
        for (const [id, a] of list) {
          if (ZONES.indexOf(id) < 0) throw new Error('05-place.js: o.zoneNames: "' + id + '" is not a zone (' + ZONES.join(", ") + ")");
          m[id] = Math.max(0, Math.min(1, +a || 0));
        }
        v.zoneNames = m;
      } else throw new Error("05-place.js: o.zoneNames(true | [zones] | { zone: alpha })");
      return o;
    };
    // (Version 7) is the picture a phone's (a narrow screen)? For a step that frames or names
    // differently there (path.1: "wide all four, a phone two")
    o.isPhone = () => !!(Deck.world && Deck.world.narrow);
    // (review) a mid-size window, a tablet (1024x768): narrower than 1200 and shorter than 800. Not a
    // laptop (1280x720 is wide enough), not a phone. The kit gives its panels more height there too
    o.isMid = () => !o.isPhone() && typeof window !== "undefined" && window.innerWidth < 1200 && window.innerHeight < 800;
    o.guide = (k) => ((need().guide = k), o);
    o.stack = (id, k) => ((need().light.stack[id] = k == null ? 1 : k), o);
    o.repo = (id, k) => ((need().light.repo[id] = k == null ? 1 : k), o);
    o.bay = (id, k) => ((need().light.bay[id] = k == null ? 1 : k), o);
    o.desks = (zone) => ((need().desks = zone || null), o);
    o.phone = (who) => ((need().phoneWho = who || null), o); // "dev" | "mate" | null: the one person a phone shows

    const dev = {
      pose(name, k, from) {
        Object.assign(need().dev, { pose: name || "still", k: k == null ? 1 : k, from: from || null, tap: name === "typing" });
        return dev;
      },
      bars: (n) => ((need().dev.bars = n), dev),
      typed: (k) => ((need().dev.typed = k), dev),
      you: (a) => ((need().dev.you = a == null ? 1 : a), dev),
      // the developer at the desks the step names (default 1): 0 leaves the teammate alone there
      show: (a) => ((need().dev.a = a == null ? 1 : a), dev),
      // (Version 8) your desk with nobody at it: the desk stands, its monitor dark, you are not
      // drawn (merge.0: you merged and moved on). away(1); 0 is the rest
      away: (a) => ((need().dev.away = a == null ? 1 : a), dev),
    };
    o.dev = dev;
    const mate = {
      show: (a) => ((need().mate.a = a == null ? 1 : a), mate),
      tag: (t) => ((need().mate.tag = t), mate),
      bars: (n) => ((need().mate.bars = n), mate),
      // (Version 7: gone, D28: no teammate's Confirm click in the story)
      confirmed: () => {
        throw new Error("05-place.js: o.mate.confirmed(): gone (D28: no teammate's Confirm click). manual.1's Confirm is the screen's pointer");
      },
    };
    o.mate = mate;

    // the units: o.units.<id>.set({ w.set keys }), .name(true | "Running" | "dev-data-science · planned" | false)
    o.units = {};
    o.cost = {};
    for (const id of ["shared", "analytics", "spare"]) {
      const u = {
        set(keys) {
          Object.assign(need().units[id], keys || {});
          return u;
        },
        name(w) {
          need().names[id] = w === undefined ? true : w;
          return u;
        },
        // the counter: a Deck.cost.timeline record (or { cost, waste, line }), and its words
        cost(rec, say, show) {
          need().cost[id] = rec ? { rec, say: say || "", show: show == null ? 1 : show } : null;
          return u;
        },
      };
      o.units[id] = u;
      o.cost[id] = (rec, say, show) => u.cost(rec, say, show);
    }
    // the words of a counter from a timeline record: "since 18:00" while it costs, "stopped 09:10" once Stopped
    o.costSay = (tl, rec) => {
      if (!rec) return "";
      if (rec.state !== "stopped") return "since " + tl.since;
      let h = 0;
      for (const sp of tl.spans) {
        if (sp.state === "stopped") break;
        h = sp.h1;
      }
      return "stopped " + Deck.cost.clock(Deck.cost.hours(tl.since) + h);
    };

    o.card = {
      rows: (a) => ((need().card.rows = a), o.card),
      write: (k) => ((need().card.write = k), o.card),
      other: (a) => ((need().card.other = a), o.card),
    };
    // (Version 7: the lost-state story is gone: no lock, no version on the card)
    for (const gone of ["lock", "version"])
      o.card[gone] = () => {
        throw new Error("05-place.js: o.card." + gone + "(): gone in Version 7 (the story has no lock or version on the record card)");
      };

    const change = {
      set(leg, k) {
        Object.assign(need().change, { leg: leg || null, k: k == null ? 1 : k });
        return change;
      },
      // with no leg: which warehouses are on record (their threads are drawn); default { shared: 1 }
      // with a leg: a warehouse it names as 0 has no thread (the leg draws the others): record({})
      // before state is taught (path.5) keeps dev-shared's thread out of a GitHub step
      record(map) {
        need().change.record = Object.assign({ shared: 0, analytics: 0 }, map || {});
        v.change.recordSaid = true;
        return change;
      },
      read: (from, to, k, eo) => (need().change.dots.push(["read", from, to, k, eo]), change),
      write: (from, to, k, eo) => (need().change.dots.push(["write", from, to, k, eo]), change),
      // (Version 8) your blue dot by itself, between two places (a runbook change: "from" your
      // GitHub monitor -> "branch.code" -> "main.code"); and a dot resting at a place
      typed: (from, to, k, eo) => (need().change.dots.push(["typed", from, to, k, eo]), change),
      rest: (at, kind, eo) => (need().change.dots.push(["rest", at, kind || "typed", eo]), change),
      planned: (bay, k, taken) => (need().change.planned.push([bay, k, taken]), change),
      thread: (bay, a, differs) => (need().change.threads.push([bay, a, differs]), change),
      // a thin thread on the ground through places (names as for read/write, or [x, y, z]), drawn
      // 0..k from the first: o.change.link(["repo.config", "side.shared"], k)
      link: (pts, k, eo) => (need().change.links.push([pts, k, eo]), change),
    };
    o.change = change;

    const creature = {
      // at: a unit ("shared" | "analytics" | "spare"), a repo ("repo.code" | "repo.config"), the
      // runbook repo's `main` on the page ("main.code": beside your resting dot) or [x, y, z]
      on(at, a) {
        Object.assign(need().creature, { at, a: a == null ? 1 : a });
        return creature;
      },
      leave(k, dir) {
        Object.assign(need().creature, { leave: k || 0, dir: dir == null ? -1 : dir });
        return creature;
      },
      // (Version 7) it steps into its place: k 0 not there yet, 1 there (rest); dir the side it
      // comes from (-1 the left, the default; 1 the right). On the ground (a unit on a wide screen,
      // the page's `main`, a point) it walks in; onto a unit's lid on a phone or a repo's files it
      // climbs. trouble.0: o.creature.on([x, y, z]).enter(k); merge.0: o.creature.on("main.code").enter(k)
      enter(k, dir) {
        Object.assign(need().creature, { enter: k == null ? 1 : Math.max(0, Math.min(1, k)), from: dir == null ? -1 : dir });
        return creature;
      },
    };
    o.creature = creature;

    const screen = {
      show: (spec) => ((need().screen.spec = spec || null), screen),
      strip: (k) => ((need().screen.strip = k || 0), screen),
      // whose screen it is: "dev" (default) | "mate" | "shared" | "analytics" | "spare" | "card" |
      // "service" (the stack itself) | null (no call-out)
      from: (who) => ((need().screen.from = who === undefined ? "dev" : who), screen),
      pointer: (id, k, press, fromId) => ((need().screen.ptr = id ? [id, k, press, fromId] : null), screen),
    };
    o.screen = screen;

    // the place's labels (Deck.place.LABELS has each key's words): config ("config repo"), wrapper
    // ("admin wrapper"), code ("runbook repo"), codeFront ("runbook repo · your setting", on the page
    // in front of it), module ("module repo"), branch ("your branch", the runbook repo's branch
    // line), main ("`main`: the merged files"), service ("service stack"), admin ("admin stack"),
    // plug ("databricks provider"), mock ("stand-in"), card ("state", the record card), empty
    // ("the data science team's warehouse goes here"), queue ("queries waiting", over dev-data-science'
    // queue), tag ("new tag", on dev-data-science' tag chip; "key: analytics" with a string), and
    // (Version 7) pr ("config pull request", riding on the config repo's small pull request),
    // ghost ("someone else's run · + your change", riding with o.ghostRun), creature ("the
    // creature", over it). a: 0..1, or a string (that text, shown)
    o.label = (key, a) => {
      if (!R.labels[key] || key === "settings") throw new Error('05-place.js: o.label("' + key + '"): no such label (' + Object.keys(R.labels).filter((k) => k !== "settings").join(", ") + ")");
      need().labels[key] = a == null ? 1 : a;
      return o;
    };
    // (D87) a call-out card, as on the district boards, for the thing the step is about:
    //   o.callout(key, a, words)   key: "state" (Terraform's state), "admin" | "foundation" |
    //   "service" (the three stacks), "gate" (the confirm gate), "provider" (the bridge into
    //   Databricks), "unit.shared" | "unit.analytics" (a warehouse: headed by its name label's words).
    //   a 0..1; words (optional): a list of lines, or { title, tag, lines, phone } (phone: the one
    //   line a phone shows; else the first). While it shows, the
    //   thing's own label rests (the card says its name). Two at most on a phone: the first asked.
    o.callout = (key, a, words) => {
      if (!R.callouts[key]) throw new Error('05-place.js: o.callout("' + key + '"): no such card (' + Object.keys(R.callouts).join(", ") + ")");
      need().callouts = v.callouts.filter((c) => c.key !== key).concat([{ key, a: a == null ? 1 : a, words: words || null }]);
      return o;
    };
    // (D87) the drift found by the plan: a thin amber line from the warehouse that was changed by
    // hand, back along the route to the service stack (amber: look again). k 0..1 how much is drawn
    // (from the warehouse), a its strength: o.driftLine("analytics", k, a)
    o.driftLine = (bay, k, a) => {
      if (!L.bays[bay]) throw new Error('05-place.js: o.driftLine("' + bay + '"): a bay (shared, analytics, spare)');
      need().drift = { bay, k: k == null ? 1 : k, a: a == null ? 1 : a };
      return o;
    };
    // the stack's settings tag: o.settings("shared, analytics", "analytics") draws "settings: shared, analytics", the typed word blue
    o.settings = (words, typed, a) => ((need().settings = words == null ? null : { words, typed: typed || "", a: a == null ? 1 : a }), o);
    // the provider's plug on the service pile's front face (the databricks provider): a 0..1,
    // light 0..1 (brighter edges: the step is about it). (Version 8: one plug; the third argument
    // of Version 6 is gone with the foundation pile's plug)
    o.plug = function (a, light, pile) {
      if (pile != null || typeof light === "string") throw new Error("05-place.js: o.plug(a, light): one plug now, on the service pile");
      need().plug = { a: a == null ? 1 : a, light: light || 0 };
      return o;
    };
    // the stand-in (the mock provider): an outline plug on the page between the config repo and the
    // runbook repo (job.3); dots: o.change.read("branch.code", "mock", k) and back
// (D117) at: "module": the stand-in stands in front of the module repo, whose tests use it (job.6);
    // its label and ticks go with it, and the point to send dots to is o.mockAt("module")
    o.mock = (a, light, at) => ((need().mock = { a: a == null ? 1 : a, light: light || 0, at: at === "module" ? "module" : null }), o);
    o.mockAt = (at) => (at === "module" ? R.mockSpots.module : R.mockSpots.page).slice();
    // (D117) the module repo's version tag, on its box and on its nameplate's chip: o.moduleTag("1.1.0")
    o.moduleTag = (ver) => ((need().moduleVer = String(ver)), o);
    // its ticks: n 0..3, how many tests have passed (each tick shows once its whole number is reached)
    // (deck 7) words: one short line beside each tick, its case (job.10: "left out → 1", "3 → 3",
    // "5 → refused"), so the three trips say what they tried
    o.ticks = (n, words) => ((need().ticks = Math.max(0, Math.min(3, n || 0))), (v.tickWords = words || null), o);
    // the repo map's arrows: o.links({ config: 1, wrapper: 0.5, admin: [1, 0.35] }, b). A value is how
    // much of the arrow is drawn (0..1), or [drawn, brightness]; b: the brightness of every arrow
    // in this call (default 1; 0.3 is dim). Names: config, watched (both), watched.foundation,
    // watched.service, wrapper, admin (both), admin.foundation, admin.service, code (both),
    // code.foundation, code.service, module (thin and dim), branch.service (Version 7: your branch
    // -> the service pile, blue, BESIDE code.service, which never moves: job.6, end.0)
    o.links = (map, b) => {
      need();
      for (const id in map || {}) {
        const val = map[id], k = Array.isArray(val) ? val[0] : val, br = Array.isArray(val) ? val[1] : b == null ? 1 : b;
        for (const w of linkIds(id)) v.links[w] = { k: k == null ? 1 : k, b: br };
      }
      return o;
    };
    // end.1's threads, on the map's own lines, bright and a little thicker, drawn over whatever
    // arrows the step shows (so a dim map stays whole under them): code (runbook repo -> service
    // pile), config (config repo -> admin pile), admin (admin pile -> service pile), and (Version
    // 7) out (the service pile out to dev-data-science, through the crossing in the yard's kerb);
    // each 0..1, drawn from its start
    o.threads = (map) => {
      const m = map || {};
      need();
      const by = { code: "code.service", config: "config", admin: "admin.service", out: "out" };
      for (const k in m) {
        if (!by[k]) throw new Error('05-place.js: o.threads({ ' + k + ' }): code, config, admin or out');
        if (m[k] > 0) v.threads[by[k]] = m[k];
      }
      return o;
    };
    // one dot along an arrow: o.ride("config", k) (a white read), o.ride("admin.service", k, "typed")
    // (your change, blue), o.ride("code.service", k, "write"); back: true runs it from the pile to
    // the repo. Name a single way (not "admin" or "code")
    o.ride = (id, k, kind, opts) => {
      const ws = linkIds(id);
      if (ws.length !== 1) throw new Error('05-place.js: o.ride("' + id + '"): name one arrow (' + ws.join(" or ") + ")");
      const eo = opts || {};
      need().change.rides.push([ws[0], eo.back ? 1 - k : k, kind || "read", eo]);
      return o;
    };
    // (Version 7) the small pull request on a repo's branch line (job.10, job.6, rename.2, end.0):
    //   repo   "config" (the config repo) or "code" (the runbook repo)
    //   k      0..1 its landing: it comes down onto the branch line and fades in (rest: none)
    //   state  "open" (it stands there), "merged" (it slides along onto `main` and fades into it),
    //          "closed" (it greys and fades where it stands)
    //   k2     0..1 how far through that state's own move (default 1; "open" has none)
    // The label `pr` ("config pull request") rides on the config repo's: o.label("pr", 1).
    // job.6: o.pr("config", land, close > 0 ? "closed" : "open", close)
    o.pr = (repo, k, state, k2) => {
      if (!R.prs[repo]) throw new Error('05-place.js: o.pr("' + repo + '"): "config" or "code"');
      const st = state || "open";
      if (st !== "open" && st !== "merged" && st !== "closed") throw new Error('05-place.js: o.pr(repo, k, "' + st + '"): "open", "merged" or "closed"');
      need().prs[repo] = { k: Math.max(0, Math.min(1, k == null ? 1 : k)), state: st, k2: Math.max(0, Math.min(1, k2 == null ? 1 : k2)) };
      return o;
    };
    // (Version 7) merge.1's harm, before the hold: someone else's run. k 0..1: a dashed line draws
    // from the teammate's Spacelift monitor to the service pile and a pulse runs along it (k to
    // 0.35); then your waiting blue dot is carried from the runbook repo's `main` along its arrow
    // into the pile, unread (to 0.75); the line and the dot fade, and your dot stands on `main`
    // again by k 1. It draws your waiting dot itself while 0 < k < 1: leave your own
    // o.change.rest("main.code") out then. Its label `ghost` ("someone else's run · + your
    // change") rides with it unless o.label("ghost", 0). Rest: none. The teammate at the pair:
    // o.desks("spacelift").mate.show(1) (a phone shows one person, so only the line)
    o.ghostRun = (k, opts) => ((need().ghost = Math.max(0, Math.min(1, k || 0))), (v.ghostCard = !!(opts && opts.card)), o);
    // (Version 7) the light inside the step: from the step's own `mood` towards `mood` by k (0..1),
    // a pure function of k (a still is right). job.12: o.light("afternoon", k); manual.0:
    // o.light("deepnight", k). Rest: none
    o.light = (mood, k) => ((need().blend = mood ? [mood, Math.max(0, Math.min(1, k || 0))] : null), o);
    // (D82) a mistake's question is an encounter (a step with `encounter: true`; the wrapper calls this
    // after the stop's update): while it is open the light falls and the fog closes in (the "encounter"
    // mood, over the step's first fifth), and a dark mist rings the creature, where the mistake bites.
    // The answer lifts both in about a second. A pure function of the step's progress and the time
    // since the pick, so a still is right (a still with a pick: lifted). A step's own o.light wins
    o.encounter = (s) => {
      const t = o.answeredFor();
      const k = U.seq(s.p, 0.02, 0.2) * (t < 0 ? 1 : 1 - U.clamp01(t / 1.2));
      need().encounter = k;
      if (k > 0.001 && !v.blend) v.blend = ["encounter", k];
      return o;
    };
    // (Version 7: gone) the swing: the runbook repo's own arrow never moves now
    o.swing = () => {
      throw new Error('05-place.js: o.swing(): gone in Version 7 (the `main` arrow never moves). Draw your branch\'s arrow beside it: o.links({ code: 1, "branch.service": k }); ride it: o.ride("branch.service", k, "typed")');
    };
    // (Version 8) you start a run: a small teal pulse from your Spacelift desk's monitor to the
    // service pile, which brightens as it lands (path.2, job.10, merge.1). k 0..1
    o.start = (k) => (need().starts.push(k || 0), o);
    // (Version 8) the three places' thread for one warehouse: the file (the config repo) -> its row
    // in the state file -> the warehouse. a 0..1: how much is drawn, from the file (the file's
    // stretch is the first half, the warehouse's the second); opts.file / opts.unit 0..1: that
    // stretch broken, dashed amber (the rename pulls the file's end loose; a manual change breaks
    // the warehouse's end). o.tie("shared", 1); o.tie("analytics", 1, { unit: 1 })
    o.tie = (bay, a, opts) => {
      if (bay !== "shared" && bay !== "analytics") throw new Error('05-place.js: o.tie("' + bay + '"): "shared" or "analytics"');
      const op = opts || {};
      need().ties.push({ bay, a: a == null ? 1 : a, file: op.file || 0, unit: op.unit || 0 });
      return o;
    };
    // (Version 8) the plan, one picture every time (ROUND8-OVERVIEW section 8's preamble). k 0..1
    // of the step's plan: from 0 to 0.7 a white dot goes from the service pile to each warehouse in
    // `reads` in turn and comes back teal ("same": file and warehouse match) or amber ("differs",
    // or "empty": nothing stands there yet); from 0.7 what the summary line says is drawn:
    //   result.add: a bay (or a list): its dashed teal outline rises (the unit's plan)
    //   result.change: a list of bays: the unit's edges turn amber; it keeps its place and waits
    //   result.destroy: a list of bays: grey dashes close round the unit
    //   result none (or {}): nothing rises
    // Band the screen's Plan: line from k 0.7 (Deck.place.PLAN.band). What the step does after (the
    // write that lands, the outline that turns solid) is the step's own
    o.plan = (k, reads, result) => {
      need().plans.push({ k: Math.max(0, Math.min(1, k || 0)), reads: reads || [], result: result || {} });
      return o;
    };
    // (Version 8) the clusters: n blocks on a warehouse's lid (default 1 while it exists; 0..3, a
    // fraction is the block sliding in or out: job.6 o.clusters("analytics", 1 + 2 * k))
    o.clusters = (id, n) => {
      if (!need().units[id]) throw new Error('05-place.js: o.clusters("' + id + '"): shared, analytics or spare');
      v.units[id].blocks = n;
      return o;
    };
    // (Version 8) query cards: n have arrived (a fraction: the card on its way in from off the
    // picture), served of them have gone in (a fraction: the card going in, then the rows coming
    // out); the rest wait in a line in front of the unit's left end. job.0: o.queue("analytics",
    // 1 + 5 * k, 0.8 * k); job.6: the queue builds, then drains as the blocks slide in
    // (Version 7) opts.stall 0..1: the waiting cards bunch up against the grey dashes, none going
    // in (rename.0 after the answer: "its queries stall at the dashes"); hold `served` still
    o.queue = (id, n, served, opts) => {
      if (!need().units[id]) throw new Error('05-place.js: o.queue("' + id + '"): shared, analytics or spare');
      Object.assign(v.units[id], { queue: n || 0, served: served || 0, stall: (opts && opts.stall) || 0 });
      return o;
    };
    // (Version 8) single query cards, one after another, each from off the picture into the unit,
    // and its rows out: q 0..N (each whole number one query: its first half the card coming in, its
    // second the card going in and the rows out). scene.0: o.queries("shared", 2 * p)
    o.queries = (id, q) => {
      const qq = Math.max(0, q || 0), i = Math.floor(qq), f = qq - i;
      return o.queue(id, i + Math.min(1, 2 * f), i + Math.max(0, 2 * f - 1));
    };
    // (Version 8) the tag chips on both warehouses' fronts (merge.1 on): a 0..1; glow 0..1 on
    // dev-data-science' (rename.1: its short name, the key). Their words (`data-science`, `shared`) are
    // drawn on a wide screen only; a phone shows the chips as shapes. words: false leaves the words
    // off on a wide screen too (a far camera, where they would read under 9px: the audit's
    // small-lettering warning)
    o.tags = (a, glow, words) => {
      need();
      for (const id of ["shared", "analytics"]) Object.assign(v.units[id], { tag: a == null ? 1 : a, tagWord: null /* (deck 6: the chip's word read at 3 to 7px; the chip is a shape, a label names it) */, tagGlow: id === "analytics" ? glow || 0 : 0 });
      return o;
    };
    // the dial's sweep slows and waits at the front, 0..1 (a plan waits for you); the "held"
    // mood does the same for a whole step
    o.sweep = (k) => ((need().sweep = Math.max(0, Math.min(1, k || 0))), o);
    // gone in Version 8: say what replaces them
    for (const [gone, why] of [["versions", "the module's version cards are gone (D34)"], ["ref", "the module's version is gone (D34)"], ["yard", "the whole yard planned to be destroyed is gone: o.units.analytics.set({ leaving }) and the spare bay"], ["pulse", "the dim pulse on a layer pile is gone: o.start(k) is your run starting"], ["mark", "use o.creature.on(place).leave(k)"], ["recap", "the recap is Deck.screens.card on the screen"],
      // (Version 7: nothing in the 28-step story uses them)
      ["repoNames", "the repos' numbers are gone (ROUND8-OVERVIEW 4: no repo numbers); name a repo with o.label(\"config\" | \"code\" ...)"],
      ["slabs", "the workspace's other parts are gone from the story"],
      ["check", "a repo's own checks are on the screen now (Deck.screens.pullRequest's checks); job.6's tests are o.mock, o.ticks"]])
      o[gone] = () => {
        throw new Error("05-place.js: o." + gone + "(): " + why);
      };

    // has the viewer picked an answer on this question step? (true on a step with no question). A
    // still picture with ?pick=N counts as picked. For what shows "after the answer" (merge.0's
    // creature, rename.0's grey dashes and the dashed twin)
    o.answered = () => {
      try {
        const cur = Deck.current && Deck.current(), b = Deck.state ? Deck.state.beat : 0;
        const beat = cur && cur.beats && cur.beats[b];
        if (!beat || !beat.predict) return true;
        return Deck.state.picks[cur.id + "." + b] != null;
      } catch (e) {
        return true;
      }
    };

    // (D180, the opening plan's E6) a chapter card's look-back (job.0's moment 1, 30-ui.js) is open: its picture holds
    // the warehouse without its queue, the chapter's cause, which is moment 2's
    o.lookingBack = () => {
      try {
        const u = Deck.ui, cur = Deck.current && Deck.current();
        return !!(u && u.lookBackOpen && cur && u.lookBackOpen(cur, Deck.state.beat));
      } catch (e) {
        return false;
      }
    };
    // seconds since moment 2 opened on this visit: -1 while the look-back is open; Infinity when the step opened on
    // moment 2 (it plays with the step's progress) or in a still picture
    o.lookedBackFor = () => {
      try {
        if (o.lookingBack()) return -1;
        const at = Deck.ui && Deck.ui.lookClosedAt;
        if (Deck.state.still || at == null) return Infinity;
        return Math.max(0, (Deck.state.t || 0) - at);
      } catch (e) {
        return Infinity;
      }
    };

    // seconds since the viewer picked on this question step: -1 before a pick (or on a step with
    // no question: Infinity, as a still picture with ?pick=N, where it is long done)
    o.answeredFor = () => {
      try {
        const cur = Deck.current && Deck.current(), b = Deck.state ? Deck.state.beat : 0;
        const beat = cur && cur.beats && cur.beats[b];
        if (!beat || !beat.predict) return Infinity;
        const key = cur.id + "." + b;
        if (Deck.state.picks[key] == null) return -1;
        const t0 = Deck.state.pickT && Deck.state.pickT[key];
        if (Deck.state.still) return Deck.state.pickFor != null ? Deck.state.pickFor : Infinity;
        return t0 == null ? Infinity : Math.max(0, (Deck.state.t || 0) - t0);
      } catch (e) {
        return Infinity;
      }
    };

    // (deck 7 round 3) which option the viewer picked on this question step: its index; the answer's
    // index when it was answered by Next ("The answer"); null before a pick or on a step with no
    // question. What plays after the answer can show what a wrong pick would have caused (D41)
    o.picked = () => {
      try {
        const cur = Deck.current && Deck.current(), b = Deck.state ? Deck.state.beat : 0;
        const beat = cur && cur.beats && cur.beats[b];
        if (!beat || !beat.predict) return null;
        const key = cur.id + "." + b, i = Deck.state.picks[key];
        if (i == null) return null;
        return Deck.state.revealed && Deck.state.revealed[key] ? beat.predict.answer : i;
      } catch (e) {
        return null;
      }
    };

    // (Version 7) how this step's move was released (ROUND8-V7-PLAN 2.3, 2.4): "you" (the viewer
    // tapped the control), "auto" (Next, "Play it for me", or a step with no move), null (the step
    // is still holding at its move). A scene hides its drawn pointer after your own tap. Until the
    // page has Deck.didIt, every step reads "auto"
    o.didIt = () => {
      try {
        if (typeof Deck.didIt === "function") return Deck.didIt();
      } catch (e) {}
      return "auto";
    };
    // ---- (Version 8, ROUND8-VISUAL section 4) the pieces that teach ----
    // P1 o.subject(["repo.config", "unit.analytics", ...], dim): every repo, pile, warehouse, the plug
    // and the stand-in NOT named drop to `dim` (default 0.25); o.subject(null) is the rest. Keys:
    // repo.config | repo.code | repo.module | repo.admin, stack.admin | stack.foundation |
    // stack.service, unit.shared | unit.analytics | unit.spare, plug, mock
    // (D65) one subject per step: what is not in it falls back harder (0.25 before)
    o.subject = (keys, dim) => ((need().subject = keys ? { set: new Set(keys), dim: dim == null ? 0.14 : dim } : null), o);
    // P2 o.entry(at, { a, bars: 3 | 4, blue: 0..1, label: "your entry" | 0, tag: "dev-data-science" | null,
    // s }): your entry as a tile. at: a spot ("config.rise", "config.branch", "config.main",
    // "admin.top", "service.entry"), [x, y, z], { from, to, k } or { ride: "config" | "admin.service", k }
    o.entry = (at, opts) => ((need().entry = Object.assign({ at, a: 1, bars: 3, blue: 1, label: 0, tag: null, s: 1 }, opts || {})), o);
    // P3 o.codeCard(at, { a, sockets: { size, auto_stop_mins, max_clusters }, lit: { name: 0..1 },
    // label, s }): the runbook repo's code. A socket: 1 offered (bone), "branch" (dashed blue, on your
    // branch only), 0 (a dotted empty spot), null (not drawn). at: "code.rise", "code.branch",
    // "code.main", "service.code", a point, { from, to, k } or { ride: "code.service" | "branch.service", k }
    o.codeCard = (at, opts) => ((need().code = Object.assign({ at, a: 1, sockets: { size: 1, auto_stop_mins: 1, max_clusters: null }, lit: {}, label: 0, s: 1 }, opts || {})), o);
    // P4 o.pin(bar, socket, k, { miss }): an entry line (bar 1 size, 2 auto_stop_mins, 3 max_clusters)
    // reaching for a socket: k 0..0.8 it extends, 0.8..1 it seats (a flash) and turns teal. miss: it
    // is dashed blue, reaches 0.85 of the way to the empty spot, sags and fades (k 0..1)
    o.pin = (bar, socket, k, opts) => (need().pins.push({ bar, socket, k: U.clamp01(k || 0), miss: !!(opts && opts.miss) }), o);
    // P5 o.nameTag("dev-data-science", at, a): the entry's name becoming the warehouse's. at: "tile" (on
    // your entry), "shared" | "analytics" | "spare" (on that warehouse), or [x, y, z]
    o.nameTag = (words, at, a) => ((need().nameTag = words ? { words, at: at || "tile", a: a == null ? 1 : a } : null), o);
    // P7 o.chip("analytics", a): a small "1" over the warehouse's one block (job.4)
    o.chip = (id, a, words) => o.label("chip." + id, a > 0 ? (words || "1") : 0);
    // P10 o.agree("analytics", k): a brief teal ring round its plinth (a read came back the same)
    o.agree = (id, k) => ((need().agree[id] = U.clamp01(k || 0)), o);
    // P12 o.region("workspace" | "account" | "foundation", a): one of the three places a feature can go
    o.region = (which, a) => ((need().regions[which] = U.clamp01(a == null ? 1 : a)), o);
    // P9 o.still(k): nothing runs: the dial's sweep stops and the service pile dims
    o.still = (k) => ((need().still = U.clamp01(k || 0)), o.sweep(k));
    // (Version 8) the runbook repo's places on the page, for a camera or a label of a step's own
    o.pts = R.pts;
    // ---- (Version 12, ROUND8-VISUAL P13 to P16) Go deeper's pieces ----
    // the points a call travels: o.deepPts.plug, .arch, .bay, .out (plug -> arch -> dev-data-science),
    // .gate (plug -> arch), .left, .right, .plug2, .record, .recordTop, .desk, .stones[i]
    o.deepPts = R.deep.pts;
    // o.spot("service.entry"): a named place's point (the entry tile's spots), for a step's own anchor
    o.spot = (k) => spot(k);
    // P13 o.arch(a, drawn, light): the API arch at the yard's crossing; drawn 0..1 (one post, the
    // span, the other post; default 1), light 0..1 (brighter: the step is about it)
    o.arch = (a, drawn, light) => ((need().deep.arch = { a: U.clamp01(a == null ? 1 : a), drawn: U.clamp01(drawn == null ? 1 : drawn), light: U.clamp01(light || 0) }), o);
    // P14 o.method(i, "POST", at, a): method chip i (0..3) at a point; o.say(i, words, at, a): a
    // riding word (0..2), as "request", "reply: its id"
    o.method = (i, words, at, a) => (need().deep.methods.push({ i, words, at, a: a == null ? 1 : a }), o);
    // (tone "warn": the chip drawn amber, a reply that differs from the file: deep.3's "0")
    o.say = (i, words, at, a, tone) => (need().deep.says.push({ i, words, at, a: a == null ? 1 : a, tone: tone || "" }), o);
    // o.call(pts, k, kind, color): one dot along a way (o.deepPts.out, a list of points), 0..1 from
    // its first end; kind "read" (white), "write" (purple), "typed" (blue); color: another of the
    // key's ("warn": a read that comes back amber, "muted": grey, a delete)
    o.call = (pts, k, kind, color) => (need().deep.calls.push({ pts, k: U.clamp01(k || 0), kind: kind || "read", color: color || null }), o);
    // where a call is at k (the same easing as its dot), for a chip or a card that rides it
    o.along = (pts, k) => R.change.linkAt(pts, U.smooth(U.clamp01(k || 0)), { thickness: 0.034 });
    // P16 o.stones(lit, a): deep.5's six stones; lit 0..4: how many have lit, in order (a fraction
    // is the next one lighting); 5 and 6 stay dim
    o.stones = (lit, a) => ((need().deep.stones = { lit: Math.max(0, Math.min(6, lit || 0)), a: U.clamp01(a == null ? 1 : a) }), o);
    // P16 o.madeBy({ left, right, plug2, tied, row, ring }): deep.6's two small things, each 0..1
    o.madeBy = (m) => ((need().deep.made = Object.assign({ left: 0, right: 0, plug2: 0, tied: 0, row: 0, ring: 0, rec: 0 }, m || {})), o);
    // deep.4: two dashed cluster slots on dev-data-science' lid, k 0..1
    o.slots = (k) => ((need().deep.slots = U.clamp01(k || 0)), o);
    // (the wrapper's own two calls)
    o._begin = (s) => {
      v = rest(s);
    };
    o._end = (s) => {
      const d = v;
      v = null;
      draw(s, R, d);
    };
    return o;
  }

  // ------------------------------------------------------------------------------------------
  // draw: every part, from the frame's description
  // ------------------------------------------------------------------------------------------
  const ZONES = ["github", "spacelift", "azure", "databricks"];
  // (D82) the encounter's mist (#mist, page.html): its strength k (0..1) and where it is clear, the
  // creature's place on screen (the picture's middle while the creature is not there yet). Written
  // only when it changes
  let mistEl = null, mistLast = "", mistV = null;
  const mist = (R, k, on) => {
    if (typeof document === "undefined") return;
    if (!mistEl) mistEl = document.getElementById("mist");
    if (!mistEl) return;
    let x = 50, y = 52;
    const cam = Deck.world && Deck.world.camera;
    if (k > 0.001 && on && cam && typeof THREE !== "undefined" && R.creature && R.creature.group) {
      mistV = mistV || new THREE.Vector3();
      R.creature.group.getWorldPosition(mistV);
      mistV.y += 0.5;
      mistV.project(cam);
      if (mistV.z < 1) (x = U.clamp((mistV.x * 0.5 + 0.5) * 100, 8, 92)), (y = U.clamp((0.5 - mistV.y * 0.5) * 100, 8, 92));
    }
    const key = k < 0.001 ? "0" : k.toFixed(3) + "|" + x.toFixed(1) + "|" + y.toFixed(1);
    if (key === mistLast) return;
    mistLast = key;
    mistEl.style.setProperty("--mk", k < 0.001 ? "0" : k.toFixed(3));
    mistEl.style.setProperty("--mx", x.toFixed(1) + "%");
    mistEl.style.setProperty("--my", y.toFixed(1) + "%");
  };
  // is this step a question (its choices are on the page)?
  const askStep = (s) => {
    try {
      const cur = Deck.current && Deck.current();
      return !!(cur && cur.beats && cur.beats[s.beat] && cur.beats[s.beat].predict);
    } catch (e) {
      return false;
    }
  };
  const FLOOR_INK_SL = "#b79cff";
  // (D80) the city lights up as the viewer learns: how lit each district is (Deck.lit, 0..1, from the
  // steps learned there; a still picture: as far as the story has come), eased so a district that
  // has just been learned brightens over about a second. The district the step stands in keeps its
  // own lighting (the step wins); the others are darker, their neon faint, until they are learned.
  // Their names are never dimmed by it: a dark district stays readable.
  function learnedLight(R, v) {
    const K = R.litK || (R.litK = {}), still = !!(Deck.state && (Deck.state.still || Deck.state.reduced));
    const out = {};
    for (const id of ZONES) {
      const want = Deck.lit ? Deck.lit(id) : 1;
      const cur = K[id] == null || still ? want : K[id] + (want - K[id]) * 0.06;
      K[id] = Math.abs(cur - want) < 0.004 ? want : cur;
      const here = id === v.stepZone || (id === "azure" && v.stepZone === "databricks") || (id === "databricks" && v.stepZone === "azure");
      // pieces and landmarks 0.35 .. 1; the neon rim and curtains 0.15 .. 1
      out[id] = here ? { body: 1, neon: 1 } : { body: Math.round((0.35 + 0.65 * K[id]) * 100) / 100, neon: Math.round((0.15 + 0.85 * K[id]) * 100) / 100 };
    }
    return out;
  }
  function draw(s, R, v) {
    const phone = !!(Deck.world && Deck.world.narrow);
    // (D87) while the viewer looks round a district, the whole district is the subject: nothing is
    // dimmed, the step's screen rests, and the district's cards show (drawCallouts)
    const looking = !!(Deck.state && Deck.state.looking);
    if (looking) v.subject = null;
    const P = R.P, kit = R.kit;
    const LL = learnedLight(R, v);
    P.guideLine(v.guide).set(v.focus, 1, s);
    // a zone's name only in the step that enters it (GROUNDED 2.6); all four with zoneNames(true),
    // on a phone too; (Version 7) a list or alphas: exactly those names, whatever the focus, on a
    // phone too (path.1: GitHub and Databricks name themselves, Spacelift and Azure dim and unnamed;
    // path.8: Azure names itself under the record card); otherwise a phone shows no zone name
    if (!v.zoneNames) for (const id of ZONES) if ((phone || id !== v.zoneName) && P[id].label) P[id].label.set(0);
    P.subAlways = v.zoneNames && typeof v.zoneNames === "object" && !Array.isArray(v.zoneNames) ? v.zoneNames : null;
    if (v.zoneNames && typeof v.zoneNames === "object") for (const id of ZONES) if (P[id].label) P[id].label.set(v.zoneNames[id] || 0);
    // (D66, review) the landmarks follow the floor names' rule; set only when the strength changes
    for (const id of ZONES) {
      const lm = R.landmarks && R.landmarks[id];
      if (!lm) continue;
      const a = (v.floorNames ? Math.max(0.35, v.floorNames[id] || 0) : id === v.stepZone ? 1 : v.stepZone ? 0.3 : 0.6) * LL[id].body;
      const lit = id === "spacelift" && v.stepZone === "spacelift";
      if (a !== lm.a) {
        lm.a = a;
        R.landmarkDim(lm, a);
        for (const e of lm.edges) kit.fade(e, 0.25 + 0.6 * a);
      }
      if (lm.beacon && lit !== lm.lit) {
        lm.lit = lit;
        lm.beacon.visible = lit;
      }
    }
    // (D65) the ground's name on its floor: the step's zone clear, the others nearly gone
    for (const id of ZONES) {
      const m = R.floorNames && R.floorNames[id];
      if (!m) continue;
      let a = v.floorNames ? Math.max(0.6, v.floorNames[id] || 0) : id === v.stepZone ? 0.95 : v.stepZone ? 0.4 : 0.7; // (D76) lettered in neon, never nearly gone
      if (m.userData.skirt) a *= m.userData.skirt; // (D88) the small name on Spacelift's skirt
      m.material.opacity = a;
      m.visible = a > 0.01;
    }
    // the light inside the step (o.light): nothing said, no blend
    if (Deck.world && Deck.world.moodBlend) Deck.world.moodBlend(v.blend ? v.blend[0] : null, v.blend ? v.blend[1] : 0);
    // a pile lit by the step; the service pile brightens as a run you start reaches it (o.start)
    const stackK = Object.assign({}, v.light.stack);
    for (const k of v.starts) if (k > 0.8) stackK.service = Math.max(stackK.service || 0, 0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, (k - 0.8) / 0.2)));
    for (const id in stackK) P.stack(id).light(stackK[id]);
    for (const id in v.light.repo) P.repo(id).light(v.light.repo[id]);
    for (const id in v.light.bay) P.bay(id).light(v.light.bay[id]);
    // (Version 8, P1) what is not the subject, at background strength; P9: the still pile
    if (v.subject) {
      for (const id of ["config", "code", "module", "admin"]) if (!v.subject.set.has("repo." + id)) P.repo(id).dim(v.subject.dim);
      for (const id of ["admin", "foundation", "service"]) if (!v.subject.set.has("stack." + id)) P.stack(id).dim(v.subject.dim);
    }
    if (v.still > 0) P.stack("service").dim(1 - 0.6 * v.still);

    // (D78) you walk the road: when the story moves your desk to another district, you leave the
    // last desk, step down onto the road along the front, walk it through the district gate and up
    // to the new desk (about 1.6 s), then sit. Only between steps that both show you.
    {
      // (the walk is the opening of the new step, its first 16%, so a paused or measured step never
      // catches you on the road; a step entered by a jump, not from the one before, has no walk)
      const W = R.walk || (R.walk = { zone: null, key: null, from: null, to: null }), z = v.desks, show = z && v.dev.a > 0 && v.dev.away < 0.5;
      const cur = Deck.current && Deck.current(), sid = cur ? cur.id : "?", key = sid + "." + s.beat, P0 = s.p == null ? 1 : s.p;
      if (key !== W.key) {
        const prev = W.key ? W.key.split(".") : null;
        // the next step: the same stop's next one, or a new stop's first
        const seq = !!prev && (prev[0] === sid ? +prev[1] === s.beat - 1 : s.beat === 0);
        W.to = show && W.zone && W.zone !== z && seq && R.seats["dev." + W.zone] ? z : null;
        W.from = W.to ? R.seats["dev." + W.zone].desk.seat.slice() : null;
        W.key = key;
      }
      if (show) W.zone = z;
      R.walkK = W.to && W.to === z && P0 < 0.16 && R.seats["dev." + z] ? { k: P0 / 0.16, from: W.from, seat: R.seats["dev." + z].desk.seat.slice() } : null;
    }
    // people: a pair of desks; a phone shows one person at most (v.phoneWho)
    for (const key in R.seats) {
      const it = R.seats[key], here = v.desks === it.zone;
      let a = here ? (it.who === "dev" ? v.dev.a : v.mate.a) : 0;
      if (phone && here) a = v.phoneWho === it.who ? (it.who === "dev" ? v.dev.a : 1) : 0;
      // your desk with nobody at it (o.dev.away): the desk, its monitor dark; you are not drawn
      const away = it.who === "dev" && here && v.dev.away > 0 && (!phone || v.phoneWho === "dev");
      it.desk.fade(away ? v.dev.away : a).set({ lit: away ? 0 : 1, bars: it.who === "dev" ? v.dev.bars : v.mate.bars, typed: it.who === "dev" ? v.dev.typed : 0 });
      it.person.fade(away ? 0 : a);
      if (it.who === "dev") {
        // (D78) on the road between desks: down to the road, along it, up to the seat
        if (here && R.walkK) {
          const { k, from, seat } = R.walkK, rz = L.guide.z, e = (x) => x * x * (3 - 2 * x);
          const leg = k < 0.2 ? 0 : k < 0.8 ? 1 : 2, u = leg === 0 ? e(k / 0.2) : leg === 1 ? e((k - 0.2) / 0.6) : e((k - 0.8) / 0.2);
          const P = leg === 0 ? [from[0], 0, from[2] + (rz - from[2]) * u] : leg === 1 ? [from[0] + (seat[0] - from[0]) * u, 0, rz] : [seat[0], seat[1] * u, rz + (seat[2] - rz) * u];
          it.person.group.position.set(P[0], P[1], P[2]);
          it.person.group.position.y += 0.06 * Math.abs(Math.sin(k * Math.PI * 9));
        } else if (here) it.person.group.position.set(...it.desk.seat);
        it.person.pose(R.walkK && here ? "still" : v.dev.pose, R.walkK && here ? 1 : v.dev.k, v.dev.from);
        it.person.tap(v.dev.tap ? s : null);
        it.person.label(a > 0 && !away ? v.dev.you : 0);
      } else {
        it.person.setConfirm(0);
        if (it.person.tag) {
          it.person.tag.text(v.mate.tag || "teammate");
          if (!v.mate.tag) it.person.tag.set(0);
        }
      }
    }

    // the change, then any reads, writes, dashed lines and threads of the step's own
    const ch = R.change, c = v.change;
    // the blue dot does not rest on the creature: while it sits on a pile, a dot that has arrived
    // there is not drawn (the settings tag already says what arrived)
    const crOnPile = !!(v.creature.at && typeof v.creature.at === "string" && L.stacks[v.creature.at] && v.creature.a > 0.5 && v.creature.leave < 0.5);
    ch.noRest(crOnPile);
    ch.set(c.leg, c.k);
    if (!c.leg) for (const bay of ["shared", "analytics"]) if (c.record[bay]) ch.thread(bay, c.record[bay]);
    if (c.leg && c.recordSaid) for (const bay of ["shared", "analytics"]) if (!c.record[bay]) ch.thread(bay, 0);
    for (const t of c.threads) ch.thread(t[0], t[1], t[2]);
    // the three places' threads (o.tie): the file's stretch (a link, dashed amber where it is
    // broken), then the warehouse's (the record thread, drawn from the card)
    for (const t of v.ties) {
      const a1 = U.seq(t.a, 0, 0.5), a2 = U.seq(t.a, 0.5, 1);
      if (a1 > 0) {
        // (review S4) a phone draws the file's stretch at path.1's thickness, so it reads at 400px
        const tT = Deck.world && Deck.world.narrow ? 0.1 : 0.03;
        if (t.file < 1) ch.link(TIE[t.bay], a1, { alpha: 0.9 * (1 - t.file), thickness: tT });
        if (t.file > 0) ch.link(TIE[t.bay], a1, { alpha: 0.95 * t.file, thickness: tT, dash: true, color: kit.C.warn });
      }
      ch.thread(t.bay, a2, t.unit, true);
    }
    for (const l of c.links) ch.link(l[0], l[1], l[2]);
    // (D87) the drift the plan found: amber dashes from the changed warehouse back along the route
    // (through the crossing) to the service stack, an arrow at the stack
    if (v.drift && v.drift.k > 0 && v.drift.a > 0) {
      const dw = ["side." + v.drift.bay, LINKS.out[2], LINKS.out[1], LINKS.out[0]];
      ch.link(dw, v.drift.k, { alpha: 0.95 * v.drift.a, thickness: phone ? 0.08 : 0.032, dash: true, color: kit.C.warn, arrow: true });
    }
    for (const pl of c.planned) ch.planned(pl[0], pl[1], pl[2]);
    for (const d of c.dots) {
      if (d[0] === "rest") ch.rest(d[1], d[2], d[3]);
      else ch[d[0]](d[1], d[2], d[3], d[4]);
    }
    // the runs you start: a small teal pulse from your Spacelift desk to the service pile
    // (Version 8: a white pulse; teal means only "agree")
    for (const k of v.starts) ch.read("desk.spacelift", "stack", U.seq(k, 0, 0.9));
    // the plan's one picture: a white dot to each warehouse and back, teal or amber; then what the
    // summary line says, drawn on the units (o.plan)
    for (const pl of v.plans) {
      const n = Math.max(1, pl.reads.length), rk = U.seq(pl.k, 0, 0.7);
      pl.reads.forEach((rd, i) => {
        const q = U.seq(rk, i / n, (i + 1) / n), bay = rd[0], how = rd[1] || "same";
        const back = { color: how === "same" ? kit.C.thread : kit.C.warn };
        // (Version 7) "card": the read visits the record card first (path.6: "finds nothing
        // recorded for analytics"): to the row of the next read's warehouse (or dev-data-science')
        if (bay === "card") {
          const nx = pl.reads[i + 1] && L.bays[pl.reads[i + 1][0]] ? pl.reads[i + 1][0] : "analytics";
          ch.read("stack", "row." + nx, U.seq(q, 0, 0.48));
          ch.read("row." + nx, "stack", U.seq(q, 0.52, 1), back);
          return;
        }
        if (!L.bays[bay]) throw new Error('05-place.js: o.plan(k, reads): "' + bay + '" is not a bay (shared, analytics, spare) or "card"');
        ch.read("stack", "bay." + bay, U.seq(q, 0, 0.48));
        ch.read("bay." + bay, "stack", U.seq(q, 0.52, 1), back);
      });
      const r = U.out(U.seq(pl.k, 0.7, 0.92)), res = pl.result || {};
      const list = (x) => (x == null ? [] : Array.isArray(x) ? x : [x]);
      for (const b of list(res.add)) v.units[b].plan = Math.max(v.units[b].plan || 0, r);
      for (const b of list(res.change)) v.units[b].differs = Math.max(v.units[b].differs || 0, r);
      for (const b of list(res.destroy)) v.units[b].leaving = Math.max(v.units[b].leaving || 0, r);
    }
    // the repo map's arrows, then any dots riding them
    // (Version 8, ROUND8-VISUAL 1.5) the map's arrows are bone, dim: teal means only "agree"; your
    // branch's arrow stays blue (what you wrote)
    const linkOpt = (w, b) => Object.assign({ alpha: 0.9 * (LINKS.thin[w] ? 0.6 : 1) * (b == null ? 1 : b), thickness: LINKS.thin[w] ? 0.02 : 0.034, arrow: true, arc: LINKS.arc[w] || 0 }, { color: LINKS.color[w] || "bone" });
    for (const w in v.links) if (v.links[w].k > 0) ch.link(LINKS.ways[w], v.links[w].k, linkOpt(w, v.links[w].b));
    for (const w in v.threads) ch.link(w === "out" ? LINKS.out : LINKS.ways[w], v.threads[w], { alpha: 1, thickness: 0.05, arrow: true, arc: w === "out" ? 0 : LINKS.arc[w] || 0, color: "boneLight" });
    for (const r of c.rides) ch.ride(LINKS.ways[r[0]], r[1], r[2], Object.assign({ thickness: linkOpt(r[0]).thickness, arc: LINKS.arc[r[0]] || 0 }, r[3]));
    // (D67 draft) the cables, their pulses and the sockets they light
    for (const [key, way] of [["config", "watched.service"], ["code", "code.service"]]) {
      const k = v.cables ? v.cables[key] : null, ball = R.pulses[key], so = R.sockets[key];
      if (k != null) ch.link(LINKS.ways[way], 1, { alpha: 0.95, thickness: 0.045, arc: LINKS.arc[way] || 0, color: LOOK[key].hue });
      const moving = k != null && k > 0.001 && k < 0.999;
      ball.visible = moving;
      if (moving) {
        const pt = ch.linkAt(LINKS.ways[way], U.inOut(k), { thickness: 0.034, arc: LINKS.arc[way] || 0 });
        ball.position.set(pt[0], pt[1], pt[2]);
      }
      const a = k != null && k >= 0.999 ? 1 : 0;
      if (a !== so.a) {
        so.a = a;
        so.mat.color.copy(a ? so.on : so.off);
      }
    }
    // (D85) Go deeper's arch, stones and two small things stand where the plaza and the right lane
    // are: while any shows, the plaza, its words and the confirm line rest (deep.6's script line
    // would cross the plaza's pad); while the stones show, the gate and the pads past it too
    const dv = v.deep || {}, deepOn = !!((dv.arch && dv.arch.a > 0) || (dv.stones && dv.stones.a > 0) || dv.made), stonesOn = !!(dv.stones && dv.stones.a > 0);
    for (let i = 0; i < R.runLane.length; i++) {
      // (D88) PLAN and APPLY as strong as CONFIRM: 0.6 in a Spacelift step, full at their stage
      let a = v.runStage === i + 1 ? 0.95 : v.stepZone === "spacelift" ? 0.6 : 0.2;
      if (i === 1 && (v.runStage < 1 || deepOn)) a = 0; // CONFIRM only once a run is on its way
      if (i === 2 && stonesOn) a = 0;
      R.runLane[i].material.opacity = a;
      R.runLane[i].visible = a > 0.003;
    }
    // (D70 stage two) the districts' pieces fade with their ground; the confirm gate is shut and
    // amber while a run waits to be confirmed, swings open and turns mint once it is
    // (D86) the state is the subject: an Azure step, a run applying, a write landing, or the
    // record card's label shown. Azure's pieces are full then, 0.6 in a Databricks step; the glow
    // under the tray is bright only then
    const lc = v.labels.card, stateSubj = v.stepZone === "azure" || v.runStage === 3 || v.card.write > 0 || (lc != null && lc !== false && lc !== 0);
    // (D88) the vault's lip lights cyan with the state the subject; its rows follow the warehouses
    if (R.vaultLip) {
      const k = stateSubj ? 1 : 0;
      if (k !== R.vaultLip.k) {
        R.vaultLip.k = k;
        R.vaultLip.mat.color.copy(k ? R.vaultLip.LIT : R.vaultLip.REST);
        R.vaultLip.mat.userData.baseOpacity = k ? 0.7 : 0.95;
        if (R.district.azure) R.district.azure.a = -1;
      }
    }
    for (const row of R.vaultRows || []) {
      const u = v.units[row.id] || {}, k = Math.round(U.clamp01(u.exist == null ? 1 : u.exist) * 50) / 50;
      if (k !== row.k) {
        row.k = k;
        row.g.visible = k > 0.02;
        row.strip.scale.x = Math.max(0.001, k);
      }
    }
    if (R.trayGlow) {
      const k = stateSubj ? 0.3 : 0.08;
      if (k !== R.trayGlow.k) {
        R.trayGlow.k = k;
        R.trayGlow.mat.userData.baseOpacity = k;
        if (R.district.azure) R.district.azure.a = -1;
      }
    }
    for (const id in R.district || {}) {
      const dd = R.district[id];
      const own = id === v.stepZone || (id === "azure" && stateSubj);
      let a = (v.floorNames ? Math.max(0.4, v.floorNames[id] || 0) : own ? 1 : id === "azure" && v.stepZone === "databricks" ? 0.6 : v.stepZone ? 0.22 : 0.6) * (LL[id] ? LL[id].body : 1);
      if (v.districtA && v.districtA[id] != null) a = Math.max(a, v.districtA[id] * (LL[id] ? LL[id].body : 1));
      dd.cur = a;
      if (a !== dd.a) {
        dd.a = a;
        kit.fade(dd.g, a);
      }
    }
    // (D76) each district's neon: full where the step is, held back a little elsewhere
    for (const id in R.neon || {}) {
      const nn = R.neon[id], dl = v.districtA && v.districtA[id] != null ? v.districtA[id] : 0;
      const a = id === "road" ? 1 : Math.max(dl, v.floorNames ? 1 : id === v.stepZone || (id === "azure" && v.stepZone === "databricks") ? 1 : v.stepZone ? 0.45 : 0.8) * (LL[id] ? LL[id].neon : 1);
      if (a !== nn.a) {
        nn.a = a;
        kit.fade(nn.g, a);
      }
    }
    // (D86) the lake's light on the water: a slow shimmer, stopped in the night mood, held for a
    // still picture
    if (R.lake && R.district.databricks) {
      const night = Deck.world && Deck.world.moodMix ? Deck.world.moodMix("night") : 0, still = !!(s.reduced || (Deck.state && Deck.state.still));
      const b = (0.22 + (still ? 0 : 0.06 * Math.sin(s.t / 1.6))) * (1 - 0.6 * night), m = R.lake.mat;
      m.userData.baseOpacity = b;
      m.opacity = b * R.district.databricks.cur;
    }
    for (const id in R.terraces || {}) {
      const tt = R.terraces[id], dimmed = v.subject && !v.subject.set.has("stack." + id);
      const dl = v.districtA && v.districtA.spacelift != null ? v.districtA.spacelift : 0;
      const a = Math.max(dl, v.stepZone === "spacelift" || v.floorNames ? 1 : v.stepZone ? 0.5 : 0.8) * (dimmed ? 0.45 : 1) * LL.spacelift.body;
      if (a !== tt.a) {
        tt.a = a;
        kit.fade(tt.g, a);
      }
      // (D85) a pile a run reaches lights its terrace's upper edge
      const te = tt.topEdge, sk = Math.round(U.clamp01(stackK[id] || 0) * 50) / 50;
      if (te && sk !== te.k) {
        te.k = sk;
        te.mat.color.copy(te.base).lerp(te.white, 0.5 * sk);
      }
    }
    if (R.runDots) {
      const upto = v.runStage === 1 ? 4 : v.runStage === 2 ? 5 : v.runStage === 3 ? 8 : 0;
      if (upto !== R.runDotsUp) {
        R.runDotsUp = upto;
        R.runDots.forEach((d, i) => {
          const on = i < upto;
          d.mat.color.set(!on ? FLOOR_INK_SL : i === 4 && v.runStage === 2 ? "#f0b429" : i >= 5 ? "#33ffd9" : "#ffffff");
          d.mat.userData.baseOpacity = on ? 1 : 0.35;
          if (d.glow) {
            d.glow.color.copy(d.mat.color);
            d.glow.userData.baseOpacity = on ? 0.55 : 0.18;
          }
        });
        if (R.district.spacelift) R.district.spacelift.a = -1; // (its fade is set again next frame, with the new opacities)
      }
    }
    if (R.lock) R.lock.mat.color.copy(v.runStage === 3 ? R.lock.ON : R.lock.OFF);
    if (R.lock && R.lock.halo) R.lock.halo.visible = v.runStage === 3; // (D86) the lamp's halo, only while locked
    // (D75) the route's gates and the "here" ring: the ring glides to the step's district; a gate
    // is bright once the story is past it; a step with no district keeps the last place, dim
    if (R.route) {
      const RT = R.route, zn = v.stepZone, at = zn ? RT.order[zn] : -1;
      if (zn && RT.zoneAt[zn] != null) RT.x += (RT.zoneAt[zn] - RT.x) * 0.08;
      RT.here.position.x = RT.x;
      RT.here.material.opacity = zn ? 0.9 : 0.25;
      RT.here.scale.setScalar(1 + 0.08 * Math.sin(performance.now() / 500));
      RT.gates.forEach((gt, k) => gt.mat.color.copy(at > k ? gt.ON : gt.OFF));
    }
    // (D85) the teammate's Confirm: k eases to 1 once the run is confirmed (o.runStage(3)) and
    // back to 0 otherwise (a still picture: at once). The pulse runs from the teammate's monitor to
    // the plaza's pad and up to the gate's lock (k 0 to 0.6); the gate swings open after it
    // (0.55 to 1). Until then the run waits: the WAIT stretch, the plaza and the gate amber
    const CF = R.confirm, stillPic = !!(Deck.state && (Deck.state.still || Deck.state.reduced));
    if (CF) {
      const want = v.runStage === 3 ? 1 : 0;
      if (v.confirmK != null && v.runStage === 3) CF.k = v.confirmK;
      else CF.k = stillPic ? want : Math.abs(want - CF.k) < 0.002 ? want : CF.k + (want - CF.k) * 0.04;
    }
    const ck = CF ? CF.k : 0, waiting = v.runStage === 2 || (v.runStage === 3 && ck < 0.55), passed = v.runStage === 3 && ck >= 0.55;
    const ghostOn = v.ghost > 0 && v.ghost < 1;
    if (R.gate) {
      const G = R.gate;
      G.k = U.seq(ck, 0.55, 1);
      G.pivot.rotation.z = G.k * 1.25;
      G.mat.color.copy(passed ? G.OPEN : waiting ? G.WAIT : G.REST);
      G.lock.color.copy(passed ? G.OPEN : waiting ? G.WAIT : G.LOCK);
      // (merge.1's ghost run comes in across the right lane; deep.5's stones stand on it)
      G.g.visible = !ghostOn && !stonesOn;
    }
    const DA = R.district && R.district.spacelift && R.district.spacelift.cur != null ? R.district.spacelift.cur : 1;
    if (R.runDots) {
      // the pad where the run is now breathes; the pads past the gate rest while the stones show
      const cur = v.runStage === 1 ? 3 : v.runStage === 2 ? 4 : v.runStage === 3 ? 6 : -1, tt = s.reduced ? 0 : s.t;
      R.runDots.forEach((d, i) => {
        d.m.scale.setScalar(i === cur ? 1 + 0.06 * Math.sin(tt * 4) : 1);
        d.m.visible = !(stonesOn && i >= 5);
      });
    }
    if (R.circuit) {
      // the circuit's four stretches by the run's stage: at rest all quiet; planning lights the
      // stretch before the gate (its dashes breathing); waiting turns the stretch to the gate amber;
      // once confirmed the lane past the gate is mint
      const CI = R.circuit, st = v.runStage, tt = s.reduced ? 0 : s.t;
      const tone = (o, mult, col, dashMul) => {
        o.edge.opacity = o.base.edge * mult * DA;
        o.core.opacity = o.base.core * mult * DA;
        o.dash.opacity = o.base.dash * mult * DA * (dashMul == null ? 1 : dashMul);
        if (o.glow) o.glow.opacity = o.base.glow * mult * DA;
        o.edge.color.copy(col === "amber" ? CI.AMBER : col === "mint" ? CI.MINT : o.col.edge);
        if (o.glow) o.glow.color.copy(col === "amber" ? CI.AMBER : col === "mint" ? CI.MINT : o.col.glow);
        o.dash.color.copy(col === "mint" ? CI.MINT_DASH : o.col.dash);
        o.core.color.copy(col === "mint" ? CI.MINT_CORE : o.col.core);
      };
      tone(CI.back, st === 3 ? 1 : 0.7, null);
      tone(CI.before, st >= 1 ? 1 : 0.6, null, st === 1 ? 0.8 + 0.2 * Math.sin(tt * 4) : 1);
      tone(CI.wait, st >= 2 ? 1 : 0.6, waiting && st >= 2 ? "amber" : null);
      tone(CI.after, passed ? 1 : 0.6, passed ? "mint" : null);
      CI.chev.opacity = (st === 1 ? 1 : 0.6) * DA;
    }
    if (R.plaza) {
      // the plaza: Spacelift's ink at rest, amber while a run waits, its pad mint once confirmed
      const PZ = R.plaza, tone = waiting && v.runStage >= 2 ? "wait" : passed ? "done" : "rest";
      PZ.g.visible = !deepOn;
      if (tone !== PZ.tone) {
        PZ.tone = tone;
        const amb = tone === "wait";
        for (const [m, rest, wait] of [[PZ.floor, "#b79cff", "#f0a62a"], [PZ.edgeGlow, "#b79cff", "#f0a62a"], [PZ.lampGlow, "#b79cff", "#f0a62a"], [PZ.post, "#5d25e3", "#dd9508"], [PZ.bulb, "#b79cff", "#f7c261"], [PZ.edge, "#b79cff", "#f0a62a"], [PZ.outline, "#7862f7", "#dd9508"], [PZ.ringMat, "#b79cff", "#f0a62a"]])
          m.color.set(amb ? wait : rest);
        PZ.rim.color.set(amb ? "#f0a62a" : tone === "done" ? "#33ffd9" : "#b79cff");
        PZ.inner.color.set(amb ? "#f7c261" : tone === "done" ? "#33ffd9" : "#b79cff");
      }
      const tt = s.reduced ? 0 : s.t, lamp = tone === "wait" ? 1 : tone === "done" ? 0.5 : 0.35;
      PZ.lampGlow.opacity = 0.25 * lamp * DA;
      PZ.floor.opacity = 0.12 * lamp * DA;
      PZ.edgeGlow.opacity = 0.3 * lamp * DA;
      PZ.bulb.opacity = (tone === "wait" ? 0.85 + 0.15 * Math.sin(tt * 3) : lamp) * DA;
      if (tone === "wait") PZ.ring.rotation.y = tt * 0.6;
    }
    if (CF) {
      // the line: only while a run waits or is being confirmed, never in a step of Go deeper's or
      // merge.1's ghost run
      const on = v.runStage >= 2 && v.runMate !== false && !deepOn && !ghostOn;
      let pulseAt = null;
      if (on) {
        const mateSeen = v.mate.a > 0.5, done = ck >= 0.6;
        const col = done ? "#33ffd9" : "#f0b429", al = done ? 0.6 : mateSeen ? 0.9 : 0.5, th = phone ? 0.06 : 0.03;
        ch.link(CF.line, 1, { alpha: al, thickness: th, dash: true, color: col });
        ch.link(CF.reach, 1, { alpha: al, thickness: th * 0.8, dash: true, color: col, arc: 0.45 });
        if (ck > 0.02 && ck < 0.6) {
          const u = ck / 0.6;
          pulseAt = u < 0.8 ? ch.linkAt(CF.line, U.inOut(u / 0.8), { thickness: th, dash: true }) : ch.linkAt(CF.reach, 1 - U.inOut((u - 0.8) / 0.2), { thickness: th * 0.8, dash: true, arc: 0.45 });
        }
      }
      CF.pulse.visible = !!pulseAt;
      if (pulseAt) CF.pulse.position.set(pulseAt[0], pulseAt[1] + 0.04, pulseAt[2]);
    }
    // (Version 7) merge.1's ghost run: the dashed line from the teammate's monitor, its pulse, then
    // your waiting dot carried from `main` into the pile, unread; all fade, your dot is back
    const gk = v.ghost, gl = R.labels.ghost;
    let ghostA = 0;
    if (gk > 0 && gk < 1) {
      ghostA = U.seq(gk, 0, 0.1) * (1 - U.seq(gk, 0.8, 0.97));
      // (review S9) a phone draws it thick and near full strength, so the harm reads at 400px
      const gT = phone ? 0.1 : 0.032;
      ch.link(GHOST.line, 1, { alpha: (phone ? 0.95 : 0.85) * ghostA, thickness: gT, dash: true, color: phone ? "boneLight" : "muted", arrow: true });
      const pk = U.seq(gk, 0.06, 0.36), dk = U.seq(gk, 0.36, 0.76);
      if (pk > 0 && pk < 1) ch.ride(GHOST.line, pk, "read", { thickness: gT, color: "muted" });
      // (Version 8) your code card rides instead of the dot when the step draws it (o.ghostRun(k, { card: true }))
      if (!v.ghostCard && dk > 0 && dk < 1) ch.ride(GHOST.carry, dk, "typed", { thickness: 0.034, arc: LINKS.arc["code.service"] });
      // your dot waits on `main` before it is carried off, and is back on it at the end
      const restA = gk < 0.36 ? 1 : U.seq(gk, 0.84, 0.97);
      if (!v.ghostCard && restA > 0.02) ch.rest("main.code", "typed", { alpha: restA });
      // its label rides the pulse, then your dot
      const at = pk < 1 ? ch.linkAt(GHOST.line, Math.max(0.15, pk), { thickness: gT, dash: true }) : ch.linkAt(GHOST.carry, Math.min(0.85, Math.max(0.1, dk)), { thickness: 0.034, arc: LINKS.arc["code.service"] });
      gl.at(at[0], at[1] + 0.15, at[2]);
    }

    // the warehouses, their names and their counters
    for (const id of ["shared", "analytics", "spare"]) {
      const keys = Object.assign({ t: s.t, reduced: s.reduced }, v.units[id]);
      if (v.subject && !v.subject.set.has("unit." + id)) keys.a = (keys.a == null ? 1 : keys.a) * v.subject.dim;
      const cc = v.cost[id];
      if (cc) {
        const r = cc.rec;
        // (on a phone the counter stands over the creature's head for the whole step it is on this
        // unit, even once it has gone: nothing moves inside a step)
        Object.assign(keys, { costShow: cc.show, cost: r.cost || 0, costWaste: r.waste || 0, costLine: r.line || null, costSay: cc.say || "", costHigh: v.creature.at === id ? 1 : 0 });
      } else keys.costShow = 0;
      R.units[id].set(keys);
      // (D86) the pad's lava comes with the warehouse: from its exist and a (and the subject's dim);
      // its glow halves in the night mood
      const pad = R.pads && R.pads[id];
      if (pad) {
        const night = Deck.world && Deck.world.moodMix ? Deck.world.moodMix("night") : 0;
        const DD = R.district.databricks, k = Math.round(U.clamp01((keys.exist == null ? 1 : keys.exist) * (keys.a == null ? 1 : keys.a)) * (DD && DD.cur != null ? DD.cur : 1) * 50) / 50;
        const gk = Math.round(0.16 * (1 - 0.5 * night) * 100) / 100;
        if (k !== pad.a || gk !== pad.gk) {
          pad.a = k;
          pad.gk = gk;
          pad.glow.userData.baseOpacity = gk;
          kit.fade(pad.g, k);
        }
      }
      const n = v.names[id], lab = R.names[id];
      if (n == null || n === false) lab.set(0);
      else {
        // a full text (with " · ", a dev- name, or several words) is shown as it is; one word
        // ("Running", "planned") follows the base name
        if (typeof n === "string" && (/ · /.test(n) || /^dev-/.test(n) || / /.test(n))) lab.word(null).text(n);
        else lab.text(lab._base).word(typeof n === "string" ? n : null);
        lab.set(1);
      }
    }

    // (Version 8) the pieces that teach, and the subject's dimming
    drawPieces(s, R, v, phone);
    // (Version 12) Go deeper's pieces
    drawDeep(s, R, v, phone);

    // the state files
    const cd = v.card;
    R.card.row(0).set(cd.rows[0]);
    R.card.row(1).set(cd.rows[1]);
    R.card.lock(0).write(cd.write).version(0);
    kit.fade(R.card2.group, 0.45 * cd.other);

    // the creature
    const cr = v.creature;
    if (cr.at && cr.a > 0) {
      let at = cr.at;
      if (typeof at === "string") {
        const rm = /^repo\.(.+)$/.exec(at);
        if (R.units[at]) at = R.units[at].at("corner");
        else if (rm && L.repos[rm[1]]) {
          // on top of a repo's pile of files, at its left end (end.1)
          const rr = L.repos[rm[1]];
          at = [rr.at[0] - rr.w / 2 + 0.3, rr.top[1], rr.at[2]];
        } else if (at === "main.code") {
          // on the page, on the runbook repo's main, at the left of your resting dot (merge.0, merge.1)
          const m = R.pts.mainCode;
          at = [m[0] - 0.75, m[1], m[2]];
        } else throw new Error('05-place.js: o.creature.on("' + at + '"): a unit (shared, analytics, spare), "repo.code", "repo.config", "main.code" or [x, y, z]');
      }
      R.creature.sitOn(at);
    }
    R.creature.set(cr.at ? cr.a : 0).leave(cr.leave, cr.dir > 0 ? 1 : phone ? 1 : -1).enter(cr.enter, cr.from);
    // (D82) the encounter's mist: dark, with the mistake's red at its rim, clear round the creature
    mist(R, v.encounter || 0, !!(cr.at && cr.a > 0));

    // the provider's plug, the stand-in and its ticks, the repos' names, the workspace's other parts
    const dimOf = (key) => (v.subject && !v.subject.set.has(key) ? v.subject.dim : 1);
    R.plug.set(v.plug.a * dimOf("plug")).light(v.plug.light);
{
      // (D117) where the stand-in stands this frame; its label and its ticks stand with it
      const spot = v.mock.at === "module" ? "module" : "page";
      if (spot !== R.mockSpot) {
        const m = R.mockSpots[spot];
        R.mockSpot = spot;
        R.mock.group.position.set(m[0], m[1], m[2]);
        R.labels.mock.at(m[0], L.zones.github.top, m[2] + 0.55);
        R.ticks.at(m[0], m[1] + 0.9, m[2]);
      }
      if (R.moduleTag && v.moduleVer !== R.moduleVer) {
        R.moduleVer = v.moduleVer;
        R.moduleTag.set(v.moduleVer);
        const lm = R.labels.module, chip = lm.el.querySelector(":scope > .rchip");
        lm._chip = "HCL · " + v.moduleVer;
        if (chip) chip.textContent = lm._chip;
        lm._dirty = true;
      }
    }
    R.mock.set(v.mock.a * dimOf("mock")).light(v.mock.light);
    const tn = Math.floor(v.ticks + 1e-6), tw = v.tickWords || null;
    if (tn !== R.ticks._n || (tw ? tw.join("|") : "") !== R.ticks._w) {
      R.ticks._n = tn;
      R.ticks._w = tw ? tw.join("|") : "";
      const tick = '<svg width="20" height="20" viewBox="0 0 22 22" aria-hidden="true" style="margin:0 2px"><circle cx="11" cy="11" r="10" fill="#10261f" stroke="#7fd6b0" stroke-width="1.6"/><path d="M6.5 11.3l3 3 6-6.4" fill="none" stroke="#7fd6b0" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      R.ticks.el.innerHTML = tw
        ? '<span style="display:grid;gap:3px;justify-items:start">' + tw.slice(0, tn).map((w) => '<span style="display:flex;align-items:center;gap:5px;font:600 14px/1.2 var(--mono);color:#cfeee0;white-space:nowrap">' + tick + w.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]) + "</span>").join("") + "</span>"
        : new Array(tn + 1).join(tick);
      R.ticks._dirty = true;
    }
    R.ticks.set(tn > 0 && v.mock.a > 0.5 ? 1 : 0);
    // (Version 7) the small pull requests: landing on the branch line; merged, sliding onto `main`
    // and fading into it; closed, greying and fading where they stand
    for (const id in R.prs) {
      const pr = R.prs[id], d = v.prs[id];
      if (!d || d.k <= 0) {
        pr.set(0);
        continue;
      }
      const at = R.prAt[id], land = U.out(d.k);
      let x = at.branch[0], z = at.branch[2], y = at.branch[1] + 0.9 * (1 - land), a = U.seq(d.k, 0, 0.35), grey = 0;
      if (d.state === "merged") {
        const m = U.inOut(U.seq(d.k2, 0, 0.75));
        x += (at.main[0] - at.branch[0]) * m;
        z += (at.main[2] - at.branch[2]) * m;
        a *= 1 - U.seq(d.k2, 0.7, 1);
      } else if (d.state === "closed") {
        grey = U.seq(d.k2, 0, 0.45);
        a *= 1 - U.seq(d.k2, 0.45, 1);
        y -= 0.08 * U.seq(d.k2, 0.45, 1);
      }
      pr.group.position.set(x, y, z);
      pr.set(a).grey(grey);
    }
    // the dial's sweep, held at the front
    if (Deck.world) Deck.world.sweepHold = v.sweep;

    // (repo looks) a repo's nameplate shows wherever the repo is in the picture and big enough to
    // read, unless the step says otherwise (a number: that alpha, 0 hidden; a string: those words)
    autoPlates(R, v, phone);
    // the place's labels, and the settings tag
    for (const key in R.labels) {
      if (key === "settings") continue;
      const val = v.labels[key], lab = R.labels[key];
      // a nameplate said with a number: its name, and on a wide screen what the repo holds
      const LK = lab._repo ? LOOK[lab._repo] : null;
      const base = LK && key !== "codeFront" ? LK.name + " · " + (phone ? LK.chip : LK.sub) : lab._base;
      // (a phone: a nameplate's long default words, "config repo · what each environment has", become
      // the name and its language, "config repo · YAML"; a step's own words, "runbook repo · your
      // branch", stay, with the chip)
      const short = typeof val === "string" && phone && LK && key !== "codeFront" && val === LK.name + " · " + LK.sub ? base : val;
      // (V9 final, art MUST-FIX 9) a phone has one form for every label with a language: the words, " · ",
      // the language as text ("your entry · YAML", "runbook repo · your branch · HCL"); never a chip box
      // (the entry drawn as a request's body, Go deeper's form card, is JSON: no YAML on it)
      const noLang = key === "entry" && !!(v.entry && v.entry.blueBar != null);
      const withLang = (t) => (phone && !noLang && lab._chip && typeof t === "string" && t && !t.endsWith(" · " + lab._chip) ? t + " · " + lab._chip : t);
      if (typeof val === "string") lab.text(withLang(short)).set(1);
      else lab.text(withLang(base)).set(val || 0);
      if (lab._chip && !lab.el.querySelector(":scope > .rchip")) {
        const chip = document.createElement("span");
        chip.className = "rchip";
        chip.textContent = lab._chip;
        lab.el.insertBefore(chip, lab.el.querySelector(":scope > .l2d-x"));
        lab._dirty = true;
      }
      // (a label whose words already end in its language, "config repo · YAML", draws no chip)
      if (lab._chip) {
        const want = noLang || String(lab._text || "").endsWith(" · " + lab._chip) ? "none" : "";
        const chip = lab.el.querySelector(":scope > .rchip");
        if (chip && chip.style.display !== want) {
          chip.style.display = want;
          lab._dirty = true;
        }
      }
    }
    // (Version 7) the ghost run's label rides with it unless the step hides it; the pull request's
    // and the creature's show only while their thing does (they are pinned to it)
    if (ghostA > 0) gl.set(ghostA * (v.labels.ghost == null ? 1 : typeof v.labels.ghost === "string" ? 1 : v.labels.ghost));
    else gl.set(0);
    const tag = R.labels.settings;
    if (v.settings) {
      const k = v.settings.words + "|" + v.settings.typed;
      if (tag._key !== k) {
        tag._key = k;
        const w = String(v.settings.words), i = v.settings.typed ? w.lastIndexOf(v.settings.typed) : -1;
        const esc = Deck.esc; // 00-core.js: & < > and "
        tag.el.innerHTML = "settings: " + (i < 0 ? esc(w) : esc(w.slice(0, i)) + '<span class="lt-typed">' + esc(v.settings.typed) + "</span>" + esc(w.slice(i + v.settings.typed.length)));
        tag._dirty = true;
      }
      tag.set(v.settings.a);
    } else tag.set(0);

    // (D87) the call-out cards
    drawCallouts(R, v, phone);

    // the screen, and whose it is
    const sp = v.screen;
    R.screen.show(sp.spec).strip(sp.strip).set(sp.spec && !looking ? 1 : 0);
    const seatOf = (who) => R.seats[who + "." + (v.desks || "github")];
    const over = (pts) => [[pts[0] - 0.7, pts[1], pts[2]], [pts[0] + 0.7, pts[1], pts[2]]];
    // whose screen: a person's monitor only while that person is in the picture (a phone shows one
    // person at most: a call-out to a monitor that is not drawn ran down the picture to nothing)
    const seen = (who) => !!v.desks && (who === "dev" ? v.dev.a > 0.5 : v.mate.a > 0.5) && (!phone || v.phoneWho === who);
    if ((sp.from === "dev" || sp.from === "mate") && !seen(sp.from)) R.screen.from(null);
    else if (sp.from === "dev" || sp.from === "mate") {
      const d = seatOf(sp.from).desk;
      R.screen.from(d.monitor, d.edge);
    } else if (R.units[sp.from]) R.screen.from(over(R.units[sp.from].at("top")), R.group);
    else if (sp.from === "card") {
      const t = R.card.at("top");
      R.screen.from([[t[0] - 0.5, t[1], t[2]], [t[0] + 0.5, t[1], t[2]]], R.group);
    } else if (L.stacks[sp.from]) R.screen.from(over(L.stacks[sp.from].top), R.group);
    // (D65) a panel joined to what it describes: a repo ("repo.config", "repo.code"), the provider's plug
    else if (sp.from === "plug" && R.plugAt) R.screen.from(over(R.plugAt), R.group);
    else if (typeof sp.from === "string" && sp.from.indexOf("repo.") === 0 && L.repos[sp.from.slice(5)]) R.screen.from(over(L.repos[sp.from.slice(5)].top), R.group);
    else R.screen.from(null);
    // a question on a phone: no call-out (its lines would cross the choices and the "why")
    if (phone && askStep(s)) R.screen.from(null);
    if (sp.ptr) R.screen.pointer(sp.ptr[0], sp.ptr[1], sp.ptr[2], sp.ptr[3]);
    else R.screen.pointer(null);
  }

  // ------------------------------------------------------------------------------------------
  // (Version 8) drawPieces: the tile, the card, the pins, the name tag, the faces, the rings
  // ------------------------------------------------------------------------------------------
  // (repo looks) autoPlates: the nameplates no step named, for the repos the camera shows whole
  // enough and big enough (its top in the picture, at least 7% of the picture's height)
  const PV = {};
  // the zone the step is in (its own `zone`, else its scene's): "github", "spacelift", ... or false
  const stepZone = () => {
    try {
      const cur = Deck.current && Deck.current(), b = Deck.state ? Deck.state.beat : 0;
      const beat = cur && cur.beats && cur.beats[b];
      return beat && beat.zone !== undefined ? beat.zone : cur ? cur.zone : null;
    } catch (e) {
      return null;
    }
  };
  // (D87) the call-out cards: those the step asks for (two at most on a phone), or, while the viewer
  // looks around a district (Deck.state.looking), that district's. Each takes the place of its
  // thing's own label (that label rests while the card shows).
  // (D88) a card may carry its own words for the look ({ key, words }): the provider's stands to the
  // left of the bridge on a wide screen, clear of dev-shared's card and body
  const LOOK_CARDS = {
    spacelift: { wide: ["admin", "foundation", "service", "gate"], phone: ["service", "gate"] },
    databricks: { wide: ["unit.shared", "unit.analytics", { key: "provider", words: { dx: -1, offset: [-30, 36] } }], phone: ["unit.analytics", "provider"] },
    azure: { wide: ["state"], phone: ["state"] },
    github: { wide: [], phone: [] },
  };
  function drawCallouts(R, v, phone) {
    let want = v.callouts;
    const looking = Deck.state && Deck.state.looking;
    if (looking && LOOK_CARDS[looking]) {
      want = LOOK_CARDS[looking][phone ? "phone" : "wide"]
        .map((e) => (typeof e === "string" ? { key: e, words: null } : e))
        .filter((e) => !R.callouts[e.key].def.unit || ((v.units[R.callouts[e.key].def.unit] || {}).exist || 0) > 0.5)
        .map((e) => ({ key: e.key, a: 1, words: e.words || (v.callouts.find((c) => c.key === e.key) || {}).words || null }));
    }
    const on = {};
    let n = 0;
    for (const c of want) {
      if (!(c.a > 0) || (phone && n >= 2)) continue;
      n++;
      on[c.key] = c;
    }
    const esc = Deck.esc;
    for (const key in R.callouts) {
      const C = R.callouts[key], c = on[key], L2 = C.L;
      if (!c) {
        L2.set(0);
        continue;
      }
      const d = C.def, w = c.words;
      const nameL = d.unit ? R.names[d.unit] : null;
      // (D88) a step may stand the card at another thing's label (words.at: a label's key, as the
      // provider at the plug in job.3), on the other side (words.dx: 1 right, -1 left), below its
      // point (words.below) or further off (words.offset: [x, y] px); otherwise the card's own place
      const wo = w && !Array.isArray(w) ? w : {};
      const atKey = wo.at && R.labels[wo.at] ? wo.at : "", dx = wo.dx || d.dx;
      const offK = atKey + "|" + dx + "|" + (wo.below ? "b" : "") + "|" + (wo.offset ? wo.offset.join(",") : "");
      if (offK !== C.offK) {
        C.offK = offK;
        const pt = atKey ? R.labels[atKey].anchor.position.toArray() : d.at();
        L2.at(pt[0], pt[1], pt[2]);
        L2.tx = dx < 0 ? -100 : 0;
        L2.ty = wo.below ? 0 : -100; // words.below: the card hangs below its point
        L2.off = wo.offset ? wo.offset.slice() : [dx * (phone ? 22 : 36), phone ? -26 : -34];
        L2._dirty = true;
      }
      // a warehouse's card is headed by what its name label says now ("dev-data-science · Running")
      const title = (w && !Array.isArray(w) && w.title) || d.title || (nameL ? String(nameL._text || "") : key);
      const tag = w && !Array.isArray(w) && w.tag ? String(w.tag) : "";
      // (a phone: one line, so it finds room: the words' own `phone` line, else the first)
      const all = Array.isArray(w) ? w : w && w.lines ? w.lines : d.lines;
      const lines = phone ? (w && !Array.isArray(w) && w.phone ? [].concat(w.phone) : all).slice(0, 1) : all.slice(0, 2);
      const k = title + "\u0001" + tag + "\u0001" + lines.join("\u0001");
      if (k !== C.k) {
        C.k = k;
        C.L._title = title;
        const rich = (t) => (Deck.rich ? Deck.rich(t) : esc(t));
        L2.el.innerHTML = '<span class="co-h"><b>' + rich(title) + "</b>" + (tag ? '<i class="co-tag">' + esc(tag) + "</i>" : "") + "</span>" + lines.map((t) => '<span class="co-l">' + rich(t) + "</span>").join("");
        L2._text = k;
        L2._dirty = true;
        // a ⊕ given to the card keeps its glyph after the words (kit.label2d's explore)
        if (L2._x) {
          const g = document.createElement("i");
          g.className = "l2d-x";
          g.setAttribute("aria-hidden", "true");
          g.textContent = "\u2295";
          L2.el.appendChild(g);
        }
      }
      // a warehouse's card comes and goes with the warehouse (and the subject's dimming)
      const ex = d.unit ? (v.units[d.unit].exist == null ? 1 : v.units[d.unit].exist) * (v.units[d.unit].a == null ? 1 : v.units[d.unit].a) : 1;
      const a = Math.max(0, Math.min(1, c.a * ex));
      L2.set(a);
      // the thing's own label rests while its card shows (and is back if the layout found the card
      // no room: a phone never loses the thing's name)
      const rest = L2._hid ? 1 : 1 - a;
      for (const h of d.hides || []) if (R.labels[h]) R.labels[h].set(R.labels[h].alpha * rest);
      if (nameL) nameL.set(nameL.alpha * rest);
    }
  }

  function autoPlates(R, v, phone) {
    const cam = Deck.world && Deck.world.camera;
    if (!cam) return;
    // (not while GitHub's ground is dark: a step about another zone, the mission's opening picture;
    // nor in a step whose zone is not GitHub's: there the repos are context, and a nameplate beside
    // the caption read as its last words, job.11)
    if (R.P.github && R.P.github.focus && R.P.github.focus() < 0.25) return;
    if (stepZone() !== "github") return;
    const W = window.innerWidth, H = window.innerHeight;
    const V = PV.v || (PV.v = new THREE.Vector3());
    const px = (p) => {
      V.set(p[0], p[1], p[2]).project(cam);
      return V.z > 1 ? null : [(V.x * 0.5 + 0.5) * W, (-V.y * 0.5 + 0.5) * H];
    };
    for (const id of ["config", "code", "module", "admin"]) {
      const key = id === "admin" ? "wrapper" : id;
      if (v.labels[key] !== undefined || (id === "code" && v.labels.codeFront)) continue;
      const q = L.repos[id], top = px(q.top), foot = px(q.at);
      if (!top || !foot) continue;
      const tall = (foot[1] - top[1]) / H, m = 12;
      if (tall < 0.07 || top[0] < m || top[0] > W - m || top[1] < m || top[1] > H - m) continue;
      // a dimmed repo's nameplate is dimmer; the module repo's always quieter, and none while the
      // step dims it (its box, its amber and its version tag still say what it is)
      const dimmed = !!(v.subject && !v.subject.set.has("repo." + id));
      if ((id === "module" || id === "admin") && dimmed) continue;
      const d = dimmed ? Math.max(0.55, v.subject.dim) : 1;
      v.labels[key] = (id === "module" || id === "admin" ? 0.7 : 1) * d;
    }
  }
  const COL = {};
  const colOf = (c) => COL[c] || (COL[c] = new THREE.Color().set(Deck.kit ? Deck.kit.color(c) : c));
  function drawPieces(s, R, v, phone) {
    const kit = R.kit, X = R.v8, P = R.P;
    const COLtmp = new THREE.Color();
    const big = 1;
    // (repo looks) the three repos' piles and faces: lit with the page as the zone lights a pile
    // (its body, its edges), dimmed with their repo; the faces show a phone's two larger lines there
    const gf = P.github && P.github.focus ? P.github.focus() : 1;
    // (review M5) the runbook repo's face drops to a quarter while the code card stands in front of
    // it (code.rise, code.branch, code.main), so the picture never shows the same card twice
    const cardFront = v.code && v.code.a > 0 && typeof v.code.at === "string" && /^code\.(rise|branch|main|big)$/.test(v.code.at) ? v.code.a : 0;
    // (the same for the config repo's face while its entry stands in front of it at reading size)
    // (at reading size it stands for the sheet: the face goes; on the repo's own lines, a quarter
    // of it stays, path.2, path.4: its label never lies on the sheet's lines)
    const ea = v.entry && v.entry.a > 0 ? v.entry.at : null, eTo = ea && typeof ea === "object" ? ea.to || ea.from : ea;
    const tileFront = ea === "config.big" ? v.entry.a : 0;
    const tileNear = typeof eTo === "string" && /^config\.(rise|branch|main)$/.test(eTo) ? v.entry.a : 0;
    for (const id in X.repos) {
      // (job.1, job.13: the config repo's own pile steps back while its entry stands at reading size in
      // front of it: the entry is that repo's look, and a second apricot edge under it read as a second entry)
      const d = (v.subject && !v.subject.set.has("repo." + id) ? v.subject.dim : 1) * (id === "config" ? 1 - 0.8 * tileFront : 1);
      const q = X.repos[id], k = U.clamp01(v.light.repo[id] || 0), quiet = id === "module" || id === "admin";
      q.mat.color.copy(colOf("#1b1a27")).lerp(colOf(id === "module" ? "#221f1c" : "#262436"), gf);
      const see = d < 0.995;
      q.mat.opacity = d;
      q.mat.transparent = see;
      q.mat.depthWrite = !see;
      q.mat.userData.baseOpacity = d;
      // the rim in the repo's hue: a little stronger than the zone's bone edges; the module's quieter
      const ea = (quiet ? 0.6 : 1) * (0.42 + 0.3 * gf + 0.28 * k) * d;
      q.edges.material.opacity = ea;
      q.edges.visible = ea > 0.003;
      if (q.faceV) for (const fk in q.faceV) q.faceV[fk].visible = fk === (phone ? "phone" : "wide");
      kit.fade(q.face, (quiet ? 0.55 : 1) * (0.3 + 0.7 * gf) * d * (id === "code" ? 1 - (v.code && v.code.at === "code.big" ? 1 : 0.75) * cardFront : id === "config" ? 1 - 0.75 * tileNear : 1));
      // (D70) the repo's plot and hologram: clear where the step is in GitHub (or the map names the
      // grounds), faint elsewhere; the hologram steps aside while that repo's own card or entry stands
      // in front, and a phone shows none (the room is the docked screen's)
      const ho = X.holo && X.holo[id];
      if (ho) {
        const here = v.floorNames ? Math.max(0.5, v.floorNames.github || 0) : v.stepZone === "github" ? 1 : v.stepZone ? 0.12 : 0.6;
        kit.fade(ho.pad, (quiet ? 0.6 : 1) * (0.35 + 0.65 * gf) * here);
        const front = id === "code" ? cardFront : id === "config" ? Math.max(tileFront, tileNear) : 0;
        // (in a close step with its own subject the holograms stand in the way: they show on the wide
        // views, where no one thing is the subject, and on the map)
        const ha = phone || (v.subject && !v.floorNames) ? 0 : (quiet ? 0.7 : 1) * here * (1 - front);
        ho.g.visible = ha > 0.02;
        if (ho.g.visible) {
          kit.fade(ho.g, ha);
          ho.hg.position.y = ho.y0 + 0.035 * Math.sin(performance.now() / 900 + ho.ph);
        }
      }
    }
    // (D70) what each stack builds: clear where the step is in Spacelift (or the map names the
    // grounds), faint elsewhere; a phone shows none
    for (const id in X.builds || {}) {
      const b = X.builds[id];
      const here = v.floorNames ? Math.max(0.5, v.floorNames.spacelift || 0) : v.stepZone === "spacelift" ? 1 : v.stepZone ? 0.14 : 0.6;
      const ba = here; // (D76) a phone shows them too: they are what makes Spacelift's district read
      b.g.visible = ba > 0.02;
      if (b.g.visible) {
        kit.fade(b.g, ba);
        b.hg.position.y = b.y0 + 0.035 * Math.sin(performance.now() / 900 + b.ph);
        b.hg.rotation.y = performance.now() / 6000 + b.ph;
      }
    }
    // the tile (the config repo's look)
    const T = X.tile, e = v.entry;
    let tileAt = null;
    if (e && e.a > 0) {
      tileAt = placeOf(R, e.at);
      if (tileAt) {
        const bigT = typeof e.at === "string" && /\.big$/.test(e.at);
        T.g.position.set(tileAt[0], tileAt[1], tileAt[2]);
        T.g.scale.setScalar((e.s || 1) * (bigT ? (phone ? 0.92 : 1.3) : 0.85));
        T.g.rotation.y = faceCam(T.g);
        // at reading size its lines are words the labels keep clear of; smaller, texture
        T.g.userData.decor = !bigT;
        // (review S1) rows: how many of the tile's lines show (path.2: one per typed line)
        const n = e.bars == null ? 3 : e.bars, form = e.blueBar != null;
        for (let i = 0; i < 4; i++) T.bars[i].visible = form && i < n;
        const blue = e.blue === true ? 1 : e.blue === false ? 0 : U.clamp01(e.blue == null ? 1 : e.blue);
        for (let i = 1; i < 4; i++) T.bars[i].material.color.copy(colOf("bone")).lerp(colOf("accent"), i === 3 ? 1 : blue);
        // (Version 12, P15) the form card: a request's body, every bar bone but the one named blue
        if (form) for (let i = 0; i < 4; i++) T.bars[i].material.color.copy(colOf(i === e.blueBar ? "accent" : "bone"));
        // the entry's name line follows its name tag (the renamed entry: `data-science-team:`)
        const nt = v.nameTag;
        // (the tag may name the warehouse, `dev-data-science`: the entry's own name has no `dev-`)
        T.rows[0].set((nt && nt.a > 0 && nt.at === "tile" ? String(nt.words).replace(/^dev-/, "") : "data-science") + ":");
        const stray = e.stray == null ? -1 : U.clamp01(e.stray);
        for (let i = 0; i < 4; i++) {
          const r = T.rows[i];
          r.g.visible = !form && (i < n || (i === 3 && stray > 0));
          r.g.position.set(T.rowX, T.rowY[i], 0.009);
          r.g.rotation.z = 0;
          r.alpha(1);
          r.tint(i === 0 ? colOf("bone") : COLtmp.copy(colOf("bone")).lerp(colOf("accent"), i === 3 ? 1 : blue));
        }
        // (repo looks, job.1) a line the code has no option for: it slides in, its pin finds no
        // socket, it greys and drops below the entry, "refused" (D177: it read "ignored")
        // (it falls forward, clear of the entry and of what stands behind it, and stays readable:
        // muted, struck through; "refused" under its left end)
        T.strike.visible = false;
        T.slip.visible = false;
        T.rows[3].g.scale.setScalar(1);
        if (stray > 0) {
          const r = T.rows[3], slide = U.out(U.seq(stray, 0, 0.2)), grey = U.seq(stray, 0.55, 0.7), drop = U.inOut(U.seq(stray, 0.7, 0.9));
          const fy = T.rowY[3] - (phone ? 0.36 : 0.24) * drop, fz = 0.009 + 0.3 * drop;
          r.g.position.set(T.rowX - 0.6 * (1 - slide), fy, fz);
          r.g.rotation.z = -0.05 * drop;
          r.alpha(slide);
          // (V9: a lighter grey than `muted`, so the struck line still reads over the dim pile on a phone)
          r.tint(COLtmp.copy(colOf("accent")).lerp(colOf("#c4bfd2"), grey));
          T.strike.visible = grey > 0;
          T.strike.scale.x = Math.max(0.001, (r.w - 0.1) * grey);
          T.slip.visible = drop > 0;
          T.slip.scale.x = Math.max(0.001, r.w);
          T.slip.material.opacity = 0.92 * drop * e.a;
          // (a phone: it grows a little as it falls toward you, so its letters stay readable)
          r.g.scale.setScalar(1 + (phone ? 0.6 : 0.12) * drop);
          if (stray >= 0.72) {
            R.labels.ignored.at(T.rowX + 0.04, fy - 0.06, fz);
            v.labels.ignored = 1;
          }
        }
        kit.fade(T.g, e.a);
      } else kit.fade(T.g, 0);
    } else kit.fade(T.g, 0);
    if (e && e.a > 0 && tileAt && e.label) v.labels.entry = typeof e.label === "string" ? e.label : 1;
    // the code card (the runbook repo's look): the wide set of lines, or a phone's
    const K = X.card, c = v.code;
    let cardAt = null;
    const CV = K.v[phone ? "phone" : "wide"];
    K.sockets = CV.sockets;
    for (const vk in K.v) K.v[vk].g.visible = K.v[vk] === CV;
    if (c && c.a > 0) {
      cardAt = placeOf(R, c.at);
      if (cardAt) {
        const bigK = typeof c.at === "string" && /\.big$/.test(c.at);
        K.g.position.set(cardAt[0], cardAt[1], cardAt[2]);
        K.g.scale.setScalar((c.s || 1) * (bigK ? (phone ? 1.21 : 1.35) : phone ? 1.2 : 0.5));
        K.g.rotation.y = faceCam(K.g);
        K.g.userData.decor = !bigK;
        const V = CV.V;
        if (CV.head) CV.head.tint(colOf("muted"));
        for (const name in CV.sockets) {
          const so = CV.sockets[name], st = c.sockets ? c.sockets[name] : null, lit = U.clamp01((c.lit && c.lit[name]) || 0);
          const on = st === 1 || st === true, br = st === "branch", has = on || br || st === 0;
          so.back.visible = has;
          so.solid.visible = on;
          so.empty.visible = st === 0;
          so.dashed.visible = br;
          so.word.g.visible = on || br;
          so.word.tint(colOf(br ? "accent" : "boneLight"));
          so.core.visible = false;
          // a lit option: one brief ring round its port
          so.flash.material.color.copy(colOf("track"));
          so.flash.visible = lit > 0 && lit < 1;
          so.flash.scale.setScalar(1 + 0.25 * lit);
          so.flash.material.opacity = Math.sin(Math.PI * lit) * c.a;
          // its line: the option's real line; before your option, the line that says 1
          const ln = CV.lines[name];
          if (name === "max_clusters") {
            ln.set(st === 0 ? V.fixed : on || br ? V.max_clusters : null).tint(colOf(br ? "accent" : "boneLight"));
            ln.note.g.visible = st === 0;
          } else ln.set(has ? V[name] : null).tint(colOf("boneLight"));
        }
        kit.fade(K.g, c.a);
        // the labels that hang on the card: its name over it; the third port's under it
        R.labels.codecard.at(0, V.H + 0.06, 0);
        R.labels.more.at(CV.px, 0, 0.02);
        R.labels.socket.at(CV.px, 0, 0.02);
      } else kit.fade(K.g, 0);
    } else kit.fade(K.g, 0);
    if (c && c.a > 0 && cardAt && c.label) v.labels.codecard = typeof c.label === "string" ? c.label : 1;
    // the pins: from the end of an entry's line on the tile to an option's port on the card
    X.pins.forEach((pn) => (pn.g.visible = false));
    v.pins.forEach((pin, i) => {
      const pn = X.pins[i];
      if (!pn || !tileAt || !cardAt || !(e.a > 0.05) || !(c.a > 0.05)) return;
      const bi = Math.max(1, Math.min(3, pin.bar)), ba = T.barAt[bi], so = K.sockets[pin.socket];
      if (!so) throw new Error('05-place.js: o.pin(bar, "' + pin.socket + '"): size, auto_stop_mins or max_clusters');
      const rr = T.rows[bi];
      const a0 = e.blueBar != null ? onFace(T.g, ba[1] + 0.08 + ba[0] / 2 + 0.02, T.H * ba[2], 0.01) : onFace(T.g, rr.g.position.x + rr.w + 0.06, rr.g.position.y, 0.01);
      const b0 = onFace(K.g, so.x, so.y, 0.02);
      // the far end: the socket; or (a miss) right up to the empty slot, a knock (the slot's ring
      // flashes: nothing there takes it), back a little, then sagging away
      // (V9 final, art MUST-FIX 6) a miss reaches the empty slot itself, knocks (a small bounce, the
      // slot's ring flashes), greys and fades where it is: it never falls through the slot's label
      let reach, sag = 0, alpha = 1, seat = 0, grey = 0;
      if (pin.miss) {
        const knock = U.seq(pin.k, 0.45, 0.6);
        reach = U.out(U.seq(pin.k, 0, 0.45)) - 0.08 * Math.sin(Math.PI * knock);
        grey = U.seq(pin.k, 0.5, 0.65);
        alpha = 1 - U.seq(pin.k, 0.65, 0.85);
        if (knock > 0 && knock < 1) {
          so.flash.visible = true;
          so.flash.scale.setScalar(1 + 0.3 * knock);
          so.flash.material.color.copy(colOf("boneLight"));
          so.flash.material.opacity = Math.sin(Math.PI * knock) * c.a;
        }
      } else {
        reach = U.out(U.seq(pin.k, 0, 0.8));
        seat = U.seq(pin.k, 0.8, 1);
      }
      if (reach <= 0.001 || alpha <= 0.01) return;
      pn.g.visible = true;
      const end = [U.lerp(a0[0], b0[0], reach), U.lerp(a0[1], b0[1], reach) - 0.45 * sag, U.lerp(a0[2], b0[2], reach)];
      const col = pin.miss ? COLtmp.copy(colOf("accent")).lerp(colOf("#c4bfd2"), grey) : seat > 0 ? colOf("track") : colOf("boneLight");
      pn.mat.color.copy(col);
      pn.mat.opacity = alpha;
      const th = (phone ? 0.028 : 0.026) * (T.g.scale.x / big);
      const n = pn.segs.length;
      for (let j = 0; j < n; j++) {
        const t0 = j / n, t1 = (j + (pin.miss ? 0.55 : 1.02)) / n;
        // a slight arc up between the two ends (it droops at the end when it sags)
        const pt = (t) => {
          const lift = 0.18 * Math.sin(Math.PI * t) * (1 - sag);
          return [U.lerp(a0[0], end[0], t), U.lerp(a0[1], end[1], t) + lift - 0.35 * sag * t * t, U.lerp(a0[2], end[2], t)];
        };
        const p0 = pt(t0), p1 = pt(Math.min(1, t1));
        const m = pn.segs[j];
        const dx = p1[0] - p0[0], dy = p1[1] - p0[1], dz = p1[2] - p0[2], len = Math.hypot(dx, dy, dz);
        m.position.set((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, (p0[2] + p1[2]) / 2);
        m.scale.set(Math.max(0.001, len), th, th);
        m.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), new THREE.Vector3(dx, dy, dz).normalize());
        m.visible = len > 1e-4;
      }
      const hp = pin.miss ? [end[0], end[1] - 0.35 * sag, end[2]] : end;
      pn.head.position.set(hp[0], hp[1], hp[2]);
      pn.head.scale.setScalar(phone ? 1.15 : 1);
      pn.tail.position.set(a0[0], a0[1], a0[2]);
      pn.tail.scale.setScalar(phone ? 1.1 : 1);
      // a seated pin lights its socket's core; the flash ring grows and fades
      if (seat > 0) {
        so.core.visible = true;
        so.flash.visible = seat < 1;
        so.flash.scale.setScalar(1 + 0.8 * seat);
        so.flash.material.opacity = 1 - seat;
        so.core.material.opacity = 0.3 * Math.min(1, seat * 2) * c.a;
      }
    });
    // a socket seated without a pin drawn (it stays lit once a pin has gone): sockets lit by c.lit >= 1 keep their core
    if (c && cardAt) for (const name in K.sockets) if (c.lit && c.lit[name] >= 1 && !(c.sockets && c.sockets[name] === "branch")) K.sockets[name].core.visible = true;
    // the name tag
    const nt = v.nameTag, tag = R.nameTag;
    if (nt && nt.a > 0) {
      let at = null;
      if (nt.at === "tile" && tileAt) at = onFace(T.g, 0, -0.02, 0.02);
      else if (typeof nt.at === "string" && R.units[nt.at]) at = R.units[nt.at].at("name");
      else if (Array.isArray(nt.at)) at = nt.at;
      if (at) {
        tag.at(at[0], at[1], at[2]).text("`" + nt.words + "`").set(nt.a);
        tag.el.classList.toggle("under", nt.at !== "tile");
      } else tag.set(0);
    } else tag.set(0);
    // the agree rings
    for (const id in X.agree) {
      const k = v.agree[id] || 0, m = X.agree[id];
      m.visible = k > 0 && k < 1;
      if (m.visible) {
        m.scale.setScalar(1 + 0.15 * k);
        m.material.opacity = Math.sin(Math.PI * k);
      }
    }
    // the still ring
    if (X.still) {
      X.still.visible = v.still > 0.01;
      X.still.material.opacity = 0.8 * v.still;
    }
    // the three regions
    for (const k in X.regions) {
      const a = v.regions[k] || 0, im = X.regions[k];
      im.visible = a > 0.01;
      im.material.opacity = 0.95 * a;
      const fill = im.userData.fill;
      if (fill) {
        fill.visible = a > 0.01;
        fill.material.opacity = 0.32 * a;
      }
      if (a > 0.01 && v.labels["region." + k] == null) v.labels["region." + k] = a;
    }
  }

  // ------------------------------------------------------------------------------------------
  // (Version 12) drawDeep: Go deeper's pieces, from the frame's description (rest: none shown)
  // ------------------------------------------------------------------------------------------
  function drawDeep(s, R, v, phone) {
    const kit = R.kit, X = R.deep, d = v.deep;
    // the arch
    const A = X.arch, ar = d.arch;
    if (ar && ar.a > 0 && ar.drawn > 0) {
      A.g.visible = true;
      const k = ar.drawn;
      A.pL.scale.y = Math.max(0.001, U.seq(k, 0, 0.35));
      A.span.scale.z = Math.max(0.001, U.seq(k, 0.35, 0.7));
      A.span.visible = k > 0.35;
      A.pR.visible = k > 0.7;
      A.pR.scale.y = Math.max(0.001, U.seq(k, 0.7, 1));
      A.pR.position.y = A.H * (1 - A.pR.scale.y);
      A.mat.opacity = ar.a * (0.62 + 0.38 * ar.light);
      A.mat.color.copy(colOf(ar.light > 0.5 ? "boneLight" : "bone"));
    } else A.g.visible = false;
    // the method chips and the riding words: their text, their point
    const moved = (key, words, at, a, tone) => {
      const lab = R.labels[key];
      if (!lab) return;
      if (at) lab.at(at[0], at[1], at[2]);
      if (lab.el.classList.contains("warn") !== (tone === "warn")) lab.el.classList.toggle("warn", tone === "warn");
      // (the labels' loop below sets each label's words from _base and its alpha from v.labels)
      lab._base = words || "";
      v.labels[key] = a;
    };
    for (const m of d.methods) moved("method." + m.i, m.words, m.at, m.a);
    for (const m of d.says) moved("say." + m.i, m.words, m.at, m.a, m.tone);
    for (let i = 0; i < 3; i++) if (!d.says.some((m) => m.i === i) && R.labels["say." + i]) R.labels["say." + i].el.classList.remove("warn");
    // the calls: a dot along each way
    const ch = R.change;
    for (const c of d.calls) if (c.k > 0 && c.k < 1) ch.ride(c.pts, c.k, c.kind, { thickness: 0.034, color: c.color === "warn" ? kit.C.warn : c.color || undefined });
    // the stones
    const st = d.stones;
    X.stones.forEach((S, i) => {
      if (!st || st.a <= 0) return void (S.g.visible = false);
      S.g.visible = true;
      // lit in order (1 to 4); 5 and 6 dim
      const lit = i < 4 ? U.clamp01(st.lit - i) : 0;
      // (Version 12 review) an unlit stone stays faint, a lit one bright with a teal rim, so the
      // order they light in can be seen; a phone draws the marks larger, beside the number
      const a = st.a * (i < 4 ? 0.25 + 0.75 * lit : 0.3);
      kit.fade(S.g, a);
      S.rim.material.color.copy(colOf(lit >= 1 ? "track" : "bone"));
      if (S.mark && S.mark._x == null) S.mark._x = S.mark.group.position.x;
      if (S.mark) {
        S.mark.group.scale.setScalar(phone ? 1.7 : 1.25);
        S.mark.group.position.x = S.mark._x * (phone ? 1.5 : 1.2);
      }
      S.g.scale.setScalar((phone ? 1.35 : 1) * (1 + 0.12 * Math.sin(Math.PI * U.clamp01(lit))));
      S.up.rotation.y = faceCam(S.g);
    });
    // the two small things of deep.6
    const M = X.made, md = d.made;
    if (md) {
      // (a phone: the two small things larger, standing on the yard)
      const ms = phone ? 1.8 : 1;
      for (const g of [M.left, M.right]) {
        g.scale.setScalar(ms);
        g.position.y = L.zones.databricks.top + 0.17 * ms;
      }
      M.left.visible = md.left > 0;
      if (md.left > 0) kit.fade(M.left, md.left);
      M.right.visible = md.right > 0;
      if (md.right > 0) kit.fade(M.right, md.right);
      M.plug2.set(md.plug2);
      M.rec.visible = md.rec > 0;
      if (md.rec > 0) {
        kit.fade(M.rec, md.rec);
        M.rec.rotation.y = faceCam(M.rec);
        M.rows[1].visible = md.row > 0;
        M.rows[1].material.opacity = md.row * md.rec;
      }
      M.ring.visible = md.ring > 0;
      if (md.ring > 0) {
        M.ring.position.set(M.left.position.x, L.zones.databricks.top + 0.02, M.left.position.z);
        M.ring.scale.setScalar(phone ? 1.6 : 1);
        M.ring.material.opacity = md.ring;
      }
      // the record's thread: from the left thing to its new row
      // (on the ground like the record threads: forward of the chip, along the yard's front kerb and
      // the dial's front, round the plug, up to the card's new row)
      const yt = L.zones.databricks.top + 0.02, dt = L.zones.spacelift.top + 0.02;
      if (md.tied > 0) ch.link([[M.left.position.x - 0.1, yt, M.left.position.z + 0.2], [M.left.position.x - 0.4, yt, 2.1], [-0.9, L.zones.azure.top + 0.02, 2.9], [-2.6, dt, 3.1], [M.rec.position.x + 0.45, dt, M.rec.position.z + 0.3], [M.rec.position.x + 0.2, M.rec.position.y + 0.05, M.rec.position.z + 0.05], X.pts.record], md.tied, { color: kit.C.thread, thickness: phone ? 0.06 : 0.035, alpha: 0.95 });
    } else {
      M.left.visible = M.right.visible = M.rec.visible = M.ring.visible = false;
      M.plug2.set(0);
    }
    // deep.4's slots
    for (const im of X.slots) {
      im.visible = d.slots > 0;
      if (d.slots > 0) im.material.opacity = d.slots;
    }
  }

  // ------------------------------------------------------------------------------------------
  // Deck.place: how a scene file declares its stops on the place
  // ------------------------------------------------------------------------------------------
  let first = null;
  Deck.place = {
    key: "platform",
    name: "The platform",
    layout: L,
    cams: CAMS,
    camAt,
    phonePose: PH,
    // phonePoseAt(subject, d, el, az, px): a phone pose with the subject px pixels below the middle
    phonePoseAt: PHS,
    // (D53, draft D's cutscenes) closer(cam, f, pf): the same camera moved toward what it looks at,
    // to f of its distance (its phone pose to pf, default f): a cutscene's push-in lands on it
    // (a beat's cine.keys, 34-cine.js). Its look, height angle and side stay, so the subject stays put
    // (D88) Look around's own poses where a district's wide pose does not suit it: on a phone the
    // Spacelift wide pose left the plate a quarter of the width with half the screen empty. Look
    // only (D.look.open); no step's camera uses them
    lookCams: {
      spacelift: Object.assign({}, L.cams.spacelift, { phone: PHS([-4.9, 0.3, 1.4], 16, 42, 0, 70) }),
    },
    closer(cam, f, pf) {
      const r = (x) => Math.round(x * 100) / 100;
      const near = (c, t) => Object.assign({}, c, { pos: c.pos.map((v, i) => r(c.look[i] + (v - c.look[i]) * t)) });
      const out = near(cam, f), ph = cam.phone, t = pf == null ? f : pf;
      if (Array.isArray(ph)) out.phone = [(ph[0] || 1) * t].concat(ph.slice(1));
      else if (ph && ph.pos) out.phone = near(Object.assign({ look: cam.look }, ph), t);
      else if (ph) out.phone = Object.assign({}, ph, { k: (ph.k == null ? 1 : ph.k) * t });
      else out.phone = [t];
      return out;
    },
    timelines: TL,
    // (Version 8) o.plan's timing: the reads take k 0..0.7; from `band` the screen's Plan: line is
    // banded and what it says is drawn
    PLAN: { reads: [0, 0.7], band: 0.7 },
    // (Version 7) the three goals' words (ROUND8-OVERVIEW 1.1, 1.2, 1.4), as given to Deck.goals.define
    goals: GOALS,
    // (Version 7) every key a step's `explore` may name besides "cell.<id>" (ROUND8-V7-PLAN 2.3): the
    // label that carries it has el.dataset.key = key, so the page finds it (kit.labelByKey). Read by
    // the build. "creature" is offered; its words and its use are the story owner's (plan R8)
    keys: ["config", "wrapper", "code", "codeFront", "module", "branch", "main", "service", "admin", "plug", "mock", "card", "empty", "queue", "tag", "pr", "ghost", "settings",
      "entry", "codecard", "more", "socket", "sock.size", "sock.auto_stop_mins", "region.workspace", "region.account", "region.foundation", "chip.shared", "chip.analytics",
      "zone.github", "zone.spacelift", "zone.azure", "zone.databricks", "name.shared", "name.analytics", "name.spare", "cost.analytics", "creature"],
    // Deck.place.stop(def): a Deck.scene on the shared place. def is a scene's own fields (id,
    // station, stationName, title, zone, mood, model, beats, cams) and update(s, o). It must not
    // have build, objs, place or pad: the place gives them. cams: the place's cameras, plus any of
    // the stop's own (a stop's own entry wins over a place camera of the same name).
    stop(def) {
      if (!def || typeof def !== "object") throw new Error("Deck.place.stop: give the stop's fields, as for Deck.scene");
      for (const k of ["build", "objs", "place", "pad"]) if (def[k] !== undefined) throw new Error("Deck.place.stop(" + def.id + "): leave out " + k + "; the shared place gives it (05-place.js)");
      const own = def.update;
      const sc = Object.assign({}, def, {
        place: "platform",
        placeName: "The platform",
        cams: Object.assign({}, CAMS, def.cams || {}),
        update(s, o) {
          if (!s.active) return;
          o._begin(s);
          try {
            if (own) own.call(this, s, o);
            // (D82) a mistake's question: the encounter's light, fog and mist
            const bt = sc.beats[s.beat];
            if (bt && bt.encounter) o.encounter(s);
          } finally {
            o._end(s);
          }
        },
      });
      if (!first) {
        first = def.id;
        sc.pad = false;
        sc.build = build;
      } else sc.objs = first;
      return Deck.scene(sc);
    },
    // the id of the stop that built the place (the first declared), for tests
    first: () => first,
  };
})();
