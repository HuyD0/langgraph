# Daily Drill journey review

## Finding the first task

Give a new learner the phone on [Home](screens/home-phone-dusk.webp).
Ask who they are helping and what they will decide. Can they switch to the
[AI/ML platform assignment](screens/home-platform-phone-dusk.webp) and tell you
what they will investigate in the file? Let them choose a role and start.
After their first decision, ask them to find the map and return to their place.
Check that opening a practice shift leaves their lesson intact.

In [First Train](screens/train-intro-phone-dusk.webp), ask who will review the
draft and what the courier carries. Show them a [draft with two identical
names](screens/train-lookup-phone-dusk.webp). Can they tell which line is
selected and what its value means? Have them try a name, cancel, then apply
an edit. Ask them to point to what changed before requesting review.
Check that [editing the proposal](screens/train-preview-phone-dusk.webp) keeps
their choices. After finishing, ask which activity they completed and how they
would continue the guided chapter.

## From quick practice to a working project

[Explore projects](screens/project-list-desktop-dusk.webp) is optional. Seven tasks
cover different goals without assigning a permanent level. A [first decision](screens/project-goal-phone-dusk.webp)
has a source, one question and a clue. Developers can use the [editor](screens/project-train-desktop-light.webp)
to test their own functions and carry them forward. Returning from a related lesson
restores the same project step. The [handoff](screens/project-finish-desktop-dusk.webp)
distinguishes local checks from evidence a learner must gather in their workspace.

In a usability session, ask a new learner to explain why a reply is wrong, switch to
a second project and return. Ask a developer to change the training batch, find a failed
case and explain the difference between passing tests and meeting a rollout requirement.
Check whether they can identify which services a notebook will actually call.

## Start with one task

The [first screen](screens/quick-phone-dusk.webp) asks the learner to compare a sample reply
with a note. They can also try a template or compare idle timers. Developers can open
[Theory & code](screens/quick-code-desktop-light.webp) immediately. Every example leads to
an [independent decision](screens/quick-release-desktop-dusk.webp) and an existing lesson.
When a lesson is underway, [Resume](screens/resume-phone-dusk.webp) takes priority.

The design review with Gemini used the curriculum inventory and a walkthrough of the
interactions. It raised two risks. A correct click can hide weak reasoning, and a list of
specialties can overwhelm someone who came to try one thing. Ask for a decision with
evidence before showing the worked answer. Keep classical ML, MLOps, LLMOps, AI apps
and platform work behind [Browse tasks](screens/quick-pick-phone-dusk.webp).
The six phases remain available as context. Full lessons retain their original order.

A useful learner test is to give a developer a different release report after the exercise.
Can they identify a regression, cite the failing row and propose the next check without
a hint? A sample decision is self-review. Independent engineering ability also requires
building, deploying and monitoring a project with unfamiliar data.

I inspected the existing screen gallery and walked the app with fresh and saved progress.
These are findings from the interface and implementation. There are no measured retention
or completion rates behind the priorities.

## Desktop review and Japan route

I compared two desktop layouts with Gemini, a split Home and a full-width illustration
above a row of choices. After an initial text walkthrough, Gemini reviewed ten phone
screens, six desktop screens and five updated desktop views. This was a design critique
of screenshots. The interaction checks used the app itself.

| Finding | Decision | What to watch with a new learner |
|---|---|---|
| A single narrow column put the map below the first screen. | [Desktop Home](screens/home-desktop-dusk.webp) first put today’s action beside the map. Since the welcome, today’s action is on top at the full width and the map sits under it (see "The welcome" below). On a phone the action comes first. | Can the learner find both the next lesson and the rest of the path? |
| The first redesign had two similar path selectors. | Use **Choose your daily path** for the saved choice and **Browse lessons** for exploration. The first visit shows Preview and withholds Next until a choice. Keep the tab strip in place when visiting a later phase. | Does someone expect browsing Platform to change tomorrow’s lesson? |
| The deck card disappeared after a visit. The iPhone package left the deck out. Reinstating every link made three visible on the same desktop screen. | Keep [one header link](screens/platform-desktop-dusk.webp) on desktop, a permanent card on mobile Home and a pointer in the first mobile platform lesson. Bundle the deck with a return link. | Open the deck twice and resume a lesson afterward. |
| Code and its instructions took turns being visible. Wrapped configuration examples could suggest incorrect indentation. | [Build](screens/build-code-desktop-dusk.webp) puts the editor beside the brief. Long code samples pan inside their frame. Keep the one-question steps narrow. | Can a learner compare an example while editing and find Run tests? |
| The art changed styles between Home and the map. Small glowing rings looked alike. | Carry the same Japanese supernatural anime style across Home, the map, [earned stickers](screens/sticker-phone-light.webp) and the deck. Use distinct silhouettes for the three paths. Keep navigation controls conventional. | Can the learner identify a phase from its name without recognizing the artwork? |

The six phases visit Sapporo, Tokyo, Nara, Osaka, Kobe and Kyoto. Platform has its own
server room under Akihabara. The spirits are fictional. The phase name, sticker shape and
lesson order still carry the learning path. Gemini made the new panoramas, the server
room and the nine emblems, as well as the earlier rooftop, expressions and dawn art.
The sparkle button keeps the older interactive line drawings available.

### From the map into a lesson

Gemini produced eight landscapes and recommended a small city strip in lessons, a visible
path switch and a quieter map. Those recommendations came from a description of the
current flow. The mockups and interaction checks here use the local app.

- The [Home card](screens/platform-desktop-dusk.webp) carries the path switch. This keeps
  the phone header free for Map, Search and Notebook. The [picker](screens/switch-path-phone-light.webp)
  marks the saved path. Closing it cancels the change.
- The map stays visible on desktop. Its underlined tabs let a learner preview the other path
  without changing the daily recommendation.
- The city appears beside the [lesson title](screens/lesson-learn-desktop-light.webp).
  The spirit stays on the map. The sticker now sits beside the lesson number. On a phone
  the [four-minute first shift](screens/lesson-platform-phone-light.webp) fits on one line.

A useful check is to leave an AI lesson at Check, browse Platform, change the daily
choice to Platform, then change back and resume. A separate check is whether a new
learner can tell which control affects tomorrow. The latter still needs human feedback.

### Later refinements

Gemini's follow-up on the map and tour agreed that a dashed outline made an available lesson look locked. Available lessons now
have a solid rim and retain their individual pictograms. A fine line joins neighboring
lessons. Check the three states in the [map](screens/phase-room-phone-dusk.webp) and
[earned sticker](screens/sticker-phone-light.webp). The [deck](screens/deck-phone-dusk.webp)
uses the same teal emblem, painting and action colors. Gemini suggested a short expandable
briefing. The phone now shows the character handing over a ticket above
**What comes next**. Desktop keeps the full text beside the scene.
The return control works during the tour.
The [visual comparison](DESIGN_SYSTEM.md#review-a-visible-change) keeps the references separate
from the current build.

### Before the first edit

Gemini's original critique assumed that the goal was to make a safe change. A later
text wireframe addressed new platform engineers with no coding or cloud background.
It proposed a slim progress strip, an illustration beside the current explanation,
and a timer comparison with the clock held at 15 minutes. The phone version stacks
the two and keeps the main action at the bottom. The opening team scene comes first
so the learner sees what a warehouse does before trying to save idle time.

The [timer comparison](screens/night-hall-desktop-dusk.webp) and
[plan check](screens/night-signal-phone-dusk.webp) use the same example. A static plan
is a proposal. The last step shows the separate confirmation, apply and verification.
Practice remains optional. No technical permissions or cloud account are required.

### Your first shift in Akihabara

The [guided shift](screens/README.md#your-first-shift) starts with one request.
Read the task, compare two timers at the same point in time, propose the edit, catch
a deletion, verify the result and finish at sunrise. The shift is a rehearsal. The full
training and its checks keep their own progress.

Gemini reviewed the rendered character, machinery and controls beside the cover.
The first two attempts mixed a painted station with simplified modeled props. The
mismatched lighting and materials made them look disconnected. We dropped those props,
used the same cover to commission six paintings, and gave each its own depth field.
Gemini reviewed eight replacement screenshots and recommended stronger contrast
behind the desktop plan and fewer navigation choices on phones. The decision now
sits under the request and evidence. Removing the extra timer button also keeps
attention on what happens when the learner chooses ten minutes.

For the next learner test, ask a first-time engineer to explain the proposed change,
identify the unexpected removal and find the live setting again without help. Screenshot
review and automated checks cannot establish that transfer.

#### Earlier review of the story and practice

In a fresh conversation with only the learning goal, Gemini suggested a kitchen
where the last order is complete but the burner still costs money. We kept the
rail example and brought over the immediate feedback. At 15 idle minutes, a
10-minute timer has saved five minutes so far. There is no invented dollar amount.

Gemini then reviewed seven screenshots. It recommended a single route through
the course, the timer next to the result, a visible warning about what a change
affects and fewer competing navigation controls. The full-screen story and practice
share a progress line. The plan keeps the actual warehouse names and highlights
the proposed removal. The map opens on request and the chapter has one primary action.

Gemini used the Home painting to draw the new ticket handoff. The foreground is a
textured relief in the opening. Across the three portraits, the guide moves his head
and hand, blinks and responds to a tap. The ticket remains the only shortcut in the
picture on the opening screen. The gesture is optional and leaves progress alone.

Step 3 of full training starts with the data science team's need for a warehouse.
The learner can preview each location and follow the change to the team file.
GitHub holds the file, Spacelift runs Terraform and Databricks hosts the warehouse.
The first edit shows the existing entry and one place to add its neighbor. The
learner can inspect a read-only example before adding the entry. Only the practice
file changes. The next step checks the settings before the team reviews the change.

Keep one primary action visible. On a phone the scene sits above the work, with
Tools and Previous within reach. On desktop the text sits to the left of the scene.
The guide reacts alongside a written clue or confirmation. Check that the learner
can still find the evidence, retry and move on without interpreting a gesture. See the [paired views](screens/README.md#your-first-shift).

### Practising a first platform change

Gemini reviewed the assessment bank and checklist, then critiqued the map navigation
from a description of the implemented route. The two specific follow-up requests for
visual feedback on the new map did not produce usable critiques. The earlier reviews
above used screenshots. **First shift** uses a consistent label and secondary
teal style across the [tour](screens/tour-phone-light.webp) and [platform map](screens/track-desktop-light.webp).
The 3D tour combines seven rotating landmark models with illustrated backgrounds,
a station panorama and a small atlas. The models are landmarks, not full city streets.

The [question review](PLATFORM_TRAINING_REVIEW.md) covers 67 questions, five decisions
during the walkthrough and 15 practice steps. The four new decisions start with an existing setting. They
introduce code changes that affect many teams only in the subsequent walkthrough.
The ticket remembers the current decision for the tab. The saved daily path and the
deck's previous quiz answers are independent.

## What changed

| Priority | Where a learner could get stuck | Change and visual check |
|---|---|---|
| High | The first visit explained the routine before showing the lesson. The third step could be labelled Build even when it involved no code. | [Pick a path](screens/home-phone-dusk.webp), then see the [first lesson](screens/first-lesson-phone-dusk.webp), the time and the actual four steps. There is one Start button. The film and deck are optional. |
| High | Leaving during Learn could look like a fresh start. A platform learner who jumped ahead could be returned to the first unfinished module. | Opening a lesson now records the visit. [Continue](screens/resume-desktop-light.webp) names the saved step in the chosen path. A skipped check stays unmarked. |
| High | When Both was selected, finishing could suggest another lesson on the same path while Home suggested a different one. | The [finish screen](screens/done-screen-phone-dusk.webp) and Home use the same rule. Both offers the other path next, falling back to the remaining path when one runs out. |
| High | In 230 of the 750 public Check questions, requesting help could give away the answer on the first tap. | Keep every written clue. Where one is missing, rule out a wrong choice using its displayed letter. After a wrong try, prompt comparison of the remaining choices. A second tap reveals the answer. This also applies to the daily trial. |
| High | A verdict and a hint could show competing faces or appear below the fixed footer. | [Check](screens/lesson-check-phone-dusk.webp) groups feedback under one expression. [Practice](screens/practice-clue-phone-light.webp) and [Explain](screens/explain-gaps-phone-dusk.webp) use the same visual cues. A new reply scrolls into view with room for the next action. |
| Medium | Closing Search could reset the path or leave the learner on the wrong screen. | [Search](screens/search-landing-phone-dusk.webp) keeps the underlying screen, including a selected phase or board, and restores focus and scroll position when dismissed. |
| Medium | Narrow labels hid the words that distinguished lessons. | [Phase](screens/phase-room-phone-dusk.webp) and [track](screens/track-phone-dusk.webp) stickers give the full title room to wrap. Long press or keyboard focus still opens the detail card. |
| Medium | Several controls were small on phones. The footer had three actions in some steps. | The header, step buttons, clues and main navigation have 44px or larger targets. The three-button layout allows labels to wrap. |

## Follow-up on the iPhone layout

I compared the simulated phone screens with a second design critique from Gemini. The
critique used a text walkthrough. The main concern was how much a first-time learner had
to read or decode before making a choice. The following changes are ready for a learner test.

| Moment | Change | What to observe |
|---|---|---|
| [Returning](screens/resume-phone-dusk.webp) | Shorten the skyline and keep the saved step and button together. | After an interruption, can someone resume without scrolling? |
| [The welcome](screens/home-desktop-dusk.webp) | Home's top is one scene with today's lesson and one button. A first visit starts on the AI path in one tap. On desktop the map now sits under the welcome, not beside it. | Does a new learner start without choosing first? Does a desktop learner still find the map under the welcome? |
| [Learning new terms](screens/learn-stops-phone-dusk.webp) | Give each definition a row. Keep the original words, example and picture. | Ask the learner to find the part that supplies a missing value. |
| [Getting stuck](screens/lesson-check-phone-dusk.webp) | Show Skip in the footer after a try or a clue. Keep every step reachable at the top. | Can a learner find a clue without revealing the answer? |
| [Finishing](screens/done-screen-phone-dusk.webp) | Show the same plain score as the Notebook. Put the marks, key and sharing actions inside one disclosure. | Can someone explain the result and name the next lesson without opening the key? |

Keep Explain as its own step so the learner still gets to put the idea into words.
Test these changes with someone new to coding before drawing conclusions about retention.

## Visual choices

The welcome portrait and route symbols give the first screen a clear identity. On a phone,
the introductory line sits below the face. The same dark backdrop carries live text in
[Dusk](screens/home-desktop-dusk.webp) and [Light](screens/home-desktop-light.webp).
The reading column, evidence, code and choices stay on plain surfaces. A small still
portrait appears with feedback. Four still expressions distinguish the replies. A light
moves along the current step when the learner changes steps. The dawn illustration returns
to the same rooftop and marks the stopping point. A learner can
always identify the next step and the outcome from words, without interpreting the artwork.

## Other parts of the journey

- **Learn and Build.** Keep the example, [diagram](screens/diagram-phone-light.webp),
  [source note](screens/trust-mark-phone-dusk.webp) and [code editor](screens/build-code-desktop-dusk.webp)
  in the original lesson order. The map still warns before a jump ahead. A learner can
  skip a step and the result preserves that distinction.
- **Save and revisit.** The first lesson preview points out text selection for the
  [Study list](screens/study-list-phone-dusk.webp). The Notebook still holds the glossary,
  [results](screens/notebook-results-phone-dusk.webp), settings and path switch. The team
  disclosure stays on the first lesson preview and in Settings.
- **Finish and return.** The result shows how much help each question took. Done for today
  stays the main action. Keep going is available alongside it. [The board](screens/board-phone-dusk.webp)
  stays optional and separate from lesson progress.
- **Offline.** The [iPhone app](../ios/README.md) packages the public materials and exercises.
  It keeps its own progress. A learner switching between the website and the phone app
  currently has two histories.

## How to check the changes

The [gallery](screens/README.md) includes practice, the full course and the platform deck. The capture script checks page width
on each capture. Home has all four combinations of 375 × 812 and 1366 × 860 in Dusk and
Light. The remaining pictures sample individual steps, controls and long lists.
`tests/test_journey.py` exercises routing, clues and Search with the page's own functions.
`tests/test_ios.py` checks the bundle and `ios/DailyDrillUITests` exercises the iPhone journey.

The local iOS 27.3 Simulator run covered eight journeys with separate WebKit stores.
They include Quick practice through Notebook and Python, an independent decision through
a full lesson, finishing and resuming a lesson, switching paths, the map swipe, the Japan
tour, the platform deck round trip and Search in Light. The optional native coach test
needs a coach-enabled build and was outside this run.

The remaining questions need people using the app. Watch a new learner discover text selection,
find a saved sentence and decide when to stop. Test the long code editor with a physical
phone keyboard and verify focus and announcements with VoiceOver. Those checks would give
better evidence about accessibility and learning outcomes than screenshots alone.
