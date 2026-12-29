// Pictures and light: the painted lily background, reading a colour theme out of any picture, and the fireworks.
const Scene = (() => {
  const canvas = (width, height) => make('canvas', { width, height });
  const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

  function petal(g, len, wid, r, front) {
    g.beginPath(); g.moveTo(0, 0);
    g.bezierCurveTo(wid * .55, -len * .18, wid * 1.15, -len * .62, wid * .1, -len);
    g.bezierCurveTo(-wid * 1.1, -len * .66, -wid * .6, -len * .2, 0, 0);
    g.fillStyle = stops(g.createLinearGradient(0, 0, 0, -len), [0, '#d9808f'], [.22, '#f0a3b1'], [.62, front ? '#fcd3da' : '#f7bfca'], [1, '#fff3f3']); g.shadowColor = 'rgba(150,60,80,.35)'; g.shadowBlur = len * .07; g.shadowOffsetY = len * .02; g.fill(); g.shadowColor = 'transparent';
    g.save(); g.clip();
    for (let i = -4; i <= 4; i++) { g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(i * wid * .26, -len * .5, wid * .08 + i * wid * .02, -len); g.strokeStyle = i ? 'rgba(215,115,135,.13)' : 'rgba(205,95,120,.42)'; g.lineWidth = i ? len * .008 : len * .016; g.stroke(); }
    if (front) for (let i = 0; i < 26; i++) { const t = .14 + r() * .36, x = (r() - .5) * wid * 1.1 * Math.min(1, t * 2.2); g.beginPath(); g.ellipse(x, -len * t, len * .007, len * .012, 0, 0, 7); g.fillStyle = 'rgba(175,55,85,.55)'; g.fill(); }
    g.restore();
    g.strokeStyle = 'rgba(255,255,255,.65)'; g.lineWidth = len * .007; g.stroke();
  }
  function lily(g, x, y, size, rot, seed) {
    const r = seeded(seed); g.save(); g.translate(x, y); g.rotate(rot); g.scale(1, .84);
    for (const front of [0, 1]) for (let i = 0; i < 3; i++) { g.save(); g.rotate(i * 2.094 + (front ? 0 : 1.047) + (r() - .5) * .16); petal(g, size * (front ? .96 : 1), size * (front ? .36 : .27), r, front); g.restore(); }
    g.fillStyle = stops(g.createRadialGradient(0, 0, 0, 0, 0, size * .22), [0, 'rgba(196,212,130,.9)'], [1, 'rgba(240,170,180,0)']); dot(g, 0, 0, size * .22);
    for (let i = 0; i < 6; i++) { const a = -1.5 + (i - 2.5) * .36 + (r() - .5) * .1, l = size * (.43 + r() * .1), ex = Math.cos(a) * l, ey = Math.sin(a) * l;
      g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(ex * .35, ey * .75, ex, ey); g.strokeStyle = '#f7e6d2'; g.lineWidth = size * .015; g.stroke();
      g.beginPath(); g.ellipse(ex, ey, size * .042, size * .015, a + 1.35, 0, 7); g.fillStyle = '#a4553c'; g.fill(); }
    g.restore();
  }
  function satin(g, W, H) {
    g.fillStyle = stops(g.createLinearGradient(0, 0, W, H), [0, '#fde3e6'], [.5, '#f9ccd4'], [1, '#f6bcc8']); g.fillRect(0, 0, W, H);
    const r = seeded(11), far = 'filter' in g ? 0 : 3000; g.filter = 'blur(26px)';   // Safari can only blur shadows, so there each fold is drawn out of sight and its shadow lands here
    for (let i = 0; i < 15; i++) { const y = H * (i / 13) - 80, d = 90 + r() * 130; g.beginPath(); g.moveTo(-80 - far, y + r() * 120); g.bezierCurveTo(W * .3 - far, y - d, W * .55 - far, y + d * 1.6, W + 80 - far, y - d * .3); g.strokeStyle = i % 2 ? 'rgba(255,247,246,.75)' : 'rgba(226,138,158,.34)'; if (far) { g.shadowColor = g.strokeStyle; g.strokeStyle = '#000'; g.shadowBlur = 52; g.shadowOffsetX = far; } g.lineWidth = 26 + r() * 46; g.stroke(); }
    g.filter = 'none'; g.shadowColor = 'transparent'; g.shadowOffsetX = 0;
  }
  function glow(g, W, H, n) {
    const r = seeded(5); for (let i = 0; i < n; i++) { const x = r() * W, y = r() * H, s = 8 + r() * 34; g.fillStyle = stops(g.createRadialGradient(x, y, 0, x, y, s), [0, 'rgba(255,240,214,.8)'], [.35, 'rgba(255,226,196,.36)'], [1, 'rgba(255,220,200,0)']); g.fillRect(x - s, y - s, s * 2, s * 2); }
  }
  const flowers = (g, W, H) => [[.03, .93, .27, .5, 3], [.97, .1, .24, 3.6, 8], [.985, .92, .3, -.55, 21], [.17, 1.02, .17, -.1, 13], [.83, -.01, .16, 2.6, 17], [.01, .2, .15, 1.7, 29], [.5, 1.04, .15, .2, 33]].forEach(([x, y, s, a, k]) => lily(g, W * x, H * y, H * s * 1.25, a, k));
  const made = {};
  async function picture(name) {                        // the three built-in looks
    if (made[name]) return made[name];
    const W = 1920, H = 1200, c = canvas(W, H), g = c.getContext('2d'), swirl = name !== 'princess' && await load(IMG.swirl);
    if (name !== 'artsy') satin(g, W, H);
    if (swirl) { const s = W * 1.02; if (name === 'blend') g.globalAlpha = .4; g.drawImage(swirl, (W - s) / 2, (H - s) / 2, s, s); g.globalAlpha = 1; }
    if (name !== 'artsy') { glow(g, W, H, name === 'blend' ? 40 : 46); flowers(g, W, H); }
    return made[name] = c.toDataURL('image/jpeg', .88);
  }
  // Hue and strength of a picture: colours vote for their hue, vivid ones louder.
  async function theme(src) {
    const im = await load(src), c = canvas(48, 48), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, 48, 48);
    const d = g.getImageData(0, 0, 48, 48).data, bins = times(36, () => [0, 0, 0]), lin = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
    let sum = 0, lum = 0;
    for (let i = 0; i < d.length; i += 4) {
      const R = lin(d[i]), G = lin(d[i + 1]), B = lin(d[i + 2]), l = Math.cbrt(.4122 * R + .5363 * G + .0515 * B), m = Math.cbrt(.2119 * R + .6807 * G + .1074 * B), s = Math.cbrt(.0883 * R + .2817 * G + .63 * B);
      const a = 1.978 * l - 2.4286 * m + .4506 * s, b = .0259 * l + .7828 * m - .8087 * s, C = Math.hypot(a, b), k = bins[Math.floor(((Math.atan2(b, a) * 180 / Math.PI + 360) % 360) / 10)];
      lum += .2105 * l + .7936 * m - .0041 * s; k[0] += C; k[1] += a; k[2] += b; sum += C;
    }
    const score = i => bins[(i + 35) % 36][0] + bins[i][0] * 1.4 + bins[(i + 1) % 36][0]; let best = 0; for (let i = 1; i < 36; i++) if (score(i) > score(best)) best = i;
    let a = 0, b = 0; for (const j of [-1, 0, 1]) { a += bins[(best + j + 36) % 36][1]; b += bins[(best + j + 36) % 36][2]; }
    let h = (Math.atan2(b, a) * 180 / Math.PI + 360) % 360; const mean = sum / 2304;
    if (h > 325 || h < 3) h = 3;                        // fuchsia and magenta settle back to baby pink
    const dark = lum / 2304 < .68;
    return { h, dark, k: mean < .012 ? .18 : clamp(.5 + mean * 7, .55, 1.1) };
  }
  async function shrink(file, max, q) {                 // a picked photo, turned upright and made small enough to keep
    const u = URL.createObjectURL(file);
    try { const im = await load(u), s = Math.min(1, max / Math.max(im.width, im.height)), w = im.width * s | 0, h = im.height * s | 0, c = canvas(w, h), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(im, 0, 0, w, h); return c.toDataURL('image/jpeg', q); }
    finally { URL.revokeObjectURL(u); }
  }

  const still = () => document.body.classList.contains('calmed');   // the Animations switch in Look decides, not the system setting
  let busy = 0;
  function fireworks(words) {
    if (busy) return; busy = 1;
    const box = document.getElementById('fw'), c = box.querySelector('canvas'), g = c.getContext('2d'); c.width = innerWidth; c.height = innerHeight;
    box.querySelector('h2').textContent = words; box.classList.add('on'); document.body.classList.add('party');
    const end = () => { box.classList.remove('on'); document.body.classList.remove('party'); setTimeout(() => { P = []; g.clearRect(0, 0, c.width, c.height); busy = 0; }, 500); };
    if (still()) return void setTimeout(end, 2200);
    const W = c.width, H = c.height, hues = [350, 2, 12, 335, 28, 42], shells = times(11, i => ({ t: i * 21 + Math.random() * 10, x: W * (.12 + Math.random() * .76), y: H * (.14 + Math.random() * .36), hue: hues[i % 6], heart: i % 4 === 3 }));
    let P = [], f = 0, t0 = 0, over = false;
    const boom = s => { for (let i = 0; i < 95; i++) { const a = i / 95 * 6.283, v = 2.2 + Math.random() * 4.6; let x = Math.cos(a) * v, y = Math.sin(a) * v;
      if (s.heart) { x = 16 * Math.sin(a) ** 3 * .34; y = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * .34; }
      P.push({ x: s.x, y: s.y, vx: x, vy: y, l: 1, d: .011 + Math.random() * .009, h: s.hue + Math.random() * 14 - 7, w: Math.random() < .22 }); } };
    const step = now => {
      t0 ||= now; const goal = Math.floor((now - t0) / 16.7), n = Math.min(8, goal - f); f = goal;   // keeps real time on a slow computer
      if (n < 1) return requestAnimationFrame(step);
      g.globalCompositeOperation = 'destination-out'; g.fillStyle = 'rgba(0,0,0,.17)'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'lighter';
      for (const s of shells) { const k = f - s.t; if (k > 0 && k < 34) { const e = 1 - (1 - k / 34) ** 2; g.fillStyle = '#ffe6cf'; dot(g, s.x, H - (H - s.y) * e, 2.4); } else if (k >= 34 && !s.done) { s.done = 1; boom(s); } }
      P = P.filter(p => (p.l -= p.d * n) > 0);
      for (const p of P) { for (let q = 0; q < n; q++) { p.vx *= .972; p.vy = p.vy * .972 + .045; p.x += p.vx; p.y += p.vy; } g.fillStyle = p.w ? `hsla(40,100%,88%,${p.l})` : `hsla(${p.h},92%,${68 + p.l * 14}%,${p.l})`; dot(g, p.x, p.y, 1.1 + p.l * 1.9); }
      if (f > 285 && !over) { over = true; end(); } if (f < 315) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  function sparkle(x, y) {                              // a pinch of light where something was ticked
    if (still()) return;
    for (let i = 0; i < 12; i++) { const s = make('span'), a = i / 12 * 6.283, r = 24 + Math.random() * 26, z = 4 + Math.random() * 5;
      s.style.cssText = `position:fixed;z-index:55;pointer-events:none;left:${x - z / 2}px;top:${y - z / 2}px;width:${z}px;height:${z}px;border-radius:9px;background:${i % 3 ? 'var(--deep)' : 'oklch(.93 .1 75)'};box-shadow:0 0 8px oklch(.9 .1 60)`;
      document.body.append(s); s.animate([{ transform: 'scale(1)' }, { transform: `translate(${Math.cos(a) * r}px,${Math.sin(a) * r + 9}px) scale(0)` }], { duration: 480 + Math.random() * 260, easing: 'cubic-bezier(.1,.7,.3,1)' }).onfinish = () => s.remove(); }
  }
  // What blur(16px) saturate(1.35) does, worked out here on a quarter-size picture because Safari's canvas has no filters. Past its edge the picture is mirrored, as in a real blur.
  function soften(g, w, h) {
    const bell = times(25, i => Math.exp(-((i - 12) ** 2) / 32)), sum = bell.reduce((a, b) => a + b), im = g.getImageData(0, 0, w, h), d = im.data; let p = d;
    for (const [n, step, rows, next] of [[w, 4, h, w * 4], [h, w * 4, w, 4]]) {
      const q = new Float32Array(d.length), at = times(n + 24, i => clamp(i < 12 ? 11 - i : i < n + 12 ? i - 12 : 2 * n + 11 - i, 0, n - 1) * step);
      for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) { let v = 0; for (let k = 0; k < 25; k++) v += bell[k] * p[j * next + at[i + k] + c]; q[j * next + i * step + c] = v / sum; }
      p = q;
    }
    for (let i = 0; i < d.length; i += 4) { const grey = .213 * p[i] + .715 * p[i + 1] + .072 * p[i + 2]; for (let c = 0; c < 3; c++) d[i + c] = grey + (p[i + c] - grey) * 1.35; }
    g.putImageData(im, 0, 0);
  }
  // Frosted glass at rest. Blurring what is behind every widget again for each step the bear takes is most of the planner's work, so once
  // nothing moves each widget gets a small picture of its blur, and the real blur comes back before anything is drawn moving. If anything here is missing, the real one stays.
  function frost(board, bg, scroll) {
    const sheet = new CSSStyleSheet(), S = .25; document.adoptedStyleSheets.push(sheet);
    let timer = 0, turn = 0, wall, on = false;
    const live = () => { turn++; if (on) sheet.replaceSync(''); on = false; clearTimeout(timer); timer = setTimeout(rest, 350); };
    async function rest() {
      const id = ++turn, src = bg.style.backgroundImage.slice(5, -2), root = document.documentElement;
      if ([root, bg, board].some(e => e.getAnimations({ subtree: e !== root }).some(a => a.playState === 'running' && a.effect.target.matches(':root,.in,#bg i')))) { timer = setTimeout(rest, 350); return; }   // a picture or its colours are still changing, or a widget is landing
      if (!src || document.body.classList.contains('arranging') || scroll.scrollHeight > scroll.clientHeight + 1) return;   // widgets that scroll over the picture keep the real blur
      const W = innerWidth, H = innerHeight, key = src + W + 'x' + H;
      if (wall?.key !== key) { const im = await load(src), k = Math.max(W / im.width, H / im.height), c = canvas(Math.round(W * S), Math.round(H * S)), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.scale(c.width / W, c.height / H); g.drawImage(im, (W - im.width * k) / 2, (H - im.height * k) / 2, im.width * k, im.height * k); wall = { key, c }; }
      if (id !== turn) return;
      const ready = [], boxes = [...board.children].map(el => ({ el, r: el.getBoundingClientRect() })), css = boxes.map(({ el, r }, i) => {
        const w = Math.ceil(r.width * S), h = Math.ceil(r.height * S), a = canvas(w, h), g = a.getContext('2d', { willReadFrequently: true }), kx = w / r.width, ky = h / r.height; g.setTransform(kx, 0, 0, ky, -r.left * kx, -r.top * ky); g.drawImage(wall.c, 0, 0, W, H);
        g.shadowColor = getComputedStyle(el.querySelector('.glass')).boxShadow.match(/^\w+\(.*?\)/)[0]; g.shadowBlur = 28 * S; g.shadowOffsetX = 9e3 * kx; g.shadowOffsetY = 12 * ky;
        for (const { r: q } of boxes.slice(0, i)) { g.beginPath(); g.roundRect(q.left + 8 - 9e3, q.top + 8, q.width - 16, q.height - 16, 12); g.fill(); }   // the shadows of the widgets painted before this one
        soften(g, w, h); const url = a.toDataURL(); ready.push(load(url).then(im => im.decode())); return `[data-w=${el.dataset.w}]>.in::before{content:"";position:absolute;inset:0;border-radius:20px;background:url(${url}) 0 0/100% 100%;`;
      });
      sheet.replaceSync(css.map(s => s + 'visibility:hidden}').join('')); on = true;   // hidden first, so the pictures are ready to draw when the blur goes
      await Promise.all(ready); requestAnimationFrame(() => requestAnimationFrame(() => { if (id === turn) sheet.replaceSync(css.join('}') + '}.in>.glass{-webkit-backdrop-filter:none;backdrop-filter:none;will-change:backdrop-filter}'); }));
    }
    const eye = new MutationObserver(live), watch = () => { eye.disconnect(); eye.observe(board, { childList: true }); eye.observe(bg, { attributes: true, subtree: true }); for (const el of board.children) eye.observe(el, { attributes: true, attributeFilter: ['class', 'style'] }); };
    new MutationObserver(watch).observe(board, { childList: true }); watch(); addEventListener('resize', live); let arranging = false;
    new MutationObserver(() => { const now = document.body.classList.contains('arranging'); if (now !== arranging) { arranging = now; live(); } }).observe(document.body, { attributes: true, attributeFilter: ['class'] }); live();
  }
  addEventListener('DOMContentLoaded', () => frost(...['board', 'bg', 'scroll'].map(id => document.getElementById(id))));
  return { picture, theme, shrink, fireworks, sparkle, still };
})();
