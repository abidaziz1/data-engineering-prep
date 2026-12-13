"""Helpers of the recorder for the data migration course: run the programs of verify/project from a scratch copy, split what they print into fields, and write js/real.js.
BrewDesk is a made-up order system. The programs build its files from fixed rules (no random numbers), migrate them into DuckDB, and check the result. Nothing is timed."""
import json
import os
import pathlib
import re
import subprocess
import sys

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent
PROJECT = HERE / 'project'
WORK = PROJECT                                        # the recorder points this at a scratch copy, so that nothing is written into the repository
R = {'meta': {}, 'files': {}, 'text': {}, 'tables': {}, 'counts': {}}
PY = sys.executable


def program(name, *args, timeout=900):
    """Run one program of the project from the scratch folder. Returns (exit code, output). stderr is added after stdout."""
    env = {'PATH': '/usr/bin:/bin', 'PYTHONDONTWRITEBYTECODE': '1', 'HOME': '/tmp'}
    r = subprocess.run([PY, '-X', 'utf8', name] + list(args), cwd=WORK, capture_output=True, text=True, timeout=timeout, env=env)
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
