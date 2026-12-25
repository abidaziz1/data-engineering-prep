/* Runs the SQL of a learner in SQLite, inside a worker, so a slow query cannot freeze the page. shared/js/sql-lab.js starts it on the first Run,
   and ends it when a query takes too long. Every run gets new tables. Nothing is sent anywhere: the only files it loads are the two of shared/vendor/sql.js.

   A job has the sets of tables ({ key, script, times }), the SQL and a mode:
     read     one statement, and the tables are read only while it runs
     change   statements that change a table (check). They run in order and stop at the first error, like a script that stops on errors. An open transaction is
              rolled back at the end. Then the query in check reads the table.
     plan     like read, and the first set also returns EXPLAIN QUERY PLAN
     desk     the SQL desk: every statement runs in order, and each one that returns columns gives a table. Writing is allowed, because the database is thrown
              away after the run */
'use strict';
importScripts('../vendor/sql.js/sql-wasm.js');
var engine = initSqlJs({ locateFile: function (f) { return '../vendor/sql.js/' + f; } });
engine.then(function (SQL) {
  var db = new SQL.Database(); postMessage({ ready: db.exec('SELECT sqlite_version()')[0].values[0][0] }); db.close();
}, function (e) { postMessage({ failed: text(e) }); });
function text(e) { return String((e && e.message) || e); }

/* ---------- two functions that PostgreSQL or DuckDB have and SQLite does not. dev/practice-test.js compares them with the real ones ---------- */
function splitPart(s, sep, n) {
  if (s === null || sep === null || n === null) return null;
  if (n === 0) throw new Error('field position must not be zero');
  var p = sep === '' ? [String(s)] : String(s).split(sep), i = n > 0 ? n - 1 : p.length + n;
  return i >= 0 && i < p.length ? p[i] : '';
}
/* date_diff('day', a, b) of DuckDB: how many times the unit changes between a and b. From 23:50 to 00:10 is 1 day. */
function dateDiff(unit, a, b) {
  if (unit === null || a === null || b === null) return null;
  function at(x) { var m = /^(\d{4})-(\d\d)-(\d\d)(?:[ T](\d\d):(\d\d)(?::(\d\d))?)?/.exec(String(x)); if (!m) throw new Error('date_diff cannot read this date: ' + x); return m.slice(1).map(function (v) { return +(v || 0); }); }
  var p = at(a), q = at(b), S = { second: 1, minute: 60, hour: 3600, day: 86400 }, u = String(unit).toLowerCase().replace(/s$/, '');
  function sec(t) { return Date.UTC(t[0], t[1] - 1, t[2], t[3], t[4], t[5]) / 1000; }
  if (u === 'year') return q[0] - p[0];
  if (u === 'month') return (q[0] - p[0]) * 12 + q[1] - p[1];
  if (!S[u]) throw new Error('date_diff knows second, minute, hour, day, month and year here, not ' + unit);
  return Math.floor(sec(q) / S[u]) - Math.floor(sec(p) / S[u]);
}
function open(SQL, script) {
  var db = new SQL.Database();
  db.create_function('split_part', splitPart); db.create_function('date_diff', dateDiff);
  db.run(script); return db;
}
function rowsOf(st, max) {
  var rows = [], more = false;
  while (st.step()) { if (rows.length >= max) { more = true; break; } rows.push(st.get()); }
  return { rows: rows, more: more };
}

function read(SQL, set, job, plan) {
  var db = open(SQL, set.script);
  try {
    db.run('PRAGMA query_only = 1');
    var it = db.iterateStatements(job.sql), first = it.next();
    if (first.done) return { error: 'empty' };
    var cols = first.value.getColumnNames(), got = rowsOf(first.value, job.max);
    var second; try { second = it.next(); } catch (e) { second = { done: false }; }
    if (!second.done) return { error: 'more than one' };
    if (!cols.length) return { error: 'no table' };
    var out = { cols: cols, rows: got.rows, more: got.more };
    if (plan) { var p = db.exec('EXPLAIN QUERY PLAN ' + job.sql.replace(/;\s*$/, ''))[0]; out.plan = p ? p.values.map(function (r) { return r[3]; }) : []; }
    return out;
  } catch (e) { return { error: text(e) }; }
  finally { db.close(); }
}

function change(SQL, set, job) {
  var db = open(SQL, set.script), failed = '', n = 0;
  try {
    var before = db.exec('SELECT total_changes()')[0].values[0][0];
    for (var k = 0; k < (set.times || 1) && !failed; k++) {
      try { for (var it = db.iterateStatements(job.sql), x = it.next(); !x.done; x = it.next()) { n++; rowsOf(x.value, 1000); } } catch (e) { failed = text(e); }
    }
    if (!n && !failed) return { error: 'empty' };
    var changed = db.exec('SELECT total_changes()')[0].values[0][0] - before, left = false;
    try { db.run('ROLLBACK'); left = true; } catch (e) { /* no transaction was open */ }
    var st = db.prepare(job.check), got = rowsOf(st, job.max), cols = st.getColumnNames(); st.free();
    var out = { cols: cols, rows: got.rows, more: got.more, changed: changed };
    if (failed) out.failed = failed;
    if (left && !failed) out.open = true;                       /* BEGIN without COMMIT */
    return out;
  } catch (e) { return { error: failed || text(e) }; }
  finally { db.close(); }
}

/* statements that never change rows: the desk says that they ran, not that they changed 0 */
var NO_ROWS = /^(\s|--[^\n]*\n|\/\*[\s\S]*?\*\/)*(create|drop|alter|begin|commit|rollback|pragma)\b/i;
function desk(SQL, set, job) {
  var db = open(SQL, set.script), results = [], n = 0, running = false, count = db.prepare('SELECT total_changes()');
  function changes() { count.step(); var v = count.get()[0]; count.reset(); return v; }
  try {
    var it = db.iterateStatements(job.sql);
    for (var x = it.next(); !x.done; x = it.next()) {
      n++; running = true;
      var st = x.value, cols = st.getColumnNames(), before = changes();
      var got = rowsOf(st, cols.length ? job.max : 1000);
      if (cols.length) results.push({ n: n, cols: cols, rows: got.rows, more: got.more });
      else results.push({ n: n, changed: changes() - before, noRows: NO_ROWS.test(st.getSQL()) });
      if (results.length > 8) results.shift();               /* a long script keeps its last results */
      running = false;
    }
    return n ? { results: results, statements: n } : { error: 'empty' };
  } catch (e) { return { error: text(e), at: running ? n : n + 1, results: results }; }          /* SQLite refuses a statement before it runs it, too */
  finally { count.free(); db.close(); }
}

onmessage = function (m) {
  var job = m.data;
  engine.then(function (SQL) {
    var t = Date.now(), out = {};
    for (var i = 0; i < job.sets.length; i++) {
      var s = job.sets[i];
      out[s.key] = job.desk ? desk(SQL, s, job) : job.check ? change(SQL, s, job) : read(SQL, s, job, job.plan && !i);
      if (out[s.key].error || (!i && out[s.key].failed)) break;   /* the same query fails the same way on the next tables */
    }
    postMessage({ id: job.id, out: out, ms: Date.now() - t });
  });
};
