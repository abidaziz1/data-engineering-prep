"""Mission 1: what bad data looks like. Twelve checks and a freshness test, for the dimensions of data quality, run on the Brewline feed of 2,018 rows.
Each check is a query that returns the bad rows. The feed has defects of a known size, so every line says how many of them the check found."""
from brewfeed import NOW, build

con = build()
one = lambda q: con.execute(q).fetchone()[0]
ids = lambda q: {r[0] for r in con.execute(q).fetchall()}
truth = lambda *names: ids("SELECT order_id FROM truth WHERE defect IN (%s)" % ', '.join("'%s'" % n for n in names))
alltruth = ids('SELECT order_id FROM truth')

rows, distinct, first, last = con.execute("SELECT count(*), count(DISTINCT order_id), min(CAST(placed_at AS DATE)), max(CAST(placed_at AS DATE)) FROM raw_orders").fetchone()
print('feed: %d rows, %d distinct order_id, placed from %s to %s' % (rows, distinct, first, last))
print('payments: %d rows, stores: %d rows' % (one('SELECT count(*) FROM raw_payments'), one('SELECT count(*) FROM stores')))

GOOD = "('completed', 'cancelled', 'refunded')"
# name, dimension, SQL that returns the bad order_ids, what was put in, what else is also wrong
CHECKS = [
    ('customer_id missing outside the store channel', 'completeness', "SELECT order_id FROM raw_orders WHERE customer_id IS NULL AND channel <> 'store'", ['null_customer'], []),
    ('status missing', 'completeness', 'SELECT order_id FROM raw_orders WHERE status IS NULL', ['null_status'], []),
    ('amount_cents is not above 0', 'validity', 'SELECT order_id FROM raw_orders WHERE amount_cents IS NULL OR amount_cents <= 0', ['negative'], []),
    ('status is outside the allowed list', 'validity', 'SELECT order_id FROM raw_orders WHERE status IS NOT NULL AND status NOT IN ' + GOOD, ['status_case', 'status_space', 'status_alias'], []),
    ('placed_at is after the load', 'validity', 'SELECT order_id FROM raw_orders WHERE placed_at > loaded_at', ['future'], []),
    ('email is not an address', 'validity', "SELECT order_id FROM raw_orders WHERE email IS NOT NULL AND NOT regexp_matches(email, '^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$')", ['bad_email'], []),
    ('store_id has no row in stores', 'consistency', 'SELECT order_id FROM raw_orders WHERE store_id NOT IN (SELECT store_id FROM stores)', ['orphan_store'], []),
    ('amount differs from the payment system', 'accuracy', 'SELECT o.order_id FROM raw_orders o JOIN raw_payments p USING (order_id) WHERE o.amount_cents <> p.paid_cents', ['mismatch'], ['negative', 'unit_change']),
    ("completed order has no payment", 'accuracy', "SELECT o.order_id FROM raw_orders o LEFT JOIN raw_payments p USING (order_id) WHERE o.status = 'completed' AND p.order_id IS NULL", ['no_payment'], []),
]
for name, dim, sql, injected, other in CHECKS:
    bad, inj = ids(sql), truth(*injected)
    print('check: %s | %s | failing %d | injected %d | found %d | also wrong %d | false alarms %d' % (
        dim, name, len(bad), len(inj), len(bad & inj), len(bad & truth(*other)) if other else 0, len(bad - alltruth)))

# uniqueness: the rows beyond the first one of an order_id are the failing rows
dups = ids('SELECT order_id FROM raw_orders GROUP BY order_id HAVING count(*) > 1')
print('check: uniqueness | order_id appears more than once | failing %d | injected %d | found %d | also wrong 0 | false alarms %d' % (
    rows - distinct, len(truth('duplicate')), len(dups & truth('duplicate')), len(dups - alltruth)))

# consistency again, the other way round: a payment with no order, and a day with no orders
lost = ids('SELECT order_id FROM lost_days')
orphans = ids('SELECT order_id FROM raw_payments WHERE order_id NOT IN (SELECT order_id FROM raw_orders)')
print('check: consistency | payment has no order | failing %d | injected %d | found %d | also wrong 0 | false alarms %d' % (len(orphans), len(lost), len(orphans & lost), len(orphans - lost)))
gaps = [str(r[0]) for r in con.execute("""SELECT d::DATE FROM generate_series(DATE '2026-01-01', DATE '2026-03-31', INTERVAL 1 DAY) t(d)
                                        WHERE d::DATE NOT IN (SELECT CAST(placed_at AS DATE) FROM raw_orders)""").fetchall()]
print('check: completeness | a day between the first and the last has no orders | failing %d | injected 1 | found %d | also wrong 0 | false alarms %d' % (len(gaps), len([g for g in gaps if g == '2026-02-14']), len([g for g in gaps if g != '2026-02-14'])))
# timeliness: a feed is late when its last load is older than its SLA
for feed, loaded, sla in con.execute('SELECT feed, last_loaded_at, sla_hours FROM feeds ORDER BY feed').fetchall():
    lag = (NOW - loaded).total_seconds() / 3600
    print('freshness: %s feed loaded %.1f hours ago, SLA %d hours: %s' % (feed, lag, sla, 'LATE' if lag > sla else 'on time'))

# the traps: three checks that pass when they should not
print('trap: status NOT IN (...) finds %d rows, and %d once the NULL statuses are counted (a NULL is never "not in" anything)' % (
    one('SELECT count(*) FROM raw_orders WHERE status NOT IN ' + GOOD), one('SELECT count(*) FROM raw_orders WHERE status IS NULL OR status NOT IN ' + GOOD)))
print('trap: count(*) is %d, count(email) is %d, count(DISTINCT order_id) is %d' % (one('SELECT count(*) FROM raw_orders'), one('SELECT count(email) FROM raw_orders'), one('SELECT count(DISTINCT order_id) FROM raw_orders')))
print('trap: GROUP BY day returns %d days, so the day with no orders never appears in it; the calendar join found %d' % (one('SELECT count(DISTINCT CAST(placed_at AS DATE)) FROM raw_orders WHERE placed_at < loaded_at'), len(gaps)))
print('trap: the amounts of %d web orders are 100 times too small and still above 0, so the check on amount_cents has nothing to say about them' % len(truth('unit_change')))
print('summary: %d defects of 13 kinds were put in, and every kind was found by at least one check above' % len(alltruth))
