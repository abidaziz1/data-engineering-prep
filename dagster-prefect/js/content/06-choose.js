/* Mission 6: choose a tool, plan a move from Airflow and know what to watch. The boss round and the page of review come last.
   Recorded: the same job ran as a plain script, as Dagster assets and as Prefect flows (js/real.js), so every comparison of numbers on these screens is real.
   Not recorded: Airflow, the Dagster daemon and web server, Dagster+, Prefect Cloud and every cloud service did not run. The choice and the move are judgement and documentation, and the screens say so. */
(function () {
  var B = LAB.b, G = LAB.get;
  var C = G.counts, n = G.n, M = G.meta;
  var SH = C('shop'), PL = C('plain'), MAT = C('dg_materialize'), CK = C('dg_checks'), RE = C('dg_retry'), PA = C('dg_partitions'), CLI = C('dg_cli'), BF = C('pf_backfill'), DP = C('pf_deploy');
  var CORE = G.file('core.py'), CORE_LINES = CORE.split('\n').length;
  var DAYS = G.objs('plain.days'), PFD = G.objs('pf.days'), SW = G.objs('pf.swallow'), PC = G.objs('pf.cache'), SEL = G.objs('dg.select');
  var SNC = G.objs('dg.sensor.partner_files'), SNF = G.objs('dg.sensor.partner_files_fixed'), TESTS = G.objs('dg.test');
  var PLANTED = G.objs('shop.planted')[0];
  var CLEAN_WEEK = G.objs('plain.days').reduce(function (a, r) { return a + r.clean; }, 0);
  G.expect(CLEAN_WEEK === SH.week_orders - 1, 'the plain job kept one order fewer than the shop sold in the week: day 5 has one order with no amount');

  function find(list, f, what) { var r = list.filter(f)[0]; G.expect(!!r, 'a recorded row for ' + what); return r; }
  function byDay(list, d) { return find(list, function (x) { return x.day === d; }, d); }

  var P2 = byDay(DAYS, '2026-03-02'), P3 = byDay(DAYS, '2026-03-03'), F2 = byDay(PFD, '2026-03-02'), F3 = byDay(PFD, '2026-03-03');
  var D2 = MAT.metadata.daily_revenue.cents, D3 = CK.runs[2].cents;
  var ONE = SH.dup_cents - SH.dup_true_cents;
  var SWALLOWED = SW.filter(function (x) { return x['flow state'] === 'Completed' && x['task state'] === 'Failed'; });
  var CACHE_IN = find(PC, function (x) { return x.policy === 'inputs' && x.run === 2; }, 'the policy inputs, second call');
  var CACHE_NO = find(PC, function (x) { return x.policy === 'no-cache' && x.run === 2; }, 'the policy no-cache, second call');
  var SEL_ONE = find(SEL, function (x) { return x.instance === 'empty' && x.selection === 'clean_orders'; }, 'clean_orders on an empty instance');
  var SEL_UP = find(SEL, function (x) { return x.instance === 'empty' && x.selection === '*clean_orders'; }, '*clean_orders on an empty instance');

  /* the lessons rely on these facts in the recording */
  G.expect(P2.cents === 16000 && P3.cents === 16000 && F2.cents === 16000 && F3.cents === 16000 && D2 === 16000 && D3 === 16000 && SH.day2_cents === 16000 && SH.dup_true_cents === 16000, 'March 2 and March 3 came to 16000 cents in the plain job, in Dagster, in Prefect and in the rules that made the feed');
  G.expect(SH.dup_cents === 16300 && CK.runs[1].cents === 16300 && CK.runs[1].run === 'SUCCESS' && CK.runs[0].run === 'FAILURE' && CK.runs[0].started === false && CK.real_cents === 16000, 'a check that only reports let the run end SUCCESS with 16300 cents, and a blocking check failed the run before the revenue step');
  G.expect(ONE === 300 && PLANTED.amount_cents === 300 && PLANTED.day === '2026-03-03' && PLANTED.order_id === '20260303-A-02', 'the difference of 300 cents is the one repeated order of March 3');
  G.expect(RE.append.rows === 60 && RE.replace.rows === 30 && RE.day_rows === 30 && RE.append.attempts === 2 && RE.replace.attempts === 2, 'a retried load that appends left 60 rows, and one that replaces the day left 30');
  G.expect(SW.length === 7 && SWALLOWED.length === 4, '4 of the 7 flows that hid a failure ended Completed with a Failed task');
  G.expect(PA.after_backfill === 6 && PA.of === 7 && PA.missing_before === '2026-03-04' && PA.after_repair === 7 && PA.runs === 8, 'partitions: 6 of 7, missing 2026-03-04, then 7 of 7 after 8 runs');
  G.expect(CLI.cron === '0 2 * * *' && CLI.schedule_before === 'STOPPED' && CLI.schedule_after === 'RUNNING' && CLI.sensors[0][1] === 'STOPPED' && CLI.sensors[1][1] === 'RUNNING', 'the schedule was STOPPED until it was started');
  G.expect(DP.pool_before === 'NOT_READY' && DP.manual_before === 'Scheduled' && DP.planned === 3 && DP.planned_params === DP.parameters, 'no worker: the pool was NOT_READY, the run Scheduled, and the 3 planned runs carried the parameters of the deployment');
  G.expect(BF.first === 'Failed' && BF.repair === 'Completed', 'the Prefect backfill failed once and a repair run completed');
  G.expect(MAT.steps.length === 7 && MAT.events === 23 && MAT.metadata.daily_revenue.orders === 30, 'one Dagster day: 7 steps, 23 events, 30 orders');
  G.expect(CACHE_IN.state === 'Cached' && CACHE_NO.state === 'Completed', 'with the policy inputs the second identical call was Cached, with no-cache it ran again');
  G.expect(SEL_ONE.status === 'FAILURE' && SEL_ONE.error === 'DagsterExecutionLoadInputError' && SEL_UP.status === 'SUCCESS', 'clean_orders alone failed on an empty instance and *clean_orders worked');
  G.expect(SNC[3]['new files'] === '03-03' && SNC[3].runs === '-' && SNF[3].runs === '03-03', 'the sensor with a cursor skipped the late file of 03-03 and the sensor with a set of seen files ran it');
  G.expect(TESTS.length === 4 && TESTS.every(function (t) { return t.result === 'PASS'; }), '4 of 4 Dagster tests passed');
  G.expect(CORE_LINES >= 25 && CORE_LINES <= 40 && !/dagster|prefect/i.test(CORE), 'core.py is a short module that does not mention an orchestrator');

  /* the coding round: one sensor that is right and eight that are not, run by dagster-prefect/verify/round/roundlib.py (js/round.js). Dagster did not run: the checker plays the daemon with the rules of dagster/_daemon/sensor.py */
  var RD = G.round, RSOL = RD.checks('solution');
  function chk(k, id) { return RD.check(k, id); }
  function frac(c) { return c.wrong + ' of ' + c.runs; }
  function nm(f) { return f.replace('orders_2026-03-', '').replace('.json', ''); }
  /* a listing as short text: three or more numbers in a row become "01 to 08" */
  function lst(files) {
    var out = [], i = 0;
    function num(f) { return /\.json$/.test(f) ? +nm(f) : NaN; }
    while (i < files.length) {
      var j = i, k;
      while (j + 1 < files.length && num(files[j + 1]) === num(files[j]) + 1) j++;
      if (j - i >= 2) out.push(nm(files[i]) + ' to ' + nm(files[j])); else for (k = i; k <= j; k++) out.push(nm(files[k]));
      i = j + 1;
    }
    return out.join(', ');
  }
  function sumOf(k, f) { return RD.checks(k).slice(0, 3).reduce(function (a, c) { return a + c[f]; }, 0); }
  /* a sentence of the checker with short names: orders_2026-03-03.json becomes file 03, and the name that ends in .tmp becomes file 05.tmp */
  function brief(s) { return s.replace(/(file )?orders_2026-03-(\d\d)\.json(\.tmp)?/g, function (m, f, d, tmp) { return 'file ' + d + (tmp ? '.tmp' : ''); }); }
  function said(c) { var s = brief(c.first ? c.first.said : c.said); return s.charAt(0).toUpperCase() + s.slice(1) + (/\.$/.test(s) ? '' : '.'); }
  function lower(s) { return s.charAt(0).toLowerCase() + s.slice(1); }
  function where(c) { return !c.first ? '' : c.first.crash_at === null ? 'No crash: ' : (c.first.where === 'during' ? 'A crash while tick ' + c.first.crash_at + ' ran: ' : 'A crash after the runs of tick ' + c.first.crash_at + ': '); }
  var RUN_OK = RD.run('solution/clean'), RUN_CR = RD.run('solution/between1'), RUN_NK = RD.run('no_key/between1');
  var NK_B = chk('no_key', 'between'), IM_D = chk('in_memory', 'during'), IM_R = chk('in_memory', 'restart'), AA_R = chk('ask_all', 'restart');
  var CURSOR_END = RUN_OK.trace[RUN_OK.trace.length - 1].cursor;
  function cmpFails(k) {
    var s = RD.failed(k).map(function (c) {
      var label = { clean: 'No crash', during: 'while a tick runs', between: 'after the runs start', restart: 'started again' }[c.check];
      return label + (c.check === 'restart' ? '' : ' (' + frac(c) + ')');
    }).join(', ');
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  /* the rows of the two tables of a crash after the runs of tick 1: the step, what the sensor asks for, the runs that start and whether the cursor was saved */
  function crashRows(run, keyless) {
    var a = run.trace[0].asked.map(nm).join(', ');
    var rest = run.trace.slice(2).reduce(function (acc, x) { return acc.concat(x.asked); }, []);
    return [
      ['Tick 1, try 1', a, run.trace[0].asked.length + ', then it dies', 'no'],
      ['Tick 1, try 2', run.trace[1].asked.map(nm).join(', '), keyless ? run.trace[1].asked.length + ' more (' + a + ')' : '0 (' + run.skipped + ' skipped)', 'yes'],
      ['Ticks 2 to 6', lst(rest), String(rest.length), 'yes'],
      ['After tick 6', '', keyless ? run.runs.length + ' runs: ' + a + ' twice' : run.runs.length + ' runs, one per file', '']
    ];
  }
  G.expect(RD.order().length === 9 && RD.script().length === 6 && RD.landed().length === 8, 'the coding round has 9 sensors, 6 listings of the inbox and 8 files that landed');
  G.expect(RSOL.length === 4 && RSOL.every(function (c) { return c.ok; }) && chk('solution', 'clean').runs === 1 && chk('solution', 'during').runs === 6 && chk('solution', 'between').runs === 6, 'the solution is right in all 4 checks: 1 run with no crash and 6 runs for each place of a crash');
  G.expect(RUN_OK.runs.length === 8 && RUN_CR.runs.length === 8 && RUN_CR.skipped === 2 && RUN_NK.runs.length === 10 && RUN_NK.skipped === 0, 'after a crash following the runs of tick 1 the solution had 8 runs and 2 skipped requests, and the sensor with no run key had 10 runs');
  G.expect(chk('no_key', 'clean').ok && chk('no_key', 'during').ok && NK_B.wrong === 4 && NK_B.runs === 6 && chk('no_key', 'restart').ok && /\(f, None\)/.test(RD.diff('no_key').added.join('\n')), 'the sensor with no run key passes 3 checks and doubles the runs in 4 of 6 crashes after the runs start');
  G.expect(chk('fresh_key', 'clean').ok && chk('fresh_key', 'during').ok && chk('fresh_key', 'between').wrong === 4 && chk('fresh_key', 'restart').ok, 'a run key that holds the time fails like no key at all');
  G.expect(chk('in_memory', 'clean').ok && IM_D.wrong === 5 && chk('in_memory', 'between').wrong === 5 && !IM_R.ok && IM_R.counts.asked === 8, 'the sensor with its names in a variable passes with no crash, fails 5 of 6 runs of each crash and asks for 8 files after a restart');
  G.expect(RD.failed('ask_all').length === 4 && AA_R.counts.asked === 8 && chk('ask_all', 'clean').wrong === 1, 'the sensor that asks for everything fails all 4 checks, even with no crash');
  G.expect(sumOf('high_water', 'wrong') === 13 && sumOf('high_water', 'runs') === 13 && chk('high_water', 'restart').ok && /03\.json never got a run/.test(RD.failed('high_water')[0].first.said), 'the highest name loses file 03 in all 13 runs of the first three checks');
  G.expect(sumOf('drops_backlog', 'wrong') === 13 && /08\.json never got a run/.test(RD.failed('drops_backlog')[0].first.said), 'a limit of 3 runs with a cursor for the whole listing loses file 08 in all 13 runs');
  G.expect(sumOf('takes_tmp', 'wrong') === 13 && /05\.json\.tmp got a run/.test(RD.failed('takes_tmp')[0].first.said), 'taking every name starts a run for the name that ends in .tmp in all 13 runs');
  G.expect(RD.failed('cursor_is_a_set').length === 4 && /is a set/.test(RD.failed('cursor_is_a_set')[0].first.said), 'a cursor that is a set stops at tick 1');
  G.expect(RUN_OK.trace.length === 6 && RUN_OK.trace.map(function (x) { return x.asked.map(nm).join(' '); }).join('|') === '01 02||04|03|05 06 07 08|', 'the solution asked for 01 02, nothing, 04, 03, 05 06 07 08 and nothing');
  /* how far each wrong sensor is from the solution: four change two or three lines of it, and four are written differently */
  var NEAR = RD.order().slice(1).filter(function (k) { var d = RD.diff(k); return d.removed.length <= 3 && d.added.length <= 3; });
  var FAR = RD.order().slice(1).filter(function (k) { return NEAR.indexOf(k) < 0; });
  function size(k) { return RD.file('wrong/' + k).split('\n').length; }
  var FAR_MIN = Math.min.apply(null, FAR.map(size)), FAR_MAX = Math.max.apply(null, FAR.map(size));
  G.expect(NEAR.join() === 'no_key,fresh_key,drops_backlog,takes_tmp' && FAR.length === 4 && FAR_MIN === 5 && FAR_MAX === 10, 'four wrong sensors change two or three lines of the solution, and four are written differently, in 5 to 10 lines');

  /* the boss round: the questions of the whole course, in the order that an interview goes */
  var QA = [
    ['qa-why-orch', 1], ['qa-asset', 1], ['qa-partition', 1], ['qa-schedule-sensor', 1], ['qa-backfill', 2], ['qa-check', 1],
    ['qa-green', 2], ['qa-retry', 1], ['qa-test', 1], ['qa-pf-states', 1], ['qa-pf-swallow', 1], ['qa-pf-cache', 2],
    ['qa-pf-deploy', 1], ['qa-pf-fixed-day', 2], ['qa-dagster-vs-prefect', 2], ['qa-choose', 1], ['qa-migrate', 2], ['qa-operate', 2]
  ];

  LAB.addChapter({
    id: 'm6', n: 6, title: 'Choose, migrate and operate', short: 'Choice', blurb: 'Compare the three tools on one job, plan a move from Airflow and know what to watch', minutes: 55,
    focus: ['mon'],
    goals: [
      'Show that the **three tools give the same numbers**, and say what each one adds.',
      '**Choose** a tool for a team and defend the choice in two sentences.',
      'Plan a **move from Airflow** that cannot load a table twice.',
      'Name the **six signals** that tell you a pipeline is late or wrong when every run is green.'
    ],
    say: 'This is the last mission. The same job ran as a plain script, as Dagster assets and as Prefect flows, and the numbers agree. So the choice is not about the numbers. It is about what each tool shows you when something goes wrong. You compare the tools, choose, plan a move and then take the boss round.',
    scenes: [
      B.rows({
        id: 'm6-rows-same', t: 1, src: 'rec', title: 'The same two days in three tools',
        steps: [
          {
            say: 'The nightly job ran three ways on the same made-up orders: as the plain script, as Dagster assets and as Prefect flows. Look at March 2 and March 3. Press Next.',
            tabs: [{
              layer: 'RECORDED', name: 'Revenue of two days, in cents', c: 'mart',
              cols: ['where it ran', '2026-03-02', '2026-03-03'],
              rows: [
                ['The plain job, ' + PL.lines_of_code + ' lines', n(P2.cents), n(P3.cents)],
                ['Dagster, assets', n(D2), n(D3)],
                ['Prefect, flows', n(F2.cents), n(F3.cents)],
                ['The rules that made the feed', n(SH.day2_cents), n(SH.dup_true_cents)]
              ]
            }],
            notes: ['All **8** numbers are **' + n(P2.cents) + '** cents. The three tools agree because each one called the same two functions, `clean` and `revenue`, in `core.py`.', 'The Dagster number for March 3 comes from the run in which the cleaning step drops the repeated order.']
          },
          {
            say: 'Now the same March 3 with a mistake in the cleaning step: it forgets the order that the partner sent twice, and the check only reports. Look at the yellow cells.',
            tabs: [{
              layer: 'RECORDED', name: 'Dagster, 2026-03-03, two versions of the cleaning step', c: 'raw',
              cols: ['cleaning step', 'run', 'revenue in cents', 'difference in cents'],
              rows: [
                ['drops the repeated order', CK.runs[2].run, n(CK.runs[2].cents), '0'],
                ['forgets the repeated order', CK.runs[1].run, n(CK.runs[1].cents), '+' + n(ONE)]
              ],
              chg: [[1, 2], [1, 3]]
            }],
            notes: ['Both runs ended **' + CK.runs[1].run + '**. The difference is **' + n(ONE) + '** cents, the amount of one order: `' + PLANTED.order_id + '`.', 'The check found the repeat. Because it only reports, the run went on and the number was wrong. A difference of one order means one order was counted twice. A day that comes out **exactly double** means a second writer, or a load that appended twice.']
          }
        ]
      }),

      B.quiz({
        id: 'm6-q-same', t: 1, src: 'rec',
        q: 'The plain job, the Dagster assets and the Prefect flows all gave **' + G.usd(P2.cents) + '** for March 2. Why do three different tools agree?',
        opts: [
          { t: 'They all call the same functions, `clean` and `revenue` in `core.py`. A tool decides when the functions run, not what they return', fb: '' },
          { t: 'Each tool checks its result against the other two before it saves it', fb: 'No tool reads the run of another tool. Each one ran alone and wrote its own history.' },
          { t: 'The orders are the same every day, so any code gives the same total', fb: 'The recording shows the opposite. When the cleaning step forgot the repeated order, the same Dagster run gave **' + n(CK.runs[1].cents) + '** cents.' },
          { t: 'Orchestrators round money to the nearest dollar', fb: 'They do not touch the numbers. The amounts are cents, and the totals match to the cent.' }
        ],
        ok: 0,
        why: 'The rules of the job sit in `core.py`, ' + CORE_LINES + ' lines with no import of an orchestrator. Each tool calls `clean` and `revenue` and keeps the history of the run. A tool changes when a function runs, what happens when it fails and what you can see. It does not change the answer.'
      }),

      B.talk({
        id: 'm6-talk-habits', t: 1, src: 'rec', title: 'Five things that no tool does for you',
        say: 'Every tool in this course ran the same job and none of them made it right by itself. Here are the five habits that the recordings asked for. Press Next for each.',
        items: [
          ['Keep the rules in a plain module', '`core.py` has **' + CORE_LINES + '** lines and no import of Dagster or Prefect. The plain job, the Dagster assets and the Prefect flows all called its `clean` and `revenue`, so March 2 came to **' + G.usd(P2.cents) + '** in all three. Rules inside a decorated function tie every test and every move to that tool.', 'The rules belong to you, not to the tool.', 'think'],
          ['Make a load safe to run twice', 'A retry of a load that appends left **' + RE.append.rows + '** rows for a day of **' + RE.day_rows + '** orders, and the run ended SUCCESS. A load that replaces the day left **' + RE.replace.rows + '** after the same two attempts. No tool makes a load safe to repeat. You write it that way.', 'Replace the day. Never append it.', 'oops'],
          ['Read what is inside a green run', '**' + SWALLOWED.length + ' of ' + SW.length + '** Prefect flows that I wrote ended **Completed** with a failed task inside. In Dagster a check that only reports let a run end SUCCESS with **' + n(CK.runs[1].cents) + '** cents instead of **' + n(CK.real_cents) + '**.', 'Green means that the code finished.', 'think'],
          ['Never type a date into a schedule', 'A deployment with `day` fixed to 2026-03-02 gave all **' + DP.planned + '** planned runs the same day. Nothing failed, and no new day appeared.', 'The flow works out its own day.', 'oops'],
          ['Watch the data as well as the run', 'The Dagster backfill ended with **' + PA.after_backfill + ' of ' + PA.of + '** partitions. The missing one, **' + PA.missing_before + '**, showed up only because the program compared the days. A green run does not say that the data is new, complete or right.', 'Look at the newest day in the table.', 'think']
        ],
        cols: 2
      }),

      B.cmp({
        id: 'm6-cmp-three', t: 1, src: 'docs', title: 'Airflow, Dagster and Prefect on the same job',
        say: 'The same job, asked of three tools. Dagster and Prefect ran in my recordings, and each cell says so. Airflow did not run, so its column is documentation. Press Next to reveal the rows.',
        cols: ['Question', 'Airflow', 'Dagster', 'Prefect'],
        rows: [
          ['What do you declare?', 'Tasks and their order, in a DAG file (documentation)', 'Assets: the tables and files that should exist, and what each one needs (recorded)', 'Flows that call tasks. The order is the order of the calls (recorded)'],
          ['How do you see which day is missing?', 'The grid lists one run for each date. You notice the gap (documentation)', 'The asset lists its partitions: ' + PA.after_backfill + ' of ' + PA.of + ', missing ' + PA.missing_before + ' (recorded)', 'Runs are named by day, so you read the list. A backfill is a loop that you write (recorded)'],
          ['How do you stop on bad data?', 'A task that raises, for example a check operator (documentation)', 'A blocking asset check: the run failed and the revenue asset never started (recorded)', 'A task that raises. The flow can still end Completed (recorded)'],
          ['How do you reuse a result?', 'You build it yourself, or you run the task again (documentation)', 'Select one asset and rerun only that one. It reads the stored results of its inputs (recorded)', 'A cache policy: an identical call returned Cached (recorded)'],
          ['What runs it at 02:00?', 'A scheduler, a DAG processor and an API server (documentation)', 'A daemon. The recorded schedule was STOPPED until I started it (recorded)', 'A server, a work pool and a worker. No worker, no run (recorded)'],
          ['How do you test it?', 'Import the DAG file and call the task functions (documentation)', TESTS.length + ' tests passed in memory (recorded)', 'Call the flow as a Python function. I did not record tests (documentation)'],
          ['Where would I start?', 'Where the company already runs it', 'With tables, freshness and checks', 'With ordinary Python jobs and a small team']
        ],
        steps: [
          { upto: 3, say: 'The first three rows are about the code. Dagster declares what should exist, so it can list the missing day of an asset and stop on bad data with a blocking check. Prefect declares what should run, so a failed task inside a Completed flow is yours to catch. Airflow declares tasks, and a gap in the grid is yours to notice.' },
          { upto: 5, say: 'The next two rows are about running it. Dagster and Prefect both need a process that stays alive: the daemon of Dagster, or a Prefect server and a worker. Both start idle. The recorded Dagster schedule was STOPPED until I started it, and the recorded Prefect pool was NOT_READY until a worker polled it.' },
          { upto: 7, say: 'The last two rows are about the decision. None of this changes the numbers: all three gave ' + n(P2.cents) + ' cents for March 2. It changes what you see when something fails and how much you run yourself.' }
        ],
        pick: 'Dagster for a team that owns tables and asks which one is fresh. Prefect for ordinary Python jobs. Airflow where it already runs and the team knows it. This is my judgement from the recordings and the documentation, and two teams can choose differently.'
      }),

      B.quiz({
        id: 'm6-q-missing', t: 1, src: 'rec',
        q: 'After the seven day backfill, the program printed `daily_revenue: ' + PA.after_backfill + ' of ' + PA.of + ' partitions materialized, missing: ' + PA.missing_before + '`. Where did the list of **finished days** come from?',
        opts: [
          { t: 'From the Dagster instance: it keeps the materialized partitions of each asset, and one call returns them', fb: '' },
          { t: 'From the warehouse: the program counted the days that have rows', fb: 'The program did not read the table. It asked the Dagster instance with `get_materialized_partitions`.' },
          { t: 'From a text log that the program searched for the word SUCCESS', fb: 'The program made one call to the instance. It did not read any text.' },
          { t: 'From Prefect, which listed the failed run', fb: 'Prefect was not part of this program. This was the Dagster backfill.' }
        ],
        ok: 0,
        why: 'The program asks the Dagster instance for the materialized partitions of the asset `daily_revenue` and subtracts them from the seven days of the week: **' + PA.after_backfill + ' of ' + PA.of + '**, missing `' + PA.missing_before + '`. The same call after the repair run said **' + PA.after_repair + ' of ' + PA.of + '**. The web server did not run here, so the screen that draws the same list is documentation.'
      }),

      B.flow({
        id: 'm6-flow-move', t: 1, src: 'docs', title: 'A move with a shadow table', g: 'move', legend: true,
        steps: [
          { say: 'The dashboards read the real table today, and the move must not change that until the new job matches it. This method comes from documentation and experience. Airflow did not run in this course. Press Next.', on: ['e7'], focus: ['rea', 'rdr'], cap: 'The readers stay where they are.' },
          { say: 'Step 1. Both jobs read the **same partner feed** at 02:00. The new job reads it but never touches the real table.', on: ['e1', 'e2'], focus: ['fed', 'old', 'new'], cap: 'Two jobs, one feed.' },
          { say: 'Step 2. The old job writes `orders_clean`. The new job writes `orders_new`, the **shadow table**. Each table has **one writer**.', on: ['e3', 'e4'], focus: ['old', 'new', 'rea', 'sha'], tags: ['tg_one'], cap: 'One writer for each table.' },
          { say: 'Step 3. A comparison reads both tables and checks the totals **for each day**: orders, cents and rows for each store. A total for the week can hide two mistakes that cancel each other.', on: ['e5', 'e6'], focus: ['rea', 'sha', 'cmp'], tags: ['tg_day'], cap: 'Compare each day.' },
          { say: 'Step 4. After a week with no difference, the dashboards switch to `orders_new`. Keep the old table for another week, so that you can switch back.', on: ['e8'], focus: ['sha', 'rdr'], tags: ['tg_switch'], cap: 'Switch the readers, not the data.' },
          { say: 'Then pause the old job and delete it a week later. Every step can be undone until the delete. Pause first, delete later.', focus: ['old'], cap: 'Pause first, delete later.' }
        ]
      }),

      B.order({
        id: 'm6-ord-move', t: 1, q: 'Put the steps of a safe move from Airflow in order.',
        items: [
          'List the DAGs and pick a small one that few people read',
          'Move its business rules into a plain module with tests',
          'Build the same job in the new tool, writing to a shadow table',
          'Run both for a week and compare the totals for each day',
          'Switch the readers to the new table and pause the old DAG',
          'Delete the old DAG a week later'
        ],
        why: 'A small DAG first, so that the first mistakes cost little. The rules move before the tool does, as `core.py` did here: ' + CORE_LINES + ' lines called by three tools. The shadow table keeps the real table with one writer, and the comparison for each day shows a difference before a reader sees it. Pause before you delete, so that you can switch back.'
      }),

      B.cmp({
        id: 'm6-cmp-watch', t: 1, src: 'rec', title: 'Six signals that a green run does not show',
        say: 'A green run says that the code finished. Six signals say more, and each one was green or quiet in a recording. Press Next to reveal them.',
        cols: ['Signal', 'In the recording', 'Start with this alert'],
        rows: [
          ['A day with no data', 'daily_revenue had ' + PA.after_backfill + ' of ' + PA.of + ' partitions, missing ' + PA.missing_before + ' (Dagster)', 'A partition of the last 3 days is missing at 08:00'],
          ['A check that failed', 'no_repeated_order_ids FAILED. A blocking check failed the run. A report-only check left it ' + CK.runs[1].run + ' (Dagster)', 'Any check fails, blocking or not'],
          ['A failed task under a green flow', SWALLOWED.length + ' of ' + SW.length + ' flows were Completed with a Failed task (Prefect)', 'A Completed flow run has a task in the state Failed'],
          ['A pool that is not ready', 'The pool was ' + DP.pool_before + ' and the run stayed ' + DP.manual_before + ' (Prefect)', 'The pool is not ready, or a run is still Scheduled 15 minutes after its time'],
          ['A schedule that is off', 'nightly_schedule was ' + CLI.schedule_before + ' until `dagster schedule start` (Dagster)', 'A schedule or a sensor that you expect shows STOPPED'],
          ['A newest day that is old', 'A fixed `day` parameter: ' + DP.planned + ' planned runs, one day (Prefect)', 'The newest day in the table is older than 1 day']
        ],
        steps: [
          { upto: 3, say: 'These three look at the data. A run that went green is not a reason to skip them.' },
          { upto: 6, say: 'These three look at the machinery and at the newest day. The column on the right is my starting advice, not a recording.' }
        ],
        pick: 'Start with these six alerts and add one after each incident. Send each alert to the team that owns the table, because an alert that nobody owns turns into noise.'
      }),

      B.decide({
        id: 'm6-dec-tool', t: 2, src: 'docs', title: 'Decision: which tool for this team?',
        scenario: 'The team has 4 data engineers, about 25 jobs and dbt for the warehouse models. Every morning a manager asks which tables are fresh. Nobody runs Airflow today. Which tool do you start with?',
        opts: [
          { t: 'Dagster', d: 'An asset is a table, so freshness, checks and "rerun this table" are the first screens. A dbt project shows its models as assets (documentation).', lose: 'Fewer engineers have used it than Airflow. A web server and a daemon to run, or a paid Dagster+ account (documentation). You learn assets first.' },
          { t: 'Prefect', d: 'A flow is a function with a decorator. A local flow, a server, a pool and a worker took few lines in the recordings.', lose: 'It models runs, not tables. Freshness for each table is your own code, or the assets module of Prefect, which I did not run.' },
          { t: 'Airflow', d: 'The largest community, the most provider packages and the most engineers who already know it (documentation).', lose: 'You run a scheduler, a DAG processor, an API server and a metadata database for 25 jobs. Airflow added assets in version 3 (documentation, not run here), so check what your version supports before you rely on them.' },
          { t: 'Cron lines and scripts', d: 'Nothing new to learn or run.', lose: 'The plain job in the recording shows what is missing: no record of a failed step, no rerun by day and no check that stops bad data. At 25 jobs you build a scheduler by hand.' }
        ],
        pick: 0,
        why: 'Pick the tool whose first screen answers the question that the team asks most. This team asks which tables are fresh and which one to rerun, and an asset is a table. The recordings show what that buys: the asset listed its partitions, a blocking check stopped a run and a selection reran one table. For jobs that are API calls and file moves with no tables, I would pick Prefect. Where Airflow already runs and the team knows it, I would stay. The numbers do not decide it: all three gave ' + n(P2.cents) + ' cents for March 2.',
        when: 'If a platform team already runs Airflow for 100 DAGs, stay, and move a DAG only when you have a reason. If you need only one nightly job, a cron line and the plain script are enough, with an alert on a failed run.'
      }),

      B.decide({
        id: 'm6-dec-migrate', t: 2, src: 'docs', title: 'Decision: how do you start the move?',
        scenario: 'Brewline runs 120 Airflow DAGs and has 3 engineers. The move to Dagster is approved. A dashboard of the CFO reads the tables that the DAGs write. How do you start?',
        opts: [
          { t: 'One DAG at a time. The new job writes a shadow table for a week. Compare the totals for each day, then switch the readers', d: 'Each step can be undone, and a difference shows in the comparison before any dashboard changes.', lose: 'It is slow: 120 DAGs, and two jobs for each one for a week. Three engineers need a list, an order and a rule for when a DAG counts as moved.' },
          { t: 'Rewrite all 120 DAGs and switch everything on one weekend', d: 'One date and one project, with no weeks of two systems.', lose: 'Nothing is compared. You find the first difference in the dashboard of the CFO on Monday, with 120 jobs to suspect.' },
          { t: 'Start with the DAG that feeds the dashboard of the CFO, because it matters most', d: 'If it works, the rest feel safe.', lose: 'If it goes wrong, the most visible dashboard is the one that breaks. Learn on a small DAG that few people read.' },
          { t: 'Let the old and the new job both write the real table, and compare after a month', d: 'No shadow table to build.', lose: 'Two writers on one table double every day, like the recorded append that left ' + RE.append.rows + ' rows for ' + RE.day_rows + ' orders. The next scene shows that morning.' }
        ],
        pick: 0,
        why: 'A move is safe when you can undo each step and when you see a difference before a reader does. One DAG at a time with a shadow table gives both. Start with a small DAG, so that the first mistakes cost a dashboard that few people read. Dagster has a package called Airlift that observes Airflow while you move (documentation, not run here).',
        when: 'If the table of a DAG has no readers, you can switch it on the first day. If it has an owner, ask the owner which difference for each day is acceptable before you start.'
      }),

      B.incident({
        id: 'm6-inc-parallel', t: 2, src: 'rec', title: 'Incident: every day is exactly double', time: '10:05',
        alert: '**Revenue in the dashboard is exactly twice the revenue in the finance report, for every day since Monday.** The old Airflow DAG and the new Dagster job both run at 02:00. Both runs are green.',
        clues: ['The new job was copied from the old one, and its table is still `orders_clean`, the real table', 'Every order id appears twice in each day, with two load times', 'A retry of a load that appends left **' + RE.append.rows + '** rows for a day of **' + RE.day_rows + '** orders in the recording (recorded)', 'A load that replaces the day left **' + RE.replace.rows + '** rows after the same two attempts (recorded)'],
        opts: [
          { t: 'Point the new job at a shadow table, reload each doubled day with a replace-the-day load, and compare for each day before any switch', fb: '' },
          { t: 'Delete the duplicate rows with a query and leave both jobs running', fb: 'It works until 02:00. Both jobs append again, and the table is double again before anyone reads the dashboard.' },
          { t: 'Add retries to the new job', fb: 'Nothing failed. Both runs are green, and a retry does not stop a second writer.' },
          { t: 'Pause the old DAG and keep the new job as the only writer', fb: 'It stops new doubling. The doubled days stay doubled, and you lose the old job as a reference before the numbers match.' }
        ],
        best: 0,
        why: 'Two writers on one table behave like a retried append: each run adds the whole day. The recording shows the size of it: **' + RE.append.rows + '** rows for **' + RE.day_rows + '** orders, and **' + RE.replace.rows + '** when the load replaced the day. The fix has three parts: one writer for each table, a load that replaces the day so that a second run leaves one copy, and a shadow table for the new job until its totals match.',
        checks: [
          ['Count the rows of one day', '**' + RE.append.rows + '** where the feed has **' + RE.day_rows + '** means that every order is there twice.'],
          ['Compare the load times of two copies of one order', 'Two load times, one from each job, name the two writers.'],
          ['List every job that writes the table', 'The old DAG and the new job both appear, and the new one was meant to write a shadow table.'],
          ['Check what a rerun does', 'If a rerun of a day appends, the load is the real problem. A replace-the-day load leaves one copy after two runs.']
        ],
        tell: 'Two jobs wrote the same table every night since Monday, so each day holds its orders twice. I pointed the new job at a shadow table and I am reloading the doubled days, one day at a time, by replacing each one from the feed. When the totals of the old and the new job match for a week, the readers switch.',
        prevent: ['One **writer** for each table, always', 'Load by **replacing the day**, so that a second run leaves one copy', 'Run a new job into a **shadow table** and compare each day before any switch']
      }),

      B.talk({
        id: 'm6-talk-docs', t: 3, src: 'docs', title: 'More about choosing and operating: documentation',
        say: 'Four points that matter once you choose. None of them ran in the recordings, so all of it comes from documentation. Press Next for each.',
        items: [
          ['Managed products', 'Dagster+ and Prefect Cloud host the server and the screens for you. Amazon MWAA and Google Cloud Composer host Airflow. You pay to stop running the server. Where your code runs depends on the plan.', 'Compare the price with the time that you spend on the server.', 'think'],
          ['dbt', 'Dagster reads a dbt project and shows each model as an asset. Prefect and Airflow run dbt through a command or an integration package. In all three, the tests of dbt are the checks that you already have.', 'Reuse the tests that you have.', 'happy'],
          ['APIs for a parallel run', 'All three tools offer an HTTP API and a command line to start runs and read states. A comparison job can read the states of the old and the new job through them, and alert when the two differ.', 'Let a job compare the two jobs.', 'think'],
          ['Versions', 'The recordings used Dagster ' + M('dagster') + ' and Prefect ' + M('prefect') + ' on Python ' + M('python') + '. Both tools change fast. Pin the versions in your project, read the release notes before an upgrade and run your tests after it.', 'Pin the versions.', 'cheer']
        ],
        cols: 2
      }),

      B.qa({
        id: 'qa-why-orch', t: 1, tag: 'Orchestration', secs: 90,
        q: 'What does an orchestrator add to a plain script?',
        pts: ['A trigger: a schedule, a sensor or a person', 'A history of every run and state', 'Retries and a rule for what a failure means', 'A rerun of one day or one step'],
        short: 'A plain script does the work, and an orchestrator adds what surrounds it. My plain job was **' + PL.lines_of_code + '** lines and loaded **' + PL.days + '** days. It stops at the first exception, so if day 4 fails, days 5 to 7 are never tried, and nobody knows until someone looks. Dagster and Prefect added four things around the same code: a **trigger** (a schedule at 02:00, a sensor for a new file, or a person), a **history** of every run and state in a SQL database, **retries** with a rule for what a failure means, and a **rerun** of one day or one step. The business rules stayed in `core.py`, ' + CORE_LINES + ' lines, and all three versions gave **' + n(P2.cents) + '** cents for March 2. An orchestrator does not make the data right. In one Dagster run a repeated order gave **' + n(CK.runs[1].cents) + '** cents instead of **' + n(CK.real_cents) + '**, and the run ended SUCCESS. I still write the rules, the checks and loads that are safe to repeat.',
        fu: [['Is a cron line enough?', 'For a job that nobody depends on, yes. For a nightly load, my plain job shows what is missing: no record of a failed step, no rerun by day and no check that stops bad data.'], ['What do you add first?', 'A history that I can read and an alert on a failed run. Then retries on the one step that calls the partner API.']],
        trap: 'Saying that an orchestrator makes a pipeline reliable. It makes failures visible and reruns possible. The rules and the loads still have to be right.',
        real: 'Describe a job that failed and nobody noticed, and what you added after it.'
      }),

      B.qa({
        id: 'qa-choose', t: 1, tag: 'Choice', secs: 90,
        q: 'How do you choose between Airflow, Dagster and Prefect?',
        pts: ['Start from the question that the team asks most', 'Tables and freshness point to Dagster, ordinary jobs to Prefect, a company that runs it to Airflow', 'Check what you can run and who owns it', 'Say what ran and what you only read'],
        short: 'I start from the question that the team asks most. If it is "which tables are fresh, and which one do I rerun", I pick **Dagster**: an asset is a table, and in my recording it listed its partitions (**' + PA.after_backfill + ' of ' + PA.of + '**, missing ' + PA.missing_before + ') and a blocking check stopped a run before a wrong total was built. If the work is ordinary Python jobs, API calls and file moves, I pick **Prefect**: a flow is a function, and a deployment, a work pool and a worker took a few lines. If the company already runs **Airflow** and the team knows it, I stay, because a move means weeks of running two jobs side by side. I ran Dagster and Prefect on the same job as a plain script, and all three gave **' + n(P2.cents) + '** cents for March 2. So the choice is not about the numbers. It is about what the tool shows me when something fails and how much I must run myself. Airflow did not run, so what I say about it comes from documentation.',
        fu: [['What would change your answer?', 'A platform team that already runs Airflow for 100 DAGs, or a managed product that removes the server that I would run myself.'], ['Which one starts faster?', 'In my recording a local Prefect flow needed no server that I had to start. Dagster needed assets and a definitions object, and its schedules need a daemon (documentation).']],
        trap: 'Naming a winner with no condition. The tools gave the same numbers on the same job, so the answer depends on the team.',
        real: 'Tell about a tool that you chose or replaced, what you compared, and what you would check again.'
      }),

      B.qa({
        id: 'qa-dagster-vs-prefect', t: 2, tag: 'Choice', secs: 90,
        q: 'What is the difference between Dagster and Prefect?',
        pts: ['Dagster declares assets, Prefect runs flows', 'Dagster knows partitions and checks', 'A Prefect flow can be Completed with a failed task inside', 'Both run plain Python and both need a process that stays alive'],
        short: 'Dagster starts from **assets**: the tables and files that should exist, and what each one needs. Prefect starts from the **flow**: a function that calls tasks. In my recordings that showed in what each tool told me without code of my own. Dagster listed the partitions of an asset, **' + PA.after_backfill + ' of ' + PA.of + '** materialized with ' + PA.missing_before + ' missing, and a blocking asset check stopped a run before the revenue was built. Prefect named each run by its day and kept its state: a backfill that I wrote as a loop left the parent **' + BF.first + '**, and one repair run for ' + PA.missing_before + ' ended **' + BF.repair + '**. Prefect also showed the trap that I rate highest: **' + SWALLOWED.length + ' of ' + SW.length + '** flows ended **Completed** with a failed task inside. Both run plain Python, both keep their history in a SQL database, and both need a process that stays alive: the Dagster daemon, or a Prefect server and a worker. The daemon and the web server of Dagster did not run here, so those parts are documentation.',
        fu: [['Which one for 25 jobs with dbt?', 'Dagster, because the dbt models become assets with their dependencies (documentation) and the team asks which table is fresh.'], ['Can you run both?', 'You can, but two histories and two on-call routines cost more than the difference between the tools, unless two teams each own a separate part.']],
        trap: 'Calling one of them better. They solve the same problem from two sides, and the data rules do not change.',
        real: 'Tell which one you used, what it showed you and what you had to build yourself.'
      }),

      B.qa({
        id: 'qa-migrate', t: 2, tag: 'Choice', secs: 90,
        q: 'How would you move a team from Airflow to Dagster or Prefect?',
        pts: ['One DAG at a time, the small ones first', 'Rules move into a plain module with tests', 'Old and new run in parallel, the new one into a shadow table', 'Compare each day, switch the readers, pause the old one, delete a week later'],
        short: 'One DAG at a time, never all at once. I list the DAGs and start with a small one that few people read. First I move the business rules into a plain module with tests, as `core.py` is in my recording: **' + CORE_LINES + '** lines that no tool owns, called by Dagster, Prefect and a plain **' + PL.lines_of_code + '** line job, so the revenue of one day was **' + n(P2.cents) + '** cents in all three. Then I build the same job in the new tool and let it write to a **shadow table**, while the old DAG keeps writing the real one. For a week I compare the totals for each day. When they agree, I switch the readers to the new table, pause the old DAG and delete it a week later. One rule keeps this safe: **one writer for each table**. Two jobs that append to one table double every day, like the recorded append that left **' + RE.append.rows + '** rows for **' + RE.day_rows + '** orders. Airflow did not run here, so the Airflow side of this answer is documentation.',
        fu: [['What if the old DAG has no tests?', 'I write the comparison first: the totals and the row counts for each day from the old table. The shadow table has to match them.'], ['How long do you run both?', 'At least a week, so that every day of the week appears once. A job with a month-end rule runs both for a month.']],
        trap: 'Rewriting everything and switching on one night. With no comparison you find the difference in a dashboard.',
        real: 'Describe a migration that you ran, how you proved the new job right, and what went wrong.'
      }),

      B.qa({
        id: 'qa-operate', t: 2, tag: 'Operations', secs: 90,
        q: 'How do you know that a pipeline is healthy once it runs every night?',
        pts: ['A green run is not enough', 'Watch the data: the newest day, a missing partition, a failed check', 'Watch the machinery: the pool, the daemon, the status of the schedule', 'Alert on states that look fine'],
        short: 'A green run says that the code finished. It does not say that the data is new, complete or right. So I watch two things. The **data**: the newest day in the table must be less than a day old, no partition of the last days is missing (my Dagster backfill had **' + PA.after_backfill + ' of ' + PA.of + '** until I ran ' + PA.missing_before + ' again), and every check passes, including a check that only reports (one let a run end SUCCESS with **' + n(CK.runs[1].cents) + '** cents instead of **' + n(CK.real_cents) + '**). The **machinery**: the Prefect pool must be ready (in my recording it was ' + DP.pool_before + ' and the run stayed ' + DP.manual_before + '), and the Dagster schedules and sensors that I expect must be RUNNING (the recorded schedule was ' + CLI.schedule_before + ' until I started it). I also alert on states that look fine: a Completed flow with a failed task inside, which happened in **' + SWALLOWED.length + ' of ' + SW.length + '** of my flows. I start with six alerts and add one after each incident.',
        fu: [['Who gets the alert?', 'The team that owns the table, in the channel that it already reads. An alert with no owner turns into noise.'], ['What about a job that runs for 8 hours?', 'Alert on time: a run that takes twice its usual time, and a run that has not started 30 minutes after its schedule.']],
        trap: 'Alerting only on failed runs. Four of seven wrong flows, and a check that only reports, ended green.',
        real: 'Describe an alert that you added after an incident and what it watched.'
      }),

      B.challenge({
        id: 'm6-ch', sec: 600, t: 2, title: 'Coding round: a sensor that survives a crash', file: 'my_sensor.py', lang: 'python',
        say: 'Coding round. Decide what the cursor holds and what the run key is before you open a hint. The solution comes with what a checker said about it, and about eight other sensors.',
        q: 'A partner drops one order file for each day into an inbox. A Dagster sensor lists the inbox at every tick and starts **one run for each new file**. The process that runs the sensor can die at **any** moment, and a new process takes over. **Write** `tick(files, cursor)` so that, after any crash and restart, every file that lands gets **exactly one run**. One call of `tick` is one tick. Use only the standard library.\n\n' +
          '- `files` is the list of names that the inbox shows now, in order of the names. A name that ends in `.tmp` is a file that the partner still writes. It gets its `.json` name when it is finished.\n' +
          '- `cursor` is the text that the last **saved** tick returned. It is empty at the first tick, and it is the only thing that survives a crash. Dagster stores a cursor as text.\n' +
          '- Return `(requests, cursor)`. `requests` is a list of `(file, run_key)`, one run for each pair, and `run_key` is a text or `None`. The daemon skips a request whose run key already has a run of this sensor, and it saves the cursor when the tick ends.\n\n' +
          'The checker plays the daemon. It reads the inbox **' + RD.script().length + ' times**, and **' + RD.landed().length + ' files** land, one of them late. It kills your process while a tick runs, and again after the runs of a tick started and before its cursor was saved, once for each tick. The new process runs the same tick with the cursor that was saved. A last check starts the sensor again after the sixth tick: it must ask for nothing.',
        data: [
          {
            name: 'The six listings that the checker uses. A number stands for the file orders_2026-03-NN.json', mono: false, cols: ['Tick', 'The inbox lists', 'What changed'],
            rows: RD.script().map(function (e) { return [String(e.tick), lst(e.files), e.what]; })
          },
          {
            name: 'What the four checks do', mono: false, cols: ['Check', 'Runs', 'It is right when'],
            rows: [
              ['No crash', 'one run of the six ticks', 'each of the eight files has one run, the name that ends in .tmp has none, and no tick asks again for a file that a saved tick had asked for'],
              ['Crash while a tick runs', 'six runs: the process dies during tick 1, then 2, up to 6', 'the same. The answer of that tick is lost, so no run started, and the new process runs the tick again with the saved cursor'],
              ['Crash after the runs start', 'six runs: the process dies after the runs of tick 1, then 2, up to 6', 'the same. The runs exist and the cursor is not saved, so the new process runs the tick again with the old cursor'],
              ['Started again after the last tick', 'one run: a new process gets the last listing and the saved cursor', 'the sensor asks for nothing']
            ]
          }
        ],
        starter: RD.file('starter'),
        hints: [
          'Start with what survives. The next tick may run in a **new process**, so only `cursor` carries memory. Keep every name that you asked for in it, as text. `json.dumps(sorted(names))` and `json.loads(cursor)` do it in two lines.',
          'Keep the **set of names**, not the highest name. File 03 lands after file 04, and a cursor that holds the highest name has moved past it for good.',
          'Ask only for names that end in `.json`. File 05 shows as `05.tmp` first, and a run that starts on a file that is still written reads half of it.',
          'The runs start before the cursor is saved, so a crash between the two runs the same tick again with the old cursor. Make the **run key the file name**: the daemon skips a request whose key already has a run.'
        ],
        sol: RD.file('solution'),
        solSay: 'Compare it with your own. The pieces that matter: the names that you asked for in the cursor as text, only `.json` names, and a run key that is the file name. A cursor with one name on each line passes too.',
        res: {
          msg: 'what the checker said about the solution, run by round/roundlib.py. Dagster did not run: the checker plays the daemon', mono: false,
          cols: ['Check', 'Runs', 'Outcome'],
          rows: [
            ['No crash', String(chk('solution', 'clean').runs), 'eight files with one run each, and none for the name that ends in .tmp'],
            ['Crash while a tick runs', String(chk('solution', 'during').runs), 'the same in every run: the tick is run again with the old cursor, and no run had started'],
            ['Crash after the runs start', String(chk('solution', 'between').runs), 'the same in every run. After a crash at tick 1 the daemon skipped ' + RUN_CR.skipped + ' repeated requests on the run key'],
            ['Started again after the last tick', '1', 'it asked for nothing']
          ]
        },
        expl: [
          '**A crash while a tick runs changes nothing.** The answer of the tick is lost before a run starts, and the cursor stays the old one. The new process runs the same tick on the same cursor and gets the same answer. Any sensor that gives the same answer for the same input passes this check, even the two that have a bug in the next two paragraphs: the sensor with no run key and the sensor with a changing key are right in all **' + chk('no_key', 'during').runs + '** runs.',
          '**A crash after the runs start is the one that doubles runs.** The runs exist and the cursor is not saved, so the new process asks for the same files again. The daemon compares run keys. With the file name as the key it **skips** the second request: after a crash at tick 1 it skipped **' + RUN_CR.skipped + '**, and the solution ended with **' + RUN_CR.runs.length + '** runs for **' + RD.landed().length + '** files. With no key every request starts a run, and **' + frac(NK_B) + '** crash points end with a file that has two runs. Tick 2 and tick 6 have nothing new to ask for, so a crash there is harmless.',
          '**A key that changes on every try is no key.** The sensor that builds the key from the file name and the time is wrong in the same **' + frac(chk('fresh_key', 'between')) + '** runs as the sensor with no key. The second try of a tick must build the **same** key as the first, so the key comes from the file, never from the clock or from a counter that the process keeps in memory.',
          '**The cursor is the only memory.** A sensor that keeps its names in a variable of the module is right until the process dies. A new process has forgotten them and asks for every file of the listing again: **' + frac(IM_D) + '** runs of the crash while a tick runs are wrong, and the sensor that is started again after the sixth tick asks for **' + IM_R.counts.asked + '** files. The run key stops a second run, so no file gets two runs, and the checker still fails it: a tick must ask only for files that no saved tick has asked for. With 50,000 files in the inbox, each restart would send 50,000 requests for the daemon to check.',
          '**A cursor that holds the highest name loses the late file.** After tick 3 that sensor holds the name of file 04. File 03 lands at tick 4 with a smaller name and never gets a run. It is wrong in all **' + sumOf('high_water', 'wrong') + '** runs of the first three checks, with a crash or without. Mission 2 recorded the same fault: the sensor with a cursor that only moves forward missed the late file of March 3.',
          '**A name that ends in .tmp is not a file yet.** The sensor that takes every name starts a run for `orders_2026-03-05.json.tmp` at tick 4, while the partner is still writing it, and a second run for file 05 at tick 5. Ask only for the names that mean finished. Check with the partner which name that is: `.json` is the rule of this inbox.',
          '**The cursor moves only over the files that you asked for.** The sensor that starts at most 3 runs for each tick and saves the cursor for the whole listing loses the fourth new file of tick 5. File 08 never gets a run, and no error says so. If you limit the runs, save only the names that you requested. The rest comes at the next tick.',
          '**A cursor is text.** Dagster stores a cursor as text, and the method `update_cursor` of the sensor context checks that the value is a string or `None`. The sensor that returns a set stops at tick 1 in every run. `json.dumps` turns the names into text, and `json.loads` turns them back.',
          'The checker does not read your code. It runs your `tick` in a new process for each of its **' + (sumOf('solution', 'runs') + 1) + '** runs, and any sensor that behaves correctly passes. It also ran **eight other sensors**, and each one is wrong where this page says. The limit is the model: the daemon is played by a function that follows the rules in `dagster/_daemon/sensor.py` of Dagster ' + M('dagster') + ', and Dagster did not run. That file has one more rule that the checker leaves out. When a crash stops a tick after your sensor returned and before the daemon submitted every run that it asked for, and the tick is less than 24 hours old, Dagster submits the runs that are left and does not call your sensor again. The checker plays the two crashes after which Dagster does call the sensor again with the old cursor. It does not try a slow tick, a second daemon or a run that fails after it started.'
        ],
        cx: 'Time: one pass over the listing and one set lookup for each name, so a tick grows with the size of the listing. Memory: the set of names, and the cursor text that grows with it. After the sixth tick the cursor is **' + CURSOR_END.length + '** characters for **' + RD.landed().length + '** files, about **' + Math.round(CURSOR_END.length / RD.landed().length) + '** for each file, so **50,000** files would need about **' + n(Math.round(CURSOR_END.length / RD.landed().length * 50000 / 1000)) + '** KB of cursor, saved and loaded at every tick. The follow-up: **what if the inbox grows without end?** Keep a high-water mark of the days that are complete, let it trail the newest file by the lateness that the partner promises, drop the names below it from the cursor, and keep the file name as the run key. This is my advice, and I did not run it.'
      }),

      B.rows({
        id: 'm6-ch-crash', t: 2, src: 'rec', title: 'One crash, with and without a run key',
        steps: [
          {
            say: 'First the solution with no crash. The checker lists the inbox six times. Read what the sensor asks for at each tick, and how many runs exist after it. Press Next.',
            tabs: [{
              layer: 'CHECKER', name: 'The solution, six ticks, no crash', c: 'raw',
              cols: ['Tick', 'The inbox lists', 'The sensor asks for', 'Runs so far'],
              rows: RD.script().map(function (e, i) {
                var asked = RUN_OK.trace[i].asked;
                return [String(e.tick), lst(e.files), asked.length ? lst(asked) : 'nothing', String(RUN_OK.runs.filter(function (r) { return r[2] <= e.tick; }).length)];
              })
            }],
            notes: ['Eight files, **' + RUN_OK.runs.length + '** runs. At tick 4 the sensor asked for **03**, which is smaller than **04**, the name that it had asked for at tick 3. The cursor holds the set of names, not the highest name.', 'Tick 4 saw **05.tmp** and ignored it. File 05 got its run at tick 5, under the name that ends in `.json`.']
          },
          {
            say: 'Now the same sensor with a crash at the worst moment: after the runs of tick 1 started, and before its cursor was saved. Look at the yellow cell.',
            tabs: [{
              layer: 'CHECKER', name: 'The solution, a crash after the runs of tick 1', c: 'mart',
              cols: ['Step', 'Asks for', 'Runs start', 'Saved'],
              rows: crashRows(RUN_CR, false),
              chg: [[1, 2]]
            }],
            notes: ['The new process has no memory of the first one, and the cursor is still empty, so it asks for the same two files. The daemon finds a run for each key and **skips** both: **' + RUN_CR.skipped + '** requests skipped, and **' + RUN_CR.runs.length + '** runs in all.', 'The cursor and the run key do different jobs. The cursor makes the next tick ask only for new files. The run key makes a repeated request harmless when the cursor was not saved.']
          },
          {
            say: 'The same crash, with a sensor that sends `None` as the run key. Everything else is the solution. Look at the yellow cells.',
            tabs: [{
              layer: 'CHECKER', name: 'No run key, a crash after the runs of tick 1', c: 'raw',
              cols: ['Step', 'Asks for', 'Runs start', 'Saved'],
              rows: crashRows(RUN_NK, true),
              chg: [[1, 2], [3, 2]]
            }],
            notes: ['The same files were asked for and the same cursor was saved. Only the run key differs. With `None` the daemon has nothing to compare, so every request starts a run: **' + RUN_NK.runs.length + '** runs for **' + RD.landed().length + '** files, and files 01 and 02 ran twice.', 'Each run loads one day into a table. Mission 5 recorded what a second load does when it **appends**: **' + RE.append.rows + '** rows for **' + RE.day_rows + '** orders. A load that replaces the day hides the second run, and it still costs one.']
          }
        ]
      }),

      B.term({
        id: 'm6-ch-run', t: 2, src: 'rec', title: 'The checker on a sensor with no run key',
        say: 'This sensor is the solution with two lines changed. It keeps the names in the cursor and starts every run with no run key. Read what the checker says.',
        lines: function () { return G.plain(RD.cli('no_key')); },
        after: 'The change is **two lines**: a comment, and `(f, None)` where the solution has `(f, f)`. The sensor passes three checks. A crash **while** a tick runs loses the answer before a run starts, so nothing doubles. A crash **after** the runs start leaves the runs and an old cursor. The new process asks again, and with no key the daemon has nothing to compare: **' + frac(NK_B) + '** crash points end with a file that has two runs. Ticks 2 and 6 had nothing new to ask for, so a crash there does no harm.',
        afterKind: 'warn',
        doneSay: 'The cursor stops a second ask. The run key stops a second run when the cursor was not saved.'
      }),

      B.cmp({
        id: 'm6-ch-cmp', t: 2, src: 'rec', title: 'Eight other sensors, and what the checker said',
        say: 'A checker that never failed would prove nothing, so I ran eight other sensors through it. Each one has one mistake. Four are the solution with two or three lines changed, and four are written differently, in ' + FAR_MIN + ' to ' + FAR_MAX + ' lines. Press Next.',
        cols: ['The sensor', 'Checks that it fails (wrong runs)', 'What the checker said first'],
        hl: 2,
        rows: RD.order().slice(1).map(function (k) {
          var NAME = {
            no_key: 'Keeps the names in the cursor and starts every run with no run key',
            fresh_key: 'Builds the run key from the file name and the time of the tick',
            in_memory: 'Keeps the names in a variable of the module, with the file name as the key',
            ask_all: 'Asks for every finished file at every tick, with the file name as the key',
            high_water: 'Keeps the highest file name in the cursor',
            drops_backlog: 'Starts at most 3 runs for each tick and saves the cursor for the whole listing',
            takes_tmp: 'Treats every name in the listing as a file',
            cursor_is_a_set: 'Returns the set of names as the cursor'
          }[k];
          var c = RD.failed(k)[0];
          return [NAME, cmpFails(k), c.first ? where(c) + lower(said(c)) : said(c)];
        }),
        steps: [
          { upto: 2, say: 'The first two are about the **run key**. They pass the crash while a tick runs and fail the crash after the runs start in **' + frac(NK_B) + '** runs. A key that is `None`, or that changes on every try, gives the daemon nothing to compare.' },
          { upto: 4, say: 'The next two are about **memory**. A variable of the module is gone with the process, and asking for everything at every tick is a sensor with no memory at all. The run key stops a second run, so no file gets two runs, and the checker fails both: they ask again for files that a saved tick had asked for. With 8 files this costs nothing. With 50,000 files each tick or each restart sends 50,000 requests.' },
          { upto: 7, say: 'The next three get the **wrong files**. The highest name loses the late file 03, in every run. A limit of 3 runs with a cursor for the whole listing loses file 08 and says nothing. A sensor that takes every name starts a run for the `.tmp` name.' },
          { upto: 8, say: 'The last one stops at **tick 1**. A cursor must be text, and the checker says so in every run.' }
        ]
      })
    ].concat(B.mockRound(QA.map(function (x) { return x[0]; }), QA.map(function (x) { return x[1]; }))).concat([
      B.cheat({
        id: 'm6-cheat', t: 1, src: 'rec', title: 'One page to review',
        say: 'This is your last-minute review. The numbers come from one recording with Dagster ' + M('dagster') + ', Prefect ' + M('prefect') + ' and Python ' + M('python') + ' on made-up Brewline orders. The last section is documentation and did not run. Take a screenshot or print the page.',
        sections: [
          { h: 'One job, three tools', items: [
            'The plain job (**' + PL.lines_of_code + '** lines), the Dagster assets and the Prefect flows gave **' + n(P2.cents) + '** cents for March 2 and **' + n(P3.cents) + '** for March 3',
            'The rules sit in `core.py`: **' + CORE_LINES + '** lines, no import of an orchestrator. The week came to **' + G.usd(SH.week_cents) + '** from **' + CLEAN_WEEK + '** clean orders in **' + SH.days + '** days',
            'A tool decides **when** code runs, what a **failure** means and what you can **see**. It does not decide the answer'
          ] },
          { h: 'Dagster: assets and time', items: [
            'An **asset** is a table or a file that should exist. One day ran as **' + MAT.steps.length + '** steps and **' + MAT.events + '** events, and `daily_revenue` said **' + n(MAT.metadata.daily_revenue.cents) + '** cents for **' + MAT.metadata.daily_revenue.orders + '** orders',
            'A selection reruns part of the graph. `clean_orders` alone failed on an empty instance with `' + SEL_ONE.error + '`, because its input had never been stored. `*clean_orders` ran both assets',
            'A backfill of **' + PA.of + '** days with one failing day gave **' + PA.after_backfill + ' of ' + PA.of + '**, missing `' + PA.missing_before + '`. One more run made **' + PA.after_repair + ' of ' + PA.of + '**, **' + PA.runs + '** runs in all',
            'The schedule `' + CLI.cron + '` was **' + CLI.schedule_before + '** until `dagster schedule start`. A sensor with a cursor missed a late file. A sensor with a set of seen files ran it'
          ] },
          { h: 'Dagster: trust', items: [
            'A **blocking** check failed the run, and `daily_revenue` never started. A check that only **reports** let the run end SUCCESS with **' + n(CK.runs[1].cents) + '** cents instead of **' + n(CK.real_cents) + '**',
            'A retry of a load that **appends** left **' + RE.append.rows + '** rows for **' + RE.day_rows + '** orders. A load that **replaces the day** left **' + RE.replace.rows + '**',
            '**' + TESTS.length + '** of **' + TESTS.length + '** tests passed in memory, with no daemon and no server'
          ] },
          { h: 'Prefect: flows', items: [
            'A flow is a function and a task is a function that it calls. A flow ended **Completed** with a failed task inside in **' + SWALLOWED.length + ' of ' + SW.length + '** ways of calling a task',
            'A cache policy decides when a call is **Cached**: with `inputs` the second identical call did not run, with no cache it ran again',
            'A backfill that I wrote as a loop: the parent ended **' + BF.first + '**, one child failed, and a repair run for `' + PA.missing_before + '` ended **' + BF.repair + '**'
          ] },
          { h: 'Prefect: in production', items: [
            'A deployment stores the flow, its parameters and the cron `' + DP.cron + '`. The server planned **' + DP.planned + '** runs at ' + DP.planned_at + ', and a work pool and a worker start them',
            'With no worker the pool was `' + DP.pool_before + '` and a run stayed `' + DP.manual_before + '`. After one pass of a worker: `' + DP.history + '`',
            'The parameters of a deployment go into every planned run: `' + DP.planned_params + '`, **' + DP.planned + '** times. The flow must work out its own day'
          ] },
          { h: 'Move and operate', items: [
            'One DAG at a time. Rules into a plain module, the new job into a **shadow table**, a comparison for each day for a week, then switch the readers, pause the old DAG and delete it a week later',
            '**One writer** for each table, and a load that **replaces the day**. A day that comes out exactly double means a second writer',
            'Six alerts: a missing partition, a failed check, a failed task under a Completed flow, a pool that is not ready, a schedule that is off, and a newest day older than 1 day'
          ] },
          { h: 'The coding round: a sensor that survives a crash', items: [
            'The cursor holds **every name that you asked for**, as text. A **set** of names finds the late file 03. The highest name loses it, in all **' + sumOf('high_water', 'runs') + '** runs of the first three checks',
            'The run key is the **file name**. A key that is `None`, or that holds the time, doubled the runs in **' + frac(NK_B) + '** crashes after the runs started. A crash while a tick runs did no harm',
            'The cursor is saved when the tick ends, so a crash before that repeats the tick with the old cursor. Ask only for finished `.json` names, and move the cursor only over the files that you asked for',
            'The checker played the daemon with the rules of `dagster/_daemon/sensor.py`. Dagster did not run'
          ] },
          { h: 'Choose (documentation, not run here)', items: [
            'Start from the question that the team asks most. Tables and freshness point to **Dagster**. Ordinary Python jobs point to **Prefect**. A company that already runs it points to **Airflow**',
            'Check what you can run, who owns it and what a managed product costs. Dagster+, Prefect Cloud, Amazon MWAA and Google Cloud Composer did not run here',
            'Say what ran and what you only read. Airflow did not run in this course'
          ] }
        ]
      }),

      B.recap({
        id: 'm6-recap', n: 6, badge: 'Tool Chooser', color: '#4D7C0F',
        pts: [
          'The plain job, the Dagster assets and the Prefect flows gave the **same revenue**, ' + G.usd(P2.cents) + ' for March 2, because each one called the same `core.py`. A tool changes when code runs and what you can see, not the answer.',
          'No tool does five things for you: it keeps the rules in a plain module, makes a load safe to repeat, reads what is inside a green run, works out the day of a schedule and watches the data.',
          'You choose from the question that the team asks most. Dagster answers which table is fresh, Prefect runs ordinary Python jobs, and Airflow stays where it already runs. Airflow did not run in this course.',
          'You move one DAG at a time: rules into a plain module, the new job into a shadow table, a comparison for each day for a week, then the switch. One writer for each table.',
          'You watch six signals: a missing partition, a failed check, a failed task under a green flow, a pool that is not ready, a schedule that is off and a newest day that is old.',
          'You write a **sensor that survives a crash**: the names that you asked for in the cursor as text, the file name as the run key, only finished files, and a cursor that moves only over the files that you asked for.',
          'You answer the boss round from what ran: **' + QA.length + '** questions on assets, time, trust, flows, deployments and choice.'
        ],
        lines: [
          'I can show that three tools give one number, and say what each one adds.',
          'I can choose a tool for a team, and say what I did not run.',
          'I can plan a move that cannot load a table twice.'
        ]
      })
    ])
  });
})();
