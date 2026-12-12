"""Slowly changing dimensions: the tier of a customer changes, and the question is which tier an order belongs to."""
import brewlib

con = brewlib.connect()
st = brewlib.statements('scd.sql')
for name in ('dim_customer_1', 'dim_customer_2', 'dim_customer_3', 'order_days'):
    con.execute(st[name])
one = lambda sql: con.execute(sql).fetchone()[0]

print('rows in the tier log: %d, customers: %d' % (one('SELECT count(*) FROM customer_tier_log'), one('SELECT count(*) FROM customers')))
print('type 1 dimension: %d rows, one for each customer' % one('SELECT count(*) FROM dim_customer_1'))
print('type 2 dimension: %d rows, %d of them current' % (one('SELECT count(*) FROM dim_customer_2'), one('SELECT count(*) FROM dim_customer_2 WHERE is_current')))
print('type 3 dimension: %d rows, with the tier and the previous tier' % one('SELECT count(*) FROM dim_customer_3'))
for r in con.execute('SELECT customer_key, tier, valid_from, valid_to, is_current FROM dim_customer_2 WHERE customer_id = 10 ORDER BY valid_from').fetchall():
    print('customer 10, type 2 row: key %s tier %s from %s to %s current %s' % r)
for r in con.execute('SELECT customer_id, tier, previous_tier FROM dim_customer_3 WHERE customer_id IN (10, 50) ORDER BY customer_id').fetchall():
    print('customer %d, type 3 row: tier %s, previous tier %s' % r)

TOTAL = one('SELECT sum(gross_cents) FROM order_days')
print('gross sales of all orders: %d in %d orders' % (TOTAL, one('SELECT count(*) FROM order_days')))
results = {}
for label, name in (('type 1, the tier today', 'by_tier_1'), ('type 2, the tier on the day of the order', 'by_tier_2'), ('type 2, with an ASOF join', 'by_tier_2_asof'),
                    ('type 2, valid_to included (BETWEEN)', 'by_tier_2_inclusive'), ('type 2, no date in the join', 'by_tier_2_no_dates')):
    rows = con.execute(st[name]).fetchall()
    results[name] = rows
    for tier, cents, orders in rows:
        print('%s: tier %s gross %d orders %d' % (label, tier, cents, orders))
    print('%s: all tiers add up to %d (the true total is %d)' % (label, sum(r[1] for r in rows), TOTAL))
print('the range join and the ASOF join give the same answer: %s' % (results['by_tier_2'] == results['by_tier_2_asof']))

# a change arrives today: close the current row and insert the new one
before = con.execute('SELECT count(*) FROM dim_customer_2 WHERE customer_id = 17').fetchone()[0]
con.execute(st['close_and_insert'])
rows = con.execute('SELECT tier, valid_from, valid_to, is_current FROM dim_customer_2 WHERE customer_id = 17 ORDER BY valid_from').fetchall()
print('customer 17 had %d row, and has %d after the change of 2026-04-01' % (before, len(rows)))
for r in rows:
    print('customer 17 row: tier %s from %s to %s current %s' % r)

# a record arrives late: the gold change of 2026-03-01 is missing when the facts are loaded
con.execute("CREATE TABLE tier_log_late AS SELECT * FROM customer_tier_log WHERE NOT (tier = 'gold' AND changed_on = DATE '2026-03-01')")
con.execute("""CREATE TABLE dim_early AS SELECT left(md5(customer_id || '|' || changed_on), 8) AS customer_key, customer_id, tier, changed_on AS valid_from,
               coalesce(lead(changed_on) OVER (PARTITION BY customer_id ORDER BY changed_on), DATE '9999-12-31') AS valid_to FROM tier_log_late""")
con.execute("""CREATE TABLE fact_keyed AS SELECT o.order_id, o.customer_id, o.order_date, d.customer_key
               FROM order_days o ASOF JOIN dim_early d ON o.customer_id = d.customer_id AND o.order_date >= d.valid_from""")
con.execute("""CREATE TABLE dim_full AS SELECT left(md5(customer_id || '|' || changed_on), 8) AS customer_key, customer_id, tier, changed_on AS valid_from FROM customer_tier_log""")
stale = one("""SELECT count(*) FROM fact_keyed f ASOF JOIN dim_full d ON f.customer_id = d.customer_id AND f.order_date >= d.valid_from WHERE f.customer_key <> d.customer_key""")
print('the late record arrives: %d fact rows point to a version that is no longer the right one' % stale)
con.execute("""UPDATE fact_keyed SET customer_key = n.customer_key FROM (SELECT f.order_id, d.customer_key FROM fact_keyed f ASOF JOIN dim_full d ON f.customer_id = d.customer_id AND f.order_date >= d.valid_from) n WHERE fact_keyed.order_id = n.order_id""")
stale2 = one("""SELECT count(*) FROM fact_keyed f ASOF JOIN dim_full d ON f.customer_id = d.customer_id AND f.order_date >= d.valid_from WHERE f.customer_key <> d.customer_key""")
print('after the keys of those fact rows are corrected: %d fact rows point to the wrong version' % stale2)

# keys that depend on the order of the rows, on a fresh database
fresh = brewlib.connect()
fresh.execute(st['dim_customer_2'])
fresh.execute(st['key_build_unstable'])
k1 = dict(fresh.execute("SELECT customer_id || '|' || valid_from, customer_key FROM keyed_unstable").fetchall())
h1 = dict(fresh.execute("SELECT customer_id || '|' || valid_from, customer_key FROM dim_customer_2").fetchall())
fresh.execute("INSERT INTO customer_tier_log VALUES (3, 'bronze', DATE '2025-06-01')")
fresh.execute("DROP TABLE dim_customer_2")
fresh.execute("DROP TABLE keyed_unstable")
fresh.execute(st['dim_customer_2'])
fresh.execute(st['key_build_unstable'])
k2 = dict(fresh.execute("SELECT customer_id || '|' || valid_from, customer_key FROM keyed_unstable").fetchall())
h2 = dict(fresh.execute("SELECT customer_id || '|' || valid_from, customer_key FROM dim_customer_2").fetchall())
print('keys numbered with row_number(): one older row arrives for customer 3, and %d of %d existing keys change' % (sum(1 for k, v in k1.items() if k2[k] != v), len(k1)))
print('keys made from the business key with md5: one older row arrives for customer 3, and %d of %d existing keys change' % (sum(1 for k, v in h1.items() if h2[k] != v), len(h1)))
