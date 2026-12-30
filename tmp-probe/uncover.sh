# is he moving again after the window was covered and minimised?
T=$(mktemp -d); mkdir -p out/idle $T/d; echo 'await new Promise(r=>setTimeout(r,60000)); return 1' > $T/s.js
cat > $T/c.swift <<'S'
import AppKit
let a = NSApplication.shared; a.setActivationPolicy(.accessory)
let w = NSWindow(contentRect: NSScreen.main!.frame, styleMask: .borderless, backing: .buffered, defer: false); w.backgroundColor = .gray; w.isOpaque = true; w.level = .floating; w.orderFrontRegardless(); a.run()
S
swiftc -o $T/c $T/c.swift
LILY_OLD=/var/empty LILY_DATA=$T/d LILY_TEST=$T/s.js "apps/new.app/Contents/MacOS/Lily Planner" & sleep 14
three() { for i in 1 2 3; do screencapture -x out/idle/$1-$i.png; sleep .7; done; shasum out/idle/$1-*.png; }
three before; $T/c & c=$!; sleep 9; kill $c; sleep .3; three uncovered
m() { osascript -e "tell application \"System Events\" to set value of attribute \"AXMinimized\" of window 1 of process \"Lily Planner\" to $1"; }
m true; sleep 6; m false; sleep 1.5; three restored; wait
