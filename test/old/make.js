// Makes real profiles by driving the old Electron planner. Only needed to refresh the fixtures or for the full test run, and only works while Electron is installed.
const fs = require('fs'), path = require('path'), { ROOT, readProfile, writeProfile, saved, saveFixture, print } = require('./lib');
const TMP = path.join(__dirname, 'tmp'), exe = () => require(path.join(ROOT, 'node_modules/electron')), rest = ms => new Promise(r => setTimeout(r, ms));
let n = 0; const folder = () => { const d = path.join(TMP, `profile-${process.pid}-${n++}`); fs.rmSync(d, { recursive: true, force: true }); return d; };
async function open(data) {
  const { _electron } = require('playwright'), app = await _electron.launch({ executablePath: exe(), args: [path.join(ROOT, 'app')], env: { ...process.env, LILY_DATA: data } }), page = await app.firstWindow();
  await page.waitForFunction(() => { try { return !!localStorage.getItem(KEY) && !!Bear; } catch { return false; } });
  // pic(n): a small real picture followed by n characters that picture readers skip, random or (flat) mostly the same so that Chromium compresses them
  await page.evaluate(() => { window.past = [localStorage.getItem(KEY)]; const s0 = save, p0 = Pics.put; window.save = () => { s0(); past.push(localStorage.getItem(KEY)); }; Pics.put = (k, v) => { past.push(v); return p0(k, v); };
    window.seed = 7; window.rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    window.pic = (n, flat) => { const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'; const c = document.createElement('canvas'); c.width = 64; let s; do { c.height = 64 + (rnd() * 64 | 0); const g = c.getContext('2d'); g.fillStyle = `hsl(${350 + rnd() * 20} 70% 80%)`; g.fillRect(0, 0, 64, 128); s = c.toDataURL('image/jpeg'); } while (s.endsWith('=')); for (let i = 0; i < (n & ~3); i++) s += flat && i % 4000 > 900 ? 'A' : A[rnd() * 64 | 0]; return s; }; });
  return { app, page, flush: () => app.evaluate(({ session }) => session.defaultSession.flushStorageData()) };
}
// Runs steps in the old app, then returns its files and exactly what it had saved. A killed app keeps its folder locked, so the next step gets a copy.
async function profile(steps, { kill, files } = {}) {
  let last, data = folder(); const past = new Set(); if (files) writeProfile(data, files);
  for (const step of steps) {
    const o = await open(data); await step(o); await rest(300); last = await saved(o.page); for (const v of await o.page.evaluate(() => past)) past.add(print(v));
    if (!kill) { await o.app.close(); files = readProfile(data); continue; }
    const pid = await o.app.evaluate(() => process.pid), gone = new Promise(r => o.app.once('close', r)); process.kill(pid, 'SIGKILL'); await gone; await rest(1500); files = readProfile(data); writeProfile(data = folder(), files);
  }
  return { files, past: [...past], ...last };
}
// What the old app itself makes of a set of files: the yardstick for damaged ones.
async function asOldApp(files) { const data = folder(); writeProfile(data, files); const o = await open(data), r = await saved(o.page); await o.app.close(); return r; }
// Made-up plans. `edit` saves often, so LevelDB compacts, and adds, replaces and deletes pictures of the given sizes.
const edit = (k, sizes) => async ({ page, flush }) => {
  for (let i = 0; i < sizes.length; i++) {
    await page.evaluate(async ([k, i, n]) => {
      for (let j = 0; j < 5; j++) { S.tasks.push({ id: uid(), n: `Task ${k}.${i}.${j}: café 🌸 naïve “ok” 日本 \ud83d ${rnd()}`, d: '2027-01-0' + (j + 1), done: j % 2 > 0 }); save(); }
      if (i % 3 === 2 && S.vision.length > 2) { const id = S.vision.shift(); await Pics.del(id); save(); }
      if (i % 3 === 1) { await Pics.put('bg', pic(n, k % 2)); S.look.bg = 'photo'; save(); } else { const id = 'v' + k + i; await Pics.put(id, pic(n, i % 2)); S.vision.push(id); save(); }
    }, [k, i, sizes[i]]); await flush();
  }
};
const latin = async ({ page }) => { await page.evaluate(() => { S.tasks.push({ id: 'a', n: 'Café, crème brûlée', d: '2027-01-04', done: false }); save(); }); };
// The way the very first version saved its plans, before habits and the one-page layout. mend() brings them up to date.
const FIRST = JSON.stringify({ v: 1, tasks: [{ id: 't1', n: 'Buy a binder', d: '2027-01-05', done: true }], ticks: { '2027-01-05': { s1: 1 } }, score: {}, small: [{ id: 's1', n: 'Take meds' }, { id: 's2', n: 'Move a little' }, { id: 's3', n: 'Tidy for 10 minutes' }], vision: [], look: { bg: 'artsy' }, grid: { today: { 24: [] } }, tab: 'today' });
const first = async ({ page }) => { await page.evaluate(t => { save = () => { }; localStorage.setItem(KEY, t); past.push(t); }, FIRST); };
async function fixtures() {
  saveFixture('latin', await profile([latin])); saveFixture('first', await profile([first]));
  const S = [60e3, 30e3, 90e3, 70e3, 20e3]; saveFixture('edited', await profile([0, 1, 2, 3].map(k => edit(k, S.map(n => k < 3 ? n / 20 : n)))));
  saveFixture('killed', await profile([edit(0, [3e3, 2e3, 8e4]), edit(1, [3e3, 9e4, 4e3])], { kill: true }));
}
if (require.main === module) fixtures().catch(e => { console.error(e); process.exit(1); });
module.exports = { exe, edit, latin, first, FIRST,  TMP, open, profile, asOldApp };
