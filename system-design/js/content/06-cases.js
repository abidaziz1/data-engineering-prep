/* Mission 6: four designs, start to finish.
   Each case takes one request through the questions of the course (how much, how fast, where to store it, what repeats, what to watch) and uses the numbers that missions 1 to 5 recorded.
   One recording is new: stores.py counts the orders of each of the 12 stores for every hour and tries three alert rules for one store.
   The shape of each design and the choice of tools are from documentation and did not run. Kafka, Flink, a serving store and a feature store are not in the recording. */
(function () {
  var B = LAB.b, G = LAB.get;
  var C = G.counts, X = G.text, n = G.n, one = G.one;
  var EV = C('events'), LA = C('ladder'), BF = C('backfill'), FT = C('features'), ST = C('stores'), WN = C('windows'), CP = C('compact'), SM = C('semantics'), VOL = C('volume');
  var T1 = G.row('ladder', 'today'), Y3 = G.row('ladder', 'year 3'), GL = G.row('ladder', 'global');
  var PQ = G.row('formats.sizes', 'parquet, zstd'), JS = G.row('formats.sizes', 'json lines');
  var X3 = LA.scales[1][2], ST3 = LA.scales[1][1];
  var PEAKX = one(G.row('traffic.today', 'minute').times_average);
  var LATE1M = G.row('traffic.late', 'more than 1 minute'), LATE1H = G.row('traffic.late', 'more than 1 hour');
  var SKH = G.row('skew.keys', 'store_id of the orders, hashed'), SKS = G.row('skew.keys', 'session_id, hashed');
  var SPY = G.file('stores.py'), SRUN = X('stores.run');
  var ONE_USER_HOURLY = G.table('layout.queries').rows.filter(function (x) { return x[0] === 'by hour' && x[1] === 'one user, all month'; })[0];
  var CONSUMER = 500, TABLET_S = 30;

  function strat(name) {
    var r = G.table('windows.strategies').rows.filter(function (x) { return x[0] === name; })[0];
    if (!r) throw new Error('windows.strategies has no row ' + name);
    return { dropped: r[1], share: r[2], corrections: r[3], wrong: r[4], wrongShare: r[5], median: r[6], p95: r[7], longest: r[8] };
  }
  var S10 = strat('bound 10 s, allowed 0 s'), S10L = strat('bound 10 s, allowed 21600 s');
  function vrule(name) {
    var r = G.table('volume.rules').rows.filter(function (x) { return x[0] === name; })[0];
    if (!r) throw new Error('volume.rules has no row ' + name);
    return { month: r[1], hours: r[2], day: r[3] };
  }
  var V1000 = vrule('below 1,000 an hour'), VHALF = vrule('below half of the usual for the hour');
  function rr(job, run) {
    var r = G.table('backfill.reruns').rows.filter(function (x) { return x[0] === job && x[1] === run; })[0];
    if (!r) throw new Error('backfill.reruns has no row ' + job + ' / ' + run);
    return { rows: r[3], files: r[4], distinct: r[5] };
  }
  var AP2 = rr('append', 2), OW2 = rr('overwrite', 2);
  function ar(unit, by) {
    var r = G.table('backfill.arrived').rows.filter(function (x) { return x[0] === unit && x[1] === by; })[0];
    if (!r) throw new Error('backfill.arrived has no row ' + unit + ' / ' + by);
    return { arrived: r[2], missing: r[3], share: r[4] };
  }
  var D_EARLY = ar('day', '00:05 the next day'), D_FULL = ar('day', '06:00 the next day');
  function sem(design, log) {
    var t = { schedules: 0, ok: 0 };
    G.table('semantics.matrix').rows.forEach(function (x) { if (x[0] === design && x[1] === log) { t.schedules += x[3]; t.ok += x[6]; } });
    return t;
  }
  var KEYED = sem('write first, then commit, keyed sink', 'clean log'), KEYEDR = sem('write first, then commit, keyed sink', 'log with a producer retry');
  var FO = G.table('features.orders').rows;
  var LEAK = FO.filter(function (x) { return x[0] === 'the bucket holds an item view from after the order'; })[0];
  var BDIFF = FO.filter(function (x) { return x[0] === 'the bucket count differs from the point in time count'; })[0];
  var ODIFF = FO.filter(function (x) { return x[0] === 'the online count differs from the point in time count'; })[0];
  var FM = FT.mean;

  /* case 3: the stores */
  var SRULES = ['no order in the last hour', 'no order in the last 3 hours', 'no order where the usual is 5 or more'];
  var SFAILS = ['store 3 sends no orders from 07:00 to 09:00', 'store 3 sends no orders from 11:00 to 14:00', 'store 3 sends no orders from 21:00 to 24:00'];
  function srule(i) {
    var r = G.table('stores.rules').rows.filter(function (x) { return x[0] === SRULES[i]; })[0];
    if (!r) throw new Error('stores.rules has no row ' + SRULES[i]);
    return { month: r[1], cells: r[2], day: r[3], dayCells: r[4] };
  }
  function sfail(f, i) {
    var r = G.table('stores.failures').rows.filter(function (x) { return x[0] === SFAILS[f] && x[1] === SRULES[i]; })[0];
    if (!r) throw new Error('stores.failures has no row ' + SFAILS[f] + ' / ' + SRULES[i]);
    return { hours: r[2], caught: r[3], wait: r[4], other: r[5] };
  }
  function shour(h) {
    var r = G.table('stores.hours').rows[h];
    if (!r || r[0] !== (h < 10 ? '0' : '') + h + ':00') throw new Error('stores.hours has no row for hour ' + h);
    return { usual: r[1], empty: r[2], of: r[3] };
  }
  var SR = [srule(0), srule(1), srule(2)];
  var MORN = [sfail(0, 0), sfail(0, 1), sfail(0, 2)], NOON = [sfail(1, 0), sfail(1, 1), sfail(1, 2)], EVEN = [sfail(2, 0), sfail(2, 1), sfail(2, 2)];
  var H3 = shour(3), H8 = shour(8), H12 = shour(12), H18 = shour(18);
  var PER_CELL = Math.round(ST.orders / ST.store_hours * 100) / 100;
  var BY_STORE = G.table('stores.by_store').rows, STORE_MAX = Math.max.apply(null, BY_STORE.map(function (r) { return r[2]; })), STORE_MIN = Math.min.apply(null, BY_STORE.map(function (r) { return r[2]; }));
  function pct(a, b) { return (100 * a / b).toFixed(1).replace(/\.0$/, ''); }

  /* orders and the size of the tablet traffic: arithmetic on recorded numbers */
  var ORD = C('traffic').orders;
  var OPD = ORD.today, OPD3 = OPD * X3, ORD_S = Math.round(OPD3 / 86400 * 10) / 10, READS3 = Math.round(ST3 / TABLET_S);
  var CONS_PEAK = Math.ceil(Y3.peak_per_s / CONSUMER), CONS_AVG = Math.ceil(Y3.avg_per_s / CONSUMER);

  G.expect(Y3.stores === ST3 && Y3.events_per_day === T1.events_per_day * X3 && Y3.peak_per_s > 4 * Y3.avg_per_s, 'year 3 has 400 stores, 50 times the events of today, and a busiest minute more than 4 times the average');
  G.expect(CONS_PEAK === 4 && CONS_AVG === 1, 'at 500 events a second for one consumer, the peak needs 4 consumers and the average 1');
  G.expect(S10.dropped === 20423 && S10.wrong === 5165 && S10L.dropped === 0 && S10L.wrong === 0 && S10L.corrections === S10.dropped, 'a bound of 10 seconds drops 20,423 events, and allowed lateness of 6 hours drops none and sends the same number as corrections');
  G.expect(CP.files_before === 264 && CP.files_after === 1 && AP2.rows === 2 * OW2.rows && D_EARLY.missing > D_FULL.missing && D_FULL.missing === 0, 'compaction makes 264 files 1, an append doubles a day, and a day is complete at 06:00 the next day');
  G.expect(KEYED.ok === KEYED.schedules && KEYEDR.ok === KEYEDR.schedules && KEYED.schedules === 19 && KEYEDR.schedules === 22, 'the keyed sink was right in 19 of 19 and 22 of 22 crash schedules');
  G.expect(ST.store === 3 && ST.stores === 12 && ST.store_hours === 12 * 30 * 24 && ST.orders === FT.orders, 'the stores recording has 12 stores, 30 days, 8,640 store-hours and the 14,031 orders of the features recording');
  G.expect(ORD.today === FT.orders && ORD.sample === FT.orders && OPD === 14031 && OPD3 === 701550 && ORD_S === 8.1, 'one day at the size of today holds the same 14,031 orders as the 30 days of the sample, which makes 701,550 a day at year 3 and 8.1 a second');
  G.expect(SR[0].month > SR[1].month && SR[1].month > SR[2].month && SR[2].day === 0 && SR[0].month === ST.empty, 'the three rules alert less and less often, the third one on none of the 288 store-hours of a normal day, and the first one on every empty store-hour');
  G.expect(MORN[0].caught === 2 && MORN[1].caught === 0 && MORN[2].caught === 2 && MORN[2].wait === 1 && NOON[2].caught === 1 && NOON[2].wait === 3 && NOON[0].caught === 3 && EVEN[2].caught === 0 && EVEN[1].caught === 3, 'the third rule finds the morning outage after 1 hour and the noon outage after 3 hours, and says nothing in the evening');
  G.expect(H3.empty * 4 > H3.of * 3 && H8.empty <= 1 && H12.empty > H8.empty && H18.empty > H12.empty && STORE_MAX < 9, 'at 03:00 most store-hours are empty, at 08:00 almost none, and no store has more than 9% of the orders');
  G.expect(SKH.ratio > 5 && SKS.ratio < 1.5 && !!ONE_USER_HOURLY && ONE_USER_HOURLY[2] === 720, 'twelve store ids in 64 partitions are uneven, a session id is even, and one user sits in 720 of 720 hourly files');
  G.expect(LEAK[1] > 0.4 * FT.orders && ODIFF[1] < 0.05 * FT.orders && FM.bucket > FM['point in time'] && FM.online < FM['point in time'], 'the hourly bucket leaks the future into 43% of the orders, and the online count is a little lower than the point in time count');

  LAB.addChapter({
    id: 'm6', n: 6, title: 'Four designs, start to finish', short: 'Cases', blurb: 'Clickstream, orders, a store dashboard and features for a model, each with its numbers', minutes: 80,
    focus: ['src', 'stg', 'ing', 'mart', 'mon'],
    goals: [
      'Take one vague request through **size, speed, storage, repeats and alerts**, and say the number behind each answer.',
      'Read each design as a **flow**: which step can repeat, which can be late, and which can run alone.',
      'Name for each case the **first thing that breaks**, and the check that finds it.',
      'Defend a design in four minutes, with a size, a layout, a repeat rule and an alert.'
    ],
    say: 'Four requests, four designs. They use the questions of missions 1 to 5, and in each one something different breaks first. One recording is new: a store of the 30-day sample sells ' + PER_CELL + ' orders in an average hour, and ' + n(ST.empty) + ' of the ' + n(ST.store_hours) + ' store-hours have no order.',
    scenes: [
      /* ------------------------------------------------ case 1: clickstream analytics */
      B.flow({
        id: 'm6-c1-flow', t: 1, src: 'docs', title: 'Case 1: what customers do in the app', g: 'case1', legend: true,
        steps: [
          { say: 'The head of product wants to see what customers do in the app, live. The analysts want a table for each day. At year 3 the app sends ' + n(Y3.events_per_day) + ' events a day from ' + Y3.stores + ' stores. Press Next and follow the events.', focus: ['app', 'que', 'str', 'lak', 'liv', 'bat', 'whs'], cap: 'One request, two readers.' },
          { say: 'Step 1. The app sends every event into a **queue** with the session id as the key. The queue is sized for the busiest minute, ' + n(Y3.peak_per_s) + ' events a second, which is ' + PEAKX + ' times the average of ' + one(Y3.avg_per_s) + '.', on: ['e1'], focus: ['app', 'que'], tags: ['tg_peak'], cap: 'Size for the peak.' },
          { say: 'Step 2. A **stream job** reads the queue, counts events in windows of five minutes, and writes the counts to a **live store** that keeps the last 24 hours. A watermark decides how long a window waits for late events.', on: ['e2', 'e4'], focus: ['que', 'str', 'liv'], tags: ['tg_late'], cap: 'Fast, and a little wrong.' },
          { say: 'Step 3. A second reader writes every event to the **lake** as Parquet by hour. Small files are slow to read, so a job joins them: on the recorded day, ' + CP.files_before + ' files of five minutes became ' + CP.files_after + ', and ' + G.bytes(CP.bytes_before) + ' became ' + G.bytes(CP.bytes_after) + '.', on: ['e3'], focus: ['que', 'lak'], tags: ['tg_files'], cap: 'Keep every event.' },
          { say: 'Step 4. A **daily batch** reads the lake and replaces yesterday in the **warehouse**. It runs after 06:00: at 00:05, ' + D_EARLY.missing + ' of the ' + n(D_FULL.arrived) + ' events of the day had not arrived, and at 06:00 none. A rerun replaces the day, so it gives the same table.', on: ['e5', 'e6'], focus: ['lak', 'bat', 'whs'], tags: ['tg_chk'], cap: 'Exact, and a few hours late.' }
        ]
      }),

      B.cmp({
        id: 'm6-c1-cmp-numbers', t: 1, src: 'rec', title: 'Case 1 in numbers',
        say: 'Each mission gave this design one number and one decision. Press Next to read two rows at a time.',
        cols: ['Question', 'What I recorded', 'What it decides'],
        hl: 2,
        rows: [
          ['How much?', n(Y3.events_per_day) + ' events a day at year 3: ' + one(Y3.avg_per_s) + ' a second on average, ' + n(Y3.peak_per_s) + ' a second in the busiest minute', 'Size the queue and the consumers for the peak: ' + CONS_PEAK + ' consumers at ' + CONSUMER + ' a second each (the example of mission 1), not ' + CONS_AVG],
          ['How late?', n(LATE1M.events) + ' events (' + LATE1M.share + '%) arrive more than a minute late, and ' + n(LATE1H.events) + ' (' + LATE1H.share + '%) more than an hour', 'A watermark for the live view, and a batch that waits for the rest'],
          ['Which file?', 'Parquet with zstd: ' + PQ.per_event + ' bytes an event. JSON lines: ' + JS.per_event, 'The lake grows by ' + G.bytes(Y3.parquet_bytes_day) + ' a day and ' + G.bytes(Y3.parquet_bytes_year) + ' a year at year 3'],
          ['Which layout?', 'One day in five-minute folders is ' + CP.files_before + ' files. After compaction it is ' + CP.files_after, 'Write by hour for freshness, and compact to a file for each day'],
          ['What repeats?', 'A day written twice holds ' + n(AP2.rows) + ' rows by append and ' + n(OW2.rows) + ' by overwrite', 'The batch replaces the day, never appends to it'],
          ['What do you watch?', 'A floor of 1,000 events an hour alerted on ' + V1000.month + ' of ' + VOL.hours + ' normal hours. Half of the usual level alerted on ' + VHALF.month, 'Compare each hour with its own usual level']
        ],
        steps: [
          { upto: 2, say: 'The **size** decides the queue and the consumers. The **late events** decide how long a window waits, and why the daily table does not come from the live job.' },
          { upto: 4, say: 'The **file** and the **layout** decide the bill and the speed of the batch. Both numbers come from files that DuckDB wrote and read, not from a guess.' },
          { upto: 6, say: 'The **repeat** rule and the **alert** decide whether somebody can trust the table on the day after a failure. Each row is a decision that you can say in one sentence.' }
        ]
      }),

      B.decide({
        id: 'm6-c1-dec', t: 2, src: 'rec', title: 'Decision: where does the warehouse read the day from?',
        scenario: 'The analysts want yesterday in the warehouse by 07:00. The stream job already counts events in windows of five minutes for the live view, and the lake holds every event as Parquet. **Where does the table for the day come from?**',
        opts: [
          { t: 'Add up the five-minute counts of the stream job', d: 'No second job to write or run.', lose: 'With a bound of 10 seconds and no allowed lateness, the recording dropped **' + n(S10.dropped) + '** events (' + S10.share + '%), and **' + n(S10.wrong) + '** windows ended with a wrong count (' + S10.wrongShare + '%). A live view can live with that. A report that finance reads cannot.' },
          { t: 'Read the day from the lake after 06:00, and replace the day in the warehouse', d: 'One job, written once, that you can run again for any day.', lose: 'The table is ready at about 06:00, not at midnight.' },
          { t: 'Let the app write every event to the warehouse as well', d: 'The warehouse is always current.', lose: 'The app would write ' + n(Y3.peak_per_s) + ' rows a second in the busiest minute, one row at a time, into a system that is built for large batches. And the app would fail whenever the warehouse is down. The queue is there to avoid both.' },
          { t: 'Load the lake files into the warehouse every five minutes', d: 'The analysts see the day grow.', lose: 'That is 288 loads a day. The report for yesterday is still not complete until 06:00, because ' + D_EARLY.missing + ' events of the day were missing at 00:05.' }
        ],
        pick: 1,
        why: 'The lake holds **every** event, so the day can be worked out again at any time. By 06:00 the next day none of the **' + n(D_FULL.arrived) + '** events of the recorded day was missing, and the write replaces the day: a second run gave **' + n(OW2.rows) + '** rows, where an append gave **' + n(AP2.rows) + '**. The stream job stays for the live view, where an error of a few percent is the price of a number within a minute.',
        when: 'Add up the counts of the stream only for a number that nobody signs, such as a live counter on a screen, and replace it with the batch result the next morning.'
      }),

      B.quiz({
        id: 'm6-c1-q-check', t: 2, src: 'rec',
        q: 'A check compares the stream total with the batch total for yesterday. The stream total is 3.4% lower, every day. What do you do?',
        opts: [
          { t: 'Find how late the missing events are. If they arrive after the watermark, add allowed lateness to the stream job, or call the live view approximate and the batch the number that counts. Then compare only windows that are older than the allowed lateness', fb: '' },
          { t: 'Page the on-call engineer: the pipeline loses 3.4% of the events', fb: 'The lake has all of them. The events are not lost: they arrived after their window had closed. In the recording the stream dropped **' + n(S10.dropped) + '** events, and the batch from the lake dropped none.' },
          { t: 'Raise the limit of the check to 5%, so that it stops firing', fb: 'The check would also stay quiet when 4% of the events are really lost. A limit that is chosen to be quiet is the mistake of mission 5, here with a different number.' },
          { t: 'Count by the time that the server received the event, because then the totals agree', fb: 'The totals agree, and the windows are wrong: **' + n(WN.processing.moved) + '** events (' + WN.processing.moved_share + '%) land in another window, and **' + n(WN.processing.wrong_windows) + '** windows (' + WN.processing.wrong_share + '%) hold a wrong count.' }
        ],
        ok: 0,
        why: 'Both jobs read the same events and count them by the time on the phone. The stream closes a window when its watermark passes, so late events miss it: **' + n(S10.dropped) + '** of them (' + S10.share + '%) with a bound of 10 seconds. With allowed lateness of 6 hours the stream dropped **' + S10L.dropped + '**, and sent **' + n(S10L.corrections) + '** corrections. A check with a limit of zero on old windows would then pass, and would fail on a real loss.'
      }),

      /* ------------------------------------------------ case 2: orders from the database to the warehouse */
      B.flow({
        id: 'm6-c2-flow', t: 1, src: 'docs', title: 'Case 2: every order in the warehouse within 15 minutes', g: 'case2', legend: true,
        steps: [
          { say: 'Finance wants every order in the warehouse within 15 minutes, and a cancelled order must leave the revenue. Today the app sends ' + n(OPD) + ' orders a day. At year 3 that is about ' + n(OPD3) + ' a day, ' + ORD_S + ' a second on average. The size is small. Press Next.', focus: ['ord', 'cdc', 'que', 'mrg', 'whs', 'chk', 'dlq'], cap: 'A small table, a strict reader.' },
          { say: 'Step 1. The **orders database** is the source of truth. A **change feed** reads its log, so every insert, update and delete arrives as it happened, and the app needs no new code.', on: ['e1'], focus: ['ord', 'cdc'], tags: ['tg_fill'], cap: 'Read the log, not the table.' },
          { say: 'Step 2. The feed puts each change on a **queue** with the order id as the key. All changes of one order go to one partition, so they stay in the order in which they happened.', on: ['e2'], focus: ['cdc', 'que'], tags: ['tg_order'], cap: 'One key, one order.' },
          { say: 'Step 3. A **merge job** reads the queue in batches. A queue delivers a message at least once, so the job has to expect the same change twice.', on: ['e3'], focus: ['que', 'mrg'], cap: 'Expect a repeat.' },
          { say: 'Step 4. The merge writes to the **warehouse table**, one row for each order. A repeat of a change changes nothing: a keyed write was right in ' + KEYED.ok + ' of ' + KEYED.schedules + ' crash schedules on a clean log, and in ' + KEYEDR.ok + ' of ' + KEYEDR.schedules + ' on a log with a producer retry (mission 4).', on: ['e4'], focus: ['mrg', 'whs'], tags: ['tg_idem', 'tg_del'], cap: 'A repeat changes nothing.' },
          { say: 'Step 5. A change that breaks a rule, such as a missing order id, goes to the **dead letters** with the reason. The merge goes on, and somebody reads that table every morning.', on: ['e5'], focus: ['mrg', 'dlq'], cap: 'Bad rows are kept.' },
          { say: 'Step 6. Every night a **check** compares the warehouse with the database: the orders and the sum of the totals for each day. It reads both sides, which is why two arrows end in it.', on: ['e6', 'e7'], focus: ['ord', 'whs', 'chk'], cap: 'Trust, then check.' }
        ]
      }),

      B.bug({
        id: 'm6-c2-bug', t: 1, src: 'docs', q: 'This merge applies the changes of the orders to the warehouse. Click the line that lets an old change overwrite a newer one.',
        file: 'merge_orders.sql', lang: 'sql',
        code: 'MERGE INTO warehouse.orders AS t\nUSING changes AS c\n  ON t.order_id = c.order_id\nWHEN MATCHED THEN\n  UPDATE SET status = c.status, total = c.total, version = c.version\nWHEN NOT MATCHED THEN\n  INSERT (order_id, status, total, version)\n  VALUES (c.order_id, c.status, c.total, c.version);\n',
        bad: [4],
        hint: 'What happens when the change for version 5 arrives after the change for version 6?',
        why: 'The merge writes every change it sees, in the order in which it sees it. A change that is delivered late, or twice, replaces a newer row with an older one, and the warehouse then shows the order as it was a minute ago. The queue keeps the changes of one order in order, but a retry, a replay or a second consumer can break that. Compare the **version** (the position in the database log) and write only when the change is newer. Keep only the newest change of each order inside one batch as well, because a merge with two source rows for one key is an error in most warehouses.',
        fix: 'MERGE INTO warehouse.orders AS t\nUSING changes AS c\n  ON t.order_id = c.order_id\nWHEN MATCHED AND c.version > t.version THEN\n  UPDATE SET status = c.status, total = c.total, version = c.version\nWHEN NOT MATCHED THEN\n  INSERT (order_id, status, total, version)\n  VALUES (c.order_id, c.status, c.total, c.version);\n',
        cheer: 'A repeat or an old change now changes nothing.'
      }),

      B.decide({
        id: 'm6-c2-dec', t: 2, src: 'docs', title: 'Decision: a customer cancels an order',
        scenario: 'A customer cancels order 4711 five minutes after paying, and the app **deletes the row** from the orders database. Finance wants the cancelled order out of the revenue, and wants to count how many orders were cancelled this month. **What does the warehouse do?**',
        opts: [
          { t: 'The change feed carries the delete. The merge sets `deleted_at` on the row and keeps it. A view hides the rows that have `deleted_at`', d: 'The revenue is right, the cancellations can be counted, and the history stays.', lose: 'Every report has to use the view. A report that reads the table directly counts the cancelled order.' },
          { t: 'The merge deletes the row from the warehouse table', d: 'The table is the same as the database.', lose: 'The cancellations cannot be counted any more. A delete that arrives **before** its insert (a replay, a retry) finds no row, does nothing, and the insert that follows brings the cancelled order back for good.' },
          { t: 'Copy the whole orders table every night and remove the orders that are not in the copy', d: 'No change feed is needed for deletes.', lose: 'A cancelled order stays in the revenue until the next morning, and an order that is created and cancelled between two copies is never seen at all.' },
          { t: 'Ask the app team to stop deleting, and write the status `cancelled`', d: 'The feed treats a cancellation as one more update.', lose: 'It is the cleanest answer, and it needs a change in another team\'s code, with a date that you do not control. The warehouse still has to handle the deletes that the app makes in the meantime.' }
        ],
        pick: 0,
        why: 'A delete is a fact that arrives like any other change, and it has to be **kept** as a fact. A flag with the time of the delete answers both questions of finance, keeps working when changes arrive out of order (the version guard of the merge decides which one wins), and is easy to undo.',
        when: 'If the app team can turn the cancellation into a status update, ask for it: every reader then gets it as a normal change. A person who asks to be erased is a different case. Their rows must be removed from every copy (mission 5), and a flag does not do that.'
      }),

      B.quiz({
        id: 'm6-c2-q-first', t: 2, src: 'docs',
        q: 'The change feed starts from now, and the warehouse needs the orders from the last three years too. How do you load them?',
        opts: [
          { t: 'Note the position in the database log, copy the table, load the copy, then start the feed from the position you noted. The merge by order id makes the overlap harmless', fb: '' },
          { t: 'Copy the table, and start the feed when the copy ends', fb: 'Every order that changed while the copy ran is wrong in the warehouse, and the feed starts after those changes, so nothing ever repairs them.' },
          { t: 'Copy the table at 03:00, when nobody orders', fb: 'Somebody does order. At 03:00 the recording still has an order in **' + (H3.of - H3.empty) + ' of ' + H3.of + '** store-hours, and a backend job can update an old order at any hour. One change between the copy and the start of the feed is enough to be wrong.' },
          { t: 'Replay the queue from the first message', fb: 'A queue keeps a few days (7 is a common default, from documentation). The orders go back three years.' }
        ],
        ok: 0,
        why: 'The noted position marks where the copy ends and the feed begins: everything before it is in the copy, everything after it is in the feed, and a change in the overlap is written twice, which a keyed write with a version guard allows. Write down the position **before** you start the copy.'
      }),

      /* ------------------------------------------------ case 3: the store dashboard and the alerts */
      B.flow({
        id: 'm6-c3-flow', t: 1, src: 'docs', title: 'Case 3: a live dashboard and an alert for each store', g: 'case3', legend: true,
        steps: [
          { say: 'The manager of each store wants a tablet with the orders of the last hour, fresh within a minute. The owner wants an alert when a store stops selling. There are ' + ST.stores + ' stores today and ' + Y3.stores + ' at year 3. Press Next.', focus: ['src', 'que', 'str', 'srv', 'tab', 'alr', 'lak'], cap: 'One number, two readers.' },
          { say: 'Step 1. Orders from the app and the tills go to a **queue** with the store id as the key. All orders of a store arrive in one partition, so one task can count them.', on: ['e1'], focus: ['src', 'que'], tags: ['tg_hot'], cap: 'The key is the store.' },
          { say: 'Step 2. A **stream job** counts the orders of each store in windows of five minutes. Twelve store ids hashed into 64 partitions leave the busiest partition with **' + SKH.biggest_share + '%**, which is **' + one(SKH.ratio) + '** times the average (mission 3).', on: ['e2'], focus: ['que', 'str'], tags: ['tg_fresh'], cap: 'Twelve keys, sixty-four partitions.' },
          { say: 'Step 3. The job writes the counts to a **serving store**: a lookup by store id that answers in a few milliseconds (documentation). It keeps one row for each store and each window, not the orders.', on: ['e3'], focus: ['str', 'srv'], cap: 'A lookup by key.' },
          { say: 'Step 4. Each **tablet** asks the serving store every ' + TABLET_S + ' seconds. At year 3 that is ' + READS3 + ' reads a second from ' + Y3.stores + ' tablets, which a lookup store handles easily. The tablet shows **when** its number was computed.', on: ['e4'], focus: ['srv', 'tab'], cap: 'A number and its age.' },
          { say: 'Step 5. An **alert rule** reads the same counts and compares each store with its usual level for the hour. A store with no order for an hour is normal at 03:00 and a problem at 08:00. The next scenes count it.', on: ['e5'], focus: ['srv', 'alr'], tags: ['tg_quiet'], cap: 'Quiet is not broken.' },
          { say: 'Step 6. The queue also feeds the **lake**, for the history and for a replay when the job has a bug. The tablet and the alert do not read it.', on: ['e6'], focus: ['que', 'lak'], cap: 'The history is elsewhere.' }
        ]
      }),

      B.term({
        id: 'm6-c3-term-stores', t: 1, src: 'rec', title: 'One store, one hour: how many orders?',
        say: 'I ran `stores.py`. It counts the orders of each of the **' + ST.stores + '** stores for every hour of the 30 days: **' + n(ST.store_hours) + '** store-hours. Then it tries three alert rules on them. Press Next.',
        lines: function () { return G.plain(G.grep(SRUN, /^(python|empty: |hour: (03|08):00|rule: )/)); },
        after: 'The `empty` line: **' + n(ST.empty) + '** of **' + n(ST.store_hours) + '** store-hours, **' + ST.empty_share + '%**, hold no order. The `hour` lines: at 03:00 **' + H3.empty + ' of ' + H3.of + '** store-days are empty, and at 08:00 only **' + H8.empty + '**. The `rule` lines: a rule that fires on silence alerts **' + n(SR[0].month) + '** times in a normal month. The third rule alerts **' + SR[2].month + '** times. The sample is a thin slice, one 30th of the daily traffic of today, so its stores are quiet. A busy store has fewer empty hours, so count yours before you choose a rule.',
        afterKind: 'tip',
        doneSay: 'Zero orders is a normal count for a store.'
      }),

      B.cmp({
        id: 'm6-c3-cmp-rules', t: 2, src: 'rec', title: 'Three rules for one store, three failures',
        say: 'The `rule` and `failure` lines in one table. **Normal month**: the alerts when nothing is wrong. The other columns are a failure that I made up on ' + ST.day + ': store 3 sends no orders from 07:00 to 09:00, from 11:00 to 14:00 or from 21:00 to 24:00. Press Next.',
        cols: ['Rule', 'Normal month', '07:00 to 09:00', '11:00 to 14:00', '21:00 to 24:00'],
        hl: 1,
        rows: SRULES.map(function (name, i) {
          function cell(f) { return f.caught ? 'Found after ' + f.wait + ' h, ' + (f.other ? f.other + ' other alerts' : 'no other alert') : 'Not found, ' + (f.other ? f.other + ' other alerts' : 'no other alert'); }
          return [name, n(SR[i].month) + ' of ' + n(SR[i].cells), cell(MORN[i]), cell(NOON[i]), cell(EVEN[i])];
        }),
        steps: [
          { upto: 1, say: 'Silence for an hour finds every failure after **1** hour. It also fires on **' + n(SR[0].month) + '** of **' + n(SR[0].cells) + '** normal store-hours, **' + SR[0].day + '** of the **' + SR[0].dayCells + '** on a normal day. Nobody can find the real alert in that.' },
          { upto: 2, say: 'Silence for **3** hours fires **' + n(SR[1].month) + '** times, **' + SR[1].day + '** on a normal day, and it misses the morning outage: the window of three hours still holds an order from 06:00.' },
          { upto: 3, say: 'Silence where **5 orders or more** are usual fires **' + SR[2].month + '** times in a month, **' + SR[2].day + '** on a normal day. It finds the morning outage after **1** hour and the noon outage after **3**, and ignores the night, where the usual level is about **0.2** orders an hour.' }
        ]
      }),

      B.quiz({
        id: 'm6-c3-q-zero', t: 1, src: 'rec',
        q: 'A store has sold nothing for the last hour. At which hour of the day is that the most worrying?',
        opts: [
          { t: '08:00', fb: '' },
          { t: '03:00', fb: 'At 03:00 **' + H3.empty + ' of ' + H3.of + '** store-days in the recording have no order in the hour. Silence is the normal case at night.' },
          { t: '12:00', fb: 'It is unusual, and not as unusual as at 08:00: **' + H12.empty + ' of ' + H12.of + '** store-days are empty at 12:00, against **' + H8.empty + '** at 08:00.' },
          { t: '18:00', fb: 'At 18:00 **' + H18.empty + ' of ' + H18.of + '** store-days are empty (' + pct(H18.empty, H18.of) + '%). A quiet evening hour happens about once in ' + Math.round(H18.of / H18.empty) + ' days for each store.' }
        ],
        ok: 0,
        why: 'The same silence means different things at different hours. The usual level of 08:00 is **' + H8.usual + '** orders for each store and hour, and only **' + H8.empty + ' of ' + H8.of + '** store-days in the recording had none. The usual level of 03:00 is **' + H3.usual + '**. A rule has to know the hour, as the volume rule of mission 5 did, and it has to know how few orders a store sells (an average of **' + PER_CELL + '** for each hour).'
      }),

      B.decide({
        id: 'm6-c3-dec', t: 2, src: 'rec', title: 'Decision: what does the tablet show when the numbers stop?',
        scenario: 'At 10:12 the stream job restarts, and the serving store keeps the last numbers. The tablet of store 7 still shows **4 orders in the last hour**, as it did at 10:05. The manager reads it at 10:30 and sends a baker home. **What should the tablet show?**',
        opts: [
          { t: 'The number with the time it was computed ("as of 10:05"), and a grey screen when it is older than two minutes', d: 'The manager sees at once that the number is old.', lose: 'One more field to write, and a limit to choose (two minutes is an assumption that the readers must agree with).' },
          { t: 'The number only, refreshed every 30 seconds', d: 'The screen looks calm.', lose: 'A refresh of a stale row shows the same stale number again. At 10:30 the manager reads the orders of 10:05 as the orders of the last hour.' },
          { t: 'Zero, when the serving store has no new number', d: 'No old data is shown.', lose: 'Zero is a real answer. At 03:00 **' + H3.empty + ' of ' + H3.of + '** store-days have no order, so a tablet that shows zero for "no data" tells a manager that the store is dead.' },
          { t: 'A blank screen until the data is fresh again', d: 'No wrong number is shown.', lose: 'The manager cannot tell a broken pipeline from a broken tablet, and an old number with its age is more useful than nothing.' }
        ],
        pick: 0,
        why: 'A number needs an **age** to be read. With the age the manager can decide. In the recording of mission 2 a consumer that handled 7 events a second fell as much as nine hours behind, and the tablet was still showing a number. The pipeline did not fail, it fell behind, and only the age shows that.',
        when: 'When the number triggers an action that cannot be undone, such as a refund or a stock order, refuse to show it past the limit and say why.'
      }),

      B.code({
        id: 'm6-c3-code', t: 3, src: 'rec', title: 'stores.py: three rules on 8,640 store-hours', file: 'stores.py', lang: 'python', code: SPY,
        steps: [
          { say: 'The program counts the orders of every store and hour, takes the usual level of each hour of the day, and tries three rules. Nothing is sent. Press Next.', lines: G.span(SPY, /^"""An alert for one store/, /^"""$/) },
          { say: 'One query counts the orders that arrived in each hour for each store. The program puts them in a table of 12 stores and 720 hours. An hour with no order stays a zero.', lines: G.span(SPY, /^orders = \[\[0\]/, /^        inside \+= n/) },
          { say: 'The usual level of an hour of the day is the **mean** over the 360 store-days. A median would be 0 or 1 for a count like this, and say nothing. The program also counts the empty store-days.', lines: G.span(SPY, /^usual, zero = /, /print\('hour:/) },
          { say: 'A **window** is the last hour or the last three hours. The function returns the orders in the window and the usual level of the same hours. A window at the start of the sample is shorter.', lines: G.span(SPY, /^def window\(/, /return sum\(series\[lo:g \+ 1\]\)/) },
          { say: 'The three rules are three small functions of the counts and the usual levels. The last one is the only one that asks whether five orders or more are usual before it calls the silence unusual.', lines: G.span(SPY, /^RULES = \[/, /whose usual level is 5 orders or more/) },
          { say: 'A rule is asked at the end of every hour for every store. The failures are made up: the program removes the orders of store 3 in some hours of one day, and asks which hours each rule would alert on.', lines: G.span(SPY, /^FAILURES = \[/, /print\('failure:/) }
        ],
        note: 'The unit is the store-hour, so a month of 12 stores is 8,640 questions. A rule that is wrong 1% of the time raises 86 alerts.'
      }),

      /* ------------------------------------------------ case 4: features for a model */
      B.flow({
        id: 'm6-c4-flow', t: 1, src: 'docs', title: 'Case 4: data for a model that suggests a drink', g: 'case4', legend: true,
        steps: [
          { say: 'A model suggests a drink when the user opens the app. Its best feature is how many items the user looked at in the last hour. It learns from the past and is called live, in a few milliseconds. Press Next.', focus: ['evt', 'str', 'onl', 'mod', 'lak', 'bat', 'off', 'def'], cap: 'The same number, in two places.' },
          { say: 'Step 1. Every app event goes to a **stream job**. For each user it keeps the number of item views in the last hour.', on: ['e1'], focus: ['evt', 'str'], tags: ['tg_skew'], cap: 'Count as events arrive.' },
          { say: 'Step 2. The job writes the count to an **online store**: a lookup by user id that answers in a few milliseconds (documentation).', on: ['e2'], focus: ['str', 'onl'], tags: ['tg_lat'], cap: 'A lookup, not a scan.' },
          { say: 'Step 3. When the user opens the app, the **model** reads that user\'s counts from the online store and suggests a drink.', on: ['e3'], focus: ['onl', 'mod'], cap: 'The model reads what has arrived.' },
          { say: 'Step 4. The same events also go to the **lake**, which keeps every event for as long as the team needs to train.', on: ['e4'], focus: ['evt', 'lak'], cap: 'Keep the history.' },
          { say: 'Step 5. A **batch job** works out the feature "as of each moment" for every past order: only the events before the order count. The result is the **training set**.', on: ['e5', 'e6'], focus: ['lak', 'bat', 'off'], tags: ['tg_leak'], cap: 'Only the past counts.' },
          { say: 'Step 6. One written **definition** of every feature, with its name, window and rule, tells the model what to expect. The stream job and the batch job both follow it, so the model is trained on the same number it is given in the app.', on: ['e7'], focus: ['def', 'mod'], cap: 'Write it once.' }
        ]
      }),

      B.cmp({
        id: 'm6-c4-cmp-leak', t: 1, src: 'rec', title: 'One feature, three ways to count it',
        say: 'The feature is the number of item views in the hour before an order. `features.py` counted it three ways for the **' + n(FT.orders) + '** orders of the sample. Press Next to read one version at a time.',
        cols: ['Version', 'What it counts', 'Mean per order', 'Orders that differ'],
        hl: 3,
        rows: [
          ['Point in time', 'The item views in the hour before the order, by the time on the phone', String(FM['point in time']), 'The reference'],
          ['Hourly bucket', 'The item views in the clock hour of the order, before and after it', String(FM.bucket), n(BDIFF[1]) + ' orders (' + BDIFF[2] + '%)'],
          ['Online', 'The item views that the stream job had received when the order came', String(FM.online), n(ODIFF[1]) + ' orders (' + ODIFF[2] + '%)']
        ],
        steps: [
          { upto: 1, say: 'The **reference**: only events with a phone time in the hour before the order. **' + n(FO[0][1]) + '** orders (' + FO[0][2] + '%) have at least one item view in that hour.' },
          { upto: 2, say: 'An hourly table counts the whole clock hour, so an order at 08:20 also counts the views of 08:50. **' + n(LEAK[1]) + '** orders (' + LEAK[2] + '%) hold a view from after the order. The mean is ' + FM.bucket + ' instead of ' + FM['point in time'] + '. A model that trains on this learns from the future.' },
          { upto: 3, say: 'The **online** version only knows what has arrived. **' + n(ODIFF[1]) + '** orders (' + ODIFF[2] + '%) differ, because an event reached the servers after the order. One written definition does not remove this gap. You measure it.' }
        ]
      }),

      B.quiz({
        id: 'm6-c4-q-leak', t: 1, src: 'rec',
        q: 'A model scores very well in testing and badly in the app. Its training set came from an hourly table. What do you check first?',
        opts: [
          { t: 'Whether the features in the training set use events from after the order', fb: '' },
          { t: 'The size of the training set', fb: 'The sample has **' + n(FT.orders) + '** orders. More rows do not help when **' + LEAK[2] + '%** of them hold an event from after the order.' },
          { t: 'The speed of the online store', fb: 'A slow store gives a slow answer, not a worse one.' },
          { t: 'The tuning settings of the model', fb: 'Tuning cannot repair a feature that contains information from the future. It makes the model use that information better.' }
        ],
        ok: 0,
        why: 'The test set came from the same hourly table, so the test score was good for the same reason as the training score: **' + n(LEAK[1]) + '** of **' + n(FT.orders) + '** orders (' + LEAK[2] + '%) had a view from after the order in their count. In the app that view does not exist yet. The mean of the feature in the table (' + FM.bucket + ') is ' + Math.round((FM.bucket / FM['point in time'] - 1) * 100) + '% above the point in time mean (' + FM['point in time'] + '), and that gap is the sign to look for.'
      }),

      B.bug({
        id: 'm6-c4-bug', t: 2, src: 'rec', q: 'This query builds the feature for the training set. Click the line that lets the future into the count.',
        file: 'build_feature.sql', lang: 'sql',
        code: 'SELECT o.order_id,\n       count(v.ts) AS views_last_hour\nFROM orders o\nLEFT JOIN views v\n  ON v.user_id = o.user_id\n AND date_trunc(\'hour\', v.ts) = date_trunc(\'hour\', o.order_ts)\nGROUP BY o.order_id\n',
        bad: [6],
        hint: 'Which views does line 6 let in for an order at 08:20?',
        why: 'The line compares the clock hour of the view with the clock hour of the order. An order at 08:20 counts the views from 08:00 to 08:59, including the ones at 08:50, which have not happened yet. In the recording **' + n(LEAK[1]) + '** orders (' + LEAK[2] + '%) hold such a view, and the mean is ' + FM.bucket + ' instead of ' + FM['point in time'] + '. The window has to end at the order: the hour **before** it.',
        fix: 'SELECT o.order_id,\n       count(v.ts) AS views_last_hour\nFROM orders o\nLEFT JOIN views v\n  ON v.user_id = o.user_id\n AND v.ts >= o.order_ts - INTERVAL 1 HOUR\n AND v.ts <  o.order_ts\nGROUP BY o.order_id\n',
        cheer: 'Only the past counts.'
      }),

      B.decide({
        id: 'm6-c4-dec', t: 2, src: 'rec', title: 'Decision: where do the online features come from?',
        scenario: 'The model needs the number of item views in the last hour for the user who opens the app, in a few milliseconds. The data science team already has a SQL job on the lake that builds the training set. **Where do the online numbers come from?**',
        opts: [
          { t: 'One written definition. A stream job fills an online store from the queue, the SQL job builds the training set with the same definition, and every day you compare the two on a sample of orders', d: 'The number in the app and the number in training come from one rule, and you measure the gap.', lose: 'You run a stream job and a store, and you keep the comparison alive. The gap does not go to zero: **' + ODIFF[2] + '%** of the orders differed in the recording.' },
          { t: 'Compute the feature when the model is called, with a query on the lake', d: 'Nothing new to run.', lose: 'The files of the lake are made for scans. One user sits in **' + ONE_USER_HOURLY[2] + ' of ' + ONE_USER_HOURLY[3] + '** hourly files for a month, and a lookup by user is not what a file layout is for. A key-value store is.' },
          { t: 'Write the feature twice: SQL for training, and a hand-written version in the model service', d: 'Each team uses the tools it knows.', lose: 'Two codes give two answers. Even with one definition, **' + n(ODIFF[1]) + '** orders (' + ODIFF[2] + '%) differ because of late events. Two copies add differences that nobody measures.' },
          { t: 'Log the features that the model saw when it answered, and train on that log', d: 'The training set holds exactly what the model saw, so there is no skew.', lose: 'You wait for weeks of traffic before a new feature has enough rows, and you cannot try a feature that has never run in the app.' }
        ],
        pick: 0,
        why: 'The stream job and the batch job follow **one** definition, and a daily comparison turns "they should agree" into a number. In the recording the point in time count and the online count differed on **' + n(ODIFF[1]) + '** of **' + n(FT.orders) + '** orders (' + ODIFF[2] + '%), and the means were ' + FM['point in time'] + ' and ' + FM.online + '. If that number jumped to 10%, for example, one of the two jobs would have changed.',
        when: 'Log what the model saw for every feature that already runs in the app. It is the most exact training set there is. Use the "as of" batch for a new feature that has not run yet.'
      }),

      /* ------------------------------------------------ the four together */
      B.cmp({
        id: 'm6-cmp-patterns', t: 1, src: 'rec', title: 'What breaks first in each case',
        say: 'Every case has one thing that goes wrong first, and one check that finds it. Press Next to read two cases at a time.',
        cols: ['Case', 'What breaks first', 'The check that finds it', 'The recorded number'],
        hl: 2,
        rows: [
          ['1. Clickstream', 'Late events miss the live count', 'The stream total against the batch total, for windows that are older than the allowed lateness', n(S10.dropped) + ' events (' + S10.share + '%) dropped with a bound of 10 seconds'],
          ['2. Orders', 'An old or repeated change overwrites a newer row', 'Orders and the sum of the totals for each day, against the database', 'A keyed write was right in ' + KEYED.ok + ' of ' + KEYED.schedules + ' crash schedules'],
          ['3. Store dashboard', 'A quiet store is treated as a broken one, or a stale number as a current one', 'The usual level of the hour, and the age of the number', n(SR[0].month) + ' alerts for silence in a month, ' + SR[2].month + ' with the usual level'],
          ['4. Features', 'The training set sees the future', 'A point in time join, and a daily comparison of the online and the batch number', n(LEAK[1]) + ' orders (' + LEAK[2] + '%) saw the future']
        ],
        steps: [
          { upto: 2, say: 'The first two cases break at the **edges of time**. Events arrive late, and changes arrive twice or out of order. In both cases the design has to expect it, and one number tells you how often.' },
          { upto: 4, say: 'The last two break because of what the number **means**. A zero is not a failure at night. A count that includes the future looks better and is wrong. Both pass a check that only compares totals.' }
        ]
      }),

      B.order({
        id: 'm6-ord', t: 1, q: 'Put the steps of defending a design in order.',
        items: [
          'Say the request again with the numbers that you assume, and ask what is unclear',
          'Size it: events a day, a second, the busiest minute, and the bytes',
          'Choose batch, stream or both from how fresh each reader needs the data',
          'Choose the file, the layout and the key from the questions that the readers ask',
          'Say what repeats, what arrives late, and how a rerun stays correct',
          'Name the alert, the owner, the bill and who can read what',
          'Say what you would build first, and what you would leave out of version one'
        ],
        why: 'Each step uses the answer of the one before. The size decides what is hard, the freshness decides the path, the questions decide the layout, and the failures decide what you check. The last step shows that you can pick: a design that does everything is a design that nobody finishes.'
      }),

      B.qa({
        id: 'qa-case-clickstream', t: 1, tag: 'Design', secs: 150,
        q: 'Design the analytics for the Brewline app: a live view for the stores and a table for the analysts. The app has 400 stores.',
        pts: ['Ask and size: events a day, the peak, the bytes', 'One queue, two readers: a stream job and the lake', 'The daily table comes from the lake, and a rerun replaces the day', 'A watermark for late events, and a check of the two totals'],
        short: 'I ask what "live" means and who reads the table, then I size it. At **400 stores** the app sends about **' + n(Y3.events_per_day) + '** events a day: **' + one(Y3.avg_per_s) + '** a second on average and **' + n(Y3.peak_per_s) + '** a second in the busiest minute, so I size for the peak. Events go into one **queue** keyed by session id. A **stream job** counts them in windows of five minutes for the live view, and a second reader writes every event to the **lake** as Parquet (about **' + PQ.per_event + '** bytes an event, **' + G.bytes(Y3.parquet_bytes_day) + '** a day). A **daily batch** reads the lake after 06:00 and **replaces** the day in the warehouse, so a rerun gives the same table. The live view waits for late events with a watermark, and I compare the two totals for windows that are old enough.',
        fu: [['Why not build the daily table from the stream?', 'The stream drops the events that arrive after the watermark: ' + n(S10.dropped) + ' events (' + S10.share + '%) in my recording with a bound of 10 seconds. The lake has all of them.'], ['What do you build first?', 'The queue, the lake and the daily batch, with a freshness and a volume alert. The live view comes after, because everything else can be rebuilt from the lake.']],
        trap: 'Drawing boxes before asking how fresh each reader needs the data.',
        real: 'Describe a pipeline that served a live view and a report, and what each one read.'
      }),

      B.qa({
        id: 'qa-case-orders', t: 1, tag: 'Design', secs: 120,
        q: 'Copy the orders table of the app database to the warehouse, within 15 minutes. Cancelled orders must leave the revenue.',
        pts: ['A change feed from the database log, keyed by order id', 'A merge that is a keyed write with a version guard', 'Deletes as a flag, and a first load from a snapshot', 'A nightly check of the counts and the totals'],
        short: 'The volume is small, about **' + n(OPD3) + '** orders a day at year 3, **' + ORD_S + '** a second on average. The reason for a **change feed** is the 15 minutes and the deletes, not the size. The feed reads the database log and puts each change on a queue keyed by **order id**, so the changes of one order stay in order. A **merge job** writes by order id and only when the change is newer, so a repeat or an old change changes nothing: a keyed write was right in **' + KEYED.ok + ' of ' + KEYED.schedules + '** crash schedules in my recording. A delete becomes a **flag** with the time. The first load is a **snapshot** at a noted log position, and the feed starts from that position. Bad changes go to a dead letter table, and a nightly check compares the orders and the sum of the totals for each day.',
        fu: [['Why not copy the table every night?', 'It is a day late, it cannot see a change that was undone before the copy, and it sees a delete only as a row that is missing.'], ['What if two changes of one order arrive in one batch?', 'I keep the newest one by version before the merge. A merge with two source rows for one key is an error in most warehouses.']],
        trap: 'Choosing a change feed because the table is large. It is small. The feed is for the freshness and the deletes.',
        real: 'Describe how you loaded a table and kept it in step with its source.'
      }),

      B.qa({
        id: 'qa-case-dashboard', t: 2, tag: 'Design', secs: 150,
        q: 'Design a live dashboard and an alert for each of the 12 stores. Each store sells a few orders an hour.',
        pts: ['A queue keyed by store, a stream job, a serving store', 'The tablet shows the number and its age', 'Silence is normal at night: a rule with the usual level', 'Twelve keys in 64 partitions are uneven'],
        short: 'Orders go to a queue keyed by **store id**. A stream job counts them in windows of five minutes and writes them to a **serving store**, which answers a lookup by store in a few milliseconds. Each tablet reads it every 30 seconds and shows the **age** of the number. For the alert I counted on the 30-day sample, where a store sells **' + PER_CELL + '** orders in an average hour, and **' + n(ST.empty) + ' of ' + n(ST.store_hours) + '** store-hours (' + ST.empty_share + '%) have no order. A rule on silence for an hour fired **' + n(SR[0].month) + '** times in a month. A rule that asks for silence where **5 orders or more** are usual fired **' + SR[2].month + '** times, found a morning outage after 1 hour and a noon outage after 3, and ignored the night. Twelve store ids in 64 partitions leave the busiest with **' + one(SKH.ratio) + '** times the average, so I read the partitions that exist and do not add workers.',
        fu: [['What does the tablet show when the stream job is down?', 'The last number with its age, in grey after two minutes. Zero is a real answer, so it cannot mean "no data".'], ['What changes at 400 stores?', 'The key spreads better, and the alert needs a rule for each store size. A store with two orders an hour needs a longer window than one with ten.']],
        trap: 'An alert that fires when a store has no order in an hour.',
        real: 'Describe an alert that you tuned, and the numbers you used.'
      }),

      B.qa({
        id: 'qa-case-features', t: 2, tag: 'Design', secs: 150,
        q: 'Design the data for a model that suggests a drink when the user opens the app.',
        pts: ['Online features from a stream job, in a lookup store', 'A training set built point in time from the lake', 'One definition for both, and a daily comparison', 'No peeking at the future'],
        short: 'Two paths, one definition. A **stream job** keeps the features for each user, such as the item views of the last hour, in an **online store** that answers in milliseconds. The **lake** keeps every event, and a **batch job** builds the same features **as of each order**: only events before the order count. I write the definition once and run both from it. I measured what goes wrong: an hourly table put a view from after the order into **' + n(LEAK[1]) + '** of **' + n(FT.orders) + '** orders (' + LEAK[2] + '%), and a model trained on it looks good in testing and fails in the app. The online count still differed from the point in time count on **' + ODIFF[2] + '%** of the orders, because late events had not arrived, so I compare the two every day and watch that number.',
        fu: [['How do you test it?', 'I compare the online and the batch value for a sample of orders every day, and I alert when the share that differs moves far from the usual ' + ODIFF[2] + '%.'], ['Could you log the features at scoring time instead?', 'Yes, for features that already run in the app. The training set then holds exactly what the model saw. A new feature needs the as-of batch first.']],
        trap: 'Joining on the clock hour, and describing the feature store tool with no number that you measured.',
        real: 'Describe a model or a report that was good in testing and wrong in use, and why.'
      }),

      B.recap({
        id: 'm6-recap', n: 6, badge: 'Case Builder', color: '#7C2D12',
        pts: [
          'A clickstream design reads one queue twice: a **stream job** for the live view and the **lake** for the table. The stream dropped **' + n(S10.dropped) + '** events (' + S10.share + '%) with a bound of 10 seconds, and the lake dropped none.',
          'An orders copy is **small** (about ' + n(OPD3) + ' orders a day at year 3, ' + ORD_S + ' a second). The reasons for a change feed are the 15 minutes and the deletes. A keyed write with a version guard makes a repeat harmless.',
          'A store of the sample sells **' + PER_CELL + '** orders an hour, and **' + ST.empty_share + '%** of its hours are empty. A rule on silence alerted **' + n(SR[0].month) + '** times in a month, and a rule with the usual level **' + SR[2].month + '** times.',
          'A feature has to be counted **as of** the moment. An hourly table put the future into **' + LEAK[2] + '%** of the orders, and the online count still differed on **' + ODIFF[2] + '%**.',
          'Each case has a first failure and a check for it. Say both in one sentence.'
        ],
        lines: [
          'I can take a request through the five questions with a number for each.',
          'I can say what repeats and what arrives late in a design.',
          'I can name the first thing that breaks and the check that finds it.'
        ]
      })
    ]
  });
})();
