#!/bin/bash
# Measures the processor time the open planner uses while nobody touches it, on a Mac. It opens the app on made-up data, never real plans, and closes it again.
# usage: ROUNDS=3 SECS=30 shell/mac/idle.sh "all nobear nolights neither covered minimised" <Lily Planner.app> [other Lily Planner.app ...]
#   With more than one app they take turns, so before and after are measured under the same conditions. Other scenes: put a page script in a file and give its name.
#   SAMPLE=1 also saves what the page was busy with, and SHOTS=1 a picture of the screen, in out/idle. COVER=1 covers the window in every scene.
# Each line: percent of one processor for the app, page, graphics and WindowServer, then frames and 0.1 s timers per second, counted afterwards (0 frames: nothing is drawn).
set -uo pipefail
SCENES=$1; shift; ROUNDS=${ROUNDS:-3}; SECS=${SECS:-30}; T=$(mktemp -d); trap 'rm -rf "$T"' EXIT; OUT="$PWD/out/idle"; mkdir -p "$OUT"; : > "$OUT/all.txt"
cat > "$T/cover.swift" <<'S'
import AppKit
let a = NSApplication.shared; a.setActivationPolicy(.accessory)
let w = NSWindow(contentRect: NSScreen.main!.frame, styleMask: .borderless, backing: .buffered, defer: false); w.backgroundColor = .gray; w.isOpaque = true; w.level = .floating; w.orderFrontRegardless(); a.run()
S
case " $SCENES ${COVER:+covered }" in *" covered "*) swiftc -o "$T/cover" "$T/cover.swift" || exit 1;; esac
used() { ps -axo time=,pid=,comm= | awk -v p="$1" -v o="${2:-}" '$0 ~ p && (o=="" || index(o, " " $2 " ")) { n=split($1,t,":"); s=0; for(i=1;i<=n;i++) s=s*60+t[i]; all+=s } END { printf "%.2f", all }'; }
now() { python3 -c 'import time; print(time.time())'; }
measure() {   # <scene> <app> <name>
  local d="$T/data" js cover= a b t0 t1; rm -rf "$d"; mkdir -p "$d/Library/Application Support/com.lilyplanner.app"
  echo '{"x":0,"y":30,"width":1204,"height":678,"max":false}' > "$d/Library/Application Support/com.lilyplanner.app/window.json"
  case $1 in all|covered|minimised) js=;; nobear) js='S.look.bear=false;';; nolights) js='S.look.lights="off";';; neither) js='S.look.bear=false;S.look.lights="off";';; *) js=$(cat "$1");; esac
  # The same chances every time, so every run gets the same bear.
  { echo 'let seed=42; Math.random=()=>(seed=seed*16807%2147483647)/2147483647; Bear.set(false);'; echo "$js"; echo "lamps(); const nap=ms=>new Promise(r=>setTimeout(r,ms)); await nap(($SECS+17)*1000); let f=0,k=0; const t=performance.now(); (function go(){f++;requestAnimationFrame(go)})(); const i=setInterval(()=>k++,100); await nap(3000); const s=(performance.now()-t)/1000; return [Math.round(f/s),Math.round(k/s),document.visibilityState];"; } > "$T/s.js"
  LILY_OLD=/var/empty LILY_DATA="$d" LILY_TEST="$T/s.js" "$2/Contents/MacOS/Lily Planner" >"$OUT/app.log" 2>&1 & local app=$!
  for _ in $(seq 120); do [ -e "$d/ready" ] && break; sleep .25; done; sleep 4
  case ${COVER:+covered}$1 in covered*) "$T/cover" & cover=$!;; minimised) osascript -e 'tell application "System Events" to set value of attribute "AXMinimized" of window 1 of process "Lily Planner" to true' >/dev/null || echo "could not minimise";; esac
  sleep 9; local P='Lily Planner$' W='WebKit.WebContent' G='WebKit.GPU' S='WindowServer$'
  t0=$(now); a="$(used "$P") $(used $W) $(used $G) $(used "$S")"; [ -n "${SAMPLE:-}" ] && sample com.apple.WebKit.WebContent 8 -file "$OUT/$(basename "$1")-$3-page.txt" >/dev/null 2>&1
  [ -n "${SHOTS:-}" ] && screencapture -x "$OUT/$(basename "$1")-$3.png"
  sleep $((SECS - ${SAMPLE:+9 -} 0)); b="$(used "$P") $(used $W) $(used $G) $(used "$S")"; t1=$(now)
  for _ in $(seq 60); do [ -s "$d/test.json" ] && break; sleep .5; done; [ -n "$cover" ] && kill $cover; wait $app 2>/dev/null
  echo "$a $b $t0 $t1 $(tr -d '"[] ' < "$d/test.json" | tr , ' ')" | awk -v s="$(basename "$1")" -v n="$3" '{ d=($10-$9)/100; printf "%-14s %-8s app %5.1f  page %5.1f  graphics %5.1f  = %6.1f   WindowServer %5.1f   frames %s timers %s %s\n", s, n, ($5-$1)/d, ($6-$2)/d, ($7-$3)/d, ($5+$6+$7-$1-$2-$3)/d, ($8-$4)/d, $11, $12, $13 }' | tee -a "$OUT/all.txt"
}
for r in $(seq "$ROUNDS"); do for s in $SCENES; do for i in $(seq $#); do [ $((r % 2)) = 1 ] && n=$i || n=$(($# + 1 - i)); measure "$s" "${!n}" "app$n"; done; done; done
echo "== middle (least to most) of $ROUNDS rounds: planner, WindowServer"
awk '{ k=$1" "$2; if(!(k in c)) o[++m]=k; i=++c[k]; for(j=1;j<=NF;j++){ if($j=="=") a[k,i]=$(j+1); if($j=="WindowServer") b[k,i]=$(j+1) } }
function mid(v,k,n,  x,i,j,t){ for(i=1;i<=n;i++)x[i]=v[k,i]+0; for(i=1;i<=n;i++)for(j=i+1;j<=n;j++)if(x[j]<x[i]){t=x[i];x[i]=x[j];x[j]=t} return sprintf("%6.1f (%.1f to %.1f)", x[int((n+1)/2)], x[1], x[n]) }
END { for(i=1;i<=m;i++){ split(o[i],z," "); printf "%-14s %-6s %-26s %s\n", z[1], z[2], mid(a,o[i],c[o[i]]), mid(b,o[i],c[o[i]]) } }' "$OUT/all.txt"
