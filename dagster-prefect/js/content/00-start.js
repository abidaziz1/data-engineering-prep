/* Mission 0: pick a path, see the whole picture, and learn what the tags mean.
   The numbers on the screens come from js/real.js: what the programs of verify/project printed on the made-up Brewline orders.
   The table of words and the layout of an answer are a way of working, from documentation and experience, and they did not run. */
(function () {
  var B = LAB.b, G = LAB.get;
  var M = function (k) { return G.meta(k); };
  var C = G.counts, X = G.text, n = G.n;
  var SH = C('shop'), PL = C('plain'), RE = C('dg_retry'), CK = C('dg_checks');
  var TV = X('tool.versions').split('\n');
  var PLAIN = G.file('plain_job.py');

  G.expect(SH.stores === 4 && SH.days === 7 && SH.per_day === 30 && SH.feed_rows === 211, 'four stores, seven days, 30 orders a day, 211 rows in the feed');
  G.expect(PL.week_cents === SH.week_cents && PL.week_cents === 111775, 'the plain job and the rules of shop.py agree on the week: 111775 cents');
  G.expect(RE.append.rows === 60 && RE.replace.rows === 30 && CK.runs[1].cents === 16300 && CK.real_cents === 16000, 'a retried append left 60 rows; a repeated order made 16300 cents instead of 16000');

  LAB.addChapter({
    id: 'm0', n: 0, noIntro: true, title: 'Start here', short: 'Start', blurb: 'Pick your path and see the whole picture', minutes: 8,
    scenes: [
      B.welcome({ id: 'welcome' }),

      B.flow({
        id: 'm0-map', t: 1, src: 'docs', title: 'A script, a clock, and what an orchestrator adds', g: 'map', legend: true,
        steps: [
          { say: 'Brewline loads partner orders with three functions: fetch, clean, load. They work. What they lack is everything around them: who starts them, what happens when one fails, and how anyone finds out. An **orchestrator** adds that and leaves your functions alone. This picture is the whole course. Press Next.', focus: ['trg', 'orc', 'cod', 'sys', 'his', 'ppl'], tags: ['tg_cron'], cap: 'Your functions, plus everything around them.' },
          { say: 'Step 1. A **trigger** starts a run. In the course you meet three: a schedule that fires at 02:00, a sensor that fires when a partner file lands, and a person who presses a button to rerun a day.', on: ['e1'], focus: ['trg', 'orc'], cap: 'Clock, file or person.' },
          { say: 'Step 2. The **orchestrator** plans the run. It knows which step needs which, runs independent steps side by side, and decides what a failure means: try again, stop, or skip. A cron line cannot do any of this.', on: ['e2'], focus: ['orc', 'cod'], cap: 'The plan lives in the orchestrator.' },
          { say: 'Step 3. **Your code** does the work. It calls the partner API and writes the warehouse. The orchestrator never reads an order. It runs your function and watches what comes out.', on: ['e3'], focus: ['cod', 'sys'], cap: 'The orders never pass through the orchestrator.' },
          { say: 'Step 4. Every change of state goes into a **history**: started, failed, retrying, done. Dagster and Prefect both keep it in a SQL database, and in this course that database is a SQLite file, so the verifier can read it with plain `sqlite3`.', on: ['e4'], focus: ['orc', 'his'], tags: ['tg_state'], cap: 'The history is the product.' },
          { say: 'Step 5. **People** read that history on a screen, get an alert, and start a rerun. With a cron line the partner API can fail at 02:00 and nobody knows until noon. With an orchestrator the failed step is red at 02:01.', on: ['e5'], focus: ['his', 'ppl'], tags: ['tg_alert'], cap: 'Somebody finds out at 02:01.' }
        ]
      }),

      B.code({
        id: 'm0-plain-code', t: 1, src: 'rec', title: 'plain_job.py: the job with no orchestrator', file: 'plain_job.py', lang: 'python', code: PLAIN,
        steps: [
          { say: 'This is the whole nightly job, ' + PL.lines_of_code + ' lines. `shop` makes the orders, `core` holds the business rules, `warehouse` is a small SQLite file. None of them knows that an orchestrator exists, and they stay the same in every lesson. Press Next.', lines: G.span(PLAIN, /^import core/, /^import warehouse/) },
          { say: 'One loop over seven days. `shop.fetch` is one call to the partner API: it returns the feed for a day, and it can be told to fail.', lines: G.span(PLAIN, /^for day in shop\.DAYS/, /rows = shop\.fetch/) },
          { say: '`core.clean` drops an order with no amount and keeps the first copy of an order id that appears twice. `replace_day` deletes the day and writes it again in one transaction, so running a day twice leaves one copy.', lines: G.span(PLAIN, /kept, dropped = core\.clean/, /warehouse\.replace_day/) },
          { say: 'The last lines save the revenue of the day and print one row. A plain loop like this stops at the first exception: if day 4 fails, days 5 to 7 are never tried.', lines: G.span(PLAIN, /rev = core\.revenue/, /^print\('week/) }
        ],
        note: 'The orders are made up by fixed rules, so every run of every program writes the same numbers.'
      }),

      B.term({
        id: 'm0-plain-run', t: 1, src: 'rec', title: 'The plain job, run once',
        say: 'Press Next to run the job for the seven days of the first week of March.',
        lines: function () { return G.plain(X('plain_job')); },
        after: 'Day 3 has **31** rows in the feed and **30** after cleaning: the partner sent one order twice. Day 5 has **29**: one order has no amount. The week is **' + G.usd(PL.week_cents) + '** (the program prints it without the comma). Every later lesson works from these same seven days.',
        afterKind: 'tip',
        doneSay: 'The job works. Now watch what it does not do.'
      }),

      B.rows({
        id: 'm0-rows-orders', t: 1, src: 'rec', title: 'The orders and the planted problems',
        steps: [
          {
            say: 'Each row is one order. These are the first six orders of day 1, as `shop.py` makes them. Four stores sell, order ids carry the day and the store, and amounts are in cents.',
            tabs: [{
              layer: 'RECORDED', name: 'The first six orders of 2026-03-01', c: 'raw',
              cols: G.table('shop.head').cols,
              rows: G.table('shop.head').rows
            }],
            notes: ['A real order table has more columns. These four are enough. Every day has **' + SH.per_day + '** orders, **' + SH.week_orders + '** in the week.']
          },
          {
            say: 'Two problems are planted in the partner feed on purpose. The same order arrives twice on day 3, and one order on day 5 has no amount. Both are common in real feeds, and both come back in the missions on checks and retries.',
            tabs: [{
              layer: 'RECORDED', name: 'Two rows that the feed gets wrong', c: 'stg',
              cols: G.table('shop.planted').cols,
              rows: G.table('shop.planted').rows.map(function (r) { return [r[0], r[1], r[2], r[3] === null ? 'NULL' : r[3]]; })
            }],
            notes: ['A third problem is not a row: the partner API can answer **503** for a while. A file with a list of failures that `shop.py` reads makes that happen on demand, so a failure in this course is a failure that you can repeat.']
          }
        ]
      }),

      B.talk({
        id: 'm0-gaps', t: 1, src: 'rec', title: 'What a cron line and a script do not do',
        say: 'The script works on a good night. Five bad nights show what is missing. Press Next for each one.',
        items: [
          ['Nobody knows', 'The partner API answers 503 at 02:00 and the script dies. Cron keeps no record, the dashboard still shows yesterday, and the first person to notice is an analyst at noon.', 'No record and no alert.', 'oops'],
          ['A failed day stops the rest', 'The loop of `plain_job.py` has no way to continue. If day 4 fails, days 5 to 7 never run, and nothing says which days are done.', 'The loop has no memory of what finished.', 'think'],
          ['A rerun loads twice', 'Somebody runs the script again by hand. If the load appends, the day is in the table twice. Mission 3 records it: an append load that was retried once left **' + RE.append.rows + '** rows for a day that holds **' + SH.per_day + '** orders.', 'A rerun is only safe when the load is safe to repeat.', 'oops'],
          ['A late file is never seen', 'A partner file lands after the script looked. A script that remembers only the newest file name skips it for good. Mission 2 records that too.', 'What you remember decides what you miss.', 'think'],
          ['Green and wrong', 'A job can finish with success and still be wrong. One repeated order made day 3 total **' + n(CK.runs[1].cents) + '** cents instead of **' + n(CK.real_cents) + '**, and nothing turned red. Mission 3 shows a check that stops it.', 'Success means the code ran, not that the data is right.', 'cheer']
        ],
        cols: 1
      }),

      B.cmp({
        id: 'm0-words', t: 1, src: 'docs', title: 'The same ideas in three tools',
        say: 'Airflow, Dagster and Prefect solve the same problem with different words. This table is the translation. Press Next to read it.',
        cols: ['Idea', 'Airflow', 'Dagster', 'Prefect'],
        hl: 2,
        rows: [
          ['What you write', 'A DAG file that lists tasks', 'Assets: functions that each make one table or file', 'Flows and tasks: Python functions with a decorator'],
          ['What the graph is', 'Tasks that run in order', 'Assets that depend on assets', 'The calls inside a flow, found when it runs'],
          ['One day of data', 'A DAG run with a logical date and a data interval', 'A run of one partition', 'A flow run that you pass a day to'],
          ['Start on a clock', 'A schedule on the DAG', 'A schedule on a job', 'A schedule on a deployment'],
          ['Start on a file', 'A sensor or an asset event', 'A sensor with a cursor', 'An event and an automation'],
          ['Retry', 'retries on a task', 'A retry policy on an asset', 'retries on a task or a flow'],
          ['Where state lives', 'The metadata database', 'The instance storage', 'The server database'],
          ['Who runs the code', 'An executor and workers', 'A run launcher and an executor', 'A worker that polls a work pool']
        ],
        steps: [
          { upto: 4, say: 'The first four rows are what you declare. Airflow declares tasks, Dagster declares the things that should exist, and Prefect declares nothing: the flow is ordinary Python. The Airflow course of this library covers the first column in depth.' },
          { upto: 8, say: 'The last four rows are how it runs. All three keep state in a SQL database, and all three separate the thing that plans from the thing that executes. The rest of the course opens each cell of the Dagster and Prefect columns with a real run.' }
        ]
      }),

      B.cmp({
        id: 'm0-levels', t: 1, src: 'docs', title: 'Junior or senior: what changes',
        say: 'An orchestration question starts with the basics and ends with a trade-off. Press Next to read what is expected at each level.',
        cols: ['Area', 'A junior is expected to', 'A senior is expected to'],
        hl: 2,
        rows: [
          ['Why orchestrate', 'Say what a scheduler, retries and a run history add to a script.', 'Say what breaks first in a cron setup, and what the orchestrator does not fix: bad data and unsafe loads.'],
          ['Assets and flows', 'Explain an asset and a flow, and read a run history.', 'Say when an asset graph fits better than a flow of tasks, and when the reverse is true.'],
          ['Time', 'Explain a partition or a parameter, a schedule and a backfill.', 'Design sensors with a cursor and a run key, and say what a backfill does to a failed day.'],
          ['Failure', 'Explain a retry and why a retried step must be safe to repeat.', 'Choose between retry, rerun and repair, and name the failures that an orchestrator hides.'],
          ['Trust', 'Know that a check can fail a run.', 'Decide which checks block, test assets and flows, and keep green from meaning wrong.'],
          ['Running it', 'Know that a worker or a launcher runs the code.', 'Explain deployments, work pools, workers and what is stored where.'],
          ['Choosing', 'Name one difference between Dagster and Prefect.', 'Choose between Airflow, Dagster and Prefect for a given team, and plan a move from Airflow.']
        ],
        steps: [
          { upto: 3, say: 'The first three rows are the base of every orchestration answer. A junior does them well. A senior ties each one to a failure that really happens.' },
          { upto: 7, say: 'The last four rows are where the hour goes in a senior round: failure, trust, deployment and the choice. Each has a recording in this course, and you will say those numbers aloud.' }
        ]
      }),

      B.talk({
        id: 'm0-how', t: 1, src: 'rec', title: 'How this course works',
        say: 'Five quick things before we start. Press Next for each.',
        items: [
          ['SEE, TRY, SAY', 'Every mission shows something running (**SEE**), makes you practise it (**TRY**), then asks the interview question out loud (**SAY**). Orange blocks in a diagram are data moving.', 'Watch first, practise second, say it third.'],
          ['Junior, Senior, Extra', 'A small tag on a screen tells you who it is for. No tag means everybody. **Senior** and **Extra** screens appear only on the wider paths.', 'The tag tells you whether a screen is on your path.'],
          ['Two kinds of screen', 'A **Recorded** tag means that I ran it and wrote down what it did. A **From documentation** tag means that I read it and did not run it.', 'Recorded means run. From documentation means read.'],
          ['What ran', 'Real **Dagster ' + M('dagster') + '** and **Prefect ' + M('prefect') + '** in **Python ' + M('python') + '**, on one computer, with **SQLite ' + M('sqlite') + '** as the database of both.', 'The next two screens show the setup.'],
          ['The data', 'Made-up Brewline orders: **' + SH.stores + '** stores, **' + SH.days + '** days, **' + SH.per_day + '** orders a day. The rules are fixed and use no random numbers, so every run writes the same rows.', 'Small enough to read, and nothing in it is a customer.']
        ],
        cols: 1
      }),

      B.term({
        id: 'm0-tools', t: 1, src: 'rec', title: 'The tools that I ran',
        say: 'Before any lesson, here are the exact versions on the machine that recorded everything. Press Next to read them.',
        lines: function () {
          return G.term([[TV[0], TV[1]], [TV[3], TV.slice(4).join('\n')]]);
        },
        after: 'Both tools are Python packages. **Dagster** ran in the same process as the program, with its runs and events in SQLite files in a folder. **Prefect** started a small server inside the process, and for the deployment lesson a real server in a second process. Neither needed Docker, an account or a network. They are not the managed products: the screens say which parts differ.',
        afterKind: 'tip',
        doneSay: 'A version number is part of the answer.'
      }),

      B.cmp({
        id: 'm0-ran', t: 1, src: 'rec', title: 'What I ran, and what I did not',
        say: 'This is the setup behind every recorded screen. Press Next to read it.',
        cols: ['Part', 'What it was', 'Status'],
        hl: 2,
        rows: [
          ['The orders', 'A program with fixed rules, `shop.py`: ' + SH.per_day + ' orders a day, ' + SH.days + ' days, a feed with two planted problems', 'Run'],
          ['Dagster assets and runs', 'Six assets materialized in one process, with the event log and the stored values read back', 'Run'],
          ['Dagster time', 'Partitions, a schedule and two sensors whose ticks I evaluated by hand, and a backfill of seven days', 'Run'],
          ['Dagster trust', 'Asset checks that block and that do not, retry policies, tests, and the command line', 'Run'],
          ['Prefect flows', 'Flows and tasks with retries, caching, map, a transaction and seven ways to lose a failure', 'Run'],
          ['Prefect deployment', 'A real server, a work pool, a deployment with a cron schedule, and a worker that ran one flow', 'Run'],
          ['Dagster daemon and web server', 'The daemon is what calls a tick every few seconds, and the server draws the screens. I did not start them', 'Not run'],
          ['Dagster+ and Prefect Cloud', 'The managed products need accounts. What I say about them comes from documentation', 'Not run'],
          ['Airflow, Docker, Kubernetes, Dask and Ray', 'The Airflow course of this library ran Airflow. Containers and clusters did not run here', 'Not run']
        ],
        steps: [
          { upto: 6, say: 'The first six rows ran. They are enough to follow a job from the first run to a deployment, break it in ten ways, and read every state that the tools wrote.' },
          { upto: 9, say: 'The last three rows did not run. Every statement about them is from documentation, and the README lists what to check again on your own platform before you rely on it.' }
        ]
      }),

      B.talk({
        id: 'm0-method', t: 1, src: 'docs', title: 'How to answer an orchestration question',
        say: 'In an interview you have a minute or two for each question. The same five steps work every time. Press Next for each one.',
        items: [
          ['1. Say what it adds', 'An orchestrator adds a **schedule**, an **order** for the steps, **retries**, a **history** of every run and an **alert**. It does not make the data right.', 'Schedule, order, retries, history, alerts.', 'think'],
          ['2. Name the unit', 'Dagster plans around **assets**, the things that should exist. Prefect plans around **flows and tasks**, the work to do. Say which one you are talking about, and what depends on what.', 'Assets or flows: name the unit.', 'think'],
          ['3. Say what a run is', 'A run belongs to a day. In Dagster that is a **partition**, in Prefect a **parameter**, in Airflow a **logical date**. Say how you start a day, and how you start it again.', 'A run belongs to a day.', 'happy'],
          ['4. Say what failure does', 'Name the retry, then what a rerun does, then why the step has to be **safe to repeat**. Say which failures the tool shows and which it hides.', 'A retry is only as safe as the step.', 'happy'],
          ['5. Say how you know', 'Name the **check**, the **alert** and the screen you look at. Green means that the code ran. A check says that the data is right.', 'Green is not the same as right.', 'cheer']
        ],
        cols: 2
      })
    ]
  });
})();
