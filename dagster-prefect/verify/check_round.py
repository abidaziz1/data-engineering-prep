#!/usr/bin/env python3
"""Run the checker of the coding round on your own sensor.

Write the function the way the problem of mission 6 asks, in a file that holds tick(files, cursor), then:

    python dagster-prefect/verify/check_round.py path/to/my_sensor.py

The checker plays the Dagster daemon. It holds the runs and the saved cursor, and it calls your tick in a new Python process. The inbox is read 6 times, and 8 files land: file 03 lands
late, after file 04, and file 05 is written under a name that ends in .tmp before it gets its .json name. Dagster skips a request whose run key already has a run of the sensor, and it
saves the cursor when the tick ends, so the checker does the same. It runs the six ticks once without a crash, then once for every tick with the process killed while the tick runs,
then once for every tick with the process killed after the runs of the tick started and before its cursor was saved. After a crash your function is loaded again in a new process in
an empty folder, so nothing that it kept in memory or in its working folder survives, and the tick is asked again with the cursor that was saved. A run is right when every file that
landed has exactly one run, no run was started for a file that is not finished, and no tick asked for a file that an earlier saved tick had asked for. A last check starts your sensor
again after the sixth tick, with the last listing and the saved cursor: it must ask for nothing.
The checker does not read your code, and any sensor that behaves correctly passes. About 2 seconds. The exit code is 0 when all four checks are right.

Nothing here runs Dagster. The rules of the daemon are the ones in dagster/_daemon/sensor.py of Dagster 1.13.34. One of them the checker does not play: when a crash stops a tick after
your sensor returned and before the daemon submitted every run that it asked for (and the tick is less than 24 hours old), Dagster resumes that tick, submits the runs that are left
and does not call your sensor again. The checker plays the two crashes after which Dagster calls your sensor again with the old cursor. Needs only Python 3.
"""
import argparse
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE / 'round'))
sys.dont_write_bytecode = True
import roundlib as R  # noqa: E402

ap = argparse.ArgumentParser(description='Run the checker of the coding round on your own sensor')
ap.add_argument('sensor', help='the file that holds tick(files, cursor), for example my_sensor.py')
a = ap.parse_args()
sensor = pathlib.Path(a.sensor).resolve()
if not sensor.is_file():
    sys.exit('%s is not a file' % a.sensor)

lines, ok = R.report(R.check_sensor(sensor))
print('\n'.join(lines))
sys.exit(0 if ok else 1)
