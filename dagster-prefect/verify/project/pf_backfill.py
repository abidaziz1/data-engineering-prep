"""A backfill is a flow that calls a flow for each day. Day 4 fails."""
import pfenv
import shop
from pf_flows import nightly
from prefect import flow


@flow(flow_run_name='backfill-{label}')
def backfill(days, label):
    states = [nightly(d, return_state=True) for d in days]
    failed = [d for d, s in zip(days, states) if s.is_failed()]
    if failed:
        raise RuntimeError('failed days: ' + ', '.join(failed))
    return len(days)


shop.set_faults({'2026-03-04': 5})
first = backfill(shop.DAYS, 'all', return_state=True)
print('backfill-all: %s' % first.name)
shop.set_faults({})
second = backfill(['2026-03-04'], 'repair', return_state=True)
print('backfill-repair: %s' % second.name)
pfenv.settle(10)
print()
print('%-18s %s' % ('flow run', 'state'))
for name, state in pfenv.query(
        'SELECT name, state_name FROM flow_run ORDER BY start_time, name'):
    print('%-18s %s' % (name, state))
