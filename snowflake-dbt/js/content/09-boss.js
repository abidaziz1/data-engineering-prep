/* Mission 9: case studies, the boss round, and a one-page review. */
(function () {
  var B = LAB.b, G = LAB.get;

  /* Boss round: questions come from the earlier missions, in mission order. Tier 1 is the junior path,
     tier 2 adds the senior questions, tier 3 adds the rest. */
  var BOSS = [
    ['qa-profile', 1], ['qa-auth', 2], ['qa-obj', 1], ['qa-transient', 2], ['qa-dyn', 3], ['qa-merge', 1], ['qa-strategy', 2], ['qa-late', 3],
    ['qa-cost', 1], ['qa-size', 2], ['qa-attrib', 3], ['qa-env', 1], ['qa-ci', 2], ['qa-clone', 3], ['qa-rbac', 1], ['qa-grants', 2],
    ['qa-pii', 3], ['qa-tt', 1], ['qa-rollback', 2], ['qa-protect', 3], ['qa-run', 1], ['qa-fail', 2], ['qa-release', 3]
  ];
  var WH_STMTS = G.stmts('cfg_warehouse').filter(function (s) { return /^use warehouse/i.test(s.sql); }).map(function (s) { return s.sql; });
  G.expect(WH_STMTS.length === 2, 'dbt switches warehouse before the model and back after it');

  /* The coding round. dbt-core with dbt-duckdb ran it on DuckDB (js/round.js). Nothing in it ran on Snowflake. */
  var RD = G.round, SOL = RD.file('solution'), STARTER = RD.file('starter');
  var LOAD = [RD.table('raw.load1'), RD.table('raw.load2'), RD.table('raw.load3')];
  var TB = { run1: RD.table('table.run 1'), run2: RD.table('table.run 2'), canary: RD.table('table.canary'), run3: RD.table('table.run 3'), run4: RD.table('table.run 4'), full: RD.table('table.full refresh') };
  var SAME_ENGINE = 'dbt-core ' + RD.meta('dbt-core') + ' with dbt-duckdb ' + RD.meta('dbt-duckdb') + ' on DuckDB ' + RD.meta('duckdb');
  function cells(t) { return t.rows.map(function (r) { return r.map(String); }); }
  function orderRow(t, id) { return t.rows.filter(function (r) { return +r[0] === id; })[0]; }
  function status(t, id) { var r = orderRow(t, id); return r ? r[1] : null; }
  function changedCells(prev, next) {
    var out = [];
    next.rows.forEach(function (r, ri) {
      var before = prev && prev.rows.filter(function (x) { return x[0] === r[0]; })[0];
      r.forEach(function (c, ci) { if (!before || before[ci] !== c) out.push([ri, ci]); });
    });
    return out;
  }
  var CHECK_NAME = { 'first-build': 'first build', 'two-versions': 'two versions', 'new-order': 'new order', canary: 'rows left alone', 'late-old': 'late old version', 'late-new': 'late new order', update: 'update', rerun: 'rerun', 'full-refresh': 'full refresh', config: 'config' };
  var FAILS = {
    filter_on_updated_at: ['late-new'], no_guard: ['late-old'], no_dedupe: ['first-build', 'two-versions', 'late-old', 'full-refresh'], dedupe_by_loaded_at: ['two-versions', 'full-refresh'],
    table_instead_of_incremental: ['canary', 'config'], no_unique_key: ['two-versions', 'update', 'config'], reads_everything: []
  };
  G.expect(RD.checks('solution').length === 10 && RD.failed('solution').length === 0, 'the solution passes all ten checks of the round');
  G.expect(Object.keys(FAILS).every(function (k) { return JSON.stringify(RD.failed(k).map(function (c) { return c.id; })) === JSON.stringify(FAILS[k]); }), 'each wrong solution fails the checks that the lesson names, and the model that reads everything passes');
  G.expect(RD.order().length === 8 && RD.ids().length === 10 && RD.ids().every(function (id) { return !!CHECK_NAME[id]; }), 'eight models and ten checks');
  G.expect(LOAD[0].rows.length === 5 && LOAD[1].rows.length === 5 && LOAD[2].rows.length === 3, 'three loads of 5, 5 and 3 rows');
  G.expect(status(TB.run1, 2) === 'shipped' && TB.run1.rows.length === 4, 'run 1 holds 4 orders and keeps the newer version of order 2');
  G.expect(status(TB.run2, 1) === 'delivered' && status(TB.run2, 4) === 'shipped' && TB.run2.rows.length === 5 && +LOAD[1].rows[3][0] === 4 && LOAD[1].rows[3][1] === 'placed', 'run 2: order 1 delivered, order 4 shipped although its old version was loaded last, 5 orders');
  G.expect(status(TB.canary, 5) === RD.meta('canary_status') && status(TB.run3, 5) === RD.meta('canary_status') && status(TB.full, 5) === 'placed', 'the canary survives run 3 and a full refresh removes it');
  G.expect(status(TB.run3, 2) === 'shipped' && !!orderRow(TB.run3, 6) && status(TB.run3, 3) === 'cancelled' && TB.run3.rows.length === 6, 'run 3: order 2 stays shipped, order 6 arrives, order 3 is cancelled, 6 orders');
  G.expect(JSON.stringify(TB.run4.rows) === JSON.stringify(TB.run3.rows) && TB.full.rows.length === 6, 'run 4 changes nothing and the full refresh holds 6 orders');

  LAB.addChapter({
    id: 'm9', n: 9, title: 'Boss round and cheat sheet', short: 'Boss round', blurb: 'Case studies, a mock interview, a one-page review', minutes: 40,
    focus: ['src', 'stg', 'int', 'mart', 'con', 'sf', 'air', 'mon', 'qual', 'snap', 'ci'],
    goals: [
      'Solve **case studies** that combine several missions.',
      'Write an **incremental model** in a coding round, and see what a real dbt run says about it.',
      'Answer a **mock interview round** against a timer, and grade yourself honestly.',
      'Keep a **one-page review** of the statements, settings and decision rules.'
    ],
    say: 'This is the last mission. First two drills that mix topics, then a design decision and a coding round, then the boss round: real interview questions with no notes. Be honest when you grade yourself. Honest grades make the scorecard worth reading.',
    scenes: [
      B.incident({
        id: 'm9-inc1', t: 1, title: 'Drill: the first run on a new account fails', time: '16:40',
        alert: 'Your first `dbt run --target dev` on a new Snowflake account stops at the first model with an **access control error**: the role has insufficient privileges on a schema.',
        clues: ['`dbt debug` passed, so the account, the key and the profile are fine', 'The schema `DEV_ALICE` was created by an administrator last week', 'The role in the profile is TRANSFORMER'],
        opts: [
          { t: 'Check who owns the schema and what TRANSFORMER may do in it, then grant what dbt needs or let TRANSFORMER create the schema', fb: '' },
          { t: 'Switch the profile to ACCOUNTADMIN', fb: 'It makes the error go away by removing the limit. A job should never hold that role.' },
          { t: 'Run again with more threads', fb: 'Threads change how many statements run at once. They do not change privileges.' },
          { t: 'Reinstall dbt', fb: 'The connection works. The error is about what the role may do.' }
        ],
        best: 0,
        why: 'A passing `dbt debug` rules out the account, the key and the network. The error is about privileges. A schema that an administrator created belongs to the administrator\'s role, so TRANSFORMER has no right to create tables there. For a developer schema, the clean fix is to drop it and let dbt create it, so TRANSFORMER owns it.',
        checks: [
          ['Read the error', 'It names the role, the schema and the missing privilege.'],
          ['Check ownership', 'Run `show grants on schema` and look at the owner. It is SYSADMIN.'],
          ['Choose the fix', 'For a developer schema, drop it and let dbt create it with the TRANSFORMER role. For a shared schema, grant `create table` and `create view` on it.'],
          ['Rerun', 'Run the build again and watch the first model finish.'],
          ['Write it down', 'Add the rule to the setup script: schemas that dbt builds in are created by the dbt role.']
        ],
        tell: 'My first dbt run failed with an access control error. dbt debug passed, so the connection was fine, and the error named the schema and the missing privilege. The schema had been created by an administrator, so TRANSFORMER did not own it. I dropped the empty developer schema and let dbt create it, so the dbt role owns it, and the run passed. I added the rule to the setup script so the next engineer does not hit it.',
        prevent: ['Let the **dbt role create** the schemas it builds in', 'Keep the **setup script** in the repository', 'Run **dbt debug and one model** as a smoke test for a new account', 'Never fix a privilege error with **ACCOUNTADMIN**']
      }),

      B.incident({
        id: 'm9-inc2', t: 2, title: 'Drill: a developer run used the biggest warehouse', time: '10:05',
        alert: 'The credit report shows that **WH_TRANSFORM_XL ran for three hours** yesterday. The nightly build runs on WH_TRANSFORM. Nobody scheduled anything on the XL warehouse.',
        clues: ['The query history shows the user ALICE and the query tag `dbt_brewline_dev`', 'One model has `snowflake_warehouse=\'WH_TRANSFORM_XL\'` in its config', 'Alice builds that model on her laptop with the dev target'],
        opts: [
          { t: 'Find the model from the node id in the query comment, and make the override apply only to the prod target', fb: '' },
          { t: 'Drop the XL warehouse', fb: 'The nightly build needs it for the heavy model. You would break production to stop a development habit.' },
          { t: 'Ask Alice to stop building that model', fb: 'The config is the cause. The next developer who builds it will do the same.' },
          { t: 'Only add a resource monitor to the XL warehouse', fb: 'It limits the damage and leaves the cause. The monitor may also stop the nightly build.' }
        ],
        best: 0,
        why: 'A model-level warehouse setting applies in every target. In the recording of that setting, dbt sent `' + WH_STMTS[0] + '` before the model and `' + WH_STMTS[1] + '` after it. So any run of that model, on any target, uses the XL warehouse. Make the setting depend on the target.',
        checks: [
          ['Find the user and the tag', 'The query history groups the XL warehouse time under ALICE and the dev tag.'],
          ['Find the model', 'Read the node id from the query comment on the long statement.'],
          ['Read the config', 'The model sets `snowflake_warehouse` without looking at the target.'],
          ['Fix it', 'Use the XL warehouse on prod, and the warehouse of the profile everywhere else: `snowflake_warehouse = \'WH_TRANSFORM_XL\' if target.name == \'prod\' else target.warehouse`.'],
          ['Guard', 'Give developers a role without usage on the XL warehouse, so the setting cannot work from a laptop.']
        ],
        tell: 'The XL warehouse ran for three hours with nothing scheduled on it. The query history showed a developer running with the dev tag, and the node id in the query comment pointed at one model that sets snowflake_warehouse to the XL warehouse for every target. I changed the setting so the XL warehouse is used only on the prod target, and I removed the developers\' usage right on the XL warehouse so a config mistake cannot spend credits from a laptop.',
        prevent: ['Make **warehouse overrides** depend on the target', 'Give developer roles **no usage** on the large warehouses', 'Review the **credit report by user and tag** each week', 'Put a **resource monitor** with a notify level on every warehouse']
      }),

      B.decide({
        id: 'm9-dec', t: 2, title: 'Decision: your first week on a new Snowflake and dbt project',
        scenario: 'You join Brewline as the first data engineer. Data is loaded into Snowflake by a pipeline. There are **no environments, no roles beyond ACCOUNTADMIN, and one large warehouse that never suspends**. The analytics lead wants **one trusted revenue number** by the end of the month.',
        opts: [
          { t: 'Build everything first: masking on every column, blue and green schemas, CI with clones, and a hosted scheduler', d: 'A complete platform from day one.', lose: 'In a week you will have a lot of setup and no revenue number, and you will guess at needs that you have not seen yet.' },
          { t: 'Build the safe skeleton and one thin slice: a dbt role with a key pair, RAW read-only, dev and prod, warehouses that suspend in 60 seconds, grants in dbt, then the revenue chain with tests', d: 'Roles, warehouses and two environments first. The first number follows on top.' },
          { t: 'Keep ACCOUNTADMIN and the large warehouse and focus on the models', d: 'The fastest start.', lose: 'Every mistake is possible at full power, the bill is high and invisible, and changing roles later breaks every job at once.' }
        ],
        pick: 1,
        why: 'The skeleton costs a day, and it is much harder to add after jobs depend on a wrong setup. A dbt role, two environments and a warehouse that suspends give you safety, a bill you can read and a place to build. Then you follow one number from RAW to the dashboard. Add CI, masking and clones when the first need for each appears.',
        when: 'If the account already has narrow roles and separate warehouses, skip the skeleton and start with the slice.'
      }),

      B.challenge({
        id: 'm9-ch', t: 2, title: 'Coding round: an incremental model that survives late data', file: 'models/marts/core/fct_orders.sql', lang: 'jinja',
        say: 'Coding round. Write the model on paper, or say it out loud, before you open a hint. The solution comes with what a real dbt run said about it.',
        q: 'The loader appends every **version** of an order to `raw.orders`. It never changes or deletes a row. The three loads below arrive on three days. **Write** the dbt model `fct_orders`: one row for each order, with its newest version (the largest `updated_at`). Make it **incremental**, merged on `order_id`, so that a run reads only the rows that were loaded since the last run. It has to survive what the loads hold: **two versions of one order in a batch**, an **old version that arrives late**, and a **new order whose `updated_at` is older** than everything in the table. A run with no new rows must change nothing.',
        data: [
          { name: 'raw.orders, load 1 (day 1)', cols: LOAD[0].cols, rows: cells(LOAD[0]) },
          { name: 'raw.orders, load 2 (day 2)', cols: LOAD[1].cols, rows: cells(LOAD[1]) },
          { name: 'raw.orders, load 3 (day 3)', cols: LOAD[2].cols, rows: cells(LOAD[2]) }
        ],
        starter: STARTER,
        hints: [
          'Filter on the column that grows with every load. `loaded_at` does. `updated_at` is set by the shop, and a late order carries an old one. In the incremental branch, keep the rows with a `loaded_at` above the newest `loaded_at` in `{{ this }}`.',
          'Inside one batch an order can appear twice. Keep one row for each order with `qualify row_number() over (partition by order_id order by updated_at desc, loaded_at desc) = 1`. Sort by `updated_at` first: a retry can load an old version last.',
          'A merge replaces the row in the table with the row of the batch, whatever their times. To stop an old version from winning, join the batch to `{{ this }}` and keep a row only when the order is new or its `updated_at` is newer than the one in the table.',
          'Put the filter and the join inside `{% if is_incremental() %}`. On the first run and on a full refresh the table does not exist, and the whole query has to run without them.'
        ],
        sol: SOL,
        solSay: 'Compare it with your own. The pattern matters: a filter on the load time, one row for each order, and a guard against an old version. Your syntax can differ.',
        res: {
          msg: 'ten checks, run by ' + SAME_ENGINE,
          cols: ['The checker looked at', 'What it saw'],
          rows: [
            ['The first build', 'Orders 1 to 4, the newest version of each. Order 2 is `' + status(TB.run1, 2) + '`'],
            ['Two versions in one batch', 'Order 1 is `' + status(TB.run2, 1) + '`. Order 4 is `' + status(TB.run2, 4) + '`, although its old version was loaded last'],
            ['A new order', 'Order 5 is added'],
            ['An order that is not in the batch', 'Order 5 keeps the status `' + status(TB.run3, 5) + '` that the checker wrote by hand before run 3'],
            ['An old version that arrives late', 'Order 2 stays `' + status(TB.run3, 2) + '`'],
            ['A new order older than the table', 'Order 6 is added'],
            ['An ordinary update', 'Order 3 is `' + status(TB.run3, 3) + '`'],
            ['A run with no new rows', 'The table is the same, row for row'],
            ['A full refresh', 'The rows that the raw table says, and the hand-made status of order 5 is gone'],
            ['The settings that dbt wrote to its manifest', 'Materialized as incremental, with a unique key']
          ]
        },
        expl: [
          'The filter reads **`loaded_at`**. A filter on `updated_at` loses order 6: its time is older than the newest time in the table, so every daily run skips it, and a full refresh still finds it. The table looks right after a rebuild and wrong after the daily runs.',
          '`qualify row_number()` keeps **one row for each order** inside the batch, and it sorts by `updated_at` first. Order 4 is the case: its old version was loaded **last**, and a sort by `loaded_at` keeps the wrong one.',
          'The join to `{{ this }}` is the **guard**. The table holds `shipped` for order 2, and an old `placed` arrives in load 3. The guard drops it. Without the guard the merge writes it.',
          '`unique_key` and the merge update an order that exists and add one that does not. The checker changed order 5 by hand before run 3. A run that touches only the orders of its batch leaves it alone, and a rebuilt table does not.',
          'The checker does not read your SQL. It runs dbt, reads the table and compares it with a table that it works out in plain Python from the raw rows, so any model that behaves correctly passes. It also ran seven other models: six failed, each at the check that it should, and one passed.'
        ],
        cx: 'Say what grows with the table. A run reads the **new rows** and looks up the orders of the batch in the table, so the work follows the size of the batch. A model without the filter on `loaded_at` reads all of `raw.orders` on every run, and this checker passes it, because it measures the table and not the work. On Snowflake you see the difference in the query profile, in the bytes scanned.'
      }),

      B.rows({
        id: 'm9-rows-runs', t: 2, title: 'The table after each run',
        steps: [
          {
            say: 'Run 1 builds the table from nothing, from load 1 of the problem. Order 2 has two versions in that load, and the table keeps `shipped`, the newer one.',
            tabs: [{ layer: 'MART', name: 'fct_orders after run 1', c: 'mart', cols: TB.run1.cols, rows: cells(TB.run1), trk: 1 }],
            notes: ['Recorded with ' + SAME_ENGINE + '. Nothing ran on Snowflake.', 'On the first run the table does not exist, so `is_incremental()` is false and the filter and the guard are off.']
          },
          {
            say: 'Run 2 reads load 2, which has five rows. Order 1 has two new versions, and the table keeps `delivered`. Order 4 gets `shipped`, although a retry loaded its old `placed` last. Order 5 is new.',
            tabs: [{ layer: 'MART', name: 'fct_orders after run 2', c: 'mart', cols: TB.run2.cols, rows: cells(TB.run2), chg: changedCells(TB.run1, TB.run2) }],
            notes: ['The yellow cells changed. Orders 2 and 3 were in no row of load 2, and nothing touched them.']
          },
          {
            say: 'Before run 3 the checker changes order 5 by hand: its status becomes `' + RD.meta('canary_status') + '`. Order 5 is in no later batch, so a run that touches only the orders of its batch has to leave it alone.',
            tabs: [{ layer: 'MART', name: 'fct_orders, changed by hand', c: 'mart', cols: TB.canary.cols, rows: cells(TB.canary), chg: changedCells(TB.run2, TB.canary) }],
            notes: ['A model that is a table fails here: it rebuilds every row on every run, and the hand-made status disappears.']
          },
          {
            say: 'Run 3 reads load 3, which has three rows. An old `placed` of order 2 arrives late, and the table keeps `shipped`. Order 6 is new, and its time is older than anything in the table, and it still arrives. Order 3 is cancelled.',
            tabs: [{ layer: 'MART', name: 'fct_orders after run 3', c: 'mart', cols: TB.run3.cols, rows: cells(TB.run3), chg: changedCells(TB.canary, TB.run3) }],
            notes: ['Only orders 3 and 6 changed. A row for order 2 came in, the guard dropped it, and the table did not change. Order 5 kept its status.']
          },
          {
            say: 'Run 4 has no new rows, and the table stays the same. A full refresh then rebuilds every order from the raw table, and the hand-made status of order 5 is gone.',
            tabs: [{ layer: 'MART', name: 'fct_orders after a full refresh', c: 'mart', cols: TB.full.cols, rows: cells(TB.full), chg: changedCells(TB.run4, TB.full) }],
            notes: ['The earlier runs touched only what they had to: that is why the hand-made status survived until the rebuild.', 'A full refresh and the daily runs have to agree on every order. The checker compares both with the raw rows.']
          }
        ]
      }),

      B.cmp({
        id: 'm9-cmp-wrong', t: 2, title: 'Seven other models, and what the checker said',
        say: 'A checker that never failed would prove nothing. So I ran seven other models through it. Each one is the solution with one change. Press Next.',
        cols: ['The change', 'Checks that failed', 'What the checker said first'],
        hl: 2,
        rows: ['filter_on_updated_at', 'no_guard', 'no_dedupe', 'dedupe_by_loaded_at', 'table_instead_of_incremental', 'no_unique_key', 'reads_everything'].map(function (k) {
          var NAME = {
            filter_on_updated_at: 'Filters on `updated_at`',
            no_guard: 'No guard against an old version',
            no_dedupe: 'No `row_number`',
            dedupe_by_loaded_at: 'Sorts by `loaded_at` only',
            table_instead_of_incremental: 'A table, not incremental',
            no_unique_key: 'No `unique_key`',
            reads_everything: 'No filter on `loaded_at`'
          }[k];
          var bad = RD.failed(k);
          return [NAME, bad.length ? bad.map(function (c) { return CHECK_NAME[c.id]; }).join(', ') : 'none: all ten pass', bad.length ? bad[0].said : 'Nothing. The table is right, and the checker measures the table.'];
        }),
        steps: [
          { upto: 2, say: 'The first two are the **late data traps** of this round. A filter on `updated_at` loses order 6, and only the daily runs show it: a full refresh reads everything and passes. With no guard, the old `placed` of order 2 replaces `shipped`.' },
          { upto: 4, say: 'The next two get **one row for each order** wrong. With no `row_number` an order appears twice, and the merge does not stop it on DuckDB. Sorting by the load time keeps the old version of order 4, because the retry loaded it last.' },
          { upto: 6, say: 'These two are not really incremental. A table rebuilds every row, so the hand-made status of order 5 disappears. Without a `unique_key` the merge has nothing to match on, and a changed order gets a second row.' },
          { upto: 7, say: 'The last model **passes all ten checks**, and it is still wrong: it reads every row of `raw.orders` on every run. The cost shows only in the bytes scanned, which this checker cannot see.' }
        ]
      }),

      B.mockRound(BOSS.map(function (b) { return b[0]; }), BOSS.map(function (b) { return b[1]; })),

      B.cheat({
        id: 'm9-cheat', t: 1, title: 'One-page review',
        say: 'This is your last-minute page. Screenshot it, or print it with your browser. Everything here appears somewhere in the course.',
        sections: [
          { h: 'What dbt sends', items: ['View: `create or replace view`. Table: `create or replace transient table ... as (select ...)`', 'Incremental: first run like a table, then a temporary view and a `merge` between begin and commit', 'Delete+insert: two statements in one transaction. Append: one insert. Microbatch: delete and insert per window, with no transaction in the recording', 'Without a `unique_key` a merge becomes a plain insert', 'A safe incremental model filters on the load time, keeps one row for each key in the batch, and never lets an old version replace a newer one. A full refresh gives the same table', 'Snapshot: transient by default. Make it permanent with `+transient: false`', 'Test: a `select count(*)` over the test SQL. Seed: bound values, for small files only'] },
          { h: 'Settings and what they cost', items: ['`transient=false`: Fail-safe and longer Time Travel, more storage', '`copy_grants`, `grants`: keep access after a replace', '`cluster_by`: background clustering uses credits', '`snowflake_warehouse`: `use warehouse` before and after the model', '`query_tag`: label for the cost report. `secure=true`: hides the view text', 'Dynamic table: Snowflake refreshes it on its own warehouse, even with dbt idle'] },
          { h: 'Cost', items: ['Credits = rate x time. XS is 1 an hour, each size doubles', 'Per second, at least 60 seconds each time a warehouse resumes', 'Idle time before auto-suspend is billed: use 60 seconds', 'One warehouse per workload. A thread is a session; past the limit, statements queue', 'dbt writes the model name into every statement: group the query history by it', '`--empty` and `state:modified+` build less. `dbt parse` opens no connection'] },
          { h: 'Environments', items: ['dev: schema per developer. ci: schema per pull request. prod: real layer schemas', '`generate_schema_name` puts everything in one schema outside prod', 'The role is the guard: CI cannot write to production', '`dbt clone` and `--defer`: realistic tables, no rebuild', 'Every CI command names its target. Always drop the pull request schema'] },
          { h: 'Security', items: ['Privileges go to roles. No ACCOUNTADMIN for jobs', 'Usage on database and schema, then select on the table, plus a warehouse', 'A replaced table is a new object: grants and policies are applied again', 'The grants config is the full list: dbt revokes the rest', 'Masking policy by role, attached in a post-hook. Secure views for sharing'] },
          { h: 'Recovery', items: ['Time Travel: 1 day by default, transient up to 1 day, permanent up to 90 on higher editions', 'Changed in place: clone at a time, compare, swap', 'Replaced or dropped: rename the new table, then `undrop`', 'Write the time zone in every restore time, or use the query id', 'Protect what you cannot rebuild: snapshots and RAW'] },
          { h: 'Running', items: ['Job: deps, freshness, `dbt build --fail-fast`, save the manifest', 'Never hide a failure with `|| true`. The exit code drives the alert', '`dbt retry` needs the previous `target` folder', 'One production run at a time, especially for snapshots', 'A statement timeout on the warehouse stops a runaway query'] },
          { h: 'Say it in one line', items: ['dbt sends SQL. Snowflake does the work and bills the warehouse.', 'Read the statement before you tune the model.', 'Idle time is the quiet cost.', 'The role protects production, not the macro.', 'A replaced table has no grants until dbt grants them.', 'Recovery follows what I cannot rebuild.'] }
        ]
      }),

      B.recap({
        id: 'm9-recap', n: 9, badge: 'Snowflake and dbt Architect', color: '#99F6E4',
        pts: [
          'You can follow a model from a **file to a statement** on Snowflake, and say what it costs and who can read it.',
          'You choose by **evidence**: the statement before the guess, the query history before the resize, the grants before the fix.',
          'You protect **production** with roles, targets and clones, and **history** with permanent tables.',
          'You know which facts came from **recordings** and which from **documentation**, and you say so.',
          'Next: practise the answers out loud, then run the Brewline project on a trial account.'
        ],
        lines: [
          'I read the statement and the first error before I change anything.',
          'I protect every key, every role and every public model.',
          'I say what I know, and I say when I would check the documentation.'
        ]
      })
    ].reduce(function (all, x) { return all.concat(x); }, [])
  });
})();
