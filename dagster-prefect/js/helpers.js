/* Look-ups into js/real.js, the file that dagster-prefect/verify/capture_dp.py writes: what Dagster and Prefect printed and did when the programs of the course ran.
   Each look-up throws when a key is missing, so a typo in a lesson fails the lint instead of showing "undefined".
   The Dagster daemon and web server, Dagster+, Prefect Cloud, Airflow, Docker, Kubernetes and every cloud service did not run. */
(function () {
  var LAB = (window.LAB = window.LAB || {});
  var R = LAB.real;
  if (!R) throw new Error('js/real.js is missing. Run: python dagster-prefect/verify/capture_dp.py');

  function need(bag, key, what) {
    var v = bag && bag[key];
    if (v === undefined || v === null) throw new Error('real.js has no ' + what + ' "' + key + '". Re-run capture_dp.py or fix the key.');
    return v;
  }
  function pad(s, w) { s = String(s); while (s.length < w) s += ' '; return s; }

  var G = (LAB.get = {
    meta: function (k) { return need(R.meta, k, 'meta value'); },
    /* a file of the course project that was run or shown */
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
    /* a number with thousands separators */
    n: function (x) { var v = Number(x); return v.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 }); },
    /* money from cents: 16000 becomes $160.00, 111775 becomes $1,117.75 */
    usd: function (cents) { return '$' + (Number(cents) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); },
    /* one row of a table as an object, picked by the value in its first column */
    row: function (k, first) {
      var t = G.table(k), r = t.rows.filter(function (x) { return String(x[0]) === String(first); })[0], o = {};
      if (!r) throw new Error('table "' + k + '" has no row that starts with ' + first);
      t.cols.forEach(function (c, i) { o[c] = r[i]; });
      return o;
    },
    /* the rows of a table as objects */
    objs: function (k) {
      var t = G.table(k);
      return t.rows.map(function (r) { var o = {}; t.cols.forEach(function (c, i) { o[c] = r[i]; }); return o; });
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
        if (p[1]) p[1].split('\n').forEach(function (ln) { out.push({ c: /rror|denied|refused|cannot|failed|No such|not allowed|Permission|unknown/.test(ln) ? 'err' : 'out', t: ln, d: d || 40 }); });
      });
      return out;
    },
    /* terminal lines from recorded plain text. o.cmd is printed first. */
    plain: function (text, o) {
      o = o || {};
      var out = [];
      if (o.cmd) out.push({ c: 'cmd', t: '$ ' + o.cmd, d: 350 });
      text.split('\n').forEach(function (ln) {
        if (/^python( |$)/.test(ln)) { out.push({ c: 'cmd', t: '$ ' + ln, d: 350 }); return; }      /* a recorded text holds the command that ran, then what it printed */
        if (/^\$ /.test(ln)) { out.push({ c: 'cmd', t: ln, d: 350 }); return; }                      /* a program that ran other commands printed them with a dollar sign */
        var c = /\bpassed\b|^PASS\b|SUCCESS|Completed\b|RUNNING/.test(ln) ? 'ok' : /FAILED|FAIL\b|Error|failed|FAILURE|Failed|Traceback|ERROR|RolledBack/.test(ln) ? 'err' : /Retrying|STEP_UP_FOR_RETRY|STOPPED/.test(ln) ? 'warn' : 'out';
        out.push({ c: c, t: ln, d: o.d || 40 });
      });
      return out;
    },
    /* the lines of a recorded Dagster event log, coloured by what happened. nodes maps a step name to a node of a diagram, so the diagram follows the log. */
    drive: function (lines, nodes) {
      nodes = nodes || {};
      lines.forEach(function (l) {
        var m = l.t.match(/^([A-Z_]+)\s+(\S+)/), ev = m ? m[1] : (/^[A-Z_]+$/.test(l.t) ? l.t : ''), node = m && nodes[m[2]];
        function set(c, st) { l.c = c; if (node && st) { l.node = node; l.st = st; } }
        if (ev === 'STEP_START') set('dim', 'run');
        else if (ev === 'ASSET_MATERIALIZATION') set('ok', 'ok');
        else if (ev === 'ASSET_CHECK_EVALUATION') set(/FAILED/.test(l.t) ? 'err' : 'ok', /FAILED/.test(l.t) ? 'fail' : 'ok');
        else if (ev === 'STEP_UP_FOR_RETRY') set('warn', 'retry');
        else if (ev === 'STEP_RESTARTED') set('dim', 'run');
        else if (ev === 'STEP_FAILURE') set('err', 'fail');
        else if (ev === 'STEP_SUCCESS') set('dim');
        else if (ev === 'PIPELINE_SUCCESS') set('ok');
        else if (ev === 'PIPELINE_FAILURE') set('err');
      });
      return lines;
    },
    /* the rows of a recorded Dagster event log as terminal lines. nodes maps a step name to a node of a diagram, so the diagram follows the log. */
    events: function (rows, nodes, d) {
      nodes = nodes || {};
      return rows.map(function (r) {
        var ev = r[0], step = r[1], det = r[2].replace(new RegExp('^' + step + '\\s*'), ''), line = { c: 'out', t: pad(ev, 23) + ' ' + step + (det ? '  ' + det : ''), d: d || 90 }, node = nodes[step];
        if (node) line.node = node;
        if (ev === 'STEP_START') { line.c = 'dim'; if (node) line.st = 'run'; }
        else if (ev === 'ASSET_MATERIALIZATION') { line.c = 'ok'; if (node) line.st = 'ok'; }
        else if (ev === 'ASSET_CHECK_EVALUATION') { line.c = /FAILED/.test(det) ? 'err' : 'ok'; if (node) line.st = /FAILED/.test(det) ? 'fail' : 'ok'; }
        else if (ev === 'STEP_UP_FOR_RETRY') { line.c = 'warn'; if (node) line.st = 'retry'; }
        else if (ev === 'STEP_RESTARTED') { line.c = 'dim'; if (node) line.st = 'run'; }
        else if (ev === 'STEP_FAILURE') { line.c = 'err'; if (node) line.st = 'fail'; }
        else if (ev === 'PIPELINE_SUCCESS') line.c = 'ok';
        else if (ev === 'PIPELINE_FAILURE') line.c = 'err';
        else if (ev === 'STEP_SUCCESS') line.c = 'dim';
        return line;
      });
    }
  });

  /* The coding round (js/round.js, written by verify/capture_round.py): one sensor that is right and eight that are not, each crashed at every tick, in two places.
     Dagster did not run. verify/round/roundlib.py plays the daemon with the rules of dagster/_daemon/sensor.py: a request whose run key already has a run is skipped, and the cursor is saved when a tick ends. */
  var RO = LAB.round;
  if (!RO) throw new Error('js/round.js is missing. Run: python dagster-prefect/verify/capture_round.py');
  G.round = {
    meta: function (k) { return need(RO.meta, k, 'round meta value'); },
    /* a file of the round: "solution", "starter" or "wrong/<id>" */
    file: function (k) { return need(RO.files, k, 'round file').replace(/\n+$/, ''); },
    /* the six listings of the inbox: [{ tick, files, what }] */
    script: function () { return RO.script.map(function (e) { return { tick: e.tick, files: e.files.slice(), what: e.what }; }); },
    /* the files that landed, in order of the names */
    landed: function () { return RO.landed.slice(); },
    /* one recorded run of the six ticks: { crash_at, where, trace: [{ tick, asked, cursor }], runs: [[file, key, tick]], again, skipped }. The key is "<sensor>/<clean|during<k>|between<k>>" */
    run: function (k) { return need(RO.traces, k, 'round run'); },
    /* the four checks of the solution or of a wrong sensor: [{ check, title, ok, runs, wrong, counts, first, said }] */
    checks: function (k) { return need(RO.checks, k, 'round checks'); },
    check: function (k, id) {
      var c = G.round.checks(k).filter(function (x) { return x.check === id; })[0];
      if (!c) throw new Error('round has no check ' + id + ' for ' + k);
      return c;
    },
    failed: function (k) { return G.round.checks(k).filter(function (c) { return !c.ok; }); },
    /* the lines that a wrong sensor removed from the solution, and the lines that it added: { removed, added } */
    diff: function (k) { return need(RO.diff, k, 'round change'); },
    /* what check_round.py printed for the solution or a wrong sensor: the command, the lines and the exit code, as recorded text */
    cli: function (k) { return need(RO.cli, k, 'round output'); },
    /* the sensors in the order that the lessons show them: the solution first */
    order: function () { return RO.order.slice(); }
  };
})();
