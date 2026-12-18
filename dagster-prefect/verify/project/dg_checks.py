"""Day 3 of the partner feed repeats one order. Three versions of the
job: a blocking check, a check that only reports, and a cleaning step
that works."""
import dgenv
import core
import shop
import dagster as dg

DAY = '2026-03-03'


def build(blocking, dedupe):
    @dg.asset(name='raw_orders')
    def raw_orders():
        return shop.fetch(DAY)

    @dg.asset(name='clean_orders')
    def clean_orders(raw_orders):
        if dedupe:
            return core.clean(raw_orders)[0]
        return [r for r in raw_orders if r['amount_cents'] is not None]

    @dg.asset_check(asset=clean_orders, blocking=blocking)
    def no_repeated_order_ids(clean_orders):
        ids = [r['order_id'] for r in clean_orders]
        return dg.AssetCheckResult(passed=len(ids) == len(set(ids)),
                                   metadata={'rows': len(ids),
                                             'distinct': len(set(ids))})

    @dg.asset(name='daily_revenue')
    def daily_revenue(clean_orders):
        return core.revenue(clean_orders)['cents']

    return [raw_orders, clean_orders, no_repeated_order_ids, daily_revenue]


inst = dgenv.instance()
for title, blocking, dedupe in [
        ('1. the check blocks, the cleaning step forgets duplicates', True,
         False),
        ('2. the check only reports, the cleaning step forgets duplicates',
         False, False),
        ('3. the cleaning step drops duplicates', True, True)]:
    result = dg.materialize(build(blocking, dedupe), instance=inst,
                            run_config=dgenv.QUIET, raise_on_error=False)
    dgenv.show(inst, result.dagster_run.run_id, title)
    if result.success or not blocking:
        print('daily_revenue = %d cents' % result.output_for_node(
            'daily_revenue'))
    else:
        print('daily_revenue never started')
    print('run %s' % result.dagster_run.status.value)
    print()
print('the real total for %s is %d cents' % (
    DAY, core.revenue(shop.orders(DAY))['cents']))
