/* Mission 1: Dagster assets, the event log, the stored values and the selection of what to run.
   Every number in the recorded screens comes from js/real.js: what dg_assets.py, dg_materialize.py and dg_select.py printed with Dagster 1.13.34.
   The multiprocess executor, the web server, the asset catalog and production IO managers did not run, and the screens that mention them say so. */
(function () {
  var B = LAB.b, G = LAB.get;
  var C = G.counts, X = G.text, n = G.n;
  var DM = C('dg_materialize'), SE = C('dg_select'), SH = C('shop');
  var EV = G.table('dg.events'), ST = G.table('dg.storage'), SELT = G.objs('dg.select');
  var CODE = G.file('dg_assets.py');
  var NODES = { raw_orders: 'raw_orders', raw_stores: 'raw_stores', clean_orders: 'clean_orders', store_dim: 'store_dim', daily_revenue: 'daily_revenue', revenue_report: 'revenue_report' };

  function count(ev) { return EV.rows.filter(function (r) { return r[0] === ev; }).length; }
  function bytes(a) { return G.row('dg.storage', a).bytes; }
  function sel(inst, s) {
    var r = SELT.filter(function (x) { return x.instance === inst && x.selection === s; })[0];
    G.expect(r, 'the recording has ' + inst + ' ' + s);
    return r;
  }
  /* the recorded lines of dg_select.py for some selections, as terminal lines */
  function selLines(inst, list) {
    var all = X('dg_select').split('\n'), pick = [];
    list.forEach(function (s) {
      var l = all.filter(function (x) { return x.indexOf('select: ' + inst + ' | ' + s + ' |') === 0; });
      G.expect(l.length === 1, 'one recorded line for ' + inst + ' ' + s);
      pick.push(l[0]);
    });
    return [{ c: 'cmd', t: '$ python dg_select.py   # ' + pick.length + ' of the ' + SE.runs + ' lines', d: 350 }].concat(G.plain(pick.join('\n'), { d: 160 }));
  }
  /* the first line of a function, with its decorator, and its last line */
  function fn(name, endRe) {
    var a = G.at(CODE, new RegExp('^def ' + name + '\\(')) - 1;
    return [a, G.span(CODE, new RegExp('^def ' + name + '\\('), endRe)[1]];
  }

  /* the lessons rely on these facts in the recording */
  G.expect(EV.rows.length === DM.events && DM.events === 23, 'one run of the six assets and the check logged 23 events');
  G.expect(count('ASSET_MATERIALIZATION') === 6 && count('STEP_SUCCESS') === 7 && count('STEP_START') === 7 && count('ASSET_CHECK_EVALUATION') === 1, 'six materializations, one check, seven steps');
  G.expect(bytes('raw_orders') === bytes('clean_orders') && bytes('revenue_report') < bytes('store_dim'), 'cleaning dropped nothing on day 2, so the two stored lists are equally large');
  G.expect(DM.metadata.clean_orders.rows === 30 && DM.metadata.clean_orders.duplicates === 0 && DM.metadata.clean_orders.null_amount === 0 && DM.metadata.daily_revenue.cents === 16000, 'day 2 is clean: 30 rows and 16000 cents');
  G.expect(sel('warm', 'clean_orders*').ran.length === 3 && sel('warm', '*clean_orders').ran.length === 2 && sel('warm', '*clean_orders*').ran.length === 4 && sel('warm', 'clean_orders').ran.length === 1, 'warm selections of clean_orders run 3, 2, 4 and 1 assets');
  G.expect(sel('empty', 'clean_orders').ran.length === 0 && sel('empty', 'raw_orders*').ran.length === 2 && sel('empty', '*daily_revenue').ran.length === 5 && sel('empty', '*daily_revenue').status === 'SUCCESS', 'on an empty instance a plain name fails, a downstream name fails after two assets, and *daily_revenue runs five');
  G.expect(SELT.filter(function (r) { return r.status === 'FAILURE'; }).every(function (r) { return r.instance === 'empty'; }) && SE.failures === 14 && SE.runs === 48, 'all 14 failures are on the empty instance, out of 48 runs');

  LAB.addChapter({
    id: 'm1', n: 1, title: 'Dagster assets: a graph of things that should exist', short: 'Assets', blurb: 'Write the nightly job as six assets and read its run', minutes: 45,
    focus: ['stg'],
    goals: [
      'Say what an **asset** is, and how Dagster finds the order of the steps from the arguments of your functions.',
      'Read an **event log**: which event says that an asset was written, and where its numbers are kept.',
      'Say where the **value of an asset** is stored, and why a step cannot start when its input was never stored.',
      'Choose a **selection** (`a`, `a*`, `*a`, `*a*`) that rebuilds what a fix touched and nothing else.'
    ],
    say: 'This mission turns the nightly job into six Dagster assets. I ran them on the made-up Brewline orders and wrote down every event. You will read the log, find the stored values, and then break a run on purpose by selecting an asset that has no input.',
    scenes: [
      B.flow({
        id: 'm1-flow', t: 1, src: 'rec', title: 'Six assets and one check', g: 'assets', legend: true,
        steps: [
          { say: 'This is the nightly job as **six assets**. An asset is a thing that should exist: a table, a file or a report. You write one Python function for each, and Dagster draws the graph. Press Next.', focus: ['raw_orders', 'raw_stores', 'clean_orders', 'store_dim', 'daily_revenue', 'revenue_report'], cap: 'One function for each thing that should exist.' },
          { say: 'Two assets read nothing. `raw_orders` calls the partner API for the day and `raw_stores` reads the list of stores. They are the sources of the graph.', focus: ['raw_orders', 'raw_stores'], tags: ['tg_src'], cap: 'A source has no inputs.' },
          { say: 'Step 1. `clean_orders` reads `raw_orders`, and `store_dim` reads `raw_stores`. You never draw these arrows. The argument of the function is named like the asset that it reads, and Dagster connects the two.', on: ['e1', 'e2'], focus: ['raw_orders', 'clean_orders', 'raw_stores', 'store_dim'], cap: 'The name of the argument is the arrow.' },
          { say: 'Step 2. `daily_revenue` takes two inputs, `clean_orders` and `store_dim`. It waits for both, and it is the only asset that writes SQL.', on: ['e3', 'e4'], focus: ['clean_orders', 'store_dim', 'daily_revenue'], tags: ['tg_wh'], cap: 'Two inputs: it waits for both.' },
          { say: 'Step 3. `revenue_report` reads `daily_revenue` and returns one line of text. That is the whole graph.', on: ['e5'], focus: ['daily_revenue', 'revenue_report'], cap: 'One line of text at the end.' },
          { say: 'The **check** `no_repeated_order_ids` belongs to `clean_orders`. It is not a seventh asset. Mission 3 records what a failing check does to a run.', focus: ['clean_orders'], tags: ['tg_check'], cap: 'A check is attached to an asset.' }
        ]
      }),

      B.code({
        id: 'm1-code', t: 1, src: 'rec', title: 'dg_assets.py: the six assets in code', file: 'dg_assets.py', lang: 'python', code: CODE,
        steps: [
          { say: 'This is the whole definition of the job. First the imports, the day (fixed for now) and a **resource**: the `Warehouse`. A resource is something that an asset uses but does not make. Mission 3 returns to it.', lines: G.span(CODE, /^import dagster/, /return warehouse\.connect/) },
          { say: '`@dg.asset` turns a function into an asset named like the function. `raw_orders` has no arguments, so it reads no other asset. `retry_policy` says: if the function raises, try again up to 2 times. Mission 3 records it.', lines: fn('raw_orders', /return shop\.fetch\(DAY\)/) },
          { say: '`raw_stores` is the second source. The decorator and the name are all that Dagster needs.', lines: fn('raw_stores', /return shop\.stores/) },
          { say: '`clean_orders` has an argument named `raw_orders`. That argument **is** the dependency. `add_output_metadata` attaches numbers to the run: the rows that were kept and the rows that were dropped.', lines: fn('clean_orders', /return kept/) },
          { say: 'An **asset check** is a function that tests an asset. `blocking=True` means that the assets after `clean_orders` wait for it. This check passes when no order id appears twice.', lines: G.span(CODE, /^@dg\.asset_check/, /metadata=\{'rows': len\(ids\)\}\)/) },
          { say: '`store_dim` turns the list of stores into a dictionary from store to region.', lines: fn('store_dim', /return \{r\['store'\]/) },
          { say: '`daily_revenue` has two asset arguments and one resource. It sums the day, deletes the day from the warehouse table and inserts one row. Deleting first makes a second run write the same row, not a second one.', lines: fn('daily_revenue', /return \{'day': DAY/) },
          { say: '`revenue_report` reads `daily_revenue` and builds one line of text with the total and the best region.', lines: fn('revenue_report', /core\.dollars\(daily_revenue\['cents'\]\), top\[0\]\)/) },
          { say: 'The last lines gather everything in one **`Definitions`** object. Dagster loads this object to find the assets, the checks and the resources.', lines: G.span(CODE, /^ASSETS = /, /resources=\{'warehouse': Warehouse\(\)\}\)/) }
        ],
        note: 'The day is a constant for now. That is a flaw, and the bug hunt later in this mission finds it.'
      }),

      B.term({
        id: 'm1-term-run', t: 1, src: 'rec', title: 'The six assets, run once', g: 'assets',
        say: 'I materialized the six assets and the check in one run, then printed the event log that Dagster stored. Press Next and watch the diagram follow the log.',
        lines: function () { return G.drive(G.plain(X('dg_materialize'), { d: 110 }), NODES); },
        after: 'The run wrote **' + DM.events + '** events. Each of the **7** steps has `STEP_START` and `STEP_SUCCESS`. The **6** assets also have an `ASSET_MATERIALIZATION`, and the check has an `ASSET_CHECK_EVALUATION`. The check ran after `store_dim` and before `daily_revenue`, because `daily_revenue` waits for it. The steps ran one after another in this process. The last lines show the stored values and the text that `revenue_report` returned.',
        afterKind: 'tip',
        doneSay: 'One run, seven steps, six assets written. The log is the record.'
      }),

      B.rows({
        id: 'm1-rows-meta', t: 1, src: 'rec', title: 'The numbers that an asset attaches to its run',
        steps: [
          {
            say: '`clean_orders` called `add_output_metadata`. The numbers are now part of its materialization event, next to the name of the asset. Nobody has to read the table to learn that the day was clean.',
            tabs: [{
              layer: 'RECORDED', name: 'Metadata of clean_orders on 2026-03-02', c: 'raw',
              cols: ['key', 'value'],
              rows: Object.keys(DM.metadata.clean_orders).map(function (k) { return [k, DM.metadata.clean_orders[k]]; })
            }],
            notes: ['This day had **' + SH.day2_orders + '** orders and nothing to drop: **0** with no amount and **0** repeated. Mission 2 runs the days where the feed has a problem, and the numbers change.']
          },
          {
            say: '`daily_revenue` attached the number of orders and the total in cents. The total is **' + G.usd(DM.metadata.daily_revenue.cents) + '**. Cents are integers, so a sum never drifts.',
            tabs: [{
              layer: 'RECORDED', name: 'Metadata of daily_revenue on 2026-03-02', c: 'stg',
              cols: ['key', 'value'],
              rows: Object.keys(DM.metadata.daily_revenue).map(function (k) { return [k, DM.metadata.daily_revenue[k]]; })
            }],
            notes: ['`revenue_report` returned the line **' + DM.report + '**. A person reads that line. A check or a sensor reads the numbers above.']
          }
        ]
      }),

      B.rows({
        id: 'm1-rows-storage', t: 1, src: 'rec', title: 'Where the values went',
        steps: [
          {
            say: 'Each asset returned a Python value: a list of orders, a dictionary, a number of cents, a line of text. Dagster stored every one in a file named like the asset. These are the sizes that I read back after the run.',
            tabs: [{
              layer: 'RECORDED', name: 'storage/ in the Dagster instance', c: 'mart',
              cols: ST.cols,
              rows: ST.rows
            }],
            notes: ['`raw_orders` and `clean_orders` are both **' + n(bytes('raw_orders')) + '** bytes: cleaning dropped nothing on this day, so the two lists are the same size.']
          },
          {
            say: 'The part of Dagster that writes and reads these files is the **IO manager**. The default one pickles the returned value to the instance folder. The next asset does not receive the value from memory. It **loads it from storage**. Keep that in mind: the next lessons show what happens when the file is not there.',
            tabs: [{
              layer: 'FROM THE CODE', name: 'What reads these files', c: 'stg',
              cols: ['asset', 'is read by'],
              rows: [['raw_orders', 'clean_orders'], ['raw_stores', 'store_dim'], ['clean_orders', 'daily_revenue'], ['store_dim', 'daily_revenue'], ['daily_revenue', 'revenue_report'], ['revenue_report', 'nobody: the last asset']]
            }],
            notes: ['On a real project an IO manager writes Parquet files or tables in a store that every machine can reach. The default one is meant for a laptop (documentation, not run here).']
          }
        ]
      }),

      B.cmp({
        id: 'm1-words', t: 1, src: 'docs', title: 'Dagster words that this course uses',
        say: 'Nine words cover most of a first Dagster project. Press Next to read them in three groups.',
        cols: ['Word', 'What it is', 'In the Brewline job'],
        hl: 2,
        rows: [
          ['Asset', 'A thing that should exist, made by one Python function', '`raw_orders`, `clean_orders`, `daily_revenue` and three more'],
          ['Materialization', 'One run of an asset, and the record that it wrote something', 'An `ASSET_MATERIALIZATION` event with its metadata'],
          ['Asset check', 'A test that is attached to an asset and runs with it', '`no_repeated_order_ids` on `clean_orders`'],
          ['Resource', 'Something that an asset uses but does not make', '`Warehouse`, the connection to the SQLite file'],
          ['IO manager', 'The part that stores the value of an asset and loads it for the next one', 'The default one made the six files of `storage/`'],
          ['Definitions', 'The one object that lists assets, checks, jobs, schedules, sensors and resources', 'The last lines of `dg_assets.py`'],
          ['Op and job', 'An op is a function that is not an asset. A job runs a chosen set of assets or ops', 'Mission 2 defines the nightly job'],
          ['Code location', 'The Python module that Dagster loads to find a `Definitions` object', 'The file `dg_assets.py`'],
          ['Instance', 'The database and the storage that hold runs, events and stored values', 'A folder with SQLite files, in this course']
        ],
        steps: [
          { upto: 3, say: 'Asset, materialization and check are the words of the picture. You declare assets, a run materializes them, and a check tests one.' },
          { upto: 6, say: 'Resource, IO manager and Definitions are the words of the wiring: what an asset uses, where its value goes, and where Dagster finds all of it.' },
          { upto: 9, say: 'Op and job, code location and instance are the words of running it. They matter more in missions 2 and 3, where you schedule a job and read what the instance holds.' }
        ]
      }),

      B.cmp({
        id: 'm1-units', t: 2, src: 'docs', title: 'Task first or asset first',
        say: 'Airflow and Prefect describe the steps to run. Dagster describes the things that should exist. Press Next to read what changes.',
        cols: ['Question', 'Task first: Airflow tasks, Prefect tasks, Dagster ops', 'Asset first: Dagster assets'],
        hl: 2,
        rows: [
          ['What you list', 'The steps to run, in order', 'The things that should exist, and what each one reads'],
          ['The picture', 'A graph of steps', 'A graph of data: tables, files and reports'],
          ['Is the report up to date?', 'Look at the last run of the steps that make it', 'Look at the last materialization of the asset'],
          ['Rerun after a fix', 'Choose the tasks to clear and run', 'Select the asset and what depends on it: `clean_orders*`'],
          ['A good fit', 'Work that is not a table: send, call, notify, deploy', 'Pipelines whose output is data that people read'],
          ['The cost', 'Nothing says what a step produced', 'Every output needs a name, even a small one']
        ],
        steps: [
          { upto: 3, say: 'The first three rows are the difference in what you see. A task graph tells you that steps ran. An asset graph tells you what exists and when it was last made.' },
          { upto: 6, say: 'The last three rows are the trade. Assets make reruns and lineage easy, and they ask you to name every output. A task graph fits work that has no output worth naming. Dagster has ops for that work, and you can mix the two (documentation, not run here).' }
        ]
      }),

      B.term({
        id: 'm1-term-warm', t: 1, src: 'rec', title: 'Four selections of clean_orders after a full run',
        say: 'Dagster can run part of the graph. A **selection** says which assets. I ran four selections of `clean_orders` on an instance that had already run everything. Press Next.',
        lines: function () { return selLines('warm', ['clean_orders', 'clean_orders*', '*clean_orders', '*clean_orders*']); },
        after: 'Read each line as: the instance, the selection, the result, the assets that ran, the error and the kind of selection. `clean_orders` runs **1** asset. `clean_orders*` adds everything after it: **3**. `*clean_orders` adds everything before it: **2**. `*clean_orders*` does both: **4**. After a fix in `clean_orders`, the line that you want is `clean_orders*`: it rebuilds `clean_orders` and the two assets after it, and it leaves `raw_orders` alone.',
        afterKind: 'tip',
        doneSay: 'The star on the right means after. The star on the left means before.'
      }),

      B.term({
        id: 'm1-term-empty', t: 1, src: 'rec', title: 'The same idea on an empty instance',
        say: 'Now the instance has no history: nothing ran before. Three selections show what Dagster does when an input was never stored. Press Next.',
        lines: function () { return selLines('empty', ['clean_orders', 'raw_orders*', '*daily_revenue']); },
        after: '`clean_orders` alone **failed**, and no asset ran: its input `raw_orders` was never stored, so Dagster could not load it. `raw_orders*` ran **2** assets and then failed, because `daily_revenue` also needs `store_dim`, which is outside the selection. `*daily_revenue` **succeeded** and ran **5** assets, because it includes everything that `daily_revenue` reads. All **' + SE.failures + '** failures of the **' + SE.runs + '** recorded runs have one error class, `DagsterExecutionLoadInputError`, and all of them are on an empty instance.',
        afterKind: 'warn',
        doneSay: 'A selection must contain every input that was never stored.'
      }),

      B.widget({ id: 'm1-lab-select', kind: 'selectlab', t: 1, src: 'rec', title: 'Lab: what runs when you select one asset' }),

      B.quiz({
        id: 'm1-q-fix', t: 1, src: 'rec',
        q: 'You fixed a bug in `clean_orders`. The instance is warm, because the whole graph ran last night. Which selection rebuilds what the fix touches, and nothing more?',
        opts: [
          { t: '`clean_orders*`', fb: '' },
          { t: '`clean_orders`', fb: 'Only `clean_orders` runs. `daily_revenue` and `revenue_report` keep the numbers that were made from the old cleaning.' },
          { t: '`*clean_orders`', fb: 'The star on the left selects what comes **before**. It runs `raw_orders` and `clean_orders` and leaves the two assets that depend on the fix untouched.' },
          { t: '`*clean_orders*`', fb: 'It rebuilds the right assets and also `raw_orders`, which calls the partner API again for nothing. It is correct but wasteful: **4** assets ran, and **3** were needed.' }
        ],
        ok: 0,
        why: 'On a warm instance `clean_orders*` ran **' + sel('warm', 'clean_orders*').ran.length + '** assets: ' + sel('warm', 'clean_orders*').ran.map(function (a) { return '`' + a + '`'; }).join(', ') + '. The input of `clean_orders` is `raw_orders`, and Dagster loaded it from the storage of the last run, so the API was not called. The star on the right means "and everything after".'
      }),

      B.quiz({
        id: 'm1-q-empty', t: 1, src: 'rec',
        q: 'A new teammate starts with an empty instance and selects only `daily_revenue`. What does the run do?',
        opts: [
          { t: 'It fails with `DagsterExecutionLoadInputError`, and no asset runs', fb: '' },
          { t: 'It runs the four assets before it, then `daily_revenue`', fb: 'That is the selection `*daily_revenue`, which ran **5** assets in the recording: four before it, and itself. A plain name selects only that asset.' },
          { t: 'It succeeds and writes the warehouse from the day in the code', fb: 'The asset needs `clean_orders` and `store_dim` as inputs. Nothing stored them on this instance, so the step cannot start.' },
          { t: 'It waits until the other assets have run', fb: 'A run is a fixed set of steps. Dagster does not wait for assets that are not in it. The run failed at once in the recording.' }
        ],
        ok: 0,
        why: 'The recording shows exactly this case: `daily_revenue` on an empty instance gave `' + sel('empty', 'daily_revenue').status + '` with `' + sel('empty', 'daily_revenue').error + '`, and the list of assets that ran was empty. The step loads its inputs from storage, and an empty instance has none.'
      }),

      B.quiz({
        id: 'm1-q-event', t: 1, src: 'rec',
        q: 'The run logged **' + count('STEP_SUCCESS') + '** `STEP_SUCCESS` events and **' + count('ASSET_MATERIALIZATION') + '** `ASSET_MATERIALIZATION` events. Which event says that an asset was written?',
        opts: [
          { t: '`ASSET_MATERIALIZATION`', fb: '' },
          { t: '`STEP_SUCCESS`', fb: 'The check also ended with `STEP_SUCCESS`, and it wrote no asset. That is why there are **7** of them and only **6** materializations.' },
          { t: '`STEP_START`', fb: 'It says that a step began. The step can still fail before it writes anything.' },
          { t: '`PIPELINE_SUCCESS`', fb: 'It is logged once, at the end of the run. It says that the run went well, not which assets it wrote.' }
        ],
        ok: 0,
        why: 'Six assets and one check made seven steps. Every step logged `STEP_START` and `STEP_SUCCESS`, but only the six assets logged an `ASSET_MATERIALIZATION`, with their metadata. The check logged an `ASSET_CHECK_EVALUATION` instead. The old name `PIPELINE_` in the event types is from the time before Dagster called a run a run.'
      }),

      B.order({
        id: 'm1-ord', t: 1, q: 'Put the steps of adding a new asset to the job in the order that works.',
        items: [
          'Write a function whose arguments name the assets that it reads',
          'Add the function to the `Definitions` object',
          'Materialize it and read the events of the run',
          'Read the metadata that the function attached',
          'After a fix, select the asset with a star and run it again'
        ],
        why: 'The function comes first, because it is the asset. Dagster cannot run what `Definitions` does not list. The events and the metadata exist only after a run, and a repair with a selection only makes sense once you have a run to repair. The recorded run of this mission wrote **' + DM.events + '** events and then every selection of the lab started from the stored values of that run.'
      }),

      B.bug({
        id: 'm1-bug-day', t: 1, q: 'This asset loads the orders of the partner API every night. Click the line that makes every night load the **same** day.',
        file: 'raw_orders.py', lang: 'python',
        code: 'import dagster as dg\nimport shop\n\nDAY = \'2026-03-02\'\n\n\n@dg.asset\ndef raw_orders():\n    return shop.fetch(DAY)\n',
        bad: [4, 9],
        hint: 'Which line decides the day? Where does the function get it from?',
        why: 'The day is a constant in the code, so tonight the run loads 2026-03-02 again, and so does tomorrow night. The report never changes, and nothing turns red. A run has to **know its day**. Dagster calls the day of a run a **partition**, and the next mission records seven of them.',
        fix: 'daily = dg.DailyPartitionsDefinition(start_date=\'2026-03-01\', end_date=\'2026-03-08\')\n\n\n@dg.asset(partitions_def=daily)\ndef raw_orders(context: dg.AssetExecutionContext):\n    return shop.fetch(context.partition_key)\n',
        cheer: 'A fixed date in a nightly job is a bug that stays quiet.'
      }),

      B.decide({
        id: 'm1-dec-grain', t: 2, src: 'rec', title: 'Decision: how many assets is the nightly job?',
        scenario: 'The nightly job is one Python function today. It fetches the day, cleans it, writes the warehouse and builds a report. People will want to rerun the cleaning after a fix, and to change the wording of the report, without calling the partner API again. You move the job into Dagster. How do you cut it?',
        opts: [
          { t: 'Six assets, one for each thing that you read or rebuild alone', d: 'This is the recorded graph. `clean_orders*` reruns **3** assets, `revenue_report` alone reruns **1**, and nothing calls the API twice.', lose: 'You write six functions and Dagster stores six values. The list of orders is stored twice, once as `raw_orders` and once as `clean_orders`: **' + n(bytes('raw_orders')) + '** bytes each in the recording.' },
          { t: 'One asset, `nightly`, that does everything', d: 'The least code, and one box in the picture.', lose: 'Every rerun calls the partner API and writes SQL again, even to change a line of text. A failure in the report step repeats the whole job, and you cannot select a part.' },
          { t: 'Two assets: fetch and clean, then write and report', d: 'A middle size: half of the code and two stored values.', lose: 'A fix in the cleaning still calls the API, and new wording for the report still rewrites the warehouse. The API call is the step that fails with a 503 in the lessons of mission 3.' },
          { t: 'One asset for each store', d: 'It looks as if each store has its own pipeline.', lose: 'A store is a row of data, not a piece of code. A fifth store would need new code, and the graph would grow with the business. A partition is the tool for a repeating slice (mission 2).' }
        ],
        pick: 0,
        why: 'Ask what people will **rerun or look at on its own**. Here it is the cleaning, the warehouse table and the report, so each one gets a name. The two sources are separate assets because the API is the step that fails, and nobody wants to call it again to change a line of text.',
        when: 'If two steps always run together and nobody reads the output between them, keep them in one asset. Fewer assets mean less to read and less to store.'
      }),

      B.incident({
        id: 'm1-inc-load', t: 2, src: 'rec', title: 'Incident: the report rebuild fails on a new laptop', time: '09:40',
        alert: '**A teammate selects only `daily_revenue` to rebuild the report, and Dagster fails within seconds with `DagsterExecutionLoadInputError`.** The same selection works on the old laptop. The data did not change, and the code is the same commit.',
        clues: ['The code location loads and shows six assets', 'The failed step belongs to `daily_revenue`, and **no** asset ran in this run', 'The new laptop has a new, empty Dagster instance: no run has ever happened there', 'On the old laptop the last full run had stored the inputs (recorded: the same selection failed on an empty instance with **0** assets run)'],
        opts: [
          { t: 'Select `*daily_revenue`. It runs the four assets before it, so every input is stored on this instance first', fb: '' },
          { t: 'Run the same selection again, because a retry creates the missing input', fb: 'A retry runs the same step with the same inputs. Nothing stores `clean_orders` or `store_dim` between two tries.' },
          { t: 'Add a retry policy to `daily_revenue`', fb: 'A retry policy repeats a step that raised an error, such as a 503 from the API. This step never starts: its input does not exist, and a second try finds it missing again.' },
          { t: 'Copy the `dagster_home` folder from the old laptop', fb: 'It may work, but it copies the history of another instance, and the stored values may be days old. A selection that builds what the step needs is repeatable.' }
        ],
        best: 0,
        why: 'The recording has this case. `daily_revenue` on an empty instance gave `' + sel('empty', 'daily_revenue').status + '` with `' + sel('empty', 'daily_revenue').error + '` and no asset ran. `*daily_revenue` on the same kind of instance gave `' + sel('empty', '*daily_revenue').status + '` and ran **' + sel('empty', '*daily_revenue').ran.length + '** assets. The error is not a bug in the function. The step needs its inputs from storage, and this instance has none.',
        checks: [
          ['Read the error class', '`DagsterExecutionLoadInputError` says that an input could not be loaded. It does not say that your function raised an error.'],
          ['Find the inputs of the failed step', 'The arguments of `daily_revenue` are `clean_orders` and `store_dim`. Ask whether either was ever materialized on this instance.'],
          ['Compare the two instances', 'The old laptop has a stored value for both. The new one has none, so a single asset cannot start there.'],
          ['Choose the selection', '`*daily_revenue` builds the four assets before it, then `daily_revenue`. Use `*daily_revenue*` if the report should be rebuilt as well.']
        ],
        tell: 'The rebuild failed because this laptop has an empty instance, so the inputs of `daily_revenue` were never stored. The code is fine. I will select `*daily_revenue` so that the assets before it run first. On a warm instance one asset is enough, and on a new instance it needs its inputs.',
        prevent: ['Write the selection for a **new instance** in the runbook: `*asset` builds the inputs first', 'Keep stored values where every machine can read them, with an IO manager that writes to shared storage (documentation, not run here)', 'Run the whole graph once on an empty instance in a test, so that a missing input shows up before a person finds it (mission 3)']
      }),

      B.talk({
        id: 'm1-talk-prod', t: 3, src: 'docs', title: 'Beyond a laptop: IO managers, executors and the catalog',
        say: 'Four things change when the job leaves one computer. None of them ran in the recording, so every point here is from documentation. Press Next for each.',
        items: [
          ['IO managers', 'The default IO manager keeps one file for each asset in the instance folder. That works on one machine. A shared project writes each value to object storage or to a table in the warehouse, with an IO manager that you write or take from a library.', 'Storage that every machine can read.', 'think'],
          ['Executors', 'In the recording the steps ran one after another in one process. An executor decides how steps run in a real deployment: in one process, in separate processes, or in containers. Independent assets such as `raw_orders` and `raw_stores` can then run at the same time.', 'The executor decides how many steps run at once.', 'think'],
          ['The asset catalog', 'The web server shows each asset with its last materialization, its metadata, its checks and its place in the graph. It reads the same events that you read in this mission. I did not start it.', 'The screen is a view of the event log.', 'happy'],
          ['External assets', 'A table that another team makes is not a function of yours. You can declare it as an external asset, so that your assets depend on it and the graph stays complete, while Dagster never tries to make it.', 'Declare what you read but do not make.', 'cheer']
        ],
        cols: 2
      }),

      B.qa({
        id: 'qa-asset', t: 1, tag: 'Dagster', secs: 90,
        q: 'What is an asset in Dagster, and how is it different from a task?',
        pts: ['A thing that should exist: a table, a file, a report', 'One Python function makes it', 'The arguments name the assets that it reads', 'The graph shows data and its history', 'A run records a materialization with metadata'],
        short: 'An **asset** is a thing that should exist, such as a table, a file or a report, and the Python function that makes it. The name of the function is the name of the asset, and the names of its arguments are the assets that it reads, so Dagster builds the graph without a separate list of dependencies. A task is a step to run. An asset is the result that the step leaves, with a name, a history and metadata. In my recording the nightly job was six assets. One run logged **' + DM.events + '** events, **' + count('ASSET_MATERIALIZATION') + '** of them materializations, and the one for `clean_orders` carried **' + DM.metadata.clean_orders.rows + '** rows, **' + DM.metadata.clean_orders.null_amount + '** null amounts and **' + DM.metadata.clean_orders.duplicates + '** duplicates. A task graph answers whether the steps ran. An asset graph answers whether a table is up to date.',
        fu: [['How does Dagster find the order of the steps?', 'From the argument names. `daily_revenue` has the arguments `clean_orders` and `store_dim`, so it runs after both.'], ['Can one function make two tables?', 'Yes, a multi-asset can (documentation, not run). Keep one asset for each thing that you want to see, query or rerun on its own.']],
        trap: 'Describing an asset as a task with another name. The difference is that the graph and the history are about the data.',
        real: 'Name a table at work, and say which function would be its asset and what it reads.'
      }),

      B.qa({
        id: 'qa-asset-record', t: 1, tag: 'Dagster', secs: 90,
        q: 'What does Dagster record when an asset runs, and where does the value go?',
        pts: ['Events in the instance database: start, materialization, success', 'Metadata that the function attached', 'The returned value, stored by an IO manager', 'The next asset loads that value from storage'],
        short: 'Dagster writes **events** to the database of the instance. Each asset logs `STEP_START`, `ASSET_MATERIALIZATION` and `STEP_SUCCESS`. The materialization carries the metadata that the function attached: in my run `clean_orders` reported **' + DM.metadata.clean_orders.rows + '** rows and `daily_revenue` reported **' + n(DM.metadata.daily_revenue.cents) + '** cents. The value that the function returns goes to the **IO manager**. The default one wrote one file for each asset, from **' + bytes('revenue_report') + '** bytes for the report to **' + n(bytes('raw_orders')) + '** for the list of orders. The next asset loads its input from that file and does not receive it from memory. That is why selecting one asset works after a full run and fails on an empty instance. In production the IO manager writes to shared storage.',
        fu: [['Where is the event log?', 'In the database of the instance. In my recording that was a SQLite file in a folder, and the verifier read it with plain `sqlite3`.'], ['What did the check log?', 'An `ASSET_CHECK_EVALUATION` instead of a materialization. It tested `clean_orders` and wrote nothing.']],
        trap: 'Saying that the orchestrator passes the data between steps in memory. With the default IO manager the data goes through storage.',
        real: 'Say where the output of a job of yours is kept, and who can read it.'
      }),

      B.qa({
        id: 'qa-select', t: 2, tag: 'Dagster', secs: 90,
        q: 'You fixed a bug in a middle asset. How do you rebuild what it touches, and what can go wrong?',
        pts: ['Select the asset with a star on the right', 'Inputs are loaded from storage', 'An empty instance has no stored inputs', 'Include the upstream assets when it has none'],
        short: 'I select the asset and everything after it: `clean_orders*`. On a warm instance that ran **' + sel('warm', 'clean_orders*').ran.length + '** assets, `clean_orders`, `daily_revenue` and `revenue_report`, and left `raw_orders` alone, so the partner API was not called again. A star on the left selects what comes before, and a star on both sides selects both. What can go wrong is the input. Every asset that is outside the selection and read by a selected asset is **loaded from storage**. On an empty instance nothing was stored. In my recording **' + SE.failures + '** of **' + SE.runs + '** selections failed with `DagsterExecutionLoadInputError`, all on an empty instance, and `*daily_revenue` was the one that fixed a plain `daily_revenue`. On a new machine or a new environment I select with a star on the left.',
        fu: [['Why not always rebuild everything?', 'It calls the API again, writes the warehouse again and takes longer. A selection rebuilds the part that the fix touched.'], ['How do you check that the selection was right?', 'Read the materialization events of the run. Their count and names are the assets that ran.']],
        trap: 'Selecting only the fixed asset and forgetting that the assets after it still hold the numbers of the old logic.',
        real: 'Tell about a fix that you had to rebuild downstream, and how you found everything that depended on it.'
      }),

      B.qa({
        id: 'qa-grain', t: 2, tag: 'Dagster', secs: 90,
        q: 'How do you decide what becomes an asset?',
        pts: ['One asset for each thing that people rerun or look at alone', 'Separate the step that can fail from the steps that cannot', 'A repeating slice is a partition, not a new asset', 'Fewer assets when nobody reads the output between two steps'],
        short: 'I ask what people will **rerun or look at on their own**. In the nightly job that is the raw day, the cleaned orders, the warehouse table and the report, so I made six assets. The API call is its own asset because it is the step that fails, and nobody wants to repeat it to change a line of text. If two steps always run together and nobody reads the output between them, I keep them in one asset, because every asset adds a stored value and a box to read. I do **not** make an asset for each store or each day. A store or a day is a slice of the same asset, and Dagster has **partitions** for that: one asset, many keys. In the recording the list of orders was stored twice, **' + n(bytes('raw_orders')) + '** bytes each, once raw and once cleaned. That is the cost of the split, and it bought a rerun that does not call the API.',
        fu: [['Is one big asset ever right?', 'Yes, when the parts never run alone and the whole is small. Split it the day somebody needs to rerun a part.'], ['How does a team name assets?', 'After the thing that exists, in the language of the business: `daily_revenue`, not `step3`. Groups and prefixes keep a big graph readable.']],
        trap: 'Making one asset for every function, or one asset for the whole job. Both ignore what people rerun.',
        real: 'Describe a job that you split, or should have split, and what people were asking to rerun.'
      }),

      B.recap({
        id: 'm1-recap', n: 1, badge: 'Asset Builder', color: '#5B3FD9',
        pts: [
          'An **asset** is a thing that should exist. One function makes it, and the names of its arguments are the assets that it reads. The nightly job is **6** assets and **1** check.',
          'One run wrote **' + DM.events + '** events. Every step logs `STEP_START` and `STEP_SUCCESS`, and each asset adds an `ASSET_MATERIALIZATION` with its metadata. The total on day 2 was **' + G.usd(DM.metadata.daily_revenue.cents) + '**.',
          'The returned value goes to the **IO manager**, which stored one file for each asset, from **' + bytes('revenue_report') + '** to **' + n(bytes('raw_orders')) + '** bytes. The next asset loads its input from storage.',
          'A **selection** chooses what runs: `a`, `a*`, `*a` and `*a*`. After a fix, `clean_orders*` rebuilt **3** assets on a warm instance.',
          'On an empty instance **' + SE.failures + '** of **' + SE.runs + '** selections failed with `DagsterExecutionLoadInputError`. A step cannot start when an input was never stored.'
        ],
        lines: [
          'I can say what an asset is and how Dagster finds the order of the steps.',
          'I can read an event log and say what each event means.',
          'I can choose the selection that rebuilds what a fix touched, and say when it fails.'
        ]
      })
    ]
  });
})();
