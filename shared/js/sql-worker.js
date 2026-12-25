/* Runs one query of a learner in SQLite, inside a worker, so a slow query cannot freeze the page. shared/js/sql-lab.js starts it on the first Run,
   and ends it when a query takes too long. Every run gets new tables, and the tables are read only while the query runs.
   Nothing is sent anywhere: the only files it loads are the two of shared/vendor/sql.js. */
'use strict';
importScripts('../vendor/sql.js/sql-wasm.js');
var engine = initSqlJs({ locateFile: function (f) { return '../vendor/sql.js/' + f; } });
engine.then(function (SQL) {
  var db = new SQL.Database(); postMessage({ ready: db.exec('SELECT sqlite_version()')[0].values[0][0] }); db.close();
}, function (e) { postMessage({ failed: String((e && e.message) || e) }); });

function run(SQL, script, sql, max) {
  var db = new SQL.Database();
  try {
    db.run(script); db.run('PRAGMA query_only = 1');
    var it = db.iterateStatements(sql), first = it.next();
    if (first.done) return { error: 'empty' };
    var st = first.value, cols = st.getColumnNames(), rows = [], more = false;
    while (st.step()) { if (rows.length >= max) { more = true; break; } rows.push(st.get()); }
    var second; try { second = it.next(); } catch (e) { second = { done: false }; }
    if (!second.done) return { error: 'more than one' };
    if (!cols.length) return { error: 'no table' };
    return { cols: cols, rows: rows, more: more };
  } catch (e) { return { error: String((e && e.message) || e) }; }
  finally { db.close(); }
}
onmessage = function (m) {
  var job = m.data;
  engine.then(function (SQL) {
    var t = Date.now(), out = {};
    for (var i = 0; i < job.sets.length; i++) { var s = job.sets[i]; out[s.key] = run(SQL, s.script, job.sql, job.max); if (out[s.key].error) break; }   /* the same query fails the same way on the next tables */
    postMessage({ id: job.id, out: out, ms: Date.now() - t });
  });
};
