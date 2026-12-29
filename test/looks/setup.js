// Runs before the planner: stops the clock, fixes the dice, fills in made-up plans and stands in for the desktop app.
(() => {
  const RealDate = Date, raf = requestAnimationFrame.bind(window), q = new URLSearchParams(location.search); let at = new RealDate(2027, 2, 10, 10, 20).getTime(), dice = 7;
  window.Date = class extends RealDate { constructor(...a) { a.length ? super(...a) : super(at); } static now() { return at; } };
  window.__later = ms => { at += ms; }; window.__dice = n => { dice = n; }; Math.random = () => (dice = dice * 16807 % 2147483647) / 2147483647;
  // __film(true) collects animation frames; __film(n) then plays n of them, a sixtieth of a second each
  let film = null, now = 0; window.requestAnimationFrame = f => film ? film.push(f) : raf(f);
  window.__film = n => { if (n === true) { film = []; now = 1000; } else if (!n) film = null; else while (n--) { const L = film; film = []; now += 16.7; L.forEach(f => f(now)); } };
  const every = setInterval; window.setInterval = (f, ms) => ms > 9000 ? 0 : every(f, ms);   // the half-minute refresh would restart animations at odd moments
  // WebKit on Windows has no date and time inputs, so there the planner's own pickers would never open
  const kind = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'type'); Object.defineProperty(HTMLInputElement.prototype, 'type', { ...kind, get() { const a = this.getAttribute('type'); return a === 'date' || a === 'time' ? a : kind.get.call(this); } });
  const ok = async () => { };
  window.claude = { use: async n => n === 'downloads' ? { save: ok } : n === 'desktop' ? { app: { dock: { setIcon: ok, setBadge: ok } }, os: { platform: async () => q.get('os') || 'darwin' }, window: { setOptions: ok }, permissions: { request: async () => ({ notifications: 'granted' }) }, notification: { show: ok } } : null };
  if (localStorage.length || q.has('new')) return;
  const day = n => { const d = new Date(2027, 2, n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }, T = day(10), ticks = {}, score = {}, days = {};
  for (let i = 1; i < 10; i++) { ticks[day(i)] = Object.fromEntries(['s4', 's2', 's1'].filter((_, j) => (i + j) % 3).map(k => [k, 1])); score[day(i)] = { n: 6, d: i === 4 ? 6 : 1 + i % 5, r: [] }; if (i % 3) days[day(i)] = i * 1900; }
  ticks[T] = { s4: 1 }; days[T] = 3600 * 1.6;
  localStorage.setItem('lily-planner-2027', JSON.stringify({ v: 1, habits: 1, fit: 1, tab: q.get('tab') || 'today', look: { bg: 'princess', lights: 'twinkle', glass: 62, bear: false, motion: true },
    tasks: [['Read chapter four', 1], ['Email the tutor', 0, 840], ['Pack gym bag', 0], ['Tidy the desk', 0], ['A much longer task that has to wrap or be cut short somehow', 0]].map(([n, done, t], i) => ({ id: 't' + i, n, d: T, done: !!done, ...(t ? { t, m: 30 } : {}) })).concat([{ id: 'old', n: 'Left over', d: day(8), done: false }, ...[1, 2, 3].map(i => ({ id: 'e' + i, n: `Draft part ${i} (History essay)`, d: day(11 + i), done: i === 1, dl: 'x1' }))]),
    school: [{ id: 'x1', n: 'History essay', kind: 'essay', due: day(18) }, { id: 'x2', n: 'Biology exam', kind: 'exam', due: day(11) }],
    blocks: [{ id: 'b1', n: 'Dentist', d: T, t: 690, m: 60 }], events: [{ id: 'v1', u: 'v1', n: 'Band practice', d: day(12), t: 900, m: 60 }], tests: { lift: [{ d: T, v: 260 }], shuttle: [], rush: [{ d: T, v: 49 }], drag: [] },
    split: ['rest', 'lift', 'walk', 'lift', 'rush', 'rest', 'shuttle'], ticks, score, study: { days, fl: {}, grow: null, log: [], now: null, set: { goal: 120, breaks: 5, len: 15, sound: false } } }));
})();
