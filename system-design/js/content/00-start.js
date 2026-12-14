/* Mission 0: pick a path, see the whole picture, and learn what the tags mean.
   The numbers on the screens come from js/real.js: what the programs of verify/project printed on the made-up Brewline app events.
   The layout of an answer in "How a design answer goes" is a way of working, from documentation and experience, and it did not run. */
(function () {
  var B = LAB.b, G = LAB.get;
  var M = function (k) { return G.meta(k); };
  var C = G.counts, X = G.text, n = G.n, one = G.one;
  var EV = C('events'), LA = C('ladder'), FM = C('formats'), X3 = LA.scales[1][2];
  var T1 = G.row('ladder', 'today'), T3 = G.row('ladder', 'year 3'), TG = G.row('ladder', 'global');
  var PEAK = G.row('traffic.today', 'minute'), SEC = G.row('traffic.today', 'second');
  var LATE = G.table('traffic.late').rows, MIN1 = LATE[1];
  var SZ = G.table('formats.sizes').rows, JSONL = G.row('formats.sizes', 'json lines'), PQ = G.row('formats.sizes', 'parquet, zstd');
  var BF = C('backfill'), RR = G.table('backfill.reruns').rows;
  var HEAD = X('events.head').split('\n').map(function (l) { return JSON.parse(l); });
  var LATEEV = JSON.parse(X('events.late'));
  function secs(ts) { return Date.parse(String(ts).replace(' ', 'T') + 'Z') / 1000; }
  var LATEBY = secs(LATEEV.received_at) - secs(LATEEV.ts);
  function hm(ts) { return String(ts).slice(11, 19); }

  LAB.addChapter({
    id: 'm0', n: 0, noIntro: true, title: 'Start here', short: 'Start', blurb: 'Pick your path and see the whole picture', minutes: 7,
    scenes: [
      B.welcome({ id: 'welcome' }),

      B.flow({
        id: 'm0-map', t: 1, src: 'rec', title: 'A vague request, and a pipeline that you can defend', g: 'map', legend: true,
        steps: [
          { say: 'Brewline wants to see what customers do in its app, live, and in 400 stores soon. Nobody has said how many events, how fast or how right. A design answer is a chain of choices, and this picture is the chain. Press Next.', focus: ['app', 'col', 'que', 'str', 'das', 'ord', 'cdc', 'lak', 'bat', 'whs'], cap: 'One request, six decisions.' },
          { say: 'Step 1. **Size it first.** The app sends **' + n(T1.events_per_day) + '** events a day today: **' + one(T1.avg_per_s) + '** a second on average and **' + one(T1.peak_per_s) + '** in the busiest minute. At 400 stores it is **' + X3 + '** times more. Mission 1.', on: ['e1'], focus: ['app', 'col'], tags: ['tg_size'], cap: 'Numbers before boxes.' },
          { say: 'Step 2. The collector puts every event on a **queue**: a log that keeps events for a few days, so the app and the pipeline can run at different speeds. Mission 2 shows what happens when the reader is slower than the writer.', on: ['e2'], focus: ['col', 'que'], tags: ['tg_split'], cap: 'A buffer between two speeds.' },
          { say: 'Step 3. A **stream job** reads the queue and keeps the dashboards fresh within seconds. It costs more than a nightly job, and it meets late events: **' + one(MIN1[2]) + '%** arrive more than a minute after they happened. Mission 2.', on: ['e3', 'e4'], focus: ['que', 'str', 'das'], tags: ['tg_split', 'tg_late'], cap: 'Fast, and a little wrong at first.' },
          { say: 'Step 4. The orders database changes all day. A **change feed** copies every insert, update and delete to the lake. A copy that runs twice must not count an order twice. Mission 4.', on: ['e5', 'e6'], focus: ['ord', 'cdc', 'lak'], tags: ['tg_once'], cap: 'Once, not twice.' },
          { say: 'Step 5. The queue also writes every event to the **lake** as Parquet files. One event takes **' + one(PQ.per_event) + '** bytes in Parquet with zstd and **' + one(JSONL.per_event) + '** in JSON lines. The folder layout decides how much a question reads. Mission 3.', on: ['e7'], focus: ['que', 'lak'], tags: ['tg_layout'], cap: 'The questions choose the layout.' },
          { say: 'Step 6. A **batch job** reads the lake and builds the warehouse tables. You must be able to run it twice. A plain append rerun turned **' + n(BF.day_events) + '** rows into **' + n(RR[3][3]) + '** in the recording. Mission 4.', on: ['e8', 'e9'], focus: ['lak', 'bat', 'whs'], tags: ['tg_once'], cap: 'A job that you can run again.' },
          { say: 'Step 7. The warehouse feeds the dashboards as well. Somebody has to watch all of it, protect it and pay for it. Mission 5. Mission 6 draws four full designs, and mission 7 is the interview round.', on: ['e10'], focus: ['whs', 'das'], tags: ['tg_ops'], cap: 'A design is finished when somebody can run it.' }
        ]
      }),

      B.cmp({
        id: 'm0-levels', t: 1, src: 'docs', title: 'Junior or senior: what changes',
        say: 'A design round starts with questions, and it ends with a defence. Press Next to read what is expected at each level.',
        cols: ['Area', 'A junior is expected to', 'A senior is expected to'],
        hl: 2,
        rows: [
          ['Requirements', 'Ask who reads the result and how fresh it must be.', 'Turn vague words into numbers: freshness, loss, cost, and what the business does when the answer is wrong.'],
          ['Sizing', 'Turn events a day into events a second.', 'Size for the peak and for growth, and say what breaks first.'],
          ['Batch or stream', 'Say what each one is.', 'Choose with the freshness target and the cost, and mix both with one definition of each number.'],
          ['Storage', 'Name a file format and a partition key.', 'Choose the layout from the questions, and say what it costs in files, skew and erasure.'],
          ['Correctness', 'Know that retries duplicate events.', 'Make every write safe to repeat, and prove it by crashing the job at every step.'],
          ['Operations', 'Add logging and an alert.', 'Agree a freshness target, an owner, a runbook and a bill.']
        ],
        steps: [
          { upto: 3, say: 'The first three rows are the start of every design question. A junior does them well. A senior does them with numbers, and says the numbers aloud.' },
          { upto: 6, say: 'Storage, correctness and operations are where seniors spend the second half of the hour, and where the follow-up questions get hard.' }
        ]
      }),

      B.talk({
        id: 'm0-how', t: 1, src: 'rec', title: 'How this course works',
        say: 'Five quick things before we start. Press Next for each.',
        items: [
          ['SEE, TRY, SAY', 'Every mission shows something running (**SEE**), makes you practise it (**TRY**), then asks the interview question out loud (**SAY**). Orange blocks in a diagram are data moving.', 'Watch first, practise second, say it third.'],
          ['Junior, Senior, Extra', 'A small tag on a screen tells you who it is for. No tag means everybody. **Senior** and **Extra** screens appear only on the wider paths.', 'The tag tells you whether a screen is on your path.'],
          ['Two kinds of screen', 'A **Recorded** tag means that I ran it and wrote down what it printed. A **From documentation** tag means that I read it and did not run it.', 'Recorded means run. From documentation means read.'],
          ['What ran', 'Real **DuckDB ' + M('duckdb') + '** and **fastavro ' + M('fastavro') + '** in **Python ' + M('python') + '**, on one computer. The queue, the consumer and the windows are small models in plain Python, and the counts they print are exact. Nothing is timed.', 'The setup is on the last screens of this mission.'],
          ['The data', 'Made-up app events for **' + EV.stores + '** stores: **' + n(EV.events) + '** events in **' + EV.days + '** days for sizes, layouts, windows and keys, and one day with **' + n(LA.events_today) + '** events for rates and queues. One generator wrote both, with a fixed seed, so they have the same shape.', 'Small enough to read, and nothing in it is a customer.']
        ],
        cols: 1
      }),

      B.rows({
        id: 'm0-rows-events', t: 1, src: 'rec', title: 'One app event, and what a late one looks like',
        steps: [
          {
            say: 'Each row is one thing that a customer did in the app. These are the first three events of the recording, from one session. `ts` is the time on the phone. `received_at` is when the collector got the event. Here the two are 0 to 3 seconds apart.',
            tabs: [{
              layer: 'RECORDED', name: 'Three events of one session', c: 'raw',
              cols: ['ts (phone)', 'received_at (collector)', 'event_type', 'screen', 'platform'],
              rows: HEAD.map(function (e) { return [hm(e.ts), hm(e.received_at), e.event_type, e.screen, e.platform]; }),
              chg: [], trk: -1
            }],
            notes: ['A real event has ' + EV.columns + ' columns: `' + EV.column_names.join('`, `') + '`. The table shows five of them.']
          },
          {
            say: 'The same session had a fourth event. It happened at **' + hm(LATEEV.ts) + '** and the collector got it at **' + hm(LATEEV.received_at) + '**, **' + G.dur(LATEBY) + '** later. The phone had no signal and sent it when the signal came back. Most events arrive at once, and a few arrive hours late.',
            tabs: [{
              layer: 'RECORDED', name: 'A late event of the same session', c: 'stg',
              cols: ['ts (phone)', 'received_at (collector)', 'event_type', 'screen', 'arrived late by'],
              rows: HEAD.map(function (e) { return [hm(e.ts), hm(e.received_at), e.event_type, e.screen, G.dur(secs(e.received_at) - secs(e.ts))]; }).concat([[hm(LATEEV.ts), hm(LATEEV.received_at), LATEEV.event_type, LATEEV.screen, G.dur(LATEBY)]]),
              chg: [[3, 1], [3, 4]], trk: -1
            }],
            notes: ['Across the whole recording, **' + one(LATE[0][2]) + '%** of the events arrive more than 5 seconds after they happened, **' + one(MIN1[2]) + '%** more than a minute and **' + one(LATE[2][2]) + '%** more than an hour. Mission 2 counts what a window does with them.']
          }
        ]
      }),

      B.term({
        id: 'm0-gen', t: 1, src: 'rec', title: 'The app events that I made up',
        say: 'I ran `events.py`. It writes the events of the Brewline app from fixed rules and a fixed seed, so every run gives the same file. Press Next to read the output.',
        lines: function () { return G.plain(X('events.run')); },
        after: 'There are **' + EV.event_kinds + '** kinds of event, **' + EV.skus + '** SKUs, **' + EV.stores + '** stores and **' + n(EV.users) + '** users. A few users open the app a lot: the heaviest one sends **' + n(C('skew').heaviest_events) + '** events, **' + one(C('skew').heaviest_share) + '%** of all. The day has a rhythm: **' + one(C('traffic').rhythm.busiest_share) + '%** of the events come in the hour that starts at **' + C('traffic').rhythm.busiest_hour + '**. The events of a session are random picks with no funnel, so do not read a conversion rate out of them. They exist to give the rate, the size and the shape of real app traffic.',
        afterKind: 'tip',
        doneSay: 'Numbers that you can reproduce are numbers that you can argue about.'
      }),

      B.cmp({
        id: 'm0-ran', t: 2, src: 'rec', title: 'What I ran, and what I did not',
        say: 'This is the setup behind every recorded screen. Press Next to read it.',
        cols: ['Part', 'What it was', 'Status'],
        hl: 1,
        rows: [
          ['The app events', 'A seeded generator, `events.py`, with a daily rhythm, late events and a few heavy users', 'Run'],
          ['File formats', 'DuckDB ' + M('duckdb') + ' wrote CSV, JSON lines and Parquet, and fastavro ' + M('fastavro') + ' wrote Avro. I counted the bytes', 'Run'],
          ['Folder layouts', 'DuckDB wrote folders by day, hour and five minutes, and `EXPLAIN ANALYZE` reported the files and the bytes that each question read', 'Run'],
          ['A queue and a consumer', 'A model in plain Python of a queue that fills second by second and a consumer with a fixed speed. The counts are exact', 'Run'],
          ['Delivery and reruns', 'Four consumer designs crashed at every step, writing to a real DuckDB table. Four ways to rerun a job', 'Run'],
          ['Windows and late events', 'A model of event-time windows, checked against a SQL query in DuckDB', 'Run'],
          ['Kafka, Kinesis, Pub/Sub, Flink, Spark, Beam, Airflow', 'They need servers or accounts', 'Not run'],
          ['S3, GCS, Snowflake, BigQuery, Redshift, any cloud price', 'They need accounts and money. The cost lab uses example prices and says so', 'Not run']
        ],
        steps: [
          { upto: 6, say: 'The first six rows ran. They are everything that you need to see a size, a layout, a consumer that falls behind, a crash at every step and a window that loses events.' },
          { upto: 8, say: 'The last two rows did not run. What I say about those tools comes from documentation, and the README lists what to check again on your own platform.' }
        ]
      }),

      B.talk({
        id: 'm0-method', t: 1, src: 'docs', title: 'How a design answer goes',
        say: 'In an interview you have about 45 minutes and a vague request. The same six steps work every time. Press Next for each one.',
        items: [
          ['1. Ask', 'Who reads the result, how fresh must it be, how wrong may it be, how long do you keep it, and what may it cost? Write the answers down, with numbers.', 'Questions first, boxes later.', 'think'],
          ['2. Size', 'Events a day, events a second at the **peak**, bytes a day, bytes kept. Say them aloud. A design for the average falls behind every morning.', 'Say the peak.', 'think'],
          ['3. Choose', 'Batch, stream or both, from the freshness that you were given. The simplest design that meets the target wins.', 'Pick the cheapest design that meets the target.', 'happy'],
          ['4. Store', 'A file format, a layout that fits the questions, and a store that answers them. Say what each choice costs.', 'The layout follows the questions.', 'happy'],
          ['5. Make it right', 'Late events, retries, reruns and crashes. Every write must be safe to repeat. Say how you would know that it is.', 'Prove it with a crash.', 'cheer'],
          ['6. Run it', 'A freshness target, an alert with an owner, who may read what, and what it costs a month. Then say what you would build first.', 'A design is finished when somebody can run it.', 'cheer']
        ],
        cols: 2
      })
    ]
  });
})();
