// Takes a picture of every planner screen:  node test/looks/shoot.mjs <planner folder> <output folder> [chromium | webkit | safari]
// The folder is a built planner: `node build.js app`, then app/planner. ONLY=<regular expression> keeps matching pictures only, PW=<file URL of another playwright> tries an older browser.
// chromium and webkit need `npm i --no-save playwright` and `npx playwright install`; safari needs a Mac and `sudo safaridriver --enable`.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process';
import screens from './screens.mjs';
const [root, out, kind = 'webkit'] = process.argv.slice(2), here = import.meta.dirname, only = new RegExp(process.env.ONLY || '.'), wait = ms => new Promise(r => setTimeout(r, ms));
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', woff2: 'font/woff2', png: 'image/png' };
fs.mkdirSync(out, { recursive: true });
const server = http.createServer((q, r) => {
  const p = new URL(q.url, 'http://x').pathname, f = p === '/setup.js' ? path.join(here, 'setup.js') : path.join(root, path.normalize(p)); if (!fs.existsSync(f)) return r.writeHead(404).end();
  let b = fs.readFileSync(f); if (p === '/index.html') b = String(b).replace('<script src="images.js">', () => '<script src="setup.js"></script><script src="images.js">').replace("script-src 'self'", "script-src 'self' 'unsafe-eval'");   // safari mode runs its steps through eval
  r.writeHead(200, { 'content-type': TYPES[path.extname(f).slice(1)] || 'application/octet-stream' }).end(b);
}).listen(0); await new Promise(r => server.once('listening', r));
const URL_ = `http://127.0.0.1:${server.address().port}/index.html`;

const FIND = `(s=>{const e=typeof s==='string'?document.querySelector(s):s;if(!e)throw Error('Missing '+s);const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})`;
async function playwright() {
  const pw = await import(process.env.PW || 'playwright'), b = await pw[kind].launch(), p = await b.newPage({ viewport: { width: 1204, height: 650 }, deviceScaleFactor: +process.env.SCALE || 1 });
  p.on('pageerror', e => console.log('PAGE ERROR', e.message)); p.on('console', m => m.type() === 'error' && console.log('CONSOLE', m.text()));
  return { run: js => p.evaluate(js), png: () => p.screenshot(), size: (w, h) => p.setViewportSize({ width: w, height: h }), open: u => p.goto(u), press: k => p.keyboard.press(k), move: (x, y) => p.mouse.move(x, y, { steps: 4 }), down: () => p.mouse.down(), up: () => p.mouse.up(), end: () => b.close(), name: `${kind} ${b.version()}` };
}
async function safari() {                               // real Safari, through the driver that comes with macOS
  const port = 4456, proc = process.env.DRIVER ? null : spawn('safaridriver', ['-p', port], { stdio: 'inherit' }), base = process.env.DRIVER || `http://127.0.0.1:${port}`; let s = '';
  const call = async (m, u, b) => { const r = await fetch(base + s + u, { method: m, ...(b ? { body: JSON.stringify(b), headers: { 'content-type': 'application/json' } } : {}) }), v = (await r.json()).value; if (v?.error) throw Error(`${v.error}: ${v.message}`); return v; };
  for (let i = 0; i < 40; i++) try { await call('GET', '/status'); break; } catch { await wait(250); }
  const v = await call('POST', '/session', { capabilities: { alwaysMatch: { browserName: process.env.DRIVER ? 'chrome' : 'safari', ...(process.env.CAPS ? JSON.parse(process.env.CAPS) : {}) } } }); s = '/session/' + v.sessionId;
  const mouse = (...a) => call('POST', '/actions', { actions: [{ type: 'pointer', id: 'mouse', parameters: { pointerType: 'mouse' }, actions: a }] }), KEY = { Tab: '\uE004', Escape: '\uE00C' };
  const run = js => call('POST', '/execute/async', { script: `const done=arguments[0];Promise.resolve().then(()=>(0,eval)(${JSON.stringify(js)})).then(v=>done({v:v===undefined?null:JSON.parse(JSON.stringify(v)??'null')}),e=>done({e:String(e)}))`, args: [] }).then(r => { if (r.e) throw Error(r.e); return r.v; });
  return { run, png: async () => Buffer.from(await call('GET', '/screenshot'), 'base64'), open: u => call('POST', '/url', { url: u }), name: `safari ${v.capabilities.browserVersion}`,
    async size(w, h) { for (let i = 0, a = 0, b = 0; i < 4; i++) { await call('POST', '/window/rect', { width: w + a, height: h + b }); await wait(200); const [iw, ih] = await run('[innerWidth,innerHeight]'); if (iw === w && ih === h) return; a += w - iw; b += h - ih; } console.log(`Could not make the page ${w} x ${h}`); },
    press: k => call('POST', '/actions', { actions: [{ type: 'key', id: 'keys', actions: [{ type: 'keyDown', value: KEY[k] || k }, { type: 'keyUp', value: KEY[k] || k }] }] }),
    move: (x, y) => mouse({ type: 'pointerMove', duration: 60, x: Math.round(x), y: Math.round(y) }), down: () => mouse({ type: 'pointerDown', button: 0 }), up: () => mouse({ type: 'pointerUp', button: 0 }), end: async () => { await call('DELETE', ''); proc?.kill(); } };
}
const D = await (kind === 'safari' ? safari() : playwright()); console.log(D.name);

// waits for the springs and pictures, ends every animation that ends, and holds the endless ones at their first frame
const SETTLE = `(async o=>{await document.fonts.ready;for(let k=0;k<3;k++){for(let i=0;i<80&&(ticking&&!document.body.classList.contains('moving')||!$('#bg').dataset.on);i++)await new Promise(r=>setTimeout(r,25));if(!o.toast)$('#toast').classList.remove('up');await new Promise(r=>setTimeout(r,90));document.getAnimations().forEach(a=>{const t=a.effect.getComputedTiming();if(t.endTime===Infinity){a.pause();a.currentTime=0}else try{a.finish()}catch{}});await new Promise(r=>setTimeout(r,40))}})`;
const done = {}, d = {
  wait, run: D.run, press: D.press, size: async (w, h) => { await D.size(w, h); await wait(150); },
  async load(q = '') { await D.open(URL_); await D.run('localStorage.clear()'); await D.open(URL_ + q); await wait(500); },
  async shot(name, o = {}) { if (!o.still) await D.run(`${SETTLE}(${JSON.stringify(o)})`); if (!only.test(name)) return; fs.writeFileSync(path.join(out, name + '.png'), await D.png()); done[name] = await D.run(`[$('#scroll').scrollHeight-$('#scroll').clientHeight,document.documentElement.scrollHeight-innerHeight,$$('.w .body').filter(b=>b.scrollHeight>b.clientHeight+1).map(b=>b.closest('.w').dataset.w)]`); },
  async hover(s) { const [x, y] = await D.run(`${FIND}(${JSON.stringify(s)})`); await D.move(x, y); },
  async click(s) { await d.hover(s); await D.down(); await D.up(); },
  async drag(s, dx, dy, held) { const [x, y] = await D.run(`${FIND}(${JSON.stringify(s)})`); await D.move(x, y); await D.down(); await D.move(x + 12, y + 6); await D.move(x + dx, y + dy); await wait(700); await held(); await D.up(); await wait(300); }
};
try { await screens(d); } catch (e) { console.log('STOPPED', e); process.exitCode = 1; }
fs.writeFileSync(path.join(out, 'overflow.json'), JSON.stringify(done, null, 1)); console.log(Object.keys(done).length, 'pictures in', out); await D.end(); server.close();
