"""What a retry does. Two failures of the partner API, then it works. And a
load that fails after it wrote its rows."""
import dgenv
import core
import shop
import warehouse
import dagster as dg

DAY = '2026-03-04'
inst = dgenv.instance()


@dg.asset(retry_policy=dg.RetryPolicy(max_retries=2))
def raw_orders():
    return shop.fetch(DAY)


shop.set_faults({DAY: 2})
result = dg.materialize([raw_orders], instance=inst, run_config=dgenv.QUIET)
dgenv.show(inst, result.dagster_run.run_id,
           '1. two failures of the partner API, then it works')
print('run %s, %d rows' % (result.dagster_run.status.value,
                           len(result.output_for_node('raw_orders'))))
print()


def load(replace):
    @dg.asset(name='load_orders',
              retry_policy=dg.RetryPolicy(max_retries=1))
    def load_orders():
        rows = core.clean(shop.feed(DAY))[0]
        con = warehouse.connect('load_%s.db' % replace)
        if replace:
            warehouse.replace_day(con, DAY, rows)
        else:
            warehouse.append_day(con, rows)
        shop.confirm(DAY)
        return len(rows)
    return load_orders


TITLES = [
    (False, '2. a load that appends, then the confirmation fails once'),
    (True, '3. a load that replaces the day, same failure')]
for replace, title in TITLES:
    shop.set_faults({'confirm ' + DAY: 1})
    result = dg.materialize([load(replace)], instance=inst,
                            run_config=dgenv.QUIET)
    attempts = sum(1 for e in dgenv.events(inst, result.dagster_run.run_id)
                   if e[0] in ('STEP_START', 'STEP_RESTARTED'))
    con = warehouse.connect('load_%s.db' % replace)
    print(title)
    print('run %s after %d attempts, %d rows in the warehouse for %s' % (
        result.dagster_run.status.value, attempts,
        warehouse.rows_in(con, DAY), DAY))
    print()
print('the day holds %d orders' % len(core.clean(shop.feed(DAY))[0]))
