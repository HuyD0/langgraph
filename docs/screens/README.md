# Screen gallery

Every main screen of the Daily Drill page, as it looks today, at phone (375×812) and desktop
(1366×860) size, in the Dusk and Light looks. Each picture says what the learner sees, which code
draws it, and how to change it safely. Use it to find your way around before you open
`page.html`, and to compare after a change.

How the code is organised: [../FRONTEND.md](../FRONTEND.md). Tokens, rules and components:
[../DESIGN_SYSTEM.md](../DESIGN_SYSTEM.md).

The [journey review](../UX_REVIEW.md) explains the changes. The screenshot script checks
that each screen fits the requested width before saving it.

## Retake the pictures

Use `make design` first to compare the work with the current gallery in
`.drill/design-review/index.html`. After reviewing the changes, retake the gallery:

```bash
uv run drill build-page
DRILL_TRACING=0 DRILL_RETRIEVAL=off DRILL_PORT=8791 DRILL_DATABASE_URL=sqlite:///.drill/screens.db uv run drill-server   # fresh database, leave it running
node scripts/screenshots.mjs http://127.0.0.1:8791
```

Delete `.drill/screens.db` first for a clean start (the done screen marks a lesson finished). The
script uses this computer's Google Chrome; set `CHROME=/path/to/chrome` if it lives elsewhere. To
add a screen, add a line to `SHOTS` in `scripts/screenshots.mjs` and a section here.

---

## Projects

Choose a goal, solve one problem per phase and take the tested Python into a notebook.
`page/project.js` owns the view and device-local drafts. `page/projects.js` supplies the tasks,
`page/project-lab.js` builds the notebook text and `page/project.css` lays out the workspace.

| Phone | Desktop |
|---|---|
| ![Pick a project in Light](project-list-phone-light.webp) | ![Project goals in Dusk](project-list-desktop-dusk.webp) |
| ![First step in Dusk](project-goal-phone-dusk.webp) | ![Choose a search source in Dusk](project-search-desktop-dusk.webp) |
| ![Combined tests in Light](project-code-phone-light.webp) | ![Train a classifier in Light](project-train-desktop-light.webp) |

| Experiment on a phone | Experiment on desktop |
|---|---|
| ![NIST context](project-experiment-phone-dusk.webp) | ![Inspect a run pair](project-experiment-desktop-light.webp) |
| ![Score the holdout](project-experiment-phone-light.webp) | ![Check the tool sequence](project-experiment-desktop-dusk.webp) |

![Notebook handoff in Dusk](project-finish-desktop-dusk.webp)

## Quick practice

The **Quick practice** card on Home opens one short example. **Theory & code** opens the same
problem in Python. **On the job** gives one decision with evidence. **Browse tasks** opens
the other examples on demand. The map and the daily path stay available throughout.

| Phone, Dusk | Phone, Light |
|---|---|
| ![First practice in Dusk](quick-phone-dusk.webp) | ![First practice in Light](quick-phone-light.webp) |
| ![A corrected fact](quick-reply-phone-dusk.webp) | ![The shorter timer](quick-timer-phone-light.webp) |
| ![Passed Python tests](quick-code-phone-dusk.webp) | ![A spam filter cutoff](quick-cutoff-phone-light.webp) |

![Browse work tasks on a phone](quick-pick-phone-dusk.webp)
![Practice notes in Dusk](quick-notes-phone-dusk.webp)

| Desktop, Dusk | Desktop, Light |
|---|---|
| ![First practice in Dusk](quick-desktop-dusk.webp) | ![First practice in Light](quick-desktop-light.webp) |
| ![Build an invitation](quick-invite-desktop-dusk.webp) | ![A failing Python test](quick-code-desktop-light.webp) |

![Review the release evidence on desktop in Dusk](quick-release-desktop-dusk.webp)

**What draws it.** `renderQuick()` in `page/quick.js` owns the examples and Notebook entries.
`page/quick-code.js` holds the Python exercises. `page/jobs.js` renders each decision and its
related lessons. Keep only one question visible. The city illustration and station seals use
`page/quick.css`. Check the content at phone width with the clue open.

## Home: today and the path

| Phone, Dusk | Phone, Light |
|---|---|
| ![Home on a phone in Dusk](home-phone-dusk.webp) | ![Home on a phone in Light](home-phone-light.webp) |

| Desktop, Dusk | Desktop, Light |
|---|---|
| ![Home on a desktop in Dusk](home-desktop-dusk.webp) | ![Home on a desktop in Light](home-desktop-light.webp) |

| Today's lesson done, on a desktop | Today's lesson done, on a phone |
|---|---|
| ![Done for today on a desktop](home-done-desktop-dusk.webp) | ![Done for today on a phone](home-done-phone-dusk.webp) |

| The first AI/ML platform assignment on a phone | The same assignment on a desktop |
|---|---|
| ![Platform assignment in Dusk](home-platform-phone-dusk.webp) | ![Platform assignment in Light](home-platform-desktop-light.webp) |

| A first visit after choosing Mix both | Returning at Check on a phone |
|---|---|
| ![First lesson preview](first-lesson-phone-dusk.webp) | ![Returning in Dusk](resume-phone-dusk.webp) |

![Switch daily paths and see which is selected](switch-path-phone-light.webp)

![Resume a lesson at Check on desktop in Light](resume-desktop-light.webp)

**What the learner sees.** The coach welcomes the learner against a rainy city
or the snowy hotel street. On a first visit, **Choose path** opens the path picker.
**Start your first assignment** takes the learner straight to the lesson.
An AI engineer helps Yuki at the hotel. An AI/ML platform engineer investigates
a setting in a file. With **Mix both**, the role matches today's lesson.
The greeting, assignment and lesson title are live text.

**More ways to practise** holds Quick practice, On the job and Explore projects
on the first visit. It also links to the map and, when available, the practice
shift. The six cities open phases on the map. When a new learner uses
**Start your first assignment** and tries a question, Home offers **Open map**
once on that device. Returning without an attempt leaves the tip for later.
On return visits the three practice cards sit below **How to get around**.
**Switch path** changes the daily choice.
The primary button resumes the saved step. Finishing a lesson brings first light,
"Done for today." and **Keep going**. The four steps light up as they are done.

On phones, **Map** replaces all of this with the lesson map and **Home** returns; the button is on
screen without scrolling, and the city strip scrolls sideways inside itself.
On desktop the lesson map sits under the welcome. During a saved lesson the map is put away and
**Browse lessons** opens it. Switching maps leaves the daily choice alone. Where available,
the Platform deck stays in the desktop header or on a card under the cities on mobile.

**Where the old parts of Home went.** The path picker sits above the greeting. The lesson card's title, time and button are the welcome's words and button; its four
bars are today's steps under the scene. The three pills are the three picture cards. The
first-visit picker is behind the same link. Reviews due, **Browse lessons**, the Platform deck card (its painting carries a **Start shift** pill), the Study list row and the leaderboard card follow under the city strip, in
that order. The top bar (week dots, Map, Platform deck, Search, Notebook) is unchanged.

**What draws it.** `renderHome()` in `home: the learning path` calls `todayLesson()` and
`lessonSteps()`. The welcome is `.hello.wl-hero`, drawn by `page/welcome.js` and styled by
`page/welcome.css` ([FRONTEND.md](../FRONTEND.md), "The welcome"); `railHtml(null, viewing, preview)`
draws the phase tabs. The artwork uses the same `--sky*` tokens in both looks.

**Change it safely.** Keep one primary button, in the welcome, and keep nothing over it or the
lesson title. Put daily actions in `.daily` and lesson browsing
in `.atlas` inside `renderHome()`. Phase text comes from `D.lifecycle`.

## A phase room

| Design in Tokyo | Monitor in Kyoto |
|---|---|
| ![Tokyo on a phone](design-phone-light.webp) | ![Kyoto on a phone](monitor-phone-dusk.webp) |

![Build in Nara](build-map-desktop-light.webp)

![Evaluate in Osaka](evaluate-desktop-dusk.webp)

![Ship in Kobe](ship-desktop-dusk.webp)

![Platform introduction with the deck on desktop](platform-desktop-dusk.webp)

![A phase room on a phone](phase-room-phone-dusk.webp)

**What the learner sees.** The six phase tabs trace a trip through Sapporo, Tokyo, Nara,
Osaka, Kobe and Kyoto. The city also appears next to the phase number. Each painting has a
matching emblem. The sparkle button swaps the painting for the interactive line drawing.
In the drawing, blue fire moves through the scene alongside a spirit
that gets weaker as you finish the phase's lessons: eyes close, it shrinks and cracks, and the
last lesson breaks it apart. On the left hill a white-haired, blindfolded hero drawn in glowing outline, in a long high-collared
jacket, grows in three stages as you finish the phase: calm with a hand at his blindfold and faint rings
(under a third done), two fingers raised to his lips in a sign, cyan rings round his shoulders and a red one lower (from a third),
arms open inside a field of stars, galaxies and great circles (from two-thirds). On top, a small touch for
the phase (a scanning ring, a line of energy, a blue and a red orb, measuring arcs, a beam, a quiet halo)
leaves from his hand. Tapping him lifts his blindfold: his eyes ignite blue and his aura flares, until
you tap him again (for this visit, `hzAwake`); tapping anywhere else fires at the spirit. The first time you see a finished phase (or the finished track), the hero takes his finishing
stance, charges and fires a blast across the banner, and the spirit breaks apart; after that the
room shows only the stain (`horizonFinale`, remembered on the device as `drill-hz-won`). The room is remembered only when the
three seconds end with the banner still on screen (`horizonFinaleEnd`): if Home is drawn again while it plays, the finale starts again,
and if you leave before the end it plays on your next visit. Changing phase reshapes the hills; tapping the banner strikes the
spirit. The current phase's landmark is lit in blue. Then its emblem in the title card, what
you come out with, then one scene per module. The scene with the next lesson stays open. The
others fold to a topic title and one completion count. On the stickers, a done lesson is filled with the path's colour and has a tick on its corner, the Next lesson has a ring and a glow that breathe, and lessons not started yet are quieter but open with one tap. The line after a done lesson glows.

**What draws it.** `phasePage()` (scenes and `sticker()`, which adds the tick and the ring and glow layer), `.book.room`, `.paperN` (each
phase has its own paper), `emblem()` for the chapter icon and `cityPanel()` for the painting.
`page/city.css` positions each crop and the lights. The alternate view is `horizonHtml()` /
`horizonDraw()` in `page/horizon.js`, styles in `page/horizon.css`.

**Change it safely.** A new phase is a content change (`LIFECYCLE` in `modules/__init__.py`) plus
a shape in `phShape`, a paper, a banner scene (one entry each in `HZ`, `HZ_ENERGY`, `HZ_AT`), and its
part in the films (`STOPS` in `story/beats.js`, `ACTS` in `story/acts.js`, `N` and `NIGHT` in `story/engine.js`).
The six-phase count is tested. The banner is decorative: keep it `aria-hidden`, its colours tokens
(`--path`, `--accent`, `--fx-*`), and its art original line art.

## Tour Japan

| Desktop | Phone |
|---|---|
| ![Sapporo](tour-desktop-dusk.webp) | ![Nara](tour-phone-dusk.webp) |
| ![Kyoto](tour-desktop-light.webp) | ![Akihabara](tour-phone-light.webp) |

Turn the landmark on the left of the lesson map by dragging it. Swipe the painting
on the right to change phase. Tap the landmark or the Quick practice artwork to explore
the cities. When resuming a lesson, choose **Browse lessons** to reach the landmark.
Inside the tour, drag the miniature or use its two rotation buttons.
The spirit emblems and arrow keys change cities. **View lessons** shows the selected
part of the map. In Akihabara, **First shift** opens a four-minute simulation.
**Back to map** returns to that stop, even before the page knows the deck is available (the server's answer, or on claude.ai the file found beside the page).
Closing the tour keeps the same daily path and lesson. `page/landmarks.js` builds and
projects the models. `page/tour.js` controls the camera, location and navigation.

## The platform deck

![Akihabara on desktop](deck-desktop-dusk.webp)

![Akihabara on an iPhone-sized screen](deck-phone-dusk.webp)

The opening shows the mentor offering a ticket on the platform. On a phone the
briefing sits below the picture. Tap the ticket or choose **Start your first shift**.
**I know the basics** goes straight to chapter 1.
`server/deck-shell.html` supplies the course styles and the return control. Check both the
first visit and a return visit. Resume and its warm-up question take priority over decoration.

### Chapter map

Choose **Chapter map & games** on the briefing or **Map** during a step. The example
shows Wednesday in the second chapter. The learner can finish the current
task at step 7 or stay through step 11. The map uses `43-chapters.js` and
the existing Akihabara rail painting in `server/deck-shell.html`.

| Desktop | Phone |
|---|---|
| ![Route and session choices](chapters-desktop-dusk.webp) | ![Plan a shorter session](chapters-phone-dusk.webp) |

### First Train

Choose **Play First Train** on the map or on the Chapter 1 card. Each game
has its own ticket and completion mark. Nao explains the job before you
open `warehouses.yml`. Restore the shared entry and tap a setting name.
Compare the highlighted line with the runbook. Choose a name, check the
proposed line and select **Apply change** to update the draft.
Compare the plan with the request. You can edit the same file or send it to
Nao for review. Tap **Play Nao** to hear her lines. You can move on while
she speaks. **Stop Nao** silences the current and later lines. Once a line
finishes, **Replay Nao** plays it again. Check the fresh plan for unexpected
deletions. If one appears, repair the team file and get it reviewed again.
Run the report on the new warehouse, then send the update to platform 3.
Choose **See the train off** to watch it leave the bridge at sunrise.

| Stage | Desktop | Phone |
|---|---|---|
| Meet Nao | ![The reviewer](train-intro-desktop-dusk.webp) | ![The first handoff](train-intro-phone-dusk.webp) |
| Edit the draft | ![Repair the file](train-yard-desktop-dusk.webp) | ![Restore the shared entry](train-yard-phone-dusk.webp) |
| Check a setting name | ![Compare the size with the runbook](train-lookup-desktop-dusk.webp) | ![Edit the highlighted line](train-lookup-phone-dusk.webp) |
| Check the plan | ![The proposal](train-preview-desktop-dusk.webp) | ![Edit or request a review](train-preview-phone-dusk.webp) |
| Hear Nao’s review | ![Approved repair](train-review-desktop-dusk.webp) | ![Nao reviews the repair](train-review-phone-dusk.webp) |
| Send the update | ![After Auto Stop](train-idle-desktop-dusk.webp) | ![Platform 3](train-idle-phone-dusk.webp) |
| See the train off | ![The bridge at sunrise](train-dawn-desktop-dusk.webp) | ![The completed mission](train-dawn-phone-dusk.webp) |

### Night Watch

Choose **Play Night Watch** directly on the map or on the Chapter 2 card.
The game has its own save. Tap File, Run or Live to compare the
file, the run log and the live warehouse. Pair the failed operation with
its live reading. Trace the later edit and revert the rename or loss of access. The train leaves after the crew gets its report.

| Incident | Desktop | Phone |
|---|---|---|
| Planning failed | ![Run log](watch-fault-desktop-dusk.webp) | ![Choose a station](watch-fault-phone-dusk.webp) |
| A rename could replace the warehouse | ![Inspect the replacement](watch-rename-desktop-dusk.webp) | ![Discard the run](watch-rename-phone-dusk.webp) |

### Friday’s shift

Choose **Friday’s shift** on the chapter map to practise without changing
your place in the chapter. Turn on the speaker to hear the dialogue. Check
why the size changed, then take either Finance request first. Compare File with Run and Live. Nao steps back after the first repair. Repair the file or contact the owner of a job.
Send the live readings to Finance. Use Radio to start the break. Starting the break records what happens to both teams. You can
still repair a timer after the crew returns.

| Desktop | Phone |
|---|---|
| ![Investigate the change](friday-brief-desktop-dusk.webp) | ![Read the plan with the reviewer](friday-brief-phone-dusk.webp) |
| ![Inspect the timer edit](friday-predict-desktop-dusk.webp) | ![Check which change to revert](friday-predict-phone-dusk.webp) |
| ![Review the fresh plan](friday-verify-desktop-dusk.webp) | ![Check the repair before Nao confirms](friday-verify-phone-dusk.webp) |

### Chapter openings and progress

The first chapter shows how many steps each task takes. The second follows
the working week. Friday shows completion once all eleven steps are covered.

| Desktop | Phone |
|---|---|
| ![Four tasks in chapter 1](chapter-open-desktop-dusk.webp) | ![Step ranges and difficulty](chapter-open-phone-dusk.webp) |
| ![The week on call](chapter-week-desktop-dusk.webp) | ![The five days on a phone](chapter-week-phone-dusk.webp) |
| ![Friday review](chapter-recap-desktop-dusk.webp) | ![Chapter 2 complete](chapter-recap-phone-dusk.webp) |

### Your first shift

The same ticket follows a first-time learner through six stops. The guide blinks,
offers the ticket and waves at sunrise. Tap the face for a nod. Only the ticket
and the action button move the learner past the opening. The paintings have depth,
with moving light and rain. Each decision remains available from a keyboard. The timer, file, plan and
live result are ordinary text. Choose **Back** to revisit a decision or **Exit shift** to return
to the briefing. **Find the setting** stays in place while you compare the timers.
The same tab remembers an unfinished shift. At the end you can continue into
the chapter or choose **Practise again**.

Read both rows of the plan. The lamp stays off until you choose. Running the unsafe plan
shows the danger in red. Pausing for review shows the corrected plan in green. After the
merge the lamp goes out while the run waits for a teammate.

| Stop | Desktop | Phone |
|---|---|---|
| Take the request | ![guide on desktop](night-guide-desktop-dusk.webp) | ![guide on mobile](night-guide-phone-dusk.webp) |
| Compare idle timers | ![hall on desktop](night-hall-desktop-dusk.webp) | ![hall on mobile](night-hall-phone-dusk.webp) |
| Propose an edit | ![file on desktop](night-file-desktop-dusk.webp) | ![file on mobile](night-file-phone-dusk.webp) |
| Review a deletion | ![signal on desktop](night-signal-desktop-dusk.webp) | ![signal on mobile](night-signal-phone-dusk.webp) |
| Verify the live timer | ![verify on desktop](night-verify-desktop-dusk.webp) | ![verify on mobile](night-verify-phone-dusk.webp) |
| Finish the shift | ![dawn on desktop](night-dawn-desktop-dusk.webp) | ![dawn on mobile](night-dawn-phone-dusk.webp) |

### Full training

Step 3 starts with a team request. Pick a location to explore it, then choose
**Follow the change**. See the route and find the right environment before
editing the warehouse file. **See an example** previews
the indentation without completing the task. Add the entry on line 7, then
choose **Check the file**. The glossary and help are under **Tools**.

| Desktop | Phone |
|---|---|
| ![The team request](walk-dispatch-desktop-dusk.webp) | ![Following the change on mobile](walk-dispatch-phone-dusk.webp) |
| ![The warehouse file](walk-dispatch-file-desktop-dusk.webp) | ![Editor on mobile](walk-dispatch-file-phone-dusk.webp) |
| ![The running warehouse](walk-dispatch-engine-desktop-dusk.webp) | ![Warehouse and example cost on mobile](walk-dispatch-engine-phone-dusk.webp) |
| ![Monday's new plan and unchanged timer](chapter-retry-desktop-dusk.webp) | ![5 minutes proposed and 10 live](chapter-retry-phone-dusk.webp) |
| ![The drift found and put back: three values agree again](walk-drift-desktop-dusk.webp) | ![The drift step on mobile](walk-drift-phone-dusk.webp) |
| ![Wednesday's undo is applying](chapter-undo-desktop-dusk.webp) | ![The live timer is updating](chapter-undo-phone-dusk.webp) |
| ![A ticket of your own](walk-ticket-desktop-dusk.webp) | ![Ticket on mobile](walk-ticket-phone-dusk.webp) |
| ![A signal at the junction](walk-junction-desktop-dusk.webp) | ![The junction on a phone](walk-junction-phone-dusk.webp) |
| ![Daybreak above Mission complete, the celebration](walk-sunrise-desktop-dusk.webp) | ![Mission complete on mobile](walk-sunrise-phone-dusk.webp) |
| ![The last three questions, after the celebration](final-check-desktop-dusk.webp) | ![The last questions on mobile](final-check-phone-dusk.webp) |

The signal at the junction also appears in the [chapter review](#chapter-review).
`deck/src/engine/40-journey.js` selects the art on each working step.
Check each location, the editor, the live cost and the return from Look around.
On the pull request step, **Next** and its arrow stay side by side as the
scene finishes. On phones under 360px, Previous uses just the back arrow.
The questions and controls remain ordinary HTML.

### Chapter review

| Desktop | Phone |
|---|---|
| ![Chapter review on desktop](review-desktop-dusk.webp) | ![Chapter review on a phone](review-phone-dusk.webp) |
| ![Plan review on desktop](review-plan-desktop-dusk.webp) | ![Plan review on a phone](review-plan-phone-dusk.webp) |

The chapter 1 check shows the relevant request and one decision. Finish or skip the
review to see the chapter 2 assignment. **Take it** reopens any unanswered questions.
In Hard, read the proposed warehouse name and choose what to do before merging. **Previous** stays
in the walkthrough. **Daily Drill** at the top returns to the course.
After an answer, **Review the steps** opens the related examples.

## The Platform track

| Phone, Dusk | Desktop, Light |
|---|---|
| ![The Platform track on a phone](track-phone-dusk.webp) | ![The Platform track on a desktop](track-desktop-light.webp) |

**What the learner sees.** The Platform tab opens an underground server room in Akihabara.
Use **First shift** for a short introduction or **Follow a change** to enter the platform deck.
The map groups the lessons into four stages. Choose a stage for its topics, or **All topics**
for the complete index. Expand a topic to see lesson titles and octagons numbered P1.1 and
onward. Only upcoming lessons say “Soon”. Browsing keeps the daily path and progress intact.

**The interactive drawing.** The sparkle button reveals the scene in teal with a stack of workspaces, a pipeline, and an octagon ward
(the track's shape) that closes a little more with every lesson until the spirit is sealed and
broken. The track has its own spirit, the drift stack: three crooked boxes like workspaces that no
longer match their config, with loose cables for arms (`hzDriftStack()`). `hzTrackScene()` in `page/horizon.js`; the teal comes from `--hz-ink: var(--track)`.

**What draws it.** `trackPage()`, `trackOverview()`, `trackTopics()`, `TRACKS`, `trackOf`, `.book.room.track`, `.paper6`, `.stk.soon`;
teal comes from the `--track*` tokens.

**Change it safely.** Add modules to the track in `TRACKS` (`modules/__init__.py`). Placeholders are
`planned(...)` in the module file. Keep teal for the track only.

## A lesson: Learn

| AI engineering in Sapporo | Platform in Akihabara |
|---|---|
| ![The Learn step on a phone](lesson-learn-phone-dusk.webp) | ![The first platform lesson on a phone](lesson-platform-phone-light.webp) |

![AI lesson on desktop in Light](lesson-learn-desktop-light.webp)

![Platform lesson on desktop in Dusk](lesson-platform-desktop-dusk.webp)

![Five stops for a field in a settings file](learn-stops-phone-dusk.webp)

![The first lesson's story: four ideas on the glass map, on desktop in Dusk](lesson-story-desktop-dusk.webp)

**What the learner sees.** Back, the sticker and module, then the city, phase and lesson title
beside a small landscape. The four steps stay in order above the lesson text and its example.
On a phone the first platform lesson links to the four-minute first shift.
The first AI lesson is told as a story: a painting of Yuki's office with one short passage under it,
in eight parts. "Read this as text" shows the paragraphs instead.

**What draws it.** `openLesson()` → `lessonBar()` for the line, then `setStep(0)` → `learnPane()`, which hands
over to `storyLearnPane()` (`page/scene-story.js`) for a lesson with a `story`;
the stepper and bottom bar are `setStep()` and `renderFoot()`. Styles `.lessonbar`, `.lb-shape`,
`.lb-t`.

**Change it safely.** Lesson words live in `modules/<module>.py` (`learn=`, `example=`). The
bottom bar has one primary button, "Next". While a story is unfinished that button is quiet and says "Skip to Check".

## A lesson: a trust mark

![A trust mark's tooltip, opened](trust-mark-phone-dusk.webp)

**What the learner sees.** A small ember right after the words where the lesson touches
responsible AI, privacy or governance. Tapping it opens a tooltip: the trustworthy-AI trait, the
NIST AI RMF reference, a perspective, one tip, and seven dots for the traits practised so far.
Unopened marks give off embers until they're opened.

**What draws it.** `learnPane()` calls `withTrust()` for each paragraph, which places
`trustMarkHtml()` after the note's phrase and adds `trustPopHtml()`; `openTrust()` and
`closeTrust()` run from their own click and Escape listeners in the `trust marks` section.

**Change it safely.** The notes are `content/trust.py`, one per lesson at most; the phrase must
appear once in the Learn text (a test checks). Colours are `--mark` and `--mark-glow`.

## A lesson: a diagram

![A trace drawn as a tree with time bars](diagram-phone-light.webp)

**What the learner sees.** One picture in the Learn step, drawn from the lesson's own example:
here the trace from Reading agent traces as the tool shows it, a tree on the left and time bars to
scale on the right, the critical path filled in blue. A caption and amber-numbered notes under it
say the same thing in words.

**What draws it.** `learnPane()` places `diagramHtml(L.diagram)` after the paragraph the data
names; one `dg<Kind>()` function per kind in the `lesson diagrams` section draws the SVG. Some
pictures step through on Back and Next (`steps`), some play once (`play`), some are a before-and-
after pair, and in Build `livePic()` draws the same kind from what your function returned.

**Change it safely.** The data is `content/diagrams.py`, one per lesson at most; every label must
appear in the lesson's words (a test checks). Colours are `accent` and `hint` only.

## A lesson: a sticker callback

![A sticker callback's card, opened](callback-phone-dusk.webp)

**What the learner sees.** Where a lesson uses an idea taught earlier, the sticker from that
lesson sits right after the phrase, here the 1.4 sticker after "Good clients retry". Tapping it
opens a card: the idea (Reliability), what it means here, and a way back to 1.4. A sticker not
opened yet glows softly; one from an unfinished lesson shows a solid outline and offers the lesson.

**What draws it.** `withTrust()` places `cbMarkHtml()` after each callback's phrase and adds
`cbPopHtml()` under the paragraph; `openCb()` and `closeCb()` run from the `sticker callbacks`
section's own listeners.

**Change it safely.** The data is `content/callbacks.py`, one or two per lesson, each pointing
to an earlier lesson (a test checks). Colours are `--path`, or `--track` for the Platform track.

## A lesson: Look again

![The Look again card after a wrong pick](look-again-phone-light.webp)

**What the learner sees.** After Learn, one question that uses the earlier idea. A wrong pick is
crossed out and the clue shows, with "Show me the answer" below; right on your own lights the
sticker in the corner. It never changes the result card.

**What draws it.** `learnPane()` adds `againHtml()` after the example; picks go through
`againStep()`, which saves `lp(id).again` and redraws just the card.

**Change it safely.** The question is the `again=` of a callback in `content/callbacks.py`,
written with `ask(...)`: three options and a clue.

## A lesson: Check

![The Check step after answering](lesson-check-phone-dusk.webp)

One small portrait accompanies the reply. `lessonCoach()` groups a wrong try and a clue
together, then swaps the expression for a correct answer or a reveal. Check, Explain, Practice
and Ask share the same sheet. `revealFeedback()` keeps the new text above the footer.

**What the learner sees.** Up to three multiple-choice questions, one at a time ("Question 1 of
3"). A wrong pick is crossed out and they try again; help is a clue, then the answer. Once a
question is right, the reason shows and the tutor offers "Why not ...?" and "Give me a harder one
like this" (not before: it would give the answer away).

**What draws it.** `checkPane()` with `checkQs()`; answers are `checkPick`, `checkHelp`, `checkNext` (`data-opt`, `data-chk-help`, `data-chk-next` in the `events` section); the
tutor chips are `askPanel()`, and the tutor gets `askContext()`, which includes the module's
`setting`.

**Change it safely.** Question 1 is `question(...)` in the lesson; questions 2 and 3 are `ask(...)` in `content/checks/<module>.py`, with the writing rules at the top of `content/checks/__init__.py`. Keep exactly one right answer
and a plain `why`.

## A lesson: Build (code)

![The Build step with code on a desktop](build-code-desktop-dusk.webp)

**What the learner sees.** The task, a fill-in-the-blanks scaffold (or a blank start), Run tests
in the bottom bar, hints that go step by step, and a Learn panel with the ideas it needs.
On desktop the brief sits beside the editor. They stack on narrow screens. Practice keeps
one question per screen, with a clue before the answer. Long code lines scroll inside the example.
YAML shown as evidence under a practice question is the exception: on a narrow screen it wraps, and what
wraps hangs two spaces deeper than its line began, so the name the question asks about is never off screen.

**What draws it.** `loadProblem()` and the `build step`, `hints, review, solution` and `editor`
sections; the code runs in the browser with Skulpt (`Python literals and test harness`).

**Change it safely.** Everything about an exercise is `exercise(...)` in the lesson.
`drill build-page` fills each scaffold's blanks with `fills` and runs the tests, so they can't
drift apart.

## A lesson: Explain

| Gaps, with a clue (Dusk) | Finished (Light) |
|---|---|
| ![Explain with a gap and a clue](explain-gaps-phone-dusk.webp) | ![Explain finished](explain-done-phone-light.webp) |

**What the learner sees.** The lesson's sentence with two or three gaps, filled one at a time from
three words. A wrong word is crossed out; "Give me a clue" comes first, then "Tell me the answer".
Writing it your own way is optional, underneath.

**What draws it.** `clozeHtml()`, `clozePick()` and `CLZ` in `step panes`, inside `anglePane()`;
styles `.cloze`, `.gap`, `.clzchip`, `.clzclue`.

**Change it safely.** The sentence and its gaps are `angle(say=...)`, written
`[[answer|wrong|wrong::clue]]`. It must sound like a person talking (see [../PAGE.md](../PAGE.md)).
Tests check every gap.

## Learn as picture cards

![The well-architected review's pillars, with the HR assistant's requirements resting on them](learn-cards-phone-dusk.webp)
![The watch-or-measure test: three requirements, how you would check each, and which kind it is](learn-cards-phone-light.webp)
![The people who decide and guard the HR assistant: a terms list, one role and its job per tile](learn-terms-phone-dusk.webp)
![Fit for purpose: three vague verdicts crossed out and rewritten as acceptance criteria](learn-terms-phone-light.webp)

**What the learner sees.** *What it does, and how well* (functional and non-functional
requirements), *A well-architected review* and *Who moves the agent forward* teach Learn as short
cards, one idea and one picture each: two piles of functional and non-functional requirements, the
watch-or-measure test, a sentence cut in two, vague words rewritten, five pillars with the
requirements resting on them (an empty one marked "?"), a see-saw for a trade-off, the steps from a
model's draft to a person's decision, and a terms list (one named thing per tile, nothing judged)
for the roles on the team.

**What draws it.** `cardsLearnPane()` and `PC_PIC` (one function per kind of picture) in
`page/cards.js`; styles `.pc-*` in `page/cards.css`. `learnPane()` hands over when the lesson has
`cards`. The content is `cards=[card(...)]` in the lesson ([../PAGE.md](../PAGE.md), "Picture cards").

**Change it safely.** Each picture is also written in words for the tutor and the MCP tools
(`picture_text`), and a test fails if a card names an icon the page doesn't have or one with no
meaning in `ICONS`. Dashed is the measured kind (a how-well requirement or criterion) and nothing
else; a sort (`sortby`) is for things judged by one question, a list of definitions is `terms`.

## A walkthrough of a tool's screens

![A Spacelift run header, redrawn with numbered callouts](walkthrough-phone-dusk.webp)

**What the learner sees.** In "Reading a Spacelift run", the real screens of a Spacelift run
(header, Changes tab, planning log, plan diff, run history) redrawn in the app's look, so they fit a
phone and follow the theme. Numbered callouts in the hint colour match the numbered steps under
each screen, followed by "Good habits" tips.

**What draws it.** `walkHtml()` and `SL_VIEW` (one function per kind of screen) in the
`walkthrough` section; styles `.sl-*`. The content is `walkthrough=[screen(...)]` in the lesson.

**Change it safely.** Each part with `"n": 3` needs step 3; `screen()` fails at build time if the
numbers and steps don't match. A new kind of screen needs a renderer in `SL_VIEW` (a test checks).

## Finishing a lesson

| Result | Sticker and city scene |
|---|---|
| ![The done screen](done-screen-phone-dusk.webp) | ![Earned sticker](sticker-phone-light.webp) |

![The first lesson done: its window is lit in the hotel](done-street-phone-dusk.webp)

**What the learner sees.** The reward first: a dawn scene with a tick that draws its own ring
and the progress in the phase or track, then the sticker just earned over its city painting
(a new grade, when there is one, sits between them). A lesson of "Use case and fit" shows the hotel
on the snowy street instead, with the light of that lesson's window coming on. After that come how many questions they
answered on their own (in words, and as a row of pills, green for each one), the next lesson
and a recap. “Done for today” stays primary. “See each step and share” opens the marks, key and sharing controls.

**What draws it.** `showDone()` in `views`, reached from `goNext()` on the last step; the result
card is `resultHtml()` in `page/share.js`.

## The coach, everywhere

| Drawer (desktop, Dusk) | Sheet (phone, Light) |
|---|---|
| ![The coach's drawer on Home](coach-drawer-desktop-dusk.webp) | ![The coach's sheet on the lesson map](coach-drawer-phone-light.webp) |

| Back after days away (desktop, Light) | Second wrong answer (phone, Dusk) |
|---|---|
| ![The coach says welcome back](coach-back-desktop-light.webp) | ![The coach offers a clue in Check](coach-clue-phone-dusk.webp) |

**What the learner sees.** A round portrait button on Home, the lesson map, Quick practice and the
done screen: in the bottom-right corner when the window is at least 1340px wide and 860px tall,
else at the end of the top bar. It opens a drawer (a sheet on a phone) with one or two questions
for that screen. Each answer is ready at once, with **Got it** and **Still stuck** under it, and
**Mute coach** stops him speaking first. He says one line on his own in three moments only: a
second wrong answer to one Check question, coming back after five or more days, and finishing a
lesson for the first time. Inside a lesson there is no button; the line sits above the bottom bar.
"Welcome back" sits under the top bar at every width. The button waits until saved progress is
known, so it is not there while Home says "Looking for your saved progress."

**What draws it.** `page/coach.js` and `page/coach.css`: `coachSync` places the button,
`coachChips` writes the questions and answers from saved progress, `coachMaySpeak` decides
whether he may speak. See "The coach, everywhere" in [../FRONTEND.md](../FRONTEND.md).

**Change it safely.** Keep the answers true for the learner's state (they reuse `welcomeWords`),
escape everything from a lesson or a pack, and keep him out of the lesson's record:
`tests/test_coach.py` checks all three. Nothing of his may lie over a primary button; the bottom
bar's height lifts him above it (`--coach-lift`).

## An honoured guest

| The welcome with a gift (desktop, Dusk) | The same on a phone (Light) |
|---|---|
| ![The hero holds out a plate to an honoured guest](guest-welcome-desktop-dusk.webp) | ![The honoured guest's welcome on a phone](guest-welcome-phone-light.webp) |

**What the learner sees.** Nothing, unless a pack names them an honoured guest and they are signed
in ([../CONTENT_PACKS.md](../CONTENT_PACKS.md), "Honoured guests"). The guest sees hearts rising
beside the hero, a warm rim, an orb that beats like a heart and a fond greeting with their name
(the person in the pictures is made up). With a gift the hero holds out a plate, which is a button:
a press makes it bounce and changes the line above the greeting. A right answer in Check pops three
small hearts from the tick, and hearts rise on the done screen's banner. The lesson title, its
line and the one primary button are where they always are. **Hearts and fond lines** in the
coach's drawer turns all of it off.

**What draws it.** `page/guest.js` and `page/guest.css`: `guestSay` puts the words into Home's
own, `guestScene` adds the hearts and the plate. See "An honoured guest" in
[../FRONTEND.md](../FRONTEND.md).

**Change it safely.** Nothing here may lie on the face, the words or the button: the two shots
measure the plate against them and fail if it does. Keep every word going in as text, and keep the
part from saving or sending anything: `tests/test_guests.py` checks both.

## The leaderboard

| Invited on Home | Joined, on Home | The board |
|---|---|---|
| ![The invitation on Home](board-invite-phone-dusk.webp) | ![This week's place on Home](board-home-phone-dusk.webp) | ![The board](board-phone-dusk.webp) |

| Last week's seals (Light) | The daily trial |
|---|---|
| ![Last week's seals](board-seals-phone-light.webp) | ![A trial question with help](trial-phone-dusk.webp) |

![The board on a desktop](board-desktop-dusk.webp)

| A big league: the top five, then you and your neighbours |
|---|
| ![A 65-person league](board-big-phone-dusk.webp) |

**What the learner sees.** Before joining: an invitation under Today ("Race your team this week",
Join or Not now) and one line on the done screen ("That lesson was worth 19 points… Join"). They
show wherever others could race (claude.ai, or the app behind a login), or on any server once
someone has joined; "Not now" hides both for a week. Settings has the switch to join or leave.
Once joined, a card under Today: their place this week, the top
three and today's trial. The board: "You're 3rd of 5" in their grade league, how far behind the next
person they are, everyone's points with their marks, one line under the rows that says what each
mark means, then today's trial (three Check questions, the
same for everyone; other people's marks stay hidden until you've played) and last week's four
seals. The board starts fresh every Monday. Hints never cost points.

**What draws it.** `boardCardHtml()`, `renderBoard()`, `trialHtml()` and `boardDoneLine()` in
`page/board.js`; styles in `page/board.css`. The shots feed the page example people through
`boardApi` (the `BOARD` script in `scripts/screenshots.mjs`).

**Change it safely.** The points are `BOARD_PTS` and `BOARD_DAY_LESSONS`; `tests/test_board.py`
pins them, and the "How points work" list on the board reads the same constants. Keep it on top of
the lesson: the board never changes a lesson's order, wording or help. Rows come from other people,
so nothing in one is drawn as it arrived: a new part of a row is added to `boardSafe` (and to the
server's `board_checked`), and where it goes into HTML it is a number, one of the known marks, or
text through `esc()`.

## A lesson: Practice questions

| A practice question | With a clue |
|---|---|
| ![A practice question on a phone](practice-phone-dusk.webp) | ![A practice clue on a phone](practice-clue-phone-light.webp) |

**What the learner sees.** In lessons whose skill is a decision or reading evidence (which compute
for this work, is the pilot fit for purpose, what a plan really does), the step is called Practice
and is a short run of questions instead of code:
a piece of evidence (a YAML file, a chain of stops, a plan, a claim, a prompt), then one plain
question with two to four answers, in a fixed shuffled order. "Give me a clue" comes first, then the answer; the dots show how far
along they are. Some questions are "Fix the YAML": edit the file until it passes. Python stays
one tap away.

**What draws it.** `qfRender()`, `qfPick()`, `qfHelp()` and `QF` in the `practice questions` section; Fix the
YAML is `yamlRead()` and `yamlCheck()`, mirrored in Python by `content/yaml_rules.py`. The content
is `exercise(practice=practice(asks=[ask(...), fix(...)]))` in the lesson.

**Change it safely.** One question per screen, clue before answer. Each `ask` needs exactly one
right answer and a `clue`, and the right option mustn't be much the longest; a `fix` needs a start
that fails and an answer that passes (tests check all three).

## The study list

| On Home | Opened |
|---|---|
| ![The study list row on Home](study-row-phone-dusk.webp) | ![The study list opened](study-list-phone-dusk.webp) |

**What the learner sees.** Closed, one quiet row under the Today card: a ring with a count and
"3 learning · 2 to review". It never floats over a lesson or pulses. Tapping it opens the sheet:
everything they saved, in three tabs (To review, Still learning, Got it), with seals for each
spaced review. A saved sentence shows two lines and says its review count in words. Due reviews also show as one line on the Today card ("Also: 2 quick reviews").

**What draws it.** `studyRowHtml()`, `renderPocket()` and `openPocket()` in
`page/study-list.js`; styles `.studyrow`, `.reviewline` and `.pocket` in `page/pocket.css`. Saved
items come from the backend (`study` docs).

**Change it safely.** Keep it out of the lesson screens: it appears when asked for. The row is
hidden when nothing is saved. A sheet left open with nothing saved shows the shared empty card
(`emptyState()` in `page/empty.js`), whose button opens today's lesson:

![The study list with nothing saved, in Light](study-empty-desktop-light.webp)

## The Notebook

| Results (Dusk) | Settings (Light) |
|---|---|
| ![The Notebook's Results tab](notebook-results-phone-dusk.webp) | ![The Notebook's Settings tab](notebook-settings-phone-light.webp) |

**What the learner sees.** The Notebook button in the top bar slides a drawer over the page with
four tabs: Glossary, Results, Speed and Settings. Results starts with three numbers (lessons
finished, sparks, the day streak) and the key to the marks, then one row per finished lesson,
newest first: its sticker, the lesson number and title, when it was finished ("Today",
"Yesterday", or the date), "7 of 8 on your own", and the marks themselves; the share button on a
row copies that result's picture. Settings has two choices, each a segmented control: the Look
(Dusk or Light) and What Home shows next (AI, AI/ML platform or Mix both). Lessons finished before results
began are not listed, and the empty tab says so.

**What draws it.** The drawer is `<aside class="drawer" id="drawer">` in `page.html`, opened by
`openNotebook(tab)` and closed by `closeNotebook()` in `page/notebook.js` (it is a dialog: Tab stays
inside it, and the tabs take the arrow keys). The Results tab is `renderResults()` in
`page/share.js`, built from `resultOf()`, `resultScore()` and `whenFinished()`; its styles are
`.resstats` and `.resitem` in `page/share.css`. Settings is the two `.setting` rows in the drawer
markup: `data-theme-pick` runs `applyLook()`, `data-focus-pick` runs `setFocus()`. Drawer styles:
`.drawer`, `.tabs`, `.setting` in `page/notebook.css`.

**Change it safely.** A new tab needs both a `nbtab-<name>` button and an `nb-<name>` pane (a test
checks the pair). Keep Results honest: a step done before marks existed says "Done earlier"
rather than guessing a mark.

## Search landing

![Search before anything is typed, on a phone](search-landing-phone-dusk.webp)

**What the learner sees.** Search opened with an empty box: "Jump to a phase or track" (one chip
per phase, with the phase's shape, and a teal octagon for the Platform track), "Pick up where you
are" (today's lesson and up to three lessons started but not finished), then a few words to try.
The box already has the keyboard.

**What draws it.** `openSearch()`, then the empty-box branch of `renderSearch()` in `search:
lessons, glossary words and the study list`: `.sphases` with `.sphase` and `.strack` chips,
`lessonHit()` rows, and `data-try` chips. The words to try follow `progress.focus`.

**Change it safely.** Keep it a starting point, not a second Home: three short groups. The track's
chip stays teal (`.strack .sh.pl`).

## Search

![Search results on a phone](search-phone-dusk.webp)

**What the learner sees.** One box that finds lessons, glossary words and study-list items, with
the matching words marked. The picture shows the results for "leakage": the glossary word first,
with "Where it's taught", then the lessons that use it.

**What draws it.** `renderSearch()` in `search: lessons, glossary words and the study list`; the
index is `SEARCH_INDEX`, rows are `lessonHit()`, matches are marked by `hiTerms()`. Styles `.sgrp`,
`.slist`, `.shit`, `.sword`. A search that finds nothing draws the shared empty card
(`emptyState()` in `page/empty.js`, styles `.emptycard`): the paper crane, the words typed, and a
Clear the search button:

![A search that finds nothing](search-empty-phone-dusk.webp)
