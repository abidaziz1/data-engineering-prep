/* Mission 5: run it, secure it, pay for it.
   The alert rules come from volume.py: the events that arrived in each of 720 hours, four rules, and three failures that the program makes up on one day.
   The bill uses the recorded sizes and the recorded reads of the layouts of mission 3, with example prices that the lab says are examples.
   What a monitoring tool, a secret manager, a cloud role or a recovery plan does in general is from documentation and did not run. */
(function () {
  var B = LAB.b, G = LAB.get, W = LAB.W;
  var C = G.counts, X = G.text, n = G.n, one = G.one;
  var VOL = C('volume'), BF = C('backfill'), VRUN = X('volume.run'), VPY = G.file('volume.py');
  var RULES = ['below 100 an hour', 'below 1,000 an hour', 'below half of the usual for the hour', 'below 30% of the usual for the hour'];
  var FAILS = ['60% of the events lost from 07:00 to 09:00', 'nothing arrives from 02:00 to 05:00', 'nothing arrives from 12:00 to 15:00'];
  function rule(i) {
    var r = G.table('volume.rules').rows.filter(function (x) { return x[0] === RULES[i]; })[0];
    if (!r) throw new Error('volume.rules has no row ' + RULES[i]);
    return { month: r[1], hours: r[2], day: r[3] };
  }
  function fail(f, i) {
    var r = G.table('volume.failures').rows.filter(function (x) { return x[0] === FAILS[f] && x[1] === RULES[i]; })[0];
    if (!r) throw new Error('volume.failures has no row ' + FAILS[f] + ' / ' + RULES[i]);
    return { hours: r[2], caught: r[3], other: r[4] };
  }
  var R100 = rule(0), R1000 = rule(1), RHALF = rule(2), R30 = rule(3);
  var LOSS = [fail(0, 0), fail(0, 1), fail(0, 2), fail(0, 3)], NIGHT = [fail(1, 0), fail(1, 1), fail(1, 2), fail(1, 3)], NOON = [fail(2, 0), fail(2, 1), fail(2, 2), fail(2, 3)];
  var MAT = G.table('volume.matrix').rows, USU = G.table('volume.usual').rows;
  function usual(h) { return USU[h][1]; }
  var DAYROW = MAT[VOL.day_index];
  function at(h) { return DAYROW[h + 1]; }
  var U3 = usual(3), U8 = usual(8), L7 = Math.floor(at(7) * 2 / 5), L8 = Math.floor(at(8) * 2 / 5);
  var HALFH = [];
  MAT.forEach(function (r) { for (var h = 0; h < 24; h++) if (r[h + 1] * 2 < usual(h)) HALFH.push(h); });
  var BELOW3000 = DAYROW.slice(1).filter(function (v) { return v < 3000; }).length;

  G.expect(DAYROW[0] === VOL.day && MAT.length === 30 && USU.length === 24, 'the matrix has 30 days of 24 hours, and the recorded day is its row ' + VOL.day_index);
  G.expect(HALFH.length === RHALF.month && HALFH.every(function (h) { return h >= 21 || h <= 4; }), 'the alerts of the rule at half of the usual level are all in the quiet hours from 21:00 to 04:59');
  G.expect(L7 >= 1000 && L8 >= 1000 && LOSS[0].caught === 0 && LOSS[1].caught === 0 && LOSS[2].caught === LOSS[2].hours && LOSS[3].caught === 0, 'after the loss of 60% the two hours are above both fixed floors, and only the rule at half of the usual level notices');
  G.expect(R1000.month > R100.month && R100.month > RHALF.month && RHALF.month > R30.month && R30.day === 0 && RHALF.day === 0, 'the rules alert less and less often: 1,000, 100, half of the usual, 30% of the usual');
  G.expect(NIGHT.every(function (f) { return f.caught === f.hours; }) && NOON.every(function (f) { return f.caught === f.hours; }), 'every rule notices an outage of three hours');
  G.expect(Math.round(0.01 * 30 * 1440) === 432 && Math.round(0.001 * 30 * 1440 * 10) === 432 && Math.round(0.0001 * 30 * 1440 * 100) === 432, 'a month has 43,200 minutes: 1% is 432, 0.1% is 43.2, 0.01% is 4.32');

  /* the bill: the lab of this mission, asked five times. Each row adds one change to the row above it. */
  var CL = W.costlab, usd = CL.usd;
  var S0 = { sc: 'year 3', fm: 'json lines', l: 'by hour', keep: 395, qd: 1000, size: 'peak' };
  var S1 = Object.assign({}, S0, { fm: 'parquet, zstd' }), S2 = Object.assign({}, S1, { l: 'by day' }), S3 = Object.assign({}, S2, { keep: 30 }), S4 = Object.assign({}, S3, { size: 'average' });
  var K = [S0, S1, S2, S3, S4].map(CL.calc);
  function pct(a, b) { return Math.round(100 * a / b); }
  G.expect(K[0].scanCost > K[0].storeCost && K[0].scanCost > K[0].runCost, 'at the start the scan is the biggest part of the bill');
  G.expect(K.every(function (k, i) { return i === 0 || k.total < K[i - 1].total; }), 'each change lowers the bill');
  function q(layout, question) {
    var r = G.table('layout.queries').rows.filter(function (x) { return x[0] === layout && x[1] === question; })[0];
    if (!r) throw new Error('layout.queries has no row ' + layout + ' / ' + question);
    return { read: r[2], total: r[3], data: r[4], bytes: r[5] };
  }
  var QDAY = q('by day', 'one day'), QHOUR = q('by hour', 'one day');
  var ERASE = G.table('layout.erase').rows, E_DAY = ERASE[0], E_HOUR = ERASE[1];
  G.expect(E_DAY[0] === 'by day' && E_HOUR[0] === 'by hour', 'the erase table starts with the layouts by day and by hour');
  var APPEND2 = G.table('backfill.reruns').rows.filter(function (x) { return x[0] === 'append' && x[1] === 2; })[0][3];
  G.expect(APPEND2 === 2 * BF.day_events, 'a day appended twice holds twice the rows of the day');

  LAB.addChapter({
    id: 'm5', n: 5, title: 'Run it, secure it, pay for it', short: 'Run', blurb: 'An alert that pages you every night, a bill that has a cause, and a request to erase a person', minutes: 65,
    focus: ['mon'],
    goals: [
      'Pick **freshness, volume and reject** checks, and a limit for each one that does not page you every night.',
      'Write a freshness **target**, and say how many minutes of a month it allows.',
      'Read a **bill** as storage, scanning and machines, and name the change that lowers each part.',
      'Say who may read what, how a **deletion request** reaches every copy, and where you replay from after a bug.'
    ],
    say: 'A design is finished when somebody else can run it, afford it and trust it. I counted the events of every hour of the 30 days, and tried four alert rules on them. One of them pages you ' + n(R1000.month) + ' times in a month, and nothing is wrong in any of those hours.',
    scenes: [
      B.flow({
        id: 'm5-flow', t: 1, src: 'docs', title: 'What watches a pipeline', g: 'run', legend: true,
        steps: [
          { say: 'A pipeline that nobody watches fails without a sound. Four things watch this one: metrics, checks, alerts and a cost report. Press Next and follow one signal at a time.', focus: ['pip', 'met', 'chk', 'alr', 'dlq', 'run', 'cst'], cap: 'Watch, check, tell, pay.' },
          { say: 'Step 1. Every stage reports three numbers to the **metrics**: how fresh its newest data is, how many rows it moved, and how many it rejected.', on: ['e1'], focus: ['pip', 'met'], tags: ['tg_slo'], cap: 'Three numbers from every stage.' },
          { say: 'Step 2. **Checks** look at the data itself: is the volume of this hour near the usual level for this hour, is the schema the agreed one, are the ids unique. A check can stop a load.', on: ['e2'], focus: ['pip', 'chk'], cap: 'The usual level of the hour, not a fixed number.' },
          { say: 'Step 3. A metric that misses its target raises an **alert**. The alert says what broke and links to a **runbook**: the steps for this alert, written before it fires.', on: ['e3'], focus: ['met', 'alr'], cap: 'An alert without a runbook is a question.' },
          { say: 'Step 4. A row that fails a check does not vanish. It goes to a **dead letter** table with the reason, and somebody reads that table. It holds raw rows, so it needs the same access rules as the raw data.', on: ['e4'], focus: ['chk', 'dlq'], tags: ['tg_sec'], cap: 'Bad rows are kept, and protected.' },
          { say: 'Step 5. The alert pages **one** person, the owner of that pipeline. A page that goes to everybody is read by nobody.', on: ['e5'], focus: ['alr', 'run'], cap: 'One page, one owner.' },
          { say: 'Step 6. The metrics also feed a **cost report**: bytes stored and bytes scanned for each table. A bill that has a cause can be lowered. A bill without one only gets paid.', on: ['e6'], focus: ['met', 'cst'], tags: ['tg_cost'], cap: 'The bill has a cause.' }
        ]
      }),

      B.cmp({
        id: 'm5-cmp-signals', t: 1, src: 'docs', title: 'Six numbers to watch',
        say: 'Six signals cover most failures of a data pipeline. The targets in the table are examples. Press Next to read what each one catches.',
        cols: ['Signal', 'What you measure', 'Example target', 'A failure that it catches'],
        hl: 3,
        rows: [
          ['Freshness', 'The age of the newest event in the table that people read', 'Under 15 minutes for a live view, under 6 hours for a daily report', 'A job that stopped, or a queue that is behind'],
          ['Volume', 'Events in the last hour, against the usual level for that hour of the day', 'At least half of the usual level', 'An app release that stopped sending, a producer that is down'],
          ['Rejects', 'The share of rows that went to the dead letter table', 'Under 0.1% of the rows', 'A new app version that changed a field'],
          ['Duplicates', 'Rows against distinct ids', 'Equal', 'A rerun that appended the day again (mission 4)'],
          ['Latency', 'The time from the event to the dashboard', 'Under 5 minutes for 99% of the events', 'A consumer that falls behind at the peak (mission 2)'],
          ['Cost', 'Bytes stored and bytes scanned for each table', 'A monthly budget, and an alert at 80% of it', 'A query that reads the whole lake']
        ],
        steps: [
          { upto: 2, say: '**Freshness** and **volume** come first. They tell you that the pipeline is alive and that it carries what it should. You can compute both without reading a single row.' },
          { upto: 4, say: '**Rejects** and **duplicates** tell you about the content. A pipeline can be fresh, full and wrong. The duplicate check is the one that would have caught the doubled day in mission 4.' },
          { upto: 6, say: '**Latency** and **cost** close the list. Treat every target in the table as a starting point. Ask who reads the number and what they do when it is late, then write the target down with a name beside it.' }
        ]
      }),

      B.talk({
        id: 'm5-talk-slo', t: 1, src: 'docs', title: 'SLI, SLO, SLA and the error budget',
        say: 'Four short terms that every on-call conversation uses. Press Next for each one.',
        items: [
          ['SLI: the number you measure', 'A number that you can read from the system every minute. For example the **age of the newest row** in the table that the dashboard reads.', 'A number first.', 'think'],
          ['SLO: the target for that number', 'A sentence with a number, a period and an owner: "In **99%** of the minutes of a month, the table is **under 15 minutes old**." Write it down and agree on it with the people who read the dashboard.', 'A target with a name beside it.', 'happy'],
          ['SLA: the promise with a price', 'A contract that says what happens when the target is missed, such as a refund. Most internal pipelines have an SLO and no SLA.', 'Most teams need the SLO first.', 'think'],
          ['Error budget: what you may miss', 'A month has **43,200** minutes. A target of 99% allows **432** of them, **7.2** hours, to miss. While the budget lasts you can ship changes. When it is spent, you fix reliability first.', 'The budget says when to stop changing things.', 'cheer']
        ],
        cols: 2
      }),

      B.term({
        id: 'm5-term-volume', t: 1, src: 'rec', title: 'Count the events of every hour',
        say: 'I ran `volume.py`. It counts the events that arrived in each hour of the 30 days, **' + n(VOL.hours) + '** hours, and takes the median of each hour of the day as its **usual level**. Then it tries four alert rules on the normal days. Press Next.',
        lines: function () { return G.plain(G.grep(VRUN, /^(python|volume: |usual: (03|08):00|rule: )/)); },
        after: 'The `volume` line: **' + n(VOL.events) + '** events arrived in the **' + n(VOL.hours) + '** hours, and **' + VOL.left_out + '** more arrived after the last day, so they are left out. The `usual` lines: the hour 03:00 usually holds **' + n(U3) + '** events and 08:00 holds **' + n(U8) + '**, **' + one(U8 / U3) + '** times more. The `rule` lines count the normal hours on which each rule alerts: **' + R100.month + '**, **' + R1000.month + '**, **' + RHALF.month + '** and **' + R30.month + '** of **' + VOL.hours + '**. Nothing was wrong in any of them.',
        afterKind: 'tip',
        doneSay: 'A rule is tested on the days when nothing is wrong.'
      }),

      B.widget({ id: 'm5-lab-alert', kind: 'alertlab', t: 1, src: 'rec', title: 'Lab: which alert would you trust at 3 a.m.?' }),

      B.cmp({
        id: 'm5-cmp-rules', t: 2, src: 'rec', title: 'Four rules, three failures',
        say: 'The `rule` and `failure` lines in one table. **Normal days**: the alerts in 30 days when nothing is wrong. The other columns are a day with a made-up failure: 60% of the events lost from 07:00 to 09:00, or nothing arriving from 02:00 to 05:00 or from 12:00 to 15:00. Press Next.',
        cols: ['Rule', 'Normal days', 'Loss of 60%', 'Night outage', 'Noon outage'],
        hl: 1,
        rows: RULES.map(function (name, i) {
          function cell(f) { return 'Caught ' + f.caught + ' of ' + f.hours + ', ' + (f.other ? f.other + ' other alerts' : 'no other alert'); }
          return [name, n([R100, R1000, RHALF, R30][i].month) + ' of ' + VOL.hours, cell(LOSS[i]), cell(NIGHT[i]), cell(NOON[i])];
        }),
        steps: [
          { upto: 1, say: 'A floor of **100** sounds careful. It alerts on **' + R100.month + '** normal hours, nearly all of them quiet ones, and it sees only an outage. A loss of 60% at 07:00 leaves **' + n(L7) + '** events in the hour, far above 100.' },
          { upto: 2, say: 'A floor of **1,000** is chosen by looking at the morning. It alerts on **' + R1000.month + '** of **' + VOL.hours + '** normal hours, **' + R1000.day + '** of 24 on a normal day, and it still misses the loss of 60%: **' + n(L7) + '** and **' + n(L8) + '** are above 1,000.' },
          { upto: 3, say: '**Half of the usual level** for the hour catches all three failures, with no other alert on that day. In 30 normal days it still alerts **' + RHALF.month + '** times, all between 21:00 and 05:00, where an hour holds few events and the count swings.' },
          { upto: 4, say: 'A limit of **30%** of the usual level alerts **' + R30.month + '** time in 30 days, and now the loss of 60% goes unnoticed: **40%** of the events are still there. A limit is a trade between false alarms and missed failures.' }
        ]
      }),

      B.quiz({
        id: 'm5-q-flat', t: 1, src: 'rec',
        q: 'You are on call for a pipeline that carries the app events. Which volume rule do you want to be paged by?',
        opts: [
          { t: 'Below half of the usual level for the hour of the day', fb: '' },
          { t: 'Below 1,000 events an hour', fb: 'It alerts on **' + R1000.day + ' of 24** hours of a normal day in the recording, and it misses a loss of 60% at 07:00, which leaves **' + n(L7) + '** events.' },
          { t: 'Below 100 events an hour', fb: 'It alerts on **' + R100.day + '** hours of a normal day, all in the quiet hours, and it never sees the loss of 60% in the morning.' },
          { t: 'No volume rule: a freshness check is enough', fb: 'A pipeline can be fresh and carry 40% of its events. At 07:00 the recording has **' + n(L7) + '** events instead of **' + n(at(7)) + '**, and the newest event is seconds old.' }
        ],
        ok: 0,
        why: 'The usual level of an hour of the day is a limit that knows the hour: at 03:00 it is **' + n(U3) + '** events and at 08:00 it is **' + n(U8) + '**. Half of it caught the loss and every outage in the recording. It still alerts **' + RHALF.month + '** times in 30 normal days, in the quiet hours, so a longer window or a quieter channel suits the night.'
      }),

      B.bug({
        id: 'm5-bug-floor', t: 1, q: 'This check pages the on-call engineer when the volume is low. Click the line that makes it page every night.',
        file: 'check_volume.py', lang: 'python',
        code: 'def check_volume(hour, events_seen, usual):\n    floor = 1000\n    if events_seen < floor:\n        page(\'on call\', \'volume is low at \' + hour)\n',
        bad: [2],
        hint: 'What does line 2 know about the hour of the day?',
        why: 'The floor is the same for every hour. At 03:00 an hour usually holds **' + n(U3) + '** events, so it is below 1,000 every night: in the recording this floor alerts on **' + R1000.day + ' of 24** hours of a normal day. At 07:00 the same floor misses a loss of 60%, which leaves **' + n(L7) + '** events.',
        fix: 'def check_volume(hour, events_seen, usual):\n    floor = usual[hour] * 0.5              # half of the usual level for this hour of the day\n    if events_seen < floor:\n        page(\'on call\', \'volume is low at \' + hour)\n',
        cheer: 'A limit that knows the hour.'
      }),

      B.incident({
        id: 'm5-inc-quiet', t: 2, src: 'rec', title: 'Incident: the morning numbers are half empty and nobody was paged', time: '10:40',
        alert: '**Store managers say that the morning numbers on the dashboard are far too low.** No alert fired. The volume rule is "fewer than 1,000 events an hour". This case is built from a failure of the recording: 60% of the events lost from 07:00 to 09:00 on ' + VOL.day + '.',
        clues: ['07:00 shows **' + n(L7) + '** events, and a normal day shows **' + n(at(7)) + '**', '08:00 shows **' + n(L8) + '**, and a normal day shows **' + n(at(8)) + '**', 'Both are above the floor of 1,000, so the rule stayed quiet', 'The same rule alerts on **' + R1000.day + ' of 24** hours of a normal day, so the channel has been muted for weeks', 'The freshness metric is green: the newest event is seconds old'],
        opts: [
          { t: 'Find the first stage where the count drops, replay the two hours if the events are still in the queue or the lake, and tell the readers which numbers were short. Then replace the floor by a limit against the usual level of each hour', fb: '' },
          { t: 'Raise the floor to 3,000 events an hour', fb: 'The morning would alert, and so would **' + BELOW3000 + ' of 24** hours of a normal day, because only 08:00 holds more than 3,000.' },
          { t: 'Turn the volume alert off, because it only wakes people at night', fb: 'The night alerts are a reason to fix the rule, not to remove it. With no rule, nothing watches the volume, and the next failure is found by the store managers again.' },
          { t: 'Wait: the missing events will arrive late and the dashboard will correct itself', fb: 'Late events arrive within hours (mission 4), and only the ones that were sent. An event that was never sent or never read does not arrive later. Check the queue before you wait.' }
        ],
        best: 0,
        why: 'Two jobs, in this order: find where the events were lost and put them back if you can, then fix the rule. In the recording the rule at half of the usual level notices both failing hours (**' + LOSS[2].caught + ' of ' + LOSS[2].hours + '**) and raises **' + LOSS[2].other + '** other alerts that day. The floor of 1,000 notices **' + LOSS[1].caught + '** and raises **' + LOSS[1].other + '** alerts about hours that are fine.',
        checks: [
          ['Look at the hours', '07:00 and 08:00 hold ' + n(L7) + ' and ' + n(L8) + ' events against ' + n(at(7)) + ' and ' + n(at(8)) + ' on a normal day. About 60% are missing, in two hours.'],
          ['Find the first stage that is short', 'Count the events at the app, the queue, the lake and the table. The first stage where the count drops is where they were lost.'],
          ['Replay or flag', 'If the queue or the lake still has the events, rerun the two hours with a write that replaces them (mission 4). If not, mark the hours as incomplete on the dashboard.'],
          ['Change the rule', 'Alert when an hour holds less than half of its usual level, send the alert to one person, and give it a runbook.']
        ],
        tell: 'The morning dashboard was short because the hours 07:00 to 09:00 held 40% of their events. No alert fired, because the rule was a fixed floor of 1,000 events an hour, and the short hours were still above it. I found the first stage where the count drops, replayed the two hours, and told the readers which numbers changed. I replaced the floor by half of the usual level for each hour. That rule alerts on both of those hours and on none of the other 22 hours of that day.',
        prevent: ['Alert against the **usual level of each hour**, not a fixed floor', 'Count the rows **at every stage**, so that the first stage that drops shows the cause', '**Review** the alerts that fire often every month, and change or remove them']
      }),

      B.cmp({
        id: 'm5-cmp-slo', t: 2, src: 'docs', title: 'What a target allows in a month',
        say: 'A month of 30 days has 43,200 minutes. The table shows how many of them a target lets you miss. Press Next to read one target at a time.',
        cols: ['Target for a month', 'Minutes that may miss it', 'About', 'What it takes'],
        hl: 1,
        rows: [
          ['99%', '432', '7 hours 12 minutes', 'A person reads the alert within the working day and fixes the cause'],
          ['99.9%', '43.2', '43 minutes', 'Somebody on call who answers within minutes, a runbook and a rerun that you have tested'],
          ['99.99%', '4.3', '4 minutes', 'Automatic recovery, because a person is too slow, and every change tested before it ships']
        ],
        steps: [
          { upto: 1, say: 'A target of **99%** allows **432** minutes a month. A job that fails once and waits for the next morning can use the whole budget in one night.' },
          { upto: 2, say: '**99.9%** allows **43** minutes. A person has to see the alert and act within minutes, so you need somebody on call, a runbook, and a rerun that you have tried before.' },
          { upto: 3, say: '**99.99%** allows **4** minutes. Nobody reads an alert and fixes anything in four minutes, so the system has to recover by itself. Each extra 9 costs more than the one before. Ask what the readers need and write that down.' }
        ]
      }),

      B.widget({ id: 'm5-lab-cost', kind: 'costlab', t: 1, src: 'rec', title: 'Lab: where does the bill come from?' }),

      B.cmp({
        id: 'm5-cmp-levers', t: 2, src: 'rec', title: 'Five changes to the bill, one after the other',
        say: 'The cost lab asked five times, at year 3 size, with the example prices of the lab. Each row adds one change to the row above. Press Next to read them.',
        cols: ['Change', 'Storage', 'Scanning', 'Consumers', 'Total a month'],
        hl: 4,
        rows: [
          ['Start: JSON lines, a folder for each hour, 395 days kept, consumers for the peak', usd(K[0].storeCost), usd(K[0].scanCost), usd(K[0].runCost), usd(K[0].total)],
          ['Store Parquet with zstd, not JSON lines', usd(K[1].storeCost), usd(K[1].scanCost), usd(K[1].runCost), usd(K[1].total)],
          ['A folder for each day, not each hour', usd(K[2].storeCost), usd(K[2].scanCost), usd(K[2].runCost), usd(K[2].total)],
          ['Keep 30 days, not 395', usd(K[3].storeCost), usd(K[3].scanCost), usd(K[3].runCost), usd(K[3].total)],
          ['Size the consumers for the average, not the peak', usd(K[4].storeCost), usd(K[4].scanCost), usd(K[4].runCost), usd(K[4].total)]
        ],
        steps: [
          { upto: 1, say: 'At year 3 size (**50** times today, an assumption) with **1,000** questions a day, the bill is **' + usd(K[0].total) + '** a month. **' + pct(K[0].scanCost, K[0].total) + '%** of it is scanning: each question reads a day of JSON lines, **' + G.bytes(K[0].perQuery) + '**. Storage is **' + pct(K[0].storeCost, K[0].total) + '%**.' },
          { upto: 2, say: 'Parquet with zstd takes scanning from **' + usd(K[0].scanCost) + '** to **' + usd(K[1].scanCost) + '**. A question reads only the columns that it needs: **' + G.bytes(K[1].perQuery) + '**. Storage falls too, from **' + usd(K[0].storeCost) + '** to **' + usd(K[1].storeCost) + '**.' },
          { upto: 3, say: 'A folder for each day lets "one day" open **' + QDAY.read + '** file, not **' + QHOUR.read + '**. In the recording of mission 3 the same day read **' + QDAY.data + '** against **' + QHOUR.data + '**. Scanning falls to **' + usd(K[2].scanCost) + '**.' },
          { upto: 4, say: 'Keeping 30 days saves **' + usd(K[2].storeCost - K[3].storeCost) + '**, **' + pct(K[2].storeCost - K[3].storeCost, K[2].total) + '%** of what is left. Storage is the cheap part. Retention follows what people need and what the law allows, not this month\'s bill.' },
          { upto: 5, say: 'Sizing the consumers for the average saves **' + usd(K[3].runCost - K[4].runCost) + '** and looks like a good saving. It is the one to refuse: in mission 2 a consumer at the average speed falls behind every morning, and the dashboard is hours old. The total with the peak kept is **' + usd(K[3].total) + '**.' }
        ]
      }),

      B.decide({
        id: 'm5-dec-cost', t: 2, src: 'docs', title: 'Decision: the bill doubled this month',
        scenario: 'Your manager says that the cloud bill of the data platform doubled this month and asks for a plan by tomorrow. You have the bill by service and nothing finer. What do you do first?',
        opts: [
          { t: 'Break the bill down by table, by query and by team: bytes stored, bytes scanned, hours of compute. Then find the one query or job that changed', d: 'In the lab a bill has three parts, and one of them is usually most of it. At the start of the lab, scanning is **' + pct(K[0].scanCost, K[0].total) + '%**. A bill that doubles has one cause more often than ten.', lose: 'It takes a day if nobody tagged the work. Start tagging every table and job with a team today, so that the next time it takes a minute.' },
          { t: 'Move everything to a cheaper tool', d: 'A new tool promises a lower price for each terabyte.', lose: 'You pay for a migration and then run the same query that scans the same bytes. The cause moves with you.' },
          { t: 'Cut the retention to 30 days at once', d: 'Storage falls the same day.', lose: 'In the lab storage is **' + pct(K[0].storeCost, K[0].total) + '%** of the start bill, so the saving is small, and the old data is gone. Retention is a decision about readers and law.' },
          { t: 'Ask every team to run fewer queries', d: 'No engineering work.', lose: 'Nobody knows which query costs the money, so nobody knows whether they are the one. A request to everyone is read as a request to nobody.' }
        ],
        pick: 0,
        why: 'A bill has a cause, and the cause is usually one or two things: a query that scans raw files, a table in a layout that does not fit the question, or a machine that nobody switched off. You find it by breaking the bill down, and you keep it found by tagging the work.',
        when: 'If the cause is a scan of raw JSON, convert the data to Parquet with columns that the questions filter on (mission 3). If it is a consumer left running, schedule it down outside the peak.'
      }),

      B.cmp({
        id: 'm5-cmp-security', t: 2, src: 'docs', title: 'Six controls for a platform that holds user events',
        say: 'This table is from documentation and from the usual practice of data teams. I did not run any of it. Press Next to read two controls at a time.',
        cols: ['Control', 'What it does', 'How it looks at Brewline', 'What goes wrong without it'],
        hl: 2,
        rows: [
          ['Least privilege', 'Each person and each job gets only the access that its work needs', 'A role for the pipeline that writes the lake, a role for analysts that reads a view, no shared admin key', 'One leaked key reads and deletes everything'],
          ['Masking', 'The columns that identify a person are hidden or replaced', 'Analysts read a view where `user_id` is hashed. A few people read the raw table', 'Every analyst can see what one person did in the app'],
          ['Encryption', 'Data is unreadable without a key, on disk and on the network', 'The lake and the warehouse are encrypted at rest, and every link uses TLS', 'A copied disk or a tapped link shows the data'],
          ['Secrets', 'Passwords and keys stay out of code, logs and parameters', 'A secret manager, and short lived credentials for jobs', 'A key in a repository is a key for everybody who reads it'],
          ['Audit log', 'A record of who read or changed what, and when', 'The access logs of the warehouse and the lake are kept for a year (an example)', 'After a leak you cannot say who saw what'],
          ['Retention and erasure', 'Data is kept for a reason and a time, and one person can be removed', 'A retention period for each table, and a job that finds and rewrites every file that holds a user', 'A deletion request takes weeks, and old data piles up']
        ],
        steps: [
          { upto: 2, say: '**Least privilege** and **masking** decide who sees the rows. A user id looks harmless, and joined to an order or a support ticket it names a person. Give analysts a view without it, and log who reads the raw table.' },
          { upto: 4, say: '**Encryption** and **secrets** stop the data from leaking by accident. The weak place is usually a key in a repository, a log or a dead letter table, not the cipher.' },
          { upto: 6, say: 'The **audit log** tells you what happened after a leak. **Erasure** needs a plan before the first request, and a question a few screens on puts numbers on it.' }
        ]
      }),

      B.decide({
        id: 'm5-dec-access', t: 2, src: 'docs', title: 'Decision: who may read the raw events?',
        scenario: 'Analysts want to count orders for each store. The raw events hold a user id, a country and the app version, and no names or emails. Who may read the raw table?',
        opts: [
          { t: 'The pipeline roles and a small group of data engineers. Analysts read a view without the `user_id` column. Anybody who needs the id asks for it with a reason, and the read is logged', d: 'Analysts get what the question needs: orders for each store. The raw table has a short list of readers, and every read leaves a record.', lose: 'A request process costs time. Most analysts never ask, because their questions do not need the id.' },
          { t: 'Everybody in the company, because the table has no names', d: 'It is simple and fast.', lose: 'A user id joined to an order or a support ticket names a person. Data that can be linked back to a person is personal data, under GDPR a hashed id included (documentation).' },
          { t: 'Nobody, and analysts use a weekly export', d: 'The raw table is locked.', lose: 'People copy exports to laptops and spreadsheets. Those copies have no access rule and no deletion, so a controlled view is safer than a file.' },
          { t: 'Only the lead of the data team, who shares files on request', d: 'One person decides.', lose: 'One person is a bottleneck and a single point of failure, and every shared file is another copy.' }
        ],
        pick: 0,
        why: 'Give each group the **smallest thing** that answers its questions, and record the reads of the rest. A masked view costs one afternoon. A copy of the raw table in a spreadsheet costs an audit.',
        when: 'If the raw table has no column that identifies a person, directly or through a join, the rule can be looser. Ask the owner of the privacy rules, and write the answer down.'
      }),

      B.quiz({
        id: 'm5-q-erase', t: 2, src: 'rec',
        q: 'A user asks to be erased. In the recording one user sits in **' + E_DAY[1] + '** of the **' + E_DAY[2] + '** daily files, **' + G.bytes(E_DAY[3]) + '** to rewrite. What does the erasure involve in a real pipeline?',
        opts: [
          { t: 'Find every copy of the user: the queue (it expires), the lake files (rewrite the files that hold the user), the warehouse and the feature tables (delete by key), and the backups (they age out). Keep a record of what you did, and finish within the legal time', fb: '' },
          { t: 'Delete the user from the warehouse table', fb: 'The lake files, the feature tables and the backups still hold the events. The request covers every copy of the data.' },
          { t: 'Delete the folder of each day that holds the user', fb: 'That erases the events of every other user on those days. You rewrite each file without the rows of this user.' },
          { t: 'Mark the user as deleted and keep the events', fb: 'A flag erases nothing. The events stay, and so does the risk.' }
        ],
        ok: 0,
        why: 'In the recording a folder for each day puts the user in **' + E_DAY[1] + ' of ' + E_DAY[2] + '** files, **' + G.bytes(E_DAY[3]) + '** to rewrite. A folder for each hour gives **' + E_HOUR[1] + ' of ' + E_HOUR[2] + '** files and **' + G.bytes(E_HOUR[3]) + '**. The law sets a time limit: GDPR asks for an answer within one month of the request (Article 12, documentation), and your lawyers decide what applies to you. Write the erase job before the first request, and test it on a copy.'
      }),

      B.decide({
        id: 'm5-dec-replay', t: 2, src: 'docs', title: 'Decision: where do you replay from?',
        scenario: 'A bug in the daily job has written wrong totals for the last 10 days. The bug is fixed. You must rebuild the 10 days. Where do you start?',
        opts: [
          { t: 'The raw events in the lake. Rerun the 10 days in order, with a write that replaces each day, then the tables that depend on them. Compare the counts with the old ones and tell the readers', d: 'The design keeps the raw files for 395 days, so the 10 days are there. Replacing a day makes each run safe to repeat (mission 4).', lose: 'It costs 10 runs of compute, and every table downstream of those days needs a run too.' },
          { t: 'The queue, because it holds the events', d: 'It is the closest copy of the stream.', lose: 'A queue keeps events for a few days: 7 days is a common default (documentation). The first 3 of your 10 days may be gone. Read the retention before you promise.' },
          { t: 'The warehouse tables, with a formula that corrects the totals', d: 'No rerun.', lose: 'The tables hold the wrong totals, and a formula that fixes them repeats a guess. Rebuild from data that was not touched by the bug.' },
          { t: 'Ask the app team to send the events again', d: 'The source is the truth.', lose: 'Phones and servers do not keep what they sent 10 days ago. Producers do not keep an archive.' }
        ],
        pick: 0,
        why: 'Replay from the **earliest copy that the bug never touched**: the raw files. Every later table is a result, and results can be wrong. A backup restores the wrong totals too, so after a bug you want a replay, not a restore.',
        when: 'If the raw files were never kept, you can rebuild only the days that the queue still holds, and you must say which days cannot be rebuilt. That is the reason to keep the lake.'
      }),

      B.cmp({
        id: 'm5-cmp-dr', t: 3, src: 'docs', title: 'Four ways to survive the loss of a data center',
        say: 'The usual recovery strategies from cloud documentation. The times are orders of magnitude, not measurements, and I did not run any of them. Press Next to read them.',
        cols: ['Strategy', 'What exists in the second place', 'Data you may lose', 'Time to be back', 'Cost'],
        hl: 3,
        rows: [
          ['Backup and restore', 'Copies of the data. Nothing runs', 'Everything since the last copy', 'Hours: you build the system again', 'Lowest'],
          ['Pilot light', 'The data is copied all the time. The systems are built and switched off', 'Seconds to minutes', 'Tens of minutes', 'Low'],
          ['Warm standby', 'A smaller copy of everything, running', 'Seconds to minutes', 'Minutes', 'Medium'],
          ['Active in two places', 'Everything runs in both places and shares the load', 'Close to nothing', 'Close to nothing', 'Highest: you pay twice']
        ],
        steps: [
          { upto: 2, say: '**RPO** is how much data you may lose. **RTO** is how long you may be down. Ask for both numbers before you choose. Backup and restore is cheap, and you rebuild everything while the dashboard is dark.' },
          { upto: 4, say: 'Each step down the table cuts the time and raises the cost. A dashboard for store managers rarely needs the last row. A payment path may. The right row is the cheapest one that meets the RPO and the RTO that somebody wrote down.' }
        ]
      }),

      B.order({
        id: 'm5-ord', t: 1, q: 'Put the steps of setting up monitoring for a new pipeline in order.',
        items: [
          'Ask the readers how late is too late, and write the freshness target down',
          'Name the owner and write the runbook for the first alerts',
          'Add the metrics: freshness, volume against the usual level of the hour, rejects',
          'Send the alerts to one person at a time, and keep the bad rows in a table that somebody reads',
          'Test it: break the pipeline on purpose and see that the page arrives and the runbook works',
          'Review the alerts every month and remove the ones that always fire'
        ],
        why: 'The target comes first, because every alert is a comparison with it. The owner and the runbook come before the first alert, so that the first page has someone to go to. The test shows that the whole chain works. The monthly review is what keeps the alerts worth reading.'
      }),

      B.code({
        id: 'm5-code-vol', t: 3, src: 'rec', title: 'volume.py: four rules on 720 hours', file: 'volume.py', lang: 'python', code: VPY,
        steps: [
          { say: 'The program counts the events of every hour, takes the usual level of each hour of the day, and tries four rules. Nothing is sent. Press Next.', lines: G.span(VPY, /^"""A volume check/, /^"""$/) },
          { say: 'One query counts the events that arrived in each hour of each day, from the arrival time. A left join with a grid of 30 days and 24 hours keeps an hour with no events as a zero.', lines: G.span(VPY, /^DAYS, DAY = /, /GROUP BY g\.d, g\.h/) },
          { say: 'The usual level of an hour of the day is the **median** of its 30 days. The program prints it with the lowest and the highest day.', lines: G.span(VPY, /^usual = \{\}/, /print\(\'usual:/) },
          { say: 'The four rules are four small functions of the hour and the count. The last two compare the count with the usual level of that hour.', lines: G.span(VPY, /^RULES = \[/, /n \* 10 < usual\[h\] \* 3\)\]/) },
          { say: 'A rule is tried on every one of the 720 normal hours, and on the same day with nothing wrong. This is the number that matters for the person on call.', lines: G.span(VPY, /^for name, rule in RULES:/, /print\(\'rule:/) },
          { say: 'The failures are made up. The program cuts the counts of some hours of one day, and asks every rule which hours it would alert on.', lines: G.span(VPY, /^FAILURES = \[/, /print\(\'failure:/) }
        ],
        note: 'The lab of this mission counts the same hours in the browser and checks every result against these lines.'
      }),

      B.qa({
        id: 'qa-monitoring', t: 1, tag: 'Run', secs: 90,
        q: 'How do you monitor a data pipeline?',
        pts: ['Freshness, volume and rejects at every stage', 'Volume against the usual level of the hour', 'One alert, one owner, one runbook', 'Dead letters that somebody reads'],
        short: 'I measure three things at every stage: **freshness** (the age of the newest row), **volume** (rows in the last hour against the usual level for that hour) and **rejects** (rows that failed a check, kept in a dead letter table with the reason). The volume rule compares each hour with its own usual level. In my recording a fixed floor of 1,000 events an hour alerted on **' + R1000.month + '** of **' + VOL.hours + '** normal hours, and half of the usual level alerted on **' + RHALF.month + '** and caught a loss of 60% that the floor missed. Each alert has one owner and a runbook, and I test the chain by breaking the pipeline on purpose.',
        fu: [['What do you check first on a pipeline that you inherit?', 'Is it fresh, and who is paged when it is not? Then I compare the row counts of the source and the target for the last week.'], ['What about a dashboard that people stopped trusting?', 'I find the last wrong number, write the check that would have caught it, and tell the readers what the check covers. Trust returns with a record, not with an apology.']],
        trap: 'Naming a tool and no number to watch.',
        real: 'Describe an alert that you wrote, and what it caught.'
      }),

      B.qa({
        id: 'qa-alert-fatigue', t: 2, tag: 'Run', secs: 75,
        q: 'Your on-call engineer gets 15 pages a night and ignores them. What do you do?',
        pts: ['Count the alerts and find the noisy rule', 'A limit that knows the hour', 'Page only for what needs a person within minutes', 'Review the alerts every month'],
        short: 'I count the alerts for a month and find the rule that causes most of them. In my recording a floor of 1,000 events an hour pages on **' + R1000.day + ' of 24** hours of a normal day, because the quiet hours hold about 70 events. A limit against the usual level of the hour gives **' + RHALF.month + '** alerts in 30 days instead of **' + R1000.month + '**, and it still catches a loss of 60% that the floor missed. The ones that remain fall in the quiet hours, so I use a longer window there, or send them to a channel and not to a phone. A page must need a person within minutes, and it must have a runbook.',
        fu: [['What do you do with an alert that nobody acts on?', 'I delete it, or I move it to a report. An alert that never needs action teaches people to ignore the ones that do.'], ['How do you set the usual level?', 'From the same hour on earlier days, and the same weekday if the traffic has a weekly shape. I update it as traffic grows. The made-up events of my recording have no weekday effect, and real ones do.']],
        trap: 'Raising the number until the alerts stop, and never checking that a real failure still alerts.',
        real: 'Describe an alert that you removed or changed.'
      }),

      B.qa({
        id: 'qa-cost', t: 2, tag: 'Cost', secs: 90,
        q: 'The cloud bill for the data platform doubled. What do you do?',
        pts: ['Break it down: stored, scanned, running', 'Find the one query or job that changed', 'Format and layout before retention', 'Tag the work, so that it is visible next time'],
        short: 'I break the bill into **storage**, **scanning** and **machines**, by table and by query, and I find the one thing that changed. In my lab at year 3 size, with example prices, **' + pct(K[0].scanCost, K[0].total) + '%** of the bill is scanning: each question reads a day of JSON lines, **' + G.bytes(K[0].perQuery) + '**. Parquet brings that to **' + G.bytes(K[1].perQuery) + '**, and a folder for each day to **' + G.bytes(K[2].perQuery) + '**, so the bill falls from **' + usd(K[0].total) + '** to **' + usd(K[2].total) + '** a month with the same machines. Retention saves little, because storage is **' + pct(K[0].storeCost, K[0].total) + '%** of the start bill. I do not size the consumers for the average to save money: the queue falls behind every morning.',
        fu: [['How do you stop it from coming back?', 'I tag every table and job with a team, show each team the cost of its work every week, and alert at 80% of the monthly budget.'], ['Is cheaper storage always better?', 'No. A cold tier is cheap to keep and expensive to read, and a query that reads it every day can cost more than the hot tier. I price the reads too.']],
        trap: 'Cutting retention first because it is the easiest to explain.',
        real: 'Describe a query or a job that you made cheaper, and what you measured.'
      }),

      B.qa({
        id: 'qa-security', t: 2, tag: 'Security', secs: 90,
        q: 'How do you secure a data platform that holds user events?',
        pts: ['Least privilege roles, no shared keys', 'A masked view for analysts, raw data for few', 'Encryption, and secrets in a manager', 'An access log, and a way to erase one user'],
        short: 'Four things. **Least privilege**: a role for the pipeline that writes, a role for each team that reads, and no shared admin key. **Masking**: analysts read a view where the user id is hashed, and a few people read the raw table, with the reads logged. **Encryption** on the network and on disk, and secrets in a secret manager, not in code. **Erasure**: a request must reach every copy, so I keep a list of the places that hold a user. In my recording a folder for each day puts one user in **' + E_DAY[1] + ' of ' + E_DAY[2] + '** files, **' + G.bytes(E_DAY[3]) + '** to rewrite. I write the erase job before the first request and test it on a copy.',
        fu: [['Is a hashed user id anonymous?', 'No. If it can be linked back to a person, for example through an order or an account table, it is still personal data (GDPR, documentation). Hashing lowers the risk. It does not remove the duty.'], ['Where do secrets leak?', 'In code in repositories, in logs, in job parameters and in dead letter tables that hold raw rows. I scan for them, and I rotate a key on the day that I see one.']],
        trap: 'Listing tools and saying nothing about who can read what.',
        real: 'Describe an access rule that you set or tightened.'
      }),

      B.qa({
        id: 'qa-recovery', t: 2, tag: 'Run', secs: 75,
        q: 'The pipeline was down for a day, or a bug wrote wrong numbers for ten days. How do you recover?',
        pts: ['Replay from the raw data, not from the results', 'A queue keeps days, the lake keeps months', 'Writes replace the partition, in order', 'Compare counts, then tell the readers'],
        short: 'I replay from the **raw events**, not from the tables that are wrong. A queue keeps only a few days (7 is a common default, from documentation), so for ten days I use the lake, which I keep for the whole retention. I rerun each day in order with a write that **replaces** the day, and then the tables that depend on it. In my recording a day of **' + n(BF.day_events) + '** events written twice by overwrite stayed at **' + n(BF.day_events) + '** rows, and by append it grew to **' + n(APPEND2) + '**. Then I compare the counts with the source, and I tell the readers which numbers changed and when they are final.',
        fu: [['What if the raw events are gone?', 'Then I fix what the queue still holds and say plainly which days cannot be rebuilt. That is the argument for keeping the raw files.'], ['What is the difference between a backup and a replay?', 'A backup restores a state. A replay rebuilds the state from the inputs with the fixed code. After a bug I want the replay, because a backup restores the wrong numbers too.']],
        trap: 'Fixing the wrong totals with a formula in the table.',
        real: 'Describe a recovery that you ran, and how long it took.'
      }),

      B.recap({
        id: 'm5-recap', n: 5, badge: 'Operator', color: '#7C2D12',
        pts: [
          'A fixed floor of **1,000** events an hour alerted on **' + R1000.month + '** of **' + VOL.hours + '** normal hours. Half of the usual level for the hour alerted on **' + RHALF.month + '** and caught a loss of 60% that the floor missed.',
          'A limit is a trade: **30%** of the usual level alerted **' + R30.month + '** time in 30 days, and missed the loss of 60%.',
          'A target of **99%** over a month allows **432** minutes of being late. Each extra 9 divides that by ten.',
          'At year 3 size, with example prices, **' + pct(K[0].scanCost, K[0].total) + '%** of a bill of **' + usd(K[0].total) + '** was scanning. Parquet in a folder for each day brought it to **' + usd(K[2].total) + '**.',
          'One user sat in **' + E_DAY[1] + ' of ' + E_DAY[2] + '** daily files, **' + G.bytes(E_DAY[3]) + '** to rewrite. An erasure request reaches every copy, and a replay starts from the raw files.'
        ],
        lines: [
          'I can set an alert that does not page me every night.',
          'I can read a bill as storage, scanning and machines.',
          'I can say who may read what, and how a deletion request is carried out.'
        ]
      })
    ]
  });
})();
