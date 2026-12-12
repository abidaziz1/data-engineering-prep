"""Three ways to model the same Brewline data: a star schema, a Data Vault, and one big table. The same business question goes to each, and a change goes to each."""
import re

import brewlib

con = brewlib.connect('star.sql')
sc = brewlib.statements('scd.sql')
st = brewlib.statements('styles.sql')
one = lambda sql: con.execute(sql).fetchone()[0]
joins = lambda sql: len(re.findall(r'\bJOIN\b', sql))
tables = lambda sql: len(set(re.findall(r'(?:FROM|JOIN)\s+(\w+)', sql)))

con.execute(sc['dim_customer_2'])
con.execute(sc['order_days'])
for name in ('hub_customer', 'hub_order', 'link_order_customer', 'sat_customer_tier', 'sat_order'):
    con.execute(st[name])
    print('vault table %s: %d rows' % (name, one('SELECT count(*) FROM ' + name)))
before = con.execute('SELECT * FROM sat_customer_tier ORDER BY customer_hk, effective_from').fetchall()
con.execute("INSERT INTO sat_customer_tier VALUES (md5('7'), DATE '2026-04-02', TIMESTAMP '2026-04-02 00:00:00', 'silver', md5('silver'), 'crm')")
after = con.execute('SELECT * FROM sat_customer_tier ORDER BY customer_hk, effective_from').fetchall()
untouched = all(r in after for r in before)
print('customer 7 gets a new tier: the satellite grows from %d to %d rows and the old rows are untouched: %s' % (len(before), len(after), untouched))
con.execute("DELETE FROM sat_customer_tier WHERE effective_from = DATE '2026-04-02'")

v = con.execute(st['vault_by_tier']).fetchall()
s = con.execute(st['star_by_tier']).fetchall()
for tier, gross, n in v:
    print('vault, tier %s: gross %d, orders %d' % (tier, gross, n))
print('vault and star give the same answer: %s' % (v == s))
print('the question reads %d tables with %d joins in the vault, and %d tables with %d join in the star' % (tables(st['vault_by_tier']), joins(st['vault_by_tier']), tables(st['star_by_tier']), joins(st['star_by_tier'])))

con.execute(st['obt_sales'])
cols_fact = len(con.execute('SELECT * FROM fact_sales LIMIT 0').description)
cols_obt = len(con.execute('SELECT * FROM obt_sales LIMIT 0').description)
print('one big table: %d rows, %d columns (fact_sales has %d columns)' % (one('SELECT count(*) FROM obt_sales'), cols_obt, cols_fact))
print('the text of the region is stored %d times in the big table and %d times in dim_store' % (one('SELECT count(region) FROM obt_sales'), one('SELECT count(region) FROM dim_store')))
print('sales by region from the big table: %d joins; from the star: %d joins' % (0, joins("SELECT 1 FROM fact_sales f JOIN dim_store s USING (store_key)")))

n_dim = con.execute("UPDATE dim_store SET region = 'Midwest' WHERE region = 'Central'").fetchone()[0]
n_obt = con.execute("UPDATE obt_sales SET region = 'Midwest' WHERE region = 'Central'").fetchone()[0]
print('the Central region is renamed Midwest: %d rows change in dim_store, %d rows change in the big table' % (n_dim, n_obt))
a = con.execute("UPDATE dim_customer SET name = 'Customer Seven' WHERE customer_id = 7").fetchone()[0]
b = con.execute("UPDATE obt_sales SET customer = 'Customer Seven' WHERE customer_id = 7").fetchone()[0]
print('the name of customer 7 is corrected: %d row changes in dim_customer, %d rows change in the big table' % (a, b))
