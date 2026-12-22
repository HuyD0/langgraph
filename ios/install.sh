#!/bin/bash
# Build, sign and install directly on the named phones, using the Mac's Xcode account.
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ -z "${DEVELOPER_DIR:-}" && -d /Applications/Xcode.app/Contents/Developer ]]; then
  export DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer
fi
case "${1:-}" in
  --list) exec xcrun devicectl list devices ;;
  --check) check_only=1; shift ;;
  *) check_only=0 ;;
esac
if [[ $# == 0 || "$1" == -* ]]; then
  echo 'Usage: ios/install.sh --list | [--check] "Phone name" ["Another phone"]' >&2
  exit 2
fi
if [[ ! -f ios/Local.xcconfig ]]; then
  echo 'Copy ios/Local.xcconfig.example to ios/Local.xcconfig and set the signing team and bundle ID.' >&2
  exit 1
fi

ios/prepare.sh
derived="$PWD/ios/DerivedData/Devices"
build=(xcodebuild -project ios/DailyDrill.xcodeproj -scheme DailyDrill -configuration Debug
       -derivedDataPath "$derived" -destination-timeout 20)
# Resolve every destination before changing any phone. --check ends here.
for phone in "$@"; do
  settings=$("${build[@]}" -destination "platform=iOS,name=$phone" -showBuildSettings)
  if ! grep -Eq '^ +DEVELOPMENT_TEAM = [A-Z0-9]{10}$' <<< "$settings" ||
     grep -Eq 'DEVELOPMENT_TEAM = YOURTEAMID|PRODUCT_BUNDLE_IDENTIFIER = (org|com)\.example\.' <<< "$settings"; then
    echo 'Set your team and a unique app identifier in ios/Local.xcconfig.' >&2
    exit 1
  fi
  echo "$phone is an available build destination with local signing settings."
done
if (( check_only )); then exit 0; fi

for phone in "$@"; do
  echo "Building for $phone"
  "${build[@]}" -destination "platform=iOS,name=$phone" -quiet \
    -allowProvisioningUpdates -allowProvisioningDeviceRegistration build
  app="$derived/Build/Products/Debug-iphoneos/DailyDrill.app"
  python3 ios/verify_bundle.py "$app"
  bundle=$(plutil -extract CFBundleIdentifier raw "$app/Info.plist")
  xcrun devicectl device install app --device "$phone" "$app"
  xcrun devicectl device process launch --terminate-existing --device "$phone" "$bundle"
done
