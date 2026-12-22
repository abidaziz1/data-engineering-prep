/* Mission 3: a check that blocks, a check that only reports, a retry, a load that is not safe to repeat, four tests and the command line.
   Every number in the recorded screens comes from js/real.js: what dg_checks.py, dg_retry.py, dg_test.py and dg_cli.py printed with Dagster 1.13.34.
   The Dagster daemon and web server, Dagster+, production IO managers, executors and code locations did not run, and the screens that mention them say so. */
(function () {
  var B = LAB.b, G = LAB.get;
  var C = G.counts, X = G.text, n = G.n;
  var CK = C('dg_checks'), RE = C('dg_retry'), CL = C('dg_cli'), SH = C('shop');
  var TESTS = G.objs('dg.test'), RT = G.table('dg.retry').rows;
  var D3 = G.row('plain.days', '2026-03-03'), PLANT = G.row('shop.planted', '2026-03-03');
  var CODE = G.file('dg_checks.py'), RCODE = G.file('dg_retry.py'), TCODE = G.file('dg_test.py');
  var PARTS = X('dg_checks').split('\n\n'), RET = X('dg_retry').split('\n\n');
  var NODES = { raw_orders: 'raw', clean_orders: 'cln', clean_orders_no_repeated_order_ids: 'chk', daily_revenue: 'rev' };
  var RAW = { raw_orders: 'raw_orders' };

  /* the events of run k of dg_checks.py */
  function ev(k) { return G.table('dg.checks.' + k).rows; }
  function has(k, e, step) { return ev(k).some(function (r) { return r[0] === e && (step === undefined || r[1] === step); }); }
  function where(k, e, step) { var a = ev(k), i; for (i = 0; i < a.length; i++) if (a[i][0] === e && (step === undefined || a[i][1] === step)) return i; return -1; }
  function verdict(k) { var r = ev(k).filter(function (x) { return x[0] === 'ASSET_CHECK_EVALUATION'; })[0]; return /FAILED/.test(r[2]) ? 'failed' : 'passed'; }
  /* a recorded part of a text with a command line, as terminal lines */
  function part(text, cmd, d) {
    return [{ c: 'cmd', t: '$ ' + cmd, d: 350 }].concat(G.plain(text.replace(/\n+$/, ''), { d: d || 120 }));
  }
  /* colour the recorded lines that match a pattern, and fail the lint when none does */
  function tint(lines, re, c) {
    var hit = lines.filter(function (l) { return re.test(l.t); });
    G.expect(hit.length >= 1, 'a recorded line matches ' + re);
    hit.forEach(function (l) { l.c = c; });
    return lines;
  }
  /* put a recorded line on a node of the diagram, with a state */
  function mark(lines, re, node, st) {
    var hit = lines.filter(function (l) { return re.test(l.t); });
    G.expect(hit.length === 1, 'exactly one recorded line matches ' + re);
    hit[0].node = node;
    hit[0].st = st;
    return lines;
  }
  function between(code, a, b) { return G.span(code, a, b); }

  /* the lessons rely on these facts in the recording */
  G.expect(PARTS.length === 4 && RET.length === 4, 'dg_checks.py printed three runs and a total, and dg_retry.py printed three parts and a count');
  G.expect(CK.real_cents === 16000 && CK.runs.length === 3 && CK.runs[0].run === 'FAILURE' && CK.runs[0].started === false && CK.runs[1].run === 'SUCCESS' && CK.runs[1].cents === 16300 && CK.runs[2].run === 'SUCCESS' && CK.runs[2].cents === 16000, 'run 1 failed before daily_revenue, run 2 wrote 16,300 cents, run 3 wrote 16,000 cents and the real total is 16,000');
  G.expect(SH.dup_cents === CK.runs[1].cents && SH.dup_true_cents === CK.real_cents && CK.runs[1].cents - CK.real_cents === PLANT.amount_cents, 'the wrong total is the real total plus the amount of the repeated order');
  G.expect(D3.feed === 31 && D3.clean === 30 && D3.dups === 1 && D3.nulls === 0, 'day 3 holds 31 rows, 30 orders, one repeat and no empty amount');
  G.expect(verdict(1) === 'failed' && verdict(2) === 'failed' && verdict(3) === 'passed', 'the check failed in runs 1 and 2 and passed in run 3');
  G.expect(has(1, 'STEP_FAILURE', 'clean_orders_no_repeated_order_ids') && /DagsterAssetCheckFailedError/.test(ev(1).filter(function (r) { return r[0] === 'STEP_FAILURE'; })[0][2]) && has(1, 'PIPELINE_FAILURE') && !has(1, 'STEP_START', 'daily_revenue'), 'run 1: the step of the check failed, the run failed and daily_revenue never started');
  G.expect(where(1, 'ASSET_MATERIALIZATION', 'clean_orders') >= 0 && where(1, 'ASSET_MATERIALIZATION', 'clean_orders') < where(1, 'ASSET_CHECK_EVALUATION'), 'run 1: clean_orders was materialized before the check was evaluated');
  G.expect(has(2, 'ASSET_MATERIALIZATION', 'daily_revenue') && has(2, 'PIPELINE_SUCCESS') && has(3, 'ASSET_MATERIALIZATION', 'daily_revenue') && has(3, 'PIPELINE_SUCCESS'), 'runs 2 and 3 materialized daily_revenue and ended in success');
  G.expect(RT.filter(function (r) { return r[0] === 'STEP_UP_FOR_RETRY'; }).length === 2 && RT.filter(function (r) { return r[0] === 'STEP_RESTARTED'; }).length === 2 && RE.failed_attempts === 2 && RE.rows === 30 && RE.run === 'SUCCESS' && RE.day === '2026-03-04', 'raw_orders failed twice, was restarted twice and then returned 30 rows');
  G.expect(RE.append.rows === 60 && RE.append.attempts === 2 && RE.append.run === 'SUCCESS' && RE.replace.rows === 30 && RE.replace.attempts === 2 && RE.replace.run === 'SUCCESS' && RE.day_rows === 30, 'both loads ended in success after 2 attempts: 60 rows for the append and 30 for the replace, for a day of 30 orders');
  G.expect(TESTS.length === 4 && TESTS.every(function (r) { return r.result === 'PASS'; }), 'four tests, all PASS');
  G.expect(CL.assets.length === 3 && CL.cron === '0 2 * * *' && CL.schedule_before === 'STOPPED' && CL.schedule_after === 'RUNNING' && CL.sensors[0][1] === 'STOPPED' && CL.sensors[1][0] === 'partner_files_fixed' && CL.sensors[1][1] === 'RUNNING', 'dg_cli.py listed 3 assets, started the schedule and the second sensor, and left the first sensor stopped');

  LAB.addChapter({
    id: 'm3', n: 3, title: 'Dagster trust: checks, retries and tests', short: 'Trust', blurb: 'Stop a bad day before it reaches the report, retry safely and test the graph', minutes: 55,
    focus: ['mart'],
    goals: [
      'Say what a **blocking check** stops, and what it leaves behind.',
      'Explain how a run can be **green and wrong**, with the numbers of day 3.',
      'Explain why a **retried** step must be safe to repeat.',
      'Test an asset, a check and the whole graph without a server.'
    ],
    say: 'This mission asks one question: when a run is green, can you trust the number? You will watch a check stop a bad day, a check that only reports, a retry that doubled a load, and four tests that ran the graph without a server.',
    scenes: [
      B.flow({
        id: 'm3-flow', t: 1, src: 'rec', title: 'Where a check sits in the graph', g: 'trust', legend: true,
        steps: [
          { say: 'Day 3 of the partner feed repeats one order. This picture shows where a **check** sits: between the cleaning step and the revenue. The three runs of this mission use it. Press Next.', focus: ['raw', 'cln', 'chk', 'rev'], cap: 'A check sits between two assets.' },
          { say: 'Step 1. `raw_orders` fetches the day and hands it to `clean_orders`: **' + D3.feed + '** rows for **' + D3.clean + '** orders, because one order is in the feed twice.', on: ['e1'], focus: ['raw', 'cln'], cap: 'The feed repeats one order.' },
          { say: 'Step 2. In the first two runs `clean_orders` forgets to drop repeated ids, so it keeps all **' + D3.feed + '** rows. The check reads them and compares the number of rows with the number of distinct ids: ' + D3.feed + ' against ' + D3.clean + '.', on: ['e2'], focus: ['cln', 'chk'], cap: 'The check counts rows and ids.' },
          { say: 'Step 3. The check says **failed**. When it is **blocking**, the run stops here. `daily_revenue` never starts, and nothing after it sees the repeat. `clean_orders` was already written.', focus: ['chk', 'rev'], tags: ['tg_block', 'tg_never'], cap: 'A blocking check stops what comes after.' },
          { say: 'Step 4. When the check is **not blocking**, the run goes on. `daily_revenue` adds up ' + D3.feed + ' rows and writes **' + n(CK.runs[1].cents) + '** cents for a day of **' + n(CK.real_cents) + '**. The run ends in success.', on: ['e3'], focus: ['chk', 'rev'], tags: ['tg_warn'], cap: 'A report-only check leaves a green run.' },
          { say: 'A check changes no data. It reports on `clean_orders`, and the flag `blocking` decides what a failure does to the rest of the run.', focus: ['chk'], cap: 'The flag decides what a failure does.' }
        ]
      }),

      B.code({
        id: 'm3-code', t: 1, src: 'rec', title: 'dg_checks.py: one job, three versions', file: 'dg_checks.py', lang: 'python', code: CODE,
        steps: [
          { say: 'Day 3 is the day with the repeated order. The program builds the same job three times on that day, with two switches: `blocking` (does a failed check stop the run?) and `dedupe` (does the cleaning step drop repeated ids?).', lines: [G.at(CODE, /^DAY = /), G.at(CODE, /^def build\(/)] },
          { say: '`raw_orders` fetches the feed. `name=` gives the function a fixed asset name, so the three versions of the job have the same asset names.', lines: between(CODE, /@dg\.asset\(name='raw_orders'\)/, /return shop\.fetch/) },
          { say: '`clean_orders` has two forms. With `dedupe` it calls `core.clean`, which drops empty amounts **and** keeps the first copy of each id. Without it, it drops only the empty amounts, so the repeated order stays.', lines: between(CODE, /@dg\.asset\(name='clean_orders'\)/, /is not None\]/) },
          { say: 'The **check** reads `clean_orders` through its argument, counts the ids and passes when no id is repeated. `blocking=blocking` is the switch of this mission. The metadata keeps two counts next to the result: the rows and the distinct ids.', lines: between(CODE, /@dg\.asset_check/, /'distinct': len\(set\(ids\)\)\}\)/) },
          { say: '`daily_revenue` reads `clean_orders` and returns the total in cents. It is the asset that a blocked run never reaches.', lines: between(CODE, /@dg\.asset\(name='daily_revenue'\)/, /return core\.revenue/) },
          { say: 'The loop runs the three versions in one instance and prints the event log of each run. `raise_on_error=False` lets a failed run return its result, so the program can print what happened.', lines: between(CODE, /^for title, blocking, dedupe in/, /raise_on_error=False\)/) }
        ],
        note: 'The runs on the next screens are the output of this file as it is. Only the partner feed was made up.'
      }),

      B.term({
        id: 'm3-term-block', t: 1, src: 'rec', title: 'Run 1: the check blocks the run', g: 'trust',
        say: 'The cleaning step forgets duplicates, and the check is **blocking**. Press Next and watch the diagram follow the event log.',
        lines: function () { return mark(tint(G.drive(G.plain(PARTS[0], { d: 110 }), NODES), /never started/, 'warn'), /never started/, 'rev', 'skip'); },
        after: 'The check **failed**, and then the step of the check failed with `DagsterAssetCheckFailedError`: **1 blocking asset check failed with ERROR severity**. The run ended with `PIPELINE_FAILURE`, and `daily_revenue` **never started**. Look at the order of the log. `clean_orders` was **materialized before** the check ran, so its **' + D3.feed + '** rows, repeat included, are already stored. A blocking check stops what comes after the asset. It does not take back what the asset wrote.',
        afterKind: 'warn',
        doneSay: 'The check stopped the run. The checked asset was already written.'
      }),

      B.term({
        id: 'm3-term-report', t: 1, src: 'rec', title: 'Run 2: the check only reports', g: 'trust',
        say: 'Same day, same cleaning step. This time the check is **not** blocking. Press Next.',
        lines: function () { return tint(G.drive(part(PARTS[1], 'python dg_checks.py   # run 2 of 3', 110), NODES), new RegExp('^daily_revenue = ' + CK.runs[1].cents + ' cents'), 'warn'); },
        after: 'The check **failed** again: `ASSET_CHECK_EVALUATION ... FAILED`. Nothing stopped. `daily_revenue` ran and wrote **' + n(CK.runs[1].cents) + '** cents. The real total of the day is **' + n(CK.real_cents) + '** cents, so the report is **' + n(CK.runs[1].cents - CK.real_cents) + '** cents too high, the amount of the repeated order. The run ended with `PIPELINE_SUCCESS`. Every status is green, and the only sign of the problem is one failed line in the history of the check.',
        afterKind: 'warn',
        doneSay: 'Green and wrong. The run did what it was told.'
      }),

      B.term({
        id: 'm3-term-fix', t: 1, src: 'rec', title: 'Run 3: the cleaning step drops the repeat', g: 'trust',
        say: 'Now the cause is fixed. `clean_orders` calls `core.clean`, which keeps the first copy of each order id. Press Next.',
        lines: function () { return tint(G.drive(part(PARTS[2].replace(/\n+$/, '') + '\n' + PARTS[3], 'python dg_checks.py   # run 3 of 3', 110), NODES), new RegExp('^daily_revenue = ' + CK.runs[2].cents + ' cents'), 'ok'); },
        after: 'The check **passed**, `daily_revenue` ran, and it wrote **' + n(CK.runs[2].cents) + '** cents: the same number as the real total on the last line. The check did not repair anything. The change in the cleaning step did. The check stays in the graph, so the next time a feed repeats an order and the cleaning step misses it, the run stops.',
        afterKind: 'tip',
        doneSay: 'Fix the cause in the cleaning step. Keep the check as the alarm.'
      }),

      B.cmp({
        id: 'm3-cmp-runs', t: 1, src: 'rec', title: 'The three runs side by side',
        say: 'One day, three versions of the job. Press Next to read one run at a time.',
        cols: ['Run', 'Cleaning step', 'The check', 'The run', 'daily_revenue'],
        hl: 4,
        rows: [
          ['1', 'keeps the repeat', 'blocking: ' + verdict(1), CK.runs[0].run, CK.runs[0].started ? n(CK.runs[0].cents) + ' cents' : 'never started'],
          ['2', 'keeps the repeat', 'only reports: ' + verdict(2), CK.runs[1].run, n(CK.runs[1].cents) + ' cents'],
          ['3', 'drops the repeat', 'blocking: ' + verdict(3), CK.runs[2].run, n(CK.runs[2].cents) + ' cents'],
          ['The real day', 'one copy of each order', '', '', n(CK.real_cents) + ' cents']
        ],
        steps: [
          { upto: 1, say: 'Run 1 is red, and nothing wrong reached `daily_revenue`. The price is a failed run that a person must read at 02:00.' },
          { upto: 2, say: 'Run 2 is green and **' + n(CK.runs[1].cents - CK.real_cents) + '** cents too high. Nobody reads a green run at 02:00. This is the expensive one.' },
          { upto: 3, say: 'Run 3 is green and right. The check passed, so it blocked nothing.' },
          { upto: 4, say: 'The real day adds up to **' + n(CK.real_cents) + '** cents. Only run 3 agrees with it. Run 1 wrote no number, and run 2 wrote a wrong one.' }
        ]
      }),

      B.quiz({
        id: 'm3-q-block', t: 1, src: 'rec',
        q: 'In run 1 the blocking check failed. Which assets did Dagster materialize in that run?',
        opts: [
          { t: '`raw_orders` and `clean_orders`, but not `daily_revenue`', fb: '' },
          { t: 'Only `raw_orders`, because the check stops everything after it', fb: 'The check reads `clean_orders`, so that asset must exist first. The log has an `ASSET_MATERIALIZATION` for `clean_orders` before the check started.' },
          { t: 'All three assets, and Dagster marked the run failed afterwards', fb: 'The log of run 1 has no `STEP_START` for `daily_revenue`. The step never started.' },
          { t: 'None of them, because Dagster undoes the run when a check fails', fb: 'Dagster undoes nothing. The two materialization events stay in the log, and what the assets wrote stays in storage.' }
        ],
        ok: 0,
        why: 'The log of run 1 shows a materialization for `raw_orders`, one for `clean_orders`, the failed evaluation, the failed step of the check and then `PIPELINE_FAILURE`. A blocking check stops the assets after the checked asset. The checked asset itself is already written.'
      }),

      B.quiz({
        id: 'm3-q-green', t: 1, src: 'rec',
        q: 'Run 2 ended with `SUCCESS`. What did `daily_revenue` write?',
        opts: [
          { t: '**' + n(CK.runs[1].cents) + '** cents, which is **' + n(CK.runs[1].cents - CK.real_cents) + '** cents more than the real total', fb: '' },
          { t: '**' + n(CK.real_cents) + '** cents, because the check removed the repeated order', fb: 'A check never changes data. It returns passed or failed, with numbers.' },
          { t: 'Nothing, because the check failed', fb: 'The check was not blocking. The log has a `STEP_START` and an `ASSET_MATERIALIZATION` for `daily_revenue` after the failed evaluation.' },
          { t: '**' + n(CK.real_cents + 2 * PLANT.amount_cents) + '** cents, because the repeated order counts three times', fb: 'The feed holds the order twice, not three times. Only one extra copy of **' + PLANT.amount_cents + '** cents is in the total.' }
        ],
        ok: 0,
        why: 'The check failed, the run went on, and the total held the repeated order of **' + PLANT.amount_cents + '** cents twice. The run status said `SUCCESS` because every step returned. Success means that the code ran. It says nothing about the data.'
      }),

      B.code({
        id: 'm3-code-retry', t: 1, src: 'rec', title: 'dg_retry.py: a retry policy and two loads', file: 'dg_retry.py', lang: 'python', code: RCODE,
        steps: [
          { say: 'Part 1 is the asset of mission 1 on its own. `RetryPolicy(max_retries=2)` says: if the function raises, run it again, up to **2** more times. That makes at most **3** attempts.', lines: between(RCODE, /^@dg\.asset\(retry_policy=dg\.RetryPolicy\(max_retries=2\)\)/, /return shop\.fetch\(DAY\)/) },
          { say: 'The made-up partner API fails the first **2** calls for March 4 and answers the third. `set_faults` writes that rule into a file. This is a test setup. Dagster does not do it.', lines: (function () { var n = G.at(RCODE, /^shop\.set_faults\(\{DAY: 2\}\)/); return [n, n]; })() },
          { say: 'Part 2 is a load with **one** retry. It reads the feed, cleans it, writes the day into a SQLite file and then calls `shop.confirm`, which tells the partner that the day arrived.', lines: between(RCODE, /^def load\(replace\):/, /shop\.confirm\(DAY\)/) },
          { say: 'One line differs between the two loads. `append_day` adds the rows of the day. `replace_day` deletes the day and writes it again in one transaction.', lines: between(RCODE, /if replace:/, /warehouse\.append_day/) },
          { say: 'For each load the program makes `confirm` fail **once**, after the rows are written. One retry is allowed, so both runs end in success after 2 attempts. Then the program counts the rows of the day in each file.', lines: between(RCODE, /^for replace, title in TITLES/, /warehouse\.rows_in\(con, DAY\), DAY\)\)/) }
        ],
        note: 'The recording on the next screens is the output of this file as it is.'
      }),

      B.term({
        id: 'm3-term-retry', t: 1, src: 'rec', title: 'Two failures, then the API answers', g: 'assets',
        say: 'The partner API fails the first two calls for March 4. `raw_orders` has a retry policy of 2 retries. Press Next and watch the box of `raw_orders`.',
        lines: function () { return G.drive(G.plain(RET[0], { d: 140 }), RAW); },
        after: 'The log shows **2** `STEP_UP_FOR_RETRY` events, each with its error: `SourceDown: partner API returned 503`. After each one Dagster wrote a `STEP_RESTARTED`. The third attempt worked, `ASSET_MATERIALIZATION` followed, and the run ended in `SUCCESS` with **' + RE.rows + '** rows. The function ran **3** times, and the instance counts **1** run. The retries are events inside the run, so a run list that shows only statuses hides them.',
        afterKind: 'tip',
        doneSay: 'A retry is a restart of the step inside one run.'
      }),

      B.term({
        id: 'm3-term-load', t: 1, src: 'rec', title: 'A load that fails after it wrote: append and replace',
        say: 'Two loads write the day, and then the confirmation to the partner fails once. Both runs retry, and both end in success. Press Next and compare the rows.',
        lines: function () {
          var lines = part(RET[1], 'python dg_retry.py   # the second half', 130).concat(G.plain(RET[2], { d: 130 }), G.plain(RET[3], { d: 130 }));
          return tint(lines, new RegExp(RE.append.rows + ' rows in the warehouse'), 'err');
        },
        after: 'Both runs ended in `SUCCESS` after **2** attempts. The table holds **' + RE.append.rows + '** rows for the day that appended, and **' + RE.replace.rows + '** rows for the day that replaced. The day holds **' + RE.day_rows + '** orders. The first attempt wrote its ' + RE.day_rows + ' rows, and then `confirm` failed. The retry ran the whole function again, so the append added the same ' + RE.day_rows + ' rows a second time. Nothing turned red. The run said success, and the table was wrong.',
        afterKind: 'warn',
        doneSay: 'A retry repeats the step. Only a load that is safe to repeat survives it.'
      }),

      B.quiz({
        id: 'm3-q-append', t: 1, src: 'rec',
        q: 'Why does the appended day hold **' + RE.append.rows + '** rows when the run ended in `SUCCESS`?',
        opts: [
          { t: 'The first attempt wrote its rows before `confirm` failed, and the retry wrote them again', fb: '' },
          { t: 'Dagster ran the step twice at the same time', fb: 'Attempts run one after another. The log shows `STEP_UP_FOR_RETRY`, then `STEP_RESTARTED`, then the next attempt.' },
          { t: 'The partner API sent each order twice', fb: 'The feed of March 4 holds **' + RE.day_rows + '** orders. The load that replaced the day wrote **' + RE.replace.rows + '** rows from the same feed.' },
          { t: 'SQLite does not support retries', fb: 'SQLite did what the SQL said: two inserts of ' + RE.day_rows + ' rows. The retry came from Dagster, and the load was not safe to repeat.' }
        ],
        ok: 0,
        why: 'Each attempt is a new call of the whole function, and `append_day` has no memory of the first call. `replace_day` deletes the day first and writes in one transaction, so any number of attempts leaves **' + RE.replace.rows + '** rows.'
      }),

      B.bug({
        id: 'm3-bug-load', t: 1, q: 'This asset has a retry policy. Click the line that makes a retry write the day twice.',
        file: 'load_orders.py', lang: 'python',
        code: '@dg.asset(retry_policy=dg.RetryPolicy(max_retries=1))\ndef load_orders():\n    rows = core.clean(shop.feed(DAY))[0]\n    con = warehouse.connect(\'load.db\')\n    warehouse.append_day(con, rows)\n    shop.confirm(DAY)\n    return len(rows)\n',
        bad: [5],
        hint: 'What happens to the rows when the function runs a second time? Which call has no memory of the first run?',
        why: 'Line 5 adds the rows each time the function runs. When `shop.confirm` on line 6 fails once, Dagster retries the whole function, and line 5 adds the same ' + RE.day_rows + ' rows again. The recording ended with **' + RE.append.rows + '** rows. Line 6 is the call that failed, and a failure is the reason for a retry policy.',
        fix: '@dg.asset(retry_policy=dg.RetryPolicy(max_retries=1))\ndef load_orders():\n    rows = core.clean(shop.feed(DAY))[0]\n    con = warehouse.connect(\'load.db\')\n    warehouse.replace_day(con, DAY, rows)\n    shop.confirm(DAY)\n    return len(rows)\n',
        cheer: 'Make the step safe to repeat, then add the retry.'
      }),

      B.order({
        id: 'm3-ord', t: 1, q: 'Put the events of run 1 in order.',
        items: [
          '`raw_orders` starts and is materialized',
          '`clean_orders` starts and is materialized',
          'The check starts, and its evaluation says failed',
          'The step of the check fails with `DagsterAssetCheckFailedError`',
          'The run ends with `PIPELINE_FAILURE`, and `daily_revenue` never starts'
        ],
        why: 'The log follows the graph. The check reads `clean_orders`, so that asset is materialized first. The evaluation is written before the step fails, which is why the failed result is visible next to the error. The run fails last, and the step of `daily_revenue` does not exist.'
      }),

      B.code({
        id: 'm3-code-test', t: 1, src: 'rec', title: 'dg_test.py: four tests', file: 'dg_test.py', lang: 'python', code: TCODE,
        steps: [
          { say: 'The tests import the assets of mission 1 (`dg_assets`), the made-up shop and the warehouse. Nothing is copied.', lines: between(TCODE, /^import os/, /^import dagster as dg/) },
          { say: 'Test 1 calls the **function** of `clean_orders` with a fake context from `dg.build_asset_context()`. No run, no instance, no warehouse. The feed of day 3 has **' + D3.feed + '** rows, the function returns **' + D3.clean + '**, and its metadata says that **' + D3.dups + '** duplicate was dropped.', lines: between(TCODE, /^def test_clean_orders_drops_the_repeat/, /get_output_metadata/) },
          { say: 'Test 2 calls the **check** with the raw feed that holds the repeat. It must return **failed**, with ' + D3.feed + ' rows in its metadata. A check that never fails on a bad input protects nothing.', lines: between(TCODE, /^def test_check_sees_a_repeat/, /metadata\['rows'\]\.value == 31/) },
          { say: 'Test 3 runs the **whole graph** with `dg.materialize`. The resource `Warehouse` gets the path `:memory:`, so SQLite keeps the database in memory and no file is written. The test asserts that the run succeeded and that the report starts with the day.', lines: between(TCODE, /^def test_graph_runs_in_memory/, /startswith\('2026-03-02'\)/) },
          { say: 'Test 4 runs the graph twice with two different resources. Each of the two files ends with **1** row in `daily_revenue`, and the folder holds exactly those two files. The asset code did not change. The resource decided where the data went.', lines: between(TCODE, /^def test_resource_decides_where_it_writes/, /'second\.db'\]$/) },
          { say: 'The loop at the end calls every function that starts with `test_` and prints PASS or FAIL. In a project you would use `pytest` for this loop (documentation, not run here).', lines: between(TCODE, /^for name, fn in sorted/, /print\('FAIL/) }
        ],
        note: 'The four tests are plain functions with `assert`. The recording below is the output of this file as it is.'
      }),

      B.term({
        id: 'm3-term-test', t: 1, src: 'rec', title: 'Run the four tests',
        say: 'Four tests, no server, no daemon. Press Next.',
        lines: function () { return G.plain(X('dg_test'), { d: 260 }); },
        after: 'All **' + TESTS.length + '** tests printed `PASS`. Two of them call a function and need no run at all. Two of them run the graph with `dg.materialize`, and still need no server and no daemon, because the instance lives in the process. The resource is the part that changes between a test and production: the same asset code ran with a database in memory and with two files.',
        afterKind: 'tip',
        doneSay: 'Four small tests cover the logic, the check and the wiring.'
      }),

      B.quiz({
        id: 'm3-q-test', t: 1, src: 'rec',
        q: 'You want to run the whole graph in a test and write no file. What do you change?',
        opts: [
          { t: 'Pass the resource `Warehouse(path=\':memory:\')` to `dg.materialize`', fb: '' },
          { t: 'Edit `daily_revenue` so that it skips the SQL in tests', fb: 'Then the test no longer tests the asset that you ship. A resource exists so that the code stays the same.' },
          { t: 'Run the test on the real warehouse and delete the rows afterwards', fb: 'A failed test then leaves rows in the table that the reports read. A test must never write there.' },
          { t: 'Replace `sqlite3` with a fake in every test', fb: 'It works, and it hides what the code does. The resource is the place where Dagster lets you swap the warehouse.' }
        ],
        ok: 0,
        why: 'In test 3 the resource was the only thing that changed, and the whole graph ran with a database in memory. In test 4 two other paths wrote two files, and the asset code stayed the same.'
      }),

      B.cmp({
        id: 'm3-cmp-tests', t: 2, src: 'rec', title: 'Four tests, four things that they show',
        say: 'Each test answers one question. Press Next to read what each test leaves open.',
        cols: ['Test', 'What it calls', 'It shows', 'It leaves open'],
        hl: 3,
        rows: [
          [TESTS[1].test, 'the function of the asset, with a fake context', 'the cleaning logic on the feed of day 3', 'that the assets are connected in the right order'],
          [TESTS[0].test, 'the check, with the raw feed', 'that the check fails on a repeat', 'that a failed check stops the run (only a run shows it)'],
          [TESTS[2].test, 'the whole graph, with a database in memory', 'the wiring, the names and the report of one run', 'that the real warehouse accepts the SQL'],
          [TESTS[3].test, 'the graph twice, with two resources', 'that the code does not hide a path', 'that the real credentials work']
        ],
        steps: [
          { upto: 2, say: 'The first two tests call a function. They are the cheapest, and they show the logic. They cannot see how Dagster connects the assets.' },
          { upto: 4, say: 'The last two tests run the graph. They show the wiring and the resource. None of the four tests proves that production works: the real warehouse and the real credentials need their own check.' }
        ]
      }),

      B.term({
        id: 'm3-term-cli', t: 2, src: 'rec', title: 'The command line: list, start, and what a start does',
        say: 'Dagster has a command line. I ran six commands on the file of mission 2. No web server and no daemon ran. Press Next.',
        lines: function () { return G.plain(X('dg_cli'), { d: 100 }); },
        after: 'The commands read the definitions and the stored state. `asset list` printed **' + CL.assets.length + '** assets. `job list` printed two jobs: `nightly`, which I defined, and `__ASSET_JOB`, which holds every asset. The schedule was **' + CL.schedule_before + '**, and `schedule start` changed it to **' + CL.schedule_after + '**. The sensor `partner_files_fixed` became **RUNNING** in the same way. `partner_files` stayed **STOPPED**, because I never started it. A start changes a stored switch and nothing else. Something has to read that switch every few seconds and call the tick: the daemon. It did not run here (documentation).',
        afterKind: 'tip',
        doneSay: 'A started schedule is a switch, and the daemon reads it.'
      }),

      B.decide({
        id: 'm3-dec-block', t: 2, src: 'rec', title: 'Decision: which checks stop the run?',
        scenario: 'The nightly job has five checks: no repeated order ids, no empty order id, the count of orders is within 40 percent of last week, revenue is not negative, and the partner file is less than 26 hours old. A failed check can stop the run or only report. What rule do you use?',
        opts: [
          { t: 'Block on a check when the next asset cannot be right without it. Only report the rest', d: 'Repeated ids, empty ids and negative revenue block, as in run 1: `daily_revenue` never sees a feed that gives it a wrong total. A busy day with 55 percent more orders loads and raises a warning.', lose: 'You must decide in advance which checks are facts and which are signals, and somebody must read the warnings.' },
          { t: 'Block on every check', d: 'Nothing wrong can pass.', lose: 'A holiday with twice the orders stops the run at 02:00. People learn to switch checks off, and then the important check is off too.' },
          { t: 'Report on every check and never block', d: 'No check can stop a run, so the nightly job always finishes.', lose: 'Run 2 of the recording: a failed check, `SUCCESS` and **' + n(CK.runs[1].cents) + '** cents for a day of **' + n(CK.real_cents) + '**. The warning is one line in a history that nobody opens.' },
          { t: 'Run the checks in a second job after the report is published', d: 'The nightly job stays small and fast.', lose: 'The report is already out with the wrong number when the check fails.' }
        ],
        pick: 0,
        why: 'A check should block when the next step cannot be right without it. Run 1 shows what blocking costs: the run is red and `clean_orders` is already written, so a person must act. Run 2 shows what reporting costs: a green run with a wrong total. A signal such as a 40 percent change is a question for a person, so report it and alert on it.',
        when: 'If a wrong number is cheap to fix and the report goes out next week, report-only checks with an alert are enough.'
      }),

      B.incident({
        id: 'm3-inc-green', t: 2, src: 'rec', title: 'Incident: the report says $163.00 and the till says $160.00', time: '09:20',
        alert: '**The revenue of March 3 is ' + G.usd(CK.runs[1].cents) + ' in the report. The cash count says ' + G.usd(CK.real_cents) + '.** Every run of the nightly job is green. The job has a check named `no_repeated_order_ids`.',
        clues: ['The run of March 3 ended with `SUCCESS`', 'The history of the check shows `no_repeated_order_ids` **failed** on March 3', 'The check is defined with `blocking=False` (recorded: run 2 did exactly this)', 'The partner feed of March 3 holds **' + D3.feed + '** rows for **' + D3.clean + '** order ids'],
        opts: [
          { t: 'Fix the cleaning step so that it drops repeated ids, rerun March 3, and make the check **blocking**', fb: '' },
          { t: 'Subtract ' + PLANT.amount_cents + ' cents from the report of March 3', fb: 'A manual fix hides the cause. The next repeated order goes into the next report in the same way.' },
          { t: 'Ask the partner to stop sending repeated orders, and run the job again', fb: 'The partner can improve its feed, but the job must survive a repeat. The cleaning step decides what a repeated id means.' },
          { t: 'Delete the check, because nobody reads it', fb: 'The check did its job: it saw the problem. What failed was the decision to let the run go on after it.' }
        ],
        best: 0,
        why: 'Run 2 of the recording is this incident: the check failed, the run was green, and the total was **' + n(CK.runs[1].cents) + '** cents. Run 3 is the repair: the cleaning step dropped the repeat, the check passed, and the total was **' + n(CK.runs[2].cents) + '**. A blocking check turns the next repeat into a red run at 02:00 instead of a wrong report at 09:20.',
        checks: [
          ['Open the history of the check', 'A failed check on the date of the wrong number is the first clue. The run list does not show it.'],
          ['Count rows and distinct ids in the feed', 'The feed of March 3 held ' + D3.feed + ' rows and ' + D3.clean + ' order ids.'],
          ['Fix the cleaning step, then rerun the day', 'A rerun of the day replaces the wrong total, because the write for a day is safe to repeat.'],
          ['Make the check blocking', 'The next time it fails, the run stops before `daily_revenue`.']
        ],
        tell: 'The report for March 3 is ' + PLANT.amount_cents + ' cents too high, because one order was in the partner feed twice and our cleaning step kept both. I am fixing the cleaning step, rerunning the day and making the check blocking, so a repeat stops the run at 02:00. Nothing else changed.',
        prevent: ['Make a check **blocking** when the next asset cannot be right without it', 'Alert on a failed check, because a green run hides it', 'Test the check with a feed that holds a repeat, as `test_check_sees_a_repeat` does']
      }),

      B.talk({
        id: 'm3-talk-docs', t: 3, src: 'docs', title: 'More about running Dagster for real: documentation',
        say: 'Four points that matter once the job runs in a deployment. None of them ran in the recording, so all of it comes from documentation and from reading the source of Dagster. Press Next for each.',
        items: [
          ['The web server and the daemon', 'A deployment runs two long programs. The web server shows the asset graph, the runs, the logs and the checks. The daemon evaluates schedules and sensors at their interval and launches queued runs and backfills. A schedule that shows RUNNING does nothing when the daemon is down.', 'No daemon, no ticks.', 'think'],
          ['Code locations', 'Your definitions live in a code location: a Python package that the web server and the daemon load. Several teams can ship several code locations to one instance. A change in one location does not restart the others.', 'One instance, many packages.', 'happy'],
          ['Executors and run launchers', 'A run executes its steps with an executor. The recordings used the in-process executor, so the steps ran one after another. The multiprocess executor runs steps in separate processes. A run launcher decides where the run itself starts: on the same machine, or in its own container.', 'Where the steps run is a setting.', 'think'],
          ['Check severity', 'A check result has a severity: ERROR is the default, WARN is the other. The code of Dagster 1.13.34 blocks only on a blocking check that fails with ERROR, and the message of run 1 says so: `blocking asset check failed with ERROR severity`. A failed check with WARN lets the run go on.', 'WARN never blocks.', 'cheer']
        ],
        cols: 2
      }),

      B.qa({
        id: 'qa-check', t: 1, tag: 'Dagster', secs: 90,
        q: 'What is an asset check in Dagster, and when should it block a run?',
        pts: ['A function that tests the value of an asset', 'It returns passed or failed, with numbers', 'Blocking stops the assets after it, not the asset itself', 'Block when the next asset cannot be right without it'],
        short: 'An **asset check** is a function that tests an asset after it is built. It returns passed or failed and some numbers, and Dagster stores the result next to the asset. My check counted the order ids of `clean_orders` and passed when no id appeared twice. One switch matters: `blocking`. With `blocking=True`, a failed check stops the assets after it. In my recording the check failed on day 3, the step of the check failed with `DagsterAssetCheckFailedError`, and `daily_revenue` never started. `clean_orders` was already written, because a check runs after its asset. With `blocking=False` the same failure only reported: the run ended in `SUCCESS`, and `daily_revenue` wrote **' + n(CK.runs[1].cents) + '** cents for a day of **' + n(CK.real_cents) + '**. I block when the next asset cannot be right without the check, such as repeated or empty ids. I only report on a signal that needs a person, such as a 40 percent change in orders.',
        fu: [['Does a check fix the data?', 'No. It only reports. Run 3 of the recording passed because the cleaning step dropped the repeat, not because of the check.'], ['What does the check see?', 'The value that the asset returned. The check function took `clean_orders` as an argument, in the same way as an asset does.']],
        trap: 'Saying that a check makes the data correct. A check measures. What a failure does is a separate decision.',
        real: 'Tell about a check that stopped a bad load, or a bad number that no check was watching.'
      }),

      B.qa({
        id: 'qa-green', t: 2, tag: 'Dagster', secs: 90,
        q: 'The job finished green and the numbers are wrong. How do you find the cause, and how do you stop it from happening again?',
        pts: ['Green means the code ran, not that the data is right', 'Compare with a source that you trust', 'Read the history of the checks', 'Fix the cause, rerun the day, make the check block'],
        short: 'Green says that every step returned. In my recording the run of March 3 ended in `SUCCESS` with **' + n(CK.runs[1].cents) + '** cents, and the real total was **' + n(CK.real_cents) + '**: one order of ' + PLANT.amount_cents + ' cents was in the feed twice, and the cleaning step kept both. I start with the history of the checks, because a check had **failed** and the run went on, since it was not blocking. Then I compare the feed with the table: ' + D3.feed + ' rows for ' + D3.clean + ' order ids. I fix the cause in the cleaning step, which now keeps the first copy of each id, and I rerun the day. After the fix the check passed and the total was ' + n(CK.runs[2].cents) + '. Last I make the check **blocking**, so the next repeat stops the run at 02:00 and does not reach a report at 09:00. I also add a test that gives the check a repeat, and an alert on failed checks.',
        fu: [['Why not fix the number by hand?', 'The cause stays, and the next repeated order goes into the next report.'], ['What if the check cannot be blocking?', 'Alert on a failed check, and put the alert in the morning routine of one named person. A report-only check without an alert is a line that nobody reads.']],
        trap: 'Blaming the partner. The partner sent a repeat, and the job has to survive a repeat.',
        real: 'Tell about a number that was wrong while every job was green, and who found it.'
      }),

      B.qa({
        id: 'qa-retry', t: 1, tag: 'Dagster', secs: 90,
        q: 'What does a retry policy do, and what must be true about the step that you retry?',
        pts: ['It runs the same step again after it raises', 'Each attempt runs the whole function', 'The step must be safe to repeat', 'Appends and sends are the usual traps'],
        short: 'A **retry policy** tells Dagster to run a step again when it raises, up to a number of times. My `raw_orders` had `max_retries=2`. The partner API answered 503 twice for March 4, so the log showed two `STEP_UP_FOR_RETRY` events and two `STEP_RESTARTED` events. The third attempt worked, and the instance counted **1** run in `SUCCESS`. The condition is that the step is **safe to repeat**, because each attempt runs the whole function from the top. In my second recording a load wrote its rows and then the confirmation to the partner failed once. The retry worked in both loads. The load that appended left **' + RE.append.rows + '** rows for a day of **' + RE.day_rows + '** orders. The load that deleted the day and wrote it in one transaction left **' + RE.replace.rows + '**. So I first make the write safe to repeat, and then I add the retry. I retry a call that fails for seconds. I do not retry a failure that a person must fix.',
        fu: [['How many retries do you set?', 'Two or three for a call to an API, with a delay between attempts (documentation). The recording used 2 and no delay, because the made-up API recovers on the third call.'], ['Does a retry show in the run list?', 'The run shows one entry. The retries are events inside the run, so read the log and alert on runs that retried many times.']],
        trap: 'Adding a retry to a step that appends. The retry works, and the table holds the day twice.',
        real: 'Describe a job that doubled data after a rerun, and how you made it safe.'
      }),

      B.qa({
        id: 'qa-test', t: 1, tag: 'Dagster', secs: 90,
        q: 'How do you test Dagster code?',
        pts: ['Call the asset function with a built context', 'Call the check with a bad input', 'Run the graph with dg.materialize', 'Swap the resource to stay off production'],
        short: 'I test at three sizes. The smallest calls the function of an asset with a fake context from `dg.build_asset_context()`. In my project the feed of March 3 has **' + D3.feed + '** rows, `clean_orders` returns **' + D3.clean + '**, and its metadata says that **' + D3.dups + '** duplicate was dropped. The second test calls the check with the same feed and expects **failed**: a check that never fails on a bad input protects nothing. The third test runs the whole graph with `dg.materialize` and a resource whose path is `:memory:`, so no file is written, and it asserts that the run succeeded and that the report starts with the right day. A fourth test runs the graph with two resources and checks that each wrote its own file, so the asset code hides no path. All **' + TESTS.length + '** passed in my recording, with no server. None of them proves that production works: the real warehouse and the real credentials need their own check.',
        fu: [['Do you need a Dagster server for tests?', 'No. The four tests ran in plain Python, with no server and no daemon.'], ['What do you replace in a test?', 'The resource, not the asset. That keeps the asset code the same in tests and in production.']],
        trap: 'Testing only the pure function and never the wiring. A wrong argument name connects the wrong assets, and only a run shows it.',
        real: 'Tell about a pipeline bug that a test caught, or one that a test could not have caught.'
      }),

      B.qa({
        id: 'qa-deploy', t: 2, tag: 'Dagster', secs: 90, src: 'docs',
        q: 'What do the Dagster web server and the daemon do, and what happens when the daemon stops?',
        pts: ['The web server shows assets, runs and checks', 'The daemon evaluates schedules and sensors', 'It also launches queued runs and backfills', 'A schedule that shows RUNNING does nothing without it'],
        short: 'This answer comes from the documentation. I did not run the web server or the daemon. The **web server** is the screen: the asset graph, the run list, the logs, the checks and the button that starts a run. The **daemon** is a separate program that does the background work. It evaluates every schedule and sensor at its interval, which is the tick of my recordings, and it launches queued runs and backfills. In my recording I called each tick by hand, and `dagster schedule start` only changed the stored state from `' + CL.schedule_before + '` to `' + CL.schedule_after + '`. When the daemon stops, a schedule that shows `RUNNING` does nothing: no tick, no run, no error. So I monitor the daemon, and I alert on a day with no materialization by a fixed hour. That alert catches a stopped daemon, a skipped file and a failed run alike.',
        fu: [['Where does the history live?', 'In the instance, a database of runs and events. The recording used SQLite files in one folder. A deployment uses a server database such as Postgres (documentation).'], ['What is a code location?', 'A Python package with your definitions. The web server and the daemon load it (documentation).']],
        trap: 'Saying that a started schedule means a running pipeline. A schedule is a switch, and the daemon reads it.',
        real: 'Tell about a scheduler or an agent that stopped without an error, and how you noticed.'
      }),

      B.recap({
        id: 'm3-recap', n: 3, badge: 'Trust Builder', color: '#0F766E',
        pts: [
          'A **check** returns passed or failed for an asset. In run 1 it was blocking: `clean_orders` was written, the check failed, and `daily_revenue` **never started**.',
          'A check that only reports left a green run with **' + n(CK.runs[1].cents) + '** cents for a day of **' + n(CK.real_cents) + '**. Run 3 fixed the cleaning step, and the total was ' + n(CK.runs[2].cents) + '.',
          'A **retry policy** runs the whole function again. `raw_orders` failed twice and worked on the third attempt: **1** run, `SUCCESS`.',
          'A load that appended and was retried left **' + RE.append.rows + '** rows for **' + RE.day_rows + '** orders. The load that replaced the day left **' + RE.replace.rows + '**.',
          'The **' + TESTS.length + '** tests passed with no server: call the function, call the check, run the graph in memory, swap the resource.'
        ],
        lines: [
          'I can say what a blocking check stops, and what it leaves behind.',
          'I can say why a retried step must be safe to repeat.',
          'I can test an asset, a check and a graph without a server.'
        ]
      })
    ]
  });
})();
