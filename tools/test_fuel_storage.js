// With the shared localStorage full: a weigh-in saved here is the one read back, and Fuel's log is read from fuel_db (Dec 22, 2026).
// Run: python3 -m http.server 4410, then node tools/test_fuel_storage.js 4410
const { chromium } = require('playwright');
const URL = 'http://localhost:' + (process.argv[2] || 4410) + '/';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const fill = () => { let i = 0, s = 'x'.repeat(1 << 20); while (s.length) { try { while (true) localStorage.setItem('filler_' + i++, s); } catch (e) {} s = s.slice(0, s.length >> 1); } };
(async () => {
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 412, height: 900 } })).newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message)); await p.route(/fonts\.(googleapis|gstatic)|api\.github\.com|api\.anthropic\.com/, r => r.abort());
  await p.goto(URL); await p.waitForTimeout(800);
  ok(!(await p.evaluate(async () => (await indexedDB.databases()).some(d => d.name === 'fuel_db'))), 'no Fuel on the phone: fuel_db is never created');
  const d = await p.evaluate(() => AZ.today());
  await p.evaluate(d => { Store.set('me', 'chris'); Store.set('tab', 'progress'); Store.set('weighins', [{ date: '2026-12-01', lbs: 200 }]);
    localStorage.setItem('fuel_data', JSON.stringify({ records: { a: { id: 'a', type: 'entry', date: d, per: { kcal: 100, protein: 5 }, updatedAt: 1 }, x: { id: 'x', type: 'entry', date: d, per: { kcal: 900 }, updatedAt: 1 } } }));
    return new Promise(res => { const rq = indexedDB.open('fuel_db', 1); rq.onupgradeneeded = () => rq.result.createObjectStore('kv'); rq.onsuccess = () => { const tx = rq.result.transaction('kv', 'readwrite'), st = tx.objectStore('kv');
      st.put({ records: { a: { id: 'a', type: 'entry', date: d, per: { kcal: 100, protein: 5 }, updatedAt: 1 }, x: { id: 'x', type: 'entry', date: d, deleted: true, updatedAt: 2 }, b: { id: 'b', type: 'entry', date: d, per: { kcal: 250, protein: 20 }, updatedAt: 2 } } }, 'data');
      st.put({ targets: { kcal: 1677, protein: 122 } }, 'settings'); tx.oncomplete = () => { rq.result.close(); res(); }; }; }); }, d);
  await p.reload(); await p.waitForTimeout(1500);
  const f = await p.evaluate(() => readFuel(AZ.today())); ok(f.kcal === 350 && f.entries === 2 && f.kcalT === 1677, 'Fuel\'s newest entries, deletions and targets are read: ' + JSON.stringify(f));
  ok(/350/.test(await p.locator('.fuel-card').innerText()), 'and shown on the Fuel card');
  await p.evaluate(fill);
  ok(await p.evaluate(() => { Store.set('weighins', [{ date: '2026-12-01', lbs: 200, n: 'x'.repeat(2000) }, { date: '2026-12-20', lbs: 194 }]); return weighins().length === 2; }), 'full: a new weigh-in is read back');
  await p.waitForTimeout(200); ok(await p.evaluate(() => localStorage.getItem('pack_weighins') === null), 'and the old copy is gone, so no other app reads it');
  await p.reload(); await p.waitForTimeout(1500); ok(await p.evaluate(() => weighins().length === 2 && me() === 'chris'), 'and survives a reopen');
  await p.evaluate(() => { Object.keys(localStorage).filter(k => k.startsWith('filler_')).forEach(k => localStorage.removeItem(k)); Store.set('weighins', weighins().concat({ date: '2026-12-21', lbs: 193 })); });
  await p.reload(); await p.waitForTimeout(1500); ok(await p.evaluate(() => weighins().length === 3 && !('weighins' in KV.mem)), 'space back: it returns to localStorage, one copy');
  ok(errs.length === 0, 'no JS errors ' + JSON.stringify(errs)); await b.close(); console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
