/* Data modeling course labs. Each one registers LAB.W.<kind> with steps, say, render.
   What a lab shows as a result comes from js/real.js: what DuckDB printed when the programs of the course ran.
   Text in notes and callouts goes through the formatter: use `code` and **bold**, never HTML tags. Snowflake, BigQuery and dbt did not run. */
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
    return '<div class="lane"><span class="lane-n">' + esc(label) + '</span><div class="lane-track"><i class="' + (cls || '') + '" style="width:' + pc + '%"></i></div><span class="lane-v">' + esc(text) + '</span></div>';
  }
  var n = G.n;

  /* ====================== 1. Four grains of one data set ====================== */
  W.grainlab = (function () {
    return {
      steps: function () { return 1; },
      hint: 'Pick a grain and read what one row is.',
      say: function () { return 'The same Brewline orders, kept at four grains. Pick one, and read how many rows it has, which key never repeats, and what you can no longer answer.'; },
      mood: function () { return 'think'; },
      render: function (box, s, i, A) {
        var C = G.counts('grain');
        var cases = [
          { name: 'one row per order', rows: C.orders, key: 'order_id', rep: C.order_repeats, kind: 'warn',
            why: 'An order is one row, so `order_id` never repeats. The order total adds up to **' + n(C.sum_orders) + '** cents. The lines are not in this table, so a question about products has no answer at this grain.' },
          { name: 'one row per order line', rows: C.lines, key: 'order_id, line_no', rep: C.pair_repeats, kind: 'good',
            why: 'A line is the smallest thing that was sold, so the pair `(order_id, line_no)` never repeats. The line amounts add up to **' + n(C.sum_lines) + '** cents, the same as the orders. But `order_id` repeats in **' + n(C.lines_repeat_order) + '** orders, so `COUNT(*)` counts lines. Count `DISTINCT order_id` to count orders.' },
          { name: 'one row per store and day', rows: C.store_day, key: 'store_id, day', rep: 0, kind: 'warn',
            why: 'Only **' + n(C.store_day) + '** rows. Money still adds up: the 12 store totals give **' + n(C.sum_stores) + '** cents. A rate does not: the average order is **' + n(C.avg_order) + '** cents, and the average of the 12 store averages is **' + n(C.avg_of_avgs) + '**. **' + n(C.customers) + '** customers ordered, but adding the customers of each store gives **' + n(C.customers_summed) + '**. A summary cannot give back what it summed.' },
          { name: 'one row per customer and month', rows: C.customer_month, key: 'customer_id, month', rep: 0, kind: 'warn',
            why: 'The data covers **' + C.months + '** months and **' + n(C.customers_every_month) + '** customers ordered in every one of them, so there are **' + n(C.customer_month) + '** rows for **' + n(C.customers) + '** customers. Count the rows and you count a customer once for each month. Count `DISTINCT customer_id` to count customers.' }
        ];
        var st = A.local.gl || (A.local.gl = { k: 1 }), c = cases[st.k];
        var out = '<div class="lab">' + row('Grain', chips(cases.map(function (x, k) { return k; }), st.k, 'gl-k', function (k) { return cases[k].name; }));
        out += big([[n(c.rows), 'rows'], [c.key, 'the key that never repeats'], [n(c.rep), 'rows with a repeated key', c.rep === 0 ? 'good' : 'bad']]);
        out += bar('rows against the order lines', c.rows, C.lines, n(c.rows) + ' of ' + n(C.lines), c.kind === 'good' ? 'good' : '');
        out += callout(c.kind, c.why);
        out += note(' Real output of `grain.py` on DuckDB ' + G.meta('duckdb') + '.');
        box.innerHTML = out + '</div>';
        A.bindWidget = function (act, el) { if (act === 'gl-k') st.k = +el.getAttribute('data-v'); A.render(true); };
      }
    };
  })();

  /* ====================== 2. Joins that count too much ====================== */
  W.fanlab = (function () {
    return {
      steps: function () { return 1; },
      hint: 'Pick a join and compare the wrong total with the right one.',
      say: function () { return 'Three joins that make a total too high. Pick one, and read the total after the join, the total that is right, and the reason.'; },
      mood: function () { return 'think'; },
      render: function (box, s, i, A) {
        var F = G.counts('fanout'), pr = G.table('fanout.promo');
        var cases = [
          { name: 'orders joined to their lines', kind: 'bad',
            nums: [[n(F.join_total), 'total after the join', 'bad'], [n(F.true_total), 'the true total', 'good'], [F.factor.toFixed(1) + ' times', 'too high', 'bad']],
            cols: ['store', 'order totals after the join', 'line amounts'], rows: [['Austin', n(F.tiny_wrong.Austin), n(F.tiny_right.Austin)], ['Boston', n(F.tiny_wrong.Boston), n(F.tiny_right.Boston)]],
            bars: [['after the join', F.join_total, 'bad'], ['true total', F.true_total, 'good']],
            why: 'The join gave one row for each of **' + n(F.join_rows) + '** lines, and every row carried the total of its whole order. So `SUM(order_total)` counted each order once for each of its lines: **' + n(F.join_total) + '** instead of **' + n(F.true_total) + '**. The small example shows it for two stores. Add up the line amounts, or add up the orders before the join.' },
          { name: 'sales and refunds on one order', kind: 'bad',
            nums: [[n(F.chasm_sales), 'sales, joined directly', 'bad'], [n(F.pre_sales), 'sales, added up first', 'good'], [n(F.chasm_refunds), 'refunds, joined directly', 'bad'], [n(F.pre_refunds), 'refunds, added up first', 'good']],
            cols: ['measure', 'joined directly', 'added up per order first'], rows: [['sales', n(F.chasm_sales), n(F.pre_sales)], ['refunds', n(F.chasm_refunds), n(F.pre_refunds)]],
            bars: [['refunds, joined directly', F.chasm_refunds, 'bad'], ['refunds, the true value', F.true_refunds, 'good']],
            why: 'Orders have lines and returns, and a line can have a return. Joining both children to the order made a row for each pair, so **both** totals were wrong: sales **' + n(F.chasm_sales) + '** instead of **' + n(F.pre_sales) + '**, refunds **' + n(F.chasm_refunds) + '** instead of **' + n(F.true_refunds) + '**. Add up each child to the grain of the order, then join the two small results.' },
          { name: 'orders and promotions', kind: 'warn',
            nums: [[n(F.promo_sum), 'promotions added up', 'bad'], [n(F.promo_orders_total), 'all orders worth', 'good'], [n(F.multi_promo), 'orders with more than one promotion']],
            cols: pr.cols.map(function (c) { return c.replace('_', ' '); }), rows: pr.rows.map(function (r) { return [r[0], n(r[1]), n(r[2])]; }),
            bars: [['promotions added up', F.promo_sum, 'bad'], ['all orders worth', F.promo_orders_total, 'good']],
            why: 'An order can have several promotions, so one order shows up in each of them. The three promotions add up to **' + n(F.promo_sum) + '**, more than all orders are worth, **' + n(F.promo_orders_total) + '**. A **weight** on each order and promotion in the bridge table, one share for each promotion, makes the parts add up: **' + n(F.promo_weighted_sum) + '**.' }
        ];
        var st = A.local.fl || (A.local.fl = { k: 0 }), c = cases[st.k], top = Math.max.apply(null, c.bars.map(function (b) { return b[1]; }));
        var out = '<div class="lab">' + row('Join', chips(cases.map(function (x, k) { return k; }), st.k, 'fl-k', function (k) { return cases[k].name; }));
        out += big(c.nums);
        out += c.bars.map(function (b) { return bar(b[0], b[1], top, n(b[1]), b[2]); }).join('');
        out += table(c.cols, c.rows, null, 1);
        out += callout(c.kind, c.why);
        out += note(' Real output of `fanout.py` on DuckDB ' + G.meta('duckdb') + '.');
        box.innerHTML = out + '</div>';
        A.bindWidget = function (act, el) { if (act === 'fl-k') st.k = +el.getAttribute('data-v'); A.render(true); };
      }
    };
  })();

  /* ====================== 3. One customer dimension, four joins ====================== */
  W.scdlab = (function () {
    return {
      steps: function () { return 1; },
      hint: 'Pick a join and read the revenue of each tier.',
      say: function () { return 'The same 2,000 orders joined to the customer dimension in four ways. Pick one, and compare the tiers and the total with the true total.'; },
      mood: function () { return 'think'; },
      render: function (box, s, i, A) {
        var S = G.counts('scd');
        var cases = [
          { name: 'type 1: the tier today', t: 'scd.type1', total: S.type1_total, kind: 'warn',
            why: 'Type 1 keeps one row for each customer, with the tier **today**. The total is right, **' + n(S.gross_total) + '**, but every old order is given the tier that the customer has now: **gold** shows **' + n(G.table('scd.type1').rows[1][1]) + '** cents, where the tier at the time of the order gives **' + n(G.table('scd.type2').rows[1][1]) + '**.' },
          { name: 'type 2: the tier on the day of the order', t: 'scd.type2', total: S.type2_total, kind: 'good',
            why: 'Type 2 keeps one row for each version, valid from a day up to, **not including**, the day of the next version. Each order finds exactly one version, and the tiers add up to **' + n(S.gross_total) + '**. A join with `ASOF` gave the same answer.' },
          { name: 'type 2, with BETWEEN', t: 'scd.between', total: S.between_total, kind: 'bad',
            why: '`BETWEEN` includes both ends, so an order on the day when a tier changed matches **two** versions, the old one and the new one. The total grew by **' + n(S.between_total - S.gross_total) + '** cents, and **bronze** shows **' + n(S.between_orders_bronze) + '** orders. Use `>= valid_from` and `< valid_to`.' },
          { name: 'type 2, with no date in the join', t: 'scd.nodates', total: S.nodates_total, kind: 'bad',
            why: 'The join used only the customer, so every order matched **all** the versions of its customer. The total is **' + n(S.nodates_total) + '**, about **' + (S.nodates_total / S.gross_total).toFixed(1) + '** times the true total. A join to a type 2 dimension needs the date in the condition.' }
        ];
        var st = A.local.sl || (A.local.sl = { k: 1 }), c = cases[st.k], t = G.table(c.t), diff = c.total - S.gross_total;
        var out = '<div class="lab">' + row('Join', chips(cases.map(function (x, k) { return k; }), st.k, 'sl-k', function (k) { return cases[k].name; }));
        out += big([[n(c.total), 'the tiers add up to', diff === 0 ? 'good' : 'bad'], [n(S.gross_total), 'the true total', 'good'], [(diff > 0 ? '+' : '') + n(diff), 'the difference', diff === 0 ? 'good' : 'bad']]);
        out += table(t.cols.map(function (x) { return x.replace('_', ' '); }), t.rows.map(function (r) { return [r[0], n(r[1]), n(r[2])]; }), function (r) { return diff !== 0 && c.kind === 'bad' ? 'dup' : ''; }, 1);
        out += callout(c.kind, c.why);
        out += note(' Real output of `scd.py` on DuckDB ' + G.meta('duckdb') + '.');
        box.innerHTML = out + '</div>';
        A.bindWidget = function (act, el) { if (act === 'sl-k') st.k = +el.getAttribute('data-v'); A.render(true); };
      }
    };
  })();
})();
