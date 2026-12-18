"""Seven days, one run for each day. Day 4 cannot reach the partner API."""
import dgenv
import dg_daily
import shop
import dagster as dg

inst = dgenv.instance()
RES = {'warehouse': dg_daily.Warehouse()}
ASSETS = [dg_daily.raw_orders, dg_daily.clean_orders,
          dg_daily.daily_revenue]


def table(title):
    print(title)
    print('%-11s %-8s %-11s %-12s %-13s %s' % (
        'partition', 'run', 'raw_orders', 'clean_orders', 'daily_revenue',
        'attempts'))


def run_day(day):
    r, steps, attempts = dgenv.run_partition(inst, ASSETS, RES, day)
    print('%-11s %-8s %-11s %-12s %-13s %d' % (
        day, r.dagster_run.status.value, steps['raw_orders'],
        steps['clean_orders'], steps['daily_revenue'], attempts))


def status():
    done = inst.get_materialized_partitions(dg.AssetKey('daily_revenue'))
    missing = [d for d in shop.DAYS if d not in done]
    print('daily_revenue: %d of %d partitions materialized, missing: %s' % (
        len(done), len(shop.DAYS), ', '.join(missing) or 'none'))


shop.set_faults({'2026-03-04': 5})
table('backfill of 7 days, the partner API is down on 2026-03-04')
for day in shop.DAYS:
    run_day(day)
status()
print()
shop.set_faults({})
table('the partner API is back: run only the missing partition')
run_day('2026-03-04')
status()
print('runs recorded: %d' % len(inst.get_runs()))
