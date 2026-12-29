// Builds the Windows and Mac apps from one copy of the planner, so the two are always the same version.
//   npm install, then: node build.js [app | win | mac | all]
//   app only prepares ./app, which `npm start` opens. The Mac app needs Mac or Linux, so on Windows the default is win.
const fs = require('fs'), path = require('path');
const V = require('./package.json').version, SRC = process.env.PLANNER || path.join(__dirname, 'planner'), APP = path.join(__dirname, 'app'), OUT = path.join(__dirname, 'out');
const swap = (t, a, b) => { if (t.split(a).length !== 2) throw new Error('Expected this once: ' + a); return t.replace(a, () => b); };
const WHAT = process.argv[2] || (process.platform === 'win32' ? 'win' : 'all');
(async () => {
  const { packager } = await import('@electron/packager');
  fs.rmSync(APP, { recursive: true, force: true }); fs.cpSync(path.join(__dirname, 'shell'), APP, { recursive: true }); fs.cpSync(SRC, path.join(APP, 'planner'), { recursive: true }); fs.copyFileSync(path.join(__dirname, 'icon/icon.png'), path.join(APP, 'icon.png'));
  const P = path.join(APP, 'planner'), F = path.join(P, 'fonts'); fs.mkdirSync(F);
  const fonts = [['Pinyon Script', '400', '@fontsource/pinyon-script/files/pinyon-script-latin-400-normal.woff2'], ['Anton', '400', '@fontsource/anton/files/anton-latin-400-normal.woff2'], ['Figtree', '300 900', '@fontsource-variable/figtree/files/figtree-latin-wght-normal.woff2'], ['Figtree', '300 900', '@fontsource-variable/figtree/files/figtree-latin-ext-wght-normal.woff2', 'U+0100-02BA,U+1E00-1E9F,U+20A0-20AB']];
  const css = fonts.map(([n, w, f, r]) => { fs.copyFileSync(path.join(__dirname, 'node_modules', f), path.join(F, path.basename(f))); return `@font-face{font-family:"${n}";font-weight:${w};src:url(fonts/${path.basename(f)}) format("woff2")${r ? `;unicode-range:${r}` : ''}}`; }).join('\n');
  let h = fs.readFileSync(path.join(P, 'index.html'), 'utf8'); const link = h.match(/<link rel="stylesheet" href="https:\/\/fonts[^>]+>/)[0];
  h = swap(h, link, `<meta http-equiv="Content-Security-Policy" content="default-src 'self';script-src 'self';style-src 'self' 'unsafe-inline';img-src 'self' data: blob:;font-src 'self';connect-src 'self'">\n<style>${css}\n#top{-webkit-app-region:drag}#top>*{-webkit-app-region:no-drag}#top h1{-webkit-app-region:drag}</style>`); fs.writeFileSync(path.join(P, 'index.html'), h);
  fs.writeFileSync(path.join(APP, 'package.json'), JSON.stringify({ name: 'lily-planner', productName: 'Lily Planner', version: V, main: 'main.js', author: 'Lily Planner' }));
  if (WHAT === 'app') return; fs.mkdirSync(OUT, { recursive: true });
  const base = { dir: APP, out: OUT, name: 'Lily Planner', appVersion: V, buildVersion: V, electronVersion: require('electron/package.json').version, asar: true, overwrite: true, prune: false, quiet: true, appCopyright: 'Lily Planner' };
  const all = [['win32', 'x64', { icon: path.join(__dirname, 'icon/app.ico'), win32metadata: { CompanyName: 'Lily Planner', FileDescription: 'Lily Planner', ProductName: 'Lily Planner' } }], ['darwin', 'arm64', { icon: path.join(__dirname, 'icon/app.icns'), appBundleId: 'com.lilyplanner.app', appCategoryType: 'public.app-category.productivity' }], ...(process.env.LINUX ? [['linux', 'x64', {}]] : [])];
  for (const [platform, arch, more] of all.filter(([p]) => WHAT === 'all' || p === { win: 'win32', mac: 'darwin' }[WHAT])) console.log(await packager({ ...base, platform, arch, ...more }));
})().catch(e => { console.error(e); process.exit(1); });
