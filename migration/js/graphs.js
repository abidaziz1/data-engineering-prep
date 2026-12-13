/* Diagram specs for the data migration course. Plain data: nodes, edges, tags. shared/js/graph.js draws them. */
(function () {
  var LAB = (window.LAB = window.LAB || {});
  var S = (LAB.graphs = {});

  /* 1. The whole course */
  S.map = {
    w: 1000, h: 400,
    label: 'BrewDesk, the old order system of Kaffeehaus Nord, writes an extract: three files and a control file. Mission 1 reads it. Mission 2 loads it into the warehouse with a signed mapping, and a ledger accounts for every source row. Mission 3 reconciles the warehouse against the files with four checks. Mission 4 catches up the changes that BrewDesk wrote after the export, runs the old and the new system side by side, and cuts over. Mission 5 covers restarts and schema drift.',
    nodes: [
      { id: 'brew', x: 0, y: 60, w: 160, h: 90, t: 'BrewDesk', s: 'the old system', c: 'src' },
      { id: 'ext', x: 210, y: 60, w: 170, h: 90, t: 'The extract', s: 'files + control file', c: 'raw' },
      { id: 'load', x: 430, y: 60, w: 170, h: 90, t: 'The load', s: 'signed mapping', c: 'stg' },
      { id: 'wh', x: 650, y: 60, w: 170, h: 90, t: 'Warehouse', s: 'tables + a ledger', c: 'mart' },
      { id: 'cut', x: 860, y: 60, w: 140, h: 90, t: 'Cutover', s: 'a way back', c: 'mon' },
      { id: 'cdc', x: 0, y: 250, w: 160, h: 90, t: 'Change feed', s: 'after the export', c: 'raw' },
      { id: 'cat', x: 210, y: 250, w: 170, h: 90, t: 'Catch-up', s: 'newest event wins', c: 'stg' },
      { id: 'chk', x: 650, y: 250, w: 170, h: 90, t: 'Reconcile', s: 'files vs tables', c: 'ing' }
    ],
    edges: [
      { id: 'e1', a: 'brew', b: 'ext', d: 'M160 105 H210', n: 1, nb: true },
      { id: 'e2', a: 'ext', b: 'load', d: 'M380 105 H430', n: 2, nb: true },
      { id: 'e3', a: 'load', b: 'wh', d: 'M600 105 H650', n: 2, nb: true },
      { id: 'e4', a: 'wh', b: 'chk', d: 'M735 150 V250', n: 3, bx: 770, by: 200 },
      { id: 'e5', a: 'brew', b: 'cdc', d: 'M80 150 V250', n: 4, bx: 110, by: 200 },
      { id: 'e6', a: 'cdc', b: 'cat', d: 'M160 295 H210', n: 4, nb: true },
      { id: 'e7', a: 'cat', b: 'wh', d: 'M380 295 H540 V200 H690 V150', n: 4, bx: 615, by: 200 },
      { id: 'e8', a: 'wh', b: 'cut', d: 'M820 105 H860', n: 4, nb: true }
    ],
    tags: [
      { id: 'tg_defects', x: 0, y: 14, t: '256 planted problems', c: 'src' },
      { id: 'tg_ledger', x: 430, y: 14, t: 'every row accounted for', c: 'stg' },
      { id: 'tg_matrix', x: 650, y: 356, t: 'nine faults, four checks', c: 'ing' },
      { id: 'tg_order', x: 210, y: 356, t: 'events out of order', c: 'raw' },
      { id: 'tg_ops', x: 830, y: 250, t: 'restart, drift', c: 'mon' }
    ]
  };

  /* 1b. The extract and its check */
  S.extract = {
    w: 1000, h: 400,
    label: 'BrewDesk writes a nightly export: three data files and a control file with the row count of each file and a sum for two of them. A check in plain Python compares every file with the control file: the rows, the header and the sum. If one file does not match, the whole extract is rejected and nothing loads. If all files match, the files are landed as plain text.',
    nodes: [
      { id: 'brew', x: 0, y: 140, w: 150, h: 90, t: 'BrewDesk', s: 'nightly export', c: 'src' },
      { id: 'files', x: 200, y: 60, w: 170, h: 90, t: 'Data files', s: 'pipe-delimited', c: 'raw' },
      { id: 'ctl', x: 200, y: 230, w: 170, h: 90, t: 'control.txt', s: 'rows and a sum', c: 'raw' },
      { id: 'chk', x: 430, y: 140, w: 170, h: 90, t: 'Extract check', s: 'plain Python', c: 'ing' },
      { id: 'land', x: 660, y: 60, w: 170, h: 90, t: 'Landing', s: 'as plain text', c: 'stg' },
      { id: 'rej', x: 660, y: 230, w: 170, h: 90, t: 'Rejected', s: 'nothing loads', c: 'mon' }
    ],
    edges: [
      { id: 'e1', a: 'brew', b: 'files', d: 'M150 175 C175 175 175 105 200 105', n: 1, nb: true },
      { id: 'e2', a: 'brew', b: 'ctl', d: 'M150 195 C175 195 175 275 200 275', n: 1, nb: true },
      { id: 'e3', a: 'files', b: 'chk', d: 'M370 105 C400 105 400 175 430 175', n: 2, nb: true },
      { id: 'e4', a: 'ctl', b: 'chk', d: 'M370 275 C400 275 400 195 430 195', n: 2, nb: true },
      { id: 'e5', a: 'chk', b: 'land', d: 'M600 165 C630 165 630 105 660 105', n: 3, nb: true },
      { id: 'e6', a: 'chk', b: 'rej', d: 'M600 205 C630 205 630 275 660 275', n: 4, nb: true }
    ],
    tags: [
      { id: 'tg_enc', x: 200, y: 14, t: 'ISO-8859-1, local time', c: 'raw' },
      { id: 'tg_sum', x: 200, y: 340, t: 'a sum for two files', c: 'raw' },
      { id: 'tg_exit', x: 660, y: 340, t: 'exit code 2', c: 'mon' }
    ]
  };

  /* 2. One load: land, type, judge, write */
  S.load = {
    w: 1000, h: 400,
    label: 'The load in four moves. The extract files are landed as text, with nothing converted. The signed mapping turns each field into a typed value and adds a flag for every column that could not be read. A judging step gives every source row one disposition: loaded, duplicate, filtered or rejected. One transaction per batch writes the loaded rows to the tables and every row to the ledger.',
    nodes: [
      { id: 'files', x: 0, y: 110, w: 150, h: 90, t: 'Extract files', s: 'text, latin-1', c: 'raw' },
      { id: 'land', x: 190, y: 110, w: 150, h: 90, t: 'Landing', s: 'as plain text', c: 'raw' },
      { id: 'typed', x: 380, y: 110, w: 150, h: 90, t: 'Typed', s: 'flags per field', c: 'stg' },
      { id: 'judge', x: 570, y: 110, w: 160, h: 90, t: 'Judged', s: 'one disposition', c: 'stg' },
      { id: 'tables', x: 780, y: 30, w: 180, h: 90, t: 'Tables', s: 'only loaded rows', c: 'mart' },
      { id: 'ledger', x: 780, y: 200, w: 180, h: 90, t: 'Ledger', s: 'every source row', c: 'mon' },
      { id: 'map', x: 355, y: 290, w: 200, h: 80, t: 'mapping.yaml', s: 'the signed spec', c: 'ing' }
    ],
    edges: [
      { id: 'e1', a: 'files', b: 'land', d: 'M150 155 H190', n: 1, nb: true },
      { id: 'e2', a: 'land', b: 'typed', d: 'M340 155 H380', n: 2, nb: true },
      { id: 'e3', a: 'map', b: 'typed', d: 'M455 290 V200', n: 2, bx: 490, by: 245 },
      { id: 'e4', a: 'typed', b: 'judge', d: 'M530 155 H570', n: 3, nb: true },
      { id: 'e5', a: 'judge', b: 'tables', d: 'M730 140 C755 140 755 75 780 75', n: 4, bx: 757, by: 108 },
      { id: 'e6', a: 'judge', b: 'ledger', d: 'M730 170 C755 170 755 245 780 245', n: 4, bx: 757, by: 208 }
    ],
    tags: [
      { id: 'tg_text', x: 0, y: 60, t: 'nothing converted', c: 'raw' },
      { id: 'tg_null', x: 380, y: 60, t: 'NULL = unreadable', c: 'stg' },
      { id: 'tg_four', x: 570, y: 60, t: 'four dispositions', c: 'stg' },
      { id: 'tg_txn', x: 780, y: 315, t: 'one transaction per batch', c: 'mon' }
    ]
  };

  /* 3. Reconciliation: two sides that share no code */
  S.recon = {
    w: 1000, h: 400,
    label: 'Reconciliation reads the same extract twice. The source side is plain Python: it parses the files with csv, Decimal and zoneinfo, and works out which rows the warehouse should hold. The table side is SQL on the warehouse tables. Both produce counts, totals, group counts and one hash for each row. Four checks compare them, and the verdict says what differs, by key.',
    nodes: [
      { id: 'files', x: 0, y: 40, w: 160, h: 90, t: 'Extract files', s: 'the same bytes', c: 'raw' },
      { id: 'src', x: 230, y: 40, w: 210, h: 90, t: 'Source side', s: 'csv, Decimal, zoneinfo', c: 'ing' },
      { id: 'tables', x: 0, y: 250, w: 160, h: 90, t: 'Warehouse', s: 'tables of the load', c: 'mart' },
      { id: 'sql', x: 230, y: 250, w: 210, h: 90, t: 'Table side', s: 'SQL on the tables', c: 'stg' },
      { id: 'cmp', x: 520, y: 145, w: 180, h: 110, t: 'Compare', s: 'four checks', c: 'mon' },
      { id: 'out', x: 760, y: 145, w: 200, h: 110, t: 'Verdict', s: 'what differs, by key', c: 'ing' }
    ],
    edges: [
      { id: 'e1', a: 'files', b: 'src', d: 'M160 85 H230', n: 1, nb: true },
      { id: 'e2', a: 'tables', b: 'sql', d: 'M160 295 H230', n: 2, nb: true },
      { id: 'e3', a: 'src', b: 'cmp', d: 'M440 85 C490 85 480 170 520 170', n: 3, bx: 484, by: 120 },
      { id: 'e4', a: 'sql', b: 'cmp', d: 'M440 295 C490 295 480 230 520 230', n: 3, bx: 484, by: 262 },
      { id: 'e5', a: 'cmp', b: 'out', d: 'M700 200 H760', n: 4, nb: true }
    ],
    tags: [
      { id: 'tg_nocode', x: 230, y: 0, t: 'shares no code with the load', c: 'ing' },
      { id: 'tg_reuse', x: 230, y: 356, t: 'same mapping, same mistake', c: 'mon' }
    ]
  };

  /* 4. Catch-up of the change feed */
  S.cdc = {
    w: 1000, h: 400,
    label: 'The change feed changes.dat has 305 rows for 293 events. A catch-up job runs in rounds. In each round it keeps the newest event of each order by sequence number, drops the events that are not newer than the watermark of that order, and writes the rest with one MERGE: insert, update or delete. Then it moves the watermarks. A second run of the same round changes nothing.',
    nodes: [
      { id: 'feed', x: 0, y: 150, w: 160, h: 90, t: 'changes.dat', s: '305 rows', c: 'raw' },
      { id: 'rounds', x: 210, y: 150, w: 170, h: 90, t: 'Rounds', s: 'three job runs', c: 'stg' },
      { id: 'latest', x: 430, y: 150, w: 170, h: 90, t: 'Newest event', s: 'one for each order', c: 'stg' },
      { id: 'state', x: 430, y: 300, w: 170, h: 80, t: 'Watermarks', s: 'last seq per order', c: 'ing' },
      { id: 'merge', x: 650, y: 150, w: 150, h: 90, t: 'MERGE', s: 'one statement', c: 'stg' },
      { id: 'orders', x: 850, y: 150, w: 150, h: 90, t: 'orders', s: 'target table', c: 'mart' }
    ],
    edges: [
      { id: 'e1', a: 'feed', b: 'rounds', d: 'M160 195 H210', n: 1, nb: true },
      { id: 'e2', a: 'rounds', b: 'latest', d: 'M380 195 H430', n: 2, nb: true },
      { id: 'e3', a: 'state', b: 'latest', d: 'M515 300 V240', n: 3, bx: 550, by: 270 },
      { id: 'e4', a: 'latest', b: 'merge', d: 'M600 195 H650', n: 4, nb: true },
      { id: 'e5', a: 'merge', b: 'orders', d: 'M800 195 H850', n: 4, nb: true },
      { id: 'e6', a: 'merge', b: 'state', d: 'M725 240 C725 300 660 340 600 340', n: 5, bx: 690, by: 306 }
    ],
    tags: [
      { id: 'tg_out', x: 0, y: 100, t: 'late, reversed, twice', c: 'raw' },
      { id: 'tg_idem', x: 650, y: 100, t: 'safe to run again', c: 'stg' }
    ]
  };

  /* 5. The cutover plan */
  S.cutover = {
    w: 1000, h: 400,
    label: 'The cutover plan in seven steps. Take the export. Catch up the changes in rounds. Reconcile. Run the old and the new system side by side and compare every day. Freeze writes in BrewDesk, apply the last events and reconcile again. Switch the readers. Keep the old system for a way back.',
    nodes: [
      { id: 'export', x: 0, y: 140, w: 124, h: 90, t: 'Export', s: 'first full copy', c: 'raw' },
      { id: 'catch', x: 146, y: 140, w: 124, h: 90, t: 'Catch up', s: 'in rounds', c: 'stg' },
      { id: 'rec', x: 292, y: 140, w: 124, h: 90, t: 'Reconcile', s: 'four checks', c: 'ing' },
      { id: 'dual', x: 438, y: 140, w: 124, h: 90, t: 'Dual run', s: 'old and new', c: 'mart' },
      { id: 'freeze', x: 584, y: 140, w: 124, h: 90, t: 'Freeze', s: 'last events', c: 'src' },
      { id: 'switch', x: 730, y: 140, w: 124, h: 90, t: 'Switch', s: 'readers move', c: 'mon' },
      { id: 'back', x: 876, y: 140, w: 124, h: 90, t: 'Way back', s: 'old one kept', c: 'src' }
    ],
    edges: [
      { id: 'e1', a: 'export', b: 'catch', d: 'M124 185 H146', n: 1, nb: true },
      { id: 'e2', a: 'catch', b: 'rec', d: 'M270 185 H292', n: 2, nb: true },
      { id: 'e3', a: 'rec', b: 'dual', d: 'M416 185 H438', n: 3, nb: true },
      { id: 'e4', a: 'dual', b: 'freeze', d: 'M562 185 H584', n: 4, nb: true },
      { id: 'e5', a: 'freeze', b: 'switch', d: 'M708 185 H730', n: 5, nb: true },
      { id: 'e6', a: 'switch', b: 'back', d: 'M854 185 H876', n: 6, nb: true }
    ],
    tags: [
      { id: 'tg_daily', x: 438, y: 90, t: 'compare every day', c: 'mart' },
      { id: 'tg_stop', x: 584, y: 262, t: 'the only downtime', c: 'src' },
      { id: 'tg_keep', x: 780, y: 262, t: 'old data kept', c: 'src' }
    ]
  };

  /* 7. Three gates between a change in the export and the warehouse */
  S.gates = {
    w: 1000, h: 400,
    label: 'BrewDesk changes its export. Three gates stand between the change and the warehouse. Gate 1, the extract check, compares the rows, the header and one sum with the control file and the signed mapping. Gate 2, the load, stops on an error that it cannot ignore. Gate 3 is a limit on the share of rows that one batch may reject. A batch that passes all three lands in the warehouse. A stop at any gate goes to a person, who asks the owner of BrewDesk what changed.',
    nodes: [
      { id: 'brew', x: 0, y: 140, w: 150, h: 90, t: 'BrewDesk', s: 'a new export', c: 'src' },
      { id: 'd1', x: 190, y: 140, w: 160, h: 90, t: 'Gate 1', s: 'extract check', c: 'ing' },
      { id: 'd2', x: 390, y: 140, w: 160, h: 90, t: 'Gate 2', s: 'the load itself', c: 'stg' },
      { id: 'd3', x: 590, y: 140, w: 160, h: 90, t: 'Gate 3', s: 'limit on rejects', c: 'mon' },
      { id: 'wh', x: 790, y: 140, w: 160, h: 90, t: 'Warehouse', s: 'a clean batch', c: 'mart' },
      { id: 'stop', x: 390, y: 300, w: 160, h: 80, t: 'Stop and ask', s: 'a person decides', c: 'qual' }
    ],
    edges: [
      { id: 'e1', a: 'brew', b: 'd1', d: 'M150 185 H190', n: 1, nb: true },
      { id: 'e2', a: 'd1', b: 'd2', d: 'M350 185 H390', n: 2, nb: true },
      { id: 'e3', a: 'd2', b: 'd3', d: 'M550 185 H590', n: 3, nb: true },
      { id: 'e4', a: 'd3', b: 'wh', d: 'M750 185 H790', n: 4, nb: true },
      { id: 'e5', a: 'd1', b: 'stop', d: 'M270 230 C270 340 330 340 390 340', n: 5, nb: true },
      { id: 'e6', a: 'd2', b: 'stop', d: 'M470 230 V300', n: 5, nb: true },
      { id: 'e7', a: 'd3', b: 'stop', d: 'M670 230 C670 340 610 340 550 340', n: 5, nb: true }
    ],
    tags: [
      { id: 'tg_map', x: 190, y: 90, t: 'the signed mapping', c: 'ing' },
      { id: 'tg_lim', x: 590, y: 90, t: 'for example 5% of a batch', c: 'mon' }
    ]
  };
})();
