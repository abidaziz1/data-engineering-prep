"""Helpers for the Dagster programs: an instance in ./dagster_home and a
printer for the event log. Dagster keeps its runs and events in SQLite
there."""
import os
import re

HOME = os.path.abspath('dagster_home')
os.makedirs(HOME, exist_ok=True)
os.environ['DAGSTER_HOME'] = HOME
with open(os.path.join(HOME, 'dagster.yaml'), 'w') as f:
    f.write('telemetry:\n  enabled: false\n')

import dagster as dg  # noqa: E402

SHOWN = ('PIPELINE_START', 'STEP_START', 'ASSET_MATERIALIZATION',
         'ASSET_CHECK_EVALUATION', 'STEP_UP_FOR_RETRY', 'STEP_RESTARTED',
         'STEP_FAILURE', 'STEP_SUCCESS', 'PIPELINE_SUCCESS',
         'PIPELINE_FAILURE')


QUIET = {'loggers': {'console': {'config': {'log_level': 'CRITICAL'}}}}


def instance():
    return dg.DagsterInstance.get()


def new_instance(name):
    """A fresh instance in ./instances/<name>, for a program that needs
    many of them. It has its own SQLite files and no history."""
    folder = os.path.join(os.path.abspath('instances'), name)
    os.makedirs(folder)
    with open(os.path.join(folder, 'dagster.yaml'), 'w') as f:
        f.write('telemetry:\n  enabled: false\n')
    return dg.DagsterInstance.local_temp(tempdir=folder)


def run_partition(inst, assets, resources, day):
    """Materialize one partition of the assets in one run. Returns the
    result, the state of each step and the attempts of the first step."""
    result = dg.materialize(assets, partition_key=day, instance=inst,
                            resources=resources, run_config=QUIET,
                            raise_on_error=False)
    steps = {a.key.to_user_string(): 'not started' for a in assets}
    first = assets[0].key.to_user_string()
    attempts = 0
    for entry in inst.all_logs(result.dagster_run.run_id):
        ev = entry.dagster_event
        if not ev or not ev.step_key:
            continue
        if ev.event_type_value == 'STEP_SUCCESS':
            steps[ev.step_key] = 'ok'
        if ev.event_type_value == 'STEP_FAILURE':
            steps[ev.step_key] = 'failed'
        if ev.step_key == first and ev.event_type_value in (
                'STEP_START', 'STEP_RESTARTED'):
            attempts += 1
    return result, steps, attempts


def detail(ev):
    data = ev.event_specific_data
    if ev.event_type_value == 'ASSET_MATERIALIZATION':
        m = data.materialization
        meta = {k: v.value for k, v in m.metadata.items() if k != 'path'}
        return '%s %s' % (m.asset_key.to_user_string(), meta or '')
    if ev.event_type_value == 'ASSET_CHECK_EVALUATION':
        return '%s %s' % (data.check_name,
                          'passed' if data.passed else 'FAILED')
    if ev.event_type_value == 'STEP_FAILURE':
        err = data.error
        return '%s: %s' % (err.cls_name, re.sub(
            r'^[\w.]+: ', '', err.message.strip().split('\n')[0]))
    return ''


def events(inst, run_id):
    """The shown events of one run, in order: (type, step, detail)."""
    out = []
    attempt = {}
    for entry in inst.all_logs(run_id):
        ev = entry.dagster_event
        if not ev or ev.event_type_value not in SHOWN:
            continue
        step = ev.step_key or ''
        if ev.event_type_value in ('STEP_START', 'STEP_RESTARTED'):
            attempt[step] = attempt.get(step, 0) + 1
        text = detail(ev)
        if ev.event_type_value == 'STEP_UP_FOR_RETRY':
            err = ev.event_specific_data.error
            err = err.cause or err
            text = 'attempt %d failed: %s: %s' % (
                attempt[step], err.cls_name, re.sub(
                    r'^[\w.]+: ', '', err.message.strip().split('\n')[0]))
        out.append((ev.event_type_value, step, text))
    return out


def show(inst, run_id, title=None):
    if title:
        print(title)
    print('%-24s %-28s %s' % ('event', 'step', 'detail'))
    for t, step, d in events(inst, run_id):
        print('%-24s %-28s %s' % (t, step, d))
