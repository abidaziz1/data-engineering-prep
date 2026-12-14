"""Helpers of the recorder for the table formats course: run the programs of verify/project from a scratch copy, replace the random ids in what they print with short labels,
split the output into fields, and write js/real.js.

The Brewline orders are made up by fixed rules. The programs write real Iceberg tables (PyIceberg with a SQLite catalog) and real Delta tables (delta-rs) on the local disk.
An object store, a catalog service, Spark, Trino and every cloud service did not run. Nothing is timed.
"""
import json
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

# Random ids. A UUID is in the names of files and in the log of Delta. A snapshot id is a number of 15 to 19 digits. A time in the metadata is milliseconds since 1970.
UUID = r'[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'
SNAPSHOT = r'(?<![\d.x])\d{15,19}(?![\d.])'          # the x keeps the hex text of an 8 byte number (0x0100000000000000) from looking like a snapshot id
MILLIS = r'(?<![\d.x])1[5-9]\d{11}(?![\d.])'
IDS = re.compile('(?P<u>%s)|(?P<m>%s)|(?P<s>%s)' % (UUID, MILLIS, SNAPSHOT))


class Labels:
    """Replace each random id by a short label, in the order in which the ids first appear: u1, u2 for UUIDs, s1, s2 for snapshot ids, and <ms> for every time.
    The same id gets the same label everywhere that one Labels object is used. The order is only the same on every run when the text is printed in the same order,
    so the programs never print a listing in the order of random names."""

    def __init__(self):
        self.seen = {'u': {}, 's': {}}

    def text(self, s):
        def sub(m):
            kind = m.lastgroup
            if kind == 'm':
                return '<ms>'
            known = self.seen[kind]
            return known.setdefault(m.group(0), '%s%d' % (kind, len(known) + 1))
        return IDS.sub(sub, s)

    def value(self, v):
        """The same for the strings inside a list, a dict or a table of rows."""
        if isinstance(v, str):
            return self.text(v)
        if isinstance(v, list):
            return [self.value(x) for x in v]
        if isinstance(v, tuple):
            return tuple(self.value(x) for x in v)
        if isinstance(v, dict):
            return {k: self.value(x) for k, x in v.items()}
        return v


def program(name, *args, timeout=900):
    """Run one program of the project from the scratch folder. Returns (exit code, raw output). stderr is added after stdout."""
    env = {'PATH': '/usr/bin:/bin', 'PYTHONDONTWRITEBYTECODE': '1', 'PYTHONHASHSEED': '0', 'HOME': '/tmp', 'PYTHONWARNINGS': 'ignore', 'TZ': 'UTC'}
    r = subprocess.run([PY, '-X', 'utf8', name] + list(args), cwd=WORK, capture_output=True, text=True, timeout=timeout, env=env)
    out = r.stdout.rstrip('\n') + (('\n' + r.stderr.rstrip('\n')) if r.stderr.strip() else '')
    return r.returncode, '\n'.join(l.rstrip() for l in out.split('\n'))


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
