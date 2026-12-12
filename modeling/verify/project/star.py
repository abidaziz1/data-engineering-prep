"""Build the star schema of Brewline and ask it the same question that the source tables answer."""
import brewlib

con = brewlib.connect()
st = brewlib.statements('star.sql')
for name in ('dim_date', 'dim_store', 'dim_product', 'dim_customer', 'fact_sales'):
    con.execute(st[name])
    n = con.execute('SELECT count(*) FROM ' + name).fetchone()[0]
    cols = [r[0] for r in con.execute('DESCRIBE ' + name).fetchall()]
    print('%s: %d rows, columns: %s' % (name, n, ', '.join(cols)))

print('grain of fact_sales: one row per order line')
dups = con.execute('SELECT count(*) FROM (SELECT order_id, line_no FROM fact_sales GROUP BY 1, 2 HAVING count(*) > 1)').fetchone()[0]
print('rows that repeat the grain (order_id, line_no): %d' % dups)
src_lines = con.execute('SELECT count(*) FROM order_lines').fetchone()[0]
print('rows in fact_sales equal lines in the source: %s' % (con.execute('SELECT count(*) FROM fact_sales').fetchone()[0] == src_lines))
for r in con.execute('SELECT order_id, line_no, date_key, store_key, product_key, customer_key, quantity, gross_cents, discount_cents, net_cents FROM fact_sales WHERE order_id IN (7, 14) ORDER BY order_id, line_no').fetchall():
    print('fact row: order %d line %d date %d store %d product %d customer %d qty %d gross %d discount %d net %d' % r)
guest = con.execute('SELECT count(DISTINCT order_id) FROM fact_sales WHERE customer_key = 0').fetchone()[0]
print('orders of the unknown customer (guest checkout, customer_key 0): %d' % guest)
disc_src = con.execute('SELECT sum(discount_cents) FROM orders').fetchone()[0]
disc_fact = con.execute('SELECT sum(discount_cents) FROM fact_sales').fetchone()[0]
print('discount in the source: %d, discount in the fact after the split across lines: %d' % (disc_src, disc_fact))
print('net revenue in cents: %d' % con.execute('SELECT sum(net_cents) FROM fact_sales').fetchone()[0])

a = con.execute(st['sales_by_region_category']).fetchall()
b = con.execute(st['sales_by_region_category_source']).fetchall()
for r in a:
    print('star: region %s category %s gross %d orders %d' % r)
print('same answer from the source tables (3 joins) and from the star (2 joins): %s' % (a == b))
