// What a person does in the planner, one scene per area. Each scene gets a fresh page; `snap` records what is seen, built and saved.
import { plans, oldSaves, ics, questions } from './fixture.mjs';
const png = async p => Buffer.from(await p.page.evaluate(() => { const c = document.createElement('canvas'); c.width = 1200; c.height = 700; const g = c.getContext('2d'), f = g.createLinearGradient(0, 0, 1200, 700); f.addColorStop(0, '#2b6cb0'); f.addColorStop(1, '#68d391'); g.fillStyle = f; g.fillRect(0, 0, 1200, 700); g.fillStyle = '#fff'; g.fillRect(100, 100, 300, 200); return c.toDataURL('image/png').split(',')[1]; }), 'base64');
const tabs = ['today', 'study', 'month', 'goals'];

export const scenes = {
  async tabs(p) {
    await p.open(plans); await p.snap('start');
    for (const [w, h] of [[1204, 650], [1500, 900], [800, 620], [420, 560]]) { await p.page.setViewportSize({ width: w, height: h }); await p.page.evaluate(() => new Promise(ok => lab.real.raf(() => lab.real.raf(ok))));   // the page notices its new size on the next real frame
      for (const t of tabs) { await p.tap(`[data-tab=${t}]`); await p.run(900); await p.snap(`${t} ${w}`); } }
    await p.snap('saved', { saved: true });
  },
  async sharp(p) { await p.open({ ...plans, look: { ...plans.look, bear: false } }); for (const t of tabs) { await p.tap(`[data-tab=${t}]`); await p.run(900); await p.snap(`${t} on a sharp screen`); } },
  async fresh(p) { await p.open(null, { now: '2026-12-28T21:30:00' }); for (const t of tabs) { await p.tap(`[data-tab=${t}]`); await p.run(900); await p.snap(t); } await p.snap('saved', { saved: true }); },
  async calm(p) {                                          // the Animations switch is off
    await p.open({ ...plans, look: { ...plans.look, motion: false } }); for (const t of tabs) { await p.tap(`[data-tab=${t}]`); await p.run(300); await p.snap(t); }
    await p.tap('[data-tab=today]'); await p.tap('[data-act=task][data-id=t3]'); await p.tap('[data-act=habit][data-id=h2]'); await p.run(100); await p.snap('ticked');
    await p.drag('[data-w=gym] .pin', 60, 120); await p.snap('moved'); await p.poke(); await p.run(500); await p.snap('poked');
    await p.tap('[data-tab=study]'); await p.tap('[data-act=sstart]'); await p.run(61000); await p.snap('studying'); await p.run(60 * 60000); await p.snap('an hour'); await p.tap('[data-act=sfinish]'); await p.tap('[data-act=sfinish]'); await p.run(50); await p.snap('recap');
    await p.tap('[data-act=rclose]'); await p.tap('#lookb'); await p.tap('[data-act=party]'); await p.run(1000); await p.snap('party'); await p.run(3000); await p.snap('party over', { saved: true });
  },

  async today(p) {
    await p.open(plans); const task = id => `[data-act=task][data-id=${id}]`;
    await p.tap(task('t3')); await p.run(120); await p.snap('one ticked'); await p.run(700); await p.snap('ring filled', { saved: true });
    await p.tap(task('t3')); await p.run(1000); await p.type('#f-task', 'Call "Nana" & co'); await p.key('Enter'); await p.run(50); await p.snap('added');
    for (const n of ['5', '6', '7']) { await p.type('#f-task', 'Task ' + n); await p.key('Enter'); } await p.run(1000); await p.snap('full list');
    await p.type('#f-task', '   '); await p.key('Enter'); await p.tap('[data-act=deltask][data-id=t3]'); await p.tap('[data-act=carry]'); await p.run(800); await p.snap('carried', { saved: true });
    for (const [x, n] of [['replan', 'planned'], ['tomorrow', 'left for tomorrow']]) { await p.tap(`[data-act=${x}]`); await p.run(100); await p.snap(n, { saved: true }); }
    await p.tap('[data-act=more][data-k=plan]'); await p.snap('plan form'); await p.type('#f-bn', 'Coffee'); await p.fill('#f-bt', '15:30'); await p.key('Enter'); await p.run(300); await p.snap('block added'); await p.tap('[data-act=delblock][data-id=b2]');
    for (const v of ['low', 'great', 'ok']) { await p.tap(`[data-act=energy][data-v=${v}]`); await p.snap('energy ' + v); }
    for (const i of [1, 2, 3]) await p.tap(`[data-act=set][data-id=drag${i}]`); await p.run(100); await p.snap('workout done'); await p.tap('[data-act=set][data-id=drag1]');
    await p.tap('[data-act=more][data-k=count]'); await p.type('#f-dn', 'Trip'); await p.fill('#f-dd', '2027-05-05'); await p.submit('date'); await p.tap('[data-act=deldate][data-id=d2]'); await p.snap('dates');
    await p.type('#f-tv', 'nope'); await p.key('Enter'); await p.run(50); await p.snap('bad result'); for (const [k, v] of [['lift', '3:20'], ['shuttle', '6:01'], ['rush', '55'], ['drag', '21']]) { await p.fill('#f-tk', k); await p.type('#f-tv', v); await p.key('Enter'); await p.run(50); await p.snap('test ' + k); await p.run(8000); }
    await p.tap('[data-act=undotest][data-id=lift]'); await p.snap('undone', { saved: true });
    for (const n of [-1, -1, -1, 1]) { await p.tap(`[data-act=day][data-n="${n}"]`); await p.run(950); await p.snap('day ' + n); } await p.tap(task('t4')).catch(() => { }); await p.run(950); await p.snap('fixed the past', { saved: true }); await p.tap('[data-act=now]'); await p.run(950);
    for (const n of [-1, 1, 1]) { await p.tap(`[data-act=sweek][data-n="${n}"]`); await p.snap('week ' + n); } await p.tap('[data-act=sday][data-d="2027-03-15"]').catch(() => { }); await p.run(950); await p.snap('sday');
    await p.tap('[data-act=now]').catch(() => { }); await p.tap('[data-act=deltask]'); await p.snap('end', { saved: true });
  },
  async habits(p) {
    await p.open(plans); await p.tap('[data-act=habit][data-id=h2]'); await p.run(400); await p.snap('one'); await p.tap('[data-act=habit][data-id=h1]'); await p.tap('[data-act=habit][data-id=h1]'); await p.tap('[data-act=habit][data-id=h3]'); await p.run(300); await p.snap('every one');
    await p.tap('[data-act=smonth][data-n="-1"]'); await p.snap('February'); await p.tap('[data-act=hedit]'); await p.snap('editing February'); await p.tap('[data-act=smonth][data-n="1"]'); await p.tap('[data-act=hday][data-d="2027-03-15"][data-id=h2]'); await p.tap('[data-act=hday][data-d="2027-03-14"][data-id=h1]'); await p.tap('[data-act=hday][data-d="2027-03-03"][data-id=h1]'); await p.run(100); await p.snap('edited', { saved: true });
    await p.type('#f-h-h1', ' and tea'); await p.key('Tab'); await p.fill('#f-h-h2', ' '); await p.key('Tab'); await p.snap('renamed', { saved: true }); await p.tap('[data-act=delsmall][data-id=h3]'); await p.tap('[data-act=hedit]'); await p.snap('fewer');
    await p.tap('#plus'); await p.snap('form'); await p.type('#f-small', 'Read'); await p.key('Enter'); await p.run(100); await p.snap('added'); await p.tap('#plus'); await p.tap('.hab [data-act=hadd]'); for (let i = 0; i < 9; i++) { await p.tap('#plus'); await p.type('#f-small', 'Habit ' + i); await p.key('Enter'); } await p.snap('twelve', { saved: true });
    for (let i = 0; i < 12; i++) { if (!i) await p.tap('[data-act=hedit]'); await p.tap('[data-act=delsmall]'); } await p.tap('[data-act=hedit]'); await p.run(900); await p.snap('none', { saved: true });
  },
  async done(p) {                                          // everything ticked: fireworks, bear and badge
    await p.open({ ...plans, tasks: plans.tasks.slice(0, 3) }); for (const x of ['habit][data-id=h2', 'habit][data-id=h3', 'task][data-id=t1', 'task][data-id=t3']) { await p.tap(`[data-act=${x}]`); await p.run(30); } await p.snap('just now');
    for (const t of [420, 300, 600, 900, 1500, 2000, 1500]) { await p.run(t); await p.snap('after ' + t); } await p.tap('[data-act=task][data-id=t3]'); await p.run(1000); await p.snap('undone', { saved: true });
  },
  async coach(p) {
    await p.open(plans); for (const i of [0, 1, 2]) { await p.tap(`[data-act=ask] >> nth=${i}`); await p.snap('button ' + i); } await p.tap('[data-act=cdo]'); await p.snap('made lighter');
    for (const q of ['plan my day', 'i am overwhelmed', 'my goals', 'when is my history essay due', 'my chest hurts', 'move it all to tomorrow', '<b>hi</b>']) { await p.type('#f-ask', q); await p.key('Enter'); await p.snap(q); if (await p.page.$('[data-act=cdo]')) { await p.tap('[data-act=cdo]'); await p.run(900); await p.snap(q + ', pressed', { saved: true }); } }
    await p.type('#f-ask', 'study tips'); await p.key('Enter'); await p.tap('[data-act=cdo]'); await p.run(900); await p.snap('went to Study');
  },
  async answers(p) {
    await p.open(plans); const go = (name, before = '') => p.value(name, ([qs, before]) => { eval(before); return qs.map(q => [q, Coach.reply(q)]); }, [questions, before]);
    await go('today'); await go('again, different wording'); await go('another day', 'cur = shift(cur, 1)'); await go('rest day', 'cur = "2027-03-21"'); await go('low energy', 'cur = today(); S.energy[cur] = "low"'); await go('great energy', 'S.energy[cur] = "great"; S.study.days[cur] = 4000');
    await go('nothing planned', 'S = start(); S.dates = []; S.routine = []; S.goals = []; S.small = []'); await go('fresh', 'S = start(); S.score = { "2027-03-16": { d: 1, n: 1 } }; S.ticks[today()] = { s1: 1, s2: 1, s4: 1 }'); await go('mid event', 'S.routine.push({ id: "k", d: 3, n: "Class", t: 610, m: 60 }); S.tasks.push({ id: "w", n: "Fix the watches", d: today(), done: false })'); await go('soon', 'S.routine.pop(); S.routine.push({ id: "k", d: 3, n: "Class", t: 640, m: 60 }); S.tests.lift.push({ d: "", v: 200 }); S.tests.rush.push({ d: "", v: 50 }); S.tests.drag.push({ d: "", v: 22 }); S.tests.shuttle.push({ d: "", v: 300 })');
  },

  async month(p) {
    await p.open({ ...plans, tab: 'month' }); for (const n of [1, 1, -1]) { await p.tap(`[data-act=cal][data-n="${n}"]`); await p.snap('month ' + n); } await p.tap('[data-act=cal][data-n="-1"]'); await p.tap('[data-act=week][data-d="2027-03-17"]'); await p.snap('week'); await p.tap('[data-act=cal][data-n="1"]'); await p.snap('next week'); await p.tap('[data-act=mback]'); await p.snap('back');
    await p.type('#f-sn', 'Chem project'); await p.fill('#f-sk', 'project'); await p.fill('#f-sd', '2027-03-29'); await p.submit('school'); await p.run(50); await p.snap('split up', { saved: true }); for (const [k, d] of [['homework', '2027-03-17'], ['exam', '2027-03-20'], ['essay', '2027-04-20']]) { await p.type('#f-sn', 'My ' + k); await p.fill('#f-sk', k); await p.fill('#f-sd', d); await p.submit('school'); }
    await p.tap('[data-act=more][data-w=school]'); await p.tap('[data-w=school] [data-act=task]'); await p.run(500); await p.snap('opened'); await p.tap('[data-act=delschool][data-id=x2]'); await p.snap('removed', { saved: true });
    await p.tap('[data-act=more][data-k=routine]'); await p.type('#f-rn', 'Choir'); await p.fill('#f-rd', '6'); await p.fill('#f-rt', '09:15'); await p.submit('routine'); await p.tap('[data-act=delroutine][data-id=r1]'); await p.fill('[data-ch=rtime][data-id=r2]', '14:45'); await p.fill('[data-ch=split][data-id="1"]', 'walk'); await p.snap('week changed', { saved: true });
    await p.file('[data-ch=ics]', 'c.ics', 'text/calendar', ics); await p.snap('imported', { saved: true }); await p.file('[data-ch=ics]', 'c.ics', 'text/calendar', ics); await p.file('[data-ch=ics]', 'c.ics', 'text/calendar', 'nothing'); await p.snap('imported twice', { saved: true });
    await p.tap('[data-act=week][data-d="2027-03-17"]'); await p.snap('week with events'); await p.tap('[data-act=open][data-d="2027-03-18"]'); await p.run(1000); await p.snap('opened a day'); await p.tap('[data-tab=month]'); await p.tap('[data-act=clearics]'); await p.snap('cleared', { saved: true });
  },
  async goals(p) {
    await p.open({ ...plans, tab: 'goals' }); await p.tap('[data-act=more][data-k="a:g1"]'); await p.snap('all steps'); await p.tap('[data-act=step][data-id=g10]'); await p.run(500); await p.tap('[data-act=more][data-k="a:g1"]'); await p.snap('fewer'); await p.tap('[data-act=step][data-id=g21]'); await p.run(1200); await p.snap('goal done'); await p.run(7000);
    await p.tap('[data-act=more][data-k="g:g3"]'); await p.snap('step form'); await p.type('#f-st-g3', 'Begin'); await p.key('Enter'); await p.tap('[data-act=delstep][data-id=g12]'); await p.tap('[data-act=delgoal][data-id=g2]'); await p.tap('[data-act=more][data-k=goal]'); await p.type('#f-goal', 'New one'); await p.key('Enter'); await p.snap('goals changed', { saved: true });
    const pic = await png(p); await p.file('[data-ch=vision]', 'a.png', 'image/png', pic); await p.file('[data-ch=vision]', 'b.png', 'image/png', pic); await p.snap('pictures', { saved: true }); await p.file('[data-ch=vision]', 'x.png', 'image/png', 'not a picture'); await p.snap('bad picture'); await p.tap('[data-act=delvis]'); await p.snap('picture gone');
    await p.tap('[data-act=copy]'); await p.snap('copied'); await p.tap('[data-act=savefile]'); await p.snap('saved to a file'); const backup = await p.page.evaluate(() => localStorage.getItem('lily-planner-2027'));
    await p.tap('[data-act=delgoal]'); await p.type('#f-paste', '{"v":2}'); await p.key('Enter'); await p.run(50); await p.snap('not a backup'); await p.fill('#f-paste', backup); await p.submit('paste'); await p.run(900); await p.snap('restored', { saved: true });
    await p.file('[data-ch=restore]', 'b.json', 'application/json', JSON.stringify({ ...oldSaves[0], look: { bg: 'blend' } })); await p.run(900); await p.snap('old backup restored', { saved: true });
  },
  async checkin(p) {
    await p.open({ ...plans, tab: 'goals' }, { now: '2027-07-02T09:00:00' }); await p.submit('check'); await p.run(50); await p.snap('empty'); await p.type('#f-ck-a', 'Lots'); await p.type('#f-ck-c', 'Rest\nand more'); await p.submit('check'); await p.run(50); await p.snap('written', { saved: true });
    const q = await p.again(null, { now: '2027-12-30T09:00:00' }); await q.tap('[data-tab=goals]'); await q.run(900); await q.snap('end of the year');
  },

  async study(p) {
    await p.open({ ...plans, tab: 'study' }); for (const [k, v] of [['goal', 15], ['goal', -15], ['goal', -15], ['breaks', -1], ['len', -5], ['len', -5], ['len', -5]]) await p.tap(`[data-act=sstep][data-k=${k}][data-v="${v}"]`); await p.tap('[data-act=ssound]'); await p.tap('[data-act=ssound]'); await p.snap('set up', { saved: true });
    await p.tap('[data-act=sweekly][data-n="-1"]'); await p.snap('last week'); await p.tap('[data-act=sweekly][data-n="1"]'); await p.tap('[data-act=srecap]'); await p.run(1500); await p.snap('last recap'); await p.key('Escape');
    await p.tap('[data-act=sstart]'); await p.run(40); await p.snap('started'); await p.run(59000); await p.snap('flower about to bloom'); await p.run(41500); await p.snap('bloomed'); await p.real(900); await p.run(1000); await p.snap('plucked'); for (let i = 0; i < 5; i++) { await p.run(3000); await p.real(120); } await p.snap('in the bouquet', { saved: true });
    await p.run(20 * 60000); await p.snap('growing'); await p.tap('[data-act=sbreak]'); await p.run(600); await p.snap('break'); await p.run(120000); await p.snap('later in the break'); await p.tap('[data-tab=today]'); await p.run(200000); await p.snap('break over elsewhere'); await p.tap('[data-tab=study]'); await p.run(600); await p.snap('over'); await p.tap('[data-act=sback]'); await p.run(1000);
    await p.tap('[data-act=sbreak]'); await p.run(1000); await p.tap('[data-act=sback]'); await p.run(1000); await p.snap('no breaks left'); await p.run(110 * 60000); await p.real(400); await p.run(9000); await p.snap('past the goal', { saved: true });
    await p.tap('[data-act=sfinish]'); await p.run(1000); await p.snap('sure?'); await p.run(4000); await p.snap('not sure'); await p.tap('[data-act=sfinish]'); await p.tap('[data-act=sfinish]'); await p.run(20); await p.snap('recap', { saved: true });
    await p.run(7100); await p.snap('turned by itself'); await p.run(1500); await p.snap('page 2'); for (const k of ['ArrowRight', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'ArrowRight']) { await p.key(k); await p.run(700); await p.snap('page by key ' + k); } await p.tap('[data-act=rprev]'); await p.tap('[data-act=rnext]'); await p.run(1500); await p.snap('last page'); await p.tap('[data-act=rnext]'); await p.snap('closed');
  },
  async away(p) {                                          // the computer slept in the middle of a session
    await p.open({ ...plans, tab: 'study' }); await p.tap('[data-act=sstart]'); await p.run(120000); await p.leap(40 * 60000); await p.run(300); await p.snap('away'); await p.tap('[data-act=saway][data-v=yes]'); await p.run(5000); await p.snap('counted', { saved: true }); await p.leap(20 * 60000); await p.run(300); await p.tap('[data-act=saway][data-v=no]'); await p.run(2000); await p.snap('left out', { saved: true });
    const q = await p.again(null, { now: '2027-03-17T12:30:00' }); await q.run(600); await q.snap('opened again later'); await q.tap('[data-act=sfinish]'); await q.tap('[data-act=sfinish]'); await q.run(2000); await q.snap('recap', { saved: true }); await q.tap('[data-act=rclose]'); await q.tap('[data-act=sstart]'); await q.run(5000); await q.tap('[data-act=sfinish]'); await q.tap('[data-act=sfinish]'); await q.run(20); await q.snap('too short', { saved: true });
  },
  async flowers(p) {
    await p.open(plans); await p.value('heads', () => Flowers.STEPS.flat().map(k => [k, [0, .3, .5, .7, 1].map(o => Flowers.head(k, o))])); await p.value('leaf', () => Flowers.leaf());
    await p.value('pictures', async () => { const out = []; for (const k of ['princess', 'artsy', 'blend']) { const u = await Scene.picture(k); out.push([k, Array.from(new Uint8Array(await (await fetch(u)).arrayBuffer())).reduce((a, b) => (a * 31 + b) % 2147483647, 7), await Scene.theme(u)]); } return out; });
  },

  async look(p) {
    await p.open(plans); await p.tap('#lookb'); await p.snap('panel');
    for (const v of ['artsy', 'blend', 'princess']) { await p.tap(`[data-act=bg][data-v=${v}]`); await p.real(150); await p.snap(v); }
    for (const v of ['steady', 'off', 'twinkle']) { await p.tap(`[data-act=lights][data-v=${v}]`); await p.snap('lights ' + v); }
    for (const v of ['40', '70', '92']) { await p.fill('#glass', v); await p.snap('glass ' + v); } await p.fill('#glass', '62');
    await p.file('[data-ch=photo]', 'me.png', 'image/png', await png(p)); await p.real(150); await p.snap('my picture', { saved: true }); await p.file('[data-ch=photo]', 'me.png', 'image/png', 'broken'); await p.snap('bad picture');
    for (const v of ['motion', 'motion', 'bear', 'bear', 'remind', 'remind']) { await p.tap(`[data-act=${v}]`); await p.run(200); await p.snap('switch ' + v, { saved: true }); }
    await p.tap('[data-act=arrange]'); await p.snap('arranging'); await p.key('Escape'); await p.tap('#lookb'); await p.tap('[data-act=layout]'); await p.run(900); await p.snap('reset', { saved: true }); await p.key('Escape'); await p.snap('closed'); await p.tap('#lookb'); await p.tap('[data-act=party]'); await p.run(1200); await p.snap('party');
  },
  async pickers(p) {
    await p.open({ ...plans, tab: 'month' }); await p.press('#f-sd'); await p.snap('date'); await p.tap('#pick [data-p="<"]'); await p.snap('month before'); await p.tap('#pick [data-p=">"]'); await p.tap('#pick [data-p="2027-03-25"]'); await p.snap('picked'); await p.key('F4'); await p.snap('by key'); await p.key('Escape'); await p.snap('closed');
    await p.press('[data-ch=rtime][data-id=r2]'); await p.snap('time'); for (const v of ['h3', 'm45', 'a0', 'h0']) { await p.tap(`#pick [data-p="${v}"]`); await p.snap('time ' + v, { saved: true }); } await p.page.mouse.click(5, 300); await p.snap('clicked away');
    await p.page.focus('[data-ch=rtime][data-id=r3]'); await p.key(' '); await p.key('Tab'); await p.snap('tabbed'); await p.press('#f-sd'); await p.page.setViewportSize({ width: 1100, height: 640 }); await p.snap('resized');
    await p.page.setViewportSize({ width: 430, height: 600 }); await p.run(500); await p.press('#f-sd'); await p.snap('small window'); await p.page.evaluate(() => { document.querySelector('#scroll').scrollTop = 200; }); await p.snap('scrolled away');
    await p.tap('[data-tab=today]'); await p.tap('[data-act=more][data-k=plan]'); await p.press('#f-bt'); await p.tap('#pick [data-p=a1]'); await p.tap('#pick [data-p=h2]'); await p.snap('block time');
  },

  async drag(p) {
    await p.open(plans); await p.press('[data-w=score] .pin', { hold: true }); await p.page.mouse.move(400, 300, { steps: 4 }); await p.run(64); await p.snap('in hand'); await p.page.mouse.up(); await p.run(1500); await p.snap('let go', { saved: true }); await p.tap('#done'); await p.snap('done');
    for (const [w, x, y] of [['tasks', 500, 40], ['small', -300, 200], ['plan', -400, 0], ['gym', 900, 300], ['tests', -900, -600], ['count', 20, 260]]) { await p.drag(`[data-w=${w}] .pin`, x, y); await p.run(1500); await p.snap(`${w} moved`, { saved: true }); }
    for (const [w, e, x, y] of [['tasks', 'e', 160, 0], ['gym', 's', 0, -120], ['small', 'w', -140, 0], ['coach', 'se', -90, 130], ['score', 'se', -900, -900], ['plan', 'e', 900, 0]]) { await p.drag(`[data-w=${w}] .size[data-e=${e}]`, x, y); await p.run(1500); await p.snap(`${w} resized ${e}`, { saved: true }); }
    await p.drag('[data-w=tasks] .pin', 500, 200, { undo: true }); await p.run(1500); await p.snap('undone', { saved: true }); await p.drag('[data-w=tasks] header h2', 260, 90, { quick: true }); await p.run(40); await p.snap('flying'); await p.run(1500); await p.snap('landed');
    for (const [s, k] of [['.pin', 'ArrowRight'], ['.pin', 'ArrowDown'], ['.pin', 'ArrowLeft'], ['.size[data-e=se]', 'ArrowRight'], ['.size[data-e=se]', 'ArrowDown'], ['.size[data-e=se]', 'ArrowUp']]) { await p.page.locator(`[data-w=gym] ${s}`).evaluate(el => el.focus({ preventScroll: true })); await p.key(k); await p.run(1200); } await p.snap('by keys', { saved: true });
    await p.key('Escape'); await p.snap('stopped jiggling'); await p.tap('[data-tab=goals]'); await p.run(900); await p.drag('[data-w=vision] .pin', -700, 0); await p.run(1500); await p.snap('goals moved', { saved: true });
  },
  async stack(p) {                                         // narrow windows, which scroll, and touch
    for (const w of [820, 430]) { const q = await p.again(plans, { size: [w, 620] }); await q.drag('[data-w=small] .pin', -60, 420, { slow: true }); await q.run(1500); await q.snap(`moved ${w}`, { saved: true }); await q.drag('[data-w=tasks] .size[data-e=se]', -120, 90); await q.run(1500); await q.snap(`resized ${w}`, { saved: true }); }
    const q = await p.again(plans); await q.touch('[data-w=gym] .body', 600, [[30, 40], [200, 30]]); await q.run(1500); await q.snap('long press moved it', { saved: true }); await q.tap('#done'); await q.touch('[data-w=gym] .body', 100, [[0, 60]]); await q.snap('a scroll, not a press'); await q.touch('[data-w=gym] .body', 600, []); await q.snap('held and let go');
    await q.tap('#done'); await q.touch('#scroll', 600, []); await q.snap('held an empty spot'); await q.page.evaluate(() => document.querySelector('#top h1').click()); await q.page.evaluate(() => document.querySelector('#bg').click()); await q.page.evaluate(() => document.querySelector('#scroll').click()); await q.snap('tapped away');
  },
  async rooms(p) {                                         // making room, over many random layouts
    await p.open(plans); await p.value('makeRoom', () => { const out = []; for (let k = 0; k < 300; k++) { const cols = [24, 12, 6][k % 3], L = []; for (let i = 0; i < 3 + k % 6; i++) L.push(spot({ id: 'w' + i, w: Math.min(cols, 3 + (Math.random() * 8 | 0)), h: 4 + (Math.random() * 10 | 0) }, L, cols)); const w = L[Math.random() * L.length | 0], n = { ...w, x: Math.random() * (cols - w.w + 1) | 0, y: Math.random() * 20 | 0 }; out.push(makeRoom(L, n, 50, 25, cols, 1 + k % 2, k % 4 > 0)); } return out; });
    await p.value('grids', () => Object.keys(HOME).map(t => [24, 12, 6].map(c => gridOf(t, c)))); await p.value('grids with one missing', () => { S.grid.today[24] = S.grid.today[24].filter(i => i.id !== 'gym'); S.grid.month[6] = S.grid.month[6].slice(2); return [gridOf('today', 24), gridOf('month', 6)]; });
  },

  async logic(p) {
    await p.open(plans); await p.value('mend', L => L.map(mend), oldSaves); await p.value('calendar', t => { S.events = readIcs(t); const out = [S.events]; for (let i = -90; i < 420; i++) { const d = shift(today(), i); out.push([d, fixedOn(d), keyOn(d), workout(d)]); } return out; }, ics);
    await p.value('workouts', () => ['low', 'ok', 'great'].flatMap(e => ['2027-02-01', '2027-03-20', '2027-06-02'].flatMap(d => Object.keys(FOCUS).map(f => { S.split = Array(7).fill(f); S.energy[d] = e; return workout(d); }))));
    await p.value('small things', () => [['3:45', '55', '1.5', '3:75', ' 7 ', 'x', '', '3:', '1:2:3'].map(t => String(secs(t))), [0, 59, 719, 720, 779, 1439, 1440, 1500].map(clock), [0, 65, 1439].map(hhmm), ['lift', 'rush', 'drag'].map(k => showRes(k, 59.7)), Array.from({ length: 30 }, (_, i) => tintOf(i)), tintOf(), [null, { d: 0, n: 0 }, { d: 199, n: 200 }, { d: 1, n: 3 }, { d: 3, n: 3 }].map(pct)]);
    await p.value('scores', () => { const out = []; for (let i = -12; i < 3; i++) { const d = shift(today(), i); out.push([d, scoreOn(d), before(d), tally(d)]); } amend('2027-03-15', 'h1', false); amend('2027-03-15', 't5', null); amend('2027-03-14', 'h1', true); amend('2027-03-08', 'q', true); amend('2027-03-08', 'new', true); amend('2027-03-01', 'h1', true); record(); return [out, S.score]; });
    await p.value('replan', () => [replan(cur).map(t => t.id), S.tasks, replan(shift(cur, 1)).map(t => t.id), S.tasks]);
  },
  async old(p) { for (const [i, s] of oldSaves.entries()) { const q = await p.again(s); await q.run(900); await q.snap('old save ' + i, { saved: true }); } const q = await p.again('{broken'); await q.snap('unreadable save', { saved: true }); },
  async hours(p) {                                         // reminders, the half-minute redraw and midnight
    const s = { ...plans, tasks: [...plans.tasks, { id: 'n1', n: 'Night task', d: '2027-03-17', done: false, t: 1435, m: 45 }] }; await p.open(s, { now: '2027-03-17T20:29:20' }); await p.run(65000); await p.snap('evening'); await p.tap('[data-tab=goals]');
    const q = await p.again(s, { now: '2027-03-17T23:24:10' }); await q.run(70000); await q.snap('late'); await q.run(35 * 60000); await q.snap('after midnight', { saved: true }); const r = await p.again(null, { now: '2027-03-31T23:59:20' }); await r.run(60000); await r.snap('a new month', { saved: true });
    const u = await p.again({ ...s, remind: false }, { now: '2027-03-17T12:55:20' }); await u.run(65000); await u.snap('no reminders');
  },
  async bear(p) { await p.open({ ...plans, look: { ...plans.look, lights: 'off' } }); for (let i = 0; i < 26; i++) { await p.run(1700); await p.snap('strolling ' + i, { shot: i % 3 === 0 }); } await p.poke(); await p.run(700); await p.snap('poked'); await p.lift(); await p.run(400); await p.snap('dropped'); await p.tap('[data-tab=study]'); await p.run(2500); await p.snap('elsewhere'); },

  async web(p) {                                           // the same files as a web page
    for (const kind of ['available', 'installed', 'cancelled', 'fails']) { const q = await p.again(plans, { claude: 'web ' + kind }); await q.snap(kind); await q.tap('#install'); await q.snap(kind + ', pressed'); await q.value('snapshot', () => { document.querySelector('#f-task').value = 'half typed'; return window.hotSnapshot(); }); }
    const q = await p.again(plans, { claude: 'hot data' }); await q.snap('text brought back'); const r = await p.again(plans, { claude: 'none' }); await r.tap('[data-tab=goals]'); await r.tap('[data-act=copy]'); await r.snap('no app at all'); const m = await p.again(plans, { claude: 'mac' }); await m.snap('on a Mac'); await m.page.setViewportSize({ width: 760, height: 620 }); await m.run(300); await m.snap('narrow on a Mac');
    const f = await p.again(plans, { full: true }); await f.tap('[data-act=task][data-id=t3]'); await f.run(20); await f.snap('storage is full');
  }
};
