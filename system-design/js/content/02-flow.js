/* Mission 2: batch, stream or both. The queue that falls behind comes from backlog.py (one made-up day at the size of Brewline today, second by second).
   The windows, the watermark and the late events come from windows.py (the 30-day sample, five minute windows, checked against a SQL query).
   What a batch job, a stream job, Kafka, Flink or Spark do in general is from documentation and did not run. */
(function () {
  var B = LAB.b, G = LAB.get;
  var C = G.counts, X = G.text, n = G.n, one = G.one;
  var BK = C('backlog'), WN = C('windows'), TR = C('traffic'), EV = C('events');
  var T1 = G.row('ladder', 'today'), T3 = G.row('ladder', 'year 3');
  var MIN = G.row('traffic.today', 'minute'), SEC = G.row('traffic.today', 'second'), HR = G.row('traffic.today', 'hour');
  var LATE = G.table('traffic.late').rows, L5 = LATE[0], L60 = LATE[1], L3600 = LATE[2];
  var CT = G.table('backlog.consumers');
  function cons(i) { var r = CT.rows[i], o = {}; CT.cols.forEach(function (c, k) { o[c] = r[k]; }); return o; }
  var C0 = cons(0), C1 = cons(1), C2 = cons(2), C3 = cons(3), C4 = cons(4), C5 = cons(5);
  function strat(b, a) { return G.row('windows.strategies', 'bound ' + b + ' s, allowed ' + a + ' s'); }
  var S0 = strat(0, 0), S10 = strat(10, 0), S60 = strat(60, 0), S300 = strat(300, 0), S3600 = strat(3600, 0), S21600 = strat(21600, 0), A1 = strat(10, 3600), A2 = strat(10, 21600);
  var WPY = WN.processing, WIN = WN.windows, PERWIN = Math.round(WN.events / WN.windows);
  var WPY_ = G.file('windows.py');
  var BKRUN = X('backlog.run'), WRUN = X('windows.run');
  function secOf(t) { var m = /^(\d\d):(\d\d):(\d\d)/.exec(t); return +m[1] * 3600 + +m[2] * 60 + +m[3]; }
  function clock(s) { s = Math.round(s); return ('0' + Math.floor(s / 3600) % 24).slice(-2) + ':' + ('0' + Math.floor(s / 60) % 60).slice(-2) + ':' + ('0' + s % 60).slice(-2); }
  var OLD1 = clock(secOf(C1.at) - C1.longest_wait_s);
  var OVER3 = Math.round(C2.seconds_over_a_minute / 864) / 100;
  var STRAT_ROWS = G.table('windows.strategies').rows.map(function (r) {
    var m = /bound (\d+) s, allowed (\d+) s/.exec(r[0]);
    return [m[1] === '0' ? 'nothing' : G.dur(+m[1]), m[2] === '0' ? 'none' : G.dur(+m[2]), n(r[1]) + ' (' + one(r[2]) + '%)', n(r[4]) + ' (' + one(r[5]) + '%)', G.dur(r[6]), n(r[3])];
  });

  LAB.addChapter({
    id: 'm2', n: 2, title: 'Batch, stream or both', short: 'Stream', blurb: 'Freshness, a consumer that falls behind, and events that arrive late', minutes: 65,
    focus: ['stg'],
    goals: [
      'Choose **batch, stream or both** from the freshness target, and say what each one costs.',
      'Read a **queue that falls behind**, and size a consumer for the peak.',
      'Count events in **windows by event time**, and say what a **watermark** drops.',
      'Decide how long to wait for **late events**, and what a **correction** means for the reader.'
    ],
    say: 'You know how many events arrive and how fast. Now you choose how to process them. I will show a consumer that falls behind, and then a window that loses events. Both are numbers that you can say aloud in an interview.',
    scenes: [
      B.flow({
        id: 'm2-flow', t: 1, src: 'docs', title: 'One queue, two readers', g: 'map', legend: true,
        steps: [
          { say: 'Events land on a queue. Two readers can use it, and they answer different questions. One reader is fast and early. The other is slow and complete. Press Next.', focus: ['que', 'str', 'das', 'lak', 'bat', 'whs'], cap: 'The same events, two speeds.' },
          { say: 'Step 1. A **stream job** reads each event as it arrives and updates the dashboard within seconds. The number is fresh. It can be wrong for a while, because events arrive late (later in this mission).', on: ['e3', 'e4'], focus: ['que', 'str', 'das'], tags: ['tg_split', 'tg_late'], cap: 'Fresh first, right later.' },
          { say: 'Step 2. The same queue also writes every event to the **lake**, as files. The files are the record that you keep, and the place from which you can start again.', on: ['e7'], focus: ['que', 'lak'], cap: 'The queue forgets after a few days. The lake does not.' },
          { say: 'Step 3. A **batch job** reads the lake once an hour or once a day and builds the warehouse tables. The result is complete, and it is as old as the last run. You can run it again when you find a mistake.', on: ['e8', 'e9'], focus: ['lak', 'bat', 'whs'], cap: 'Slow, and easy to repeat.' },
          { say: 'Step 4. The warehouse feeds the dashboards too. A design that does both gives two numbers for one thing, an early one and a right one. They must come from **one definition**, and a check must show that they agree.', on: ['e10'], focus: ['whs', 'das', 'str'], tags: ['tg_once'], cap: 'Two speeds, one definition.' }
        ]
      }),

      B.cmp({
        id: 'm2-cmp-bs', t: 1, src: 'docs', title: 'Batch, micro-batch and stream',
        say: 'Three ways to run the same logic. Press Next to read what each one costs and what it gives you.',
        cols: ['', 'Batch', 'Micro-batch', 'Stream'],
        hl: 3,
        rows: [
          ['Freshness', 'Hours to a day', 'A minute to a few minutes', 'Seconds'],
          ['Cost', 'The lowest: it runs, then stops', 'In the middle: it runs often, for a short time', 'The highest: it runs all day and must be sized for the peak'],
          ['Late events', 'The next run takes them', 'The next small batch takes them', 'Needs a watermark, a rule, and corrections'],
          ['After a mistake', 'Run it again', 'Run the batches again', 'Replay from the queue, and keep the state right'],
          ['After a crash', 'Run the job again', 'Run the batch again', 'Restart from the last committed offset (mission 4)'],
          ['Typical tools (not run here)', 'SQL in a warehouse, dbt, Spark', 'Spark structured streaming in micro-batch mode, a warehouse task every few minutes', 'Flink, Kafka Streams, Spark continuous mode']
        ],
        steps: [
          { upto: 3, say: 'The first three rows are about **what you pay for what you get**. A stream job is the fastest and the most expensive, and it meets late events at once. A batch job waits for the day to end, so it meets far fewer.' },
          { upto: 5, say: 'After a mistake or a crash, a batch job is the easiest to repair: run it again. A stream job has a running state, so a repair means a replay from the queue, and a replay needs a queue that still holds the events (mission 4).' },
          { upto: 6, say: 'The tools in the last row are from documentation, and I did not run them. The choice between the columns matters more than the choice of a tool.' }
        ]
      }),

      B.quiz({
        id: 'm2-q-fresh', t: 1,
        q: 'Finance reads yesterday\'s revenue at 09:00 every day, and it must be right to the cent. Which design fits best?',
        opts: [
          { t: 'A batch job at 06:00 on the finished day, which you can run again', fb: '' },
          { t: 'A stream job that updates the revenue every second', fb: 'Nobody reads the number before 09:00, so the freshness costs money for nothing. A stream total also meets late events and duplicates all day, and finance wants it right to the cent.' },
          { t: 'A stream job with a window of one minute', fb: 'It answers a question that nobody asks. A stream job gives an early number that is corrected later (see the windows lab). Finance wants the final number.' },
          { t: 'A stream job and a batch job, compared every hour', fb: 'That design fits a reader who needs an early number and a right one. Here one reader needs the right number once a day, and the second pipeline is a cost with no reader.' }
        ],
        ok: 0,
        why: 'Pick the simplest design that meets the target. A reader at 09:00 who needs the right number is the case for a batch job: it runs on a finished day, it can run again after a mistake, and it costs the least. Add a stream job only when somebody acts on a number within minutes, as the store tablet does in the next decision.'
      }),

      B.decide({
        id: 'm2-dec-bs', t: 2, src: 'docs', title: 'Decision: three readers, one set of events',
        scenario: 'The store tablet needs the number of orders in the last five minutes, fresh within a minute. Finance needs yesterday\'s revenue by 07:00, right to the cent. Data science needs two years of events to train a model. You have two engineers. What do you build?',
        opts: [
          { t: 'One queue and two readers: a small stream job for the counts on the tablet, and a nightly batch job from the lake for finance and data science', d: 'Each reader gets the speed that it needs, and the expensive part is small: only the counts for the tablet run all day.', lose: 'The tablet number and the finance number come from two jobs. You need one definition of an order and a nightly check that they agree.' },
          { t: 'A stream job for everything, including the revenue', d: 'One code path, one result, and everything is fresh.', lose: 'Finance must wait for all late events and fix duplicates, and a stream job has no simple way to rerun a day. You pay for always-on compute to serve a reader who looks once a day.' },
          { t: 'A nightly batch job for everything, and ask the stores to wait', d: 'The cheapest and the simplest to run.', lose: 'A tablet that shows yesterday cannot tell a manager that the queue at the till is growing now. The first reader fails its target.' },
          { t: 'Three pipelines, one for each reader', d: 'Every reader gets exactly what it needs and nobody depends on anybody.', lose: 'Three copies of the logic drift apart, and two engineers cannot keep three pipelines right. The numbers will differ, and nobody will know which is correct.' }
        ],
        pick: 0,
        why: 'The deciding facts are the **freshness target** of each reader and the **team size**. Only the tablet needs seconds, so only its counts run as a stream. Finance and data science need the complete record, and the lake and a batch job give it at the lowest cost. The danger of two paths is two definitions, so the order, the revenue and the time zone are defined once and tested in both.',
        when: 'If every reader can live with five minutes, one micro-batch job from the lake is simpler than a stream job and a nightly job. If all three need seconds, you have a stream design, and you pay for it.'
      }),

      B.widget({ id: 'm2-lab-chain', kind: 'chainlab', t: 1, src: 'rec', title: 'Lab: a consumer that falls behind' }),

      B.term({
        id: 'm2-term-backlog', t: 2, src: 'rec', title: 'Six consumer speeds on one day',
        say: 'I ran `backlog.py`. It replays one day of Brewline events, second by second, against six consumers that handle a fixed number of events a second. Press Next to read the lines.',
        lines: function () { return G.plain(G.grep(BKRUN, /^(python|events:|arrivals:|columns:|consumer:|done)/)); },
        after: 'The columns are: speed, most events waiting, the longest wait in seconds, the time of that wait, the seconds of the day with a wait over a minute, and the time from which the queue stays empty. The speeds are the average (**' + C0.per_second + '**), twice and three times the average (**' + C1.per_second + '** and **' + C2.per_second + '**), the busiest minute (**' + C3.per_second + '**), a quarter more (**' + C4.per_second + '**) and the busiest second (**' + C5.per_second + '**). Going from the average to **' + C1.per_second + '** shortens the longest wait from **' + G.dur(C0.longest_wait_s) + '** to **' + G.dur(C1.longest_wait_s) + '**, and it is still bad. Only at the busiest minute, **' + C3.per_second + '**, does the wait fall to **' + G.dur(C3.longest_wait_s) + '**.',
        afterKind: 'tip',
        doneSay: 'A consumer needs spare speed to work off a backlog.'
      }),

      B.incident({
        id: 'm2-inc-behind', t: 1, src: 'rec', title: 'Incident: the tablet shows orders from ' + OLD1.slice(0, 5), time: C1.at.slice(0, 5),
        alert: '**A store manager says that the tablet shows the orders of ' + OLD1.slice(0, 5) + ', and it is ' + C1.at.slice(0, 5) + '.** The stream job is running and no error is in the log. The consumer handles ' + C1.per_second + ' events a second, twice the daily average. This case is built from the recorded consumer of that speed.',
        clues: ['No job failed, and the log is empty of errors', 'The consumer reads from a queue and keeps up with **' + C1.per_second + '** events a second', 'In the busiest minute about **' + n(Math.round(MIN.per_second)) + '** events a second arrive', 'The oldest unread event is **' + G.dur(C1.longest_wait_s) + '** old'],
        opts: [
          { t: 'Read the lag of the consumer (the age of the oldest unread event), compare the arrival rate with the speed of the consumer, and add consumers until the queue is empty. Then alert on lag as well as on errors', fb: '' },
          { t: 'Restart the stream job', fb: 'A restart does not make the consumer faster. The job stops reading for the time that it takes to start, and the queue grows in that time.' },
          { t: 'Delete the oldest events from the queue so that the dashboard catches up', fb: 'Those events are real orders. The tablet would be fresh and wrong, and the morning could not be rebuilt from the queue.' },
          { t: 'Wait: it catches up when the morning rush ends', fb: 'It does, but late. In the recording this consumer empties the queue only at **' + C1.empty_from + '**, and the longest wait of the day is **' + G.dur(C1.longest_wait_s) + '**. The store works the whole day on old numbers.' }
        ],
        best: 0,
        why: 'The recording has this case. A consumer at **' + C1.per_second + '** a second is twice as fast as the average and still **' + G.dur(C1.longest_wait_s) + '** behind at ' + C1.at.slice(0, 5) + ', with **' + n(C1.most_waiting) + '** events waiting at the worst moment. For **' + G.dur(C1.seconds_over_a_minute) + '** of the day an event waited more than a minute. A consumer at **' + C3.per_second + '** a second, the rate of the busiest minute, never has more than **' + n(C3.most_waiting) + '** events waiting.',
        checks: [
          ['Read the lag', 'The oldest unread event is ' + G.dur(C1.longest_wait_s) + ' old at ' + C1.at.slice(0, 5) + '. An error alert never fires, because nothing failed.'],
          ['Compare the speeds', 'About ' + n(Math.round(MIN.per_second)) + ' events a second arrive in the busiest minute and the consumer handles ' + C1.per_second + '. The queue grows by the difference for as long as the rush lasts.'],
          ['Check the partitions', 'A queue is split in partitions, and at most one consumer of a group reads each one (documentation). With too few partitions, more consumers do not help.'],
          ['Add consumers and watch the lag', 'The lag falls only when the consumers handle more events a second than arrive. In the recording, a consumer at ' + C3.per_second + ' a second never has more than ' + n(C3.most_waiting) + ' events waiting.']
        ],
        tell: 'The tablet was ' + G.dur(C1.longest_wait_s) + ' behind at ' + C1.at.slice(0, 5) + ' and no job had failed. The consumer handled ' + C1.per_second + ' events a second, and the morning brought more than that for a long time, so the queue grew to ' + n(C1.most_waiting) + ' events. I read the lag, compared the arrival rate with the speed of the consumer, checked that the queue had enough partitions, and added consumers until the lag fell to seconds. Then I added an alert on lag against the freshness target.',
        prevent: ['An alert on **lag**, the age of the oldest unread event, against the freshness target', 'Consumers sized for the **busiest minute**, or a delay that the owner has signed', 'Enough **partitions** to add consumers without a re-layout']
      }),

      B.quiz({
        id: 'm2-q-capacity', t: 2,
        q: 'The freshness target is: **no event waits more than a minute for 99% of the day**. Which consumer meets it on the recorded day?',
        opts: [
          { t: C3.per_second + ' events a second, the rate of the busiest minute: an event waits at most **' + G.dur(C3.longest_wait_s) + '**', fb: '' },
          { t: C2.per_second + ' events a second, three times the average: **' + G.dur(C2.seconds_over_a_minute) + '** of the day, **' + one(OVER3) + '%**, has a wait over a minute', fb: 'It misses the target. 99% of the day is all but **14 min 24 s**, and this consumer is over a minute for **' + G.dur(C2.seconds_over_a_minute) + '**.' },
          { t: C1.per_second + ' events a second, twice the average: **' + G.dur(C1.seconds_over_a_minute) + '** of the day with a wait over a minute', fb: 'It is further from the target than the previous one. The longest wait is **' + G.dur(C1.longest_wait_s) + '**.' },
          { t: C0.per_second + ' events a second, the average: it is empty at ' + C0.empty_from, fb: 'It never meets the target, and the queue is not empty before the next morning.' }
        ],
        ok: 0,
        why: 'The recording runs six speeds on the same day. Only the two fastest keep the wait under a minute all day. The consumer at **' + C3.per_second + '** a second has **' + n(C3.most_waiting) + '** events waiting at worst. The consumer at **' + C5.per_second + '** a second (the busiest second) has none, and it is idle most of the time, so it costs more for no extra benefit under this target. A target in numbers lets you pick the speed that you need and no more.'
      }),

      B.widget({ id: 'm2-lab-window', kind: 'windowlab', t: 1, src: 'rec', title: 'Lab: windows, a watermark and late events' }),

      B.term({
        id: 'm2-term-windows', t: 2, src: 'rec', title: 'Counting by five minutes: nine settings',
        say: 'I ran `windows.py`. It counts the **' + n(WN.events) + '** events of the 30-day sample in **' + n(WIN) + '** windows of five minutes, in the order the events arrived, with nine settings of the watermark. Press Next to read the lines.',
        lines: function () { return G.plain(WRUN); },
        after: 'The first line gives the truth: a SQL query over the time on the phone. The `processing` line counts by the time of arrival: **' + n(WPY.moved) + '** events (**' + one(WPY.moved_share) + '%**) land in another window, and **' + n(WPY.wrong_windows) + '** of **' + n(WIN) + '** windows (**' + one(WPY.wrong_share) + '%**) hold a wrong count. The nine `strategy` lines count by event time. The columns are events dropped, their share, corrections sent, windows with a wrong count, their share, and the median, 95th and longest wait for a first result. The four `check` lines say that a second reader, a SQL query, gets the same counts: 0 differences.',
        afterKind: 'tip',
        doneSay: 'Two readers that agree are worth more than one.'
      }),

      B.cmp({
        id: 'm2-cmp-windows', t: 2, src: 'rec', title: 'How long to wait, and what it costs',
        say: 'The nine settings of `windows.py` in one table. The first two columns are what you set: how long the watermark waits, and how late an event may be after the window closed. The rest is what you get. Press Next to read it in parts.',
        cols: ['Waits', 'Lateness', 'Dropped', 'Wrong windows', 'Median wait', 'Corrections'],
        hl: 3,
        rows: STRAT_ROWS,
        steps: [
          { upto: 1, say: 'The window closes at its end and a late event is dropped: **' + n(S0.dropped) + '** events (**' + one(S0.share) + '%**) are lost, and **' + one(S0.wrong_share) + '%** of the windows hold a wrong count. The first result comes after a median of **' + G.dur(S0.median_wait) + '**.' },
          { upto: 4, say: 'Waiting 10 seconds, a minute or five minutes helps very little: **' + one(S10.share) + '%**, **' + one(S60.share) + '%** and **' + one(S300.share) + '%** are dropped. Most late events are late by much more than a few minutes, and the wait only delays every result.' },
          { upto: 6, say: 'Waiting an hour drops **' + one(S3600.share) + '%** and a first result comes **' + G.dur(S3600.median_wait) + '** after the window ends. Waiting six hours drops nothing, and the first result is **' + G.dur(S21600.median_wait) + '** late. That is a batch job with extra steps.' },
          { upto: 9, say: 'The third way is **allowed lateness**. Send the first result after 10 seconds (median **' + G.dur(A1.median_wait) + '**), keep the window open for an hour, and send a **correction** for each late event: **' + n(A1.corrections) + '** corrections and **' + n(A1.dropped) + '** events dropped. With six hours: **' + n(A2.corrections) + '** corrections, **' + n(A2.dropped) + '** dropped, and every window ends exact.' }
        ]
      }),

      B.bug({
        id: 'm2-bug-window', t: 1, q: 'This query counts events in windows of five minutes for the dashboard. Click the line that gives wrong counts when events arrive late.',
        file: 'windows.sql', lang: 'sql',
        code: 'SELECT time_bucket(INTERVAL 5 MINUTE, received_at) AS window_start,\n       count(*) AS events\nFROM events\nGROUP BY 1\nORDER BY 1;\n',
        bad: [1],
        hint: 'Which time says when the customer did it, and which time says when the collector got it?',
        why: '`received_at` is the **processing time**: when the event reached the collector. A late event is counted in the window of its arrival, not the window in which it happened. In the recording, **' + n(WPY.moved) + '** events (**' + one(WPY.moved_share) + '%**) land in another window, and **' + n(WPY.wrong_windows) + '** of **' + n(WIN) + '** windows (**' + one(WPY.wrong_share) + '%**) hold a wrong count. Use `ts`, the **event time**. In a stream job that also needs a watermark, because the job cannot wait for ever.',
        fix: 'SELECT time_bucket(INTERVAL 5 MINUTE, ts) AS window_start,\n       count(*) AS events\nFROM events\nGROUP BY 1\nORDER BY 1;\n',
        cheer: 'Count by when it happened, not by when you heard about it.'
      }),

      B.quiz({
        id: 'm2-q-late', t: 2,
        q: 'A dashboard counts by event time with a watermark that waits **10 seconds**. **' + one(S10.share) + '%** of the events are dropped as too late. The owner says: "so the numbers are about 3% low". What is the most accurate answer?',
        opts: [
          { t: 'Overall yes. But **' + n(S10.wrong_windows) + '** of **' + n(WIN) + '** windows (**' + one(S10.wrong_share) + '%**) are off by at least one event, because a window holds about **' + PERWIN + '** events and a few dropped events make most windows differ from the truth', fb: '' },
          { t: 'Only 3% of the windows are wrong', fb: 'The share of dropped events is **' + one(S10.share) + '%**. The share of windows with a wrong count is **' + one(S10.wrong_share) + '%**, because one dropped event makes its whole window wrong by one.' },
          { t: 'None of the windows is wrong, because a watermark is exact', fb: 'A watermark is a rule for when to stop waiting. It drops whatever comes after it.' },
          { t: 'All the windows are wrong', fb: 'In the recording **' + n(WIN - S10.wrong_windows) + '** windows (**' + one(100 - S10.wrong_share) + '%**) hold exactly the right count. Late events touch many windows, not all of them.' }
        ],
        ok: 0,
        why: 'Two numbers answer two questions. The **events** that are lost are **' + one(S10.share) + '%**, and the **windows** that are not exact are **' + one(S10.wrong_share) + '%**. The size of the error in each window is small, and a dashboard that must be exact to the event is never exact. State how wrong in a number the owner can accept, such as "within 4% of the true count", then choose the wait.'
      }),

      B.decide({
        id: 'm2-dec-late', t: 2, src: 'rec', title: 'Decision: how long do you wait for late events?',
        scenario: 'The store tablet shows orders per store for the last five minutes. About **' + one(L60[2]) + '%** of the events arrive more than a minute after they happened, and **' + one(L3600[2]) + '%** more than an hour. The owner wants the number fast, and accepts a small error. What do you set?',
        opts: [
          { t: 'Send the first result after 10 seconds, keep each window open for an hour, and send a correction for each late event', d: 'The first result comes after a median of **' + G.dur(A1.median_wait) + '**, only **' + one(A1.share) + '%** of events are dropped, and the count of a window becomes right as late events arrive. You send **' + n(A1.corrections) + '** corrections.', lose: 'The tablet number can change after it was shown, and the store that serves it must update a row, not append one.' },
          { t: 'Wait one hour before a window sends its result', d: 'Only **' + one(S3600.share) + '%** of the events are dropped, and no result ever changes.', lose: 'The first result comes about **' + G.dur(S3600.median_wait) + '** after the window ends. A tablet that shows the last five minutes shows nothing for an hour.' },
          { t: 'Wait 0 seconds and drop what is late', d: 'The first result comes after a median of **' + G.dur(S0.median_wait) + '**, and nothing ever changes.', lose: '**' + one(S0.share) + '%** of the events are dropped, and **' + one(S0.wrong_share) + '%** of the windows are off by at least one event.' },
          { t: 'Wait six hours and drop nothing', d: 'Every window is exact: **' + S21600.dropped + '** dropped and **' + S21600.wrong_windows + '** wrong.', lose: 'The first result comes **' + G.dur(S21600.median_wait) + '** after the window ends. It is a batch job in disguise.' }
        ],
        pick: 0,
        why: 'Fast and exact are two different promises, and the third knob, **allowed lateness**, gives you both by letting a number change. The reader pays for it: a number that is shown and then updated. The recording shows the price of each setting. The wait alone cannot fix the late events, because most are late by far more than a minute.',
        when: 'For an alert that pages someone, use a short wait and no corrections, and say that the alert may miss a few late events. For a monthly report, wait for everything: use the batch job.'
      }),

      B.code({
        id: 'm2-code-windows', t: 3, src: 'rec', title: 'windows.py: the rules in one function', file: 'windows.py', lang: 'python', code: WPY_,
        steps: [
          { say: 'This is the program that counted the windows. The first lines say what it compares: a SQL query over the event time as the truth, and strategies that see the events in the order they arrived. Press Next.', lines: G.span(WPY_, /^"""Counting events per/, /^"""$/) },
          { say: 'One function holds all the rules. It takes the events in arrival order, with the time on the phone and the time of arrival, in whole seconds.', lines: G.span(WPY_, /^def run_windows/, /is a correction\.""\"$/) },
          { say: 'Before each event the **watermark** is the newest event time seen so far, minus the bound. The window of an event starts at its time rounded down to a multiple of the size.', lines: G.span(WPY_, /^        wm = None if newest/, /start = t - t % size/) },
          { say: 'The drop rule: an event is dropped when the watermark has passed the end of its window by more than the allowed lateness.', lines: G.span(WPY_, /if wm is not None and start \+ size \+ allowed <= wm:/, /dropped \+= 1/) },
          { say: 'Otherwise the event is counted. If the window has already sent its first result, which is true when the watermark has reached its end, this event is a **correction**.', lines: G.span(WPY_, /^        else:$/, /corrections \+= 1/) },
          { say: 'The watermark moves only forward. When a new event raises the newest time, every window whose end the watermark has just passed sends its first result, and the job records when.', lines: G.span(WPY_, /if newest is None or t > newest:/, /nxt \+= size/) },
          { say: 'A second reader says the same rules in SQL with a running maximum. The four `check` lines of the terminal compare the two, and they differ in no window.', lines: G.span(WPY_, /^def sql_counts/, /return dict\(rows\)/) }
        ],
        note: 'The windowing lab of this mission runs the same rules in the browser, on sixteen events that fit on one screen.'
      }),

      B.cmp({
        id: 'm2-cmp-lambda', t: 3, src: 'docs', title: 'Lambda, Kappa, or two readers of one log',
        say: 'Interviewers ask for these names. Press Next to read what each one means, and what it costs.',
        cols: ['Design', 'How it works', 'What you pay'],
        hl: 2,
        rows: [
          ['Lambda', 'A batch layer rebuilds exact results from all data, a speed layer gives early results, and a merge shows both', 'Two code paths for one number. They must be kept in step, and the merge is its own source of bugs'],
          ['Kappa', 'One stream job, and the log is the record. To fix a result or change the logic, you replay the log through a new version', 'The log must keep enough history, and a replay needs the same capacity as a day of work'],
          ['Warehouse first', 'Land events in files or tables, and run SQL on a schedule of a few minutes. One definition, written in SQL', 'Freshness stops at the schedule, and the busiest minute is a cost that is paid by the warehouse']
        ],
        steps: [
          { upto: 1, say: 'Lambda was the answer when a stream job could not be exact. The cost is two programs that must agree, and the second one is the one people forget.' },
          { upto: 2, say: 'Kappa removes the second program. It works when the log keeps enough history and the stream job can be exact. A late event still needs a rule, as the windows lab showed.' },
          { upto: 3, say: 'Most teams that need minutes, not seconds, end up here, with one definition in SQL. Say it as a choice, not as a fashion: you choose by the freshness target and by how many engineers keep it running.' }
        ]
      }),

      B.order({
        id: 'm2-ord', t: 1, q: 'Put the steps of choosing between batch and stream in order.',
        items: ['Get the freshness target and write it as a number', 'Check the arrival rate at the peak, not the average', 'Check how many events arrive late, and how late', 'Pick the simplest design that meets the target', 'Price it, and agree the price with the owner', 'Say what the design gives up, and what you would change if the target tightens'],
        why: 'The target comes first, because it is the only thing that can rule a design out. The rate and the late events tell you what the chosen design costs and where it breaks. A senior engineer ends with the price and with what the design gives up. That is the part that the interviewer remembers.'
      }),

      B.qa({
        id: 'qa-batch-stream', t: 1, tag: 'Batch or stream', secs: 90,
        q: 'When do you choose a batch job, and when a stream job?',
        pts: ['Start from the freshness target', 'Batch when the reader can wait, and for exact totals', 'Stream when someone acts within minutes', 'Both, with one definition, when readers differ'],
        short: 'I start from the freshness target. If the reader looks once a day, like finance at 09:00, I use a **batch** job on the finished day: it is the cheapest, it can be run again after a mistake, and late events are no problem. If someone acts within minutes, like a store manager who sees the queue at the till grow, I use a **stream** job, and I accept what comes with it: it runs all day and must be sized for the peak (on my day, **' + one(MIN.per_second) + '** events a second against **' + one(T1.avg_per_s) + '** on average), and it meets late events (**' + one(L60[2]) + '%** arrive more than a minute late). When readers differ, I use both: one queue, a small stream job for the fast number, and a batch job from the lake for the right one, with **one definition** of each number and a nightly check that they agree.',
        fu: [['What is micro-batch?', 'A batch job that runs every minute or few minutes. It is simpler than a stream job, and its freshness stops at the schedule. Many teams that say "real time" need it.'], ['What if the target tightens from five minutes to ten seconds?', 'Then a micro-batch is no longer enough, and I move that one number to a stream job. I keep the rest in batch, and I say what it costs.']],
        trap: 'Choosing a stream job because it sounds modern, with no target that needs it.',
        real: 'Describe a pipeline that you moved from batch to stream, or back, and why.'
      }),

      B.qa({
        id: 'qa-lag', t: 1, tag: 'Batch or stream', secs: 75,
        q: 'The dashboard is 90 minutes behind and no job has failed. What do you do?',
        pts: ['Read the consumer lag, the age of the oldest unread event', 'Compare arrival rate and consumer speed', 'Check the partitions, then add consumers', 'Alert on lag as well as on errors'],
        short: 'I read the **lag**: the age of the oldest event that the consumer has not read. Then I compare the arrival rate with the speed of the consumer. On my recorded day a consumer at **' + C1.per_second + '** events a second, twice the average, was **' + G.dur(C1.longest_wait_s) + '** behind at ' + C1.at.slice(0, 5) + ', because the morning brought up to **' + n(Math.round(MIN.per_second)) + '** a second, and the queue was empty only at **' + C1.empty_from + '**. I check that the queue has enough partitions, because at most one consumer of a group reads a partition (documentation), and I add consumers until the lag is seconds. A consumer at **' + C3.per_second + '** a second never had more than **' + n(C3.most_waiting) + '** events waiting. Afterwards I add an alert on lag against the freshness target, because an alert on errors never fires when nothing fails.',
        fu: [['Why not delete the old events?', 'They are real orders. The dashboard would look fresh and be wrong, and the lake would be missing them if the lake reads from the same queue.'], ['What if adding consumers does not help?', 'Then the partitions are too few, or one key is so busy that one partition holds most of the work (mission 3). I look at the lag of each partition.']],
        trap: 'Restarting the job and hoping.',
        real: 'Describe a lag that you found, and what caused it.'
      }),

      B.qa({
        id: 'qa-late', t: 2, tag: 'Late events', secs: 90,
        q: 'How do you handle late events in a stream job?',
        pts: ['Count by event time, not arrival time', 'A watermark says when to stop waiting', 'Allowed lateness and corrections for the rest', 'The reader and the sink must accept updates'],
        short: 'First I count by **event time**, the time on the phone. Counting by arrival time put **' + n(WPY.moved) + '** events (**' + one(WPY.moved_share) + '%**) in the wrong window in my recording, and **' + one(WPY.wrong_share) + '%** of the windows held a wrong count. Then I set a **watermark**: the newest event time seen minus a bound. A window closes when the watermark passes its end, and a later event is dropped. Waiting a minute dropped **' + one(S60.share) + '%** and waiting an hour **' + one(S3600.share) + '**, but the first result then came **' + G.dur(S3600.median_wait) + '** after the window. So I send the first result early and set an **allowed lateness**: with 10 seconds and an hour, **' + n(A1.corrections) + '** corrections went out and only **' + one(A1.share) + '%** of events were dropped. The price is that a number can change after it is shown, so the reader and the sink must accept updates.',
        fu: [['What do you do with the events that are still dropped?', 'I write them to a side output, count them, and let the batch job from the lake correct the totals the next day. The count of dropped events is itself a metric.'], ['Why a bound and an allowed lateness?', 'The bound sets when the first result goes out. The allowed lateness sets how long the number may still change. Two clocks, two prices.']],
        trap: 'Saying that a watermark makes the counts exact.',
        real: 'Describe a dashboard that changed after it was shown, and how you explained it.'
      }),

      B.qa({
        id: 'qa-window', t: 2, tag: 'Late events', secs: 75,
        q: 'Explain event time, processing time and a watermark.',
        pts: ['Event time: when it happened', 'Processing time: when we saw it', 'A watermark estimates how far event time has got', 'It trades waiting for lost events'],
        short: '**Event time** is when the customer did it, the `ts` from the phone. **Processing time** is when my system saw it, `received_at`. They differ for most events by a second or two, and for a few by hours: in my data **' + one(L5[2]) + '%** of the events arrive more than 5 seconds late, **' + one(L60[2]) + '%** more than a minute and **' + one(L3600[2]) + '%** more than an hour. A **watermark** is my estimate of how far event time has got: the newest event time seen minus a bound. When it passes the end of a window, I send that window and stop waiting for it. A bigger bound drops fewer events and answers later: **' + one(S10.share) + '%** dropped with 10 seconds, **' + one(S3600.share) + '%** with an hour. A watermark is a guess about the future, and I say so.',
        fu: [['Can the watermark go backwards?', 'No. It is the newest time seen minus a constant, so it only moves forward. An older event never lowers it.'], ['What if one source is silent?', 'A silent source holds the watermark back if the job waits for every source, and a busy source moves it on if the job does not. Mention idle timeouts as the usual fix (documentation).']],
        trap: 'Using the processing time because it is the one that the platform gives you for free.',
        real: 'Describe a number that was wrong because of the wrong clock.'
      }),

      B.recap({
        id: 'm2-recap', n: 2, badge: 'Pipeline Chooser', color: '#7C2D12',
        pts: [
          'The **freshness target** chooses between batch, micro-batch and stream. Pick the simplest design that meets it, and say what it costs.',
          'A consumer as fast as the average (**' + C0.per_second + '** a second) had **' + n(C0.most_waiting) + '** events waiting and an empty queue only at ' + C0.empty_from + '. One as fast as the busiest minute (**' + C3.per_second + '**) never had more than **' + n(C3.most_waiting) + '**.',
          'Counting by **arrival time** put **' + one(WPY.moved_share) + '%** of the events in the wrong window, and **' + one(WPY.wrong_share) + '%** of the windows were wrong. Count by event time.',
          'A **watermark** trades waiting for lost events: **' + one(S0.share) + '%** dropped with no wait, **' + one(S3600.share) + '%** after an hour, and a first result an hour late.',
          '**Allowed lateness** gives an early result and a right one. The price is **' + n(A1.corrections) + '** corrections that the reader and the sink must accept.'
        ],
        lines: [
          'I can choose batch, stream or both from a freshness target.',
          'I can read a queue that falls behind and size a consumer.',
          'I can explain a watermark and what it drops.'
        ]
      })
    ]
  });
})();
