/* Mission 4: defend it. The talk track and the questions that a reviewer asks about this pipeline. Every number is from the recording of the real runs. */
(function () {
  var B = LAB.b, G = LAB.get;
  var C = G.counts, X = G.text, n = G.n, M = function (k) { return G.meta(k); };
  var RUNS = C('runs'), D1 = RUNS.day1, F3 = RUNS.day3_fail, X3 = RUNS.day3_fix, BF = RUNS.backfill2, A1 = C('after_day1'), A2 = C('after_day2'), AF = C('after_failed_day3'), A3 = C('after_day3'), FG = C('first_gate'), T = C('tests');
  G.expect(T.passed === 5, 'the five tests of the shop pass');

  var ZU = C('zone').unpinned, ZU_REV = ZU.orders_daily.reduce(function (a, r) { return a + r[3]; }, 0), ZU_TRUE = ZU.from_orders.reduce(function (a, r) { return a + r[2]; }, 0);
  G.expect(ZU_REV - ZU_TRUE === 54100, 'the mart on the Chicago clock without the setting is 54,100 cents above the orders');

  /* The coding round: one gate that is right and six that are not, run on nine stand-in warehouses and two clocks (js/round.js). Nothing in it ran dlt, dbt or Airflow. */
  var RD = G.round, SOL = RD.file('solution'), STARTER = RD.file('starter'), NAMES = RD.names(), P = RD.probe(), CASE = {};
  RD.cases().forEach(function (c) { CASE[c.id] = c; });
  var WRONG_AT = {
    run_day: ['backfill'], newest_day_only: ['behind'], plain_cast: ['backfill'], tolerance: ['cent'],
    forgets_refunds: ['day2', 'day3', 'backfill'], stops_at_first: ['behind', 'duplicate', 'lost', 'cent']
  };
  function runOf(gate, caseId, clock) { return RD.checks(gate).filter(function (r) { return r.case === caseId && r.clock === clock; })[0]; }
  function failLines(run) { return run.lines.filter(function (l) { return /^FAIL/.test(l); }); }
  function checkNo(line) {
    for (var i = 0; i < NAMES.length; i++) if (line.indexOf('FAIL ' + NAMES[i] + ':') === 0) return i + 1;
    throw new Error('no check matches ' + line);
  }
  function andList(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
  G.expect(RD.checks('solution').length === 18 && RD.failed('solution').length === 0, 'the solution is right on all nine cases and both clocks');
  G.expect(RD.order().length === 7 && RD.cases().length === 9 && NAMES.length === 6, 'seven gates, nine cases and six checks');
  G.expect(Object.keys(WRONG_AT).every(function (k) { return JSON.stringify(RD.failedCases(k)) === JSON.stringify(WRONG_AT[k]); }), 'each wrong gate fails the cases that the lesson names');
  G.expect(RD.failed('plain_cast').length === 1 && RD.failed('plain_cast')[0].clock === 'Chicago', 'the plain cast is wrong on the Chicago clock only');
  G.expect(RD.cases().every(function (c) { return JSON.stringify(failLines(runOf('solution', c.id, 'UTC')).map(checkNo)) === JSON.stringify(c.fails); }), 'the solution fails the checks that the table of cases names');
  G.expect(/check 2 /.test(runOf('stops_at_first', 'duplicate', 'UTC').said) && /check 3 /.test(runOf('stops_at_first', 'behind', 'UTC').said), 'the gate that stops at the first FAIL leaves out check 2 in the duplicate case and check 3 in the case of a load that did not happen');
  G.expect(P.Chicago.plain === '2026-03-02' && P.UTC.plain === '2026-03-03' && P.Chicago.utc === '2026-03-03' && P.UTC.utc === '2026-03-03', 'a plain cast gives day 2 on the Chicago clock, and a cast in UTC gives day 3 on both clocks');
  G.expect(CASE.backfill.facts.raw_rows === 255 && CASE.day2.facts.shop_orders === 230 && CASE.backfill.run === 2 && CASE.backfill.holds === 3, 'the backfill runs day 2 on a warehouse of 255 orders, and the shop of day 2 has 230');
  G.expect(CASE.cent.fails.join() === '3,6' && CASE.stale.fails.join() === '6' && CASE.duplicate.fails.join() === '1,3,4,6' && CASE.lost.fails.join() === '2,3,4,6', 'the checks that each break fails');

  var QA = [['qa-walk', 1], ['qa-merge', 1], ['qa-tests', 1], ['qa-orch', 1], ['qa-backfill', 1], ['qa-failclosed', 2], ['qa-gate', 2], ['qa-scale', 2], ['qa-monitor', 2], ['qa-timezone', 2], ['qa-change', 2]];

  LAB.addChapter({
    id: 'm4', n: 4, title: 'Defend it', short: 'Defend', blurb: 'The two-minute story, the questions of a review, and what you would change', minutes: 28,
    focus: ['mon'],
    goals: [
      'Tell the project in **two minutes**, with numbers that you ran.',
      'Answer the **questions of a review**: design, failure, backfill, scale.',
      'Say what you would **change**, and what the project does **not** cover.',
      'Keep a **one-page review** of the pipeline.'
    ],
    say: 'A project is only worth what you can defend. This mission is the interview: the story in two minutes, the questions that a reviewer asks, and the honest list of what the project does not do. Every number below came from a run.',
    scenes: [
      B.talk({
        id: 'm4-story', t: 1, src: 'rec', title: 'The project in two minutes',
        say: 'Five parts, one idea each. Say them out loud, and use the numbers.',
        items: [
          ['The problem', 'Brewline\'s orders live in a shop system. The data team needs them in a warehouse every day, **without duplicates, with the history of changes, and with a way to know that the numbers are right**.', 'Say what the readers need.'],
          ['The design', '**dlt** loads the shop incrementally, with a **cursor, a lookback of one hour and a merge** on the id. **dbt** builds the models and runs **14 tests**. A **gate** compares the warehouse with the shop. **Airflow** runs the four steps in order, and **publishes only after the gate**.', 'Four steps, one idea each.'],
          ['The proof', 'I ran it for real through Airflow: day 1 loaded **' + n(A1.raw_orders) + '** orders and passed **' + D1.dbt.PASS + '** of **' + D1.dbt.TOTAL + '** checks. A repeat of a day wrote **0** rows. A backfill passed the gate.', 'Numbers that you ran.'],
          ['The failure', 'On day 3 a product had **no price**. A dbt test failed, **' + F3.dbt.SKIP + '** nodes were skipped, the readers kept day 2, and **one line in the seed plus a rerun** fixed it. The marts then held **' + n(A3.fct_orders) + '** orders, equal to the shop.', 'A failure that you caused and fixed.'],
          ['The honest part', 'My first gate **failed a good backfill**, because it compared with the wrong day. It runs on DuckDB and not on a cloud warehouse, **no alert is built**, and Airflow ran as a test command. I would add the alert first.', 'What is missing, said first.']
        ],
        cols: 1
      }),

      B.cmp({
        id: 'm4-covered', t: 1, src: 'rec', title: 'What the project covers, and what it does not',
        say: 'A reviewer will ask about the edges of the project. Press Next to see where they are.',
        cols: ['Topic', 'In the project', 'Status'],
        hl: 1,
        rows: [
          ['Incremental, repeatable load', 'A cursor, a lookback and a merge. A repeat wrote 0 rows', 'Run'],
          ['Tests and a gate', '14 dbt tests, a singular test, a gate against the source, 5 pytest tests', 'Run'],
          ['A failure and a backfill', 'Day 3 failed closed and was fixed. Day 2 was backfilled', 'Run'],
          ['Deletes in the source', 'The shop never deletes. A cursor cannot see a delete', 'Not covered'],
          ['A cloud warehouse', 'DuckDB stands in. Costs, clustering and roles do not exist here', 'Stand-in'],
          ['Alerts, secrets, CI', 'No alert channel, no secrets backend, a CI sketch that did not run', 'Not covered']
        ],
        steps: [
          { upto: 3, say: 'The first three rows are what the project **proves**. Each one has a run behind it.' },
          { upto: 6, say: 'The last three are what a production version adds. Say them **before** the reviewer does: a gap that you name is a plan, and a gap that is found is a flaw.' }
        ]
      }),

      B.qa({
        id: 'qa-walk', t: 1, tag: 'Project', secs: 90,
        q: 'Walk me through your pipeline, from the source to the reader.',
        pts: ['Four steps in order', 'Incremental and repeatable load', 'Tests and a gate', 'Publish last'],
        short: 'It runs once a day for one day of data, in **four steps** under Airflow. **dlt** reads the shop API with a **cursor**, a lookback of one hour and a **merge** on the order id, so a repeat changes nothing: day 1 wrote **' + n(A1.raw_orders) + '** orders and a repeat of a day wrote **0** rows. **dbt** builds staging views and marts and runs **14 tests**: keys, values, relationships, a price for every product, and the totals adding up. A **gate** compares the warehouse with the shop: rows against distinct ids, orders, revenue. Only then are the marts **published** as Parquet. If a step fails, the steps after it do not run, and the readers keep the previous day.',
        fu: [['Where is the history of a changed store?', 'A dbt snapshot: store 4 has two rows after the rename.'], ['What would you add first?', 'A failure alert and a freshness check.']],
        trap: 'Describing tools instead of guarantees.',
        real: 'Walk through a pipeline that you own.'
      }),

      B.qa({
        id: 'qa-merge', t: 1, tag: 'Project', secs: 60,
        q: 'Why a cursor, a lookback and a merge together?',
        pts: ['Cursor: read less', 'Lookback: late changes', 'Merge: a repeat is harmless', 'The gaps: deletes'],
        short: 'Each one covers a hole in the others. The **cursor** on `updated_at` reads only what changed: day 2 wrote **60** rows and not 230. The **lookback** of one hour reads a little before the cursor, so a change that arrives late is still seen. The lookback means rows are read **twice**, so the **merge** on the id is what makes that harmless: with append the bug hunt left **209** rows for **200** orders. A repeat of a whole day wrote **0** rows. The hole that remains is **deletes**: a cursor never sees one, and the shop never deletes. For a source that deletes I would use a soft-delete flag or change capture.',
        fu: [['What if updated_at is not reliable?', 'A lookback helps, and a nightly comparison of counts and ids catches the rest.'], ['Why one hour?', 'It is a choice that balances late changes against reading more. I did not tune it.']],
        trap: 'Using a cursor with append.',
        real: 'Describe an incremental load that you made repeatable.'
      }),

      B.qa({
        id: 'qa-tests', t: 1, tag: 'Project', secs: 60,
        q: 'How do you test this pipeline?',
        pts: ['dbt tests on the data', 'A singular test for the money', 'A gate against the source', 'pytest for the rules'],
        short: 'Four layers. **dbt tests** check the shape: unique and not-null keys, accepted statuses, and relationships from orders to stores and from lines to priced products. A **singular test** checks the money: the total of an order equals the total of its lines. A **gate** outside dbt compares the warehouse with the **source**, which dbt cannot see. And **pytest** tests the rules of the shop and its contract with the price seed: **' + T.passed + '** tests. The tests earn their place by failing: the price test stopped day 3, the unique and singular tests failed with **134** and **335** rows when a join multiplied the orders, and the gate once failed a backfill for a bad reason, which I fixed.',
        fu: [['What would you add?', 'A test on freshness, and a contract on the columns of the marts.'], ['Do tests run in CI?', 'A workflow is sketched, and it did not run.']],
        trap: 'Saying "we have tests" without saying what they caught.',
        real: 'Describe a test that stopped a bad release.'
      }),

      B.qa({
        id: 'qa-backfill', t: 1, tag: 'Project', secs: 60,
        q: 'How do you backfill, and how do you know it is safe?',
        pts: ['Run the day again', 'The load is idempotent', 'The gate compares with the right day', 'Prove it'],
        short: 'I run the DAG again for the old date. It is **safe** because the load is **idempotent**: a merge on the id and a cursor, so a backfill of day 2 after day 3 wrote **0** rows and the table stayed at **' + n(C('after_backfill').raw_orders) + '** orders. dbt rebuilt the models and passed **' + BF.dbt.PASS + '** of **' + BF.dbt.TOTAL + '**. I know it is safe because the **gate** passed all **6** checks. My first gate failed this backfill, because it compared with the shop of the day of the run, and the warehouse was already at day 3: I changed it to compare with the **newest day** in the warehouse. A backfill that must **re-read** old data would need a window, which I did not build.',
        fu: [['What if the source fixed old data?', 'A window with an end value and a merge, as in the ingestion course.'], ['Can two backfills run at once?', 'No: `max_active_runs` is 1 for one DuckDB file.']],
        trap: 'Saying it works without a repeat to prove it.',
        real: 'Describe a backfill that went wrong.'
      }),

      B.qa({
        id: 'qa-failclosed', t: 2, tag: 'Project', secs: 60,
        q: 'A test fails at 3 a.m. What happens, and why do you not publish anyway?',
        pts: ['dbt skips the dependents', 'The gate and publish do not run', 'Stale beats wrong', 'Someone must be told'],
        short: 'The run **fails closed**. On day 3 the test that every line has a priced product failed: dbt **skipped ' + F3.dbt.SKIP + '** nodes (the order marts and their tests), the gate and the publish step showed **not run**, and the readers kept day 2 while the raw table held **' + n(AF.raw_orders) + '** orders and the marts **' + n(AF.fct_orders) + '**. I do not publish anyway because a **stale** mart is a known problem and a **wrong** mart is a decision that someone makes for the readers without telling them. The fix was one line in the seed and a rerun, and then the marts caught up. The gap is **telling people**: I built no alert, and I would add a failure callback and a freshness check first.',
        fu: [['What if the stale data hurts more?', 'Agree a rule in advance with the owner of the dashboard: publish with a marked warning for that one case.'], ['Why were dim_store and the snapshot still updated?', 'They do not depend on the failing test. That partial update is a trade-off of `dbt build`.']],
        trap: 'Disabling the test to make the run green.',
        real: 'Describe a failure that you let stop the line.'
      }),

      B.qa({
        id: 'qa-scale', t: 2, tag: 'Project', secs: 60,
        q: 'What changes at a hundred times the data and a real warehouse?',
        pts: ['The load and the lookback', 'Incremental models', 'Warehouse costs', 'Orchestration'],
        short: 'The design holds and the details change. The **load** stays incremental, with a merge: at that size the lookback window and the page size matter, and I would measure them, since I measured nothing here. The big model, `orders_daily`, is already **incremental** with a key. On a **cloud warehouse** the SQL is plain and ports, and the new questions are **cost** (what each run scans), **clustering**, roles and a service account for the load. The **gate** must compare counts and sums without scanning the whole table. And Airflow becomes a **deployed** service with workers, secrets and alerts. I did not run any of this: DuckDB on one file was the stand-in, and the DAG ran as a test command.',
        fu: [['Where would it break first?', 'The single DuckDB file writer: it allows one run at a time.'], ['Would you keep dlt?', 'Yes, for sources without a connector. For common sources I would consider a managed service.']],
        trap: 'Claiming a scale that you did not test.',
        real: 'Describe a pipeline that you moved to a bigger system.'
      }),

      B.qa({
        id: 'qa-monitor', t: 2, tag: 'Project', secs: 60,
        q: 'How would you monitor it, and who gets paged?',
        pts: ['A failed run', 'Freshness', 'Gate failures', 'The owner and the channel'],
        short: 'Three signals. A **failed run**: a failure callback sends the failing step and the failing lines to the team channel. **Freshness**: one query on the newest date in the marts, alerting when it is more than a day old, which would have caught the silence after day 3. And the **gate**, whose FAIL lines say exactly what disagrees: rows against ids, orders, revenue. The **owner of the pipeline** gets the message, and the dashboard shows the **age of its data**. I built none of this: the failed run is the only signal in the project, and the README says so. A gate that cries wolf is as bad as no gate, which my first version showed.',
        fu: [['Page or message?', 'A message in working hours for a stale mart, a page only when a deadline is at risk.'], ['What is a good SLA?', 'The one that the readers asked for, and measured.']],
        trap: 'Alerting on everything.',
        real: 'Describe an alert that you tuned.'
      }),

      B.qa({
        id: 'qa-timezone', t: 2, tag: 'Project', secs: 60,
        q: 'The same pipeline gives different numbers on two machines. Where do you look first, and how do you stop it?',
        pts: ['The clock', 'A cast of a timestamp to a date', 'The incremental window', 'Pin the zone, test two'],
        short: 'I start with what differs between the machines, and the **clock** is the first suspect. In this project a laptop in **Chicago** failed the gate on day 3. dbt passed **22** of **22** and the raw table matched the shop, so only the daily mart was wrong: **' + n(ZU_REV - ZU_TRUE) + '** cents too high. A cast from a timestamp with a time zone to a date uses the time zone of the **session**, so the early orders of 1 March landed on 28 February, and the incremental model never rebuilt that date: **5** orders were counted twice. The fix was one line in the dbt profile, `TimeZone: UTC`. The gate had the same plain cast, so it takes its dates in UTC now too. I ran the three days again on the Chicago clock to prove it: the mart equals the UTC mart, and all **6** checks pass. To keep it fixed I would run the tests in **two time zones**.',
        fu: [['Why UTC and not the time zone of the business?', 'Store the instant in UTC. A report for a business in one time zone may need local dates, and then I convert at the edge, on purpose, and test it.'], ['What about daylight saving?', 'A local day can have 23 or 25 hours. The recording ran in March before the change of clock, so it says nothing about it.']],
        trap: 'Saying "we store everything in UTC" and never saying where the cast to a date happens.',
        real: 'Describe a bug that appeared on one machine, one region or one time zone.'
      }),

      B.qa({
        id: 'qa-change', t: 2, tag: 'Project', secs: 60,
        q: 'What would you change if you built it again?',
        pts: ['An alert first', 'Deletes', 'A window for backfills', 'CI that runs'],
        short: 'Four things, in this order. **First the alert**: a failure callback and a freshness check, because a pipeline that fails closed in silence is half finished. **Second, deletes**: the shop never deletes, and a real one will, and a cursor cannot see it, so I would add a soft-delete flag or change capture. **Third, a real backfill**: a window with an end value, so that old data can be **re-read** and not just re-run. **Fourth, CI that runs**: the workflow is only a sketch, and the tests should block a pull request. I would also **measure** the lookback and the cost on a real warehouse, because I measured neither. And I would write the gate\'s test on a backfill **before** the first backfill, not after.',
        fu: [['What would you keep?', 'The merge, the tests that fail closed, and the gate against the source.'], ['What did you learn from the first gate?', 'A check needs its own tests, on the awkward cases: a backfill and a repeat.']],
        trap: 'Saying that nothing needs to change.',
        real: 'Describe a decision that you would take differently.'
      }),

      B.challenge({
        id: 'm4-ch', t: 1, title: 'Coding round: write the quality gate', file: 'my_gate.py', lang: 'python',
        say: 'Coding round. Write the gate on paper, or say it out loud, before you open a hint. The solution comes with what a checker said about it on nine cases and two clocks.',
        q: 'The gate is the step between dbt and the publish: it compares the warehouse with the shop, and it stops the run when they disagree. **Write** it as a Python function `run(day, warehouse)` for the DuckDB file at `warehouse`. `day` is the day of the run, and `shop_api.orders_on(day)` returns the orders of the pretend shop as of that day, as a dict from the id to the order (`status`, `total_cents`, `updated_at`).\n\n' +
          'Run these **six checks**, in this order. Print **one line for each**: `PASS name: got`, or `FAIL name: got (expected want)`, with the name that is given here.\n\n' +
          '- **1** `' + NAMES[0] + '`: the rows of `raw.orders` equal its distinct ids.\n' +
          '- **2** `' + NAMES[1] + '`: the distinct ids of `raw.orders` equal the orders of the shop.\n' +
          '- **3** `' + NAMES[2] + '`: the sum of `total_cents` in `raw.orders` equals the sum in the shop.\n' +
          '- **4** `' + NAMES[3] + '`: the rows of `fct_orders` equal the orders of the shop.\n' +
          '- **5** `' + NAMES[4] + '`: the sum of `total_cents` in `fct_orders` equals the sum in `raw.orders`.\n' +
          '- **6** `' + NAMES[5] + '`: the sum of `revenue_cents` in `orders_daily` equals the sum of `total_cents` in the shop, without the REFUNDED orders.\n\n' +
          'Print all six lines even when one check fails, and **return True** only when all six pass. Two cases are easy to get wrong. A **backfill** runs an old day after a newer one was loaded, so the warehouse is ahead of the day of the run, and a good backfill must pass. And the gate has to say the same on a laptop in any **time zone**: the checker runs every case on a UTC clock and on a Chicago clock.',
        data: [
          { name: 'raw.orders (3 of ' + n(RD.sample('raw.orders').total) + ' rows, as of day 3)', cols: RD.sample('raw.orders').cols, rows: RD.sample('raw.orders').rows },
          { name: 'main.fct_orders (3 of ' + n(RD.sample('main.fct_orders').total) + ' rows, as of day 3)', cols: RD.sample('main.fct_orders').cols, rows: RD.sample('main.fct_orders').rows },
          { name: 'main.orders_daily (all ' + RD.sample('main.orders_daily').total + ' rows, as of day 3, without refunded orders)', cols: RD.sample('main.orders_daily').cols, rows: RD.sample('main.orders_daily').rows },
          {
            name: 'The nine cases that the checker runs, each on a UTC clock and a Chicago clock', mono: false, cols: ['Case', 'Day of the run', 'The warehouse is at day', 'What it holds', 'A right gate fails check'],
            rows: RD.cases().map(function (c) { return [c.title, String(c.run), String(c.holds), c.what, c.fails.length ? andList(c.fails.map(String)) : 'none, and returns True']; })
          }
        ],
        starter: STARTER,
        hints: [
          'Build the six checks as a **list** of `(name, got, want)` first, and print the whole list in a loop afterwards. A gate that returns at the first failure leaves out the lines of the other checks, and the checker wants all six.',
          'Which shop do you compare with? In a backfill the run is for day 2 and the warehouse holds day 3. The shop of day 2 has fewer orders than the warehouse, so a good run would fail. Compare with the shop as of the **later** of the day of the run and the newest day in the warehouse: `max(day, newest)`.',
          'Find the newest day with one query, `select max(cast(timezone(\'UTC\', updated_at) as date)) from raw.orders`, and turn the date into a day number with `(newest - shop_api.DAY1.date()).days + 1`.',
          'Take the date **in UTC**. The shop counts days in UTC, and a cast without `timezone(\'UTC\', ...)` uses the time zone of the machine. On a laptop in Chicago the newest orders get the date of day 2, and the gate compares with the wrong shop.'
        ],
        sol: SOL,
        solSay: 'Compare it with your own. The pieces that matter: a list of checks, the later of two days, the date in UTC, and one verdict at the end. Your syntax can differ.',
        res: {
          msg: 'nine cases on two clocks, run by round/roundlib.py with DuckDB ' + RD.meta('duckdb') + '. Nothing ran dlt, dbt or Airflow', mono: false,
          cols: ['Case', 'The solution returned', 'Lines that FAIL', 'The first FAIL line says'],
          rows: RD.cases().map(function (c) {
            var run = runOf('solution', c.id, 'UTC'), bad = failLines(run);
            return [c.title, run.returned ? 'True' : 'False', bad.length ? bad.map(checkNo).join(', ') : 'none', bad.length ? 'check ' + checkNo(bad[0]) + ': ' + bad[0].replace(/^FAIL .*: (\S+ \(expected \S+\))$/, '$1') : 'six PASS lines'];
          })
        },
        expl: [
          '**Collect, then print.** The six checks go into a list, and a loop prints it. A gate that returns at the first FAIL has the right verdict and leaves out lines: with an order loaded twice it prints no line for check 2, and when the load did not happen it prints none for check 3. Whoever is on call needs every failing check from one run.',
          '**Compare with the right day.** In the backfill the run is for day 2 and the warehouse holds day 3: **' + n(CASE.backfill.facts.raw_rows) + '** orders, where the shop of day 2 has **' + n(CASE.day2.facts.shop_orders) + '**. A gate that compares with the day of the run fails a good backfill, as the first version of the project did. A gate that looks only at the newest day in the warehouse passes the run where the load did not happen, because the warehouse is at day 2 and agrees with itself. `max(day, newest)` handles both.',
          '**Take the date in UTC.** `cast(updated_at as date)` uses the time zone of the machine. On the Chicago clock the newest date in the warehouse is **' + P.Chicago.plain + '** and not **' + P.Chicago.utc + '**, so a gate with a plain cast believes that the warehouse is at day 2 and fails a good backfill. The checker runs every case on a UTC clock and on a Chicago clock to catch this.',
          '**Each break fails different checks.** An order loaded twice fails checks ' + andList(CASE.duplicate.fails) + '. An order lost fails ' + andList(CASE.lost.fails) + '. One cent fails only ' + andList(CASE.cent.fails) + '. A mart that is behind fails only ' + andList(CASE.stale.fails) + ', which is why that check stands alone.',
          'The checker does not read your code. It runs `run()` in a new process for each of the **9** cases on **2** clocks, reads what it printed and what it returned, and compares both with what a right gate says, so any gate that behaves correctly passes. It also ran **six other gates**: each fails the cases that it should, and the one with a plain cast is right on a UTC clock and wrong on the Chicago clock.'
        ],
        cx: 'Each check is one aggregate over one table, so the gate reads `raw.orders` three times and each mart once. At this size that costs nothing. At a hundred times the data, put the three aggregates over `raw.orders` into one query, and ask the source for a count and a sum for the day. The pretend shop returns every order, and a real source would not.'
      }),

      B.term({
        id: 'm4-ch-run', t: 1, src: 'rec', title: 'The checker on a gate that casts the date plainly',
        say: 'This gate is the solution with one line changed. It passes every case on a UTC clock. Read what the checker says about the Chicago clock.',
        lines: function () { return G.plain(RD.cli('plain_cast')); },
        after: 'The change is **one line**: this gate takes the newest date with `cast(updated_at as date)`, and the solution takes it with `timezone(\'UTC\', updated_at)`. On a UTC clock both give **' + P.UTC.plain + '**. On the Chicago clock the plain cast gives **' + P.Chicago.plain + '**, so the gate believes that the warehouse is at day 2 and compares it with the **' + n(CASE.day2.facts.shop_orders) + '** orders of that day, while it holds **' + n(CASE.backfill.facts.raw_rows) + '**. Only the backfill shows it: in every other case the run is for the newest day or a later one, and `max` takes it.',
        afterKind: 'warn',
        doneSay: 'A gate has to say the same thing on every machine.'
      }),

      B.cmp({
        id: 'm4-ch-cmp', t: 2, src: 'rec', title: 'Six other gates, and what the checker said',
        say: 'A checker that never failed would prove nothing, so I ran six other gates through it. Each one is the solution with one change. Press Next.',
        cols: ['The change', 'Cases that it gets wrong', 'What the checker said first'],
        hl: 2,
        rows: RD.order().slice(1).map(function (k) {
          var NAME = {
            run_day: 'Compares with the shop of the day of the run',
            newest_day_only: 'Compares with the newest day in the warehouse, and ignores the day of the run',
            plain_cast: 'Takes the newest date with a plain cast',
            tolerance: 'Lets the revenue differ by up to one dollar',
            forgets_refunds: 'Counts the refunded orders in the mart',
            stops_at_first: 'Returns at the first check that fails'
          }[k];
          var clocks = {};
          RD.failed(k).forEach(function (r) { (clocks[r.case] = clocks[r.case] || []).push(r.clock); });
          var cases = RD.failedCases(k).map(function (id) { return CASE[id].title + (clocks[id].length === 1 ? ' (on the ' + clocks[id][0] + ' clock only)' : ''); });
          return [NAME, cases.join(', '), RD.failed(k)[0].said];
        }),
        steps: [
          { upto: 2, say: 'The first two compare with the **wrong day**. The day of the run fails a good backfill: the warehouse holds **' + n(CASE.backfill.facts.raw_rows) + '** orders and the shop of day 2 has **' + n(CASE.day2.facts.shop_orders) + '**. The newest day of the warehouse alone passes a load that did not happen, because the warehouse is still at day 2 and agrees with itself. The solution takes the later of the two.' },
          { upto: 4, say: 'The next two are about **numbers**. A plain cast gives another date on a machine in Chicago, so this gate passes on UTC and fails the backfill there. A tolerance of one dollar lets an order that is **one cent** off pass: the gate returns True when it must return False.' },
          { upto: 6, say: 'The last two are about the **mart** and the **report**. The mart leaves out refunded orders, so a gate that counts them fails every good run from day 2 on. A gate that returns at the first FAIL has the right verdict and leaves out the lines of the later checks, and those lines are what someone on call reads.' }
        ]
      }),

    ].concat(B.mockRound(QA.map(function (x) { return x[0]; }), QA.map(function (x) { return x[1]; }))).concat([
      LAB.pack({
        id: 'brewline-elt', dir: 'brewline-elt', title: 'Brewline orders: a daily ELT pipeline (practice project)',
        decision: 'a merge on the order id with a lookback of one hour, or a gate that compares the warehouse with the shop.',
        incident: 'Day 3 failed. Which step stopped, what did the readers still see, and how old was it?',
        versions: 'dlt ' + LAB.real.meta.dlt + ', dbt ' + LAB.real.meta.dbt + ', Airflow ' + LAB.real.meta.airflow + ' and DuckDB ' + LAB.real.meta.duckdb,
        model: [['raw.orders', 'an order of the shop', 'id', 'the order as it was loaded, merged on the id'], ['stg_orders', 'an order', 'order_id', 'clean names and types, and the day in UTC'], ['stg_order_lines', 'a line of an order', 'order_id, line_no', 'product and quantity'], ['fct_orders', 'an order', 'order_id', 'store, region, status, total, and the total of its lines'], ['dim_store', 'a store', 'store_id', 'name and region'], ['orders_daily', 'a day in a region', 'updated_date, region', 'orders and revenue, without refunds']],
        run: LAB.real.text['run.day3_fail'] + '\n\n' + LAB.real.text['run.day3_fix']
      }),
      B.cheat({
        id: 'm4-cheat', t: 1, src: 'rec', title: 'One page to review',
        say: 'This is your last-minute review. The numbers come from the real runs with dlt ' + M('dlt') + ', dbt ' + M('dbt') + ' and Airflow ' + M('airflow') + '. Take a screenshot or print the page.',
        sections: [
          { h: 'The design', items: ['**dlt**: cursor on `updated_at`, lookback of one hour, **merge** on the id. A repeat of a day wrote **0** rows', '**dbt**: staging views, marts, **14 tests**, a singular test for the money, an incremental mart with a key, a snapshot for the history of a store', '**Gate** against the shop, then **publish**. **Airflow**: load, build, gate, publish, one run at a time'] },
          { h: 'The runs', items: ['Day 1: **' + n(A1.raw_orders) + '** orders, **' + D1.dbt.PASS + '** of **' + D1.dbt.TOTAL + '** checks. Day 2: **60** rows written, **' + n(A2.raw_orders) + '** orders', 'Day 3 failed: **' + F3.dbt.PASS + '** pass, **' + F3.dbt.ERROR + '** error, **' + F3.dbt.SKIP + '** skipped. Raw **' + n(AF.raw_orders) + '**, marts **' + n(AF.fct_orders) + '**', 'After the fix: **9** rows written, marts **' + n(A3.fct_orders) + '**. Backfill of day 2: **0** rows, all **6** gate checks passed'] },
          { h: 'What the bug hunts showed', items: ['Append with a lookback: **209** rows for **200** orders', 'A join to the lines: **401** rows for **200** orders, **134** duplicated ids, **335** wrong totals', 'An incremental model with no key: **12** rows for **6** after a rerun', 'The first gate failed **' + FG.lines.filter(function (l) { return /^FAIL/.test(l); }).length + '** of **6** checks on a good backfill'] },
          { h: 'The coding round: the gate', items: ['Six checks **in order**, one line for each: `PASS name: got` or `FAIL name: got (expected want)`. Return True only when all six pass', 'Compare with the shop as of the **later** of the day of the run and the newest day in the warehouse: a backfill must pass, and a load that did not happen must fail', 'Take the date **in UTC**: a plain cast uses the time zone of the machine', 'Print all six lines before you return: whoever is on call needs every failing check'] },
          { h: 'Not covered (say it first)', items: ['No alert channel, no secrets backend, no CI that ran, Airflow as a test command only', 'DuckDB for a warehouse. Deletes never happen in the pretend shop', 'Nothing was timed, and no cost was measured'] }
        ]
      }),

      B.recap({
        id: 'm4-recap', n: 4, badge: 'Defender', color: '#334155',
        pts: [
          'You tell the project in **two minutes**: the problem, the design, the proof, the failure and the honest part.',
          'You say what each choice **guarantees**: the merge makes a repeat harmless, the tests fail closed, the gate compares with the source.',
          'You back each claim with a **number that you ran**: ' + n(A3.fct_orders) + ' orders, 22 checks, 0 rows on a repeat, 7 skipped nodes.',
          'You name the **gaps** before the reviewer does: alerts, deletes, a real backfill window, CI, a real warehouse.',
          'You treat **your own checks** as code that needs tests: the first gate failed a good backfill.',
          'You **write the gate** from a blank file: six checks in a list, the later of two days, the date in UTC, one line for each check.'
        ],
        lines: [
          'I can defend every design choice with a run.',
          'I name the gaps before I am asked.',
          'I test my checks.',
          'I can write the gate and say why each check is there.'
        ]
      })
    ])
  });
})();
