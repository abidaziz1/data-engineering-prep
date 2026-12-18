#!/usr/bin/env python3
"""Run the checker of the coding round on your own replay of a Delta log.

Write the function the way the problem of mission 8 asks, in a file that holds read_log(log_dir, version=None), then:

    python table-formats/verify/check_round.py path/to/my_replay.py

The checker holds nine real Delta logs that delta-rs wrote: three loads, a delete, an overwrite, a restore, a compaction, a new column, a vacuum, a checkpoint and the ten versions of
mission 3. For each of them it asks for two or three versions, and it knows what delta-rs says about each version: the version, the live files, the rows and the columns. It runs your
read_log on each case in a new process, once with the folder listed in ascending order and once in descending order, and compares what it returned with what delta-rs says. It does
not read your code. About 2 seconds. The exit code is 0 when every case is right with both listings.

The folders hold the log and no data file, because a replay reads only the log. Nothing here runs Spark, Iceberg or a catalog. Needs only Python 3.
"""
import argparse
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE / 'round'))
sys.dont_write_bytecode = True
import roundlib as R  # noqa: E402

ap = argparse.ArgumentParser(description='Run the checker of the coding round on your own replay of a Delta log')
ap.add_argument('replay', help='the file that holds read_log(log_dir, version=None), for example my_replay.py')
a = ap.parse_args()
replay = pathlib.Path(a.replay).resolve()
if not replay.is_file():
    sys.exit('%s is not a file' % a.replay)

lines, ok = R.report(R.check_replay(replay))
print('\n'.join(lines))
sys.exit(0 if ok else 1)
