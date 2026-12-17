// Family-app smoke test for the Pack's storage and sync (stubbed api.github.com). Run: node tools/test_smoke.js 4410
const { chromium } = require('playwright');
const PORT = process.argv[2] || 4410, URL = 'http://localhost:' + PORT + '/';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch();
  let gist = { records: {} }, mode = 'ok';
  const stub = async ctx => ctx.route('https://api.github.com/gists/pg1', async route => { const r = route.request();
    if (mode === 'bad') return route.fulfill({ status: 401, body: '{}' });
    if (r.method() === 'PATCH') { gist = JSON.parse(JSON.parse(r.postData()).files['howler-pack.json'].content); return route.fulfill({ status: 200, body: '{}' }); }
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ files: { 'howler-pack.json': { content: JSON.stringify(gist) } } }) }); });
  const phone = async () => { const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); await ctx.route(/fonts\.(googleapis|gstatic)|api\.anthropic\.com/, r => r.abort()); await stub(ctx); const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); return p; };
  // 1. fresh start
  const a = await phone(); await a.goto(URL); await a.waitForTimeout(1500);
  ok(a.errs.length === 0 && await a.evaluate(() => KV.ok && Object.keys(DB.records).length >= 0), 'fresh start loads with no errors');
  await a.evaluate(() => { Local.set('me', 'chris'); ensureFamily(); Store.set('gist_id', 'pg1'); Store.set('gist_token', 't'); render(); });
  // 2. CRUD + persistence + sync
  await a.evaluate(() => put({ id: 'w_s1', type: 'workout', member: 'chris', date: AZ.today(), act: 'walk', min: 30, by: 'chris' }));
  await a.waitForTimeout(2500);
  ok(!!gist.records.w_s1, 'a workout reaches the Gist');
  await a.reload(); await a.waitForTimeout(2000);
  ok(await a.evaluate(() => !!rec('w_s1')), 'it survives a reload');
  await a.evaluate(() => del('w_s1')); await a.waitForTimeout(2500);
  await a.reload(); await a.waitForTimeout(2500);
  ok(await a.evaluate(() => !rec('w_s1')) && gist.records.w_s1 && gist.records.w_s1.deleted, 'deleted stays deleted after reload and sync (tombstone)');
  // 3. a second phone: merge, not overwrite
  gist.records.w_k1 = { id: 'w_k1', type: 'workout', member: 'kat', date: '2026-12-17', act: 'yoga', min: 20, by: 'kat', updatedAt: Date.now() };
  await a.evaluate(() => put({ id: 'w_c2', type: 'workout', member: 'chris', date: AZ.today(), act: 'bike', min: 45, by: 'chris' }));
  await a.evaluate(async () => { await Sync.pull(); }); await a.waitForTimeout(2500);
  ok(await a.evaluate(() => !!rec('w_k1') && !!rec('w_c2')) && !!gist.records.w_c2 && !!gist.records.w_k1, 'two phones merge: Kat\'s workout arrives and mine is kept');
  // bad token: loads from this phone, no crash
  mode = 'bad'; await a.reload(); await a.waitForTimeout(2500);
  ok(await a.evaluate(() => !!rec('w_c2')) && a.errs.length === 0, 'with a refused token the phone keeps its data and does not crash');
  mode = 'ok';
  // weigh-ins never in the Gist
  ok(!JSON.stringify(gist).includes('weighins'), 'no weigh-ins in the Gist');
  // 4/5. today is Arizona's; no sideways scroll at 390
  ok(await a.evaluate(() => AZ.today() === new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Phoenix' }).format(new Date())), 'today is the Arizona date');
  ok(await a.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no sideways scroll at 390 px');
  ok(a.errs.length === 0, 'no JS errors ' + JSON.stringify(a.errs));
  await b.close(); console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
