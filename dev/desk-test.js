// Tests of the SQL desk (desk/): the data file, every answer in the real SQLite worker, and what a learner does with the page.
//   NODE_PATH=$(npm root -g) node dev/desk-test.js          (AXE=/path/to/axe.min.js adds the accessibility check)
//   python3 dev/build_desk.py --check                       (the data file against the Brewline tables; needs duckdb)
const fs = require('fs');
let n = 0, bad = 0;
const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL ' + m); } };
global.window = global; require('../desk/data.js');
const D = global.DESK;

ok(D.tables.length === 14 && D.questions.length >= 12, 'the desk has 14 tables and its questions');
ok(new Set(D.questions.map(q => q.id)).size === D.questions.length, 'every question has its own id');
for (const q of D.questions) ok(q.want.length > 0 && q.want.every(r => r.length === q.cols.length) && /^[a-z]+$/.test(q.id) && ['start', 'core', 'stretch'].includes(q.level) && q.hint && q.ask, 'question ' + q.id + ' is complete');
for (const t of D.tables) ok(t.one && t.rows.length && t.rows.every(r => r.length === t.cols.length), 'table ' + t.name + ' says what one row is, and its rows fit its columns');

(async () => {
  const { chromium } = require('playwright'), { serve } = require('./server');
  const srv = await serve({}), browser = await chromium.launch(), errs = [];
  async function open(o) {
    o = o || {};
    const ctx = await browser.newContext(Object.assign({ viewport: { width: o.w || 1200, height: o.h || 850 } }, o.before ? { serviceWorkers: 'block' } : {})), p = await ctx.newPage(), reqs = [];
    p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !o.quiet) errs.push(m.text()); });
    p.on('request', r => reqs.push(r.url()));
    if (o.before) await o.before(ctx);
    await p.goto(srv.base + 'desk/index.html'); await p.waitForSelector('#qlist button'); p.reqs = reqs;
    p.st = () => p.evaluate(() => JSON.parse(localStorage.getItem('dep.desk.v1') || '{}'));
    p.sql = async (text, ms) => {
      await p.fill('#sql', text); await p.click('#run');
      await p.waitForFunction(() => !document.getElementById('run').disabled && document.getElementById('out').textContent.length > 0, null, { timeout: ms || 30000 });
      return p.innerText('#out');
    };
    p.wide = () => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    return p;
  }

  /* every answer, in the worker that the learner uses */
  let p = await open();
  ok(!p.reqs.some(u => /sql-wasm|sql-worker/.test(u)), 'SQLite is not downloaded before the first Run');
  ok(await p.inputValue('#sql') === 'SELECT * FROM orders;', 'the box starts with a query that works');
  let t = await p.sql('SELECT * FROM orders;'); ok(/12 rows/.test(t) && /Ran in SQLite 3\./.test(t), 'the first Run shows the 12 orders: ' + t.slice(0, 120));
  for (const q of D.questions) {
    await p.click('[data-q="' + q.id + '"]');
    t = await p.sql(q.sql); ok(/Your rows match/.test(t) && /without help/.test(t), 'the answer of ' + q.id + ' passes in the browser: ' + t.slice(0, 200));
  }
  let s = await p.st(); ok(D.questions.every(q => s.ev[q.id] && s.ev[q.id].s === 'solo'), 'each one is saved as Solved independently');
  ok((await p.innerText('#qlist')).includes(D.questions.length + ' of ' + D.questions.length + ' solved'), 'and the list counts them');

  /* wrong rows, wrong order, wrong columns, mistakes */
  await p.click('[data-q="stores"]');
  t = await p.sql("SELECT s.name, sum(o.total) AS revenue FROM orders o JOIN stores s ON s.store_id = o.store_id GROUP BY s.name;");
  ok(/Not yet/.test(t) && /expected/.test(t), 'a query that counts unpaid orders gets "Not yet"');
  t = await p.sql('SELECT name FROM stores;'); ok(/You return 1 column\. The question asks for 2/.test(t), 'a missing column is named');
  t = await p.sql("SELECT sum(o.total) AS revenue, s.name FROM orders o JOIN stores s ON s.store_id = o.store_id WHERE o.status = 'paid' GROUP BY s.name;");
  ok(/Your rows match/.test(t), 'the same columns in another order pass');
  await p.click('[data-q="newest"]');
  t = await p.sql("SELECT order_id, order_ts, total FROM orders WHERE status = 'paid' ORDER BY order_ts;"); ok(/right rows in another order/.test(t), 'a wrong order is named: ' + t.slice(0, 160));
  t = await p.sql('SELECT * FROM order;'); ok(/SQLite says/.test(t), 'a syntax error shows the message');
  t = await p.sql('SELECT * FROM sales;'); ok(/no such table/.test(t) && /No table has that name/.test(t), 'a wrong table name is explained');
  t = await p.sql('SELECT totl FROM orders;'); ok(/no such column/.test(t) && /order_id, customer_id/.test(t), 'a wrong column name lists the columns');
  t = await p.sql('   '); ok(/There is no statement yet/.test(t), 'an empty box says so');

  /* many statements, and nothing stays */
  await p.click('#b-none');
  t = await p.sql("DELETE FROM orders WHERE status = 'paid';\nSELECT count(*) AS n FROM orders;\nCREATE VIEW v AS SELECT * FROM payments;\nSELECT count(*) AS n FROM v;");
  ok(/Statement 1 changed 9 rows/.test(t) && /Statement 2: 1 row/.test(t) && /Statement 4: 1 row/.test(t), 'a script runs statement by statement: ' + t);
  t = await p.sql('SELECT count(*) AS n FROM orders;'); ok(/\b12\b/.test(t), 'the next Run has fresh tables');
  t = await p.sql('SELECT 1 AS a;\nSELECT * FROM nothing;'); ok(/Statement 2 stopped/.test(t) && /Statement 1/.test(t), 'a script that stops keeps what ran before');
  t = await p.sql('WITH RECURSIVE c(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM c) SELECT n FROM c;'); ok(/200 rows, and there are more/.test(t), 'a long result stops at 200 rows');
  t = await p.sql("SELECT '<img src=x onerror=alert(1)>' AS a;"); ok(t.includes('<img src=x') && await p.locator('#out img').count() === 0, 'text in a result is shown as text');
  t = await p.sql('WITH RECURSIVE c(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM c) SELECT count(*) FROM c;', 40000); ok(/I stopped your query after 4 seconds/.test(t), 'an endless query is stopped');
  t = await p.sql('SELECT 2 AS two;'); ok(/\b2\b/.test(t) && /Ran in SQLite/.test(t), 'and the next Run works');

  /* drafts, hints, answers */
  await p.fill('#sql', "SELECT '<mine>' FROM orders;"); await p.waitForTimeout(600); await p.reload(); await p.waitForSelector('#qlist button');
  ok(await p.inputValue('#sql') === "SELECT '<mine>' FROM orders;", 'a reload keeps your text');
  await p.context().close();

  p = await open();
  await p.click('[data-q="unpaid"]'); await p.click('#b-hint'); ok(await p.isVisible('#hint'), 'a hint opens');
  t = await p.sql(D.questions.find(q => q.id === 'unpaid').sql); ok(/Your rows match/.test(t) && /You had a hint/.test(t), 'a solve after a hint counts as solved with help');
  ok((await p.st()).ev.unpaid.s === 'help', 'and it is saved that way');
  await p.click('[data-q="twice"]'); await p.click('#b-answer'); await p.click('#b-put');
  ok(await p.inputValue('#sql') === D.questions.find(q => q.id === 'twice').sql, 'the answer can go into the box without typing');
  t = await p.sql(await p.inputValue('#sql')); ok((await p.st()).ev.twice.s === 'help', 'a shown answer counts as solved with help');
  await p.click('[data-q="silent"]'); ok(await p.inputValue('#sql') === '', 'a new question starts with an empty box');
  await p.click('[data-q="twice"]'); ok(/HAVING/.test(await p.inputValue('#sql')), 'and each question keeps its own text');
  await p.context().close();

  /* the progress file carries the desk */
  p = await open();
  await p.click('[data-q="orphan"]'); await p.sql(D.questions.find(q => q.id === 'orphan').sql);
  await p.click('#clear'); await p.fill('#sql', "SELECT '<b>' WHERE 1 < 2;"); await p.waitForTimeout(600);
  await p.goto(srv.base + 'index.html'); await p.waitForSelector('#progress-box h2');
  ok(/1 task solved, 1 independently/.test(await p.innerText('#progress-box')), 'the front page counts the desk: ' + (await p.innerText('#progress-box')).slice(0, 200));
  const file = await p.evaluate(() => JSON.stringify(window.PROGRESS.collect()));
  await p.evaluate(() => localStorage.clear());
  const read = await p.evaluate(f => { const r = window.PROGRESS.read(f); if (r.ok) window.PROGRESS.add(r.data); return JSON.parse(localStorage.getItem('dep.desk.v1')); }, file);
  ok(read && read.ev.orphan.s === 'solo' && read.draft.orphan === "SELECT '<b>' WHERE 1 < 2;", 'and a saved file brings it back, your SQL included: ' + JSON.stringify(read));
  await p.context().close();

  /* no engine: the tables and answers still work */
  p = await open({ quiet: true, before: c => c.route('**/vendor/sql.js/**', r => r.abort()) });
  await p.click('[data-q="stores"]'); t = await p.sql('SELECT 1;', 30000); ok(/SQLite did not load here/.test(t), 'without the download the page says so');
  await p.click('#b-answer'); ok(/Orchard/.test(await p.innerText('#answer')), 'and an answer with its rows is still there');
  await p.context().close();

  /* the examples of the guides: each opens from its address, runs, and gives the number that its guide promises */
  const promised = { 'join-total': '53.50', 'retry-double': '70.00', 'retry-repair': '33.00' };
  p = await open({ before: c => c.addInitScript(() => { if (!localStorage.getItem('dep.desk.v1')) localStorage.setItem('dep.desk.v1', JSON.stringify({ sql: 'SELECT 42 AS mine;' })); }) });
  ok(Object.keys(await p.evaluate(() => window.DESK_EXAMPLES)).sort().join() === Object.keys(promised).sort().join(), 'every example has a promised number here');
  for (const [id, n] of Object.entries(promised)) {
    await p.goto(srv.base + 'desk/index.html#example=' + id); await p.waitForFunction(() => !document.getElementById('sample').hidden);
    await p.click('#run'); await p.waitForFunction(() => /Ran in SQLite|SQLite says/.test(document.getElementById('out').textContent), null, { timeout: 30000 });
    t = await p.innerText('#out'); ok(!/SQLite says|Statement \d+ stopped/.test(t) && new RegExp('(^|\\s)' + n.replace('.', '\\.') + '(\\s|$)').test(t), 'the example ' + id + ' gives ' + n + ': ' + t.slice(0, 200));
  }
  ok(/Statement 1 ran\./.test(t) && !/changed 0 rows/.test(t), 'creating a table says that it ran: ' + t.slice(0, 80));
  await p.click('#sample-back'); ok(await p.inputValue('#sql') === 'SELECT 42 AS mine;' && !(await p.isVisible('#sample')) && !p.url().includes('#'), 'and your own query comes back');
  ok((await p.st()).sql === 'SELECT 42 AS mine;', 'an example never replaces the saved query');
  await p.goto(srv.base + 'desk/index.html#example=nothing-here'); await p.waitForSelector('#qlist button'); ok(!(await p.isVisible('#sample')), 'an unknown example changes nothing');
  await p.context().close();

  /* phones and the keyboard */
  for (const w of [390, 320]) {
    p = await open({ w, h: 800 });
    await p.click('[data-q="products"]'); await p.click('#b-answer'); await p.sql('SELECT * FROM events;');
    await p.evaluate(() => document.querySelectorAll('details').forEach(d => { d.open = true; }));
    ok(await p.wide() <= 0, 'nothing is wider than a ' + w + ' pixel screen: ' + await p.wide());
    await p.context().close();
  }
  p = await open();
  await p.focus('#sql'); await p.keyboard.press('Control+Enter'); await p.waitForFunction(() => /Ran in SQLite/.test(document.getElementById('out').textContent));
  ok(true, 'Ctrl and Enter runs the query');
  await p.focus('#sql'); await p.keyboard.press('Tab'); ok(await p.evaluate(() => document.activeElement.id) === 'run', 'Tab leaves the box');
  await p.focus('[data-open="payments"]'); await p.keyboard.press('Enter'); ok(await p.evaluate(() => document.getElementById('t-payments').open && document.activeElement.parentNode.id === 't-payments'), 'a table name opens its table and takes you there');
  await p.click('[data-look="payments"]'); ok(await p.inputValue('#sql') === 'SELECT * FROM payments;', 'a table can put its query in the box');
  await p.focus('[data-q="price"]'); await p.keyboard.press('Enter'); ok(await p.evaluate(() => document.activeElement.id) === 'ask', 'a question takes the keyboard to its text');
  if (process.env.AXE) {
    await p.click('#b-hint'); await p.click('#b-answer'); await p.sql('SELECT * FROM orders;');
    await p.evaluate(() => document.querySelectorAll('details').forEach(d => { d.open = true; }));
    await p.evaluate(require('fs').readFileSync(process.env.AXE, 'utf8'));      /* added from outside the page: its policy blocks new script tags */
    const v = await p.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] })).violations.map(x => x.id + ': ' + x.nodes.slice(0, 3).map(y => y.target.join(' ')).join(', ')));
    ok(!v.length, 'axe finds nothing: ' + v.join(' | '));
  } else console.log('(set AXE to add the accessibility check)');
  await p.context().close();

  ok(!errs.length, 'no script errors: ' + errs.slice(0, 5).join(' | '));
  await browser.close(); await srv.close();
  console.log(n + ' checks, ' + bad + ' failed'); process.exit(bad ? 1 : 0);
})();
