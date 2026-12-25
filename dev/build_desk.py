#!/usr/bin/env python3
"""Writes desk/data.js: the Brewline tables of the SQL tutorial, and the questions of the SQL desk with their expected rows.

    python3 dev/build_desk.py            write the file
    python3 dev/build_desk.py --check    fail when the file is not what this script would write

The tables come from sql/verify/brewdata.py, so the desk and the lessons show the same rows. Every answer runs on DuckDB and on SQLite,
and the two must give the same rows. It needs Python with the duckdb package (dev/requirements.txt)."""
import datetime
import decimal
import json
import pathlib
import sqlite3
import sys

sys.dont_write_bytecode = True
ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'sql' / 'verify'))
import brewdata   # noqa: E402

ONE_ROW = {
    'stores': 'one store',
    'customers': 'one customer',
    'products': 'one product on the menu',
    'orders': 'one order',
    'order_items': 'one line of an order',
    'payments': 'one payment, so an order can have two rows, or none',
    'events': 'one click in the app',
    'daily_active': 'one customer on one day that they used the app',
    'categories': 'one category of the menu, with the id of the category above it',
    'price_history': 'one price of a product, from one day to another day',
    'orders_raw': 'one copy of an order as it arrived, so an order can be here twice',
    'daily_revenue': 'one store on one day. This example table does not add up from the orders',
    'customer_dim': 'one version of a customer: a new tier makes a new row',
    'customer_changes': 'one new tier that arrived today and is not applied yet',
}

# (id, level, title, question, columns, the order matters, one answer, a hint)
QUESTIONS = [
    ('newest', 'start', 'Paid orders, newest first', 'List every paid order with its time and total, the newest first.', ['order_id', 'order_ts', 'total'], True,
     "SELECT order_id, order_ts, total\nFROM orders\nWHERE status = 'paid'\nORDER BY order_ts DESC;",
     '`WHERE` keeps rows, and `ORDER BY ... DESC` puts the newest on top.'),
    ('stores', 'start', 'Sales of each store', 'How much did each store sell? Count paid orders only, and give the name of the store.', ['name', 'revenue'], False,
     "SELECT s.name, sum(o.total) AS revenue\nFROM orders o\nJOIN stores s ON s.store_id = o.store_id\nWHERE o.status = 'paid'\nGROUP BY s.name;",
     'The name is in `stores`, the money is in `orders`, and `store_id` is in both.'),
    ('silent', 'start', 'Customers who never ordered', 'Which customers have no order at all?', ['name'], False,
     'SELECT c.name\nFROM customers c\nLEFT JOIN orders o ON o.customer_id = c.customer_id\nWHERE o.order_id IS NULL;',
     'A `LEFT JOIN` keeps a customer with no order, and fills the order columns with NULL.'),
    ('orphan', 'start', 'A change for nobody', 'Which new tiers are for a customer who does not exist?', ['customer_id', 'tier'], False,
     'SELECT x.customer_id, x.tier\nFROM customer_changes x\nWHERE NOT EXISTS (SELECT 1 FROM customers c WHERE c.customer_id = x.customer_id);',
     'Look for rows of `customer_changes` that find no partner in `customers`.'),
    ('unpaid', 'core', 'Orders with no payment', 'Which orders have no payment row at all? Show the status too.', ['order_id', 'status'], False,
     'SELECT o.order_id, o.status\nFROM orders o\nLEFT JOIN payments p ON p.order_id = o.order_id\nWHERE p.payment_id IS NULL;',
     'Keep every order, then look for the ones where the payment side is NULL.'),
    ('twice', 'core', 'Paid in two parts', 'Which orders have more than one successful payment? A successful payment has the status `ok`. Show how much the parts add up to.', ['order_id', 'payments', 'paid'], False,
     "SELECT order_id, count(*) AS payments, sum(amount) AS paid\nFROM payments\nWHERE status = 'ok'\nGROUP BY order_id\nHAVING count(*) > 1;",
     '`HAVING` filters groups, after `GROUP BY` has made them.'),
    ('products', 'core', 'What each product brought in', 'For paid orders: how many items of each product were sold, and for how much money?', ['name', 'items', 'revenue'], False,
     "SELECT p.name, sum(i.qty) AS items, sum(i.qty * i.unit_price) AS revenue\nFROM order_items i\nJOIN orders o ON o.order_id = i.order_id AND o.status = 'paid'\nJOIN products p ON p.product_id = i.product_id\nGROUP BY p.name;",
     'The lines are in `order_items`. Money is the quantity times the price of the line.'),
    ('latest', 'core', 'The newest copy of each order', '`orders_raw` holds some orders more than once. Keep the newest copy of each order.', ['order_id', 'status', 'total'], False,
     'SELECT order_id, status, total\nFROM (\n  SELECT *, row_number() OVER (PARTITION BY order_id ORDER BY ingested_at DESC) AS n\n  FROM orders_raw\n) AS numbered\nWHERE n = 1;',
     'Number the copies of each order, newest first, with `row_number()`. Then keep number 1.'),
    ('running', 'core', 'A running total', 'For each store, add up `daily_revenue` day by day. Sort by store, then by day.', ['store_id', 'day', 'running'], True,
     'SELECT store_id, day, sum(revenue) OVER (PARTITION BY store_id ORDER BY day) AS running\nFROM daily_revenue\nORDER BY store_id, day;',
     '`sum(...) OVER (PARTITION BY ... ORDER BY ...)` adds up to the current row.'),
    ('price', 'stretch', 'A price that was not on the list', 'Which line of an order was charged a price that was not the price of that day? Show what was charged and what the list said.', ['order_id', 'line_no', 'charged', 'listed'], False,
     'SELECT i.order_id, i.line_no, i.unit_price AS charged, h.price AS listed\nFROM order_items i\nJOIN orders o ON o.order_id = i.order_id\nJOIN price_history h ON h.product_id = i.product_id\n  AND date(o.order_ts) BETWEEN h.valid_from AND h.valid_to\nWHERE i.unit_price <> h.price;',
     'Join each line to the one price of `price_history` whose days hold the day of the order. `date(order_ts)` is the day.'),
    ('tree', 'stretch', 'Everything under Drinks', 'Which categories sit under `Drinks`, at any depth?', ['name'], False,
     "WITH RECURSIVE under AS (\n  SELECT category_id, name FROM categories WHERE name = 'Drinks'\n  UNION ALL\n  SELECT c.category_id, c.name FROM categories c JOIN under u ON c.parent_id = u.category_id\n)\nSELECT name FROM under WHERE name <> 'Drinks';",
     'A recursive `WITH` starts at `Drinks` and adds the children, again and again, until there are no more.'),
    ('visits', 'stretch', 'Visits to the app', 'A visit ends after more than 30 minutes of silence. How many visits did each known customer make?', ['customer_id', 'visits'], False,
     "SELECT customer_id, sum(starts) AS visits\nFROM (\n  SELECT customer_id,\n         CASE WHEN date_diff('minute', lag(event_ts) OVER (PARTITION BY customer_id ORDER BY event_ts), event_ts) <= 30 THEN 0 ELSE 1 END AS starts\n  FROM events\n  WHERE customer_id IS NOT NULL\n) AS marked\nGROUP BY customer_id;",
     "Mark each click that starts a visit with 1, then add the marks. `date_diff('minute', a, b)` counts minutes, and `lag` gives the click before."),
]


def date_diff(unit, a, b):
    """The minutes of date_diff('minute', a, b), as DuckDB counts them. shared/js/sql-worker.js adds the same function to SQLite."""
    if a is None or b is None:
        return None
    assert unit == 'minute'
    at = [int(datetime.datetime.fromisoformat(x).replace(tzinfo=datetime.timezone.utc).timestamp()) // 60 for x in (a, b)]
    return at[1] - at[0]


def plain(value):
    if isinstance(value, decimal.Decimal):
        value = float(value)
    if isinstance(value, float):
        return int(value) if value == int(value) else round(value, 2)
    if isinstance(value, datetime.datetime):
        return value.strftime('%Y-%m-%d %H:%M:%S')
    if isinstance(value, datetime.date):
        return value.isoformat()
    return value


def build():
    import duckdb
    duck, lite = duckdb.connect(), sqlite3.connect(':memory:')
    lite.create_function('date_diff', 3, date_diff)
    duck.execute('CREATE MACRO date(x) AS CAST(x AS DATE)')
    script = [s.strip() for s in brewdata.mini_script().split(';\n') if s.strip()]
    for st in script:
        duck.execute(st)
        lite.execute(st)
    tables, questions = [], []
    for name in brewdata.ORDER:
        t = brewdata.T[name]
        rows = [[float(v) if kind.startswith('DECIMAL') and v is not None else (v == 'TRUE') if kind == 'BOOLEAN' else v for v, (_, kind) in zip(row, t['cols'])] for row in t['rows']]
        tables.append({'name': name, 'one': ONE_ROW[name], 'cols': [list(c) for c in t['cols']], 'key': t['pk'], 'rows': rows})
    for qid, level, title, ask, cols, ordered, ref, hint in QUESTIONS:
        a = [[plain(v) for v in r] for r in duck.execute(ref).fetchall()]
        b = [[plain(v) for v in r] for r in lite.execute(ref).fetchall()]
        if (a if ordered else sorted(a, key=str)) != (b if ordered else sorted(b, key=str)):
            sys.exit('%s: DuckDB and SQLite do not agree\n  %s\n  %s' % (qid, a, b))
        if not a:
            sys.exit(qid + ': the answer has no rows')
        if not ordered:                 # the engine may return these in any order, so the file holds them sorted
            a = sorted(a, key=lambda r: [(v is None, '' if v is None else v) for v in r])
        questions.append({'id': qid, 'level': level, 'title': title, 'ask': ask, 'cols': cols, 'ordered': ordered, 'sql': ref, 'hint': hint, 'want': a})
    meta = {'duckdb': duckdb.__version__, 'sqlite': sqlite3.sqlite_version}
    lines = ['/* Written by dev/build_desk.py. Do not edit: the tables come from sql/verify/brewdata.py, and the expected rows from DuckDB and SQLite. */',
             'window.DESK = {', '  meta: %s,' % json.dumps(meta), '  tables: [']
    lines += ['    %s%s' % (json.dumps(t, ensure_ascii=False), ',' if i < len(tables) - 1 else '') for i, t in enumerate(tables)]
    lines += ['  ],', '  questions: [']
    lines += ['    %s%s' % (json.dumps(q, ensure_ascii=False), ',' if i < len(questions) - 1 else '') for i, q in enumerate(questions)]
    lines += ['  ]', '};', '']
    return '\n'.join(lines), len(tables), len(questions)


text, tables, questions = build()
target = ROOT / 'desk' / 'data.js'
if '--check' in sys.argv:
    old = target.read_text(encoding='utf-8') if target.exists() else ''
    strip = lambda s: [line for line in s.split('\n') if not line.startswith('  meta:')]
    if strip(old) != strip(text):
        was, now = strip(old), strip(text)
        at = next((i for i, (a, b) in enumerate(zip(was, now)) if a != b), min(len(was), len(now)))
        sys.exit('STALE: desk/data.js. Run python3 dev/build_desk.py\n  the file says:   %s\n  the engines say: %s' % (was[at:at + 1], now[at:at + 1]))
    print('desk data is current: %d tables, %d questions' % (tables, questions))
else:
    target.write_text(text, encoding='utf-8')
    print('desk/data.js: %d tables, %d questions, %d KB' % (tables, questions, len(text.encode()) // 1024))
