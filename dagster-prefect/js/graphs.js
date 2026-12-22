/* Diagram specs for the Dagster and Prefect course. Plain data: nodes, edges, tags. shared/js/graph.js draws them.
   Names and numbers on a diagram come from the recording where there is one, so a picture cannot drift from the screens. */
(function () {
  var LAB = (window.LAB = window.LAB || {});
  var S = (LAB.graphs = {});

  /* 1. The whole course: what an orchestrator adds to a script. Five columns, 164 wide, 45 apart. */
  S.map = {
    w: 1000, h: 330,
    label: 'What an orchestrator adds to a script. A trigger starts a run: a schedule, a file or a person. The orchestrator plans the run, orders the steps and retries what fails. Your code does the work against the partner API and the warehouse. Every change of state is written to a history of runs, events and states. People read that history in a screen, receive alerts and start reruns.',
    nodes: [
      { id: 'trg', x: 0, y: 60, w: 164, h: 90, t: 'Trigger', s: 'clock, file, person', c: 'src' },
      { id: 'orc', x: 209, y: 60, w: 164, h: 90, t: 'Orchestrator', s: 'plans and retries', c: 'raw' },
      { id: 'cod', x: 418, y: 60, w: 164, h: 90, t: 'Your code', s: 'assets or flows', c: 'stg' },
      { id: 'sys', x: 627, y: 60, w: 164, h: 90, t: 'Systems', s: 'API, warehouse', c: 'ing' },
      { id: 'his', x: 209, y: 215, w: 164, h: 90, t: 'History', s: 'runs and events', c: 'mart' },
      { id: 'ppl', x: 836, y: 215, w: 164, h: 90, t: 'People', s: 'screen and alerts', c: 'mon' }
    ],
    edges: [
      { id: 'e1', a: 'trg', b: 'orc', d: 'M164 105 H209', n: 1, nb: true },
      { id: 'e2', a: 'orc', b: 'cod', d: 'M373 105 H418', n: 2, nb: true },
      { id: 'e3', a: 'cod', b: 'sys', d: 'M582 105 H627', n: 3, nb: true },
      { id: 'e4', a: 'orc', b: 'his', d: 'M291 150 V215', n: 4, bx: 291, by: 182 },
      { id: 'e5', a: 'his', b: 'ppl', d: 'M373 260 H836', n: 5, bx: 604, by: 260 }
    ],
    tags: [
      { id: 'tg_cron', x: 0, y: 12, t: 'a cron line stops here', c: 'src' },
      { id: 'tg_state', x: 418, y: 170, t: 'every state change is written', c: 'mart' },
      { id: 'tg_alert', x: 418, y: 290, t: 'noon is too late to find out', c: 'mon' }
    ]
  };

  /* 2. The nightly job as Dagster assets: two sources, three steps, one check. */
  S.assets = {
    w: 1000, h: 380,
    label: 'The nightly orders job as six Dagster assets. raw_orders is read by clean_orders. raw_stores is read by store_dim. clean_orders and store_dim are both read by daily_revenue, and daily_revenue is read by revenue_report. A check named no_repeated_order_ids runs on clean_orders and blocks everything downstream when it fails.',
    nodes: [
      { id: 'raw_orders', x: 0, y: 60, w: 164, h: 90, t: 'raw_orders', s: 'the day, as sent', c: 'src' },
      { id: 'raw_stores', x: 0, y: 250, w: 164, h: 90, t: 'raw_stores', s: 'the store list', c: 'src' },
      { id: 'clean_orders', x: 280, y: 60, w: 164, h: 90, t: 'clean_orders', s: 'drops bad rows', c: 'raw' },
      { id: 'store_dim', x: 280, y: 250, w: 164, h: 90, t: 'store_dim', s: 'store to region', c: 'raw' },
      { id: 'daily_revenue', x: 560, y: 155, w: 164, h: 90, t: 'daily_revenue', s: 'revenue by region', c: 'stg' },
      { id: 'revenue_report', x: 800, y: 155, w: 200, h: 90, t: 'revenue_report', s: 'one line of text', c: 'mart' }
    ],
    edges: [
      { id: 'e1', a: 'raw_orders', b: 'clean_orders', d: 'M164 105 H280', n: 1, nb: true },
      { id: 'e2', a: 'raw_stores', b: 'store_dim', d: 'M164 295 H280', n: 2, nb: true },
      { id: 'e3', a: 'clean_orders', b: 'daily_revenue', d: 'M444 105 C502 105 502 185 560 185', n: 3, bx: 502, by: 145 },
      { id: 'e4', a: 'store_dim', b: 'daily_revenue', d: 'M444 295 C502 295 502 215 560 215', n: 4, bx: 502, by: 255 },
      { id: 'e5', a: 'daily_revenue', b: 'revenue_report', d: 'M724 200 H800', n: 5, nb: true }
    ],
    tags: [
      { id: 'tg_check', x: 280, y: 12, t: 'check: no repeated order ids', c: 'raw' },
      { id: 'tg_src', x: 0, y: 12, t: 'sources', c: 'src' },
      { id: 'tg_wh', x: 560, y: 270, t: 'the only asset that writes SQL', c: 'stg' }
    ]
  };

  /* 3. Time in Dagster: a schedule and a sensor both turn into run requests for one partition. */
  S.time = {
    w: 1000, h: 400,
    label: 'How a Dagster partition run starts. A schedule evaluates a cron line at 02:00 and asks for the partition of the day before. A sensor looks in the inbox folder, remembers a cursor, and asks for the partition of each new file. Both produce run requests, and each request starts one run of one partition. A run key stops a second run for the same file.',
    nodes: [
      { id: 'clk', x: 0, y: 40, w: 164, h: 90, t: 'Clock', s: '02:00 every day', c: 'src' },
      { id: 'inb', x: 0, y: 230, w: 164, h: 90, t: 'Inbox', s: 'partner files', c: 'src' },
      { id: 'sch', x: 280, y: 40, w: 164, h: 90, t: 'Schedule', s: 'cron line', c: 'raw' },
      { id: 'sen', x: 280, y: 230, w: 164, h: 90, t: 'Sensor', s: 'cursor, run key', c: 'raw' },
      { id: 'req', x: 560, y: 135, w: 164, h: 90, t: 'Run request', s: 'one partition key', c: 'stg' },
      { id: 'run', x: 836, y: 135, w: 164, h: 90, t: 'Run', s: 'one partition', c: 'mart' }
    ],
    edges: [
      { id: 'e1', a: 'clk', b: 'sch', d: 'M164 85 H280', n: 1, nb: true },
      { id: 'e2', a: 'inb', b: 'sen', d: 'M164 275 H280', n: 2, nb: true },
      { id: 'e3', a: 'sch', b: 'req', d: 'M444 85 C502 85 502 165 560 165', n: 3, bx: 502, by: 125 },
      { id: 'e4', a: 'sen', b: 'req', d: 'M444 275 C502 275 502 195 560 195', n: 4, bx: 502, by: 235 },
      { id: 'e5', a: 'req', b: 'run', d: 'M724 180 H836', n: 5, nb: true }
    ],
    tags: [
      { id: 'tg_tick', x: 280, y: 345, t: 'a tick is one evaluation', c: 'raw' },
      { id: 'tg_cursor', x: 0, y: 345, t: 'the cursor says what was seen', c: 'src' },
      { id: 'tg_key', x: 560, y: 245, t: 'run key: one run for each key', c: 'stg' }
    ]
  };

  /* 4. A check that blocks. Four assets and checks, as the programs of mission 3 run them. */
  S.trust = {
    w: 1000, h: 330,
    label: 'A blocking check in the nightly job. raw_orders feeds clean_orders. The check no_repeated_order_ids reads clean_orders. When the check passes, daily_revenue runs. When it fails, the run stops, and daily_revenue never starts.',
    nodes: [
      { id: 'raw', x: 0, y: 60, w: 200, h: 90, t: 'raw_orders', s: 'the day, as sent', c: 'src' },
      { id: 'cln', x: 267, y: 60, w: 200, h: 90, t: 'clean_orders', s: 'the cleaning step', c: 'raw' },
      { id: 'chk', x: 534, y: 60, w: 200, h: 90, t: 'Check', s: 'no repeated ids', c: 'mon' },
      { id: 'rev', x: 800, y: 60, w: 200, h: 90, t: 'daily_revenue', s: 'adds up the day', c: 'stg' }
    ],
    edges: [
      { id: 'e1', a: 'raw', b: 'cln', d: 'M200 105 H267', n: 1, nb: true },
      { id: 'e2', a: 'cln', b: 'chk', d: 'M467 105 H534', n: 2, nb: true },
      { id: 'e3', a: 'chk', b: 'rev', d: 'M734 105 H800', n: 3, nb: true }
    ],
    tags: [
      { id: 'tg_block', x: 534, y: 12, t: 'blocking: a failure stops the run', c: 'mon' },
      { id: 'tg_warn', x: 300, y: 200, t: 'not blocking: the run goes on', c: 'raw' },
      { id: 'tg_never', x: 692, y: 200, t: 'never starts after a failure', c: 'stg' }
    ]
  };

  /* 5. Prefect states: the names that the recordings wrote. Retrying has no arrow back to Running, because the recorded history has none. */
  S.pfstates = {
    w: 1000, h: 400,
    label: 'The states of a Prefect run. A run is Scheduled, then Pending, then Running. From Running it ends Completed, or Failed when it has no retries. A task with retries writes one Retrying state for each retry, and then ends Completed or Failed. A task with a cache hit ends Cached without running its code.',
    nodes: [
      { id: 'sch', x: 0, y: 40, w: 164, h: 90, t: 'Scheduled', s: 'waits for its time', c: 'src' },
      { id: 'pen', x: 209, y: 40, w: 164, h: 90, t: 'Pending', s: 'picked up', c: 'raw' },
      { id: 'run', x: 418, y: 40, w: 164, h: 90, t: 'Running', s: 'your code runs', c: 'stg' },
      { id: 'cmp', x: 836, y: 40, w: 164, h: 90, t: 'Completed', s: 'returned a value', c: 'mart' },
      { id: 'cac', x: 209, y: 250, w: 164, h: 90, t: 'Cached', s: 'code did not run', c: 'ing' },
      { id: 'fai', x: 418, y: 250, w: 164, h: 90, t: 'Failed', s: 'no retries left', c: 'src' },
      { id: 'ret', x: 836, y: 250, w: 164, h: 90, t: 'Retrying', s: 'one for each retry', c: 'mon' }
    ],
    edges: [
      { id: 'e1', a: 'sch', b: 'pen', d: 'M164 85 H209', n: 1, nb: true },
      { id: 'e2', a: 'pen', b: 'run', d: 'M373 85 H418', n: 2, nb: true },
      { id: 'e3', a: 'run', b: 'cmp', d: 'M582 85 H836', n: 3, bx: 709, by: 85 },
      { id: 'e4', a: 'run', b: 'fai', d: 'M500 130 V250', n: 4, bx: 500, by: 190 },
      { id: 'e5', a: 'run', b: 'ret', d: 'M582 118 L850 250', n: 5, bx: 716, by: 184 },
      { id: 'e6', a: 'ret', b: 'cmp', d: 'M918 250 V130', n: 6, bx: 918, by: 190 },
      { id: 'e7', a: 'ret', b: 'fai', d: 'M836 295 H582', n: 7, bx: 709, by: 295 },
      { id: 'e8', a: 'pen', b: 'cac', d: 'M291 130 V250', n: 8, bx: 291, by: 190 }
    ],
    tags: [
      { id: 'tg_hit', x: 0, y: 360, t: 'a cache hit skips the code', c: 'ing' },
      { id: 'tg_raise', x: 400, y: 360, t: 'a raised error ends here', c: 'src' },
      { id: 'tg_again', x: 720, y: 360, t: 'once for each retry', c: 'mon' }
    ]
  };

  /* 6. Prefect: from a deployment to a run on a worker. */
  S.pfdeploy = {
    w: 1000, h: 380,
    label: 'How a Prefect flow runs on a schedule. A deployment names a flow, its parameters and its schedule, and is stored on the server. The server plans runs and puts them in a work pool. A worker polls the work pool, picks up a run and starts a process for it. The process runs the flow and reports every state to the server.',
    nodes: [
      { id: 'dep', x: 0, y: 40, w: 164, h: 90, t: 'Deployment', s: 'flow and schedule', c: 'src' },
      { id: 'srv', x: 209, y: 40, w: 164, h: 90, t: 'Server', s: 'runs and states', c: 'raw' },
      { id: 'poo', x: 418, y: 40, w: 164, h: 90, t: 'Work pool', s: 'a queue of runs', c: 'stg' },
      { id: 'wrk', x: 627, y: 40, w: 164, h: 90, t: 'Worker', s: 'polls the pool', c: 'ing' },
      { id: 'prc', x: 836, y: 40, w: 164, h: 90, t: 'Flow run', s: 'one process', c: 'mart' }
    ],
    edges: [
      { id: 'e1', a: 'dep', b: 'srv', d: 'M164 85 H209', n: 1, nb: true },
      { id: 'e2', a: 'srv', b: 'poo', d: 'M373 85 H418', n: 2, nb: true },
      { id: 'e3', a: 'wrk', b: 'poo', d: 'M627 85 H582', n: 3, nb: true },
      { id: 'e4', a: 'wrk', b: 'prc', d: 'M791 85 H836', n: 4, nb: true },
      { id: 'e5', a: 'prc', b: 'srv', d: 'M918 130 V230 H291 V130', n: 5, bx: 604, by: 230 }
    ],
    tags: [
      { id: 'tg_plan', x: 209, y: 280, t: 'the server plans the next runs', c: 'raw' },
      { id: 'tg_ready', x: 418, y: 150, t: 'not ready until a worker polls', c: 'stg' },
      { id: 'tg_report', x: 627, y: 280, t: 'every state is reported back', c: 'mart' }
    ]
  };

  /* 7. A move from Airflow: the old job and the new job side by side, the new one writing a shadow table. A method, not a recording. */
  S.move = {
    w: 1000, h: 380,
    label: 'A safe move from Airflow to a new tool. The partner feed is read by the old job and by the new job. The old job writes the real table, orders_clean, which the dashboards read. The new job writes a shadow table, orders_new. A comparison reads both tables and checks the totals for each day. After a week with no difference the dashboards switch to the shadow table, the old job is paused and it is deleted a week later.',
    nodes: [
      { id: 'fed', x: 0, y: 145, w: 164, h: 90, t: 'Partner feed', s: 'read by both jobs', c: 'src' },
      { id: 'old', x: 209, y: 40, w: 164, h: 90, t: 'Old job', s: 'Airflow, 02:00', c: 'raw' },
      { id: 'new', x: 209, y: 250, w: 164, h: 90, t: 'New job', s: 'new tool, 02:00', c: 'stg' },
      { id: 'rea', x: 418, y: 40, w: 164, h: 90, t: 'orders_clean', s: 'the real table', c: 'mart' },
      { id: 'sha', x: 418, y: 250, w: 164, h: 90, t: 'orders_new', s: 'the shadow table', c: 'ing' },
      { id: 'cmp', x: 627, y: 145, w: 164, h: 90, t: 'Comparison', s: 'totals for each day', c: 'mon' },
      { id: 'rdr', x: 836, y: 145, w: 164, h: 90, t: 'Dashboards', s: 'the readers', c: 'src' }
    ],
    edges: [
      { id: 'e1', a: 'fed', b: 'old', d: 'M164 170 C186 170 186 85 209 85', n: 1, bx: 186, by: 128 },
      { id: 'e2', a: 'fed', b: 'new', d: 'M164 210 C186 210 186 295 209 295', n: 1, nb: true },
      { id: 'e3', a: 'old', b: 'rea', d: 'M373 85 H418', n: 2, bx: 395, by: 56 },
      { id: 'e4', a: 'new', b: 'sha', d: 'M373 295 H418', n: 2, nb: true },
      { id: 'e5', a: 'rea', b: 'cmp', d: 'M582 110 C605 110 605 175 627 175', n: 3, bx: 605, by: 143 },
      { id: 'e6', a: 'sha', b: 'cmp', d: 'M582 270 C605 270 605 205 627 205', n: 3, nb: true },
      { id: 'e7', a: 'rea', b: 'rdr', d: 'M582 70 H813 V175 H836', n: 4, nb: true },
      { id: 'e8', a: 'sha', b: 'rdr', d: 'M582 320 H813 V205 H836', n: 4, bx: 700, by: 320 }
    ],
    tags: [
      { id: 'tg_one', x: 209, y: 170, t: 'one writer for each table', c: 'mart' },
      { id: 'tg_day', x: 627, y: 250, t: 'compare each day', c: 'mon' },
      { id: 'tg_switch', x: 836, y: 250, t: 'switch after a week', c: 'src' }
    ]
  };
})();
