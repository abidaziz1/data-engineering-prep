#!/usr/bin/env python3
"""Run the checker of the coding round on your own consumer.

Write the function the way the problem of mission 4 asks, in a file that holds consume(log, db, broker), then:

    python system-design/verify/check_round.py path/to/my_consumer.py

The checker holds two logs of orders, the clean log and a log in which the producer sent order 1003 twice. It runs your consume in a new Python process, once without a crash and once for
every call that it makes (every db.execute and every broker.commit), with the process killed just before that call. After a crash the database drops the open transaction, and your
function is loaded again and started with the same three arguments, so nothing that it kept in memory survives. A run is right when the table sink then holds every order of the log, once.
A third check starts a consumer that has finished once more: it must read no message and change nothing. It does not read your code, and any consumer that behaves correctly passes.
About 1 second. The exit code is 0 when all three checks are right.

Nothing here runs Kafka or a warehouse. The database is SQLite in memory, and the broker is one number. Needs only Python 3.
"""
import argparse
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE / 'round'))
sys.dont_write_bytecode = True
import roundlib as R  # noqa: E402

ap = argparse.ArgumentParser(description='Run the checker of the coding round on your own consumer')
ap.add_argument('consumer', help='the file that holds consume(log, db, broker), for example my_consumer.py')
a = ap.parse_args()
consumer = pathlib.Path(a.consumer).resolve()
if not consumer.is_file():
    sys.exit('%s is not a file' % a.consumer)

lines, ok = R.report(R.check_consumer(consumer))
print('\n'.join(lines))
sys.exit(0 if ok else 1)
