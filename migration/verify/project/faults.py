"""faults.py: the ways a migration goes wrong without an error message.

Six faults of the mapping (one edit of mapping.yaml each, applied to a copy of the spec) and three damages of a finished run (done to a copy of a good target).
Each bad target has the right number of rows or close to it, and every one of them loads without an error. matrix.py asks four checks about all of them.

Usage:  python faults.py [--out out]      (needs out/extract, which legacy.py writes)
"""
import argparse
import copy
import pathlib
import shutil
import sys

import duckdb

import migrate


def column(spec, table, name):
    return next(c for c in spec['tables'][table]['columns'] if c['name'] == name)


# ---- six faults of the mapping --------------------------------------------------------------------------------------------------------------------------
def amount_naive(spec):
    """The comma becomes a dot and nothing else is done. '12,50' is 12.50. '1.234,50' becomes '1.234.50', which is not a number, so the column is NULL and the row loads anyway."""
    for table, name, src in (('orders', 'total', 'TOTAL'), ('customers', 'credit_limit', 'CREDIT_LIMIT'), ('order_lines', 'unit_price', 'PRICE')):
        c = column(spec, table, name)
        c['expr'] = "TRY_CAST(replace(%s, ',', '.') AS DECIMAL(10,2))" % src
        c['lenient'] = True


def date_fallback(spec):
    """Read month.day first and day.month when that fails. A day above 12 cannot be a month, so those dates read right. 04.03.2025 reads as 3 April, with no error."""
    spec['tables']['orders']['let']['local_ts'] = "coalesce(try_strptime(ORD_TS, '%m.%d.%Y %H:%M:%S'), try_strptime(ORD_TS, '%d.%m.%Y %H:%M:%S'))"


def no_trim(spec):
    """The extract pads text with blanks, like a CHAR column. 'WEB ' and 'WEB' are two values in the warehouse."""
    column(spec, 'orders', 'store_code')['expr'] = 'STORE'
    column(spec, 'customers', 'name')['expr'] = 'NAME'
    column(spec, 'customers', 'city')['expr'] = 'CITY'


def email_empty(spec):
    """An empty email and the text N/A are kept as they are, so the warehouse has 43 values that mean 'no email' and none of them is NULL."""
    c = column(spec, 'customers', 'email')
    c['expr'] = 'lower(trim(EMAIL))'
    c.pop('null_if')


def status_map(spec):
    """R (refunded) copied from the line above: the mapping says cancelled."""
    column(spec, 'orders', 'status')['expr'] = "CASE STATUS WHEN 'A' THEN 'completed' WHEN 'S' THEN 'cancelled' WHEN 'O' THEN 'open' WHEN 'R' THEN 'cancelled' END"


def local_as_utc(spec):
    """The clock reading of Berlin is stored as if it were UTC: no conversion, so every time is one or two hours late."""
    column(spec, 'orders', 'ordered_at')['expr'] = '{local_ts}'


MAPPING_FAULTS = {'amount_naive': amount_naive, 'date_fallback': date_fallback, 'no_trim': no_trim, 'email_empty': email_empty, 'status_map': status_map, 'local_as_utc': local_as_utc}


# ---- three damages of a run -----------------------------------------------------------------------------------------------------------------------------
def batch_range(spec, b):
    lo = spec['batches']['first_order'] + (b - 1) * spec['batches']['size']
    return lo, lo + spec['batches']['size'] - 1


def lost_batch(con, spec, b=4):
    """Batch 4 (500 order numbers and their lines) is not in the tables. The ledger of the run still says that it was loaded."""
    lo, hi = batch_range(spec, b)
    con.execute('DELETE FROM orders WHERE order_id BETWEEN %d AND %d' % (lo, hi))
    con.execute('DELETE FROM order_line WHERE order_id BETWEEN %d AND %d' % (lo, hi))


def double_batch(con, spec, b=3):
    """Batch 3 ran twice. The tables have no primary key, as in Snowflake and BigQuery, where a key is declared and not enforced, so nothing stopped the second copy."""
    lo, hi = batch_range(spec, b)
    con.execute('INSERT INTO orders SELECT * FROM orders WHERE order_id BETWEEN %d AND %d' % (lo, hi))
    con.execute('INSERT INTO order_line SELECT * FROM order_line WHERE order_id BETWEEN %d AND %d' % (lo, hi))


def swap_totals(con, spec):
    """Two orders of one day, one store and one status exchange their totals. Every count, every sum and every group total stays the same."""
    a, b = con.execute("""SELECT x.order_id, y.order_id FROM orders x JOIN orders y
        ON x.status = y.status AND x.store_code = y.store_code AND CAST(x.ordered_at AS DATE) = CAST(y.ordered_at AS DATE) AND x.order_id < y.order_id AND x.total <> y.total
        ORDER BY x.order_id LIMIT 1""").fetchone()
    ta, tb = (con.execute('SELECT total FROM orders WHERE order_id = %d' % i).fetchone()[0] for i in (a, b))
    con.execute('UPDATE orders SET total = ? WHERE order_id = ?', [tb, a])
    con.execute('UPDATE orders SET total = ? WHERE order_id = ?', [ta, b])
    return a, b


DAMAGES = {'lost_batch': lost_batch, 'double_batch': double_batch, 'swap_totals': swap_totals}

# the first three tables of each target, with the key of each
TABLES = {'customer': ('customers', 'customer_id'), 'orders': ('orders', 'order_id'), 'order_line': ('order_lines', 'order_id, line_no')}


def build_target(spec, extract, db):
    """One migration run into a fresh database file. What the run prints is thrown away."""
    pathlib.Path(db).unlink(missing_ok=True)
    rc = migrate.run(spec, extract, db, out=lambda s: None)
    assert rc == 0, 'the migration failed'


def faulty(spec, name):
    """A copy of the spec with one fault in it."""
    bad = copy.deepcopy(spec)
    MAPPING_FAULTS[name](bad)
    return bad


def build_all(out='out', extract=None, spec=None):
    """The good target and the nine bad ones, as files in <out>/faults. Returns {name: path}."""
    out = pathlib.Path(out)
    extract = extract or out / 'extract'
    work = out / 'faults'
    work.mkdir(parents=True, exist_ok=True)
    spec = spec or migrate.load_spec()
    paths = {'good': work / 'good.duckdb'}
    build_target(spec, extract, paths['good'])
    for name in MAPPING_FAULTS:
        paths[name] = work / (name + '.duckdb')
        build_target(faulty(spec, name), extract, paths[name])
    for name, damage in DAMAGES.items():
        paths[name] = work / (name + '.duckdb')
        shutil.copy(paths['good'], paths[name])
        con = duckdb.connect(str(paths[name]))
        damage(con, spec)
        con.close()
    return paths


def counts(db, good):
    """Row counts of the three tables, and per table how many rows differ from the good target, row for row (EXCEPT ALL counts a changed row on both sides)."""
    con = duckdb.connect(':memory:')
    con.execute("ATTACH '%s' AS bad (READ_ONLY)" % db)
    same = pathlib.Path(db).resolve() == pathlib.Path(good).resolve()
    if not same:
        con.execute("ATTACH '%s' AS good (READ_ONLY)" % good)
    n = {t: con.execute('SELECT count(*) FROM bad.%s' % t).fetchone()[0] for t in TABLES}
    if same:
        return n, {t: 0 for t in TABLES}, {t: 0 for t in TABLES}
    new = {t: con.execute('SELECT count(*) FROM (SELECT * FROM bad.%s EXCEPT ALL SELECT * FROM good.%s)' % (t, t)).fetchone()[0] for t in TABLES}
    gone = {t: con.execute('SELECT count(*) FROM (SELECT * FROM good.%s EXCEPT ALL SELECT * FROM bad.%s)' % (t, t)).fetchone()[0] for t in TABLES}
    return n, new, gone


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default='out')
    a = ap.parse_args(argv)
    paths = build_all(a.out)
    for name, p in paths.items():
        n, new, gone = counts(p, paths['good'])
        print('target: %s | orders %d | customers %d | order_lines %d | rows not in the good target %d | rows only in the good target %d'
              % (name, n['orders'], n['customer'], n['order_line'], sum(new.values()), sum(gone.values())))
        print('by table: %s | not in the good target: customers %d, orders %d, order_lines %d | only in the good target: customers %d, orders %d, order_lines %d'
              % ((name, new['customer'], new['orders'], new['order_line'], gone['customer'], gone['orders'], gone['order_line'])))
    return 0


if __name__ == '__main__':
    sys.exit(main())
