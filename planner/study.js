// Study tab: a stopwatch on a flip clock, a flower that grows with every hour, a bouquet for each day, breaks as start lights, and a recap.
// Loaded before app.js, which adds these widgets and actions to its own. Times are kept as clock times, so nothing is lost when the page sleeps.
const Study = (() => {
  const HOUR = 3600, two = n => String(n).padStart(2, '0'), span = s => { const m = Math.floor(s / 60); return m >= 60 ? `${m / 60 | 0}h ${m % 60}m` : `${m}m`; };

  /* ---- which flower: a session climbs from simple to intricate, one step an hour, and mixes the steps differently every time ---- */
  const any = L => L[Math.random() * L.length | 0];
  function pick(step, skip) { for (let k = Math.min(step, 4); k >= 0; k--) { const L = Flowers.STEPS[step > 4 ? 4 - (4 - k) : k].filter(f => !skip.includes(f)); if (L.length) return any(L); if (step < 4) break; } return any(Flowers.STEPS[Math.min(step, 4)]); }
  // Days from before flowers were remembered get a fixed set, worked out from the date.
  function flowersOf(d) { const L = [...(D().fl[d] || [])], n = blooms(d); let q = [...d].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 7); while (L.length < n) { const S5 = Flowers.STEPS[Math.min(L.length, 4)]; L.push(S5[(q + L.length * 2) % 3]); } return L.slice(0, n); }
  const growing = d => D().grow?.d === d ? D().grow.k : flowersOf(d).length ? Flowers.STEPS[1][0] : 'daisy';
  function sprout(d, step) { const n = now(), had = [...(D().fl[d] || []).slice(-9), ...(n?.had || [])]; const k = pick(step, step < 4 ? [...had, (D().lastRun || [])[step]] : had); D().grow = { d, k, step }; if (n) (n.had ||= []).push(k); }
  const clampO = v => Math.max(0, Math.min(1, v)), ease = v => { v = clampO(v); return v * v * (3 - 2 * v); };
  const leafAt = (x, y, side, z, a = 0) => z <= 0 ? '' : `<image href="${Flowers.leaf()}" x="-10" y="-36" width="20" height="36.700" preserveAspectRatio="none" transform="translate(${x} ${y}) rotate(${side * (62 + a)}) scale(${side * z} ${z})"/>`;
  const headAt = (k, o, z) => `<image href="${Flowers.head(k, o)}" x="-30" y="-30" width="60" height="60" transform="scale(${z.toFixed(3)})"/>`;
  const stem = (p, w) => `<path d="${p}" fill="none" stroke="#4b7243" stroke-width="${w}" stroke-linecap="round"/><path d="${p}" fill="none" stroke="#76a167" stroke-width="${w * .66}" stroke-linecap="round" transform="translate(${-w * .08} 0)"/><path d="${p}" fill="none" stroke="#b9d8a4" stroke-width="${w * .2}" stroke-linecap="round" transform="translate(${-w * .2} 0)"/>`;
  function plant(k, g) {                                // stem, leaves and head, rising from 0,0; g is the part of the hour done
    const H = 13 + 98 * ease(g * 1.1), bend = 7 * Math.sin(g * 5), on = t => bend * t * t, o = ease((g - .42) / .54), bud = ease((g - .14) / .32), up = ease(g / .16);
    return `${stem(`M0 2Q${-bend} ${-H * .5} ${bend} ${-H}`, 4.4)}${leafAt(on(.24) - 1, -H * .24, 1, 1.05 * ease((g - .05) / .25))}${leafAt(on(.42) - 2, -H * .42, -1, 1.1 * ease((g - .15) / .28), 4)}${leafAt(on(.62), -H * .62, 1, .72 * ease((g - .3) / .3), -12)}${g < .2 ? leafAt(bend, -H + 2, 1, .4 * (1 - bud) + .12, -8) + leafAt(bend, -H + 2, -1, .4 * (1 - bud) + .12, -8) : ''}${bud > 0 ? `<g transform="translate(${bend} ${-H})">${headAt(k, o, (.3 + .5 * bud) * (.75 + .85 * o))}</g>` : ''}`;
  }
  const pot = (k, g) => `<svg viewBox="0 0 200 236" aria-hidden="true"><ellipse cx="103" cy="226" rx="60" ry="7" fill="oklch(.32 .08 var(--h)/.3)" style="filter:blur(3px)"/>
    <path d="M62 172h76l-8.500 46q-1.200 8-9.500 8H80q-8.300 0-9.500-8z" fill="oklch(.77 calc(.105*var(--k)) var(--h))"/><path d="M62 172h76l-8.500 46q-1.200 8-9.500 8H80q-8.300 0-9.500-8z" fill="url(#fpot)"/><rect x="63" y="177" width="74" height="9" fill="url(#frim)"/><path d="M100 211c-8-6-11-10-11-14a5.500 5.500 0 0 1 11-2 5.500 5.500 0 0 1 11 2c0 4-3 8-11 14z" fill="#fff" opacity=".85"/>
    <path d="M56 165q0-4 4-4h80q4 0 4 4l-1.500 10q-.6 3-4 3h-77q-3.400 0-4-3z" fill="oklch(.83 calc(.095*var(--k)) var(--h))"/><path d="M56 165q0-4 4-4h80q4 0 4 4l-1.500 10q-.6 3-4 3h-77q-3.400 0-4-3z" fill="url(#fpot)"/><ellipse cx="100" cy="163" rx="43" ry="6" fill="oklch(.68 calc(.11*var(--k)) var(--h))"/><ellipse cx="100" cy="164" rx="39" ry="4.800" fill="url(#fsoil)"/>${Array.from({ length: 16 }, (_, i) => `<circle cx="${66 + (i * 37) % 68}" cy="${162 + (i * 7) % 5}" r="${.7 + i % 3 * .4}" fill="${i % 2 ? '#8d6450' : '#2f1c15'}"/>`).join('')}
    <g class="grow"><g transform="translate(100 164)">${plant(k, g)}</g></g></svg>`;
  function bouquet(names, cls = '') {                   // painted flowers wrapped in paper
    const n = names.length, many = Math.min(n, 14), z = n < 2 ? 1.25 : Math.max(.6, 1.24 - many * .055), at = Array.from({ length: many }, (_, i) => { if (many === 1) return [80, 58]; const q = 16.5 * z * Math.sqrt(i + .35), a = i * 2.4 - 1.2; return [80 + Math.cos(a) * q * 1.12, 57 + Math.sin(a) * q * .8]; });
    const back = at.map((p, i) => [p, i]).sort((p, q) => p[0][1] - q[0][1]), sprig = (x, y, a) => `<g transform="translate(${x} ${y}) rotate(${a})"><path d="M0 34Q2 10 0 -14M0 8Q7 0 9 -9M0 14Q-7 6 -10 -3" stroke="#7d9c6d" stroke-width="1" fill="none"/>${[[0, -15], [9, -10], [-10, -4], [4, -7], [-4, -11], [6, 0]].map(([p, q]) => `<circle cx="${p}" cy="${q}" r="2.600" fill="#fffdf8" stroke="#d9cfd0" stroke-width=".5"/><circle cx="${p}" cy="${q}" r=".8" fill="#e8d9a0"/>`).join('')}</g>`;
    return `<svg class="bq ${cls}" viewBox="0 0 160 190" aria-hidden="true">${n ? '' : '<g opacity=".42">'}<path d="M80 152L20 70Q34 47 52 54Q66 38 82 49Q100 36 112 53Q130 48 140 70Z" fill="oklch(.95 calc(.035*var(--k)) var(--h))" stroke="oklch(.72 calc(.08*var(--k)) var(--h)/.45)"/><path d="M80 152L20 70Q34 47 52 54Q66 38 82 49Q100 36 112 53Q130 48 140 70Z" fill="url(#fwrap)"/>
      ${n ? stem('M80 144L67 183', 3.2) + stem('M80 144L93 183', 3.2) + stem('M80 144L75 187', 3.2) + stem('M80 144L86 186', 3.2) + leafAt(50, 78, -1, 1.25, -26) + leafAt(110, 78, 1, 1.25, -26) + leafAt(62, 62, -1, 1.1, -44) + leafAt(98, 62, 1, 1.1, -44) + sprig(44, 52, -28) + sprig(117, 52, 28) + (n > 2 ? sprig(80, 26, 4) : '') : ''}
      ${back.map(([[x, y]]) => stem(`M${x.toFixed(1)} ${y.toFixed(1)}L80 140`, 2.4)).join('')}${back.map(([[x, y], i]) => `<g class="hd" data-i="${i}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${((x - 80) * .45).toFixed(1)})">${headAt(names[i], 1, z)}</g>`).join('')}
      <path d="M80 160L24 79Q42 98 60 92Q80 106 100 92Q118 98 136 79Z" fill="oklch(.87 calc(.075*var(--k)) var(--h)/.97)"/><path d="M80 160L24 79Q42 98 60 92Q80 106 100 92Q118 98 136 79Z" fill="url(#fwrap)" stroke="oklch(.66 calc(.1*var(--k)) var(--h)/.5)" stroke-width=".8"/><path d="M80 158L48 92M80 158L66 95M80 158L95 95M80 158L113 92" stroke="oklch(.62 calc(.1*var(--k)) var(--h)/.35)" stroke-width=".9"/><path d="M80 158L50 92M80 158L115 92" stroke="#fff" stroke-width=".9" opacity=".7"/>
      <path d="M77 145q-9 12-10 25l5-2 3 5q2-14 7-26zM83 145q9 12 10 25l-5-2-3 5q-2-14-7-26z" fill="oklch(.63 calc(.135*var(--k)) var(--h))"/><path d="M80 142c-10-13-27-12-27-1s17 12 27 1c10 13 27 12 27 1s-17-12-27-1z" fill="oklch(.68 calc(.135*var(--k)) var(--h))"/><path d="M80 142c-8-7-17-8-22-4M80 142c8-7 17-8 22-4" fill="none" stroke="oklch(.5 calc(.13*var(--k)) var(--h)/.55)" stroke-width="1.600"/><path d="M58 135c5-4 12-3 17 1M102 135c-5-4-12-3-17 1" fill="none" stroke="#fff" stroke-width="1.300" opacity=".55"/><rect x="75" y="136" width="10" height="11.500" rx="4" fill="oklch(.58 calc(.14*var(--k)) var(--h))"/>${n ? '' : '</g>'}</svg>`;
  }

  /* ---- the session ---- */
  const D = () => S.study, now = () => S.study.now, home = () => now()?.day || today();
  const elapsed = (t = Date.now()) => { const n = now(); return !n ? 0 : n.base + (n.run ? Math.max(0, t - n.run) / 1000 : 0); };
  const daySec = d => (D().days[d] || 0) + (now()?.day === d ? elapsed() : 0), blooms = d => Math.floor(daySec(d) / HOUR), leftOf = n => Math.max(0, (n.end - Date.now()) / 1000);
  let busy = false, sure = 0, wk = 0, seen = 0, lastBeat = 0, sound;
  function chime(up) { try { sound ||= new AudioContext(); sound.resume(); (up ? [523, 659, 784] : [784, 659, 523]).forEach((f, i) => { const o = sound.createOscillator(), g = sound.createGain(), t = sound.currentTime + i * .17; o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.13, t + .02); g.gain.exponentialRampToValueAtTime(.001, t + .9); o.connect(g).connect(sound.destination); o.start(t); o.stop(t + 1); }); } catch { } }
  const tell = body => { if (S.remind && desk) desk.notification.show({ body }).catch(() => { }); };
  function halt() { const n = now(), t = Date.now(); if (!n.run) return; const got = (t - n.run) / 1000; n.base += got; n.stretch += got; n.best = Math.max(n.best, n.stretch); n.run = null; }
  const redraw = () => { save(); draw('study', 'bunch'); };

  const ACTS = {
    sstep(d) { const s = D().set, k = d.k, v = +d.v; if (k === 'goal') s.goal = Math.max(15, Math.min(720, s.goal + v)); if (k === 'breaks') s.breaks = Math.max(0, Math.min(10, s.breaks + v)); if (k === 'len') s.len = Math.max(5, Math.min(90, s.len + v)); save(); draw('study'); },
    ssound() { D().set.sound = !D().set.sound; save(); draw('study'); if (D().set.sound) chime(true); },
    sstart() { const s = D().set, d = today(); D().now = { day: d, start: Date.now(), base: 0, run: Date.now(), phase: 'study', used: 0, breaks: s.breaks, len: s.len, goal: s.goal, stretch: 0, best: 0, had: [], hrs: Math.floor((D().days[d] || 0) / HOUR), first: Math.floor((D().days[d] || 0) / HOUR), rest: 0 }; D().fl[d] = flowersOf(d); if (D().grow?.d === d && (D().days[d] || 0) % HOUR > 20) D().now.had.push(D().grow.k); else sprout(d, 0); if (s.sound) chime(true); beat(); redraw(); },
    sbreak() { const n = now(); if (n.phase !== 'study' || n.used >= n.breaks) return; halt(); n.stretch = 0; n.used++; n.phase = 'break'; n.from = Date.now(); n.end = Date.now() + n.len * 60000; if (D().set.sound) chime(false); redraw(); },
    sback() { const n = now(); n.rest += Math.min(n.len * 60, (Date.now() - n.from) / 1000); n.phase = 'study'; n.run = Date.now(); beat(); redraw(); },
    saway(d) { const n = now(); if (d.v === 'yes') { n.base += n.gone; n.stretch += n.gone; n.best = Math.max(n.best, n.stretch); } n.gone = 0; n.phase = 'study'; n.run = Date.now(); beat(); redraw(); },
    sfinish(d, b) { if (Date.now() - sure > 3500) { sure = Date.now(); b.textContent = 'Tap again to finish'; setTimeout(() => { if (b.isConnected && Date.now() - sure > 3400) b.textContent = 'Finish'; }, 3500); return; } sure = 0; finish(); },
    sweekly(d) { wk += +d.n; draw('bunch'); }, srecap() { const L = D().log; if (L.length) recap(L[L.length - 1]); }, rnext() { page(1); }, rprev() { page(-1); }, rclose() { shut(); }
  };
  function finish() {
    const n = now(); if (n.phase === 'break') n.rest += (Date.now() - n.from) / 1000; halt(); const sec = Math.round(n.base); D().lastRun = n.had || []; D().days[n.day] = (D().days[n.day] || 0) + sec; D().now = null;
    if (sec < 60) { redraw(); toast('Under a minute, so no recap this time.'); return; }
    const r = { day: n.day, start: n.start, sec, goal: n.goal * 60, used: n.used, breaks: n.breaks, best: Math.round(n.best), first: n.first, last: Math.floor(D().days[n.day] / HOUR), rest: Math.round(n.rest) }; D().log.push(r); if (D().log.length > 300) D().log.shift(); redraw(); recap(r);
  }
  function beat() { lastBeat = Date.now(); const n = now(); if (n) n.seen = lastBeat; }

  /* ---- flip clock ---- */
  const card = v => `<span class="fc" data-v="${v}"><b class="t"><i>${v}</i></b><b class="u"><i>${v}</i></b><b class="ft"><i>${v}</i></b><b class="fb"><i>${v}</i></b></span>`;
  function flip(el, v) {
    if (!el || el.dataset.v === v) return; const old = el.dataset.v, [t, u, ft, fb] = ['.t i', '.u i', '.ft i', '.fb i'].map(q => el.querySelector(q)); el.dataset.v = v; t.textContent = fb.textContent = v; u.textContent = ft.textContent = old;
    if (Scene.still()) { u.textContent = ft.textContent = v; return; }
    const A = ft.parentNode, B = fb.parentNode; A.style.visibility = B.style.visibility = 'visible'; A.getAnimations().concat(B.getAnimations()).forEach(q => q.cancel());
    A.animate([{ transform: 'rotateX(0)', filter: 'brightness(1)' }, { transform: 'rotateX(-90deg)', filter: 'brightness(.6)' }], { duration: 230, easing: 'ease-in', fill: 'forwards' });
    B.animate([{ transform: 'rotateX(90deg)', filter: 'brightness(1.5)' }, { transform: 'rotateX(0)', filter: 'brightness(1)' }], { duration: 270, delay: 230, easing: 'cubic-bezier(.3,1.4,.6,1)', fill: 'both' }).onfinish = () => { if (el.dataset.v === v) { u.textContent = v; A.style.visibility = B.style.visibility = 'hidden'; } };
  }
  const digits = () => { const n = now(), s = !n ? 0 : n.phase === 'break' ? Math.ceil(leftOf(n)) : n.phase === 'over' ? 0 : Math.floor(elapsed()); return n && (n.phase === 'break' || n.phase === 'over') ? [two(Math.floor(s / 60)), two(s % 60), null] : [two(Math.floor(s / 3600)), two(Math.floor(s / 60) % 60), two(s % 60)]; };

  /* ---- every quarter second ---- */
  function pulse() {
    const n = now(); if (!n) return; const t = Date.now(), on = S.tab === 'study', el = on && $('[data-w=study]');
    if (D().grow?.d !== n.day) { D().fl[n.day] = flowersOf(n.day).slice(0, n.hrs); sprout(n.day, n.hrs - n.first); }   // a session begun before flowers had steps
    if (n.phase === 'study') {
      if (t - (lastBeat || n.seen || t) > 300000) { const gone = (t - (lastBeat || n.seen)) / 1000; n.base += Math.max(0, ((lastBeat || n.seen) - n.run) / 1000); n.stretch += Math.max(0, ((lastBeat || n.seen) - n.run) / 1000); n.best = Math.max(n.best, n.stretch); n.run = null; n.gone = gone; n.phase = 'away'; lastBeat = t; redraw(); return; }
      lastBeat = t; const h = blooms(n.day); if (h > n.hrs) { for (; n.hrs < h; n.hrs++) { const L = D().fl[n.day] ||= []; while (L.length < n.hrs) L.push(any(Flowers.STEPS[0])); L.push(D().grow.k); sprout(n.day, D().grow.step + 1); } n.seen = t; save(); pluck(h - 1); }
      if (t - seen > 15000) { seen = t; n.seen = t; save(); if (on) draw('bunch'); }
    }
    if (n.phase === 'break' && t >= n.end) { n.phase = 'over'; if (D().set.sound) chime(true); tell("Break's over. Your flower is waiting."); if (!on) toast("Break's over. Your flower is waiting."); redraw(); return; }
    if (!el) return; const [a, b, c] = digits(), f = $$('.fc', el); flip(f[0], a); flip(f[1], b); if (c != null) flip(f[2], c);
    if (n.phase === 'break') { const q = $('.lamp.live', el); if (q) q.style.setProperty('--on', (leftOf(n) / (n.len * 60)).toFixed(3)); }
    if (n.phase === 'study' && !busy) { const g = daySec(n.day) % HOUR / HOUR, p = $('.potv', el), step = Math.floor(g * 900); if (p && p.dataset.g !== String(step)) { p.dataset.g = step; $('.grow g', p).innerHTML = plant(growing(n.day), g); } const m = $('.cap', el); if (m) m.textContent = caption(); }
    const w = $('.goalbar', el); if (w && n.phase === 'study') { w.style.setProperty('--p', Math.min(100, elapsed() / (n.goal * 60) * 100) + '%'); $('.goalt', el).textContent = goalText(); }
  }
  const caption = () => { const d = home(), k = growing(d), m = Math.ceil((HOUR - daySec(d) % HOUR) / 60); return `${/^[aeiou]/.test(k) ? 'An' : 'A'} ${k}, ${m} min to bloom`; };
  const goalText = () => { const n = now(), s = elapsed(), g = n.goal * 60; return s < g ? `Predicted ${span(g)}, ${span(g - s + 59)} to go` : `Past your ${span(g)} prediction`; };

  /* ---- an hour is done: the flower leaves the pot and joins the bouquet ---- */
  async function pluck(i) {
    const n = now(), d = n.day, k = flowersOf(d)[i]; if (D().set.sound) chime(true); if (S.look.bear !== false) Bear._.say(`One ${k} for your bouquet!`);
    const stage = S.tab === 'study' && $('[data-w=study] .stage'); if (!stage || Scene.still()) { toast(`An hour done. One ${k} for your bouquet.`); if (stage) redraw(); return; }
    busy = true; const nap = ms => new Promise(r => setTimeout(r, ms)), P = $('.potv', stage), Q = $('.bouqv', stage), cap = $('.cap', stage); cap.textContent = `An hour done. Your ${k} bloomed!`;
    $('.grow g', P).innerHTML = plant(k, 1); Q.innerHTML = bouquet(flowersOf(d).slice(0, i)); stage.className = 'stage both'; await nap(900); if (!stage.isConnected) return void (busy = false);
    const s = stage.getBoundingClientRect(), p = P.getBoundingClientRect(), q = Q.getBoundingClientRect(), z = p.height / 236, fly = document.createElement('div'); fly.className = 'fly'; fly.innerHTML = `<svg viewBox="-60 -150 120 156" style="width:${120 * z}px">${plant(k, 1)}</svg>`; fly.style.cssText = `left:${p.left - s.left + p.width / 2 - 60 * z}px;top:${p.top - s.top + (164 - 150) * z}px`;
    await $('.grow', P).animate([{ transform: 'none' }, { transform: 'rotate(-7deg)' }, { transform: 'rotate(7deg)' }, { transform: 'rotate(-5deg)' }, { transform: 'none' }], { duration: 620 }).finished; if (!stage.isConnected) return void (busy = false);
    $('.grow g', P).innerHTML = ''; stage.append(fly); const dx = q.left + q.width / 2 - (p.left + p.width / 2), dy = q.top + q.height * .32 - (p.top + 60 * z);
    await fly.animate([{ transform: 'none' }, { transform: `translate(0,${-26 * z}px) rotate(-8deg)`, offset: .2, easing: 'cubic-bezier(.4,0,.3,1)' }, { transform: `translate(${dx * .55}px,${Math.min(dy, 0) - 46 * z}px) rotate(14deg)`, offset: .6, easing: 'cubic-bezier(.4,0,.7,1)' }, { transform: `translate(${dx}px,${dy}px) rotate(0) scale(.55)`, opacity: 1, offset: .97 }, { transform: `translate(${dx}px,${dy}px) scale(.5)`, opacity: 0 }], { duration: 1700, fill: 'forwards' }).finished;
    fly.remove(); if (!stage.isConnected) return void (busy = false); Q.innerHTML = bouquet(flowersOf(d).slice(0, i + 1)); const nw = $(`.hd[data-i="${i}"]`, Q); Q.firstElementChild.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.09,.93)' }, { transform: 'scale(.97,1.05)' }, { transform: 'scale(1)' }], { duration: 620, easing: 'ease-out' });
    const b = (nw || Q).getBoundingClientRect(); for (let j = 0; j < 3; j++) setTimeout(() => Scene.sparkle(b.left + b.width / 2, b.top + b.height / 2), j * 170); if (S.tab === 'study') draw('bunch'); await nap(2800); busy = false; if (stage.isConnected) { stage.className = 'stage pot'; $('.potv', stage).dataset.g = ''; $('[data-act=sbreak]:enabled')?.classList.add('nudge'); }
  }

  /* ---- widgets ---- */
  const lamps5 = (total, used, live) => `<div class="gantry" role="img" aria-label="${total - used} of ${total} breaks left">${total ? Array.from({ length: total }, (_, i) => `<i class="lamp ${i < used - (live ? 1 : 0) ? 'out' : ''} ${live && i === used - 1 ? 'live' : ''}"></i>`).join('') : '<span>No breaks</span>'}</div>`;
  const step = (label, k, text, by) => `<div class="stp"><span class="sp">${label}</span><button class="ic" data-act="sstep" data-k="${k}" data-v="${-by}" aria-label="Less">${svg('M4 10h12')}</button><b>${text}</b><button class="ic" data-act="sstep" data-k="${k}" data-v="${by}" aria-label="More">${I.p}</button></div>`;
  const WIDGETS = {
    date: { t: () => say(today()), o: 0, r: () => '' },
    study: { t: () => 'Study time', o: 4,
      fit(el) { const b = $('.body', el), L = $('.left', el), w = L.clientWidth, narrow = el.clientWidth < 620, h = narrow ? 172 : b.clientHeight - 14 - ($('.under', el)?.offsetHeight || 0); el.classList.toggle('slim', narrow); L.style.setProperty('--fs', Math.max(40, Math.min(w / ($$('.fc', el).length > 2 ? 4 : 2.62), (h - 28) / 1.3, 300)) + 'px'); },
      r() {
        const n = now(), s = D().set, d = home(), f = blooms(d);
        if (!n) return `${lamps5(s.breaks, 0)}<div class="duoview"><div class="left setup">${step('I think I will study for', 'goal', span(s.goal * 60), 15)}${step('Breaks I can take', 'breaks', s.breaks, 1)}${step('Each break is up to', 'len', `${s.len} min`, 5)}<div class="stp"><span class="sp">Chime for breaks and flowers</span><button class="sw" role="switch" data-act="ssound" aria-checked="${s.sound}" aria-label="Chime"></button></div><div class="row under"><button class="btn go" data-act="sstart">Start studying</button>${D().log.length ? '<button class="btn q" data-act="srecap">Last recap</button>' : ''}</div></div>
          <div class="stage ${f ? 'bouquet' : 'pot'}"><div class="potv">${pot(growing(d), daySec(d) % HOUR / HOUR)}</div><div class="bouqv">${bouquet(flowersOf(d))}</div><p class="cap">${f ? `${f} ${f === 1 ? 'flower' : 'flowers'} today, ${span(daySec(d))}` : daySec(d) > 60 ? caption() : 'Every hour grows a new flower'}</p></div></div>`;
        const br = n.phase === 'break' || n.phase === 'over', [a, b, c] = digits(), left = n.breaks - n.used;
        const word = n.phase === 'break' ? 'Chill time' : n.phase === 'over' ? "Break's over" : n.phase === 'away' ? `You were away for ${span(n.gone)}` : '';
        return `${lamps5(n.breaks, n.used, n.phase === 'break')}<div class="duoview"><div class="left"><div class="clock ${br ? 'chill' : ''} ${n.phase}" role="timer" aria-label="${br ? 'Break left' : 'Time studied'}">${card(a)}${card(b)}${c != null ? card(c) : ''}</div>
          <div class="under"><div class="goalrow">${n.phase === 'study' ? `<span class="goalt mut">${goalText()}</span><div class="bar goalbar" style="--p:${Math.min(100, elapsed() / (n.goal * 60) * 100)}%"><i></i></div>` : `<b>${word}</b>${br ? `<span class="mut"> Studied so far: ${span(n.base)}</span>` : ''}`}</div>
          <div class="row wrap">${n.phase === 'study' ? `<button class="btn go" data-act="sbreak" ${left ? '' : 'disabled'}>${left ? 'Take a break' : 'No breaks left'}</button>` : n.phase === 'away' ? '<button class="btn go" data-act="saway" data-v="yes">Count it as study time</button><button class="btn q" data-act="saway" data-v="no">Leave it out</button>' : `<button class="btn go" data-act="sback">${n.phase === 'over' ? 'Keep studying' : 'Back to studying'}</button>`}<button class="btn q" data-act="sfinish">Finish</button></div></div></div>
          <div class="stage ${br ? 'bouquet' : 'pot'}"><div class="potv">${pot(growing(d), daySec(d) % HOUR / HOUR)}</div><div class="bouqv">${bouquet(flowersOf(d))}</div><p class="cap">${br ? (f ? `${f} ${f === 1 ? 'flower' : 'flowers'} so far today` : 'Your first flower is still growing') : caption()}</p></div></div>`;
      } },
    bunch: { t: () => wk ? 'Bouquets' : "This week's bouquets", o: -4, h() { const a = shift(today(), -day(today()).getDay() + 7 * wk), t = Array.from({ length: 7 }, (_, i) => daySec(shift(a, i))).reduce((p, q) => p + q, 0); return `<span class="mut">${say(a, { month: 'short', day: 'numeric' })} to ${say(shift(a, 6), { month: 'short', day: 'numeric' })}, <b>${span(t)}</b></span>${ic('sweekly', 'Week before', I.l, 'data-n="-1"')}${ic('sweekly', 'Week after', I.r, 'data-n="1"')}`; },
      r() { const a = shift(today(), -day(today()).getDay() + 7 * wk); return `<div class="shelf">${Array.from({ length: 7 }, (_, i) => shift(a, i)).map(d => { const n = blooms(d), s = daySec(d); return `<div class="vase ${d === today() ? 'now' : ''} ${d > today() ? 'late' : ''}" title="${say(d)}: ${span(s)}${n ? `, ${flowersOf(d).join(', ')}` : ''}">${bouquet(flowersOf(d))}<span><b>${DOW[day(d).getDay()].slice(0, 3)}</b><br>${s >= 60 ? span(s) : d > today() ? '' : 'None'}</span></div>`; }).join('')}</div>`; } }
  };

  /* ---- the recap ---- */
  let box, R, at = 0, timer;
  function pages(r) {
    const diff = r.sec - r.goal, near = Math.abs(diff) <= Math.max(300, r.goal * .08), top = Math.max(r.sec, r.goal), grew = r.last - r.first, a = shift(r.day, -day(r.day).getDay()), wkDays = Array.from({ length: 7 }, (_, i) => shift(a, i)), tot = wkDays.reduce((s, d) => s + daySec(d), 0), bestDay = [...wkDays].sort((p, q) => daySec(q) - daySec(p))[0], songs = Math.round(r.sec / 200);
    return [
      `<p>This session, you studied for</p><div class="huge" data-count="${r.sec}">0m</div><p>That is about ${songs} ${songs === 1 ? 'song' : 'songs'} back to back.</p>`,
      `<p>You predicted</p><div class="cmp"><span><i style="--w:${r.goal / top * 100}%"></i><b>${span(r.goal)}</b></span></div><p>You studied</p><div class="cmp real"><span><i style="--w:${r.sec / top * 100}%"></i><b>${span(r.sec)}</b></span></div><h2>${near ? 'You know yourself so well.' : diff > 0 ? `${span(diff)} more than you thought!` : `${span(-diff)} under your guess. Every minute still counted.`}</h2>`,
      grew ? `<p>You grew</p><div class="huge">${grew} ${grew === 1 ? 'flower' : 'flowers'}</div>${bouquet(flowersOf(r.day).slice(0, r.last), 'show')}<p>${flowersOf(r.day).slice(r.first, r.last).join(', ')}</p>` : `<p>Your next flower is on its way</p><div class="show potty">${pot(growing(r.day), daySec(r.day) % HOUR / HOUR)}</div><h2>It keeps growing next time you study today.</h2>`,
      `<p>Your longest stretch without a break</p><div class="huge" data-count="${r.best}">0m</div>${lamps5(r.breaks, r.used)}<p>${r.breaks ? `You used ${r.used} of ${r.breaks} breaks${r.rest >= 60 ? `, ${span(r.rest)} of chill time` : ''}.` : 'No breaks planned, none taken.'}</p>`,
      `<p>Your week so far</p><div class="huge" data-count="${tot}">0m</div><div class="wkline">${wkDays.map(d => `<span>${bouquet(flowersOf(d))}<b>${DOW[day(d).getDay()].slice(0, 3)}</b></span>`).join('')}</div><h2>${say(bestDay, { weekday: 'long' })} is your best day this week.</h2><button class="btn" data-act="rclose">All done</button>`
    ];
  }
  function recap(r) { if (!box) { box = Object.assign(document.createElement('div'), { id: 'recap' }); document.body.append(box); } R = pages(r); at = 0; box.className = 'on'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Study recap'); paintPage(1); addEventListener('keydown', keys); }
  const keys = e => { if (e.key === 'Escape') shut(); else if (e.key === 'ArrowRight') page(1); else if (e.key === 'ArrowLeft') page(-1); };
  function shut() { clearTimeout(timer); box?.classList.remove('on'); removeEventListener('keydown', keys); }
  function page(n) { const to = at + n; if (to < 0) return; if (to >= R.length) return shut(); at = to; paintPage(n); }
  function paintPage() {
    clearTimeout(timer); box.innerHTML = `<div class="story s${at}"><div class="ticks">${R.map((_, i) => `<i class="${i < at ? 'full' : i === at ? 'run' : ''}"></i>`).join('')}</div><button class="ic shut" data-act="rclose" aria-label="Close">${I.x}</button><div class="pg">${R[at]}</div><button class="side l" data-act="rprev" aria-label="Back"></button><button class="side r" data-act="rnext" aria-label="Next"></button></div>`;
    box.querySelectorAll('[data-count]').forEach(el => { const to = +el.dataset.count, t0 = performance.now(); if (Scene.still()) return void (el.textContent = span(to)); const go = t => { const k = Math.min(1, Math.max(0, t - t0) / 1400); el.textContent = span(to * (1 - (1 - k) ** 3)); if (k < 1 && el.isConnected) requestAnimationFrame(go); }; requestAnimationFrame(go); });
    if (at < R.length - 1) timer = setTimeout(() => page(1), 7000);
  }
  setInterval(() => { try { pulse(); } catch (e) { console.error(e); } }, 250);
  return { W: WIDGETS, ACT: ACTS, _: { skip: s => { now().base += s; }, bouquet, pot, pick, flowersOf } };
})();
