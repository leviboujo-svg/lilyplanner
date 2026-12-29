// Brings plans and pictures over from the Electron version, once. Runs before the page body, and only when nothing is saved here yet.
// The shell serves the old files read-only at old/. They are Chromium's own (LevelDB), which Safari's engine cannot open, so they are decoded here.
(() => {
  const KEY = 'lily-planner-2027', SKIP = KEY + '-skip';
  if (location.protocol !== 'planner:' || localStorage.getItem(KEY) !== null || sessionStorage.getItem(SKIP)) return;
  try { const x = new XMLHttpRequest(); x.open('GET', 'old/list.json', false); x.send(); if (x.status === 404) return; } catch { }   // no old version here: carry on without a pause
  document.write('<plaintext style="display:none">');     // the rest of the page becomes hidden text, so no script can start an empty planner

  /* ---- bytes ---- */
  const fail = m => { throw new Error(m); };
  const u32 = (b, i) => (b[i] | b[i + 1] << 8 | b[i + 2] << 16 | b[i + 3] << 24) >>> 0;
  const text = (b, wide) => { const a = wide ? new Uint16Array(b.slice().buffer) : b; let s = ''; for (let i = 0; i < a.length; i += 8192) s += String.fromCharCode.apply(null, a.subarray(i, i + 8192)); return s; };   // TextDecoder would change some characters
  const reader = (b, i = 0) => ({
    more: () => i < b.length, rest: () => b.subarray(i), byte: () => i < b.length ? b[i++] : fail('ends early'),
    int() { let n = 0, m = 1, c; do { c = this.byte(); n += (c & 127) * m; m *= 128; } while (c > 127); return n; },
    take(n = this.int()) { return i + n > b.length ? fail('ends early') : b.subarray(i, i += n); }
  });
  const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 8; k--;) n = n & 1 ? n >>> 1 ^ 0x82f63b78 : n >>> 1; return n; });
  const crc = b => { let c = -1; for (let i = 0; i < b.length; i++) c = TABLE[(c ^ b[i]) & 255] ^ c >>> 8; c = ~c; return ((c >>> 15 | c << 17) + 0xa282ead8) >>> 0; };
  function unsnap(b) {
    const r = reader(b), out = new Uint8Array(r.int()); let o = 0;
    while (r.more()) {
      const t = r.byte(), kind = t & 3; let n = (t >> 2) + 1, back;
      if (!kind) { if (n > 60) { const k = n - 60; n = 1; for (let j = 0; j < k; j++) n += r.byte() * 2 ** (8 * j); } out.set(r.take(n), o); o += n; continue; }
      if (kind === 1) { n = (t >> 2 & 7) + 4; back = (t >> 5) * 256 + r.byte(); } else { back = r.byte() + r.byte() * 256; if (kind === 3) back += r.byte() * 65536 + r.byte() * 16777216; }
      if (!back || back > o || o + n > out.length) fail('bad compression'); for (; n--; o++) out[o] = out[o - back];
    }
    return o === out.length ? out : fail('bad compression');
  }

  /* ---- LevelDB: `bad` is set by anything that might hide newer plans, even a last write that never finished ---- */
  function* records(b, s) {
    let parts = null, p = 0;
    while (p + 7 <= b.length) {
      const left = 32768 - p % 32768, n = b[p + 4] | b[p + 5] << 8, kind = b[p + 6], end = p + 7 + n;
      if (left < 7) { p += left; continue; }
      if (!kind || n + 7 > left || end > b.length || crc(b.subarray(p + 6, end)) !== u32(b, p)) { s.bad = true; parts = null; p += left; continue; }
      if (kind < 3) { if (parts) s.bad = true; parts = []; }
      if (parts) parts.push(b.subarray(p + 7, end)); else s.bad = true;
      p = end;
      if (parts && (kind === 1 || kind === 4)) { const all = new Uint8Array(parts.reduce((t, x) => t + x.length, 0)); let o = 0; for (const x of parts) { all.set(x, o); o += x.length; } parts = null; yield all; }
    }
    if (parts || p < b.length) s.bad = true;
  }
  function block(b, at) {
    const h = reader(at), i = h.int(), n = h.int(); if (i + n + 5 > b.length || crc(b.subarray(i, i + n + 1)) !== u32(b, i + n + 1)) fail('damaged block');
    const d = b[i + n] === 1 ? unsnap(b.subarray(i, i + n)) : b[i + n] ? fail('unknown compression') : b.subarray(i, i + n);
    const r = reader(d.subarray(0, d.length - 4 - 4 * u32(d, d.length - 4))), out = []; let key = new Uint8Array(0);
    while (r.more()) { const same = r.int(), more = r.int(), len = r.int(), k = new Uint8Array(same + more); k.set(key.subarray(0, same)); k.set(r.take(more), same); key = k; out.push([k, r.take(len)]); }
    return out;
  }
  async function database(files, dir) {
    const s = { map: new Map(), bad: false }, mine = files.filter(f => f.path.startsWith(dir + '/')), read = n => load(mine.find(f => f.path === `${dir}/${n}`));
    const keep = (key, seq, val) => { const k = text(key), was = s.map.get(k); if (!was || seq >= was.seq) s.map.set(k, { seq, val }); };
    let live = new Set(), from = -1, logs = 0;
    try {
      for (const rec of records(await read(text(await read('CURRENT')).trim()), s)) for (const r = reader(rec); r.more();) {
        const tag = r.int(); if (tag === 1) r.take(); else if (tag === 2) from = r.int(); else if (tag === 5) { r.int(); r.take(); } else if (tag === 6) { r.int(); live.delete(r.int()); }
        else if (tag === 7) { r.int(); live.add(r.int()); r.int(); r.take(); r.take(); } else if (tag === 3 || tag === 4 || tag === 9) r.int(); else fail('unknown list entry');
      }
      if (s.bad || from < 0) fail('damaged list');
    } catch { s.bad = true; live = null; }                // without the list of files in use, look at all of them
    await Promise.all(mine.map(async f => {
      const m = f.path.match(/(\d+)\.(log|ldb|sst)$/); if (!m) return; const log = m[2] === 'log'; if (live && (log ? +m[1] < from : !live.delete(+m[1]))) return;
      logs += log;
      try {
        const b = await load(f);
        if (log) for (const rec of records(b, s)) { const r = reader(rec), h = r.take(12); let seq = u32(h, 0) + u32(h, 4) * 2 ** 32; while (r.more()) { const put = r.byte(), k = r.take(); keep(k, seq++, put ? r.take() : null); } }
        else {
          if (b.length < 48 || u32(b, b.length - 8) !== 0x8b80fb57 || u32(b, b.length - 4) !== 0xdb477524) fail('damaged table');
          const foot = reader(b.subarray(-48)); foot.int(); foot.int();
          for (const [, at] of block(b, foot.rest())) try { for (const [k, v] of block(b, at)) { const e = k.length - 8; keep(k.subarray(0, e), (u32(k, e) >>> 8) + u32(k, e + 4) * 2 ** 24, k[e] ? v : null); } } catch { s.bad = true; }
        }
      } catch { s.bad = true; }
    }));
    if (live?.size || !logs) s.bad = true;                // a file in use is missing
    return s;
  }

  /* ---- Chromium's IndexedDB on top of LevelDB ---- */
  const wide = s => String.fromCharCode(s.length) + [...s].map(c => '\0' + c).join('');
  function rollBack({ map }) {                            // a change cut off half way is undone, as Chromium does when it next opens
    for (const [k, { val }] of [...map]) if (k.startsWith('\0\0\0\0\x32\x01') && val?.[0] === 10) for (const u of [...map.keys()].filter(x => x.startsWith(`\0\0\0\0\x32\x02${k.slice(6)}\0`)).sort()) {
      const v = map.get(u).val; if (!v) continue; const r = reader(v), kind = r.byte(), t = reader(r.take()), f = {}; if (kind > 18) continue; while (t.more()) f[t.byte()] = t.take();
      map.set(text(f[10]), { val: kind === 10 ? f[18] || new Uint8Array(0) : null });
    }
  }
  async function pictures(files, dir, out) {
    const s = await database(files, dir), { map } = s; rollBack(s);
    for (const [k, { val }] of map) if (val && k.startsWith('\0\0\0\0\xc9') && k.endsWith(wide(KEY))) {
      const db = val[0], id = `\0${String.fromCharCode(db)}`, store = map.get(`${id}\0\0\xc8${wide('pics')}`)?.val; if (!store) continue;
      const at = id + String.fromCharCode(store[0]);
      for (const [q, e] of map) if (e.val && q.startsWith(at + '\x01\x01')) try {
        const v = reader(e.val); v.int(); let b = v.rest();
        if (b[0] === 255 && b[1] === 17 && b[2] === 1) {  // kept in a file of its own
          const size = reader(b.subarray(3)).int(), r = reader(map.get(at + '\x03' + q.slice(4)).val); r.byte(); const n = r.int(), hex = n.toString(16);
          const name = `${dir.replace(/leveldb$/, 'blob')}/${db.toString(16)}/${(n >> 8 & 255).toString(16).padStart(2, '0')}/${hex}`; b = await load(files.find(f => f.path === name)); if (b.length !== size) fail('wrong size');
        }
        if (b[0] === 255 && b[1] === 17 && b[2] === 2) b = unsnap(b.subarray(3));
        const r = reader(b); let t; while ((t = r.byte()) === 255 || t === 254 || !t) if (t) r.take(t === 255 ? 1 : 12);
        if (t !== 34 && t !== 99) fail('not a picture');
        const url = text(r.take(), t === 99); if (!/^data:[ -~]+$/.test(url)) fail('not a picture');
        out.set(q.slice(5).replace(/^[\x80-\xff]*[^]/, '').replace(/([^])([^])/g, (_, a, c) => String.fromCharCode(a.charCodeAt() << 8 | c.charCodeAt())), url);
      } catch { s.bad = true; }
    }
    return s.bad;
  }

  /* ---- fetch, check, write ---- */
  async function load(f) { if (!f) fail('missing file'); const r = await fetch('old/' + f.path.split('/').map(encodeURIComponent).join('/')); if (!r.ok) fail('missing file'); const b = new Uint8Array(await r.arrayBuffer()); return b.length === f.size ? b : fail('wrong size'); }
  async function gather() {
    const r = await fetch('old/list.json'); if (r.status === 404) return null; if (!r.ok) fail('no list');
    const files = await r.json(), pics = new Map(), s = await database(files, 'Local Storage/leveldb'); let plans, bad = s.bad;
    for (const [k, { val }] of s.map) if (val && k.startsWith('_planner://lily\0') && k.slice(17) === KEY) plans = text(val.subarray(1), !val[0]);
    const p = plans && JSON.parse(plans); if (p?.v !== 1) fail('no plans');   // the old app saved as soon as it opened, so they should be here
    for (const dir of new Set(files.map(f => f.path.match(/^IndexedDB\/planner_lily[^/]*\.leveldb(?=\/)/)?.[0]).filter(Boolean))) {
      bad = await pictures(files, dir, pics) || bad;
    }
    if ([...p.vision || [], ...p.look?.bg === 'photo' ? ['bg'] : []].some(k => !pics.has(k))) bad = true;
    return { plans, pics, bad };
  }
  async function write({ plans, pics }) {                 // pictures first and plans last, so an import that gets cut off simply runs again
    if (pics.size) await new Promise((ok, no) => {
      const r = indexedDB.open(KEY, 1); r.onupgradeneeded = () => r.result.createObjectStore('pics'); r.onerror = () => no(r.error);
      r.onsuccess = () => { const db = r.result, t = db.transaction('pics', 'readwrite', { durability: 'strict' }); pics.forEach((v, k) => t.objectStore('pics').put(v, k)); t.oncomplete = () => { db.close(); ok(); }; t.onerror = t.onabort = () => no(t.error); };
    });
    if (localStorage.getItem(KEY) === null) localStorage.setItem(KEY, plans);
  }
  const fresh = () => { sessionStorage.setItem(SKIP, 1); location.reload(); };
  const show = (html = '') => { let d = document.getElementById('old'); if (!d) { d = document.createElement('div'); d.id = 'old'; d.style.cssText = 'position:fixed;inset:0;display:grid;place-content:center;justify-items:center;gap:16px;padding:32px;text-align:center;font-size:17px;background:var(--tint)'; document.body.append(d); } d.innerHTML = html; return d; };
  const button = (label, solid, go) => { const b = document.createElement('button'); b.textContent = label; b.style.cssText = `font:inherit;font-weight:700;padding:10px 22px;border:0;border-radius:99px;cursor:pointer;color:inherit;background:${solid ? 'var(--paper)' : 'none'}`; b.onclick = go; return b; };
  function stuck(got) {                                   // never start an empty planner without asking
    const d = show(`<b style="font-size:24px">${got ? 'Some of your saved plans could not be read' : 'Your saved plans could not be read'}</b><span style="max-width:440px">Nothing has been deleted. The files from before are still on this computer.</span>`);
    d.setAttribute('role', 'alert');
    d.append(button('Try again', true, () => location.reload()), button(got ? 'Continue with what was found' : 'Start an empty planner', false, async () => {
      localStorage.setItem(KEY + '-old', 'unread');       // lets a later version know there is still something to bring over
      if (got) try { await write(got); location.reload(); } catch { stuck(got); } else fresh();
    }));
    d.querySelector('button').focus();
  }
  addEventListener('DOMContentLoaded', async () => {
    show(); const slow = setTimeout(() => show('Bringing your plans over...'), 700); let got;
    try { got = await gather(); if (!got) return fresh(); if (!got.bad) { await write(got); return location.reload(); } } catch (e) { console.warn('Old plans:', e.message); }
    finally { clearTimeout(slow); }
    stuck(got);
  });
})();
