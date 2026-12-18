"""The nightly orders job as Dagster assets, for one day."""
import dagster as dg

import core
import shop
import warehouse

DAY = '2026-03-02'


class Warehouse(dg.ConfigurableResource):
    path: str = 'warehouse.db'

    def connect(self):
        return warehouse.connect(self.path)


@dg.asset(group_name='orders', retry_policy=dg.RetryPolicy(max_retries=2))
def raw_orders():
    """The day as the partner API sends it."""
    return shop.fetch(DAY)


@dg.asset(group_name='orders')
def raw_stores():
    return shop.stores()


@dg.asset(group_name='orders')
def clean_orders(context: dg.AssetExecutionContext, raw_orders):
    kept, dropped = core.clean(raw_orders)
    context.add_output_metadata({'rows': len(kept), **dropped})
    return kept


@dg.asset_check(asset=clean_orders, blocking=True)
def no_repeated_order_ids(clean_orders):
    ids = [r['order_id'] for r in clean_orders]
    return dg.AssetCheckResult(passed=len(ids) == len(set(ids)),
                               metadata={'rows': len(ids)})


@dg.asset(group_name='orders')
def store_dim(raw_stores):
    return {r['store']: r['region'] for r in raw_stores}


@dg.asset(group_name='orders')
def daily_revenue(context: dg.AssetExecutionContext, clean_orders,
                  store_dim, warehouse: Warehouse):
    day = core.revenue(clean_orders)
    by_region = {}
    for store, cents in day['by_store'].items():
        region = store_dim[store]
        by_region[region] = by_region.get(region, 0) + cents
    con = warehouse.connect()
    warehouse_rows = day['orders']
    con.execute('DELETE FROM daily_revenue WHERE day = ?', (DAY,))
    con.execute('INSERT INTO daily_revenue VALUES (?, ?, ?)',
                (DAY, warehouse_rows, day['cents']))
    context.add_output_metadata({'orders': day['orders'],
                                 'cents': day['cents']})
    return {'day': DAY, 'cents': day['cents'], 'by_region': by_region}


@dg.asset(group_name='orders')
def revenue_report(daily_revenue):
    top = max(daily_revenue['by_region'].items(), key=lambda kv: kv[1])
    return '%s: %s, best region %s' % (
        daily_revenue['day'], core.dollars(daily_revenue['cents']), top[0])


ASSETS = [raw_orders, raw_stores, clean_orders, store_dim, daily_revenue,
          revenue_report]
CHECKS = [no_repeated_order_ids]
defs = dg.Definitions(assets=ASSETS, asset_checks=CHECKS,
                      resources={'warehouse': Warehouse()})
