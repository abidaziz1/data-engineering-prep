#!/usr/bin/env python3
"""Record the coding round of the Snowflake and dbt course: real dbt on DuckDB, one solution that is right and eight that are not.

The round asks the learner to write the dbt model fct_orders as an incremental merge, over a raw table that only ever grows.
roundlib.check_model() runs dbt-core with dbt-duckdb on DuckDB through three loads of raw.orders, a rerun and a full refresh,
and compares each table with one that it works out in plain Python. This script runs it for the solution and for every wrong
solution in round/wrong, and writes what happened into js/round.js, which the lessons read.

Not recorded: Snowflake, dbt-snowflake, a merge statement that Snowflake accepted, a bill, a run time. dbt-duckdb sends other
statements than dbt-snowflake does. The recording says what the model does to the rows, and nothing about Snowflake.

Usage:  python snowflake-dbt/verify/capture_round.py [--out snowflake-dbt/js/round.js] [--dbt PATH]
Needs:  pip install -r snowflake-dbt/verify/requirements-round.txt   (dbt-core, dbt-duckdb, duckdb). No account, no network.
"""
import argparse
import datetime
import importlib.metadata as md
import json
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE / 'round'))
sys.dont_write_bytecode = True
import roundlib as R  # noqa: E402

ROUND = HERE / 'round'


def wrong_ids():
    """Every wrong solution, in the order that the lessons show them."""
    return ['filter_on_updated_at', 'no_dedupe', 'no_guard', 'dedupe_by_loaded_at', 'table_instead_of_incremental', 'no_unique_key', 'reads_everything']


def record(dbt):
    files = {'solution': (ROUND / 'fct_orders.sql').read_text(), 'starter': (ROUND / 'starter.sql').read_text()}
    for w in wrong_ids():
        files['wrong/' + w] = (ROUND / 'wrong' / ('%s.sql' % w)).read_text()
    on_disk = sorted(p.stem for p in (ROUND / 'wrong').glob('*.sql'))
    assert on_disk == sorted(wrong_ids()), 'round/wrong holds %s, and capture_round.py lists %s' % (on_disk, wrong_ids())

    tables = {}
    for i, rows in enumerate(R.LOADS, 1):
        tables['raw.load%d' % i] = {'cols': R.COLS, 'rows': [list(r) for r in rows]}
    after = R.table_after_steps(files['solution'], dbt)
    for k, rows in after.items():
        tables['table.' + k] = {'cols': R.COLS, 'rows': [list(r) for r in rows]}

    checks = {'solution': R.check_model(files['solution'], dbt)}
    for w in wrong_ids():
        checks[w] = R.check_model(files['wrong/' + w], dbt)

    meta = {
        'dbt-core': md.version('dbt-core'), 'dbt-duckdb': md.version('dbt-duckdb'), 'duckdb': md.version('duckdb'),
        'python': '%d.%d.%d' % sys.version_info[:3], 'recorded_on': datetime.date.today().isoformat(),
        'canary_order': R.CANARY_ORDER, 'canary_status': R.CANARY_STATUS,
        'note': 'Recorded by snowflake-dbt/verify/capture_round.py with dbt-core and dbt-duckdb on DuckDB. Nothing ran on Snowflake.',
    }
    return {'meta': meta, 'files': files, 'tables': tables, 'checks': checks, 'order': ['solution'] + wrong_ids(), 'ids': [c[0] for c in R.CHECKS]}


def write(rec, out):
    text = 'window.LAB = window.LAB || {};\nLAB.round = ' + json.dumps(rec, indent=1, ensure_ascii=False) + ';\n'
    pathlib.Path(out).write_text(text)


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default=str(HERE.parent / 'js' / 'round.js'))
    ap.add_argument('--dbt', default=R.find_dbt())
    a = ap.parse_args()
    rec = record(a.dbt)
    write(rec, a.out)
    n_ok = sum(1 for k in rec['checks'] for c in rec['checks'][k] if c['ok'])
    n_all = sum(len(v) for v in rec['checks'].values())
    print('wrote %s: %d files, %d tables, %d checks run (%d passed, %d failed), dbt-core %s, dbt-duckdb %s, duckdb %s' % (
        a.out, len(rec['files']), len(rec['tables']), n_all, n_ok, n_all - n_ok, rec['meta']['dbt-core'], rec['meta']['dbt-duckdb'], rec['meta']['duckdb']))
