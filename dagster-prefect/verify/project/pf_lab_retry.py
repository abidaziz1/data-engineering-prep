"""The retry lab. One task fetches a day from the partner API. The API
fails some calls in a row and the task has some retries. What states,
and how many runs? One flow run for each pair."""
import pfenv
import shop
from prefect import flow, task

DAY = '2026-03-02'
FAILURES = [0, 1, 2, 3, 4]
RETRIES = [0, 1, 2, 3]


def make(retries):
    @task(name='fetch', retries=retries, retry_delay_seconds=0,
          task_run_name='fetch-{label}')
    def fetch(day, label):
        return len(shop.fetch(day))

    @flow(name='lab-retry-%d' % retries, flow_run_name='lab-{label}')
    def run(label):
        return fetch(DAY, label)
    return run


FLOWS = {r: make(r) for r in RETRIES}
pairs = []
for failures in FAILURES:
    for retries in RETRIES:
        label = 'f%d-r%d' % (failures, retries)
        shop.set_faults({DAY: failures})
        FLOWS[retries](label, return_state=True)
        pairs.append((failures, retries, label))
pfenv.settle(len(pairs))

print('# failures | retries | flow | task | runs | states of the task')
for failures, retries, label in pairs:
    flow_state = pfenv.query(
        'SELECT state_name FROM flow_run WHERE name = ?',
        ('lab-' + label,))[0][0]
    task_name = 'fetch-' + label
    state, count = pfenv.query(
        'SELECT state_name, run_count FROM task_run WHERE name = ?',
        (task_name,))[0]
    print('lab: %d | %d | %s | %s | %d | %s' % (
        failures, retries, flow_state, state, count,
        ' > '.join(pfenv.history('task', task_name))))
