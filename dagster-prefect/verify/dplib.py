"""Helpers of the recorder for the Dagster and Prefect course: run the programs of verify/project from a scratch copy, replace what changes from run to run in what they print,
split the output into fields, and write js/real.js.

The Brewline orders are made up by fixed rules. The programs run real Dagster (materialize, partitions, a schedule and sensors that are evaluated by hand) and real Prefect
(flows and tasks with a server inside the process, and one run with a real server and a worker). Dagster stores its runs in SQLite files and Prefect stores its states in one SQLite file.
The Dagster daemon and web server, Dagster+, Prefect Cloud, Docker, Kubernetes and every cloud service did not run. Nothing is timed.
"""
import json
import pathlib
import re
import subprocess
import sys

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent
PROJECT = HERE / 'project'
R = {'meta': {}, 'files': {}, 'text': {}, 'tables': {}, 'counts': {}}
PY = sys.executable

UUID = re.compile(r'[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}')


def program(work, name, *args, timeout=900):
    """Run one program of the project from a scratch folder, with nothing from the real environment. Returns (exit code, output). stderr is added after stdout.
    HOME is the scratch folder itself, so that no tool finds a file of an earlier run."""
    env = {'PATH': '/usr/bin:/bin', 'PYTHONDONTWRITEBYTECODE': '1', 'PYTHONHASHSEED': '0', 'HOME': str(work), 'PYTHONWARNINGS': 'ignore', 'TZ': 'UTC',
           'PREFECT_SERVER_ANALYTICS_ENABLED': 'false', 'PREFECT_LOGGING_LEVEL': 'CRITICAL', 'DAGSTER_DISABLE_TELEMETRY': '1'}
    r = subprocess.run([PY, '-X', 'utf8', name] + list(args), cwd=work, capture_output=True, text=True, timeout=timeout, env=env)
    out = r.stdout.rstrip('\n') + (('\n' + r.stderr.rstrip('\n')) if r.stderr.strip() else '')
    return r.returncode, '\n'.join(l.rstrip() for l in out.split('\n'))


def clean(out, work):
    """What differs from run to run: the folder of the scratch copy and the ids."""
    out = out.replace(str(work), '/work')
    return UUID.sub('<id>', out)


def T(key, s):
    R['text'][key] = s.strip('\n')
    return R['text'][key]


def num(s):
    """The first number in a piece of text, as an int or a float: 'files 1,234' gives 1234, 'share 4.56%' gives 4.56."""
    m = re.search(r'-?\d[\d,]*(?:\.\d+)?', s)
    assert m, 'no number in %r' % s
    t = m.group(0).replace(',', '')
    return float(t) if '.' in t else int(t)


def parts(out, prefix):
    """The lines that start with 'prefix: ' as lists of fields, split at ' | '."""
    return [l[len(prefix) + 2:].split(' | ') for l in out.split('\n') if l.startswith(prefix + ': ')]


def one(out, pat, cast=int):
    m = re.search(pat, out, re.M)
    assert m, 'no line matches %r in %r' % (pat, out[:300])
    g = m.groups()
    return cast(g[0]) if len(g) == 1 else tuple(cast(x) for x in g)


def table(cols, rows):
    return {'cols': cols, 'rows': rows}


def write_real(path):
    path = pathlib.Path(path)
    path.write_text('window.LAB = window.LAB || {};\nLAB.real = ' + json.dumps(R, indent=1, sort_keys=True, ensure_ascii=False, default=str) + ';\n')
    return path
