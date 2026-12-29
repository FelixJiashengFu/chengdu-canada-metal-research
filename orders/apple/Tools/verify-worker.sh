#!/bin/bash
# Run only against the project's throwaway Miniflare test harness.
set -euo pipefail
cd "$(dirname "$0")/.."
here="$PWD"
bin="$(mktemp -d -t LishengCheck)"
sdk="${MACOSX_SDK:-$(xcrun --sdk macosx26.5 --show-sdk-path 2>/dev/null || xcrun --sdk macosx --show-sdk-path)}"
compile=(swiftc -swift-version 5 -sdk "$sdk" -target "$(uname -m)-apple-macos14.0" -DLOCAL_CHECKS -module-name Lisheng
    -parse-as-library -whole-module-optimization -Onone)
if [[ -n "${SWIFT_MODULE_CACHE:-}" ]]; then compile+=(-module-cache-path "$SWIFT_MODULE_CACHE"); fi
node Tools/catalog.mjs --check
"${compile[@]}" Lisheng/Core/Contracts.swift Lisheng/Features/QuoteMoney.swift \
    Tools/MoneyCheck.swift -o "$bin/MoneyCheck"
node Tools/money-vectors.mjs | "$bin/MoneyCheck"
if [[ ! -d ../node_modules/miniflare ]]; then
  echo '请先在完整仓库的 orders 目录运行 npm ci。' >&2
  exit 1
fi
(cd .. && npm run build)
sources=(Lisheng/Core/*.swift Lisheng/Support/*.swift Lisheng/Features/*.swift)
"${compile[@]}" "${sources[@]}" Tools/ContractCheck.swift -o "$bin/ContractCheck"
"${compile[@]}" "${sources[@]}" Tools/RoundTrip.swift -o "$bin/RoundTrip"
cd "$here/.."
node apple/Tools/contracts.mjs | "$bin/ContractCheck"
"$bin/RoundTrip"
