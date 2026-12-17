// 🔥 10K streaks from Season 1: +5 a 10K day (+1 per 1,000, up to +15), every 7 days in a row +35, the Unbroken badge. node tools/test_steps_streak.js 4410
const { chromium } = require('playwright');
const PORT = process.argv[2] || 4410, URL = 'http://localhost:' + PORT + '/';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.route(/fonts\.(googleapis|gstatic)|api\.anthropic\.com|api\.github\.com/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.clock.install({ time: new Date('2027-01-19T16:00:00Z') });   // Tue Jan 19, 2027, 9 AM Arizona
  await p.goto(URL); await p.waitForTimeout(1500);
  await p.evaluate(() => { Local.set('me', 'chris'); ensureFamily();
    const set = (d, n) => put({ id: 'steps_chris_' + d, type: 'steps', member: 'chris', date: d, steps: n });
    set('2026-12-28', 12000); set('2026-12-29', 12000);   // The Passage: old rules
    for (let i = 0; i < 14; i++) set(addDays('2027-01-04', i), 12000);   // Jan 4–17: 14 days in a row
    render(); });
  const L = (a, z) => p.evaluate(([a, z]) => meritLedger('chris', a, z).filter(e => /👟|🔥/.test(e.label)).map(e => [e.date, e.label, e.pts]).sort((x, y) => x[0] < y[0] ? -1 : 1), [a, z]);
  const dec = await L('2026-12-28', '2026-12-29');
  ok(dec.length === 2 && dec.every(e => e[2] === 12), 'December keeps the old rate: 12,000 steps = +12 (' + JSON.stringify(dec.map(e => e[2])) + ')');
  const jan = await L('2027-01-04', '2027-01-17');
  const days = jan.filter(e => /👟/.test(e[1])), bonus = jan.filter(e => /🔥/.test(e[1]));
  ok(days.length === 14 && days.every(e => e[2] === 7), 'from Jan 4: 12,000 steps = +7 (5 + 2)');
  ok(bonus.length === 2 && bonus[0][0] === '2027-01-10' && bonus[1][0] === '2027-01-17' && bonus.every(e => e[2] === 35), 'the streak pays +35 on day 7 and day 14 (' + JSON.stringify(bonus) + ')');
  ok(/14 days in a row/.test(bonus[1][1]), 'the bonus says how long the streak is');
  ok(await p.evaluate(() => stepPts(30000, '2027-01-05') === 15 && stepPts(30000, '2026-12-20') === 20), 'the cap: +15 a day from Jan 4 (was +20)');
  // a gap starts a new streak; the run going now
  ok(await p.evaluate(() => stepStreak('chris') === 0), 'nothing on Jan 18 (yesterday), so no streak running now');
  ok(await p.evaluate(() => { put({ id: 'steps_chris_2027-01-18', type: 'steps', member: 'chris', date: '2027-01-18', steps: 9000 }); put({ id: 'steps_chris_2027-01-19', type: 'steps', member: 'chris', date: '2027-01-19', steps: 11000 }); return stepStreak('chris') === 1; }), 'a day under 10K breaks it; today starts a new one');
  ok(await p.evaluate(() => { put({ id: 'steps_chris_2027-01-18', type: 'steps', member: 'chris', date: '2027-01-18', steps: 10500 }); return stepStreak('chris') === 16; }), 'fixing a forgotten day heals the streak (16 in a row)');
  ok((await L('2027-01-04', '2027-01-19')).filter(e => /🔥/.test(e[1])).length === 2, 'day 16 pays nothing extra (next at 21)');
  // Unbroken badge
  ok(await p.evaluate(() => { const v = badgeValues('chris').find(x => x.key === 'streak'); return v && v.v >= 16 && v.tier === 1 && v.at[0] === '2027-01-10' && v.next === 21; }), 'Unbroken badge: Bronze reached on day 7 (Jan 10)');
  ok(await p.evaluate(() => { const v = badgeValues('sedona').find(x => x.key === 'streak'); return !v || v.v === 0; }), 'Pups have no steps streak');
  // the steps card
  await p.evaluate(() => go('goals')); await p.waitForTimeout(300);
  const card = await p.evaluate(() => { const c = document.querySelector('.steps-card'); return c ? c.innerText : ''; });
  ok(/🔥 7 in a row = \+35/.test(card) && /16 days in a row · 5 more for \+35/.test(card), 'the steps card shows the rule and the streak (' + (card.match(/🔥[^\n]*/) || [''])[0] + ')');
  await p.locator('.steps-card').screenshot({ path: process.env.SHOT || '/tmp/streak.png' });
  ok(errs.length === 0, 'no JS errors ' + JSON.stringify(errs));
  await b.close(); console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
