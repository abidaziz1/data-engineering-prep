"""Seven flows that call a task that fails. What state does the flow end
in?"""
import pfenv
import shop
from prefect import flow, task

DAY = '2026-03-04'


@task(task_run_name='fetch-{day}')
def fetch(day):
    return shop.fetch(day)


@flow(flow_run_name='call-and-let-it-raise')
def call_and_let_it_raise():
    return fetch(DAY)


@flow(flow_run_name='call-in-try-except')
def call_in_try_except():
    try:
        return fetch(DAY)
    except Exception:
        return None


@flow(flow_run_name='submit-and-forget')
def submit_and_forget():
    fetch.submit(DAY)


@flow(flow_run_name='submit-and-wait')
def submit_and_wait():
    fetch.submit(DAY).wait()


@flow(flow_run_name='submit-and-read-result')
def submit_and_read_result():
    return fetch.submit(DAY).result()


@flow(flow_run_name='return-the-state')
def return_the_state():
    return fetch(DAY, return_state=True)


@flow(flow_run_name='return-its-name')
def return_its_name():
    return fetch(DAY, return_state=True).name


CASES = [call_and_let_it_raise, call_in_try_except, submit_and_forget,
         submit_and_wait, submit_and_read_result, return_the_state,
         return_its_name]
shop.set_faults({DAY: 99})
print('%-24s %-10s %s' % ('flow', 'flow state', 'task state'))
seen = []
for case in CASES:
    case(return_state=True)
    seen.append(case.name)
pfenv.settle(len(CASES))
for name in seen:
    flow_state = pfenv.query(
        'SELECT state_name FROM flow_run WHERE name = ?', (name,))[0][0]
    task_state = [t[1] for t in pfenv.task_runs(name)]
    print('%-24s %-10s %s' % (name, flow_state,
                              ', '.join(task_state) or 'no task run'))
