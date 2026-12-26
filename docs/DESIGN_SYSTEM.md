# The design system: how to use it, change it and improve it

Daily Drill's look is a small design system: named values (tokens), a handful of components,
two looks (Dusk and Light), a motion layer, and a few rules. This page says where each part
lives, the rules, and how to make the common changes safely.

## Daily Drill art direction

The learner enters a supernatural anime story set in Japan. Use hand-painted city scenes,
inky shadows, local light sources and bold spirit silhouettes. Keep each place recognizable
when the image is small. A snowy railway and a harbor at sunset should feel different even
without the captions. The spirits are fictional. Give each one a single clear focal point.

| Phase | Place and detail | Spirit | Shape | Reference |
|---|---|---|---|---|
| Frame | Sapporo, snow and the TV tower | Paper crane | Circle | [Map](screens/phase-room-phone-dusk.webp) |
| Design | Tokyo, lanterns and neon in a wet alley | Tanuki | Rounded square | [Map](screens/design-phone-light.webp) |
| Build and trace | Nara, mossy stone lanterns | River serpent | Hexagon | [Map](screens/build-map-desktop-light.webp) |
| Evaluate | Osaka, subway platform | Floating mask | Diamond | [Map](screens/evaluate-desktop-dusk.webp) |
| Ship | Kobe, port tower at sunset | Fire fox | Shield | [Map](screens/ship-desktop-dusk.webp) |
| Monitor | Kyoto, pagoda at night | Moon moth | Pentagon | [Map](screens/monitor-phone-dusk.webp) |
| Platform | Akihabara, underground server room | Cable spirit | Octagon | [Map](screens/track-phone-dusk.webp) and [tour](screens/deck-desktop-dusk.webp) |

- The lesson map shows four states, and the phase shapes and the live text never change with them.
  The current lesson has a 2px border in the colour for what's next (`--accent`, teal inside the
  Platform track), and the one tagged Next also has a 6px ring and a soft glow that breathe every 2.4
  seconds, even when the learner has opened a later lesson. A done lesson is filled with the colour
  of the path being shown (`--path`, or `--track`), has a 1.5px border and a tick on its lower right
  corner, clear of its picture (on a phone's rows too). The sticker on the done screen and in the
  lesson bar takes the same colour. Inside the Platform track both done and current are teal, because
  the whole room is teal: there the tick marks a done lesson, and the thicker border, the ring and the
  glow mark the current one. Lessons not started
  yet are quieter so the current one stands out: a paler fill and border, with the picture, the name
  and a whole outline kept, so they stay readable and tappable and never look locked. Only
  unavailable lessons look unavailable: a broken outline, no picture and the whole sticker faded.
  The lines between lessons are 2px; after a done lesson the line is in the path's colour with a 6px glow.
- [Desktop](screens/home-desktop-dusk.webp) puts the welcome (today's action) first and the map under it.
  [Mobile](screens/home-phone-light.webp) keeps Home and Map one tap apart. Show one at a time.
  Keep the next Platform lesson and four stages in view at 375 × 812. Every gesture has a button alternative.
- Keep recognizable artwork at decision points and milestones. Use one small expression for
  [feedback](screens/lesson-check-phone-dusk.webp). Give the [lesson heading](screens/lesson-platform-phone-light.webp)
  a quiet view of the same district. Keep it beside the title, clear of the text.
  Reuse that view in the [path choices](screens/switch-path-phone-light.webp).
  Put a check on the saved path. Use an underline for the map being browsed.
  Leave examples, the editor and 3D
  objects unobstructed. Keep the deck in Dusk and use the same art, type and controls as Home.
- Open with a single problem. Keep the ticket and the guide’s face clear of text.
  Offer one direct lesson and one independent game. Let the map show all
  chapters, stopping points and games. Keep the two kinds of progress separate.
  Keep completed stops readable and in place. Give the current lesson the
  blue train. A cleared game trades its picture for a check and a single
  line with **Replay** or **Resume**. Only lessons fill the rail.
- In [First Train](screens/README.md#first-train), give speech a nameplate and
  keep the voice control with its speaker. Put the task and evidence outside
  the dialogue. Use a small radio portrait in [Night Watch](screens/README.md#night-watch)
  so the learner can compare records without dismissing the message.
  Show the application of a proposed change separately from its preview.
- Use the opening illustration as the art reference for every new shift scene. Match the
  character, perspective, material detail and lighting across the full environment.
  Keep camera motion shallow enough to preserve the painted silhouettes. Test each image
  on a phone and desktop, including before and after a choice. Review a working step
  as well as the chapter opening. Keep the station for the request, the dispatch
  room for GitHub, the train cab for Spacelift and the engine hall for Databricks.
  Show one place at a time. A light crosses the scene when the location changes.
  Keep the file and plan in live text on a quiet ground with one vertical rule.
  Use the same materials from request to review. Keep the action with the evidence.
  Put secondary commands in Tools and keep the Map shortcut available.
- The deck stays in Akihabara. Each new location marks a change in the task. Keep scenery
  in the sky and floor, behind the 3D models. Reserve a quiet area for the words on the
  left of a wide screen and below the scene on a phone. Check the [junction](screens/walk-junction-phone-dusk.webp)
  for a clear signal above the warehouse and a readable chapter heading below it.
- The path choices use the violet eye, stacked servers and paired flames. Use crisp vector
  pictograms for small lesson icons. Solid double outlines mean available. Reserve a broken
  outline for Soon. A check marks completion. Keep Next in words as well as a glow. Use a
  fine line with one diamond between neighbors in a desktop row. On phones put
  the lesson icon, full title and number on one tappable row. A closed topic shows
  one count. Leave out the row of empty shapes.
- Keep the sky, lights and paper charms on separate planes. Move the foreground farther than
  the panorama. Keep the light on the spirit, and keep controls, portraits and text stationary.
  No camera or motion sensor permission is needed.
- The [3D city tour](screens/tour-phone-dusk.webp) gives each city a distinct landmark.
  Keep the rotating geometry clear of the painted spirit. Drag the landmark on
  the left to turn it. Leave the painting on the right available for phase swipes.
  Tap the landmark or Quick practice artwork to explore, with a city-specific accessible name.
  From a saved lesson, **Browse lessons** returns to the map.
  In Akihabara use the same **Platform deck** label and teal treatment on the map and
  the tour. Keep the deck separate from the learner's daily path.
- Start with a team's problem. Show where the learner is, whose turn it is and what
  has changed. Keep one example visible beside the explanation or above it on a phone.
  Define terms on first use. Save files and commands for practice.
- In [the plan preview](screens/train-preview-desktop-dusk.webp), show the team request alongside
  the evidence. At phone widths stack them before the question. Only one decision is
  active. Give a useful clue on the first miss and explain the correct action before
  offering the next decision.

### Review a visible change

Before replacing any reference, run `make design` (or `uv run python scripts/design_review.py`)
with Chrome and Node installed. This runs a local preview with disposable progress. Open
`.drill/design-review/index.html` for the side-by-side comparisons. It leaves the gallery
alone. It checks layout, tap sizes, deck links, city labels, emblems and lesson outlines.
It also renders all public lesson titles against the seven city illustrations at both widths.
The live deck check skips and reopens the review, follows a clue, answers all six
questions and enters the next chapter in both modes on desktop and phone.
A view is flagged if more than 2% of its pixels change by over 48 levels in any RGB channel.
This allows for sparks, week dots and small rendering differences. A flag calls for review.
Only refresh the reference gallery after inspecting the design in both looks and sizes.

Also try the full journey from choosing a path to coming back to a saved step. Check an
actual swipe and deck round trip with `ios/sim.sh --test`. Keep the [journey review](UX_REVIEW.md)
up to date when a deliberate change revises this direction.

## Where it lives

| What | Where | Notes |
|---|---|---|
| **Tokens**: every colour, font, timing and the column width | `src/drill/content/tokens.css` | The one source of truth. `build.py` inlines it into the page at `/*TOKENS*/` |
| **Components and looks**: buttons, cards, the stepper, the machine, Dusk's glass and glow | `src/drill/content/page.html`, in `<style>` | Every rule uses `var(--token)`, never a raw colour. Two tests check it: one that every name exists, and one that fails on a colour written out as numbers (see "No colour written out as numbers" below) |
| **Motion**: the sixteen effects | `page.html`, between `/* fx: start */` and `/* fx: end */`, plus the `fxScreen` / `fxOn` / `fxMove` engine | Catalogue and rules: [PAGE.md](PAGE.md), "Motion" |
| **Design System artifact** (reference, for designing new screens) | https://claude.ai/artifact/Pfq6TaX5tHMs1iUbZCqZ9U | Colour tokens (Light, Dark and Dusk), type, spacing, radii, component cards, the brand book README |
| **Design canvas** (why things look the way they do) | https://claude.ai/artifact/DA8WMYSJh7jTSwnsyDgQVa | A snapshot from 11 Oct 2026: the reasoning and the proposals that were built. Its values predate Dusk, the path and track colours; the Design System artifact has the current ones |
| **Explorations** (palettes, the Dusk look, animation drafts) | https://claude.ai/artifact/SSb5sYRyKLtgnY1owsTY2o | Playable drafts; nothing here ships until it's built into the page |

| **How the page's code works** (state, rendering, events, a map of the script) | [FRONTEND.md](FRONTEND.md) | Read before changing behaviour |
| **Screen gallery** (every main screen, phone and desktop, with what draws it) | [screens/README.md](screens/README.md) | Regenerate with `node scripts/screenshots.mjs` |

The code is the truth. The artifacts describe it; when they disagree, the code wins and the
artifact gets updated.

## The rules

1. **Design for desktop first.** At 1000px and up, Home and the code editor use
   `--workspace` (1192px). Home puts the welcome (today's action) on top and the lesson map under it, both the full workspace width; the brief sits beside the editor.
   Reading, Check, Practice and Explain keep one column at most `--col` (760px) wide. At phone
   sizes, put the daily action first. Verify both sizes and both looks on each change.
2. **Colour means one thing.** `pass` only means passed or done, `fail` only failed or wrong,
   `hint` only a hint or a warning, `accent` the one thing to do next. `--path` (violet) marks
   the route through the phases; `--track` (teal) marks only the Platform track; `--mark` (a pale
   light) is only the trust mark. Effects use only the `--fx-*` colours. The glow on "the one you're on" (the current sticker, the machine's function box, the study tray) reads three of them too, `--fx-core`, `--fx-glow` and `--fx-mix`: it is the same energy, standing still.
   Pink (`--love` and its three shades) means one thing too: an honoured guest's hearts. It is on
   show for the named guest only, never marks a state, and in Light the hearts beside a right
   answer lean to violet so they cannot be read as the red of a wrong answer.
3. **One primary button per screen**, for the next step.
4. **Thumb first.** Controls are at least 44px tall on touch; check every change at phone width.
   A control that is smaller with a mouse is added to the one touch rule at the end of the page's styles
   (`@media (pointer: coarse)`, "On touch, every control is at least 44px tall"). The machine's row pills are
   the known exception: they sit in rows 32px apart, so their tap area is 50 by 32.
5. **Readable in every look.** Text 4.5:1 against its background, icons and borders 3:1
   (`scripts/contrast.py` checks the main pairs).
6. **Motion marks real moments** and never blocks a tap. Motion is for everyone: there's no Motion switch, and the device's reduced-motion setting isn't followed. That was the owner's choice (2026-10-15), knowing it fails WCAG 2.2.2 for the looping glows and embers; opening a trust mark still rests its embers.
7. **Plain words.** No Big-O, no maths notation, a term explained the first time it appears.
8. **One step fits one phone screen.** A step shows only what its next decision needs, above the
   controls, with nothing to scroll for. The platform deck's questions follow "A question on a
   phone" below.

### A question on a phone

For a step's own question with choices (`predict`) in the platform deck's station layout, at 760px wide and under. Your own
ticket's decision (`ticket.5`, which has no wrong answer and shows a what-if) keeps its own way of answering. The code is
`UI.placeQuestion` and `UI.fitQuestion` in `deck/src/engine/30-ui.js`, with the styles at the end
of `deck/src/style.css`. Check a change with `node scripts/question-fit.mjs`.

1. **Say each fact once.** A situation that only repeats the panel above it is read out by a screen
   reader but not drawn (`leadRepeats: true` on the question), from the moment the panel shows
   those facts: until then the situation is drawn. One that carries a fact the panel lacks stays.
2. **A choice never moves under the finger.** While a choice can still be tapped, a clue stands
   above the choices and the page scrolls by exactly what was added. Once none can be tapped
   ("Right", the answer), the coach's line stands after the choices, so the question stays with them.
3. **Explanations wait behind a tap.** "What each choice does" opens a sheet over the page.
4. **Answering leaves less on screen.** The choices nobody touched fold away, and the situation
   folds to a row, "The situation", that opens again. A choice that was missed keeps its row.
5. **Give way in one order, only as far as needed.** A step still taller than its room gives up,
   in turn: most of the fade above the words, the headline, a missed choice's row once the question is
   answered (the coach's line then names it), the situation while a clue shows, and the last of the
   fade. This changes an older rule that every choice keeps its row after the answer: on a phone a
   row may fold, and is always one tap away.
6. **Never** make the type smaller, cut real tool output, or hide the situation before the first
   pick. **A fold never loses a choice:** the sheet lists every one, and a question without a
   sheet keeps a "Show all choices" link.

On the smallest screens (375 by 667) a clue or a second miss can still be a few pixels taller
than its room. The step then scrolls, with the choices kept in place. So does a step whose
situation or choices the learner opens again.

### Reading comfort

Learn is the longest read in a lesson, so its type is set once, in `page.html` beside `.prose`:

- **Line length**: a paragraph is at most 62 characters wide. The first paragraph (`.intro`) keeps its larger lead size.
- **Size and spacing**: 16px on a phone and 17px from 700px up, with a line height of 1.65 and 18px between paragraphs. Picture cards use the same size and line height for their own sentence.
- **Key terms**: a bold term in Learn has a faint line under it, mixed from `accent`, so the eye can find the term again in a long paragraph. It is not a link: links keep the full accent colour.
- **Code boxes**: 14px with a line height of 1.55, a tab drawn two spaces wide, 14px by 16px of padding. A box whose columns must stay lined up scrolls sideways, and its right edge fades only while there is more to scroll to.
- **Smallest sentence**: a sentence a learner reads in a lesson is 13px or larger. Three kinds of label are still smaller, because raising them breaks their layout: text inside a lesson diagram (the drawing is 340 units wide, so its 9.5 to 11 unit labels are that many pixels on a phone and about double on desktop), the requirement tags on the pillars picture (10px, sized to fit five pillars across a phone), and the short capital-letter labels in the mono face (11px and 12px: eyebrows, chips, pills, counts).

Inside a lesson, a 3px line on the lower edge of the top bar shows how much of the lesson's four steps is behind you. It is violet (`path`) for an AI lesson and teal (`track`) for a Platform lesson; the week dots in the bar are unchanged.

## The tokens

| Family | Names | Used for |
|---|---|---|
| Ground | `bg`, `surface`, `sunk`, `code-bg`, `line`, `scrim` | The page, cards, recessed fills, code, borders, and the dim behind a drawer or sheet |
| Text | `fg`, `muted` | Reading text, secondary text |
| Accent | `accent`, `accent-ink`, `accent-soft` | The next action, focus rings, the current step, and a faint line under key terms in Learn |
| Verdicts | `pass`/`pass-bg`, `fail`/`fail-bg`, `hint`/`hint-bg` | Strong colour for text and icons, `-bg` twin for the fill behind |
| Art backdrop | `sky`, `sky-title`, `sky-text`, `sky-rim`, `sky-dawn` | The dark area under live text and the cool night and warm dawn edges in both looks |
| Map scenes | `tour-ink`, `tour-shadow`, `tour-stone`, `tour-slate`, `tour-roof`, `tour-steel`, `tour-gold`, `tour-lamp`, `tour-lacquer`, `tour-scarlet`, `tour-flare`, `tour-water`, `tour-teal`, `tour-violet`, `city-orchid` | The small landmarks drawn in the night scenes on the map, and (`city-orchid`) the pink core of the light that drifts over the shrine and harbour scenes. The same in every look, because the scenes are always night |
| Path | `path`, `path-bg`, `path-line`, `path-ink` | The phase tabs on Home |
| Track | `track`, `track-on`, `track-soft`, `track-line`, `track-ink` | The Platform track only: its room, caption and glow |
| Trust mark | `mark`, `mark-glow` | The trust mark only: the ember, its halo and its tooltip's trait name |
| Finish | `finish` (Dusk only) | Reviews passed and finishing in Dusk; Light and Dark fall back to `pass`. Two places fall back to `path` instead: the Unbroken seal, so it never shares a green with the Sure hand seal, and the review card's heading and close button, which sit on the always-dark veil where Light's `pass` is too dark to read |
| Code | `syn-kw`, `syn-str`, `syn-num`, `syn-com`, `syn-fn`, `syn-bi` | Code colours; never green or red |
| Machine | `tok-a` to `tok-d`, `tok-on` | The row pills, and the text on them |
| Surfaces | `card-bg`, `card-line`, `card-shadow`, `card-shadow-stack`, `aside-bg`, `aside-line`, `aside-shadow`, `aside-blur`, `glow-current`, `glow-look`, `pop-bg`, `pop-line`, `pop-shadow`, `pop-blur` | What a box *is*: a card you read, an aside beside it (key idea, tips, what an AI said), a pop floating over the page (the trust note), the one thing you're on, "look here". Light gives a card a hairline edge and two soft shadows so it lifts off the page, Dark fills them plainly (`card-shadow: none` in both dark blocks), and Dusk makes them glass and glow. Only cards lift in Light: the Home banner, the chosen phase tab and the walkthrough's tool window add a second shadow to the card shadow, and they name `card-shadow-stack`, which only Dusk fills in, so they stay flat in Light and Dark as before. The sticker's hover card and the study list's More menu are pops too |
| Tool screens | `tool-bg`, `tool-fg`, `tool-muted`, `tool-line`, `tool-sunk`, `tool-link`, `tool-ok`, `tool-change`, `tool-planned`, `tool-log`, `tool-on`, `tool-frame`, `tool-anno`, `tool-anno-dot`, `tool-anno-ink`, `glow-anno` | A third-party tool redrawn (Spacelift in the walkthrough): its own colours, light in Light and dark in Dark and Dusk, with the annotation style. `tool-on` is text on its pills, `tool-frame` the window's edge, `tool-anno-ink` the number in a callout's circle |
| Type | `head`, `moment`, `display`, `body`, `mono` | Headings (Kaisei Tokumin); the one brush line for a moment, "Lesson done." (Yuji Boku); the brand name and big numbers (Bricolage Grotesque); reading; anything the computer said |
| Ground | `ground-tone` | The screentone under the page in Dusk: fine diagonal hatching, crossed at the top like the darkest shading on a manga page, thinning to single lines and then nothing down the screen. Off in Light and Dark |
| Motion | `dur-tap`, `dur-step`, `dur-moment`, `dur-big`, `dur-slide`, `ease-out`, `ease-in`, `ease-pop` | How long things move, and how |
| Home's opening | `dur-enter`, `dur-swap-out`, `dur-drift`, `dur-breathe`, `dur-sweep`, `ease-enter`, `ease-swap`, `ease-drift`, `ease-breathe` | Home's parts arriving, late progress swapping in, and the greeting banner's three loops. See "Home's opening" below |
| The welcome's scene | `dur-rain`, `dur-neon`, `dur-haze`, `dur-blink`, `dur-orb`, `dur-glint`, `dur-mote`, `dur-mist`, `dur-flash`, `dur-pulse`, `dur-sheen`, `dur-run` | One round of each loop in the welcome's scene (`page/welcome.css`). A rule may take a share of one (`calc`) for a near neighbour. The scene adds no colour tokens: it is built from `sky-*`, `accent`, `path`, `track`, `pass` and the surface tokens |
| The street | `dur-snow`, `dur-glide`, `dur-flight`, `dur-flight-again` | The Frame phase's scene (`page/street.css`): one round of the snow, the paper crane gliding one way, and the flight into a lesson's window the first time and every later time. It adds no colour tokens: the lamplight is `tour-lamp` and `tour-gold`, and the dark is `sky` |
| The coach's portrait | `dur-coach-blink` | One round of the blink on the coach's round button (`page/coach.css`): closed for about 140ms, once in eleven seconds. The coach adds no colour tokens |
| An honoured guest | `love`, `love-deep`, `love-pale`, `love-dusk`, `gift-warm`, `dur-heart`, `dur-heart-sway`, `dur-heartbeat`, `dur-gift-halo`, `dur-gift-bob` | The hearts and the gift one named person sees (`page/guest.css`; [CONTENT_PACKS.md](CONTENT_PACKS.md), "Honoured guests"). Pink has no hex of its own: each look mixes it from its `fx-red`, its `fx-mix` and the scene's `sky-title`. `gift-warm` is the amber glow behind the gift, mixed from `hint` and `accent`. The five durations are one round of each loop |
| Effects | `fx-core`, `fx-glow`, `fx-veil`, `fx-red`, `fx-mix`, `fx-cyan` | The motion effects and the banner's energy. `fx-core`, `fx-glow` and `fx-mix` also colour the glow on "the one you're on": the current sticker (Dusk), the machine's function box (Dusk) and the study tray's edge and aura (Dusk), so retuning one of the three moves those glows too. `fx-cyan` is the hero's own energy (his rings, galaxies and eyes), nothing else |
| Layout | `col`, `workspace` | The reading column (760px), and the wider column Home and the code editor use on a desktop screen (1192px) |

## The components

Each is a class (or a few) in the `<style>` block of `page.html`, built only from tokens. Reuse
them before making a new one; a new one gets a row here.

| Component | Classes | Where it's used | Notes |
|---|---|---|---|
| Button | `.btn`, `.btn.primary`, `.btn.quiet`, `.btn.soft`, `.linkbtn` | Everywhere | One `primary` per screen. `soft` = looks waiting but still answers a tap with a nudge. Share result is a default `.btn` |
| Story | `.story`, `.story-stage` (`data-scene`, `data-camera`), `.story-tag`, `.story-sheet`, `.story-glass`, `.story-gates`, `.story-panel` | Learn, for a lesson with a `story` | A framed painting in layers whose camera moves between parts, over a calm card with one short passage. Materials have a job: a paper luggage tag carries one fact, frosted glass carries the map, and it is dark enough that its words pass 4.5:1 with pure white behind it (a test works that out). On the map the paper tag itself is the lamplight: no glow behind words. The painting stays a night scene in both looks (`--sky-*`, `--tour-*`); the card and the gates follow the look. The hero's cyan is only on the ring that stops the wrong suitcase. **3D is for turning a flat thing to show a fact** (the map turns to show that two ideas are equally high, a message turns over to show its answer), once and after the learner's own press; never for modelled objects. It keeps the same paper and glass |
| Projects | `#project`, `.project-route`, `.project-body` | Explore projects and resume | One illustrated place above the work. The six phase names stay visible. Desktop pairs evidence with an action. Phones stack them in reading order. |
| Quick practice | `#quickPractice`, `.quick-view`, `.quick-stamp` | Quick practice, from its card on Home | A single question below an illustrated place. Motion quiets while working. The stamp accompanies an explanation in the Notebook |
| Independent decisions | `#jobPanel`, `#jobPicker` | On the job | Keep the evidence beside the decision on desktop and above it on a phone. Put other tasks in Browse tasks. Expand related lessons on request |
| Home and finish | `.hello`, `.hello.dawn`, `.donehead` | Home, done screen | Keep type on the dark side. Dawn (a warm rim, less rain) after finishing |
| The welcome | `.hello.wl-hero` (`.dawn`, `.wl-track`), `.wl-scene`, `.wl-say`, `.wl-go`, `.wl-change` | Top of Home | One scene, 16px corners, `clamp(420px, 46vh, 540px)` tall on a desktop. The words and the one primary button (at most 320px wide; full width on a phone) sit on the dark side, above every layer. The hero is used exactly as painted. Nothing in the scene takes a tap or covers the lesson title or the button |
| The street | `.wl-street`, `.st-art` (`.st-far`, `.st-near`), `.st-win` (`.st-lit`, `.st-next`), `.st-view`, `.st-fly` | The welcome during the Frame phase, the way into a lesson, the done screen of a `use-case` lesson | Warm lamplight means one thing: a lesson's window. Lit is done, breathing is next, dark is not started. The dark side is a little darker than on the rooftops, because snow is brighter. The words never mention the picture except for one line on the done screen |
| Today's steps | `.wl-route`, `.stepper`, `.stepbtn` | Home, under the welcome | The lesson's four steps with their real names: done in green, the current one in the accent with a light running along it. A list to read, not buttons |
| Picture cards | `.wl-cards`, `.wl-card`, `.wl-card-pic` | Home | Quick practice, On the job, Explore projects. Glass cards (`.wl-glass`: `card-bg`, `card-line`, `card-shadow`, `aside-blur`), never primary. Three in a row on a desktop, one per row under 1000px |
| City strip | `.wl-cities`, `.wl-stop` | Home | The six phases with their cities, the current one ringed. A stop opens its phase on the map. On a phone the strip scrolls sideways inside itself |
| Path choices | `.fcard` | What should Home show next? | The violet eye, mint servers and paired flames distinguish the three choices. Each has a plain text label |
| Lesson replies | `.hcoach .portrait`, `.withclue` | Check, Practice, Explain, Ask, daily trial | One decorative still per reply. Use text and an icon for the verdict. Keep a clue with the preceding wrong try |
| Segmented control | `.seg` | Settings (Look, What Home shows next), the returning learner’s focus prompt | A row of joined buttons, one pressed (`aria-pressed`); never the screen's primary |
| Card | `.card`, `.callout`, `.keyidea` | Lesson panes, notes | `surface` background, `line` border, 12–14px corners |
| Lesson line | `.lessonbar`, `.lb-shape` (`.track`), `.lb-t` | Top of every lesson | Back, the lesson sticker in its phase shape, the lesson number and module. The heading pairs the city and phase with a landscape. |
| Stepper | `.stepbtn` | Top of a lesson | Learn, Check, Build, Explain; a lesson whose Build step is practice questions says Practice (`stepNames`); the current one carries `accent` |
| Bottom bar | `#foot` (rendered by `renderFoot`) | Lessons | One primary on the right, a quiet Back on the left |
| Phase tabs and room | `.phasebox`, `.rail.phtabs`, `.book.room`, `.titlecard`, `.paper0`–`.paper5` | Home | Violet `--path*`; the room's paper matches its phase shape |
| Painted scene | `.panorama`, `.emblem`, `.wisps` in `page/city.css` and `page.html` | Home and earned stickers | Use supernatural urban Japanese anime art. Each city has a distinct silhouette, palette and spirit. Match the emblem to the scene. Put the city beside the phase number. Keep all learning and progress information in live text. |
| Interactive drawing | `.horizon` in `page/horizon.css` | Sparkle button on each map | Keep the line drawing and its progress effects available. Finishing a phase plays its finale before dawn. |
| Track room | `.book.room.track`, `.paper6`, `.lb-shape.track` | Home, track lessons | Teal `--track*`; inside it teal stands in for `accent` |
| Sticker | `.stk` (`.done`, `.now`, `.next`, `.ahead`, `.soon`), `.stickers` | Home, done screen | Shape from `phShape`; the states change only fill, border, ring, glow, the tick (`.tick`) and the lines (`.link`), all mixed from `--map` (the path's colour) and `--accent`. `next` carries the breathing ring and glow (`.halo`, `map-breathe`); `ahead` is quieter but keeps a whole outline and a full-strength name; `soon` is a faded, unopenable placeholder with a broken outline. Let the full title wrap beside the sticker on phones and below it on desktop |
| Phase badge | `.bdg` (`.now`, `.done`), `badgeSvg()` | Tabs and Search | The glow (`#aura`, `#aura-track`) is only on what's current |
| Check options | `.opts`, `.opt`, `.verdict` | Check step | The verdict scrolls into view after an answer |
| Test results | `.result` (`.pass`, `.fail`, `.idle`) | Build step, after Run | `pass-bg` or `fail-bg` behind the count and the first failing case; `idle` before the first run |
| Notes | `.note` (`.hint`, `.review`) | Build step | A hint in the `hint` colours (it unveils as it opens); a review from the tutor as an aside |
| Tutor thread | `.asklesson` | End of Learn, Check and Explain | The suggested questions and the answers, one thread per step ([PAGE.md](PAGE.md), "Ask about this lesson") |
| Notebook | `.drawer`, `.tabs`, `.tab`, `.setting` | The Notebook button in the header | A drawer from the right behind the `scrim`, with four even tabs: Glossary, Results, Speed, Settings; each setting is a label over its control |
| Results | `.resstats`, `.resitem` | The Notebook's Results tab | Lessons finished, sparks and the streak on top; then one row per finished lesson, newest first, with its sticker, marks and a Share button |
| Search | `.sfield`, `.shit`, `.sword`, `.sphase` | The search view (the magnifier, or `/`) | The field, one row per hit, a glossary word with where it's taught, and the phase and track buttons to jump to |
| Empty screen | `.emptycard`, `.empty-art`, `.empty-h`, `.empty-line`, `.empty-go`, `emptyState()` | Search with no results; the Study list with nothing saved | One centred card on the card tokens (padding 36px 24px): the 120px paper crane at .9 opacity (its own picture in Dusk and in Light, decoration only), one 17px/600 heading, one muted line and one main button. Build it with `emptyState()` in `page/empty.js`, never by hand: it puts every word in as text |
| First-visit pick | `.fcard` in `#pathPicker` | **Change what’s next** on the welcome | A first visit starts on the AI path. The link opens the three cards, headed "What should Home show next?"; each names its next lesson (`.nextup`) |
| Fill the gaps | `.cloze`, `.clz`, `.gap` (`.now`, `.later`, `.filled`), `.clzchip` (`.no`, `.shown`), `.clzclue` | Explain | Help is a clue, then the answer; the clue uses `hint` colours |
| Practice questions | `.qfbox`, `.qf-chain`, `.qf-rows`, `.qf-row` (`.right`, `.wrong`), `.qf-claim`, `.qf-sum` | Platform Build steps | One question per screen; evidence above; uses the surface tokens |
| Walkthrough | `.walk`, `.sl`, `.sl-view`, `.sl-mark`, `.sl-n`, `.sl-steps`, `.sl-tips` | Tool lessons (Spacelift) | Numbered callouts in the hint colours match numbered steps |
| Picture cards | `.pcards`, `.pcard`, `.pc-fig[data-kind]`, `.pc-tile` (`.solid`, `.dashed`), `.pc-temple`, `.pc-col` (`.open`), `.pc-saw`, `.pc-steps`, `.pc-terms` | Learn, for lessons written with `cards=` | One idea and one picture per card; two kinds are told apart by shape (solid or ruler-edged), never a new colour; an open pillar uses the `hint` colours |
| Study list | `.studyrow` (Home), `.duechip` (header), `.pocket` (the sheet), `.pk-row` (`.say` for a saved sentence), `.seals` | Home row, header chip elsewhere | Never floats over the page or pulses; the sheet opens only when asked for. A saved sentence shows two lines with its review count in words below; saved code stays on one line |
| Home shortcuts | `.quick-links.wl-cards`, `.wl-card` | Home, under today's steps | The three picture cards above. A long project goal takes two lines and then ends in dots |
| Coach button | `.coach-btn` (`.top`, `.corner`), `.coach-pic` | Home, the map, Quick practice, the done screen | The hero's face in a circle with a 1px `accent` ring: 48px in the bottom-right corner of a roomy window, 44px at the end of the top bar otherwise (40px to look at on a phone). Its name shows on hover and focus. Never inside a lesson |
| Coach line | `.coach-say` (`.in-lesson`) | Beside the coach button; above the bottom bar in a lesson | One line, one quiet chip, a close button, on `card-bg` with `card-line`, `aside-blur` and `pop-shadow`. It lies over the page and never pushes it down. "Welcome back" sits under the top bar at every width (`.under-bar`), so it never covers Home's last row; on a phone the words take the first row and the chip and close button the second. At most one a visit |
| Coach drawer | `.coach-drawer`, `.coach-mute`, `.coach-switch`, `.coach-dim` | Opened by the coach button | The same glass, 340px wide and at most 440px tall; on a phone a bottom sheet at most 44vh tall over `scrim`. The mute card is an aside (`aside-bg`). Chips are 44px tall; it holds no primary button |
| An honoured guest's hearts | `.gs-hearts` (`.back`, `.front`), `.gs-heart`, `.gs-pop`, `.gs-eye`, `.fx-love`, `.gs-up` | The welcome, the tick of a right answer in Check, the done screen's banner; for the named guest only | Small hearts in the `love` colours: 10 to 14px (8 to 10px on a phone), at most 85% opaque. Five rise behind the hero, faint and a little soft, and seven in front. They are decoration: `aria-hidden`, no taps. Masks fade them out before the words on every width, and between 701 and 960px, where the hero stands beside the words, they are not drawn. They never lie on the face, the words or the button |
| An honoured guest's gift | `.gs-gift`, `.gs-plate`, `.gs-bob`, `.gs-halo`, `.gs-shadow`, `.gs-ring` | The welcome, above the hero's raised fingertips; for a guest with a gift | A real button named for the gift ("Take the cheesecake"), 138px wide on desktop and 78px on a phone, with the page's focus ring. Behind it an amber `gift-warm` glow that breathes (at most 28% opaque, fading out over 24px), under it a still shadow (45%, fading over 18px). It is never a primary button. It is hidden from 701 to 1179px wide, where it would lie on the words |
| Lesson progress line | `.lessonline` (`.track`) | The top bar, inside a lesson | 3px, `path` or `track`; filled by `lessonLine()` |
| Trust mark | `.trustmark`, `.trustpop` | Learn text | An ember after the words that matter; `mark` colours only |
| Lesson diagram | `.dgfig`, `.dg` (`.dg-bx`, `.dg-bar`, `.dg-pill`, `.dg-line`, `.dg-co`) | Learn text | One picture per lesson in the ordinary shapes; `accent` for what the lesson is about, `hint` for callout numbers, nothing else coloured |
| Sticker callback | `.cbmark` (`.tr`, `.ahead`, `.fresh`), `.cbpop`, `.again` (`.againopt`, `.own`) | Learn text, and one card after Learn | The earlier lesson's sticker in its route's colour (`path`, or `track` with the octagon); the card is the trust card's sibling; an unearned sticker is a dashed outline |
| Date note | `.checked` (`p.checked`, `details.checked`, `.old`) | Under Learn | "Checked against the docs on …" with its sources, or "Content as of …"; turns `hint` after 180 days |
| Practice step | `.px`, `.px-seq`, `.px-match`, `.px-edit`, `.px-rules`, `.px-q`, `.px-next` | Content-pack lessons | Replaces the editor: choose, order, match, repair or reason; the next safe check in `accent-soft` |
| Investigation views | `.iv`, `.iv-link`, `.iv-trace`, `.iv-row`, `.iv-tag` | Content-pack Learn and Practice | Relationships, trace, walkthrough, plan review; tags use the verdict colours |
| Guided tour | `.tour-shot`, `.tour-box`, `.tour-zoom`, `.tour-nav`, `.tour-dot` | Content-pack Learn | A screenshot with one numbered box, a close-up and Back / Next; the dim is `scrim` |
| Result card | `.result`, `.resrow`, `.rmark` (`.knot`, `.curtain`, `.spark`), `.resgate`, `.resweek`, `.reskey`, `.resshare`, `.resmore` | Done screen | The lesson's first time through, with no answers in it. **Share result** copies a picture of the card; **Copy as text** the emoji version. Tiles are `aria-hidden`; the card's `.sr` sentence says the same in words. A step done before results began reads "Done earlier". The Notebook's **Results** tab lists past results (the Results row). See "The result marks" |
| Hover card | `#stkTip` | Stickers | Long press on phones |
| Toast | `#toast` | After saving | Short, plain, disappears by itself |

## The result marks

After a lesson the done screen shows how each step went the first time through, as marks in
angled tiles, and the learner can share it like a daily puzzle's result. **Colour carries the
meaning, shape carries the theme**, so a mark never changes colour to fit a look.

| Mark | Symbol | Means | Colour | In copied text |
|---|---|---|---|---|
| Hand sign | `i-sign`: two fingers raised | On your own (first try; for code, no hints and no solution) | `pass` | ✌️ |
| Knot | `i-knot`: a tied bow | With a clue or another go | `hint` | 🪢 |
| Curtain | `i-curtain`: curtains pulled open | The answer was shown | `muted` | 🌫️ |
| Spark | `i-spark`: black lightning edged in red | Every step on your own | `fx-red` on `fx-veil` | ⚡ |
| Gate stamp | `i-gate` | This lesson finished its module | `finish` | ⛩️ |

The streak is plain words ("6-day streak"), shown from 2 days; the copied text adds 📿.

**The leaderboard's seals** reuse the gate stamp's shape (a ring turned 10°) and take the colour
of what they reward, so they read with the marks: Unbroken (`i-clock`, most days) in `finish`,
Sure hand (`i-sign`, most answers on your own) in `pass`, Curious (`i-chat`, asked the tutor most)
in `hint`, Spark (`i-spark`) in `fx-red` on `fx-veil`. Your own row on the board glows with
`--glow-current`. In the daily trial, other people's marks wait as striped tiles (`.vtile`, the
curtain still drawn) until you've played.

- The symbols are **original line art** in the app's icon style (24px grid, round strokes).
  No faces, characters' signature marks, crests or pictures taken from any series, film or game.
- The spark is the one place `--fx-red` and `--fx-veil` appear outside an effect: it stands for
  the same moment the spark effect marks. On a spark the card cracks (`.rescracks`, behind the
  content); the cracks spread out from it as the card arrives.
- The shared picture is drawn on a canvas from the same tokens (`resultPng`), so it matches the
  look it was shared from. It carries a short key, since the person it goes to hasn't seen the app.

## The track colour

`--track`, `--track-on` (text on it), `--track-soft`, `--track-line`, `--track-ink` are defined
for light, dark and dusk in `tokens.css`. Teal is used only for the Platform track. Inside
`.book.room.track` the rule `--accent: var(--track)` recolours everything "current" (Next, the
rim, the title glow) without new component rules; outside the track, track lessons use teal only
in their lesson line (`.lessonbar`: the octagon and the P-number).

## The looks

`<html data-theme="...">` picks the look. A small script at the top of the page sets it before
anything draws, from `drill-theme` in the browser's storage: **Dusk** unless Light was chosen
(the Look switch in the Notebook). `tokens.css` defines the light values on `:root`, then
overrides them for `data-theme="dark"` (and the system's dark mode) and `data-theme="dusk"`.
Dusk uses ink-blue glass, fine grain and an ice-blue glow on the current control. The four
lesson steps each start with a hexagon. A single sweep of light marks a change of step, and the
step's bar fills from the left.
The welcome and reply portraits stay still. Movement belongs to the map, including
snow, blue fire, the station mask’s eye and the harbor fox’s flames. The main Dusk overrides sit in `page.html`
under `:root[data-theme="dusk"]`, with a fallback for reduced transparency.

**Glows that never stop.** Dusk's primary button holds a still glow. Light's primary button keeps
its ink flame on purpose: it is part of the Light look, not something left behind. The flame is
drawn so that only opacity moves (the button holds the low flame, a layer over it holds the high
one and fades in and out), and that is the rule for any loop (the Next lesson's ring and glow on the
map breathe the same way, as a layer under the sticker whose opacity moves): change opacity or transform only,
never a shadow or a filter on every frame. Three older Dusk glows still animate a shadow or a
filter: the current practice dot (`dd-ember`), the study tray with something due
(`pk-aura`) and a new sticker callback (`cb-glow`). Their colour or shape changes as they move, so
a fade between two still pictures would not look the same; they are small, and they wait for a
look by eye before anyone changes them. Open question for the designer: should Light keep its
flame now that Dusk's button is still?

**Feedback in a lesson.** The coach's replies (right, not quite, a clue) sit on the card surface
(`--card-bg`, `--aside-shadow`) with their meaning as a tint mixed from `--pass`, `--fail` or
`--hint`, so in Dusk they are glass like the options above them. A picked option has a 1.5px line;
the right one glows in `--pass`. In the bottom bar there is one primary button; Back is a 44px
outline and Skip is plain muted text, so neither competes with it.

## How to make common changes

**Change a colour.** Edit it in `tokens.css`, in every look that sets it. Then:

```bash
uv run python scripts/contrast.py      # every pair in every look still readable?
uv run drill build-page && uv run pytest -q tests/test_content.py
```

**Add a token.** Add it to `:root` in `tokens.css` with a comment saying what it's for, then to
the dark and dusk blocks if it should differ there. Use it as `var(--name)`. A test fails if the
page uses a name `tokens.css` doesn't define. Dark is written twice in `tokens.css` (once for the
device's own dark setting, once for `data-theme="dark"`): change both, and a test fails if they differ.

**No colour written out as numbers.** A rule in `page.html` or `page/*.css` never holds `rgb()`,
`rgba()`, `hsl()` or a hex colour. Use the token, and for a see-through version mix it from the
token, which draws exactly the colour the numbers would:
`color-mix(in srgb, var(--hint) 30%, transparent)` is `--hint` at 30% strength. The glow then
follows the token in every look. One thing to check first: a box can give a token its own value
(the Platform track's book sets `--accent` to teal), so a mix from that token changes colour inside
the box. Mix from a token the box leaves alone when the colour must stay the same; a test lists
the tokens a box may change. `tests/test_page_upkeep.py` fails on a new written-out colour. It
keeps a short list of the ones that stay, each with its reason: plain black shadows, the pale tip
of the Dusk ember, the machine's function box in Dusk, and the review field's glow and unlit dots;
the review field is dark in every look and has no theme of its own. The list can only get shorter. Black and white as `#000` and `#fff` are allowed for masks
and inside the motion effects.

**A timing that matches a motion token uses the token.** If a transition or animation lasts exactly
as long as `dur-tap`, `dur-step`, `dur-moment`, `dur-big` or `dur-slide`, write the token. A
timing that only comes close keeps its own number, because swapping it would change how it feels.

### Home's opening

Home opens calmly, in three parts. The numbers are tokens (`tokens.css`, "Home's opening"); the
order is `homeParts()` in `page.html`.

- **Arriving.** The top bar stays still. The welcome is there from the first frame: its words and
  its button are never faded, they settle 8px, 40ms apart, while the scenery behind them fades in
  (neon, haze, rain, the hero, motes) inside 900ms (`welcomeOpen`, `WELCOME_OPEN`). Between 701px and
  999px wide the hero stands further right and the words keep to 54% of the scene, so neither covers the other. Under it, today's
  steps come 60ms in, the text links at 110ms and the three cards at 150ms, 180ms and 210ms. Each
  fades in and rises 10px over `dur-enter` on `ease-enter`. Anything else under the welcome arrives
  with the last card, and the map arrives with the steps and only fades.
  Every part can be pressed from the first frame. The order is worked out from the time since Home
  came on screen, so a redraw part-way through carries on, and a later redraw moves nothing. It plays
  when the page opens and when you come back to Home from another screen.
- **Saved progress that arrives late.** Only the parts whose content changed fade in (`dur-tap` on
  `ease-swap`); in the banner that is its greeting and the lines under it, never its picture, the
  lesson title or the button. When nothing is saved on this
  device and an account may still answer, Home holds its shape instead of showing a first visit: the
  welcome's scene and an empty card (`.daily.waiting`), with the words "Looking for your saved progress."
  appearing only after `dur-step`. When the answer comes, the held words fade out over
  `dur-swap-out` and Home is drawn. The wait ends after 2.5 seconds at the latest (`PROGRESS_WAIT`).
- **The banner's picture** has three loops, all on transform and opacity only. The whole picture is
  drawn at 106% and drifts a little (`hello-drift`, `dur-drift` each way). The rim light, in the
  banner's `--rim` colour, breathes between 0.35 and 0.72 (`hello-rim`, one breath per
  `dur-breathe`). A band of light 38% wide in the accent colour crosses the picture's side and fades
  (`hello-sweep`, at most 0.14, once per `dur-sweep`); a mask keeps it off the dark side, so the words
  stay on a solid ground. The loops start from `--since` (the time since the page opened), so a
  redrawn banner carries on where it was. The picture itself is never recoloured or filtered.
  On the welcome's wide scene the rim takes a quarter longer for each breath, and the band is paler
  (the core colour) and crosses about half as often.
- **The welcome's scene** adds more loops over the same picture, under the same rule (transform and
  opacity only, a token for every duration, starting from `--since`): rain in front of and behind the
  hero, three neon signs flickering, haze, mist, motes rising, the hero breathing and blinking, the
  orb in the hero's hand pulsing, a ring swelling from the button, a light running along the current
  step, and a ring round the current city. On a desktop the layers lean a few pixels with the pointer;
  on a phone the scene sways instead. Rain and motes are masked off the words.
  In the Frame phase the street takes the city's place (`page/street.css`): snow for the rain, a paper crane
  for the motes, and the next lesson's window breathing.

`tests/test_home_opening.py` and `tests/test_welcome.py` hold these in place.

**Style a new component.** Pick its surface first: a card (`--card-*`), an aside (`--aside-*`), and `--glow-current` on the one thing that's current. That is what gives it Dusk's glass and glow; colours alone don't. Never write a `:root[data-theme="dusk"]` rule for a new component's background, shadow or blur: a test fails if you do. Then build it from existing tokens and the spacing and radius steps the
page already uses (gaps of 4 to 24px; corners of 4, 8, 10, 12, 14 or pill). Start from the
nearest existing component in `page.html`. If it needs a new colour, that's a new token, not a
hex value in the rule.

**Add a motion effect.** Follow [PAGE.md](PAGE.md), "Motion": markup in `FX`, rules in the fx
block with an `fx-end` finish, and a call to `fxScreen` or `fxOn` at the moment. The tests check
it never loops or blurs and that its keyframes exist.

**Add a look.** Add a `:root[data-theme="<name>"]` block to `tokens.css` overriding what
differs (including the `--fx-*` colours), add it to the contrast checker's `looks()`, add a
button to the Look switch in `page.html` (the `data-theme-pick` buttons, which `applyLook` reads), and update
the motion tokens test, which counts one `--fx-*` set per look.

**Try ideas before building them.** Ask Claude for mockups on the exploration canvas (or a new
one), compare them at phone size, then build the chosen one into `tokens.css` and `page.html`.

## Look at a change before it ships

```bash
uv run drill build-page
DRILL_PORT=8790 DRILL_DATABASE_URL=sqlite:///.drill/preview.db uv run drill-server
```

Open http://127.0.0.1:8790 at phone width (the raw `dist/daily-drill.html` has no viewport tag,
so use the server). Check both looks (Notebook → Settings → Look) and a lesson's four
steps. The preview database keeps your real progress out of it. Restart the server after editing
`page.html`: it caches the page when it starts.

## Keep the design system artifact in step

When tokens or components change, the Design System artifact should follow. Ask Claude to
"update the design system" with what changed: colour tokens go in its `tokens.json` (light and
dark and dusk values: it has all three looks as themes), and rules go in its README's sections. Its format has no
motion family, so timings and curves are described in the README's Motion section instead.

## Ship it

```bash
uv run drill build-page
uv run pytest -q
```

Open a PR; after it's merged, publish `dist/daily-drill.html` to the Daily Drill artifact, and
run `uv run drill cloud deploy` for the Databricks app. Other sessions publish too: compare the
live page with your build first, so you don't undo someone else's work.
