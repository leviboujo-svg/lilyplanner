// Mini coach: ready-made answers, picked by the words in the question and filled in from the planner. No AI and no internet.
// Coach.reply(question) gives { t: text, b: [[button label, action, value], ...] }. To teach it more, add a line to TOPICS.
const Coach = (() => {
  const bag = {}; let last = null, asked = '';
  // one of several wordings, never the same one twice in a row
  const one = (k, L) => { if (!bag[k]?.length) { const was = bag[k]?.was; bag[k] = [...L.keys()].sort(() => Math.random() - .5); if (L.length > 1 && bag[k][bag[k].length - 1] === was) bag[k].reverse(); } const i = bag[k].pop(); bag[k].was = i; return L[i] ?? L[0]; };
  const list = (L, n = 3) => { const a = L.slice(0, n); if (L.length > n) return `${a.join(', ')} and ${L.length - n} more`; return a.length > 1 ? `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}` : a[0] || ''; };
  const q$ = n => `"${n.length > 60 ? n.slice(0, 58) + '...' : n}"`, days = n => n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`;
  const isNow = () => cur === today(), dayName = () => isNow() ? 'today' : say(cur, { weekday: 'long' }), Day = () => isNow() ? 'Today' : say(cur, { weekday: 'long' });
  const open = () => tasksOn(cur).filter(t => !t.done), habits = () => S.small.filter(g => !S.ticks[cur]?.[g.id]);
  const due = () => S.school.filter(x => x.due >= today()).sort((a, b) => a.due < b.due ? -1 : 1);
  const fixed = () => fixedOn(cur).filter(b => b.t != null), ahead = () => isNow() ? fixed().filter(b => b.t + b.m > nowMin()) : fixed();
  const best = k => { const L = S.tests[k]; return L.length ? (TESTS[k].up ? Math.max : Math.min)(...L.map(x => x.v)) : null; };
  const share = k => { const b = best(k), t = TESTS[k]; return b == null ? 0 : t.up ? b / t.best : t.best / b; };

  /* ---- what matters most right now ---- */
  function ranked() {
    const soon = id => { const x = S.school.find(z => z.id === id); return x ? gap(today(), x.due) : 99; };
    return open().map((t, i) => ({ t, s: (t.dl ? soon(t.dl) <= 2 ? -200 : -40 : 0) + (t.t != null ? -60 + t.t / 100 : 0) + i })).sort((a, b) => a.s - b.s).map(x => x.t);
  }
  const TINY = [[/instructions/i, 'Read them once and underline what they want.'], [/find sources/i, 'Find just one good source.'], [/essay|write|draft|outline|report/i, 'Open the document and write one messy sentence.'], [/read|chapter|book/i, 'Read one page. Just one.'], [/study|notes|exam|quiz|test|practi[cs]e|review/i, 'Get your notes out and do one question.'], [/clean|tidy|laundry|room|dishes|organi[sz]e/i, 'Set a timer for 5 minutes and stop when it rings.'], [/email|e-mail|call|text|message|phone|book|appointment/i, 'Write down the one thing you need to say, then send or dial.'], [/job|resume|apply|application|interview/i, 'Open the page and fill in just the top part.'], [/buy|shop|groceries|store|pick up/i, 'Write the list first. That is the whole first step.'], [/workout|gym|run|walk|jog|train/i, 'Put your shoes on. That counts as starting.'], [/homework|assignment|project/i, 'Read the instructions once and underline what they want.']];
  const tiny = n => TINY.find(([r]) => r.test(n.replace(/ \([^)]*\)$/, '')))?.[1] || one('tiny', ['Do just the first two minutes of it.', 'Set a 5 minute timer and only do that much.', 'Get out what you need for it. That is step one.']);
  function first(skip = 0) {
    const L = ranked(), now = isNow() && fixed().find(b => b.t <= nowMin() && b.t + b.m > nowMin()), next = isNow() && fixed().find(b => b.t > nowMin() && b.t - nowMin() <= 30);
    if (now && !skip) return `You have ${q$(now.n)} until ${clock(now.t + now.m)}. Just be there for that. ${L.length ? `After it, ${q$(L[0].n)}.` : 'Nothing else needs you today.'}`;
    if (next && !skip) return `${q$(next.n)} starts at ${clock(next.t)}, so get ready for that first. ${L.length ? `${q$(L[0].n)} can wait until after.` : ''}`.trim();
    const t = L[skip % (L.length || 1)], h = habits();
    if (!t) return h.length ? `No tasks left ${isNow() ? 'today' : `on ${dayName()}`}. A small habit is a nice one to do now: ${h[skip % h.length].n}.` : tasksOn(cur).length || S.small.length ? 'Everything is done. Your only job now is to enjoy it.' : 'Your list is empty. Add one small thing, or take the day off. Both are fine.';
    const x = t.dl && S.school.find(z => z.id === t.dl), why = x && gap(today(), x.due) <= 2 ? ` It is due ${days(gap(today(), x.due))}.` : t.t != null ? ` It is in your plan for ${clock(t.t)}.` : '';
    return `${one('first', ['Start with', 'I would pick', 'Go for'])} ${q$(t.n)}.${why} ${tiny(t.n)}`;
  }

  /* ---- workouts ---- */
  const HOW = [
    [/squat/, 'Squat', 'Feet about shoulder width, bag held close to your chest. Sit back like there is a chair, heels down, chest up. Push the floor away to stand.', 'no bag, or sit down to a chair and stand up again'],
    [/to a bench|to 1 ?m|above 1 ?m|sandbag lift|\blifts?\b/, 'Bag lift', 'Stand close, bend your knees and hips, and keep your back flat. Hug the bag in tight, stand up with your legs, then place it. Do not twist while you hold it, turn your feet.', 'a lighter bag and a lower table'],
    [/\brows?\b/, 'Row', 'Hinge forward with a flat back and soft knees. Pull the bag to your belly button, squeeze your shoulder blades, and lower it slowly.', 'a lighter bag, or one arm at a time with your other hand on a chair'],
    [/side plank/, 'Side plank', 'Elbow under your shoulder, body in one straight line, hips up. Breathe normally.', 'keep your bottom knee on the floor'],
    [/plank/, 'Plank', 'Elbows under shoulders, squeeze your tummy and bum, and make one straight line. Stop when your hips start to sink.', 'knees on the floor, or two shorter holds'],
    [/press/, 'Overhead press', 'Start with the bag at your shoulders, squeeze your bum, and push straight up without leaning back.', 'a lighter bag, or do it sitting down'],
    [/step.?ups?/, 'Step-up', 'Put your whole foot on the step and push through that heel. Come down slowly.', 'a lower step and no bag'],
    [/push.?ups?/, 'Push-up', 'Hands a little wider than your shoulders, body straight, elbows angled back. Lower slowly, then push the floor away.', 'on your knees, or hands on a bench or wall'],
    [/glute|bridge/, 'Glute bridge', 'Lie on your back with your feet flat. Push through your heels, lift your hips, squeeze for a second, and lower slowly.', 'fewer reps with a pause between each'],
    [/lunges?/, 'Lunge', 'Take a long step, drop your back knee toward the floor, and keep your front heel down. Push back up.', 'hold a wall, or only go halfway down'],
    [/dead ?bug/, 'Dead bug', 'On your back, arms up, knees bent over your hips. Reach the opposite arm and leg away while your lower back stays on the floor.', 'move only your legs'],
    [/dead ?lifts?/, 'Deadlift', 'Bag close to your shins, hips back, flat back. Stand by pushing the floor away, and finish tall.', 'a lighter bag, or lift it from a step'],
    [/wall sit/, 'Wall sit', 'Back flat on a wall, knees bent, feet out in front. Breathe and hold.', 'sit a little higher up the wall'],
    [/drag|backwards/, 'Sandbag drag', 'Sit low, lean back, arms long, and take short quick steps. Your legs do the pulling. Check behind you first.', 'one light bag over a short distance'],
    [/carry/, 'Bag carry', 'Hug the bag high on your chest, stand tall, and take short steps.', 'a lighter bag and half the distance'],
    [/rush|get(ting)? down|lying down/, 'Rush', 'From your tummy, hands by your chest, push up and drive one knee forward, then run low. Drop to your knees and hands first, then your tummy.', 'get up slowly and walk fast instead of running'],
    [/shuttles?|lengths?/, 'Loaded shuttles', 'Keep the bag high and close, walk fast instead of running with it, and use the empty lengths to breathe.', 'a lighter bag and fewer lengths'],
    [/jog|\brun(ning)?\b/, 'Easy jog', 'Go slowly enough that you could still talk. Short steps, loose shoulders.', 'walk one minute, jog one minute'],
    [/stretch(es|ing)?/, 'Stretches', 'Hold each one for about 30 seconds, breathe, and never bounce. It should feel like a pull, not pain.', 'a smaller stretch, held for less time']
  ];
  const how = q => HOW.find(([r]) => r.test(q)), setsOf = m => m.map(([n, s, r]) => `${n.replace(/, .*/, '')} ${s > 1 ? `${s} x ` : ''}${r}`);
  function gym() {
    const { f, p, m } = workout(cur); if (f === 'rest') return { t: `${Day()} is a rest day. Rest is when you get stronger, so it counts.` };
    const k = S.ticks[cur] || {}, l = m.filter((x, i) => !k[f + i]); if (!l.length) return { t: `${FOCUS[f]} is finished. You did the whole thing.` };
    return { t: `${Day()} is ${FOCUS[f]}, in the ${PHASES[p][0]} phase${f === 'walk' ? '' : ` (${PHASES[p][2]})`}. ${l.length < m.length ? 'Still to do' : 'The plan'}: ${list(setsOf(l), 5)}.` };
  }
  function easier(q) {
    const x = how(q); if (x) return { t: `Easier ${x[1].toLowerCase()}: ${x[3]}. Doing the easier one well is real training.` };
    const { f, e } = workout(cur); if (f === 'rest') return { t: `${Day()} is a rest day already. It does not get easier than that.` };
    if (e !== 'low') return { t: one('ease', ['Of course. The Low setting takes off some sets and keeps the most important moves.', 'Good call. A lighter day still counts, and it keeps you going.']), b: [['Make it lighter', 'energy', 'low']] };
    const m = workout(cur).m[0], y = m && how(m[0].toLowerCase()); return { t: `It is on the lightest setting. ${y ? `You can also change the first move: ${y[3]}.` : ''} Or do only the first one and call it done.` };
  }
  function harder() {
    const { f, e } = workout(cur); if (f === 'rest') return { t: 'Today is for resting, even when you feel great. If you want to move, take an easy walk.' };
    return e === 'great' ? { t: 'It is already on the biggest setting. Slow the lowering part of each move down to 3 seconds instead of adding more.' } : { t: 'Love the energy. The Great setting adds a set to the main moves. Stop while it still feels good.', b: [['Add a bit more', 'energy', 'great']] };
  }
  function tests(q) {
    const k = /rush/.test(q) ? 'rush' : /drag/.test(q) ? 'drag' : /shuttle/.test(q) ? 'shuttle' : /lift|sandbag/.test(q) ? 'lift' : null;
    const row = z => { const b = best(z), t = TESTS[z]; return b == null ? `${t.n}: ${t.goal}${t.up ? '' : ` in ${showRes(z, t.best)}`}. No result saved yet.` : share(z) >= 1 ? `${t.n}: your best is ${showRes(z, b)}, and the goal is ${showRes(z, t.best)}. You have met it!` : `${t.n}: your best is ${showRes(z, b)}, and the goal is ${showRes(z, t.best)}. ${t.up ? `${+(t.best - b).toFixed(1)} m to go.` : `${Math.ceil(b - t.best)} seconds to go.`}`; };
    if (k) return { t: row(k) };
    const ks = Object.keys(TESTS), met = ks.filter(z => share(z) >= 1), tried = ks.filter(z => best(z) != null); if (met.length === 4) return { t: 'You have met all four FORCE targets. Now it is about keeping them comfortable.' };
    if (!tried.length) return { t: 'The FORCE evaluation has four parts: sandbag lift, loaded shuttles, 20 m rushes and the sandbag drag. Try one gently some time and save the result, so we know where you are starting.' };
    const w = tried.filter(z => share(z) < 1).sort((a, b) => share(a) - share(b))[0]; return { t: `${met.length} of 4 met so far. ${w ? `The one with the most room is ${row(w)}` : `Still to try: ${list(ks.filter(z => best(z) == null).map(z => TESTS[z].n))}.`}` };
  }

  /* ---- the day, dates and school ---- */
  function summary() {
    const o = open(), a = ahead(), h = habits(), bits = []; if (a.length) bits.push(`${Day()} you have ${list(a.map(b => `${b.n} at ${clock(b.t)}`))}.`);
    if (o.length) bits.push(`${o.length} ${o.length === 1 ? 'task' : 'tasks'} open: ${list(ranked().map(t => t.n), 2)}.`); else if (tasksOn(cur).length) bits.push('All your tasks are done.');
    if (h.length) bits.push(`Habits left: ${list(h.map(g => g.n))}.`); if (!bits.length) return { t: `Nothing is planned ${isNow() ? 'today' : `on ${dayName()}`}. That is allowed.` };
    if (o.length > 4) bits.push('That is a lot. Pick three and let the rest move.'); return { t: bits.join(' '), b: o.length > 4 ? [['Keep only 3', 'cmove', 3]] : o.some(t => t.t == null) ? [['Plan my day', 'replan']] : [] };
  }
  function tooMuch() {
    const o = ranked(); if (!o.length) return { t: 'That sounds heavy. There is nothing on your list that has to happen right now. Sip some water, breathe out slowly, and do nothing for five minutes.' };
    return { t: `${one('much', ['Okay. Breathe out first.', 'That is a lot to hold. Let us make it smaller.', 'You do not have to do all of it.'])} Today only needs one thing: ${q$(o[0].n)}. ${tiny(o[0].n)}`, b: o.length > 1 ? [['Move the rest', 'cmove', 1]] : [] };
  }
  const dated = () => [...S.dates.map(x => ({ n: x.n, d: x.d })), ...S.school.map(x => ({ n: x.n, d: x.due })), ...S.events.filter(e => !e.r).map(e => ({ n: e.n, d: e.d, t: e.t }))].filter(x => x.d >= today()).sort((a, b) => a.d < b.d ? -1 : 1);
  const when = x => { const n = gap(today(), x.d); return `${x.n}: ${days(n)}${n > 1 ? `, on ${say(x.d)}` : ''}${x.t != null ? ` at ${clock(x.t)}` : ''}.`; };
  const STOP = new Set('the and for with when what how long until till does is are was my me you your have has had this that about can could should will would day days start starts much many left from into get got need want doing done just today tomorrow time first confirm'.split(' '));
  const words = s => (s.toLowerCase().match(/[a-z0-9]{3,}/g) || []).filter(w => !STOP.has(w)).map(w => w.length > 4 ? w.replace(/(ing|ed|es|s)$/, '') : w);
  // a question about something that is written in the planner by name
  function named(q) {
    const w = words(q); if (!w.length) return null; const hit = n => words(n).filter(x => w.includes(x)).length, top = L => L.map(x => [hit(x.n), x]).filter(x => x[0]).sort((a, b) => b[0] - a[0])[0]?.[1];
    const d = top(dated()); if (d) return { t: when(d) };
    const r = top(S.routine); if (r) { const L = S.routine.filter(x => x.n === r.n); return { t: `${r.n} is on ${list(L.map(x => `${DOW[x.d]} at ${clock(x.t)}`), 7)}.` }; }
    const t = top(S.tasks.filter(x => !x.done && x.d >= today())); if (t) return { t: `${q$(t.n)} is on your list for ${t.d === today() ? 'today' : t.d === shift(today(), 1) ? 'tomorrow' : say(t.d)}. ${tiny(t.n)}` };
    const g = top(S.small); if (g) return { t: `${g.n} is ${S.ticks[today()]?.[g.id] ? 'ticked for today. Nice.' : 'not ticked yet today.'}` };
    const G = top(S.goals); return G ? goal(G) : null;
  }
  function school() { const L = due(); if (!L.length) return { t: `No deadlines saved right now.${S.dates.some(x => /school/i.test(x.n) && x.d > today()) ? ' ' + when(S.dates.find(x => /school/i.test(x.n))) : ''} Add them in the Month tab and I will split them into steps.`, b: [['Open Month', 'cgo', 'month']] }; const x = L[0], s = S.tasks.filter(t => t.dl === x.id && !t.done).sort((a, b) => a.d < b.d ? -1 : 1)[0]; return { t: `${when({ n: x.n, d: x.due })} ${s ? `Next step: ${s.n.replace(/ \([^)]*\)$/, '')}.` : 'All its steps are done.'}${L.length > 1 ? ` ${L.length - 1} more after that.` : ''}` }; }
  function goal(g) { const L = (g ? [g] : S.goals).filter(x => x.s.some(s => !s.done)); if (!L.length) return { t: S.goals.length ? 'Every step of your goals is ticked. Time to dream up a new one.' : 'No big goals yet. Add one in the Goals tab.', b: [['Open Goals', 'cgo', 'goals']] }; const x = g || one('goal' + L.map(z => z.id), L), s = x.s.find(y => !y.done); return { t: `${q$(x.n)}: the next small step is ${q$(s.n)}. ${x.s.filter(y => y.done).length} of ${x.s.length} steps done.`, b: [['Add it to my tasks', 'cadd', s.n]] }; }
  function studied() { const s = S.study.days[today()] || 0, g = (S.study.set.goal || 120) * 60, m = Math.round(s / 60), h = m >= 60 ? `${m / 60 | 0}h ${m % 60}m` : `${m} minutes`; return m ? `You have studied ${h} today${s >= g ? ', past your usual goal' : ''}.` : ''; }

  /* ---- topics: [name, what to look for, answer, weight]. The best match wins; a tie goes to the one higher up ---- */
  const CARE = [
    ['crisis', /suicid|kill(ing)? (my|me)self|want to die|wanna die|wish i (was|were) dead|end (it all|my life)|don'?t want to (be here|live|exist)|no reason to live|better off without me|self.?harm|(want|going|gonna|wanna|thinking|feel like|urge).{0,20}(hurt|harm|cut)(ting|ing)? (my|me)self(?! some slack)|(never|not) wake up|(want|wish).{0,12}disappear|(want|going) to kms/, () => 'I am really glad you said it. Please talk to a person now: in Canada, call or text 9-8-8, any time. In danger right now, call 911. Is someone near who can sit with you? You matter more than anything on this list.'],
    ['food', /\bpurg(e|ing)|(make|making|made) (my|me)self (throw|sick|vomit)|starv(e|ing) (my|me)self|\bbinge(d|ing)?\b(?! ?-?(watch|read))|(not|stop|skip|avoid).{0,12}(eat|meal|lunch|dinner|breakfast)|haven'?t eaten|los(e|ing) weight|weight loss|calorie|\bdiet|\bfast(ing)\b|too fat|get skinny|how much should i (eat|weigh)/, () => 'I leave food and weight out of my answers, because that is a question for a doctor or a dietitian. If eating has been hard lately, please tell someone you trust. You deserve real help with it.'],
    ['urgent', /chest (pain|hurts|is tight)|can'?t breathe|trouble breathing|faint|passed out|black(ed)? out|hit my head|concussion/, () => 'Stop and rest now, and tell someone near you. If it is chest pain, trouble breathing, a bad knock to the head or fainting, call 911. The workout does not matter today.'],
    ['pain', /(?<!heart |feelings |words )\bhurts?\b(?! (my feelings|that|me\b))|\bpain(s|ful)?\b|injur|sprain|\bpulled\b|twisted|swollen|\bsore\b|\bache|cramp|killing me|throbb/, q => /\bsore\b|\bache/.test(q) && !/sharp|swollen|worse|joint|knee|back/.test(q) ? 'Sore muscles a day or two after training are common, and easy walking is usually fine. If it is sharp, in a joint, swollen or getting worse, skip the workout and ask a doctor or physio.' : `Stop the move that hurts and rest it today. I cannot tell what is wrong, so please ask a doctor, physio or pharmacist, especially if it is sharp, swollen or not improving.${/myself/.test(q) ? ' And if you meant hurting yourself on purpose, please call or text 9-8-8.' : ''}`],
    ['meds', /\bmeds?\b|medicine|medication|\bpills?\b|\bdose|tablet|vitamin|supplement|antibiotic|painkiller|advil|tylenol|ibuprofen/, q => { const g = S.small.find(x => /\bmed|pill|vitamin/i.test(x.n)), y = g && S.ticks[today()]?.[g.id]; return /did i|have i|take(n)? my|took|remind|forg[eo]t|missed/.test(q) ? `${g ? `${g.n} is ${y ? 'ticked for today' : 'not ticked yet today'}. A tick is only what you marked, so check the box or bottle if you are not sure.` : 'I do not have a habit for that yet. You can add one under Daily habits.'} If you missed one, follow the label or ask a pharmacist, and do not double up.` : 'Medicine questions are for a pharmacist or your doctor. In Canada a pharmacist can usually answer for free, without an appointment.'; }],
    ['sick', /\bsick\b(?! of)|fever|\bflu\b|(feel|feeling|i'm|am|so|really|very) ill\b|throwing up|vomit|nausea|migraine|headache/, () => ({ t: 'Then today is for resting. Skip the workout and only keep what truly cannot move. If it is bad or not getting better, check with a doctor or pharmacist.', b: open().length ? [['Move tasks to tomorrow', 'cmove', 0]] : [] })]
  ];
  const TOPICS = [
    ['first', /what('?s)? (should i (do|start)|first|now|next|do i do)|where (do|should) i (start|begin)|do first|start with|next thing|most important|priorit|what to do/, () => ({ t: first() }), 3],
    ['easier', /easier|lighter|make .*easy|too hard|shorter|modify|less intense|swap|instead of|alternative|can'?t do (?!this|it\b)/, easier, 3],
    ['harder', /harder|more intense|too easy|challenge me|more (sets|reps|weight)/, harder, 3],
    ['skip', /(skip|miss|missed|not do).*(work ?out|gym|train|exercise)/, () => ({ t: 'Missing one is fine. Do not double up tomorrow, just carry on with the next one. If you want a middle way, do only the first move.', b: workout(cur).e !== 'low' && workout(cur).f !== 'rest' ? [['Make it lighter', 'energy', 'low']] : [] }), 4],
    ['much', /overwhelm|too much|so much|a lot to do|stress|panic|anxi|freak(ing)? out|drowning|behind on|can'?t cope|swamped/, tooMuch, 3],
    ['plan', /plan (my|the|out)|schedule my|organi[sz]e my (day|time)|fit (it|everything) in|make (me )?a (plan|schedule)/, () => open().length ? { t: `I can fit your open tasks around your fixed plans, four at most so it stays doable.`, b: [['Plan my day', 'replan']] } : { t: 'There is nothing to plan yet. Add one or two tasks first.' }, 3],
    ['summary', /what('?s| is| do i have| have i got)? ?(on|happening|planned|today|my day|left)|summar|overview|my day|rest of (the|my) day|how('?s| is) my day|busy (today|tomorrow)|look like/, summary, 2],
    ['tomorrow', /tomorrow/, () => { const d = shift(today(), 1), f = fixedOn(d).filter(b => b.t != null), t = tasksOn(d); return { t: f.length || t.length ? `Tomorrow: ${list([...f.map(b => `${b.n} at ${clock(b.t)}`), ...t.map(x => x.n)], 4)}. The workout is ${FOCUS[workout(d).f].toLowerCase()}.` : `Tomorrow is open so far. The workout is ${FOCUS[workout(d).f].toLowerCase()}.` }; }, 2.5],
    ['move', /move .*(tomorrow|later)|postpone|push .*back|reschedul|do it later/, () => open().length ? { t: 'Moving things is planning, not failing.', b: [['Keep only 1', 'cmove', 1], ['Move all', 'cmove', 0]] } : { t: 'Nothing left to move. You are clear.' }, 4],
    ['tests', /force|fitness test|evaluation|my (results?|times?|bests?|progress)|targets?|shuttles?|rush(es)?|sandbag|how (close|far) am i/, tests, 2.5],
    ['warm', /warm.?up|before (i|the) (work ?out|train)/, () => 'Five minutes: walk fast, then arm circles, easy squats and a few slow lunges. You should feel warm, not tired.', 3],
    ['shoes', /what weight|how heavy|which weight|how many kg/, () => { const p = PHASES[phaseOf(cur)]; return `In the ${p[0]} phase, use about ${p[2]}. ${p[1]} If your back rounds or you hold your breath, go lighter.`; }, 4],
    ['nobag', /(don'?t have|no|without).*(sandbag|bag|weights?|equipment|gym)/, () => 'A sturdy backpack with books or water bottles works. Close it well, hug it tight, and start light. Weigh it on a bathroom scale if you can.', 5],
    ['gym', /work ?out|exercise|\bgym\b|\btrain(ing)?\b|sets|reps/, gym, 2],
    ['pep', /pep|motivat|encourag|cheer me|hype|inspire|believe|give up|quit|can'?t do (this|it)|not good enough|useless|failure|stupid|hopeless|proud/, () => one('pep', pep()), 3],
    ['low', /\bsad\b|depress|lonely|crying|cried|upset|awful|terrible|hate (my|this)|bad day|rough day|miserable|heartbroken|worthless|hate myself|heart hurts|hurt (me|my feelings)|miss (him|her|them|my)/, () => one('low', ['I am sorry today feels like this. You do not have to fix it right now. Do one kind thing for yourself, and message someone you like.', 'That sounds hard, and it is okay that it is hard. The list can wait. Is there someone you could call or sit with?']) + ' If it stays heavy for a while, please tell someone you trust or a doctor.', 3],
    ['tired', /tired|exhaust|no energy|sleepy|drained|low energy|burn(t|ed)? ?out|worn out/, () => { const o = ranked(); return { t: `Then we go small today. ${o.length ? `Only ${q$(o[0].n)}, and the rest is a bonus.` : 'Your list is clear, so rest without guilt.'} If you are tired most days, mention it to a doctor.`, b: workout(cur).f !== 'rest' && workout(cur).e !== 'low' ? [['Lighter workout', 'energy', 'low']] : [] }; }, 3],
    ['sleep', /sleep|insomnia|bed ?time|wake up|can'?t fall/, () => one('sleep', ['Pick one time to put the phone away and keep it for a week. Dim the lights, and write tomorrow down here so your head can let go of it.', 'If you cannot sleep, get up, do something quiet in low light, and go back when you feel sleepy. Same wake-up time tomorrow helps the most.']), 3],
    ['begin', /procrastinat|can'?t (start|focus|concentrate)|distract|lazy|don'?t (feel like|want to)|unmotivated|sick of|bored of|focus|concentrat|stuck/, () => { const o = ranked()[0]; return { t: `${one('begin', ['Starting is the hardest part, so make it tiny.', 'You do not need to feel like it. You only need two minutes.', 'Phone in another room, then this:'])} ${o ? `${q$(o.n)}: ${tiny(o.n)}` : tiny('')}`, b: [['Open Study', 'cgo', 'study']] }; }, 3],
    ['break', /\bbreak\b|pause|stop for/, () => one('break', ['Yes. Stand up, drink some water, and look out of a window. Ten minutes, then one more small thing.', 'Take one. Stretch, get a snack, leave the phone. Come back when the timer rings.']), 2.5],
    ['study', /stud(y|ying|ied)|revis|exam|quiz|midterm|memori[sz]e|learn|notes/, q => ({ t: `${studied()} ${one('study', ['Close your notes and write down what you remember. Then check. That beats rereading.', 'Study 25 minutes, rest 5. Start with the part you like least while you are fresh.', 'Explain it out loud like you are teaching the bear. The part where you get stuck is the part to study.', 'Mix it up: a few questions from each topic beats one topic for hours.'])}`.trim(), b: [['Open Study', 'cgo', 'study']] }), 2],
    ['essay', /essay|write a|introduction|thesis|paragraph|outline/, () => one('essay', ['Write the messy version first. One sentence for what you want to say, then three reasons. The introduction can come last.', 'Try this outline: your point, three reasons with proof, and why it matters. Fill in one reason today.']), 2],
    ['school', /due|deadline|assignment|homework|school|class|semester|project/, school, 2],
    ['bmqnerve', /(nervous|scared|worried|afraid|ready|prepare|expect).*(bmq|basic|army|military|forces|recruit)|(bmq|basic training|army|military|recruit).*(nervous|scared|worried|afraid|ready|prepare|expect|like|hard)/, () => { const x = S.dates.find(z => /bmq/i.test(z.n) && z.d >= today()); return `Being nervous means it matters to you.${x ? ` You still have ${gap(today(), x.d)} days.` : ''} Keep three things steady: your workouts, walking, and sleep. For what to bring and expect, ask your recruiting centre, because they have the current list.`; }, 4],
    ['nervous', /nervous|scared|worried|afraid|\bnerves\b/, () => one('nerves', ['Breathe in for 4, out for 6, five times. Then write the worry down, and next to it one thing you can do about it.', 'Worry is loud, but it is not a plan. What is the smallest thing that would make tomorrow easier? Put that on the list.']), 3],
    ['resume', /resume|\bcv\b/, () => one('cv', ['Open it and fix one line, just one. Cadets and tutoring both belong on it.', 'Start with a plain list: school, cadets, tutoring, anything you helped with. Make it pretty later.']), 3],
    ['job', /\bjob|interview|income|money|hire|apply|application/, q => /interview/.test(q) ? 'Pick two short stories: a time you solved a problem and a time you helped a team. Cadets is full of both. Say them out loud twice.' : one('job', ['Do one small piece: find one place you would like to work, and see how they take applications.', 'One application a day beats ten on Sunday. Pick the place you like most and do that one.']), 2.5],
    ['goals', /goals?|dream|big picture|long.?term/, () => goal(), 2.5],
    ['habits', /habits?|water|routine/, () => { const h = habits(), n = S.small.length; return !n ? 'No habits yet. Start with one that takes under a minute.' : h.length ? `${n - h.length} of ${n} habits done. Left: ${list(h.map(g => g.n))}. ${one('hab', ['Do the shortest one now.', 'Tie it to something you already do, like brushing your teeth.'])}` : 'Every habit is ticked. Lovely.'; }, 2],
    ['score', /score|percent|\bring\b|how am i doing|doing (ok|well|good)|streak|yesterday/, () => { const x = tally(today()), p = pct(x), b = before(today()); return p == null ? 'Nothing to count yet today. Add a task or a habit.' : `You are at ${p}% today, ${x.d} of ${x.n} done.${b ? p > b.p ? ` That already beats ${b.name}, which was ${b.p}%.` : p === 100 ? '' : ` ${b.name[0].toUpperCase() + b.name.slice(1)} was ${b.p}%. ${b.p >= 100 ? 'You can match it.' : `${Math.max(1, Math.floor(b.p / 100 * x.n) + 1 - x.d)} more would beat it.`}` : ''}`; }, 2],
    ['count', /how (long|many days)|countdown|days (left|until|till)|coming up|next event/, () => { const L = dated(); return L.length ? L.slice(0, 2).map(when).join(' ') : 'No dates saved ahead. Add one under Coming up.'; }, 2],
    ['clock', /what time|what day|what'?s the date|today'?s date/, () => `It is ${clock(nowMin())} on ${say(today())}.`, 3.5],
    ['done', /\bi (did|finished|done|completed|passed|made)\b|i'?m done|all done|finished/, () => one('done', ['Yes! Tick it off so it counts, and take a second to enjoy it.', 'Look at you. That was the hard part.', 'So good. The bear is doing a little hop for you.']), 2.5],
    ['cadets', /cadets?/, () => named('cadets') || { t: 'Cadets is not in your weekly routine right now. You can add it in the Month tab.' }, 3],
    ['bored', /bored|nothing to do|free time/, () => one('bored', ['Take a walk without your phone, or put a new picture on your vision board.', 'Do ten minutes of something Future You will thank you for, or nothing at all. Both are allowed.']), 2.5],
    ['joke', /joke|funny|make me laugh/, () => one('joke', ['Why did the teddy bear skip dessert? He was already stuffed.', 'What do you call a bear with no teeth? A gummy bear.', 'Why did the planner go to bed early? Its days were numbered.']), 4],
    ['bear', /\bbear\b|teddy/, () => 'He says hi. Click him and see what he does.', 2.5],
    ['use', /how (do|can) i (add|move|change|resize|use|delete|remove|edit|turn|make the)|background|wallpaper|widget|backup|import|colou?r/, q => /backup|save/.test(q) ? 'In the Goals tab, Backup saves a copy of everything except pictures. Do it once in a while, because the planner only lives on this computer.' : /import|calendar/.test(q) ? 'In the Month tab, choose Add my calendar and pick an .ics file.' : /background|wallpaper|colou?r|lights/.test(q) ? 'Open Look at the top. Pick a picture there and the colours follow it.' : /widget|resize|move/.test(q) ? 'Press and hold a widget until they wiggle. Then drag to move it, or pull a corner to resize it.' : 'Type in the box at the bottom of a widget, or press its plus. The small x removes something.', 3.5],
    ['who', /who are you|what are you|are you (real|ai|a robot|human)|your name|chatgpt|claude/, () => 'I am a little coach made of ready-written answers. I look at your planner to choose one. I am not a person or an AI, so for big things, ask someone you trust.', 4],
    ['help', /\bhelp\b|what can (you|i)|what do you (do|know)/, () => ({ t: 'Ask me what to do first, to plan your day, for an easier workout, how to do an exercise, when something is due, or for a pep talk.' }), 1.5],
    ['thanks', /thank|\bthx\b|\bty\b|love you|you'?re (the best|great|sweet)/, () => one('ty', ['Any time.', 'You did the work. I just pointed.', 'Always. Go be great, slowly.']), 1.5],
    ['hi', /^(hi|hey|hello|yo|good (morning|afternoon|evening)|sup|hiya)\b/, () => `${nowMin() < 720 ? 'Good morning' : nowMin() < 1080 ? 'Hi' : 'Good evening'}! ${first()}`, 1],
    ['night', /good ?night|\bgn\b|going to bed/, () => 'Good night. What you did today was enough.', 3]
  ];
  function pep() {
    const x = tally(today()), n = Object.values(S.score).filter(z => z.n && z.d >= z.n).length, w = S.dates.find(z => /bmq/i.test(z.n) && z.d > today());
    return ['You do not have to feel ready. You only have to do the next small thing, and you have done that many times.', 'Slow is still forward. Nobody gets strong in one day, and nobody has to.', x.d ? `You have already done ${x.d} ${x.d === 1 ? 'thing' : 'things'} today. That is not nothing, that is momentum.` : 'A day with nothing ticked yet is just a day that has not started. Pick one and go.', n ? `You have had ${n} perfect ${n === 1 ? 'day' : 'days'} so far. The person who did that is still you.` : 'You wrote your goals down. Most people never get that far.', w ? `${gap(today(), w.d)} days until BMQ. You do not need all of them to be great, you just need most of them to be something.` : 'Most days only need to be something, not great.', 'Being hard on yourself is not what gets you there. Showing up is, and you are here.'];
  }

  /* ---- reading the question ---- */
  const FIX = { wat: 'what', wut: 'what', whats: "what's", im: "i'm", u: 'you', ur: 'your', tmrw: 'tomorrow', tmr: 'tomorrow', tommorow: 'tomorrow', tomorow: 'tomorrow', wrkout: 'workout', excercise: 'exercise', exersise: 'exercise', hw: 'homework', dont: "don't", cant: "can't", studing: 'studying', motivaton: 'motivation', stresed: 'stressed', tierd: 'tired', idk: "i don't know", wanna: 'want to', gonna: 'going to', rn: 'now', abt: 'about', pls: 'please' };
  const clean = s => s.toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[a-z']+/g, w => FIX[w] || w).replace(/\s+/g, ' ').trim();
  const wrap = r => typeof r === 'string' ? { t: r } : r;
  let skip = 0;
  function think(raw) {
    const q = clean(raw); for (const [k, r, f] of CARE) if (r.test(q)) { last = k; return wrap(f(q)); }   // safety first, before anything clever
    if (/^(another|again|more|else|next|something else|what else|other|no|nope|not that|different|and then|then what)( one| please| idea| thing| tip| time)*[?!. ]*$/.test(q) && last) {
      if (last === 'first' || last === 'hi') return { t: first(++skip) }; const t = TOPICS.find(x => x[0] === last); if (t) return wrap(t[2](asked));
    }
    if (/^(ok(ay)?|yes|yeah|yep|sure|cool|great|nice|good|got it|alright)[.! ]*$/.test(q)) return { t: one('ok', ['Go on then. I will be here.', 'Good. One small thing, then come back.', 'Lovely. Tick it when it is done.']) };
    const x = how(q); if (x && /how|form|technique|proper|correct|explain|what('?s| is| are)|show me|tips?/.test(q) && !/how (many|much|long|far|close|heavy)|easier|harder|force|goal|my /.test(q)) { last = 'how'; return { t: `${x[1]}: ${x[2]} Easier: ${x[3]}.` }; }
    let top = null, score = 0; for (const t of TOPICS) if (t[1].test(q)) { const m = q.match(t[1])[0].length, s = t[3] + Math.min(m, 20) / 40; if (s > score) { top = t; score = s; } }
    const asking = /\b(when|how long|how many days|due|what time (is|do|does))\b/.test(q), n = (asking || score < 1.6 && !/^(hi|hey|hello|thank)/.test(q)) && named(q); if (n) { last = 'named'; return n; }
    if (!top) { last = null; return { t: one('none', ['I do not have an answer for that one. I am good at what to do first, planning your day, workouts, deadlines and pep talks.', 'That one is past me. Try "what should I do first", "easier workout" or "when is my essay due".']) }; }
    skip = 0; last = top[0]; asked = q; return wrap(top[2](q));
  }
  return { reply(q) { try { const r = think(String(q).slice(0, 300)); return { t: r.t.replace(/([.!?])"\./g, '$1"').replace(/ {2,}/g, ' ').trim(), b: r.b || [] }; } catch (e) { console.warn(e); return { t: 'I lost my train of thought. Ask me another way?', b: [] }; } }, ranked };
})();
