// 🤝 Two entries for one workout become one shared workout.
// Run: python3 -m http.server 4410 (in the repo), then NODE_PATH=$(npm root -g) node tools/test_combine.js [folder for pictures]
const { chromium } = require('playwright'), OUT = process.argv[2];
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }), p = await ctx.newPage();
  let bad = 0; const ok = (n, v, x) => { if (!v) bad++; console.log((v ? 'ok   ' : 'FAIL ') + n + (v ? '' : ' ' + JSON.stringify(x))); }, errs = []; p.on('pageerror', e => errs.push(e.message));
  const w = ms => p.waitForTimeout(ms || 250), shot = n => OUT ? p.screenshot({ path: OUT + '/' + n + '.png' }) : null;
  const set = async (list, me) => { await p.evaluate(([list, me]) => { document.querySelectorAll('.cel-back,.modal-back,.cheer-toast').forEach(x => x.remove()); Local.set('me', me || 'chris'); all('workout').filter(x => x.date === AZ.today()).forEach(x => del(x.id)); Local.set('combine_no', {}); Local.set('seen', {});
    list.forEach((x, i) => put(Object.assign({ type: 'workout', felt: 'normal', date: AZ.today(), group: null, by: x.member, title: null, note: null, detail: null, createdAt: Date.now() + i }, x))); go('today'); }, [list, me]); await w(); };
  const now = () => p.evaluate(() => all('workout').filter(x => x.date === AZ.today()).sort((a, b) => a.member < b.member ? -1 : 1)), card = () => p.evaluate(() => { const e = document.querySelector('.dup-card'); return e ? e.innerText : ''; });
  const open = async id => { await p.evaluate(i => { document.querySelectorAll('.modal-back').forEach(x => x.remove()); openLog({ edit: rec(i) }); }, id); await w(); }, btn = () => p.$('.cmb-open');
  await p.goto('http://localhost:4410/'); await w(800); await p.getByText('Just look around with sample data').click(); await w(1500);
  // the real case: Kat's own stretch with better details, mine, and the copy I added for Kat
  const real = [{ id: 'k1', member: 'kat', act: 'stretch', min: 12, title: 'Hips & Hamstrings', note: 'kats note', detail: { hr: 88, kcal: 40 } }, { id: 'c1', member: 'chris', act: 'stretch', min: 10, group: 'G', note: 'my note', felt: 'easy', detail: { hr: 101 } }, { id: 'k2', member: 'kat', by: 'chris', act: 'stretch', min: 10, group: 'G' }];
  await set(real); ok('Needs you asks', /Kat has two today/.test(await card()), await card());
  if (OUT) { await p.evaluate(() => document.querySelector('.dup-card').scrollIntoView({ block: 'center' })); await shot('card'); }
  await p.click('.dup-card .btn-primary'); await w(); await shot('combine');
  ok('Kat\'s fuller details are picked first', /Hips/.test(await p.textContent('.cmb-src .on')));
  const small = await p.$$eval('.combine button', l => l.filter(e => e.getBoundingClientRect().height < 44).map(e => e.innerText)); ok('44 px buttons', !small.length, small);
  ok('no sideways scroll', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await p.getByText('🤝 Combine them').click(); await w(); let t = await now(), c = t[0], k = t[1];
  ok('one each, one group', t.length === 2 && c.id === 'c1' && k.id === 'k1' && c.group && c.group === k.group, t);
  ok('shared facts are Kat\'s', c.min === 12 && k.min === 12 && c.title === 'Hips & Hamstrings' && c.by === 'kat', c);
  ok('each keeps their own heart rate, feel and notes', c.detail.hr === 101 && !c.detail.kcal && c.note === 'my note' && c.felt === 'easy' && k.detail.hr === 88 && k.note === 'kats note', t);
  ok('both earn Together', await p.evaluate(() => ['chris', 'kat'].every(i => dayLaurels(i, AZ.today()).lines.some(e => /^Together with/.test(e.label)))));
  ok('no more asking, and not "Added for you"', !(await card()) && !(await p.evaluate(() => !!newForYou())));
  await p.getByText('See points').click(); await p.getByText('Undo the change').click(); await w(); t = await now(); ok('Undo brings all three back', t.length === 3 && t.find(x => x.id === 'c1').group === 'G' && t.find(x => x.id === 'c1').min === 10 && !!t.find(x => x.id === 'k2'), t);
  // keep mine instead, from Kat's phone, out of the locked sheet
  await set(real, 'kat'); await open('k2'); ok('a locked copy has the button', !!(await btn())); await p.click('.cmb-open'); await w(); await p.locator('.cmb-src .chip-btn', { hasText: 'Chris' }).click(); await p.getByText('🤝 Combine them').click(); await w(); t = await now();
  ok('picking Chris\'s details works', t.length === 2 && t.every(x => x.min === 10 && x.by === 'chris') && t[1].detail.hr === 88 && t[1].note === 'kats note', t);
  // each logged their own, nothing shared: button, no prompt
  const two = [{ id: 'a', member: 'chris', act: 'strength', min: 20 }, { id: 'b', member: 'kat', act: 'strength', min: 22, pelotonId: 'x', peloton: { min: 22, detail: {} } }, { id: 'r', member: 'river', act: 'strength', min: 60 }];
  await set(two); ok('two solo entries: no prompt', !(await card())); await open('a'); await p.click('.cmb-open'); await w(); ok('only the alike one is on', (await p.$$('.cmb-unit.on')).length === 1 && (await p.$$('.cmb-unit')).length === 2);
  await p.locator('.cmb-src .chip-btn', { hasText: 'Mine' }).click(); await p.getByText('🤝 Combine them').click(); await w(); t = await now(); ok('linked; Peloton\'s minutes stay', t.length === 3 && t[0].group === t[1].group && t[0].min === 20 && t[1].min === 22 && !t[2].group, t);
  // what must not combine
  await set([{ id: 'a', member: 'chris', act: 'yoga', min: 10 }, { id: 'b', member: 'chris', act: 'yoga', min: 10 }]); await open('a'); ok('my own two solo classes: no button', !(await btn()) && !(await card()));
  await set([{ id: 'a', member: 'chris', act: 'tread', min: 20 }, { id: 'b', member: 'kat', act: 'tread', min: 20 }]); await open('a'); ok('the Tread: no button', !(await btn()));
  await set(real, 'river'); await open('k1'); ok('Pups: no button, no prompt', !(await btn()) && !(await card()));
  // dismissing, and "A new one"
  await set(real); await p.getByText('They\'re different').click(); await w(); ok('They\'re different hides it', !(await card()));
  await set([{ id: 'c1', member: 'chris', act: 'walk', min: 30, group: 'G' }, { id: 'k2', member: 'kat', by: 'chris', act: 'walk', min: 30, group: 'G' }], 'kat');
  await p.evaluate(() => openLog({ act: 'walk', min: 30 })); await w(); await p.click('.log-go'); await w(400); await p.getByText('A new one · log it').click(); await w(500); ok('A new one is never asked about again', (await now()).length === 3 && !(await p.evaluate(() => !!dupPrompt())), await now());
  // adding someone who already has it
  await set([{ id: 'a', member: 'chris', act: 'mobility', min: 15 }, { id: 'b', member: 'kat', act: 'mobility', min: 15 }]); await open('a'); await p.locator('.join-chips .chip-btn', { hasText: 'Kat' }).click(); await p.getByText('Save changes').click(); await w(400);
  await p.getByText('Same one · combine them').click(); await w(); ok('Already logged? leads here', !!(await p.$('.combine'))); await p.getByText('🤝 Combine them').click(); await w(); t = await now(); ok('and combines', t.length === 2 && t[0].group && t[0].group === t[1].group, t);
  ok('no errors', !errs.length, errs); await b.close(); console.log(bad ? bad + ' FAILED' : 'all pass'); process.exit(bad ? 1 : 0);
})();
