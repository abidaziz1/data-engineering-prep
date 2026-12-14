window.LAB = window.LAB || {};
LAB.round = {
 "meta": {
  "duckdb": "2.0.1",
  "python": "3.13.18",
  "recorded_on": "2026-12-14",
  "clocks": [
   "UTC",
   "Chicago"
  ],
  "bad_order": 100,
  "note": "Recorded by project-elt/verify/capture_round.py. The nine warehouses are stand-ins that hold the three tables that a gate reads. Nothing ran dlt, dbt or Airflow."
 },
 "files": {
  "solution": "import duckdb\n\nimport shop_api\n\n\ndef run(day, warehouse):\n    con = duckdb.connect(warehouse, read_only=True)\n\n    def one(sql):\n        return con.execute(sql).fetchone()[0]\n\n    # The warehouse may be ahead of the day of the run (a backfill), so compare with the shop\n    # as of the newest day that it holds. The shop counts days in UTC: take the date in UTC,\n    # not in the time zone of the machine.\n    newest = one(\"select max(cast(timezone('UTC', updated_at) as date)) from raw.orders\")\n    day = max(day, (newest - shop_api.DAY1.date()).days + 1)\n    shop = shop_api.orders_on(day)\n    shop_revenue = sum(o['total_cents'] for o in shop.values())\n    not_refunded = sum(o['total_cents'] for o in shop.values() if o['status'] != 'REFUNDED')\n\n    raw_rows = one('select count(*) from raw.orders')\n    raw_ids = one('select count(distinct id) from raw.orders')\n    raw_revenue = one('select sum(total_cents) from raw.orders')\n    fct_rows = one('select count(*) from main.fct_orders')\n    fct_revenue = one('select sum(total_cents) from main.fct_orders')\n    mart_revenue = one('select sum(revenue_cents) from main.orders_daily')\n\n    # (name, what the warehouse says, what it must equal)\n    checks = [\n        ('raw.orders: rows equal distinct ids', raw_rows, raw_ids),\n        ('raw.orders: orders equal the orders of the shop', raw_ids, len(shop)),\n        ('raw.orders: revenue equals the revenue of the shop', raw_revenue, shop_revenue),\n        ('fct_orders: one row for each order', fct_rows, len(shop)),\n        ('fct_orders: revenue equals raw.orders', fct_revenue, raw_revenue),\n        ('orders_daily: revenue equals the orders that were not refunded', mart_revenue, not_refunded),\n    ]\n    for name, got, want in checks:\n        status = 'PASS' if got == want else 'FAIL'\n        note = '' if got == want else ' (expected %s)' % want\n        print('%s %s: %s%s' % (status, name, got, note))\n    return all(got == want for _, got, want in checks)\n",
  "starter": "import duckdb\n\nimport shop_api\n\n\ndef run(day, warehouse):\n    con = duckdb.connect(warehouse, read_only=True)\n    shop = shop_api.orders_on(day)\n    # your checks here: print one line for each, and return True only if all six pass\n    return True\n",
  "wrong/run_day": "import duckdb\n\nimport shop_api\n\n\ndef run(day, warehouse):\n    con = duckdb.connect(warehouse, read_only=True)\n\n    def one(sql):\n        return con.execute(sql).fetchone()[0]\n\n    shop = shop_api.orders_on(day)\n    shop_revenue = sum(o['total_cents'] for o in shop.values())\n    not_refunded = sum(o['total_cents'] for o in shop.values() if o['status'] != 'REFUNDED')\n\n    raw_rows = one('select count(*) from raw.orders')\n    raw_ids = one('select count(distinct id) from raw.orders')\n    raw_revenue = one('select sum(total_cents) from raw.orders')\n    fct_rows = one('select count(*) from main.fct_orders')\n    fct_revenue = one('select sum(total_cents) from main.fct_orders')\n    mart_revenue = one('select sum(revenue_cents) from main.orders_daily')\n\n    # (name, what the warehouse says, what it must equal)\n    checks = [\n        ('raw.orders: rows equal distinct ids', raw_rows, raw_ids),\n        ('raw.orders: orders equal the orders of the shop', raw_ids, len(shop)),\n        ('raw.orders: revenue equals the revenue of the shop', raw_revenue, shop_revenue),\n        ('fct_orders: one row for each order', fct_rows, len(shop)),\n        ('fct_orders: revenue equals raw.orders', fct_revenue, raw_revenue),\n        ('orders_daily: revenue equals the orders that were not refunded', mart_revenue, not_refunded),\n    ]\n    for name, got, want in checks:\n        status = 'PASS' if got == want else 'FAIL'\n        note = '' if got == want else ' (expected %s)' % want\n        print('%s %s: %s%s' % (status, name, got, note))\n    return all(got == want for _, got, want in checks)\n",
  "wrong/newest_day_only": "import duckdb\n\nimport shop_api\n\n\ndef run(day, warehouse):\n    con = duckdb.connect(warehouse, read_only=True)\n\n    def one(sql):\n        return con.execute(sql).fetchone()[0]\n\n    # Compare with the shop as of the newest day that the warehouse holds.\n    newest = one(\"select max(cast(timezone('UTC', updated_at) as date)) from raw.orders\")\n    day = (newest - shop_api.DAY1.date()).days + 1\n    shop = shop_api.orders_on(day)\n    shop_revenue = sum(o['total_cents'] for o in shop.values())\n    not_refunded = sum(o['total_cents'] for o in shop.values() if o['status'] != 'REFUNDED')\n\n    raw_rows = one('select count(*) from raw.orders')\n    raw_ids = one('select count(distinct id) from raw.orders')\n    raw_revenue = one('select sum(total_cents) from raw.orders')\n    fct_rows = one('select count(*) from main.fct_orders')\n    fct_revenue = one('select sum(total_cents) from main.fct_orders')\n    mart_revenue = one('select sum(revenue_cents) from main.orders_daily')\n\n    # (name, what the warehouse says, what it must equal)\n    checks = [\n        ('raw.orders: rows equal distinct ids', raw_rows, raw_ids),\n        ('raw.orders: orders equal the orders of the shop', raw_ids, len(shop)),\n        ('raw.orders: revenue equals the revenue of the shop', raw_revenue, shop_revenue),\n        ('fct_orders: one row for each order', fct_rows, len(shop)),\n        ('fct_orders: revenue equals raw.orders', fct_revenue, raw_revenue),\n        ('orders_daily: revenue equals the orders that were not refunded', mart_revenue, not_refunded),\n    ]\n    for name, got, want in checks:\n        status = 'PASS' if got == want else 'FAIL'\n        note = '' if got == want else ' (expected %s)' % want\n        print('%s %s: %s%s' % (status, name, got, note))\n    return all(got == want for _, got, want in checks)\n",
  "wrong/plain_cast": "import duckdb\n\nimport shop_api\n\n\ndef run(day, warehouse):\n    con = duckdb.connect(warehouse, read_only=True)\n\n    def one(sql):\n        return con.execute(sql).fetchone()[0]\n\n    # The warehouse may be ahead of the day of the run (a backfill), so compare with the shop\n    # as of the newest day that it holds.\n    newest = one('select max(cast(updated_at as date)) from raw.orders')\n    day = max(day, (newest - shop_api.DAY1.date()).days + 1)\n    shop = shop_api.orders_on(day)\n    shop_revenue = sum(o['total_cents'] for o in shop.values())\n    not_refunded = sum(o['total_cents'] for o in shop.values() if o['status'] != 'REFUNDED')\n\n    raw_rows = one('select count(*) from raw.orders')\n    raw_ids = one('select count(distinct id) from raw.orders')\n    raw_revenue = one('select sum(total_cents) from raw.orders')\n    fct_rows = one('select count(*) from main.fct_orders')\n    fct_revenue = one('select sum(total_cents) from main.fct_orders')\n    mart_revenue = one('select sum(revenue_cents) from main.orders_daily')\n\n    # (name, what the warehouse says, what it must equal)\n    checks = [\n        ('raw.orders: rows equal distinct ids', raw_rows, raw_ids),\n        ('raw.orders: orders equal the orders of the shop', raw_ids, len(shop)),\n        ('raw.orders: revenue equals the revenue of the shop', raw_revenue, shop_revenue),\n        ('fct_orders: one row for each order', fct_rows, len(shop)),\n        ('fct_orders: revenue equals raw.orders', fct_revenue, raw_revenue),\n        ('orders_daily: revenue equals the orders that were not refunded', mart_revenue, not_refunded),\n    ]\n    for name, got, want in checks:\n        status = 'PASS' if got == want else 'FAIL'\n        note = '' if got == want else ' (expected %s)' % want\n        print('%s %s: %s%s' % (status, name, got, note))\n    return all(got == want for _, got, want in checks)\n",
  "wrong/tolerance": "import duckdb\n\nimport shop_api\n\n\ndef run(day, warehouse):\n    con = duckdb.connect(warehouse, read_only=True)\n\n    def one(sql):\n        return con.execute(sql).fetchone()[0]\n\n    # The warehouse may be ahead of the day of the run (a backfill), so compare with the shop\n    # as of the newest day that it holds. The shop counts days in UTC: take the date in UTC,\n    # not in the time zone of the machine.\n    newest = one(\"select max(cast(timezone('UTC', updated_at) as date)) from raw.orders\")\n    day = max(day, (newest - shop_api.DAY1.date()).days + 1)\n    shop = shop_api.orders_on(day)\n    shop_revenue = sum(o['total_cents'] for o in shop.values())\n    not_refunded = sum(o['total_cents'] for o in shop.values() if o['status'] != 'REFUNDED')\n\n    raw_rows = one('select count(*) from raw.orders')\n    raw_ids = one('select count(distinct id) from raw.orders')\n    raw_revenue = one('select sum(total_cents) from raw.orders')\n    fct_rows = one('select count(*) from main.fct_orders')\n    fct_revenue = one('select sum(total_cents) from main.fct_orders')\n    mart_revenue = one('select sum(revenue_cents) from main.orders_daily')\n\n    # (name, what the warehouse says, what it must equal)\n    checks = [\n        ('raw.orders: rows equal distinct ids', raw_rows, raw_ids),\n        ('raw.orders: orders equal the orders of the shop', raw_ids, len(shop)),\n        ('raw.orders: revenue equals the revenue of the shop', raw_revenue, shop_revenue),\n        ('fct_orders: one row for each order', fct_rows, len(shop)),\n        ('fct_orders: revenue equals raw.orders', fct_revenue, raw_revenue),\n        ('orders_daily: revenue equals the orders that were not refunded', mart_revenue, not_refunded),\n    ]\n    def close(name, got, want):\n        # A cent or two looks like rounding, so the revenue may be off by up to one dollar.\n        return abs(got - want) <= (100 if 'revenue' in name else 0)\n\n    for name, got, want in checks:\n        status = 'PASS' if close(name, got, want) else 'FAIL'\n        note = '' if got == want else ' (expected %s)' % want\n        print('%s %s: %s%s' % (status, name, got, note))\n    return all(close(name, got, want) for name, got, want in checks)\n",
  "wrong/forgets_refunds": "import duckdb\n\nimport shop_api\n\n\ndef run(day, warehouse):\n    con = duckdb.connect(warehouse, read_only=True)\n\n    def one(sql):\n        return con.execute(sql).fetchone()[0]\n\n    # The warehouse may be ahead of the day of the run (a backfill), so compare with the shop\n    # as of the newest day that it holds. The shop counts days in UTC: take the date in UTC,\n    # not in the time zone of the machine.\n    newest = one(\"select max(cast(timezone('UTC', updated_at) as date)) from raw.orders\")\n    day = max(day, (newest - shop_api.DAY1.date()).days + 1)\n    shop = shop_api.orders_on(day)\n    shop_revenue = sum(o['total_cents'] for o in shop.values())\n    not_refunded = sum(o['total_cents'] for o in shop.values())\n\n    raw_rows = one('select count(*) from raw.orders')\n    raw_ids = one('select count(distinct id) from raw.orders')\n    raw_revenue = one('select sum(total_cents) from raw.orders')\n    fct_rows = one('select count(*) from main.fct_orders')\n    fct_revenue = one('select sum(total_cents) from main.fct_orders')\n    mart_revenue = one('select sum(revenue_cents) from main.orders_daily')\n\n    # (name, what the warehouse says, what it must equal)\n    checks = [\n        ('raw.orders: rows equal distinct ids', raw_rows, raw_ids),\n        ('raw.orders: orders equal the orders of the shop', raw_ids, len(shop)),\n        ('raw.orders: revenue equals the revenue of the shop', raw_revenue, shop_revenue),\n        ('fct_orders: one row for each order', fct_rows, len(shop)),\n        ('fct_orders: revenue equals raw.orders', fct_revenue, raw_revenue),\n        ('orders_daily: revenue equals the orders that were not refunded', mart_revenue, not_refunded),\n    ]\n    for name, got, want in checks:\n        status = 'PASS' if got == want else 'FAIL'\n        note = '' if got == want else ' (expected %s)' % want\n        print('%s %s: %s%s' % (status, name, got, note))\n    return all(got == want for _, got, want in checks)\n",
  "wrong/stops_at_first": "import duckdb\n\nimport shop_api\n\n\ndef run(day, warehouse):\n    con = duckdb.connect(warehouse, read_only=True)\n\n    def one(sql):\n        return con.execute(sql).fetchone()[0]\n\n    # The warehouse may be ahead of the day of the run (a backfill), so compare with the shop\n    # as of the newest day that it holds. The shop counts days in UTC: take the date in UTC,\n    # not in the time zone of the machine.\n    newest = one(\"select max(cast(timezone('UTC', updated_at) as date)) from raw.orders\")\n    day = max(day, (newest - shop_api.DAY1.date()).days + 1)\n    shop = shop_api.orders_on(day)\n    shop_revenue = sum(o['total_cents'] for o in shop.values())\n    not_refunded = sum(o['total_cents'] for o in shop.values() if o['status'] != 'REFUNDED')\n\n    raw_rows = one('select count(*) from raw.orders')\n    raw_ids = one('select count(distinct id) from raw.orders')\n    raw_revenue = one('select sum(total_cents) from raw.orders')\n    fct_rows = one('select count(*) from main.fct_orders')\n    fct_revenue = one('select sum(total_cents) from main.fct_orders')\n    mart_revenue = one('select sum(revenue_cents) from main.orders_daily')\n\n    # (name, what the warehouse says, what it must equal)\n    checks = [\n        ('raw.orders: rows equal distinct ids', raw_rows, raw_ids),\n        ('raw.orders: orders equal the orders of the shop', raw_ids, len(shop)),\n        ('raw.orders: revenue equals the revenue of the shop', raw_revenue, shop_revenue),\n        ('fct_orders: one row for each order', fct_rows, len(shop)),\n        ('fct_orders: revenue equals raw.orders', fct_revenue, raw_revenue),\n        ('orders_daily: revenue equals the orders that were not refunded', mart_revenue, not_refunded),\n    ]\n    for name, got, want in checks:\n        if got != want:\n            print('FAIL %s: %s (expected %s)' % (name, got, want))\n            return False\n        print('PASS %s: %s' % (name, got))\n    return True\n"
 },
 "diff": {
  "run_day": {
   "removed": [
    "    # The warehouse may be ahead of the day of the run (a backfill), so compare with the shop",
    "    # as of the newest day that it holds. The shop counts days in UTC: take the date in UTC,",
    "    # not in the time zone of the machine.",
    "    newest = one(\"select max(cast(timezone('UTC', updated_at) as date)) from raw.orders\")",
    "    day = max(day, (newest - shop_api.DAY1.date()).days + 1)"
   ],
   "added": []
  },
  "newest_day_only": {
   "removed": [
    "    # The warehouse may be ahead of the day of the run (a backfill), so compare with the shop",
    "    # as of the newest day that it holds. The shop counts days in UTC: take the date in UTC,",
    "    # not in the time zone of the machine.",
    "    day = max(day, (newest - shop_api.DAY1.date()).days + 1)"
   ],
   "added": [
    "    # Compare with the shop as of the newest day that the warehouse holds.",
    "    day = (newest - shop_api.DAY1.date()).days + 1"
   ]
  },
  "plain_cast": {
   "removed": [
    "    # as of the newest day that it holds. The shop counts days in UTC: take the date in UTC,",
    "    # not in the time zone of the machine.",
    "    newest = one(\"select max(cast(timezone('UTC', updated_at) as date)) from raw.orders\")"
   ],
   "added": [
    "    # as of the newest day that it holds.",
    "    newest = one('select max(cast(updated_at as date)) from raw.orders')"
   ]
  },
  "tolerance": {
   "removed": [
    "        status = 'PASS' if got == want else 'FAIL'",
    "    return all(got == want for _, got, want in checks)"
   ],
   "added": [
    "    def close(name, got, want):",
    "        # A cent or two looks like rounding, so the revenue may be off by up to one dollar.",
    "        return abs(got - want) <= (100 if 'revenue' in name else 0)",
    "",
    "        status = 'PASS' if close(name, got, want) else 'FAIL'",
    "    return all(close(name, got, want) for name, got, want in checks)"
   ]
  },
  "forgets_refunds": {
   "removed": [
    "    not_refunded = sum(o['total_cents'] for o in shop.values() if o['status'] != 'REFUNDED')"
   ],
   "added": [
    "    not_refunded = sum(o['total_cents'] for o in shop.values())"
   ]
  },
  "stops_at_first": {
   "removed": [
    "        status = 'PASS' if got == want else 'FAIL'",
    "        note = '' if got == want else ' (expected %s)' % want",
    "        print('%s %s: %s%s' % (status, name, got, note))",
    "    return all(got == want for _, got, want in checks)"
   ],
   "added": [
    "        if got != want:",
    "            print('FAIL %s: %s (expected %s)' % (name, got, want))",
    "            return False",
    "        print('PASS %s: %s' % (name, got))",
    "    return True"
   ]
  }
 },
 "scenarios": [
  {
   "id": "day1",
   "title": "Day 1",
   "run": 1,
   "holds": 1,
   "what": "Nothing is wrong",
   "fails": [],
   "facts": {
    "raw_rows": 200,
    "raw_distinct": 200,
    "raw_revenue": 1584500,
    "fct_rows": 200,
    "fct_revenue": 1584500,
    "mart_revenue": 1584500,
    "shop_day": 1,
    "shop_orders": 200,
    "shop_revenue": 1584500,
    "shop_not_refunded": 1584500
   }
  },
  {
   "id": "day2",
   "title": "Day 2",
   "run": 2,
   "holds": 2,
   "what": "Nothing is wrong. One order was refunded",
   "fails": [],
   "facts": {
    "raw_rows": 230,
    "raw_distinct": 230,
    "raw_revenue": 1825000,
    "fct_rows": 230,
    "fct_revenue": 1825000,
    "mart_revenue": 1823200,
    "shop_day": 2,
    "shop_orders": 230,
    "shop_revenue": 1825000,
    "shop_not_refunded": 1823200
   }
  },
  {
   "id": "day3",
   "title": "Day 3",
   "run": 3,
   "holds": 3,
   "what": "Nothing is wrong",
   "fails": [],
   "facts": {
    "raw_rows": 255,
    "raw_distinct": 255,
    "raw_revenue": 2021900,
    "fct_rows": 255,
    "fct_revenue": 2021900,
    "mart_revenue": 2020100,
    "shop_day": 3,
    "shop_orders": 255,
    "shop_revenue": 2021900,
    "shop_not_refunded": 2020100
   }
  },
  {
   "id": "backfill",
   "title": "A backfill of day 2",
   "run": 2,
   "holds": 3,
   "what": "Nothing is wrong. An old day runs after a newer one was loaded",
   "fails": [],
   "facts": {
    "raw_rows": 255,
    "raw_distinct": 255,
    "raw_revenue": 2021900,
    "fct_rows": 255,
    "fct_revenue": 2021900,
    "mart_revenue": 2020100,
    "shop_day": 3,
    "shop_orders": 255,
    "shop_revenue": 2021900,
    "shop_not_refunded": 2020100
   }
  },
  {
   "id": "behind",
   "title": "The load did not happen",
   "run": 3,
   "holds": 2,
   "what": "The warehouse is still at day 2",
   "fails": [
    2,
    3,
    4,
    6
   ],
   "facts": {
    "raw_rows": 230,
    "raw_distinct": 230,
    "raw_revenue": 1825000,
    "fct_rows": 230,
    "fct_revenue": 1825000,
    "mart_revenue": 1823200,
    "shop_day": 3,
    "shop_orders": 255,
    "shop_revenue": 2021900,
    "shop_not_refunded": 2020100
   }
  },
  {
   "id": "duplicate",
   "title": "An order loaded twice",
   "run": 3,
   "holds": 3,
   "what": "Order 100 is twice in raw.orders, and in the marts that are built from it",
   "fails": [
    1,
    3,
    4,
    6
   ],
   "facts": {
    "raw_rows": 256,
    "raw_distinct": 255,
    "raw_revenue": 2029100,
    "fct_rows": 256,
    "fct_revenue": 2029100,
    "mart_revenue": 2027300,
    "shop_day": 3,
    "shop_orders": 255,
    "shop_revenue": 2021900,
    "shop_not_refunded": 2020100
   }
  },
  {
   "id": "lost",
   "title": "An order lost",
   "run": 3,
   "holds": 3,
   "what": "Order 100 is missing from raw.orders, and from the marts",
   "fails": [
    2,
    3,
    4,
    6
   ],
   "facts": {
    "raw_rows": 254,
    "raw_distinct": 254,
    "raw_revenue": 2014700,
    "fct_rows": 254,
    "fct_revenue": 2014700,
    "mart_revenue": 2012900,
    "shop_day": 3,
    "shop_orders": 255,
    "shop_revenue": 2021900,
    "shop_not_refunded": 2020100
   }
  },
  {
   "id": "cent",
   "title": "One cent off",
   "run": 3,
   "holds": 3,
   "what": "The total of order 100 is one cent too high in raw.orders, and in the marts",
   "fails": [
    3,
    6
   ],
   "facts": {
    "raw_rows": 255,
    "raw_distinct": 255,
    "raw_revenue": 2021901,
    "fct_rows": 255,
    "fct_revenue": 2021901,
    "mart_revenue": 2020101,
    "shop_day": 3,
    "shop_orders": 255,
    "shop_revenue": 2021900,
    "shop_not_refunded": 2020100
   }
  },
  {
   "id": "stale",
   "title": "A mart that is behind",
   "run": 3,
   "holds": 3,
   "what": "raw.orders and fct_orders are at day 3, and orders_daily is still at day 2",
   "fails": [
    6
   ],
   "facts": {
    "raw_rows": 255,
    "raw_distinct": 255,
    "raw_revenue": 2021900,
    "fct_rows": 255,
    "fct_revenue": 2021900,
    "mart_revenue": 1823200,
    "shop_day": 3,
    "shop_orders": 255,
    "shop_revenue": 2021900,
    "shop_not_refunded": 2020100
   }
  }
 ],
 "samples": {
  "raw.orders": {
   "cols": [
    "id bigint",
    "store_id bigint",
    "status varchar",
    "total_cents bigint",
    "updated_at timestamptz"
   ],
   "rows": [
    [
     "1",
     "8",
     "SHIPPED",
     "4650",
     "2026-03-02 00:07:00+00:00"
    ],
    [
     "2",
     "3",
     "SHIPPED",
     "7750",
     "2026-03-02 00:14:00+00:00"
    ],
    [
     "3",
     "10",
     "SHIPPED",
     "4900",
     "2026-03-02 00:21:00+00:00"
    ]
   ],
   "total": 255
  },
  "main.fct_orders": {
   "cols": [
    "order_id bigint",
    "store_id bigint",
    "region varchar",
    "status varchar",
    "updated_date date",
    "total_cents bigint"
   ],
   "rows": [
    [
     "1",
     "8",
     "east",
     "SHIPPED",
     "2026-03-02",
     "4650"
    ],
    [
     "2",
     "3",
     "north",
     "SHIPPED",
     "2026-03-02",
     "7750"
    ],
    [
     "3",
     "10",
     "south",
     "SHIPPED",
     "2026-03-02",
     "4900"
    ]
   ],
   "total": 255
  },
  "main.orders_daily": {
   "cols": [
    "updated_date date",
    "region varchar",
    "orders bigint",
    "revenue_cents hugeint"
   ],
   "rows": [
    [
     "2026-03-01",
     "east",
     "58",
     "568350"
    ],
    [
     "2026-03-01",
     "north",
     "58",
     "691100"
    ],
    [
     "2026-03-01",
     "south",
     "58",
     "115650"
    ],
    [
     "2026-03-02",
     "east",
     "17",
     "163650"
    ],
    [
     "2026-03-02",
     "north",
     "17",
     "198550"
    ],
    [
     "2026-03-02",
     "south",
     "16",
     "31800"
    ],
    [
     "2026-03-03",
     "east",
     "10",
     "107400"
    ],
    [
     "2026-03-03",
     "north",
     "10",
     "119800"
    ],
    [
     "2026-03-03",
     "south",
     "10",
     "23800"
    ]
   ],
   "total": 9
  }
 },
 "probe": {
  "case": "backfill",
  "holds": 3,
  "UTC": {
   "plain": "2026-03-03",
   "utc": "2026-03-03"
  },
  "Chicago": {
   "plain": "2026-03-02",
   "utc": "2026-03-03"
  }
 },
 "checks": {
  "solution": [
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "day1",
    "clock": "UTC",
    "returned": true,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 200",
     "PASS raw.orders: orders equal the orders of the shop: 200",
     "PASS raw.orders: revenue equals the revenue of the shop: 1584500",
     "PASS fct_orders: one row for each order: 200",
     "PASS fct_orders: revenue equals raw.orders: 1584500",
     "PASS orders_daily: revenue equals the orders that were not refunded: 1584500"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "day1",
    "clock": "Chicago",
    "returned": true,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 200",
     "PASS raw.orders: orders equal the orders of the shop: 200",
     "PASS raw.orders: revenue equals the revenue of the shop: 1584500",
     "PASS fct_orders: one row for each order: 200",
     "PASS fct_orders: revenue equals raw.orders: 1584500",
     "PASS orders_daily: revenue equals the orders that were not refunded: 1584500"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "day2",
    "clock": "UTC",
    "returned": true,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 230",
     "PASS raw.orders: orders equal the orders of the shop: 230",
     "PASS raw.orders: revenue equals the revenue of the shop: 1825000",
     "PASS fct_orders: one row for each order: 230",
     "PASS fct_orders: revenue equals raw.orders: 1825000",
     "PASS orders_daily: revenue equals the orders that were not refunded: 1823200"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "day2",
    "clock": "Chicago",
    "returned": true,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 230",
     "PASS raw.orders: orders equal the orders of the shop: 230",
     "PASS raw.orders: revenue equals the revenue of the shop: 1825000",
     "PASS fct_orders: one row for each order: 230",
     "PASS fct_orders: revenue equals raw.orders: 1825000",
     "PASS orders_daily: revenue equals the orders that were not refunded: 1823200"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "day3",
    "clock": "UTC",
    "returned": true,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 255",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "PASS raw.orders: revenue equals the revenue of the shop: 2021900",
     "PASS fct_orders: one row for each order: 255",
     "PASS fct_orders: revenue equals raw.orders: 2021900",
     "PASS orders_daily: revenue equals the orders that were not refunded: 2020100"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "day3",
    "clock": "Chicago",
    "returned": true,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 255",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "PASS raw.orders: revenue equals the revenue of the shop: 2021900",
     "PASS fct_orders: one row for each order: 255",
     "PASS fct_orders: revenue equals raw.orders: 2021900",
     "PASS orders_daily: revenue equals the orders that were not refunded: 2020100"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "backfill",
    "clock": "UTC",
    "returned": true,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 255",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "PASS raw.orders: revenue equals the revenue of the shop: 2021900",
     "PASS fct_orders: one row for each order: 255",
     "PASS fct_orders: revenue equals raw.orders: 2021900",
     "PASS orders_daily: revenue equals the orders that were not refunded: 2020100"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "backfill",
    "clock": "Chicago",
    "returned": true,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 255",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "PASS raw.orders: revenue equals the revenue of the shop: 2021900",
     "PASS fct_orders: one row for each order: 255",
     "PASS fct_orders: revenue equals raw.orders: 2021900",
     "PASS orders_daily: revenue equals the orders that were not refunded: 2020100"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "behind",
    "clock": "UTC",
    "returned": false,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 230",
     "FAIL raw.orders: orders equal the orders of the shop: 230 (expected 255)",
     "FAIL raw.orders: revenue equals the revenue of the shop: 1825000 (expected 2021900)",
     "FAIL fct_orders: one row for each order: 230 (expected 255)",
     "PASS fct_orders: revenue equals raw.orders: 1825000",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 1823200 (expected 2020100)"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "behind",
    "clock": "Chicago",
    "returned": false,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 230",
     "FAIL raw.orders: orders equal the orders of the shop: 230 (expected 255)",
     "FAIL raw.orders: revenue equals the revenue of the shop: 1825000 (expected 2021900)",
     "FAIL fct_orders: one row for each order: 230 (expected 255)",
     "PASS fct_orders: revenue equals raw.orders: 1825000",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 1823200 (expected 2020100)"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "duplicate",
    "clock": "UTC",
    "returned": false,
    "lines": [
     "FAIL raw.orders: rows equal distinct ids: 256 (expected 255)",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "FAIL raw.orders: revenue equals the revenue of the shop: 2029100 (expected 2021900)",
     "FAIL fct_orders: one row for each order: 256 (expected 255)",
     "PASS fct_orders: revenue equals raw.orders: 2029100",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 2027300 (expected 2020100)"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "duplicate",
    "clock": "Chicago",
    "returned": false,
    "lines": [
     "FAIL raw.orders: rows equal distinct ids: 256 (expected 255)",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "FAIL raw.orders: revenue equals the revenue of the shop: 2029100 (expected 2021900)",
     "FAIL fct_orders: one row for each order: 256 (expected 255)",
     "PASS fct_orders: revenue equals raw.orders: 2029100",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 2027300 (expected 2020100)"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "lost",
    "clock": "UTC",
    "returned": false,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 254",
     "FAIL raw.orders: orders equal the orders of the shop: 254 (expected 255)",
     "FAIL raw.orders: revenue equals the revenue of the shop: 2014700 (expected 2021900)",
     "FAIL fct_orders: one row for each order: 254 (expected 255)",
     "PASS fct_orders: revenue equals raw.orders: 2014700",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 2012900 (expected 2020100)"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "lost",
    "clock": "Chicago",
    "returned": false,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 254",
     "FAIL raw.orders: orders equal the orders of the shop: 254 (expected 255)",
     "FAIL raw.orders: revenue equals the revenue of the shop: 2014700 (expected 2021900)",
     "FAIL fct_orders: one row for each order: 254 (expected 255)",
     "PASS fct_orders: revenue equals raw.orders: 2014700",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 2012900 (expected 2020100)"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "cent",
    "clock": "UTC",
    "returned": false,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 255",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "FAIL raw.orders: revenue equals the revenue of the shop: 2021901 (expected 2021900)",
     "PASS fct_orders: one row for each order: 255",
     "PASS fct_orders: revenue equals raw.orders: 2021901",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 2020101 (expected 2020100)"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "cent",
    "clock": "Chicago",
    "returned": false,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 255",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "FAIL raw.orders: revenue equals the revenue of the shop: 2021901 (expected 2021900)",
     "PASS fct_orders: one row for each order: 255",
     "PASS fct_orders: revenue equals raw.orders: 2021901",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 2020101 (expected 2020100)"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "stale",
    "clock": "UTC",
    "returned": false,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 255",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "PASS raw.orders: revenue equals the revenue of the shop: 2021900",
     "PASS fct_orders: one row for each order: 255",
     "PASS fct_orders: revenue equals raw.orders: 2021900",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 1823200 (expected 2020100)"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "stale",
    "clock": "Chicago",
    "returned": false,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 255",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "PASS raw.orders: revenue equals the revenue of the shop: 2021900",
     "PASS fct_orders: one row for each order: 255",
     "PASS fct_orders: revenue equals raw.orders: 2021900",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 1823200 (expected 2020100)"
    ]
   }
  ],
  "run_day": [
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "day1",
    "clock": "UTC",
    "returned": true,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 200",
     "PASS raw.orders: orders equal the orders of the shop: 200",
     "PASS raw.orders: revenue equals the revenue of the shop: 1584500",
     "PASS fct_orders: one row for each order: 200",
     "PASS fct_orders: revenue equals raw.orders: 1584500",
     "PASS orders_daily: revenue equals the orders that were not refunded: 1584500"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "day1",
    "clock": "Chicago",
    "returned": true,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 200",
     "PASS raw.orders: orders equal the orders of the shop: 200",
     "PASS raw.orders: revenue equals the revenue of the shop: 1584500",
     "PASS fct_orders: one row for each order: 200",
     "PASS fct_orders: revenue equals raw.orders: 1584500",
     "PASS orders_daily: revenue equals the orders that were not refunded: 1584500"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "day2",
    "clock": "UTC",
    "returned": true,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 230",
     "PASS raw.orders: orders equal the orders of the shop: 230",
     "PASS raw.orders: revenue equals the revenue of the shop: 1825000",
     "PASS fct_orders: one row for each order: 230",
     "PASS fct_orders: revenue equals raw.orders: 1825000",
     "PASS orders_daily: revenue equals the orders that were not refunded: 1823200"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "day2",
    "clock": "Chicago",
    "returned": true,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 230",
     "PASS raw.orders: orders equal the orders of the shop: 230",
     "PASS raw.orders: revenue equals the revenue of the shop: 1825000",
     "PASS fct_orders: one row for each order: 230",
     "PASS fct_orders: revenue equals raw.orders: 1825000",
     "PASS orders_daily: revenue equals the orders that were not refunded: 1823200"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "day3",
    "clock": "UTC",
    "returned": true,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 255",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "PASS raw.orders: revenue equals the revenue of the shop: 2021900",
     "PASS fct_orders: one row for each order: 255",
     "PASS fct_orders: revenue equals raw.orders: 2021900",
     "PASS orders_daily: revenue equals the orders that were not refunded: 2020100"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "day3",
    "clock": "Chicago",
    "returned": true,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 255",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "PASS raw.orders: revenue equals the revenue of the shop: 2021900",
     "PASS fct_orders: one row for each order: 255",
     "PASS fct_orders: revenue equals raw.orders: 2021900",
     "PASS orders_daily: revenue equals the orders that were not refunded: 2020100"
    ]
   },
   {
    "ok": false,
    "verdict_ok": false,
    "said": "It returned False, and a right gate returns True. The first FAIL line that it printed: FAIL raw.orders: orders equal the orders of the shop: 255 (expected 230)",
    "case": "backfill",
    "clock": "UTC",
    "returned": false,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 255",
     "FAIL raw.orders: orders equal the orders of the shop: 255 (expected 230)",
     "FAIL raw.orders: revenue equals the revenue of the shop: 2021900 (expected 1825000)",
     "FAIL fct_orders: one row for each order: 255 (expected 230)",
     "PASS fct_orders: revenue equals raw.orders: 2021900",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 2020100 (expected 1823200)"
    ]
   },
   {
    "ok": false,
    "verdict_ok": false,
    "said": "It returned False, and a right gate returns True. The first FAIL line that it printed: FAIL raw.orders: orders equal the orders of the shop: 255 (expected 230)",
    "case": "backfill",
    "clock": "Chicago",
    "returned": false,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 255",
     "FAIL raw.orders: orders equal the orders of the shop: 255 (expected 230)",
     "FAIL raw.orders: revenue equals the revenue of the shop: 2021900 (expected 1825000)",
     "FAIL fct_orders: one row for each order: 255 (expected 230)",
     "PASS fct_orders: revenue equals raw.orders: 2021900",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 2020100 (expected 1823200)"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "behind",
    "clock": "UTC",
    "returned": false,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 230",
     "FAIL raw.orders: orders equal the orders of the shop: 230 (expected 255)",
     "FAIL raw.orders: revenue equals the revenue of the shop: 1825000 (expected 2021900)",
     "FAIL fct_orders: one row for each order: 230 (expected 255)",
     "PASS fct_orders: revenue equals raw.orders: 1825000",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 1823200 (expected 2020100)"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "behind",
    "clock": "Chicago",
    "returned": false,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 230",
     "FAIL raw.orders: orders equal the orders of the shop: 230 (expected 255)",
     "FAIL raw.orders: revenue equals the revenue of the shop: 1825000 (expected 2021900)",
     "FAIL fct_orders: one row for each order: 230 (expected 255)",
     "PASS fct_orders: revenue equals raw.orders: 1825000",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 1823200 (expected 2020100)"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "duplicate",
    "clock": "UTC",
    "returned": false,
    "lines": [
     "FAIL raw.orders: rows equal distinct ids: 256 (expected 255)",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "FAIL raw.orders: revenue equals the revenue of the shop: 2029100 (expected 2021900)",
     "FAIL fct_orders: one row for each order: 256 (expected 255)",
     "PASS fct_orders: revenue equals raw.orders: 2029100",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 2027300 (expected 2020100)"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "duplicate",
    "clock": "Chicago",
    "returned": false,
    "lines": [
     "FAIL raw.orders: rows equal distinct ids: 256 (expected 255)",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "FAIL raw.orders: revenue equals the revenue of the shop: 2029100 (expected 2021900)",
     "FAIL fct_orders: one row for each order: 256 (expected 255)",
     "PASS fct_orders: revenue equals raw.orders: 2029100",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 2027300 (expected 2020100)"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "lost",
    "clock": "UTC",
    "returned": false,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 254",
     "FAIL raw.orders: orders equal the orders of the shop: 254 (expected 255)",
     "FAIL raw.orders: revenue equals the revenue of the shop: 2014700 (expected 2021900)",
     "FAIL fct_orders: one row for each order: 254 (expected 255)",
     "PASS fct_orders: revenue equals raw.orders: 2014700",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 2012900 (expected 2020100)"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "lost",
    "clock": "Chicago",
    "returned": false,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 254",
     "FAIL raw.orders: orders equal the orders of the shop: 254 (expected 255)",
     "FAIL raw.orders: revenue equals the revenue of the shop: 2014700 (expected 2021900)",
     "FAIL fct_orders: one row for each order: 254 (expected 255)",
     "PASS fct_orders: revenue equals raw.orders: 2014700",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 2012900 (expected 2020100)"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "cent",
    "clock": "UTC",
    "returned": false,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 255",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "FAIL raw.orders: revenue equals the revenue of the shop: 2021901 (expected 2021900)",
     "PASS fct_orders: one row for each order: 255",
     "PASS fct_orders: revenue equals raw.orders: 2021901",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 2020101 (expected 2020100)"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "cent",
    "clock": "Chicago",
    "returned": false,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 255",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "FAIL raw.orders: revenue equals the revenue of the shop: 2021901 (expected 2021900)",
     "PASS fct_orders: one row for each order: 255",
     "PASS fct_orders: revenue equals raw.orders: 2021901",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 2020101 (expected 2020100)"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "stale",
    "clock": "UTC",
    "returned": false,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 255",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "PASS raw.orders: revenue equals the revenue of the shop: 2021900",
     "PASS fct_orders: one row for each order: 255",
     "PASS fct_orders: revenue equals raw.orders: 2021900",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 1823200 (expected 2020100)"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "stale",
    "clock": "Chicago",
    "returned": false,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 255",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "PASS raw.orders: revenue equals the revenue of the shop: 2021900",
     "PASS fct_orders: one row for each order: 255",
     "PASS fct_orders: revenue equals raw.orders: 2021900",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 1823200 (expected 2020100)"
    ]
   }
  ],
  "newest_day_only": [
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "day1",
    "clock": "UTC",
    "returned": true,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 200",
     "PASS raw.orders: orders equal the orders of the shop: 200",
     "PASS raw.orders: revenue equals the revenue of the shop: 1584500",
     "PASS fct_orders: one row for each order: 200",
     "PASS fct_orders: revenue equals raw.orders: 1584500",
     "PASS orders_daily: revenue equals the orders that were not refunded: 1584500"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "day1",
    "clock": "Chicago",
    "returned": true,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 200",
     "PASS raw.orders: orders equal the orders of the shop: 200",
     "PASS raw.orders: revenue equals the revenue of the shop: 1584500",
     "PASS fct_orders: one row for each order: 200",
     "PASS fct_orders: revenue equals raw.orders: 1584500",
     "PASS orders_daily: revenue equals the orders that were not refunded: 1584500"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "day2",
    "clock": "UTC",
    "returned": true,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 230",
     "PASS raw.orders: orders equal the orders of the shop: 230",
     "PASS raw.orders: revenue equals the revenue of the shop: 1825000",
     "PASS fct_orders: one row for each order: 230",
     "PASS fct_orders: revenue equals raw.orders: 1825000",
     "PASS orders_daily: revenue equals the orders that were not refunded: 1823200"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "day2",
    "clock": "Chicago",
    "returned": true,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 230",
     "PASS raw.orders: orders equal the orders of the shop: 230",
     "PASS raw.orders: revenue equals the revenue of the shop: 1825000",
     "PASS fct_orders: one row for each order: 230",
     "PASS fct_orders: revenue equals raw.orders: 1825000",
     "PASS orders_daily: revenue equals the orders that were not refunded: 1823200"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "day3",
    "clock": "UTC",
    "returned": true,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 255",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "PASS raw.orders: revenue equals the revenue of the shop: 2021900",
     "PASS fct_orders: one row for each order: 255",
     "PASS fct_orders: revenue equals raw.orders: 2021900",
     "PASS orders_daily: revenue equals the orders that were not refunded: 2020100"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "day3",
    "clock": "Chicago",
    "returned": true,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 255",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "PASS raw.orders: revenue equals the revenue of the shop: 2021900",
     "PASS fct_orders: one row for each order: 255",
     "PASS fct_orders: revenue equals raw.orders: 2021900",
     "PASS orders_daily: revenue equals the orders that were not refunded: 2020100"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "backfill",
    "clock": "UTC",
    "returned": true,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 255",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "PASS raw.orders: revenue equals the revenue of the shop: 2021900",
     "PASS fct_orders: one row for each order: 255",
     "PASS fct_orders: revenue equals raw.orders: 2021900",
     "PASS orders_daily: revenue equals the orders that were not refunded: 2020100"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "backfill",
    "clock": "Chicago",
    "returned": true,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 255",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "PASS raw.orders: revenue equals the revenue of the shop: 2021900",
     "PASS fct_orders: one row for each order: 255",
     "PASS fct_orders: revenue equals raw.orders: 2021900",
     "PASS orders_daily: revenue equals the orders that were not refunded: 2020100"
    ]
   },
   {
    "ok": false,
    "verdict_ok": false,
    "said": "It returned True, and a right gate returns False.",
    "case": "behind",
    "clock": "UTC",
    "returned": true,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 230",
     "PASS raw.orders: orders equal the orders of the shop: 230",
     "PASS raw.orders: revenue equals the revenue of the shop: 1825000",
     "PASS fct_orders: one row for each order: 230",
     "PASS fct_orders: revenue equals raw.orders: 1825000",
     "PASS orders_daily: revenue equals the orders that were not refunded: 1823200"
    ]
   },
   {
    "ok": false,
    "verdict_ok": false,
    "said": "It returned True, and a right gate returns False.",
    "case": "behind",
    "clock": "Chicago",
    "returned": true,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 230",
     "PASS raw.orders: orders equal the orders of the shop: 230",
     "PASS raw.orders: revenue equals the revenue of the shop: 1825000",
     "PASS fct_orders: one row for each order: 230",
     "PASS fct_orders: revenue equals raw.orders: 1825000",
     "PASS orders_daily: revenue equals the orders that were not refunded: 1823200"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "duplicate",
    "clock": "UTC",
    "returned": false,
    "lines": [
     "FAIL raw.orders: rows equal distinct ids: 256 (expected 255)",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "FAIL raw.orders: revenue equals the revenue of the shop: 2029100 (expected 2021900)",
     "FAIL fct_orders: one row for each order: 256 (expected 255)",
     "PASS fct_orders: revenue equals raw.orders: 2029100",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 2027300 (expected 2020100)"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "duplicate",
    "clock": "Chicago",
    "returned": false,
    "lines": [
     "FAIL raw.orders: rows equal distinct ids: 256 (expected 255)",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "FAIL raw.orders: revenue equals the revenue of the shop: 2029100 (expected 2021900)",
     "FAIL fct_orders: one row for each order: 256 (expected 255)",
     "PASS fct_orders: revenue equals raw.orders: 2029100",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 2027300 (expected 2020100)"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "lost",
    "clock": "UTC",
    "returned": false,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 254",
     "FAIL raw.orders: orders equal the orders of the shop: 254 (expected 255)",
     "FAIL raw.orders: revenue equals the revenue of the shop: 2014700 (expected 2021900)",
     "FAIL fct_orders: one row for each order: 254 (expected 255)",
     "PASS fct_orders: revenue equals raw.orders: 2014700",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 2012900 (expected 2020100)"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "lost",
    "clock": "Chicago",
    "returned": false,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 254",
     "FAIL raw.orders: orders equal the orders of the shop: 254 (expected 255)",
     "FAIL raw.orders: revenue equals the revenue of the shop: 2014700 (expected 2021900)",
     "FAIL fct_orders: one row for each order: 254 (expected 255)",
     "PASS fct_orders: revenue equals raw.orders: 2014700",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 2012900 (expected 2020100)"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "cent",
    "clock": "UTC",
    "returned": false,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 255",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "FAIL raw.orders: revenue equals the revenue of the shop: 2021901 (expected 2021900)",
     "PASS fct_orders: one row for each order: 255",
     "PASS fct_orders: revenue equals raw.orders: 2021901",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 2020101 (expected 2020100)"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "cent",
    "clock": "Chicago",
    "returned": false,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 255",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "FAIL raw.orders: revenue equals the revenue of the shop: 2021901 (expected 2021900)",
     "PASS fct_orders: one row for each order: 255",
     "PASS fct_orders: revenue equals raw.orders: 2021901",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 2020101 (expected 2020100)"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "stale",
    "clock": "UTC",
    "returned": false,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 255",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "PASS raw.orders: revenue equals the revenue of the shop: 2021900",
     "PASS fct_orders: one row for each order: 255",
     "PASS fct_orders: revenue equals raw.orders: 2021900",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 1823200 (expected 2020100)"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "stale",
    "clock": "Chicago",
    "returned": false,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 255",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "PASS raw.orders: revenue equals the revenue of the shop: 2021900",
     "PASS fct_orders: one row for each order: 255",
     "PASS fct_orders: revenue equals raw.orders: 2021900",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 1823200 (expected 2020100)"
    ]
   }
  ],
  "plain_cast": [
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "day1",
    "clock": "UTC",
    "returned": true,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 200",
     "PASS raw.orders: orders equal the orders of the shop: 200",
     "PASS raw.orders: revenue equals the revenue of the shop: 1584500",
     "PASS fct_orders: one row for each order: 200",
     "PASS fct_orders: revenue equals raw.orders: 1584500",
     "PASS orders_daily: revenue equals the orders that were not refunded: 1584500"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "day1",
    "clock": "Chicago",
    "returned": true,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 200",
     "PASS raw.orders: orders equal the orders of the shop: 200",
     "PASS raw.orders: revenue equals the revenue of the shop: 1584500",
     "PASS fct_orders: one row for each order: 200",
     "PASS fct_orders: revenue equals raw.orders: 1584500",
     "PASS orders_daily: revenue equals the orders that were not refunded: 1584500"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "day2",
    "clock": "UTC",
    "returned": true,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 230",
     "PASS raw.orders: orders equal the orders of the shop: 230",
     "PASS raw.orders: revenue equals the revenue of the shop: 1825000",
     "PASS fct_orders: one row for each order: 230",
     "PASS fct_orders: revenue equals raw.orders: 1825000",
     "PASS orders_daily: revenue equals the orders that were not refunded: 1823200"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "day2",
    "clock": "Chicago",
    "returned": true,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 230",
     "PASS raw.orders: orders equal the orders of the shop: 230",
     "PASS raw.orders: revenue equals the revenue of the shop: 1825000",
     "PASS fct_orders: one row for each order: 230",
     "PASS fct_orders: revenue equals raw.orders: 1825000",
     "PASS orders_daily: revenue equals the orders that were not refunded: 1823200"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "day3",
    "clock": "UTC",
    "returned": true,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 255",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "PASS raw.orders: revenue equals the revenue of the shop: 2021900",
     "PASS fct_orders: one row for each order: 255",
     "PASS fct_orders: revenue equals raw.orders: 2021900",
     "PASS orders_daily: revenue equals the orders that were not refunded: 2020100"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "day3",
    "clock": "Chicago",
    "returned": true,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 255",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "PASS raw.orders: revenue equals the revenue of the shop: 2021900",
     "PASS fct_orders: one row for each order: 255",
     "PASS fct_orders: revenue equals raw.orders: 2021900",
     "PASS orders_daily: revenue equals the orders that were not refunded: 2020100"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "backfill",
    "clock": "UTC",
    "returned": true,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 255",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "PASS raw.orders: revenue equals the revenue of the shop: 2021900",
     "PASS fct_orders: one row for each order: 255",
     "PASS fct_orders: revenue equals raw.orders: 2021900",
     "PASS orders_daily: revenue equals the orders that were not refunded: 2020100"
    ]
   },
   {
    "ok": false,
    "verdict_ok": false,
    "said": "It returned False, and a right gate returns True. The first FAIL line that it printed: FAIL raw.orders: orders equal the orders of the shop: 255 (expected 230)",
    "case": "backfill",
    "clock": "Chicago",
    "returned": false,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 255",
     "FAIL raw.orders: orders equal the orders of the shop: 255 (expected 230)",
     "FAIL raw.orders: revenue equals the revenue of the shop: 2021900 (expected 1825000)",
     "FAIL fct_orders: one row for each order: 255 (expected 230)",
     "PASS fct_orders: revenue equals raw.orders: 2021900",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 2020100 (expected 1823200)"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "behind",
    "clock": "UTC",
    "returned": false,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 230",
     "FAIL raw.orders: orders equal the orders of the shop: 230 (expected 255)",
     "FAIL raw.orders: revenue equals the revenue of the shop: 1825000 (expected 2021900)",
     "FAIL fct_orders: one row for each order: 230 (expected 255)",
     "PASS fct_orders: revenue equals raw.orders: 1825000",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 1823200 (expected 2020100)"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "behind",
    "clock": "Chicago",
    "returned": false,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 230",
     "FAIL raw.orders: orders equal the orders of the shop: 230 (expected 255)",
     "FAIL raw.orders: revenue equals the revenue of the shop: 1825000 (expected 2021900)",
     "FAIL fct_orders: one row for each order: 230 (expected 255)",
     "PASS fct_orders: revenue equals raw.orders: 1825000",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 1823200 (expected 2020100)"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "duplicate",
    "clock": "UTC",
    "returned": false,
    "lines": [
     "FAIL raw.orders: rows equal distinct ids: 256 (expected 255)",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "FAIL raw.orders: revenue equals the revenue of the shop: 2029100 (expected 2021900)",
     "FAIL fct_orders: one row for each order: 256 (expected 255)",
     "PASS fct_orders: revenue equals raw.orders: 2029100",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 2027300 (expected 2020100)"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "duplicate",
    "clock": "Chicago",
    "returned": false,
    "lines": [
     "FAIL raw.orders: rows equal distinct ids: 256 (expected 255)",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "FAIL raw.orders: revenue equals the revenue of the shop: 2029100 (expected 2021900)",
     "FAIL fct_orders: one row for each order: 256 (expected 255)",
     "PASS fct_orders: revenue equals raw.orders: 2029100",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 2027300 (expected 2020100)"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "lost",
    "clock": "UTC",
    "returned": false,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 254",
     "FAIL raw.orders: orders equal the orders of the shop: 254 (expected 255)",
     "FAIL raw.orders: revenue equals the revenue of the shop: 2014700 (expected 2021900)",
     "FAIL fct_orders: one row for each order: 254 (expected 255)",
     "PASS fct_orders: revenue equals raw.orders: 2014700",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 2012900 (expected 2020100)"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "lost",
    "clock": "Chicago",
    "returned": false,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 254",
     "FAIL raw.orders: orders equal the orders of the shop: 254 (expected 255)",
     "FAIL raw.orders: revenue equals the revenue of the shop: 2014700 (expected 2021900)",
     "FAIL fct_orders: one row for each order: 254 (expected 255)",
     "PASS fct_orders: revenue equals raw.orders: 2014700",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 2012900 (expected 2020100)"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "cent",
    "clock": "UTC",
    "returned": false,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 255",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "FAIL raw.orders: revenue equals the revenue of the shop: 2021901 (expected 2021900)",
     "PASS fct_orders: one row for each order: 255",
     "PASS fct_orders: revenue equals raw.orders: 2021901",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 2020101 (expected 2020100)"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "cent",
    "clock": "Chicago",
    "returned": false,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 255",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "FAIL raw.orders: revenue equals the revenue of the shop: 2021901 (expected 2021900)",
     "PASS fct_orders: one row for each order: 255",
     "PASS fct_orders: revenue equals raw.orders: 2021901",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 2020101 (expected 2020100)"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "stale",
    "clock": "UTC",
    "returned": false,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 255",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "PASS raw.orders: revenue equals the revenue of the shop: 2021900",
     "PASS fct_orders: one row for each order: 255",
     "PASS fct_orders: revenue equals raw.orders: 2021900",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 1823200 (expected 2020100)"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "stale",
    "clock": "Chicago",
    "returned": false,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 255",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "PASS raw.orders: revenue equals the revenue of the shop: 2021900",
     "PASS fct_orders: one row for each order: 255",
     "PASS fct_orders: revenue equals raw.orders: 2021900",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 1823200 (expected 2020100)"
    ]
   }
  ],
  "tolerance": [
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "day1",
    "clock": "UTC",
    "returned": true,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 200",
     "PASS raw.orders: orders equal the orders of the shop: 200",
     "PASS raw.orders: revenue equals the revenue of the shop: 1584500",
     "PASS fct_orders: one row for each order: 200",
     "PASS fct_orders: revenue equals raw.orders: 1584500",
     "PASS orders_daily: revenue equals the orders that were not refunded: 1584500"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "day1",
    "clock": "Chicago",
    "returned": true,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 200",
     "PASS raw.orders: orders equal the orders of the shop: 200",
     "PASS raw.orders: revenue equals the revenue of the shop: 1584500",
     "PASS fct_orders: one row for each order: 200",
     "PASS fct_orders: revenue equals raw.orders: 1584500",
     "PASS orders_daily: revenue equals the orders that were not refunded: 1584500"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "day2",
    "clock": "UTC",
    "returned": true,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 230",
     "PASS raw.orders: orders equal the orders of the shop: 230",
     "PASS raw.orders: revenue equals the revenue of the shop: 1825000",
     "PASS fct_orders: one row for each order: 230",
     "PASS fct_orders: revenue equals raw.orders: 1825000",
     "PASS orders_daily: revenue equals the orders that were not refunded: 1823200"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "day2",
    "clock": "Chicago",
    "returned": true,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 230",
     "PASS raw.orders: orders equal the orders of the shop: 230",
     "PASS raw.orders: revenue equals the revenue of the shop: 1825000",
     "PASS fct_orders: one row for each order: 230",
     "PASS fct_orders: revenue equals raw.orders: 1825000",
     "PASS orders_daily: revenue equals the orders that were not refunded: 1823200"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "day3",
    "clock": "UTC",
    "returned": true,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 255",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "PASS raw.orders: revenue equals the revenue of the shop: 2021900",
     "PASS fct_orders: one row for each order: 255",
     "PASS fct_orders: revenue equals raw.orders: 2021900",
     "PASS orders_daily: revenue equals the orders that were not refunded: 2020100"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "day3",
    "clock": "Chicago",
    "returned": true,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 255",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "PASS raw.orders: revenue equals the revenue of the shop: 2021900",
     "PASS fct_orders: one row for each order: 255",
     "PASS fct_orders: revenue equals raw.orders: 2021900",
     "PASS orders_daily: revenue equals the orders that were not refunded: 2020100"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "backfill",
    "clock": "UTC",
    "returned": true,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 255",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "PASS raw.orders: revenue equals the revenue of the shop: 2021900",
     "PASS fct_orders: one row for each order: 255",
     "PASS fct_orders: revenue equals raw.orders: 2021900",
     "PASS orders_daily: revenue equals the orders that were not refunded: 2020100"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "backfill",
    "clock": "Chicago",
    "returned": true,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 255",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "PASS raw.orders: revenue equals the revenue of the shop: 2021900",
     "PASS fct_orders: one row for each order: 255",
     "PASS fct_orders: revenue equals raw.orders: 2021900",
     "PASS orders_daily: revenue equals the orders that were not refunded: 2020100"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "behind",
    "clock": "UTC",
    "returned": false,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 230",
     "FAIL raw.orders: orders equal the orders of the shop: 230 (expected 255)",
     "FAIL raw.orders: revenue equals the revenue of the shop: 1825000 (expected 2021900)",
     "FAIL fct_orders: one row for each order: 230 (expected 255)",
     "PASS fct_orders: revenue equals raw.orders: 1825000",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 1823200 (expected 2020100)"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "behind",
    "clock": "Chicago",
    "returned": false,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 230",
     "FAIL raw.orders: orders equal the orders of the shop: 230 (expected 255)",
     "FAIL raw.orders: revenue equals the revenue of the shop: 1825000 (expected 2021900)",
     "FAIL fct_orders: one row for each order: 230 (expected 255)",
     "PASS fct_orders: revenue equals raw.orders: 1825000",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 1823200 (expected 2020100)"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "duplicate",
    "clock": "UTC",
    "returned": false,
    "lines": [
     "FAIL raw.orders: rows equal distinct ids: 256 (expected 255)",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "FAIL raw.orders: revenue equals the revenue of the shop: 2029100 (expected 2021900)",
     "FAIL fct_orders: one row for each order: 256 (expected 255)",
     "PASS fct_orders: revenue equals raw.orders: 2029100",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 2027300 (expected 2020100)"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "duplicate",
    "clock": "Chicago",
    "returned": false,
    "lines": [
     "FAIL raw.orders: rows equal distinct ids: 256 (expected 255)",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "FAIL raw.orders: revenue equals the revenue of the shop: 2029100 (expected 2021900)",
     "FAIL fct_orders: one row for each order: 256 (expected 255)",
     "PASS fct_orders: revenue equals raw.orders: 2029100",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 2027300 (expected 2020100)"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "lost",
    "clock": "UTC",
    "returned": false,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 254",
     "FAIL raw.orders: orders equal the orders of the shop: 254 (expected 255)",
     "FAIL raw.orders: revenue equals the revenue of the shop: 2014700 (expected 2021900)",
     "FAIL fct_orders: one row for each order: 254 (expected 255)",
     "PASS fct_orders: revenue equals raw.orders: 2014700",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 2012900 (expected 2020100)"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "lost",
    "clock": "Chicago",
    "returned": false,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 254",
     "FAIL raw.orders: orders equal the orders of the shop: 254 (expected 255)",
     "FAIL raw.orders: revenue equals the revenue of the shop: 2014700 (expected 2021900)",
     "FAIL fct_orders: one row for each order: 254 (expected 255)",
     "PASS fct_orders: revenue equals raw.orders: 2014700",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 2012900 (expected 2020100)"
    ]
   },
   {
    "ok": false,
    "verdict_ok": false,
    "said": "It returned True, and a right gate returns False.",
    "case": "cent",
    "clock": "UTC",
    "returned": true,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 255",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "PASS raw.orders: revenue equals the revenue of the shop: 2021901 (expected 2021900)",
     "PASS fct_orders: one row for each order: 255",
     "PASS fct_orders: revenue equals raw.orders: 2021901",
     "PASS orders_daily: revenue equals the orders that were not refunded: 2020101 (expected 2020100)"
    ]
   },
   {
    "ok": false,
    "verdict_ok": false,
    "said": "It returned True, and a right gate returns False.",
    "case": "cent",
    "clock": "Chicago",
    "returned": true,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 255",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "PASS raw.orders: revenue equals the revenue of the shop: 2021901 (expected 2021900)",
     "PASS fct_orders: one row for each order: 255",
     "PASS fct_orders: revenue equals raw.orders: 2021901",
     "PASS orders_daily: revenue equals the orders that were not refunded: 2020101 (expected 2020100)"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "stale",
    "clock": "UTC",
    "returned": false,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 255",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "PASS raw.orders: revenue equals the revenue of the shop: 2021900",
     "PASS fct_orders: one row for each order: 255",
     "PASS fct_orders: revenue equals raw.orders: 2021900",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 1823200 (expected 2020100)"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "stale",
    "clock": "Chicago",
    "returned": false,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 255",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "PASS raw.orders: revenue equals the revenue of the shop: 2021900",
     "PASS fct_orders: one row for each order: 255",
     "PASS fct_orders: revenue equals raw.orders: 2021900",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 1823200 (expected 2020100)"
    ]
   }
  ],
  "forgets_refunds": [
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "day1",
    "clock": "UTC",
    "returned": true,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 200",
     "PASS raw.orders: orders equal the orders of the shop: 200",
     "PASS raw.orders: revenue equals the revenue of the shop: 1584500",
     "PASS fct_orders: one row for each order: 200",
     "PASS fct_orders: revenue equals raw.orders: 1584500",
     "PASS orders_daily: revenue equals the orders that were not refunded: 1584500"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "day1",
    "clock": "Chicago",
    "returned": true,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 200",
     "PASS raw.orders: orders equal the orders of the shop: 200",
     "PASS raw.orders: revenue equals the revenue of the shop: 1584500",
     "PASS fct_orders: one row for each order: 200",
     "PASS fct_orders: revenue equals raw.orders: 1584500",
     "PASS orders_daily: revenue equals the orders that were not refunded: 1584500"
    ]
   },
   {
    "ok": false,
    "verdict_ok": false,
    "said": "It returned False, and a right gate returns True. The first FAIL line that it printed: FAIL orders_daily: revenue equals the orders that were not refunded: 1823200 (expected 1825000)",
    "case": "day2",
    "clock": "UTC",
    "returned": false,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 230",
     "PASS raw.orders: orders equal the orders of the shop: 230",
     "PASS raw.orders: revenue equals the revenue of the shop: 1825000",
     "PASS fct_orders: one row for each order: 230",
     "PASS fct_orders: revenue equals raw.orders: 1825000",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 1823200 (expected 1825000)"
    ]
   },
   {
    "ok": false,
    "verdict_ok": false,
    "said": "It returned False, and a right gate returns True. The first FAIL line that it printed: FAIL orders_daily: revenue equals the orders that were not refunded: 1823200 (expected 1825000)",
    "case": "day2",
    "clock": "Chicago",
    "returned": false,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 230",
     "PASS raw.orders: orders equal the orders of the shop: 230",
     "PASS raw.orders: revenue equals the revenue of the shop: 1825000",
     "PASS fct_orders: one row for each order: 230",
     "PASS fct_orders: revenue equals raw.orders: 1825000",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 1823200 (expected 1825000)"
    ]
   },
   {
    "ok": false,
    "verdict_ok": false,
    "said": "It returned False, and a right gate returns True. The first FAIL line that it printed: FAIL orders_daily: revenue equals the orders that were not refunded: 2020100 (expected 2021900)",
    "case": "day3",
    "clock": "UTC",
    "returned": false,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 255",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "PASS raw.orders: revenue equals the revenue of the shop: 2021900",
     "PASS fct_orders: one row for each order: 255",
     "PASS fct_orders: revenue equals raw.orders: 2021900",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 2020100 (expected 2021900)"
    ]
   },
   {
    "ok": false,
    "verdict_ok": false,
    "said": "It returned False, and a right gate returns True. The first FAIL line that it printed: FAIL orders_daily: revenue equals the orders that were not refunded: 2020100 (expected 2021900)",
    "case": "day3",
    "clock": "Chicago",
    "returned": false,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 255",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "PASS raw.orders: revenue equals the revenue of the shop: 2021900",
     "PASS fct_orders: one row for each order: 255",
     "PASS fct_orders: revenue equals raw.orders: 2021900",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 2020100 (expected 2021900)"
    ]
   },
   {
    "ok": false,
    "verdict_ok": false,
    "said": "It returned False, and a right gate returns True. The first FAIL line that it printed: FAIL orders_daily: revenue equals the orders that were not refunded: 2020100 (expected 2021900)",
    "case": "backfill",
    "clock": "UTC",
    "returned": false,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 255",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "PASS raw.orders: revenue equals the revenue of the shop: 2021900",
     "PASS fct_orders: one row for each order: 255",
     "PASS fct_orders: revenue equals raw.orders: 2021900",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 2020100 (expected 2021900)"
    ]
   },
   {
    "ok": false,
    "verdict_ok": false,
    "said": "It returned False, and a right gate returns True. The first FAIL line that it printed: FAIL orders_daily: revenue equals the orders that were not refunded: 2020100 (expected 2021900)",
    "case": "backfill",
    "clock": "Chicago",
    "returned": false,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 255",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "PASS raw.orders: revenue equals the revenue of the shop: 2021900",
     "PASS fct_orders: one row for each order: 255",
     "PASS fct_orders: revenue equals raw.orders: 2021900",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 2020100 (expected 2021900)"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "behind",
    "clock": "UTC",
    "returned": false,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 230",
     "FAIL raw.orders: orders equal the orders of the shop: 230 (expected 255)",
     "FAIL raw.orders: revenue equals the revenue of the shop: 1825000 (expected 2021900)",
     "FAIL fct_orders: one row for each order: 230 (expected 255)",
     "PASS fct_orders: revenue equals raw.orders: 1825000",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 1823200 (expected 2021900)"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "behind",
    "clock": "Chicago",
    "returned": false,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 230",
     "FAIL raw.orders: orders equal the orders of the shop: 230 (expected 255)",
     "FAIL raw.orders: revenue equals the revenue of the shop: 1825000 (expected 2021900)",
     "FAIL fct_orders: one row for each order: 230 (expected 255)",
     "PASS fct_orders: revenue equals raw.orders: 1825000",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 1823200 (expected 2021900)"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "duplicate",
    "clock": "UTC",
    "returned": false,
    "lines": [
     "FAIL raw.orders: rows equal distinct ids: 256 (expected 255)",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "FAIL raw.orders: revenue equals the revenue of the shop: 2029100 (expected 2021900)",
     "FAIL fct_orders: one row for each order: 256 (expected 255)",
     "PASS fct_orders: revenue equals raw.orders: 2029100",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 2027300 (expected 2021900)"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "duplicate",
    "clock": "Chicago",
    "returned": false,
    "lines": [
     "FAIL raw.orders: rows equal distinct ids: 256 (expected 255)",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "FAIL raw.orders: revenue equals the revenue of the shop: 2029100 (expected 2021900)",
     "FAIL fct_orders: one row for each order: 256 (expected 255)",
     "PASS fct_orders: revenue equals raw.orders: 2029100",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 2027300 (expected 2021900)"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "lost",
    "clock": "UTC",
    "returned": false,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 254",
     "FAIL raw.orders: orders equal the orders of the shop: 254 (expected 255)",
     "FAIL raw.orders: revenue equals the revenue of the shop: 2014700 (expected 2021900)",
     "FAIL fct_orders: one row for each order: 254 (expected 255)",
     "PASS fct_orders: revenue equals raw.orders: 2014700",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 2012900 (expected 2021900)"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "lost",
    "clock": "Chicago",
    "returned": false,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 254",
     "FAIL raw.orders: orders equal the orders of the shop: 254 (expected 255)",
     "FAIL raw.orders: revenue equals the revenue of the shop: 2014700 (expected 2021900)",
     "FAIL fct_orders: one row for each order: 254 (expected 255)",
     "PASS fct_orders: revenue equals raw.orders: 2014700",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 2012900 (expected 2021900)"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "cent",
    "clock": "UTC",
    "returned": false,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 255",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "FAIL raw.orders: revenue equals the revenue of the shop: 2021901 (expected 2021900)",
     "PASS fct_orders: one row for each order: 255",
     "PASS fct_orders: revenue equals raw.orders: 2021901",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 2020101 (expected 2021900)"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "cent",
    "clock": "Chicago",
    "returned": false,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 255",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "FAIL raw.orders: revenue equals the revenue of the shop: 2021901 (expected 2021900)",
     "PASS fct_orders: one row for each order: 255",
     "PASS fct_orders: revenue equals raw.orders: 2021901",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 2020101 (expected 2021900)"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "stale",
    "clock": "UTC",
    "returned": false,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 255",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "PASS raw.orders: revenue equals the revenue of the shop: 2021900",
     "PASS fct_orders: one row for each order: 255",
     "PASS fct_orders: revenue equals raw.orders: 2021900",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 1823200 (expected 2021900)"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "stale",
    "clock": "Chicago",
    "returned": false,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 255",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "PASS raw.orders: revenue equals the revenue of the shop: 2021900",
     "PASS fct_orders: one row for each order: 255",
     "PASS fct_orders: revenue equals raw.orders: 2021900",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 1823200 (expected 2021900)"
    ]
   }
  ],
  "stops_at_first": [
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "day1",
    "clock": "UTC",
    "returned": true,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 200",
     "PASS raw.orders: orders equal the orders of the shop: 200",
     "PASS raw.orders: revenue equals the revenue of the shop: 1584500",
     "PASS fct_orders: one row for each order: 200",
     "PASS fct_orders: revenue equals raw.orders: 1584500",
     "PASS orders_daily: revenue equals the orders that were not refunded: 1584500"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "day1",
    "clock": "Chicago",
    "returned": true,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 200",
     "PASS raw.orders: orders equal the orders of the shop: 200",
     "PASS raw.orders: revenue equals the revenue of the shop: 1584500",
     "PASS fct_orders: one row for each order: 200",
     "PASS fct_orders: revenue equals raw.orders: 1584500",
     "PASS orders_daily: revenue equals the orders that were not refunded: 1584500"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "day2",
    "clock": "UTC",
    "returned": true,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 230",
     "PASS raw.orders: orders equal the orders of the shop: 230",
     "PASS raw.orders: revenue equals the revenue of the shop: 1825000",
     "PASS fct_orders: one row for each order: 230",
     "PASS fct_orders: revenue equals raw.orders: 1825000",
     "PASS orders_daily: revenue equals the orders that were not refunded: 1823200"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "day2",
    "clock": "Chicago",
    "returned": true,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 230",
     "PASS raw.orders: orders equal the orders of the shop: 230",
     "PASS raw.orders: revenue equals the revenue of the shop: 1825000",
     "PASS fct_orders: one row for each order: 230",
     "PASS fct_orders: revenue equals raw.orders: 1825000",
     "PASS orders_daily: revenue equals the orders that were not refunded: 1823200"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "day3",
    "clock": "UTC",
    "returned": true,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 255",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "PASS raw.orders: revenue equals the revenue of the shop: 2021900",
     "PASS fct_orders: one row for each order: 255",
     "PASS fct_orders: revenue equals raw.orders: 2021900",
     "PASS orders_daily: revenue equals the orders that were not refunded: 2020100"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "day3",
    "clock": "Chicago",
    "returned": true,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 255",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "PASS raw.orders: revenue equals the revenue of the shop: 2021900",
     "PASS fct_orders: one row for each order: 255",
     "PASS fct_orders: revenue equals raw.orders: 2021900",
     "PASS orders_daily: revenue equals the orders that were not refunded: 2020100"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "backfill",
    "clock": "UTC",
    "returned": true,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 255",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "PASS raw.orders: revenue equals the revenue of the shop: 2021900",
     "PASS fct_orders: one row for each order: 255",
     "PASS fct_orders: revenue equals raw.orders: 2021900",
     "PASS orders_daily: revenue equals the orders that were not refunded: 2020100"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "backfill",
    "clock": "Chicago",
    "returned": true,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 255",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "PASS raw.orders: revenue equals the revenue of the shop: 2021900",
     "PASS fct_orders: one row for each order: 255",
     "PASS fct_orders: revenue equals raw.orders: 2021900",
     "PASS orders_daily: revenue equals the orders that were not refunded: 2020100"
    ]
   },
   {
    "ok": false,
    "verdict_ok": true,
    "said": "It has no line for check 3 (raw.orders: revenue equals the revenue of the shop).",
    "case": "behind",
    "clock": "UTC",
    "returned": false,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 230",
     "FAIL raw.orders: orders equal the orders of the shop: 230 (expected 255)"
    ]
   },
   {
    "ok": false,
    "verdict_ok": true,
    "said": "It has no line for check 3 (raw.orders: revenue equals the revenue of the shop).",
    "case": "behind",
    "clock": "Chicago",
    "returned": false,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 230",
     "FAIL raw.orders: orders equal the orders of the shop: 230 (expected 255)"
    ]
   },
   {
    "ok": false,
    "verdict_ok": true,
    "said": "It has no line for check 2 (raw.orders: orders equal the orders of the shop).",
    "case": "duplicate",
    "clock": "UTC",
    "returned": false,
    "lines": [
     "FAIL raw.orders: rows equal distinct ids: 256 (expected 255)"
    ]
   },
   {
    "ok": false,
    "verdict_ok": true,
    "said": "It has no line for check 2 (raw.orders: orders equal the orders of the shop).",
    "case": "duplicate",
    "clock": "Chicago",
    "returned": false,
    "lines": [
     "FAIL raw.orders: rows equal distinct ids: 256 (expected 255)"
    ]
   },
   {
    "ok": false,
    "verdict_ok": true,
    "said": "It has no line for check 3 (raw.orders: revenue equals the revenue of the shop).",
    "case": "lost",
    "clock": "UTC",
    "returned": false,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 254",
     "FAIL raw.orders: orders equal the orders of the shop: 254 (expected 255)"
    ]
   },
   {
    "ok": false,
    "verdict_ok": true,
    "said": "It has no line for check 3 (raw.orders: revenue equals the revenue of the shop).",
    "case": "lost",
    "clock": "Chicago",
    "returned": false,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 254",
     "FAIL raw.orders: orders equal the orders of the shop: 254 (expected 255)"
    ]
   },
   {
    "ok": false,
    "verdict_ok": true,
    "said": "It has no line for check 4 (fct_orders: one row for each order).",
    "case": "cent",
    "clock": "UTC",
    "returned": false,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 255",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "FAIL raw.orders: revenue equals the revenue of the shop: 2021901 (expected 2021900)"
    ]
   },
   {
    "ok": false,
    "verdict_ok": true,
    "said": "It has no line for check 4 (fct_orders: one row for each order).",
    "case": "cent",
    "clock": "Chicago",
    "returned": false,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 255",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "FAIL raw.orders: revenue equals the revenue of the shop: 2021901 (expected 2021900)"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "stale",
    "clock": "UTC",
    "returned": false,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 255",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "PASS raw.orders: revenue equals the revenue of the shop: 2021900",
     "PASS fct_orders: one row for each order: 255",
     "PASS fct_orders: revenue equals raw.orders: 2021900",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 1823200 (expected 2020100)"
    ]
   },
   {
    "ok": true,
    "verdict_ok": true,
    "said": "",
    "case": "stale",
    "clock": "Chicago",
    "returned": false,
    "lines": [
     "PASS raw.orders: rows equal distinct ids: 255",
     "PASS raw.orders: orders equal the orders of the shop: 255",
     "PASS raw.orders: revenue equals the revenue of the shop: 2021900",
     "PASS fct_orders: one row for each order: 255",
     "PASS fct_orders: revenue equals raw.orders: 2021900",
     "FAIL orders_daily: revenue equals the orders that were not refunded: 1823200 (expected 2020100)"
    ]
   }
  ]
 },
 "cli": {
  "solution": "python project-elt/verify/check_round.py my_gate.py\nPASS day1      Day 1\nPASS day2      Day 2\nPASS day3      Day 3\nPASS backfill  A backfill of day 2\nPASS behind    The load did not happen\nPASS duplicate An order loaded twice\nPASS lost      An order lost\nPASS cent      One cent off\nPASS stale     A mart that is behind\n9 of 9 cases right on both clocks\nexit code 0",
  "run_day": "python project-elt/verify/check_round.py my_gate.py\nPASS day1      Day 1\nPASS day2      Day 2\nPASS day3      Day 3\nFAIL backfill  A backfill of day 2\n     on the UTC and Chicago clocks: It returned False, and a right gate returns True. The first FAIL\n     line that it printed: FAIL raw.orders: orders equal the orders of the shop: 255 (expected 230)\nPASS behind    The load did not happen\nPASS duplicate An order loaded twice\nPASS lost      An order lost\nPASS cent      One cent off\nPASS stale     A mart that is behind\n8 of 9 cases right on both clocks\nexit code 1",
  "newest_day_only": "python project-elt/verify/check_round.py my_gate.py\nPASS day1      Day 1\nPASS day2      Day 2\nPASS day3      Day 3\nPASS backfill  A backfill of day 2\nFAIL behind    The load did not happen\n     on the UTC and Chicago clocks: It returned True, and a right gate returns False.\nPASS duplicate An order loaded twice\nPASS lost      An order lost\nPASS cent      One cent off\nPASS stale     A mart that is behind\n8 of 9 cases right on both clocks\nexit code 1",
  "plain_cast": "python project-elt/verify/check_round.py my_gate.py\nPASS day1      Day 1\nPASS day2      Day 2\nPASS day3      Day 3\nFAIL backfill  A backfill of day 2\n     on the Chicago clock: It returned False, and a right gate returns True. The first FAIL line\n     that it printed: FAIL raw.orders: orders equal the orders of the shop: 255 (expected 230)\nPASS behind    The load did not happen\nPASS duplicate An order loaded twice\nPASS lost      An order lost\nPASS cent      One cent off\nPASS stale     A mart that is behind\n8 of 9 cases right on both clocks\nexit code 1",
  "tolerance": "python project-elt/verify/check_round.py my_gate.py\nPASS day1      Day 1\nPASS day2      Day 2\nPASS day3      Day 3\nPASS backfill  A backfill of day 2\nPASS behind    The load did not happen\nPASS duplicate An order loaded twice\nPASS lost      An order lost\nFAIL cent      One cent off\n     on the UTC and Chicago clocks: It returned True, and a right gate returns False.\nPASS stale     A mart that is behind\n8 of 9 cases right on both clocks\nexit code 1",
  "forgets_refunds": "python project-elt/verify/check_round.py my_gate.py\nPASS day1      Day 1\nFAIL day2      Day 2\n     on the UTC and Chicago clocks: It returned False, and a right gate returns True. The first FAIL\n     line that it printed: FAIL orders_daily: revenue equals the orders that were not refunded:\n     1823200 (expected 1825000)\nFAIL day3      Day 3\n     on the UTC and Chicago clocks: It returned False, and a right gate returns True. The first FAIL\n     line that it printed: FAIL orders_daily: revenue equals the orders that were not refunded:\n     2020100 (expected 2021900)\nFAIL backfill  A backfill of day 2\n     on the UTC and Chicago clocks: It returned False, and a right gate returns True. The first FAIL\n     line that it printed: FAIL orders_daily: revenue equals the orders that were not refunded:\n     2020100 (expected 2021900)\nPASS behind    The load did not happen\nPASS duplicate An order loaded twice\nPASS lost      An order lost\nPASS cent      One cent off\nPASS stale     A mart that is behind\n6 of 9 cases right on both clocks\nexit code 1",
  "stops_at_first": "python project-elt/verify/check_round.py my_gate.py\nPASS day1      Day 1\nPASS day2      Day 2\nPASS day3      Day 3\nPASS backfill  A backfill of day 2\nFAIL behind    The load did not happen\n     on the UTC and Chicago clocks: It has no line for check 3 (raw.orders: revenue equals the\n     revenue of the shop).\nFAIL duplicate An order loaded twice\n     on the UTC and Chicago clocks: It has no line for check 2 (raw.orders: orders equal the orders\n     of the shop).\nFAIL lost      An order lost\n     on the UTC and Chicago clocks: It has no line for check 3 (raw.orders: revenue equals the\n     revenue of the shop).\nFAIL cent      One cent off\n     on the UTC and Chicago clocks: It has no line for check 4 (fct_orders: one row for each order).\nPASS stale     A mart that is behind\n5 of 9 cases right on both clocks\nexit code 1"
 },
 "order": [
  "solution",
  "run_day",
  "newest_day_only",
  "plain_cast",
  "tolerance",
  "forgets_refunds",
  "stops_at_first"
 ],
 "names": [
  "raw.orders: rows equal distinct ids",
  "raw.orders: orders equal the orders of the shop",
  "raw.orders: revenue equals the revenue of the shop",
  "fct_orders: one row for each order",
  "fct_orders: revenue equals raw.orders",
  "orders_daily: revenue equals the orders that were not refunded"
 ]
};
