"""reconcile.py: is what is in the warehouse what BrewDesk sent? Four checks, and a source side that is written on its own.

The source side reads the extract with the csv module of Python and works out, with Decimal and zoneinfo, which rows the warehouse should hold and what each of them should say.
It does not read mapping.yaml except for the dates of the repeated hour, and it shares no code with migrate.py. A check that reused the mapping could not tell you that the mapping is wrong.

The four checks, from the cheapest to the most thorough:
  counts  : rows of the file = rows in the ledger of the run = rows in the table, and every reason of the ledger is a reason that the files explain
  totals  : sums, first and last time, how many rows have a value, how many different values
  groups  : count and sum per day, per status and per store
  hashes  : one md5 for each row, compared by key: rows that are missing, extra or changed
Then a hash comparison that finds the differences without pulling every row, and three ways to build a check that reports differences that are not there.

Usage:  python reconcile.py [--extract out/extract] [--db out/target.duckdb] [--out out]
"""
import argparse
import csv
import datetime as dt
import hashlib
import io
import pathlib
import shutil
import sys
from collections import Counter, defaultdict
from decimal import Decimal, InvalidOperation
from zoneinfo import ZoneInfo

import duckdb

import migrate

BERLIN, UTC = ZoneInfo('Europe/Berlin'), dt.timezone.utc
SEP, NULL = chr(31), '\\N'                      # the unit separator cannot occur in the data, and \N stands for NULL
STATUS = {'A': 'completed', 'S': 'cancelled', 'O': 'open', 'R': 'refunded'}
TABLE = {'customers': 'customer', 'orders': 'orders', 'order_lines': 'order_line'}
COLUMNS = {
    'customer': [('customer_id', 'int'), ('name', 'str'), ('city', 'str'), ('created_on', 'date'), ('email', 'str'), ('credit_limit', 'money'), ('is_active', 'bool')],
    'orders': [('order_id', 'int'), ('customer_id', 'int'), ('store_code', 'str'), ('ordered_at', 'ts'), ('status', 'str'), ('total', 'money'), ('note', 'str')],
    'order_line': [('order_id', 'int'), ('line_no', 'int'), ('sku', 'str'), ('qty', 'int'), ('unit_price', 'money')]}
KEYS = {'customer': ('customer_id',), 'orders': ('order_id',), 'order_line': ('order_id', 'line_no')}


# ---- the source side, in plain Python ---------------------------------------------------------------------------------------------------------------------
def read_file(extract, name):
    """The rows of one file as dicts. Latin-1, a pipe, quotes. A last line that is cut off has too few fields and is dropped."""
    raw = (pathlib.Path(extract) / name).read_bytes().decode('latin-1')
    rows = list(csv.reader(io.StringIO(raw, newline=''), delimiter='|', quotechar='"'))
    return [dict(zip(rows[0], r)) for r in rows[1:] if len(r) == len(rows[0])]


def money(s):
    """'1.234,50' is 1234.50: the dot groups thousands and the comma starts the cents."""
    try:
        return Decimal(s.replace('.', '').replace(',', '.')).quantize(Decimal('0.01'))
    except InvalidOperation:
        return None


def whole(s):
    try:
        return int(s.strip())
    except ValueError:
        return None


def stamp(s):
    try:
        return dt.datetime.strptime(s, '%d.%m.%Y %H:%M:%S')
    except ValueError:
        return None


def text(v, kind):
    """One value as text, the same way on both sides. NULL is \\N, money has two places, time has no fraction."""
    if v is None:
        return NULL
    if kind == 'ts':
        return v.strftime('%Y-%m-%d %H:%M:%S')
    if kind == 'date':
        return v.isoformat()
    if kind == 'bool':
        return 'true' if v else 'false'
    if kind == 'money':
        return str(v.quantize(Decimal('0.01')))
    return str(v)


def row_hash(table, row):
    return hashlib.md5(SEP.join(text(v, k) for v, (_, k) in zip(row, COLUMNS[table])).encode('utf-8')).hexdigest()


class Source:
    """What the warehouse should hold, worked out from the three files alone. `out` counts what is left out, by table, disposition and reason, in the words of the ledger."""

    def __init__(self, extract, spec):
        w = spec['repeated_hour']
        self.window = (dt.datetime.fromisoformat(w['from']), dt.datetime.fromisoformat(w['to']))
        self.read, self.out = {}, Counter()
        self.customers, self.orders, self.lines = {}, {}, {}
        self.numbers, self.deleted, self.rejected = set(), set(), set()
        self._customers(read_file(extract, 'customers.dat'))
        self._orders(read_file(extract, 'orders.dat'))
        self._lines(read_file(extract, 'order_lines.dat'))

    def _customers(self, rows):
        self.read['customers'] = len(rows)
        for r in rows:
            no, raw = int(r['CUST_NO']), r['EMAIL'].strip(' ')
            created = None if r['CREATED'] == '00.00.0000' else dt.datetime.strptime(r['CREATED'], '%d.%m.%Y').date()
            self.customers[no] = (no, r['NAME'].strip(' '), r['CITY'].strip(' '), created, None if raw in ('', 'N/A') else raw.lower(), money(r['CREDIT_LIMIT']), {'J': True, 'N': False}[r['ACTIVE']])

    def _orders(self, rows):
        self.read['orders'] = len(rows)
        newest = {}
        for i, r in enumerate(rows):                      # BrewDesk allows two rows with one number: the newest UPD_TS is the order, and of two equal times the later row
            no = whole(r['ORD_NO'])
            k = (stamp(r['UPD_TS']) or dt.datetime.min, i)
            if no not in newest or k > newest[no][0]:
                newest[no] = (k, r)
        self.out[('orders', 'duplicate', 'an older copy of the same key')] = len(rows) - len(newest)
        self.numbers = set(newest)
        (lo, hi), latest, second = self.window, None, False
        for no in sorted(newest):
            r = newest[no][1]
            local = stamp(r['ORD_TS'])
            if local is not None and lo <= local < hi:    # the hour that happened twice: a time that is earlier than one before it (by number) starts the second run
                second = second or (latest is not None and local < latest)
                latest = local if latest is None else max(latest, local)
            if r['DEL'] == 'J':
                self.deleted.add(no)
                self.out[('orders', 'filtered', 'deleted in BrewDesk')] += 1
                continue
            cust, status, total = whole(r['CUST_NO']), STATUS.get(r['STATUS']), money(r['TOTAL'])
            reason = next(('cannot read ' + c for c, v in (('customer_id', cust), ('ordered_at', local), ('status', status), ('total', total)) if v is None), None)
            if reason is None and cust not in self.customers:
                reason = 'unknown customer'
            if reason:
                self.rejected.add(no)
                self.out[('orders', 'rejected', reason)] += 1
                continue
            utc = local.replace(tzinfo=BERLIN, fold=1 if second and lo <= local < hi else 0).astimezone(UTC).replace(tzinfo=None)
            self.orders[no] = (no, cust, r['STORE'].strip(' '), utc, status, total, r['NOTE'].strip(' ') or None)

    def _lines(self, rows):
        self.read['order_lines'] = len(rows)
        for r in rows:
            no, ln, qty, price = whole(r['ORD_NO']), whole(r['LINE']), whole(r['QTY']), money(r['PRICE'])
            disposition = 'rejected'
            reason = next(('cannot read ' + c for c, v in (('order_id', no), ('line_no', ln), ('qty', qty), ('unit_price', price)) if v is None), None)
            if reason is None and no not in self.numbers:
                reason = 'no order with this number'
            elif reason is None and no in self.deleted:
                reason, disposition = 'its order was deleted in BrewDesk', 'filtered'
            elif reason is None and no in self.rejected:
                reason = 'its order was rejected'
            if reason:
                self.out[('order_lines', disposition, reason)] += 1
                continue
            self.lines[(no, ln)] = (no, ln, r['SKU'].strip(' '), qty, price)

    def rows(self, table):
        return {'customer': self.customers, 'orders': self.orders, 'order_line': self.lines}[table]

    def hashes(self):
        """{table: {key: md5 of the canonical row}}"""
        return {t: {(k if isinstance(k, tuple) else (k,)): row_hash(t, v) for k, v in self.rows(t).items()} for t in COLUMNS}


# ---- the warehouse side, in SQL ---------------------------------------------------------------------------------------------------------------------------
def sql_text(name, kind):
    e = {'ts': "strftime(%s, '%%Y-%%m-%%d %%H:%%M:%%S')", 'date': "strftime(%s, '%%Y-%%m-%%d')", 'str': '%s'}.get(kind, 'CAST(%s AS VARCHAR)') % name
    return "coalesce(%s, '\\N')" % e


def canonical_sql(table, cols=sql_text):
    return 'md5(concat_ws(chr(31), %s))' % ', '.join(cols(n, k) for n, k in COLUMNS[table])


def warehouse_hashes(con, table, cols=sql_text):
    """{key: [hash, ...]}: a key that is in the table twice has two hashes."""
    out = defaultdict(list)
    for *k, h in con.execute('SELECT %s, %s FROM %s' % (', '.join(KEYS[table]), canonical_sql(table, cols), table)).fetchall():
        out[tuple(k)].append(h)
    return out


def compare_hashes(want, got):
    """want {key: hash}, got {key: [hash, ...]}. Returns the missing keys, the changed keys and how many rows are extra (a key that is not wanted, or a key that is there twice)."""
    missing = sorted(k for k in want if k not in got)
    changed = sorted(k for k, h in want.items() if k in got and h not in got[k])
    extra = sum(len(v) for k, v in got.items() if k not in want) + sum(len(v) - 1 for k, v in got.items() if k in want)
    return missing, changed, extra


# ---- the four checks: each returns the list of what it found --------------------------------------------------------------------------------------------
def check_counts(con, src):
    f = []
    for tbl, name in TABLE.items():
        led = dict(con.execute('SELECT disposition, count(*) FROM migration_ledger WHERE tbl = ? GROUP BY 1', [tbl]).fetchall())
        table = con.execute('SELECT count(*) FROM %s' % name).fetchone()[0]
        should = len(src.rows(name))
        if sum(led.values()) != src.read[tbl]:
            f.append('%s: the file has %d rows and the ledger accounts for %d' % (tbl, src.read[tbl], sum(led.values())))
        if led.get('loaded', 0) != table:
            f.append('%s: the ledger says %d loaded and the table has %d' % (tbl, led.get('loaded', 0), table))
        if should != table:
            f.append('%s: the files say %d rows belong in the table and it has %d' % (tbl, should, table))
    ledger = Counter({(t, d, r): n for t, d, r, n in con.execute("SELECT tbl, disposition, reason, count(*) FROM migration_ledger WHERE disposition <> 'loaded' GROUP BY ALL").fetchall()})
    files = Counter({k: n for k, n in src.out.items() if n})
    for k in sorted(set(ledger) | set(files)):
        if ledger[k] != files[k]:
            f.append('%s %s "%s": the ledger says %d and the files say %d' % (k + (ledger[k], files[k])))
    return f


def totals(src):
    """(table, what, SQL, the answer from the files). The first and last time are text, so that both sides compare the same thing."""
    o, c, l = list(src.orders.values()), list(src.customers.values()), list(src.lines.values())
    fmt = lambda v: v.strftime('%Y-%m-%d %H:%M:%S')              # noqa: E731
    return [
        ('orders', 'rows', 'count(*)', len(o)),
        ('orders', 'sum of total', 'sum(total)', sum(r[5] for r in o)),
        ('orders', 'rows with a total', 'count(total)', sum(r[5] is not None for r in o)),
        ('orders', 'first order time', "strftime(min(ordered_at), '%Y-%m-%d %H:%M:%S')", fmt(min(r[3] for r in o))),
        ('orders', 'last order time', "strftime(max(ordered_at), '%Y-%m-%d %H:%M:%S')", fmt(max(r[3] for r in o))),
        ('orders', 'rows with a note', 'count(note)', sum(r[6] is not None for r in o)),
        ('orders', 'different customers', 'count(DISTINCT customer_id)', len({r[1] for r in o})),
        ('orders', 'different stores', 'count(DISTINCT store_code)', len({r[2] for r in o})),
        ('orders', 'different statuses', 'count(DISTINCT status)', len({r[4] for r in o})),
        ('customer', 'rows', 'count(*)', len(c)),
        ('customer', 'sum of credit limit', 'sum(credit_limit)', sum(r[5] for r in c)),
        ('customer', 'rows with an email', 'count(email)', sum(r[4] is not None for r in c)),
        ('customer', 'rows with a created date', 'count(created_on)', sum(r[3] is not None for r in c)),
        ('customer', 'different cities', 'count(DISTINCT city)', len({r[2] for r in c})),
        ('order_line', 'rows', 'count(*)', len(l)),
        ('order_line', 'units', 'sum(qty)', sum(r[3] for r in l)),
        ('order_line', 'sum of qty * unit_price', 'sum(qty * unit_price)', sum(r[3] * r[4] for r in l)),
        ('order_line', 'different SKUs', 'count(DISTINCT sku)', len({r[2] for r in l}))]


def totals_rows(con, src):
    out = []
    for table, what, sql, want in totals(src):
        got = con.execute('SELECT %s FROM %s' % (sql, table)).fetchone()[0]
        out.append((table, what, want, got, got == want))
    return out


def check_totals(con, src):
    return ['%s %s: the files say %s and the table says %s' % (t, w, want, got) for t, w, want, got, ok in totals_rows(con, src) if not ok]


GROUPS = {'day': "strftime(ordered_at, '%Y-%m-%d')", 'status': 'status', 'store': 'store_code'}


def group_rows(con, src):
    """For each grouping: the groups, with the count and the sum of total on each side. Returns {grouping: [(group, files count, files sum, table count, table sum)]}."""
    keys = {'day': lambda r: r[3].strftime('%Y-%m-%d'), 'status': lambda r: r[4], 'store': lambda r: r[2]}
    out = {}
    for g, key in keys.items():
        want = defaultdict(lambda: [0, Decimal('0.00')])
        for r in src.orders.values():
            want[key(r)][0] += 1
            want[key(r)][1] += r[5]
        got = {k: (n, s) for k, n, s in con.execute('SELECT %s AS g, count(*), coalesce(sum(total), 0) FROM orders GROUP BY 1' % GROUPS[g]).fetchall()}
        out[g] = [(k, want[k][0] if k in want else 0, want[k][1] if k in want else Decimal(0), got[k][0] if k in got else 0, got[k][1] if k in got else Decimal(0)) for k in sorted(set(want) | set(got), key=str)]
    return out


def check_groups(con, src):
    f = []
    for g, rows in group_rows(con, src).items():
        bad = [r for r in rows if r[1] != r[3] or r[2] != r[4]]
        if bad:
            f.append('per %s: %d of %d groups differ, the first is %s (files %d orders and %s, table %d orders and %s)' % ((g, len(bad), len(rows), bad[0][0]) + tuple(bad[0][1:])))
    return f


def check_hashes(con, want_hashes, tables=COLUMNS):
    """want_hashes: {table: {key: hash}}, from the files or from another run. Returns the findings and {table: (rows hashed, missing, changed, extra)}."""
    f, detail = [], {}
    for t in tables:
        missing, changed, extra = compare_hashes(want_hashes[t], warehouse_hashes(con, t))
        detail[t] = (len(want_hashes[t]), len(missing), len(changed), extra)
        if missing or changed or extra:
            f.append('%s: %d rows are missing, %d changed and %d extra, of %d' % (t, len(missing), len(changed), extra, len(want_hashes[t])))
    return f, detail


def hashes_of_run(con):
    """The hashes that a run of the same mapping gives: the 'check' that reuses the mapping. It reads rows that the mapping wrote."""
    return {t: {k: v[0] for k, v in warehouse_hashes(con, t).items()} for t in COLUMNS}


# ---- a hash comparison that does not pull every row ---------------------------------------------------------------------------------------------------
class FileSide:
    """The side that is in memory: {key: hash}."""

    def __init__(self, hashes):
        self.h = {k[0]: v for k, v in hashes.items()}

    def children(self, lo, hi, step):
        d = defaultdict(list)
        for k in sorted(self.h):
            if lo <= k < hi:
                d[(k - lo) // step].append(self.h[k])
        return {i: (len(v), hashlib.md5(''.join(v).encode()).hexdigest()) for i, v in d.items()}

    def rows(self, lo, hi):
        return {k: v for k, v in self.h.items() if lo <= k < hi}


class SqlSide:
    """The warehouse: it answers the same two questions in SQL, and only hashes and counts leave it until the last step."""

    def __init__(self, con):
        self.con = con

    def children(self, lo, hi, step):
        q = "SELECT (order_id - %d) // %d, count(*), md5(string_agg(h, '' ORDER BY order_id)) FROM (SELECT order_id, %s AS h FROM orders WHERE order_id >= %d AND order_id < %d) GROUP BY 1" % (lo, step, canonical_sql('orders'), lo, hi)
        return {i: (n, h) for i, n, h in self.con.execute(q).fetchall()}

    def rows(self, lo, hi):
        return {k: h for k, h in self.con.execute('SELECT order_id, %s FROM orders WHERE order_id >= %d AND order_id < %d' % (canonical_sql('orders'), lo, hi)).fetchall()}


def bucket_diff(a, b, lo, hi, fanout=4, leaf=16, stats=None, found=None):
    """Compare the hash of each bucket of keys on both sides, go down only into the buckets that differ, and pull the rows of the small ones. Each side answers one query per bucket that differs."""
    stats = stats if stats is not None else {'queries': 0, 'rows': 0}
    found = found if found is not None else []
    if hi - lo <= leaf:
        ra, rb = a.rows(lo, hi), b.rows(lo, hi)
        stats['queries'] += 2
        stats['rows'] += len(ra) + len(rb)
        found += [k for k in sorted(set(ra) | set(rb)) if ra.get(k) != rb.get(k)]
        return found, stats
    step = -(-(hi - lo) // fanout)
    ca, cb = a.children(lo, hi, step), b.children(lo, hi, step)
    stats['queries'] += 2
    for i in sorted(set(ca) | set(cb)):
        if ca.get(i) != cb.get(i):
            bucket_diff(a, b, lo + i * step, min(lo + (i + 1) * step, hi), fanout, leaf, stats, found)
    return found, stats


def plant(con, ids):
    """Change the total of each order in the list by one cent."""
    con.execute('UPDATE orders SET total = total + 0.01 WHERE order_id IN (%s)' % ', '.join(str(i) for i in ids))


# ---- three ways to build a check that reports differences that are not there --------------------------------------------------------------------------------------------------------
def false_alarms(con, src):
    """Rows that a check calls different when the data is the same: the canonical form is wrong, not the data. Returns [(what, rows that differ, rows compared)]."""
    want, n = src.hashes()['orders'], len(src.orders)

    def run(cols):
        got = warehouse_hashes(con, 'orders', cols)
        return len(compare_hashes(want, got)[1])

    def as_double(name, kind):                                    # the total goes through a float: 135.30 is written 135.3
        return "coalesce(CAST(CAST(%s AS DOUBLE) AS VARCHAR), '\\N')" % name if name == 'total' else sql_text(name, kind)

    def null_as_empty(name, kind):                                # a missing note is an empty text on this side and \N on the other
        return "coalesce(%s, '')" % name if name == 'note' else sql_text(name, kind)

    def keep_padding(name, kind):                                 # the store code is not trimmed on this side
        return "coalesce(store_code || '  ', '\\N')" if name == 'store_code' else sql_text(name, kind)

    return [('the total written through a float (135.30 becomes 135.3)', run(as_double), n), ('a missing note written as empty text on one side and \\N on the other', run(null_as_empty), n),
            ('the store code padded on one side', run(keep_padding), n), ('the same canonical form on both sides', run(sql_text), n)]


# ---- run --------------------------------------------------------------------------------------------------------------------------------------------------
def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument('--extract', default='out/extract')
    ap.add_argument('--db', default='out/target.duckdb')
    ap.add_argument('--out', default='out')
    a = ap.parse_args(argv)
    spec = migrate.load_spec()
    src = Source(a.extract, spec)
    con = duckdb.connect(a.db, read_only=True)
    print('source: %s' % ' | '.join('%s %d rows' % (t, n) for t, n in src.read.items()))
    print('source: %d customers, %d orders and %d order lines belong in the warehouse' % (len(src.customers), len(src.orders), len(src.lines)))
    for tbl, name in TABLE.items():
        table = con.execute('SELECT count(*) FROM %s' % name).fetchone()[0]
        gone = {d: sum(n for (t, dd, r), n in src.out.items() if t == tbl and dd == d) for d in ('duplicate', 'filtered', 'rejected')}
        print('counts: %s | file %d | table %d | difference %d | explained by the ledger: duplicate %d, filtered %d, rejected %d | unexplained %d' % (tbl, src.read[tbl], table, src.read[tbl] - table, gone['duplicate'], gone['filtered'], gone['rejected'], src.read[tbl] - table - sum(gone.values())))
    print('check: counts | %s' % (' ; '.join(check_counts(con, src)) or 'no difference'))
    for t, w, want, got, ok in totals_rows(con, src):
        print('totals: %s | %s | files %s | table %s | %s' % (t, w, want, got, 'same' if ok else 'DIFFERENT'))
    print('check: totals | %s' % (' ; '.join(check_totals(con, src)) or 'no difference'))
    for g, rows in group_rows(con, src).items():
        print('groups: per %s | %d groups | %d differ' % (g, len(rows), sum(1 for r in rows if r[1] != r[3] or r[2] != r[4])))
    print('check: groups | %s' % (' ; '.join(check_groups(con, src)) or 'no difference'))
    f, detail = check_hashes(con, src.hashes())
    for t, (n, m, c, e) in detail.items():
        print('hashes: %s | %d rows | missing %d | changed %d | extra %d' % (t, n, m, c, e))
    print('check: hashes | %s' % (' ; '.join(f) or 'no difference'))
    # the hash comparison that pulls only what differs, with 1, 3, 12 and 120 orders changed by one cent
    work = pathlib.Path(a.out) / 'faults'
    work.mkdir(parents=True, exist_ok=True)
    ids = sorted(src.orders)
    total = 2 * len(ids)
    for k in (1, 3, 12, 120):
        db = work / 'bucket.duckdb'
        shutil.copy(a.db, db)
        c2 = duckdb.connect(str(db))
        pick = [ids[(i * len(ids)) // k + len(ids) // (2 * k)] for i in range(k)]
        plant(c2, pick)
        found, stats = bucket_diff(FileSide(src.hashes()['orders']), SqlSide(c2), ids[0], ids[-1] + 1)
        print('bucket diff: %d orders changed | found %d | %s | queries %d | rows pulled %d of %d' % (k, len(found), 'all of them' if sorted(found) == sorted(pick) else 'NOT all of them', stats['queries'], stats['rows'], total))
        c2.close()
    for what, n, of in false_alarms(con, src):
        print('false alarms: %s | %d of %d rows differ' % (what, n, of))
    return 0


if __name__ == '__main__':
    sys.exit(main())
