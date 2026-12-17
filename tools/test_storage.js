// The Pack keeps workouts and sync keys when the shared localStorage is full (Dec 17, 2026), and keeps
// writing pack_data for Fuel and Stitch while there's room. Run: python3 -m http.server 4410, then node tools/test_storage.js 4410
const { chromium } = require('playwright');
const PORT = process.argv[2] || 4410, URL = 'http://localhost:' + PORT + '/';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const fill = () => { let i = 0; const big = 'x'.repeat(100000); try { while (true) localStorage.setItem('filler_' + i++, big); } catch (e) {} try { while (true) localStorage.setItem('fills_' + i++, 'x'.repeat(500)); } catch (e) {} };
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Phoenix' }).format(new Date());
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 412, height: 900 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/fonts\.(googleapis|gstatic)|api\.github\.com|api\.anthropic\.com/, r => r.abort());
  await p.goto(URL); await p.waitForTimeout(300);
  // an existing phone: its records in pack_data
  await p.evaluate(d => { localStorage.setItem('pack_me', JSON.stringify('river')); localStorage.setItem('pack_data', JSON.stringify({ records: { w_old: { id: 'w_old', type: 'workout', member: 'river', date: d, act: 'walk', min: 20, updatedAt: 1 } } })); }, await p.evaluate(today));
  await p.reload(); await p.waitForTimeout(2000);
  ok(await p.evaluate(() => KV.ok && !!rec('w_old') && !!(KV.mem.data && KV.mem.data.records.w_old)), 'existing records load and are copied into IndexedDB');
  ok(await p.evaluate(() => { put({ id: 'w_room', type: 'workout', member: 'river', date: AZ.today(), act: 'play', min: 15 }); const d = JSON.parse(localStorage.getItem('pack_data')); return !!d.records.w_room; }), 'with room, pack_data is still written (Fuel and Stitch read it)');
  await p.evaluate(fill);
  await p.evaluate(() => put({ id: 'w_full', type: 'workout', member: 'river', date: AZ.today(), act: 'tkd', min: 35 }));
  await p.reload(); await p.waitForTimeout(2000);
  ok(await p.evaluate(() => !!rec('w_full') && !!rec('w_room') && !!rec('w_old')), 'with localStorage full, a new workout is still there after reopening');
  ok(await p.evaluate(() => { Store.set('gist_id', 'g_full'); return Store.get('gist_id') === 'g_full'; }), 'a sync key saved while localStorage is full is kept');
  await p.reload(); await p.waitForTimeout(2000);
  ok(await p.evaluate(() => Store.get('gist_id') === 'g_full' && me() === 'river'), 'and survives a reopen, with the phone owner');
  ok(await p.evaluate(() => { enterPreview(); const inPrev = PREVIEW; exitPreview(); return inPrev && !PREVIEW && !!rec('w_full'); }), 'sample mode in and out keeps the real records');
  ok(await p.locator('#fab').count() === 1, 'the app draws');
  ok(errs.length === 0, 'no JS errors ' + JSON.stringify(errs));
  await b.close(); console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
