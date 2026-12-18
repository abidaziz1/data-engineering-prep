/* Look-ups into js/real.js, the file that table-formats/verify/capture_tf.py writes: what PyIceberg, delta-rs, DuckDB and Python printed and did when the programs of the course ran.
   Each look-up throws when a key is missing, so a typo in a lesson fails the lint instead of showing "undefined".
   Spark, Trino, Flink, Hive, Databricks, Snowflake, BigQuery, an object store and a catalog service did not run. */
(function () {
  var LAB = (window.LAB = window.LAB || {});
  var R = LAB.real;
  if (!R) throw new Error('js/real.js is missing. Run: python table-formats/verify/capture_tf.py');

  function need(bag, key, what) {
    var v = bag && bag[key];
    if (v === undefined || v === null) throw new Error('real.js has no ' + what + ' "' + key + '". Re-run capture_tf.py or fix the key.');
    return v;
  }

  var G = (LAB.get = {
    meta: function (k) { return need(R.meta, k, 'meta value'); },
    /* a file of the course project that was built, run or shown */
    file: function (k) { return need(R.files, k, 'file').replace(/\n+$/, ''); },
    /* recorded text: tool output, an error message, a log */
    text: function (k) { return need(R.text, k, 'text'); },
    /* a recorded result table: {cols, rows} */
    table: function (k) { return need(R.tables, k, 'table'); },
    /* some columns of a table */
    cols: function (k, names) {
      var t = G.table(k), ix = names.map(function (n) { var i = t.cols.indexOf(n); if (i < 0) throw new Error('table "' + k + '" has no column ' + n); return i; });
      return { cols: names, rows: t.rows.map(function (r) { return ix.map(function (i) { return r[i]; }); }) };
    },
    /* the rows of a table where a column has one of the values */
    where: function (k, col, vals) {
      var t = G.table(k), i = t.cols.indexOf(col);
      if (i < 0) throw new Error('table "' + k + '" has no column ' + col);
      return { cols: t.cols, rows: t.rows.filter(function (r) { return vals.indexOf(r[i]) >= 0; }) };
    },
    /* a recorded set of numbers, lists and small facts */
    counts: function (k) { return need(R.counts, k, 'counts'); },
    /* a number with thousands separators; money keeps two decimals when it has cents */
    n: function (x) { var v = Number(x); return v.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 }); },
    /* money with two decimals and thousands separators: 1369193.9 becomes 1,369,193.90 */
    money: function (x) { return Number(x).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); },
    /* bytes in decimal units with three significant digits, the way DuckDB prints sizes: 202280362 becomes 202 MB, 22336612 becomes 22.3 MB */
    bytes: function (b) {
      var u = ['B', 'kB', 'MB', 'GB', 'TB', 'PB'], i = 0, v = Number(b), s;
      for (;;) {
        while (v >= 1000 && i < u.length - 1) { v /= 1000; i++; }
        s = i === 0 ? String(Math.round(v)) : v >= 100 ? String(Math.round(v)) : v >= 10 ? (Math.round(v * 10) / 10).toFixed(1) : (Math.round(v * 100) / 100).toFixed(2);
        if (Number(s) >= 1000 && i < u.length - 1) { v = Number(s); continue; }
        break;
      }
      return s + ' ' + u[i];
    },
    /* a length of time in words: 45 s, 5 min 30 s, 9 h 6 min */
    dur: function (sec) {
      sec = Math.round(Number(sec));
      if (sec < 60) return sec + ' s';
      if (sec < 3600) { var s = sec % 60; return Math.floor(sec / 60) + ' min' + (s ? ' ' + s + ' s' : ''); }
      var m = Math.round((sec % 3600) / 60), h = Math.floor(sec / 3600);
      if (m === 60) { h += 1; m = 0; }
      return h + ' h' + (m ? ' ' + m + ' min' : '');
    },
    /* a number with one decimal that drops a trailing zero: 47.0 becomes 47, 4.6 stays 4.6 */
    one: function (x) { return String(Number(Number(x).toFixed(1))); },
    /* one row of a table as an object, picked by the value in its first column */
    row: function (k, first) {
      var t = G.table(k), r = t.rows.filter(function (x) { return String(x[0]) === String(first); })[0], o = {};
      if (!r) throw new Error('table "' + k + '" has no row that starts with ' + first);
      t.cols.forEach(function (c, i) { o[c] = r[i]; });
      return o;
    },
    /* the 1-based number of the first line that matches a pattern, so lessons never count lines by hand */
    at: function (code, re) {
      var l = code.split('\n');
      for (var i = 0; i < l.length; i++) if (re.test(l[i])) return i + 1;
      throw new Error('no line matches ' + re + ' in ' + code.slice(0, 60));
    },
    /* [first, last] line numbers: from the first line that matches `a` to the first line at or after it that matches `b` */
    span: function (code, a, b) {
      var s = G.at(code, a);
      if (!b) return [s, s];
      var l = code.split('\n');
      for (var i = s - 1; i < l.length; i++) if (b.test(l[i])) return [s, i + 1];
      throw new Error('no line matches ' + b + ' after line ' + s);
    },
    lines: function (text, a, b) { return text.split('\n').slice(a - 1, b).join('\n'); },
    grep: function (text, re) { return text.split('\n').filter(function (l) { return re.test(l); }).join('\n'); },
    /* a lesson relies on a fact in the recording: fail the lint when a new recording says otherwise */
    expect: function (cond, msg) { if (!cond) throw new Error('lesson no longer matches the recording: ' + msg); return true; },
    /* terminal lines from pairs of [command, output]. A line that looks like an error is shown in red. */
    term: function (pairs, d) {
      var out = [];
      pairs.forEach(function (p) {
        out.push({ c: 'cmd', t: '$ ' + p[0], d: 350 });
        if (p[1]) p[1].split('\n').forEach(function (ln) { out.push({ c: /rror|denied|refused|cannot|failed|No such|not allowed|Permission|Read-only|not a TTY|did not|unknown/.test(ln) ? 'err' : 'out', t: ln, d: d || 40 }); });
      });
      return out;
    },
    /* terminal lines from recorded plain text. o.cmd is printed first. */
    plain: function (text, o) {
      o = o || {};
      var out = [];
      if (o.cmd) out.push({ c: 'cmd', t: '$ ' + o.cmd, d: 350 });
      text.split('\n').forEach(function (ln) {
        if (/^python( |$)/.test(ln)) { out.push({ c: 'cmd', t: '$ ' + ln, d: 350 }); return; }      /* a recorded text holds the command that ran, then what it printed. Only python is a command: "duckdb with a primary key: ..." is a line that a program printed. */
        var c = /passed|PASS|^PASSED|SUCCESS|success/.test(ln) ? 'ok' : /FAILED|FAIL\b|Error|failed|^E |Traceback|ERROR|^exit code [1-9]/.test(ln) ? 'err' : 'out';
        out.push({ c: c, t: ln, d: o.d || 40 });
      });
      return out;
    }
  });

  /* The coding round (js/round.js, written by verify/capture_round.py): one replay of a Delta log that is right and seven that are not, run on nine real logs that delta-rs wrote,
     with the folder listed in two orders. Spark, Iceberg and a catalog did not run, and the folders that the replays read hold the log and no data file. */
  var RO = LAB.round;
  if (!RO) throw new Error('js/round.js is missing. Run: python table-formats/verify/capture_round.py');
  G.round = {
    meta: function (k) { return need(RO.meta, k, 'round meta value'); },
    /* a file of the round: "solution", "starter" or "wrong/<id>" */
    file: function (k) { return need(RO.files, k, 'round file').replace(/\n+$/, ''); },
    /* the nine cases in the order that the checker runs them: [{ id, title, what, asks, operations, folder, expected }] */
    cases: function () { return RO.scenarios.slice(); },
    one: function (id) {
      var c = RO.scenarios.filter(function (x) { return x.id === id; })[0];
      if (!c) throw new Error('round has no case ' + id);
      return c;
    },
    /* the lines of one commit file as a table: { case, version, cols, rows } */
    sample: function () { return RO.sample; },
    /* every run of the solution or of a wrong replay, one for each case and listing: [{ case, listing, ok, said, returned }] */
    checks: function (k) { return need(RO.checks, k, 'round checks'); },
    failed: function (k) { return G.round.checks(k).filter(function (c) { return !c.ok; }); },
    /* the ids of the cases that a replay gets wrong with at least one listing, in order */
    failedCases: function (k) {
      var out = [];
      G.round.failed(k).forEach(function (c) { if (out.indexOf(c.case) < 0) out.push(c.case); });
      return out;
    },
    /* one run: the replay, the case and the listing ("ascending" or "descending") */
    run: function (k, id, listing) {
      var r = G.round.checks(k).filter(function (c) { return c.case === id && c.listing === listing; })[0];
      if (!r) throw new Error('round has no run of ' + k + ' on ' + id + ' with the ' + listing + ' listing');
      return r;
    },
    /* the lines that a wrong replay removed from the solution, and the lines that it added: { removed, added } */
    diff: function (k) { return need(RO.diff, k, 'round change'); },
    /* what check_round.py printed for the solution or a wrong replay: the command, the lines and the exit code, as recorded text */
    cli: function (k) { return need(RO.cli, k, 'round output'); },
    /* the replays in the order that the lessons show them: the solution first */
    order: function () { return RO.order.slice(); },
    /* the name of an ask: null is the newest version */
    ask: function (a) { return a === null ? 'the newest version' : 'version ' + a; }
  };
})();
