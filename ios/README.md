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
with Haiku 5.5 and [Apple App Attest](https://platform.claude.com/docs/en/manage-claude/app-attest).
It charges the integration's workspace. Production signing and a supported physical
iPhone are required for a live response. No API key is required anywhere.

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
**Send to Haiku** initiates a request. The request includes the question (up to 500
characters), the public lesson, fixed tutor instructions and at most the visible previous
exchange. Clear the conversation or close the sheet to drop that exchange. Draft code,
answers, progress, notes and account data are never attached automatically. The app
does not log the question, answer, access token or raw errors. Offline clues and prepared
answers stay available. The simulator exercises the unsupported-device path without
requesting a token or using the network.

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
learner chooses when to send, checks the possible-credential warning and exercises
the offline fallback. The test report includes screenshots.

An unsigned build for the iPhone hardware checks compilation and packaging.

```sh
xcodebuild -project ios/DailyDrill.xcodeproj -scheme DailyDrill \
  -configuration Release -destination 'generic/platform=iOS' CODE_SIGNING_ALLOWED=NO build
```

## Scope

The course, platform deck and progress work offline in both editions. The optional native
coach uses the network only when asked. The web server's tutor, account synchronization,
shared board and private content packs are outside this build.
For a public release, configure distribution signing, confirm rights to the artwork and
review the app on a physical device. This project contains no automated distribution workflow.
