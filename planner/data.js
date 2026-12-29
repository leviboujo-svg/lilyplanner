// Everything the planner knows: dates, starting content, saving, workouts, school steps, calendar files, day planning.
/* ---- small helpers every file shares ---- */
const times = (n, f) => Array.from({ length: n }, (_, i) => f(i)), clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), byId = (L, id) => L.find(x => x.id === id);
const make = (tag, props) => Object.assign(document.createElement(tag), props), seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const stops = (gradient, ...L) => { for (const [at, colour] of L) gradient.addColorStop(at, colour); return gradient; }, dot = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
// f gets 0 to 1 over so many milliseconds, until it returns false
function glide(ms, f) { const t0 = performance.now(), go = t => { const k = clamp((t - t0) / ms, 0, 1); if (f(k) !== false && k < 1) requestAnimationFrame(go); }; requestAnimationFrame(go); }
// follows the pointer until it is let go; gives back a way to stop sooner
function track(move, done) { const on = { pointermove: move, pointerup: e => { stop(); done(e); }, pointercancel: e => { stop(); done(e); } }, stop = () => { for (const k in on) removeEventListener(k, on[k]); }; for (const k in on) addEventListener(k, on[k]); return stop; }

const pad = n => String(n).padStart(2, '0'), uid = () => Math.random().toString(36).slice(2, 9);
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const day = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const shift = (s, n) => { const d = day(s); d.setDate(d.getDate() + n); return iso(d); };
const gap = (a, b) => Math.round((day(b) - day(a)) / 864e5);
const today = () => iso(new Date()), minutes = d => d.getHours() * 60 + d.getMinutes(), nowMin = () => minutes(new Date());
const SHORT = { month: 'short', day: 'numeric' }, LONG = { month: 'long', day: 'numeric' };
const say = (s, o = { weekday: 'long', ...LONG }) => day(s).toLocaleDateString('en-CA', o);
const sunday = s => shift(s, -day(s).getDay()), week = s => times(7, i => shift(s, i)), dates = s => `${say(s, SHORT)} to ${say(shift(s, 6), SHORT)}`, monthLength = d => new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
const capital = s => s[0].toUpperCase() + s.slice(1);
const clock = m => `${(m / 60 | 0) % 12 || 12}:${pad(m % 60)}${m < 720 || m >= 1440 ? ' am' : ' pm'}`;
const mins = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; }, hhmm = m => `${pad(m / 60 | 0)}:${pad(m % 60)}`;
const DOW = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// One page per tab: 24 columns by 24 rows, [column, row, width, height]. Row height follows the window, so a page fills it exactly.
const HOME = {
  today: { tasks: [0, 0, 6, 12], score: [0, 12, 6, 12], small: [6, 0, 10, 10], gym: [6, 10, 6, 14], tests: [12, 10, 4, 14], count: [16, 0, 4, 8], coach: [16, 8, 4, 16], plan: [20, 0, 4, 24] },
  month: { cal: [0, 0, 14, 24], school: [14, 0, 10, 10], routine: [14, 10, 6, 10], ics: [14, 20, 6, 4], split: [20, 10, 4, 14] },
  study: { date: [0, 0, 24, 4], study: [0, 4, 24, 14], bunch: [0, 18, 24, 6] },
  goals: { goals: [0, 0, 14, 16], check: [0, 16, 8, 8], backup: [8, 16, 6, 8], vision: [14, 0, 10, 24] }
};
// Order and size for narrow windows, where widgets stack and the page scrolls.
const LAYOUT = {
  today: [['tasks', 4, 6], ['small', 6, 6], ['score', 4, 6], ['plan', 4, 11], ['gym', 4, 6], ['count', 4, 4], ['coach', 4, 5], ['tests', 4, 7]],
  month: [['cal', 8, 11], ['school', 6, 5], ['routine', 4, 7], ['split', 4, 6], ['ics', 4, 4]],
  study: [['date', 8, 2], ['study', 8, 11], ['bunch', 8, 6]],
  goals: [['goals', 8, 13], ['vision', 6, 8], ['check', 4, 5], ['backup', 4, 5]]
};
// Where widgets sit: a fine grid of 24 columns (12 or 6 in narrow windows, each remembered on its own) and rows.
const hits = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
function spot(it, taken, cols) { for (let y = 0; ; y++) for (let x = 0; x + it.w <= cols; x++) { const t = { ...it, x, y }; if (!taken.some(o => hits(t, o))) return t; } }
function gridOf(tab, cols) {
  const all = S.grid[tab] ||= {}, had = (all[cols] || []).filter(i => HOME[tab][i.id]), wide = cols === 24;
  if (wide && !had.length) return all[cols] = Object.entries(HOME[tab]).map(([id, [x, y, w, h]]) => ({ id, x, y, w, h }));
  for (const [id, w, r] of LAYOUT[tab]) if (!had.some(i => i.id === id)) { const q = HOME[tab][id]; had.push(spot({ id, w: wide ? q[2] : cols === 12 && w <= 4 ? 6 : cols, h: wide ? q[3] : r * 2 }, had, cols)); }
  return all[cols] = had;
}
// Put one widget at a place; anything in the way trades places if it fits, or else moves down.
function arrange(L0, it, swap) {
  const from = L0.find(i => i.id === it.id), done = [it]; let free = swap;
  for (const o of L0.filter(i => i.id !== it.id).sort((a, b) => a.y - b.y || a.x - b.x)) {
    let n = { ...o };
    if (free && hits(n, it)) { const t = { ...n, x: from.x, y: from.y }; if (t.w <= from.w && !hits(t, it) && !L0.some(i => i.id !== it.id && i.id !== o.id && hits(t, i))) { n = t; free = false; } }
    for (let c; (c = done.find(i => hits(i, n)));) n.y = c.y + c.h; done.push(n);
  }
  return done;
}
// The gentlest way to make room for `it`, like the iPhone: each widget in the way goes to its nearest opening, trades places, or moves down, whichever disturbs the page least.
function makeRoom(L0, it, cw, rowH, cols, stepX, swap) {
  const far = L => L.reduce((s, n) => { const o = L0.find(i => i.id === n.id); return n.id === it.id ? s : s + Math.hypot((n.x - o.x) * cw, (n.y - o.y) * rowH) ** 3; }, 0) ** (1 / 3);   // cubed, so nobody gets sent far away on their own
  const others = L0.filter(i => i.id !== it.id), hit = others.filter(o => hits(o, it)).sort((a, b) => a.y - b.y || a.x - b.x); if (!hit.length) return { L: [it, ...others], cost: 0 };
  const near = [it, ...others.filter(o => !hits(o, it))], floor = Math.max(...L0.map(i => i.y + i.h), it.y + it.h);
  for (const o of hit) {
    let best = null, bd = Infinity;
    for (let y = 0; y <= floor; y += 2) { const dy = Math.abs(y - o.y) * rowH; if (dy >= bd) continue; for (let x = 0; x + o.w <= cols; x += stepX) { const q = Math.hypot((x - o.x) * cw, dy); if (q < bd && !near.some(n => hits(n, { ...o, x, y }))) { bd = q; best = { ...o, x, y }; } } }
    near.push(best || { ...o, y: floor });
  }
  return [near, arrange(L0, it, false), ...(swap ? [arrange(L0, it, true)] : [])].map(L => ({ L, cost: far(L) })).sort((a, b) => a.cost - b.cost)[0];
}
const start = () => ({
  v: 1, tasks: [], ticks: {}, score: {}, study: { days: {}, fl: {}, grow: null, log: [], now: null, set: { goal: 120, breaks: 5, len: 15, sound: true } }, blocks: [], events: [], school: [], checks: {}, energy: {}, sets: {}, tests: { lift: [], shuttle: [], rush: [], drag: [] },
  small: [{ id: 's4', n: 'Water' }, { id: 's2', n: 'Move' }, { id: 's1', n: 'Meds' }], habits: 1,
  dates: [{ id: 'd1', n: 'School starts', d: '2027-01-11' }, { id: 'd2', n: 'BMQ (June, day to confirm)', d: '2027-06-01' }],
  routine: [{ id: 'r1', d: 2, n: 'Walk with cousin', t: 1020, m: 60 }, { id: 'r2', d: 3, n: 'Tutoring with cousin', t: 960, m: 60 }, { id: 'r3', d: 3, n: 'Cadets', t: 1110, m: 150 }, { id: 'r4', d: 4, n: 'Cadets', t: 1110, m: 150 }, { id: 'r5', d: 5, n: 'Cadets', t: 1110, m: 150 }],
  split: ['rest', 'lift', 'walk', 'rest', 'rush', 'rest', 'shuttle'],
  goals: [
    { id: 'g1', n: 'An organized school life', s: ['Import my class schedule', 'Add every deadline I know about', 'Pick one spot for studying', 'Look at the week ahead every Sunday'] },
    { id: 'g2', n: 'A steady income', s: ['Update my resume', 'List 10 places I would like to work', 'Send 3 applications', 'Practise 5 interview questions'] },
    { id: 'g3', n: 'Feeling strong and healthy', s: ['Do 3 workouts in one week', 'Try all 4 FORCE tests once', 'Fill in a whole week of habits'] },
    { id: 'g4', n: 'Ready for BMQ', s: ['Ask the recruiting centre what else to expect, such as marches', 'Confirm my start date', 'Meet all 4 FORCE targets in practice'] }
  ].map(g => ({ ...g, s: g.s.map((n, i) => ({ id: g.id + i, n, done: false })) })),
  vision: [], look: { bg: 'princess', lights: 'twinkle', glass: 62, bear: true, motion: true }, grid: {}, fit: 1, remind: false, tab: 'today'
});

const KEY = 'lily-planner-2027';
let canSave = true;
function read() { try { const s = JSON.parse(localStorage.getItem(KEY)); return s?.v === 1 ? mend(s) : start(); } catch { return start(); } }
function mend(s) {                                      // older saves and backups gain anything added since
  const fresh = start(), out = { ...fresh, ...s, look: { ...fresh.look, ...s.look }, study: { ...fresh.study, ...s.study } }; if (!HOME[out.tab]) out.tab = 'today';
  if (!s.habits && s.small) {                           // the first version's little goals become habits; anything ticked or renamed is kept
    const was = { s1: ['Take meds', 'Meds'], s2: ['Move a little', 'Move'] }, used = Object.values(s.ticks || {}).some(k => k.s3);
    out.small = s.small.filter(g => !(g.id === 's3' && g.n === 'Tidy for 10 minutes' && !used)).map(g => was[g.id]?.[0] === g.n ? { ...g, n: was[g.id][1] } : g);
    if (!out.small.some(g => /water/i.test(g.n))) out.small.unshift({ id: 's4', n: 'Water' });
  }
  if (!s.fit) { out.grid = {}; delete out.layout; }   // everything was re-measured to fit one page, so older arrangements start over
  return out;
}
let S = read();
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); canSave = true; } catch { canSave = false; } }

// Pictures are too big for localStorage, so they sit in IndexedDB on this computer.
const Pics = (() => {
  const mem = {}; let db;
  const answer = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const open = () => { const r = indexedDB.open(KEY, 1); r.onupgradeneeded = () => r.result.createObjectStore('pics'); return answer(r); };
  const run = async (mode, f) => answer(f((await (db ||= open())).transaction('pics', mode).objectStore('pics')));
  return { async get(k) { if (mem[k]) return mem[k]; try { return mem[k] = await run('readonly', s => s.get(k)); } catch { } },
    async put(k, v) { mem[k] = v; await run('readwrite', s => s.put(v, k)); }, async del(k) { delete mem[k]; try { await run('readwrite', s => s.delete(k)); } catch { } } };
})();

/* ---- workouts, built around the four FORCE evaluation tests ---- */
const TESTS = {
  lift: { n: 'Sandbag lift', goal: '30 lifts of 20 kg above 1 m', best: 210, ask: 'Time for 30 lifts, like 3:45' },
  shuttle: { n: 'Loaded shuttles', goal: '400 m, every other length with 20 kg', best: 321, ask: 'Time, like 5:40' },
  rush: { n: '20 m rushes', goal: '80 m from lying down', best: 51, ask: 'Seconds, like 55' },
  drag: { n: 'Sandbag drag', goal: '20 m without stopping, carry 1 and pull 4', best: 20, up: true, ask: 'Metres without stopping' }
};
const FOCUS = { lift: 'Sandbag lift', shuttle: 'Loaded shuttles', rush: 'Rushes', drag: 'Sandbag drag', walk: 'Easy walk', rest: 'Rest' };
const PHASES = [['Base', 'Learn the moves with light weight.', '5 to 10 kg'], ['Build', 'Add a little weight or distance each week.', '10 to 15 kg'], ['Sharpen', 'Practise the real tests, with full rests.', '15 to 20 kg']];
const phaseOf = d => d < '2027-03-01' ? 0 : d < '2027-05-01' ? 1 : 2;
const MOVES = {
  lift: [[['Squat holding a light bag', 3, '8'], ['Bag to a bench or table', 3, '6'], ['Row with the bag', 3, '8'], ['Plank', 2, '20 seconds']], [['Squat holding the bag', 3, '10'], ['Bag to 1 m height', 4, '8'], ['Overhead press', 3, '8'], ['Plank', 3, '30 seconds']], [['Bag above 1 m, steady pace', 3, '10'], ['Squat holding the bag', 3, '8'], ['Row with the bag', 3, '10'], ['Plank', 3, '40 seconds']]],
  shuttle: [[['Brisk walk to warm up', 1, '5 minutes'], ['20 m walk with the bag, 20 m without', 3, '4 lengths'], ['Easy jog', 3, '1 minute'], ['Step-ups', 2, '8 each side']], [['Easy jog to warm up', 1, '5 minutes'], ['20 m with the bag, 20 m jog without', 4, '6 lengths'], ['Step-ups with the bag', 3, '8 each side'], ['Side plank', 2, '20 seconds each']], [['Easy jog to warm up', 1, '5 minutes'], ['Shuttles at test pace', 3, '8 lengths'], ['Step-ups with the bag', 3, '10 each side'], ['Easy walk', 1, '5 minutes']]],
  rush: [[['Get down and up slowly', 3, '5'], ['Walk fast for 10 m', 4, '1'], ['Push-ups, on knees is fine', 3, '6'], ['Glute bridge', 3, '10']], [['Get down and up quickly', 3, '6'], ['Rush 10 m from lying down', 5, '1'], ['Push-ups', 3, '8'], ['Lunges', 3, '8 each side']], [['Easy jog to warm up', 1, '5 minutes'], ['Rush 20 m, dropping every 10 m', 4, '1'], ['Push-ups', 3, '10'], ['Lunges', 3, '10 each side']]],
  drag: [[['Walk backwards, sitting low', 3, '10 m'], ['Drag one light bag', 3, '10 m'], ['Deadlift with a light bag', 3, '8'], ['Dead bug', 2, '8 each side']], [['Drag two bags', 4, '10 m'], ['Deadlift with the bag', 3, '8'], ['Carry a bag at your chest', 3, '20 m'], ['Dead bug', 3, '8 each side']], [['Carry one, drag what you can', 3, '20 m'], ['Deadlift with the bag', 3, '10'], ['Wall sit', 3, '30 seconds'], ['Easy walk', 1, '5 minutes']]],
  walk: Array(3).fill([['Easy walk', 1, '30 minutes'], ['Hip and calf stretches', 1, '5 minutes']]), rest: Array(3).fill([])
};
function workout(date) {
  const f = S.split[day(date).getDay()], e = S.energy[date] || 'ok', p = phaseOf(date); let m = MOVES[f][p].map(x => [...x]);
  if (f !== 'rest' && f !== 'walk') { if (e === 'low') m = m.slice(0, 3).map(([n, s, r]) => [n, Math.max(1, s - 1), r]); if (e === 'great') m = m.map(([n, s, r], i) => [n, s > 1 && i < 3 ? s + 1 : s, r]); }
  if (f === 'walk' && e === 'low') m[0][2] = '15 minutes'; if (f === 'walk' && e === 'great') m[0][2] = '45 minutes';
  return { f, e, p, m };
}
const secs = t => { t = String(t).trim(); if (!/^\d+([:.]\d+)?$/.test(t)) return NaN; if (t.includes(':')) { const [a, b] = t.split(':').map(Number); return b < 60 ? a * 60 + b : NaN; } return Number(t); };
const bestOf = k => { const L = S.tests[k].map(x => x.v); return L.length ? (TESTS[k].up ? Math.max : Math.min)(...L) : null; };
const showRes = (k, v) => k === 'drag' ? `${v} m` : k === 'rush' ? `${v} s` : `${v / 60 | 0}:${pad(Math.round(v % 60))}`;

/* ---- school deadlines, split into steps spread over the days left ---- */
const STEPS = { essay: ['Read the instructions and pick an angle', 'Find sources', 'Write an outline', 'Write the first draft', 'Fix it up', 'Final read and hand it in'], exam: ['List what is on it', 'Make summary notes', 'Do practice questions', 'Go over the weak spots', 'Light review, early night'], project: ['Read the instructions and plan', 'Gather what I need', 'Do the first half', 'Do the second half', 'Check it and hand it in'], homework: ['Start it', 'Finish and check it'] };
function splitUp(dl) {
  const names = STEPS[dl.kind], from = today(), left = gap(from, dl.due), span = Math.max(0, left - (dl.kind === 'exam' || left > 3));
  names.forEach((n, i) => S.tasks.push({ id: uid(), dl: dl.id, n: `${n} (${dl.n})`, d: shift(from, Math.round(span * i / (names.length - 1))), done: false }));
}

/* ---- .ics calendars ---- */
function readIcs(text) {
  const out = [], over = []; let e = null, depth = 0;
  const when = (v, p) => { const m = v.match(/^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)\d*(Z?))?/); if (!m) return null; const d = `${m[1]}-${m[2]}-${m[3]}`; if (!m[4] || /VALUE=DATE(;|$)/.test(p)) return { d, t: null }; if (!m[6]) return { d, t: m[4] * 60 + +m[5] }; const x = new Date(Date.UTC(m[1], m[2] - 1, m[3], m[4], m[5])); return { d: iso(x), t: minutes(x) }; };
  for (const l of text.replace(/\r?\n[ \t]/g, '').split(/\r?\n/)) {
    const m = l.match(/^([A-Z-]+)((?:;[^:"]*(?:"[^"]*")?)*):(.*)$/i); if (!m) continue; const [, k0, p, v] = m, k = k0.toUpperCase();
    if (k === 'BEGIN') { if (v === 'VEVENT') e = { x: [] }; else if (e) depth++; continue; }
    if (k === 'END') { if (v === 'VEVENT' && e) { if (e.s && e.n !== undefined && !e.gone) { const o = { id: uid(), u: e.u, n: e.n || 'Busy', d: e.s.d, t: e.s.t, m: 60, x: e.x, r: e.r, last: null }; if (e.e) { const len = gap(e.s.d, e.e.d) * 1440 + (e.e.t || 0) - (e.s.t || 0); if (e.s.t != null) o.m = Math.max(15, Math.min(len, 1440)); else if (len > 1440) o.last = shift(e.e.d, -1); } out.push(o); } if (e.rid) over.push(e); e = null; } else if (e) depth--; continue; }
    if (!e || depth) continue;
    if (k === 'SUMMARY') e.n = v.replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1').slice(0, 120); else if (k === 'UID') e.u = v; else if (k === 'DTSTART') e.s = when(v, p); else if (k === 'DTEND') e.e = when(v, p); else if (k === 'STATUS') e.gone = v === 'CANCELLED';
    else if (k === 'EXDATE') v.split(',').forEach(z => { const w = when(z, p); w && e.x.push(w.d); }); else if (k === 'RECURRENCE-ID') e.rid = when(v, p);
    else if (k === 'RRULE') { const r = Object.fromEntries(v.split(';').map(z => z.split('='))); e.r = { f: r.FREQ, i: +r.INTERVAL || 1, by: r.BYDAY ? r.BYDAY.split(',').map(z => ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'].indexOf(z.slice(-2))) : null, nth: r.BYDAY && /\d/.test(r.BYDAY) ? parseInt(r.BYDAY) : 0, c: +r.COUNT || 0, u: r.UNTIL ? when(r.UNTIL, '').d : null }; }
  }
  for (const o of over) out.find(b => b.u === o.u && b.r)?.x.push(o.rid.d);
  return out;
}
function lands(e, s) {                                  // does this event fall on day s?
  if (!e.r) return e.last ? s >= e.d && s <= e.last : s === e.d;
  if (s < e.d || (e.r.u && s > e.r.u) || e.x.includes(s)) return false;
  const { f, i, by, nth, c } = e.r, a = day(e.d), b = day(s), hit = q => {
    const B = day(q), n = gap(e.d, q);
    if (f === 'DAILY') return n % i === 0 && (!by || by.includes(B.getDay()));
    if (f === 'WEEKLY') { const mon = z => (z.getDay() + 6) % 7, wk = Math.round((n + mon(a) - mon(B)) / 7); return wk % i === 0 && (by || [a.getDay()]).includes(B.getDay()); }
    const mo = (B.getFullYear() - a.getFullYear()) * 12 + B.getMonth() - a.getMonth();
    if (f === 'MONTHLY') { if (mo % i) return false; if (!by) return B.getDate() === a.getDate(); return by.includes(B.getDay()) && (!nth || Math.ceil((nth > 0 ? B.getDate() : monthLength(B) - B.getDate() + 1) / 7) === Math.abs(nth)); }
    return f === 'YEARLY' && B.getMonth() === a.getMonth() && B.getDate() === a.getDate() && (B.getFullYear() - a.getFullYear()) % i === 0;
  };
  if (!hit(s)) return false;
  if (c) { let n = 0; for (let q = e.d; q <= s; q = shift(q, 1)) if (hit(q)) n++; return n <= c; }
  return true;
}

/* ---- one day, put together ---- */
const fixedOn = s => [...S.routine.filter(r => r.d === day(s).getDay()).map(r => ({ ...r, k: 'routine', g: 2 })), ...S.events.filter(e => lands(e, s)).map(e => ({ ...e, k: 'event', g: 3 })), ...S.blocks.filter(b => b.d === s).map(b => ({ ...b, k: 'block', g: 4 }))].sort((a, b) => (a.t ?? -1) - (b.t ?? -1));
const tasksOn = s => S.tasks.filter(t => t.d === s);
const keyOn = s => [...S.dates.filter(x => x.d === s).map(x => ({ n: x.n, g: 1 })), ...S.school.filter(x => x.due === s).map(x => ({ n: `Due: ${x.n}`, g: 5 }))];
function replan(s) {                                    // fit what is left into the free time, four things at most
  const from = s === today() ? Math.max(540, Math.ceil((nowMin() + 5) / 15) * 15) : 540, end = 1290, busy = fixedOn(s).filter(b => b.t != null).map(b => [b.t, b.t + b.m]).sort((a, b) => a[0] - b[0]);
  const left = []; let at = from;
  for (const [i, t] of tasksOn(s).filter(t => !t.done).entries()) {
    const len = t.dl ? 60 : 45; let ok = i < 4; t.t = null;
    for (let moved = true; ok && moved;) { moved = false; for (const [a, b] of busy) if (at < b && at + len > a) { at = b + 15; moved = true; } }
    if (!ok || at + len > end) { left.push(t); continue; } t.t = at; t.m = len; at += len + 15;
  }
  return left;
}
const CHECKS = ['2027-04-01', '2027-07-01', '2027-10-01', '2027-12-27'];

/* ---- the day's score: tasks and habits done, out of all of them ---- */
// Every habit, and every task of a day, has a colour of its own. The first follows the background picture; none are fuchsia.
const TINTS = [[.75, .13], [.82, .11, 55], [.75, .09, 305], [.87, .11, 92], [.82, .09, 165], [.79, .09, 235], [.71, .145, 28], [.7, .1, 280], [.77, .1, 135], [.8, .085, 200], [.77, .13, 75], [.67, .065, 40]];
const tintOf = c => { const [l, k, q] = TINTS[(c ?? 0) % 12], deep = (c ?? 0) % 24 > 11; return `oklch(${deep ? l - .12 : l} ${q == null ? `calc(${k}*var(--k)) var(--h)` : `${k} ${q}`})`; };
function tint(s) {
  const used = new Set(), give = x => { if (x.c == null || used.has(x.c)) { x.c = 0; while (used.has(x.c)) x.c++; } used.add(x.c); };
  S.small.forEach(give); tasksOn(s).forEach(give);
}
// d done out of n; r lists each one as [id, colour, done], finished ones first in the order they were finished
const tally = s => {
  tint(s); const k = S.ticks[s] || {}, r = [...S.small.map(g => [g.id, g.c, k[g.id] || 0]), ...tasksOn(s).map(t => [t.id, t.c, t.done ? t.at || 1 : 0])].sort((p, q) => (p[2] || Infinity) - (q[2] || Infinity) || 0).map(([id, c, at]) => [id, c, at ? 1 : 0]);
  return { d: r.filter(x => x[2]).length, n: r.length, r };
};
const pct = x => !x?.n ? null : x.d >= x.n ? 100 : Math.min(99, Math.round(x.d / x.n * 100));
// Today is counted live. A finished day keeps the score it ended with, even if tasks are moved or habits change later.
const scoreOn = s => s >= today() ? tally(s) : S.score[s];
function record() { S.score[today()] = tally(today()); }
function amend(s, id, on) {                            // a finished day was corrected: on is true, false, or null when removed
  if (s >= today()) return; const x = S.score[s]; if (!x?.r) { S.score[s] = tally(s); return; }
  const i = x.r.findIndex(q => q[0] === id); if (on == null) { if (i >= 0) x.r.splice(i, 1); } else { const c = i >= 0 ? x.r.splice(i, 1)[0][1] : byId([...S.small, ...S.tasks], id)?.c ?? 0, z = x.r.findIndex(q => !q[2]); x.r.splice(on && z >= 0 ? z : x.r.length, 0, [id, c, on ? 1 : 0]); }
  x.n = x.r.length; x.d = x.r.filter(q => q[2]).length;
}
const before = s => { const k = Object.keys(S.score).filter(q => q < s && S.score[q].n).sort().pop(); return k ? { s: k, p: pct(S.score[k]), name: k === shift(s, -1) ? (s === today() ? 'yesterday' : 'the day before') : say(k, LONG) } : null; };
for (const s in S.ticks) if (s < today() && !S.score[s] && Object.keys(S.ticks[s]).length) S.score[s] = tally(s);
