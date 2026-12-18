#!/usr/bin/env python3
"""Record what real Dagster and real Prefect do on one small job, for the Dagster and Prefect course.

The programs of dagster-prefect/verify/project run as they are, each one from its own scratch copy and at the same time as three others. shop.py makes the Brewline orders by fixed rules:
four stores, seven days from 2026-03-01, 30 orders a day, no random numbers, and three planted problems (a repeated order on day 3, an order with no amount on day 5, and a partner API that
can be told to fail). plain_job.py is the job with no orchestrator. The dg_* programs run Dagster 1.13: assets, selection, partitions, a schedule and two sensors that are evaluated by hand,
asset checks, retries, tests and the command line. The pf_* programs run Prefect 3: flows and tasks with a small server inside the process, and one run with a real server and a worker.

Dagster keeps its runs and events in SQLite files in a folder. Prefect keeps every state in one SQLite file. Ids, names that Prefect picks at random and the scratch folder are replaced in
what the programs print (the programs also set a name for every flow run and task run, so that most of the text needs no change).

Not recorded: the Dagster daemon and web server, Dagster+, Prefect Cloud, Airflow, Docker, Kubernetes, a cloud warehouse and every other cloud service. Nothing is timed.
The lessons say which is which.

Usage:   python dagster-prefect/verify/capture_dp.py [--out dagster-prefect/js/real.js] [--save-raw DIR | --from-raw DIR]
         (run with an interpreter that has dagster and prefect)
Needs:   pip install -r dagster-prefect/verify/requirements.txt. No Docker, no account and no network after the install.
         --save-raw keeps what each program printed. --from-raw reads a saved run and runs nothing: use it when only the parsing changed.
"""
import argparse
import ast
import concurrent.futures
import datetime
import importlib.metadata as md
import pathlib
import re
import shutil
import sqlite3
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.dont_write_bytecode = True
import dplib                                      # noqa: E402
from dplib import R, T, PROJECT, num, parts, table  # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument('--out', default=str(HERE.parent / 'js' / 'real.js'))
ap.add_argument('--save-raw')
ap.add_argument('--from-raw')
args = ap.parse_args()

PROGRAMS = ['plain_job', 'dg_materialize', 'dg_select', 'dg_partitions', 'dg_ticks', 'dg_checks', 'dg_retry', 'dg_test', 'dg_cli', 'dg_lab_backfill',
            'pf_flow', 'pf_cache', 'pf_map_txn', 'pf_swallow', 'pf_backfill', 'pf_deploy', 'pf_lab_retry']

for f in sorted(PROJECT.glob('*.py')):
    R['files'][f.name] = f.read_text()

V = {p: md.version(p) for p in ('dagster', 'prefect')}
R['meta'].update({'dagster': V['dagster'], 'prefect': V['prefect'], 'python': '%d.%d.%d' % sys.version_info[:3], 'sqlite': sqlite3.sqlite_version,
                  'recorded_on': datetime.date.today().isoformat(),
                  'note': 'Recorded by dagster-prefect/verify/capture_dp.py. No Dagster daemon or web server, Dagster+, Prefect Cloud, Airflow, Docker, Kubernetes or cloud service was used.'})
T('tool.versions', 'python --version\nPython %s\n\npip list | grep -E "dagster|prefect"\n%s' % (R['meta']['python'], '\n'.join('%s %s' % (k, v) for k, v in V.items())))


# ---- run the programs, four at a time, each one in a scratch copy ----------------------------------------------------------------------------------------
def run_one(name):
    work = pathlib.Path(tempfile.mkdtemp(prefix='dp-record-')).resolve()
    try:
        for f in PROJECT.glob('*.py'):
            shutil.copy(f, work / f.name)
        rc, raw = dplib.program(work, name + '.py', timeout=900)
        assert rc == 0, '%s failed with %d: %s' % (name, rc, raw[-900:])
        return name, dplib.clean(raw, work)
    finally:
        shutil.rmtree(work, ignore_errors=True)


if args.from_raw:
    RAW = {n: (pathlib.Path(args.from_raw) / (n + '.txt')).read_text().rstrip('\n') for n in PROGRAMS}
else:
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        RAW = dict(pool.map(run_one, PROGRAMS))
    if args.save_raw:
        folder = pathlib.Path(args.save_raw)
        folder.mkdir(parents=True, exist_ok=True)
        for n, out in RAW.items():
            (folder / (n + '.txt')).write_text(out + '\n')
for n in PROGRAMS:
    T(n, 'python %s.py\n%s' % (n, RAW[n]))


def lines(name):
    return RAW[name].split('\n')


def cents(dollars):
    return int(round(float(dollars.lstrip('$')) * 100))


def events_table(block):
    """The rows of one printed event log: [event, step, detail]. A step name can be wider than its column, so the line is split at spaces."""
    rows = []
    for ln in block:
        if not ln.strip() or ln.startswith('event '):
            continue
        m = re.match(r'(\S+)\s*(\S*)\s*(.*)$', ln)
        rows.append([m.group(1), m.group(2), m.group(3).strip()])
    return rows


# ---- the orders: facts that the lessons state, worked out from the rules in shop.py and core.py ------------------------------------------------------------
sys.path.insert(0, str(PROJECT))
import core                                       # noqa: E402
import shop                                       # noqa: E402
day2 = core.revenue(shop.orders('2026-03-02'))
R['tables']['shop.head'] = table(['order_id', 'store', 'day', 'amount_cents'], [[o['order_id'], o['store'], o['day'], o['amount_cents']] for o in shop.orders('2026-03-01')[:6]])
R['tables']['shop.planted'] = table(['day', 'what', 'order_id', 'amount_cents'], [
    ['2026-03-03', 'the same order twice', shop.feed('2026-03-03')[1]['order_id'], shop.feed('2026-03-03')[1]['amount_cents']],
    ['2026-03-05', 'an order with no amount', shop.feed('2026-03-05')[2]['order_id'], None]])
R['counts']['shop'] = {
    'stores': len(shop.STORES), 'store_names': shop.STORES, 'regions': [shop.REGION[s] for s in shop.STORES], 'days': len(shop.DAYS), 'first_day': shop.DAYS[0], 'last_day': shop.DAYS[-1],
    'per_day': len(shop.orders('2026-03-01')), 'feed_rows': sum(len(shop.feed(d)) for d in shop.DAYS), 'week_orders': sum(len(shop.orders(d)) for d in shop.DAYS),
    'day2_cents': day2['cents'], 'day2_orders': day2['orders'], 'day2_by_store': day2['by_store'],
    'week_cents': sum(core.revenue(core.clean(shop.feed(d))[0])['cents'] for d in shop.DAYS),
    'dup_day': '2026-03-03', 'dup_cents': core.revenue(shop.feed('2026-03-03'))['cents'], 'dup_true_cents': core.revenue(shop.orders('2026-03-03'))['cents'],
    'null_day': '2026-03-05', 'null_cents': core.revenue(core.clean(shop.feed('2026-03-05'))[0])['cents'],
}

# ---- plain_job.py ----------------------------------------------------------------------------------------------------------------------------------------
rows = []
for ln in lines('plain_job'):
    m = re.match(r'(\d{4}-\d\d-\d\d)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\$[\d.]+)$', ln)
    if m:
        rows.append([m.group(1), int(m.group(2)), int(m.group(3)), int(m.group(4)), int(m.group(5)), cents(m.group(6)), m.group(6)])
R['tables']['plain.days'] = table(['day', 'feed', 'clean', 'nulls', 'dups', 'cents', 'revenue'], rows)
R['counts']['plain'] = {'days': len(rows), 'week': re.search(r'^week: (\$[\d.]+) in (\d+) days$', RAW['plain_job'], re.M).group(1), 'week_cents': sum(r[5] for r in rows),
                        'lines_of_code': len(R['files']['plain_job.py'].strip().split('\n'))}
assert R['counts']['plain']['week_cents'] == R['counts']['shop']['week_cents'], 'the plain job and shop.py disagree about the week'

# ---- dg_materialize.py -----------------------------------------------------------------------------------------------------------------------------------
L = lines('dg_materialize')
head = L.index('event                    step                         detail')
tail = L.index('')
R['tables']['dg.events'] = table(['event', 'step', 'detail'], events_table(L[head:tail]))
R['tables']['dg.storage'] = table(['asset', 'bytes'], [[m.group(1), int(m.group(2))] for m in (re.match(r'storage/(\w+)\s+(\d+) bytes$', ln) for ln in L) if m])
meta = {}
for ev, step, det in R['tables']['dg.events']['rows']:
    if ev == 'ASSET_MATERIALIZATION' and '{' in det:
        meta[step] = ast.literal_eval(det[det.index('{'):])
R['counts']['dg_materialize'] = {'run': re.search(r'^run (\w+)$', RAW['dg_materialize'], re.M).group(1), 'events': len(R['tables']['dg.events']['rows']),
                                 'steps': [r[1] for r in R['tables']['dg.events']['rows'] if r[0] == 'STEP_START'], 'metadata': meta,
                                 'report': re.search(r'^revenue_report: (.*)$', RAW['dg_materialize'], re.M).group(1)}

# ---- dg_select.py: 48 runs -------------------------------------------------------------------------------------------------------------------------------
sel = []
for state, selection, status, ran, err, op in parts(RAW['dg_select'], 'select'):
    sel.append([state, selection, status, [] if ran == '-' else ran.split(','), '' if err == '-' else err, op])
R['tables']['dg.select'] = table(['instance', 'selection', 'status', 'ran', 'error', 'operator'], sel)
R['counts']['dg_select'] = {'runs': len(sel), 'failures': sum(1 for r in sel if r[2] == 'FAILURE'), 'error_classes': sorted({r[4] for r in sel if r[4]})}

# ---- dg_partitions.py ------------------------------------------------------------------------------------------------------------------------------------
L = lines('dg_partitions')


def partition_rows(block):
    out = []
    for ln in block:
        if re.match(r'\d{4}-\d\d-\d\d ', ln):
            out.append([ln[0:11].strip(), ln[12:20].strip(), ln[21:32].strip(), ln[33:45].strip(), ln[46:59].strip(), int(ln[60:])])
    return out


cols = ['partition', 'run', 'raw_orders', 'clean_orders', 'daily_revenue', 'attempts']
split = L.index('the partner API is back: run only the missing partition')
R['tables']['dg.backfill'] = table(cols, partition_rows(L[:split]))
R['tables']['dg.repair'] = table(cols, partition_rows(L[split:]))
st = [re.match(r'daily_revenue: (\d+) of (\d+) partitions materialized, missing: (.*)$', ln) for ln in L]
st = [m for m in st if m]
R['counts']['dg_partitions'] = {'after_backfill': int(st[0].group(1)), 'of': int(st[0].group(2)), 'missing_before': st[0].group(3), 'after_repair': int(st[1].group(1)), 'missing_after': st[1].group(3),
                                'runs': int(re.search(r'^runs recorded: (\d+)$', RAW['dg_partitions'], re.M).group(1))}

# ---- dg_ticks.py -----------------------------------------------------------------------------------------------------------------------------------------
L = lines('dg_ticks')
R['tables']['dg.schedule'] = table(['tick', 'partition'], [[m.group(1), m.group(2)] for m in (re.match(r'tick at (\S+ \S+) -> run partition (\S+)$', ln) for ln in L) if m])
sensor = None
for ln in L:
    m = re.match(r'sensor (\w+)$', ln)
    if m:
        sensor = m.group(1)
        R['tables']['dg.sensor.' + sensor] = table(['tick', 'new files', 'runs', 'outcome'], [])
    elif sensor and ln.startswith('tick ') and ' | ' in ln:
        f = [x.strip() for x in ln.split(' | ')]
        R['tables']['dg.sensor.' + sensor]['rows'].append([int(f[0].split()[1]), f[1].replace('new files: ', ''), f[2].replace('runs: ', ''), f[3]])

# ---- dg_checks.py ----------------------------------------------------------------------------------------------------------------------------------------
L = lines('dg_checks')
starts = [i for i, ln in enumerate(L) if re.match(r'\d\. ', ln)]
checks = []
for k, s in enumerate(starts):
    e = starts[k + 1] if k + 1 < len(starts) else len(L)
    block = L[s:e]
    ev = events_table([ln for ln in block[1:] if ln and not ln.startswith(('daily_revenue', 'run ', 'the real total'))])
    R['tables']['dg.checks.%d' % (k + 1)] = table(['event', 'step', 'detail'], ev)
    rev = next((ln for ln in block if ln.startswith('daily_revenue')), '')
    checks.append({'title': block[0], 'run': next(ln for ln in block if ln.startswith('run '))[4:], 'cents': num(rev) if '=' in rev else None, 'started': 'never' not in rev})
R['counts']['dg_checks'] = {'runs': checks, 'real_cents': int(re.search(r'^the real total for \S+ is (\d+) cents$', RAW['dg_checks'], re.M).group(1))}

# ---- dg_retry.py -----------------------------------------------------------------------------------------------------------------------------------------
L = lines('dg_retry')
head = next(i for i, ln in enumerate(L) if ln.startswith('event '))
R['tables']['dg.retry'] = table(['event', 'step', 'detail'], events_table(L[head:next(i for i, ln in enumerate(L) if ln.startswith('run '))]))
m1 = re.search(r'^run (\w+), (\d+) rows$', RAW['dg_retry'], re.M)
loads = re.findall(r'^run (\w+) after (\d+) attempts, (\d+) rows in the warehouse for (\S+)$', RAW['dg_retry'], re.M)
R['counts']['dg_retry'] = {'run': m1.group(1), 'rows': int(m1.group(2)), 'failed_attempts': sum(1 for r in R['tables']['dg.retry']['rows'] if r[0] == 'STEP_UP_FOR_RETRY'),
                           'append': {'run': loads[0][0], 'attempts': int(loads[0][1]), 'rows': int(loads[0][2])}, 'replace': {'run': loads[1][0], 'attempts': int(loads[1][1]), 'rows': int(loads[1][2])},
                           'day_rows': int(re.search(r'^the day holds (\d+) orders$', RAW['dg_retry'], re.M).group(1)), 'day': loads[0][3]}

# ---- dg_test.py, dg_cli.py -------------------------------------------------------------------------------------------------------------------------------
R['tables']['dg.test'] = table(['result', 'test'], [ln.split(' ', 1) for ln in lines('dg_test') if ln.startswith(('PASS', 'FAIL'))])
cli = RAW['dg_cli']
R['counts']['dg_cli'] = {'schedule_before': re.search(r'Schedule: nightly_schedule \[(\w+)\]', cli).group(1), 'schedule_after': re.findall(r'Schedule: nightly_schedule \[(\w+)\]', cli)[-1],
                         'sensors': re.findall(r'Sensor: (\w+) \[(\w+)\]', cli), 'cron': re.search(r'^Cron Schedule: (.*)$', cli, re.M).group(1),
                         'assets': [ln for ln in lines('dg_cli')[1:4]]}

# ---- dg_lab_backfill.py: 12 cases ------------------------------------------------------------------------------------------------------------------------
lab = []
for case, stage, day, status, attempts, runs, left in parts(RAW['dg_lab_backfill'], 'lab'):
    outage, bad = case.split(' ')
    lab.append([int(outage), bad, stage, day, status, int(attempts), int(runs), '' if left == '-' else left])
R['tables']['dg.lab'] = table(['outage', 'bad_day', 'stage', 'day', 'status', 'attempts', 'runs', 'missing'], lab)
R['counts']['dg_lab'] = {'cases': len({(r[0], r[1]) for r in lab}), 'rows': len(lab), 'outages': sorted({r[0] for r in lab}), 'bad_days': sorted({r[1] for r in lab})}

# ---- pf_flow.py ------------------------------------------------------------------------------------------------------------------------------------------
L = lines('pf_flow')
flow_rows = []
cur = None
for ln in L:
    m = re.match(r'(nightly-\S+): (.*)$', ln)
    t = re.match(r'  (\S+)\s+(\w+)\s+(\d+) runs?: (.*)$', ln)
    if m:
        cur = m.group(1)
        flow_rows.append([cur, m.group(2), '', '', 0, ''])
    elif t and cur:
        flow_rows.append([cur, '', t.group(1), t.group(2), int(t.group(3)), t.group(4)])
R['tables']['pf.flow'] = table(['flow run', 'flow states', 'task run', 'task state', 'runs', 'task states'], flow_rows)
R['tables']['pf.days'] = table(['day', 'state', 'orders', 'cents', 'nulls', 'dups'], [[m.group(1), m.group(2), int(m.group(3)), int(m.group(4)), int(m.group(5)), int(m.group(6))]
                                                                                       for m in (re.match(r'flow nightly-(\S+): (\w+), (\d+) orders, (\d+) cents, (\d+) null, (\d+) dup$', ln) for ln in L) if m])

# ---- pf_lab_retry.py: 20 runs ----------------------------------------------------------------------------------------------------------------------------
rl = []
for failures, retries, flow_state, task_state, runs, states in parts(RAW['pf_lab_retry'], 'lab'):
    rl.append([int(failures), int(retries), flow_state, task_state, int(runs), states])
R['tables']['pf.lab_retry'] = table(['failures', 'retries', 'flow', 'task', 'runs', 'states'], rl)

# ---- pf_cache.py -----------------------------------------------------------------------------------------------------------------------------------------
R['tables']['pf.cache'] = table(['policy', 'run', 'day', 'state', 'code'], [[m.group(1), int(m.group(2)), m.group(3), m.group(4), m.group(5)]
                                                                           for m in (re.match(r'(\S+)\s+(\d)\s+(\S+)\s+(\S+)\s+(ran|did not run)$', ln) for ln in lines('pf_cache')) if m])

# ---- pf_map_txn.py ---------------------------------------------------------------------------------------------------------------------------------------
L = lines('pf_map_txn')
err = re.match(r'without unmapped: (\w+): (.*)$', L[0])
stores = [[m.group(1), int(m.group(2)), m.group(3), cents(m.group(3))] for m in (re.match(r'(\w+)\s+(\d+) orders (\$[\d.]+)$', ln) for ln in L) if m]
R['tables']['pf.map'] = table(['store', 'orders', 'revenue', 'cents'], stores)
tasks = [[m.group(1), m.group(2)] for m in (re.match(r'  (\S+)\s+(\w+)$', ln) for ln in L) if m]
R['counts']['pf_map_txn'] = {'map_error': err.group(1), 'map_message': err.group(2), 'sum': re.search(r'^sum of the stores: (\$[\d.]+)$', RAW['pf_map_txn'], re.M).group(1),
                             'txn_flow': re.search(r'^flow with-transaction: (\w+)$', RAW['pf_map_txn'], re.M).group(1), 'txn_rows': int(re.search(r'after the rollback: (\d+)$', RAW['pf_map_txn'], re.M).group(1)),
                             'txn_tasks': tasks}
assert sum(r[3] for r in stores) == day2['cents'], 'the four stores do not add up to the day'

# ---- pf_swallow.py ---------------------------------------------------------------------------------------------------------------------------------------
R['tables']['pf.swallow'] = table(['flow', 'flow state', 'task state'], [[m.group(1), m.group(2), m.group(3)] for m in (re.match(r'(\S+)\s+(Completed|Failed)\s+(.+)$', ln) for ln in lines('pf_swallow')) if m])

# ---- pf_backfill.py --------------------------------------------------------------------------------------------------------------------------------------
L = lines('pf_backfill')
start = L.index('%-18s %s' % ('flow run', 'state'))
R['tables']['pf.backfill'] = table(['flow run', 'state'], [[m.group(1), m.group(2)] for m in (re.match(r'(\S+)\s+(\w+)$', ln) for ln in L[start + 1:]) if m])
R['counts']['pf_backfill'] = {'first': re.search(r'^backfill-all: (\w+)$', RAW['pf_backfill'], re.M).group(1), 'repair': re.search(r'^backfill-repair: (\w+)$', RAW['pf_backfill'], re.M).group(1)}

# ---- pf_deploy.py ----------------------------------------------------------------------------------------------------------------------------------------
d = RAW['pf_deploy']
R['counts']['pf_deploy'] = {
    'entrypoint': re.search(r'entrypoint (\S+)$', d, re.M).group(1), 'parameters': re.search(r'^  parameters (\{.*\}), paused: (\w+)$', d, re.M).group(1),
    'cron': re.search(r'schedule \{"cron": "([^"]+)"', d).group(1), 'planned': int(re.search(r'planned: (\d+), at (\S+)', d).group(1)), 'planned_at': re.search(r'planned: (\d+), at (\S+)', d).group(2),
    'planned_params': re.search(r'parameters of those runs: (.*)$', d, re.M).group(1), 'pool_before': re.search(r'work pool status: (\w+)', d).group(1), 'pool_status_created': re.search(r'Status: (.*)$', d, re.M).group(1),
    'history': re.search(r'^  nightly-2026-03-03: (.*)$', d, re.M).group(1), 'tasks': [[m.group(1), m.group(2)] for m in (re.match(r'    (\S+)\s+(\w+)$', ln) for ln in d.split('\n')) if m],
    'manual_before': re.search(r'manual run: (\w+),', d).group(1)}

# ---- end -------------------------------------------------------------------------------------------------------------------------------------------------
path = dplib.write_real(args.out)
print('wrote %s: %d texts, %d tables, %d groups of counts, %d program files' % (path, len(R['text']), len(R['tables']), len(R['counts']), len(R['files'])))
