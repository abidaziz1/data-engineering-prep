/* Mission 7: boss round. Two drills that mix the missions, a decision, a paper design round, a mock interview and a one-page review.
   Drill 1 comes from skew.py (a topic keyed by country). Drill 2 comes from layout.py (a day in five-minute files). The numbers of the review page come from every recording of the course.
   The decision and the tools are from documentation and did not run. */
(function () {
  var B = LAB.b, G = LAB.get;
  var C = G.counts, X = G.text, n = G.n, one = G.one, M = function (k) { return G.meta(k); };
  var LA = C('ladder'), TR = C('traffic'), RH = TR.rhythm, CP = C('compact'), BF = C('backfill'), FT = C('features'), ST = C('stores'), WN = C('windows'), EV = C('events'), VOL = C('volume');
  var T1 = G.row('ladder', 'today'), Y3 = G.row('ladder', 'year 3'), GL = G.row('ladder', 'global');
  var PQ = G.row('formats.sizes', 'parquet, zstd'), JS = G.row('formats.sizes', 'json lines');
  var X3 = LA.scales[1][2], XG = LA.scales[2][2] / LA.scales[1][2];
  var PEAKX = one(G.row('traffic.today', 'minute').times_average);
  var CONSUMER = 500, CONS_GLOBAL = Math.ceil(GL.peak_per_s / CONSUMER);
  var LD = G.row('layout.layouts', 'by day'), LH = G.row('layout.layouts', 'by hour'), LF = G.row('layout.layouts', 'by five minutes');
  var ERD = G.row('layout.erase', 'by day');
  function qy(l, k) {
    var r = G.table('layout.queries').rows.filter(function (x) { return x[0] === l && x[1] === k; })[0];
    if (!r) throw new Error('layout.queries has no row ' + l + ' / ' + k);
    return { read: r[2], total: r[3], data: r[4], bytes: r[5], matched: r[6] };
  }
  var DAY_D = qy('by day', 'one day'), FV_D = qy('by five minutes', 'one day'), FV_H = qy('by five minutes', 'one hour'), FV_U = qy('by five minutes', 'one user, all month');
  function sk(key, parts) {
    var r = G.table('skew.keys').rows.filter(function (x) { return x[0] === key && (parts === undefined || x[1] === parts); })[0];
    if (!r) throw new Error('skew.keys has no row ' + key + (parts ? ' / ' + parts : ''));
    return { parts: r[1], biggest: r[2], avg: r[3], ratio: r[4] };
  }
  var K_CTRY = sk('country, one partition each'), K_SES = sk('session_id, hashed'), K_U64 = sk('user_id, hashed', 64), K_U512 = sk('user_id, hashed', 512), K_SALT = sk('user_id plus a salt of 8, hashed');
  function sem(design, log, point) {
    var r = G.table('semantics.matrix').rows.filter(function (x) { return x[0] === design && x[1] === log && x[2] === point; })[0];
    if (!r) throw new Error('semantics.matrix has no row ' + design + ' / ' + log + ' / ' + point);
    return { schedules: r[3], lost: r[4], dup: r[5], ok: r[6] };
  }
  function semTotal(design, log) {
    var t = { schedules: 0, ok: 0 };
    ['no crash', 'after the read', 'in the middle', 'after both steps'].forEach(function (p) { var s = sem(design, log, p); t.schedules += s.schedules; t.ok += s.ok; });
    return t;
  }
  var COMMIT_MID = sem('commit first, then write', 'clean log', 'in the middle'), WRITE_MID = sem('write first, then commit', 'clean log', 'in the middle');
  var KEYED = semTotal('write first, then commit, keyed sink', 'clean log'), KEYEDR = semTotal('write first, then commit, keyed sink', 'log with a producer retry'), TXR = semTotal('write and commit in one transaction', 'log with a producer retry');
  function strat(name) {
    var r = G.table('windows.strategies').rows.filter(function (x) { return x[0] === name; })[0];
    if (!r) throw new Error('windows.strategies has no row ' + name);
    return { dropped: r[1], share: r[2], corrections: r[3], wrong: r[4], wrongShare: r[5] };
  }
  var S10 = strat('bound 10 s, allowed 0 s'), S10L = strat('bound 10 s, allowed 21600 s');
  function bl(rate) {
    var r = G.table('backlog.consumers').rows.filter(function (x) { return x[0] === rate; })[0];
    if (!r) throw new Error('backlog.consumers has no row ' + rate);
    return { most: r[1], longest: r[2], at: r[3], empty: r[5] };
  }
  var BL7 = bl(7), BL49 = bl(49);
  function vr(name) {
    var r = G.table('volume.rules').rows.filter(function (x) { return x[0] === name; })[0];
    if (!r) throw new Error('volume.rules has no row ' + name);
    return { month: r[1], hours: r[2], day: r[3] };
  }
  var V100 = vr('below 100 an hour'), V1000 = vr('below 1,000 an hour'), VHALF = vr('below half of the usual for the hour'), V30 = vr('below 30% of the usual for the hour');
  var SRULES = ['no order in the last hour', 'no order in the last 3 hours', 'no order where the usual is 5 or more'];
  var SR = SRULES.map(function (name) {
    var r = G.table('stores.rules').rows.filter(function (x) { return x[0] === name; })[0];
    if (!r) throw new Error('stores.rules has no row ' + name);
    return { month: r[1], cells: r[2], day: r[3] };
  });
  var FO = G.table('features.orders').rows;
  var LEAK = FO.filter(function (x) { return x[0] === 'the bucket holds an item view from after the order'; })[0];
  var ODIFF = FO.filter(function (x) { return x[0] === 'the online count differs from the point in time count'; })[0];
  function rr(job, run) {
    var r = G.table('backfill.reruns').rows.filter(function (x) { return x[0] === job && x[1] === run; })[0];
    if (!r) throw new Error('backfill.reruns has no row ' + job + ' / ' + run);
    return { rows: r[3] };
  }
  var AP2 = rr('append', 2), OW2 = rr('overwrite', 2);
  var D_EARLY = G.table('backfill.arrived').rows.filter(function (x) { return x[0] === 'day' && x[1] === '00:05 the next day'; })[0];
  var FILES_PER_DAY = { 'by day': 1, 'by hour': 24, 'by five minutes': 288 };
  function fileBytes(scaleRow, layout) { return Number(scaleRow.parquet_bytes_day) / FILES_PER_DAY[layout]; }
  var ORD = TR.orders, OPD = ORD.today, OPD3 = OPD * X3, ORD_S = Math.round(OPD3 / 86400 * 10) / 10, PEAK_ORDERS = Math.round(OPD3 / 86400 * Number(PEAKX));
  var SIZE_RATIO = Math.round(FV_D.bytes / DAY_D.bytes);
  var SORTS_USER = G.table('layout.sorts').rows.filter(function (x) { return x[0] === 'sorted by user' && x[1] === 'one user'; })[0];

  G.expect(K_CTRY.biggest === 58 && K_CTRY.parts === 20 && K_SES.biggest < 2 && K_U512.ratio > K_U64.ratio && K_SALT.ratio < 1.5, 'one country holds 58% of the events, the session id spreads them, more partitions make the user key worse and a salt fixes it');
  G.expect(RH.busiest_hour === '08:00' && RH.busiest_share > 15 && RH.busiest_share < 16, 'the busiest hour is 08:00 with about 15.5% of the events');
  G.expect(DAY_D.read === 1 && FV_D.read === 264 && FV_D.total === LF.files && SIZE_RATIO === 39 && FV_H.read === 12 && FV_U.read === LF.files, 'one day opens 1 file by day and 264 files by five minutes, 39 times the data');
  G.expect(LD.files === 30 && LH.files === 720 && LF.files === 7989 && LF.smallest > 2000 && LF.largest < 20000 && LD.smallest > 700000, 'the layouts hold 30, 720 and 7,989 files, and the five-minute files are 2 to 20 kB');
  G.expect(CP.files_before === 264 && CP.files_after === 1 && CP.bytes_after < CP.bytes_before, 'compaction turns 264 files into 1 and the bytes go down');
  G.expect(COMMIT_MID.lost === 6 && WRITE_MID.dup === 6 && KEYED.ok === 19 && KEYEDR.ok === 22 && TXR.ok === 0 && TXR.schedules === 22, 'commit first loses 6 of 6, write first repeats 6 of 6, the keyed sink is right in 19 and 22 schedules and a transaction in none of 22 with a producer retry');
  G.expect(S10.dropped === 20423 && S10L.dropped === 0 && S10L.corrections === 20423 && BL7.longest > 32000 && BL49.empty === 'always', 'a bound of 10 seconds drops 20,423 events, 6 hours of lateness drops none, and a consumer of 7 a second is nine hours behind while 49 never waits');
  G.expect(V1000.month === 483 && VHALF.month === 14 && V30.month === 1 && V100.month === 206 && SR[0].month === 3883 && SR[2].month === 8 && LEAK[1] === 6037 && ODIFF[1] === 429, 'the alert rules and the feature numbers of the review page');
  G.expect(Math.round(JS.per_event / PQ.per_event) === 9 && CONS_GLOBAL === 329 && fileBytes(GL, 'by five minutes') > 128e6 && fileBytes(GL, 'by five minutes') < 1e9 && fileBytes(T1, 'by five minutes') < 1e5, 'JSON lines are 9 times Parquet, the peak needs 329 consumers at global size, and a five-minute file is 387 MB at global size and a few kB today');
  G.expect(ORD.today === FT.orders && OPD === 14031 && OPD3 === 701550 && ORD_S === 8.1 && PEAK_ORDERS === 39 && ERD.files_holding_the_user === 4 && ERD.files_total === 30 && SORTS_USER[3] === 1 && SORTS_USER[2] === 59, '14,031 orders a day today, 701,550 at year 3 (8.1 a second, about 39 in the busiest minute), one user in 4 of 30 day files, and one row group of 59 when the file is sorted by user');

  var QA = [['qa-ask', 1], ['qa-size', 1], ['qa-format', 1], ['qa-batch-stream', 1], ['qa-lag', 1], ['qa-partition', 1], ['qa-exactly-once', 1], ['qa-idempotent', 1], ['qa-monitoring', 1], ['qa-case-clickstream', 1], ['qa-first', 1],
    ['qa-peak', 2], ['qa-late', 2], ['qa-skew', 2], ['qa-serving', 2], ['qa-backfill', 2], ['qa-cdc', 2], ['qa-cost', 2], ['qa-case-dashboard', 2], ['qa-case-features', 2], ['qa-scale', 2]];

  LAB.addChapter({
    id: 'm7', n: 7, title: 'Boss round', short: 'Boss round', blurb: 'Two drills, a decision, a paper round, a mock interview and a one-page review', minutes: 70,
    focus: ['src', 'stg', 'ing', 'mart', 'mon'],
    goals: [
      'Solve two **drills** that need two missions each: a skewed key and a layout that makes a day slow.',
      'Say what you build **first**, with two engineers and six weeks.',
      'Answer a **paper design round** in four minutes, with a size, a repeat rule and an alert.',
      'Answer a **mock interview round** with a timer, and keep a **one-page review** of the numbers.'
    ],
    say: 'This is the last mission. Two drills in which the symptom points at the wrong cause, a decision about what to build first, a design round on paper, and then the interview questions with no notes. Grade yourself honestly. That is the only grade that tells you what to practice.',
    scenes: [
      B.incident({
        id: 'm7-drill1', t: 2, src: 'rec', title: 'Drill 1: one worker is at 100%, and 19 are idle', time: '08:20',
        alert: '**The new job that counts events by country has fallen behind every morning since the launch.** One of its 20 workers is at 100% and the other 19 are nearly idle. The team added workers on Monday, and nothing changed.',
        clues: ['The job reads a topic with **' + K_CTRY.parts + ' partitions**, keyed by country', 'In the recording one country holds **' + K_CTRY.biggest + '%** of the events: the busiest of 20 partitions is **' + K_CTRY.ratio + '** times the average', 'A partition is read by one worker at a time (documentation), so a worker beyond the 20th has nothing to read', 'The lag shows at 08:00, the busiest hour of the day: **' + RH.busiest_share + '%** of the events'],
        opts: [
          { t: 'Key the topic by something that spreads, such as the session id. Count by country inside each task, and add the partial counts of each country in a second step', fb: '' },
          { t: 'Add more workers', fb: 'A partition is read by one worker. The partition of the biggest country holds **' + K_CTRY.biggest + '%** of the events, so one worker does that share of the work, and nobody can take it over.' },
          { t: 'Raise the number of partitions from 20 to 200', fb: 'The key is still the country, and the biggest country still lands in one partition. In the recording more partitions made the user key **worse**: a ratio of **' + K_U64.ratio + '** with 64 partitions and **' + K_U512.ratio + '** with 512.' },
          { t: 'Raise the limit of the lag alert, so that it stops firing at 08:00', fb: 'The job still falls behind. The busiest hour holds **' + RH.busiest_share + '%** of the day, and a dashboard that is behind shows old numbers (mission 2).' }
        ],
        best: 0,
        why: 'Two missions at once. **Mission 3**: a key with one large value gives one worker most of the work, and a partition cannot be shared. The session id spreads the events (the busiest of 64 partitions holds **' + K_SES.biggest + '%**, against **' + K_CTRY.biggest + '%** for the country). **Mission 2**: the lag shows at the peak, so the first symptom is a late dashboard at 08:00 and not an error. A count can be added from partial counts, so the split is safe. Check that for the aggregate before you split: a median cannot be added.',
        checks: [
          ['Look at the work of each worker', 'One at 100% and 19 near 0%: the signature of a key that is too big.'],
          ['Count the events by key', 'Country: **' + K_CTRY.biggest + '%** in one partition of **' + K_CTRY.parts + '**, which is **' + K_CTRY.ratio + '** times the average.'],
          ['Try another key', 'The session id hashed into 64 partitions: **' + K_SES.biggest + '%** in the busiest, **' + K_SES.ratio + '** times the average. A salt of 8 took the user key from **' + K_U64.ratio + '** to **' + K_SALT.ratio + '**.'],
          ['Check that the result can be rebuilt from parts', 'A count by country is the sum of the counts of the tasks. Write the second step, and test it against the old result for one day.']
        ],
        tell: 'One worker was at 100% because the topic was keyed by country, and one country holds ' + K_CTRY.biggest + '% of the events. A partition is read by one worker, so more workers and more partitions could not help. I changed the key to the session id, which puts at most ' + K_SES.biggest + '% in a partition, counted by country inside each task and added the partial counts in a second step.',
        prevent: ['Count the events **by key** before you choose the key', 'Alert on the **busiest partition against the average**, next to the total lag', 'Check that an aggregate can be **added** from partial results before you split the work']
      }),

      B.incident({
        id: 'm7-drill2', t: 2, src: 'rec', title: 'Drill 2: the report for one day opens 264 files', time: '11:15',
        alert: '**Since the team changed the layout from a folder for each day to a folder for each five minutes, the report for one day is much slower.** Nobody changed the report. It opens **' + FV_D.read + '** files and reads **' + FV_D.data + '**. It used to open **' + DAY_D.read + '** file and read **' + DAY_D.data + '**.',
        clues: ['The five-minute layout holds **' + n(LF.files) + '** files of **' + n(LF.smallest) + '** to **' + n(LF.largest) + '** bytes, an average of **' + n(LF.average) + '**', 'The day layout holds **' + LD.files + '** files of about **' + G.bytes(LD.average) + '** each', 'The same events take **' + G.bytes(LF.bytes) + '** in five-minute files and **' + G.bytes(LD.bytes) + '** in day files', 'The change was made because the stores wanted to see new events within minutes'],
        opts: [
          { t: 'Write small files for freshness, and compact them into one file for each day. On the recorded day ' + CP.files_before + ' files became ' + CP.files_after + ', and ' + G.bytes(CP.bytes_before) + ' became ' + G.bytes(CP.bytes_after), fb: '' },
          { t: 'Add compute to the report job', fb: 'The job waits for ' + FV_D.read + ' files to open, not for CPU. More machines open the same files, and every one of them reads a footer and a small piece of data.' },
          { t: 'Go back to a folder for each day and drop the five-minute files', fb: 'The report is fast again, and the stores lose the new events within minutes, which is why the team made the change. Compaction keeps both.' },
          { t: 'Cache the result of the report', fb: 'It hides the cost for the second reader. The first query of each day still opens ' + FV_D.read + ' files, and the other questions stay slow: one user for a month opens **' + n(FV_U.read) + ' of ' + n(FV_U.total) + '** files and reads **' + FV_U.data + '**.' }
        ],
        best: 0,
        why: 'Two missions at once. **Mission 3**: a file has a fixed cost, so many small files cost more than the data they hold: the same events take **' + SIZE_RATIO + '** times the data for one day, and **' + (Math.round(LF.bytes / LD.bytes * 10) / 10) + '** times the bytes in all. **Mission 5**: that cost is part of the bill, since the report scans more for the same answer. Fresh small files and a compacted day are two layers of one table, so the readers of the old days read the compacted files.',
        checks: [
          ['Count the files for one day', 'By five minutes **' + FV_D.read + '** files for a day, by day **' + DAY_D.read + '**.'],
          ['Read the sizes', 'The five-minute files average **' + n(LF.average) + '** bytes. Mission 3 gives a target of 128 MB to 1 GB for a file (documentation).'],
          ['Compact the old folders', 'Read the small files of a finished day, write one file, check the row count, and remove the small ones.'],
          ['Say who reads which layer', 'A reader of today reads the small files. A reader of any earlier day reads the compacted file.']
        ],
        tell: 'The report was slow because the new layout writes a file for each five minutes: ' + FV_D.read + ' files for one day, where the day layout has ' + DAY_D.read + '. Each file is a few kB, and opening them costs more than the data. I kept the small files for the current day, compacted each finished day into one file (' + CP.files_before + ' became ' + CP.files_after + ' on the recorded day), and checked the row counts.',
        prevent: ['Choose the layout from the **file size** it produces at the size you expect', '**Compact** finished days on a schedule, and test that the row count is the same', 'Alert on the **number of files** read by the main reports']
      }),

      B.decide({
        id: 'm7-dec', t: 2, src: 'docs', title: 'Decision: what do you build first, with two engineers and six weeks?',
        scenario: 'Brewline asks for four things: a **live view** for the stores, a **table for each day** for the analysts, the **orders** in the warehouse, and a **model** that suggests a drink. You have two engineers and six weeks, and nothing exists yet. **What do you build first?**',
        opts: [
          { t: 'The queue, the lake (Parquet, a folder for each day) and one daily batch into the warehouse, with a freshness alert and a volume alert. Then the live view, the orders copy and the features, one at a time', d: 'Everything that comes later reads the queue or the lake, and each part can be rebuilt from the lake after a bug.', lose: 'For the first weeks nobody sees a live number, and the head of product has to wait for it.' },
          { t: 'The live view first, because the head of product asked for it', d: 'The stores see something in week 2.', lose: 'The queue keeps a few days (7 is a common default, from documentation). A bug in the stream job that is found after day 7 cannot be replayed if nothing else holds the events.' },
          { t: 'The model first, because it brings the most value', d: 'The largest gain on the list, if it works.', lose: 'A model needs a training set from the history, and the history is the lake. A training set from an hourly table put the future into **' + LEAK[2] + '%** of the orders in the recording. The point in time batch has to exist before the model.' },
          { t: 'A thin version of all four in six weeks', d: 'Everybody gets something.', lose: 'Four pipelines that nobody can rebuild or trust. The alerts, the replay and the checks take the time, and each pipeline needs its own.' }
        ],
        pick: 0,
        why: 'Build what the rest reads. The lake and the queue are read by the live view, the orders copy and the features, and a daily table that replaces its day gives the analysts something they can trust in the first weeks. Two alerts and one owner come with it, because a table that nobody watches goes wrong silently. The order follows the **dependencies**, and the value comes with each step.',
        when: 'If the stores lose money every hour without a live number, build a small live path in week 1 on top of the same queue, and say that the replay is limited to the days that the queue keeps.'
      }),

      B.cmp({
        id: 'm7-cmp-tools', t: 2, src: 'docs', title: 'Which tool fills which box',
        say: 'An interviewer will ask for names. Name the box first, then the tool, then why. None of these ran in this course, so this table is from documentation. Press Next to read the boxes.',
        cols: ['Box', 'What it does here', 'Common choices', 'Pick by'],
        hl: 3,
        rows: [
          ['Queue', 'Keeps events for days, in order for each key', 'Apache Kafka, Amazon Kinesis Data Streams, Google Pub/Sub, Azure Event Hubs', 'Who runs it and who is on call, the retention, and the order for each key'],
          ['Stream job', 'Windows, watermarks and a state for each key', 'Apache Flink, Spark Structured Streaming, Kafka Streams', 'The language of the team, the size of the state, the guarantee that you need'],
          ['Lake files', 'Parquet in folders in object storage', 'Amazon S3, Google Cloud Storage, Azure Data Lake Storage, with Apache Iceberg, Delta Lake or Apache Hudi on top', 'One writer for each folder: plain files. Two writers, deletes or schema changes: a table format'],
          ['Warehouse', 'Tables for the analysts and the dashboards', 'Snowflake, BigQuery, Amazon Redshift, Databricks SQL', 'The cloud you use, the cost model (compute or scanned bytes), the skills of the team'],
          ['Serving store', 'A lookup by key in a few milliseconds', 'Redis, Amazon DynamoDB, Apache Cassandra. For queries on fresh data: Apache Pinot, Apache Druid, ClickHouse', 'Lookups or aggregations, the read rate, and how stale a number may be'],
          ['Change feed', 'Reads the log of a database', 'Debezium, AWS Database Migration Service, Google Datastream', 'The database that you have, and who may read its log'],
          ['Orchestrator', 'Runs the daily batch and reruns a day', 'Apache Airflow, Dagster, Prefect, a cloud scheduler', 'Reruns by date, dependencies between jobs, and alerts on a failed run']
        ],
        steps: [
          { upto: 3, say: 'The **queue**, the **stream job** and the **files** are the spine of the design. Each name has a managed and a self-run version, and the choice is mostly about who is on call.' },
          { upto: 5, say: 'The **warehouse** and the **serving store** are the two places where people and programs read. One answers questions over many rows, the other answers one key fast.' },
          { upto: 7, say: 'The **change feed** and the **orchestrator** connect the rest. Say what each one does in your design before you say its name.' }
        ]
      }),

      B.challenge({
        id: 'm7-ch-design', t: 2, title: 'Paper round: loyalty points', file: 'design.txt', lang: 'text',
        say: 'Paper round. Read the problem, then write your answer under the six headings, on paper or in the box. Use a hint if you are stuck. Then compare.',
        q: 'Brewline adds **loyalty points**: a customer earns **1 point for each order**. The app shows the balance within a minute, and the balance **must never be wrong**, even if an order event is delivered twice. You have four minutes. **Write** your answer under these six headings: Ask, Size, Choose, Store, Correct, Run. Use the numbers of this course: the app sends **' + n(OPD) + '** orders a day today.',
        starter: 'Ask:      who reads the balance, how fresh, and what is wrong?\nSize:     orders a day, a second, at the peak\nChoose:   batch, stream or both?\nStore:    where is the balance kept, and what is the key?\nCorrect:  what if an order event arrives twice, or late, or is cancelled?\nRun:      what do you watch, and who is paged?\n',
        hints: [
          'Start with the reader. The customer reads one number in the app, and finance reads the total. "Wrong" has a direction: too many points cost money.',
          'Do the arithmetic aloud: ' + n(OPD) + ' orders a day today. Multiply by the **' + X3 + '** of year 3, and divide by 86,400 seconds.',
          'The safe way to count points is to **write a row for each order**, with the order id as the key, and add the rows. A counter that you add 1 to is wrong after a repeat.'
        ],
        sol: 'Ask:      The customer reads one balance in the app, within a minute. Finance reads the total of points that were given.\n          Wrong means too few points (a customer is angry) or too many (it costs money), so I treat too many as worse.\nSize:     ' + n(OPD) + ' orders a day today, about ' + n(OPD3) + ' at year 3: ' + ORD_S + ' a second on average, and about ' + PEAK_ORDERS + ' a second in the busiest\n          minute if orders peak like events do (' + PEAKX + ' times, an assumption). One consumer handles ' + CONSUMER + ' a second, so one is enough.\n          The size is not the hard part.\nChoose:   A stream path for the balance in the app, within a minute, and the lake for the audit. A daily check rebuilds the\n          balances from the orders.\nStore:    A ledger with one row for each order: (order id, user id, points). The order id is the key. The balance of a user is the\n          sum of their rows, kept in a lookup store by user id.\nCorrect:  The write is keyed by order id, so an order that is delivered twice writes the same row: a keyed write was right in ' + KEYED.ok + ' of\n          ' + KEYED.schedules + ' crash schedules on a clean log and ' + KEYEDR.ok + ' of ' + KEYEDR.schedules + ' on a log with a producer retry. A late order adds its row when it arrives.\n          A cancelled order adds a row of minus 1 point, so the history stays.\nRun:      Every night compare the sum of the ledger with the count of paid orders, and the balances with the ledger for a sample of\n          users. Alert on the age of the balance (under 1 minute for 99% of the minutes) and on any difference of 1 point or more.\n',
        res: { cols: ['What a good answer says', 'Where the number comes from'], rows: [
          ['About ' + n(OPD) + ' orders a day today and ' + n(OPD3) + ' at year 3', 'The orders of the day of traffic.py (mission 1), multiplied by ' + X3],
          ['About ' + ORD_S + ' orders a second on average at year 3, and about ' + PEAK_ORDERS + ' in the busiest minute', n(OPD3) + ' divided by 86,400, times ' + PEAKX + ', the peak factor of the events (an assumption)'],
          ['A row for each order, keyed by order id', 'A keyed write was right in ' + KEYED.ok + ' of ' + KEYED.schedules + ' crash schedules (mission 4)'],
          ['A late order adds its row, a cancelled order adds a row of minus 1', 'A day is complete after 06:00 the next day, and ' + D_EARLY[3] + ' events were still missing at 00:05 (mission 4)'],
          ['A nightly check of the ledger and a limit of zero for the difference', 'A limit that is chosen to be quiet also hides a real loss (mission 5)']
        ], msg: 'five parts of the answer' },
        expl: [
          'The size is small, and the answer should say so. A design that needs a large cluster for ' + ORD_S + ' orders a second is the wrong design.',
          'The hard part is **correctness**: a counter that adds 1 for each message is wrong after any repeat, and a repeat is normal. A row for each order with the order id as the key makes the repeat harmless.',
          'A cancellation is a fact, so it is a new row. The history stays, and the audit can explain every point.',
          'The checker is you: say the answer aloud in four minutes, name the assumptions (the peak factor of orders, the one-minute target), and say what you would measure first.'
        ],
        cx: 'The follow-up: **what if points expire after a year?** The ledger gets a date, and the balance is the sum of the rows that are younger than a year. A nightly job writes a row of minus the expired points. Nothing is deleted.'
      }),

      B.qa({
        id: 'qa-first', t: 1, tag: 'Priorities', secs: 90,
        q: 'You have two engineers and six weeks to build the data platform for Brewline. What do you build first, and what do you leave out?',
        pts: ['Ask who reads what, and how fresh', 'The queue, the lake, one daily batch, two alerts', 'The live view, the orders copy and the features come after', 'Write down what you left out and why'],
        short: 'I start with what everything else reads: the **queue**, the **lake** as Parquet with a folder for each day, and one **daily batch** that replaces its day in the warehouse. I add two alerts first, **freshness** and **volume against the usual level of the hour**, and one owner. The analysts have a table they can trust in the first weeks. The live view, the orders copy and the features come after, because each one reads the queue or the lake, and I can rebuild any of them from the lake after a bug. I write down what I left out and why, so that nobody finds out in week 7.',
        fu: [['What if the head of product wants the live view first?', 'I ask what they decide with it and how old it may be. A live view without the lake cannot be rebuilt after a bug, because the queue keeps a few days (7 is a common default). If they still want it first, I build the lake path in the same weeks and say what it costs.'], ['How do you know it works?', 'Freshness of the table that the analysts read, the volume against the usual level, and the share of days that needed a rerun.']],
        trap: 'Starting with the most interesting part, the stream job, because you want to build it.',
        real: 'Describe how you chose what to build first on a project with a fixed time.'
      }),

      B.qa({
        id: 'qa-scale', t: 2, tag: 'Sizing', secs: 90,
        q: 'The app grows from 400 stores to 40,000. What changes in the design?',
        pts: ['Redo the ladder with the same method', 'More consumers and partitions, with a key that spreads', 'File sizes now fit the target range', 'The alerts and the bill scale too'],
        short: 'I redo the ladder: **' + n(GL.events_per_day) + '** events a day, **' + n(GL.avg_per_s) + '** a second on average and **' + n(GL.peak_per_s) + '** a second at the peak. At 500 events a second for each consumer that is about **' + CONS_GLOBAL + '** consumers, so the queue needs more partitions than that, and a key that spreads. The design stays the same: a queue, a stream job, a lake. What changes is the size of a file: a day is **' + G.bytes(GL.parquet_bytes_day) + '** of Parquet, so a file for each five minutes is about **' + G.bytes(fileBytes(GL, 'by five minutes')) + '**, inside the range of 128 MB to 1 GB (documentation), where today it is about **' + G.bytes(fileBytes(T1, 'by five minutes')) + '**. I redo the alerts and the bill with the same numbers.',
        fu: [['What breaks first?', 'The key. A key with few values, such as a country or a store, stops spreading before the volume matters. After that, the number of small files and the cost of the scans.'], ['Would you change the file format?', 'No. Parquet with zstd costs about ' + PQ.per_event + ' bytes an event at any size. The layout and the key change.']],
        trap: 'Saying that you would "scale out" with no number for the rate, the consumers or the file size.',
        real: 'Describe a system that grew by a factor of ten, and what you changed first.'
      }),

      B.qa({
        id: 'qa-tools', t: 2, tag: 'Tools', secs: 75,
        q: 'Which tools would you use for this design?',
        pts: ['Name the box first, then the tool', 'Managed or self-run, and who is on call', 'Say what the team already knows', 'Say what you measured, and what you did not run'],
        short: 'I name the box first, then a tool, then why. A **queue** that keeps days of events: Kafka, or a managed log such as Kinesis, Pub/Sub or Event Hubs. A **stream job**: Flink or Spark Structured Streaming. **Files** in object storage as Parquet, with Iceberg or Delta on top when I need atomic commits and schema changes. A **warehouse**: Snowflake, BigQuery, Redshift or Databricks SQL. A **serving store**: Redis, DynamoDB or Cassandra. I choose by what the team already runs and who is on call, because a managed service trades money for sleep. I say that I measured the files, the layouts, the keys and the checks, which work the same in each of them, and that I did not run the tools.',
        fu: [['Plain Parquet folders or a table format?', 'Plain folders are fine while one job writes each folder. A reader can see half of a write if two writers or a delete are involved. A table format adds atomic commits and schema changes, at the price of one more thing to run (documentation).'], ['Kafka or a managed queue?', 'The same design works on both. Self-run Kafka gives control and costs on-call time. A managed queue costs more for each message and less in nights.']],
        trap: 'A list of tool names with no reason, and no word about who runs them.',
        real: 'Describe a tool that you chose or replaced, and what decided it.'
      })
    ].concat(B.mockRound(QA.map(function (x) { return x[0]; }), QA.map(function (x) { return x[1]; }))).concat([
      B.cheat({
        id: 'm7-cheat', t: 1, src: 'rec', title: 'One page to review',
        say: 'This is your last-minute review. The numbers come from the recording with DuckDB ' + M('duckdb') + ', fastavro ' + M('fastavro') + ' and Python ' + M('python') + ' on made-up Brewline events. The last section is from documentation and did not run. Take a screenshot or print the page.',
        sections: [
          { h: 'Ask and size', items: [
            'Ask who reads, how fresh, and what is wrong, **before** you draw a box',
            'Size four numbers: events a day, a second on average, the busiest minute (**' + PEAKX + '** times the average at today\'s size) and bytes a day',
            'Today **' + n(T1.events_per_day) + '** events a day. Year 3 (**' + X3 + '** times): **' + n(Y3.events_per_day) + '**, **' + one(Y3.avg_per_s) + '** a second, **' + n(Y3.peak_per_s) + '** at the peak. Global (**' + XG + '** times more): **' + n(GL.events_per_day) + '**',
            'Parquet with zstd: **' + PQ.per_event + '** bytes an event. JSON lines: **' + JS.per_event + '**, about **' + Math.round(JS.per_event / PQ.per_event) + '** times more'
          ] },
          { h: 'Batch or stream', items: [
            'Pick from how fresh **each reader** needs the data. One queue can feed a stream job and the lake',
            'A consumer that handles 7 events a second ended **' + G.dur(BL7.longest) + '** behind. One at 49 a second never waited',
            'A bound of 10 seconds dropped **' + n(S10.dropped) + '** late events (' + S10.share + '%). Allowed lateness of 6 hours dropped **' + S10L.dropped + '**, and sent **' + n(S10L.corrections) + '** corrections'
          ] },
          { h: 'Store and serve', items: [
            'Layout: **' + LD.files + '** files by day, **' + n(LH.files) + '** by hour, **' + n(LF.files) + '** by five minutes. One day opens **1**, **24** or **' + FV_D.read + '** files',
            'A file sorted by user opens **' + SORTS_USER[3] + '** of **' + SORTS_USER[2] + '** row groups for one user, and a question about one hour then opens all of them',
            'A key that is too big: country **' + K_CTRY.biggest + '%** in one partition. Session id **' + K_SES.biggest + '%**. More partitions made the user key worse (**' + K_U64.ratio + '** then **' + K_U512.ratio + '**), and a salt of 8 gave **' + K_SALT.ratio + '**',
            'Compaction: **' + CP.files_before + '** files became **' + CP.files_after + '**'
          ] },
          { h: 'Correct and safe to repeat', items: [
            'A crash in the middle: commit first **lost ' + COMMIT_MID.lost + ' of ' + COMMIT_MID.schedules + '**, write first **repeated ' + WRITE_MID.dup + ' of ' + WRITE_MID.schedules + '**. A keyed write was right in **' + KEYED.ok + ' of ' + KEYED.schedules + '** and **' + KEYEDR.ok + ' of ' + KEYEDR.schedules + '** (a log with a producer retry)',
            'A transaction was right in **' + TXR.ok + ' of ' + TXR.schedules + '** schedules on the log with a producer retry',
            'A day written twice: append **' + n(AP2.rows) + '** rows, overwrite **' + n(OW2.rows) + '**. Complete after 06:00 the next day: **' + D_EARLY[3] + '** events still missing at 00:05'
          ] },
          { h: 'Run, secure and pay', items: [
            'A floor of 1,000 events an hour alerted on **' + V1000.month + '** of **' + VOL.hours + '** normal hours. Half of the usual level alerted on **' + VHALF.month + '**, and 30% on **' + V30.month + '**',
            'A target of 99% in a month allows **432** minutes, 99.9% allows **43.2**, 99.99% allows **4.3**',
            'An erasure request reached **' + ERD.files_holding_the_user + ' of ' + ERD.files_total + '** day files, **' + G.bytes(ERD.bytes_to_rewrite) + '** to rewrite',
            'The bill is storage, scanning and machines. Name the part, then the change that lowers it'
          ] },
          { h: 'Four designs', items: [
            'Clickstream: a stream job for the live view, the lake for the table. First failure: late events. Check: the two totals for old windows',
            'Orders: a change feed, a keyed merge with a version guard, a nightly check. About **' + n(OPD3) + '** orders a day at year 3 (**' + ORD_S + '** a second): small next to the events, and a strict reader',
            'Store dashboard: a quiet store is not a broken one. Silence alerted **' + n(SR[0].month) + '** times in a month, the usual-level rule **' + SR[2].month + '**. Show the age of the number',
            'Features: count as of the moment. The hourly bucket put the future into **' + LEAK[2] + '%** of the orders, and the online count differed on **' + ODIFF[2] + '%**'
          ] },
          { h: 'Tools (docs, not run here)', items: [
            'Queue: Kafka, Kinesis, Pub/Sub, Event Hubs. Stream job: Flink, Spark Structured Streaming. Files: Parquet on S3, GCS or ADLS, with Iceberg or Delta on top',
            'Warehouse: Snowflake, BigQuery, Redshift, Databricks SQL. Serving: Redis, DynamoDB, Cassandra. Change feed: Debezium. Orchestrator: Airflow, Dagster',
            'Name the box first, then the tool, then why. Say what you measured and what you did not run'
          ] }
        ]
      }),

      B.recap({
        id: 'm7-recap', n: 7, badge: 'Design Lead', color: '#7C2D12',
        pts: [
          'You **ask and size** before you draw: events a day, a second, the busiest minute and bytes a day, for today, year 3 and global size.',
          'You choose **batch or stream** from what each reader needs, and you expect late events and a consumer that falls behind.',
          'You choose a **layout and a key** from the questions that people ask and the size of a file, and you can name a key that is too big.',
          'You make every write **safe to repeat**, you know when a day is complete, and you alert against the usual level of the hour.',
          'You can defend **four designs** in four minutes, say what you build first, and say which numbers you measured.'
        ],
        lines: [
          'I can size a request and say what the number decides.',
          'I can say what repeats, what arrives late and what I alert on.',
          'I can say what I build first, and what I leave out.'
        ]
      })
    ])
  });
})();
