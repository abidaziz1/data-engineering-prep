window.LAB = window.LAB || {};
LAB.real = {
 "counts": {
  "challenge": {
   "hits": 6,
   "quarantine": "[(5, 'amount_positive'), (7, 'status_known'), (9, 'amount_positive'), (13, 'amount_positive'), (15, 'amount_positive,status_known')]",
   "quarantined": 5,
   "results": "[('amount_positive', 'error', 4), ('status_known', 'error', 2), ('store_present', 'warn', 2)]",
   "rows": 40
  },
  "contract": {
   "bad_record_errors": "enum: 'done' is not one of ['completed', 'cancelled', 'refunded']; minimum: -5 is less than the minimum of 1",
   "ci_lines": [
    "the pull request changes brewline.orders from 1.2.0 to 1.3.0",
    "BREAKING | email is gone (dropped or renamed), and a consumer that reads it fails",
    "FAIL: a breaking change needs version 2.0.0, the pull request says 1.3.0"
   ],
   "ci_verdict": "FAIL: a breaking change needs version 2.0.0, the pull request says 1.3.0",
   "fields": 10,
   "injected_total": 283,
   "invalid": 110,
   "keywords": {
    "enum": 54,
    "minimum": 12,
    "pattern": 14,
    "type": 36
   },
   "name": "brewline.orders",
   "owner": "orders-team@brewline.example",
   "records": 2018,
   "seen_total": 110,
   "units_contract": 1,
   "units_schema_only": 0,
   "valid": 1908,
   "version": "1.2.0"
  },
  "feed": {
   "clean": 1695,
   "columns": [
    "order_id",
    "customer_id",
    "store_id",
    "channel",
    "status",
    "placed_at",
    "amount_cents",
    "currency",
    "email",
    "loaded_at"
   ],
   "days": 89,
   "defects": 283,
   "distinct": 1978,
   "kinds": 13,
   "loaded_at": "2026-04-01 06:00:00",
   "lost_day": "2026-02-14",
   "lost_orders": 22,
   "now": "2026-04-01 08:00:00",
   "payments": 1906,
   "rows": 2018,
   "truth": {
    "bad_email": 14,
    "duplicate": 40,
    "future": 9,
    "mismatch": 18,
    "negative": 12,
    "no_payment": 14,
    "null_customer": 30,
    "null_status": 6,
    "orphan_store": 25,
    "status_alias": 8,
    "status_case": 25,
    "status_space": 15,
    "unit_change": 67
   }
  },
  "gate": {
   "both": 0,
   "conserved": true,
   "drift_base": 1801,
   "drift_mean_before": 1214,
   "drift_mean_change": -50,
   "drift_mean_now": 612,
   "drift_now": 156,
   "flagged": 143,
   "half_day": "2026-02-15",
   "half_mean_with": 21.4,
   "half_mean_without": 22.1,
   "half_sd_with": 4.21,
   "half_sd_without": 0.46,
   "half_z_with": -2.5,
   "half_z_without": -24.4,
   "mutation_failing": 0,
   "mutation_rows": 516,
   "mutation_rules": 11,
   "no_gate_defective": 283,
   "no_gate_published": 2018,
   "psi_all": 1.516,
   "published": 1926,
   "quarantined": 92,
   "quarantined_share": 4.56,
   "repaired": 48,
   "staged": 2018,
   "trap_bad": 0,
   "trap_good": 2012,
   "trap_lost": 6,
   "unrepairable": 6,
   "volume_checked": 62,
   "volume_count": 0,
   "volume_day": "2026-02-14",
   "volume_flagged": 1,
   "volume_mean": 22.1,
   "volume_sd": 0.45,
   "volume_z": -49.4
  },
  "lineage": {
   "column_edges": 30,
   "event_columns": 3,
   "event_lines_full": 151,
   "models": 6,
   "notify": "if raw_orders.amount_cents changes: marketing-analytics (the weekly marketing email); analytics (daily_sales); analytics (fct_orders); data-platform (stg_orders); finance-analytics (the revenue dashboard)",
   "roots": [
    "store_scorecard.avg_order_cents comes from raw_orders.amount_cents",
    "customer_ltv.lifetime_cents comes from raw_orders.amount_cents"
   ],
   "table_edges": 8,
   "walk_same": true
  },
  "privacy": {
   "erase_after": {
    "customer_ltv": 1,
    "support_notes": 1
   },
   "erase_before": {
    "customer_ltv": 1,
    "customers_pii": 1,
    "raw_orders": 10,
    "support_notes": 3
   },
   "erase_final": "nothing found",
   "erase_notes": 2,
   "erase_orders": 10,
   "erase_pii": 1,
   "guesses": 1000,
   "join_email": 1839,
   "join_token": 1839,
   "k_left": 174,
   "k_removed": 5,
   "keyed_found": 0,
   "plain_found": 200,
   "plain_total": 200,
   "retention_after": 45,
   "retention_before": 59,
   "retention_deleted": 14,
   "token": "b540e45fd97e060b",
   "token_email": "customer17@mail.example",
   "token_other_key": "a345596f92c39b34"
  },
  "profile": {
   "calendar_gaps": 1,
   "count_distinct": 1978,
   "count_email": 1853,
   "count_star": 2018,
   "defects": 283,
   "distinct": 1978,
   "first": "2026-01-01",
   "group_days": 89,
   "last": "2026-04-02",
   "not_in": 48,
   "not_in_null": 54,
   "rows": 2018,
   "unit_change": 67
  }
 },
 "files": {
  "brewfeed.py": "\"\"\"The made-up Brewline order feed of the data quality course, built in DuckDB from fixed rules (no random numbers) with defects of a known size put in on purpose.\n\nTables: stores, raw_orders (what the feed delivered), raw_payments (what the payment system says), feeds (when each feed last loaded) and truth.\n`truth` lists which order carries which defect. The checks of the course never read it: a program reads it at the end, to say how many of the\ninjected defects a check found, and how many it missed. Run this file to print what the feed holds.\"\"\"\nimport datetime as dt\n\nimport duckdb\n\nLOADED_AT = dt.datetime(2026, 4, 1, 6, 0, 0)     # the batch that this feed was loaded in\nNOW = dt.datetime(2026, 4, 1, 8, 0, 0)            # the clock of every freshness check\nDRIFT_FROM = dt.datetime(2026, 3, 25)             # from this day the web app sends dollars instead of cents\nMISSING_DAY = dt.date(2026, 2, 14)                # the day that the feed never delivered\n\nSTORES = [(1, 'Boston', 'East'), (2, 'Philadelphia', 'East'), (3, 'New York', 'East'), (4, 'Washington', 'East'), (5, 'Chicago', 'Central'), (6, 'Minneapolis', 'Central'),\n          (7, 'Dallas', 'Central'), (8, 'Austin', 'Central'), (9, 'Seattle', 'West'), (10, 'Portland', 'West'), (11, 'San Francisco', 'West'), (12, 'Los Angeles', 'West')]\n\n\ndef clean_rows():\n    \"\"\"2,000 orders in 90 days. A guest (no customer) is allowed in the store channel only.\"\"\"\n    rows = []\n    for i in range(1, 2001):\n        channel = ('app', 'store', 'web')[i % 3]\n        customer = None if (channel == 'store' and i % 5 == 0) else 1 + (i * 13) % 200\n        placed = dt.datetime(2026, 1, 1) + dt.timedelta(days=(i * 37) % 90, hours=6 + (i * 5 + i // 7) % 14, minutes=(i * 11) % 60)\n        rows.append({'order_id': i, 'customer_id': customer, 'store_id': 1 + (i * 7) % 12, 'channel': channel,\n                     'status': 'cancelled' if i % 25 == 0 else 'refunded' if i % 40 == 0 else 'completed', 'placed_at': placed,\n                     'amount_cents': 400 + (i * 97) % 1400 + (1000 if i % 10 == 0 else 0), 'currency': 'USD',\n                     'email': None if customer is None else 'customer%d@mail.example' % customer, 'loaded_at': LOADED_AT})\n    return rows\n\n\ndef pick(pool, n, k, p, taken):\n    \"\"\"n order ids from the pool, in the order of (id * k) % p, skipping the ids that already carry a defect.\"\"\"\n    out = []\n    for i in sorted(pool, key=lambda i: ((i * k) % p, i)):\n        if i not in taken:\n            out.append(i)\n            taken.add(i)\n            if len(out) == n:\n                break\n    return out\n\n\ndef build():\n    con = duckdb.connect(':memory:')\n    con.execute('CREATE TABLE stores (store_id INTEGER, city VARCHAR, region VARCHAR)')\n    con.executemany('INSERT INTO stores VALUES (?, ?, ?)', STORES)\n\n    rows = clean_rows()\n    pay = {r['order_id']: r['amount_cents'] for r in rows if r['status'] != 'cancelled'}      # the payment system knows every paid order\n    gone = [r['order_id'] for r in rows if r['placed_at'].date() == MISSING_DAY]              # the feed lost a whole day, the payment system did not\n    rows = [r for r in rows if r['order_id'] not in gone]\n    by = {r['order_id']: r for r in rows}\n    truth, taken = [], set()\n\n    def mark(ids, defect):\n        truth.extend((i, defect) for i in ids)\n\n    drift = [r['order_id'] for r in rows if r['channel'] == 'web' and r['placed_at'] >= DRIFT_FROM]\n    taken.update(drift)\n    for i in drift:                                   # a unit change that every rule of range lets through: dollars where cents were\n        by[i]['amount_cents'] = max(1, by[i]['amount_cents'] // 100)\n    mark(drift, 'unit_change')\n    completed = [i for i, r in by.items() if r['status'] == 'completed']\n\n    ids = pick([i for i, r in by.items() if r['channel'] != 'store'], 30, 31, 1009, taken)\n    for i in ids:\n        by[i]['customer_id'], by[i]['email'] = None, None\n    mark(ids, 'null_customer')\n    ids = pick(list(by), 6, 17, 1013, taken)\n    for i in ids:\n        by[i]['status'] = None\n    mark(ids, 'null_status')\n    ids = pick(completed, 25, 43, 1019, taken)\n    for i in ids:\n        by[i]['status'] = 'COMPLETED'\n    mark(ids, 'status_case')\n    ids = pick(completed, 15, 47, 1021, taken)\n    for i in ids:\n        by[i]['status'] = 'Completed '\n    mark(ids, 'status_space')\n    ids = pick(completed, 8, 53, 1031, taken)\n    for i in ids:\n        by[i]['status'] = 'done'\n    mark(ids, 'status_alias')\n    ids = pick(list(by), 12, 59, 1033, taken)\n    for i in ids:\n        by[i]['amount_cents'] = -by[i]['amount_cents']\n    mark(ids, 'negative')\n    ids = pick(list(by), 9, 61, 1039, taken)\n    for k, i in enumerate(ids):\n        by[i]['placed_at'] = LOADED_AT + dt.timedelta(hours=3 + 3 * k)\n    mark(ids, 'future')\n    ids = pick([i for i, r in by.items() if r['email']], 14, 67, 1049, taken)\n    for k, i in enumerate(ids):\n        by[i]['email'] = by[i]['email'].replace('@', '') if k % 2 == 0 else 'n/a'\n    mark(ids, 'bad_email')\n    ids = pick(list(by), 25, 71, 1051, taken)\n    for i in ids:\n        by[i]['store_id'] = 99\n    mark(ids, 'orphan_store')\n    ids = pick(completed, 18, 73, 1061, taken)\n    for k, i in enumerate(ids):\n        pay[i] = by[i]['amount_cents'] + 25 * (1 + k % 5)\n    mark(ids, 'mismatch')\n    ids = pick(completed, 14, 79, 1063, taken)\n    for i in ids:\n        del pay[i]\n    mark(ids, 'no_payment')\n    ids = pick(completed, 40, 83, 1069, taken)\n    mark(ids, 'duplicate')\n\n    out = [dict(r) for r in rows]\n    for i in ids:                                     # the retry delivered the same order a second time, ten minutes later\n        r = dict(by[i])\n        r['loaded_at'] = LOADED_AT + dt.timedelta(minutes=10)\n        out.append(r)\n    out.sort(key=lambda r: (r['order_id'], r['loaded_at']))\n\n    cols = ['order_id', 'customer_id', 'store_id', 'channel', 'status', 'placed_at', 'amount_cents', 'currency', 'email', 'loaded_at']\n    con.execute('CREATE TABLE raw_orders (order_id BIGINT, customer_id INTEGER, store_id INTEGER, channel VARCHAR, status VARCHAR, placed_at TIMESTAMP, amount_cents BIGINT, currency VARCHAR, email VARCHAR, loaded_at TIMESTAMP)')\n    con.executemany('INSERT INTO raw_orders VALUES (?,?,?,?,?,?,?,?,?,?)', [[r[c] for c in cols] for r in out])\n    con.execute('CREATE TABLE raw_payments (order_id BIGINT, paid_cents BIGINT, paid_at TIMESTAMP)')\n    orig = {r['order_id']: r['placed_at'] for r in clean_rows()}\n    con.executemany('INSERT INTO raw_payments VALUES (?,?,?)', [[i, c, orig[i] + dt.timedelta(minutes=2)] for i, c in sorted(pay.items())])\n    con.execute('CREATE TABLE feeds (feed VARCHAR, last_loaded_at TIMESTAMP, sla_hours INTEGER)')\n    con.executemany('INSERT INTO feeds VALUES (?,?,?)', [['orders', LOADED_AT, 24], ['payments', dt.datetime(2026, 3, 31, 3, 0, 0), 24]])\n    con.execute('CREATE TABLE truth (order_id BIGINT, defect VARCHAR)')\n    con.executemany('INSERT INTO truth VALUES (?,?)', truth)\n    con.execute('CREATE TABLE lost_days (order_id BIGINT)')\n    con.executemany('INSERT INTO lost_days VALUES (?)', [(i,) for i in gone])\n    return con\n\n\nif __name__ == '__main__':\n    con = build()\n    one = lambda q: con.execute(q).fetchone()[0]\n    print('raw_orders: %d rows, %d distinct order_id, columns: %s' % (one('SELECT count(*) FROM raw_orders'), one('SELECT count(DISTINCT order_id) FROM raw_orders'),\n                                                                     ', '.join(c[0] for c in con.execute('DESCRIBE raw_orders').fetchall())))\n    print('raw_payments: %d rows' % one('SELECT count(*) FROM raw_payments'))\n    print('days in the feed: %d of 90 (the feed never delivered %s: %d orders)' % (one('SELECT count(DISTINCT CAST(placed_at AS DATE)) FROM raw_orders WHERE placed_at < TIMESTAMP \\'2026-04-01\\''), MISSING_DAY, one('SELECT count(*) FROM lost_days')))\n    print('the clean part of the feed: %d orders' % one('SELECT count(*) FROM raw_orders WHERE order_id NOT IN (SELECT order_id FROM truth)'))\n    for d, n in con.execute('SELECT defect, count(*) FROM truth GROUP BY 1 ORDER BY 2 DESC, 1').fetchall():\n        print('truth: %s %d' % (d, n))\n    print('loaded at %s, the clock of the checks is %s' % (LOADED_AT, NOW))\n",
  "challenge.py": "\"\"\"The coding round of the data quality course: write a gate. Given a table and a list of rules, split the rows into an ok table and a quarantine table, count what each rule found, and stop the run\nwhen too many rows are bad. The checker does not read your code. It works out the right answer in plain Python from the rows and compares. It also runs four broken solutions on purpose.\"\"\"\nimport duckdb\n\n\nclass GateStop(Exception):\n    \"\"\"Raised when the share of quarantined rows is above stop_share.\"\"\"\n\n\n# ---- the solution ------------------------------------------------------------------------------------------------------------------------------------\ndef run_gate(con, table, rules, stop_share):\n    \"\"\"rules: (name, severity, SQL that is true for a bad row). A NULL answer counts as bad.\n    Makes <table>_ok (no error rule failed) and <table>_quarantine (an error rule failed, plus a column reasons).\n    Returns [(name, severity, failing rows)] and raises GateStop when more than stop_share of the rows are quarantined.\"\"\"\n    flags = ', '.join('coalesce(%s, true) AS f%d' % (sql, i) for i, (name, sev, sql) in enumerate(rules))\n    con.execute('CREATE OR REPLACE TEMP TABLE _flags AS SELECT *, %s FROM %s' % (flags, table))\n    errors = [i for i, r in enumerate(rules) if r[1] == 'error']\n    bad = ' OR '.join('f%d' % i for i in errors) or 'false'\n    cols = ', '.join(c[0] for c in con.execute('DESCRIBE %s' % table).fetchall())\n    why = ', '.join(\"CASE WHEN f%d THEN '%s' END\" % (i, rules[i][0]) for i in errors)\n    con.execute('CREATE OR REPLACE TABLE %s_ok AS SELECT %s FROM _flags WHERE NOT (%s)' % (table, cols, bad))\n    con.execute(\"CREATE OR REPLACE TABLE %s_quarantine AS SELECT %s, concat_ws(',', %s) AS reasons FROM _flags WHERE %s\" % (table, cols, why, bad))\n    results = [(name, sev, con.execute('SELECT count(*) FROM _flags WHERE f%d' % i).fetchone()[0]) for i, (name, sev, sql) in enumerate(rules)]\n    total, out = con.execute('SELECT count(*) FROM %s' % table).fetchone()[0], con.execute('SELECT count(*) FROM %s_quarantine' % table).fetchone()[0]\n    if total and out / total > stop_share:\n        raise GateStop('%d of %d rows quarantined' % (out, total))\n    return results\n# ---- end of the solution\n\n\n# ---- the checker -------------------------------------------------------------------------------------------------------------------------------------\nRULES = [('amount_positive', 'error', 'amount <= 0'), ('status_known', 'error', \"status NOT IN ('paid', 'void')\"), ('store_present', 'warn', 'store IS NULL')]\nPY = {'amount_positive': lambda r: r['amount'] is None or r['amount'] <= 0, 'status_known': lambda r: r['status'] is None or r['status'] not in ('paid', 'void'), 'store_present': lambda r: r['store'] is None}\n\n\ndef rows():\n    out = []\n    for i in range(1, 41):\n        out.append({'id': i, 'amount': None if i == 5 else 0 if i in (9, 15) else -3 if i == 13 else 100 + i,\n                    'status': None if i == 7 else 'void' if i == 11 else 'refund?' if i == 15 else 'paid', 'store': None if i in (9, 21) else 1 + i % 3})\n    return out\n\n\ndef fresh():\n    con = duckdb.connect(':memory:')\n    con.execute('CREATE TABLE orders_in (id INTEGER, amount INTEGER, status VARCHAR, store INTEGER)')\n    con.executemany('INSERT INTO orders_in VALUES (?, ?, ?, ?)', [(r['id'], r['amount'], r['status'], r['store']) for r in rows()])\n    return con\n\n\ndef expected():\n    data = rows()\n    quarantined = {r['id']: ','.join(n for n, s, _ in RULES if s == 'error' and PY[n](r)) for r in data if any(s == 'error' and PY[n](r) for n, s, _ in RULES)}\n    return [(n, s, sum(1 for r in data if PY[n](r))) for n, s, _ in RULES], quarantined, {r['id'] for r in data} - set(quarantined)\n\n\ndef check(fn):\n    \"\"\"Run fn on the table and compare with the answer in plain Python. Returns a list of (what was checked, None when it is right, or what went wrong).\"\"\"\n    want_results, want_q, want_ok = expected()\n    con = fresh()\n    out = []\n    try:\n        got = fn(con, 'orders_in', RULES, 0.14)\n        out.append(('the results of the three rules', None if [tuple(x) for x in got] == want_results else 'got %s, want %s' % (got, want_results)))\n    except Exception as e:\n        return [('the run with a stop share of 14%', 'raised %s: %s' % (type(e).__name__, e))]\n    ok = {r[0] for r in con.execute('SELECT id FROM orders_in_ok').fetchall()}\n    q = {r[0]: r[1] for r in con.execute('SELECT id, reasons FROM orders_in_quarantine').fetchall()}\n    n_ok, n_q = con.execute('SELECT count(*) FROM orders_in_ok').fetchone()[0], con.execute('SELECT count(*) FROM orders_in_quarantine').fetchone()[0]\n    out.append(('every row lands in exactly one table', None if n_ok + n_q == 40 and ok | set(q) == set(range(1, 41)) and not ok & set(q) else '%d in ok, %d in quarantine, %d rows missing' % (n_ok, n_q, 40 - len(ok | set(q)))))\n    out.append(('only the rows of an error rule are quarantined', None if set(q) == set(want_q) else 'quarantined %s, want %s' % (sorted(q), sorted(want_q))))\n    out.append(('a row that fails a warning only stays in ok', None if 21 in ok else 'row 21 is not in ok'))\n    out.append(('the reasons name every error rule that failed', None if q == want_q else 'reasons %s, want %s' % ({k: q[k] for k in sorted(q)}, want_q)))\n    try:\n        fn(fresh(), 'orders_in', RULES, 0.10)\n        out.append(('12.5% quarantined stops a gate that allows 10%', 'the run did not stop'))\n    except GateStop:\n        out.append(('12.5% quarantined stops a gate that allows 10%', None))\n    except Exception as e:\n        out.append(('12.5% quarantined stops a gate that allows 10%', 'raised %s' % type(e).__name__))\n    con2 = fresh()\n    fn(con2, 'orders_in', RULES, 0.14)\n    n1 = con2.execute('SELECT count(*) FROM orders_in_quarantine').fetchone()[0]\n    fn(con2, 'orders_in', RULES, 0.14)\n    out.append(('a second run gives the same tables', None if n1 == con2.execute('SELECT count(*) FROM orders_in_quarantine').fetchone()[0] == len(want_q) else 'the second run changed the quarantine'))\n    return out\n\n\n# ---- four wrong solutions ---------------------------------------------------------------------------------------------------------------------------\ndef wrong_not_null_safe(con, table, rules, stop_share):\n    \"\"\"Looks fine. The rule says NOT (amount <= 0), and for a NULL amount that is unknown, so the row lands in neither table.\"\"\"\n    errors = [r for r in rules if r[1] == 'error']\n    bad = ' OR '.join('(%s)' % r[2] for r in errors)\n    cols = ', '.join(c[0] for c in con.execute('DESCRIBE %s' % table).fetchall())\n    con.execute('CREATE OR REPLACE TABLE %s_ok AS SELECT %s FROM %s WHERE NOT (%s)' % (table, cols, table, bad))\n    con.execute(\"CREATE OR REPLACE TABLE %s_quarantine AS SELECT %s, '' AS reasons FROM %s WHERE %s\" % (table, cols, table, bad))\n    return [(n, s, con.execute('SELECT count(*) FROM %s WHERE coalesce(%s, true)' % (table, sql)).fetchone()[0]) for n, s, sql in rules]\n\n\ndef wrong_one_row_per_rule(con, table, rules, stop_share):\n    \"\"\"Writes a row to the quarantine for every rule that failed, so a row that fails two rules is there twice.\"\"\"\n    run_gate(con, table, rules, 1.0)\n    con.execute('DELETE FROM %s_quarantine' % table)\n    cols = ', '.join(c[0] for c in con.execute('DESCRIBE %s' % table).fetchall())\n    for n, s, sql in rules:\n        if s == 'error':\n            con.execute(\"INSERT INTO %s_quarantine SELECT %s, '%s' FROM %s WHERE coalesce(%s, true)\" % (table, cols, n, table, sql))\n    return [(n, s, con.execute('SELECT count(*) FROM %s WHERE coalesce(%s, true)' % (table, sql)).fetchone()[0]) for n, s, sql in rules]\n\n\ndef wrong_warnings_quarantined(con, table, rules, stop_share):\n    \"\"\"Treats a warning like an error.\"\"\"\n    return run_gate(con, table, [(n, 'error', sql) for n, s, sql in rules], stop_share)\n\n\ndef wrong_stop_on_hits(con, table, rules, stop_share):\n    \"\"\"Compares the number of failed rules, not the number of bad rows, with the stop share. Row 15 fails two rules and is counted twice.\"\"\"\n    res = run_gate(con, table, rules, 1.0)\n    total = con.execute('SELECT count(*) FROM %s' % table).fetchone()[0]\n    if sum(n for name, sev, n in res if sev == 'error') / total > stop_share:\n        raise GateStop('too many hits')\n    return res\n\n\nif __name__ == '__main__':\n    want_results, want_q, want_ok = expected()\n    print('data: 40 rows, %d of them fail an error rule (%.1f%%), %d fail a warning only, %d rule hits on error rules' % (len(want_q), 100.0 * len(want_q) / 40, sum(1 for i in want_ok if PY['store_present'](rows()[i - 1])), sum(n for name, s, n in want_results if s == 'error')))\n    for what, why in check(run_gate):\n        print('check: %s | %s' % (what, 'pass' if why is None else 'FAIL: ' + why))\n    for fn in (wrong_not_null_safe, wrong_one_row_per_rule, wrong_warnings_quarantined, wrong_stop_on_hits):\n        bad = [(w, y) for w, y in check(fn) if y]\n        print('control: %s | %s' % (fn.__name__.replace('wrong_', '').replace('_', ' '), 'FAIL: ' + bad[0][0] + ': ' + bad[0][1] if bad else 'passed, and it should not have'))\n    con = fresh()\n    res = run_gate(con, 'orders_in', RULES, 0.14)\n    print('result: %s' % res)\n    print('quarantine: %s' % con.execute('SELECT id, reasons FROM orders_in_quarantine ORDER BY id').fetchall())\n",
  "contract.py": "\"\"\"Mission 3: a data contract. The contract of the orders feed is a YAML file. This program turns its fields into a JSON Schema, validates every row of the feed, says which of the\ninjected defects a schema can see, and then classifies thirteen changes of the contract as safe, a warning or breaking, and names the consumers that a change would break.\"\"\"\nimport copy\nimport pathlib\n\nimport yaml\nfrom jsonschema import Draft202012Validator\n\nfrom brewfeed import build\n\nHERE = pathlib.Path(__file__).resolve().parent\ncontract = yaml.safe_load((HERE / 'orders.contract.yaml').read_text())\n\n\ndef to_schema(c):\n    \"\"\"The part of a contract that a validator can check one record at a time.\"\"\"\n    props, rules = {}, []\n    for name, f in c['fields'].items():\n        p = {'type': [f['type'], 'null'] if f.get('nullable') else f['type']}\n        p.update({k: f[k] for k in ('enum', 'minimum', 'pattern', 'const') if k in f})\n        props[name] = p\n        for col, vals in f.get('required_when', {}).items():       # if the channel is app or web, the customer must be there\n            rules.append({'if': {'properties': {col: {'enum': vals}}, 'required': [col]}, 'then': {'properties': {name: {'type': f['type']}}}})\n    return {'$schema': 'https://json-schema.org/draft/2020-12/schema', 'type': 'object', 'required': list(props), 'properties': props, 'additionalProperties': False, 'allOf': rules}\n\n\nschema = to_schema(contract)\nDraft202012Validator.check_schema(schema)\nvalidator = Draft202012Validator(schema)\nprint('contract: %s %s | owner %s | %d fields | primary key %s | consumers %s' % (contract['name'], contract['version'], contract['owner'], len(contract['fields']), ', '.join(contract['primary_key']), ', '.join(contract['consumers'])))\n\n# ---- validate the feed, one record at a time -------------------------------------------------------------------------------------------------------------\ncon = build()\ncols = [c[0] for c in con.execute('DESCRIBE raw_orders').fetchall()]\niso = lambda v: v.strftime('%Y-%m-%dT%H:%M:%S') if hasattr(v, 'strftime') else v\nrecords = [dict(zip(cols, [iso(v) for v in row])) for row in con.execute('SELECT * FROM raw_orders ORDER BY order_id, loaded_at').fetchall()]\nfailed, keywords = {}, {}\nfor rec in records:\n    kws = sorted({e.validator for e in validator.iter_errors(rec)})\n    if kws:\n        failed.setdefault(rec['order_id'], set()).update(kws)\n        for k in kws:\n            keywords[k] = keywords.get(k, 0) + 1\nprint('schema: %d of %d records are valid, %d fail | keywords that failed: %s' % (len(records) - sum(1 for r in records if r['order_id'] in failed), len(records), sum(1 for r in records if r['order_id'] in failed),\n                                                                                  ', '.join('%s %d' % kv for kv in sorted(keywords.items()))))\nNEEDS = {'null_customer': 'the record itself', 'null_status': 'the record itself', 'status_case': 'the record itself', 'status_space': 'the record itself', 'status_alias': 'the record itself',\n         'negative': 'the record itself', 'bad_email': 'the record itself', 'orphan_store': 'another table', 'future': 'two fields compared', 'duplicate': 'another row',\n         'mismatch': 'another system', 'no_payment': 'another system', 'unit_change': 'the history of the data'}\nfor defect, n in con.execute('SELECT defect, count(*) FROM truth GROUP BY 1 ORDER BY 1').fetchall():\n    ids = {r[0] for r in con.execute(\"SELECT order_id FROM truth WHERE defect = '%s'\" % defect).fetchall()}\n    print('catches: %s | injected %d | seen by the schema %d | needs %s' % (defect, n, len(ids & set(failed)), NEEDS[defect]))\nsample = records[0]\nprint('example: a valid record %s' % {k: sample[k] for k in ('order_id', 'store_id', 'status', 'amount_cents')})\nbad = dict(sample, status='done', amount_cents=-5)\nprint('example: the same record with status done and amount -5 | errors: %s' % '; '.join(sorted('%s: %s' % (e.validator, e.message[:60]) for e in validator.iter_errors(bad))))\n\n# ---- change the contract: safe, a warning, or breaking ----------------------------------------------------------------------------------------------------\nRANK = {'safe': 0, 'warn': 1, 'breaking': 2}\n\n\ndef diff(old, new, units=True):\n    \"\"\"What changed between two contracts, for a consumer that was built against the old one. Each item: field, verdict, reason.\"\"\"\n    out, o, n = [], old['fields'], new['fields']\n    out += [(f, 'breaking', 'is gone (dropped or renamed), and a consumer that reads it fails') for f in o if f not in n]\n    out += [(f, 'safe', 'is new, and nobody reads it yet' + ('' if n[f].get('nullable') else ', and history needs a default')) for f in n if f not in o]\n    for f in o:\n        if f not in n:\n            continue\n        a, b = o[f], n[f]\n        if a['type'] != b['type']:\n            out.append((f, 'breaking', 'type changed from %s to %s' % (a['type'], b['type'])))\n        elif a.get('bits', 32) != b.get('bits', 32):\n            out.append((f, 'safe' if b.get('bits', 32) > a.get('bits', 32) else 'breaking', '%s from %d to %d bits' % ('widened' if b.get('bits', 32) > a.get('bits', 32) else 'narrowed', a.get('bits', 32), b.get('bits', 32))))\n        if a.get('nullable', False) != b.get('nullable', False):\n            out.append((f, 'safe' if a.get('nullable') else 'breaking', 'NULL is now %s' % ('not allowed' if a.get('nullable') else 'allowed, and a consumer may rely on a value')))\n        if set(b.get('enum', [])) - set(a.get('enum', [])):\n            out.append((f, 'warn', 'new value %s, and a consumer with a CASE over the values sees NULL' % ', '.join(sorted(set(b['enum']) - set(a['enum'])))))\n        if set(a.get('enum', [])) - set(b.get('enum', [])):\n            out.append((f, 'safe', 'value %s will not come any more' % ', '.join(sorted(set(a['enum']) - set(b['enum'])))))\n        if b.get('minimum', 0) > a.get('minimum', 0):\n            out.append((f, 'safe', 'the lowest value is higher now, %s' % b['minimum']))\n        if units and a.get('unit') != b.get('unit'):\n            out.append((f, 'breaking', 'the unit changed from %s to %s, and every number means something else' % (a.get('unit'), b.get('unit'))))\n    if old['primary_key'] != new['primary_key']:\n        out.append((','.join(new['primary_key']), 'breaking', 'the grain changed, from one row for each %s to one row for each %s' % (', '.join(old['primary_key']), ', '.join(new['primary_key']))))\n    return out\n\n\ndef edit(fn):\n    c = copy.deepcopy(contract)\n    fn(c)\n    return c\n\n\ndef drop(f):\n    return lambda c: c['fields'].pop(f)\n\n\ndef rename(f, g):\n    def go(c):\n        c['fields'] = {(g if k == f else k): v for k, v in c['fields'].items()}\n    return go\n\n\nCASES = [\n    ('add the optional column tip_cents', lambda c: c['fields'].update(tip_cents={'type': 'integer', 'nullable': True})),\n    ('add the required column region', lambda c: c['fields'].update(region={'type': 'string'})),\n    ('drop the column email', drop('email')),\n    ('rename amount_cents to amount', rename('amount_cents', 'amount')),\n    ('widen customer_id to 64 bits', lambda c: c['fields']['customer_id'].update(bits=64)),\n    ('narrow amount_cents to 32 bits', lambda c: c['fields']['amount_cents'].update(bits=32)),\n    ('change status from text to a number', lambda c: c['fields']['status'].update(type='integer')),\n    ('make customer_id required', lambda c: c['fields']['customer_id'].update(nullable=False)),\n    ('allow NULL in store_id', lambda c: c['fields']['store_id'].update(nullable=True)),\n    ('add the channel kiosk', lambda c: c['fields']['channel'].update(enum=['app', 'store', 'web', 'kiosk'])),\n    ('stop sending the channel web', lambda c: c['fields']['channel'].update(enum=['app', 'store'])),\n    ('send dollars instead of cents', lambda c: c['fields']['amount_cents'].update(unit='dollars')),\n    ('one row for each order line, not each order', lambda c: c.update(primary_key=['order_id', 'line_no'])),\n]\nfor title, fn in CASES:\n    new = edit(fn)\n    ch = diff(contract, new)\n    worst = max((v for _, v, _ in ch), key=lambda v: RANK[v], default='safe')\n    grain = contract['primary_key'] != new['primary_key']                       # a new grain changes the meaning of every row, for everybody\n    hit = sorted(who for who, cols_ in contract['consumers'].items() if grain or any(f in cols_ and v == 'breaking' for f, v, _ in ch))\n    print('change: %s | %s | %s | breaks %s' % (title, worst, '; '.join('%s %s' % (f, r) for f, v, r in ch), ', '.join(hit) or 'nobody'))\nunit_new = edit(CASES[11][1])\nprint('change: send dollars instead of cents, seen by a diff of the schema only | %d changes found, seen by the contract | %d' % (len(diff(contract, unit_new, units=False)), len(diff(contract, unit_new))))\n\n# ---- the version number and the check in the pull request --------------------------------------------------------------------------------------------------\nmajor, minor, patch = (int(x) for x in contract['version'].split('.'))\n\n\ndef next_version(ch):\n    worst = max((v for _, v, _ in ch), key=lambda v: RANK[v], default=None)\n    if worst == 'breaking':\n        return '%d.0.0' % (major + 1)\n    return '%d.%d.0' % (major, minor + 1) if ch else '%d.%d.%d' % (major, minor, patch + 1)\n\n\nfor title, fn in (CASES[0], CASES[2], CASES[9]):\n    print('version: %s | %s -> %s' % (title, contract['version'], next_version(diff(contract, edit(fn)))))\nproposed = edit(CASES[2][1])\nproposed['version'] = '1.3.0'\nfound = diff(contract, proposed)\nprint('ci: the pull request changes %s from %s to %s' % (contract['name'], contract['version'], proposed['version']))\nfor f, v, r in found:\n    print('ci: %s | %s %s' % (v.upper(), f, r))\nmajor_needed = next_version(found)\nprint('ci: %s' % ('FAIL: a breaking change needs version %s, the pull request says %s' % (major_needed, proposed['version']) if major_needed.split('.')[0] != proposed['version'].split('.')[0] else 'pass'))\n",
  "gate.py": "\"\"\"Mission 2: checks in a pipeline. Nine rules on the feed, a split of the rows into published and quarantined, a circuit breaker, and three checks of a whole run\n(volume, freshness, drift). The last part breaks a clean table one way at a time to see whether each rule notices. Nothing is timed.\"\"\"\nimport bisect\nimport math\nimport random\n\nfrom brewfeed import NOW, build\n\ncon = build()\none = lambda q: con.execute(q).fetchone()[0]\nOK_STATUS = \"('completed', 'cancelled', 'refunded')\"\nEMAIL = \"'^[^@\\\\s]+@[^@\\\\s]+\\\\.[^@\\\\s]+$'\"\n\n# ---- staging: repair what can be proved, then judge the rest ---------------------------------------------------------------------------------------------\nSTAGE = \"\"\"\nCREATE OR REPLACE TABLE %(t)s AS\nSELECT o.*, row_number() OVER (PARTITION BY o.order_id ORDER BY o.loaded_at) AS rn,\n       CASE WHEN lower(trim(o.status)) = 'done' THEN 'completed' ELSE lower(trim(o.status)) END AS status_clean,\n       p.paid_cents\nFROM %(raw)s o LEFT JOIN %(pay)s p USING (order_id)\"\"\"\n\n\ndef rules(payment='warn'):\n    \"\"\"name, severity, SQL that is true for a bad row. Every rule says what it does with a NULL.\"\"\"\n    return [\n        ('duplicate_order', 'error', 'rn > 1'),\n        ('amount_positive', 'error', 'amount_cents IS NULL OR amount_cents <= 0'),\n        ('status_known', 'error', 'status_clean IS NULL OR status_clean NOT IN ' + OK_STATUS),\n        ('not_in_future', 'error', 'placed_at > loaded_at'),\n        ('store_exists', 'error', 'store_id IS NULL OR store_id NOT IN (SELECT store_id FROM stores)'),\n        ('customer_present', 'warn', \"customer_id IS NULL AND channel <> 'store'\"),\n        ('email_format', 'warn', 'email IS NOT NULL AND NOT regexp_matches(email, %s)' % EMAIL),\n        ('amount_matches_payment', payment, 'paid_cents IS NOT NULL AND amount_cents <> paid_cents'),\n        ('payment_exists', 'warn', \"status_clean = 'completed' AND paid_cents IS NULL\"),\n    ]\n\n\ndef judge(table, payment='warn'):\n    \"\"\"One flag for each rule. coalesce(..., false) turns an unknown answer into a clear one. A row with an error flag is quarantined, a row with only a warning is flagged.\"\"\"\n    rs = rules(payment)\n    flags = ', '.join('coalesce(%s, false) AS f%d' % (sql, k) for k, (name, sev, sql) in enumerate(rs))\n    err = ' OR '.join('f%d' % k for k, r in enumerate(rs) if r[1] == 'error')\n    warn = ' OR '.join('f%d' % k for k, r in enumerate(rs) if r[1] == 'warn')\n    con.execute('CREATE OR REPLACE TABLE judged AS SELECT *, %s FROM %s' % (flags, table))\n    con.execute('ALTER TABLE judged ADD COLUMN quarantined BOOLEAN; ALTER TABLE judged ADD COLUMN flagged BOOLEAN; ALTER TABLE judged ADD COLUMN repaired BOOLEAN')\n    con.execute('UPDATE judged SET quarantined = (%s), flagged = (%s), repaired = (status IS DISTINCT FROM status_clean AND status_clean IN %s)' % (err, warn, OK_STATUS))\n    return rs\n\n\ncon.execute(STAGE % {'t': 'staged', 'raw': 'raw_orders', 'pay': 'raw_payments'})\nRS = judge('staged')\ntotal = one('SELECT count(*) FROM staged')\nprint('staged: %d rows, %d repaired (case, spaces, alias), %d rows left that cannot be repaired' % (total, one('SELECT count(*) FROM judged WHERE repaired'), one('SELECT count(*) FROM judged WHERE quarantined AND f2')))\nfor k, (name, sev, sql) in enumerate(RS):\n    n = one('SELECT count(*) FROM judged WHERE f%d' % k)\n    print('rule: %s | %s | failing %d | share %.2f%%' % (name, sev, n, 100.0 * n / total))\n\n# ---- the split: published, flagged and quarantined -------------------------------------------------------------------------------------------------------\ncon.execute('CREATE OR REPLACE TABLE published AS SELECT * FROM judged WHERE NOT quarantined')\nreasons = ', '.join(\"CASE WHEN f%d THEN '%s' END\" % (k, r[0]) for k, r in enumerate(RS) if r[1] == 'error')\ncon.execute('CREATE OR REPLACE TABLE quarantine AS SELECT *, concat_ws(\\',\\', %s) AS reasons FROM judged WHERE quarantined' % reasons)\npub, flg, qua = one('SELECT count(*) FROM published'), one('SELECT count(*) FROM published WHERE flagged'), one('SELECT count(*) FROM quarantine')\nprint('split: %d rows = %d published (%d of them flagged) + %d quarantined (%.2f%%)' % (total, pub, flg, qua, 100.0 * qua / total))\nprint('conservation: published + quarantined = staged: %s; a row in both tables: %d' % (pub + qua == total, one('SELECT count(*) FROM published p JOIN quarantine q ON p.order_id = q.order_id AND p.loaded_at = q.loaded_at')))\nfor why, n in con.execute('SELECT reasons, count(*) FROM quarantine GROUP BY 1 ORDER BY 2 DESC, 1').fetchall():\n    print('quarantine reason: %s | %d' % (why, n))\n# what the gate did with each kind of defect that was put in (a duplicate is judged by its second row)\nfor defect, q, rep, fl, un in con.execute(\"\"\"\n    SELECT t.defect, count(*) FILTER (WHERE j.quarantined), count(*) FILTER (WHERE NOT j.quarantined AND j.repaired),\n           count(*) FILTER (WHERE NOT j.quarantined AND NOT j.repaired AND j.flagged), count(*) FILTER (WHERE NOT j.quarantined AND NOT j.repaired AND NOT j.flagged)\n    FROM truth t JOIN judged j USING (order_id) WHERE t.defect <> 'duplicate' OR j.rn > 1 GROUP BY t.defect ORDER BY t.defect\"\"\").fetchall():\n    print('outcome: %s | injected %d | quarantined %d | repaired %d | flagged %d | published unseen %d' % (defect, q + rep + fl + un, q, rep, fl, un))\n# a NULL turns the opposite of a bad row into \"unknown\", and a row that is unknown lands in neither table\ngood_wrong = one('SELECT count(*) FROM staged WHERE NOT (status_clean NOT IN %s)' % OK_STATUS)\nbad_wrong = one('SELECT count(*) FROM staged WHERE status_clean NOT IN %s' % OK_STATUS)\nprint('trap: NOT (status_clean NOT IN ...) gives a good table of %d rows, status_clean NOT IN ... gives a bad table of %d rows, so %d of %d rows are in neither' % (good_wrong, bad_wrong, total - good_wrong - bad_wrong, total))\n\n# ---- the circuit breaker: stop, or publish what is clean ------------------------------------------------------------------------------------------------\ndefective = lambda: one(\"SELECT count(*) FROM published WHERE rn > 1 OR (order_id IN (SELECT order_id FROM truth WHERE defect <> 'duplicate') AND NOT repaired)\")\nfor payment in ('warn', 'error'):\n    judge('staged', payment)\n    con.execute('CREATE OR REPLACE TABLE published AS SELECT * FROM judged WHERE NOT quarantined')\n    q = one('SELECT count(*) FROM judged WHERE quarantined')\n    for stop in (0.01, 0.03, 0.05, 0.10):\n        stopped = q / total > stop\n        print('policy: payment rule %s | stop above %d%% | quarantined %d | share %.2f%% | decision %s | published %d | flagged %d | defective rows published %d' % (\n            payment, round(stop * 100), q, 100.0 * q / total, 'STOP' if stopped else 'PUBLISH', 0 if stopped else one('SELECT count(*) FROM published'),\n            0 if stopped else one('SELECT count(*) FROM published WHERE flagged'), 0 if stopped else defective()))\nraw_defective = one(\"SELECT count(*) FROM raw_orders WHERE order_id IN (SELECT order_id FROM truth WHERE defect <> 'duplicate')\") + one(\"SELECT count(*) FROM truth WHERE defect = 'duplicate'\")\nprint('policy: no gate | published %d | defective rows published %d' % (total, raw_defective))\njudge('staged', 'warn')\n\n# ---- a whole run: volume, freshness, drift ----------------------------------------------------------------------------------------------------------------\ndaily = con.execute(\"\"\"SELECT d::DATE, count(DISTINCT o.order_id) FROM generate_series(DATE '2026-01-01', DATE '2026-03-31', INTERVAL 1 DAY) t(d)\n                       LEFT JOIN raw_orders o ON CAST(o.placed_at AS DATE) = d::DATE GROUP BY 1 ORDER BY 1\"\"\").fetchall()\n\n\ndef mean_sd(xs):\n    m = sum(xs) / len(xs)\n    return m, math.sqrt(sum((x - m) ** 2 for x in xs) / (len(xs) - 1))\n\n\nhits = []\nfor k in range(28, len(daily)):                    # each day against the 28 days before it\n    m, sd = mean_sd([n for _, n in daily[k - 28:k]])\n    z = (daily[k][1] - m) / sd\n    if abs(z) > 3:\n        hits.append((str(daily[k][0]), daily[k][1], m, sd, z))\nprint('volume: days checked %d | days flagged %d | %s' % (len(daily) - 28, len(hits), '; '.join('%s count %d, mean %.1f, sd %.2f, z %.1f' % h for h in hits)))\nk15 = 1 + next(k for k, (d, n) in enumerate(daily) if n == 0)\nm1, sd1 = mean_sd([n for _, n in daily[k15 - 28:k15]])\nm2, sd2 = mean_sd([n for _, n in daily[k15 - 28:k15] if n > 0])\nprint('volume: a day with half the orders (11) on %s | baseline with the empty day: mean %.1f, sd %.2f, z %.1f | baseline without it: mean %.1f, sd %.2f, z %.1f' % (\n    daily[k15][0], m1, sd1, (11 - m1) / sd1, m2, sd2, (11 - m2) / sd2))\nfor feed, loaded, sla in con.execute('SELECT feed, last_loaded_at, sla_hours FROM feeds ORDER BY feed').fetchall():\n    lag = (NOW - loaded).total_seconds() / 3600\n    print('freshness: %s | lag %.1f hours | SLA %d | %s' % (feed, lag, sla, 'STOP' if lag > sla else 'ok'))\n\n\ndef psi(base, cur, bins=10):\n    \"\"\"Population stability index: the sum over the bins of (share now - share before) * ln(share now / share before). The bins are the quantiles of the baseline.\"\"\"\n    s = sorted(base)\n    edges = [s[len(s) * k // bins] for k in range(1, bins)]\n\n    def share(xs):\n        c = [0] * bins\n        for x in xs:\n            c[bisect.bisect_right(edges, x)] += 1\n        return [max(v / len(xs), 1e-4) for v in c]\n    b, c = share(base), share(cur)\n    return sum((cc - bb) * math.log(cc / bb) for bb, cc in zip(b, c))\n\n\nrows = con.execute(\"SELECT channel, CAST(placed_at AS DATE) >= DATE '2026-03-25' AS last_week, amount_cents FROM staged WHERE rn = 1 AND amount_cents > 0 AND placed_at <= loaded_at\").fetchall()\nbase = [r[2] for r in rows if not r[1]]\ncur = [r[2] for r in rows if r[1]]\nprint('drift: baseline %d orders before 2026-03-25, current %d orders from 2026-03-25' % (len(base), len(cur)))\nprint('drift: mean amount %.0f before, %.0f now (%.0f%%)' % (sum(base) / len(base), sum(cur) / len(cur), 100.0 * (sum(cur) / len(cur) / (sum(base) / len(base)) - 1)))\nprint('drift: PSI all orders %.3f' % psi(base, cur))\nfor ch in ('app', 'store', 'web'):\n    cb = [r[2] for r in rows if r[0] == ch and not r[1]]\n    cc = [r[2] for r in rows if r[0] == ch and r[1]]\n    print('drift: PSI channel %s %.3f | orders now %d | mean %.0f before, %.0f now' % (ch, psi(cb, cc, 5), len(cc), sum(cb) / len(cb), sum(cc) / len(cc)))\nprint('drift: rule of thumb: below 0.10 steady, 0.10 to 0.25 moderate, above 0.25 large')\n\n# ---- how large is a PSI when nothing changed? Cut a window of the size that was seen out of the baseline at random, and measure it ---------------------------------\nrng = random.Random(7)\n\n\ndef noise(values, size, bins, runs=2000):\n    \"\"\"The PSI of a random window of `size` orders against the rest of the baseline, `runs` times. Nothing changed between the two, so every value is chance.\"\"\"\n    got = []\n    for _ in range(runs):\n        s = values[:]\n        rng.shuffle(s)\n        got.append(psi(s[size:], s[:size], bins))\n    got.sort()\n    return sum(got) / runs, got[int(runs * 0.95)], 100.0 * sum(1 for v in got if v > 0.10) / runs\n\n\nfor name, ch in (('all orders', None), ('app', 'app'), ('store', 'store'), ('web', 'web')):\n    pool = sorted(r[2] for r in rows if not r[1] and (ch is None or r[0] == ch))      # sorted, so that the same seed gives the same shuffle whatever order the query returned\n    size = sum(1 for r in rows if r[1] and (ch is None or r[0] == ch))\n    m, p95, above = noise(pool, size, 10 if ch is None else 5)\n    print('drift: noise %s | a window of %d orders when nothing changed: mean PSI %.3f, 95th percentile %.3f, above 0.10 in %.0f%% of 2000 splits' % (name, size, m, p95, above))\n\n# ---- do the rules notice? Break a clean table one way at a time --------------------------------------------------------------------------------------------\ncon.execute(\"\"\"CREATE OR REPLACE TABLE clean AS SELECT * EXCLUDE (rn, status_clean, paid_cents) FROM staged\n               WHERE rn = 1 AND order_id NOT IN (SELECT order_id FROM truth) AND order_id <= 600\"\"\")\ncon.execute('CREATE OR REPLACE TABLE clean_pay AS SELECT * FROM raw_payments WHERE order_id IN (SELECT order_id FROM clean)')\nTARGET = one(\"SELECT min(order_id) FROM clean WHERE status = 'completed' AND order_id > 100 AND order_id IN (SELECT order_id FROM clean_pay)\")\nMUTATIONS = [      # rule, what is broken, the SQL that breaks one row of a copy of the clean table (m) or of its payments (p)\n    ('duplicate_order', 'the same order loaded twice', 'INSERT INTO m SELECT * REPLACE (loaded_at + INTERVAL 10 MINUTE AS loaded_at) FROM m WHERE order_id = %d'),\n    ('amount_positive', 'amount is -5', 'UPDATE m SET amount_cents = -5 WHERE order_id = %d'),\n    ('amount_positive', 'amount is 0', 'UPDATE m SET amount_cents = 0 WHERE order_id = %d'),\n    ('amount_positive', 'amount is NULL', 'UPDATE m SET amount_cents = NULL WHERE order_id = %d'),\n    ('status_known', 'status is Pending', \"UPDATE m SET status = 'Pending' WHERE order_id = %d\"),\n    ('status_known', 'status is NULL', 'UPDATE m SET status = NULL WHERE order_id = %d'),\n    ('not_in_future', 'placed one hour after the load', 'UPDATE m SET placed_at = loaded_at + INTERVAL 1 HOUR WHERE order_id = %d'),\n    ('store_exists', 'store 99', 'UPDATE m SET store_id = 99 WHERE order_id = %d'),\n    ('store_exists', 'store is NULL', 'UPDATE m SET store_id = NULL WHERE order_id = %d'),\n    ('customer_present', 'a web order without a customer', \"UPDATE m SET customer_id = NULL, channel = 'web' WHERE order_id = %d\"),\n    ('email_format', 'email is n/a', \"UPDATE m SET email = 'n/a' WHERE order_id = %d\"),\n    ('amount_matches_payment', 'amount is 1 cent off', 'UPDATE m SET amount_cents = amount_cents + 1 WHERE order_id = %d'),\n    ('payment_exists', 'the payment is missing', 'DELETE FROM p WHERE order_id = %d'),\n]\nCHECKS = {name: sql for name, sev, sql in rules()}\nCHECKS['amount_positive_weak'] = 'amount_cents < 0'                                   # the first version that somebody wrote\nCHECKS['status_known_weak'] = 'status_clean NOT IN ' + OK_STATUS                      # the second one\nscore = {name: [0, 0] for name in CHECKS}\n\n\ndef mutate(sql):\n    con.execute('CREATE OR REPLACE TABLE m AS SELECT * FROM clean')\n    con.execute('CREATE OR REPLACE TABLE p AS SELECT * FROM clean_pay')\n    if sql:\n        con.execute(sql % TARGET)\n    con.execute(STAGE % {'t': 'ms', 'raw': 'm', 'pay': 'p'})\n\n\nmutate(None)\nprint('mutation baseline: %d rows in the clean table, %d rules, rows failing any rule: %d' % (one('SELECT count(*) FROM ms'), len(CHECKS), sum(one('SELECT count(*) FROM ms WHERE coalesce(%s, false)' % c) for c in CHECKS.values())))\nfor rule, what, sql in MUTATIONS:\n    mutate(sql)\n    for name in (rule, rule + '_weak'):\n        if name in CHECKS:\n            hit = one('SELECT count(*) FROM ms WHERE coalesce(%s, false)' % CHECKS[name]) > 0\n            score[name][0] += hit\n            score[name][1] += 1\n            print('mutation: %s | %s | %s' % (name, what, 'caught' if hit else 'MISSED'))\nfor name, (hit, n) in score.items():\n    print('mutation score: %s | caught %d of %d' % (name, hit, n))\n",
  "lineage.py": "\"\"\"Mission 4: lineage and metadata. Six SQL models run on the Brewline feed. sqlglot reads them and says, for each output column, which columns it comes from.\nThe edges go into a table, a recursive query walks them in both directions, and one run of a model is written as an OpenLineage event. Nothing leaves this computer.\"\"\"\nimport json\nimport pathlib\n\nimport sqlglot\nfrom sqlglot import exp\nfrom sqlglot.lineage import lineage\nfrom openlineage.client.event_v2 import InputDataset, Job, OutputDataset, Run, RunEvent, RunState\nfrom openlineage.client.facet_v2 import column_lineage_dataset, job_type_job, schema_dataset\nfrom openlineage.client.serde import Serde\n\nfrom brewfeed import build\n\nHERE = pathlib.Path(__file__).resolve().parent\ncon = build()\n\n# ---- run the models in order ---------------------------------------------------------------------------------------------------------------------------\nmodels = {}\nfor f in sorted((HERE / 'models').glob('*.sql')):\n    sql = f.read_text()\n    name = f.stem.split('_', 1)[1]\n    con.execute(sql)\n    models[name] = sqlglot.parse_one(sql, dialect='duckdb').expression          # the SELECT inside CREATE TABLE ... AS\nprint('models: ran %d in order | %s' % (len(models), ', '.join('%s %d rows' % (m, con.execute('SELECT count(*) FROM %s' % m).fetchone()[0]) for m in models)))\n\n# ---- tables and columns: what each model reads -------------------------------------------------------------------------------------------------------------\ncolumns = lambda t: {r[0]: r[1] for r in con.execute('DESCRIBE %s' % t).fetchall()}\nschema = {t: columns(t) for t in ['raw_orders', 'raw_payments', 'stores'] + list(models)}\ntable_edges, col_edges = [], []\nfor dst, select in models.items():\n    for src in sorted({t.name for t in select.find_all(exp.Table)}):\n        table_edges.append((src, dst))\n        print('edge: %s <- %s' % (dst, src))\n    for out in select.named_selects:\n        node = lineage(out, select.sql(dialect='duckdb'), schema=schema, dialect='duckdb')\n        seen = set()\n        stack = [node]\n        while stack:\n            n = stack.pop()\n            if not n.downstream and isinstance(n.source, exp.Table):             # a leaf is a column of a real table\n                seen.add((n.source.name, n.name.split('.')[-1]))\n            stack.extend(n.downstream)\n        for sc in sorted(c for c in seen if c[1] != '*'):\n            col_edges.append((sc[0], sc[1], dst, out))\n            print('column: %s.%s <- %s.%s' % (dst, out, sc[0], sc[1]))\nprint('lineage: %d table edges, %d column edges' % (len(table_edges), len(col_edges)))\n\n# ---- walk the edges with a recursive query, in both directions ---------------------------------------------------------------------------------------------\ncon.execute('CREATE TABLE col_edges (src_table VARCHAR, src_col VARCHAR, dst_table VARCHAR, dst_col VARCHAR)')\ncon.executemany('INSERT INTO col_edges VALUES (?, ?, ?, ?)', col_edges)\nDOWN = \"\"\"WITH RECURSIVE walk(tbl, col, depth) AS (\n    SELECT '%s', '%s', 0\n    UNION ALL\n    SELECT e.dst_table, e.dst_col, w.depth + 1 FROM walk w JOIN col_edges e ON e.src_table = w.tbl AND e.src_col = w.col\n) SELECT tbl, col, min(depth) FROM walk WHERE depth > 0 GROUP BY 1, 2 ORDER BY 3, 1, 2\"\"\"\nUP = \"\"\"WITH RECURSIVE walk(tbl, col, depth) AS (\n    SELECT '%s', '%s', 0\n    UNION ALL\n    SELECT e.src_table, e.src_col, w.depth + 1 FROM walk w JOIN col_edges e ON e.dst_table = w.tbl AND e.dst_col = w.col\n) SELECT tbl, col, min(depth) FROM walk WHERE depth > 0 GROUP BY 1, 2 ORDER BY 3, 1, 2\"\"\"\n\n\ndef bfs(start, forward=True):\n    \"\"\"The same walk in plain Python, to check the query.\"\"\"\n    out, frontier, depth = {}, {start}, 0\n    while frontier:\n        depth += 1\n        nxt = set()\n        for tbl, col in frontier:\n            for a, b, c, d in col_edges:\n                if forward and (a, b) == (tbl, col):\n                    nxt.add((c, d))\n                if not forward and (c, d) == (tbl, col):\n                    nxt.add((a, b))\n        frontier = {x for x in nxt if x not in out}\n        out.update({x: depth for x in frontier})\n    return out\n\n\ndef table_reach(src):\n    \"\"\"What a tool that knows only tables would say: everything that is downstream of the table.\"\"\"\n    out, frontier = set(), {src}\n    while frontier:\n        frontier = {d for s, d in table_edges if s in frontier} - out\n        out |= frontier\n    return out\n\n\nfor col in ('amount_cents', 'customer_id', 'email', 'channel'):\n    rows = con.execute(DOWN % ('raw_orders', col)).fetchall()\n    assert {(t, c): d for t, c, d in rows} == bfs(('raw_orders', col))\n    print('impact: raw_orders.%s | tables a table-level tool would warn about %d | columns that really use it %d | in %d tables' % (col, len(table_reach('raw_orders')), len(rows), len({r[0] for r in rows})))\n    for t, c, d in rows:\n        print('reach: raw_orders.%s | %d hop%s | %s.%s' % (col, d, '' if d == 1 else 's', t, c))\nfor col in ('avg_order_cents', 'lifetime_cents'):\n    target = 'store_scorecard' if col == 'avg_order_cents' else 'customer_ltv'\n    rows = con.execute(UP % (target, col)).fetchall()\n    assert {(t, c): d for t, c, d in rows} == bfs((target, col), forward=False)\n    print('root: %s.%s comes from %s' % (target, col, ', '.join('%s.%s' % (t, c) for t, c, d in rows if t.startswith('raw_') or t == 'stores')))\nprint('walk: the recursive query and a walk in Python found the same columns: True')\n\n# ---- who to tell: the owners and the dashboards that sit on the tables -------------------------------------------------------------------------------------------\nOWNERS = {'raw_orders': 'orders-team', 'raw_payments': 'payments-team', 'stg_orders': 'data-platform', 'stg_payments': 'data-platform', 'fct_orders': 'analytics',\n          'daily_sales': 'analytics', 'store_scorecard': 'finance-analytics', 'customer_ltv': 'marketing-analytics'}\nUSED_BY = {'store_scorecard': 'the revenue dashboard', 'customer_ltv': 'the weekly marketing email'}\nhit = sorted({r[0] for r in con.execute(DOWN % ('raw_orders', 'amount_cents')).fetchall()})\nprint('notify: if raw_orders.amount_cents changes: %s' % '; '.join('%s (%s)' % (OWNERS[t], USED_BY.get(t, t)) for t in hit))\n\n# ---- one run of one model, as an OpenLineage event ---------------------------------------------------------------------------------------------------------------------\nNS = 'duckdb://brewline'\nins = [InputDataset(namespace=NS, name='fct_orders', facets={'schema': schema_dataset.SchemaDatasetFacet(fields=[schema_dataset.SchemaDatasetFacetFields(name=c, type=t) for c, t in schema['fct_orders'].items()])})]\nfields = {}\nfor a, b, c, d in col_edges:\n    if c == 'daily_sales':\n        fields.setdefault(d, []).append(column_lineage_dataset.InputField(namespace=NS, name=a, field=b))\nfacet = column_lineage_dataset.ColumnLineageDatasetFacet(fields={k: column_lineage_dataset.Fields(inputFields=v, transformationType='AGGREGATION' if k in ('orders', 'revenue_cents') else 'IDENTITY', transformationDescription='') for k, v in fields.items()})\nouts = [OutputDataset(namespace=NS, name='daily_sales', facets={'schema': schema_dataset.SchemaDatasetFacet(fields=[schema_dataset.SchemaDatasetFacetFields(name=c, type=t) for c, t in schema['daily_sales'].items()]), 'columnLineage': facet})]\nevent = RunEvent(eventType=RunState.COMPLETE, eventTime='2026-04-01T06:30:00+00:00', run=Run(runId='0192a000-0000-7000-8000-000000000001'),\n                 job=Job(namespace='brewline', name='daily_sales', facets={'jobType': job_type_job.JobTypeJobFacet(processingType='BATCH', integration='DUCKDB', jobType='QUERY')}),\n                 inputs=ins, outputs=outs, producer='https://brewline.example/quality-course')\n\n\ndef trim(x):\n    if isinstance(x, dict):\n        out = {k: trim(v) for k, v in x.items() if k not in ('_producer', '_schemaURL', 'schemaURL', 'inputFacets', 'outputFacets', 'schema')}\n        return {k: v for k, v in out.items() if v not in ([], {}, '')}\n    return [trim(i) for i in x] if isinstance(x, list) else x\n\n\ndoc = trim(json.loads(Serde.to_json(event)))\nfull = len(json.dumps(json.loads(Serde.to_json(event)), indent=2, sort_keys=True).split('\\n'))\nprint('openlineage: the event that says the job daily_sales finished. The full event has %d lines; the fields _producer, _schemaURL, the schema facets and the empty fields are left out here' % full)\nprint(json.dumps(doc, indent=2, sort_keys=True))\nprint('openlineage: eventType %s, %d input, %d output, %d output columns with lineage (orders is count(*), it reads no column)' % (doc['eventType'], len(doc['inputs']), len(doc['outputs']), len(doc['outputs'][0]['facets']['columnLineage']['fields'])))\n",
  "models/1_stg_orders.sql": "-- one row for each order: the first copy that arrived, with the status in lower case and the day of the order\nCREATE OR REPLACE TABLE stg_orders AS\nSELECT order_id, customer_id, store_id, lower(trim(status)) AS status, placed_at, CAST(placed_at AS DATE) AS order_date, amount_cents\nFROM raw_orders\nQUALIFY row_number() OVER (PARTITION BY order_id ORDER BY loaded_at) = 1;\n",
  "models/2_stg_payments.sql": "-- what the payment system says, with no change\nCREATE OR REPLACE TABLE stg_payments AS\nSELECT order_id, paid_cents, paid_at\nFROM raw_payments;\n",
  "models/3_fct_orders.sql": "-- an order next to its payment, and the cents that are not paid\nCREATE OR REPLACE TABLE fct_orders AS\nSELECT o.order_id, o.store_id, o.order_date, o.status, o.amount_cents, p.paid_cents, o.amount_cents - coalesce(p.paid_cents, 0) AS unpaid_cents\nFROM stg_orders o\nLEFT JOIN stg_payments p USING (order_id);\n",
  "models/4_daily_sales.sql": "-- the sales of each store and day, completed orders only\nCREATE OR REPLACE TABLE daily_sales AS\nSELECT order_date, store_id, count(*) AS orders, sum(amount_cents) AS revenue_cents\nFROM fct_orders\nWHERE status = 'completed'\nGROUP BY order_date, store_id;\n",
  "models/5_store_scorecard.sql": "-- the table behind the revenue dashboard\nCREATE OR REPLACE TABLE store_scorecard AS\nSELECT s.city, s.region, sum(d.revenue_cents) AS revenue_cents, sum(d.orders) AS orders, sum(d.revenue_cents) / sum(d.orders) AS avg_order_cents\nFROM daily_sales d\nJOIN stores s ON s.store_id = d.store_id\nGROUP BY s.city, s.region;\n",
  "models/6_customer_ltv.sql": "-- the table behind the weekly marketing email\nCREATE OR REPLACE TABLE customer_ltv AS\nSELECT customer_id, count(*) AS orders, sum(amount_cents) AS lifetime_cents, min(order_date) AS first_order_date\nFROM stg_orders\nWHERE status = 'completed' AND customer_id IS NOT NULL\nGROUP BY customer_id;\n",
  "orders.contract.yaml": "# The data contract of the Brewline orders feed. The orders team promises it. Finance and marketing build on it.\nname: brewline.orders\nversion: 1.2.0\nowner: orders-team@brewline.example\ndescription: One row for each order that was placed in a store, in the app or on the web.\ngrain: one row for each order_id\nprimary_key: [order_id]\nfreshness:\n  max_age_hours: 24\nvolume:\n  min_orders_per_day: 15\nretention_days: 400\nfields:\n  order_id:\n    type: integer\n    bits: 64\n    minimum: 1\n    description: The number of the order. It is never reused.\n  customer_id:\n    type: integer\n    nullable: true\n    minimum: 1\n    required_when: { channel: [app, web] }\n    description: Empty for a guest in the store channel, and only there.\n  store_id:\n    type: integer\n    minimum: 1\n    references: stores.store_id\n    description: The store that took the order. Has a row in stores.\n  channel:\n    type: string\n    enum: [app, store, web]\n  status:\n    type: string\n    enum: [completed, cancelled, refunded]\n    description: Lower case, no spaces.\n  placed_at:\n    type: string\n    pattern: '^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}$'\n    description: UTC. Not after the time of the load.\n  amount_cents:\n    type: integer\n    bits: 64\n    minimum: 1\n    unit: cents\n    description: The whole order, tax included, in whole cents.\n  currency:\n    type: string\n    const: USD\n  email:\n    type: string\n    nullable: true\n    pattern: '^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$'\n    pii: true\n    description: The address on the order. Personal data.\n  loaded_at:\n    type: string\n    pattern: '^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}$'\nconsumers:\n  finance: [order_id, store_id, status, amount_cents, placed_at]\n  marketing: [customer_id, email, channel, placed_at]\nquality:\n  - { rule: duplicate_order, severity: error }\n  - { rule: amount_positive, severity: error }\n  - { rule: status_known, severity: error }\n  - { rule: not_in_future, severity: error }\n  - { rule: store_exists, severity: error }\n  - { rule: customer_present, severity: warn }\n  - { rule: email_format, severity: warn }\n  - { rule: amount_matches_payment, severity: warn }\n",
  "privacy.py": "\"\"\"Mission 5: privacy and access. Find the personal data in the Brewline tables, replace an email with a token that still joins, see why a plain hash is not safe, measure k-anonymity and raise it,\nerase one customer from every table and prove it, and keep a view that masks what an analyst should not read. The key in this file is for the lesson only. Nothing is timed.\"\"\"\nimport hashlib\nimport hmac\nimport re\n\nfrom brewfeed import build\n\ncon = build()\none = lambda q: con.execute(q).fetchone()[0]\nKEY = b'lesson-only-key-do-not-use'                       # in production the key lives in a secret store, never in code\n\n# ---- the tables that hold people ---------------------------------------------------------------------------------------------------------------------\nPREFIX = ['021', '606', '981', '752', '972']\ncon.execute('CREATE TABLE customers_pii (customer_id INTEGER, name VARCHAR, email VARCHAR, phone VARCHAR, postcode VARCHAR, birth_year INTEGER)')\ncon.executemany('INSERT INTO customers_pii VALUES (?, ?, ?, ?, ?, ?)', [\n    (n, 'Customer %d' % n, 'customer%d@mail.example' % n, '+1-555-%04d' % (100 + n), PREFIX[n % 5] + '%02d' % (10 + (n // 5 % 8) * 3), 1960 + (n * 17) % 46) for n in range(1, 201)])\ncon.execute('CREATE TABLE support_notes (ticket_id INTEGER, customer_id INTEGER, created_on DATE, note VARCHAR)')\nnotes = []\nfor t in range(1, 61):\n    c = 1 + (t * 7) % 40                                 # the first 40 customers wrote to support\n    if t % 9 == 0:                                       # now and then a customer types a phone number or an email into the text\n        body = 'Call back on +1-555-%04d after 5 pm' % (100 + c) if t % 18 == 0 else 'Send the receipt to customer%d@mail.example' % c\n    else:\n        body = 'Asked when the refund of order %d arrives' % (t * 11) if t % 2 else 'Wants to pick up in another store'\n    notes.append((t, c, '2025-%02d-%02d' % (1 + t % 12, 1 + t % 27), body))\nnotes.append((61, 18, '2026-03-02', 'Please link this account to customer17@mail.example, my sister'))\ncon.executemany(\"INSERT INTO support_notes VALUES (?, ?, CAST(? AS DATE), ?)\", notes)\n\n# ---- find the personal data: by the name of a column, and by what is in it ---------------------------------------------------------------------------------------\nBY_NAME = [('email', r'email|e_mail'), ('phone', r'phone|mobile'), ('name', r'(^|_)name$'), ('postcode', r'post|zip'), ('birth year', r'birth|dob')]\nBY_VALUE = [('email', r'[^@\\s]+@[^@\\s]+\\.[a-z]+'), ('phone', r'\\+?\\d[\\d -]{7,}\\d'), ('postcode', r'^\\d{5}$')]\nfor table in ('raw_orders', 'customers_pii', 'support_notes'):\n    for col, typ in [(r[0], r[1]) for r in con.execute('DESCRIBE %s' % table).fetchall()]:\n        name_hit = next((c for c, rx in BY_NAME if re.search(rx, col)), None)\n        values = [r[0] for r in con.execute('SELECT %s FROM %s WHERE %s IS NOT NULL' % (col, table, col)).fetchall()] if typ == 'VARCHAR' else []\n        counts = {c: sum(1 for v in values if re.search(rx, v)) for c, rx in BY_VALUE}\n        seen = ', '.join('%s %d' % (c, n) for c, n in counts.items() if n)\n        if name_hit or seen:\n            print('pii: %s.%s | by its name: %s | by its values: %s | of %s' % (table, col, name_hit or 'nothing', seen or 'nothing', '%d values' % len(values) if values else 'a number column, not scanned'))\n\n# ---- a token that still joins ---------------------------------------------------------------------------------------------------------------------------------\ntoken = lambda v: hmac.new(KEY, v.lower().encode(), 'sha256').hexdigest()[:16]\ncon.execute('CREATE TABLE tokens (email VARCHAR, token VARCHAR)')\ncon.executemany('INSERT INTO tokens VALUES (?, ?)', [(e, token(e)) for (e,) in con.execute('SELECT email FROM raw_orders WHERE email IS NOT NULL UNION SELECT email FROM customers_pii').fetchall()])\ncon.execute('CREATE VIEW orders_t AS SELECT o.order_id, t.token AS email_token FROM raw_orders o JOIN tokens t USING (email)')\ncon.execute('CREATE VIEW customers_t AS SELECT c.customer_id, t.token AS email_token FROM customers_pii c JOIN tokens t USING (email)')\nraw_join = one('SELECT count(*) FROM raw_orders o JOIN customers_pii c ON o.email = c.email')\ntok_join = one('SELECT count(*) FROM orders_t o JOIN customers_t c ON o.email_token = c.email_token')\nprint('token: %s becomes %s' % ('customer17@mail.example', token('customer17@mail.example')))\nprint('token: orders joined to customers on the email %d rows, on the token %d rows' % (raw_join, tok_join))\nprint('token: the same email with another key gives %s, so two environments with two keys cannot be joined' % hmac.new(b'another-key', b'customer17@mail.example', 'sha256').hexdigest()[:16])\n# somebody who knows the pattern of the emails tries them all\nguesses = {hashlib.sha256(('customer%d@mail.example' % n).encode()).hexdigest(): 'customer%d@mail.example' % n for n in range(1, 1001)}\nplain = [hashlib.sha256(e.encode()).hexdigest() for (e,) in con.execute('SELECT email FROM customers_pii').fetchall()]\ntokens = [token(e) for (e,) in con.execute('SELECT email FROM customers_pii').fetchall()]\nprint('attack: 1,000 guessed emails against %d plain SHA-256 hashes: %d found' % (len(plain), sum(1 for h in plain if h in guesses)))\nprint('attack: the same guesses against %d keyed tokens: %d found' % (len(tokens), sum(1 for t in tokens if any(t == g[:16] for g in guesses))))\n\n# ---- k-anonymity: how many people share the same quasi-identifiers -------------------------------------------------------------------------------------------\nLEVELS = [('postcode and year of birth', 'postcode, birth_year'), ('3 digits of the postcode and the decade', \"left(postcode, 3), birth_year // 10\"),\n          ('3 digits of the postcode and 20 years', \"left(postcode, 3), birth_year // 20\"), ('3 digits of the postcode only', 'left(postcode, 3)')]\nK = 8                                                   # the rule of this team: nobody may sit in a group of fewer than 8 people\nfor label, grp in LEVELS:\n    sizes = [r[0] for r in con.execute('SELECT count(*) FROM customers_pii GROUP BY %s' % grp).fetchall()]\n    print('k: %s | groups %d | smallest group (k) %d | largest group %d | people in a group of fewer than %d: %d' % (label, len(sizes), min(sizes), max(sizes), K, sum(s for s in sizes if s < K)))\ngrp = LEVELS[1][1]\nkept = one('SELECT count(*) FROM customers_pii WHERE (%s) IN (SELECT (%s) FROM customers_pii GROUP BY %s HAVING count(*) >= %d)' % (grp, grp, grp, K))\nremoved = one('SELECT count(*) FROM (SELECT count(*) FROM customers_pii GROUP BY %s HAVING count(*) < %d)' % (grp, K))\nprint('k: 3 digits and the decade, with the groups of fewer than %d people removed: %d groups removed, %d people left of 200' % (K, removed, kept))\n\n# ---- erase one customer from every table, and prove it ------------------------------------------------------------------------------------------------------------\ncon.execute('CREATE TABLE customer_ltv AS SELECT customer_id, count(*) AS orders, sum(amount_cents) AS lifetime_cents FROM raw_orders WHERE customer_id IS NOT NULL GROUP BY customer_id')\n\n\ndef find(cid):\n    \"\"\"Every place that still holds customer cid, by the id and by the words (email and phone) in the text columns.\"\"\"\n    email, phone = 'customer%d@mail.example' % cid, '+1-555-%04d' % (100 + cid)\n    hits = {}\n    for table, where in (('customers_pii', \"customer_id = %d OR email = '%s' OR phone = '%s'\" % (cid, email, phone)), ('raw_orders', \"customer_id = %d OR email = '%s'\" % (cid, email)),\n                         ('support_notes', \"customer_id = %d OR note LIKE '%%%s%%' OR note LIKE '%%%s%%'\" % (cid, email, phone)), ('customer_ltv', 'customer_id = %d' % cid)):\n        n = one('SELECT count(*) FROM %s WHERE %s' % (table, where))\n        if n:\n            hits[table] = n\n    return hits\n\n\nprint('erase: customer 17 before | %s' % ', '.join('%s %d' % kv for kv in find(17).items()))\nn1 = con.execute('DELETE FROM customers_pii WHERE customer_id = 17').fetchone()[0]\nn2 = con.execute('UPDATE raw_orders SET customer_id = NULL, email = NULL WHERE customer_id = 17').fetchone()[0]\nn3 = con.execute('DELETE FROM support_notes WHERE customer_id = 17').fetchone()[0]\nprint('erase: deleted %d row of customers_pii, made %d orders anonymous (finance keeps the amounts), deleted %d row of support_notes' % (n1, n2, n3))\nprint('erase: customer 17 after the deletes | %s' % ', '.join('%s %d' % kv for kv in find(17).items()))\ncon.execute('DELETE FROM customer_ltv WHERE customer_id = 17')\ncon.execute(\"UPDATE support_notes SET note = replace(note, 'customer17@mail.example', '[removed]') WHERE note LIKE '%customer17@mail.example%'\")\nprint('erase: customer 17 after the rebuild of customer_ltv and the scrub of the free text | %s' % (', '.join('%s %d' % kv for kv in find(17).items()) or 'nothing found'))\n# retention: delete what is older than the rule says\nprint('retention: support_notes keep 365 days | before %d rows | deleted %d | after %d' % (one('SELECT count(*) FROM support_notes'),\n      con.execute(\"DELETE FROM support_notes WHERE created_on < DATE '2026-04-01' - INTERVAL 365 DAY\").fetchone()[0], one('SELECT count(*) FROM support_notes')))\n\n# ---- mask for the analyst, show the steward everything -------------------------------------------------------------------------------------------------------------\ncon.execute(\"CREATE VIEW v_orders_analyst AS SELECT order_id, store_id, amount_cents, regexp_replace(email, '^(.)[^@]*(@.*)$', '\\\\1***\\\\2') AS email FROM raw_orders\")\ncon.execute('CREATE VIEW v_orders_steward AS SELECT order_id, store_id, amount_cents, email FROM raw_orders')\nfor who in ('analyst', 'steward'):\n    for r in con.execute(\"SELECT order_id, email FROM v_orders_%s WHERE order_id IN (1, 2, 4) ORDER BY order_id\" % who).fetchall():\n        print('view: %s sees order %d email %s' % (who, r[0], r[1]))\n",
  "profile.py": "\"\"\"Mission 1: what bad data looks like. Twelve checks and a freshness test, for the dimensions of data quality, run on the Brewline feed of 2,018 rows.\nEach check is a query that returns the bad rows. The feed has defects of a known size, so every line says how many of them the check found.\"\"\"\nfrom brewfeed import NOW, build\n\ncon = build()\none = lambda q: con.execute(q).fetchone()[0]\nids = lambda q: {r[0] for r in con.execute(q).fetchall()}\ntruth = lambda *names: ids(\"SELECT order_id FROM truth WHERE defect IN (%s)\" % ', '.join(\"'%s'\" % n for n in names))\nalltruth = ids('SELECT order_id FROM truth')\n\nrows, distinct, first, last = con.execute(\"SELECT count(*), count(DISTINCT order_id), min(CAST(placed_at AS DATE)), max(CAST(placed_at AS DATE)) FROM raw_orders\").fetchone()\nprint('feed: %d rows, %d distinct order_id, placed from %s to %s' % (rows, distinct, first, last))\nprint('payments: %d rows, stores: %d rows' % (one('SELECT count(*) FROM raw_payments'), one('SELECT count(*) FROM stores')))\n\nGOOD = \"('completed', 'cancelled', 'refunded')\"\n# name, dimension, SQL that returns the bad order_ids, what was put in, what else is also wrong\nCHECKS = [\n    ('customer_id missing outside the store channel', 'completeness', \"SELECT order_id FROM raw_orders WHERE customer_id IS NULL AND channel <> 'store'\", ['null_customer'], []),\n    ('status missing', 'completeness', 'SELECT order_id FROM raw_orders WHERE status IS NULL', ['null_status'], []),\n    ('amount_cents is not above 0', 'validity', 'SELECT order_id FROM raw_orders WHERE amount_cents IS NULL OR amount_cents <= 0', ['negative'], []),\n    ('status is outside the allowed list', 'validity', 'SELECT order_id FROM raw_orders WHERE status IS NOT NULL AND status NOT IN ' + GOOD, ['status_case', 'status_space', 'status_alias'], []),\n    ('placed_at is after the load', 'validity', 'SELECT order_id FROM raw_orders WHERE placed_at > loaded_at', ['future'], []),\n    ('email is not an address', 'validity', \"SELECT order_id FROM raw_orders WHERE email IS NOT NULL AND NOT regexp_matches(email, '^[^@\\\\s]+@[^@\\\\s]+\\\\.[^@\\\\s]+$')\", ['bad_email'], []),\n    ('store_id has no row in stores', 'consistency', 'SELECT order_id FROM raw_orders WHERE store_id NOT IN (SELECT store_id FROM stores)', ['orphan_store'], []),\n    ('amount differs from the payment system', 'accuracy', 'SELECT o.order_id FROM raw_orders o JOIN raw_payments p USING (order_id) WHERE o.amount_cents <> p.paid_cents', ['mismatch'], ['negative', 'unit_change']),\n    (\"completed order has no payment\", 'accuracy', \"SELECT o.order_id FROM raw_orders o LEFT JOIN raw_payments p USING (order_id) WHERE o.status = 'completed' AND p.order_id IS NULL\", ['no_payment'], []),\n]\nfor name, dim, sql, injected, other in CHECKS:\n    bad, inj = ids(sql), truth(*injected)\n    print('check: %s | %s | failing %d | injected %d | found %d | also wrong %d | false alarms %d' % (\n        dim, name, len(bad), len(inj), len(bad & inj), len(bad & truth(*other)) if other else 0, len(bad - alltruth)))\n\n# uniqueness: the rows beyond the first one of an order_id are the failing rows\ndups = ids('SELECT order_id FROM raw_orders GROUP BY order_id HAVING count(*) > 1')\nprint('check: uniqueness | order_id appears more than once | failing %d | injected %d | found %d | also wrong 0 | false alarms %d' % (\n    rows - distinct, len(truth('duplicate')), len(dups & truth('duplicate')), len(dups - alltruth)))\n\n# consistency again, the other way round: a payment with no order, and a day with no orders\nlost = ids('SELECT order_id FROM lost_days')\norphans = ids('SELECT order_id FROM raw_payments WHERE order_id NOT IN (SELECT order_id FROM raw_orders)')\nprint('check: consistency | payment has no order | failing %d | injected %d | found %d | also wrong 0 | false alarms %d' % (len(orphans), len(lost), len(orphans & lost), len(orphans - lost)))\ngaps = [str(r[0]) for r in con.execute(\"\"\"SELECT d::DATE FROM generate_series(DATE '2026-01-01', DATE '2026-03-31', INTERVAL 1 DAY) t(d)\n                                        WHERE d::DATE NOT IN (SELECT CAST(placed_at AS DATE) FROM raw_orders)\"\"\").fetchall()]\nprint('check: completeness | a day between the first and the last has no orders | failing %d | injected 1 | found %d | also wrong 0 | false alarms %d' % (len(gaps), len([g for g in gaps if g == '2026-02-14']), len([g for g in gaps if g != '2026-02-14'])))\n# timeliness: a feed is late when its last load is older than its SLA\nfor feed, loaded, sla in con.execute('SELECT feed, last_loaded_at, sla_hours FROM feeds ORDER BY feed').fetchall():\n    lag = (NOW - loaded).total_seconds() / 3600\n    print('freshness: %s feed loaded %.1f hours ago, SLA %d hours: %s' % (feed, lag, sla, 'LATE' if lag > sla else 'on time'))\n\n# the traps: three checks that pass when they should not\nprint('trap: status NOT IN (...) finds %d rows, and %d once the NULL statuses are counted (a NULL is never \"not in\" anything)' % (\n    one('SELECT count(*) FROM raw_orders WHERE status NOT IN ' + GOOD), one('SELECT count(*) FROM raw_orders WHERE status IS NULL OR status NOT IN ' + GOOD)))\nprint('trap: count(*) is %d, count(email) is %d, count(DISTINCT order_id) is %d' % (one('SELECT count(*) FROM raw_orders'), one('SELECT count(email) FROM raw_orders'), one('SELECT count(DISTINCT order_id) FROM raw_orders')))\nprint('trap: GROUP BY day returns %d days, so the day with no orders never appears in it; the calendar join found %d' % (one('SELECT count(DISTINCT CAST(placed_at AS DATE)) FROM raw_orders WHERE placed_at < loaded_at'), len(gaps)))\nprint('trap: the amounts of %d web orders are 100 times too small and still above 0, so the check on amount_cents has nothing to say about them' % len(truth('unit_change')))\nprint('summary: %d defects of 13 kinds were put in, and every kind was found by at least one check above' % len(alltruth))\n"
 },
 "meta": {
  "duckdb": "2.0.1",
  "jsonschema": "4.26.0",
  "note": "Recorded by quality/verify/capture_quality.py. Great Expectations, Soda, dbt, a data catalog, a schema registry and a warehouse masking policy were not used.",
  "openlineage": "1.56.0",
  "python": "3.13.18",
  "pyyaml": "6.0.4",
  "recorded_on": "2026-12-13",
  "sqlglot": "30.40.0"
 },
 "tables": {
  "challenge.checks": {
   "cols": [
    "check",
    "result"
   ],
   "rows": [
    [
     "the results of the three rules",
     "pass"
    ],
    [
     "every row lands in exactly one table",
     "pass"
    ],
    [
     "only the rows of an error rule are quarantined",
     "pass"
    ],
    [
     "a row that fails a warning only stays in ok",
     "pass"
    ],
    [
     "the reasons name every error rule that failed",
     "pass"
    ],
    [
     "12.5% quarantined stops a gate that allows 10%",
     "pass"
    ],
    [
     "a second run gives the same tables",
     "pass"
    ]
   ]
  },
  "challenge.controls": {
   "cols": [
    "solution",
    "result"
   ],
   "rows": [
    [
     "not null safe",
     "FAIL: every row lands in exactly one table: 35 in ok, 3 in quarantine, 2 rows missing"
    ],
    [
     "one row per rule",
     "FAIL: every row lands in exactly one table: 35 in ok, 6 in quarantine, 0 rows missing"
    ],
    [
     "warnings quarantined",
     "FAIL: the run with a stop share of 14%: raised GateStop: 6 of 40 rows quarantined"
    ],
    [
     "stop on hits",
     "FAIL: the run with a stop share of 14%: raised GateStop: too many hits"
    ]
   ]
  },
  "contract.catches": {
   "cols": [
    "defect",
    "injected",
    "seen",
    "needs"
   ],
   "rows": [
    [
     "bad_email",
     14,
     14,
     "the record itself"
    ],
    [
     "duplicate",
     40,
     0,
     "another row"
    ],
    [
     "future",
     9,
     0,
     "two fields compared"
    ],
    [
     "mismatch",
     18,
     0,
     "another system"
    ],
    [
     "negative",
     12,
     12,
     "the record itself"
    ],
    [
     "no_payment",
     14,
     0,
     "another system"
    ],
    [
     "null_customer",
     30,
     30,
     "the record itself"
    ],
    [
     "null_status",
     6,
     6,
     "the record itself"
    ],
    [
     "orphan_store",
     25,
     0,
     "another table"
    ],
    [
     "status_alias",
     8,
     8,
     "the record itself"
    ],
    [
     "status_case",
     25,
     25,
     "the record itself"
    ],
    [
     "status_space",
     15,
     15,
     "the record itself"
    ],
    [
     "unit_change",
     67,
     0,
     "the history of the data"
    ]
   ]
  },
  "contract.changes": {
   "cols": [
    "change",
    "verdict",
    "why",
    "breaks"
   ],
   "rows": [
    [
     "add the optional column tip_cents",
     "safe",
     "tip_cents is new, and nobody reads it yet",
     "nobody"
    ],
    [
     "add the required column region",
     "safe",
     "region is new, and nobody reads it yet, and history needs a default",
     "nobody"
    ],
    [
     "drop the column email",
     "breaking",
     "email is gone (dropped or renamed), and a consumer that reads it fails",
     "marketing"
    ],
    [
     "rename amount_cents to amount",
     "breaking",
     "amount_cents is gone (dropped or renamed), and a consumer that reads it fails; amount is new, and nobody reads it yet, and history needs a default",
     "finance"
    ],
    [
     "widen customer_id to 64 bits",
     "safe",
     "customer_id widened from 32 to 64 bits",
     "nobody"
    ],
    [
     "narrow amount_cents to 32 bits",
     "breaking",
     "amount_cents narrowed from 64 to 32 bits",
     "finance"
    ],
    [
     "change status from text to a number",
     "breaking",
     "status type changed from string to integer",
     "finance"
    ],
    [
     "make customer_id required",
     "safe",
     "customer_id NULL is now not allowed",
     "nobody"
    ],
    [
     "allow NULL in store_id",
     "breaking",
     "store_id NULL is now allowed, and a consumer may rely on a value",
     "finance"
    ],
    [
     "add the channel kiosk",
     "warn",
     "channel new value kiosk, and a consumer with a CASE over the values sees NULL",
     "nobody"
    ],
    [
     "stop sending the channel web",
     "safe",
     "channel value web will not come any more",
     "nobody"
    ],
    [
     "send dollars instead of cents",
     "breaking",
     "amount_cents the unit changed from cents to dollars, and every number means something else",
     "finance"
    ],
    [
     "one row for each order line, not each order",
     "breaking",
     "order_id,line_no the grain changed, from one row for each order_id to one row for each order_id, line_no",
     "finance, marketing"
    ]
   ]
  },
  "contract.versions": {
   "cols": [
    "change",
    "from",
    "to"
   ],
   "rows": [
    [
     "add the optional column tip_cents",
     "1.2.0",
     "1.3.0"
    ],
    [
     "drop the column email",
     "1.2.0",
     "2.0.0"
    ],
    [
     "add the channel kiosk",
     "1.2.0",
     "1.3.0"
    ]
   ]
  },
  "gate.drift_channels": {
   "cols": [
    "channel",
    "psi",
    "orders_now",
    "mean_before",
    "mean_now"
   ],
   "rows": [
    [
     "app",
     0.111,
     45,
     1211,
     1052
    ],
    [
     "store",
     0.069,
     44,
     1212,
     1077
    ],
    [
     "web",
     7.375,
     67,
     1218,
     10
    ]
   ]
  },
  "gate.drift_noise": {
   "cols": [
    "group",
    "orders_now",
    "mean_psi",
    "p95_psi",
    "above_010_pct"
   ],
   "rows": [
    [
     "all orders",
     156,
     0.066,
     0.126,
     14
    ],
    [
     "app",
     45,
     0.103,
     0.25,
     42
    ],
    [
     "store",
     44,
     0.101,
     0.257,
     40
    ],
    [
     "web",
     67,
     0.07,
     0.17,
     22
    ]
   ]
  },
  "gate.freshness": {
   "cols": [
    "feed",
    "lag_hours",
    "sla_hours",
    "verdict"
   ],
   "rows": [
    [
     "orders",
     2.0,
     24,
     "ok"
    ],
    [
     "payments",
     29.0,
     24,
     "STOP"
    ]
   ]
  },
  "gate.mutation": {
   "cols": [
    "rule",
    "what",
    "result"
   ],
   "rows": [
    [
     "duplicate_order",
     "the same order loaded twice",
     "caught"
    ],
    [
     "amount_positive",
     "amount is -5",
     "caught"
    ],
    [
     "amount_positive_weak",
     "amount is -5",
     "caught"
    ],
    [
     "amount_positive",
     "amount is 0",
     "caught"
    ],
    [
     "amount_positive_weak",
     "amount is 0",
     "MISSED"
    ],
    [
     "amount_positive",
     "amount is NULL",
     "caught"
    ],
    [
     "amount_positive_weak",
     "amount is NULL",
     "MISSED"
    ],
    [
     "status_known",
     "status is Pending",
     "caught"
    ],
    [
     "status_known_weak",
     "status is Pending",
     "caught"
    ],
    [
     "status_known",
     "status is NULL",
     "caught"
    ],
    [
     "status_known_weak",
     "status is NULL",
     "MISSED"
    ],
    [
     "not_in_future",
     "placed one hour after the load",
     "caught"
    ],
    [
     "store_exists",
     "store 99",
     "caught"
    ],
    [
     "store_exists",
     "store is NULL",
     "caught"
    ],
    [
     "customer_present",
     "a web order without a customer",
     "caught"
    ],
    [
     "email_format",
     "email is n/a",
     "caught"
    ],
    [
     "amount_matches_payment",
     "amount is 1 cent off",
     "caught"
    ],
    [
     "payment_exists",
     "the payment is missing",
     "caught"
    ]
   ]
  },
  "gate.mutation_score": {
   "cols": [
    "rule",
    "caught",
    "of"
   ],
   "rows": [
    [
     "duplicate_order",
     1,
     1
    ],
    [
     "amount_positive",
     3,
     3
    ],
    [
     "status_known",
     2,
     2
    ],
    [
     "not_in_future",
     1,
     1
    ],
    [
     "store_exists",
     2,
     2
    ],
    [
     "customer_present",
     1,
     1
    ],
    [
     "email_format",
     1,
     1
    ],
    [
     "amount_matches_payment",
     1,
     1
    ],
    [
     "payment_exists",
     1,
     1
    ],
    [
     "amount_positive_weak",
     1,
     3
    ],
    [
     "status_known_weak",
     1,
     2
    ]
   ]
  },
  "gate.outcome": {
   "cols": [
    "defect",
    "injected",
    "quarantined",
    "repaired",
    "flagged",
    "unseen"
   ],
   "rows": [
    [
     "bad_email",
     14,
     0,
     0,
     14,
     0
    ],
    [
     "duplicate",
     40,
     40,
     0,
     0,
     0
    ],
    [
     "future",
     9,
     9,
     0,
     0,
     0
    ],
    [
     "mismatch",
     18,
     0,
     0,
     18,
     0
    ],
    [
     "negative",
     12,
     12,
     0,
     0,
     0
    ],
    [
     "no_payment",
     14,
     0,
     0,
     14,
     0
    ],
    [
     "null_customer",
     30,
     0,
     0,
     30,
     0
    ],
    [
     "null_status",
     6,
     6,
     0,
     0,
     0
    ],
    [
     "orphan_store",
     25,
     25,
     0,
     0,
     0
    ],
    [
     "status_alias",
     8,
     0,
     8,
     0,
     0
    ],
    [
     "status_case",
     25,
     0,
     25,
     0,
     0
    ],
    [
     "status_space",
     15,
     0,
     15,
     0,
     0
    ],
    [
     "unit_change",
     67,
     0,
     0,
     67,
     0
    ]
   ]
  },
  "gate.policy": {
   "cols": [
    "payment_rule",
    "stop_above",
    "quarantined",
    "share",
    "decision",
    "published",
    "flagged",
    "defective"
   ],
   "rows": [
    [
     "warn",
     "1%",
     92,
     "4.56%",
     "STOP",
     0,
     0,
     0
    ],
    [
     "warn",
     "3%",
     92,
     "4.56%",
     "STOP",
     0,
     0,
     0
    ],
    [
     "warn",
     "5%",
     92,
     "4.56%",
     "PUBLISH",
     1926,
     143,
     143
    ],
    [
     "warn",
     "10%",
     92,
     "4.56%",
     "PUBLISH",
     1926,
     143,
     143
    ],
    [
     "error",
     "1%",
     177,
     "8.77%",
     "STOP",
     0,
     0,
     0
    ],
    [
     "error",
     "3%",
     177,
     "8.77%",
     "STOP",
     0,
     0,
     0
    ],
    [
     "error",
     "5%",
     177,
     "8.77%",
     "STOP",
     0,
     0,
     0
    ],
    [
     "error",
     "10%",
     177,
     "8.77%",
     "PUBLISH",
     1841,
     58,
     58
    ]
   ]
  },
  "gate.reasons": {
   "cols": [
    "reasons",
    "rows"
   ],
   "rows": [
    [
     "duplicate_order",
     40
    ],
    [
     "store_exists",
     25
    ],
    [
     "amount_positive",
     12
    ],
    [
     "not_in_future",
     9
    ],
    [
     "status_known",
     6
    ]
   ]
  },
  "gate.rules": {
   "cols": [
    "rule",
    "severity",
    "failing",
    "share"
   ],
   "rows": [
    [
     "duplicate_order",
     "error",
     40,
     "1.98%"
    ],
    [
     "amount_positive",
     "error",
     12,
     "0.59%"
    ],
    [
     "status_known",
     "error",
     6,
     "0.30%"
    ],
    [
     "not_in_future",
     "error",
     9,
     "0.45%"
    ],
    [
     "store_exists",
     "error",
     25,
     "1.24%"
    ],
    [
     "customer_present",
     "warn",
     30,
     "1.49%"
    ],
    [
     "email_format",
     "warn",
     14,
     "0.69%"
    ],
    [
     "amount_matches_payment",
     "warn",
     97,
     "4.81%"
    ],
    [
     "payment_exists",
     "warn",
     14,
     "0.69%"
    ]
   ]
  },
  "lineage.columns": {
   "cols": [
    "to_table",
    "to_column",
    "from_table",
    "from_column"
   ],
   "rows": [
    [
     "stg_orders",
     "order_id",
     "raw_orders",
     "order_id"
    ],
    [
     "stg_orders",
     "customer_id",
     "raw_orders",
     "customer_id"
    ],
    [
     "stg_orders",
     "store_id",
     "raw_orders",
     "store_id"
    ],
    [
     "stg_orders",
     "status",
     "raw_orders",
     "status"
    ],
    [
     "stg_orders",
     "placed_at",
     "raw_orders",
     "placed_at"
    ],
    [
     "stg_orders",
     "order_date",
     "raw_orders",
     "placed_at"
    ],
    [
     "stg_orders",
     "amount_cents",
     "raw_orders",
     "amount_cents"
    ],
    [
     "stg_payments",
     "order_id",
     "raw_payments",
     "order_id"
    ],
    [
     "stg_payments",
     "paid_cents",
     "raw_payments",
     "paid_cents"
    ],
    [
     "stg_payments",
     "paid_at",
     "raw_payments",
     "paid_at"
    ],
    [
     "fct_orders",
     "order_id",
     "stg_orders",
     "order_id"
    ],
    [
     "fct_orders",
     "store_id",
     "stg_orders",
     "store_id"
    ],
    [
     "fct_orders",
     "order_date",
     "stg_orders",
     "order_date"
    ],
    [
     "fct_orders",
     "status",
     "stg_orders",
     "status"
    ],
    [
     "fct_orders",
     "amount_cents",
     "stg_orders",
     "amount_cents"
    ],
    [
     "fct_orders",
     "paid_cents",
     "stg_payments",
     "paid_cents"
    ],
    [
     "fct_orders",
     "unpaid_cents",
     "stg_orders",
     "amount_cents"
    ],
    [
     "fct_orders",
     "unpaid_cents",
     "stg_payments",
     "paid_cents"
    ],
    [
     "daily_sales",
     "order_date",
     "fct_orders",
     "order_date"
    ],
    [
     "daily_sales",
     "store_id",
     "fct_orders",
     "store_id"
    ],
    [
     "daily_sales",
     "revenue_cents",
     "fct_orders",
     "amount_cents"
    ],
    [
     "store_scorecard",
     "city",
     "stores",
     "city"
    ],
    [
     "store_scorecard",
     "region",
     "stores",
     "region"
    ],
    [
     "store_scorecard",
     "revenue_cents",
     "daily_sales",
     "revenue_cents"
    ],
    [
     "store_scorecard",
     "orders",
     "daily_sales",
     "orders"
    ],
    [
     "store_scorecard",
     "avg_order_cents",
     "daily_sales",
     "orders"
    ],
    [
     "store_scorecard",
     "avg_order_cents",
     "daily_sales",
     "revenue_cents"
    ],
    [
     "customer_ltv",
     "customer_id",
     "stg_orders",
     "customer_id"
    ],
    [
     "customer_ltv",
     "lifetime_cents",
     "stg_orders",
     "amount_cents"
    ],
    [
     "customer_ltv",
     "first_order_date",
     "stg_orders",
     "order_date"
    ]
   ]
  },
  "lineage.edges": {
   "cols": [
    "to",
    "from"
   ],
   "rows": [
    [
     "stg_orders",
     "raw_orders"
    ],
    [
     "stg_payments",
     "raw_payments"
    ],
    [
     "fct_orders",
     "stg_orders"
    ],
    [
     "fct_orders",
     "stg_payments"
    ],
    [
     "daily_sales",
     "fct_orders"
    ],
    [
     "store_scorecard",
     "daily_sales"
    ],
    [
     "store_scorecard",
     "stores"
    ],
    [
     "customer_ltv",
     "stg_orders"
    ]
   ]
  },
  "lineage.impact": {
   "cols": [
    "column",
    "tables_by_table_lineage",
    "columns_by_column_lineage",
    "tables_with_those_columns"
   ],
   "rows": [
    [
     "amount_cents",
     5,
     7,
     5
    ],
    [
     "customer_id",
     5,
     2,
     2
    ],
    [
     "email",
     5,
     0,
     0
    ],
    [
     "channel",
     5,
     0,
     0
    ]
   ]
  },
  "lineage.models": {
   "cols": [
    "model",
    "rows"
   ],
   "rows": [
    [
     "stg_orders",
     1978
    ],
    [
     "stg_payments",
     1906
    ],
    [
     "fct_orders",
     1978
    ],
    [
     "daily_sales",
     206
    ],
    [
     "store_scorecard",
     12
    ],
    [
     "customer_ltv",
     188
    ]
   ]
  },
  "lineage.reach": {
   "cols": [
    "column",
    "hops",
    "reaches"
   ],
   "rows": [
    [
     "amount_cents",
     1,
     "stg_orders.amount_cents"
    ],
    [
     "amount_cents",
     2,
     "customer_ltv.lifetime_cents"
    ],
    [
     "amount_cents",
     2,
     "fct_orders.amount_cents"
    ],
    [
     "amount_cents",
     2,
     "fct_orders.unpaid_cents"
    ],
    [
     "amount_cents",
     3,
     "daily_sales.revenue_cents"
    ],
    [
     "amount_cents",
     4,
     "store_scorecard.avg_order_cents"
    ],
    [
     "amount_cents",
     4,
     "store_scorecard.revenue_cents"
    ],
    [
     "customer_id",
     1,
     "stg_orders.customer_id"
    ],
    [
     "customer_id",
     2,
     "customer_ltv.customer_id"
    ]
   ]
  },
  "privacy.k": {
   "cols": [
    "level",
    "groups",
    "smallest",
    "largest",
    "below_k"
   ],
   "rows": [
    [
     "postcode and year of birth",
     200,
     1,
     1,
     200
    ],
    [
     "3 digits of the postcode and the decade",
     25,
     5,
     9,
     26
    ],
    [
     "3 digits of the postcode and 20 years",
     15,
     5,
     18,
     26
    ],
    [
     "3 digits of the postcode only",
     5,
     40,
     40,
     0
    ]
   ]
  },
  "privacy.pii": {
   "cols": [
    "column",
    "by_name",
    "by_values",
    "of"
   ],
   "rows": [
    [
     "raw_orders.email",
     "email",
     "email 1839",
     "1853 values"
    ],
    [
     "customers_pii.name",
     "name",
     "nothing",
     "200 values"
    ],
    [
     "customers_pii.email",
     "email",
     "email 200",
     "200 values"
    ],
    [
     "customers_pii.phone",
     "phone",
     "phone 200",
     "200 values"
    ],
    [
     "customers_pii.postcode",
     "postcode",
     "postcode 200",
     "200 values"
    ],
    [
     "customers_pii.birth_year",
     "birth year",
     "nothing",
     "a number column, not scanned"
    ],
    [
     "support_notes.note",
     "nothing",
     "email 4, phone 3",
     "61 values"
    ]
   ]
  },
  "privacy.views": {
   "cols": [
    "who",
    "order_id",
    "email"
   ],
   "rows": [
    [
     "analyst",
     1,
     "c***@mail.example"
    ],
    [
     "analyst",
     2,
     "c***@mail.example"
    ],
    [
     "analyst",
     4,
     "c***@mail.example"
    ],
    [
     "steward",
     1,
     "customer14@mail.example"
    ],
    [
     "steward",
     2,
     "customer27@mail.example"
    ],
    [
     "steward",
     4,
     "customer53@mail.example"
    ]
   ]
  },
  "profile.checks": {
   "cols": [
    "dimension",
    "check",
    "failing",
    "injected",
    "found",
    "also_wrong",
    "false_alarms"
   ],
   "rows": [
    [
     "completeness",
     "customer_id missing outside the store channel",
     30,
     30,
     30,
     0,
     0
    ],
    [
     "completeness",
     "status missing",
     6,
     6,
     6,
     0,
     0
    ],
    [
     "validity",
     "amount_cents is not above 0",
     12,
     12,
     12,
     0,
     0
    ],
    [
     "validity",
     "status is outside the allowed list",
     48,
     48,
     48,
     0,
     0
    ],
    [
     "validity",
     "placed_at is after the load",
     9,
     9,
     9,
     0,
     0
    ],
    [
     "validity",
     "email is not an address",
     14,
     14,
     14,
     0,
     0
    ],
    [
     "consistency",
     "store_id has no row in stores",
     25,
     25,
     25,
     0,
     0
    ],
    [
     "accuracy",
     "amount differs from the payment system",
     97,
     18,
     18,
     79,
     0
    ],
    [
     "accuracy",
     "completed order has no payment",
     14,
     14,
     14,
     0,
     0
    ],
    [
     "uniqueness",
     "order_id appears more than once",
     40,
     40,
     40,
     0,
     0
    ],
    [
     "consistency",
     "payment has no order",
     22,
     22,
     22,
     0,
     0
    ],
    [
     "completeness",
     "a day between the first and the last has no orders",
     1,
     1,
     1,
     0,
     0
    ]
   ]
  },
  "profile.freshness": {
   "cols": [
    "feed",
    "lag_hours",
    "sla_hours",
    "verdict"
   ],
   "rows": [
    [
     "orders",
     2.0,
     24,
     "on time"
    ],
    [
     "payments",
     29.0,
     24,
     "LATE"
    ]
   ]
  }
 },
 "text": {
  "challenge.run": "python challenge.py\ndata: 40 rows, 5 of them fail an error rule (12.5%), 1 fail a warning only, 6 rule hits on error rules\ncheck: the results of the three rules | pass\ncheck: every row lands in exactly one table | pass\ncheck: only the rows of an error rule are quarantined | pass\ncheck: a row that fails a warning only stays in ok | pass\ncheck: the reasons name every error rule that failed | pass\ncheck: 12.5% quarantined stops a gate that allows 10% | pass\ncheck: a second run gives the same tables | pass\ncontrol: not null safe | FAIL: every row lands in exactly one table: 35 in ok, 3 in quarantine, 2 rows missing\ncontrol: one row per rule | FAIL: every row lands in exactly one table: 35 in ok, 6 in quarantine, 0 rows missing\ncontrol: warnings quarantined | FAIL: the run with a stop share of 14%: raised GateStop: 6 of 40 rows quarantined\ncontrol: stop on hits | FAIL: the run with a stop share of 14%: raised GateStop: too many hits\nresult: [('amount_positive', 'error', 4), ('status_known', 'error', 2), ('store_present', 'warn', 2)]\nquarantine: [(5, 'amount_positive'), (7, 'status_known'), (9, 'amount_positive'), (13, 'amount_positive'), (15, 'amount_positive,status_known')]",
  "contract.run": "python contract.py\ncontract: brewline.orders 1.2.0 | owner orders-team@brewline.example | 10 fields | primary key order_id | consumers finance, marketing\nschema: 1908 of 2018 records are valid, 110 fail | keywords that failed: enum 54, minimum 12, pattern 14, type 36\ncatches: bad_email | injected 14 | seen by the schema 14 | needs the record itself\ncatches: duplicate | injected 40 | seen by the schema 0 | needs another row\ncatches: future | injected 9 | seen by the schema 0 | needs two fields compared\ncatches: mismatch | injected 18 | seen by the schema 0 | needs another system\ncatches: negative | injected 12 | seen by the schema 12 | needs the record itself\ncatches: no_payment | injected 14 | seen by the schema 0 | needs another system\ncatches: null_customer | injected 30 | seen by the schema 30 | needs the record itself\ncatches: null_status | injected 6 | seen by the schema 6 | needs the record itself\ncatches: orphan_store | injected 25 | seen by the schema 0 | needs another table\ncatches: status_alias | injected 8 | seen by the schema 8 | needs the record itself\ncatches: status_case | injected 25 | seen by the schema 25 | needs the record itself\ncatches: status_space | injected 15 | seen by the schema 15 | needs the record itself\ncatches: unit_change | injected 67 | seen by the schema 0 | needs the history of the data\nexample: a valid record {'order_id': 1, 'store_id': 8, 'status': 'completed', 'amount_cents': 497}\nexample: the same record with status done and amount -5 | errors: enum: 'done' is not one of ['completed', 'cancelled', 'refunded']; minimum: -5 is less than the minimum of 1\nchange: add the optional column tip_cents | safe | tip_cents is new, and nobody reads it yet | breaks nobody\nchange: add the required column region | safe | region is new, and nobody reads it yet, and history needs a default | breaks nobody\nchange: drop the column email | breaking | email is gone (dropped or renamed), and a consumer that reads it fails | breaks marketing\nchange: rename amount_cents to amount | breaking | amount_cents is gone (dropped or renamed), and a consumer that reads it fails; amount is new, and nobody reads it yet, and history needs a default | breaks finance\nchange: widen customer_id to 64 bits | safe | customer_id widened from 32 to 64 bits | breaks nobody\nchange: narrow amount_cents to 32 bits | breaking | amount_cents narrowed from 64 to 32 bits | breaks finance\nchange: change status from text to a number | breaking | status type changed from string to integer | breaks finance\nchange: make customer_id required | safe | customer_id NULL is now not allowed | breaks nobody\nchange: allow NULL in store_id | breaking | store_id NULL is now allowed, and a consumer may rely on a value | breaks finance\nchange: add the channel kiosk | warn | channel new value kiosk, and a consumer with a CASE over the values sees NULL | breaks nobody\nchange: stop sending the channel web | safe | channel value web will not come any more | breaks nobody\nchange: send dollars instead of cents | breaking | amount_cents the unit changed from cents to dollars, and every number means something else | breaks finance\nchange: one row for each order line, not each order | breaking | order_id,line_no the grain changed, from one row for each order_id to one row for each order_id, line_no | breaks finance, marketing\nchange: send dollars instead of cents, seen by a diff of the schema only | 0 changes found, seen by the contract | 1\nversion: add the optional column tip_cents | 1.2.0 -> 1.3.0\nversion: drop the column email | 1.2.0 -> 2.0.0\nversion: add the channel kiosk | 1.2.0 -> 1.3.0\nci: the pull request changes brewline.orders from 1.2.0 to 1.3.0\nci: BREAKING | email is gone (dropped or renamed), and a consumer that reads it fails\nci: FAIL: a breaking change needs version 2.0.0, the pull request says 1.3.0",
  "feed.run": "python brewfeed.py\nraw_orders: 2018 rows, 1978 distinct order_id, columns: order_id, customer_id, store_id, channel, status, placed_at, amount_cents, currency, email, loaded_at\nraw_payments: 1906 rows\ndays in the feed: 89 of 90 (the feed never delivered 2026-02-14: 22 orders)\nthe clean part of the feed: 1695 orders\ntruth: unit_change 67\ntruth: duplicate 40\ntruth: null_customer 30\ntruth: orphan_store 25\ntruth: status_case 25\ntruth: mismatch 18\ntruth: status_space 15\ntruth: bad_email 14\ntruth: no_payment 14\ntruth: negative 12\ntruth: future 9\ntruth: status_alias 8\ntruth: null_status 6\nloaded at 2026-04-01 06:00:00, the clock of the checks is 2026-04-01 08:00:00",
  "gate.run": "python gate.py\nstaged: 2018 rows, 48 repaired (case, spaces, alias), 6 rows left that cannot be repaired\nrule: duplicate_order | error | failing 40 | share 1.98%\nrule: amount_positive | error | failing 12 | share 0.59%\nrule: status_known | error | failing 6 | share 0.30%\nrule: not_in_future | error | failing 9 | share 0.45%\nrule: store_exists | error | failing 25 | share 1.24%\nrule: customer_present | warn | failing 30 | share 1.49%\nrule: email_format | warn | failing 14 | share 0.69%\nrule: amount_matches_payment | warn | failing 97 | share 4.81%\nrule: payment_exists | warn | failing 14 | share 0.69%\nsplit: 2018 rows = 1926 published (143 of them flagged) + 92 quarantined (4.56%)\nconservation: published + quarantined = staged: True; a row in both tables: 0\nquarantine reason: duplicate_order | 40\nquarantine reason: store_exists | 25\nquarantine reason: amount_positive | 12\nquarantine reason: not_in_future | 9\nquarantine reason: status_known | 6\noutcome: bad_email | injected 14 | quarantined 0 | repaired 0 | flagged 14 | published unseen 0\noutcome: duplicate | injected 40 | quarantined 40 | repaired 0 | flagged 0 | published unseen 0\noutcome: future | injected 9 | quarantined 9 | repaired 0 | flagged 0 | published unseen 0\noutcome: mismatch | injected 18 | quarantined 0 | repaired 0 | flagged 18 | published unseen 0\noutcome: negative | injected 12 | quarantined 12 | repaired 0 | flagged 0 | published unseen 0\noutcome: no_payment | injected 14 | quarantined 0 | repaired 0 | flagged 14 | published unseen 0\noutcome: null_customer | injected 30 | quarantined 0 | repaired 0 | flagged 30 | published unseen 0\noutcome: null_status | injected 6 | quarantined 6 | repaired 0 | flagged 0 | published unseen 0\noutcome: orphan_store | injected 25 | quarantined 25 | repaired 0 | flagged 0 | published unseen 0\noutcome: status_alias | injected 8 | quarantined 0 | repaired 8 | flagged 0 | published unseen 0\noutcome: status_case | injected 25 | quarantined 0 | repaired 25 | flagged 0 | published unseen 0\noutcome: status_space | injected 15 | quarantined 0 | repaired 15 | flagged 0 | published unseen 0\noutcome: unit_change | injected 67 | quarantined 0 | repaired 0 | flagged 67 | published unseen 0\ntrap: NOT (status_clean NOT IN ...) gives a good table of 2012 rows, status_clean NOT IN ... gives a bad table of 0 rows, so 6 of 2018 rows are in neither\npolicy: payment rule warn | stop above 1% | quarantined 92 | share 4.56% | decision STOP | published 0 | flagged 0 | defective rows published 0\npolicy: payment rule warn | stop above 3% | quarantined 92 | share 4.56% | decision STOP | published 0 | flagged 0 | defective rows published 0\npolicy: payment rule warn | stop above 5% | quarantined 92 | share 4.56% | decision PUBLISH | published 1926 | flagged 143 | defective rows published 143\npolicy: payment rule warn | stop above 10% | quarantined 92 | share 4.56% | decision PUBLISH | published 1926 | flagged 143 | defective rows published 143\npolicy: payment rule error | stop above 1% | quarantined 177 | share 8.77% | decision STOP | published 0 | flagged 0 | defective rows published 0\npolicy: payment rule error | stop above 3% | quarantined 177 | share 8.77% | decision STOP | published 0 | flagged 0 | defective rows published 0\npolicy: payment rule error | stop above 5% | quarantined 177 | share 8.77% | decision STOP | published 0 | flagged 0 | defective rows published 0\npolicy: payment rule error | stop above 10% | quarantined 177 | share 8.77% | decision PUBLISH | published 1841 | flagged 58 | defective rows published 58\npolicy: no gate | published 2018 | defective rows published 283\nvolume: days checked 62 | days flagged 1 | 2026-02-14 count 0, mean 22.1, sd 0.45, z -49.4\nvolume: a day with half the orders (11) on 2026-02-15 | baseline with the empty day: mean 21.4, sd 4.21, z -2.5 | baseline without it: mean 22.1, sd 0.46, z -24.4\nfreshness: orders | lag 2.0 hours | SLA 24 | ok\nfreshness: payments | lag 29.0 hours | SLA 24 | STOP\ndrift: baseline 1801 orders before 2026-03-25, current 156 orders from 2026-03-25\ndrift: mean amount 1214 before, 612 now (-50%)\ndrift: PSI all orders 1.516\ndrift: PSI channel app 0.111 | orders now 45 | mean 1211 before, 1052 now\ndrift: PSI channel store 0.069 | orders now 44 | mean 1212 before, 1077 now\ndrift: PSI channel web 7.375 | orders now 67 | mean 1218 before, 10 now\ndrift: rule of thumb: below 0.10 steady, 0.10 to 0.25 moderate, above 0.25 large\ndrift: noise all orders | a window of 156 orders when nothing changed: mean PSI 0.066, 95th percentile 0.126, above 0.10 in 14% of 2000 splits\ndrift: noise app | a window of 45 orders when nothing changed: mean PSI 0.103, 95th percentile 0.250, above 0.10 in 42% of 2000 splits\ndrift: noise store | a window of 44 orders when nothing changed: mean PSI 0.101, 95th percentile 0.257, above 0.10 in 40% of 2000 splits\ndrift: noise web | a window of 67 orders when nothing changed: mean PSI 0.070, 95th percentile 0.170, above 0.10 in 22% of 2000 splits\nmutation baseline: 516 rows in the clean table, 11 rules, rows failing any rule: 0\nmutation: duplicate_order | the same order loaded twice | caught\nmutation: amount_positive | amount is -5 | caught\nmutation: amount_positive_weak | amount is -5 | caught\nmutation: amount_positive | amount is 0 | caught\nmutation: amount_positive_weak | amount is 0 | MISSED\nmutation: amount_positive | amount is NULL | caught\nmutation: amount_positive_weak | amount is NULL | MISSED\nmutation: status_known | status is Pending | caught\nmutation: status_known_weak | status is Pending | caught\nmutation: status_known | status is NULL | caught\nmutation: status_known_weak | status is NULL | MISSED\nmutation: not_in_future | placed one hour after the load | caught\nmutation: store_exists | store 99 | caught\nmutation: store_exists | store is NULL | caught\nmutation: customer_present | a web order without a customer | caught\nmutation: email_format | email is n/a | caught\nmutation: amount_matches_payment | amount is 1 cent off | caught\nmutation: payment_exists | the payment is missing | caught\nmutation score: duplicate_order | caught 1 of 1\nmutation score: amount_positive | caught 3 of 3\nmutation score: status_known | caught 2 of 2\nmutation score: not_in_future | caught 1 of 1\nmutation score: store_exists | caught 2 of 2\nmutation score: customer_present | caught 1 of 1\nmutation score: email_format | caught 1 of 1\nmutation score: amount_matches_payment | caught 1 of 1\nmutation score: payment_exists | caught 1 of 1\nmutation score: amount_positive_weak | caught 1 of 3\nmutation score: status_known_weak | caught 1 of 2",
  "lineage.run": "python lineage.py\nmodels: ran 6 in order | stg_orders 1978 rows, stg_payments 1906 rows, fct_orders 1978 rows, daily_sales 206 rows, store_scorecard 12 rows, customer_ltv 188 rows\nedge: stg_orders <- raw_orders\ncolumn: stg_orders.order_id <- raw_orders.order_id\ncolumn: stg_orders.customer_id <- raw_orders.customer_id\ncolumn: stg_orders.store_id <- raw_orders.store_id\ncolumn: stg_orders.status <- raw_orders.status\ncolumn: stg_orders.placed_at <- raw_orders.placed_at\ncolumn: stg_orders.order_date <- raw_orders.placed_at\ncolumn: stg_orders.amount_cents <- raw_orders.amount_cents\nedge: stg_payments <- raw_payments\ncolumn: stg_payments.order_id <- raw_payments.order_id\ncolumn: stg_payments.paid_cents <- raw_payments.paid_cents\ncolumn: stg_payments.paid_at <- raw_payments.paid_at\nedge: fct_orders <- stg_orders\nedge: fct_orders <- stg_payments\ncolumn: fct_orders.order_id <- stg_orders.order_id\ncolumn: fct_orders.store_id <- stg_orders.store_id\ncolumn: fct_orders.order_date <- stg_orders.order_date\ncolumn: fct_orders.status <- stg_orders.status\ncolumn: fct_orders.amount_cents <- stg_orders.amount_cents\ncolumn: fct_orders.paid_cents <- stg_payments.paid_cents\ncolumn: fct_orders.unpaid_cents <- stg_orders.amount_cents\ncolumn: fct_orders.unpaid_cents <- stg_payments.paid_cents\nedge: daily_sales <- fct_orders\ncolumn: daily_sales.order_date <- fct_orders.order_date\ncolumn: daily_sales.store_id <- fct_orders.store_id\ncolumn: daily_sales.revenue_cents <- fct_orders.amount_cents\nedge: store_scorecard <- daily_sales\nedge: store_scorecard <- stores\ncolumn: store_scorecard.city <- stores.city\ncolumn: store_scorecard.region <- stores.region\ncolumn: store_scorecard.revenue_cents <- daily_sales.revenue_cents\ncolumn: store_scorecard.orders <- daily_sales.orders\ncolumn: store_scorecard.avg_order_cents <- daily_sales.orders\ncolumn: store_scorecard.avg_order_cents <- daily_sales.revenue_cents\nedge: customer_ltv <- stg_orders\ncolumn: customer_ltv.customer_id <- stg_orders.customer_id\ncolumn: customer_ltv.lifetime_cents <- stg_orders.amount_cents\ncolumn: customer_ltv.first_order_date <- stg_orders.order_date\nlineage: 8 table edges, 30 column edges\nimpact: raw_orders.amount_cents | tables a table-level tool would warn about 5 | columns that really use it 7 | in 5 tables\nreach: raw_orders.amount_cents | 1 hop | stg_orders.amount_cents\nreach: raw_orders.amount_cents | 2 hops | customer_ltv.lifetime_cents\nreach: raw_orders.amount_cents | 2 hops | fct_orders.amount_cents\nreach: raw_orders.amount_cents | 2 hops | fct_orders.unpaid_cents\nreach: raw_orders.amount_cents | 3 hops | daily_sales.revenue_cents\nreach: raw_orders.amount_cents | 4 hops | store_scorecard.avg_order_cents\nreach: raw_orders.amount_cents | 4 hops | store_scorecard.revenue_cents\nimpact: raw_orders.customer_id | tables a table-level tool would warn about 5 | columns that really use it 2 | in 2 tables\nreach: raw_orders.customer_id | 1 hop | stg_orders.customer_id\nreach: raw_orders.customer_id | 2 hops | customer_ltv.customer_id\nimpact: raw_orders.email | tables a table-level tool would warn about 5 | columns that really use it 0 | in 0 tables\nimpact: raw_orders.channel | tables a table-level tool would warn about 5 | columns that really use it 0 | in 0 tables\nroot: store_scorecard.avg_order_cents comes from raw_orders.amount_cents\nroot: customer_ltv.lifetime_cents comes from raw_orders.amount_cents\nwalk: the recursive query and a walk in Python found the same columns: True\nnotify: if raw_orders.amount_cents changes: marketing-analytics (the weekly marketing email); analytics (daily_sales); analytics (fct_orders); data-platform (stg_orders); finance-analytics (the revenue dashboard)\nopenlineage: the event that says the job daily_sales finished. The full event has 151 lines; the fields _producer, _schemaURL, the schema facets and the empty fields are left out here\n{\n  \"eventTime\": \"2026-04-01T06:30:00+00:00\",\n  \"eventType\": \"COMPLETE\",\n  \"inputs\": [\n    {\n      \"name\": \"fct_orders\",\n      \"namespace\": \"duckdb://brewline\"\n    }\n  ],\n  \"job\": {\n    \"facets\": {\n      \"jobType\": {\n        \"integration\": \"DUCKDB\",\n        \"jobType\": \"QUERY\",\n        \"processingType\": \"BATCH\"\n      }\n    },\n    \"name\": \"daily_sales\",\n    \"namespace\": \"brewline\"\n  },\n  \"outputs\": [\n    {\n      \"facets\": {\n        \"columnLineage\": {\n          \"fields\": {\n            \"order_date\": {\n              \"inputFields\": [\n                {\n                  \"field\": \"order_date\",\n                  \"name\": \"fct_orders\",\n                  \"namespace\": \"duckdb://brewline\"\n                }\n              ],\n              \"transformationType\": \"IDENTITY\"\n            },\n            \"revenue_cents\": {\n              \"inputFields\": [\n                {\n                  \"field\": \"amount_cents\",\n                  \"name\": \"fct_orders\",\n                  \"namespace\": \"duckdb://brewline\"\n                }\n              ],\n              \"transformationType\": \"AGGREGATION\"\n            },\n            \"store_id\": {\n              \"inputFields\": [\n                {\n                  \"field\": \"store_id\",\n                  \"name\": \"fct_orders\",\n                  \"namespace\": \"duckdb://brewline\"\n                }\n              ],\n              \"transformationType\": \"IDENTITY\"\n            }\n          }\n        }\n      },\n      \"name\": \"daily_sales\",\n      \"namespace\": \"duckdb://brewline\"\n    }\n  ],\n  \"producer\": \"https://brewline.example/quality-course\",\n  \"run\": {\n    \"runId\": \"0192a000-0000-7000-8000-000000000001\"\n  }\n}\nopenlineage: eventType COMPLETE, 1 input, 1 output, 3 output columns with lineage (orders is count(*), it reads no column)",
  "openlineage.event": "{\n  \"eventTime\": \"2026-04-01T06:30:00+00:00\",\n  \"eventType\": \"COMPLETE\",\n  \"inputs\": [\n    {\n      \"name\": \"fct_orders\",\n      \"namespace\": \"duckdb://brewline\"\n    }\n  ],\n  \"job\": {\n    \"facets\": {\n      \"jobType\": {\n        \"integration\": \"DUCKDB\",\n        \"jobType\": \"QUERY\",\n        \"processingType\": \"BATCH\"\n      }\n    },\n    \"name\": \"daily_sales\",\n    \"namespace\": \"brewline\"\n  },\n  \"outputs\": [\n    {\n      \"facets\": {\n        \"columnLineage\": {\n          \"fields\": {\n            \"order_date\": {\n              \"inputFields\": [\n                {\n                  \"field\": \"order_date\",\n                  \"name\": \"fct_orders\",\n                  \"namespace\": \"duckdb://brewline\"\n                }\n              ],\n              \"transformationType\": \"IDENTITY\"\n            },\n            \"revenue_cents\": {\n              \"inputFields\": [\n                {\n                  \"field\": \"amount_cents\",\n                  \"name\": \"fct_orders\",\n                  \"namespace\": \"duckdb://brewline\"\n                }\n              ],\n              \"transformationType\": \"AGGREGATION\"\n            },\n            \"store_id\": {\n              \"inputFields\": [\n                {\n                  \"field\": \"store_id\",\n                  \"name\": \"fct_orders\",\n                  \"namespace\": \"duckdb://brewline\"\n                }\n              ],\n              \"transformationType\": \"IDENTITY\"\n            }\n          }\n        }\n      },\n      \"name\": \"daily_sales\",\n      \"namespace\": \"duckdb://brewline\"\n    }\n  ],\n  \"producer\": \"https://brewline.example/quality-course\",\n  \"run\": {\n    \"runId\": \"0192a000-0000-7000-8000-000000000001\"\n  }\n}",
  "privacy.run": "python privacy.py\npii: raw_orders.email | by its name: email | by its values: email 1839 | of 1853 values\npii: customers_pii.name | by its name: name | by its values: nothing | of 200 values\npii: customers_pii.email | by its name: email | by its values: email 200 | of 200 values\npii: customers_pii.phone | by its name: phone | by its values: phone 200 | of 200 values\npii: customers_pii.postcode | by its name: postcode | by its values: postcode 200 | of 200 values\npii: customers_pii.birth_year | by its name: birth year | by its values: nothing | of a number column, not scanned\npii: support_notes.note | by its name: nothing | by its values: email 4, phone 3 | of 61 values\ntoken: customer17@mail.example becomes b540e45fd97e060b\ntoken: orders joined to customers on the email 1839 rows, on the token 1839 rows\ntoken: the same email with another key gives a345596f92c39b34, so two environments with two keys cannot be joined\nattack: 1,000 guessed emails against 200 plain SHA-256 hashes: 200 found\nattack: the same guesses against 200 keyed tokens: 0 found\nk: postcode and year of birth | groups 200 | smallest group (k) 1 | largest group 1 | people in a group of fewer than 8: 200\nk: 3 digits of the postcode and the decade | groups 25 | smallest group (k) 5 | largest group 9 | people in a group of fewer than 8: 26\nk: 3 digits of the postcode and 20 years | groups 15 | smallest group (k) 5 | largest group 18 | people in a group of fewer than 8: 26\nk: 3 digits of the postcode only | groups 5 | smallest group (k) 40 | largest group 40 | people in a group of fewer than 8: 0\nk: 3 digits and the decade, with the groups of fewer than 8 people removed: 5 groups removed, 174 people left of 200\nerase: customer 17 before | customers_pii 1, raw_orders 10, support_notes 3, customer_ltv 1\nerase: deleted 1 row of customers_pii, made 10 orders anonymous (finance keeps the amounts), deleted 2 row of support_notes\nerase: customer 17 after the deletes | support_notes 1, customer_ltv 1\nerase: customer 17 after the rebuild of customer_ltv and the scrub of the free text | nothing found\nretention: support_notes keep 365 days | before 59 rows | deleted 14 | after 45\nview: analyst sees order 1 email c***@mail.example\nview: analyst sees order 2 email c***@mail.example\nview: analyst sees order 4 email c***@mail.example\nview: steward sees order 1 email customer14@mail.example\nview: steward sees order 2 email customer27@mail.example\nview: steward sees order 4 email customer53@mail.example",
  "profile.run": "python profile.py\nfeed: 2018 rows, 1978 distinct order_id, placed from 2026-01-01 to 2026-04-02\npayments: 1906 rows, stores: 12 rows\ncheck: completeness | customer_id missing outside the store channel | failing 30 | injected 30 | found 30 | also wrong 0 | false alarms 0\ncheck: completeness | status missing | failing 6 | injected 6 | found 6 | also wrong 0 | false alarms 0\ncheck: validity | amount_cents is not above 0 | failing 12 | injected 12 | found 12 | also wrong 0 | false alarms 0\ncheck: validity | status is outside the allowed list | failing 48 | injected 48 | found 48 | also wrong 0 | false alarms 0\ncheck: validity | placed_at is after the load | failing 9 | injected 9 | found 9 | also wrong 0 | false alarms 0\ncheck: validity | email is not an address | failing 14 | injected 14 | found 14 | also wrong 0 | false alarms 0\ncheck: consistency | store_id has no row in stores | failing 25 | injected 25 | found 25 | also wrong 0 | false alarms 0\ncheck: accuracy | amount differs from the payment system | failing 97 | injected 18 | found 18 | also wrong 79 | false alarms 0\ncheck: accuracy | completed order has no payment | failing 14 | injected 14 | found 14 | also wrong 0 | false alarms 0\ncheck: uniqueness | order_id appears more than once | failing 40 | injected 40 | found 40 | also wrong 0 | false alarms 0\ncheck: consistency | payment has no order | failing 22 | injected 22 | found 22 | also wrong 0 | false alarms 0\ncheck: completeness | a day between the first and the last has no orders | failing 1 | injected 1 | found 1 | also wrong 0 | false alarms 0\nfreshness: orders feed loaded 2.0 hours ago, SLA 24 hours: on time\nfreshness: payments feed loaded 29.0 hours ago, SLA 24 hours: LATE\ntrap: status NOT IN (...) finds 48 rows, and 54 once the NULL statuses are counted (a NULL is never \"not in\" anything)\ntrap: count(*) is 2018, count(email) is 1853, count(DISTINCT order_id) is 1978\ntrap: GROUP BY day returns 89 days, so the day with no orders never appears in it; the calendar join found 1\ntrap: the amounts of 67 web orders are 100 times too small and still above 0, so the check on amount_cents has nothing to say about them\nsummary: 283 defects of 13 kinds were put in, and every kind was found by at least one check above",
  "tool.versions": "python --version\nPython 3.13.18\n\npip list | grep -E \"duckdb|jsonschema|sqlglot|PyYAML|openlineage\"\nduckdb 2.0.1\njsonschema 4.26.0\nsqlglot 30.40.0\nPyYAML 6.0.4\nopenlineage-python 1.56.0"
 }
};
