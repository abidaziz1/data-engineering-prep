#!/usr/bin/env python3
"""Check the code and the recorded output of the system design course, with code that is not the code of the recording.

 1. The files of the recording are the files of system-design/verify/project, every code screen shows a piece of the file that it names, and every command of a replay is one of the programs.
 2. Every Python file is parsed by Python, and every SQL snippet of the lessons by DuckDB.
 3. The made-up events are made again by events.py (the generator is the data source, so this file does not copy it). Everything else is worked out again in plain Python: the counts of every event type, the
    busiest second, minute, five minutes and hour, the late events, the capacity ladder (with fractions), the queue of every consumer, the crash schedules, the windows of every strategy, the
    layouts, the erasure of one user, the row groups of a sorted file, the skew of every key that is not hashed, the backfill counts, the three versions of the feature, the volume
    check of mission 5 and the store alerts of mission 6.
 4. The bytes of CSV and JSON lines are counted again with plain Python. The bytes of Parquet, Avro and gzip files are not: they belong to the writers of DuckDB and fastavro. For those this file checks
    what must hold between them (a column of zstd is smaller than snappy, the shares add up, the ladder is built from the per-event bytes) and --recapture makes the whole recording again.
 5. The code that a lesson calls wrong is run as it is, and so is its fix: the consumer count, the window query, the partition column (on the events of two days, because one folder for each user of the
    30 days takes two minutes to write), the commit order (on a fake broker with a crash at every point), the volume floor, the merge (on random deliveries, in DuckDB) and the feature join.
 6. The coding rounds. size_it is run on the examples of the lesson and on random inputs against exact fractions. The consumer round of mission 4 is checked by verify_round.py, which runs with this
    Python: a second model of the consumers without SQLite, the lab of mission 4 compared with that model at every crash point, the checker run as a learner runs it, and controls.
    The bill of mission 5 is worked out again with the prices of the lab.
 7. The numbers that the lessons write by hand: every number of two digits or more in the text is a recorded number (as it is, rounded, or in other units), a number that this file works out,
    or one of two made-up examples (the 500 events a second of a consumer, an order number). A control types a number into a lesson and the scan must find it.
 8. Every table, count and text that this file worked out is compared with the recording, and then the controls: one value of the recording is changed at a time, and this file must find every change.
 9. The lint of the course (dev/lint-content.js).
10. With --recapture the whole recording is made again on this machine and compared with js/real.js. The only allowance is the date.

What this cannot show: how Kafka, Kinesis, Pub/Sub, Flink, Spark, Iceberg, Delta, a serving store, a feature store or a cloud warehouse behave. Those screens carry the "From documentation" tag.
DuckDB's hash() decides the hashed rows of skew.py, so this file uses it too for those six rows, on rows that it wrote itself. The bytes of Parquet, Avro and gzip files are checked only by --recapture.

Run:   sd-env/bin/python system-design/verify/verify_system_design.py [--recapture] [--verbose]
Needs: see system-design/verify/requirements.txt (duckdb, fastavro) and Node 20 or newer for the lint and the dump. A check whose tool is missing says so and stops.
Setup: python3 -m venv sd-env && sd-env/bin/pip install -r system-design/verify/requirements.txt
"""
import argparse
import ast
import bisect
import collections
import datetime as dt
import itertools
import json
import math
import os
import pathlib
import random
import re
import statistics
import subprocess
import sys
import tempfile
import time
from fractions import Fraction

sys.dont_write_bytecode = True
HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent.parent
PROJECT = HERE / 'project'
sys.path.insert(0, str(PROJECT))

ap = argparse.ArgumentParser()
ap.add_argument('--recapture', action='store_true', help='record everything again on this machine and compare with js/real.js')
ap.add_argument('--verbose', '-v', action='store_true')
args = ap.parse_args()

problems, counts = [], {}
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


def load_real(path):
    txt = pathlib.Path(path).read_text()
    return json.loads(txt[txt.index('LAB.real = ') + len('LAB.real = '):].rstrip().rstrip(';'))


def runp(cmd, **kw):
    env = dict(os.environ, PYTHONDONTWRITEBYTECODE='1', PYTHONUTF8='1')
    return subprocess.run([str(c) for c in cmd], capture_output=True, text=True, env=env, **kw)


try:
    import duckdb
    import fastavro  # noqa: F401  (the recording needs it; this file only checks that it is installed)
except Exception as e:        # noqa: BLE001
    print('PROBLEM: a tool is missing: %s. Install system-design/verify/requirements.txt.' % e)
    sys.exit(1)
import events as ev           # noqa: E402

REAL = load_real(ROOT / 'system-design' / 'js' / 'real.js')


def load_round(path):
    txt = pathlib.Path(path).read_text()
    return json.loads(txt[txt.index('LAB.round = ') + len('LAB.round = '):].rstrip().rstrip(';'))


ROUND = load_round(ROOT / 'system-design' / 'js' / 'round.js')
r = runp(['node', HERE / 'dump_sd.js'], cwd=ROOT)
if r.returncode:
    print('PROBLEM: the course does not load: ' + (r.stdout + r.stderr)[-600:])
    sys.exit(1)
DUMP = json.loads(r.stdout)
F = REAL['files']
RC, RT, RX = REAL['counts'], REAL['tables'], REAL['text']
PY = [sys.executable, '-X', 'utf8']
EPOCH = dt.datetime(1970, 1, 1)


def f(x, d):
    """A number as the programs print it: '%.1f' % x, read back as a float."""
    return float('%.*f' % (d, x))


def secs(t):
    return int((t - EPOCH).total_seconds())


# ----------------------------------------------------------------------------------------------------------------------
# 1. The files, the code screens and the commands
# ----------------------------------------------------------------------------------------------------------------------
stage('1. The files, the code screens and the commands')
disk = {p.name: p.read_text() for p in sorted(PROJECT.glob('*.py'))}
expect(set(disk) == set(F), 'the recording holds the files of verify/project and no others: %s' % sorted(set(disk) ^ set(F)), 'files')
for k in sorted(set(disk) & set(F)):
    expect(disk[k] == F[k], 'the recorded file %s is the file on disk' % k, 'files')
shown = set()
for sc in DUMP['code']:
    if sc['type'] == 'code' and sc['file'] in F:
        shown.add(sc['file'])
        expect(sc['code'].rstrip('\n') in F[sc['file']], 'code screen %s shows a piece of %s that ran' % (sc['id'], sc['file']), 'code screens')
expect({'formats.py', 'windows.py', 'layout.py', 'semantics.py', 'volume.py', 'stores.py'} <= shown, 'the lessons show the six programs that carry a lesson: %s' % sorted(shown), 'code screens')
PROGRAMS = {'events': 'events.py', 'traffic': 'traffic.py', 'formats': 'formats.py', 'backlog': 'backlog.py', 'windows': 'windows.py', 'layout': 'layout.py', 'skew': 'skew.py',
            'semantics': 'semantics.py', 'backfill': 'backfill.py', 'features': 'features.py', 'volume': 'volume.py', 'stores': 'stores.py'}
for k, text in RX.items():
    stem = k.split('.')[0]
    if stem in PROGRAMS and k.endswith('.run'):
        expect(text.split('\n')[0].startswith('python ' + PROGRAMS[stem]), 'the replay %s starts with the command of its program: %s' % (k, text.split('\n')[0]), 'commands')
for c in DUMP['commands']:
    if c['id'] == 'm4-ch-run':
        expect(c['cmd'] == 'python system-design/verify/check_round.py my_consumer.py' and (HERE / 'check_round.py').is_file(), 'the command of %s is the checker of the coding round, and the file is in the repository: %s' % (c['id'], c['cmd']), 'commands')
        continue
    ok = re.match(r'^python (\w+\.py)( \| grep "[^"]+")?( +# .*)?$', c['cmd']) is not None
    expect(ok, 'the command of %s is a program of the project, perhaps with a grep: %s' % (c['id'], c['cmd']), 'commands')
    for fn in re.findall(r'\b(\w+\.py)\b', c['cmd']):
        expect(fn in F, 'the command of %s names %s, which is a file of the project' % (c['id'], fn), 'commands')
expect(len(PROGRAMS) == RC['recorded']['programs'] == len(F) == 12, 'twelve programs were recorded', 'files')

# ----------------------------------------------------------------------------------------------------------------------
# 2. Syntax
# ----------------------------------------------------------------------------------------------------------------------
stage('2. Syntax')
for name, text in F.items():
    try:
        ast.parse(text)
        counts['syntax'] = counts.get('syntax', 0) + 1
    except SyntaxError as e:
        bad('%s does not parse: %s' % (name, e))
for sc in DUMP['code']:
    if sc['lang'] == 'python' and sc['type'] in ('bug', 'fix', 'starter', 'sol') and sc['file'] not in F:
        try:
            ast.parse(sc['code'])
            counts['syntax'] = counts.get('syntax', 0) + 1
        except SyntaxError as e:
            bad('the Python of %s does not parse: %s' % (sc['id'], e))
    if sc['lang'] == 'sql':
        try:
            duckdb.extract_statements(sc['code'])
            counts['syntax'] = counts.get('syntax', 0) + 1
        except Exception as e:      # noqa: BLE001
            bad('the SQL of %s does not parse in DuckDB: %s' % (sc['id'], str(e)[:200]))

# ----------------------------------------------------------------------------------------------------------------------
# 3. The events, made again by the generator, and everything that is counted from them
# ----------------------------------------------------------------------------------------------------------------------
stage('3. The events')
E = ev.make_events()                                                     # the sample: 30 days, 3,600 sessions a day
_days, _spd = ev.DAYS, ev.SESSIONS_PER_DAY
ev.DAYS, ev.SESSIONS_PER_DAY = 1, 30 * ev.SESSIONS_PER_DAY               # one day at the size of today: 30 times the sessions, the same rules
TD = ev.make_events()
ev.DAYS, ev.SESSIONS_PER_DAY = _days, _spd
N = len(E)
START = ev.START
MINE = {'tables': {}, 'counts': {}, 'text': {}}                          # what this file worked out. The comparison with the recording is made at the end, so that the controls can repeat it.
# a table that is only partly worked out here: the columns that are not worked out are listed, and the controls change only worked out cells
PARTIAL = {}


def put(name, rows, skip_cols=()):
    MINE['tables'][name] = rows
    if skip_cols:
        PARTIAL[name] = set(skip_cols)


users = {e['user_id'] for e in E}
sessions = {e['session_id'] for e in E}
by_type = collections.Counter(e['event_type'] for e in E)
MINE['counts']['events'] = {'events': N, 'users': len(users), 'sessions': len(sessions), 'days': len({e['ts'].date() for e in E}), 'seed': ev.SEED, 'sessions_per_day': ev.SESSIONS_PER_DAY,
                            'start': str(START.date()), 'per_session': f(N / len(sessions), 1), 'stores': ev.STORES, 'skus': len(ev.SKUS), 'event_kinds': len(by_type), 'columns': len(ev.COLUMNS),
                            'column_names': ev.COLUMNS}
put('events.types', [[k, v, f(100 * v / N, 1)] for k, v in sorted(by_type.items(), key=lambda kv: (-kv[1], kv[0]))])
expect(by_type['app_open'] == len(sessions) and all(e['received_at'] >= e['ts'].replace(microsecond=0) for e in E), 'every session starts with one app_open and no event arrives before it happened', 'events')
expect(all(E[i]['received_at'] <= E[i + 1]['received_at'] for i in range(N - 1)), 'the events are in the order of arrival', 'events')
expect(all((e['event_type'] == 'order_placed') == (e['amount_cents'] is not None) for e in E) and all(e['store_id'] is not None for e in E if e['event_type'] in ('store_select', 'checkout_start', 'order_placed')),
       'an order has an amount and a store, and only an order has an amount', 'events')


def as_json(e):
    return {c: (str(e[c]) if isinstance(e[c], dt.datetime) else e[c]) for c in ev.COLUMNS}


first_order = next(e for e in E if e['event_type'] == 'order_placed')
first_late = next(e for e in E if (e['received_at'] - e['ts']).total_seconds() > 3600)
expect([json.loads(l) for l in RX['events.head'].split('\n')] == [as_json(e) for e in E[:3]], 'the first three events of the recording are the first three events', 'events')
expect(json.loads(RX['events.order']) == as_json(first_order) and json.loads(RX['events.late']) == as_json(first_late), 'the order and the late event of the recording are the first of their kind', 'events')
expect(RX['events.csv_header'] == ','.join(ev.COLUMNS), 'the CSV header is the column list', 'events')
expect(RX['events.run'].split('\n')[1] == '%d events, %d users, %d sessions' % (N, len(users), len(sessions)), 'events.py prints the counts of the sample', 'events')

# ---- traffic -------------------------------------------------------------------------------------------------------------------------
stage('3b. Traffic')


def busiest(X, days):
    """The average and the busiest second, minute, five minutes and hour, counted by the time of arrival."""
    total = len(X)
    sec = collections.Counter(secs(e['received_at']) for e in X)
    out = {'average': {'day': f(total / days, 0), 'hour': f(total / days / 24, 1), 'minute': f(total / days / 1440, 2), 'second': f(total / (days * 86400), 4)}, 'busiest': {}}
    rows = []
    for label, width in (('second', 1), ('minute', 60), ('five minutes', 300), ('hour', 3600)):
        c = collections.Counter()
        for s, k in sec.items():
            c[s - s % width] += k
        start, n = min(c.items(), key=lambda kv: (-kv[1], kv[0]))
        t = EPOCH + dt.timedelta(seconds=start)
        row = [label, str(t), n, f(n / width, 1), f(n / (total / (days * 86400) * width), 1)]
        rows.append(row)
        out['busiest'][label] = row[1:]
    return out, rows


tr_sample, rows_s = busiest(E, 30)
tr_today, rows_t = busiest(TD, 1)
put('traffic.sample', rows_s)
put('traffic.today', rows_t)
hour_n = collections.Counter(e['received_at'].hour for e in E)
peak_h = min(hour_n, key=lambda h: (-hour_n[h], h))
quiet_h = min(hour_n, key=lambda h: (hour_n[h], h))
put('traffic.hours', [['%02d:00' % h, hour_n[h], f(100 * hour_n[h] / N, 2)] for h in range(24)])
put('traffic.late', [[label, k, f(100 * k / N, 2)] for label, thr in (('more than 5 seconds', 5), ('more than 1 minute', 60), ('more than 1 hour', 3600))
                     for k in [sum(1 for e in E if (e['received_at'] - e['ts']).total_seconds() > thr)]])
newest, ooo = None, 0
for e in E:                                           # in the order of arrival: an event is out of order when a newer event has arrived before it
    if newest is not None and e['ts'] < newest:
        ooo += 1
    if newest is None or e['ts'] > newest:
        newest = e['ts']
orders_sample = sum(1 for e in E if e['event_type'] == 'order_placed')
orders_today = sum(1 for e in TD if e['event_type'] == 'order_placed')
MINE['counts']['traffic'] = {
    'sample': {'events': N, 'days': 30, **tr_sample}, 'today': {'events': len(TD), 'days': 1, **tr_today}, 'order': ooo, 'order_share': f(100 * ooo / N, 2),
    'rhythm': {'busiest_hour': '%02d:00' % peak_h, 'busiest_share': f(100 * hour_n[peak_h] / N, 1), 'busiest_times': f(hour_n[peak_h] / (N / 24), 1),
               'quietest_hour': '%02d:00' % quiet_h, 'quietest_share': f(100 * hour_n[quiet_h] / N, 1), 'quietest_times': f(hour_n[quiet_h] / (N / 24), 2)},
    'orders': {'sample': orders_sample, 'sample_share': f(100 * orders_sample / N, 2), 'today': orders_today, 'today_share': f(100 * orders_today / len(TD), 2)}}
expect(len(TD) == N and orders_today == orders_sample, 'one day at the size of today holds the same sessions as the 30 days of the sample, so the same events and the same orders', 'traffic')
expect(RX['traffic.run'].split('\n')[0] == 'python traffic.py' and any(l.startswith('today orders: order_placed events | %d | ' % orders_today) for l in RX['traffic.run'].split('\n')), 'traffic.py prints the orders of the day', 'traffic')

# ---- the ladder, in fractions --------------------------------------------------------------------------------------------------------
stage('3c. The ladder')


def half_up(x):
    return math.floor(Fraction(x) + Fraction(1, 2))


sizes = {r[0]: r for r in RT['formats.sizes']['rows']}
tenths = {k: half_up(Fraction(sizes[name][1] * 10, N)) for k, name in (('json', 'json lines'), ('avro', 'avro, deflate'), ('parquet', 'parquet, zstd'))}
minute_events = tr_today['busiest']['minute'][1]
LADDER = [('today', 12, 1), ('year 3', 400, 50), ('global', 40000, 5000)]
lad = []
for name, stores, mult in LADDER:
    per_day = len(TD) * mult
    lad.append([name, stores, per_day, float(half_up(Fraction(per_day, 86400) * 10) / 10), float(half_up(Fraction(minute_events * mult, 60) * 10) / 10),
                per_day * tenths['json'] // 10, per_day * tenths['avro'] // 10, per_day * tenths['parquet'] // 10, per_day * 365 * tenths['parquet'] // 10])
put('ladder', lad)
MINE['counts']['ladder'] = {'events_today': len(TD), 'minute_events': minute_events, 'per_event_tenths': tenths, 'scales': [list(x) for x in LADDER]}
expect(lad[1][2] == 50 * lad[0][2] and lad[2][2] == 100 * lad[1][2] and 400 == 12 * 33 + 4 and lad[1][4] > 4 * lad[1][3], 'year 3 is 50 times today, global is 100 times year 3, and the busiest minute is more than 4 times the average', 'ladder')

# ---- the queue of a consumer ---------------------------------------------------------------------------------------------------------
stage('3d. The queue')
HORIZON = 30 * 3600
arr = [0] * HORIZON
for e in TD:
    arr[secs(e['received_at']) - secs(START)] += 1
avg_rate = -(-len(TD) // 86400)
minute_best = max(sum(arr[i:i + 60]) for i in range(0, 86400, 60))
minute_rate = -(-minute_best // 60)
RATES = [avg_rate, 2 * avg_rate, 3 * avg_rate, minute_rate, minute_rate + minute_rate // 4, max(arr)]


def clock(s):
    return '%02d:%02d:%02d%s' % (s // 3600 % 24, s // 60 % 60, s % 60, ' the next day' if s >= 86400 else '')


def queue_of(c):
    """The queue after each second as a reflected walk: the total that came in minus the total that the consumer could handle, minus the lowest that this difference has been."""
    walk = list(itertools.accumulate(((a - c) for a in arr), initial=0))
    low = list(itertools.accumulate(walk, min))
    return [walk[i] - low[i] for i in range(1, len(walk))]


rows_b, curves = [], {}
for c in RATES:
    q = queue_of(c)
    wait = [-(-x // c) for x in q]
    top = max(wait)
    at = wait.index(top) if top else None
    last = max((i for i, x in enumerate(q) if x), default=None)
    rows_b.append([c, max(q), top, clock(at) if top else 'never', sum(1 for w in wait if w > 60), clock(last + 1) if last is not None else 'always'])
    curves[str(c)] = q[599::600]
put('backlog.consumers', rows_b)
MINE['counts']['backlog'] = {'events': len(TD), 'busiest_second': max(arr), 'busiest_minute': minute_best, 'busiest_hour': max(sum(arr[i:i + 3600]) for i in range(0, 86400, 3600)), 'curve': curves,
                             'curve_step_seconds': 600, 'per_second': f(len(TD) / 86400, 2)}
expect(sum(arr) == len(TD) and HORIZON == 108000, 'every event of the day arrives inside the 30 hours of the model', 'queue')
expect(rows_b[0][5].endswith('the next day') and rows_b[-1][1:4] == [0, 0, 'never'] and rows_b[-1][5] == 'always', 'the slowest consumer is still busy the next day and the fastest one never makes a queue', 'queue')


# ----------------------------------------------------------------------------------------------------------------------
# 4. The crash schedules of mission 4, worked out again with a list of steps and no database
# ----------------------------------------------------------------------------------------------------------------------
stage('4. The crash schedules')
DESIGNS = ['commit first, then write', 'write first, then commit', 'write first, then commit, keyed sink', 'write and commit in one transaction']
POINTS = ['no crash', 'after the read', 'in the middle', 'after both steps']
CLEAN = [1001, 1002, 1003, 1004, 1005, 1006]                       # six orders. The amounts of the messages do not change a count, so only the order ids are used here.
RETRY = [1001, 1002, 1003, 1003, 1004, 1005, 1006]                 # the producer sent order 1003 twice
PLAN = {DESIGNS[0]: ['commit', 'write'], DESIGNS[1]: ['write', 'commit'], DESIGNS[2]: ['write', 'commit'], DESIGNS[3]: ['both']}


def sink_after(design, log, crash):
    """The rows of the sink when the consumer crashed once at crash = (message, point 1 to 3) and was started again. A step is done or it is not."""
    committed, rows = 0, []

    def do(op, i):
        nonlocal committed
        if op in ('write', 'both'):
            if design == DESIGNS[2]:
                rows[:] = [x for x in rows if x != log[i]]          # a keyed sink replaces the row of the same order
            rows.append(log[i])
        if op in ('commit', 'both'):
            committed = i + 1
    for i in range(len(log)):
        if crash and crash[0] == i:
            point = crash[1]
            done = (1 if point == 3 else 0) if design == DESIGNS[3] else point - 1      # the steps that finished before the crash. A transaction that did not finish leaves nothing.
            for op in PLAN[design][:done]:
                do(op, i)
            for j in range(committed, len(log)):                    # the restart: from the offset that was kept, and nothing crashes now
                for op in PLAN[design]:
                    do(op, j)
            return rows
        for op in PLAN[design]:
            do(op, i)
    return rows


sem_rows = []
for design in DESIGNS:
    for lname, log in (('clean log', CLEAN), ('log with a producer retry', RETRY)):
        for p, pname in enumerate(POINTS):
            schedules = [None] if p == 0 else [(i, p) for i in range(len(log))]
            lost = dup = ok = 0
            for crash in schedules:
                held = collections.Counter(sink_after(design, log, crash))
                missing = any(o not in held for o in log)
                extra = any(k > 1 for k in held.values())
                lost += missing
                dup += extra
                ok += not missing and not extra
            sem_rows.append([design, lname, pname, len(schedules), lost, dup, ok])
put('semantics.matrix', sem_rows)
MINE['counts']['semantics'] = {'schedules': sum(r[3] for r in sem_rows), 'designs': 4, 'messages_clean': len(CLEAN), 'messages_retry': len(RETRY)}
expect(sum(r[3] for r in sem_rows) == 164, 'the four designs have 164 crash schedules in all', 'crash schedules')
byrow = {(r[0], r[1], r[2]): r for r in sem_rows}
expect(byrow[(DESIGNS[0], 'clean log', 'in the middle')][4] == 6 and byrow[(DESIGNS[1], 'clean log', 'in the middle')][5] == 6, 'commit first loses 6 of 6 and write first repeats 6 of 6 when the crash is in the middle', 'crash schedules')
expect(all(byrow[(DESIGNS[2], l, p)][6] == byrow[(DESIGNS[2], l, p)][3] for l in ('clean log', 'log with a producer retry') for p in POINTS), 'the keyed sink is right in every schedule', 'crash schedules')

# ----------------------------------------------------------------------------------------------------------------------
# 5. The windows of mission 2, worked out again with a running maximum and a binary search
# ----------------------------------------------------------------------------------------------------------------------
stage('5. The windows')
TS = [secs(e['ts']) for e in E]
AR = [secs(e['received_at']) for e in E]
SIZE = 300
PM = list(itertools.accumulate(TS, max))                           # the newest event time after each event
TRUTH = collections.Counter(t - t % SIZE for t in TS)


def wrong_windows(c):
    return sum(1 for s in set(TRUTH) | set(c) if TRUTH.get(s, 0) != c.get(s, 0))


def strategy(bound, allowed):
    kept, dropped, fixed = collections.Counter(), 0, 0
    for i, t in enumerate(TS):
        start = t - t % SIZE
        wm = None if i == 0 else PM[i - 1] - bound                  # the watermark before the event
        if wm is not None and start + SIZE + allowed <= wm:
            dropped += 1
        else:
            kept[start] += 1
            fixed += wm is not None and start + SIZE <= wm
    first_window = TS[0] - TS[0] % SIZE
    delays = []
    for s in kept:
        i = bisect.bisect_left(PM, s + SIZE + bound)               # the first event that moves the watermark to the end of the window
        if i < N and s >= first_window:
            delays.append(AR[i] - (s + SIZE))
    delays.sort()
    return kept, dropped, fixed, delays


names = [r[0] for r in RT['windows.strategies']['rows']]
settings = [tuple(int(x) for x in re.findall(r'\d+', nme)) for nme in names]
expect(len(settings) == 9 and all(re.match(r'^bound \d+ s, allowed \d+ s$', nme) for nme in names), 'the recording names nine strategies with a bound and an allowed lateness', 'windows')
win_rows, kept_of = [], {}
for (bound, allowed), nme in zip(settings, names):
    kept, dropped, fixed, delays = strategy(bound, allowed)
    kept_of[(bound, allowed)] = kept
    wr = wrong_windows(kept)
    win_rows.append([nme, dropped, f(100 * dropped / N, 2), fixed, wr, f(100 * wr / len(TRUTH), 1), int(statistics.median(delays)), delays[int(0.95 * (len(delays) - 1))], delays[-1]])
put('windows.strategies', win_rows)
moved = sum(1 for a, t in zip(AR, TS) if a - a % SIZE != t - t % SIZE)
by_arrival = collections.Counter(a - a % SIZE for a in AR)
wr_p = wrong_windows(by_arrival)
MINE['counts']['windows'] = {'windows': len(TRUTH), 'events': N, 'size': SIZE, 'processing': {'moved': moved, 'moved_share': f(100 * moved / N, 2), 'wrong_windows': wr_p, 'wrong_share': f(100 * wr_p / len(TRUTH), 1)}}
# the second way to say the rules, in SQL, written here: the same counts for four settings
tmpdir = pathlib.Path(tempfile.mkdtemp(prefix='sd-verify-'))
with open(tmpdir / 'stream.csv', 'w') as fh:
    fh.writelines('%d,%d\n' % (i, t) for i, t in enumerate(TS))
con = duckdb.connect()
con.execute("CREATE TABLE s (idx BIGINT, t BIGINT)")
con.execute("COPY s FROM '%s' (FORMAT CSV)" % (tmpdir / 'stream.csv'))
chk_rows = []
for bound, allowed in ((0, 0), (10, 0), (60, 3600), (3600, 0)):
    sql = dict(con.execute("""WITH w AS (SELECT t - t %% %d AS start, max(t) OVER (ORDER BY idx ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING) AS seen FROM s)
                              SELECT start, count(*) FROM w WHERE seen IS NULL OR start + %d + %d > seen - %d GROUP BY start""" % (SIZE, SIZE, allowed, bound)).fetchall())
    mine = kept_of[(bound, allowed)]
    chk_rows.append(['bound %d s, allowed %d s' % (bound, allowed), len(mine), sum(1 for s in set(mine) | set(sql) if mine.get(s, 0) != sql.get(s, 0))])
put('windows.checks', chk_rows)
expect(all(r[2] == 0 for r in chk_rows), 'the counts of four settings are the same in SQL and in Python', 'windows')
w = {r[0]: r for r in win_rows}
expect(w['bound 10 s, allowed 21600 s'][1] == 0 and w['bound 10 s, allowed 21600 s'][3] == w['bound 10 s, allowed 0 s'][1], 'allowed lateness of 6 hours drops nothing and sends one correction for each event that a bound of 10 seconds drops', 'windows')
expect(all(win_rows[i][1] >= win_rows[i + 1][1] for i in range(5)), 'a larger bound never drops more events', 'windows')

# ----------------------------------------------------------------------------------------------------------------------
# 6. The backfill of mission 4
# ----------------------------------------------------------------------------------------------------------------------
stage('6. The backfill')
DAY15 = dt.date(2026, 3, 15)
day_ev = [e for e in E if e['ts'].date() == DAY15]
hour_ev = [e for e in day_ev if e['ts'].hour == 8]
arrived_rows = []
for unit, evs, cuts in (('day', day_ev, (('00:05 the next day', dt.datetime(2026, 3, 16, 0, 5)), ('06:00 the next day', dt.datetime(2026, 3, 16, 6, 0)))),
                        ('hour', hour_ev, (('09:05 the same day', dt.datetime(2026, 3, 15, 9, 5)), ('10:00 the same day', dt.datetime(2026, 3, 15, 10, 0)), ('15:00 the same day', dt.datetime(2026, 3, 15, 15, 0))))):
    for label, cut in cuts:
        k = sum(1 for e in evs if e['received_at'] < cut)
        arrived_rows.append([unit, label, k, len(evs) - k, f(100 * (len(evs) - k) / len(evs), 2)])
put('backfill.arrived', arrived_rows)
n_run = sum(1 for e in day_ev if e['received_at'] < dt.datetime(2026, 3, 16, 6, 0))
early = sum(1 for e in hour_ev if e['received_at'] < dt.datetime(2026, 3, 15, 9, 5))
# the second plain write fails in DuckDB (the folder is not empty). That is the behaviour of the tool and not a count, so the outcome, the files and the message are left to --recapture
put('backfill.reruns', [['plain write', 1, 'ok', n_run, 1, n_run, ''], ['plain write', 2, 'failed', None, None, None, ''],
                        ['append', 1, 'ok', n_run, 1, n_run, ''], ['append', 2, 'ok', 2 * n_run, 2, n_run, ''],
                        ['overwrite', 1, 'ok', n_run, 1, n_run, ''], ['overwrite', 2, 'ok', n_run, 1, n_run, '']], skip_cols=(2, 4, 6))
MINE['counts']['backfill'] = {'day_events': len(day_ev), 'hour_events': len(hour_ev), 'repair': {'early_rows': early, 'full_rows': len(hour_ev), 'added': len(hour_ev) - early}, 'upsert_rows': [len(day_ev), len(day_ev)]}
expect(n_run == len(day_ev) and arrived_rows[0][3] > 0 and arrived_rows[1][3] == 0, 'a day is complete at 06:00 the next day and not at 00:05', 'backfill')

# ----------------------------------------------------------------------------------------------------------------------
# 7. The three versions of the feature of mission 6
# ----------------------------------------------------------------------------------------------------------------------
stage('7. The feature')
views = collections.defaultdict(list)
for e in E:
    if e['event_type'] == 'item_view':
        views[e['user_id']].append((e['ts'], e['received_at']))
for v in views.values():
    v.sort()
ords = [e for e in E if e['event_type'] == 'order_placed']
HOUR = dt.timedelta(hours=1)
n_point = n_bucket = n_online = n_after = n_any = n_bdiff = n_odiff = 0
for o in ords:
    t = o['ts']
    vs = views.get(o['user_id'], [])
    tss = [x[0] for x in vs]
    lo, hi = bisect.bisect_left(tss, t - HOUR), bisect.bisect_left(tss, t)
    point = hi - lo
    online = sum(1 for k in range(lo, hi) if vs[k][1] <= t)
    h0 = t.replace(minute=0, second=0, microsecond=0)
    a, b = bisect.bisect_left(tss, h0), bisect.bisect_left(tss, h0 + HOUR)
    bucket = b - a
    after = b - bisect.bisect_left(tss, t)
    n_point += point
    n_bucket += bucket
    n_online += online
    n_any += point > 0
    n_after += after > 0
    n_bdiff += bucket != point
    n_odiff += online != point
M = len(ords)
put('features.orders', [['at least one item view in the hour before', n_any, f(100 * n_any / M, 2)], ['the bucket holds an item view from after the order', n_after, f(100 * n_after / M, 2)],
                        ['the bucket count differs from the point in time count', n_bdiff, f(100 * n_bdiff / M, 2)], ['the online count differs from the point in time count', n_odiff, f(100 * n_odiff / M, 2)]])
MINE['counts']['features'] = {'orders': M, 'users': len({o['user_id'] for o in ords}), 'mean': {'point in time': f(n_point / M, 3), 'bucket': f(n_bucket / M, 3), 'online': f(n_online / M, 3)}}
expect(M == orders_sample and n_bucket > n_point > n_online, 'the bucket counts more than the point in time version and the online version counts less', 'feature')


# ----------------------------------------------------------------------------------------------------------------------
# 11. The layouts of mission 3: the files, the questions, one user, and the row groups of a sorted file
# ----------------------------------------------------------------------------------------------------------------------
stage('11. The layouts')


def partition(e, layout):
    t = e['ts']
    return {'by day': (str(t.date()),), 'by hour': (str(t.date()), t.hour), 'by five minutes': (str(t.date()), t.hour, t.minute // 5)}[layout]


def path_of(p):
    return '/'.join(['day=' + p[0]] + (['hour=%d' % p[1]] if len(p) > 1 else []) + (['five=%d' % p[2]] if len(p) > 2 else []) + ['data_0.parquet'])


LAYOUTS = ['by day', 'by hour', 'by five minutes']
PARTS = {l: collections.Counter(partition(e, l) for e in E) for l in LAYOUTS}
user_n = collections.Counter(e['user_id'] for e in E)
cands = sorted(u for u, k in user_n.items() if 25 <= k <= 35)
USER = cands[len(cands) // 2]
user_ev = [e for e in E if e['user_id'] == USER]
put('layout.layouts', [[l, len(PARTS[l]), 0, 0, 0, 0] for l in LAYOUTS], skip_cols=(2, 3, 4, 5))
put('layout.erase', [[l, len({partition(e, l) for e in user_ev}), len(PARTS[l]), 0] for l in LAYOUTS], skip_cols=(3,))
qrows = []
for l in LAYOUTS:
    day_p = [p for p in PARTS[l] if p[0] == str(DAY15)]
    hour_p = [p for p in day_p if (l == 'by day' or p[1] == 8)]
    for label, read, matched in (('one day', len(day_p), len(day_ev)), ('one hour', len(hour_p), len(hour_ev)), ('one user, all month', len(PARTS[l]), len(user_ev))):
        qrows.append([l, label, read, len(PARTS[l]), '', 0, matched])
put('layout.queries', qrows, skip_cols=(4, 5))
put('layout.tree', [[l, path_of(p), 0] for l in LAYOUTS[1:] for p in sorted(PARTS[l], key=lambda q: path_of(q))[:3]], skip_cols=(2,))
five = [p for p in PARTS['by five minutes'] if p[0] == str(DAY15)]
MINE['counts']['compact'] = {'day': str(DAY15), 'files_before': len(five), 'files_after': 1}
# one file, written twice, with row groups of 10,000 rows. DuckDB writes whole vectors of 2,048 rows, so a group holds 10,240 rows
GROUP = -(-10000 // 2048) * 2048
LO, HI = dt.datetime(2026, 3, 15, 8, 0, 0), dt.datetime(2026, 3, 15, 8, 59, 59, 999000)
sort_rows = []
for fname, order in (('in arrival order', E), ('sorted by user', sorted(E, key=lambda e: (e['user_id'], e['ts'])))):
    chunks = [order[i:i + GROUP] for i in range(0, N, GROUP)]
    hit_user = sum(1 for c in chunks if min(e['user_id'] for e in c) <= USER <= max(e['user_id'] for e in c))
    hit_hour = sum(1 for c in chunks if min(e['ts'] for e in c) <= HI and max(e['ts'] for e in c) >= LO)
    sort_rows.append([fname, 'one user', len(chunks), hit_user, 0])
    sort_rows.append([fname, 'one hour', len(chunks), hit_hour, 0])
put('layout.sorts', sort_rows, skip_cols=(4,))
expect(len(user_ev) == 28 and USER == cands[len(cands) // 2], 'the user of the erasure request has 28 events and sits in the middle of the users with 25 to 35 events', 'layouts')
expect(sort_rows[2][3] == 1 and sort_rows[1][3] == 2 and sort_rows[3][3] == len(chunks), 'sorted by user the events of one user sit in 1 row group, and in arrival order the events of one hour sit in 2', 'layouts')

# ----------------------------------------------------------------------------------------------------------------------
# 12. The sizes of the files of mission 1: CSV and JSON lines are counted here, the rest by relation
# ----------------------------------------------------------------------------------------------------------------------
stage('12. The formats')


def ts_text(t):
    s = t.strftime('%Y-%m-%d %H:%M:%S')
    return s + ('.' + ('%06d' % t.microsecond).rstrip('0') if t.microsecond else '')


def fields(e):
    out = []
    for c in ev.COLUMNS:
        v = e[c]
        out.append(None if v is None else ts_text(v) if isinstance(v, dt.datetime) else str(v))
    return out


csv_bytes = len((','.join(ev.COLUMNS) + '\n').encode()) + sum(len((','.join('' if x is None else x for x in fields(e)) + '\n').encode()) for e in E)
jl_bytes = 0
for e in E:
    parts_ = []
    for c, x in zip(ev.COLUMNS, fields(e)):
        v = e[c]
        parts_.append('"%s":%s' % (c, 'null' if x is None else json.dumps(x) if isinstance(v, (str, dt.datetime)) else x))
    jl_bytes += len(('{' + ','.join(parts_) + '}\n').encode())
sz = {r[0]: r for r in RT['formats.sizes']['rows']}
expect(sz['csv'][1] == csv_bytes and sz['json lines'][1] == jl_bytes, 'the CSV file is %d bytes and the JSON lines file %d bytes, counted here line by line' % (csv_bytes, jl_bytes), 'formats')
expect(all(r[2] == f(r[1] / N, 1) for r in RT['formats.sizes']['rows']), 'the bytes for each event of every format are the bytes divided by the events', 'formats')
expect(sz['csv, gzip'][1] < sz['csv'][1] and sz['json lines, gzip'][1] < sz['json lines'][1] and sz['avro, deflate'][1] < sz['avro, no compression'][1], 'gzip and deflate make a file smaller', 'formats')
expect(sz['parquet, zstd'][1] < sz['parquet, snappy'][1] < sz['parquet, no compression'][1] and sz['parquet, zstd, ids as 16-byte uuid'][1] < sz['parquet, zstd'][1]
       and sz['parquet, zstd, sorted by user and time'][1] < sz['parquet, zstd'][1], 'zstd beats snappy beats no compression, 16-byte ids and a sort by user make the file smaller', 'formats')
expect(sz['json lines'][1] > sz['csv'][1] > sz['avro, no compression'][1] > sz['parquet, no compression'][1] and min(r[1] for r in RT['formats.sizes']['rows']) == sz['parquet, zstd, ids as 16-byte uuid'][1],
       'JSON lines are the biggest text format, Avro is smaller than CSV, Parquet is smaller than Avro and the 16-byte ids make the smallest file', 'formats')
cols = RT['formats.columns']['rows']
tot = sum(r[1] for r in cols)
expect(tot == RC['formats']['column_data_bytes'] and tot <= RC['formats']['file_bytes'] == sz['parquet, zstd'][1] and all(r[2] == f(100 * r[1] / tot, 1) and r[3] == f(r[1] / N, 1) for r in cols)
       and [r[1] for r in cols] == sorted((r[1] for r in cols), reverse=True) and cols[0][0] == 'event_id', 'the columns of the zstd file add up to the column data, and event_id is the biggest column', 'formats')
expect(sorted(r[0] for r in cols) == sorted(ev.COLUMNS), 'the zstd file lists the 13 columns of the events once each', 'formats')
expect([r[0] for r in RT['formats.sizes']['rows']] == ['csv', 'csv, gzip', 'json lines', 'json lines, gzip', 'avro, no compression', 'avro, deflate', 'parquet, no compression', 'parquet, snappy',
                                                      'parquet, zstd', 'parquet, zstd, ids as 16-byte uuid', 'parquet, zstd, sorted by user and time'], 'the table of sizes names the 11 formats in order', 'formats')
put('formats.distinct', [[c, len({e[c] for e in E if e[c] is not None})] for c in ev.COLUMNS])      # count(DISTINCT) does not count NULL
MINE['counts']['formats'] = {'events': N}

# ----------------------------------------------------------------------------------------------------------------------
# 13. The skew of mission 3
# ----------------------------------------------------------------------------------------------------------------------
stage('13. The skew')
per_user = sorted(user_n.values(), reverse=True)
top = lambda pct: max(1, len(per_user) * pct // 100)              # noqa: E731
MINE['counts']['skew'] = {'users': len(per_user), 'heaviest_events': per_user[0], 'heaviest_share': f(100 * per_user[0] / N, 2), 'top1_users': top(1), 'top1_share': f(100 * sum(per_user[:top(1)]) / N, 1),
                          'top10_users': top(10), 'top10_share': f(100 * sum(per_user[:top(10)]) / N, 1)}


def spread(label, counts_, partitions):
    cs = list(counts_) + [0] * (partitions - len(counts_))
    rows_, mean = sum(cs), sum(cs) / partitions
    return [label, partitions, f(100 * max(cs) / rows_, 1), f(100 * mean / rows_, 1), f(max(cs) / mean, 1)]


orders_ev = [e for e in E if e['event_type'] == 'order_placed']
exact = {
    'country, one partition each': collections.Counter(e['country'] for e in E),
    'event_type, one partition each': by_type,
    'hour of the day, one partition each': collections.Counter(e['ts'].hour for e in E),
    'store_id of the orders, one partition each': collections.Counter(e['store_id'] for e in orders_ev)}
with open(tmpdir / 'keys.csv', 'w') as fh:
    fh.writelines('%s,%s,%d,%s\n' % (e['event_id'], e['session_id'], e['user_id'], e['store_id'] if e['event_type'] == 'order_placed' else '') for e in E)
con.execute("CREATE TABLE k (event_id VARCHAR, session_id VARCHAR, user_id BIGINT, store_id INTEGER)")
con.execute("COPY k FROM '%s' (FORMAT CSV, NULLSTR '')" % (tmpdir / 'keys.csv'))


def hashed(expr, partitions, where=''):
    return con.execute("SELECT count(*) FROM k %s GROUP BY %s" % (where, expr)).fetchall()


skew_rows = [spread('event_id, hashed', [r[0] for r in hashed("hash(event_id) % 64", 64)], 64),
             spread('session_id, hashed', [r[0] for r in hashed("hash(session_id) % 64", 64)], 64),
             spread('user_id, hashed', [r[0] for r in hashed("hash(user_id) % 64", 64)], 64),
             spread('user_id, hashed', [r[0] for r in hashed("hash(user_id) % 512", 512)], 512),
             spread('user_id plus a salt of 8, hashed', [r[0] for r in hashed("hash(user_id, hash(event_id) % 8) % 64", 64)], 64)]
for label, c in exact.items():
    skew_rows.append(spread(label, c.values(), len(c)))
skew_rows.append(spread('store_id of the orders, hashed', [r[0] for r in hashed("hash(store_id) % 64", 64, "WHERE store_id IS NOT NULL")], 64))
order = [r[0] for r in RT['skew.keys']['rows']]
skew_rows.sort(key=lambda r: order.index(r[0]) if r[0] not in ('user_id, hashed',) else order.index(r[0]) + (0 if r[1] == 64 else 1))
put('skew.keys', skew_rows)
expect(skew_rows[5][2] == 58.0 and skew_rows[3][4] > skew_rows[2][4] and skew_rows[4][4] < 1.5, 'one country holds 58% of the events, 512 partitions are worse than 64 for the user id, and a salt of 8 spreads it', 'skew')

# ----------------------------------------------------------------------------------------------------------------------
# 14. The volume check of mission 5
# ----------------------------------------------------------------------------------------------------------------------
stage('14. The volume check')
cell = collections.Counter()
for e in E:
    d = (e['received_at'].date() - START.date()).days
    if 0 <= d < 30:
        cell[(d, e['received_at'].hour)] += 1
MAT = [[cell[(d, h)] for h in range(24)] for d in range(30)]
inside = sum(map(sum, MAT))
USUAL = {h: Fraction(statistics.median(MAT[d][h] for d in range(30))) for h in range(24)}
put('volume.usual', [['%02d:00' % h, float(USUAL[h]), min(MAT[d][h] for d in range(30)), max(MAT[d][h] for d in range(30))] for h in range(24)])
put('volume.matrix', [[str(START.date() + dt.timedelta(days=d))] + MAT[d] for d in range(30)])
VR = [('below 100 an hour', lambda h, n: n < 100), ('below 1,000 an hour', lambda h, n: n < 1000),
      ('below half of the usual for the hour', lambda h, n: n < USUAL[h] / 2), ('below 30% of the usual for the hour', lambda h, n: n < USUAL[h] * Fraction(3, 10))]
put('volume.rules', [[nme, sum(1 for d in range(30) for h in range(24) if rule(h, MAT[d][h])), 720, sum(1 for h in range(24) if rule(h, MAT[14][h]))] for nme, rule in VR])
vf = []
for fname, hours, cut in (('60% of the events lost from 07:00 to 09:00', (7, 8), lambda n: n * 2 // 5), ('nothing arrives from 02:00 to 05:00', (2, 3, 4), lambda n: 0),
                          ('nothing arrives from 12:00 to 15:00', (12, 13, 14), lambda n: 0)):
    seen = [cut(n) if h in hours else n for h, n in enumerate(MAT[14])]
    for nme, rule in VR:
        fired = [h for h in range(24) if rule(h, seen[h])]
        hit = [h for h in fired if h in hours]
        vf.append([fname, nme, len(hours), len(hit), len(fired) - len(hit)])
put('volume.failures', vf)
MINE['counts']['volume'] = {'days': 30, 'hours': 720, 'events': inside, 'left_out': N - inside, 'day': str(DAY15), 'day_index': 14}
expect(N - inside == 2, 'two events arrive after the last day and are left out of the 720 hours', 'volume')

# ----------------------------------------------------------------------------------------------------------------------
# 15. The store alerts of mission 6
# ----------------------------------------------------------------------------------------------------------------------
stage('15. The store alerts')
HRS = 30 * 24
S = {s: [0] * HRS for s in range(1, 13)}
in_sample = 0
for e in orders_ev:
    d = (e['received_at'].date() - START.date()).days
    if 0 <= d < 30:
        S[e['store_id']][d * 24 + e['received_at'].hour] += 1
        in_sample += 1
empty = sum(1 for s in S for v in S[s] if v == 0)
MINE['counts']['stores'] = {'stores': 12, 'days': 30, 'store_hours': 12 * HRS, 'orders': in_sample, 'left_out': len(orders_ev) - in_sample, 'empty': empty, 'empty_share': f(100 * empty / (12 * HRS), 1), 'day': str(DAY15), 'store': 3}
put('stores.by_store', [[s, sum(S[s]), f(100 * sum(S[s]) / in_sample, 1)] for s in range(1, 13)])
SU = [Fraction(sum(S[s][d * 24 + h] for s in S for d in range(30)), 360) for h in range(24)]
put('stores.hours', [['%02d:00' % h, f(SU[h], 2), sum(1 for s in S for d in range(30) if S[s][d * 24 + h] == 0), 360] for h in range(24)])


def win(series, g, k):
    lo = max(0, g - k + 1)
    return sum(series[lo:g + 1]), sum(SU[x % 24] for x in range(lo, g + 1))


SRULE = [('no order in the last hour', lambda n1, u1, n3, u3: n1 == 0), ('no order in the last 3 hours', lambda n1, u1, n3, u3: n3 == 0),
         ('no order where the usual is 5 or more', lambda n1, u1, n3, u3: (n1 == 0 and u1 >= 5) or (n3 == 0 and u3 >= 5))]


def fire(series_of, rule, lo, hi):
    out = []
    for s in S:
        ser = series_of(s)
        for g in range(lo, hi):
            n1, u1 = win(ser, g, 1)
            n3, u3 = win(ser, g, 3)
            if rule(n1, u1, n3, u3):
                out.append((s, g))
    return out


rr_rows = []
for nme, rule in SRULE:
    month = fire(lambda s: S[s], rule, 0, HRS)
    rr_rows.append([nme, len(month), 12 * HRS, sum(1 for (_, g) in month if 14 * 24 <= g < 15 * 24), 288])
put('stores.rules', rr_rows)
sf = []
for fname, hours in (('store 3 sends no orders from 07:00 to 09:00', (7, 8)), ('store 3 sends no orders from 11:00 to 14:00', (11, 12, 13)), ('store 3 sends no orders from 21:00 to 24:00', (21, 22, 23))):
    cut = list(S[3])
    for h in hours:
        cut[14 * 24 + h] = 0
    for nme, rule in SRULE:
        fired = fire(lambda s: cut if s == 3 else S[s], rule, 14 * 24, 15 * 24)
        failing = {(3, 14 * 24 + h) for h in hours}
        got = sorted(g for (s, g) in fired if (s, g) in failing)
        sf.append([fname, nme, len(failing), len(got), (got[0] - 14 * 24 - hours[0] + 1) if got else 0, len(fired) - len(got)])
put('stores.failures', sf)
expect(in_sample == orders_sample and rr_rows[0][1] == empty, 'every order of the sample is inside the 30 days, and the rule on one silent hour fires on every empty store-hour', 'stores')


# ----------------------------------------------------------------------------------------------------------------------
# 16. The code that the lessons call wrong, run as it is, and its fix
# ----------------------------------------------------------------------------------------------------------------------
stage('16. The bug scenes')
import contextlib    # noqa: E402
import difflib       # noqa: E402
import io            # noqa: E402

BUGS = {b['id']: b for b in DUMP['bugs']}
STRINGS = DUMP['strings']
GB = 'bug scenes'


def says(phrase):
    return any(phrase in s for _, s in STRINGS)


def run_py(code, env=None):
    """Run a piece of Python from a lesson as it is, and give back its names and what it printed."""
    ns, out = dict(env or {}), io.StringIO()
    with contextlib.redirect_stdout(out):
        exec(compile(code, '<lesson>', 'exec'), ns)         # noqa: S102
    return ns, out.getvalue()


expect(sorted(BUGS) == ['m1-bug-size', 'm2-bug-window', 'm3-bug-partition', 'm4-bug-commit', 'm5-bug-floor', 'm6-c2-bug', 'm6-c4-bug'], 'the course has seven bug scenes', GB)
for b in BUGS.values():
    a, c = b['code'].split('\n'), b['fix'].split('\n')
    changed = set()
    for tag, i1, i2, j1, j2 in difflib.SequenceMatcher(None, a, c, autojunk=False).get_opcodes():
        if tag != 'equal':
            changed.update(range(i1 + 1, max(i2, i1 + 1) + 1))
    first = min(b['bad'])
    expect(set(b['bad']) <= changed and all(a[i] == c[i] for i in range(first - 1)), 'the fix of %s changes the line that the lesson marks (%s), and no line above it' % (b['id'], b['bad']), GB)

# ---- m1: the number of consumers ------------------------------------------------------------------------------------------------------
EVY3, PEAKX_ = lad[1][2], tr_today['busiest']['minute'][3]
ns, out = run_py(BUGS['m1-bug-size']['code'])
ns2, out2 = run_py(BUGS['m1-bug-size']['fix'])
need_avg = math.ceil(Fraction(EVY3, 86400) / 500)
need_peak = math.ceil(Fraction(lad[1][4]) / 500)
expect(ns['events_per_day'] == EVY3 and f(ns['per_second'], 1) == lad[1][3] and ns['consumers'] == need_avg == 1, 'the wrong code sizes year 3 at %.1f events a second and asks for %d consumer' % (ns['per_second'], ns['consumers']), GB)
expect(f(ns2['per_second'], 1) == lad[1][3] and f(ns2['peak_per_second'], 1) == f(Fraction(EVY3, 86400) * Fraction(str(PEAKX_)), 1) and ns2['consumers'] == need_peak == 4,
       'the fixed code sizes the peak at %.1f events a second and asks for %d consumers, the same number as the busiest minute of the ladder (%s a second)' % (ns2['peak_per_second'], ns2['consumers'], lad[1][4]), GB)
expect(says('is **1** consumer') and says('= **4** consumers'), 'the lesson says 1 consumer for the average and 4 for the peak', GB)
expect(rows_b[0][1] > 0 and rows_b[0][0] == avg_rate, 'a consumer that is as fast as the average of today makes a queue (the backlog of mission 1)', GB)

# ---- the events as a DuckDB table, for the SQL of the lessons -----------------------------------------------------------------------------------------
bug = duckdb.connect()
bug.execute('SET threads = 1')
ev.load(bug, str(tmpdir), rows=E)
expect(bug.execute('SELECT count(*) FROM events').fetchone()[0] == N, 'the events table of the lesson SQL holds the %d events' % N, GB)

stage('16b. m2 windows')
# ---- m2: the window query ---------------------------------------------------------------------------------------------------------------------------------
def buckets(sql):
    return {secs(r[0]): r[1] for r in bug.execute(sql).fetchall()}


w_bad, w_fix = buckets(BUGS['m2-bug-window']['code']), buckets(BUGS['m2-bug-window']['fix'])
diff_windows = sum(1 for s in set(w_bad) | set(w_fix) if w_bad.get(s, 0) != w_fix.get(s, 0))
expect(w_fix == dict(TRUTH) and w_bad == dict(by_arrival), 'the window query of the lesson counts by arrival, and its fix counts by the time of the event: %d windows' % len(w_fix), GB)
expect(diff_windows == wr_p and sum(w_fix.values()) == N, 'the two queries differ in %d of %d windows, the number that the lesson gives' % (diff_windows, len(TRUTH)), GB)

stage('16c. m3 folders')
# ---- m3: the folders -----------------------------------------------------------------------------------------------------------------------------------------
lake = tmpdir / 'lake'
lake.mkdir()
folders = {}
TWO_DAYS = dt.datetime(2026, 3, 3)
bug.execute("CREATE TABLE events_small AS SELECT * FROM events WHERE ts < TIMESTAMP '%s'" % TWO_DAYS)       # the wrong write makes one folder for each user: two days of events keep it to a few seconds
users_small = {e['user_id'] for e in E if e['ts'] < TWO_DAYS}
for label, table_ in (('bug', 'events_small'), ('fix', 'events')):
    code = BUGS['m3-bug-partition']['code' if label == 'bug' else 'fix']
    assert "'lake/events'" in code and 'FROM events\n' in code
    bug.execute(code.replace("'lake/events'", "'%s'" % (lake / label)).replace('FROM events\n', 'FROM %s\n' % table_))
    folders[label] = {p.name: sorted(q.name for q in p.iterdir()) for p in (lake / label).iterdir()}
expect(sorted(folders['bug']) == sorted('user_id=%d' % u for u in users_small) and all(len(v) == 1 for v in folders['bug'].values()),
       'the wrong write makes one folder and one file for each user: %d folders for the %d users of the first two days (%d users in the 30 days)' % (len(folders['bug']), len(users_small), len(users)), GB)
expect(sorted(folders['fix']) == ['day=%s' % (START.date() + dt.timedelta(days=i)) for i in range(30)] and all(len(v) == 1 for v in folders['fix'].values()),
       'the fixed write makes one folder for each of the 30 days, with one file in each', GB)
one_day = bug.execute("SELECT count(*) FROM read_parquet('%s/day=%s/*.parquet')" % (lake / 'fix', DAY15)).fetchone()[0]
expect(one_day == len(day_ev), 'the folder of one day holds the %d events of that day, so a question about a day opens one file' % one_day, GB)
import shutil    # noqa: E402
shutil.rmtree(lake)

stage('16d. m4 consumers')
# ---- m4: the consumer loop, with a fake broker and a crash at every point -------------------------------------------------------------------------------------
class Crash(Exception):
    pass


def consume(code, log, crash, keyed):
    """Run the loop of the lesson on a fake broker. crash = (message, point): 1 before the first step of the message, 2 between its two steps, 3 after both. The restart runs the same code again."""
    st = {'armed': crash, 'cur': None, 'steps': 0}
    rows = []

    class Consumer:
        offset = 0

        def commit(self, offset):
            step()
            self.offset = offset

    class Sink:
        def write(self, order_id, amount):
            step()
            rows.append(order_id)

        def upsert(self, order_id, amount):
            step()
            rows[:] = [x for x in rows if x != order_id]
            rows.append(order_id)

    class Msg:
        def __init__(self, i):
            self.offset, self.order_id, self.amount = i, log[i], 100

    def step():
        st['steps'] += 1
        a = st['armed']
        if a and a[0] == st['cur'] and a[1] == st['steps']:
            raise Crash()

    class Broker:
        def read(self, from_offset):
            for i in range(from_offset, len(log)):
                st['cur'], st['steps'] = i, 0
                yield Msg(i)
                a = st['armed']
                if a and a[0] == i and a[1] == 3:
                    raise Crash()

    ns = {'broker': Broker(), 'consumer': Consumer(), 'sink': Sink()}
    code_obj = compile(code, '<lesson>', 'exec')
    try:
        exec(code_obj, ns)                                  # noqa: S102
    except Crash:
        st['armed'] = None
        exec(code_obj, ns)                                  # noqa: S102   the restart: the offset is the one that was committed
    return rows


def matrix_of(design, code):
    out = {}
    for lname, log in (('clean log', CLEAN), ('log with a producer retry', RETRY)):
        for p, pname in enumerate(POINTS):
            schedules = [None] if p == 0 else [(i, p) for i in range(len(log))]
            lost = dup = ok = 0
            for crash in schedules:
                held = collections.Counter(consume(code, log, crash, False))
                missing = any(o not in held for o in log)
                extra = any(k > 1 for k in held.values())
                lost += missing
                dup += extra
                ok += not missing and not extra
            out[(design, lname, pname)] = [design, lname, pname, len(schedules), lost, dup, ok]
    return out


run_bad = matrix_of(DESIGNS[0], BUGS['m4-bug-commit']['code'])
run_fix = matrix_of(DESIGNS[2], BUGS['m4-bug-commit']['fix'])
expect(all(run_bad[k] == byrow[k] for k in run_bad) and all(run_fix[k] == byrow[k] for k in run_fix),
       'the loop of the lesson, run on a fake broker with a crash at every point, gives the rows of the crash table for "commit first" and for the keyed fix', GB)
expect(run_bad[(DESIGNS[0], 'clean log', 'in the middle')][4] == 6 and all(r[6] == r[3] for r in run_fix.values()),
       'the wrong loop loses an order in 6 of 6 tries with a crash in the middle, and the fixed loop is right in every try', GB)

stage('16e. m5 floor')
# ---- m5: the floor ------------------------------------------------------------------------------------------------------------------------------------------------
usual = {'%02d:00' % h: float(USUAL[h]) for h in range(24)}


def alerts_of(code, cells):
    sent = []
    ns, _ = run_py(code, {'page': lambda who, what: sent.append(what)})
    for h, n_ in cells:
        ns['check_volume']('%02d:00' % h, n_, usual)
    return sent


month_bug = len(alerts_of(BUGS['m5-bug-floor']['code'], [(h, MAT[d][h]) for d in range(30) for h in range(24)]))
month_fix = len(alerts_of(BUGS['m5-bug-floor']['fix'], [(h, MAT[d][h]) for d in range(30) for h in range(24)]))
day_bug = len(alerts_of(BUGS['m5-bug-floor']['code'], list(enumerate(MAT[14]))))
day_fix = len(alerts_of(BUGS['m5-bug-floor']['fix'], list(enumerate(MAT[14]))))
loss = [(h, MAT[14][h] * 2 // 5 if h in (7, 8) else MAT[14][h]) for h in range(24)]
loss_bug = alerts_of(BUGS['m5-bug-floor']['code'], loss)
loss_fix = alerts_of(BUGS['m5-bug-floor']['fix'], loss)
vr = {r[0]: r for r in RT['volume.rules']['rows']}
expect(month_bug == vr['below 1,000 an hour'][1] and day_bug == vr['below 1,000 an hour'][3] and month_fix == vr['below half of the usual for the hour'][1] and day_fix == vr['below half of the usual for the hour'][3],
       'the check of the lesson, run on the 720 hours, alerts %d times with the floor of 1,000 and %d times with half of the usual level, as the table of rules says' % (month_bug, month_fix), GB)
expect(not any(t.endswith(('07:00', '08:00')) for t in loss_bug) and {'volume is low at 07:00', 'volume is low at 08:00'} <= set(loss_fix),
       'with 60% of the events lost at 07:00 and 08:00 the floor of 1,000 stays quiet and half of the usual level pages for both hours', GB)

stage('16f. m6 merge')
# ---- m6: the merge ------------------------------------------------------------------------------------------------------------------------------------------------
def merge_final(code, delivery, batches):
    m = duckdb.connect()
    m.execute('CREATE SCHEMA warehouse')
    m.execute('CREATE TABLE warehouse.orders (order_id INTEGER, status VARCHAR, total INTEGER, version INTEGER)')
    for batch in batches:
        m.execute('CREATE OR REPLACE TABLE changes (order_id INTEGER, status VARCHAR, total INTEGER, version INTEGER)')
        m.executemany('INSERT INTO changes VALUES (?, ?, ?, ?)', [delivery[i] for i in batch])
        m.execute(code)
    return {r[0]: r[1:] for r in m.execute('SELECT * FROM warehouse.orders').fetchall()}


rnd2 = random.Random(7)
wrong_runs = 0
for seed in range(20):
    orders_ = range(1, 41)
    versions = {o: rnd2.randint(2, 6) for o in orders_}
    allc = [(o, 'v%d' % v, 10 * v, v) for o in orders_ for v in range(1, versions[o] + 1)]
    delivery = allc + rnd2.sample(allc, 15)                    # every change, and 15 repeats (a retry, a replay)
    rnd2.shuffle(delivery)
    batches, cur, seen = [], [], set()
    for i, c in enumerate(delivery):                           # a batch holds one change for each order
        if c[0] in seen:
            batches.append(cur)
            cur, seen = [], set()
        cur.append(i)
        seen.add(c[0])
    batches.append(cur)
    truth = {o: (('v%d' % versions[o]), 10 * versions[o], versions[o]) for o in orders_}
    fixed_ = merge_final(BUGS['m6-c2-bug']['fix'], delivery, batches)
    bad_ = merge_final(BUGS['m6-c2-bug']['code'], delivery, batches)
    expect(fixed_ == {o: tuple(v) for o, v in truth.items()}, 'the fixed merge ends on the newest version of all 40 orders (delivery %d: %d batches, %d changes)' % (seed, len(batches), len(delivery)), GB)
    wrong_runs += bad_ != {o: tuple(v) for o, v in truth.items()}
expect(wrong_runs >= 15, 'the merge of the lesson ends on an old version in %d of 20 deliveries that arrive out of order' % wrong_runs, GB)
twice = merge_final(BUGS['m6-c2-bug']['fix'], [(1, 'a', 1, 1), (1, 'b', 2, 2)], [[0], [1], [1], [0]])
expect(twice == {1: ('b', 2, 2)}, 'the fixed merge applies a change twice, and an old change after a new one, with no effect', GB)

stage('16g. m6 feature')
# ---- m6: the feature query ------------------------------------------------------------------------------------------------------------------------------------
bug.execute("CREATE TABLE orders AS SELECT event_id AS order_id, user_id, ts AS order_ts FROM events WHERE event_type = 'order_placed'")
bug.execute("CREATE TABLE views AS SELECT user_id, ts FROM events WHERE event_type = 'item_view'")
point_of, bucket_of, after_of = {}, {}, {}
for o in ords:
    t, vs = o['ts'], views.get(o['user_id'], [])
    tss = [x[0] for x in vs]
    lo, hi = bisect.bisect_left(tss, t - HOUR), bisect.bisect_left(tss, t)
    h0 = t.replace(minute=0, second=0, microsecond=0)
    a, b = bisect.bisect_left(tss, h0), bisect.bisect_left(tss, h0 + HOUR)
    point_of[o['event_id']], bucket_of[o['event_id']], after_of[o['event_id']] = hi - lo, b - a, b - hi
q_bad, q_fix = dict(bug.execute(BUGS['m6-c4-bug']['code']).fetchall()), dict(bug.execute(BUGS['m6-c4-bug']['fix']).fetchall())
expect(q_bad == bucket_of and q_fix == point_of, 'the join of the lesson counts the views of the clock hour, and the fixed join counts the views of the hour before the order: %d orders' % len(q_fix), GB)
expect(round(sum(q_bad.values()) / M, 3) == MINE['counts']['features']['mean']['bucket'] and round(sum(q_fix.values()) / M, 3) == MINE['counts']['features']['mean']['point in time']
       and sum(1 for k in after_of.values() if k > 0) == n_after, 'the means of the two queries are the recorded means, and %d orders hold a view from after the order' % n_after, GB)


# ----------------------------------------------------------------------------------------------------------------------
# 17. The coding rounds: size_it, run as it is and against exact fractions, and the consumer round (verify_round.py)
# ----------------------------------------------------------------------------------------------------------------------
stage('17. The coding rounds')
G17 = 'coding round'
CH = {c['id']: c for c in DUMP['challenges']}
expect(sorted(CH) == ['m1-ch-size', 'm4-ch', 'm7-ch-design'], 'the course has three rounds: size_it and a consumer, which run, and a design answer on paper', G17)
c1 = CH['m1-ch-size']
sol_ns, sol_out = run_py(c1['sol'])
parsed = []
for line in (l for l in sol_out.split('\n') if l):
    head, tail = line.split(' ', 1)
    parsed.append((int(head), ast.literal_eval(tail)))
PQ_PER_EVENT = sizes['parquet, zstd'][2]
expect([p[0] for p in parsed] == [len(TD), lad[1][2]] and c1['res']['cols'] == ['Events a day', 'average_per_s', 'peak_per_s', 'bytes_per_day', 'bytes_kept'],
       'the solution prints the two calls of the lesson, for today and for year 3, and the result table has the five columns of the dict', G17)
for events, d in parsed:
    avg = Fraction(events, 86400)
    exact = {'average_per_s': round(avg, 1), 'peak_per_s': round(avg * Fraction(str(PEAKX_)), 1),
             'bytes_per_day': round(events * Fraction(str(PQ_PER_EVENT))), 'bytes_kept': round(events * Fraction(str(PQ_PER_EVENT)) * 395)}
    expect(all(Fraction(str(d[k])) == v for k, v in exact.items()) and list(d) == list(exact), 'size_it(%d, %s, %s, 395) is %s, worked out in fractions' % (events, PEAKX_, PQ_PER_EVENT, d), G17)
table = [[format(e, ','), str(d['average_per_s']), str(d['peak_per_s']), format(d['bytes_per_day'], ','), format(d['bytes_kept'], ',')] for e, d in parsed]
expect(table == c1['res']['rows'], 'the result table of the lesson is the table that the solution prints: %s' % table, G17)
fn = sol_ns['size_it']
rnd3, skipped, tested = random.Random(5), 0, 0
for _ in range(400):
    events, peak, per_event, days = rnd3.randint(1000, 10 ** 9), Fraction(rnd3.randint(10, 99), 10), Fraction(rnd3.randint(100, 5000), 10), rnd3.randint(1, 1000)
    got = fn(events, float(peak), float(per_event), days)
    avg = Fraction(events, 86400)
    exact = [round(avg, 1), round(avg * peak, 1), round(events * per_event), round(events * per_event * days)]
    near_tie = [abs((x * 10) % 1 - Fraction(1, 2)) < Fraction(1, 10 ** 6) for x in (avg, avg * peak)] + [abs(x % 1 - Fraction(1, 2)) < Fraction(1, 10 ** 3) for x in (events * per_event, events * per_event * days)]
    if any(near_tie):
        skipped += 1                      # a result that sits on a tie of the rounding: the float and the fraction may round to different sides, and neither is wrong
        continue
    tested += 1
    expect([Fraction(str(got[k])) for k in ('average_per_s', 'peak_per_s', 'bytes_per_day', 'bytes_kept')] == exact, 'size_it(%d, %s, %s, %d) is right' % (events, peak, per_event, days), G17)
expect(tested >= 340, 'size_it was tested on %d random calls and %d were left out because they sit on a tie of the rounding' % (tested, skipped), G17)
wrong_src = c1['sol'].replace("round(average * peak_times, 1)", "round(average + peak_times, 1)")
w_ns, w_out = run_py(wrong_src)
expect(wrong_src != c1['sol'] and w_out != sol_out, 'a solution that adds the peak factor to the average gives other numbers, so the table of the lesson tells it apart', G17)
st_ns, _ = run_py(c1['starter'])
expect(st_ns['size_it'](1, 1, 1, 1) == {} and 'size_it' in c1['sol'], 'the starter returns an empty dict, so the learner has something to write', G17)

# ---- the second round: a consumer that survives every crash (verify_round.py checks the checker, the consumers and the recording) ------------------------------------------------------
c4 = CH['m4-ch']
files_ = ROUND['files']
expect(c4['file'] == 'my_consumer.py' and c4['lang'] == 'python' and c4['sol'].rstrip('\n') == files_['solution'].rstrip('\n') and c4['starter'].rstrip('\n') == files_['starter'].rstrip('\n'),
       'the solution and the starter of the consumer round in the lesson are the files that the checker ran', G17)
SC17 = {s['id']: s for s in DUMP['scenes']}
expect([SC17[i]['type'] for i in ('m4-ch', 'm4-ch-run', 'm4-ch-cmp')] == ['challenge', 'term', 'cmp'] and [SC17[i]['src'] for i in ('m4-ch', 'm4-ch-run', 'm4-ch-cmp')] == [None, 'rec', 'rec'] and [SC17[i]['t'] for i in ('m4-ch', 'm4-ch-run', 'm4-ch-cmp')] == [2, 2, 2],
       'the consumer round has a challenge, a recorded terminal replay and a recorded comparison, all for the senior path', G17)
spans = [s_ for h_ in c4['hints'] for s_ in re.findall(r'`([^`]+)`', h_) if len(s_) >= 8]
expect(len(c4['hints']) == 4 and len(spans) >= 4 and all(s_ in files_['solution'] for s_ in spans), 'the four hints of the consumer round quote code that the solution holds: %s' % spans, G17)
res4 = c4['res']['rows']
calls4 = [len(ROUND['calls']['clean']), len(ROUND['calls']['retry'])]
runs4 = [ROUND['checks']['solution'][0]['runs'], ROUND['checks']['solution'][1]['runs']]
expect(c4['res']['cols'] == ['Check', 'Runs', 'Outcome'] and [r_[0] for r_ in res4] == ['Clean log', 'Log with a producer retry', 'Started again after it finished']
       and res4[0][1:] == ['a crash before each of the %d calls, and a run with no crash' % calls4[0], 'every order once, in all %d runs' % runs4[0]] and res4[1][1:] == ['a crash before each of the %d calls, and a run with no crash' % calls4[1], 'every order once, in all %d runs' % runs4[1]],
       'the result table of the consumer round holds the number of calls and runs that the checker recorded for the solution: %s' % res4, G17)
expect((HERE / 'check_round.py').is_file() and (HERE / 'round' / 'gate_starter.py').is_file() and (HERE / 'round' / 'runner.py').is_file() and (HERE / 'round' / 'roundlib.py').is_file(), 'the checker, the runner and the starter that the lesson names are in the repository', G17)
r = runp([sys.executable, HERE / 'verify_round.py'] + (['--recapture'] if args.recapture else []), timeout=900)
m = re.search(r'verify_round: all checks passed \((\d+) checks, (\d+) controls\)', r.stdout)
expect(r.returncode == 0 and m and 'skipped:' not in r.stdout, 'verify_round.py passes, and the lab of the course was compared with its model: ' + (r.stdout + r.stderr).strip()[-700:], G17)
if m:
    counts['coding round checks'] = int(m.group(1))
    counts['coding round controls'] = int(m.group(2))

# ----------------------------------------------------------------------------------------------------------------------
# 18. The bill of mission 5: the model of the lab, written again, and the rows of the lesson
# ----------------------------------------------------------------------------------------------------------------------
stage('18. The bill')
G18 = 'bill'
PRICE = {'store': 23, 'scan': 5, 'hour': Fraction(1, 10), 'speed': 500}


def js_round(x):
    return math.floor(Fraction(x) + Fraction(1, 2))


def fmt1(x):
    """G.one: one decimal, a trailing zero dropped."""
    s = '%.1f' % float(js_round(Fraction(x) * 10) / 10)
    return s[:-2] if s.endswith('.0') else s


def bytes3(b):
    """G.bytes: decimal units with three significant digits."""
    units, i, v = ['B', 'kB', 'MB', 'GB', 'TB', 'PB'], 0, Fraction(b)
    while True:
        while v >= 1000 and i < len(units) - 1:
            v /= 1000
            i += 1
        s = str(js_round(v)) if i == 0 or v >= 100 else '%.1f' % (js_round(v * 10) / 10) if v >= 10 else '%.2f' % (js_round(v * 100) / 100)
        if float(s) >= 1000 and i < len(units) - 1:
            v = Fraction(s)
            continue
        return s + ' ' + units[i]


def usd(x):
    x = Fraction(x)
    return '$' + (format(js_round(x), ',') if x >= 100 else '%.2f' % (js_round(x * 100) / 100))


def one_day_bytes(layout):
    return next(r[5] for r in RT['layout.queries']['rows'] if r[0] == layout and r[1] == 'one day')       # the bytes of a question, read from the footers of the recorded files


def bill(scale, fmt, layout, keep, per_day_q, size):
    L = {'today': lad[0], 'year 3': lad[1], 'global': lad[2]}[scale]
    t10 = tenths[{'json lines': 'json', 'avro, deflate': 'avro', 'parquet, zstd': 'parquet'}[fmt]]
    stored = L[2] * keep * t10 // 10
    per_query = js_round(Fraction(one_day_bytes(layout) * L[2], len(day_ev))) if fmt == 'parquet, zstd' else L[2] * t10 // 10
    scanned = per_query * per_day_q * 30
    consumers = max(1, math.ceil(Fraction(L[4] if size == 'peak' else L[3]) / PRICE['speed']))
    s_c, q_c, r_c = Fraction(stored, 10 ** 12) * PRICE['store'], Fraction(scanned, 10 ** 12) * PRICE['scan'], consumers * 720 * PRICE['hour']
    return {'stored': stored, 'per_query': per_query, 'consumers': consumers, 'store': s_c, 'scan': q_c, 'run': r_c, 'total': s_c + q_c + r_c}


QD = {(r[0], r[1]): r for r in RT['layout.queries']['rows']}
UNIT = {'kB': 10 ** 3, 'MB': 10 ** 6, 'GB': 10 ** 9}
expect(all(Fraction(r[4].split()[0]) * UNIT[r[4].split()[1]] == r[5] for r in QD.values()), 'the bytes of every recorded question are the number that DuckDB printed, with its unit: %s' % [r[4] for r in QD.values()], G18)
S_ = [('year 3', 'json lines', 'by hour', 395, 1000, 'peak'), ('year 3', 'parquet, zstd', 'by hour', 395, 1000, 'peak'), ('year 3', 'parquet, zstd', 'by day', 395, 1000, 'peak'),
      ('year 3', 'parquet, zstd', 'by day', 30, 1000, 'peak'), ('year 3', 'parquet, zstd', 'by day', 30, 1000, 'average')]
K_ = [bill(*s) for s in S_]


def scene_of(sid):
    prefix = next(p[:-3] for p, s in STRINGS if p.endswith('.id') and p.startswith('ch[') and s == sid)
    return {p[len(prefix) + 1:]: s for p, s in STRINGS if p.startswith(prefix + '.')}


lev = scene_of('m5-cmp-levers')
shown = [[lev['rows[%d][%d]' % (i, j)] for j in range(1, 5)] for i in range(5)]
mine = [[usd(k['store']), usd(k['scan']), usd(k['run']), usd(k['total'])] for k in K_]
expect(shown == mine, 'the five rows of the bill are the five rows that the model of the lab gives, worked out here: %s' % [m[3] for m in mine], G18)
expect([k['consumers'] for k in K_] == [4, 4, 4, 4, 1] and K_[0]['scan'] > K_[0]['store'] and all(K_[i]['total'] < K_[i - 1]['total'] for i in range(1, 5)), 'the bill falls with every change, and the consumers are 4 for the peak and 1 for the average', G18)
share = lambda a, b: round(100 * a / b)           # noqa: E731
for phrase in ('the bill is **%s** a month' % usd(K_[0]['total']), '**%d%%** of it is scanning' % share(K_[0]['scan'], K_[0]['total']), 'each question reads a day of JSON lines, **%s**' % bytes3(K_[0]['per_query']),
               'Storage is **%d%%**' % share(K_[0]['store'], K_[0]['total']), 'takes scanning from **%s** to **%s**' % (usd(K_[0]['scan']), usd(K_[1]['scan'])), 'A question reads only the columns that it needs: **%s**' % bytes3(K_[1]['per_query']),
               'from **%s** to **%s**' % (usd(K_[0]['store']), usd(K_[1]['store'])), 'Scanning falls to **%s**' % usd(K_[2]['scan']),
               'Keeping 30 days saves **%s**, **%d%%** of what is left' % (usd(K_[2]['store'] - K_[3]['store']), share(K_[2]['store'] - K_[3]['store'], K_[3]['total'])),
               'saves **%s**' % usd(K_[3]['run'] - K_[4]['run']), 'The total with the peak kept is **%s**' % usd(K_[3]['total']),
               'In the recording of mission 3 the same day read **%s** against **%s**' % (QD[('by day', 'one day')][4], QD[('by hour', 'one day')][4])):
    expect(says(phrase), 'the lessons say: %s' % phrase, G18)
fmt_scene = scene_of(next(s for p, s in STRINGS if p.endswith('.id') and p.startswith('ch[') and s.startswith('m1-cmp-format')))
ratio_col = [fmt_scene['rows[%d][3]' % i] for i in range(11)]
expect(ratio_col == [fmt1(Fraction(sizes['json lines'][1], r[1])) for r in RT['formats.sizes']['rows']], 'the column "times smaller than JSON lines" is the JSON lines bytes divided by the bytes of each format', G18)

# ----------------------------------------------------------------------------------------------------------------------
# 19. The numbers that the lessons write by hand
# ----------------------------------------------------------------------------------------------------------------------
stage('19. The numbers by hand')
G19 = 'hand-typed numbers'
HAND, DOCS = {}, {}


def claim(tokens, text, ok):
    for t_ in tokens.split():
        HAND[t_] = (text, bool(ok))


J, PQB = sizes['json lines'][1], sizes['parquet, zstd'][1]
claim('86400', 'a day has 24 x 60 x 60 = 86,400 seconds', 24 * 60 * 60 == 86400)
claim('7.7', 'JSON lines are 7.7 times CSV with gzip', fmt1(Fraction(J, sizes['csv, gzip'][1])) == '7.7')
claim('6.7', 'JSON lines are 6.7 times Avro with deflate', fmt1(Fraction(J, sizes['avro, deflate'][1])) == '6.7')
claim('10.6', 'JSON lines are 10.6 times Parquet with 16-byte ids', fmt1(Fraction(J, sizes['parquet, zstd, ids as 16-byte uuid'][1])) == '10.6')
claim('9.1', 'JSON lines are 9.1 times the sorted Parquet file', fmt1(Fraction(J, sizes['parquet, zstd, sorted by user and time'][1])) == '9.1')
claim('4.4', 'CSV is 4.4 times Parquet with zstd', fmt1(Fraction(sizes['csv'][1], PQB)) == '4.4')
claim('33.1 1657.1 8812759285 440637964250', 'the four numbers that size_it prints for today and for year 3', [str(parsed[0][1]['peak_per_s']), str(parsed[1][1]['peak_per_s']), str(parsed[0][1]['bytes_kept']), str(parsed[1][1]['bytes_kept'])] == ['33.1', '1657.1', '8812759285', '440637964250'])
claim('347 1667 443', '30 million events a day: 347 a second, about 1,667 at the peak factor, and 395 days of Parquet are 443 GB', [js_round(Fraction(30 * 10 ** 6, 86400)), js_round(Fraction(30 * 10 ** 6, 86400) * Fraction(str(PEAKX_))), bytes3(30 * 10 ** 6 * Fraction(str(PQ_PER_EVENT)) * 395)] == [347, 1667, '443 GB'])
bound10 = {r[0]: r for r in win_rows}['bound 10 s, allowed 0 s']
claim('2824 35.3', 'a bound of 10 seconds leaves %d of %d windows exact (%s%%)' % (len(TRUTH) - bound10[4], len(TRUTH), fmt1(100 - bound10[5])), [len(TRUTH) - bound10[4], fmt1(100 - bound10[5])] == [2824, '35.3'])
claim('10000', 'layout.py writes row groups of 10,000 rows', re.search(r'\bRG\s*=\s*10000\b|ROW_GROUP_SIZE\s+10000', F['layout.py']) is not None)
lay = {r[0]: r for r in RT['layout.layouts']['rows']}
claim('2.2', 'five-minute folders take 2.2 times the bytes of day folders for the same rows', fmt1(Fraction(lay['by five minutes'][2], lay['by day'][2])) == '2.2')
srt = {(r[0], r[1]): r for r in RT['layout.sorts']['rows']}
claim('165.1 36.9', 'sorted by user reads 165.1 times less for one user and reads 36.9 times more for one hour', [fmt1(Fraction(srt[('in arrival order', 'one user')][4], srt[('sorted by user', 'one user')][4])), fmt1(Fraction(srt[('sorted by user', 'one hour')][4], srt[('in arrival order', 'one hour')][4]))] == ['165.1', '36.9'])
d1, d3, dg = lad[0][7], lad[1][7], lad[2][7]
claim('930 77.5', 'a day of Parquet today is %d bytes: an hour is %s and five minutes %s' % (d1, bytes3(Fraction(d1, 24)), bytes3(Fraction(d1, 288))), [bytes3(Fraction(d1, 24)), bytes3(Fraction(d1, 288))] == ['930 kB', '77.5 kB'])
claim('46.5 3.87', 'at year 3 an hour of Parquet is 46.5 MB and five minutes 3.87 MB', [bytes3(Fraction(d3, 24)), bytes3(Fraction(d3, 288))] == ['46.5 MB', '3.87 MB'])
claim('4.65 387 218', 'at global size an hour is 4.65 GB, five minutes 387 MB, and a day is about 218 files of 512 MB', [bytes3(Fraction(dg, 24)), bytes3(Fraction(dg, 288)), round(Fraction(dg, 512 * 10 ** 6))] == ['4.65 GB', '387 MB', 218])
claim('105120', 'five-minute folders are 288 a day, 105,120 a year', 288 * 365 == 105120 and 24 * 60 // 5 == 288)
claim('13.3 1333 133', 'a refresh every 30 seconds: 400 stores read 13.3 a second, 40,000 stores 1,333, and every 5 minutes 133', [fmt1(Fraction(400, 30)), js_round(Fraction(40000, 30)), js_round(Fraction(40000, 300))] == ['13.3', 1333, 133])
claim('1003', 'the producer sends order 1003 twice in the log with a retry', RETRY.count(1003) == 2 and CLEAN.count(1003) == 1)
claim('5948', 'a repair that appends writes the %d early rows and then the %d rows of the whole hour: %d' % (early, len(hour_ev), early + len(hour_ev)), early + len(hour_ev) == 5948 and len(hour_ev) == 2991)
claim('43200 432 7.2 43.2 4.3 99.9 99.99', 'a month of 30 days has 43,200 minutes: 1% is 432 minutes (7.2 hours), 0.1% is 43.2, 0.01% is 4.32', [30 * 1440, Fraction(30 * 1440, 100), Fraction(30 * 1440, 100) / 60, Fraction(30 * 1440, 1000), fmt1(Fraction(30 * 1440, 10000))] == [43200, 432, Fraction(36, 5), Fraction(216, 5), '4.3'])
claim('42.6', 'the usual level at 08:00 is 42.6 times the usual level at 03:00', fmt1(USUAL[8] / USUAL[3]) == '42.6')
claim('1097', 'a loss of 60%% at 07:00 on the recorded day leaves 40%% of %d events' % MAT[14][7], MAT[14][7] * 2 // 5 == 1097)
claim('3000', 'a floor of 3,000 an hour is exceeded in one hour of the recorded day: 08:00', [h for h in range(24) if MAT[14][h] >= 3000] == [8])
claim('91.56 1512 1891 10.13 72.07 370 9.23 307 0.77 298 480 9.36 61.5', 'the bill of mission 5 as the model of the lab gives it', shown == mine and bytes3(K_[1]['per_query']) == '480 MB' and bytes3(K_[2]['per_query']) == '61.5 MB')
OPD3_ = orders_today * 50
claim('701550', 'year 3 has 50 times the %d orders of today: %d a day' % (orders_today, OPD3_), OPD3_ == 701550)
claim('329', 'at global size 164,500 events a second need 329 consumers of 500', math.ceil(Fraction(lad[2][4]) / 500) == 329)
DOCS.update({'500': 'one consumer handles 500 events a second: the assumption of the example, said in the lesson', '4711': 'an order number that the lesson makes up for the cancel scenario'})
for claim_, ok in sorted({text: ok for text, ok in HAND.values()}.items()):
    expect(ok, 'a number that the lessons write by hand: %s' % claim_, G19)

TOKEN = re.compile(r'\d[\d,.]*\d|\d')
SKIP_KEYS = {'code', 'fix', 'sol', 'starter', 'id', 'color', 'file', 'cmd'}


def known_numbers(root):
    out = set()

    def walk(x):
        if isinstance(x, dict):
            for k, v in x.items():
                walk(k)
                walk(v)
        elif isinstance(x, list):
            for v in x:
                walk(v)
        elif isinstance(x, (int, float)) and not isinstance(x, bool):
            out.add(str(x))
            for d in (0, 1, 2):                                   # the same number rounded, as a lesson writes it
                out.add('%.*f' % (d, x))
                out.add(('%.*f' % (d, x)).rstrip('0').rstrip('.') if d else '%.0f' % x)
            if abs(x) >= 1000:                                    # in bytes with three digits, or in millions
                for unit in (1e3, 1e6, 1e9, 1e12, 1e15):
                    v = abs(x) / unit
                    if 1 <= v < 1000:
                        out.add('%.*f' % (2 if v < 10 else 1 if v < 100 else 0, v))
                out.add('%.1f' % (abs(x) / 1e6))
        elif isinstance(x, str):
            out.update(m.group(0).replace(',', '') for m in TOKEN.finditer(x))
    walk(root)
    return out


def hand_typed(strings, known, explained):
    """The numbers of two digits or more in the text of the lessons (not the code) that neither the recording nor the lists above explain: {number: where}."""
    out = {}
    for path, s in strings:
        if path.rsplit('.', 1)[-1] in SKIP_KEYS:
            continue
        for m in TOKEN.finditer(s):
            tok = m.group(0).replace(',', '')
            if sum(ch_.isdigit() for ch_ in tok) >= 2 and tok not in known and tok not in explained:
                out.setdefault(tok, path)
    return out


KNOWN = known_numbers({k: v for k, v in REAL.items() if k != 'files'}) | known_numbers({k: v for k, v in ROUND.items() if k not in ('files', 'diff')})
loose = hand_typed(STRINGS, KNOWN, set(HAND) | set(DOCS))
expect(not loose, 'every number of two digits or more in the text of the lessons is in the recording or is explained in this file%s' % ('' if not loose else ': ' + ', '.join('%s (%s)' % kv for kv in sorted(loose.items()))), G19)
control_ = hand_typed(STRINGS + [('control', 'The load takes 4,321 rows and 87 minutes.')], KNOWN, set(HAND) | set(DOCS))
expect(set(control_) == {'4321'}, 'the scan finds a number that somebody types into a lesson and the recording does not hold (the control found: %s)' % sorted(control_), G19)
expect(not says('the bill is **$1,981** a month') and says('the bill is **$1,891** a month'), 'the check of a sentence of the lessons finds a bill with one digit changed', G19)


# ----------------------------------------------------------------------------------------------------------------------
# 8. What this file worked out, compared with the recording. Then the controls: one value of the recording is changed at a time.
# ----------------------------------------------------------------------------------------------------------------------
stage('8. The comparison with the recording')


def cmp_tree(mine, real, path, group):
    if isinstance(mine, dict):
        expect(isinstance(real, dict), '%s is a set of counts' % path, group)
        if isinstance(real, dict):
            for k in mine:
                if k not in real:
                    expect(False, '%s has no %s' % (path, k), group)
                else:
                    cmp_tree(mine[k], real[k], path + '.' + k, group)
    elif isinstance(mine, list):
        ok = isinstance(real, list) and len(mine) == len(real)
        expect(ok, '%s has %d items' % (path, len(mine)), group)
        if ok:
            for i, (a, b) in enumerate(zip(mine, real)):
                cmp_tree(a, b, '%s[%d]' % (path, i), group)
    else:
        expect(mine == real, '%s is %r in the recording and %r here' % (path, real, mine), group)
        if SINK is None:
            counts['values'] = counts.get('values', 0) + 1


RELATIONS_ONLY = {'formats.sizes': 'the Parquet, Avro and gzip bytes come from DuckDB, fastavro and zlib: CSV and JSON lines are counted line by line, the rest is checked by relation and by --recapture',
                  'formats.columns': 'the sizes of the columns are read from the footer of the Parquet file: the names, the shares and the sum are checked, the bytes by --recapture'}


def compare(real):
    for name in real['tables']:
        expect(name in MINE['tables'] or name in RELATIONS_ONLY, 'the recorded table %s is worked out in this file or named as checked by relation only' % name, 'tables')
    for name, rows in MINE['tables'].items():
        t = real['tables'].get(name)
        if t is None:
            expect(False, 'the recording has no table %s' % name, 'tables')
            continue
        rec, skip = t['rows'], PARTIAL.get(name, set())
        first = None
        if len(rec) != len(rows):
            first = 'it has %d rows and this file worked out %d' % (len(rec), len(rows))
        else:
            for i, (a, b) in enumerate(zip(rec, rows)):
                if len(a) != len(b):
                    first = 'row %d has %d cells and this file worked out %d' % (i, len(a), len(b))
                    break
                for j in range(len(b)):
                    if j not in skip and a[j] != b[j]:
                        first = 'row %d, column %s: the recording has %r and this file worked out %r' % (i, t['cols'][j], a[j], b[j])
                        break
                if first:
                    break
        expect(first is None, 'the table %s is the one that this file worked out%s' % (name, ': ' + first if first else ''), 'tables')
        if SINK is None and first is None:
            counts['cells'] = counts.get('cells', 0) + sum(len(r) - len([j for j in range(len(r)) if j in skip]) for r in rows)
    for name, c in MINE['counts'].items():
        if name not in real['counts']:
            expect(False, 'the recording has no counts %s' % name, 'counts')
        else:
            cmp_tree(c, real['counts'][name], 'counts.' + name, 'counts')
    for name, text in MINE['text'].items():
        expect(real['text'].get(name) == text, 'the recorded text %s is the one that this file worked out' % name, 'texts')


compare(REAL)

stage('8b. The controls')
rnd = random.Random(20260301)


def mutate(v):
    if isinstance(v, bool):
        return not v
    if isinstance(v, int):
        return v + 1
    if isinstance(v, float):
        return v + 0.5
    if isinstance(v, str):
        return v + 'x'
    return 0


def leaf_paths(o, path=()):
    if isinstance(o, dict):
        for k, v in o.items():
            yield from leaf_paths(v, path + (k,))
    elif isinstance(o, list):
        for i, v in enumerate(o):
            yield from leaf_paths(v, path + (i,))
    else:
        yield path


def deep(o):
    return json.loads(json.dumps(o))


def noticed(make, what):
    global SINK
    SINK = []
    try:
        compare(make())
        hit = bool(SINK)
    finally:
        SINK = None
    expect(hit, 'control: %s was not noticed' % what, 'controls')


def set_at(o, path, v):
    for k in path[:-1]:
        o = o[k]
    o[path[-1]] = v


for name, rows in MINE['tables'].items():
    skip = PARTIAL.get(name, set())
    cells = [(i, j) for i, row in enumerate(rows) for j in range(len(row)) if j not in skip]
    for i, j in rnd.sample(cells, min(len(cells), 4)):
        def make(name=name, i=i, j=j):
            r2 = dict(REAL, tables=dict(REAL['tables']))
            t = deep(REAL['tables'][name])
            t['rows'][i][j] = mutate(t['rows'][i][j])
            r2['tables'][name] = t
            return r2
        noticed(make, 'the cell in row %d, column %d of %s was changed' % (i, j, name))

    def drop(name=name):
        r2 = dict(REAL, tables=dict(REAL['tables']))
        t = deep(REAL['tables'][name])
        t['rows'].pop()
        r2['tables'][name] = t
        return r2
    noticed(drop, 'the last row of %s was removed' % name)

    def extra(name=name):
        r2 = dict(REAL, tables=dict(REAL['tables']))
        t = deep(REAL['tables'][name])
        t['rows'].append(list(t['rows'][0]))
        r2['tables'][name] = t
        return r2
    noticed(extra, 'a row was added to %s' % name)

for name, c in MINE['counts'].items():
    paths = list(leaf_paths(c))
    for path in (paths if len(paths) <= 40 else rnd.sample(paths, 40)):
        def make(name=name, path=path):
            r2 = dict(REAL, counts=dict(REAL['counts']))
            cc = deep(REAL['counts'][name])
            cur = cc
            for k in path:
                cur = cur[k]
            set_at(cc, path, mutate(cur))
            r2['counts'][name] = cc
            return r2
        noticed(make, 'the value %s of counts.%s was changed' % ('/'.join(str(k) for k in path), name))
for name in MINE['text']:
    def make(name=name):
        r2 = dict(REAL, text=dict(REAL['text']))
        r2['text'][name] = REAL['text'][name] + ' '
        return r2
    noticed(make, 'the text %s was changed' % name)

# ----------------------------------------------------------------------------------------------------------------------
# 9. The lint of the course
# ----------------------------------------------------------------------------------------------------------------------
stage('9. The lint')
r = runp(['node', ROOT / 'dev' / 'lint-content.js', 'system-design'], cwd=ROOT)
expect(r.returncode == 0 and 'lint clean' in r.stdout, 'the lint of the course is clean: ' + (r.stdout + r.stderr)[-300:].replace('\n', ' '), 'lint')

# ----------------------------------------------------------------------------------------------------------------------
# 10. The whole recording again
# ----------------------------------------------------------------------------------------------------------------------
if args.recapture:
    stage('10. The recording again')
    tmp = pathlib.Path(tempfile.mkdtemp(prefix='sd-recapture-')) / 'real.js'
    r = runp(PY + [HERE / 'capture_sd.py', '--out', tmp], cwd=HERE)
    if r.returncode:
        bad('the recorder failed: ' + (r.stdout + r.stderr)[-600:])
    else:
        again, was = load_real(tmp), json.loads(json.dumps(REAL))
        again['meta']['recorded_on'] = was['meta']['recorded_on']
        diff = []

        def walk(a, b, path):
            if isinstance(a, dict) and isinstance(b, dict):
                for k in sorted(set(a) | set(b)):
                    if k not in a or k not in b:
                        diff.append(path + '/' + k)
                    else:
                        walk(a[k], b[k], path + '/' + k)
            elif a != b:
                diff.append(path)
        walk(again, was, '')
        expect(not diff, 'the recording made again on this machine is js/real.js, apart from the date. It differs in: %s' % ', '.join(diff[:8]), 'recapture')
else:
    print('note: --recapture was not given, so the bytes of the Parquet, Avro and gzip files and the error messages of DuckDB were not checked against a new recording.')

total = sum(counts.values())
print('checks: ' + ', '.join('%s %d' % (k, v) for k, v in counts.items()) + ' (%d in all, %.0f s)' % (total, time.time() - T0))
if problems:
    print('%d problem%s' % (len(problems), '' if len(problems) == 1 else 's'))
    sys.exit(1)
print('all checks passed')
