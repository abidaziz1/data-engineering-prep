"""The backfill lab. The partner API fails some calls in a row on one day.
For each outage length and each bad day: the seven runs of a backfill,
then runs of only the failed day until it works. Every case has its own
instance, its own warehouse and its own fault file."""
import dgenv
import dg_daily
import shop
import dagster as dg

ASSETS = [dg_daily.raw_orders, dg_daily.clean_orders,
          dg_daily.daily_revenue]
OUTAGES = [2, 3, 5, 8]
BAD_DAYS = ['2026-03-01', '2026-03-04', '2026-03-07']


def missing(inst):
    done = inst.get_materialized_partitions(dg.AssetKey('daily_revenue'))
    return [d for d in shop.DAYS if d not in done]


def show(case, stage, day, result, attempts, inst):
    left = ','.join(d[8:] for d in missing(inst)) or '-'
    print('lab: %s | %s | %s | %s | %s | %d | %s' % (
        case, stage, day, result.dagster_run.status.value, attempts,
        len(inst.get_runs()), left))


n = 0
for outage in OUTAGES:
    for bad in BAD_DAYS:
        n += 1
        case = '%d %s' % (outage, bad)
        inst = dgenv.new_instance('lab%02d' % n)
        res = {'warehouse': dg_daily.Warehouse(path='lab%02d.db' % n)}
        shop.set_faults({bad: outage})
        for day in shop.DAYS:
            r, steps, attempts = dgenv.run_partition(inst, ASSETS, res, day)
            show(case, 'backfill', day, r, attempts, inst)
        press = 0
        while missing(inst) and press < 4:
            press += 1
            r, steps, attempts = dgenv.run_partition(inst, ASSETS, res,
                                                     missing(inst)[0])
            show(case, 'repair %d' % press, bad, r, attempts, inst)
