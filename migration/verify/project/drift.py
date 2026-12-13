"""drift.py: BrewDesk changes its export after the mapping was signed. What does the extract check say, and what would the load do if it ran anyway?

Four small changes to the files that BrewDesk wrote, each one a thing that a source team does without telling anybody:
  1  a new column LOYALTY at the end of customers.dat
  2  the column TOTAL of orders.dat is called AMOUNT
  3  the totals are written as 1468.90 instead of 1.468,90
  4  the order time is written as 2025-09-01 00:00:00 instead of 01.09.2025 00:00:00
For each change the program runs the extract check of migrate.py as it is. Then it loads the changed extract anyway, as if nobody had looked at the check, and compares the new warehouse
with the one that the unchanged extract gives. In a real project you do not have that second warehouse: it is the answer key of this experiment.

Usage:  python drift.py [--extract out/extract] [--out out]
"""
import argparse
import csv
import datetime as dt
import io
import pathlib
import re
import shutil
import sys

import duckdb

import migrate

TABLES = ('customer', 'orders', 'order_line')
ALL_OK = re.compile(r'^extract check: \S+ \| rows (\d+) of \1 \| header ok( \| sum_\w+ ok)*$')      # a line of the extract check with nothing to report


def read_rows(path):
    return list(csv.reader(io.StringIO(path.read_bytes().decode('latin-1'), newline=''), delimiter='|', quotechar='"'))


def write_rows(path, rows):
    buf = io.StringIO(newline='')
    csv.writer(buf, delimiter='|', quotechar='"', lineterminator='\n').writerows(rows)
    path.write_bytes(buf.getvalue().encode('latin-1'))


def new_column(d):
    rows = read_rows(d / 'customers.dat')
    write_rows(d / 'customers.dat', [rows[0] + ['LOYALTY']] + [r + ['0'] for r in rows[1:]])


def rename_total(d):
    rows = read_rows(d / 'orders.dat')
    rows[0][rows[0].index('TOTAL')] = 'AMOUNT'
    write_rows(d / 'orders.dat', rows)


def point_decimal(d):
    rows = read_rows(d / 'orders.dat')
    i = rows[0].index('TOTAL')
    for r in rows[1:]:
        r[i] = r[i].replace('.', '').replace(',', '.')
    write_rows(d / 'orders.dat', rows)


def iso_time(d):
    rows = read_rows(d / 'orders.dat')
    i = rows[0].index('ORD_TS')
    for r in rows[1:]:
        r[i] = dt.datetime.strptime(r[i], '%d.%m.%Y %H:%M:%S').strftime('%Y-%m-%d %H:%M:%S')
    write_rows(d / 'orders.dat', rows)


CHANGES = [
    ('unchanged', 'BrewDesk changes nothing', None),
    ('column', 'a new column LOYALTY at the end of customers.dat', new_column),
    ('rename', 'the column TOTAL of orders.dat is called AMOUNT', rename_total),
    ('point', 'totals are written as 1468.90, not 1.468,90', point_decimal),
    ('iso', 'the order time is written as 2025-09-01 00:00:00', iso_time),
]


LIMIT = 5.0                       # percent of the rows of one batch that the load may reject before somebody has to look: the example of this lesson, set above the 2.0 that the unchanged extract gives


def money(x):
    return '{:,.2f}'.format(x or 0)


def problems_of(lines):
    """What the extract check reports, as 'file: reason' for each file that has one."""
    found = []
    for l in lines:
        if not l.startswith('extract check: ') or ALL_OK.match(l):
            continue
        name, *fields = l[len('extract check: '):].split(' | ')
        bad = [f for f in fields if not (f == 'header ok' or re.fullmatch(r'rows (\d+) of \1', f) or re.fullmatch(r'sum_\w+ ok', f))]
        found.append('%s: %s' % (name, ', '.join(bad)))
    return found


def profile(db):
    """What a person could see in the new warehouse without any answer key: row counts, the sum of the totals, and how much of each batch the load rejected."""
    con = duckdb.connect(str(db), read_only=True)
    p = {t: con.execute('SELECT count(*) FROM %s' % t).fetchone()[0] for t in TABLES}
    p['sum_total'] = con.execute('SELECT sum(total) FROM orders').fetchone()[0]
    share = "SELECT batch, tbl, round(100.0 * rejected / rows_read, 1) FROM migration_log WHERE rows_read > 0"
    p['worst'] = con.execute(share + ' ORDER BY 3 DESC, batch LIMIT 1').fetchone()
    over = con.execute(share + ' AND 100.0 * rejected / rows_read > %s ORDER BY batch LIMIT 1' % LIMIT).fetchone()
    p['over'] = over[0] if over else None
    why = con.execute("SELECT reason, count(*) FROM migration_ledger WHERE tbl = 'orders' AND disposition = 'rejected' GROUP BY 1 ORDER BY 2 DESC, 1 LIMIT 1").fetchone()
    p['why'] = why or ('-', 0)
    con.close()
    return p


def compare(db, good):
    """Rows of the new warehouse that the right warehouse does not hold, and rows of the right warehouse that the new one does not hold."""
    con = duckdb.connect(str(db), read_only=True)
    con.execute("ATTACH '%s' AS good (READ_ONLY)" % good)
    differ = sum(con.execute('SELECT count(*) FROM (SELECT * FROM %s EXCEPT SELECT * FROM good.%s)' % (t, t)).fetchone()[0] for t in TABLES)
    missing = sum(con.execute('SELECT count(*) FROM (SELECT * FROM good.%s EXCEPT SELECT * FROM %s)' % (t, t)).fetchone()[0] for t in TABLES)
    con.close()
    return differ, missing


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument('--extract', default='out/extract')
    ap.add_argument('--out', default='out')
    ap.add_argument('--mapping', default=str(migrate.HERE / 'mapping.yaml'))
    a = ap.parse_args(argv)
    spec = migrate.load_spec(a.mapping)
    out = pathlib.Path(a.out)
    good = None
    for n, (key, what, change) in enumerate(CHANGES):
        d = out / ('drift_' + key)
        db = out / ('drift_%s.duckdb' % key)
        shutil.rmtree(d, ignore_errors=True)
        db.unlink(missing_ok=True)
        shutil.copytree(a.extract, d)
        if change:
            change(d)
        lines = []
        accepted = migrate.check_extract(spec, d, out=lines.append)
        problems = problems_of(lines)
        steps = []
        rc = migrate.run(spec, d, db, out=steps.append)
        failed = [l for l in steps if ' | failed: ' in l]
        p = profile(db)
        if good is None:
            good, differ, missing = db, 0, 0
        else:
            differ, missing = compare(db, good)
        print('%d | %s' % (n, what))
        print('  extract check : %s%s' % ('accepted' if accepted else 'rejected', '' if accepted else ' | ' + ' ; '.join(problems)))
        if failed:
            batch, msg = failed[0].split(' | failed: ', 1)
            print('  load anyway   : stops at %s | %s | exit code %d' % (batch, msg.split('\n')[0], rc))
        else:
            print('  load anyway   : completes with exit code %d | customers %d, orders %s, order lines %s, sum of the totals %s' % (rc, p['customer'], format(p['orders'], ','), format(p['order_line'], ','), money(p['sum_total'])))
            print('  rejected rows : the worst batch rejects %s%% of its rows | most rejected orders: %s (%d) | batches above the limit of %s%%: %s' % (p['worst'][2], p['why'][0], p['why'][1], LIMIT, 'none' if p['over'] is None else 'from batch %d' % p['over']))
        print('  against the load of the unchanged extract: %s rows differ, %s rows missing' % (format(differ, ','), format(missing, ',')))
        print('result: %s | %s | %s | %s | %s | %d | %d | %d | %d | %s | %d | %d | %s | %s | %s | %d' % (key, what, 'accepted' if accepted else 'rejected', ' ; '.join(problems) or '-', 'stops' if failed else 'completes', rc, p['customer'], p['orders'], p['order_line'],
                                                                                              p['sum_total'] if p['sum_total'] is not None else '-', differ, missing, '-' if failed else p['worst'][2], p['over'] if p['over'] is not None else '-', p['why'][0], p['why'][1]))
    return 0


if __name__ == '__main__':
    sys.exit(main())
