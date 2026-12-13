"""Helpers of the recorder for the data quality course: run the programs of verify/project, split what they print into fields, and write js/real.js.
The programs build the made-up Brewline order feed in an in-memory DuckDB from fixed rules (no random numbers), put defects of a known size into it, and print what their checks find. Nothing is timed."""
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


def program(name, timeout=600):
    """Run one program of verify/project from its own folder. Returns (exit code, output)."""
    r = subprocess.run([PY, '-X', 'utf8', name], cwd=PROJECT, capture_output=True, text=True, timeout=timeout, env={'PATH': '/usr/bin:/bin', 'PYTHONDONTWRITEBYTECODE': '1', 'HOME': '/tmp'})
    out = r.stdout.rstrip('\n') + (('\n' + r.stderr.rstrip('\n')) if r.stderr.strip() else '')
    return r.returncode, '\n'.join(l.rstrip() for l in out.split('\n'))


def T(key, s):
    R['text'][key] = s.strip('\n')
    return R['text'][key]


def num(s):
    """The first number in a piece of text, as an int or a float: 'failing 1,234' gives 1234, 'share 4.56%' gives 4.56."""
    m = re.search(r'-?\d[\d,]*(?:\.\d+)?', s)
    assert m, 'no number in %r' % s
    t = m.group(0).replace(',', '')
    return float(t) if '.' in t else int(t)


def parts(out, prefix):
    """The lines that start with 'prefix: ' as lists of fields, split at ' | '."""
    return [l[len(prefix) + 2:].split(' | ') for l in out.split('\n') if l.startswith(prefix + ': ')]


def one(out, pat, cast=int):
    m = re.search(pat, out, re.M)
    assert m, 'no line matches %r' % pat
    g = m.groups()
    return cast(g[0]) if len(g) == 1 else tuple(cast(x) for x in g)


def write_real(path):
    path = pathlib.Path(path)
    path.write_text('window.LAB = window.LAB || {};\nLAB.real = ' + json.dumps(R, indent=1, sort_keys=True, ensure_ascii=False, default=str) + ';\n')
    return path
