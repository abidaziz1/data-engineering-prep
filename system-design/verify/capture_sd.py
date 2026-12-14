#!/usr/bin/env python3
"""Record what real DuckDB, Parquet, Avro, CSV and JSON files do, for the system design course.

The programs of system-design/verify/project run as they are, from a scratch copy. events.py is a seeded generator of Brewline app events (30 days, 13 columns, made-up
users, a daily rhythm, a few late events). formats.py writes the same events as CSV, JSON lines, Avro and Parquet and measures the bytes. layout.py writes them in three folder
layouts and asks DuckDB how many files and how much data each question reads. skew.py hashes keys into partitions. traffic.py counts the busiest second, minute and hour. backlog.py
runs a consumer of fixed speed over one day at today's size. semantics.py crashes a consumer at every point and counts the rows. windows.py counts events per five minute window
with a watermark and compares it with the truth. features.py builds one feature three ways and counts the orders where the versions differ. volume.py counts the events of every
hour of the 30 days and tries four alert rules on normal days and on a day with a made-up failure. stores.py counts the orders of each of the 12 stores for every hour and tries
three alert rules for one store. The capacity ladder is arithmetic on the recorded numbers. Everything is made-up data. Nothing is timed.

Not recorded: Kafka, Kinesis, Flink, Spark, S3, Snowflake, BigQuery, Redshift, Airflow or any cloud. The lessons say which is which.

Usage:   python system-design/verify/capture_sd.py [--out system-design/js/real.js]      (run with an interpreter that has duckdb and fastavro)
Needs:   pip install -r system-design/verify/requirements.txt. No server, no Docker, no network after the install.
"""
import argparse
import datetime
import importlib.metadata as md
import json
import pathlib
import shutil
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.dont_write_bytecode = True
import sdlib                                      # noqa: E402
from sdlib import R, T, PROJECT, num, parts, one, table  # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument('--out', default=str(HERE.parent / 'js' / 'real.js'))
args = ap.parse_args()

for f in sorted(PROJECT.glob('*.py')):
    R['files'][f.name] = f.read_text()

work = pathlib.Path(tempfile.mkdtemp(prefix='sysdesign-record-'))
for f in PROJECT.glob('*.py'):
    shutil.copy(f, work / f.name)
sdlib.WORK = work

V = {p: md.version(p) for p in ('duckdb', 'fastavro')}
R['meta'].update({'duckdb': V['duckdb'], 'fastavro': V['fastavro'], 'python': '%d.%d.%d' % sys.version_info[:3], 'recorded_on': datetime.date.today().isoformat(),
                  'note': 'Recorded by system-design/verify/capture_sd.py. No Kafka, Flink, Spark, object store, warehouse or cloud service was used.'})
T('tool.versions', 'python --version\nPython %s\n\npip list | grep -E "duckdb|fastavro"\n%s' % (R['meta']['python'], '\n'.join('%s %s' % (k, v) for k, v in V.items())))


def run(name, key, *a, hide=None):
    """Run a program of the project. hide: a prefix of long lines that stay out of the recorded text (the parsed output keeps them)."""
    rc, out = sdlib.program(name, *a)
    assert rc == 0, '%s failed with %d: %s' % (name, rc, out[-900:])
    shown = out if not hide else '\n'.join(l for l in out.split('\n') if not l.startswith(hide))
    T(key, 'python ' + ' '.join((name,) + a) + '\n' + shown)
    return out


def to_bytes(s):
    """DuckDB prints sizes as '40.8 kB' or '9.3 MB'. A kilobyte is 1,000 bytes there."""
    v, unit = s.split()
    return int(round(float(v) * {'B': 1, 'kB': 1000, 'MB': 1000 ** 2, 'GB': 1000 ** 3}[unit]))


# ---- the events ------------------------------------------------------------------------------------------------------------------------------------------
out = run('events.py', 'events.run')
n_events, n_users, n_sessions = one(out, r'^(\d+) events, (\d+) users, (\d+) sessions$', int)
sys.path.insert(0, str(work))
import events as ev                               # noqa: E402

rows = ev.make_events()
assert len(rows) == n_events


def as_json(e):
    return json.dumps({c: (str(e[c]) if isinstance(e[c], datetime.datetime) else e[c]) for c in ev.COLUMNS})


T('events.head', '\n'.join(as_json(e) for e in rows[:3]))
first_order = next(e for e in rows if e['event_type'] == 'order_placed')
T('events.order', as_json(first_order))
first_late = next(e for e in rows if (e['received_at'] - e['ts']).total_seconds() > 3600)
T('events.late', as_json(first_late))
R['text']['events.csv_header'] = ','.join(ev.COLUMNS)
types = {}
for e in rows:
    types[e['event_type']] = types.get(e['event_type'], 0) + 1
R['tables']['events.types'] = table(['event_type', 'events', 'share'], [[k, v, round(100 * v / len(rows), 1)] for k, v in sorted(types.items(), key=lambda kv: (-kv[1], kv[0]))])
R['counts']['events'] = {'events': n_events, 'users': n_users, 'sessions': n_sessions, 'days': ev.DAYS, 'columns': len(ev.COLUMNS), 'seed': ev.SEED, 'sessions_per_day': ev.SESSIONS_PER_DAY,
                         'start': str(ev.START.date()), 'per_session': round(n_events / n_sessions, 1), 'stores': ev.STORES, 'skus': len(ev.SKUS), 'event_kinds': len(types),
                         'column_names': ev.COLUMNS}
del rows

# ---- formats ---------------------------------------------------------------------------------------------------------------------------------------------
out = run('formats.py', 'formats.run')
R['tables']['formats.sizes'] = table(['format', 'bytes', 'per_event'], [[p[0], int(p[1]), float(p[2])] for p in parts(out, 'format')])
R['tables']['formats.columns'] = table(['column', 'bytes', 'share', 'per_event'], [[p[0], int(p[1]), float(p[2]), float(p[3])] for p in parts(out, 'column')])
R['tables']['formats.distinct'] = table(['column', 'distinct'], [[p[0], int(p[1])] for p in parts(out, 'distinct')])
data, whole = one(out, r'^columns: (\d+) bytes of column data in the zstd file, (\d+) bytes in the file$', int)
R['counts']['formats'] = {'events': n_events, 'column_data_bytes': data, 'file_bytes': whole, 'files': one(out, r'^done: (\d+) files')}
assert R['counts']['formats']['files'] == len(R['tables']['formats.sizes']['rows'])
per = {r[0]: r[2] for r in R['tables']['formats.sizes']['rows']}

# ---- layout ----------------------------------------------------------------------------------------------------------------------------------------------
out = run('layout.py', 'layout.run')
R['tables']['layout.layouts'] = table(['layout', 'files', 'bytes', 'average', 'smallest', 'largest'], [[p[0]] + [int(x) for x in p[1:]] for p in parts(out, 'layout')])
qrows = []
for p in parts(out, 'query'):
    a, b = p[2].split(' of ')
    qrows.append([p[0], p[1], int(a), int(b), p[3], to_bytes(p[3]), int(p[4])])
R['tables']['layout.queries'] = table(['layout', 'question', 'files_read', 'files_total', 'data_read', 'data_bytes', 'matched'], qrows)
R['tables']['layout.sorts'] = table(['file', 'question', 'row_groups', 'not_ruled_out', 'bytes_needed'],
                                    [[p[0], p[1], int(p[2]), int(p[3]), int(p[4])] for p in parts(out, 'sort')])
R['tables']['layout.erase'] = table(['layout', 'files_holding_the_user', 'files_total', 'bytes_to_rewrite'], [[p[0], int(p[1]), int(p[2]), int(p[3])] for p in parts(out, 'erase')])
R['tables']['layout.tree'] = table(['layout', 'path', 'bytes'], [[p[0], p[1], int(p[2])] for p in parts(out, 'tree')])
c = parts(out, 'compact')[0]
R['counts']['compact'] = {'day': c[0].replace('day ', ''), 'files_before': int(c[1]), 'bytes_before': int(c[2]), 'files_after': int(c[3]), 'bytes_after': int(c[4])}

# ---- skew ------------------------------------------------------------------------------------------------------------------------------------------------
out = run('skew.py', 'skew.run')
R['tables']['skew.keys'] = table(['key', 'partitions', 'biggest_share', 'average_share', 'ratio'], [[p[0], int(p[1]), float(p[2]), float(p[3]), float(p[4])] for p in parts(out, 'skew')])
heavy = one(out, r'^users: (\d+) users, the heaviest user sent (\d+) events \(([\d.]+)% of all\)', str)
top1 = one(out, r'^users: the heaviest 1% of users \((\d+) users\) sent ([\d.]+)% of all events', str)
top10 = one(out, r'^users: the heaviest 10% of users \((\d+) users\) sent ([\d.]+)% of all events', str)
R['counts']['skew'] = {'users': int(heavy[0]), 'heaviest_events': int(heavy[1]), 'heaviest_share': float(heavy[2]), 'top1_users': int(top1[0]), 'top1_share': float(top1[1]),
                       'top10_users': int(top10[0]), 'top10_share': float(top10[1])}

# ---- traffic ---------------------------------------------------------------------------------------------------------------------------------------------
out = run('traffic.py', 'traffic.run')
TR = {}
for tag in ('sample', 'today'):
    ev_n, ev_days = one(out, r'^%s events: (\d+) rows over (\d+) days' % tag, int)
    avg = {p[0].replace('per ', ''): float(p[1]) for p in parts(out, tag + ' average')}
    busy = {p[0]: [p[1], int(p[2]), float(p[3]), float(p[4])] for p in parts(out, tag + ' busiest')}
    TR[tag] = {'events': ev_n, 'days': ev_days, 'average': avg, 'busiest': busy}
    R['tables']['traffic.' + tag] = table(['window', 'starts', 'events', 'per_second', 'times_average'], [[k] + v for k, v in busy.items()])
rh = parts(out, 'rhythm')
R['counts']['traffic'] = dict(TR, rhythm={'busiest_hour': rh[0][1], 'busiest_share': float(rh[0][2].split('%')[0]), 'busiest_times': float(rh[0][3].split()[0]),
                                          'quietest_hour': rh[1][1], 'quietest_share': float(rh[1][2].split('%')[0]), 'quietest_times': float(rh[1][3].split()[0])},
                              order=int(parts(out, 'order')[0][1]), order_share=float(parts(out, 'order')[0][2]),
                              orders={'sample': int(parts(out, 'sample orders')[0][1]), 'sample_share': float(parts(out, 'sample orders')[0][2]),
                                      'today': int(parts(out, 'today orders')[0][1]), 'today_share': float(parts(out, 'today orders')[0][2])})
R['tables']['traffic.late'] = table(['arrived', 'events', 'share'], [[p[0].replace(' after it happened', ''), int(p[1]), float(p[2])] for p in parts(out, 'late')])
R['tables']['traffic.hours'] = table(['hour', 'events', 'share'], [[p[0], int(p[1]), float(p[2])] for p in parts(out, 'hour')])
assert len(R['tables']['traffic.hours']['rows']) == 24

# ---- backlog ---------------------------------------------------------------------------------------------------------------------------------------------
out = run('backlog.py', 'backlog.run', hide='curve: ')
R['tables']['backlog.consumers'] = table(['per_second', 'most_waiting', 'longest_wait_s', 'at', 'seconds_over_a_minute', 'empty_from'],
                                         [[int(p[0].split()[0]), int(p[1]), int(p[2]), p[3], int(p[4]), p[5]] for p in parts(out, 'consumer')])
curve = {int(p[0]): [int(v) for v in p[1].split()] for p in parts(out, 'curve')}
assert all(len(v) == 180 for v in curve.values()) and set(curve) == {r[0] for r in R['tables']['backlog.consumers']['rows']}
arr = parts(out, 'arrivals')[0]
R['counts']['backlog'] = {'events': one(out, r'^events: (\d+) in one day'), 'per_second': float(one(out, r'\| ([\d.]+) a second on average', str)),
                          'busiest_second': int(arr[1]), 'busiest_minute': int(arr[3]), 'busiest_hour': int(arr[5]), 'curve': curve, 'curve_step_seconds': 600}

# ---- backfill --------------------------------------------------------------------------------------------------------------------------------------------
out = run('backfill.py', 'backfill.run')
units = {('day' if p[0].startswith('the day') else 'hour'): int(p[1].split()[0]) for p in parts(out, 'unit')}
R['tables']['backfill.arrived'] = table(['unit', 'by', 'arrived', 'missing', 'missing_share'], [[p[0], p[1].replace('by ', ''), int(p[2]), int(p[4]), float(p[5])] for p in parts(out, 'arrived')])
reruns = []
for p in parts(out, 'rerun'):
    if p[2] == 'failed':
        reruns.append([p[0], int(p[1].split()[1]), 'failed', None, None, None, p[3]])
    else:
        reruns.append([p[0], int(p[1].split()[1]), 'ok', int(p[2].split()[0]), int(p[3].split()[0]), int(p[4].split()[0]), ''])
R['tables']['backfill.reruns'] = table(['job', 'run', 'outcome', 'rows', 'files', 'distinct_ids', 'error'], reruns)
rep = parts(out, 'repair')[0]
early, full, late_added = int(rep[0].split()[4]), int(rep[2].split()[0]), int(rep[3].split()[0])
R['counts']['backfill'] = {'day_events': units['day'], 'hour_events': units['hour'], 'repair': {'early_rows': early, 'full_rows': full, 'added': late_added},
                           'upsert_rows': [int(p[1].split()[0]) for p in parts(out, 'upsert')], 'plain_insert_error': parts(out, 'insert')[0][2]}
assert early + late_added == full and R['counts']['backfill']['hour_events'] == full

# ---- semantics -------------------------------------------------------------------------------------------------------------------------------------------
out = run('semantics.py', 'semantics.run')
sem = [[p[0], p[1], p[2], int(p[3]), int(p[4]), int(p[5]), int(p[6])] for p in parts(out, 'semantics')]
R['tables']['semantics.matrix'] = table(['design', 'log', 'crash', 'schedules', 'lost', 'duplicated', 'correct'], sem)
R['counts']['semantics'] = {'schedules': sum(r[3] for r in sem), 'designs': len({r[0] for r in sem}), 'messages_clean': 6, 'messages_retry': 7}

# ---- windows ---------------------------------------------------------------------------------------------------------------------------------------------
out = run('windows.py', 'windows.run')
wn, we = one(out, r'^truth: (\d+) windows of 300 seconds \| (\d+) events', int)
pr = parts(out, 'processing')[0]
R['tables']['windows.strategies'] = table(['strategy', 'dropped', 'share', 'corrections', 'wrong_windows', 'wrong_share', 'median_wait', 'p95_wait', 'longest_wait'],
                                          [[p[0], int(p[1]), float(p[2]), int(p[3]), int(p[4]), float(p[5]), int(p[6]), int(p[7]), int(p[8])] for p in parts(out, 'strategy')])
R['tables']['windows.checks'] = table(['settings', 'windows', 'different'], [[p[0], int(p[1]), int(p[2])] for p in parts(out, 'check')])
R['counts']['windows'] = {'windows': wn, 'events': we, 'size': 300, 'processing': {'moved': int(pr[1]), 'moved_share': float(pr[2]), 'wrong_windows': int(pr[4]), 'wrong_share': float(pr[5])}}

# ---- features --------------------------------------------------------------------------------------------------------------------------------------------
out = run('features.py', 'features.run')
fo, fu = one(out, r'^sample: (\d+) orders by (\d+) users', int)
R['tables']['features.orders'] = table(['what is counted', 'orders', 'share'], [[p[0], int(p[1]), float(p[2])] for p in parts(out, 'orders')])
R['counts']['features'] = {'orders': fo, 'users': fu, 'mean': {p[0]: float(p[1]) for p in parts(out, 'mean')}}

# ---- volume ----------------------------------------------------------------------------------------------------------------------------------------------
out = run('volume.py', 'volume.run', hide='matrix: ')
vh = parts(out, 'volume')[0]
v_inside, v_left = num(vh[1]), num(vh[2])
R['tables']['volume.usual'] = table(['hour', 'usual', 'lowest', 'highest'], [[p[0], float(p[1]), int(p[2]), int(p[3])] for p in parts(out, 'usual')])
R['tables']['volume.matrix'] = table(['day'] + ['%02d' % h for h in range(24)], [[p[0]] + [int(x) for x in p[1].split()] for p in parts(out, 'matrix')])
R['tables']['volume.rules'] = table(['rule', 'normal_hours_alerted', 'normal_hours', 'alerted_on_the_normal_day'],
                                    [[p[0], int(p[1].split()[0]), int(p[1].split()[2]), int(p[2].split()[0])] for p in parts(out, 'rule')])
R['tables']['volume.failures'] = table(['failure', 'rule', 'failure_hours', 'caught', 'other_alerts'], [[p[0], p[1], int(p[2]), int(p[3]), int(p[4])] for p in parts(out, 'failure')])
assert len(R['tables']['volume.usual']['rows']) == 24 and len(R['tables']['volume.matrix']['rows']) == 30 and len(R['tables']['volume.rules']['rows']) == 4
assert len(R['tables']['volume.failures']['rows']) == 12 and all(len(r) == 25 for r in R['tables']['volume.matrix']['rows'])
R['counts']['volume'] = {'days': 30, 'hours': 720, 'events': v_inside, 'left_out': v_left, 'day': '2026-03-15', 'day_index': 14}
assert v_inside + v_left == n_events

# ---- stores ----------------------------------------------------------------------------------------------------------------------------------------------
out = run('stores.py', 'stores.run')
sh = parts(out, 'stores')[0]
st_cells, st_orders, st_left = num(sh[2]), num(sh[3]), num(sh[4])
se = parts(out, 'empty')[0]
R['tables']['stores.by_store'] = table(['store', 'orders', 'share'], [[int(p[0]), int(p[1]), float(p[2])] for p in parts(out, 'store')])
R['tables']['stores.hours'] = table(['hour', 'usual', 'empty', 'of'], [[p[0], float(p[1]), int(p[2]), int(p[3])] for p in parts(out, 'hour')])
R['tables']['stores.rules'] = table(['rule', 'normal_alerts', 'store_hours', 'alerts_on_the_normal_day', 'store_hours_of_the_day'],
                                    [[p[0], int(p[1].split()[0]), int(p[1].split()[2]), int(p[2].split()[0]), int(p[2].split()[2])] for p in parts(out, 'rule')])
R['tables']['stores.failures'] = table(['failure', 'rule', 'failure_hours', 'caught', 'hours_of_silence_before_the_first_alert', 'other_alerts'],
                                       [[p[0], p[1], int(p[2]), int(p[3]), int(p[4]), int(p[5])] for p in parts(out, 'failure')])
assert len(R['tables']['stores.by_store']['rows']) == 12 and len(R['tables']['stores.hours']['rows']) == 24 and len(R['tables']['stores.rules']['rows']) == 3
assert len(R['tables']['stores.failures']['rows']) == 9 and sum(r[1] for r in R['tables']['stores.by_store']['rows']) == st_orders
R['counts']['stores'] = {'stores': 12, 'days': 30, 'store_hours': st_cells, 'orders': st_orders, 'left_out': st_left, 'empty': num(se[0]), 'empty_share': float(se[1]),
                         'day': '2026-03-15', 'store': 3}
assert st_orders + st_left == R['tables']['events.types']['rows'][[r[0] for r in R['tables']['events.types']['rows']].index('order_placed')][1]

# ---- the ladder ------------------------------------------------------------------------------------------------------------------------------------------
per_event_tenths = {'json': round(per['json lines'] * 10), 'avro': round(per['avro, deflate'] * 10), 'parquet': round(per['parquet, zstd'] * 10)}
events_today = TR['today']['events']
minute_events = TR['today']['busiest']['minute'][1]
R['tables']['ladder'] = sdlib.ladder(events_today, minute_events, per_event_tenths)
R['counts']['ladder'] = {'events_today': events_today, 'minute_events': minute_events, 'per_event_tenths': per_event_tenths, 'scales': [list(x) for x in sdlib.LADDER]}

R['counts']['recorded'] = {'programs': 12, 'files': len(R['files'])}
path = sdlib.write_real(args.out)
print('wrote %s (%d bytes): %d files, %d texts, %d tables, %d count sets' % (path, path.stat().st_size, len(R['files']), len(R['text']), len(R['tables']), len(R['counts'])))
shutil.rmtree(work, ignore_errors=True)
