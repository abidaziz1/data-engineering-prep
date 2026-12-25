// The sales report case in a real browser: SQLite runs queries that are right, wrong, broken, endless and huge, and the page has to say the right thing about each.
// It also checks the paths around the engine: nothing loads before the first Run, the fallback without the engine, the keyboard, and the labs without code.
// Run: node sales-report/verify/check_browser.js          about 25 seconds
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), { serve } = require('../../dev/server');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };
global.window = global; (0, eval)(fs.readFileSync(path.join(__dirname, '..', 'js', 'real.js'), 'utf8')); const REAL = global.LAB.real;

(async () => {
  const srv = await serve(), browser = await chromium.launch();
  const errors = [];
  async function open(id, o) {
    o = o || {};
    /* a test that blocks or delays a file does it in the browser, which cannot see what the service worker fetches, so the worker is off there */
    const ctx = await browser.newContext(Object.assign({ viewport: { width: 1200, height: 900 }, acceptDownloads: true }, o.route ? { serviceWorkers: 'block' } : {}, o.ctx)), page = await ctx.newPage();
    page.on('pageerror', e => errors.push(id + ': ' + e.message)); page.reqs = []; page.on('request', r => page.reqs.push(r.url()));
    if (o.route) await o.route(page);
    if (o.init) await page.addInitScript(o.init);
    await page.addInitScript(() => { if (!localStorage.getItem('dep.sales-report.v1')) localStorage.setItem('dep.sales-report.v1', JSON.stringify({ track: 'all', chosen: true })); });
    await page.goto((o.srv || srv).base + 'sales-report/index.html#' + id + ':0'); await page.waitForSelector('#stage-body > *');
    page.state = () => page.evaluate(() => JSON.parse(localStorage.getItem('dep.sales-report.v1')));
    page.sql = async q => { await page.fill('.sl-edit', q); await page.click('[data-sl=run]'); await page.waitForFunction(() => !document.querySelector('[data-sl=run]').disabled, null, { timeout: 15000 }); return page.locator('.sl-out').innerText(); };
    page.fresh = async () => { await page.evaluate(() => { LAB.app.state.ans = {}; LAB.app.state.ev = {}; LAB.app.local = {}; LAB.app.save(); }); await page.reload(); await page.waitForSelector('.sl-edit'); };
    return page;
  }
  const jobs = {};

  jobs.total = async () => {
    const p = await open('m2-fix');
    ok(!p.reqs.some(u => /vendor|sql-worker/.test(u)), 'the engine is not loaded with the page');
    let t = await p.sql(REAL.tasks.total.start);
    ok(p.reqs.some(u => u.endsWith('sql-wasm.wasm')), 'the first Run loads the engine');
    ok(/145\.50[\s\S]*127\.00[\s\S]*Not yet[\s\S]*Still 145\.50/.test(t), 'the first query is judged wrong: ' + t.slice(0, 120));
    ok((await p.state()).ev['m2-fix'].s === 'tried', 'a wrong run counts as Tried');
    t = await p.sql(REAL.tasks.total.ready[1].sql);
    ok(/Right here, wrong on one changed version/.test(t) && /Wrong A second order of 18\.50/.test(t) && /your answer[\s\S]*145\.50/.test(t), 'DISTINCT is right here and wrong with a second order of 18.50');
    t = await p.sql('SELECT 127.00 AS sales'); ok(/wrong on 2 changed versions/.test(t), 'a typed number does not pass: ' + t.slice(0, 200));
    t = await p.sql("select sum(total) from orders where status = 'paid'");
    ok(/holds on all 6 versions/.test(t) && !/Good to know/.test(t), 'reading orders only holds, whatever the name of the column');
    ok((await p.state()).ev['m2-fix'].s === 'solo', 'your own query without a hint is Solved independently');
    ok(/SQLite 3\.\d+/.test(t) && /in this browser/.test(t), 'the page names the engine and the place');
    // equal answers written in other ways
    for (const [name, q] of [
      ['EXISTS', REAL.tasks.total.ready[2].sql], ['one row per order first', REAL.tasks.total.ready[3].sql],
      ['IN', "SELECT SUM(total) FROM orders WHERE status='paid' AND order_id IN (SELECT order_id FROM payments)"],
      ['DISTINCT rows of a subquery', "SELECT SUM(total) FROM (SELECT DISTINCT o.order_id, o.total FROM orders o JOIN payments p ON p.order_id=o.order_id WHERE o.status='paid')"],
      ['a window', "SELECT SUM(total) FROM (SELECT o.total, ROW_NUMBER() OVER (PARTITION BY o.order_id ORDER BY p.payment_id) n FROM orders o JOIN payments p ON p.order_id=o.order_id WHERE o.status='paid') WHERE n=1"]]) {
      t = await p.sql(q); ok(/holds on all 6 versions/.test(t) && /Good to know: a payment that has not arrived yet/.test(t) && /127\.00, and the full answer is 142\.00/.test(t), name + ' holds, with the note about the late payment');
    }
    t = await p.sql("SELECT COALESCE(SUM(total),0) AS sales FROM orders WHERE status='paid' -- a comment at the end"); ok(/holds on all 6/.test(t), 'zero on an empty day and a comment at the end are fine');
    for (const [q, want] of [
      ['SELECT SUM(sale) FROM orders', /no such column: sale[\s\S]*orders has order_id, store_id, status, total/], ['SELECT * FROM order', /syntax error/], ['SELECT * FROM sales', /no such table[\s\S]*orders and payments/],
      ['SELECT order_id FROM orders o JOIN payments p ON p.order_id = o.order_id', /ambiguous column name[\s\S]*o\.order_id/], ['SELECT SUM(total) FROM orders WHERE SUM(total) > 1', /HAVING/], ['DELETE FROM orders', /can only be read/],
      ['SELECT 1; SELECT 2', /One query at a time/], ['   ', /no query yet/], ['-- only words', /no query yet/], ['SELECT SUM(total FROM orders', /syntax error|too early/], ['SELECT order_id, total FROM orders', /returns 2 columns[\s\S]*sales/],
      ["SELECT total FROM orders WHERE status = 'paid'", /returns 9 rows/], ['SELECT SUM(total) FROM orders', /156\.00|more than the register/]]) {
      t = await p.sql(q); ok(want.test(t), JSON.stringify(q) + ' gets a useful message: ' + t.slice(0, 160));
    }
    const t0 = Date.now(); t = await p.sql('WITH RECURSIVE x(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM x) SELECT COUNT(*) FROM x');
    ok(/stopped your query after 4 seconds/.test(t) && Date.now() - t0 < 8000, 'an endless query is stopped');
    ok(await p.evaluate(() => { document.querySelector('.sl-edit').focus(); return true; }), 'the page still answers');
    t = await p.sql("SELECT SUM(total) FROM orders WHERE status='paid'"); ok(/holds on all 6/.test(t), 'the engine starts again after it was stopped');
    t = await p.sql('WITH RECURSIVE x(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM x) SELECT n FROM x'); ok(/stops after 200 rows/.test(t), 'a huge result is cut at 200 rows');
    ok(await p.locator('.sl-pair tbody tr').count() < 210, 'the page draws at most 200 rows');
    await p.context().close();
  };

  jobs.shipping = async () => {
    const p = await open('m3-ship');
    let t = await p.sql(REAL.tasks.shipping.ready[0].sql); ok(/12\.00 is too low[\s\S]*DISTINCT/.test(t), 'DISTINCT on the shipping charges is named');
    t = await p.sql(REAL.tasks.shipping.start); ok(/Still 26\.00/.test(t), 'the first query is explained');
    t = await p.sql(REAL.tasks.shipping.ref); ok(/holds on all 4 versions/.test(t), 'the shipping answer holds');
    await p.fresh(); await p.click('[data-sl=hint]'); ok(await p.locator('[data-hint="0"]').isVisible(), 'a hint opens');
    await p.sql(REAL.tasks.shipping.ref); ok((await p.state()).ev['m3-ship'].s === 'help', 'after a hint it counts as Solved with help');
    await p.fresh(); await p.click('[data-sl=answer]'); ok(/SELECT SUM\(shipping\)/.test(await p.locator('.sl-ans').innerText()), 'one answer can be shown'); ok((await p.state()).ev['m3-ship'].s === 'tried', 'reading the answer is not solving');
    await p.context().close();
  };

  jobs.stores = async () => {
    const p = await open('m4-stores'), T = REAL.tasks.stores;
    let t = await p.sql(T.start); ok(/Store 3 is missing/.test(t), 'the missing store is named');
    for (const q of [T.ready[0], T.ready[2]]) { t = await p.sql(q.sql); ok(/holds on all 6 versions/.test(t), q.name + ' holds'); }
    t = await p.sql(T.ready[1].sql); ok(/Wrong A payment that has not arrived yet/.test(t) && /\bmissing\b/.test(t), 'an inner join to the payments loses the late order, and the row is marked in words');
    t = await p.sql(T.ready[3].sql); ok(/Not yet/.test(t), 'one big join with DISTINCT is wrong');
    t = await p.sql(T.ref.replace('SELECT s.store_id,\n       COALESCE(sold.paid_orders, 0) AS paid_orders,\n       COALESCE(sold.sales, 0)       AS sales,', 'SELECT COALESCE(sold.sales, 0) AS sales, s.store_id,\n       COALESCE(sold.paid_orders, 0) AS paid_orders,'));
    ok(/holds on all 6 versions/.test(t), 'the columns may come in another order: ' + t.slice(0, 120));
    await p.context().close();
    const u = await open('m4-unique'), U = REAL.tasks.unique;
    t = await u.sql(U.start); ok(/returns 9 rows/.test(t), 'a check that returns good rows is explained');
    for (const k of [0, 2]) { t = await u.sql(U.ready[k].sql); ok(/holds on all 4 versions/.test(t), U.ready[k].name + ' holds'); }
    t = await u.sql(U.ready[1].sql); ok(/Not yet/.test(t), 'a check on the total is wrong');
    await u.context().close();
  };

  jobs.fallback = async () => {
    // the engine cannot load: the ready queries take over, and the typed query is kept
    const p = await open('m2-fix', { route: q => q.route('**/vendor/**', r => r.abort()) });
    await p.fill('.sl-edit', 'SELECT 5'); await p.click('[data-sl=run]'); await p.waitForSelector('.sl-ready:not([hidden])', { timeout: 9000 });
    ok(/did not load here/.test(await p.locator('.sl-out').innerText()), 'the page says that the engine did not load');
    const pick = n => p.locator('.sl-item', { hasText: n }).locator('button').click();
    await pick('Join, and add every different total once'); ok(/Right here, wrong on one changed version[\s\S]*Nothing ran in your browser/.test(await p.locator('.sl-out').innerText()), 'a ready query shows its recorded rows');
    await pick('Read the orders only'); ok(/holds on all 6/.test(await p.locator('.sl-out').innerText()) && (await p.state()).ev['m2-fix'].s === 'help', 'the task can be finished without the engine, as Solved with help');
    await p.click('.sl-mode [data-sl=own]'); ok(await p.inputValue('.sl-edit') === 'SELECT 5', 'the typed query is still there');
    await p.context().close();
    // a slow connection: a message and a way on
    const s = await open('m2-fix', { route: q => q.route('**/sql-wasm.wasm', async r => { await new Promise(f => setTimeout(f, 9500)); await r.continue().catch(() => {}); }) });
    await s.click('[data-sl=run]'); await s.waitForTimeout(600); ok(/Loading SQLite, about 750 KB/.test(await s.locator('.sl-state').innerText()), 'the size is named while it loads');
    await s.waitForFunction(() => /Still loading/.test(document.querySelector('.sl-state').textContent), null, { timeout: 9500 }); ok(true, 'after 8 seconds the page offers the ready queries');
    await s.waitForFunction(() => /Still 145\.50/.test(document.querySelector('.sl-out').textContent), null, { timeout: 9000 }); ok(true, 'and the query still runs when the engine arrives');
    await s.context().close();
    // the same failure with the service worker on, as a visitor has it: the server drops the engine and no copy was saved
    const srv2 = await serve({ drop: path => path.includes('/vendor/') }), real = await open('m2-fix', { srv: srv2 });
    await real.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 9000 });
    await real.click('[data-sl=run]'); await real.waitForSelector('.sl-ready:not([hidden])', { timeout: 9000 });
    ok(/did not load here/.test(await real.locator('.sl-out').innerText()), 'with the service worker on, a failed download still leads to the ready queries');
    await real.context().close(); await srv2.close();
    // no Worker at all
    const w = await open('m2-fix', { init: () => { delete window.Worker; } }); await w.click('[data-sl=run]'); ok(await w.locator('.sl-ready').isVisible(), 'a browser without workers gets the ready queries'); await w.context().close();
  };

  jobs.keyboard = async () => {
    const p = await open('m2-fix'), at = () => p.evaluate(() => { const e = document.activeElement; return e.className + '|' + (e.getAttribute('data-sl') || ''); });
    await p.focus('.sl-edit'); await p.keyboard.press('ArrowRight'); ok(/m2-fix/.test(p.url()), 'the arrow keys stay in the box');
    await p.keyboard.press('Tab'); ok(/run/.test(await at()), 'Tab leaves the box: ' + await at());
    await p.focus('.sl-edit'); await p.keyboard.press('Control+A'); await p.keyboard.type("SELECT SUM(total) FROM orders WHERE status = 'paid'"); await p.keyboard.press('Control+Enter');
    await p.waitForFunction(() => /holds on all 6/.test(document.querySelector('.sl-out').textContent), null, { timeout: 9000 }); ok(/sl-out/.test(await at()), 'the focus moves to the result: ' + await at());
    await p.reload(); await p.waitForSelector('.sl-edit'); ok(/SELECT SUM\(total\) FROM orders WHERE/.test(await p.inputValue('.sl-edit')), 'the query is saved in the browser');
    await p.click('[data-sl=reset]'); ok(await p.inputValue('.sl-edit') === REAL.tasks.total.start, 'Reset brings the first query back');
    ok(!p.reqs.some(u => !u.startsWith(srv.origin) && !/^(data|blob):/.test(u)), 'no request leaves the site');
    ok(!p.reqs.some(u => /SELECT|SUM/i.test(decodeURIComponent(u))), 'no query is in a request');
    await p.context().close();
  };

  jobs.nocode = async () => {
    const p = await open('m1-see');
    await p.click('[data-act=tw][data-v="2"]'); ok(/Think of the shop/.test(await p.locator('.fb').innerText()), 'a wrong prediction gets a reason');
    await p.click('[data-act=tw][data-v="1"]'); ok(/Yes\./.test(await p.locator('.fb').innerText()), 'the right prediction');
    await p.click('#next'); ok(await p.locator('.lab .tbl tbody tr').count() === 1, 'step 2 has one row'); await p.click('#next'); ok(await p.locator('.lab .tbl tbody tr').count() === 2, 'step 3 has two rows');
    await p.click('#next'); ok(await p.locator('.lab .tbl tr.dup').count() === 2 && /37\.00/.test(await p.locator('.lab').innerText()), 'step 4 adds them up');
    await p.click('#next'); const row = k => p.click('[data-act=row][data-k="' + k + '"]'), text = () => p.locator('.lab').innerText();
    await row(0); await row(6); ok(/Order 1007 is gone now/.test(await text()) && /127\.00/.test(await text()) && /A right total can hide wrong rows/.test(await text()), 'two wrong rows that also give 127.00 are not accepted');
    await p.click('[data-act=undo]'); ok(/All ten rows are back/.test(await text()), 'undo');
    await row(2); ok(/agree/.test(await text()) && (await p.state()).ans['m1-pick'].ok, 'the wallet row works'); await row(2); await row(1); ok(/agree/.test(await text()), 'the card row works too');
    ok((await p.state()).ev['m1-pick'].s === 'help', 'after wrong rows it counts as Solved with help');
    await p.goto(srv.base + 'sales-report/index.html#m2-tempt:0'); await p.reload(); await p.waitForSelector('[data-act=price]');
    ok(await p.locator('.tbl tr.dup').count() === 1, 'today only the first report is wrong');
    await p.click('[data-v="18.50"]'); ok(/145\.50[\s\S]*127\.00[\s\S]*18\.50 too low[\s\S]*164\.00/.test(await text()), 'a second order of 18.50 breaks DISTINCT');
    await p.click('[data-v="21.00"]'); ok(/Right, by luck/.test(await text()), 'an order of 21.00 does not');
    await p.goto(srv.base + 'sales-report/index.html#m4-gate:0'); await p.reload(); await p.waitForSelector('[data-chk]');
    await p.check('[data-chk=total]'); await p.click('[data-act=gate]'); ok(/Saturday was a bad night/.test(await text()), 'totals alone let Saturday through');
    await p.check('[data-chk=paid]'); await p.check('[data-chk=unique]'); await p.click('[data-act=gate]'); ok(/Wednesday was a good night/.test(await text()), 'the payment check stops a good night');
    await p.uncheck('[data-chk=paid]'); await p.click('[data-act=gate]'); ok(/Your gate holds/.test(await text()), 'unique and total hold'); 
    ok(await p.locator('.tbl tbody tr').count() === 6, 'six nights');
    // the note
    await p.goto(srv.base + 'sales-report/index.html#m5-note:0'); await p.reload(); await p.waitForSelector('[data-f=saw]');
    await p.fill('[data-f=saw]', 'The dashboard was 18.50 too high.'); const [d] = await Promise.all([p.waitForEvent('download'), p.click('[data-n=save]')]);
    const md = fs.readFileSync(await d.path(), 'utf8'); ok(d.suggestedFilename() === 'incident-note-sales-report.md' && /18\.50 too high\./.test(md) && /Test evidence/.test(md) && /\(not written yet\)/.test(md), 'the note becomes a file');
    await p.waitForTimeout(500); await p.reload(); await p.waitForSelector('[data-f=saw]'); ok(/18\.50/.test(await p.inputValue('[data-f=saw]')), 'the note is saved in the browser');
    await p.context().close();
  };

  jobs.badges = async () => {   /* each badge stays locked until the last task of its mission is solved, and then it is there */
    const p = await open('m1-recap'), at = async key => { await p.evaluate(k => { location.hash = k; }, key); await p.waitForTimeout(80); };
    const plan = await p.evaluate(() => ['m1', 'm2', 'm3', 'm4'].map(m => ({ m, tasks: LAB.app.tasks(m + '-recap').map(t => { const c = LAB.chapters.flatMap(x => x.scenes).find(x => x.id === t.id); return { id: c.id, type: c.type, kind: c.kind, key: c.key, ok: c.ok, bad: [].concat(c.bad)[0], best: c.best, n: (c.items || []).length }; }) })));
    const solve = async t => {
      await at(t.id + ':0');
      if (t.type === 'quiz') await p.click('.opt[data-k="' + t.ok + '"]');
      else if (t.type === 'incident') await p.click('.opt[data-k="' + t.best + '"]');
      else if (t.type === 'bug') await p.click('.code:not(.fixc) .ln.clk[data-n="' + t.bad + '"]');
      else if (t.type === 'order') { for (let k = 0; k < t.n; k++) await p.click('.chip-btn[data-o="' + k + '"]'); }
      else if (t.kind === 'sqltask') await p.sql(REAL.tasks[t.key].ref);
      else if (t.kind === 'pick') await p.click('[data-act=row][data-k="2"]');
      else if (t.kind === 'gate') { await p.check('[data-chk=total]'); await p.check('[data-chk=unique]'); await p.click('[data-act=gate]'); }
      else ok(false, 'this check knows no way to solve ' + t.id);
    };
    for (const { m, tasks } of plan) {
      ok(tasks.length >= 2, m + ' has tasks: ' + tasks.length);
      for (let k = 0; k <= tasks.length; k++) {
        await at(m + '-recap:0'); const locked = await p.locator('.badge.locked').count(), done = k === tasks.length, said = await p.locator('.badge-t').innerText();
        ok(locked === (done ? 0 : 1) && (done ? /earned/i.test(said) : said.toLowerCase().includes(k + ' of ' + tasks.length + ' tasks')) && !!(await p.evaluate(id => LAB.app.state.awarded['recap:' + id], m + '-recap')) === done, m + ' after ' + k + ' of ' + tasks.length + ' tasks: ' + said);
        if (!done) await solve(tasks[k]);
      }
    }
    await p.context().close();
  };

  await Promise.all(Object.keys(jobs).map(k => jobs[k]().catch(e => ok(false, k + ' stopped: ' + e.message.split('\n')[0]))));
  // the links to other lessons open the screen they name
  const p = await open('m5-next'), links = await p.$$eval('.nexts a', a => a.map(x => x.href)); ok(links.length === 6, 'six links');
  for (const l of links) { await p.goto(l); await p.waitForTimeout(250); const id = (/#([\w-]+):/.exec(l) || [])[1]; ok(p.url().includes('/data-engineering-prep/') && (!id || p.url().includes('#' + id + ':')) && await p.locator('#stage-title').innerText() !== '', 'opens ' + l + ', at ' + p.url()); }
  ok(!errors.length, 'no script errors: ' + errors.slice(0, 3).join(' | '));
  await browser.close(); await srv.close();
  console.log(`sales report case: ${pass} checks passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
