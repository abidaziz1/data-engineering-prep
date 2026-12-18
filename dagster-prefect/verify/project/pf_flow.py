"""One flow, three days. Day 3 repeats an order. The partner API fails
twice on day 4, and the fetch task has two retries. Then read every state
from SQLite."""
import pfenv
import shop
from pf_flows import nightly

shop.set_faults({'2026-03-04': 2})
states = {}
for day in ['2026-03-02', '2026-03-03', '2026-03-04']:
    state = nightly(day, return_state=True)
    states[day] = state
    r = state.result()
    print('flow nightly-%s: %s, %d orders, %d cents, %d null, %d dup' % (
        day, state.name, r['orders'], r['cents'], r['null_amount'],
        r['duplicates']))
pfenv.settle(3)
print()
for day in states:
    name = 'nightly-' + day
    print('%s: %s' % (name, ' > '.join(pfenv.history('flow', name))))
    for task, state, count in pfenv.task_runs(name):
        print('  %-18s %-10s %d run%s: %s' % (
            task, state, count, '' if count == 1 else 's',
            ' > '.join(pfenv.history('task', task))))
