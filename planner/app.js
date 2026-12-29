// Screens, widgets, dragging and resizing, tabs, looks, and the desktop app hooks.
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const listen = (type, f, first) => document.addEventListener(type, f, first);
const esc = v => String(v).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
const svg = p => `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="${p}"/></svg>`;
const I = { x: svg('M5 5l10 10M15 5L5 15'), l: svg('M12.500 4L6.500 10l6 6'), r: svg('M7.500 4l6 6-6 6'), p: svg('M10 3.500v13M3.500 10h13'), v: svg('M3.500 10.500l4.500 4.500 9-10') };
const ic = (act, label, icon, data = '', cls = '') => `<button class="ic ${cls}" data-act="${act}" ${data} aria-label="${esc(label)}" title="${esc(label)}">${icon}</button>`;
const del = (act, id, label = 'Remove', extra = '') => ic(act, label, I.x, `${extra} data-id="${id}"`, 'x');
const beside = (act, back, on) => ic(act, back, I.l, 'data-n="-1"') + ic(act, on, I.r, 'data-n="1"');
const onOff = (act, on, label) => `<button class="sw" role="switch" data-act="${act}" aria-checked="${on}" aria-label="${label}"></button>`;
const choices = (act, L, on, top = '') => L.map(([v, n]) => `<button data-act="${act}" data-v="${v}" aria-pressed="${on === v}">${top}${n}</button>`).join('');
const options = (L, on) => L.map(([v, n]) => `<option value="${v}" ${on === v ? 'selected' : ''}>${n}</option>`).join('');
const bar = share => `<div class="bar" style="--p:${share}%"><i></i></div>`;
const field = (id, hint, label, max, name = 'n') => `<input id="f-${id}" name="${name}" placeholder="${hint}" ${label ? `aria-label="${label}"` : ''} ${max ? `maxlength="${max}"` : ''} autocomplete="off" required>`;
const form = (kind, inside, { more, extra = '', wrap = more, button = 'Add', cls = '' } = {}) => `<form class="add ${wrap ? 'wrapf' : ''}" data-form="${kind}" ${more ? `data-more="${more}"` : ''} ${extra}>${inside}<button class="btn ${cls}">${button}</button></form>`;
const initials = [...'SMTWTFS'].map(c => `<b>${c}</b>`).join(''), WEEKDAYS = [1, 2, 3, 4, 5, 6, 0];
const tick = (act, id, on, html, extra = '', right = '', c) => `<li ${c == null ? '' : `style="--pink:${tintOf(c)}"`} class="tick ${on ? 'on' : ''} ${just === id ? 'just' : ''}"><button class="box" data-act="${act}" data-id="${id}" ${extra} role="checkbox" aria-checked="${!!on}" aria-label="Done">${I.v}</button><span class="tx">${html}</span>${right}</li>`;
const more = new Set(), plus = (k, w, label) => ic('more', more.has(k) ? 'Close' : label, more.has(k) ? I.x : I.p, `data-k="${k}" data-w="${w}"`);   // forms stay tucked away until asked for
const s$ = t => `<span class="s">${esc(t)}</span>`;
let cur = today(), just = null, monthAt = today().slice(0, 8) + '01', smallAt = monthAt, weekOf = null, slide = '', coach = { t: '', b: [], fresh: false }, caps = {}, left = 0, editing = false, adding = false, scoreAt = 0, shown = 0, ringRun = 0, lit = 0;
if (monthAt < '2027-01-01') monthAt = '2027-01-01'; // the calendar opens on 2027, the goals grid on the real month

/* ---- the day's ring: one colour, filled to the share of the day that is done ---- */
const share = x => x?.n ? x.d / x.n : 0;
function ringArt(part, R, w) {                          // R: middle of the ring, w: its width; drawn in a box just big enough
  const c = R + w / 2, whole = 2 * Math.PI * R, some = part > .0005, cap = t => `<circle cx="${c + R * Math.sin(t * 2 * Math.PI)}" cy="${c - R * Math.cos(t * 2 * Math.PI)}" r="${w / 2}" fill="${tintOf(0)}"/>`;
  return `<circle class="tr" cx="${c}" cy="${c}" r="${R}" stroke-width="${w}"/>${some && part <= .999 ? cap(0) + cap(part) : ''}${some ? `<circle class="pr" cx="${c}" cy="${c}" r="${R}" stroke-width="${w}" stroke="${tintOf(0)}" stroke-dasharray="${Math.max(.01, part * whole)} ${whole * 2}" transform="rotate(-90 ${c} ${c})"></circle>` : ''}`;
}

/* ---- widgets ---- */
const W = {
  tasks: { t: () => cur === today() ? 'Today' : say(cur, { weekday: 'long' }), o: 0, h: () => `${cur !== today() ? '<button class="btn q" data-act="now">Today</button>' : ''}${beside('day', 'Day before', 'Day after')}`, r() {
    const list = tasksOn(cur), open = list.filter(t => !t.done).length, late = cur === today() ? S.tasks.filter(t => t.d < cur && !t.done) : [];
    return `<div class="mut">${say(cur, LONG)}${list.length ? `, ${list.length - open} of ${list.length} done${list.length > 5 ? '. Could one wait?' : ''}` : ''}</div>
    <ul class="${list.length > 5 ? 'snug' : ''}">${list.map(t => tick('task', t.id, t.done, `<span title="${esc(t.n)}">${s$(t.n)}</span>`, '', `${t.t != null && !t.done ? `<span class="tag">${clock(t.t)}</span>` : ''}${del('deltask', t.id)}`, t.c)).join('') || '<li class="empty">Nothing yet. Three things is a full day.</li>'}</ul>
    ${late.length ? `<button class="btn q" data-act="carry">Bring over ${late.length} unfinished</button>` : ''}
    ${form('task', field('task', 'Add a task', 'New task', 140))}`; } },
  small: { t: () => 'Daily habits', o: 6, h: () => `<span class="mut">${say(smallAt, { month: 'short', year: 'numeric' })}</span>${beside('smonth', 'Month before', 'Month after')}<button class="btn q" data-act="hedit" aria-pressed="${editing}">${editing ? 'Done' : 'Edit'}</button>${S.small.length < 12 ? `<button id="plus" class="ic" data-act="hadd" aria-label="Add habit" title="Add habit">${I.p}</button>` : ''}`,
    fit(el) {                                           // the biggest squares that show every habit without scrolling
      const bd = $('.body', el), box = $('#habs', el), n = box.children.length; if (!n) return; const cs = getComputedStyle(bd), w = bd.clientWidth - parseFloat(cs.paddingLeft) * 2, ht = bd.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom), g = 8, first = day(smallAt), rows = Math.ceil((first.getDay() + monthLength(first)) / 7), head = editing ? 72 : 57; let best = [0, 1];
      for (let c = 1; c <= n; c++) { const k = Math.ceil(n / c), q = Math.min(((w - g * (c - 1)) / c - 18 - 12) / 7, ((ht - g * (k - 1)) / k - head - (rows - 1) * 2) / rows); if (q > best[0]) best = [q, c]; }
      box.style.setProperty('--sq', clamp(Math.floor(best[0] * 2) / 2, 9, 34) + 'px'); box.style.setProperty('--c', best[1]);
    }, r() {
    const m = day(smallAt), t = today(), here = t.slice(0, 7) === smallAt.slice(0, 7);
    const month = g => `${initials}${'<i class="gap"></i>'.repeat(m.getDay())}${times(monthLength(m), i => { const d = smallAt.slice(0, 8) + pad(i + 1), on = !!S.ticks[d]?.[g.id], c = `sq ${on ? 'fill' : ''} ${d === t ? 'now' : ''} ${d > t ? 'late' : ''} ${just === d + g.id ? 'just' : ''}`;
      return editing ? `<button class="${c}" data-act="hday" data-d="${d}" data-id="${g.id}" aria-pressed="${on}" ${d > t ? 'disabled' : ''} aria-label="${esc(g.n)}, ${say(d, LONG)}"></button>` : `<i class="${c}"></i>`; }).join('')}`;
    const cards = S.small.map(g => { const col = `style="--g:${tintOf(g.c)}"`, on = !!S.ticks[t]?.[g.id], sum = Object.keys(S.ticks).filter(k => k.startsWith(smallAt.slice(0, 7)) && S.ticks[k][g.id]).length;
      return editing ? `<div class="hab" ${col}><span class="row"><input id="f-h-${g.id}" data-ch="hname" data-id="${g.id}" value="${esc(g.n)}" maxlength="30" aria-label="Habit name">${ic('delsmall', `Remove ${g.n}`, I.x, `data-id="${g.id}"`)}</span><span class="mon">${month(g)}</span></div>`
        : `<button ${col} class="hab ${just === t + g.id ? 'yay' : ''}" data-act="habit" data-id="${g.id}" aria-pressed="${on}" ${here ? '' : 'disabled'} aria-label="${esc(g.n)}: ${on ? 'done' : 'not done'} today, ${sum} days this month"><span class="hn">${esc(g.n)}</span><span class="mon">${month(g)}</span></button>`; }).join('');
    return `<div id="habs" class="${slide}">${cards || (adding ? '' : '<p class="empty">Press + to add your first habit.</p>')}${adding ? '<form class="hab" data-form="small"><label for="f-small" class="hn">New habit</label>' + field('small', 'Read, stretch', '', 30) + '<span class="row"><button class="btn">Add</button><button type="button" class="btn q" data-act="hadd">Cancel</button></span></form>' : ''}</div>`; } },
  score: { t: () => cur === today() ? 'Today so far' : 'How it went', o: -5,
    fit(el) { const bd = $('.body', el), box = $('#score', el), w = bd.clientWidth - 28, side = w >= 440, q = side ? Math.min(w * .3, bd.clientHeight - 20) : Math.min(w * .5, bd.clientHeight - 118); box.classList.toggle('side', side); box.style.setProperty('--ring', clamp(q, 76, 230) + 'px'); }, r() {
    const x = scoreOn(cur), p = pct(x), b = before(cur), wk = shift(sunday(cur), 7 * scoreAt), best = Object.keys(S.score).filter(k => S.score[k].n).sort((m, n) => pct(S.score[n]) - pct(S.score[m]) || (m < n ? 1 : -1))[0];
    let line = '';
    if (p == null) line = cur < today() ? 'Nothing was tracked this day.' : 'Add a task or a habit to start.';
    else if (cur > today()) line = `${x.n} things lined up.`;
    else if (!b) line = cur === today() ? 'This is the score to beat tomorrow.' : '';
    else if (p > b.p) line = `Ahead of ${b.name}'s ${b.p}%`;
    else if (cur < today()) line = `${capital(b.name)} was ${b.p}%`;
    else if (p === 100) line = `Perfect again, same as ${b.name}`;
    else { let k = 1; while (x.d + k < x.n && pct({ d: x.d + k, n: x.n }) <= b.p) k++; line = `${k} more to ${b.p === 100 ? 'match' : 'beat'} ${b.name}'s ${b.p}%`; }
    return `<div id="score"><div class="big1"><div class="ring ${p === 100 ? 'full' : ''}" role="img" aria-label="${p == null ? 'No score' : `${p} percent done`}"><svg viewBox="0 0 120 120"></svg><div class="pc"><b><span>${p ?? 0}</span><small>%</small></b><i>${x?.n ? `${x.d} of ${x.n}` : ''}</i></div></div><div class="say"><p>${line}</p>${best ? `<span class="mut">Best day: ${pct(S.score[best])}%, ${say(best, SHORT)}</span>` : ''}</div></div>
    <div class="past"><div class="row"><span class="mut sp">${dates(wk)}</span>${beside('sweek', 'Week before', 'Week after')}</div>
    <div class="wkr ${slide}">${week(wk).map(s => { const x = s > today() ? null : scoreOn(s), q = pct(x); return `<button data-act="sday" data-d="${s}" class="${s === cur ? 'sel' : ''} ${q === 100 ? 'full' : ''}" aria-label="${say(s)}${q == null ? '' : `, ${q} percent`}"><span>${'SMTWTFS'[day(s).getDay()]} <b>${+s.slice(8)}</b></span><svg viewBox="0 0 40 40">${ringArt(share(x), 16.5, 7)}</svg><em>${q == null ? '' : q + '%'}</em></button>`; }).join('')}</div></div></div>`; },
    after(el) {                                         // the ring fills from where it last was, and the number counts along
      const x = scoreOn(cur), p = pct(x) ?? 0, to = share(x), art = $('.ring svg', el), n = $('.pc span', el), run = ++ringRun, was = lit, from = shown; lit = to; shown = p;
      const put = e => { n.textContent = Math.round(from + (p - from) * e); art.innerHTML = ringArt(e === 1 ? to : was + (to - was) * e, 53, 14); };
      if (Scene.still() || (from === p && was === to)) return put(1);
      put(0); glide(900, k => { if (run !== ringRun || !n.isConnected) return false; put(1 - (1 - k) ** 4); });
    } },
  plan: { t: () => 'Day plan', o: -8, h: () => plus('plan', 'plan', 'Add to the plan'), r() {
    const a = 7, z = 22, H = 100 / (z - a), wo = fixedOn(cur), tk = tasksOn(cur).filter(t => t.t != null), y = m => (clamp(m, a * 60, z * 60) - a * 60) / 60 * H;
    const all = [...wo.filter(b => b.t != null), ...tk.map(t => ({ ...t, k: 'task', g: 1, tint: tintOf(t.c) }))].sort((p, q) => p.t - q.t); let end = -1, col = 0;
    const blks = all.map((b, i) => { col = b.t < end ? col + 1 : 0; end = Math.max(end, b.t + b.m); return `<div class="blk g${b.g} ${b.done ? 'dn' : ''}" style="${b.tint ? `--g:${b.tint};` : ''}top:${y(b.t)}%;height:calc(${y(b.t + b.m) - y(b.t)}% - 2px);left:${3 + col * 18}px;animation-delay:${i * 40}ms" title="${esc(b.n)}, ${clock(b.t)}"><b>${esc(b.n)}</b>${b.k === 'block' ? del('delblock', b.id) : ''}</div>`; }).join('');
    const free = wo.filter(b => b.t == null), now = nowMin();
    return `<button class="btn" data-act="replan">Replan my day</button>${left ? `<p>${left} did not fit. <button class="btn q" data-act="tomorrow">Move to tomorrow</button></p>` : ''}${free.map(b => `<p><span class="tag">All day</span> ${esc(b.n)}</p>`).join('')}
    <div id="plan">${times(z - a + 1, i => `<div class="hr" style="top:${i * H}%"><span>${(a + i) % 12 || 12} ${a + i < 12 ? 'am' : 'pm'}</span></div>`).join('')}${blks}${cur === today() && now > a * 60 && now < z * 60 ? `<div id="nowl" style="top:${y(now)}%"></div>` : ''}</div>
    ${more.has('plan') ? form('block', field('bn', 'What', 'What', 80) + '<input id="f-bt" name="t" type="time" value="16:00" aria-label="Start" required>', { more: 'plan' }) : ''}`; } },
  gym: { t: () => 'Workout', o: 10, r() {
    const { f, e, p, m } = workout(cur), k = S.sets[cur] || {};
    return `<div class="row wrap"><b>${FOCUS[f]}</b><span class="tag">${PHASES[p][0]}</span></div>${f === 'rest' ? '<p class="empty">No workout today. Rest is part of training.</p>' : `<p class="mut">${f === 'walk' ? 'Keep it at a pace where you can talk.' : `${PHASES[p][1]} Bag: ${PHASES[p][2]}.`}</p>
    <div class="seg" role="group" aria-label="Energy">${choices('energy', [['low', 'Low'], ['ok', 'Okay'], ['great', 'Great']], e)}</div>
    <ul>${m.map(([n, s, r], i) => tick('set', f + i, k[f + i], `${s$(n)} <span class="mut">${s > 1 ? `${s} × ` : ''}${r}</span>`)).join('')}</ul><p class="mut last">Stop if something hurts.</p>`}`; } },
  count: { t: () => 'Coming up', o: 14, h: () => plus('count', 'count', 'Add a date'), r: () => `<div class="soon">${S.dates.map(x => [x, gap(today(), x.d)]).filter(([, n]) => n >= 0).sort((a, b) => a[1] - b[1]).map(([x, n]) => `<div class="row"><span class="sp"><b class="big">${n}</b> <span class="mut">${n === 1 ? 'day' : 'days'} to</span><br>${esc(x.n)}</span>${del('deldate', x.id)}</div>`).join('') || '<p class="empty">Add something to look forward to.</p>'}</div>
    ${more.has('count') ? form('date', field('dn', 'What', 'What', 60) + '<input id="f-dd" name="d" type="date" aria-label="Date" required>', { more: 'count' }) : ''}` },
  coach: { t: () => 'Mini coach', o: -4, r: () => `<div class="row wrap">${[['What first?', 'What should I do first?'], ['Pep talk', 'Give me a pep talk'], ['Easier workout', 'Make my workout easier']].map(([n, q]) => `<button class="btn q" data-act="ask" data-q="${q}">${n}</button>`).join('')}</div>${coach.t ? `<div id="say" class="${coach.fresh ? 'fresh' : ''}" role="status">${esc(coach.t)}</div>${coach.b.length ? `<div class="row wrap cb">${coach.b.map(([n, a, v]) => `<button class="btn" data-act="cdo" data-k="${a}" data-v="${esc(String(v ?? ''))}">${esc(n)}</button>`).join('')}</div>` : ''}` : ''}
    ${form('ask', field('ask', 'Ask me', 'Question', 300, 'q'), { button: 'Ask' })}` },
  tests: { t: () => 'FORCE tests', o: -12, r: () => `${Object.entries(TESTS).map(([k, t]) => { const b = bestOf(k), pc = b == null ? 0 : Math.min(100, t.up ? b / t.best * 100 : t.best / b * 100);
    return `<div class="item" title="${t.goal}${t.up ? '' : ` in ${showRes(k, t.best)}`}"><div class="row"><span class="sp">${t.n}</span><b class="mut">${b == null ? `Goal ${showRes(k, t.best)}` : pc >= 100 ? `${showRes(k, b)}, met` : `${showRes(k, b)} / ${showRes(k, t.best)}`}</b>${b == null ? '' : del('undotest', k, 'Remove the last result')}</div>${bar(pc)}</div>`; }).join('')}
    ${form('test', `<select id="f-tk" name="k" aria-label="Test">${options(Object.entries(TESTS).map(([k, t]) => [k, t.n]))}</select>${field('tv', 'Like 3:45', 'Result', 0, 'v')}`, { wrap: true, button: 'Save' })}` },

  cal: { t: () => weekOf ? `Week of ${say(weekOf, LONG)}` : say(monthAt, { month: 'long', year: 'numeric' }), o: 0,
    h: () => `${weekOf ? '<button class="btn q" data-act="mback">Whole month</button>' : ''}${beside('cal', 'Back', 'Forward')}`, r() {
      const t = today(), chip = (x, more = '') => `<span class="chip g${x.g}">${esc(x.n)}${more}</span>`;
      const cell = (d, cls, act, label, head, chips) => `<button class="cd ${d === t ? 'now' : ''} ${cls}" data-act="${act}" data-d="${d}" aria-label="Open ${label}"><b>${head}</b>${chips}</button>`;
      const sheet = (cls, cells) => `<div class="cal ${cls} ${slide}">${DOW.map(d => `<span class="dn">${d.slice(0, 3)}</span>`).join('')}${cells.join('')}</div>`;
      if (weekOf) return sheet('wk', week(weekOf).map((d, i) => { const { f } = workout(d);
        return cell(d, '', 'open', say(d), `${DOW[i].slice(0, 3)} ${+d.slice(8)}`, [...keyOn(d).map(x => chip(x)), ...fixedOn(d).map(x => chip(x, x.t != null ? `<small>${clock(x.t)}</small>` : '')), f === 'rest' ? '' : chip({ n: FOCUS[f], g: 5 }), ...tasksOn(d).map(x => chip({ n: (x.done ? '✓ ' : '') + x.n, g: 1 }))].join('')); }));
      const m = day(monthAt), from = sunday(monthAt);
      return sheet('', times(Math.ceil((m.getDay() + monthLength(m)) / 7) * 7, i => { const d = shift(from, i), x = [...keyOn(d), ...fixedOn(d), ...tasksOn(d).map(q => ({ n: q.n, g: 1 }))], n = x.length;
        return cell(d, d.slice(0, 7) !== monthAt.slice(0, 7) ? 'off' : '', 'week', `the week of ${say(d)}${n ? `, ${n} things` : ''}`, +d.slice(8), x.slice(0, n > 2 ? 1 : 2).map(q => chip(q)).join('') + (n > 2 ? `<span class="mut" style="font-size:13px;line-height:1.2">${n - 1} more</span>` : '')); })); } },
  school: { t: () => 'School deadlines', o: 8, r: () => `${form('school', `${field('sn', 'Essay, exam, project', 'What is due', 80)}<select id="f-sk" name="k" aria-label="Kind">${options([['essay', 'Essay'], ['exam', 'Exam'], ['project', 'Project'], ['homework', 'Homework']])}</select><input id="f-sd" name="d" type="date" min="${today()}" aria-label="Due date" required>`, { wrap: true, extra: 'style="margin:0 0 6px"', button: 'Split up' })}
    ${[...S.school].sort((a, b) => a.due < b.due ? -1 : 1).map(x => { const st = S.tasks.filter(t => t.dl === x.id), n = st.filter(t => t.done).length, g = gap(today(), x.due), k = 's:' + x.id, big = more.has(k); return `<div class="item"><div class="row"><b class="sp">${esc(x.n)}</b><span class="tag">${g < 0 ? 'Past' : g === 0 ? 'Today' : g === 1 ? 'Tomorrow' : `${g} days`}</span><button class="btn q" data-act="more" data-k="${k}" data-w="school" aria-expanded="${big}">${big ? 'Less' : `${n} of ${st.length}`}</button>${del('delschool', x.id)}</div>${bar(st.length ? n / st.length * 100 : 0)}<ul>${(big ? st : st.filter(t => !t.done).slice(0, 1)).map(t => tick('task', t.id, t.done, `${s$(t.n.replace(` (${x.n})`, ''))} <span class="mut">${say(t.d, SHORT)}</span>`)).join('')}</ul></div>`; }).join('') || '<p class="empty">Add a deadline and it becomes small steps on the days before it.</p>'}` },
  routine: { t: () => 'Weekly routine', o: -8, h: () => plus('routine', 'routine', 'Add to the week'), r: () => `<ul>${[...S.routine].sort((a, b) => (a.d + 6) % 7 - (b.d + 6) % 7 || a.t - b.t).map(r => `<li class="row"><span class="tag" style="width:42px;text-align:center">${DOW[r.d].slice(0, 3)}</span><span class="sp">${esc(r.n)}</span><input type="time" style="width:98px" data-ch="rtime" data-id="${r.id}" value="${hhmm(r.t)}" aria-label="Start of ${esc(r.n)}">${del('delroutine', r.id)}</li>`).join('') || '<li class="empty">Add what happens every week.</li>'}</ul>
    ${more.has('routine') ? form('routine', `${field('rn', 'Every week', 'What', 60)}<select id="f-rd" name="d" aria-label="Day">${options(WEEKDAYS.map(d => [d, DOW[d]]))}</select><input id="f-rt" name="t" type="time" value="17:00" aria-label="Start" required>`, { more: 'routine' }) : ''}` },
  split: { t: () => 'Gym week', o: 12, r: () => `<ul>${WEEKDAYS.map(d => `<li class="row"><span class="sp">${DOW[d].slice(0, 3)}</span><select style="width:112px" data-ch="split" data-id="${d}" aria-label="${DOW[d]}">${options(Object.entries(FOCUS), S.split[d])}</select></li>`).join('')}</ul>` },
  ics: { t: () => 'Add my calendar', o: -14, r: () => `<div class="row"><label class="btn"><input type="file" accept=".ics,text/calendar" data-ch="ics">Choose file</label><span class="mut" title="In Apple Calendar: File, Export, Export">an exported .ics</span>
    ${S.events.length ? `<button class="btn q" data-act="clearics" title="Remove imported events">Clear ${S.events.length}</button>` : ''}</div>` },

  goals: { t: () => 'Big goals', o: 0, h: () => plus('goal', 'goals', 'Add a big goal'), r: () => `<div class="gg">${S.goals.map(g => { const n = g.s.filter(x => x.done).length, big = more.has('a:' + g.id), top = [...g.s.filter(y => !y.done), ...g.s.filter(y => y.done)].slice(0, 3), keep = big || g.s.length <= 4 ? g.s : g.s.filter(x => top.includes(x)); return `<div class="goal"><div class="row"><b class="sp">${esc(g.n)}</b><span class="mut">${n} of ${g.s.length}</span>${plus('g:' + g.id, 'goals', 'Add a step')}${del('delgoal', g.id, 'Remove goal')}</div>${bar(g.s.length ? n / g.s.length * 100 : 0)}<ul>${keep.map(x => tick('step', x.id, x.done, s$(x.n), `data-g="${g.id}"`, del('delstep', x.id, 'Remove step', `data-g="${g.id}"`))).join('')}</ul>${g.s.length > 4 ? `<button class="btn q" data-act="more" data-k="a:${g.id}" data-w="goals">${big ? 'Show less' : `${g.s.length - 3} more`}</button>` : ''}${more.has('g:' + g.id) ? form('step', field('st-' + g.id, 'Next small step', 'New step for ' + esc(g.n), 120), { more: 'g:' + g.id, wrap: false, extra: `data-g="${g.id}"`, cls: 'q' }) : ''}</div>`; }).join('')}</div>${more.has('goal') ? form('goal', field('goal', 'A new big goal', 'New goal', 80), { more: 'goal', wrap: false, button: 'Add goal' }) : ''}` },
  vision: { t: () => 'Vision board', o: 10, h: () => '<label class="btn"><input type="file" accept="image/*" multiple data-ch="vision">Add pictures</label>', r: () => S.vision.length ? `<div id="vis">${S.vision.map(v => `<figure><img data-pic="${v}" alt="Vision board picture">${ic('delvis', 'Remove picture', I.x, `data-id="${v}"`)}</figure>`).join('')}</div>` : '<p class="empty">Pin pictures of the life you are working toward.</p>' },
  check: { t: () => 'Check-in', o: -8, r() {
    const t = today(), due = CHECKS.filter(d => d <= t && !S.checks[d]).pop(), next = CHECKS.find(d => d > t), done = CHECKS.filter(d => S.checks[d]).reverse(), Q = [['a', 'What went well?'], ['b', 'What felt heavy?'], ['c', 'What matters for the next 3 months?']];
    return `${due ? form('check', Q.map(([k, q]) => `<label>${q}<textarea id="f-ck-${k}" name="${k}" maxlength="1500"></textarea></label>`).join(''), { wrap: true, extra: `data-d="${due}" style="margin:0"`, button: 'Save check-in' }) : next ? `<div class="row"><b class="big">${gap(t, next)}</b><span>days to your next check-in, ${say(next, LONG)}. Three quick questions.</span></div>` : '<p class="empty">All four check-ins are done.</p>'}
    ${done.map(d => `<div class="item"><b>${say(d, LONG)}</b>${Q.map(([k, q]) => S.checks[d][k] ? `<p style="margin:6px 0 0"><span class="mut">${q}</span><br>${esc(S.checks[d][k])}</p>` : '').join('')}</div>`).join('')}`; } },
  backup: { t: () => 'Backup', o: 6, r: () => `<p class="mut">Saved on this computer only. Pictures are not in the backup.</p><div class="row wrap">${caps.downloads ? '<button class="btn" data-act="savefile">Save file</button>' : ''}<button class="btn ${caps.downloads ? 'q' : ''}" data-act="copy">Copy text</button><label class="btn q"><input type="file" accept=".json,.txt" data-ch="restore">Open file</label></div>
    ${form('paste', field('paste', 'Or paste backup text', 'Backup text', 0, 't'), { button: 'Restore', cls: 'q' })}` }
};

Object.assign(W, Study.W);
// the date, big, in the corner of every page; Study has its own even bigger one
function headline() {
  const h = $('#top h1'), study = S.tab === 'study', put = o => { h.textContent = study ? 'Lily Planner' : say(today(), o); }, tight = () => h.scrollWidth > $('#tabs').getBoundingClientRect().left - h.getBoundingClientRect().left - 11;
  const small = { weekday: 'short', ...SHORT }; if (innerWidth <= 700) return put(small); put(); if (tight()) put({ weekday: 'short', ...LONG }); if (tight()) put(small);
}

/* ---- drawing ---- */
const PIN = `<svg viewBox="0 0 34 40"><path d="M17 24v13" stroke="oklch(.62 .02 var(--h))" stroke-width="2.4" stroke-linecap="round"/><ellipse cx="17" cy="23.500" rx="10.500" ry="4" fill="oklch(.7 calc(.105*var(--k)) var(--hh))"/><path d="M12 12h10l1.500 11.500a7 2.600 0 0 1-13 0z" fill="oklch(.77 calc(.1*var(--k)) var(--hh))"/><ellipse cx="17" cy="9.500" rx="9.500" ry="6" fill="oklch(.84 calc(.085*var(--k)) var(--hh))"/><ellipse cx="14" cy="7.600" rx="4" ry="2" fill="#fff" opacity=".75"/></svg>`;
const board = $('#board');
// Fairy lights: two sets of bulbs, each its own canvas, so they can take turns twinkling.
function lightUp(el) {
  const M = 16, w = el.offsetWidth, h = el.offsetHeight, q = Math.min(2, devicePixelRatio || 1), path = new Path2D(), rad = 24, W1 = w + 2, H1 = h + 2;
  path.roundRect(M - 1, M - 1, W1, H1, rad);
  // walk the rounded edge from the top left: a side, then the corner after it, turned a quarter each time
  const arc = rad * Math.PI / 2, a = W1 - 2 * rad, b = H1 - 2 * rad, P = 2 * (a + b) + 4 * arc, n = Math.max(8, Math.round(P / 54)) * 2, O = M - 1;
  const point = t => {
    const sides = [[a, u => [rad + u, 0]], [arc, u => [W1 - rad + rad * Math.sin(u / rad), rad - rad * Math.cos(u / rad)]], [b, u => [W1, rad + u]], [arc, u => [W1 - rad + rad * Math.cos(u / rad), H1 - rad + rad * Math.sin(u / rad)]], [a, u => [W1 - rad - u, H1]], [arc, u => [rad - rad * Math.sin(u / rad), H1 - rad + rad * Math.cos(u / rad)]], [b, u => [0, H1 - rad - u]], [arc, u => [rad - rad * Math.cos(u / rad), rad - rad * Math.sin(u / rad)]]];
    for (const [len, f] of sides) { if (t <= len) return f(t); t -= len; } return [rad, 0];
  };
  $$('.lights', el).forEach((c, i) => {
    c.width = (w + M * 2) * q; c.height = (h + M * 2) * q; const g = c.getContext('2d'); g.scale(q, q);
    if (!i) { g.strokeStyle = 'rgba(150,95,100,.42)'; g.lineWidth = 1.1; g.stroke(path); }
    for (let k = i; k < n; k += 2) { const [x, y] = point(P * k / n).map(v => v + O), f = g.createRadialGradient(x, y, 0, x, y, 15); g.fillStyle = stops(f, [0, 'rgba(255,226,170,.95)'], [.22, 'rgba(255,208,150,.6)'], [.55, 'rgba(255,190,140,.2)'], [1, 'rgba(255,190,140,0)']); g.fillRect(x - 15, y - 15, 30, 30); g.fillStyle = '#fffaf0'; dot(g, x, y, 2.5); }
  });
}
const ro = new ResizeObserver(es => es.forEach(({ target: el }) => { if (!el.classList.contains('sizing')) lightUp(el); W[el.dataset.w].fit?.(el); }));
const GAP = 14, PAGE = 24; let ROW = 24;
let cols = 24, grid = [], cw = 60;
const pickCols = () => board.clientWidth >= 940 ? 24 : board.clientWidth >= 620 ? 12 : 6;
/* Every widget is on springs: x, y, width and height each chase a target and keep their speed when the target changes, so any move can be caught or redirected midway. */
const mot = new Map(), AX = ['x', 'y', 'w', 'h'], stillness = () => ({ x: 0, y: 0, w: 0, h: 0 }), spotKey = n => AX.map(p => n[p]).join();
const boxOf = i => ({ x: i.x * cw, y: i.y * ROW, w: i.w * cw - GAP, h: i.h * ROW - GAP });
let ticking = 0, lastT = 0;
function paintBox(m) {
  m.el.style.transform = `translate3d(${m.x.toFixed(2)}px,${m.y.toFixed(2)}px,0)`;
  if (m.pw !== m.w) { m.el.style.width = m.w + 'px'; m.pw = m.w; } if (m.ph !== m.h) { m.el.style.height = m.h + 'px'; m.ph = m.h; }
}
function aim(m, t, feel = [.44, .82]) { m.t = t; [m.resp, m.damp] = feel; m.rest = false; if (!ticking) { lastT = performance.now(); ticking = requestAnimationFrame(springs); } }
function springs(now) {
  const dt = clamp((now - lastT) / 1000, .001, .034), n = Math.ceil(dt / .004); lastT = now; let live = false;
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
    let m = mot.get(i.id); const t = boxOf(i); if (!m) { mot.set(i.id, m = { el: $(`[data-w=${i.id}]`), v: stillness() }); jump = true; }
    m.el.style.setProperty('--ja', (230 / Math.max(t.w, t.h, 200)).toFixed(3) + 'deg'); if (i.id === skip) continue;
    if (jump || Scene.still()) { Object.assign(m, t, { t, rest: true, v: stillness() }); m.el.classList.remove('sizing', 'landing'); paintBox(m); }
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
}
function draw(...ids) {
  for (const id of ids) {
    const el = $(`[data-w=${id}]`); if (!el) continue; tint(cur); const f = document.activeElement, mine = el.contains(f), fid = mine ? f.id : '', same = mine && f.dataset.act ? ['act', 'id', 'd', 'n'].map(k => f.dataset[k] ? `[data-${k}="${f.dataset[k]}"]` : '').join('') : '';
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
  if (now.d > old?.d) { Bear.cheer(); if (p === 100) setTimeout(Scene.fireworks, 420, '100% today'); else if (b && p > b.p && pct(old) <= b.p) setTimeout(toast, 60, `You beat ${b.name}! ${p}% and counting`); }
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
const minW = () => cols === 6 ? 3 : 4, stepX = () => cols === 24 ? 2 : 1, snap = (v, s) => Math.round(v / s) * s, MINH = 6;
const rubber = (v, lo, hi) => { const give = o => o * 90 * .55 / (90 + .55 * o); return v < lo ? lo - give(lo - v) : v > hi ? hi + give(v - hi) : v; };   // stretches past a limit, less and less
let arranging = false;
function jiggle(on) { if (arranging === on) return; arranging = on; document.body.classList.toggle('arranging', on); $('#done').hidden = !on; $('#install').classList.toggle('away', on); if (on) getSelection()?.removeAllRanges(); }

function hold(e, el, edge, wait) {                      // edge: null to move, or e, w, s, se to resize. wait: true when it takes a long press
  const id = el.dataset.w, m = mot.get(id), sc = $('#scroll'), sx = e.clientX, sy = e.clientY, touch = e.pointerType !== 'mouse';
  let px = sx, py = sy, on = false, raf, L0, g0, m0, gx, gy, key = '', want = null, wantAt = 0, trail = [], prev = 0, timer = wait && setTimeout(() => begin(), 430); const tried = new Map();
  const bd = () => board.getBoundingClientRect();
  const begin = () => {
    clearTimeout(timer); on = true; L0 = grid.map(i => ({ ...i })); g0 = byId(L0, id); const b = bd(); m0 = { x: m.x, y: m.y, w: m.w, h: m.h }; gx = sx - b.left - m.x; gy = sy - b.top - m.y;
    m.held = true; m.v = { x: 0, y: 0, w: 0, h: 0 }; el.classList.remove('landing'); el.classList.add(edge ? 'sizing' : 'drag'); jiggle(true); document.body.classList.add('moving'); document.body.style.cursor = edge ? { e: 'ew-resize', w: 'ew-resize', s: 'ns-resize', se: 'nwse-resize' }[edge] : 'grabbing';
    key = spotKey(g0); place(id, 320); prev = performance.now(); raf = requestAnimationFrame(loop);
  };
  const plan = n => { const k = spotKey(n); if (!tried.has(k)) tried.set(k, makeRoom(L0, n, cw, ROW, cols, stepX(), !edge)); return tried.get(k); };
  const target = () => {
    const q = stepX(); if (edge) { const n = { ...g0 };
      if (edge === 'w') { const R = g0.x + g0.w; n.x = clamp(snap(m.x / cw, q), 0, R - minW()); n.w = R - n.x; } if (edge.includes('e')) n.w = clamp(snap((m.w + GAP) / cw, q), minW(), cols - g0.x); if (edge.includes('s')) n.h = Math.max(MINH, snap((m.h + GAP) / ROW, 2)); return n; }
    // nearest spot, leaning toward one that leaves the others alone and toward the one already chosen
    const bx = snap(m.x / cw, q), by = snap(m.y / ROW, 2); let best = null, low = Infinity;
    for (const ox of [0, -q, q]) for (const oy of [0, -2, 2]) { const n = { ...g0, x: clamp(bx + ox, 0, cols - g0.w), y: Math.max(0, by + oy) }, dist = Math.hypot(n.x * cw - m.x, n.y * ROW - m.y), c = plan(n).cost, s = dist + (c ? 26 + Math.min(c, 1600) * .04 : 0) - (spotKey(n) === key ? 16 : 0); if (s < low) { low = s; best = n; } } return best;
  };
  const settle = n => { key = spotKey(n); keepGrid(plan(n).L); place(id, 320); };
  const speed = () => { const t = performance.now(), z = trail.at(-1), old = trail.find(p => t - p.t < 90) || z; if (!old || z.t - old.t < 8 || t - z.t > 70) return { x: 0, y: 0 }; return { x: (z.x - old.x) / (z.t - old.t) * 1000, y: (z.y - old.y) / (z.t - old.t) * 1000 }; };
  const follow = () => {
    const b = bd(), nx = px - b.left - gx, ny = py - b.top - gy;
    if (!edge) { m.x = nx; m.y = ny; }
    else { const dx = nx - m0.x, dy = ny - m0.y, least = minW() * cw - GAP;
      if (edge.includes('e')) m.w = rubber(m0.w + dx, least, (cols - g0.x) * cw - GAP); if (edge === 'w') { const R = m0.x + m0.w; m.x = R - rubber(R - m0.x - dx, least, R); m.w = R - m.x; } if (edge.includes('s')) m.h = rubber(m0.h + dy, MINH * ROW - GAP, 1e5); }
    paintBox(m);
  };
  const loop = now => {
    const dt = Math.min(40, now - prev); prev = now; const top = sc.getBoundingClientRect().top, near = 90, up_ = near - (py - top), dn = near - (innerHeight - py); if (dn > 0) sc.scrollTop += (Math.min(1, dn / near) ** 2) * 1.3 * dt; else if (up_ > 0) sc.scrollTop -= (Math.min(1, up_ / near) ** 2) * 1.3 * dt;
    follow(); const n = target(), k = spotKey(n);
    if (k !== want) { want = k; wantAt = now; } if (k !== key) { const v = speed(), rush = Math.hypot(v.x, v.y); if (now - wantAt > (rush > 900 ? 170 : rush > 260 ? 90 : 30)) settle(n); }
    raf = requestAnimationFrame(loop);
  };
  const move = v => { if (v.pointerId !== e.pointerId) return; px = v.clientX; py = v.clientY; trail.push({ x: px, y: py, t: performance.now() }); if (trail.length > 12) trail.shift(); const far = Math.hypot(px - sx, py - sy); if (!on && wait && far > 8) return end(); if (!on && !wait && far > 3) begin(); };
  const end = v => {
    clearTimeout(timer); letGo(); removeEventListener('keydown', key_, true); removeEventListener('touchmove', stay); if (!on) return; cancelAnimationFrame(raf);
    const v0 = speed(), undo = v === 'undo'; if (undo) keepGrid(L0); else { follow(); settle(target()); }
    m.held = false; const cap = q => clamp(q, -2600, 2600); vx = cap(v0.x), vy = cap(v0.y); if (!undo) m.v = !edge ? { x: vx, y: vy, w: 0, h: 0 } : { x: edge === 'w' ? vx : 0, y: 0, w: edge === 'w' ? -vx : edge.includes('e') ? vx : 0, h: edge.includes('s') ? vy : 0 };
    document.body.classList.remove('moving'); document.body.style.cursor = ''; el.classList.remove('drag'); el.classList.add('landing'); const g = byId(grid, id); if (Scene.still()) m.t = null; else aim(m, boxOf(g), edge ? [.36, .84] : [.4, .8]); place(); save();
    const eat = c => { c.stopPropagation(); c.preventDefault(); }; addEventListener('click', eat, { capture: true, once: true }); setTimeout(() => removeEventListener('click', eat, true), 60);
  };
  const key_ = v => { if (v.key === 'Escape' && on) { v.preventDefault(); v.stopPropagation(); end('undo'); } }, stay = v => { if (on) v.preventDefault(); };
  const letGo = track(move, end); addEventListener('keydown', key_, true); if (touch) addEventListener('touchmove', stay, { passive: false });
}
$('#scroll').addEventListener('pointerdown', e => {
  if (e.button || !e.isPrimary) return; const t = e.target, el = t.closest('.w');
  if (!el) { if (arranging) return; const x = e.clientX, y = e.clientY, tm = setTimeout(() => { off(); jiggle(true); emptyHeld = true; }, 500), quit = () => clearTimeout(tm), off = track(v => { if (Math.hypot(v.clientX - x, v.clientY - y) > 8) { quit(); off(); } }, quit); return; }
  const z = t.closest('.size'), now = z || t.closest('.pin') || arranging || (e.pointerType === 'mouse' && !t.closest('.hx') && t.closest('header'));
  if (!now && t.closest('input,textarea,select,label')) return; if (now) e.preventDefault(); hold(e, el, z ? z.dataset.e : null, !now);
});
let emptyHeld = false;
listen('click', e => { if (emptyHeld) { emptyHeld = false; return; } if (arranging && !e.target.closest('.w,#top,#look,#teddy')) jiggle(false); });
listen('keydown', e => { if (e.key === 'Escape' && arranging) jiggle(false); });
board.addEventListener('contextmenu', e => { if (arranging) e.preventDefault(); });
board.addEventListener('keydown', e => {
  const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], p = m && e.target.closest('.pin,.size'); if (!p) return; e.preventDefault();
  const w = p.closest('.w'), n = { ...byId(grid, w.dataset.w) }, q = stepX();
  if (p.matches('.size')) { n.w = clamp(n.w + m[0] * q, minW(), cols - n.x); n.h = Math.max(MINH, n.h + m[1] * 2); w.classList.add('sizing'); } else { n.x = clamp(n.x + m[0] * q, 0, cols - n.w); n.y = Math.max(0, n.y + m[1] * 2); }
  keepGrid(makeRoom(grid, n, cw, ROW, cols, q, false).L); place(); if (mot.get(n.id).rest) { w.classList.remove('sizing'); lightUp(w); } save();
});
new ResizeObserver(() => { if (pickCols() !== cols) show(S.tab, 0); else if (!document.body.classList.contains('moving')) place(null, 0, true); }).observe($('#scroll'));

/* ---- taps ---- */
const drop = (key, id) => { S[key] = S[key].filter(x => x.id !== id); }, dropping = (key, ...redraw) => d => { drop(key, d.id); commit(...redraw); };
function moveMonth(m, n) { const d = day(m); return iso(new Date(d.getFullYear(), d.getMonth() + n, 1)); }
function slid(n, fn) { slide = n > 0 ? 'in-r' : n < 0 ? 'in-l' : 'in-z'; fn(); slide = ''; }
const goTo = d => { cur = d; left = scoreAt = 0; all(); }, mark = (d, id) => { const k = S.ticks[d] ||= {}; if (k[id]) delete k[id]; else k[id] = Date.now(); return !!k[id]; };   // a habit, ticked or not
const relook = () => { save(); lamps(); lookPanel(); };
const ACT = {
  task(d, b) { const t = byId(S.tasks, d.id); t.done = !t.done; t.at = Date.now(); amend(t.d, t.id, t.done); if (t.done) burst(b); flash(t.done ? t.id : null, () => commit()); const L = tasksOn(t.d); if (t.done && t.d === today() && L.every(x => x.done)) setTimeout(Scene.fireworks, 420, 'All done for today'); },
  deltask(d) { const t = byId(S.tasks, d.id); drop('tasks', d.id); amend(t.d, t.id, null); commit(); }, day(d) { goTo(shift(cur, +d.n)); }, now() { goTo(today()); }, sday(d) { goTo(d.d); }, sweek(d) { slid(+d.n, () => { scoreAt += +d.n; draw('score'); }); },
  carry() { S.tasks.forEach(t => { if (t.d < cur && !t.done) { t.d = cur; t.t = null; } }); commit(); },
  habit(d) { const t = today(), on = mark(t, d.id); flash(on ? t + d.id : null, () => commit('small')); if (!on) return; const q = $(`.hab[data-id="${d.id}"] .now`); if (q) burst(q); if (S.small.every(g => S.ticks[t][g.id])) toast('Every habit done today'); },
  hday(d, b) { const on = mark(d.d, d.id); if (on) burst(b); amend(d.d, d.id, on); flash(on ? d.d + d.id : null, () => commit('small')); },
  hedit() { editing = !editing; adding = false; draw('small'); }, hadd() { adding = !adding; draw('small'); (adding ? $('#f-small') : $('#plus'))?.focus(); },
  smonth(d) { slid(+d.n, () => { smallAt = moveMonth(smallAt, +d.n); draw('small'); }); }, delsmall: dropping('small', 'small'),
  replan() { left = replan(cur).length; const n = tasksOn(cur).filter(t => !t.done).length; commit('tasks', 'plan'); toast(!n ? 'Add a task or two first, then I can fit them in.' : left ? `Fitted in ${n - left}. The rest can wait.` : 'Everything fits around your day.'); },
  tomorrow() { S.tasks.forEach(t => { if (t.d === cur && !t.done && t.t == null) t.d = shift(cur, 1); }); left = 0; commit('tasks', 'plan'); },
  delblock: dropping('blocks', 'plan'), energy(d) { S.energy[cur] = d.v; commit('gym'); },
  set(d, b) { const k = S.sets[cur] ||= {}; k[d.id] = !k[d.id]; if (k[d.id]) burst(b); flash(k[d.id] ? d.id : null, () => commit('gym')); const { f, m } = workout(cur); if (k[d.id] && m.every((_, i) => k[f + i])) toast('Workout done'); },
  deldate: dropping('dates', 'count'), undotest(d) { S.tests[d.id].pop(); commit('tests'); }, ask(d) { ask(d.q); }, cdo(d) { DO[d.k](d.v); },
  cal(d) { slid(+d.n, () => { weekOf ? weekOf = shift(weekOf, 7 * d.n) : monthAt = moveMonth(monthAt, +d.n); draw('cal'); }); },
  week(d) { slid(0, () => { weekOf = sunday(d.d); draw('cal'); }); }, mback() { slid(0, () => { monthAt = shift(weekOf, 3).slice(0, 8) + '01'; weekOf = null; draw('cal'); }); }, open(d) { cur = d.d; left = scoreAt = 0; go('today'); },
  delschool(d) { drop('school', d.id); S.tasks = S.tasks.filter(t => t.dl !== d.id); commit(); }, delroutine: dropping('routine'), clearics() { S.events = []; commit(); },
  step(d, b) { const g = byId(S.goals, d.g), x = byId(g.s, d.id); x.done = !x.done; if (x.done) burst(b); flash(x.done ? x.id : null, () => commit('goals')); if (x.done && g.s.every(y => y.done)) setTimeout(Scene.fireworks, 420, 'You did it'); },
  delstep(d) { const g = byId(S.goals, d.g); g.s = g.s.filter(x => x.id !== d.id); commit('goals'); }, delgoal: dropping('goals', 'goals'),
  delvis(d) { S.vision = S.vision.filter(v => v !== d.id); Pics.del(d.id); commit('vision'); },
  async copy() { try { await navigator.clipboard.writeText(JSON.stringify(S)); toast('Backup text copied'); } catch { toast('Copying was blocked. Try again.'); } },
  async savefile() { try { await caps.downloads.save({ filename: `lily-planner-${today()}.json`, data: JSON.stringify(S) }); } catch { toast('The backup was not saved.'); } },
  bg(d) { S.look.bg = d.v; save(); paint(); lookPanel(); }, lights(d) { S.look.lights = d.v; relook(); },
  motion() { S.look.motion = S.look.motion === false; Bear.set(false); relook(); }, bear() { S.look.bear = S.look.bear === false; relook(); },
  layout() { S.grid[S.tab] = {}; delete S.layout?.[S.tab]; save(); show(S.tab); lookPanel(); toast('Widgets are back where they started'); },
  async remind() { if (!S.remind) { const p = await desk?.permissions.request(['notifications']).catch(() => null); if (p?.notifications !== 'granted') { toast('Notifications are off for this app.'); return; } } S.remind = !S.remind; save(); lookPanel(); }, more(d, b) { more.has(d.k) ? more.delete(d.k) : more.add(d.k); draw(d.w); $(`[data-more="${d.k}"] input`)?.focus({ preventScroll: true }); }, arrange() { openLook(false); jiggle(true); }, done() { jiggle(false); }, party() { openLook(false); Scene.fireworks('Just because'); }
};
const burst = b => { const r = b.getBoundingClientRect(); Scene.sparkle(r.left + r.width / 2, r.top + r.height / 2); };
listen('click', e => {
  const t = e.target.closest('[data-tab]'); if (t) return go(t.dataset.tab);
  const b = e.target.closest('[data-act]'); if (b) return void ACT[b.dataset.act](b.dataset, b);
  const shut = $('#look').classList.contains('shut'); if (e.target.closest('#lookb')) openLook(shut); else if (!shut && !e.target.closest('#look')) openLook(false);
});
listen('keydown', e => { if (e.key === 'Escape' && !$('#look').classList.contains('shut')) { openLook(false); $('#lookb').focus(); } });

Object.assign(ACT, Study.ACT);
const put = (key, x, ...redraw) => { S[key].push({ id: uid(), ...x }); commit(...redraw); };
const FORM = {
  task(f) { const t = { id: uid(), n: f.n, d: cur, done: false }; S.tasks.push(t); tint(cur); amend(cur, t.id, false); commit('tasks', 'plan'); }, small(f) { adding = false; put('small', { n: f.n }, 'small'); $('#plus')?.focus({ preventScroll: true }); },
  block(f) { put('blocks', { n: f.n, d: cur, t: mins(f.t), m: 60 }, 'plan'); }, date(f) { put('dates', { n: f.n, d: f.d }, 'count'); },
  test(f) { const v = secs(f.v), T = TESTS[f.k]; if (!(v > 0)) { toast(`Try it like this: ${T.ask}`); return false; } S.tests[f.k].push({ d: today(), v }); commit('tests'); if (T.up ? v >= T.best : v <= T.best) { toast(`${T.n}: target met`); Scene.fireworks('Target met'); } },
  ask(f) { ask(f.q); }, school(f) { const x = { id: uid(), n: f.n, kind: f.k, due: f.d }; S.school.push(x); splitUp(x); commit(); toast('Split into steps on the days before it'); },
  routine(f) { put('routine', { n: f.n, d: +f.d, t: mins(f.t), m: 60 }); }, goal(f) { put('goals', { n: f.n, s: [] }, 'goals'); }, step(f, el) { byId(S.goals, el.dataset.g).s.push({ id: uid(), n: f.n, done: false }); commit('goals'); },
  check(f, el) { if (!f.a && !f.b && !f.c) { toast('Write a line or two first.'); return false; } S.checks[el.dataset.d] = f; commit('check'); toast('Check-in saved'); }, paste(f) { return restore(f.t); }
};
listen('submit', e => {
  e.preventDefault(); const el = e.target, k = el.dataset.form; if (!k) return; const f = Object.fromEntries([...new FormData(el)].map(([a, b]) => [a, b.trim()])); if ('n' in f && !f.n) return;
  const first = $('input:not([type=date],[type=time]),textarea', el), id = first?.id, vals = $$('input:not([type=time]),textarea', el).map(i => [i, i.value]); vals.forEach(([i]) => i.value = '');
  if (el.dataset.more) more.delete(el.dataset.more);
  if (FORM[k](f, el) === false) { vals.forEach(([i, v]) => { const n = i.isConnected ? i : document.getElementById(i.id); if (n) n.value = v; }); }
  document.getElementById(id)?.focus({ preventScroll: true });
});
function restore(text) { try { const s = JSON.parse(text); if (s.v !== 1 || !Array.isArray(s.tasks)) throw 0; const pics = S.vision; S = mend(s); S.vision = pics; record(); save(); paint(); lamps(); show('goals'); blob(); toast('Backup restored'); } catch { toast('That does not look like a planner backup.'); return false; } }
listen('change', async e => {
  const i = e.target, k = i.dataset.ch, id = i.dataset.id; if (i.id === 'f-tk') $('#f-tv').placeholder = { lift: 'Like 3:45', shuttle: 'Like 5:40', rush: 'Seconds', drag: 'Metres' }[i.value]; if (!k) return;
  if (k === 'rtime') { if (i.value) { byId(S.routine, id).t = mins(i.value); commit('cal'); } return; }
  if (k === 'hname') { const g = byId(S.small, id); g.n = i.value.trim() || g.n; if (!i.value.trim()) i.value = g.n; save(); return; }
  if (k === 'split') { S.split[id] = i.value; commit('cal'); return; }
  const files = [...i.files || []]; i.value = ''; if (!files.length) return;
  try {
    if (k === 'ics') { const ev = readIcs(await files[0].text()); if (!ev.length) return toast('No events found in that file.'); const ids = new Set(ev.map(x => x.u).filter(Boolean)); S.events = [...S.events.filter(x => !ids.has(x.u)), ...ev]; commit(); toast(`${ev.length} events added`); }
    if (k === 'restore') restore(await files[0].text());
    if (k === 'vision') { for (const f of files) { const n = 'v' + uid(); await Pics.put(n, await Scene.shrink(f, 900, .85)); S.vision.push(n); } commit('vision'); }
    if (k === 'photo') { await Pics.put('bg', await Scene.shrink(files[0], 2400, .88)); S.look.bg = 'photo'; save(); await paint(); lookPanel(); }
  } catch { toast(k === 'ics' ? 'That file could not be read.' : 'That picture could not be used. Try a JPG or PNG.'); }
});
listen('input', e => { if (e.target.id === 'glass') { S.look.glass = +e.target.value; lamps(); save(); } });

/* ---- date and time pickers, in the planner's own style. Typing into the field still works. ---- */
let pick = null;
function unpick(back) { if (!pick) return; const { el, box } = pick; pick = null; box.remove(); el.classList.remove('picking'); if (back) el.focus({ preventScroll: true }); }
function picker(el) {
  if (pick?.el === el) return; unpick(); const date = el.type === 'date', menu = el.matches('select'), box = make('div', { id: 'pick', role: 'dialog', ariaLabel: menu ? 'Pick one' : date ? 'Pick a date' : 'Pick a time' }); if (menu) { box.className = 'menu'; box.style.minWidth = el.offsetWidth + 'px'; }
  pick = { el, box, m: date ? (el.value || el.min || today()).slice(0, 8) + '01' : null }; el.classList.add('picking'); document.body.append(box); fillPick();
  const r = el.getBoundingClientRect(), w = box.offsetWidth, h = box.offsetHeight, far = menu ? 5 : 7, below = r.bottom + far + h < innerHeight - 6, x = clamp(menu ? (r.left + w > innerWidth ? r.right - w : r.left) : r.left + r.width / 2 - w / 2, 8, innerWidth - w - 8);
  box.style.left = x + 'px'; box.style.top = Math.max(8, below ? r.bottom + far : r.top - h - far) + 'px'; box.style.setProperty('--ox', r.left + r.width / 2 - x + 'px'); box.style.setProperty('--oy', below ? '0' : '100%');
}
function fillPick() {
  const { el, box, m } = pick, B = (d, label, on, extra = '', cls = '') => `<button type="button" data-p="${d}" class="${on ? 'on' : ''} ${cls}" ${on ? 'aria-current="true"' : ''} ${extra}>${label}</button>`;
  if (el.matches('select')) { box.innerHTML = [...el.options].map((o, i) => B(i, esc(o.text), o.selected)).join(''); return; }
  if (m) { const f = day(m);
    box.innerHTML = `<div class="hdr"><span class="sp">${say(m, { month: 'long', year: 'numeric' })}</span><button type="button" class="ic" data-p="<" aria-label="Month before">${I.l}</button><button type="button" class="ic" data-p=">" aria-label="Month after">${I.r}</button></div><div class="mo">${initials}${'<i></i>'.repeat(f.getDay())}${times(monthLength(f), i => { const d = m.slice(0, 8) + pad(i + 1); return B(d, i + 1, d === el.value, `${el.min && d < el.min ? 'disabled' : ''} aria-label="${say(d)}"`, d === today() ? 'td' : ''); }).join('')}</div>`; return; }
  const t = mins(el.value || '12:00'), h = t / 60 | 0, q = t % 60, pm = h >= 12;
  box.innerHTML = `<div class="tm"><div class="col hrs">${times(12, v => B('h' + v, v || 12, h % 12 === v)).join('')}</div><div class="col mns">${times(12, i => B('m' + i * 5, ':' + pad(i * 5), q === i * 5)).join('')}</div><div class="col">${B('a0', 'am', !pm)}${B('a1', 'pm', pm)}</div></div>`;
}
function picked(p) {
  const { el, m } = pick, say = type => el.dispatchEvent(new Event(type, { bubbles: true })), put = v => { el.value = v; say('input'); };
  if (el.matches('select')) { el.selectedIndex = p; say('change'); return unpick(true); }
  if (p === '<' || p === '>') { pick.m = moveMonth(m, p === '<' ? -1 : 1); return fillPick(); }
  if (m) { put(p); say('change'); return unpick(true); }
  const t = mins(el.value || '12:00'); let h = t / 60 | 0, q = t % 60; const v = +p.slice(1); if (p[0] === 'h') h = v + (h >= 12 ? 12 : 0); if (p[0] === 'm') q = v; if (p[0] === 'a') h = h % 12 + v * 12; put(hhmm(h * 60 + q)); fillPick(); $(`#pick [data-p="${p}"]`)?.focus();
  say('change'); if (!el.isConnected) unpick();
}
listen('pointerdown', e => { if (pick && !e.target.closest('#pick') && e.target !== pick.el) unpick(); }, true);
listen('click', e => { const p = e.target.closest('#pick [data-p]'); if (p) { e.stopPropagation(); return picked(p.dataset.p); } if (e.target.closest('#pick')) return e.stopPropagation(); const i = e.target.closest('input[type=date],input[type=time]'); if (i && !arranging) { e.preventDefault(); picker(i); } }, true);   // preventDefault keeps Safari's own calendar shut
// Safari fills an empty date field with today in grey, and starts typing at whichever part was clicked. So there the planner draws the field (index.html shows --ymd) and takes the typing, like the Windows app does.
if (CSS.supports('hanging-punctuation', 'first')) {
  const PART = { month: ['mm', 2, 12], day: ['dd', 2, 31], year: ['yyyy', 4, 9999] }, pen = make('canvas', { width: 360, height: 51 }).getContext('2d'); pen.scale(3, 3);
  const parts = new Intl.DateTimeFormat(navigator.language + '-u-ca-gregory-nu-latn', { year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(), order = parts.map(p => p.type).filter(t => PART[t]);
  const show = async (el, s = {}) => {
    let x = 0; s.spots = []; pen.font = '14px Figtree'; pen.clearRect(0, 0, 120, 17);
    for (const { type, value } of parts) { const P = PART[type], t = !P ? value : s[type] ? s[type].padStart(P[1], '0') : P[0], w = pen.measureText(t).width + (P ? 2 : 0); pen.fillText(t, x + (P ? 1 : 0), 13); if (P) s.spots.push([x, w]); x += w; }
    const url = pen.canvas.toDataURL(), n = s.n = (s.n || 0) + 1, [hx, hw] = s.spots[s.at || 0]; await Object.assign(new Image(), { src: url }).decode().catch(() => { });   // decoded first, so it never blinks
    if (n === s.n) { el.style.setProperty('--ymd', `url(${url})`); el.style.setProperty('--hx', hx + 'px'); el.style.setProperty('--hw', hw + 'px'); if (el.matches('input')) el.classList.add('own'); }
  };
  const read = el => { if (el.ymd?.v !== el.value) { const [year = '', month = '', day = ''] = el.value.split('-').map(v => v && String(+v)); el.ymd = { n: el.ymd?.n, at: el.ymd?.at || 0, fresh: true, v: el.value, year, month, day }; } return el.ymd; };
  const field = e => e.target.matches?.('input[type=date]') && e.target;
  const home = {}; document.fonts.load('14px Figtree').then(() => show(document.documentElement, home));
  listen('pointerdown', e => { const el = field(e); if (!el) return; const s = read(el), x = e.clientX - el.getBoundingClientRect().left - 9; s.at = Math.max(0, (s.spots || home.spots || []).findIndex(p => x >= p[0] && x < p[0] + p[1])); s.fresh = s.down = true; show(el, s); }, true);
  listen('focusin', e => { const el = field(e); if (!el) return; if (el.ymd?.busy) return; const s = read(el); if (!s.down) s.at = 0; s.fresh = true; show(el, s); });
  listen('focusout', e => { const el = field(e); if (el?.ymd) el.ymd.down = false; });
  listen('input', e => { const el = field(e); if (el) show(el, read(el)); });
  listen('keydown', e => {
    const el = field(e); if (!el || e.metaKey || e.ctrlKey || e.altKey) return;
    const s = read(el), k = order[s.at], [, len, max] = PART[k], go = n => { s.at = clamp(n, 0, 2); s.fresh = true; }, up = { ArrowUp: 1, ArrowDown: -1 }[e.key], side = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (/^\d$/.test(e.key)) { let t = ((s.fresh ? '' : s[k]) + e.key).slice(-len); if (+t > max) t = e.key; const full = t.length >= len || t * 10 > max; s.fresh = false; s[k] = full && len === 2 ? String(clamp(+t, 1, max)) : t; if (full && s.at < 2) go(s.at + 1); }
    else if (side) go(s.at + side);
    else if (up) { s[k] = String(s[k] ? (s[k] - 1 + up + max) % max + 1 : k === 'year' ? day(today()).getFullYear() : up > 0 ? 1 : max); s.fresh = true; }
    else if (e.key === 'Backspace' || e.key === 'Delete') { s[k] = ''; s.fresh = true; }
    else if (/^[/.,-]$/.test(e.key)) { if (!s.fresh) go(s.at + 1); }
    else if (e.key === 'Tab') { const n = s.at + (e.shiftKey ? -1 : 1); if (n >= 0 && n < 3) go(n); else { const L = [...el.form?.elements || []].filter(i => !i.disabled), to = L[L.indexOf(el) + (e.shiftKey ? -1 : 1)]; if (!to) return; e.preventDefault(); return to.focus(); } }
    else return;
    e.preventDefault(); s.busy = true; el.value = s.year && s.month && s.day ? `${s.year.padStart(4, '0')}-${pad(s.month)}-${pad(s.day)}` : ''; s.v = el.value; s.busy = false; show(el, s);
  }, true);
  // with "always show scroll bars" Safari's is wide and nearly black. Only then, because a styled one never hides
  new ResizeObserver(() => { const l = $('#look'); if (l.offsetWidth - l.clientWidth > 4) l.classList.add('oldbar'); }).observe($('#look'));
}
// Safari before 27 cannot style the list under a select, so there it gets one of ours.
if (!CSS.supports('appearance', 'base-select')) {
  listen('mousedown', e => { const i = e.target.closest('select'); if (!i || e.button) return; e.preventDefault(); if (arranging) return; if (pick?.el === i) return unpick(true); picker(i); i.focus({ preventScroll: true }); }, true);
  listen('keydown', e => {
    const L = $$('#pick.menu button'), at = L.indexOf(document.activeElement), step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (e.target.matches?.('select') && (step || e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); picker(e.target); $('#pick .on')?.focus(); }
    else if (at >= 0 && (step || /^\S$/.test(e.key))) { e.preventDefault(); (step ? L[at + step] : [...L.slice(at + 1), ...L].find(b => b.textContent.toLowerCase().startsWith(e.key.toLowerCase())))?.focus(); }
  }, true);
}
listen('keydown', e => { const i = e.target.matches?.('input[type=date],input[type=time]') && e.target; if (pick && e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); return unpick(true); } if (i && (e.key === ' ' || e.key === 'F4' || (e.altKey && e.key === 'ArrowDown'))) { e.preventDefault(); picker(i); $('#pick .on, #pick button')?.focus(); } else if (pick && e.key === 'Tab' && !e.target.closest('#pick')) unpick(); }, true);
listen('submit', () => unpick(), true); listen('scroll', e => { if (pick && !e.target.closest?.('#pick')) unpick(); }, true); addEventListener('resize', () => unpick());

/* ---- looks ---- */
let painted = 0;
async function paint() {
  const n = ++painted, bg = $('#bg'), top = $('i', bg); let src = S.look.bg === 'photo' ? await Pics.get('bg') : null; if (!src) { if (S.look.bg === 'photo') S.look.bg = 'princess'; src = await Scene.picture(S.look.bg); }
  const t = await Scene.theme(src); if (n !== painted) return; const R = document.documentElement.style, h = +R.getPropertyValue('--h') || 5; let to = t.h; if (to - h > 180) to -= 360; if (h - to > 180) to += 360; R.setProperty('--h', to.toFixed(1)); R.setProperty('--k', t.k.toFixed(2)); R.setProperty('--lift', t.dark ? .14 : 0);
  if (!bg.dataset.on || Scene.still()) { bg.style.backgroundImage = `url(${src})`; bg.dataset.on = 1; return; }
  top.style.backgroundImage = `url(${src})`; top.animate([{ opacity: 0, transform: 'scale(1.06)' }, { opacity: 1, transform: 'none' }], { duration: 900, easing: 'ease-out' }).onfinish = () => { bg.style.backgroundImage = `url(${src})`; };
}
function lamps() { const c = document.body.classList; c.toggle('calmed', S.look.motion === false); Bear.set(S.look.bear !== false); c.toggle('twinkle', S.look.lights === 'twinkle'); c.toggle('nolights', S.look.lights === 'off'); document.documentElement.style.setProperty('--glass', S.look.glass / 100); }
async function lookPanel() {
  const L = S.look, own = await Pics.get('bg'), opts = [['princess', 'Princess'], ['artsy', 'Artsy'], ['blend', 'Blend'], ...(own ? [['photo', 'My picture']] : [])], f = document.activeElement?.closest?.('#look [data-act]')?.dataset;
  $('#look').innerHTML = `<h2>Look</h2><div id="bgs">${choices('bg', opts, L.bg, '<i></i>')}</div><label class="btn" style="width:100%"><input type="file" accept="image/*" data-ch="photo">Use my own picture</label><p class="mut" style="margin:10px 0">The widgets change colour to match it.</p>
  <div class="set"><span>Fairy lights</span><div class="seg">${choices('lights', [['twinkle', 'Twinkle'], ['steady', 'Steady'], ['off', 'Off']], L.lights)}</div></div>
  <div class="set"><label for="glass">See-through</label><input id="glass" type="range" min="40" max="92" value="${L.glass}" style="direction:rtl"></div>
  <div class="set"><span>Animations</span>${onOff('motion', L.motion !== false, 'Animations')}</div>
  <div class="set"><span>Teddy bear</span>${onOff('bear', L.bear !== false, 'Teddy bear')}</div>
  ${desk ? `<div class="set"><span>Remind me 10 minutes before things<br><span class="mut">While the app is open</span></span>${onOff('remind', S.remind, 'Reminders')}</div>` : ''}
  <div class="row wrap" style="margin-top:8px"><button class="btn" data-act="arrange">Edit widgets</button><button class="btn q" data-act="layout">Reset this page's widgets</button><button class="btn q" data-act="party">Fireworks</button></div><p class="mut" style="margin:12px 0 0">Press and hold any widget to move things around, like on an iPhone. Pull a corner to resize. Press Done when it looks right.</p>`;
  if (f) $(`#look [data-act=${f.act}]${f.v ? `[data-v=${f.v}]` : ''}`)?.focus();
  $$('#bgs button').forEach(async b => { $('i', b).style.backgroundImage = `url(${b.dataset.v === 'photo' ? own : await Scene.picture(b.dataset.v)})`; });
}
function openLook(on) { const l = $('#look'); if (on) lookPanel(); l.classList.toggle('shut', !on); $('#lookb').setAttribute('aria-expanded', on); }

/* ---- coach: the answers are in coach.js; the buttons under an answer do these ---- */
function tell(t, b = []) { coach = { t, b, fresh: true }; draw('coach'); coach.fresh = false; const s = $('#say'); if (s) s.scrollTop = 0; }
function ask(q) { const { t, b } = Coach.reply(q); tell(t, b); }
const DO = {
  energy(v) { ACT.energy({ v }); tell(v === 'low' ? 'Done. Your workout is lighter now.' : 'Done. A little extra is in there.'); },
  replan() { ACT.replan(); const L = tasksOn(cur).filter(t => !t.done && t.t != null).sort((a, b) => a.t - b.t); tell(L.length ? `Planned. First up is "${L[0].n}" at ${clock(L[0].t)}.` : 'There is no room left today, so let it rest until tomorrow.'); },
  cmove(v) { const L = Coach.ranked().slice(+v), to = cur < today() ? today() : shift(cur, 1); L.forEach(t => { amend(t.d, t.id, null); t.d = to; t.t = null; }); left = 0; commit(); tell(L.length ? `Moved ${L.length} to ${to === today() ? 'today' : to === shift(today(), 1) ? 'tomorrow' : say(to, { weekday: 'long' })}. ${+v ? 'What is left is enough.' : 'Now rest.'}` : 'Nothing to move.'); },
  cgo(v) { go(v); }, cadd(v) { if (!tasksOn(cur).some(t => t.n === v)) FORM.task({ n: v }); tell('Added to your tasks.'); }
};

/* ---- the installed app, on Mac and Windows ---- */
let desk = null; const told = new Set();
function badge() { const n = tasksOn(today()).filter(t => !t.done).length; desk?.app.dock.setBadge(n ? String(n) : '').catch(() => { }); }
async function wake() {
  const use = n => window.claude?.use ? claude.use(n).catch(() => null) : null;
  Promise.resolve(use('downloads')).then(d => { if (d) { caps.downloads = d; draw('backup'); } });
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
