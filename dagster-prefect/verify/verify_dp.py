#!/usr/bin/env python3
"""Check the code and the recorded output of the Dagster and Prefect course, with code that is not the code of the recording.

 1. The files of the recording are the files of dagster-prefect/verify/project, every code screen shows the file that it names, every command of a replay is a program or a command that a program
    printed, and every line that a replay shows is a line of the recording.
 2. Every Python file and every Python snippet of a lesson is parsed by Python, and every piece of JSON by json.
 3. The Brewline orders are made again here from the rules in the lessons (4 stores, 7 days, 30 orders a day, a repeated order on day 3, an order with no amount on day 5), and the code of the
    project (shop.py, core.py) must give the same rows, the same cleaning and the same totals.
 4. Every program runs again from its own scratch folder, with its own launcher (not dplib.py). What it prints, with the folder and the ids replaced, is the recorded text. Then the SQLite files that
    Dagster and Prefect wrote are read with plain sqlite3 (this file imports neither Dagster nor Prefect): the runs, the event logs, the states of the flow runs and task runs, the deployment, the
    schedule and the sensor state. Each number that a program printed is worked out again from those files or from a small model of the rule (the selection of assets, the partitions, the cursor of a
    sensor, the retries, the cache policies), and the recorded tables and counts are compared with what was worked out.
 5. The code that a lesson calls wrong is run as it is, and so is its fix: the fixed day of an asset, the cursor that remembers the highest name, the load that appends and is retried, the flow that
    catches the error of a task, the map over a list that is not unmapped, and the deployment with a date in its parameters.
 6. The numbers that the lessons write by hand: every number of two digits or more in the text is a recorded number, a number that this file works out, or a number that this file lists with its
    reason. A control types a number into a lesson and the scan must find it.
 7. Every table, count and text that this file worked out is compared with the recording, and then the controls: one value of the recording is changed at a time, and this file must find every change.
 8. The coding round "write a sensor that survives a crash" (verify_round.py, which runs with this Python).
 9. The lint of the course (dev/lint-content.js).
10. With --recapture the whole recording is made again by capture_dp.py and compared with js/real.js. The only allowance is the date.

What this cannot show: how the Dagster daemon and web server, Dagster+, Prefect Cloud, Docker, Kubernetes or a cloud service behave, and how Airflow does what it does. Those screens carry the
"From documentation" tag. The rules of the Dagster daemon for sensors are read in the source of the installed Dagster by verify_round.py.

Run:   dagster-prefect/verify/<venv>/bin/python dagster-prefect/verify/verify_dp.py [--recapture] [--verbose] [--keep DIR | --reuse DIR]
Needs: the packages of dagster-prefect/verify/requirements.txt (the programs run them), and Node 20 or newer for the lint and the dump. This file itself imports only the standard library.
       --keep DIR runs the programs in DIR/<program> and leaves the folders there. --reuse DIR reads the folders that --keep left and runs nothing (for work on this file).
Setup: python3 -m venv orch-env && orch-env/bin/pip install -r dagster-prefect/verify/requirements.txt
"""
import argparse
import ast
import atexit
import concurrent.futures
import copy
import datetime as dt
import functools
import importlib.metadata as md
import importlib.util
import json
import os
import pathlib
import re
import shutil
import sqlite3
import subprocess
import sys
import tempfile
import time

sys.dont_write_bytecode = True
HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent.parent
PROJECT = HERE / 'project'

ap = argparse.ArgumentParser()
ap.add_argument('--recapture', action='store_true', help='record everything again with capture_dp.py and compare with js/real.js (about 2 minutes)')
ap.add_argument('--verbose', '-v', action='store_true')
ap.add_argument('--keep', help='run the programs in DIR/<program> and keep the folders')
ap.add_argument('--reuse', help='read the folders that --keep left, run nothing')
ap.add_argument('--skip-round', action='store_true', help='do not run verify_round.py (for work on this file)')
args = ap.parse_args()

problems, counts, skipped = [], {}, []
T0 = time.time()


def stage(name):
    if args.verbose:
        print('--- %s (%.1f s)' % (name, time.time() - T0))


def bad(msg):
    problems.append(msg)
    print('PROBLEM:', msg)


SINK = None          # while a control runs, expect() collects the problems here and reports nothing


def expect(cond, msg, group='checks'):
    if SINK is not None:
        if not cond:
            SINK.append(msg)
        return
    counts[group] = counts.get(group, 0) + 1
    if not cond:
        bad(msg)
    elif args.verbose:
        print('ok:', msg)


def same(got, want, msg, group='checks'):
    """got is what this file worked out, want is what the recording or the program says."""
    expect(got == want, '%s: this file works out %r and the recording has %r' % (msg, got, want), group)


def load_real(path):
    text = pathlib.Path(path).read_text(encoding='utf-8')
    return json.loads(text[text.index('LAB.real = ') + len('LAB.real = '):].rstrip().rstrip(';'))


REAL = load_real(ROOT / 'dagster-prefect' / 'js' / 'real.js')
r_ = subprocess.run(['node', str(HERE / 'dump_dp.js')], cwd=ROOT, capture_output=True, text=True)
if r_.returncode:
    print('PROBLEM: the course does not load: ' + (r_.stdout + r_.stderr)[-600:])
    sys.exit(1)
DUMP = json.loads(r_.stdout)
F = REAL['files']
RC, RT, RX = REAL['counts'], REAL['tables'], REAL['text']
MINE = {'counts': {}, 'tables': {}, 'text': {}}
HOW = {}             # name of a table or count -> where this file got it: 'storage', 'model' or 'lines' (read again from the printed lines)

PROGRAMS = ['plain_job', 'dg_materialize', 'dg_select', 'dg_partitions', 'dg_ticks', 'dg_checks', 'dg_retry', 'dg_test', 'dg_cli', 'dg_lab_backfill',
            'pf_flow', 'pf_cache', 'pf_map_txn', 'pf_swallow', 'pf_backfill', 'pf_deploy', 'pf_lab_retry']
UUID = re.compile(r'[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}')
PY = [sys.executable, '-X', 'utf8']


def sql(path, query, params=()):
    """Read one SQLite file of Dagster or Prefect with plain sqlite3, read only."""
    con = sqlite3.connect('file:%s?mode=ro' % path, uri=True)
    try:
        return con.execute(query, params).fetchall()
    finally:
        con.close()


# ----------------------------------------------------------------------------------------------------------------------
# The launcher: one program, one scratch folder, nothing from the real environment
# ----------------------------------------------------------------------------------------------------------------------
class Run:
    def __init__(self, name, work, raw, rc):
        self.name, self.work, self.rc = name, pathlib.Path(work), rc
        self.raw = raw
        self.text = 'python %s.py\n%s' % (name, raw)
        self.lines = raw.split('\n')


def launch(name):
    if args.reuse:
        work = pathlib.Path(args.reuse) / name
        raw = (work / '.printed').read_text(encoding='utf-8')
        return Run(name, work, raw, 0)
    if args.keep:
        work = pathlib.Path(args.keep) / name
        work.mkdir(parents=True, exist_ok=True)
    else:
        work = pathlib.Path(tempfile.mkdtemp(prefix='dp-verify-')).resolve()
    for f in PROJECT.glob('*.py'):
        shutil.copy(f, work / f.name)
    env = {'PATH': '/usr/bin:/bin', 'PYTHONDONTWRITEBYTECODE': '1', 'PYTHONHASHSEED': '0', 'HOME': str(work), 'PYTHONWARNINGS': 'ignore', 'TZ': 'UTC',
           'PREFECT_SERVER_ANALYTICS_ENABLED': 'false', 'PREFECT_LOGGING_LEVEL': 'CRITICAL', 'DAGSTER_DISABLE_TELEMETRY': '1'}
    r = subprocess.run(PY + [name + '.py'], cwd=work, capture_output=True, text=True, env=env, timeout=900)
    out = r.stdout.rstrip('\n') + (('\n' + r.stderr.rstrip('\n')) if r.stderr.strip() else '')
    out = '\n'.join(line.rstrip() for line in out.split('\n'))
    raw = UUID.sub('<id>', out.replace(str(work), '/work'))
    if args.keep:
        (work / '.printed').write_text(raw, encoding='utf-8')
    return Run(name, work, raw, r.returncode)


# ----------------------------------------------------------------------------------------------------------------------
# 1. The files, the screens and the replays
# ----------------------------------------------------------------------------------------------------------------------
stage('1 files and screens')
try:
    VER = {p: md.version(p) for p in ('dagster', 'prefect')}
except md.PackageNotFoundError as e:
    print('PROBLEM: a tool is missing: %s. Install dagster-prefect/verify/requirements.txt.' % e)
    sys.exit(1)
disk = {f.name: f.read_text(encoding='utf-8') for f in sorted(PROJECT.glob('*.py'))}
expect(sorted(F) == sorted(disk), 'the files of the recording are the files of verify/project (they differ in: %s)' % ', '.join(sorted(set(F) ^ set(disk))))
for k in sorted(set(F) & set(disk)):
    expect(F[k] == disk[k], 'the recorded file %s is the file on disk' % k)
expect(sorted(p + '.py' for p in PROGRAMS) == sorted(p + '.py' for p in PROGRAMS if p + '.py' in disk), 'every program has a file')

PIN = dict(re.findall(r'^(\w+)==(\S+)$', (HERE / 'requirements.txt').read_text(encoding='utf-8'), re.M))
for p in ('dagster', 'prefect'):
    same(PIN.get(p), REAL['meta'][p], 'requirements.txt pins the version of %s that the recording names' % p)
    same(VER[p], REAL['meta'][p], 'the installed %s is the version that the recording names (install requirements.txt)' % p)
same('%d.%d.%d' % sys.version_info[:3], REAL['meta']['python'], 'the Python of this run is the Python of the recording')
same(sqlite3.sqlite_version, REAL['meta']['sqlite'], 'the SQLite of this run is the SQLite of the recording')
expect(re.fullmatch(r'\d{4}-\d\d-\d\d', REAL['meta']['recorded_on']) is not None, 'the recording has a date')
same(RX['tool.versions'], 'python --version\nPython %s\n\npip list | grep -E "dagster|prefect"\ndagster %s\nprefect %s' % (REAL['meta']['python'], VER['dagster'], VER['prefect']), 'the recorded versions text')

NORM = lambda s: ' '.join(s.split())                       # noqa: E731


def events_line(ev, step, det):
    """How a lesson shows one row of an event log: the event padded to 23 characters, the step, and the detail without the name of the asset that it starts with."""
    det = re.sub('^' + re.escape(step) + r'\s*', '', det)
    return NORM(ev.ljust(23) + ' ' + step + ('  ' + det if det else ''))


CODE = [c for c in DUMP['code'] if c['type'] == 'code']
expect(len(CODE) > 0, 'the lessons have code screens')
whole = 0
for c in CODE:
    f = F.get(c['file'] or '')
    expect(f is not None, 'the code screen %s names %s, a file of the recording' % (c['id'], c['file']))
    if f is None:
        continue
    block = c['code'].strip('\n')
    expect(block in f, 'the code screen %s shows lines of %s and nothing else' % (c['id'], c['file']))
    expect(c['lang'] == 'python', 'the code screen %s is marked as Python' % c['id'])
    whole += block == f.strip('\n')
counts['whole files on a code screen'] = whole

# what a replay may show: the lines that the program printed (white space is not compared), the rows of an event log as the lessons draw them, the output of the check of the round
RAW_LINES = {k: {NORM(l) for l in v.split('\n') if l.strip()} for k, v in RX.items()}
EVENT_TABLES = ['dg.events', 'dg.retry', 'dg.checks.1', 'dg.checks.2', 'dg.checks.3']
for t in EVENT_TABLES:
    for ev, step, det in RT[t]['rows']:
        for k in ('dg_materialize', 'dg_retry', 'dg_checks'):
            RAW_LINES[k].add(events_line(ev, step, det))
_round = pathlib.Path(ROOT / 'dagster-prefect' / 'js' / 'round.js').read_text(encoding='utf-8')
ROUND = json.loads(_round[_round.index('LAB.round = ') + len('LAB.round = '):].rstrip().rstrip(';'))
ROUND_LINES = {NORM(l) for txt in ROUND['cli'].values() for l in txt.split('\n') if l.strip()}


def program_of(cmd):
    """The recorded text that a command belongs to, or None."""
    cmd = re.sub(r'\s+#.*$', '', cmd.strip())
    m = re.fullmatch(r'python (\w+)\.py', cmd)
    if m and m.group(1) in PROGRAMS:
        return m.group(1)
    if cmd in ('python --version', 'pip list | grep -E "dagster|prefect"'):
        return 'tool.versions'
    for k in ('dg_cli', 'pf_deploy'):
        if '$ ' + cmd in RX[k].split('\n'):
            return k
    if cmd == 'python dagster-prefect/verify/check_round.py my_sensor.py':
        return 'round'
    return None


shown = 0
for tm in DUMP['terms']:
    cmds = [l['t'][2:] for l in tm['lines'] if l['c'] == 'cmd']
    progs = {program_of(c) for c in cmds}
    expect(None not in progs and progs, 'every command of the replay %s is a program of the recording or a command that a program printed (%s)' % (tm['id'], '; '.join(cmds)))
    if None in progs or not progs:
        continue
    for l in tm['lines']:
        if l['c'] == 'cmd' or not l['t'].strip():
            continue
        if l['c'] == 'dim' and re.fullmatch(r'\(.*\)', l['t'].strip()):
            continue                                             # a note of the lesson, in brackets
        pool = set()
        for p in progs:
            pool |= ROUND_LINES if p == 'round' else RAW_LINES[p]
        shown += 1
        expect(NORM(l['t']) in pool, 'a line of the replay %s is a line of the recording: %r' % (tm['id'], l['t'][:90]))
counts['replay lines'] = shown

# every Python file and snippet is parsed; the bug hunts have their own checks in part 5
for k, text in F.items():
    try:
        ast.parse(text)
        expect(True, 'ok', 'python files parsed')
    except SyntaxError as e:
        expect(False, 'the file %s is Python: %s' % (k, e))
SNIPPETS = {}
for b in DUMP['bugs']:
    SNIPPETS[b['id']] = b['code']
    SNIPPETS[b['id'] + ':fix'] = b['fix']
for k, text in SNIPPETS.items():
    try:
        ast.parse(text)
        expect(True, 'ok', 'python snippets parsed')
    except SyntaxError as e:
        expect(False, 'the snippet %s is Python: %s' % (k, e))


# ----------------------------------------------------------------------------------------------------------------------
# 2. The orders, made again from the rules of the lessons
# ----------------------------------------------------------------------------------------------------------------------
stage('2 the orders')
M_STORES = ['Austin', 'Boston', 'Chicago', 'Denver']
M_REGION = {'Austin': 'South', 'Boston': 'East', 'Chicago': 'Midwest', 'Denver': 'West'}
M_DAYS = ['2026-03-%02d' % n for n in range(1, 8)]


def m_truth(day):
    """Every order of one day, once. Store s sells 6 + (d + s) mod 4 orders on day d (counting from 0), the price of order k is 300 + 25 * ((7d + 5s + 3k) mod 20) cents."""
    d = M_DAYS.index(day)
    rows = []
    for s, store in enumerate(M_STORES):
        for k in range(1, 6 + (d + s) % 4 + 1):
            rows.append({'order_id': day.replace('-', '') + '-' + store[0] + '-%02d' % k, 'store': store, 'day': day, 'amount_cents': 300 + 25 * ((7 * d + 5 * s + 3 * k) % 20)})
    return rows


def m_feed(day):
    """What the partner sends: the truth, one order repeated on day 3, one order without an amount on day 5."""
    rows = [dict(r) for r in m_truth(day)]
    if day == '2026-03-03':
        rows.append(dict(rows[1]))
    if day == '2026-03-05':
        rows[2]['amount_cents'] = None
    return rows


def m_clean(rows):
    seen, kept, nulls, dups = set(), [], 0, 0
    for r in rows:
        if r['amount_cents'] is None:
            nulls += 1
        elif r['order_id'] in seen:
            dups += 1
        else:
            seen.add(r['order_id'])
            kept.append(r)
    return kept, nulls, dups


def m_totals(rows):
    by = {}
    for r in rows:
        by[r['store']] = by.get(r['store'], 0) + r['amount_cents']
    return sum(by.values()), dict(sorted(by.items()))


def m_dollars(cents):
    return '$%d.%02d' % (cents // 100, cents % 100)


DAYFACTS = {}
for day in M_DAYS:
    feed_rows = m_feed(day)
    kept, nulls, dups = m_clean(feed_rows)
    cents, by_store = m_totals(kept)
    DAYFACTS[day] = {'feed': len(feed_rows), 'clean': len(kept), 'nulls': nulls, 'dups': dups, 'cents': cents, 'by_store': by_store, 'truth': len(m_truth(day)), 'truth_cents': m_totals(m_truth(day))[0]}
expect(all(f['truth'] == 30 for f in DAYFACTS.values()), 'every day has 30 orders')
expect(sum(f['cents'] for f in DAYFACTS.values()) == 111775, 'the week is 111775 cents')

sys.path.insert(0, str(PROJECT))
import shop as P_shop     # noqa: E402   (the code of the project: standard library only)
import core as P_core     # noqa: E402
for day in M_DAYS:
    expect([dict(r) for r in P_shop.orders(day)] == m_truth(day), 'shop.orders(%s) gives the orders that the rules give' % day)
    expect([dict(r) for r in P_shop.feed(day)] == m_feed(day), 'shop.feed(%s) gives the feed that the rules give' % day)
    kept_p, dropped_p = P_core.clean(P_shop.feed(day))
    kept_m, nulls_m, dups_m = m_clean(m_feed(day))
    expect([dict(r) for r in kept_p] == kept_m and dropped_p == {'null_amount': nulls_m, 'duplicates': dups_m}, 'core.clean gives the cleaning of the rules for %s' % day)
    rev = P_core.revenue(kept_p)
    expect((rev['cents'], rev['by_store'], rev['orders']) == (DAYFACTS[day]['cents'], DAYFACTS[day]['by_store'], DAYFACTS[day]['clean']), 'core.revenue gives the totals of the rules for %s' % day)
    expect(P_core.dollars(rev['cents']) == m_dollars(rev['cents']), 'core.dollars writes %d cents as %s' % (rev['cents'], m_dollars(rev['cents'])))
expect(P_shop.STORES == M_STORES and P_shop.REGION == M_REGION and P_shop.DAYS == M_DAYS, 'shop.py names the stores, the regions and the days of the rules')


# ----------------------------------------------------------------------------------------------------------------------
# 3. Every program runs again, four at a time, each one in its own scratch folder
# ----------------------------------------------------------------------------------------------------------------------
stage('3 the programs run again')
WORKS = []


def clean_up():
    if args.keep or args.reuse:
        return
    for run in RUNS.values():
        shutil.rmtree(run.work, ignore_errors=True)


RUNS = {}
atexit.register(lambda: clean_up())
if args.reuse:
    RUNS = {n: launch(n) for n in PROGRAMS}
else:
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        for run in pool.map(launch, PROGRAMS):
            RUNS[run.name] = run
for name in PROGRAMS:
    run = RUNS[name]
    expect(run.rc == 0, 'the program %s ran to the end (exit %d): %s' % (name, run.rc, run.raw[-300:]), 'programs run')
    same(run.text, RX[name], 'what %s printed, with the folder and the ids replaced' % name)
    MINE['text'][name] = run.text
MINE['text']['tool.versions'] = RX['tool.versions']


# ----------------------------------------------------------------------------------------------------------------------
# 3b. Dagster: the runs and the event logs, read with plain sqlite3
# ----------------------------------------------------------------------------------------------------------------------
stage('3b dagster storage')
SHOWN = ('PIPELINE_START', 'STEP_START', 'ASSET_MATERIALIZATION', 'ASSET_CHECK_EVALUATION', 'STEP_UP_FOR_RETRY', 'STEP_RESTARTED', 'STEP_FAILURE', 'STEP_SUCCESS', 'PIPELINE_SUCCESS', 'PIPELINE_FAILURE')


def d_runs(root):
    """The runs of one Dagster instance in the order that they were made: [{id, status, partition}]."""
    return [{'id': r[0], 'status': r[1], 'partition': r[2]} for r in sql(root / 'history' / 'runs.db', 'SELECT run_id, status, partition FROM runs ORDER BY id')]


def d_log(root, run_id):
    """The event log of one run, in order: [(event type, step key, the data of the event as JSON)]."""
    out = []
    for typ, step, body in sql(root / 'history' / 'runs' / (run_id + '.db'), 'SELECT dagster_event_type, step_key, event FROM event_logs WHERE dagster_event_type IS NOT NULL ORDER BY id'):
        out.append((typ, step or '', json.loads(body)['dagster_event']['event_specific_data']))
    return out


def first_line(error):
    return re.sub(r'^[\w.]+: ', '', error['message'].strip().split('\n')[0])


def d_events(log):
    """The rows [event, step, detail] of the event log that the programs print: the ten kinds of event that the lessons name."""
    rows, attempt = [], {}
    for typ, step, data in log:
        if typ not in SHOWN:
            continue
        if typ in ('STEP_START', 'STEP_RESTARTED'):
            attempt[step] = attempt.get(step, 0) + 1
        det = ''
        if typ == 'ASSET_MATERIALIZATION':
            m = data['materialization']
            meta = {}
            for e in m['metadata_entries']:
                if e['label'] != 'path':
                    meta[e['label']] = e['entry_data']['value']
            det = '/'.join(m['asset_key']['path']) + (' ' + str(meta) if meta else '')
        elif typ == 'ASSET_CHECK_EVALUATION':
            det = '%s %s' % (data['check_name'], 'passed' if data['success'] else 'FAILED')
        elif typ == 'STEP_FAILURE':
            det = '%s: %s' % (data['error']['cls_name'], first_line(data['error']))
        elif typ == 'STEP_UP_FOR_RETRY':
            err = data['error']['cause'] or data['error']
            det = 'attempt %d failed: %s: %s' % (attempt[step], err['cls_name'], first_line(err))
        rows.append([typ, step, det.strip()])
    return rows


def d_attempts(log, step):
    """How many times a step started: the first start and every restart."""
    return sum(1 for typ, s, _ in log if s == step and typ in ('STEP_START', 'STEP_RESTARTED'))


def d_materialized(root, asset):
    """The partitions with a materialization event for one asset, from the index of the event logs."""
    rows = sql(root / 'history' / 'runs' / 'index.db', "SELECT partition FROM event_logs WHERE dagster_event_type = 'ASSET_MATERIALIZATION' AND asset_key = ?", (json.dumps([asset]),))
    return sorted({r[0] for r in rows})


# ---- plain_job.py: the SQLite file of the warehouse, and the orders of the rules ----
run = RUNS['plain_job']
wh = run.work / 'warehouse.db'
dr = sql(wh, 'SELECT day, orders, cents FROM daily_revenue ORDER BY day')
expect(dr == [(d, DAYFACTS[d]['clean'], DAYFACTS[d]['cents']) for d in M_DAYS], 'the warehouse of the plain job holds one row for each day with the orders and the cents of the rules: %r' % dr)
for d in M_DAYS:
    got = sql(wh, 'SELECT order_id, store, day, amount_cents FROM orders_clean WHERE day = ? ORDER BY order_id', (d,))
    want = sorted((r['order_id'], r['store'], r['day'], r['amount_cents']) for r in m_clean(m_feed(d))[0])
    expect(got == want, 'orders_clean holds the clean orders of %s, each once' % d)
week = sql(wh, 'SELECT SUM(cents) FROM daily_revenue')[0][0]
printed = re.findall(r'^(\d{4}-\d\d-\d\d)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\$[\d.]+)$', run.raw, re.M)
plain_rows = []
for d, feed_n, clean_n, nulls, dups, usd in printed:
    f = DAYFACTS[d]
    plain_rows.append([d, f['feed'], f['clean'], f['nulls'], f['dups'], f['cents'], m_dollars(f['cents'])])
    expect([int(feed_n), int(clean_n), int(nulls), int(dups), usd] == [f['feed'], f['clean'], f['nulls'], f['dups'], m_dollars(f['cents'])], 'plain_job printed the line of %s that the rules give' % d)
expect([p[0] for p in printed] == M_DAYS, 'plain_job printed seven days in order')
expect(('week: %s in 7 days' % m_dollars(week)) in run.raw, 'plain_job printed the week total of the warehouse: %s' % m_dollars(week))
MINE['tables']['plain.days'] = {'cols': ['day', 'feed', 'clean', 'nulls', 'dups', 'cents', 'revenue'], 'rows': plain_rows}
MINE['counts']['plain'] = {'days': len(plain_rows), 'week': m_dollars(week), 'week_cents': week, 'lines_of_code': len(F['plain_job.py'].strip().split('\n'))}
HOW['plain.days'] = HOW['plain'] = 'storage and model'

# ---- dg_materialize.py: one run of six assets ----
run = RUNS['dg_materialize']
root = run.work / 'dagster_home'
runs_ = d_runs(root)
expect(len(runs_) == 1 and runs_[0]['status'] == 'SUCCESS', 'dg_materialize made one run, and it succeeded: %r' % runs_)
log = d_log(root, runs_[0]['id'])
ev = d_events(log)
MINE['tables']['dg.events'] = {'cols': ['event', 'step', 'detail'], 'rows': ev}
sizes = [(a, (root / 'storage' / a).stat().st_size) for a in ('raw_orders', 'raw_stores', 'clean_orders', 'store_dim', 'daily_revenue', 'revenue_report')]
for a, b in sizes:
    expect(('storage/%-15s %d bytes' % (a, b)) in run.raw, 'dg_materialize printed the size of the file of %s: %d bytes' % (a, b))
MINE['tables']['dg.storage'] = {'cols': ['asset', 'bytes'], 'rows': [[a, b] for a, b in sizes]}
d2 = DAYFACTS['2026-03-02']
region_cents = {}
for store, cents in d2['by_store'].items():
    region_cents[M_REGION[store]] = region_cents.get(M_REGION[store], 0) + cents
best = max(region_cents.items(), key=lambda kv: kv[1])[0]
meta_by_step = {r[1]: ast.literal_eval(r[2][r[2].index('{'):]) for r in ev if r[0] == 'ASSET_MATERIALIZATION' and '{' in r[2]}
MINE['counts']['dg_materialize'] = {'run': runs_[0]['status'], 'events': len(ev), 'steps': [r[1] for r in ev if r[0] == 'STEP_START'], 'metadata': meta_by_step,
                                    'report': '2026-03-02: %s, best region %s' % (m_dollars(d2['cents']), best)}
expect(meta_by_step == {'clean_orders': {'rows': d2['clean'], 'null_amount': d2['nulls'], 'duplicates': d2['dups']}, 'daily_revenue': {'orders': d2['clean'], 'cents': d2['cents']}}, 'the metadata of the materializations are the numbers of March 2 that the rules give')
expect(('revenue_report: ' + MINE['counts']['dg_materialize']['report']) in run.raw, 'the report that dg_materialize printed is the one that the rules give')
expect(len([1 for t, _, _ in log if t == 'ASSET_MATERIALIZATION']) == 6 and len([1 for t, _, _ in log if t == 'STEP_START']) == 7, 'the log of dg_materialize holds 6 materializations and 7 steps')
HOW['dg.events'] = HOW['dg.storage'] = HOW['dg_materialize'] = 'storage and model'

# ---- dg_checks.py: three runs of one day with a repeated order ----
run = RUNS['dg_checks']
root = run.work / 'dagster_home'
runs_ = d_runs(root)
expect([r['status'] for r in runs_] == ['FAILURE', 'SUCCESS', 'SUCCESS'], 'dg_checks made three runs: the blocking check fails the first, the others succeed: %r' % [r['status'] for r in runs_])
d3 = DAYFACTS['2026-03-03']
feed_cents = d3['cents'] + (m_feed('2026-03-03')[1]['amount_cents'])
check_runs = []
for k, r in enumerate(runs_, 1):
    log = d_log(root, r['id'])
    MINE['tables']['dg.checks.%d' % k] = {'cols': ['event', 'step', 'detail'], 'rows': d_events(log)}
    started = any(t == 'STEP_START' and s == 'daily_revenue' for t, s, _ in log)
    check_runs.append({'status': r['status'], 'started': started, 'check_passed': [d['success'] for t, _, d in log if t == 'ASSET_CHECK_EVALUATION'], 'rows': [d['metadata']['rows']['value'] for t, _, d in log if t == 'ASSET_CHECK_EVALUATION'],
                       'distinct': [d['metadata']['distinct']['value'] for t, _, d in log if t == 'ASSET_CHECK_EVALUATION']})
expect([c['started'] for c in check_runs] == [False, True, True], 'daily_revenue never started in the run with the blocking check, and started in the other two')
expect([c['check_passed'] for c in check_runs] == [[False], [False], [True]], 'the check failed in runs 1 and 2 and passed in run 3')
expect([(c['rows'], c['distinct']) for c in check_runs] == [([31], [30]), ([31], [30]), ([30], [30])], 'the check counted 31 rows and 30 distinct ids in runs 1 and 2, and 30 and 30 in run 3')
printed_cents = [None] + [int(x) for x in re.findall(r'^daily_revenue = (\d+) cents$', run.raw, re.M)]
expect(printed_cents == [None, feed_cents, d3['cents']], 'the revenue of run 2 counts the repeated order (%d) and the revenue of run 3 does not (%d)' % (feed_cents, d3['cents']))
titles = [l for l in run.lines if re.match(r'\d\. ', l)]
MINE['counts']['dg_checks'] = {'real_cents': d3['truth_cents'], 'runs': [{'cents': c, 'run': r['status'], 'started': s['started'], 'title': t} for c, r, s, t in zip(printed_cents, runs_, check_runs, titles)]}
expect('the real total for 2026-03-03 is %d cents' % d3['truth_cents'] in run.raw, 'dg_checks printed the true total of March 3 that the rules give')
HOW['dg.checks.1'] = HOW['dg.checks.2'] = HOW['dg.checks.3'] = HOW['dg_checks'] = 'storage and model'

# ---- dg_retry.py: a retry policy, and a load that is repeated ----
run = RUNS['dg_retry']
root = run.work / 'dagster_home'
runs_ = d_runs(root)
expect([r['status'] for r in runs_] == ['SUCCESS'] * 3, 'dg_retry made three runs and all of them succeeded')
log1 = d_log(root, runs_[0]['id'])
MINE['tables']['dg.retry'] = {'cols': ['event', 'step', 'detail'], 'rows': d_events(log1)}
failed_attempts = sum(1 for t, _, _ in log1 if t == 'STEP_UP_FOR_RETRY')
loads = {}
for flag, r in zip(('False', 'True'), runs_[1:]):
    log = d_log(root, r['id'])
    rows_in = sql(run.work / ('load_%s.db' % flag), "SELECT COUNT(*) FROM orders_clean WHERE day = '2026-03-04'")[0][0]
    loads[flag] = {'run': r['status'], 'attempts': d_attempts(log, 'load_orders'), 'rows': rows_in}
d4 = DAYFACTS['2026-03-04']
MINE['counts']['dg_retry'] = {'run': runs_[0]['status'], 'rows': d4['feed'], 'failed_attempts': failed_attempts, 'append': loads['False'], 'replace': loads['True'], 'day_rows': d4['clean'], 'day': '2026-03-04'}
expect(loads['False']['rows'] == 2 * d4['clean'] and loads['True']['rows'] == d4['clean'], 'the load that appends holds each order twice (%d) and the load that replaces holds each once (%d)' % (2 * d4['clean'], d4['clean']))
expect(sql(run.work / 'load_True.db', "SELECT COUNT(*), COUNT(DISTINCT order_id) FROM orders_clean")[0] == (30, 30) and sql(run.work / 'load_False.db', "SELECT COUNT(*), COUNT(DISTINCT order_id) FROM orders_clean")[0] == (60, 30), 'in the warehouse of the append there are 60 rows and 30 order ids, in the replace 30 and 30')
HOW['dg.retry'] = HOW['dg_retry'] = 'storage and model'

# ---- dg_test.py ----
run = RUNS['dg_test']
tests = sorted(n.name for n in ast.walk(ast.parse(F['dg_test.py'])) if isinstance(n, ast.FunctionDef) and n.name.startswith('test_'))
passed = re.findall(r'^PASS (\w+)$', run.raw, re.M)
expect(tests == passed and len(tests) == 4 and 'FAIL' not in run.raw, 'dg_test.py defines 4 tests, and every one of them printed PASS: %r' % passed)
MINE['tables']['dg.test'] = {'cols': ['result', 'test'], 'rows': [['PASS', t] for t in passed]}
HOW['dg.test'] = 'storage and model'

# ---- dg_partitions.py: the backfill and the repair ----
run = RUNS['dg_partitions']
root = run.work / 'dagster_home'
runs_ = d_runs(root)
STEPS = ['raw_orders', 'clean_orders', 'daily_revenue']


def partition_row(r):
    log = d_log(root, r['id'])
    states = ['ok' if any(t == 'STEP_SUCCESS' and s == step for t, s, _ in log) else 'failed' if any(t == 'STEP_FAILURE' and s == step for t, s, _ in log) else 'not started' for step in STEPS]
    return [r['partition'], r['status']] + states + [d_attempts(log, 'raw_orders')]


rows = [partition_row(r) for r in runs_]
cols = ['partition', 'run', 'raw_orders', 'clean_orders', 'daily_revenue', 'attempts']
MINE['tables']['dg.backfill'] = {'cols': cols, 'rows': rows[:7]}
MINE['tables']['dg.repair'] = {'cols': cols, 'rows': rows[7:]}
done = d_materialized(root, 'daily_revenue')
expect(len(runs_) == 8 and done == M_DAYS, 'dg_partitions made 8 runs, and every one of the 7 days has a materialization of daily_revenue')
before = sorted({r[0] for r in rows[:7] if r[4] == 'ok'})
MINE['counts']['dg_partitions'] = {'after_backfill': len(before), 'of': len(M_DAYS), 'missing_before': ', '.join(d for d in M_DAYS if d not in before) or 'none', 'after_repair': len(done), 'missing_after': ', '.join(d for d in M_DAYS if d not in done) or 'none', 'runs': len(runs_)}
expect(run.raw.count('daily_revenue: 6 of 7 partitions materialized, missing: 2026-03-04') == 1 and run.raw.count('daily_revenue: 7 of 7 partitions materialized, missing: none') == 1 and 'runs recorded: 8' in run.raw, 'dg_partitions printed the counts that the storage gives')
expect(sql(run.work / 'dagster_home' / 'history' / 'runs.db', "SELECT COUNT(*) FROM runs WHERE status = 'FAILURE'")[0][0] == 1, 'one run of dg_partitions failed')
HOW['dg.backfill'] = HOW['dg.repair'] = HOW['dg_partitions'] = 'storage'

# ---- dg_cli.py: the state of the schedule and the sensors, read from the file that the command line wrote ----
run = RUNS['dg_cli']
root = run.work / 'dagster_home'
states = sql(root / 'schedules' / 'schedules.db', 'SELECT job_type, status, job_body FROM jobs ORDER BY id')
named = {json.loads(b)['origin']['job_name']: (jt, st, json.loads(b)['job_specific_data'].get('cron_schedule')) for jt, st, b in states}
expect(named == {'nightly_schedule': ('SCHEDULE', 'RUNNING', '0 2 * * *'), 'partner_files_fixed': ('SENSOR', 'RUNNING', None)}, 'after dg_cli the file of the instance holds two running instigators, the schedule and the fixed sensor: %r' % named)
cron = re.search(r'^Cron Schedule: (.*)$', run.raw, re.M).group(1)
expect(cron == named['nightly_schedule'][2], 'the cron text that the command printed is the one that the instance stored: %s' % cron)
expect('hour_of_day=2, minute_of_hour=0' in F['dg_daily.py'], 'dg_daily.py asks for 02:00, which is the cron text 0 2 * * *')
MINE['counts']['dg_cli'] = {'schedule_before': re.findall(r'Schedule: nightly_schedule \[(\w+)\]', run.raw)[0], 'schedule_after': re.findall(r'Schedule: nightly_schedule \[(\w+)\]', run.raw)[-1],
                            'sensors': [[n, s] for n, s in re.findall(r'Sensor: (\w+) \[(\w+)\]', run.raw)], 'cron': cron, 'assets': run.lines[1:4]}
HOW['dg_cli'] = 'storage and lines'


# ----------------------------------------------------------------------------------------------------------------------
# 3c. Dagster: the selection of assets, the schedule and the sensors, and the lab of backfills, each against a small model of the rule
# ----------------------------------------------------------------------------------------------------------------------
stage('3c dagster models')


def asset_graph(source):
    """The assets of dg_assets.py and the assets that each one reads: the arguments of the function that are not the context and not a resource."""
    graph = {}
    for node in ast.parse(source).body:
        if isinstance(node, ast.FunctionDef):
            names = [ast.unparse(d.func if isinstance(d, ast.Call) else d) for d in node.decorator_list]
            if 'dg.asset' in names:
                graph[node.name] = [a.arg for a in node.args.args if not (a.annotation is not None and ast.unparse(a.annotation) in ('dg.AssetExecutionContext', 'Warehouse'))]
    return graph


DEPS = asset_graph(F['dg_assets.py'])
expect(DEPS == {'raw_orders': [], 'raw_stores': [], 'clean_orders': ['raw_orders'], 'store_dim': ['raw_stores'], 'daily_revenue': ['clean_orders', 'store_dim'], 'revenue_report': ['daily_revenue']},
       'the six assets of dg_assets.py and what each one reads: %r' % DEPS)


def reach(start, step):
    """start and every asset that is reached from it by repeating step (the assets that an asset reads, or the assets that read it)."""
    seen, todo = {start}, [start]
    while todo:
        for b in step(todo.pop()):
            if b not in seen:
                seen.add(b)
                todo.append(b)
    return seen


def closure(start, up, down):
    """The upstream of start (what it reads, and what that reads) and the downstream of start (what reads it, and what reads that), taken apart: a sibling that only a shared child reads is not in either."""
    upstream = reach(start, lambda a: DEPS[a])
    downstream = reach(start, lambda a: [b for b in DEPS if a in DEPS[b]])
    return (upstream if up else set()) | (downstream if down else set()) | {start}


def selection(text):
    """The assets that a selection like raw_orders, raw_orders*, *raw_orders or *raw_orders* picks."""
    return closure(text.strip('*'), text.startswith('*'), text.endswith('*'))


def level(a, sel):
    inside = [d for d in DEPS[a] if d in sel]
    return 0 if not inside else 1 + max(level(d, sel) for d in inside)


def simulate_full(text, warm):
    """One run of a selection: the steps in order of their level and name. A step fails when an asset that it reads is outside the selection and nothing was stored before (an empty instance).
    A step after a failed step is not started. Returns the status, the assets that ran, and the failed steps with the inputs that they read from outside the selection, in the order of their arguments."""
    sel = selection(text)
    ran, blocked, failing = [], set(), []
    for a in sorted(sel, key=lambda x: (level(x, sel), x)):
        if any(d in blocked for d in DEPS[a] if d in sel):
            blocked.add(a)
        elif not warm and any(d not in sel for d in DEPS[a]):
            blocked.add(a)
            failing.append((a, [d for d in DEPS[a] if d not in sel]))
        else:
            ran.append(a)
    return ('FAILURE' if failing else 'SUCCESS'), ran, failing


def simulate(text, warm):
    status, ran, _ = simulate_full(text, warm)
    return status, ran


def first_input_problems(fails, pick):
    """The failed steps whose message does not name the input that `pick` chooses among the inputs outside the selection."""
    return [(sel, step) for sel, step, missing, message in fails if 'Error occurred while loading input "%s" of step "%s"' % (pick(missing), step) not in message]


run = RUNS['dg_select']
SYNTAX = [('only', '%s'), ('downstream', '%s*'), ('upstream', '*%s'), ('both', '*%s*')]
SELECT_ROWS, SELECT_FAILS, n = [], [], 0
for warm in (False, True):
    for asset in DEPS:
        for op, pattern in SYNTAX:
            n += 1
            sel_text = pattern % asset
            root = run.work / 'instances' / ('i%02d' % n)
            runs_ = d_runs(root)
            expect(len(runs_) == (2 if warm else 1), 'instance i%02d holds %d run(s)' % (n, 2 if warm else 1))
            last = runs_[-1]
            log = d_log(root, last['id'])
            planned = json.loads(sql(root / 'history' / 'runs.db', 'SELECT run_body FROM runs WHERE run_id = ?', (last['id'],))[0][0])['step_keys_to_execute']
            expect({s for s in planned if s in DEPS} == selection(sel_text), 'the plan of the run of "%s" holds the assets that the selection picks: %s' % (sel_text, sorted(selection(sel_text))))
            ran = ['/'.join(d['materialization']['asset_key']['path']) for t, _, d in log if t == 'ASSET_MATERIALIZATION']
            errors = [d['error']['cls_name'] for t, _, d in log if t == 'STEP_FAILURE']
            want_status, want_ran = simulate(sel_text, warm)
            expect((last['status'], ran) == (want_status, want_ran), 'the run of "%s" on the %s instance: the storage says %s and %s, the rule says %s and %s' % (sel_text, 'warm' if warm else 'empty', last['status'], ran, want_status, want_ran))
            want_failing = simulate_full(sel_text, warm)[2]
            failing = [(step, d['error']['message']) for t, step, d in log if t == 'STEP_FAILURE']
            expect([f[0] for f in failing] == [f[0] for f in want_failing], 'the steps of "%s" that failed on the %s instance are the steps that the rule names: %s' % (sel_text, 'warm' if warm else 'empty', [f[0] for f in want_failing]))
            for (step, message), (_, missing) in zip(failing, want_failing):
                SELECT_FAILS.append((sel_text, step, missing, message))
            SELECT_ROWS.append(['warm' if warm else 'empty', sel_text, last['status'], ran, errors[0] if errors else '', op])
expect(len(SELECT_FAILS) == sum(1 for r in SELECT_ROWS if r[2] == 'FAILURE'), 'each failed run of dg_select has one failed step (%d)' % len(SELECT_FAILS))
expect(not first_input_problems(SELECT_FAILS, lambda m: m[0]), 'the step that failed names the first input that is outside the selection, in the order of the arguments of the asset')
expect(any(len(f[2]) > 1 for f in SELECT_FAILS), 'one failed step reads two inputs from outside the selection (daily_revenue), so the first and the last input differ')
MINE['tables']['dg.select'] = {'cols': ['instance', 'selection', 'status', 'ran', 'error', 'operator'], 'rows': SELECT_ROWS}
printed = [l[len('select: '):].split(' | ') for l in run.lines if l.startswith('select: ')]
expect(printed == [[r[0], r[1], r[2], ','.join(r[3]) or '-', r[4] or '-', r[5]] for r in SELECT_ROWS], 'the 48 lines of dg_select are the 48 runs in the storage of the instances')
MINE['counts']['dg_select'] = {'runs': len(SELECT_ROWS), 'failures': sum(1 for r in SELECT_ROWS if r[2] == 'FAILURE'), 'error_classes': sorted({r[4] for r in SELECT_ROWS if r[4]})}
HOW['dg.select'] = HOW['dg_select'] = 'storage and model'

# ---- dg_ticks.py: the schedule and the two sensors ----
run = RUNS['dg_ticks']
TIMELINE = None
for node in ast.parse(F['dg_ticks.py']).body:
    if isinstance(node, ast.Assign) and getattr(node.targets[0], 'id', '') == 'TIMELINE':
        TIMELINE = ast.literal_eval(node.value)
expect(TIMELINE == [['2026-03-01', '2026-03-02'], [], ['2026-03-04'], ['2026-03-03']], 'the files of the inbox land in four ticks, and day 3 lands after day 4: %r' % TIMELINE)
sched = []
for at, part in re.findall(r'^tick at (\S+ \S+) -> run partition (\S+)$', run.raw, re.M):
    day = dt.date.fromisoformat(at[:10])
    expect(at.endswith(' 02:00') and part == (day - dt.timedelta(days=1)).isoformat() and part in M_DAYS, 'the schedule at %s runs the partition of the day before, %s, and that day is a partition' % (at, part))
    sched.append([at, part])
MINE['tables']['dg.schedule'] = {'cols': ['tick', 'partition'], 'rows': sched}


def sensor_rows(kind):
    inbox, cursor, rows = [], None, []
    for n, files in enumerate(TIMELINE, 1):
        inbox += ['orders_%s.json' % d for d in files]
        skip = None
        if kind == 'high':
            last = cursor or ''
            names = sorted(x for x in inbox if x > last)
            if names:
                cursor = names[-1]
            else:
                skip = 'no file after ' + (last or 'the start')
        else:
            seen = set(json.loads(cursor or '[]'))
            names = sorted(x for x in inbox if x not in seen)
            if names:
                cursor = json.dumps(sorted(seen | set(names)))
            else:
                skip = 'every file in the inbox was seen'
        days = lambda xs: ','.join(x[len('orders_2026-'):-len('.json')] for x in xs) or '-'       # noqa: E731
        if skip:
            outcome = skip
        elif kind == 'high':
            outcome = 'cursor ' + days([cursor])
        else:
            outcome = 'seen ' + days(json.loads(cursor))
        rows.append([n, days(['orders_%s.json' % d for d in files]), days(names), outcome])
    return rows


for kind, name in (('high', 'partner_files'), ('seen', 'partner_files_fixed')):
    MINE['tables']['dg.sensor.' + name] = {'cols': ['tick', 'new files', 'runs', 'outcome'], 'rows': sensor_rows(kind)}
    block = run.raw.split('sensor %s\n' % name)[1].split('\n\n')[0]
    shown = [[int(m.group(1)), m.group(2).strip(), m.group(3).strip(), m.group(4)] for m in (re.match(r'tick (\d) \| new files: (.*?) \| runs: (.*?) \| (.*)$', l) for l in block.split('\n')) if m]
    expect(shown == MINE['tables']['dg.sensor.' + name]['rows'], 'the four ticks of %s that dg_ticks printed are the ticks of the rule' % name)
expect(sensor_rows('high')[3][2] == '-' and sensor_rows('seen')[3][2] == '03-03', 'the sensor with the highest name never asks for the late file 03-03, and the sensor with the set of seen files does')
HOW['dg.schedule'] = HOW['dg.sensor.partner_files'] = HOW['dg.sensor.partner_files_fixed'] = 'model'

# ---- dg_lab_backfill.py: 12 cases, each with its own instance ----
run = RUNS['dg_lab_backfill']
OUTAGES = sorted({int(m.group(1)) for m in (re.match(r'lab: (\d+) ', l) for l in run.lines) if m})
BADS = sorted({m.group(1) for m in (re.match(r'lab: \d+ (\S+) ', l) for l in run.lines) if m})
LAB_ROWS, case_n = [], 0
for outage in OUTAGES:
    for bad_day in BADS:
        case_n += 1
        left, done, runs_made, rows = outage, set(), 0, []

        def make_run(day, stage_name):
            """One run of one day: raw_orders tries up to three times, and each call of the partner API that the fault file still holds fails."""
            global left, runs_made
            attempts = 0
            ok = False
            while attempts < 3:
                attempts += 1
                if day == bad_day and left > 0:
                    left -= 1
                else:
                    ok = True
                    break
            runs_made += 1
            if ok:
                done.add(day)
            rows.append([outage, bad_day, stage_name, day, 'SUCCESS' if ok else 'FAILURE', attempts, runs_made, ','.join(d[8:] for d in M_DAYS if d not in done)])

        for day in M_DAYS:
            make_run(day, 'backfill')
        press = 0
        while len(done) < 7 and press < 4:
            press += 1
            make_run(bad_day, 'repair %d' % press)
        LAB_ROWS += rows
        root = run.work / 'instances' / ('lab%02d' % case_n)
        stored = d_runs(root)
        from_storage = [(r['partition'], r['status'], d_attempts(d_log(root, r['id']), 'raw_orders')) for r in stored]
        expect(from_storage == [(r[3], r[4], r[5]) for r in rows], 'the runs in the storage of case %d (%d failures in a row on %s) are the runs of the rule: %r' % (case_n, outage, bad_day, from_storage))
        expect(d_materialized(root, 'daily_revenue') == sorted(done), 'the partitions of daily_revenue that case %d materialized are the days that the rule says' % case_n)
        expect(sql(run.work / ('lab%02d.db' % case_n), 'SELECT COUNT(*) FROM daily_revenue')[0][0] == len(done), 'the warehouse of case %d holds a row for each materialized day' % case_n)
expect(case_n == 12, 'the lab has 12 cases')
printed = [l[len('lab: '):].split(' | ') for l in run.lines if l.startswith('lab: ')]
expect(printed == [['%d %s' % (r[0], r[1]), r[2], r[3], r[4], str(r[5]), str(r[6]), r[7] or '-'] for r in LAB_ROWS], 'the lines of dg_lab_backfill are the runs of the rule, one for each run of each case')
MINE['tables']['dg.lab'] = {'cols': ['outage', 'bad_day', 'stage', 'day', 'status', 'attempts', 'runs', 'missing'], 'rows': LAB_ROWS}
MINE['counts']['dg_lab'] = {'cases': case_n, 'rows': len(LAB_ROWS), 'outages': OUTAGES, 'bad_days': BADS}
HOW['dg.lab'] = HOW['dg_lab'] = 'storage and model'


# ----------------------------------------------------------------------------------------------------------------------
# 3d. Prefect: the states of the flow runs and the task runs, read from the one SQLite file
# ----------------------------------------------------------------------------------------------------------------------
stage('3d prefect storage')


def p_db(run):
    return run.work / 'prefect_home' / 'prefect.db'


def p_history(db, kind, name):
    """The names of the states of one run, in the order that they were written."""
    return [r[0] for r in sql(db, 'SELECT s.name FROM {k}_run_state s JOIN {k}_run r ON r.id = s.{k}_run_id WHERE r.name = ? ORDER BY s.timestamp'.format(k=kind), (name,))]


def p_tasks(db, flow_name):
    """(task run, state, number of runs) of the task runs of one flow run, in the order that they started."""
    return sql(db, 'SELECT t.name, t.state_name, t.run_count FROM task_run t JOIN flow_run f ON f.id = t.flow_run_id WHERE f.name = ? ORDER BY t.start_time, t.name', (flow_name,))


def p_flow_state(db, name):
    rows = sql(db, 'SELECT state_name FROM flow_run WHERE name = ?', (name,))
    expect(len(rows) == 1, 'the database holds one flow run named %s' % name)
    return rows[0][0]


# ---- pf_flow.py: three days in one flow, day 4 fails twice at the partner API ----
run = RUNS['pf_flow']
db = p_db(run)
FLOW_DAYS = ['2026-03-02', '2026-03-03', '2026-03-04']
flow_rows, days_rows = [], []
for day in FLOW_DAYS:
    name = 'nightly-' + day
    f = DAYFACTS[day]
    flow_rows.append([name, ' > '.join(p_history(db, 'flow', name)), '', '', 0, ''])
    for task, state, n_runs in p_tasks(db, name):
        flow_rows.append([name, '', task, state, n_runs, ' > '.join(p_history(db, 'task', task))])
    days_rows.append([day, p_flow_state(db, name), f['clean'], f['cents'], f['nulls'], f['dups']])
MINE['tables']['pf.flow'] = {'cols': ['flow run', 'flow states', 'task run', 'task state', 'runs', 'task states'], 'rows': flow_rows}
MINE['tables']['pf.days'] = {'cols': ['day', 'state', 'orders', 'cents', 'nulls', 'dups'], 'rows': days_rows}
expect(sql(db, 'SELECT COUNT(*) FROM flow_run')[0][0] == 3 and sql(db, 'SELECT COUNT(*) FROM task_run')[0][0] == 9, 'pf_flow made 3 flow runs and 9 task runs')
fetch_runs = {r[0]: r[2] for r in sql(db, "SELECT name, state_name, run_count FROM task_run WHERE name LIKE 'fetch-%'")}
expect(fetch_runs == {'fetch-2026-03-02': 1, 'fetch-2026-03-03': 1, 'fetch-2026-03-04': 3}, 'fetch ran once on days 2 and 3, and three times on day 4 (two failures and one that worked): %r' % fetch_runs)
printed = re.findall(r'^flow nightly-(\S+): (\w+), (\d+) orders, (\d+) cents, (\d+) null, (\d+) dup$', run.raw, re.M)
expect([[d, s, int(a), int(b), int(c), int(e)] for d, s, a, b, c, e in printed] == days_rows, 'the three lines about the flows that pf_flow printed are the numbers of the rules and the states of the database')
wr = sql(run.work / 'warehouse.db', 'SELECT day, orders, cents FROM daily_revenue ORDER BY day')
expect(wr == [(d, DAYFACTS[d]['clean'], DAYFACTS[d]['cents']) for d in FLOW_DAYS], 'the warehouse of pf_flow holds the three days that the rules give')
HOW['pf.flow'] = HOW['pf.days'] = 'storage and model'

# ---- pf_cache.py: four cache policies, three runs each ----
run = RUNS['pf_cache']
db = p_db(run)
CACHE_DAYS = ['2026-03-02', '2026-03-02', '2026-03-03']
POLICY_KEY = {'default': lambda n, day: ('run', n), 'inputs': lambda n, day: ('inputs', day), 'inputs+source': lambda n, day: ('inputs', day, 'source'), 'no-cache': None}
cache_rows, kept_keys = [], set()
for label, keyf in POLICY_KEY.items():
    seen = set()
    for n, day in enumerate(CACHE_DAYS, 1):
        key = keyf(n, day) if keyf else None
        hit = key is not None and key in seen
        if key is not None:
            seen.add(key)
            if label != 'default':
                kept_keys.add(key)              # a policy with its own key writes the result under that key, and the default policy keeps nothing on disk
        flow_name = '%s-%d-%s' % (label, n, day)
        state = sql(db, 'SELECT t.state_name FROM task_run t JOIN flow_run f ON f.id = t.flow_run_id WHERE f.name = ?', (flow_name,))[0][0]
        expect(state == ('Cached' if hit else 'Completed'), 'cache policy %s, run %d, %s: the rule says %s and the database says %s' % (label, n, day, 'Cached' if hit else 'Completed', state))
        cache_rows.append([label, n, day, state, 'did not run' if state == 'Cached' else 'ran'])
stored = sorted(os.listdir(run.work / 'prefect_home' / 'storage'))
expect(len(stored) == len(kept_keys) == 4, 'the folder of results holds 4 files, one for each key that a policy with its own key wrote (inputs and inputs+source, for two days each): %d files, %d keys' % (len(stored), len(kept_keys)))
MINE['tables']['pf.cache'] = {'cols': ['policy', 'run', 'day', 'state', 'code'], 'rows': cache_rows}
HOW['pf.cache'] = 'storage and model'

# ---- pf_map_txn.py: a map over a list, and a transaction that rolls back ----
run = RUNS['pf_map_txn']
db = p_db(run)
d2 = DAYFACTS['2026-03-02']
by_store_orders = {s: sum(1 for r in m_clean(m_feed('2026-03-02'))[0] if r['store'] == s) for s in M_STORES}
store_rows = [[s, by_store_orders[s], m_dollars(d2['by_store'][s]), d2['by_store'][s]] for s in M_STORES]
MINE['tables']['pf.map'] = {'cols': ['store', 'orders', 'revenue', 'cents'], 'rows': store_rows}
shown = [[m.group(1), int(m.group(2)), m.group(3)] for m in (re.match(r'(\w+)\s+(\d+) orders (\$[\d.]+)$', l) for l in run.lines) if m]
expect(shown == [r[:3] for r in store_rows], 'the four lines of the stores are the orders and the revenue of March 2 that the rules give')
expect(sum(r[3] for r in store_rows) == d2['cents'] and ('sum of the stores: %s' % m_dollars(d2['cents'])) in run.raw, 'the four stores add up to the day')
lengths = {'store': len(M_STORES), 'rows': len(m_feed('2026-03-02'))}
map_message = 'Received iterable parameters with different lengths. Parameters for map must all be the same length. Got lengths: %r' % lengths
expect(('without unmapped: MappingLengthMismatch: ' + map_message) in run.raw, 'the map over 4 stores and 30 rows fails with the message that the lengths give')
PF_SRC = pathlib.Path(importlib.util.find_spec('prefect').submodule_search_locations[0])
expect('class MappingLengthMismatch' in (PF_SRC / 'exceptions.py').read_text(encoding='utf-8') and 'Received iterable parameters with different lengths. Parameters for map' in (PF_SRC / 'task_runners.py').read_text(encoding='utf-8'),
       'the source of Prefect has the class MappingLengthMismatch and the message of the map')
tasks = [list(r[:2]) for r in p_tasks(db, 'with-transaction')]
rows_after = sql(run.work / 'warehouse.db', "SELECT COUNT(*) FROM orders_clean WHERE day = '2026-03-02'")[0][0]
MINE['counts']['pf_map_txn'] = {'map_error': 'MappingLengthMismatch', 'map_message': map_message, 'sum': m_dollars(sum(r[3] for r in store_rows)), 'txn_flow': p_flow_state(db, 'with-transaction'), 'txn_rows': rows_after, 'txn_tasks': tasks}
expect(sql(db, 'SELECT COUNT(*) FROM flow_run WHERE name = ?', ('fan-out',))[0][0] == 1 and sql(db, "SELECT COUNT(*) FROM task_run t JOIN flow_run f ON f.id = t.flow_run_id WHERE f.name = 'fan-out' AND t.state_name = 'Completed'")[0][0] == 4, 'the fan-out made 4 task runs, one for each store, and all of them completed')
expect(sql(db, "SELECT COUNT(*) FROM task_run WHERE name LIKE 'store-%'")[0][0] == 4, 'the failed map made no task run: the database holds 4 task runs named store-*')
HOW['pf.map'] = HOW['pf_map_txn'] = 'storage and model'

# ---- pf_swallow.py: seven flows that call a task that fails ----
run = RUNS['pf_swallow']
db = p_db(run)
names = [m.group(1) for m in (re.match(r'(\S+)\s+(Completed|Failed)\s+(.+)$', l) for l in run.lines[1:]) if m]
swallow = []
for name in names:
    swallow.append([name, p_flow_state(db, name), ', '.join(r[1] for r in p_tasks(db, name)) or 'no task run'])
MINE['tables']['pf.swallow'] = {'cols': ['flow', 'flow state', 'task state'], 'rows': swallow}
expect(len(names) == 7 and all(r[2] == 'Failed' for r in swallow), 'seven flows ran, and the task of each one failed')
expect([r[0] for r in swallow if r[1] == 'Completed'] == ['call-in-try-except', 'submit-and-forget', 'submit-and-wait', 'return-its-name'], 'four flows ended Completed although their task failed: %r' % [r[0] for r in swallow if r[1] == 'Completed'])
HOW['pf.swallow'] = 'storage'

# ---- pf_backfill.py: a flow that calls a flow for each day ----
run = RUNS['pf_backfill']
db = p_db(run)
bf = [[r[0], r[1]] for r in sql(db, 'SELECT name, state_name FROM flow_run ORDER BY start_time, name')]
MINE['tables']['pf.backfill'] = {'cols': ['flow run', 'state'], 'rows': bf}
MINE['counts']['pf_backfill'] = {'first': p_flow_state(db, 'backfill-all'), 'repair': p_flow_state(db, 'backfill-repair')}
expect([r[1] for r in bf if r[0] == 'nightly-2026-03-04'] == ['Failed', 'Completed'] and len(bf) == 10 and [r[1] for r in bf].count('Failed') == 2, 'the database holds two runs of March 4 (Failed, then Completed) and 2 failed flow runs in 10: the backfill and the day')
expect(sql(run.work / 'warehouse.db', 'SELECT day, orders, cents FROM daily_revenue ORDER BY day') == [(d, DAYFACTS[d]['clean'], DAYFACTS[d]['cents']) for d in M_DAYS], 'after the repair the warehouse of pf_backfill holds the seven days that the rules give')
HOW['pf.backfill'] = HOW['pf_backfill'] = 'storage and model'

# ---- pf_lab_retry.py: 20 pairs of failures and retries ----
run = RUNS['pf_lab_retry']
db = p_db(run)
lab_rows = []
for failures in range(5):
    for retries in range(4):
        used, ok = min(failures, retries), failures <= retries
        want = [failures, retries, 'Completed' if ok else 'Failed', 'Completed' if ok else 'Failed', used + 1, ' > '.join(['Pending', 'Running'] + ['Retrying'] * used + ['Completed' if ok else 'Failed'])]
        label = 'f%d-r%d' % (failures, retries)
        got = [failures, retries, p_flow_state(db, 'lab-' + label)] + list(sql(db, 'SELECT state_name, run_count FROM task_run WHERE name = ?', ('fetch-' + label,))[0]) + [' > '.join(p_history(db, 'task', 'fetch-' + label))]
        expect(got == want, 'the retry lab with %d failures and %d retries: the rule says %r and the database says %r' % (failures, retries, want, got))
        lab_rows.append(got)
MINE['tables']['pf.lab_retry'] = {'cols': ['failures', 'retries', 'flow', 'task', 'runs', 'states'], 'rows': lab_rows}
printed = [l[len('lab: '):].split(' | ') for l in run.lines if l.startswith('lab: ')]
expect(printed == [[str(r[0]), str(r[1]), r[2], r[3], str(r[4]), r[5]] for r in lab_rows], 'the 20 lines of pf_lab_retry are the 20 runs in the database')
HOW['pf.lab_retry'] = 'storage and model'

# ---- pf_deploy.py: a server, a work pool, a deployment, a worker ----
run = RUNS['pf_deploy']
db = p_db(run)
dep = sql(db, 'SELECT name, entrypoint, parameters, paused FROM deployment')
expect(len(dep) == 1, 'the server holds one deployment')
sched = sql(db, 'SELECT schedule, active FROM deployment_schedule')
expect(len(sched) == 1, 'the deployment has one schedule')
cron = json.loads(sched[0][0])
planned = sql(db, "SELECT substr(expected_start_time, 12, 5), parameters FROM flow_run WHERE auto_scheduled = 1 AND state_name = 'Scheduled'")
expect(len(planned) >= 3, 'the scheduler planned runs: %d' % len(planned))
min_runs = re.search(r'min_runs: int = Field\(\s*default=(\d+)', (PF_SRC / 'settings' / 'models' / 'server' / 'services.py').read_text(encoding='utf-8')).group(1)
expect(min_runs == '3', 'the scheduler of Prefect plans at least 3 runs ahead by default (min_runs = %s)' % min_runs)
hist = p_history(db, 'flow', 'nightly-2026-03-03')
pool = sql(db, 'SELECT name, type FROM work_pool')
expect(pool == [('local', 'process')], 'the server holds one work pool, local, of type process: %r' % pool)
MINE['counts']['pf_deploy'] = {
    'entrypoint': dep[0][1], 'parameters': dep[0][2], 'cron': cron['cron'], 'planned': len(planned), 'planned_at': ', '.join(sorted({p[0] for p in planned})),
    'planned_params': ', '.join(sorted({p[1] for p in planned})), 'pool_before': re.search(r'work pool status: (\w+)', run.raw).group(1),
    'pool_status_created': re.search(r'Status: (.*)$', run.raw, re.M).group(1), 'history': ' > '.join(hist), 'tasks': [list(r[:2]) for r in p_tasks(db, 'nightly-2026-03-03')],
    'manual_before': hist[0]}
expect(dep[0][0] == 'nightly-prod' and dep[0][3] == 0 and sched[0][1] == 1 and json.loads(dep[0][2]) == {'day': '2026-03-02'} and cron == {'cron': '0 2 * * *', 'timezone': None, 'day_or': True}, 'the deployment row is nightly-prod, not paused, with the schedule 0 2 * * * that is active, and the parameter day 2026-03-02')
expect(hist == ['Scheduled', 'Pending', 'Submitting', 'Running', 'Completed'] and [r[1] for r in p_tasks(db, 'nightly-2026-03-03')] == ['Completed'] * 3, 'the manual run of March 3 went Scheduled, Pending, Submitting, Running, Completed, and its three tasks completed')
expect(sql(run.work / 'warehouse.db', 'SELECT day, orders, cents FROM daily_revenue') == [('2026-03-03', DAYFACTS['2026-03-03']['clean'], DAYFACTS['2026-03-03']['cents'])], 'the worker loaded March 3 into the warehouse, and only that day, with the numbers of the rules')
HOW['pf_deploy'] = 'storage and lines'


# ----------------------------------------------------------------------------------------------------------------------
# 4. The orders in the recording: the tables and the counts that the lessons use for the data
# ----------------------------------------------------------------------------------------------------------------------
stage('4 orders in the recording')
head = [[r['order_id'], r['store'], r['day'], r['amount_cents']] for r in m_truth('2026-03-01')[:6]]
MINE['tables']['shop.head'] = {'cols': ['order_id', 'store', 'day', 'amount_cents'], 'rows': head}
feed3, feed5 = m_feed('2026-03-03'), m_feed('2026-03-05')
MINE['tables']['shop.planted'] = {'cols': ['day', 'what', 'order_id', 'amount_cents'], 'rows': [['2026-03-03', 'the same order twice', feed3[1]['order_id'], feed3[1]['amount_cents']], ['2026-03-05', 'an order with no amount', feed5[2]['order_id'], None]]}
expect(feed3[1] == feed3[-1] and feed5[2]['amount_cents'] is None, 'the repeated order on day 3 is the second order of the day, and the order with no amount on day 5 is the third')
MINE['counts']['shop'] = {
    'stores': len(M_STORES), 'store_names': M_STORES, 'regions': [M_REGION[s] for s in M_STORES], 'days': len(M_DAYS), 'first_day': M_DAYS[0], 'last_day': M_DAYS[-1], 'per_day': 30,
    'feed_rows': sum(f['feed'] for f in DAYFACTS.values()), 'week_orders': sum(f['truth'] for f in DAYFACTS.values()), 'day2_cents': DAYFACTS['2026-03-02']['cents'], 'day2_orders': DAYFACTS['2026-03-02']['clean'],
    'day2_by_store': DAYFACTS['2026-03-02']['by_store'], 'week_cents': sum(f['cents'] for f in DAYFACTS.values()), 'dup_day': '2026-03-03', 'dup_cents': sum(r['amount_cents'] for r in feed3),
    'dup_true_cents': DAYFACTS['2026-03-03']['truth_cents'], 'null_day': '2026-03-05', 'null_cents': DAYFACTS['2026-03-05']['cents']}
HOW['shop.head'] = HOW['shop.planted'] = HOW['shop'] = 'model'


# ----------------------------------------------------------------------------------------------------------------------
# 5. What this file worked out, compared with the recording
# ----------------------------------------------------------------------------------------------------------------------
stage('5 compare with the recording')


def first_diff(a, b, path=''):
    """The path of the first difference between two pieces of JSON, or None."""
    if type(a) is not type(b):
        return path or '.'
    if isinstance(a, dict):
        for k in sorted(set(a) | set(b)):
            if k not in a or k not in b:
                return '%s.%s' % (path, k)
            d = first_diff(a[k], b[k], '%s.%s' % (path, k))
            if d:
                return d
        return None
    if isinstance(a, list):
        if len(a) != len(b):
            return path + '[len]'
        for i, (x, y) in enumerate(zip(a, b)):
            d = first_diff(x, y, '%s[%d]' % (path, i))
            if d:
                return d
        return None
    return None if a == b else (path or '.')


def differing(real, mine):
    """The groups and names where the recording and this file disagree: 'tables.pf.cache', 'counts.shop', 'text.dg_ticks'. A name that only one side has is a difference too."""
    out = []
    for group in ('tables', 'counts', 'text'):
        for k in sorted(set(real[group]) | set(mine[group])):
            if k not in real[group] or k not in mine[group] or first_diff(real[group][k], mine[group][k]):
                out.append('%s.%s' % (group, k))
    return out


for group in ('tables', 'counts', 'text'):
    for k in sorted(set(REAL[group]) | set(MINE[group])):
        if k in REAL[group] and k in MINE[group]:
            d = first_diff(REAL[group][k], MINE[group][k])
            expect(d is None, 'the recorded %s %s is what this file worked out from %s (first difference at %s: recorded %s, worked out %s)' % (
                group[:-1], k, HOW.get(k, 'the printed lines'), d, json.dumps(REAL[group][k])[:80] if d else '', json.dumps(MINE[group][k])[:80] if d else ''), 'recorded items compared')
        else:
            expect(False, 'the %s %s is in %s only' % (group[:-1], k, 'the recording' if k in REAL[group] else 'this file'))
expect(differing(REAL, MINE) == [], 'the recording and this file agree on every table, count and text')
if args.verbose:
    for k in sorted(HOW):
        print('  %-28s worked out from %s' % (k, HOW[k]))


# ----------------------------------------------------------------------------------------------------------------------
# 6. Controls on the comparison: one value of the recording is changed at a time, and the comparison must find it
# ----------------------------------------------------------------------------------------------------------------------
stage('6 controls on the comparison')


def control(label, refused):
    """`refused` returns True when this file did what it must. An error inside a control is a problem too: it must not look like a refusal."""
    counts['controls'] = counts.get('controls', 0) + 1
    try:
        ok = refused()
    except Exception as e:      # noqa: BLE001
        bad('control "%s" stopped with an error: %s: %s' % (label, type(e).__name__, e))
        return
    if not ok:
        bad('control "%s": this file did not do what it must' % label)
    elif args.verbose:
        print('control ok:', label)


def change(value):
    """Another value of the same kind."""
    if isinstance(value, bool):
        return not value
    if isinstance(value, (int, float)):
        return value + 1
    if isinstance(value, str):
        return value + 'x' if value else 'x'
    return 'x'           # None, or anything else that is not a number, a text or a boolean


def leaves(node, path=()):
    """The paths of every number, text and boolean in a piece of JSON, and of None."""
    if isinstance(node, dict):
        for k in node:
            yield from leaves(node[k], path + (k,))
    elif isinstance(node, list):
        for i, x in enumerate(node):
            yield from leaves(x, path + (i,))
    else:
        yield path


def mutated(group, key, path):
    other = copy.deepcopy(REAL)
    node = other[group][key]
    for p in path[:-1]:
        node = node[p]
    node[path[-1]] = change(node[path[-1]])
    return other


n_leaves = 0
for key in sorted(REAL['counts']):
    for path in leaves(REAL['counts'][key]):
        n_leaves += 1
        control('a change in counts.%s at %s is found' % (key, '/'.join(map(str, path))), lambda g='counts', k=key, p=path: differing(mutated(g, k, p), MINE) == ['counts.' + k])
for key in sorted(REAL['tables']):
    rows = REAL['tables'][key]['rows']
    for r, c in sorted({(0, 0), (len(rows) - 1, len(rows[0]) - 1), (len(rows) // 2, len(rows[0]) // 2)}):
        control('a change in tables.%s at row %d, column %d is found' % (key, r, c), lambda k=key, r=r, c=c: differing(mutated('tables', k, ('rows', r, c)), MINE) == ['tables.' + k])
    control('a table %s with a row less is found' % key, lambda k=key: differing(dict(REAL, tables=dict(REAL['tables'], **{k: dict(REAL['tables'][k], rows=REAL['tables'][k]['rows'][:-1])})), MINE) == ['tables.' + k])
for key in sorted(REAL['text']):
    def one(k=key):
        other = copy.deepcopy(REAL)
        s = other['text'][k]
        other['text'][k] = s[:len(s) // 2] + '#' + s[len(s) // 2 + 1:]
        return differing(other, MINE) == ['text.' + k]
    control('one changed character in the text %s is found' % key, one)
control('naming the last input outside the selection instead of the first is found', lambda: bool(first_input_problems(SELECT_FAILS, lambda m: m[-1])))
control('a table that the recording lacks is found', lambda: differing(dict(REAL, tables={k: v for k, v in REAL['tables'].items() if k != 'shop.head'}), MINE) == ['tables.shop.head'])
control('a count group that this file lacks is found', lambda: differing(REAL, dict(MINE, counts={k: v for k, v in MINE['counts'].items() if k != 'plain'})) == ['counts.plain'])
control('a list and a text with the same look are different', lambda: first_diff(['1'], '1') is not None and first_diff({'a': 1}, {'a': True}) is not None)


# ----------------------------------------------------------------------------------------------------------------------
# 7. The code that the lessons call wrong is run as it is, and so is its fix
# ----------------------------------------------------------------------------------------------------------------------
stage('7 the bug hunts')
BUGS = {b['id']: b for b in DUMP['bugs']}
expect(sorted(BUGS) == ['m1-bug-day', 'm2-bug-cursor', 'm3-bug-load', 'm4-bug-map', 'm4-bug-swallow', 'm5-bug-day'], 'the lessons have six bug hunts: %s' % sorted(BUGS))
BUG_MARK = {'m1-bug-day': r'\bDAY\b', 'm2-bug-cursor': r'n > last|update_cursor\(names\[-1\]\)', 'm3-bug-load': r'append_day', 'm4-bug-swallow': r'except Exception|return None', 'm4-bug-map': r'\.map\(', 'm5-bug-day': r'parameters='}
for bid, pat in BUG_MARK.items():
    marked = [i for i, l in enumerate(BUGS[bid]['code'].split('\n'), 1) if re.search(pat, l)]
    expect(marked == sorted(BUGS[bid]['bad']), 'the lines that the bug hunt %s marks are the lines that hold the mistake (%s): the marks say %s and the text says %s' % (bid, pat, sorted(BUGS[bid]['bad']), marked))
for bid, pat in {'m2-bug-cursor': r'n > last|update_cursor\(names\[-1\]\)', 'm3-bug-load': r'append_day'}.items():
    expect(re.search(pat, BUGS[bid]['fix']) is None, 'the fix of %s does not hold the mistake (%s)' % (bid, pat))
for bid, pat in {'m4-bug-map': r'unmapped\(rows\)', 'm3-bug-load': r'replace_day', 'm4-bug-swallow': r'^\s*return load\(|^\s*load\(', 'm2-bug-cursor': r'seen'}.items():
    expect(re.search(pat, BUGS[bid]['fix'], re.M) is not None, 'the fix of %s holds the change (%s)' % (bid, pat))
expect('except' not in BUGS['m4-bug-swallow']['fix'] and 'except' in BUGS['m4-bug-swallow']['code'], 'the swallow hunt: only the wrong code has the try and except')
expect('DAY' not in BUGS['m1-bug-day']['fix'].replace('DAYS', ''), 'the fixed-day hunt: the fix has no fixed DAY')

PROBE_HEAD = '''
import json, os, sys
sys.path.insert(0, os.getcwd())
BAD = open('bad.txt', encoding='utf-8').read()
FIX = open('fix.txt', encoding='utf-8').read()
OUT = {}
def done():
    print('RESULT ' + json.dumps(OUT, sort_keys=True))
'''
H_DAY = PROBE_HEAD + '''
os.environ['DAGSTER_HOME'] = os.path.abspath('dagster_home'); os.makedirs('dagster_home')
import dagster as dg
import shop
ns = {}
exec(compile(BAD, 'raw_orders.py', 'exec'), ns)
res = dg.materialize([ns['raw_orders']])
OUT['bad_days'] = sorted({r['day'] for r in res.output_for_node('raw_orders')})
try:
    dg.materialize([ns['raw_orders']], partition_key='2026-03-05')
    OUT['bad_partition'] = 'ran'
except Exception as e:
    OUT['bad_partition'] = type(e).__name__
ns2 = {'dg': dg, 'shop': shop}
exec(compile(FIX, 'raw_orders_fixed.py', 'exec'), ns2)
OUT['fix_days'] = {}
for d in shop.DAYS:
    res = dg.materialize([ns2['raw_orders']], partition_key=d)
    OUT['fix_days'][d] = sorted({r['day'] for r in res.output_for_node('raw_orders')})
done()
'''
H_CURSOR = PROBE_HEAD + '''
os.environ['DAGSTER_HOME'] = os.path.abspath('dagster_home'); os.makedirs('dagster_home')
import dagster as dg
INBOX = 'inbox'
@dg.op
def work():
    return 1
@dg.job
def nightly():
    work()
def request(name):
    return dg.RunRequest(run_key=name)
ns = {'dg': dg, 'os': os, 'json': json, 'INBOX': INBOX, 'nightly': nightly, 'request': request}
exec(compile(BAD, 'partner_files.py', 'exec'), ns)
exec(compile(FIX, 'partner_files_fixed.py', 'exec'), ns)
defs = dg.Definitions(jobs=[nightly], sensors=[ns['partner_files'], ns['partner_files_fixed']])
repo = defs.get_repository_def()
inst = dg.DagsterInstance.ephemeral()
TIMELINE = [['2026-03-01', '2026-03-02'], [], ['2026-03-04'], ['2026-03-03']]
for name in ('partner_files', 'partner_files_fixed'):
    sensor = repo.get_sensor_def(name)
    for f in os.listdir(INBOX) if os.path.isdir(INBOX) else []:
        os.remove(os.path.join(INBOX, f))
    os.makedirs(INBOX, exist_ok=True)
    cursor, ticks = None, []
    for files in TIMELINE:
        for d in files:
            open(os.path.join(INBOX, 'orders_%s.json' % d), 'w').write('[]')
        out = sensor.evaluate_tick(dg.build_sensor_context(instance=inst, cursor=cursor, repository_def=repo))
        cursor = out.cursor
        ticks.append([r.run_key[len('orders_2026-'):-len('.json')] for r in out.run_requests or []])
    OUT[name] = ticks
done()
'''
H_LOAD = PROBE_HEAD + '''
os.environ['DAGSTER_HOME'] = os.path.abspath('dagster_home'); os.makedirs('dagster_home')
import dagster as dg
import core, shop, warehouse
DAY = '2026-03-04'
for label, code in (('bad', BAD), ('fix', FIX)):
    os.makedirs(label); os.chdir(label)
    ns = {'dg': dg, 'core': core, 'shop': shop, 'warehouse': warehouse, 'DAY': DAY}
    exec(compile(code, 'load_orders_%s.py' % label, 'exec'), ns)
    shop.set_faults({'confirm ' + DAY: 1})
    res = dg.materialize([ns['load_orders']], raise_on_error=False)
    attempts = sum(1 for e in res.all_events if e.event_type_value in ('STEP_START', 'STEP_RESTARTED'))
    OUT[label] = {'success': res.success, 'attempts': attempts, 'rows': warehouse.rows_in(warehouse.connect('load.db'), DAY)}
    os.chdir('..')
done()
'''
H_PF_HEAD = PROBE_HEAD + '''
os.environ['PREFECT_HOME'] = os.path.abspath('prefect_home'); os.makedirs('prefect_home')
os.environ['PREFECT_LOGGING_LEVEL'] = 'CRITICAL'
import sqlite3, time
def settle(flows):
    final = ('COMPLETED', 'FAILED', 'CRASHED', 'CANCELLED')
    last, still = None, 0
    for _ in range(200):
        try:
            con = sqlite3.connect('file:prefect_home/prefect.db?mode=ro', uri=True)
            done_flows = con.execute('SELECT COUNT(*) FROM flow_run WHERE state_type IN (?,?,?,?)', final).fetchone()[0]
            open_tasks = con.execute('SELECT COUNT(*) FROM task_run WHERE state_type NOT IN (?,?,?,?)', final).fetchone()[0]
            states = con.execute('SELECT (SELECT COUNT(*) FROM flow_run_state) + (SELECT COUNT(*) FROM task_run_state)').fetchone()[0]
            con.close()
        except sqlite3.OperationalError:
            done_flows, open_tasks, states = 0, 1, -1
        if done_flows >= flows and open_tasks == 0 and states == last:
            still += 1
            if still >= 5:
                return
        else:
            still = 0
        last = states
        time.sleep(0.2)
    raise RuntimeError('did not settle')
def tasks_of(flow_name):
    con = sqlite3.connect('file:prefect_home/prefect.db?mode=ro', uri=True)
    rows = con.execute('SELECT t.name, t.state_name FROM task_run t JOIN flow_run f ON f.id = t.flow_run_id WHERE f.name = ? ORDER BY t.start_time, t.name', (flow_name,)).fetchall()
    con.close()
    return rows
'''
H_SWALLOW = H_PF_HEAD + '''
from prefect import flow
import shop
from pf_flows import fetch, clean, load
ns_bad = {'flow': flow, 'fetch': fetch, 'clean': clean, 'load': load}
exec(compile(BAD, 'nightly_bad.py', 'exec'), ns_bad)
ns_fix = {'flow': flow, 'fetch': fetch, 'clean': clean, 'load': load}
exec(compile(FIX.replace("name='nightly-orders'", "name='nightly-orders', flow_run_name='fixed-{day}'"), 'nightly_fix.py', 'exec'), ns_fix)
shop.set_faults({'2026-03-04': 99})
OUT['bad'] = ns_bad['nightly']('2026-03-04', return_state=True).name
OUT['fix'] = ns_fix['nightly']('2026-03-04', return_state=True).name
settle(2)
OUT['task_states'] = sorted({s for _, s in tasks_of('fixed-2026-03-04')} | {s for n, s in sum([tasks_of(r[0]) for r in sqlite3.connect('file:prefect_home/prefect.db?mode=ro', uri=True).execute("SELECT name FROM flow_run WHERE name != 'fixed-2026-03-04'").fetchall()], [])})
OUT['fetch_states'] = sorted(r[0] for r in sqlite3.connect('file:prefect_home/prefect.db?mode=ro', uri=True).execute("SELECT state_name FROM task_run WHERE name = 'fetch-2026-03-04'").fetchall())
done()
'''
H_MAP = H_PF_HEAD + '''
from prefect import flow, task
from prefect.utilities.annotations import unmapped
import core, shop
DAY = '2026-03-02'
@task(task_run_name='store-{store}')
def store_total(store, rows):
    return store, core.revenue([r for r in rows if r['store'] == store])
ns_bad = {'flow': flow, 'shop': shop, 'DAY': DAY, 'store_total': store_total, 'unmapped': unmapped}
exec(compile(BAD, 'fan_out_bad.py', 'exec'), ns_bad)
ns_fix = dict(ns_bad)
exec(compile(FIX, 'fan_out_fix.py', 'exec'), ns_fix)
try:
    ns_bad['fan_out']()
    OUT['bad'] = 'ran'
except Exception as e:
    OUT['bad'] = [type(e).__name__, str(e)]
totals = ns_fix['fan_out']()
OUT['fix'] = {'stores': sorted(totals), 'cents': sum(t['cents'] for t in totals.values())}
done()
'''
H_DEPLOY = H_PF_HEAD + '''
import datetime as dt
from prefect import flow
first = FIX.split('# deploy.py')[0]
seen = []
def fetch(day):
    seen.append(day)
    return []
def clean(rows, day):
    return rows, {'null_amount': 0, 'duplicates': 0}
def load(rows, day):
    return {'orders': 0}
ns = {'flow': flow, 'fetch': fetch, 'clean': clean, 'load': load}
exec(compile(first, 'pf_flows_fixed.py', 'exec'), ns)
ns['nightly']('2026-03-02')
OUT['given'] = list(seen)
OUT['has_default'] = ns['nightly'].fn.__defaults__ == (None,)
try:
    ns['nightly']()
    OUT['computed'] = seen[-1]
except Exception as e:
    OUT['computed'] = [type(e).__name__, str(e)[:120]]
OUT['today_utc'] = dt.datetime.now(dt.timezone.utc).date().isoformat()
done()
'''


def probe(name, source, bug_id):
    """One probe in its own scratch folder with the files of the project, the wrong code (bad.txt) and the fixed code (fix.txt). Returns the JSON that the probe printed."""
    work = pathlib.Path(tempfile.mkdtemp(prefix='dp-bug-')).resolve()
    try:
        for f in PROJECT.glob('*.py'):
            shutil.copy(f, work / f.name)
        (work / 'bad.txt').write_text(BUGS[bug_id]['code'], encoding='utf-8')
        (work / 'fix.txt').write_text(BUGS[bug_id]['fix'], encoding='utf-8')
        (work / 'probe.py').write_text(source, encoding='utf-8')
        env = {'PATH': '/usr/bin:/bin', 'PYTHONDONTWRITEBYTECODE': '1', 'PYTHONHASHSEED': '0', 'HOME': str(work), 'PYTHONWARNINGS': 'ignore', 'TZ': 'UTC',
               'PREFECT_SERVER_ANALYTICS_ENABLED': 'false', 'PREFECT_LOGGING_LEVEL': 'CRITICAL', 'DAGSTER_DISABLE_TELEMETRY': '1'}
        r = subprocess.run(PY + ['probe.py'], cwd=work, capture_output=True, text=True, env=env, timeout=600)
        line = [l for l in r.stdout.split('\n') if l.startswith('RESULT ')]
        expect(r.returncode == 0 and len(line) == 1, 'the probe of %s ran: %s' % (name, (r.stdout + r.stderr)[-500:]), 'bug probes run')
        return json.loads(line[0][len('RESULT '):]) if line else {}
    finally:
        shutil.rmtree(work, ignore_errors=True)


PROBES = [('fixed day', H_DAY, 'm1-bug-day'), ('cursor', H_CURSOR, 'm2-bug-cursor'), ('append load', H_LOAD, 'm3-bug-load'), ('swallowed error', H_SWALLOW, 'm4-bug-swallow'),
             ('map', H_MAP, 'm4-bug-map'), ('deployed day', H_DEPLOY, 'm5-bug-day')]
with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
    BUGRES = dict(zip([h[2] for h in PROBES], pool.map(lambda h: probe(*h), PROBES)))

r = BUGRES['m1-bug-day']
expect(r['bad_days'] == ['2026-03-02'] and r['bad_partition'] != 'ran', 'the asset with a fixed DAY returns only March 2, and it cannot be asked for another partition (%s)' % r.get('bad_partition'))
expect(r['fix_days'] == {d: [d] for d in M_DAYS}, 'the fixed asset returns the day of its partition, for each of the seven partitions')
r = BUGRES['m2-bug-cursor']
expect(r['partner_files'] == [['03-01', '03-02'], [], ['03-04'], []], 'the sensor with the highest name never asks for the late file 03-03: %r' % r['partner_files'])
expect(r['partner_files_fixed'] == [['03-01', '03-02'], [], ['03-04'], ['03-03']], 'the sensor with the set of seen files asks for the late file: %r' % r['partner_files_fixed'])
r = BUGRES['m3-bug-load']
n_day = DAYFACTS['2026-03-04']['clean']
expect(r['bad'] == {'success': True, 'attempts': 2, 'rows': 2 * n_day} and r['fix'] == {'success': True, 'attempts': 2, 'rows': n_day}, 'after one retry the load that appends holds %d rows and the load that replaces holds %d: %r' % (2 * n_day, n_day, r))
r = BUGRES['m4-bug-swallow']
expect(r['bad'] == 'Completed' and r['fix'] == 'Failed', 'the flow that catches the error ends Completed, and the flow without the try ends Failed: %r' % r)
expect(r['fetch_states'] == ['Failed', 'Failed'], 'the fetch task failed in both flows: %r' % r['fetch_states'])
r = BUGRES['m4-bug-map']
expect(r['bad'] == ['MappingLengthMismatch', map_message], 'the map over the list of stores and the list of rows fails with the recorded message: %r' % (r['bad'],))
expect(r['fix'] == {'stores': M_STORES, 'cents': DAYFACTS['2026-03-02']['cents']}, 'with unmapped the map works, and the four stores add up to the day: %r' % r['fix'])
r = BUGRES['m5-bug-day']
expect(r['given'] == ['2026-03-02'] and r['has_default'] is True, 'the fixed flow keeps its day parameter, and the day has a default of None')
expect(isinstance(r['computed'], str) and r['computed'] == (dt.date.fromisoformat(r['today_utc']) - dt.timedelta(days=1)).isoformat(), 'the fixed flow, called with no day, works out the day before the day that it runs: %r (today is %s)' % (r['computed'], r['today_utc']))


def deploy_call(code):
    """The keyword arguments of the call to .deploy(...) in a piece of code, as {name: source of the value}."""
    for node in ast.walk(ast.parse(code)):
        if isinstance(node, ast.Call) and isinstance(node.func, ast.Attribute) and node.func.attr == 'deploy':
            return {k.arg: ast.unparse(k.value) for k in node.keywords}
    return None


bad_call = deploy_call(BUGS['m5-bug-day']['code'])
fix_call = deploy_call(BUGS['m5-bug-day']['fix'])
expect(bad_call is not None and bad_call.get('parameters') == "{'day': '2026-03-02'}", 'the deployment of the bug hunt holds a day in its parameters: %r' % (bad_call,))
expect(fix_call is not None and 'parameters' not in fix_call and fix_call.get('cron') == "'0 2 * * *'", 'the fixed deployment holds the schedule and no parameters: %r' % (fix_call,))
expect(len({p[1] for p in planned}) == 1 and all(json.loads(p[1]) == {'day': '2026-03-02'} for p in planned), 'every run that the scheduler planned for the deployment with a fixed day holds that same day: %d runs' % len(planned))


# ----------------------------------------------------------------------------------------------------------------------
# 8. The numbers that a lesson types by hand
# ----------------------------------------------------------------------------------------------------------------------
stage('8 typed numbers')
# Most numbers of the lessons are written by the lesson code from the recording, so they cannot differ from it. This part finds the others: every number of two digits or more, and every one-digit number that opens
# a bold span, in the text of a string literal of js/content, js/round.js, js/widgets.js and js/config.js. The literals inside a G.expect call are left out: they are the condition and the message of a guard,
# and the learner reads neither. Each number found must be matched by an entry of the table below, and each entry says where the value comes from: the rules of the orders, a program of the project, the
# installed packages, or a scenario that the lesson makes up and says so. One-digit numbers that are not bold are not scanned: there are too many ("run 2", "mission 3", "2 retries").
JS_DIR = ROOT / 'dagster-prefect' / 'js'
DG_SRC = pathlib.Path(importlib.util.find_spec('dagster').submodule_search_locations[0])
JS_FILES = sorted((JS_DIR / 'content').glob('*.js')) + [JS_DIR / 'round.js', JS_DIR / 'widgets.js', JS_DIR / 'config.js']
JS_TEXT = {f.name: f.read_text(encoding='utf-8') for f in JS_FILES}


@functools.lru_cache(maxsize=64)
def js_literals(src):
    """Every string literal of a JavaScript source as (line, text, start, end), with the escapes decoded. Comments and regular expressions are skipped."""
    i, n, line, found = 0, len(src), 1, []
    while i < n:
        c = src[i]
        if c == '\n':
            line += 1
            i += 1
        elif src.startswith('//', i):
            while i < n and src[i] != '\n':
                i += 1
        elif src.startswith('/*', i):
            j = src.index('*/', i + 2)
            line += src.count('\n', i, j)
            i = j + 2
        elif c in '\'"`':
            quote, j, buf, first = c, i + 1, [], line
            while j < n and src[j] != quote:
                if src[j] == '\\':
                    e = src[j + 1]
                    if e == 'u' and src[j + 2] == '{':
                        k = src.index('}', j)
                        buf.append(chr(int(src[j + 3:k], 16)))
                        j = k + 1
                    elif e == 'u':
                        buf.append(chr(int(src[j + 2:j + 6], 16)))
                        j += 6
                    elif e == 'x':
                        buf.append(chr(int(src[j + 2:j + 4], 16)))
                        j += 4
                    elif e == '\n':
                        line += 1
                        j += 2
                    else:
                        buf.append({'n': '\n', 't': '\t', 'r': '\r', 'b': '\b', 'f': '\f', 'v': '\v', '0': '\0'}.get(e, e))
                        j += 2
                else:
                    if src[j] == '\n':
                        line += 1
                    buf.append(src[j])
                    j += 1
            found.append((first, ''.join(buf), i, j + 1))
            i = j + 1
        elif c == '/' and re.search(r'[(,=:\[!&|?{};]\s*$', src[max(0, i - 40):i]):
            j = i + 1
            while j < n and src[j] != '/':
                j += 2 if src[j] == '\\' else 1
            i = j + 1
        else:
            i += 1
    return found


@functools.lru_cache(maxsize=64)
def guard_literals(src):
    """The literals inside a G.expect(condition, 'message') call, as (start, end)."""
    starts = {a: b for _, _, a, b in js_literals(src)}
    out = set()
    for m in re.finditer(r'\bG\.expect\(', src):
        i, depth = m.end(), 1
        while i < len(src) and depth:
            if i in starts:
                out.add((i, starts[i]))
                i = starts[i]
                continue
            if src[i] in '([{':
                depth += 1
            elif src[i] in ')]}':
                depth -= 1
            i += 1
    return out


MASKS = [r'#[0-9A-Fa-f]{3,8}\b',                                                       # colors
         r'\b\d{8}-[A-Z]-\d{2}\b',                                                      # order ids
         r'\b\d{4}-\d{2}-\d{2}\b',                                                      # dates
         r'(?<![\d-])\d{1,2}:\d{2}(?::\d{2})?\b',                                       # clock times
         r'\b\d{2}-\d{2}\b',                                                            # month and day, as in 03-04
         r'\b[\w-]*\d[\w-]*\.(?:py|json|db|js|csv|txt|toml|yaml|yml|parquet|md)\b',     # file names
         r'\b\d+\.\d+\.\d+\b',                                                          # versions
         r'(?<![\w.])0\d\b']                                                            # names such as 05, the number of a file
NUMBER = re.compile(r'(?<![\w.])\$?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?')


def typed_numbers(files):
    """The numbers that string literals hold, outside G.expect: every number of two digits or more, and every number of one digit that opens a bold span.
    Returns (file, line, number, text, start, end, offset of the literal in the file)."""
    found = []
    for name, src in files.items():
        skip = guard_literals(src)
        for line, text, a, b in js_literals(src):
            if (a, b) in skip:
                continue
            masked = text
            for pat in MASKS:
                masked = re.sub(pat, lambda m: ' ' * len(m.group(0)), masked)
            for m in NUMBER.finditer(masked):
                digits = re.sub(r'\D', '', m.group(0))
                if len(digits) >= 2 or text[max(0, m.start() - 2):m.start()] == '**':
                    found.append((name, line, m.group(0).replace(',', ''), text, m.start(), m.end(), a))
    return found


def lab_row(failures, retries):
    """The row of pf_lab_retry for this many failed calls and this many retries."""
    return [r for r in lab_rows if r[:2] == [failures, retries]][0]


def sel_n(text):
    return str(len(selection(text)))


def ran_n(text, warm):
    return str(len(simulate(text, warm)[1]))


D2, D3, D5 = DAYFACTS['2026-03-02'], DAYFACTS['2026-03-03'], DAYFACTS['2026-03-05']
D3_FEED = {'cents': sum(r['amount_cents'] for r in m_feed('2026-03-03'))}          # the feed of day 3 as it comes, with the repeated order
MC = MINE['counts']
REPAIRS = {}
for r in LAB_ROWS:
    if r[2].startswith('repair'):
        REPAIRS.setdefault((r[0], r[1]), set()).add(int(r[2].split()[1]))
REPAIRS = {o: sorted({max(v) for (oo, b), v in REPAIRS.items() if oo == o}) for o in OUTAGES}
RETRIES_LAB = int(re.search(r'max_retries=(\d+)', F['dg_daily.py']).group(1))
RETRIES_RETRY = int(re.search(r'asset\(retry_policy=dg\.RetryPolicy\(max_retries=(\d+)\)\)\ndef raw_orders', F['dg_retry.py']).group(1))
FAULTS_RETRY = int(re.search(r'shop\.set_faults\(\{DAY: (\d+)\}\)', F['dg_retry.py']).group(1))
CHECKS_NIGHTLY = len(re.findall(r'^@dg\.asset_check', F['dg_assets.py'], re.M))


def guard_terms(file, anchor, term):
    """How many times a G.expect statement of a lesson file that holds the anchor holds the term."""
    hits = [l for l in JS_TEXT[file].split('\n') if anchor in l and l.strip().startswith('G.expect(')]
    return [str(hits[0].count(term))] if len(hits) == 1 else ['no guard']


def delay_list_ok():
    """task(retries=3, retry_delay_seconds=[10, 60, 300]) is accepted, the engine takes the delay of retry k from the list and repeats the last one, and a jitter factor exists."""
    engine = (PF_SRC / 'task_engine.py').read_text(encoding='utf-8')
    tasks_src = (PF_SRC / 'tasks.py').read_text(encoding='utf-8')
    return (re.search(r'self\.task\.retry_delay_seconds\[\s*min\(self\.retries, len\(self\.task\.retry_delay_seconds\) - 1\)\s*\]', engine) is not None
            and 'clamped_poisson_interval(' in engine and 'retry_jitter_factor' in tasks_src and re.search(r'retry_delay_seconds:\s*Union\[\s*float, int, list\[float\]', tasks_src) is not None)


def sensors_interval():
    return sorted(set(re.findall(r'minimum_interval_seconds=(\d+)', F['dg_daily.py'])))


ENTRIES = []


def entry(file, rx, kind, want):
    """kind: 'rules' (worked out from the rules of the orders or from a model in this file), 'project' (a program or a file of the project), 'package' (a package that is installed), 'text' (a text that a program printed),
    'scenario' (a number that the lesson makes up and says so). `want` returns the text of each group of the regex, in order; for a scenario it is the reason."""
    ENTRIES.append((file, re.compile(rx), kind, want))


code_503 = lambda: ['503'] if 'partner API returned 503' in F['shop.py'] and sum(1 for e in re.findall(r'raise SourceDown\(.*503', F['shop.py'])) >= 2 else ['no 503']
entry('*', r'(?<![\d,.])(503)(?![\d,])', 'project', lambda: code_503())
entry('00-start.js', r'Day 3 has \*\*(31)\*\* rows in the feed and \*\*(30)\*\* after cleaning', 'rules', lambda: [str(D3['feed']), str(D3['clean'])])
entry('00-start.js', r'Day 5 has \*\*(29)\*\*', 'rules', lambda: [str(D5['clean'])])
entry('01-assets.js', r'Each of the \*\*(7)\*\* steps', 'project', lambda: [str(len(MC['dg_materialize']['steps']))])
entry('01-assets.js', r'The \*\*(6)\*\* assets also have', 'project', lambda: [str(len(DEPS))])
entry('01-assets.js', r'\*\*(0)\*\* with no amount and \*\*(0)\*\* repeated', 'rules', lambda: [str(D2['nulls']), str(D2['dups'])])
entry('01-assets.js', r'`clean_orders` runs \*\*(1)\*\* asset\. `clean_orders\*` adds everything after it: \*\*(3)\*\*\. `\*clean_orders` adds everything before it: \*\*(2)\*\*\. `\*clean_orders\*` does both: \*\*(4)\*\*',
      'project', lambda: [sel_n('clean_orders'), sel_n('clean_orders*'), sel_n('*clean_orders'), sel_n('*clean_orders*')])
entry('01-assets.js', r'`raw_orders\*` ran \*\*(2)\*\* assets', 'project', lambda: [ran_n('raw_orders*', False)])
entry('01-assets.js', r'`\*daily_revenue` \*\*succeeded\*\* and ran \*\*(5)\*\* assets', 'project', lambda: [ran_n('*daily_revenue', False)])
entry('01-assets.js', r'\*\*(4)\*\* assets ran, and \*\*(3)\*\* were needed', 'project', lambda: [sel_n('*clean_orders*'), sel_n('clean_orders*')])
entry('01-assets.js', r'which ran \*\*(5)\*\* assets in the recording', 'project', lambda: [ran_n('*daily_revenue', False)])
entry('01-assets.js', r'there are \*\*(7)\*\* of them and only \*\*(6)\*\* materializations', 'project', lambda: [str(len(MC['dg_materialize']['steps'])), str(len(DEPS))])
entry('01-assets.js', r'`clean_orders\*` reruns \*\*(3)\*\* assets, `revenue_report` alone reruns \*\*(1)\*\*', 'project', lambda: [sel_n('clean_orders*'), sel_n('revenue_report')])
entry('01-assets.js', r'with \*\*(0)\*\* assets run', 'project', lambda: [ran_n('daily_revenue', False)])
entry('01-assets.js', r'The nightly job is \*\*(6)\*\* assets and \*\*(1)\*\* check', 'project', lambda: [str(len(DEPS)), str(CHECKS_NIGHTLY)])
entry('01-assets.js', r'`clean_orders\*` rebuilt \*\*(3)\*\* assets on a warm instance', 'project', lambda: [ran_n('clean_orders*', True)])
entry('02-time.js', r'would have cost \*\*(7)\*\* runs', 'rules', lambda: [str(len(M_DAYS))])
entry('02-time.js', r'\*\*(6) of (7)\*\* partitions were materialized', 'project', lambda: [str(MC['dg_partitions']['after_backfill']), str(MC['dg_partitions']['of'])])
entry('02-time.js', r'It costs \*\*(7)\*\* runs', 'rules', lambda: [str(len(M_DAYS))])
entry('02-time.js', r'needed \*\*(2)\*\* repair runs', 'project', lambda: [str(REPAIRS[8][0])] if len(REPAIRS[8]) == 1 else ['the cases differ'])
entry('02-time.js', r'Each run makes \*\*(3)\*\* attempts', 'project', lambda: [str(RETRIES_LAB + 1)])
entry('02-time.js', r'\*\*(288)\*\* times a day', 'rules', lambda: [str(24 * 60 // 5)])
entry('02-time.js', r'interval of both sensors in the file is (30) seconds', 'project', lambda: [sensors_interval()[0]] if sensors_interval() == ['30'] and len(re.findall(r'@dg\.sensor\(', F['dg_daily.py'])) == 2 else ['not 30'])
entry('03-trust.js', r'\*\*(1) blocking asset check failed with ERROR', 'text', lambda: ['1'] if '1 blocking asset check failed with ERROR' in RUNS['dg_checks'].raw else ['absent'])
entry('03-trust.js', r'up to \*\*(2)\*\* more times\. That makes at most \*\*(3)\*\* attempts', 'project', lambda: [str(RETRIES_RETRY), str(RETRIES_RETRY + 1)])
entry('03-trust.js', r'fails the first \*\*(2)\*\* calls for March 4', 'project', lambda: [str(FAULTS_RETRY)])
entry('03-trust.js', r'shows \*\*(2)\*\* `STEP_UP_FOR_RETRY` events', 'project', lambda: [str(MC['dg_retry']['failed_attempts'])])
entry('03-trust.js', r'The function ran \*\*(3)\*\* times, and the instance counts \*\*(1)\*\* run', 'project', lambda: [str(MC['dg_retry']['failed_attempts'] + 1), '1'])
entry('03-trust.js', r'after \*\*(2)\*\* attempts', 'project', lambda: [str(MC['dg_retry']['append']['attempts'])] if MC['dg_retry']['append']['attempts'] == MC['dg_retry']['replace']['attempts'] else ['they differ'])
entry('03-trust.js', r'Each of the two files ends with \*\*(1)\*\* row in `daily_revenue`', 'project', lambda: ['1'] if "fetchone()[0] == 1" in F['dg_test.py'] else ['not 1'])
entry('03-trust.js', r'the instance counted \*\*(1)\*\* run', 'project', lambda: ['1'])
entry('03-trust.js', r'third attempt: \*\*(1)\*\* run', 'project', lambda: ['1'])
entry('03-trust.js', r'the report says (\$163\.00) and the till says (\$160\.00)', 'rules', lambda: [m_dollars(D3_FEED['cents']), m_dollars(D3['truth_cents'])])
entry('03-trust.js', r'within (40) percent of last week', 'scenario', lambda: 'a rule of the nightly job that the scene describes: the scene makes it up')
entry('03-trust.js', r'less than (26) hours old', 'scenario', lambda: 'a rule of the nightly job that the scene describes: the scene makes it up')
entry('03-trust.js', r'with (55) percent more orders', 'scenario', lambda: 'a busy day of the scene')
entry('03-trust.js', r'a (40) percent change', 'scenario', lambda: 'the threshold of the scene')
entry('04-flows.js', r'The API fails \*\*(3)\*\* calls in a row', 'project', lambda: ['3'] if (lab_row(3, 2)[2], lab_row(3, 2)[4]) == ('Failed', 3) else ['not 3'])
entry('04-flows.js', r'\*\*Failed\*\*, and the task has \*\*(1)\*\* run', 'project', lambda: [str(lab_row(1, 0)[4])])
entry('04-flows.js', r'\*\*Completed\*\*, and the task has \*\*(4)\*\* runs', 'project', lambda: [str(max(r[4] for r in lab_rows if r[1] == 2) + 1)])
entry('04-flows.js', r'The retries of `fetch` are \*\*(0)\*\*', 'project', lambda: ['0'] if re.search(r"@task\(task_run_name='fetch-\{day\}'\)\ndef fetch", F['pf_swallow.py']) else ['not 0'])
entry('04-flows.js', r'`retries=2` allows \*\*(2)\*\* extra attempts, so a task makes at most \*\*(3)\*\*', 'project', lambda: ['2', '3'] if lab_row(3, 2)[4] == 3 else ['no'])
entry('04-flows.js', r'\*\*March (5), (6) and (7)\*\* ran after it', 'rules', lambda: [str(int(d[8:])) for d in M_DAYS[4:]])
entry('04-flows.js', r'walks through the (30) rows', 'rules', lambda: [str(D2['clean'])])
entry('04-flows.js', r'lasted (80) minutes', 'scenario', lambda: 'the length of the outage in the scene')
entry('04-flows.js', r'\[(10), 60, 300\]', 'package', lambda: ['10'] if delay_list_ok() else ['no'])
entry('04-flows.js', r'\[10, (60), 300\]', 'package', lambda: ['60'] if delay_list_ok() else ['no'])
entry('04-flows.js', r'\[10, 60, (300)\]', 'package', lambda: ['300'] if delay_list_ok() else ['no'])
entry('05-running.js', r'takes (12) minutes', 'scenario', lambda: 'the run time of the flow in the scene')
entry('05-running.js', r'one (12) minute job', 'scenario', lambda: 'the run time of the flow in the scene')
entry('06-choose.js', r'All \*\*(8)\*\* numbers are', 'project', lambda: guard_terms('06-choose.js', 'P2.cents === 16000', '=== 16000'))
entry('06-choose.js', r'Scheduled (15) minutes after', 'scenario', lambda: 'a threshold of the alert in the scene')
entry('06-choose.js', r'(25) jobs', 'scenario', lambda: 'the size of the team in the scene')
entry('06-choose.js', r'(100) DAGs', 'scenario', lambda: 'a platform team in the scene')
entry('06-choose.js', r'(120) (?:Airflow DAGs|DAGs|jobs)', 'scenario', lambda: 'the size of Brewline in the scene')
entry('06-choose.js', r'started (30) minutes after', 'scenario', lambda: 'a threshold of the alert in the scene')
entry('06-choose.js', r'(50,000)', 'scenario', lambda: 'the size of an inbox in the scale example')
entry('06-choose.js', r'less than (24) hours old', 'package', lambda: ['24'] if re.search(r'MAX_TIME_TO_RESUME_TICK_SECONDS = 60 \* 60 \* 24', (DG_SRC / '_daemon' / 'sensor.py').read_text(encoding='utf-8')) else ['no'])

STORY_TIMES = {'01:50', '02:01', '03:10', '04:00', '05:00', '07:50', '08:00', '08:15', '09:00', '09:10', '09:20', '09:40', '10:05', '23:10'}
VALID_DATES = set(M_DAYS) | {'2026-03-08', REAL['meta']['recorded_on']} | set(re.findall(r'"recorded_on": "(\d{4}-\d\d-\d\d)"', JS_TEXT['round.js']))
ORDER_IDS = {r['order_id'] for d in M_DAYS for r in m_feed(d)}
VERSIONS = {REAL['meta']['dagster'], REAL['meta']['prefect'], REAL['meta']['python']}


def number_problems(files):
    """Every number that a lesson types and no entry names, every value that an entry names wrongly, and every entry that no lesson uses."""
    out, covered, used = [], {}, [0] * len(ENTRIES)
    for i, (efile, rx, kind, want) in enumerate(ENTRIES):
        for name, src in files.items():
            if efile not in ('*', name):
                continue
            skip = guard_literals(src)
            for line, text, a, b in js_literals(src):
                if (a, b) in skip:
                    continue
                for m in rx.finditer(text):
                    used[i] += 1
                    for g in range(1, rx.groups + 1):
                        covered.setdefault((name, a, m.start(g), m.end(g)), set()).add(i)
                    if kind != 'scenario':
                        got, exp = [m.group(g).replace(',', '') for g in range(1, rx.groups + 1)], want()
                        if got != exp:
                            out.append('%s line %d: the lesson says %s and %s says %s' % (name, line, got, {'rules': 'the rules of the orders', 'project': 'the project', 'package': 'the installed packages', 'text': 'the printed text'}[kind], exp))
    for name, line, num, text, s, e, a in typed_numbers(files):
        owners = set().union(*[idx for (n2, a2, s2, e2), idx in covered.items() if n2 == name and a2 == a and s2 <= s and e <= e2] or [set()])
        if not owners:
            out.append('%s line %d: the number %s is typed by hand and no entry names it: ...%s...' % (name, line, num, text[max(0, s - 40):e + 30].replace('\n', ' ')))
        elif len(owners) > 1:
            out.append('%s line %d: the number %s is named by %d entries' % (name, line, num, len(owners)))
    for i, u in enumerate(used):
        if not u:
            out.append('no lesson uses the entry %s %s' % (ENTRIES[i][0], ENTRIES[i][1].pattern[:60]))
    return out


def other_problems(files):
    """Dates, order ids, versions and clock times that a lesson types must be real: a day of the orders, an order of the feed, a version that was recorded, a time that the schedule or a scene gives."""
    out = []
    for name, src in files.items():
        for line, text, a, b in js_literals(src):
            for d in re.findall(r'(?<![\d-])\d{4}-\d{2}-\d{2}(?![\d-])', text):
                if d not in VALID_DATES:
                    out.append('%s line %d: the date %s is not a day of the orders or of a recording' % (name, line, d))
            for i in re.findall(r'\b\d{8}-[A-Z]-\d{2}\b', text):
                if i not in ORDER_IDS:
                    out.append('%s line %d: the order id %s is not in the feed' % (name, line, i))
            for v in re.findall(r'(?<![\w.])\d+\.\d+\.\d+(?![\w.])', text):
                if v not in VERSIONS:
                    out.append('%s line %d: the version %s was not recorded' % (name, line, v))
            for t in re.findall(r'(?<![\d:-])\d{1,2}:\d{2}(?::\d{2})?(?![\d:])', text):
                if t not in STORY_TIMES and t != '02:00':
                    out.append('%s line %d: the time %s is neither the schedule nor a time of a scene' % (name, line, t))
    return out


found_numbers = typed_numbers(JS_TEXT)
for line in number_problems(JS_TEXT):
    expect(False, line, 'typed numbers')
for line in other_problems(JS_TEXT):
    expect(False, line, 'typed numbers')
expect(len(found_numbers) >= 60, 'the scan finds the typed numbers of the lessons: %d' % len(found_numbers))
expect(MC['dg_retry']['failed_attempts'] == FAULTS_RETRY and RETRIES_RETRY == 2 and RETRIES_LAB == 2, 'the retry lab and the retry program have max_retries 2, and the fault file of dg_retry holds 2 failures')
expect(code_503() == ['503'], 'shop.py raises SourceDown with the status 503, in fetch and in confirm')
expect(delay_list_ok(), 'Prefect takes a list of retry delays, picks the delay of retry k from it, repeats the last one, and knows a jitter factor')
expect([r[:2] for r in lab_rows if r[4] > r[1] + 1] == [], 'the retry lab never ran a task more often than 1 plus its retries')
expect(set(REPAIRS) == {2, 3, 5, 8} and REPAIRS[3] == [1] and REPAIRS[8] == [2], 'the backfill lab needed 1 repair for an outage of 3 calls, and 2 for 8: %r' % REPAIRS)
expect(MC['pf_deploy']['cron'] == '0 2 * * *' and MC['dg_cli']['cron'] == '0 2 * * *', 'the schedule of both tools runs at 02:00')


# ---- controls: a number that a lesson types must be found, one that a lesson reads from the recording must not ----
def with_added(name, extra):
    return dict(JS_TEXT, **{name: JS_TEXT[name] + '\n' + extra + '\n'})


def replaced(name, old, new):
    assert JS_TEXT[name].count(old) == 1, (name, old, JS_TEXT[name].count(old))
    return dict(JS_TEXT, **{name: JS_TEXT[name].replace(old, new)})


def when_item(container, key, value):
    """The problems of the scan while one value of the model is another one. The value is put back."""
    old = container[key]
    container[key] = value
    try:
        return number_problems(JS_TEXT)
    finally:
        container[key] = old


def when_global(name, value):
    old = globals()[name]
    globals()[name] = value
    try:
        return number_problems(JS_TEXT)
    finally:
        globals()[name] = old


control('the lessons have no number that no entry names', lambda: number_problems(JS_TEXT) == [] and other_problems(JS_TEXT) == [])
control('a number of four digits that a lesson types is found', lambda: any('the number 4242 ' in p for p in number_problems(with_added('06-choose.js', "var X = 'We ran 4242 files.';"))))
control('a number of two digits that a lesson types is found', lambda: any('the number 77 ' in p for p in number_problems(with_added('01-assets.js', "var X = 'It took 77 runs.';"))))
control('a one-digit number that opens a bold span is found', lambda: any('the number 9 ' in p for p in number_problems(with_added('02-time.js', "var X = 'It makes **9** runs.';"))))
control('a number with a comma and a dollar sign is found', lambda: any('the number $1234 ' in p for p in number_problems(with_added('03-trust.js', "var X = 'It cost $1,234 in total.';"))))
control('a number after a new line is found', lambda: any('the number 4545 ' in p for p in number_problems(with_added('02-time.js', "var X = 'line one\\n4545 rows';"))))
control('a regular expression with a quote does not hide the next literal', lambda: any('the number 4646 ' in p for p in number_problems(with_added('02-time.js', "var R = /['\"]/.test(x); var X = 'We ran 4646 files.';"))))
control('a number in a comment, in code or in a guard is not a typed number', lambda: number_problems(with_added('06-choose.js', "// 777 in a comment\nvar Z = 888 + 999;\nG.expect(Z === 1111, 'a guard says 5555 rows');")) == [])
control('a date, a time, an order id, a version, a file name and a color are not numbers', lambda: number_problems(with_added('06-choose.js', "var W = 'On 2026-03-04 at 02:00 the file orders_2026-03-04.json, order 20260303-A-02, Dagster 1.13.34, day 03-04, file 05 and #1D4ED8.';")) == [])
control('a lesson that types another number than the entry is found (the day of the feed)', lambda: any('the number 32 ' in p for p in number_problems(replaced('00-start.js', '**31** rows in the feed', '**32** rows in the feed'))))
control('a lesson that types another count of assets is found', lambda: any('the number 5 ' in p and '01-assets.js' in p for p in number_problems(replaced('01-assets.js', '`raw_orders*` ran **2** assets', '`raw_orders*` ran **5** assets'))))
control('a lesson that types another status is found', lambda: any('the number 504 ' in p for p in number_problems(replaced('00-start.js', 'can answer **503** for a while', 'can answer **504** for a while'))))
control('a lesson that types another day is found', lambda: any('04-flows.js' in p for p in number_problems(replaced('04-flows.js', '**March 5, 6 and 7** ran after it', '**March 5, 6 and 8** ran after it'))))
control('a scenario number that a lesson changes needs a new entry', lambda: any('the number 15 ' in p for p in number_problems(replaced('05-running.js', 'takes 12 minutes', 'takes 15 minutes'))))
control('an entry that no lesson uses is reported', lambda: any('no lesson uses' in p for p in number_problems(dict(JS_TEXT, **{'06-choose.js': ''}))))
control('a value of the rules that changes is found (the rows of day 3)', lambda: any("says ['32', '30']" in p for p in when_item(D3, 'feed', 32)))
control('a value of the rules that changes is found (the cents of the feed of day 3)', lambda: any("says ['$164.00', '$160.00']" in p for p in when_item(D3_FEED, 'cents', 16400)))
control('a value of the rules that changes is found (the clean rows of day 5)', lambda: any("says ['30']" in p for p in when_item(D5, 'clean', 30)))
control('a value of a program that changes is found (the failed attempts of the retry)', lambda: any('03-trust.js' in p for p in when_item(MC['dg_retry'], 'failed_attempts', 3)))
control('a value of a program that changes is found (the partitions after the backfill)', lambda: any("says ['5', '7']" in p for p in when_item(MC['dg_partitions'], 'after_backfill', 5)))
control('a value of the model of the selection that changes is found', lambda: any('01-assets.js' in p for p in when_global('DEPS', dict(DEPS, daily_revenue=['clean_orders']))))
control('a source fact that fails is found (the Prefect list of delays)', lambda: any('04-flows.js' in p for p in when_global('delay_list_ok', lambda: False)))
control('a source fact that fails is found (the status of the partner API)', lambda: any('the lesson says' in p and "['503']" in p for p in when_global('code_503', lambda: ['no 503'])))
control('a printed text that lacks the message is found', lambda: any('03-trust.js' in p for p in when_item(RUNS['dg_checks'].__dict__, 'raw', 'nothing')))
control('an entry that no lesson uses is reported when a lesson changes the sentence', lambda: any('no lesson uses' in p for p in number_problems(replaced('03-trust.js', 'within 40 percent of last week', 'within 41 percent of last week'))))
control('a date that is not a day of the orders is found', lambda: any('2026-04-15' in p for p in other_problems(with_added('06-choose.js', "var X = 'On 2026-04-15 the file came.';"))))
control('an order id that is not in the feed is found', lambda: any('20260303-A-77' in p for p in other_problems(with_added('06-choose.js', "var X = 'Order 20260303-A-77 was repeated.';"))))
control('a version that was not recorded is found', lambda: any('1.13.35' in p for p in other_problems(with_added('06-choose.js', "var X = 'Dagster 1.13.35 ran.';"))))
control('a clock time that no scene gives is found', lambda: any('13:37' in p for p in other_problems(with_added('06-choose.js', "var X = 'It broke at 13:37.';"))))
control('the order id, the dates, the versions and the times of the lessons are real', lambda: other_problems(JS_TEXT) == [] and len(re.findall(r'\b\d{8}-[A-Z]-\d{2}\b', JS_TEXT['06-choose.js'])) == 1)


# ----------------------------------------------------------------------------------------------------------------------
# 9. The other checks of the course, run with this Python: the verifier of the sensor round, the lint, and the recording again
# ----------------------------------------------------------------------------------------------------------------------
stage('9 the other checks')
OTHER = []


def run_tool(label, cmd, timeout):
    r = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True, timeout=timeout)
    return r.returncode, r.stdout + r.stderr


if args.skip_round:
    skipped.append('verify_round.py (--skip-round)')
else:
    code, text = run_tool('verify_round', PY + [str(HERE / 'verify_round.py')] + (['--recapture'] if args.recapture else []), 1800)
    m = re.search(r'verify_round: all checks passed \((\d+) checks, (\d+) controls\)', text)
    expect(code == 0 and m is not None, 'verify_round.py passes: %s' % text[-400:], 'tools run')
    if m:
        OTHER.append('verify_round.py: %s checks, %s controls' % m.groups())
code, text = run_tool('lint', ['node', 'dev/lint-content.js', 'dagster-prefect'], 600)
m = re.search(r'scenes: (\d+) ', text)
expect(code == 0 and 'lint clean' in text and m is not None, 'the lint of the course is clean: %s' % text[-400:], 'tools run')
if m:
    OTHER.append('lint: %s scenes' % m.group(1))
    expect(int(m.group(1)) == len(DUMP['scenes']), 'the lint and the dump count the same scenes: %s and %d' % (m.group(1), len(DUMP['scenes'])))
if args.recapture:
    work = pathlib.Path(tempfile.mkdtemp(prefix='dp-recapture-')).resolve()
    try:
        code, text = run_tool('capture', PY + [str(HERE / 'capture_dp.py'), '--out', str(work / 'real.js')], 3600)
        expect(code == 0, 'capture_dp.py ran to the end: %s' % text[-400:], 'tools run')
        if code == 0:
            fresh, kept = load_real(work / 'real.js'), copy.deepcopy(REAL)
            for doc in (fresh, kept):
                doc['meta'].pop('recorded_on')
            d = first_diff(fresh, kept)
            expect(d is None, 'the recording made again is the recording of js/real.js (the day of the recording left out); the first difference is at %s' % d, 'tools run')
            OTHER.append('recording made again: identical')
    finally:
        shutil.rmtree(work, ignore_errors=True)
else:
    skipped.append('the recording made again (use --recapture: about 2 minutes)')


# ---- SUMMARY ---------------------------------------------------------------------------------------------------------
# Some counters say how much was read or run, not how many things were compared. They are shown, and they are not added to the checks.
INFO = ('tools run', 'programs run', 'python files parsed', 'python snippets parsed', 'recorded items compared', 'replay lines', 'whole files on a code screen', 'bug probes run')
n_checks = sum(v for k, v in counts.items() if k not in INFO and k != 'controls')
print('checked: %d checks and %d controls. Read or run: %s  (%d seconds)' % (n_checks, counts.get('controls', 0), ', '.join('%d %s' % (counts[k], k) for k in INFO if k in counts), time.time() - T0))
if skipped:
    print('NOT CHECKED: ' + '; '.join(skipped))
if problems:
    print('%d PROBLEM(S)' % len(problems))
    sys.exit(1)
print('verify_dp: all checks passed (%d checks, %d controls)%s' % (n_checks, counts.get('controls', 0), ('; not run: ' + ', '.join(skipped)) if skipped else ''))
if OTHER:
    print('and: ' + '; '.join(OTHER))
