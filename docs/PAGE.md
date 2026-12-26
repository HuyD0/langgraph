# The Daily Drill page

The learning-path page published at https://claude.ai/artifact/G7841w2YuwNwEGjwEWiDMg:
about 250 lessons in 30 modules (use cases and fit, AI & ML foundations, working with coding agents, through agents and agent teams, security,
pricing and sizing, reliability, shipping and the Azure Databricks platform), each lesson
going Learn, Check, Build, Explain. The same page is what `drill-server` serves on your computer ([SERVER.md](SERVER.md)).

The page is one self-contained HTML file. Python exercises run in the browser with
[Skulpt](https://skulpt.org), which the page fetches the first time Python is needed. If it cannot
load, the page says so and the next press of Run tries again. On claude.ai, hints, reviews and the study list use the
artifact's `sample` and `db` capabilities, and saving the shared result's picture uses
`downloads` (claude.ai asks the viewer first); served locally they talk to `/api/*` and use a
plain download link instead.
The switch is `claudeBackend()` / `localBackend()` at the bottom of `page.html`.

## Projects

**Explore projects** is available from quick practice and the daily path. Choose a task
and move through Frame, Design, Build, Evaluate, Ship and Monitor. Each step has one
decision or a Python test. **Clue** comes before the answer. A project can link to
a full lesson and back. Related lessons group the existing modules by goal.

| Goal | What the learner tests |
|---|---|
| Check an AI answer | Compare claims with a source and read an MLflow run |
| Run an AI experiment | Catch data leakage, compare prompts and models, then audit the decisions behind a correct answer |
| Build a Q&A app | Retrieve a policy, handle a missing source and compare two search services |
| Train a spam filter | Learn a cutoff, predict on held-out data and compare the two errors |
| Release a trained model | Check eligibility and plan a reversible traffic split |
| Improve a live AI app | Find the first failure in a trace and write a custom time scorer |
| Build a support agent | Restrict tool access and check refusals |
| Change a SQL warehouse | Test an environment rule, inspect a plan and verify the target |

Practice uses sample data. The notebook at the end includes the learner’s tested functions
and assertions. Review it before running it in a development workspace. The seven AI projects
use MLflow 3. The platform exercise stays local. [Integration notes and sources](research/PROJECT_LABS.md)
cover the optional services, permissions and costs. No live calls are required for credit.

In **Run an AI experiment**, start with a response that passes a format check and answers
the wrong question. Lock the plan. Keep related tickets together, isolate one change and
test the scorer. Find the case that got worse before selecting a model. Compare answers
on eight unseen cases, then test the sequence, scope and arguments of attempted tools.
The small example teaches the method and cannot establish that a model is ready to ship.
Opening a NIST mark explains the risk and an action to take.

Projects save completed steps and Python drafts in local storage on this device only.
Use sample data on a shared device and clear a project with **Start this project over**.
Restarting the experiment keeps a local reminder that the final cases have been seen.
The daily path, streak, lesson scores and account sync are independent.

## Where things are

Everything is in the package, under `src/drill/content/`:

| File | What it holds |
|---|---|
| `modules/<module>.py` | One file per chapter, lessons in the order they appear: `foundations.py`, `rag.py`, `agents.py`... |
| `modules/__init__.py` | `PATH` (the AI path's modules, phase by phase), `LIFECYCLE` (the six phases) and `TRACKS` (the Platform track); `ORDER`, every module in page order, is derived from them |
| `checks/<module>.py` | Up to two more Check questions per lesson, after the lesson's own (see "Check", below) |
| `model.py` | The helpers a lesson is written with: `lesson`, `exercise`, `case`, `question`, `angle`, `stack` |
| `trust.py` | The trust marks: where a lesson touches responsible AI, privacy or governance, one note (trait, NIST AI RMF reference, a perspective and a tip, and whether it is TEVV evidence) |
| `diagrams.py` | One picture per lesson at most, drawn by the page from this data in five kinds: flow, tree, graph, table, chart (see "Lesson diagrams") |
| `callbacks.py` | Sticker callbacks: where a lesson uses an idea taught earlier, the earlier lesson's sticker after the phrase, and at most one Look again question |
| `extras.py` | The glossary, and the gotcha cards: each names the lesson whose Explain step shows it as a "Spot the gotcha" challenge, or the Build-step moment a working habit appears |
| `freshness.py` | When each lesson's facts were last checked against its sources, and which are due another look (`drill content stale`; see "Keeping content current") |
| `review.py` | The use case review and challenge prompts, versioned: one source for the page, the server's checks and the eval |
| `yaml_rules.py` | The "Fix the YAML" checks in Python, the same rules the page runs, so tests can prove every question starts broken and its model answer passes |
| `real.py` | "Build it for real": which notebook section builds each lesson's idea with the real libraries |
| `packs.py` | Content packs: optional YAML lessons, loaded only when asked ([CONTENT_PACKS.md](CONTENT_PACKS.md)) |
| `page.html` | The spine of the page: layout, styles and the script, with sections kept in `page/`. `/*DATA*/{}` is replaced with the content at build time |
| `page/*.js`, `page/*.css` | Sections of the page in their own files, pasted back in at their `/*INCLUDE page/<file>*/` line ([FRONTEND.md](FRONTEND.md), "Parts") |
| `page/*.webp` | Artwork embedded by the same include step as CSS, so the standalone page needs no image server |
| `page/*.m4a` | The two music clips, put in by the same include step as a JavaScript string; drill-server sends them from `/music/` only when they are played |
| `tokens.css` | Every colour, font and timing as a token, inlined at `/*TOKENS*/` ([DESIGN_SYSTEM.md](DESIGN_SYSTEM.md)) |
| `build.py` | Puts it together: `build_data()` is the content as one dict, `render_page()` embeds it |

## The path: a sticker book

The AI engineering map has six phase tabs. Platform opens its own map.

- **Phase tabs and the room.** On Home the six phases are tabs on a violet strip (the path), and
  the phase you picked opens below as a room: one piece, with the chosen tab cut from the room's
  own paper and no gap between them. The room is rimmed in blue when it is where you are and in
  violet for any other phase, and the emblem marks the current phase. A small blue dot
  marks your phase on the strip, and a thin violet line along the top fills as phases are done.
  Tap a tab (or use the arrow keys, Home and End) to see its page of stickers; "Back to today"
  returns to the current phase. It is a real tab list (`role="tablist"`, `tab`, `tabpanel`).
  The look lives in `.phasebox`, `.rail.phtabs` and `.book.room` in `page.html`; the colours are
  the `--path*` tokens. `lessonBar()` puts the sticker, lesson number and module beside Back.
  The title names the city and phase. Hovering the module gives the position in that module.
- **One shape per phase**: circle (Frame), rounded square (Design), hexagon (Build and trace),
  diamond (Evaluate), shield (Ship), pentagon (Monitor). Every lesson is a sticker in its phase's
  shape, with its own pictogram inside, so one sticker tells you where an idea lives.
- **A phase's page** holds its stickers, one scene per module. Small phases open in full; in a big
  one, the scene with the next lesson is open and the rest fold to a row of small shapes. Today's
  page previews the next phase below it.
- **Each phase page opens with a title card**: the city and spirit emblem, a "Preview", "You are here", "Done",
  "Earlier" or "Coming up" label, and what you come out with. The page is printed on the phase's
  own paper, matched to its shape: dots, graph paper, a lattice, ruled lines, hatching, dashes.
- **Lesson pictures**: every lesson has its own small line drawing on its sticker, with a solid edge for available lessons. A new lesson needs one: put a `<symbol id="s-<lesson id>" viewBox="-12 -12 24 24">` on its own line in
  `page/sprite.svg` (the sprite the build pastes into `page.html`), drawn as strokes on a 24 grid centred on 0, and make it
  look different from its neighbours. Until it has one, its sticker shows the module's icon and
  `tests/test_content.py` fails to remind you.
- **Order**: each sticker carries its place, like 2.11 (phase 2, lesson 11), and fine lines with a central diamond
  connect the lessons in a row. The first lesson not yet done is tagged Next.
- **States**: a done lesson is filled with the colour of its path (violet for the AI path, teal for the
  Platform track) and carries a tick on its lower right corner. The current lesson has a thicker blue
  border, and the one tagged Next also has a ring and a glow that breathe. Lessons not started yet
  have a paler fill and border so the current one stands out; their picture, name and whole outline
  stay, and they open with one tap like any other. A planned lesson that cannot be opened yet has a
  broken outline and is faded. The line after a done lesson is in the path's colour and glows; the
  lines ahead are quiet. `sticker()` adds the tick and asks `stickerSvg()` for the ring and glow layer. The lesson tagged Next always gets the current look from `sticker()`, even when a later lesson is the one open. On a phone's rows `page/city.css` moves the tick onto the smaller sticker. The done screen's sticker is teal for a Platform lesson (`showDone` adds `track`). Opening a lesson further on shows a gentle note naming the next one in order,
  with "Go to the next one" and "Stay here"; it never blocks.
- **Hover card**: hovering a sticker, or reaching it with the keyboard, shows its place, a one-line
  idea from its first Learn paragraph, the function you build, and where you are with it. On a
  phone a long press shows the same card; a tap still opens the lesson.
- **Finishing a lesson** shows its new sticker.

Shape and position carry the phases, not colour: colour stays for passed, failed, the next
step and the path (violet). The shapes and rail icons are `phShape` and `PH_ICON` in `page.html`; there are six, so
`tests/test_content.py` keeps the path at six phases.

## Check: up to three questions, one at a time

Each lesson's Check asks its own question first (`check=question(...)` in the lesson), then up to
two more from `content/checks/<module>.py`, one per screen with "Question 2 of 3" and dots. They
work like Practice: a wrong pick is crossed out and you try again; help is the clue first, then
the answer. The footer offers Skip after a first attempt or clue. The step buttons at the
top always work. If there is no written clue, the first request rules out a wrong option when at
least three choices remain. After a wrong try it asks the learner to compare the remaining choices.
The daily trial uses the same rule. Each question's mark (on your
own, a clue or another go, the answer shown) goes into the shared result. `lp(id).checked` still
keeps question 1's first pick, which the dashboard and the tutor read; `lp(id).checks` holds the
rest, and the server logs every question's mark as a `check_marks` event.

The extra questions follow the writing rules at the top of `content/checks/__init__.py`: a small
situation to use the idea in, plain words, three believable options of about the same length, a
clue that doesn't say the answer, and a why of one or two sentences. `tests/test_checks.py` checks
what a test can.

### The options are shuffled

Each question's three options show in a fixed shuffled order (`checkOrder` in the page,
seeded by the lesson id, and the question's number after the first), so the right answer isn't always in the same place; across the lessons
it lands on A, B and C about equally. Answers are still saved by their original position, and the
server stores the words of the picked and right answers with each Check event, so the managers'
dashboard shows words, not letters.

## Explain: finish the sentence

The Explain step ends with the lesson's own sentence (the `say` in `angle(...)`) with two or
three gaps. You fill them one at a time by tapping one of three words. A wrong pick says so in
one line and is crossed out; **Give me a clue** shows a hint, then **Tell me the answer** marks the
right word. The lesson can finish once the sentence is whole. "Want to say it your way?" keeps
the free box as an optional extra.

A gap is written inside `say` as `[[answer|wrong|wrong::clue]]`. `model.cloze` turns it into the
plain sentence (used by the tutor, the MCP tools and the done screen) and the pieces the page
shows. Every gap needs two wrong words and a clue that doesn't contain the answer
(`tests/test_content.py` checks). A lesson whose `say` has no gaps keeps the old "say it in your
own words" box (every lesson has gaps today; a test keeps it that way).

The sentence is what you'd say to a colleague, so it must sound like a person talking: one or two
short sentences, about 30 words, first person, everyday words, one idea at a time. Read it aloud
before keeping it.

## Your result: share it like a daily puzzle

The done screen shows **Your result** with the same score in words as the Notebook.
Open **See each step and share** for a row of marks for each step (Check, Build or Practice,
Explain), from the **first time** through the lesson, never later goes. A hand sign is on your own,
a knot is with a clue or another go, curtains mean the answer was shown, and "Skipped" is a step
you skipped. Every step on your own earns a spark and the card cracks; the lesson that finishes a
module gets a gate stamp, and a streak of 2 days or more is named. The marks and symbols are in
[DESIGN_SYSTEM.md](DESIGN_SYSTEM.md), "The result marks".

**Share result** copies a picture of the card (on a phone, the share sheet opens). **Copy as text**
copies the same in emoji, for places that don't take pictures:

```
Daily Drill 2.4 · Day 12
Check ✌️✌️🪢
Build ✌️
Explain ✌️🌫️
📿 5-day streak
```

No lesson title, answers or link go out: the number and day are enough. If the browser won't
allow copying (a plain-http address, a sandboxed frame), the picture or the text shows under the
buttons to copy by hand. Each step saves its marks as it happens (`lp(id).first`); a lesson
finished before this existed shows "Done earlier" for any step answered before then, rather
than a guess, and never a spark.

**Results** in the Notebook: lessons finished, sparks and the current streak on top, then every
lesson finished since results began, newest first: its sticker, when ("Today", "Mon 12 Oct"), a
score in words ("6 of 8 on your own") and its marks. Its Share button copies the picture there and
then. Opening a row shows its done screen with the marks expanded (`renderResults`, `openResult` in `page/share.js`).
The Notebook's tabs are Glossary, Results, Speed and Settings (Look, What Home shows next).

## Practice on real evidence (judgement lessons)

When a lesson's real skill is a decision or reading evidence (a plan, a run, a policy, a trace),
not writing code, the Build step is a few questions instead, and its tab says **Practice**
(`stepNames` in the page). Lessons where the code is the skill, or where it works out a number,
keep the Python Build. [CURRICULUM.md](CURRICULUM.md) has the rule as a table. The questions: `exercise(..., practice=practice(intro=..., asks=[ask(...)]))`. Each
`ask` is one screen: evidence above (`evidence("code" | "chain" | "plan" | "claim" | "prompt", ...)`),
one plain question, three or so options, a plain line for each wrong one, a clue first and then
the answer. With `pick=True` the plan's own rows are the options: tap the change you'd stop on.
Each screen carries what it needs, because the learner can't scroll back: a question about the
last screen's card or plan shows it again (or just the line it asks about). A question that needs
nothing above it says so with `alone=True`; `practice()` refuses one that does neither.
The Python exercise stays one tap away ("Rather write it in Python?"), as a quiet grey link, so
the clue is the one blue help on a question. After practice, the Explain
step describes what the learner did, not the Python they didn't see: `practice(pattern=...)` is the
heading under "How you worked it out" (the way of thinking, like "Watch it, or measure it?"),
`explain=` the big idea, and `realworld=` the "Where you'll use this" line. The big idea has to
make sense to someone who has forgotten the questions: say the idea, then name the examples
("pulled 'within 5 seconds' out of the time-off line"), never a run of clipped moves ("spotted a
list, split a sentence, turned a phrase into a number") that only the question would explain. `gotchas=` replaces the
exercise's gotchas in practice mode when some only make sense in code. A test checks every practice
lesson has a pattern and a realworld line with no code words in them. A `fix(...)` question is **Fix the YAML**: the learner edits a
real file until the check passes, with problems listed by line ("Line 6 · policy_id isn't
allowed"). The rules are the contract (required, allowed, types, allowed values, forbidden fields,
the worker-size rule) plus a goal; `yamlRead` and `yamlCheck` in the page run them, and
`content/yaml_rules.py` runs the same checks in Python so a test proves every question starts
broken and its model answer passes. Used by the repos module,
Spotting dangerous replacements and "Getting unstuck with AI, safely".

Code boxes wrap long lines, so nothing runs off a phone; Terraform, plan output, state JSON and
lock errors are coloured by `hlInfra` (plan marks, attribute names, "forces replacement").

## Walkthroughs: a tool's screens, redrawn

A lesson can show a tool's real screens step by step: `walkthrough=[screen(kind, caption=...,
steps=[...], tips=[...], **data)]` in the lesson. The page redraws each screen from its data in the
app's own look, so it fits a phone, follows Dusk and Light, and long names wrap instead of being
cut off. Kinds: `flow`, `header`, `changes`, `log`, `diff` and `history` (Spacelift's run views).
It steps through one callout at a time: only the current part is outlined (the workbook's style:
a dark numbered circle and a crimson outline), its words sit right under the screen with Back and
Next, and the other lines fade back. Hovering a numbered part outlines it faintly and shows its
step as a tooltip; tapping or clicking it jumps there, and the new outline draws in (through the
motion engine). "All steps" and "Good habits" fold away below. The screen looks like Spacelift
(its window bar, pills, links and grey log), in its light look in Light and its dark look in Dark
and Dusk: the `--tool-*` tokens.
"Reading a Spacelift run" (the first Spacelift lesson) uses it, with the same content as the
annotated screenshots in the platform team's workbook, and tips checked against Spacelift's docs
(proposed and tracked runs, run promotion, plan policies, contexts, Spacelift-managed state).

## A story: Learn in painted scenes

A lesson's Learn step can be told as a short story in painted scenes, beside its `learn` paragraphs:
`lesson(..., learn=[...], story=[beat(...), ...])`. The first lesson has one: Yuki runs a hotel's
lost-property desk, and her idea goes through the lesson's own steps in the lesson's own order.

- **The paragraphs stay.** **Read this as text** shows them exactly as before, and **Back to the story**
  returns to the same part. Search, the tutor and the MCP tools read only `learn`, so the story must say
  the same things: change both together.
- **One part is one `beat(scene, camera, says..., ...)`**: a painting, where its camera looks, and who says
  what. It moves on with a `button` (and the teacher's `reply`), or asks one question with `choices`. A wrong
  choice's reply is a clue. The last part has neither, because the bottom bar's **Next: Check** takes over there.
- **Paper tags** (`papertag(spot, text, above=, below=, look=)`) carry one fact each in the picture;
  `after` replaces them once the part is answered. The picture is hidden from screen readers, so the passage
  must say the same fact. `glass(up, across, corners)` draws a map with four corners on frosted glass, and a
  tag hangs in a corner. `gate` names what was shown ("Testable") for the row of gates.
- **Two flat things may turn, once, to show a fact.** `turn=True` on a part with a glass map and choices turns the map
  after the right choice until only its height shows, so the ideas in the two top corners are seen to be level.
  `sheet=sheet((small words, fact), (small words, fact))` on a `papers` part with a button lifts one message from the
  pile and turns it over. They play only after a fresh press, never when going back, and the reply must say what they show.
- **Previous part** goes back one passage at a time: from a button's reply to that part's opening, then to the
  part before. A question that was answered stays answered. The second half of a double-click never skips a reply.
- **A swipe on the story** to the right does the same as Previous part. To the left it does nothing until the last
  part, so nobody lands in Check by accident. A swipe anywhere else still changes the step.
- **The trust mark** shows in the story only if a passage holds the note's exact phrase (`content/trust.py`); a test checks.
- **One primary button.** Until the last part the bottom bar's button is quiet and says **Skip to Check**.
- **Where the learner is** in the story is kept for this visit only and never saved. The lesson's example
  appears under the story on its last part.

`model.py` checks every field when the module loads (scene, camera, speaker, one right choice, a reply for
each), and `tests/test_scene_story.py` checks the rest.

## Picture cards: Learn as short cards with pictures

A lesson's Learn step can be short cards, one idea and one picture each, instead of paragraphs:
`lesson(..., cards=[card(heading, text, picture=..., after=..., note=...)])`. The page draws each
picture from data (`page/cards.js`) in the app's look, so it fits a phone and follows the theme.
The lesson's `learn` paragraphs are then written from the cards (`cards_learn` in `model.py`, with
every picture said in words), so the tutor map, the MCP tools, search and Ask still read text;
the `example` stays in the data for them but isn't drawn. Trust marks and sticker callbacks work
in card text (`text`, `after` and `note` all go through `withTrust`).

| Picture | Made with | Draws |
|---|---|---|
| Two piles | `piles(pile(title, items, sub=, look=), pile(...))` | Two columns of tiles, like functional and non-functional |
| Sort by a question | `sortby(question, sortrow(text, answer, verdict, look=, icon=), ...)` | The same question asked of each thing, its answer, and the pile it lands in |
| Terms | `terms((icon, term, meaning), ..., lead=)` | A short list of named things, nothing judged: roles, kinds of AI, a judge's biases |
| Cut a sentence | `split([part, part], [tile(...), ...])` | A sentence cut with scissors, then the lines it becomes |
| Vague to checkable | `rewrite(("fast", "under 5 seconds"), ...)` | Each vague word crossed out and rewritten |
| Pillars | `pillars(roof, pillar(name, icon, question, short=, chips=, open=), ...)` | A roof on 3 to 6 pillars; chips rest on them; an `open` pillar is the unanswered question |
| Trade-off | `seesaw((up, line), (down, line), caption=)` | A plank tipping towards the side that pays |
| Steps | `steps((icon, title, text), ..., decide=)` | Steps in order; with `decide`, the last is filled: a person makes the call |

Two kinds of thing are told apart by **shape**, never a new colour: `look="solid"` (a filled
tile) and `look="dashed"` (a ruler-edged tile). Dashed means the measured kind: a how-well
(non-functional) requirement, or a criterion that measures one. Nothing else is dashed; a dearer
option, a later step or a lower priority is told by its icon or its words. A sort (`sortby`) is for
things judged by one question; a list of definitions is `terms`. Icons are names from the page's
sprite (`i-...`), each with one meaning (`ICONS` in `model.py`, the table below); a test fails if a
card names one the page doesn't have, or one with no meaning. Keep to one idea per card, two to seven
cards, with the same example running through them (`split_requirements` uses a food delivery app, then the
HR assistant; `well_architected` puts the HR assistant's non-functional requirements on the pillars). Use the real
terms on the cards themselves, never a made-up shorthand for them.

| Icon | Means |
|---|---|
| `coin` | money: a price, a cost, a budget |
| `clock` | when, and how often |
| `gauge` | speed |
| `people` | users, a team, how many at once |
| `person` | one person: their call, or their check |
| `lock` | security and privacy: who may see what, where data may go, what must never happen |
| `alert` | watch out: a risk, or a cost that can run away |
| `check` | passes, met, fine |
| `x` | fails, stop, never sent |
| `listcheck` | a list to count or tick off |
| `flask` | a test, an eval |
| `reset` | again: retry, repeat, roll back |
| `eye` | watch it happen |
| `activity` | monitoring: traces and alerts over time |
| `chart` | a measure, a score, a trained model |
| `layers` | data: tables, documents, an index |
| `search` | retrieval: finding the right passage |
| `book` | a document, a page, a source |
| `chat` | language: a question, an answer, a prompt |
| `code` | building it |
| `pencil` | writing it down |
| `power` | on or off: running it |
| `target` | the goal, and who decides it |
| `scale` | weighing up: a judge |
| `rocket` | shipping, launch |
| `bot` | an agent |
| `cloud` | a region, a cloud service |
| `copy` | a copy: a cache, a duplicate |
| `tag` | a label, a tier |
| `puzzle` | fitting pieces together |
| `briefcase` | the business |
| `sparkle` | something new |

**Cards or a diagram?** A [lesson diagram](#lesson-diagrams) adds one picture to Learn paragraphs,
drawn from the lesson's example: right when one shape (a tree, a flow, a chart) carries the idea.
Picture cards rebuild the whole Learn step as a sequence of small ideas, each with its own picture:
right when the text is dense or the idea builds in steps. A lesson takes one or the other (the
build refuses both).

## What you practise: AI, the platform, or both

On a first visit, **Start your first assignment** opens the lesson for the role
shown on Home. As an AI engineer you help Yuki decide whether AI could help
at her hotel. As an AI/ML platform engineer you trace a team's setting through
a file. The AI path is the default. You can switch paths before starting.
With **Mix both**, the role follows the lesson offered today.

Once you try a question in that first assignment, Home shows a tip about the
map. Choose **Open map** to explore or **Got it** to dismiss the tip. You see
the tip once on this device. You can always return to your saved step.

Open **More ways to practise** to find the practice cards on a first visit.
**Quick practice** opens one short example. **Theory & code** adds a
Python exercise. **On the job** offers a decision based on sample evidence. The answers
stay in memory. Only the ids of completed examples and passed Python exercises appear
in saved progress. They are separate from lessons and daily counts.
Before you save a choice, **Choose path** at the foot of Quick practice returns
you to Home. The picker offers AI engineering, AI/ML platform and Mix both.
Each card names the lesson Home will offer next. Every lesson stays open and
you keep your progress.
The app saves your choice in `progress.focus`. To change it, select
**Switch path** above the greeting on Home or use the Notebook. A short message says what Home shows now. The current choice has a check.
Closing the picker keeps that choice. Browsing the underlined map tabs changes only the view.

- **Today follows it** (`todayLesson()`): the AI path's next lesson, the platform track's, or with
  Mix both, up to five lessons on one path and then up to five on the other (`mixNext()`), turning
  sooner when a topic is finished. The turn is worked out from when lessons were first finished, so
  nothing extra is saved. A lesson already started is finished first. The next lesson on the done screen follows the same rule.
  On one path alone it is the first lesson after this one that is not done yet, so redoing an early
  lesson never offers a finished one; after the last one there is no "Next time".
- **The first lesson** shows its title, the time to allow and the four steps. The third step
  says Practice for a decision exercise and Build for code. The platform track comes first
  on the map when selected.
- **Returning** offers the unfinished lesson in the selected path, including a first visit
  to Learn. The button names the furthest step reached. A skipped check stays unmarked.

**At work, one more line.** When the server runs in team mode (a shared database, so managers
have a view: [SERVER.md](SERVER.md), "The manager's view"), the first lesson preview
and the Notebook's Settings show one line: "At work, your manager can see your progress, your
study list, the questions you ask the tutor, and your answers, ratings and notes on the platform deck." At home, with one person's SQLite file, it
isn't shown.

## Tracks

A track is a set of modules that sits beside the six phases, with its own order. The first is the
**Platform track** (How the platform repos fit together, Azure Databricks, Terraform foundations,
Make and test a change, Spacelift, Troubleshooting a run, the deeper workspace, access and Databricks
as code modules, then The AI gateway, Guardrails and records, and Run the gateway), set in `TRACKS` in
`src/drill/content/modules/__init__.py`.

**The AI gateway section.** In the Platform track's room the gateway modules (P10 The AI gateway, P11
Guardrails and records, P12 Run the gateway) sit together under one header (`gatewaySection` in page.html):
what a gateway is in two sentences, the lesson count, a small drawing and an **Open the blueprint** button.
Both open `blueprint.html`, the Unity Gateway blueprint, a page of its own built and served next to this one
(an exploration: no progress, no streak). Its layer cards link back here with the deep links below.
The links go to `blueprint.html#drill`, so the team's activity report can tell a visit from Home from a
shared link; the blueprint takes `#drill` off the address at once (see SERVER.md, the `blueprint_` events).

**The films.** "The Watch" is a short animated story that sets the scene for the AI path: an AI
reads spirit sightings at night, one wrong answer, and the six phases that stop it. The overview
(`the-watch.html`, about two and a half minutes) shows each phase once; each phase also has its own
film (`the-watch-<phase>.html`, under a minute) with one real term, an "At work" example and the
phase's modules. Home and the lesson map no longer link to the films. Existing web links still work. Each standalone
film keeps no progress. Its **Start** button opens the first lesson of the phase. For example, the
overview links to `./#use_case_score`. They always play in Dusk, and they tell the core path: a content
pack's modules don't appear in them. How they are made: FRONTEND.md, "Change a film".

**Deep links.** A link that ends in `#<lesson id>` (for example `daily-drill.html#who_may_call`, or
`/#who_may_call` on the server) opens that lesson at its first step once the page has booted, and a
change of the hash in the same tab does the same (`openHashLesson`). Only an id from the lesson list
opens anything; any other hash is left alone. A track's room has one too, `#track-<track id>`: Home,
scrolled to that room (the platform deck's last card links to `./#track-platform`).

**Where the platform deck is offered.** The web server advertises `/deck.html` via
`/api/health`. The offline iPhone build includes the deck and sets `data-bundled-deck`.
On claude.ai there is no server to ask, so the page asks for the file itself: once it has its
backend it sends one small request for `deck.html` beside it (`fileBeside` in `page/backends.js`:
a `HEAD` request, which fetches no content; if the host refuses `HEAD`, a `GET` that is stopped as
soon as the headers arrive). If the file is there, `deckFound()` turns the deck on the way the
server's answer does, with one redraw. Nothing waits for that request, and any failure leaves the
deck hidden, so a publish without `deck.html` simply has no deck.
Other builds leave the links hidden. On desktop the header always offers the deck when
available. Phones show the illustrated card on Home and a link in the first platform lesson.
They stay available after a visit. The entry link sets `?from=drill` so the deck can offer
a way home. The last slide still opens the platform map.
On claude.ai the links carry a plain `#name` instead of the query, the way the blueprint's link
does, because a query may not reach a file there: `deck.html#drill`, `deck.html#drill-basics-map`
and `deck.html#drill-basics-tour` (`deckLink` in page.html). The deck reads either form
(`Deck.entry` in `deck/src/engine/00-core.js`) and takes the `#name` off its address at once. It keeps
the `#name` for the tab (sessionStorage `deck.entry`), so a reload of the deck alone still has its way back.
The platform deck opens on Learn and Play. A named step, word or lesson review still opens directly.
The return link uses a relative `./` with `#track-platform` or `#tour-platform`.
The platform track also lists any additional decks returned by the server in
`decks` with their own titles and links.

**Exploring the map.** Picking a daily path sets `progress.focus`. Switching maps and
browsing phases changes only `mapView` and `viewPh`. Until a path is chosen the map shows a
preview without a Next marker. Each phase has a place in Japan, a spirit and a matching
emblem. The sparkle button opens the original interactive drawing. Completing the phase
reveals the dawn scene after the finale.

- **How the platform repos fit together** comes first because it is the map: product teams ask in
  YAML (config repo), the Terraform runbook reads it and adds defaults and access, modules and
  providers build it, and Spacelift runs each stage (Foundation, Service) as a reviewed plan. Its
  lessons follow one request through that chain. Every name in it is invented.
- **Make and test a change** comes right after Terraform foundations, because that is when a change
  meets it: which repo to change, settings Terraform ignores without a word, why a plan doesn't show
  your change, then the checks from cheapest to dearest (fmt, validate and lint, `terraform test` with
  mock providers, the plan, apply and plan again), validation rules, tests you have seen fail, and lock
  files for every platform. Its lessons came out of rebuilding the platform's shape in a sandbox; the
  names are the invented world's, never the sandbox's.
- **The tutor stays in that world.** Each track module passes `setting=PLATFORM_SETTING`
  (`modules/platform_world.py`) to `module(...)`; the page adds it to every tutor request, so
  "Give me a harder one like this" asks about workspaces, stacks and service principals, not
  web apps. A test checks every platform module has it.

- **On the path page** it has its own box under the phases, one scene per module. Its lessons are
  numbered P1.1 (module 1, lesson 1) and all share one sticker shape, the octagon, so they never
  look like a phase. "Start the track" or "Continue" opens its next lesson.
- **Its own colour, teal** (`--track` tokens in `tokens.css`, for every theme). Inside the track box,
  teal stands in for the blue "current" colour: the rim, Next, and the title shape's glow (a teal
  copy of the aura). It is printed on blueprint paper and opens with the same rings and spark as a
  phase room the first time it scrolls into view. Teal is the one colour family nothing else
  uses, so the track never reads as the violet AI path.
- **Coming soon**: after each module's real lessons come its planned ones (`planned(...)` in the
  module file), faded with a dotted outline. They can't be opened; the tutor lists them as not
  built yet.
- **It never moves the path**: the Today card, "Next" on the phases and the AI path's order ignore
  track lessons. Inside a lesson the same one line shows the teal octagon and the P-number
  ("P1.3 How the platform repos fit together"), and finishing it points to the track's next lesson.
- **Order and independence**: how the pieces fit (P1), then each tool in the order a change meets
  it (Azure Databricks, Terraform, making and testing the change, Spacelift), then Troubleshooting a run, then the deeper
  workspace, access and platform modules, then The AI gateway (P10: Unity Gateway, taught for someone
  new to it, one small idea a lesson, each practice answer naming its well-architected pillar) and
  Guardrails and records (P11: what the gateway writes down, how long it stays, what the records
  miss, who may read it, the content check on every request and answer, and an agent's tools
  behind the same front door), then Run the gateway (P12: shipping a change through the eval gate,
  the kill switches fastest first, a daily audit that proves nothing drifted, and one request
  followed through every layer; its lessons are linked from the blueprint's LLMOps, kill switch
  and final cards).
  Each module stands on its own: opening a lesson further
  on only says "builds on N earlier in this module" when lessons before it *in that module* aren't
  done. Home's track box has no Continue button when the Today card already opens the same lesson.

## The running example: the HR assistant

One company runs through the lessons: staff ask an assistant about HR policy, an HR person
answers the hard questions as tickets, and the same numbers follow it from the use case card to
the production incident. They live in one place, `src/drill/content/running_example.py` (the story
in plain words, then the `HR` dict), and `tests/test_running_example.py` fails when a lesson
quotes a number that no longer matches, or when the sheet itself stops adding up. To change one:
edit the dict, then every lesson `quotes()` lists for it, re-derive the exercise cases it feeds,
and regenerate the prepared tutor answers.

## Your own use case

The graded exercises in Use case and fit, and Total cost of ownership, use the HR assistant, so
every test has a known answer. After each one the Build step offers the same thing for your own
idea, ungraded:

- **Is this a good AI use case?**: your problem, the use case in one line ("Help [who] [do
  what] so [a number] improves"), the three gates, automate or augment, and value and doable,
  which place your idea on a small 2 by 2 map. "Challenge my use case" asks the model to argue
  against it.
- **Write the use case down**: your own card (shaped like the AI Canvas: the decision, the
  action, feedback), with the open lines listed as you type.
- **Functional and non-functional requirements**: your requirements, one per line, sorted live.
- **A well-architected review**: "Ask the model to draft the review" sends your card (or the HR
  card, until you write yours) with a review prompt like the one you built.
- **Is it fit for purpose?**: your acceptance criteria, and later your pilot's results, with the go, fix or
  stop call worked out by the exercise's rule.
- **Turn your vetting into a skill** (the last lesson of Frame): the repository's Claude skill,
  `.claude/skills/vet-ai-use-case` (a `SKILL.md`, reference files and `scripts/tco.py`), in an
  editor checked against the skill rules as you type. "Run my skill on my use case" sends your
  version, with your card, requirements, acceptance criteria and the cost table worked out from your worksheet,
  to the model. In Claude Code the skill runs as `/vet-ai-use-case`.
- **Total cost of ownership**: a worksheet laid out like the bill of a RAG pipeline on Azure: LLM
  calls (answers and embeddings, pay as you go or provisioned), retrieval (Azure AI Search or
  Databricks AI Search), Databricks compute (the chunk-and-embed jobs, and serving), storage,
  people and one-off costs. The page ships no prices; each group links to the Azure pricing page
  to take them from.

**Improving the review and the challenge.** Their prompts live in `src/drill/content/review.py`
(versioned: `review-v2`, `challenge-v1`), which the page, the server and the eval all read.

- **Traces**: every draft is traced in MLflow with its feature, prompt version and a request id.
  The server checks every review by code (`drill.review_checks`: a missing pillar, a verdict, no
  Unknowns for blank lines) and attaches the results to the trace.
- **Your feedback**: under each draft, "Was this useful?" and a reason ("Made something up",
  "Missed a risk", "Caught a risk I missed"...). Served locally it goes to `/api/feedback` and onto
  the draft's trace as human feedback; everywhere it is also kept in your progress (`mine.feedback`).
- **The tutor's answers (Ask about this lesson)**: each answer has a request id, and the hero's
  portrait sits beside it (eyes open for an explanation, the blindfold for a hint or a question back),
  labelled "AI tutor · can be wrong". It ends with **Got it** or **Still stuck**: the learner's next
  step, recorded as `resolved` (true or false) on that answer's trace. Still stuck asks for a simpler
  explanation, whose trace carries `retry_of` (the first answer's request id), so the pair can become
  an eval case. On claude.ai, where there is no MLflow, the same feedback is kept in `mine.feedback`.
- **Prepared answers, so Ask is always on** (`drill.tutor_prepared`, `prepAnswers` in `page/ask.js`, which reads them from their own block in the page the first time a lesson shows Ask): the
  standard questions (what a term means, when it stops working, how to spot it going wrong, why
  not each wrong Check option, the gotcha) have answers drafted ahead by a strong
  model on Databricks and passed by a second model as judge (correct to the lesson, answers it, plain
  words, no exercise answer, makes sense to anyone). The page shows one at once, labelled "written
  ahead and checked", when the chip's words match it exactly; each keeps a fingerprint of its lesson
  and stops being served when the lesson changes. With no live tutor, Ask keeps just these questions
  and says typed ones need the live tutor. On a server the page reports a prepared answer to
  `/api/served`, which traces it (`route = prepared`), so its feedback counts like any answer's.
  `uv run drill tutor prepare --profile <name>` drafts what is missing (costs money);
  `uv run drill tutor prepared --sample 50` shows a spot-check sample, and `--check` / `--reject
  lesson_id/key` record your verdict. Each prepare run and each answer's trace link the registered drafting
  and judge prompt versions (`mlflow.linkedPrompts`); the run stops if the registry's text and the code's differ.
- **A person reviews the answers judges disagree on** (`drill.tutor_review`): `uv run drill tutor review send
  --votes FILE --failed` puts answers in the MLflow review queue `tutor-answers` (your own MLflow server, or the
  app's experiment with `--target personal`, where a queue holds at most 150, so more go to `tutor-answers-2`...), one trace each, shaped as a chat so the review screen shows
  formatted text: the question in its place in the lesson, the Check question with its right option (or, on Learn,
  the Check answers it must not give away), the house rules, then the lesson. Four questions: serve it or redraft
  it (with a comment), what is wrong (the judges' checklist rules plus "too long"), how sure, and an optional
  better answer. The judges' votes stay off the trace until a person has answered, so they can't sway them.
  `uv run drill tutor review read --apply` writes the verdicts into the prepared answers (a "no" fails the answer
  with the reasons and any better answer, for the next draft), puts each judge's vote on the trace as LLM_JUDGE
  feedback naming its `tutor_judge` version, and logs a run comparing each judge, and each rule, with the person.
  A verdict belongs to the exact text the person read: each trace carries a fingerprint of its answer text (a short
  code worked out from the text, `tutor_prepared.answer_print`), and `--apply` skips a verdict whose text has since
  been redrafted, even though its lesson and question are the same ("changed since"). The next `send` puts the
  redraft in the queue as a trace of its own, without it being named again, and without the old text's judge
  votes (the judges never read the redraft). Only a person's answer counts as the review: the judges' votes on
  the same trace never do, whenever they were logged.
- **The judge's checklist, and the checks code does instead** (`drill.answer_quality`, `tutor_prepared.JUDGE2`):
  five judges from three makers graded the same 301 prepared answers with checklist 1 and agreed 96 to 100%
  on three checks (answers it, no giveaway, standalone) but split on "plain" (undefined) and "correct"
  (written two ways at once). Checklist 2 says each thing once: "correct" becomes *no contradiction*
  (must-pass) and *within the lesson* (reported; `WITHIN_LESSON_BLOCKS` decides whether it blocks),
  "answers it" is tied to the question's own `how`, *concise* and *tone* are added, and "plain" leaves the
  judge: code now measures it (a readability grade, fillers, repeated sentences, glossary terms used
  unexplained, numbers and names the lesson doesn't contain). `prepare_one` runs the code checks before
  the judge and redrafts with the reason; `drill tutor prepared-eval --judge-version 2` and `drill tutor
  prepare --judge-version 2` grade with the candidate checklist, which the prompt registry holds as
  `candidate` next to the `production` one. Each judge setup (checklist, model, provider, mode) is a version
  of `tutor_judge` with `champion` and `challenger` aliases (`drill tutor judge-alias`).
- **Does the drafter's own uncertainty predict a judge fail?** (`drill tutor uncertainty`): each sampled
  question drafted several times on Foundry with every token's log probability, every draft judged, and
  four code signals (mean log probability, least likely token, least likely risky token, disagreement
  between the drafts) scored by a rank-based AUC against the verdict. If one predicts, it becomes a
  drafting-time flag. The judging notebook's section 19 replays the run.
- **Choosing a version of the tutor: cost, speed and quality** (`drill.tradeoff`,
  `notebooks/learning/cost_speed_quality.ipynb`): the experiment that compares ways of answering the
  standard questions (prepared answers, bigger or smaller models, and a **cacheable** prompt that puts
  the lesson and rules first, marked for the model's prompt cache, as a version to test, not a change
  to the live tutor). It scores every answer on pass rate, p95 time to first words and dollars per
  1,000 answers with the cache counted. Then it applies a rule written first: no worse than the
  baseline by more than 3 points, fast enough, then the cheapest. Today nothing is cached, because
  the request doesn't ask for it. On the Claude 5.5 models (shortest cacheable start: 512 tokens), 152
  of 174 lessons are already long enough, and all 174 with the rules moved up. On GPT models (1,024
  tokens) it's 16, or 65 with the rules moved up. The minimums and cache-read rates are per model in
  `drill.tradeoff`. The notebook teaches the method free on a labelled practice recording. Its section 10 runs
  the same idea on Microsoft Foundry (`drill.foundry_batch`). A few **inline** calls are timed, since
  only they can measure speed. The rest go as one **batch** job at about half price. A follow-up step
  then picks the job up from its MLflow run (the batch id is a run tag) in any later session. It
  matches output lines back to their requests by `custom_id`, logs the finished answers as an
  evaluation, sends one judge batch, and attaches each verdict to its trace as feedback. Batch on
  Foundry needs a `GlobalBatch` deployment, and only OpenAI models offer one. The section replays a
  real recorded run (`content/prepared_eval/foundry_batch_demo.json`) unless `RUN_LIVE` is set. The
  endpoint and deployment names come from the environment, never the repo. Its companion,
  `notebooks/learning/evaluating_the_tutor.ipynb`, checks whether a cheaper judge can be trusted.
  Both notebooks draw their charts with matplotlib, which a plain `uv sync` does not install (it
  needs Pillow, a picture library the project keeps out of its install). Open them with
  `uv run --with matplotlib jupyter lab notebooks/learning`: that adds matplotlib for that one
  session and changes nothing in `uv.lock`. Opened with plain `uv run jupyter lab`, they stop at
  `import matplotlib`.
- **Quiet signals on the tutor's answers** (`askSignal` in `page/ask.js`): with no buttons, the page
  notes what the learner did next and sends it as CODE feedback on the latest answer, once each,
  within half an hour on the same lesson: `saved` (to the study list), `asked_again` (nearly the
  same question, without a Got it), `gave_up` ("Tell me the answer" in Check, Practice or Explain)
  and `next_right` (the first try at the next question, right or not).
- **What you did next**: changing your rating, gates or card after a draft is logged as a signal
  on that draft (`changed_rating_after`, `edited_card_after`).
- **The eval**: `uv run drill review eval` asks the model to review cards with planted gaps (no
  owner, no test data, no feedback loop, vague success, nobody checking, two gaps) and scores
  every planted gap flagged, every pillar named, no verdict, and a high risk where nobody checks.
  It fails if a must-pass case fails, and logs an MLflow evaluation run. `--judge` adds a
  groundedness judge; it must quote the review word for word and code drops anything else, but
  it was tuned on these same cases, so check it against your own labels before trusting it.
  Run it before changing a prompt, and bump the version.
- **Labels and the judge**: `uv run drill review label` shows recent reviews from MLflow, one at a
  time, and asks whether each invented a fact; your answer goes on the trace as HUMAN feedback
  (`grounded`). `uv run drill review calibrate` runs the judge on everything you labelled, logs
  its verdicts (`grounded_judge`), and reports agreement and Cohen's kappa as an MLflow run.
  Label about ten a week; lean on the judge only once kappa stays above about 0.6 on 20 or more.
- **The pilot's outcome**: when you enter pilot results in "Is it fit for purpose?", the go, fix
  or stop call is attached to the review and challenge drafts that vetted that idea
  (`pilot_outcome`), so you can later see whether the vetting predicted the pilot.
- **The prompt registry**: `uv run drill review register` puts both prompts in MLflow's prompt
  registry (`use_case_review`, `use_case_challenge`; on Databricks `<DRILL_PROMPT_SCHEMA>.use_case_review`
  and so on, since the registry there is Unity Catalog), a new version only when the text changed,
  with the `production` alias on the current one. See [DATABRICKS_APP.md](DATABRICKS_APP.md) for
  how versions, traces, evals and the review cases link to them.

It is saved in your own progress (`mine` in the progress document; on claude.ai under
`data/users/<you>`, which nobody else can read) and the tutor snapshot includes it.

**The note under each form says who can read it,** and never promises more than the page
checks. Each backend answers one question, "can anyone but the learner read what is saved here?"
(`shared`, in `page/backends.js`). A server also says whether people sign in before they reach it
(`signIn`). `privateLine` picks the sentence from those two answers:

| What the backend answers | The note |
|---|---|
| No (`shared` is `false`): claude.ai, or a server that saves to its own file with nobody signing in and managers' reports off, opened at its computer's own address | "Saved only in your own progress. Nobody else can see it." |
| Yes (`shared` is `true`), and people sign in (`signIn` is `true`) | "Saved in your own progress. This app doesn't show it to other learners. The people who run this app, and managers with access to its data, can read it." |
| Yes (`shared` is `true`), with no sign-in | "Saved in your own progress. The people who run this app, and managers with access to its data, can read it." |
| Not known yet: the answer has not arrived, or no server answers | "Saved in your own progress." |

A server's answer comes from four fields of `/api/health` (`sharedServer`). It is "no" only when
all four say so: `store` is `sqlite` (the server's own file, not a shared database),
`store_fallback` is `false` (the file is not waiting to be sent up to a shared database with
`drill store push`), `app` is `false` (nobody signs in) and `team` is `false` (managers' reports
are off). A field that is missing counts as "yes". So a shared database never gets the first
sentence, even with managers' reports switched off: the people who run that database can still
read it. The managers' reports never read the use case, but the tables under them hold it
([INSIGHTS.md](INSIGHTS.md), "Privacy").

The page also looks at the address it was opened at (`ownAddress`). A server that says "no" on
all four still counts as "yes" unless that address is the computer's own: `localhost`,
`127.0.0.1` or `[::1]`. By default a server on your own computer listens on your whole network
with no sign-in ([SERVER.md](SERVER.md), "From your phone"), and with no sign-in every visitor
reads the same progress. A page opened at any other address (the computer's name on the Wi-Fi,
a tunnel) may be on another device, so it gets the third sentence and never the first.

"This app doesn't show it to other learners" is said only where people sign in: `signIn` is true
only when `/api/health` says `app` is `true`. Signed in, each person reads and writes their own
progress and nobody else's. With no sign-in every visitor is the same person to the server
(`owner_for` in `src/drill/server/identity.py`), so whoever opens the page reads the same progress,
and the note leaves that sentence out.

A form drawn before the answer arrives shows the last sentence, and the note is put right when
it does (`whereKnown`), without drawing the form again.

Two things the page does not check, where the note says more than is true or leaves something
out:

- **A server with no sign-in that other devices can reach.** By default the server listens on
  your whole network with no sign-in, so anyone on the same Wi-Fi who opens the page sees the
  same progress, the use case included. A visitor on another device is not told "Nobody else
  can see it" (the page looks at its own address, above), but three things are left. The
  person at the computer itself, at `localhost`, still reads "Nobody else can see it": the
  server knows which address it listens on, but `/api/health` does not say it. The page takes
  its own address at its word: when `localhost` is passed on to a server on another computer
  (port forwarding), the page still counts that server as this computer's own. And with no
  sign-in the note does not say that other visitors can read it too. `DRILL_HOST=127.0.0.1`
  keeps a server to this computer ([SERVER.md](SERVER.md)).
- **Traces.** A trace is the record of one request to the tutor: what was sent to the model and
  what came back. While tracing is on, drill-server keeps one for each request to the use-case
  helper (the challenge, the drafted review, a run of your skill), so it holds what you wrote.
  Traces stay on your computer unless you send them to a workspace
  (`drill tracing use databricks`); there, the experiment's permissions decide who can read
  them. A shared server sends its traces to its own experiment: keep that experiment, and the
  trace tables when they are in Unity Catalog, to the people who run the app
  ([INSIGHTS.md](INSIGHTS.md), "Privacy").

## Search

The magnifier in the top bar, or the `/` key, opens search. As you type it finds:

- **Words** from the glossary, each with its meaning and a "Where it's taught" list of the
  lessons that use it.
- **Lessons** whose title, text or function name holds every word typed, title matches first.
  Each shows its phase shape, its number (like 2.11), its module and whether it's done.
- **Your study list** items whose text, note or explanation match; choosing one opens it in
  the study list's tray.

With nothing typed it offers the six phases to jump to, the lessons you're in the middle of,
and a few example searches. Enter opens the first lesson; Escape or Close goes back to where
you were, including the phase, expanded modules and scroll position.

When nothing matches, one card says so: the paper crane, "No results for" and the words typed, a
line suggesting fewer words or a function name, and a **Clear the search** button that empties the
box and brings back the phases and the lessons to pick up.

## The study list

Select any text in a lesson, or a line of your code, to save it to the study list. It stays out
of the way: on Home it's one quiet row under the Today card ("Study list · 4 learning · 2 to
review"); on other pages a small chip in the header opens it, with a still dot when something is
due. When reviews are due, the Today card also offers them as an optional line ("Also: 2 quick
reviews · about 1 min"). Nothing floats over the page and nothing pulses. Tap the row or chip and
the list opens as a sheet; close it and it's gone. Three tabs:

- **To review**: items you marked "Got it" whose review has come round.
- **Still learning**: everything you saved and haven't marked "Got it" yet.
- **Got it**: each waiting for its next review.

Each row shows the item, the shape of the phase it came from, and four **seals** for the
reviews after 3, 10, 30 and 90 days (filled once passed, ringed for the one it's waiting for).
A saved sentence shows up to two lines, with the seals below it and their meaning in words
("Not reviewed yet", "Review 2 of 4"). Saved code stays on one line.
Opening an item shows it with its review ladder and **one** main step, which changes as you go:
**Explain it to me**, then **Quiz me**, then **Got it**. Notes, follow-up questions and a new
quiz are small links; removing it is under "⋯".

**Reviewing** happens in the focus field. **Start review** opens it, with the page's "space"
effect: one card at a time. Try to recall it first, then **Show what I saved**, then say whether
you remembered. Remembering stamps a seal (and a spark) and pushes the next review further out
(3, 10, 30, 90 days); forgetting puts it back on Learning. It ends with how many you sealed.

The search button in the tray looks through the text, your notes, the explanations and the lesson names.

With nothing saved, the tray shows the same card as an empty search: the paper crane, "Nothing is
saved yet.", how to save something, and a **Go to today's lesson** button (**Back to Home** when
every lesson is done). This shows only after the last saved item is removed with the tray open,
because the Home row and the header chip are hidden while the list is empty.

**Two copies.** On claude.ai the list lives in the artifact's database; served by `drill-server`
it lives in `.drill/drill.db`. The two cannot reach each other, so they don't sync by themselves.
Both keep items by id with a last-changed time, so they merge safely, as often as you like:

```bash
uv run drill study export study.json     # this computer's list
uv run drill study import study.json     # merge a list in: new items added, the newer copy of an item wins
```

For the claude.ai side, ask Claude Code to "sync my study lists": it reads the artifact's
`study` collection, imports it here, and writes back anything newer from this computer. Removing an
item is not remembered, so remove it from both copies. The merge rules are in
`src/drill/server/study.py`.

## Build and publish

```bash
uv run drill build-page           # checks every exercise, then writes dist/daily-drill.html and dist/data.json
uv run pytest tests/test_content.py
```

The build refuses to finish if Big-O notation (`O(n)` and friends) appears in anything the
learner reads: the wording is plain language throughout ("walks through the list once").

To also check the exercises in Skulpt, which supports less Python than CPython:

```bash
cd scripts/skulpt-check && npm install && node check_in_browser_python.js
```

Then ask Claude Code to publish `dist/daily-drill.html` to the URL above, with `blueprint.html` and the platform deck (`deck.html`) from `dist/` beside it under the same names. Home links to the
blueprint, so a publish without it leaves that link with nowhere to go. The films (`the-watch*.html`) are
still written beside the page at their own addresses. Home does not link to them, but publish them too, so that existing standalone bookmarks to them keep working. The deck is different. The page looks for `deck.html` before it offers it,
so a publish without it only hides the deck (the top bar's button, the card on Home, the story row
above the Platform lessons and the **Platform deck** links). The build writes those files as
whole documents (doctype, charset, viewport), because claude.ai serves a file beside the page exactly as given.
`dist/deck.html` is the page `/deck.html` serves, deck and course shell together (about 7 MB; a file of
an artifact may be 32 MiB), and a plain build always writes the committed deck: like the lessons, the deck in `dist/` never
comes from `DRILL_CONTENT_PACKS`. Only a `--pack` build writes that pack's own `deck/deck.html`, into
`dist/private/` with the pack's page, and that one holds a work copy's words, so never
publish it to a public place. Publishing to the
same URL keeps learners' progress, which lives in the artifact's database, not in the HTML.
The artifact declares `{"db": {"rules": [{"path": "study", "read": "owner", "write": "owner"},
{"path": "board", "read": "view", "write": "owner"}, {"path": "board/{self}", "write": "interact"}]},
"sample": {}, "user": {"scopes": ["profile"]}, "downloads": true}`; a publish that leaves
`capabilities` out keeps them. The two `board` rules are the leaderboard: everyone reads
`board/<id>`, and each person (Contributor or above) writes only their own row. The `profile` scope
lets the page show each row's name; rows store ids only, and names are looked up as the board is
drawn. Nothing checks a row before it is saved here (there is no server in between), so the page
checks every row as it arrives and leaves out a badly shaped one (`boardSafe` in `page/board.js`).

## Ask about this lesson

When an AI tutor is available, Learn, Check (once answered) and Explain end with a short
conversation about the lesson. Its suggested questions are built from that lesson, by
`askChips()` in `page.html`, so they change from lesson to lesson:

| Step | Questions |
|---|---|
| Learn | how the lesson's two key terms differ ("How is “training” different from “test”?"); when the rule stops working (LLM and RAG apps, data that changes, little data); how you'd spot it going wrong; Quiz me |
| Check | "Why not …?" for each wrong option; a harder question like it |
| Explain | "Is my sentence right?" (once you've written one); Quiz me; why the lesson's gotcha matters |

"Apply it to my situation…" puts "In my situation, " in the box for the learner to finish, so the
tutor answers for their real setup rather than an invented one. The choice follows what learners
ask most: the questions saved to the study list ("does this still hold for an LLM app?") and
common questions online (how is X different from Y, how do I tell it's gone wrong, why is this
answer wrong). Quiz me is retrieval practice, the study technique with the strongest evidence.

Each question carries its own instruction to the tutor. None of them asks about the exercise,
and two guards still stop any answer from writing the exercise's code.

## Motion

(The wider design system, its tokens and how to change them: [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md).)

Short effects mark real moments: finishing something, getting something right, fixing a bug.
They decorate what already happened and never change a lesson's order, wording or difficulty.

| # | Effect | Plays when | Length | Where in `page.html` |
|---|---|---|---|---|
| 1 | Ink bloom | You finish a lesson: "Lesson done." rises in, one ink drop blooms under it, then the result marks appear one by one | about 1.6 s | `goNext` → `doneBloom()` → `fxOn(donehead, "bloom")`. (The dark "space" still opens when you start a review.) |
| 2 | Merge | You finish a whole phase (six times on the path) | about 1.7 s | `goNext` → `fxScreen("merge")` |
| 3 | Spark | Every test passes on your first run, with no hints, the first time you solve it | under 1 s | `runTests` → `fxScreen("spark")` |
| 4 | Step slide | You move between Learn, Check, Build and Explain: the step slides in from the side you are heading to (from the right going on, from the left on Back), and the bar of the step you opened fills from the left. The new step is already there and takes taps while it moves; on a phone it slides only as far as the room beside it, so nothing scrolls sideways | 0.26 s (the bar 0.4 s) | `setStep` → `stepSlide` → `fxMove`; `.stepper.entering` (`step-fill`, `rail-light`) |
| 5 | Curtain | Your first keystroke in an exercise | 0.6 s | editor input → `fxScreen("curtain", …, cover)` |
| 6 | Heal | Tests pass after a run that failed | about 1 s | `runTests` → `fxOn(result, "heal")` |
| 7 | Smoke | You spot a gotcha | about 1 s | `answerGotcha` → `fxScreen("smoke")` |
| 8 | Charge | Your first practice of the day lights today's dot; day 7 of a streak bursts | 0.5 s | `renderTop` (`.week i.lit`, `.burst`) |
| 9 | Grade | Every few lessons the done screen promotes you (Grade 4, 3 at 10, 2 at 25, 1 at 50, Special at 90) | 1.2 s | `showDone` (`.promo`), `GRADES` |
| 10 | Seal | A right answer in Check: the seal stamps its letter, the option lifts a little and glows green, and the other options step back. A wrong answer shakes the option you pressed. Both play once, on the press; a later redraw is still | 0.5 s (the shake 0.3 s) | the Check click → `checkPick` → `checkFeel` (`fxOn(option, "seal")`, `fxMove`) |
| 11 | Energy flow | A row travels into the machine's function box | with each row | `machineRender` (`.mtok.fly`) |
| 12 | Unveil | A hint opens | about 1 s | `hint` → `fxOn(note, "unveil")` |
| 13 | Room | You change phase on Home: the tab slides over, the page's words follow it, rings ripple from the title shape and a red-black spark runs along the top edge. Once per visit, the path's line first fills to where you are | 0.3 s (about 1 s the first time) | phase tab click → `phaseFx` → `fxMove` + `fxOn(book, "room", …, shape)` |
| 14 | Done tick | The done screen opens: the tick writes itself, a ring draws round it, then one ring pulses out. The score's pills arrive one after another, and the sticker lands | about 1.1 s | `showDone` (`.donecheck`, `.dring`), `resultPills` (`.respills`), `.newstk svg` |
| 15 | Placed word | You pick the right word in Explain: it settles into its gap with a small bounce (the spark still plays on it) | 0.16 s | `clozePick` → `fxMove` |
| 16 | Clue | You ask for a clue in Check, Practice or Explain: it slides down into place under the verdict | 0.26 s | `revealFeedback(pane, true)` → `clueIn` → `fxMove` |
| 17 | Hearts | For an honoured guest only ([CONTENT_PACKS.md](CONTENT_PACKS.md), "Honoured guests"): hearts jump out once when the welcome first shows the guest, and when the gift is pressed; three small hearts pop from the tick of a right answer in Check | 1.6 s, 1.3 s and 1.4 s | `guestOpen`, `guestTake` → `guestBurst`; `guestRight` → `fxOn(verdict, "love")` in `page/guest.js` |
| 18 | The way in | You press the welcome's button for a lesson of the Frame phase: the street comes closer, the paper crane goes in at the lesson's window, and its light clears over the lesson, which is already open. A press, a key, the wheel or a hidden tab ends it | 1.5 s the first time, 0.36 s for a lesson opened before | `streetOpen` → `streetFly` in `page/street.js` (its own layer, `.st-fly`, not an `fx` one) |
| 19 | The light comes on | The done screen of a `use-case` lesson opens: its hotel window flickers, then stays lit | 1.6 s | `streetDone` in `page/street.js` |
| 20 | The map turns | You pick the right corner in part 7 of the first lesson's story: the glass map turns until only its height shows, so two ideas are seen to be equally valuable, and turns back. The other two ideas land after it | 1.8 s, then 0.4 s | `storyAim` in `page/scene-story.js` (`.story-turn`) |
| 21 | A message turns over | You press "Look through the messages" in part 4: one message lifts from the pile, turns over to show what was given back and sinks in again. Then the paper tag lands | 3.15 s, then 0.4 s | `storyAim` in `page/scene-story.js` (`.story-sheet`) |

Grades are worked out from lessons done, so nothing new is saved and they can't disagree with progress.

Two things loop while their screen is open, outside the effects above: the soft ring round the gap you are
filling in Explain (`gap-pulse`), and Light's ink flame on the primary button (`ink-flame`). A loop may only
change opacity and transform, which the browser draws without repainting; `tests/test_page_feel.py` checks
these two. Home's welcome has more loops under the same rule (its picture drifts, its rim
light breathes, a band of light crosses the picture, rain falls, the hero breathes and blinks), and Home's parts arrive in order when it opens:
see [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md), "Home's opening"; `tests/test_home_opening.py` and `tests/test_welcome.py` check them. An honoured guest's hearts, beating orb and gift loop under the same rule (`page/guest.css`; `tests/test_guests.py` checks them). The older glows that still animate a shadow or a filter are listed in
[DESIGN_SYSTEM.md](DESIGN_SYSTEM.md), "The looks".

**How it's built.** Timings (`--dur-*`), curves (`--ease-*`) and effect colours (`--fx-*`) are
tokens in `tokens.css`, set for every look. The looks are the rules between `/* fx: start */`
and `/* fx: end */` in `page.html`. Every effect is played by one of three functions:

- `fxScreen(name, html, at, cover)`: over the screen, centred on the element `at` (or, with
  `cover`, only over the part of `at` you can see). One at a time: a new one replaces the last.
- `fxOn(el, name, html, at)`: inside one element, clipped to its box; with `at`, centred on that
  element (`--x`, `--y` in the effect's own box).
- `fxMove(el, frames, dur, ease, delay)`: the element itself moves, with the Web Animations API, and is left as it
  was. `dur` and `ease` name tokens (`--dur-step` and `--ease-out` if left out); `dur` may be a number of
  milliseconds where no token is close. With a `delay` in milliseconds the element waits in its first frame;
  a delay below zero starts part-way through (Home's opening uses both).

**The promises,** checked by `tests/test_content.py`:

- An effect never takes a tap (it ignores the pointer) and never blocks the next step: the
  page has already moved on underneath it.
- It removes itself when its root's `fx-end` animation ends, or after 4 seconds if that never
  comes (a hidden tab, say). Nothing is left behind: no elements, timers or listeners.
- Nothing loops or blurs, and moving parts use transform and opacity, which phones draw cheaply.
- Nothing plays when the tab is hidden. Motion is for everyone: there's no Motion switch, and the device's reduced-motion setting isn't followed. That was the owner's choice (2026-10-15), knowing it fails WCAG 2.2.2 for the looping glows and embers; opening a trust mark still rests its embers.
- An error inside an effect is caught, so it can't break the step it decorates.

**Adding an effect:** put its markup in `FX`, its rules (`.fx-<name>`, keyframes named `fx-…`)
in the fx block with a `--hold` for how long it stays, and call `fxScreen` or `fxOn` at the
moment. Add a row to the table above. To look at one frame by frame, pause it partway with
`document.getAnimations()` in the browser console.

## Trust marks

Where a lesson's Learn text touches responsible AI, privacy or governance, a small ember sits
right after the words that matter. Tapping it opens a tooltip: the trait of trustworthy AI it
serves (NIST AI RMF's seven), the NIST reference, a perspective (why this matters for trust) and
one tip, with a row of seven dots for the traits the learner has practised (a trait counts once
any lesson with that trait is done). Notes tagged `tevv` also show a TEVV chip: NIST's name for
the testing whose record is evidence (experiments, eval runs, registries).

- The notes are `content/trust.py`, keyed by lesson id. Add one with `trust(trait, phrase=...,
  view=..., tip=..., rmf=..., tevv=...)`. The phrase must appear once in the Learn text and not
  cut through `**bold**` or backticks; `tests/test_content.py` checks this. One note per lesson,
  and only where the lesson really is about trust.
- A mark you haven't opened gives off embers and pops in with a burst each time the Learn step
  shows it; once opened it rests, remembered on this device (`drill-trust-seen`).
- Colours are `--mark` and `--mark-glow` in every look: a pale light, apart from the blue of
  "next" and the violet of the path. The styles sit with the lesson styles (`.trustmark`,
  `.trustpop`, keyframes `tm-…`), not in the fx block: the mark is part of the page, not a
  passing effect.

## Lesson diagrams

Some ideas are a shape before they are a sentence: a trace is a tree, a circuit breaker is three
states, a split is a table. Where that is true, the Learn step shows one picture, drawn by the page
from data in `content/diagrams.py`, in the app's own tokens, so it follows Dusk and Light and fits a
phone. The shapes are the ordinary ones the learner will meet at work, and each picture is drawn
from the lesson's own example, so picture and text tell one story.

- Five kinds, one page function each (`page/diagrams.js`): `flow` (boxes and arrows; one box may
  open up with detail lines, the last may split into shares), `tree` (rows with a bar each, to scale:
  a trace, workers over time, tokens per helper), `graph` (boxes on a small grid with labelled
  arrows: a state diagram, stacks that depend on each other), `table` (one column may be pills) and
  `chart` (lines, bars or dots over two axes, a dashed reference line, one marked point).
- Add one with `diagram(kind, caption=..., callouts=[...], after=n, **data)`; `after` is the Learn
  paragraph it follows. The caption says in plain words what the picture shows and the callouts are
  the numbered notes; the page draws the numbers on the picture and the list under it, so a screen
  reader gets the same explanation.
- Colour keeps its one meaning: `accent` for the one thing the lesson is about, `hint` for the
  callout numbers (amber circle, text in the page background, the walkthrough's pair, so it reads in
  Light too), ink and lines for everything else.
- A picture can do more than sit still, where that helps. `steps=[{"now": ..., "say": ...}]` makes
  it a step-through: Back and Next move the blue box along a flow, between a graph's states or down
  a tree's rows, and each step's `say` replaces the caption (the retrieval flow, the circuit breaker
  run from its own sample case, the stacks that run after a change, the YAML field's five stops).
  `play=True` on a tree whose bars are time grows them in once, in time order, with a Replay (the
  trace, the workers against the timeout). `live=True` draws the same kind of picture in Build from
  what the learner's function returned on the example (`LIVE` in `page/diagrams.js`, one drawing per
  lesson id), so a wrong answer is something you can see. A `pair` is two small pictures, `before`
  and `fixed`, for a spot-the-difference lesson (leakage, splits that move, a hot key salted).
- `tests/test_diagrams.py` checks the shapes, that the numbers on the picture match the notes, that
  every `live` diagram has its drawing and that every label on a picture also appears in the
  lesson's words, its example, its exercise's sample case, its caption or its callouts.

## Sticker callbacks

The course teaches some foundations once, early, and then uses them quietly: gathering requirements,
functional and non-functional requirements, the well-architected pillars, the
acceptance criteria and must-pass cases (all in Frame), leakage, precision and
recall, cost per finished task, tokens that grow every step, the baseline and its controls,
deciding before the runs, a real win or luck, reading a trace, prompt injection, never trusting
model output, least privilege, retries, idempotent writes, reading a Terraform plan. Where a later lesson uses one, the sticker
the learner earned in the lesson that taught it sits right after the phrase. Tapping it opens a
card under the paragraph: the idea in a few words, what it means here, and "Revisit" with that lesson's number (worked out from its id, never written in). If that
lesson isn't done yet, the sticker is a dashed outline and the card offers it instead. Teachers
call this a spiral curriculum.

After Learn, a lesson may ask one **Look again** question that uses the earlier idea: a wrong pick
is crossed out and the clue shows, then the answer is one tap away. Right on your own lights the
sticker on the card. It is practice only: the result card and the Check step never read it.

- The data is `content/callbacks.py`, keyed by lesson id. Add one with
  `callback(to, phrase=..., idea=..., here=..., again=ask(...))`. `tests/test_callbacks.py`
  checks: one or two per lesson, at most one Look again; `to` comes earlier (the path, then the
  track); the phrase appears once in the Learn text, doesn't cut through markup and doesn't overlap
  the trust mark; the Look again question has three options, a clue that doesn't give it away and
  no right answer that stands out by length.
- Leave "a person decides" and privacy to the trust marks, so the two never double up.
- Colour says which route the idea came from: `--path` (violet) for the AI path, `--track` (teal,
  and the track's octagon sticker) for the Platform track. A sticker not opened yet glows softly;
  opened, it rests, remembered on this device (`drill-cb-seen`). Look again picks are saved in
  `lp(id).again` and merged like the rest of a lesson's progress.

## Adding a lesson

Open the module's file in `src/drill/content/modules/` and add a `lesson(MODULE, ...)` call
where it should appear. Copy a neighbour; every field is named. In short:

- `title` and `learn`: the heading and the paragraphs to read (backticks for code,
  `**bold**` for a term).
- `example`: a caption and a few lines showing the idea.
- `check`: a multiple-choice `question(...)`, with `answer` as the index of the right option
  and `why` shown after answering.
- `angle` supplies the Explain step with the `pattern` name, the plain-language `text` and
  a sentence to `say` out loud. The app builds one exercise per lesson. The separate
  command-line tutor still uses its own problem bank.
- `stack`: optional, the same idea in Databricks, LangGraph, LangChain or MLflow.
- `checked` and `sources`: the day (`'2026-10-12'`) you checked the lesson's facts, and the
  pages you checked them against (`source(title, url)`). Required for lessons about products that
  change often (the Databricks modules); welcome on any lesson. See "Keeping content current".
- `exercise`: the `prompt`, `starter`, `solution` and `cases` (mark one `sample=True`), the
  `guided` scaffold with `___` blanks and the matching `fills`, and the Learn panel
  (`concepts`, `byhand`, `why`, `gotchas`).
- `machine`: optional, for an exercise that sorts rows into groups (the first argument is
  a list of dicts, and the sample case returns one list per group holding exactly those
  rows). `machine(bins=[...], who=[...], label_field=... or label_arg=..., leak_arg=...)`
  draws the Build step's "Watch the rows" card: the example's rows travel through the
  function into named bins (four bins make a 2 by 2 map), with a replay slider, a table per bin and, with `leak_arg`, a
  check that no value of that field lands in two bins. `split_by_key` and `validate_rows`
  use it; `tests/test_content.py` checks each machine fits its example.
- Judgement lessons use `practice` too (below). Lesson 1.1 asks "Where does this idea land?" once
  per idea, with the idea in a quote box (`evidence('claim', who=..., text=...)`), five places to
  choose from, a clue first, then the answer. Its wrong-pick lines are worked out from each idea's
  facts (`_wrong` in `modules/use_case.py`), and `tests/test_content.py` checks every answer matches
  the Python solution's. (The older drag-and-drop sorting board was retired for this, so every
  judgement task works one plain question at a time.)

Every exercise whose example takes a list of rows also shows those rows as a table, and,
after a run, your result for the example beside the expected rows when it returns rows.

Then `uv run drill build-page`. It runs the solution and the filled-in scaffold against the
cases, so a lesson that cannot be solved never reaches the page. A new chapter is a new
file with its own `MODULE = module(...)`, plus its id in `PATH` (or a track in `TRACKS`) and in one `LIFECYCLE` stage.
A hyphen in the id becomes an underscore in the file name: `agent-teams` lives in
`agent_teams.py`.

Keep the wording plain and the page quiet: no Big-O, and visuals only where they replace
text.

## Keeping content current

Databricks, Azure, MLflow and LangGraph rename and move things often (in 2026 alone: Asset
Bundles became Declarative Automation Bundles, Genie spaces became Genie Agents, Vector Search
became Databricks AI Search, AI Gateway became Unity Gateway, Azure AI Foundry became Microsoft
Foundry, serverless budget policies became usage policies, and in October the Knowledge Assistant
and Supervisor Agent templates became legacy, with Genie Agents and the Agent Bricks CLI in their
place). So a lesson records **when** its facts were last checked and **against what**:

```python
lesson(MODULE, 'masked_columns',
    title='ABAC: policies that follow tags',
    checked='2026-10-12',
    sources=[source('ABAC policies', 'https://docs.databricks.com/aws/en/data-governance/unity-catalog/abac/policies')],
    ...
```

The page shows "Checked against the docs on 12 Oct 2026" under Learn, with the sources one tap
away. Lessons with no date of their own show "Content as of 12 Oct 2026", the day dates were
first tracked (`CONTENT_DATE` in `src/drill/content/freshness.py`). After 180 days a sourced
lesson's note turns amber and says names and steps may have changed. A lesson with no sources
never ages: nothing in it was checked against a page, and the facts that go out of date live in
the sourced lessons, so `drill content stale` lists only those.

**To find what needs a look:**

```bash
uv run drill content stale          # lessons checked over 180 days ago, with their sources
uv run drill content stale --all    # also the fresh ones
```

**To update a lesson:** open each source, compare it with the lesson's Learn text, stack box,
gotchas and exercise wording, fix what moved (keep the old name once, "formerly ..."), then set
`checked` to today and add any new source. Run `uv run drill build-page` and `uv run pytest`.
Only change the date when you actually checked: a date says "true as of this day".

**To add new content:** a new lesson in an existing module, or a new module (see "Adding a
lesson"), dated and sourced like the above. Private or company-specific material goes in a
content pack instead (`docs/CONTENT_PACKS.md` once that lands), which has its own dated evidence.

