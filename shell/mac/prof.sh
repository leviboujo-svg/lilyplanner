#!/bin/bash
cat > /tmp/t.js <<'J'
const n = performance.getEntriesByType("navigation")[0], out = { dcl: n.domContentLoadedEventEnd, load: n.loadEventEnd, ua: navigator.userAgent.slice(-40), dpr: devicePixelRatio, active: document.activeElement.tagName };
const time = (k, f) => { const t = performance.now(); f(); void document.body.offsetHeight; out[k] = Math.round(performance.now() - t); };
time("lamps", () => lamps()); time("show", () => show("today")); time("blob", () => blob()); time("headline", () => headline()); time("mend", () => read());
for (const id of [...document.querySelectorAll("[data-w]")].map(e => e.dataset.w)) time("draw " + id, () => draw(id));
let t = performance.now(); await paint(); out.paint = Math.round(performance.now() - t);
time("tab study", () => show("study")); time("tab month", () => show("month")); time("tab goals", () => show("goals")); time("tab today", () => show("today")); 
const m = {}; for (const [o, k] of [[CanvasRenderingContext2D.prototype, "getImageData"], [CanvasRenderingContext2D.prototype, "drawImage"], [CanvasRenderingContext2D.prototype, "fill"], [CanvasRenderingContext2D.prototype, "stroke"], [HTMLCanvasElement.prototype, "toDataURL"], [Element.prototype, "getBoundingClientRect"], [window, "getComputedStyle"], [Element.prototype, "animate"]]) { const f = o[k]; m[k] = [0, 0]; o[k] = function (...a) { const t = performance.now(); try { return f.apply(this, a); } finally { m[k][0]++; m[k][1] += performance.now() - t; } }; }
for (const k of ["scrollHeight", "scrollWidth", "clientHeight", "clientWidth"]) { const d = Object.getOwnPropertyDescriptor(Element.prototype, k); m[k] = [0, 0]; Object.defineProperty(Element.prototype, k, { get() { const t = performance.now(), v = d.get.call(this); m[k][0]++; m[k][1] += performance.now() - t; return v; } }); }
for (const k of ["offsetHeight", "offsetWidth", "offsetTop"]) { const d = Object.getOwnPropertyDescriptor(HTMLElement.prototype, k); m[k] = [0, 0]; Object.defineProperty(HTMLElement.prototype, k, { get() { const t = performance.now(), v = d.get.call(this); m[k][0]++; m[k][1] += performance.now() - t; return v; } }); }
time("again lamps", () => lamps()); time("again show", () => show("today")); await paint(); out.calls = m;
return out;
J
APP="/Applications/Lily Planner.app"
sudo installer -pkg electron.pkg -target / >/dev/null
"$APP/Contents/MacOS/Lily Planner" --remote-debugging-port=9333 >/dev/null 2>&1 & sleep 12
cat > /tmp/c.mjs <<'J'
import fs from 'node:fs'; const p = (await (await fetch('http://127.0.0.1:9333/json')).json()).find(x => x.type === 'page'); const w = new WebSocket(p.webSocketDebuggerUrl); await new Promise(r => w.onopen = r);
w.onmessage = e => { console.log('electron', JSON.stringify(JSON.parse(e.data).result?.result?.value ?? JSON.parse(e.data))); process.exit(); };
w.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: '(async()=>{' + fs.readFileSync('/tmp/t.js', 'utf8') + '})()', awaitPromise: true, returnByValue: true } })); setTimeout(() => process.exit(1), 60000);
J
echo "== profile"; node /tmp/c.mjs; pkill -x "Lily Planner"; sleep 2
sudo installer -pkg out/Lily-Planner-Mac.pkg -target / >/dev/null
for i in 1 2; do LILY_DATA=/tmp/d LILY_OLD=/tmp/none LILY_TEST=/tmp/t.js "$APP/Contents/MacOS/Lily Planner"; echo "webkit $(cat /tmp/d/test.json)"; done
system_profiler SPDisplaysDataType | head -20; sysctl -n machdep.cpu.brand_string hw.ncpu; exit 0
