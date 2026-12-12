/* Mission 6: boss round. Two drills that mix the missions, a design decision, a coding round that ran in DuckDB, a mock interview and a one-page review. */
(function () {
  var B = LAB.b, G = LAB.get;
  var C = G.counts, X = G.text, n = G.n, M = function (k) { return G.meta(k); };
  var GR = C('grain'), ST = C('star'), F = C('fanout'), S = C('scd'), P = C('snapshots'), SY = C('styles'), T = C('tests'), CH = C('challenge');
  var CHF = G.file('challenge.py'), CONTROLS = G.table('challenge.controls'), CHECKS = G.table('challenge.checks');
  var SOL = G.lines(CHF, G.at(CHF, /^# ---- the solution/) + 1, G.at(CHF, /^# ---- end of the solution/) - 1);
  var usd = function (c) { return '$' + n(Math.floor(c / 100)) + '.' + ('0' + (c % 100)).slice(-2); };
  var sumOrders = function (t) { return t.rows.reduce(function (a, r) { return a + r[2]; }, 0); };
  var extra = sumOrders(G.table('scd.between')) - S.orders_total;
  var gold1 = G.row('scd.type1', 'gold').gross_cents, gold2 = G.row('scd.type2', 'gold').gross_cents;
  G.expect(CH.build_versions === S.type2_rows && CH.build_current === S.customers && CH.apply_to > CH.apply_from && CH.again_added === 0 && CH.apply_current === CH.build_current, 'the solution builds the dimension, adds the real changes of the batch, and a second run adds nothing');
  G.expect(CHECKS.rows[0][1] === 'pass' && CHECKS.rows[1][1] === 'pass' && CHECKS.rows[2][1] === 'pass' && CHECKS.rows[4][1] === 'pass' && CHECKS.rows[5][1] === 'pass' && /^fail/.test(CHECKS.rows[3][1]), 'the checker passes the solution and the rebuild, and fails close and insert on two changes');
  G.expect(CONTROLS.rows.length === 4 && CONTROLS.rows.every(function (r) { return /^fail/.test(r[1]); }) && CH.two_current === 2 && CH.rebuild_versions === 3 && CH.rebuild_current === 1, 'the four broken solutions fail the checker, and the rebuild gives one current version');
  G.expect(extra > 0 && F.join_total > F.true_total && P.feb1_utc !== P.feb1_local && T.double_rows === 250, 'the drills quote a join that repeats, BETWEEN that counts twice, a UTC day and a double load');

  var QA = [['qa-grain', 1], ['qa-additive', 1], ['qa-fanout', 1], ['qa-chasm', 1], ['qa-m2m', 2],
    ['qa-scd', 1], ['qa-scd-join', 1], ['qa-late', 3], ['qa-keys', 3],
    ['qa-fact-types', 1], ['qa-semi', 1], ['qa-tz', 1],
    ['qa-tests', 1], ['qa-test-trust', 2]];

  LAB.addChapter({
    id: 'm6', n: 6, title: 'Boss round', short: 'Boss round', blurb: 'Two drills, a decision, a coding round, a mock interview and a one-page review', minutes: 40,
    focus: ['src', 'stg', 'ing', 'mart', 'mon'],
    goals: [
      'Solve **drills** in which more than one thing goes wrong.',
      'Build and update a **type 2 dimension** in a coding round, and make the load **safe to repeat**.',
      'Answer a **mock interview round** with a timer, and grade yourself honestly.',
      'Keep a **one-page review** of the rules and the recorded numbers.'
    ],
    say: 'This is the last mission. Two drills in which two things go wrong at once, one decision about a whole warehouse, a coding round, and then the interview questions with no notes. Grade yourself honestly. An honest grade is the only one worth reading.',
    scenes: [
      B.incident({
        id: 'm6-drill1', t: 1, src: 'rec', title: 'Drill 1: the tier report is far too high, and it counts orders that do not exist', time: '09:30',
        alert: '**The revenue by tier page shows about three times the revenue of finance, and its order count is above the order system.** The page joins the orders to the order lines for a category filter, sums `order_total_cents`, and joins the customer dimension with `BETWEEN valid_from AND valid_to`.',
        clues: ['The total is added up after a join to the lines', 'The dimension join uses BETWEEN', 'Nothing failed: the numbers are just wrong'],
        opts: [
          { t: 'Sum the line amounts, use `>= valid_from AND < valid_to`, and test the total and the order count against the source', fb: '' },
          { t: 'Divide the revenue by three', fb: 'The factor is not the same for every tier, because orders have different numbers of lines.' },
          { t: 'Remove the category filter and the dimension', fb: 'It removes the features that were asked for.' },
          { t: 'Add `DISTINCT` to the query', fb: 'Rows of the same order can differ in the tier, and the total of an order still repeats.' }
        ],
        best: 0,
        why: 'Two missions at once. **Mission 2**: the join of orders to lines had **' + n(F.join_rows) + '** rows for **' + n(F.orders) + '** orders, and the total was **' + n(F.join_total) + '** against **' + n(F.true_total) + '**. **Mission 3**: `BETWEEN` counted **' + n(extra) + '** orders twice, so the page had **' + n(sumOrders(G.table('scd.between'))) + '** orders for **' + n(S.orders_total) + '**.',
        checks: [
          ['Compare with the source', 'The total and the order count both disagree.'],
          ['Count rows after each join', 'The lines repeat the order total, and the dimension repeats the orders on the day of a change.'],
          ['Fix the sum', 'Add up the line amounts, at the grain of the join.'],
          ['Fix the range', 'Open at the end, and test that each order meets one version.']
        ],
        tell: 'The page added up an order total after a join to the lines, and its dimension join used BETWEEN, so orders on the day of a tier change matched two versions. I changed the sum to the line amounts and the range to `>= valid_from AND < valid_to`, and I added tests that compare the total and the number of orders with the source.',
        prevent: ['**Count rows** before and after every join', 'Make the end of a validity range **not included**', 'Reconcile the **total and the count** with the source']
      }),

      B.incident({
        id: 'm6-drill2', t: 2, src: 'rec', title: 'Drill 2: the stores disagree with the dashboard, and the load ran twice', time: '07:50',
        alert: '**The dashboard shows ' + usd(P.feb1_utc) + ' for 1 February and the stores report ' + usd(P.feb1_local) + '. Last night the load of the model ran twice after a retry, and nothing stopped it.** The page takes the date of `placed_at`, which is in UTC, and the model has no tests.',
        clues: ['The day is taken from a UTC timestamp', 'The retry loaded the same orders again', 'No test compares the model with the source'],
        opts: [
          { t: 'Take the day in the zone of the store, add the grain and the reconciliation tests to the load, and make the load safe to repeat', fb: '' },
          { t: 'Subtract 8 hours from every timestamp, and delete the double rows by hand', fb: 'The stores are in three zones, and the offset changes with daylight saving. A hand-made delete comes back with the next retry.' },
          { t: 'Show the number with a warning that the day may differ', fb: 'The number is still wrong, and the double load is still there.' },
          { t: 'Turn the retry off', fb: 'A load that fails once must be retried. The load has to be safe to repeat.' }
        ],
        best: 0,
        why: 'Two missions at once. **Mission 4**: **' + n(P.tz_diff) + ' of ' + n(P.tz_total) + '** orders fell on another day in the zone of the store, and 1 February was **' + usd(P.feb1_utc) + '** by the UTC day and **' + usd(P.feb1_local) + '** by the local day. **Mission 5**: the double load added **' + n(T.double_rows) + '** rows and **' + n(T.double_cents) + '** gross cents, and three tests caught it.',
        checks: [
          ['Compare with the stores', 'The day differs by the time zone.'],
          ['Count the rows of the fact', 'The retry added the same orders again.'],
          ['Fix the day', 'Convert to the zone of the store before you take the date.'],
          ['Fix the load', 'A grain test, reconciliation tests, and a load that can run twice.']
        ],
        tell: 'The dashboard took the date of a UTC timestamp, and a retry loaded the same orders twice. I now take the day in the time zone of the store, the load replaces the rows of the day it loads, and the grain and totals tests stop the publish when a row repeats or a total differs from the source.',
        prevent: ['Keep the **business day** in the zone of the store', 'Make every load **safe to repeat**', 'Add **grain and totals tests** that stop the publish']
      }),

      B.decide({
        id: 'm6-dec', t: 2, src: 'docs', title: 'Decision: what do you build for the whole Brewline warehouse?',
        scenario: 'Brewline has a point of sale, a web shop and a loyalty app, and two more sources are coming next year. Forty analysts build reports. Marketing wants the tier at the time of the order, and finance wants numbers that match the stores.',
        opts: [
          { t: 'A star on top of a staging layer, with a type 2 customer dimension, tests after every load and a load that is safe to repeat', d: 'Analysts read a few tables with few joins, history is kept where marketing needs it, and the tests protect finance.', lose: 'You decide the grain of each fact, and a source that changes a lot means rework in the staging layer.' },
          { t: 'A Data Vault first, and a star on top of it later', d: 'It absorbs new sources and keeps every change.', lose: 'More tables and joins before anyone has a report, and two models to build and test. In the recording the same question read ' + SY.vault_tables + ' tables instead of ' + SY.star_tables + '.' },
          { t: 'One big table for each team', d: 'Fast to start, and no joins.', lose: 'Every team repeats the descriptions, and one change has to be made everywhere: the rename of a region changed ' + n(SY.rename_obt) + ' rows in the big table against ' + SY.rename_dim + ' in the star.' }
        ],
        pick: 0,
        why: 'The deciding facts are **who reads the model** and **how often the sources change**. Forty analysts and two more sources point to a star with a staging layer, which can take a vault underneath later. Each piece has a recorded reason: the **type 2** dimension (gold **' + n(gold2) + '** against **' + n(gold1) + '**), the **tests** (twelve, five breaks caught) and the **repeatable load** (**' + CH.again_added + '** rows added by a second run). The choice itself is a design judgement from documentation.',
        when: 'When sources change every month and audit needs every version of every record, start with a Data Vault and build the star on top of it.'
      }),

      B.challenge({
        id: 'm6-ch', t: 1, title: 'Coding round: a type 2 dimension, and a batch of changes', file: 'challenge.py', lang: 'python',
        q: 'The table `customer_tier_log` has one row for each change of tier: `customer_id`, `tier` and `changed_on`. **Build** a type 2 dimension `dim_customer_scd` with `customer_id`, `tier`, `valid_from`, `valid_to` and `is_current`. A version is valid from its day **up to, not including,** the day of the next one, and the current version ends on `9999-12-31`. Then **apply a batch** from the table `incoming` (same columns): close the current row and insert the new version, skip a change that **keeps the tier** and an **exact repeat**, and make a second run of the same batch **change nothing**.',
        starter: 'BUILD = """\nCREATE OR REPLACE TABLE dim_customer_scd AS\n-- your SELECT: one row for each version\n"""\n\nAPPLY = [\n    # the changes of the batch that are real\n    # close the current row\n    # insert the new version\n]\n',
        hints: ['Use `lead(changed_on)` over the customer, ordered by day. It is the day where a version stops. The last version has no next one, so `coalesce` it to `DATE \'9999-12-31\'`.', 'A version is current exactly when there is no next version: `lead(changed_on) OVER w IS NULL`.', 'A real change has a tier that **differs** from the current row and a day **after** its start. Put the real changes in a temporary table, and use `DISTINCT` to drop an exact repeat.', 'Close with an `UPDATE ... FROM` on the current rows, and then `INSERT` the new versions from the same table. On a second run the tier is already current, so the table of changes is empty.'],
        sol: SOL,
        res: { cols: ['What the checker said', 'Result'], rows: [
          ['After the build', n(CH.build_versions) + ' versions, ' + n(CH.build_current) + ' current: ' + CHECKS.rows[0][1]],
          ['After a batch of ' + CH.batch_rows + ' rows', 'from ' + n(CH.apply_from) + ' to ' + n(CH.apply_to) + ' versions, ' + n(CH.apply_current) + ' current: ' + CHECKS.rows[1][1]],
          ['After the same batch again', n(CH.again_versions) + ' versions, ' + CH.again_added + ' rows added: ' + CHECKS.rows[2][1]]
        ] },
        expl: [
          '`lead(changed_on)` over the customer gives the day of the next version, which is where this one **stops**. The last version has no next one: it ends on `9999-12-31`, and `lead(...) IS NULL` makes it current. The build gave **' + n(CH.build_versions) + '** versions for **' + n(CH.customers) + '** customers, **' + n(CH.build_current) + '** of them current.',
          'The batch had **' + CH.batch_rows + '** rows: one exact repeat and one change that keeps the tier. The temporary table `changes` keeps only a **real** change, a tier that differs from the current row on a later day, and `DISTINCT` drops the repeat. The dimension went from **' + n(CH.apply_from) + '** to **' + n(CH.apply_to) + '** versions.',
          'Close first, then insert, both from the same `changes` table. The **second run** finds the tier already current, so `changes` is empty and **' + CH.again_added + '** rows are added. That is what makes the load safe to repeat.',
          'The checker does not read your SQL. It works out the right answer in plain Python from the log and compares the table with it, so any correct solution passes. It also refused four broken solutions on purpose.'
        ],
        cx: 'The follow-up: **two changes of one customer in one batch**. Close and insert left customer 51 with **' + CH.two_current + '** current versions, and the checker said so. Rebuilding the customers of the batch from the log gave **' + CH.rebuild_versions + '** versions and **' + CH.rebuild_current + '** current, and a second run changed nothing. For a large dimension, rebuild only the customers of the batch, and compare a hash of the tracked columns before you write.'
      }),

      B.cmp({
        id: 'm6-cmp-controls', t: 2, src: 'rec', title: 'Four wrong solutions, and what the checker said',
        say: 'A checker that has never failed proves little. I broke the solution four ways and ran the checker on each. Press Next.',
        cols: ['Broken solution', 'What the checker said'],
        hl: 1,
        rows: CONTROLS.rows.map(function (r) { return [r[0], r[1]]; }),
        steps: [
          { upto: 2, say: 'A version that is **not closed** leaves two current rows for a customer, and a validity range that **ends a day early** leaves **67** gaps. Both fail.' },
          { upto: 4, say: 'A change that **keeps the tier** adds a version that should not exist, and a **second run** that inserts again repeats a row. All four fail, so the pass of the real solution means something.' }
        ]
      })
    ].concat(B.mockRound(QA.map(function (x) { return x[0]; }), QA.map(function (x) { return x[1]; }))).concat([
      B.cheat({
        id: 'm6-cheat', t: 1, src: 'rec', title: 'One page to review',
        say: 'This is your last-minute review. The numbers come from the recording in DuckDB ' + M('duckdb') + ' on the Brewline data. Sections marked (docs) come from documentation and did not run. Take a screenshot or print the page.',
        sections: [
          { h: 'Grain and star', items: ['A table has one **grain**, one sentence. The same sales were **' + n(GR.orders) + '** rows for an order, **' + n(GR.lines) + '** for a line, **' + GR.store_day + '** for a store and day, **' + GR.customer_month + '** for a customer and month', 'Money adds up at every grain: **' + n(GR.sum_orders) + '** cents. A rate does not: the average order is **' + n(GR.avg_order) + '**, the average of the store averages **' + n(GR.avg_of_avgs) + '**', 'The star has **' + n(ST.fact_rows) + '** fact rows. The discount of **' + n(ST.discount_source) + '** is split over the lines and nothing is lost. **' + ST.guest_orders + '** guest orders point to the stand-in row'] },
          { h: 'Joins', items: ['Orders joined to lines: **' + n(F.join_rows) + '** rows for **' + n(F.orders) + '** orders, and **' + n(F.join_total) + '** instead of **' + n(F.true_total) + '**', 'Sales and refunds on one order: refunds **' + n(F.chasm_refunds) + '** instead of **' + n(F.true_refunds) + '**. Add up each child first', 'Promotions without weights **' + n(F.promo_sum) + '**, with weights **' + n(F.promo_weighted_sum) + '**. **' + F.multi_promo + '** orders have several'] },
          { h: 'History', items: ['Type 1: gold **' + n(gold1) + '**. Type 2: **' + n(gold2) + '**. **' + n(S.type2_rows) + '** versions for **' + n(S.customers) + '** customers', 'Range `>= valid_from AND < valid_to`. `BETWEEN`: **' + n(S.between_total) + '**. No date: **' + n(S.nodates_total) + '**. True: **' + n(S.gross_total) + '**', 'A late row left **' + n(S.late_stale) + '** facts on the wrong version. `row_number()` keys: **' + n(S.unstable_changed) + '** of ' + n(S.unstable_total) + ' changed. Hash of the business key: **' + S.stable_changed + '**'] },
          { h: 'Time', items: ['A balance: **' + n(P.sum_30) + '** as a sum over days, **' + n(P.last) + '** on the last day, **' + n(P.avg) + '** on average. Use the last or the average', 'MERGE: **' + n(P.changed_in_place) + '** rows changed, **' + n(P.new_rows) + '** added, **' + P.dup_keys + '** keys twice. Plain INSERT: **' + n(P.insert_dups) + '** keys twice', 'A late day: **' + n(P.day_first) + '** became **' + n(P.day_after) + '**. **' + n(P.tz_diff) + '** of **' + n(P.tz_total) + '** orders are on another day in the store zone'] },
          { h: 'Styles and tests', items: ['A vault reads **' + SY.vault_tables + '** tables with **' + SY.vault_joins + '** joins, a star **' + SY.star_tables + '** with **' + SY.star_joins + '**. A rename: **' + SY.rename_dim + '** rows in the star, **' + n(SY.rename_obt) + '** in one big table', '**' + T.tests + '** tests that return bad rows. Five breaks, each caught. Inner join with a missing dimension row: **' + n(T.inner) + '** against **' + n(T.source) + '**', 'DuckDB enforces a primary key. Snowflake, BigQuery and Redshift do not (docs). The grain test works on all of them'] }
        ]
      }),

      B.recap({
        id: 'm6-recap', n: 6, badge: 'Modeling Partner', color: '#4D7C0F',
        pts: [
          'You say the **grain** of a table, and you know which measures **add up**.',
          'You catch a **fan-out**, a **chasm** and a **many-to-many** join, and add up at the right grain.',
          'You keep **history** with a type 2 dimension, join it with the date, and build keys that never change.',
          'You choose between a **transaction**, a **periodic** and an **accumulating** fact, and take the day in the **zone of the store**.',
          'You write **tests** that return bad rows, break the model to try them, and make every load **safe to repeat**.'
        ],
        lines: [
          'I can explain what the model does, and why.',
          'I can find my own mistakes with a query.',
          'I can talk to the people who read the numbers.'
        ]
      })
    ])
  });
})();
