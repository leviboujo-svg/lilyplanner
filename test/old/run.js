// Checks planner/old.js.  npm ci && node run.js          saved fixtures, damaged files, WebKit and Chromium
//                         node run.js full             also makes new profiles with the old Electron app, up to several MB
// WebKit comes from: npx playwright install webkit. Chromium is Edge if it is there, or else Playwright's own.
const fs = require('fs'), path = require('path'), assert = require('assert'), pw = require('playwright');
const { KEY, FIX, loadFixture, writeProfile, print, prints, serve, saved } = require('./lib'), sandbox = require('./sandbox');
const names = fs.readdirSync(FIX).map(f => f.split('.')[0]), full = process.argv.includes('full'); let failed = 0;
async function test(name, f) { const t = Date.now(); try { const note = await f(); console.log(`ok    ${name} (${Date.now() - t} ms)${note ? ': ' + note : ''}`); } catch (e) { failed++; console.log(`FAIL  ${name}: ${e.stack}`); } }
const same = (got, want) => { assert.ok(got.plans === want.plans, 'plans differ'); assert.deepStrictEqual(prints(got.pics), want.pics); };
const damage = (f, find, change) => { const n = Object.keys(f.files).find(k => find.test(k)), b = change(Buffer.from(f.files[n])); return { ...f, files: { ...f.files, [n]: b } }; };
const flip = b => { b[b.length >> 1] ^= 4; return b; };

// Cut, flip and blank every file in many places. Whatever comes over without a question must be exactly right.
async function damaged(name, steps) {
  const f = loadFixture(name), count = {}; let seed = 5; const random = n => (seed = seed * 16807 % 2147483647) % n;
  for (const [file, b] of Object.entries(f.files)) for (let i = 0; i < steps; i++) for (const kind of ['cut', 'flip', 'blank']) {
    const at = i * b.length / steps | 0; let c = Buffer.from(b), spot = at; if (kind === 'cut') c = c.subarray(0, at); else if (kind === 'blank') c.fill(0, at); else c[spot = random(b.length)] ^= 1 << random(8);
    if (kind === 'cut' && !at && /log$/.test(file)) continue;                       // an empty log is what LevelDB leaves right after opening, so it cannot be told from damage
    const r = await sandbox({ ...f.files, [file]: c }), where = `${kind} ${file} at ${spot}`; count[r.how] = (count[r.how] || 0) + 1;
    assert.ok(r.how === 'imported' || r.how === 'asked', `${where}: ${r.how}`); if (r.how === 'asked') { assert.equal(r.plans, null); continue; }
    if (kind === 'flip' && file.includes('.blob/')) assert.ok(r.plans === f.plans); else same(r, f);   // Chromium keeps no checksum for these, so a changed letter inside a picture cannot be seen
  }
  return JSON.stringify(count);
}

async function engine(kind, browser) {
  const T = (n, f) => test(`${kind}: ${n}`, f);
  // Opens a fresh browser profile on a set of old files (null: no old version). `go` waits until the page has settled.
  const visit = async (old, f, { page: at = 'bare.html', before, web } = {}) => {
    const state = { files: old && old.files }, s = await serve(state); if (web) state.http = false; const ctx = await browser.newContext({ viewport: { width: 1204, height: 650 } }), page = await ctx.newPage(), errors = []; let loads = 0;
    page.on('pageerror', e => errors.push(e.message)); page.on('request', r => { if (r.isNavigationRequest()) loads++; }); if (before) await page.addInitScript(before, KEY);
    const settle = () => page.waitForFunction(() => window.ran || document.querySelector('#old button') || typeof paint === 'function' && document.querySelector('#board .w'), null, { timeout: 60000 });
    try { await page.goto(s.url + at); await settle(); const note = await f({ page, state, settle, loads: () => loads, saved: () => saved(page), asked: () => page.locator('#old button').count() }); assert.deepStrictEqual(errors, []); return note; } finally { await ctx.close(); s.close(); }
  };
  const press = async (v, label) => { await v.page.getByRole('button', { name: label }).click(); await v.page.waitForFunction(() => !document.querySelector('#old button')); await v.settle(); };
  for (const n of names) await T(`${n} comes over exactly`, () => visit(loadFixture(n), async v => { same(await v.saved(), loadFixture(n)); assert.equal(v.loads(), 2); const was = v.state.asked; await v.page.reload(); await v.settle(); assert.equal(v.state.asked, was, 'looked at the old files again'); }));
  await T('no old version: one request, no reload', () => visit(null, async v => { assert.equal(v.loads(), 1); assert.equal(v.state.asked, 1); }));
  await T('on the web: no requests', () => visit(loadFixture('latin'), async v => { assert.equal(v.state.asked || 0, 0); assert.equal((await v.saved()).plans, null); }, { web: true }));
  await T('saved plans are left alone', () => visit(loadFixture('latin'), async v => { assert.equal((await v.saved()).plans, 'mine'); assert.equal(v.state.asked || 0, 0); }, { before: k => localStorage.setItem(k, 'mine') }));
  await T('plans that appear during the import are left alone', () => visit(loadFixture('edited'), async v => assert.equal((await v.saved()).plans, 'mine'), { before: k => { const put = IDBObjectStore.prototype.put; IDBObjectStore.prototype.put = function (...a) { localStorage.setItem(k, 'mine'); return put.apply(this, a); }; } }));
  await T('without synchronous requests', () => visit(null, async v => { assert.equal(v.loads(), 2); assert.ok(await v.page.evaluate(() => window.ran)); }, { before: () => { XMLHttpRequest.prototype.send = () => { throw Error('no'); }; } }));
  await T('cut off before the plans are written, then opened again', () => visit(loadFixture('edited'), async v => {
    assert.equal(await v.asked(), 2); assert.equal((await v.saved()).plans, null); await v.page.evaluate(() => sessionStorage.setItem('fixed', 1)); await press(v, 'Try again'); same(await v.saved(), loadFixture('edited'));
  }, { before: k => { const set = Storage.prototype.setItem; Storage.prototype.setItem = function (a, b) { if (a === k && !sessionStorage.getItem('fixed')) throw Error('full'); return set.call(this, a, b); }; } }));
  await T('unreadable plans: asks, tries again', () => visit(damage(loadFixture('latin'), /log$/, flip), async v => {
    assert.equal(await v.asked(), 2); assert.equal((await v.saved()).plans, null); assert.ok(!await v.page.evaluate(() => window.ran)); v.state.files = loadFixture('latin').files; await press(v, 'Try again'); same(await v.saved(), loadFixture('latin'));
  }));
  await T('unreadable plans, whole planner: message, then an empty planner', () => visit(damage(loadFixture('latin'), /log$/, flip), async v => {
    await v.page.screenshot({ path: path.join(__dirname, 'tmp', kind + '-message.png') }); await press(v, 'Start an empty planner'); assert.equal(await v.page.evaluate(() => S.tasks.length), 0); assert.equal(await v.page.evaluate(k => localStorage.getItem(k + '-old'), KEY), 'unread');
    const was = v.state.asked; await v.page.reload(); await v.settle(); assert.equal(await v.asked(), 0); assert.equal(v.state.asked, was);
  }, { page: 'index.html' }));
  await T('a damaged picture: asks, continues with the rest', () => visit(damage(loadFixture('edited'), /blob/, b => b.subarray(9)), async v => {
    assert.equal(await v.asked(), 2); assert.equal((await v.saved()).plans, null); await press(v, 'Continue with what was found'); const got = await v.saved(), want = loadFixture('edited'); assert.ok(got.plans === want.plans); assert.equal(Object.keys(got.pics).length, Object.keys(want.pics).length - 1); for (const [k, p] of Object.entries(prints(got.pics))) assert.equal(p, want.pics[k]);
  }));
  await T('whole planner opens with the first version\'s plans', () => visit(loadFixture('first'), async v => assert.deepStrictEqual(await v.page.evaluate(() => [S.tasks[0].n, S.small.map(g => g.n), S.look.bg, S.ticks['2027-01-05'].s1]), ['Buy a binder', ['Water', 'Meds', 'Move'], 'artsy', 1]), { page: 'index.html' }));
  await T('whole planner opens with plans and pictures', () => visit(loadFixture('edited'), async v => { const want = JSON.parse(loadFixture('edited').plans); assert.deepStrictEqual(await v.page.evaluate(() => S.tasks), want.tasks); assert.deepStrictEqual(await v.page.evaluate(() => S.vision), want.vision); }, { page: 'index.html' }));
  return visit;
}

(async () => {
  fs.mkdirSync(path.join(__dirname, 'tmp'), { recursive: true });
  for (const n of names) await test(`${n} in Node`, async () => { const r = await sandbox(loadFixture(n).files); assert.equal(r.how, 'imported'); same(r, loadFixture(n)); });
  for (const n of names) await test(`${n}, damaged`, () => damaged(n, full ? 120 : 15));
  let big = []; const make = full && require('./make');
  if (full) {
    const MB = [6e4, 4e5, 2.3e6, 9e5, 2.6e6, 3e5];
    for (const [n, steps, how] of [['heavy', [0, 1, 2, 3, 4, 5, 6, 7].map(k => make.edit(k, MB))], ['heavy, killed', [0, 1, 2].map(k => make.edit(k, MB)), { kill: true }]]) await test(`make a profile: ${n}`, async () => { const p = await make.profile(steps, how); big.push([n, { ...p, pics: prints(p.pics) }]); return `${Object.keys(p.files).length} files, ${(Object.values(p.files).reduce((t, b) => t + b.length, 0) / 1e6).toFixed(1)} MB, plans ${p.plans.length} characters, ${Object.keys(p.pics).length} pictures`; });
    // Every place the picture log can be cut between two writes, compared with what the old app itself makes of the same files.
    await test('cut between writes, against the old app', async () => {
      const f = loadFixture('killed'), n = Object.keys(f.files).find(k => /Indexed.*log$/.test(k)), b = f.files[n], cuts = []; for (let p = 0; p + 7 < b.length;) { if (32768 - p % 32768 < 7) p += 32768 - p % 32768; const kind = b[p + 6]; p += 7 + b.readUInt16LE(p + 4); if (kind === 1 || kind === 4) cuts.push(p); }
      for (const c of cuts.slice(-12)) { const files = { ...f.files, [n]: b.subarray(0, c) }, r = await sandbox(files, true), old = await make.asOldApp(files); assert.deepStrictEqual(prints(r.pics), prints(old.pics), `cut at ${c}`); }
      return `${Math.min(12, cuts.length)} places`;
    });
  }
  const chromium = await pw.chromium.launch({ channel: 'msedge' }).catch(() => pw.chromium.launch()), webkit = await pw.webkit.launch();
  for (const [kind, b] of [['WebKit', webkit], ['Chromium', chromium]]) {
    const visit = await engine(kind + ' ' + b.version(), b);
    for (const [n, p] of big) await test(`${kind}: ${n} comes over exactly`, () => visit(p, async v => { same(await v.saved(), p); return `import took ${await v.page.evaluate(() => sessionStorage.took)} ms`; }, { before: () => { sessionStorage.t0 ||= Date.now(); sessionStorage.took = Date.now() - sessionStorage.t0; } }));
    await b.close();
  }
  if (full) for (const n of ['edited', 'none']) await test(`real planner:// address: ${n}`, async () => {
    const dir = path.join(make.TMP, 'shell-' + n), old = dir + '-old'; for (const d of [dir, old]) fs.rmSync(d, { recursive: true, force: true }); const f = n === 'none' ? null : loadFixture(n); if (f) writeProfile(old, f.files);
    const app = await pw._electron.launch({ executablePath: make.exe(), args: [path.join(__dirname, 'shell.js')], env: { ...process.env, LILY_DATA: dir, LILY_OLD: f ? old : '', PAGE: 'bare.html' } });
    try { const page = await app.firstWindow(); await page.waitForFunction(() => window.ran); const got = await saved(page); if (f) same(got, f); else assert.equal(got.plans, null); } finally { await app.close(); }
  });
  if (full) for (const d of fs.readdirSync(make.TMP)) if (/^(profile|shell)-/.test(d)) fs.rmSync(path.join(make.TMP, d), { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
  console.log(failed ? `${failed} failed` : 'All passed'); process.exit(failed ? 1 : 0);
})();
