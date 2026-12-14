"""The coding round of the ELT walkthrough: nine cases, and the checker that runs a gate on them.

The learner writes the quality gate of the Brewline pipeline as `run(day, warehouse)`. make_warehouses() builds one small DuckDB file for each case with plain SQL,
from the real pretend shop (projects/brewline-elt/ingestion/shop_api.py). check_gate() runs the gate in a new Python process for each case, once on a UTC clock and once on a
Chicago clock, reads what it printed and what it returned, and compares both with what a right gate has to say in that case. It never reads the code of the gate, so any gate
that behaves correctly passes.

Nothing here ran dlt, dbt or Airflow. The warehouses are stand-ins that hold the three tables that the gate reads, filled in by SQL: raw.orders with the columns that dlt takes from
the shop (and without the columns that dlt adds), fct_orders and orders_daily with the columns that a gate needs (the model of the project has two more). The recording of the
walkthrough ran the project itself, with its own tools.
"""
import concurrent.futures
import json
import os
import pathlib
import subprocess
import sys
import textwrap

import duckdb

HERE = pathlib.Path(__file__).resolve().parent
sys.dont_write_bytecode = True
sys.path.insert(0, str(HERE.parent.parent.parent / 'projects' / 'brewline-elt' / 'ingestion'))
import shop_api  # noqa: E402

# The six checks of the problem, in order. A gate has to print one line for each, that starts with PASS or FAIL and this name and a colon.
NAMES = [
    'raw.orders: rows equal distinct ids',
    'raw.orders: orders equal the orders of the shop',
    'raw.orders: revenue equals the revenue of the shop',
    'fct_orders: one row for each order',
    'fct_orders: revenue equals raw.orders',
    'orders_daily: revenue equals the orders that were not refunded',
]

# Every case is run on both clocks. The time zone of a machine must not change what a gate says.
CLOCKS = [('UTC', 'UTC'), ('Chicago', 'America/Chicago')]

# id, title, the day of the run, the day that the warehouse holds, what is wrong with it, and the checks (numbered from 1) that a right gate fails.
# These numbers are the spec of the round. The verifier works them out again from the shop with other code.
CASES = [
    {'id': 'day1', 'title': 'Day 1', 'run': 1, 'holds': 1, 'what': 'Nothing is wrong', 'fails': []},
    {'id': 'day2', 'title': 'Day 2', 'run': 2, 'holds': 2, 'what': 'Nothing is wrong. One order was refunded', 'fails': []},
    {'id': 'day3', 'title': 'Day 3', 'run': 3, 'holds': 3, 'what': 'Nothing is wrong', 'fails': []},
    {'id': 'backfill', 'title': 'A backfill of day 2', 'run': 2, 'holds': 3, 'what': 'Nothing is wrong. An old day runs after a newer one was loaded', 'fails': []},
    {'id': 'behind', 'title': 'The load did not happen', 'run': 3, 'holds': 2, 'what': 'The warehouse is still at day 2', 'fails': [2, 3, 4, 6]},
    {'id': 'duplicate', 'title': 'An order loaded twice', 'run': 3, 'holds': 3, 'what': 'Order 100 is twice in raw.orders, and in the marts that are built from it', 'fails': [1, 3, 4, 6]},
    {'id': 'lost', 'title': 'An order lost', 'run': 3, 'holds': 3, 'what': 'Order 100 is missing from raw.orders, and from the marts', 'fails': [2, 3, 4, 6]},
    {'id': 'cent', 'title': 'One cent off', 'run': 3, 'holds': 3, 'what': 'The total of order 100 is one cent too high in raw.orders, and in the marts', 'fails': [3, 6]},
    {'id': 'stale', 'title': 'A mart that is behind', 'run': 3, 'holds': 3, 'what': 'raw.orders and fct_orders are at day 3, and orders_daily is still at day 2', 'fails': [6]},
]
BAD_ORDER = 100


def _raw_rows(day):
    return [(o['id'], o['store_id'], o['status'], o['total_cents'], o['updated_at']) for o in sorted(shop_api.orders_on(day).values(), key=lambda o: o['id'])]


def build(case, path):
    """One DuckDB file with the tables that a gate reads, for one case."""
    raw = _raw_rows(case['holds'])
    mart_source = raw
    if case['id'] == 'duplicate':
        raw = raw + [r for r in raw if r[0] == BAD_ORDER]
        mart_source = raw
    elif case['id'] == 'lost':
        raw = [r for r in raw if r[0] != BAD_ORDER]
        mart_source = raw
    elif case['id'] == 'cent':
        raw = [r[:3] + (r[3] + 1,) + r[4:] if r[0] == BAD_ORDER else r for r in raw]
        mart_source = raw
    elif case['id'] == 'stale':
        mart_source = _raw_rows(2)
    path = pathlib.Path(path)
    if path.exists():
        path.unlink()
    con = duckdb.connect(str(path))
    con.execute("set TimeZone = 'UTC'")
    con.execute('create schema raw')
    con.execute('create table raw.orders (id bigint, store_id bigint, status varchar, total_cents bigint, updated_at timestamptz)')
    con.executemany('insert into raw.orders values (?, ?, ?, ?, ?)', raw)
    con.execute("create table main.fct_orders as select id as order_id, store_id, (['north', 'south', 'east'])[store_id % 3 + 1] as region, status, "
                "cast(timezone('UTC', updated_at) as date) as updated_date, total_cents from raw.orders")
    con.execute('create temp table mart_source (id bigint, store_id bigint, status varchar, total_cents bigint, updated_at timestamptz)')
    con.executemany('insert into mart_source values (?, ?, ?, ?, ?)', mart_source)
    con.execute("create table main.orders_daily as select cast(timezone('UTC', updated_at) as date) as updated_date, (['north', 'south', 'east'])[store_id % 3 + 1] as region, "
                "count(*) as orders, sum(total_cents) as revenue_cents from mart_source where status <> 'REFUNDED' group by 1, 2")
    con.close()


def make_warehouses(directory):
    """Build the warehouse of every case in a folder. Returns {case id: path}."""
    directory = pathlib.Path(directory)
    out = {}
    for case in CASES:
        out[case['id']] = directory / ('%s.duckdb' % case['id'])
        build(case, out[case['id']])
    return out


def facts(case, path):
    """What the warehouse of a case holds, and what the shop says on the day that a right gate compares with."""
    con = duckdb.connect(str(path), read_only=True)

    def one(sql):
        return con.execute(sql).fetchone()[0]

    day = max(case['run'], case['holds'])
    shop = shop_api.orders_on(day)
    out = {
        'raw_rows': one('select count(*) from raw.orders'), 'raw_distinct': one('select count(distinct id) from raw.orders'), 'raw_revenue': one('select sum(total_cents) from raw.orders'),
        'fct_rows': one('select count(*) from main.fct_orders'), 'fct_revenue': one('select sum(total_cents) from main.fct_orders'), 'mart_revenue': one('select sum(revenue_cents) from main.orders_daily'),
        'shop_day': day, 'shop_orders': len(shop), 'shop_revenue': sum(o['total_cents'] for o in shop.values()),
        'shop_not_refunded': sum(o['total_cents'] for o in shop.values() if o['status'] != 'REFUNDED'),
    }
    con.close()
    return out


def samples(path):
    """The columns and the first rows of the three tables that a gate reads, as the lessons show them. Times are written in UTC, so the text does not depend on the machine."""
    con = duckdb.connect(str(path), read_only=True)
    out = {}
    plans = [('raw.orders', "select id, store_id, status, total_cents, strftime(timezone('UTC', updated_at), '%Y-%m-%d %H:%M:%S') || '+00:00' from raw.orders order by id limit 3"),
             ('main.fct_orders', 'select * from main.fct_orders order by order_id limit 3'),
             ('main.orders_daily', 'select * from main.orders_daily order by updated_date, region')]
    for name, sql in plans:
        schema, table = name.split('.')
        cols = con.execute('select column_name, lower(data_type) from information_schema.columns where table_schema = ? and table_name = ? order by ordinal_position', [schema, table]).fetchall()
        out[name] = {'cols': ['%s %s' % (c, t.replace('timestamp with time zone', 'timestamptz')) for c, t in cols],
                     'rows': [[str(v) for v in r] for r in con.execute(sql).fetchall()], 'total': con.execute('select count(*) from %s' % name).fetchone()[0]}
    con.close()
    return out


def newest_dates(path, tz):
    """The newest date in raw.orders on a machine with this time zone, taken with a plain cast and taken in UTC. This is why a plain cast depends on the machine."""
    code = ("import json, sys, duckdb\n"
            "r = duckdb.connect(sys.argv[1], read_only=True).execute(\"select max(cast(updated_at as date)), max(cast(timezone('UTC', updated_at) as date)) from raw.orders\").fetchone()\n"
            "print(json.dumps([str(r[0]), str(r[1])]))\n")
    out = subprocess.run([sys.executable, '-I', '-c', code, str(path)], capture_output=True, text=True, timeout=60, env=dict(os.environ, TZ=tz), check=True).stdout
    plain, utc = json.loads(out)
    return {'plain': plain, 'utc': utc}


def parse(stdout):
    """{check number: 'PASS' or 'FAIL'} for the lines of the six checks that a gate printed. The first line of a check counts."""
    states = {}
    for line in stdout.splitlines():
        for n, name in enumerate(NAMES, 1):
            for word in ('PASS', 'FAIL'):
                if line.startswith('%s %s:' % (word, name)) and n not in states:
                    states[n] = word
    return states


def judge(case, run):
    """What one run of a gate did, against what a right gate does in that case."""
    if run['error']:
        return {'ok': False, 'verdict_ok': False, 'said': 'It raised an error: ' + run['error'][:150]}
    want_verdict = not case['fails']
    verdict_ok = run['returned'] is want_verdict
    states = parse(run['stdout'])
    first_fail = next((l for l in run['stdout'].splitlines() if l.startswith('FAIL')), None)
    if not verdict_ok:
        said = 'It returned %s, and a right gate returns %s.' % (run['returned'], want_verdict)
        if first_fail:
            said += ' The first FAIL line that it printed: ' + first_fail
        return {'ok': False, 'verdict_ok': False, 'said': said}
    for n, name in enumerate(NAMES, 1):
        want = 'FAIL' if n in case['fails'] else 'PASS'
        if n not in states:
            return {'ok': False, 'verdict_ok': True, 'said': 'It has no line for check %d (%s).' % (n, name)}
        if states[n] != want:
            return {'ok': False, 'verdict_ok': True, 'said': 'It printed %s for check %d (%s), and a right gate prints %s.' % (states[n], n, name, want)}
    return {'ok': True, 'verdict_ok': True, 'said': ''}


def run_gate(gate, case, warehouse, clock):
    """Run the gate on one case, on one clock, in a process of its own."""
    name, tz = clock
    try:
        r = subprocess.run([sys.executable, '-I', str(HERE / 'runner.py'), str(gate), str(case['run']), str(warehouse)], capture_output=True, text=True, timeout=120,
                           env=dict(os.environ, TZ=tz, PYTHONDONTWRITEBYTECODE='1'))
        marks = [l for l in r.stdout.splitlines() if l.startswith('@@ROUND ')]
        if marks:
            run = json.loads(marks[-1][len('@@ROUND '):])
        else:
            run = {'returned': None, 'stdout': '', 'error': 'The process wrote no result. ' + ((r.stderr.strip().split('\n') or [''])[-1])}
    except subprocess.TimeoutExpired:
        run = {'returned': None, 'stdout': '', 'error': 'It did not finish in 120 seconds.'}
    out = judge(case, run)
    out.update({'case': case['id'], 'clock': name, 'returned': run['returned'],
                'lines': [l for l in run['stdout'].splitlines() if l.startswith(('PASS', 'FAIL'))][:12]})
    return out


def check_gate(gate, warehouses, clocks=CLOCKS, jobs=4, cases=None):
    """Every case on every clock, in the order of CASES, and for each case in the order of the clocks. `cases` (a list of ids) limits the run, for the controls of the verifier."""
    work = [(case, clock) for case in CASES if cases is None or case['id'] in cases for clock in clocks]
    with concurrent.futures.ThreadPoolExecutor(jobs) as pool:
        return list(pool.map(lambda w: run_gate(gate, w[0], warehouses[w[0]['id']], w[1]), work))


def report(results):
    """The lines that check_round.py prints, and True when every case is right on every clock. A problem is said once, with the clocks that have it."""
    lines, good = [], 0
    for case in CASES:
        bad = [r for r in results if r['case'] == case['id'] and not r['ok']]
        good += 0 if bad else 1
        lines.append('%s %-9s %s' % ('FAIL' if bad else 'PASS', case['id'], case['title']))
        said = {}
        for r in bad:
            said.setdefault(r['said'], []).append(r['clock'])
        for text, clocks in said.items():
            head = '     on the %s %s: ' % (' and '.join(clocks), 'clock' if len(clocks) == 1 else 'clocks')
            lines.extend(textwrap.wrap(head + text, width=100, subsequent_indent='     ', break_long_words=False, break_on_hyphens=False))
    lines.append('%d of %d cases right on both clocks' % (good, len(CASES)))
    return lines, good == len(CASES)
