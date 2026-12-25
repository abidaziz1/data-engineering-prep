/* A small SQL exercise that runs in the browser: LAB.W.sqltask.

   A course records its tasks first (see sales-report/verify/capture_sales.py): LAB.real.tasks[<key>] holds the start query, the tables, the expected
   rows for the tables on the page and for changed tables, and a few ready queries with their recorded rows.
   Your query is judged by the rows it returns on all of these tables. How you write it does not matter.

   Two ways to work:
     your own SQL    SQLite (sql.js) in a worker. It loads on the first Run. Limits: 4 seconds and 200 rows. Reset brings the start query back.
     ready queries   choose one and see its recorded rows. No download and no typing. This is also what you get when the engine cannot load.
   Your query is saved in this browser with your progress. It is never sent and never counted. */
(function () {
  var LAB = (window.LAB = window.LAB || {}), W = LAB.W, H = LAB.H, esc = LAB.esc, md = LAB.md;
  var HERE = (typeof document !== 'undefined' && document.currentScript && document.currentScript.src) || '';
  var MAX_ROWS = 200, MAX_MS = 4000, SLOW_MS = 8000, SIZE = '750 KB';
  var L = (LAB.SqlLab = { MAX_ROWS: MAX_ROWS, MAX_MS: MAX_MS });

  /* ---------- tables ---------- */
  function lit(v) { return v === null ? 'NULL' : typeof v === 'number' ? String(v) : "'" + String(v).replace(/'/g, "''") + "'"; }
  /* SQLite has no decimal type. Money is REAL here, so 5.00 / 2 is 2.5 and not 2. */
  function script(set) {
    var T = LAB.real.types;
    return Object.keys(set.tables).map(function (n) {
      var rows = set.tables[n];
      return 'CREATE TABLE ' + n + ' (' + T[n].map(function (c) { return c[0] + ' ' + (/^DECIMAL/.test(c[1]) ? 'REAL' : c[1]); }).join(', ') + ');' +
        (rows.length ? 'INSERT INTO ' + n + ' VALUES ' + rows.map(function (r) { return '(' + r.map(lit).join(', ') + ')'; }).join(', ') + ';' : '');
    }).join('\n');
  }
  L.script = script;
  function isMoney(name) { return /total|amount|sales|shipping|revenue|price/.test(name || ''); }
  function cell(v, money) { return v === null || v === undefined ? 'NULL' : typeof v === 'number' ? (money || v % 1 !== 0 ? v.toFixed(2) : String(v)) : String(v); }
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
  /* the same columns in another order are fine */
  function byName(r, want) {
    var have = (r.cols || []).map(function (c) { return c.toLowerCase(); }), at = want.map(function (c) { return have.indexOf(c); });
    if (have.length !== want.length || at.indexOf(-1) >= 0 || at.every(function (x, i) { return x === i; })) return r;
    return { cols: want, rows: r.rows.map(function (row) { return at.map(function (x) { return row[x]; }); }), more: r.more };
  }
  /* res: { <set>: { cols, rows, more } } -> what the page has to say */
  L.judge = function (task, res) {
    var out = { ok: true, sets: [], notes: [] };
    task.sets.concat(task.notes).forEach(function (k) {
      var r = res[k]; if (!r) return;
      r = byName(r, task.cols);
      var c = L.compare(r.rows, task.expect[k], task.zeroOrNull.indexOf(k) >= 0), note = task.notes.indexOf(k) >= 0;
      c.key = k; c.rows = r.rows; c.cols = r.cols; c.more = r.more; c.width = r.cols ? r.cols.length === task.cols.length : true;
      if (note) { if (!c.ok) out.notes.push(c); } else { out.sets.push(c); if (!c.ok) out.ok = false; }
    });
    out.base = out.sets[0];
    return out;
  };

  /* ---------- the engine ---------- */
  var worker = null, version = null, waiting = null, count = 0;
  function stop() { if (worker) worker.terminate(); worker = null; version = null; }
  L.run = function (sets, sql, on) {
    /* on: { state(text), slow(), done(out, ms, version), fail(kind) }. One query at a time: a new Run replaces the old one. */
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
    worker.postMessage({ id: job.id, sets: sets, sql: sql, max: MAX_ROWS });
  };
  L.stop = function () { if (waiting) { clearTimeout(waiting.t); clearTimeout(waiting.s); waiting = null; } stop(); };

  /* the message of SQLite, and what to look at */
  L.help = function (e, tables) {
    var T = LAB.real.types, cols = tables.map(function (t) { return '`' + t + '` has ' + T[t].map(function (c) { return c[0]; }).join(', '); }).join('. ') + '.', m;
    if (e === 'empty') return ['There is no query yet.', 'Write a query that starts with SELECT, or press Reset to get the first query back.'];
    if (e === 'more than one') return ['One query at a time, please.', 'I found a second statement after the first one. Keep one, and put at most one semicolon at the end.'];
    if (e === 'no table') return ['This statement returns no rows.', 'Start with SELECT or WITH. The tables here can only be read.'];
    if ((m = /no such column: (\S+)/.exec(e))) return ['SQLite says: ' + e, 'There is no column with this name here. ' + cols];
    if ((m = /no such table: (\S+)/.exec(e))) return ['SQLite says: ' + e, 'The tables of this task are ' + tables.join(' and ') + '.'];
    if ((m = /ambiguous column name: (\S+)/.exec(e))) return ['SQLite says: ' + e, 'More than one table has this column. Say which one you mean, for example `o.' + m[1].split('.').pop() + '`.'];
    if (/misuse of aggregate/.test(e)) return ['SQLite says: ' + e, 'A SUM or a COUNT cannot stand in WHERE. Use HAVING, after GROUP BY.'];
    if (/readonly|read-only/.test(e)) return ['SQLite says: ' + e, 'The tables here can only be read. Write a SELECT.'];
    if (/incomplete input/.test(e)) return ['SQLite says: ' + e, 'The query stops too early. Look for a bracket that is still open.'];
    if ((m = /near "([^"]*)": syntax error/.exec(e))) return ['SQLite says: ' + e, 'Look at the word before `' + m[1] + '`. A missing comma, or one comma too many, is the usual cause.'];
    return ['SQLite says: ' + e, 'Change one thing at a time. Reset brings the first query back.'];
  };

  /* ---------- the exercise ---------- */
  function table(cols, rows, mark, word, money) {
    if (!rows.length) return '<p class="sl-none">No rows.</p>';
    return '<div class="tbl-wrap" tabindex="0"><table class="tbl mono"><thead><tr>' + cols.map(function (c) { return '<th scope="col">' + esc(c) + '</th>'; }).join('') + (mark ? '<th scope="col">Check</th>' : '') + '</tr></thead><tbody>' +
      rows.map(function (r) {
        var on = mark && mark.indexOf(r) >= 0;
        return '<tr' + (on ? ' class="dup"' : '') + '>' + r.map(function (v, i) { return '<td' + (v === null ? ' class="nul"' : '') + '>' + esc(cell(v, money ? money[i] : isMoney(cols[i]))) + '</td>'; }).join('') + (mark ? '<td>' + (on ? word : 'matches') + '</td>' : '') + '</tr>';
      }).join('') + '</tbody></table></div>';
  }
  /* the tables of one set. Rows that differ from the tables on the page are named in words. */
  function tablesOf(set, names, base) {
    return names.map(function (n) {
      var cols = LAB.real.types[n].map(function (c) { return c[0]; }), rows = set.tables[n], old = base ? base.tables[n].map(function (r) { return JSON.stringify(r.map(String)); }) : null;
      var fresh = old ? rows.filter(function (r) { return old.indexOf(JSON.stringify(r.map(String))) < 0; }) : [];
      var show = old && fresh.length && rows.length > 8 ? fresh : rows, view = show.map(function (r) { return r.map(function (v, i) { return v !== null && /^DECIMAL/.test(LAB.real.types[n][i][1]) ? +v : v; }); });
      return '<h4 class="sl-tn"><code>' + esc(n) + '</code> <span>' + (show === fresh ? 'the new or changed row' + (fresh.length > 1 ? 's' : '') + ', of ' + rows.length : rows.length + (rows.length === 1 ? ' row' : ' rows')) + '</span></h4>' + table(cols, view);
    }).join('');
  }

  W.sqltask = {
    steps: function () { return 1; },
    say: function (s) { return s.say; },
    mood: function () { return 'think'; },
    hint: function () { return 'Change the query, then press Run.'; },
    render: function (box, s, i, A) {
      var T = LAB.real.tasks[s.key], S = LAB.real.sets, M = LAB.real.meta, a = A.state.ans[s.id] || (A.state.ans[s.id] = { tries: 0, ok: false });
      var loc = A.local['sl:' + s.id] || (A.local['sl:' + s.id] = { mode: a.ready ? 'ready' : 'own', hints: 0 }), sql = a.sql != null ? a.sql : T.start;
      var ID = 'sl-' + s.id;
      function mark(how) { if (window.EVID) { var e = window.EVID.mark(A.state, s.id, how); if (how === 'tried') e.t = s.title; } A.save(); }
      var h = '<div class="sqllab"><h2 class="qtext">' + md(s.q) + '</h2>' + (s.lead ? '<p class="sl-lead">' + md(s.lead) + '</p>' : '') +
        '<details class="sl-see"' + (loc.see ? ' open' : '') + '><summary>Show me the rows of ' + T.tables.map(function (t) { return '<code>' + t + '</code>'; }).join(' and ') + '</summary><div class="sl-tabs">' + tablesOf(S[T.sets[0]], T.tables) + '</div></details>' +
        '<div class="sl-mode" role="group" aria-label="How do you want to work?"><button type="button" class="tg" data-sl="own">Write SQL</button><button type="button" class="tg" data-sl="ready">Choose a query, no typing</button></div>' +
        '<div class="sl-own"><label class="sl-label" for="' + ID + '">Your query</label>' +
        '<textarea id="' + ID + '" class="sl-edit" rows="' + Math.max(5, sql.split('\n').length + 1) + '" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" aria-describedby="' + ID + '-d">' + esc(sql) + '</textarea>' +
        '<p class="sl-d" id="' + ID + '-d">Runs in SQLite inside your browser. Nothing you type leaves this page. Tab moves out of the box. Ctrl and Enter runs the query.</p>' +
        '<div class="sl-btns"><button type="button" class="btn-run" data-sl="run">Run my query</button><button type="button" class="btn-sm" data-sl="reset">Reset the query</button></div></div>' +
        '<div class="sl-ready"><p class="sl-d">Read each query and choose one. Its rows were recorded on DuckDB ' + esc(M.duckdb) + ', PostgreSQL ' + esc(M.postgres) + ' and SQLite ' + esc(M.sqlite) + ', and all three gave the same answer. A chosen query counts as Solved with help.</p><div class="sl-list">' +
        LAB.shuffle(T.ready, 'ready:' + s.id).map(function (p) { return '<div class="sl-item"><div class="sl-name">' + esc(p[0].name) + '</div><pre class="sl-pre" tabindex="0">' + esc(p[0].sql) + '</pre><button type="button" class="btn-sm" data-sl="pick" data-k="' + p[1] + '">Try this query<span class="sr"> (' + esc(p[0].name) + ')</span></button></div>'; }).join('') + '</div></div>' +
        '<p class="sl-state" role="status" aria-live="polite"></p><div class="sl-out" tabindex="-1"></div>' +
        '<div class="sl-aid">' + (s.hints || []).map(function (x, k) { return '<div class="callout tip" data-hint="' + k + '" hidden><b>Hint ' + (k + 1) + '.</b> ' + md(x) + '</div>'; }).join('') +
        '<div class="sl-btns"><button type="button" class="btn-sm" data-sl="hint">Show a hint</button><button type="button" class="btn-sm" data-sl="answer">Show one answer</button></div><div class="sl-ans" hidden></div></div></div>';
      box.innerHTML = h;
      var $ = function (q) { return box.querySelector(q); }, edit = $('.sl-edit'), out = $('.sl-out'), st = $('.sl-state');

      function mode(m) {
        loc.mode = m; $('.sl-own').hidden = m !== 'own'; $('.sl-ready').hidden = m !== 'ready';
        Array.prototype.forEach.call(box.querySelectorAll('.sl-mode .tg'), function (b) { var on = b.getAttribute('data-sl') === m; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
      }
      function pair(c, k) {
        var money = T.cols.map(isMoney), one = T.expect[k].length === 1 && T.cols.length === 1;
        if (one && c.rows.length === 1 && c.rows[0].length === 1) return '<div class="lab-out"><div class="big ' + (c.ok ? 'good' : 'bad') + '"><b>' + esc(cell(c.rows[0][0], true)) + '</b><span>your answer</span></div><div class="big"><b>' + esc(cell(T.expect[k][0][0], true)) + '</b><span>expected</span></div></div>';
        return '<div class="sl-pair"><div><h4>Your rows</h4>' + table(c.cols || T.cols, c.rows, c.extra, 'not expected', c.width ? money : null) + (c.more ? '<p class="sl-none">And more. The lab stops after ' + MAX_ROWS + ' rows. A join without ON is the usual cause.</p>' : '') + '</div><div><h4>Expected rows</h4>' + table(T.cols, T.expect[k], c.missing, 'missing in yours') + '</div></div>';
      }
      function paint(j, where) {
        var b = j.base, h2 = '<div class="sl-h">On the tables of this page</div>' + pair(b, b.key);
        if (!b.ok) {
          h2 += '<div class="callout bad"><b>Not yet.</b> ' + (b.width ? md((s.wrong && s.wrong(b)) || S[b.key].why) : 'Your query returns ' + b.cols.length + (b.cols.length === 1 ? ' column' : ' columns') + '. The task asks for ' + T.cols.length + ': ' + T.cols.map(function (c) { return '<code>' + c + '</code>'; }).join(', ') + '.') + '</div>';
        } else {
          var rest = j.sets.slice(1), bad = rest.filter(function (c) { return !c.ok; });
          if (rest.length) h2 += '<div class="sl-h">On changed tables</div><p class="sl-d">A fix has to hold tomorrow too. I ran your query on ' + rest.length + ' more versions of the tables.</p><ul class="sl-sets">' + rest.map(function (c) {
            return '<li class="' + (c.ok ? 'ok' : 'no') + '"><b>' + (c.ok ? 'Right' : 'Wrong') + '</b> ' + esc(S[c.key].name) + (c.ok ? '' : '<div class="sl-why"><p>' + md(S[c.key].why) + '</p>' + pair(c, c.key) + '<details><summary>Show me the rows</summary>' + tablesOf(S[c.key], T.tables, S[T.sets[0]]) + '</details></div>') + '</li>'; }).join('') + '</ul>';
          h2 += j.ok ? '<div class="callout good"><b>' + (T.sets.length > 1 ? 'Your query holds on all ' + T.sets.length + ' versions.' : 'Solved.') + '</b> ' + md(s.why) + '</div>' : '<div class="callout warn"><b>Right here, wrong ' + (bad.length === 1 ? 'on one changed version' : 'on ' + bad.length + ' changed versions') + '.</b> ' + md(s.almost || 'The number matches today by luck. Read the first wrong case above and change the query.') + '</div>';
          if (j.ok) j.notes.forEach(function (c) { h2 += '<div class="callout tip"><b>Good to know: ' + esc(S[c.key].name.charAt(0).toLowerCase() + S[c.key].name.slice(1)) + '.</b> ' + md(S[c.key].why) + ' Your query gives ' + esc(cell(c.rows[0] && c.rows[0][0], true)) + ', and the full answer is ' + esc(cell(T.expect[c.key][0][0], true)) + '.' + (s.later ? ' ' + md(s.later) : '') + '</div>'; });
        }
        out.innerHTML = h2 + '<p class="sl-d">' + where + '</p>' + (j.ok ? '<div class="againrow"><button type="button" class="btn-sm" data-sl="again">Clear my answer and try again</button></div>' : '');
        var ag = out.querySelector('[data-sl="again"]'); if (ag) ag.onclick = function () { A.state.ans[s.id] = { tries: 0, ok: false }; delete A.local['sl:' + s.id]; A.save(); A.render(true); var e = document.getElementById(ID); if (e) e.focus(); };
      }
      function settle(j, helped) {
        if (j.ok && !a.ok) {
          mark(helped || a.help ? 'help' : 'solo'); a.ok = true;          /* write the state first: mark() reads an answer without a state as an older save */
          A.award(s.id, helped || a.help ? 10 : 25);
          A.say(helped || a.help ? 'That one holds. Come back tomorrow and write it without help.' : 'Your own query, and it holds on every version. ' + (s.cheer || ''), 'cheer');
        } else if (!j.ok) { a.tries++; if (!a.ok) mark('tried'); A.say(j.base.ok ? 'Close. It is right on this page and wrong on a changed table.' : 'Compare your answer with the expected one, then change one thing.', 'think'); }
        A.save();
      }
      function show() { out.focus({ preventScroll: true }); if (out.scrollIntoView) out.scrollIntoView({ block: 'nearest', behavior: LAB.calm || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) ? 'auto' : 'smooth' }); }

      function go() {
        var text = edit.value; a.sql = text; a.ready = false; A.save();
        if (!text.trim()) { out.innerHTML = problem(L.help('empty', T.tables)); st.textContent = ''; return; }
        var btn = $('[data-sl="run"]'); btn.disabled = true;
        function free() { btn.disabled = false; st.textContent = ''; }
        L.run(T.sets.concat(T.notes).map(function (k) { return { key: k, script: script(S[k]) }; }), text, {
          state: function (t) { if (box.contains(st)) st.textContent = t; },
          slow: function () { if (box.contains(st)) st.textContent = 'Still loading. On a slow connection you can press "Choose a query, no typing" now.'; },
          fail: function (kind) {
            if (!box.contains(st)) return; free();
            if (kind === 'time') { a.tries++; mark('tried'); out.innerHTML = problem(['I stopped your query after ' + MAX_MS / 1000 + ' seconds.', 'These tables are tiny, so a query this slow is counting something without an end. Look for a join without ON, or a recursive WITH.']); show(); return; }
            mode('ready'); out.innerHTML = problem(['SQLite did not load here.', 'That can happen when the page is opened as a file, with a strict browser, or with no connection. Choose a ready query in place of typing. Your own query is saved in the box.']); show();
          },
          done: function (res, ms, v) {
            if (!box.contains(st)) return; free();
            var first = res[T.sets[0]];
            if (first.error) { a.tries++; if (!a.ok) mark('tried'); out.innerHTML = problem(L.help(first.error, T.tables)); show(); return; }
            var late = Object.keys(res).filter(function (k) { return res[k].error; })[0];
            if (late) { out.innerHTML = problem(L.help(res[late].error, T.tables)); show(); return; }
            var j = L.judge(T, res); settle(j, false); paint(j, 'Your query ran in SQLite ' + esc(v) + ', in this browser, on ' + Object.keys(res).length + ' versions of the tables in ' + ms + ' ms. The expected rows were recorded on DuckDB, PostgreSQL and SQLite.'); show();
          }
        });
      }
      function problem(p) { return '<div class="callout bad"><b>' + esc(p[0]) + '</b> ' + md(p[1]) + '</div>'; }
      function pick(k) {
        var q = T.ready[k], res = {}; Object.keys(q.rows).forEach(function (n) { res[n] = { cols: T.cols, rows: q.rows[n] }; });
        a.ready = true; a.help = true; var j = L.judge(T, res); settle(j, true);
        paint(j, 'You chose: ' + esc(q.name) + '. These rows were recorded on ' + esc(M.date) + '. Nothing ran in your browser.'); show();
      }
      Array.prototype.forEach.call(box.querySelectorAll('[data-sl]'), function (b) {
        b.onclick = function () {
          var k = b.getAttribute('data-sl');
          if (k === 'own' || k === 'ready') mode(k);
          else if (k === 'run') go();
          else if (k === 'reset') { edit.value = T.start; delete a.sql; A.save(); out.innerHTML = ''; st.textContent = 'The first query is back.'; edit.focus(); }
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
      if (!(s.hints || []).length) $('[data-sl="hint"]').hidden = true;
      mode(loc.mode);
      if (a.ok) out.innerHTML = '<div class="callout good"><b>You solved this one.</b> Run your query again to see the rows, or clear it and start over.</div><div class="againrow"><button type="button" class="btn-sm" data-sl="again">Clear my answer and try again</button></div>';
      var ag0 = out.querySelector('[data-sl="again"]'); if (ag0) ag0.onclick = function () { A.state.ans[s.id] = { tries: 0, ok: false }; delete A.local['sl:' + s.id]; A.save(); A.render(true); var e = document.getElementById(ID); if (e) e.focus(); };
    }
  };
})();
