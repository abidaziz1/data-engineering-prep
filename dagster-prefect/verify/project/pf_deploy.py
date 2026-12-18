"""A real deployment. Start a Prefect server, make a work pool, deploy
the nightly flow, create a run, let a worker pick it up once, and read
the states. The server runs in a second process and is stopped at the
end."""
import contextlib
import io
import os
import re
import socket
import subprocess
import sys
import time
import urllib.request

import pfenv
from prefect import flow

BIN = os.path.dirname(sys.executable)
PREFECT = os.path.join(BIN, 'prefect')
UUID = re.compile(r'[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-'
                  r'[0-9a-f]{12}')
# A log line that starts with a clock time. The worker prints one when it
# stops with an event still unsent. It appears on some runs only, so the
# recording leaves it out.
CLOCK_LINE = re.compile(r'^\d\d:\d\d:\d\d\.\d+ \| ')


def free_port():
    with socket.socket() as s:
        s.bind(('127.0.0.1', 0))
        return s.getsockname()[1]


PORT = free_port()
API = 'http://127.0.0.1:%d/api' % PORT
os.environ['PREFECT_API_URL'] = API


def say(text):
    text = UUID.sub('<id>', text.rstrip())
    text = re.sub(r"Created flow run '[\w-]+'", "Created flow run '<name>'",
                  text)
    print(text)


def prefect(*args):
    print('$ prefect ' + ' '.join(args))
    r = subprocess.run([PREFECT, *args], capture_output=True, text=True,
                       timeout=180)
    for line in (r.stdout + r.stderr).splitlines():
        if line.strip() and 'Scheduled start time' not in line and (
                not line.startswith('Discovered type')) and (
                not CLOCK_LINE.match(line)):
            say(line.replace('127.0.0.1:%d' % PORT, '127.0.0.1:4200'))


server = subprocess.Popen(
    [PREFECT, 'server', 'start', '--host', '127.0.0.1',
     '--port', str(PORT)],
    stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
try:
    for _ in range(120):
        try:
            if urllib.request.urlopen(API + '/health').status == 200:
                break
        except OSError:
            time.sleep(0.5)
    print('$ prefect server start')
    print('the API answers at http://127.0.0.1:4200/api')
    prefect('work-pool', 'create', 'local', '--type', 'process')
    with contextlib.redirect_stdout(io.StringIO()):
        flow.from_source(source=os.getcwd(),
                         entrypoint='pf_flows.py:nightly').deploy(
            name='nightly-prod', work_pool_name='local', cron='0 2 * * *',
            parameters={'day': '2026-03-02'}, build=False, push=False)
    print('deployed nightly-orders/nightly-prod to the work pool local')
    print()
    print('the server stored this deployment:')
    name, entry, params, paused = pfenv.query(
        'SELECT name, entrypoint, parameters, paused FROM deployment')[0]
    print('  %s: entrypoint %s' % (name, entry))
    print('  parameters %s, paused: %s' % (
        params, 'yes' if paused else 'no'))
    sched, active = pfenv.query(
        'SELECT schedule, active FROM deployment_schedule')[0]
    print('  schedule %s, active: %s' % (sched, 'yes' if active else 'no'))
    for _ in range(180):
        planned = pfenv.query(
            'SELECT substr(expected_start_time, 12, 5) FROM flow_run '
            'WHERE auto_scheduled = 1 AND state_name = ?', ('Scheduled',))
        if planned:
            break
        time.sleep(0.5)
    print('  runs that the scheduler planned: %d, at %s' % (
        len(planned), ', '.join(sorted({p[0] for p in planned}))))
    planned_params = pfenv.query(
        'SELECT DISTINCT parameters FROM flow_run '
        'WHERE auto_scheduled = 1 AND state_name = ?', ('Scheduled',))
    print('  parameters of those runs: %s' % ', '.join(
        p[0] for p in planned_params))
    print()
    prefect('deployment', 'run', 'nightly-orders/nightly-prod',
            '--param', 'day=2026-03-03')
    time.sleep(1)
    print()
    print('before the worker:')
    for row in pfenv.query("SELECT state_name, parameters FROM flow_run "
                           "WHERE state_name = 'Scheduled' AND "
                           "parameters LIKE '%2026-03-03%'"):
        print('  manual run: %s, parameters %s' % row)
    print('  work pool status: %s' % pfenv.query(
        'SELECT status FROM work_pool')[0][0])
    print()
    prefect('worker', 'start', '--pool', 'local', '--run-once')
    time.sleep(1)
    print()
    print('after the worker:')
    name = 'nightly-2026-03-03'
    print('  %s: %s' % (name, ' > '.join(pfenv.history('flow', name))))
    for task, state, count in pfenv.task_runs(name):
        print('    %-18s %s' % (task, state))
finally:
    server.terminate()
    server.wait(timeout=30)
print('the server was stopped')
