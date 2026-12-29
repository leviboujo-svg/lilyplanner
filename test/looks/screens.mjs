// Every screen worth looking at. `d` drives a browser (see shoot.mjs); this file knows only the planner.
const J = JSON.stringify;
export default async function screens(d) {
  const { run, shot, hover, press, drag, size, load, wait } = d, act = (k, more = '') => run(`$('[data-act=${k}]${more}').click()`), tab = t => run(`go('${t}')`), WIDE = [1204, 650];
  const focus = async (name, s) => { await run(`(e=>{e.focus();return 1})($(${J(s)}))`); await shot('focus-' + name); await run('document.activeElement.blur()'); };
  const over = async (name, s) => { await hover(s); await shot('hover-' + name); };

  // typing a date. note() keeps the answers in notes.json, which should be the same in every browser
  const dates = async () => {
    const v = n => d.note(n, `[$('#f-sd').value,$('#f-sd').checkValidity(),document.activeElement.id||document.activeElement.textContent,!!$('#pick'),S.school.map(x=>x.n+x.due)]`), keys = async s => { for (const k of s) await press(k); }, blank = async () => { await run(`document.activeElement.blur();$('#f-sd').value='';$('#f-sd').dispatchEvent(new Event('input',{bubbles:true}))`); await d.click('#f-sd'); await press('Escape'); };
    await v('half typed'); await keys(['1', '2', '2', '0', '2']); await v('year 0202'); await keys(['7']); await v('0512 2027'); await shot('date-full');
    await run(`document.activeElement.blur()`); await shot('date-blurred'); await d.click('#f-sd'); await shot('date-again'); await press('Escape'); await keys(['ArrowLeft', 'ArrowLeft', 'ArrowLeft', 'Backspace']); await v('month cleared'); await shot('date-cleared');
    await keys(['ArrowUp', 'ArrowUp', '/', '3', '1']); await v('February 31'); await keys(['ArrowLeft', '9']); await v('February 9, before today'); await run(`document.activeElement.blur()`); await shot('date-early');
    await blank(); await v('emptied'); await run(`$('#f-sn').value='Typed essay'`); await press('Enter'); await v('Enter with no date'); await shot('date-none');
    await blank(); await keys(['4', 'Tab', '5', 'Tab', '2', '0', '2', '7', 'Tab']); await v('tabbed past'); await run(`$('#f-sd').focus()`); await press('Enter'); await v('Enter saves it'); await shot('date-saved');
    await run(`S.school=S.school.filter(x=>x.n!=='Typed essay');S.tasks=S.tasks.filter(t=>!/Typed essay/.test(t.n));commit()`);
  };

  await size(...WIDE); await load('?os=win32'); await shot('today-windows');
  await load('?new'); await run(`S.look.bear=false;lamps()`); await shot('first-run'); for (const t of ['study', 'month', 'goals']) { await tab(t); await shot('first-run-' + t); }
  await load();
  // tabs, at the size every tab must fit and in smaller and larger windows
  for (const [w, h] of [WIDE, [1600, 1000], [800, 620], [420, 560]]) { await size(w, h); for (const t of ['study', 'month', 'goals', 'today']) { await tab(t); await shot(`tab-${t}-${w}`); if (w < 900) { await run(`$('#scroll').scrollTop=600`); await shot(`tab-${t}-${w}-down`); } } }
  await size(...WIDE);

  // states that need a little setting up: one wide column, the week as a list, a long list, a perfect day, a check-in that is due
  await size(600, 700); await shot('tab-today-600'); await tab('month'); await run(`$('.cd:nth-of-type(12)').click()`); await shot('week-600'); await act('mback');
  await size(...WIDE); await tab('today'); await run(`S.tasks.push(...[1,2].map(i=>({id:'z'+i,n:'One more thing that is far too long to fit on a line '+i,d:today(),done:false})));commit()`); await shot('list-long');
  await run(`window.boom=Scene.fireworks;Scene.fireworks=()=>{};window.kept=JSON.stringify([S.tasks,S.ticks,S.score]);S.tasks.forEach(t=>t.done=true);S.small.forEach(g=>(S.ticks[today()]||={})[g.id]=1);[0,1,2,3].forEach(i=>(S.sets[today()]||={})['lift'+i]=true);commit()`); await wait(1000); await shot('perfect-day'); await run(`[S.tasks,S.ticks,S.score]=JSON.parse(kept);S.tasks=S.tasks.filter(t=>t.id[0]!=='z');S.sets={};Scene.fireworks=boom;commit()`);
  await run('smallAt="2027-02-01";all()'); await shot('habits-last-month'); await run('smallAt="2027-03-01";all()'); await run('__later(23*864e5)'); await tab('goals'); await shot('check-in-due'); await run('__later(-23*864e5)'); await tab('today');

  // Look: each picture, see-through setting and light setting
  await run('openLook(true)'); await shot('look');
  await run(`$('#look').scrollTop=999`); await shot('look-end'); await run(`$('#look').scrollTop=0`);
  for (const bg of ['artsy', 'blend']) { await act('bg', `[data-v=${bg}]`); await shot('look-' + bg); }
  await run('openLook(false)'); for (const t of ['study', 'month', 'goals', 'today']) { await tab(t); await shot('blend-' + t); }
  await run(`Pics.put('bg',(()=>{const c=Object.assign(document.createElement('canvas'),{width:900,height:600}),g=c.getContext('2d');g.fillStyle='#2b4a6b';g.fillRect(0,0,900,600);g.fillStyle='#6fa8c9';g.fillRect(300,0,250,600);return c.toDataURL()})()).then(()=>{S.look.bg='photo';return paint()})`); await run('openLook(true)'); await shot('look-photo');
  await run(`S.look.bg='princess';paint()`); for (const g of [40, 92]) { await run(`$('#glass').value=${g};$('#glass').dispatchEvent(new Event('input',{bubbles:true}))`); await shot('look-glass-' + g); }
  await run(`S.look.glass=62;lamps()`); for (const l of ['steady', 'off']) { await act('lights', `[data-v=${l}]`); await shot('look-lights-' + l); } await act('lights', '[data-v=twinkle]');
  await over('look-picture', '#bgs button:nth-child(2)'); await focus('look-switch', '#look .sw'); await focus('look-range', '#glass'); await act('motion'); await shot('look-still'); await act('motion'); await run('openLook(false)');

  // Today: hovering, focus, forms, coach
  for (const [n, s] of [['look-button', '#lookb'], ['tick', '.box'], ['remove', '[data-act=deltask]'], ['button', '[data-act=replan]'], ['quiet', '[data-act=ask]'], ['habit', '.hab'], ['add-habit', '#plus'], ['week-day', '.wkr button'], ['pin', '.pin'], ['corner', '.w[data-w=score]'], ['date', '.soon .row'], ['test', '[data-w=tests] .item'], ['energy', '[data-w=gym] .seg button']]) await over(n, s);
  await hover('#top h1');
  await press('Tab'); for (const [n, s] of [['tab', '#tabs button:nth-of-type(2)'], ['input', '#f-task'], ['tick', '.box'], ['pin', '.pin'], ['corner', '.size[data-e=se]'], ['habit', '.hab'], ['select', '#f-tk']]) await focus(n, s);
  await act('hadd'); await shot('habit-new'); await act('hadd'); await act('hedit'); await shot('habit-edit'); await over('habit-square', 'button.sq:nth-of-type(3)'); await act('hedit');
  for (const k of ['plan', 'count']) await act('more', `[data-k=${k}]`); await run(`$('#f-dd').value='2027-04-02'`); await shot('forms-today'); await hover('#top h1');
  await d.click('#f-dd'); await shot('pick-date'); await over('pick-day', '#pick .mo button:nth-of-type(9)'); await press('Escape');
  await d.click('#f-bt'); await shot('pick-time'); await over('pick-hour', '#pick .hrs button:nth-child(3)'); await press('Escape');
  await d.click('#f-tk'); await shot('select-test'); await over('select-option', await run(`$('#pick.menu')?'#pick.menu button:nth-child(3)':'#f-tk option:nth-child(3)'`)).catch(() => { }); await press('Escape');
  await run(`tell('Start with the smallest one. Five minutes counts, and you can stop after that.',[['Low energy','energy','low'],['Replan','replan']])`); await shot('coach');
  await act('energy', '[data-v=great]'); await act('day', '[data-n="1"]'); await wait(1000); await shot('tomorrow'); await act('now'); await act('task', '[data-id=t2]'); await wait(1000); await shot('ticked'); await act('task', '[data-id=t2]');
  await run(`toast('Backup text copied')`); await shot('toast', { toast: true });
  await run(`S.split[3]='rest';commit()`); await shot('rest-day'); await run(`S.split[3]='lift';commit()`);

  // moving and resizing
  await drag('.w[data-w=gym] .pin', 260, 60, () => shot('drag-held')); await shot('drag-dropped'); await over('drag-corner', '.w[data-w=gym] .size[data-e=se]');
  await drag('.w[data-w=score] .size[data-e=se]', 120, -40, () => shot('resize-held')); await shot('resize-dropped');
  await act('done'); await act('layout').catch(() => { }); await run(`S.grid={};show('today')`);

  // Month and Goals
  await tab('month'); await over('calendar-day', '.cd:nth-of-type(12)'); await over('routine', '[data-w=routine] li'); await act('more', '[data-k="s:x1"]'); await act('more', '[data-k=routine]'); await hover('#top h1'); await shot('forms-month');
  await d.click('#f-sd'); await shot('pick-date-min'); await press('0'); await press('5'); await shot('pick-date-typed'); await press('Escape'); await shot('date-typed'); await dates(); await run(`document.activeElement.blur()`); await d.click('[data-w=routine] li input'); await shot('pick-routine-time'); await press('Escape'); await run(`document.activeElement.blur()`);
  for (const [n, s] of [['kind', '#f-sk'], ['weekday', '#f-rd'], ['split', '[data-w=split] li:last-child select']]) { await d.click(s); await shot('select-' + n); await press('Escape'); }
  await act('week', ':nth-of-type(12)'); await shot('week'); await run(`draw('cal')`); await act('mback');
  await tab('goals'); await over('goal-step', '.goal .tick'); await act('more', '[data-k=goal]'); await act('more', '[data-k="g:g1"]'); await run(`$('#f-ck-a')&&($('#f-ck-a').value='Slept well')`); await hover('#top h1'); await shot('forms-goals'); await focus('textarea', '#f-goal');
  await run(`(async()=>{for(const [i,c] of ['#f4b6c2','#cfe3d4','#f7dcb4','#c9d3ee'].entries()){const k=Object.assign(document.createElement('canvas'),{width:300,height:200+i*60}),g=k.getContext('2d');g.fillStyle=c;g.fillRect(0,0,300,500);await Pics.put('p'+i,k.toDataURL());S.vision.push('p'+i)}S.checks['2027-01-01']={a:'Slept well',b:'',c:'Finish the essay'};commit()})()`); await wait(300); await shot('vision'); await over('vision', '#vis figure:nth-child(2)');

  // Study: setup, running, break, over, away, an hour done, recap
  await tab('study'); await over('study-step', '.stp .ic'); await over('study-start', '.btn.go'); await act('sstart'); await hover('#top h1'); await shot('study-running');
  for (const s of [600, 1500]) { await run(`S.study.now.base+=${s}`); await wait(400); await shot('study-grow-' + s); }
  await run(`S.study.now.used=5;draw('study')`); await shot('study-no-breaks'); await run(`S.study.now.used=0;draw('study')`); await act('sbreak'); await run('__later(300000)'); await wait(400); await shot('study-break'); await run('__later(700000)'); await wait(400); await shot('study-over');
  await act('sback'); await run('__later(400000)'); await wait(400); await shot('study-away'); await act('saway', '[data-v=yes]'); await shot('study-back');
  await run(`$('.stage').className='stage both'`); await shot('study-both'); await run(`draw('study')`);
  await size(560, 700); await shot('study-running-560'); await size(...WIDE);
  await run(`(b=>{ACT.sfinish({},b);ACT.sfinish({},b)})($('[data-act=sfinish]'))`); for (let i = 0; i < 5; i++) { await wait(1600); await shot('recap-' + i); if (i < 4) await act('rnext'); } await over('recap-close', '.story .shut'); await act('rclose'); await shot('study-after');

  // Teddy in every pose, big enough to see
  await run(`(()=>{Bear.set(true);Bear.set(false);$('#teddy').hidden=false;$('#teddy').style.opacity=0;const p=['','walk east','walk west','run east','ball','dance','wave','sit','air','air dangle','back','shy'],s=document.createElement('div');s.id='sheet';s.style.cssText='position:fixed;inset:0;z-index:99;background:#fbe3e6';p.forEach((c,i)=>{const t=$('#teddy').cloneNode(true);t.hidden=false;t.className=c;t.style.opacity=1;t.style.transform='translate('+(60+i%6*190)+'px,'+(90+(i/6|0)*280)+'px) scale(2)';s.append(t)});document.body.append(s)})()`); await shot('teddy');
  await run(`$('#sheet').remove();(s=>{s.hidden=false;s.className='up';s.textContent='Just a few things today. You can do this in your slippers.';s.style.transform='translate(500px,300px)'})($('#says'))`); await shot('teddy-says', { toast: true }); await run(`$('#says').hidden=true`);

  // fireworks, played one frame at a time
  await run(`__dice(5);__film(true);Scene.fireworks('All done for today')`); await wait(700); for (const f of [45, 75, 90]) { await run(`__film(${f})`); await shot('fireworks-' + f, { still: true }); } await run('__film(0)');
}
