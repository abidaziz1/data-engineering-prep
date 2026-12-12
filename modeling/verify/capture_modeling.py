#!/usr/bin/env python3
"""Record what real DuckDB does, for the data modeling course.

The programs of modeling/verify/project run as they are, from their own folder, in DuckDB (an in-process database, no server): the grain of a table and what can be added up,
a star schema built from the Brewline source tables, joins that count too much (a fan-out, a chasm, a many-to-many), slowly changing dimensions of type 1, 2 and 3 and the keys of
a type 2 dimension, snapshots and late data and time zones, a Data Vault and one big table next to the star, tests of a model, and the coding round.
Everything is made-up Brewline data built from fixed rules. Nothing is timed.

Not recorded: Snowflake, BigQuery, Redshift, dbt, a lakehouse table format, and the load of a real warehouse. The lessons say which is which.

Usage:   python modeling/verify/capture_modeling.py [--out modeling/js/real.js]      (run with an interpreter that has duckdb)
Needs:   duckdb (pip install duckdb). No server, no Docker, no network after the install.
"""
import argparse
import datetime
import re
import sys

import pathlib

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.dont_write_bytecode = True
import modelib                                   # noqa: E402
from modelib import R, T, PROJECT                # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument('--out', default=str(HERE.parent / 'js' / 'real.js'))
args = ap.parse_args()

for f in sorted(list(PROJECT.glob('*.py')) + list(PROJECT.glob('*.sql'))):
    R['files'][f.name] = f.read_text()

import duckdb                                    # noqa: E402

R['meta'].update({'duckdb': duckdb.__version__, 'python': '%d.%d.%d' % sys.version_info[:3], 'recorded_on': datetime.date.today().isoformat(),
                  'note': 'Recorded by modeling/verify/capture_modeling.py in DuckDB. Snowflake, BigQuery, Redshift, dbt and a real warehouse load were not used.'})
T('tool.versions', 'python --version\nPython %s\n\npython -c "import duckdb; print(duckdb.__version__)"\n%s' % (R['meta']['python'], duckdb.__version__))


def run(name, key):
    rc, out = modelib.program(name)
    assert rc == 0, '%s failed: %s' % (name, out[-800:])
    T(key, 'python ' + name + '\n' + out)
    return out


def one(out, pat, cast=int):
    m = re.search(pat, out, re.M)
    assert m, 'no line matches %r' % pat
    g = m.groups()
    return cast(g[0]) if len(g) == 1 else tuple(cast(x) for x in g)


def num(x):
    return int(x)


# ---- grain ----------------------------------------------------------------------------------------------------------------------------------------------------------------
out = run('grain.py', 'grain.run')
R['counts']['grain'] = {
    'orders': one(out, r'^orders: (\d+) rows'), 'lines': one(out, r'^order_lines: (\d+) rows'), 'store_day': one(out, r'^store and day: (\d+) rows'), 'customer_month': one(out, r'^customer and month: (\d+) rows'),
    'order_repeats': one(out, r'^check: order_id repeats on orders in (\d+) rows'), 'lines_repeat_order': one(out, r'^check: order_id repeats on order_lines in (\d+) orders'),
    'pair_repeats': one(out, r'^check: \(order_id, line_no\) repeats on order_lines in (\d+) rows'),
    'sum_lines': one(out, r'the sum of line amounts is (\d+)'), 'sum_orders': one(out, r'the sum of order totals is (\d+)'), 'sum_stores': one(out, r'the sum of the 12 store totals is (\d+)'),
    'avg_order': one(out, r'the average order is worth (\d+) cents'), 'avg_of_avgs': one(out, r'the average of the 12 store averages is (\d+) cents'),
    'customers': one(out, r'^not additive: (\d+) customers ordered'), 'customers_summed': one(out, r'customers of each store is (\d+)'),
    'months': one(out, r'^months in the data: (\d+),'), 'customers_every_month': one(out, r'customers who ordered in every month: (\d+),')}

# ---- star -----------------------------------------------------------------------------------------------------------------------------------------------------------------
out = run('star.py', 'star.run')
R['counts']['star'] = {
    'dim_date': one(out, r'^dim_date: (\d+) rows'), 'dim_store': one(out, r'^dim_store: (\d+) rows'), 'dim_product': one(out, r'^dim_product: (\d+) rows'), 'dim_customer': one(out, r'^dim_customer: (\d+) rows'),
    'fact_rows': one(out, r'^fact_sales: (\d+) rows'), 'grain_repeats': one(out, r'repeat the grain \(order_id, line_no\): (\d+)'),
    'guest_orders': one(out, r'customer_key 0\): (\d+)'), 'discount_source': one(out, r'discount in the source: (\d+)'), 'discount_fact': one(out, r'after the split across lines: (\d+)'),
    'net_cents': one(out, r'^net revenue in cents: (\d+)'), 'same_answer': 'same answer from the source tables (3 joins) and from the star (2 joins): True' in out}
R['counts']['star']['fact_columns'] = re.search(r'^fact_sales: \d+ rows, columns: (.*)$', out, re.M).group(1).split(', ')
R['tables']['star.sales'] = {'cols': ['region', 'category', 'gross_cents', 'orders'], 'rows': [[m.group(1), m.group(2), int(m.group(3)), int(m.group(4))] for m in re.finditer(r'^star: region (\S+) category (\S+) gross (\d+) orders (\d+)$', out, re.M)]}
R['tables']['star.fact'] = {'cols': ['order_id', 'line_no', 'date_key', 'store_key', 'product_key', 'customer_key', 'quantity', 'gross_cents', 'discount_cents', 'net_cents'],
                            'rows': [[int(x) for x in m.groups()] for m in re.finditer(r'^fact row: order (\d+) line (\d+) date (\d+) store (\d+) product (\d+) customer (\d+) qty (\d+) gross (\d+) discount (\d+) net (\d+)$', out, re.M)]}
assert len(R['tables']['star.sales']['rows']) == 12 and len(R['tables']['star.fact']['rows']) == 7

# ---- fan-out --------------------------------------------------------------------------------------------------------------------------------------------------------------
out = run('fanout.py', 'fanout.run')
promo = {m.group(1): [int(m.group(2))] for m in re.finditer(r'^by promotion, order totals added up: (.+) (\d+)$', out, re.M)}
for m in re.finditer(r'^by promotion, with the weight of the bridge table: (.+) (\d+)$', out, re.M):
    promo[m.group(1)].append(int(m.group(2)))
R['tables']['fanout.promo'] = {'cols': ['promotion', 'order_totals', 'weighted'], 'rows': [[k, v[0], v[1]] for k, v in sorted(promo.items())]}
R['counts']['fanout'] = {
    'tiny_orders': one(out, r'^tiny example: (\d+) orders'), 'tiny_lines': one(out, r'orders and (\d+) lines'), 'tiny_total': one(out, r'order totals add up to (\d+)'),
    'tiny_wrong': {m.group(1): int(m.group(2)) for m in re.finditer(r'^tiny, SUM\(order_total\) after the join: (\S+) (\d+)$', out, re.M)},
    'tiny_right': {m.group(1): int(m.group(2)) for m in re.finditer(r'^tiny, SUM\(line amount\): (\S+) (\d+)$', out, re.M)},
    'join_total': one(out, r'^total of the orders, joined to their lines: (\d+)'), 'true_total': one(out, r'^total of the orders, as it is: (\d+)'), 'too_much': one(out, r'counted every order once for each of its lines: (\d+) too much'),
    'factor': one(out, r'about ([\d.]+) times', float), 'join_rows': one(out, r'^rows of the join: (\d+)'), 'orders': one(out, r'^rows of the join: \d+, orders: (\d+)'),
    'chasm_sales': one(out, r'joined directly: sales (\d+)'), 'chasm_refunds': one(out, r'joined directly: sales \d+, refunds (\d+)'),
    'pre_sales': one(out, r'added up per order before the join: sales (\d+)'), 'pre_refunds': one(out, r'added up per order before the join: sales \d+, refunds (\d+)'), 'true_refunds': one(out, r'^true refunds from the returns table: (\d+)'),
    'promo_sum': one(out, r'the promotions add up to (\d+)'), 'promo_orders_total': one(out, r'but all orders are worth (\d+)'), 'promo_weighted_sum': one(out, r'the weighted promotions add up to (\d+)'),
    'multi_promo': one(out, r'^orders with more than one promotion: (\d+)')}

# ---- slowly changing dimensions ---------------------------------------------------------------------------------------------------------------------------------------------
out = run('scd.py', 'scd.run')


def tier_table(prefix):
    rows = [[m.group(1), int(m.group(2)), int(m.group(3))] for m in re.finditer(r'^' + re.escape(prefix) + r': tier (\S+) gross (\d+) orders (\d+)$', out, re.M)]
    assert rows, prefix
    return {'cols': ['tier', 'gross_cents', 'orders'], 'rows': rows}


R['tables']['scd.type1'] = tier_table('type 1, the tier today')
R['tables']['scd.type2'] = tier_table('type 2, the tier on the day of the order')
R['tables']['scd.asof'] = tier_table('type 2, with an ASOF join')
R['tables']['scd.between'] = tier_table('type 2, valid_to included (BETWEEN)')
R['tables']['scd.nodates'] = tier_table('type 2, no date in the join')
R['tables']['scd.customer10'] = {'cols': ['key', 'tier', 'valid_from', 'valid_to', 'is_current'], 'rows': [[m.group(1), m.group(2), m.group(3), m.group(4), m.group(5) == 'True'] for m in re.finditer(r'^customer 10, type 2 row: key (\S+) tier (\S+) from (\S+) to (\S+) current (\S+)$', out, re.M)]}
R['counts']['scd'] = {
    'log_rows': one(out, r'^rows in the tier log: (\d+)'), 'customers': one(out, r'^rows in the tier log: \d+, customers: (\d+)'), 'type1_rows': one(out, r'^type 1 dimension: (\d+) rows'),
    'type2_rows': one(out, r'^type 2 dimension: (\d+) rows'), 'type2_current': one(out, r'^type 2 dimension: \d+ rows, (\d+) of them current'), 'type3_rows': one(out, r'^type 3 dimension: (\d+) rows'),
    'type3_gold': re.search(r'^customer 10, type 3 row: (.*)$', out, re.M).group(1), 'type3_silver': re.search(r'^customer 50, type 3 row: (.*)$', out, re.M).group(1),
    'gross_total': one(out, r'^gross sales of all orders: (\d+) in'), 'orders_total': one(out, r'^gross sales of all orders: \d+ in (\d+) orders'),
    'type1_total': one(out, r'^type 1, the tier today: all tiers add up to (\d+)'), 'type2_total': one(out, r'^type 2, the tier on the day of the order: all tiers add up to (\d+)'),
    'between_total': one(out, r'valid_to included \(BETWEEN\): all tiers add up to (\d+)'), 'nodates_total': one(out, r'no date in the join: all tiers add up to (\d+)'),
    'asof_same': 'the range join and the ASOF join give the same answer: True' in out,
    'c17_before': one(out, r'^customer 17 had (\d+) row'), 'c17_after': one(out, r'^customer 17 had \d+ rows?, and has (\d+) after'),
    'late_stale': one(out, r'^the late record arrives: (\d+) fact rows'), 'late_fixed': one(out, r'keys of those fact rows are corrected: (\d+) fact rows'),
    'unstable_changed': one(out, r'numbered with row_number\(\): .*, and (\d+) of \d+ existing keys change'), 'unstable_total': one(out, r'numbered with row_number\(\): .*, and \d+ of (\d+) existing keys change'),
    'stable_changed': one(out, r'made from the business key with md5: .*, and (\d+) of \d+ existing keys change')}
R['counts']['scd']['between_orders_bronze'] = [r for r in R['tables']['scd.between']['rows'] if r[0] == 'bronze'][0][2]
R['counts']['scd']['c17'] = [[m.group(1), m.group(2), m.group(3), m.group(4) == 'True'] for m in re.finditer(r'^customer 17 row: tier (\S+) from (\S+) to (\S+) current (\S+)$', out, re.M)]

# ---- snapshots, late data and time zones -----------------------------------------------------------------------------------------------------------------------------------
out = run('snapshots.py', 'snapshots.run')
R['counts']['snapshots'] = {
    'periodic_rows': one(out, r'^periodic snapshot: (\d+) rows'), 'balances': [int(m.group(1)) for m in re.finditer(r'^store 1, beans, on hand on 2026-01-0\d: (\d+)$', out, re.M)],
    'sum_30': one(out, r'30 daily balances added up give (\d+)'), 'last': one(out, r'the balance on the last day is (\d+)'), 'avg': one(out, r'the average balance over the 30 days is (\d+)'),
    'three_stores_last': one(out, r'the three stores on the last day, added up for beans: (\d+)'),
    'events': one(out, r'^events of web orders: (\d+),'), 'web_orders': one(out, r'^events of web orders: \d+, of (\d+) orders'),
    'load1': list(one(out, r'^accumulating snapshot after the load of 2026-02-15: (\d+) rows, (\d+) paid, (\d+) shipped, (\d+) delivered')),
    'load2': list(one(out, r'^accumulating snapshot after the load of 2026-03-15: (\d+) rows, (\d+) paid, (\d+) shipped, (\d+) delivered')),
    'changed_in_place': one(out, r'were changed in place by the second: (\d+),'), 'new_rows': one(out, r'in place by the second: \d+, new rows: (\d+)'), 'dup_keys': one(out, r'appears more than once: (\d+) times'),
    'hours_avg': one(out, r'hours from placed to delivered, on average: (\d+)'),
    'insert_rows': one(out, r'^the second load as a plain INSERT: (\d+) rows'), 'insert_dups': one(out, r'^the second load as a plain INSERT: \d+ rows, and (\d+) order keys appear twice'),
    'day_first': one(out, r'^2026-02-10 as loaded that night: (\d+)\.'), 'day_late_orders': one(out, r'(\d+) orders of that day arrived two days later'),
    'day_after': one(out, r'after the day was reloaded from all its orders: (\d+) \('), 'day_diff': one(out, r'\(difference (\d+)\)'),
    'tz_diff': one(out, r'^orders whose store-local day differs from the UTC day: (\d+) of'), 'tz_total': one(out, r'^orders whose store-local day differs from the UTC day: \d+ of (\d+)'),
    'feb1_utc': one(out, r'by the UTC day: (\d+), by the day in each store'), 'feb1_local': one(out, r'by the day in each store: (\d+)')}
R['tables']['snapshots.tz'] = {'cols': ['time_zone', 'orders', 'on_another_day'], 'rows': [[m.group(1), int(m.group(2)), int(m.group(3))] for m in re.finditer(r'^orders in (\S+): (\d+), on another day than UTC: (\d+)$', out, re.M)]}
assert len(R['tables']['snapshots.tz']['rows']) == 3 and len(R['counts']['snapshots']['balances']) == 3

# ---- Data Vault and one big table ---------------------------------------------------------------------------------------------------------------------------------------
out = run('styles.py', 'styles.run')
R['counts']['styles'] = {
    'hub_customer': one(out, r'^vault table hub_customer: (\d+) rows'), 'hub_order': one(out, r'^vault table hub_order: (\d+) rows'), 'link': one(out, r'^vault table link_order_customer: (\d+) rows'),
    'sat_tier': one(out, r'^vault table sat_customer_tier: (\d+) rows'), 'sat_order': one(out, r'^vault table sat_order: (\d+) rows'),
    'sat_before': one(out, r'^customer 7 gets a new tier: the satellite grows from (\d+) to'), 'sat_after': one(out, r'^customer 7 gets a new tier: the satellite grows from \d+ to (\d+) rows'),
    'sat_untouched': 'the old rows are untouched: True' in out, 'same_answer': 'vault and star give the same answer: True' in out,
    'vault_tables': one(out, r'^the question reads (\d+) tables with'), 'vault_joins': one(out, r'^the question reads \d+ tables with (\d+) joins in the vault'),
    'star_tables': one(out, r'in the vault, and (\d+) tables with'), 'star_joins': one(out, r'in the vault, and \d+ tables with (\d+) join in the star'),
    'obt_rows': one(out, r'^one big table: (\d+) rows'), 'obt_cols': one(out, r'^one big table: \d+ rows, (\d+) columns'), 'fact_cols': one(out, r'\(fact_sales has (\d+) columns\)'),
    'region_text_obt': one(out, r'the text of the region is stored (\d+) times in the big table'), 'region_text_dim': one(out, r'the big table and (\d+) times in dim_store'),
    'rename_dim': one(out, r'renamed Midwest: (\d+) rows change in dim_store'), 'rename_obt': one(out, r'dim_store, (\d+) rows change in the big table'),
    'name_dim': one(out, r'is corrected: (\d+) row changes in dim_customer'), 'name_obt': one(out, r'in dim_customer, (\d+) rows change in the big table')}
R['tables']['styles.vault'] = {'cols': ['tier', 'gross_cents', 'orders'], 'rows': [[m.group(1), int(m.group(2)), int(m.group(3))] for m in re.finditer(r'^vault, tier (\S+): gross (\d+), orders (\d+)$', out, re.M)]}

# ---- tests of a model ------------------------------------------------------------------------------------------------------------------------------------------------------
out = run('tests.py', 'tests.run')
cases = []
for line in out.split('\n'):
    m = re.match(r'^(the model as built|double load of orders 1 to 100|the gift card row is deleted from dim_product|the store key is lost in \d+ rows|a second current version is inserted for customer 5|the load stops at order 1900): (.*)$', line)
    if m:
        cases.append([m.group(1), m.group(2)])
assert len(cases) == 6, cases
R['tables']['tests.cases'] = {'cols': ['case', 'result'], 'rows': cases}
R['counts']['tests'] = {
    'tests': one(out, r'^the model as built: all (\d+) tests pass'), 'double_rows': one(out, r'^the double load adds (\d+) rows'), 'double_cents': one(out, r'^the double load adds \d+ rows and (\d+) gross cents'),
    'inner': one(out, r'revenue by category with an inner join: (\d+)'), 'left': one(out, r'with a left join: (\d+)'), 'source': one(out, r'the source says (\d+)'),
    'pk_message': re.search(r'^duckdb with a primary key: (.*)$', out, re.M).group(1), 'no_pk_rows': one(out, r'without a primary key: the table holds (\d+) rows'), 'no_pk_found': one(out, r'the grain test finds (\d+) repeated keys'),
    'lost_rows': one(out, r'^the store key is lost in (\d+) rows')}

# ---- the coding round ------------------------------------------------------------------------------------------------------------------------------------------------------------
out = run('challenge.py', 'challenge.run')
R['counts']['challenge'] = {
    'build_versions': one(out, r'^build: (\d+) versions'), 'build_current': one(out, r'^build: \d+ versions, (\d+) of them current'), 'customers': one(out, r'current, for (\d+) customers'),
    'batch_rows': one(out, r'^batch: (\d+) rows'), 'apply_from': one(out, r'^apply: the dimension goes from (\d+) to'), 'apply_to': one(out, r'^apply: the dimension goes from \d+ to (\d+) versions'),
    'apply_current': one(out, r'^apply: the dimension goes from \d+ to \d+ versions, (\d+) current'), 'again_versions': one(out, r'^apply the same batch again: (\d+) versions'),
    'again_added': one(out, r'^apply the same batch again: .*, (\d+) rows added'), 'two_current': one(out, r'customer 51 has (\d+) current versions'),
    'rebuild_versions': one(out, r'rebuilding the customer from the log: customer 51 has (\d+) versions'), 'rebuild_current': one(out, r'rebuilding the customer from the log: customer 51 has \d+ versions, (\d+) current')}
R['tables']['challenge.checks'] = {'cols': ['check', 'result'], 'rows': [[m.group(1), m.group(2)] for m in re.finditer(r'^(check after .*?): (.*)$', out, re.M)]}
R['tables']['challenge.controls'] = {'cols': ['broken solution', 'result'], 'rows': [[m.group(1), m.group(2)] for m in re.finditer(r'^control, (.*?): (.*)$', out, re.M)]}
assert len(R['tables']['challenge.controls']['rows']) == 4 and len(R['tables']['challenge.checks']['rows']) == 6

modelib.write_real(args.out)
print('wrote %s: %d files, %d texts, %d tables, %d sets of counts' % (args.out, len(R['files']), len(R['text']), len(R['tables']), len(R['counts'])))
