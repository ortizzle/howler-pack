// Peloton floor classes can be shared, and someone can be added to a workout later. The Tread and Bike stay solo.
// Run: python3 -m http.server 4410 (in the repo), then NODE_PATH=$(npm root -g) node tools/test_together.js [folder for pictures]
const { chromium } = require('playwright'), OUT = process.argv[2];
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }), p = await ctx.newPage();
  let bad = 0; const ok = (n, v, x) => { if (!v) bad++; console.log((v ? 'ok   ' : 'FAIL ') + n + (v ? '' : ' ' + JSON.stringify(x))); }, errs = []; p.on('pageerror', e => errs.push(e.message));
  const w = ms => p.waitForTimeout(ms), sheet = async (o, me) => { await p.evaluate(([o, me]) => { document.querySelectorAll('.cel-back,.modal-back,.cheer-toast').forEach(x => x.remove()); Local.set('me', me || 'chris'); openLog(o.edit ? { edit: rec(o.edit) } : o); }, [o, me]); await w(150); };
  const asks = () => p.evaluate(() => /With anyone\?/.test(document.querySelector('.log-body').textContent)), joins = () => p.evaluate(() => !!document.querySelector('.join-chips'));
  const today = act => p.evaluate(a => all('workout').filter(x => x.act === a && x.date === AZ.today()).map(x => ({ id: x.id, m: x.member, g: x.group, min: x.min, d: x.detail, note: x.note })), act);
  const log = async () => { await p.click('.log-go'); await w(300); };
  await p.goto('http://localhost:4410/'); await w(800); await p.getByText('Just look around with sample data').click(); await w(1500);
  await p.evaluate(() => all('workout').filter(x => x.date === AZ.today()).forEach(x => del(x.id)));
  for (const a of ['tread', 'bike']) { await sheet({ act: a }); ok(a + ' stays solo', !(await asks())); }
  for (const a of ['strength', 'yoga', 'stretch', 'meditate', 'bootcamp', 'cardio', 'mobility']) { await sheet({ act: a }); ok(a + ' asks With anyone?', await asks()); }
  // a shared strength class
  await sheet({ act: 'strength', min: 20, detail: { hr: 130, kcal: 150 } }); await p.locator('.log-body .chip-btn.who', { hasText: 'Kat' }).click();
  if (OUT) { await p.evaluate(() => document.querySelector('.crew-note').scrollIntoView({ block: 'center' })); await p.screenshot({ path: OUT + '/with.png' }); }
  await log(); let t = await today('strength'); const c = t.find(x => x.m === 'chris'), k = t.find(x => x.m === 'kat');
  ok('both get it, in one group', t.length === 2 && c.g && c.g === k.g, t); ok('heart rate and calories stay on mine', c.d.hr === 130 && !(k.d || {}).hr && !(k.d || {}).kcal, t);
  ok('Together points for both', await p.evaluate(() => ['chris', 'kat'].every(i => dayLaurels(i, AZ.today()).lines.some(e => /^Together with/.test(e.label)))));
  // the other person logs the same class from their own phone
  await sheet({ act: 'strength', min: 22 }, 'kat'); await log(); ok('Kat logging the same class is asked', !!(await p.$('.dupe-check')));
  await sheet({ act: 'strength', min: 45 }, 'kat'); await log(); ok('a clearly different class is not', (await today('strength')).length === 3);
  // two solo floor classes of the same length are normal
  for (let i = 0; i < 2; i++) { await sheet({ act: 'yoga', min: 10 }, 'kat'); await log(); } ok('two solo classes in a day need no question', (await today('yoga')).length === 2);
  // add someone later
  await sheet({ act: 'cardio', min: 30 }); await log(); const id = (await today('cardio'))[0].id;
  await p.evaluate(i => put(Object.assign({}, rec(i), { note: 'my knee', detail: { hr: 140 }, pelotonId: 'x1', peloton: { min: 30, detail: {} } })), id);
  const yr = () => p.evaluate(() => score('chris', currentSeason()).year), y0 = await yr();
  await sheet({ edit: id }); ok('editing offers Did anyone join you?', await joins()); await p.locator('.join-chips .chip-btn', { hasText: 'River' }).click();
  ok('the preview counts both', /River/.test(await p.textContent('.log-preview')));
  if (OUT) { await p.evaluate(() => document.querySelector('.join-chips').scrollIntoView({ block: 'center' })); await p.screenshot({ path: OUT + '/join.png' }); }
  await p.getByText('Save changes').click(); await w(300); t = await today('cardio'); const r = t.find(x => x.m === 'river'), m = t.find(x => x.m === 'chris');
  ok('River is added to the same group', t.length === 2 && r.g === m.g && m.id === id && r.min === 30, t); ok('no heart rate or notes on River\'s copy', !(r.d || {}).hr && !r.note, r);
  ok('the Peloton link stays on mine only', await p.evaluate(([a, b]) => rec(a).pelotonId === 'x1' && !rec(b).pelotonId && !rec(b).peloton, [id, r.id]));
  ok('mine earns +5 Together', (await yr()) - y0 === 5, [y0, await yr()]); ok('no temporary records left', await p.evaluate(() => !Object.keys(DB.records).some(k => k.startsWith('__'))));
  await sheet({ edit: id }); ok('already shared: not offered again', !(await joins()));
  await sheet({ edit: r.id }, 'river'); ok('someone else\'s copy: not offered', !(await joins()));
  await sheet({ act: 'yoga' }); await p.evaluate(() => 0);
  // undo from See points
  await sheet({ act: 'mobility', min: 15 }); await log(); const mo = (await today('mobility'))[0].id; await sheet({ edit: mo }); await p.locator('.join-chips .chip-btn', { hasText: 'Kat' }).click(); await p.getByText('Save changes').click(); await w(300);
  await p.getByText('See points').click(); await p.getByText('Undo the change').click(); await w(200); t = await today('mobility'); ok('Undo removes the copy', t.length === 1 && !t[0].g, t);
  // adding someone who already has it
  await p.evaluate(() => put({ id: 'kx', type: 'workout', member: 'kat', by: 'kat', act: 'mobility', min: 15, felt: 'normal', date: AZ.today(), createdAt: Date.now() }));
  await sheet({ edit: mo }); await p.locator('.join-chips .chip-btn', { hasText: 'Kat' }).click(); await p.getByText('Save changes').click(); await w(300); ok('adding someone who has it asks first', !!(await p.$('.dupe-check')));
  await p.getByText('Same one · don\'t add').click(); await w(200); ok('Same one adds nothing', (await today('mobility')).length === 2);
  await p.evaluate(() => put({ id: 'tr', type: 'workout', member: 'chris', by: 'chris', act: 'tread', min: 20, felt: 'normal', date: AZ.today(), createdAt: Date.now() })); await sheet({ edit: 'tr' }); ok('no adding people to a Tread', !(await joins()));
  ok('no errors', !errs.length, errs); await b.close(); console.log(bad ? bad + ' FAILED' : 'all pass'); process.exit(bad ? 1 : 0);
})();
