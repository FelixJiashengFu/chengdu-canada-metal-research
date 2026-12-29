#!/bin/bash
# Local or hosted Xcode. No provisioning, external services, or distribution.
set -euo pipefail
cd "$(dirname "$0")/.."
phase="${2:-all}"
case "$phase" in
  all|build|iPhone|iPad) ;;
  *) echo "Unknown step $phase" >&2; exit 2 ;;
esac
if [[ $# -gt 0 ]]; then
  root="$1"
  if [[ "$phase" == build || "$phase" == all ]]; then mkdir "$root"; fi
else
  root="$(mktemp -d -t lisheng-ios)"
fi
out="$root/Results"
derived="$root/DerivedData"
project=(-project Lisheng.xcodeproj -scheme Lisheng -derivedDataPath "$derived")

prepare() {
mkdir "$out"
echo "Results in $out"
xcodebuild -version | tee "$out/versions.txt"
xcrun --sdk iphoneos --show-sdk-version | tee -a "$out/versions.txt"
plutil -lint Config/Info.plist Lisheng/Resources/PrivacyInfo.xcprivacy Lisheng.xcodeproj/project.pbxproj
xcodebuild "${project[@]}" -destination 'generic/platform=iOS' -configuration Release \
    CODE_SIGNING_ALLOWED=NO -quiet build 2>&1 | tee "$out/Release.log"
release="$derived/Build/Products/Release-iphoneos/Lisheng.app"
test -x "$release/Lisheng"
test -f "$release/Assets.car"
plutil -lint "$release/Info.plist" "$release/PrivacyInfo.xcprivacy"
python3 - "$release" <<'PY'
import plistlib,sys
from pathlib import Path
app=Path(sys.argv[1])
info=plistlib.loads((app/"Info.plist").read_bytes())
privacy=plistlib.loads((app/"PrivacyInfo.xcprivacy").read_bytes())
if "iPhoneOS" not in info["CFBundleSupportedPlatforms"] or set(info["UIDeviceFamily"])!={1,2}:
    sys.exit("Release must support both iPhone and iPad.")
if any(not info.get(key) for key in ["CFBundleIcons","NSLocationWhenInUseUsageDescription","NSFaceIDUsageDescription"]):
    sys.exit("Missing application icons or permission text.")
if "location" in info.get("UIBackgroundModes",[]) or privacy["NSPrivacyTracking"]:
    sys.exit("Unexpected background location or tracking declaration.")
print("Verified device families, icons, permission descriptions and privacy manifest.")
PY
plutil -extract CFBundleShortVersionString raw "$release/Info.plist" | tee -a "$out/versions.txt"
plutil -extract CFBundleVersion raw "$release/Info.plist" | tee -a "$out/versions.txt"
xcrun simctl list devices available -j > "$root/devices.json"
python3 - "$root/devices.json" > "$root/selected.txt" <<'PY'
import json,sys,re,os
devices=json.load(open(sys.argv[1]))["devices"]
def version(key):
    return tuple(map(int,re.findall(r'\d+',key.split("iOS-")[-1])))
runtimes=sorted((k for k in devices if ".iOS-" in k and version(k)>=(17,)),key=version,reverse=True)
compact=os.getenv('LS_IOS_PROFILE')=='compact'
choices={"iPhone":["iPhone 17","iPhone 16","iPhone 15"],"iPad":["iPad mini (A17 Pro)","iPad (A16)"]}
if compact:
    runtimes=[k for k in runtimes if version(k)[0]==18]
    choices={"iPhone":["iPhone SE (3rd generation)"],"iPad":["iPad (10th generation)","iPad (A16)"]}
for family, preferred in choices.items():
    for runtime in runtimes:
        models = [m for m in devices[runtime] if m["name"].startswith(family) and m.get("isAvailable",True)]
        if compact: models = [m for m in models if m["name"] in preferred]
        if not models: continue
        device = min(models,key=lambda m:preferred.index(m["name"]) if m["name"] in preferred else len(preferred))
        print(family,device["udid"],runtime.split(".")[-1],device["name"])
        break
    else: sys.exit("No available simulator for "+family)
PY
cat "$root/selected.txt" | tee -a "$out/versions.txt"
}

test_family() {
  local family="$1" id description bundle failures=0
  read -r id description < <(awk -v name="$family" '$1==name {sub($1 " ","");print;exit}' "$root/selected.txt")
  test -n "$id"
  echo "Testing $description"
  bundle="$root/$family.xcresult"
  if [[ "${GITHUB_ACTIONS:-}" == true ]]; then
    xcrun simctl bootstatus "$id" -b > "$root/$family-boot.log" 2>&1 || {
      tail -25 "$root/$family-boot.log"
      return 1
    }
    tail -3 "$root/$family-boot.log"
  fi
  options=(-destination "platform=iOS Simulator,id=$id" -configuration Debug -parallel-testing-enabled NO
      -test-timeouts-enabled YES -default-test-execution-time-allowance 180 -resultBundlePath "$bundle")
  if ! xcodebuild "${project[@]}" "${options[@]}" test </dev/null 2>&1 | tee "$out/$family.log" | \
      awk '/error:|warning:|Test [Cc]ase|[Ee]xecuted [0-9]+ test| TEST |Testing failed|[Ff]ailure|[Tt]imed out/ { print; fflush() }'; then
    failures=1
  fi
  if [[ -d "$bundle" ]]; then
    xcrun xcresulttool get test-results summary --path "$bundle" > "$out/$family-summary.json" || failures=1
    xcrun xcresulttool export attachments --path "$bundle" --output-path "$out/$family-screens" || failures=1
    if [[ "$failures" == 0 ]]; then
      python3 - "$out/$family-summary.json" "$out/$family-screens/manifest.json" <<'PY'
import json,sys
summary,sections=[json.load(open(path)) for path in sys.argv[1:]]
if not (summary['result']=='Passed' and summary['passedTests']==summary['totalTestCount']>0):
    sys.exit("Test result missing, skipped, or failed")
shots={item['suggestedHumanReadableName'].split('_')[0] for group in sections for item in group['attachments']}
missing={'01-sign-in','02-employee','03-receipt','04-dashboard','05-inbox','06-deal',
         '07-quote','08-site','09-accessibility','10-activation','11-staff','12-landscape'}-shots
if missing:
    sys.exit("Missing walkthrough evidence: "+', '.join(sorted(missing)))
print("Passed",summary['passedTests'],"tests and recorded",len(shots),"attachments")
PY
    fi
  else
    failures=1
  fi
  if [[ ! -x "$derived/Build/Products/Debug-iphonesimulator/Lisheng.app/Lisheng" ]]; then
    tail -25 "$out/$family.log"
    exit 1
  fi
  if [[ "$family" == iPhone ]]; then
    ditto -c -k --keepParent "$derived/Build/Products/Debug-iphonesimulator/Lisheng.app" "$out/Lisheng-Simulator.zip"
  fi
  if [[ "${GITHUB_ACTIONS:-}" == true ]]; then
    xcrun simctl shutdown "$id" || true
  fi
  return "$failures"
}

case "$phase" in
  build) prepare ;;
  iPhone|iPad) test_family "$phase" ;;
  all)
    prepare
    failed=0
    bash Tools/verify-ios.sh "$root" iPhone || failed=1
    bash Tools/verify-ios.sh "$root" iPad || failed=1
    exit "$failed"
    ;;
esac
