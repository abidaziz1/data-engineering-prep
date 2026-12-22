/* Dagster and Prefect labs. Each one registers LAB.W.<kind> with steps, say, render.
   What a lab shows as a result comes from js/real.js: what Dagster and Prefect printed when the programs of the course ran on the made-up Brewline orders.
   A number that a lab works out itself is marked Computed, and where the recording holds the same number the lab checks that the two agree.
   Text in notes and callouts goes through the formatter: use `code` and **bold**, never HTML tags.
   The Dagster daemon and web server, Dagster+, Prefect Cloud, Airflow, Docker and Kubernetes did not run. */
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
      return '<div class="big' + (len > 24 ? ' xlong' : len > 12 ? ' long' : len > 8 ? ' mid' : '') + (x[2] ? ' ' + x[2] : '') + '"><b>' + esc(String(x[0])) + '</b><span>' + esc(x[1]) + '</span></div>';
    }).join('') + '</div>';
  }
  function callout(kind, text) { return '<div class="callout ' + kind + '">' + md(text) + '</div>'; }
  function note(recorded, computed, plain) {
    return '<p class="lab-note">' + (recorded ? '<span class="pill real">Recorded</span>' + md(recorded) : '') + (computed ? ' <span class="pill">Computed</span>' + md(computed) : '') + (plain ? ' <span class="pill">Documentation</span>' + md(plain) : '') + '</p>';
  }
  function pre(text, cls) { return '<pre class="lab-pre' + (cls ? ' ' + cls : '') + '">' + esc(text) + '</pre>'; }
  function plural(k, one, many) { return k + ' ' + (k === 1 ? one : many); }

  /* ====================== 1. What runs when you select one asset ====================== */
  W.selectlab = (function () {
    var ROWS = G.objs('dg.select');
    var NAMES = ['raw_orders', 'raw_stores', 'clean_orders', 'store_dim', 'daily_revenue', 'revenue_report'];
    /* the inputs of each asset, as the parameters of the functions in dg_assets.py name them */
    var UP = { raw_orders: [], raw_stores: [], clean_orders: ['raw_orders'], store_dim: ['raw_stores'], daily_revenue: ['clean_orders', 'store_dim'], revenue_report: ['daily_revenue'] };
    var OPS = ['only', 'downstream', 'upstream', 'both'];
    var HOW = { only: 'only this asset', downstream: 'this asset and everything after it', upstream: 'this asset and everything before it', both: 'everything before it and everything after it' };
    var SEL = { only: function (a) { return a; }, downstream: function (a) { return a + '*'; }, upstream: function (a) { return '*' + a; }, both: function (a) { return '*' + a + '*'; } };
    var COUNT = G.counts('dg_select');

    function ancestors(a, seen) {
      seen = seen || {};
      UP[a].forEach(function (u) { if (!seen[u]) { seen[u] = 1; ancestors(u, seen); } });
      return seen;
    }
    function members(a, op) {
      var s = {};
      s[a] = 1;
      if (op === 'upstream' || op === 'both') Object.keys(ancestors(a)).forEach(function (u) { s[u] = 1; });
      if (op === 'downstream' || op === 'both') NAMES.forEach(function (x) { if (ancestors(x)[a]) s[x] = 1; });
      return NAMES.filter(function (x) { return s[x]; });
    }
    /* what the graph says must happen: an asset whose input is outside the selection loads that input from storage,
       and on an empty instance the storage holds nothing. Dagster loads the inputs in the order of the arguments and stops at the first one that
       it cannot load, so the step is broken by the first input that is outside the selection: daily_revenue fails on clean_orders, not on store_dim */
    function plan(a, op, warm) {
      var S = members(a, op), inS = {}, needs = {}, broken = {}, never = {}, ran = {};
      S.forEach(function (x) { inS[x] = 1; });
      S.forEach(function (x) { UP[x].forEach(function (u) { if (!inS[u]) { needs[u] = 1; if (!warm && !broken[x]) broken[x] = u; } }); });
      S.forEach(function (x) { if (!broken[x] && UP[x].some(function (u) { return broken[u] || never[u]; })) never[x] = 1; });
      S.forEach(function (x) { if (!broken[x] && !never[x]) ran[x] = 1; });
      return { S: S, needs: needs, broken: broken, never: never, ran: ran, ok: Object.keys(broken).length === 0 };
    }
    function same(a, b) { return a.slice().sort().join() === b.slice().sort().join(); }

    /* the page must agree with every recorded run: the status, the assets that ran and the error */
    G.expect(ROWS.length === COUNT.runs, 'the table has one row for each of the ' + COUNT.runs + ' runs');
    G.expect(ROWS.filter(function (r) { return r.status === 'FAILURE'; }).length === COUNT.failures, 'the table has ' + COUNT.failures + ' failed runs');
    ROWS.forEach(function (r) {
      var a = r.selection.replace(/\*/g, ''), p = plan(a, r.operator, r.instance === 'warm');
      G.expect(NAMES.indexOf(a) >= 0 && SEL[r.operator](a) === r.selection, 'the selection ' + r.selection + ' is the ' + r.operator + ' form of ' + a);
      G.expect(same(Object.keys(p.ran), r.ran), 'the assets that ran for ' + r.instance + ' ' + r.selection + ' match the graph');
      G.expect((p.ok ? 'SUCCESS' : 'FAILURE') === r.status, 'the status of ' + r.instance + ' ' + r.selection + ' matches the graph');
      G.expect((p.ok ? '' : COUNT.error_classes[0]) === r.error, 'the error of ' + r.instance + ' ' + r.selection + ' matches the graph');
    });

    return {
      steps: function () { return 1; },
      hint: 'Pick an instance, an asset and a selection.',
      say: function () { return 'Dagster ran this graph ' + COUNT.runs + ' times: six assets, four ways to select each one, on an empty instance and on one that had already run everything. ' + COUNT.failures + ' of the runs failed. Pick one and see why.'; },
      mood: function () { return 'think'; },
      render: function (box, s, i, A) {
        var st = A.local.sl || (A.local.sl = { inst: 'empty', a: 'clean_orders', op: 'only' });
        var warm = st.inst === 'warm', selection = SEL[st.op](st.a);
        var rec = ROWS.filter(function (r) { return r.instance === st.inst && r.selection === selection; })[0];
        G.expect(rec, 'the recording has ' + st.inst + ' ' + selection);
        var p = plan(st.a, st.op, warm), ranN = Object.keys(p.ran).length, failed = Object.keys(p.broken);
        var out = '<div class="lab">' + row('Instance', chips(['empty', 'warm'], st.inst, 'sl-inst', function (k) { return k === 'empty' ? 'Empty: nothing ran before' : 'Warm: the whole graph ran before'; }));
        out += row('Asset', chips(NAMES, st.a, 'sl-a'));
        out += row('Selection', chips(OPS, st.op, 'sl-op', function (k) { return SEL[k](st.a); }));
        out += '<p class="lab-note">' + md('`' + selection + '` selects ' + HOW[st.op] + '.') + '</p>';
        out += '<div class="assets">' + NAMES.map(function (x) {
          var cls, verdict;
          if (p.ran[x]) { cls = 'ran'; verdict = 'ran'; }
          else if (p.broken[x]) { cls = 'broke'; verdict = 'no input'; }
          else if (p.never[x]) { cls = 'broke'; verdict = 'never started'; }
          else if (p.needs[x]) { cls = warm ? 'good' : 'broke'; verdict = warm ? 'read from storage' : 'nothing in storage'; }
          else { cls = 'idle'; verdict = 'not in this run'; }
          return '<div class="abox ' + cls + '"><b>' + esc(x) + '</b><small>' + esc((x === st.a ? 'picked. ' : '') + (UP[x].length ? 'reads ' + UP[x].join(' and ') : 'reads no asset')) + '</small><span class="verdict">' + esc(verdict) + '</span></div>';
        }).join('') + '</div>';
        out += big([[rec.status, 'the run', rec.status === 'SUCCESS' ? 'good' : 'bad'], [ranN + ' of ' + NAMES.length, 'assets that ran', ranN === 0 ? 'bad' : ''], [rec.error || 'none', 'error', rec.error ? 'bad' : 'good']]);
        if (!p.ok) {
          var x = failed[0], u = p.broken[x];
          out += callout('warn', 'The step of `' + x + '` needs the stored output of `' + u + '`. `' + u + '` is not in the selection and never ran on this instance, so storage holds nothing and the step fails with `' + rec.error + '`. ' + (ranN ? '**' + ranN + '** of the assets ran before the failure.' : 'No asset ran.'));
        } else if (warm) {
          out += callout('tip', 'Every asset outside the selection that a selected asset reads was loaded from storage, from the last full run. Only the selected assets ran: **' + ranN + '**.');
        } else {
          out += callout('tip', 'The selection holds every asset that its members read, so the empty instance was enough. Nothing was loaded from storage.');
        }
        out += note('The status, the assets that ran and the error are the row of `dg_select.py` for this instance and this selection. There are **' + COUNT.runs + '** rows.', 'The assets that read from storage, and which step had no input, come from the graph. The page checks its answer against all **' + COUNT.runs + '** recorded runs.', '');
        box.innerHTML = out + '</div>';
        A.bindWidget = function (act, el) {
          var v = el.getAttribute('data-v');
          if (act === 'sl-inst') st.inst = v;
          if (act === 'sl-a') st.a = v;
          if (act === 'sl-op') st.op = v;
          A.render(true);
        };
      }
    };
  })();

  /* ====================== 2. A backfill with one bad day ====================== */
  W.backfilllab = (function () {
    var ROWS = G.objs('dg.lab'), CNT = G.counts('dg_lab');
    var ATTEMPTS = 3;   /* one try and the two retries of RetryPolicy(max_retries=2) in dg_daily.py */
    function isBack(r) { return r.stage === 'backfill'; }
    function caseRows(outage, bad) { return ROWS.filter(function (r) { return r.outage === outage && r.bad_day === bad; }); }
    var DAYS = ROWS.filter(function (r) { return isBack(r) && r.outage === CNT.outages[0] && r.bad_day === CNT.bad_days[0]; }).map(function (r) { return r.day; });
    function day(d) { return d.slice(5); }
    function sum(rows) { return rows.reduce(function (t, r) { return t + r.attempts; }, 0); }

    /* the page must agree with the recording on every case: seven runs, then one repair run for each full set of attempts that the outage uses up */
    G.expect(ROWS.length === CNT.rows && CNT.cases === CNT.outages.length * CNT.bad_days.length, 'the table holds every case of the lab');
    CNT.outages.forEach(function (o) {
      CNT.bad_days.forEach(function (b) {
        var rows = caseRows(o, b), back = rows.filter(isBack), rep = rows.filter(function (r) { return !isBack(r); });
        G.expect(back.length === DAYS.length && back.every(function (r, k) { return r.day === DAYS[k]; }), 'case ' + o + ' ' + b + ' has one backfill run for each day');
        G.expect(rep.length === Math.floor(o / ATTEMPTS), 'case ' + o + ' ' + b + ' needs ' + Math.floor(o / ATTEMPTS) + ' repair runs: each run makes ' + ATTEMPTS + ' attempts');
        G.expect(rep.every(function (r) { return r.day === b; }) && rows[rows.length - 1].missing === '', 'case ' + o + ' ' + b + ' ends with every partition');
        G.expect(sum(rows.filter(function (r) { return r.day === b; })) === o + 1, 'case ' + o + ' ' + b + ' made ' + (o + 1) + ' attempts on the bad day: ' + o + ' that failed and one that worked');
      });
    });

    return {
      steps: function () { return 1; },
      hint: 'Pick an outage and a bad day, then press Repair.',
      say: function () { return 'The partner API fails some calls in a row on one day. Pick how many calls fail and which day, and see the seven runs of the backfill. Then repair the failed day. Every result is a real run of Dagster.'; },
      mood: function () { return 'think'; },
      render: function (box, s, i, A) {
        var st = A.local.bl || (A.local.bl = { o: 3, b: CNT.bad_days[1], p: 0 });
        var rows = caseRows(st.o, st.b), back = rows.filter(isBack), rep = rows.filter(function (r) { return !isBack(r); });
        var press = Math.min(st.p, rep.length), last = press ? rep[press - 1] : back[back.length - 1];
        var done = last.missing === '', missing = done ? 0 : last.missing.split(',').length;
        var cells = DAYS.map(function (d) {
          var r = back.filter(function (x) { return x.day === d; })[0];
          if (d === st.b && press) r = rep[press - 1];
          return { d: d, ok: r.status === 'SUCCESS', att: r.attempts };
        });
        G.expect(cells.filter(function (c) { return c.ok; }).length === DAYS.length - missing, 'the cells agree with the list of missing days');
        var badBack = back.filter(function (r) { return r.day === st.b; })[0], used = badBack.attempts + sum(rep.slice(0, press));
        var out = '<div class="lab">' + row('Failed calls in a row', chips(CNT.outages, st.o, 'bl-o', function (k) { return k + ' calls'; }));
        out += row('Bad day', chips(CNT.bad_days, st.b, 'bl-b', day));
        out += '<div class="days">' + cells.map(function (c) {
          return '<div class="dcell ' + (c.ok ? 'ok' : 'fail') + '">' + esc(day(c.d)) + '<small>' + esc(plural(c.att, 'attempt', 'attempts') + (c.ok ? ', worked' : ', failed')) + '</small></div>';
        }).join('') + '</div>';
        out += big([[(DAYS.length - missing) + ' of ' + DAYS.length, 'partitions of daily_revenue', done ? 'good' : 'bad'], [String(last.runs), 'runs in the instance'], [String(used), 'attempts on ' + day(st.b), used > ATTEMPTS ? 'warn' : '']]);
        out += '<div class="lab-row"><button type="button" class="btn-sm" data-act="bl-press"' + (done ? ' disabled' : '') + '>Repair the failed day</button><button type="button" class="btn-sm" data-act="bl-reset"' + (press ? '' : ' disabled') + '>Start again</button></div>';
        if (st.o < ATTEMPTS) {
          out += callout('tip', 'The API failed **' + st.o + '** calls in a row on `' + st.b + '`. The retry policy allows **' + ATTEMPTS + '** attempts, so the third call worked inside the same run. No run failed, and there is nothing to repair. The price was **' + badBack.attempts + '** attempts on one day.');
        } else if (!press) {
          out += callout('warn', 'The run of `' + st.b + '` made **' + ATTEMPTS + '** attempts, and all of them hit the outage. That run **failed**. The other six days ran and succeeded, so the instance holds **' + (DAYS.length - 1) + '** of **' + DAYS.length + '** partitions. Press Repair to run only the missing day.');
        } else if (!done) {
          out += callout('warn', 'Repair run **' + press + '** made **' + ATTEMPTS + '** more attempts and failed again, because the API is still down. The outage is longer than the attempts of one run. Press Repair again.');
        } else {
          out += callout('tip', 'Repair run **' + press + '** worked. All **' + DAYS.length + '** partitions exist after **' + last.runs + '** runs: **' + DAYS.length + '** for the backfill and **' + press + '** repair. Only `' + st.b + '` ran again. Running all seven days again would have cost **' + DAYS.length + '** runs for each press.');
        }
        out += note('Every row is a line of `dg_lab_backfill.py`: **' + CNT.cases + '** cases, **' + CNT.rows + '** runs. Each run is one partition of `raw_orders`, `clean_orders` and `daily_revenue`, with a retry policy of 2 retries.', 'The cost of running all seven days again is arithmetic. The page checks that every case needs one repair run for each **' + ATTEMPTS + '** failed calls, rounded down.', '');
        box.innerHTML = out + '</div>';
        A.bindWidget = function (act, el) {
          var v = el.getAttribute('data-v');
          if (act === 'bl-o') { st.o = +v; st.p = 0; }
          if (act === 'bl-b') { st.b = v; st.p = 0; }
          if (act === 'bl-press') st.p = Math.min(rep.length, press + 1);
          if (act === 'bl-reset') st.p = 0;
          A.render(true);
        };
      }
    };
  })();

  /* ====================== 3. Retries: failed calls in a row against the retries of a task ====================== */
  W.retrylab = (function () {
    var ROWS = G.objs('pf.lab_retry');
    var FAILS = [], RETR = [];
    ROWS.forEach(function (r) { if (FAILS.indexOf(r.failures) < 0) FAILS.push(r.failures); if (RETR.indexOf(r.retries) < 0) RETR.push(r.retries); });
    function rec(f, r) {
      var x = ROWS.filter(function (y) { return y.failures === f && y.retries === r; })[0];
      G.expect(x, 'the recording has ' + f + ' failed calls and ' + r + ' retries');
      return x;
    }
    /* what the rule says must happen: one Retrying state for each retry that was used, and a flow that completes if the calls run out of failures first */
    function plan(f, r) {
      var used = Math.min(f, r), ok = f <= r, states = ['Pending', 'Running'], k;
      for (k = 0; k < used; k++) states.push('Retrying');
      states.push(ok ? 'Completed' : 'Failed');
      return { runs: used + 1, ok: ok, flow: ok ? 'Completed' : 'Failed', states: states };
    }
    G.expect(ROWS.length === FAILS.length * RETR.length, 'the table holds a run for every pair of failures and retries');
    ROWS.forEach(function (x) {
      var p = plan(x.failures, x.retries);
      G.expect(x.runs === p.runs && x.flow === p.flow && x.task === p.flow && x.states === p.states.join(' > '), 'the rule matches the recorded run with ' + x.failures + ' failed calls and ' + x.retries + ' retries');
    });
    function strip(states) {
      return '<div class="states">' + states.map(function (t, k) { return (k ? '<span class="arrow">&gt;</span>' : '') + '<span class="st ' + esc(t) + '">' + esc(t) + '</span>'; }).join('') + '</div>';
    }

    return {
      steps: function () { return 1; },
      hint: 'Pick the failed calls and the retries.',
      say: function () { return 'The partner API fails some calls in a row, and the task has some retries. Pick both numbers and read the states that Prefect wrote. Every result is a real flow run: ' + ROWS.length + ' of them.'; },
      mood: function () { return 'think'; },
      render: function (box, s, i, A) {
        var st = A.local.rt || (A.local.rt = { f: 2, r: 1 });
        var x = rec(st.f, st.r), p = plan(st.f, st.r), ok = p.ok, cells = '', a;
        for (a = 1; a <= st.r + 1; a++) {
          var made = a <= x.runs, worked = made && ok && a === x.runs;
          cells += '<div class="dcell ' + (!made ? 'todo' : worked ? 'ok' : 'fail') + '">attempt ' + a + '<small>' + (!made ? 'not used' : worked ? 'worked' : 'failed') + '</small></div>';
        }
        var out = '<div class="lab">' + row('Failed calls in a row', chips(FAILS, st.f, 'rt-f', function (k) { return k + (k === 1 ? ' call' : ' calls'); }));
        out += row('Retries on the task', chips(RETR, st.r, 'rt-r', function (k) { return 'retries=' + k; }));
        out += '<div class="days">' + cells + '</div>';
        out += '<div class="lab-row"><span class="lab-l">States of the task</span>' + strip(x.states.split(' > ')) + '</div>';
        out += big([[x.task, 'final state of the task', ok ? 'good' : 'bad'], [String(x.runs), x.runs === 1 ? 'run of the task' : 'runs of the task'], [x.flow, 'state of the flow', ok ? 'good' : 'bad']]);
        if (st.f === 0) {
          out += callout('tip', 'The first call worked, so no `Retrying` state was written, whatever the number of retries. A retry that is not used costs nothing.');
        } else if (st.r === 0) {
          out += callout('warn', 'With `retries=0` the first failure is final: **Pending > Running > Failed**, one run, and the flow ends **Failed**.');
        } else if (ok) {
          out += callout('tip', 'The API failed **' + st.f + '** ' + (st.f === 1 ? 'call' : 'calls') + ' and the task allows **' + st.r + '**, so attempt **' + (st.f + 1) + '** worked. The history holds **' + st.f + '** `Retrying` ' + (st.f === 1 ? 'state' : 'states') + ', one for each retry that was used. The flow ends **Completed**, and a person who reads only the flow state sees a normal night.');
        } else {
          out += callout('warn', 'The API failed more calls than the task could retry. The task made **' + (st.r + 1) + '** attempts, used all **' + st.r + '** ' + (st.r === 1 ? 'retry' : 'retries') + ' and ended **Failed**, and so did the flow. With `retries=' + st.r + '` the task survives **' + st.r + '** failed ' + (st.r === 1 ? 'call' : 'calls') + ' in a row and no more.');
        }
        out += note('Every result is a flow run of `pf_lab_retry.py` with Prefect 3.9.8: **' + ROWS.length + '** runs, one for each pair. The delay between attempts was 0 seconds.', 'The rule that the page applies, runs = the smaller of the failed calls and the retries, plus 1, and the flow completes only when the failed calls do not exceed the retries, matches all **' + ROWS.length + '** recorded runs.', '');
        box.innerHTML = out + '</div>';
        A.bindWidget = function (act, el) {
          var v = el.getAttribute('data-v');
          if (act === 'rt-f') st.f = +v;
          if (act === 'rt-r') st.r = +v;
          A.render(true);
        };
      }
    };
  })();

  /* ====================== 4. Seven flows call a task that fails: which ones end Failed? ====================== */
  W.swallowlab = (function () {
    var ROWS = G.objs('pf.swallow'), CODE = G.file('pf_swallow.py'), SNIP = {};
    CODE.split('\n\n\n').forEach(function (b) {
      var m = b.match(/^@flow\(flow_run_name='([^']+)'\)/);
      if (m) SNIP[m[1]] = b.replace(/\n+$/, '');
    });
    var WHY = {
      'call-and-let-it-raise': 'The task raised, nothing caught the error, so the flow raised it too and ended Failed.',
      'call-in-try-except': 'The `except` block caught the error and returned None. The flow returned a value, so it ended Completed. The task run is still Failed.',
      'submit-and-forget': '`submit` returns a future at once. Nothing reads its result, so the flow never sees the error.',
      'submit-and-wait': '`wait()` waits for the final state and does not raise. The flow goes on and ends Completed.',
      'submit-and-read-result': '`result()` raises the error of the task, so the flow ends Failed.',
      'return-the-state': 'The flow returns the Failed state of the task, and a state that a flow returns becomes the state of the flow.',
      'return-its-name': 'The flow returns the text `Failed`. A text is only a value, so the flow ends Completed.'
    };
    ROWS.forEach(function (r) {
      G.expect(SNIP[r.flow] && WHY[r.flow], 'the lab has the code and a reason for the flow ' + r.flow);
      G.expect(r['task state'] === 'Failed', 'the task run of ' + r.flow + ' ended Failed');
    });
    G.expect(ROWS.length === 7, 'the recording holds seven flows');
    var COMPLETED = ROWS.filter(function (r) { return r['flow state'] === 'Completed'; }).length;

    return {
      steps: function () { return 1; },
      hint: 'Pick Completed or Failed for each flow.',
      say: function () { return 'The task `fetch` fails on every call, and it has no retries. Seven flows call it in seven ways. Pick the state that each flow ends in. The recording answers after each pick.'; },
      mood: function () { return 'think'; },
      render: function (box, s, i, A) {
        var st = A.local.sw || (A.local.sw = { g: {} });
        var done = Object.keys(st.g).length, right = ROWS.filter(function (r, k) { return st.g[k] === r['flow state']; }).length;
        var out = '<div class="lab"><div class="swgrid">' + ROWS.map(function (r, k) {
          var g = st.g[k], res = '';
          if (g) {
            var good = g === r['flow state'];
            res = '<div class="sw-res ' + (good ? 'good' : 'bad') + '">' + (good ? 'Right. ' : 'Not quite. ') + 'You said ' + esc(g) + '. The flow ended <b>' + esc(r['flow state']) + '</b>, and its task run ended <b>' + esc(r['task state']) + '</b>.<span>' + md(WHY[r.flow]) + '</span></div>';
          }
          return '<div class="swc"><h4>' + (k + 1) + '. ' + esc(r.flow) + '</h4>' + pre(SNIP[r.flow]) +
            (g ? res : '<div class="sel-chips"><button type="button" class="sel-chip" data-act="sw-g" data-v="' + k + ':Completed">Completed</button><button type="button" class="sel-chip" data-act="sw-g" data-v="' + k + ':Failed">Failed</button></div>') + '</div>';
        }).join('') + '</div>';
        out += big([[done + ' of ' + ROWS.length, 'flows judged'], [String(right), 'guessed right', done && right === done ? 'good' : '']]);
        if (done === ROWS.length) {
          out += callout('warn', 'In all **' + ROWS.length + '** flows the task run ended **Failed**. Only **' + (ROWS.length - COMPLETED) + '** flows ended Failed. **' + COMPLETED + '** ended **Completed**: a dashboard that counts flow states shows **' + COMPLETED + '** green runs for a day that has no data. Read the result of every task whose failure matters, or return its state.');
        }
        out += '<div class="lab-row"><button type="button" class="btn-sm" data-act="sw-reset"' + (done ? '' : ' disabled') + '>Start again</button></div>';
        out += note('The states are the rows of `pf_swallow.py`: seven flow runs with Prefect 3.9.8, and the code on each card is the code that ran.', '', 'The reasons come from the documentation of Prefect. The states come from the recording.');
        box.innerHTML = out + '</div>';
        A.bindWidget = function (act, el) {
          var v = el.getAttribute('data-v');
          if (act === 'sw-g') { var p = v.split(':'); st.g[+p[0]] = p[1]; }
          if (act === 'sw-reset') st.g = {};
          A.render(true);
        };
      }
    };
  })();
})();
