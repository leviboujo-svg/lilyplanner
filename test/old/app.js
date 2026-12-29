// Opens the built Windows app on each saved old profile and compares what it brought over:  node test/old/app.js
const { spawn } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path'), { KEY, ROOT, writeProfile, readProfile, loadFixture, prints } = require('./lib');
const wait = ms => new Promise(r => setTimeout(r, ms)), PORT = 9377;
async function page(js) {
  const t = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find(x => x.type === 'page' && x.url.startsWith('planner:')), ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  const r = await new Promise(ok => { ws.onmessage = m => ok(JSON.parse(m.data)); ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: js, awaitPromise: true, returnByValue: true } })); }); ws.close();
  if (r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 400)); return r.result.result.value;
}
const READ = `(async()=>{const d=await new Promise((k,n)=>{const r=indexedDB.open('${KEY}',1);r.onupgradeneeded=()=>r.result.createObjectStore('pics');r.onsuccess=()=>k(r.result);r.onerror=n}),s=d.transaction('pics').objectStore('pics'),g=q=>new Promise(k=>q.onsuccess=()=>k(q.result)),[ks,vs]=await Promise.all([g(s.getAllKeys()),g(s.getAll())]);d.close();return{plans:localStorage['${KEY}'],pics:Object.fromEntries(ks.map((k,i)=>[k,vs[i]])),bear:!!document.querySelector('#board').children.length}})()`;
(async () => {
  let bad = 0;
  for (const name of ['latin', 'edited', 'killed', 'first']) {
    const T = fs.mkdtempSync(path.join(os.tmpdir(), 'lily-')), f = loadFixture(name); writeProfile(T + '/old', f.files); const before = JSON.stringify(prints(Object.fromEntries(Object.keys(f.files).map(n => [n, fs.readFileSync(path.join(T, 'old', n), 'latin1')]))));
    for (const round of ['import', 'restart']) {
      const app = spawn(path.join(ROOT, 'out/win/Lily Planner.exe'), { env: { ...process.env, LILY_DATA: T + '/new', LILY_OLD: T + '/old', WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: '--remote-debugging-port=' + PORT } });
      let got; for (let i = 0; i < 40 && !(got?.plans && got.bear); i++) { await wait(500); got = await page(READ).catch(() => got); }
      const was = JSON.parse(f.plans), now = JSON.parse(got?.plans || '{}'), changed = Object.keys(was).filter(k => JSON.stringify(was[k]) !== JSON.stringify(now[k])), same = JSON.stringify(prints(got?.pics || {})) === JSON.stringify(f.pics);
      console.log(name, round, '| pictures', Object.keys(f.pics).length, same ? 'exact' : 'DIFFERENT', '| changed by opening:', changed.join() || 'nothing'); if (!same || !got?.plans) bad = 1;
      for (const k of changed) console.log('   ', k, JSON.stringify(was[k])?.slice(0, 160), '->', JSON.stringify(now[k])?.slice(0, 160));
      await wait(1000); const gone = new Promise(r => app.on('exit', r)); spawn('taskkill', ['/PID', app.pid]); await Promise.race([gone, wait(8000)]); if (app.exitCode === null) { console.log('    did not close when asked'); bad = 1; app.kill(); } await wait(1000);
    }
    const after = JSON.stringify(prints(Object.fromEntries(Object.keys(f.files).map(n => [n, fs.readFileSync(path.join(T, 'old', n), 'latin1')])))); console.log(name, 'old folder', before === after ? 'untouched' : 'CHANGED'); if (before !== after) bad = 1;
  }
  console.log(bad ? 'FAILED' : 'ALL PASSED'); process.exit(bad);
})();
