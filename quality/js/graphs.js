/* Diagram specs for the data quality course. Plain data: nodes, edges, tags. shared/js/graph.js draws them. */
(function () {
  var LAB = (window.LAB = window.LAB || {});
  var S = (LAB.graphs = {});

  /* 1. The whole course */
  S.map = {
    w: 1000, h: 400,
    label: 'The order feed of Brewline arrives as raw_orders, with 2,018 rows. Mission 1 profiles it and finds 283 defects of 13 kinds. Mission 2 puts a gate behind it: nine rules split the rows into 1,926 published rows and 92 quarantined rows. Mission 3 adds a contract between the team that owns the feed and the teams that read it. Mission 4 adds lineage, which says which column feeds which. Mission 5 adds privacy: who may see which value.',
    nodes: [
      { id: 'src', x: 0, y: 100, w: 170, h: 90, t: 'Sources', s: 'orders, payments', c: 'src' },
      { id: 'raw', x: 220, y: 100, w: 170, h: 90, t: 'raw_orders', s: '2,018 rows', c: 'raw' },
      { id: 'gate', x: 450, y: 85, w: 180, h: 120, t: 'The gate', s: 'nine rules', c: 'stg' },
      { id: 'pub', x: 700, y: 40, w: 140, h: 80, t: 'Published', s: '1,926 rows', c: 'mart' },
      { id: 'qua', x: 700, y: 200, w: 140, h: 80, t: 'Quarantine', s: '92 rows', c: 'mon' },
      { id: 'prv', x: 880, y: 40, w: 120, h: 80, t: 'Privacy', s: 'who sees it', c: 'ing' },
      { id: 'ctr', x: 0, y: 300, w: 170, h: 80, t: 'Contract', s: 'a promise of shape', c: 'ing' },
      { id: 'lin', x: 450, y: 300, w: 180, h: 80, t: 'Lineage', s: 'who reads what', c: 'ing' }
    ],
    edges: [
      { id: 'e1', a: 'src', b: 'raw', d: 'M170 145 H220', n: 1, nb: true },
      { id: 'e2', a: 'raw', b: 'gate', d: 'M390 145 H450', n: 2, nb: true },
      { id: 'e3', a: 'gate', b: 'pub', d: 'M630 125 C665 125 665 80 700 80', n: 2, nb: true },
      { id: 'e4', a: 'gate', b: 'qua', d: 'M630 165 C665 165 665 240 700 240', n: 2, nb: true },
      { id: 'e5', a: 'ctr', b: 'src', d: 'M85 300 V190', n: 3, bx: 115, by: 245 },
      { id: 'e6', a: 'lin', b: 'gate', d: 'M540 300 V205', n: 4, bx: 570, by: 252 },
      { id: 'e7', a: 'pub', b: 'prv', d: 'M840 80 H880', n: 5, nb: true }
    ],
    tags: [
      { id: 'tg_defects', x: 0, y: 30, t: '283 defects, 13 kinds', c: 'src' },
      { id: 'tg_split', x: 700, y: 300, t: '92 quarantined', c: 'mon' },
      { id: 'tg_contract', x: 190, y: 230, t: 'a version number', c: 'ing' },
      { id: 'tg_cols', x: 700, y: 350, t: '30 column edges', c: 'stg' },
      { id: 'tg_k', x: 760, y: 150, t: 'tokens, k, erasure', c: 'ing' }
    ]
  };

  /* 2. Six questions about one row */
  S.dims = {
    w: 1000, h: 400,
    label: 'One row of raw_orders and six questions that you ask of it. Completeness: is the value there. Uniqueness: is the row there once. Validity: is the value one that is allowed. Accuracy: is it the true value, which only a second source can tell. Consistency: do two places agree. Timeliness: is it fresh enough.',
    nodes: [
      { id: 'row', x: 390, y: 150, w: 220, h: 100, t: 'raw_orders', s: 'one row, 10 columns', c: 'raw' },
      { id: 'comp', x: 0, y: 10, w: 230, h: 80, t: 'Completeness', s: 'is the value there?', c: 'src' },
      { id: 'uniq', x: 0, y: 160, w: 230, h: 80, t: 'Uniqueness', s: 'is the row there once?', c: 'stg' },
      { id: 'valid', x: 0, y: 310, w: 230, h: 80, t: 'Validity', s: 'is the value allowed?', c: 'ing' },
      { id: 'accu', x: 770, y: 10, w: 230, h: 80, t: 'Accuracy', s: 'is it the true value?', c: 'mart' },
      { id: 'cons', x: 770, y: 160, w: 230, h: 80, t: 'Consistency', s: 'do two places agree?', c: 'mon' },
      { id: 'time', x: 770, y: 310, w: 230, h: 80, t: 'Timeliness', s: 'is it fresh enough?', c: 'raw' }
    ],
    edges: [
      { id: 'e1', a: 'row', b: 'comp', d: 'M390 170 C310 170 310 50 230 50', n: 1, bx: 310, by: 110 },
      { id: 'e2', a: 'row', b: 'uniq', d: 'M390 200 H230', n: 2, nb: true },
      { id: 'e3', a: 'row', b: 'valid', d: 'M390 230 C310 230 310 350 230 350', n: 3, bx: 310, by: 290 },
      { id: 'e4', a: 'row', b: 'accu', d: 'M610 170 C690 170 690 50 770 50', n: 4, bx: 690, by: 110 },
      { id: 'e5', a: 'row', b: 'cons', d: 'M610 200 H770', n: 5, nb: true },
      { id: 'e6', a: 'row', b: 'time', d: 'M610 230 C690 230 690 350 770 350', n: 6, bx: 690, by: 290 }
    ],
    tags: [
      { id: 'tg_c', x: 0, y: 98, t: '36 rows with a hole', c: 'src' },
      { id: 'tg_u', x: 0, y: 248, t: '40 repeated orders', c: 'stg' },
      { id: 'tg_v', x: 270, y: 340, t: '12 amounts below 1', c: 'ing' },
      { id: 'tg_a', x: 770, y: 98, t: '97 amounts differ', c: 'mart' },
      { id: 'tg_s', x: 770, y: 248, t: '25 orphan stores', c: 'mon' },
      { id: 'tg_t', x: 540, y: 340, t: 'payments 29 h old', c: 'raw' }
    ]
  };

  /* 3. The gate */
  S.gate = {
    w: 1000, h: 400,
    label: 'The gate sits between raw_orders and the tables that people read. Staging repairs what can be repaired, such as the case and the spaces of a status, and ranks the rows of an order. Nine rules then run: five of them are errors and four are warnings. A row that fails an error rule goes to the quarantine table with its reasons. A row that fails a warning stays and is flagged. A circuit breaker stops the whole publish when the quarantined share is above the limit.',
    nodes: [
      { id: 'raw', x: 0, y: 135, w: 140, h: 90, t: 'raw_orders', s: '2,018 rows', c: 'raw' },
      { id: 'stg', x: 200, y: 135, w: 150, h: 90, t: 'Staging', s: 'repair, rank', c: 'stg' },
      { id: 'rul', x: 410, y: 120, w: 170, h: 120, t: 'Nine rules', s: 'error or warn', c: 'ing' },
      { id: 'brk', x: 640, y: 40, w: 170, h: 90, t: 'Breaker', s: 'stop above 5%', c: 'mon' },
      { id: 'pub', x: 860, y: 40, w: 140, h: 90, t: 'Published', s: '1,926 rows', c: 'mart' },
      { id: 'qua', x: 640, y: 255, w: 170, h: 90, t: 'Quarantine', s: '92 rows + reasons', c: 'src' }
    ],
    edges: [
      { id: 'e1', a: 'raw', b: 'stg', d: 'M140 180 H200', n: 1, nb: true },
      { id: 'e2', a: 'stg', b: 'rul', d: 'M350 180 H410', n: 2, nb: true },
      { id: 'e3', a: 'rul', b: 'brk', d: 'M580 160 C610 160 610 85 640 85', n: 3, nb: true },
      { id: 'e4', a: 'rul', b: 'qua', d: 'M580 205 C610 205 610 300 640 300', n: 3, nb: true },
      { id: 'e5', a: 'brk', b: 'pub', d: 'M810 85 H860', n: 4, nb: true }
    ],
    tags: [
      { id: 'tg_repair', x: 190, y: 90, t: '48 repaired', c: 'stg' },
      { id: 'tg_warn', x: 400, y: 70, t: 'warn: flag it', c: 'ing' },
      { id: 'tg_error', x: 400, y: 270, t: 'error: quarantine', c: 'src' },
      { id: 'tg_stop', x: 640, y: 160, t: 'above 5%: publish nothing', c: 'mon' },
      { id: 'tg_sum', x: 100, y: 290, t: 'in = out + quarantined', c: 'raw' }
    ]
  };

  /* 4. Three monitors */
  S.watch = {
    w: 1000, h: 400,
    label: 'A feed passes three monitors that look at it as a whole and not row by row. Freshness compares the age of the feed with its agreed limit. Volume compares the number of orders of a day with the days before it, as a z-score. Drift compares the shape of the amounts with the baseline, as a population stability index. Each monitor sends its result to the owner of the feed.',
    nodes: [
      { id: 'feed', x: 0, y: 140, w: 160, h: 110, t: 'The feed', s: 'orders, payments', c: 'raw' },
      { id: 'fr', x: 300, y: 10, w: 230, h: 100, t: 'Freshness', s: 'age against the SLA', c: 'ing' },
      { id: 'vo', x: 300, y: 150, w: 230, h: 100, t: 'Volume', s: 'orders a day, z-score', c: 'stg' },
      { id: 'dr', x: 300, y: 290, w: 230, h: 100, t: 'Drift', s: 'PSI of the amounts', c: 'src' },
      { id: 'al', x: 760, y: 140, w: 220, h: 110, t: 'The owner', s: 'is paged', c: 'mon' }
    ],
    edges: [
      { id: 'e1', a: 'feed', b: 'fr', d: 'M160 165 C230 165 230 60 300 60', n: 1, bx: 230, by: 112 },
      { id: 'e2', a: 'fr', b: 'al', d: 'M530 60 C645 60 645 175 760 175', n: 1, bx: 645, by: 117 },
      { id: 'e3', a: 'feed', b: 'vo', d: 'M160 195 H300', n: 2, nb: true },
      { id: 'e4', a: 'vo', b: 'al', d: 'M530 200 H760', n: 2, nb: true },
      { id: 'e5', a: 'feed', b: 'dr', d: 'M160 225 C230 225 230 340 300 340', n: 3, bx: 230, by: 285 },
      { id: 'e6', a: 'dr', b: 'al', d: 'M530 340 C645 340 645 225 760 225', n: 3, bx: 645, by: 282 }
    ],
    tags: [
      { id: 'tg_fresh', x: 545, y: 8, t: 'payments: 29.0 h, late', c: 'ing' },
      { id: 'tg_vol', x: 545, y: 160, t: 'z = -49.4', c: 'stg' },
      { id: 'tg_drift', x: 560, y: 362, t: 'web: PSI 7.375', c: 'src' },
      { id: 'tg_owner', x: 760, y: 270, t: 'a named owner', c: 'mon' }
    ]
  };

  /* 5. A contract and a change */
  S.contract = {
    w: 1000, h: 400,
    label: 'The team that owns the orders feed writes a contract: the fields, their types and units, the primary key, the rules and the consumers, with a version number. A pull request that changes the contract is compared with the version that is live. The check says whether each change is safe, a warning or breaking, names the consumers that a breaking change would hit, and fails the build when the version number does not match the kind of change.',
    nodes: [
      { id: 'own', x: 0, y: 150, w: 170, h: 100, t: 'Orders team', s: 'owns the feed', c: 'src' },
      { id: 'con', x: 230, y: 150, w: 190, h: 100, t: 'orders.contract', s: 'version 1.2.0', c: 'stg' },
      { id: 'ci', x: 480, y: 150, w: 170, h: 100, t: 'The check', s: 'diff, then verdict', c: 'raw' },
      { id: 'fin', x: 730, y: 40, w: 170, h: 90, t: 'Finance', s: 'revenue dashboard', c: 'mart' },
      { id: 'mkt', x: 730, y: 270, w: 170, h: 90, t: 'Marketing', s: 'weekly email', c: 'mart' }
    ],
    edges: [
      { id: 'e1', a: 'own', b: 'con', d: 'M170 200 H230', n: 1, nb: true },
      { id: 'e2', a: 'con', b: 'ci', d: 'M420 200 H480', n: 2, nb: true },
      { id: 'e3', a: 'ci', b: 'fin', d: 'M650 175 C690 175 690 85 730 85', n: 3, nb: true },
      { id: 'e4', a: 'ci', b: 'mkt', d: 'M650 225 C690 225 690 315 730 315', n: 3, nb: true }
    ],
    tags: [
      { id: 'tg_fields', x: 200, y: 90, t: '10 fields, 4 rules', c: 'stg' },
      { id: 'tg_pr', x: 440, y: 290, t: 'a pull request: 1.3.0', c: 'raw' },
      { id: 'tg_break', x: 440, y: 90, t: 'breaking: needs 2.0.0', c: 'mon' }
    ]
  };

  /* 6. Lineage of the models */
  S.lineage = {
    w: 1000, h: 400,
    label: 'Six models of Brewline and the tables that they read. raw_orders feeds stg_orders and raw_payments feeds stg_payments. fct_orders reads both staging tables, and customer_ltv reads stg_orders. daily_sales reads fct_orders, and store_scorecard reads daily_sales and the stores table. Column lineage says which column of one table comes from which column of another.',
    nodes: [
      { id: 'ro', x: 0, y: 20, w: 200, h: 80, t: 'raw_orders', s: 'the feed', c: 'raw' },
      { id: 'rp', x: 0, y: 160, w: 200, h: 80, t: 'raw_payments', s: 'the payment system', c: 'raw' },
      { id: 'st', x: 0, y: 300, w: 200, h: 80, t: 'stores', s: '12 rows', c: 'raw' },
      { id: 'so', x: 260, y: 20, w: 200, h: 80, t: 'stg_orders', s: 'clean, ranked', c: 'stg' },
      { id: 'sp', x: 260, y: 160, w: 200, h: 80, t: 'stg_payments', s: 'one row per order', c: 'stg' },
      { id: 'lt', x: 520, y: 20, w: 200, h: 80, t: 'customer_ltv', s: '188 customers', c: 'ing' },
      { id: 'fo', x: 520, y: 160, w: 200, h: 80, t: 'fct_orders', s: '1,978 orders', c: 'ing' },
      { id: 'ds', x: 780, y: 160, w: 200, h: 80, t: 'daily_sales', s: '206 rows', c: 'mart' },
      { id: 'sc', x: 780, y: 300, w: 200, h: 80, t: 'store_scorecard', s: '12 rows', c: 'mart' }
    ],
    edges: [
      { id: 'e1', a: 'ro', b: 'so', d: 'M200 60 H260', n: 1, nb: true },
      { id: 'e2', a: 'rp', b: 'sp', d: 'M200 200 H260', n: 1, nb: true },
      { id: 'e3', a: 'so', b: 'fo', d: 'M460 80 C490 80 490 185 520 185', n: 2, nb: true },
      { id: 'e4', a: 'sp', b: 'fo', d: 'M460 205 C490 205 490 205 520 205', n: 2, nb: true },
      { id: 'e5', a: 'so', b: 'lt', d: 'M460 60 H520', n: 2, nb: true },
      { id: 'e6', a: 'fo', b: 'ds', d: 'M720 200 H780', n: 3, nb: true },
      { id: 'e7', a: 'ds', b: 'sc', d: 'M880 240 V300', n: 4, bx: 910, by: 270 },
      { id: 'e8', a: 'st', b: 'sc', d: 'M200 340 H780', n: 4, bx: 490, by: 340 }
    ],
    tags: [
      { id: 'tg_edges', x: 260, y: 270, t: '30 column edges', c: 'stg' },
      { id: 'tg_five', x: 520, y: 270, t: 'table level: 5 tables', c: 'mon' },
      { id: 'tg_seven', x: 520, y: 110, t: 'column level: 7 columns', c: 'ing' }
    ]
  };

  /* 7. Personal data in a pipeline */
  S.privacy = {
    w: 1000, h: 420,
    label: 'Source tables hold personal data: an email, a phone number, a postcode and free text. Three treatments sit between them and the analysts. A keyed token replaces the email and still joins. A masking view shows a part of the value to people who may only see a part. A grouping of the postcode and the year of birth keeps every group at 8 people or more. An erasure request goes back through every copy: the source, the models that were built from it and the free text.',
    nodes: [
      { id: 'src', x: 0, y: 150, w: 180, h: 110, t: 'Source tables', s: 'email, phone, notes', c: 'src' },
      { id: 'tok', x: 270, y: 20, w: 190, h: 90, t: 'Tokens', s: 'keyed hash of email', c: 'stg' },
      { id: 'msk', x: 270, y: 165, w: 190, h: 90, t: 'Masking views', s: 'c***@mail.example', c: 'ing' },
      { id: 'kan', x: 270, y: 300, w: 190, h: 90, t: 'k-anonymity', s: 'groups of 8 or more', c: 'raw' },
      { id: 'ana', x: 570, y: 150, w: 190, h: 110, t: 'Analytics', s: 'no raw identity', c: 'mart' },
      { id: 'ers', x: 810, y: 150, w: 190, h: 110, t: 'Erasure', s: 'delete in every copy', c: 'mon' }
    ],
    edges: [
      { id: 'e1', a: 'src', b: 'tok', d: 'M180 185 C225 185 225 65 270 65', n: 1, bx: 225, by: 125 },
      { id: 'e2', a: 'tok', b: 'ana', d: 'M460 65 C515 65 515 185 570 185', n: 1, bx: 515, by: 125 },
      { id: 'e3', a: 'src', b: 'msk', d: 'M180 205 H270', n: 2, nb: true },
      { id: 'e4', a: 'msk', b: 'ana', d: 'M460 210 H570', n: 2, nb: true },
      { id: 'e5', a: 'src', b: 'kan', d: 'M180 225 C225 225 225 345 270 345', n: 3, bx: 225, by: 285 },
      { id: 'e6', a: 'kan', b: 'ana', d: 'M460 345 C515 345 515 235 570 235', n: 3, bx: 515, by: 295 },
      { id: 'e7', a: 'ers', b: 'ana', d: 'M810 205 H760', n: 4, nb: true },
      { id: 'e8', a: 'ers', b: 'src', d: 'M905 260 V405 H90 V260', n: 4, bx: 500, by: 405 }
    ],
    tags: [
      { id: 'tg_scan', x: 0, y: 60, t: 'scan: name, value', c: 'src' },
      { id: 'tg_token', x: 580, y: 30, t: 'keyed: 0 of 200 found', c: 'stg' },
      { id: 'tg_group', x: 580, y: 300, t: '174 of 200 stay', c: 'raw' },
      { id: 'tg_gone', x: 800, y: 50, t: 'nothing found', c: 'mon' }
    ]
  };
})();
