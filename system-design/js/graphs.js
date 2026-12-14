/* Diagram specs for the system design course. Plain data: nodes, edges, tags. shared/js/graph.js draws them. */
(function () {
  var LAB = (window.LAB = window.LAB || {});
  var S = (LAB.graphs = {});
  var G = LAB.get;
  /* Numbers on a diagram come from the recording, so the picture cannot drift from the screens. */
  var LAD = G.counts('ladder');
  var YEAR3_M = Math.round(LAD.events_today * LAD.scales[1][2] / 1e6) + 'M events a day';
  var PEAKX = G.one(G.row('traffic.today', 'minute').times_average);

  /* 1. The whole course: the Brewline pipeline. Five columns, 164 wide, 45 apart. */
  S.map = {
    w: 1000, h: 400,
    label: 'The Brewline data pipeline. The app sends events to a collector and a queue. A stream job turns the queue into live numbers for dashboards. The queue also writes every event to a lake of Parquet files. The orders database sends its changes through a change feed to the same lake. A batch job reads the lake and builds the warehouse, and the warehouse feeds the dashboards too.',
    nodes: [
      { id: 'app', x: 0, y: 40, w: 164, h: 90, t: 'Brewline app', s: 'phones', c: 'src' },
      { id: 'col', x: 209, y: 40, w: 164, h: 90, t: 'Collector', s: 'one API', c: 'raw' },
      { id: 'que', x: 418, y: 40, w: 164, h: 90, t: 'Queue', s: 'a log, kept 7 days', c: 'stg' },
      { id: 'str', x: 627, y: 40, w: 164, h: 90, t: 'Stream job', s: 'windows, dedupe', c: 'ing' },
      { id: 'das', x: 836, y: 40, w: 164, h: 90, t: 'Dashboards', s: 'and alerts', c: 'mon' },
      { id: 'ord', x: 0, y: 230, w: 164, h: 90, t: 'Orders DB', s: 'the app backend', c: 'src' },
      { id: 'cdc', x: 209, y: 230, w: 164, h: 90, t: 'Change feed', s: 'every row change', c: 'raw' },
      { id: 'lak', x: 418, y: 230, w: 164, h: 90, t: 'Lake', s: 'Parquet by day', c: 'stg' },
      { id: 'bat', x: 627, y: 230, w: 164, h: 90, t: 'Batch job', s: 'rerunnable', c: 'ing' },
      { id: 'whs', x: 836, y: 230, w: 164, h: 90, t: 'Warehouse', s: 'tables for BI', c: 'mart' }
    ],
    edges: [
      { id: 'e1', a: 'app', b: 'col', d: 'M164 85 H209', n: 1, nb: true },
      { id: 'e2', a: 'col', b: 'que', d: 'M373 85 H418', n: 2, nb: true },
      { id: 'e3', a: 'que', b: 'str', d: 'M582 85 H627', n: 3, nb: true },
      { id: 'e4', a: 'str', b: 'das', d: 'M791 85 H836', n: 3, nb: true },
      { id: 'e5', a: 'ord', b: 'cdc', d: 'M164 275 H209', n: 4, nb: true },
      { id: 'e6', a: 'cdc', b: 'lak', d: 'M373 275 H418', n: 4, nb: true },
      { id: 'e7', a: 'que', b: 'lak', d: 'M500 130 V230', n: 5, bx: 530, by: 180 },
      { id: 'e8', a: 'lak', b: 'bat', d: 'M582 275 H627', n: 6, nb: true },
      { id: 'e9', a: 'bat', b: 'whs', d: 'M791 275 H836', n: 6, nb: true },
      { id: 'e10', a: 'whs', b: 'das', d: 'M918 230 V130', n: 7, bx: 948, by: 180 }
    ],
    tags: [
      { id: 'tg_size', x: 0, y: 0, t: 'size it first', c: 'src' },
      { id: 'tg_split', x: 418, y: 0, t: 'batch or stream', c: 'stg' },
      { id: 'tg_late', x: 627, y: 0, t: 'late events', c: 'ing' },
      { id: 'tg_once', x: 209, y: 345, t: 'once, not twice', c: 'raw' },
      { id: 'tg_layout', x: 418, y: 345, t: 'layout fits the questions', c: 'stg' },
      { id: 'tg_ops', x: 800, y: 345, t: 'run, secure, pay', c: 'mon' }
    ]
  };

  /* 2. Delivery: producer, broker, consumer, sink */
  S.delivery = {
    w: 1000, h: 380,
    label: 'A producer sends an order to a broker, which stores it in a log at an offset. A consumer reads the order, writes it to a sink and then commits its offset back to the broker. A crash between the write and the commit makes the consumer read the order again after a restart. A lost acknowledgement makes the producer send the same order twice.',
    nodes: [
      { id: 'pro', x: 0, y: 130, w: 160, h: 90, t: 'Producer', s: 'the app backend', c: 'src' },
      { id: 'bro', x: 250, y: 130, w: 210, h: 90, t: 'Broker', s: 'a log with offsets', c: 'stg' },
      { id: 'con', x: 560, y: 130, w: 220, h: 90, t: 'Consumer', s: 'reads, writes, commits', c: 'ing' },
      { id: 'snk', x: 860, y: 130, w: 140, h: 90, t: 'Sink', s: 'a table', c: 'mart' },
      { id: 'off', x: 240, y: 290, w: 220, h: 80, t: 'Committed offset', s: 'where to restart', c: 'raw' }
    ],
    edges: [
      { id: 'e1', a: 'pro', b: 'bro', d: 'M160 175 H250', n: 1, nb: true },
      { id: 'e2', a: 'bro', b: 'con', d: 'M460 175 H560', n: 2, nb: true },
      { id: 'e3', a: 'con', b: 'snk', d: 'M780 175 H860', n: 3, nb: true },
      { id: 'e4', a: 'con', b: 'off', d: 'M670 220 V330 H460', n: 4, bx: 670, by: 290 },
      { id: 'e5', a: 'bro', b: 'pro', d: 'M250 205 H160', n: 5, nb: true }
    ],
    tags: [
      { id: 'tg_dup', x: 0, y: 70, t: 'retries after a lost ack', c: 'src' },
      { id: 'tg_crash', x: 560, y: 70, t: 'a crash can come here', c: 'ing' },
      { id: 'tg_lost', x: 860, y: 70, t: 'or here', c: 'mart' }
    ]
  };

  /* 3. Layout: folders, files, row groups. Five columns, 164 wide, 45 apart. */
  S.layout = {
    w: 1000, h: 400,
    label: 'A table in the lake is a tree. The folders are partitions, such as one folder for each day. Each folder holds files. Each file holds row groups of about ten thousand rows or more, and each row group keeps the smallest and largest value of every column in the footer. A query skips folders by their names, skips files by their list, and skips row groups by the footer.',
    nodes: [
      { id: 'qry', x: 0, y: 150, w: 164, h: 90, t: 'A query', s: 'one user, one hour', c: 'src' },
      { id: 'fol', x: 209, y: 150, w: 164, h: 90, t: 'Folders', s: 'day=2026-03-15', c: 'raw' },
      { id: 'fil', x: 418, y: 150, w: 164, h: 90, t: 'Files', s: 'data_0.parquet', c: 'stg' },
      { id: 'grp', x: 627, y: 150, w: 164, h: 90, t: 'Row groups', s: '10,000 rows each', c: 'ing' },
      { id: 'ftr', x: 836, y: 150, w: 164, h: 90, t: 'Footer', s: 'min and max', c: 'mart' }
    ],
    edges: [
      { id: 'e1', a: 'qry', b: 'fol', d: 'M164 195 H209', n: 1, nb: true },
      { id: 'e2', a: 'fol', b: 'fil', d: 'M373 195 H418', n: 2, nb: true },
      { id: 'e3', a: 'fil', b: 'grp', d: 'M582 195 H627', n: 3, nb: true },
      { id: 'e4', a: 'grp', b: 'ftr', d: 'M791 195 H836', n: 4, nb: true }
    ],
    tags: [
      { id: 'tg_names', x: 209, y: 100, t: 'skipped by name', c: 'raw' },
      { id: 'tg_list', x: 418, y: 100, t: 'skipped by file list', c: 'stg' },
      { id: 'tg_stats', x: 627, y: 100, t: 'skipped by min and max', c: 'ing' },
      { id: 'tg_small', x: 209, y: 290, t: 'too many files: slow listing', c: 'mon' },
      { id: 'tg_big', x: 575, y: 290, t: 'unsorted: min and max span everything', c: 'mon' }
    ]
  };

  /* 4. Case 1: clickstream analytics. Five columns: app, queue, stream or lake, live store or batch, warehouse. */
  S.case1 = {
    w: 1000, h: 400,
    label: 'Clickstream analytics for the Brewline app. The app sends events into a queue that is keyed by session id. A stream job counts events in five minute windows and writes them to a live store for a dashboard. A second consumer writes every event to a lake of Parquet files by hour. A daily batch job builds the warehouse tables from the lake, and a nightly check compares the batch totals with the stream totals.',
    nodes: [
      { id: 'app', x: 0, y: 150, w: 170, h: 90, t: 'App', s: YEAR3_M, c: 'src' },
      { id: 'que', x: 220, y: 150, w: 150, h: 90, t: 'Queue', s: 'key: session id', c: 'stg' },
      { id: 'str', x: 430, y: 40, w: 170, h: 90, t: 'Stream job', s: '5 minute windows', c: 'ing' },
      { id: 'lak', x: 430, y: 260, w: 170, h: 90, t: 'Lake', s: 'Parquet by hour', c: 'stg' },
      { id: 'liv', x: 650, y: 40, w: 150, h: 90, t: 'Live store', s: 'last 24 hours', c: 'mart' },
      { id: 'bat', x: 650, y: 260, w: 150, h: 90, t: 'Daily batch', s: 'rerunnable', c: 'ing' },
      { id: 'whs', x: 850, y: 260, w: 150, h: 90, t: 'Warehouse', s: 'marts for BI', c: 'mart' }
    ],
    edges: [
      { id: 'e1', a: 'app', b: 'que', d: 'M170 195 H220', n: 1, nb: true },
      { id: 'e2', a: 'que', b: 'str', d: 'M370 175 C400 175 400 85 430 85', n: 2, nb: true },
      { id: 'e3', a: 'que', b: 'lak', d: 'M370 215 C400 215 400 305 430 305', n: 3, nb: true },
      { id: 'e4', a: 'str', b: 'liv', d: 'M600 85 H650', n: 2, nb: true },
      { id: 'e5', a: 'lak', b: 'bat', d: 'M600 305 H650', n: 4, nb: true },
      { id: 'e6', a: 'bat', b: 'whs', d: 'M800 305 H850', n: 4, nb: true }
    ],
    tags: [
      { id: 'tg_peak', x: 0, y: 100, t: 'peak: ' + PEAKX + ' times the average', c: 'src' },
      { id: 'tg_late', x: 430, y: 0, t: 'watermark: wait for late events', c: 'ing' },
      { id: 'tg_files', x: 430, y: 360, t: 'compact small files', c: 'stg' },
      { id: 'tg_chk', x: 650, y: 360, t: 'batch total = stream total?', c: 'mon' }
    ]
  };

  /* 5. Case 2: orders from the database to the warehouse */
  S.case2 = {
    w: 1000, h: 400,
    label: 'Orders from the app database to the warehouse. A change feed reads every insert, update and delete of the orders table and puts it on a queue with the order id as the key. A merge job applies the changes to a warehouse table by order id, so a repeat changes nothing. A nightly check compares counts and totals between the database and the warehouse.',
    nodes: [
      { id: 'ord', x: 0, y: 150, w: 170, h: 90, t: 'Orders DB', s: 'the source of truth', c: 'src' },
      { id: 'cdc', x: 210, y: 150, w: 150, h: 90, t: 'Change feed', s: 'reads the log', c: 'raw' },
      { id: 'que', x: 400, y: 150, w: 150, h: 90, t: 'Queue', s: 'key: order id', c: 'stg' },
      { id: 'mrg', x: 590, y: 150, w: 170, h: 90, t: 'Merge job', s: 'upsert by order id', c: 'ing' },
      { id: 'whs', x: 800, y: 150, w: 200, h: 90, t: 'Warehouse table', s: 'one row per order', c: 'mart' },
      { id: 'chk', x: 800, y: 300, w: 200, h: 80, t: 'Nightly check', s: 'counts and totals', c: 'mon' },
      { id: 'dlq', x: 400, y: 300, w: 150, h: 80, t: 'Dead letters', s: 'rows that fail', c: 'mon' }
    ],
    edges: [
      { id: 'e1', a: 'ord', b: 'cdc', d: 'M170 195 H210', n: 1, nb: true },
      { id: 'e2', a: 'cdc', b: 'que', d: 'M360 195 H400', n: 2, nb: true },
      { id: 'e3', a: 'que', b: 'mrg', d: 'M550 195 H590', n: 3, nb: true },
      { id: 'e4', a: 'mrg', b: 'whs', d: 'M760 195 H800', n: 4, nb: true },
      { id: 'e5', a: 'mrg', b: 'dlq', d: 'M675 240 V270 H475 V300', n: 5, bx: 575, by: 270 },
      { id: 'e6', a: 'whs', b: 'chk', d: 'M900 240 V300', n: 6, bx: 930, by: 270 },
      { id: 'e7', a: 'ord', b: 'chk', d: 'M85 240 V392 H900 V380', n: 6, bx: 300, by: 392 }
    ],
    tags: [
      { id: 'tg_order', x: 400, y: 100, t: 'same key, same order', c: 'stg' },
      { id: 'tg_idem', x: 640, y: 100, t: 'a repeat changes nothing', c: 'ing' },
      { id: 'tg_del', x: 770, y: 56, t: 'deletes need a plan', c: 'mart' },
      { id: 'tg_fill', x: 0, y: 100, t: 'first load: a snapshot', c: 'src' }
    ]
  };

  /* 6. Case 3: store dashboard and alerts */
  S.case3 = {
    w: 1000, h: 400,
    label: 'A live dashboard and alerts for each store. Order events from the app and the tills reach a queue. A stream job counts orders per store in five minute windows and writes the counts to a serving store that answers a lookup by store in a few milliseconds. The store tablet reads the dashboard from it. An alert rule compares each store with its usual level and pages when it drops.',
    nodes: [
      { id: 'src', x: 0, y: 150, w: 150, h: 90, t: 'Orders', s: 'app and tills', c: 'src' },
      { id: 'que', x: 192, y: 150, w: 150, h: 90, t: 'Queue', s: 'key: store id', c: 'stg' },
      { id: 'str', x: 384, y: 150, w: 185, h: 90, t: 'Stream job', s: 'per store, 5 minutes', c: 'ing' },
      { id: 'srv', x: 611, y: 150, w: 155, h: 90, t: 'Serving store', s: 'lookup by store', c: 'mart' },
      { id: 'tab', x: 810, y: 40, w: 190, h: 90, t: 'Store tablet', s: 'refresh every 30 s', c: 'mon' },
      { id: 'alr', x: 810, y: 260, w: 190, h: 90, t: 'Alert rule', s: 'versus the usual level', c: 'mon' },
      { id: 'lak', x: 384, y: 300, w: 185, h: 80, t: 'Lake', s: 'for the history', c: 'stg' }
    ],
    edges: [
      { id: 'e1', a: 'src', b: 'que', d: 'M150 195 H192', n: 1, nb: true },
      { id: 'e2', a: 'que', b: 'str', d: 'M342 195 H384', n: 2, nb: true },
      { id: 'e3', a: 'str', b: 'srv', d: 'M569 195 H611', n: 3, nb: true },
      { id: 'e4', a: 'srv', b: 'tab', d: 'M766 175 C790 175 790 85 810 85', n: 4, nb: true },
      { id: 'e5', a: 'srv', b: 'alr', d: 'M766 215 C790 215 790 305 810 305', n: 5, nb: true },
      { id: 'e6', a: 'que', b: 'lak', d: 'M267 240 V340 H384', n: 6, bx: 267, by: 300 }
    ],
    tags: [
      { id: 'tg_fresh', x: 384, y: 100, t: 'fresh in under a minute', c: 'ing' },
      { id: 'tg_hot', x: 192, y: 100, t: 'one busy store: a hot key', c: 'stg' },
      { id: 'tg_quiet', x: 770, y: 360, t: 'quiet is not broken', c: 'mon' }
    ]
  };

  /* 7. Case 4: features for a model */
  S.case4 = {
    w: 1000, h: 400,
    label: 'Features for a model that suggests a drink. App events reach a stream job that keeps recent counts for each user in an online store, which the model reads in a few milliseconds. The same events land in the lake, and a batch job builds the same features for training, joined to what was known at each moment. Both paths use one definition of each feature.',
    nodes: [
      { id: 'evt', x: 0, y: 150, w: 130, h: 90, t: 'App events', s: 'one stream', c: 'src' },
      { id: 'str', x: 180, y: 40, w: 160, h: 90, t: 'Stream job', s: 'last 30 minutes', c: 'ing' },
      { id: 'onl', x: 395, y: 40, w: 160, h: 90, t: 'Online store', s: 'by user id, in ms', c: 'mart' },
      { id: 'mod', x: 610, y: 150, w: 150, h: 90, t: 'Model', s: 'suggest a drink', c: 'mon' },
      { id: 'lak', x: 180, y: 260, w: 160, h: 90, t: 'Lake', s: 'every event', c: 'stg' },
      { id: 'bat', x: 395, y: 260, w: 185, h: 90, t: 'Batch features', s: 'as of each moment', c: 'ing' },
      { id: 'off', x: 610, y: 300, w: 150, h: 80, t: 'Training set', s: 'point in time', c: 'mart' },
      { id: 'def', x: 820, y: 150, w: 180, h: 90, t: 'One definition', s: 'of every feature', c: 'raw' }
    ],
    edges: [
      { id: 'e1', a: 'evt', b: 'str', d: 'M130 175 C155 175 155 85 180 85', n: 1, nb: true },
      { id: 'e2', a: 'str', b: 'onl', d: 'M340 85 H395', n: 2, nb: true },
      { id: 'e3', a: 'onl', b: 'mod', d: 'M555 85 C585 85 585 175 610 175', n: 3, nb: true },
      { id: 'e4', a: 'evt', b: 'lak', d: 'M130 215 C155 215 155 305 180 305', n: 4, nb: true },
      { id: 'e5', a: 'lak', b: 'bat', d: 'M340 305 H395', n: 5, nb: true },
      { id: 'e6', a: 'bat', b: 'off', d: 'M580 305 C595 305 595 340 610 340', n: 5, nb: true },
      { id: 'e7', a: 'def', b: 'mod', d: 'M820 195 H760', n: 6, nb: true }
    ],
    tags: [
      { id: 'tg_skew', x: 180, y: 0, t: 'training serving skew', c: 'ing' },
      { id: 'tg_leak', x: 610, y: 262, t: 'no peeking at the future', c: 'ing' },
      { id: 'tg_lat', x: 395, y: 0, t: 'a few milliseconds', c: 'mart' }
    ]
  };

  /* 8. Running it: checks, alerts, cost */
  S.run = {
    w: 1000, h: 400,
    label: 'What watches the pipeline. Each stage reports how fresh its newest data is, how many rows it moved and how many it rejected. A check compares the volume with the usual level for that hour. A failure sends an alert with a link to a runbook, and bad rows go to a dead letter table. A cost report shows bytes stored and bytes scanned for each table.',
    nodes: [
      { id: 'pip', x: 0, y: 150, w: 150, h: 90, t: 'The pipeline', s: 'every stage', c: 'ing' },
      { id: 'met', x: 235, y: 40, w: 230, h: 90, t: 'Metrics', s: 'freshness, volume, rejects', c: 'raw' },
      { id: 'chk', x: 235, y: 260, w: 230, h: 90, t: 'Checks', s: 'usual level for the hour', c: 'stg' },
      { id: 'alr', x: 550, y: 40, w: 170, h: 90, t: 'Alert', s: 'with a runbook link', c: 'mon' },
      { id: 'dlq', x: 550, y: 260, w: 170, h: 90, t: 'Dead letters', s: 'bad rows, kept', c: 'mon' },
      { id: 'run', x: 810, y: 40, w: 190, h: 90, t: 'On call', s: 'one page, one owner', c: 'src' },
      { id: 'cst', x: 810, y: 260, w: 190, h: 90, t: 'Cost report', s: 'stored and scanned', c: 'mart' }
    ],
    edges: [
      { id: 'e1', a: 'pip', b: 'met', d: 'M150 175 C195 175 195 85 235 85', n: 1, nb: true },
      { id: 'e2', a: 'pip', b: 'chk', d: 'M150 215 C195 215 195 305 235 305', n: 2, nb: true },
      { id: 'e3', a: 'met', b: 'alr', d: 'M465 85 H550', n: 3, nb: true },
      { id: 'e4', a: 'chk', b: 'dlq', d: 'M465 305 H550', n: 4, nb: true },
      { id: 'e5', a: 'alr', b: 'run', d: 'M720 85 H810', n: 5, nb: true },
      { id: 'e6', a: 'met', b: 'cst', d: 'M350 130 V195 H905 V260', n: 6, nb: true }
    ],
    tags: [
      { id: 'tg_sec', x: 0, y: 100, t: 'who can read what', c: 'src' },
      { id: 'tg_slo', x: 235, y: 0, t: 'an agreed freshness target', c: 'raw' },
      { id: 'tg_cost', x: 760, y: 360, t: 'the bill has a cause', c: 'mart' }
    ]
  };
})();
