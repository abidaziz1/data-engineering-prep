"""Fan out with map, then a transaction that rolls back."""
import pfenv
import core
import shop
import warehouse
from prefect import flow, task
from prefect.transactions import transaction
from prefect.utilities.annotations import unmapped

DAY = '2026-03-02'


@task(task_run_name='store-{store}')
def store_total(store, rows):
    return store, core.revenue([r for r in rows if r['store'] == store])


@flow(flow_run_name='fan-out')
def fan_out():
    rows = shop.feed(DAY)
    futures = store_total.map(shop.STORES, rows=unmapped(rows))
    return dict(f.result() for f in futures)


@flow(flow_run_name='fan-out-bug')
def fan_out_bug():
    rows = shop.feed(DAY)
    futures = store_total.map(shop.STORES, rows=rows)
    return dict(f.result() for f in futures)


try:
    fan_out_bug()
except Exception as e:
    print('without unmapped: %s: %s' % (type(e).__name__, e))
print()
totals = fan_out()
for store, rev in totals.items():
    print('%-8s %2d orders %s' % (store, rev['orders'],
                                  core.dollars(rev['cents'])))
print('sum of the stores: %s' % core.dollars(
    sum(t['cents'] for t in totals.values())))
print()

con = warehouse.connect()


@task(task_run_name='write-day')
def write_day():
    warehouse.append_day(con, core.clean(shop.feed(DAY))[0])


@write_day.on_rollback
def undo_write(txn):
    con.execute('DELETE FROM orders_clean WHERE day = ?', (DAY,))


@task(task_run_name='confirm-day')
def confirm_day():
    shop.confirm(DAY)


@flow(flow_run_name='with-transaction')
def with_transaction():
    with transaction():
        write_day()
        confirm_day()


shop.set_faults({'confirm ' + DAY: 1})
state = with_transaction(return_state=True)
print('flow with-transaction: %s' % state.name)
print('rows for %s in the warehouse after the rollback: %d' % (
    DAY, warehouse.rows_in(con, DAY)))
pfenv.settle(2)
for task_name, st, count in pfenv.task_runs('with-transaction'):
    print('  %-12s %s' % (task_name, st))
