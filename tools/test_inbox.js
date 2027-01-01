// 💬 Waiting for you: messages stay marked until answered, and can be answered from Home or the top of the Chronicle.
// Run: python3 -m http.server 4410 (in the repo), then NODE_PATH=$(npm root -g) node tools/test_inbox.js [folder for pictures]
const { chromium } = require('playwright'), OUT = process.argv[2];
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }), p = await ctx.newPage();
  let bad = 0; const ok = (n, v, x) => { if (!v) bad++; console.log((v ? 'ok   ' : 'FAIL ') + n + (v ? '' : ' ' + JSON.stringify(x))); }, errs = []; p.on('pageerror', e => errs.push(e.message));
  const shot = n => OUT ? p.screenshot({ path: OUT + '/' + n + '.png' }) : null, w = ms => p.waitForTimeout(ms);
  await p.goto('http://localhost:4410/'); await w(800); await p.getByText('Just look around with sample data').click(); await w(1500);
  await p.evaluate(() => { document.querySelectorAll('.cel-back,.modal-back').forEach(x => x.remove()); Local.set('me', 'chris');
    all('comment').concat(all('cheer')).forEach(x => del(x.id));
    const days = chronoPosts(21).filter(q => q.kind === 'day' && postTo(q).length === 1 && postTo(q)[0] === 'chris').slice(0, 3); window.__d = days.map(d => d.id);
    const t = Date.now(), c = (id, i, from, at, text, x) => put(Object.assign({ id, type: 'comment', post: days[i].id, to: 'chris', tos: ['chris'], from, date: AZ.today(), createdAt: t - at, emoji: '💬', text, about: postLabel(days[i]), aboutDate: days[i].date }, x));
    c('m0', 0, 'chris', 9e5, 'Tough one today'); c('m1', 0, 'sedona', 8e5, 'You were so fast on that hill!', { replyTo: 'm0', reTo: 'chris' });
    c('m2', 1, 'sedona', 7e5, 'Can I come next time?'); c('m3', 2, 'kat', 6e5, 'Proud of you, love'); c('m4', 2, 'river', 5e5, 'Nice, Dad'); c('m5', 2, 'sedona', 4e5, 'Good job, Dad'); c('m6', 2, 'river', 3e5, 'Go go go');
    Local.set('cheers_seen_at', 0); go('today'); });
  const wait = () => p.evaluate(() => waitingMsgs().map(x => x.id)), badge = () => p.evaluate(() => { const e = document.querySelector('.tab-badge'); return e ? e.textContent : ''; });
  await w(3200);   // past the 2.5 s that marks likes and cheers seen
  await p.evaluate(() => { const x = document.querySelector('.cheer-toast'); if (x) x.remove(); });
  ok('seeing Home does not clear them', (await wait()).length === 6 && (await badge()) === '6', [await wait(), await badge()]);
  await p.evaluate(() => scrollTo(0, 250)); await shot('home');
  const place = () => p.evaluate(() => { const k = [...document.getElementById('main').children], i = s => k.findIndex(e => e.matches(s)), x = i('.praise'); return x < 0 ? 'none' : x < i('.home-log') && x === i('.home-race') + 1 ? 'high' : 'low'; });
  ok('waiting: the card sits right under the race', (await place()) === 'high', await place());
  const line = () => p.evaluate(() => { const e = document.querySelector('.msg-line'); return e ? e.textContent : ''; });
  await p.evaluate(() => scrollTo(0, 0)); await shot('line'); ok('line above the race', /^💬 6 messages waiting · River, Sedona, Kat/.test(await line()) && await p.evaluate(() => document.querySelector('.msg-line').nextElementSibling.matches('.home-race')), await line());
  await p.click('.msg-line'); await w(900); ok('the line jumps to the messages', await p.evaluate(() => { const t = document.querySelector('.praise').getBoundingClientRect().top; return t > 0 && t < 120; }));
  ok('older ones are folded', !(await p.$('.praise .pr-week')));
  // answer from Home, without leaving it
  await p.locator('.praise .pr-more').first().click(); await p.click('[data-msg="m2"] .bub-a:nth-child(2)'); await p.fill('.msg-input', 'Yes, Saturday');
  await p.evaluate(() => { document.querySelector('.msg-input').focus(); keepTyping(render); });
  ok('a sync keeps the half-typed reply', (await p.inputValue('.msg-input')) === 'Yes, Saturday' && await p.evaluate(() => document.activeElement.classList.contains('msg-input')));
  await shot('reply'); await p.click('.msg-reply .chip-btn'); await w(200);
  const s = await p.evaluate(() => { const c = all('comment').find(x => x.text === 'Yes, Saturday'); return [TAB, c.replyTo, c.reTo, c.post === __d[1]]; });
  ok('reply sent from Home, still on Home', s[0] === 'today' && s[1] === 'm2' && s[2] === 'sedona' && s[3], s);
  ok('only that one is cleared', (await wait()).join() === 'm6,m5,m4,m3,m1', await wait());
  // the Chronicle: inbox on top, the rows marked
  await p.evaluate(() => go('chronicle')); await w(300); await p.evaluate(() => { const x = document.getElementById('toast'); x.classList.remove('show'); }); await shot('chronicle');
  const r = await p.evaluate(() => ({ first: document.querySelector('#main > *').classList.contains('msg-inbox'), rows: [...document.querySelectorAll('.frow.post-wait')].map(e => e.dataset.post), tags: [...document.querySelectorAll('.post-wait .pr-new')].map(e => e.textContent), ids: __d }));
  ok('inbox first, both posts marked', r.first && r.rows.join() === [r.ids[0], r.ids[2]].join() && r.tags.join() === '💬 1 for you,💬 4 for you', r);
  await p.evaluate(() => document.querySelector('.frow.post-wait').scrollIntoView({ block: 'center' })); await shot('rows');
  // open a post: every waiting message shows (past the latest 3) and is marked; the reply thread is open
  await p.evaluate(() => { CHRON.exp = __d[2]; render(); }); ok('all 4 waiting shown in the post', await p.evaluate(() => document.querySelectorAll('.frow .bub-b.new').length) === 4);
  await p.evaluate(() => { CHRON.exp = null; render(); seeMsg(rec('m1')); }); await w(400);
  ok('See it opens the thread and glows in the post', await p.evaluate(() => { const e = document.querySelector('.frow .bub-glow'); return !!e && e.dataset.cid === 'm1'; })); await shot('see');
  // react, done, undo, back to all
  await p.click('[data-msg="m6"] .bub-a'); ok('❤️ answers it', !(await wait()).includes('m6'));
  await p.click('[data-msg="m5"] .bub-a:last-child'); ok('✓ clears it', !(await wait()).includes('m5'));
  await p.getByText('Undo').click(); ok('Undo brings it back', (await wait()).includes('m5'));
  await p.evaluate(() => render()); const small = await p.$$eval('.msg-inbox button', l => l.map(e => [e.innerText, e.getBoundingClientRect()]).filter(x => x[1].height < 44 || x[1].width < 44).map(x => x[0]));
  ok('44 px buttons', !small.length, small); ok('no sideways scroll', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await p.click('.msg-inbox .cz-b'); await w(200); ok('back to all: caught up, card and badge gone', !(await wait()).length && !(await p.$('.msg-inbox')) && (await badge()) === '', [await wait(), await badge()]);
  const late = id => p.evaluate(i => { put({ id: i, type: 'comment', post: __d[0], to: 'chris', tos: ['chris'], from: 'kat', date: AZ.today(), createdAt: Date.now(), emoji: '💬', text: 'One more for you', about: 'x', aboutDate: AZ.today() }); render(); }, id);
  await p.evaluate(() => go('today')); ok('nothing waiting: back under My cards, no line', (await place()) === 'low' && !(await line()), await place());
  await p.evaluate(() => scrollTo(0, 900)); await w(100); await late('n1'); ok('no jump while scrolled down', (await place()) === 'low' && await p.evaluate(() => scrollY) === 900, [await place(), await p.evaluate(() => scrollY)]);
  await p.evaluate(() => go('today')); ok('high on the next visit', (await place()) === 'high', await place());
  await p.click('[data-msg="n1"] .bub-a'); await w(100); ok('stays put after the last answer', (await place()) === 'high' && !(await wait()).length && /caught up/.test(await line()), [await place(), await line()]);
  await p.evaluate(() => go('pack')); await p.evaluate(() => go('today')); ok('then returns to its usual spot', (await place()) === 'low', await place());
  ok('a sibling does not see my messages', await p.evaluate(() => { Local.set('me', 'kat'); const n = waitingMsgs().filter(x => ['m1', 'm2', 'm4'].includes(x.id)).length; Local.set('me', 'sedona'); const k = waitingMsgs().map(x => x.text); return n === 0 && k.includes('Yes, Saturday'); }));
  ok('no page errors', !errs.length, errs); await b.close(); process.exit(bad ? 1 : 0);
})();
