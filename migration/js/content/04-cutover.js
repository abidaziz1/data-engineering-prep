/* Mission 4: cut over. cutover.py applies the change feed of BrewDesk two ways (one statement for each event, and rounds with a watermark and one MERGE), runs the rounds in the wrong order with and without the watermark,
   and compares the report of BrewDesk with the warehouse by UTC day and by Berlin day. The plan of the cutover and the ways to capture changes come from common practice and documentation, and are marked as such. */
(function () {
  var B = LAB.b, G = LAB.get;
  var X = G.text, n = G.n, m = G.money;
  var K = G.counts('cutover'), NV = K.naive, FIN = K.final, REV = K.reversed, UG = K.unguarded['312'], UG1 = K.unguarded['123'];
  var R = G.table('cutover.rounds').rows, V = G.table('cutover.reversed').rows, D = G.table('cutover.dual').rows;
  var CUT = G.file('cutover.py');
  var HELD = V[1][2] + V[2][2];
  var WM = K.watermarks;

  G.expect(K.rows === 305 && K.events === 293 && K.inserts === 206 && K.updates === 85 && K.deletes === 14 && K.out_of_order === 150 && K.replayed === 12 && K.late_inserts === 7 && K.rows - K.events === K.replayed && K.inserts + K.updates + K.deletes === K.rows, 'the change file has 305 rows for 293 events, and the rows hold 206 inserts, 85 updates and 14 deletes, 12 rows sent twice, 150 rows after a higher sequence number and 7 late inserts');
  G.expect(NV.orders === 3117 && NV.want === 3105 && NV.twice === 11 && NV.extra === 1 && NV.status === 1 && NV.total === 3 && NV.missing === 0 && NV.differences === 16 && K.naive_lost === 6 && K.naive_hit === 11 && NV.orders - NV.want === NV.twice + NV.extra, 'one statement for each event ends with 3,117 order rows for 3,105 orders and 16 differences: 11 numbers twice, 1 deleted order that stayed, 1 wrong status, 3 wrong totals');
  G.expect(R.length === 3 && R[0][1] === 1 && R[0][2] === 101 && R[1][1] === 102 && R[1][2] === 203 && R[2][1] === 204 && R[2][2] === 305 && R[0][7] === 180 && R[1][7] === 100 && R[2][7] === 0 && FIN.differences === 0 && FIN.orders === 3105, 'three rounds over rows 1 to 101, 102 to 203 and 204 to 305 take the difference from 180 to 100 to 0');
  G.expect(R[0][3] === 87 && R[0][4] === 65 && R[0][5] === 17 && R[0][6] === 3, 'round 1 has the newest event of 87 orders: 65 inserts, 17 updates, 3 deletes');
  G.expect(REV.differences === 0 && V.length === 3 && V[0][0] === 3 && V[0][2] === 0 && HELD === 16, 'run in the order 3, 1, 2 the job leaves 10 and 6 orders alone and ends with no difference');
  G.expect(UG.differences === 16 && UG.extra === 4 && UG.status === 4 && UG.total === 8 && UG.missing === 0 && UG.twice === 0 && UG1.differences === 0 && HELD === UG.differences, 'without the watermark, rounds run in the order 3, 1, 2 end with 16 wrong orders (4 came back, 4 wrong statuses, 8 wrong totals), the same 16 that the watermark leaves alone');
  G.expect(K.again.length === 2 && K.again[0][3] === 100 && K.again[1][3] === 247 && K.again[0][0] + K.again[0][1] + K.again[0][2] + K.again[1][0] + K.again[1][1] + K.again[1][2] === 0 && WM[0] === 247 && WM[1] === 14 && WM[1] === K.deletes, 'a second run changes no row, and the watermark table holds 247 orders, the 14 deleted ones included');
  G.expect(D.length === 7 && K.dual.join() === '6,7,0' && D[0][1] === 19 && D[0][3] === 18 && D[0][5] === 19, 'six of seven days differ by the UTC day and none by the Berlin day');

  LAB.addChapter({
    id: 'm4', n: 4, title: 'Catch up and switch', short: 'Cut over', blurb: 'A change feed that arrives late, twice and out of order, a catch-up that a rerun cannot break, and a switch with a way back', minutes: 55,
    focus: ['mart', 'stg'],
    goals: [
      'Apply a **change feed** that is late, doubled and out of order, and end with the same table as the source.',
      'Make the catch-up **safe to run again**, with a watermark for each order and one MERGE.',
      'Compare the old and the new system on the **business day**, not on the UTC day.',
      'Plan the cutover in **seven steps**, with one short downtime and a way back.'
    ],
    say: 'BrewDesk does not stop at the export. It keeps taking orders, and its capture job writes every change to a file that is late, doubled and out of order. In this mission we apply that file, compare the two systems for a week, and plan the switch.',
    scenes: [
      B.flow({
        id: 'm4-flow-cdc', t: 1, src: 'rec', title: 'Catching up the changes after the export', g: 'cdc', legend: true,
        steps: [
          { say: 'BrewDesk keeps taking orders after the export. Its capture job writes every change to `changes.dat`: **' + K.rows + '** rows for **' + K.events + '** events. The rows hold **' + K.inserts + '** inserts, **' + K.updates + '** updates and **' + K.deletes + '** deletes. The file is late, doubled and out of order. Press Next.', focus: ['feed', 'rounds', 'latest', 'state', 'merge', 'orders'], cap: 'A feed that you cannot trust to be in order.' },
          { say: 'Step 1. The job runs in **rounds**, each over a part of the file. Here they are rows ' + R[0][1] + ' to ' + R[0][2] + ', ' + R[1][1] + ' to ' + R[1][2] + ' and ' + R[2][1] + ' to ' + R[2][2] + '. A real job runs every night or every few minutes.', on: ['e1'], focus: ['feed', 'rounds'], tags: ['tg_out'], cap: 'Rounds, not one big file.' },
          { say: 'Step 2. In each round keep the **newest event of each order**, by the sequence number `seq` that BrewDesk writes, and not by the position in the file. **' + K.out_of_order + '** rows arrive after a row with a higher `seq`.', on: ['e2'], focus: ['rounds', 'latest'], cap: 'Newest by seq.' },
          { say: 'Step 3. Drop an event that is **not newer than the watermark** of its order: the last `seq` that was applied, one row for each order. This step makes the order of the rounds irrelevant.', on: ['e3'], focus: ['state', 'latest'], cap: 'The watermark remembers.' },
          { say: 'Step 4. Write what is left with **one MERGE**: delete, update or insert, depending on the event and on whether the order is in the table.', on: ['e4', 'e5'], focus: ['latest', 'merge', 'orders'], cap: 'One statement decides.' },
          { say: 'Step 5. Move the watermarks to the new `seq`, **deleted orders included**. A second run of the same round finds nothing newer and changes nothing.', on: ['e6'], focus: ['merge', 'state'], tags: ['tg_idem'], cap: 'Safe to run again.' }
        ]
      }),

      B.term({
        id: 'm4-term-naive', t: 1, src: 'rec', title: 'The change file, applied one statement at a time',
        say: 'First the simple way: one statement for each event, in the order of the file. This is `cutover.py` on a copy of the migrated orders. Press Next.',
        lines: function () { return G.plain('python cutover.py\n' + G.grep(X('cutover.run'), /^(changes|naive):/)); },
        after: 'BrewDesk wrote **' + K.rows + '** rows for **' + K.events + '** events. **' + K.replayed + '** rows were sent twice, **' + K.out_of_order + '** arrive after a row with a higher sequence number, and **' + K.late_inserts + '** inserts arrive after a later change of the same order. Applied in the order of the file, **' + K.naive_lost + '** updates found no row to change and **' + K.naive_hit + '** inserts met an order with the same number. The table ended with **' + n(NV.orders) + '** order rows for **' + n(NV.want) + '** orders: **' + NV.differences + '** differences, which are **' + NV.twice + '** numbers twice, **' + NV.extra + '** order that BrewDesk had deleted, **' + NV.status + '** wrong status and **' + NV.total + '** wrong totals. No statement failed. The only sign is a count that is off by **' + (NV.orders - NV.want) + '**.',
        afterKind: 'tip',
        doneSay: 'Nothing failed, and the table is wrong. That is the case for the checks of mission 3.'
      }),

      B.bug({
        id: 'm4-bug-naive', t: 1, q: 'BrewDesk sent some rows twice. Click the statement that puts an order into the table a second time.',
        file: 'catch_up.sql', lang: 'sql',
        code: '-- one statement for each event, in the order of the file\nINSERT INTO orders VALUES (:id, :customer, :store, :at, :status, :total, :note);\nUPDATE orders SET status = :status, total = :total WHERE order_id = :id;\nDELETE FROM orders WHERE order_id = :id;\n',
        bad: [2],
        hint: 'What does an INSERT do when the order number is already in the table?',
        why: 'An `INSERT` does not look at what the table holds. **' + K.naive_hit + '** inserts met an order with the same number, so **' + NV.twice + '** numbers are in the table twice. The statement did not fail, because the target has no enforced key. Snowflake and BigQuery accept the same second row, because they do not enforce a declared primary key. A key that does stop the second row, as in DuckDB, stops the job halfway through the file instead. Either way the job is not safe to run again: run it twice and every insert adds another row.',
        fix: 'MERGE INTO orders t USING newest e ON t.order_id = e.src_key\nWHEN MATCHED AND e.op = \'D\' THEN DELETE\nWHEN MATCHED THEN UPDATE SET status = e.status, total = e.total\nWHEN NOT MATCHED AND e.op <> \'D\' THEN INSERT (order_id, status, total) VALUES (e.src_key, e.status, e.total);\n',
        cheer: 'A blind insert is a copy waiting to happen.'
      }),

      B.code({
        id: 'm4-code-round', t: 2, src: 'rec', title: 'cutover.py: the simple job and the job with a watermark', file: 'cutover.py', lang: 'python', code: CUT,
        steps: [
          { say: 'The simple job first. It reads the events in the order of the file and sends one statement for each. Press Next.', lines: G.span(CUT, /^def naive/, /return lost, hit_twice/) },
          { say: 'The job with a watermark is one function that runs once for each round. This is all of it.', lines: G.span(CUT, /^def ordered_round/, /return done, skipped/) },
          { say: 'The newest event of each order in this round. `QUALIFY` keeps the row with the highest `seq` for each order.', lines: G.span(CUT, /CREATE OR REPLACE TEMP TABLE latest AS/, /QUALIFY row_number/) },
          { say: 'The watermark. An event goes on only when its `seq` is higher than the one stored for its order. With `guard=False` this join is missing, which is the experiment of the lab.', lines: G.span(CUT, /if guard:/, /SELECT \* FROM latest'\)/) },
          { say: 'One `MERGE`: a delete event removes the row, an event for a row that is there updates it, and an event for a row that is not there inserts it, unless it is a delete. `RETURNING merge_action` counts what it did.', lines: G.span(CUT, /acts = con\.execute\("""MERGE INTO orders/, /RETURNING merge_action/) },
          { say: 'Then the watermarks move to the new `seq`, the deleted orders included. The second run of a round reads these numbers and finds nothing newer.', lines: G.span(CUT, /INSERT INTO cdc_state/, /ON CONFLICT/) }
        ],
        note: 'The tables are DuckDB tables. In Snowflake, BigQuery or Databricks the same job is a MERGE with the same three branches. Only the names of the pieces change.'
      }),

      B.term({
        id: 'm4-term-rounds', t: 1, src: 'rec', title: 'The same file, applied in rounds',
        say: 'Now the job with a watermark, in three rounds over the same file. After each round `cutover.py` compares the table with what BrewDesk really holds. Press Next.',
        lines: function () { return G.plain('python cutover.py\n' + G.grep(X('cutover.run'), /^ordered: (round [123] \||after round|round 3 again|the whole file again|final|the watermark)/)); },
        after: 'Round 1 reads rows **' + R[0][1] + '** to **' + R[0][2] + '** and finds the newest event of **' + R[0][3] + '** orders: **' + R[0][4] + '** inserts, **' + R[0][5] + '** updates and **' + R[0][6] + '** deletes. After round 1 the table is **' + R[0][7] + '** orders away from BrewDesk, after round 2 **' + R[1][7] + '**, after round 3 **' + R[2][7] + '**. A table is not right after one round of a job that reads a part of the feed, and it is right after the last. Then round 3 again changes nothing and leaves **' + K.again[0][3] + '** of **' + K.again[0][4] + '** orders alone, and the whole file again leaves **' + K.again[1][3] + '** of **' + K.again[1][4] + '** alone. The watermark table holds **' + WM[0] + '** orders, **' + WM[1] + '** of them deleted.',
        afterKind: 'tip',
        doneSay: 'A job that can be run again is a job that can fail and be started again.'
      }),

      B.widget({ id: 'm4-lab-catch', kind: 'catchlab', t: 1, src: 'rec', title: 'Lab: five ways to apply the same change file' }),

      B.bug({
        id: 'm4-bug-guard', t: 2, q: 'This catch-up round was written without the watermark. Click the line that lets an old event overwrite a newer one.',
        file: 'catch_up_round.py', lang: 'python',
        code: `def catch_up_round(con, lo, hi):
    con.execute("""CREATE OR REPLACE TEMP TABLE todo AS
SELECT e.* FROM events e WHERE e.src_row BETWEEN %d AND %d
QUALIFY row_number() OVER (PARTITION BY e.src_key ORDER BY e.seq DESC) = 1""" % (lo, hi))
    con.execute("""MERGE INTO orders t USING todo e ON t.order_id = e.src_key
WHEN MATCHED AND e.op = 'D' THEN DELETE
WHEN MATCHED THEN UPDATE SET status = e.status, total = e.total
WHEN NOT MATCHED AND e.op <> 'D' THEN INSERT (order_id, status, total) VALUES (e.src_key, e.status, e.total)""")
`,
        bad: [3],
        hint: 'Where does the job ask what the table already holds for this order?',
        why: 'Line 3 takes **every** event of the round and never asks what the table already holds. The newest event of a round is not the newest event of the order. In the normal order of rounds, 1, 2, 3, this job ends right on the recorded file (**' + UG1.differences + '** differences), which is why nobody notices. The night that a round runs late, in the order 3, 1, 2, it ends with **' + UG.differences + '** wrong orders: **' + UG.extra + '** deleted orders that came back, **' + UG.status + '** wrong statuses and **' + UG.total + '** wrong totals. The job with a watermark ends with **' + REV.differences + '**.',
        fix: `def catch_up_round(con, lo, hi):
    con.execute("""CREATE OR REPLACE TEMP TABLE latest AS
SELECT e.* FROM events e WHERE e.src_row BETWEEN %d AND %d
QUALIFY row_number() OVER (PARTITION BY e.src_key ORDER BY e.seq DESC) = 1""" % (lo, hi))
    con.execute("""CREATE OR REPLACE TEMP TABLE todo AS
SELECT l.* FROM latest l LEFT JOIN cdc_state s ON s.order_id = l.src_key
WHERE l.seq > coalesce(s.applied_seq, 0)""")
    con.execute("""MERGE INTO orders t USING todo e ON t.order_id = e.src_key
WHEN MATCHED AND e.op = 'D' THEN DELETE
WHEN MATCHED THEN UPDATE SET status = e.status, total = e.total
WHEN NOT MATCHED AND e.op <> 'D' THEN INSERT (order_id, status, total) VALUES (e.src_key, e.status, e.total)""")
    con.execute("""INSERT INTO cdc_state SELECT src_key, seq, op = 'D' FROM todo
ON CONFLICT (order_id) DO UPDATE SET applied_seq = excluded.applied_seq, is_deleted = excluded.is_deleted""")
`,
        cheer: 'The newest event of a round is not the newest event of the order.'
      }),

      B.quiz({
        id: 'm4-q-delete', t: 1,
        q: 'BrewDesk deleted an order (`seq` 21). Its insert (`seq` 20) reaches the warehouse **after** the delete. What keeps the order from coming back?',
        opts: [
          { t: 'The watermark table keeps the `seq` of the deleted order, so the older insert is dropped', fb: '' },
          { t: 'The MERGE refuses to insert an order that was deleted before', fb: 'A MERGE knows only the rows that are in the table now. A deleted row is not there, so for the MERGE the insert is a new row.' },
          { t: 'The primary key of the orders table', fb: 'A key stops a second row with the same number. It does not remember a row that is gone.' },
          { t: 'Remove the watermark of an order when its delete is applied, to keep the table small', fb: 'Then the late insert is newer than nothing, and it goes in. That is how deleted orders come back: without the watermark, **' + UG.extra + '** did.' }
        ],
        ok: 0,
        why: 'The watermark table stores the last `seq` applied for each order, **including the deleted ones**: **' + WM[1] + '** of its **' + WM[0] + '** orders are deleted. An insert with a lower `seq` is dropped, whenever it arrives. The price is a table that keeps one row for every order that ever changed.'
      }),

      B.cmp({
        id: 'm4-cmp-cdc', t: 2, src: 'docs', title: 'Four ways to read the changes of a legacy system',
        say: 'BrewDesk wrote a feed for us. In a real project you pick how the changes are captured. Press Next for each way.',
        cols: ['Way', 'Reads', 'Sees deletes', 'Load on the source', 'Catch'],
        hl: 2,
        rows: [
          ['log-based', 'the log of the database', 'yes', 'low', 'needs log access and a supported database'],
          ['trigger-based', 'an audit table filled by triggers', 'yes', 'every write does more work', 'needs the right to add triggers'],
          ['timestamp polling', 'rows with a newer updated_at', 'no', 'one query for each poll', 'misses deletes and changes with no new timestamp'],
          ['snapshot comparison', 'a full copy against the last copy', 'yes', 'a full read each time', 'cost grows with the table']
        ],
        steps: [
          { upto: 1, say: '**Log-based** capture reads the log that the database already writes. It sees every insert, update and delete in commit order, with little load on the source. Debezium, AWS DMS, Google Datastream, Qlik Replicate and Oracle GoldenGate work this way. The feed of BrewDesk looks like their output: an operation, a sequence number and the new values.' },
          { upto: 2, say: '**Trigger-based** capture writes each change to an audit table from inside the transaction. It sees deletes, and it makes every write on the legacy system slower. You need the right to add triggers to a system that you may not be allowed to touch.' },
          { upto: 3, say: '**Timestamp polling** asks for the rows with an `updated_at` above the last value. It is simple, and it cannot see a row that was deleted, or a row that changed without a new timestamp. Loaders with an incremental mode, such as Airbyte, work like this when no log reader is set up.' },
          { upto: 4, say: '**Snapshot comparison** reads the whole table again and compares it with the last copy, as the bucket diff of mission 3 does. It sees everything, and costs a full read each time. For a table of a few hundred thousand rows it is often the simplest choice.' }
        ]
      }),

      B.talk({
        id: 'm4-talk-dual', t: 1, src: 'docs', title: 'The dual run: what you compare and when you stop',
        say: 'Before the switch, both systems report the same days. Press Next for each point.',
        items: [
          ['Compare what the business reads', 'Revenue per day, orders per store, the open orders. A table count can match while a report differs.', 'Compare the report and the table.'],
          ['Compare on the business day', 'BrewDesk cuts a day at midnight in Berlin. The warehouse keeps UTC instants. The next screen shows what that does to **' + D.length + '** days.', 'Cut the day the way the business does.'],
          ['Agree the exit rule first', 'For example seven days in a row without a difference, and a sign-off from the owner of the report. Without a rule, a dual run has no end.', 'Decide when it ends before it starts.'],
          ['Keep it short', 'Both systems cost people and money while it runs. A week fits a daily report. A report for the month end needs a month end inside the dual run.', 'A dual run is for days, not for months.']
        ],
        cols: 2
      }),

      B.widget({ id: 'm4-lab-day', kind: 'daylab', t: 1, src: 'rec', title: 'Lab: which day is a day?' }),

      B.quiz({
        id: 'm4-q-day', t: 1,
        q: 'The warehouse revenue differs from the BrewDesk report on **' + K.dual[0] + '** of **' + K.dual[1] + '** days. Every order is in the warehouse, and every amount is right. What do you check first?',
        opts: [
          { t: 'Where a day starts and ends: BrewDesk cuts at midnight in Berlin, and the warehouse stores UTC', fb: '' },
          { t: 'Load the seven days again', fb: 'The same instants make the same days. A second load of right data is the same wrong comparison.' },
          { t: 'Round the amounts to whole euros', fb: 'The number of orders differs too: **' + D[0][1] + '** in the report and **' + D[0][3] + '** in the warehouse on ' + D[0][0] + '. Rounding does not move an order.' },
          { t: 'Ask for a corrected BrewDesk report', fb: 'The report is right. Cut by the Berlin day, all **' + D.length + '** days match it.' }
        ],
        ok: 0,
        why: 'Berlin is one hour ahead of UTC in winter. The first hour of a Berlin day belongs to the day **before** in UTC, so the boundaries do not line up. The warehouse keeps the UTC instant, and the **report** converts it to the business day. Cut that way, **' + K.dual[2] + '** days differ.'
      }),

      B.flow({
        id: 'm4-flow-plan', t: 1, src: 'docs', title: 'The cutover plan in seven steps', g: 'cutover', legend: true,
        steps: [
          { say: 'A cutover is a plan, and a good plan has **one** short downtime. These are the seven steps in the order that migration guides describe. Nothing of this plan ran on a cloud service here. The catch-up, the checks and the dual run are recorded in this course. Press Next.', focus: ['export', 'catch', 'rec', 'dual', 'freeze', 'switch', 'back'], cap: 'Seven steps, one downtime.' },
          { say: 'Step 1. Take the **export**, a picture of BrewDesk at midnight on 1 December, and **catch up** the changes since then, in rounds. BrewDesk keeps taking orders, so the warehouse trails it a little.', on: ['e1'], focus: ['export', 'catch'], cap: 'The business keeps working.' },
          { say: 'Step 2. **Reconcile**: the four checks of mission 3 on the warehouse as it is. A failed check stops the plan here, while nothing depends on the warehouse yet.', on: ['e2'], focus: ['catch', 'rec'], cap: 'Stop here if a check fails.' },
          { say: 'Step 3. **Dual run**: BrewDesk and the warehouse report the same days, and you compare every day. Agree when it ends before it starts.', on: ['e3'], focus: ['rec', 'dual'], tags: ['tg_daily'], cap: 'Compare every day.' },
          { say: 'Step 4. **Freeze**: writes stop in BrewDesk. This is the only downtime. Run the last round of the catch-up until the feed is empty, and run the four checks once more.', on: ['e4'], focus: ['dual', 'freeze'], tags: ['tg_stop'], cap: 'The only downtime.' },
          { say: 'Step 5. **Switch** the readers (dashboards, exports, jobs) to the warehouse, in groups, so that one failure does not stop everything.', on: ['e5'], focus: ['freeze', 'switch'], cap: 'In groups.' },
          { say: 'Step 6. **Way back**: keep BrewDesk, complete and read-only, for an agreed time. A way back that nobody tested is a hope, so test it once before the switch.', on: ['e6'], focus: ['switch', 'back'], tags: ['tg_keep'], cap: 'Tested before the switch.' }
        ]
      }),

      B.order({
        id: 'm4-ord', t: 1, q: 'Put the cutover in the order that you run it.',
        items: ['Take the export and catch up the changes since then, in rounds', 'Run the four checks on the warehouse', 'Run both systems side by side and compare every day', 'Freeze writes in BrewDesk and apply the last events', 'Run the four checks once more on the final state', 'Switch the readers, in groups', 'Keep BrewDesk read-only for the agreed time, then switch it off'],
        why: 'The checks come before the dual run, because a failed check is cheap to fix while nothing depends on the warehouse. The freeze comes after the dual run, so the downtime is only the last round of events and the last check. The old system is switched off last: until then, going back costs a changed address and not a rebuild.'
      }),

      B.decide({
        id: 'm4-dec', t: 2, src: 'docs', title: 'Decision: how do you switch nine cafes in three weeks?',
        scenario: 'BrewDesk is switched off in three weeks. Its readers are the revenue dashboard that finance signs, a daily report for the nine cafe managers, and a nightly export to the accountant. How do you cut over?',
        opts: [
          { t: 'In phases by reader: the finance dashboard first, with a seven day dual run, then the daily report, then the export. One short freeze at the end for the last events', d: 'Each group of readers has its own proof in its own report, and a failure stops one group and not the business.', lose: 'It takes the longest, and two systems need care for a while. With three weeks left, the first dual run has to start in week one.' },
          { t: 'Big bang: switch every reader on one Sunday night', d: 'One freeze, one switch, and no weeks of double work.', lose: 'If a check fails on Sunday night you have hours, not days, to find out why, and every reader is affected at once.' },
          { t: 'Run both systems for all three weeks, then switch BrewDesk off', d: 'The safest for the numbers, because there is a lot of time to compare.', lose: 'A dual run is for days. Three weeks leave no time for the freeze, the last events or a way back, and finance is signing a number from a system that is already gone.' },
          { t: 'Move the data, switch BrewDesk off, and fix the reports afterwards', d: 'The fastest.', lose: 'The revenue per day is the one number that must match, and you cannot tell if it does. With BrewDesk gone there is no way back.' }
        ],
        pick: 0,
        why: 'The risk of a cutover sits with the readers, not with the copy. Splitting by reader group limits what one failure can break, and the dual run gives each group a proof in its own report. A few days of double work are a fair price.',
        when: 'Choose a big bang when the two systems cannot run together, for example when a licence ends on a fixed date, or when the two data models cannot be mixed. Then the rehearsal is the safety: run the whole plan twice on a copy and time it.'
      }),

      B.incident({
        id: 'm4-inc', t: 2, src: 'rec', title: 'Incident: the warehouse has 12 orders more than BrewDesk', time: '08:05',
        alert: '**After the catch-up, the revenue dashboard counts ' + n(NV.orders) + ' orders for the period, and BrewDesk says ' + n(NV.want) + '.** The job ran without an error. This case is built from the recorded run that applies the change file one statement at a time.',
        clues: ['The catch-up applied the **' + K.rows + '** rows of the change file one statement at a time, in the order of the file', 'The table holds **' + n(NV.orders) + '** order rows for **' + n(NV.want) + '** orders', '**' + NV.twice + '** order numbers are in the table twice', '**' + K.naive_lost + '** updates found no row to change'],
        opts: [
          { t: 'Look at the keys that are in the table twice, compare their events with the change file, and replace the job with rounds that keep the newest event of each order and a watermark', fb: '' },
          { t: 'Delete the extra ' + NV.twice + ' rows by hand', fb: 'Which of the two rows of an order is right? The table does not say. The **' + K.naive_lost + '** updates that found no row, the wrong status and the wrong totals stay as they are.' },
          { t: 'Run the catch-up again', fb: 'The job is not safe to run again. Every insert that was sent twice adds one more row, and the table moves further from BrewDesk.' },
          { t: 'Add a primary key on order_id', fb: 'In DuckDB the job would stop at the first second row, with part of the file applied. Snowflake and BigQuery accept the second row, because they do not enforce a declared key. A key reports a problem, and the rows stay wrong.' }
        ],
        best: 0,
        why: 'The numbers say what happened. **' + K.replayed + '** rows of the file were sent twice, and **' + K.naive_hit + '** inserts met an order with the same number. **' + K.late_inserts + '** inserts arrive after a later change of their order, so **' + K.naive_lost + '** updates found no row. One statement for each event trusts the order of the file, and the file is not in order. The job with the newest event of each order and a watermark ended with **' + FIN.differences + '** differences.',
        checks: [
          ['Compare the counts', n(NV.orders) + ' order rows in the table, ' + n(NV.want) + ' in BrewDesk.'],
          ['Look for keys that are in the table twice', NV.twice + ' order numbers appear twice.'],
          ['Read the events of an order whose update found no row', 'The update came first in the file and the insert after it: ' + K.late_inserts + ' inserts arrive after a later change of their order.'],
          ['Compare with what BrewDesk holds', NV.differences + ' differences: ' + NV.twice + ' numbers twice, ' + NV.extra + ' order that BrewDesk deleted, ' + NV.status + ' wrong status and ' + NV.total + ' wrong totals.']
        ],
        tell: 'The catch-up applied the change file one row at a time in the order of the file. The file has **' + K.replayed + '** rows that were sent twice and **' + K.out_of_order + '** rows that arrive after a row with a higher sequence number, so **' + NV.twice + '** orders were inserted twice, **' + K.naive_lost + '** updates found nothing to change and one deleted order stayed. I replaced the job with rounds that keep the newest event of each order, with a watermark. After three rounds the table equals BrewDesk, and a round run again changes nothing.',
        prevent: ['A catch-up that is **safe to run again**', 'The reconciliation checks **after every round**', 'A test with a change file that is **late, doubled and out of order**']
      }),

      B.qa({
        id: 'qa-cdc-order', t: 1, tag: 'Migration', secs: 75,
        q: 'A change feed arrives late, twice and out of order. How do you apply it to the target?',
        pts: ['Newest event of each key, by the source sequence number', 'A watermark for each key', 'One MERGE for insert, update and delete', 'A second run changes nothing'],
        short: 'I never apply a feed row by row in the order of the file. In my recording BrewDesk wrote **' + K.rows + '** rows for **' + K.events + '** events, **' + K.replayed + '** rows were sent twice and **' + K.out_of_order + '** arrive after a row with a higher sequence number. Applied one statement at a time, the table ended with **' + n(NV.orders) + '** order rows for **' + n(NV.want) + '** orders and **' + NV.differences + '** differences, and no statement failed. So the job works in rounds. In each round it keeps the **newest event of each order**, by the sequence number that the source writes, drops an event that is not newer than the **watermark** of its order, and writes the rest with **one MERGE**. Then it stores the new watermarks. After three rounds the table had **' + FIN.differences + '** differences, and a round that ran again left **' + K.again[0][3] + '** of **' + K.again[0][4] + '** orders alone. That is what lets me restart a dead job without a plan.',
        fu: [['Why the sequence number and not the position in the file or a timestamp?', 'The position is the order of arrival. A timestamp can tie, or be wrong by a clock that runs late. The sequence number says in which order the source made the changes. Where only a timestamp exists, I use it with the row id as a tie breaker, and I say that it is weaker.'], ['What if the feed has no sequence number?', 'Then I ask for one, or for the log position. Without it, the safe way is to read the current state of the changed keys from the source and replace them, and not to replay events.']],
        trap: 'Applying the events in the order of the file and hoping that the capture tool keeps the order.',
        real: 'Describe how you applied a change feed, and how you knew that the table was right.'
      }),

      B.qa({
        id: 'qa-cutover-plan', t: 1, tag: 'Migration', secs: 75,
        q: 'Walk me through how you would cut over from a legacy system to a new warehouse.',
        pts: ['A full copy, then catch up in rounds', 'Reconcile, then a dual run', 'A short freeze for the last events', 'Switch in groups, and keep a way back'],
        short: 'I keep the downtime to one short freeze. First a full export, a picture of the old system at a known time. Then I catch up the changes since then, in rounds, and I reconcile with four checks until they are quiet. Next comes a **dual run**: both systems report the same days and I compare every day. In my recording I compared the revenue of **' + D.length + '** days. **' + K.dual[0] + '** looked wrong until I cut the day at midnight in Berlin and not in UTC, and then **' + K.dual[2] + '** differed. When the numbers hold and the owners sign, I freeze writes, apply the last events, reconcile once more and switch the readers in groups. The old system stays read-only and complete for an agreed time, so that there is a way back. Before the cutover I write down who says go, who says stop, and which check decides.',
        fu: [['What is the only downtime?', 'The freeze: from the moment that writes stop in the old system until the readers use the new one. Everything before it runs while the business works.'], ['Big bang or phased?', 'Phased where the readers can be split and the two systems can run together. A big bang when they cannot, for example when a licence ends on a fixed date. Then I rehearse the whole plan on a copy.']],
        trap: 'Describing only the copy, and nothing about the checks, the freeze or the way back.',
        real: 'Describe a cutover that you ran or planned, and its go or no-go criteria.'
      }),

      B.qa({
        id: 'qa-deletes', t: 2, tag: 'Migration', secs: 75,
        q: 'How do you handle deleted rows in a change feed?',
        pts: ['A delete is an event with a sequence number', 'Keep the delete in the watermark', 'A late insert must not bring the row back', 'Choose a hard or a soft delete in the target'],
        short: 'A delete is an event like any other, so it has a sequence number and goes through the same rules. The trap is a **late insert**. In my feed **' + K.deletes + '** orders were deleted. Applied one statement at a time in the order of the file, a delete that arrived before its insert removed nothing, and the insert then put the order back: **' + NV.extra + '** order that BrewDesk had deleted stayed in the table. Rounds without the watermark, run in the order 3, 1, 2, brought back **' + UG.extra + '**. So the watermark table keeps the deleted orders with their sequence number: all **' + WM[1] + '** are in it, and an older insert or update is dropped. The price is a table that never forgets a key. In the target I choose between a hard delete, as in my MERGE, and a flag such as `is_deleted`, which keeps the history for audits.',
        fu: [['Hard delete or soft delete in the warehouse?', 'A soft delete, a flag or a valid-to date, when people audit or need the history. A hard delete when a rule says the data must go, for example a privacy request. I say which one I chose and why.'], ['How long do you keep the watermark of a deleted key?', 'As long as an older event for it can still arrive. That depends on the source and the capture tool, so I ask for the longest delay and add a margin.']],
        trap: 'Forgetting that a delete can arrive before the insert it belongs to.',
        real: 'Describe how a delete went wrong in a pipeline.'
      }),

      B.qa({
        id: 'qa-rollback', t: 2, tag: 'Migration', secs: 75,
        q: 'What is your way back if the cutover fails?',
        pts: ['Keep the old system complete and read-only', 'Name the point of no return in advance', 'Test the way back once', 'Data written after the switch must go back too'],
        short: 'The way back is part of the plan, and it needs data. I keep the old system with all its data, read-only, for an agreed time, for example **30 days**. Before the switch I name the **point of no return**: the moment when new orders exist only in the new system. Before it, going back means pointing the readers at the old system again. After it, going back means copying the new orders back, so I test that path once and measure how long it takes. The stop criteria are written before the cutover: the four reconciliation checks with no difference, and the revenue per business day equal on all the days of the dual run. In my recording that was **' + (D.length - K.dual[2]) + '** of **' + D.length + '** days by Berlin day. The old system is switched off last, after the agreed time without an incident.',
        fu: [['Who decides to go back?', 'A named person, with the stop criteria written before the cutover, so that nobody has to argue at two in the morning.'], ['What if you cannot keep the old system?', 'Then the last full export and the change feed are the way back. I keep both, encrypted, and I test a restore from them.']],
        trap: 'Saying that you would restore a backup, without saying who decides and how long it takes.',
        real: 'Describe a release or a cutover that you rolled back, and what made it possible.'
      }),

      B.qa({
        id: 'qa-dual-run', t: 2, tag: 'Migration', secs: 75,
        q: 'What do you compare in a dual run, and when do you stop it?',
        pts: ['The reports that the business reads', 'The business day, not the UTC day', 'An exit rule agreed in advance', 'Every day of it costs double work'],
        short: 'I compare what the business reads, such as revenue and orders for each store and day, and I do not stop at table counts. I cut the day the way the business does. In my recording the warehouse stores UTC instants and BrewDesk reports by Berlin day. By UTC day **' + K.dual[0] + '** of **' + K.dual[1] + '** days differed, although every order and every amount was right: on ' + D[0][0] + ' BrewDesk had **' + D[0][1] + '** orders and the UTC day **' + D[0][3] + '**. By Berlin day **' + K.dual[2] + '** differed. A dual run that compares the wrong day finds a difference every day, and people stop trusting it. I agree the exit rule before it starts, for example seven days in a row without a difference and a sign-off from finance, and I keep it short, because two systems cost money and people while it runs.',
        fu: [['Why not compare table counts only?', 'The business reads reports. A count can match while a report differs, as the day boundary shows.'], ['What do you do with a difference on day 5?', 'Find it by key first, with the checks of mission 3. Fix the rule, load the affected days again, and restart the count of matching days.']],
        trap: 'Comparing in UTC because that is how the data is stored.',
        real: 'Describe a comparison between an old and a new system, and what you did with the differences.'
      }),

      B.recap({
        id: 'm4-recap', n: 4, badge: 'Cutover Lead', color: '#F59E0B',
        pts: [
          'A change feed is **late, doubled and out of order**: **' + K.rows + '** rows for **' + K.events + '** events here. One statement at a time ended with **' + n(NV.orders) + '** order rows for **' + n(NV.want) + '** orders and **' + NV.differences + '** differences, with no error.',
          'Rounds that keep the **newest event of each order**, a **watermark** for each order and **one MERGE** brought the orders that differ from BrewDesk down in three rounds: **' + R[0][7] + '**, **' + R[1][7] + '**, **' + R[2][7] + '**. A round run again leaves **' + K.again[0][3] + '** of **' + K.again[0][4] + '** orders alone.',
          'Without the watermark, rounds that run in the order 3, 1, 2 end with **' + UG.differences + '** wrong orders, **' + UG.extra + '** of them deleted orders that came back.',
          'A dual run compares **what the business reads, on the business day**: **' + K.dual[0] + '** of **' + K.dual[1] + '** days differed by UTC day, **' + K.dual[2] + '** by Berlin day.',
          'A cutover has **seven steps and one short downtime**: export and catch up, reconcile, dual run, freeze, switch, and a way back that was tested.'
        ],
        lines: [
          'I can apply a change feed that is late, doubled and out of order.',
          'I can explain what a watermark protects against.',
          'I can plan a cutover with one downtime and a way back.'
        ]
      })
    ]
  });
})();
