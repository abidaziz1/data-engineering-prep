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
 5. The code that a lesson calls wrong is run as it is and so is its fix: the consumer count, the window query, the partition column, the commit order, the volume floor, the merge and the feature join.
 6. The coding round (size_it) is run on the examples of the lesson and on random inputs against exact fractions.
 7. The numbers that the lessons write by hand: every number of three digits or more in the text is a recorded number, a number worked out from recorded numbers, or on a list of documented values.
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
