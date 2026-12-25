/* Diagram specs for the data modeling course. Plain data: nodes, edges, tags. shared/js/graph.js draws them. */
(function () {
  var LAB = (window.LAB = window.LAB || {});
  var S = (LAB.graphs = {});

  /* 1. From source tables to a star */
  S.model = {
    w: 1000, h: 400,
    label: 'A model starts from source tables. You choose the grain, which says what one row of the fact table means. The fact table keeps the measures, such as the amount of a line, and it holds a key for each dimension. The dimensions keep the descriptions: the date, the store, the product and the customer. A report joins the fact to the dimensions it needs.',
    nodes: [
      { id: 'src', x: 0, y: 150, w: 170, h: 90, t: 'Source', s: 'orders and lines', c: 'src' },
      { id: 'fct', x: 250, y: 135, w: 210, h: 120, t: 'fact_sales', s: 'one row per order line', c: 'stg' },
      { id: 'dd', x: 560, y: 10, w: 200, h: 70, t: 'dim_date', s: 'day, month, weekday', c: 'ing' },
      { id: 'ds', x: 560, y: 105, w: 200, h: 70, t: 'dim_store', s: 'city, region', c: 'ing' },
      { id: 'dp', x: 560, y: 200, w: 200, h: 70, t: 'dim_product', s: 'name, category', c: 'ing' },
      { id: 'dc', x: 560, y: 295, w: 200, h: 70, t: 'dim_customer', s: 'name, tier', c: 'ing' },
      { id: 'rep', x: 830, y: 150, w: 160, h: 90, t: 'Report', s: 'one question', c: 'mart' }
    ],
    edges: [
      { id: 'e1', a: 'src', b: 'fct', d: 'M170 195 H250', n: 1, nb: true },
      { id: 'e2', a: 'fct', b: 'dd', d: 'M460 165 C510 165 510 45 560 45', n: 2, bx: 510, by: 105 },
      { id: 'e3', a: 'fct', b: 'ds', d: 'M460 182 C510 182 510 140 560 140', n: 2, nb: true },
      { id: 'e4', a: 'fct', b: 'dp', d: 'M460 208 C510 208 510 235 560 235', n: 2, nb: true },
      { id: 'e5', a: 'fct', b: 'dc', d: 'M460 225 C510 225 510 330 560 330', n: 2, bx: 510, by: 285 },
      { id: 'e6', a: 'dp', b: 'rep', d: 'M760 235 C795 235 795 200 830 200', n: 3, nb: true }
    ],
    tags: [
      { id: 'tg_grain', x: 230, y: 40, t: 'the grain: one sentence', c: 'stg' },
      { id: 'tg_keys', x: 540, y: 372, t: 'a key for each dimension', c: 'ing' },
      { id: 'tg_add', x: 20, y: 300, t: 'add up the measures', c: 'src' }
    ]
  };

  /* 2. A fan-out */
  S.fan = {
    w: 1000, h: 400,
    label: 'The orders table has one row for each order, and the order lines table has one or more rows for each order. A join of the two gives one row for each line, so an order total that is added up after the join is counted once for every line of its order. The fix is to add up at the grain of the order first, or to add up the line amounts.',
    nodes: [
      { id: 'ord', x: 0, y: 70, w: 210, h: 100, t: 'orders', s: 'one row per order', c: 'src' },
      { id: 'lin', x: 0, y: 250, w: 210, h: 100, t: 'order_lines', s: 'one or more per order', c: 'ing' },
      { id: 'jn', x: 290, y: 160, w: 200, h: 110, t: 'JOIN', s: 'one row per line', c: 'stg' },
      { id: 'sm', x: 570, y: 160, w: 210, h: 110, t: 'SUM(order_total)', s: 'once per line', c: 'raw' },
      { id: 'res', x: 850, y: 160, w: 140, h: 110, t: 'Result', s: 'too high', c: 'mon' }
    ],
    edges: [
      { id: 'e1', a: 'ord', b: 'jn', d: 'M210 120 C250 120 250 200 290 200', n: 1, bx: 250, by: 155 },
      { id: 'e2', a: 'lin', b: 'jn', d: 'M210 300 C250 300 250 235 290 235', n: 2, bx: 250, by: 275 },
      { id: 'e3', a: 'jn', b: 'sm', d: 'M490 215 H570', n: 3, nb: true },
      { id: 'e4', a: 'sm', b: 'res', d: 'M780 215 H850', n: 4, nb: true }
    ],
    tags: [
      { id: 'tg_fan', x: 290, y: 60, t: 'a join repeats the parent row', c: 'stg' },
      { id: 'tg_fix', x: 560, y: 320, t: 'add up before you join', c: 'ing' }
    ]
  };

  /* 3. The history of a customer */
  S.scd = {
    w: 1000, h: 400,
    label: 'The tier log lists every change of a customer with its date. A type 2 dimension keeps one row for each version, with the day it became valid and the day it stopped. The fact table keeps the key of the version that was valid on the day of the order, so a report by tier shows the tier at the time of the sale. A record that arrives late changes what was valid, and the facts that were already loaded must be corrected.',
    nodes: [
      { id: 'log', x: 0, y: 150, w: 190, h: 90, t: 'Tier log', s: 'every change, dated', c: 'src' },
      { id: 'dim', x: 260, y: 150, w: 220, h: 90, t: 'dim_customer', s: 'one row per version', c: 'stg' },
      { id: 'fct', x: 550, y: 150, w: 190, h: 90, t: 'fact_sales', s: 'key of the version', c: 'ing' },
      { id: 'rep', x: 810, y: 150, w: 180, h: 90, t: 'By tier', s: 'tier at that time', c: 'mart' },
      { id: 'late', x: 260, y: 300, w: 260, h: 80, t: 'Late record', s: 'an older change arrives', c: 'mon' }
    ],
    edges: [
      { id: 'e1', a: 'log', b: 'dim', d: 'M190 195 H260', n: 1, nb: true },
      { id: 'e2', a: 'dim', b: 'fct', d: 'M480 195 H550', n: 2, nb: true },
      { id: 'e3', a: 'fct', b: 'rep', d: 'M740 195 H810', n: 3, nb: true },
      { id: 'e4', a: 'late', b: 'dim', d: 'M370 300 C370 270 370 260 370 240', n: 4, bx: 400, by: 270 }
    ],
    tags: [
      { id: 'tg_valid', x: 240, y: 70, t: 'valid from, valid to (not included)', c: 'stg' },
      { id: 'tg_key', x: 540, y: 300, t: 'a key from the business key and the date', c: 'ing' }
    ]
  };

  /* 4. Three ways to keep time */
  S.time = {
    w: 1000, h: 400,
    label: 'Events come from the source: a sale, a move of stock, a shipment. A transaction fact keeps one row for each event. A periodic snapshot keeps one row for each thing and each day, so it can show a balance. An accumulating snapshot keeps one row for each order and updates that row as the order passes each step.',
    nodes: [
      { id: 'evt', x: 0, y: 150, w: 180, h: 90, t: 'Events', s: 'sales, stock moves', c: 'src' },
      { id: 'txn', x: 270, y: 20, w: 290, h: 80, t: 'Transaction fact', s: 'one row per event', c: 'stg' },
      { id: 'per', x: 270, y: 155, w: 290, h: 80, t: 'Periodic snapshot', s: 'one row per day', c: 'ing' },
      { id: 'acc', x: 270, y: 290, w: 290, h: 80, t: 'Accumulating snapshot', s: 'one row per order, updated', c: 'raw' },
      { id: 'use', x: 670, y: 150, w: 250, h: 90, t: 'Questions', s: 'what, how much, how long', c: 'mart' }
    ],
    edges: [
      { id: 'e1', a: 'evt', b: 'txn', d: 'M180 175 C225 175 225 60 270 60', n: 1, bx: 225, by: 110 },
      { id: 'e2', a: 'evt', b: 'per', d: 'M180 195 H270', n: 2, nb: true },
      { id: 'e3', a: 'evt', b: 'acc', d: 'M180 215 C225 215 225 330 270 330', n: 3, bx: 225, by: 280 },
      { id: 'e4', a: 'per', b: 'use', d: 'M560 195 H670', n: 4, nb: true }
    ],
    tags: [
      { id: 'tg_sum', x: 600, y: 60, t: 'events add up', c: 'stg' },
      { id: 'tg_bal', x: 600, y: 270, t: 'a balance does not add up over days', c: 'raw' },
      { id: 'tg_late', x: 700, y: 340, t: 'late data: reload the day', c: 'mon' }
    ]
  };

  /* 5. A Data Vault */
  S.vault = {
    w: 1000, h: 400,
    label: 'A Data Vault splits a table in three kinds of table. A hub holds a business key once. A link holds a relationship between hubs. A satellite holds the descriptions of a hub or a link, with a load time, and a change is a new row. Nothing is updated. To answer a question you join the hubs, the links and the satellites.',
    nodes: [
      { id: 'ho', x: 0, y: 40, w: 210, h: 90, t: 'hub_order', s: 'the order key, once', c: 'src' },
      { id: 'lk', x: 330, y: 40, w: 330, h: 90, t: 'link_order_customer', s: 'which order, which customer', c: 'stg' },
      { id: 'hc', x: 770, y: 40, w: 230, h: 90, t: 'hub_customer', s: 'the customer key, once', c: 'src' },
      { id: 'so', x: 0, y: 250, w: 210, h: 90, t: 'sat_order', s: 'amount, store, date', c: 'ing' },
      { id: 'sc', x: 770, y: 250, w: 230, h: 90, t: 'sat_customer_tier', s: 'a new row for a new tier', c: 'ing' }
    ],
    edges: [
      { id: 'e1', a: 'ho', b: 'lk', d: 'M210 85 H330', n: 1, nb: true },
      { id: 'e2', a: 'lk', b: 'hc', d: 'M660 85 H770', n: 1, nb: true },
      { id: 'e3', a: 'ho', b: 'so', d: 'M105 130 V250', n: 2, bx: 135, by: 190 },
      { id: 'e4', a: 'hc', b: 'sc', d: 'M850 130 V250', n: 2, bx: 820, by: 190 },
      { id: 'e5', a: 'hc', b: 'sc', d: 'M930 130 V250', n: 3, bx: 960, by: 190 }
    ],
    tags: [
      { id: 'tg_nu', x: 330, y: 220, t: 'nothing is updated', c: 'ing' },
      { id: 'tg_jn', x: 330, y: 300, t: 'more tables, more joins', c: 'mon' }
    ]
  };

  /* 6. Tests of a model */
  S.tests = {
    w: 1000, h: 400,
    label: 'A load builds the fact and the dimensions. Tests are queries that return the bad rows, so no rows means a pass: the grain is unique, the keys are not empty, every key points to a dimension row, and the totals match the source. A failed test stops the publish, and people see the last good version.',
    nodes: [
      { id: 'ld', x: 0, y: 150, w: 170, h: 90, t: 'Load', s: 'build the model', c: 'src' },
      { id: 'ts', x: 240, y: 135, w: 280, h: 120, t: 'Tests', s: 'queries that return bad rows', c: 'stg' },
      { id: 'sr', x: 240, y: 300, w: 280, h: 80, t: 'Source totals', s: 'rows and sums', c: 'raw' },
      { id: 'pb', x: 620, y: 70, w: 210, h: 90, t: 'Publish', s: 'zero bad rows', c: 'mart' },
      { id: 'st', x: 620, y: 220, w: 260, h: 90, t: 'Stop and alert', s: 'the last good model stays', c: 'mon' }
    ],
    edges: [
      { id: 'e1', a: 'ld', b: 'ts', d: 'M170 195 H240', n: 1, nb: true },
      { id: 'e2', a: 'sr', b: 'ts', d: 'M380 300 V255', n: 2, bx: 410, by: 280 },
      { id: 'e3', a: 'ts', b: 'pb', d: 'M520 170 C570 170 570 115 620 115', n: 3, nb: true },
      { id: 'e4', a: 'ts', b: 'st', d: 'M520 220 C570 220 570 265 620 265', n: 4, nb: true }
    ],
    tags: [
      { id: 'tg_zero', x: 620, y: 20, t: 'no rows is a pass', c: 'mart' },
      { id: 'tg_stop', x: 620, y: 330, t: 'a failure blocks the publish', c: 'mon' }
    ]
  };
})();
