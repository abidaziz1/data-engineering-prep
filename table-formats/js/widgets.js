/* Iceberg and Delta Lake labs. Each one registers LAB.W.<kind> with steps, say, render.
   What a lab shows as a result comes from js/real.js: what PyIceberg, delta-rs, DuckDB and Python printed when the programs of the course ran on the made-up Brewline orders.
   A number that a lab works out itself is marked Computed, and where the recording holds the same number the lab checks that the two agree.
   Text in notes and callouts goes through the formatter: use `code` and **bold**, never HTML tags.
   Spark, Trino, Flink, Hive, Databricks, Snowflake, an object store and a catalog service did not run. */
(function () {
  var LAB = (window.LAB = window.LAB || {});
  var W = (LAB.W = LAB.W || {});
  var esc = LAB.esc, md = LAB.md, G = LAB.get;
  var n = G.n;

  function chips(list, cur, act, fmt) {
    return '<div class="sel-chips">' + list.map(function (k) { return '<button type="button" class="sel-chip' + (String(k) === String(cur) ? ' on' : '') + '" data-act="' + act + '" data-v="' + esc(String(k)) + '">' + esc(fmt ? fmt(k) : String(k)) + '</button>'; }).join('') + '</div>';
  }
  function row(label, inner) { return '<div class="lab-row"><span class="lab-l">' + esc(label) + '</span>' + inner + '</div>'; }
  function table(cols, rows, rowCls, numFrom) {
    return '<div class="tbl-wrap"><table class="tbl"><thead><tr>' + cols.map(function (c, ci) { return '<th' + (numFrom != null && ci >= numFrom ? ' class="rnum"' : '') + '>' + esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      rows.map(function (r, ri) { return '<tr class="' + (rowCls ? rowCls(r, ri) || '' : '') + '">' + r.map(function (c, ci) { return '<td' + (numFrom != null && ci >= numFrom ? ' class="rnum"' : '') + '>' + esc(String(c)) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
  }
  function big(items) {
    /* n3, n5 and n6 rows break into even rows; a long number gets a smaller size so that it never splits in the middle */
    return '<div class="lab-out n' + items.length + '">' + items.map(function (x) {
      var len = String(x[0]).length;
      return '<div class="big' + (len > 12 ? ' long' : len > 8 ? ' mid' : '') + (x[2] ? ' ' + x[2] : '') + '"><b>' + esc(String(x[0])) + '</b><span>' + esc(x[1]) + '</span></div>';
    }).join('') + '</div>';
  }
  function callout(kind, text) { return '<div class="callout ' + kind + '">' + md(text) + '</div>'; }
  function note(recorded, computed, plain) {
    return '<p class="lab-note">' + (recorded ? '<span class="pill real">Recorded</span>' + md(recorded) : '') + (computed ? ' <span class="pill">Computed</span>' + md(computed) : '') + (plain ? ' <span class="pill">Documentation</span>' + md(plain) : '') + '</p>';
  }
  function pre(text, cls) { return '<pre class="lab-pre' + (cls ? ' ' + cls : '') + '">' + esc(text) + '</pre>'; }
  function plural(k, one, many) { return k + ' ' + (k === 1 ? one : many); }

  /* ====================== 1. What goes wrong in a plain folder ====================== */
  W.folderlab = (function () {
    var P = G.counts('plain');
    var SC = [
      ['half', 'A reader arrives while the job writes'],
      ['inplace', 'Fix one row by rewriting the file'],
      ['beside', 'Fix one row by writing a new file first'],
      ['rename', 'A column is renamed in the new files'],
      ['writers', 'Two jobs write the same day']
    ];
    var MOMENTS = ['after file 1', 'after file 2', 'after file 3'];
    function short(msg) { return String(msg).replace(/'lake\/orders_plain\//g, "'").replace(/"lake\/orders_plain\//g, '"'); }
    return {
      steps: function () { return 1; },
      hint: 'Pick a problem, then read what a reader saw.',
      say: function () { return 'A folder of Parquet files has no rules. Pick one of five things that happen in real pipelines, and read what a reader of the folder saw. Every result is what DuckDB printed when I ran it.'; },
      mood: function () { return 'think'; },
      render: function (box, s, i, A) {
        var st = A.local.fl || (A.local.fl = { sc: 'half', m: 0 });
        var out = '<div class="lab">' + row('Problem', chips(SC.map(function (x) { return x[0]; }), st.sc, 'fl-sc', function (k) { return SC.filter(function (x) { return x[0] === k; })[0][1]; }));
        if (st.sc === 'half') {
          out += row('The reader arrives', chips(MOMENTS, MOMENTS[st.m], 'fl-m'));
          out += big([[n(P.half[st.m]), 'rows that the reader counts'], [n(P.half_done), 'rows when the job is done', 'good'], [n(P.half_done - P.half[st.m]), 'rows that are missing', st.m === 2 ? 'good' : 'bad']]);
          out += callout('tip', 'The job writes one file for each day, **' + n(P.per_day) + '** rows each. A reader that counts the folder gets **' + n(P.half[0]) + '**, **' + n(P.half[1]) + '** or **' + n(P.half[2]) + '**, and nothing in the folder says which of these is the finished table.');
        } else if (st.sc === 'inplace') {
          out += big([['fails', 'a reader that arrives halfway', 'bad'], [n(P.in_place_after), 'rows for day 1 after the write', 'good']]);
          out += pre(short(P.in_place_error));
          out += callout('tip', 'Writing over the file takes time, and a reader that opens it in the middle finds a file with no end. The error comes from the footer that is not there yet.');
        } else if (st.sc === 'beside') {
          out += big([[n(P.beside_between), 'rows that a reader counts for day 1, between the new file and the delete', 'bad'], [n(P.per_day), 'rows that day 1 has', 'good'], [n(P.beside_after), 'rows after the old file is gone', 'good']]);
          out += callout('tip', 'This is the safer order, and it still shows **' + n(P.beside_between) + '** rows for a day with **' + n(P.per_day) + '**. For a moment the folder holds the old day and the new day. The old version is gone for good after the delete.');
        } else if (st.sc === 'rename') {
          out += big([['fails', 'a plain read of the folder', 'bad'], [n(P.rename_sum), 'the sum of total_cents with union_by_name', 'warn'], [n(P.rename_real), 'the real total', 'good']]);
          out += pre(short(P.rename_error));
          out += callout('tip', 'Read by name, the old files and the new files do not fit. With `union_by_name` the read does not fail: it gives **' + n(P.rename_sum) + '** where the right answer is **' + n(P.rename_real) + '**, and nobody gets an error.');
        } else {
          out += big([[n(P.writers_each), 'rows that each job wrote'], [n(P.writers_rows), 'rows that the folder holds for the day', 'bad'], ['none', 'errors that either job saw', 'warn']]);
          out += callout('tip', 'Both jobs wrote a file named `part-0.parquet` for the same day. The second write replaced the first, and each job finished with success. Half of the day is gone.');
        }
        out += note('The numbers come from `plain_folder.py`: DuckDB read and wrote the folder.', '', ' A table format adds a commit that lists all the files of a change at once, and the list is what a reader trusts. The next missions open those files.');
        box.innerHTML = out + '</div>';
        A.bindWidget = function (act, el) {
          var v = el.getAttribute('data-v');
          if (act === 'fl-sc') st.sc = v;
          if (act === 'fl-m') st.m = MOMENTS.indexOf(v);
          A.render(true);
        };
      }
    };
  })();

  /* ====================== 2. Follow the pointers: which files does a filter open? ====================== */
  W.pointerlab = (function () {
    var B = G.table('ice_tour.bounds').rows.map(function (r) { return { day: r[0], om: r[1], ox: r[2], cm: r[3], cx: r[4], sm: r[5], sx: r[6], am: r[7], ax: r[8] }; });
    var DF = G.table('delta_tour.files');
    var MAN = G.table('ice_tour.manifests').rows;
    /* the files of the Delta table have the same orders, so they must carry the same bounds */
    G.expect(DF.rows.every(function (r, k) { return r[3] === B[k].om && r[4] === B[k].ox && r[5] === B[k].cm && r[6] === B[k].cx && r[7] === B[k].sm && r[8] === B[k].sx && r[9] === B[k].am && r[10] === B[k].ax; }), 'both tables hold the same orders, so their files have the same bounds');
    var RECORDED = { iceberg: G.table('ice_tour.plan').rows, delta: G.table('delta_tour.plan').rows };
    var FILTERS = [
      ['ordered_at on 2026-03-02', 'ordered_at on 2026-03-02', function (b) { return b.ax >= '2026-03-02 00:00' && b.am < '2026-03-03 00:00'; }],
      ['order_id = 75', 'order_id = 75', function (b) { return b.om <= 75 && 75 <= b.ox; }],
      ['order_id between 40 and 60', 'order_id between 40 and 60', function (b) { return b.om <= 60 && 40 <= b.ox; }],
      ['customer_id = 7', 'customer_id = 7', function (b) { return b.cm <= 7 && 7 <= b.cx; }],
      ['store_id = 3', 'store_id = 3', function (b) { return b.sm <= 3 && 3 <= b.sx; }]
    ];
    function why(f, b) {
      var t = f[0];
      if (t === 'ordered_at on 2026-03-02') return 'ordered_at from ' + b.am + ' to ' + b.ax;
      if (t === 'customer_id = 7') return 'customer_id from ' + b.cm + ' to ' + b.cx;
      if (t === 'store_id = 3') return 'store_id from ' + b.sm + ' to ' + b.sx;
      return 'order_id from ' + b.om + ' to ' + b.ox;
    }
    return {
      steps: function () { return 1; },
      hint: 'Pick a filter and a format, and see which files a reader opens.',
      say: function () { return 'The three files of the Brewline orders have a smallest and a largest value for every column. A reader compares the filter with those values before it opens a file. Pick a filter and see what it saves.'; },
      mood: function () { return 'think'; },
      render: function (box, s, i, A) {
        var st = A.local.pl || (A.local.pl = { f: 1, fmt: 'iceberg' });
        var f = FILTERS[st.f], opened = B.map(function (b) { return f[2](b); }), k = opened.filter(Boolean).length;
        var rec = RECORDED[st.fmt].filter(function (r) { return r[0] === f[1]; })[0];
        if (rec) G.expect(rec[1] === k && rec[2] === B.length, 'the files opened for ' + f[1] + ' match the recorded plan of the ' + st.fmt + ' table');
        var manifests = st.fmt === 'iceberg' ? (f[0] === 'ordered_at on 2026-03-02' ? MAN.filter(function (m) { return m[4] <= '2026-03-02' && m[5] >= '2026-03-02'; }).length : MAN.length) : null;
        var out = '<div class="lab">' + row('Format', chips(['iceberg', 'delta'], st.fmt, 'pl-fmt', function (x) { return x === 'iceberg' ? 'Iceberg' : 'Delta Lake'; }));
        out += row('Filter', chips(FILTERS.map(function (x, ix) { return String(ix); }), String(st.f), 'pl-f', function (ix) { return FILTERS[+ix][0]; }));
        out += '<div class="files">' + B.map(function (b, ix) {
          var hit = opened[ix];
          return '<div class="fbox ' + (hit ? 'open' : 'skip') + '"><b>day ' + esc(b.day) + '</b><small>50 rows</small><small>' + esc(why(f, b)) + '</small><span class="verdict">' + (hit ? 'open' : 'skip') + '</span></div>';
        }).join('') + '</div>';
        var items = [[k + ' of ' + B.length, 'data files opened', k === B.length ? 'bad' : 'good'], [n(k * 50) + ' of ' + n(B.length * 50), 'rows read']];
        items.push(st.fmt === 'iceberg' ? [manifests + ' of ' + MAN.length, 'manifests opened'] : [String(B.length), 'log files that the reader opens, one for each commit']);
        out += big(items);
        out += callout(k === B.length ? 'warn' : 'tip', k === B.length
          ? 'Every file has a `' + f[0].split(' ')[0] + '` range that fits the filter, so the reader opens all **' + B.length + '**. The smallest and the largest value help only when the files hold different ranges. Here each file holds orders from every customer and every store.'
          : 'The reader opens **' + k + '** of **' + B.length + '** files and never touches the others. It decides from the numbers in the table metadata, before it opens a Parquet file.');
        out += note(rec ? 'The plan of this filter on this table is **' + rec[1] + ' of ' + rec[2] + '** files, as `' + (st.fmt === 'iceberg' ? 'iceberg_tour.py' : 'delta_tour.py') + '` printed it.' : '', (rec ? '' : 'This filter was not part of the recording, so the page compares it with the recorded bounds of the files. ') + (st.fmt === 'iceberg' && manifests != null ? 'The manifests that a reader opens follow from the partition range of each manifest in the manifest list.' : ''));
        box.innerHTML = out + '</div>';
        A.bindWidget = function (act, el) {
          var v = el.getAttribute('data-v');
          if (act === 'pl-fmt') st.fmt = v;
          if (act === 'pl-f') st.f = +v;
          A.render(true);
        };
      }
    };
  })();

  /* ====================== 3. Replay the Delta log ====================== */
  W.replaylab = (function () {
    var V = G.table('replay.versions').rows.map(function (r) { return { v: r[0], op: r[1], adds: r[2], rem: r[3], live: r[4], rows: r[5] }; });
    var F = {};
    G.table('replay.files').rows.forEach(function (r) { F[r[0]] = { label: r[0], path: r[1], day: r[2], rec: r[3], lo: r[4], hi: r[5] }; });
    var RC = G.counts('replay'), CP = RC.checkpoint;
    return {
      steps: function () { return 1; },
      hint: 'Pick a version. Turn the checkpoint on and watch how many files a reader opens.',
      say: function () { return 'A Delta table is its log. Pick a version and read the commit, then the files that are live after it. The checkpoint saves the reader from replaying the old commits.'; },
      mood: function () { return 'think'; },
      render: function (box, s, i, A) {
        var st = A.local.rp || (A.local.rp = { v: 3, cp: false });
        var cur = V[st.v], useCp = st.cp && cur.v >= CP;
        /* a reader reads the checkpoint and the commits after it, or every commit from the first */
        var jsonRead = useCp ? cur.v - CP : cur.v + 1;
        var out = '<div class="lab">' + row('Checkpoint', chips(['off', 'on'], st.cp ? 'on' : 'off', 'rp-cp', function (x) { return x === 'on' ? 'Start from the checkpoint of version ' + CP : 'Replay from the first commit'; }));
        out += '<div class="vstrip">' + V.map(function (x) {
          var c = [];
          if (x.v > cur.v) c.push('skip');
          else if (useCp && x.v === CP) c.push('cp');
          else if (useCp && x.v < CP) c.push('skip');
          else c.push('read');
          if (x.v === cur.v) c.push('on');
          var cls = c.join(' ');
          return '<button type="button" class="vcell ' + cls + '" data-act="rp-v" data-v="' + x.v + '">' + x.v + '<small>' + esc(x.op) + '</small></button>';
        }).join('') + '</div>';
        out += '<h4 class="lab-h">Commit ' + cur.v + ' (' + esc(cur.op) + ')</h4><ul class="acts">' +
          cur.adds.map(function (l) { return '<li class="add">add ' + esc(l) + ' | ' + esc(F[l].day) + ' | ' + F[l].rec + ' records | order_id from ' + F[l].lo + ' to ' + F[l].hi + '</li>'; }).join('') +
          cur.rem.map(function (l) { return '<li class="rem">remove ' + esc(l) + ' | ' + esc(F[l].day) + ' | ' + F[l].rec + ' records</li>'; }).join('') +
          (cur.adds.length + cur.rem.length === 0 ? '<li>no action</li>' : '') + '</ul>';
        out += '<h4 class="lab-h">Live files after commit ' + cur.v + '</h4><div class="files">' + cur.live.map(function (l) {
          return '<div class="fbox live"><b>' + esc(l) + '</b><small>' + esc(F[l].day) + '</small><small>' + F[l].rec + ' records</small></div>';
        }).join('') + '</div>';
        out += big([[String(cur.live.length), 'live files'], [n(cur.rows), 'rows, from the statistics'], [useCp ? '1 checkpoint + ' + plural(jsonRead, 'commit', 'commits') : plural(jsonRead, 'commit', 'commits'), 'files that a reader opens', useCp ? 'good' : (jsonRead > 6 ? 'warn' : '')]]);
        out += callout('tip', useCp
          ? 'The checkpoint of version **' + CP + '** holds the whole state at that point: **' + RC.checkpoint_adds + '** add actions, the schema and the protocol. The reader opens it and then only the commits after it. The old commits stay in the folder.'
          : (cur.v >= CP ? 'Without the checkpoint the reader opens **' + (cur.v + 1) + '** commit files and applies every add and remove in order. Turn the checkpoint on to see the difference.' : 'This version is before the checkpoint, so every reader replays from the first commit.'));
        out += note('The ten commits, their actions and the live files after each one are from `replay_log.py`, which read the log with plain Python. Its result matched delta-rs at all **' + RC.compared + '** versions, with **' + RC.differences + '** differences.', 'The count of files that a reader opens is worked out here from the checkpoint version.');
        box.innerHTML = out + '</div>';
        A.bindWidget = function (act, el) {
          var v = el.getAttribute('data-v');
          if (act === 'rp-v') st.v = +v;
          if (act === 'rp-cp') st.cp = v === 'on';
          A.render(true);
        };
      }
    };
  })();

  /* ====================== 4. Change rows: what a commit rewrites ====================== */
  W.rowlab = (function () {
    var IR = G.counts('ice_rows'), DR = G.counts('delta_rows');
    var OPS = [['delete', 'Delete order 5'], ['update', 'Set 9 orders to SHIPPED'], ['merge', 'Merge 15 rows: 9 known, 6 new'], ['dropday', 'Drop one whole day']];
    function data(fmt, op) {
      if (fmt === 'iceberg') {
        if (op === 'delete') return { made: '1 snapshot (' + IR.delete.operation + ')', removed: IR.delete.files_deleted, added: IR.delete.files_added, rows: IR.delete.rows, detail: 'The old file held ' + IR.delete.records_deleted + ' records and the new file holds ' + IR.delete.records_added + '. The new snapshot lists ' + IR.delete.manifests + ' manifests.' };
        if (op === 'merge') return { made: IR.upsert.snapshots + ' snapshots in ' + plural(IR.upsert.commits, 'commit', 'commits') + ' (' + IR.upsert.operations.join(', ') + ')', removed: '', added: '', rows: IR.upsert.rows, detail: 'One call of `upsert` updated ' + IR.upsert.updated + ' rows and inserted ' + IR.upsert.inserted + '. PyIceberg made one snapshot for the delete of the old rows and one for each append.' };
        if (op === 'dropday') return { made: '1 snapshot (' + IR.drop_day.operation + ')', removed: IR.drop_day.files_deleted, added: IR.drop_day.files_added, rows: IR.drop_day.rows, detail: 'The whole file of the day is dropped from the list: ' + IR.drop_day.records_deleted + ' records, and no file is written.' };
        return null;
      }
      if (op === 'delete') return { made: '1 version (DELETE, version ' + DR.delete.version + ')', removed: DR.delete.removes, added: DR.delete.adds, rows: DR.delete.rows, detail: 'The new file holds ' + DR.delete.copied + ' copied rows. The deleted row count is ' + DR.delete.deleted + '.' };
      if (op === 'update') return { made: '1 version (UPDATE, version ' + DR.update.version + ')', removed: 1, added: 1, rows: DR.delete.rows, detail: 'The command changed ' + DR.update.updated + ' rows and copied ' + DR.update.copied + ' rows that it did not change, into one new file.' };
      if (op === 'merge') return { made: '1 version (' + DR.merge.operation + ')', removed: '', added: '', rows: DR.merge.rows, detail: 'One `merge` updated ' + DR.merge.updated + ' rows and inserted ' + DR.merge.inserted + ', in ' + plural(DR.merge.versions, 'version', 'versions') + '.' };
      if (op === 'dropday') return { made: '1 version (DELETE, version ' + DR.drop_day.version + ')', removed: DR.drop_day.removes, added: DR.drop_day.adds, rows: DR.drop_day.rows, detail: 'The commit removes the file of the day from the table. The file stays on disk, so an old version can still read it.' };
      return null;
    }
    return {
      steps: function () { return 1; },
      hint: 'Pick a change and a format, and read what the commit did to the files.',
      say: function () { return 'A change to rows is a commit that swaps files. Pick a change and a format, and read how many files the commit removed and added, and how many versions or snapshots it made.'; },
      mood: function () { return 'think'; },
      render: function (box, s, i, A) {
        var st = A.local.rw || (A.local.rw = { fmt: 'delta', op: 'delete' });
        var d = data(st.fmt, st.op);
        var out = '<div class="lab">' + row('Format', chips(['iceberg', 'delta'], st.fmt, 'rw-fmt', function (x) { return x === 'iceberg' ? 'Iceberg (PyIceberg)' : 'Delta Lake (delta-rs)'; }));
        out += row('Change', chips(OPS.map(function (x) { return x[0]; }), st.op, 'rw-op', function (k) { return OPS.filter(function (x) { return x[0] === k; })[0][1]; }));
        if (!d) {
          out += callout('warn', '**Not recorded.** PyIceberg 0.12 has no `update` call that rewrites rows by a condition. Apache Spark has `UPDATE` for Iceberg tables (documentation), and I did not run it. The `upsert` call of the next option does change rows by key.');
        } else {
          out += big([[d.made, 'what the commit made', 'long'], [d.removed === '' ? 'see the log' : String(d.removed), 'data files removed from the list'], [d.added === '' ? 'see the log' : String(d.added), 'data files added to the list'], [n(d.rows), 'rows in the table now', 'good']]);
          out += callout('tip', d.detail);
        }
        out += note('The counts are what `' + (st.fmt === 'iceberg' ? 'iceberg_rows.py' : 'delta_rows.py') + '` printed after each change, on the three days of Brewline orders.', '', ' Both formats can also write the change as a small delete file or a deletion vector, and leave the big file alone. That mode did not run here, so the lab shows copy on write only.');
        box.innerHTML = out + '</div>';
        A.bindWidget = function (act, el) {
          var v = el.getAttribute('data-v');
          if (act === 'rw-fmt') st.fmt = v;
          if (act === 'rw-op') st.op = v;
          A.render(true);
        };
      }
    };
  })();

  /* ====================== 5. Change the schema: by id, not by name ====================== */
  W.evolvelab = (function () {
    var IE = G.counts('ice_evolve'), DE = G.counts('delta_evolve'), COLS = G.table('ice_evolve.columns').rows, PL = G.counts('plain');
    function ids(s) { return s.split(', ').map(function (x) { var p = x.split(' '); return { id: p[0], name: p.slice(1).join(' ') }; }); }
    var CH = [['add column', 'Add a column'], ['rename', 'Rename a column'], ['drop and add', 'Drop a column and add one with the same name']];
    function cols(step) { return ids(COLS.filter(function (r) { return r[0] === step; })[0][1]); }
    return {
      steps: function () { return 1; },
      hint: 'Pick a schema change and see which file work it needs.',
      say: function () { return 'A column in an Iceberg table is a number, and the name is a label that the schema keeps for that number. Pick a change and read the columns before and after, and what a reader found in the old files.'; },
      mood: function () { return 'think'; },
      render: function (box, s, i, A) {
        var st = A.local.ev || (A.local.ev = { fmt: 'iceberg', ch: 'rename' });
        var out = '<div class="lab">' + row('Format', chips(['iceberg', 'delta'], st.fmt, 'ev-fmt', function (x) { return x === 'iceberg' ? 'Iceberg (PyIceberg)' : 'Delta Lake (delta-rs)'; }));
        out += row('Change', chips(CH.map(function (x) { return x[0]; }), st.ch, 'ev-ch', function (k) { return CH.filter(function (x) { return x[0] === k; })[0][1]; }));
        if (st.fmt === 'iceberg') {
          var before = cols(st.ch === 'add column' ? 'start' : st.ch === 'rename' ? 'add column' : 'rename'), after = cols(st.ch);
          out += '<div class="pair"><div><h4>Columns before</h4>' + table(['id', 'name'], before.map(function (c) { return [c.id, c.name]; })) + '</div><div><h4>Columns after</h4>' +
            table(['id', 'name'], after.map(function (c) { return [c.id, c.name]; }), function (r) { return before.some(function (b) { return b.id === r[0] && b.name === r[1]; }) ? '' : 'new'; }) + '</div></div>';
          if (st.ch === 'add column') out += big([[n(IE.add.rows), 'rows read'], [n(IE.add.nulls), 'rows where the new column is null'], [String(IE.add.files), 'data files, the same files', 'good']]);
          else if (st.ch === 'rename') out += big([[n(IE.rename.sum), 'the sum of amount_cents over the old files', 'good'], [IE.rename.same_files ? 'same' : 'rewritten', 'the data files'], [IE.rename.old_file_name, 'id 6 in the file of day 1']]);
          else out += big([[String(IE.drop_add.filled), 'rows of ' + n(IE.drop_add.rows) + ' where the new column holds a value', 'bad'], ['id 8', 'the id of the new column, not 7'], ['gone', 'the old values of the dropped column']]);
          out += callout('tip', st.ch === 'add column'
            ? 'The old files have no value for the new column, so the reader returns null for every old row. Nothing was rewritten.'
            : st.ch === 'rename' ? 'The schema now says that id **6** is `' + IE.rename.schema_name + '`. The file of day 1 still calls id 6 `' + IE.rename.old_file_name + '`, and a file written later calls it `' + IE.append.new_file_name + '`. The reader finds the values by the id, so no file is rewritten.'
              : 'A new column gets a new id. The old files hold the old column under id 7, and the reader ignores it for the new column. The values do not come back, and that is the point: a name does not bring back old data by accident.');
        } else {
          if (st.ch === 'add column') {
            out += big([['version ' + DE.merge_schema.version, 'the commit: ' + DE.merge_schema.actions, 'long'], [n(DE.merge_schema.nulls), 'rows where the new column is null'], [n(DE.merge_schema.filled), 'rows where it holds a value']]);
            out += callout('tip', 'With `schema_mode="merge"` the writer adds a `metaData` action with the new schema and an `add` action for the new file. The **3** old files stay live and are not touched.');
          } else {
            out += callout('warn', '**Not recorded.** delta-rs 1.7 has no call that renames or drops a column. A Delta table does both with **column mapping**, a table property that stores each column under a physical name (documentation). It did not run here.');
          }
        }
        out += note(st.fmt === 'iceberg' ? 'These are the results of `iceberg_evolve.py`.' : 'These are the results of `delta_evolve.py`.');
        if (st.ch === 'rename' && st.fmt === 'iceberg') out += callout('warn', 'Compare a plain folder, from `plain_folder.py` (another recording): the same kind of rename gave **' + n(PL.rename_sum) + '** with `union_by_name` where the real total was **' + n(PL.rename_real) + '**, with no error.');
        box.innerHTML = out + '</div>';
        A.bindWidget = function (act, el) {
          var v = el.getAttribute('data-v');
          if (act === 'ev-fmt') st.fmt = v;
          if (act === 'ev-ch') st.ch = v;
          A.render(true);
        };
      }
    };
  })();

  /* ====================== 6. The life of a table with many small writes ====================== */
  W.healthlab = (function () {
    var IH = G.counts('ice_health'), DH = G.counts('delta_health');
    function files(o) { return o['data files']; }
    var STAGES = {
      iceberg: [
        ['stream', '60 small appends'], ['rewrite', 'After the rewrite'], ['expire', 'After expiring snapshots'], ['cleanup', 'After deleting orphans']
      ],
      delta: [
        ['stream', '60 small appends'], ['compact', 'After OPTIMIZE'], ['vacuum', 'After VACUUM']
      ]
    };
    function stage(fmt, k) {
      if (fmt === 'iceberg') {
        if (k === 'stream') return { listed: IH.stream.files, disk: files(IH.stream.disk), history: IH.stream.snapshots + ' snapshots', opens: IH.stream.opens + ' of ' + IH.stream.files, travel: 'works', detail: 'Every append added one file, one manifest and one manifest list. A file holds ' + IH.stream.rows_per_file + ' rows. Together the files hold ' + n(IH.stream.bytes) + ' bytes.' };
        if (k === 'rewrite') return { listed: IH.rewrite.files, disk: files(IH.rewrite.disk), history: IH.rewrite.snapshots + ' snapshots', opens: IH.rewrite.opens + ' of ' + IH.rewrite.files, travel: 'works', detail: 'The rewrite made two snapshots in one commit: ' + IH.rewrite.last_two.join(' and ') + '. The ' + IH.stream.files + ' small files are still on disk, because old snapshots list them. A read of the snapshot before the rewrite still found ' + IH.rewrite.time_travel + ' rows.' };
        if (k === 'expire') return { listed: IH.rewrite.files, disk: files(IH.expire.disk), history: IH.expire.left + ' snapshot', opens: IH.expire.opens + ' of ' + IH.expire.of, travel: 'fails', detail: 'Expiring made one snapshot the only one. It deleted no file: ' + IH.expire.unlisted + ' files on disk are listed by no snapshot, ' + IH.expire.unlisted_data + ' of them data files.' };
        return { listed: IH.rewrite.files, disk: files(IH.cleanup.disk), history: IH.expire.left + ' snapshot', opens: IH.cleanup.opens + ' of ' + IH.cleanup.of, travel: 'fails', detail: 'A walk over the folder deleted every file that no snapshot lists: ' + IH.cleanup.disk['data files'] + ' data files, ' + IH.cleanup.disk.manifests + ' manifest and ' + IH.cleanup.disk['manifest lists'] + ' manifest list remain. The ' + IH.cleanup.disk['metadata files'] + ' older metadata files stay.' };
      }
      if (k === 'stream') return { listed: DH.stream.files, disk: files(DH.stream.disk), history: DH.stream.versions + ' versions', opens: DH.stream.opens + ' of ' + DH.stream.files, travel: 'works', detail: 'Every append added one data file and one log file. A file holds ' + DH.stream.rows_per_file + ' rows. Together the files hold ' + n(DH.stream.bytes) + ' bytes.' };
      if (k === 'compact') return { listed: DH.compact.live, disk: files(DH.compact.disk), history: (DH.compact.version + 1) + ' versions', opens: DH.compact.opens + ' of ' + DH.compact.live, travel: 'works', detail: 'OPTIMIZE removed ' + DH.compact.removed + ' files and added ' + DH.compact.added + ' in version ' + DH.compact.version + '. The old files stay on disk until a vacuum. A read of version ' + DH.compact.time_travel_version + ' still found ' + DH.compact.time_travel + ' rows.' };
      return { listed: DH.compact.live, disk: files(DH.vacuum.disk), history: DH.vacuum.disk['log files'] + ' versions', opens: DH.vacuum.opens + ' of ' + DH.compact.live, travel: 'fails', detail: 'VACUUM deleted ' + DH.vacuum.deleted + ' files. The log keeps its commits and gains ' + DH.vacuum.commits.join(' and ') + '. Time travel to version ' + DH.vacuum.time_travel_version + ' fails with ' + DH.vacuum.time_travel_error + '.' };
    }
    return {
      steps: function () { return 1; },
      hint: 'Pick a format, then walk through the stages.',
      say: function () { return 'A table that gets one tiny write at a time grows files and versions. Walk through the stages and watch three numbers: the files that the table lists, the files on disk, and the files that one day query opens.'; },
      mood: function () { return 'think'; },
      render: function (box, s, i, A) {
        var st = A.local.hl || (A.local.hl = { fmt: 'iceberg', k: 'stream' });
        if (!STAGES[st.fmt].some(function (x) { return x[0] === st.k; })) st.k = 'stream';
        var d = stage(st.fmt, st.k);
        var out = '<div class="lab">' + row('Format', chips(['iceberg', 'delta'], st.fmt, 'hl-fmt', function (x) { return x === 'iceberg' ? 'Iceberg (PyIceberg)' : 'Delta Lake (delta-rs)'; }));
        out += row('Stage', chips(STAGES[st.fmt].map(function (x) { return x[0]; }), st.k, 'hl-k', function (k) { return STAGES[st.fmt].filter(function (x) { return x[0] === k; })[0][1]; }));
        out += big([[String(d.listed), 'data files that the table lists'], [String(d.disk), 'data files on disk', d.disk > d.listed ? 'warn' : 'good'], [d.opens, 'files that a one day query opens', d.listed > 10 ? 'bad' : 'good'], [d.history, 'in the history', 'mid'], [d.travel, 'time travel to an old version', d.travel === 'works' ? '' : 'warn']]);
        out += callout('tip', d.detail);
        out += note('The counts are what `' + (st.fmt === 'iceberg' ? 'iceberg_health.py' : 'delta_health.py') + '` printed after each stage, and the programs counted the files on disk with plain Python. A read of an old version found all the rows after the ' + (st.fmt === 'iceberg' ? 'rewrite' : 'compaction') + ', and failed after the ' + (st.fmt === 'iceberg' ? 'expiry' : 'vacuum') + '.', 'At the first stage nothing had been removed, so the card says that it works with no read to show for it.', st.fmt === 'iceberg' ? ' PyIceberg 0.12 has no call that rewrites small files into big ones. The program read the table and wrote it back with `overwrite`. Spark has a procedure for this, `rewrite_data_files` (documentation).' : '');
        box.innerHTML = out + '</div>';
        A.bindWidget = function (act, el) {
          var v = el.getAttribute('data-v');
          if (act === 'hl-fmt') st.fmt = v;
          if (act === 'hl-k') st.k = v;
          A.render(true);
        };
      }
    };
  })();

  /* ====================== 7. Is the customer really gone? ====================== */
  W.eraselab = (function () {
    var IH = G.counts('ice_health').erase, DH = G.counts('delta_health').erase;
    var STAGES = [['before', 'Before the delete'], ['delete', 'After the delete'], ['clean', 'After the cleanup']];
    function view(fmt, k) {
      var E = fmt === 'iceberg' ? IH : DH;
      var had = E.had, files = fmt === 'iceberg' ? E.files_deleted : E.files_removed;
      if (k === 'before') return [['The table', had + ' orders', true], ['Time travel to before the delete', 'same table', true], ['A plain read of the Parquet files', had + ' orders', true]];
      if (k === 'delete') return [['The table', '0 orders', false], ['Time travel to before the delete', fmt === 'iceberg' ? E.time_travel + ' orders' : E.time_travel + ' rows, the table before the delete', true], ['A plain read of the Parquet files', E.disk_rows + ' orders in ' + E.disk_files + ' files', true]];
      return [['The table', '0 orders', false], ['Time travel to before the delete', 'fails (' + E.after_error + ')', false], ['A plain read of the Parquet files', (fmt === 'iceberg' ? E.after_cleanup_rows : E.after_vacuum_rows) + ' orders', false]];
    }
    return {
      steps: function () { return 1; },
      hint: 'Walk through the three stages of a delete request.',
      say: function () { return 'A customer asks to be forgotten. Customer 7 has orders on every day. Walk through the stages, and read who can still see the orders of customer 7.'; },
      mood: function () { return 'think'; },
      render: function (box, s, i, A) {
        var st = A.local.er || (A.local.er = { fmt: 'iceberg', k: 'before' });
        var E = st.fmt === 'iceberg' ? IH : DH;
        var out = '<div class="lab">' + row('Format', chips(['iceberg', 'delta'], st.fmt, 'er-fmt', function (x) { return x === 'iceberg' ? 'Iceberg (PyIceberg)' : 'Delta Lake (delta-rs)'; }));
        out += row('Stage', chips(STAGES.map(function (x) { return x[0]; }), st.k, 'er-k', function (k) { return STAGES.filter(function (x) { return x[0] === k; })[0][1]; }));
        out += '<div class="seen">' + view(st.fmt, st.k).map(function (v) { return '<div class="' + (v[2] ? 'yes' : 'no') + '">' + esc(v[0]) + '<b>' + esc(v[1]) + '</b></div>'; }).join('') + '</div>';
        out += callout(st.k === 'clean' ? 'tip' : 'warn',
          st.k === 'before' ? 'Customer 7 has **' + E.had + '** orders, spread over **3** data files, one for each day of the table of **300** rows.' :
            st.k === 'delete' ? 'The delete rewrote **' + (st.fmt === 'iceberg' ? E.files_deleted : E.files_removed) + '** files and the table reads **' + E.rows_after + '** rows. The orders are gone from the table and still in the old files, so **time travel** and a **plain read** find all **' + E.had + '** of them.' :
              'Only after the old versions were expired and the files deleted (' + (st.fmt === 'iceberg' ? '`expire_snapshots` and a walk over the folder' : '`VACUUM` with a retention of 0 hours') + ') does a plain read find **0**. The table still reads **' + E.rows_after + '** rows. The way back is gone, on purpose.');
        out += note('The counts are what `' + (st.fmt === 'iceberg' ? 'iceberg_health.py' : 'delta_health.py') + '` printed. The plain read opened the Parquet files with DuckDB and ignored the table metadata.', '', ' Whether a delete request is finished when the table stops showing the customer is a legal question. Ask your privacy team.');
        box.innerHTML = out + '</div>';
        A.bindWidget = function (act, el) {
          var v = el.getAttribute('data-v');
          if (act === 'er-fmt') st.fmt = v;
          if (act === 'er-k') st.k = v;
          A.render(true);
        };
      }
    };
  })();

  /* ====================== 8. Two writers ====================== */
  W.racelab = (function () {
    var IR = G.counts('ice_race'), DR = G.counts('delta_race');
    var SC = [
      ['append', 'Two appends'],
      ['other', 'Two deletes, in different files'],
      ['same', 'Two deletes, in the same file'],
      ['da', 'A delete and an append'],
      ['upd', 'Two updates of the same rows'],
      ['schema', 'Two schema changes'],
      ['stale', 'The second writer tries again with no reload']
    ];
    var NEVER = {};
    G.table('delta_race.files').rows.forEach(function (r) { NEVER[r[0]] = r[3]; });
    function files(k) { return k === 0 ? 'none' : plural(k, 'data file', 'data files'); }
    function result(fmt, k) {
      if (fmt === 'iceberg') {
        if (k === 'append') return { ok: true, head: 'accepted after ' + plural(IR.appends.retried, 'retry', 'retries'), rows: IR.appends.rows, unlisted: IR.appends.unlisted, msg: IR.appends.message, detail: 'The second writer was refused ' + plural(IR.appends.refused, 'time', 'times') + ' because the table had moved on. PyIceberg read the new state, saw that an append cannot clash with an append, and committed again.' };
        if (k === 'other') return { ok: true, head: 'accepted after 1 retry', rows: IR.deletes_other.rows, unlisted: IR.deletes_other.unlisted, msg: IR.deletes_other.message, detail: 'Orders 5 and 75 live in different files. The first try was refused because the table had moved on. After the re-read, no file that the second delete touched had changed, so the second try was accepted.' };
        if (k === 'same') return { ok: false, head: 'failed after 1 retry', rows: IR.deletes_same.rows, unlisted: IR.deletes_same.unlisted, msg: IR.deletes_same.error, detail: 'Orders 6 and 7 live in the same file, and the first delete had rewritten it. The retry found a new file that matches the filter of the second delete, and PyIceberg stopped. The file that the second writer had written stays on disk, and no snapshot lists it.' };
        if (k === 'schema') return { ok: false, head: 'failed', rows: null, unlisted: 'not counted', msg: IR.schema.error, detail: 'Both writers started from schema 0. The first made schema 1. The second asked the catalog to confirm that the schema is still 0, and the catalog refused. After a reload the same change works: the columns are ' + IR.schema.columns + '.' };
        if (k === 'stale') return { ok: false, head: 'failed ' + IR.schema.same_object_failed + ' more times', rows: null, unlisted: 'not counted', msg: IR.schema.error, detail: 'The schema change of the second writer failed, and so did ' + IR.schema.same_object_failed + ' more tries on the same table object, with the same message. The object still believed that the schema id was ' + IR.schema.object_schema_id + ', and the catalog said ' + IR.schema.catalog_schema_id + '. A reload made the same change work.' };
        return null;
      }
      if (k === 'append') return { ok: true, head: 'accepted', rows: DR.appends.rows, unlisted: 'none', msg: 'the log: ' + DR.appends.log, detail: 'Both writers loaded version ' + DR.appends.loaded + ' and appended 50 orders. A blind append cannot clash with another append, so the second commit took the next version number.' };
      if (k === 'other') return { ok: true, head: 'accepted', rows: DR.deletes_other.rows, unlisted: files(NEVER['deletes in different files']), msg: '', detail: 'Orders 5 and 75 live in different files, and the commit of the second writer touched no file that the first one had changed.' };
      if (k === 'same') return { ok: false, head: 'failed', rows: DR.deletes_same.rows, unlisted: files(NEVER['deletes in the same file']), msg: DR.deletes_same.error, detail: 'Orders 6 and 7 live in the same file. The first delete removed it and added a new one, so the second writer was working from a file that is no longer in the table. The file that the second writer wrote stays on disk.' };
      if (k === 'da') return { ok: true, head: 'accepted', rows: null, unlisted: 'not counted', msg: '', detail: 'The delete and the append did not clash. The append added files that the delete had never looked at.' };
      if (k === 'upd') return { ok: false, head: 'failed, then worked after a reload', rows: null, unlisted: files(NEVER['updates']), msg: DR.updates.error, detail: 'Two updates of rows in the same file. After a reload the update worked, and the log shows ' + DR.retry.log + '.' };
      if (k === 'stale') return { ok: false, head: 'failed ' + DR.stale.failed + ' of ' + DR.stale.tries + ' tries', rows: null, unlisted: files(DR.stale.left) + ' more', msg: DR.updates.error, detail: 'The table object of the second writer was at version ' + DR.stale.object_version + ' and the log was at version ' + DR.stale.log_version + '. All ' + DR.stale.tries + ' tries on that object failed with the same message, and each one wrote its file again and left it on disk. After a reload the update worked, as version ' + DR.stale.after_reload + '.' };
      return null;
    }
    return {
      steps: function () { return 1; },
      hint: 'Pick two writers and a format. Read what the second writer got.',
      say: function () { return 'Two writers read the same version of a table and both want to commit. Pick a pair of operations and read what the second writer got, and what the loser leaves on disk.'; },
      mood: function () { return 'think'; },
      render: function (box, s, i, A) {
        var st = A.local.rc || (A.local.rc = { fmt: 'iceberg', k: 'same' });
        var r = result(st.fmt, st.k);
        var out = '<div class="lab">' + row('Format', chips(['iceberg', 'delta'], st.fmt, 'rc-fmt', function (x) { return x === 'iceberg' ? 'Iceberg (PyIceberg)' : 'Delta Lake (delta-rs)'; }));
        out += row('The two writers', chips(SC.map(function (x) { return x[0]; }), st.k, 'rc-k', function (k) { return SC.filter(function (x) { return x[0] === k; })[0][1]; }));
        if (!r) {
          out += callout('warn', '**Not recorded** for ' + (st.fmt === 'iceberg' ? 'Iceberg' : 'Delta Lake') + '. ' + (st.fmt === 'iceberg' ? 'The Iceberg program ran appends, deletes and schema changes. A delete with an append, and two updates, were not part of it.' : 'The Delta program ran appends, deletes, a delete with an append and updates. A schema change from two writers was not part of it.'));
        } else {
          out += big([[r.head, 'the second writer', r.ok ? 'good' : 'bad']].concat(r.rows == null ? [] : [[n(r.rows), 'rows in the table afterwards']]).concat([[String(r.unlisted), 'left on disk and listed by no commit', r.unlisted === 'none' || r.unlisted === 'not counted' ? '' : 'warn']]));
          if (r.msg) out += pre(r.msg);
          out += callout(r.ok ? 'tip' : 'warn', r.detail);
        }
        out += note('The results are what `' + (st.fmt === 'iceberg' ? 'iceberg_race.py' : 'delta_race.py') + '` printed. Two writers were two table handles in one Python process, one after the other, and the second was prepared before the first committed.', '', ' Real writers are separate processes or machines, and on an object store the commit uses the store or a catalog to make the swap atomic. That did not run here.');
        box.innerHTML = out + '</div>';
        A.bindWidget = function (act, el) {
          var v = el.getAttribute('data-v');
          if (act === 'rc-fmt') st.fmt = v;
          if (act === 'rc-k') st.k = v;
          A.render(true);
        };
      }
    };
  })();
})();
