// One planner page under full control: its own clock, repeatable chance, and a log of everything it asks the outside for.
import { NOW } from './fixture.mjs';

function control({ start, state, claude, full }) {           // runs inside the page, before the planner
  const real = { raf: requestAnimationFrame.bind(window), wait: setTimeout.bind(window), Date }, log = [], note = (...a) => log.push(JSON.stringify(a)); let seed = 42, now = new Date(start).getTime(), ids = 1; const zero = now - 1000, jobs = new Map();
  Math.random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  window.Date = class extends real.Date { constructor(...a) { a.length ? super(...a) : super(now); } static now() { return now; } }; performance.now = () => now - zero;
  const job = (f, ms, every, args) => { jobs.set(ids, { f, at: now + Math.max(0, +ms || 0), every, args }); return ids++; }, stop = id => { jobs.delete(id); };
  window.setTimeout = (f, ms, ...a) => job(f, ms, 0, a); window.setInterval = (f, ms, ...a) => job(f, ms, ms, a); window.requestAnimationFrame = f => job(f, 16 - (now - zero) % 16, 0);   // everyone shares the same frames, as on a screen
  window.clearTimeout = window.clearInterval = window.cancelAnimationFrame = stop;
  const breathe = () => new Promise(ok => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); ok(); }; c.port2.postMessage(0); });
  const turn = async () => { for (const [id, j] of [...jobs].filter(([, j]) => j.at <= now).sort((a, b) => a[1].at - b[1].at || a[0] - b[0])) { if (!jobs.has(id)) continue; if (j.every) j.at = now + j.every; else jobs.delete(id); try { j.args ? j.f(...j.args) : j.f(now - zero); } catch (e) { note('error', String(e)); } await breathe(); } };
  // short spans run timer by timer, long ones in steps of two seconds
  const run = async ms => { const end = now + ms; while (now < end) { const next = Math.min(...[...jobs.values()].map(j => j.at)); now = ms > 9000 ? Math.min(end, now + 2000) : Math.min(end, Math.max(now, next)); await turn(); if (next > end) break; } now = end; };
  const settle = async () => { for (let i = 0; i < 5; i++) { await new Promise(ok => real.raf(() => real.raf(() => real.wait(ok, 15)))); for (const a of document.getAnimations()) if (a.effect?.getComputedTiming().iterations !== Infinity) a.finish(); } };
  const name = el => el.id ? '#' + el.id : `${el.tagName}.${el.getAttribute('class') || ''}`.trim(), animate = Element.prototype.animate; Element.prototype.animate = function (frames, how) { note('animate', name(this), frames, how); const a = animate.call(this, frames, how); a.pause(); return a; };
  window.AudioContext = class { currentTime = 0; resume() { } createGain() { return { gain: { setValueAtTime: (...a) => note('gain', a), linearRampToValueAtTime: (...a) => note('up', a), exponentialRampToValueAtTime: (...a) => note('down', a) }, connect: x => x }; } createOscillator() { const o = { frequency: {}, connect: x => x, start: t => note('tone', o.type, o.frequency.value, t), stop: t => note('stop', t) }; return o; } };
  Object.defineProperty(navigator, 'clipboard', { value: { writeText: async t => note('copy', t) } });
  const hash = s => { let a = 7; for (let i = 0; i < s.length; i++) a = (a * 31 + s.charCodeAt(i)) % 2147483647; return `[${s.length}:${a}]`; };
  const look = () => { const e = document.documentElement, inputs = [...document.querySelectorAll('input,select,textarea')].filter(i => i.type !== 'file').map(i => `${i.id || i.dataset.ch}=${i.value}`); return [e.getAttribute('style'), document.body.outerHTML.replace(/<script.*?<\/script>/gs, ''), ...inputs, 'focus ' + name(document.activeElement), 'scroll ' + document.querySelector('#scroll').scrollTop].join('\n').replace(/data:[^"')&]{40,}/g, hash).replace(/class="([^"]*)"/g, (_, c) => c.trim() ? `class="${c.trim().split(/\s+/).join(' ')}"` : '').replace(/\s+/g, ' ').replace(/<(\w+)((?: [\w:-]+="[^"]*")+)/g, (_, t, a) => `<${t} ${a.match(/[\w:-]+="[^"]*"/g).sort().join(' ')}`).replace(/ >/g, '>').replace(/></g, '>\n<'); };
  window.lab = { run, settle, look, log, hash, real, leap: async ms => { now += ms; await turn(); } };
  if (state != null) localStorage.setItem('lily-planner-2027', typeof state === 'string' ? state : JSON.stringify(state)); if (full) Storage.prototype.setItem = () => { throw new Error('full'); };

  const [kind, how] = claude.split(' '); if (kind === 'none') return; const yes = async () => { };
  const downloads = { save: async f => { note('save', f); if (how === 'fails') throw new Error('cancelled'); } }, hot = { snapshot: f => { window.hotSnapshot = f; }, ...(how === 'data' ? { data: { f: [['f-task', 'brought back']] } } : { ready: f => f({ f: [['f-ask', 'from before']] }) }) };
  const shell = { app: { dock: { setIcon: yes, setBadge: async t => note('badge', t) } }, os: { platform: async () => kind === 'mac' ? 'darwin' : 'win32' }, window: { setOptions: async o => note('window', o) }, permissions: { request: async () => ({ notifications: 'granted' }) }, notification: { show: async n => note('notify', n) } };
  const site = { install: { state: async () => how === 'installed' ? how : 'available', request: async () => { note('install'); if (how === 'fails') throw new Error('no'); return how === 'cancelled' ? how : 'installed'; }, open: async () => { note('open'); return 'opened'; } } };
  window.claude = { use: async n => ({ downloads, desktop: kind === 'web' ? site : kind === 'hot' ? null : shell })[n] ?? null, ...(kind === 'web' || kind === 'hot' ? { hot } : {}) };
}

export function person(browser, files, sharp) {                 // someone using the planner, noting what they see
  const notes = [], contexts = []; let page;
  const at = sel => page.locator(sel).first(), pause = () => page.evaluate(() => lab.settle());
  const centre = async sel => { await at(sel).evaluate(el => el.scrollIntoView({ block: 'nearest' })); const b = await at(sel).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  const frames = n => page.evaluate(async n => { for (; n--;) { await lab.run(16); await new Promise(ok => lab.real.raf(ok)); } }, n);   // the browser settles its scrolling once per real frame
  const evenOut = () => page.evaluate(() => { const s = document.querySelector('#scroll'); s.scrollTop = Math.floor(s.scrollTop / 50) * 50; });   // where a page scrolls to its very end varies by a pixel or two between runs
  const me = {
    notes, get page() { return page; }, close: () => Promise.all(contexts.map(c => c.close())),
    async open(state, { now = NOW, size = [1204, 650], claude = 'windows', full = false } = {}) {
      const context = await browser.newContext({ viewport: { width: size[0], height: size[1] }, deviceScaleFactor: sharp ? 2 : 1, locale: 'en-CA', timezoneId: 'America/Toronto' }); contexts.push(context); page = await context.newPage(); page.setDefaultTimeout(4000);
      page.on('pageerror', e => notes.push({ name: 'error', text: String(e) })); page.on('console', m => { if (['error', 'warning'].includes(m.type()) && !/Failed to load/.test(m.text())) notes.push({ name: 'console', text: m.text() }); });
      await context.route('**/*', r => { const u = new URL(r.request().url()), f = files[u.pathname.slice(1)]; return u.host === 'planner.test' && f ? r.fulfill({ body: f, contentType: u.pathname.endsWith('.js') ? 'text/javascript' : 'text/html; charset=utf-8' }) : u.protocol === 'data:' ? r.continue() : r.abort(); });
      await page.addInitScript(control, { start: now, state, claude, full }); await page.goto('https://planner.test/index.html'); await page.waitForFunction(() => document.querySelector('#bg').dataset.on, null, { polling: 50, timeout: 20000 }); await page.addStyleTag({ content: '*{will-change:auto!important}' }); await me.run(1000);   // moving layers keep their old pixels, which differ from run to run
    },
    async again(state, options) { const kept = state ?? await page?.evaluate(() => localStorage.getItem('lily-planner-2027')); await me.open(kept ?? null, options); return me; },
    async run(ms) { await page.evaluate(ms => lab.run(ms), ms); await pause(); }, leap: ms => page.evaluate(ms => lab.leap(ms), ms), real: ms => page.waitForTimeout(ms),
    tap: sel => at(sel).evaluate(el => el.click()), key: k => page.keyboard.press(k),
    async type(sel, text) { await page.focus(sel); await page.keyboard.press('End'); await page.keyboard.type(text); },
    fill: (sel, v) => at(sel).evaluate((el, v) => { el.value = v; for (const e of ['input', 'change']) el.dispatchEvent(new Event(e, { bubbles: true })); }, v),
    submit: form => at(`[data-form=${form}]`).evaluate(f => f.requestSubmit()), file: async (sel, name, mimeType, body) => { await at(sel).setInputFiles({ name, mimeType, buffer: Buffer.from(body) }); await page.waitForTimeout(120); await pause(); },
    async press(sel, { hold } = {}) { const [x, y] = await centre(sel); await page.mouse.move(x, y); await page.mouse.down(); if (!hold) await page.mouse.up(); },
    async drag(sel, dx, dy, { undo, quick, slow } = {}) {
      await evenOut(); const [x, y] = await centre(sel), n = quick ? 5 : slow ? 40 : 16; await page.mouse.move(x, y); await page.mouse.down();
      for (let i = 1; i <= n; i++) { await page.mouse.move(x + dx * i / n, y + dy * i / n); await frames(1); } if (!quick) await frames(25); await evenOut(); await me.snap('holding ' + sel); if (undo) await page.keyboard.press('Escape'); await page.mouse.up(); await page.waitForTimeout(5); await evenOut();
    },
    touch: (sel, wait, moves) => at(sel).evaluate(async (el, [wait, moves]) => { const r = el.getBoundingClientRect(), x = r.left + (el.id ? 6 : r.width / 2), y = r.top + (el.id ? r.height - 6 : r.height / 2), fire = (type, dx = 0, dy = 0) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: x + dx, clientY: y + dy })); fire('pointerdown'); await lab.run(wait); for (const [dx, dy] of moves) for (let i = 1; i < 9; i++) { fire('pointermove', dx * i / 8, dy * i / 8); await lab.run(16); } await lab.run(200); fire('pointerup', ...(moves.at(-1) || [])); }, [wait, moves]),
    poke: () => page.evaluate(() => { const b = document.querySelector('#teddy button'); for (const [t, w] of [['pointerdown', b], ['pointerup', window]]) w.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, clientX: 300, clientY: 500 })); }),
    lift: () => page.evaluate(async () => { const fire = (w, t, x, y) => w.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, clientX: x, clientY: y })); fire(document.querySelector('#teddy button'), 'pointerdown', 300, 500); fire(window, 'pointermove', 420, 220); await lab.run(300); fire(window, 'pointerup', 420, 220); }),
    async value(name, f, arg) { notes.push({ name, text: JSON.stringify(await page.evaluate(f, arg), null, 1) }); },
    async snap(name, { saved = false, shot = true } = {}) {
      await pause(); const text = await page.evaluate(saved => [lab.look(), ...lab.log.splice(0), saved ? JSON.stringify(JSON.parse(localStorage.getItem('lily-planner-2027')), null, 1) : ''].join('\n'), saved);
      await page.evaluate(() => { for (const s of document.adoptedStyleSheets) s.disabled = true; });   // the live blur; glass.mjs checks the still one
      notes.push({ name, text, shot: shot ? await page.screenshot({ animations: 'disabled' }) : null }); await page.evaluate(() => { for (const s of document.adoptedStyleSheets) s.disabled = false; });
    }
  }; return me;
}
