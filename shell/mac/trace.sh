#!/bin/bash
sudo installer -pkg out/Lily-Planner-Mac.pkg -target / >/dev/null; echo 'return 1' > /tmp/t.js
for i in 1 2 3 4; do [ $i -gt 2 ] && export ALPHA=1; echo "== run $i ${ALPHA:-}"; LILY_DATA=/tmp/d LILY_OLD=/tmp/none LILY_TEST=/tmp/t.js "/Applications/Lily Planner.app/Contents/MacOS/Lily Planner" 2>&1 | grep '^T' | awk 'NR==1{t=$2}{ $2=$2-t; print }'; sleep 1; done; exit 0
