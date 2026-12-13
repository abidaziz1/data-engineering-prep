"""cutover.py: from the nightly export to the day that BrewDesk is switched off.

The export is a picture of BrewDesk at midnight on 1 December. BrewDesk works on until the cutover, and its capture job writes every change to changes.dat. Four things go wrong in that file:
a batch is sent twice, batches arrive in the wrong order, an order is inserted in a batch that comes after the batch with its first update, and a delete comes before an update that is older.
The program applies the file two ways to a copy of the migrated orders and asks the same question about both: does the warehouse hold what BrewDesk holds?

  naive   : one statement per event, in the order of the file
  ordered : the newest event of each order wins (by the sequence number of BrewDesk), a table of watermarks stops an older event, and MERGE writes the rows. Three rounds, as a job that runs nightly

The same rounds then run in the order 3, 1, 2, and again without the table of watermarks, to see what the watermark protects against.

Then the dual run: the revenue per day, from the report of BrewDesk and from the warehouse, by UTC day and by Berlin day.

Usage:  python cutover.py [--out out]      (needs out/extract, out/changes.dat, out/truth.json and out/report_legacy.txt, which legacy.py writes)
"""
import argparse
import json
import pathlib
import shutil
import sys
from decimal import Decimal

import duckdb

import faults
import migrate
import reconcile as rc

COLS = ['customer_id', 'store_code', 'ordered_at', 'status', 'total', 'note']


def prepare(con, spec, changes):
    """The file as text, then the events with the same typing as the nightly orders (the mapping defines an order once)."""
    con.execute("CREATE OR REPLACE TABLE land_changes AS SELECT row_number() OVER () AS src_row, * FROM read_csv('%s', delim='|', quote='\"', escape='\"', header=true, all_varchar=true, nullstr='\\N', encoding='latin-1')" % changes)
    con.execute("""CREATE OR REPLACE TABLE events AS WITH typed AS (%s)
SELECT t.src_row, TRY_CAST(l.SEQ AS BIGINT) AS seq, l.OP AS op, t.src_key, t.customer_id, t.store_code, t.ordered_at, t.status, t.total, t.note
FROM typed t JOIN land_changes l USING (src_row)""" % migrate.typed_sql(spec, spec['streams']['changes'], 'changes'))
    con.execute('CREATE TABLE IF NOT EXISTS cdc_state (order_id INTEGER PRIMARY KEY, applied_seq BIGINT, is_deleted BOOLEAN)')


def naive(con):
    """Each event as one statement, in the order of the file."""
    lost = hit_twice = 0
    for op, seq, no, *v in con.execute('SELECT op, seq, src_key, %s FROM events ORDER BY src_row' % ', '.join(COLS)).fetchall():
        if op == 'I':
            hit_twice += con.execute('SELECT count(*) FROM orders WHERE order_id = ?', [no]).fetchone()[0]
            con.execute('INSERT INTO orders VALUES (?, ?, ?, ?, ?, ?, ?)', [no] + v)
        elif op == 'U':
            lost += not con.execute('UPDATE orders SET %s WHERE order_id = ? RETURNING order_id' % ', '.join('%s = ?' % c for c in COLS), v + [no]).fetchall()
        else:
            con.execute('DELETE FROM orders WHERE order_id = ?', [no])
    return lost, hit_twice


def ordered_round(con, lo, hi, guard=True):
    """One run of the catch-up job over the rows lo to hi of the file. Returns what MERGE did and how many orders it left alone because a newer event was already applied.
    guard=False is the experiment: no table of watermarks, so the newest event of the round wins even when the table already holds a newer one."""
    con.execute("""CREATE OR REPLACE TEMP TABLE latest AS
SELECT e.* FROM events e WHERE e.src_row BETWEEN %d AND %d
QUALIFY row_number() OVER (PARTITION BY e.src_key ORDER BY e.seq DESC) = 1""" % (lo, hi))
    if guard:
        con.execute("""CREATE OR REPLACE TEMP TABLE todo AS
SELECT l.* FROM latest l LEFT JOIN cdc_state s ON s.order_id = l.src_key WHERE l.seq > coalesce(s.applied_seq, 0)""")
    else:
        con.execute('CREATE OR REPLACE TEMP TABLE todo AS SELECT * FROM latest')
    skipped = con.execute('SELECT (SELECT count(*) FROM latest) - (SELECT count(*) FROM todo)').fetchone()[0]
    sets = ', '.join('%s = e.%s' % (c, c) for c in COLS)
    acts = con.execute("""MERGE INTO orders t USING todo e ON t.order_id = e.src_key
WHEN MATCHED AND e.op = 'D' THEN DELETE
WHEN MATCHED THEN UPDATE SET %s
WHEN NOT MATCHED AND e.op <> 'D' THEN INSERT (order_id, %s) VALUES (e.src_key, %s)
RETURNING merge_action""" % (sets, ', '.join(COLS), ', '.join('e.' + c for c in COLS))).fetchall()
    con.execute("""INSERT INTO cdc_state SELECT src_key, seq, op = 'D' FROM todo
ON CONFLICT (order_id) DO UPDATE SET applied_seq = excluded.applied_seq, is_deleted = excluded.is_deleted""")
    done = {a: sum(1 for (x,) in acts if x == a) for a in ('INSERT', 'UPDATE', 'DELETE')}
    return done, skipped, con.execute('SELECT count(*) FROM latest').fetchone()[0]


def assess(con, truth):
    """What BrewDesk really holds after the last change, against the warehouse. The truth is the answer key of this made-up system: a real project compares with a last full export taken at the freeze."""
    gone = {int(k) for k, v in truth['orders'].items() if set(v) & {'deleted', 'cust_orphan', 'status_unknown'}}
    want = {int(k): (rc.STATUS[v['status']], Decimal(v['total'])) for k, v in truth['final'].items() if int(k) not in gone}
    got = {}
    again = 0
    for no, status, total in con.execute('SELECT order_id, status, total FROM orders').fetchall():
        again += no in got
        got[no] = (status, total)
    return {'orders': len(got) + again, 'missing': len(set(want) - set(got)), 'extra': len(set(got) - set(want)), 'twice': again,
            'status': sum(1 for k in want if k in got and got[k][0] != want[k][0]), 'total': sum(1 for k in want if k in got and got[k][1] != want[k][1]), 'want': len(want)}


def say(tag, name, a):
    print('%s: %s | orders %d of %d | missing %d | extra %d | a number twice %d | wrong status %d | wrong total %d' % (tag, name, a['orders'], a['want'], a['missing'], a['extra'], a['twice'], a['status'], a['total']))


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default='out')
    a = ap.parse_args(argv)
    out = pathlib.Path(a.out)
    spec = migrate.load_spec()
    truth = json.loads((out / 'truth.json').read_text())
    work = out / 'cutover'
    work.mkdir(parents=True, exist_ok=True)
    start = work / 'start.duckdb'
    faults.build_target(spec, out / 'extract', start)
    for name in ('naive', 'ordered'):
        shutil.copy(start, work / (name + '.duckdb'))
    con = duckdb.connect(str(work / 'ordered.duckdb'))
    con.execute("SET TimeZone = 'UTC'")
    prepare(con, spec, out / 'changes.dat')
    ev = con.execute("""SELECT count(*), count(DISTINCT seq), count(*) FILTER (op = 'I'), count(*) FILTER (op = 'U'), count(*) FILTER (op = 'D'),
        (SELECT count(*) FROM (SELECT seq < max(seq) OVER (ORDER BY src_row ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING) AS back FROM events) WHERE back)
        FROM events""").fetchone()
    print('changes: %d rows in the file | %d different events | %d inserts, %d updates, %d deletes | %d rows arrive after a row with a higher sequence number | %d sent twice' % (ev[0], ev[1], ev[2], ev[3], ev[4], ev[5], ev[0] - ev[1]))
    late = con.execute("""SELECT count(*) FROM events i WHERE i.op = 'I' AND EXISTS (SELECT 1 FROM events u WHERE u.src_key = i.src_key AND u.op <> 'I' AND u.src_row < i.src_row AND u.seq > i.seq)""").fetchone()[0]
    print('changes: %d inserts arrive after a later change of the same order' % late)
    # naive: file order
    cn = duckdb.connect(str(work / 'naive.duckdb'))
    prepare(cn, spec, out / 'changes.dat')
    lost, hit = naive(cn)
    print('naive: %d updates found no row to change | %d inserts met an order with the same number' % (lost, hit))
    say('naive', 'after the last event', assess(cn, truth))
    cn.close()
    # ordered: three rounds
    n = ev[0]
    bounds = [(1, n // 3), (n // 3 + 1, 2 * n // 3), (2 * n // 3 + 1, n)]
    for i, (lo, hi) in enumerate(bounds, start=1):
        done, skipped, latest = ordered_round(con, lo, hi)
        print('ordered: round %d | file rows %d to %d | newest event of %d orders | left alone because a newer one was applied %d | inserted %d, updated %d, deleted %d'
              % (i, lo, hi, latest, skipped, done['INSERT'], done['UPDATE'], done['DELETE']))
        say('ordered', 'after round %d' % i, assess(con, truth))
    done, skipped, latest = ordered_round(con, bounds[2][0], bounds[2][1])
    print('ordered: round 3 again | inserted %d, updated %d, deleted %d | left alone %d of %d' % (done['INSERT'], done['UPDATE'], done['DELETE'], skipped, latest))
    done, skipped, latest = ordered_round(con, 1, n)
    print('ordered: the whole file again | inserted %d, updated %d, deleted %d | left alone %d of %d' % (done['INSERT'], done['UPDATE'], done['DELETE'], skipped, latest))
    final = assess(con, truth)
    say('ordered', 'final', final)
    tomb = con.execute('SELECT count(*) FILTER (is_deleted), count(*) FROM cdc_state').fetchone()
    print('ordered: the watermark table holds %d orders, %d of them deleted' % (tomb[1], tomb[0]))
    # the same three rounds, run in the order 3, 1, 2: the job was down, and the rounds were caught up by hand in the wrong order
    shutil.copy(start, work / 'reversed.duckdb')
    cr = duckdb.connect(str(work / 'reversed.duckdb'))
    prepare(cr, spec, out / 'changes.dat')
    for k in (2, 0, 1):
        done, skipped, latest = ordered_round(cr, *bounds[k])
        print('ordered: round %d, run in the order 3, 1, 2 | newest event of %d orders | left alone because a newer one was applied %d | inserted %d, updated %d, deleted %d' % (k + 1, latest, skipped, done['INSERT'], done['UPDATE'], done['DELETE']))
    say('ordered', 'rounds run in the order 3, 1, 2', assess(cr, truth))
    cr.close()
    # the same rounds without the watermark: the newest event of each round wins, even when the table already holds a newer one
    for name, order in (('1, 2, 3', (0, 1, 2)), ('3, 1, 2', (2, 0, 1))):
        shutil.copy(start, work / 'unguarded.duckdb')
        cu = duckdb.connect(str(work / 'unguarded.duckdb'))
        prepare(cu, spec, out / 'changes.dat')
        for k in order:
            ordered_round(cu, *bounds[k], guard=False)
        say('unguarded', 'rounds run in the order %s' % name, assess(cu, truth))
        cu.close()
    # the reconcile of the migration still passes on what the nightly export covers
    src = rc.Source(out / 'extract', spec)
    f, detail = rc.check_hashes(con, {t: h for t, h in src.hashes().items() if t == 'customer'}, ['customer'])
    print('reconcile: customers after the catch-up | %s' % (f[0] if f else 'no difference'))
    # the dual run: the report of BrewDesk against the warehouse, by UTC day and by Berlin day
    legacy = {}
    for line in (out / 'report_legacy.txt').read_text().splitlines()[1:]:
        d, n_, r = line.split('|')
        legacy[d] = (int(n_), Decimal(r))
    by_utc = {d: (n_, Decimal(r)) for d, n_, r in con.execute("SELECT strftime(ordered_at, '%Y-%m-%d'), count(*), sum(total) FROM orders WHERE status = 'completed' GROUP BY 1").fetchall()}
    by_berlin = {d: (n_, Decimal(r)) for d, n_, r in con.execute("SELECT strftime((ordered_at AT TIME ZONE 'UTC') AT TIME ZONE 'Europe/Berlin', '%Y-%m-%d'), count(*), sum(total) FROM orders WHERE status = 'completed' GROUP BY 1").fetchall()}
    bad_utc = bad_berlin = 0
    for d in sorted(legacy):
        u, b = by_utc.get(d, (0, Decimal(0))), by_berlin.get(d, (0, Decimal(0)))
        bad_utc += u != legacy[d]
        bad_berlin += b != legacy[d]
        print('dual run: %s | BrewDesk %d orders %s | warehouse by UTC day %d orders %s | warehouse by Berlin day %d orders %s | %s | %s' % (d, legacy[d][0], legacy[d][1], u[0], u[1], b[0], b[1], 'same' if u == legacy[d] else 'DIFFERENT', 'same' if b == legacy[d] else 'DIFFERENT'))
    print('dual run: %d of %d days differ by UTC day, %d by Berlin day' % (bad_utc, len(legacy), bad_berlin))
    con.close()
    return 0


if __name__ == '__main__':
    sys.exit(main())
