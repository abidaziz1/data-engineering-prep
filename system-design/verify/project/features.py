"""Features for a model that suggests a drink: how many items the user looked at in the hour before an order.

The same feature is built three ways. The point in time version counts the item views in the hour before the order, by the time on the phone.
The bucket version counts the item views in the clock hour of the order, the way an hourly table does. The online version counts the item views
that a stream job had received at the moment of the order. The program counts the orders where they differ. Nothing is timed.
"""
import tempfile

import duckdb

import events as ev

con = duckdb.connect()
con.execute("SET threads = 1")
ev.load(con, tempfile.mkdtemp(prefix='sd_features_'))
print('events: %d rows' % con.execute("SELECT count(*) FROM events").fetchone()[0])

con.execute("CREATE TEMP TABLE orders AS SELECT event_id AS order_id, user_id, ts AS order_ts FROM events WHERE event_type = 'order_placed'")
con.execute("CREATE TEMP TABLE views AS SELECT user_id, ts, received_at FROM events WHERE event_type = 'item_view'")
# one row per order, with the feature built three ways. The join keeps the views within an hour on either side of the order.
con.execute("""CREATE TEMP TABLE feat AS
    SELECT o.order_id,
           count(v.ts) FILTER (WHERE v.ts >= o.order_ts - INTERVAL 1 HOUR AND v.ts < o.order_ts) AS point_in_time,
           count(v.ts) FILTER (WHERE v.ts >= o.order_ts - INTERVAL 1 HOUR AND v.ts < o.order_ts AND v.received_at <= o.order_ts) AS online,
           count(v.ts) FILTER (WHERE date_trunc('hour', v.ts) = date_trunc('hour', o.order_ts)) AS bucket,
           count(v.ts) FILTER (WHERE date_trunc('hour', v.ts) = date_trunc('hour', o.order_ts) AND v.ts >= o.order_ts) AS after_the_order
    FROM orders o LEFT JOIN views v ON v.user_id = o.user_id AND v.ts >= o.order_ts - INTERVAL 1 HOUR AND v.ts < o.order_ts + INTERVAL 1 HOUR
    GROUP BY o.order_id""")

orders, users = con.execute("SELECT count(*), count(DISTINCT user_id) FROM orders").fetchone()
print('sample: %d orders by %d users' % (orders, users))
for label, col in (('point in time', 'point_in_time'), ('bucket', 'bucket'), ('online', 'online')):
    print('mean: %s | %.3f' % (label, con.execute("SELECT avg(%s) FROM feat" % col).fetchone()[0]))
for label, cond in (('at least one item view in the hour before', 'point_in_time > 0'),
                    ('the bucket holds an item view from after the order', 'after_the_order > 0'),
                    ('the bucket count differs from the point in time count', 'bucket <> point_in_time'),
                    ('the online count differs from the point in time count', 'online <> point_in_time')):
    k = con.execute("SELECT count(*) FROM feat WHERE %s" % cond).fetchone()[0]
    print('orders: %s | %d | %.2f' % (label, k, 100 * k / orders))
print('done')
