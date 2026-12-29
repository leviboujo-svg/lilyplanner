// Runs old.js in Node with just enough of a browser, so thousands of damaged profiles can be tried in seconds.
const vm = require('vm'), fs = require('fs'), path = require('path'), { ROOT, KEY, answer } = require('./lib');
const code = new vm.Script(fs.readFileSync(path.join(ROOT, 'planner/old.js'), 'utf8'));
// goOn presses the second button when old.js asks.
module.exports = (files, goOn) => new Promise(done => {
  const local = {}, session = {}, pics = {}, state = { files }; let shown = '', wrote = false, buttons = [];
  const store = o => ({ getItem: k => k in o ? o[k] : null, setItem: (k, v) => { o[k] = String(v); } }), end = how => goOn && how === 'asked' ? buttons[1].onclick() : done({ how, shown, buttons, plans: local[KEY] ?? null, pics, marker: local[KEY + '-old'] });
  const el = () => ({ style: {}, append(...b) { buttons.push(...b.filter(x => x.textContent)); }, setAttribute() { }, querySelector: () => ({ focus: () => end('asked') }), set innerHTML(h) { shown = h; } });
  const ask = u => answer(state, decodeURIComponent(u)); let begin;
  code.runInNewContext({ console: { warn() { } }, setTimeout, clearTimeout, Uint8Array, Uint16Array, Uint32Array, ArrayBuffer, localStorage: store(local), sessionStorage: store(session), encodeURIComponent, addEventListener: (_, f) => { begin = f; },
    location: { protocol: 'planner:', reload: () => end(session[KEY + '-skip'] ? 'empty' : 'imported') }, document: { write() { wrote = true; }, getElementById: () => null, createElement: el, body: { append() { } } },
    XMLHttpRequest: class { open(_, u) { this.u = u; } send() { this.status = ask(this.u) ? 200 : 404; } }, fetch: async u => { const a = ask(u); return { ok: !!a, status: a ? 200 : 404, json: async () => JSON.parse(a.body), arrayBuffer: async () => Uint8Array.from(a.body).buffer }; },
    indexedDB: { open() { const r = {}; setImmediate(() => { r.result = { createObjectStore() { }, close() { }, transaction() { const t = { objectStore: () => ({ put: (v, k) => { pics[k] = v; } }) }; setImmediate(() => t.oncomplete()); return t; } }; r.onsuccess(); }); return r; } } });
  if (wrote) begin(); else end('nothing old');
});
