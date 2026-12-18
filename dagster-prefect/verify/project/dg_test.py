"""Testing assets: call the function, run the graph, swap the resource."""
import os

import dgenv
import core
import dg_assets
import shop
import warehouse
import dagster as dg


def test_clean_orders_drops_the_repeat():
    rows = shop.feed('2026-03-03')
    ctx = dg.build_asset_context()
    kept = dg_assets.clean_orders(ctx, rows)
    assert len(rows) == 31 and len(kept) == 30
    assert ctx.get_output_metadata('result')['duplicates'] == 1


def test_check_sees_a_repeat():
    rows = shop.feed('2026-03-03')
    res = dg_assets.no_repeated_order_ids(rows)
    assert not res.passed and res.metadata['rows'].value == 31


def test_graph_runs_in_memory():
    res = dg.materialize(dg_assets.ASSETS + dg_assets.CHECKS,
                         resources={'warehouse': dg_assets.Warehouse(
                             path=':memory:')},
                         run_config=dgenv.QUIET)
    assert res.success
    assert res.output_for_node('revenue_report').startswith('2026-03-02')


def test_resource_decides_where_it_writes():
    for path in ('first.db', 'second.db'):
        res = {'warehouse': dg_assets.Warehouse(path=path)}
        dg.materialize(dg_assets.ASSETS + dg_assets.CHECKS,
                       resources=res, run_config=dgenv.QUIET)
    for path in ('first.db', 'second.db'):
        con = warehouse.connect(path)
        sql = 'SELECT COUNT(*) FROM daily_revenue'
        assert con.execute(sql).fetchone()[0] == 1
    assert sorted(f for f in os.listdir('.') if f.endswith('.db')) == [
        'first.db', 'second.db']


for name, fn in sorted(globals().items()):
    if name.startswith('test_'):
        try:
            fn()
            print('PASS %s' % name)
        except AssertionError as e:
            print('FAIL %s %r' % (name, e))
