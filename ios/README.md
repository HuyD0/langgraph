# Daily Drill for iPhone

The iPhone app runs the [public course](../docs/PAGE.md) inside a SwiftUI app using WebKit.
The lessons, Check and Practice questions, Python exercises, 3D platform deck and blueprint live in the
app bundle. The iPhone app omits the films from "The Watch". The build script removes old copies when it prepares the course. The reading and exercise screens come from the same source as the web app.

The project workspace runs the same Python checks offline. It stores drafts on this
device. The optional project coach receives the linked lesson ID through the same
trusted-tap bridge as a lesson. Copying the final notebook text leaves execution
to the learner in a separate environment.

## Run it on a Mac

Install Xcode, XcodeGen, uv, Node and npm. The offline app supports iOS 17 and later. The optional coach build requires Xcode 27 and iOS 27. A virtual iPhone needs an
iOS Simulator runtime. Direct installs on physical phones work independently.
Run these commands from the repository root.

```sh
# Set this for the current shell if it normally uses Command Line Tools.
export DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer
ios/prepare.sh
open ios/DailyDrill.xcodeproj
```

In Xcode choose the DailyDrill scheme, choose an iPhone simulator and press Run. Run
`ios/prepare.sh` again after changing the page, lessons or project settings. The first run needs
a connection for the build tools and dependencies.

- `prepare.py` builds from the public lesson modules into `dist/ios/Course/`. It packages
  the pinned Skulpt scripts and licence from `scripts/skulpt-check`, removes hosted font
  requests and makes return links work inside the bundle. No running server is needed.
- `project.yml` defines the project. XcodeGen regenerates the local Xcode project and
  references the Course folder as resources. Keep edits in the spec and Swift sources.
- The app uses the system font fallbacks, supports portrait orientation and keeps progress,
  drafts, the Study list and the chosen look in WebKit storage on this device. Deleting
  the app removes local data. A swipe from the left goes back through page history.
  External reading links open in the default browser and need a connection.

## Greet yourself (optional)

The hero can greet one person on this phone by name, with hearts and a gift
([Honoured guests](../docs/CONTENT_PACKS.md#honoured-guests)). Make `ios/Guest.json`:

```json
{ "name": "Avery", "style": "hearts", "gift": "cheesecake" }
```

The keys and limits are those of a pack's guest, without `who`: the app has no sign-in, so whoever
opens this copy is greeted. Git ignores the file. `ios/install.sh` and `ios/sim.sh` use it. A TestFlight
build leaves it out, because every tester gets the same app; `DRILL_IOS_GUEST=1 ios/testflight.sh --upload`
puts it in on purpose. `DRILL_IOS_GUEST=0` leaves it out of any build. The switch **Hearts and fond
lines** in the coach's drawer turns it off on the phone.

## Optional AI coach

The iPhone coach uses [Claude for Foundation Models](https://platform.claude.com/docs/en/cli-sdks-libraries/libraries/apple-foundation-models)
with Haiku 5.5 and Apple App Attest. Production signing and a supported physical
iPhone are required for a live response. The app never holds an API key.

A build reaches Claude in one of two ways and never falls back from one to the other.

| | Through your own gateway | Straight to Claude |
|---|---|---|
| File (Git ignores both) | `ios/CoachGateway.txt`: the gateway's host name | `ios/CoachClient.txt`: a public client ID |
| Who checks the app | The gateway | [Anthropic](https://platform.claude.com/docs/en/manage-claude/app-attest) |
| Spending limits | For each install, for the app and for each month | The workspace's own limit |
| Traces | One for each question, without its text | None |

If both files are there, the gateway is used and the client ID stays out of the build.

### Through a gateway

1. The gateway must allow this app's exact Apple team and bundle ID, with the model name
   `daily-drill-coach`. It must accept App Attest in the form `CoachGateway.swift` sends.
2. Put just its host name in `ios/CoachGateway.txt`, without `https://`. It is not a secret,
   but it is yours, so it stays out of Git.
3. Run `ios/prepare.sh` and make a TestFlight build. A gateway that accepts only TestFlight
   and App Store builds refuses one installed from Xcode or with `ios/install.sh`.

Opening the coach wakes the gateway. The first question also registers this install, so it
takes longer. A question is sent again only when the gateway refused the sign-in token, which
happens before Claude is asked. If the gateway is down the coach says so. The lessons still work.

### Straight to Claude

1. Register this app's exact Apple team and bundle ID under App integrations in Claude
   Console. Choose the intended billing workspace. Review its spending limits before
   distributing the app to additional testers.
2. Put just the public client ID (beginning with `clid_`) in the ignored file
   `ios/CoachClient.txt`. Leave credentials, tokens and private keys out of the checkout.
3. Run `ios/prepare.sh`. With that file present it uses `coach.yml` and the pinned
   Swift package. Sign the app with a profile that includes App Attest for that bundle.
   Run `DRILL_IOS_OFFLINE=1 ios/prepare.sh` to build the original offline-only project.
4. Before release run `python3 ios/verify_bundle.py /path/to/DailyDrill.app` against the
   archived app. Direct installs run this check automatically. It checks common credential
   formats, key files and the absence of client registration in the course pages. It cannot
   recognize every possible secret.

The **AI coach** button opens a native sheet from a lesson. WebKit passes only a known
lesson ID through its isolated content world. The app reads the public title and Learn
paragraphs from the bundle. **Give an example** and **Quiz me** fill the draft. Only
**Send to Haiku** sends anything the learner wrote. The request includes the question (up to 500
characters), the public lesson, fixed tutor instructions and at most the visible previous
exchange. Clear the conversation or close the sheet to drop that exchange. Draft code,
answers, progress, notes and account data are never attached automatically. The app
does not log the question, answer, access token or raw errors. Offline clues and prepared
answers stay available. The simulator exercises the unsupported-device path without
requesting a token or using the network.

### The coach's face

The sheet header shows one portrait with four faces. `prepare.py` copies the shared
`src/drill/content/page/portraits.webp` into the coach build as `coach-portraits.webp`
without changing it. The app cuts the sheet into equal quarters the first time the sheet
shows a face. The upper left face is listening, the upper right points to a clue, the lower
left is delighted and the lower right explains calmly. An offline build does not include the
picture, and a missing picture shows a sparkle symbol.

The face comes from the reply the app already received, in `CoachExpression.swift`. No
extra request, no response field and no tag from the model are involved. The rules are as follows.

- Listening is the resting face, shown while a reply is on its way, after an error and
  when a reply looks unusual. Text in the draft never changes the face.
- A quiz question from the coach keeps the face listening, because the coach is waiting.
- Delighted needs every one of these. The coach's previous reply was a quiz question. The
  learner's new message is a typed answer with no question mark and no request for help,
  a clue, an example or a skip. The reply starts with "Correct. " and has no question mark
  and no word of contrast or missing part, such as "but", "not", "only" or "missing".
  Anything less than all of these shows another face, so an unclear signal never laughs.
- A reply that opens with a clue, corrects the learner or ends in a question points to a clue.
- Any other explanatory reply explains calmly.

The rule trusts the model's wording, because the app does not check the answer itself. A
reply that drops the "Correct. " opening, or that qualifies it, never laughs. A reply that
claims a correct answer the learner did not give can still show delight, so the tutor
instructions and the tests are the guard. The app sends nothing extra to check the answer.

The tutor instructions ask for a warm, lightly witty, patient voice that praises one
specific step of reasoning and never teases. They also say when "Correct." may open a reply.
The lesson, clue before answer, no solutions or code, one short quiz question, the 100 word
limit, the privacy text, the credential check and the manual Send are unchanged. The sheet
opens with a short greeting. The header holds the portrait and lesson title. The voice controls sit below the title. Below the header is a scrolling part with the draft, the examples and the quiz. The Send
bar stays below that part, so the draft stays above Send when the keyboard is open. Focusing the draft
scrolls it into view, and a new reply scrolls into view. At the largest text sizes the header and the
starter buttons stack, and the portrait keeps its size under 112 points.

The Debug build on the simulator has two settings for tests. The UI tests set
`DRILL_COACH_FIXTURE` to a list of canned replies about the lesson that opens on the
simulator, so the header can be checked without a model. The largest text size test also sets
`DRILL_COACH_TYPE_SIZE`, because the launch argument for text size does not reach the sheet on
iOS 27. `CoachFixture.swift` is compiled only for a Debug simulator build, so release and
device builds never contain it, and `CoachTextSize` keeps the system size everywhere else.

### The coach's voice

The coach build speaks six short prerecorded clips. Nothing is generated and nothing is recorded. Only
these prerecorded reactions are spoken. The AI response stays in writing. The clips and their timing are
in the `ios/CoachVoice/` folder, which only `coach.yml` bundles as a folder resource. The offline build
has no clips and shows no voice control.

- `lines.json` maps each key to `{ "text", "mouth" }`. The keys, which are also the `.mp3` names, are
  `welcome`, `quiz`, `example`, `clue`, `correct` and `explain`. `mouth` is a list of `[start, end]`
  seconds, in time order and never overlapping. The 50 spans across the six clips are mouth openings on
  the recording, not a literal count of syllables, because some sounds blend into one opening. A boolean,
  a reversed or overlapping pair drops that whole entry. Silence between openings keeps the mouth shut.
- The sheet opens silent, with the welcome line ready. **Play coach** plays the line the sheet is on,
  and it changes to **Replay coach** once that line has played. The control sits in the header beside the
  portrait at ordinary text sizes and stacks under it at accessibility sizes. It stays there when a reply
  arrives or the sheet scrolls.
- The first Play or Replay opts in. Each later successful reply that has a clip then speaks on its own.
  **Stop coach** stops the clip and turns the voice off, and so does **Turn off coach voice**. Leaving the
  app interrupts playback but keeps the opt-in while the sheet stays open. Closing the sheet ends the
  opt-in. A new question silences the clip but keeps the opt-in. Clear the conversation returns to the
  welcome line.
- Only a usual, successful reply can speak. The quiz request speaks its quiz line, a clue speaks its clue
  line, and a delighted reply speaks its correct line. An example request in the explaining state speaks
  its example line, and any other explanation speaks its explain line. A quiz request speaks only when its
  reply is a question. A neutral, empty, long or code reply stays silent. A dynamic reply is never spoken.
  Its text stays on screen only.
- Sending a question withdraws the old line at once: nothing stale is shown, spoken or replayed while the
  reply is pending. A reply that arrives while the app is not active is shown, but Play must start it.
- While a clip plays, its exact words appear under the portrait as a caption.
- The mouth is drawn over the painted face by `CoachMouthView.swift`. Its openness comes from the
  playback clock (`AVAudioPlayer.currentTime`) and the `mouth` ranges (`CoachLipSync`): each span is one
  smooth opening that rises to fully open once and closes once. The speaking opening is a thin, tapered
  shape that follows the lip line. The laughing face moves its own painted grin from its top edge, like a
  jaw, so no teeth are drawn over. The overlay is hidden from VoiceOver, and at rest the painting is unchanged.
- Mouth positions in `CoachExpression.mouth` are fractions of each 208 by 208 face crop (pixel values divided
  by 208), with a `tilt` for each lip line. Change them only from a measured crop.
- Backgrounding silences the clip and keeps the opt-in. On iOS 27 and later the app's `didBecomeInactive`
  notification does this; on iOS 17 to 26 the older interruption notification does. The session is unchanged.
- The app changes no audio session setting. It uses the default playback, so the iPhone's silent switch
  mutes the clips. It needs no network, recording, speech synthesis or permission.
- On every iOS version, a clip is prepared on a background queue (`AVAudioPlayer` and `prepareToPlay()`), so the
  main run loop never waits on it. The prepared clip is handed back to the main queue, which checks the
  generation before it starts. A start that is silenced or superseded before that handoff never plays later. On
  failure the control shows Replay and no mouth. No audio session activation is called.
- Missing or invalid clips fail quietly: an entry that is malformed or has no audio is dropped alone.
  With no clips, the control is not shown at all.
- The header scrolls with the rest of the sheet at the accessibility text sizes or on a sheet that opens
  shorter than 700 points. Otherwise it stays pinned. A speaking reply brings its top into view.
- The tests in `DailyDrillTests/CoachVoiceTests.swift` cover the key mapping, the timing (one peak per span), the
  parser, the state the control follows, and the bundled clips (skipped in a build without them).
  `CoachHeaderTests` drives Play, Stop, Replay, opt-in, turning the voice off, Clear, closing, backgrounding
  and the header at the largest text size. `tests/test_ios.py` requires the clip folder and checks its 50 spans.

## Internal TestFlight from this Mac

Run `ios/testflight.sh --check` to prepare the current deck and course, create an
unsigned release archive, scan the bundle and compare both pages to the build inputs.
This cannot verify the Apple account, signing profile or live coach.

For an explicitly requested internal release, run `ios/testflight.sh --upload` from
the project root with the Mac unlocked. It makes a fresh signed archive, checks the
bundle, then uploads directly to App Store Connect. Xcode manages the build number.
This does not start GitHub Actions. The internal
testing option limits distribution to internal TestFlight testing.

If Xcode cannot access the account, open **Xcode → Settings → Apple Accounts** and
finish any sign-in. Check the team under **DailyDrill → Signing & Capabilities** and
leave automatic signing on. For the coach build, check App Attest for this app's
explicit identifier. Keep the registration and bundle ID matched. Respond to prompts
on the Mac. Check the upload status in App Store Connect before repeating an upload
that returned an error. Local archives and logs stay in the ignored `.drill/testflight/`
folder and may contain signing metadata.

If Xcode's sign-in keeps failing, the script can sign in with an App Store Connect API key
instead. Keep the `.p8` file outside the project and run:

```sh
DRILL_ASC_KEY_ID=... DRILL_ASC_ISSUER_ID=... DRILL_ASC_KEY_PATH=~/path/to/AuthKey.p8 ios/testflight.sh --upload
```

## TestFlight from GitHub Actions

`.github/workflows/ios-testflight.yml` does the same upload on GitHub's own Mac, with no Xcode
sign-in. Open **Actions → iOS TestFlight → Run workflow** and choose `main`. It runs only when
someone with write access starts it. GitHub's standard runners are free for a public repository.

Set it up once. In App Store Connect open **Users and Access → Integrations → App Store Connect
API** and make a key with the **Admin** role (Apple's cloud signing needs it). The `.p8` file can be
downloaded only once. Then add these under **Settings → Secrets and variables → Actions**:

| Secret | What it is |
|---|---|
| `ASC_KEY_ID` | The key's ID |
| `ASC_ISSUER_ID` | The issuer ID above the list of keys |
| `ASC_KEY_P8` | The whole text of the `.p8` file |
| `APPLE_TEAM_ID` | The team ID in `ios/Local.xcconfig` |
| `IOS_BUNDLE_ID` | The bundle ID in `ios/Local.xcconfig` |
| `IOS_GUEST` | Optional. The text of `ios/Guest.json`. Every tester's copy then greets that guest |
| `IOS_COACH_GATEWAY` | Optional. The host name in `ios/CoachGateway.txt`. Used first |
| `IOS_COACH_CLIENT` | Optional. The public client ID in `ios/CoachClient.txt` |

Until the first five are there, the run says which are missing and uploads nothing. The logs of a
public repository are public, so this one prints no names, ids or build log. When a run fails it says
what to check in one line. For the full log, run `ios/testflight.sh --upload` on the Mac with the
same key. The run revokes the development certificate it made, so they do not pile up.

## Everyday testing

All the commands below run on the Mac. They do not push a commit, start a GitHub Actions
job or upload anything to TestFlight. Each app command prepares the current checkout.

```sh
make ui                  # check the web UI and offline package, without MLflow
ios/sim.sh               # open the local virtual iPhone and run the app
ios/sim.sh --test        # run the UI tests with a separate local store
ios/install.sh --list    # show paired devices
```

The simulator command opens Daily Drill QA in Device Hub on Xcode 27 or in Simulator
on older Xcode releases. Apple's [Device Hub guide](https://developer.apple.com/documentation/xcode/managing-your-simulated-and-physical-devices-in-device-hub)
describes the physical and simulated destinations. The first run creates
an iPhone 18 Pro by default. To use an older installed model, set `DRILL_SIMULATOR_MODEL`
before the first run or set `DRILL_SIMULATOR_ID` to an existing simulator's identifier.

## Install from this Mac on one or more iPhones

1. Sign into Xcode with the Apple account used for development. Pair each phone in Xcode,
   unlock it and complete the on-device prompts, including Developer Mode if required.
2. If this checkout has no `ios/Local.xcconfig`, copy `ios/Local.xcconfig.example` there.
   Fill in your team and a unique bundle identifier. The local file stays out of Git.
   The same identifier on future installs lets the app keep its data.
3. Check the exact device names from `--list`. Replace the sample names below.
   The first command only resolves local build settings and destinations. The second
   command lets Xcode register devices and update signing profiles with Apple if needed,
   then installs and opens Daily Drill on each named phone.

```sh
ios/install.sh --check "My phone" "Second phone"
ios/install.sh "My phone" "Second phone"
```

For a single phone, supply just its name. For paired devices, use a cable or an available
wireless Xcode connection. Signing and provisioning may need a connection to Apple.
Apple's [Personal Team limits](https://developer.apple.com/help/account/basics/about-your-developer-account/)
include three devices and seven-day provisioning profiles. With a free team, run the
install command again when the profile expires.

## Verify the build

Run Product → Test in Xcode on an iPhone simulator. The UI tests use a fresh, separate
WebKit store on each run. They cover practice through Notebook and Python, a release or cutoff decision into a full
lesson, the first lesson, the clue, a relaunch, alternating
paths, Search, Light, the map swipe, the Japan tour, the first shift and a
round trip through the bundled platform deck. The path picker test checks cancellation,
switching tracks and resuming the saved Check step. The optional coach test verifies that the
learner chooses when to send, checks the possible-credential warning, keeps the draft above
the Send bar and exercises the offline fallback. The test report includes screenshots.

The unit tests in `DailyDrillTests` need no simulator model or account. They check every
face, the fallback, the rules that keep delight for a clear correct answer to the coach's own
quiz, and the regression replies that once laughed by mistake, such as mixed praise, a
correction, and a help request. They run with Product → Test on the DailyDrill scheme, and
`ios/sim.sh --test` runs them too. `CoachHeaderTests` in `DailyDrillUITests` runs on the coach
build in the simulator. It drives each face through the Debug fixture, checks that drafts do
not change the face, forces the largest text size and checks that the header and starter
buttons stack and that the editor can be scrolled to. It saves a screenshot for each face.

An unsigned build for the iPhone hardware checks compilation and packaging.

```sh
xcodebuild -project ios/DailyDrill.xcodeproj -scheme DailyDrill \
  -configuration Release -destination 'generic/platform=iOS' CODE_SIGNING_ALLOWED=NO build
```

## Scope

The course, platform deck and progress work offline in both editions. The optional native
coach uses the network only when it is opened, to wake a gateway, or when asked. The web server's tutor, account synchronization,
shared board and private content packs are outside this build.
For a public release, configure distribution signing, confirm rights to the artwork and
review the app on a physical device. This project contains no automated distribution workflow.
