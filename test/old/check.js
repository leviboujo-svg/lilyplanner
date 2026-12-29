// For shell/mac/test.sh:  node check.js write <folder>   puts a saved old profile there
//                         node check.js compare <answer.json>   checks what the app read after importing it
const fs = require('fs'), { writeProfile, loadFixture, prints } = require('./lib'), [, , what, where] = process.argv, f = loadFixture('edited');
if (what === 'write') writeProfile(where, f.files);
else { const a = JSON.parse(fs.readFileSync(where, 'utf8')), was = JSON.parse(f.plans), now = JSON.parse(a.plans), /* a later day adds its own score */ odd = (Object.keys(now.score).forEach(d => { if (!was.score[d]) delete now.score[d]; }), Object.keys(was)).filter(k => JSON.stringify(was[k]) !== JSON.stringify(now[k])), pics = JSON.stringify(prints(a.pics)) === JSON.stringify(f.pics); console.log(`      ${Object.keys(f.pics).length} pictures ${pics ? 'exact' : 'DIFFERENT'}, plans changed: ${odd.join() || 'nothing'}`); process.exit(odd.length || !pics ? 1 : 0); }
