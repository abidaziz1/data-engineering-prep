/* Data quality course labs. Each one registers LAB.W.<kind> with steps, say, render.
   What a lab shows as a result comes from js/real.js: what DuckDB, jsonschema, sqlglot and the OpenLineage client printed when the programs of the course ran.
   Text in notes and callouts goes through the formatter: use `code` and **bold**, never HTML tags. Great Expectations, Soda, dbt tests and a data catalog did not run. */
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
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
  function word(k) { return k >= 0 && k < WORDS.length ? WORDS[k] : n(k); }
  function dayName(iso) { var p = String(iso).split('-'); return (+p[2]) + ' ' + MONTHS[+p[1] - 1]; }
  /* one check of profile.checks, picked by its name: what it found, what was planted, and what else it caught */
  function chk(name) {
    var r = G.table('profile.checks').rows.filter(function (x) { return x[1] === name; })[0];
    if (!r) throw new Error('profile.checks has no check named "' + name + '"');
    return { failing: r[2], planted: r[3], found: r[4], also: r[5], alarms: r[6] };
  }

  /* ====================== 1. Which check finds which defect ====================== */
  W.proflab = (function () {
    var DIMS = ['completeness', 'uniqueness', 'validity', 'accuracy', 'consistency', 'timeliness'];
    /* Every number in these sentences is read from the recording, so a new recording cannot leave an old number on the screen. */
    var WHY = {
      completeness: function () {
        var c = chk('customer_id missing outside the store channel');
        return 'A NULL is not always a defect. A guest at the till has no customer, so the rule reads **outside the store channel**, and it found **' + c.found + '** of **' + c.planted + '**. The last row is a **day with no rows at all**: it never shows up in a `GROUP BY`, so only a calendar of days can find it.';
      },
      uniqueness: function () {
        var f = G.counts('feed');
        return 'The feed has **' + n(f.rows) + '** rows and **' + n(f.distinct) + '** distinct order ids, so **' + n(f.rows - f.distinct) + '** rows are repeats. `count(*)` and `count(DISTINCT order_id)` tell you in one line.';
      },
      validity: function () {
        var t = G.counts('feed').truth, s = chk('status is outside the allowed list');
        G.expect(s.found === t.status_case + t.status_space + t.status_alias, 'the status rule finds the three kinds of status defect');
        G.expect(G.table('profile.checks').rows.filter(function (r) { return r[0] === 'validity'; }).length === 4, 'four rules of validity');
        return 'Four rules about one value at a time. The status rule found **' + s.found + '** rows: **' + t.status_case + '** with another case, **' + t.status_space + '** with a space and **' + t.status_alias + '** with an alias. A row with a **NULL** status is not in that count, because a NULL is never "not in" a list. It is a completeness defect, and a rule of its own found it.';
      },
      accuracy: function () {
        var t = G.counts('feed').truth, a = chk('amount differs from the payment system'), u = G.counts('profile').unit_change;
        G.expect(a.also === t.negative + u, 'the rows that the payment check finds beyond the planted mismatches are the negative amounts and the unit change');
        return 'A value can be valid and still wrong. The check against the payment system found **' + a.planted + '** planted mismatches **and ' + a.also + ' more rows**: the **' + t.negative + '** negative amounts, which a range rule also finds, and the **' + n(u) + '** web orders whose amount is about **100 times too small**, which a range rule cannot see because every amount is above 0. That is why accuracy needs a second source.';
      },
      consistency: function () {
        var f = G.counts('feed'), o = chk('store_id has no row in stores'), p = chk('payment has no order');
        G.expect(p.found === f.lost_orders, 'the payments without an order are the orders of the lost day');
        G.expect(/by\[i\]\['store_id'\] = 99/.test(G.file('brewfeed.py')), 'the orders with no store point to store 99');
        return 'Two places that must agree. **' + o.found + '** orders point to store **99**, which is not in `stores`. **' + p.found + '** payments belong to an order that never arrived: the feed lost **' + dayName(f.lost_day) + '**, which holds **' + f.lost_orders + '** orders. The same hole shows up here and in the calendar check.';
      },
      timeliness: function () {
        var o = G.row('profile.freshness', 'orders'), p = G.row('profile.freshness', 'payments');
        G.expect(o.verdict === 'on time' && p.verdict === 'LATE', 'the orders feed is on time and the payments feed is late');
        return 'The orders feed is **' + o.lag_hours + '** hours old against a limit of **' + o.sla_hours + '**, so it is on time. The payments feed is **' + p.lag_hours + '** hours old, so it is **late**, and a report that joins them is one day behind on the money. No row-level rule can see this.';
      }
    };
    return {
      steps: function () { return 1; },
      hint: 'Pick a dimension and read what its checks found.',
      say: function () { var f = G.counts('feed'); return 'The Brewline feed has ' + f.defects + ' planted defects of ' + f.kinds + ' kinds, and I know every one. Pick a dimension of data quality, and read what its checks found, what they missed and what else they caught.'; },
      mood: function () { return 'think'; },
      render: function (box, s, i, A) {
        var T = G.table('profile.checks'), F = G.table('profile.freshness');
        var st = A.local.pl || (A.local.pl = { k: 'accuracy' });
        var out = '<div class="lab">' + row('Dimension', chips(DIMS, st.k, 'pl-k'));
        if (st.k === 'timeliness') {
          out += big([[F.rows[0][1] + ' h', 'orders feed, limit ' + F.rows[0][2] + ' h', 'good'], [F.rows[1][1] + ' h', 'payments feed, limit ' + F.rows[1][2] + ' h', 'bad']]);
          out += table(['feed', 'hours since the load', 'limit in hours', 'verdict'], F.rows.map(function (r) { return [r[0], r[1], r[2], r[3]]; }), function (r) { return r[3] === 'LATE' ? 'dup' : ''; }, 1);
        } else {
          var rows = T.rows.filter(function (r) { return r[0] === st.k; });
          var failing = rows.reduce(function (a, r) { return a + r[2]; }, 0), found = rows.reduce(function (a, r) { return a + r[4]; }, 0), inj = rows.reduce(function (a, r) { return a + r[3]; }, 0), extra = rows.reduce(function (a, r) { return a + r[5]; }, 0), fa = rows.reduce(function (a, r) { return a + r[6]; }, 0);
          out += big([[n(failing), 'rows that fail'], [n(found) + ' of ' + n(inj), 'planted defects found', found === inj ? 'good' : 'bad'], [n(extra), 'other defects also caught', extra ? 'good' : ''], [n(fa), 'false alarms', fa === 0 ? 'good' : 'bad']]);
          out += table(['check', 'failing', 'planted', 'found', 'also wrong'], rows.map(function (r) { return [r[1], n(r[2]), n(r[3]), n(r[4]), n(r[5])]; }), function (r) { return r[4] !== r[2] ? '' : ''; }, 1);
        }
        out += callout(st.k === 'accuracy' ? 'warn' : 'good', WHY[st.k]());
        out += note(' Real output of `profile.py` on DuckDB ' + G.meta('duckdb') + '. "Planted" is what `brewfeed.py` put in, so every number can be checked.');
        box.innerHTML = out + '</div>';
        A.bindWidget = function (act, el) { if (act === 'pl-k') st.k = el.getAttribute('data-v'); A.render(true); };
      }
    };
  })();

  /* ====================== 2. Severity and a circuit breaker ====================== */
  W.gatelab = (function () {
    return {
      steps: function () { return 1; },
      hint: 'Pick the severity of the payment rule and the limit of the breaker.',
      say: function () { return 'The same ' + word(G.table('gate.rules').rows.length) + ' rules, run ' + word(G.table('gate.policy').rows.length) + ' ways. Choose whether a payment mismatch is a warning or an error, and how much quarantine the breaker allows before it stops. Read what gets published.'; },
      mood: function () { return 'think'; },
      render: function (box, s, i, A) {
        var P = G.table('gate.policy'), K = G.counts('gate');
        var SEVS = [], STOPS = [];
        P.rows.forEach(function (x) { var v = String(x[1]).replace('%', ''); if (SEVS.indexOf(x[0]) < 0) SEVS.push(x[0]); if (STOPS.indexOf(v) < 0) STOPS.push(v); });
        G.expect(SEVS.length === 2 && STOPS.length === 4 && STOPS.indexOf('5') >= 0, 'the policy table has two severities and four limits, and one of them is 5%');
        var st = A.local.gl || (A.local.gl = { sev: 'warn', stop: '5' });
        var r = P.rows.filter(function (x) { return x[0] === st.sev && String(x[1]) === st.stop + '%'; })[0];
        if (!r) { r = P.rows.filter(function (x) { return x[0] === st.sev; })[0]; }
        var stop = r[4] === 'STOP';
        var out = '<div class="lab">' + row('Payment rule', chips(SEVS, st.sev, 'gl-sev')) + row('Stop above', chips(STOPS, st.stop, 'gl-stop', function (k) { return k + '%'; }));
        out += big([[r[4], 'what the gate does', stop ? 'bad' : 'good'], [r[3], 'of the rows quarantined (limit ' + st.stop + '%)'], [n(r[5]), 'rows published', stop ? 'bad' : ''], [n(r[7]), 'published rows with a defect', r[7] === 0 ? 'good' : 'bad']]);
        out += bar('quarantined', r[2], K.staged, n(r[2]) + ' of ' + n(K.staged), 'bad');
        out += bar('published', r[5], K.staged, n(r[5]) + ' of ' + n(K.staged), 'good');
        out += bar('no gate: defects published', K.no_gate_defective, K.staged, n(K.no_gate_defective) + ' rows', 'bad');
        var why;
        if (stop) why = 'The quarantined share, **' + r[3] + '**, is above the limit of **' + st.stop + '%**, so the breaker **stops**. Nothing is published, and the dashboards keep showing the last good table. That is the right call when the share jumps, and a wrong call when a rule is simply too strict.';
        else if (st.sev === 'warn') {
          G.expect(r[6] === r[7], 'every published row with a defect carries a flag');
          why = 'With the payment rule as a **warning**, **' + n(r[2]) + '** rows are quarantined (**' + r[3] + '**), the breaker lets the rest through, and **' + n(r[5]) + '** rows are published. **' + n(r[7]) + '** of them still carry a defect and a flag: a missing customer, a bad email, an order with no payment, or an amount that differs from the payment. Nobody is stopped, and a reader who ignores the flag still sees them.';
        } else {
          G.expect(r[6] === r[7], 'every published row with a defect carries a flag');
          why = 'With the payment rule as an **error**, **' + n(r[2]) + '** rows are quarantined (**' + r[3] + '**), including the **' + n(G.counts('profile').unit_change) + '** web orders in the wrong unit. A limit of **' + st.stop + '%** lets this through, and **' + n(r[5]) + '** rows are published with **' + n(r[7]) + '** flagged rows that stay warnings: a missing customer, a bad email or a missing payment.';
        }
        out += callout(stop ? 'warn' : 'good', why);
        out += note(' Real output of `gate.py` on DuckDB ' + G.meta('duckdb') + '. The staged table has **' + n(K.staged) + '** rows. Without a gate, all **' + n(K.no_gate_published) + '** rows are published and **' + n(K.no_gate_defective) + '** of them are defective.');
        box.innerHTML = out + '</div>';
        A.bindWidget = function (act, el) { if (act === 'gl-sev') st.sev = el.getAttribute('data-v'); if (act === 'gl-stop') st.stop = el.getAttribute('data-v'); A.render(true); };
      }
    };
  })();

  /* ====================== 3. Drift of the amounts ====================== */
  W.driftlab = (function () {
    function verdict(p) { return p < 0.10 ? 'steady' : p <= 0.25 ? 'moderate' : 'large'; }
    return {
      steps: function () { return 1; },
      hint: 'Pick a channel and compare its PSI with chance.',
      say: function () { G.expect(/2026, 3, 25|2026-03-25/.test(G.file('gate.py')), 'the drift window starts on 25 March'); return 'On 25 March the mean amount fell by ' + Math.abs(G.counts('gate').drift_mean_change) + '%. Pick a group, and read its PSI next to what chance alone gives for a window that size.'; },
      mood: function () { return 'think'; },
      render: function (box, s, i, A) {
        var D = G.table('gate.drift_channels'), K = G.counts('gate');
        var cases = [{ name: 'all orders', psi: K.psi_all, now: K.drift_now, before: K.drift_mean_before, after: K.drift_mean_now }].concat(D.rows.map(function (r) { return { name: r[0], psi: r[1], now: r[2], before: r[3], after: r[4] }; }));
        cases.forEach(function (x) { x.noise = G.row('gate.drift_noise', x.name); G.expect(x.noise.orders_now === x.now, 'the window of the noise test is the window of the drift test'); });
        var st = A.local.dl || (A.local.dl = { k: 0 }), c = cases[st.k], v = verdict(c.psi), N = c.noise, outside = c.psi > N.p95_psi;
        var out = '<div class="lab">' + row('Group', chips(cases.map(function (x, k) { return k; }), st.k, 'dl-k', function (k) { return cases[k].name; }));
        out += big([[c.psi.toFixed(3), 'PSI', v === 'large' ? 'bad' : v === 'moderate' ? '' : 'good'], [v, 'rule of thumb: 0.10 and 0.25'], [n(c.before) + ' to ' + n(c.after), 'mean amount in cents, before and now'], [n(c.now), 'orders in the current window'],
          [N.p95_psi.toFixed(3), 'chance level (95th percentile)', outside ? 'bad' : 'good']]);
        var top = Math.max(c.psi, N.p95_psi);
        out += bar('PSI now', c.psi, top, c.psi.toFixed(3), outside ? 'bad' : 'good');
        out += bar('chance (95th percentile)', N.p95_psi, top, N.p95_psi.toFixed(3), '');
        var why;
        if (st.k === 0) why = 'All orders together: **' + n(K.drift_base) + '** orders before 25 March, **' + n(K.drift_now) + '** since. The mean fell from **' + n(K.drift_mean_before) + '** to **' + n(K.drift_mean_now) + '** (**' + K.drift_mean_change + '%**) and the PSI is **' + K.psi_all + '**. With nothing changed, a window of **' + n(N.orders_now) + '** orders gives **' + N.mean_psi.toFixed(3) + '** on average and **' + N.p95_psi.toFixed(3) + '** at the 95th percentile, so this is far outside chance. Something moved, and this number does not say where.';
        else if (c.name === 'web') {
          G.expect(c.now === G.counts('profile').unit_change, 'the web orders of the current window are the orders with the unit change');
          why = 'The web channel has a PSI of **' + c.psi.toFixed(3) + '**: its mean amount went from **' + n(c.before) + '** to **' + n(c.after) + '** cents. These **' + n(c.now) + '** orders carry the amount in whole dollars where cents were expected, so each one is about **100 times too small**. Chance alone stays below **' + N.p95_psi.toFixed(3) + '** in 95 of 100 windows of this size, and every amount is above 0, so a range check passes.';
        } else why = 'The ' + c.name + ' channel has a PSI of **' + c.psi.toFixed(3) + '**, which the rule of thumb calls **' + v + '**. Its mean amount went from **' + n(c.before) + '** to **' + n(c.after) + '** cents in a window of **' + n(c.now) + '** orders. With nothing changed, a window that small has a PSI above **0.10** in **' + N.above_010_pct + '%** of random splits of the baseline (mean **' + N.mean_psi.toFixed(3) + '**, 95th percentile **' + N.p95_psi.toFixed(3) + '**). So **' + c.psi.toFixed(3) + '** is inside the noise, and a limit of 0.10 would raise a false alarm on this channel in about **' + Math.round(N.above_010_pct / 10) + '** windows of ten.';
        out += callout(outside ? 'bad' : 'good', why);
        G.expect(/ of 2000 splits/.test(G.text('gate.run')), 'the chance level is 2,000 random splits');
        out += note(' Real output of `gate.py` on DuckDB ' + G.meta('duckdb') + '. The chance level is **2,000** random splits of each baseline into a baseline and a window of the size that was seen, with nothing changed in them.', ' The rule of thumb for PSI is common practice and not a standard.');
        box.innerHTML = out + '</div>';
        A.bindWidget = function (act, el) { if (act === 'dl-k') st.k = +el.getAttribute('data-v'); A.render(true); };
      }
    };
  })();

  /* ====================== 4. A change to a contract ====================== */
  W.contractlab = (function () {
    var BUMP = { safe: 'a minor version, or a patch', warn: 'a minor version, with a note to the consumers', breaking: 'a major version' };
    return {
      steps: function () { return 1; },
      hint: 'Pick a verdict and read the changes that get it.',
      say: function () { return 'I compared ' + G.table('contract.changes').rows.length + ' changes to the orders contract with the live version. Pick a verdict, and read which changes got it, and who breaks.'; },
      mood: function () { return 'think'; },
      render: function (box, s, i, A) {
        var T = G.table('contract.changes'), K = G.counts('contract');
        var rows = T.rows.filter(function (r) { return /seen by a diff/.test(r[0]) === false; });
        var verdicts = ['safe', 'warn', 'breaking'];
        var st = A.local.cl || (A.local.cl = { k: 'breaking' });
        var cnt = {}; verdicts.forEach(function (v) { cnt[v] = rows.filter(function (r) { return r[1] === v; }).length; });
        var shown = rows.filter(function (r) { return r[1] === st.k; });
        var out = '<div class="lab">' + row('Verdict', chips(verdicts, st.k, 'cl-k', function (k) { return k + ' (' + cnt[k] + ')'; }));
        out += big([[String(cnt[st.k]), 'changes with this verdict', st.k === 'breaking' ? 'bad' : 'good'], [BUMP[st.k], 'what the version number does']]);
        out += table(['change', 'who breaks'], shown.map(function (r) { return [r[0], r[3]]; }), function (r) { return /nobody/.test(r[1]) ? '' : 'dup'; });
        var why = {
          safe: 'These changes cannot break a consumer that reads the columns it needs: a new optional column, a wider type, a rule that gets stricter on the producer side. The contract still has to be updated first, and a **minor** version tells people.',
          warn: 'A new value in an enum breaks nobody at the schema level, and it **can** break a `CASE` that has no `ELSE`, a filter, or a chart with one colour per channel. The contract diff cannot know, so it warns and names the consumers to ask.',
          breaking: 'A column that goes away, a type that narrows, a NULL where there was none, a **unit** that changes and a **grain** that changes. Each one breaks at least one named consumer, and the grain change breaks **both**. These need a **major** version, and a plan for the consumers.'
        }[st.k];
        G.expect(G.row('contract.changes', 'one row for each order line, not each order').breaks === 'finance, marketing', 'the grain change breaks both consumers');
        out += callout(st.k === 'safe' ? 'good' : st.k === 'warn' ? 'warn' : 'bad', why);
        out += note(' Real output of `contract.py` on jsonschema ' + G.meta('jsonschema') + '. The contract is `' + K.name + '` version **' + K.version + '**, owned by `' + K.owner + '`.');
        box.innerHTML = out + '</div>';
        A.bindWidget = function (act, el) { if (act === 'cl-k') st.k = el.getAttribute('data-v'); A.render(true); };
      }
    };
  })();

  /* ====================== 5. Who is hit when a column changes ====================== */
  W.lineagelab = (function () {
    return {
      steps: function () { return 1; },
      hint: 'Pick a column of raw_orders and read what a change would hit.',
      say: function () { return 'raw_orders feeds ' + word(G.table('lineage.impact').rows[0][1]) + ' more tables. Pick one of its columns, and compare what a tool that knows tables would tell you with what column lineage tells you.'; },
      mood: function () { return 'think'; },
      render: function (box, s, i, A) {
        var I = G.table('lineage.impact'), R = G.table('lineage.reach');
        var cols = I.rows.map(function (r) { return r[0]; });
        var st = A.local.ll || (A.local.ll = { k: 'amount_cents' });
        var r = I.rows.filter(function (x) { return x[0] === 'raw_orders.' + st.k || x[0] === st.k; })[0] || I.rows[0];
        var name = r[0], reach = R.rows.filter(function (x) { return x[0] === name; });
        var out = '<div class="lab">' + row('Column', chips(cols, name, 'll-k', function (k) { return k.replace('raw_orders.', ''); }));
        out += big([[String(r[1]), 'tables a table-level tool warns about', 'bad'], [String(r[2]), 'columns that really use it', r[2] ? 'good' : ''], [String(r[3]), 'tables that hold them']]);
        if (reach.length) out += table(['hops', 'reaches'], reach.map(function (x) { return [x[1], x[2]]; }), null);
        var why = r[2] === 0 ? 'Nothing downstream reads `' + name + '`. A table-level tool would still warn the owners of **' + r[1] + '** tables, and **nobody** needs to be told. This is the false alarm that makes people mute the alerts.'
          : 'If `' + name + '` changes, **' + r[2] + '** columns in **' + r[3] + '** tables are affected, and column lineage names every one of them with the number of hops. A table-level tool warns about **' + r[1] + '** tables: ' + (r[1] === r[3] ? 'the same ones here, but it cannot say which column.' : 'more than the ones that use the column.');
        out += callout(r[2] === 0 ? 'warn' : 'good', why);
        out += note(' Real output of `lineage.py`: sqlglot ' + G.meta('sqlglot') + ' read the six models, and a recursive query walked the edges. A walk in Python gave the same columns.');
        box.innerHTML = out + '</div>';
        A.bindWidget = function (act, el) { if (act === 'll-k') st.k = el.getAttribute('data-v').replace('raw_orders.', ''); A.render(true); };
      }
    };
  })();

  /* ====================== 6. Groups of people: k-anonymity ====================== */
  W.privlab = (function () {
    var K_MIN = 8;
    return {
      steps: function () { return 1; },
      hint: 'Pick what you keep of the postcode and year.',
      say: function () { return 'A table of ' + n(G.counts('privacy').plain_total) + ' people with a postcode and a year of birth. The less you keep of those two, the larger the groups. Pick a level, and read the smallest group and how many people sit in a group below ' + K_MIN + '.'; },
      mood: function () { return 'think'; },
      render: function (box, s, i, A) {
        var T = G.table('privacy.k'), P = G.counts('privacy'), PEOPLE = P.plain_total;
        G.expect(T.rows[0][1] === PEOPLE && T.rows[0][2] === 1 && T.rows[3][2] === T.rows[3][3], 'the finest level is a group for each of the people, and the coarsest level has groups of one size');
        var st = A.local.pk || (A.local.pk = { k: 1 }), r = T.rows[st.k];
        var risky = r[4] > 0 || r[2] < K_MIN;
        var out = '<div class="lab">' + row('Keep', chips(T.rows.map(function (x, k) { return k; }), st.k, 'pk-k', function (k) { return T.rows[k][0]; }));
        out += big([[n(r[1]), 'groups'], [n(r[2]), 'smallest group (k)', r[2] >= K_MIN ? 'good' : 'bad'], [n(r[3]), 'largest group'], [n(r[4]), 'people in a group below ' + K_MIN, r[4] === 0 ? 'good' : 'bad']]);
        out += bar('people in a small group', r[4], PEOPLE, n(r[4]) + ' of ' + n(PEOPLE), r[4] ? 'bad' : 'good');
        var why;
        if (st.k === 0) why = 'Postcode and year of birth together are a **fingerprint**: **' + n(r[1]) + '** groups for **' + n(PEOPLE) + '** people, so every group has **' + r[2] + '** person. Anyone who knows where a neighbour lives and when they were born finds the row.';
        else if (st.k === 3) why = 'Keeping only **3 digits** of the postcode makes **' + r[1] + '** groups of **' + n(r[2]) + '**. Nobody can be picked out, and the data is also nearly useless for any question about age.';
        else why = 'The smallest group has **' + r[2] + '** people, so nobody hides in a crowd of 1, and **' + r[4] + '** people still sit in a group below **' + K_MIN + '**. Dropping those groups removes **' + P.k_removed + '** groups and leaves **' + P.k_left + '** people of **' + n(PEOPLE) + '**: the price of the guarantee.';
        out += callout(risky ? 'warn' : 'good', why);
        out += note(' Real output of `privacy.py` on DuckDB ' + G.meta('duckdb') + '. **k-anonymity** says that every combination of the quasi-identifiers is shared by at least k people. It does not stop someone who knows a fact about the group.');
        box.innerHTML = out + '</div>';
        A.bindWidget = function (act, el) { if (act === 'pk-k') st.k = +el.getAttribute('data-v'); A.render(true); };
      }
    };
  })();

  /* ====================== 7. A plain hash and a keyed token ====================== */
  W.hashlab = (function () {
    return {
      steps: function () { return 1; },
      hint: 'Pick how the email is hidden and read what an attacker finds.',
      say: function () { return 'Two ways to replace an email address with something that is safe to share. I attacked both with ' + n(G.counts('privacy').guesses) + ' guessed addresses. Pick one, and read what the attacker found, and whether you can still join.'; },
      mood: function () { return 'think'; },
      render: function (box, s, i, A) {
        var P = G.counts('privacy');
        var cases = [
          { name: 'plain SHA-256 of the email', found: P.plain_found, of: P.plain_total, join: P.join_email, kind: 'bad',
            why: 'A plain hash is **the same for everyone who hashes the same address**. The attacker hashed **' + n(P.guesses) + '** guessed addresses, and found **' + P.plain_found + ' of ' + P.plain_total + '** hashes of the table. It joins, and it hides nothing from anyone who can guess a list of emails.' },
          { name: 'a keyed token (HMAC)', found: P.keyed_found, of: P.plain_total, join: P.join_token, kind: 'good',
            why: 'A keyed hash needs a **secret key**. Without it, the same **' + n(P.guesses) + '** guesses found **' + P.keyed_found + ' of ' + P.plain_total + '**. Orders joined to customers on the token gave **' + n(P.join_token) + '** rows, the same as on the email, so analysts keep their join. The same address with another key gives another token (`' + P.token + '` against `' + P.token_other_key + '`), so two environments with two keys cannot be joined, which is often what you want.' }
        ];
        var st = A.local.hl || (A.local.hl = { k: 0 }), c = cases[st.k];
        var out = '<div class="lab">' + row('Hide the email with', chips(cases.map(function (x, k) { return k; }), st.k, 'hl-k', function (k) { return cases[k].name; }));
        out += big([[c.found + ' of ' + c.of, 'hashes the attacker found', c.found ? 'bad' : 'good'], [n(c.join), 'order rows that still join to a customer', 'good'], [c.kind === 'bad' ? 'no key needed' : 'key needed', 'what the attacker needs', c.kind === 'bad' ? 'bad' : 'good']]);
        out += callout(c.kind, c.why);
        out += note(' Real output of `privacy.py` on DuckDB ' + G.meta('duckdb') + ' and Python `hashlib` and `hmac`. The key in the lesson is a made-up one. A real key lives in a secret store.');
        box.innerHTML = out + '</div>';
        A.bindWidget = function (act, el) { if (act === 'hl-k') st.k = +el.getAttribute('data-v'); A.render(true); };
      }
    };
  })();
})();
