/* Look-ups into js/real.js, which retry-case/verify/capture_retry.py writes after running every statement on DuckDB, PostgreSQL and SQLite.
   Each look-up throws when something is missing, so a typo in a lesson fails the lint instead of showing "undefined". */
(function () {
  var LAB = (window.LAB = window.LAB || {}), R = LAB.real;
  if (!R) throw new Error('js/real.js is missing. Run: python3 retry-case/verify/capture_retry.py');
  function need(v, what) { if (v === undefined || v === null) throw new Error('real.js has no ' + what); return v; }
  var S = (LAB.retry = {
    money: function (v) { return v === null ? 'NULL' : Number(v).toFixed(2); },
    shown: function (k) { return need(R.shown[k], 'shown ' + k); },
    task: function (k) { return need(R.tasks[k], 'task ' + k); },
    ready: function (t, name) { return need(S.task(t).ready.filter(function (q) { return q.name === name; })[0], 'ready answer ' + name); },
    set: function (k) { return need(R.sets[k], 'data set ' + k); },
    expect: function (ok, what) { if (!ok) throw new Error('The recording no longer says: ' + what); },
    span: function (code, a, b) {
      var l = code.split('\n'), i = l.findIndex(function (x) { return a.test(x); }), j = b ? l.findIndex(function (x, k) { return k >= i && b.test(x); }) : i;
      if (i < 0 || j < 0) throw new Error('no line matches ' + a + ' ' + (b || '')); return [i + 1, j + 1];
    },
    sum: function (rows, col) { return rows.reduce(function (t, r) { return t + r[col]; }, 0); }
  });
})();
