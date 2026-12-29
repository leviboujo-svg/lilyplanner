// Made-up plans and questions for the comparison test. Nothing here belongs to a real person.
export const NOW = '2027-03-17T10:24:00';                 // a Wednesday
const task = (id, d, n, more = {}) => ({ id, n, d, done: false, ...more });
const study = { days: { '2027-03-14': 9000, '2027-03-15': 26000, '2027-03-16': 3700, '2027-03-10': 60000, '2027-03-17': 3500 }, fl: { '2027-03-15': ['tulip', 'poppy', 'rose', 'iris', 'peony', 'dahlia', 'orchid'], '2027-03-16': ['sunflower'] }, grow: null, log: [{ day: '2027-03-16', start: 1, sec: 3700, goal: 5400, used: 1, breaks: 3, best: 2000, first: 0, last: 1, rest: 400 }], now: null, set: { goal: 120, breaks: 3, len: 15, sound: true } };

export const plans = {
  v: 1, habits: 1, fit: 1, tab: 'today', grid: {}, remind: true, vision: [], events: [],
  tasks: [
    task('t1', '2027-03-17', 'Write the essay outline', { t: 660, m: 45 }), task('t2', '2027-03-17', 'Tom & "Jerry" <b>movie</b> it\'s on', { done: true, at: 5 }), task('t3', '2027-03-17', 'Email the coach'),
    task('t4', '2027-03-16', 'Buy groceries'), task('t5', '2027-03-15', 'Laundry', { done: true, at: 9 }), task('t6', '2027-03-18', 'Read chapter 4', { t: 600, m: 45 }),
    task('t7', '2027-03-17', 'Find sources (History essay)', { dl: 'x1' }), task('t8', '2027-03-18', 'Write the first draft (History essay)', { dl: 'x1' }), task('t9', '2027-03-14', 'List what is on it (Biology exam)', { dl: 'x2', done: true, at: 3 })
  ],
  school: [{ id: 'x1', n: 'History essay', kind: 'essay', due: '2027-03-19' }, { id: 'x2', n: 'Biology exam', kind: 'exam', due: '2027-04-02' }, { id: 'x3', n: 'Old homework', kind: 'homework', due: '2027-03-01' }],
  ticks: { '2027-03-17': { h1: 4 }, '2027-03-16': { h1: 1, h2: 2 }, '2027-03-15': { h1: 1, h2: 1, h3: 1 }, '2027-02-20': { h2: 7 }, '2027-03-02': { h3: 7 } },
  score: { '2027-03-15': { d: 4, n: 4, r: [['h1', 0, 1], ['h2', 1, 1], ['h3', 2, 1], ['t5', 3, 1]] }, '2027-03-14': { d: 1, n: 3 }, '2027-03-08': { d: 3, n: 5, r: [['h1', 0, 1], ['q', 1, 1], ['h3', 2, 1], ['h2', 1, 0], ['z', 4, 0]] } },
  small: [{ id: 'h1', n: 'Water' }, { id: 'h2', n: 'Move' }, { id: 'h3', n: 'Meds' }],
  dates: [{ id: 'd1', n: 'BMQ', d: '2027-06-01' }, { id: 'd2', n: 'Concert', d: '2027-03-18' }, { id: 'd3', n: 'Gone', d: '2027-01-11' }],
  routine: [{ id: 'r1', d: 2, n: 'Walk with a friend', t: 1020, m: 60 }, { id: 'r2', d: 3, n: 'Tutoring', t: 960, m: 60 }, { id: 'r3', d: 3, n: 'Cadets', t: 1110, m: 150 }, { id: 'r4', d: 4, n: 'Cadets', t: 1110, m: 150 }],
  blocks: [{ id: 'b1', n: 'Dentist', d: '2027-03-17', t: 780, m: 60 }, { id: 'b2', n: 'Overlap', d: '2027-03-17', t: 800, m: 60 }], split: ['rest', 'lift', 'walk', 'drag', 'rush', 'rest', 'shuttle'],
  energy: { '2027-03-18': 'great' }, sets: { '2027-03-17': { drag0: true } }, tests: { lift: [{ d: '2027-03-01', v: 250 }, { d: '2027-03-09', v: 205 }], shuttle: [], rush: [{ d: '2027-03-09', v: 60 }], drag: [{ d: '2027-03-09', v: 12 }] },
  goals: [{ id: 'g1', n: 'An organized school life', s: ['One', 'Two', 'Three', 'Four', 'Five', 'Six'].map((n, i) => ({ id: 'g1' + i, n, done: i === 1 })) }, { id: 'g2', n: 'Ready for BMQ', s: [{ id: 'g20', n: 'Confirm my start date', done: true }, { id: 'g21', n: 'Pack', done: false }] }, { id: 'g3', n: 'Empty goal', s: [] }],
  checks: { '2027-04-01': { a: 'Good', b: '', c: 'More <sleep>' } }, look: { bg: 'princess', lights: 'twinkle', glass: 62, bear: true, motion: true }, study
};

const old = { v: 1, tasks: [{ id: 'a', n: 'Kept', d: '2027-01-02', done: true }], ticks: { '2027-01-02': { s1: true, s2: true } }, small: [{ id: 's1', n: 'Take meds' }, { id: 's2', n: 'Walk the dog' }, { id: 's3', n: 'Tidy for 10 minutes' }], look: { bg: 'artsy' }, layout: { today: ['tasks'] }, tab: 'week' };
export const oldSaves = [old, { ...old, ticks: { '2027-01-02': { s3: 1 } } }, { ...old, small: [{ id: 's1', n: 'Take meds' }, { id: 'q', n: 'Drink WATER' }] }, { ...old, small: undefined }, { v: 1 }, { ...old, habits: 1, small: [], fit: 1, grid: { today: { 24: [{ id: 'gone', x: 0, y: 0, w: 4, h: 6 }, { id: 'tasks', x: 3, y: 2, w: 8, h: 8 }] } } }, { ...old, study: { days: { '2027-01-02': 7300 } }, split: Array(7).fill('walk'), extra: { kept: true } }, plans];

export const ics = ['BEGIN:VCALENDAR', 'BEGIN:VTIMEZONE', 'BEGIN:DAYLIGHT', 'DTSTART:20070311T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU', 'END:DAYLIGHT', 'END:VTIMEZONE',
  ...[
    ['SUMMARY:Math\\, room 4\\; bring', '  a pen', 'UID:1', 'DTSTART;TZID="America/Toronto":20270315T090000', 'DTEND:20270315T101500', 'RRULE:FREQ=WEEKLY;BYDAY=MO,WE;UNTIL=20270430T000000Z', 'EXDATE:20270322T090000,20270324T090000', 'BEGIN:VALARM', 'SUMMARY:not this', 'END:VALARM'],
    ['SUMMARY:March break', 'UID:2', 'DTSTART;VALUE=DATE:20270312', 'DTEND;VALUE=DATE:20270322'], ['SUMMARY:Holiday', 'UID:3', 'DTSTART;VALUE=DATE:20270326', 'DTEND;VALUE=DATE:20270327'],
    ['SUMMARY:Every 3 days', 'UID:4', 'DTSTART:20270301T130000Z', 'RRULE:FREQ=DAILY;INTERVAL=3;COUNT=9'], ['SUMMARY:Second Friday', 'UID:5', 'DTSTART:20270108T200000', 'RRULE:FREQ=MONTHLY;BYDAY=2FR'], ['SUMMARY:Last Monday', 'UID:6', 'DTSTART:20270125T080000', 'DTEND:20270125T080500', 'RRULE:FREQ=MONTHLY;BYDAY=-1MO;INTERVAL=2'],
    ['SUMMARY:Rent', 'UID:7', 'DTSTART:20270131T080000', 'RRULE:FREQ=MONTHLY'], ['SUMMARY:Birthday', 'UID:8', 'DTSTART;VALUE=DATE:20200317', 'RRULE:FREQ=YEARLY'], ['SUMMARY:Odd weeks', 'UID:9', 'DTSTART:20270304T180000', 'RRULE:FREQ=WEEKLY;INTERVAL=2'],
    ['SUMMARY:Called off', 'UID:10', 'DTSTART:20270317T080000', 'STATUS:CANCELLED'], ['SUMMARY:Math moved', 'UID:1', 'RECURRENCE-ID:20270317T090000', 'DTSTART:20270317T140000'], ['UID:11', 'DTSTART:20270317T080000'], ['SUMMARY:', 'UID:12', 'DTSTART:20270318T233000', 'DTEND:20270320T010000'], ['SUMMARY:No start', 'UID:13']
  ].flatMap(e => ['BEGIN:VEVENT', ...e, 'END:VEVENT']), 'END:VCALENDAR'].join('\r\n');

export const questions = `What should I do first?|Give me a pep talk|Make my workout easier|another|next|ok|thanks|hi|good morning|hello there|
i want to die|I wanna kill myself|i dont want to be here|thinking about hurting myself|I wish i was dead|self harm|i want to disappear|better off without me|wat if i never wake up|i cut myself some slack today|i want to cut myself|
how do i lose weight|i havent eaten today|ive been starving myself|skipping lunch|binge watching a show|i binged again|am i too fat|calories in an apple|should i go on a diet|how much should i eat|
my chest hurts|chest pain|i cant breathe|i fainted at the gym|i hit my head|blacked out|
my knee hurts|sore muscles|my back is sore|it hurts|you hurt my feelings|i hurt myself|i hurt my ankle|this is killing me|sprained wrist|headache|
did i take my meds|i forgot my pills|can i take advil with coffee|vitamins|missed my medication|i feel sick|sick of homework|throwing up|i have a fever|
wat shud i do now|wut first|whats next|tmrw|what is tommorow like|wrkout|excercise|exersise tips|hw due|im tierd|im so stresed|need motivaton|studing for a test|i cant focus rn|idk what to do|pls help|
how do i do a squat|squat form|how to plank|side plank technique|explain dead bug|deadlift tips|how do push-ups work|proper lunge|what is a glute bridge|how to do shuttles|show me the sandbag drag|wall sit|how do i row|step ups how|jog|stretches|
easier squats|make plank easier|easier|too hard|lighter workout|harder|too easy|challenge me|i missed the gym|skip my workout|
plan my day|organize my time|whats on today|how is my day|am i busy tomorrow|summary|move everything to tomorrow|postpone it|its too much|i am overwhelmed|panic|
force test|how close am i|my results|rushes|sandbag lift|shuttle goal|drag target|warm up|how heavy|what weight should i use|i dont have a sandbag|no equipment|
i am sad|lonely|bad day|i miss him|i want to give up|i am a failure|tired|burnt out|cant sleep|insomnia|bedtime|procrastinating|lazy|i dont feel like it|bored of this|can i take a break|
study tips|quiz tomorrow|memorize notes|essay help|write an introduction|homework|when is my history essay due|when is the biology exam|how long until bmq|when is the concert|when is cadets|when is tutoring|dentist|laundry|when are my classes|groceries|water|move|meds|read chapter|
nervous about bmq|is the army hard|i am scared|resume|cv|find a job|interview tips|money|my goals|big picture|organized school life|habits|my score|how am i doing|did i beat yesterday|countdown|coming up|what time is it|whats the date|
i did it|i finished|all done|cadets|i am bored|tell me a joke|another one|something else|bear|how do i add a task|change the background|how to backup|import my calendar|resize a widget|how can i delete this|are you real|who are you|claude|help|what can you do|thx|love you|gn|good night|
asdf qwerty|what about pizza|why is the sky blue|??|a|times|yes|no|then what|Tom and Jerry`.replace(/\n/g, '').split('|').concat('', 'how '.repeat(120), 'What’s first?');
