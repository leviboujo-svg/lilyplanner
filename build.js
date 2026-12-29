// Builds the Mac or Windows app from the one copy of the planner:  node build.js [app | start]
//   app only prepares app/planner. start also opens the built app, on test data in out/data instead of real plans.
const fs = require('fs'), path = require('path'), { execFileSync, spawn } = require('child_process');
process.chdir(__dirname);
const V = require('./package.json').version, what = process.argv[2], mac = process.platform === 'darwin', P = 'app/planner', files = 'node_modules/@fontsource';
const FONTS = [['Pinyon Script', '400', '/pinyon-script/files/pinyon-script-latin-400-normal.woff2'], ['Anton', '400', '/anton/files/anton-latin-400-normal.woff2'], ['Figtree', '300 900', '-variable/figtree/files/figtree-latin-wght-normal.woff2'], ['Figtree', '300 900', '-variable/figtree/files/figtree-latin-ext-wght-normal.woff2', ';unicode-range:U+0100-02BA,U+1E00-1E9F,U+20A0-20AB']];

fs.rmSync('app', { recursive: true, force: true }); fs.cpSync('planner', P, { recursive: true }); fs.mkdirSync(P + '/fonts');
const css = FONTS.map(([name, weight, from, range = '']) => { const f = path.basename(from); fs.copyFileSync(files + from, `${P}/fonts/${f}`); return `@font-face{font-family:"${name}";font-weight:${weight};src:url(fonts/${f}) format("woff2")${range}}`; }).join('\n');
const html = fs.readFileSync(P + '/index.html', 'utf8').split(/<link rel="stylesheet" href="https:\/\/fonts[^>]+>/);
if (html.length !== 2) throw new Error('Expected one link to the web fonts in index.html');
fs.writeFileSync(P + '/index.html', html.join(`<meta http-equiv="Content-Security-Policy" content="default-src 'self';script-src 'self';style-src 'self' 'unsafe-inline';img-src 'self' data: blob:;font-src 'self';connect-src 'self'">\n<style>${css}</style>`));

if (what !== 'app') {
  const run = (cmd, ...args) => execFileSync(cmd, args, { stdio: 'inherit' });
  if (mac) run('bash', 'shell/mac/build.sh', V); else run('powershell', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', 'shell/win/build.ps1', V);
  if (what === 'start') spawn(mac ? 'out/mac/Lily Planner.app/Contents/MacOS/Lily Planner' : 'out/win/Lily Planner.exe', { detached: true, stdio: 'ignore', env: { ...process.env, LILY_DATA: process.env.LILY_DATA || path.resolve('out/data') } }).unref();
}
