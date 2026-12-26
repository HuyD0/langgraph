# The front end: how the page is built, and how to change it safely

The front end ships as one file, `dist/daily-drill.html`: styles, markup and JavaScript, with no
framework and no build tools beyond `uv run drill build-page`. That keeps it publishable as a
single claude.ai artifact and servable by `drill-server` unchanged. Its source is
`src/drill/content/page.html` plus the sections kept in their own files under
`src/drill/content/page/` (see "Parts", below). This page explains how
it is organised so you can find things, change them and leave them as tidy as you found them.

New to front-end code? Start with the course, [course/inside-page-html.html](course/inside-page-html.html)
(published at https://claude.ai/artifact/TYnPBikbTkiCJoGLdkQ9Ws): 19 short lessons built on this page,
with live exercises, how to guide an AI through changes here, and how to use the design system.

Read with: [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) (tokens, rules, looks), [PAGE.md](PAGE.md)
(what each feature does, for the learner) and [SERVER.md](SERVER.md) (the `/api/*` it talks to).

## How the page is made

```
modules/*.py ──build_data()──▶ JSON ─┐
tokens.css ──────────────────────────┼─▶ page.html ──render_page()──▶ dist/daily-drill.html
page.html (template) ────────────────┘    /*DATA*/{}, /*PREPARED*/{} and /*TOKENS*/ are replaced
```

- `build.py` turns every lesson into plain data and inlines it at `/*DATA*/{}`; `tokens.css` goes
  in at `/*TOKENS*/`; each part in `page/` goes in at its `/*INCLUDE page/<file>*/` line. Nothing
  else is generated.
- The tutor's prepared answers are about two fifths of the content and only Ask reads them, so the
  build keeps them out of `D`. They go in at `/*PREPARED*/{}`, a block after the script that the
  browser keeps as plain text (`<script type="application/json" id="prepData">`), and
  `prepAnswers()` in `page/ask.js` reads it the first time a lesson shows Ask. In both blocks every
  `<` is written as `\u003c`, so no text can end a script block. The page is still one file.
  The block is the last thing in the page, so a lesson can be open before it arrives: when the page
  has finished loading, `askArrives()` adds Ask to the open step and leaves the rest of the step
  alone. It never calls `setStep`, which would put the Learn picture back on its first step and
  close a note the learner had opened.
- The page reads its content from that data (`D`, then `LESSONS`, `MOD`, `ORDER`, `TRACKS` ...).
  **Never hard-code lesson text in `page.html`**: put it in the module file, and add a field to
  `build_data()` if the page needs something new.
- The same file runs in two places. `claudeBackend()` (claude.ai: the `sample` and `db`
  capabilities) and `localBackend()` (`drill-server`: `/api/*`) give it one interface, chosen at
  boot. A feature that saves or asks a model goes through that interface, never `fetch` directly.
  Inside `localBackend()` every request to the server goes through one function, `apiFetch`, with a
  **relative** path (`api/health`, never `/api/health`), so the page works at `/` or under a prefix
  such as `/drill/`. `apiFetch` is a plain `fetch` unless the server asks for a sign-in token and the
  served page carries a helper (`globalThis.drillAuth`); then it adds the token and signs in once on a
  401 ([PORTING.md](PORTING.md#sign-in-from-your-own-identity-provider)). Links and pictures are
  relative for the same reason; `tests/test_identity.py` fails on one that starts with `/`.

### Check the assembled page

CodeQL scans the JavaScript parts and a temporary `codeql-page.html` built with
`page_source()`. This lets it follow a saved selection from the editor through local storage
to the Notebook, even when those steps live in separate files. It needs no account or live data.
To check a reported line, compare the same commit and file. The template, the assembled
scripts and the published page have different line numbers. For a
[DOM text warning](https://codeql.github.com/codeql-query-help/javascript/js-xss-through-dom/),
keep the first and last steps from **Show paths** as well as the commit.

Treat synced progress as input. Use `savedCount` to bound review positions and hint counts,
pick marks from `MARKS`, and use `esc` on text and quoted HTML attributes. Resolve a clicked
lesson or practice ID against the course before using it. The checks in `test_page_safety.py`
and `test_share.py` cover malformed saved progress and valid results. Keep the test fixtures
in a full CodeQL scan. A mock storage implementation can link reads and writes that use
different keys. Encode text in the result card even after validating a saved number.
Check the main branch scan after merging because a pull request can report fewer paths.

## The four layers, top to bottom

| Layer | Where | Rule |
|---|---|---|
| Tokens | `tokens.css` | Every colour, font and timing. Change values here, not in rules |
| Components | `<style>` in `page.html` | Use `var(--token)` only; a test checks every name exists |
| Markup skeleton | the `<main>` views: `home`, `project`, `lesson`, `done`, `search`, `board`, plus the Notebook drawer, the pocket sheet and toasts | Mostly empty containers that JavaScript fills |
| Behaviour | the big `<script>` | Sections marked `// ---------- name ----------` (map below) |

## How the script works

It's deliberately simple, and every feature follows the same three steps:

1. **State is plain objects.** `progress` is everything saved (lessons, solved, days), with
   `lp(id)` for one lesson's record. Save with `saveProgress()`; it syncs through the backend.
   Each account save reads the account copy first and, when another tab or device saved since this
   one last did, merges the two (`mergeSince`). What only ever grows is joined: lessons, solved
   exercises and study days are never taken away, a lesson done in either copy is done, and the
   further step counts. What a learner can change back (a lesson's other parts, such as its Check
   attempts and its sentence; a gotcha; where they are; the leaderboard switch) carries a stamp in
   `progress.stamps`, given when the change is saved on the device (`noteChanges`), and the newer
   change wins, as a whole. A stamp is the time, but always later than any stamp already seen, so a
   device with a wrong clock can't win for ever. The device keeps what it last stamped beside its
   progress (`drill-progress-stamped`), so an old copy there claims only what really changed there.
   So a reset stays reset, and a save that lands late with older values loses once each tab has
   saved again. A failed save says so once ("Not saved to your account yet...") and tries again,
   and a failed first read is tried again with the next save (`connectProgress`); the leaderboard
   row waits for that read. Never write the account copy before it has been read. `tests/test_progress_sync.py` runs this code with two and three tabs.
   `cur` is what's open now (`{ kind, id, p, step }`). Short-lived state for one feature lives in
   one small object next to its code: `CLZ` (Explain gaps), `M` (the
   machine), `rv` (review).
2. **Render the part that changed.** Home and lesson completion use `replaceChildren`.
   `uiNode` appends strings as text, so a learner's own words cannot become markup.
   Assign button IDs with `dataset`. For existing HTML helpers such as `learnPane()`,
   `checkPane()` and `renderPocket()`, encode every text or attribute value with `esc()`
   or use `md()` for lesson text that allows **bold** and `code`. Only pass rendered
   markup from these helpers to `innerHTML`. Never insert raw strings.
3. **Events are delegated.** One `document` click handler, in the `events` section, routes on
   `data-*` attributes: `data-open="<lesson id>"`, `data-step`, `data-opt`, `data-clz` and so on.
   To add a button, render it with a new `data-` attribute and add one line to that handler.
   Feature-local handlers (`#pkTabs`, `#items`, the editor) follow the same pattern.

Small helpers used everywhere: `$(id)` is `getElementById`; `ic(name)` draws an icon from the
sprite (`<symbol id="i-name">`); `fxScreen` / `fxOn` / `fxMove` run effects through the motion
engine, which skips effects in a hidden tab (motion is for everyone: docs/DESIGN_SYSTEM.md rule 6).

## Map of the script

Find a section by searching for its marker, `// ---------- <name> ----------`:

| Marker | What it holds |
|---|---|
| `motion: short effects for real moments` | The `FX` markup and the `fxScreen` / `fxOn` / `fxMove` engine |
| `Python literals and test harness` | Running the learner's code with Skulpt and checking the cases. `loadPython()` fetches Skulpt's two files the first time Python is needed (Run tests, a quick code task, a project step), never while the page opens. A fetch that fails or takes longer than `PY_WAIT` gives the buttons back and shows `PY_MISSING`; the next press tries again |
| `progress (account when signed in, this browser otherwise)` | `progress`, `lp`, saving, streak days |
| `home: the learning path` | `renderHome`, `todayLesson`, `lessonSteps`, phases, stickers, hover card and the platform track |
| `the welcome` (`page/welcome.js`, `page/welcome.css`) | The top of Home: the layered scene (`welcomeScene`, `WL_SCENE`), its words (`welcomeWords` decides them, `welcomeSay` draws them), today's four steps (`welcomeRoute`), the three picture cards (`welcomeCards`), the six cities (`welcomeCities`), the scene leaning with the pointer (`welcomeLean`) and its opening (`welcomeOpen`). See "The welcome" below |
| `the street` (`page/street.js`, `page/street.css`) | The welcome's scene while Home is about a lesson of the first phase: the painting in two planes (`streetArt`), a hotel window for each lesson of `use-case` (`ST_WINDOWS`, `streetLights`), the flight into it (`streetOpen`, `streetFly`) and its light on the done screen (`streetDone`). See "The street" below |
| `build it for real` | The "with the real libraries" notebook panel |
| `your own use case: the thread through Frame` | The own-idea panels (`MINE_PANELS`, `renderMine`), and the note under each form on who can read it (`privateLine`, from the backend's `shared` and `signIn`; set right by `whereKnown` when the backend answers) |
| `feedback on drafted reviews and challenges` | Thumbs and reasons on AI drafts |
| `search: lessons, glossary words and the study list` | The search view |
| `empty screens: one card for every "nothing here"` | `emptyState({ title, line, label, go })` returns the card as nodes, with every word set as text (so typed or saved words are never markup); `emptyGo(go)` is what its button does (`clear` empties the search box, `today` closes the Study list and opens today's lesson). Search with no results and the Study list with nothing saved use it. **In `page/empty.js`** (its styles sit in `page.html`, last in the main `<style>`: they include the two crane pictures, and a part cannot include another part) |
| `views` | `show(view)`, `openLesson`, `setStep`, the bottom bar `renderFoot`, `goNext`; `lessonLine` fills the 3px progress line under the top bar inside a lesson; `openHashLesson` opens the lesson a link names (`#<lesson id>`), or Home at a track's room (`#track-<id>`) |
| `walkthrough: a tool's screens, redrawn with numbered callouts` | `walkHtml`, `SL_VIEW`: Spacelift run screens drawn from lesson data (`screen(...)`) **In `page/walkthrough.js`** (styles: `page/walkthrough.css`) |
| `picture cards: a lesson's Learn step as short cards` | `cardsLearnPane`, `PC_PIC` (one function per kind of picture), drawn from lesson data (`card(...)`); `learnPane` hands over when a lesson has `cards` **In `page/cards.js`** (styles: `page/cards.css`) |
| `a story in painted scenes: a lesson's Learn step told in a few short parts` | `storyLearnPane` draws the stage and the panel from lesson data (`beat(...)`); `learnPane` hands over when `storyShown(id)`. `storyDraw` changes only the panel, the tags and the camera, so the painting is never redrawn and the camera can travel. `STORY` holds the part for this visit; `storyRunning(id)` keeps the bottom bar quiet until the last part, `STORY_SETTLE` ignores a forward press that comes too soon after new words, and `storySwipe` answers a swipe that starts on the story: right is the part before, left does nothing until the last part. The camera is three numbers in CSS (`--x`, `--y`, `--z`), one rule per `data-camera`. Two parts turn something flat with CSS 3D: `storyPick` and `storyAct` pass `fresh` through `storyDraw` to `storyAim`, which adds `.story-turn` or the sheet and marks what is there only for that moment with `.story-once`; `storyStill` takes it away when it ends, when Continue is pressed halfway, and when the screen is left. The finished picture is the flat one, so nothing is missing if it does not play. The map's `perspective-origin` is the height of its two markers (25% + 1.5px, from the insets of `.story-corners`): change them together, or one idea looks more valuable than the other. After an answer `storySee` scrolls only as far as Continue needs to clear the bottom bar, so the picture that moves stays in view. Limit: at 320 by 640 the reply is so long that the map's top half, with its two markers, is still under the top bar while it turns; the reply says the same in words. What the map's four corners mean is also in the passage for a screen reader (`.sr`), because the picture is hidden from it. **In `page/scene-story.js`** (styles: `page/scene-story.css`; its seven pictures are included in `page.html`, and the two suitcases' are asked for one part before they are shown) |
| `your result` | The result card on the done screen: the marks each step leaves the first time through (`firstMarks`, `finishMarks`, `resultOf`), the picture Share result copies (`resultPng`, `sharePicture`) and Copy as text (`shareText`). The Notebook's Results tab (`renderResults`). **In `page/share.js`** (styles: `page/share.css`) |
| `the phase banner` | The strip of line art at the top of Home's phase room: a horizon per phase (`HZ`, `HZ_MARKS`, `hzScene`), the energy layer (`HZ_ENERGY`) and the cursed spirit that weakens as the phase's lessons get done (`hzSpirit`, `hzCurse`; finishing the phase breaks it up), and a white-haired, blindfolded hero in glowing outline with three stages that follow progress (`hzStage`: calm with one eye glowing under the lifted blindfold, the sign at his lips with cyan rings and a red one, arms open in a field of stars with cyan circles and galaxies) and a small touch per phase from his hand (scan, thread, blue and red orbs, measuring arcs, beam, halo) (`hzSorcerer(..., pose, unveiled)`, `hzHero`). Tapping the hero lifts his blindfold (cyan eyes, a flared aura) until tapped again (`hzAwake`, the banner's `data-awakened`). The platform track has its own teal banner (`hzTrackScene`, `hzTrackCurse`: an octagon ward drawn a little more with each lesson) and its own spirit, the drift stack (`hzDriftStack`). `hzCoach` draws the board's line portrait and `hzFigure` draws the phase stance on the done screen. `horizonHtml` in the room, `horizonDraw` after each Home render and, with the phase you came from, to morph the hills; tapping it strikes the spirit, or toggles the blindfold when the tap is on the hero (`horizonStrike(band, event)`). Decorative only (`aria-hidden`). **In `page/horizon.js`** (styles: `page/horizon.css`) |
| `trust marks` | The ember after trust phrases in Learn and its tooltip (`withTrust`, `openTrust`, `growPop`); notes in `content/trust.py` **In `page/trust.js`** (styles: `page/trust.css`) |
| `lesson diagrams` | One picture in Learn, drawn from lesson data: `diagramHtml` and one `dg<Kind>` function per kind (flow, tree, graph, table, chart, pair); step-throughs, one-shot play, and the live picture in Build (`LIVE`, `livePic`). Data in `content/diagrams.py` **In `page/diagrams.js`** (styles: `page/diagrams.css`) |
| `sticker callbacks` | An earlier lesson's sticker after the phrase that uses its idea, and its card (`cbMarkHtml`, `cbPopHtml`, `openCb`); `withTrust` places both. The Look again card after Learn (`againHtml`, `againStep`, saved as `lp(id).again`). Data in `content/callbacks.py` **In `page/callbacks.js`** (styles: `page/callbacks.css`) |
| `step panes` | `learnPane`, `checkPane` (the Check questions one at a time: `checkQs`, `checkState`, `checkPick`, `checkHelp`), the Explain gaps (`clozeHtml`), `anglePane`. `lessonCoach` places a single still portrait beside the reply in Check, Explain and Practice. Ask uses the same sheet. `checkClue` supplies help for older questions |
| `spot the gotcha` | The gotcha challenge in Explain **In `page/gotcha.js`** (styles: `page/gotcha.css`) |
| `ask about this lesson` | The tutor chips and answers: the hero's portrait beside each answer, Got it / Still stuck (`askGot`, `askStuck`), the quiet signals (`askSignal`), and prepared answers served with no model (`prepAnswers`, `prepFor`, read from the `#prepData` block on first use; keys from `askChips`, matched by `drill.tutor_prepared.chips`). **In `page/ask.js`** (styles: `page/ask.css`) |
| `the coach, everywhere` (`page/coach.js`, `page/coach.css`) | The coach outside a lesson: where his round button sits (`coachScreen`, `coachPlace`, `coachSync`), the questions for each screen and their answers written from saved progress (`coachChips`, `coachDay`), the drawer (`coachOpen`, `coachAsk`, `coachVerdict`, `coachAskLive` for a typed question), and the three moments he may speak first (`coachMaySpeak`, `coachSpeak`). See "The coach, everywhere" below |
| `an honoured guest` (`page/guest.js`, `page/guest.css`) | What one named person sees, and nobody else: the check of what the server sent (`guestClean`), the words on the welcome (`guestWords`, `guestSay`), the hearts, the plate and their arrival (`guestScene`, `guestOpen`, `guestTake`), the other moments (`guestRight`, `guestDone`, `guestLine`) and the guest's own switch (`guestSettle`). See "An honoured guest" below |
| `music` (`page/music.js`, `page/music.css`) | Two clips, off until the learner turns them on: a calm loop while Home's scene is on screen and the drop when a lesson is finished for the first time (`musicWants` decides, `musicSync` applies it). The button on the scene (`musicButton`) and the Settings switch share one choice, kept on the device. The clips are `page/music-calm.m4a` and `page/music-done.m4a`, cut from a track made with Google's Gemini (an AI); drill-server sends them from `/music/` only when they are played |
| `build step` | `loadProblem`, the editor area, running tests |
| `practice questions` | Build as a decision or reading real evidence: YAML, plans, runs, traces (`QF`, `qfRender`). Options are shuffled in a fixed order per question with the Check step's `checkOrder`; a lesson with practice questions calls the step Practice (`stepNames`). **In `page/practice.js`** (styles: `page/practice.css`) |
| `tables of rows` | `isRows`, `rowsTable`: an example's list of rows shown as a table, and after a run your result beside the expected rows |
| `the machine` | Rows travelling through the learner's function. Leaving the lesson stops its replay; a demo that was still playing is ended there too (`machineDemoEnd`), so its button works when the learner comes back. **In `page/machine.js`** (styles: `page/machine.css`; its Dusk glow stays with the motion rules in `page.html`) |
| `hints, review, solution` | Hint levels, code review, showing the answer |
| `typing shortcuts for touch screens` | `PY_WORDS`, `SNIPPETS`, `SYMBOLS`: the word and symbol keys that replace the bottom bar while typing code on a phone |
| `the leaderboard` | The weekly board: points from the marks (`boardWeek`, `boardRow`), your grade league (`boardLeague`), last week's seals (`boardSeals`), the daily trial (`trialLesson`, `trialHtml`), the Home card (`boardCardHtml`), the done screen's line (`boardDoneLine`) and the board screen (`renderBoard`, `main#board`). The backend's `board` lists, saves and leaves (`page/backends.js`). Rows come from other people, so each one goes through `boardSafe` as it arrives (in `boardRefresh`) and a badly shaped one is left out. **In `page/board.js`** (styles: `page/board.css`) |
| `notebook` | The drawer: Glossary, Results (`renderResults` in `page/share.js`), Speed, Settings (Look, What Home shows next, and the leaderboard switch). **In `page/notebook.js`** (styles: `page/notebook.css`) |
| `study list` / `the pocket` | Saved items, the pocket sheet, spaced review. **In `page/study-list.js`** (styles: `page/pocket.css`, `page/study-list.css`) |
| `selection toolbar` | Save or explain selected text. **In `page/selection.js`** (its styles sit in `page/study-list.css`: the toolbar saves to the study list) |
| `editor` | Auto-indent, Tab, the symbol keys on phones |
| `events` | The one delegated click handler |
| `backends` | `claudeBackend()` and `localBackend()`, each saying `shared` (can anyone but the learner read what is saved here; a server's answer is `sharedServer()`, from `/api/health`, and `ownAddress()`: was the page opened at the computer's own address), a server also saying `signIn` (do people sign in before they reach it), `apiFetch()` (every request to the server, by a relative path; adds a sign-in token when the server asks for one and the page carries a helper), and `tutorSays()`: what a tutor error says (the server's own words for a limit or the day's allowance, never claude.ai's partial answer) **In `page/backends.js`** |
| `content packs: practice exercises and investigation views` | A pack lesson's Practice step (`PX_SHAPE`, `practicePane`), its views and guided tour (`viewHtml`, `tourHtml`), `packOf`, `migrateAliases`. **In `page/packs.js`** (styles: `page/packs.css`). See [CONTENT_PACKS.md](CONTENT_PACKS.md) |
| `boot` | Load data and progress, pick the look, first render, then the `#<lesson id>` deep link and its `hashchange` listener |

The CSS follows the same order, with its own markers (`/* ---------- the pocket ... */`,
`/* fx: start */ ... /* fx: end */`).

### Starting and resuming

The first pick saves `progress.focus` and previews the actual four step names. Opening Learn
sets `lp(id).opened` after the check for a jump ahead. Reading a sticker or merely drawing a card
leaves it unset. Both progress merges retain it. `todayLesson()` honours an unfinished lesson in
the chosen path before using the next lesson in order. With Mix both selected, `mixNext()`
stays on one path for up to `MIX_RUN` lessons, turning sooner at the end of a module; `lastKind` decides
only for progress saved before finish times were. Search keeps the underlying screen and
its scroll position so closing it restores the open phase or lesson.

### Keyboard focus and what a screen reader hears

Answering redraws the step, which removes the button that was pressed. `revealFeedback()` scrolls to
the verdict or clue and `keepFocus()` then puts focus on it (only when nothing else has focus, and
without scrolling), so a screen reader reads just that and Tab carries on from there. Check, Practice
and the gaps in Explain all go through it, and a story in Learn focuses its new passage the same way (`storyDraw`); Next question and Try the check again focus the question.
A step button pressed with the keyboard keeps focus on the step it opened (`setStep`). The step itself
(`#paneText`) is not a live region: only the small notes inside it are (`aria-live` or `role="status"`).

The [iPhone build](../ios/README.md) packages the same standalone page for local WebKit.

### What the page does not do while it opens

Home is drawn by the main script, so anything in front of that script, or run by it before
`renderHome()`, delays the first screen. Keep these out of boot:

- **Python** is fetched on first use (`loadPython()`), not by a script tag. Opening the Build step
  starts the fetch quietly, so the first Run rarely waits for it.
- **Prepared answers** sit after the script as plain text and are parsed on first use (`prepAnswers()`).
- **The Notebook's glossary and growth chart** are drawn when the Notebook first opens
  (`openNotebook`); **the search index** is made by `searchIndex()` on the first search.
- **Home is drawn once** for everything the backend says (the team line, the decks, the AI-off
  note): boot sets the flags, then calls `renderHome()` one time.
- **Home is put on screen by `mountHome()`**, which also plays its opening: the parts arrive in order
  once per visit to Home, a later redraw moves nothing, and `renderHome(true)` (progress that arrived
  late) fades in only what changed. The timings are in [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md), "Home's opening".

And these keep a press from redoing work:

- **Run tests** saves on this device, shows the result and starts the animation at once. The account
  copy is saved in the background (`saveProgress()` is not awaited there), and a failed save still says so.
- **A Check answer saves once.** Its handler saves, then redraws the step with `setStep(1, true)`,
  which saves again only if the furthest step moved. A handler that calls `setStep(…, true)` must
  save first.
- **The code-box watcher** (`colourCode` and its `MutationObserver`) ignores changes that cannot hold
  a code box (`NO_CODE_INSIDE`: the editor's own colouring, motion effects, the banner). The fade on a
  box that scrolls sideways is measured when the box appears, changes size or gets new text, not on
  every change to the page.
- **A streamed study-list answer** redraws its own box (`liveId`, `liveHtml` in `page/study-list.js`),
  not the whole pocket.

`tests/test_page_speed.py` holds these in place.

### Practice and the full course

During boot, `renderHome()` draws the welcome for everyone, a first visit included: its one button
says **Start your first assignment**, and Quick practice opens from its card (`quickMode`). When nothing is saved on this device but an account may still answer (`progressDue`: the
page runs on claude.ai, or was opened over http and may have a server), Home first holds its shape
with `renderWaiting()`, so a returning learner never sees the first visit flash by; asking for
Home again during the wait keeps waiting (`homeWaits`). If the first visit is shown anyway (the wait
ran out, or the first read failed), **Start your first assignment** does not save the AI path until the account
copy is merged in or is known not to be coming (`firstPath`, `accountKnown`), so a path saved in the
account is never replaced by the default.
`progressKnown()` ends the wait: `connectProgress()` calls it as soon as the account copy is merged,
boot calls it when there is no backend, no account or a failed read, and a timer calls it after
`PROGRESS_WAIT` (2.5 seconds) at the latest. Opened as a file, nothing can arrive and Home opens as
before. A later account sync can restore the saved course. After an explicit choice,
`quickMode` keeps a refresh from replacing the active task. A saved, unfinished lesson
gets a single resume card until the learner opens the map. `goHome()` returns to the course.

### The welcome

The top of Home is one scene with the words and the one primary button on its dark side. It is the
greeting banner (`.hello`) with more layers, so everything "Home's opening" says about the banner
still holds.

- **Who makes what.** `renderHome()` works out the moment (first visit, a lesson to start or carry
  on, today's lesson done, every lesson done), asks `welcomeWords()` for the words, and makes the one
  primary button itself (`start.dataset.open = tid;`). `welcomeSay()` puts the words in as text.
  On a first visit the assignment uses the actual lesson's track, even for Mix both.
  The coach gives a situation and the learner's role before the lesson title.
  Only the first assignment button has `data-assignment`. Pressing it sets
  the local `drill-map-intro` flag to `started`. A story or Check answer changes it to
  `pending`. The next Home outside the map marks it `shown` and offers
  **Open map** and **Got it**. Redrawing Home keeps the tip until dismissal.
  Existing learners who never pressed that button keep their usual resume view.
  Feedback on a correct choice in the first story names the goal.
  The platform lesson acknowledges tracing the setting only after a correct choice.
- **Practice and navigation.** Under the steps from `welcomeRoute()`, `welcomeGuide()`
  draws a closed disclosure. On a first visit **More ways to practise** contains
  `welcomeCards()`. On later visits the cards follow **How to get around**.
  The cards open Quick practice, On the job or Explore projects. In both cases,
  `welcomeCities()` opens each phase on the map with `data-phase-go`.
- **Changing paths.** The default AI button carries `data-first-path`.
  Pressing it starts the first assignment. **Choose path** opens the picker
  before a choice is saved. **Switch path** opens it afterwards. Each card asks
  `todayLesson(choice)` for the lesson it would lead to.
- **The scene** is fixed markup (`WL_SCENE`), all of it decoration (`aria-hidden`, no pointer
  events). The city is `.hello::before`, the hero is a cut-out over it (`.wl-cut`) with a blink patch
  (`.wl-blink`), and rain, haze, neon, mist and motes are layers between. Every loop changes only
  transform and opacity, takes its time from a token and starts from `--since`, so a redraw carries
  on. On a desktop the layers lean a few pixels with the pointer (`--mx`, `--my`, through the CSS
  `translate` property so it adds to the loops); on a phone the scene sways slowly instead.
- **The opening** (`welcomeOpen`) fades in scenery only. The words and the button are never faded
  or hidden: they settle a few pixels, and can be pressed from the first frame. When saved progress
  arrives late, the greeting and the lines under it fade in; the lesson title and the button never do.
- **Done for today** needs a lesson finished today (`finishedToday`, `welcomeDay`). A study day
  alone does not count: a review, Quick practice or a pack exercise marks the day too, and Home then
  shows the ordinary day. After a finished lesson the steps stay lit for that lesson, and the eyebrow
  names its path.
- **Pictures.** Six WebP parts (`welcome-city`, `welcome-hero`, `welcome-blink`, `welcome-quick`,
  `welcome-job`, `welcome-projects`) are CSS backgrounds, so the words and the button never wait for
  them. `drill-server` sends them as files (`art/<digest>.webp`); the single file carries them inside.
- **Phones** (700px and narrower) get their own layout: the hero above, the words under it, a
  full-width button that is on screen without scrolling at 375×812, cards one per row, and the
  cities in a strip that scrolls sideways inside itself.

`tests/test_welcome.py` holds these in place.

- `page/quick.js` renders the three practice topics and the Notebook summaries.
  `practiceIds()` unions fixed example ids across devices. Examples never increment lesson
  completion, scores or days. The invitation and warehouse use simulated data.
- `page/quick-code.js` reuses the Build harness, Python runtime and timeout. Run
  `node scripts/skulpt-check/check_in_browser_python.js` after building to check the starters
  and reference answers. Code drafts live in memory.
- `page/jobs.js` opens one decision. The native Browse tasks dialog and expandable
  lesson links keep other topics off the active question. The comparison is a worked
  example. The draft stays in memory and carries no credit. **Resume task** returns to
  the last draft after studying a lesson in this tab. `data-open` uses the ordinary
  lesson route. Keep one link per lifecycle phase for AI tasks, or relevant modules for Platform.

### The street

While Home is about a lesson of the first phase, Frame, the welcome stands on a snowy street in front
of a hotel. "About" means the lesson on offer or, on a done day, the one just finished
(`streetScene`). Every other phase, the Platform track, the waiting screen and a finished path keep
the rooftops. `renderHome()` adds the class `wl-street`, and `streetDress()` swaps the scenery layers of
`WL_SCENE`. The hero, the words, the button and the layout are the welcome's own and are left alone.

- **Depth is two paintings.** `sapporo-street.webp` and `sapporo-hotel.webp` (cut out) have the same
  size and always lie in the same box (`.st-art`), so they fit together. They lean and sway by
  different amounts. There is no 3D library. Where the scene is wider than the painting, a mirror
  image carries it on, under the dark side and behind the hero.
- **The windows show saved progress.** The seven lessons of `use-case`, in order, each own one window.
  `ST_WINDOWS` holds its centre and size in a frame of 1000 by 667. `st-lit` means done, `st-next`
  means it is the lesson on offer and its light breathes, and no class means dark. The lit and the dark
  glass are both cut from the hotel's own picture by background position, so if you replace that
  picture, measure `ST_WINDOWS` and the four background positions in `street.css` again. From
  about 1200 pixels wide, windows 1 to 6 stand between the words and the hero, and window 7 is behind him. The scene is 420px high
  on a laptop and up to 540px on a big screen, where the hero grows and reaches further left. So the painting
  grows more slowly than the scene and rises with it, and the dark side is measured in pixels. That keeps
  windows 3 to 6 in the clear at every height; on the biggest screens the hero's hand covers part of
  window 2. The greeting and a long title carry a dark shadow of their own, because they reach the first
  windows. Limit: from 1000 to about 1200 pixels wide the scene is narrower, so windows 3 to 6 pass one by
  one into the dark behind the words (window 1 stays clear, or partly behind his hair in a tall window).
- **A tablet held upright** (701 to 999 pixels wide and at least 1000 high) has no room beside the words,
  only a band above them. One row of windows fits in it, so the painting shows the row with the next
  lesson's window: 1, 3, 5 and 7, or 2, 4 and 6. `--band` is where the words can begin, and the dark starts there. Limit: a window
  this narrow but less than 1000 high has no such band, so there most windows are covered.
- **On a phone** windows 1 to 6 stand to the left of the hero's hand and above the words, which start
  212px down; the dark behind the words is measured in pixels from the top for that reason. Window 7 is
  partly behind his hair there, and at 320px wide his hand covers a corner of window 2.
- **The flight.** The scene's button goes through `streetOpen()`, which calls `openLesson()` first and
  then draws `.st-fly` over the open lesson. It lasts `--dur-flight` the first time and
  `--dur-flight-again` for a lesson opened before. It takes no taps, so a press reaches the lesson. A press, a
  key, the wheel or a hidden tab ends it at once. Otherwise it goes when its light has finished clearing,
  and a timer removes it if that never happens. It lands on the step the learner had reached (Learn, the first time), already drawn: while
  Home is read, `storyWarm()` (`page/scene-story.js`) quietly fetches the first pictures of a lesson that
  has a story, so that the light clears onto a finished painting on a slow connection too. A Frame lesson from
  another module has no window of its own and goes in at the first.
- **The done screen** of a lesson with a window shows the hotel instead of the panorama. The light
  comes on as the screen opens, and one line says that it stays lit.

`tests/test_street.py` holds these in place.

### The coach, everywhere

Outside a lesson the coach is one round portrait button (the hero's cut-out from the welcome, moved
so only the face shows; no second picture). Its accessible name is "Ask the coach", and the same
words show as a small label on hover and on keyboard focus. Inside an open lesson there is no second
button: "Ask about this lesson" is the way in there.

- **Where the button shows.** `coachScreen(view, quick, map)` names the screen: `home`, `map`,
  `quick` (Quick practice and an On the job task) or `done`, and `null` everywhere else (a lesson, a
  project, search, the leaderboard), where both copies of the button are hidden. While the page
  still waits for progress saved in an account (`progressDue`, Home's "Looking for your saved
  progress."), there is no button either: an answer made from this device's empty copy would be
  untrue, and a press on Mute would be undone by the copy that arrives. `show()`, `renderHome()`
  and `progressKnown()` call `coachSync()`, which also sets `data-coach` on `<html>`: `corner` when the
  window is at least 1340px wide and 860px tall (there is an empty strip beside the page), else
  `top`, where the button is the last thing in the top bar. Every phone gets `top`; there the Map
  button keeps its picture and drops its word so the bar still fits, and on the done screen at
  440px or narrower the app's name does the same, so the week's seven dots (which never shrink)
  or the study list chip fit beside his button. `--coach-lift` is the height
  of the bottom bar when one is on screen (the done screen), so the corner button, his line and the
  drawer all sit above that bar's button.
- **The drawer.** `coachOpen()` fills `#coachDrawer` (340px of card glass; on a phone a sheet at
  most 44vh tall over a dim layer) with the screen's one or two questions from `coachChips()`:
  Home "What am I learning today?" and "Remind me where I was"; the map "What should I learn
  next?"; Quick practice "Remind me of the idea"; the done screen "What did I just learn?" and "How
  does this apply at work?". Each answer is written in `coach.js` from the learner's saved progress
  and the lesson's own text (`coachDay()` works out today the way `renderHome` does and reuses
  `welcomeWords` for the button's label), so it shows at once with no model, followed by **Got it**
  and **Still stuck**. A lead-in never promises what a lesson's text may not keep ("in one
  sentence", "why"): "What did I just learn?" gives the idea "in words you could say out loud",
  and "Why this matters" gives the lesson's own work note under "Here is where the lesson says
  you will use it." When the answer does not fit, it gets the whole scrolling part of the drawer
  (a `min-height`) and is scrolled to its top, so no row above it is cut in half. Every value from a lesson, a pack or saved progress goes through `esc()` or
  `md()` first. The box for a typed question shows only where a tutor model runs (`sample`);
  elsewhere a note says so. A typed question goes through the same `sample()` as Ask, with the
  same two guards against handing out an exercise, as feature `coach`. The tutor is told the
  truth about where the learner is: with every lesson finished there is no "lesson below", and
  only Quick practice sends a task's idea. A question still on its way keeps its place when the
  drawer is closed and opened again.
- **The keyboard.** Opening moves focus to the close button. Tab stays inside the open drawer
  (`coachTab`), Escape closes it and returns focus to the button, and so does a press outside it.
  Going to another screen closes it. Escape closes his line (and starts the seven quiet days)
  only when nothing else that Escape is for is open: the Notebook, the study list, a review,
  search, the bar for picked words, a word's tip, a "you met this in" or trust note, a dialog.
- **When he speaks first.** `coachMaySpeak(kind, now)` is the whole rule, and `coachSpeak` has
  three callers: `checkPick` on the **second** wrong answer to one Check question ("Try looking at
  it another way.", chip "Give me a clue", which is the lesson's own `checkHelp()` and never the
  answer); `coachBack`, once the saved progress is known and 1.6 seconds later, when the last
  study day was five or more days ago ("Welcome back. Ready when you are.", or "Your place is
  saved. Ready when you are." when Home's own heading already says "Welcome back."; chip "Remind
  me where I was"; this line sits under the top bar at every width, because in the corner it
  would lie over Home's "Browse lessons" link); and `coachDone`, after a lesson is finished for the first time ("That is one more skill
  you can use.", chip "Why this matters"). **One line a visit.** A visit is one page load
  (`coachSpoke`) and, on one device, one day: the day he last spoke is kept in the device's
  storage (`said` in the `drill-coach` key), so a reload or a second tab does not bring him
  back. It is not carried to other devices. He says nothing while
  the learner is typing, during Build or Explain, on a first wrong answer or a right one, when a
  clue is already showing, while a drawer, sheet or dialog is open, when muted, and for seven days
  after the learner closes one of his lines. A line never opens the drawer and never takes focus.
  In a lesson the line sits just above the bottom bar, and the pane gets room to scroll so the
  lesson's own "Give me a clue" stays in view above it.
- **What is saved.** `progress.coach = { mute, quiet }` (the switch, and when a line was last
  closed), saved and merged with the rest of progress (`stampChanges`, `mergeSince`), so it
  follows the learner to every device and host. A press is stamped by the press itself
  (`stampKeys`), so it is the newest change even in a tab that is behind. The device also keeps
  a small copy of its own, `drill-coach` in `localStorage` (`{ mute, quiet, said }`), which only
  the coach writes: on a press, and after each merge with the account (`coachSettle(true)`, called
  by `connectProgress` and `syncProgress`). Every tab reads it (`coachKept`), so muting him or
  closing his line in one tab holds in the others at once, and a line on show there goes (the
  `storage` event). Where storage is blocked, the tab's own progress is used. Nothing else: the coach never calls `lp()`,
  `markDay()` or the leaderboard's counters, so using him is never work on a lesson.
- **What is recorded.** Got it / Still stuck goes through `sendFeedback(request, "coach",
  "resolved", value, note)`: one entry in the learner's own `progress.mine.feedback`. Adding a
  rating does not set `mine.updatedAt` (for Ask's ratings too), so a press in a tab that is
  behind never counts as a newer edit of the learner's use case; the newer use case
  wins, and every merge joins the ratings of both copies (`mergeMine`), so none is lost. An answer
  written ahead has no request id, so nothing is sent to a server for it (the note is the
  question). A typed question is traced like Ask's, with `feature: "coach"`, and its verdict is
  attached to that trace; the server writes no `asked` or `feedback` row for it, and does
  record a refused off-topic request ([SERVER.md](SERVER.md), "What gets measured").
- **Out of scope.** The platform deck and the gateway blueprint are separate pages and have no
  coach button.

`tests/test_coach.py` runs the whole part in node against stand-in elements.

### An honoured guest

A pack can name people the hero greets specially ([CONTENT_PACKS.md](CONTENT_PACKS.md), "Honoured
guests"). The page learns of it from one place: `localBackend()` passes on the `guest` field of
`/api/health`, and the boot code calls `guestArrive(backend.guest)`. With no such field (everyone
else, your own computer, the claude.ai page) `guest` stays `null` and every function in
`page/guest.js` returns at its first line, so the page is the plain app.

- **Checked again.** `guestClean` keeps only a name of at most 40 characters and lines of at most
  120, with no hidden characters, and looks the style and the gift up in two fixed lists
  (`GUEST_STYLES`, `GUEST_GIFTS`): a value that is not in the list picks nothing.
- **Written as text.** The words go into `renderHome`'s `say` (`guestSay`) and `welcomeSay` writes
  them with `uiNode`, as text. The tap line is set with `textContent`. The part never builds
  markup from data: its one markup string, for the hearts beside a right answer, is fixed numbers.
- **The welcome.** `guestScene` adds two layers of hearts to the scene (five behind the hero, seven
  in front), a heart in his eye, and classes on the banner: `gs-on` (warm rim, beating orb),
  `gs-words` (the line above the greeting is a sentence, so "Switch path" moves to the lesson's
  line) and `gs-gifted` (the plate). The plate is a real button, so it sits outside the
  `aria-hidden` scene, after the words in the page's order. `guestGiftFits()` hides it from 701 to
  1179px wide, where it would lie on the words; the hearts are masked out before the words at every
  width. The arrival (`guestOpen`) plays once in a page load.
- **Which words.** Home keeps its own words on a first visit, on a finished day and when every
  lesson is done. Otherwise the guest gets one set a day: the offers with the plate, the fond lines
  without it, and after five days away the "I missed you" line under the greeting.
- **One line a visit.** The fond greeting is the hero's one unprompted line: `guestSay` calls
  `coachSpent()`, so the coach says nothing more in that visit, and a muted coach means no fond
  words either. Where Home did not speak (a lesson opened by its link), `coachSpeak` asks
  `guestLine(kind)` and the done moment is said in the fond words instead of the coach's own.
- **The other moments.** A right answer in Check: `page/guest.js` listens for the press on
  `#paneText`, lets the lesson's own code run first, and only then, if the pressed option is the
  right one, plays three hearts from the tick (`guestRight`). The Check code itself does not know
  about guests. The done screen: `showDone` calls `guestDone(header)`, which adds hearts behind the
  banner's words.
- **The guest's own switch.** "Hearts and fond lines" is a row in the coach's drawer
  (`#guestOwn`), hidden for everyone else. Off is kept as `drill-guest` in the device's storage
  and nowhere else: saved progress, events and the leaderboard never say who is a guest, and
  `tests/test_guests.py` fails if this part starts to save, send or count anything.

### Projects

`page/projects.js` defines six ordered steps per goal. `page/project.js` switches the
`project` view with `show()` and uses `data-open` for full lessons. Project progress lives
under `drill-projects-v1` in browser storage. Keep drafts out of account sync, the coach
and the activity board. A learner starts execution with **Run tests**. Each run checks
the earlier functions against their original test cases too. A restored draft is plain text.

`page/experiment.js` defines the synthetic replay, plan, case splits and forecast scenarios.
The split and regression checks stay within Design and Evaluate. Only the evaluation
candidate unlocks the holdout. Restarting preserves the seen flag for this version of the
exercise. The files are offline fixtures, so this is a teaching boundary, not access control.
The project risk note uses the lesson trust mark with a labelled button and its own
panel ID. Opening it gives no lesson credit.

`page/project-lab.js` assembles notebook text. It must stay usable without a workspace,
with optional network calls disabled. `page/project.css` uses the same city strips, shapes,
tokens and button sizes as practice. `tests/test_projects.py` checks lesson coverage,
storage recovery, notebook syntax and opt-in defaults. Run the Skulpt checker for actual
browser Python and `make design` for the route through a project and back from a lesson.

## Parts: sections in their own files

`page.html` grew to over 5,000 lines, and every session edited it, so merges kept colliding and
names clashed across thousands of lines. Sections are moving into their own files under
`src/drill/content/page/`, one at a time. The **output doesn't change**: the build pastes each part
back at its spot, so `dist/daily-drill.html` is still one file and the artifact still publishes
as one page.

- A part sits in `page.html` as a line of its own: `/*INCLUDE page/study-list.js*/`. The same
  comment works inside `<style>` and `<script>`. It goes **at the exact spot** the section was:
  CSS order decides which rule wins, and script order decides what's defined first.
- A WebP part becomes a CSS `url(...)` containing the image bytes. Keep each include on its
  own line between the property name and the semicolon. The build embeds each sheet once.
  `emblems.webp` is a three by three sheet. The first row is the paths, then six phase
  spirits in order. The reply portraits use a separate two by two sheet. `districts.webp`
  and `crossings.webp` each hold three wide scenes. `platform.webp` is shared with the deck.
  `arrivals.webp` holds eight quiet landscapes. Read the two columns left to right,
  starting with Sapporo and Tokyo. Nara and Osaka follow, then Kobe and Kyoto, with
  Akihabara and the combined path on the last row. `lessonBar()` sets `data-arrival`
  on the lesson heading. `pathChoices()` reuses the same sheet for the three options.
  `empty-crane-dusk.webp` and `empty-crane-light.webp` are the paper crane on the empty
  screens, one for each look. The base rule uses the Dusk one and `:root[data-theme="light"]`
  swaps in the Light one, so a browser asks `drill-server` only for the look in use.
  The single file and the iPhone package embed these images. At startup `drill-server`
  changes the image URLs to private, cacheable `art/<digest>.webp` paths on the same host.
  Rebuild and restart to change them. `page/city.css` controls the crops, the light effects
  and the wide layout. `page/city.js` uses scroll position or a pointer to move the planes
  independently. Below 1000 px, `setMapJump()` switches the header between Map and Home.
  A non-null `mapView` gives the atlas its `browsing` class and hides the daily column.
  Swiping the painting uses the existing phase tabs.
  `visibleMap()` keeps map browsing separate from `todayLesson()`.
  `changePath()` opens a native dialog on Home. Choosing a path calls the same
  `setFocus()` as the Notebook. Closing without a choice leaves the saved step intact.
  `page/tour.js` opens the Japan tour and stops the camera when closed.
  `page/landmarks.js` supplies the seven meshes and perspective projection.
  `page/tour.css` frames them over the paintings. `atlas.webp` locates each stop
  and `station.webp` is the station panorama. The platform ticket can return to
  `#tour-platform` before the health check finishes (or, on claude.ai, before the page has found
  `deck.html` beside it), so the tour listens for `deckready` and restores the link when available.
- Read the page through `build.page_source()` (page.html with its parts filled in), never
  `page.html` alone. The build and the tests do.
- `test_every_page_part_is_included_exactly_once` fails if a part isn't included, or is included
  twice.
- Parts share one scope, like the sections did. Moving a section doesn't change what it can see;
  it only gives it a file of its own.

**How to move a section** (each move is its own PR):

1. Note the page's fingerprint: `uv run drill build-page --fingerprint`. It prints 64 letters and digits, the
   SHA-256 of `page.html` with its parts filled in (`build.page_fingerprint()`). It builds nothing, reads no
   lessons and no tokens, and gives the same answer on every system, so it only changes when the page's own
   text does.
2. Cut the section's lines (from its `// ---------- name ----------` marker to the line before the
   next marker, and its CSS block likewise) into `page/<name>.js` / `page/<name>.css`, leaving the
   include line in their place.
3. Run it again: the fingerprint must be **identical**. A different one means a line changed, went missing or
   moved to a different spot; `git diff` on the include line's surroundings usually shows which. Then `make check`.
4. Note the file in the map above.

**The plan, in order** (smallest risk first; each is self-contained):

| # | Section | Part files | Why this order |
|---|---|---|---|
| 1 | study list, the pocket | `study-list.js`, `pocket.css`, `study-list.css` | **Done.** Self-contained, and edited often |
| 2 | notebook, selection toolbar | `notebook.js`, `notebook.css`, `selection.js` | **Done.** Small drawers with their own state |
| 3 | the machine, practice questions | `machine.js`, `practice.js` and a `.css` for each | **Done.** Feature-local state (`M`, `QF`); the sorting board was retired for practice questions |
| 4 | walkthrough, trust marks, sticker callbacks, lesson diagrams, spot the gotcha | `walkthrough.js`, `trust.js`, `callbacks.js`, `diagrams.js`, `gotcha.js` and a `.css` for each | **Done.** Each draws one kind of thing in a step |
| 5 | content packs | `packs.js`, `packs.css` | **Done.** Only used when a pack is loaded |
| 6 | ask about this lesson, backends | `ask.js`, `ask.css`, `backends.js` | **Done**, with a live check: saving, the study list and asking a real model all work on `drill-server` |
| 6b | the coach, everywhere | `coach.js`, `coach.css` | **Done.** Written as a part from the start; it only reads the rest of the page (`progress`, `cur`, the welcome's words) and is called from five places |
| 6c | music | `music.js`, `music.css`, two `.m4a` clips | **Done.** Written as a part from the start; called from `show`, `renderHome` and the finish of a lesson |
| 7 | the SVG sprite: aura filters, icons, lesson stickers | `sprite.svg` | **Done.** One `<symbol>` per line, so lesson pull requests stop colliding on one 20,000-character line |
| 8 | motion, home, views, step panes, events, boot | stay in `page.html` for now | The spine everything else hangs on |

## Recipes

**Show a new lesson field.** Add it to the helper in `model.py` (with a docstring), pass it
through `build_data()` in `build.py`, read it in the pane function, and add a content test that
it is well formed. Example to copy: `angle(say=...)` with gaps → `model.cloze` → `LESSONS[id].angle[4]`
→ `clozeHtml()` → `test_every_explain_gap_is_answerable_and_the_plain_sentence_reads_right`.

**Add a component.** Start from the nearest existing one in the `<style>` block (cards, chips,
`.btn`, `.stk`). Use tokens and the existing spacing (4–24px) and corners (4, 8, 10, 12, 14,
pill). Put its CSS next to the feature's other rules with a one-line comment saying what it is.
Add it to the components table in [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md).

**Add a button or action.** Render `<button data-thing="...">`, add a line in the `events`
handler, change state, call the render function. Keep one primary button per screen.

**Add a colour.** That's a new token: [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md), "Add a token".

**Add an effect.** [PAGE.md](PAGE.md), "Motion". Only through `fxScreen` / `fxOn` / `fxMove`.

**Change a film.** The standalone films in `src/drill/content/story/` still work at their web addresses. The course no longer links to them. Their source files are
`template.html` (layout and styles), `engine.js` (camera, sky, controls, captions), `acts.js` (what
each phase's landmark does) and `beats.js` (the words and timing, as data, and `PLAIN`: a few plain
words under each module). `build.story_sources()` stitches `tokens.css`, `page/horizon.css`,
`page/horizon.js` and the page's `phShape` into the template, once per film, so the films draw
Home's own banners with no colour of their own; the course's phases, lines and modules come from
`modules.LIFECYCLE`. The narration, cards and module words are in `beats.js`; the picture labels
("same", "must-pass: failed") in `acts.js`; the end panel's words in `engine.js`; the controls in
`template.html`. The engine reads sizes from the page in one place, `measure()`, when the window,
the sky or the top bar changes size, never every frame; while paused it draws the sky once
(`skyDirty`), so set `skyDirty = true` after anything that changes the sky while the clock is stopped. Every line is a full sentence that makes sense on its own, and each phase film explains
its own terms, because it may be watched alone. A new module on the path needs its plain words in
`PLAIN`, and a new phase its own stop, action and night (`STOPS`, `ACTS`, `N` and `NIGHT`; tests say which). Check a change by playing it from
`drill-server` at 375×812 and 1366×860 (`/the-watch.html`); `tests/test_story.py` covers the build.

**Change the iPhone coach.** The [optional coach](../ios/README.md#optional-ai-coach)
adds a native sheet. The lesson bar's `openCoach` button stays hidden outside the configured
app. Only the bundled page's main frame can ask to open a sheet for a public lesson ID.
Model calls, draft text and replies stay outside the web view. Keep the web and offline
prepared answers in `page/ask.js` independent of the native coach.

**Change the platform deck.** The 3D deck ("The platform, one ticket at a time") is built from
`deck/` by `node deck/build.mjs` (Node 18 or newer, no packages) into `src/drill/content/deck.html`,
which is committed. `deck/` is a copy of a deck authored elsewhere, so change it there and copy it
again ([deck/README.md](../deck/README.md)). Check the exporter's dry run
against the current copy before replacing it. If an older checkout would remove
the independent games or revert the reviewed questions, bring those sources into the
authoring checkout first. The guide uses the sections between `// BEGIN deck drawing`
and `// END deck drawing` in `page/horizon.js` and the shared `page/horizon.css`.
Keep all drawing dependencies inside those sections. Rebuild after changes.
`tests/test_deck.py` runs `node deck/build.mjs --verify` and fails on a stale page.
The deck is offered in three places: by drill-server (`/deck.html`), in the phone bundle, and on
claude.ai when `deck.html` is published beside the page. For the last, `uv run drill build-page`
writes `dist/deck.html` (`build.deck_page()`: the server's choice of deck inside the server's
wrapper) and the page looks for that file before it shows the links
([PAGE.md](PAGE.md), "Where the platform deck is offered"; `tests/test_artifact_deck.py`). So after a
deck change, publish the new `dist/deck.html` with the page. Once a new
`deck.html` is on `main`, the `deck image` workflow publishes the deck's own container image again
([deploy/deck/README.md](../deploy/deck/README.md)); a container app made the way that page says
shows the new deck by itself, after its next sleep.

The wrapper in `server/wrapper.py` adds `server/deck-shell.html` to the exported 3D deck.
It reads the shared tokens and embeds the server room painting, emblem sheet and
the WebP art from `server/scenes/`. Five of these paintings map station names to a texture using `data-stations`. The shell also supplies the horizontal focal point
for a phone and the rain intensity for outdoor shots. The 3D engine in
`deck/src/engine/20-world.js` samples the same image in the sky and floor shaders.
The camera moves the horizon slightly and the previous view fades out over 1.2 seconds.
A plain export or a missing texture keeps the original procedural sky and grid.

**Learn and Play.** In the illustrated deck, the ticket on the opening painting
and **Learn · Chapter 1** open the chapter. The adjacent game button starts
First Train or resumes an unfinished mission. When several are in progress,
`deck.last-game.v1` prefers the one most recently closed. The key contains
only the game name. Each mission still owns its save. Neither the old
`deck.shift.v1` session nor a legacy `shift` flag affects the route. The
reference book retains Lesson review and existing `#practice` links work.
The bare export keeps its lesson controls.

**Chapter map.** The briefing, the Map button and M open `43-chapters.js` in the
wrapped deck. On desktop the route and session plan appear side by side. On a
phone the plan sits below the stops. The train marks the current chapter and
check marks show completed stops. **Where does my change go?** still opens the
step's technical diagram in `34-map.js`.

The header counts chapters and shows a separate game count after the first
clear. Each game reports `cleared` from its ending or a previous win. Its
save carries `won` through replays, even when the assignment cycles back to
the original version. A game's exit calls `Deck.chapters.refresh` before
returning focus. This updates the open map, chapter ticket and opening
shortcut without replacing the learner's selected stopping point. Friday’s
shift offers **Debrief** alongside **Replay** until the next shift begins.

The planner reads chapter names, lengths and boundaries from `Deck.goalList`
and `Deck.stepList`. Keep the task endpoints in `sections` aligned with those
steps. The local key `deck.route.v1` records the chosen stopping point, the
IDs passed with Next and coverage after a restart. The usual `deck.at` bookmark
and `deck.done` history still work. A chapter records coverage of steps.
The final task also requires answers to the final review in the current mode.
Opening the map pauses the scene. A selected stop takes effect after the
step's own actions and checks, with the next step bookmarked. A review uses
`Deck.lookup` to preserve that bookmark. With storage disabled the plan lasts
until the learner leaves the page.
Starting again clears the chapters and the stopping point. The diagram's lights
stay lit. `again` in that key lists the steps learned since the restart.

The chapter introductions in `30-ui.js` use the same task boundaries as the
planner. Chapter 1 shows step ranges from writing the file to following the run.
Chapter 2 shows each day on call. The highlighted stop is the one the learner
chose. A tick needs every step in the group. On Friday, `40-journey.js` shows
how many steps the learner covered. The message at a planned chapter stop
names what the learner did and offers **Pause here**. Skipping to the last
step leaves any gaps in the count.

**First Train.** The Chapter 1 card and map open the same optional game in
`47-first-train.js`. Learners can start the game before they finish the lesson.
The game keeps the stage, draft keys, repository, timer, shared entry and
post-merge review under `deck.first-train.v1`. Keep chapter completion, checkpoints and
questions out of this save. Closing the dialog restores the opener. If the
player leaves while the change is being applied, they resume at the warehouse.
The game uses the deck’s own frame loop and disposes the current room on exit.

On first launch, Nao explains why two crews need separate warehouses.
Opening `warehouses.yml` saves the draft. A saved draft or preview opens
directly. Tapping a setting name opens the runbook with the selected line
highlighted. The value identifies the line even if an older save has the
same name twice. Choosing a name previews the edit. **Apply change** writes
only that name to the draft. **Back to draft** cancels the choice.
The file check identifies a misplaced name by its value. Edit the shared entry and
timer directly. On the first assignment the guidance changes as each problem
is fixed. Replay leaves the player to inspect the same file independently.
The courier delivers the update on platform 3. You can drag the courier or tap. All actions work by tap or keyboard. The preview offers
**Edit warehouses.yml** and **Send to Nao for review** with equal emphasis.
Editing restores the same draft. If the proposal removes the existing
warehouse or misses the requested timer, Nao gives a clue before **Show fix**.
After merge the team checks a fresh plan. The first request has a new deletion
to flag. Nao discards the run. Running the same file still proposes the
deletion. Opening the team file starts a repair draft with the shared entry
missing. The player must restore it, preview, request review and merge again.
Only this merge clears the risk. The next request changes the
misspelling and the timer, and its fresh plan is clean. Earlier saves without
key names start with valid spellings.

The shared `.crew-line` frame in `first-train.css` holds the speaker and dialogue.
The objective and controls stay outside it. First Train places the voice
button beside Nao’s name. Night Watch uses a smaller radio portrait and
a clue in the header so the incident remains visible.

Nao speaks only when the player opts in. The introduction, approval and
discarded run use the recordings in `server/scenes/first-train/`. The intervals
in `mouth.json` are seconds on each final clip. Check them against the sound
after any cut. The two painted expressions follow playback. Leaving the
screen stops the line. **Stop Nao** and **Exit mission** turn the voice off.
See [Writing and recording Nao](../deck/NAO.md) for the scripts and voice direction.
The next plan has no portrait. On the last screen `46a-first-train-art.js`
draws the departing train and the moving light. The cab travels left along
the tracks. The gallery checks the train and the light separately. To check
a recording, compare the cab with the bridge at the start and two seconds
later. The cab should have moved left while the bridge stayed still.
Keep the train, the energy trail and the reflections aligned to the painting
when the window changes size.

The map shows all three games on first open. The first two tickets also
appear on their chapter cards. Its completion mark belongs to that game alone.
On exit, return focus to the ticket that opened the game.

First Train uses `46-idle.js`. The clock starts at the end of
a report and simulates 15 minutes without work. The ring in `37-set.js`
tracks time left until Auto Stop. The game plays the interval automatically and offers skip and replay. A second report at minute 15 restarts a stopped
warehouse. Restart duration and billing amounts are not simulated.

**Night Watch.** Chapter 2’s game opens from the chapter card or map.
`48-night-watch.js` saves the incident, selected station, timer, break variant,
evidence and repair path under `deck.night-watch.v1`. It neither reads nor
advances lesson progress. Exiting restores focus to the launcher. The game
shares Friday’s viaduct renderer, which holds the train until the last report.
The red signal stays fixed. Friday keeps its own continuous train loop.

File shows the team's draft or saved setting. Run shows a proposal or the
record of an attempt. Live shows what the crew can use. Each station is
tappable. On the first playthrough Nao offers links between related records. Replay
keeps the tabs and optional clues. The cat marks requests to Nao.
Select a number of idle minutes in File to cover the crew's break.
A failed plan leaves the warehouse alone. In a failed apply either the timer
or the grant succeeded. The player must pin a denied operation in Run and
attach the corresponding reading from Live. The fresh plan keeps the successful
change. Older unfinished saves that counted a visit as evidence reopen this step.
The crew report tests access. For later changes, the operator in the audit must
match the warehouse. Reapplying a timer shorter than the break can leave the crew
waiting even when the warehouse matches the file.

The rename incident assumes the entry key identifies a resource in this
configuration, with no move recorded. Start at Live to see the warehouse and
access that need protecting. Compare the saved edit and the proposed actions.
Discard stops one pending run. Replanning repeats the proposal until the
team reverts the responsible edit. New replays can threaten crew access instead
of identity. Old saves without the variant still use the rename. The final
report tests access even after a clean plan. All runs, reviews, audit events
and reports in this game are simulated.

**Friday’s shift.** The map opens a standalone simulation over the planner.
`44-friday.js` handles the investigation, the skippable handoff and the two
Finance requests. `friday.css` puts the conversation beside the desk on desktop
and above it on phones. `90-boot.js` suspends the lesson renderer during play.

The player can open the file, the live warehouse and the audit log in any
order. The account in the log leads to a call. The player decides when to review
a resize based on whether the report still needs the extra capacity.

Select either warehouse. Opening the other request starts at its live reading.
Only the selected crew's request appears at the desk. Nao explains the records
during the first investigation. After the first verified reading or on replay
the player can ask for a clue and then a specific next move.
File shows the saved setting and its history in GitHub.
Run shows the last successful apply or a fresh plan. Live shows the current
timer and audit log. Radio starts the break and receives the handoff. One file
matches Live but fails the request. Reverting a specific edit creates a reviewed
file change and another plan. In the other warehouse the file is right and a
scheduled job has overwritten the last apply. Applying again before the owner
stops that job repeats the overwrite. Nao confirms the plan on the player's
request. The two causes trade places on replay. Every second replay also swaps
the two requests.

The break records the live values once. The player can skip the animation.
Closing the shift mid-break saves its elapsed time. A page reload can replay
the animation from the last save without changing the recorded values.
Closing out requires both verified readings. Repairing a timer after the break
preserves its effect on the crew. There is no real-time deadline.

`deck.friday.v3` stores the investigation, active warehouse, station, repair
history and break outcome. A v1 or v2 handoff keeps closed requests and any
recorded break. An open request resumes as a new investigation at that warehouse.
The old keys stay intact. If storage is blocked, progress stays in the tab.
**Map** restores launcher focus. The lesson bookmark, planned stop,
other games and scores stay intact. Nothing is sent to a real warehouse.

`45-viaduct.js` draws a train on the empty track in `server/scenes/viaduct.webp`.
The transparent canvas shares the painting's crop. Keep the poles and red
lights in front of the cars. These lights belong to the street. Only the
separate signal room can report the outcome of a decision. The display lights,
rain, ripples and highlights in the sky run on the same clock, independent of
the choice. The clock stops in Notes, during the handoff, on a hidden tab or
on return to the map. Still captures draw a single frame.

In the single-file export `wrapper.py` embeds the empty track,
`server/scenes/reviewer.webp`, `transfer.webp` and the named MP3 clips in
`server/scenes/friday/`. On the web the app supplies same-origin media URLs
so an unopened exercise costs no additional media requests. Keep the clip names in sync with the lines
and the deck image's two file lists. Dialogue starts silent. Turning on the
speaker plays the current line. The learner's call and recommendation play before the reply.
Skip, mute and playback failure all allow play to proceed.

**Following a run.** The warehouse at `path.14` lights up on the same frame
as the Running label. The comparison on `failed.1` follows the recovery steps
in `40-mistakes.js`. The plan proposes 5 minutes while the live timer stays at
10. On `undo.2`, the run and the comparison use the same status through the
switch to the warehouse page. The cab holds its last frame. On both steps
**More** also shows the diagnostic guide and prevention tip. Keep the
distinction between a failed plan and a partly completed apply visible with
the narration closed.

**Cab window.** The wrapper embeds one silent, looping 720 × 720 H.264 clip,
`server/scenes/cab.mp4`. The cab in `37-set.js` uses the video as a texture
when the run panel in `26-screens.js` is planning or applying. It holds the
frame for a review, a pause or a hidden tab. The original painted cab remains
visible until playback starts, for still captures and if video is unavailable.
The controls, questions and plan rows stay in the document. Check `path.13`
and the manually started run in `merge.1`. The latter should stay still until
the learner starts the run. A later cab step opens on the frame the clip stopped at.
The iPhone app sets `allowsInlineMediaPlayback`. Without it, iPhone opens the clip in its full-screen player.

The opening pairs `handoff.webp` with `handoff.bin`. The latter is a 129 × 129
grid of unsigned depth samples, row-major from the top left, near = 255. A local
Depth Anything V2 Small pass supplied the values. No inference runs in the app.
`deck/src/engine/21-miniatures.js` projects the texture onto a relief, moves the
camera and lights the eye and ticket. This angle is deliberately narrow. If
replacing the portrait, regenerate the grid and check the eye and hit coordinates
against the new art. Keep markers and keyboard actions in the document.

The painted rooms in `37-set.js` share the deck renderer across chapter
introductions, working steps, optional training and the final review.
In the Daily Drill shell, `40-journey.js` selects
one room per task and keeps its camera between steps in the same room. Its `places`
table supplies the room, visible tool or repository name and light for each step.
The undo panel switches to Azure Databricks as soon as the warehouse page replaces
the run. The wheel rests while the warehouse is stopped and during the Registry example.
The ticket introduction uses the night platform. On phones its shade reaches the first
line of the request sooner than on the shorter chapter cards.

Keep the signal unlit when a decision is waiting. Suppress the arrival spark on a resting wheel or an unlit signal. The lamp
is painted red in the original image, so the shader also covers the lens and reflection.
`41-desk.js` introduces a request and provides the first edit using lines 3–9
from `Deck.screens.editor`. Previewing the example leaves the progress record alone.
The insert button calls the course's existing `Deck.doit("you")`. The same lesson
clock drives later edits, the plan, live cost and decisions. `42-mentor.js` borrows
a small area of the existing renderer before the main pass to draw a brief
reaction beside the written feedback. The head tilts for a clue and nods after
success. The feedback remains usable without the portrait. The unwrapped export without the
art still uses the original diagram renderer. Verify the actual training steps after
each change, including `path.1`, `path.4` and `path.14`.

`shifts.webp` holds the night and morning portraits side by side. `rooms.webp` has the
generator, unused archive, signal and cab in reading order. The GitHub scene uses
`dispatch.webp` on curved windows with the console closer to the camera. `shift.bin` holds six 129 × 129
unsigned depth grids in walkthrough order, starting with the night portrait. Each grid
uses the same row order and depth convention as the opening, sampling the inner 98.6%
of its tile to avoid seams. Regenerate the matching grid and check the lighting coordinates
if a painting changes. The camera travel is limited to the painted view.

`38-guide.js` binds a small Three.js skeleton to each of the three portrait reliefs.
The spine carries the head and wrist. Hair follows the head. The floating ticket
has its own joint and stays planar. The eyelid covers the eye and its glow during
a blink. When changing a portrait, match its outline, pivots and eye coordinates
to the new tile. Keep the illustrated face separate from the ticket shortcut.
Tapping the face gives a nod without advancing the lesson. This is a fixed-angle
character, with no back or side views. Dispose the skeleton with its shot.

The shader also lights the generator, seal, signal and cab. Rain and sparks use
separate geometry. The decision, evidence and results also work without WebGL.

Keep the images out of the main course page. Add a new image to the wrapper, shell,
Dockerfile and Dockerfile.dockerignore together. Only a visit with
`?from=drill` gets the return link. Keep the same inputs in the standalone container and in
the offline bundle. On phones the opening card folds its tasks and goals behind one
button so the mentor and ticket remain visible above it. Desktop shows both goals.
The map and tour use `?from=drill&basics=map` or `?from=drill&basics=tour`. Both open the
Learn and Play briefing. **Back to map** returns to the original stop. The older `ticket=map` and
`ticket=tour` links do the same.

The order of the story is the order of the files in `deck/src/scenes/`, then of the stops in
each file: the mission, from a file to a warehouse, your week on call, your own ticket and
Mission complete. After it come two optional parts. The next level (`level: "next"`, the stops
`job` and `merge`) follows the story's own rules for questions and moves. Go deeper (`deep`)
does not. `tests/test_deck.py` pins the order. Step names such as `failed.0` are saved in
learners' browsers, so a step that moves needs an entry in `Deck.stepMoves` (`05-place.js`).
Mission complete is one step with three moments: the celebration, three questions, then what to
do next (two optional ways on, and a folded list for a first real ticket). `UI.finalSeen()`
remembers the celebration with its own mark, never by looking at kept answers.
The regular link opens the mission or resume card. Keep the resume and chapter
cards independent. The first chapter review (`trouble.0`) shares a story step with the next
chapter. While the check is open, `33-check.js` tells `30-ui.js` to show only the
review. Finishing or skipping reveals the new request. The plan stays above the decision. A step with a move offers its question only after the move.
The mode switch is on the first chapter card. Lesson review uses the same question controls for
extra cases after the main ticket and the next level. The course link stays above the scroll area on phones. It
opens the course root on the server and the neighboring index file on iOS.
`make design` checks this transition and the exit at both sizes and difficulties.
A question with choices has its own phone layout (where the clue and the coach's line stand, what
folds once it is answered, what gives way on a small screen): the rule is in
[DESIGN_SYSTEM.md](DESIGN_SYSTEM.md#a-question-on-a-phone), and
`node scripts/question-fit.mjs` checks it in Chrome at six phone sizes and one wide window (about two minutes; it needs the built deck, and is not part of `make check`).
See the [training review](PLATFORM_TRAINING_REVIEW.md) for the
question grades, replay checks and ownership assumptions. Run `tests/test_deck_image.py` to check that the image assembles in isolation.

**A step the learner settles in moves.** Tuesday's drift step (`manual.1`) has a `find` block in
`40-mistakes.js`: the learner finds the line in the plan, decides what to do first, then reads the
reply before the run goes on. `deck/src/engine/43-find.js` draws it, and its `phase()` is the one
word the scene, the signal lamp and the text all follow. Every line in `find.lines` needs a true
answer in `find.miss`. Normal gives a clue after one wrong tap and a glow after two. Hard never
glows and gives a clue only when asked. The dark board over the words lights only the value that
disagrees, and each moment shows one thing to do: the run's own buttons, the cost and the
narration step back while the learner works. Its styles sit between `FIND-START` and `FIND-END`
in `server/deck-shell.html`.

**The deck's thumbs.** `35-feedback.js` draws the row under an answered question and after a chapter,
and posts to `/api/deck`. After changing it, look at a live server with and without
`DRILL_TEAM_SUMMARIES=1`: the line that says managers can see the answers appears only with it.
See [deck/README.md](../deck/README.md), "Thumbs and recorded answers".

**Platform map.** `PLATFORM_STAGES` in `page.html` groups the core topics by task.
Add a new core Platform topic to a stage in course order. **All topics** reads the
whole track, including extra modules from content packs. Opening a stage only
filters what is visible. Lesson numbering, links and saved progress use the full track.
Tap the landmark or the artwork in Quick practice to explore the cities. The map shares
`tourCamera` with the full tour. Keep the left side draggable and leave room for phase
swipes on the right. **Follow a change** opens the separate Platform deck.

**Add a module or a track.** A module file plus its place in `PATH` or `TRACKS` in
`modules/__init__.py`; a sprite symbol `s-<lesson id>` in `page/sprite.svg` for each lesson's sticker; `MOD_ICON` for the
module's icon. [PAGE.md](PAGE.md), "Tracks".

## Before you call it done

- Use `make ui` for the edit loop. Before committing run `make check` for the wider
  local suite. MLflow integrations and notebook executions run with `make test` and in CI.
  `make preview` disables tracing and retrieval for local design work.
- Restart the preview server (it caches the page), then check **375×812 and 1366×860**, in
  **Dusk and Light**. No sideways scroll; taps at least 44px; keyboard focus
  visible; text readable.
- New UI text is plain, short and kind. Judgement tasks ask one question per screen; help is a
  clue first, then the answer.
- `tests/test_page_upkeep.py` holds the checks that keep the page easy to look after. It fails on a
  colour written out as numbers (use a token), on a page that outgrew its weight budget (the test
  says how the ceilings were set and how to raise one on purpose), on two stickers sharing a line of
  `page/sprite.svg`, and on the two Dark blocks of `tokens.css` drifting apart.
- About twenty tests run the page's own script in node. Without node they are skipped, and the run
  ends with a line saying how many were skipped and that the page's logic was not checked. Where
  `CI=true` is set (GitHub sets it) a test skipped for want of node fails instead, so a green run
  always means the page's script was run. Install Node 18 or newer to run them on your computer.
- Update this page, [PAGE.md](PAGE.md) and [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) where they
  describe what you changed. `tests/test_content.py` checks that the section markers above still
  exist in `page.html`, so renaming a section means updating the map.
