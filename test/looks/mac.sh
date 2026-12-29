#!/bin/bash
# Photographs the last Electron version and this one on the same Mac, for compare.mjs. Only for a throwaway Mac such as a GitHub runner.
# usage: test/looks/mac.sh <checkout of v1.0.2 after npm ci> <output folder>     after `node build.js` and `npm i --no-save playwright`
set -euo pipefail
OLD=$(cd "$1" && pwd); mkdir -p "$2"; OUT=$(cd "$2" && pwd); HERE=$(cd "$(dirname "$0")" && pwd); cd "$HERE/../.."; T=$(mktemp -d); APP="$T/Lily Planner.app"
cp -R "out/mac/Lily Planner.app" "$APP"; cp "$HERE/drive.swift" "$T/"
sed 's/didFinish _: WKNavigation!) { test() }/didFinish _: WKNavigation!) { drive() }/' shell/mac/main.swift > "$T/main.swift"; grep -q '{ drive() }' "$T/main.swift"
swiftc -swift-version 5 -target arm64-apple-macos13.0 -o "$APP/Contents/MacOS/Lily Planner" "$T/main.swift" "$T/drive.swift"; codesign --force -s - "$APP"
(cd "$OLD" && node build.js app && npx electron --version)
bad=0
node "$HERE/shoot.mjs" "$OLD/app/planner" "$OUT/old" electron 2>&1 | tee "$OUT/old.log" || bad=1
node "$HERE/shoot.mjs" "$APP/Contents/Resources/planner" "$OUT/new" app 2>&1 | tee "$OUT/new.log" || bad=1
exit $bad
