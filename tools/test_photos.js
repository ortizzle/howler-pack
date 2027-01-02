// 📷 Several workout screenshots at once: read in turn, halves joined, one list to check, nothing saved blind. Claude is stubbed.
// Run: python3 -m http.server 4410 (in the repo), then NODE_PATH=$(npm root -g) node tools/test_photos.js [folder for pictures]
const { chromium } = require('playwright'), fs = require('fs'), A = process.argv[2], OUT = A && fs.existsSync(A) ? A : null;
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true }), p = await ctx.newPage();
  let bad = 0; const ok = (n, v, x) => { if (!v) bad++; console.log((v ? 'ok   ' : 'FAIL ') + n + (v ? '' : ' ' + JSON.stringify(x))); }, errs = []; p.on('pageerror', e => errs.push(e.message));
  let answers = [], calls = 0, hold = 0;
  await ctx.route(/fonts\.(googleapis|gstatic)|api\.github\.com/, r => r.abort());
  await ctx.route(/api\.anthropic\.com/, async r => { calls++; const a = answers.shift(); if (hold) await new Promise(z => setTimeout(z, hold)); if (typeof a === 'number') return r.fulfill({ status: a, body: '{}' });
    r.fulfill({ contentType: 'application/json', body: JSON.stringify({ stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify({ workouts: a }) }] }) }).catch(() => {}); });
  const w = ms => p.waitForTimeout(ms || 300), shot = n => OUT ? p.screenshot({ path: OUT + '/' + n + '.png' }) : null, text = s => p.evaluate(s => { const e = [...document.querySelectorAll(s)].pop(); return e ? e.innerText : ''; }, s);
  const wk = o => Object.assign({ activity: 'tread', minutes: 30, title: '', date: null, mph: null, incline: null, watts: null, miles: null, kj: null, cadence: null, resistance: null, elev: null, hr: null, hrMax: null, kcal: null, cls: null, felt: null }, o);
  const png = fs.readFileSync(__dirname + '/../icon-192.png'), files = n => Array.from({ length: n }, (_, i) => ({ name: i + '.png', mimeType: 'image/png', buffer: png }));
  const clean = () => p.evaluate(() => { document.querySelectorAll('.modal-back,.cheer-toast').forEach(x => x.remove()); all('workout').forEach(x => del(x.id)); });
  const pick = async (n, a) => { answers = a; calls = 0; await p.evaluate(() => openLog()); await p.locator('.modal input[type=file]').setInputFiles(files(n)); };
  const count = () => p.evaluate(() => all('workout').length), list = '.modal-back:last-of-type .log-body';
  await p.goto('http://localhost:4410/'); await w(1000);
  await p.evaluate(() => { Local.set('me', 'chris'); ensureFamily(); Store.set('anthropic_key', 'test'); render(); }); if (!(await p.evaluate(() => !!getKey()))) await p.evaluate(() => { localStorage.setItem('pack_anthropic_key', JSON.stringify('test')); });
  const day = n => p.evaluate(n => addDays(AZ.today(), n), n), d1 = await day(-3), d2 = await day(-1);
  // five photos: a page in two halves, a failure, an undated one, a stretch
  await pick(5, [[wk({ title: '30 min Hike', date: d1, cls: 'hike', mph: 3.5, incline: 8, kcal: 300 })], 500, [wk({ minutes: 0, cls: 'hike', kcal: 300, hr: 120, elev: 600 })], [wk({ activity: 'bike', minutes: 20, title: '20 min Ride', kj: 200 })], [wk({ activity: 'stretch', minutes: 10, title: 'Full Body Stretch', date: d2 })]]);
  await p.waitForSelector('.rd-row'); let t = await text('.modal .log-body'); await shot('list');
  ok('five reads, three workouts', calls === 5 && (await p.$$('.rd-row')).length === 3, [calls, t]); ok('two halves put together', /from 2 photos/.test(t) && /♥ 120/.test(t) && /3.5 mph/.test(t), t);
  ok('no date means today, in one day box', /Today · 20 min/.test(t) && /No date on 1 of these/.test(t) && (await p.$$('.rd-date input')).length === 1 && (await p.inputValue('.rd-date input')) === await day(0), t); ok('the failure is shown', /1 photo didn/.test(t), t); ok('nothing saved yet', await count() === 0);
  ok('44 px buttons, no sideways scroll', await p.evaluate(() => [...document.querySelectorAll('.modal button:not(.modal-x), .rd-date input')].every(x => x.getBoundingClientRect().height >= 44) && document.documentElement.scrollWidth <= innerWidth), await p.evaluate(() => [...document.querySelectorAll('.modal button')].map(x => [x.innerText, x.getBoundingClientRect().height])));
  // log one on top of the list
  await p.locator('.rd-open', { hasText: 'Hike' }).click(); await w(); ok('opens the check card', (await p.inputValue('.ck-min')) === '30'); await p.locator('.log-go').click(); await w(900);
  let r = await p.evaluate(() => all('workout')[0]); ok('saved on its own day with both halves\' numbers', r && r.date === d1 && r.detail.hr === 120 && r.detail.mph === 3.5, r); ok('ticked off the list', /✓ Logged/.test(await p.evaluate(() => document.querySelector('.rd-row.done').innerText)));
  await p.evaluate(() => document.querySelectorAll('.cel-back').forEach(x => x.remove()));
  // opening one and closing it loses nothing
  await p.locator('.rd-open', { hasText: 'Ride' }).click(); await w(); ok('the sheet opens on today and says so', /No date on the photo, so it says today/.test(await text('.check-card'))); await shot('gap'); await p.locator('.modal-x').last().click(); await w(); ok('the list is still there', (await p.$$('.rd-row')).length === 3);
  await p.fill('.rd-date input', d2); await w(); ok('a day set in the list sticks', (await p.inputValue('.rd-date input')) === d2 && !/Today/.test(await text('.modal .log-body')) && await count() === 1);
  // try the failed one again
  answers = [[wk({ activity: 'yoga', minutes: 15, title: 'Yoga Flow', date: d2 })]]; await p.getByText('Try again').click(); await p.waitForFunction(() => document.querySelectorAll('.rd-row').length === 4); t = await text('.modal .log-body'); ok('retry adds it, keeps the rest and the day', (await p.inputValue('.rd-date input')) === d2 && /Yoga/.test(t) && /✓ Logged/.test(t) && !/didn/.test(t) && calls === 6, [calls, t]);
  await p.locator('.modal-x').last().click(); await w(); await p.getByText('Back to the list').click(); await w(); ok('closed by mistake: back to the list', (await p.$$('.rd-row')).length === 4);
  ok('the one already logged is known', await p.evaluate(() => { const x = all('workout')[0]; return x.member === 'chris'; }));
  // joining rules
  const rows = a => p.evaluate(a => readRows(a.map(([photo, w]) => ({ photo, w }))).length, a), ride = o => wk(Object.assign({ activity: 'bike', minutes: 20, cls: 'ride' }, o));
  ok('different numbers stay apart', await rows([[0, ride({ title: 'A', kj: 200 })], [1, ride({ title: 'A', kj: 230 })]]) === 2); ok('different days stay apart', await rows([[0, ride({ title: 'A', date: d1 })], [1, ride({ title: 'A', date: d2 })]]) === 2);
  ok('two on one photo stay apart', await rows([[0, ride({ title: 'A' })], [0, ride({ title: 'A' })]]) === 2); ok('overlapping history lists join', await rows([[0, ride({ title: 'A', date: d1 })], [0, ride({ title: 'B', date: d2 })], [1, ride({ title: 'B', date: d2 })]]) === 2);
  ok('last year\'s date is stepped back', await p.evaluate(() => { const f = addDays(AZ.today(), 300), d = readDate({ date: f }), t2 = addDays(AZ.today(), 2); return d === (+f.slice(0, 4) - 1) + f.slice(4) && readDate({ date: t2 }) === null; }));
  // unsure pairs are offered, not joined; split works
  await clean(); await pick(2, [[ride({ title: 'Morning Ride', date: d1, kj: 200 })], [ride({ title: 'Bike', hr: 130 })]]); await p.waitForSelector('.rd-row'); ok('an unsure pair is only offered', (await p.$$('.rd-row')).length === 2); await p.getByText('🤝 Combine').click(); ok('combined on a tap', (await p.$$('.rd-row')).length === 1); await p.getByText('They\'re different').click(); ok('and split again', (await p.$$('.rd-row')).length === 2);
  // several undated ones all land on the chosen day, and saving keeps it
  await clean(); await pick(3, [[ride({ title: 'R1', kj: 200 })], [wk({ activity: 'yoga', title: 'Y1' })], [wk({ activity: 'stretch', minutes: 10, title: 'S1' })]]); await p.waitForSelector('.rd-row'); await w(); await shot('today');
  ok('three undated, all today', ((await text('.modal .log-body')).match(/Today ·/g) || []).length === 3 && /No dates on these/.test(await text('.modal .log-body')));
  await p.locator('.rd-open', { hasText: 'R1' }).click(); await w(); await p.locator('.log-go').click(); await w(900); ok('saved as today', await p.evaluate(() => all('workout').length === 1 && all('workout')[0].date === AZ.today())); await p.evaluate(() => document.querySelectorAll('.cel-back').forEach(x => x.remove()));
  await p.fill('.rd-date input', d2); await w(); await p.locator('.rd-open', { hasText: 'Y1' }).click(); await w(); await p.locator('.log-go').click(); await w(900); ok('the changed day is the one saved', await p.evaluate(d => all('workout').some(x => x.act === 'yoga' && x.date === d), d2), await p.evaluate(() => all('workout').map(x => [x.act, x.date])));
  await p.evaluate(() => document.querySelectorAll('.cel-back').forEach(x => x.remove()));
  // the order a day is logged in never changes its total, once there are 3 earlier workouts (before that, a Pup's "longest outing" can't pay) (over the cap, a stretch, a shared one), for a parent or a Pup
  const ord = await p.evaluate(() => { const res = {}, ids = []; for (const id of ['chris', 'river']) { const sets = [[['tread', 45, { cls: 'run', mph: 6 }], ['bike', 30, { cls: 'ride', watts: 150 }], ['stretch', 15, {}], ['walk', 20, {}, 'g1']], [['walk', 14, {}], ['stretch', 20, {}], ['mind', 20, {}]]]; res[id] = sets.map(set => { const out = new Set(), perm = a => a.length < 2 ? [a] : a.flatMap((x, i) => perm(a.filter((_, j) => j !== i)).map(r => [x].concat(r)));
    perm(set.filter(x => ACT[x[0]])).forEach(o => { all('workout').forEach(x => del(x.id)); [1, 2, 3].forEach(n => put({ id: 'h' + n, type: 'workout', member: id, by: id, date: addDays(AZ.today(), -n), act: 'walk', min: 20, detail: {}, felt: 'normal', createdAt: n, deleted: false })); o.forEach(([act, min, detail, group], i) => { put({ id: 'o' + i, type: 'workout', member: id, by: id, date: AZ.today(), act, min, detail, felt: 'normal', group, createdAt: 1000 + i, deleted: false }); if (group) put({ id: 'ok' + i, type: 'workout', member: 'kat', by: id, date: AZ.today(), act, min, detail, felt: 'normal', group, createdAt: 1000 + i, deleted: false }); }); out.add(score(id).year); ids.push(score(id).ledger.some(e => /Longest/.test(e.label))); }); return [...out]; }); } res.longest = [[ids.some(Boolean) ? 1 : 0]]; return res; });
  console.log('     orders:', JSON.stringify(ord)); ok('any order, same Laurels', Object.values(ord).every(a => a.every(x => x.length === 1 && x[0] > 0)), ord);
  // closing while reading stops paying for reads
  await clean(); hold = 500; await pick(4, [[ride()], [ride()], [ride()], [ride()]]); await p.waitForSelector('.reading'); ok('says which one', /READING 1 OF 4/.test(await text('.reading'))); await shot('reading'); await p.locator('.modal-x').last().click(); await w(1500); ok('closing stops the rest', calls === 1 && !(await p.$('.rd-row')), calls); hold = 0;
  // a refused key stops at once; one photo works as before
  await clean(); await pick(3, [401, [ride()], [ride()]]); await p.waitForSelector('.rd-fails'); ok('a refused key stops at once', calls === 1, calls); await shot('failed');
  await clean(); await pick(1, [[ride({ title: 'Solo Ride', date: d2, kj: 210 })]]); await p.waitForSelector('.check-card'); ok('one photo fills the sheet as before', /Read from your photo/.test(await text('.check-card')) && !(await p.$('.ck-gap')));
  // shared together from the gallery, through the service worker
  await clean(); await p.evaluate(() => navigator.serviceWorker.ready); await p.reload(); await w(1200); ok('the service worker is on', await p.evaluate(() => !!navigator.serviceWorker.controller));
  answers = [[ride({ title: 'One', date: d1 })], [wk({ activity: 'yoga', title: 'Two', date: d2 })], [wk({ activity: 'walk', title: 'Three', date: d2 })]]; calls = 0;
  await p.evaluate(async () => { const bl = await (await fetch('icon-192.png')).blob(), dt = new DataTransfer(); [1, 2, 3].forEach(i => dt.items.add(new File([bl], i + '.png', { type: 'image/png' }))); const f = document.createElement('form'); f.method = 'POST'; f.action = './share-target'; f.enctype = 'multipart/form-data'; const i = document.createElement('input'); i.type = 'file'; i.name = 'image'; i.multiple = true; i.files = dt.files; f.appendChild(i); document.body.appendChild(f); f.submit(); });
  await p.waitForSelector('.rd-row', { timeout: 15000 }).catch(() => {}); ok('three shared, three listed', calls === 3 && (await p.$$('.rd-row')).length === 3, calls); ok('shared photos are cleared', await p.evaluate(async () => (await (await caches.open('pack-share')).keys()).length) === 0);
  ok('no errors', !errs.length, errs); console.log(bad ? bad + ' FAILED' : 'all passed'); await b.close(); process.exit(bad ? 1 : 0);
})();
