/* The SQL desk: all the Brewline tables, a box for your SQL, and questions with expected rows.
   SQLite runs in a worker (shared/js/sql-worker.js, mode "desk"): every Run makes fresh tables, so any statement is safe to try.
   What is saved, in this browser only (dep.desk.v1): your drafts, the question you were on, and which questions you solved. Nothing is sent or counted.
   data.js is written by dev/build_desk.py. examples.js holds the examples of the guides, written by dev/build-pages.js: index.html#example=<id> opens one. */
(function () {
  'use strict';
  var LAB = window.LAB, L = LAB.SqlLab, E = window.EVID, D = window.DESK, esc = LAB.esc, md = LAB.md;
  var KEY = 'dep.desk.v1', FIRST = 'SELECT * FROM orders;', LEVELS = { start: 'Start here', core: 'Next', stretch: 'Harder' };
  function $(id) { return document.getElementById(id); }
  function plain(x) { return x && typeof x === 'object' && !Array.isArray(x) ? x : {}; }

  /* ---------- what is saved ---------- */
  var st;
  try { st = plain(JSON.parse(localStorage.getItem(KEY))); } catch (e) { st = {}; }
  st.draft = plain(st.draft); st.helped = plain(st.helped); st.ev = plain(st.ev);
  function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* refused or full: the desk still works */ } }

  var types = {}, rows = {}, keys = {}, names = [];
  D.tables.forEach(function (t) { names.push(t.name); types[t.name] = t.cols; rows[t.name] = t.rows; if (t.key) keys[t.name] = 'PRIMARY KEY (' + t.key + ')'; });
  var SCRIPT = L.script({ tables: rows }, types, keys);
  var byId = {}; D.questions.forEach(function (q) { byId[q.id] = q; });
  var cur = byId[st.q] ? st.q : '';

  var edit = $('sql'), out = $('out'), state = $('state'), run = $('run');
  function draft() { return cur ? st.draft[cur] : st.sql; }
  /* an example from a guide is a scratch copy: it is never saved, so your own query stays as it was */
  var EXAMPLES = window.DESK_EXAMPLES || {}, sample = '';
  function keep() { if (sample) return; if (cur) st.draft[cur] = edit.value; else st.sql = edit.value; }
  function leave() { sample = ''; $('sample').hidden = true; edit.rows = 8; }
  function load() { var v = draft(); edit.value = typeof v === 'string' ? v : cur ? '' : FIRST; }

  /* ---------- the questions ---------- */
  var MARKS = { solo: ['solved', 'independently'], help: ['solved', 'with help'], tried: ['tried', 'not solved yet'] };
  function list() {
    var h = '';
    Object.keys(LEVELS).forEach(function (level) {
      h += '<div class="qgroup"><h3 id="g-' + level + '">' + LEVELS[level] + '</h3><ul class="qbtns" aria-labelledby="g-' + level + '">' + D.questions.filter(function (q) { return q.level === level; }).map(function (q) {
        var e = E.of(st, q.id), m = e && MARKS[e.s];
        return '<li><button type="button" class="cb" data-q="' + q.id + '" aria-pressed="' + (q.id === cur) + '">' + esc(q.title) + (m ? '<small class="mark">' + m[0] + '<span class="sr"> ' + m[1] + '</span></small>' : '') + '</button></li>';
      }).join('') + '</ul></div>';
    });
    var c = E.count(st), solved = c.help + c.solo;
    h += '<p class="hint">' + (solved ? solved + ' of ' + D.questions.length + ' solved, ' + c.solo + ' without help.' : D.questions.length + ' questions. Choose one to have your rows checked.') + '</p>';
    $('qlist').innerHTML = h;
  }
  function ask() {
    var box = $('ask'), q = byId[cur];
    box.hidden = !q;
    if (!q) { box.innerHTML = ''; return; }
    box.innerHTML = '<h3>' + esc(q.title) + '</h3><p>' + md(q.ask) + '</p><p>Return ' + (q.cols.length === 1 ? 'one column: ' : q.cols.length + ' columns, in this order: ') + q.cols.map(function (c) { return '<code>' + esc(c) + '</code>'; }).join(', ') + '.' + (q.ordered ? ' The order of the rows counts.' : '') + '</p>' +
      '<p class="callout tip" id="hint" hidden>' + md(q.hint) + '</p><div id="answer" hidden></div>' +
      '<div class="row"><button type="button" class="btn small" id="b-hint">Show a hint</button><button type="button" class="btn small" id="b-answer">Show one answer</button><button type="button" class="btn small" id="b-none">No question, just explore</button></div>';
  }
  function choose(id) {
    keep(); leave(); cur = byId[id] ? id : ''; st.q = cur; load(); save();
    list(); ask(); out.innerHTML = ''; state.textContent = '';
  }
  function helped() { if (cur && !E.solved(st, cur)) { st.helped[cur] = 1; save(); } }

  $('qlist').onclick = function (e) {
    var b = e.target.closest ? e.target.closest('[data-q]') : null; if (!b) return;
    var id = b.getAttribute('data-q'); choose(id === cur ? '' : id);
    if (cur) $('ask').focus(); else { var again = $('qlist').querySelector('[data-q="' + id + '"]'); if (again) again.focus(); }
  };
  $('ask').onclick = function (e) {
    var id = e.target.id, q = byId[cur];
    if (id === 'b-hint') { $('hint').hidden = false; helped(); $('hint').setAttribute('tabindex', '-1'); $('hint').focus(); }
    else if (id === 'b-answer') {
      var a = $('answer'); a.hidden = false; helped();
      a.innerHTML = '<p><b>One answer that holds.</b> Other queries are right too.</p><pre tabindex="0">' + esc(q.sql) + '</pre><details open><summary>Its rows, ' + q.want.length + '</summary>' + L.table(q.cols, q.want) + '</details><div class="row"><button type="button" class="btn small" id="b-put">Put it in the box</button></div>';
      a.setAttribute('tabindex', '-1'); a.focus();
    }
    else if (id === 'b-put') { edit.value = q.sql; keep(); save(); edit.focus(); }
    else if (id === 'b-none') { choose(''); edit.focus(); }
  };

  /* ---------- the tables ---------- */
  function money(cols) { return cols.map(function (c) { return /^DECIMAL/.test(c[1]) ? 2 : false; }); }
  function tables() {
    $('tables').innerHTML = D.tables.map(function (t) {
      var bool = t.cols.map(function (c) { return c[1] === 'BOOLEAN'; });
      return '<details id="t-' + t.name + '"><summary><code>' + t.name + '</code>, ' + t.rows.length + ' rows. One row is ' + esc(t.one) + '.</summary><p class="cols">' + t.cols.map(function (c) { return '<code>' + esc(c[0]) + '</code> ' + esc(c[1].toLowerCase()); }).join(', ') + (t.key ? '. Key: <code>' + esc(t.key) + '</code>.' : '. No key.') + '</p>' +
        L.table(t.cols.map(function (c) { return c[0]; }), t.rows, null, '', money(t.cols), bool) +
        '<div class="row"><button type="button" class="btn small" data-look="' + t.name + '">Put SELECT * FROM ' + t.name + ' in the box</button></div></details>';
    }).join('');
    $('names').innerHTML = 'Tables: ' + names.map(function (n) { return '<button type="button" data-open="' + n + '" aria-label="Show the table ' + n + '">' + n + '</button>'; }).join('');
  }
  $('names').onclick = function (e) {
    var n = e.target.getAttribute('data-open'); if (!n) return;
    var d = $('t-' + n); d.open = true; d.querySelector('summary').focus();
  };
  $('tables').onclick = function (e) {
    var n = e.target.getAttribute('data-look'); if (!n) return;
    edit.value = 'SELECT * FROM ' + n + ';'; keep(); save(); edit.focus();
  };

  /* ---------- run ---------- */
  function callout(kind, head, text) { return '<div class="callout ' + kind + '"><b>' + esc(head) + '</b> ' + text + '</div>'; }
  function short(rs) { return rs.map(function (r) { return r.map(function (v) { return typeof v === 'string' && v.length > 300 ? v.slice(0, 300) + '...' : v && typeof v === 'object' ? 'bytes, ' + v.length : v; }); }); }
  /* the same names in another order are fine */
  function inOrder(r, want) {
    var have = r.cols.map(function (c) { return c.toLowerCase(); }), at = want.map(function (c) { return have.indexOf(c); });
    if (have.length !== want.length || at.indexOf(-1) >= 0) return r.rows;
    return r.rows.map(function (row) { return at.map(function (i) { return row[i]; }); });
  }
  function judge(q, result) {
    if (!result) return { ok: false, says: 'Your statements returned no table. End with a SELECT.' };
    if (result.cols.length !== q.cols.length) return { ok: false, says: 'You return ' + result.cols.length + (result.cols.length === 1 ? ' column' : ' columns') + '. The question asks for ' + q.cols.length + ': ' + q.cols.join(', ') + '.' };
    var got = inOrder(result, q.cols), c = L.compare(got, q.want);
    if (!c.ok || result.more) {
      var parts = [];
      if (c.missing.length) parts.push(c.missing.length + (c.missing.length === 1 ? ' expected row is missing' : ' expected rows are missing'));
      if (c.extra.length) parts.push(c.extra.length + (c.extra.length === 1 ? ' of your rows is not expected' : ' of your rows are not expected'));
      return { ok: false, says: 'The answer has ' + q.want.length + (q.want.length === 1 ? ' row' : ' rows') + ', and yours has ' + got.length + (result.more ? ' or more' : '') + '. ' + (parts.length ? parts.join(', and ') + '.' : ''), rows: true };
    }
    if (q.ordered && got.some(function (r, i) { return !L.compare([r], [q.want[i]]).ok; })) return { ok: false, says: 'You have the right rows in another order. Look at ORDER BY.' };
    return { ok: true };
  }
  function check(results) {
    var q = byId[cur]; if (!q) return '';
    var last = results.filter(function (r) { return r.cols; }).pop(), j = judge(q, last);
    if (j.ok) {
      var how = st.helped[cur] ? 'help' : 'solo'; E.mark(st, cur, how); save(); list();
      return callout('good', 'Your rows match.', (how === 'solo' ? 'You did it without help.' : 'You had a hint or saw an answer. Come back another day and write it alone.') + ' This desk checks one set of tables. The lessons also check your query on changed ones.');
    }
    E.mark(st, cur, 'tried'); save(); list();
    return callout('warn', 'Not yet.', esc(j.says) + (j.rows ? '<details><summary>Show the expected rows</summary>' + L.table(q.cols, q.want) + '</details>' : ''));
  }
  function results(d, stopped) {
    var numbered = stopped || d.length > 1 || d.length === 1 && d[0].n > 1;
    return d.map(function (r) {
      if (!r.cols) return '<p><b>Statement ' + r.n + '</b> ' + (r.noRows ? 'ran.' : 'changed ' + r.changed + (r.changed === 1 ? ' row' : ' rows') + '.') + '</p>';
      return '<div class="res"><h3>' + (numbered ? 'Statement ' + r.n + ': ' : '') + r.rows.length + (r.rows.length === 1 ? ' row' : ' rows') + (r.more ? ', and there are more' : '') + '</h3>' + L.table(r.cols, short(r.rows)) + '</div>';
    }).join('');
  }
  function mistake(message, sql, at) {
    var says = (at > 1 ? 'Statement ' + at + ' stopped. ' : '') + 'SQLite says: ' + message, tip, used = names.filter(function (n) { return new RegExp('\\b' + n + '\\b', 'i').test(sql); });
    if (message === 'empty') return callout('bad', 'There is no statement yet.', 'Write one that starts with SELECT, or open a table below.');
    if (/no such table/.test(message)) tip = 'No table has that name. The names are listed above this message.';
    else {
      /* L.help knows the usual mistakes. It lists the columns of the tables that you name. */
      var h = L.help(message, used.length ? used : ['orders'], types, sql, false); tip = h[1];
      if (/Reset brings/.test(tip)) tip = 'Change one thing at a time, and run again.';
      if (/no such column/.test(message) && !used.length) tip = 'There is no column with this name. Open a table below to see its columns.';
    }
    return callout('bad', says, md(tip));
  }
  function go() {
    var sql = edit.value; keep(); save();
    if (!sql.trim()) { out.innerHTML = mistake('empty', sql, 1); state.textContent = ''; return; }
    run.disabled = true; out.innerHTML = '';
    function done() { run.disabled = false; state.textContent = ''; }
    function show() { out.focus({ preventScroll: true }); if (out.scrollIntoView) out.scrollIntoView({ block: 'nearest' }); }
    L.run([{ key: 'now', script: SCRIPT }], sql, {
      state: function (t) { state.textContent = t; },
      slow: function () { state.textContent = 'Still loading. On a slow connection this can take a minute. The tables below work without it.'; },
      fail: function (kind) {
        done();
        if (kind === 'time') { if (cur) { E.mark(st, cur, 'tried'); save(); list(); } out.innerHTML = callout('bad', 'I stopped your query after ' + L.MAX_MS / 1000 + ' seconds.', 'These tables are tiny, so a query this slow is counting something without an end. Look for a join without ON, or a recursive WITH.'); }
        else out.innerHTML = callout('bad', 'SQLite did not load here.', md('That can happen with no connection, with a strict browser, or when the page is opened as a file. From a copy of the site, run `python3 -m http.server` and open the address it prints. The tables below and "Show one answer" work without it.'));
        show();
      },
      done: function (res, ms, version) {
        done();
        var r = res.now, shown = r.results || [];
        if (r.error) out.innerHTML = results(shown, true) + mistake(r.error, sql, r.at);
        else {
          var verdict = check(shown), other = L.dialect(sql, types);
          out.innerHTML = verdict + results(shown) + (other.quiet.length ? callout('tip', 'Look at this.', md(other.quiet.join(' '))) : '') + '<p class="hint">Ran in SQLite ' + esc(version) + ', in this browser, in ' + ms + ' ms.</p>';
        }
        show();
      }
    }, { desk: true });
  }

  function openExample() {
    var m = /^#example=([a-z0-9-]+)$/.exec(location.hash), x = m && Object.prototype.hasOwnProperty.call(EXAMPLES, m[1]) && EXAMPLES[m[1]];
    if (!x) return;
    keep(); sample = m[1]; cur = ''; list(); ask(); out.innerHTML = ''; state.textContent = '';
    edit.value = x.sql; edit.rows = Math.min(24, x.sql.split('\n').length);
    $('sample-t').textContent = 'Example from the guide: ' + x.title + '. Press Run. Your changes to an example are not saved, and your own query is kept.';
    $('sample').hidden = false; $('sample').focus();
  }
  $('sample-back').onclick = function () { leave(); load(); out.innerHTML = ''; history.replaceState(null, '', location.pathname + location.search); edit.focus(); };
  window.addEventListener('hashchange', openExample);

  run.onclick = go;
  $('clear').onclick = function () { edit.value = ''; keep(); save(); out.innerHTML = ''; edit.focus(); };
  var later; edit.oninput = function () { keep(); clearTimeout(later); later = setTimeout(save, 400); };
  edit.onkeydown = function (e) { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); if (!run.disabled) go(); } };
  window.addEventListener('pagehide', save);
  load(); list(); ask(); tables(); openExample();
})();
