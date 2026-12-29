// Screens, widgets, dragging and resizing, tabs, looks, and the desktop app hooks.
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
const svg = p => `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="${p}"/></svg>`;
const I = { x: svg('M5 5l10 10M15 5L5 15'), l: svg('M12.500 4L6.500 10l6 6'), r: svg('M7.500 4l6 6-6 6'), p: svg('M10 3.500v13M3.500 10h13'), v: svg('M3.500 10.500l4.500 4.500 9-10') };
const ic = (act, label, icon, data = '', cls = '') => `<button class="ic ${cls}" data-act="${act}" ${data} aria-label="${esc(label)}" title="${esc(label)}">${icon}</button>`;
const tick = (act, id, on, html, extra = '', right = '', c) => `<li ${c == null ? '' : `style="--pink:${tintOf(c)}"`} class="tick ${on ? 'on' : ''} ${just === id ? 'just' : ''}"><button class="box" data-act="${act}" data-id="${id}" ${extra} role="checkbox" aria-checked="${!!on}" aria-label="Done">${I.v}</button><span class="tx">${html}</span>${right}</li>`;
const more = new Set(), plus = (k, w, label) => ic('more', more.has(k) ? 'Close' : label, more.has(k) ? I.x : I.p, `data-k="${k}" data-w="${w}"`);   // forms stay tucked away until asked for
const s$ = t => `<span class="s">${esc(t)}</span>`;
let cur = today(), just = null, monthAt = today().slice(0, 8) + '01', smallAt = monthAt, weekOf = null, slide = '', coach = { t: '', busy: false }, caps = {}, left = 0, editing = false, adding = false, scoreAt = 0, shown = 0, ringRun = 0, lit = [];
if (monthAt < '2027-01-01') monthAt = '2027-01-01'; // the calendar opens on 2027, the goals grid on the real month

/* ---- the day's ring: one colour, filled to the share of the day that is done ---- */
const slices = x => x?.n && x.d ? [{ id: 'all', c: 0, a: 0, b: x.d / x.n }] : [];
function ringArt(list, R, w) {                          // R: middle of the ring, w: its width; drawn in a box just big enough
  const c0 = R + w / 2, whole = 2 * Math.PI * R, live = list.filter(s => s.b - s.a > .0005), end = live.length ? live[live.length - 1].b : 0, closed = end > .999, nick = Math.min(1.4, w / 9);
  const cap = (t, c) => `<circle cx="${c0 + R * Math.sin(t * 2 * Math.PI)}" cy="${c0 - R * Math.cos(t * 2 * Math.PI)}" r="${w / 2}" fill="${tintOf(c)}"/>`;
  return `<circle class="tr" cx="${c0}" cy="${c0}" r="${R}" stroke-width="${w}"/>${live.length && !closed ? cap(0, live[0].c) + cap(end, live[live.length - 1].c) : ''}${live.map((s, i) => { const cut = i < live.length - 1 || (closed && live.length > 1) ? nick : 0, len = Math.max(.01, (s.b - s.a) * whole - cut); return `<circle class="pr" cx="${c0}" cy="${c0}" r="${R}" stroke-width="${w}" stroke="${tintOf(s.c)}" stroke-dasharray="${len} ${whole * 2}" transform="rotate(${s.a * 360 - 90} ${c0} ${c0})">${s.n ? `<title>${esc(s.n)}</title>` : ''}</circle>`; }).join('')}`;
}

/* ---- widgets ---- */
const W = {
  tasks: { t: () => cur === today() ? 'Today' : say(cur, { weekday: 'long' }), o: 0, h: () => `${cur !== today() ? '<button class="btn q" data-act="now">Today</button>' : ''}${ic('day', 'Day before', I.l, 'data-n="-1"')}${ic('day', 'Day after', I.r, 'data-n="1"')}`, r() {
    const list = tasksOn(cur), open = list.filter(t => !t.done).length, late = cur === today() ? S.tasks.filter(t => t.d < cur && !t.done) : [];
    return `<div class="mut">${say(cur, { month: 'long', day: 'numeric' })}${list.length ? `, ${list.length - open} of ${list.length} done${list.length > 5 ? '. Could one wait?' : ''}` : ''}</div>
    <ul class="${list.length > 5 ? 'snug' : ''}">${list.map(t => tick('task', t.id, t.done, `<span title="${esc(t.n)}">${s$(t.n)}</span>`, '', `${t.t != null && !t.done ? `<span class="tag">${clock(t.t)}</span>` : ''}${ic('deltask', 'Remove', I.x, `data-id="${t.id}"`, 'x')}`, t.c)).join('') || '<li class="empty">Nothing yet. Three things is a full day.</li>'}</ul>
    ${late.length ? `<button class="btn q" data-act="carry">Bring over ${late.length} unfinished</button>` : ''}
    <form class="add" data-form="task"><input id="f-task" name="n" placeholder="Add a task" aria-label="New task" maxlength="140" autocomplete="off" required><button class="btn">Add</button></form>`; } },
  small: { t: () => 'Daily habits', o: 6, h: () => `<span class="mut">${say(smallAt, { month: 'short', year: 'numeric' })}</span>${ic('smonth', 'Month before', I.l, 'data-n="-1"')}${ic('smonth', 'Month after', I.r, 'data-n="1"')}<button class="btn q" data-act="hedit" aria-pressed="${editing}">${editing ? 'Done' : 'Edit'}</button>${S.small.length < 12 ? `<button id="plus" class="ic" data-act="hadd" aria-label="Add habit" title="Add habit">${I.p}</button>` : ''}`,
    fit(el) {                                           // the biggest squares that show every habit without scrolling
      const bd = $('.body', el), box = $('#habs', el), n = box.children.length; if (!n) return; const cs = getComputedStyle(bd), w = bd.clientWidth - parseFloat(cs.paddingLeft) * 2, ht = bd.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom), g = 8, first = day(smallAt), rows = Math.ceil((first.getDay() + new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate()) / 7), head = editing ? 72 : 57; let best = [0, 1];
      for (let c = 1; c <= n; c++) { const k = Math.ceil(n / c), q = Math.min(((w - g * (c - 1)) / c - 18 - 12) / 7, ((ht - g * (k - 1)) / k - head - (rows - 1) * 2) / rows); if (q > best[0]) best = [q, c]; }
      box.style.setProperty('--sq', Math.max(9, Math.min(34, Math.floor(best[0] * 2) / 2)) + 'px'); box.style.setProperty('--c', best[1]);
    }, r() {
    const m = day(smallAt), n = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate(), t = today(), here = t.slice(0, 7) === smallAt.slice(0, 7);
    const month = g => `${'SMTWTFS'.split('').map(c => `<b>${c}</b>`).join('')}${'<i class="gap"></i>'.repeat(m.getDay())}${Array.from({ length: n }, (_, i) => { const d = smallAt.slice(0, 8) + pad(i + 1), on = !!S.ticks[d]?.[g.id], c = `sq ${on ? 'fill' : ''} ${d === t ? 'now' : ''} ${d > t ? 'late' : ''} ${just === d + g.id ? 'just' : ''}`;
      return editing ? `<button class="${c}" data-act="hday" data-d="${d}" data-id="${g.id}" aria-pressed="${on}" ${d > t ? 'disabled' : ''} aria-label="${esc(g.n)}, ${say(d, { month: 'long', day: 'numeric' })}"></button>` : `<i class="${c}"></i>`; }).join('')}`;
    const cards = S.small.map(g => { const c = 'hab', col = `style="--g:${tintOf(g.c)}"`, on = !!S.ticks[t]?.[g.id], sum = Object.keys(S.ticks).filter(k => k.startsWith(smallAt.slice(0, 7)) && S.ticks[k][g.id]).length;
      return editing ? `<div class="${c}" ${col}><span class="row"><input id="f-h-${g.id}" data-ch="hname" data-id="${g.id}" value="${esc(g.n)}" maxlength="30" aria-label="Habit name">${ic('delsmall', `Remove ${g.n}`, I.x, `data-id="${g.id}"`)}</span><span class="mon">${month(g)}</span></div>`
        : `<button ${col} class="${c} ${just === t + g.id ? 'yay' : ''}" data-act="habit" data-id="${g.id}" aria-pressed="${on}" ${here ? '' : 'disabled'} aria-label="${esc(g.n)}: ${on ? 'done' : 'not done'} today, ${sum} days this month"><span class="hn">${esc(g.n)}</span><span class="mon">${month(g)}</span></button>`; }).join('');
    return `<div id="habs" class="${slide}">${cards || (adding ? '' : '<p class="empty">Press + to add your first habit.</p>')}${adding ? '<form class="hab" data-form="small"><label for="f-small" class="hn">New habit</label><input id="f-small" name="n" placeholder="Read, stretch" maxlength="30" autocomplete="off" required><span class="row"><button class="btn">Add</button><button type="button" class="btn q" data-act="hadd">Cancel</button></span></form>' : ''}</div>`; } },
  score: { t: () => cur === today() ? 'Today so far' : 'How it went', o: -5,
    fit(el) { const bd = $('.body', el), w = bd.clientWidth - 28, side = w >= 440, q = side ? Math.min(w * .3, bd.clientHeight - 20) : Math.min(w * .5, bd.clientHeight - 118); $('#score', el).classList.toggle('side', side); $('#score', el).style.setProperty('--ring', Math.max(76, Math.min(230, q)) + 'px'); }, r() {
    const x = scoreOn(cur), p = pct(x), b = before(cur), wk = shift(cur, -day(cur).getDay() + 7 * scoreAt), best = Object.keys(S.score).filter(k => S.score[k].n).sort((m, n) => pct(S.score[n]) - pct(S.score[m]) || (m < n ? 1 : -1))[0];
    let line = '';
    if (p == null) line = cur < today() ? 'Nothing was tracked this day.' : 'Add a task or a habit to start.';
    else if (cur > today()) line = `${x.n} things lined up.`;
    else if (!b) line = cur === today() ? 'This is the score to beat tomorrow.' : '';
    else if (p > b.p) line = `Ahead of ${b.name}'s ${b.p}%`;
    else if (cur < today()) line = `${b.name[0].toUpperCase() + b.name.slice(1)} was ${b.p}%`;
    else if (p === 100) line = `Perfect again, same as ${b.name}`;
    else { let k = 1; while (x.d + k < x.n && pct({ d: x.d + k, n: x.n }) <= b.p) k++; line = `${k} more to ${b.p === 100 ? 'match' : 'beat'} ${b.name}'s ${b.p}%`; }
    return `<div id="score"><div class="big1"><div class="ring ${p === 100 ? 'full' : ''}" role="img" aria-label="${p == null ? 'No score' : `${p} percent done`}"><svg viewBox="0 0 120 120"></svg><div class="pc"><b><span>${p ?? 0}</span><small>%</small></b><i>${x?.n ? `${x.d} of ${x.n}` : ''}</i></div></div><div class="say"><p>${line}</p>${best ? `<span class="mut">Best day: ${pct(S.score[best])}%, ${say(best, { month: 'short', day: 'numeric' })}</span>` : ''}</div></div>
    <div class="past"><div class="row"><span class="mut sp">${say(wk, { month: 'short', day: 'numeric' })} to ${say(shift(wk, 6), { month: 'short', day: 'numeric' })}</span>${ic('sweek', 'Week before', I.l, 'data-n="-1"')}${ic('sweek', 'Week after', I.r, 'data-n="1"')}</div>
    <div class="wkr ${slide}">${Array.from({ length: 7 }, (_, i) => shift(wk, i)).map(s => { const q = s > today() ? null : pct(scoreOn(s)); return `<button data-act="sday" data-d="${s}" class="${s === cur ? 'sel' : ''} ${q === 100 ? 'full' : ''}" aria-label="${say(s)}${q == null ? '' : `, ${q} percent`}"><span>${'SMTWTFS'[day(s).getDay()]} <b>${+s.slice(8)}</b></span><svg viewBox="0 0 40 40">${ringArt(s > today() ? [] : slices(scoreOn(s)), 16.5, 7)}</svg><em>${q == null ? '' : q + '%'}</em></button>`; }).join('')}</div></div></div>`; },
    after(el) {                                         // the ring fills from where it last was, and the number counts along
      const x = scoreOn(cur), p = pct(x) ?? 0, art = $('.ring svg', el), n = $('.pc span', el), run = ++ringRun, t0 = performance.now(), was = lit, from = shown, now = slices(x).map(s => ({ ...s, n: [...S.small, ...S.tasks].find(q => q.id === s.id)?.n }));
      const old = Object.fromEntries(was.map(s => [s.id, s])), moves = now.map(s => ({ ...s, a0: old[s.id]?.a ?? s.a, b0: old[s.id]?.b ?? s.a }));
      was.filter(s => !now.some(q => q.id === s.id)).forEach(s => moves.push({ ...s, a0: s.a, b0: s.b, b: s.a })); moves.sort((q, z) => q.a0 - z.a0 || q.a - z.a);   // undone slices shrink away
      lit = now; shown = p;
      const put = e => { n.textContent = Math.round(from + (p - from) * e); art.innerHTML = ringArt(e === 1 ? now : moves.map(s => ({ ...s, a: s.a0 + (s.a - s.a0) * e, b: s.b0 + (s.b - s.b0) * e })), 53, 14); };
      if (Scene.still() || (from === p && moves.every(s => s.a === s.a0 && s.b === s.b0))) return put(1);
      put(0); const go = q => { if (run !== ringRun || !n.isConnected) return; const k = Math.min(1, Math.max(0, q - t0) / 900); put(1 - (1 - k) ** 4); if (k < 1) requestAnimationFrame(go); }; requestAnimationFrame(go);
    } },
  plan: { t: () => 'Day plan', o: -8, h: () => plus('plan', 'plan', 'Add to the plan'), r() {
    const a = 7, z = 22, H = 100 / (z - a), wo = fixedOn(cur), tk = tasksOn(cur).filter(t => t.t != null), y = m => (Math.max(a * 60, Math.min(m, z * 60)) - a * 60) / 60 * H;
    const all = [...wo.filter(b => b.t != null), ...tk.map(t => ({ ...t, k: 'task', g: 1, tint: tintOf(t.c) }))].sort((p, q) => p.t - q.t); let end = -1, col = 0;
    const blks = all.map((b, i) => { col = b.t < end ? col + 1 : 0; end = Math.max(end, b.t + b.m); return `<div class="blk g${b.g} ${b.done ? 'dn' : ''}" style="${b.tint ? `--g:${b.tint};` : ''}top:${y(b.t)}%;height:calc(${y(b.t + b.m) - y(b.t)}% - 2px);left:${3 + col * 18}px;animation-delay:${i * 40}ms" title="${esc(b.n)}, ${clock(b.t)}"><b>${esc(b.n)}</b>${b.k === 'block' ? ic('delblock', 'Remove', I.x, `data-id="${b.id}"`, 'x') : ''}</div>`; }).join('');
    const free = wo.filter(b => b.t == null), now = nowMin();
    return `<button class="btn" data-act="replan">Replan my day</button>${left ? `<p>${left} did not fit. <button class="btn q" data-act="tomorrow">Move to tomorrow</button></p>` : ''}${free.map(b => `<p><span class="tag">All day</span> ${esc(b.n)}</p>`).join('')}
    <div id="plan">${Array.from({ length: z - a + 1 }, (_, i) => `<div class="hr" style="top:${i * H}%"><span>${(a + i) % 12 || 12} ${a + i < 12 ? 'am' : 'pm'}</span></div>`).join('')}${blks}${cur === today() && now > a * 60 && now < z * 60 ? `<div id="nowl" style="top:${y(now)}%"></div>` : ''}</div>
    ${more.has('plan') ? '<form class="add wrapf" data-form="block" data-more="plan"><input id="f-bn" name="n" placeholder="What" aria-label="What" maxlength="80" autocomplete="off" required><input id="f-bt" name="t" type="time" value="16:00" aria-label="Start" required><button class="btn">Add</button></form>' : ''}`; } },
  gym: { t: () => 'Workout', o: 10, r() {
    const { f, e, p, m } = workout(cur), k = S.sets[cur] || {};
    return `<div class="row wrap"><b>${FOCUS[f]}</b><span class="tag">${PHASES[p][0]}</span></div>${f === 'rest' ? '<p class="empty">No workout today. Rest is part of training.</p>' : `<p class="mut">${f === 'walk' ? 'Keep it at a pace where you can talk.' : `${PHASES[p][1]} Bag: ${PHASES[p][2]}.`}</p>
    <div class="seg" role="group" aria-label="Energy">${[['low', 'Low'], ['ok', 'Okay'], ['great', 'Great']].map(([v, n]) => `<button data-act="energy" data-v="${v}" aria-pressed="${e === v}">${n}</button>`).join('')}</div>
    <ul>${m.map(([n, s, r], i) => tick('set', f + i, k[f + i], `${s$(n)} <span class="mut">${s > 1 ? `${s} × ` : ''}${r}</span>`)).join('')}</ul><p class="mut last">Stop if something hurts.</p>`}`; } },
  count: { t: () => 'Coming up', o: 14, h: () => plus('count', 'count', 'Add a date'), r: () => `<div class="soon">${S.dates.map(x => [x, gap(today(), x.d)]).filter(([, n]) => n >= 0).sort((a, b) => a[1] - b[1]).map(([x, n]) => `<div class="row"><span class="sp"><b class="big">${n}</b> <span class="mut">${n === 1 ? 'day' : 'days'} to</span><br>${esc(x.n)}</span>${ic('deldate', 'Remove', I.x, `data-id="${x.id}"`, 'x')}</div>`).join('') || '<p class="empty">Add something to look forward to.</p>'}</div>
    ${more.has('count') ? '<form class="add wrapf" data-form="date" data-more="count"><input id="f-dn" name="n" placeholder="What" aria-label="What" maxlength="60" autocomplete="off" required><input id="f-dd" name="d" type="date" aria-label="Date" required><button class="btn">Add</button></form>' : ''}` },
  coach: { t: () => 'Mini coach', o: -4, r: () => caps.sample ? `<div class="row wrap">${[['What first?', 'What should I do first?'], ['Easier workout', 'Make my workout easier'], ['Pep talk', 'Give me a pep talk']].map(([n, q]) => `<button class="btn q" data-act="ask" data-q="${q}" ${coach.busy ? 'disabled' : ''}>${n}</button>`).join('')}</div>${coach.t ? `<div id="say" aria-live="polite">${esc(coach.t)}</div>` : ''}
    <form class="add" data-form="ask"><input id="f-ask" name="q" placeholder="Ask me" aria-label="Question" maxlength="300" autocomplete="off" required><button class="btn" ${coach.busy ? 'disabled' : ''}>Ask</button></form>` : '<p class="empty">The coach works when the planner is open in Claude or installed as an app.</p>' },
  tests: { t: () => 'FORCE tests', o: -12, r: () => `${Object.entries(TESTS).map(([k, t]) => { const L = S.tests[k], b = L.length ? (t.up ? Math.max : Math.min)(...L.map(x => x.v)) : null, pc = b == null ? 0 : Math.min(100, t.up ? b / t.best * 100 : t.best / b * 100);
    return `<div class="item" title="${t.goal}${t.up ? '' : ` in ${showRes(k, t.best)}`}"><div class="row"><span class="sp">${t.n}</span><b class="mut">${b == null ? `Goal ${showRes(k, t.best)}` : pc >= 100 ? `${showRes(k, b)}, met` : `${showRes(k, b)} / ${showRes(k, t.best)}`}</b>${L.length ? ic('undotest', 'Remove the last result', I.x, `data-id="${k}"`, 'x') : ''}</div><div class="bar" style="--p:${pc}%"><i></i></div></div>`; }).join('')}
    <form class="add wrapf" data-form="test"><select id="f-tk" name="k" aria-label="Test">${Object.entries(TESTS).map(([k, t]) => `<option value="${k}">${t.n}</option>`).join('')}</select><input id="f-tv" name="v" placeholder="Like 3:45" aria-label="Result" autocomplete="off" required><button class="btn">Save</button></form>` },

  cal: { t: () => weekOf ? `Week of ${say(weekOf, { month: 'long', day: 'numeric' })}` : say(monthAt, { month: 'long', year: 'numeric' }), o: 0,
    h: () => `${weekOf ? '<button class="btn q" data-act="mback">Whole month</button>' : ''}${ic('cal', 'Back', I.l, 'data-n="-1"')}${ic('cal', 'Forward', I.r, 'data-n="1"')}`, r() {
      const t = today(), names = d => DOW[day(d).getDay()].slice(0, 3);
      if (weekOf) return `<div class="cal wk ${slide}">${Array.from({ length: 7 }, (_, i) => shift(weekOf, i)).map(d => `<span class="dn">${names(d)}</span>`).join('')}${Array.from({ length: 7 }, (_, i) => shift(weekOf, i)).map(d => `<button class="cd ${d === t ? 'now' : ''}" data-act="open" data-d="${d}" aria-label="Open ${say(d)}"><b>${names(d)} ${+d.slice(8)}</b>${[...keyOn(d).map(x => `<span class="chip g${x.g}">${esc(x.n)}</span>`), ...fixedOn(d).map(x => `<span class="chip g${x.g}">${esc(x.n)}${x.t != null ? `<small>${clock(x.t)}</small>` : ''}</span>`), ...(workout(d).f !== 'rest' ? [`<span class="chip g5">${FOCUS[workout(d).f]}</span>`] : []), ...tasksOn(d).map(x => `<span class="chip g1">${x.done ? '✓ ' : ''}${esc(x.n)}</span>`)].join('')}</button>`).join('')}</div>`;
      const f = shift(monthAt, -day(monthAt).getDay()), rows = Math.ceil((day(monthAt).getDay() + new Date(day(monthAt).getFullYear(), day(monthAt).getMonth() + 1, 0).getDate()) / 7);
      return `<div class="cal ${slide}">${DOW.map(d => `<span class="dn">${d.slice(0, 3)}</span>`).join('')}${Array.from({ length: rows * 7 }, (_, i) => { const d = shift(f, i), x = [...keyOn(d), ...fixedOn(d), ...tasksOn(d).map(q => ({ n: q.n, g: 1 }))]; return `<button class="cd ${d === t ? 'now' : ''} ${d.slice(0, 7) !== monthAt.slice(0, 7) ? 'off' : ''}" data-act="week" data-d="${d}" aria-label="Open the week of ${say(d)}${x.length ? `, ${x.length} things` : ''}"><b>${+d.slice(8)}</b>${x.slice(0, x.length > 2 ? 1 : 2).map(q => `<span class="chip g${q.g}">${esc(q.n)}</span>`).join('')}${x.length > 2 ? `<span class="mut" style="font-size:13px;line-height:1.2">${x.length - 1} more</span>` : ''}</button>`; }).join('')}</div>`; } },
  school: { t: () => 'School deadlines', o: 8, r: () => `<form class="add wrapf" data-form="school" style="margin:0 0 6px"><input id="f-sn" name="n" placeholder="Essay, exam, project" aria-label="What is due" maxlength="80" autocomplete="off" required><select id="f-sk" name="k" aria-label="Kind"><option value="essay">Essay</option><option value="exam">Exam</option><option value="project">Project</option><option value="homework">Homework</option></select><input id="f-sd" name="d" type="date" min="${today()}" aria-label="Due date" required><button class="btn">Split up</button></form>
    ${[...S.school].sort((a, b) => a.due < b.due ? -1 : 1).map(x => { const st = S.tasks.filter(t => t.dl === x.id), n = st.filter(t => t.done).length, g = gap(today(), x.due); return `<div class="item"><div class="row"><b class="sp">${esc(x.n)}</b><span class="tag">${g < 0 ? 'Past' : g === 0 ? 'Today' : g === 1 ? 'Tomorrow' : `${g} days`}</span><button class="btn q" data-act="more" data-k="s:${x.id}" data-w="school" aria-expanded="${more.has('s:' + x.id)}">${more.has('s:' + x.id) ? 'Less' : `${n} of ${st.length}`}</button>${ic('delschool', 'Remove', I.x, `data-id="${x.id}"`, 'x')}</div><div class="bar" style="--p:${st.length ? n / st.length * 100 : 0}%"><i></i></div><ul>${(more.has('s:' + x.id) ? st : st.filter(t => !t.done).slice(0, 1)).map(t => tick('task', t.id, t.done, `${s$(t.n.replace(` (${x.n})`, ''))} <span class="mut">${say(t.d, { month: 'short', day: 'numeric' })}</span>`)).join('')}</ul></div>`; }).join('') || '<p class="empty">Add a deadline and it becomes small steps on the days before it.</p>'}` },
  routine: { t: () => 'Weekly routine', o: -8, h: () => plus('routine', 'routine', 'Add to the week'), r: () => `<ul>${[...S.routine].sort((a, b) => (a.d + 6) % 7 - (b.d + 6) % 7 || a.t - b.t).map(r => `<li class="row" ><span class="tag" style="width:42px;text-align:center">${DOW[r.d].slice(0, 3)}</span><span class="sp">${esc(r.n)}</span><input type="time" style="width:98px" data-ch="rtime" data-id="${r.id}" value="${hhmm(r.t)}" aria-label="Start of ${esc(r.n)}">${ic('delroutine', 'Remove', I.x, `data-id="${r.id}"`, 'x')}</li>`).join('') || '<li class="empty">Add what happens every week.</li>'}</ul>
    ${more.has('routine') ? `<form class="add wrapf" data-form="routine" data-more="routine"><input id="f-rn" name="n" placeholder="Every week" aria-label="What" maxlength="60" autocomplete="off" required><select id="f-rd" name="d" aria-label="Day">${[1, 2, 3, 4, 5, 6, 0].map(d => `<option value="${d}">${DOW[d]}</option>`).join('')}</select><input id="f-rt" name="t" type="time" value="17:00" aria-label="Start" required><button class="btn">Add</button></form>` : ''}` },
  split: { t: () => 'Gym week', o: 12, r: () => `<ul>${[1, 2, 3, 4, 5, 6, 0].map(d => `<li class="row" ><span class="sp">${DOW[d].slice(0, 3)}</span><select style="width:112px" data-ch="split" data-id="${d}" aria-label="${DOW[d]}">${Object.entries(FOCUS).map(([k, n]) => `<option value="${k}" ${S.split[d] === k ? 'selected' : ''}>${n}</option>`).join('')}</select></li>`).join('')}</ul>` },
  ics: { t: () => 'Add my calendar', o: -14, r: () => `<div class="row"><label class="btn"><input type="file" accept=".ics,text/calendar" data-ch="ics">Choose file</label><span class="mut" title="In Apple Calendar: File, Export, Export">an exported .ics</span>
    ${S.events.length ? `<button class="btn q" data-act="clearics" title="Remove imported events">Clear ${S.events.length}</button>` : ''}</div>` },

  goals: { t: () => 'Big goals', o: 0, h: () => plus('goal', 'goals', 'Add a big goal'), r: () => `<div class="gg">${S.goals.map(g => { const n = g.s.filter(x => x.done).length, big = more.has('a:' + g.id), keep = big || g.s.length <= 4 ? g.s : g.s.filter(x => [...g.s.filter(y => !y.done), ...g.s.filter(y => y.done)].slice(0, 3).includes(x)); return `<div class="goal"><div class="row"><b class="sp">${esc(g.n)}</b><span class="mut">${n} of ${g.s.length}</span>${plus('g:' + g.id, 'goals', 'Add a step')}${ic('delgoal', 'Remove goal', I.x, `data-id="${g.id}"`, 'x')}</div><div class="bar" style="--p:${g.s.length ? n / g.s.length * 100 : 0}%"><i></i></div><ul>${keep.map(x => tick('step', x.id, x.done, s$(x.n), `data-g="${g.id}"`, ic('delstep', 'Remove step', I.x, `data-g="${g.id}" data-id="${x.id}"`, 'x'))).join('')}</ul>${g.s.length > 4 ? `<button class="btn q" data-act="more" data-k="a:${g.id}" data-w="goals">${big ? 'Show less' : `${g.s.length - 3} more`}</button>` : ''}${more.has('g:' + g.id) ? `<form class="add" data-form="step" data-more="g:${g.id}" data-g="${g.id}"><input id="f-st-${g.id}" name="n" placeholder="Next small step" aria-label="New step for ${esc(g.n)}" maxlength="120" autocomplete="off" required><button class="btn q">Add</button></form>` : ''}</div>`; }).join('')}</div>${more.has('goal') ? '<form class="add" data-form="goal" data-more="goal"><input id="f-goal" name="n" placeholder="A new big goal" aria-label="New goal" maxlength="80" autocomplete="off" required><button class="btn">Add goal</button></form>' : ''}` },
  vision: { t: () => 'Vision board', o: 10, h: () => '<label class="btn"><input type="file" accept="image/*" multiple data-ch="vision">Add pictures</label>', r: () => S.vision.length ? `<div id="vis">${S.vision.map(v => `<figure><img data-pic="${v}" alt="Vision board picture">${ic('delvis', 'Remove picture', I.x, `data-id="${v}"`)}</figure>`).join('')}</div>` : '<p class="empty">Pin pictures of the life you are working toward.</p>' },
  check: { t: () => 'Check-in', o: -8, r() {
    const t = today(), due = CHECKS.filter(d => d <= t && !S.checks[d]).pop(), next = CHECKS.find(d => d > t), done = CHECKS.filter(d => S.checks[d]).reverse(), Q = [['a', 'What went well?'], ['b', 'What felt heavy?'], ['c', 'What matters for the next 3 months?']];
    return `${due ? `<form class="add wrapf" data-form="check" data-d="${due}" style="margin:0">${Q.map(([k, q]) => `<label>${q}<textarea id="f-ck-${k}" name="${k}" maxlength="1500"></textarea></label>`).join('')}<button class="btn">Save check-in</button></form>` : next ? `<div class="row"><b class="big">${gap(t, next)}</b><span>days to your next check-in, ${say(next, { month: 'long', day: 'numeric' })}. Three quick questions.</span></div>` : '<p class="empty">All four check-ins are done.</p>'}
    ${done.map(d => `<div class="item"><b>${say(d, { month: 'long', day: 'numeric' })}</b>${Q.map(([k, q]) => S.checks[d][k] ? `<p style="margin:6px 0 0"><span class="mut">${q}</span><br>${esc(S.checks[d][k])}</p>` : '').join('')}</div>`).join('')}`; } },
  backup: { t: () => 'Backup', o: 6, r: () => `<p class="mut">Saved on this computer only. Pictures are not in the backup.</p><div class="row wrap">${caps.downloads ? '<button class="btn" data-act="savefile">Save file</button>' : ''}<button class="btn ${caps.downloads ? 'q' : ''}" data-act="copy">Copy text</button><label class="btn q"><input type="file" accept=".json,.txt" data-ch="restore">Open file</label></div>
    <form class="add" data-form="paste"><input id="f-paste" name="t" placeholder="Or paste backup text" aria-label="Backup text" autocomplete="off" required><button class="btn q">Restore</button></form>` }
};

Object.assign(W, Study.W);
// the date, big, in the corner of every page; Study has its own even bigger one
function headline() {
  const h = $('#top h1'), study = S.tab === 'study', put = o => { h.textContent = study ? 'Lily Planner' : say(today(), o); }, tight = () => h.scrollWidth > $('#tabs').getBoundingClientRect().left - h.getBoundingClientRect().left - 12;
  if (innerWidth <= 700) return put({ weekday: 'short', month: 'short', day: 'numeric' }); put(); if (tight()) put({ weekday: 'short', month: 'long', day: 'numeric' }); if (tight()) put({ weekday: 'short', month: 'short', day: 'numeric' });
}

/* ---- drawing ---- */
const PIN = `<svg viewBox="0 0 34 40"><path d="M17 24v13" stroke="oklch(.62 .02 var(--h))" stroke-width="2.4" stroke-linecap="round"/><ellipse cx="17" cy="23.500" rx="10.500" ry="4" fill="oklch(.7 calc(.105*var(--k)) var(--hh))"/><path d="M12 12h10l1.500 11.500a7 2.600 0 0 1-13 0z" fill="oklch(.77 calc(.1*var(--k)) var(--hh))"/><ellipse cx="17" cy="9.500" rx="9.500" ry="6" fill="oklch(.84 calc(.085*var(--k)) var(--hh))"/><ellipse cx="14" cy="7.600" rx="4" ry="2" fill="#fff" opacity=".75"/></svg>`;
const board = $('#board');
// Fairy lights: two sets of bulbs, each its own canvas, so they can take turns twinkling.
function lightUp(el) {
  const M = 16, w = el.offsetWidth, h = el.offsetHeight, q = Math.min(2, devicePixelRatio || 1), path = new Path2D(), rad = 24, W1 = w + 2, H1 = h + 2;
  path.roundRect(M - 1, M - 1, W1, H1, rad);
  // walk the rounded edge: top, corner, right, corner, bottom, corner, left, corner
  const arc = rad * Math.PI / 2, a = W1 - 2 * rad, b = H1 - 2 * rad, P = 2 * (a + b) + 4 * arc, n = Math.max(8, Math.round(P / 54)) * 2, O = M - 1;
  const point = t => {
    const sides = [[a, u => [rad + u, 0]], [arc, u => [W1 - rad + rad * Math.sin(u / rad), rad - rad * Math.cos(u / rad)]], [b, u => [W1, rad + u]], [arc, u => [W1 - rad + rad * Math.cos(u / rad), H1 - rad + rad * Math.sin(u / rad)]], [a, u => [W1 - rad - u, H1]], [arc, u => [rad - rad * Math.sin(u / rad), H1 - rad + rad * Math.cos(u / rad)]], [b, u => [0, H1 - rad - u]], [arc, u => [rad - rad * Math.cos(u / rad), rad - rad * Math.sin(u / rad)]]];
    for (const [len, f] of sides) { if (t <= len) return f(t); t -= len; } return [rad, 0];
  };
  $$('.lights', el).forEach((c, i) => {
    c.width = (w + M * 2) * q; c.height = (h + M * 2) * q; const g = c.getContext('2d'); g.scale(q, q);
    if (!i) { g.strokeStyle = 'rgba(150,95,100,.42)'; g.lineWidth = 1.1; g.stroke(path); }
    for (let k = i; k < n; k += 2) { const [x, y] = point(P * k / n).map(v => v + O), f = g.createRadialGradient(x, y, 0, x, y, 15); f.addColorStop(0, 'rgba(255,226,170,.95)'); f.addColorStop(.22, 'rgba(255,208,150,.6)'); f.addColorStop(.55, 'rgba(255,190,140,.2)'); f.addColorStop(1, 'rgba(255,190,140,0)'); g.fillStyle = f; g.fillRect(x - 15, y - 15, 30, 30); g.fillStyle = '#fffaf0'; g.beginPath(); g.arc(x, y, 2.5, 0, 7); g.fill(); }
  });
}
const ro = new ResizeObserver(es => es.forEach(({ target: el }) => { if (!el.classList.contains('sizing')) lightUp(el); W[el.dataset.w].fit?.(el); }));
const GAP = 14, PAGE = 24; let ROW = 24;
let cols = 24, grid = [], cw = 60;
const pickCols = () => board.clientWidth >= 940 ? 24 : board.clientWidth >= 620 ? 12 : 6;
/* Every widget is on springs: x, y, width and height each chase a target and keep their speed when the target changes, so any move can be caught or redirected midway. */
const mot = new Map(), AX = ['x', 'y', 'w', 'h'];
const boxOf = i => ({ x: i.x * cw, y: i.y * ROW, w: i.w * cw - GAP, h: i.h * ROW - GAP });
let ticking = 0, lastT = 0;
function paintBox(m) {
  m.el.style.transform = `translate3d(${m.x.toFixed(2)}px,${m.y.toFixed(2)}px,0)`;
  if (m.pw !== m.w) { m.el.style.width = m.w + 'px'; m.pw = m.w; } if (m.ph !== m.h) { m.el.style.height = m.h + 'px'; m.ph = m.h; }
}
function aim(m, t, feel = [.44, .82]) { m.t = t; [m.resp, m.damp] = feel; m.rest = false; if (!ticking) { lastT = performance.now(); ticking = requestAnimationFrame(springs); } }
function springs(now) {
  const dt = Math.min(.034, Math.max(.001, (now - lastT) / 1000)), n = Math.ceil(dt / .004); lastT = now; let live = false;
  for (const m of mot.values()) {
    if (m.rest || m.held) continue; const w = 2 * Math.PI / m.resp, k = w * w, c = 2 * m.damp * w; let still = true;
    for (const p of AX) { for (let i = 0; i < n; i++) { m.v[p] += (k * (m.t[p] - m[p]) - c * m.v[p]) * dt / n; m[p] += m.v[p] * dt / n; } if (Math.abs(m.t[p] - m[p]) > .25 || Math.abs(m.v[p]) > 6) still = false; }
    if (still) { for (const p of AX) { m[p] = m.t[p]; m.v[p] = 0; } m.rest = true; m.el.classList.remove('landing'); if (m.el.classList.contains('sizing')) { m.el.classList.remove('sizing'); lightUp(m.el); } } else live = true; paintBox(m);
  }
  ticking = live ? requestAnimationFrame(springs) : 0;
}
function place(skip, extra = 0, jump) {
  cw = (board.clientWidth + GAP) / cols;
  if (!document.body.classList.contains('moving')) {    // the whole tab shares the window's height; rows squeeze a little if widgets are pushed lower
    const sc = $('#scroll'), cs = getComputedStyle(sc), room = sc.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) + GAP; ROW = cols === 24 ? Math.max(20, room / Math.max(PAGE, ...grid.map(i => i.y + i.h))) : 26;
  }
  for (const i of grid) {
    let m = mot.get(i.id); const t = boxOf(i); if (!m) { mot.set(i.id, m = { el: $(`[data-w=${i.id}]`), v: { x: 0, y: 0, w: 0, h: 0 } }); jump = true; }
    m.el.style.setProperty('--ja', (230 / Math.max(t.w, t.h, 200)).toFixed(3) + 'deg'); if (i.id === skip) continue;
    if (jump || Scene.still()) { Object.assign(m, t, { t, rest: true, v: { x: 0, y: 0, w: 0, h: 0 } }); m.el.classList.remove('sizing', 'landing'); paintBox(m); }
    else if (!m.t || AX.some(p => m.t[p] !== t[p])) aim(m, t);
  }
  board.style.height = Math.max(...grid.map(i => i.y + i.h)) * ROW - GAP + extra + 'px';
}
function show(tab, dir = 1) {
  unpick(); S.tab = tab; save(); slide = ''; headline(); ro.disconnect(); mot.clear();
  cols = pickCols(); grid = gridOf(tab, cols); board.innerHTML = [...grid].sort((p, q) => p.y - q.y || p.x - q.x).map(({ id }) => `<section class="w" data-w="${id}" style="--o:${W[id].o};--jd:${-(Math.random() * .5).toFixed(2)}s;--jt:${(.25 + Math.random() * .05).toFixed(3)}s"><div class="in"><div class="glass"><header><h2></h2><span class="row hx"></span></header><div class="body"></div></div><canvas class="lights a"></canvas><canvas class="lights b"></canvas><button class="pin" aria-label="Move this widget. Arrow keys also work." title="Drag to move">${PIN}</button>${['e', 'w', 's'].map(k => `<span class="size" data-e="${k}"></span>`).join('')}<button class="size" data-e="se" aria-label="Resize this widget. Arrow keys also work." title="Drag to resize"><svg viewBox="0 0 38 38"><path d="M31 11a20 20 0 0 1-20 20"/></svg></button></div></section>`).join('');
  place(null, 0, true); grid.forEach(({ id }) => { draw(id); ro.observe($(`[data-w=${id}]`)); });
  $$('#tabs button').forEach(b => b.setAttribute('aria-current', b.dataset.tab === tab ? 'page' : 'false')); $('#scroll').scrollTop = 0;
  if (!Scene.still()) $$('.w>.in').forEach((el, i) => el.animate([{ opacity: 0, transform: `translate(${dir * 90}px,22px) scale(.93)` }, { opacity: 1, transform: 'none' }], { duration: 620, delay: i * 45, easing: 'cubic-bezier(.2,1.25,.4,1)', fill: 'backwards' }));
  if (tab === 'today') { const b = $('[data-w=plan] .body'), n = $('#nowl');  }
}
function draw(...ids) {
  for (const id of ids) {
    const el = $(`[data-w=${id}]`); if (!el) continue; tint(cur); const f = document.activeElement, fid = el.contains(f) ? f.id : '', same = el.contains(f) && f.dataset.act ? `[data-act=${f.dataset.act}]${f.dataset.id ? `[data-id="${f.dataset.id}"]` : ''}${f.dataset.d ? `[data-d="${f.dataset.d}"]` : ''}${f.dataset.n ? `[data-n="${f.dataset.n}"]` : ''}` : '';
    const keep = Object.fromEntries($$('input[id],textarea[id],select[id]', el).filter(i => i.type !== 'file').map(i => [i.id, i.value])), b = $('.body', el), y = b.scrollTop;
    $('h2', el).textContent = W[id].t(); $('.hx', el).innerHTML = W[id].h?.() || ''; b.innerHTML = W[id].r(); b.scrollTop = y;
    for (const k in keep) { const i = document.getElementById(k); if (i) i.value = keep[k]; }
    if (fid || same) (fid ? document.getElementById(fid) : $(same, el))?.focus({ preventScroll: true });
    $$('[data-pic]', b).forEach(async i => { const u = await Pics.get(i.dataset.pic); if (u) i.src = u; }); W[id].fit?.(el); W[id].after?.(el);
  }
}
const all = () => draw(...grid.map(x => x.id));
function commit(...ids) {
  const t = today(), old = S.score[t], b = before(t); record(); const now = S.score[t], p = pct(now); save(); ids.length ? draw(...new Set([...ids, 'score'])) : all();
  if (old && now.d > old.d) Bear.cheer();
  if (old && now.d > old.d && p === 100) setTimeout(Scene.fireworks, 420, '100% today'); else if (old && now.d > old.d && b && p > b.p && pct(old) <= b.p) setTimeout(toast, 60, `You beat ${b.name}! ${p}% and counting`);
  if (!canSave) toast('This window is not letting the planner save. Copy a backup before you close it.'); badge(); }
let tt; function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('up'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('up'), 3600); }
function flash(id, fn) { just = id; fn(); just = null; }

/* ---- liquid tabs ---- */
function blob(from) {
  const b = $('#blob'), to = $(`#tabs [data-tab=${S.tab}]`), x = to.offsetLeft, w = to.offsetWidth, x0 = from?.offsetLeft, w0 = from?.offsetWidth; b.style.left = x + 'px'; b.style.width = w + 'px';
  if (!from || from === to || Scene.still()) return; const a = Math.min(x, x0), z = Math.max(x + w, x0 + w0);
  b.animate([{ left: x0 + 'px', width: w0 + 'px', transform: 'scaleY(1)' }, { left: a + 'px', width: z - a + 'px', transform: 'scaleY(.8)', offset: .38 }, { left: x + 'px', width: w + 'px', transform: 'scale(.93,1.13)', offset: .72 }, { left: x + 'px', width: w + 'px', transform: 'none' }], { duration: 560, easing: 'cubic-bezier(.35,0,.25,1)' });
}
const TABS = ['today', 'study', 'month', 'goals'];
function go(tab) { if (tab === S.tab) return; const from = $(`#tabs [data-tab=${S.tab}]`), dir = TABS.indexOf(tab) > TABS.indexOf(S.tab) ? 1 : -1; show(tab, dir); blob(from); }

/* ---- moving and resizing, the iPhone Home Screen way ----
   Press and hold a widget, or drag its pin or title: it lifts, everything jiggles, and it follows the pointer exactly.
   The others wait until you slow down over a spot, then spring out of the way. Let go and it carries its speed into place. */
const keepGrid = g => { grid = g; S.grid[S.tab][cols] = g; };
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), minW = () => cols === 24 ? 4 : cols === 12 ? 4 : 3, stepX = () => cols === 24 ? 2 : 1, snap = (v, s) => Math.round(v / s) * s, MINH = 6;
const rubber = (v, lo, hi) => { const give = o => o * 90 * .55 / (90 + .55 * o); return v < lo ? lo - give(lo - v) : v > hi ? hi + give(v - hi) : v; };   // stretches past a limit, less and less
let arranging = false;
function jiggle(on) { if (arranging === on) return; arranging = on; document.body.classList.toggle('arranging', on); $('#done').hidden = !on; $('#install').classList.toggle('away', on); if (on) getSelection()?.removeAllRanges(); }

function hold(e, el, edge, wait) {                      // edge: null to move, or e, w, s, se to resize. wait: true when it takes a long press
  const id = el.dataset.w, m = mot.get(id), sc = $('#scroll'), sx = e.clientX, sy = e.clientY, touch = e.pointerType !== 'mouse';
  let px = sx, py = sy, on = false, raf, L0, g0, m0, gx, gy, key = '', want = null, wantAt = 0, trail = [], prev = 0, timer = wait && setTimeout(() => begin(), 430); const tried = new Map();
  const bd = () => board.getBoundingClientRect();
  const begin = () => {
    clearTimeout(timer); on = true; L0 = grid.map(i => ({ ...i })); g0 = L0.find(i => i.id === id); const b = bd(); m0 = { x: m.x, y: m.y, w: m.w, h: m.h }; gx = sx - b.left - m.x; gy = sy - b.top - m.y;
    m.held = true; m.v = { x: 0, y: 0, w: 0, h: 0 }; el.classList.remove('landing'); el.classList.add(edge ? 'sizing' : 'drag'); jiggle(true); document.body.classList.add('moving'); document.body.style.cursor = edge ? { e: 'ew-resize', w: 'ew-resize', s: 'ns-resize', se: 'nwse-resize' }[edge] : 'grabbing';
    key = [g0.x, g0.y, g0.w, g0.h].join(); place(id, 320); prev = performance.now(); raf = requestAnimationFrame(loop);
  };
  const plan = n => { const k = [n.x, n.y, n.w, n.h].join(); if (!tried.has(k)) tried.set(k, makeRoom(L0, n, cw, ROW, cols, stepX(), !edge)); return tried.get(k); };
  const target = () => {
    const q = stepX(); if (edge) { const n = { ...g0 };
      if (edge === 'w') { const R = g0.x + g0.w; n.x = clamp(snap(m.x / cw, q), 0, R - minW()); n.w = R - n.x; } if (edge.includes('e')) n.w = clamp(snap((m.w + GAP) / cw, q), minW(), cols - g0.x); if (edge.includes('s')) n.h = Math.max(MINH, snap((m.h + GAP) / ROW, 2)); return n; }
    // nearest spot, leaning toward one that leaves the others alone and toward the one already chosen
    const bx = snap(m.x / cw, q), by = snap(m.y / ROW, 2); let best = null, low = Infinity;
    for (const ox of [0, -q, q]) for (const oy of [0, -2, 2]) { const n = { ...g0, x: clamp(bx + ox, 0, cols - g0.w), y: Math.max(0, by + oy) }, dist = Math.hypot(n.x * cw - m.x, n.y * ROW - m.y), c = plan(n).cost, s = dist + (c ? 26 + Math.min(c, 1600) * .04 : 0) - ([n.x, n.y, n.w, n.h].join() === key ? 16 : 0); if (s < low) { low = s; best = n; } } return best;
  };
  const settle = n => { key = [n.x, n.y, n.w, n.h].join(); keepGrid(plan(n).L); place(id, 320); };
  const speed = () => { const t = performance.now(), old = trail.find(p => t - p.t < 90) || trail[trail.length - 1], z = trail[trail.length - 1]; if (!old || z.t - old.t < 8 || t - z.t > 70) return { x: 0, y: 0 }; return { x: (z.x - old.x) / (z.t - old.t) * 1000, y: (z.y - old.y) / (z.t - old.t) * 1000 }; };
  const follow = () => {
    const b = bd(), nx = px - b.left - gx, ny = py - b.top - gy;
    if (!edge) { m.x = nx; m.y = ny; }
    else { const dx = nx - m0.x, dy = ny - m0.y, least = minW() * cw - GAP;
      if (edge.includes('e')) m.w = rubber(m0.w + dx, least, (cols - g0.x) * cw - GAP); if (edge === 'w') { const R = m0.x + m0.w; m.x = R - rubber(R - m0.x - dx, least, R); m.w = R - m.x; } if (edge.includes('s')) m.h = rubber(m0.h + dy, MINH * ROW - GAP, 1e5); }
    paintBox(m);
  };
  const loop = now => {
    const dt = Math.min(40, now - prev); prev = now; const top = sc.getBoundingClientRect().top, near = 90, up_ = near - (py - top), dn = near - (innerHeight - py); if (dn > 0) sc.scrollTop += (Math.min(1, dn / near) ** 2) * 1.3 * dt; else if (up_ > 0) sc.scrollTop -= (Math.min(1, up_ / near) ** 2) * 1.3 * dt;
    follow(); const n = target(), k = [n.x, n.y, n.w, n.h].join();
    if (k !== want) { want = k; wantAt = now; } if (k !== key) { const v = speed(), rush = Math.hypot(v.x, v.y); if (now - wantAt > (rush > 900 ? 170 : rush > 260 ? 90 : 30)) settle(n); }
    raf = requestAnimationFrame(loop);
  };
  const move = v => { if (v.pointerId !== e.pointerId) return; px = v.clientX; py = v.clientY; trail.push({ x: px, y: py, t: performance.now() }); if (trail.length > 12) trail.shift(); const far = Math.hypot(px - sx, py - sy); if (!on && wait && far > 8) return end(); if (!on && !wait && far > 3) begin(); };
  const end = v => {
    clearTimeout(timer); removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); removeEventListener('keydown', key_, true); removeEventListener('touchmove', stay); if (!on) return; cancelAnimationFrame(raf);
    const v0 = speed(), undo = v === 'undo'; if (undo) keepGrid(L0); else { follow(); settle(target()); }
    m.held = false; const cap = q => clamp(q, -2600, 2600); if (!undo) { if (!edge) m.v = { x: cap(v0.x), y: cap(v0.y), w: 0, h: 0 }; else m.v = { x: edge === 'w' ? cap(v0.x) : 0, y: 0, w: edge.includes('e') ? cap(v0.x) : edge === 'w' ? -cap(v0.x) : 0, h: edge.includes('s') ? cap(v0.y) : 0 }; }
    document.body.classList.remove('moving'); document.body.style.cursor = ''; el.classList.remove('drag'); el.classList.add('landing'); const g = grid.find(i => i.id === id); if (Scene.still()) { m.t = null; } else aim(m, boxOf(g), edge ? [.36, .84] : [.4, .8]); place(); save();
    const eat = c => { c.stopPropagation(); c.preventDefault(); }; addEventListener('click', eat, { capture: true, once: true }); setTimeout(() => removeEventListener('click', eat, true), 60);
  };
  const key_ = v => { if (v.key === 'Escape' && on) { v.preventDefault(); v.stopPropagation(); end('undo'); } }, stay = v => { if (on) v.preventDefault(); };
  addEventListener('pointermove', move); addEventListener('pointerup', end); addEventListener('pointercancel', end); addEventListener('keydown', key_, true); if (touch) addEventListener('touchmove', stay, { passive: false });
}
$('#scroll').addEventListener('pointerdown', e => {
  if (e.button || !e.isPrimary) return; const t = e.target, el = t.closest('.w');
  if (!el) { if (arranging) return; const x = e.clientX, y = e.clientY, tm = setTimeout(() => { off(); jiggle(true); emptyHeld = true; }, 500), mv = v => { if (Math.hypot(v.clientX - x, v.clientY - y) > 8) off(); }, off = () => { clearTimeout(tm); removeEventListener('pointermove', mv); removeEventListener('pointerup', off); removeEventListener('pointercancel', off); }; addEventListener('pointermove', mv); addEventListener('pointerup', off); addEventListener('pointercancel', off); return; }
  const z = t.closest('.size'), now = z || t.closest('.pin') || arranging || (e.pointerType === 'mouse' && !t.closest('.hx') && t.closest('header'));
  if (!now && t.closest('input,textarea,select,label')) return; if (now) e.preventDefault(); hold(e, el, z ? z.dataset.e : null, !now);
});
let emptyHeld = false;
document.addEventListener('click', e => { if (emptyHeld) { emptyHeld = false; return; } if (arranging && !e.target.closest('.w,#top,#look,#teddy')) jiggle(false); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && arranging) jiggle(false); });
board.addEventListener('contextmenu', e => { if (arranging) e.preventDefault(); });
board.addEventListener('keydown', e => {
  const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], p = m && e.target.closest('.pin,.size'); if (!p) return; e.preventDefault();
  const n = { ...grid.find(i => i.id === p.closest('.w').dataset.w) }, q = stepX();
  if (p.matches('.size')) { n.w = clamp(n.w + m[0] * q, minW(), cols - n.x); n.h = Math.max(MINH, n.h + m[1] * 2); p.closest('.w').classList.add('sizing'); } else { n.x = clamp(n.x + m[0] * q, 0, cols - n.w); n.y = Math.max(0, n.y + m[1] * 2); }
  keepGrid(makeRoom(grid, n, cw, ROW, cols, q, false).L); place(); if (mot.get(n.id).rest) { p.closest('.w').classList.remove('sizing'); lightUp(p.closest('.w')); } save();
});
new ResizeObserver(() => { if (pickCols() !== cols) show(S.tab, 0); else if (!document.body.classList.contains('moving')) place(null, 0, true); }).observe($('#scroll'));

/* ---- taps ---- */
const drop = (key, id) => { S[key] = S[key].filter(x => x.id !== id); };
function moveMonth(m, n) { const d = day(m); return iso(new Date(d.getFullYear(), d.getMonth() + n, 1)); }
function slid(n, fn) { slide = n > 0 ? 'in-r' : n < 0 ? 'in-l' : 'in-z'; fn(); slide = ''; }
const ACT = {
  task(d, b) { const t = S.tasks.find(x => x.id === d.id); t.done = !t.done; t.at = Date.now(); amend(t.d, t.id, t.done); if (t.done) burst(b); flash(t.done ? t.id : null, () => commit()); const L = tasksOn(t.d); if (t.done && t.d === today() && L.every(x => x.done)) setTimeout(Scene.fireworks, 420, 'All done for today'); },
  deltask(d) { const t = S.tasks.find(x => x.id === d.id); drop('tasks', d.id); amend(t.d, t.id, null); commit(); }, day(d) { cur = shift(cur, +d.n); left = scoreAt = 0; all(); }, now() { cur = today(); left = scoreAt = 0; all(); }, sday(d) { cur = d.d; left = scoreAt = 0; all(); }, sweek(d) { slid(+d.n, () => { scoreAt += +d.n; draw('score'); }); },
  carry() { S.tasks.forEach(t => { if (t.d < cur && !t.done) { t.d = cur; t.t = null; } }); commit(); },
  habit(d) { const t = today(), k = S.ticks[t] ||= {}; if (k[d.id]) delete k[d.id]; else k[d.id] = Date.now(); flash(k[d.id] ? t + d.id : null, () => commit('small')); if (!k[d.id]) return; const q = $(`.hab[data-id="${d.id}"] .now`); if (q) burst(q); if (S.small.every(g => k[g.id])) toast('Every habit done today'); },
  hday(d, b) { const k = S.ticks[d.d] ||= {}; if (k[d.id]) delete k[d.id]; else { k[d.id] = Date.now(); burst(b); } amend(d.d, d.id, !!k[d.id]); flash(k[d.id] ? d.d + d.id : null, () => commit('small')); },
  hedit() { editing = !editing; adding = false; draw('small'); }, hadd() { adding = !adding; draw('small'); (adding ? $('#f-small') : $('#plus'))?.focus(); },
  smonth(d) { slid(+d.n, () => { smallAt = moveMonth(smallAt, +d.n); draw('small'); }); }, delsmall(d) { drop('small', d.id); commit('small'); },
  replan() { left = replan(cur).length; const n = tasksOn(cur).filter(t => !t.done).length; commit('tasks', 'plan'); toast(!n ? 'Add a task or two first, then I can fit them in.' : left ? `Fitted in ${n - left}. The rest can wait.` : 'Everything fits around your day.'); },
  tomorrow() { S.tasks.forEach(t => { if (t.d === cur && !t.done && t.t == null) t.d = shift(cur, 1); }); left = 0; commit('tasks', 'plan'); },
  delblock(d) { drop('blocks', d.id); commit('plan'); }, energy(d) { S.energy[cur] = d.v; commit('gym'); },
  set(d, b) { const k = S.sets[cur] ||= {}; k[d.id] = !k[d.id]; if (k[d.id]) burst(b); flash(k[d.id] ? d.id : null, () => commit('gym')); const { f, m } = workout(cur); if (k[d.id] && m.every((_, i) => k[f + i])) toast('Workout done'); },
  deldate(d) { drop('dates', d.id); commit('count'); }, undotest(d) { S.tests[d.id].pop(); commit('tests'); }, ask(d) { ask(d.q); },
  cal(d) { slid(+d.n, () => { weekOf ? weekOf = shift(weekOf, 7 * d.n) : monthAt = moveMonth(monthAt, +d.n); draw('cal'); }); },
  week(d) { slid(0, () => { weekOf = shift(d.d, -day(d.d).getDay()); draw('cal'); }); }, mback() { slid(0, () => { monthAt = shift(weekOf, 3).slice(0, 8) + '01'; weekOf = null; draw('cal'); }); }, open(d) { cur = d.d; left = scoreAt = 0; go('today'); },
  delschool(d) { drop('school', d.id); S.tasks = S.tasks.filter(t => t.dl !== d.id); commit(); }, delroutine(d) { drop('routine', d.id); commit(); }, clearics() { S.events = []; commit(); },
  step(d, b) { const g = S.goals.find(x => x.id === d.g), x = g.s.find(y => y.id === d.id); x.done = !x.done; if (x.done) burst(b); flash(x.done ? x.id : null, () => commit('goals')); if (x.done && g.s.every(y => y.done)) setTimeout(Scene.fireworks, 420, 'You did it'); },
  delstep(d) { const g = S.goals.find(x => x.id === d.g); g.s = g.s.filter(x => x.id !== d.id); commit('goals'); }, delgoal(d) { drop('goals', d.id); commit('goals'); },
  delvis(d) { S.vision = S.vision.filter(v => v !== d.id); Pics.del(d.id); commit('vision'); },
  async copy() { try { await navigator.clipboard.writeText(JSON.stringify(S)); toast('Backup text copied'); } catch { toast('Copying was blocked. Try again.'); } },
  async savefile() { try { await caps.downloads.save({ filename: `lily-planner-${today()}.json`, data: JSON.stringify(S) }); } catch { toast('The backup was not saved.'); } },
  bg(d) { S.look.bg = d.v; save(); paint(); lookPanel(); }, lights(d) { S.look.lights = d.v; save(); lamps(); lookPanel(); },
  motion() { S.look.motion = S.look.motion === false; save(); Bear.set(false); lamps(); lookPanel(); },
  bear() { S.look.bear = S.look.bear === false; save(); lamps(); lookPanel(); },
  layout() { S.grid[S.tab] = {}; delete S.layout?.[S.tab]; save(); show(S.tab); lookPanel(); toast('Widgets are back where they started'); },
  async remind() { if (!S.remind) { const p = await desk?.permissions.request(['notifications']).catch(() => null); if (p?.notifications !== 'granted') { toast('Notifications are off for this app.'); return; } } S.remind = !S.remind; save(); lookPanel(); }, more(d, b) { more.has(d.k) ? more.delete(d.k) : more.add(d.k); draw(d.w); $(`[data-more="${d.k}"] input`)?.focus({ preventScroll: true }); }, arrange() { openLook(false); jiggle(true); }, done() { jiggle(false); }, party() { openLook(false); Scene.fireworks('Just because'); }
};
const burst = b => { const r = b.getBoundingClientRect(); Scene.sparkle(r.left + r.width / 2, r.top + r.height / 2); };
document.addEventListener('click', e => {
  const t = e.target.closest('[data-tab]'); if (t) return go(t.dataset.tab);
  const b = e.target.closest('[data-act]'); if (b) return void ACT[b.dataset.act](b.dataset, b);
  if (e.target.closest('#lookb')) return openLook($('#look').classList.contains('shut')); if (!e.target.closest('#look')) openLook(false);
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#look').classList.contains('shut')) { openLook(false); $('#lookb').focus(); } });

Object.assign(ACT, Study.ACT);
const FORM = {
  task(f) { const t = { id: uid(), n: f.n, d: cur, done: false }; S.tasks.push(t); tint(cur); amend(cur, t.id, false); commit('tasks', 'plan'); }, small(f) { adding = false; S.small.push({ id: uid(), n: f.n }); commit('small'); $('#plus')?.focus({ preventScroll: true }); },
  block(f) { S.blocks.push({ id: uid(), n: f.n, d: cur, t: mins(f.t), m: 60 }); commit('plan'); }, date(f) { S.dates.push({ id: uid(), n: f.n, d: f.d }); commit('count'); },
  test(f) { const v = secs(f.v); if (!(v > 0)) { toast(`Try it like this: ${TESTS[f.k].ask}`); return false; } S.tests[f.k].push({ d: today(), v }); commit('tests'); const T = TESTS[f.k]; if (T.up ? v >= T.best : v <= T.best) { toast(`${T.n}: target met`); Scene.fireworks('Target met'); } },
  ask(f) { ask(f.q); }, school(f) { const x = { id: uid(), n: f.n, kind: f.k, due: f.d }; S.school.push(x); splitUp(x); commit(); toast('Split into steps on the days before it'); },
  routine(f) { S.routine.push({ id: uid(), n: f.n, d: +f.d, t: mins(f.t), m: 60 }); commit(); }, goal(f) { S.goals.push({ id: uid(), n: f.n, s: [] }); commit('goals'); }, step(f, el) { S.goals.find(g => g.id === el.dataset.g).s.push({ id: uid(), n: f.n, done: false }); commit('goals'); },
  check(f, el) { if (!f.a && !f.b && !f.c) { toast('Write a line or two first.'); return false; } S.checks[el.dataset.d] = f; commit('check'); toast('Check-in saved'); }, paste(f) { return restore(f.t); }
};
document.addEventListener('submit', e => {
  e.preventDefault(); const el = e.target, k = el.dataset.form; if (!k) return; const f = Object.fromEntries([...new FormData(el)].map(([a, b]) => [a, b.trim()])); if ('n' in f && !f.n) return;
  const first = $('input:not([type=date],[type=time]),textarea', el), id = first?.id, vals = $$('input:not([type=time]),textarea', el).map(i => [i, i.value]); vals.forEach(([i]) => i.value = '');
  if (el.dataset.more) more.delete(el.dataset.more);
  if (FORM[k](f, el) === false) { vals.forEach(([i, v]) => { const n = i.isConnected ? i : document.getElementById(i.id); if (n) n.value = v; }); }
  document.getElementById(id)?.focus({ preventScroll: true });
});
function restore(text) { try { const s = JSON.parse(text); if (s.v !== 1 || !Array.isArray(s.tasks)) throw 0; const pics = S.vision; S = mend(s); S.vision = pics; record(); save(); paint(); lamps(); show('goals'); blob(); toast('Backup restored'); } catch { toast('That does not look like a planner backup.'); return false; } }
document.addEventListener('change', async e => {
  const i = e.target, k = i.dataset.ch, id = i.dataset.id; if (i.id === 'f-tk') $('#f-tv').placeholder = { lift: 'Like 3:45', shuttle: 'Like 5:40', rush: 'Seconds', drag: 'Metres' }[i.value]; if (!k) return;
  if (k === 'rtime') { if (i.value) { S.routine.find(r => r.id === id).t = mins(i.value); commit('cal'); } return; }
  if (k === 'hname') { const g = S.small.find(x => x.id === id); if (i.value.trim()) g.n = i.value.trim(); else i.value = g.n; save(); return; }
  if (k === 'split') { S.split[id] = i.value; commit('cal'); return; }
  const files = [...i.files || []]; i.value = ''; if (!files.length) return;
  try {
    if (k === 'ics') { const ev = readIcs(await files[0].text()); if (!ev.length) return toast('No events found in that file.'); const ids = new Set(ev.map(x => x.u).filter(Boolean)); S.events = [...S.events.filter(x => !ids.has(x.u)), ...ev]; commit(); toast(`${ev.length} events added`); }
    if (k === 'restore') restore(await files[0].text());
    if (k === 'vision') { for (const f of files) { const n = 'v' + uid(); await Pics.put(n, await Scene.shrink(f, 900, .85)); S.vision.push(n); } commit('vision'); }
    if (k === 'photo') { await Pics.put('bg', await Scene.shrink(files[0], 2400, .88)); S.look.bg = 'photo'; save(); await paint(); lookPanel(); }
  } catch { toast(k === 'ics' ? 'That file could not be read.' : 'That picture could not be used. Try a JPG or PNG.'); }
});
document.addEventListener('input', e => { if (e.target.id === 'glass') { S.look.glass = +e.target.value; lamps(); save(); } });

/* ---- date and time pickers, in the planner's own style. Typing into the field still works. ---- */
let pick = null;
function unpick(back) { if (!pick) return; const { el, box } = pick; pick = null; box.remove(); el.classList.remove('picking'); if (back) el.focus({ preventScroll: true }); }
function picker(el) {
  if (pick?.el === el) return; unpick(); const box = Object.assign(document.createElement('div'), { id: 'pick' }), date = el.type === 'date'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', date ? 'Pick a date' : 'Pick a time');
  const from = date ? day(el.value || el.min || today()) : null; pick = { el, box, m: date ? iso(new Date(from.getFullYear(), from.getMonth(), 1)) : null }; el.classList.add('picking'); document.body.append(box); fillPick();
  const r = el.getBoundingClientRect(), w = box.offsetWidth, h = box.offsetHeight, below = r.bottom + 7 + h < innerHeight - 6, x = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2));
  box.style.left = x + 'px'; box.style.top = Math.max(8, below ? r.bottom + 7 : r.top - h - 7) + 'px'; box.style.setProperty('--ox', r.left + r.width / 2 - x + 'px'); box.style.setProperty('--oy', below ? '0' : '100%');
}
function fillPick() {
  const { el, box, m } = pick, B = (d, label, on, extra = '', cls = '') => `<button type="button" data-p="${d}" class="${on ? 'on' : ''} ${cls}" ${on ? 'aria-current="true"' : ''} ${extra}>${label}</button>`;
  if (m) { const f = day(m), n = new Date(f.getFullYear(), f.getMonth() + 1, 0).getDate();
    box.innerHTML = `<div class="hdr"><span class="sp">${say(m, { month: 'long', year: 'numeric' })}</span><button type="button" class="ic" data-p="<" aria-label="Month before">${I.l}</button><button type="button" class="ic" data-p=">" aria-label="Month after">${I.r}</button></div><div class="mo">${'SMTWTFS'.split('').map(c => `<b>${c}</b>`).join('')}${'<i></i>'.repeat(f.getDay())}${Array.from({ length: n }, (_, i) => { const d = m.slice(0, 8) + pad(i + 1); return B(d, i + 1, d === el.value, `${el.min && d < el.min ? 'disabled' : ''} aria-label="${say(d)}"`, d === today() ? 'td' : ''); }).join('')}</div>`; return; }
  const t = mins(el.value || '12:00'), h = t / 60 | 0, q = t % 60, pm = h >= 12;
  box.innerHTML = `<div class="tm"><div class="col hrs">${[12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(v => B('h' + v % 12, v, h % 12 === v % 12)).join('')}</div><div class="col mns">${[0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55].map(v => B('m' + v, ':' + pad(v), q === v)).join('')}</div><div class="col">${B('a0', 'am', !pm)}${B('a1', 'pm', pm)}</div></div>`;
}
function picked(p) {
  const { el, m } = pick, put = v => { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); };
  if (p === '<' || p === '>') { pick.m = moveMonth(m, p === '<' ? -1 : 1); return fillPick(); }
  if (m) { put(p); el.dispatchEvent(new Event('change', { bubbles: true })); return unpick(true); }
  const t = mins(el.value || '12:00'); let h = t / 60 | 0, q = t % 60; const v = +p.slice(1); if (p[0] === 'h') h = v + (h >= 12 ? 12 : 0); if (p[0] === 'm') q = v; if (p[0] === 'a') h = h % 12 + v * 12; put(hhmm(h * 60 + q)); fillPick(); $(`#pick [data-p="${p}"]`)?.focus();
  el.dispatchEvent(new Event('change', { bubbles: true })); if (!el.isConnected) unpick();
}
document.addEventListener('pointerdown', e => { if (pick && !e.target.closest('#pick') && e.target !== pick.el) unpick(); }, true);
document.addEventListener('click', e => { const p = e.target.closest('#pick [data-p]'); if (p) { e.stopPropagation(); return picked(p.dataset.p); } if (e.target.closest('#pick')) return e.stopPropagation(); const i = e.target.closest('input[type=date],input[type=time]'); if (i && !arranging) picker(i); }, true);
document.addEventListener('keydown', e => { const i = e.target.matches?.('input[type=date],input[type=time]') && e.target; if (pick && e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); return unpick(true); } if (i && (e.key === ' ' || e.key === 'F4' || (e.altKey && e.key === 'ArrowDown'))) { e.preventDefault(); picker(i); $('#pick .on, #pick button')?.focus(); } else if (pick && e.key === 'Tab' && !e.target.closest('#pick')) unpick(); }, true);
document.addEventListener('submit', () => unpick(), true); document.addEventListener('scroll', e => { if (pick && !e.target.closest?.('#pick')) unpick(); }, true); addEventListener('resize', () => unpick());

/* ---- looks ---- */
let painted = 0;
async function paint() {
  const n = ++painted, bg = $('#bg'), top = $('i', bg); let src = S.look.bg === 'photo' ? await Pics.get('bg') : null; if (!src) { if (S.look.bg === 'photo') S.look.bg = 'princess'; src = await Scene.picture(S.look.bg); }
  const t = await Scene.theme(src); if (n !== painted) return; const R = document.documentElement.style, h = +R.getPropertyValue('--h') || 5; let to = t.h; if (to - h > 180) to -= 360; if (h - to > 180) to += 360; R.setProperty('--h', to.toFixed(1)); R.setProperty('--k', t.k.toFixed(2)); R.setProperty('--lift', t.dark ? .14 : 0);
  if (!bg.dataset.on || Scene.still()) { bg.style.backgroundImage = `url(${src})`; bg.dataset.on = 1; return; }
  top.style.backgroundImage = `url(${src})`; top.animate([{ opacity: 0, transform: 'scale(1.06)' }, { opacity: 1, transform: 'none' }], { duration: 900, easing: 'ease-out' }).onfinish = () => { bg.style.backgroundImage = `url(${src})`; };
}
function lamps() { document.body.classList.toggle('calmed', S.look.motion === false); Bear.set(S.look.bear !== false); document.body.classList.toggle('twinkle', S.look.lights === 'twinkle'); document.body.classList.toggle('nolights', S.look.lights === 'off'); document.documentElement.style.setProperty('--glass', S.look.glass / 100); }
async function lookPanel() {
  const L = S.look, own = await Pics.get('bg'), opts = [['princess', 'Princess'], ['artsy', 'Artsy'], ['blend', 'Blend'], ...(own ? [['photo', 'My picture']] : [])], f = document.activeElement?.closest?.('#look [data-act]')?.dataset;
  $('#look').innerHTML = `<h2>Look</h2><div id="bgs">${opts.map(([v, n]) => `<button data-act="bg" data-v="${v}" aria-pressed="${L.bg === v}"><i></i>${n}</button>`).join('')}</div><label class="btn" style="width:100%"><input type="file" accept="image/*" data-ch="photo">Use my own picture</label><p class="mut" style="margin:10px 0">The widgets change colour to match it.</p>
  <div class="set"><span>Fairy lights</span><div class="seg">${[['twinkle', 'Twinkle'], ['steady', 'Steady'], ['off', 'Off']].map(([v, n]) => `<button data-act="lights" data-v="${v}" aria-pressed="${L.lights === v}">${n}</button>`).join('')}</div></div>
  <div class="set"><label for="glass">See-through</label><input id="glass" type="range" min="40" max="92" value="${L.glass}" style="direction:rtl"></div>
  <div class="set"><span>Animations</span><button class="sw" role="switch" data-act="motion" aria-checked="${L.motion !== false}" aria-label="Animations"></button></div>
  <div class="set"><span>Teddy bear</span><button class="sw" role="switch" data-act="bear" aria-checked="${L.bear !== false}" aria-label="Teddy bear"></button></div>
  ${desk ? `<div class="set"><span>Remind me 10 minutes before things<br><span class="mut">While the app is open</span></span><button class="sw" role="switch" data-act="remind" aria-checked="${S.remind}" aria-label="Reminders"></button></div>` : ''}
  <div class="row wrap" style="margin-top:8px"><button class="btn" data-act="arrange">Edit widgets</button><button class="btn q" data-act="layout">Reset this page's widgets</button><button class="btn q" data-act="party">Fireworks</button></div><p class="mut" style="margin:12px 0 0">Press and hold any widget to move things around, like on an iPhone. Pull a corner to resize. Press Done when it looks right.</p>`;
  if (f) $(`#look [data-act=${f.act}]${f.v ? `[data-v=${f.v}]` : ''}`)?.focus();
  $$('#bgs button').forEach(async b => { $('i', b).style.backgroundImage = `url(${b.dataset.v === 'photo' ? own : await Scene.picture(b.dataset.v)})`; });
}
function openLook(on) { const l = $('#look'); if (on) lookPanel(); l.classList.toggle('shut', !on); $('#lookb').setAttribute('aria-expanded', on); }

/* ---- coach ---- */
async function ask(q) {
  if (coach.busy || !caps.sample) return; coach = { t: 'Thinking...', busy: true }; draw('coach'); const { f, e, p, m } = workout(cur), out = t => { coach.t = t; const s = $('#say'); if (s) s.textContent = t; };
  const ctx = `You are a warm, brief coach inside a personal planner. The person is training gradually for the Canadian Armed Forces FORCE evaluation (${Object.values(TESTS).map(t => `${t.n}: ${t.goal}`).join('; ')}), starts school in January 2027, and tends to overplan, so suggest one or two small things, never a long list. Never give diet, calorie or weight-loss advice. For pain, injury or medicine questions, say to ask a health professional. Plain text, under 110 words, no markdown.
Day: ${say(cur)}. Energy: ${e}. Workout: ${FOCUS[f]}, ${PHASES[p][0]} phase: ${m.map(x => `${x[0]} ${x[1]} x ${x[2]}`).join(', ') || 'rest'}. Fixed plans: ${fixedOn(cur).map(b => b.n).join(', ') || 'none'}. Open tasks: ${tasksOn(cur).filter(t => !t.done).map(t => t.n).join(', ') || 'none'}. Best results: ${Object.entries(S.tests).filter(([, l]) => l.length).map(([k, l]) => `${TESTS[k].n} ${showRes(k, (TESTS[k].up ? Math.max : Math.min)(...l.map(x => x.v)))}`).join(', ') || 'none yet'}.
Question: ${q}`;
  try { const r = await caps.sample(ctx, { cache: false, onText: ({ text }) => out(text) }); coach.t = r.text; } catch (x) { coach.t = x?.code === 'not_granted' ? 'The coach needs your permission to use Claude.' : x?.code === 'rate_limited' ? 'The coach needs a break. Try again later.' : 'The coach could not answer just now. Try again.'; }
  coach.busy = false; draw('coach');
}

/* ---- the installed app, on Mac and Windows ---- */
let desk = null; const told = new Set();
function badge() { const n = tasksOn(today()).filter(t => !t.done).length; desk?.app.dock.setBadge(n ? String(n) : '').catch(() => { }); }
async function wake() {
  const use = n => window.claude?.use ? claude.use(n).catch(() => null) : null;
  Promise.resolve(use('sample')).then(s => { if (s) { caps.sample = s; draw('coach'); } }); Promise.resolve(use('downloads')).then(d => { if (d) { caps.downloads = d; draw('backup'); } });
  const d = await use('desktop'); if (!d) return;
  if (!d.window) { const b = $('#install'), offer = s => { if (s === 'cancelled' || s === 'opened') return; const open = s === 'installed' && d.install.open; b.hidden = !(open || s === 'available'); b.textContent = open ? 'Open app' : 'Install app'; b.onclick = () => d.install[open ? 'open' : 'request']().then(offer, () => toast('That did not work. Try Install as app in the Claude menu.')); }; d.install?.state().then(offer, () => { }); return; }
  desk = d; d.app.dock.setIcon(IMG.icon).catch(() => { }); badge();
  if (await d.os.platform().catch(() => '') === 'darwin') { document.body.classList.add('mac'); headline(); }
  d.window.setOptions({ titleBarStyle: 'hiddenInset', trafficLightPosition: { x: 20, y: 19 }, dragHeight: 10, width: 1204, height: 720, minWidth: 420, minHeight: 600 }).catch(() => document.body.classList.remove('mac'));
}
let dayWas = today();
setInterval(() => {
  const t = today(), n = nowMin(); if (t !== dayWas) { if (cur === dayWas) cur = t; if (t.slice(0, 7) !== dayWas.slice(0, 7)) smallAt = t.slice(0, 8) + '01'; dayWas = t; record(); save(); headline(); all(); badge(); } else if (S.tab === 'today' && !$('[data-w=plan]')?.contains(document.activeElement)) draw('plan');
  if (!S.remind || !desk) return; const tell = (k, body) => { if (told.has(t + k)) return; told.add(t + k); desk.notification.show({ body }).catch(() => { }); };
  [...fixedOn(t), ...tasksOn(t).filter(x => !x.done)].forEach(b => { if (b.t != null && b.t - n <= 10 && b.t - n > 0) tell(b.id + b.t, `${b.n} at ${clock(b.t)}`); });
  if (n >= 1230 && S.small.some(g => !S.ticks[t]?.[g.id])) tell('small', 'A few habits are still open for today.');
}, 30000);

/* ---- begin; half-typed text survives an update of the page ---- */
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ f: $$('#board input[id],#board textarea[id]').filter(i => i.type !== 'file' && i.value).map(i => [i.id, i.value]) }));
record(); lamps(); show(S.tab); blob(); document.fonts?.ready.then(() => { blob(); headline(); }); addEventListener('resize', () => { blob(); headline(); });
const back = d => d?.f?.forEach?.(([k, v]) => { const i = document.getElementById(k); if (i) i.value = v; }); hot?.ready ? hot.ready(back) : back(hot?.data);
paint(); wake();
