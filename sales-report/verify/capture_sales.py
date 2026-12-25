"""Records the case "Why is the sales report 18.50 too high?".

It builds the small Brewline tables, changes them in the ways that the lesson talks about, runs every query of the lesson on
DuckDB, PostgreSQL 16 and SQLite, and writes sales-report/js/real.js. The three engines must agree on every result.
The browser uses the same tables and the same expected rows to check the SQL that a learner writes (shared/js/sql-lab.js).

    python3 sales-report/verify/capture_sales.py            write js/real.js
    python3 sales-report/verify/capture_sales.py --check    run everything again and compare with js/real.js

The orders and payments are the ones of the SQL course (sql/verify/brewdata.py), with fewer columns.
"""
import copy
import datetime
import decimal
import json
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent.parent
sys.path.insert(0, str(ROOT / 'sql' / 'verify'))
import brewdata  # noqa: E402
import engines   # noqa: E402

D = decimal.Decimal


def pick(name, cols):
    t = brewdata.T[name]
    at = [[c[0] for c in t['cols']].index(c) for c in cols]
    return [[r[i] for i in at] for r in t['rows']]


TYPES = {
    'orders': [('order_id', 'INTEGER'), ('store_id', 'INTEGER'), ('status', 'VARCHAR'), ('total', 'DECIMAL(10,2)')],
    'payments': [('payment_id', 'INTEGER'), ('order_id', 'INTEGER'), ('method', 'VARCHAR'), ('amount', 'DECIMAL(10,2)')],
    'stores': [('store_id', 'INTEGER'), ('name', 'VARCHAR')],
    'online_orders': [('order_id', 'INTEGER'), ('status', 'VARCHAR'), ('shipping', 'DECIMAL(10,2)')],
    'order_lines': [('order_id', 'INTEGER'), ('line_no', 'INTEGER'), ('product', 'VARCHAR'), ('qty', 'INTEGER')],
    'report': [('order_id', 'INTEGER'), ('store_id', 'INTEGER'), ('total', 'DECIMAL(10,2)')],
}
BASE = {
    'orders': pick('orders', ['order_id', 'store_id', 'status', 'total']),
    'payments': pick('payments', ['payment_id', 'order_id', 'method', 'amount']),
    'stores': pick('stores', ['store_id', 'name']),
}
SHIP = {
    'online_orders': [[2001, 'paid', '3.00'], [2002, 'paid', '4.00'], [2003, 'paid', '3.00'], [2004, 'paid', '0.00'], [2005, 'paid', '5.00'], [2006, 'cancelled', '4.00']],
    'order_lines': [[2001, 1, 'Espresso beans', 1], [2002, 1, 'Latte mix', 2], [2002, 2, 'Brewline mug', 1], [2002, 3, 'Filter papers', 1], [2003, 1, 'Cold brew', 4],
                    [2003, 2, 'Brewline mug', 2], [2004, 1, 'House beans', 3], [2005, 1, 'Matcha', 1], [2006, 1, 'Latte mix', 1], [2006, 2, 'House beans', 1]],
}


def rows(base, **more):
    """the base tables with rows added (table=[...]) or replaced (table_set=[...])"""
    t = copy.deepcopy(base)
    for k, v in more.items():
        if k.endswith('_set'):
            t[k[:-4]] = v
        else:
            t[k] = t[k] + v
    return t


def without(t, name, key):
    return [r for r in t[name] if not key(r)]


P3 = without(BASE, 'payments', lambda r: r[1] == 1004)
SETS = {
    'base': dict(name='The data on this page', why='Order 1002 has two payment rows. It is still one order of 18.50.', tables=BASE),
    'same': dict(name='A second order of 18.50', why='Order 1013 is another customer, who also paid 18.50. Two orders can have the same price, and both count.',
                 tables=rows(BASE, orders=[[1013, 3, 'paid', '18.50']], payments=[[13, 1013, 'card', '18.50']])),
    'three': dict(name='One order with three payments', why='Order 1004 was paid in three parts: 10.00, 10.00 and 6.00. It is still one order of 26.00.',
                  tables=rows(BASE, payments_set=P3 + [[13, 1004, 'card', '10.00'], [14, 1004, 'wallet', '10.00'], [15, 1004, 'card', '6.00']])),
    'cancel': dict(name='A cancelled order that was paid first', why='Order 1005 was cancelled after a payment of 9.00. The report counts paid orders only.',
                   tables=rows(BASE, payments=[[13, 1005, 'card', '9.00']])),
    'nulls': dict(name='An order with no total yet', why='Order 1013 is paid, and the till has not sent its total. The total is NULL. The sum of the other orders must stay.',
                  tables=rows(BASE, orders=[[1013, 3, 'paid', None]], payments=[[13, 1013, 'card', '7.00']])),
    'empty': dict(name='A day with no orders', why='Nothing was sold. The answer is 0 or NULL, and never an old number.', tables=rows(BASE, orders_set=[], payments_set=[])),
    'late': dict(name='A payment that has not arrived yet', why='Order 1013 is paid: 15.00 at store 3. Its payment row arrives tomorrow. The sale is real today.',
                 tables=rows(BASE, orders=[[1013, 3, 'paid', '15.00']])),
    'orphan': dict(name='A payment with no order', why='Payment 13 names order 9999, and no such order exists. It belongs to no store.', tables=rows(BASE, payments=[[13, 9999, 'card', '40.00']])),
    'ship': dict(name='The data on this page', why='Order 2002 has three lines and one shipping charge of 4.00. Order 2003 has two lines and one charge of 3.00.', tables=SHIP),
    'shipmore': dict(name='One more line on an order', why='The customer of order 2005 added a mug. The order has two lines now, and the shipping charge is still 5.00.',
                     tables=rows(SHIP, order_lines=[[2005, 2, 'Brewline mug', 1]])),
    'shipsame': dict(name='Another order with the same charge', why='Order 2007 also pays 5.00 for shipping. It is a different order, so its charge counts too.',
                     tables=rows(SHIP, online_orders=[[2007, 'paid', '5.00']], order_lines=[[2007, 1, 'Matcha', 2]])),
    'shipnull': dict(name='A charge that is not known yet', why='Order 2007 has no shipping charge yet, so it is NULL. The other charges must stay in the sum.',
                     tables=rows(SHIP, online_orders=[[2007, 'paid', None]], order_lines=[[2007, 1, 'Matcha', 1], [2007, 2, 'Cold brew', 1]])),
    'shiplate': dict(name='An order whose lines are late', why='Order 2007 is paid with a charge of 2.00, and its lines have not arrived. The charge is real today.',
                     tables=rows(SHIP, online_orders=[[2007, 'paid', '2.00']])),
}
FANOUT = "SELECT o.order_id, o.store_id, o.total FROM orders o JOIN payments p ON p.order_id = o.order_id WHERE o.status = 'paid'"
CLEAN = "SELECT o.order_id, o.store_id, o.total FROM orders o WHERE o.status = 'paid'"
# the report tables of the uniqueness task are made with these queries, so the lesson does not invent a row
REPORTS = {
    'rdup': ('same as today', 'base', FANOUT, 'The report of today', 'Order 1002 is in the report twice.'),
    'rclean': ('repaired', 'same', CLEAN, 'A correct report', 'Orders 1002 and 1013 both cost 18.50. They are two orders, so nothing is wrong and the check returns no rows.'),
    'rthree': ('three parts', 'three', FANOUT, 'Two orders that repeat', 'Order 1004 is there three times and order 1002 twice.'),
    'rempty': ('empty', 'empty', CLEAN, 'An empty report', 'No rows, so no order repeats. Another check has to notice that the report is empty.'),
}

TOTAL_START = """SELECT SUM(o.total) AS sales
FROM orders o
JOIN payments p ON p.order_id = o.order_id
WHERE o.status = 'paid';"""
TOTAL_REF = """SELECT SUM(total) AS sales
FROM orders
WHERE status = 'paid';"""
TOTAL_EXISTS = """SELECT SUM(o.total) AS sales
FROM orders o
WHERE o.status = 'paid'
  AND EXISTS (SELECT 1 FROM payments p WHERE p.order_id = o.order_id);"""
TOTAL_PREAGG = """WITH paid AS (
  SELECT order_id, SUM(amount) AS amount
  FROM payments
  GROUP BY order_id
)
SELECT SUM(o.total) AS sales
FROM orders o
JOIN paid p ON p.order_id = o.order_id
WHERE o.status = 'paid';"""
TOTAL_PREAGG_LEFT = TOTAL_PREAGG.replace('\nJOIN paid', '\nLEFT JOIN paid')
TOTAL_DISTINCT = TOTAL_START.replace('SUM(o.total)', 'SUM(DISTINCT o.total)')
TOTAL_FIXED = "SELECT 127.00 AS sales;"
SHIP_START = """SELECT SUM(o.shipping) AS shipping
FROM online_orders o
JOIN order_lines l ON l.order_id = o.order_id
WHERE o.status = 'paid';"""
SHIP_REF = """SELECT SUM(shipping) AS shipping
FROM online_orders
WHERE status = 'paid';"""
STORES_START = """SELECT s.store_id,
       COUNT(*) AS paid_orders,
       SUM(o.total) AS sales,
       COUNT(p.payment_id) AS payments
FROM stores s
JOIN orders o ON o.store_id = s.store_id
JOIN payments p ON p.order_id = o.order_id
WHERE o.status = 'paid'
GROUP BY s.store_id;"""
STORES_REF = """WITH pay AS (                      -- one row per order
  SELECT order_id, COUNT(*) AS n
  FROM payments
  GROUP BY order_id
), sold AS (                       -- one row per store that sold something
  SELECT o.store_id, COUNT(*) AS paid_orders, SUM(o.total) AS sales, SUM(COALESCE(pay.n, 0)) AS payments
  FROM orders o
  LEFT JOIN pay ON pay.order_id = o.order_id
  WHERE o.status = 'paid'
  GROUP BY o.store_id
)
SELECT s.store_id,
       COALESCE(sold.paid_orders, 0) AS paid_orders,
       COALESCE(sold.sales, 0)       AS sales,
       COALESCE(sold.payments, 0)    AS payments
FROM stores s
LEFT JOIN sold ON sold.store_id = s.store_id;"""
STORES_SUB = """SELECT s.store_id,
       (SELECT COUNT(*) FROM orders o WHERE o.store_id = s.store_id AND o.status = 'paid') AS paid_orders,
       (SELECT COALESCE(SUM(o.total), 0) FROM orders o WHERE o.store_id = s.store_id AND o.status = 'paid') AS sales,
       (SELECT COUNT(*) FROM payments p JOIN orders o ON o.order_id = p.order_id WHERE o.store_id = s.store_id AND o.status = 'paid') AS payments
FROM stores s;"""
STORES_INNER = STORES_REF.replace('  LEFT JOIN pay', '  JOIN pay')
STORES_DISTINCT = STORES_START.replace('COUNT(*) AS paid', 'COUNT(DISTINCT o.order_id) AS paid').replace('SUM(o.total)', 'SUM(DISTINCT o.total)').replace('\nJOIN', '\nLEFT JOIN').replace("\nWHERE o.status = 'paid'", '').replace('o.store_id = s.store_id', "o.store_id = s.store_id AND o.status = 'paid'")
UNIQUE_START = """SELECT order_id, COUNT(*) AS copies
FROM report
GROUP BY order_id;"""
UNIQUE_REF = """SELECT order_id, COUNT(*) AS copies
FROM report
GROUP BY order_id
HAVING COUNT(*) > 1;"""
UNIQUE_WINDOW = """SELECT DISTINCT order_id, copies
FROM (SELECT order_id, COUNT(*) OVER (PARTITION BY order_id) AS copies FROM report) r
WHERE copies > 1;"""
UNIQUE_TOTAL = """SELECT total, COUNT(*) AS copies
FROM report
GROUP BY total
HAVING COUNT(*) > 1;"""

# Each task: the start query, the reference, the data sets that must match, the ones that only give a note, and ready queries.
# A ready query is what a learner can choose when the engine cannot load, and a test for the checker: the verdicts are recorded.
TASKS = {
    'total': dict(start=TOTAL_START, ref=TOTAL_REF, sets=['base', 'same', 'three', 'cancel', 'nulls', 'empty'], notes=['late'], zero_or_null=['empty'], tables=['orders', 'payments'],
                  ready=[['Read the orders only', TOTAL_REF], ['Join, and add every different total once', TOTAL_DISTINCT], ['Keep an order when a payment exists', TOTAL_EXISTS],
                         ['Make one row per order from the payments, then join', TOTAL_PREAGG], ['Type the right number', TOTAL_FIXED], ['Keep the join as it is', TOTAL_START]]),
    'shipping': dict(start=SHIP_START, ref=SHIP_REF, sets=['ship', 'shipmore', 'shipsame', 'shipnull'], notes=['shiplate'], zero_or_null=[], tables=['online_orders', 'order_lines'],
                     ready=[['Join, and add every different charge once', SHIP_START.replace('SUM(o', 'SUM(DISTINCT o')], ['Read the orders only', SHIP_REF],
                            ['Divide by the number of lines', SHIP_START.replace('SUM(o.shipping)', 'SUM(o.shipping) / 2')], ['Keep an order when a line exists', SHIP_REF.replace('online_orders', 'online_orders o').replace(';', '\n  AND EXISTS (SELECT 1 FROM order_lines l WHERE l.order_id = o.order_id);')]]),
    'stores': dict(start=STORES_START, ref=STORES_REF, sets=['base', 'same', 'three', 'late', 'orphan', 'nulls'], notes=[], zero_or_null=[], tables=['stores', 'orders', 'payments'],
                   ready=[['Payments to one row per order, left joins, zeros for empty stores', STORES_REF], ['The same, with an inner join to the payments', STORES_INNER],
                          ['One subquery for each number', STORES_SUB], ['One big join with DISTINCT', STORES_DISTINCT]]),
    'unique': dict(start=UNIQUE_START, ref=UNIQUE_REF, sets=['rdup', 'rclean', 'rthree', 'rempty'], notes=[], zero_or_null=[], tables=['report'],
                   ready=[['Group by the order id, keep groups above one', UNIQUE_REF], ['Group by the total, keep groups above one', UNIQUE_TOTAL], ['Count with a window, keep counts above one', UNIQUE_WINDOW]]),
}


def lit(v):
    return 'NULL' if v is None else str(v) if isinstance(v, int) else "'" + str(v).replace("'", "''") + "'"


def script(tables, engine='duckdb'):
    """SQLite has no decimal type: it would store 5.00 as the whole number 5, and 5 / 2 would be 2. The lab uses REAL there."""
    out = []
    for name, rs in tables.items():
        out.append('CREATE TABLE %s (%s);' % (name, ', '.join('%s %s' % (c, 'REAL' if engine == 'sqlite' and t.startswith('DECIMAL') else t) for c, t in TYPES[name])))
        if rs:
            out.append('INSERT INTO %s VALUES %s;' % (name, ', '.join('(' + ', '.join(lit(v) for v in r) + ')' for r in rs)))
    return '\n'.join(out)


def norm(v):
    """one text for the same value on every engine: money with two decimals, counts as whole numbers"""
    if v is None:
        return None
    if isinstance(v, (float, D)):
        return float(round(D(str(v)), 2))
    return v


class Lab:
    """one engine, and a clean set of tables for every run"""
    def __init__(self, eng):
        self.e = eng

    def run(self, tables, sql):
        names = list(TYPES)
        for n in names:
            self.e.run('DROP TABLE IF EXISTS ' + n)
        for st in engines.split_statements(script(tables, self.e.name)):
            self.e.run(st)
        r = self.e.run(engines.split_statements(sql)[0])
        return [c.lower() for c in r.cols], [[norm(v) for v in row] for row in r.rows]


def key(rs):
    return sorted(rs, key=lambda r: [(v is None, str(type(v)), v if v is not None else 0) for v in r])


def same_rows(a, b):
    def f(rs):
        return sorted(json.dumps([None if v is None else round(float(v), 2) if isinstance(v, (int, float)) else v for v in r]) for r in rs)
    return f(a) == f(b)


def capture(labs):
    def every(tables, sql, what):
        got = {n: l.run(tables, sql) for n, l in labs.items()}
        a = got['duckdb']
        for n, g in got.items():
            assert same_rows(a[1], g[1]), (what, n, a[1], g[1])
        return {'cols': a[0], 'rows': key(a[1])}

    for k, (_, src, q, name, why) in REPORTS.items():
        SETS[k] = dict(name=name, why=why, tables={'report': every(SETS[src]['tables'], q, k)['rows']})
    out = {'sets': {k: dict(name=s['name'], why=s['why'], tables=s['tables']) for k, s in SETS.items()}, 'types': TYPES, 'tasks': {}, 'shown': {}}
    for t, task in TASKS.items():
        exp = {s: every(SETS[s]['tables'], task['ref'], (t, 'ref', s)) for s in task['sets'] + task['notes']}
        ready = []
        for name, sql in task['ready']:
            res = {s: every(SETS[s]['tables'], sql, (t, name, s))['rows'] for s in task['sets'] + task['notes']}
            def right(s):
                return same_rows(res[s], exp[s]['rows']) or (s in task['zero_or_null'] and res[s] in ([[None]], [[0]], [[0.0]]))
            bad = [s for s in task['sets'] if not right(s)]
            ready.append({'name': name, 'sql': sql, 'rows': res, 'bad': bad, 'note': [s for s in task['notes'] if not right(s)]})
        out['tasks'][t] = {'start': task['start'], 'ref': task['ref'], 'sets': task['sets'], 'notes': task['notes'], 'zeroOrNull': task['zero_or_null'], 'tables': task['tables'],
                           'cols': next(iter(exp.values()))['cols'], 'expect': {s: e['rows'] for s, e in exp.items()}, 'startRows': every(SETS[task['sets'][0]]['tables'], task['start'], (t, 'start'))['rows'], 'ready': ready}
    # what the lesson shows: the joined rows, and the three totals with each extra order
    J = "SELECT o.order_id, o.total, p.payment_id, p.method, p.amount FROM orders o JOIN payments p ON p.order_id = o.order_id WHERE o.status = 'paid' ORDER BY o.order_id, p.payment_id"
    out['shown']['joined'] = every(BASE, J, 'joined')
    out['shown']['joined']['rows'].sort(key=lambda r: (r[0], r[2]))
    out['shown']['shipjoined'] = every(SHIP, "SELECT o.order_id, o.shipping, l.line_no, l.product FROM online_orders o JOIN order_lines l ON l.order_id = o.order_id WHERE o.status = 'paid' ORDER BY 1, 3", 'shipjoined')
    prices = {}
    for p in ('18.50', '14.00', '21.00'):
        t = rows(BASE, orders=[[1013, 3, 'paid', p]], payments=[[13, 1013, 'card', p]])
        prices[p] = {k: every(t, q, (p, k))['rows'][0][0] for k, q in (('right', TOTAL_REF), ('distinct', TOTAL_DISTINCT), ('join', TOTAL_START))}
    out['shown']['prices'] = prices
    out['shown']['before'] = {k: every(BASE, q, k)['rows'][0][0] for k, q in (('right', TOTAL_REF), ('distinct', TOTAL_DISTINCT), ('join', TOTAL_START))}
    out['shown']['late'] = {k: every(SETS['late']['tables'], q, k)['rows'][0][0] for k, q in (('right', TOTAL_REF), ('inner', TOTAL_PREAGG), ('left', TOTAL_PREAGG_LEFT))}
    out['shown']['sql'] = {'distinct': TOTAL_DISTINCT, 'preagg': TOTAL_PREAGG, 'preagg_left': TOTAL_PREAGG_LEFT, 'exists': TOTAL_EXISTS, 'join': TOTAL_START, 'right': TOTAL_REF}
    # six refreshes for the gate: the source tables of the day, and the query that filled the report on that day
    same = SETS['same']['tables']
    cut = CLEAN + ' AND o.order_id <= 1010'
    swap = FANOUT + ' AND o.order_id <> 1013'
    days = [('Monday', BASE, CLEAN, True, 'A normal day.'), ('Tuesday', BASE, FANOUT, False, 'Somebody added a join to the payments. Order 1002 is in the report twice.'),
            ('Wednesday', SETS['late']['tables'], CLEAN, True, 'The payment of order 1013 is late. The sales total is still right.'),
            ('Thursday', BASE, cut, False, 'The load stopped early. Order 1011 is missing.'), ('Friday', BASE, CLEAN + ' AND 1 = 0', False, 'The report is empty.'),
            ('Saturday', same, swap, False, 'Order 1002 is in the report twice and order 1013 is missing. Both cost 18.50, so the total looks right.')]
    gate = []
    for day, t, q, good, why in days:
        rep = every(t, q, day)['rows']
        src = rows(t, report=[]) if 'report' in t else dict(t, report=rep)
        def one(sql):
            return every(src, sql, (day, sql))['rows'][0][0]
        m = {'rows': one('SELECT COUNT(*) FROM report'), 'orders': one('SELECT COUNT(DISTINCT order_id) FROM report'), 'total': one('SELECT COALESCE(SUM(total), 0) FROM report'),
             'register': one("SELECT COALESCE(SUM(total), 0) FROM orders WHERE status = 'paid'"),
             'missing': one("SELECT COUNT(*) FROM orders o WHERE o.status = 'paid' AND NOT EXISTS (SELECT 1 FROM report r WHERE r.order_id = o.order_id)"),
             'unpaid': one("SELECT COUNT(*) FROM orders o WHERE o.status = 'paid' AND NOT EXISTS (SELECT 1 FROM payments p WHERE p.order_id = o.order_id)")}
        gate.append(dict(day=day, good=good, why=why, **m))
    out['shown']['gate'] = gate
    # a refresh that appended its rows, failed at the last step and ran again
    once = every(BASE, CLEAN, 'once')['rows']
    twice = {'report': once + once}
    out['shown']['twice'] = {'rows': every(twice, 'SELECT COUNT(*) FROM report', 'twice')['rows'][0][0], 'orders': every(twice, 'SELECT COUNT(DISTINCT order_id) FROM report', 'twice')['rows'][0][0],
                             'total': every(twice, 'SELECT SUM(total) FROM report', 'twice')['rows'][0][0], 'copies': every(twice, UNIQUE_REF, 'twice')['rows']}
    return out


def main():
    pg = engines.PgServer()
    try:
        labs = {'duckdb': Lab(engines.DuckEngine()), 'sqlite': Lab(engines.SqliteEngine()), 'postgres': Lab(engines.PgEngine(pg.start()))}
        out = capture(labs)
        out['meta'] = {n: l.e.version for n, l in labs.items()}
        out['meta'].update(sqljs='1.17.0', date=datetime.date.today().isoformat())
        labs['postgres'].e.close()
    finally:
        pg.stop()
    body = json.dumps(out, ensure_ascii=False, indent=1, default=str)
    text = ('/* Generated by python3 sales-report/verify/capture_sales.py. Do not edit by hand.\n   Every result was the same on DuckDB, PostgreSQL and SQLite. */\nwindow.LAB = window.LAB || {};\nLAB.real = ' + body + ';\n')
    f = HERE.parent / 'js' / 'real.js'
    if '--check' in sys.argv:
        old = json.loads(f.read_text().split('LAB.real = ', 1)[1].rstrip().rstrip(';'))
        new = json.loads(body)
        for d in (old, new):
            d['meta'].pop('date'); d['meta'].pop('sqlite'); d['meta'].pop('postgres')
        assert old == new, 'js/real.js is not what the engines return today'
        print('js/real.js is current:', out['meta'])
    else:
        f.write_text(text)
        print('wrote', f, len(text), 'bytes', out['meta'])


if __name__ == '__main__':
    main()
