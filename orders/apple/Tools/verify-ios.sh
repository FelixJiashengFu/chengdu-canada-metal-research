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
plutil -extract CFBundleShortVersionString raw "$release/Info.plist" | tee -a "$out/versions.txt"
plutil -extract CFBundleVersion raw "$release/Info.plist" | tee -a "$out/versions.txt"
xcrun simctl list devices available -j > "$root/devices.json"
python3 - "$root/devices.json" > "$root/selected.txt" <<'PY'
import json,sys,re
devices=json.load(open(sys.argv[1]))["devices"]
def version(key):
    return tuple(map(int,re.findall(r'\d+',key.split("iOS-")[-1])))
runtimes=sorted((k for k in devices if ".iOS-" in k and version(k)>=(17,)),key=version,reverse=True)
for family, preferred in [("iPhone",["iPhone 17","iPhone 16","iPhone 15"]),("iPad",["iPad mini (A17 Pro)","iPad (A16)"])]:
    for runtime in runtimes:
        models = [m for m in devices[runtime] if m["name"].startswith(family) and m.get("isAvailable",True)]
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
    xcrun simctl bootstatus "$id" -b
  fi
  options=(-destination "platform=iOS Simulator,id=$id" -configuration Debug -parallel-testing-enabled NO
      -test-timeouts-enabled YES -default-test-execution-time-allowance 120 -resultBundlePath "$bundle")
  if ! xcodebuild "${project[@]}" "${options[@]}" test </dev/null 2>&1 | tee "$out/$family.log" | \
      grep -E '(error:|warning:|Test [Cc]ase|[Ee]xecuted [0-9]+ test| TEST |Testing failed|[Ff]ailure|[Tt]imed out)'; then
    failures=1
  fi
  if [[ -d "$bundle" ]]; then
    xcrun xcresulttool get test-results summary --path "$bundle" > "$out/$family-summary.json" || failures=1
    xcrun xcresulttool export attachments --path "$bundle" --output-path "$out/$family-screens" || failures=1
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
    test_family iPhone
    test_family iPad
    ;;
esac
