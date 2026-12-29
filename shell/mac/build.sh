#!/bin/bash
# Builds out/mac/Lily Planner.app and out/Lily-Planner-Mac.pkg. Needs a Mac with Xcode's command line tools, and `node build.js app` first.
# usage: shell/mac/build.sh <version>
set -euo pipefail
V=${1:?version}; HERE=$(cd "$(dirname "$0")" && pwd); ROOT=$(cd "$HERE/../.." && pwd); cd "$ROOT"
[ -f app/planner/index.html ] || { echo "Run 'node build.js app' first"; exit 1; }
APP="out/mac/Lily Planner.app"; C="$APP/Contents"; T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
rm -rf out/mac out/Lily-Planner-Mac.pkg; mkdir -p "$C/MacOS" "$C/Resources"
swiftc -Osize -wmo -swift-version 5 -target arm64-apple-macos13.0 -Xlinker -dead_strip -o "$C/MacOS/Lily Planner" "$HERE/main.swift"
strip -x "$C/MacOS/Lily Planner"
sed "s/VERSION/$V/" "$HERE/Info.plist" > "$C/Info.plist"; plutil -lint -s "$C/Info.plist"
cp -R app/planner "$C/Resources/"; cp "$HERE/bridge.js" "$C/Resources/"
# icon/app.icns holds two sizes twice and a 1 MB picture that only a 512-point icon on a Retina screen would use.
iconutil -c iconset -o "$T/app.iconset" icon/app.icns; rm -f "$T"/app.iconset/icon_{256x256,512x512,512x512@2x}.png
iconutil -c icns -o "$C/Resources/app.icns" "$T/app.iconset"
xattr -cr "$APP"; codesign --force -s - "$APP"; codesign --verify --strict "$APP"

mkdir "$T/root"; cp -R "$APP" "$T/root/"
pkgbuild --analyze --root "$T/root" "$T/parts.plist" >/dev/null
for k in BundleIsRelocatable BundleIsVersionChecked; do plutil -replace "0.$k" -bool NO "$T/parts.plist"; done
pkgbuild --quiet --root "$T/root" --component-plist "$T/parts.plist" --scripts "$HERE/pkg/scripts" --identifier com.lilyplanner.app.pkg --version "$V" --install-location /Applications "$T/planner.pkg"
mkdir "$T/pages"; for p in welcome done; do sed "s/VERSION/$V/" "$HERE/pkg/$p.html" > "$T/pages/$p.html"; done
sed "s/VERSION/$V/" "$HERE/pkg/distribution.xml" > "$T/distribution.xml"
productbuild --quiet --distribution "$T/distribution.xml" --resources "$T/pages" --package-path "$T" out/Lily-Planner-Mac.pkg
du -sk "$APP" out/Lily-Planner-Mac.pkg; stat -f '%z %N' "$C/MacOS/Lily Planner" "$C/Resources/app.icns" out/Lily-Planner-Mac.pkg
