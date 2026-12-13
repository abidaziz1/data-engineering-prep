#!/usr/bin/env python3
"""Run the checker of the coding round on your own model.

Write fct_orders.sql the way the problem of mission 9 asks, then:

    python snowflake-dbt/verify/check_round.py path/to/fct_orders.sql

The checker copies a small dbt project into a temporary folder, puts your model in it, and runs dbt-core with dbt-duckdb on DuckDB
through three loads of raw.orders, a rerun and a full refresh. After each step it compares the table that dbt built with a table that it
works out in plain Python from the raw rows. It does not read your SQL. About 20 seconds. The exit code is 0 when all ten checks pass.

Nothing runs on Snowflake. The checker cannot see how many rows a run reads or what it costs.
Needs: pip install -r snowflake-dbt/verify/requirements-round.txt
"""
import argparse
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE / 'round'))
sys.dont_write_bytecode = True
import roundlib as R  # noqa: E402

ap = argparse.ArgumentParser(description='Run the checker of the coding round on your own fct_orders.sql')
ap.add_argument('model', help='the dbt model to check, for example my_fct_orders.sql')
ap.add_argument('--dbt', default=R.find_dbt(), help='the dbt program (default: the one next to this Python)')
a = ap.parse_args()

results = R.check_model(pathlib.Path(a.model).read_text(), a.dbt)
for c in results:
    print('%s %-13s %s%s' % ('PASS' if c['ok'] else 'FAIL', c['id'], c['title'], '' if c['ok'] else '\n     ' + c['said']))
bad = [c for c in results if not c['ok']]
print('%d of %d checks passed' % (len(results) - len(bad), len(results)))
sys.exit(1 if bad else 0)
