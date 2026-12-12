"""Tests of a model are queries that return the bad rows. No rows means the test passes. First on the model as it is built, then on five ways to break it."""
import duckdb

import brewlib

TESTS = brewlib.statements('tests.sql')
NAMES = ['grain', 'null_keys', 'orphan_store', 'orphan_product', 'orphan_customer', 'orphan_date', 'reconcile_rows', 'reconcile_gross', 'net_adds_up', 'one_current', 'overlap', 'gap']


def fresh():
    con = brewlib.connect('star.sql')
    con.execute(brewlib.statements('scd.sql')['dim_customer_2'])
    return con


def run_all(con, label):
    failed = []
    for name in NAMES:
        n = len(con.execute(TESTS[name]).fetchall())
        if n:
            failed.append((name, n))
    if failed:
        print('%s: %d of %d tests fail: %s' % (label, len(failed), len(NAMES), ', '.join('%s (%d bad row%s)' % (f[0], f[1], '' if f[1] == 1 else 's') for f in failed)))
    else:
        print('%s: all %d tests pass, 0 bad rows' % (label, len(NAMES)))
    return dict(failed)


run_all(fresh(), 'the model as built')

con = fresh()
con.execute("INSERT INTO fact_sales SELECT * FROM fact_sales WHERE order_id <= 100")
run_all(con, 'double load of orders 1 to 100')
print('the double load adds %d rows and %d gross cents to the fact' % (con.execute('SELECT count(*) FROM fact_sales').fetchone()[0] - 5000, con.execute('SELECT sum(gross_cents) FROM fact_sales').fetchone()[0] - 6697450))

con = fresh()
con.execute("DELETE FROM dim_product WHERE sku = 'CAR'")
run_all(con, 'the gift card row is deleted from dim_product')
inner = sum(r[1] for r in con.execute(TESTS['revenue_by_category_inner']).fetchall())
left = sum(r[1] for r in con.execute(TESTS['revenue_by_category_left']).fetchall())
print('revenue by category with an inner join: %d, with a left join: %d, the source says 6697450' % (inner, left))

con = fresh()
lost = con.execute("UPDATE fact_sales SET store_key = NULL WHERE order_id % 100 = 0").fetchone()[0]
run_all(con, 'the store key is lost in %d rows' % lost)

con = fresh()
con.execute("INSERT INTO dim_customer_2 VALUES ('dup00005', 5, 'gold', DATE '2026-02-15', DATE '9999-12-31', true)")
run_all(con, 'a second current version is inserted for customer 5')

con = fresh()
con.execute("DELETE FROM fact_sales WHERE order_id > 1900")
run_all(con, 'the load stops at order 1900')

# does the database stop duplicates by itself?
db = duckdb.connect(':memory:')
db.execute('CREATE TABLE with_pk (order_id INTEGER, line_no INTEGER, PRIMARY KEY (order_id, line_no))')
db.execute('INSERT INTO with_pk VALUES (1, 1)')
try:
    db.execute('INSERT INTO with_pk VALUES (1, 1)')
    print('duckdb accepted the duplicate row')
except duckdb.ConstraintException as e:
    print('duckdb with a primary key: ' + str(e).split('\n')[0])
db.execute('CREATE TABLE without_pk (order_id INTEGER, line_no INTEGER)')
db.execute('INSERT INTO without_pk VALUES (1, 1), (1, 1)')
print('duckdb without a primary key: the table holds %d rows, the grain test finds %d repeated keys' % (db.execute('SELECT count(*) FROM without_pk').fetchone()[0],
      db.execute('SELECT count(*) FROM (SELECT order_id, line_no FROM without_pk GROUP BY 1, 2 HAVING count(*) > 1)').fetchone()[0]))
