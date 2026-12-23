#!/bin/bash
# Keep a separate simulator for the course, reusing its progress on each install.
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ -z "${DEVELOPER_DIR:-}" && -d /Applications/Xcode.app/Contents/Developer ]]; then
  export DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer
fi
if [[ $# -gt 1 || ( $# -eq 1 && "$1" != --test ) ]]; then
  echo 'Usage: ios/sim.sh [--test]' >&2
  exit 2
fi
# The UI tests read the plain welcome, so they leave your own guest (ios/Guest.json) out.
if [[ "${1:-}" == --test ]]; then export DRILL_IOS_GUEST=0; fi
ios/prepare.sh
sim="${DRILL_SIMULATOR_ID:-}"
if [[ -z "$sim" ]]; then
  sim=$(xcrun simctl list devices available -j | python3 -c '
import json, sys
print(next((d["udid"] for runtime, devices in json.load(sys.stdin)["devices"].items()
            if ".iOS-" in runtime for d in devices if d["name"] == "Daily Drill QA"), ""))')
fi
if [[ -z "$sim" ]]; then
  runtime=$(xcrun simctl list runtimes -j | python3 -c '
import json, sys
available = [r for r in json.load(sys.stdin)["runtimes"] if r["isAvailable"] and r["name"].startswith("iOS ")]
if not available:
    sys.exit("Install an iOS Simulator runtime in Xcode first.")
print(max(available, key=lambda r: tuple(map(int, r["version"].split("."))))["identifier"])')
  sim=$(xcrun simctl create 'Daily Drill QA' "${DRILL_SIMULATOR_MODEL:-iPhone 18 Pro}" "$runtime")
fi
xcrun simctl bootstatus "$sim" -b
derived="$PWD/ios/DerivedData/Simulator"
build=(xcodebuild -project ios/DailyDrill.xcodeproj -scheme DailyDrill -configuration Debug
       -derivedDataPath "$derived" -destination "platform=iOS Simulator,id=$sim" -quiet)
if [[ "${1:-}" == --test ]]; then
  "${build[@]}" -parallel-testing-enabled NO test
else
  "${build[@]}" build
  xcrun simctl install "$sim" "$derived/Build/Products/Debug-iphonesimulator/DailyDrill.app"
  xcrun simctl launch --terminate-running-process "$sim" org.example.DailyDrill
  developer=$(xcode-select -p)
  if [[ -d "$developer/../Applications/DeviceHub.app" ]]; then
    open -a "$developer/../Applications/DeviceHub.app" "devices://device/open?id=$sim"
  else
    open "$developer/Applications/Simulator.app" --args -CurrentDeviceUDID "$sim"
  fi
fi
