window.LAB = window.LAB || {};
LAB.real = {
 "counts": {
  "dg_checks": {
   "real_cents": 16000,
   "runs": [
    {
     "cents": null,
     "run": "FAILURE",
     "started": false,
     "title": "1. the check blocks, the cleaning step forgets duplicates"
    },
    {
     "cents": 16300,
     "run": "SUCCESS",
     "started": true,
     "title": "2. the check only reports, the cleaning step forgets duplicates"
    },
    {
     "cents": 16000,
     "run": "SUCCESS",
     "started": true,
     "title": "3. the cleaning step drops duplicates"
    }
   ]
  },
  "dg_cli": {
   "assets": [
    "clean_orders",
    "daily_revenue",
    "raw_orders"
   ],
   "cron": "0 2 * * *",
   "schedule_after": "RUNNING",
   "schedule_before": "STOPPED",
   "sensors": [
    [
     "partner_files",
     "STOPPED"
    ],
    [
     "partner_files_fixed",
     "RUNNING"
    ]
   ]
  },
  "dg_lab": {
   "bad_days": [
    "2026-03-01",
    "2026-03-04",
    "2026-03-07"
   ],
   "cases": 12,
   "outages": [
    2,
    3,
    5,
    8
   ],
   "rows": 96
  },
  "dg_materialize": {
   "events": 23,
   "metadata": {
    "clean_orders": {
     "duplicates": 0,
     "null_amount": 0,
     "rows": 30
    },
    "daily_revenue": {
     "cents": 16000,
     "orders": 30
    }
   },
   "report": "2026-03-02: $160.00, best region East",
   "run": "SUCCESS",
   "steps": [
    "raw_orders",
    "raw_stores",
    "clean_orders",
    "store_dim",
    "clean_orders_no_repeated_order_ids",
    "daily_revenue",
    "revenue_report"
   ]
  },
  "dg_partitions": {
   "after_backfill": 6,
   "after_repair": 7,
   "missing_after": "none",
   "missing_before": "2026-03-04",
   "of": 7,
   "runs": 8
  },
  "dg_retry": {
   "append": {
    "attempts": 2,
    "rows": 60,
    "run": "SUCCESS"
   },
   "day": "2026-03-04",
   "day_rows": 30,
   "failed_attempts": 2,
   "replace": {
    "attempts": 2,
    "rows": 30,
    "run": "SUCCESS"
   },
   "rows": 30,
   "run": "SUCCESS"
  },
  "dg_select": {
   "error_classes": [
    "DagsterExecutionLoadInputError"
   ],
   "failures": 14,
   "runs": 48
  },
  "pf_backfill": {
   "first": "Failed",
   "repair": "Completed"
  },
  "pf_deploy": {
   "cron": "0 2 * * *",
   "entrypoint": "pf_flows.py:nightly",
   "history": "Scheduled > Pending > Submitting > Running > Completed",
   "manual_before": "Scheduled",
   "parameters": "{\"day\": \"2026-03-02\"}",
   "planned": 3,
   "planned_at": "02:00",
   "planned_params": "{\"day\": \"2026-03-02\"}",
   "pool_before": "NOT_READY",
   "pool_status_created": "Not ready",
   "tasks": [
    [
     "fetch-2026-03-03",
     "Completed"
    ],
    [
     "clean-2026-03-03",
     "Completed"
    ],
    [
     "load-2026-03-03",
     "Completed"
    ]
   ]
  },
  "pf_map_txn": {
   "map_error": "MappingLengthMismatch",
   "map_message": "Received iterable parameters with different lengths. Parameters for map must all be the same length. Got lengths: {'store': 4, 'rows': 30}",
   "sum": "$160.00",
   "txn_flow": "Failed",
   "txn_rows": 0,
   "txn_tasks": [
    [
     "write-day",
     "RolledBack"
    ],
    [
     "confirm-day",
     "Failed"
    ]
   ]
  },
  "plain": {
   "days": 7,
   "lines_of_code": 19,
   "week": "$1117.75",
   "week_cents": 111775
  },
  "shop": {
   "day2_by_store": {
    "Austin": 3925,
    "Boston": 4500,
    "Chicago": 4400,
    "Denver": 3175
   },
   "day2_cents": 16000,
   "day2_orders": 30,
   "days": 7,
   "dup_cents": 16300,
   "dup_day": "2026-03-03",
   "dup_true_cents": 16000,
   "feed_rows": 211,
   "first_day": "2026-03-01",
   "last_day": "2026-03-07",
   "null_cents": 15275,
   "null_day": "2026-03-05",
   "per_day": 30,
   "regions": [
    "South",
    "East",
    "Midwest",
    "West"
   ],
   "store_names": [
    "Austin",
    "Boston",
    "Chicago",
    "Denver"
   ],
   "stores": 4,
   "week_cents": 111775,
   "week_orders": 210
  }
 },
 "files": {
  "core.py": "\"\"\"The business rules of the nightly job. No orchestrator in this file.\"\"\"\n\n\ndef clean(rows):\n    \"\"\"Drop rows with no amount. Keep the first copy of each order id.\"\"\"\n    seen = set()\n    kept = []\n    nulls = dups = 0\n    for r in rows:\n        if r['amount_cents'] is None:\n            nulls += 1\n        elif r['order_id'] in seen:\n            dups += 1\n        else:\n            seen.add(r['order_id'])\n            kept.append(r)\n    return kept, {'null_amount': nulls, 'duplicates': dups}\n\n\ndef revenue(rows):\n    \"\"\"One day in numbers.\"\"\"\n    by_store = {}\n    for r in rows:\n        total = by_store.get(r['store'], 0)\n        by_store[r['store']] = total + r['amount_cents']\n    return {'orders': len(rows), 'cents': sum(by_store.values()),\n            'by_store': dict(sorted(by_store.items()))}\n\n\ndef dollars(cents):\n    return '$%d.%02d' % (cents // 100, cents % 100)\n",
  "dg_assets.py": "\"\"\"The nightly orders job as Dagster assets, for one day.\"\"\"\nimport dagster as dg\n\nimport core\nimport shop\nimport warehouse\n\nDAY = '2026-03-02'\n\n\nclass Warehouse(dg.ConfigurableResource):\n    path: str = 'warehouse.db'\n\n    def connect(self):\n        return warehouse.connect(self.path)\n\n\n@dg.asset(group_name='orders', retry_policy=dg.RetryPolicy(max_retries=2))\ndef raw_orders():\n    \"\"\"The day as the partner API sends it.\"\"\"\n    return shop.fetch(DAY)\n\n\n@dg.asset(group_name='orders')\ndef raw_stores():\n    return shop.stores()\n\n\n@dg.asset(group_name='orders')\ndef clean_orders(context: dg.AssetExecutionContext, raw_orders):\n    kept, dropped = core.clean(raw_orders)\n    context.add_output_metadata({'rows': len(kept), **dropped})\n    return kept\n\n\n@dg.asset_check(asset=clean_orders, blocking=True)\ndef no_repeated_order_ids(clean_orders):\n    ids = [r['order_id'] for r in clean_orders]\n    return dg.AssetCheckResult(passed=len(ids) == len(set(ids)),\n                               metadata={'rows': len(ids)})\n\n\n@dg.asset(group_name='orders')\ndef store_dim(raw_stores):\n    return {r['store']: r['region'] for r in raw_stores}\n\n\n@dg.asset(group_name='orders')\ndef daily_revenue(context: dg.AssetExecutionContext, clean_orders,\n                  store_dim, warehouse: Warehouse):\n    day = core.revenue(clean_orders)\n    by_region = {}\n    for store, cents in day['by_store'].items():\n        region = store_dim[store]\n        by_region[region] = by_region.get(region, 0) + cents\n    con = warehouse.connect()\n    warehouse_rows = day['orders']\n    con.execute('DELETE FROM daily_revenue WHERE day = ?', (DAY,))\n    con.execute('INSERT INTO daily_revenue VALUES (?, ?, ?)',\n                (DAY, warehouse_rows, day['cents']))\n    context.add_output_metadata({'orders': day['orders'],\n                                 'cents': day['cents']})\n    return {'day': DAY, 'cents': day['cents'], 'by_region': by_region}\n\n\n@dg.asset(group_name='orders')\ndef revenue_report(daily_revenue):\n    top = max(daily_revenue['by_region'].items(), key=lambda kv: kv[1])\n    return '%s: %s, best region %s' % (\n        daily_revenue['day'], core.dollars(daily_revenue['cents']), top[0])\n\n\nASSETS = [raw_orders, raw_stores, clean_orders, store_dim, daily_revenue,\n          revenue_report]\nCHECKS = [no_repeated_order_ids]\ndefs = dg.Definitions(assets=ASSETS, asset_checks=CHECKS,\n                      resources={'warehouse': Warehouse()})\n",
  "dg_checks.py": "\"\"\"Day 3 of the partner feed repeats one order. Three versions of the\njob: a blocking check, a check that only reports, and a cleaning step\nthat works.\"\"\"\nimport dgenv\nimport core\nimport shop\nimport dagster as dg\n\nDAY = '2026-03-03'\n\n\ndef build(blocking, dedupe):\n    @dg.asset(name='raw_orders')\n    def raw_orders():\n        return shop.fetch(DAY)\n\n    @dg.asset(name='clean_orders')\n    def clean_orders(raw_orders):\n        if dedupe:\n            return core.clean(raw_orders)[0]\n        return [r for r in raw_orders if r['amount_cents'] is not None]\n\n    @dg.asset_check(asset=clean_orders, blocking=blocking)\n    def no_repeated_order_ids(clean_orders):\n        ids = [r['order_id'] for r in clean_orders]\n        return dg.AssetCheckResult(passed=len(ids) == len(set(ids)),\n                                   metadata={'rows': len(ids),\n                                             'distinct': len(set(ids))})\n\n    @dg.asset(name='daily_revenue')\n    def daily_revenue(clean_orders):\n        return core.revenue(clean_orders)['cents']\n\n    return [raw_orders, clean_orders, no_repeated_order_ids, daily_revenue]\n\n\ninst = dgenv.instance()\nfor title, blocking, dedupe in [\n        ('1. the check blocks, the cleaning step forgets duplicates', True,\n         False),\n        ('2. the check only reports, the cleaning step forgets duplicates',\n         False, False),\n        ('3. the cleaning step drops duplicates', True, True)]:\n    result = dg.materialize(build(blocking, dedupe), instance=inst,\n                            run_config=dgenv.QUIET, raise_on_error=False)\n    dgenv.show(inst, result.dagster_run.run_id, title)\n    if result.success or not blocking:\n        print('daily_revenue = %d cents' % result.output_for_node(\n            'daily_revenue'))\n    else:\n        print('daily_revenue never started')\n    print('run %s' % result.dagster_run.status.value)\n    print()\nprint('the real total for %s is %d cents' % (\n    DAY, core.revenue(shop.orders(DAY))['cents']))\n",
  "dg_cli.py": "\"\"\"The Dagster command line, on the files of this folder. No server runs:\neach command loads the code, reads or writes the instance in ./dagster_home,\nand stops.\"\"\"\nimport os\nimport re\nimport subprocess\nimport sys\n\nimport dgenv\n\nANSI = re.compile(r'\\x1b\\[[0-9;]*m')\nBIN = os.path.join(os.path.dirname(sys.executable), 'dagster')\n\n\ndef dagster(*args):\n    print('$ dagster ' + ' '.join(args))\n    r = subprocess.run([BIN, *args], capture_output=True, text=True,\n                       env=dict(os.environ, PYTHONWARNINGS='ignore'))\n    for line in (ANSI.sub('', r.stdout)).splitlines():\n        if 'dagster.code_server' not in line and line.strip():\n            print(line)\n\n\ndagster('asset', 'list', '-f', 'dg_daily.py')\ndagster('job', 'list', '-f', 'dg_daily.py')\ndagster('schedule', 'list', '-f', 'dg_daily.py')\ndagster('schedule', 'start', 'nightly_schedule', '-f', 'dg_daily.py')\ndagster('sensor', 'start', 'partner_files_fixed', '-f', 'dg_daily.py')\ndagster('schedule', 'list', '-f', 'dg_daily.py')\ndagster('sensor', 'list', '-f', 'dg_daily.py')\n",
  "dg_daily.py": "\"\"\"The same assets with one partition for each day, a schedule and two\nsensors for the partner files.\"\"\"\nimport json\nimport os\n\nimport dagster as dg\n\nimport core\nimport shop\nimport warehouse\n\ndaily = dg.DailyPartitionsDefinition(start_date='2026-03-01',\n                                     end_date='2026-03-08')\n\n\nclass Warehouse(dg.ConfigurableResource):\n    path: str = 'warehouse.db'\n\n    def connect(self):\n        return warehouse.connect(self.path)\n\n\n@dg.asset(partitions_def=daily, group_name='orders',\n          retry_policy=dg.RetryPolicy(max_retries=2))\ndef raw_orders(context: dg.AssetExecutionContext):\n    return shop.fetch(context.partition_key)\n\n\n@dg.asset(partitions_def=daily, group_name='orders')\ndef clean_orders(context: dg.AssetExecutionContext, raw_orders):\n    kept, dropped = core.clean(raw_orders)\n    context.add_output_metadata({'rows': len(kept), **dropped})\n    return kept\n\n\n@dg.asset(partitions_def=daily, group_name='orders')\ndef daily_revenue(context: dg.AssetExecutionContext, clean_orders,\n                  warehouse: Warehouse):\n    day = context.partition_key\n    rev = core.revenue(clean_orders)\n    con = warehouse.connect()\n    con.execute('DELETE FROM daily_revenue WHERE day = ?', (day,))\n    con.execute('INSERT INTO daily_revenue VALUES (?, ?, ?)',\n                (day, rev['orders'], rev['cents']))\n    context.add_output_metadata(rev['by_store'] | {'cents': rev['cents']})\n    return rev['cents']\n\n\nnightly = dg.define_asset_job(\n    'nightly', selection=[raw_orders, clean_orders, daily_revenue])\nnightly_schedule = dg.build_schedule_from_partitioned_job(\n    nightly, hour_of_day=2, minute_of_hour=0)\n\nINBOX = 'inbox'\n\n\ndef day_of(name):\n    \"\"\"orders_2026-03-04.json is the file for 2026-03-04.\"\"\"\n    return name[len('orders_'):-len('.json')]\n\n\ndef request(name):\n    \"\"\"One run for one file. The file name is the run key.\"\"\"\n    return dg.RunRequest(run_key=name, partition_key=day_of(name))\n\n\n@dg.sensor(job=nightly, minimum_interval_seconds=30)\ndef partner_files(context: dg.SensorEvaluationContext):\n    \"\"\"The first version: the cursor is the highest file name seen.\"\"\"\n    last = context.cursor or ''\n    names = sorted(n for n in os.listdir(INBOX) if n > last)\n    if not names:\n        return dg.SkipReason('no file after ' + (last or 'the start'))\n    context.update_cursor(names[-1])\n    return [request(n) for n in names]\n\n\n@dg.sensor(job=nightly, minimum_interval_seconds=30)\ndef partner_files_fixed(context: dg.SensorEvaluationContext):\n    \"\"\"The second version: the cursor is the list of files already seen.\"\"\"\n    seen = set(json.loads(context.cursor or '[]'))\n    names = sorted(n for n in os.listdir(INBOX) if n not in seen)\n    if not names:\n        return dg.SkipReason('every file in the inbox was seen')\n    context.update_cursor(json.dumps(sorted(seen | set(names))))\n    return [request(n) for n in names]\n\n\ndefs = dg.Definitions(\n    assets=[raw_orders, clean_orders, daily_revenue], jobs=[nightly],\n    schedules=[nightly_schedule],\n    sensors=[partner_files, partner_files_fixed],\n    resources={'warehouse': Warehouse()})\n",
  "dg_lab_backfill.py": "\"\"\"The backfill lab. The partner API fails some calls in a row on one day.\nFor each outage length and each bad day: the seven runs of a backfill,\nthen runs of only the failed day until it works. Every case has its own\ninstance, its own warehouse and its own fault file.\"\"\"\nimport dgenv\nimport dg_daily\nimport shop\nimport dagster as dg\n\nASSETS = [dg_daily.raw_orders, dg_daily.clean_orders,\n          dg_daily.daily_revenue]\nOUTAGES = [2, 3, 5, 8]\nBAD_DAYS = ['2026-03-01', '2026-03-04', '2026-03-07']\n\n\ndef missing(inst):\n    done = inst.get_materialized_partitions(dg.AssetKey('daily_revenue'))\n    return [d for d in shop.DAYS if d not in done]\n\n\ndef show(case, stage, day, result, attempts, inst):\n    left = ','.join(d[8:] for d in missing(inst)) or '-'\n    print('lab: %s | %s | %s | %s | %s | %d | %s' % (\n        case, stage, day, result.dagster_run.status.value, attempts,\n        len(inst.get_runs()), left))\n\n\nn = 0\nfor outage in OUTAGES:\n    for bad in BAD_DAYS:\n        n += 1\n        case = '%d %s' % (outage, bad)\n        inst = dgenv.new_instance('lab%02d' % n)\n        res = {'warehouse': dg_daily.Warehouse(path='lab%02d.db' % n)}\n        shop.set_faults({bad: outage})\n        for day in shop.DAYS:\n            r, steps, attempts = dgenv.run_partition(inst, ASSETS, res, day)\n            show(case, 'backfill', day, r, attempts, inst)\n        press = 0\n        while missing(inst) and press < 4:\n            press += 1\n            r, steps, attempts = dgenv.run_partition(inst, ASSETS, res,\n                                                     missing(inst)[0])\n            show(case, 'repair %d' % press, bad, r, attempts, inst)\n",
  "dg_materialize.py": "\"\"\"Run the six assets of the nightly job once and print the event log.\"\"\"\nimport os\n\nimport dgenv\nimport dg_assets\nimport dagster as dg\n\ninst = dgenv.instance()\nresult = dg.materialize(dg_assets.ASSETS + dg_assets.CHECKS, instance=inst,\n                        resources={'warehouse': dg_assets.Warehouse()},\n                        run_config=dgenv.QUIET)\nrun = result.dagster_run\nprint('run %s' % run.status.value)\ndgenv.show(inst, run.run_id)\nprint()\nfor key in ['raw_orders', 'raw_stores', 'clean_orders', 'store_dim',\n            'daily_revenue', 'revenue_report']:\n    path = os.path.join(dgenv.HOME, 'storage', key)\n    print('storage/%-15s %d bytes' % (key, os.path.getsize(path)))\nprint()\nprint('revenue_report:', result.output_for_node('revenue_report'))\n",
  "dg_partitions.py": "\"\"\"Seven days, one run for each day. Day 4 cannot reach the partner API.\"\"\"\nimport dgenv\nimport dg_daily\nimport shop\nimport dagster as dg\n\ninst = dgenv.instance()\nRES = {'warehouse': dg_daily.Warehouse()}\nASSETS = [dg_daily.raw_orders, dg_daily.clean_orders,\n          dg_daily.daily_revenue]\n\n\ndef table(title):\n    print(title)\n    print('%-11s %-8s %-11s %-12s %-13s %s' % (\n        'partition', 'run', 'raw_orders', 'clean_orders', 'daily_revenue',\n        'attempts'))\n\n\ndef run_day(day):\n    r, steps, attempts = dgenv.run_partition(inst, ASSETS, RES, day)\n    print('%-11s %-8s %-11s %-12s %-13s %d' % (\n        day, r.dagster_run.status.value, steps['raw_orders'],\n        steps['clean_orders'], steps['daily_revenue'], attempts))\n\n\ndef status():\n    done = inst.get_materialized_partitions(dg.AssetKey('daily_revenue'))\n    missing = [d for d in shop.DAYS if d not in done]\n    print('daily_revenue: %d of %d partitions materialized, missing: %s' % (\n        len(done), len(shop.DAYS), ', '.join(missing) or 'none'))\n\n\nshop.set_faults({'2026-03-04': 5})\ntable('backfill of 7 days, the partner API is down on 2026-03-04')\nfor day in shop.DAYS:\n    run_day(day)\nstatus()\nprint()\nshop.set_faults({})\ntable('the partner API is back: run only the missing partition')\nrun_day('2026-03-04')\nstatus()\nprint('runs recorded: %d' % len(inst.get_runs()))\n",
  "dg_retry.py": "\"\"\"What a retry does. Two failures of the partner API, then it works. And a\nload that fails after it wrote its rows.\"\"\"\nimport dgenv\nimport core\nimport shop\nimport warehouse\nimport dagster as dg\n\nDAY = '2026-03-04'\ninst = dgenv.instance()\n\n\n@dg.asset(retry_policy=dg.RetryPolicy(max_retries=2))\ndef raw_orders():\n    return shop.fetch(DAY)\n\n\nshop.set_faults({DAY: 2})\nresult = dg.materialize([raw_orders], instance=inst, run_config=dgenv.QUIET)\ndgenv.show(inst, result.dagster_run.run_id,\n           '1. two failures of the partner API, then it works')\nprint('run %s, %d rows' % (result.dagster_run.status.value,\n                           len(result.output_for_node('raw_orders'))))\nprint()\n\n\ndef load(replace):\n    @dg.asset(name='load_orders',\n              retry_policy=dg.RetryPolicy(max_retries=1))\n    def load_orders():\n        rows = core.clean(shop.feed(DAY))[0]\n        con = warehouse.connect('load_%s.db' % replace)\n        if replace:\n            warehouse.replace_day(con, DAY, rows)\n        else:\n            warehouse.append_day(con, rows)\n        shop.confirm(DAY)\n        return len(rows)\n    return load_orders\n\n\nTITLES = [\n    (False, '2. a load that appends, then the confirmation fails once'),\n    (True, '3. a load that replaces the day, same failure')]\nfor replace, title in TITLES:\n    shop.set_faults({'confirm ' + DAY: 1})\n    result = dg.materialize([load(replace)], instance=inst,\n                            run_config=dgenv.QUIET)\n    attempts = sum(1 for e in dgenv.events(inst, result.dagster_run.run_id)\n                   if e[0] in ('STEP_START', 'STEP_RESTARTED'))\n    con = warehouse.connect('load_%s.db' % replace)\n    print(title)\n    print('run %s after %d attempts, %d rows in the warehouse for %s' % (\n        result.dagster_run.status.value, attempts,\n        warehouse.rows_in(con, DAY), DAY))\n    print()\nprint('the day holds %d orders' % len(core.clean(shop.feed(DAY))[0]))\n",
  "dg_select.py": "\"\"\"Which assets run when you select one? Every asset, four ways, on an\ninstance that is empty and on one that already ran the whole graph.\"\"\"\nimport dgenv\nimport dg_assets\nimport dagster as dg\n\nALL = dg_assets.ASSETS + dg_assets.CHECKS\nNAMES = ['raw_orders', 'raw_stores', 'clean_orders', 'store_dim',\n         'daily_revenue', 'revenue_report']\nSYNTAX = {'only': '%s', 'downstream': '%s*', 'upstream': '*%s',\n          'both': '*%s*'}\n\n\ndef ran(result):\n    seen = []\n    for e in result.all_events:\n        if e.event_type_value == 'ASSET_MATERIALIZATION':\n            seen.append(e.event_specific_data.materialization.asset_key\n                        .to_user_string())\n    return seen\n\n\ndef run(name, selection, warm):\n    inst = dgenv.new_instance(name)\n    res = {'warehouse': dg_assets.Warehouse()}\n    if warm:\n        dg.materialize(ALL, instance=inst, resources=res,\n                       run_config=dgenv.QUIET)\n    return dg.materialize(ALL, instance=inst, resources=res,\n                          selection=selection, run_config=dgenv.QUIET,\n                          raise_on_error=False)\n\n\nn = 0\nfor warm in (False, True):\n    for asset in NAMES:\n        for op, pattern in SYNTAX.items():\n            n += 1\n            sel = pattern % asset\n            r = run('i%02d' % n, sel, warm)\n            err = ''\n            if not r.success:\n                fails = [e for e in r.all_events\n                         if e.event_type_value == 'STEP_FAILURE']\n                err = fails[0].event_specific_data.error.cls_name\n            print('select: %s | %s | %s | %s | %s | %s' % (\n                'warm' if warm else 'empty', sel,\n                'SUCCESS' if r.success else 'FAILURE',\n                ','.join(ran(r)) or '-', err or '-', op))\n",
  "dg_test.py": "\"\"\"Testing assets: call the function, run the graph, swap the resource.\"\"\"\nimport os\n\nimport dgenv\nimport core\nimport dg_assets\nimport shop\nimport warehouse\nimport dagster as dg\n\n\ndef test_clean_orders_drops_the_repeat():\n    rows = shop.feed('2026-03-03')\n    ctx = dg.build_asset_context()\n    kept = dg_assets.clean_orders(ctx, rows)\n    assert len(rows) == 31 and len(kept) == 30\n    assert ctx.get_output_metadata('result')['duplicates'] == 1\n\n\ndef test_check_sees_a_repeat():\n    rows = shop.feed('2026-03-03')\n    res = dg_assets.no_repeated_order_ids(rows)\n    assert not res.passed and res.metadata['rows'].value == 31\n\n\ndef test_graph_runs_in_memory():\n    res = dg.materialize(dg_assets.ASSETS + dg_assets.CHECKS,\n                         resources={'warehouse': dg_assets.Warehouse(\n                             path=':memory:')},\n                         run_config=dgenv.QUIET)\n    assert res.success\n    assert res.output_for_node('revenue_report').startswith('2026-03-02')\n\n\ndef test_resource_decides_where_it_writes():\n    for path in ('first.db', 'second.db'):\n        res = {'warehouse': dg_assets.Warehouse(path=path)}\n        dg.materialize(dg_assets.ASSETS + dg_assets.CHECKS,\n                       resources=res, run_config=dgenv.QUIET)\n    for path in ('first.db', 'second.db'):\n        con = warehouse.connect(path)\n        sql = 'SELECT COUNT(*) FROM daily_revenue'\n        assert con.execute(sql).fetchone()[0] == 1\n    assert sorted(f for f in os.listdir('.') if f.endswith('.db')) == [\n        'first.db', 'second.db']\n\n\nfor name, fn in sorted(globals().items()):\n    if name.startswith('test_'):\n        try:\n            fn()\n            print('PASS %s' % name)\n        except AssertionError as e:\n            print('FAIL %s %r' % (name, e))\n",
  "dg_ticks.py": "\"\"\"A schedule tick and the ticks of two sensors, evaluated by hand.\nThe daemon is what calls them every few seconds in a real deployment.\"\"\"\nimport datetime as dt\nimport json\nimport os\n\nimport dgenv\nimport dg_daily\nimport dagster as dg\n\ninst = dgenv.instance()\nrepo = dg_daily.defs.get_repository_def()\nUTC = dt.timezone.utc\n\nschedule = repo.get_schedule_def(dg_daily.nightly_schedule.name)\nprint('schedule: nightly at 02:00, one partition each day')\nfor at in [dt.datetime(2026, 3, 2, 2, tzinfo=UTC),\n           dt.datetime(2026, 3, 3, 2, tzinfo=UTC),\n           dt.datetime(2026, 3, 8, 2, tzinfo=UTC)]:\n    ctx = dg.build_schedule_context(scheduled_execution_time=at,\n                                    repository_def=repo)\n    out = schedule.evaluate_tick(ctx)\n    reqs = out.run_requests or []\n    print('tick at %s -> %s' % (at.strftime('%Y-%m-%d %H:%M'), ', '.join(\n        'run partition ' + r.partition_key for r in reqs) or 'no run'))\nprint()\n\nos.makedirs(dg_daily.INBOX)\n\n\ndef drop(day):\n    path = os.path.join(dg_daily.INBOX, 'orders_%s.json' % day)\n    with open(path, 'w') as f:\n        json.dump([], f)\n\n\nTIMELINE = [['2026-03-01', '2026-03-02'], [], ['2026-03-04'],\n            ['2026-03-03']]\n\n\ndef short(cursor):\n    \"\"\"The cursor with the file names cut down to month and day.\"\"\"\n    if cursor is None:\n        return 'cursor none'\n    names = json.loads(cursor) if cursor.startswith('[') else [cursor]\n    days = ','.join(n[len('orders_2026-'):-len('.json')] for n in names)\n    return ('seen ' if cursor.startswith('[') else 'cursor ') + days\n\n\ndef ticks(sensor):\n    print('sensor %s' % sensor.name)\n    cursor = None\n    for n, files in enumerate(TIMELINE, 1):\n        for day in files:\n            drop(day)\n        ctx = dg.build_sensor_context(instance=inst, cursor=cursor,\n                                      repository_def=repo)\n        out = sensor.evaluate_tick(ctx)\n        cursor = out.cursor\n        asked = [dg_daily.day_of(r.run_key) for r in out.run_requests or []]\n        print('tick %d | new files: %-10s | runs: %-22s | %s' % (\n            n, ','.join(d[5:] for d in files) or '-',\n            ','.join(d[5:] for d in asked) or '-',\n            out.skip_message or short(cursor)))\n    for name in sorted(os.listdir(dg_daily.INBOX)):\n        os.remove(os.path.join(dg_daily.INBOX, name))\n    print()\n\n\nticks(dg_daily.partner_files)\nticks(dg_daily.partner_files_fixed)\n",
  "dgenv.py": "\"\"\"Helpers for the Dagster programs: an instance in ./dagster_home and a\nprinter for the event log. Dagster keeps its runs and events in SQLite\nthere.\"\"\"\nimport os\nimport re\n\nHOME = os.path.abspath('dagster_home')\nos.makedirs(HOME, exist_ok=True)\nos.environ['DAGSTER_HOME'] = HOME\nwith open(os.path.join(HOME, 'dagster.yaml'), 'w') as f:\n    f.write('telemetry:\\n  enabled: false\\n')\n\nimport dagster as dg  # noqa: E402\n\nSHOWN = ('PIPELINE_START', 'STEP_START', 'ASSET_MATERIALIZATION',\n         'ASSET_CHECK_EVALUATION', 'STEP_UP_FOR_RETRY', 'STEP_RESTARTED',\n         'STEP_FAILURE', 'STEP_SUCCESS', 'PIPELINE_SUCCESS',\n         'PIPELINE_FAILURE')\n\n\nQUIET = {'loggers': {'console': {'config': {'log_level': 'CRITICAL'}}}}\n\n\ndef instance():\n    return dg.DagsterInstance.get()\n\n\ndef new_instance(name):\n    \"\"\"A fresh instance in ./instances/<name>, for a program that needs\n    many of them. It has its own SQLite files and no history.\"\"\"\n    folder = os.path.join(os.path.abspath('instances'), name)\n    os.makedirs(folder)\n    with open(os.path.join(folder, 'dagster.yaml'), 'w') as f:\n        f.write('telemetry:\\n  enabled: false\\n')\n    return dg.DagsterInstance.local_temp(tempdir=folder)\n\n\ndef run_partition(inst, assets, resources, day):\n    \"\"\"Materialize one partition of the assets in one run. Returns the\n    result, the state of each step and the attempts of the first step.\"\"\"\n    result = dg.materialize(assets, partition_key=day, instance=inst,\n                            resources=resources, run_config=QUIET,\n                            raise_on_error=False)\n    steps = {a.key.to_user_string(): 'not started' for a in assets}\n    first = assets[0].key.to_user_string()\n    attempts = 0\n    for entry in inst.all_logs(result.dagster_run.run_id):\n        ev = entry.dagster_event\n        if not ev or not ev.step_key:\n            continue\n        if ev.event_type_value == 'STEP_SUCCESS':\n            steps[ev.step_key] = 'ok'\n        if ev.event_type_value == 'STEP_FAILURE':\n            steps[ev.step_key] = 'failed'\n        if ev.step_key == first and ev.event_type_value in (\n                'STEP_START', 'STEP_RESTARTED'):\n            attempts += 1\n    return result, steps, attempts\n\n\ndef detail(ev):\n    data = ev.event_specific_data\n    if ev.event_type_value == 'ASSET_MATERIALIZATION':\n        m = data.materialization\n        meta = {k: v.value for k, v in m.metadata.items() if k != 'path'}\n        return '%s %s' % (m.asset_key.to_user_string(), meta or '')\n    if ev.event_type_value == 'ASSET_CHECK_EVALUATION':\n        return '%s %s' % (data.check_name,\n                          'passed' if data.passed else 'FAILED')\n    if ev.event_type_value == 'STEP_FAILURE':\n        err = data.error\n        return '%s: %s' % (err.cls_name, re.sub(\n            r'^[\\w.]+: ', '', err.message.strip().split('\\n')[0]))\n    return ''\n\n\ndef events(inst, run_id):\n    \"\"\"The shown events of one run, in order: (type, step, detail).\"\"\"\n    out = []\n    attempt = {}\n    for entry in inst.all_logs(run_id):\n        ev = entry.dagster_event\n        if not ev or ev.event_type_value not in SHOWN:\n            continue\n        step = ev.step_key or ''\n        if ev.event_type_value in ('STEP_START', 'STEP_RESTARTED'):\n            attempt[step] = attempt.get(step, 0) + 1\n        text = detail(ev)\n        if ev.event_type_value == 'STEP_UP_FOR_RETRY':\n            err = ev.event_specific_data.error\n            err = err.cause or err\n            text = 'attempt %d failed: %s: %s' % (\n                attempt[step], err.cls_name, re.sub(\n                    r'^[\\w.]+: ', '', err.message.strip().split('\\n')[0]))\n        out.append((ev.event_type_value, step, text))\n    return out\n\n\ndef show(inst, run_id, title=None):\n    if title:\n        print(title)\n    print('%-24s %-28s %s' % ('event', 'step', 'detail'))\n    for t, step, d in events(inst, run_id):\n        print('%-24s %-28s %s' % (t, step, d))\n",
  "pf_backfill.py": "\"\"\"A backfill is a flow that calls a flow for each day. Day 4 fails.\"\"\"\nimport pfenv\nimport shop\nfrom pf_flows import nightly\nfrom prefect import flow\n\n\n@flow(flow_run_name='backfill-{label}')\ndef backfill(days, label):\n    states = [nightly(d, return_state=True) for d in days]\n    failed = [d for d, s in zip(days, states) if s.is_failed()]\n    if failed:\n        raise RuntimeError('failed days: ' + ', '.join(failed))\n    return len(days)\n\n\nshop.set_faults({'2026-03-04': 5})\nfirst = backfill(shop.DAYS, 'all', return_state=True)\nprint('backfill-all: %s' % first.name)\nshop.set_faults({})\nsecond = backfill(['2026-03-04'], 'repair', return_state=True)\nprint('backfill-repair: %s' % second.name)\npfenv.settle(10)\nprint()\nprint('%-18s %s' % ('flow run', 'state'))\nfor name, state in pfenv.query(\n        'SELECT name, state_name FROM flow_run ORDER BY start_time, name'):\n    print('%-18s %s' % (name, state))\n",
  "pf_cache.py": "\"\"\"Caching. One flow, run for day 2, day 2 again and day 3, with four cache\nsettings for the cleaning task.\"\"\"\nimport pfenv\nimport core\nimport shop\nfrom prefect import flow, task\nfrom prefect.cache_policies import INPUTS, NO_CACHE, TASK_SOURCE\n\nCALLS = {}\n\n\ndef make(label, **options):\n    @task(name='clean', task_run_name='clean-' + label + '-{day}',\n          **options)\n    def clean(rows, day):\n        CALLS[label] = CALLS.get(label, 0) + 1\n        return core.clean(rows)[0]\n\n    @flow(name='cache-' + label, flow_run_name=label + '-{n}-{day}')\n    def run(day, n):\n        return len(clean(shop.feed(day), day))\n    return run\n\n\nVARIANTS = [('default', {}),\n            ('inputs', {'cache_policy': INPUTS}),\n            ('inputs+source', {'cache_policy': INPUTS + TASK_SOURCE}),\n            ('no-cache', {'cache_policy': NO_CACHE})]\nDAYS = ['2026-03-02', '2026-03-02', '2026-03-03']\n\ndone = []\nfor label, options in VARIANTS:\n    flow_fn = make(label, **options)\n    for n, day in enumerate(DAYS, 1):\n        before = CALLS.get(label, 0)\n        flow_fn(day, n)\n        done.append((label, n, day, CALLS.get(label, 0) - before))\npfenv.settle(len(done))\n\nprint('%-14s %-4s %-11s %-10s %s' % ('cache policy', 'run', 'day', 'state',\n                                     'the code'))\nfor label, n, day, ran in done:\n    state = pfenv.query(\n        'SELECT t.state_name FROM task_run t JOIN flow_run f ON '\n        'f.id = t.flow_run_id WHERE f.name = ?',\n        ('%s-%d-%s' % (label, n, day),))[0][0]\n    print('%-14s %-4d %-11s %-10s %s' % (label, n, day, state,\n                                         'ran' if ran else 'did not run'))\n",
  "pf_deploy.py": "\"\"\"A real deployment. Start a Prefect server, make a work pool, deploy\nthe nightly flow, create a run, let a worker pick it up once, and read\nthe states. The server runs in a second process and is stopped at the\nend.\"\"\"\nimport contextlib\nimport io\nimport os\nimport re\nimport socket\nimport subprocess\nimport sys\nimport time\nimport urllib.request\n\nimport pfenv\nfrom prefect import flow\n\nBIN = os.path.dirname(sys.executable)\nPREFECT = os.path.join(BIN, 'prefect')\nUUID = re.compile(r'[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-'\n                  r'[0-9a-f]{12}')\n# A log line that starts with a clock time. The worker prints one when it\n# stops with an event still unsent. It appears on some runs only, so the\n# recording leaves it out.\nCLOCK_LINE = re.compile(r'^\\d\\d:\\d\\d:\\d\\d\\.\\d+ \\| ')\n\n\ndef free_port():\n    with socket.socket() as s:\n        s.bind(('127.0.0.1', 0))\n        return s.getsockname()[1]\n\n\nPORT = free_port()\nAPI = 'http://127.0.0.1:%d/api' % PORT\nos.environ['PREFECT_API_URL'] = API\n\n\ndef say(text):\n    text = UUID.sub('<id>', text.rstrip())\n    text = re.sub(r\"Created flow run '[\\w-]+'\", \"Created flow run '<name>'\",\n                  text)\n    print(text)\n\n\ndef prefect(*args):\n    print('$ prefect ' + ' '.join(args))\n    r = subprocess.run([PREFECT, *args], capture_output=True, text=True,\n                       timeout=180)\n    for line in (r.stdout + r.stderr).splitlines():\n        if line.strip() and 'Scheduled start time' not in line and (\n                not line.startswith('Discovered type')) and (\n                not CLOCK_LINE.match(line)):\n            say(line.replace('127.0.0.1:%d' % PORT, '127.0.0.1:4200'))\n\n\nserver = subprocess.Popen(\n    [PREFECT, 'server', 'start', '--host', '127.0.0.1',\n     '--port', str(PORT)],\n    stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)\ntry:\n    for _ in range(120):\n        try:\n            if urllib.request.urlopen(API + '/health').status == 200:\n                break\n        except OSError:\n            time.sleep(0.5)\n    print('$ prefect server start')\n    print('the API answers at http://127.0.0.1:4200/api')\n    prefect('work-pool', 'create', 'local', '--type', 'process')\n    with contextlib.redirect_stdout(io.StringIO()):\n        flow.from_source(source=os.getcwd(),\n                         entrypoint='pf_flows.py:nightly').deploy(\n            name='nightly-prod', work_pool_name='local', cron='0 2 * * *',\n            parameters={'day': '2026-03-02'}, build=False, push=False)\n    print('deployed nightly-orders/nightly-prod to the work pool local')\n    print()\n    print('the server stored this deployment:')\n    name, entry, params, paused = pfenv.query(\n        'SELECT name, entrypoint, parameters, paused FROM deployment')[0]\n    print('  %s: entrypoint %s' % (name, entry))\n    print('  parameters %s, paused: %s' % (\n        params, 'yes' if paused else 'no'))\n    sched, active = pfenv.query(\n        'SELECT schedule, active FROM deployment_schedule')[0]\n    print('  schedule %s, active: %s' % (sched, 'yes' if active else 'no'))\n    for _ in range(180):\n        planned = pfenv.query(\n            'SELECT substr(expected_start_time, 12, 5) FROM flow_run '\n            'WHERE auto_scheduled = 1 AND state_name = ?', ('Scheduled',))\n        if planned:\n            break\n        time.sleep(0.5)\n    print('  runs that the scheduler planned: %d, at %s' % (\n        len(planned), ', '.join(sorted({p[0] for p in planned}))))\n    planned_params = pfenv.query(\n        'SELECT DISTINCT parameters FROM flow_run '\n        'WHERE auto_scheduled = 1 AND state_name = ?', ('Scheduled',))\n    print('  parameters of those runs: %s' % ', '.join(\n        p[0] for p in planned_params))\n    print()\n    prefect('deployment', 'run', 'nightly-orders/nightly-prod',\n            '--param', 'day=2026-03-03')\n    time.sleep(1)\n    print()\n    print('before the worker:')\n    for row in pfenv.query(\"SELECT state_name, parameters FROM flow_run \"\n                           \"WHERE state_name = 'Scheduled' AND \"\n                           \"parameters LIKE '%2026-03-03%'\"):\n        print('  manual run: %s, parameters %s' % row)\n    print('  work pool status: %s' % pfenv.query(\n        'SELECT status FROM work_pool')[0][0])\n    print()\n    prefect('worker', 'start', '--pool', 'local', '--run-once')\n    time.sleep(1)\n    print()\n    print('after the worker:')\n    name = 'nightly-2026-03-03'\n    print('  %s: %s' % (name, ' > '.join(pfenv.history('flow', name))))\n    for task, state, count in pfenv.task_runs(name):\n        print('    %-18s %s' % (task, state))\nfinally:\n    server.terminate()\n    server.wait(timeout=30)\nprint('the server was stopped')\n",
  "pf_flow.py": "\"\"\"One flow, three days. Day 3 repeats an order. The partner API fails\ntwice on day 4, and the fetch task has two retries. Then read every state\nfrom SQLite.\"\"\"\nimport pfenv\nimport shop\nfrom pf_flows import nightly\n\nshop.set_faults({'2026-03-04': 2})\nstates = {}\nfor day in ['2026-03-02', '2026-03-03', '2026-03-04']:\n    state = nightly(day, return_state=True)\n    states[day] = state\n    r = state.result()\n    print('flow nightly-%s: %s, %d orders, %d cents, %d null, %d dup' % (\n        day, state.name, r['orders'], r['cents'], r['null_amount'],\n        r['duplicates']))\npfenv.settle(3)\nprint()\nfor day in states:\n    name = 'nightly-' + day\n    print('%s: %s' % (name, ' > '.join(pfenv.history('flow', name))))\n    for task, state, count in pfenv.task_runs(name):\n        print('  %-18s %-10s %d run%s: %s' % (\n            task, state, count, '' if count == 1 else 's',\n            ' > '.join(pfenv.history('task', task))))\n",
  "pf_flows.py": "\"\"\"The nightly orders job as a Prefect flow.\"\"\"\nfrom prefect import flow, task\n\nimport core\nimport shop\nimport warehouse\n\n\n@task(retries=2, retry_delay_seconds=0, task_run_name='fetch-{day}')\ndef fetch(day):\n    return shop.fetch(day)\n\n\n@task(task_run_name='clean-{day}')\ndef clean(rows, day):\n    return core.clean(rows)\n\n\n@task(task_run_name='load-{day}')\ndef load(rows, day):\n    con = warehouse.connect()\n    warehouse.replace_day(con, day, rows)\n    rev = core.revenue(rows)\n    warehouse.save_revenue(con, day, rev['orders'], rev['cents'])\n    return rev\n\n\n@flow(name='nightly-orders', flow_run_name='nightly-{day}')\ndef nightly(day: str):\n    rows = fetch(day)\n    kept, dropped = clean(rows, day)\n    rev = load(kept, day)\n    return {'day': day, 'orders': rev['orders'], 'cents': rev['cents'],\n            **dropped}\n",
  "pf_lab_retry.py": "\"\"\"The retry lab. One task fetches a day from the partner API. The API\nfails some calls in a row and the task has some retries. What states,\nand how many runs? One flow run for each pair.\"\"\"\nimport pfenv\nimport shop\nfrom prefect import flow, task\n\nDAY = '2026-03-02'\nFAILURES = [0, 1, 2, 3, 4]\nRETRIES = [0, 1, 2, 3]\n\n\ndef make(retries):\n    @task(name='fetch', retries=retries, retry_delay_seconds=0,\n          task_run_name='fetch-{label}')\n    def fetch(day, label):\n        return len(shop.fetch(day))\n\n    @flow(name='lab-retry-%d' % retries, flow_run_name='lab-{label}')\n    def run(label):\n        return fetch(DAY, label)\n    return run\n\n\nFLOWS = {r: make(r) for r in RETRIES}\npairs = []\nfor failures in FAILURES:\n    for retries in RETRIES:\n        label = 'f%d-r%d' % (failures, retries)\n        shop.set_faults({DAY: failures})\n        FLOWS[retries](label, return_state=True)\n        pairs.append((failures, retries, label))\npfenv.settle(len(pairs))\n\nprint('# failures | retries | flow | task | runs | states of the task')\nfor failures, retries, label in pairs:\n    flow_state = pfenv.query(\n        'SELECT state_name FROM flow_run WHERE name = ?',\n        ('lab-' + label,))[0][0]\n    task_name = 'fetch-' + label\n    state, count = pfenv.query(\n        'SELECT state_name, run_count FROM task_run WHERE name = ?',\n        (task_name,))[0]\n    print('lab: %d | %d | %s | %s | %d | %s' % (\n        failures, retries, flow_state, state, count,\n        ' > '.join(pfenv.history('task', task_name))))\n",
  "pf_map_txn.py": "\"\"\"Fan out with map, then a transaction that rolls back.\"\"\"\nimport pfenv\nimport core\nimport shop\nimport warehouse\nfrom prefect import flow, task\nfrom prefect.transactions import transaction\nfrom prefect.utilities.annotations import unmapped\n\nDAY = '2026-03-02'\n\n\n@task(task_run_name='store-{store}')\ndef store_total(store, rows):\n    return store, core.revenue([r for r in rows if r['store'] == store])\n\n\n@flow(flow_run_name='fan-out')\ndef fan_out():\n    rows = shop.feed(DAY)\n    futures = store_total.map(shop.STORES, rows=unmapped(rows))\n    return dict(f.result() for f in futures)\n\n\n@flow(flow_run_name='fan-out-bug')\ndef fan_out_bug():\n    rows = shop.feed(DAY)\n    futures = store_total.map(shop.STORES, rows=rows)\n    return dict(f.result() for f in futures)\n\n\ntry:\n    fan_out_bug()\nexcept Exception as e:\n    print('without unmapped: %s: %s' % (type(e).__name__, e))\nprint()\ntotals = fan_out()\nfor store, rev in totals.items():\n    print('%-8s %2d orders %s' % (store, rev['orders'],\n                                  core.dollars(rev['cents'])))\nprint('sum of the stores: %s' % core.dollars(\n    sum(t['cents'] for t in totals.values())))\nprint()\n\ncon = warehouse.connect()\n\n\n@task(task_run_name='write-day')\ndef write_day():\n    warehouse.append_day(con, core.clean(shop.feed(DAY))[0])\n\n\n@write_day.on_rollback\ndef undo_write(txn):\n    con.execute('DELETE FROM orders_clean WHERE day = ?', (DAY,))\n\n\n@task(task_run_name='confirm-day')\ndef confirm_day():\n    shop.confirm(DAY)\n\n\n@flow(flow_run_name='with-transaction')\ndef with_transaction():\n    with transaction():\n        write_day()\n        confirm_day()\n\n\nshop.set_faults({'confirm ' + DAY: 1})\nstate = with_transaction(return_state=True)\nprint('flow with-transaction: %s' % state.name)\nprint('rows for %s in the warehouse after the rollback: %d' % (\n    DAY, warehouse.rows_in(con, DAY)))\npfenv.settle(2)\nfor task_name, st, count in pfenv.task_runs('with-transaction'):\n    print('  %-12s %s' % (task_name, st))\n",
  "pf_swallow.py": "\"\"\"Seven flows that call a task that fails. What state does the flow end\nin?\"\"\"\nimport pfenv\nimport shop\nfrom prefect import flow, task\n\nDAY = '2026-03-04'\n\n\n@task(task_run_name='fetch-{day}')\ndef fetch(day):\n    return shop.fetch(day)\n\n\n@flow(flow_run_name='call-and-let-it-raise')\ndef call_and_let_it_raise():\n    return fetch(DAY)\n\n\n@flow(flow_run_name='call-in-try-except')\ndef call_in_try_except():\n    try:\n        return fetch(DAY)\n    except Exception:\n        return None\n\n\n@flow(flow_run_name='submit-and-forget')\ndef submit_and_forget():\n    fetch.submit(DAY)\n\n\n@flow(flow_run_name='submit-and-wait')\ndef submit_and_wait():\n    fetch.submit(DAY).wait()\n\n\n@flow(flow_run_name='submit-and-read-result')\ndef submit_and_read_result():\n    return fetch.submit(DAY).result()\n\n\n@flow(flow_run_name='return-the-state')\ndef return_the_state():\n    return fetch(DAY, return_state=True)\n\n\n@flow(flow_run_name='return-its-name')\ndef return_its_name():\n    return fetch(DAY, return_state=True).name\n\n\nCASES = [call_and_let_it_raise, call_in_try_except, submit_and_forget,\n         submit_and_wait, submit_and_read_result, return_the_state,\n         return_its_name]\nshop.set_faults({DAY: 99})\nprint('%-24s %-10s %s' % ('flow', 'flow state', 'task state'))\nseen = []\nfor case in CASES:\n    case(return_state=True)\n    seen.append(case.name)\npfenv.settle(len(CASES))\nfor name in seen:\n    flow_state = pfenv.query(\n        'SELECT state_name FROM flow_run WHERE name = ?', (name,))[0][0]\n    task_state = [t[1] for t in pfenv.task_runs(name)]\n    print('%-24s %-10s %s' % (name, flow_state,\n                              ', '.join(task_state) or 'no task run'))\n",
  "pfenv.py": "\"\"\"Helpers for the Prefect programs. Prefect starts a small server inside\nthe process and keeps every state in SQLite, in ./prefect_home/prefect.db.\n\"\"\"\nimport os\nimport sqlite3\nimport time\n\nHOME = os.path.abspath('prefect_home')\nos.makedirs(HOME, exist_ok=True)\nos.environ['PREFECT_HOME'] = HOME\nos.environ['PREFECT_LOGGING_LEVEL'] = 'CRITICAL'\nos.environ['PREFECT_SERVER_ANALYTICS_ENABLED'] = 'false'\n\nDB = os.path.join(HOME, 'prefect.db')\n\n\ndef query(sql, args=()):\n    con = sqlite3.connect('file:%s?mode=ro' % DB, uri=True)\n    try:\n        return con.execute(sql, args).fetchall()\n    finally:\n        con.close()\n\n\ndef settle(flow_runs):\n    \"\"\"The states are written by a background worker. Wait until this many\n    flow runs have reached a final state, every task run has too, and no\n    new state has appeared for a while.\"\"\"\n    final = \"('COMPLETED', 'FAILED', 'CRASHED', 'CANCELLED')\"\n    last = None\n    still = 0\n    for _ in range(200):\n        try:\n            flows = query('SELECT COUNT(*) FROM flow_run WHERE '\n                          'state_type IN ' + final)[0][0]\n            open_tasks = query('SELECT COUNT(*) FROM task_run WHERE '\n                               'state_type NOT IN ' + final)[0][0]\n            states = query('SELECT (SELECT COUNT(*) FROM flow_run_state) + '\n                           '(SELECT COUNT(*) FROM task_run_state)')[0][0]\n        except sqlite3.OperationalError:\n            flows, open_tasks, states = 0, 1, -1\n        if flows >= flow_runs and open_tasks == 0 and states == last:\n            still += 1\n            if still >= 5:\n                return\n        else:\n            still = 0\n        last = states\n        time.sleep(0.2)\n    raise RuntimeError('the flow runs did not settle')\n\n\ndef history(kind, name):\n    \"\"\"The state names of one run, in order, for a flow or a task.\"\"\"\n    table = 'flow_run' if kind == 'flow' else 'task_run'\n    rows = query('SELECT s.name FROM %s_state s JOIN %s r '\n                 'ON r.id = s.%s_run_id WHERE r.name = ? '\n                 'ORDER BY s.timestamp, s.id' % (table, table, kind),\n                 (name,))\n    return [r[0] for r in rows]\n\n\ndef task_runs(flow_name):\n    \"\"\"(task run name, final state, run_count) of the tasks of one flow run,\n    in the order in which they started.\"\"\"\n    return query('SELECT t.name, t.state_name, t.run_count FROM task_run t '\n                 'JOIN flow_run f ON f.id = t.flow_run_id WHERE f.name = ? '\n                 'ORDER BY t.start_time, t.name', (flow_name,))\n",
  "plain_job.py": "\"\"\"The nightly job with no orchestrator: three steps and a loop.\"\"\"\nimport core\nimport shop\nimport warehouse\n\ncon = warehouse.connect()\nprint('%-11s %6s %6s %5s %5s %9s' % (\n    'day', 'feed', 'clean', 'nulls', 'dups', 'revenue'))\nfor day in shop.DAYS:\n    rows = shop.fetch(day)\n    kept, dropped = core.clean(rows)\n    warehouse.replace_day(con, day, kept)\n    rev = core.revenue(kept)\n    warehouse.save_revenue(con, day, rev['orders'], rev['cents'])\n    print('%-11s %6d %6d %5d %5d %9s' % (\n        day, len(rows), len(kept), dropped['null_amount'],\n        dropped['duplicates'], core.dollars(rev['cents'])))\ntotal = con.execute('SELECT SUM(cents) FROM daily_revenue').fetchone()[0]\nprint('week: %s in %d days' % (core.dollars(total), len(shop.DAYS)))\n",
  "shop.py": "\"\"\"The Brewline orders, made by fixed rules. No random numbers.\n\nFour stores, seven days from 2026-03-01. The partner feed has three planted\nproblems: a duplicate on day 3, an order with no amount on day 5, and a\npartner API that can be told to fail (faults.json in the working folder).\n\"\"\"\nimport json\nimport os\n\nSTORES = ['Austin', 'Boston', 'Chicago', 'Denver']\nREGION = {'Austin': 'South', 'Boston': 'East', 'Chicago': 'Midwest',\n          'Denver': 'West'}\nDAYS = ['2026-03-0%d' % d for d in range(1, 8)]\nFAULTS = 'faults.json'\n\n\nclass SourceDown(Exception):\n    \"\"\"The partner API said 503.\"\"\"\n\n\ndef orders(day):\n    \"\"\"The clean truth for one day: every order once.\"\"\"\n    d = DAYS.index(day)\n    rows = []\n    for s, store in enumerate(STORES):\n        for k in range(1, 6 + (d + s) % 4 + 1):\n            rows.append({\n                'order_id': '%s-%s-%02d' % (day.replace('-', ''),\n                                            store[0], k),\n                'store': store,\n                'day': day,\n                'amount_cents': 300 + 25 * ((d * 7 + s * 5 + k * 3) % 20),\n            })\n    return rows\n\n\ndef feed(day):\n    \"\"\"What the partner sends: the truth plus the planted problems.\"\"\"\n    rows = orders(day)\n    if day == '2026-03-03':\n        rows.append(dict(rows[1]))\n    if day == '2026-03-05':\n        rows[2]['amount_cents'] = None\n    return rows\n\n\ndef set_faults(faults):\n    \"\"\"faults: {day: how many calls fail before one works}.\"\"\"\n    with open(FAULTS, 'w') as f:\n        json.dump(faults, f)\n\n\ndef _fails(key):\n    \"\"\"True when faults.json says that this call must fail.\"\"\"\n    if not os.path.exists(FAULTS):\n        return False\n    with open(FAULTS) as f:\n        faults = json.load(f)\n    if faults.get(key, 0) <= 0:\n        return False\n    faults[key] -= 1\n    with open(FAULTS, 'w') as f:\n        json.dump(faults, f)\n    return True\n\n\ndef fetch(day):\n    \"\"\"One call to the partner API. A day with a fault fails some calls.\"\"\"\n    if _fails(day):\n        raise SourceDown('partner API returned 503 for ' + day)\n    return feed(day)\n\n\ndef confirm(day):\n    \"\"\"Tell the partner that the day arrived. It can fail too.\"\"\"\n    if _fails('confirm ' + day):\n        raise SourceDown('partner API returned 503 on confirm ' + day)\n\n\ndef stores():\n    \"\"\"The store list, as the partner sends it.\"\"\"\n    return [{'store': s, 'region': REGION[s]} for s in STORES]\n",
  "warehouse.py": "\"\"\"A small warehouse in SQLite. One file, no server.\"\"\"\nimport sqlite3\n\n\ndef connect(path='warehouse.db'):\n    con = sqlite3.connect(path, isolation_level=None)\n    con.execute('CREATE TABLE IF NOT EXISTS orders_clean('\n                'order_id TEXT, store TEXT, day TEXT, '\n                'amount_cents INTEGER)')\n    con.execute('CREATE TABLE IF NOT EXISTS daily_revenue('\n                'day TEXT PRIMARY KEY, orders INTEGER, cents INTEGER)')\n    return con\n\n\ndef replace_day(con, day, rows):\n    \"\"\"Safe to repeat: the day is deleted and written in one transaction.\"\"\"\n    con.execute('BEGIN')\n    con.execute('DELETE FROM orders_clean WHERE day = ?', (day,))\n    con.executemany('INSERT INTO orders_clean VALUES (?, ?, ?, ?)',\n                    [(r['order_id'], r['store'], r['day'],\n                      r['amount_cents']) for r in rows])\n    con.execute('COMMIT')\n\n\ndef append_day(con, rows):\n    \"\"\"Not safe to repeat: every call adds the rows again.\"\"\"\n    con.executemany('INSERT INTO orders_clean VALUES (?, ?, ?, ?)',\n                    [(r['order_id'], r['store'], r['day'],\n                      r['amount_cents']) for r in rows])\n\n\ndef rows_in(con, day):\n    return con.execute('SELECT COUNT(*) FROM orders_clean WHERE day = ?',\n                       (day,)).fetchone()[0]\n\n\ndef save_revenue(con, day, orders, cents):\n    con.execute('INSERT OR REPLACE INTO daily_revenue VALUES (?, ?, ?)',\n                (day, orders, cents))\n"
 },
 "meta": {
  "dagster": "1.13.34",
  "note": "Recorded by dagster-prefect/verify/capture_dp.py. No Dagster daemon or web server, Dagster+, Prefect Cloud, Airflow, Docker, Kubernetes or cloud service was used.",
  "prefect": "3.9.8",
  "python": "3.13.18",
  "recorded_on": "2026-12-18",
  "sqlite": "3.53.1"
 },
 "tables": {
  "dg.backfill": {
   "cols": [
    "partition",
    "run",
    "raw_orders",
    "clean_orders",
    "daily_revenue",
    "attempts"
   ],
   "rows": [
    [
     "2026-03-01",
     "SUCCESS",
     "ok",
     "ok",
     "ok",
     1
    ],
    [
     "2026-03-02",
     "SUCCESS",
     "ok",
     "ok",
     "ok",
     1
    ],
    [
     "2026-03-03",
     "SUCCESS",
     "ok",
     "ok",
     "ok",
     1
    ],
    [
     "2026-03-04",
     "FAILURE",
     "failed",
     "not started",
     "not started",
     3
    ],
    [
     "2026-03-05",
     "SUCCESS",
     "ok",
     "ok",
     "ok",
     1
    ],
    [
     "2026-03-06",
     "SUCCESS",
     "ok",
     "ok",
     "ok",
     1
    ],
    [
     "2026-03-07",
     "SUCCESS",
     "ok",
     "ok",
     "ok",
     1
    ]
   ]
  },
  "dg.checks.1": {
   "cols": [
    "event",
    "step",
    "detail"
   ],
   "rows": [
    [
     "PIPELINE_START",
     "",
     ""
    ],
    [
     "STEP_START",
     "raw_orders",
     ""
    ],
    [
     "ASSET_MATERIALIZATION",
     "raw_orders",
     "raw_orders"
    ],
    [
     "STEP_SUCCESS",
     "raw_orders",
     ""
    ],
    [
     "STEP_START",
     "clean_orders",
     ""
    ],
    [
     "ASSET_MATERIALIZATION",
     "clean_orders",
     "clean_orders"
    ],
    [
     "STEP_SUCCESS",
     "clean_orders",
     ""
    ],
    [
     "STEP_START",
     "clean_orders_no_repeated_order_ids",
     ""
    ],
    [
     "ASSET_CHECK_EVALUATION",
     "clean_orders_no_repeated_order_ids",
     "no_repeated_order_ids FAILED"
    ],
    [
     "STEP_FAILURE",
     "clean_orders_no_repeated_order_ids",
     "DagsterAssetCheckFailedError: 1 blocking asset check failed with ERROR severity:"
    ],
    [
     "PIPELINE_FAILURE",
     "",
     ""
    ]
   ]
  },
  "dg.checks.2": {
   "cols": [
    "event",
    "step",
    "detail"
   ],
   "rows": [
    [
     "PIPELINE_START",
     "",
     ""
    ],
    [
     "STEP_START",
     "raw_orders",
     ""
    ],
    [
     "ASSET_MATERIALIZATION",
     "raw_orders",
     "raw_orders"
    ],
    [
     "STEP_SUCCESS",
     "raw_orders",
     ""
    ],
    [
     "STEP_START",
     "clean_orders",
     ""
    ],
    [
     "ASSET_MATERIALIZATION",
     "clean_orders",
     "clean_orders"
    ],
    [
     "STEP_SUCCESS",
     "clean_orders",
     ""
    ],
    [
     "STEP_START",
     "clean_orders_no_repeated_order_ids",
     ""
    ],
    [
     "ASSET_CHECK_EVALUATION",
     "clean_orders_no_repeated_order_ids",
     "no_repeated_order_ids FAILED"
    ],
    [
     "STEP_SUCCESS",
     "clean_orders_no_repeated_order_ids",
     ""
    ],
    [
     "STEP_START",
     "daily_revenue",
     ""
    ],
    [
     "ASSET_MATERIALIZATION",
     "daily_revenue",
     "daily_revenue"
    ],
    [
     "STEP_SUCCESS",
     "daily_revenue",
     ""
    ],
    [
     "PIPELINE_SUCCESS",
     "",
     ""
    ]
   ]
  },
  "dg.checks.3": {
   "cols": [
    "event",
    "step",
    "detail"
   ],
   "rows": [
    [
     "PIPELINE_START",
     "",
     ""
    ],
    [
     "STEP_START",
     "raw_orders",
     ""
    ],
    [
     "ASSET_MATERIALIZATION",
     "raw_orders",
     "raw_orders"
    ],
    [
     "STEP_SUCCESS",
     "raw_orders",
     ""
    ],
    [
     "STEP_START",
     "clean_orders",
     ""
    ],
    [
     "ASSET_MATERIALIZATION",
     "clean_orders",
     "clean_orders"
    ],
    [
     "STEP_SUCCESS",
     "clean_orders",
     ""
    ],
    [
     "STEP_START",
     "clean_orders_no_repeated_order_ids",
     ""
    ],
    [
     "ASSET_CHECK_EVALUATION",
     "clean_orders_no_repeated_order_ids",
     "no_repeated_order_ids passed"
    ],
    [
     "STEP_SUCCESS",
     "clean_orders_no_repeated_order_ids",
     ""
    ],
    [
     "STEP_START",
     "daily_revenue",
     ""
    ],
    [
     "ASSET_MATERIALIZATION",
     "daily_revenue",
     "daily_revenue"
    ],
    [
     "STEP_SUCCESS",
     "daily_revenue",
     ""
    ],
    [
     "PIPELINE_SUCCESS",
     "",
     ""
    ]
   ]
  },
  "dg.events": {
   "cols": [
    "event",
    "step",
    "detail"
   ],
   "rows": [
    [
     "PIPELINE_START",
     "",
     ""
    ],
    [
     "STEP_START",
     "raw_orders",
     ""
    ],
    [
     "ASSET_MATERIALIZATION",
     "raw_orders",
     "raw_orders"
    ],
    [
     "STEP_SUCCESS",
     "raw_orders",
     ""
    ],
    [
     "STEP_START",
     "raw_stores",
     ""
    ],
    [
     "ASSET_MATERIALIZATION",
     "raw_stores",
     "raw_stores"
    ],
    [
     "STEP_SUCCESS",
     "raw_stores",
     ""
    ],
    [
     "STEP_START",
     "clean_orders",
     ""
    ],
    [
     "ASSET_MATERIALIZATION",
     "clean_orders",
     "clean_orders {'rows': 30, 'null_amount': 0, 'duplicates': 0}"
    ],
    [
     "STEP_SUCCESS",
     "clean_orders",
     ""
    ],
    [
     "STEP_START",
     "store_dim",
     ""
    ],
    [
     "ASSET_MATERIALIZATION",
     "store_dim",
     "store_dim"
    ],
    [
     "STEP_SUCCESS",
     "store_dim",
     ""
    ],
    [
     "STEP_START",
     "clean_orders_no_repeated_order_ids",
     ""
    ],
    [
     "ASSET_CHECK_EVALUATION",
     "clean_orders_no_repeated_order_ids",
     "no_repeated_order_ids passed"
    ],
    [
     "STEP_SUCCESS",
     "clean_orders_no_repeated_order_ids",
     ""
    ],
    [
     "STEP_START",
     "daily_revenue",
     ""
    ],
    [
     "ASSET_MATERIALIZATION",
     "daily_revenue",
     "daily_revenue {'orders': 30, 'cents': 16000}"
    ],
    [
     "STEP_SUCCESS",
     "daily_revenue",
     ""
    ],
    [
     "STEP_START",
     "revenue_report",
     ""
    ],
    [
     "ASSET_MATERIALIZATION",
     "revenue_report",
     "revenue_report"
    ],
    [
     "STEP_SUCCESS",
     "revenue_report",
     ""
    ],
    [
     "PIPELINE_SUCCESS",
     "",
     ""
    ]
   ]
  },
  "dg.lab": {
   "cols": [
    "outage",
    "bad_day",
    "stage",
    "day",
    "status",
    "attempts",
    "runs",
    "missing"
   ],
   "rows": [
    [
     2,
     "2026-03-01",
     "backfill",
     "2026-03-01",
     "SUCCESS",
     3,
     1,
     "02,03,04,05,06,07"
    ],
    [
     2,
     "2026-03-01",
     "backfill",
     "2026-03-02",
     "SUCCESS",
     1,
     2,
     "03,04,05,06,07"
    ],
    [
     2,
     "2026-03-01",
     "backfill",
     "2026-03-03",
     "SUCCESS",
     1,
     3,
     "04,05,06,07"
    ],
    [
     2,
     "2026-03-01",
     "backfill",
     "2026-03-04",
     "SUCCESS",
     1,
     4,
     "05,06,07"
    ],
    [
     2,
     "2026-03-01",
     "backfill",
     "2026-03-05",
     "SUCCESS",
     1,
     5,
     "06,07"
    ],
    [
     2,
     "2026-03-01",
     "backfill",
     "2026-03-06",
     "SUCCESS",
     1,
     6,
     "07"
    ],
    [
     2,
     "2026-03-01",
     "backfill",
     "2026-03-07",
     "SUCCESS",
     1,
     7,
     ""
    ],
    [
     2,
     "2026-03-04",
     "backfill",
     "2026-03-01",
     "SUCCESS",
     1,
     1,
     "02,03,04,05,06,07"
    ],
    [
     2,
     "2026-03-04",
     "backfill",
     "2026-03-02",
     "SUCCESS",
     1,
     2,
     "03,04,05,06,07"
    ],
    [
     2,
     "2026-03-04",
     "backfill",
     "2026-03-03",
     "SUCCESS",
     1,
     3,
     "04,05,06,07"
    ],
    [
     2,
     "2026-03-04",
     "backfill",
     "2026-03-04",
     "SUCCESS",
     3,
     4,
     "05,06,07"
    ],
    [
     2,
     "2026-03-04",
     "backfill",
     "2026-03-05",
     "SUCCESS",
     1,
     5,
     "06,07"
    ],
    [
     2,
     "2026-03-04",
     "backfill",
     "2026-03-06",
     "SUCCESS",
     1,
     6,
     "07"
    ],
    [
     2,
     "2026-03-04",
     "backfill",
     "2026-03-07",
     "SUCCESS",
     1,
     7,
     ""
    ],
    [
     2,
     "2026-03-07",
     "backfill",
     "2026-03-01",
     "SUCCESS",
     1,
     1,
     "02,03,04,05,06,07"
    ],
    [
     2,
     "2026-03-07",
     "backfill",
     "2026-03-02",
     "SUCCESS",
     1,
     2,
     "03,04,05,06,07"
    ],
    [
     2,
     "2026-03-07",
     "backfill",
     "2026-03-03",
     "SUCCESS",
     1,
     3,
     "04,05,06,07"
    ],
    [
     2,
     "2026-03-07",
     "backfill",
     "2026-03-04",
     "SUCCESS",
     1,
     4,
     "05,06,07"
    ],
    [
     2,
     "2026-03-07",
     "backfill",
     "2026-03-05",
     "SUCCESS",
     1,
     5,
     "06,07"
    ],
    [
     2,
     "2026-03-07",
     "backfill",
     "2026-03-06",
     "SUCCESS",
     1,
     6,
     "07"
    ],
    [
     2,
     "2026-03-07",
     "backfill",
     "2026-03-07",
     "SUCCESS",
     3,
     7,
     ""
    ],
    [
     3,
     "2026-03-01",
     "backfill",
     "2026-03-01",
     "FAILURE",
     3,
     1,
     "01,02,03,04,05,06,07"
    ],
    [
     3,
     "2026-03-01",
     "backfill",
     "2026-03-02",
     "SUCCESS",
     1,
     2,
     "01,03,04,05,06,07"
    ],
    [
     3,
     "2026-03-01",
     "backfill",
     "2026-03-03",
     "SUCCESS",
     1,
     3,
     "01,04,05,06,07"
    ],
    [
     3,
     "2026-03-01",
     "backfill",
     "2026-03-04",
     "SUCCESS",
     1,
     4,
     "01,05,06,07"
    ],
    [
     3,
     "2026-03-01",
     "backfill",
     "2026-03-05",
     "SUCCESS",
     1,
     5,
     "01,06,07"
    ],
    [
     3,
     "2026-03-01",
     "backfill",
     "2026-03-06",
     "SUCCESS",
     1,
     6,
     "01,07"
    ],
    [
     3,
     "2026-03-01",
     "backfill",
     "2026-03-07",
     "SUCCESS",
     1,
     7,
     "01"
    ],
    [
     3,
     "2026-03-01",
     "repair 1",
     "2026-03-01",
     "SUCCESS",
     1,
     8,
     ""
    ],
    [
     3,
     "2026-03-04",
     "backfill",
     "2026-03-01",
     "SUCCESS",
     1,
     1,
     "02,03,04,05,06,07"
    ],
    [
     3,
     "2026-03-04",
     "backfill",
     "2026-03-02",
     "SUCCESS",
     1,
     2,
     "03,04,05,06,07"
    ],
    [
     3,
     "2026-03-04",
     "backfill",
     "2026-03-03",
     "SUCCESS",
     1,
     3,
     "04,05,06,07"
    ],
    [
     3,
     "2026-03-04",
     "backfill",
     "2026-03-04",
     "FAILURE",
     3,
     4,
     "04,05,06,07"
    ],
    [
     3,
     "2026-03-04",
     "backfill",
     "2026-03-05",
     "SUCCESS",
     1,
     5,
     "04,06,07"
    ],
    [
     3,
     "2026-03-04",
     "backfill",
     "2026-03-06",
     "SUCCESS",
     1,
     6,
     "04,07"
    ],
    [
     3,
     "2026-03-04",
     "backfill",
     "2026-03-07",
     "SUCCESS",
     1,
     7,
     "04"
    ],
    [
     3,
     "2026-03-04",
     "repair 1",
     "2026-03-04",
     "SUCCESS",
     1,
     8,
     ""
    ],
    [
     3,
     "2026-03-07",
     "backfill",
     "2026-03-01",
     "SUCCESS",
     1,
     1,
     "02,03,04,05,06,07"
    ],
    [
     3,
     "2026-03-07",
     "backfill",
     "2026-03-02",
     "SUCCESS",
     1,
     2,
     "03,04,05,06,07"
    ],
    [
     3,
     "2026-03-07",
     "backfill",
     "2026-03-03",
     "SUCCESS",
     1,
     3,
     "04,05,06,07"
    ],
    [
     3,
     "2026-03-07",
     "backfill",
     "2026-03-04",
     "SUCCESS",
     1,
     4,
     "05,06,07"
    ],
    [
     3,
     "2026-03-07",
     "backfill",
     "2026-03-05",
     "SUCCESS",
     1,
     5,
     "06,07"
    ],
    [
     3,
     "2026-03-07",
     "backfill",
     "2026-03-06",
     "SUCCESS",
     1,
     6,
     "07"
    ],
    [
     3,
     "2026-03-07",
     "backfill",
     "2026-03-07",
     "FAILURE",
     3,
     7,
     "07"
    ],
    [
     3,
     "2026-03-07",
     "repair 1",
     "2026-03-07",
     "SUCCESS",
     1,
     8,
     ""
    ],
    [
     5,
     "2026-03-01",
     "backfill",
     "2026-03-01",
     "FAILURE",
     3,
     1,
     "01,02,03,04,05,06,07"
    ],
    [
     5,
     "2026-03-01",
     "backfill",
     "2026-03-02",
     "SUCCESS",
     1,
     2,
     "01,03,04,05,06,07"
    ],
    [
     5,
     "2026-03-01",
     "backfill",
     "2026-03-03",
     "SUCCESS",
     1,
     3,
     "01,04,05,06,07"
    ],
    [
     5,
     "2026-03-01",
     "backfill",
     "2026-03-04",
     "SUCCESS",
     1,
     4,
     "01,05,06,07"
    ],
    [
     5,
     "2026-03-01",
     "backfill",
     "2026-03-05",
     "SUCCESS",
     1,
     5,
     "01,06,07"
    ],
    [
     5,
     "2026-03-01",
     "backfill",
     "2026-03-06",
     "SUCCESS",
     1,
     6,
     "01,07"
    ],
    [
     5,
     "2026-03-01",
     "backfill",
     "2026-03-07",
     "SUCCESS",
     1,
     7,
     "01"
    ],
    [
     5,
     "2026-03-01",
     "repair 1",
     "2026-03-01",
     "SUCCESS",
     3,
     8,
     ""
    ],
    [
     5,
     "2026-03-04",
     "backfill",
     "2026-03-01",
     "SUCCESS",
     1,
     1,
     "02,03,04,05,06,07"
    ],
    [
     5,
     "2026-03-04",
     "backfill",
     "2026-03-02",
     "SUCCESS",
     1,
     2,
     "03,04,05,06,07"
    ],
    [
     5,
     "2026-03-04",
     "backfill",
     "2026-03-03",
     "SUCCESS",
     1,
     3,
     "04,05,06,07"
    ],
    [
     5,
     "2026-03-04",
     "backfill",
     "2026-03-04",
     "FAILURE",
     3,
     4,
     "04,05,06,07"
    ],
    [
     5,
     "2026-03-04",
     "backfill",
     "2026-03-05",
     "SUCCESS",
     1,
     5,
     "04,06,07"
    ],
    [
     5,
     "2026-03-04",
     "backfill",
     "2026-03-06",
     "SUCCESS",
     1,
     6,
     "04,07"
    ],
    [
     5,
     "2026-03-04",
     "backfill",
     "2026-03-07",
     "SUCCESS",
     1,
     7,
     "04"
    ],
    [
     5,
     "2026-03-04",
     "repair 1",
     "2026-03-04",
     "SUCCESS",
     3,
     8,
     ""
    ],
    [
     5,
     "2026-03-07",
     "backfill",
     "2026-03-01",
     "SUCCESS",
     1,
     1,
     "02,03,04,05,06,07"
    ],
    [
     5,
     "2026-03-07",
     "backfill",
     "2026-03-02",
     "SUCCESS",
     1,
     2,
     "03,04,05,06,07"
    ],
    [
     5,
     "2026-03-07",
     "backfill",
     "2026-03-03",
     "SUCCESS",
     1,
     3,
     "04,05,06,07"
    ],
    [
     5,
     "2026-03-07",
     "backfill",
     "2026-03-04",
     "SUCCESS",
     1,
     4,
     "05,06,07"
    ],
    [
     5,
     "2026-03-07",
     "backfill",
     "2026-03-05",
     "SUCCESS",
     1,
     5,
     "06,07"
    ],
    [
     5,
     "2026-03-07",
     "backfill",
     "2026-03-06",
     "SUCCESS",
     1,
     6,
     "07"
    ],
    [
     5,
     "2026-03-07",
     "backfill",
     "2026-03-07",
     "FAILURE",
     3,
     7,
     "07"
    ],
    [
     5,
     "2026-03-07",
     "repair 1",
     "2026-03-07",
     "SUCCESS",
     3,
     8,
     ""
    ],
    [
     8,
     "2026-03-01",
     "backfill",
     "2026-03-01",
     "FAILURE",
     3,
     1,
     "01,02,03,04,05,06,07"
    ],
    [
     8,
     "2026-03-01",
     "backfill",
     "2026-03-02",
     "SUCCESS",
     1,
     2,
     "01,03,04,05,06,07"
    ],
    [
     8,
     "2026-03-01",
     "backfill",
     "2026-03-03",
     "SUCCESS",
     1,
     3,
     "01,04,05,06,07"
    ],
    [
     8,
     "2026-03-01",
     "backfill",
     "2026-03-04",
     "SUCCESS",
     1,
     4,
     "01,05,06,07"
    ],
    [
     8,
     "2026-03-01",
     "backfill",
     "2026-03-05",
     "SUCCESS",
     1,
     5,
     "01,06,07"
    ],
    [
     8,
     "2026-03-01",
     "backfill",
     "2026-03-06",
     "SUCCESS",
     1,
     6,
     "01,07"
    ],
    [
     8,
     "2026-03-01",
     "backfill",
     "2026-03-07",
     "SUCCESS",
     1,
     7,
     "01"
    ],
    [
     8,
     "2026-03-01",
     "repair 1",
     "2026-03-01",
     "FAILURE",
     3,
     8,
     "01"
    ],
    [
     8,
     "2026-03-01",
     "repair 2",
     "2026-03-01",
     "SUCCESS",
     3,
     9,
     ""
    ],
    [
     8,
     "2026-03-04",
     "backfill",
     "2026-03-01",
     "SUCCESS",
     1,
     1,
     "02,03,04,05,06,07"
    ],
    [
     8,
     "2026-03-04",
     "backfill",
     "2026-03-02",
     "SUCCESS",
     1,
     2,
     "03,04,05,06,07"
    ],
    [
     8,
     "2026-03-04",
     "backfill",
     "2026-03-03",
     "SUCCESS",
     1,
     3,
     "04,05,06,07"
    ],
    [
     8,
     "2026-03-04",
     "backfill",
     "2026-03-04",
     "FAILURE",
     3,
     4,
     "04,05,06,07"
    ],
    [
     8,
     "2026-03-04",
     "backfill",
     "2026-03-05",
     "SUCCESS",
     1,
     5,
     "04,06,07"
    ],
    [
     8,
     "2026-03-04",
     "backfill",
     "2026-03-06",
     "SUCCESS",
     1,
     6,
     "04,07"
    ],
    [
     8,
     "2026-03-04",
     "backfill",
     "2026-03-07",
     "SUCCESS",
     1,
     7,
     "04"
    ],
    [
     8,
     "2026-03-04",
     "repair 1",
     "2026-03-04",
     "FAILURE",
     3,
     8,
     "04"
    ],
    [
     8,
     "2026-03-04",
     "repair 2",
     "2026-03-04",
     "SUCCESS",
     3,
     9,
     ""
    ],
    [
     8,
     "2026-03-07",
     "backfill",
     "2026-03-01",
     "SUCCESS",
     1,
     1,
     "02,03,04,05,06,07"
    ],
    [
     8,
     "2026-03-07",
     "backfill",
     "2026-03-02",
     "SUCCESS",
     1,
     2,
     "03,04,05,06,07"
    ],
    [
     8,
     "2026-03-07",
     "backfill",
     "2026-03-03",
     "SUCCESS",
     1,
     3,
     "04,05,06,07"
    ],
    [
     8,
     "2026-03-07",
     "backfill",
     "2026-03-04",
     "SUCCESS",
     1,
     4,
     "05,06,07"
    ],
    [
     8,
     "2026-03-07",
     "backfill",
     "2026-03-05",
     "SUCCESS",
     1,
     5,
     "06,07"
    ],
    [
     8,
     "2026-03-07",
     "backfill",
     "2026-03-06",
     "SUCCESS",
     1,
     6,
     "07"
    ],
    [
     8,
     "2026-03-07",
     "backfill",
     "2026-03-07",
     "FAILURE",
     3,
     7,
     "07"
    ],
    [
     8,
     "2026-03-07",
     "repair 1",
     "2026-03-07",
     "FAILURE",
     3,
     8,
     "07"
    ],
    [
     8,
     "2026-03-07",
     "repair 2",
     "2026-03-07",
     "SUCCESS",
     3,
     9,
     ""
    ]
   ]
  },
  "dg.repair": {
   "cols": [
    "partition",
    "run",
    "raw_orders",
    "clean_orders",
    "daily_revenue",
    "attempts"
   ],
   "rows": [
    [
     "2026-03-04",
     "SUCCESS",
     "ok",
     "ok",
     "ok",
     1
    ]
   ]
  },
  "dg.retry": {
   "cols": [
    "event",
    "step",
    "detail"
   ],
   "rows": [
    [
     "PIPELINE_START",
     "",
     ""
    ],
    [
     "STEP_START",
     "raw_orders",
     ""
    ],
    [
     "STEP_UP_FOR_RETRY",
     "raw_orders",
     "attempt 1 failed: SourceDown: partner API returned 503 for 2026-03-04"
    ],
    [
     "STEP_RESTARTED",
     "raw_orders",
     ""
    ],
    [
     "STEP_UP_FOR_RETRY",
     "raw_orders",
     "attempt 2 failed: SourceDown: partner API returned 503 for 2026-03-04"
    ],
    [
     "STEP_RESTARTED",
     "raw_orders",
     ""
    ],
    [
     "ASSET_MATERIALIZATION",
     "raw_orders",
     "raw_orders"
    ],
    [
     "STEP_SUCCESS",
     "raw_orders",
     ""
    ],
    [
     "PIPELINE_SUCCESS",
     "",
     ""
    ]
   ]
  },
  "dg.schedule": {
   "cols": [
    "tick",
    "partition"
   ],
   "rows": [
    [
     "2026-03-02 02:00",
     "2026-03-01"
    ],
    [
     "2026-03-03 02:00",
     "2026-03-02"
    ],
    [
     "2026-03-08 02:00",
     "2026-03-07"
    ]
   ]
  },
  "dg.select": {
   "cols": [
    "instance",
    "selection",
    "status",
    "ran",
    "error",
    "operator"
   ],
   "rows": [
    [
     "empty",
     "raw_orders",
     "SUCCESS",
     [
      "raw_orders"
     ],
     "",
     "only"
    ],
    [
     "empty",
     "raw_orders*",
     "FAILURE",
     [
      "raw_orders",
      "clean_orders"
     ],
     "DagsterExecutionLoadInputError",
     "downstream"
    ],
    [
     "empty",
     "*raw_orders",
     "SUCCESS",
     [
      "raw_orders"
     ],
     "",
     "upstream"
    ],
    [
     "empty",
     "*raw_orders*",
     "FAILURE",
     [
      "raw_orders",
      "clean_orders"
     ],
     "DagsterExecutionLoadInputError",
     "both"
    ],
    [
     "empty",
     "raw_stores",
     "SUCCESS",
     [
      "raw_stores"
     ],
     "",
     "only"
    ],
    [
     "empty",
     "raw_stores*",
     "FAILURE",
     [
      "raw_stores",
      "store_dim"
     ],
     "DagsterExecutionLoadInputError",
     "downstream"
    ],
    [
     "empty",
     "*raw_stores",
     "SUCCESS",
     [
      "raw_stores"
     ],
     "",
     "upstream"
    ],
    [
     "empty",
     "*raw_stores*",
     "FAILURE",
     [
      "raw_stores",
      "store_dim"
     ],
     "DagsterExecutionLoadInputError",
     "both"
    ],
    [
     "empty",
     "clean_orders",
     "FAILURE",
     [],
     "DagsterExecutionLoadInputError",
     "only"
    ],
    [
     "empty",
     "clean_orders*",
     "FAILURE",
     [],
     "DagsterExecutionLoadInputError",
     "downstream"
    ],
    [
     "empty",
     "*clean_orders",
     "SUCCESS",
     [
      "raw_orders",
      "clean_orders"
     ],
     "",
     "upstream"
    ],
    [
     "empty",
     "*clean_orders*",
     "FAILURE",
     [
      "raw_orders",
      "clean_orders"
     ],
     "DagsterExecutionLoadInputError",
     "both"
    ],
    [
     "empty",
     "store_dim",
     "FAILURE",
     [],
     "DagsterExecutionLoadInputError",
     "only"
    ],
    [
     "empty",
     "store_dim*",
     "FAILURE",
     [],
     "DagsterExecutionLoadInputError",
     "downstream"
    ],
    [
     "empty",
     "*store_dim",
     "SUCCESS",
     [
      "raw_stores",
      "store_dim"
     ],
     "",
     "upstream"
    ],
    [
     "empty",
     "*store_dim*",
     "FAILURE",
     [
      "raw_stores",
      "store_dim"
     ],
     "DagsterExecutionLoadInputError",
     "both"
    ],
    [
     "empty",
     "daily_revenue",
     "FAILURE",
     [],
     "DagsterExecutionLoadInputError",
     "only"
    ],
    [
     "empty",
     "daily_revenue*",
     "FAILURE",
     [],
     "DagsterExecutionLoadInputError",
     "downstream"
    ],
    [
     "empty",
     "*daily_revenue",
     "SUCCESS",
     [
      "raw_orders",
      "raw_stores",
      "clean_orders",
      "store_dim",
      "daily_revenue"
     ],
     "",
     "upstream"
    ],
    [
     "empty",
     "*daily_revenue*",
     "SUCCESS",
     [
      "raw_orders",
      "raw_stores",
      "clean_orders",
      "store_dim",
      "daily_revenue",
      "revenue_report"
     ],
     "",
     "both"
    ],
    [
     "empty",
     "revenue_report",
     "FAILURE",
     [],
     "DagsterExecutionLoadInputError",
     "only"
    ],
    [
     "empty",
     "revenue_report*",
     "FAILURE",
     [],
     "DagsterExecutionLoadInputError",
     "downstream"
    ],
    [
     "empty",
     "*revenue_report",
     "SUCCESS",
     [
      "raw_orders",
      "raw_stores",
      "clean_orders",
      "store_dim",
      "daily_revenue",
      "revenue_report"
     ],
     "",
     "upstream"
    ],
    [
     "empty",
     "*revenue_report*",
     "SUCCESS",
     [
      "raw_orders",
      "raw_stores",
      "clean_orders",
      "store_dim",
      "daily_revenue",
      "revenue_report"
     ],
     "",
     "both"
    ],
    [
     "warm",
     "raw_orders",
     "SUCCESS",
     [
      "raw_orders"
     ],
     "",
     "only"
    ],
    [
     "warm",
     "raw_orders*",
     "SUCCESS",
     [
      "raw_orders",
      "clean_orders",
      "daily_revenue",
      "revenue_report"
     ],
     "",
     "downstream"
    ],
    [
     "warm",
     "*raw_orders",
     "SUCCESS",
     [
      "raw_orders"
     ],
     "",
     "upstream"
    ],
    [
     "warm",
     "*raw_orders*",
     "SUCCESS",
     [
      "raw_orders",
      "clean_orders",
      "daily_revenue",
      "revenue_report"
     ],
     "",
     "both"
    ],
    [
     "warm",
     "raw_stores",
     "SUCCESS",
     [
      "raw_stores"
     ],
     "",
     "only"
    ],
    [
     "warm",
     "raw_stores*",
     "SUCCESS",
     [
      "raw_stores",
      "store_dim",
      "daily_revenue",
      "revenue_report"
     ],
     "",
     "downstream"
    ],
    [
     "warm",
     "*raw_stores",
     "SUCCESS",
     [
      "raw_stores"
     ],
     "",
     "upstream"
    ],
    [
     "warm",
     "*raw_stores*",
     "SUCCESS",
     [
      "raw_stores",
      "store_dim",
      "daily_revenue",
      "revenue_report"
     ],
     "",
     "both"
    ],
    [
     "warm",
     "clean_orders",
     "SUCCESS",
     [
      "clean_orders"
     ],
     "",
     "only"
    ],
    [
     "warm",
     "clean_orders*",
     "SUCCESS",
     [
      "clean_orders",
      "daily_revenue",
      "revenue_report"
     ],
     "",
     "downstream"
    ],
    [
     "warm",
     "*clean_orders",
     "SUCCESS",
     [
      "raw_orders",
      "clean_orders"
     ],
     "",
     "upstream"
    ],
    [
     "warm",
     "*clean_orders*",
     "SUCCESS",
     [
      "raw_orders",
      "clean_orders",
      "daily_revenue",
      "revenue_report"
     ],
     "",
     "both"
    ],
    [
     "warm",
     "store_dim",
     "SUCCESS",
     [
      "store_dim"
     ],
     "",
     "only"
    ],
    [
     "warm",
     "store_dim*",
     "SUCCESS",
     [
      "store_dim",
      "daily_revenue",
      "revenue_report"
     ],
     "",
     "downstream"
    ],
    [
     "warm",
     "*store_dim",
     "SUCCESS",
     [
      "raw_stores",
      "store_dim"
     ],
     "",
     "upstream"
    ],
    [
     "warm",
     "*store_dim*",
     "SUCCESS",
     [
      "raw_stores",
      "store_dim",
      "daily_revenue",
      "revenue_report"
     ],
     "",
     "both"
    ],
    [
     "warm",
     "daily_revenue",
     "SUCCESS",
     [
      "daily_revenue"
     ],
     "",
     "only"
    ],
    [
     "warm",
     "daily_revenue*",
     "SUCCESS",
     [
      "daily_revenue",
      "revenue_report"
     ],
     "",
     "downstream"
    ],
    [
     "warm",
     "*daily_revenue",
     "SUCCESS",
     [
      "raw_orders",
      "raw_stores",
      "clean_orders",
      "store_dim",
      "daily_revenue"
     ],
     "",
     "upstream"
    ],
    [
     "warm",
     "*daily_revenue*",
     "SUCCESS",
     [
      "raw_orders",
      "raw_stores",
      "clean_orders",
      "store_dim",
      "daily_revenue",
      "revenue_report"
     ],
     "",
     "both"
    ],
    [
     "warm",
     "revenue_report",
     "SUCCESS",
     [
      "revenue_report"
     ],
     "",
     "only"
    ],
    [
     "warm",
     "revenue_report*",
     "SUCCESS",
     [
      "revenue_report"
     ],
     "",
     "downstream"
    ],
    [
     "warm",
     "*revenue_report",
     "SUCCESS",
     [
      "raw_orders",
      "raw_stores",
      "clean_orders",
      "store_dim",
      "daily_revenue",
      "revenue_report"
     ],
     "",
     "upstream"
    ],
    [
     "warm",
     "*revenue_report*",
     "SUCCESS",
     [
      "raw_orders",
      "raw_stores",
      "clean_orders",
      "store_dim",
      "daily_revenue",
      "revenue_report"
     ],
     "",
     "both"
    ]
   ]
  },
  "dg.sensor.partner_files": {
   "cols": [
    "tick",
    "new files",
    "runs",
    "outcome"
   ],
   "rows": [
    [
     1,
     "03-01,03-02",
     "03-01,03-02",
     "cursor 03-02"
    ],
    [
     2,
     "-",
     "-",
     "no file after orders_2026-03-02.json"
    ],
    [
     3,
     "03-04",
     "03-04",
     "cursor 03-04"
    ],
    [
     4,
     "03-03",
     "-",
     "no file after orders_2026-03-04.json"
    ]
   ]
  },
  "dg.sensor.partner_files_fixed": {
   "cols": [
    "tick",
    "new files",
    "runs",
    "outcome"
   ],
   "rows": [
    [
     1,
     "03-01,03-02",
     "03-01,03-02",
     "seen 03-01,03-02"
    ],
    [
     2,
     "-",
     "-",
     "every file in the inbox was seen"
    ],
    [
     3,
     "03-04",
     "03-04",
     "seen 03-01,03-02,03-04"
    ],
    [
     4,
     "03-03",
     "03-03",
     "seen 03-01,03-02,03-03,03-04"
    ]
   ]
  },
  "dg.storage": {
   "cols": [
    "asset",
    "bytes"
   ],
   "rows": [
    [
     "raw_orders",
     1138
    ],
    [
     "raw_stores",
     130
    ],
    [
     "clean_orders",
     1138
    ],
    [
     "store_dim",
     85
    ],
    [
     "daily_revenue",
     106
    ],
    [
     "revenue_report",
     52
    ]
   ]
  },
  "dg.test": {
   "cols": [
    "result",
    "test"
   ],
   "rows": [
    [
     "PASS",
     "test_check_sees_a_repeat"
    ],
    [
     "PASS",
     "test_clean_orders_drops_the_repeat"
    ],
    [
     "PASS",
     "test_graph_runs_in_memory"
    ],
    [
     "PASS",
     "test_resource_decides_where_it_writes"
    ]
   ]
  },
  "pf.backfill": {
   "cols": [
    "flow run",
    "state"
   ],
   "rows": [
    [
     "backfill-all",
     "Failed"
    ],
    [
     "nightly-2026-03-01",
     "Completed"
    ],
    [
     "nightly-2026-03-02",
     "Completed"
    ],
    [
     "nightly-2026-03-03",
     "Completed"
    ],
    [
     "nightly-2026-03-04",
     "Failed"
    ],
    [
     "nightly-2026-03-05",
     "Completed"
    ],
    [
     "nightly-2026-03-06",
     "Completed"
    ],
    [
     "nightly-2026-03-07",
     "Completed"
    ],
    [
     "backfill-repair",
     "Completed"
    ],
    [
     "nightly-2026-03-04",
     "Completed"
    ]
   ]
  },
  "pf.cache": {
   "cols": [
    "policy",
    "run",
    "day",
    "state",
    "code"
   ],
   "rows": [
    [
     "default",
     1,
     "2026-03-02",
     "Completed",
     "ran"
    ],
    [
     "default",
     2,
     "2026-03-02",
     "Completed",
     "ran"
    ],
    [
     "default",
     3,
     "2026-03-03",
     "Completed",
     "ran"
    ],
    [
     "inputs",
     1,
     "2026-03-02",
     "Completed",
     "ran"
    ],
    [
     "inputs",
     2,
     "2026-03-02",
     "Cached",
     "did not run"
    ],
    [
     "inputs",
     3,
     "2026-03-03",
     "Completed",
     "ran"
    ],
    [
     "inputs+source",
     1,
     "2026-03-02",
     "Completed",
     "ran"
    ],
    [
     "inputs+source",
     2,
     "2026-03-02",
     "Cached",
     "did not run"
    ],
    [
     "inputs+source",
     3,
     "2026-03-03",
     "Completed",
     "ran"
    ],
    [
     "no-cache",
     1,
     "2026-03-02",
     "Completed",
     "ran"
    ],
    [
     "no-cache",
     2,
     "2026-03-02",
     "Completed",
     "ran"
    ],
    [
     "no-cache",
     3,
     "2026-03-03",
     "Completed",
     "ran"
    ]
   ]
  },
  "pf.days": {
   "cols": [
    "day",
    "state",
    "orders",
    "cents",
    "nulls",
    "dups"
   ],
   "rows": [
    [
     "2026-03-02",
     "Completed",
     30,
     16000,
     0,
     0
    ],
    [
     "2026-03-03",
     "Completed",
     30,
     16000,
     0,
     1
    ],
    [
     "2026-03-04",
     "Completed",
     30,
     16000,
     0,
     0
    ]
   ]
  },
  "pf.flow": {
   "cols": [
    "flow run",
    "flow states",
    "task run",
    "task state",
    "runs",
    "task states"
   ],
   "rows": [
    [
     "nightly-2026-03-02",
     "Pending > Running > Completed",
     "",
     "",
     0,
     ""
    ],
    [
     "nightly-2026-03-02",
     "",
     "fetch-2026-03-02",
     "Completed",
     1,
     "Pending > Running > Completed"
    ],
    [
     "nightly-2026-03-02",
     "",
     "clean-2026-03-02",
     "Completed",
     1,
     "Pending > Running > Completed"
    ],
    [
     "nightly-2026-03-02",
     "",
     "load-2026-03-02",
     "Completed",
     1,
     "Pending > Running > Completed"
    ],
    [
     "nightly-2026-03-03",
     "Pending > Running > Completed",
     "",
     "",
     0,
     ""
    ],
    [
     "nightly-2026-03-03",
     "",
     "fetch-2026-03-03",
     "Completed",
     1,
     "Pending > Running > Completed"
    ],
    [
     "nightly-2026-03-03",
     "",
     "clean-2026-03-03",
     "Completed",
     1,
     "Pending > Running > Completed"
    ],
    [
     "nightly-2026-03-03",
     "",
     "load-2026-03-03",
     "Completed",
     1,
     "Pending > Running > Completed"
    ],
    [
     "nightly-2026-03-04",
     "Pending > Running > Completed",
     "",
     "",
     0,
     ""
    ],
    [
     "nightly-2026-03-04",
     "",
     "fetch-2026-03-04",
     "Completed",
     3,
     "Pending > Running > Retrying > Retrying > Completed"
    ],
    [
     "nightly-2026-03-04",
     "",
     "clean-2026-03-04",
     "Completed",
     1,
     "Pending > Running > Completed"
    ],
    [
     "nightly-2026-03-04",
     "",
     "load-2026-03-04",
     "Completed",
     1,
     "Pending > Running > Completed"
    ]
   ]
  },
  "pf.lab_retry": {
   "cols": [
    "failures",
    "retries",
    "flow",
    "task",
    "runs",
    "states"
   ],
   "rows": [
    [
     0,
     0,
     "Completed",
     "Completed",
     1,
     "Pending > Running > Completed"
    ],
    [
     0,
     1,
     "Completed",
     "Completed",
     1,
     "Pending > Running > Completed"
    ],
    [
     0,
     2,
     "Completed",
     "Completed",
     1,
     "Pending > Running > Completed"
    ],
    [
     0,
     3,
     "Completed",
     "Completed",
     1,
     "Pending > Running > Completed"
    ],
    [
     1,
     0,
     "Failed",
     "Failed",
     1,
     "Pending > Running > Failed"
    ],
    [
     1,
     1,
     "Completed",
     "Completed",
     2,
     "Pending > Running > Retrying > Completed"
    ],
    [
     1,
     2,
     "Completed",
     "Completed",
     2,
     "Pending > Running > Retrying > Completed"
    ],
    [
     1,
     3,
     "Completed",
     "Completed",
     2,
     "Pending > Running > Retrying > Completed"
    ],
    [
     2,
     0,
     "Failed",
     "Failed",
     1,
     "Pending > Running > Failed"
    ],
    [
     2,
     1,
     "Failed",
     "Failed",
     2,
     "Pending > Running > Retrying > Failed"
    ],
    [
     2,
     2,
     "Completed",
     "Completed",
     3,
     "Pending > Running > Retrying > Retrying > Completed"
    ],
    [
     2,
     3,
     "Completed",
     "Completed",
     3,
     "Pending > Running > Retrying > Retrying > Completed"
    ],
    [
     3,
     0,
     "Failed",
     "Failed",
     1,
     "Pending > Running > Failed"
    ],
    [
     3,
     1,
     "Failed",
     "Failed",
     2,
     "Pending > Running > Retrying > Failed"
    ],
    [
     3,
     2,
     "Failed",
     "Failed",
     3,
     "Pending > Running > Retrying > Retrying > Failed"
    ],
    [
     3,
     3,
     "Completed",
     "Completed",
     4,
     "Pending > Running > Retrying > Retrying > Retrying > Completed"
    ],
    [
     4,
     0,
     "Failed",
     "Failed",
     1,
     "Pending > Running > Failed"
    ],
    [
     4,
     1,
     "Failed",
     "Failed",
     2,
     "Pending > Running > Retrying > Failed"
    ],
    [
     4,
     2,
     "Failed",
     "Failed",
     3,
     "Pending > Running > Retrying > Retrying > Failed"
    ],
    [
     4,
     3,
     "Failed",
     "Failed",
     4,
     "Pending > Running > Retrying > Retrying > Retrying > Failed"
    ]
   ]
  },
  "pf.map": {
   "cols": [
    "store",
    "orders",
    "revenue",
    "cents"
   ],
   "rows": [
    [
     "Austin",
     7,
     "$39.25",
     3925
    ],
    [
     "Boston",
     8,
     "$45.00",
     4500
    ],
    [
     "Chicago",
     9,
     "$44.00",
     4400
    ],
    [
     "Denver",
     6,
     "$31.75",
     3175
    ]
   ]
  },
  "pf.swallow": {
   "cols": [
    "flow",
    "flow state",
    "task state"
   ],
   "rows": [
    [
     "call-and-let-it-raise",
     "Failed",
     "Failed"
    ],
    [
     "call-in-try-except",
     "Completed",
     "Failed"
    ],
    [
     "submit-and-forget",
     "Completed",
     "Failed"
    ],
    [
     "submit-and-wait",
     "Completed",
     "Failed"
    ],
    [
     "submit-and-read-result",
     "Failed",
     "Failed"
    ],
    [
     "return-the-state",
     "Failed",
     "Failed"
    ],
    [
     "return-its-name",
     "Completed",
     "Failed"
    ]
   ]
  },
  "plain.days": {
   "cols": [
    "day",
    "feed",
    "clean",
    "nulls",
    "dups",
    "cents",
    "revenue"
   ],
   "rows": [
    [
     "2026-03-01",
     30,
     30,
     0,
     0,
     16500,
     "$165.00"
    ],
    [
     "2026-03-02",
     30,
     30,
     0,
     0,
     16000,
     "$160.00"
    ],
    [
     "2026-03-03",
     31,
     30,
     0,
     1,
     16000,
     "$160.00"
    ],
    [
     "2026-03-04",
     30,
     30,
     0,
     0,
     16000,
     "$160.00"
    ],
    [
     "2026-03-05",
     30,
     29,
     1,
     0,
     15275,
     "$152.75"
    ],
    [
     "2026-03-06",
     30,
     30,
     0,
     0,
     16000,
     "$160.00"
    ],
    [
     "2026-03-07",
     30,
     30,
     0,
     0,
     16000,
     "$160.00"
    ]
   ]
  },
  "shop.head": {
   "cols": [
    "order_id",
    "store",
    "day",
    "amount_cents"
   ],
   "rows": [
    [
     "20260301-A-01",
     "Austin",
     "2026-03-01",
     375
    ],
    [
     "20260301-A-02",
     "Austin",
     "2026-03-01",
     450
    ],
    [
     "20260301-A-03",
     "Austin",
     "2026-03-01",
     525
    ],
    [
     "20260301-A-04",
     "Austin",
     "2026-03-01",
     600
    ],
    [
     "20260301-A-05",
     "Austin",
     "2026-03-01",
     675
    ],
    [
     "20260301-A-06",
     "Austin",
     "2026-03-01",
     750
    ]
   ]
  },
  "shop.planted": {
   "cols": [
    "day",
    "what",
    "order_id",
    "amount_cents"
   ],
   "rows": [
    [
     "2026-03-03",
     "the same order twice",
     "20260303-A-02",
     300
    ],
    [
     "2026-03-05",
     "an order with no amount",
     "20260305-A-03",
     null
    ]
   ]
  }
 },
 "text": {
  "dg_checks": "python dg_checks.py\n1. the check blocks, the cleaning step forgets duplicates\nevent                    step                         detail\nPIPELINE_START\nSTEP_START               raw_orders\nASSET_MATERIALIZATION    raw_orders                   raw_orders\nSTEP_SUCCESS             raw_orders\nSTEP_START               clean_orders\nASSET_MATERIALIZATION    clean_orders                 clean_orders\nSTEP_SUCCESS             clean_orders\nSTEP_START               clean_orders_no_repeated_order_ids\nASSET_CHECK_EVALUATION   clean_orders_no_repeated_order_ids no_repeated_order_ids FAILED\nSTEP_FAILURE             clean_orders_no_repeated_order_ids DagsterAssetCheckFailedError: 1 blocking asset check failed with ERROR severity:\nPIPELINE_FAILURE\ndaily_revenue never started\nrun FAILURE\n\n2. the check only reports, the cleaning step forgets duplicates\nevent                    step                         detail\nPIPELINE_START\nSTEP_START               raw_orders\nASSET_MATERIALIZATION    raw_orders                   raw_orders\nSTEP_SUCCESS             raw_orders\nSTEP_START               clean_orders\nASSET_MATERIALIZATION    clean_orders                 clean_orders\nSTEP_SUCCESS             clean_orders\nSTEP_START               clean_orders_no_repeated_order_ids\nASSET_CHECK_EVALUATION   clean_orders_no_repeated_order_ids no_repeated_order_ids FAILED\nSTEP_SUCCESS             clean_orders_no_repeated_order_ids\nSTEP_START               daily_revenue\nASSET_MATERIALIZATION    daily_revenue                daily_revenue\nSTEP_SUCCESS             daily_revenue\nPIPELINE_SUCCESS\ndaily_revenue = 16300 cents\nrun SUCCESS\n\n3. the cleaning step drops duplicates\nevent                    step                         detail\nPIPELINE_START\nSTEP_START               raw_orders\nASSET_MATERIALIZATION    raw_orders                   raw_orders\nSTEP_SUCCESS             raw_orders\nSTEP_START               clean_orders\nASSET_MATERIALIZATION    clean_orders                 clean_orders\nSTEP_SUCCESS             clean_orders\nSTEP_START               clean_orders_no_repeated_order_ids\nASSET_CHECK_EVALUATION   clean_orders_no_repeated_order_ids no_repeated_order_ids passed\nSTEP_SUCCESS             clean_orders_no_repeated_order_ids\nSTEP_START               daily_revenue\nASSET_MATERIALIZATION    daily_revenue                daily_revenue\nSTEP_SUCCESS             daily_revenue\nPIPELINE_SUCCESS\ndaily_revenue = 16000 cents\nrun SUCCESS\n\nthe real total for 2026-03-03 is 16000 cents",
  "dg_cli": "python dg_cli.py\n$ dagster asset list -f dg_daily.py\nclean_orders\ndaily_revenue\nraw_orders\n$ dagster job list -f dg_daily.py\nRepository __repository__\n*************************\nJob: __ASSET_JOB\nOps: (Execution Order)\n    raw_orders\n    clean_orders\n    daily_revenue\n************\nJob: nightly\nOps: (Execution Order)\n    raw_orders\n    clean_orders\n    daily_revenue\n$ dagster schedule list -f dg_daily.py\nRepository __repository__\n*************************\nSchedule: nightly_schedule [STOPPED]\nCron Schedule: 0 2 * * *\n$ dagster schedule start nightly_schedule -f dg_daily.py\nStarted schedule nightly_schedule\n$ dagster sensor start partner_files_fixed -f dg_daily.py\nStarted sensor partner_files_fixed\n$ dagster schedule list -f dg_daily.py\nRepository __repository__\n*************************\nSchedule: nightly_schedule [RUNNING]\nCron Schedule: 0 2 * * *\n$ dagster sensor list -f dg_daily.py\nRepository __repository__\n*************************\nSensor: partner_files [STOPPED]\n*************************************\nSensor: partner_files_fixed [RUNNING]",
  "dg_lab_backfill": "python dg_lab_backfill.py\nlab: 2 2026-03-01 | backfill | 2026-03-01 | SUCCESS | 3 | 1 | 02,03,04,05,06,07\nlab: 2 2026-03-01 | backfill | 2026-03-02 | SUCCESS | 1 | 2 | 03,04,05,06,07\nlab: 2 2026-03-01 | backfill | 2026-03-03 | SUCCESS | 1 | 3 | 04,05,06,07\nlab: 2 2026-03-01 | backfill | 2026-03-04 | SUCCESS | 1 | 4 | 05,06,07\nlab: 2 2026-03-01 | backfill | 2026-03-05 | SUCCESS | 1 | 5 | 06,07\nlab: 2 2026-03-01 | backfill | 2026-03-06 | SUCCESS | 1 | 6 | 07\nlab: 2 2026-03-01 | backfill | 2026-03-07 | SUCCESS | 1 | 7 | -\nlab: 2 2026-03-04 | backfill | 2026-03-01 | SUCCESS | 1 | 1 | 02,03,04,05,06,07\nlab: 2 2026-03-04 | backfill | 2026-03-02 | SUCCESS | 1 | 2 | 03,04,05,06,07\nlab: 2 2026-03-04 | backfill | 2026-03-03 | SUCCESS | 1 | 3 | 04,05,06,07\nlab: 2 2026-03-04 | backfill | 2026-03-04 | SUCCESS | 3 | 4 | 05,06,07\nlab: 2 2026-03-04 | backfill | 2026-03-05 | SUCCESS | 1 | 5 | 06,07\nlab: 2 2026-03-04 | backfill | 2026-03-06 | SUCCESS | 1 | 6 | 07\nlab: 2 2026-03-04 | backfill | 2026-03-07 | SUCCESS | 1 | 7 | -\nlab: 2 2026-03-07 | backfill | 2026-03-01 | SUCCESS | 1 | 1 | 02,03,04,05,06,07\nlab: 2 2026-03-07 | backfill | 2026-03-02 | SUCCESS | 1 | 2 | 03,04,05,06,07\nlab: 2 2026-03-07 | backfill | 2026-03-03 | SUCCESS | 1 | 3 | 04,05,06,07\nlab: 2 2026-03-07 | backfill | 2026-03-04 | SUCCESS | 1 | 4 | 05,06,07\nlab: 2 2026-03-07 | backfill | 2026-03-05 | SUCCESS | 1 | 5 | 06,07\nlab: 2 2026-03-07 | backfill | 2026-03-06 | SUCCESS | 1 | 6 | 07\nlab: 2 2026-03-07 | backfill | 2026-03-07 | SUCCESS | 3 | 7 | -\nlab: 3 2026-03-01 | backfill | 2026-03-01 | FAILURE | 3 | 1 | 01,02,03,04,05,06,07\nlab: 3 2026-03-01 | backfill | 2026-03-02 | SUCCESS | 1 | 2 | 01,03,04,05,06,07\nlab: 3 2026-03-01 | backfill | 2026-03-03 | SUCCESS | 1 | 3 | 01,04,05,06,07\nlab: 3 2026-03-01 | backfill | 2026-03-04 | SUCCESS | 1 | 4 | 01,05,06,07\nlab: 3 2026-03-01 | backfill | 2026-03-05 | SUCCESS | 1 | 5 | 01,06,07\nlab: 3 2026-03-01 | backfill | 2026-03-06 | SUCCESS | 1 | 6 | 01,07\nlab: 3 2026-03-01 | backfill | 2026-03-07 | SUCCESS | 1 | 7 | 01\nlab: 3 2026-03-01 | repair 1 | 2026-03-01 | SUCCESS | 1 | 8 | -\nlab: 3 2026-03-04 | backfill | 2026-03-01 | SUCCESS | 1 | 1 | 02,03,04,05,06,07\nlab: 3 2026-03-04 | backfill | 2026-03-02 | SUCCESS | 1 | 2 | 03,04,05,06,07\nlab: 3 2026-03-04 | backfill | 2026-03-03 | SUCCESS | 1 | 3 | 04,05,06,07\nlab: 3 2026-03-04 | backfill | 2026-03-04 | FAILURE | 3 | 4 | 04,05,06,07\nlab: 3 2026-03-04 | backfill | 2026-03-05 | SUCCESS | 1 | 5 | 04,06,07\nlab: 3 2026-03-04 | backfill | 2026-03-06 | SUCCESS | 1 | 6 | 04,07\nlab: 3 2026-03-04 | backfill | 2026-03-07 | SUCCESS | 1 | 7 | 04\nlab: 3 2026-03-04 | repair 1 | 2026-03-04 | SUCCESS | 1 | 8 | -\nlab: 3 2026-03-07 | backfill | 2026-03-01 | SUCCESS | 1 | 1 | 02,03,04,05,06,07\nlab: 3 2026-03-07 | backfill | 2026-03-02 | SUCCESS | 1 | 2 | 03,04,05,06,07\nlab: 3 2026-03-07 | backfill | 2026-03-03 | SUCCESS | 1 | 3 | 04,05,06,07\nlab: 3 2026-03-07 | backfill | 2026-03-04 | SUCCESS | 1 | 4 | 05,06,07\nlab: 3 2026-03-07 | backfill | 2026-03-05 | SUCCESS | 1 | 5 | 06,07\nlab: 3 2026-03-07 | backfill | 2026-03-06 | SUCCESS | 1 | 6 | 07\nlab: 3 2026-03-07 | backfill | 2026-03-07 | FAILURE | 3 | 7 | 07\nlab: 3 2026-03-07 | repair 1 | 2026-03-07 | SUCCESS | 1 | 8 | -\nlab: 5 2026-03-01 | backfill | 2026-03-01 | FAILURE | 3 | 1 | 01,02,03,04,05,06,07\nlab: 5 2026-03-01 | backfill | 2026-03-02 | SUCCESS | 1 | 2 | 01,03,04,05,06,07\nlab: 5 2026-03-01 | backfill | 2026-03-03 | SUCCESS | 1 | 3 | 01,04,05,06,07\nlab: 5 2026-03-01 | backfill | 2026-03-04 | SUCCESS | 1 | 4 | 01,05,06,07\nlab: 5 2026-03-01 | backfill | 2026-03-05 | SUCCESS | 1 | 5 | 01,06,07\nlab: 5 2026-03-01 | backfill | 2026-03-06 | SUCCESS | 1 | 6 | 01,07\nlab: 5 2026-03-01 | backfill | 2026-03-07 | SUCCESS | 1 | 7 | 01\nlab: 5 2026-03-01 | repair 1 | 2026-03-01 | SUCCESS | 3 | 8 | -\nlab: 5 2026-03-04 | backfill | 2026-03-01 | SUCCESS | 1 | 1 | 02,03,04,05,06,07\nlab: 5 2026-03-04 | backfill | 2026-03-02 | SUCCESS | 1 | 2 | 03,04,05,06,07\nlab: 5 2026-03-04 | backfill | 2026-03-03 | SUCCESS | 1 | 3 | 04,05,06,07\nlab: 5 2026-03-04 | backfill | 2026-03-04 | FAILURE | 3 | 4 | 04,05,06,07\nlab: 5 2026-03-04 | backfill | 2026-03-05 | SUCCESS | 1 | 5 | 04,06,07\nlab: 5 2026-03-04 | backfill | 2026-03-06 | SUCCESS | 1 | 6 | 04,07\nlab: 5 2026-03-04 | backfill | 2026-03-07 | SUCCESS | 1 | 7 | 04\nlab: 5 2026-03-04 | repair 1 | 2026-03-04 | SUCCESS | 3 | 8 | -\nlab: 5 2026-03-07 | backfill | 2026-03-01 | SUCCESS | 1 | 1 | 02,03,04,05,06,07\nlab: 5 2026-03-07 | backfill | 2026-03-02 | SUCCESS | 1 | 2 | 03,04,05,06,07\nlab: 5 2026-03-07 | backfill | 2026-03-03 | SUCCESS | 1 | 3 | 04,05,06,07\nlab: 5 2026-03-07 | backfill | 2026-03-04 | SUCCESS | 1 | 4 | 05,06,07\nlab: 5 2026-03-07 | backfill | 2026-03-05 | SUCCESS | 1 | 5 | 06,07\nlab: 5 2026-03-07 | backfill | 2026-03-06 | SUCCESS | 1 | 6 | 07\nlab: 5 2026-03-07 | backfill | 2026-03-07 | FAILURE | 3 | 7 | 07\nlab: 5 2026-03-07 | repair 1 | 2026-03-07 | SUCCESS | 3 | 8 | -\nlab: 8 2026-03-01 | backfill | 2026-03-01 | FAILURE | 3 | 1 | 01,02,03,04,05,06,07\nlab: 8 2026-03-01 | backfill | 2026-03-02 | SUCCESS | 1 | 2 | 01,03,04,05,06,07\nlab: 8 2026-03-01 | backfill | 2026-03-03 | SUCCESS | 1 | 3 | 01,04,05,06,07\nlab: 8 2026-03-01 | backfill | 2026-03-04 | SUCCESS | 1 | 4 | 01,05,06,07\nlab: 8 2026-03-01 | backfill | 2026-03-05 | SUCCESS | 1 | 5 | 01,06,07\nlab: 8 2026-03-01 | backfill | 2026-03-06 | SUCCESS | 1 | 6 | 01,07\nlab: 8 2026-03-01 | backfill | 2026-03-07 | SUCCESS | 1 | 7 | 01\nlab: 8 2026-03-01 | repair 1 | 2026-03-01 | FAILURE | 3 | 8 | 01\nlab: 8 2026-03-01 | repair 2 | 2026-03-01 | SUCCESS | 3 | 9 | -\nlab: 8 2026-03-04 | backfill | 2026-03-01 | SUCCESS | 1 | 1 | 02,03,04,05,06,07\nlab: 8 2026-03-04 | backfill | 2026-03-02 | SUCCESS | 1 | 2 | 03,04,05,06,07\nlab: 8 2026-03-04 | backfill | 2026-03-03 | SUCCESS | 1 | 3 | 04,05,06,07\nlab: 8 2026-03-04 | backfill | 2026-03-04 | FAILURE | 3 | 4 | 04,05,06,07\nlab: 8 2026-03-04 | backfill | 2026-03-05 | SUCCESS | 1 | 5 | 04,06,07\nlab: 8 2026-03-04 | backfill | 2026-03-06 | SUCCESS | 1 | 6 | 04,07\nlab: 8 2026-03-04 | backfill | 2026-03-07 | SUCCESS | 1 | 7 | 04\nlab: 8 2026-03-04 | repair 1 | 2026-03-04 | FAILURE | 3 | 8 | 04\nlab: 8 2026-03-04 | repair 2 | 2026-03-04 | SUCCESS | 3 | 9 | -\nlab: 8 2026-03-07 | backfill | 2026-03-01 | SUCCESS | 1 | 1 | 02,03,04,05,06,07\nlab: 8 2026-03-07 | backfill | 2026-03-02 | SUCCESS | 1 | 2 | 03,04,05,06,07\nlab: 8 2026-03-07 | backfill | 2026-03-03 | SUCCESS | 1 | 3 | 04,05,06,07\nlab: 8 2026-03-07 | backfill | 2026-03-04 | SUCCESS | 1 | 4 | 05,06,07\nlab: 8 2026-03-07 | backfill | 2026-03-05 | SUCCESS | 1 | 5 | 06,07\nlab: 8 2026-03-07 | backfill | 2026-03-06 | SUCCESS | 1 | 6 | 07\nlab: 8 2026-03-07 | backfill | 2026-03-07 | FAILURE | 3 | 7 | 07\nlab: 8 2026-03-07 | repair 1 | 2026-03-07 | FAILURE | 3 | 8 | 07\nlab: 8 2026-03-07 | repair 2 | 2026-03-07 | SUCCESS | 3 | 9 | -",
  "dg_materialize": "python dg_materialize.py\nrun SUCCESS\nevent                    step                         detail\nPIPELINE_START\nSTEP_START               raw_orders\nASSET_MATERIALIZATION    raw_orders                   raw_orders\nSTEP_SUCCESS             raw_orders\nSTEP_START               raw_stores\nASSET_MATERIALIZATION    raw_stores                   raw_stores\nSTEP_SUCCESS             raw_stores\nSTEP_START               clean_orders\nASSET_MATERIALIZATION    clean_orders                 clean_orders {'rows': 30, 'null_amount': 0, 'duplicates': 0}\nSTEP_SUCCESS             clean_orders\nSTEP_START               store_dim\nASSET_MATERIALIZATION    store_dim                    store_dim\nSTEP_SUCCESS             store_dim\nSTEP_START               clean_orders_no_repeated_order_ids\nASSET_CHECK_EVALUATION   clean_orders_no_repeated_order_ids no_repeated_order_ids passed\nSTEP_SUCCESS             clean_orders_no_repeated_order_ids\nSTEP_START               daily_revenue\nASSET_MATERIALIZATION    daily_revenue                daily_revenue {'orders': 30, 'cents': 16000}\nSTEP_SUCCESS             daily_revenue\nSTEP_START               revenue_report\nASSET_MATERIALIZATION    revenue_report               revenue_report\nSTEP_SUCCESS             revenue_report\nPIPELINE_SUCCESS\n\nstorage/raw_orders      1138 bytes\nstorage/raw_stores      130 bytes\nstorage/clean_orders    1138 bytes\nstorage/store_dim       85 bytes\nstorage/daily_revenue   106 bytes\nstorage/revenue_report  52 bytes\n\nrevenue_report: 2026-03-02: $160.00, best region East",
  "dg_partitions": "python dg_partitions.py\nbackfill of 7 days, the partner API is down on 2026-03-04\npartition   run      raw_orders  clean_orders daily_revenue attempts\n2026-03-01  SUCCESS  ok          ok           ok            1\n2026-03-02  SUCCESS  ok          ok           ok            1\n2026-03-03  SUCCESS  ok          ok           ok            1\n2026-03-04  FAILURE  failed      not started  not started   3\n2026-03-05  SUCCESS  ok          ok           ok            1\n2026-03-06  SUCCESS  ok          ok           ok            1\n2026-03-07  SUCCESS  ok          ok           ok            1\ndaily_revenue: 6 of 7 partitions materialized, missing: 2026-03-04\n\nthe partner API is back: run only the missing partition\npartition   run      raw_orders  clean_orders daily_revenue attempts\n2026-03-04  SUCCESS  ok          ok           ok            1\ndaily_revenue: 7 of 7 partitions materialized, missing: none\nruns recorded: 8",
  "dg_retry": "python dg_retry.py\n1. two failures of the partner API, then it works\nevent                    step                         detail\nPIPELINE_START\nSTEP_START               raw_orders\nSTEP_UP_FOR_RETRY        raw_orders                   attempt 1 failed: SourceDown: partner API returned 503 for 2026-03-04\nSTEP_RESTARTED           raw_orders\nSTEP_UP_FOR_RETRY        raw_orders                   attempt 2 failed: SourceDown: partner API returned 503 for 2026-03-04\nSTEP_RESTARTED           raw_orders\nASSET_MATERIALIZATION    raw_orders                   raw_orders\nSTEP_SUCCESS             raw_orders\nPIPELINE_SUCCESS\nrun SUCCESS, 30 rows\n\n2. a load that appends, then the confirmation fails once\nrun SUCCESS after 2 attempts, 60 rows in the warehouse for 2026-03-04\n\n3. a load that replaces the day, same failure\nrun SUCCESS after 2 attempts, 30 rows in the warehouse for 2026-03-04\n\nthe day holds 30 orders",
  "dg_select": "python dg_select.py\nselect: empty | raw_orders | SUCCESS | raw_orders | - | only\nselect: empty | raw_orders* | FAILURE | raw_orders,clean_orders | DagsterExecutionLoadInputError | downstream\nselect: empty | *raw_orders | SUCCESS | raw_orders | - | upstream\nselect: empty | *raw_orders* | FAILURE | raw_orders,clean_orders | DagsterExecutionLoadInputError | both\nselect: empty | raw_stores | SUCCESS | raw_stores | - | only\nselect: empty | raw_stores* | FAILURE | raw_stores,store_dim | DagsterExecutionLoadInputError | downstream\nselect: empty | *raw_stores | SUCCESS | raw_stores | - | upstream\nselect: empty | *raw_stores* | FAILURE | raw_stores,store_dim | DagsterExecutionLoadInputError | both\nselect: empty | clean_orders | FAILURE | - | DagsterExecutionLoadInputError | only\nselect: empty | clean_orders* | FAILURE | - | DagsterExecutionLoadInputError | downstream\nselect: empty | *clean_orders | SUCCESS | raw_orders,clean_orders | - | upstream\nselect: empty | *clean_orders* | FAILURE | raw_orders,clean_orders | DagsterExecutionLoadInputError | both\nselect: empty | store_dim | FAILURE | - | DagsterExecutionLoadInputError | only\nselect: empty | store_dim* | FAILURE | - | DagsterExecutionLoadInputError | downstream\nselect: empty | *store_dim | SUCCESS | raw_stores,store_dim | - | upstream\nselect: empty | *store_dim* | FAILURE | raw_stores,store_dim | DagsterExecutionLoadInputError | both\nselect: empty | daily_revenue | FAILURE | - | DagsterExecutionLoadInputError | only\nselect: empty | daily_revenue* | FAILURE | - | DagsterExecutionLoadInputError | downstream\nselect: empty | *daily_revenue | SUCCESS | raw_orders,raw_stores,clean_orders,store_dim,daily_revenue | - | upstream\nselect: empty | *daily_revenue* | SUCCESS | raw_orders,raw_stores,clean_orders,store_dim,daily_revenue,revenue_report | - | both\nselect: empty | revenue_report | FAILURE | - | DagsterExecutionLoadInputError | only\nselect: empty | revenue_report* | FAILURE | - | DagsterExecutionLoadInputError | downstream\nselect: empty | *revenue_report | SUCCESS | raw_orders,raw_stores,clean_orders,store_dim,daily_revenue,revenue_report | - | upstream\nselect: empty | *revenue_report* | SUCCESS | raw_orders,raw_stores,clean_orders,store_dim,daily_revenue,revenue_report | - | both\nselect: warm | raw_orders | SUCCESS | raw_orders | - | only\nselect: warm | raw_orders* | SUCCESS | raw_orders,clean_orders,daily_revenue,revenue_report | - | downstream\nselect: warm | *raw_orders | SUCCESS | raw_orders | - | upstream\nselect: warm | *raw_orders* | SUCCESS | raw_orders,clean_orders,daily_revenue,revenue_report | - | both\nselect: warm | raw_stores | SUCCESS | raw_stores | - | only\nselect: warm | raw_stores* | SUCCESS | raw_stores,store_dim,daily_revenue,revenue_report | - | downstream\nselect: warm | *raw_stores | SUCCESS | raw_stores | - | upstream\nselect: warm | *raw_stores* | SUCCESS | raw_stores,store_dim,daily_revenue,revenue_report | - | both\nselect: warm | clean_orders | SUCCESS | clean_orders | - | only\nselect: warm | clean_orders* | SUCCESS | clean_orders,daily_revenue,revenue_report | - | downstream\nselect: warm | *clean_orders | SUCCESS | raw_orders,clean_orders | - | upstream\nselect: warm | *clean_orders* | SUCCESS | raw_orders,clean_orders,daily_revenue,revenue_report | - | both\nselect: warm | store_dim | SUCCESS | store_dim | - | only\nselect: warm | store_dim* | SUCCESS | store_dim,daily_revenue,revenue_report | - | downstream\nselect: warm | *store_dim | SUCCESS | raw_stores,store_dim | - | upstream\nselect: warm | *store_dim* | SUCCESS | raw_stores,store_dim,daily_revenue,revenue_report | - | both\nselect: warm | daily_revenue | SUCCESS | daily_revenue | - | only\nselect: warm | daily_revenue* | SUCCESS | daily_revenue,revenue_report | - | downstream\nselect: warm | *daily_revenue | SUCCESS | raw_orders,raw_stores,clean_orders,store_dim,daily_revenue | - | upstream\nselect: warm | *daily_revenue* | SUCCESS | raw_orders,raw_stores,clean_orders,store_dim,daily_revenue,revenue_report | - | both\nselect: warm | revenue_report | SUCCESS | revenue_report | - | only\nselect: warm | revenue_report* | SUCCESS | revenue_report | - | downstream\nselect: warm | *revenue_report | SUCCESS | raw_orders,raw_stores,clean_orders,store_dim,daily_revenue,revenue_report | - | upstream\nselect: warm | *revenue_report* | SUCCESS | raw_orders,raw_stores,clean_orders,store_dim,daily_revenue,revenue_report | - | both",
  "dg_test": "python dg_test.py\nPASS test_check_sees_a_repeat\nPASS test_clean_orders_drops_the_repeat\nPASS test_graph_runs_in_memory\nPASS test_resource_decides_where_it_writes",
  "dg_ticks": "python dg_ticks.py\nschedule: nightly at 02:00, one partition each day\ntick at 2026-03-02 02:00 -> run partition 2026-03-01\ntick at 2026-03-03 02:00 -> run partition 2026-03-02\ntick at 2026-03-08 02:00 -> run partition 2026-03-07\n\nsensor partner_files\ntick 1 | new files: 03-01,03-02 | runs: 03-01,03-02            | cursor 03-02\ntick 2 | new files: -          | runs: -                      | no file after orders_2026-03-02.json\ntick 3 | new files: 03-04      | runs: 03-04                  | cursor 03-04\ntick 4 | new files: 03-03      | runs: -                      | no file after orders_2026-03-04.json\n\nsensor partner_files_fixed\ntick 1 | new files: 03-01,03-02 | runs: 03-01,03-02            | seen 03-01,03-02\ntick 2 | new files: -          | runs: -                      | every file in the inbox was seen\ntick 3 | new files: 03-04      | runs: 03-04                  | seen 03-01,03-02,03-04\ntick 4 | new files: 03-03      | runs: 03-03                  | seen 03-01,03-02,03-03,03-04",
  "pf_backfill": "python pf_backfill.py\nbackfill-all: Failed\nbackfill-repair: Completed\n\nflow run           state\nbackfill-all       Failed\nnightly-2026-03-01 Completed\nnightly-2026-03-02 Completed\nnightly-2026-03-03 Completed\nnightly-2026-03-04 Failed\nnightly-2026-03-05 Completed\nnightly-2026-03-06 Completed\nnightly-2026-03-07 Completed\nbackfill-repair    Completed\nnightly-2026-03-04 Completed",
  "pf_cache": "python pf_cache.py\ncache policy   run  day         state      the code\ndefault        1    2026-03-02  Completed  ran\ndefault        2    2026-03-02  Completed  ran\ndefault        3    2026-03-03  Completed  ran\ninputs         1    2026-03-02  Completed  ran\ninputs         2    2026-03-02  Cached     did not run\ninputs         3    2026-03-03  Completed  ran\ninputs+source  1    2026-03-02  Completed  ran\ninputs+source  2    2026-03-02  Cached     did not run\ninputs+source  3    2026-03-03  Completed  ran\nno-cache       1    2026-03-02  Completed  ran\nno-cache       2    2026-03-02  Completed  ran\nno-cache       3    2026-03-03  Completed  ran",
  "pf_deploy": "python pf_deploy.py\n$ prefect server start\nthe API answers at http://127.0.0.1:4200/api\n$ prefect work-pool create local --type process\nCreated work pool 'local'!\nTo start a worker for this work pool, run:\n        prefect worker start --pool local\n└── UUID: <id>\n└── Type: process\n└── Description: None\n└── Status: Not ready\n└── URL: http://127.0.0.1:4200/work-pools/work-pool/local\ndeployed nightly-orders/nightly-prod to the work pool local\n\nthe server stored this deployment:\n  nightly-prod: entrypoint pf_flows.py:nightly\n  parameters {\"day\": \"2026-03-02\"}, paused: no\n  schedule {\"cron\": \"0 2 * * *\", \"timezone\": null, \"day_or\": true}, active: yes\n  runs that the scheduler planned: 3, at 02:00\n  parameters of those runs: {\"day\": \"2026-03-02\"}\n\n$ prefect deployment run nightly-orders/nightly-prod --param day=2026-03-03\nCreating flow run for deployment 'nightly-orders/nightly-prod'...\nCreated flow run '<name>'.\n└── UUID: <id>\n└── Parameters: {'day': '2026-03-03'}\n└── Job Variables: {}\n└── URL: http://127.0.0.1:4200/runs/flow-run/<id>\n\nbefore the worker:\n  manual run: Scheduled, parameters {\"day\": \"2026-03-03\"}\n  work pool status: NOT_READY\n\n$ prefect worker start --pool local --run-once\nWorker 'ProcessWorker <id>' started!\nWorker 'ProcessWorker <id>' stopped!\n\nafter the worker:\n  nightly-2026-03-03: Scheduled > Pending > Submitting > Running > Completed\n    fetch-2026-03-03   Completed\n    clean-2026-03-03   Completed\n    load-2026-03-03    Completed\nthe server was stopped",
  "pf_flow": "python pf_flow.py\nflow nightly-2026-03-02: Completed, 30 orders, 16000 cents, 0 null, 0 dup\nflow nightly-2026-03-03: Completed, 30 orders, 16000 cents, 0 null, 1 dup\nflow nightly-2026-03-04: Completed, 30 orders, 16000 cents, 0 null, 0 dup\n\nnightly-2026-03-02: Pending > Running > Completed\n  fetch-2026-03-02   Completed  1 run: Pending > Running > Completed\n  clean-2026-03-02   Completed  1 run: Pending > Running > Completed\n  load-2026-03-02    Completed  1 run: Pending > Running > Completed\nnightly-2026-03-03: Pending > Running > Completed\n  fetch-2026-03-03   Completed  1 run: Pending > Running > Completed\n  clean-2026-03-03   Completed  1 run: Pending > Running > Completed\n  load-2026-03-03    Completed  1 run: Pending > Running > Completed\nnightly-2026-03-04: Pending > Running > Completed\n  fetch-2026-03-04   Completed  3 runs: Pending > Running > Retrying > Retrying > Completed\n  clean-2026-03-04   Completed  1 run: Pending > Running > Completed\n  load-2026-03-04    Completed  1 run: Pending > Running > Completed",
  "pf_lab_retry": "python pf_lab_retry.py\n# failures | retries | flow | task | runs | states of the task\nlab: 0 | 0 | Completed | Completed | 1 | Pending > Running > Completed\nlab: 0 | 1 | Completed | Completed | 1 | Pending > Running > Completed\nlab: 0 | 2 | Completed | Completed | 1 | Pending > Running > Completed\nlab: 0 | 3 | Completed | Completed | 1 | Pending > Running > Completed\nlab: 1 | 0 | Failed | Failed | 1 | Pending > Running > Failed\nlab: 1 | 1 | Completed | Completed | 2 | Pending > Running > Retrying > Completed\nlab: 1 | 2 | Completed | Completed | 2 | Pending > Running > Retrying > Completed\nlab: 1 | 3 | Completed | Completed | 2 | Pending > Running > Retrying > Completed\nlab: 2 | 0 | Failed | Failed | 1 | Pending > Running > Failed\nlab: 2 | 1 | Failed | Failed | 2 | Pending > Running > Retrying > Failed\nlab: 2 | 2 | Completed | Completed | 3 | Pending > Running > Retrying > Retrying > Completed\nlab: 2 | 3 | Completed | Completed | 3 | Pending > Running > Retrying > Retrying > Completed\nlab: 3 | 0 | Failed | Failed | 1 | Pending > Running > Failed\nlab: 3 | 1 | Failed | Failed | 2 | Pending > Running > Retrying > Failed\nlab: 3 | 2 | Failed | Failed | 3 | Pending > Running > Retrying > Retrying > Failed\nlab: 3 | 3 | Completed | Completed | 4 | Pending > Running > Retrying > Retrying > Retrying > Completed\nlab: 4 | 0 | Failed | Failed | 1 | Pending > Running > Failed\nlab: 4 | 1 | Failed | Failed | 2 | Pending > Running > Retrying > Failed\nlab: 4 | 2 | Failed | Failed | 3 | Pending > Running > Retrying > Retrying > Failed\nlab: 4 | 3 | Failed | Failed | 4 | Pending > Running > Retrying > Retrying > Retrying > Failed",
  "pf_map_txn": "python pf_map_txn.py\nwithout unmapped: MappingLengthMismatch: Received iterable parameters with different lengths. Parameters for map must all be the same length. Got lengths: {'store': 4, 'rows': 30}\n\nAustin    7 orders $39.25\nBoston    8 orders $45.00\nChicago   9 orders $44.00\nDenver    6 orders $31.75\nsum of the stores: $160.00\n\nflow with-transaction: Failed\nrows for 2026-03-02 in the warehouse after the rollback: 0\n  write-day    RolledBack\n  confirm-day  Failed",
  "pf_swallow": "python pf_swallow.py\nflow                     flow state task state\ncall-and-let-it-raise    Failed     Failed\ncall-in-try-except       Completed  Failed\nsubmit-and-forget        Completed  Failed\nsubmit-and-wait          Completed  Failed\nsubmit-and-read-result   Failed     Failed\nreturn-the-state         Failed     Failed\nreturn-its-name          Completed  Failed",
  "plain_job": "python plain_job.py\nday           feed  clean nulls  dups   revenue\n2026-03-01      30     30     0     0   $165.00\n2026-03-02      30     30     0     0   $160.00\n2026-03-03      31     30     0     1   $160.00\n2026-03-04      30     30     0     0   $160.00\n2026-03-05      30     29     1     0   $152.75\n2026-03-06      30     30     0     0   $160.00\n2026-03-07      30     30     0     0   $160.00\nweek: $1117.75 in 7 days",
  "tool.versions": "python --version\nPython 3.13.18\n\npip list | grep -E \"dagster|prefect\"\ndagster 1.13.34\nprefect 3.9.8"
 }
};
