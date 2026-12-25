# The platform deck

A self-contained 3D deck, "The platform, one ticket at a time", served by the app at
`/deck.html` and published beside the page on claude.ai as `deck.html` (`uv run drill build-page`
writes that file to `dist/`; [docs/PAGE.md](../docs/PAGE.md), "Build and publish"). This folder is its source. It is a copy: the deck is authored elsewhere and copied
here by an export script, so change it there, not here.

## Build

Node 18 or newer, no packages, no network. Never on the app (`deck/**` is not synced).

    node deck/build.mjs              # writes src/drill/content/deck.html (commit it)
    node deck/build.mjs --verify     # builds in memory; exit 1 if the committed page differs
    node deck/build.mjs --lint       # only the checks on the scenes

The build checks every scene and every file or output it shows, then checks the page for
anything that looks real (Daily Drill's scrub shapes over the whole page, the deck's own rules
over what a viewer reads, and your denylist when there is one). Two builds are byte-identical.

## Words

`words.json` holds the words a viewer reads for the branch, the environment's folder, the four
repos (a short title and the GitHub name), the three stacks, and `drill.link` (the "Practise in Daily Drill"
row of Practice and of the final card's Keep practising, shown only where `./api/health` answers with
`"deck": true`; `./#track-platform` here, the platform track's room). In the sources a word is a token,
`__DECK_BRANCH__`. Another set of words is a file with some of the same keys:

    node deck/build.mjs --words <file> --out <page.html>

An unknown key, a value of the wrong shape (a title is 16 characters or fewer) or a token left
over stops the build. With `--words` the denylist is not used: an overlay is where real names go.

## Arriving from Daily Drill

Daily Drill opens the deck with `?from=drill` (and `&basics=map` or `&basics=tour` for the first
shift; the older `&ticket=...` opens it too). Where a file gets only its name and a plain `#name`
(claude.ai), the same is said in the hash: `#drill`, `#drill-basics-map`, `#drill-basics-tour`,
`#drill-ticket-map`, `#drill-ticket-tour`. `Deck.entry` in `src/engine/00-core.js` reads both, the
query first, and takes a hash it read off the address. It keeps that `#name` for the tab
(sessionStorage `deck.entry`, which the course's shell also reads for its return link), so a reload of
the deck alone still knows the way back. The first shift opens by itself only when the address names no
other place: a link to a step, a word or Practice, or a reload further on, goes there. Every reader uses `Deck.entry`, never
`location.search`. This was added in this copy: make the same change where the deck is authored
before the next export, or the export will undo it.

## Chapters and the cab

In the Daily Drill shell, **Chapter map** on the briefing and **Map** or **M** during
training open `src/engine/43-chapters.js`. The two chapters use the existing goal cards.
A learner can pause after a task or at the end of a chapter. **Where does my change go?**
opens the original diagram. The plain export keeps that diagram as its map.

The chapter cards use the planner's task boundaries. The first shows step ranges
and the second shows the week on call. Keep the labels in `43-chapters.js` in sync
with the tasks. A tick means the learner covered every step in that group.

**First Train** is Chapter 1’s optional game. Open its ticket directly on
the chapter map or from the chapter card. The ticket tracks game completion
separately from the chapter’s steps, scores and stopping points.

On a first visit, Nao introduces herself as the teammate who reviews the
change. The cat carries the draft. The player chooses how to add an entry
and sets its timer. Both choices update the visible `warehouses.yml` file.
The player can edit the same draft from the preview or send it to Nao.
A review that needs work offers a clue before the fix. After merging,
the player requests confirmation of a fresh plan and runs two reports.
Replaying switches the requested idle time between 10 and 20 minutes.

Keep `src/engine/46-idle.js`, `src/engine/47-first-train.js`,
`src/first-train.css` and the build list together. The first shift also uses
the clock. Its ring and scrubber replay a quiet interval after a report.
The scene stops drawing power at the simulated cutoff. No live job runs.
The Daily Drill shell supplies the courier, reviewer, cab and sunrise.

**Night Watch** is Chapter 2’s optional game. Start it on the map or on the
chapter card, even in a fresh browser. A courier moves between the file, the
run and the live warehouse. Drag the courier to a station or action, or use the
same buttons by touch or keyboard. The timer choice changes how long the crew
waits and which repairs they need. Run their report to release the train.
Replay changes the length of the break. The lesson and the game save separately.

Keep `src/engine/48-night-watch.js`, `src/night-watch.css`, `src/engine/45-viaduct.js`
and the build list together. The wrapper supplies the board and the shared
station art. See the [screens](../docs/screens/README.md#night-watch).

**Friday’s shift** is a separate practice activity on the map. It opens over
the planner and leaves the current chapter, stopping point and score alone.
Trace a size change with Nao, then take charge of two warehouses in either
order. Slide through a 20-minute break, edit each timer, review the plan and
check Live after the run. Starting the break commits its outcome. Fixes after
the crew returns change the timers but preserve what happened to the crew.
The shift can be resumed or replayed without taking a lesson.
Keep `src/engine/44-friday.js`, `src/engine/45-viaduct.js`, `src/friday.css`
and the stylesheet inclusion in `build.mjs` together when exporting this copy.
The wrapper supplies the portraits, handoff, empty track and optional dialogue. See the
[screen gallery](../docs/screens/README.md#fridays-shift).

The run screen passes its stage to `37-set.js` through the scene and `40-journey.js`.
The cab moves while the run is planning or applying. The wrapper supplies the silent clip.
In `40-mistakes.js`, the retry rows and the undo run also drive the live timer
comparison. Keep the timer at 10 throughout Monday's example. On Wednesday it
returns to 10 when the run finishes. Check both steps with **More** open and closed.
Keep this wiring and the chapter planner in the authoring source before the next export.
[The front-end guide](../docs/FRONTEND.md) describes the saved data and fallback.

## Thumbs and recorded answers

Under each answered question, and once after each chapter, the deck asks for a thumbs up or down
(`src/engine/35-feedback.js`). It shows and sends nothing unless the Daily Drill server sent the page
([docs/SERVER.md](../docs/SERVER.md), "What is stored"). `build.mjs` writes every question with its
choices and right answer into the page (`deck-questions`), so the server can put words to the ids it
gets. A question's id must stay the same when its wording changes: the reports then keep the old and the
new wording as two rows with one code, and mark the old one Replaced. To change the reasons under a thumbs down, change `WHY` in that file and
`REASONS` in `src/drill/server/deck_feedback.py` together (`tests/test_deck_feedback.py` compares them).
This was added in this copy too: make the same change where the deck is authored before the next export.

## Questions

Choose Normal or Hard at the start of chapter 1. In either mode the main route offers 20 decisions,
including the four tasks on the ticket card. Keep each check on the step that teaches it. Next
opens the question after the example or completed move. Use the chapter boundary for one
last decision and the final card for three. The extra question lists under Practice use
`opens: "cases"`. They unlock at the step named by `at` and can be repeated.

For a new single-choice item in `src/scenes/05-place.js`, put a `wrong` array beside `options`
in the same order, with `null` at the correct index. Tell the reader the consequence of each
wrong choice and where to look. Hard waits for a clue request even when it shares an item
with Normal. Use `show` to change display order without changing a stored index. When the
decision changes, retire the original id and use a fresh one. Update the training review too.

## Thumbnails

`thumbs/` holds the pictures on the cards of "Review a chapter" (a row of Practice and of the final
card). They are made where the deck is authored and show the
default words; a scene whose steps change loses its picture until they are made again (a note,
not an error).

## Rebuilding the renderer

The authoring checkout uses Three.js 0.187.0 and esbuild 0.28.2. The generator
in `tools/vendor-three.mjs` applies source checks before bundling and preserves
the license. Only a renderer update needs those packages. Regular builds read
the pinned file offline. The guide embeds the marked drawing sections from
`horizon.js` and leaves course interactions and saved progress in the app.

## CodeQL

`vendor/` (three.js, pinned in `vendor/three.version`), `example/` and `content/` (files the
deck shows) and the built page are left out of the scan; `src/` and `build.mjs` are scanned.
