/* Mission 4: the nightly job as a Prefect flow, its states, retries, a cache, a fan-out, a transaction, seven ways to hide a failure and a backfill.
   Every number in the recorded screens comes from js/real.js: what pf_flow.py, pf_lab_retry.py, pf_cache.py, pf_map_txn.py, pf_swallow.py and pf_backfill.py printed with Prefect 3.9.8.
   Prefect Cloud, task runners other than the default, hooks and result storage in a bucket did not run, and the screens that mention them say so. */
(function () {
  var B = LAB.b, G = LAB.get;
  var C = G.counts, X = G.text, n = G.n;
  var FL = G.objs('pf.flow'), PD = G.objs('pf.days'), LR = G.objs('pf.lab_retry'), CA = G.objs('pf.cache'), MP = G.objs('pf.map'), SW = G.objs('pf.swallow'), BK = G.objs('pf.backfill');
  var MT = C('pf_map_txn'), BC = C('pf_backfill'), SH = C('shop'), RE = C('dg_retry'), PT = C('dg_partitions');
  var FLF = FL.filter(function (r) { return r['flow states']; }), FLT = FL.filter(function (r) { return r['task run']; });
  var T4 = FLT.filter(function (r) { return r['task run'] === 'fetch-2026-03-04'; })[0];
  var CF = G.file('pf_flows.py'), CC = G.file('pf_cache.py'), CM = G.file('pf_map_txn.py'), CB = G.file('pf_backfill.py');
  var PF = X('pf_flow').split('\n\n'), PC = X('pf_cache'), PM = X('pf_map_txn').split('\n\n'), PB = X('pf_backfill');
  var SWC = SW.filter(function (r) { return r['flow state'] === 'Completed'; }).length;
  var B1 = BK.slice(1, 8);   /* the seven children of the first backfill */

  function lr(f, r) {
    var x = LR.filter(function (y) { return y.failures === f && y.retries === r; })[0];
    G.expect(x, 'the lab has ' + f + ' failed calls and ' + r + ' retries');
    return x;
  }
  function ca(p, run) {
    var x = CA.filter(function (y) { return y.policy === p && y.run === run; })[0];
    G.expect(x, 'the cache table has ' + p + ' run ' + run);
    return x;
  }
  /* colour the recorded lines that match a pattern, and fail the lint when none does */
  function tint(lines, re, c) {
    var hit = lines.filter(function (l) { return re.test(l.t); });
    G.expect(hit.length >= 1, 'a recorded line matches ' + re);
    hit.forEach(function (l) { l.c = c; });
    return lines;
  }
  function between(code, a, b) { return G.span(code, a, b); }
  function sum(rows, key) { return rows.reduce(function (t, r) { return t + r[key]; }, 0); }

  /* the lessons rely on these facts in the recording */
  G.expect(PF.length === 2 && PM.length === 3, 'pf_flow.py printed two parts and pf_map_txn.py printed three');
  G.expect(FLF.length === 3 && FLF.every(function (r) { return r['flow states'] === 'Pending > Running > Completed'; }), 'three flow runs, each Pending > Running > Completed');
  G.expect(FLT.length === 9 && FLT.filter(function (r) { return r.runs === 1; }).length === 8 && T4.runs === 3 && T4['task states'] === 'Pending > Running > Retrying > Retrying > Completed', 'nine task runs: eight with one run, and fetch of day 4 with three runs and two Retrying states');
  G.expect(PD.length === 3 && PD.every(function (r) { return r.state === 'Completed' && r.orders === SH.per_day && r.cents === SH.day2_cents; }) && PD[1].dups === 1, 'three days, 30 orders and 16,000 cents each, and one repeat on day 3');
  G.expect(LR.length === 20 && lr(2, 2).flow === 'Completed' && lr(2, 2).runs === 3 && lr(3, 2).flow === 'Failed' && lr(3, 2).runs === 3 && lr(3, 2).states === 'Pending > Running > Retrying > Retrying > Failed' && lr(1, 0).states === 'Pending > Running > Failed' && lr(0, 3).runs === 1, 'the retry lab: 2 failures and 2 retries complete in 3 runs, 3 failures and 2 retries fail in 3 runs');
  G.expect(CA.length === 12 && ca('default', 2).code === 'ran' && ca('default', 2).state === 'Completed' && ca('inputs', 2).state === 'Cached' && ca('inputs', 2).code === 'did not run' && ca('inputs+source', 2).state === 'Cached' && ca('no-cache', 2).code === 'ran' && ca('inputs', 3).code === 'ran', 'the cache table: only inputs and inputs+source gave Cached on the second run of day 2');
  G.expect(MT.map_error === 'MappingLengthMismatch' && /'store': 4, 'rows': 30/.test(MT.map_message) && MP.length === 4 && sum(MP, 'cents') === SH.day2_cents && MT.sum === '$160.00' && SH.day2_orders === 30, 'map: four stores against 30 rows fail, and the four store totals add up to the day');
  G.expect(MT.txn_flow === 'Failed' && MT.txn_rows === 0 && MT.txn_tasks[0][0] === 'write-day' && MT.txn_tasks[0][1] === 'RolledBack' && MT.txn_tasks[1][0] === 'confirm-day' && MT.txn_tasks[1][1] === 'Failed', 'transaction: the flow failed, write-day was rolled back, confirm-day failed and no rows are left');
  G.expect(SW.length === 7 && SWC === 4 && SW.every(function (r) { return r['task state'] === 'Failed'; }), 'swallow: seven flows, four of them Completed, and every task run Failed');
  G.expect(BK.length === 10 && BK[0]['flow run'] === 'backfill-all' && BK[8]['flow run'] === 'backfill-repair' && B1.filter(function (r) { return r.state === 'Completed'; }).length === 6 && BC.first === 'Failed' && BC.repair === 'Completed' && BK.filter(function (r) { return r['flow run'] === 'nightly-2026-03-04'; }).map(function (r) { return r.state; }).join() === 'Failed,Completed' && BK.filter(function (r) { return /^nightly-/.test(r['flow run']) && r.state === 'Completed'; }).length === 7, 'backfill: the parent failed, six children completed, and day 4 has a Failed run and a Completed run');
  G.expect(RE.append.rows === 60 && PT.after_backfill === 6 && PT.of === 7, 'mission 3 and mission 2 recorded 60 rows for the retried append, and 6 of 7 partitions after the backfill');

  LAB.addChapter({
    id: 'm4', n: 4, title: 'Prefect flows: states, retries and the failures a flow can hide', short: 'Flows', blurb: 'Write the job as a flow, read its states and find the failures that a flow can hide', minutes: 60,
    focus: ['mon'],
    goals: [
      'Read the **states** of a flow run and of its tasks in the history.',
      'Say what **retries** do in Prefect, and when the flow still fails.',
      'Name the ways a flow ends **Completed** while a task failed.',
      'Explain a **cache key**, and why the default policy never hits across runs.'
    ],
    say: 'This mission writes the nightly job as a Prefect flow, and then breaks it in the ways that Prefect lets through. You will predict seven flows with a failing task. Four of them end Completed.',
    scenes: [
      B.flow({
        id: 'm4-flow', t: 1, src: 'rec', title: 'The states of a Prefect run', g: 'pfstates', legend: true,
        steps: [
          { say: 'A Prefect run moves through **states**, and the server writes every change to its database. This picture shows the states that the recordings wrote. A run that a deployment starts begins in Scheduled (mission 5). Press Next.', focus: ['sch', 'pen', 'run', 'cmp', 'cac', 'fai', 'ret'], cap: 'Every arrow is a state change that gets written down.' },
          { say: 'Step 1. A run is **Pending** when Prefect has picked it up, and **Running** while your code runs. The flows of the recording started here: Pending > Running.', on: ['e2'], focus: ['pen', 'run'], cap: 'Pending, then Running.' },
          { say: 'Step 2. A run that returns ends **Completed**. Each of the three days of the nightly flow, and each of its tasks, wrote Pending > Running > Completed.', on: ['e3'], focus: ['run', 'cmp'], cap: 'A return is Completed.' },
          { say: 'Step 3. A task with no retries that raises ends **Failed** at once. The lab of this mission shows it for 1 failed call and 0 retries.', on: ['e4'], focus: ['run', 'fai'], tags: ['tg_raise'], cap: 'A raised error without retries is Failed.' },
          { say: 'Step 4. A task with retries writes **Retrying** instead. On day 4 the fetch failed twice and wrote ' + T4['task states'] + ', in **' + T4.runs + '** runs.', on: ['e5'], focus: ['run', 'ret'], tags: ['tg_again'], cap: 'One Retrying for each retry.' },
          { say: 'Step 5. After a retry the task ends **Completed**, like the fetch of day 4, or **Failed** when the retries are used up. The retry lab shows both ends.', on: ['e6', 'e7'], focus: ['ret', 'cmp', 'fai'], cap: 'A retry ends one of two ways.' },
          { say: 'Step 6. A **Cached** task did not run its code: it found a stored result with the same cache key. The recording shows the final state Cached in the cache scenes. The arrow from Pending is from the documentation.', on: ['e8'], focus: ['pen', 'cac'], tags: ['tg_hit'], cap: 'Cached means the code did not run.' },
          { say: 'Every arrow is a change that the server wrote down, with a time. That history is what you read when a night goes wrong.', focus: ['sch', 'pen', 'run', 'cmp', 'cac', 'fai', 'ret'], cap: 'The history is the evidence.' }
        ]
      }),

      B.code({
        id: 'm4-code', t: 1, src: 'rec', title: 'pf_flows.py: the same job as a Prefect flow', file: 'pf_flows.py', lang: 'python', code: CF,
        steps: [
          { say: 'The job is three **tasks** and one **flow**. Prefect needs no graph file: the flow is a normal Python function, and the order of the calls is the graph.', lines: [G.at(CF, /^@task\(retries=2/), G.at(CF, /\*\*dropped\}/)] },
          { say: '`@task(retries=2, retry_delay_seconds=0)` makes `fetch` a task with two retries and no wait between them. A real API call needs a wait of seconds. `task_run_name` sets the name that the run list shows, such as `fetch-2026-03-04`.', lines: between(CF, /^@task\(retries=2/, /return shop\.fetch\(day\)/) },
          { say: '`clean` returns the kept rows and a dictionary of what it dropped: rows with no amount and repeated order ids. It calls the same `core.clean` as the plain job and the Dagster assets, so the business rules did not change.', lines: between(CF, /^@task\(task_run_name='clean/, /return core\.clean/) },
          { say: '`load` writes the day with `replace_day`, which deletes the day and inserts it in one transaction, and then saves the revenue row. It is safe to repeat, so a retry of it is safe too (mission 3).', lines: between(CF, /^@task\(task_run_name='load/, /return rev/) },
          { say: '`@flow` makes `nightly` a flow with one **parameter**, `day`. `flow_run_name` names each run, such as `nightly-2026-03-04`. Each task call inside the flow is a task run, and `fetch(day)` runs the task and waits for its result.', lines: between(CF, /^@flow\(name=/, /rows = fetch\(day\)/) },
          { say: 'The flow returns a small dictionary: the day, the count of orders, the cents and what the cleaning dropped. The recording prints these numbers for each day.', lines: between(CF, /return \{'day': day/, /\*\*dropped\}/) }
        ],
        note: 'The programs of this mission ran this file as it is. Only the partner feed and its failures were made up.'
      }),

      B.term({
        id: 'm4-term-flow', t: 1, src: 'rec', title: 'Three days through one flow',
        say: 'I ran the flow for three days. Day 3 repeats an order. On day 4 the partner API fails twice. Then I read every state from the database that Prefect keeps. Press Next.',
        lines: function () { return tint(G.plain(X('pf_flow'), { d: 100 }), /^  fetch-2026-03-04/, 'warn'); },
        after: 'All three flows ended **Completed**, with **' + PD[0].orders + '** orders and **' + n(PD[0].cents) + '** cents each. On day 3 `core.clean` dropped **' + PD[1].dups + '** repeated order. Day 4 is the one to read. The task `fetch-2026-03-04` shows **' + T4.runs + ' runs** and the states `' + T4['task states'] + '`, while the flow shows only `' + FLF[2]['flow states'] + '`. The retries live in the history of the task. The flow never saw them.',
        afterKind: 'tip',
        doneSay: 'The flow says Completed. The task keeps the story of the retries.'
      }),

      B.rows({
        id: 'm4-rows-states', t: 1, src: 'rec', title: 'The state history of three flow runs and nine task runs',
        steps: [
          {
            say: 'These are the three flow runs. Each one went through the same three states. Press Next for the tasks.',
            tabs: [{ layer: 'RECORDED', name: 'The flow runs', c: 'raw', cols: ['flow run', 'states'], rows: FLF.map(function (r) { return [r['flow run'], r['flow states']]; }) }],
            notes: ['A state history is a list of rows in the database, one row for each change, with a time.', 'The flow of day 4 does not show the retries. They are in the task.']
          },
          {
            say: 'These are the nine task runs. Eight of them ran once. The fetch of day 4 ran **' + T4.runs + '** times.',
            tabs: [{ layer: 'RECORDED', name: 'The task runs', c: 'mart', cols: ['task run', 'final state', 'runs', 'states'], rows: FLT.map(function (r) { return [r['task run'], r['task state'], r.runs, r['task states']]; }) }],
            notes: ['The column runs counts the attempts of the task: 1 plus the retries that were used.', 'The task run name is set in the code (`task_run_name`), so the recorded names are the same on every run.']
          }
        ]
      }),

      B.widget({ id: 'm4-lab-retry', kind: 'retrylab', t: 1, src: 'rec', title: 'Lab: failed calls against retries' }),

      B.quiz({
        id: 'm4-q-retry', t: 1, src: 'rec',
        q: 'A task has `retries=2`. The API fails **3** calls in a row. How does the flow end, and how many runs does the task have?',
        opts: [
          { t: '**Failed**, and the task has **' + lr(3, 2).runs + '** runs', fb: '' },
          { t: '**Completed**, because the third call is a retry', fb: 'The third call is the second retry, and it still fails. The call that would have worked is the fourth, and the task allows only 3 attempts.' },
          { t: '**Failed**, and the task has **1** run', fb: 'One run is what `retries=0` gives. With `retries=2` the task made 3 attempts.' },
          { t: '**Completed**, and the task has **4** runs', fb: 'A task never makes more attempts than 1 plus its retries. The fourth call is never made.' }
        ],
        ok: 0,
        why: 'In the lab, 3 failed calls with 2 retries gave `' + lr(3, 2).states + '`: **' + lr(3, 2).runs + '** runs and a Failed flow. A task survives as many failed calls in a row as it has retries.'
      }),

      B.widget({ id: 'm4-lab-swallow', kind: 'swallowlab', t: 1, src: 'rec', title: 'Lab: seven flows, one failing task' }),

      B.bug({
        id: 'm4-bug-swallow', t: 1, q: 'The partner API is down, and this flow ends Completed. Click the line that hides the failure.',
        file: 'nightly.py', lang: 'python',
        code: '@flow(name=\'nightly-orders\')\ndef nightly(day):\n    try:\n        rows = fetch(day)\n    except Exception:\n        return None\n    kept, dropped = clean(rows, day)\n    return load(kept, day)\n',
        bad: [5, 6],
        hint: 'What does the flow do after the task fails? What does Prefect see when the function returns?',
        why: 'Line 5 catches every error, and line 6 returns `None`, so the function ends normally and Prefect marks the flow **Completed**. The task run stays Failed. The recording shows the same: `call-in-try-except` ended Completed with a Failed task.',
        fix: '@flow(name=\'nightly-orders\')\ndef nightly(day):\n    rows = fetch(day)\n    kept, dropped = clean(rows, day)\n    return load(kept, day)\n',
        cheer: 'Let the failure leave the flow, or fail the flow on purpose.'
      }),

      B.order({
        id: 'm4-ord', t: 1, q: 'Put the states of the task `fetch-2026-03-04` in order.',
        items: ['Pending', 'Running', 'Retrying, for the first retry', 'Retrying, for the second retry', 'Completed'],
        why: 'The recorded history is `' + T4['task states'] + '`. The API failed twice, so the task wrote two Retrying states, one for each retry that it used. The third attempt worked, and the task ended Completed after **' + T4.runs + '** runs.'
      }),

      B.code({
        id: 'm4-code-cache', t: 2, src: 'rec', title: 'pf_cache.py: one task, four cache policies', file: 'pf_cache.py', lang: 'python', code: CC,
        steps: [
          { say: 'One cleaning task, made four times with a different **cache policy**. A cache policy says how Prefect builds the **cache key** of a task run. When the key is found in storage, the task does not run: it returns the stored result.', lines: between(CC, /^def make\(/, /return core\.clean/) },
          { say: 'The body of the task adds 1 to `CALLS` each time its code really runs. A cache hit skips the body, so `CALLS` lets the table say ran or did not run.', lines: between(CC, /CALLS\[label\] =/, /return core\.clean/) },
          { say: 'The flow calls the task once, with the feed of the day.', lines: between(CC, /@flow\(name='cache-'/, /return len\(clean/) },
          { say: 'Four settings. `{}` is the **default**. `INPUTS` builds the key from the arguments of the call. `INPUTS + TASK_SOURCE` adds the source code of the task. `NO_CACHE` turns caching off.', lines: between(CC, /^VARIANTS = /, /NO_CACHE\}\)\]/) },
          { say: 'Each setting runs the flow three times: day 2, day 2 again, and day 3. Then the program reads the final state of each task run from the database.', lines: between(CC, /^DAYS = /, /done\.append\(/) }
        ]
      }),

      B.term({
        id: 'm4-term-cache', t: 2, src: 'rec', title: 'Four cache policies, three runs each',
        say: 'Twelve flow runs. Look at the second row of each policy: the same day, run again. Press Next.',
        lines: function () { return tint(G.plain(PC, { d: 130 }), /Cached/, 'warn'); },
        after: 'Read the second run of day 2 in each policy. With `inputs` it was **Cached** and the code **did not run**: the key was the same, so Prefect returned the stored result. Day 3 has other inputs, so it ran. `inputs+source` behaved the same way, and it also reruns when the code of the task changes (documentation). `no-cache` ran every time. The **default** is the surprise: the second run of day 2 **ran again**. The default policy adds the **id of the flow run** to the key (read in the source of Prefect 3.9.8), so a new flow run never finds the result of an older one.',
        afterKind: 'tip',
        doneSay: 'The default never reuses a result across runs. INPUTS does.'
      }),

      B.quiz({
        id: 'm4-q-cache', t: 2, src: 'rec',
        q: 'You run the flow twice for the same day with the **default** cache policy. Did the code of the cleaning task run the second time?',
        opts: [
          { t: 'Yes. The default key includes the id of the flow run, so a new run never reuses a result', fb: '' },
          { t: 'No. The default policy caches by the inputs', fb: 'That is the `INPUTS` policy. The recorded default row says `ran` for the second run of day 2.' },
          { t: 'No, because the inputs and the code are the same', fb: 'The default key has a third part, the id of the flow run, and it changes with every run.' },
          { t: 'It depends on the clock: Prefect keeps results for one hour', fb: 'The recording has no clock. The second run came right after the first, and it still ran.' }
        ],
        ok: 0,
        why: 'The recorded table has `default | 2 | 2026-03-02 | Completed | ran` and `inputs | 2 | 2026-03-02 | Cached | did not run`. The setting that you choose decides which row you get.'
      }),

      B.code({
        id: 'm4-code-map', t: 2, src: 'rec', title: 'pf_map_txn.py: fan out over the stores', file: 'pf_map_txn.py', lang: 'python', code: CM,
        steps: [
          { say: 'The task `store_total` computes the revenue of one store from the rows of the day.', lines: between(CM, /^@task\(task_run_name='store-\{store\}'\)/, /return store, core\.revenue/) },
          { say: '`map` runs the task once for each store and returns a list of futures. `rows=unmapped(rows)` tells Prefect to pass the **same** rows to every call. The flow reads each result with `.result()` and builds a dictionary.', lines: between(CM, /^@flow\(flow_run_name='fan-out'\)/, /return dict/) },
          { say: 'The second flow forgets `unmapped`. `map` then walks through the 30 rows as a second list, next to the list of 4 stores, and the two lengths do not match.', lines: between(CM, /^@flow\(flow_run_name='fan-out-bug'\)/, /return dict/) }
        ]
      }),

      B.term({
        id: 'm4-term-map', t: 2, src: 'rec', title: 'Without unmapped, and with it',
        say: 'First the flow without `unmapped`. Then the flow that works, with the revenue of each store. Press Next.',
        lines: function () { return tint(G.plain(PM[0] + '\n\n' + PM[1], { d: 130 }), /MappingLengthMismatch/, 'err'); },
        after: 'Without `unmapped` the call stopped with **' + MT.map_error + '**: Prefect saw two lists to walk through, **' + MP.length + '** stores and **' + SH.day2_orders + '** rows, and refused to pair them. With `rows=unmapped(rows)` every store task got the whole list. The four totals add up to **' + MT.sum + '**, the same day total as the plain job and the Dagster assets for that day.',
        afterKind: 'tip',
        doneSay: 'map pairs every list that it gets. unmapped marks the one that stays whole.'
      }),

      B.bug({
        id: 'm4-bug-map', t: 2, q: 'This flow fans out over the stores and stops with `MappingLengthMismatch`. Click the line that causes it.',
        file: 'fan_out.py', lang: 'python',
        code: '@flow\ndef fan_out():\n    rows = shop.feed(DAY)\n    futures = store_total.map(shop.STORES, rows=rows)\n    return dict(f.result() for f in futures)\n',
        bad: [4],
        hint: 'What does `map` do with each list that it gets? How long is each list?',
        why: 'Line 4 gives `map` the list of stores and the list of rows. `map` walks through every list that it gets, so the lists must have the same length. The recording says: **' + MP.length + '** stores against **' + SH.day2_orders + '** rows. `unmapped(rows)` says: give every call the whole list.',
        fix: '@flow\ndef fan_out():\n    rows = shop.feed(DAY)\n    futures = store_total.map(shop.STORES, rows=unmapped(rows))\n    return dict(f.result() for f in futures)\n',
        cheer: 'Mark the argument that stays whole.'
      }),

      B.code({
        id: 'm4-code-txn', t: 2, src: 'rec', title: 'pf_map_txn.py: a transaction with an undo', file: 'pf_map_txn.py', lang: 'python', code: CM,
        steps: [
          { say: 'The first task writes the day with `append_day`, which is **not** safe to repeat. `@write_day.on_rollback` registers an undo: delete the rows of the day.', lines: between(CM, /^@task\(task_run_name='write-day'\)/, /DELETE FROM orders_clean/) },
          { say: 'The second task tells the partner that the day arrived. It can fail.', lines: between(CM, /^@task\(task_run_name='confirm-day'\)/, /shop\.confirm\(DAY\)/) },
          { say: 'The flow puts both tasks in one `transaction()`. When a task in the transaction fails, Prefect runs the rollback hooks of the tasks that already finished.', lines: between(CM, /^@flow\(flow_run_name='with-transaction'\)/, /confirm_day\(\)/) },
          { say: 'The program makes `confirm` fail once, runs the flow, and then counts the rows of the day in the warehouse.', lines: between(CM, /^shop\.set_faults\(\{'confirm '/, /warehouse\.rows_in\(con, DAY\)\)\)/) }
        ]
      }),

      B.term({
        id: 'm4-term-txn', t: 2, src: 'rec', title: 'The confirmation fails, and the write is undone',
        say: 'Same failure as in mission 3: the write works, and the confirmation fails. This time the two tasks are in a transaction. Press Next.',
        lines: function () { return [{ c: 'cmd', t: '$ python pf_map_txn.py', d: 350 }, { c: 'dim', t: '(the fan-out printed first, then this)', d: 120 }].concat(G.plain(PM[2], { d: 150 })); },
        after: 'The flow ended **' + MT.txn_flow + '**. `write-day` ended **' + MT.txn_tasks[0][1] + '** and `confirm-day` ended **' + MT.txn_tasks[1][1] + '**. The rollback hook deleted the day, so the warehouse holds **' + MT.txn_rows + '** rows for it. Compare mission 3: the retried append left **' + RE.append.rows + '** rows and said `SUCCESS`. Here the failure is visible and the table is clean. The price is a failed flow that you run again. The undo is code that **you** write: Prefect calls it, and the SQL inside is yours.',
        afterKind: 'tip',
        doneSay: 'A rollback hook is an undo that you write.'
      }),

      B.quiz({
        id: 'm4-q-txn', t: 2, src: 'rec',
        q: 'After the transaction rolled back, how many rows does the warehouse hold for the day?',
        opts: [
          { t: '**' + MT.txn_rows + '**: the rollback hook deleted the rows that `write-day` had written', fb: '' },
          { t: '**' + SH.day2_orders + '**: the write task completed, so its rows stay', fb: 'The task did complete, and then a later task in the same transaction failed. Prefect ran the rollback hook, and the hook deleted the day.' },
          { t: '**' + RE.append.rows + '**: the write ran twice', fb: 'That is the result of the retried append of mission 3, where nothing undid the first write. Here the flow had no retry.' },
          { t: '**' + (SH.day2_orders + 1) + '**: the repeated order of the feed is still there', fb: 'The feed of day 2 holds ' + SH.day2_orders + ' rows with no repeat. The repeat is on day 3.' }
        ],
        ok: 0,
        why: 'The recorded run printed `rows for 2026-03-02 in the warehouse after the rollback: ' + MT.txn_rows + '`, with `write-day` RolledBack and `confirm-day` Failed.'
      }),

      B.code({
        id: 'm4-code-bf', t: 2, src: 'rec', title: 'pf_backfill.py: a backfill is a flow that calls a flow', file: 'pf_backfill.py', lang: 'python', code: CB,
        steps: [
          { say: 'A **backfill** in Prefect is an ordinary flow that calls the nightly flow once for each day. `return_state=True` gives back the state of each child run and raises nothing, so one failed day does not stop the loop.', lines: between(CB, /^@flow\(flow_run_name='backfill-\{label\}'\)/, /states = \[nightly/) },
          { say: 'After the loop the parent collects the days whose run failed. If there are any, it raises, so the **parent** ends Failed. The days after the failed one have already run.', lines: between(CB, /failed = \[/, /return len\(days\)/) },
          { say: 'The program makes the API fail 5 times on day 4 and runs the backfill for all 7 days. Then it clears the faults and runs a second backfill for day 4 only.', lines: between(CB, /^shop\.set_faults\(\{'2026-03-04': 5\}\)/, /print\('backfill-repair/) }
        ]
      }),

      B.term({
        id: 'm4-term-bf', t: 2, src: 'rec', title: 'A backfill with one failed day, and its repair',
        say: 'Seven days, one of them fails. Then the repair for that day. Press Next and read the list of flow runs at the end.',
        lines: function () { return G.plain(PB, { d: 120 }); },
        after: 'The parent `backfill-all` ended **' + BC.first + '**, and so did the child `nightly-2026-03-04`. The children for **March 5, 6 and 7** ran after it and **Completed**: the parent kept going, and raised at the end because I wrote it that way. `backfill-repair` called the flow for day 4 only and **' + BC.repair + '**. The list now holds **two** flow runs named `nightly-2026-03-04`, one Failed and one Completed. Prefect keeps no list of partitions (documentation). To know which days are done, you read the runs or you keep a list yourself.',
        afterKind: 'tip',
        doneSay: 'A backfill is your own loop. The list of finished days is yours too.'
      }),

      B.cmp({
        id: 'm4-cmp-repair', t: 2, src: 'rec', title: 'Repairing one failed day: Dagster and Prefect',
        say: 'The same failure, one bad day in seven, in both tools. Press Next to read the rows.',
        cols: ['Question', 'Dagster', 'Prefect'],
        hl: 2,
        rows: [
          ['What is the unit of work?', 'A partition of an asset', 'A flow run that takes a day as a parameter'],
          ['Who lists the missing days?', 'The instance: ' + PT.after_backfill + ' of ' + PT.of + ' partitions, and `' + PT.missing_before + '` named as missing', 'Nobody. You read the list of runs, or keep your own list'],
          ['What does the repair run?', 'One run of the missing partition', 'One run of the flow for that day'],
          ['What does the history show?', 'One materialization for each partition', 'Two runs named `nightly-2026-03-04`: one Failed, one Completed']
        ],
        steps: [
          { upto: 2, say: 'The unit of work decides who keeps the list. A partition is a key that Dagster stores. A flow run is a run of code with a parameter, and Prefect keeps the runs but no list of days.' },
          { upto: 4, say: 'The repair is the same in both: run only the missing day. The load must be safe to repeat in both, because a rerun of a day that half worked must not double it.' }
        ]
      }),

      B.decide({
        id: 'm4-dec-cache', t: 2, src: 'rec', title: 'Decision: should the fetch task be cached?',
        scenario: 'The nightly flow failed at 02:00, and you rerun it at 08:00. `fetch` calls the partner API for one day. Sometimes the partner corrects a day a few hours after it first sent it. A rerun is slow because the API is slow. What do you cache?',
        opts: [
          { t: 'Do not cache `fetch`. Cache `clean` with `INPUTS`, because it depends only on its inputs', d: 'A rerun calls the API again and gets the corrected day. `clean` returns the stored result only when it gets the same rows as before. In the recording `INPUTS` gave Cached for the same input and ran for a new day.', lose: 'A fix in the code of `clean` is not part of the key. Add `TASK_SOURCE` to the policy, or the old result survives the fix.' },
          { t: 'Cache `fetch` with `INPUTS`: the key is the day', d: 'A rerun does not call the API again, so it is fast.', lose: 'The key holds only the day. A corrected day has the same key, so the rerun returns the first answer and the correction never arrives. In the recording `INPUTS` returned Cached and the code did not run.' },
          { t: 'Keep the default and cache nothing', d: 'The default key includes the id of the flow run, so a new run never reuses a result. The recorded default ran on the second run.', lose: 'There is no harm and no saving: every rerun does all the work again, and the rerun at 08:00 is slow.' },
          { t: 'Cache every task with `INPUTS`', d: 'The fastest rerun.', lose: 'The task that writes the table is skipped too, because its inputs are the same. A table that was changed in between is not written again, and the run says Cached.' }
        ],
        pick: 0,
        why: 'A cache is right for a task that is a pure function of its inputs. It is wrong for a task that reads a source that can change, or that writes a table, because a cache hit means that the code did not run. Keep the key as small as the truth allows: inputs for a pure function, inputs plus source when the code changes.',
        when: 'If the partner promises that a day never changes, caching `fetch` with an expiration time is safe, and it saves one call for each rerun (documentation).'
      }),

      B.incident({
        id: 'm4-inc-swallow', t: 2, src: 'rec', title: 'Incident: the flow for March 4 is Completed, and the day is missing', time: '08:15',
        alert: '**The table has no rows for March 4, and the flow run for that night is Completed.** The flow calls `fetch.submit(day).wait()` and goes on. The partner API was down from 01:50 to 03:10, and `fetch` has no retries.',
        clues: ['The flow run `nightly-2026-03-04` is **Completed**', 'The task run `fetch-2026-03-04` is **Failed**', 'The flow waits with `.wait()`, which returns when the task is finished and raises nothing (recorded: `submit-and-wait` ended Completed with a Failed task)', 'The retries of `fetch` are **0**'],
        opts: [
          { t: 'Read the result of every submitted task, so that a failure fails the flow. Add retries with a delay to `fetch`, and rerun March 4', fb: '' },
          { t: 'Add `retries=3` to `fetch` and leave the flow as it is', fb: 'Three retries with no delay cover a few seconds, and the outage lasted 80 minutes. When the retries run out the flow would still end Completed, because nothing reads the result.' },
          { t: 'Catch the error in the flow and send an e-mail', fb: 'A `try/except` around the call also leaves the flow Completed (recorded: `call-in-try-except`). The e-mail helps, and the state is still green.' },
          { t: 'Look at the Completed flows each morning', fb: 'It works until the person is on holiday. The state of the flow should tell the truth by itself.' }
        ],
        best: 0,
        why: 'The recording has this incident in two flows: `submit-and-forget` and `submit-and-wait` both ended Completed while the task run was Failed. `submit-and-read-result` ended Failed, because `.result()` raises the error. The lasting fix is that the state of the flow follows the state of the work. The retries with a delay cover a short outage, and the rerun of the day is safe because `load` replaces the day.',
        checks: [
          ['Open the task runs of the flow', 'A Completed flow with a Failed task is the whole story. The list of flows does not show it.'],
          ['Read how the flow calls the task', 'A `submit` that is never read, a `.wait()`, a `try/except` that returns, or a returned text hide the failure.'],
          ['Rerun March 4', 'The load deletes the day before it inserts, so the rerun is safe.'],
          ['Change the flow', 'Call the task directly, or read `.result()` of every future, and alert on failed task runs as well.']
        ],
        tell: 'March 4 is missing because the fetch failed during the outage and the flow waited for the task without reading its result, so the flow ended Completed. I am rerunning the day now. Then I will make the flow read every result, add retries with a delay to the fetch, and alert on failed task runs.',
        prevent: ['Read the **result** of every submitted task, or return its state', 'Alert on a **failed task run** as well as on a failed flow', 'Test the flow with a failing task and assert that the flow fails']
      }),

      B.talk({
        id: 'm4-talk-docs', t: 3, src: 'docs', title: 'More about Prefect flows: documentation',
        say: 'Four points that matter once flows grow. None of them ran in the recordings, so all of it comes from documentation. Press Next for each.',
        items: [
          ['Task runners and submit', 'Calling a task runs it and waits for it. `submit` hands the call to a **task runner**, which runs it in a thread by default and returns a future. Other runners send tasks to Dask or Ray. The recordings called tasks directly, except in the seven swallowed failures.', 'submit returns a future at once.', 'think'],
          ['Results and storage', 'A cache hit needs a stored result. Prefect keeps results in result storage, a folder by default, and you can point it at a bucket. A task that returns a large table is a reason to store a reference and not the table.', 'A cache needs a stored result.', 'think'],
          ['Hooks', 'A task or a flow can run a function when its state changes: on failure, on completion, or when it starts to run. A flow can also react to a cancellation and to a crash. A hook on failure is a good place to send an alert. It does not replace the rule that a flow must fail when its work fails.', 'A hook alerts. It does not fix the state.', 'happy'],
          ['Retry delay and jitter', '`retry_delay_seconds` can be a list such as `[10, 60, 300]`, so each retry waits longer. A jitter factor adds some randomness, so that many runs do not retry in the same second. The recordings used 0 seconds, so that the programs ran fast.', 'Wait longer each time.', 'cheer']
        ],
        cols: 2
      }),

      B.qa({
        id: 'qa-pf-states', t: 1, tag: 'Prefect', secs: 90,
        q: 'What states does a Prefect run go through, and where do you read them?',
        pts: ['Pending, then Running, then Completed or Failed', 'A task with retries writes Retrying for each retry', 'Cached means the code did not run', 'The server stores every change in its database'],
        short: 'A run of a flow or of a task is **Pending** when Prefect has picked it up, **Running** while the code runs, and then **Completed** or **Failed**. Other names mark special paths: **Retrying** for a retry, **Cached** when a stored result was reused, and **RolledBack** when a transaction undid a task. The server writes every change to its database, so the history of a run is a list of rows with a time. In my recording each of the **' + FLF.length + '** flows went Pending > Running > Completed. The task `fetch-2026-03-04` went `' + T4['task states'] + '` and counted **' + T4.runs + '** runs, because the partner API failed twice. The flow history did not show it. I read states in the screen of the server, and in a test I query the database. I alert on the state of the **task** when it matters, since the state of the flow can stay green.',
        fu: [['Is Retrying the same as Running?', 'It is a running state with its own name. The recorded history has one Retrying row for each retry, and no Running row after the first.'], ['Where is the history?', 'In the database of the Prefect server. The recordings used SQLite, and a production server uses Postgres (documentation).']],
        trap: 'Saying that a Completed flow means that every task worked. Four of the seven flows in my lab ended Completed with a Failed task.',
        real: 'Describe how you found the cause of a run that had retried several times.'
      }),

      B.qa({
        id: 'qa-pf-swallow', t: 1, tag: 'Prefect', secs: 90,
        q: 'How can a Prefect flow end Completed when a task failed, and how do you prevent it?',
        pts: ['The state follows what the function does', 'A caught error does not reach the flow', 'submit without result never raises', 'Read the result or return the state'],
        short: 'Prefect marks a flow **Failed** when its function raises, and **Completed** when it returns. A failed task fails the flow only when the error reaches the flow. In my lab of seven flows with a failing task, **' + SWC + '** ended Completed. A `try/except` that returns `None` swallowed the error. `submit` without reading the result never saw it. `submit(...).wait()` waits for the final state and does not raise. Returning the **name** of the state returns a text, which is only a value. The **' + (SW.length - SWC) + '** flows that ended Failed let the error through: a plain call, `.result()` on the future, and returning the state itself. In all ' + SW.length + ' the task run was Failed. I prevent it in three ways: I call tasks directly where I can, I read `.result()` of every submitted task, and I alert on failed task runs as well as on failed flows.',
        fu: [['Is that a bug in Prefect?', 'No. A flow is Python code, and the state follows what the code does. The risk is a habit, such as catching every exception.'], ['What about a task that returns an error object?', 'The same as a text: a returned value is a value. Raise, or return the state.']],
        trap: 'Treating the state of the flow as the health of the data. It is the exit status of a function.',
        real: 'Tell about a job that reported success while a step failed, and how you changed it.'
      }),

      B.qa({
        id: 'qa-pf-retry', t: 1, tag: 'Prefect', secs: 90,
        q: 'How do retries work in Prefect, and when does the task still fail?',
        pts: ['retries is the number of extra attempts', 'One Retrying state for each retry that was used', 'It fails when the failed calls exceed the retries', 'The step must be safe to repeat'],
        short: '`retries=2` allows **2** extra attempts, so a task makes at most **3**. Each retry that is used writes one `Retrying` state. In my lab of **' + LR.length + '** flow runs the rule held every time: the task made the smaller of the failed calls and the retries, plus one, runs, and it ended Completed only when the failed calls did not exceed the retries. With 2 failed calls and 2 retries it completed in **' + lr(2, 2).runs + '** runs. With 3 failed calls and 2 retries it ended Failed, also in **' + lr(3, 2).runs + '** runs, and so did the flow. `retry_delay_seconds` sets the wait between attempts. I used 0 so that the programs ran fast, and a real API call needs seconds. The step must be safe to repeat. My `load` task deletes the day before it inserts, so a retry cannot double the data.',
        fu: [['Can the flow have retries too?', 'Yes. A flow retry runs the flow again, so every task in it runs again. Task retries are the finer tool (documentation, not run here).'], ['What do you not retry?', 'A failure that a person must fix, such as a wrong password or a column that was renamed.']],
        trap: 'Setting a large number of retries. Ten attempts at an API that is down only hide the outage for longer.',
        real: 'Tell about a retry that fixed a problem, and one that made it worse.'
      }),

      B.qa({
        id: 'qa-pf-cache', t: 2, tag: 'Prefect', secs: 90,
        q: 'How does task caching work in Prefect 3, and what is the default?',
        pts: ['A cache policy builds a cache key', 'A key that is found returns the stored result', 'The default key includes the run id', 'INPUTS caches across runs, and can serve old data'],
        short: 'A **cache policy** builds a **cache key** for each task run from parts such as the inputs, the source of the task and the id of the flow run. When the key is found in result storage, the task ends **Cached** and its code does not run. My recording ran the cleaning task for day 2, day 2 again and day 3. With `INPUTS`, the second run of day 2 was **Cached** and did not run, and day 3 ran. With the **default** policy the second run of day 2 ran again, because the default key includes the id of the flow run, so a new run never reuses an older result. `NO_CACHE` always ran. I use `INPUTS` on a task that is a pure function of its inputs, such as cleaning. I do not use it on a task that reads a source that changes: a corrected day has the same inputs and returns the old answer.',
        fu: [['How do you expire a cache?', 'With a cache expiration time on the task (documentation, not run here).'], ['Why add TASK_SOURCE?', 'So that a change in the code of the task changes the key. Otherwise an old result can survive a fix.']],
        trap: 'Caching a task that fetches data by day. The key holds only the day, so a correction never arrives.',
        real: 'Tell about a cache that served old data, and how you found out.'
      }),

      B.qa({
        id: 'qa-pf-backfill', t: 2, tag: 'Prefect', secs: 90,
        q: 'How do you backfill in Prefect, and how does it differ from Dagster?',
        pts: ['A parent flow calls the flow for each day', 'Return the states and raise at the end', 'No list of partitions: you read the runs', 'Repair by calling the flow for the missing day only'],
        short: 'In Prefect I write the backfill as a flow that calls the nightly flow for each day. I use `return_state=True`, so a failed day does not stop the loop, and at the end I raise if any day failed. In my recording day 4 failed, days 5 to 7 still ran, and the parent ended **Failed**. Then I ran a second backfill for the single failed day, and it **Completed**. The difference with Dagster is the list. Dagster kept **' + PT.after_backfill + ' of ' + PT.of + '** partitions and named `' + PT.missing_before + '` as missing. Prefect keeps no list of partitions (documentation). The list of flow runs held two runs named `nightly-2026-03-04`, one Failed and one Completed, so I would read it or keep my own table of finished days. In both tools the load must be safe to repeat.',
        fu: [['Can the days run in parallel?', 'Yes, with submitted subflows or several workers on a work pool (documentation, not run). The recording ran the days one after another.'], ['Is there a built-in backfill?', 'The recording used a parent flow. A script that creates one run for each day is the other usual way. Both are your code.']],
        trap: 'Saying that a failed parent flow means that every day failed. In my recording the parent ended Failed while **' + B1.filter(function (r) { return r.state === 'Completed'; }).length + '** of its **' + B1.length + '** children Completed.',
        real: 'Tell about a backfill that failed partway, and how you tracked the days that were done.'
      }),

      B.recap({
        id: 'm4-recap', n: 4, badge: 'Flow Writer', color: '#BE185D',
        pts: [
          'A Prefect run writes a history of **states**: Pending > Running > Completed. A retry writes **Retrying**, and the fetch of day 4 counted **' + T4.runs + '** runs.',
          'A task survives as many failed calls in a row as it has **retries**. In the lab, 3 failed calls with 2 retries ended Failed in **' + lr(3, 2).runs + '** runs.',
          '**' + SWC + '** of **' + SW.length + '** flows with a failing task ended **Completed**. Read the result of every submitted task, or return its state.',
          'The default cache policy includes the **id of the flow run**, so the second run of a day ran again. `INPUTS` gave **Cached** and skipped the code.',
          'A transaction with an undo left **' + MT.txn_rows + '** rows after a failed confirmation, and a backfill is a flow that calls a flow for each day.'
        ],
        lines: [
          'I can read the state history of a flow and its tasks.',
          'I can say why a flow ends Completed while a task failed, and how to prevent it.',
          'I can explain what a cache key is, and why the default never hits across runs.'
        ]
      })
    ]
  });
})();
