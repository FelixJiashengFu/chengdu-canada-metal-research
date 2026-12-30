#!/usr/bin/env bash
# Installs the optimised app on the running emulator and walks through it against the demo system.
# Needs adb, openssl and Node.js, `npm ci && npm run build` in orders/, and the packages built with
#   gradle assembleDirectTrial assembleDirectDebug assembleDirectDebugAndroidTest -Plisheng.server=https://localhost:8799
set -euo pipefail
cd "$(dirname "$0")/../.."
packages="$PWD/app/android/app/build/outputs/apk"
# Certificates and the demo login code stay in a temporary folder. Only `out` is kept as a result.
work="$(mktemp -d)"; out="$PWD/app/android/build/phone"; mkdir -p "$out"

openssl req -x509 -newkey rsa:2048 -nodes -days 2 -subj "/CN=Lisheng test authority" -keyout "$work/ca.key" -out "$work/ca.pem" -addext basicConstraints=critical,CA:TRUE 2>/dev/null
openssl req -newkey rsa:2048 -nodes -subj "/CN=localhost" -keyout "$work/key.pem" -out "$work/request.pem" 2>/dev/null
openssl x509 -req -in "$work/request.pem" -CA "$work/ca.pem" -CAkey "$work/ca.key" -CAcreateserial -days 2 -out "$work/cert.pem" \
  -extfile <(printf 'subjectAltName=DNS:localhost\nextendedKeyUsage=serverAuth') 2>/dev/null

# Just after booting, the emulator can still close the first connections, and switching to root restarts them.
for _ in $(seq 30); do
  [ "$(adb shell id -u 2>/dev/null | tr -d '\r')" = 0 ] && break
  adb root || true; sleep 2; adb wait-for-device
done
store=/data/misc/user/0/cacerts-added; name="$(openssl x509 -subject_hash_old -noout -in "$work/ca.pem").0"
adb shell mkdir -p $store /sdcard/shots
adb push "$work/ca.pem" $store/$name
adb shell "chown -R system:system $store; chmod 755 $store; chmod 644 $store/$name; restorecon -R $store"
adb reverse tcp:8799 tcp:8799
for scale in window_animation_scale transition_animation_scale animator_duration_scale; do adb shell settings put global $scale 0; done
adb shell dumpsys webviewupdate | grep -i 'current webview' || true

node app/tests/server.mjs "$work" & server=$!
finish() { kill $server 2>/dev/null || true; adb logcat -d > "$out/logcat.txt"; adb pull /sdcard/shots "$out/" >/dev/null 2>&1 || true; }
trap finish EXIT
for _ in $(seq 60); do [ -f "$work/ready" ] && break; sleep 1; done
read -r code ticket < "$work/ready" || true

for apk in "$packages"/direct/trial/*.apk "$packages"/direct/debug/*.apk "$packages"/androidTest/direct/debug/*.apk; do adb install -r "$apk"; done
adb logcat -c
adb shell am instrument -w -r -e code "$code" -e ticket "$ticket" -e pin 1357 com.cdlishengmetal.app.dev.test/androidx.test.runner.AndroidJUnitRunner | tee "$out/result.txt"
grep -q '^OK (' "$out/result.txt"
