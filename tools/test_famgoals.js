// 📜 Past family goals, the freeze on the 3rd, and last month as the baseline.
// Run: python3 -m http.server 4410 (in the repo), then NODE_PATH=$(npm root -g) node tools/test_famgoals.js [folder for pictures]
const { chromium } = require('playwright'), fs = require('fs'), A = process.argv[2], OUT = A && fs.existsSync(A) ? A : null;
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }), p = await ctx.newPage();
  let bad = 0; const ok = (n, v, x) => { if (!v) bad++; console.log((v ? 'ok   ' : 'FAIL ') + n + (v ? '' : ' ' + JSON.stringify(x))); }, errs = []; p.on('pageerror', e => errs.push(e.message));
  await ctx.route(/fonts\.(googleapis|gstatic)|api\.anthropic\.com|api\.github\.com/, r => r.abort());
  const w = ms => p.waitForTimeout(ms || 250), shot = n => OUT ? p.screenshot({ path: OUT + '/' + n + '.png' }) : null, text = s => p.evaluate(s => { const e = document.querySelector(s); return e ? e.innerText : ''; }, s);
  const close = () => p.evaluate(() => document.querySelectorAll('.cel-back,.modal-back,.cheer-toast').forEach(x => x.remove()));
  await p.clock.install({ time: new Date('2027-01-02T16:00:00Z') });   // Sat Jan 2, 9 AM Arizona
  await p.goto('http://localhost:4410/'); await w(1200);
  const mins = { chris: 60, kat: 50, sedona: 40, river: 35 };   // 32 days: 1,920 / 1,600 / 1,280 / 1,120 = 5,920
  await p.evaluate(mins => { Local.set('me', 'chris'); ensureFamily();
    const l = []; for (let i = 0; i < 32; i++) Object.keys(mins).forEach(id => { const d = addDays('2026-11-30', i); l.push({ id: 'w_' + id + i, type: 'workout', member: id, by: id, act: 'walk', min: mins[id], date: d, group: null, detail: null, felt: 'normal' }); });
    l.push({ id: 'q_fam_2026-12', type: 'quest', kind: 'total', monthly: true, members: memberIds(), from: '2026-11-30', to: '2026-12-31', by: 'chris', title: 'Family goal for December', target: 5700, prize: 'Ice cream' });
    putMany(l); syncQuestAwards(); go('pack'); }, mins); await w(500); await close();
  let c = await text('.famgoal-card');
  ok('baseline from December', /December: 5,920 of 5,700 min, about 185 a day/.test(c.replace(/\s+/g, ' ')), c); ok('suggests 5% more', /Suggested: 6,000 minutes, last month/.test(c), c);
  await p.locator('.fg-picks .chip-btn').nth(0).click(); ok('a pick fills the box', await p.inputValue('.fg-set input') === '5700', await p.inputValue('.fg-set input'));
  if (OUT) { await p.evaluate(() => document.querySelector('.famgoal-card').scrollIntoView()); await shot('set'); }
  await p.locator('.fg-set .btn-primary').click(); await w(400); await p.locator('.fg-more summary').click(); ok('also under Change the target', /December: 5,920/.test(await text('.fg-more')));
  await p.click('.famgoal-card .fp-open'); await w(); let m = (await text('.fam-past')).replace(/\s+/g, ' '); await shot('past');
  ok('the result', /December 2026 · 🎉 made it/.test(m) && /5,920 of 5,700 min · 104%/.test(m) && /Ice cream/.test(m), m);
  ok('not final yet', /Final at noon on Sun/.test(m), m);
  const match = () => p.evaluate(() => { const q = rec('q_fam_2026-12'), st = questStatus(q); return famPeople(q).map(x => [x.id, famEarned(x, st.done), all('award').filter(a => a.member === x.id && a.id.startsWith('aw_quest_' + q.id + '_')).reduce((s, a) => s + a.pts, 0)]); });
  let e = await match(); ok('Laurels shown = Laurels paid', e.every(x => x[1] === x[2] && x[1] > 0) && e.every(x => m.includes('+' + x[1] + ' 🌿')), e);
  ok('44 px buttons, no sideways scroll', await p.evaluate(() => [...document.querySelectorAll('.fam-past button, .famgoal-card button')].every(x => !x.offsetParent || x.getBoundingClientRect().height >= 44) && document.documentElement.scrollWidth <= innerWidth));
  // the freeze
  await p.evaluate(() => writeFamResults()); ok('nothing frozen on the 2nd', !(await p.evaluate(() => rec('famres_2026-12'))));
  await p.clock.setFixedTime(new Date('2027-01-03T20:00:00Z')); await p.evaluate(() => { writeFamResults(); syncQuestAwards(); });
  ok('frozen on the 3rd after noon', await p.evaluate(() => { const f = rec('famres_2026-12'); return !!f && f.sum === 5920 && f.people.length === 4; }), await p.evaluate(() => rec('famres_2026-12')));
  await p.evaluate(() => { for (let i = 0; i < 20; i++) del('w_river' + i); writeFamResults(); syncQuestAwards(); });
  const e2 = await match(); ok('later edits change nothing', JSON.stringify(e2) === JSON.stringify(e) && await p.evaluate(() => questStatus(rec('q_fam_2026-12')).sum === 5920), e2);
  // a second, missed month; a Pup's view
  await p.clock.setFixedTime(new Date('2027-02-05T20:00:00Z')); await close();
  await p.evaluate(() => { putMany(Array.from({ length: 20 }, (_, i) => ({ id: 'j' + i, type: 'workout', member: 'sedona', by: 'sedona', act: 'walk', min: 30, date: addDays('2027-01-02', i), group: null, detail: null }))); writeFamResults(); Local.set('me', 'river'); go('pack'); }); await w(400); await close();
  c = await text('.famgoal-card'); ok('a Pup sees past goals, not the numbers to set', /Past family goals/.test(c) && !/Same pace/.test(c), c);
  await p.click('.famgoal-card .fp-open'); await w(); m = await text('.fam-past'); await shot('two'); ok('two months listed, the missed one says so', (await p.$$('.fp-row')).length === 2 && /not reached/.test(m) && /min short/.test(m), m);
  await p.locator('.fp-row', { hasText: 'December' }).click(); m = await text('.fam-past'); ok('tap to switch', /made it/.test(m) && /Final\./.test(m), m);
  ok('kid safe', !/weight|pound|lbs?\b|calor|food/i.test(m), m);
  await close(); await p.evaluate(() => openMonthReview('2026-12')); await p.getByText('December\'s family goal').click(); await w(); ok('Month in review links to it', /December 2026/.test(await text('.fp-h')));
  ok('no errors', !errs.length, errs); console.log(bad ? bad + ' FAILED' : 'all passed'); await b.close(); process.exit(bad ? 1 : 0);
})();
