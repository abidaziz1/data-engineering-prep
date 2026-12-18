"""The Dagster command line, on the files of this folder. No server runs:
each command loads the code, reads or writes the instance in ./dagster_home,
and stops."""
import os
import re
import subprocess
import sys

import dgenv

ANSI = re.compile(r'\x1b\[[0-9;]*m')
BIN = os.path.join(os.path.dirname(sys.executable), 'dagster')


def dagster(*args):
    print('$ dagster ' + ' '.join(args))
    r = subprocess.run([BIN, *args], capture_output=True, text=True,
                       env=dict(os.environ, PYTHONWARNINGS='ignore'))
    for line in (ANSI.sub('', r.stdout)).splitlines():
        if 'dagster.code_server' not in line and line.strip():
            print(line)


dagster('asset', 'list', '-f', 'dg_daily.py')
dagster('job', 'list', '-f', 'dg_daily.py')
dagster('schedule', 'list', '-f', 'dg_daily.py')
dagster('schedule', 'start', 'nightly_schedule', '-f', 'dg_daily.py')
dagster('sensor', 'start', 'partner_files_fixed', '-f', 'dg_daily.py')
dagster('schedule', 'list', '-f', 'dg_daily.py')
dagster('sensor', 'list', '-f', 'dg_daily.py')
