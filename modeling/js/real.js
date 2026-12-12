window.LAB = window.LAB || {};
LAB.real = {
 "counts": {
  "challenge": {
   "again_added": 0,
   "again_versions": 267,
   "apply_current": 200,
   "apply_from": 264,
   "apply_to": 267,
   "batch_rows": 5,
   "build_current": 200,
   "build_versions": 264,
   "customers": 200,
   "rebuild_current": 1,
   "rebuild_versions": 3,
   "two_current": 2
  },
  "fanout": {
   "chasm_refunds": 787050,
   "chasm_sales": 7050450,
   "factor": 3.0,
   "join_rows": 5000,
   "join_total": 20093450,
   "multi_promo": 205,
   "orders": 2000,
   "pre_refunds": 291940,
   "pre_sales": 6697450,
   "promo_orders_total": 3538190,
   "promo_sum": 4285040,
   "promo_weighted_sum": 3538190,
   "tiny_lines": 6,
   "tiny_orders": 3,
   "tiny_right": {
    "Austin": 700,
    "Boston": 2400
   },
   "tiny_total": 3100,
   "tiny_wrong": {
    "Austin": 1400,
    "Boston": 5400
   },
   "too_much": 13396000,
   "true_refunds": 291940,
   "true_total": 6697450
  },
  "grain": {
   "avg_of_avgs": 3259,
   "avg_order": 3349,
   "customer_month": 570,
   "customers": 190,
   "customers_every_month": 190,
   "customers_summed": 570,
   "lines": 5000,
   "lines_repeat_order": 1500,
   "months": 3,
   "order_repeats": 0,
   "orders": 2000,
   "pair_repeats": 0,
   "store_day": 144,
   "sum_lines": 6697450,
   "sum_orders": 6697450,
   "sum_stores": 6697450
  },
  "scd": {
   "asof_same": true,
   "between_orders_bronze": 1657,
   "between_total": 6787200,
   "c17": [
    [
     "bronze",
     "2025-12-31",
     "2026-04-01",
     false
    ],
    [
     "silver",
     "2026-04-01",
     "9999-12-31",
     true
    ]
   ],
   "c17_after": 2,
   "c17_before": 1,
   "customers": 200,
   "gross_total": 6697450,
   "late_fixed": 0,
   "late_stale": 62,
   "log_rows": 264,
   "nodates_total": 8981920,
   "orders_total": 2000,
   "stable_changed": 0,
   "type1_rows": 200,
   "type1_total": 6697450,
   "type2_current": 200,
   "type2_rows": 264,
   "type2_total": 6697450,
   "type3_gold": "tier gold, previous tier silver",
   "type3_rows": 200,
   "type3_silver": "tier silver, previous tier gold",
   "unstable_changed": 262,
   "unstable_total": 264
  },
  "snapshots": {
   "avg": 80,
   "balances": [
    70,
    68,
    65
   ],
   "changed_in_place": 62,
   "day_after": 71730,
   "day_diff": 20100,
   "day_first": 51630,
   "day_late_orders": 11,
   "dup_keys": 0,
   "events": 2488,
   "feb1_local": 89750,
   "feb1_utc": 83490,
   "hours_avg": 121,
   "insert_dups": 62,
   "insert_rows": 595,
   "last": 90,
   "load1": [
    331,
    331,
    287,
    223
   ],
   "load2": [
    533,
    533,
    466,
    411
   ],
   "new_rows": 202,
   "periodic_rows": 270,
   "sum_30": 2396,
   "three_stores_last": 269,
   "tz_diff": 210,
   "tz_total": 2000,
   "web_orders": 667
  },
  "star": {
   "dim_customer": 201,
   "dim_date": 100,
   "dim_product": 12,
   "dim_store": 12,
   "discount_fact": 95891,
   "discount_source": 95891,
   "fact_columns": [
    "order_id",
    "line_no",
    "date_key",
    "store_key",
    "product_key",
    "customer_key",
    "quantity",
    "gross_cents",
    "discount_cents",
    "net_cents"
   ],
   "fact_rows": 5000,
   "grain_repeats": 0,
   "guest_orders": 100,
   "net_cents": 6601559,
   "same_answer": true
  },
  "styles": {
   "fact_cols": 10,
   "hub_customer": 200,
   "hub_order": 2000,
   "link": 1900,
   "name_dim": 1,
   "name_obt": 30,
   "obt_cols": 18,
   "obt_rows": 5000,
   "region_text_dim": 12,
   "region_text_obt": 5000,
   "rename_dim": 4,
   "rename_obt": 998,
   "same_answer": true,
   "sat_after": 265,
   "sat_before": 264,
   "sat_order": 2000,
   "sat_tier": 264,
   "sat_untouched": true,
   "star_joins": 1,
   "star_tables": 2,
   "vault_joins": 3,
   "vault_tables": 4
  },
  "tests": {
   "double_cents": 346840,
   "double_rows": 250,
   "inner": 5029450,
   "left": 6697450,
   "lost_rows": 20,
   "no_pk_found": 1,
   "no_pk_rows": 2,
   "pk_message": "Constraint Error: Duplicate key \"order_id: 1, line_no: 1\" violates primary key constraint.",
   "source": 6697450,
   "tests": 12
  }
 },
 "files": {
  "brewlib.py": "\"\"\"Shared by the programs of the modeling course: the made-up Brewline source system, built in DuckDB from fixed rules (no random numbers),\nand the named statements of a .sql file. Each program starts from a fresh in-memory database, so no program depends on another one.\"\"\"\nimport pathlib\nimport re\n\nimport duckdb\n\nHERE = pathlib.Path(__file__).resolve().parent\n\n\ndef statements(name):\n    \"\"\"The statements of a .sql file, by name: a line '-- name: x' starts the statement called x.\"\"\"\n    text = (HERE / name).read_text()\n    out = {}\n    for m in re.finditer(r'^-- name: (\\S+)\\n(.*?)(?=^-- name: |\\Z)', text, re.S | re.M):\n        out[m.group(1)] = m.group(2).strip()\n    return out\n\n\ndef connect(*also):\n    \"\"\"A fresh database with the source tables, and the statements of any other .sql file run in order.\"\"\"\n    con = duckdb.connect(':memory:')\n    for sql in statements('source.sql').values():\n        con.execute(sql)\n    for name in also:\n        for sql in statements(name).values():\n            con.execute(sql)\n    return con\n\n\ndef show(con, sql, n=None):\n    \"\"\"Rows of a query as a list of tuples.\"\"\"\n    rows = con.execute(sql).fetchall()\n    return rows if n is None else rows[:n]\n\n\ndef money(cents):\n    return '{:,.2f}'.format(cents / 100)\n",
  "challenge.py": "\"\"\"The coding round of the modeling course. Build a type 2 customer dimension from the log of tier changes, then apply a batch of new changes to it.\nA dimension version is valid from `valid_from` up to, but not including, `valid_to`. The current version ends on 9999-12-31.\nThe checker looks at the table, not at the SQL: it builds the right answer in plain Python and compares, so any correct solution passes.\"\"\"\nimport datetime\n\nimport brewlib\n\nEND = datetime.date(9999, 12, 31)\n\n# ---- the solution: build once, then apply each batch ----------------------------------------------------------------\nBUILD = \"\"\"\nCREATE OR REPLACE TABLE dim_customer_scd AS\nSELECT customer_id, tier, changed_on AS valid_from,\n       coalesce(lead(changed_on) OVER w, DATE '9999-12-31') AS valid_to,\n       lead(changed_on) OVER w IS NULL AS is_current\nFROM (SELECT DISTINCT customer_id, tier, changed_on FROM customer_tier_log)\nWINDOW w AS (PARTITION BY customer_id ORDER BY changed_on)\n\"\"\"\n\nAPPLY = [\n    \"\"\"\nCREATE OR REPLACE TEMP TABLE changes AS\nSELECT DISTINCT i.customer_id, i.tier, i.changed_on\nFROM incoming i\nJOIN dim_customer_scd d ON d.customer_id = i.customer_id AND d.is_current\nWHERE i.tier <> d.tier AND i.changed_on > d.valid_from\n\"\"\",\n    \"\"\"\nUPDATE dim_customer_scd SET valid_to = c.changed_on, is_current = false\nFROM changes c\nWHERE dim_customer_scd.customer_id = c.customer_id AND dim_customer_scd.is_current\n\"\"\",\n    \"\"\"\nINSERT INTO dim_customer_scd\nSELECT customer_id, tier, changed_on, DATE '9999-12-31', true FROM changes\n\"\"\",\n]\n# ---- end of the solution ---------------------------------------------------------------------------------------------\n\n# The follow-up: two changes of one customer in one batch, or a change that arrives late. Rebuild the customers of the batch from the log.\nREBUILD = [\n    \"\"\"\nINSERT INTO customer_tier_log\nSELECT DISTINCT i.customer_id, i.tier, i.changed_on FROM incoming i\nWHERE NOT EXISTS (SELECT 1 FROM customer_tier_log l WHERE l.customer_id = i.customer_id AND l.changed_on = i.changed_on AND l.tier = i.tier)\n\"\"\",\n    \"\"\"\nDELETE FROM dim_customer_scd WHERE customer_id IN (SELECT customer_id FROM incoming)\n\"\"\",\n    \"\"\"\nINSERT INTO dim_customer_scd\nSELECT customer_id, tier, changed_on, coalesce(lead(changed_on) OVER w, DATE '9999-12-31'), lead(changed_on) OVER w IS NULL\nFROM (SELECT customer_id, tier, changed_on, lag(tier) OVER (PARTITION BY customer_id ORDER BY changed_on) AS previous_tier\n      FROM customer_tier_log WHERE customer_id IN (SELECT customer_id FROM incoming))\nWHERE previous_tier IS NULL OR previous_tier <> tier\nWINDOW w AS (PARTITION BY customer_id ORDER BY changed_on)\n\"\"\",\n]\n\nBATCH = \"\"\"\nCREATE OR REPLACE TABLE incoming AS SELECT * FROM (VALUES\n  (11, 'silver', DATE '2026-04-01'),\n  (11, 'silver', DATE '2026-04-01'),\n  (20, 'gold',   DATE '2026-04-02'),\n  (31, 'silver', DATE '2026-04-03'),\n  (40, 'silver', DATE '2026-04-04')) t(customer_id, tier, changed_on)\n\"\"\"\nTWO = \"\"\"\nCREATE OR REPLACE TABLE incoming AS SELECT * FROM (VALUES\n  (51, 'silver', DATE '2026-04-05'),\n  (51, 'gold',   DATE '2026-04-09')) t(customer_id, tier, changed_on)\n\"\"\"\n\n\ndef expected(log):\n    \"\"\"The right answer, worked out in plain Python from the log: sort by day, drop repeats of a day, drop a row that keeps the tier, close each version where the next one starts.\"\"\"\n    by = {}\n    for cid, tier, day in sorted(set(log), key=lambda r: (r[0], r[2])):\n        by.setdefault(cid, []).append((tier, day))\n    out = set()\n    for cid, rows in by.items():\n        kept = [r for i, r in enumerate(rows) if i == 0 or r[0] != rows[i - 1][0]]\n        for i, (tier, day) in enumerate(kept):\n            nxt = kept[i + 1][1] if i + 1 < len(kept) else END\n            out.add((cid, tier, day, nxt, i + 1 == len(kept)))\n    return out\n\n\ndef check(con, log):\n    \"\"\"The problems of the dimension, as a list of sentences. An empty list is a pass.\"\"\"\n    rows = con.execute('SELECT customer_id, tier, valid_from, valid_to, is_current FROM dim_customer_scd').fetchall()\n    got = set(rows)\n    want = expected(log)\n    problems = []\n    if len(rows) != len(got):\n        problems.append('repeated rows: %d' % (len(rows) - len(got)))\n    cur = {}\n    for r in rows:\n        if r[4]:\n            cur[r[0]] = cur.get(r[0], 0) + 1\n    many = [c for c, n in cur.items() if n != 1]\n    if many or set(cur) != {r[0] for r in rows}:\n        problems.append('customers without exactly one current version: %d' % len(set(many) | ({r[0] for r in rows} - set(cur))))\n    if got - want or want - got:\n        problems.append('versions wrong or missing: %d (%d extra, %d absent)' % (len(got ^ want), len(got - want), len(want - got)))\n    return problems\n\n\ndef run(con, statements):\n    out = []\n    for s in statements:\n        out.append(con.execute(s).fetchall())\n    return out\n\n\ndef counts(con):\n    return con.execute('SELECT count(*), count(*) FILTER (WHERE is_current) FROM dim_customer_scd').fetchone()\n\n\ndef say(label, problems):\n    print('%s: %s' % (label, 'pass' if not problems else 'fail (%s)' % '; '.join(problems)))\n\n\ndef main():\n    con = brewlib.connect()\n    log = lambda: [(r[0], r[1], r[2]) for r in con.execute('SELECT customer_id, tier, changed_on FROM customer_tier_log').fetchall()]\n\n    con.execute(BUILD)\n    n, c = counts(con)\n    print('build: %d versions, %d of them current, for %d customers' % (n, c, con.execute('SELECT count(DISTINCT customer_id) FROM dim_customer_scd').fetchone()[0]))\n    say('check after the build', check(con, log()))\n\n    con.execute(BATCH)\n    print('batch: %d rows, 1 of them an exact repeat and 1 of them keeps the tier' % con.execute('SELECT count(*) FROM incoming').fetchone()[0])\n    before = counts(con)[0]\n    run(con, APPLY)\n    n, c = counts(con)\n    print('apply: the dimension goes from %d to %d versions, %d current' % (before, n, c))\n    say('check after the batch', check(con, log() + [tuple(r) for r in con.execute('SELECT * FROM incoming').fetchall()]))\n    run(con, APPLY)\n    n2, c2 = counts(con)\n    print('apply the same batch again: %d versions, %d current, %d rows added' % (n2, c2, n2 - n))\n    say('check after the second run', check(con, log() + [tuple(r) for r in con.execute('SELECT * FROM incoming').fetchall()]))\n\n    # the follow-up: two changes of one customer in one batch\n    two = [(51, 'silver', datetime.date(2026, 4, 5)), (51, 'gold', datetime.date(2026, 4, 9))]\n    con2 = brewlib.connect()\n    con2.execute(BUILD)\n    con2.execute(TWO)\n    run(con2, APPLY)\n    cur = con2.execute('SELECT count(*) FROM dim_customer_scd WHERE customer_id = 51 AND is_current').fetchone()[0]\n    print('two changes of customer 51 in one batch, close and insert: customer 51 has %d current versions' % cur)\n    # which of the two dates closes the old version is not defined by the statement, so only what does not depend on that is printed\n    say('check after close and insert on two changes', check(con2, [(r[0], r[1], r[2]) for r in con2.execute('SELECT * FROM customer_tier_log').fetchall()] + two)[:1])\n    con3 = brewlib.connect()\n    con3.execute(BUILD)\n    con3.execute(TWO)\n    run(con3, REBUILD)\n    print('the same batch, rebuilding the customer from the log: customer 51 has %d versions, %d current' % tuple(con3.execute('SELECT count(*), count(*) FILTER (WHERE is_current) FROM dim_customer_scd WHERE customer_id = 51').fetchone()))\n    say('check after the rebuild', check(con3, [(r[0], r[1], r[2]) for r in con3.execute('SELECT * FROM customer_tier_log').fetchall()]))\n    run(con3, REBUILD)\n    say('check after the rebuild runs twice', check(con3, [(r[0], r[1], r[2]) for r in con3.execute('SELECT * FROM customer_tier_log').fetchall()]))\n\n    # does the checker refuse wrong solutions? Four ways to get the dimension wrong.\n    def broken(label, sql_after):\n        c4 = brewlib.connect()\n        c4.execute(BUILD)\n        c4.execute(BATCH)\n        run(c4, APPLY)\n        sql_after(c4)\n        problems = check(c4, log_of(c4))\n        print('control, %s: %s' % (label, 'the checker finds nothing' if not problems else 'fail (%s)' % '; '.join(problems)))\n\n    def log_of(c):\n        return [(r[0], r[1], r[2]) for r in c.execute('SELECT customer_id, tier, changed_on FROM customer_tier_log').fetchall()] + [tuple(r) for r in c.execute('SELECT * FROM incoming').fetchall()]\n\n    broken('the old version is not closed', lambda c: c.execute(\"UPDATE dim_customer_scd SET valid_to = DATE '9999-12-31', is_current = true WHERE customer_id = 11\"))\n    broken('the end date is the day before the next version', lambda c: c.execute(\"UPDATE dim_customer_scd SET valid_to = valid_to - 1 WHERE valid_to < DATE '9999-12-31'\"))\n    broken('a change that keeps the tier makes a version', lambda c: c.execute(\"INSERT INTO dim_customer_scd VALUES (20, 'gold', DATE '2026-04-02', DATE '9999-12-31', true)\"))\n    broken('the second run inserts the batch again', lambda c: run(c, [\"INSERT INTO dim_customer_scd SELECT customer_id, tier, changed_on, DATE '9999-12-31', true FROM incoming WHERE customer_id = 31\"]))\n\n\nif __name__ == '__main__':\n    main()\n",
  "fanout.py": "\"\"\"Joins that lie: a header amount joined to its lines, two facts joined to one parent, and a many-to-many relationship.\"\"\"\nimport brewlib\n\ncon = brewlib.connect()\nst = brewlib.statements('fanout.sql')\none = lambda name: con.execute(st[name]).fetchone()[0]\n\ncon.execute(st['tiny'])\nprint('tiny example: 3 orders and 6 lines, order totals add up to %d' % con.execute('SELECT sum(order_total_cents) FROM t_orders').fetchone()[0])\nfor store, cents in con.execute(st['tiny_wrong']).fetchall():\n    print('tiny, SUM(order_total) after the join: %s %d' % (store, cents))\nfor store, cents in con.execute(st['tiny_right']).fetchall():\n    print('tiny, SUM(line amount): %s %d' % (store, cents))\n\nwrong, right = one('wrong_total'), one('right_total')\nprint('total of the orders, joined to their lines: %d' % wrong)\nprint('total of the orders, as it is: %d' % right)\nprint('the join counted every order once for each of its lines: %d too much, about %.1f times the true total' % (wrong - right, wrong / right))\nprint('rows of the join: %d, orders: %d' % (one('wrong_count'), one('right_count')))\n\nw = con.execute(st['chasm_wrong']).fetchone()\nr = con.execute(st['chasm_right']).fetchone()\nprint('two facts on one parent, joined directly: sales %d, refunds %d' % w)\nprint('each fact added up per order before the join: sales %d, refunds %d' % r)\nprint('true refunds from the returns table: %d' % con.execute('SELECT sum(refund_cents) FROM returns').fetchone()[0])\n\npw = con.execute(st['promo_wrong']).fetchall()\ncon.execute(st['promo_bridge'])\npr = con.execute(st['promo_right']).fetchall()\nfor name, cents in pw:\n    print('by promotion, order totals added up: %s %d' % (name, cents))\nprint('the promotions add up to %d, but all orders are worth %d' % (sum(c for _, c in pw), con.execute(\"SELECT sum(order_total_cents) FROM orders WHERE order_id IN (SELECT order_id FROM order_promos)\").fetchone()[0]))\nfor name, cents in pr:\n    print('by promotion, with the weight of the bridge table: %s %d' % (name, cents))\nprint('the weighted promotions add up to %d' % sum(c for _, c in pr))\nprint('orders with more than one promotion: %d' % con.execute('SELECT count(*) FROM (SELECT order_id FROM order_promos GROUP BY 1 HAVING count(*) > 1)').fetchone()[0])\n",
  "fanout.sql": "-- name: tiny\nCREATE TABLE t_orders AS SELECT * FROM (VALUES\n  (1001, 'Boston', 1500), (1002, 'Boston', 900), (1003, 'Austin', 700)) t(order_id, store, order_total_cents);\nCREATE TABLE t_lines AS SELECT * FROM (VALUES\n  (1001, 1, 'LAT', 500), (1001, 2, 'MUF', 400), (1001, 3, 'BEA', 600),\n  (1002, 1, 'ESP', 900), (1003, 1, 'MUG', 300), (1003, 2, 'CRO', 400)) t(order_id, line_no, sku, amount_cents);\n\n-- name: tiny_wrong\nSELECT o.store, sum(o.order_total_cents) AS sales_cents\nFROM t_orders o JOIN t_lines l ON l.order_id = o.order_id\nGROUP BY o.store ORDER BY o.store;\n\n-- name: tiny_right\nSELECT o.store, sum(l.amount_cents) AS sales_cents\nFROM t_orders o JOIN t_lines l ON l.order_id = o.order_id\nGROUP BY o.store ORDER BY o.store;\n\n-- name: wrong_total\nSELECT sum(o.order_total_cents) FROM orders o JOIN order_lines l ON l.order_id = o.order_id;\n\n-- name: right_total\nSELECT sum(order_total_cents) FROM orders;\n\n-- name: wrong_count\nSELECT count(*) FROM orders o JOIN order_lines l ON l.order_id = o.order_id;\n\n-- name: right_count\nSELECT count(DISTINCT o.order_id) FROM orders o JOIN order_lines l ON l.order_id = o.order_id;\n\n-- name: chasm_wrong\nSELECT sum(l.qty * l.unit_price_cents) AS sales_cents, sum(r.refund_cents) AS refund_cents\nFROM orders o\nJOIN order_lines l ON l.order_id = o.order_id\nLEFT JOIN returns r ON r.order_id = o.order_id;\n\n-- name: chasm_right\nWITH s AS (SELECT order_id, sum(qty * unit_price_cents) AS sales_cents FROM order_lines GROUP BY order_id),\n     r AS (SELECT order_id, sum(refund_cents) AS refund_cents FROM returns GROUP BY order_id)\nSELECT sum(s.sales_cents) AS sales_cents, sum(coalesce(r.refund_cents, 0)) AS refund_cents\nFROM s LEFT JOIN r USING (order_id);\n\n-- name: promo_wrong\nSELECT p.promo_name, sum(o.order_total_cents) AS sales_cents\nFROM order_promos op JOIN promos p USING (promo_id) JOIN orders o USING (order_id)\nGROUP BY p.promo_name ORDER BY p.promo_name;\n\n-- name: promo_bridge\nCREATE TABLE bridge_order_promo AS\nSELECT order_id, promo_id, 1.0 / count(*) OVER (PARTITION BY order_id) AS weight FROM order_promos;\n\n-- name: promo_right\nSELECT p.promo_name, round(sum(o.order_total_cents * b.weight)) AS sales_cents\nFROM bridge_order_promo b JOIN promos p USING (promo_id) JOIN orders o USING (order_id)\nGROUP BY p.promo_name ORDER BY p.promo_name;\n",
  "grain.py": "\"\"\"Grain: what one row is, how to check it, and which numbers can be added up.\"\"\"\nimport brewlib\n\ncon = brewlib.connect()\none = lambda sql: con.execute(sql).fetchone()[0]\nLOCAL_DAY = 'local_date(o.placed_at, s.tz)'\nLOCAL_MONTH = \"strftime(local_date(o.placed_at, s.tz), '%Y-%m')\"\n\n# four grains of the same data: how many rows does each one have?\nprint('orders: %d rows, one row per order' % one('SELECT count(*) FROM orders'))\nprint('order_lines: %d rows, one row per order line' % one('SELECT count(*) FROM order_lines'))\nprint('store and day: %d rows, one row per store and day with an order' % one(\n    'SELECT count(*) FROM (SELECT o.store_id, ' + LOCAL_DAY + ' FROM orders o JOIN stores s USING (store_id) GROUP BY 1, 2)'))\nprint('customer and month: %d rows, one row per customer and month with an order' % one(\n    'SELECT count(*) FROM (SELECT customer_id, ' + LOCAL_MONTH + ' FROM orders o JOIN stores s USING (store_id) '\n    'WHERE customer_id IS NOT NULL GROUP BY 1, 2)'))\n\n# the check of a grain: the key must not repeat\nprint('check: order_id repeats on orders in %d rows' % one(\n    'SELECT count(*) FROM (SELECT order_id FROM orders GROUP BY 1 HAVING count(*) > 1)'))\nprint('check: order_id repeats on order_lines in %d orders' % one(\n    'SELECT count(*) FROM (SELECT order_id FROM order_lines GROUP BY 1 HAVING count(*) > 1)'))\nprint('check: (order_id, line_no) repeats on order_lines in %d rows' % one(\n    'SELECT count(*) FROM (SELECT order_id, line_no FROM order_lines GROUP BY 1, 2 HAVING count(*) > 1)'))\n\n# money adds up at any grain\nline_total = one('SELECT sum(qty * unit_price_cents) FROM order_lines')\norder_total = one('SELECT sum(order_total_cents) FROM orders')\nstore_totals = one(\n    'SELECT sum(t) FROM (SELECT o.store_id, sum(l.qty * l.unit_price_cents) AS t '\n    'FROM orders o JOIN order_lines l USING (order_id) GROUP BY 1)')\nprint('additive: the sum of line amounts is %d, the sum of order totals is %d, the sum of the 12 store totals is %d'\n      % (line_total, order_total, store_totals))\n\n# a rate does not, and a count of distinct things does not\naov_all = one('SELECT round(avg(order_total_cents)) FROM orders')\naov_of_avg = one('SELECT round(avg(a)) FROM (SELECT store_id, avg(order_total_cents) AS a FROM orders GROUP BY 1)')\nprint('not additive: the average order is worth %d cents, the average of the 12 store averages is %d cents'\n      % (aov_all, aov_of_avg))\n\ncust_all = one('SELECT count(DISTINCT customer_id) FROM orders')\ncust_sum = one(\n    'SELECT sum(c) FROM (SELECT store_id, count(DISTINCT customer_id) AS c FROM orders GROUP BY 1)')\nprint('not additive: %d customers ordered, but the sum of the customers of each store is %d' % (cust_all, cust_sum))\n\n# the same customer in every month: counting rows of the customer and month grain is not counting customers\nmonths = one('SELECT count(DISTINCT ' + LOCAL_MONTH + ') FROM orders o JOIN stores s USING (store_id)')\nevery = one(\n    'SELECT count(*) FROM (SELECT customer_id FROM orders o JOIN stores s USING (store_id) '\n    'WHERE customer_id IS NOT NULL GROUP BY 1 HAVING count(DISTINCT ' + LOCAL_MONTH + ') = ' + str(months) + ')')\npairs = one(\n    'SELECT count(*) FROM (SELECT customer_id, ' + LOCAL_MONTH + ' FROM orders o JOIN stores s USING (store_id) '\n    'WHERE customer_id IS NOT NULL GROUP BY 1, 2)')\nprint('months in the data: %d, customers who ordered in every month: %d, so the %d customer and month rows hold %d customers'\n      % (months, every, pairs, cust_all))\n",
  "scd.py": "\"\"\"Slowly changing dimensions: the tier of a customer changes, and the question is which tier an order belongs to.\"\"\"\nimport brewlib\n\ncon = brewlib.connect()\nst = brewlib.statements('scd.sql')\nfor name in ('dim_customer_1', 'dim_customer_2', 'dim_customer_3', 'order_days'):\n    con.execute(st[name])\none = lambda sql: con.execute(sql).fetchone()[0]\n\nprint('rows in the tier log: %d, customers: %d' % (one('SELECT count(*) FROM customer_tier_log'), one('SELECT count(*) FROM customers')))\nprint('type 1 dimension: %d rows, one for each customer' % one('SELECT count(*) FROM dim_customer_1'))\nprint('type 2 dimension: %d rows, %d of them current' % (one('SELECT count(*) FROM dim_customer_2'), one('SELECT count(*) FROM dim_customer_2 WHERE is_current')))\nprint('type 3 dimension: %d rows, with the tier and the previous tier' % one('SELECT count(*) FROM dim_customer_3'))\nfor r in con.execute('SELECT customer_key, tier, valid_from, valid_to, is_current FROM dim_customer_2 WHERE customer_id = 10 ORDER BY valid_from').fetchall():\n    print('customer 10, type 2 row: key %s tier %s from %s to %s current %s' % r)\nfor r in con.execute('SELECT customer_id, tier, previous_tier FROM dim_customer_3 WHERE customer_id IN (10, 50) ORDER BY customer_id').fetchall():\n    print('customer %d, type 3 row: tier %s, previous tier %s' % r)\n\nTOTAL = one('SELECT sum(gross_cents) FROM order_days')\nprint('gross sales of all orders: %d in %d orders' % (TOTAL, one('SELECT count(*) FROM order_days')))\nresults = {}\nfor label, name in (('type 1, the tier today', 'by_tier_1'), ('type 2, the tier on the day of the order', 'by_tier_2'), ('type 2, with an ASOF join', 'by_tier_2_asof'),\n                    ('type 2, valid_to included (BETWEEN)', 'by_tier_2_inclusive'), ('type 2, no date in the join', 'by_tier_2_no_dates')):\n    rows = con.execute(st[name]).fetchall()\n    results[name] = rows\n    for tier, cents, orders in rows:\n        print('%s: tier %s gross %d orders %d' % (label, tier, cents, orders))\n    print('%s: all tiers add up to %d (the true total is %d)' % (label, sum(r[1] for r in rows), TOTAL))\nprint('the range join and the ASOF join give the same answer: %s' % (results['by_tier_2'] == results['by_tier_2_asof']))\n\n# a change arrives today: close the current row and insert the new one\nbefore = con.execute('SELECT count(*) FROM dim_customer_2 WHERE customer_id = 17').fetchone()[0]\ncon.execute(st['close_and_insert'])\nrows = con.execute('SELECT tier, valid_from, valid_to, is_current FROM dim_customer_2 WHERE customer_id = 17 ORDER BY valid_from').fetchall()\nprint('customer 17 had %d row, and has %d after the change of 2026-04-01' % (before, len(rows)))\nfor r in rows:\n    print('customer 17 row: tier %s from %s to %s current %s' % r)\n\n# a record arrives late: the gold change of 2026-03-01 is missing when the facts are loaded\ncon.execute(\"CREATE TABLE tier_log_late AS SELECT * FROM customer_tier_log WHERE NOT (tier = 'gold' AND changed_on = DATE '2026-03-01')\")\ncon.execute(\"\"\"CREATE TABLE dim_early AS SELECT left(md5(customer_id || '|' || changed_on), 8) AS customer_key, customer_id, tier, changed_on AS valid_from,\n               coalesce(lead(changed_on) OVER (PARTITION BY customer_id ORDER BY changed_on), DATE '9999-12-31') AS valid_to FROM tier_log_late\"\"\")\ncon.execute(\"\"\"CREATE TABLE fact_keyed AS SELECT o.order_id, o.customer_id, o.order_date, d.customer_key\n               FROM order_days o ASOF JOIN dim_early d ON o.customer_id = d.customer_id AND o.order_date >= d.valid_from\"\"\")\ncon.execute(\"\"\"CREATE TABLE dim_full AS SELECT left(md5(customer_id || '|' || changed_on), 8) AS customer_key, customer_id, tier, changed_on AS valid_from FROM customer_tier_log\"\"\")\nstale = one(\"\"\"SELECT count(*) FROM fact_keyed f ASOF JOIN dim_full d ON f.customer_id = d.customer_id AND f.order_date >= d.valid_from WHERE f.customer_key <> d.customer_key\"\"\")\nprint('the late record arrives: %d fact rows point to a version that is no longer the right one' % stale)\ncon.execute(\"\"\"UPDATE fact_keyed SET customer_key = n.customer_key FROM (SELECT f.order_id, d.customer_key FROM fact_keyed f ASOF JOIN dim_full d ON f.customer_id = d.customer_id AND f.order_date >= d.valid_from) n WHERE fact_keyed.order_id = n.order_id\"\"\")\nstale2 = one(\"\"\"SELECT count(*) FROM fact_keyed f ASOF JOIN dim_full d ON f.customer_id = d.customer_id AND f.order_date >= d.valid_from WHERE f.customer_key <> d.customer_key\"\"\")\nprint('after the keys of those fact rows are corrected: %d fact rows point to the wrong version' % stale2)\n\n# keys that depend on the order of the rows, on a fresh database\nfresh = brewlib.connect()\nfresh.execute(st['dim_customer_2'])\nfresh.execute(st['key_build_unstable'])\nk1 = dict(fresh.execute(\"SELECT customer_id || '|' || valid_from, customer_key FROM keyed_unstable\").fetchall())\nh1 = dict(fresh.execute(\"SELECT customer_id || '|' || valid_from, customer_key FROM dim_customer_2\").fetchall())\nfresh.execute(\"INSERT INTO customer_tier_log VALUES (3, 'bronze', DATE '2025-06-01')\")\nfresh.execute(\"DROP TABLE dim_customer_2\")\nfresh.execute(\"DROP TABLE keyed_unstable\")\nfresh.execute(st['dim_customer_2'])\nfresh.execute(st['key_build_unstable'])\nk2 = dict(fresh.execute(\"SELECT customer_id || '|' || valid_from, customer_key FROM keyed_unstable\").fetchall())\nh2 = dict(fresh.execute(\"SELECT customer_id || '|' || valid_from, customer_key FROM dim_customer_2\").fetchall())\nprint('keys numbered with row_number(): one older row arrives for customer 3, and %d of %d existing keys change' % (sum(1 for k, v in k1.items() if k2[k] != v), len(k1)))\nprint('keys made from the business key with md5: one older row arrives for customer 3, and %d of %d existing keys change' % (sum(1 for k, v in h1.items() if h2[k] != v), len(h1)))\n",
  "scd.sql": "-- name: dim_customer_1\nCREATE TABLE dim_customer_1 AS SELECT customer_id, tier FROM customers;\n\n-- name: dim_customer_2\nCREATE TABLE dim_customer_2 AS\nSELECT left(md5(customer_id || '|' || changed_on), 8) AS customer_key,\n       customer_id, tier,\n       changed_on AS valid_from,\n       coalesce(lead(changed_on) OVER w, DATE '9999-12-31') AS valid_to,\n       lead(changed_on) OVER w IS NULL AS is_current\nFROM customer_tier_log\nWINDOW w AS (PARTITION BY customer_id ORDER BY changed_on);\n\n-- name: dim_customer_3\nCREATE TABLE dim_customer_3 AS\nSELECT customer_id, tier, coalesce(previous_tier, 'none') AS previous_tier FROM (\n  SELECT customer_id, tier,\n         lag(tier) OVER (PARTITION BY customer_id ORDER BY changed_on) AS previous_tier,\n         row_number() OVER (PARTITION BY customer_id ORDER BY changed_on DESC) AS rn\n  FROM customer_tier_log) WHERE rn = 1;\n\n-- name: order_days\nCREATE TABLE order_days AS\nSELECT o.order_id, o.customer_id, local_date(o.placed_at, s.tz) AS order_date,\n       sum(l.qty * l.unit_price_cents) AS gross_cents\nFROM orders o\nJOIN stores s USING (store_id)\nJOIN order_lines l USING (order_id)\nGROUP BY o.order_id, o.customer_id, local_date(o.placed_at, s.tz);\n\n-- name: by_tier_1\nSELECT coalesce(d.tier, 'unknown') AS tier, sum(o.gross_cents) AS gross_cents, count(*) AS orders\nFROM order_days o LEFT JOIN dim_customer_1 d USING (customer_id)\nGROUP BY 1 ORDER BY 1;\n\n-- name: by_tier_2\nSELECT coalesce(d.tier, 'unknown') AS tier, sum(o.gross_cents) AS gross_cents, count(*) AS orders\nFROM order_days o\nLEFT JOIN dim_customer_2 d ON d.customer_id = o.customer_id\n                          AND o.order_date >= d.valid_from AND o.order_date < d.valid_to\nGROUP BY 1 ORDER BY 1;\n\n-- name: by_tier_2_asof\nSELECT coalesce(d.tier, 'unknown') AS tier, sum(o.gross_cents) AS gross_cents, count(*) AS orders\nFROM order_days o\nASOF LEFT JOIN dim_customer_2 d ON o.customer_id = d.customer_id AND o.order_date >= d.valid_from\nGROUP BY 1 ORDER BY 1;\n\n-- name: by_tier_2_inclusive\nSELECT coalesce(d.tier, 'unknown') AS tier, sum(o.gross_cents) AS gross_cents, count(*) AS orders\nFROM order_days o\nLEFT JOIN dim_customer_2 d ON d.customer_id = o.customer_id\n                          AND o.order_date BETWEEN d.valid_from AND d.valid_to\nGROUP BY 1 ORDER BY 1;\n\n-- name: by_tier_2_no_dates\nSELECT coalesce(d.tier, 'unknown') AS tier, sum(o.gross_cents) AS gross_cents, count(*) AS orders\nFROM order_days o LEFT JOIN dim_customer_2 d ON d.customer_id = o.customer_id\nGROUP BY 1 ORDER BY 1;\n\n-- name: close_and_insert\nUPDATE dim_customer_2 SET valid_to = DATE '2026-04-01', is_current = false\nWHERE customer_id = 17 AND is_current;\nINSERT INTO dim_customer_2\nVALUES (left(md5('17|2026-04-01'), 8), 17, 'silver', DATE '2026-04-01', DATE '9999-12-31', true);\n\n-- name: key_build_unstable\nCREATE TABLE keyed_unstable AS\nSELECT row_number() OVER (ORDER BY customer_id, valid_from) AS customer_key,\n       customer_id, valid_from\nFROM dim_customer_2;\n",
  "snapshots.py": "\"\"\"Facts over time: a balance that is saved every day, a row that is updated as an order moves on, a record that arrives late, and a day that depends on a time zone.\"\"\"\nimport brewlib\n\ncon = brewlib.connect()\nst = brewlib.statements('snapshots.sql')\none = lambda sql: con.execute(sql).fetchone()[0]\nfor name in ('stock_moves', 'fact_inventory_daily'):\n    con.execute(st[name])\n\nprint('periodic snapshot: %d rows, one row per store, product and day (3 stores, 3 products, 30 days)' % one('SELECT count(*) FROM fact_inventory_daily'))\nfor d, oh in con.execute(\"SELECT snapshot_date, on_hand FROM fact_inventory_daily WHERE store_id = 1 AND sku = 'BEA' ORDER BY snapshot_date LIMIT 3\").fetchall():\n    print('store 1, beans, on hand on %s: %d' % (d, oh))\nprint('store 1, beans: the 30 daily balances added up give %d' % one(\"SELECT sum(on_hand) FROM fact_inventory_daily WHERE store_id = 1 AND sku = 'BEA'\"))\nprint('store 1, beans: the balance on the last day is %d' % one(\"SELECT on_hand FROM fact_inventory_daily WHERE store_id = 1 AND sku = 'BEA' AND snapshot_date = DATE '2026-01-30'\"))\nprint('store 1, beans: the average balance over the 30 days is %d' % one(\"SELECT round(avg(on_hand)) FROM fact_inventory_daily WHERE store_id = 1 AND sku = 'BEA'\"))\nprint('the three stores on the last day, added up for beans: %d' % one(\"SELECT sum(on_hand) FROM fact_inventory_daily WHERE sku = 'BEA' AND snapshot_date = DATE '2026-01-30'\"))\n\ncon.execute(st['order_events'])\nprint('events of web orders: %d, of %d orders' % (one('SELECT count(*) FROM order_events'), one('SELECT count(DISTINCT order_id) FROM order_events')))\ncon.execute(st['lifecycle_load_1'])\na = con.execute('SELECT count(*), count(paid_at), count(shipped_at), count(delivered_at) FROM fact_order_lifecycle').fetchone()\nprint('accumulating snapshot after the load of 2026-02-15: %d rows, %d paid, %d shipped, %d delivered' % a)\nbefore = {r[0]: r for r in con.execute('SELECT * FROM fact_order_lifecycle').fetchall()}\ncon.execute(st['lifecycle_load_2'])\nb = con.execute('SELECT count(*), count(paid_at), count(shipped_at), count(delivered_at) FROM fact_order_lifecycle').fetchone()\nprint('accumulating snapshot after the load of 2026-03-15: %d rows, %d paid, %d shipped, %d delivered' % b)\nafter = {r[0]: r for r in con.execute('SELECT * FROM fact_order_lifecycle').fetchall()}\nchanged = sum(1 for k in before if before[k] != after[k])\nprint('rows that existed after the first load and were changed in place by the second: %d, new rows: %d' % (changed, len(after) - len(before)))\nprint('the same order key appears more than once: %d times' % one('SELECT count(*) FROM (SELECT order_id FROM fact_order_lifecycle GROUP BY 1 HAVING count(*) > 1)'))\nprint('hours from placed to delivered, on average: %d' % one(\"SELECT round(avg(date_diff('hour', placed_at, delivered_at))) FROM fact_order_lifecycle WHERE delivered_at IS NOT NULL\"))\n\n# the same second load as a plain INSERT, on a copy that went through the first load only\ncon.execute(st['lifecycle_load_1'].replace('fact_order_lifecycle', 'fact_order_lifecycle_insert'))\ncon.execute(st['lifecycle_load_2_insert'])\ndups = one('SELECT count(*) FROM (SELECT order_id FROM fact_order_lifecycle_insert GROUP BY 1 HAVING count(*) > 1)')\nprint('the second load as a plain INSERT: %d rows, and %d order keys appear twice' % (one('SELECT count(*) FROM fact_order_lifecycle_insert'), dups))\n\n# a record that arrives late\ncon.execute(\"CREATE TABLE day_all AS SELECT o.order_id, local_date(o.placed_at, s.tz) AS d, o.order_total_cents AS cents FROM orders o JOIN stores s USING (store_id)\")\nday = 'DATE \\'2026-02-10\\''\ntrue_day = one('SELECT sum(cents) FROM day_all WHERE d = ' + day)\nfirst_look = one('SELECT sum(cents) FROM day_all WHERE d = %s AND order_id %% 4 <> 0' % day)\nlate_rows = one('SELECT count(*) FROM day_all WHERE d = %s AND order_id %% 4 = 0' % day)\nprint('2026-02-10 as loaded that night: %d. %d orders of that day arrived two days later' % (first_look, late_rows))\ncon.execute('CREATE TABLE daily_sales AS SELECT d, sum(cents) AS cents FROM day_all WHERE order_id % 4 <> 0 OR d <> ' + day + ' GROUP BY d')\ncon.execute('DELETE FROM daily_sales WHERE d = ' + day)\ncon.execute('INSERT INTO daily_sales SELECT d, sum(cents) FROM day_all WHERE d = %s GROUP BY d' % day)\nprint('2026-02-10 after the day was reloaded from all its orders: %d (difference %d)' % (one('SELECT cents FROM daily_sales WHERE d = ' + day), true_day - first_look))\n\n# the day of an order depends on the time zone\nn_all = one('SELECT count(*) FROM orders')\nn_diff = one(\"SELECT count(*) FROM orders o JOIN stores s USING (store_id) WHERE CAST(o.placed_at AS DATE) <> local_date(o.placed_at, s.tz)\")\nprint('orders whose store-local day differs from the UTC day: %d of %d' % (n_diff, n_all))\nfor tz, n, m in con.execute(\"SELECT s.tz, count(*), count(*) FILTER (WHERE CAST(o.placed_at AS DATE) <> local_date(o.placed_at, s.tz)) FROM orders o JOIN stores s USING (store_id) GROUP BY 1 ORDER BY 1\").fetchall():\n    print('orders in %s: %d, on another day than UTC: %d' % (tz, n, m))\na = one(\"SELECT sum(order_total_cents) FROM orders WHERE CAST(placed_at AS DATE) = DATE '2026-02-01'\")\nb = one(\"SELECT sum(o.order_total_cents) FROM orders o JOIN stores s USING (store_id) WHERE local_date(o.placed_at, s.tz) = DATE '2026-02-01'\")\nprint('revenue of 2026-02-01 by the UTC day: %d, by the day in each store: %d' % (a, b))\n",
  "snapshots.sql": "-- name: stock_moves\nCREATE TABLE stock_moves AS\nSELECT s AS store_id, k AS sku, CAST(DATE '2026-01-01' + CAST(d AS INTEGER) AS DATE) AS move_date,\n       CASE WHEN d % 10 = 0 THEN 30 ELSE -((s + ix + d) % 4) END AS delta\nFROM (VALUES (1), (2), (3)) a(s)\nCROSS JOIN (VALUES ('BEA', 0), ('MUG', 1), ('CAR', 2)) b(k, ix)\nCROSS JOIN range(0, 30) c(d);\n\n-- name: fact_inventory_daily\nCREATE TABLE fact_inventory_daily AS\nSELECT move_date AS snapshot_date, store_id, sku,\n       40 + sum(delta) OVER (PARTITION BY store_id, sku ORDER BY move_date) AS on_hand\nFROM stock_moves;\n\n-- name: order_events\nCREATE TABLE order_events AS\nSELECT order_id, 'placed' AS event, placed_at AS event_ts FROM orders WHERE channel = 'web'\nUNION ALL SELECT order_id, 'paid', placed_at + to_minutes(5 + order_id % 20)\n          FROM orders WHERE channel = 'web'\nUNION ALL SELECT order_id, 'shipped', placed_at + to_days(1 + order_id % 3)\n          FROM orders WHERE channel = 'web' AND order_id % 10 <> 0\nUNION ALL SELECT order_id, 'delivered', placed_at + to_days(3 + order_id % 5)\n          FROM orders WHERE channel = 'web' AND order_id % 10 <> 0 AND order_id % 13 <> 0;\n\n-- name: lifecycle_load_1\nCREATE TABLE fact_order_lifecycle AS\nSELECT order_id,\n       min(event_ts) FILTER (WHERE event = 'placed') AS placed_at,\n       min(event_ts) FILTER (WHERE event = 'paid') AS paid_at,\n       min(event_ts) FILTER (WHERE event = 'shipped') AS shipped_at,\n       min(event_ts) FILTER (WHERE event = 'delivered') AS delivered_at\nFROM order_events WHERE event_ts < TIMESTAMP '2026-02-15' GROUP BY order_id;\n\n-- name: lifecycle_load_2\nMERGE INTO fact_order_lifecycle t\nUSING (SELECT order_id,\n              min(event_ts) FILTER (WHERE event = 'placed') AS placed_at,\n              min(event_ts) FILTER (WHERE event = 'paid') AS paid_at,\n              min(event_ts) FILTER (WHERE event = 'shipped') AS shipped_at,\n              min(event_ts) FILTER (WHERE event = 'delivered') AS delivered_at\n       FROM order_events\n       WHERE event_ts >= TIMESTAMP '2026-02-15' AND event_ts < TIMESTAMP '2026-03-15'\n       GROUP BY order_id) s\nON t.order_id = s.order_id\nWHEN MATCHED THEN UPDATE SET\n  paid_at = coalesce(t.paid_at, s.paid_at),\n  shipped_at = coalesce(t.shipped_at, s.shipped_at),\n  delivered_at = coalesce(t.delivered_at, s.delivered_at)\nWHEN NOT MATCHED THEN INSERT (order_id, placed_at, paid_at, shipped_at, delivered_at)\n  VALUES (s.order_id, s.placed_at, s.paid_at, s.shipped_at, s.delivered_at);\n\n-- name: lifecycle_load_2_insert\nINSERT INTO fact_order_lifecycle_insert\nSELECT order_id,\n       min(event_ts) FILTER (WHERE event = 'placed') AS placed_at,\n       min(event_ts) FILTER (WHERE event = 'paid') AS paid_at,\n       min(event_ts) FILTER (WHERE event = 'shipped') AS shipped_at,\n       min(event_ts) FILTER (WHERE event = 'delivered') AS delivered_at\nFROM order_events\nWHERE event_ts >= TIMESTAMP '2026-02-15' AND event_ts < TIMESTAMP '2026-03-15'\nGROUP BY order_id;\n",
  "source.sql": "-- name: stores\nCREATE TABLE stores AS\nSELECT * FROM (VALUES\n  (1, 'Boston',        'East',    'America/New_York'),    (2, 'Philadelphia',  'East',    'America/New_York'),\n  (3, 'New York',      'East',    'America/New_York'),    (4, 'Washington',    'East',    'America/New_York'),\n  (5, 'Chicago',       'Central', 'America/Chicago'),     (6, 'Minneapolis',   'Central', 'America/Chicago'),\n  (7, 'Dallas',        'Central', 'America/Chicago'),     (8, 'Austin',        'Central', 'America/Chicago'),\n  (9, 'Seattle',       'West',    'America/Los_Angeles'), (10, 'Portland',     'West',    'America/Los_Angeles'),\n  (11, 'San Francisco','West',    'America/Los_Angeles'), (12, 'Los Angeles',  'West',    'America/Los_Angeles')\n) t(store_id, city, region, tz);\n\n-- name: products\nCREATE TABLE products AS\nSELECT * FROM (VALUES\n  ('ESP', 'Espresso',    'Coffee', 300),  ('LAT', 'Latte',       'Coffee', 450),  ('CAP', 'Cappuccino',  'Coffee', 450),  ('MOC', 'Mocha',       'Coffee', 500),\n  ('TEA', 'Black tea',   'Tea',    300),  ('CHA', 'Chai latte',  'Tea',    480),  ('CRO', 'Croissant',   'Food',   350),  ('MUF', 'Muffin',      'Food',   320),\n  ('BAG', 'Bagel',       'Food',   280),  ('BEA', 'Beans 250 g', 'Retail', 1400), ('MUG', 'Mug',         'Retail', 1200), ('CAR', 'Gift card',   'Retail', 2000)\n) t(sku, name, category, price_cents);\n\n-- name: customer_tier_log\nCREATE TABLE customer_tier_log AS\nSELECT customer_id, tier, changed_on FROM (\n  SELECT c AS customer_id, 'bronze' AS tier, DATE '2025-12-31' AS changed_on FROM range(1, 201) t(c)\n  UNION ALL SELECT c, 'silver', DATE '2026-02-01' FROM range(1, 201) t(c) WHERE c % 5 = 0\n  UNION ALL SELECT c, 'gold',   DATE '2026-03-01' FROM range(1, 201) t(c) WHERE c % 10 = 0\n  UNION ALL SELECT c, 'silver', DATE '2026-03-20' FROM range(1, 201) t(c) WHERE c % 50 = 0\n);\n\n-- name: customers\nCREATE TABLE customers AS\nSELECT customer_id, 'Customer ' || customer_id AS name,\n       (['Boston','Chicago','Seattle','Dallas','Portland'])[1 + customer_id % 5] AS city,\n       arg_max(tier, changed_on) AS tier\nFROM customer_tier_log GROUP BY customer_id;\n\n-- name: orders\nCREATE TABLE orders AS\nWITH base AS (\n  SELECT i AS order_id,\n         CASE WHEN i % 20 = 0 THEN NULL ELSE 1 + (i * 13) % 200 END AS customer_id,\n         1 + CASE WHEN i % 10 < 4 THEN i % 3 ELSE (i * 7) % 12 END AS store_id,\n         CASE i % 3 WHEN 0 THEN 'app' WHEN 1 THEN 'store' ELSE 'web' END AS channel,\n         TIMESTAMP '2026-01-01 00:00:00' + to_days((i * 37) % 90) + to_hours(6 + (i * 5 + i // 7) % 14) + to_minutes((i * 11) % 60) AS local_ts\n  FROM range(1, 2001) t(i)\n)\nSELECT b.order_id, b.customer_id, b.store_id, b.channel,\n       timezone('UTC', timezone(s.tz, b.local_ts)) AS placed_at\nFROM base b JOIN stores s ON s.store_id = b.store_id\nORDER BY b.order_id;\n\n-- name: order_lines\nCREATE TABLE order_lines AS\nSELECT o.order_id, l AS line_no, p.sku, 1 + (o.order_id + l) % 3 AS qty, p.price_cents AS unit_price_cents\nFROM orders o\nJOIN range(1, 5) t(l) ON l <= 1 + o.order_id % 4\nJOIN (SELECT sku, price_cents, row_number() OVER (ORDER BY sku) - 1 AS ix FROM products) p ON p.ix = (o.order_id * 5 + l * 7 + o.order_id // 12) % 12;\n\n-- name: order_totals\nALTER TABLE orders ADD COLUMN order_total_cents BIGINT;\nUPDATE orders SET order_total_cents = (SELECT sum(qty * unit_price_cents) FROM order_lines l WHERE l.order_id = orders.order_id);\nALTER TABLE orders ADD COLUMN discount_cents BIGINT;\nUPDATE orders SET discount_cents = CASE WHEN order_id % 7 = 0 THEN (order_total_cents + 5) // 10 ELSE 0 END;\n\n-- name: returns\nCREATE TABLE returns AS\nSELECT row_number() OVER (ORDER BY l.order_id) AS return_id, l.order_id, l.line_no,\n       CAST(o.placed_at AS DATE) + 5 AS returned_on, l.qty, l.qty * l.unit_price_cents AS refund_cents\nFROM order_lines l JOIN orders o USING (order_id)\nWHERE l.line_no <= 2 AND l.order_id % 17 = 0;\n\n-- name: promos\nCREATE TABLE promos AS\nSELECT * FROM (VALUES (1, 'Spring'), (2, 'Loyalty'), (3, 'App only')) t(promo_id, promo_name);\n\n-- name: order_promos\nCREATE TABLE order_promos AS\nSELECT order_id, 3 AS promo_id FROM orders WHERE order_id % 3 = 0\nUNION ALL SELECT order_id, 2 FROM orders WHERE order_id % 5 = 0\nUNION ALL SELECT order_id, 1 FROM orders WHERE order_id % 11 = 0;\n\n-- name: macros\nCREATE MACRO local_date(ts, tz) AS CAST(timezone(tz, ts AT TIME ZONE 'UTC') AS DATE);\n",
  "star.py": "\"\"\"Build the star schema of Brewline and ask it the same question that the source tables answer.\"\"\"\nimport brewlib\n\ncon = brewlib.connect()\nst = brewlib.statements('star.sql')\nfor name in ('dim_date', 'dim_store', 'dim_product', 'dim_customer', 'fact_sales'):\n    con.execute(st[name])\n    n = con.execute('SELECT count(*) FROM ' + name).fetchone()[0]\n    cols = [r[0] for r in con.execute('DESCRIBE ' + name).fetchall()]\n    print('%s: %d rows, columns: %s' % (name, n, ', '.join(cols)))\n\nprint('grain of fact_sales: one row per order line')\ndups = con.execute('SELECT count(*) FROM (SELECT order_id, line_no FROM fact_sales GROUP BY 1, 2 HAVING count(*) > 1)').fetchone()[0]\nprint('rows that repeat the grain (order_id, line_no): %d' % dups)\nsrc_lines = con.execute('SELECT count(*) FROM order_lines').fetchone()[0]\nprint('rows in fact_sales equal lines in the source: %s' % (con.execute('SELECT count(*) FROM fact_sales').fetchone()[0] == src_lines))\nfor r in con.execute('SELECT order_id, line_no, date_key, store_key, product_key, customer_key, quantity, gross_cents, discount_cents, net_cents FROM fact_sales WHERE order_id IN (7, 14) ORDER BY order_id, line_no').fetchall():\n    print('fact row: order %d line %d date %d store %d product %d customer %d qty %d gross %d discount %d net %d' % r)\nguest = con.execute('SELECT count(DISTINCT order_id) FROM fact_sales WHERE customer_key = 0').fetchone()[0]\nprint('orders of the unknown customer (guest checkout, customer_key 0): %d' % guest)\ndisc_src = con.execute('SELECT sum(discount_cents) FROM orders').fetchone()[0]\ndisc_fact = con.execute('SELECT sum(discount_cents) FROM fact_sales').fetchone()[0]\nprint('discount in the source: %d, discount in the fact after the split across lines: %d' % (disc_src, disc_fact))\nprint('net revenue in cents: %d' % con.execute('SELECT sum(net_cents) FROM fact_sales').fetchone()[0])\n\na = con.execute(st['sales_by_region_category']).fetchall()\nb = con.execute(st['sales_by_region_category_source']).fetchall()\nfor r in a:\n    print('star: region %s category %s gross %d orders %d' % r)\nprint('same answer from the source tables (3 joins) and from the star (2 joins): %s' % (a == b))\n",
  "star.sql": "-- name: dim_date\nCREATE TABLE dim_date AS\nSELECT CAST(strftime(d, '%Y%m%d') AS INTEGER) AS date_key, d AS date,\n       year(d) AS year, month(d) AS month, strftime(d, '%Y-%m') AS year_month,\n       dayname(d) AS weekday, isodow(d) IN (6, 7) AS is_weekend\nFROM (SELECT CAST(x AS DATE) AS d\n      FROM generate_series(DATE '2026-01-01', DATE '2026-04-10', INTERVAL 1 DAY) t(x));\n\n-- name: dim_store\nCREATE TABLE dim_store AS\nSELECT row_number() OVER (ORDER BY store_id) AS store_key, store_id, city, region, tz FROM stores;\n\n-- name: dim_product\nCREATE TABLE dim_product AS\nSELECT row_number() OVER (ORDER BY sku) AS product_key, sku, name, category FROM products;\n\n-- name: dim_customer\nCREATE TABLE dim_customer AS\nSELECT 0 AS customer_key, NULL::INTEGER AS customer_id,\n       'Guest checkout' AS name, 'n/a' AS city, 'n/a' AS tier\nUNION ALL\nSELECT row_number() OVER (ORDER BY customer_id), customer_id, name, city, tier FROM customers;\n\n-- name: fact_sales\nCREATE TABLE fact_sales AS\nWITH base AS (\n  SELECT l.order_id, l.line_no, o.order_total_cents, o.discount_cents,\n         CAST(strftime(local_date(o.placed_at, s.tz), '%Y%m%d') AS INTEGER) AS date_key,\n         s.store_key, p.product_key, COALESCE(c.customer_key, 0) AS customer_key,\n         l.qty AS quantity, l.qty * l.unit_price_cents AS gross_cents,\n         (o.discount_cents * l.qty * l.unit_price_cents) // o.order_total_cents AS share_cents\n  FROM order_lines l\n  JOIN orders o ON o.order_id = l.order_id\n  JOIN dim_store s ON s.store_id = o.store_id\n  JOIN dim_product p ON p.sku = l.sku\n  LEFT JOIN dim_customer c ON c.customer_id = o.customer_id\n), rest AS (\n  SELECT order_id, any_value(discount_cents) - sum(share_cents) AS remainder FROM base GROUP BY order_id\n)\nSELECT b.order_id, b.line_no, b.date_key, b.store_key, b.product_key, b.customer_key,\n       b.quantity, b.gross_cents,\n       b.share_cents + CASE WHEN b.line_no = 1 THEN r.remainder ELSE 0 END AS discount_cents,\n       b.gross_cents - b.share_cents - CASE WHEN b.line_no = 1 THEN r.remainder ELSE 0 END AS net_cents\nFROM base b JOIN rest r USING (order_id);\n\n-- name: sales_by_region_category\nSELECT s.region, p.category, sum(f.gross_cents) AS gross_cents, count(DISTINCT f.order_id) AS orders\nFROM fact_sales f JOIN dim_store s USING (store_key) JOIN dim_product p USING (product_key)\nGROUP BY s.region, p.category ORDER BY s.region, p.category;\n\n-- name: sales_by_region_category_source\nSELECT s.region, p.category,\n       sum(l.qty * l.unit_price_cents) AS gross_cents, count(DISTINCT o.order_id) AS orders\nFROM order_lines l\nJOIN orders o ON o.order_id = l.order_id\nJOIN stores s ON s.store_id = o.store_id\nJOIN products p ON p.sku = l.sku\nGROUP BY s.region, p.category ORDER BY s.region, p.category;\n",
  "styles.py": "\"\"\"Three ways to model the same Brewline data: a star schema, a Data Vault, and one big table. The same business question goes to each, and a change goes to each.\"\"\"\nimport re\n\nimport brewlib\n\ncon = brewlib.connect('star.sql')\nsc = brewlib.statements('scd.sql')\nst = brewlib.statements('styles.sql')\none = lambda sql: con.execute(sql).fetchone()[0]\njoins = lambda sql: len(re.findall(r'\\bJOIN\\b', sql))\ntables = lambda sql: len(set(re.findall(r'(?:FROM|JOIN)\\s+(\\w+)', sql)))\n\ncon.execute(sc['dim_customer_2'])\ncon.execute(sc['order_days'])\nfor name in ('hub_customer', 'hub_order', 'link_order_customer', 'sat_customer_tier', 'sat_order'):\n    con.execute(st[name])\n    print('vault table %s: %d rows' % (name, one('SELECT count(*) FROM ' + name)))\nbefore = con.execute('SELECT * FROM sat_customer_tier ORDER BY customer_hk, effective_from').fetchall()\ncon.execute(\"INSERT INTO sat_customer_tier VALUES (md5('7'), DATE '2026-04-02', TIMESTAMP '2026-04-02 00:00:00', 'silver', md5('silver'), 'crm')\")\nafter = con.execute('SELECT * FROM sat_customer_tier ORDER BY customer_hk, effective_from').fetchall()\nuntouched = all(r in after for r in before)\nprint('customer 7 gets a new tier: the satellite grows from %d to %d rows and the old rows are untouched: %s' % (len(before), len(after), untouched))\ncon.execute(\"DELETE FROM sat_customer_tier WHERE effective_from = DATE '2026-04-02'\")\n\nv = con.execute(st['vault_by_tier']).fetchall()\ns = con.execute(st['star_by_tier']).fetchall()\nfor tier, gross, n in v:\n    print('vault, tier %s: gross %d, orders %d' % (tier, gross, n))\nprint('vault and star give the same answer: %s' % (v == s))\nprint('the question reads %d tables with %d joins in the vault, and %d tables with %d join in the star' % (tables(st['vault_by_tier']), joins(st['vault_by_tier']), tables(st['star_by_tier']), joins(st['star_by_tier'])))\n\ncon.execute(st['obt_sales'])\ncols_fact = len(con.execute('SELECT * FROM fact_sales LIMIT 0').description)\ncols_obt = len(con.execute('SELECT * FROM obt_sales LIMIT 0').description)\nprint('one big table: %d rows, %d columns (fact_sales has %d columns)' % (one('SELECT count(*) FROM obt_sales'), cols_obt, cols_fact))\nprint('the text of the region is stored %d times in the big table and %d times in dim_store' % (one('SELECT count(region) FROM obt_sales'), one('SELECT count(region) FROM dim_store')))\nprint('sales by region from the big table: %d joins; from the star: %d joins' % (0, joins(\"SELECT 1 FROM fact_sales f JOIN dim_store s USING (store_key)\")))\n\nn_dim = con.execute(\"UPDATE dim_store SET region = 'Midwest' WHERE region = 'Central'\").fetchone()[0]\nn_obt = con.execute(\"UPDATE obt_sales SET region = 'Midwest' WHERE region = 'Central'\").fetchone()[0]\nprint('the Central region is renamed Midwest: %d rows change in dim_store, %d rows change in the big table' % (n_dim, n_obt))\na = con.execute(\"UPDATE dim_customer SET name = 'Customer Seven' WHERE customer_id = 7\").fetchone()[0]\nb = con.execute(\"UPDATE obt_sales SET customer = 'Customer Seven' WHERE customer_id = 7\").fetchone()[0]\nprint('the name of customer 7 is corrected: %d row changes in dim_customer, %d rows change in the big table' % (a, b))\n",
  "styles.sql": "-- name: hub_customer\nCREATE TABLE hub_customer AS\nSELECT md5(CAST(customer_id AS VARCHAR)) AS customer_hk, customer_id,\n       TIMESTAMP '2026-01-01 00:00:00' AS load_dts, 'crm' AS record_source\nFROM (SELECT DISTINCT customer_id FROM customer_tier_log);\n\n-- name: hub_order\nCREATE TABLE hub_order AS\nSELECT md5(CAST(order_id AS VARCHAR)) AS order_hk, order_id,\n       placed_at AS load_dts, 'pos' AS record_source\nFROM orders;\n\n-- name: link_order_customer\nCREATE TABLE link_order_customer AS\nSELECT md5(order_id || '|' || customer_id) AS link_hk,\n       md5(CAST(order_id AS VARCHAR)) AS order_hk,\n       md5(CAST(customer_id AS VARCHAR)) AS customer_hk,\n       placed_at AS load_dts, 'pos' AS record_source\nFROM orders WHERE customer_id IS NOT NULL;\n\n-- name: sat_customer_tier\nCREATE TABLE sat_customer_tier AS\nSELECT md5(CAST(customer_id AS VARCHAR)) AS customer_hk, changed_on AS effective_from,\n       CAST(changed_on AS TIMESTAMP) AS load_dts,\n       tier, md5(tier) AS hash_diff, 'crm' AS record_source\nFROM customer_tier_log;\n\n-- name: sat_order\nCREATE TABLE sat_order AS\nSELECT md5(CAST(o.order_id AS VARCHAR)) AS order_hk, o.placed_at AS load_dts,\n       local_date(o.placed_at, s.tz) AS order_date,\n       o.store_id, o.channel, o.order_total_cents, o.discount_cents, 'pos' AS record_source\nFROM orders o JOIN stores s USING (store_id);\n\n-- name: vault_by_tier\nSELECT coalesce(t.tier, 'unknown') AS tier, sum(so.order_total_cents) AS gross_cents, count(*) AS orders\nFROM hub_order ho\nJOIN sat_order so ON so.order_hk = ho.order_hk\nLEFT JOIN link_order_customer l ON l.order_hk = ho.order_hk\nASOF LEFT JOIN sat_customer_tier t ON t.customer_hk = l.customer_hk AND so.order_date >= t.effective_from\nGROUP BY 1 ORDER BY 1;\n\n-- name: star_by_tier\nSELECT coalesce(d.tier, 'unknown') AS tier, sum(o.gross_cents) AS gross_cents, count(*) AS orders\nFROM order_days o\nLEFT JOIN dim_customer_2 d ON d.customer_id = o.customer_id\n                          AND o.order_date >= d.valid_from AND o.order_date < d.valid_to\nGROUP BY 1 ORDER BY 1;\n\n-- name: obt_sales\nCREATE TABLE obt_sales AS\nSELECT f.order_id, f.line_no, d.date, d.year_month, d.weekday,\n       s.store_id, s.city, s.region, p.sku, p.name AS product, p.category,\n       c.customer_id, c.name AS customer, c.tier,\n       f.quantity, f.gross_cents, f.discount_cents, f.net_cents\nFROM fact_sales f\nJOIN dim_date d USING (date_key)\nJOIN dim_store s USING (store_key)\nJOIN dim_product p USING (product_key)\nJOIN dim_customer c USING (customer_key);\n",
  "tests.py": "\"\"\"Tests of a model are queries that return the bad rows. No rows means the test passes. First on the model as it is built, then on five ways to break it.\"\"\"\nimport duckdb\n\nimport brewlib\n\nTESTS = brewlib.statements('tests.sql')\nNAMES = ['grain', 'null_keys', 'orphan_store', 'orphan_product', 'orphan_customer', 'orphan_date', 'reconcile_rows', 'reconcile_gross', 'net_adds_up', 'one_current', 'overlap', 'gap']\n\n\ndef fresh():\n    con = brewlib.connect('star.sql')\n    con.execute(brewlib.statements('scd.sql')['dim_customer_2'])\n    return con\n\n\ndef run_all(con, label):\n    failed = []\n    for name in NAMES:\n        n = len(con.execute(TESTS[name]).fetchall())\n        if n:\n            failed.append((name, n))\n    if failed:\n        print('%s: %d of %d tests fail: %s' % (label, len(failed), len(NAMES), ', '.join('%s (%d bad row%s)' % (f[0], f[1], '' if f[1] == 1 else 's') for f in failed)))\n    else:\n        print('%s: all %d tests pass, 0 bad rows' % (label, len(NAMES)))\n    return dict(failed)\n\n\nrun_all(fresh(), 'the model as built')\n\ncon = fresh()\ncon.execute(\"INSERT INTO fact_sales SELECT * FROM fact_sales WHERE order_id <= 100\")\nrun_all(con, 'double load of orders 1 to 100')\nprint('the double load adds %d rows and %d gross cents to the fact' % (con.execute('SELECT count(*) FROM fact_sales').fetchone()[0] - 5000, con.execute('SELECT sum(gross_cents) FROM fact_sales').fetchone()[0] - 6697450))\n\ncon = fresh()\ncon.execute(\"DELETE FROM dim_product WHERE sku = 'CAR'\")\nrun_all(con, 'the gift card row is deleted from dim_product')\ninner = sum(r[1] for r in con.execute(TESTS['revenue_by_category_inner']).fetchall())\nleft = sum(r[1] for r in con.execute(TESTS['revenue_by_category_left']).fetchall())\nprint('revenue by category with an inner join: %d, with a left join: %d, the source says 6697450' % (inner, left))\n\ncon = fresh()\nlost = con.execute(\"UPDATE fact_sales SET store_key = NULL WHERE order_id % 100 = 0\").fetchone()[0]\nrun_all(con, 'the store key is lost in %d rows' % lost)\n\ncon = fresh()\ncon.execute(\"INSERT INTO dim_customer_2 VALUES ('dup00005', 5, 'gold', DATE '2026-02-15', DATE '9999-12-31', true)\")\nrun_all(con, 'a second current version is inserted for customer 5')\n\ncon = fresh()\ncon.execute(\"DELETE FROM fact_sales WHERE order_id > 1900\")\nrun_all(con, 'the load stops at order 1900')\n\n# does the database stop duplicates by itself?\ndb = duckdb.connect(':memory:')\ndb.execute('CREATE TABLE with_pk (order_id INTEGER, line_no INTEGER, PRIMARY KEY (order_id, line_no))')\ndb.execute('INSERT INTO with_pk VALUES (1, 1)')\ntry:\n    db.execute('INSERT INTO with_pk VALUES (1, 1)')\n    print('duckdb accepted the duplicate row')\nexcept duckdb.ConstraintException as e:\n    print('duckdb with a primary key: ' + str(e).split('\\n')[0])\ndb.execute('CREATE TABLE without_pk (order_id INTEGER, line_no INTEGER)')\ndb.execute('INSERT INTO without_pk VALUES (1, 1), (1, 1)')\nprint('duckdb without a primary key: the table holds %d rows, the grain test finds %d repeated keys' % (db.execute('SELECT count(*) FROM without_pk').fetchone()[0],\n      db.execute('SELECT count(*) FROM (SELECT order_id, line_no FROM without_pk GROUP BY 1, 2 HAVING count(*) > 1)').fetchone()[0]))\n",
  "tests.sql": "-- name: grain\nSELECT order_id, line_no, count(*) AS n FROM fact_sales GROUP BY order_id, line_no HAVING count(*) > 1;\n\n-- name: null_keys\nSELECT * FROM fact_sales\nWHERE date_key IS NULL OR store_key IS NULL OR product_key IS NULL OR customer_key IS NULL;\n\n-- name: orphan_store\nSELECT f.* FROM fact_sales f LEFT JOIN dim_store d USING (store_key) WHERE d.store_key IS NULL;\n\n-- name: orphan_product\nSELECT f.* FROM fact_sales f LEFT JOIN dim_product d USING (product_key) WHERE d.product_key IS NULL;\n\n-- name: orphan_customer\nSELECT f.* FROM fact_sales f LEFT JOIN dim_customer d USING (customer_key) WHERE d.customer_key IS NULL;\n\n-- name: orphan_date\nSELECT f.* FROM fact_sales f LEFT JOIN dim_date d USING (date_key) WHERE d.date_key IS NULL;\n\n-- name: reconcile_rows\nSELECT (SELECT count(*) FROM fact_sales) AS in_fact, (SELECT count(*) FROM order_lines) AS in_source\nWHERE (SELECT count(*) FROM fact_sales) <> (SELECT count(*) FROM order_lines);\n\n-- name: reconcile_gross\nSELECT (SELECT sum(gross_cents) FROM fact_sales) AS in_fact,\n       (SELECT sum(qty * unit_price_cents) FROM order_lines) AS in_source\nWHERE (SELECT sum(gross_cents) FROM fact_sales) <> (SELECT sum(qty * unit_price_cents) FROM order_lines);\n\n-- name: net_adds_up\nSELECT * FROM fact_sales WHERE gross_cents - discount_cents <> net_cents;\n\n-- name: one_current\nSELECT customer_id, count(*) FILTER (WHERE is_current) AS current_rows\nFROM dim_customer_2\nGROUP BY customer_id\nHAVING count(*) FILTER (WHERE is_current) <> 1;\n\n-- name: overlap\nSELECT a.customer_id, a.valid_from AS a_from, b.valid_from AS b_from\nFROM dim_customer_2 a\nJOIN dim_customer_2 b ON a.customer_id = b.customer_id AND a.customer_key < b.customer_key\n                     AND a.valid_from < b.valid_to AND b.valid_from < a.valid_to;\n\n-- name: gap\nSELECT customer_id, valid_to, next_from FROM (\n  SELECT customer_id, valid_to,\n         lead(valid_from) OVER (PARTITION BY customer_id ORDER BY valid_from) AS next_from\n  FROM dim_customer_2)\nWHERE next_from IS NOT NULL AND next_from <> valid_to;\n\n-- name: revenue_by_category_inner\nSELECT p.category, sum(f.gross_cents) AS gross_cents\nFROM fact_sales f JOIN dim_product p USING (product_key)\nGROUP BY 1 ORDER BY 1;\n\n-- name: revenue_by_category_left\nSELECT coalesce(p.category, 'no product') AS category, sum(f.gross_cents) AS gross_cents\nFROM fact_sales f LEFT JOIN dim_product p USING (product_key)\nGROUP BY 1 ORDER BY 1;\n"
 },
 "meta": {
  "duckdb": "2.0.1",
  "note": "Recorded by modeling/verify/capture_modeling.py in DuckDB. Snowflake, BigQuery, Redshift, dbt and a real warehouse load were not used.",
  "python": "3.13.18",
  "recorded_on": "2026-12-12"
 },
 "tables": {
  "challenge.checks": {
   "cols": [
    "check",
    "result"
   ],
   "rows": [
    [
     "check after the build",
     "pass"
    ],
    [
     "check after the batch",
     "pass"
    ],
    [
     "check after the second run",
     "pass"
    ],
    [
     "check after close and insert on two changes",
     "fail (customers without exactly one current version: 1)"
    ],
    [
     "check after the rebuild",
     "pass"
    ],
    [
     "check after the rebuild runs twice",
     "pass"
    ]
   ]
  },
  "challenge.controls": {
   "cols": [
    "broken solution",
    "result"
   ],
   "rows": [
    [
     "the old version is not closed",
     "fail (customers without exactly one current version: 1; versions wrong or missing: 2 (1 extra, 1 absent))"
    ],
    [
     "the end date is the day before the next version",
     "fail (versions wrong or missing: 134 (67 extra, 67 absent))"
    ],
    [
     "a change that keeps the tier makes a version",
     "fail (customers without exactly one current version: 1; versions wrong or missing: 1 (1 extra, 0 absent))"
    ],
    [
     "the second run inserts the batch again",
     "fail (repeated rows: 1; customers without exactly one current version: 1)"
    ]
   ]
  },
  "fanout.promo": {
   "cols": [
    "promotion",
    "order_totals",
    "weighted"
   ],
   "rows": [
    [
     "App only",
     2344520,
     2017420
    ],
    [
     "Loyalty",
     1337370,
     1061025
    ],
    [
     "Spring",
     603150,
     459745
    ]
   ]
  },
  "scd.asof": {
   "cols": [
    "tier",
    "gross_cents",
    "orders"
   ],
   "rows": [
    [
     "bronze",
     5688610,
     1634
    ],
    [
     "gold",
     254540,
     62
    ],
    [
     "silver",
     624800,
     204
    ],
    [
     "unknown",
     129500,
     100
    ]
   ]
  },
  "scd.between": {
   "cols": [
    "tier",
    "gross_cents",
    "orders"
   ],
   "rows": [
    [
     "bronze",
     5778360,
     1657
    ],
    [
     "gold",
     254540,
     62
    ],
    [
     "silver",
     624800,
     204
    ],
    [
     "unknown",
     129500,
     100
    ]
   ]
  },
  "scd.customer10": {
   "cols": [
    "key",
    "tier",
    "valid_from",
    "valid_to",
    "is_current"
   ],
   "rows": [
    [
     "f622aa31",
     "bronze",
     "2025-12-31",
     "2026-02-01",
     false
    ],
    [
     "23555700",
     "silver",
     "2026-02-01",
     "2026-03-01",
     false
    ],
    [
     "5280669a",
     "gold",
     "2026-03-01",
     "9999-12-31",
     true
    ]
   ]
  },
  "scd.nodates": {
   "cols": [
    "tier",
    "gross_cents",
    "orders"
   ],
   "rows": [
    [
     "bronze",
     6567950,
     1900
    ],
    [
     "gold",
     797940,
     200
    ],
    [
     "silver",
     1486530,
     440
    ],
    [
     "unknown",
     129500,
     100
    ]
   ]
  },
  "scd.type1": {
   "cols": [
    "tier",
    "gross_cents",
    "orders"
   ],
   "rows": [
    [
     "bronze",
     5234790,
     1500
    ],
    [
     "gold",
     644570,
     160
    ],
    [
     "silver",
     688590,
     240
    ],
    [
     "unknown",
     129500,
     100
    ]
   ]
  },
  "scd.type2": {
   "cols": [
    "tier",
    "gross_cents",
    "orders"
   ],
   "rows": [
    [
     "bronze",
     5688610,
     1634
    ],
    [
     "gold",
     254540,
     62
    ],
    [
     "silver",
     624800,
     204
    ],
    [
     "unknown",
     129500,
     100
    ]
   ]
  },
  "snapshots.tz": {
   "cols": [
    "time_zone",
    "orders",
    "on_another_day"
   ],
   "rows": [
    [
     "America/Chicago",
     400,
     51
    ],
    [
     "America/Los_Angeles",
     400,
     106
    ],
    [
     "America/New_York",
     1200,
     53
    ]
   ]
  },
  "star.fact": {
   "cols": [
    "order_id",
    "line_no",
    "date_key",
    "store_key",
    "product_key",
    "customer_key",
    "quantity",
    "gross_cents",
    "discount_cents",
    "net_cents"
   ],
   "rows": [
    [
     7,
     1,
     20260321,
     2,
     7,
     92,
     3,
     900,
     90,
     810
    ],
    [
     7,
     2,
     20260321,
     2,
     2,
     92,
     1,
     1400,
     140,
     1260
    ],
    [
     7,
     3,
     20260321,
     2,
     9,
     92,
     2,
     1000,
     100,
     900
    ],
    [
     7,
     4,
     20260321,
     2,
     4,
     92,
     3,
     6000,
     600,
     5400
    ],
    [
     14,
     1,
     20260310,
     3,
     7,
     183,
     1,
     300,
     30,
     270
    ],
    [
     14,
     2,
     20260310,
     3,
     2,
     183,
     2,
     2800,
     280,
     2520
    ],
    [
     14,
     3,
     20260310,
     3,
     9,
     183,
     3,
     1500,
     150,
     1350
    ]
   ]
  },
  "star.sales": {
   "cols": [
    "region",
    "category",
    "gross_cents",
    "orders"
   ],
   "rows": [
    [
     "Central",
     "Coffee",
     284250,
     258
    ],
    [
     "Central",
     "Food",
     158920,
     191
    ],
    [
     "Central",
     "Retail",
     762200,
     177
    ],
    [
     "Central",
     "Tea",
     128880,
     115
    ],
    [
     "East",
     "Coffee",
     870800,
     768
    ],
    [
     "East",
     "Food",
     491680,
     579
    ],
    [
     "East",
     "Retail",
     2404800,
     527
    ],
    [
     "East",
     "Tea",
     404220,
     353
    ],
    [
     "West",
     "Coffee",
     255450,
     262
    ],
    [
     "West",
     "Food",
     142670,
     190
    ],
    [
     "West",
     "Retail",
     675200,
     174
    ],
    [
     "West",
     "Tea",
     118380,
     117
    ]
   ]
  },
  "styles.vault": {
   "cols": [
    "tier",
    "gross_cents",
    "orders"
   ],
   "rows": [
    [
     "bronze",
     5688610,
     1634
    ],
    [
     "gold",
     254540,
     62
    ],
    [
     "silver",
     624800,
     204
    ],
    [
     "unknown",
     129500,
     100
    ]
   ]
  },
  "tests.cases": {
   "cols": [
    "case",
    "result"
   ],
   "rows": [
    [
     "the model as built",
     "all 12 tests pass, 0 bad rows"
    ],
    [
     "double load of orders 1 to 100",
     "3 of 12 tests fail: grain (250 bad rows), reconcile_rows (1 bad row), reconcile_gross (1 bad row)"
    ],
    [
     "the gift card row is deleted from dim_product",
     "1 of 12 tests fail: orphan_product (417 bad rows)"
    ],
    [
     "the store key is lost in 20 rows",
     "2 of 12 tests fail: null_keys (20 bad rows), orphan_store (20 bad rows)"
    ],
    [
     "a second current version is inserted for customer 5",
     "3 of 12 tests fail: one_current (1 bad row), overlap (1 bad row), gap (1 bad row)"
    ],
    [
     "the load stops at order 1900",
     "2 of 12 tests fail: reconcile_rows (1 bad row), reconcile_gross (1 bad row)"
    ]
   ]
  }
 },
 "text": {
  "challenge.run": "python challenge.py\nbuild: 264 versions, 200 of them current, for 200 customers\ncheck after the build: pass\nbatch: 5 rows, 1 of them an exact repeat and 1 of them keeps the tier\napply: the dimension goes from 264 to 267 versions, 200 current\ncheck after the batch: pass\napply the same batch again: 267 versions, 200 current, 0 rows added\ncheck after the second run: pass\ntwo changes of customer 51 in one batch, close and insert: customer 51 has 2 current versions\ncheck after close and insert on two changes: fail (customers without exactly one current version: 1)\nthe same batch, rebuilding the customer from the log: customer 51 has 3 versions, 1 current\ncheck after the rebuild: pass\ncheck after the rebuild runs twice: pass\ncontrol, the old version is not closed: fail (customers without exactly one current version: 1; versions wrong or missing: 2 (1 extra, 1 absent))\ncontrol, the end date is the day before the next version: fail (versions wrong or missing: 134 (67 extra, 67 absent))\ncontrol, a change that keeps the tier makes a version: fail (customers without exactly one current version: 1; versions wrong or missing: 1 (1 extra, 0 absent))\ncontrol, the second run inserts the batch again: fail (repeated rows: 1; customers without exactly one current version: 1)",
  "fanout.run": "python fanout.py\ntiny example: 3 orders and 6 lines, order totals add up to 3100\ntiny, SUM(order_total) after the join: Austin 1400\ntiny, SUM(order_total) after the join: Boston 5400\ntiny, SUM(line amount): Austin 700\ntiny, SUM(line amount): Boston 2400\ntotal of the orders, joined to their lines: 20093450\ntotal of the orders, as it is: 6697450\nthe join counted every order once for each of its lines: 13396000 too much, about 3.0 times the true total\nrows of the join: 5000, orders: 2000\ntwo facts on one parent, joined directly: sales 7050450, refunds 787050\neach fact added up per order before the join: sales 6697450, refunds 291940\ntrue refunds from the returns table: 291940\nby promotion, order totals added up: App only 2344520\nby promotion, order totals added up: Loyalty 1337370\nby promotion, order totals added up: Spring 603150\nthe promotions add up to 4285040, but all orders are worth 3538190\nby promotion, with the weight of the bridge table: App only 2017420\nby promotion, with the weight of the bridge table: Loyalty 1061025\nby promotion, with the weight of the bridge table: Spring 459745\nthe weighted promotions add up to 3538190\norders with more than one promotion: 205",
  "grain.run": "python grain.py\norders: 2000 rows, one row per order\norder_lines: 5000 rows, one row per order line\nstore and day: 144 rows, one row per store and day with an order\ncustomer and month: 570 rows, one row per customer and month with an order\ncheck: order_id repeats on orders in 0 rows\ncheck: order_id repeats on order_lines in 1500 orders\ncheck: (order_id, line_no) repeats on order_lines in 0 rows\nadditive: the sum of line amounts is 6697450, the sum of order totals is 6697450, the sum of the 12 store totals is 6697450\nnot additive: the average order is worth 3349 cents, the average of the 12 store averages is 3259 cents\nnot additive: 190 customers ordered, but the sum of the customers of each store is 570\nmonths in the data: 3, customers who ordered in every month: 190, so the 570 customer and month rows hold 190 customers",
  "scd.run": "python scd.py\nrows in the tier log: 264, customers: 200\ntype 1 dimension: 200 rows, one for each customer\ntype 2 dimension: 264 rows, 200 of them current\ntype 3 dimension: 200 rows, with the tier and the previous tier\ncustomer 10, type 2 row: key f622aa31 tier bronze from 2025-12-31 to 2026-02-01 current False\ncustomer 10, type 2 row: key 23555700 tier silver from 2026-02-01 to 2026-03-01 current False\ncustomer 10, type 2 row: key 5280669a tier gold from 2026-03-01 to 9999-12-31 current True\ncustomer 10, type 3 row: tier gold, previous tier silver\ncustomer 50, type 3 row: tier silver, previous tier gold\ngross sales of all orders: 6697450 in 2000 orders\ntype 1, the tier today: tier bronze gross 5234790 orders 1500\ntype 1, the tier today: tier gold gross 644570 orders 160\ntype 1, the tier today: tier silver gross 688590 orders 240\ntype 1, the tier today: tier unknown gross 129500 orders 100\ntype 1, the tier today: all tiers add up to 6697450 (the true total is 6697450)\ntype 2, the tier on the day of the order: tier bronze gross 5688610 orders 1634\ntype 2, the tier on the day of the order: tier gold gross 254540 orders 62\ntype 2, the tier on the day of the order: tier silver gross 624800 orders 204\ntype 2, the tier on the day of the order: tier unknown gross 129500 orders 100\ntype 2, the tier on the day of the order: all tiers add up to 6697450 (the true total is 6697450)\ntype 2, with an ASOF join: tier bronze gross 5688610 orders 1634\ntype 2, with an ASOF join: tier gold gross 254540 orders 62\ntype 2, with an ASOF join: tier silver gross 624800 orders 204\ntype 2, with an ASOF join: tier unknown gross 129500 orders 100\ntype 2, with an ASOF join: all tiers add up to 6697450 (the true total is 6697450)\ntype 2, valid_to included (BETWEEN): tier bronze gross 5778360 orders 1657\ntype 2, valid_to included (BETWEEN): tier gold gross 254540 orders 62\ntype 2, valid_to included (BETWEEN): tier silver gross 624800 orders 204\ntype 2, valid_to included (BETWEEN): tier unknown gross 129500 orders 100\ntype 2, valid_to included (BETWEEN): all tiers add up to 6787200 (the true total is 6697450)\ntype 2, no date in the join: tier bronze gross 6567950 orders 1900\ntype 2, no date in the join: tier gold gross 797940 orders 200\ntype 2, no date in the join: tier silver gross 1486530 orders 440\ntype 2, no date in the join: tier unknown gross 129500 orders 100\ntype 2, no date in the join: all tiers add up to 8981920 (the true total is 6697450)\nthe range join and the ASOF join give the same answer: True\ncustomer 17 had 1 row, and has 2 after the change of 2026-04-01\ncustomer 17 row: tier bronze from 2025-12-31 to 2026-04-01 current False\ncustomer 17 row: tier silver from 2026-04-01 to 9999-12-31 current True\nthe late record arrives: 62 fact rows point to a version that is no longer the right one\nafter the keys of those fact rows are corrected: 0 fact rows point to the wrong version\nkeys numbered with row_number(): one older row arrives for customer 3, and 262 of 264 existing keys change\nkeys made from the business key with md5: one older row arrives for customer 3, and 0 of 264 existing keys change",
  "snapshots.run": "python snapshots.py\nperiodic snapshot: 270 rows, one row per store, product and day (3 stores, 3 products, 30 days)\nstore 1, beans, on hand on 2026-01-01: 70\nstore 1, beans, on hand on 2026-01-02: 68\nstore 1, beans, on hand on 2026-01-03: 65\nstore 1, beans: the 30 daily balances added up give 2396\nstore 1, beans: the balance on the last day is 90\nstore 1, beans: the average balance over the 30 days is 80\nthe three stores on the last day, added up for beans: 269\nevents of web orders: 2488, of 667 orders\naccumulating snapshot after the load of 2026-02-15: 331 rows, 331 paid, 287 shipped, 223 delivered\naccumulating snapshot after the load of 2026-03-15: 533 rows, 533 paid, 466 shipped, 411 delivered\nrows that existed after the first load and were changed in place by the second: 62, new rows: 202\nthe same order key appears more than once: 0 times\nhours from placed to delivered, on average: 121\nthe second load as a plain INSERT: 595 rows, and 62 order keys appear twice\n2026-02-10 as loaded that night: 51630. 11 orders of that day arrived two days later\n2026-02-10 after the day was reloaded from all its orders: 71730 (difference 20100)\norders whose store-local day differs from the UTC day: 210 of 2000\norders in America/Chicago: 400, on another day than UTC: 51\norders in America/Los_Angeles: 400, on another day than UTC: 106\norders in America/New_York: 1200, on another day than UTC: 53\nrevenue of 2026-02-01 by the UTC day: 83490, by the day in each store: 89750",
  "star.run": "python star.py\ndim_date: 100 rows, columns: date_key, date, year, month, year_month, weekday, is_weekend\ndim_store: 12 rows, columns: store_key, store_id, city, region, tz\ndim_product: 12 rows, columns: product_key, sku, name, category\ndim_customer: 201 rows, columns: customer_key, customer_id, name, city, tier\nfact_sales: 5000 rows, columns: order_id, line_no, date_key, store_key, product_key, customer_key, quantity, gross_cents, discount_cents, net_cents\ngrain of fact_sales: one row per order line\nrows that repeat the grain (order_id, line_no): 0\nrows in fact_sales equal lines in the source: True\nfact row: order 7 line 1 date 20260321 store 2 product 7 customer 92 qty 3 gross 900 discount 90 net 810\nfact row: order 7 line 2 date 20260321 store 2 product 2 customer 92 qty 1 gross 1400 discount 140 net 1260\nfact row: order 7 line 3 date 20260321 store 2 product 9 customer 92 qty 2 gross 1000 discount 100 net 900\nfact row: order 7 line 4 date 20260321 store 2 product 4 customer 92 qty 3 gross 6000 discount 600 net 5400\nfact row: order 14 line 1 date 20260310 store 3 product 7 customer 183 qty 1 gross 300 discount 30 net 270\nfact row: order 14 line 2 date 20260310 store 3 product 2 customer 183 qty 2 gross 2800 discount 280 net 2520\nfact row: order 14 line 3 date 20260310 store 3 product 9 customer 183 qty 3 gross 1500 discount 150 net 1350\norders of the unknown customer (guest checkout, customer_key 0): 100\ndiscount in the source: 95891, discount in the fact after the split across lines: 95891\nnet revenue in cents: 6601559\nstar: region Central category Coffee gross 284250 orders 258\nstar: region Central category Food gross 158920 orders 191\nstar: region Central category Retail gross 762200 orders 177\nstar: region Central category Tea gross 128880 orders 115\nstar: region East category Coffee gross 870800 orders 768\nstar: region East category Food gross 491680 orders 579\nstar: region East category Retail gross 2404800 orders 527\nstar: region East category Tea gross 404220 orders 353\nstar: region West category Coffee gross 255450 orders 262\nstar: region West category Food gross 142670 orders 190\nstar: region West category Retail gross 675200 orders 174\nstar: region West category Tea gross 118380 orders 117\nsame answer from the source tables (3 joins) and from the star (2 joins): True",
  "styles.run": "python styles.py\nvault table hub_customer: 200 rows\nvault table hub_order: 2000 rows\nvault table link_order_customer: 1900 rows\nvault table sat_customer_tier: 264 rows\nvault table sat_order: 2000 rows\ncustomer 7 gets a new tier: the satellite grows from 264 to 265 rows and the old rows are untouched: True\nvault, tier bronze: gross 5688610, orders 1634\nvault, tier gold: gross 254540, orders 62\nvault, tier silver: gross 624800, orders 204\nvault, tier unknown: gross 129500, orders 100\nvault and star give the same answer: True\nthe question reads 4 tables with 3 joins in the vault, and 2 tables with 1 join in the star\none big table: 5000 rows, 18 columns (fact_sales has 10 columns)\nthe text of the region is stored 5000 times in the big table and 12 times in dim_store\nsales by region from the big table: 0 joins; from the star: 1 joins\nthe Central region is renamed Midwest: 4 rows change in dim_store, 998 rows change in the big table\nthe name of customer 7 is corrected: 1 row changes in dim_customer, 30 rows change in the big table",
  "tests.run": "python tests.py\nthe model as built: all 12 tests pass, 0 bad rows\ndouble load of orders 1 to 100: 3 of 12 tests fail: grain (250 bad rows), reconcile_rows (1 bad row), reconcile_gross (1 bad row)\nthe double load adds 250 rows and 346840 gross cents to the fact\nthe gift card row is deleted from dim_product: 1 of 12 tests fail: orphan_product (417 bad rows)\nrevenue by category with an inner join: 5029450, with a left join: 6697450, the source says 6697450\nthe store key is lost in 20 rows: 2 of 12 tests fail: null_keys (20 bad rows), orphan_store (20 bad rows)\na second current version is inserted for customer 5: 3 of 12 tests fail: one_current (1 bad row), overlap (1 bad row), gap (1 bad row)\nthe load stops at order 1900: 2 of 12 tests fail: reconcile_rows (1 bad row), reconcile_gross (1 bad row)\nduckdb with a primary key: Constraint Error: Duplicate key \"order_id: 1, line_no: 1\" violates primary key constraint.\nduckdb without a primary key: the table holds 2 rows, the grain test finds 1 repeated keys",
  "tool.versions": "python --version\nPython 3.13.18\n\npython -c \"import duckdb; print(duckdb.__version__)\"\n2.0.1"
 }
};
