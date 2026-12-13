#!/usr/bin/env python3
"""Check the coding round of the Snowflake and dbt course (mission 9).

The round asks the learner to write the dbt model fct_orders as an incremental merge over a raw table that only grows.
capture_round.py ran dbt-core with dbt-duckdb on DuckDB for the solution and for seven other models and wrote js/round.js.
Nothing ran on Snowflake. This script checks what the lessons claim about that recording:

1. Files. The starter, the solution and the seven other models on the screens are the files in round/, and each other model is
   the solution with one change.
2. The raw loads on the screens are the loads that roundlib.py feeds to dbt, and the tables that dbt built are worked out again
   with SQL on DuckDB, a window function and no dbt: the newest version of each order after each load, the hand-made status of
   one order, the rerun and the full refresh.
3. Checks. The solution passes all ten checks, and each other model fails exactly the checks that are written down in this file,
   from reasoning about its SQL and not from the recording. The model that reads all of raw.orders passes all ten.
4. Controls. One value of the recording is changed at a time (a flag, a cell, a file, a load, a missing item) and the comparison
   above has to report it. A comparison that cannot fail would prove nothing.
5. The lesson texts, through node dev/lint-content.js, which holds the guards that name the numbers of the recording.
6. With --recapture the round is run again with dbt and compared with js/round.js, and three more models that are correct in other
   ways (delete+insert, a subquery with NOT EXISTS, a watermark with >=) must pass the checker too. That is what lets the lesson
   say that the checker does not read the SQL.

What this cannot show: that Snowflake accepts the SQL, what dbt-snowflake sends for it, what it costs, or how long it takes.

Run:   python snowflake-dbt/verify/verify_round.py [--recapture] [--dbt PATH] [--verbose]
Needs: pip install -r snowflake-dbt/verify/requirements-round.txt (dbt-core, dbt-duckdb, duckdb) and Node 20 or later. About 5 minutes with --recapture, about a minute without.
"""
import argparse
import copy
import difflib
import json
import pathlib
import subprocess
import sys

import duckdb

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent.parent
sys.path.insert(0, str(HERE / 'round'))
sys.path.insert(0, str(HERE))
sys.dont_write_bytecode = True
import roundlib as R  # noqa: E402
import capture_round as CR  # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument('--recapture', action='store_true', help='run dbt again for every model, compare with js/round.js, and run three more correct models')
ap.add_argument('--dbt', default=R.find_dbt())
ap.add_argument('--verbose', action='store_true')
args = ap.parse_args()

ROUND = HERE / 'round'
WRONG = CR.wrong_ids()

# What each wrong model has to fail. Written from the SQL of the model and the three loads, before looking at a result.
#  filter_on_updated_at   order 6 has an updated_at older than the table, so a filter on updated_at skips it in run 3. The full refresh reads everything and is right.
#  no_dedupe              the first batch has two versions of order 2, and a table holds both. Load 2 adds more. Run 3 and the full refresh still carry the duplicates.
#  no_guard               the old version of order 2 comes in load 3 and the batch replaces the newer one.
#  dedupe_by_loaded_at    the retry loads the old version of order 4 last, so it wins in run 2 and in the full refresh (order 2 too: its old version is loaded last in load 3).
#  table_instead_of_...   a table rebuilds order 5 from raw and the hand-made status goes. The manifest says table.
#  no_unique_key          nothing to match on: order 1 and 4 get second rows in run 2, order 3 in run 3. The manifest has no key.
#  reads_everything       the guard keeps the table right, and only the work grows. Nothing in the table shows it.
EXPECT_FAIL = {
    'filter_on_updated_at': ['late-new'],
    'no_dedupe': ['first-build', 'two-versions', 'late-old', 'full-refresh'],
    'no_guard': ['late-old'],
    'dedupe_by_loaded_at': ['two-versions', 'full-refresh'],
    'table_instead_of_incremental': ['canary', 'config'],
    'no_unique_key': ['two-versions', 'update', 'config'],
    'reads_everything': [],
}
CANARY = (R.CANARY_ORDER, R.CANARY_STATUS)


def load_round(path):
    text = pathlib.Path(path).read_text()
    return json.loads(text[text.index('LAB.round = ') + len('LAB.round = '):].rstrip().rstrip(';'))


def ts(v):
    return v.strftime('%Y-%m-%d %H:%M:%S') if hasattr(v, 'strftime') else str(v)


def sql_expected(rows):
    """The newest version of each order, worked out with SQL on DuckDB: a window function, and no dbt."""
    con = duckdb.connect(':memory:')
    con.execute('create table raw (order_id integer, order_status varchar, order_total_usd decimal(10,2), updated_at timestamp, loaded_at timestamp)')
    con.executemany('insert into raw values (?, ?, ?, ?, ?)', [tuple(r) for r in rows])
    out = con.execute('select order_id, order_status, order_total_usd, updated_at, loaded_at from raw '
                      'qualify row_number() over (partition by order_id order by updated_at desc, loaded_at desc) = 1 order by order_id').fetchall()
    con.close()
    return [[int(a), b, '%.2f' % float(c), ts(d), ts(e)] for a, b, c, d, e in out]


def with_canary(rows):
    return None if rows is None else [[r[0], CANARY[1]] + r[2:] if r[0] == CANARY[0] else r for r in rows]


def safe_expected(rows):
    """sql_expected, or None when the raw rows cannot be loaded (a changed value that is not a number or a time)."""
    try:
        return sql_expected(rows)
    except Exception:
        return None


def compare(rec):
    """Everything that can be checked without running dbt. Returns (number of checks, [problems])."""
    n = [0]
    bad = []

    def ok(cond, msg):
        n[0] += 1
        if not cond:
            bad.append(msg)

    files, tables, checks = rec.get('files') or {}, rec.get('tables') or {}, rec.get('checks') or {}
    # 1. files
    want_files = {'solution': ROUND / 'fct_orders.sql', 'starter': ROUND / 'starter.sql'}
    for w in WRONG:
        want_files['wrong/' + w] = ROUND / 'wrong' / ('%s.sql' % w)
    ok(sorted(files) == sorted(want_files), 'the recording holds the files %s' % sorted(files))
    for k, path in want_files.items():
        ok(files.get(k) == path.read_text(), 'file %s is not the file on disk' % k)
    for w in WRONG:
        a, b = (files.get('solution') or '').splitlines(), (files.get('wrong/' + w) or '').splitlines()
        changes = [op for op in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes() if op[0] != 'equal']
        ok(len(changes) == 1, '%s is not the solution with one change (%d changes)' % (w, len(changes)))
    # 2. loads and tables
    loads = []
    for i, rows in enumerate(R.LOADS, 1):
        t = tables.get('raw.load%d' % i) or {}
        ok(t.get('cols') == R.COLS and t.get('rows') == [list(r) for r in rows], 'raw.load%d is not the load that roundlib feeds to dbt' % i)
        loads.append(t.get('rows') or [])
    want = {
        'table.run 1': safe_expected(loads[0]),
        'table.run 2': safe_expected(loads[0] + loads[1]),
        'table.canary': with_canary(safe_expected(loads[0] + loads[1])),
        'table.run 3': with_canary(safe_expected(loads[0] + loads[1] + loads[2])),
        'table.run 4': with_canary(safe_expected(loads[0] + loads[1] + loads[2])),
        'table.full refresh': safe_expected(loads[0] + loads[1] + loads[2]),
    }
    for k, rows in want.items():
        t = tables.get(k) or {}
        ok(rows is not None and t.get('cols') == R.COLS and t.get('rows') == rows, '%s is not the table that SQL works out from the raw loads' % k)
    ok(sorted(tables) == sorted(['raw.load1', 'raw.load2', 'raw.load3'] + list(want)), 'the recording holds the tables %s' % sorted(tables))
    # 3. checks
    ok(rec.get('ids') == [c[0] for c in R.CHECKS], 'the check ids are not the ten of roundlib')
    ok(rec.get('order') == ['solution'] + WRONG, 'the models are not in the order of the lessons')
    ok(sorted(checks) == sorted(['solution'] + WRONG), 'the recording holds checks for %s' % sorted(checks))
    for name in ['solution'] + WRONG:
        rows = checks.get(name) or []
        ok([c.get('id') for c in rows] == [c[0] for c in R.CHECKS] and [c.get('title') for c in rows] == [c[1] for c in R.CHECKS], '%s: the ten checks are not in the recording' % name)
        ok(all(bool(c.get('ok')) == (c.get('said') == '') for c in rows), '%s: a check says ok and has a message, or fails and has none' % name)
        failed = [c.get('id') for c in rows if not c.get('ok')]
        ok(failed == EXPECT_FAIL.get(name, []), '%s fails %s, and it should fail %s' % (name, failed, EXPECT_FAIL.get(name, [])))
    # the checker's own facts about its scenario
    meta = rec.get('meta') or {}
    ok(meta.get('canary_order') == CANARY[0] and meta.get('canary_status') == CANARY[1], 'the hand-made order or status is not the one of the checker')
    ok(all(meta.get(k) for k in ('dbt-core', 'dbt-duckdb', 'duckdb', 'python', 'recorded_on', 'note')), 'a version or the note is missing in the meta of the recording')
    return n[0], bad


def mutations(rec):
    """One change at a time, each of which the comparison has to report. Yields (what, changed copy)."""
    for name, rows in rec['checks'].items():
        for i, c in enumerate(rows):
            m = copy.deepcopy(rec)
            m['checks'][name][i]['ok'] = not c['ok']
            yield 'flip %s/%s' % (name, c['id']), m
        m = copy.deepcopy(rec)
        del m['checks'][name]
        yield 'remove the checks of %s' % name, m
    for k, t in rec['tables'].items():
        for r, row in enumerate(t['rows']):
            for c, v in enumerate(row):
                m = copy.deepcopy(rec)
                m['tables'][k]['rows'][r][c] = v + 1 if isinstance(v, int) else str(v) + 'x'
                yield 'change %s row %d column %s' % (k, r, t['cols'][c]), m
        m = copy.deepcopy(rec)
        m['tables'][k]['rows'].pop()
        yield 'drop the last row of %s' % k, m
        m = copy.deepcopy(rec)
        del m['tables'][k]
        yield 'remove %s' % k, m
    for k in rec['files']:
        m = copy.deepcopy(rec)
        m['files'][k] += '-- x\n'
        yield 'change the file %s' % k, m
        m = copy.deepcopy(rec)
        del m['files'][k]
        yield 'remove the file %s' % k, m
    m = copy.deepcopy(rec)
    m['meta']['canary_status'] = 'x'
    yield 'change the canary status', m


counts = {}
problems = []


def section(name, n, bad):
    counts[name] = counts.get(name, 0) + n
    for b in bad:
        problems.append('%s: %s' % (name, b))
        print('PROBLEM: %s: %s' % (name, b))


rec = load_round(ROOT / 'snowflake-dbt' / 'js' / 'round.js')

# 1 to 3: the recording against the files, SQL and the written-down expectations
n, bad = compare(rec)
section('recording', n, bad)

# 4: controls
fails = 0
tried = 0
for what, m in mutations(rec):
    tried += 1
    _, found = compare(m)
    if not found:
        fails += 1
        problems.append('controls: the comparison did not report: %s' % what)
        print('PROBLEM: controls: the comparison did not report: %s' % what)
    elif args.verbose:
        print('  reported: %s' % what)
counts['controls'] = tried
if compare(rec)[1]:
    section('controls', 1, ['the recording is not as it was after the controls'])

# 5: the lessons
r = subprocess.run(['node', str(ROOT / 'dev' / 'lint-content.js'), 'snowflake-dbt'], capture_output=True, text=True, cwd=str(ROOT))
last = (r.stdout + r.stderr).strip().split('\n')[-1]
section('lint', 1, [] if (r.returncode == 0 and last == 'lint clean') else ['dev/lint-content.js snowflake-dbt says: %s' % last[:200]])

# 6: run dbt again
skips = []
if args.recapture:
    fresh = CR.record(args.dbt)
    for part in ('files', 'tables', 'checks', 'order', 'ids', 'meta'):
        a, b = rec[part], fresh[part]
        if part == 'meta':
            a, b = {k: v for k, v in a.items() if k != 'recorded_on'}, {k: v for k, v in b.items() if k != 'recorded_on'}
        if isinstance(a, dict):
            diff = sorted(str(k) for k in set(a) | set(b) if a.get(k) != b.get(k))
        else:
            diff = [] if a == b else [part]
        section('recapture', 1, ['recorded again, js/round.js has other %s: %s' % (part, ', '.join(diff))] if diff else [])
    for p in sorted((ROUND / 'alt').glob('*.sql')):
        res = R.check_model(p.read_text(), args.dbt)
        failed = [c['id'] for c in res if not c['ok']]
        section('other correct models', 1, ['%s fails %s' % (p.stem, failed)] if failed else [])
else:
    skips.append('--recapture was not given, so dbt did not run again, and the three other correct models (%s) were not tried' % ', '.join(sorted(p.stem for p in (ROUND / 'alt').glob('*.sql'))))

print('checks: ' + ', '.join('%s %d' % kv for kv in sorted(counts.items())) + ' (%d in all)' % sum(counts.values()))
for s_ in skips:
    print('skipped:', s_)
if problems:
    print('%d problem(s)' % len(problems))
    sys.exit(1)
print('all checks passed')
