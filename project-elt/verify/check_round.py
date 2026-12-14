#!/usr/bin/env python3
"""Run the checker of the coding round on your own quality gate.

Write the gate the way the problem of mission 4 asks, in a file that holds run(day, warehouse), then:

    python project-elt/verify/check_round.py path/to/my_gate.py

The checker builds nine small DuckDB files, one for each case: three days, a backfill, a load that did not happen, an order loaded twice, an order lost, one cent off and a mart
that is behind. It runs your run() on each case in a new process, once on a UTC clock and once on a Chicago clock, reads what it printed and what it returned, and compares both
with what a right gate says. It does not read your code. About 5 seconds. The exit code is 0 when every case is right on both clocks.

The files are stand-ins that hold the three tables that the gate reads. Nothing here runs dlt, dbt or Airflow.
Needs: pip install duckdb==2.0.1   (the checker uses the Python that runs this file, and so does your gate)
"""
import argparse
import pathlib
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE / 'round'))
sys.dont_write_bytecode = True
import roundlib as R  # noqa: E402

ap = argparse.ArgumentParser(description='Run the checker of the coding round on your own quality gate')
ap.add_argument('gate', help='the file that holds run(day, warehouse), for example my_gate.py')
a = ap.parse_args()
gate = pathlib.Path(a.gate).resolve()
if not gate.is_file():
    sys.exit('%s is not a file' % a.gate)

with tempfile.TemporaryDirectory(prefix='round-') as tmp:
    results = R.check_gate(gate, R.make_warehouses(tmp))
lines, ok = R.report(results)
print('\n'.join(lines))
sys.exit(0 if ok else 1)
