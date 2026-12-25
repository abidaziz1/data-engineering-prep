"""Records the case "The report doubled after a retry".

It builds the Brewline orders, loads them into a report the way the lesson talks about, runs every statement of the lesson on
DuckDB, PostgreSQL 16 and SQLite, and writes retry-case/js/real.js. The three engines must agree on every result.
One thing needs two connections at the same time, and only PostgreSQL runs it: two copies of the job that overlap.

    python3 retry-case/verify/capture_retry.py            write js/real.js
    python3 retry-case/verify/capture_retry.py --check    run everything again and compare with js/real.js

The orders are the ones of the SQL course (sql/verify/brewdata.py), with fewer columns.
"""
import datetime
import decimal
import json
import pathlib
import sys
import threading
import time

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent.parent
sys.path.insert(0, str(ROOT / 'sql' / 'verify'))
import brewdata  # noqa: E402
import engines   # noqa: E402

D = decimal.Decimal
TYPES = {
    'orders': [('order_id', 'INTEGER'), ('status', 'VARCHAR'), ('total', 'DECIMAL(10,2)')],
    'report': [('order_id', 'INTEGER'), ('total', 'DECIMAL(10,2)')],
    'report_log': [('order_id', 'INTEGER'), ('total', 'DECIMAL(10,2)'), ('run_no', 'INTEGER')],
}
AT = [[c[0] for c in brewdata.T['orders']['cols']].index(c) for c in ('order_id', 'status', 'total')]
ORDERS = [[r[i] for i in AT] for r in brewdata.T['orders']['rows']]
PAID = [[r[0], r[2]] for r in ORDERS if r[1] == 'paid']          # what one run of the job writes
NEWER = [[o, '24.00' if o == 1004 else t] for o, t in PAID]     # the same run after order 1004 was corrected
CHECK_REPORT = 'SELECT order_id, total FROM report'


def log(*runs):
    return [r + [n + 1] for n, rows in enumerate(runs) for r in rows]


def changed(orders, edits):
    """the orders with some of them edited: {order_id: (status, total)}"""
    return [[r[0]] + list(edits.get(r[0], (r[1], r[2]))) for r in orders]


FIXED = changed(ORDERS, {1004: ('paid', '24.00'), 1006: ('cancelled', '14.00')})
BROKEN = ORDERS + [[1013, 'paid', '999.00']]
SAME = PAID + [[1013, '18.50']]

SETS = {
    # the cleanup task reads report_log: every row the job wrote, with the run that wrote it
    'two': dict(name='The table this morning', why='Two runs wrote the same nine orders, so each order is there two times.', tables={'report_log': log(PAID, PAID)}),
    'one': dict(name='A night with one run', why='The job ran one time. Nothing is double, and the answer must still be right.', tables={'report_log': log(PAID)}),
    'three': dict(name='A night with three runs', why='The scheduler tried three times. Each order is there three times.', tables={'report_log': log(PAID, PAID, PAID)}),
    'newer': dict(name='An order corrected between the runs', why='Order 1004 was 26.00 in the first run and 24.00 in the second. The newer number counts.', tables={'report_log': log(PAID, NEWER)}),
    'price': dict(name='Two orders with the same price', why='Order 1013 also costs 18.50. It is another order, so it counts too.', tables={'report_log': log(SAME, SAME)}),
    'half': dict(name='A second run that stopped halfway', why='The second run wrote four rows and stopped. The other five orders are only in the first run.', tables={'report_log': log(PAID, PAID[:4])}),
    # the load task runs your statements against orders and report
    'first': dict(name='The first run of the day', why='The report is empty before the run.', tables={'orders': ORDERS, 'report': []}),
    'retry': dict(name='The job runs, then runs again', why='The scheduler runs your statements a second time. The report must look the same as after one run.', tables={'orders': ORDERS, 'report': []}, times=2),
    'fix': dict(name='A correction arrives before the retry', why='The report holds the first run. Then order 1004 changes to 24.00 and order 1006 is cancelled. The next run must show both.',
                tables={'orders': FIXED, 'report': PAID}),
    'broken': dict(name='A broken row arrives', why='An order of 999.00 comes in, and the report table refuses totals of 500.00 or more. The run fails. Readers must still see the numbers they had.',
                   tables={'orders': BROKEN, 'report': PAID}, constraint={'report': 'CHECK (total < 500)'}),
}

SUM_START = """SELECT SUM(total) AS sales
FROM report_log;"""
SUM_REF = """SELECT SUM(total) AS sales
FROM (
  SELECT total,
         ROW_NUMBER() OVER (PARTITION BY order_id ORDER BY run_no DESC) AS n
  FROM report_log
) newest
WHERE n = 1;"""
LOAD_START = """INSERT INTO report (order_id, total)
SELECT order_id, total
FROM orders
WHERE status = 'paid';"""
LOAD_REF = 'BEGIN;\nDELETE FROM report;\n' + LOAD_START + '\nCOMMIT;'
LOAD_BARE = 'DELETE FROM report;\n' + LOAD_START
LOAD_NEW = LOAD_START.replace("WHERE status = 'paid';", "WHERE status = 'paid'\n  AND order_id NOT IN (SELECT order_id FROM report);")

TASKS = {
    'clean': dict(start=SUM_START, ref=SUM_REF, sets=['two', 'one', 'three', 'newer', 'price', 'half'], tables=['report_log'],
                  ready=[['Keep the newest row of each order', SUM_REF],
                         ['Divide the total by two', SUM_START.replace('SUM(total)', 'SUM(total) / 2')],
                         ['Add every different total one time', SUM_START.replace('SUM(total)', 'SUM(DISTINCT total)')],
                         ['Drop the rows that are exact copies', 'SELECT SUM(total) AS sales\nFROM (SELECT DISTINCT order_id, total FROM report_log) once;'],
                         ['Read the first run only', SUM_START.replace(';', '\nWHERE run_no = 1;')],
                         ['Read the newest run only', SUM_START.replace(';', '\nWHERE run_no = (SELECT MAX(run_no) FROM report_log);')]]),
    'load': dict(start=LOAD_START, ref=LOAD_REF, sets=['first', 'retry', 'fix', 'broken'], tables=['orders', 'report'], check=CHECK_REPORT,
                 ready=[['Delete and insert inside one transaction', LOAD_REF],
                        ['Keep the job as it is: append', LOAD_START],
                        ['Append only the order numbers that are not there yet', LOAD_NEW],
                        ['Delete everything, then insert', LOAD_BARE]]),
}


def lit(v):
    return 'NULL' if v is None else str(v) if isinstance(v, int) else "'" + str(v).replace("'", "''") + "'"


def norm(v):
    """one text for the same value on every engine: money with two decimals, counts as whole numbers"""
    return float(round(D(str(v)), 2)) if isinstance(v, (float, D)) else v


def same_rows(a, b):
    def f(rs):
        return sorted(json.dumps([None if v is None else round(float(v), 2) if isinstance(v, (int, float)) else v for v in r]) for r in rs)
    return f(a) == f(b)


class Lab:
    """one engine, and new tables for every run"""
    def __init__(self, eng):
        self.e = eng

    def tables(self, s):
        for n in TYPES:
            self.e.run('DROP TABLE IF EXISTS ' + n)
        for n, rows in s['tables'].items():
            cols = ['%s %s' % (c, 'REAL' if self.e.name == 'sqlite' and t.startswith('DECIMAL') else t) for c, t in TYPES[n]]
            cols += [s['constraint'][n]] if n in s.get('constraint', {}) else []
            self.e.run('CREATE TABLE %s (%s)' % (n, ', '.join(cols)))
            if rows:
                self.e.run('INSERT INTO %s VALUES %s' % (n, ', '.join('(' + ', '.join(lit(v) for v in r) + ')' for r in rows)))

    def query(self, sql):
        r = self.e.run(sql)
        return {'cols': [c.lower() for c in r.cols], 'rows': [[norm(v) for v in row] for row in r.rows]}

    def read(self, s, sql):
        self.tables(s)
        return self.query(engines.split_statements(sql)[0])

    def change(self, s, sql, check):
        """the way the page does it: stop at the first error, roll back a transaction that is still open, then read the table"""
        self.tables(s)
        failed = None
        for _ in range(s.get('times', 1)):
            for st in engines.split_statements(sql):
                try:
                    self.e.run(st)
                except Exception as e:
                    failed = engines.error_text(e)
                    break
            if failed:
                break
        try:
            self.e.run('ROLLBACK')
        except Exception:
            pass
        assert not failed or s.get('constraint'), failed
        out = self.query(check)
        out['failed'] = failed
        return out


def overlap(dsn, lock):
    """Two copies of the safe job on PostgreSQL. The second starts its DELETE while the first is not committed yet."""
    a, b = engines.PgEngine(dsn), engines.PgEngine(dsn)
    try:
        lab = Lab(a)
        lab.tables(dict(tables={'orders': ORDERS, 'report': PAID}))
        begin = ['BEGIN'] + (['LOCK TABLE report IN EXCLUSIVE MODE'] if lock else [])
        insert = engines.split_statements(LOAD_START)[0]
        for st in begin + ['DELETE FROM report', insert]:
            a.run(st)
        waiting, done = threading.Event(), []

        def second():
            for st in begin:
                if st.startswith('LOCK'):
                    waiting.set()
                b.run(st)
            waiting.set()
            b.run('DELETE FROM report')
            b.run(insert)
            b.run('COMMIT')
            done.append(1)

        t = threading.Thread(target=second)
        t.start()
        waiting.wait(5)
        time.sleep(1.0)
        assert not done, 'the second job did not wait for the first'
        a.run('COMMIT')
        t.join(10)
        assert done, 'the second job did not finish'
        return lab.query('SELECT COUNT(*), SUM(total) FROM report')['rows'][0]
    finally:
        a.close()
        b.close()


def capture(labs, dsn):
    out = {'sets': SETS, 'types': TYPES, 'tasks': {}, 'shown': {}}
    for t, task in TASKS.items():
        check = task.get('check')

        def every(k, sql):
            got = {n: l.change(SETS[k], sql, check) if check else l.read(SETS[k], sql) for n, l in labs.items()}
            a = got['duckdb']
            for n, g in got.items():
                assert same_rows(a['rows'], g['rows']) and bool(a.get('failed')) == bool(g.get('failed')), (t, k, sql, n, a, g)
            keep = got['sqlite']                # no ORDER BY, so sort: another version of an engine may hand the rows back in another order
            keep['rows'] = sorted(keep['rows'], key=json.dumps)
            return keep

        exp = {k: every(k, task['ref']) for k in task['sets']}
        ready = []
        for name, sql in task['ready']:
            res = {k: every(k, sql) for k in task['sets']}
            bad = [k for k in task['sets'] if not same_rows(res[k]['rows'], exp[k]['rows']) or (res[k].get('failed') and not SETS[k].get('constraint'))]
            item = {'name': name, 'sql': sql, 'rows': {k: v['rows'] for k, v in res.items()}, 'bad': bad}
            stopped = {k: v['failed'] for k, v in res.items() if v.get('failed')}
            if stopped:
                item['failed'] = stopped
            ready.append(item)
        assert not ready[0]['bad'] and all(r['bad'] for r in ready[1:]), (t, [r['bad'] for r in ready])
        caught = {k for r in ready for k in r['bad']}
        o = {'start': task['start'], 'ref': task['ref'], 'sets': task['sets'], 'notes': [], 'zeroOrNull': [], 'tables': task['tables'],
             'cols': exp[task['sets'][0]]['cols'], 'expect': {k: v['rows'] for k, v in exp.items()}, 'ready': ready, 'caught': sorted(caught)}
        if check:
            o['check'] = check
        out['tasks'][t] = o
    # what the lesson shows: the report after one run and after two
    for n, l in labs.items():
        l.tables(dict(tables={'orders': ORDERS, 'report': []}))
        seen = []
        for _ in range(2):
            l.e.run(engines.split_statements(LOAD_START)[0])
            seen.append(l.query('SELECT COUNT(*), COUNT(DISTINCT order_id), SUM(total) FROM report')['rows'][0])
        assert out['shown'].setdefault('runs', seen) == seen, (n, seen)
    out['shown']['paid'] = [[o, float(D(t))] for o, t in PAID]
    out['shown']['overlap'] = {'plain': overlap(dsn, False), 'locked': overlap(dsn, True)}
    assert out['shown']['overlap']['plain'][0] == 2 * len(PAID) and out['shown']['overlap']['locked'][0] == len(PAID), out['shown']['overlap']
    return out


def main():
    pg = engines.PgServer()
    try:
        dsn = pg.start()
        labs = {'duckdb': Lab(engines.DuckEngine()), 'sqlite': Lab(engines.SqliteEngine()), 'postgres': Lab(engines.PgEngine(dsn))}
        out = capture(labs, dsn)
        out['meta'] = {n: l.e.version for n, l in labs.items()}
        out['meta'].update(sqljs='1.17.0', date=datetime.date.today().isoformat())
        labs['postgres'].e.close()
    finally:
        pg.stop()
    body = json.dumps(out, ensure_ascii=False, indent=1, default=str)
    text = ('/* Generated by python3 retry-case/verify/capture_retry.py. Do not edit by hand.\n   Every result was the same on DuckDB, PostgreSQL and SQLite. The two overlapping jobs ran on PostgreSQL. */\nwindow.LAB = window.LAB || {};\nLAB.real = ' + body + ';\n')
    f = HERE.parent / 'js' / 'real.js'
    if '--check' in sys.argv:
        old = json.loads(f.read_text().split('LAB.real = ', 1)[1].rstrip().rstrip(';'))
        new = json.loads(body)
        for d in (old, new):
            d['meta'].pop('date'); d['meta'].pop('sqlite'); d['meta'].pop('postgres')
            for t in d['tasks'].values():                 # the words of an error message change between versions
                for r in t['ready']:
                    if 'failed' in r:
                        r['failed'] = sorted(r['failed'])
        assert old == new, 'js/real.js is not what the engines return today'
        print('js/real.js is current:', out['meta'])
    else:
        f.write_text(text)
        print('wrote', f, len(text), 'bytes', out['meta'])


if __name__ == '__main__':
    main()
