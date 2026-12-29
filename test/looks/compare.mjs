// Puts two sets of pictures side by side with the differences in red:  node test/looks/compare.mjs <folder A> <folder B> <output folder>
// Needs `npm i --no-save pixelmatch pngjs`. A higher number is only a reason to look; text always differs a little between browsers.
// EXACT=1 counts every changed pixel and shows the biggest change out of 255; two runs of the same page differ by 1 or 2 here and there.
import fs from 'node:fs'; import path from 'node:path'; import match from 'pixelmatch'; import { PNG } from 'pngjs';
const [a, b, out] = process.argv.slice(2), read = f => PNG.sync.read(fs.readFileSync(f)), rows = [], exact = process.env.EXACT; fs.mkdirSync(out, { recursive: true });
for (const f of fs.readdirSync(a).filter(f => f.endsWith('.png'))) {
  if (!fs.existsSync(path.join(b, f))) { rows.push([Infinity, f, 'missing']); continue; }
  const A = read(path.join(a, f)), B = read(path.join(b, f)); if (A.width !== B.width || A.height !== B.height) { rows.push([Infinity, f, `${A.width}x${A.height} and ${B.width}x${B.height}`]); continue; }
  const D = new PNG({ width: A.width, height: A.height }), n = match(A.data, B.data, D.data, A.width, A.height, { threshold: exact ? 0 : .1, includeAA: !!exact }); let most = 0; if (exact) A.data.forEach((v, i) => { most = Math.max(most, Math.abs(v - B.data[i])); });
  rows.push([n, f, (n / A.width / A.height * 100).toFixed(2) + '%' + (exact ? ` by up to ${most}` : '')]); if (!n) continue;
  const all = new PNG({ width: A.width * 3, height: A.height }); [A, B, D].forEach((p, i) => PNG.bitblt(p, all, 0, 0, A.width, A.height, A.width * i, 0)); fs.writeFileSync(path.join(out, f), PNG.sync.write(all));
}
rows.sort((p, q) => q[0] - p[0]); console.log(rows.filter(r => r[0]).map(r => `${r[2]}\t${r[0]}\t${r[1]}`).join('\n')); console.log(rows.filter(r => !r[0]).length, 'of', rows.length, 'identical');
