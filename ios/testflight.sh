#!/bin/bash
# Build on the Mac and use Xcode's own Apple account for internal TestFlight uploads.
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
if [[ $# != 1 || ( "$1" != --check && "$1" != --upload ) ]]; then
  echo 'Usage: ios/testflight.sh --check | --upload' >&2
  exit 2
fi
export DEVELOPER_DIR="${DEVELOPER_DIR:-/Applications/Xcode.app/Contents/Developer}"
unset MLFLOW_EXPERIMENT_NAME MLFLOW_EXPERIMENT_ID
if [[ ! -f ios/Local.xcconfig ]]; then
  echo 'Set the team and bundle ID in ios/Local.xcconfig first.' >&2
  exit 1
fi
node deck/build.mjs --verify
# Every tester gets the same app, so your own guest (ios/Guest.json) stays out unless you ask with DRILL_IOS_GUEST=1.
DRILL_IOS_GUEST="${DRILL_IOS_GUEST:-0}" ios/prepare.sh
mkdir -p .drill/testflight
out=$(mktemp -d "$PWD/.drill/testflight/release-XXXXXX")
archive="$out/DailyDrill.xcarchive"
echo "Local archive and build logs in $out"
build=(xcodebuild -project ios/DailyDrill.xcodeproj -scheme DailyDrill -configuration Release
       -derivedDataPath "$PWD/ios/DerivedData/Release" -destination 'generic/platform=iOS')
settings=$("${build[@]}" -showBuildSettings)
if ! grep -Eq '^ +DEVELOPMENT_TEAM = [A-Z0-9]{10}$' <<< "$settings" ||
   grep -Eq 'DEVELOPMENT_TEAM = YOURTEAMID|PRODUCT_BUNDLE_IDENTIFIER = (org|com)\.example\.DailyDrill$' <<< "$settings"; then
  echo 'Check the release signing team and app identifier.' >&2
  exit 1
fi
if [[ "$1" == --upload ]]; then
  signing=(-allowProvisioningUpdates)
else
  signing=(CODE_SIGNING_ALLOWED=NO)
fi
if ! "${build[@]}" -archivePath "$archive" "${signing[@]}" archive >"$out/archive.log" 2>&1; then
  if grep -Eq 'No Accounts|User interaction is not allowed' "$out/archive.log"; then
    echo 'Unlock the Mac and check Xcode → Settings → Apple Accounts. Complete any sign-in prompt.' >&2
  fi
  if grep -q 'App Attest' "$out/archive.log"; then
    echo 'Check automatic signing and App Attest for the DailyDrill target in Signing & Capabilities.' >&2
  fi
  echo "Archive failed. See $out/archive.log" >&2
  exit 1
fi
app="$archive/Products/Applications/DailyDrill.app"
python3 ios/verify_bundle.py "$app"
cmp dist/ios/Course/deck.html "$app/Course/deck.html"
cmp dist/ios/Course/index.html "$app/Course/index.html"
if [[ -e dist/ios/Coach.json ]]; then
  cmp dist/ios/Coach.json "$app/Coach.json"
fi
if [[ "$1" == --check ]]; then
  echo 'Unsigned archive verified. No upload.'
  exit 0
fi
codesign --verify --strict "$app"
if [[ -e "$app/Coach.json" ]]; then
  codesign -d --entitlements - --xml "$app" 2>/dev/null | python3 -c '
import plistlib, sys
if not plistlib.loads(sys.stdin.buffer.read()).get("com.apple.developer.devicecheck.appattest-environment"):
    raise SystemExit("Missing App Attest entitlement in the signed app.")'
fi
python3 - "$out/TestFlight.plist" <<'PY'
import plistlib, sys
with open(sys.argv[1], "wb") as handle:
    plistlib.dump(dict(method="app-store-connect", destination="upload", signingStyle="automatic",
                      manageAppVersionAndBuildNumber=True, testFlightInternalTestingOnly=True,
                      uploadSymbols=True), handle)
PY
echo 'Uploading directly to App Store Connect for internal TestFlight testing.'
if ! xcodebuild -exportArchive -archivePath "$archive" -exportPath "$out/export" \
  -exportOptionsPlist "$out/TestFlight.plist" -allowProvisioningUpdates >"$out/upload.log" 2>&1; then
  echo "Check App Store Connect and $out/upload.log before retrying." >&2
  exit 1
fi
echo 'Upload complete. Check the build status in App Store Connect.'
