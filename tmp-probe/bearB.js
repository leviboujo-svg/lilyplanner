// Teddy: strolls along the bottom of the window, hops onto widgets, twirls when shy, and cheers. He reads the day from data.js.
const Bear = (() => {
  const W = 78, H = 84, EDGE = W / 2 + 4, SPEED = 58, rand = (a, b) => a + Math.random() * (b - a), inside = v => clamp(v, EDGE, innerWidth - EDGE);
  let el, inner, bub, on = false, token = 0, x = 160, y = 0, lift = 0, free = false, perch = null, hushAt = 0, lastSaid = 0, bag = {}, held = null, busy = false, raf = 0;
  let trip = null, slide = [], nap = 0, moving = 0, seen = '';   // Safari only, see below
  const safari = CSS.supports('font', '-apple-system-body');

  const ART = `<svg viewBox="0 0 120 130" aria-hidden="true"><defs>
    <radialGradient id="bf" cx=".4" cy=".3" r=".85"><stop offset="0" stop-color="#eec39c"/><stop offset=".65" stop-color="#dba679"/><stop offset="1" stop-color="#c58d62"/></radialGradient>
    <radialGradient id="bc" cx=".45" cy=".35" r=".8"><stop offset="0" stop-color="#fff6ea"/><stop offset="1" stop-color="#f6dcc2"/></radialGradient></defs>
    <g class="leg l"><ellipse cx="46" cy="118" rx="13" ry="9.500" fill="url(#bf)"/><ellipse class="pad" cx="45" cy="119" rx="7" ry="5" fill="#f3bfb4"/></g>
    <g class="leg r"><ellipse cx="74" cy="118" rx="13" ry="9.500" fill="url(#bf)"/><ellipse class="pad" cx="75" cy="119" rx="7" ry="5" fill="#f3bfb4"/></g>
    <g class="trunk"><ellipse cx="60" cy="95" rx="26" ry="25" fill="url(#bf)"/><ellipse class="front" cx="60" cy="98" rx="16.500" ry="17" fill="url(#bc)"/></g>
    <g class="tail"><circle cx="60" cy="103" r="8" fill="url(#bc)"/></g>
    <g class="head"><circle cx="33" cy="23" r="13" fill="url(#bf)"/><circle cx="87" cy="23" r="13" fill="url(#bf)"/><g class="front"><circle cx="33" cy="24" r="7" fill="#f3bfb4"/><circle cx="87" cy="24" r="7" fill="#f3bfb4"/></g>
      <ellipse cx="60" cy="45" rx="37" ry="32" fill="url(#bf)"/>
      <g class="front face"><ellipse class="blush" cx="35" cy="54" rx="8" ry="5.500" fill="#f58f9f"/><ellipse class="blush" cx="85" cy="54" rx="8" ry="5.500" fill="#f58f9f"/>
        <ellipse cx="60" cy="56" rx="15" ry="11" fill="url(#bc)"/><path d="M55 50.500h10c1 3-2.500 5.500-5 5.500s-6-2.500-5-5.500z" fill="#5d3a34"/><path d="M60 56v3.500m-6-.5c1.500 3.800 6 3.500 6 .5 0 3 4.500 3.300 6-.5" fill="none" stroke="#5d3a34" stroke-width="1.900" stroke-linecap="round"/>
        <g class="open"><circle cx="44" cy="43" r="4.700" fill="#46292a"/><circle cx="76" cy="43" r="4.700" fill="#46292a"/><circle cx="45.700" cy="41.300" r="1.700" fill="#fff"/><circle cx="77.700" cy="41.300" r="1.700" fill="#fff"/></g>
        <path class="shut" d="M38.500 45c2-5 9-5 11 0M70.500 45c2-5 9-5 11 0" fill="none" stroke="#46292a" stroke-width="2.600" stroke-linecap="round"/></g></g>
    <g class="front tie"><path d="M60 77c-6-7-17-7-17 0s11 7 17 0c6 7 17 7 17 0s-11-7-17 0z" fill="#3b5aa6" stroke="#22386f" stroke-width="1" stroke-opacity=".6"/><circle cx="60" cy="77" r="3.800" fill="#2a4585"/></g>
    <g class="arm l"><ellipse cx="33" cy="94" rx="8.500" ry="14" transform="rotate(20 33 94)" fill="url(#bf)"/></g><g class="arm r"><ellipse cx="87" cy="94" rx="8.500" ry="14" transform="rotate(-20 87 94)" fill="url(#bf)"/></g></svg>`;

  /* ---- what he says ---- */
  const SAY = {
    free: ['Nothing planned today. That counts as a plan.', 'A wide open day. What sounds nice?', 'Rest is part of the work, promise.', 'Pick one tiny thing, or no things. Both are good.', 'Quiet days grow big dreams.'],
    light: ['Just a few things today. You can do this in your slippers.', 'Light day. Do one now and enjoy the rest.', 'Small list, big smile.', 'You have room to breathe today.', 'Easy does it. Easy still gets it done.'],
    medium: ['A good full day. One thing, then the next.', 'You do not have to feel ready. Just start small.', 'Five minutes is a real beginning.', 'Slow steps still go forward. Look at my legs.', 'You have done harder days than this one.'],
    busy: ['Big day. We only ever do one thing at a time.', 'It looks like a lot. Start with the smallest one.', 'Deep breath first. Then the first thing. Only the first.', 'If something has to wait, let it wait. The day plan can help.', 'Busy days are won in little pieces.', 'You are bigger than this list.'],
    almost: ['One more! I am wiggling.', 'So close. Just one left.', 'One left, and then fireworks.'],
    tasks: ['Every task done! Any little habits left?', 'Look at that list. All crossed off.', 'The hard part is over. Go you.'],
    done: ['Everything. You did everything.', '100%. I am so proud of you.', 'All done. Now go be cozy.', 'That was a beautiful day of work.'],
    night: ['It is late. What you did today was enough.', 'Tomorrow is brand new. Sleep first.', 'The list will keep. You need rest.'],
    cheer: ['Yes! One more done.', 'I saw that. Amazing.', 'Look at you go!', 'Hooray!', 'That is how it is done.', 'Happy little hop for you.'],
    poke: ['Oh! Hi.', 'Hehe, that tickles.', 'You found me.', 'For you.']
  };
  function mood() {
    const t = today(), list = tasksOn(t), open = list.filter(z => !z.done), x = tally(t), fixed = fixedOn(t), hours = fixed.reduce((s, b) => s + (b.t == null ? 0 : b.m), 0) / 60, load = list.length + fixed.length + S.school.filter(z => z.due === t).length;
    const hour = new Date().getHours(); if (x.n && x.d >= x.n) return ['done']; if (hour >= 21 || hour < 4) return ['night']; if (x.n > 1 && x.n - x.d === 1) return ['almost']; if (list.length && !open.length) return ['tasks'];
    const k = !load ? 'free' : load >= 7 || hours >= 6 ? 'busy' : load >= 4 ? 'medium' : 'light', first = open.find(z => z.t != null) || open[0];
    return [k, first && k !== 'free' ? [`How about "${first.n.length > 40 ? first.n.slice(0, 38) + '...' : first.n}" first?`] : []];
  }
  function line(k, more = []) { const key = k + more.join(); if (!bag[key]?.length) bag[key] = [...SAY[k], ...more].sort(() => Math.random() - .5); return bag[key].pop(); }
  function speak(text) { bub.textContent = text; bub.classList.add('up'); lastSaid = performance.now(); hushAt = lastSaid + 2600 + text.length * 65; wake(); }

  /* ---- moving parts ---- */
  const tween = (ms, f) => new Promise(ok => { const id = token; moving++; if (safari) wake(); glide(ms, k => { if (id !== token) return moving--, ok(false), false; f(k); if (k === 1) { moving--; ok(true); } }); });
  const nothing = ms => new Promise(ok => { const id = token, go = () => document.hidden ? addEventListener('visibilitychange', go, { once: true }) : ok(id === token); setTimeout(go, ms); });   // starts nothing new while nobody can see him
  // the same for moves known from start to end, drawn in n steps (one for a straight line)
  const plan = (ms, f, n = Math.ceil(ms / 16.7)) => { if (!safari) return tween(ms, f); const id = token; trip = { f, ms, n, at: performance.now() }; wake(); return nothing(ms).then(ok => { if (ok) { here(); trip = null; cancelAnimationFrame(raf); frame(); } return ok && id === token; }); };
  const squash = (ms, by) => plan(ms, k => { const s = Math.sin(k * Math.PI) * by; inner.style.transform = `scale(${1 + s},${1 - s})`; });
  const ride = () => { const off = perch ? perch.dx - x : 0; return to => { x = to; if (perch) perch.dx = x + off; }; };   // on a widget, he moves along it
  const wait = ms => safari ? nothing(ms) : tween(ms, () => { }), pose = (...c) => { el.className = c.join(' '); if (safari) wake(); }, ground = () => innerHeight - 6;
  function calm() { here(); trip = null; inner.style.transform = inner.style.transformOrigin = ''; lift = 0; free = false; el.classList.remove('back'); pose(); }
  async function walk(to, run) {
    const from = x, d = to - from; if (Math.abs(d) < 8) return true; pose('walk', run ? 'run' : '', d > 0 ? 'east' : 'west');
    const go = ride(), ok = await plan(Math.abs(d) / (run ? 150 : SPEED) * 1000, k => go(from + d * k), 1); if (ok) pose(); return ok;
  }
  async function hop(n = 1, high = 34) {
    for (let i = 0; i < n; i++) {
      if (!await plan(130, k => { inner.style.transform = `scale(${1 + .1 * k},${1 - .14 * k})`; })) return false; pose('air');
      if (!await plan(430, k => { lift = 4 * high * k * (1 - k); const s = Math.sin(k * Math.PI) * .07; inner.style.transform = `scale(${1 - s},${1 + s})`; })) return false; pose();
      if (!await squash(190, .11)) return false;
    } return true;
  }
  async function twirl() {                              // once around, then paws to cheeks
    pose('air'); const ok = await tween(1050, k => { const e = k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2, a = e * 2 * Math.PI, c = Math.cos(a); el.classList.toggle('back', c < 0); inner.style.transform = `scaleX(${Math.max(.08, Math.abs(c))}) rotate(${Math.sin(a) * 5}deg)`; lift = Math.sin(k * Math.PI) * 9; }); if (!ok) return false;
    inner.style.transform = ''; lift = 0; pose('shy'); hearts(7); if (!await wait(2300)) return false; pose(); return true;
  }
  async function leap(tx, target) {                     // jump to a widget's top edge, or back to the floor (target null)
    pose(tx > x ? 'east' : 'west', 'air'); const x0 = x, y0 = y; free = true; perch = null;
    const goal = () => target ? target.el.getBoundingClientRect().top + 5 : ground(), high = 50 + Math.max(0, y0 - goal()) * .12;
    const ok = await tween(780, k => { if (target && !target.el.isConnected) target = null; x = x0 + (tx - x0) * k; y = y0 + (goal() - y0) * k - 4 * high * k * (1 - k); }); if (!ok) return false;
    free = false; if (target) perch = { el: target.el, dx: tx - target.el.getBoundingClientRect().left }; pose(); return squash(190, .12);
  }
  function hearts(n) {
    if (Scene.still()) return;
    for (let i = 0; i < n; i++) { const h = make('div', { className: 'heart', innerHTML: '<svg viewBox="0 0 24 22"><path d="M12 21C5 15 1 11 1 6.500A5.700 5.700 0 0 1 12 4a5.700 5.700 0 0 1 11 2.500C23 11 19 15 12 21z"/></svg>' }), z = rand(11, 21), a = rand(-46, 46);
      h.style.cssText = `left:${x - z / 2 + rand(-20, 20)}px;top:${y - lift - H * .62}px;width:${z}px;color:${i % 3 ? 'oklch(.72 .15 8)' : 'oklch(.84 .1 12)'}`; document.body.append(h);
      h.animate([{ transform: 'scale(0)', opacity: 0 }, { transform: `translate(${a * .4}px,-26px) scale(1.15) rotate(${a * .3}deg)`, opacity: 1, offset: .25 }, { transform: `translate(${a}px,${-rand(80, 135)}px) scale(.75) rotate(${-a * .5}deg)`, opacity: 0 }], { duration: rand(1500, 2300), delay: i * 110, easing: 'ease-out', fill: 'backwards' }).onfinish = () => h.remove(); }
  }

  async function roll(to) {                               // tumbles along like a ball
    const from = x, d = to - from, turns = Math.max(1, Math.round(Math.abs(d) / 170)), go = ride(); pose('ball', d > 0 ? 'east' : 'west'); inner.style.transformOrigin = '50% 58%';
    const ok = await plan(turns * 720, k => { go(from + d * k); inner.style.transform = `rotate(${Math.sign(d || 1) * 360 * turns * k}deg) scale(.86)`; lift = Math.abs(Math.sin(k * turns * Math.PI)) * 7 - 5; }); if (!ok) return false;
    inner.style.transform = inner.style.transformOrigin = ''; lift = 0; pose(); return true;
  }
  async function dance() { pose('dance'); const ok = await plan(3000, k => { lift = Math.abs(Math.sin(k * Math.PI * 7)) * 9; }); if (ok) { lift = 0; pose(); hearts(3); } return ok; }
  async function show(name, ms) { pose(name); const ok = await wait(ms); if (ok) pose(); return ok; }

  /* ---- deciding what to do: something, always ---- */
  let mouse = null; addEventListener('pointermove', e => { if (e.pointerType === 'mouse') mouse = { x: e.clientX, at: performance.now() }; }, { passive: true });
  const room = () => { const q = perch?.el.getBoundingClientRect(); return q ? [Math.max(EDGE, q.left + 50), Math.min(innerWidth - EDGE, q.right - 50)] : [EDGE, innerWidth - EDGE]; };
  function away(least, most) { const [a, z] = room(), d = rand(least, most), right = z - x, left = x - a, go = right > d && (left <= d || Math.random() < .5) ? 1 : left > d ? -1 : right > left ? 1 : -1; return clamp(x + go * d, a, z); }
  const DO = {                                          // [how often, what]
    stroll: [5, () => walk(away(150, 420))], run: [3, () => walk(away(260, 700), true)], roll: [2, () => roll(away(170, 420))], hops: [2, () => hop(3)], twirl: [2, twirl], dance: [2, dance], wave: [1, () => show('wave', 1700)],
    climb: [4, async () => { const s = shelf(); if (!s) return walk(away(200, 400)); const tx = inside(rand(s.r.left + 60, s.r.right - 60)); if (!perch && !await walk(inside(tx + rand(-70, 70)), true)) return false; return leap(tx, s); }],
    down: [2, () => perch ? leap(inside(x + rand(-120, 120)), null) : walk(away(200, 500), true)],
    kick: [2, () => perch ? show('sit', 3000) : roll(away(170, 300))],
    chase: [2, async () => { if (!mouse || performance.now() - mouse.at > 20000) return walk(away(200, 500)); const [a, z] = room(); return await walk(clamp(mouse.x, a, z), true) && hop(1, 46); }]
  };
  let lastDid = ''; const pick = () => { const o = Object.keys(DO).filter(k => k !== lastDid); let n = Math.random() * o.reduce((s, k) => s + DO[k][0], 0); return lastDid = o.find(k => (n -= DO[k][0]) < 0) || o[0]; };
  function shelf() { return [...document.querySelectorAll('.w:not(.drag)')].map(e => ({ el: e, r: e.getBoundingClientRect() })).filter(({ el, r }) => el !== perch?.el && r.top > 150 && r.top < innerHeight - 110 && r.width > 200).sort(() => Math.random() - .5)[0]; }
  async function live() {
    const id = ++token; calm(); const mine = () => id === token;
    while (mine() && on) {
      if (performance.now() - lastSaid > 48000) speak(line(...mood()));
      await DO[pick()][1](); if (mine()) await wait(rand(80, 320));
    }
  }
  async function act(f) { if (!on || held) return; const id = ++token, falling = free; busy = true; calm(); wake(); if (falling) await leap(x, null); if (id === token) await f(); if (id === token) { busy = false; Scene.still() ? calm() : live(); } }
  const cheer = () => { if (on) { const x = tally(today()); speak(line(x.d >= x.n ? 'done' : 'cheer')); act(async () => { hearts(5); await hop(2, 40) && await twirl(); }); } };
  const poke = () => { speak(Math.random() < .3 ? line('poke') : line(...mood())); act(async () => { hearts(4); await hop(1) && await twirl(); }); };

  const last = {}, put = (k, v) => { if (last[k] !== v) el.style.setProperty(k, last[k] = v); };   // writing a value again costs a new look at all his parts, even when it is the same
  const wake = () => { if (on && !raf) raf = requestAnimationFrame(frame); };
  addEventListener('resize', wake);
  // Drawing every frame from here keeps the whole of Safari's engine busy, so there a planned move is handed to the screen as one animation. frame() only
  // runs all the time while something else moves him (a leap, a hand, a widget, his words); otherwise it just looks in twice a second.
  const at = () => trip ? clamp((performance.now() - trip.at) / trip.ms, 0, 1) : 0, here = () => { if (trip) trip.f(at()); }, spot = () => `translate(${x - W / 2}px,${y - lift - H}px)`;
  const stop = () => { slide.forEach(a => a.cancel()); slide = []; };
  function drawn() {                                    // Safari only: true if nothing has to be drawn from here for now
    const r = perch?.el.getBoundingClientRect(), now = [y, r?.left, innerWidth].join(), steady = now === seen && !moving && !held && !free && !bub.classList.contains('up'); seen = now;
    if (!steady || slide.trip !== trip) stop();
    if (steady && trip && !slide.length) {
      const him = [], body = [], shade = [], { n, ms: duration, at: startTime } = trip;
      for (let i = 0; i <= n; i++) { trip.f(i / n); him.push({ transform: spot() }); body.push({ transform: inner.style.transform || 'none' }); shade.push({ transform: `translateY(${lift}px) scale(${1 - lift / 90})`, opacity: 1 - lift / 90 }); }
      slide = [[el, him], ...n > 1 ? [[el.firstChild, shade]] : [], ...body.some(b => b.transform !== 'none') ? [[inner, body]] : []].map(([e, k]) => Object.assign(e.animate(k, duration), { startTime })); slide.trip = trip;
    }
    if (slide.length) trip.f(1);   // underneath he already stands where the animation will leave him
    return steady;
  }
  function frame() {
    if (!on) return void (raf = 0); here(); clearTimeout(nap);
    if (!free && !held) {
      if (perch) { const r = perch.el.isConnected && perch.el.getBoundingClientRect(); if (!r || r.top < 70 || r.top > innerHeight - 20) { act(() => leap(inside(x), null)); perch = null; free = true; } else { perch.dx = clamp(perch.dx, 30, r.width - 30); x = r.left + perch.dx; y = r.top + 5; } }
      else { y = ground(); x = inside(x); }
    }
    const rest = safari && drawn(); put('transform', spot()); put('--sh', free || held ? 0 : 1 - lift / 90); put('--ly', lift + 'px');
    if (bub.classList.contains('up')) { if (performance.now() > hushAt) bub.classList.remove('up'); const w = bub.offsetWidth, h = bub.offsetHeight, bx = clamp(x - w / 2, 10, innerWidth - w - 10); bub.style.transform = `translate(${bx}px,${Math.max(8, y - lift - H - h - 8)}px)`; bub.style.setProperty('--tip', clamp(x - bx, 22, w - 22) + 'px'); }
    raf = 0; if (busy || held || free || perch || !Scene.still() || bub.classList.contains('up')) rest ? nap = setTimeout(wake, 500) : wake();   // with animations off he stands still, and there is nothing to draw
  }
  function grab(e) {                                    // pick him up and put him anywhere; he drops back down
    if (e.button) return; e.preventDefault(); here(); const sx = e.clientX, sy = e.clientY, ox = x - sx, oy = y - sy; let moved = false;
    const move = v => { if (!moved && Math.hypot(v.clientX - sx, v.clientY - sy) > 5) { moved = true; ++token; calm(); held = true; perch = null; pose('air', 'dangle'); wake(); } if (moved) { x = v.clientX + ox; y = v.clientY + oy; } };
    track(move, () => { if (!moved) return poke(); held = null; free = true; act(async () => { }); });
  }
  // Safari paints a whole drawing again, shadow and all, for every step of anything moving inside it. So there each moving part is its own small drawing, painted once and only moved.
  function split(svg) {
    const bod = make('div', { className: 'bod' }), [head, face, open] = ['.head', '.face', '.open'].map(c => svg.querySelector(c));
    const own = (g, ...more) => { const s = svg.cloneNode(); s.setAttribute('class', more.length ? '' : g.getAttribute('class') || ''); s.append(...g.childNodes); if (!more.length) return s; const d = make('div', { className: g.getAttribute('class') }); d.append(s, ...more); return d; };
    const eyes = own(open); open.remove(); const looks = own(face, eyes); face.remove(); const top = own(head, looks);
    bod.append(...[...svg.children].map(g => g === head ? top : own(g))); svg.replaceWith(bod); return bod;
  }
  if (safari) document.addEventListener('visibilitychange', () => { if (!el) return; if (document.hidden) stop(); el.toggleAttribute('data-away', document.hidden); el.getAnimations({ subtree: true }).length; });
  function build() {
    el = make('div', { id: 'teddy', innerHTML: `<i class="shade"></i><button aria-label="Teddy. Press for a kind word.">${ART}</button>` }); inner = el.querySelector('svg'); if (safari) { inner = split(inner); new MutationObserver(wake).observe($('#board'), { childList: true, subtree: true, attributeFilter: ['style'] }); addEventListener('scroll', wake, { capture: true, passive: true }); }
    bub = make('div', { id: 'says', role: 'status' }); document.body.append(el, bub);
    const b = el.querySelector('button'); b.addEventListener('pointerdown', grab); b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!e.repeat) poke(); } });
  }
  function set(want) {
    if (want === on) return; if (!el) build(); on = want; el.hidden = bub.hidden = !on; if (!on) { ++token; trip = null; stop(); held = null; busy = false; return; }
    x = Scene.still() ? innerWidth - 90 : inside(innerWidth / 2); perch = null; y = ground(); lastSaid = performance.now() - 45500; cancelAnimationFrame(raf); frame(); Scene.still() ? (calm(), speak(line(...mood()))) : live();
  }
  return { set, cheer, say: speak };
})();
