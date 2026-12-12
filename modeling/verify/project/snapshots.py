"""Facts over time: a balance that is saved every day, a row that is updated as an order moves on, a record that arrives late, and a day that depends on a time zone."""
import brewlib

con = brewlib.connect()
st = brewlib.statements('snapshots.sql')
one = lambda sql: con.execute(sql).fetchone()[0]
for name in ('stock_moves', 'fact_inventory_daily'):
    con.execute(st[name])

print('periodic snapshot: %d rows, one row per store, product and day (3 stores, 3 products, 30 days)' % one('SELECT count(*) FROM fact_inventory_daily'))
for d, oh in con.execute("SELECT snapshot_date, on_hand FROM fact_inventory_daily WHERE store_id = 1 AND sku = 'BEA' ORDER BY snapshot_date LIMIT 3").fetchall():
    print('store 1, beans, on hand on %s: %d' % (d, oh))
print('store 1, beans: the 30 daily balances added up give %d' % one("SELECT sum(on_hand) FROM fact_inventory_daily WHERE store_id = 1 AND sku = 'BEA'"))
print('store 1, beans: the balance on the last day is %d' % one("SELECT on_hand FROM fact_inventory_daily WHERE store_id = 1 AND sku = 'BEA' AND snapshot_date = DATE '2026-01-30'"))
print('store 1, beans: the average balance over the 30 days is %d' % one("SELECT round(avg(on_hand)) FROM fact_inventory_daily WHERE store_id = 1 AND sku = 'BEA'"))
print('the three stores on the last day, added up for beans: %d' % one("SELECT sum(on_hand) FROM fact_inventory_daily WHERE sku = 'BEA' AND snapshot_date = DATE '2026-01-30'"))

con.execute(st['order_events'])
print('events of web orders: %d, of %d orders' % (one('SELECT count(*) FROM order_events'), one('SELECT count(DISTINCT order_id) FROM order_events')))
con.execute(st['lifecycle_load_1'])
a = con.execute('SELECT count(*), count(paid_at), count(shipped_at), count(delivered_at) FROM fact_order_lifecycle').fetchone()
print('accumulating snapshot after the load of 2026-02-15: %d rows, %d paid, %d shipped, %d delivered' % a)
before = {r[0]: r for r in con.execute('SELECT * FROM fact_order_lifecycle').fetchall()}
con.execute(st['lifecycle_load_2'])
b = con.execute('SELECT count(*), count(paid_at), count(shipped_at), count(delivered_at) FROM fact_order_lifecycle').fetchone()
print('accumulating snapshot after the load of 2026-03-15: %d rows, %d paid, %d shipped, %d delivered' % b)
after = {r[0]: r for r in con.execute('SELECT * FROM fact_order_lifecycle').fetchall()}
changed = sum(1 for k in before if before[k] != after[k])
print('rows that existed after the first load and were changed in place by the second: %d, new rows: %d' % (changed, len(after) - len(before)))
print('the same order key appears more than once: %d times' % one('SELECT count(*) FROM (SELECT order_id FROM fact_order_lifecycle GROUP BY 1 HAVING count(*) > 1)'))
print('hours from placed to delivered, on average: %d' % one("SELECT round(avg(date_diff('hour', placed_at, delivered_at))) FROM fact_order_lifecycle WHERE delivered_at IS NOT NULL"))

# the same second load as a plain INSERT, on a copy that went through the first load only
con.execute(st['lifecycle_load_1'].replace('fact_order_lifecycle', 'fact_order_lifecycle_insert'))
con.execute(st['lifecycle_load_2_insert'])
dups = one('SELECT count(*) FROM (SELECT order_id FROM fact_order_lifecycle_insert GROUP BY 1 HAVING count(*) > 1)')
print('the second load as a plain INSERT: %d rows, and %d order keys appear twice' % (one('SELECT count(*) FROM fact_order_lifecycle_insert'), dups))

# a record that arrives late
con.execute("CREATE TABLE day_all AS SELECT o.order_id, local_date(o.placed_at, s.tz) AS d, o.order_total_cents AS cents FROM orders o JOIN stores s USING (store_id)")
day = 'DATE \'2026-02-10\''
true_day = one('SELECT sum(cents) FROM day_all WHERE d = ' + day)
first_look = one('SELECT sum(cents) FROM day_all WHERE d = %s AND order_id %% 4 <> 0' % day)
late_rows = one('SELECT count(*) FROM day_all WHERE d = %s AND order_id %% 4 = 0' % day)
print('2026-02-10 as loaded that night: %d. %d orders of that day arrived two days later' % (first_look, late_rows))
con.execute('CREATE TABLE daily_sales AS SELECT d, sum(cents) AS cents FROM day_all WHERE order_id % 4 <> 0 OR d <> ' + day + ' GROUP BY d')
con.execute('DELETE FROM daily_sales WHERE d = ' + day)
con.execute('INSERT INTO daily_sales SELECT d, sum(cents) FROM day_all WHERE d = %s GROUP BY d' % day)
print('2026-02-10 after the day was reloaded from all its orders: %d (difference %d)' % (one('SELECT cents FROM daily_sales WHERE d = ' + day), true_day - first_look))

# the day of an order depends on the time zone
n_all = one('SELECT count(*) FROM orders')
n_diff = one("SELECT count(*) FROM orders o JOIN stores s USING (store_id) WHERE CAST(o.placed_at AS DATE) <> local_date(o.placed_at, s.tz)")
print('orders whose store-local day differs from the UTC day: %d of %d' % (n_diff, n_all))
for tz, n, m in con.execute("SELECT s.tz, count(*), count(*) FILTER (WHERE CAST(o.placed_at AS DATE) <> local_date(o.placed_at, s.tz)) FROM orders o JOIN stores s USING (store_id) GROUP BY 1 ORDER BY 1").fetchall():
    print('orders in %s: %d, on another day than UTC: %d' % (tz, n, m))
a = one("SELECT sum(order_total_cents) FROM orders WHERE CAST(placed_at AS DATE) = DATE '2026-02-01'")
b = one("SELECT sum(o.order_total_cents) FROM orders o JOIN stores s USING (store_id) WHERE local_date(o.placed_at, s.tz) = DATE '2026-02-01'")
print('revenue of 2026-02-01 by the UTC day: %d, by the day in each store: %d' % (a, b))
