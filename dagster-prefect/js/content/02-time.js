/* Mission 2: partitions, a schedule, two sensors and a backfill with one bad day.
   Every number in the recorded screens comes from js/real.js: what dg_partitions.py, dg_ticks.py and dg_lab_backfill.py printed with Dagster 1.13.34.
   The ticks were evaluated by hand and the backfill was a loop of seven runs: the Dagster daemon and the web server did not run, and the screens say so. */
(function () {
  var B = LAB.b, G = LAB.get;
  var C = G.counts, X = G.text, n = G.n;
  var PT = C('dg_partitions'), LB = C('dg_lab'), SH = C('shop');
  var BF = G.objs('dg.backfill'), RP = G.objs('dg.repair'), SCH = G.table('dg.schedule');
  var S1 = G.objs('dg.sensor.partner_files'), S2 = G.objs('dg.sensor.partner_files_fixed');
  var CODE = G.file('dg_daily.py');
  var PARTS = X('dg_partitions').split('\n\n'), TICKS = X('dg_ticks').split('\n\n');

  /* a recorded part of a text with a command line, as terminal lines */
  function part(text, cmd, d) {
    return [{ c: 'cmd', t: '$ ' + cmd, d: 350 }].concat(G.plain(text.replace(/\n+$/, ''), { d: d || 120 }));
  }
  /* the first line of a function with its decorator, and its last line */
  function fn(name, endRe) {
    var a = G.at(CODE, new RegExp('^def ' + name + '\\(')) - 1;
    return [a, G.span(CODE, new RegExp('^def ' + name + '\\('), endRe)[1]];
  }

  /* the lessons rely on these facts in the recording */
  G.expect(PARTS.length === 2 && TICKS.length >= 3, 'dg_partitions.py printed two parts and dg_ticks.py printed a schedule and two sensors');
  G.expect(BF.length === PT.of && PT.of === 7 && PT.after_backfill === 6 && PT.after_repair === 7 && PT.runs === 8 && PT.missing_before === '2026-03-04' && PT.missing_after === 'none', 'seven days, six after the backfill, seven after the repair, eight runs');
  G.expect(BF.filter(function (r) { return r.run === 'FAILURE'; }).length === 1 && BF[3].partition === '2026-03-04' && BF[3].attempts === 3 && BF[3].clean_orders === 'not started' && BF.filter(function (r) { return r.run === 'SUCCESS' && r.attempts === 1; }).length === 6, 'only day 4 failed, after 3 attempts, and the six other days worked on the first attempt');
  G.expect(RP.length === 1 && RP[0].partition === '2026-03-04' && RP[0].run === 'SUCCESS', 'the repair ran only 2026-03-04');
  G.expect(SCH.rows.length === 3 && SCH.rows[0][1] === '2026-03-01' && SCH.rows[1][1] === '2026-03-02' && SCH.rows[2][1] === '2026-03-07', 'the ticks of 03-02, 03-03 and 03-08 asked for 03-01, 03-02 and 03-07');
  G.expect(S1[3].runs === '-' && /no file after orders_2026-03-04/.test(S1[3].outcome) && S2[3].runs === '03-03' && S1.slice(0, 3).every(function (r, k) { return r.runs === S2[k].runs; }), 'the first sensor skipped the late file 03-03 and the second sensor ran it; ticks 1 to 3 agree');
  G.expect(LB.cases === 12 && LB.rows === 96, 'the backfill lab has 12 cases and 96 runs');

  LAB.addChapter({
    id: 'm2', n: 2, title: 'Dagster time: partitions, schedules, sensors and backfills', short: 'Time', blurb: 'Give every run a day, start it from a clock or a file, and repair a failed day', minutes: 55,
    focus: ['ing'],
    goals: [
      'Say what a **partition** is, and why a nightly job needs one.',
      'Read a **schedule tick** and say which partition it asks for.',
      'Explain a sensor **cursor**, and find the late file that a cursor skips.',
      'Repair a failed day of a **backfill** by running only that partition.'
    ],
    say: 'This mission gives every run a day. You will see the seven runs of a backfill, one that fails, and its repair. Then two sensors read the same inbox. One of them loses a file, and you find out why.',
    scenes: [
      B.flow({
        id: 'm2-flow', t: 1, src: 'rec', title: 'Two ways to ask for the run of a day', g: 'time', legend: true,
        steps: [
          { say: 'A run of the nightly job belongs to one **day**. Two things can ask for it: a clock and a file. This picture shows both. Press Next.', focus: ['clk', 'inb', 'sch', 'sen', 'req', 'run'], cap: 'Two ways to ask for the run of a day.' },
          { say: 'Step 1. The clock reaches 02:00. In a deployment a program called the **daemon** checks every schedule every few seconds, and each check is a **tick**. I did not start the daemon. I called each tick by hand and read the answer.', on: ['e1'], focus: ['clk', 'sch'], tags: ['tg_tick'], cap: 'A tick is one evaluation.' },
          { say: 'Step 2. The schedule answers a tick with a **run request**: the key of the partition to run. At 02:00 on March 2 it asks for March 1, the day that has just ended.', on: ['e3'], focus: ['sch', 'req'], cap: 'The answer is a partition key.' },
          { say: 'Step 3. A partner file lands in the inbox folder. The **sensor** looks at the folder on each tick, and it keeps a **cursor**: a note of what it has already seen.', on: ['e2'], focus: ['inb', 'sen'], tags: ['tg_cursor'], cap: 'The cursor is the memory of the sensor.' },
          { say: 'Step 4. For each new file the sensor returns a run request. The request carries a **run key**, the file name, and Dagster starts at most one run for each run key (documentation).', on: ['e4'], focus: ['sen', 'req'], tags: ['tg_key'], cap: 'One run for each run key.' },
          { say: 'Step 5. Each request starts one run of one partition. The run is the same in both cases: `raw_orders`, `clean_orders` and `daily_revenue` for that day.', on: ['e5'], focus: ['req', 'run'], cap: 'The same run, started two ways.' }
        ]
      }),

      B.code({
        id: 'm2-code', t: 1, src: 'rec', title: 'dg_daily.py: the same assets with a day, a schedule and two sensors', file: 'dg_daily.py', lang: 'python', code: CODE,
        steps: [
          { say: 'A **partition** is one slice of an asset. `DailyPartitionsDefinition` makes one slice for each day from the start date up to, not including, the end date: March 1 to March 7, which is **' + PT.of + '** partitions.', lines: G.span(CODE, /^daily = /, /end_date=/) },
          { say: '`partitions_def=daily` makes `raw_orders` a partitioned asset. The function reads the day of its run from `context.partition_key`. The constant `DAY` of mission 1 is gone.', lines: [G.at(CODE, /^@dg\.asset\(partitions_def=daily, group_name='orders',/), G.at(CODE, /shop\.fetch\(context\.partition_key\)/)] },
          { say: '`daily_revenue` writes the row of its own day. It deletes that day first and then inserts it, so running the same partition twice leaves one row, not two.', lines: fn('daily_revenue', /return rev\['cents'\]/) },
          { say: 'A **job** is a named selection of assets: here the three assets of one night. `build_schedule_from_partitioned_job` makes a schedule that runs the job at 02:00, for the partition of the day that has just ended.', lines: G.span(CODE, /^nightly = /, /hour_of_day=2/) },
          { say: 'The partner drops one file for each day in a folder named `inbox`. `orders_2026-03-04.json` is the file for March 4. `request` builds one run request: the **run key** is the file name and the **partition key** is the day in the name.', lines: G.span(CODE, /^INBOX = /, /partition_key=day_of\(name\)\)/) },
          { say: 'The first sensor keeps the **highest file name** that it has seen as its cursor. On each tick it lists the files with a greater name, asks for a run for each one, and moves the cursor. It looks right. Three scenes from now it loses a file.', lines: fn('partner_files', /return \[request\(n\) for n in names\]/) },
          { say: 'The second sensor keeps the **list of the files that it has seen**. It asks for every file that is not in the list, then saves the longer list. A file that arrives late is still new, because it is not in the list.', lines: fn('partner_files_fixed', /return \[request\(n\) for n in names\]/) },
          { say: '`Definitions` lists the assets, the job, the schedule, the two sensors and the resource. The daemon and the web server of a real deployment load this object. In the recording I loaded it myself.', lines: G.span(CODE, /^defs = /, /resources=\{'warehouse': Warehouse\(\)\}\)/) }
        ],
        note: 'The programs of this mission ran this file as it is. Only the files of the inbox and the failures of the partner API were made up.'
      }),

      B.term({
        id: 'm2-term-backfill', t: 1, src: 'rec', title: 'Seven days, one run for each, and one day that fails',
        say: 'I ran the seven partitions in a loop, one run for each day. On March 4 the made-up partner API answers 503 five times in a row. Press Next.',
        lines: function () { return part(PARTS[0], 'python dg_partitions.py   # the first half', 130); },
        after: 'Day 4 **failed**. `raw_orders` made **' + BF[3].attempts + '** attempts, the first try and two retries, and every one of them hit the 503. `clean_orders` and `daily_revenue` never started. The other six days **succeeded** on the first attempt. The instance holds **' + PT.after_backfill + ' of ' + PT.of + '** partitions of `daily_revenue` and names the missing one: `' + PT.missing_before + '`. The plain job of mission 0 stopped at its first failure. A partition is its own run, so a failed day does not stop the others. A backfill that you start from the web UI or the command line launches one run for each partition in the same way. I used a loop, because the daemon did not run.',
        afterKind: 'tip',
        doneSay: 'One day failed. Six days are done, and Dagster knows which one is missing.'
      }),

      B.term({
        id: 'm2-term-repair', t: 1, src: 'rec', title: 'The API is back: run only the missing day',
        say: 'Now the partner API works again. I run **only** the missing partition. Press Next.',
        lines: function () { return part(PARTS[1], 'python dg_partitions.py   # the second half', 130); },
        after: 'One run, and **' + PT.after_repair + ' of ' + PT.of + '** partitions exist. The instance recorded **' + PT.runs + '** runs in total: seven for the backfill and one for the repair. Running all seven days again would have cost **7** runs and 7 more calls to the partner API for one missing day. `daily_revenue` deletes its day before it inserts, so even that would have been safe. Mission 3 shows the load that is not safe.',
        afterKind: 'tip',
        doneSay: 'Repair the day that failed, not the week.'
      }),

      B.widget({ id: 'm2-lab-backfill', kind: 'backfilllab', t: 1, src: 'rec', title: 'Lab: a backfill with one bad day, and its repair' }),

      B.term({
        id: 'm2-term-schedule', t: 1, src: 'rec', title: 'Three ticks of the schedule',
        say: 'I evaluated the schedule at three times by hand: 02:00 on March 2, 02:00 on March 3, and 02:00 on March 8. The daemon would do this on its own. Press Next.',
        lines: function () { return part(TICKS[0], 'python dg_ticks.py   # the schedule', 160); },
        after: 'The tick at 02:00 on March 2 asked for **' + SCH.rows[0][1] + '**. A daily partition covers one whole day, so it can run only when the day is over: the first day of data runs on the second day, at 02:00. The tick on March 3 asked for **' + SCH.rows[1][1] + '**. The tick on March 8 asked for **' + SCH.rows[2][1] + '**, the last partition, because the definition ends on March 8.',
        afterKind: 'tip',
        doneSay: 'The schedule always asks for the day that just ended.'
      }),

      B.term({
        id: 'm2-term-sensor1', t: 1, src: 'rec', title: 'The first sensor: the cursor is the highest file name',
        say: 'Now the sensor. I dropped files into an inbox folder and evaluated four ticks. The cursor holds the highest file name that the sensor has seen. Watch tick 4. Press Next.',
        lines: function () { return part(TICKS[1], 'python dg_ticks.py   # the first sensor', 170); },
        after: 'Tick 1 saw two files and asked for **03-01** and **03-02**. Tick 2 saw nothing new. Tick 3 saw **03-04**, and the cursor moved to it. In tick 4 the file for **03-03** arrived late. The sensor answered `' + S1[3].outcome + '` and requested **no run**. The name `orders_2026-03-03.json` is smaller than the cursor, so the test `n > last` was false. The day is lost, and nothing turned red.',
        afterKind: 'warn',
        doneSay: 'A cursor that only moves forward skips what arrives late.'
      }),

      B.term({
        id: 'm2-term-sensor2', t: 1, src: 'rec', title: 'The second sensor: the cursor is the list of files seen',
        say: 'Same inbox, same four ticks, a different cursor: the list of the files that were seen. Press Next.',
        lines: function () { return part(TICKS[2], 'python dg_ticks.py   # the second sensor', 170); },
        after: 'The ticks 1 to 3 are the same as before. In tick 4 the file `03-03` was **not in the list**, so the sensor asked for a run of **03-03**, and then saved the list `03-01,03-02,03-03,03-04`. Nothing was skipped, and nothing ran twice: the files of ticks 1 and 3 were not requested again. The file name is also the run key, which stops a second run for a file that is requested twice (documentation, not run here).',
        afterKind: 'tip',
        doneSay: 'A list of what was seen never skips a late file.'
      }),

      B.rows({
        id: 'm2-rows-cursor', t: 1, src: 'rec', title: 'The four ticks side by side',
        steps: [
          {
            say: 'These are the ticks of both sensors. Read tick 4. The same file arrived at the same time, and the two sensors answered differently, because they remember different things.',
            tabs: [
              { layer: 'RECORDED', name: 'partner_files: the cursor is the highest name', c: 'raw', cols: G.table('dg.sensor.partner_files').cols, rows: G.table('dg.sensor.partner_files').rows },
              { layer: 'RECORDED', name: 'partner_files_fixed: the cursor is the list seen', c: 'mart', cols: G.table('dg.sensor.partner_files_fixed').cols, rows: G.table('dg.sensor.partner_files_fixed').rows }
            ],
            notes: ['The only change between the two sensors is what the cursor holds: one name, or the list of names.', 'A sensor that skips a file returns a skip message and no error. That is why this bug stays quiet.']
          }
        ]
      }),

      B.quiz({
        id: 'm2-q-offset', t: 1, src: 'rec',
        q: 'The schedule evaluates a tick at 02:00 on March 3. Which partition does the run request name?',
        opts: [
          { t: '`2026-03-02`', fb: '' },
          { t: '`2026-03-03`', fb: 'March 3 has not ended at 02:00 on March 3. The partition of a day can run only after the day is over.' },
          { t: '`2026-03-01`', fb: 'That was the answer of the tick of March 2, one day earlier.' },
          { t: 'Every partition up to March 3', fb: 'A schedule asks for one partition for each tick. The recording shows one request for each of the three ticks.' }
        ],
        ok: 0,
        why: 'The recorded ticks asked for **' + SCH.rows[0][1] + '**, **' + SCH.rows[1][1] + '** and **' + SCH.rows[2][1] + '**. Each tick names the day before its own date, because a daily partition covers a whole day and the schedule waits until that day has ended.'
      }),

      B.quiz({
        id: 'm2-q-fail', t: 1, src: 'rec',
        q: 'In the backfill of seven days the partner API is down on day 4. What happened to days 5, 6 and 7?',
        opts: [
          { t: 'They ran and succeeded: **6 of 7** partitions were materialized', fb: '' },
          { t: 'They never ran, because the loop stopped at the first failure', fb: 'That is what the plain job of mission 0 does. A partition is its own run, so the failure of one run does not stop the next one.' },
          { t: 'They ran, but their numbers are wrong because day 4 is missing', fb: 'The days are independent. `daily_revenue` of day 5 reads only the orders of day 5.' },
          { t: 'Dagster waited for day 4 to succeed before it started day 5', fb: 'Nothing waits. The seven runs are separate, and the recorded days 5 to 7 started and finished while day 4 stayed failed.' }
        ],
        ok: 0,
        why: 'The table of the recording shows six runs with `SUCCESS` and one with `FAILURE`. Day 4 made **' + BF[3].attempts + '** attempts and stopped before `clean_orders`. The instance held **' + PT.after_backfill + ' of ' + PT.of + '** partitions and named the missing one.'
      }),

      B.quiz({
        id: 'm2-q-repair', t: 1, src: 'rec',
        q: 'The partner API is back. What is the cheapest correct way to finish the backfill?',
        opts: [
          { t: 'Run only the partition `2026-03-04`', fb: '' },
          { t: 'Run all seven partitions again', fb: 'It would work, because `daily_revenue` deletes its day before it inserts. It costs **7** runs and 7 calls to the API for one missing day.' },
          { t: 'Wait for the schedule to run it tonight', fb: 'The schedule asks for one new day each night. It never goes back to March 4.' },
          { t: 'Delete the warehouse table and start again', fb: 'It throws away six good days to fix one.' }
        ],
        ok: 0,
        why: 'One run of `2026-03-04` brought the instance to **' + PT.after_repair + ' of ' + PT.of + '** partitions. The total was **' + PT.runs + '** runs: seven for the backfill and one for the repair.'
      }),

      B.quiz({
        id: 'm2-q-cursor', t: 1, src: 'rec',
        q: 'Why did the first sensor never ask for the file of March 3?',
        opts: [
          { t: 'The cursor held `orders_2026-03-04.json`, and the name of the late file is smaller, so the test `n > last` was false', fb: '' },
          { t: 'The file was not in the inbox yet', fb: 'It was. The second sensor found the same file in the same inbox on the same tick.' },
          { t: 'A run key for the file already existed', fb: 'The run key is the file name, and no run had that name. The sensor never asked, so nothing was deduplicated.' },
          { t: 'The sensor interval had not passed', fb: 'The interval spaces the ticks. In tick 4 the sensor did run, and it answered with a skip message.' }
        ],
        ok: 0,
        why: 'In tick 4 the first sensor answered `' + S1[3].outcome + '`. A cursor that stores one name can only move forward, and everything with a smaller name is invisible from then on. The second sensor stored the list of names, so a file was new whenever it was not in the list.'
      }),

      B.order({
        id: 'm2-ord', t: 1, q: 'Put one night of the schedule in order.',
        items: [
          'The daemon evaluates the schedule at 02:00: a tick',
          'The schedule returns a run request for the partition of the day before',
          'Dagster starts a run for that partition',
          'The run materializes the three assets for that day',
          'The events and the status of the run are stored in the instance'
        ],
        why: 'The tick comes first, because nothing else happens until the schedule is evaluated. The request names the partition, and the run is started for that partition. The steps run last, and the instance keeps the record. The recorded ticks of this mission stop after the second step: they show the request that the schedule returns, and the daemon that starts the run did not run (documentation).'
      }),

      B.bug({
        id: 'm2-bug-cursor', t: 1, q: 'This sensor asks for a run for every new file. Click the line that makes it skip a file that arrives late.',
        file: 'partner_files.py', lang: 'python',
        code: '@dg.sensor(job=nightly)\ndef partner_files(context):\n    last = context.cursor or \'\'\n    names = sorted(n for n in os.listdir(INBOX) if n > last)\n    if not names:\n        return dg.SkipReason(\'no new file\')\n    context.update_cursor(names[-1])\n    return [request(n) for n in names]\n',
        bad: [4, 7],
        hint: 'What does the sensor remember between two ticks? Which files can it never see again?',
        why: 'The cursor is the **highest name** seen. Line 4 only lists names above it, and line 7 moves the cursor to the last name. A file that arrives late has a smaller name than the cursor, so it never passes line 4. The recording shows it: the file for March 3 came after the file for March 4, and tick 4 asked for **no run**.',
        fix: '@dg.sensor(job=nightly)\ndef partner_files_fixed(context):\n    seen = set(json.loads(context.cursor or \'[]\'))\n    names = sorted(n for n in os.listdir(INBOX) if n not in seen)\n    if not names:\n        return dg.SkipReason(\'every file in the inbox was seen\')\n    context.update_cursor(json.dumps(sorted(seen | set(names))))\n    return [request(n) for n in names]\n',
        cheer: 'A cursor decides what a sensor can never see again.'
      }),

      B.cmp({
        id: 'm2-triggers', t: 2, src: 'docs', title: 'Four ways to start a run',
        say: 'A run starts for a reason. These are the four reasons that you use in practice. Press Next to read what each one remembers and how it fails.',
        cols: ['Start', 'It fires when', 'It must remember', 'How it fails'],
        hl: 3,
        rows: [
          ['Schedule', 'A cron line is true at a tick', 'Nothing: the clock is the memory', 'The data is not there yet at 02:00, and the run loads nothing or fails'],
          ['Sensor', 'A condition is true at a tick, such as a new file', 'A cursor', 'A cursor that skips: the late file of this mission'],
          ['Backfill', 'A person asks for a range of partitions', 'Which partitions exist', 'A failed day that nobody repairs, so the range stays incomplete'],
          ['Manual run', 'A person presses a button', 'Nothing', 'A run that only one person knows about'],
          ['Declarative automation', 'A rule about an asset becomes true, such as an input that is newer than the asset', 'The events of the assets', 'A rule that is broader than you meant (documentation, not run)']
        ],
        steps: [
          { upto: 3, say: 'Schedule, sensor and backfill are the three that this mission ran. A schedule remembers nothing, a sensor keeps a cursor, and a backfill depends on the list of partitions that exist.' },
          { upto: 5, say: 'A manual run is the escape hatch, and it should leave a record. Declarative automation starts runs from rules about assets instead of clocks and files. I did not run it, so read it in the documentation before you choose it.' }
        ]
      }),

      B.decide({
        id: 'm2-dec-trigger', t: 2, src: 'rec', title: 'Decision: how does the partner file start the job?',
        scenario: 'The partner uploads one file for each day. It is usually there before 02:00. Sometimes it comes at 04:00, and twice last month a file for one day came after the file for the next day. The nightly job needs the file. How do you start it?',
        opts: [
          { t: 'A sensor on the inbox, with the list of seen files as its cursor and the file name as the run key', d: 'The job starts when a file lands. A late file is new because it is not in the list, and a file that is requested twice has one run key.', lose: 'The cursor grows by one name a day, so prune it when it gets long (documentation). A sensor also needs its own alert for the day when no file comes.' },
          { t: 'A schedule at 02:00 and nothing else', d: 'Simple. One tick for each day, and the recorded schedule asks for the partition of the day before.', lose: 'When the file comes at 04:00 the run at 02:00 has nothing to load. A retry policy of 2 retries is meant for a call that fails for seconds, not for a file that arrives two hours later.' },
          { t: 'A sensor with the highest file name as its cursor', d: 'The shortest sensor, and it works as long as files arrive in order.', lose: 'The recording lost a file in tick 4 with this cursor. Twice last month would be twice lost, with no error.' },
          { t: 'A schedule every five minutes that loads whatever is in the inbox', d: 'No cursor to get wrong.', lose: 'It runs **288** times a day, and each run needs its own way to know what is new, which is the same cursor problem again.' }
        ],
        pick: 0,
        why: 'The trigger should follow the thing that you wait for. A sensor does that. The risk of a sensor is its memory, so keep a list and not a position. Keep the schedule as a backup trigger, and add an alert for a day that has no materialization by a fixed hour.',
        when: 'If the partner promises one file at a fixed time and you can wait for it, a schedule at a later time plus a check that the file exists is simpler than a sensor.'
      }),

      B.incident({
        id: 'm2-inc-late', t: 2, src: 'rec', title: 'Incident: the report for March 3 is missing, and no run is red', time: '07:50',
        alert: '**The revenue of March 3 is missing from the report, and every run in the list is green.** The partner uploaded the file for March 3 at 23:10 on March 4, after the file for March 4. The job is started by a sensor.',
        clues: ['The inbox holds both files', 'The sensor log for the tick says `no file after orders_2026-03-04.json`', 'The run list shows March 1, March 2 and March 4, and **no run** for March 3', 'The cursor holds the highest name seen: `orders_2026-03-04.json` (recorded: the first sensor did exactly this in tick 4)'],
        opts: [
          { t: 'Run the partition `2026-03-03` now, then change the cursor to the list of files seen, so that a late file is never skipped', fb: '' },
          { t: 'Move the cursor back to the file of March 2', fb: 'The next tick would ask for March 3 and also for March 4, which then runs twice. The sensor would skip the next late file in the same way.' },
          { t: 'Wait for the schedule to run March 3 tonight', fb: 'There is no schedule for this job, and a schedule asks for the day that just ended. It never goes back to March 3.' },
          { t: 'Ask the partner to upload the files in order', fb: 'You do not control another company, and the next late file would be lost in the same way. Fix the sensor first. Asking is fine after that.' }
        ],
        best: 0,
        why: 'In the recording the first sensor ended tick 4 with **no run** and a skip message. The second sensor, with the list of seen files, asked for **03-03** on the same tick and did not repeat the files of the ticks before. The immediate fix is a run of the missing partition. The lasting fix is the cursor.',
        checks: [
          ['Read the sensor log', 'The skip message names the file that the cursor holds. That is your first hint that the sensor believes that it saw everything.'],
          ['Compare the inbox with the run list', 'A file with no run is a skipped file. Do this for every day of the week.'],
          ['Run the missing partition', 'Start the run of `2026-03-03` by hand. The load deletes its day before it inserts, so a repeat is safe.'],
          ['Change the cursor', 'Store the list of files seen, and keep the file name as the run key. Test with a late file, as the recording did.']
        ],
        tell: 'March 3 is missing because the sensor remembers only the highest file name, and the file for March 3 arrived after the file for March 4. I am running the partition now. Then I will change the cursor to the list of files seen, test it with a late file, and add an alert for any day with no materialization by 05:00.',
        prevent: ['Keep the **list of seen files**, not the highest name, in the cursor of a sensor', 'Alert on a day that has **no materialization** by a fixed hour, because a skipped file makes no error', 'Test every sensor with a late file and with a file that arrives twice']
      }),

      B.talk({
        id: 'm2-talk-docs', t: 3, src: 'docs', title: 'More about time in Dagster: documentation',
        say: 'Four points that matter once a job runs in several time zones or on thousands of keys. None of them ran in the recording, so all of it comes from documentation. Press Next for each.',
        items: [
          ['Time zones', 'A schedule and a time partition can take a time zone. A daily partition in UTC and a business day in Chicago are two different days, and a report that mixes them is off by hours for part of the night. Pick one rule and write it in the definition.', 'Write the time zone in the definition.', 'think'],
          ['Backfill policies', 'A backfill runs one run for each partition by default, as the loop of this mission did. A backfill policy can send a range of partitions to one run. It suits a warehouse that handles a range in one statement and an API that rate-limits calls.', 'One run for each partition, or one for a range.', 'think'],
          ['Dynamic partitions', 'A fixed list of days is a static definition. Dynamic partitions are added while the system runs, for example one for each new file or each new store. A sensor can add the key and request the run in the same tick.', 'Keys that come from the data.', 'happy'],
          ['Declarative automation', 'Instead of a clock or a file, you write a rule for an asset: run when an input has changed and the asset is older. It removes some schedules and some sensors, and it moves the risk into the rule.', 'A rule replaces a clock.', 'cheer']
        ],
        cols: 2
      }),

      B.qa({
        id: 'qa-partition', t: 1, tag: 'Dagster', secs: 90,
        q: 'What is a partition in Dagster, and why does a nightly job need one?',
        pts: ['One slice of an asset, such as one day', 'A run carries the key of its slice', 'The function reads the key, not a constant', 'A missing slice can be named and repaired alone'],
        short: 'A **partition** is one slice of an asset, such as one day. A partitioned asset has one materialization for each slice, and a run says which slice it is for. Without partitions my nightly job had the day written in the code, so every night loaded the same day again. With a daily partition the function reads its day from `context.partition_key`. In my recording the definition made **' + PT.of + '** partitions. One run made one partition, and a failed day left a hole that Dagster could name: after a backfill with one bad day the instance held **' + PT.after_backfill + ' of ' + PT.of + '** partitions and reported `' + PT.missing_before + '` as missing. That list is what lets me repair one day without touching the others.',
        fu: [['Can an asset be partitioned by store as well?', 'Yes, with a static set of stores, or with two dimensions: day and store. A fifth store is then a new key, not new code (documentation, not run).'], ['What does a partition change in the SQL?', 'The load must write only its own day. `daily_revenue` deletes its day and inserts it again, so a rerun leaves one row.']],
        trap: 'Describing a partition as a folder or a split table. It is a key that a run carries. The asset decides what to do with it.',
        real: 'Describe a job that used the run date, and how it behaved when you reran an old day.'
      }),

      B.qa({
        id: 'qa-schedule-sensor', t: 1, tag: 'Dagster', secs: 90,
        q: 'When do you use a schedule, and when a sensor?',
        pts: ['A schedule starts a run because of the clock', 'A sensor starts a run because something happened', 'A sensor needs a cursor', 'The cursor decides what it can miss'],
        short: 'A **schedule** starts a run because the clock says so. A **sensor** starts a run because something happened: a file landed, a table changed, a message arrived. In my recording the schedule asked for the partition of the day before at each 02:00, which is simple and fits a source that is always ready by then. A sensor fits a source that is not. It looks at the inbox on each tick and keeps a **cursor**, and the cursor is where it goes wrong. My first sensor kept the highest file name. When the file for March 3 arrived after the file for March 4 it asked for no run, with the message `' + S1[3].outcome + '`. The second sensor kept the list of files that it had seen, and it asked for March 3. I use a sensor with a list cursor and the file name as the run key, and I keep a schedule as a backup trigger.',
        fu: [['How often does a sensor run?', 'Once for each tick. The daemon calls it at an interval, and the recording evaluated each tick by hand. The minimum interval of both sensors in the file is 30 seconds.'], ['What if the file never comes?', 'A sensor that waits makes no noise. Alert on a day with no materialization by a fixed hour.']],
        trap: 'Choosing a sensor because it sounds more advanced. If the source is always ready at 02:00, a schedule has nothing to get wrong.',
        real: 'Tell about a job that started from a file or an event, and what it remembered between two checks.'
      }),

      B.qa({
        id: 'qa-backfill', t: 2, tag: 'Dagster', secs: 90,
        q: 'A backfill failed on one day out of seven. What do you do?',
        pts: ['List which partitions exist', 'Run only the missing one', 'Check that the load is safe to repeat', 'Check that the outage is over'],
        short: 'I check which partitions exist, then I run **only the missing one**. In my recording a backfill of seven days with the partner API down on March 4 left **' + PT.after_backfill + ' of ' + PT.of + '** partitions and reported `' + PT.missing_before + '` as missing. The six other days were not affected, because each partition is its own run. The failed run had made **' + BF[3].attempts + '** attempts, the first try and two retries, and all of them hit the 503. When the API was back, one run of March 4 completed the set: **' + PT.runs + '** runs in total, seven and one, instead of fourteen. Before I repeat a run I check two things. The load must be safe to repeat: `daily_revenue` deletes its day before it inserts. And the outage must be over: in the lab an outage of 8 calls in a row needed **2** repair runs, because each run makes only 3 attempts.',
        fu: [['What if the outage is long?', 'Fix the source first. A retry policy can also have a delay between attempts (documentation, not run here), and a backfill policy can limit how many runs start at once.'], ['How do you know the backfill is complete?', 'The count of materialized partitions equals the count of partitions in the definition: ' + PT.after_repair + ' of ' + PT.of + ' in the recording.']],
        trap: 'Rerunning the whole range because it is easier. It works only when every load is safe to repeat, and it calls the source again for every day.',
        real: 'Tell about a backfill that failed partway, and how you finished it.'
      }),

      B.qa({
        id: 'qa-late-file', t: 2, tag: 'Dagster', secs: 90,
        q: 'A partner file arrived late and your sensor skipped it. What went wrong, and how do you fix it?',
        pts: ['The cursor only moves forward', 'The late file has a smaller name', 'The sensor returns a skip message, not an error', 'Run the missing day, then store a list of seen files'],
        short: 'The sensor kept a cursor that only moves forward: the highest file name that it had seen. After the file for March 4 the cursor held `orders_2026-03-04.json`. The late file for March 3 has a smaller name, so the test `n > last` was false. In tick 4 the sensor requested no run and returned a skip message, and nothing turned red. I fix it in two steps. First I run the partition for March 3 by hand. Then I change the cursor to the **list of files seen**. In my recording that version asked for exactly **03-03** in tick 4 and did not repeat the files of the earlier ticks. The file name stays the run key, so a file that is requested twice starts one run. I also add an alert for a day with no materialization by a fixed hour, because a skipped day makes no noise.',
        fu: [['Why not reset the cursor to the beginning?', 'The sensor would request every file again. It repeats days, and it does not fix the design.'], ['How do you test a sensor?', 'Evaluate its ticks by hand with a made-up inbox, as the recording did: new files, no file, a file out of order, and a file that comes twice.']],
        trap: 'Saying that the file was lost. The file was there. The sensor could not see it.',
        real: 'Tell about a job that skipped work without an error, and how you found out.'
      }),

      B.recap({
        id: 'm2-recap', n: 2, badge: 'Time Keeper', color: '#B45309',
        pts: [
          'A **partition** is one slice of an asset. The daily definition made **' + PT.of + '** partitions, and `context.partition_key` tells a run which day it is for.',
          'The **schedule** asked for the partition of the day that had just ended: the tick of 02:00 on March 2 asked for **' + SCH.rows[0][1] + '**.',
          'A **backfill** is one run for each partition. With the API down on one day it left **' + PT.after_backfill + ' of ' + PT.of + '** partitions, and one repair run finished the set: **' + PT.runs + '** runs in total.',
          'A **sensor** keeps a cursor. The cursor that held the highest name lost the late file in tick 4. The cursor that held the list of names asked for it.',
          'Each run makes **3** attempts with a retry policy of 2 retries. In the lab, 3 failed calls in a row needed 1 repair, and 8 needed 2.'
        ],
        lines: [
          'I can say what a partition is, and read which partition a tick asks for.',
          'I can repair a failed day of a backfill by running only that partition.',
          'I can explain why a sensor cursor skips a late file, and what to store instead.'
        ]
      })
    ]
  });
})();
