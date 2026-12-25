"""The coding rounds of the SQL course as exercises that run in the browser. This file is the content, capture_practice.py runs it.

A round has
  tables   what the query may read
  base     one sentence about the rows on the page. The learner reads it when the answer is wrong there.
  sets     changed versions of the tables. A good query survives all of them, and each one breaks a shortcut that people take.
  ready    queries to choose from, for people who do not want to type. None stands for the solution of the course. The rest is right or wrong, and the
           recorder decides which. It stops when no query is right, when a wrong query passes everywhere, or when a changed table catches nobody.
  order    the order that the question asks for, as (column, 'asc' or 'desc'). NULL comes last.
  ref      the answer in the words of SQLite, when the solution of the course uses something that SQLite does not have.
  dec      how many decimals a column shows.
Rounds that change a table have check (a query that shows the table afterwards) and may run the statements twice.

Two rounds stay on paper: m7-ch-localday needs time zones and m10-ch-skip needs row locks. SQLite has neither. js/config.js names them, with the reason for the reader.
"""
ROUNDS = {}
def R(key, **o):
    ROUNDS[key] = o


def S(key, name, why, *patches, **more):
    p = {}
    for t, op, v in patches:
        p.setdefault(t, []).append((op, v))
    return dict(key=key, name=name, why=why, patch=p, **more)


def add(table, *rows): return (table, 'add', [list(r) for r in rows])
def cut(table, *keys): return (table, 'cut', list(keys))              # rows whose first column is one of these
def edit(table, where, **new): return (table, 'edit', (where, new))   # where: {column: value}


def order(i, customer, store, ts, status, channel, total): return [i, customer, store, ts, status, channel, total]


LATE = '2026-03-09 16:00:00'

# ------------------------------------------------------------------------------------------------------------------ mission 1
R('m1-ch-store', tables=['orders'], order=[('revenue', 'desc')],
  base='Nine of the twelve orders are paid. Order 1005 was cancelled, 1008 was refunded and 1012 is still pending.',
  sets=[S('same', 'Two orders with the same total', 'Order 1013 costs 14.00, like order 1006 of the same store. They are two sales, so store 4 sold 44.50.', add('orders', order(1013, 8, 4, LATE, 'paid', 'web', '14.00'))),
        S('new', 'A new store that sells the most', 'Store 5 sold one order of 90.00. The question asks for the biggest first, so store 5 belongs at the top.', add('orders', order(1013, 8, 5, LATE, 'paid', 'web', '90.00')))],
  ready=[('Keep the paid orders, then group', None),
         ('Group all orders, then keep some groups', "SELECT store_id, count(*) AS orders, sum(total) AS revenue\nFROM orders\nGROUP BY store_id\nHAVING max(status) = 'paid'\nORDER BY revenue DESC;"),
         ('Add every different total once', "SELECT store_id, count(*) AS orders, sum(DISTINCT total) AS revenue\nFROM orders\nWHERE status = 'paid'\nGROUP BY store_id\nORDER BY revenue DESC;"),
         ('Sort by the number of orders first', "SELECT store_id, count(*) AS orders, sum(total) AS revenue\nFROM orders\nWHERE status = 'paid'\nGROUP BY store_id\nORDER BY orders DESC, revenue DESC;")])

# ------------------------------------------------------------------------------------------------------------------ mission 2
R('m2-ch-never', tables=['customers', 'orders'], order=[('customer_id', 'asc')],
  base='Customers 6 and 8 have no order. Order 1009 has no customer, and that must not change the answer.',
  sets=[S('signup', 'A new customer', 'Customer 9 signed up and has not ordered yet. The answer is 6, 8 and 9.', add('customers', [9, 'Ivo Novak', 'ivo@example.com', 'ID', 'silver', '2026-03-09'])),
        S('cancelled', 'A first order that was cancelled', 'Customer 8 placed order 1013 and it was cancelled. An order was placed, so customer 8 leaves the list.', add('orders', order(1013, 8, 1, LATE, 'cancelled', 'web', '6.00')))],
  ready=[('Look for an order with NOT EXISTS', None),
         ('Use NOT IN with the customers of the orders', 'SELECT customer_id, name\nFROM customers\nWHERE customer_id NOT IN (SELECT customer_id FROM orders)\nORDER BY customer_id;'),
         ('Left join, then keep the rows with no order', 'SELECT c.customer_id, c.name\nFROM customers AS c\nLEFT JOIN orders AS o ON o.customer_id = c.customer_id\nWHERE o.order_id IS NULL\nORDER BY c.customer_id;'),
         ('Look for an order that was not cancelled', "SELECT c.customer_id, c.name\nFROM customers AS c\nWHERE NOT EXISTS (\n  SELECT 1 FROM orders AS o\n  WHERE o.customer_id = c.customer_id AND o.status <> 'cancelled'\n)\nORDER BY c.customer_id;"),
         ('Name the two customers', 'SELECT customer_id, name\nFROM customers\nWHERE customer_id IN (6, 8)\nORDER BY customer_id;')])

R('m2-ch-changed', tables=['customers', 'customer_dim'],
  base='Customers 7 and 8 have a tier and no row in the dimension. Customers 3 and 6 have no tier on either side, so nothing differs there.',
  sets=[S('upgrade', 'A customer moves up', 'Customer 2 is gold now, and the dimension still says silver.', edit('customers', {'customer_id': 2}, tier='gold')),
        S('lost', 'A customer loses the tier', 'Customer 5 has no tier any more, and the dimension says gold. NULL against gold is a difference.', edit('customers', {'customer_id': 5}, tier=None))],
  ready=[('Left join, and compare with IS DISTINCT FROM', None),
         ('Left join, and compare with <>', 'SELECT c.customer_id, c.tier AS tier_in_customers, d.tier AS tier_in_dimension\nFROM customers AS c\nLEFT JOIN customer_dim AS d ON d.customer_id = c.customer_id AND d.is_current\nWHERE c.tier <> d.tier;'),
         ('Turn NULL into an empty text, then compare', "SELECT c.customer_id, c.tier AS tier_in_customers, d.tier AS tier_in_dimension\nFROM customers AS c\nLEFT JOIN customer_dim AS d ON d.customer_id = c.customer_id AND d.is_current\nWHERE coalesce(c.tier, '') <> coalesce(d.tier, '');"),
         ('Compare with <>, or keep a missing dimension row', 'SELECT c.customer_id, c.tier AS tier_in_customers, d.tier AS tier_in_dimension\nFROM customers AS c\nLEFT JOIN customer_dim AS d ON d.customer_id = c.customer_id AND d.is_current\nWHERE c.tier <> d.tier OR (d.tier IS NULL AND c.tier IS NOT NULL);'),
         ('Keep the customers that have no tier in the dimension', 'SELECT c.customer_id, c.tier AS tier_in_customers, d.tier AS tier_in_dimension\nFROM customers AS c\nLEFT JOIN customer_dim AS d ON d.customer_id = c.customer_id AND d.is_current\nWHERE d.tier IS NULL AND c.tier IS NOT NULL;'),
         ('Join every version of the dimension', 'SELECT c.customer_id, c.tier AS tier_in_customers, d.tier AS tier_in_dimension\nFROM customers AS c\nLEFT JOIN customer_dim AS d ON d.customer_id = c.customer_id\nWHERE c.tier IS DISTINCT FROM d.tier;')])

# ------------------------------------------------------------------------------------------------------------------ mission 3
R('m3-ch-paid', tables=['orders', 'payments'], dec={'paid': 2},
  base='Order 1002 has two payments, 10.00 and 8.50. Order 1008 was paid and refunded, so it adds up to 0. Orders 1005 and 1012 have no payment and must show 0.',
  sets=[S('parts', 'An order paid in three parts', 'Order 1004 was paid with 10.00, 10.00 and 6.00. Two payments can have the same amount, and both count.',
          cut('payments', 5), add('payments', [13, 1004, '2026-03-02 23:51:00', 'card', '10.00', 'ok'], [14, 1004, '2026-03-02 23:52:00', 'wallet', '10.00', 'ok'], [15, 1004, '2026-03-02 23:53:00', 'card', '6.00', 'ok'])),
        S('late', 'A payment that has not arrived', 'Order 1013 is paid, and its payment row arrives tomorrow. Today the order shows 0.', add('orders', order(1013, 8, 3, LATE, 'paid', 'web', '15.00')))],
  ready=[('Left join, group, and turn NULL into 0', None),
         ('Inner join and group', 'SELECT o.order_id, o.total, sum(p.amount) AS paid\nFROM orders AS o\nJOIN payments AS p ON p.order_id = o.order_id\nGROUP BY o.order_id, o.total;'),
         ('Add every different amount once', 'SELECT o.order_id, o.total, coalesce(sum(DISTINCT p.amount), 0) AS paid\nFROM orders AS o\nLEFT JOIN payments AS p ON p.order_id = o.order_id\nGROUP BY o.order_id, o.total;'),
         ('One subquery for each order', 'SELECT o.order_id, o.total,\n       (SELECT coalesce(sum(p.amount), 0)\n        FROM payments AS p\n        WHERE p.order_id = o.order_id) AS paid\nFROM orders AS o;'),
         ('Trust the status, and leave the payments out', "SELECT order_id, total,\n       CASE WHEN status = 'paid' THEN total ELSE 0 END AS paid\nFROM orders;")])

R('m3-ch-country', tables=['orders', 'customers', 'payments'], order=[('revenue', 'desc')],
  base='Order 1002 has two ok payments and counts once: 18.50. Guest order 1009 has no customer, so it has no country.',
  sets=[S('same', 'Two orders with the same total', 'Order 1013 costs 14.00, like order 1006 of the same customer. They are two sales, so AU has 44.50.',
          add('orders', order(1013, 5, 4, LATE, 'paid', 'web', '14.00')), add('payments', [13, 1013, '2026-03-09 16:01:00', 'card', '14.00', 'ok'])),
        S('refund', 'An order whose only payment is a refund', 'Order 1013 has a payment row, and its status is refund. Only ok counts.',
          add('orders', order(1013, 7, 4, LATE, 'paid', 'web', '30.00')), add('payments', [13, 1013, '2026-03-09 16:01:00', 'card', '-30.00', 'refund']))],
  ready=[('Keep an order when an ok payment exists', None),
         ('Join the payments and add the totals', "SELECT c.country, count(*) AS orders, sum(o.total) AS revenue\nFROM orders AS o\nJOIN customers AS c ON c.customer_id = o.customer_id\nJOIN payments AS p ON p.order_id = o.order_id\nWHERE o.status = 'paid' AND p.status = 'ok'\nGROUP BY c.country\nORDER BY revenue DESC;"),
         ('Join the payments and add every different total once', "SELECT c.country, count(DISTINCT o.order_id) AS orders, sum(DISTINCT o.total) AS revenue\nFROM orders AS o\nJOIN customers AS c ON c.customer_id = o.customer_id\nJOIN payments AS p ON p.order_id = o.order_id\nWHERE o.status = 'paid' AND p.status = 'ok'\nGROUP BY c.country\nORDER BY revenue DESC;"),
         ('Make a list of the paid order ids, then join it', "WITH ok_orders AS (\n  SELECT DISTINCT order_id\n  FROM payments\n  WHERE status = 'ok'\n)\nSELECT c.country, count(*) AS orders, sum(o.total) AS revenue\nFROM orders AS o\nJOIN ok_orders AS k ON k.order_id = o.order_id\nJOIN customers AS c ON c.customer_id = o.customer_id\nWHERE o.status = 'paid'\nGROUP BY c.country\nORDER BY revenue DESC;"),
         ('Keep an order when any payment exists', "SELECT c.country, count(*) AS orders, sum(o.total) AS revenue\nFROM orders AS o\nJOIN customers AS c ON c.customer_id = o.customer_id\nWHERE o.status = 'paid'\n  AND EXISTS (SELECT 1 FROM payments AS p WHERE p.order_id = o.order_id)\nGROUP BY c.country\nORDER BY revenue DESC;")])

# ------------------------------------------------------------------------------------------------------------------ mission 4
R('m4-ch-repeat', tables=['orders'], order=[('spent', 'desc')], dec={'spent': 2},
  base='Customer 2 has two orders, and only one of them is paid. Guest order 1009 has no customer.',
  sets=[S('guests', 'A second guest order', 'Orders 1009 and 1013 are both guest orders. GROUP BY puts them in one NULL group with two orders, and that group is not a customer.', add('orders', order(1013, None, 2, LATE, 'paid', 'store', '9.50'))),
        S('same', 'The same coffee again', 'Customer 1 ordered for 7.00 twice. That is four paid orders and 44.00.', add('orders', order(1013, 1, 1, LATE, 'paid', 'app', '7.00')))],
  ready=[('Filter the rows, group, then filter the groups', None),
         ('The same, without the filter on NULL', "SELECT customer_id, count(*) AS paid_orders, sum(total) AS spent\nFROM orders\nWHERE status = 'paid'\nGROUP BY customer_id\nHAVING count(*) >= 2\nORDER BY spent DESC;"),
         ('Count every order, add the paid ones', "SELECT customer_id, count(*) AS paid_orders,\n       sum(CASE WHEN status = 'paid' THEN total ELSE 0 END) AS spent\nFROM orders\nWHERE customer_id IS NOT NULL\nGROUP BY customer_id\nHAVING count(*) >= 2\nORDER BY spent DESC;"),
         ('Add every different total once', "SELECT customer_id, count(*) AS paid_orders, sum(DISTINCT total) AS spent\nFROM orders\nWHERE status = 'paid' AND customer_id IS NOT NULL\nGROUP BY customer_id\nHAVING count(*) >= 2\nORDER BY spent DESC;")])

R('m4-ch-cond', tables=['orders'], dec={'paid': 2, 'cancelled': 2, 'refunded': 2},
  base='Store 3 has one order, and it was cancelled, so its paid column shows 0. Order 1012 is pending and belongs in none of the three columns.',
  sets=[S('pending', 'A store with a pending order only', 'Store 5 has one order and it is pending. The store still gets a row, with 0 in all three columns.', add('orders', order(1013, 8, 5, LATE, 'pending', 'web', '20.00'))),
        S('same', 'Two refunds of the same size', 'Store 4 gave back 12.00 twice. That is 24.00.', add('orders', order(1013, 8, 4, LATE, 'refunded', 'web', '12.00')))],
  ready=[('One CASE for each column, with ELSE 0', None),
         ('One CASE for each column, without ELSE', "SELECT store_id,\n       sum(CASE WHEN status = 'paid'      THEN total END) AS paid,\n       sum(CASE WHEN status = 'cancelled' THEN total END) AS cancelled,\n       sum(CASE WHEN status = 'refunded'  THEN total END) AS refunded\nFROM orders\nGROUP BY store_id;"),
         ('Keep the three statuses first, then CASE', "SELECT store_id,\n       sum(CASE WHEN status = 'paid'      THEN total ELSE 0 END) AS paid,\n       sum(CASE WHEN status = 'cancelled' THEN total ELSE 0 END) AS cancelled,\n       sum(CASE WHEN status = 'refunded'  THEN total ELSE 0 END) AS refunded\nFROM orders\nWHERE status IN ('paid', 'cancelled', 'refunded')\nGROUP BY store_id;"),
         ('A FILTER for each sum, and 0 for NULL', "SELECT store_id,\n       coalesce(sum(total) FILTER (WHERE status = 'paid'), 0)      AS paid,\n       coalesce(sum(total) FILTER (WHERE status = 'cancelled'), 0) AS cancelled,\n       coalesce(sum(total) FILTER (WHERE status = 'refunded'), 0)  AS refunded\nFROM orders\nGROUP BY store_id;"),
         ('Add every different total once', "SELECT store_id,\n       coalesce(sum(DISTINCT CASE WHEN status = 'paid'      THEN total END), 0) AS paid,\n       coalesce(sum(DISTINCT CASE WHEN status = 'cancelled' THEN total END), 0) AS cancelled,\n       coalesce(sum(DISTINCT CASE WHEN status = 'refunded'  THEN total END), 0) AS refunded\nFROM orders\nGROUP BY store_id;")])

DAILY = "SELECT date(order_ts) AS day, count(*) AS orders, sum(total) AS revenue\nFROM orders\nWHERE status = 'paid'\nGROUP BY date(order_ts)\nUNION ALL\nSELECT NULL, count(*), sum(total)\nFROM orders\nWHERE status = 'paid'\nORDER BY day NULLS LAST;"
R('m4-ch-daily', tables=['orders'], order=[('day', 'asc')], ref=DAILY, dates=True,
  says='SQLite has no ROLLUP. Add the total row with UNION ALL.',
  base='Nine orders are paid, on eight different days. The last row has no day and adds up everything: 9 orders and 127.00.',
  sets=[S('night', 'An order one second before midnight', 'Order 1013 came at 23:59:59 on 5 March, so it belongs to 5 March. That day has two orders and 27.00.', add('orders', order(1013, 8, 3, '2026-03-05 23:59:59', 'paid', 'web', '20.00'))),
        S('same', 'Two orders of 7.00 on one day', 'Orders 1007 and 1013 both cost 7.00, and both came on 5 March. The day has two orders and 14.00, and the total is 134.00.', add('orders', order(1013, 8, 3, '2026-03-05 16:00:00', 'paid', 'web', '7.00')))],
  ready=[('One row for each day, then the total with UNION ALL', DAILY),
         ('One row for each day', "SELECT date(order_ts) AS day, count(*) AS orders, sum(total) AS revenue\nFROM orders\nWHERE status = 'paid'\nGROUP BY date(order_ts)\nORDER BY day;"),
         ('The total row forgets the filter', DAILY.replace("FROM orders\nWHERE status = 'paid'\nORDER BY", 'FROM orders\nORDER BY')),
         ('Add every different total once', DAILY.replace('sum(total)', 'sum(DISTINCT total)')),
         ('Type the total row', "SELECT date(order_ts) AS day, count(*) AS orders, sum(total) AS revenue\nFROM orders\nWHERE status = 'paid'\nGROUP BY date(order_ts)\nUNION ALL\nSELECT NULL, 9, 127.00\nORDER BY day NULLS LAST;")])

# ------------------------------------------------------------------------------------------------------------------ mission 5
R('m5-ch-second', tables=['orders'], dec={'second_highest': 2},
  base='The highest paid total is 26.00 and the next one is 19.00.',
  sets=[S('tie', 'Two orders at the top', 'Orders 1004 and 1013 both cost 26.00. The highest total is 26.00, and the second highest total is still 19.00.', add('orders', order(1013, 8, 1, LATE, 'paid', 'web', '26.00'))),
        S('unpaid', 'A big order that was cancelled', 'Order 1013 costs 25.00 and was cancelled. It must not count in either part of the query.', add('orders', order(1013, 8, 1, LATE, 'cancelled', 'web', '25.00')))],
  ready=[('The biggest total below the biggest total', None),
         ('Sort, skip one row, take one', "SELECT total AS second_highest\nFROM orders\nWHERE status = 'paid'\nORDER BY total DESC\nLIMIT 1 OFFSET 1;"),
         ('Sort the different totals, skip one, take one', "SELECT DISTINCT total AS second_highest\nFROM orders\nWHERE status = 'paid'\nORDER BY total DESC\nLIMIT 1 OFFSET 1;"),
         ('Filter only inside the subquery', "SELECT max(total) AS second_highest\nFROM orders\nWHERE total < (SELECT max(total) FROM orders WHERE status = 'paid');")])

R('m5-ch-storeavg', tables=['orders'], order=[('order_id', 'asc')],
  base='The average is 16.40 in store 1, 7.25 in store 2 and 15.25 in store 4. Compare each order with the average of its own store.',
  sets=[S('cancelled', 'A big order that was cancelled', 'Order 1013 costs 100.00 and was cancelled. The average of the paid orders in store 2 is still 7.25.', add('orders', order(1013, 8, 2, LATE, 'cancelled', 'web', '100.00'))),
        S('single', 'A store with one paid order', 'Store 3 has one paid order now, order 1013. It is equal to its own average, and equal is not above.', add('orders', order(1013, 8, 3, LATE, 'paid', 'web', '30.00')))],
  ready=[('Compare with a subquery for the same store', None),
         ('Compare with the average of all paid orders', "SELECT order_id, store_id, total\nFROM orders\nWHERE status = 'paid'\n  AND total > (SELECT avg(total) FROM orders WHERE status = 'paid')\nORDER BY order_id;"),
         ('Make the averages first, then join', "WITH averages AS (\n  SELECT store_id, avg(total) AS average\n  FROM orders\n  WHERE status = 'paid'\n  GROUP BY store_id\n)\nSELECT o.order_id, o.store_id, o.total\nFROM orders AS o\nJOIN averages AS a ON a.store_id = o.store_id\nWHERE o.status = 'paid' AND o.total > a.average\nORDER BY o.order_id;"),
         ('The average of the store, over every status', "SELECT o.order_id, o.store_id, o.total\nFROM orders AS o\nWHERE o.status = 'paid'\n  AND o.total > (SELECT avg(i.total) FROM orders AS i WHERE i.store_id = o.store_id)\nORDER BY o.order_id;"),
         ('Keep an order that equals the average too', "SELECT o.order_id, o.store_id, o.total\nFROM orders AS o\nWHERE o.status = 'paid'\n  AND o.total >= (SELECT avg(i.total) FROM orders AS i WHERE i.status = 'paid' AND i.store_id = o.store_id)\nORDER BY o.order_id;")])

R('m5-ch-subtree', tables=['categories'], order=[('depth', 'asc')],
  base='Coffee and Tea are one level below Drinks. Espresso drinks and Cold coffee are below Coffee, so their depth is 2.',
  sets=[S('deeper', 'One more level', 'Decaf espresso is below Espresso drinks, so its depth is 3. A recursive query follows a new level by itself.', add('categories', [10, 'Decaf espresso', 4])),
        S('moved', 'Tea moves to Retail', 'Tea is below Retail now, so it is no longer below Drinks.', edit('categories', {'category_id': 6}, parent_id=7))],
  ready=[('Start at Drinks and follow the children', None),
         ('Join two levels by hand', "SELECT category_id, name, 0 AS depth\nFROM categories\nWHERE name = 'Drinks'\nUNION ALL\nSELECT c.category_id, c.name, 1\nFROM categories AS c\nJOIN categories AS p ON c.parent_id = p.category_id\nWHERE p.name = 'Drinks'\nUNION ALL\nSELECT g.category_id, g.name, 2\nFROM categories AS g\nJOIN categories AS c ON g.parent_id = c.category_id\nJOIN categories AS p ON c.parent_id = p.category_id\nWHERE p.name = 'Drinks'\nORDER BY depth;"),
         ('Start at Drinks and follow the parents', "WITH RECURSIVE sub AS (\n  SELECT category_id, name, parent_id, 0 AS depth\n  FROM categories\n  WHERE name = 'Drinks'\n  UNION ALL\n  SELECT c.category_id, c.name, c.parent_id, s.depth + 1\n  FROM categories AS c\n  JOIN sub AS s ON c.category_id = s.parent_id\n)\nSELECT category_id, name, depth\nFROM sub\nORDER BY depth;"),
         ('Type the ids', 'SELECT category_id, name,\n       CASE WHEN category_id = 2 THEN 0 WHEN category_id IN (3, 6) THEN 1 ELSE 2 END AS depth\nFROM categories\nWHERE category_id IN (2, 3, 4, 5, 6)\nORDER BY depth;')])

# ------------------------------------------------------------------------------------------------------------------ mission 6
SHARE = 'round(100.0 * total / sum(total) OVER (PARTITION BY store_id), 1) AS store_share'
R('m6-ch-share', tables=['orders'], order=[('order_id', 'asc')], dec={'store_share': 1},
  base='Store 1 has 82.00 of paid revenue. Order 1004 is 26.00 of that, which is 31.7 percent.',
  sets=[S('alone', 'The only paid order of a store', 'Order 1013 is the only paid order of store 3. The cancelled order does not count, so the share is 100 percent.', add('orders', order(1013, 8, 3, LATE, 'paid', 'web', '12.00'))),
        S('same', 'Two orders with the same total', 'Store 4 has 44.50 of paid revenue now. Orders 1006 and 1013 are 14.00 each, and both have 31.5 percent.', add('orders', order(1013, 8, 4, LATE, 'paid', 'web', '14.00')))],
  ready=[('Filter, then divide by the sum of the store', None),
         ('Divide by the sum of all stores', "SELECT order_id, store_id, total,\n       round(100.0 * total / sum(total) OVER (), 1) AS store_share\nFROM orders\nWHERE status = 'paid'\nORDER BY order_id;"),
         ('Divide first, then keep the paid orders', "SELECT order_id, store_id, total, store_share\nFROM (\n  SELECT order_id, store_id, status, total,\n         " + SHARE + "\n  FROM orders\n) AS s\nWHERE status = 'paid'\nORDER BY order_id;"),
         ('Make the sums first, then join', "WITH sums AS (\n  SELECT store_id, sum(total) AS revenue\n  FROM orders\n  WHERE status = 'paid'\n  GROUP BY store_id\n)\nSELECT o.order_id, o.store_id, o.total,\n       round(100.0 * o.total / s.revenue, 1) AS store_share\nFROM orders AS o\nJOIN sums AS s ON s.store_id = o.store_id\nWHERE o.status = 'paid'\nORDER BY o.order_id;"),
         ('Type the sums of the three stores', "SELECT order_id, store_id, total,\n       round(100.0 * total / CASE store_id WHEN 1 THEN 82.00 WHEN 2 THEN 14.50 ELSE 30.50 END, 1) AS store_share\nFROM orders\nWHERE status = 'paid'\nORDER BY order_id;")])

DROP = "WITH d AS (\n  SELECT store_id, day, revenue,\n         LAG(revenue) OVER (PARTITION BY store_id ORDER BY day) AS prev_revenue\n  FROM daily_revenue\n)\nSELECT store_id, day, revenue, prev_revenue\nFROM d\nWHERE revenue < prev_revenue\nORDER BY store_id, day;"
R('m6-ch-drop', tables=['daily_revenue'], order=[('store_id', 'asc'), ('day', 'asc')],
  base='Store 1 fell on 3 and 5 March, and store 2 fell on 4 March. The first day of a store has nothing before it.',
  sets=[S('equal', 'Two days that are the same', 'Store 2 sold 20.00 on 4 March and 20.00 on 5 March. Equal is not lower.', edit('daily_revenue', {'day': '2026-03-05', 'store_id': 2}, revenue='20')),
        S('new', 'A new store', 'Store 3 opened with 30.00 and sold 10.00 on its second day. Compare it with its own first day, and with no other store.', add('daily_revenue', ['2026-03-01', 3, '30'], ['2026-03-02', 3, '10']))],
  ready=[('LAG for each store', None),
         ('LAG over the whole table', DROP.replace('PARTITION BY store_id ORDER BY day', 'ORDER BY day, store_id')),
         ('LAG for each store, equal days included', DROP.replace('revenue < prev', 'revenue <= prev')),
         ('Compare with the average of the store', 'WITH d AS (\n  SELECT store_id, day, revenue,\n         avg(revenue) OVER (PARTITION BY store_id) AS prev_revenue\n  FROM daily_revenue\n)\nSELECT store_id, day, revenue, prev_revenue\nFROM d\nWHERE revenue < prev_revenue\nORDER BY store_id, day;'),
         ('LAG for the two stores we know', DROP.replace('FROM daily_revenue\n', 'FROM daily_revenue\n  WHERE store_id IN (1, 2)\n'))])

R('m6-ch-third', tables=['daily_revenue'], order=[('store_id', 'asc')],
  base='The revenues from the top are 60, 55, 50 and 50. Both rows with 50.00 hold the third place.',
  sets=[S('three', 'Three days in third place', 'Store 2 sold 50.00 on 2 March as well. Three rows hold the third place now.', edit('daily_revenue', {'day': '2026-03-02', 'store_id': 2}, revenue='50')),
        S('lower', 'A weaker week', 'The two best days are 45.00 and 40.00 now, and the third highest revenue is 35.00.',
          edit('daily_revenue', {'day': '2026-03-02', 'store_id': 1}, revenue='20'), edit('daily_revenue', {'day': '2026-03-04', 'store_id': 1}, revenue='15'), edit('daily_revenue', {'day': '2026-03-05', 'store_id': 1}, revenue='10'),
          edit('daily_revenue', {'day': '2026-03-05', 'store_id': 2}, revenue='5'))],
  ready=[('Rank by revenue, keep rank 3', None),
         ('Number the rows, keep number 3', 'WITH r AS (\n  SELECT day, store_id, revenue, ROW_NUMBER() OVER (ORDER BY revenue DESC, day, store_id) AS rn\n  FROM daily_revenue\n)\nSELECT day, store_id, revenue\nFROM r\nWHERE rn = 3\nORDER BY store_id;'),
         ('Find the third different revenue, then its rows', 'SELECT day, store_id, revenue\nFROM daily_revenue\nWHERE revenue = (\n  SELECT DISTINCT revenue\n  FROM daily_revenue\n  ORDER BY revenue DESC\n  LIMIT 1 OFFSET 2\n)\nORDER BY store_id;'),
         ('Sort, skip two rows, take two', 'SELECT day, store_id, revenue\nFROM (\n  SELECT day, store_id, revenue\n  FROM daily_revenue\n  ORDER BY revenue DESC, day, store_id\n  LIMIT 2 OFFSET 2\n) AS t\nORDER BY store_id;'),
         ('Keep the rows with 50.00', 'SELECT day, store_id, revenue\nFROM daily_revenue\nWHERE revenue = 50\nORDER BY store_id;')])

# ------------------------------------------------------------------------------------------------------------------ mission 7
DOMAIN = "SELECT coalesce(split_part(email, '@', 2), 'unknown') AS domain, count(*) AS customers\nFROM customers\nGROUP BY coalesce(split_part(email, '@', 2), 'unknown')\nORDER BY customers DESC, domain;"
R('m7-ch-domain', tables=['customers'], order=[('customers', 'desc'), ('domain', 'asc')],
  says='SQLite has no `split_part`. This page adds one that works like the one in PostgreSQL and DuckDB.',
  base='Customers 2 and 6 have no email. They count under unknown.',
  sets=[S('other', 'A second domain', 'Two customers use mail.test. That is as many as unknown, so the name of the domain decides which one comes first.', add('customers', [9, 'Ivo Novak', 'ivo@mail.test', 'ID', None, '2026-03-09'], [10, 'Jo Park', 'jo@mail.test', 'SG', None, '2026-03-09']))],
  ready=[('Take the domain, NULL becomes unknown, group', None),
         ('Take the domain and group', "SELECT split_part(email, '@', 2) AS domain, count(*) AS customers\nFROM customers\nGROUP BY split_part(email, '@', 2)\nORDER BY customers DESC, domain;"),
         ('Leave out the customers without an email', "SELECT split_part(email, '@', 2) AS domain, count(*) AS customers\nFROM customers\nWHERE email IS NOT NULL\nGROUP BY split_part(email, '@', 2)\nORDER BY customers DESC, domain;"),
         ('Sort a tie the other way round', DOMAIN.replace('ORDER BY customers DESC, domain', 'ORDER BY customers DESC, domain DESC')),
         ('Two groups by hand', "SELECT CASE WHEN email IS NULL THEN 'unknown' ELSE 'example.com' END AS domain, count(*) AS customers\nFROM customers\nGROUP BY CASE WHEN email IS NULL THEN 'unknown' ELSE 'example.com' END\nORDER BY customers DESC, domain;")])

FIRST = 'SELECT c.customer_id, c.name,\n       CAST(julianday(date(min(o.order_ts))) - julianday(c.signup_date) AS INTEGER) AS days_to_first_order\nFROM customers AS c\nJOIN orders AS o ON o.customer_id = c.customer_id\nGROUP BY c.customer_id, c.name, c.signup_date\nORDER BY c.customer_id;'
R('m7-ch-firstorder', tables=['customers', 'orders'], order=[('customer_id', 'asc')], ref=FIRST, dates=True,
  base='Customer 1 signed up on 5 January and ordered first on 1 March. That is 55 days. If you see 0 everywhere, SQLite subtracted two texts.',
  sets=[S('evening', 'Signed up and ordered on one day', 'Customer 8 signed up on 1 March and ordered at 23:30 on the same day. That is 0 days.', add('orders', order(1013, 8, 1, '2026-03-01 23:30:00', 'paid', 'web', '6.00'))),
        S('earlier', 'An old order that was loaded late', 'Order 1013 has the highest number, and it is the oldest order of customer 5. The earliest time decides: 1 day.', add('orders', order(1013, 5, 4, '2026-02-11 09:00:00', 'paid', 'web', '6.00')))],
  ready=[('Take the days of both dates, then subtract', FIRST),
         ('Subtract the two columns as they are', 'SELECT c.customer_id, c.name,\n       min(o.order_ts) - c.signup_date AS days_to_first_order\nFROM customers AS c\nJOIN orders AS o ON o.customer_id = c.customer_id\nGROUP BY c.customer_id, c.name, c.signup_date\nORDER BY c.customer_id;'),
         ('Subtract with the time of day, then round', 'SELECT c.customer_id, c.name,\n       CAST(round(julianday(min(o.order_ts)) - julianday(c.signup_date)) AS INTEGER) AS days_to_first_order\nFROM customers AS c\nJOIN orders AS o ON o.customer_id = c.customer_id\nGROUP BY c.customer_id, c.name, c.signup_date\nORDER BY c.customer_id;'),
         ('Keep only the orders after the signup day', FIRST.replace('ON o.customer_id = c.customer_id', 'ON o.customer_id = c.customer_id AND date(o.order_ts) > c.signup_date')),
         ('Use the order with the lowest number', 'SELECT c.customer_id, c.name,\n       CAST(julianday(date(o.order_ts)) - julianday(c.signup_date) AS INTEGER) AS days_to_first_order\nFROM customers AS c\nJOIN orders AS o ON o.customer_id = c.customer_id\nWHERE o.order_id = (SELECT min(i.order_id) FROM orders AS i WHERE i.customer_id = c.customer_id)\nORDER BY c.customer_id;')])

# ------------------------------------------------------------------------------------------------------------------ mission 8
DEDUPE = 'WITH ranked AS (\n  SELECT order_id, status, total, ingested_at,\n         ROW_NUMBER() OVER (PARTITION BY order_id ORDER BY ingested_at DESC) AS rn\n  FROM orders_raw\n)\nSELECT order_id, status, total, ingested_at\nFROM ranked\nWHERE rn = 1\nORDER BY order_id;'
R('m8-ch-dedupe', tables=['orders_raw'], order=[('order_id', 'asc')],
  base='Order 1001 was pending at 02:20 and paid at 02:25, so the later row stays. Order 1002 arrived twice with the same time, and one row is enough.',
  sets=[S('late', 'An old version that arrives last', 'The pending version of order 1003 was written last, and its time is older. The time decides, and the place in the table does not.', add('orders_raw', [1003, '2026-03-02 16:31:00', 'pending', '5.00'])),
        S('refund', 'A third version', 'Order 1001 was refunded on 5 March. That is the latest version now.', add('orders_raw', [1001, '2026-03-05 10:00:00', 'refunded', '11.50']))],
  ready=[('Number the versions, newest first, keep number 1', None),
         ('The biggest value of every column', 'SELECT order_id, max(status) AS status, max(total) AS total, max(ingested_at) AS ingested_at\nFROM orders_raw\nGROUP BY order_id\nORDER BY order_id;'),
         ('RANK in place of ROW_NUMBER', DEDUPE.replace('ROW_NUMBER()', 'RANK()')),
         ('Keep a row when no newer one exists', 'SELECT DISTINCT r.order_id, r.status, r.total, r.ingested_at\nFROM orders_raw AS r\nWHERE NOT EXISTS (\n  SELECT 1 FROM orders_raw AS n\n  WHERE n.order_id = r.order_id AND n.ingested_at > r.ingested_at\n)\nORDER BY r.order_id;'),
         ('Keep the row that was written last', 'SELECT order_id, status, total, ingested_at\nFROM orders_raw\nWHERE rowid IN (SELECT max(rowid) FROM orders_raw GROUP BY order_id)\nORDER BY order_id;'),
         ('Leave out the pending versions', "SELECT DISTINCT order_id, status, total, max(ingested_at) AS ingested_at\nFROM orders_raw\nWHERE status <> 'pending'\nGROUP BY order_id, status, total\nORDER BY order_id;")])

TOP2 = "WITH ranked AS (\n  SELECT store_id, order_id, total,\n         ROW_NUMBER() OVER (PARTITION BY store_id ORDER BY total DESC, order_id) AS rn\n  FROM orders\n  WHERE status = 'paid'\n)\nSELECT store_id, rn, order_id, total\nFROM ranked\nWHERE rn <= 2\nORDER BY store_id, rn;"
R('m8-ch-top2', tables=['orders'], order=[('store_id', 'asc'), ('rn', 'asc')],
  base='Stores 1, 2 and 4 have two rows each. Store 3 has no paid order, so it has no row.',
  sets=[S('tie', 'A tie for second place', 'Orders 1010 and 1013 both cost 19.00. The question breaks a tie by order id, so 1010 is second and 1013 is out.', add('orders', order(1013, 8, 1, LATE, 'paid', 'web', '19.00'))),
        S('single', 'A store with one paid order', 'Store 3 has one paid order now, order 1013. One row is all it can have.', add('orders', order(1013, 8, 3, LATE, 'paid', 'web', '12.00')))],
  ready=[('Number the paid orders of each store', None),
         ('RANK by the total only', TOP2.replace('ROW_NUMBER()', 'RANK()').replace('ORDER BY total DESC, order_id', 'ORDER BY total DESC')),
         ('Number all orders, then keep the paid ones', "WITH ranked AS (\n  SELECT store_id, order_id, total, status,\n         ROW_NUMBER() OVER (PARTITION BY store_id ORDER BY total DESC, order_id) AS rn\n  FROM orders\n)\nSELECT store_id, rn, order_id, total\nFROM ranked\nWHERE rn <= 2 AND status = 'paid'\nORDER BY store_id, rn;"),
         ('Keep only stores that have two', "WITH ranked AS (\n  SELECT store_id, order_id, total,\n         ROW_NUMBER() OVER (PARTITION BY store_id ORDER BY total DESC, order_id) AS rn,\n         count(*) OVER (PARTITION BY store_id) AS n\n  FROM orders\n  WHERE status = 'paid'\n)\nSELECT store_id, rn, order_id, total\nFROM ranked\nWHERE rn <= 2 AND n >= 2\nORDER BY store_id, rn;")])

R('m8-ch-pivot', tables=['orders'], order=[('store_id', 'asc')], dec={'web': 2, 'app': 2, 'in_store': 2},
  base='Store 2 sold nothing on the web, and that is 0. Store 3 has no paid order, so it has no row.',
  sets=[S('kiosk', 'A channel that nobody planned for', 'Order 1013 came from a kiosk. The question has no column for it, so no column changes.', add('orders', order(1013, 8, 1, LATE, 'paid', 'kiosk', '30.00'))),
        S('same', 'Two web orders with the same total', 'Store 4 sold 14.00 on the web twice. That is 28.00.', add('orders', order(1013, 8, 4, LATE, 'paid', 'web', '14.00')))],
  ready=[('One CASE for each channel, with ELSE 0', None),
         ('One CASE for each channel, without ELSE', "SELECT store_id,\n       sum(CASE WHEN channel = 'web' THEN total END) AS web,\n       sum(CASE WHEN channel = 'app' THEN total END) AS app,\n       sum(CASE WHEN channel = 'store' THEN total END) AS in_store\nFROM orders\nWHERE status = 'paid'\nGROUP BY store_id\nORDER BY store_id;"),
         ('Everything else is the store', "SELECT store_id,\n       sum(CASE WHEN channel = 'web' THEN total ELSE 0 END) AS web,\n       sum(CASE WHEN channel = 'app' THEN total ELSE 0 END) AS app,\n       sum(CASE WHEN channel NOT IN ('web', 'app') THEN total ELSE 0 END) AS in_store\nFROM orders\nWHERE status = 'paid'\nGROUP BY store_id\nORDER BY store_id;"),
         ('Every different total once', "SELECT store_id,\n       coalesce(sum(DISTINCT CASE WHEN channel = 'web' THEN total END), 0) AS web,\n       coalesce(sum(DISTINCT CASE WHEN channel = 'app' THEN total END), 0) AS app,\n       coalesce(sum(DISTINCT CASE WHEN channel = 'store' THEN total END), 0) AS in_store\nFROM orders\nWHERE status = 'paid'\nGROUP BY store_id\nORDER BY store_id;")])

STREAK = 'WITH numbered AS (\n  SELECT customer_id, day,\n         julianday(day) - ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY day) AS grp\n  FROM daily_active\n),\nstreaks AS (\n  SELECT customer_id, count(*) AS days\n  FROM numbered\n  GROUP BY customer_id, grp\n)\nSELECT customer_id, max(days) AS longest_streak\nFROM streaks\nGROUP BY customer_id\nORDER BY customer_id;'
R('m8-ch-streak', tables=['daily_active'], order=[('customer_id', 'asc')], ref=STREAK, dates=True,
  base='Customer 2 was active on 2, 3, 4 and 5 March. That is a run of 4 days. If you see 1 everywhere, SQLite subtracted a number from a text.',
  sets=[S('month', 'A run over the end of a month', 'Customer 3 was active on 27 and 28 February and on 1 and 2 March. February has 28 days in 2026, so that is a run of 4 days.', add('daily_active', [3, '2026-02-27'], [3, '2026-02-28'])),
        S('one', 'A customer with one day', 'Customer 4 was active on one day. The longest run is 1.', add('daily_active', [4, '2026-03-05']))],
  ready=[('Day minus row number gives the run', STREAK),
         ('Count the active days', 'SELECT customer_id, count(*) AS longest_streak\nFROM daily_active\nGROUP BY customer_id\nORDER BY customer_id;'),
         ('The day of the month minus the row number', STREAK.replace('julianday(day)', "CAST(strftime('%d', day) AS INTEGER)")),
         ('Leave out the runs of one day', STREAK.replace('GROUP BY customer_id, grp\n', 'GROUP BY customer_id, grp\n  HAVING count(*) >= 2\n'))])

SESS = "SELECT customer_id, sum(is_new) AS sessions\nFROM (\n  SELECT customer_id,\n         CASE WHEN LAG(event_ts) OVER w IS NULL\n                OR unixepoch(event_ts) - unixepoch(LAG(event_ts) OVER w) > 1800\n              THEN 1 ELSE 0 END AS is_new\n  FROM events\n  WINDOW w AS (PARTITION BY customer_id ORDER BY event_ts, event_id)\n) AS f\nGROUP BY customer_id\nORDER BY customer_id NULLS LAST;"
R('m8-ch-sessions', tables=['events'], order=[('customer_id', 'asc')], ref=SESS, dates=True,
  says='Compare whole seconds here: `unixepoch(b) - unixepoch(a) > 1800`. With `julianday`, a gap of exactly 30 minutes comes out as 30.0000002.',
  base='The visitor without a customer id has two events, exactly 30 minutes apart. A new session needs a gap that is longer than 30 minutes, so that is one session.',
  sets=[S('second', 'One second more', 'Event 24 moved by one second. The gap is 30 minutes and 1 second now, so the visitor has two sessions.', edit('events', {'event_id': 24}, event_ts='2026-03-02 12:30:01')),
        S('midnight', 'A session that goes past midnight', 'Customer 3 came back at 00:10, 20 minutes after the last event. A new day does not start a new session.', add('events', [25, 3, '2026-03-03 00:10:00', 'view', 'home']))],
  ready=[('Compare each event with the one before it', SESS),
         ('30 minutes or more starts a session', SESS.replace('> 1800', '>= 1800')),
         ('One session for each hour with an event', "SELECT customer_id, count(DISTINCT strftime('%Y-%m-%d %H', event_ts)) AS sessions\nFROM events\nGROUP BY customer_id\nORDER BY customer_id NULLS LAST;"),
         ('Start again for each day', SESS.replace('PARTITION BY customer_id ORDER', 'PARTITION BY customer_id, date(event_ts) ORDER')),
         ('Compare whole minutes', SESS.replace('unixepoch(event_ts) - unixepoch(LAG(event_ts) OVER w) > 1800', 'unixepoch(event_ts) / 60 - unixepoch(LAG(event_ts) OVER w) / 60 > 30'))])

# ------------------------------------------------------------------------------------------------------------------ mission 9
UPSERT = 'INSERT INTO store_day\nSELECT store_id, day, revenue FROM incoming WHERE true\nON CONFLICT (store_id, day) DO UPDATE SET revenue = excluded.revenue;'
R('m9-ch-upsert', tables=['store_day', 'incoming'], check='SELECT store_id, day, revenue FROM store_day ORDER BY store_id, day',
  says='Your statements run first. Then this page reads `store_day`, so the last SELECT is up to you.',
  base='Store 1 had 55.00 on 2 March and the feed says 57.50. The row for 5 March stays the same, and the row for 6 March is new.',
  sets=[S('again', 'The load runs twice', 'A retry sent the same load again. The table has to look the same after the second run.', times=2),
        S('lower', 'A correction that goes down', 'The feed corrects 45.00 down to 40.00. The incoming value wins, also when it is smaller.', add('incoming', [2, '2026-03-03', '40.00']))],
  ready=[('Insert, and update when the key exists', UPSERT),
         ('Insert, and keep the old row when the key exists', UPSERT.replace('DO UPDATE SET revenue = excluded.revenue', 'DO NOTHING')),
         ('Delete the keys of the feed, then insert, in one transaction', 'BEGIN;\nDELETE FROM store_day\nWHERE EXISTS (SELECT 1 FROM incoming AS i WHERE i.store_id = store_day.store_id AND i.day = store_day.day);\nINSERT INTO store_day\nSELECT store_id, day, revenue FROM incoming;\nCOMMIT;'),
         ('Insert, and take the bigger value', UPSERT.replace('SET revenue = excluded.revenue', 'SET revenue = CASE WHEN excluded.revenue > store_day.revenue THEN excluded.revenue ELSE store_day.revenue END')),
         ('Write the two changes by hand', "UPDATE store_day SET revenue = revenue + 2.50 WHERE store_id = 1 AND day = '2026-03-02';\nINSERT INTO store_day VALUES (1, '2026-03-06', 44.00);")])

CLOSE = "UPDATE customer_dim\nSET valid_to = '2026-03-09', is_current = false\nWHERE is_current\n  AND EXISTS (\n    SELECT 1 FROM customer_changes AS c\n    WHERE c.customer_id = customer_dim.customer_id AND c.tier <> customer_dim.tier\n  );"
R('m9-ch-close', tables=['customer_dim', 'customer_changes'], check='SELECT customer_key, customer_id, tier, valid_from, valid_to, is_current FROM customer_dim ORDER BY customer_key',
  says='Your statements run first. Then this page reads `customer_dim`, so the last SELECT is up to you. SQLite shows true as 1 and false as 0.',
  base='Only customer 2 has a new tier, so only row 3 closes. Row 1 is an old version of customer 1. It was closed in February and stays as it is.',
  sets=[S('more', 'A second change', 'Customer 5 moves to silver. Row 5 closes too.', add('customer_changes', [5, 'silver', '2026-03-10'])),
        S('back', 'Back to an old tier', 'Customer 1 goes from gold back to silver. An old version says silver too, and only the current row counts. Row 2 closes.', edit('customer_changes', {'customer_id': 1}, tier='silver'))],
  ready=[('Close the current row when the tier is different', CLOSE),
         ('Close every row with a different tier', CLOSE.replace('WHERE is_current\n  AND EXISTS', 'WHERE EXISTS')),
         ('Close the current row of everybody in the feed', CLOSE.replace(' AND c.tier <> customer_dim.tier', '')),
         ('Write the new tier over the old one', "UPDATE customer_dim\nSET tier = (SELECT c.tier FROM customer_changes AS c WHERE c.customer_id = customer_dim.customer_id)\nWHERE is_current\n  AND customer_id IN (SELECT customer_id FROM customer_changes);"),
         ('Close the row of customer 2', "UPDATE customer_dim\nSET valid_to = '2026-03-09', is_current = false\nWHERE customer_id = 2;"),
         ('Close the current row when no version has the new tier', "UPDATE customer_dim\nSET valid_to = '2026-03-09', is_current = false\nWHERE is_current\n  AND customer_id IN (\n    SELECT c.customer_id FROM customer_changes AS c\n    WHERE NOT EXISTS (\n      SELECT 1 FROM customer_dim AS v\n      WHERE v.customer_id = c.customer_id AND v.tier = c.tier\n    )\n  );")])

CHANGED = 'SELECT c.customer_id, d.tier AS old_tier, c.tier AS new_tier\nFROM customer_changes AS c\nLEFT JOIN customer_dim AS d ON d.customer_id = c.customer_id AND d.is_current\nWHERE d.tier IS DISTINCT FROM c.tier\nORDER BY c.customer_id;'
R('m9-ch-changed', tables=['customer_dim', 'customer_changes'], order=[('customer_id', 'asc')],
  base='Customer 2 goes to gold. Customer 9 has no row in the dimension, so the old tier is NULL. Customers 1 and 4 are the same as before.',
  sets=[S('back', 'Back to an old tier', 'Customer 1 goes from gold back to silver. An old version says silver too, and only the current row counts.', edit('customer_changes', {'customer_id': 1}, tier='silver')),
        S('lost', 'A customer loses the tier', 'The feed says that customer 5 has no tier any more. gold against NULL is a difference.', add('customer_changes', [5, None, '2026-03-10']))],
  ready=[('Left join the current rows, IS DISTINCT FROM', None),
         ('Inner join, and compare with <>', CHANGED.replace('LEFT JOIN', 'JOIN').replace('d.tier IS DISTINCT FROM c.tier', 'd.tier <> c.tier')),
         ('Left join, compare with <>, or no row at all', CHANGED.replace('d.tier IS DISTINCT FROM c.tier', 'd.tier <> c.tier OR d.customer_id IS NULL')),
         ('Keep a customer when no version has the new tier', 'SELECT c.customer_id, d.tier AS old_tier, c.tier AS new_tier\nFROM customer_changes AS c\nLEFT JOIN customer_dim AS d ON d.customer_id = c.customer_id AND d.is_current\nWHERE NOT EXISTS (\n  SELECT 1 FROM customer_dim AS v\n  WHERE v.customer_id = c.customer_id AND v.tier IS NOT DISTINCT FROM c.tier\n)\nORDER BY c.customer_id;')])

# ------------------------------------------------------------------------------------------------------------------ mission 10
ACCT = 'SELECT id, owner, balance FROM acct ORDER BY id'
MOVE = 'BEGIN;\nUPDATE acct SET balance = balance - 30 WHERE id = 1;\nUPDATE acct SET balance = balance + 30 WHERE id = 2;\nCOMMIT;'
R('m10-ch-transfer', tables=['acct'], check=ACCT,
  says='Your statements run first. Then this page reads `acct`, so the last SELECT is up to you.',
  base='Ana goes from 100 to 70, and Ben goes from 50 to 80.',
  sets=[S('fails', 'The second change fails', 'Ben may hold 60 at most here, so adding 30 fails. In one transaction, Ana gets the 30 back. Without one, the 30 is gone.', constraint={'acct': "CHECK (owner <> 'Ben' OR balance <= 60)"}),
        S('other', 'Other balances', 'Ana starts with 45 and Ben with 5. After the transfer they have 15 and 35.', edit('acct', {'id': 1}, balance=45), edit('acct', {'id': 2}, balance=5))],
  ready=[('Two updates in one transaction', MOVE),
         ('Two updates, without a transaction', MOVE.replace('BEGIN;\n', '').replace('\nCOMMIT;', '')),
         ('One update for both rows', 'UPDATE acct\nSET balance = balance + CASE id WHEN 1 THEN -30 ELSE 30 END\nWHERE id IN (1, 2);'),
         ('Write the two new balances in one transaction', 'BEGIN;\nUPDATE acct SET balance = 70 WHERE id = 1;\nUPDATE acct SET balance = 80 WHERE id = 2;\nCOMMIT;')])
R('m10-ch-incr', tables=['acct'], check=ACCT,
  says='Your statements run first. Then this page reads `acct`, so the last SELECT is up to you.',
  base='Ana goes from 100 to 110. Ben stays at 50.',
  sets=[S('between', 'Another session was faster', 'Another session added 25 a moment ago. Your change has to start from the value in the table, which is 125 now. The answer is 135.', edit('acct', {'id': 1}, balance=125))],
  ready=[('Add 10 to the value in the table', 'UPDATE acct SET balance = balance + 10 WHERE id = 1;'),
         ('Write 110, the value that the application calculated', 'UPDATE acct SET balance = 110 WHERE id = 1;'),
         ('Add 10 without a WHERE', 'UPDATE acct SET balance = balance + 10;')])

# ------------------------------------------------------------------------------------------------------------------ mission 11
R('m11-ch-range', tables=['orders'], index={'orders': ('orders_by_time', 'order_ts')}, dates=True,
  says='The table has an index on `order_ts`. This page also reads the plan of your query, to see if the index is used.',
  base='One order was placed on 3 March: order 1002, at 09:40.',
  sets=[S('edges', 'Orders at both ends of the day', 'Order 1013 came at 00:00:00 on 3 March and order 1014 at 23:59:59. Order 1015 came at 00:00:00 on 4 March, which is the next day. The answer is 3.',
          add('orders', order(1013, 8, 1, '2026-03-03 00:00:00', 'paid', 'web', '6.00'), order(1014, 8, 1, '2026-03-03 23:59:59', 'paid', 'web', '6.00'), order(1015, 8, 1, '2026-03-04 00:00:00', 'paid', 'web', '6.00')))],
  ready=[('From the start of the day to the start of the next day', None),
         ('Turn the column into a day', "SELECT count(*) AS orders\nFROM orders\nWHERE date(order_ts) = '2026-03-03';"),
         ('BETWEEN the two midnights', "SELECT count(*) AS orders\nFROM orders\nWHERE order_ts BETWEEN '2026-03-03 00:00:00' AND '2026-03-04 00:00:00';"),
         ('BETWEEN midnight and 23:59', "SELECT count(*) AS orders\nFROM orders\nWHERE order_ts BETWEEN '2026-03-03 00:00:00' AND '2026-03-03 23:59:00';")])

R('m11-ch-sargable', tables=['orders'], index={'orders': ('orders_by_total', 'total')}, order=[('order_id', 'asc')],
  says='The table has an index on `total`. This page also reads the plan of your query, to see if the index is used.',
  base='Twice the total has to be more than 30. Orders 1002, 1004, 1010 and 1011 pass.',
  sets=[S('edge', 'Totals close to the limit', 'Order 1013 costs 15.00, and twice that is 30, which is not more than 30. Order 1014 costs 15.50 and passes.', add('orders', order(1013, 8, 1, LATE, 'paid', 'web', '15.00'), order(1014, 8, 1, LATE, 'paid', 'web', '15.50')))],
  ready=[('Move the arithmetic to the other side', None),
         ('The same, with >=', 'SELECT order_id, total\nFROM orders\nWHERE total >= 15\nORDER BY order_id;'),
         ('Add the column to itself', 'SELECT order_id, total\nFROM orders\nWHERE total + total > 30\nORDER BY order_id;'),
         ('Let the database divide the 30', 'SELECT order_id, total\nFROM orders\nWHERE total > 30 / 2.0\nORDER BY order_id;'),
         ('Round it up to 16', 'SELECT order_id, total\nFROM orders\nWHERE total >= 16\nORDER BY order_id;')])

R('m11-ch-keyset', tables=['orders'], order=[('order_id', 'asc')],
  base='The five orders after 1004 are 1005 to 1009.',
  sets=[S('gap', 'Two orders were removed', 'Orders 1006 and 1007 are gone. The page still shows five orders, and the last one is 1011.', cut('orders', 1006, 1007)),
        S('front', 'A new row at the front', 'Order 1000 arrived late and stands before the first page. An OFFSET of 4 would show order 1004 a second time.', add('orders', order(1000, 8, 1, '2026-02-28 20:00:00', 'paid', 'web', '6.00')))],
  ready=[('Start after the last id that was shown', None),
         ('Skip four rows', 'SELECT order_id, status, total\nFROM orders\nORDER BY order_id\nLIMIT 5 OFFSET 4;'),
         ('Take the ids 1005 to 1009', 'SELECT order_id, status, total\nFROM orders\nWHERE order_id BETWEEN 1005 AND 1009\nORDER BY order_id;'),
         ('Start at the last id that was shown', 'SELECT order_id, status, total\nFROM orders\nWHERE order_id >= 1004\nORDER BY order_id\nLIMIT 5;')])

# ------------------------------------------------------------------------------------------------------------------ mission 12
R('m12-ch-revenue', tables=['fact_sales', 'dim_product'], order=[('revenue', 'desc')],
  base='Paid orders have four bags of beans at 14.00. That is 56.00, and it is the biggest category.',
  sets=[S('new', 'A new product', 'Product 7 is new, belongs to hot, and sold 40.00. Hot has 72.00 now and moves to the top.', add('dim_product', [7, 'DCF-01', 'Decaf latte', 'hot']), add('fact_sales', [1013, 1, 20260309, 8, 1, 7, 'paid', 10, '40.00']))],
  ready=[('Join the products, keep paid lines, group', None),
         ('The same, without the filter', 'SELECT p.category, sum(f.line_amount) AS revenue\nFROM fact_sales AS f\nJOIN dim_product AS p ON p.product_key = f.product_key\nGROUP BY p.category\nORDER BY revenue DESC;'),
         ('Type the category of each product', "SELECT CASE WHEN product_key IN (1, 2, 6) THEN 'hot' WHEN product_key = 3 THEN 'cold'\n            WHEN product_key = 4 THEN 'beans' ELSE 'merch' END AS category,\n       sum(line_amount) AS revenue\nFROM fact_sales\nWHERE status = 'paid'\nGROUP BY 1\nORDER BY revenue DESC;"),
         ('Add every different amount once', "SELECT p.category, sum(DISTINCT f.line_amount) AS revenue\nFROM fact_sales AS f\nJOIN dim_product AS p ON p.product_key = f.product_key\nWHERE f.status = 'paid'\nGROUP BY p.category\nORDER BY revenue DESC;")])

R('m12-ch-aov', tables=['fact_sales'], dec={'avg_order_value': 2},
  base='The paid orders add up to 127.00, and there are 9 of them. 127.00 divided by 9 is 14.11.',
  sets=[S('lines', 'An order with three lines', 'Order 1013 has three lines of 5.00. It is one order of 15.00, so the average is 142.00 divided by 10.', add('fact_sales', [1013, 1, 20260309, 8, 3, 3, 'paid', 1, '5.00'], [1013, 2, 20260309, 8, 3, 3, 'paid', 1, '5.00'], [1013, 3, 20260309, 8, 3, 3, 'paid', 1, '5.00'])),
        S('gone', 'An order that lost its first line', 'The customer took line 1 of order 1013 back, and lines 2 and 3 stay. It is still an order, of 10.00.', add('fact_sales', [1013, 2, 20260309, 8, 3, 3, 'paid', 1, '5.00'], [1013, 3, 20260309, 8, 3, 3, 'paid', 1, '5.00']))],
  ready=[('The sum, divided by the number of different orders', None),
         ('The average of the lines', "SELECT round(avg(line_amount), 2) AS avg_order_value\nFROM fact_sales\nWHERE status = 'paid';"),
         ('One total for each order, then the average', "SELECT round(avg(order_total), 2) AS avg_order_value\nFROM (\n  SELECT order_id, sum(line_amount) AS order_total\n  FROM fact_sales\n  WHERE status = 'paid'\n  GROUP BY order_id\n) AS o;"),
         ('The sum, divided by the number of first lines', "SELECT round(sum(line_amount) / sum(CASE WHEN line_no = 1 THEN 1 ELSE 0 END), 2) AS avg_order_value\nFROM fact_sales\nWHERE status = 'paid';"),
         ('Divide by 9', "SELECT round(sum(line_amount) / 9, 2) AS avg_order_value\nFROM fact_sales\nWHERE status = 'paid';")])

R('m12-ch-weekday', tables=['fact_sales', 'dim_date'], order=[('iso_weekday', 'asc')],
  base='Weekday 1 is Monday. Orders 1003, 1004 and 1012 fall on a Monday, so it shows 3. Every status counts.',
  sets=[S('gone', 'An order that lost its first line', 'The customer took line 1 of order 1013 back, and line 2 stays. It still counts for its Thursday.', add('fact_sales', [1013, 2, 20260305, 8, 1, 2, 'paid', 1, '4.50']))],
  ready=[('Count the different orders of each weekday', None),
         ('Count the rows of each weekday', 'SELECT d.iso_weekday, count(*) AS orders\nFROM fact_sales AS f\nJOIN dim_date AS d ON d.date_key = f.date_key\nGROUP BY d.iso_weekday\nORDER BY d.iso_weekday;'),
         ('Count the first lines of each weekday', 'SELECT d.iso_weekday, count(*) AS orders\nFROM fact_sales AS f\nJOIN dim_date AS d ON d.date_key = f.date_key\nWHERE f.line_no = 1\nGROUP BY d.iso_weekday\nORDER BY d.iso_weekday;'),
         ('Count the different customers of each weekday', 'SELECT d.iso_weekday, count(DISTINCT f.customer_key) AS orders\nFROM fact_sales AS f\nJOIN dim_date AS d ON d.date_key = f.date_key\nGROUP BY d.iso_weekday\nORDER BY d.iso_weekday;')])

# ------------------------------------------------------------------------------------------------------------------ mission 13
R('m13-ch-not-null', tables=['customers'],
  base='Customer 2 has no email. Customer 6 has no email and no country, and is still one customer. The answer is 2.',
  sets=[S('country', 'A customer without a country', 'Customer 9 has an email and no country. The answer is 3.', add('customers', [9, 'Ivo Novak', 'ivo@example.com', None, 'silver', '2026-03-09'])),
        S('clean', 'Nothing is missing', 'Every customer has an email and a country. The check returns one row with 0.', edit('customers', {'customer_id': 2}, email='ben@example.com'), edit('customers', {'customer_id': 6}, email='fay@example.com', country='SG'))],
  ready=[('Count the rows where one of the two is NULL', None),
         ('Compare with = NULL', 'SELECT count(*) AS bad_rows\nFROM customers\nWHERE email = NULL OR country = NULL;'),
         ('Add the missing emails and the missing countries', 'SELECT (count(*) - count(email)) + (count(*) - count(country)) AS bad_rows\nFROM customers;'),
         ('Count the missing emails', 'SELECT count(*) AS bad_rows\nFROM customers\nWHERE email IS NULL;'),
         ('Group the bad rows, then count', 'SELECT count(*) AS bad_rows\nFROM customers\nWHERE email IS NULL OR country IS NULL\nGROUP BY email IS NULL;')])

R('m13-ch-accepted', tables=['orders'],
  base='Order 1012 is pending, and pending is not on the list.',
  sets=[S('typo', 'A capital letter', 'Order 1013 says Paid with a capital letter. For the check that is another value, and the report would miss the order.', add('orders', order(1013, 8, 1, LATE, 'Paid', 'web', '6.00'))),
        S('clean', 'Every status is accepted', 'Order 1012 was paid. The check returns no rows, so it passes.', edit('orders', {'order_id': 1012}, status='paid'))],
  ready=[('Keep what is not on the list, then count', None),
         ('Look for pending', "SELECT status, count(*) AS rows_with_status\nFROM orders\nWHERE status = 'pending'\nGROUP BY status;"),
         ('Make every status lower case first', "SELECT status, count(*) AS rows_with_status\nFROM orders\nWHERE lower(status) NOT IN ('paid', 'cancelled', 'refunded')\nGROUP BY status;"),
         ('Count every status', 'SELECT status, count(*) AS rows_with_status\nFROM orders\nGROUP BY status;'),
         ('Filter, then count without GROUP BY', "SELECT max(status) AS status, count(*) AS rows_with_status\nFROM orders\nWHERE status NOT IN ('paid', 'cancelled', 'refunded');")])

R('m13-ch-fk', tables=['orders', 'customers'], order=[('order_id', 'asc')],
  base='Order 1009 has no customer id. The question asks for such orders too.',
  sets=[S('orphan', 'A customer who does not exist', 'Order 1013 names customer 99, and there is no such customer.', add('orders', order(1013, 99, 1, LATE, 'paid', 'web', '6.00'))),
        S('deleted', 'A customer was deleted', 'Customer 5 is gone. Orders 1006 and 1011 point to nobody now.', cut('customers', 5))],
  ready=[('Left join, then keep the rows with no customer', None),
         ('NOT IN with the list of customers', 'SELECT order_id, customer_id\nFROM orders\nWHERE customer_id NOT IN (SELECT customer_id FROM customers)\nORDER BY order_id;'),
         ('Keep the orders without an id', 'SELECT order_id, customer_id\nFROM orders\nWHERE customer_id IS NULL\nORDER BY order_id;'),
         ('Look for the customer with NOT EXISTS', 'SELECT o.order_id, o.customer_id\nFROM orders AS o\nWHERE NOT EXISTS (SELECT 1 FROM customers AS c WHERE c.customer_id = o.customer_id)\nORDER BY o.order_id;')])

R('m13-ch-dups', tables=['orders_raw'], order=[('order_id', 'asc')],
  base='Orders 1001, 1002, 1004 and 1005 have two rows each. Order 1003 has one.',
  sets=[S('three', 'Three copies', 'Order 1003 was loaded three times. It has 3 versions.', add('orders_raw', [1003, '2026-03-02 16:36:00', 'paid', '5.00'], [1003, '2026-03-02 16:37:00', 'paid', '5.00'])),
        S('clean', 'No copies', 'Every order has one row now. The check returns no rows.', edit('orders_raw', {'order_id': 1001, 'status': 'pending'}, order_id=1006), edit('orders_raw', {'order_id': 1004, 'ingested_at': '2026-03-02 23:55:00'}, order_id=1007),
          edit('orders_raw', {'order_id': 1005, 'status': 'pending'}, order_id=1008), cut('orders_raw', 1002))],
  ready=[('Group by the order id, keep groups above 1', None),
         ('Group by the order id and the status', 'SELECT order_id, count(*) AS versions\nFROM orders_raw\nGROUP BY order_id, status\nHAVING count(*) > 1\nORDER BY order_id;'),
         ('Keep groups of exactly 2', 'SELECT order_id, count(*) AS versions\nFROM orders_raw\nGROUP BY order_id\nHAVING count(*) = 2\nORDER BY order_id;'),
         ('Every order id with its count', 'SELECT order_id, count(*) AS versions\nFROM orders_raw\nGROUP BY order_id\nORDER BY order_id;'),
         ('The four biggest groups', 'SELECT order_id, versions\nFROM (\n  SELECT order_id, count(*) AS versions\n  FROM orders_raw\n  GROUP BY order_id\n  ORDER BY count(*) DESC, order_id\n  LIMIT 4\n) AS g\nORDER BY order_id;')])

# ------------------------------------------------------------------------------------------------------------------ mission 14
R('m14-ch-tier', tables=['orders', 'customers'], order=[('revenue', 'desc'), ('tier', 'asc')],
  base='Customer 3 has no tier, and guest order 1009 has no customer. Both go under none.',
  sets=[S('tie', 'Two tiers with the same revenue', 'none and silver both have 54.50 now. The question then sorts by the tier, so none comes before silver.', add('orders', order(1013, 4, 3, LATE, 'paid', 'web', '49.50'))),
        S('orphan', 'A customer who does not exist', 'Order 1013 names customer 99, and there is no such customer. The order still counts, under none.', add('orders', order(1013, 99, 1, LATE, 'paid', 'web', '20.00')))],
  ready=[('Left join, NULL becomes none, group', None),
         ('Inner join the customers', "SELECT coalesce(c.tier, 'none') AS tier, count(DISTINCT o.order_id) AS orders, sum(o.total) AS revenue\nFROM orders AS o\nJOIN customers AS c ON c.customer_id = o.customer_id\nWHERE o.status = 'paid'\nGROUP BY coalesce(c.tier, 'none')\nORDER BY revenue DESC, tier;"),
         ('Left join and group, NULL stays NULL', "SELECT c.tier, count(DISTINCT o.order_id) AS orders, sum(o.total) AS revenue\nFROM orders AS o\nLEFT JOIN customers AS c ON c.customer_id = o.customer_id\nWHERE o.status = 'paid'\nGROUP BY c.tier\nORDER BY revenue DESC, tier;"),
         ('Inner join, and add the guest orders with UNION ALL', "SELECT tier, count(DISTINCT order_id) AS orders, sum(total) AS revenue\nFROM (\n  SELECT coalesce(c.tier, 'none') AS tier, o.order_id, o.total\n  FROM orders AS o\n  JOIN customers AS c ON c.customer_id = o.customer_id\n  WHERE o.status = 'paid'\n  UNION ALL\n  SELECT 'none', order_id, total\n  FROM orders\n  WHERE status = 'paid' AND customer_id IS NULL\n) AS t\nGROUP BY tier\nORDER BY revenue DESC, tier;"),
         ('Sort a tie the other way round', "SELECT coalesce(c.tier, 'none') AS tier, count(DISTINCT o.order_id) AS orders, sum(o.total) AS revenue\nFROM orders AS o\nLEFT JOIN customers AS c ON c.customer_id = o.customer_id\nWHERE o.status = 'paid'\nGROUP BY coalesce(c.tier, 'none')\nORDER BY revenue DESC, tier DESC;")])

BEST = 'WITH r AS (\n  SELECT store_id, day, revenue,\n         RANK() OVER (PARTITION BY store_id ORDER BY revenue DESC) AS rnk,\n         100.0 * revenue / sum(revenue) OVER (PARTITION BY store_id) AS share\n  FROM daily_revenue\n)\nSELECT store_id, day, revenue, round(share, 1) AS share_percent\nFROM r\nWHERE rnk = 1\nORDER BY store_id;'
R('m14-ch-bestday', tables=['daily_revenue'], order=[('store_id', 'asc')], dec={'share_percent': 1},
  base='Store 1 sold 240.00 in five days and 60.00 on its best day. That is 25 percent.',
  sets=[S('new', 'A store with one day', 'Store 3 opened and has one day. That day is its best day and all of its revenue: 100 percent.', add('daily_revenue', ['2026-03-05', 3, '30'])),
        S('record', 'A new best day', 'Store 2 sold 80.00 on 6 March. The store has 250.00 now, so the share is 32 percent.', add('daily_revenue', ['2026-03-06', 2, '80']))],
  ready=[('Rank the days of each store, and divide by its sum', None),
         ('Divide by the sum of all stores', BEST.replace('sum(revenue) OVER (PARTITION BY store_id)', 'sum(revenue) OVER ()')),
         ('The latest day of each store', 'SELECT store_id, max(day) AS day, max(revenue) AS revenue,\n       round(100.0 * max(revenue) / sum(revenue), 1) AS share_percent\nFROM daily_revenue\nGROUP BY store_id\nORDER BY store_id;'),
         ('Compare each day with the other days of its store', 'SELECT a.store_id, a.day, a.revenue,\n       round(100.0 * a.revenue / (a.revenue + sum(b.revenue)), 1) AS share_percent\nFROM daily_revenue AS a\nJOIN daily_revenue AS b ON b.store_id = a.store_id AND b.day <> a.day\nGROUP BY a.store_id, a.day, a.revenue\nHAVING a.revenue > max(b.revenue)\nORDER BY a.store_id;'),
         ('Rank the five days of this page', BEST.replace('FROM daily_revenue\n', "FROM daily_revenue\n  WHERE day BETWEEN '2026-03-01' AND '2026-03-05'\n"))])

SPAN = 'SELECT customer_id,\n       count(*) AS orders,\n       CAST(julianday(date(max(order_ts))) - julianday(date(min(order_ts))) AS INTEGER) AS days_between\nFROM orders\nWHERE customer_id IS NOT NULL\nGROUP BY customer_id\nHAVING count(*) >= 2\nORDER BY customer_id;'
R('m14-ch-span', tables=['orders'], order=[('customer_id', 'asc')], ref=SPAN, dates=True,
  base='Customer 1 ordered on 1, 3 and 5 March. The first and the last order are 4 days apart. If you see 0 everywhere, SQLite subtracted two texts.',
  sets=[S('month', 'Two orders in two months', 'Customer 8 ordered on 27 February and on 2 March. February has 28 days in 2026, so the dates are 3 days apart.', add('orders', order(1013, 8, 1, '2026-02-27 10:00:00', 'paid', 'web', '6.00'), order(1014, 8, 1, '2026-03-02 09:00:00', 'paid', 'web', '6.00'))),
        S('guests', 'A second guest order', 'Orders 1009 and 1013 have no customer. They are two orders of nobody, so they are not in the answer.', add('orders', order(1013, None, 2, LATE, 'paid', 'store', '9.50')))],
  ready=[('Subtract the days of the first and the last order', SPAN),
         ('Subtract with the time of day', SPAN.replace('julianday(date(max(order_ts))) - julianday(date(min(order_ts)))', 'julianday(max(order_ts)) - julianday(min(order_ts))')),
         ('Subtract the two times as they are', SPAN.replace('CAST(julianday(date(max(order_ts))) - julianday(date(min(order_ts))) AS INTEGER)', 'max(order_ts) - min(order_ts)')),
         ('The same as the first, without the filter on NULL', SPAN.replace('WHERE customer_id IS NOT NULL\n', '')),
         ('Subtract the day numbers of the month', SPAN.replace('CAST(julianday(date(max(order_ts))) - julianday(date(min(order_ts))) AS INTEGER)', "CAST(strftime('%d', max(order_ts)) AS INTEGER) - CAST(strftime('%d', min(order_ts)) AS INTEGER)"))])


# ------------------------------------------------------------------------------------------------------------ what PostgreSQL refuses
# SQLite accepts some queries that PostgreSQL stops with an error. The page warns about two kinds. The recorder asks PostgreSQL, and dev/practice-test.js compares.
STRICT = [
    'SELECT store_id, sum(total) AS revenue FROM orders GROUP BY store_id',
    'SELECT store_id, status, sum(total) AS revenue FROM orders GROUP BY store_id',
    'SELECT o.store_id, o.status, o.channel, count(*) FROM orders AS o GROUP BY o.store_id',
    'SELECT store_id AS s, sum(total) FROM orders GROUP BY s',
    'SELECT store_id, status, count(*) FROM orders GROUP BY 1, 2',
    'SELECT store_id, status, count(*) FROM orders GROUP BY 1',
    'SELECT date(order_ts) AS day, count(*) FROM orders GROUP BY date(order_ts)',
    'SELECT date(order_ts) AS day, count(*) FROM orders GROUP BY day',
    'SELECT c.customer_id, c.name, min(o.order_ts) FROM customers AS c JOIN orders AS o ON o.customer_id = c.customer_id GROUP BY c.customer_id',
    'SELECT c.customer_id, c.name, min(o.order_ts) FROM customers AS c JOIN orders AS o ON o.customer_id = c.customer_id GROUP BY c.customer_id, c.name',
    'SELECT c.name customer, sum(o.total) spent FROM customers c JOIN orders o ON o.customer_id = c.customer_id GROUP BY c.name HAVING sum(o.total) > 20 ORDER BY spent DESC',
    "SELECT store_id, sum(CASE WHEN status = 'paid' THEN total ELSE 0 END) AS paid FROM orders GROUP BY store_id ORDER BY store_id",
    "WITH d AS (SELECT store_id, date(order_ts) AS day, sum(total) AS r FROM orders GROUP BY store_id, date(order_ts)) SELECT store_id, max(r) FROM d GROUP BY store_id",
    "WITH d AS (SELECT store_id, order_ts, sum(total) AS r FROM orders GROUP BY store_id) SELECT store_id, max(r) FROM d GROUP BY store_id",
    "SELECT store_id, count(*) FROM orders WHERE customer_id IN (SELECT customer_id FROM customers WHERE country = 'SG') GROUP BY store_id",
    'SELECT order_id, total FROM orders WHERE status = "paid"',
    'SELECT order_id AS "id", total FROM orders ORDER BY "id"',
    'SELECT "store_id", count(*) FROM orders GROUP BY "store_id"',
    "SELECT order_id, total FROM orders WHERE status = 'paid'",
    'SELECT status, count(*) FROM orders GROUP BY status UNION ALL SELECT channel, count(*) FROM orders GROUP BY channel',
    'SELECT status, count(*) FROM orders GROUP BY status UNION ALL SELECT channel, count(*) FROM orders GROUP BY store_id',
    "SELECT coalesce(c.tier, 'none') AS tier, count(*) FROM orders o LEFT JOIN customers c ON c.customer_id = o.customer_id GROUP BY coalesce(c.tier, 'none')",
    'SELECT customer_id, count(*) FROM orders GROUP BY customer_id HAVING count(*) > 1 ORDER BY count(*) DESC, customer_id LIMIT 3',
]
