"""Helpers for the Prefect programs. Prefect starts a small server inside
the process and keeps every state in SQLite, in ./prefect_home/prefect.db.
"""
import os
import sqlite3
import time

HOME = os.path.abspath('prefect_home')
os.makedirs(HOME, exist_ok=True)
os.environ['PREFECT_HOME'] = HOME
os.environ['PREFECT_LOGGING_LEVEL'] = 'CRITICAL'
os.environ['PREFECT_SERVER_ANALYTICS_ENABLED'] = 'false'

DB = os.path.join(HOME, 'prefect.db')


def query(sql, args=()):
    con = sqlite3.connect('file:%s?mode=ro' % DB, uri=True)
    try:
        return con.execute(sql, args).fetchall()
    finally:
        con.close()


def settle(flow_runs):
    """The states are written by a background worker. Wait until this many
    flow runs have reached a final state, every task run has too, and no
    new state has appeared for a while."""
    final = "('COMPLETED', 'FAILED', 'CRASHED', 'CANCELLED')"
    last = None
    still = 0
    for _ in range(200):
        try:
            flows = query('SELECT COUNT(*) FROM flow_run WHERE '
                          'state_type IN ' + final)[0][0]
            open_tasks = query('SELECT COUNT(*) FROM task_run WHERE '
                               'state_type NOT IN ' + final)[0][0]
            states = query('SELECT (SELECT COUNT(*) FROM flow_run_state) + '
                           '(SELECT COUNT(*) FROM task_run_state)')[0][0]
        except sqlite3.OperationalError:
            flows, open_tasks, states = 0, 1, -1
        if flows >= flow_runs and open_tasks == 0 and states == last:
            still += 1
            if still >= 5:
                return
        else:
            still = 0
        last = states
        time.sleep(0.2)
    raise RuntimeError('the flow runs did not settle')


def history(kind, name):
    """The state names of one run, in order, for a flow or a task."""
    table = 'flow_run' if kind == 'flow' else 'task_run'
    rows = query('SELECT s.name FROM %s_state s JOIN %s r '
                 'ON r.id = s.%s_run_id WHERE r.name = ? '
                 'ORDER BY s.timestamp, s.id' % (table, table, kind),
                 (name,))
    return [r[0] for r in rows]


def task_runs(flow_name):
    """(task run name, final state, run_count) of the tasks of one flow run,
    in the order in which they started."""
    return query('SELECT t.name, t.state_name, t.run_count FROM task_run t '
                 'JOIN flow_run f ON f.id = t.flow_run_id WHERE f.name = ? '
                 'ORDER BY t.start_time, t.name', (flow_name,))
