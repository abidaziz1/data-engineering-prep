"""Joins that lie: a header amount joined to its lines, two facts joined to one parent, and a many-to-many relationship."""
import brewlib

con = brewlib.connect()
st = brewlib.statements('fanout.sql')
one = lambda name: con.execute(st[name]).fetchone()[0]

con.execute(st['tiny'])
print('tiny example: 3 orders and 6 lines, order totals add up to %d' % con.execute('SELECT sum(order_total_cents) FROM t_orders').fetchone()[0])
for store, cents in con.execute(st['tiny_wrong']).fetchall():
    print('tiny, SUM(order_total) after the join: %s %d' % (store, cents))
for store, cents in con.execute(st['tiny_right']).fetchall():
    print('tiny, SUM(line amount): %s %d' % (store, cents))

wrong, right = one('wrong_total'), one('right_total')
print('total of the orders, joined to their lines: %d' % wrong)
print('total of the orders, as it is: %d' % right)
print('the join counted every order once for each of its lines: %d too much, about %.1f times the true total' % (wrong - right, wrong / right))
print('rows of the join: %d, orders: %d' % (one('wrong_count'), one('right_count')))

w = con.execute(st['chasm_wrong']).fetchone()
r = con.execute(st['chasm_right']).fetchone()
print('two facts on one parent, joined directly: sales %d, refunds %d' % w)
print('each fact added up per order before the join: sales %d, refunds %d' % r)
print('true refunds from the returns table: %d' % con.execute('SELECT sum(refund_cents) FROM returns').fetchone()[0])

pw = con.execute(st['promo_wrong']).fetchall()
con.execute(st['promo_bridge'])
pr = con.execute(st['promo_right']).fetchall()
for name, cents in pw:
    print('by promotion, order totals added up: %s %d' % (name, cents))
print('the promotions add up to %d, but all orders are worth %d' % (sum(c for _, c in pw), con.execute("SELECT sum(order_total_cents) FROM orders WHERE order_id IN (SELECT order_id FROM order_promos)").fetchone()[0]))
for name, cents in pr:
    print('by promotion, with the weight of the bridge table: %s %d' % (name, cents))
print('the weighted promotions add up to %d' % sum(c for _, c in pr))
print('orders with more than one promotion: %d' % con.execute('SELECT count(*) FROM (SELECT order_id FROM order_promos GROUP BY 1 HAVING count(*) > 1)').fetchone()[0])
