#!/bin/bash
# Build and upload for internal TestFlight testing. Signing uses Xcode's own Apple account, or an App Store Connect
# API key when DRILL_ASC_KEY_ID, DRILL_ASC_ISSUER_ID and DRILL_ASC_KEY_PATH are set (GitHub Actions does that).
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
auth=()
if [[ -n "${DRILL_ASC_KEY_ID:-}${DRILL_ASC_ISSUER_ID:-}${DRILL_ASC_KEY_PATH:-}" ]]; then
  if [[ -z "${DRILL_ASC_KEY_ID:-}" || -z "${DRILL_ASC_ISSUER_ID:-}" || ! -f "${DRILL_ASC_KEY_PATH:-}" ]]; then
    echo 'Set DRILL_ASC_KEY_ID, DRILL_ASC_ISSUER_ID and DRILL_ASC_KEY_PATH (the .p8 file) together.' >&2
    exit 1
  fi
  key=$(cd "$(dirname "$DRILL_ASC_KEY_PATH")" && pwd)/$(basename "$DRILL_ASC_KEY_PATH")
  auth=(-authenticationKeyPath "$key" -authenticationKeyID "$DRILL_ASC_KEY_ID"
        -authenticationKeyIssuerID "$DRILL_ASC_ISSUER_ID")
  unset DRILL_ASC_KEY_ID DRILL_ASC_ISSUER_ID DRILL_ASC_KEY_PATH  # the page build below has no use for them
fi
# What went wrong, in words. Never the log's own lines: they name the team and its owner, and CI logs are public.
explain() {
  if grep -Eq 'No Accounts|Failed to Use Accounts|User interaction is not allowed' "$1"; then
    echo 'Unlock the Mac and check Xcode → Settings → Apple Accounts. Complete any sign-in prompt.' >&2
  fi
  if grep -q 'App Attest' "$1"; then
    echo 'Check automatic signing and App Attest for the DailyDrill target in Signing & Capabilities.' >&2
  fi
  if grep -Eqi 'cloud-managed|cloud signing permission' "$1"; then
    echo 'The API key cannot use cloud signing. Give it the Admin role in App Store Connect.' >&2
  fi
  if grep -Eqi 'authentication credentials are missing or invalid|NOT_AUTHORIZED' "$1"; then
    echo 'Apple refused the API key. Check its key ID, its issuer ID and that it was not revoked.' >&2
  fi
  if grep -Eqi 'maximum number of.*certificates|already have a current .*certificate' "$1"; then
    echo 'The team holds too many certificates. Remove spare development ones at developer.apple.com.' >&2
  fi
  if grep -Eqi 'No suitable application records|Could not find the app' "$1"; then
    echo 'App Store Connect has no app with this bundle ID.' >&2
  fi
  if grep -Eqi 'program license|agreement' "$1"; then
    echo 'Apple may need an agreement accepted. Sign in at developer.apple.com and App Store Connect.' >&2
  fi
}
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
  signing=(-allowProvisioningUpdates ${auth[@]+"${auth[@]}"})
else
  signing=(CODE_SIGNING_ALLOWED=NO)
fi
if ! "${build[@]}" -archivePath "$archive" "${signing[@]}" archive >"$out/archive.log" 2>&1; then
  explain "$out/archive.log"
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
  -exportOptionsPlist "$out/TestFlight.plist" -allowProvisioningUpdates ${auth[@]+"${auth[@]}"} >"$out/upload.log" 2>&1; then
  explain "$out/upload.log"
  echo "Check App Store Connect and $out/upload.log before retrying." >&2
  exit 1
fi
echo 'Upload complete. Check the build status in App Store Connect.'
