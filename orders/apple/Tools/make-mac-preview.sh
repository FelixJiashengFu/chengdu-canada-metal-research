#!/bin/bash
# A local, offline SwiftUI preview. This never produces an iOS distribution package.
set -euo pipefail
cd "$(dirname "$0")/.."
root="$(mktemp -d -t LishengPreview)"
out="${1:-$root/立圣业务演示.app}"
if [[ "$out" != *.app || -e "$out" ]]; then
  echo '请指定新的 .app 路径，现有文件不会被替换。' >&2
  exit 1
fi
app="$root/LishengPreview.app"
sdk="${MACOSX_SDK:-$(xcrun --sdk macosx26.5 --show-sdk-path 2>/dev/null || xcrun --sdk macosx --show-sdk-path)}"
cache="${SWIFT_MODULE_CACHE:-$root/Modules}"
mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources" "$root/LS.iconset"
swiftc -swift-version 5 -sdk "$sdk" -module-cache-path "$cache" -target "$(uname -m)-apple-macos14.0" \
  -parse-as-library -whole-module-optimization -Onone -module-name LishengPreview \
  Lisheng/*.swift Lisheng/Core/*.swift Lisheng/Support/*.swift Lisheng/Features/*.swift \
  -o "$app/Contents/MacOS/Lisheng"
icon="Lisheng/Resources/Assets.xcassets/AppIcon.appiconset/AppIcon.png"
for size in 16 32 128 256 512; do
  sips -z "$size" "$size" "$icon" --out "$root/LS.iconset/icon_${size}x${size}.png" >/dev/null
  sips -z "$((size*2))" "$((size*2))" "$icon" --out "$root/LS.iconset/icon_${size}x${size}@2x.png" >/dev/null
done
iconutil -c icns "$root/LS.iconset" -o "$app/Contents/Resources/LS.icns"
cat > "$app/Contents/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleIdentifier</key><string>com.cdlishengmetal.work.preview</string>
<key>CFBundleExecutable</key><string>Lisheng</string>
<key>CFBundleDisplayName</key><string>立圣业务演示</string>
<key>CFBundleName</key><string>立圣业务演示</string>
<key>CFBundleIconFile</key><string>LS.icns</string>
<key>CFBundleDevelopmentRegion</key><string>zh-Hans</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>LSMinimumSystemVersion</key><string>14.0</string>
<key>CFBundleShortVersionString</key><string>1.0.0</string>
<key>CFBundleVersion</key><string>1</string>
<key>NSHighResolutionCapable</key><true/>
</dict></plist>
PLIST
plutil -lint "$app/Contents/Info.plist"
codesign --force --sign - --timestamp=none "$app"
codesign --verify --strict "$app"
ditto "$app" "$out"
echo "$out"
