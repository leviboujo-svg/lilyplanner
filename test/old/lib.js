// Shared by run.js and make.js: serves a planner and a set of old files the way the native shells do.
const fs = require('fs'), path = require('path'), http = require('http'), crypto = require('crypto'), zlib = require('zlib');
const ROOT = path.resolve(__dirname, '../..'), KEY = 'lily-planner-2027', FIX = path.join(__dirname, 'fixtures');
const WANT = /^(Local Storage\/leveldb|IndexedDB\/planner_lily[^/]*)\//;
const readProfile = dir => Object.fromEntries(fs.readdirSync(dir, { recursive: true, withFileTypes: true }).filter(e => e.isFile()).map(e => path.join(e.parentPath, e.name)).map(f => [path.relative(dir, f).replaceAll('\\', '/'), f]).filter(([n]) => WANT.test(n) && !/LO(CK|G|G.old)$/.test(n)).map(([n, f]) => [n, fs.readFileSync(f)]));
const writeProfile = (dir, files) => { for (const [n, b] of Object.entries(files)) { const f = path.join(dir, n); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, b); } };
const print = s => s.length + ' ' + crypto.createHash('sha256').update(s, 'utf16le').digest('hex'), prints = pics => Object.fromEntries(Object.entries(pics).sort().map(([k, v]) => [k, print(v)]));   // enough to compare a picture exactly
const saveFixture = (name, { files, plans, pics, past }) => { fs.mkdirSync(FIX, { recursive: true }); fs.writeFileSync(path.join(FIX, name + '.json.gz'), zlib.gzipSync(JSON.stringify({ plans, pics: prints(pics), past, files: Object.fromEntries(Object.entries(files).map(([n, b]) => [n, b.toString('base64')])) }), { level: 9 })); };
const loadFixture = name => { const f = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(FIX, name + '.json.gz')))); f.files = Object.fromEntries(Object.entries(f.files).map(([n, b]) => [n, Buffer.from(b, 'base64')])); return f; };
const TYPE = { html: 'text/html', js: 'text/javascript', json: 'application/json', woff2: 'font/woff2' };
// What a shell answers for a path: planner files, old/list.json and old/<listed file>. state.files is null when there was no old version.
function answer(state, p) {
  state.asked = (state.asked || 0) + p.startsWith('old/');
  if (p === 'old/list.json') return state.files && { type: TYPE.json, body: Buffer.from(JSON.stringify(Object.entries(state.files).map(([path, b]) => ({ path, size: b.length })))) };
  if (p.startsWith('old/')) { const b = state.files?.[p.slice(4)]; return b && { type: 'application/octet-stream', body: b }; }
  if (p === 'bare.html') return { type: TYPE.html, body: Buffer.from('<!doctype html><html><head><script src="old.js"></script></head><body><script>window.ran = true</script></body></html>') };
  let f = path.join(ROOT, 'planner', p); if (!f.startsWith(path.join(ROOT, 'planner') + path.sep) || !fs.existsSync(f)) return null;
  let body = fs.readFileSync(f); if (p === 'old.js') body = Buffer.from(state.http ? body.toString().replace("'planner:'", "'http:'") : body);
  if (p === 'index.html') { body = body.toString().replace(/<link rel="stylesheet" href="https:[^>]+>/, ''); if (!body.includes('old.js')) body = body.replace('</style></head>', () => '</style><script src="old.js"></script></head>'); body = Buffer.from(body); }
  return { type: TYPE[p.split('.').pop()] || 'application/octet-stream', body };
}
const serve = state => new Promise(ok => { state.http = true; const s = http.createServer((q, r) => { const a = answer(state, decodeURIComponent(new URL(q.url, 'http://x').pathname.slice(1))); r.writeHead(a ? 200 : 404, { 'Content-Type': a?.type || 'text/plain', 'Cache-Control': 'no-store' }); r.end(a ? a.body : 'Not found'); }).listen(0, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${s.address().port}/`, close: () => s.close() })); });
// Everything saved at this origin, read in the page.
const saved = page => page.evaluate(async KEY => {
  const plans = localStorage.getItem(KEY), pics = {}; if (!(await indexedDB.databases()).some(d => d.name === KEY)) return { plans, pics };
  const db = await new Promise((ok, no) => { const r = indexedDB.open(KEY); r.onsuccess = () => ok(r.result); r.onerror = no; }), s = db.transaction('pics').objectStore('pics');
  const all = f => new Promise((ok, no) => { const r = s[f](); r.onsuccess = () => ok(r.result); r.onerror = no; }), [k, v] = await Promise.all([all('getAllKeys'), all('getAll')]); db.close(); k.forEach((n, i) => { pics[n] = v[i]; }); return { plans, pics };
}, KEY);
module.exports = { ROOT, KEY, FIX, readProfile, writeProfile, saveFixture, loadFixture, print, prints, answer, serve, saved };
