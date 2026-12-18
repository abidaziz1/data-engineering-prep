"""Caching. One flow, run for day 2, day 2 again and day 3, with four cache
settings for the cleaning task."""
import pfenv
import core
import shop
from prefect import flow, task
from prefect.cache_policies import INPUTS, NO_CACHE, TASK_SOURCE

CALLS = {}


def make(label, **options):
    @task(name='clean', task_run_name='clean-' + label + '-{day}',
          **options)
    def clean(rows, day):
        CALLS[label] = CALLS.get(label, 0) + 1
        return core.clean(rows)[0]

    @flow(name='cache-' + label, flow_run_name=label + '-{n}-{day}')
    def run(day, n):
        return len(clean(shop.feed(day), day))
    return run


VARIANTS = [('default', {}),
            ('inputs', {'cache_policy': INPUTS}),
            ('inputs+source', {'cache_policy': INPUTS + TASK_SOURCE}),
            ('no-cache', {'cache_policy': NO_CACHE})]
DAYS = ['2026-03-02', '2026-03-02', '2026-03-03']

done = []
for label, options in VARIANTS:
    flow_fn = make(label, **options)
    for n, day in enumerate(DAYS, 1):
        before = CALLS.get(label, 0)
        flow_fn(day, n)
        done.append((label, n, day, CALLS.get(label, 0) - before))
pfenv.settle(len(done))

print('%-14s %-4s %-11s %-10s %s' % ('cache policy', 'run', 'day', 'state',
                                     'the code'))
for label, n, day, ran in done:
    state = pfenv.query(
        'SELECT t.state_name FROM task_run t JOIN flow_run f ON '
        'f.id = t.flow_run_id WHERE f.name = ?',
        ('%s-%d-%s' % (label, n, day),))[0][0]
    print('%-14s %-4d %-11s %-10s %s' % (label, n, day, state,
                                         'ran' if ran else 'did not run'))
