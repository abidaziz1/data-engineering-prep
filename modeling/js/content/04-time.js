/* Mission 4: facts over time. snapshots.sql and snapshots.py ran in DuckDB on the Brewline source tables. */
(function () {
  var B = LAB.b, G = LAB.get;
  var C = G.counts, X = G.text, n = G.n, M = function (k) { return G.meta(k); };
  var P = C('snapshots'), GR = C('grain'), SQ = G.file('snapshots.sql'), PY = G.file('snapshots.py'), TZ = G.table('snapshots.tz');
  var usd = function (c) { return '$' + n(Math.floor(c / 100)) + '.' + ('0' + (c % 100)).slice(-2); };
  var la = TZ.rows.filter(function (r) { return r[0] === 'America/Los_Angeles'; })[0];
  var latePct = Math.round(100 * P.day_diff / P.day_after);
  G.expect(P.periodic_rows === 3 * 3 * 30 && P.sum_30 > 20 * P.last && P.avg < P.sum_30 && P.three_stores_last > P.last, 'the periodic snapshot has one row for each store, product and day, and the daily balances add up to far more than the stock on the last day');
  G.expect(P.load1[0] === 331 && P.load2[0] === P.load1[0] + P.new_rows && P.changed_in_place > 0 && P.dup_keys === 0, 'the second load of the accumulating snapshot changes rows in place, adds new rows and repeats no key');
  G.expect(P.insert_dups === P.changed_in_place && P.insert_rows > P.load2[0], 'a plain INSERT of the second load repeats the orders that the MERGE changed in place');
  G.expect(P.day_after > P.day_first && P.day_after - P.day_first === P.day_diff && P.day_late_orders > 0, 'the day that was loaded before its late orders arrived shows less than the day after the reload');
  G.expect(P.tz_diff > 0 && P.feb1_local > P.feb1_utc && la[2] > 0 && P.tz_total === GR.orders, 'some orders fall on another day when the day is taken in the zone of the store');

  LAB.addChapter({
    id: 'm4', n: 4, title: 'Facts over time', short: 'Facts over time', blurb: 'Transaction, periodic and accumulating facts, late records and the day in a time zone', minutes: 40,
    focus: ['mart'],
    goals: [
      'Choose between a **transaction**, a **periodic snapshot** and an **accumulating snapshot** fact.',
      'Report a **balance** with the last value or the average, and never add it up over days.',
      'Load an accumulating snapshot with a **MERGE**, so a second load repeats no order.',
      'Reload a **day** when records arrive late, and take the day in the **time zone** of the store.'
    ],
    say: 'A fact table holds more than sales. A stock balance has one value for each day, an order moves through four steps, and a record can arrive two days after its day. I built each shape in DuckDB on the Brewline data, then caused the three mistakes that go with them.',
    scenes: [
      B.flow({
        id: 'm4-flow', t: 1, src: 'rec', title: 'Three ways to keep time in a fact table', g: 'time', legend: true,
        steps: [
          { say: 'Facts come from **events**: a sale, a move of stock, a shipment. Three shapes keep them, and each one answers a different question. Press Next.', focus: ['evt'], cap: 'Events.' },
          { say: 'Step 1. A **transaction fact** has one row for each event. The line-level fact of mission 1 is one: **' + n(GR.lines) + '** rows, and the amounts add up in any direction.', on: ['e1'], focus: ['evt', 'txn'], tags: ['tg_sum'], cap: 'One row for each event.' },
          { say: 'Step 2. A **periodic snapshot** has one row for each thing and each day: **' + n(P.periodic_rows) + '** rows for 3 stores, 3 products and 30 days. Added up over days, the balance of store 1 gave **' + n(P.sum_30) + '**. The stock on the last day was **' + n(P.last) + '**.', on: ['e2'], focus: ['evt', 'per'], tags: ['tg_bal'], cap: 'One row for each day.' },
          { say: 'Step 3. An **accumulating snapshot** has one row for each order, and the row is **updated** as the order moves on. The first load gave **' + n(P.load1[0]) + '** rows. The second changed **' + n(P.changed_in_place) + '** of them and added **' + n(P.new_rows) + '**.', on: ['e3'], focus: ['evt', 'acc'], cap: 'One row, updated.' },
          { say: 'Step 4. A report reads the snapshot. When **' + n(P.day_late_orders) + '** orders of a day arrive two days late, the day shows **' + n(P.day_first) + '** until you reload it. Then it shows **' + n(P.day_after) + '**.', on: ['e4'], focus: ['per', 'use'], tags: ['tg_late'], cap: 'The past changes.' }
        ]
      }),

      B.term({
        id: 'm4-term', t: 1, src: 'rec', title: 'A balance, an order that moves on, a late day, a time zone, run on Brewline',
        say: 'I ran `snapshots.py`. It builds the stock snapshot, the lifecycle of the web orders in two loads, a day that arrives late, and the day of each order in two ways.',
        lines: function () { return G.plain(X('snapshots.run')); },
        after: 'Store 1 had **' + n(P.sum_30) + '** when its 30 balances were added up, **' + n(P.last) + '** on the last day and **' + n(P.avg) + '** on average. The second load of the order lifecycle changed **' + n(P.changed_in_place) + '** rows in place and added **' + n(P.new_rows) + '**; as a plain `INSERT` it left **' + n(P.insert_dups) + '** order keys twice. **' + n(P.tz_diff) + '** of **' + n(P.tz_total) + '** orders fall on another day when the day is taken in the zone of the store.',
        afterKind: 'warn',
        doneSay: 'Each shape has a mistake of its own.'
      }),

      B.code({
        id: 'm4-code', t: 1, src: 'rec', title: 'snapshots.sql: stock, events and the lifecycle', file: 'snapshots.sql', lang: 'sql', code: SQ,
        steps: [
          { say: 'The file builds the three shapes, and one load that goes wrong. Press Next.', lines: null },
          { say: 'The **stock moves**: a delivery of 30 units every tenth day, and sales of 0 to 3 units on the other days, for 3 stores and 3 products over 30 days.', lines: G.span(SQ, /^-- name: stock_moves/, /CROSS JOIN range\(0, 30\) c\(d\);$/) },
          { say: 'The **periodic snapshot**. One row for each store, product and day, with the balance: 40 units at the start plus a **running sum** of the moves.', lines: G.span(SQ, /^-- name: fact_inventory_daily/, /^FROM stock_moves;$/) },
          { say: 'The **events** of the web orders: placed, paid, shipped, delivered. Some orders have no shipment or delivery yet, and that is normal.', lines: G.span(SQ, /^-- name: order_events/, /order_id % 13 <> 0;$/) },
          { say: 'The **first load** of the accumulating snapshot: one row for each order, and a column for each step. `min(...) FILTER (WHERE event = ...)` turns four events into four columns.', lines: G.span(SQ, /^-- name: lifecycle_load_1/, /GROUP BY order_id;$/) },
          { say: 'The **second load** is a `MERGE`. An order that exists gets the steps that are still empty, and `coalesce` keeps a date that is there. An order that is new is inserted.', lines: G.span(SQ, /^-- name: lifecycle_load_2$/, /VALUES \(s\.order_id/) },
          { say: 'The **wrong** second load: a plain `INSERT` of the same rows. An order that has a new event gets a **second row**.', lines: G.span(SQ, /^-- name: lifecycle_load_2_insert/, /^GROUP BY order_id;$/) }
        ],
        note: 'The events are made from the web orders of `source.sql`, with fixed rules for the delays, so the same run gives the same rows.'
      }),

      B.code({
        id: 'm4-code-py', t: 2, src: 'rec', title: 'snapshots.py: a late day and a time zone', file: 'snapshots.py', lang: 'python', code: PY,
        steps: [
          { say: 'Two more cases in the Python file. The first is a day that is loaded before all of its orders have arrived. Press Next.', lines: null },
          { say: 'The night load sees **three orders of four** on 10 February. Then the day is **deleted and built again** from all its orders, so the load can run twice and give the same day.', lines: G.span(PY, /^# a record that arrives late/, /print\('2026-02-10 after the day was reloaded/) },
          { say: 'The second case: the **day of an order** in UTC and in the time zone of the store. The query counts the orders where the two days differ, store by store.', lines: G.span(PY, /^# the day of an order depends on the time zone/, /^    print\('orders in %s/) },
          { say: 'The last query adds up one day, **1 February**, in both ways. The two numbers are different because the orders near midnight move to another day.', lines: G.span(PY, /^a = one\("SELECT sum\(order_total_cents\) FROM orders WHERE CAST/, /^print\('revenue of 2026-02-01/) }
        ]
      }),

      B.cmp({
        id: 'm4-cmp', t: 1, src: 'docs', title: 'Three fact table types, side by side',
        say: 'The three shapes answer different questions. Press Next.',
        cols: ['Fact type', 'One row is', 'It grows by', 'It answers', 'It cannot'],
        hl: 1,
        rows: [
          ['Transaction', 'One event: a sale, a line', 'A row for each event', 'What happened, how much, in any direction', 'Show a day on which nothing happened'],
          ['Periodic snapshot', 'One thing on one day: a balance', 'A row for each thing and each day', 'How much was there at the end of a day', 'Add up over days'],
          ['Accumulating snapshot', 'One process, such as an order', 'A row for each process, updated in place', 'How long between steps, what is stuck', 'Store a step that happens twice, such as a second delivery']
        ],
        steps: [
          { upto: 1, say: 'A **transaction** fact is the default. It keeps the most detail, and it is the right shape for amounts that add up.' },
          { upto: 2, say: 'A **periodic snapshot** has a row even when nothing moved, so a report can show a flat stock. The cost is rows: **' + n(P.periodic_rows) + '** for 3 stores, 3 products and 30 days.' },
          { upto: 3, say: 'An **accumulating snapshot** is made for **time between steps**. In the recording a web order took **' + n(P.hours_avg) + '** hours on average from placed to delivered.' }
        ]
      }),

      B.bug({
        id: 'm4-bug', t: 1, src: 'rec', q: 'A page shows the beans on hand in store 1 for January. It reads the daily snapshot and adds up the month. The number is far above the shelf. Click the line that gives the wrong number.',
        file: 'beans_on_hand.sql', lang: 'sql',
        code: 'SELECT sum(on_hand) AS beans_on_hand\nFROM fact_inventory_daily\nWHERE store_id = 1 AND sku = \'BEA\';\n',
        bad: [1],
        hint: 'What does one row of a daily snapshot stand for?',
        why: 'Each row is the balance of **one day**, so the sum counts the same beans on every day. It gave **' + n(P.sum_30) + '**. The stock on the last day was **' + n(P.last) + '** and the average of the month was **' + n(P.avg) + '**. A balance adds up across stores (**' + n(P.three_stores_last) + '** on the last day for the three stores), and not across days.',
        fix: 'SELECT on_hand AS beans_on_hand\nFROM fact_inventory_daily\nWHERE store_id = 1 AND sku = \'BEA\'\n  AND snapshot_date = DATE \'2026-01-30\';\n',
        cheer: 'Take the last day, or the average.'
      }),

      B.bug({
        id: 'm4-bug2', t: 1, src: 'rec', q: 'The nightly load of the order lifecycle table inserts the orders that have events in its window. After the second night some orders have two rows. Click the line that makes the second row.',
        file: 'load_lifecycle.sql', lang: 'sql',
        code: 'INSERT INTO fact_order_lifecycle\nSELECT order_id,\n       min(event_ts) FILTER (WHERE event = \'placed\') AS placed_at,\n       min(event_ts) FILTER (WHERE event = \'paid\') AS paid_at,\n       min(event_ts) FILTER (WHERE event = \'shipped\') AS shipped_at,\n       min(event_ts) FILTER (WHERE event = \'delivered\') AS delivered_at\nFROM order_events\nWHERE event_ts >= TIMESTAMP \'2026-02-15\' AND event_ts < TIMESTAMP \'2026-03-15\'\nGROUP BY order_id;\n',
        bad: [1],
        hint: 'What happens to an order that was loaded last night and has a new event tonight?',
        why: 'An order that was loaded last night and has a **new event** tonight is inserted a second time. In the recording the plain `INSERT` gave **' + n(P.insert_rows) + '** rows and **' + n(P.insert_dups) + '** order keys twice, where a `MERGE` changed those **' + n(P.changed_in_place) + '** rows in place and left **' + n(P.dup_keys) + '** keys repeated. An accumulating snapshot has one row for each order, so the load must **update** the row.',
        fix: 'MERGE INTO fact_order_lifecycle t\nUSING (SELECT order_id,\n              min(event_ts) FILTER (WHERE event = \'placed\') AS placed_at,\n              min(event_ts) FILTER (WHERE event = \'paid\') AS paid_at,\n              min(event_ts) FILTER (WHERE event = \'shipped\') AS shipped_at,\n              min(event_ts) FILTER (WHERE event = \'delivered\') AS delivered_at\n       FROM order_events\n       WHERE event_ts >= TIMESTAMP \'2026-02-15\' AND event_ts < TIMESTAMP \'2026-03-15\'\n       GROUP BY order_id) s\nON t.order_id = s.order_id\nWHEN MATCHED THEN UPDATE SET\n  paid_at = coalesce(t.paid_at, s.paid_at),\n  shipped_at = coalesce(t.shipped_at, s.shipped_at),\n  delivered_at = coalesce(t.delivered_at, s.delivered_at)\nWHEN NOT MATCHED THEN INSERT (order_id, placed_at, paid_at, shipped_at, delivered_at)\n  VALUES (s.order_id, s.placed_at, s.paid_at, s.shipped_at, s.delivered_at);\n',
        cheer: 'One row for each order: update it.'
      }),

      B.bug({
        id: 'm4-bug3', t: 1, src: 'rec', q: 'A manager in Los Angeles says that the revenue of 1 February on the dashboard is not the number in the store report. Click the line that picks the day.',
        file: 'revenue_by_day.sql', lang: 'sql',
        code: 'SELECT CAST(placed_at AS DATE) AS day, sum(order_total_cents) AS revenue_cents\nFROM orders\nGROUP BY 1\nORDER BY 1;\n',
        bad: [1],
        hint: 'In which time zone is the column placed_at?',
        why: 'The column `placed_at` is in **UTC**, so its date is the UTC day, and the stores work by their own day. **' + n(P.tz_diff) + ' of ' + n(P.tz_total) + '** orders fell on another day, and in Los Angeles it was **' + n(la[2]) + ' of ' + n(la[1]) + '**. The revenue of 1 February was **' + usd(P.feb1_utc) + '** by the UTC day and **' + usd(P.feb1_local) + '** by the day in each store.',
        fix: 'SELECT local_date(o.placed_at, s.tz) AS day, sum(o.order_total_cents) AS revenue_cents\nFROM orders o\nJOIN stores s USING (store_id)\nGROUP BY 1\nORDER BY 1;\n',
        cheer: 'The business day belongs to the store.'
      }),

      B.quiz({
        id: 'm4-q1', t: 1,
        q: 'You must report how many units of each product were on the shelf at the end of every day. Which fact table type fits?',
        opts: [
          { t: 'A periodic snapshot: one row for each product, store and day', fb: '' },
          { t: 'An accumulating snapshot, with one row for each product', fb: 'That keeps the steps of a process, and a shelf has no steps.' },
          { t: 'A transaction fact, and nothing else', fb: 'You can rebuild a balance from the moves. A day without a move has no row, so the report has a hole.' },
          { t: 'A dimension with a column for the stock', fb: 'A balance changes every day, and a dimension changes slowly.' }
        ],
        ok: 0, why: 'A periodic snapshot has a row for each thing on each day, even when nothing moved. The recording had **' + n(P.periodic_rows) + '** rows for 3 stores, 3 products and 30 days.'
      }),

      B.quiz({
        id: 'm4-q2', t: 1,
        q: 'An order row of an accumulating snapshot has an empty `shipped_at`. What does it mean?',
        opts: [
          { t: 'The order has not shipped yet, as far as the loaded events show', fb: '' },
          { t: 'The load failed, so the row must be deleted', fb: 'A failed load leaves no row, or an old one. An empty date is normal for an order on its way.' },
          { t: 'The order was shipped on the day of its creation', fb: 'That would put a date in the column.' },
          { t: 'The order was cancelled', fb: 'A cancelled order needs its own date or status. An empty date does not say it.' }
        ],
        ok: 0, why: 'An empty step is **not yet**. After the first load **' + n(P.load1[1]) + '** orders were paid and **' + n(P.load1[2]) + '** shipped, and the next load filled more of them. Never fill an empty date with a default.'
      }),

      B.quiz({
        id: 'm4-q3', t: 1,
        q: 'How do you report the stock of a product over a month from a daily snapshot?',
        opts: [
          { t: 'The balance of the last day, or the average over the days', fb: '' },
          { t: 'The sum of the daily balances', fb: 'It counts the same units once for every day: ' + n(P.sum_30) + ' where the shelf held ' + n(P.last) + '.' },
          { t: 'The balance of the first day times the number of days', fb: 'The stock changes every day.' },
          { t: 'The largest balance of the month', fb: 'It is a different question: the highest level, not the stock.' }
        ],
        ok: 0, why: 'A balance is **semi-additive**: it adds up across stores and not across time. In the recording the last day was **' + n(P.last) + '** and the average **' + n(P.avg) + '**.'
      }),

      B.order({
        id: 'm4-ord', t: 1, q: 'Orders of a past day arrive two days late. Put the steps in order to correct the daily table.',
        items: ['Notice a record whose day is before the last loaded day', 'Find the days that the late records belong to', 'Delete those days from the daily table', 'Build them again from all the orders of those days', 'Compare each day with the source and count the late records'],
        why: 'Deleting the day and building it again makes the load safe to run twice. In the recording the day showed **' + n(P.day_first) + '** before the reload and **' + n(P.day_after) + '** after it.'
      }),

      B.decide({
        id: 'm4-dec', t: 2, src: 'docs', title: 'Decision: how do you correct a day when late orders arrive?',
        scenario: P.day_late_orders + ' of the orders of 10 February arrive two days after the night load. The dashboard showed ' + usd(P.day_first) + ' for that day, and the real total is ' + usd(P.day_after) + '. The load runs every night.',
        opts: [
          { t: 'Reload the whole day from all its orders, in the night load', d: 'The day is right after the load, and a second run gives the same day.', lose: 'You read the whole day again for a few late rows. For one day that is cheap, and for a year it is not, so you keep the window short.' },
          { t: 'Add the late orders to the day as new rows', d: 'No delete, and the load only appends.', lose: 'A second run adds the same rows again, and the day holds rows of two loads that you cannot tell apart.' },
          { t: 'Leave the day as it is and correct at month end', d: 'The nightly load does not change.', lose: 'The dashboard was ' + latePct + '% below the real day (' + n(P.day_diff) + ' cents), and people used it for weeks.' }
        ],
        pick: 0,
        why: 'The deciding fact is that the load must give the **same result when it runs twice**. A reload of the day does. The recording showed **' + n(P.day_first) + '** before and **' + n(P.day_after) + '** after, **' + n(P.day_diff) + '** more. The choice of a method is a design judgement from documentation.',
        when: 'When the table is very large and late rows are rare, a `MERGE` of the late rows is cheaper than a reload of the day. Keep the key of each row, so that the merge is safe to repeat.'
      }),

      B.incident({
        id: 'm4-inc', t: 1, src: 'rec', title: 'Incident: the dashboard and the stores disagree about 1 February', time: '09:10',
        alert: '**The dashboard shows ' + usd(P.feb1_utc) + ' for 1 February. The stores report ' + usd(P.feb1_local) + '.** The query is unchanged since last year, and the orders are all there. The manager of the Los Angeles store says that her evening sales are on the wrong day.',
        clues: ['The dashboard takes the date of `placed_at`, which is in UTC', 'The three stores are in three time zones', 'Los Angeles has the most orders on another day'],
        opts: [
          { t: 'Convert `placed_at` to the zone of the store before you take the date, and keep that day in the fact table', fb: '' },
          { t: 'Subtract 8 hours from every timestamp', fb: 'It is right for one zone in winter. The stores are in three zones, and the offset changes with daylight saving time.' },
          { t: 'Ask the stores to report by the UTC day', fb: 'The stores run their day by the clock on their wall. A report in another day cannot be checked by them.' },
          { t: 'Show the revenue of the last 24 hours instead of a day', fb: 'It is a different question, and the dashboard still disagrees with the stores.' }
        ],
        best: 0,
        why: 'The recording shows the same gap: **' + usd(P.feb1_utc) + '** by the UTC day and **' + usd(P.feb1_local) + '** by the day in each store. **' + n(P.tz_diff) + ' of ' + n(P.tz_total) + '** orders fell on another day, **' + n(la[2]) + ' of ' + n(la[1]) + '** in Los Angeles.',
        checks: [
          ['Compare with the stores', usd(P.feb1_utc) + ' against ' + usd(P.feb1_local) + '.'],
          ['Read the column', '`placed_at` is a UTC timestamp, so its date is the UTC day.'],
          ['Count the orders that move', n(P.tz_diff) + ' of ' + n(P.tz_total) + ' orders fall on another day.'],
          ['Fix and prevent', 'The day in the zone of the store, kept in the fact, and a test of one day against a store report.']
        ],
        tell: 'The dashboard took the date of a UTC timestamp, and the stores work by their local day, so orders near midnight were on different days. I now convert the timestamp to the time zone of the store before I take the date, I keep that day in the fact table, and a test compares one day with the report of a store.',
        prevent: ['Store timestamps in **UTC**', 'Keep the **business day** in the zone of the store, with the **zone name**', 'Test a day against a **report of the store**']
      }),

      B.qa({
        id: 'qa-fact-types', t: 1, tag: 'Modeling', secs: 60,
        q: 'What types of fact tables do you know, and when do you use each one?',
        pts: ['Transaction: one row for each event', 'Periodic snapshot: one row for each thing and period', 'Accumulating snapshot: one row for each process, updated', 'Choose by the question'],
        short: 'A **transaction fact** has one row for each event, such as an order line. It keeps the most detail and adds up in any direction: my line-level fact had **' + n(GR.lines) + '** rows. A **periodic snapshot** has one row for each thing and each period, such as the stock of a product in a store at the end of a day. My run had **' + n(P.periodic_rows) + '** rows for 3 stores, 3 products and 30 days, with a row even on a day without a move. An **accumulating snapshot** has one row for each process, such as an order, with a date column for each step, and the row is **updated** as the process moves on. I use it for the time between steps and for orders that are stuck: placed to delivered took **' + n(P.hours_avg) + '** hours on average. I choose by the question: what happened, how much was there, or how long did it take.',
        fu: [['Can you combine them?', 'Yes. A warehouse often has the transaction fact and a snapshot built from it. The snapshot is faster to read, and the transactions remain the source.'], ['What is a factless fact table?', 'A fact table with keys and no measures, such as which customers were in which promotion. You count its rows.']],
        trap: 'One fact table for every question.',
        real: 'Describe a table that kept a balance or a process.'
      }),

      B.qa({
        id: 'qa-semi', t: 1, tag: 'Modeling', secs: 60,
        q: 'What is a semi-additive measure, and how do you report it?',
        pts: ['A balance adds up across stores, not across days', 'Last value or average over time', 'Name the measure so the choice is visible', 'A flow is different'],
        short: 'A **semi-additive** measure adds up across some dimensions and not across time. A stock balance adds up across stores: on the last day the three stores held **' + n(P.three_stores_last) + '** units of beans together. It does not add up across days. For store 1 the 30 daily balances added up to **' + n(P.sum_30) + '**, the stock on the last day was **' + n(P.last) + '**, and the average of the month was **' + n(P.avg) + '**. The sum counts the same beans on every day. Over time I use the **last** value for a closing balance and the **average** for a typical level, and I put that in the name of the measure, such as `closing_on_hand`. A flow, such as the units sold, is a different measure: it comes from a transaction fact, and a sum over days is right.',
        fu: [['How do you stop a report from adding it up?', 'The name says what it is, the semantic layer or the view applies the last value, and a test compares the report with the stock of the last day.'], ['Is a ratio additive?', 'No. A ratio is computed from sums after you add up the parts.']],
        trap: 'SUM over a balance.',
        real: 'Describe a number that someone added up wrongly over time.'
      }),

      B.qa({
        id: 'qa-accum', t: 2, tag: 'Modeling', secs: 75,
        q: 'How do you load an accumulating snapshot?',
        pts: ['One row for each process', 'Insert the new, update the old', 'A MERGE on the key', 'Keep the dates that are filled', 'Empty means not yet'],
        short: 'It has one row for each order and a date column for each step. A load **inserts** the orders that are new and **updates** the ones that exist, so I use a `MERGE` on the order key. In my run the first load gave **' + n(P.load1[0]) + '** rows. The second changed **' + n(P.changed_in_place) + '** rows in place and added **' + n(P.new_rows) + '**, **' + n(P.load2[0]) + '** in all, and **' + n(P.dup_keys) + '** keys appeared twice. A plain `INSERT` of the same load gave **' + n(P.insert_rows) + '** rows and **' + n(P.insert_dups) + '** keys twice. When an update fills a step I use `coalesce(t.paid_at, s.paid_at)`, so a date that is there is not overwritten. An empty date means **not yet**, so a report counts the empty ones to find orders that are stuck, and I never fill them with a default date.',
        fu: [['What if a step is done twice?', 'The snapshot has one column for each step, so it keeps one date. Keep the events in a transaction fact, and say which date the snapshot holds, the first or the last.'], ['Why not rebuild the table every night?', 'You can, when it is small. The merge matters when the table is large, because it touches only the orders that have new events.']],
        trap: 'INSERT of every night.',
        real: 'Describe a table that tracked a process.'
      }),

      B.qa({
        id: 'qa-late-day', t: 2, tag: 'Modeling', secs: 60,
        q: 'A daily table is loaded each night, and some orders of a day arrive two days late. What do you do?',
        pts: ['A loaded day is wrong until the late rows are in', 'Reload the whole day from the source', 'A lookback window of a few days', 'Count the late records'],
        short: 'The day that I loaded is **wrong** until the late orders are in. In my run **' + n(P.day_late_orders) + '** orders of 10 February arrived two days late, and that day showed **' + n(P.day_first) + '** cents until I reloaded it. After the reload it showed **' + n(P.day_after) + '**, **' + n(P.day_diff) + '** more. I do not add the late rows on top. I **reload the day**: delete it from the daily table and build it again from all the orders of that day, so a second run gives the same result. A **lookback window** does this every night for the last few days, so late records are picked up without a special case. The size of the window comes from how late the data really is, and I measure that. I also count the late records and alert when the count grows.',
        fu: [['Why not add the late rows to the day?', 'The day then holds rows of two loads, and a re-run counts the same rows again.'], ['How late is too late?', 'Pick a window from the data. After it, a record is handled by a correction that people can see and approve.']],
        trap: 'Appending late rows to a day.',
        real: 'Describe data that arrived late.'
      }),

      B.qa({
        id: 'qa-tz', t: 1, tag: 'Modeling', secs: 60,
        q: 'How do you keep the dates of sales right across time zones?',
        pts: ['Store timestamps in UTC', 'The business day is local to the store', 'Use the zone name, not a fixed offset', 'Keep the local date in the fact'],
        short: 'I store the **timestamp in UTC**, because it never changes and it sorts. The **business day** is the day in the time zone of the store, so I convert before I take the date, and I keep that date in the fact table as a key. In my run **' + n(P.tz_diff) + ' of ' + n(P.tz_total) + '** orders fell on another day than the UTC day, **' + n(la[2]) + ' of ' + n(la[1]) + '** in Los Angeles. The revenue of 1 February was **' + usd(P.feb1_utc) + '** by the UTC day and **' + usd(P.feb1_local) + '** by the day in each store. I use the **name** of the zone, such as `America/Chicago`, and not a fixed offset, because the offset changes with daylight saving time: in 2026 it changed on 8 March in the United States. A report for the whole company by the local day is a different question from a report by the UTC day, and I name which one I show.',
        fu: [['What if a store moves to another zone?', 'The zone is a column of the store dimension, and a type 2 history keeps the old zone for the old orders.'], ['Why not store the local time?', 'Local time repeats one hour when the clock goes back, so two moments get the same value.']],
        trap: 'CAST(timestamp AS DATE) on UTC.',
        real: 'Describe a report that was off by a day.'
      }),

      B.recap({
        id: 'm4-recap', n: 4, badge: 'Time Keeper', color: '#84CC16',
        pts: [
          'A **transaction** fact has a row for each event. A **periodic snapshot** has a row for each thing and day: **' + n(P.periodic_rows) + '** rows. An **accumulating snapshot** has a row for each order, updated in place.',
          'A **balance** does not add up over days: **' + n(P.sum_30) + '** as a sum, **' + n(P.last) + '** on the last day, **' + n(P.avg) + '** on average. Use the last value or the average.',
          'Load the lifecycle with a **MERGE**: **' + n(P.changed_in_place) + '** rows changed, **' + n(P.new_rows) + '** added, **' + n(P.dup_keys) + '** keys twice. A plain `INSERT` left **' + n(P.insert_dups) + '** keys twice.',
          'A day that arrives late is **reloaded**: **' + n(P.day_first) + '** became **' + n(P.day_after) + '** with **' + n(P.day_late_orders) + '** late orders.',
          'The business day is the day in the **zone of the store**: **' + n(P.tz_diff) + '** of **' + n(P.tz_total) + '** orders moved, and 1 February was **' + usd(P.feb1_utc) + '** against **' + usd(P.feb1_local) + '**.'
        ],
        lines: [
          'I choose the shape of a fact by the question.',
          'I never add up a balance over days.',
          'I reload a late day, and I take the day in the zone of the store.'
        ]
      })
    ]
  });
})();
