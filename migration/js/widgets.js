/* Data migration course labs. Each one registers LAB.W.<kind> with steps, say, render.
   What a lab shows as a result comes from js/real.js: what DuckDB and Python printed when the programs of the course ran on the BrewDesk extract.
   Text in notes and callouts goes through the formatter: use `code` and **bold**, never HTML tags. AWS DMS, Datastream, Fivetran, Debezium and a real legacy database did not run. */
(function () {
  var LAB = (window.LAB = window.LAB || {});
  var W = (LAB.W = LAB.W || {});
  var esc = LAB.esc, md = LAB.md, G = LAB.get;

  function chips(list, cur, act, fmt) {
    return '<div class="sel-chips">' + list.map(function (k) { return '<button type="button" class="sel-chip' + (String(k) === String(cur) ? ' on' : '') + '" data-act="' + act + '" data-v="' + esc(String(k)) + '">' + esc(fmt ? fmt(k) : String(k)) + '</button>'; }).join('') + '</div>';
  }
  function row(label, inner) { return '<div class="lab-row"><span class="lab-l">' + esc(label) + '</span>' + inner + '</div>'; }
  function table(cols, rows, rowCls, numFrom) {
    return '<div class="tbl-wrap"><table class="tbl"><thead><tr>' + cols.map(function (c, ci) { return '<th' + (numFrom != null && ci >= numFrom ? ' class="rnum"' : '') + '>' + esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      rows.map(function (r, ri) { return '<tr class="' + (rowCls ? rowCls(r, ri) || '' : '') + '">' + r.map(function (c, ci) { return '<td' + (numFrom != null && ci >= numFrom ? ' class="rnum"' : '') + '>' + esc(String(c)) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
  }
  function big(items) { return '<div class="lab-out">' + items.map(function (x) { return '<div class="big' + (String(x[0]).length > 12 ? ' long' : '') + (x[2] ? ' ' + x[2] : '') + '"><b>' + esc(String(x[0])) + '</b><span>' + esc(x[1]) + '</span></div>'; }).join('') + '</div>'; }
  function callout(kind, text) { return '<div class="callout ' + kind + '">' + md(text) + '</div>'; }
  function note(recorded, computed) {
    return '<p class="lab-note"><span class="pill real">Recorded</span>' + md(recorded) + (computed ? ' <span class="pill">Computed</span>' + md(computed) : '') + '</p>';
  }
  function bar(label, v, max, text, cls) {
    var pc = max > 0 ? Math.max(1, Math.min(100, v / max * 100)) : 0;
    if (v === 0) pc = 0;
    return '<div class="lane"><span class="lane-n">' + esc(label) + '</span><div class="lane-track"><i class="' + (cls || '') + '" style="width:' + pc + '%"></i></div><span class="lane-v">' + esc(text) + '</span></div>';
  }
  var n = G.n, m = G.money;

  /* ====================== 1. What the text of the extract means ====================== */
  W.readlab = (function () {
    function cases() {
      var T = G.counts('traps'), ig = T.ignore_errors['orders.dat'], HR = G.table('traps.hour').rows, TG = G.counts('target'), RH = G.row('reconcile.hashes', 'orders');
      var late = /Line: (\d+)/.exec(T.default_error['orders.dat']);
      var rows = T.day_le_12.of;
      G.expect(late && /Invalid unicode/.test(T.default_error['orders.dat']), 'read_csv with its defaults stops on a byte that is not UTF-8');
      G.expect(ig.on_file === rows && ig.table === 2510 && ig.gone === ig.on_file - ig.table && T.latin1['orders.dat'] === rows, 'ignore_errors keeps 2,510 of the 3,011 orders, and latin-1 reads all of them');
      G.expect(T.try_strptime_null === 1820 && T.day_le_12.n === rows - T.try_strptime_null && T.day_le_12.swapped === 1092, 'with the month first, 1,820 times become NULL, and 1,092 of the 1,191 that read are another date');
      G.expect(RH.rows === TG.orders && RH.missing === 0 && RH.changed === 0 && RH.extra === 0, 'the independent reader agrees with the load on every order');
      G.expect(T.decimal.nulls === 409 && T.decimal.with_separator === 409 && T.decimal.wrong === rows && T.decimal.example_reads === '1.47' && T.decimal.cents_reads === '1250.00', 'the decimal comma: 409 NULL, or 3,011 wrong');
      G.expect(T.padding.raw === 0 && T.padding.trimmed === 915, 'a padded store code finds 0 orders until it is trimmed, and then 915');
      G.expect(T.key_text.text === 2962 && T.key_text.numbers === 3002 && T.key_text.rows === rows, 'a customer number as text finds 2,962 orders, and as a number 3,002');
      G.expect(T.empty.count_email === 269 && T.empty.true === 257 && T.empty.blank === 31 && T.empty.na === 12 && T.empty.count_email - T.empty.na === T.empty.true, 'count(EMAIL) says 269 where 257 customers have an address');
      var SUM = G.where('reconcile.totals', 'what', ['sum of total']).rows[0];
      G.expect(SUM[0] === 'orders' && SUM[2] === SUM[3] && SUM[4] === 'same', 'the sum of the loaded totals is the same in the files and in the table');
      var duck = HR.filter(function (r) { return r[2] === r[4]; }).length, py = HR.filter(function (r) { return r[3] === r[4]; }).length;
      var mapped = HR.filter(function (r) { return TG.hour.some(function (h) { return h[0] === r[0] && h[1] === r[4]; }); }).length;
      G.expect(HR.length === 6 && duck === 3 && py === 3 && mapped === 6 && T.hour.duckdb_wrong === 3 && T.hour.python_wrong === 3, 'six orders in the repeated hour: DuckDB gets three, Python gets the other three, and the mapping gets all six');
      return [
        { k: 'encoding', name: 'text encoding', ways: [
          { name: 'read_csv with its defaults', v: 'stops', big: [['line ' + late[1], 'where orders.dat stops']],
            why: 'DuckDB expects UTF-8. BrewDesk wrote ISO-8859-1, so the first byte above 127 (the "ö" in a name, the "ü" in a note) is not valid UTF-8, and the read **stops**: `' + T.default_error['orders.dat'] + '`. This is the good kind of failure. Nobody has to guess.' },
          { name: 'read_csv with ignore_errors', v: 'silent', big: [[n(ig.table) + ' of ' + n(ig.on_file), 'rows in the table, rows in the file', 'bad'], [n(ig.on_file), 'count(*) on the file says'], [n(ig.gone), 'orders gone, and nothing said so', 'bad']],
            why: 'The option keeps the load alive by skipping every row that does not decode. `count(*)` on the file still says **' + n(ig.on_file) + '**, because it never decodes the text, and the table made from the file holds **' + n(ig.table) + '**. **' + n(ig.gone) + '** orders are gone and no line says so. This is why the control file and the ledger exist.' },
          { name: 'read_csv with encoding latin-1', v: 'right', big: [[n(T.latin1['orders.dat']), 'rows read, as many as the control file says', 'good']],
            why: 'Say what BrewDesk wrote. The control file names the encoding (**ISO-8859-1**), the mapping repeats it, and all **' + n(T.latin1['orders.dat']) + '** rows read.' }
        ] },
        { k: 'dates', name: 'day and month', ways: [
          { name: 'strptime, month first', v: 'stops', big: [['13.09.2025', 'the first value that cannot be a month']],
            why: 'Day 13 is not a month, so `strptime` raises: `' + T.strptime_error + '`. The error is loud. What is quiet is the other half: `' + T.strptime_silent.text + '` reads as **' + T.strptime_silent.reads + '**, 9 January instead of 1 September, and nothing says so. A file with no day above 12 would load without a sound.' },
          { name: 'try_strptime, month first', v: 'silent', big: [[n(T.try_strptime_null) + ' of ' + n(rows), 'times that became NULL', 'bad'], [n(T.day_le_12.swapped), 'times that read as another date', 'bad'], [n(T.day_le_12.n - T.day_le_12.swapped), 'times that read right by luck (day = month)']],
            why: '`try_strptime` turns every failure into NULL. **' + n(T.try_strptime_null) + '** of **' + n(rows) + '** times became NULL. Of the **' + n(T.day_le_12.n) + '** that read, **' + n(T.day_le_12.swapped) + '** are another date, and only **' + (T.day_le_12.n - T.day_le_12.swapped) + '** are right, because the day equals the month. A count of NULLs shows the first problem. Nothing shows the second.' },
          { name: 'day first, in Europe/Berlin', v: 'right', big: [[n(rows), 'times read'], [RH.changed + ' of ' + n(RH.rows), 'loaded orders that differ from the independent reader', 'good']],
            why: 'The mapping says day first and names the timezone, **Europe/Berlin**, because BrewDesk wrote local time with no offset. The reader in `reconcile.py` parsed the files its own way and agrees on all **' + n(RH.rows) + '** loaded orders (`changed ' + RH.changed + '`).' }
        ] },
        { k: 'money', name: 'decimal comma', ways: [
          { name: 'replace the comma with a dot', v: 'silent', big: [[n(T.decimal.nulls), 'totals that became NULL', 'bad'], ['1.468,90', 'is an example: it becomes 1.468.90']],
            why: 'It works for `135,30`. A total with a thousands separator, `' + T.decimal.example + '`, becomes `1.468.90`, which is not a number, and `TRY_CAST` makes it NULL. **' + n(T.decimal.nulls) + '** of **' + n(rows) + '** totals. A plain `CAST` would stop. `TRY_CAST` hides it.' },
          { name: 'remove the comma', v: 'silent', big: [[n(T.decimal.wrong), 'totals that read wrong', 'bad'], [T.decimal.example_reads, T.decimal.example + ' reads as', 'bad'], [T.decimal.cents_reads, '12,50 reads as', 'bad']],
            why: 'Removing the comma reads `12,50` as **' + T.decimal.cents_reads + '** and `' + T.decimal.example + '` as **' + T.decimal.example_reads + '**, and every one of the **' + n(rows) + '** totals is off. Nothing fails, because every result is a valid number.' },
          { name: 'drop the dot, then the comma becomes a dot', v: 'right', big: [[n(rows), 'totals read'], [m(SUM[2]), 'sum of the loaded totals, files and table', 'good']],
            why: 'One expression, `replace(replace(TOTAL, \'.\', \'\'), \',\', \'.\')`, for every money column: totals, credit limits and prices. The sum of the **' + n(RH.rows) + '** loaded totals is **' + m(SUM[2]) + '** in the files and in the table.' }
        ] },
        { k: 'pad', name: 'padded text', ways: [
          { name: "STORE = 'WEB'", v: 'silent', big: [[n(T.padding.raw), 'orders found', 'bad']],
            why: 'BrewDesk pads text to a fixed width, so the value is `WEB ` with a trailing blank. The comparison finds **' + T.padding.raw + '** orders, with no error, and a report by channel comes back empty.' },
          { name: "trim(STORE) = 'WEB'", v: 'right', big: [[n(T.padding.trimmed), 'WEB orders found', 'good']],
            why: '`trim` first, in the mapping, so that the warehouse holds `WEB`. The same filter now finds **' + n(T.padding.trimmed) + '** orders.' }
        ] },
        { k: 'key', name: 'a key as text', ways: [
          { name: 'join on the text', v: 'silent', big: [[n(T.key_text.text), 'orders that find a customer', 'bad'], [n(T.key_text.numbers - T.key_text.text), 'orders lost without a word', 'bad']],
            why: 'customers.dat pads the number with zeros, `000149`. **' + (T.key_text.numbers - T.key_text.text) + '** order rows write it without them, `149`. As text the two differ, and an inner join drops those orders without a word: **' + n(T.key_text.text) + '** orders find a customer instead of **' + n(T.key_text.numbers) + '**.' },
          { name: 'cast both sides to a number', v: 'right', big: [[n(T.key_text.numbers), 'orders that find a customer', 'good'], [n(T.key_text.rows - T.key_text.numbers), 'orders with a customer that does not exist']],
            why: '`TRY_CAST(CUST_NO AS INTEGER)` on both sides. **' + n(T.key_text.numbers) + '** of **' + n(T.key_text.rows) + '** order rows find a customer. The other **' + (T.key_text.rows - T.key_text.numbers) + '** point to a customer that does not exist, and the ledger lists them as **unknown customer**.' }
        ] },
        { k: 'empty', name: 'empty email', ways: [
          { name: 'read_csv defaults, then count(EMAIL)', v: 'silent', big: [[n(T.empty.count_email), 'customers with an email, says the count', 'bad'], [n(T.empty.true), 'customers who really have one', 'good']],
            why: 'DuckDB turns an empty field into NULL, so the **' + T.empty.blank + '** blank emails are not counted. The text `N/A` is not empty, so the **' + T.empty.na + '** customers with it **are** counted. `count(EMAIL)` says **' + T.empty.count_email + '**, and **' + T.empty.true + '** customers have an address.' },
          { name: "mapping rule: '' and N/A mean no email", v: 'right', big: [[n(T.empty.true), 'customers with an email, in the files and in the table', 'good']],
            why: 'The landing step reads every field as text and keeps the empty ones. A rule in the mapping decides what means "no email": the empty text and `N/A`. The files say **' + T.empty.true + '** and the table says **' + T.empty.true + '**.' }
        ] },
        { k: 'hour', name: 'the repeated hour', ways: [
          { name: 'DuckDB AT TIME ZONE', v: 'silent', big: [[duck + ' of ' + HR.length, 'orders at the right instant', 'bad'], [T.two_libraries.duckdb, 'what 02:30:00 becomes (UTC)']],
            why: 'The local time `02:30:00` on 26 October 2025 happened twice, once in summer time and once in winter time. DuckDB takes the second one: `' + T.two_libraries.duckdb + '` UTC. That is right for the **' + duck + '** orders written after the clocks went back, and one hour late for the other **' + (HR.length - duck) + '**.' },
          { name: 'Python zoneinfo, fold=0', v: 'silent', big: [[py + ' of ' + HR.length, 'orders at the right instant', 'bad'], [T.two_libraries.fold0, 'what 02:30:00 becomes (UTC)']],
            why: 'With `fold=0` Python takes the first one: `' + T.two_libraries.fold0 + '` UTC. That is right for the **' + py + '** orders written before the clocks went back, and one hour early for the other **' + (HR.length - py) + '**. Each library gets **3** of **6** wrong, and they are not the same three.' },
          { name: 'the mapping: the order number says which pass', v: 'right', big: [[mapped + ' of ' + HR.length, 'orders at the right instant', 'good']],
            why: 'Order numbers only go up. Inside the repeated hour, the orders **before** the clock goes backwards are in summer time (UTC+2), and the orders **after** it are in winter time (UTC+1). All **' + mapped + '** orders match the instant that BrewDesk wrote.' }
        ] }
      ];
    }
    var LABEL = { stops: 'stops with an error', silent: 'keeps going, and is wrong', right: 'reads it right' };
    return {
      steps: function () { return 1; },
      hint: 'Pick something in the file, then pick how you read it.',
      say: function () { return 'BrewDesk wrote text, and every reader of text has to decide what it means. Pick something in the file, then pick how you read it. Some readings stop with an error. Others keep going and hand you the wrong number.'; },
      mood: function () { return 'think'; },
      render: function (box, s, i, A) {
        var C = cases();
        var st = A.local.rl || (A.local.rl = { k: 'encoding', w: 0 });
        var c = C.filter(function (x) { return x.k === st.k; })[0] || C[0];
        if (st.w >= c.ways.length) st.w = 0;
        var w = c.ways[st.w];
        var out = '<div class="lab">' + row('Look at', chips(C.map(function (x) { return x.k; }), c.k, 'rl-k', function (k) { return C.filter(function (x) { return x.k === k; })[0].name; }));
        out += row('Read it with', chips(c.ways.map(function (x, k) { return k; }), st.w, 'rl-w', function (k) { return c.ways[k].name; }));
        out += big([[LABEL[w.v], 'what happens', w.v === 'right' ? 'good' : w.v === 'silent' ? 'bad' : '']].concat(w.big));
        out += callout(w.v === 'right' ? 'good' : w.v === 'silent' ? 'bad' : 'warn', w.why);
        out += note(' Real output of `traps.py` on DuckDB ' + G.meta('duckdb') + ' and Python ' + G.meta('python') + ', on the BrewDesk extract. Every number was counted from the files.');
        box.innerHTML = out + '</div>';
        A.bindWidget = function (act, el) {
          if (act === 'rl-k') { st.k = el.getAttribute('data-v'); st.w = 0; }
          if (act === 'rl-w') st.w = +el.getAttribute('data-v');
          A.render(true);
        };
      }
    };
  })();

  /* ====================== 2. Where every row went ====================== */
  W.ledgerlab = (function () {
    var TABLES = [['customers', 'customers'], ['orders', 'orders'], ['order_lines', 'order lines']];
    function left(t, reason) { var r = G.table('load.left_out').rows.filter(function (x) { return x[0] === t && x[1] === reason; })[0]; if (!r) throw new Error('load.left_out has no row ' + t + ' / ' + reason); return r[2]; }
    return {
      steps: function () { return 1; },
      hint: 'Pick a table and a batch, and follow the rows.',
      say: function () { return 'Every row that BrewDesk sent ends in one place of the ledger. Pick a table and a batch, and follow the rows: loaded, an older copy of the same key, left behind by a decision, or rejected with a reason.'; },
      mood: function () { return 'think'; },
      render: function (box, s, i, A) {
        var L = G.counts('load'), B = G.table('load.batches');
        var st = A.local.lg || (A.local.lg = { t: 'orders', b: 'all' });
        var T = L[st.t], br = B.rows.filter(function (r) { return r[1] === st.t; });
        var bl = ['all'].concat(br.map(function (r) { return String(r[0]); }));
        if (bl.indexOf(st.b) < 0) st.b = 'all';
        var r = st.b === 'all' ? { read: T.read, loaded: T.loaded, duplicate: T.duplicate, filtered: T.filtered, rejected: T.rejected } : (function () { var x = br.filter(function (y) { return String(y[0]) === st.b; })[0]; return { read: x[2], loaded: x[3], duplicate: x[4], filtered: x[5], rejected: x[6] }; })();
        G.expect(r.read === r.loaded + r.duplicate + r.filtered + r.rejected, 'every row that was read is loaded, a duplicate, filtered or rejected');
        var out = '<div class="lab">' + row('Table', chips(TABLES.map(function (x) { return x[0]; }), st.t, 'lg-t', function (k) { return TABLES.filter(function (x) { return x[0] === k; })[0][1]; }));
        out += row('Batch', chips(bl, st.b, 'lg-b', function (k) { return k === 'all' ? 'all batches' : 'batch ' + k; }));
        out += big([[n(r.read), 'rows read'], [n(r.loaded), 'loaded', 'good'], [n(r.duplicate), 'an older copy of the same key'], [n(r.filtered), 'left behind by a decision'], [n(r.rejected), 'rejected, with a reason', r.rejected ? 'bad' : '']]);
        out += bar('loaded', r.loaded, r.read, n(r.loaded) + ' of ' + n(r.read), 'good');
        out += bar('older copy', r.duplicate, r.read, n(r.duplicate) + ' of ' + n(r.read), '');
        out += bar('left behind', r.filtered, r.read, n(r.filtered) + ' of ' + n(r.read), '');
        out += bar('rejected', r.rejected, r.read, n(r.rejected) + ' of ' + n(r.read), 'bad');
        var why;
        if (st.b !== 'all') {
          var lo = 100001 + (+st.b - 1) * 500;
          why = st.t === 'customers' ? 'Batch 0 holds the **' + n(r.read) + '** customers, which load first, because an order needs its customer.' : 'Batch **' + st.b + '** holds the order numbers **' + lo + '** to **' + (lo + 499) + '**' + (st.t === 'orders' ? '' : ' and their lines') + '. **' + n(r.read) + '** rows read, **' + n(r.loaded) + '** loaded, and **' + n(r.read - r.loaded) + '** left out. The numbers add up, so the batch can be loaded, checked and rerun on its own.';
        } else if (st.t === 'customers') {
          why = 'All **' + n(r.read) + '** customers loaded. Nothing was left out, and the ledger still holds a row for each of them.';
        } else if (st.t === 'orders') {
          why = 'Of **' + n(r.read) + '** rows, **' + n(left('orders', 'an older copy of the same key')) + '** are an older copy of an order that BrewDesk wrote twice (the newest `UPD_TS` wins), **' + n(left('orders', 'deleted in BrewDesk')) + '** were deleted in BrewDesk (finance decided that deleted orders stay behind), and **' + n(r.rejected) + '** were rejected: **' + n(left('orders', 'unknown customer')) + '** point to a customer that does not exist and **' + n(left('orders', 'cannot read status')) + '** have a status that is not A, S, O or R. The parts add up to **' + n(r.read) + '**, so the ledger says `accounted for ' + T.accounted + '`.';
        } else {
          why = 'The lines follow their order. **' + n(left('order_lines', 'its order was deleted in BrewDesk')) + '** stay behind with a deleted order, **' + n(left('order_lines', 'its order was rejected')) + '** because their order was rejected, **' + n(left('order_lines', 'no order with this number')) + '** because no order has their number, and **' + n(left('order_lines', 'cannot read qty')) + '** because the quantity is not a number. Together with the **' + n(r.loaded) + '** loaded lines that is **' + n(r.read) + '**.';
        }
        out += callout(r.rejected ? 'warn' : 'good', why);
        if (st.b === 'all' && st.t !== 'customers') {
          var LO = G.table('load.left_out').rows.filter(function (x) { return x[0] === st.t; });
          out += table(['why a row was left out', 'rows'], LO.map(function (x) { return [x[1], n(x[2])]; }), null, 1);
        }
        out += note(' Real output of `migrate.py` on DuckDB ' + G.meta('duckdb') + '. The ledger table holds one row per source row, and the counts on this screen come from it.');
        box.innerHTML = out + '</div>';
        A.bindWidget = function (act, el) {
          if (act === 'lg-t') { st.t = el.getAttribute('data-v'); st.b = 'all'; }
          if (act === 'lg-b') st.b = el.getAttribute('data-v');
          A.render(true);
        };
      }
    };
  })();

  /* ====================== 3. The load stops, and you run it again ====================== */
  W.restartlab = (function () {
    var KINDS = [['append', 'append, no transaction'], ['replace', 'replace, one transaction per batch'], ['resume', 'replace and resume']];
    return {
      steps: function () { return 1; },
      hint: 'Pick how the load was built.',
      say: function () { return 'The connection to the warehouse dropped in batch 4. Pick how the load was built, and read what the tables hold after the failure and after you run it again.'; },
      mood: function () { return 'think'; },
      render: function (box, s, i, A) {
        var T = G.table('restart.states'), K = G.counts('load');
        var st = A.local.rs || (A.local.rs = { k: 'append' });
        var r = G.row('restart.states', st.k);
        var o = { fo: r['orders after the failure'], fl: r['lines after the failure'], ro: r['orders after the rerun'], dro: r['different orders'], rl: r['lines after the rerun'], rc: r['customers'], drc: r['different customers'] };
        G.expect(o.dro === K.orders.loaded && o.drc === K.customers.loaded, 'the distinct orders and customers of every rerun are those of a clean load');
        var clean = o.ro === o.dro && o.rl === K.order_lines.loaded && o.rc === o.drc;
        var b4 = G.table('load.batches').rows.filter(function (x) { return x[0] === 4 && x[1] === 'orders'; })[0][3];
        var out = '<div class="lab">' + row('Load built as', chips(KINDS.map(function (x) { return x[0]; }), st.k, 'rs-k', function (k) { return KINDS.filter(function (x) { return x[0] === k; })[0][1]; }));
        out += big([[n(o.fo) + ' / ' + n(o.fl), 'orders / lines after the failure'], [n(o.ro) + ' / ' + n(o.rl), 'orders / lines after the rerun', clean ? 'good' : 'bad'], [n(o.rc), 'customer rows after the rerun (' + n(o.drc) + ' different)', o.rc === o.drc ? 'good' : 'bad']]);
        out += bar('orders in the table', o.ro, o.ro, n(o.ro) + ' rows', clean ? 'good' : 'bad');
        out += bar('different orders', o.dro, o.ro, n(o.dro) + ' orders', 'good');
        out += bar('lines in the table', o.rl, Math.max(o.rl, K.order_lines.loaded), n(o.rl) + ' rows', clean ? 'good' : 'bad');
        out += bar('lines that belong there', K.order_lines.loaded, Math.max(o.rl, K.order_lines.loaded), n(K.order_lines.loaded) + ' rows', 'good');
        var why;
        if (st.k === 'append') {
          G.expect(/accounted for yes/.test(G.grep(G.text('restart.append.rerun'), /^total \| orders/)) && /nothing was rolled back/.test(G.text('restart.append.fail')), 'the append run says accounted for yes, and nothing was rolled back');
          why = 'Batch 4 wrote its **' + n(b4) + '** orders and the connection dropped before its lines. With no transaction **nothing was rolled back**, so the tables hold a half batch. A rerun that appends writes batches 1 to 3 a **second** time: **' + n(o.ro) + '** order rows for **' + n(o.dro) + '** different orders, **' + n(o.rl) + '** lines where **' + n(K.order_lines.loaded) + '** belong, and **' + n(o.rc) + '** customer rows for **' + n(o.drc) + '** customers. The ledger still says `accounted for yes`, because it holds both runs. A count of rows read and loaded cannot see this. A check on the keys can.';
        } else if (st.k === 'replace') {
          G.expect(/rolled back/.test(G.text('restart.replace.fail')), 'the replace run rolled the failed batch back');
          why = 'Each batch is **one transaction**: delete the order numbers of this batch, insert them again, write the ledger and the log, commit. The failure **rolled batch 4 back**, so after it the tables hold the three finished batches: **' + n(o.fo) + '** orders. The rerun does every batch again and replaces what each one wrote, so the result is the same as a clean load: **' + n(o.ro) + '** orders, **' + n(o.rl) + '** lines, **' + n(o.rc) + '** customers. It costs the three batches that had already worked.';
        } else {
          G.expect(/batch 3 \| skipped, done in an earlier run/.test(G.text('restart.resume.rerun')) && /batch 4 \| orders/.test(G.text('restart.resume.rerun')), 'the resume run skips batches 0 to 3 and runs batch 4');
          why = 'The same transactions, and a **log** of the batches that finished. `--resume` skips batches 0 to 3 (`skipped, done in an earlier run`) and runs batches 4 to 6. The result is the same as a clean load: **' + n(o.ro) + '** orders, **' + n(o.rl) + '** lines, **' + n(o.rc) + '** customers. The log row of a batch is written in the same transaction as its data, so a batch is in both or in neither.';
        }
        out += callout(clean ? 'good' : 'bad', why);
        out += note(' Real output of three runs of `migrate.py --fail-at 4` and a rerun, on DuckDB ' + G.meta('duckdb') + '. Each run started from an empty database.');
        box.innerHTML = out + '</div>';
        A.bindWidget = function (act, el) { if (act === 'rs-k') st.k = el.getAttribute('data-v'); A.render(true); };
      }
    };
  })();

  /* ====================== 4. Nine faults, five checks ====================== */
  W.matrixlab = (function () {
    var CHECKS = ['counts', 'totals', 'groups', 'hashes reusing the mapping', 'hashes from the files'];
    var DESC = {
      amount_naive: 'The comma is replaced by a dot, and a thousands separator makes the value NULL.',
      date_fallback: 'A date that does not read month first is read day first, so 01.09 becomes 9 January.',
      no_trim: 'Padded text is loaded as it is, `WEB ` with a blank.',
      email_empty: 'An empty email is loaded as empty text, and `N/A` as an email.',
      status_map: 'The status R (refunded) is mapped to cancelled.',
      local_as_utc: 'The local time is stored as if it were UTC.',
      lost_batch: 'Batch 4 is never loaded.',
      double_batch: 'Batch 3 is loaded twice.',
      swap_totals: 'Two orders from the same day, store and status swap their totals.'
    };
    function why(k, M, F) {
      var f = function (name) { return F.filter(function (x) { return x[0] === k && x[1] === name; }); };
      var firstOf = function (name) { var r = f(name)[0]; if (!r) throw new Error('matrix.findings has no ' + name + ' for ' + k); return r[2]; };
      var X = {
        amount_naive: function () { return 'Every row loaded, so the **counts** agree. The **totals** found it: ' + firstOf('totals') + '. The hash check that **reuses the mapping** says nothing, because it applies the same wrong rule to the files and gets the same wrong answer. The hash check that reads the files itself found **' + M['hashes from the files'] + '** rows.'; },
        date_fallback: function () { return 'The rows are all there, so the counts agree. The **first order time** gave it away: ' + firstOf('totals') + '. The hash that reuses the mapping is blind again, and the hash from the files found **' + n(M['hashes from the files']) + '** orders.'; },
        no_trim: function () { return 'No count and no sum changes when text gets a blank. Only the **groups** saw it: ' + firstOf('groups') + '. A hash that reuses the mapping is blind, and the hash from the files found **' + n(M['hashes from the files']) + '** rows. Two of the five checks saw a fault that touches every row.'; },
        email_empty: function () { return 'Counts and groups see nothing. One **total** saw it: ' + firstOf('totals') + '. Only the hash from the files names the **' + M['hashes from the files'] + '** customers.'; },
        status_map: function () { return 'A mapping that merges two values is a classic. The number of different statuses went from 4 to 3 (' + firstOf('totals') + '), and the groups per status show where the **' + M['hashes from the files'] + '** orders went.'; },
        local_as_utc: function () { return 'Every order is off by an hour or two, so the **first order time** is wrong: ' + firstOf('totals') + '. The counts do not care about time, and the hash that reuses the mapping is blind. The hash from the files finds all **' + n(M['hashes from the files']) + '** orders.'; },
        lost_batch: function () { return 'Rows that never arrive are the fault that **every** check sees, even the count against the ledger: ' + firstOf('counts') + '. This is the easy one. A load that is wrong only in a mapping is the hard one.'; },
        double_batch: function () { return 'Rows that arrive twice are seen by every check too: ' + firstOf('counts') + '. Note that the ledger said **2,924 loaded**, and the table has more. A ledger on its own cannot see this. A count of the table against the ledger can.'; },
        swap_totals: function () { return 'The hard one. Two orders from the same day, store and status swapped their totals, so **every count, every sum and every group is the same**. Only a **hash of each row** sees the **' + M['hashes from the files'] + '** orders. It is also the only fault that the hash which reuses the mapping sees, because the fault is in the data and not in the mapping.'; }
      };
      return X[k]();
    }
    return {
      steps: function () { return 1; },
      hint: 'Pick a fault and read which checks saw it.',
      say: function () { return 'I made nine faults on purpose, loaded the warehouse with each one, and ran five checks. Pick a fault, and read which checks saw it, and which stayed silent.'; },
      mood: function () { return 'think'; },
      render: function (box, s, i, A) {
        var T = G.table('matrix'), F = G.table('matrix.findings').rows, S = G.counts('matrix').summary, FT = G.table('faults.targets');
        var names = T.rows.map(function (r) { return r[0]; }).filter(function (k) { return k !== 'good'; });
        G.expect(names.length === 9 && T.cols.slice(1).join(',') === CHECKS.join(','), 'the matrix has nine faults and the five checks of the lab');
        var st = A.local.mx || (A.local.mx = { k: 'swap_totals' });
        var r = G.row('matrix', st.k), M = {};
        CHECKS.forEach(function (c) { M[c] = r[c]; });
        var seen = CHECKS.filter(function (c) { return M[c] > 0; }).length;
        var notin = G.row('faults.targets', st.k)['rows not in the good target'], onlyin = G.row('faults.targets', st.k)['rows only in the good target'];
        var rows = CHECKS.map(function (c) {
          var f = F.filter(function (x) { return x[0] === st.k && x[1] === c; })[0];
          if (M[c] > 0 && !f) throw new Error('matrix.findings has no ' + c + ' for ' + st.k);
          var unit = c.indexOf('hashes') === 0 ? (M[c] === 1 ? ' row' : ' rows') : (M[c] === 1 ? ' finding' : ' findings');
          return [c, M[c] > 0 ? 'sees it (' + n(M[c]) + unit + ')' : 'blind', f ? f[2] : 'no difference'];
        });
        var out = '<div class="lab">' + row('Fault', chips(names, st.k, 'mx-k', function (k) { return k.replace(/_/g, ' '); }));
        out += big([[seen + ' of 5', 'checks that saw it', seen === 5 ? 'good' : seen <= 1 ? 'bad' : ''], [n(notin), 'rows in the table that a correct load does not hold'], [n(onlyin), 'rows of a correct load that the table does not hold']]);
        out += '<p class="lab-note">' + md(DESC[st.k]) + '</p>';
        out += table(['check', 'result', 'what it said'], rows, function (x) { return x[1] === 'blind' ? 'dup' : ''; });
        out += callout(seen <= 1 ? 'bad' : seen < 5 ? 'warn' : 'good', why(st.k, M, F));
        out += note(' Real output of `matrix.py` on DuckDB ' + G.meta('duckdb') + '. Over all nine faults, the counts saw **' + S.counts + '**, the totals **' + S.totals + '**, the groups **' + S.groups + '**, the hash that reuses the mapping **' + S['hashes reusing the mapping'] + '** and the hash from the files **' + S['hashes from the files'] + '**.');
        box.innerHTML = out + '</div>';
        A.bindWidget = function (act, el) { if (act === 'mx-k') st.k = el.getAttribute('data-v'); A.render(true); };
      }
    };
  })();

  /* ====================== 5. Find the changed rows with few queries ====================== */
  W.bucketlab = (function () {
    return {
      steps: function () { return 1; },
      hint: 'Pick how many orders differ.',
      say: function () { return 'A full comparison pulls every row of both sides. A bucket diff compares one hash per bucket of keys first, and goes down only into the buckets that differ. Pick how many orders changed, and read how much it pulled.'; },
      mood: function () { return 'think'; },
      render: function (box, s, i, A) {
        var T = G.table('reconcile.bucket'), code = G.file('reconcile.py');
        var fan = /def bucket_diff\(a, b, lo, hi, fanout=(\d+), leaf=(\d+)/.exec(code);
        G.expect(fan && +fan[1] === 4 && +fan[2] === 16 && T.rows.length === 4, 'the bucket diff splits a range in 4 and pulls rows when a bucket has 16 keys or fewer');
        var ks = T.rows.map(function (r) { return r[0]; });
        var st = A.local.bk || (A.local.bk = { k: 12 });
        var r = G.row('reconcile.bucket', st.k), full = r.of;
        G.expect(r.found === r.changed, 'the bucket diff found every changed order');
        var share = r['rows pulled'] / full;
        var out = '<div class="lab">' + row('Orders that changed', chips(ks, st.k, 'bk-k', function (k) { return n(k); }));
        out += big([[r.found + ' of ' + r.changed, 'changed orders found', 'good'], [n(r.queries), 'queries (' + n(r.queries / 2) + ' on each side)'], [n(r['rows pulled']), 'rows pulled of ' + n(full), share > 0.3 ? 'bad' : 'good'], [Math.round(share * 1000) / 10 + '%', 'of a full comparison']]);
        out += bar('bucket diff', r['rows pulled'], full, n(r['rows pulled']) + ' rows', share > 0.3 ? 'bad' : 'good');
        out += bar('full comparison', full, full, n(full) + ' rows', '');
        var why = r.changed <= 3 ? 'With **' + r.changed + '** changed order' + (r.changed === 1 ? '' : 's') + ' the diff asked **' + n(r.queries) + '** questions and pulled **' + n(r['rows pulled']) + '** rows of **' + n(full) + '**. Each question is one hash and a count for a bucket of keys, so the table never leaves the warehouse until only a few keys are left.'
          : r.changed < 100 ? '**' + r.changed + '** changed orders spread evenly over the key range, so many buckets differ and the diff goes down into many of them: **' + n(r.queries) + '** queries and **' + n(r['rows pulled']) + '** rows. Still a small share of a full comparison.'
          : 'With **' + r.changed + '** changed orders, which is **' + Math.round(r.changed / (full / 2) * 1000) / 10 + '%** of the table, almost every bucket differs, and the diff pulled **' + n(r['rows pulled']) + '** rows, **' + Math.round(share * 100) + '%** of a full comparison, with **' + n(r.queries) + '** queries. The cost grows with the number of changes, and past a few percent a full comparison is simpler.';
        out += callout(share > 0.3 ? 'warn' : 'good', why);
        out += note(' Real output of `reconcile.py` on DuckDB ' + G.meta('duckdb') + ': the total of ' + n(r.changed) + ' orders was changed by one cent, and the diff ran between the files side (memory) and the warehouse side (SQL). A range is split in **' + fan[1] + '**, and a bucket of **' + fan[2] + '** keys or fewer is pulled.');
        box.innerHTML = out + '</div>';
        A.bindWidget = function (act, el) { if (act === 'bk-k') st.k = +el.getAttribute('data-v'); A.render(true); };
      }
    };
  })();

  /* ====================== 6. Catch up the changes after the export ====================== */
  W.catchlab = (function () {
    var WAYS = [['naive', 'one statement per row, in file order'], ['rounds', 'rounds 1, 2, 3 with MERGE'], ['reversed', 'rounds in the order 3, 1, 2'], ['unguarded', 'the same, without the watermark'], ['again', 'round 3 again, and the whole file again']];
    return {
      steps: function () { return 1; },
      hint: 'Pick how the changes are applied.',
      say: function () { var K = G.counts('cutover'); return 'BrewDesk wrote ' + K.rows + ' change rows for ' + K.events + ' events after the export, and ' + K.out_of_order + ' of them arrive after a row with a higher sequence number. Pick how to apply them, and compare the warehouse with BrewDesk afterwards.'; },
      mood: function () { return 'think'; },
      render: function (box, s, i, A) {
        var K = G.counts('cutover'), R = G.table('cutover.rounds').rows, V = G.table('cutover.reversed').rows;
        var st = A.local.ct || (A.local.ct = { k: 'naive' });
        var out = '<div class="lab">' + row('Apply them as', chips(WAYS.map(function (x) { return x[0]; }), st.k, 'ct-k', function (k) { return WAYS.filter(function (x) { return x[0] === k; })[0][1]; }));
        var why, kind;
        if (st.k === 'naive') {
          var a = K.naive;
          G.expect(a.differences === a.extra + a.twice + a.status + a.total && a.orders === a.want + a.extra + a.twice, 'the naive run has 16 differences, and 3,117 order rows for 3,105 orders');
          out += big([[n(a.orders) + ' of ' + n(a.want), 'order rows after the last event', 'bad'], [n(a.differences), 'differences from BrewDesk', 'bad'], [K.naive_lost, 'updates that found no row'], [K.naive_hit, 'inserts that met an order with this number']]);
          out += table(['difference', 'orders'], [['an order number that is in the table twice', a.twice], ['an order that should not be in the table', a.extra], ['a wrong status', a.status], ['a wrong total', a.total], ['an order that is missing', a.missing]], function (x) { return x[1] ? 'dup' : ''; }, 1);
          why = 'One statement per row, in the order of the file. An update can arrive before the insert it belongs to (**' + K.late_inserts + '** inserts come after a later change of their order), and **' + K.replayed + '** rows were sent twice. So **' + K.naive_lost + '** updates found no row to change, **' + K.naive_hit + '** inserts met an order with the same number, and the table ended with **' + n(a.orders) + '** order rows for **' + n(a.want) + '** orders.'; kind = 'bad';
        } else if (st.k === 'rounds') {
          G.expect(R.length === 3 && R[0][7] === 180 && R[1][7] === 100 && R[2][7] === 0 && K.final.differences === 0, 'three rounds take the difference from 180 to 100 to 0');
          out += big([[R.map(function (x) { return n(x[7]); }).join(' / '), 'orders still different, after round 1 / 2 / 3', 'good'], [n(K.final.orders) + ' of ' + n(K.final.want), 'order rows at the end', 'good'], [K.final.differences, 'differences from BrewDesk', 'good']]);
          out += table(['round', 'file rows', 'orders with an event', 'inserted', 'updated', 'deleted', 'still different'], R.map(function (x) { return [x[0], x[1] + ' to ' + x[2], x[3], x[4], x[5], x[6], x[7]]; }), null, 2);
          why = 'One run of the job keeps the **newest event of each order** (the highest `seq`), drops the ones that are not newer than the order\'s watermark, and writes the rest with **one MERGE**: insert, update or delete. After round 1 the table is **' + R[0][7] + '** orders away from BrewDesk, after round 2 **' + R[1][7] + '**, after round 3 **' + R[2][7] + '**. A table is not correct after one run of a job that reads a part of the feed, and it is correct after the last.'; kind = 'good';
        } else if (st.k === 'reversed') {
          var skip = V[1][2] + V[2][2];
          G.expect(V.length === 3 && V[0][0] === 3 && V[0][2] === 0 && skip === 16 && K.reversed.differences === 0, 'run in the order 3, 1, 2 the job leaves 10 and 6 orders alone and ends with no difference');
          out += big([[K.reversed.differences, 'differences from BrewDesk at the end', 'good'], [n(skip), 'orders left alone, because a newer event was already applied']]);
          out += table(['round (run in this order)', 'orders with an event', 'left alone', 'inserted', 'updated', 'deleted'], V.map(function (x) { return [x[0], x[1], x[2], x[3], x[4], x[5]]; }), function (x) { return x[2] ? 'dup' : ''; }, 1);
          why = 'Round 3 ran first, then 1, then 2. In round 1 the job left **' + V[1][2] + '** orders alone and in round 2 **' + V[2][2] + '**, because the watermark said that a **newer** event of the same order was already in the table. The final table has **' + K.reversed.differences + '** differences, the same as for 1, 2, 3. Because the watermark decides, the order of the rounds does not matter.'; kind = 'good';
        } else if (st.k === 'unguarded') {
          var u = K.unguarded['312'], u1 = K.unguarded['123'], held = V[1][2] + V[2][2];
          G.expect(u.differences === 16 && u.extra === 4 && u.status === 4 && u.total === 8 && u.missing === 0 && u.twice === 0 && u1.differences === 0 && held === u.differences, 'without the watermark, rounds run in the order 3, 1, 2 end with 16 wrong orders, the 16 that the watermark leaves alone, and in the order 1, 2, 3 with none');
          out += big([[n(u.orders) + ' of ' + n(u.want), 'order rows at the end', 'bad'], [u.differences, 'differences from BrewDesk', 'bad'], [u.extra, 'deleted orders that came back', 'bad'], [u.status + ' / ' + u.total, 'wrong status / wrong total', 'bad']]);
          out += table(['rounds run in this order', 'differences from BrewDesk'], [['1, 2, 3 without the watermark', u1.differences], ['3, 1, 2 without the watermark', u.differences], ['3, 1, 2 with the watermark', K.reversed.differences]], function (x) { return x[1] ? 'dup' : ''; }, 1);
          why = 'Take the watermark away and the job writes the newest event **of each round**, whatever the table already holds. In the order 1, 2, 3 it still ends right on this data, which is why nobody notices. In the order 3, 1, 2, round 1 writes older events over the newer ones of round 3: **' + u.differences + '** orders are wrong, **' + u.extra + '** of them deleted orders that came back, **' + u.status + '** with a wrong status and **' + u.total + '** with a wrong total. They are the **' + held + '** orders that the job with a watermark left alone.'; kind = 'bad';
        } else {
          var again = K.again;
          G.expect(again.length === 2 && again[0][3] === 100 && again[1][3] === 247 && again[0][0] + again[0][1] + again[0][2] + again[1][0] + again[1][1] + again[1][2] === 0, 'a repeat changes no row');
          out += big([[again[0][0] + ' / ' + again[0][1] + ' / ' + again[0][2], 'inserted / updated / deleted when round 3 runs again', 'good'], [again[1][0] + ' / ' + again[1][1] + ' / ' + again[1][2], 'the same, for the whole file again', 'good'], [again[0][3] + ' of ' + again[0][4], 'orders left alone in round 3'], [again[1][3] + ' of ' + again[1][4], 'orders left alone for the whole file']]);
          why = 'Run round 3 again and **all ' + again[0][3] + '** of its orders are left alone. Run the **whole file** again and all **' + again[1][3] + '** are left alone. A job that dies halfway can simply be started again, and a job that is started twice by mistake does no harm. The table of watermarks holds **' + K.watermarks[0] + '** orders, **' + K.watermarks[1] + '** of them deleted: it must keep the deleted ones, or an old insert would bring them back.'; kind = 'good';
        }
        out += callout(kind, why);
        out += note(' Real output of `cutover.py` on DuckDB ' + G.meta('duckdb') + '. "Different from BrewDesk" is measured against the answer key that the generator keeps. A real cutover compares with a last full export taken at the freeze.');
        box.innerHTML = out + '</div>';
        A.bindWidget = function (act, el) { if (act === 'ct-k') st.k = el.getAttribute('data-v'); A.render(true); };
      }
    };
  })();

  /* ====================== 7. Which day is a day? ====================== */
  W.daylab = (function () {
    return {
      steps: function () { return 1; },
      hint: 'Pick where the warehouse cuts the day.',
      say: function () { return 'During the dual run both systems report revenue for the same seven days. Pick where the warehouse cuts a day, and compare each day with the BrewDesk report.'; },
      mood: function () { return 'think'; },
      render: function (box, s, i, A) {
        var D = G.table('cutover.dual'), K = G.counts('cutover');
        var st = A.local.dd || (A.local.dd = { k: 'utc' });
        var utc = st.k === 'utc';
        var off = D.rows.filter(function (r) { return r[utc ? 7 : 8] === 'DIFFERENT'; }).length;
        G.expect(D.rows.length === 7 && K.dual[0] === 6 && K.dual[2] === 0 && D.rows.filter(function (r) { return r[7] === 'DIFFERENT'; }).length === K.dual[0] && D.rows.filter(function (r) { return r[8] === 'DIFFERENT'; }).length === K.dual[2], 'six of seven days differ by the UTC day and none by the Berlin day');
        var out = '<div class="lab">' + row('The day ends at midnight in', chips(['utc', 'berlin'], st.k, 'dd-k', function (k) { return k === 'utc' ? 'UTC' : 'Europe/Berlin'; }));
        out += big([[off + ' of ' + D.rows.length, 'days that differ from the BrewDesk report', off ? 'bad' : 'good']]);
        out += table(['day', 'BrewDesk report', 'warehouse', 'verdict'], D.rows.map(function (r) { return [r[0], r[1] + ' orders, ' + m(r[2]), (utc ? r[3] : r[5]) + ' orders, ' + m(utc ? r[4] : r[6]), r[utc ? 7 : 8]]; }), function (r) { return r[3] === 'DIFFERENT' ? 'dup' : ''; });
        var first = D.rows[0];
        var why = utc ? 'BrewDesk cuts a day at midnight in Berlin, and the warehouse stores UTC. Berlin is one hour ahead of UTC in winter, so the first hour of a Berlin day belongs to the **day before** in UTC, and the day boundaries do not line up. On **' + first[0] + '** BrewDesk reports **' + first[1] + '** orders and **' + m(first[2]) + '**, and the UTC day holds **' + first[3] + '** orders and **' + m(first[4]) + '**. **' + K.dual[0] + '** of **' + K.dual[1] + '** days differ, although every order is in the warehouse and every amount is right. The question is wrong, and the data is not.'
          : 'Cut the day at midnight in **Europe/Berlin**, the way the business does, and all **' + D.rows.length + '** days match: same orders, same revenue. The warehouse keeps UTC instants, and the **report** converts them to the business day. A dual run that compares the wrong day finds a difference on every day, and people stop trusting the comparison.';
        out += callout(utc ? 'bad' : 'good', why);
        out += note(' Real output of `cutover.py` on DuckDB ' + G.meta('duckdb') + '. The BrewDesk report is `report_legacy.txt`, revenue per day in Berlin time, for 1 to 7 December.');
        box.innerHTML = out + '</div>';
        A.bindWidget = function (act, el) { if (act === 'dd-k') st.k = el.getAttribute('data-v'); A.render(true); };
      }
    };
  })();

  /* ====================== 8. What a change in the export does ====================== */
  W.driftlab = (function () {
    var KEYS = ['column', 'rename', 'point', 'iso'];
    var NAME = { column: 'a new column', rename: 'a column renamed', point: 'a decimal point', iso: 'a new time format' };
    function byKey() {
      var T = G.table('drift'), by = {};
      T.rows.forEach(function (r) { var o = {}; T.cols.forEach(function (c, j) { o[c] = r[j]; }); by[o.key] = o; });
      return by;
    }
    function gate2(r) { return r['load anyway'] === 'stops' ? 'stops it' : 'passes it'; }
    function gate3(r) { return r['load anyway'] === 'stops' ? 'not reached' : r['first batch above the limit'] === '-' ? 'passes it' : 'stops at batch ' + r['first batch above the limit']; }
    return {
      steps: function () { return 1; },
      hint: 'Pick what BrewDesk changed.',
      say: function () { return 'BrewDesk changed its export after the mapping was signed. Pick a change. See what the extract check says, what the load does if it runs anyway, and what the warehouse looks like afterwards.'; },
      mood: function () { return 'think'; },
      render: function (box, s, i, A) {
        var K = G.counts('drift'), by = byKey(), U = by.unchanged, st = A.local.dr || (A.local.dr = { k: 'column' }), r = by[st.k];
        G.expect(U['extract check'] === 'accepted' && U.customers === 300 && U.orders === 2924 && U['order lines'] === 7887 && U['rows that differ'] === 0 && U['rows missing'] === 0 && U['worst batch rejects (%)'] === 2 && U['sum of the totals'] === '1369193.90', 'the unchanged extract is accepted and loads 300 customers, 2,924 orders and 7,887 order lines, and its worst batch rejects 2.0%');
        G.expect(by.column['extract check'] === 'rejected' && by.column['what the check says'] === 'customers.dat: header differs' && by.column['rows that differ'] === 0 && by.column['rows missing'] === 0 && by.column['load anyway'] === 'completes', 'a new column is stopped by the header check, and the load would ignore it');
        G.expect(by.rename['extract check'] === 'rejected' && by.rename['load anyway'] === 'stops' && by.rename['exit code'] === 1 && by.rename.orders === 0 && by.rename['rows missing'] === U.orders + U['order lines'], 'a renamed column is stopped by the header check, and the load stops at batch 1 with 2,924 orders and 7,887 lines missing');
        G.expect(by.point['extract check'] === 'rejected' && /^orders\.dat: sum_total 141173770 of 1411737\.70$/.test(by.point['what the check says']) && by.point['load anyway'] === 'completes' && by.point['rows that differ'] === U.orders && by.point['sum of the totals'] === '136919390.00' && by.point['worst batch rejects (%)'] === 2, 'a decimal point is stopped by the control sum, and the load would give 2,924 orders a total 100 times too big');
        G.expect(by.iso['extract check'] === 'accepted' && by.iso['load anyway'] === 'completes' && by.iso['exit code'] === 0 && by.iso.orders === 0 && by.iso['order lines'] === 0 && by.iso['rows missing'] === 10811 && by.iso['worst batch rejects (%)'] === 99.3 && by.iso['first batch above the limit'] === 1 && by.iso['most common reason for a rejected order'] === 'cannot read ordered_at' && by.iso['orders rejected for it'] === 2940 && K.limit === 5 && U['worst batch rejects (%)'] < K.limit, 'a new time format passes the extract check, the load ends with exit code 0 and no order, and a limit of 5% stops it at batch 1');
        var harm = r['rows that differ'] + r['rows missing'] > 0;
        var stops = r['load anyway'] === 'stops';
        var out = '<div class="lab">' + row('BrewDesk changed', chips(KEYS, st.k, 'dr-k', function (k) { return NAME[k]; }));
        out += big([
          [r['extract check'], 'extract check' + (r['what the check says'] === '-' ? '' : ': ' + r['what the check says']), r['extract check'] === 'rejected' ? 'good' : 'bad'],
          [stops ? 'stops' : 'completes', 'the load, if it runs anyway (exit code ' + r['exit code'] + ')', stops ? 'good' : harm ? 'bad' : ''],
          [n(r['rows that differ']) + ' / ' + n(r['rows missing']), 'wrong rows / right rows that are missing', harm ? 'bad' : 'good'],
          [stops ? 'not reached' : Number(r['worst batch rejects (%)']).toFixed(1) + '%', 'the worst batch rejects (normal: ' + U['worst batch rejects (%)'].toFixed(1) + '%)', !stops && r['first batch above the limit'] !== '-' ? 'bad' : '']
        ]);
        out += table(['change', 'gate 1: extract check', 'gate 2: the load', 'gate 3: limit of ' + K.limit + '% per batch'], KEYS.map(function (k) { var o = by[k]; return [NAME[k], o['extract check'] === 'rejected' ? 'stops it' : 'passes it', gate2(o), gate3(o)]; }), function (x) { return x[0] === NAME[st.k] ? 'trk' : ''; });
        var why;
        if (st.k === 'column') {
          why = 'A new column `LOYALTY` at the end of `customers.dat`. The rows are all there (300 of 300) and the sum is right, but the header is not the one that three teams signed, so gate 1 stops the run. The load reads by name, so it would have ignored the column: the warehouse is **the same**, ' + r['rows that differ'] + ' rows differ. The check stops anyway, because a column that nobody named is a question for the owners. It may hold personal data that nobody agreed to copy.';
        } else if (st.k === 'rename') {
          why = '`TOTAL` is called `AMOUNT`. Gate 1 stops the run on the header. Without it the load stops at batch 1 with exit code **' + r['exit code'] + '** and rolls back, and **' + n(r['rows missing']) + '** rows (**' + n(U.orders) + '** orders and **' + n(U['order lines']) + '** order lines) never arrive. The error message says `Binder Error` and talks about the SELECT clause, because the output column is also called `total`. It does not say that the file has no column `TOTAL`. The header check does.';
        } else if (st.k === 'point') {
          why = 'The totals are written with a point, `1468.90`, and no thousands mark. Header and row count are fine, and the load would complete with exit code **0** and the usual **' + U['worst batch rejects (%)'].toFixed(1) + '%** of rejected rows. The rule drops the point as a thousands mark, so `1468.90` reads as 146890: **all ' + n(r['rows that differ']) + '** orders get a total 100 times too big, and the sum is **' + m(r['sum of the totals']) + '** instead of **' + m(U['sum of the totals']) + '**. Only the control sum sees it: the check reads **141,173,770** where BrewDesk says **1,411,737.70**. Gates 2 and 3 have nothing to say.';
        } else {
          why = 'The order time is written as `2025-09-01 00:00:00`. Rows, header and sum are fine, so gate 1 **accepts** the file: the control file has no sum for a time. The load completes with exit code **' + r['exit code'] + '** and loads **' + r.orders + '** orders. It rejects **' + n(r['orders rejected for it']) + '** of them with the reason `' + r['most common reason for a rejected order'] + '`, and the worst batch rejects **' + r['worst batch rejects (%)'] + '%** of its rows. The ledger knows, and nobody reads a ledger at three in the morning. A limit on the rejected share of a batch does the reading: the worst normal batch rejects ' + U['worst batch rejects (%)'].toFixed(1) + '%, and a limit of ' + K.limit + '% stops this run at **batch ' + r['first batch above the limit'] + '**.';
        }
        out += callout({ column: 'tip', rename: 'tip', point: 'bad', iso: 'bad' }[st.k], why);
        out += note(' Real output of `drift.py` on DuckDB ' + G.meta('duckdb') + ': each change edits the files of BrewDesk, runs the extract check of `migrate.py`, and then loads the changed extract anyway. Both row counts are measured against the warehouse that the unchanged extract gives: a wrong row is in the new warehouse and not in that one, and a missing row is in that one and not in the new one. You do not have that warehouse in a real project: it is the answer key of this experiment. The limit of ' + K.limit + '% is an example, set above the ' + U['worst batch rejects (%)'].toFixed(1) + '% that this extract needs.');
        box.innerHTML = out + '</div>';
        A.bindWidget = function (act, el) { if (act === 'dr-k') st.k = el.getAttribute('data-v'); A.render(true); };
      }
    };
  })();

  /* ====================== 9. How long does the copy take? ====================== */
  W.movelab = (function () {
    var SIZES = [['brewline', 'Brewline, 3 months'], ['m10', '10 million orders'], ['b1', '1 billion orders'], ['arch', '100 TB of files']];
    var LINKS = [100, 1000, 10000], EFFS = [50, 70, 90];
    function perOrder() {
      var L = G.counts('legacy'), E = G.counts('extract');
      return { order: E.orders_bytes / L.orders_rows, line: E.lines_bytes / L.lines, lines: L.lines / L.orders_rows };
    }
    function bytesFor(k) {
      var p = perOrder(), bpo = p.order + p.lines * p.line, L = G.counts('legacy');
      return k === 'brewline' ? L.orders_rows * bpo : k === 'm10' ? 1e7 * bpo : k === 'b1' ? 1e9 * bpo : 1e14;
    }
    function seconds(bytes, mbit, eff) { return bytes * 8 / (mbit * 1e6 * eff / 100); }
    function size(b) { return b < 1e6 ? n(Math.round(b / 1e3)) + ' kB' : b < 1e9 ? (b / 1e6).toFixed(1) + ' MB' : b < 1e10 ? (b / 1e9).toFixed(1) + ' GB' : b < 1e12 ? (b / 1e9).toFixed(0) + ' GB' : (b / 1e12).toFixed(0) + ' TB'; }
    function dur(sec) { return sec < 1 ? 'under a second' : sec < 1.5 ? '1 second' : sec < 120 ? Math.round(sec) + ' seconds' : sec < 7200 ? Math.round(sec / 60) + ' minutes' : sec < 172800 ? (sec / 3600).toFixed(1) + ' hours' : (sec / 86400).toFixed(1) + ' days'; }
    function linkName(x) { return x >= 1000 ? (x / 1000) + ' Gbit/s' : x + ' Mbit/s'; }
    return {
      steps: function () { return 1; },
      hint: 'Pick a size, a link and an efficiency.',
      say: function () { return 'How long does the copy take? Pick how much data, how fast the link is, and how much of it you really get. Then see what the answer says about where your time goes.'; },
      mood: function () { return 'think'; },
      render: function (box, s, i, A) {
        var E = G.counts('extract'), L = G.counts('legacy'), p = perOrder(), bpo = p.order + p.lines * p.line;
        G.expect(E.orders_bytes === 234514 && E.lines_bytes === 231940 && L.orders_rows === 3011 && L.lines === 8125 && Math.round(bpo) === 155, 'an order with its lines takes about 155 bytes of text in the extract (234,514 bytes for 3,011 orders, 231,940 bytes for 8,125 lines)');
        G.expect(Math.abs(seconds(5e12, 1000, 70) / 3600 - 15.873) < 0.001 && Math.abs(seconds(1e14, 1000, 70) / 86400 - 13.228) < 0.001, '5 TB at 1 Gbit/s and 70% take 15.9 hours, and 100 TB take 13.2 days');
        var st = A.local.mv || (A.local.mv = { s: 'm10', l: 1000, e: 70 });
        var b = bytesFor(st.s), sec = seconds(b, st.l, st.e);
        var out = '<div class="lab">' + row('How much', chips(SIZES.map(function (x) { return x[0]; }), st.s, 'mv-s', function (k) { return SIZES.filter(function (x) { return x[0] === k; })[0][1]; }));
        out += row('The link', chips(LINKS, st.l, 'mv-l', linkName));
        out += row('You really get', chips(EFFS, st.e, 'mv-e', function (x) { return x + '%'; }));
        out += big([[size(b), st.s === 'arch' ? 'an assumption, not measured' : 'at ' + Math.round(bpo) + ' bytes for an order with its lines'], [dur(sec), 'to send it over ' + linkName(st.l) + ' at ' + st.e + '%', sec < 3600 ? 'good' : sec < 172800 ? '' : 'bad']]);
        var why, kind;
        if (sec < 3600) {
          why = 'The copy takes **' + dur(sec) + '**. For tables of orders the transfer is **not** the long part. The long parts are reading the old system without slowing the cafes down, typing and judging every value (mission 2), and reconciling (mission 3). Estimate those, and do not spend a week on the link.'; kind = 'good';
        } else if (sec < 172800) {
          why = 'The copy takes **' + dur(sec) + '**. That fits a night or a weekend, once. A copy that is stopped halfway and started again costs the part that was lost, so cut it in batches that can be repeated, as the load of mission 2 does, and test one batch first.'; kind = 'tip';
        } else {
          why = 'The copy takes **' + dur(sec) + '**. Price an **offline transfer device** (Azure Data Box and Google Transfer Appliance are two of them, and other clouds have their own), start with one full copy, and keep the change feed running, so that the last catch-up is small.'; kind = 'bad';
        }
        out += callout(kind, why);
        out += note(' Bytes for an order come from the extract of this course: `orders.dat` has **' + n(E.orders_bytes) + '** bytes for **' + n(L.orders_rows) + '** rows, and `order_lines.dat` **' + n(E.lines_bytes) + '** bytes for **' + n(L.lines) + '** lines, which is **' + Math.round(p.order) + '** and **' + Math.round(p.line) + '** bytes, and **' + p.lines.toFixed(1) + '** lines for an order.', ' Time = size × 8 ÷ (link × share you really get). Nothing was sent and nothing was timed. The archive of 100 TB is an assumption. Real throughput also depends on latency, the number of parallel streams, and how fast the old system can read.');
        box.innerHTML = out + '</div>';
        A.bindWidget = function (act, el) { var v = el.getAttribute('data-v'); if (act === 'mv-s') st.s = v; if (act === 'mv-l') st.l = +v; if (act === 'mv-e') st.e = +v; A.render(true); };
      }
    };
  })();
})();
