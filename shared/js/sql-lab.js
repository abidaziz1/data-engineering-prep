/* SQL that runs in the browser. Two screens use it: the case of sales-report (LAB.W.sqltask), and the coding rounds of the SQL course (R.challenge in render2.js).

   A course records its tasks first (sales-report/verify/capture_sales.py, sql/verify/capture_practice.py): the start query, the tables, the expected rows for the
   tables on the page and for changed tables, and a few ready queries with their recorded rows.
   Your query is judged by the rows it returns on all of these tables. How you write it does not matter.

   Two ways to work:
     your own SQL    SQLite (sql.js) in a worker. It loads on the first Run. Limits: 4 seconds and 200 rows. Reset brings the start query back.
     ready queries   choose one and see its recorded rows. No download and no typing. This is also what you get when the engine cannot load.
   Your query is saved in this browser with your progress. It is never sent and never counted.

   LAB.SqlLab.mount(box, s, A, task, opts) draws one exercise. A task is { types, keys, meta, sets: { <key>: { name, why, tables, times, constraint } }, t: { tables, cols, sets,
   notes, zeroOrNull, expect, start, ref, ready, order, dec, check, index } }. LAB.SqlLab.round(pack, id) makes one from js/practice.js. */
(function () {
  var LAB = (window.LAB = window.LAB || {}), W = LAB.W || (LAB.W = {}), H = LAB.H, esc = LAB.esc, md = LAB.md;     /* the SQL desk has no screens, only the engine */
  var HERE = (typeof document !== 'undefined' && document.currentScript && document.currentScript.src) || '';
  var MAX_ROWS = 200, MAX_MS = 4000, SLOW_MS = 8000, SIZE = '750 KB';
  var L = (LAB.SqlLab = { MAX_ROWS: MAX_ROWS, MAX_MS: MAX_MS });

  /* ---------- tables ---------- */
  function lit(v) { return v === null ? 'NULL' : typeof v === 'number' || typeof v === 'boolean' ? String(v) : "'" + String(v).replace(/'/g, "''") + "'"; }
  /* The statements that make the tables of one set. SQLite has no decimal type. Money is REAL here, so 5.00 / 2 is 2.5 and not 2. */
  L.script = function (set, types, keys, index) {
    return Object.keys(set.tables).map(function (n) {
      var rows = set.tables[n], more = [], ix = index && index[n];
      if (keys && keys[n]) more.push(keys[n]);
      if (set.constraint && set.constraint[n]) more.push(set.constraint[n]);
      return 'CREATE TABLE ' + n + ' (' + types[n].map(function (c) { return c[0] + ' ' + (/^DECIMAL/.test(c[1]) ? 'REAL' : c[1]); }).concat(more).join(', ') + ');' +
        (rows.length ? 'INSERT INTO ' + n + ' VALUES ' + rows.map(function (r) { return '(' + r.map(lit).join(', ') + ')'; }).join(', ') + ';' : '') +
        (ix ? 'CREATE INDEX ' + ix[0] + ' ON ' + n + ' (' + ix[1] + ');' : '');
    }).join('\n');
  };
  /* A changed version of the tables: add rows, cut the rows with these keys, or edit one row. sql/verify/capture_practice.py has the same function. */
  L.patch = function (types, base, names, patch) {
    var out = {};
    names.forEach(function (n) {
      var at = types[n].map(function (c) { return c[0]; }), rows = base[n].map(function (r) { return r.slice(); });
      ((patch || {})[n] || []).forEach(function (p) {
        if (p[0] === 'add') rows = rows.concat(p[1].map(function (r) { return r.slice(); }));
        else if (p[0] === 'cut') rows = rows.filter(function (r) { return p[1].indexOf(r[0]) < 0; });
        else rows.forEach(function (r) { if (Object.keys(p[1][0]).every(function (c) { return r[at.indexOf(c)] === p[1][0][c]; })) Object.keys(p[1][1]).forEach(function (c) { r[at.indexOf(c)] = p[1][1][c]; }); });
      });
      out[n] = rows;
    });
    return out;
  };
  /* one coding round of js/practice.js as a task */
  L.round = function (P, id) {
    var r = P.rounds[id], sets = {}, t = { notes: [], zeroOrNull: [] };
    r.sets.forEach(function (x) { sets[x.key] = { name: x.name, why: x.why, tables: L.patch(P.types, P.base, r.tables, x.patch), times: x.times, constraint: x.constraint }; });
    Object.keys(r).forEach(function (k) { t[k] = r[k]; });
    t.sets = r.sets.map(function (x) { return x.key; });
    return { types: P.types, keys: P.keys, meta: P.meta, sets: sets, t: t };
  };
  function jobSets(task) { return task.t.sets.concat(task.t.notes).map(function (k) { var x = task.sets[k]; return { key: k, script: L.script(x, task.types, task.keys, task.t.index), times: x.times }; }); }
  L.jobSets = jobSets;
  function isMoney(name) { return /total|amount|sales|shipping|revenue|price/.test(name || ''); }
  function cell(v, money) { return v === null || v === undefined ? 'NULL' : typeof v === 'number' ? (typeof money === 'number' ? v.toFixed(money) : money || v % 1 !== 0 ? v.toFixed(2) : String(v)) : String(v); }
  L.cell = cell;

  /* ---------- compare rows: the order of the rows does not matter, and money is compared to the cent ---------- */
  function key(r) { return JSON.stringify(r.map(function (v) { return typeof v === 'number' ? Math.round(v * 100) / 100 + 0 : typeof v === 'string' && v !== '' && !isNaN(v) ? Math.round(+v * 100) / 100 : v; })); }
  L.compare = function (got, want, zeroOrNull) {
    var left = want.map(key), extra = [], missing = [];
    got.forEach(function (r) { var k = left.indexOf(key(r)); if (k >= 0) left[k] = null; else extra.push(r); });
    want.forEach(function (r, i) { if (left[i] !== null) missing.push(r); });
    var ok = !extra.length && !missing.length;
    if (!ok && zeroOrNull && got.length === 1 && got[0].length === 1 && (got[0][0] === 0 || got[0][0] === null)) ok = true;
    return { ok: ok, extra: ok ? [] : extra, missing: ok ? [] : missing };
  };
  /* When the question asks for an order: do the rows stand in it, with NULL last? 'null' means that only the place of NULL is wrong. */
  L.sorted = function (rows, cols, order) {
    function holds(first) {
      for (var i = 1; i < rows.length; i++) for (var k = 0; k < order.length; k++) {
        var x = rows[i - 1][cols.indexOf(order[k][0])], y = rows[i][cols.indexOf(order[k][0])];
        if (x === y) continue;
        if (x === null || y === null) { if ((x === null) !== first) return false; break; }
        if (order[k][1] === 'asc' ? x > y : x < y) return false;
        break;
      }
      return true;
    }
    return holds(false) ? 'yes' : holds(true) ? 'null' : 'no';
  };
  /* the same columns in another order are fine */
  function byName(r, want) {
    var have = (r.cols || []).map(function (c) { return c.toLowerCase(); }), at = want.map(function (c) { return have.indexOf(c); });
    if (have.length !== want.length || at.indexOf(-1) >= 0 || at.every(function (x, i) { return x === i; })) return r;
    var o = {}; Object.keys(r).forEach(function (k) { o[k] = r[k]; });
    o.cols = want; o.rows = r.rows.map(function (row) { return at.map(function (x) { return row[x]; }); }); return o;
  }
  /* does the plan go to the rows through the index, and read nothing from start to end? */
  L.usesIndex = function (plan) { return plan.some(function (p) { return /^SEARCH/.test(p) && /INDEX/.test(p); }) && !plan.some(function (p) { return /^SCAN/.test(p); }); };
  /* res: { <set>: { cols, rows, more, failed, open, changed, plan } } -> what the page has to say */
  L.judge = function (task, res) {
    var t = task.t, out = { ok: true, sets: [], notes: [] };
    t.sets.concat(t.notes).forEach(function (k) {
      var r = res[k]; if (!r) return;
      r = byName(r, t.cols);
      var c = L.compare(r.rows, t.expect[k], t.zeroOrNull.indexOf(k) >= 0), note = t.notes.indexOf(k) >= 0;
      c.key = k; c.rows = r.rows; c.cols = r.cols; c.more = r.more; c.failed = r.failed; c.open = r.open; c.changed = r.changed; c.width = r.cols ? r.cols.length === t.cols.length : true;
      if (c.ok && t.order) { c.order = L.sorted(r.rows, t.cols, t.order); if (c.order !== 'yes') c.ok = false; }
      if (c.failed && !task.sets[k].constraint) c.ok = false;          /* a job that stops with an error is not done, even when the rows look right */
      if (note) { if (!c.ok) out.notes.push(c); } else { out.sets.push(c); if (!c.ok) out.ok = false; }
    });
    out.base = out.sets[0];
    var plan = res[t.sets[0]] && res[t.sets[0]].plan;
    if (t.index && plan) { out.plan = plan; out.slow = !L.usesIndex(plan); if (out.ok && out.slow) { out.ok = false; out.onlyPlan = true; } }
    return out;
  };

  /* ---------- the engine ---------- */
  var worker = null, version = null, waiting = null, count = 0;
  function stop() { if (worker) worker.terminate(); worker = null; version = null; }
  L.run = function (sets, sql, on, extra) {
    /* on: { state(text), slow(), done(out, ms, version), fail(kind) }. extra: { check, plan, desk }, see sql-worker.js. One query at a time: a new Run replaces the old one. */
    if (waiting) { clearTimeout(waiting.t); clearTimeout(waiting.s); waiting = null; stop(); }
    var job = waiting = { id: ++count, on: on };
    function limit() { on.state('Running your query.'); job.t = setTimeout(function () { if (waiting === job) { waiting = null; stop(); on.fail('time'); } }, MAX_MS); }
    function broken() { if (waiting === job) { clearTimeout(job.t); clearTimeout(job.s); waiting = null; } stop(); on.fail('engine'); }
    if (!worker) {
      on.state('Loading SQLite, about ' + SIZE + '. This happens once.');
      job.s = setTimeout(function () { if (waiting === job && !version) on.slow(); }, SLOW_MS);
      try { worker = new Worker(new URL('sql-worker.js', HERE).href); } catch (e) { worker = null; broken(); return; }
    }
    worker.onerror = function (e) { if (e && e.preventDefault) e.preventDefault(); broken(); };
    worker.onmessage = function (m) {
      var d = m.data;
      if (d.failed) return broken();
      if (d.ready) { version = d.ready; clearTimeout(job.s); if (waiting === job) limit(); return; }
      if (!waiting || d.id !== waiting.id) return;
      clearTimeout(waiting.t); var w = waiting; waiting = null; w.on.done(d.out, d.ms, version);
    };
    if (version) limit();
    worker.postMessage({ id: job.id, sets: sets, sql: sql, max: MAX_ROWS, check: extra && extra.check, plan: extra && extra.plan, desk: extra && extra.desk });
  };
  L.stop = function () { if (waiting) { clearTimeout(waiting.t); clearTimeout(waiting.s); waiting = null; } stop(); };

  /* ---------- SQL that other engines know and SQLite does not ---------- */
  /* the text without comments and without the inside of 'texts' */
  function bare(sql) { return String(sql).replace(/'(?:[^']|'')*'|--[^\n]*|\/\*[\s\S]*?\*\//g, function (m) { return m.charAt(0) === "'" ? "''" : ' '; }); }
  var CALL = '\\((?:[^()]|\\((?:[^()]|\\([^()]*\\))*\\))*\\)';
  /* q: 1 when SQLite runs it and gives something else, without an error. dev/practice-test.js runs a wrong and a right example of every line. */
  var DIALECT = [
    { id: 'cast-date', q: 1, re: new RegExp('\\bcast\\s*\\((?:[^()]|' + CALL + ')*\\bas\\s+(?:date|timestamp|datetime)\\b', 'i'), say: 'SQLite keeps a date as a text, and `CAST(... AS DATE)` leaves only the year, for example 2026. Write `date(order_ts)`.' },
    { id: 'strftime', q: 1, re: /\bstrftime\s*\(\s*(?!'')/i, say: 'In SQLite the format comes first: `strftime(\'%Y-%m\', order_ts)`.' },
    { id: 'cast', re: /::/, say: 'SQLite has no `::`. Write `date(order_ts)` for a day, and `CAST(x AS INTEGER)` for a number.' },
    { id: 'literal', re: /\b(?:date|timestamp)\s*''/i, say: 'SQLite has no `DATE \'...\'`. Write the date as a plain text: `\'2026-03-03\'`.' },
    { id: 'interval', re: /\binterval\b/i, say: 'SQLite has no `INTERVAL`. Write `date(day, \'+1 day\')` or `datetime(ts, \'+30 minutes\')`.' },
    { id: 'zone', re: /\bat\s+time\s+zone\b/i, say: 'SQLite has no time zones.' },
    { id: 'extract', re: /\b(?:extract|date_part|datepart|year|month|hour|dayofweek|isodow|weekday|day)\s*\(/i, say: 'Write `CAST(strftime(\'%m\', ts) AS INTEGER)`. The letters are `%Y` year, `%m` month, `%d` day, `%H` hour and `%w` weekday, with 0 for Sunday.' },
    { id: 'trunc', re: /\bdate_trunc\s*\(/i, say: 'Write `date(ts)` for the day and `date(ts, \'start of month\')` for the first day of the month.' },
    { id: 'datediff', re: /\b(?:datediff|timestampdiff|date_sub|date_add|dateadd|age|epoch)\s*\(/i, say: 'Write `date_diff(\'day\', a, b)` for the days from a to b. This page adds it to SQLite, and it counts like the one in DuckDB.' },
    { id: 'qualify', re: /\bqualify\b/i, say: 'SQLite has no `QUALIFY`. Put the window function into a `WITH`, and filter its column in the next SELECT.' },
    { id: 'top', re: /\bselect\s+(?:distinct\s+)?top\s*\(?\s*\d/i, say: 'SQLite has no `TOP`. Write `LIMIT 2` at the end.' },
    { id: 'fetch', re: /\bfetch\s+(?:first|next)\b/i, say: 'Write `LIMIT 2` in place of `FETCH FIRST 2 ROWS ONLY`.' },
    { id: 'rollup', re: /\b(?:rollup|cube|grouping\s+sets)\b/i, say: 'SQLite has no `ROLLUP`. Write the total as a second SELECT, and put the two together with `UNION ALL`.' },
    { id: 'distinct-on', re: /\bdistinct\s+on\b/i, say: 'SQLite has no `DISTINCT ON`. Number the rows with `ROW_NUMBER()` and keep number 1.' },
    { id: 'greatest', re: /\b(?:greatest|least)\s*\(/i, say: 'In SQLite `max(a, b)` and `min(a, b)` with two values do this. If one value is NULL, the answer is NULL.' },
    { id: 'merge', re: /\bmerge\s+into\b/i, say: 'SQLite has no `MERGE`. Write `INSERT ... ON CONFLICT (key) DO UPDATE SET ...`.' },
    { id: 'conflict', re: /\binsert\s+into\b[^;]*\bselect\b(?:(?!\bwhere\b)[^;])*\bon\s+conflict\b/i, say: 'When the new rows come from a SELECT, SQLite needs a `WHERE` before `ON CONFLICT`. Write `WHERE true ON CONFLICT ...`.' },
    { id: 'ilike', re: /\bilike\b/i, say: 'Write `LIKE`. In SQLite it does not care about upper and lower case for the letters A to Z.' },
    { id: 'now', re: /\b(?:now|getdate|sysdate|today)\s*\(/i, say: 'Use the date of the question. A query with the date of today gives another answer tomorrow.' },
    { id: 'lateral', re: /\b(?:lateral|cross\s+apply|outer\s+apply)\b/i, say: 'SQLite has no `LATERAL`. Use a window function, or a subquery in SELECT.' },
    { id: 'begin', re: /\b(?:start\s+transaction|begin\s+tran)\b(?!saction)/i, say: 'Write `BEGIN;` and `COMMIT;`.' },
    { id: 'truncate', re: /\btruncate\b/i, say: 'SQLite has no `TRUNCATE`. Write `DELETE FROM` and the name of the table.' },
    { id: 'nvl', re: /\b(?:nvl|isnull)\s*\(/i, say: 'Write `coalesce(a, b)`. Every engine knows it.' },
    { id: 'to-char', re: /\b(?:to_char|to_date|date_format|format_date)\s*\(/i, say: 'Write `strftime(\'%Y-%m\', order_ts)`.' },
    { id: 'left', re: /\b(?:left|right)\s*\((?!\s*select\b)/i, say: 'Write `substr(text, 1, 3)` for the first three letters.' },
    { id: 'position', re: /\b(?:position|strpos|charindex)\s*\(/i, say: 'Write `instr(email, \'@\')`.' },
    { id: 'set-all', re: /\b(?:except|intersect)\s+all\b/i, say: 'SQLite has `EXCEPT` and `INTERSECT` without `ALL`.' },
    { id: 'by-all', re: /\b(?:group|order)\s+by\s+all\b|\bexclude\s*\(/i, say: 'That is a short form of DuckDB. Name the columns.' },
    { id: 'lock', re: /\bfor\s+update\b|\bskip\s+locked\b/i, say: 'SQLite has no row locks.' },
    { id: 'using', re: /\bdelete\s+from\s+\w+\s+using\b/i, say: 'Write `DELETE FROM t WHERE id IN (SELECT ...)`.' }
  ];
  L.DIALECT = DIALECT;
  /* { quiet: [text], loud: [text] } for this SQL. types: the columns of the tables, to find the ones with dates. */
  L.dialect = function (sql, types) {
    var b = bare(sql), out = { quiet: [], loud: [], ids: [] }, days = [];
    DIALECT.forEach(function (d) { if (d.re.test(b)) { out[d.q ? 'quiet' : 'loud'].push(d.say); out.ids.push(d.id); } });
    Object.keys(types || {}).forEach(function (n) { types[n].forEach(function (c) { if (/^(DATE|TIMESTAMP)/.test(c[1]) && days.indexOf(c[0]) < 0) days.push(c[0]); }); });
    if (days.length) {
      /* a date column, or min(date column) and friends, beside a minus or before a plus and a number */
      var D = '(?:' + days.join('|') + ')\\b', win = '(?:\\s*over\\s*' + CALL + ')?';
      var one = '(?:\\b(?:min|max|date|lag|lead|first_value|last_value|coalesce)\\s*\\((?:[^()]|' + CALL + ')*\\b' + D + '(?:[^()]|' + CALL + ')*\\)' + win + '|(?:\\b\\w+\\.)?\\b' + D + '(?!\\s*\\())';
      if (new RegExp(one + '\\s*-(?!-)|[\\w)]\\s*-\\s*' + one + '|' + one + '\\s*\\+\\s*\\d', 'i').test(b.replace(/\bas\s+\w+/gi, ' '))) { out.quiet.push('In SQLite a date is a text, so a minus between two dates subtracts the years and gives 0 here. Write `date_diff(\'day\', a, b)` for the days from a to b, or `julianday(b) - julianday(a)`.'); out.ids.push('minus'); }
    }
    return out;
  };

  /* ---------- SQL that SQLite accepts and PostgreSQL refuses. The rows can be right, and an interviewer would still stop you ---------- */
  function tokens(sql) {
    var out = [], re = /'(?:[^']|'')*'|"(?:[^"]|"")*"|--[^\n]*|\/\*[\s\S]*?\*\/|[A-Za-z_][\w$]*|\d+(?:\.\d+)?|\s+|[^\s]/g, m, d = 0;
    while ((m = re.exec(sql))) {
      var v = m[0]; if (/^(--|\/\*|\s)/.test(v)) continue;
      if (v === ')') d--;
      out.push({ v: v, w: /^[A-Za-z_]/.test(v) ? v.toLowerCase() : v.charAt(0) === '"' ? v.slice(1, -1).toLowerCase() : null, q: v.charAt(0) === '"', d: d });
      if (v === '(') d++;
    }
    return out;
  }
  L.strict = function (sql, task) {
    var T = tokens(sql), notes = [], cols = {}, known = {};
    Object.keys(task.types).forEach(function (n) { known[n] = 1; task.types[n].forEach(function (c) { cols[c[0]] = 1; }); });
    T.forEach(function (t, i) { if (t.w && ((T[i - 1] && T[i - 1].w === 'as') || (T[i + 1] && T[i + 1].w === 'as' && !T[i + 1].q))) known[t.w] = 1; });
    T.forEach(function (t) { if (t.q && !cols[t.w] && !known[t.w] && !notes.length) notes.push('PostgreSQL and DuckDB read `' + t.v + '` as the name of a column, and stop. Put a text between single quotes: `\'' + t.v.slice(1, -1) + '\'`.'); });
    var names = [];
    T.forEach(function (t, i) {
      if (t.w !== 'select' || t.q) return;
      var d = t.d, at = i + 1, item = [], items = [], group = null, part = 'select', g = [];
      if (T[at] && (T[at].w === 'distinct' || T[at].w === 'all')) at++;
      for (; at < T.length; at++) {
        var x = T[at];
        if (x.d < d || (x.d === d && !x.q && (x.v === ';' || /^(union|except|intersect)$/.test(x.w || '')))) break;          /* the end of this SELECT */
        if (x.d === d && !x.q && part === 'group' && /^(having|window|order|limit)$/.test(x.w || '')) break;
        if (x.d === d && x.w === 'from' && part === 'select') { items.push(item); part = 'from'; continue; }
        if (x.d === d && x.w === 'group' && T[at + 1] && T[at + 1].w === 'by') { part = 'group'; group = []; at++; continue; }
        if (part === 'select') { if (x.d === d && x.v === ',') { items.push(item); item = []; } else item.push(x); }
        if (part === 'group') { if (x.d === d && x.v === ',') { group.push(g); g = []; } else g.push(x); }
      }
      if (!group) return;
      group.push(g);
      function last(a) { return a.length === 1 && a[0].w ? a[0].w : a.length === 3 && a[1].v === '.' && a[2].w ? a[2].w : null; }
      function plain(a) { return a.map(function (y) { return y.v; }).join(' ').toLowerCase(); }
      var by = group.map(last), num = group.map(function (a) { return a.length === 1 ? +a[0].v : 0; }), whole = group.map(plain);
      items.forEach(function (a, k) {
        var alias = null, e = a;
        if (e.length > 2 && e[e.length - 2].w === 'as') { alias = e[e.length - 1].w; e = e.slice(0, -2); }
        else if (e.length > 1 && e[e.length - 1].w && e[e.length - 2].v !== '.' && (e[e.length - 2].w || e[e.length - 2].v === ')')) { alias = e[e.length - 1].w; e = e.slice(0, -1); }
        var n = last(e);
        if (!n || !cols[n] || by.indexOf(n) >= 0 || num.indexOf(k + 1) >= 0 || (alias && by.indexOf(alias) >= 0) || whole.indexOf(plain(e)) >= 0) return;
        if (names.indexOf(n) < 0) names.push(n);
      });
    });
    if (names.length) notes.push('PostgreSQL stops here, because `' + names.join('` and `') + '` ' + (names.length > 1 ? 'stand' : 'stands') + ' in SELECT, but not in GROUP BY and not inside a sum or a count. SQLite takes the value of one row. Add ' + (names.length > 1 ? 'them' : 'it') + ' to GROUP BY.');
    return notes;
  };

  /* the message of SQLite, and what to look at */
  L.help = function (e, tables, types, sql, change) {
    var cols = tables.map(function (t) { return '`' + t + '` has ' + types[t].map(function (c) { return c[0]; }).join(', '); }).join('. ') + '.', m, says = 'SQLite says: ' + e;
    if (e === 'empty') return change ? ['There is no statement yet.', 'Press Reset to get the first text back.'] : ['There is no query yet.', 'Write a query that starts with SELECT, or press Reset to get the first query back.'];
    if (e === 'more than one') return ['One query at a time, please.', 'I found a second statement after the first one. Keep one, and put at most one semicolon at the end.'];
    if (e === 'no table') return ['This statement returns no rows.', 'Start with SELECT or WITH. The tables here can only be read.'];
    var other = sql ? L.dialect(sql, types) : null; other = other && other.loud.concat(other.quiet);
    if (other && other.length) return [says, other.slice(0, 2).join(' ')];
    if ((m = /no such column: (\S+)/.exec(e))) return [says, 'There is no column with this name here. ' + cols];
    if ((m = /no such table: (\S+)/.exec(e))) return [says, tables.length > 1 ? 'The tables of this task are ' + tables.slice(0, -1).join(', ') + ' and ' + tables[tables.length - 1] + '.' : 'This task has one table: ' + tables[0] + '.'];
    if ((m = /no such function: (\S+)/.exec(e))) return [says, 'SQLite does not know this function. Look for another way to write it, or choose a ready query to see one.'];
    if ((m = /ambiguous column name: (\S+)/.exec(e))) return [says, 'More than one table has this column. Say which one you mean, for example `o.' + m[1].split('.').pop() + '`.'];
    if (/misuse of (aggregate|window)/.test(e)) return [says, /window/.test(e) ? 'A window function cannot stand in WHERE. Put it into a `WITH`, and filter its column in the next SELECT.' : 'A SUM or a COUNT cannot stand in WHERE. Use HAVING, after GROUP BY.'];
    if (/readonly|read-only/.test(e)) return [says, 'The tables here can only be read. Write a SELECT.'];
    if (/UNIQUE constraint failed/.test(e)) return [says, 'The table already has a row with this key. Decide what should happen to it: update the row, or leave it out.'];
    if (/do not have the same number of result columns/.test(e)) return [says, 'Both halves of a UNION need the same number of columns, in the same order.'];
    if (/incomplete input/.test(e)) return [says, 'The text stops too early. Look for a bracket that is still open.'];
    if ((m = /near "([^"]*)": syntax error/.exec(e))) return [says, 'Look at the word before `' + m[1] + '`. A missing comma, or one comma too many, is the usual cause.'];
    return [says, 'Change one thing at a time. Reset brings the first ' + (change ? 'text' : 'query') + ' back.'];
  };

  /* ---------- the exercise ---------- */
  function table(cols, rows, mark, word, money, bool) {
    if (!rows.length) return '<p class="sl-none">No rows.</p>';
    return '<div class="tbl-wrap" tabindex="0"><table class="tbl mono"><thead><tr>' + cols.map(function (c) { return '<th scope="col">' + esc(c) + '</th>'; }).join('') + (mark ? '<th scope="col">Check</th>' : '') + '</tr></thead><tbody>' +
      rows.map(function (r) {
        var on = mark && mark.indexOf(r) >= 0;
        return '<tr' + (on ? ' class="dup"' : '') + '>' + r.map(function (v, i) { return '<td' + (v === null ? ' class="nul"' : '') + '>' + esc(bool && bool[i] && (v === 1 || v === 0) ? String(!!v) : cell(v, money ? money[i] : isMoney(cols[i]))) + '</td>'; }).join('') + (mark ? '<td>' + (on ? word : 'matches') + '</td>' : '') + '</tr>';
      }).join('') + '</tbody></table></div>';
  }
  L.table = table;
  /* the tables of one set. Rows that differ from the tables on the page are named in words. */
  function tablesOf(task, k) {
    var set = task.sets[k], base = k === task.t.sets[0] ? null : task.sets[task.t.sets[0]];
    return task.t.tables.map(function (n) {
      var ty = task.types[n], cols = ty.map(function (c) { return c[0]; }), rows = set.tables[n], old = base ? base.tables[n].map(function (r) { return JSON.stringify(r.map(String)); }) : null;
      var fresh = old ? rows.filter(function (r) { return old.indexOf(JSON.stringify(r.map(String))) < 0; }) : [], gone = old ? base.tables[n].length + fresh.length - rows.length : 0;
      var show = old && fresh.length && rows.length > 8 ? fresh : rows, view = show.map(function (r) { return r.map(function (v, i) { return v !== null && /^DECIMAL/.test(ty[i][1]) ? +v : v; }); });
      return '<h4 class="sl-tn"><code>' + esc(n) + '</code> <span>' + (show === fresh ? 'the new or changed row' + (fresh.length > 1 ? 's' : '') + ', of ' + rows.length : rows.length + (rows.length === 1 ? ' row' : ' rows')) + (old && !fresh.length && gone > 0 ? ', ' + gone + ' fewer than on this page' : '') + '</span></h4>' +
        table(cols, view, null, '', ty.map(function (c) { return /^DECIMAL/.test(c[1]) ? 2 : false; }));
    }).join('');
  }
  L.tablesOf = tablesOf;
  function and(list) { return list.length > 1 ? list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1] : list[0]; }

  /* s: the screen { id, title, q, lead, hints, why, almost, wrong(c), later, how, cheer }. opts: { round: true for a coding round, solved(help), again() } */
  L.mount = function (box, s, A, task, opts) {
    opts = opts || {};
    var T = task.t, S = task.sets, M = task.meta, change = !!T.check, round = !!opts.round, a = A.state.ans[s.id] || (A.state.ans[s.id] = { tries: 0, ok: false });
    var loc = A.local['sl:' + s.id] || (A.local['sl:' + s.id] = { mode: a.ready ? 'ready' : 'own', hints: 0 }), sql = a.sql != null ? a.sql : T.start;
    var ID = 'sl-' + s.id, all3 = T.ready.every(function (q) { return q.all || !round; }), names = and(T.tables.map(function (t) { return '<code>' + t + '</code>'; }));
    var money = T.cols.map(function (c) { return T.dec && T.dec[c] !== undefined ? T.dec[c] : isMoney(c); }), bool = T.cols.map(function (c) { return T.tables.some(function (n) { return task.types[n].some(function (x) { return x[0] === c && x[1] === 'BOOLEAN'; }); }); });
    var it = change ? 'statements' : 'query';
    function mark(how) { if (window.EVID) { var e = window.EVID.mark(A.state, s.id, how); if (how === 'tried' && s.title) e.t = s.title; } A.save(); }
    var h = '<div class="sqllab">' + (s.q && !round ? '<h2 class="qtext">' + md(s.q) + '</h2>' : '') + (s.lead && !round ? '<p class="sl-lead">' + md(s.lead) + '</p>' : '') +
      (round ? '' : '<details class="sl-see"' + (loc.see ? ' open' : '') + '><summary>Show me the rows of ' + T.tables.map(function (t) { return '<code>' + t + '</code>'; }).join(' and ') + '</summary><div class="sl-tabs">' + tablesOf(task, T.sets[0]) + '</div></details>') +
      '<div class="sl-mode" role="group" aria-label="How do you want to work?"><button type="button" class="tg" data-sl="own">Write SQL</button><button type="button" class="tg" data-sl="ready">Choose ' + (change ? 'an answer' : 'a query') + ', no typing</button></div>' +
      '<div class="sl-own"><label class="sl-label" for="' + ID + '">Your ' + it + '</label>' +
      '<textarea id="' + ID + '" class="sl-edit" rows="' + Math.max(5, sql.split('\n').length + 1) + '" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" aria-describedby="' + ID + '-d">' + esc(sql) + '</textarea>' +
      '<p class="sl-d" id="' + ID + '-d">' + (change ? 'Every Run starts with fresh tables. ' : '') + 'Runs in SQLite inside your browser. Nothing you type leaves this page. Tab moves out of the box. Ctrl and Enter runs the ' + it + '.</p>' +
      (round && T.says ? '<p class="sl-d">' + md(T.says) + '</p>' : '') +
      (round && T.dates ? '<p class="sl-d">' + md('SQLite keeps dates as texts, for example `\'2026-03-03\'`. `date(ts)` gives the day, and `date_diff(\'day\', a, b)` counts the days from a to b.') + '</p>' : '') +
      '<div class="sl-btns"><button type="button" class="btn-run" data-sl="run">Run my ' + it + '</button><button type="button" class="btn-sm" data-sl="reset">Reset the ' + (change ? 'text' : 'query') + '</button></div></div>' +
      '<div class="sl-ready"><p class="sl-d">Read each ' + (change ? 'answer' : 'query') + ' and choose one. ' + (all3 ? 'Its rows were recorded on DuckDB ' + esc(M.duckdb) + ', PostgreSQL ' + esc(M.postgres) + ' and SQLite ' + esc(M.sqlite) + ', and all three gave the same answer.' : 'Its rows were recorded on SQLite ' + esc(M.sqlite) + '. The expected rows are the same on DuckDB ' + esc(M.duckdb) + ' and PostgreSQL ' + esc(M.postgres) + '.') + ' A chosen ' + (change ? 'answer' : 'query') + ' counts as Solved with help.</p><div class="sl-list">' +
      LAB.shuffle(T.ready, 'ready:' + s.id).map(function (p) { return '<div class="sl-item"><div class="sl-name">' + esc(p[0].name) + '</div><pre class="sl-pre" tabindex="0">' + esc(p[0].sql) + '</pre><button type="button" class="btn-sm" data-sl="pick" data-k="' + p[1] + '">Try this ' + (change ? 'answer' : 'query') + '<span class="sr"> (' + esc(p[0].name) + ')</span></button></div>'; }).join('') + '</div></div>' +
      '<p class="sl-state" role="status" aria-live="polite"></p><div class="sl-out" tabindex="-1"></div>' +
      (round ? '<details class="sl-see"' + (loc.see ? ' open' : '') + '><summary>Show me the full ' + (T.tables.length > 1 ? 'tables ' : 'table ') + names + '</summary><div class="sl-tabs">' + tablesOf(task, T.sets[0]) + '</div></details>' :
        '<div class="sl-aid">' + (s.hints || []).map(function (x, k) { return '<div class="callout tip" data-hint="' + k + '" hidden><b>Hint ' + (k + 1) + '.</b> ' + md(x) + '</div>'; }).join('') +
        '<div class="sl-btns"><button type="button" class="btn-sm" data-sl="hint">Show a hint</button><button type="button" class="btn-sm" data-sl="answer">Show one answer</button></div><div class="sl-ans" hidden></div></div>') + '</div>';
    box.innerHTML = h;
    var $ = function (q) { return box.querySelector(q); }, edit = $('.sl-edit'), out = $('.sl-out'), st = $('.sl-state');

    function mode(m) {
      loc.mode = m; $('.sl-own').hidden = m !== 'own'; $('.sl-ready').hidden = m !== 'ready';
      Array.prototype.forEach.call(box.querySelectorAll('.sl-mode .tg'), function (b) { var on = b.getAttribute('data-sl') === m; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    }
    function pair(c, k) {
      var one = T.expect[k].length === 1 && T.cols.length === 1, dec = money[0] === false ? false : money[0] === true || money[0];
      if (one && c.rows.length === 1 && c.rows[0].length === 1) return '<div class="lab-out"><div class="big ' + (c.ok ? 'good' : 'bad') + '"><b>' + esc(cell(c.rows[0][0], round ? dec : true)) + '</b><span>your answer</span></div><div class="big"><b>' + esc(cell(T.expect[k][0][0], round ? dec : true)) + '</b><span>expected</span></div></div>';
      return '<div class="sl-pair' + (T.cols.length > 3 || T.cols.join('').length > 27 ? ' wide' : '') + '"><div><h4>' + (change ? 'Your table' : 'Your rows') + '</h4>' + table(c.cols || T.cols, c.rows, c.extra, 'extra', c.width ? money : null, c.width ? bool : null) + (c.more ? '<p class="sl-none">And more. The lab stops after ' + MAX_ROWS + ' rows. A join without ON is the usual cause.</p>' : '') + '</div><div><h4>' + (change ? 'Expected table' : 'Expected rows') + '</h4>' + table(T.cols, T.expect[k], c.missing, 'missing', money, bool) + '</div></div>';
    }
    /* what went wrong on one version of the tables, in words */
    function reason(c, base) {
      if (!c.width) return 'Your ' + it + ' return' + (change ? '' : 's') + ' ' + c.cols.length + (c.cols.length === 1 ? ' column' : ' columns') + '. The task asks for ' + T.cols.length + ': ' + T.cols.map(function (x) { return '<code>' + x + '</code>'; }).join(', ') + '.';
      var pre = '';
      if (c.failed && !S[c.key].constraint) pre = 'SQLite stopped with an error: ' + esc(c.failed) + '. ';
      else if (c.open) pre = md('You started a transaction and did not end it with `COMMIT`. When the connection closes, the database takes every change back. ');
      else if (change && base && c.changed === 0) pre = 'Your statements changed no row. ';
      if (c.order === 'null') return pre + md('The rows are right, and NULL stands in the wrong place. SQLite puts NULL first, and other engines put it last. Write `NULLS LAST` after the column in ORDER BY.');
      if (c.order === 'no') return pre + 'The rows are right, and their order is not. The question asks for ' + and(T.order.map(function (o) { return '<code>' + esc(o[0]) + '</code> ' + (o[1] === 'desc' ? 'from high to low' : 'from low to high'); })) + (T.order.length > 1 ? ', in this order of importance.' : '.');
      return pre + md((base && s.wrong && s.wrong(c)) || S[c.key].why);
    }
    function paint(j, where, text) {
      var b = j.base, h2 = '<div class="sl-h">On the tables of this page</div>' + pair(b, b.key), extra = text ? L.dialect(text, task.types) : { quiet: [] };
      if (!b.ok) h2 += '<div class="callout bad"><b>Not yet.</b> ' + reason(b, true) + (extra.quiet.length ? ' ' + md(extra.quiet.join(' ')) : '') + '</div>';
      else {
        var rest = j.sets.slice(1), bad = rest.filter(function (c) { return !c.ok; });
        if (rest.length) h2 += '<div class="sl-h">On changed tables</div><p class="sl-d">A fix has to hold tomorrow too. I ran your ' + it + ' on ' + rest.length + (rest.length === 1 ? ' more version' : ' more versions') + ' of the tables.</p><ul class="sl-sets">' + rest.map(function (c) {
          return '<li class="' + (c.ok ? 'ok' : 'no') + '"><b>' + (c.ok ? 'Right' : 'Wrong') + '</b> ' + esc(S[c.key].name) + (c.ok ? '' : '<div class="sl-why"><p>' + reason(c) + '</p>' + pair(c, c.key) + '<details><summary>Show me the rows</summary>' + tablesOf(task, c.key) + '</details></div>') + '</li>'; }).join('') + '</ul>';
        if (j.plan) h2 += '<div class="sl-h">The plan of your query</div><pre class="sl-pre" tabindex="0">' + esc(j.plan.join('\n')) + '</pre><p class="sl-d">' + md(j.slow ? '`SCAN` reads everything from the first entry to the last. On these ' + S[b.key].tables[T.tables[0]].length + ' rows you do not feel it. On 100 million rows you wait.' : '`SEARCH` goes straight to the first row that fits, and it stops after the last one.') + '</p>';
        if (j.ok) h2 += '<div class="callout good"><b>' + (T.sets.length > 1 ? 'Your ' + it + (change ? ' hold' : ' holds') + ' on all ' + T.sets.length + ' versions.' : 'Solved.') + '</b> ' + md(s.why || 'Open the solution below and compare the two.') + '</div>';
        else if (j.onlyPlan) h2 += '<div class="callout warn"><b>Your rows are right, and the plan is slow.</b> ' + md('Leave the column alone on one side of the comparison, and move the function or the arithmetic to the other side.') + '</div>';
        else h2 += '<div class="callout warn"><b>Right here, wrong ' + (bad.length === 1 ? 'on one changed version' : 'on ' + bad.length + ' changed versions') + '.</b> ' + md(s.almost || (round ? 'The rows match today by luck. Read the first wrong case above and change the ' + it + '.' : 'The number matches today by luck. Read the first wrong case above and change the query.')) + (extra.quiet.length ? ' ' + md(extra.quiet.join(' ')) : '') + '</div>';
        if (j.ok) j.notes.forEach(function (c) { h2 += '<div class="callout tip"><b>Good to know: ' + esc(S[c.key].name.charAt(0).toLowerCase() + S[c.key].name.slice(1)) + '.</b> ' + md(S[c.key].why) + ' Your query gives ' + esc(cell(c.rows[0] && c.rows[0][0], true)) + ', and the full answer is ' + esc(cell(T.expect[c.key][0][0], true)) + '.' + (s.later ? ' ' + md(s.later) : '') + '</div>'; });
        var strict = text && !change ? L.strict(text, task) : [];
        if (j.ok && strict.length) h2 += '<div class="callout tip"><b>In an interview, look at this too.</b> ' + md(strict.join(' ')) + '</div>';
        if (j.ok && round && text && !change && b.cols && b.width && b.cols.map(function (c) { return c.toLowerCase(); }).join() !== T.cols.join()) h2 += '<div class="callout tip"><b>Names.</b> The question calls the columns ' + and(T.cols.map(function (c) { return '<code>' + esc(c) + '</code>'; })) + '. ' + md('Your rows are right, and `AS` gives them these names.') + '</div>';
      }
      out.innerHTML = h2 + '<p class="sl-d">' + where + '</p>' + (j.ok ? againRow() : '');
      bindAgain();
    }
    function againRow() { return '<div class="againrow"><button type="button" class="btn-sm" data-sl="again">Clear my answer and try again</button></div>'; }
    function bindAgain() {
      var b = out.querySelector('[data-sl="again"]');
      if (b) b.onclick = function () { A.state.ans[s.id] = { tries: 0, ok: false }; delete A.local['sl:' + s.id]; A.save(); if (opts.again) opts.again(); else A.render(true); var e = document.getElementById(ID); if (e) e.focus(); };
    }
    function settle(j, helped) {
      if (j.ok && !a.ok) {
        helped = helped || a.help; mark(helped ? 'help' : 'solo'); a.ok = true;          /* write the state first: mark() reads an answer without a state as an older save */
        A.award((round ? 'c:' : '') + s.id, helped ? 10 : 25);
        if (opts.solved) opts.solved(helped);
        A.say(helped ? 'That one holds. Come back tomorrow and write it without help.' : 'Your own ' + (change ? 'statements, and they hold' : 'query, and it holds') + ' on every version. ' + (s.cheer || ''), 'cheer');
      } else if (!j.ok) { a.tries++; if (!a.ok) mark('tried'); A.say(j.onlyPlan ? 'The rows are right. Now look at the plan.' : j.base.ok ? 'Close. It is right on this page and wrong on a changed table.' : 'Compare your answer with the expected one, then change one thing.', 'think'); }
      A.save();
    }
    function show() { out.focus({ preventScroll: true }); if (out.scrollIntoView) out.scrollIntoView({ block: 'nearest', behavior: LAB.calm || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) ? 'auto' : 'smooth' }); }
    function help(e, text) { return problem(L.help(e, T.tables, task.types, text, change)); }

    function go() {
      var text = edit.value; a.sql = text; a.ready = false; A.save();
      if (!text.trim()) { out.innerHTML = help('empty'); st.textContent = ''; return; }
      var btn = $('[data-sl="run"]'); btn.disabled = true;
      function free() { btn.disabled = false; st.textContent = ''; }
      L.run(jobSets(task), text, {
        state: function (t) { if (box.contains(st)) st.textContent = t; },
        slow: function () { if (box.contains(st)) st.textContent = 'Still loading. On a slow connection you can press "Choose ' + (change ? 'an answer' : 'a query') + ', no typing" now.'; },
        fail: function (kind) {
          if (!box.contains(st)) return; free();
          if (kind === 'time') { a.tries++; mark('tried'); out.innerHTML = problem(['I stopped your query after ' + MAX_MS / 1000 + ' seconds.', 'These tables are tiny, so a query this slow is counting something without an end. Look for a join without ON, or a recursive WITH.']); show(); return; }
          mode('ready'); out.innerHTML = problem(['SQLite did not load here.', 'That can happen when the page is opened as a file, with a strict browser, or with no connection. Choose a ready ' + (change ? 'answer' : 'query') + ' in place of typing. Your own ' + it + (change ? ' are' : ' is') + ' saved in the box.']); show();
        },
        done: function (res, ms, v) {
          if (!box.contains(st)) return; free();
          var first = res[T.sets[0]], stop1 = first.error || first.failed;
          if (stop1) { a.tries++; if (!a.ok) mark('tried'); out.innerHTML = help(stop1, text); show(); return; }
          var late = Object.keys(res).filter(function (k) { return res[k].error; })[0];
          if (late) { out.innerHTML = help(res[late].error, text); show(); return; }
          var j = L.judge(task, res); settle(j, false); paint(j, 'Your ' + it + ' ran in SQLite ' + esc(v) + ', in this browser, on ' + Object.keys(res).length + ' versions of the tables in ' + ms + ' ms. The expected rows were recorded on DuckDB, PostgreSQL and SQLite.', text); show();
        }
      }, { check: T.check, plan: !!T.index });
    }
    function problem(p) { return '<div class="callout bad"><b>' + esc(p[0]) + '</b> ' + md(p[1]) + '</div>'; }
    function pick(k) {
      var q = T.ready[k], res = {}; Object.keys(q.rows).forEach(function (n) { res[n] = { cols: T.cols, rows: q.rows[n], failed: q.failed && q.failed[n] }; });
      if (q.plan) res[T.sets[0]].plan = q.plan;
      a.ready = true; a.help = true; var j = L.judge(task, res); settle(j, true);
      paint(j, 'You chose: ' + esc(q.name) + '. These rows were recorded on ' + esc(M.date) + '. Nothing ran in your browser.'); show();
    }
    Array.prototype.forEach.call(box.querySelectorAll('[data-sl]'), function (b) {
      b.onclick = function () {
        var k = b.getAttribute('data-sl');
        if (k === 'own' || k === 'ready') mode(k);
        else if (k === 'run') go();
        else if (k === 'reset') { edit.value = T.start; delete a.sql; A.save(); out.innerHTML = ''; st.textContent = change ? 'The first text is back.' : 'The first query is back.'; edit.focus(); }
        else if (k === 'pick') pick(+b.getAttribute('data-k'));
        else if (k === 'hint') { var next = $('[data-hint]:not([data-open])'); if (next) { next.hidden = false; next.setAttribute('data-open', '1'); next.setAttribute('tabindex', '-1'); next.focus({ preventScroll: true }); loc.hints++; if (!a.ok) { a.help = true; mark('tried'); } } b.disabled = !$('[data-hint]:not([data-open])'); }
        else if (k === 'answer') {
          var box2 = $('.sl-ans'); box2.hidden = false; box2.innerHTML = '<div class="fixh">One answer that holds</div>' + H.code({ file: s.key + '.sql', lang: 'sql', code: T.ref }) + '<p class="sl-d">' + md(s.how || 'Other queries are right too. Read this one, close it in your mind, and write your own.') + '</p>';
          H.bindCode(box2, T.ref); if (!a.ok) { a.help = true; mark('tried'); } b.disabled = true;
        }
      };
    });
    edit.oninput = function () { a.sql = edit.value; clearTimeout(loc.t); loc.t = setTimeout(function () { A.save(); }, 400); };
    edit.onkeydown = function (e) { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); go(); } };
    $('.sl-see').ontoggle = function () { loc.see = this.open; };
    if (!round && !(s.hints || []).length) $('[data-sl="hint"]').hidden = true;
    mode(loc.mode);
    if (a.ok) { out.innerHTML = '<div class="callout good"><b>You solved this one.</b> Run your ' + it + ' again to see the rows, or clear ' + (change ? 'them' : 'it') + ' and start over.</div>' + againRow(); bindAgain(); }
  };

  W.sqltask = {
    steps: function () { return 1; },
    say: function (s) { return s.say; },
    mood: function () { return 'think'; },
    hint: function () { return 'Change the query, then press Run.'; },
    render: function (box, s, i, A) { var R = LAB.real; L.mount(box, s, A, { types: R.types, keys: {}, meta: R.meta, sets: R.sets, t: R.tasks[s.key] }); }
  };
})();
