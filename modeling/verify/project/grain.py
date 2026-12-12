"""Grain: what one row is, how to check it, and which numbers can be added up."""
import brewlib

con = brewlib.connect()
one = lambda sql: con.execute(sql).fetchone()[0]
LOCAL_DAY = 'local_date(o.placed_at, s.tz)'
LOCAL_MONTH = "strftime(local_date(o.placed_at, s.tz), '%Y-%m')"

# four grains of the same data: how many rows does each one have?
print('orders: %d rows, one row per order' % one('SELECT count(*) FROM orders'))
print('order_lines: %d rows, one row per order line' % one('SELECT count(*) FROM order_lines'))
print('store and day: %d rows, one row per store and day with an order' % one(
    'SELECT count(*) FROM (SELECT o.store_id, ' + LOCAL_DAY + ' FROM orders o JOIN stores s USING (store_id) GROUP BY 1, 2)'))
print('customer and month: %d rows, one row per customer and month with an order' % one(
    'SELECT count(*) FROM (SELECT customer_id, ' + LOCAL_MONTH + ' FROM orders o JOIN stores s USING (store_id) '
    'WHERE customer_id IS NOT NULL GROUP BY 1, 2)'))

# the check of a grain: the key must not repeat
print('check: order_id repeats on orders in %d rows' % one(
    'SELECT count(*) FROM (SELECT order_id FROM orders GROUP BY 1 HAVING count(*) > 1)'))
print('check: order_id repeats on order_lines in %d orders' % one(
    'SELECT count(*) FROM (SELECT order_id FROM order_lines GROUP BY 1 HAVING count(*) > 1)'))
print('check: (order_id, line_no) repeats on order_lines in %d rows' % one(
    'SELECT count(*) FROM (SELECT order_id, line_no FROM order_lines GROUP BY 1, 2 HAVING count(*) > 1)'))

# money adds up at any grain
line_total = one('SELECT sum(qty * unit_price_cents) FROM order_lines')
order_total = one('SELECT sum(order_total_cents) FROM orders')
store_totals = one(
    'SELECT sum(t) FROM (SELECT o.store_id, sum(l.qty * l.unit_price_cents) AS t '
    'FROM orders o JOIN order_lines l USING (order_id) GROUP BY 1)')
print('additive: the sum of line amounts is %d, the sum of order totals is %d, the sum of the 12 store totals is %d'
      % (line_total, order_total, store_totals))

# a rate does not, and a count of distinct things does not
aov_all = one('SELECT round(avg(order_total_cents)) FROM orders')
aov_of_avg = one('SELECT round(avg(a)) FROM (SELECT store_id, avg(order_total_cents) AS a FROM orders GROUP BY 1)')
print('not additive: the average order is worth %d cents, the average of the 12 store averages is %d cents'
      % (aov_all, aov_of_avg))

cust_all = one('SELECT count(DISTINCT customer_id) FROM orders')
cust_sum = one(
    'SELECT sum(c) FROM (SELECT store_id, count(DISTINCT customer_id) AS c FROM orders GROUP BY 1)')
print('not additive: %d customers ordered, but the sum of the customers of each store is %d' % (cust_all, cust_sum))

# the same customer in every month: counting rows of the customer and month grain is not counting customers
months = one('SELECT count(DISTINCT ' + LOCAL_MONTH + ') FROM orders o JOIN stores s USING (store_id)')
every = one(
    'SELECT count(*) FROM (SELECT customer_id FROM orders o JOIN stores s USING (store_id) '
    'WHERE customer_id IS NOT NULL GROUP BY 1 HAVING count(DISTINCT ' + LOCAL_MONTH + ') = ' + str(months) + ')')
pairs = one(
    'SELECT count(*) FROM (SELECT customer_id, ' + LOCAL_MONTH + ' FROM orders o JOIN stores s USING (store_id) '
    'WHERE customer_id IS NOT NULL GROUP BY 1, 2)')
print('months in the data: %d, customers who ordered in every month: %d, so the %d customer and month rows hold %d customers'
      % (months, every, pairs, cust_all))
