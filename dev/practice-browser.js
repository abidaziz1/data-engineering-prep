/* The browser part of dev/practice-test.js: types into the coding rounds of the SQL course like a learner does. */
const { chromium } = require('playwright'), path = require('path'), { serve } = require('./server');
const P = global.LAB.practice, KEY = 'dep.sql.v1';
module.exports = async ok => {
  const srv = await serve({}), browser = await chromium.launch(), errs = [], only = process.argv[3];      /* node dev/practice-test.js browser 4 runs part 4 alone */
  const open = async (o = {}) => {
    const ctx = await browser.newContext({ viewport: { width: o.w || 1280, height: o.h || 900 }, reducedMotion: 'reduce' }), p = await ctx.newPage(); p.reqs = [];
    p.on('request', r => p.reqs.push(r.url())); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !o.quiet) errs.push(m.text()); });
    await p.addInitScript(k => { try { if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify({ track: 'all', chosen: true })); } catch (e) { /* no storage */ } }, KEY);
    p.at = async id => { await p.goto((o.base || srv.base) + 'sql/index.html#' + id + ':0'); await p.evaluate(h => { if (location.hash !== h) location.hash = h; }, '#' + id + ':0'); await p.waitForFunction(x => { const f = document.getElementById('stage-foot'); return f && f.innerText.endsWith('Lesson sql/' + x); }, id, { timeout: 8000 }); };
    p.lab = async id => { await p.at(id); await p.waitForSelector('.chal-lab[data-for="' + id + '"] .sl-edit', { state: 'attached', timeout: 8000 }); };
    p.st = () => p.evaluate(k => JSON.parse(localStorage.getItem(k)), KEY);
    p.sql = async text => { await p.fill('.sl-edit', text); await p.evaluate(() => { document.querySelector('.sl-out').innerHTML = ''; }); await p.click('[data-sl="run"]'); await p.waitForFunction(() => document.querySelector('.sl-out').textContent && !document.querySelector('[data-sl="run"]').disabled, null, { timeout: 15000 }); return p.innerText('.sl-out'); };
    p.wide = () => p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    return p;
  };

  const jobs = [];
  /* 1. a learner who types: wrong, right by luck, right */
  jobs.push(async () => {
    const p = await open(); await p.at('m1-recap');
    ok(!p.reqs.some(u => /practice\.js|sql-lab|vendor/.test(u)), 'a lesson without a coding round loads no editor');
    await p.lab('m1-ch-store'); ok(p.reqs.filter(u => /js\/practice\.js/.test(u)).length === 1 && !p.reqs.some(u => /sql-wasm/.test(u)), 'the first coding round loads its file once, and the engine waits for the first Run');
    ok(/SELECT \* FROM orders;/.test(await p.inputValue('.sl-edit')) && (await p.inputValue('.sl-edit')).startsWith('-- one row for each store'), 'the box starts with the task and a query that runs');
    let t = await p.sql('SELECT * FROM orders;'); ok(/Not yet/.test(t) && /Your query returns 7 columns\. The task asks for 3/.test(t), 'the start query runs, and the page says which columns are wanted');
    t = await p.sql("SELECT store_id, count(*) AS orders, sum(total) AS revenue FROM orders GROUP BY store_id ORDER BY revenue DESC"); ok(/Not yet/.test(t) && /Nine of the twelve orders are paid/.test(t) && /extra/.test(t) && /missing/.test(t), 'a wrong answer marks the rows and gives the reason');
    let s = await p.st(); ok(s.ans['m1-ch-store'].tries === 2 && s.ev['m1-ch-store'].s === 'tried', 'a wrong answer is saved as Tried');
    await p.click('#menu-btn'); ok(/Tried, not solved yet/.test(await p.innerText('[data-retry="m1-ch-store"]')), 'and it is on the retry list'); await p.click('[data-m="close"]');
    t = await p.sql("SELECT store_id, count(*) AS orders, sum(DISTINCT total) AS revenue FROM orders WHERE status = 'paid' GROUP BY store_id ORDER BY revenue DESC"); ok(/Right here, wrong on one changed version/.test(t) && /Wrong Two orders with the same total/.test(t.replace(/\s+/g, ' ')) && /44\.50/.test(t), 'SUM(DISTINCT) is right on the page and wrong on the changed table');
    t = await p.sql("SELECT store_id, count(*) AS orders, sum(total) AS revenue FROM orders WHERE status = 'paid' GROUP BY store_id ORDER BY store_id"); ok(/The rows are right, and their order is not/.test(t) && /revenue from high to low/.test(t), 'the order is checked, and the page names it');
    t = await p.sql("SELECT store_id, count(*), sum(total) FROM orders WHERE status = \"paid\" GROUP BY store_id ORDER BY 3 DESC"); ok(/holds on all 3 versions/.test(t) && /In an interview/.test(t) && /single quotes/.test(t) && /Names\./.test(t), 'a right answer with double quotes and without names is right, with two remarks');
    s = await p.st(); ok(s.ans['m1-ch-store'].ok && s.ev['m1-ch-store'].s === 'solo' && s.grades['c:m1-ch-store'] === 2 && s.awarded['c:m1-ch-store'], 'an own query without help counts as Solved independently, and the round is done: ' + JSON.stringify(s.ev));
    await p.click('#menu-btn'); ok(await p.locator('[data-retry="m1-ch-store"]').count() === 0, 'and it leaves the retry list'); await p.click('[data-m="close"]');
    await p.click('[data-c="sol"]'); ok(/holds on all 3 versions/.test(await p.innerText('.sl-out')) && await p.locator('.solution').count() === 1 && await p.locator('[data-c="got"]').count() === 0 && /This round is solved/.test(await p.innerText('.rate')), 'the solution opens beside your answer, and nobody asks you to rate a checked answer');
    await p.reload(); await p.waitForSelector('.sl-edit'); ok(/"paid"/.test(await p.inputValue('.sl-edit')) && /You solved this one/.test(await p.innerText('.sl-out')), 'a reload keeps the query and the state');
    await p.click('[data-sl="again"]'); ok((await p.inputValue('.sl-edit')).startsWith('-- one row') && await p.evaluate(() => document.activeElement.className) === 'sl-edit' && !(await p.st()).ans['m1-ch-store'].ok, 'Clear brings the first query back, with the cursor in the box');
    ok((await p.st()).ev['m1-ch-store'].s === 'solo', 'and the proof from before stays'); await p.context().close();
  });
  /* 2. hints, the solution, a rating, the two rounds on paper */
  jobs.push(async () => {
    const p = await open(); await p.lab('m7-ch-firstorder'); await p.sql('SELECT customer_id, name, 0 AS days_to_first_order FROM customers');
    await p.click('[data-c="hint"]'); ok(await p.locator('.hints .callout').count() === 1 && /Not yet/.test(await p.innerText('.sl-out')) && /0 AS days/.test(await p.inputValue('.sl-edit')), 'a hint keeps your query and your rows on the screen');
    let t = await p.sql("SELECT c.customer_id, c.name, min(o.order_ts) - c.signup_date AS d FROM customers c JOIN orders o ON o.customer_id = c.customer_id GROUP BY c.customer_id, c.name, c.signup_date ORDER BY 1"); ok(/subtracts the years/.test(t) && /date_diff/.test(t), 'date minus date gives 0 in SQLite, and the page explains it');
    t = await p.sql("SELECT c.customer_id, c.name, date_diff('day', c.signup_date, min(o.order_ts)) AS days_to_first_order FROM customers c JOIN orders o ON o.customer_id = c.customer_id GROUP BY c.customer_id ORDER BY 1"); ok(/holds on all/.test(t) && /PostgreSQL stops here/.test(t) && /name/.test(t), 'a column outside GROUP BY runs here, and the page says that PostgreSQL refuses it');
    ok((await p.st()).ev['m7-ch-firstorder'].s === 'help', 'after a hint the same answer counts as Solved with help');
    await p.click('[data-c="sol"]'); ok(/The same in SQLite/i.test(await p.innerText('.sol-own')) && /julianday/.test(await p.innerText('.sol-own')), 'the solution shows the text for SQLite too');
    await p.lab('m7-ch-domain'); await p.click('[data-c="sol"]'); ok(await p.locator('.sol-own').count() === 0 && /counts as Solved with help/.test(await p.innerText('.rate')), 'one text for all engines needs no second box'); await p.click('[data-c="got"]');
    let s = await p.st(); ok(s.grades['c:m7-ch-domain'] === 2 && s.ev['m7-ch-domain'].s === 'help', 'a rating without a run counts as Solved with help'); await p.click('[data-c="more"]'); ok((await p.st()).grades['c:m7-ch-domain'] === 1, 'Needs more practice still works');
    for (const [id, why] of [['m7-ch-localday', /time zones/], ['m10-ch-skip', /row locks/]]) { await p.at(id); ok(await p.locator('.chal-lab').count() === 0 && why.test(await p.innerText('.chal')) && /This round stays on paper/.test(await p.innerText('.chal')), id + ' says why it stays on paper'); await p.click('[data-c="sol"]'); await p.click('[data-c="got"]'); ok((await p.st()).ev[id].s === 'solo', id + ' keeps the rating of before'); }
    await p.context().close();
  });
  /* 3. statements that change a table, and the plan */
  jobs.push(async () => {
    const p = await open(); await p.lab('m10-ch-transfer'); ok(/Run my statements/.test(await p.innerText('[data-sl="run"]')) && /Every Run starts with fresh tables/.test(await p.innerText('.sl-own')), 'a round that changes a table says so');
    let t = await p.sql('SELECT * FROM acct;'); ok(/Your statements changed no row/.test(t), 'a SELECT alone changes nothing');
    t = await p.sql('BEGIN;\nUPDATE acct SET balance = balance - 30 WHERE id = 1;\nUPDATE acct SET balance = balance + 30 WHERE id = 2;'); ok(/did not end it with COMMIT/.test(t) && /Not yet/.test(t), 'a missing COMMIT is named');
    t = await p.sql('UPDATE acct SET balance = balance - 30 WHERE id = 1;\nUPDATE acct SET balance = balance + 30 WHERE id = 2;'); ok(/Wrong The second change fails/.test(t.replace(/\s+/g, ' ')) && /the 30 is gone/.test(t), 'two updates without a transaction lose money when the second one fails');
    t = await p.sql('BEGIN;\nUPDATE acct SET balance = balance - 30 WHERE id = 1;\nUPDATE acct SET balance = balance + 30 WHERE id = 2;\nCOMMIT;\nSELECT * FROM acct ORDER BY id;'); ok(/Your statements hold on all 3 versions/.test(t), 'a transaction holds');
    t = await p.sql('UPDATE acct SET balanc = 1;'); ok(/no such column: balanc/.test(t), 'an error shows the message of SQLite');
    await p.lab('m9-ch-upsert'); t = await p.sql("INSERT INTO store_day SELECT store_id, day, revenue FROM incoming ON CONFLICT (store_id, day) DO UPDATE SET revenue = excluded.revenue;"); ok(/SQLite says/.test(t) && /WHERE true/.test(t), 'ON CONFLICT without WHERE gets the way out');
    await p.lab('m11-ch-range'); t = await p.sql("SELECT count(*) AS orders FROM orders WHERE date(order_ts) = '2026-03-03'"); ok(/Your rows are right, and the plan is slow/.test(t) && /SCAN orders/.test(t), 'a function on the column gives a slow plan');
    t = await p.sql("SELECT count(*) AS orders FROM orders WHERE order_ts >= '2026-03-03' AND order_ts < '2026-03-04'"); ok(/SEARCH orders/.test(t) && /holds on all 2 versions/.test(t), 'a range on the column uses the index');
    t = await p.sql("SELECT count(*) AS orders FROM orders WHERE order_ts::date = '2026-03-03'"); ok(/unrecognized token/.test(t) && /SQLite has no ::/.test(t), 'a cast of another dialect gets the SQLite way');
    await p.context().close();
  });
  /* 4. a query without an end stops after 4 seconds, and the next one runs */
  jobs.push(async () => {
    const p = await open(); await p.lab('m5-ch-subtree'); const t0 = Date.now(); let t = await p.sql('WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n) SELECT count(*) FROM n'); ok(/I stopped your query after 4 seconds/.test(t) && Date.now() - t0 < 11000, 'an endless query is stopped');
    t = await p.sql(P.rounds['m5-ch-subtree'].ref); ok(/holds on all/.test(t), 'and the next query runs'); await p.context().close();
  });
  /* 5. the keyboard alone: reach the box, write, run, leave the box */
  jobs.push(async () => {
    const p = await open(); await p.lab('m5-ch-second'); await p.focus('[data-sl="ready"]'); await p.keyboard.press('Tab'); ok(await p.evaluate(() => document.activeElement.className) === 'sl-edit', 'Tab reaches the box');
    await p.keyboard.press('Control+A'); await p.keyboard.type("SELECT max(total) AS second_highest FROM orders WHERE status = 'paid' AND total < (SELECT max(total) FROM orders WHERE status = 'paid')"); await p.keyboard.press('Control+Enter');
    await p.waitForFunction(() => /holds on all/.test(document.querySelector('.sl-out').innerText)); ok(await p.evaluate(() => document.activeElement.className) === 'sl-out', 'Ctrl and Enter runs the query, and the focus moves to the result');
    await p.focus('.sl-edit'); await p.keyboard.press('Tab'); ok(await p.evaluate(() => document.activeElement.getAttribute('data-sl')) === 'run', 'Tab leaves the box'); await p.context().close();
  });
  /* 6. no typing, no engine: as a file, with a file that is missing, and on a phone */
  jobs.push(async () => {
    const p = await open({ base: 'file://' + path.join(__dirname, '..') + '/', quiet: true }); await p.lab('m4-ch-cond'); await p.fill('.sl-edit', 'SELECT 1'); await p.click('[data-sl="run"]'); await p.waitForFunction(() => /SQLite did not load here/.test(document.querySelector('.sl-out').innerText));
    ok(await p.isVisible('.sl-ready') && !(await p.isVisible('.sl-own')), 'from a plain file the page offers the ready queries'); const k = P.rounds['m4-ch-cond'].ready.findIndex(q => q.right); await p.click('[data-sl="pick"][data-k="' + k + '"]'); ok(/holds on all/.test(await p.innerText('.sl-out')) && /Nothing ran in your browser/.test(await p.innerText('.sl-out')), 'and a ready query is judged'); ok((await p.st()).ev['m4-ch-cond'].s === 'help', 'as Solved with help'); await p.context().close();
    const q = await open({ quiet: true }); await q.route('**/js/practice.js', r => r.abort()); await q.at('m1-ch-store'); await q.waitForFunction(() => /The editor did not load/.test(document.querySelector('.chal-lab').innerText)); ok(/SELECT \.\.\./.test(await q.innerText('.chal-lab')), 'without its file the round works on paper'); await q.click('[data-c="sol"]'); await q.click('[data-c="got"]'); ok((await q.st()).grades['c:m1-ch-store'] === 2, 'and you can still rate yourself');
    await q.unroute('**/js/practice.js'); await q.at('m1-recap'); await q.lab('m1-ch-store'); ok(await q.isVisible('.sl-edit'), 'the next visit tries again'); await q.context().close();
  });
  /* 7. every round at 320 pixels: choose each ready answer and look at the page */
  const ids = Object.keys(P.rounds);
  for (let part = 0; part < 3; part++) jobs.push(async () => {
    const p = await open({ w: 320, h: 640 });
    for (const id of ids.filter((x, i) => i % 3 === part)) {
      await p.lab(id); if (!(await p.isVisible('.sl-ready'))) await p.click('[data-sl="ready"]');
      const R = P.rounds[id].ready;
      for (let k = 0; k < R.length; k++) {
        await p.click('[data-sl="pick"][data-k="' + k + '"]'); const t = await p.innerText('.sl-out');
        const want = R[k].right ? /holds? on all/ : R[k].why === 'plan' ? /the plan is slow/ : R[k].bad.includes('base') ? /Not yet/ : /Right here, wrong on/;
        ok(want.test(t), id + ' "' + R[k].name + '" shows ' + want); ok(!/undefined|NaN|\[object|null\b/.test(t), id + ' "' + R[k].name + '" has no broken text');
        if (await p.wide() > 0) ok(false, id + ' "' + R[k].name + '" is wider than a 320 pixel screen by ' + await p.wide());
      }
      ok((await p.st()).ev[id].s === 'help', id + ' is solved with help');
    }
    await p.context().close();
  });
  /* 4 at a time, one for each core */
  const queue = only ? [jobs[only - 1]] : jobs.slice(), t0 = Date.now(); await Promise.all([1, 2, 3, 4].map(async () => { while (queue.length) { const j = queue.shift(); try { await j(); } catch (e) { ok(false, 'a part of the browser test stopped: ' + String(e.stack || e).slice(0, 900)); } } }));
  ok(!errs.length, 'no errors in the browser: ' + errs.slice(0, 5).join(' | ')); console.log('browser: ' + jobs.length + ' parts in ' + Math.round((Date.now() - t0) / 1000) + ' s');
  await browser.close(); await srv.close();
};
