"""Helpers of the recorder for the system design course: run the programs of verify/project from a scratch copy, split what they print into fields, and write js/real.js.
The Brewline app events are made-up data from a seeded generator. The programs measure real Parquet, Avro, CSV and JSON files with real DuckDB, and model the rest in plain Python. Nothing is timed."""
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


def program(name, *args, timeout=1800):
    """Run one program of the project from the scratch folder. Returns (exit code, output). stderr is added after stdout."""
    env = {'PATH': '/usr/bin:/bin', 'PYTHONDONTWRITEBYTECODE': '1', 'PYTHONHASHSEED': '0', 'HOME': '/tmp'}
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
    assert m, 'no line matches %r' % pat
    g = m.groups()
    return cast(g[0]) if len(g) == 1 else tuple(cast(x) for x in g)


def table(cols, rows):
    return {'cols': cols, 'rows': rows}


def write_real(path):
    path = pathlib.Path(path)
    path.write_text('window.LAB = window.LAB || {};\nLAB.real = ' + json.dumps(R, indent=1, sort_keys=True, ensure_ascii=False, default=str) + ';\n')
    return path


# ---- the capacity ladder ---------------------------------------------------------------------------------------------------------------------------------
# Brewline today has 12 stores. Year 3 has 400 stores, which is 33 times as many, and each store sends 50% more events because more of its customers use the app, so year 3 is 50 times today.
# The global case is 100 times year 3. The daily rhythm is the one measured at today's size. These are the assumptions of the course, not facts about any company.
LADDER = [('today', 12, 1), ('year 3', 400, 50), ('global', 40000, 5000)]


def ladder(events_today, minute_events, per_event_tenths):
    """Rows of the capacity ladder, in whole numbers so that every tool gets the same digits.
    events_today: events in one day at today's size. minute_events: events in the busiest minute of that day.
    A bigger scale has the same shape of day, so its busiest minute holds as many times more events as the day does.
    per_event_tenths: {'json': .., 'avro': .., 'parquet': ..}, ten times the bytes per event (3409 means 340.9). Rates are rounded half up to one decimal."""
    rows = []
    for name, stores, mult in LADDER:
        per_day = events_today * mult
        avg_tenths = (per_day * 10 + 43200) // 86400                      # events a second, in tenths
        peak_rate_tenths = (minute_events * mult * 10 + 30) // 60         # the busiest minute, in events a second, in tenths
        row = [name, stores, per_day, avg_tenths / 10, peak_rate_tenths / 10]
        for f in ('json', 'avro', 'parquet'):
            row.append(per_day * per_event_tenths[f] // 10)               # bytes in a day
        row.append(per_day * 365 * per_event_tenths['parquet'] // 10)     # bytes of Parquet in a year
        rows.append(row)
    return table(['scale', 'stores', 'events_per_day', 'avg_per_s', 'peak_per_s', 'json_bytes_day', 'avro_bytes_day', 'parquet_bytes_day', 'parquet_bytes_year'], rows)
