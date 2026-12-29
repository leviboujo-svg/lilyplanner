// Runs the planner as it was (from git) and as it is now, side by side, and lists every difference in what is seen, built, saved or answered.
//   node test/planner/compare.mjs [--self | --prove] [--only tabs,study] [--new folder] [--base commit]
//   --self compares the old planner with itself, to show the test is steady. --prove makes tiny changes on purpose, to show each one is caught.
// Needs playwright-core and its Chromium: npm i --no-save playwright-core@1.63 && npx playwright-core install chromium --only-shell
import { chromium } from 'playwright-core';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { scenes } from './scenes.mjs'; import { person } from './page.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..'), has = f => process.argv.includes(f), arg = (f, d) => has(f) ? process.argv[process.argv.indexOf(f) + 1] : d;
const base = arg('--base', '4d66296'), out = path.join(root, arg('--out', 'out/compare')), git = (...a) => execFileSync('git', a, { cwd: root, maxBuffer: 1e8 });
const before = Object.fromEntries(git('ls-tree', '--name-only', base, 'planner/').toString().trim().split('\n').map(f => [f.slice(8), git('show', `${base}:${f}`)]));
const folder = path.resolve(root, arg('--new', 'planner')), after = has('--self') ? before : Object.fromEntries(fs.readdirSync(folder).filter(f => /\.(js|html)$/.test(f)).map(f => [f, fs.readFileSync(path.join(folder, f))]));
const browser = await chromium.launch({ args: ['--disable-partial-raster', '--disable-lcd-text', '--force-color-profile=srgb', '--font-render-hinting=none'] }); fs.rmSync(out, { recursive: true, force: true });

async function visit(files, scene) { const p = person(browser, files, scene === 'sharp'); try { await scenes[scene](p); } catch (e) { p.notes.push({ name: 'stopped', text: String(e.stack).slice(0, 900), stopped: true }); } await p.close(); return p.notes; }
const pixels = async (a, b) => { const page = await browser.newPage(); try { return await page.evaluate(async L => { const [p, q] = await Promise.all(L.map(async s => { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); return g.getImageData(0, 0, c.width, c.height).data; })); let n = 0, most = 0; for (let i = 0; i < p.length; i += 4) { const d = Math.max(Math.abs(p[i] - q[i]), Math.abs(p[i + 1] - q[i + 1]), Math.abs(p[i + 2] - q[i + 2])); if (d) n++; most = Math.max(most, d); } return { n, most }; }, [a, b].map(x => x.toString('base64'))); } finally { await page.close(); } };
const firstDiff = (a, b) => { const A = a.split('\n'), B = b.split('\n'), i = A.findIndex((l, i) => l !== B[i]), from = Math.max(0, [...A[i] || ''].findIndex((c, k) => c !== (B[i] || '')[k]) - 60), cut = s => (s ?? '(nothing)').slice(from, from + 220); return `line ${i + 1}\n      was ${cut(A[i])}\n      now ${cut(B[i])}`; };

async function check(scene, was, now, quiet) {
  const [a, b] = await Promise.all([visit(was, scene), visit(now, scene)]), found = []; let same = 0, shots = 0, specks = 0;   // specks: pictures where Chromium itself drew under 40 pixels a shade differently, which it does from run to run
  if (a.some(n => n.stopped)) found.push(`the old planner could not finish: ${a.find(n => n.stopped).text}`);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const x = a[i], y = b[i]; if (x?.name !== y?.name) { found.push(`step ${i}: was "${x?.name}", now "${y?.name}" ${(y || x).text?.slice(0, 600)}`); break; }
    const notes = []; if (x.text !== y.text) notes.push(firstDiff(x.text, y.text));
    if (x.shot) { shots++; if (!x.shot.equals(y.shot)) { const { n, most } = await pixels(x.shot, y.shot); if (n && n < 40 && most < 25) specks++; else if (n) notes.push(`${n} pixels differ, by up to ${most} of 255`); } }
    if (!notes.length) { same++; continue; } found.push(`${x.name}: ${notes.join('; ')}`);
    if (!quiet) { const f = path.join(out, scene); fs.mkdirSync(f, { recursive: true }); for (const [w, z] of [['was', x], ['now', y]]) { const n = path.join(f, `${String(i).padStart(3, '0')} ${x.name.replace(/\W+/g, ' ').slice(0, 40)} ${w}`); fs.writeFileSync(n + '.txt', z.text); if (z.shot) fs.writeFileSync(n + '.png', z.shot); } }
  }
  return { scene, found, same, shots, specks };
}
async function pool(jobs, size, f) { const left = [...jobs]; await Promise.all(Array.from({ length: size }, async () => { while (left.length) await f(left.shift()); })); }

let bad = 0; const start = Date.now();
if (has('--prove')) {
  const { changes } = await import('./changes.mjs');
  const picked = changes.filter(c => !has('--only') || arg('--only').split(',').includes(c[0]));
  await pool(picked, 4, async ([scene, file, a, b]) => { const old = before[file].toString(); if (old.split(a).length !== 2) throw new Error(`Expected once in ${file}: ${a}`); const r = await check(scene, before, { ...before, [file]: Buffer.from(old.replace(a, () => b)) }, true); if (!r.found.length) bad++; console.log(`${r.found.length ? 'caught' : 'MISSED'}  ${file}: ${a} -> ${b}  (${r.found.length} differences in ${scene})`); });
  console.log(bad ? `${bad} changes were missed` : `All ${picked.length} deliberate changes were caught`);
} else {
  const only = arg('--only', '').split(',').filter(Boolean); let steps = 0, shots = 0, specks = 0;
  await pool(only.length ? only : Object.keys(scenes), 5, async s => { const t = Date.now(), r = await check(s, before, after); steps += r.same + r.found.length; shots += r.shots; specks += r.specks; bad += r.found.length; console.log(`${r.found.length ? 'DIFFERENT' : 'same'}  ${s}: ${r.same} steps the same, ${r.shots} pictures${r.specks ? `, ${r.specks} with noise` : ''} (${((Date.now() - t) / 1000).toFixed(0)} s)${r.found.slice(0, +arg('--show', 4)).map(f => '\n    ' + f).join('')}`); });
  console.log(bad ? `${bad} of ${steps} steps differ. Both versions are in ${path.relative(root, out)}.` : `No differences in ${steps} steps and ${shots} pictures (${specks} with a few pixels of drawing noise).`);
}
console.log(`${((Date.now() - start) / 1000).toFixed(0)} s`); await browser.close(); process.exit(bad ? 1 : 0);
