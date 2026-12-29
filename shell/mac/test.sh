#!/bin/bash
# Installs Lily-Planner-Mac.pkg on this Mac and checks it. Only for a throwaway Mac such as a GitHub runner: it replaces the installed app.
# usage: shell/mac/test.sh <Lily-Planner-Mac.pkg> [newer.pkg] [electron.pkg]     Pictures and numbers land in out/test.
set -uo pipefail
[ -n "${CI:-}" ] || { echo "This installs over the real app. Set CI=1 if that is what you want."; exit 1; }
HERE=$(cd "$(dirname "$0")" && pwd); PKG=$1; NEW=${2:-$1}; ELECTRON=${3:-}
APP="/Applications/Lily Planner.app"; BIN="$APP/Contents/MacOS/Lily Planner"; REAL="$HOME/Library/Application Support/Lily Planner"
OUT="$PWD/out/test"; rm -rf "$OUT"; mkdir -p "$OUT"; T=$(mktemp -d); export LILY_OLD="$T/old"; D="$T/data"; bad=0
ok() { echo "ok    $1"; }; no() { echo "FAIL  $1"; bad=1; }; maybe() { local n=$1; shift; if "$@"; then ok "$n"; else echo "note  $n: not this time (needs keystrokes to land, so it does not count)"; fi; }; check() { local n=$1; shift; if "$@"; then ok "$n"; else no "$n"; fi; }
# Checksums and dates of every file, to prove nothing changed.
sum() { (cd "$1" && find . -type f -print0 | sort -z | xargs -0 shasum -a 256; find . -exec stat -f '%N %m %p' {} + | sort) | shasum -a 256; }
gone() { for _ in $(seq 40); do pgrep -x "Lily Planner" >/dev/null || return 0; sleep .25; done; return 1; }
quit() { pgrep -x "Lily Planner" >/dev/null || return 0; pkill -x "Lily Planner"; gone || { no "had to be forced to quit"; pkill -9 -x "Lily Planner"; }; sleep .5; }
# run <name> <script>: opens the app on the test folder, runs the script in the page and keeps the answer in $R
start() { printf '%s' "$2" > "$T/$1.js"; rm -f "$D/test.json" "$D/ready"; LILY_DATA="$D" LILY_TEST="$T/$1.js" "$BIN" >"$OUT/$1.log" 2>&1 & }
ready() { for _ in $(seq 120); do [ -e "$D/ready" ] && break; sleep .25; done; sleep "$1"; }
finish() { for _ in $(seq 160); do [ -s "$D/test.json" ] && break; sleep .25; done; R=$(cat "$D/test.json" 2>/dev/null || echo '"no answer"'); echo "      $1: $R"; cp "$D/test.png" "$OUT/$1.png" 2>/dev/null; gone || quit; }
run() { start "$1" "$2"; finish "$1"; }
is() { python3 -c 'import json,sys; r=json.loads(sys.argv[1]); sys.exit(0 if eval(sys.argv[2]) else 1)' "$R" "$1" 2>/dev/null; }
crashes() { sleep 5; for f in "$HOME"/Library/Logs/DiagnosticReports/*ily*lanner*.ips; do [ -e "$f" ] || return 1; cp "$f" "$OUT/"; python3 - "$f" <<'P'
import json, sys
j = json.loads(open(sys.argv[1]).read().split('\n', 1)[1]); im = j['usedImages']; print('      crash:', j.get('exception'), j.get('asi'), j.get('lastExceptionBacktrace') and 'exception')
for x in (j.get('lastExceptionBacktrace') or j['threads'][j['faultingThread']]['frames'])[:14]: print('       ', im[x['imageIndex']].get('name'), x.get('symbol'), x.get('imageOffset'))
P
return 0; done; }
mem() { ps -axo pid=,comm= | grep -E "$1" | awk '{print $1}' | while read -r p; do sudo perl -e "alarm 20; exec @ARGV" footprint -p "$p" 2>/dev/null | awk '/Footprint:/{for(i=1;i<=NF;i++)if($i=="Footprint:"){v=$(i+1);u=$(i+2);print (u=="KB"?v/1024:u=="GB"?v*1024:v)}}'; done | awk '{s+=$1;n++}END{printf "%.0f MB in %d processes\n",s,n}'; }
speed() { local a b; a=$(python3 -c 'import time;print(time.time())'); open -a "$APP"; "$T/hand" wait 30 >/dev/null; b=$(python3 -c 'import time;print(time.time())'); python3 -c "print('%.2f s' % ($b-$a))"; }

swiftc -o "$T/hand" "$HERE/test-hand.swift" || exit 1
sw_vers | tr '\n' ' '; echo

if [ -n "$ELECTRON" ]; then
  echo "== the Electron version, left running so the installer has to close it"
  sudo installer -pkg "$ELECTRON" -target / >/dev/null; env -u LILY_OLD open -a "$APP"; "$T/hand" wait 60; sleep 12; quit
  echo "      Electron opens in: $(speed)"; screencapture -x "$OUT/electron-first.png"; sleep 10; "$T/hand" drag 150 10 0 40; sleep 1; echo "      Electron window dragged to: $("$T/hand" where)"; echo "      Electron memory: $(mem 'Lily Planner')"; du -sm "$APP"; screencapture -x "$OUT/electron.png"
fi
echo "== install"
check "installer runs" sudo installer -pkg "$PKG" -target /
check "running copy was closed" gone
check "signature" codesign --verify --deep --strict "$APP"
check "nothing of Electron left" test ! -e "$APP/Contents/Frameworks"
check "arm64 only" test "$(lipo -archs "$BIN")" = arm64
check "needs macOS 13.3" test "$(plutil -extract LSMinimumSystemVersion raw "$APP/Contents/Info.plist")" = 13.3
check "receipt" pkgutil --pkg-info com.lilyplanner.app.pkg
codesign -dv "$APP" 2>&1 | grep -E 'Identifier|Signature'; ls -lh "$APP/Contents/Resources"

echo "== page, bridge and old files (made-up data)"
mkdir -p "$LILY_OLD/Local Storage/leveldb" "$LILY_OLD/IndexedDB/planner_lily_0.indexeddb.leveldb" "$LILY_OLD/IndexedDB/planner_lily_0.indexeddb.blob/1/00" "$LILY_OLD/IndexedDB/https_example_0.indexeddb.leveldb"
node "$HERE/../../test/old/check.js" write "$LILY_OLD"; echo a > "$LILY_OLD/IndexedDB/planner_lily_0.indexeddb.leveldb/LOG ä%.txt"
head -c 3000000 /dev/urandom > "$LILY_OLD/IndexedDB/planner_lily_0.indexeddb.blob/1/00/ff"; echo secret > "$LILY_OLD/Preferences"; echo secret > "$LILY_OLD/IndexedDB/https_example_0.indexeddb.leveldb/LOG"; echo secret > "$T/outside.txt"
echo '{"x":40,"y":60,"width":900,"height":600,"max":false}' > "$LILY_OLD/window.json"
before=$(sum "$LILY_OLD"); log=$(cd "$LILY_OLD" && ls "Local Storage/leveldb/"*.log | head -1); count=$(cd "$LILY_OLD" && find "Local Storage/leveldb" IndexedDB/planner_lily* -type f | wc -l | tr -d ' ')
run import 'const db = await new Promise((ok, no) => { const r = indexedDB.open("lily-planner-2027", 1); r.onsuccess = () => ok(r.result); r.onerror = no; }), s = db.transaction("pics").objectStore("pics"), all = q => new Promise(ok => { q.onsuccess = () => ok(q.result); }), [k, v] = await Promise.all([all(s.getAllKeys()), all(s.getAll())]); db.close();
return { plans: localStorage.getItem("lily-planner-2027"), pics: Object.fromEntries(k.map((x, i) => [x, v[i]])) };' | cut -c1-200
check "plans and pictures come over from the Electron version" node "$HERE/../../test/old/check.js" compare "$D/test.json"
run page '
const get = async u => { const r = await fetch(u); return [r.status, r.headers.get("content-type"), await r.arrayBuffer()]; }, hex = async b => [...new Uint8Array(await crypto.subtle.digest("SHA-256", b))].map(x => x.toString(16).padStart(2, "0")).join("");
const d = await claude.use("desktop"), dl = await claude.use("downloads"), list = await (await fetch("/old/list.json")).json(), old = {};
for (const f of list) { const r = await get("/old/" + f.path.split("/").map(encodeURIComponent).join("/")); old[f.path] = [r[0], f.size === r[2].byteLength, await hex(r[2])]; }
const block = {}; for (const u of ["/old/Preferences", "/old/window.json", "/old/", "/old/Local%20Storage/leveldb/", "/old/IndexedDB/https_example_0.indexeddb.leveldb/LOG", "/old/..%2foutside.txt", "/old/Local%20Storage%2fleveldb%2f..%2f..%2fPreferences", "/old/Local%20Storage/leveldb/..%2f..%2f..%2foutside.txt", "/..%2f..%2fInfo.plist", "/%2e%2e/%2e%2e/Info.plist", "/..%2fbridge.js", "/fonts", "/", "/nope.js", "/backup/plans.json", "/backup/..%2fwindow.json", "planner://other/index.html"]) block[u] = await get(u).then(r => r[0], () => "refused");
await document.fonts.ready; const ac = new AudioContext(); await Promise.race([ac.resume(), new Promise(r => setTimeout(r, 1500))]);
let nav = "stayed"; const w = open("http://example.invalid/"); location.href = "http://example.invalid/"; await new Promise(r => setTimeout(r, 800));
S.testMark = "one"; save(); await Pics.put("vtest", "data:image/png;base64,AAAA" + "B".repeat(400000));
return { url: location.href, title: document.title, mac: document.body.classList.contains("mac"), widgets: document.querySelectorAll("[data-w]").length, fonts: [...document.fonts].filter(f => f.status === "loaded").map(f => f.family), secure: isSecureContext, vis: document.visibilityState, size: [innerWidth, innerHeight],
  claude: Object.keys(claude), names: Object.getOwnPropertyNames(claude), nul: await claude.use("x"), dl: Object.keys(dl), d: Object.keys(d).sort(), sub: [Object.keys(d.app), Object.keys(d.app.dock), Object.keys(d.os), Object.keys(d.window), Object.keys(d.permissions), Object.keys(d.notification)], platform: await d.os.platform(), perm: await d.permissions.request(), badge: await d.app.dock.setBadge("3"), opt: String(await d.window.setOptions({})), icon: String(await d.app.dock.setIcon("x")),
  types: Object.fromEntries(await Promise.all(["index.html", "app.js", "fonts/anton-latin-400-normal.woff2"].map(async f => { const r = await get("/" + f); return [f, r[1]]; }))), old, block, audio: ac.state, popup: w === null, persist: await navigator.storage.persist(), persisted: await navigator.storage.persisted(), quota: (await navigator.storage.estimate()).quota };'
[ "$R" = '"no answer"' ] && { no "page answered"; crashes; LILY_DATA="$D" LILY_TEST="$T/page.js" sudo -E perl -e 'alarm 60; exec @ARGV' lldb -b -o 'breakpoint set -E objc' -o run -o bt -o 'po $x0' -o quit "$BIN" 2>&1 | tail -40; exit 1; }
check "page loaded" is 'r["url"]=="planner://lily/index.html" and r["title"].startswith("Lily Planner") and r["mac"] and r["widgets"]>3 and len(r["fonts"])>=2 and r["secure"]'
check "window.claude shape" is 'r["claude"]==["use"]==r["names"] and r["nul"] is None and r["dl"]==["save"] and r["d"]==["app","notification","os","permissions","window"] and r["sub"]==[["dock"],["setIcon","setBadge"],["platform"],["setOptions"],["request"],["show"]] and r["platform"]=="darwin" and r["perm"]=={"notifications":"granted"} and r["badge"] is True and r["opt"]==r["icon"]=="undefined"'
check "file types" is 'r["types"]=={"index.html":"text/html; charset=utf-8","app.js":"text/javascript; charset=utf-8","fonts/anton-latin-400-normal.woff2":"font/woff2"}'
check "old files listed: $count" is 'len(r["old"])=='$count' and all(v[0]==200 and v[1] for v in r["old"].values())'
for f in "$log" "IndexedDB/planner_lily_0.indexeddb.blob/1/00/ff" "IndexedDB/planner_lily_0.indexeddb.leveldb/LOG ä%.txt"; do h=$(shasum -a 256 < "$LILY_OLD/$f" | cut -c1-64); python3 -c 'import json,sys,unicodedata as u; r=json.loads(sys.argv[1]); sys.exit(0 if any(u.normalize("NFC",k)==u.normalize("NFC",sys.argv[2]) and v[2]==sys.argv[3] for k,v in r["old"].items()) else 1)' "$R" "$f" "$h" && ok "same bytes: $f" || no "same bytes: $f"; done
check "everything else blocked" is 'all(v in (404,"refused") for k,v in r["block"].items() if k!="/backup/plans.json")'
check "web pages stay out" is 'r["popup"]'
check "sound without a click" is 'r["audio"]=="running"'
check "first window comes from the old window.json" is 'r["size"]==[900,600]'
check "old folder untouched" test "$before" = "$(sum "$LILY_OLD")"

kept=$LILY_OLD; unset LILY_OLD; run alone 'return (await fetch("/old/list.json")).status;'; export LILY_OLD=$kept; check "a test folder alone never reaches the real old plans" is 'r==404'
echo "== saved plans"
ASK='const p = await Pics.get("vtest"); return { mark: S.testMark, pic: p?.length };'
run restart "$ASK"; check "survives a restart" is 'r=={"mark":"one","pic":400026}'
run quitfast 'S.testMark = "two"; save(); return 1;'; run quitfast2 "$ASK"; check "a change right before quitting is kept" is 'r["mark"]=="two"'
start term 'S.testMark = "three"; save(); await new Promise(() => { });'; ready 1; pkill -x "Lily Planner"; check "closes when the installer asks" gone; run term2 "$ASK"; check "nothing lost when the installer closes it" is 'r["mark"]=="three"'
check "installs the newer version" sudo installer -pkg "$NEW" -target /
echo "      now $(plutil -extract CFBundleShortVersionString raw "$APP/Contents/Info.plist")"
run reinstall "$ASK"; check "survives a new version" is 'r=={"mark":"three","pic":400026}'
find "$D" -type f | sed "s|$D/||" | head -40; ls "$D/Library/Application Support/com.lilyplanner.app/backup"
rm -rf "$D/Library/WebKit"; run cleared "$ASK"; check "comes back if WebKit clears it" is 'r=={"mark":"three","pic":400026}'
run cleared2 "$ASK"; check "and stays" is 'r=={"mark":"three","pic":400026}'
run halfway 'await Pics.del("vtest"); localStorage.setItem("lily-planner-2027-pics", 1); return 1;' >/dev/null; run halfway2 "$ASK"; check "an interrupted restore is finished" is 'r=={"mark":"three","pic":400026}'
check "old folder still untouched" test "$before" = "$(sum "$LILY_OLD")"

echo "== window and mouse"
start mouse 'window.L = []; for (const t of ["mousedown", "click"]) addEventListener(t, e => L.push([t, e.target.closest("button,h1,[id]")?.id || e.target.tagName, e.clientX, e.clientY]), true);
const b = [...document.querySelectorAll("#top button")].filter(x => x.offsetParent).map(x => { const r = x.getBoundingClientRect(); return [x.textContent.trim().slice(0, 12), Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)]; });
document.title = "x"; await fetch("/index.html"); localStorage.setItem("test-buttons", JSON.stringify(b)); let n = 0, worst = 0, last = performance.now(); setInterval(() => { const t = performance.now(); worst = Math.max(worst, t - last); last = t; n++; }, 100);
await new Promise(r => setTimeout(r, 24000)); return { L, b, h1: (r => [r.x, r.y, r.width, r.height])(document.querySelector("#top h1").getBoundingClientRect()), tick: [n, Math.round(worst)] };'
ready 1; p1=$("$T/hand" where); echo "      at $p1"; check "position comes back" test "$p1" = "40 60 900 600"
screencapture -x "$OUT/screen.png"
"$T/hand" drag 150 25 60 30; sleep 1; p2=$("$T/hand" where); check "title moves the window ($p2)" test "$p2" = "100 90 900 600"
"$T/hand" click 508 25; sleep 1
"$T/hand" double 150 25; sleep 2; p3=$("$T/hand" where); echo "      after a double click: $p3"; check "double click zooms" test "$p3" != "$p2"; "$T/hand" double 150 25; sleep 2
osascript -e 'tell application "System Events" to set visible of process "Lily Planner" to false' && echo "      hidden"; sleep 7
finish mouse; check "a button in the title bar still works" is 'any(e[0]=="click" and e[3]<50 for e in r["L"])'; check "timers keep going in the background" is 'r["tick"][0]>200 and r["tick"][1]<1500'
cat "$D/Library/Application Support/com.lilyplanner.app/window.json"; echo

echo "== panels, keys, copying, links and reminders"
key() { osascript -e "tell application \"System Events\" to $1" >/dev/null; sleep "${2:-1}"; }
mkdir -p "$D/Documents"; echo '{"made":"up"}' > "$T/pick.json"
# The save panel must also not stand in the way of the installer.
start sheet 'await (await claude.use("downloads")).save({ filename: "no.json", data: "x" });'; ready 3; pkill -x "Lily Planner"; check "closes with a save panel open" gone; quit
start panels 'const out = {}, d = await claude.use("downloads"), desk = await claude.use("desktop"), nap = ms => new Promise(r => setTimeout(r, ms));
out.save = await d.save({ filename: "../../test-save.json", data: "ä saved" }).then(v => String(v), e => "refused " + e.message);
out.cancel = await d.save({ filename: "no.json", data: "x" }).then(v => String(v), e => "refused " + e.message);
const box = document.createElement("div"); box.style.cssText = "position:fixed;inset:100px 0 0;z-index:9999;background:#fff"; box.innerHTML = "<label style=\"position:absolute;left:0;top:0;width:200px;height:100px\">file<input type=file accept=\".json,.txt\"></label><button style=\"position:absolute;left:300px;top:0;width:200px;height:100px\">copy</button><input id=tt style=\"position:absolute;left:600px;top:0;width:200px;height:100px\" value=typed>"; document.body.append(box);
box.querySelector("button").onclick = () => navigator.clipboard.writeText("copied text").then(() => out.copy = "ok", e => out.copy = String(e));
out.file = await new Promise(r => { box.querySelector("input").onchange = async e => r([e.target.files[0].name, (await e.target.files[0].text()).trim()]); setTimeout(() => r("none"), 25000); });
await nap(14000); out.typed = document.getElementById("tt").value; out.width = innerWidth;
await desk.app.dock.setBadge("3"); await desk.notification.show({ body: "Test reminder" }); await nap(9000); open("https://example.com/"); await nap(3000); return out;'
ready 3; screencapture -x "$OUT/save.png"; key "key code 36" 3; key "key code 53" 3
"$T/hand" click 100 150; sleep 3; key 'keystroke "g" using {command down, shift down}' 2; key "keystroke \"$T/pick.json\"" 2; key "key code 36" 2; screencapture -x "$OUT/pick.png"; key "key code 36" 2
"$T/hand" click 400 150; sleep 1; "$T/hand" click 700 150; key 'keystroke "a" using command down'; key 'keystroke "v" using command down'; key 'keystroke "=" using command down'
sleep 12; screencapture -x "$OUT/reminder.png"; finish panels; log show --last 2m --info --predicate 'subsystem == "com.apple.usernotifications" OR process == "usernoted" OR process == "NotificationCenter"' 2>/dev/null | grep -i lilyplanner > "$OUT/reminders.log"
maybe "saves into Documents under the plain name" is 'r["save"]=="undefined"'; maybe "saved text" grep -q "ä saved" "$D/Documents/test-save.json"
maybe "cancelling a save is refused" is 'r["cancel"]=="refused cancelled"'; maybe "file picker" is 'r["file"]==["pick.json","{\"made\":\"up\"}"]'
maybe "copying, then select all and paste" is 'r["copy"]=="ok" and r["typed"]=="copied text"'; maybe "zoom in" is '800<r["width"]<830'; maybe "web links open in the browser" pgrep -x Safari; pkill -x Safari

echo "== as she opens it, in its normal place"
unset LILY_OLD; [ -d "$REAL" ] && real=$(sum "$REAL")
for i in 1 2 3; do echo "      opens in: $(speed)"; screencapture -x "$OUT/first.png"; [ $i = 3 ] || { sleep 2; quit; }; done
sleep 10; echo "      memory: $(mem 'Lily Planner|WebKit.*(WebContent|GPU|Networking)')"; screencapture -x "$OUT/normal.png"
"$BIN" & sleep 3; check "only one copy runs" test "$(pgrep -x 'Lily Planner' | wc -l | tr -d ' ')" = 1
"$T/hand" click 27 26; check "the red button quits" gone
[ -d "$REAL" ] && check "real Electron folder untouched" test "$real" = "$(sum "$REAL")"
check "plans saved outside the app" test -n "$(find "$HOME/Library/WebKit/com.lilyplanner.app" -name 'localstorage.sqlite3')"
find "$HOME/Library/WebKit/com.lilyplanner.app" -type f | sed "s|$HOME/||"
crashes && no "it crashed"
rm -rf "$T"; [ $bad = 0 ] && echo "ALL PASSED" || echo "SOMETHING FAILED"; exit $bad
