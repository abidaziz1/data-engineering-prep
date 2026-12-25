/* Tests the coding rounds that run in the browser.

     node dev/practice-test.js            everything
     node dev/practice-test.js engine     only the part without a browser

   Engine: runs every ready query of sql/js/practice.js in sql.js, on tables that the page's own code builds, and compares rows and verdicts with the recording.
   Browser: types right and wrong answers into the box, with the keyboard and with the mouse, at a phone size and at a desktop size. */
const fs = require('fs'), path = require('path'), vm = require('vm'), root = path.join(__dirname, '..');
let n = 0, bad = 0;
const ok = (c, m) => { n++; if (!c) { bad++; if (bad < 60) console.log('FAIL', m); } };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

/* ---------- the shared code, without a page ---------- */
global.window = global; global.LAB = {};
const load = f => { (0, eval)(read(f)); };
['sql/js/config.js', 'sql/js/real.js', 'shared/js/util.js', 'sql/js/helpers.js', 'shared/js/graph.js', 'shared/js/term.js', 'sql/js/graphs.js', 'shared/js/render1.js', 'shared/js/render2.js', 'shared/js/sql-lab.js', 'sql/js/practice.js'].forEach(load);
fs.readdirSync(path.join(root, 'sql/js')).filter(f => /^widgets\d*\.js$/.test(f)).sort().forEach(f => load('sql/js/' + f));
load('shared/js/build.js'); fs.readdirSync(path.join(root, 'sql/js/content')).sort().forEach(f => load('sql/js/content/' + f));
const L = LAB.SqlLab, P = LAB.practice, rounds = LAB.chapters.flatMap(c => c.scenes).filter(s => s.type === 'challenge'), paper = LAB.config.practice.paper;

/* the worker, in this process: its functions, and a stand-in for the messages */
const initSqlJs = require(path.join(root, 'shared/vendor/sql.js/sql-wasm.js'));
let answer = null;
const box = vm.createContext({ importScripts: () => {}, initSqlJs: () => initSqlJs({ locateFile: f => path.join(root, 'shared/vendor/sql.js', f) }), postMessage: m => { answer && answer(m); }, Date, Math, console, JSON, String, Object, Error, onmessage: null });
vm.runInContext(read('shared/js/sql-worker.js'), box);
const ask = job => new Promise(done => { answer = m => { if (m.id !== undefined) done(JSON.parse(JSON.stringify(m))); }; box.onmessage({ data: Object.assign({ id: 1, max: L.MAX_ROWS }, job) }); });

async function engine() {
  const inPack = Object.keys(P.rounds);
  ok(same(rounds.map(s => s.id).filter(id => !paper[id]).sort(), inPack.slice().sort()) && Object.keys(paper).every(id => rounds.some(s => s.id === id) && !P.rounds[id]), 'every coding round runs here, or says why it stays on paper');
  let queries = 0, versions = 0, mostly = 0;
  for (const id of inPack) {
    const task = L.round(P, id), t = task.t; versions += t.sets.length;
    ok(t.sets.length >= 2 && t.ready.some(q => q.right) && t.ready.some(q => !q.right), id + ' has changed tables, a right and a wrong answer to choose');
    ok(t.tables.every(x => task.sets.base.tables[x].length), id + ' has rows in every table');
    const ref = L.judge(task, (await ask({ sets: L.jobSets(task), sql: t.ref, check: t.check, plan: !!t.index })).out);
    ok(ref.ok && ref.sets.length === t.sets.length, id + ' accepts its own solution: ' + JSON.stringify(ref).slice(0, 300));
    for (const q of t.ready) {
      queries++;
      const got = (await ask({ sets: L.jobSets(task), sql: q.sql, check: t.check, plan: !!t.index })).out, where = id + ' "' + q.name + '"';
      if (!same(Object.keys(got), t.sets) || Object.values(got).some(x => x.error)) { ok(false, where + ' runs on every version: ' + JSON.stringify(got).slice(0, 300)); continue; }
      const live = L.judge(task, got), was = {}; t.sets.forEach(k => { was[k] = { cols: t.cols, rows: q.rows[k], failed: q.failed && q.failed[k] }; }); if (q.plan) was.base.plan = q.plan;
      const rec = L.judge(task, was), wrong = j => j.sets.filter(c => !c.ok).map(c => c.key);
      ok(t.sets.every(k => L.compare(got[k].rows, q.rows[k]).ok), where + ' returns the recorded rows');
      ok(same(wrong(live), q.bad) && live.ok === q.right, where + ' is judged like the recording: ' + JSON.stringify([wrong(live), q.bad, live.ok, q.right]));
      ok(same(wrong(rec), q.bad) && rec.ok === q.right, where + ' shows the recorded verdict when you choose it');
      if (q.plan) ok(same(got.base.plan, q.plan), where + ' has the recorded plan: ' + got.base.plan);
      ok(!live.onlyPlan === !(q.why === 'plan'), where + ' names the plan as the reason, or not');
      if (q.right && q.all) ok(!L.strict(q.sql, task).length || t.check, where + ' is right on PostgreSQL, so no warning: ' + L.strict(q.sql, task));
      if (q.right) mostly++;
    }
  }
  /* the two functions that this page adds to SQLite */
  const F = JSON.parse(read('sql/verify/practice-functions.json'));
  ok(F.split_part.every(x => box.splitPart(x[0], x[1], x[2]) === x[3]), 'split_part returns what PostgreSQL and DuckDB return: ' + JSON.stringify(F.split_part.filter(x => box.splitPart(x[0], x[1], x[2]) !== x[3])));
  ok(F.date_diff.every(x => box.dateDiff(x[0], x[1], x[2]) === x[3]), 'date_diff returns what DuckDB returns: ' + JSON.stringify(F.date_diff.filter(x => box.dateDiff(x[0], x[1], x[2]) !== x[3])));
  /* the screen "Two source rows with one key" says what a later DuckDB did with the MERGE */
  const dup = read('sql/js/content/09-changing.js').match(/I ran the same MERGE on DuckDB ([\d.]+), one release later\. It gave no error and kept the first value, ([\d.]+)\./);
  ok(dup && F.merge_dup.length === 2 && F.merge_dup.every(x => x[0] === dup[1] && x[2] === 'no error' && x[3].join() === x[1]) && F.merge_dup[0][1] === dup[2], 'the note about MERGE is what DuckDB did: ' + JSON.stringify(F.merge_dup));
  /* the warning about PostgreSQL */
  const w = { types: P.types };
  F.postgres.forEach(([sql, said]) => { const note = L.strict(sql, w).join(' ');
    ok(!!note === !!said, 'warns exactly when PostgreSQL refuses: ' + sql + ' -> ' + note);
    const col = (/column "(?:\w+\.)?(\w+)" must/.exec(said) || [])[1]; if (col) ok(note.includes('`' + col + '`') && /GROUP BY/.test(note), 'names the column ' + col); if (/does not exist/.test(said)) ok(/single quotes/.test(note), 'explains the double quotes'); });
  /* other dialects: the wrong text gives an error or a wrong value here, the page has a line for it, and the text that it recommends runs */
  const T = { sets: [{ key: 'base', script: L.script({ tables: { orders: P.base.orders, customers: P.base.customers, daily_active: P.base.daily_active, store_day: P.base.store_day } }, P.types, P.keys) }] };
  const quiet = [   /* id, what people write, what SQLite really gives, what the page recommends, what that gives */
    ['cast-date', 'SELECT CAST(order_ts AS DATE) FROM orders WHERE order_id = 1002', 2026, 'SELECT date(order_ts) FROM orders WHERE order_id = 1002', '2026-03-03'],
    ['cast-date', 'SELECT CAST(max(order_ts) AS TIMESTAMP) FROM orders', 2026, 'SELECT max(order_ts) FROM orders', '2026-03-09 15:00:00'],
    ['minus', "SELECT max(day) - min(day) FROM daily_active", 0, "SELECT date_diff('day', min(day), max(day)) FROM daily_active", undefined],
    ['minus', 'SELECT o.order_ts - c.signup_date FROM orders o JOIN customers c ON c.customer_id = o.customer_id WHERE order_id = 1002', 0, "SELECT date_diff('day', c.signup_date, o.order_ts) FROM orders o JOIN customers c ON c.customer_id = o.customer_id WHERE order_id = 1002", 57],
    ['minus', 'SELECT day - row_number() OVER (ORDER BY day) FROM daily_active LIMIT 1', 2025, "SELECT date(day, '-1 day') FROM daily_active ORDER BY day LIMIT 1", '2026-02-28'],
    ['minus', 'SELECT signup_date + 30 FROM customers WHERE customer_id = 1', 2056, "SELECT date(signup_date, '+30 days') FROM customers WHERE customer_id = 1", '2026-02-04'],
    ['strftime', "SELECT strftime(order_ts, '%Y-%m') FROM orders WHERE order_id = 1002", null, "SELECT strftime('%Y-%m', order_ts) FROM orders WHERE order_id = 1002", '2026-03']
  ];
  for (const [id, wrong, gives, right, want] of quiet) {
    const a = (await ask({ sets: T.sets, sql: wrong })).out.base, b = (await ask({ sets: T.sets, sql: right })).out.base, d = L.dialect(wrong, P.types), e = L.dialect(right, P.types);
    ok(!a.error && a.rows[0][0] === gives, id + ': SQLite runs it and gives ' + gives + ', got ' + JSON.stringify(a).slice(0, 160));
    ok(!b.error && (want === undefined ? b.rows[0][0] > 0 : b.rows[0][0] === want), id + ': the recommended text gives ' + want + ', got ' + JSON.stringify(b).slice(0, 160));
    ok(d.ids.includes(id) && d.quiet.length > 0 && !e.ids.length, id + ': the page has a line for the first text and none for the second: ' + d.ids + ' / ' + e.ids);
  }
  const loud = [
    ['cast', 'SELECT order_ts::date FROM orders', 'SELECT CAST(total AS INTEGER) FROM orders'], ['literal', "SELECT * FROM orders WHERE order_ts >= DATE '2026-03-03'", "SELECT * FROM orders WHERE order_ts >= '2026-03-03'"],
    ['interval', "SELECT order_ts + INTERVAL '1 day' FROM orders", "SELECT date(order_ts, '+1 day'), datetime(order_ts, '+30 minutes') FROM orders"], ['zone', "SELECT order_ts AT TIME ZONE 'UTC' FROM orders", 'SELECT order_ts FROM orders'],
    ['extract', 'SELECT EXTRACT(month FROM order_ts) FROM orders', "SELECT CAST(strftime('%m', order_ts) AS INTEGER) FROM orders"], ['extract', 'SELECT month(order_ts) FROM orders', "SELECT CAST(strftime('%w', order_ts) AS INTEGER) FROM orders"],
    ['trunc', "SELECT date_trunc('month', order_ts) FROM orders", "SELECT date(order_ts, 'start of month') FROM orders"], ['datediff', "SELECT datediff('day', order_ts, order_ts) FROM orders", "SELECT date_diff('day', order_ts, order_ts) FROM orders"],
    ['qualify', 'SELECT order_id FROM orders QUALIFY row_number() OVER (ORDER BY total) = 1', 'WITH r AS (SELECT order_id, row_number() OVER (ORDER BY total) AS rn FROM orders) SELECT order_id FROM r WHERE rn = 1'], ['top', 'SELECT TOP 2 order_id FROM orders', 'SELECT order_id FROM orders LIMIT 2'],
    ['fetch', 'SELECT order_id FROM orders FETCH FIRST 2 ROWS ONLY', 'SELECT order_id FROM orders LIMIT 2'], ['rollup', 'SELECT store_id, sum(total) FROM orders GROUP BY ROLLUP (store_id)', 'SELECT store_id, sum(total) FROM orders GROUP BY store_id UNION ALL SELECT NULL, sum(total) FROM orders'],
    ['distinct-on', 'SELECT DISTINCT ON (store_id) store_id, total FROM orders ORDER BY store_id, total DESC', 'SELECT DISTINCT store_id FROM orders'], ['greatest', 'SELECT greatest(total, 10) FROM orders', 'SELECT max(total, 10), min(total, 10) FROM orders'],
    ['ilike', "SELECT * FROM customers WHERE name ILIKE 'ana%'", "SELECT * FROM customers WHERE name LIKE 'ana%'"], ['now', 'SELECT now() FROM orders', "SELECT '2026-03-09' FROM orders"], ['lateral', 'SELECT * FROM orders o, LATERAL (SELECT 1) x', 'SELECT * FROM orders o'],
    ['nvl', "SELECT nvl(tier, 'none') FROM customers", "SELECT coalesce(tier, 'none') FROM customers"], ['to-char', "SELECT to_char(order_ts, 'YYYY') FROM orders", "SELECT strftime('%Y-%m', order_ts) FROM orders"], ['left', 'SELECT left(name, 3) FROM customers', 'SELECT substr(name, 1, 3) FROM customers'],
    ['position', "SELECT position('@' IN email) FROM customers", "SELECT instr(email, '@') FROM customers"], ['set-all', 'SELECT store_id FROM orders EXCEPT ALL SELECT 1', 'SELECT store_id FROM orders EXCEPT SELECT 1'], ['by-all', 'SELECT store_id, count(*) FROM orders GROUP BY ALL', 'SELECT store_id, count(*) FROM orders GROUP BY store_id'],
    ['lock', 'SELECT * FROM orders FOR UPDATE', 'SELECT * FROM orders']
  ], write = [
    ['merge', 'MERGE INTO store_day USING orders ON true WHEN MATCHED THEN DELETE', "INSERT INTO store_day VALUES (1, '2026-03-01', 1) ON CONFLICT (store_id, day) DO UPDATE SET revenue = excluded.revenue"],
    ['conflict', 'INSERT INTO store_day SELECT store_id, day, revenue FROM store_day ON CONFLICT (store_id, day) DO UPDATE SET revenue = excluded.revenue', 'INSERT INTO store_day SELECT store_id, day, revenue FROM store_day WHERE true ON CONFLICT (store_id, day) DO UPDATE SET revenue = excluded.revenue'],
    ['begin', 'START TRANSACTION; DELETE FROM orders; COMMIT', 'BEGIN; DELETE FROM orders; COMMIT;'], ['truncate', 'TRUNCATE TABLE orders', 'DELETE FROM orders'], ['using', 'DELETE FROM orders USING customers WHERE orders.customer_id = customers.customer_id', 'DELETE FROM orders WHERE customer_id IN (SELECT customer_id FROM customers)']
  ];
  for (const [list, check] of [[loud, undefined], [write, 'SELECT count(*) FROM orders']]) for (const [id, wrong, right] of list) {
    const a = (await ask({ sets: T.sets, sql: wrong, check })).out.base, b = (await ask({ sets: T.sets, sql: right, check })).out.base, d = L.dialect(wrong, P.types), e = L.dialect(right, P.types), err = a.error || a.failed;
    ok(!!err && err !== 'more than one', id + ': SQLite refuses it: ' + JSON.stringify(a).slice(0, 160));
    ok(!b.error && !b.failed, id + ': the recommended text runs: ' + JSON.stringify(b).slice(0, 160));
    ok(d.ids.includes(id) && !e.ids.length, id + ': the page has a line for the first text and none for the second: ' + d.ids + ' / ' + e.ids);
    const h = L.help(err || '', ['orders'], P.types, wrong, !!check); ok(h[0].startsWith('SQLite says: ') && h[1].length > 10, id + ': the help names the way to write it here');
  }
  L.DIALECT.forEach(d => ok(quiet.concat(loud, write).some(x => x[0] === d.id), 'dialect line ' + d.id + ' has a test'));
  /* right queries of the course never get a warning about their dialect, as long as they are written for SQLite */
  inPack.forEach(id => P.rounds[id].ready.filter(q => q.right).forEach(q => { const d = L.dialect(q.sql, P.types); ok(!d.quiet.length, id + ' "' + q.name + '" is right and gets no warning: ' + d.ids); }));

  /* change mode: an error, an open transaction, no change, no text */
  const tr = L.round(P, 'm10-ch-transfer'), run = async sql => { const o = (await ask({ sets: L.jobSets(tr), sql, check: tr.t.check })).out; return { o, j: o.base.error ? null : L.judge(tr, o) }; };
  let r = await run('BEGIN; UPDATE acct SET balance = balance - 30 WHERE id = 1; UPDATE acct SET balance = balance + 30 WHERE id = 2;'); ok(r.o.base.open === true && !r.j.ok && r.o.base.rows[0][2] === 100, 'BEGIN without COMMIT changes nothing, and the page knows it');
  r = await run('SELECT * FROM acct;'); ok(r.o.base.changed === 0 && !r.j.ok, 'a SELECT changes no row');
  r = await run('   -- nothing\n'); ok(r.o.base.error === 'empty', 'a comment alone is no statement');
  r = await run('UPDATE acct SET balanse = 1;'); ok(/no such column/.test(r.o.base.failed) && Object.keys(r.o).length === 1, 'a wrong name stops at the first version');
  r = await run('DROP TABLE acct;'); ok(/no such table/.test(r.o.base.error), 'a dropped table gives an error, not a crash');
  const up = L.round(P, 'm9-ch-upsert'), twice = (await ask({ sets: L.jobSets(up), check: up.t.check, sql: "UPDATE store_day SET revenue = (SELECT revenue FROM incoming i WHERE i.store_id = store_day.store_id AND i.day = store_day.day) WHERE EXISTS (SELECT 1 FROM incoming i WHERE i.store_id = store_day.store_id AND i.day = store_day.day); INSERT INTO store_day VALUES (1, '2026-03-06', 44.00);" })).out;
  const tj = L.judge(up, twice); ok(L.compare(twice.again.rows, up.t.expect.again).ok && twice.again.failed && !tj.ok && same(tj.sets.filter(c => !c.ok).map(c => c.key), ['again']), 'a load that stops with an error on its second run is wrong, also when the rows look right');

  /* read mode: order, NULL, names, limits */
  const st = L.round(P, 'm1-ch-store'), one = async (task, sql) => { const o = (await ask({ sets: L.jobSets(task), sql, plan: !!task.t.index })).out; return o.base.error ? o.base : L.judge(task, o); };
  let j = await one(st, "SELECT store_id, count(*) AS orders, sum(total) AS revenue FROM orders WHERE status = 'paid' GROUP BY store_id ORDER BY revenue"); ok(!j.ok && j.base.order === 'no' && !j.base.extra.length, 'the right rows in the wrong order');
  j = await one(st, "SELECT sum(total) AS revenue, store_id, count(*) AS orders FROM orders WHERE status = 'paid' GROUP BY store_id ORDER BY revenue DESC"); ok(j.ok, 'the columns can stand in another order');
  j = await one(st, "SELECT store_id, count(*), sum(total) FROM orders WHERE status = 'paid' GROUP BY 1 ORDER BY 3 DESC"); ok(j.ok, 'the names of the columns do not decide');
  j = await one(st, "SELECT store_id, sum(total) FROM orders WHERE status = 'paid' GROUP BY 1 ORDER BY 2 DESC"); ok(!j.ok && !j.base.width, 'a missing column is named');
  const day = L.round(P, 'm4-ch-daily'); j = await one(day, day.t.ref.replace(' NULLS LAST', '')); ok(!j.ok && j.base.order === 'null', 'NULL at the top is named as the reason');
  j = await one(st, 'SELECT 1; SELECT 2'); ok(j.error === 'more than one', 'two queries get a clear answer');
  j = await one(st, 'DELETE FROM orders'); ok(/readonly/.test(j.error), 'the tables can only be read');
  j = await one(st, 'SELECT a.order_id FROM orders a, orders b, orders c'); ok(j.base.more && j.base.rows.length === L.MAX_ROWS, 'long results stop at ' + L.MAX_ROWS + ' rows');
  const pl = L.round(P, 'm11-ch-range'); j = await one(pl, "SELECT count(*) AS orders FROM orders WHERE substr(order_ts, 1, 10) = '2026-03-03'"); ok(!j.ok && j.onlyPlan && j.slow, 'right rows with a slow plan are not solved');
  /* a plan can go through a real index of the table, and the tables of the page never lose it */
  ok(Object.keys(P.rounds).filter(id => P.rounds[id].index).length === 2, 'two rounds look at the plan');
  console.log('engine: ' + inPack.length + ' rounds, ' + versions + ' versions of the tables, ' + queries + ' queries, ' + mostly + ' of them right');
}

module.exports = { ok, count: () => [n, bad] };
(async () => {
  if (process.argv[2] !== 'browser') await engine();
  if (process.argv[2] !== 'engine') await require('./practice-browser')(ok);
  console.log(n + ' checks, ' + bad + ' failed'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
