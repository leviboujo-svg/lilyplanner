// Takes a picture of every planner screen:  node test/looks/shoot.mjs <planner folder> <output folder> [chromium | webkit | electron | app]
// The folder is a built planner: `node build.js app`, then app/planner. ONLY=<regular expression> keeps matching pictures only, PW=<file URL of another playwright> tries an older browser.
// chromium and webkit need `npm i --no-save playwright` and `npx playwright install`. electron and app need a Mac: see mac.sh.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { spawn, execFileSync } from 'node:child_process'; import { createInterface } from 'node:readline'; import { createRequire } from 'node:module';
import screens from './screens.mjs';
const [root, out, kind = 'webkit'] = process.argv.slice(2), here = import.meta.dirname, only = new RegExp(process.env.ONLY || '.'), wait = ms => new Promise(r => setTimeout(r, ms));
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', woff2: 'font/woff2', png: 'image/png' };
fs.mkdirSync(out, { recursive: true });
const withSetup = h => h.replace('<script src="images.js">', () => '<script src="setup.js"></script><script src="images.js">').replace("script-src 'self'", "script-src 'self' 'unsafe-eval'");   // drive.swift runs its steps through eval
const server = http.createServer((q, r) => {
  const p = new URL(q.url, 'http://x').pathname, f = p === '/setup.js' ? path.join(here, 'setup.js') : path.join(root, path.normalize(p)); if (!fs.existsSync(f)) return r.writeHead(404).end();
  let b = fs.readFileSync(f); if (p === '/index.html') b = withSetup(String(b));
  r.writeHead(200, { 'content-type': TYPES[path.extname(f).slice(1)] || 'application/octet-stream' }).end(b);
}).listen(0); await new Promise(r => server.once('listening', r));
const URL_ = `http://127.0.0.1:${server.address().port}/index.html`;

const FIND = `(s=>{const e=typeof s==='string'?document.querySelector(s):s;if(!e)throw Error('Missing '+s);const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})`;
async function playwright() {
  const pw = await import(process.env.PW || 'playwright'), b = await pw[kind].launch(), p = await b.newPage({ viewport: { width: 1204, height: 650 }, deviceScaleFactor: +process.env.SCALE || 1 });
  p.on('pageerror', e => console.log('PAGE ERROR', e.message)); p.on('console', m => m.type() === 'error' && console.log('CONSOLE', m.text()));
  return { run: js => p.evaluate(js), png: () => p.screenshot(), size: (w, h) => p.setViewportSize({ width: w, height: h }), open: u => p.goto(u), press: k => p.keyboard.press(k), move: (x, y) => p.mouse.move(x, y, { steps: 4 }), down: () => p.mouse.down(), up: () => p.mouse.up(), end: () => b.close(), name: `${kind} ${b.version()}` };
}
// The two Mac apps themselves, photographed by macOS with their title bars. Both show the planner from its own folder, so setup.js goes in there.
const HOME = 'planner://lily/index.html', photo = id => { const f = path.join(data, 'shot.png'); execFileSync('screencapture', ['-x', '-o', '-l' + id, f]); return fs.readFileSync(f); }, data = fs.mkdtempSync(path.join(os.tmpdir(), 'looks-'));
function prepare() { fs.copyFileSync(path.join(here, 'setup.js'), path.join(root, 'setup.js')); const f = path.join(root, 'index.html'), h = fs.readFileSync(f, 'utf8'); if (!h.includes('setup.js')) fs.writeFileSync(f, withSetup(h)); }
async function electron() {                             // <planner folder> is app/planner of a v1.0.2 checkout
  prepare(); const { _electron } = await import(process.env.PW || 'playwright'), old = path.resolve(root, '../..'), a = await _electron.launch({ executablePath: createRequire(old + '/x.js')('electron'), args: [path.join(old, 'app')], env: { ...process.env, LILY_DATA: data } }), p = await a.firstWindow();
  p.on('pageerror', e => console.log('PAGE ERROR', e.message)); p.on('console', m => m.type() === 'error' && console.log('CONSOLE', m.text())); await p.waitForLoadState();
  const id = await a.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].getMediaSourceId().split(':')[1]);
  return { run: js => p.evaluate(js), png: () => photo(id), size: (width, height) => a.evaluate(({ BrowserWindow }, b) => BrowserWindow.getAllWindows()[0].setBounds(b), { x: 40, y: 40, width, height }), open: u => p.goto(u), press: k => p.keyboard.press(k), move: (x, y) => p.mouse.move(x, y, { steps: 4 }), down: () => p.mouse.down(), up: () => p.mouse.up(), end: () => a.close(), home: HOME, name: 'electron ' + await a.evaluate(() => process.versions.electron) + ', scale ' + await p.evaluate('devicePixelRatio') };
}
async function app() {                                  // <planner folder> is inside the copy of the app that mac.sh builds with drive.swift
  prepare(); const proc = spawn(path.resolve(root, '../../MacOS/Lily Planner'), { env: { ...process.env, LILY_DATA: data, LILY_OLD: path.join(data, 'none') }, stdio: ['pipe', 'pipe', 'inherit'] }), waiting = []; let x = 0, y = 0, how = 'real';
  createInterface(proc.stdout).on('line', l => l.startsWith('LILY ') && waiting.shift()?.(JSON.parse(l.slice(5)))); proc.on('exit', c => waiting.forEach(f => f({ e: 'The app closed, ' + c })));
  const answer = () => new Promise((ok, no) => { const t = setTimeout(() => no(Error('No answer')), 40000); waiting.push(r => { clearTimeout(t); r.e ? no(Error(r.e)) : ok(r); }); }), say = (...c) => { const r = answer(); proc.stdin.write(JSON.stringify(c.map(String)) + '\n'); return r; };
  const first = await answer(), run = async js => JSON.parse((await say('run', js)).v), mouse = what => say('mouse', what, x, y, how);
  const D = { run, png: () => photo(first.id), size: (w, h) => say('size', w, h), press: k => say('key', k), down: () => mouse('down'), up: () => mouse('up'), end: () => proc.kill('SIGKILL'), home: HOME, name: JSON.stringify(first), extra: async () => (await say('windows')).v,
    open: u => { fs.rmSync(path.join(data, 'Library/Application Support/com.lilyplanner.app/backup'), { recursive: true, force: true }); return say('open', u); },
    async move(nx, ny) { const [a, b] = [x, y]; for (let i = 1; i <= 4; i++) { x = a + (nx - a) * i / 4; y = b + (ny - b) * i / 4; await mouse('move'); } } };
  await D.size(1204, 650); await run(`addEventListener('mousemove',()=>window.__felt=1)`); await D.move(600, 300); if (!await run('window.__felt')) how = 'soft'; await D.move(400, 4); D.name += ', mouse ' + how; return D;
}
const D = await ({ electron, app }[kind] || playwright)(); console.log(D.name);

// waits for the springs and pictures, ends every animation that ends, and holds the endless ones at their first frame
const SETTLE = `(async o=>{await document.fonts.ready;for(let k=0;k<3;k++){for(let i=0;i<80&&(ticking&&!document.body.classList.contains('moving')||!$('#bg').dataset.on);i++)await new Promise(r=>setTimeout(r,25));if(!o.toast)$('#toast').classList.remove('up');await new Promise(r=>setTimeout(r,90));document.getAnimations().forEach(a=>{const t=a.effect.getComputedTiming();if(t.endTime===Infinity){a.pause();a.currentTime=0}else try{a.finish()}catch{}});await new Promise(r=>setTimeout(r,40))}})`;
// where every visible piece of text and control sits, for finding what moved
const BOXES = `[...document.querySelectorAll('body *')].filter(e=>(e.matches('input,select,textarea,button,svg')||[...e.childNodes].some(n=>n.nodeType===3&&n.data.trim()))&&!e.closest('defs,option,script,style')&&e.checkVisibility({opacityProperty:true,visibilityProperty:true})).map(e=>{const g=document.createRange();g.selectNodeContents(e);const r=e.matches('input,select,textarea,button,svg')?e.getBoundingClientRect():g.getBoundingClientRect(),c=getComputedStyle(e);return [e.tagName+(e.id&&'#'+e.id)+'.'+(e.className.baseVal??e.className),e.tagName==='SELECT'?e.value:e.textContent.trim().slice(0,30),...[r.x,r.y,r.width,r.height].map(v=>Math.round(v*10)/10),c.fontSize+' '+c.fontWeight+' '+c.color]})`;
const done = {}, boxes = {}, notes = {}, d = {
  async note(name, js) { notes[name] = await D.run(js); },
  wait, run: D.run, press: D.press, size: async (w, h) => { await D.size(w, h); await wait(D.home ? 700 : 150); },
  async load(q = '') { const u = D.home || URL_; await D.open(u); await D.run('localStorage.clear()'); await D.open(u + q); await wait(500); },
  async shot(name, o = {}) { if (D.home && !o.still) await wait(name.startsWith('look') || name.startsWith('first') ? 1200 : 250); if (!o.still) await D.run(`${SETTLE}(${JSON.stringify(o)})`); if (!only.test(name)) return; fs.writeFileSync(path.join(out, name + '.png'), await D.png()); boxes[name] = await D.run(BOXES); const x = await D.extra?.(); if (x?.length) { console.log('WINDOW OF ITS OWN', name, x); execFileSync('screencapture', ['-x', path.join(out, name + '-screen.png')]); } done[name] = await D.run(`[$('#scroll').scrollHeight-$('#scroll').clientHeight,document.documentElement.scrollHeight-innerHeight,$$('.w .body').filter(b=>b.scrollHeight>b.clientHeight+1).map(b=>b.closest('.w').dataset.w)]`); },
  async hover(s) { const [x, y] = await D.run(`${FIND}(${JSON.stringify(s)})`); await D.move(x, y); },
  async click(s) { await d.hover(s); await D.down(); await D.up(); },
  async drag(s, dx, dy, held) { const [x, y] = await D.run(`${FIND}(${JSON.stringify(s)})`); await D.move(x, y); await D.down(); await D.move(x + 12, y + 6); await D.move(x + dx, y + dy); await wait(700); await held(); await D.up(); await wait(300); }
};
try { await screens(d); } catch (e) { console.log('STOPPED', e); process.exitCode = 1; }
fs.writeFileSync(path.join(out, 'overflow.json'), JSON.stringify(done, null, 1)); fs.writeFileSync(path.join(out, 'notes.json'), JSON.stringify(notes, null, 1)); fs.writeFileSync(path.join(out, 'boxes.json'), JSON.stringify(boxes)); console.log(Object.keys(done).length, 'pictures in', out); await D.end(); server.close();
