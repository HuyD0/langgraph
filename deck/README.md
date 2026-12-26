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
row of Lesson review and of the final card's Keep practising, shown only where `./api/health` answers with
`"deck": true`; `./#track-platform` here, the platform track's room). In the sources a word is a token,
`__DECK_BRANCH__`. Another set of words is a file with some of the same keys:

    node deck/build.mjs --words <file> --out <page.html>

An unknown key, a value of the wrong shape (a title is 16 characters or fewer) or a token left
over stops the build. With `--words` the denylist is not used: an overlay is where real names go.

## Arriving from Daily Drill

Daily Drill opens the deck with `?from=drill`. The optional `&basics=map` or
`&basics=tour` remembers where to return. Older `&ticket=...` links also work. Where a file gets only its name and a plain `#name`
(claude.ai), the same is said in the hash: `#drill`, `#drill-basics-map`, `#drill-basics-tour`,
`#drill-ticket-map`, `#drill-ticket-tour`. `Deck.entry` in `src/engine/00-core.js` reads both, the
query first, and takes a hash it read off the address. It keeps that `#name` for the tab
(sessionStorage `deck.entry`, which the course's shell also reads for its return link), so a reload of
the deck alone still knows the way back. The opening offers Learn and Play. Links to a step, word
or lesson review still take the reader there. Every reader uses `Deck.entry`, never
`location.search`. This was added in this copy: make the same change where the deck is authored
before the next export, or the export will undo it.

## Chapters and the cab

In the Daily Drill shell, **Chapters & games** on the briefing and **Map** or **M** during
training open `src/engine/43-chapters.js`. The two chapters use the existing goal cards.
A learner can pause after a task or at the end of a chapter. **Where does my change go?**
opens the original diagram. The plain export keeps that diagram as its map.

The chapter cards use the planner's task boundaries. The first shows step ranges
and the second shows the week on call. Keep the labels in `43-chapters.js` in sync
with the tasks. A tick means the learner covered every step in that group.

### Three independent missions

[Chapter plan and proposed follow-ups](../docs/PLATFORM_CHAPTERS.md)

The opening offers **Learn · Chapter 1** and **Play First Train** side by side.
A return visit can resume a lesson and a saved game independently. The map
always lists all three missions. The old six-stop rehearsal and its session
state are retired. The reference book retains lesson review and checklists.

On the map, completed chapters offer **Review**. Cleared games stay under
their chapters with a check and **Replay**. Leaving a replay midway changes
that action to **Resume**. The header counts a game once, however many times
the learner finishes it. Only lessons advance the chapter total.

Each mission is a local simulation. The map opens it without a lesson prerequisite.
The first two are also on their chapter cards. A game save never advances a
lesson, awards points or moves a planned stop. Tap, click or use the keyboard.
In the first two games you can also drag the courier.

| Mission and skill | Shortcut in the previous design | What the player must do now |
| --- | --- | --- |
| **First Train** · take a change from a file to a working warehouse | Toggle Copy and a timer, then follow the handoffs | Compare the highlighted line with the runbook. Choose a setting name and use **Apply change** to edit the draft. Keep shared, inspect a fresh plan after merge and test the new warehouse. If a new deletion appears, restore the entry in the team file and get the repair reviewed before merging again. |
| **Night Watch** · recover from a failed apply | Open Live and advance the clock to unlock the retry | Pair the failed operation with its live reading, trace a later change to the right operator and revert the edit that would replace the warehouse. Replay changes the surviving operation and the operator, and can put access at risk instead of the name. |
| **Friday’s shift** · distinguish a wrong file from a later change | Follow the suggested response and drag a timer until the lights match | Act on the report owner’s explanation, diagnose two Finance requests in either order and send both live readings. Fix a bad file in GitHub. Stop a recurring job with its owner. Replay changes which warehouse has each problem. |

Each mission teaches its controls through the work. File holds a draft or the
team’s saved settings. Run shows what Terraform proposes or what it did.
Live shows the warehouse the crew uses. Nao gives less direction on replay.
The cat carries requests. Every action works without a drag.

Starting the Finance break records both live timers. Closing mid-break saves the clock. A late repair helps the next
shift and leaves the restart or extra idle time in the report. A clean plan alone
cannot prove that a warehouse meets the crew’s needs.

Keep the engines in `src/engine/` and matching stylesheets in `src/` with the
build list. `47-first-train.js` shares `46-idle.js` with the lesson.
`48-night-watch.js` and `44-friday.js` share the viaduct in `45-viaduct.js`.
The wrapper supplies the courier, portraits, cab, track and optional dialogue.
First Train starts silent. **Play Nao** lets the learner hear her introduction,
review and explanation of a discarded run. The plan stays clear after the
review. When the mission ends, the train leaves the bridge and blue light
rises from the tracks.
See [Writing and recording Nao](NAO.md) for the reusable prompt, scripts and
mouth timing. The [screen gallery](../docs/screens/README.md#first-train)
shows the mission on phones and desktops.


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
last decision and the final card for three. The extra question lists under Lesson review use
`opens: "cases"`. They unlock at the step named by `at` and can be repeated.

A step's own question (`predict`) may set `leadRepeats: true` when its `lead` only repeats what the
step's `screen` already shows: a phone then reads the lead out but does not draw it, so the fact is
said once. The build refuses the flag on a question with no lead or no screen. On a phone a question
also folds what was not picked, opens `results` as a sheet and gives way in a fixed order
(`UI.placeQuestion` and `UI.fitQuestion` in `src/engine/30-ui.js`; the rule is in
`docs/DESIGN_SYSTEM.md`, "A question on a phone"). This was added in this copy: make the same change
where the deck is authored before the next export.

For a new single-choice item in `src/scenes/05-place.js`, put a `wrong` array beside `options`
in the same order, with `null` at the correct index. Tell the reader the consequence of each
wrong choice and where to look. Hard waits for a clue request even when it shares an item
with Normal. Use `show` to change display order without changing a stored index. When the
decision changes, retire the original id and use a fresh one. Update the training review too.

## Thumbnails

`thumbs/` holds the pictures on the cards of "Review a chapter" (a row of Lesson review and of the final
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
