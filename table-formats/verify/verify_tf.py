#!/usr/bin/env python3
"""Check the code and the recorded output of the table formats course, with code that is not the code of the recording.

 1. The files of the recording are the files of table-formats/verify/project, every code screen shows a piece of the file that it names (or a recorded dump), and every command of a replay is one of the programs.
 2. Every Python file and every Python snippet of a lesson is parsed by Python, and every JSON dump of a lesson by json.
 3. Every program runs again from its own scratch folder, behind a launcher (tap.py) that copies the folder lake after every line that the program prints. Its output, with the random ids
    replaced by labels, is the recorded text. Then the copies are read with plain Python (lakeread.py: json, sqlite3, fastavro, pyarrow), and no PyIceberg and no delta-rs.
    Each number that the program printed is worked out again from the files as they were when that line was printed: files on disk by kind, rows counted in the Parquet files, snapshots,
    manifests and their entries, bounds compared with the data, the replay of the Delta log (from the first commit and from a checkpoint), live, removed and unlisted files,
    the checkpoint contents, the change files, the plan of a query by pruning on bounds and bucket values, the hashes of the adopted files, the paths inside the metadata, the name mapping.
 4. The error messages of the libraries are not worked out: this file checks that each failure happens (an unreadable file, a missing metadata file, a version that was cleaned up), and the message itself
    is only compared with the new run.
 5. The code that a lesson calls wrong is run as it is, and so is its fix: the in-place rewrite, the order of a commit (with a crash at every step), the replay that ignores removes, the rename by drop and add,
    the cleanup that deletes a busy writer's files, the retry on a stale table object and the cleanup of an adopted folder.
 6. The numbers that the lessons write by hand: every number of two digits or more in the text is a recorded number (as it is, rounded, or in other units), a number that this file works out,
    or a number that this file lists with its reason. A control types a number into a lesson and the scan must find it.
 7. Every table, count and text that this file worked out is compared with the recording, and then the controls: one value of the recording is changed at a time, and this file must find every change.
 8. The coding round "read a Delta table by hand" (verify_round.py, which runs with this Python): the solution and the starter on the screen are the files that the checker ran, the nine logs
    are replayed by hand and equal what delta-rs read, every wrong replay is modelled by hand, and the checker is tried with controls. With --recapture the nine logs are made again too.
 9. The lint of the course (dev/lint-content.js).
10. With --recapture the whole recording is made again by capture_tf.py and compared with js/real.js. The only allowance is the date.

What this cannot show: how an object store, a catalog service (REST, Hive, Glue, Nessie, Unity), Spark, Trino, Flink, Snowflake, Databricks, Hudi or UniForm behave. Those screens carry the "From documentation" tag.
The exact bytes of Parquet files and the second checkpoint differ from run to run, so counts of bytes are compared with the files of this run only where they cannot change, and --recapture compares the rest.

Run:   otf-env/bin/python table-formats/verify/verify_tf.py [--recapture] [--verbose]
Needs: see table-formats/verify/requirements.txt, and Node 20 or newer for the lint and the dump. A check whose tool is missing says so and stops.
Setup: python3 -m venv otf-env && otf-env/bin/pip install -r table-formats/verify/requirements.txt
"""
import argparse
import ast
import builtins
import datetime as dt
import hashlib
import json
import os
import pathlib
import random
import re
import shutil
import sqlite3
import subprocess
import sys
import tempfile
import time

sys.dont_write_bytecode = True
HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent.parent
PROJECT = HERE / 'project'
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(PROJECT))

ap = argparse.ArgumentParser()
ap.add_argument('--recapture', action='store_true', help='record everything again with capture_tf.py and compare with js/real.js')
ap.add_argument('--verbose', '-v', action='store_true')
args = ap.parse_args()

problems, counts = [], {}
T0 = time.time()


def stage(name):
    if args.verbose:
        print('--- %s (%.1f s)' % (name, time.time() - T0))


def bad(msg):
    problems.append(msg)
    print('PROBLEM:', msg)


SINK = None          # while a control runs, expect() collects the problems here and reports nothing


def expect(cond, msg, group='checks'):
    if SINK is not None:
        if not cond:
            SINK.append(msg)
        return
    counts[group] = counts.get(group, 0) + 1
    if not cond:
        bad(msg)
    elif args.verbose:
        print('ok:', msg)


def load_real(path):
    txt = pathlib.Path(path).read_text()
    return json.loads(txt[txt.index('LAB.real = ') + len('LAB.real = '):].rstrip().rstrip(';'))


ENV = {'PATH': '/usr/bin:/bin', 'PYTHONDONTWRITEBYTECODE': '1', 'PYTHONHASHSEED': '0', 'HOME': '/tmp', 'PYTHONWARNINGS': 'ignore', 'TZ': 'UTC', 'PYTHONUTF8': '1'}


def runp(cmd, env=None, **kw):
    return subprocess.run([str(c) for c in cmd], capture_output=True, text=True, env=env or dict(os.environ, PYTHONDONTWRITEBYTECODE='1', PYTHONUTF8='1'), **kw)


try:
    import duckdb  # noqa: F401  (the programs need it; this file only checks that it is installed)
    import fastavro  # noqa: F401
    import pyarrow as pa
    import pyarrow.parquet as pq
    import deltalake  # noqa: F401
    import pyiceberg  # noqa: F401
except Exception as e:        # noqa: BLE001
    print('PROBLEM: a tool is missing: %s. Install table-formats/verify/requirements.txt.' % e)
    sys.exit(1)
import lakeread as L          # noqa: E402
import shop                   # noqa: E402  (the orders are made by fixed rules: the generator is the data source, so this file does not copy it)

def load_round(path):
    txt = pathlib.Path(path).read_text()
    return json.loads(txt[txt.index('LAB.round = ') + len('LAB.round = '):].rstrip().rstrip(';'))


REAL = load_real(ROOT / 'table-formats' / 'js' / 'real.js')
ROUND = load_round(ROOT / 'table-formats' / 'js' / 'round.js')
r_ = runp(['node', HERE / 'dump_tf.js'], cwd=ROOT)
if r_.returncode:
    print('PROBLEM: the course does not load: ' + (r_.stdout + r_.stderr)[-600:])
    sys.exit(1)
DUMP = json.loads(r_.stdout)
F = REAL['files']
RC, RT, RX = REAL['counts'], REAL['tables'], REAL['text']
PY = [sys.executable, '-X', 'utf8']
MINE = {'counts': {}, 'tables': {}, 'text': {}}
PARTIAL = {}                     # table name -> the columns that this file does not work out (and why, where it is set)
SEMANTIC = {}                    # recorded text key -> function(text) that says whether the text is what this file worked out from the files
FROM_FILES, FROM_LINES = [0], [0]


def put(group, path, value, how='files'):
    """Set one count of this file's version of the recording. how='files': worked out from the files on disk. how='lines': read again from the printed lines with a regular expression."""
    cur = MINE['counts'].setdefault(group, {})
    keys = path.split('.')
    for k in keys[:-1]:
        cur = cur.setdefault(k, {})
    cur[keys[-1]] = value
    (FROM_FILES if how == 'files' else FROM_LINES)[0] += 1


def printed(run, pat, cast=int):
    """What the program printed: the first group of the first line that matches pat, or a tuple of the groups."""
    for line in run.lines:
        m = re.search(pat, line)
        if m:
            g = m.groups()
            return cast(g[0]) if len(g) == 1 else tuple(cast(x) for x in g)
    raise AssertionError('no printed line matches %r in %s' % (pat, run.name))


def same(files, shown, msg, group):
    """The number that the files give and the number that the program printed."""
    expect(files == shown, '%s: the files give %r and the program printed %r' % (msg, files, shown), group)
    return files


# ----------------------------------------------------------------------------------------------------------------------
# The random ids: the same labels as the recording (u1, u2 for UUIDs, s1, s2 for snapshot ids, <ms> for a time)
# ----------------------------------------------------------------------------------------------------------------------
IDS = re.compile(r'(?P<u>[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})|(?P<m>(?<![\d.x])1[5-9]\d{11}(?![\d.]))|(?P<s>(?<![\d.x])\d{15,19}(?![\d.]))')


class Labeler:
    def __init__(self):
        self.seen = {'u': {}, 's': {}}

    def text(self, s):
        def sub(m):
            if m.lastgroup == 'm':
                return '<ms>'
            known = self.seen[m.lastgroup]
            return known.setdefault(m.group(0), '%s%d' % (m.lastgroup, len(known) + 1))
        return IDS.sub(sub, s)


class Tapped:
    """One program, run again from its own scratch folder behind tap.py. After the run: .raw is the output, .lines the printed lines, .lab the labels of this run."""

    def __init__(self, name):
        self.name = name
        self.work = pathlib.Path(tempfile.mkdtemp(prefix='tf-verify-')).resolve()
        for f in PROJECT.glob('*.py'):
            shutil.copy(f, self.work / f.name)
        shutil.copy(HERE / 'tap.py', self.work / 'tap.py')
        self.copies = pathlib.Path(tempfile.mkdtemp(prefix='tf-copies-')).resolve()
        r = runp(PY + ['tap.py', name, self.copies], env=ENV, cwd=self.work, timeout=900)
        out = r.stdout.rstrip('\n') + (('\n' + r.stderr.rstrip('\n')) if r.stderr.strip() else '')
        self.raw = '\n'.join(line.rstrip() for line in out.split('\n'))
        expect(r.returncode == 0, 'the program %s ran to the end (exit %d): %s' % (name, r.returncode, self.raw[-300:]), 'runs')
        self.lab = Labeler()
        self.text = self.lab.text(self.raw)
        meta = json.loads((self.copies / 'lines.json').read_text())
        self.lines = meta['lines']
        self.root = meta['root']
        self.done = sorted(int(p.name) for p in self.copies.iterdir() if p.is_dir())

    def find(self, prefix, n=0):
        hits = [i for i, line in enumerate(self.lines) if line.startswith(prefix)]
        assert len(hits) > n, 'no printed line %d starts with %r in %s' % (n, prefix, self.name)
        return hits[n]

    def copy(self, i):
        """The folder of the copy that was made at line i (or at the first line after it, when one print wrote several lines)."""
        j = min(k for k in self.done if k >= i)
        return self.copies / ('%04d' % j)

    def at(self, prefix, n=0):
        """(the copy of lake as it was when the line was printed, the function that maps the paths of the metadata into that copy)."""
        c = self.copy(self.find(prefix, n))
        return c / 'lake', L.Where(self.root, c)

    def ice(self, prefix, n=0, folder='iceberg'):
        lake, where = self.at(prefix, n)
        return L.Iceberg(lake / folder, where)

    def delta(self, prefix, n=0, folder='delta/orders'):
        lake, _ = self.at(prefix, n)
        return L.Delta(lake / folder)

    def lab_text(self, s):
        return self.lab.text(s.replace(self.root, '/work'))

    def close(self):
        shutil.rmtree(self.work, ignore_errors=True)
        shutil.rmtree(self.copies, ignore_errors=True)


PROGRAMS = {'plain_folder.py': 'plain.run', 'iceberg_tour.py': 'ice.tour.run', 'delta_tour.py': 'delta.tour.run', 'iceberg_rows.py': 'ice.rows.run', 'delta_rows.py': 'delta.rows.run',
            'iceberg_evolve.py': 'ice.evolve.run', 'delta_evolve.py': 'delta.evolve.run', 'iceberg_health.py': 'ice.health.run', 'delta_health.py': 'delta.health.run',
            'iceberg_race.py': 'ice.race.run', 'delta_race.py': 'delta.race.run', 'adopt.py': 'adopt.run', 'replay_log.py': 'replay.run'}


def run_program(name):
    r = Tapped(name)
    MINE['text'][PROGRAMS[name]] = 'python %s\n%s' % (name, r.text)
    return r


# ----------------------------------------------------------------------------------------------------------------------
# 1. The files, the code screens and the commands
# ----------------------------------------------------------------------------------------------------------------------
stage('1. The files, the code screens and the commands')
disk = {p.name: p.read_text() for p in sorted(PROJECT.glob('*.py'))}
expect(set(disk) == set(F), 'the recording holds the files of verify/project and no others: %s' % sorted(set(disk) ^ set(F)), 'files')
for k in sorted(set(disk) & set(F)):
    expect(disk[k] == F[k], 'the recorded file %s is the file on disk' % k, 'files')
shown, dumps = set(), 0
for sc in DUMP['code']:
    if sc['type'] == 'code' and sc['file'] in F:
        shown.add(sc['file'])
        expect(sc['code'].rstrip('\n') in F[sc['file']], 'code screen %s shows a piece of %s that ran' % (sc['id'], sc['file']), 'code screens')
    elif sc['type'] == 'code':
        dumps += 1
        if sc['id'] == 'm6-log-vacuum':          # the lesson writes each of the three commits over several lines for reading
            want = '\n'.join(l[:l.index(': ')] + ':\n' + json.dumps(json.loads(l[l.index(': ') + 2:]), indent=2) for l in RX['delta.health.vacuum_log'].split('\n'))
            expect(sc['code'] == want, 'code screen %s shows the three recorded commits, written over several lines' % sc['id'], 'code screens')
        else:
            expect(any(sc['code'].strip() in t for t in RX.values()), 'code screen %s (%s) shows text that the recording holds' % (sc['id'], sc['file']), 'code screens')
expect(set(PROGRAMS) <= shown, 'the lessons show the %d programs that carry a lesson: %s' % (len(PROGRAMS), sorted(set(PROGRAMS) - shown)), 'code screens')
for c in DUMP['commands']:
    m = re.fullmatch(r'python (\w+\.py)', c['cmd'])
    if m:
        expect(m.group(1) in PROGRAMS and m.group(1) in F, 'the command of %s runs a program of the recording: %s' % (c['id'], c['cmd']), 'commands')
    elif c['id'] == 'm8-ch-run':
        expect(c['cmd'] == 'python table-formats/verify/check_round.py my_replay.py' and (HERE / 'check_round.py').is_file(), 'the command of %s is the checker of the coding round, and the file is in the repository: %s' % (c['id'], c['cmd']), 'commands')
    else:
        expect(c['cmd'] in ('python --version', 'pip list | grep -E "pyiceberg|deltalake|pyarrow|duckdb|fastavro"'), 'the command of %s is a known command: %s' % (c['id'], c['cmd']), 'commands')

# ----------------------------------------------------------------------------------------------------------------------
# 2. Syntax
# ----------------------------------------------------------------------------------------------------------------------
stage('2. Syntax')


def is_json(text):
    """The dumps are JSON, except that the recorder wrote a label (<ms>, s1) where a time or a snapshot id was. Quote the labels, then parse."""
    try:
        json.loads(re.sub(r'(?<=:)(\s?)(<ms>|s\d+)(?=[,\n}\]])', r'\1"\2"', text))
        return True
    except ValueError:
        return False


for name, src in F.items():
    try:
        ast.parse(src)
        ok = True
    except SyntaxError:
        ok = False
    expect(ok, 'the file %s is valid Python' % name, 'syntax')
for sc in DUMP['code']:
    if sc['lang'] == 'python' and sc['type'] in ('bug', 'fix') or (sc['lang'] == 'python' and sc['file'] not in F):
        try:
            ast.parse(sc['code'])
            ok = True
        except SyntaxError:
            ok = False
        expect(ok, 'the snippet %s is valid Python' % sc['id'], 'syntax')
    if sc['lang'] == 'json' and sc['id'] != 'm6-log-vacuum':
        expect(is_json(sc['code']), 'the dump %s (%s) is valid JSON, once its labels are quoted' % (sc['id'], sc['file']), 'syntax')
for k, t in RX.items():
    if k.endswith(('.metadata', '.manifest_list', '.manifest')) or '.log' in k and not k.endswith('_raw') and not k.endswith('vacuum_log'):
        expect(is_json(t), 'the recorded text %s is valid JSON, once its labels are quoted' % k, 'syntax')

# ----------------------------------------------------------------------------------------------------------------------
# 3a. A plain folder of Parquet files
# ----------------------------------------------------------------------------------------------------------------------
stage('3a. The plain folder')


def footer_rows(paths):
    return sum(L.rows_in_footer(p) for p in paths)


def unreadable(path):
    try:
        L.rows_in_footer(path)
        return False
    except Exception:        # noqa: BLE001  (any failure of the reader is what a dashboard would see)
        return True


r = run_program('plain_folder.py')
folder = lambda prefix, n=0: r.at(prefix, n)[0] / 'orders_plain'          # noqa: E731
half = [footer_rows(sorted(folder('half: after file %d' % k).rglob('*.parquet'))) for k in (1, 2, 3)]
put('plain', 'half', half)
put('plain', 'half_done', footer_rows(sorted(folder('half: the job is done').rglob('*.parquet'))))
expect(unreadable(folder('rewrite in place: a reader that arrives halfway fails') / 'day=2026-03-01' / 'part-0.parquet'), 'in the copy made when the reader failed, the file of day 1 is half written and no Parquet reader can open it', 'plain')
put('plain', 'in_place_error', printed(r, r'^rewrite in place: a reader that arrives halfway fails: (.*)$', str), 'lines')
day1 = lambda prefix: sorted((folder(prefix) / 'day=2026-03-01').glob('*.parquet'))        # noqa: E731
put('plain', 'in_place_after', footer_rows(day1('rewrite in place: after the write')))
between = day1('rewrite beside: between')
put('plain', 'beside_between', footer_rows(between))
put('plain', 'per_day', len({i for p in between for i in L.read(p).column('order_id').to_pylist()}))
expect([p.name for p in between] == ['part-0.parquet', 'part-1.parquet'], 'between the new file and the delete the folder of day 1 holds the old file and the new one', 'plain')
put('plain', 'beside_after', footer_rows(day1('rewrite beside: after the delete')))
expect([p.name for p in day1('rewrite beside: after the delete')] == ['part-1.parquet'], 'after the delete only the new file is left', 'plain')
put('plain', 'rename_error', printed(r, r'^rename: a plain read fails: (.*)$', str), 'lines')
cols = {p: [f.name for f in pq.read_schema(str(p))] for p in sorted(folder('rename: with union_by_name').rglob('*.parquet'))}
expect(sum('amount_cents' in c for c in cols.values()) == 1 and sum('total_cents' in c for c in cols.values()) == len(cols) - 1, 'one file of the folder calls the column amount_cents and the others call it total_cents', 'plain')
put('plain', 'rename_sum', sum(sum(L.read(p).column('total_cents').to_pylist()) for p, c in cols.items() if 'total_cents' in c))
put('plain', 'rename_real', sum(sum(L.read(p).column('total_cents' if 'total_cents' in c else 'amount_cents').to_pylist()) for p, c in cols.items()))
put('plain', 'writers_each', printed(r, r'^writers: two jobs wrote (\d+) rows each', int), 'lines')
put('plain', 'writers_rows', footer_rows(sorted((folder('writers: two jobs') / 'day=2026-03-05').glob('*.parquet'))))
same(MINE['counts']['plain']['writers_rows'], printed(r, r'the folder holds (\d+) rows for day 5'), 'the rows of day 5', 'plain')
same(MINE['counts']['plain']['rename_sum'], printed(r, r'the sum of total_cents is (\d+)'), 'the sum that union_by_name gives', 'plain')
same(MINE['counts']['plain']['rename_real'], printed(r, r'the real total is (\d+)'), 'the real total', 'plain')
r.close()

# ----------------------------------------------------------------------------------------------------------------------
# Helpers for the tables of both formats
# ----------------------------------------------------------------------------------------------------------------------
UTC = dt.timezone.utc


def when(micros):
    return (dt.datetime(1970, 1, 1, tzinfo=UTC) + dt.timedelta(microseconds=micros)).strftime('%Y-%m-%d %H:%M')


def minute(t):
    return t.astimezone(UTC).strftime('%Y-%m-%d %H:%M')


def column_range(path, name):
    """The smallest and the largest value of a column, found in the rows of the Parquet file and not in any statistics."""
    values = L.read(path).column(name).to_pylist()
    return min(values), max(values)


def check_iceberg(ice, label):
    """What must hold between the files of one Iceberg table: the counts of each snapshot, the entries of each manifest, the bounds, the sizes and the column ids."""
    known = {f['id'] for s in ice.meta['schemas'] for f in s['fields']}          # a file may use the id of a column that the schema has dropped since
    for s in ice.snapshots():
        live = ice.live(s)
        sm = s['summary']
        expect(int(sm['total-data-files']) == len(live), '%s: snapshot %d says %s data files in total and lists %d' % (label, s['seq'], sm['total-data-files'], len(live)), 'iceberg')
        expect(int(sm['total-records']) == sum(df['record_count'] for df, _ in live.values()), '%s: snapshot %d says %s records in total and its files hold %d' % (
            label, s['seq'], sm['total-records'], sum(df['record_count'] for df, _ in live.values())), 'iceberg')
    for s in (ice.snapshots()[-1],):
        for m in ice.manifests(s):
            es = ice.entries(m)
            expect(m['added_rows_count'] == sum(e['data_file']['record_count'] for e in es if e['status'] == 1), '%s: the manifest list says %d rows added in %s' % (label, m['added_rows_count'], pathlib.Path(m['manifest_path']).name), 'iceberg')
            expect(m['added_files_count'] == len([e for e in es if e['status'] == 1]) and m['deleted_files_count'] == len([e for e in es if e['status'] == 2]), '%s: the file counts of %s' % (label, pathlib.Path(m['manifest_path']).name), 'iceberg')
        for path, (df, spec_id) in ice.live(s).items():
            f = ice.where(path)
            if not f.exists():
                continue
            expect(df['file_size_in_bytes'] == f.stat().st_size, '%s: the manifest gives %d bytes for %s and the file has %d' % (label, df['file_size_in_bytes'], f.name, f.stat().st_size), 'iceberg')
            expect(df['record_count'] == L.rows_in_footer(f) == L.read(f).num_rows, '%s: the manifest gives %d records for %s' % (label, df['record_count'], f.name), 'iceberg')
            ids = L.field_ids(f)
            if ids:
                expect(all(i in known for i in ids), '%s: the column ids of %s are ids of a schema of the table' % (label, f.name), 'iceberg')
            lo, hi = L.bounds(df), L.bounds(df, 'upper_bounds')
            for i, n in ((1, 'order_id'), (2, 'customer_id'), (3, 'store_id')):
                if i in lo and n in ids.values():
                    expect((L.number(lo[i]), L.number(hi[i])) == column_range(f, n), '%s: the bounds of %s in %s are the smallest and the largest value in the file' % (label, n, f.name), 'iceberg')


def check_delta(dl, label):
    """What must hold between the files of one Delta table: the statistics of every live file against its rows, its size against the file, and the replay from a checkpoint against the replay from the start."""
    live, _ = dl.live(dl.last, use_checkpoint=False)
    for path, add in live.items():
        f = dl.folder / path
        if not f.exists():
            continue
        st = dl.stats(add)
        expect(st['numRecords'] == L.rows_in_footer(f), '%s: the log says %d records for %s' % (label, st['numRecords'], f.name), 'delta')
        expect(add['size'] == f.stat().st_size, '%s: the log says %d bytes for %s' % (label, add['size'], f.name), 'delta')
        for n in ('order_id', 'customer_id', 'store_id'):
            if n in st['minValues']:
                expect((st['minValues'][n], st['maxValues'][n]) == column_range(f, n), '%s: the statistics of %s in %s are the smallest and the largest value in the file' % (label, n, f.name), 'delta')
    if dl.checkpoints():
        expect(set(dl.live(dl.last)[0]) == set(live), '%s: the replay from the checkpoint and the replay from the first commit give the same files' % label, 'delta')


# ----------------------------------------------------------------------------------------------------------------------
# 3b. The Iceberg tour
# ----------------------------------------------------------------------------------------------------------------------
stage('3b. The Iceberg tour')
r = run_program('iceberg_tour.py')
ice = r.ice('plan: customer_id = 7')
meta = ice.meta
TABLE = r.root + '/lake/iceberg/warehouse/sales/orders/'
rel = lambda uri: uri.replace('file://', '').replace(TABLE, '')            # noqa: E731
cur = ice.current()
live = ice.live(cur)
d = ice.disk()
check_iceberg(ice, 'the tour')
G = 'ice_tour'
put(G, 'data_files', same(len(d['data files']), printed(r, r'^disk: (\d+) data files$'), 'the data files on disk', 'iceberg'))
put(G, 'metadata_files', same(len(d['metadata files']), printed(r, r'^disk: (\d+) metadata files$'), 'the metadata files on disk', 'iceberg'))
put(G, 'manifest_lists', same(len(d['manifest lists']), printed(r, r'^disk: (\d+) manifest lists$'), 'the manifest lists on disk', 'iceberg'))
put(G, 'manifests', same(len(d['manifests']), printed(r, r'^disk: (\d+) manifests$'), 'the manifests on disk', 'iceberg'))
put(G, 'data_bytes', same(sum(p.stat().st_size for p in d['data files']), printed(r, r'^disk: the data files hold (\d+) bytes$'), 'the bytes of the data files', 'iceberg'))
put(G, 'format_version', meta['format-version'])
put(G, 'columns', len(ice.schema()['fields']))
put(G, 'sequence', meta['last-sequence-number'])
put(G, 'pointer', r.lab.text(rel(ice.pointer)))
put(G, 'previous', r.lab.text(rel(ice.previous)))
put(G, 'list_names', len(ice.manifests(cur)))
put(G, 'current', r.lab.text(str(meta['current-snapshot-id'])))
first_manifest = ice.manifests(cur)[0]
e0 = ice.entries(first_manifest)[0]
put(G, 'entry', {'status': e0['status'], 'file': r.lab.text(rel(e0['data_file']['file_path'])), 'records': e0['data_file']['record_count'], 'bytes': e0['data_file']['file_size_in_bytes']})
put(G, 'tree_size', len([p for p in ice.dir.rglob('*') if p.is_file()]))
names = {f['id']: f['name'] for f in ice.schema()['fields']}
MINE['tables']['ice_tour.columns'] = [[f['id'], f['name'], f['type'], f['required']] for f in ice.schema()['fields']]
MINE['tables']['ice_tour.specs'] = [[sp['spec-id'], ', '.join('%s(%s) as %s' % (f['transform'], names[f['source-id']], f['name']) for f in sp['fields'])] for sp in meta['partition-specs']]
snap_rows = []
for sn in ice.snapshots():
    ms = [m for m in ice.manifests(sn) if m['added_snapshot_id'] == sn['id']]
    added_files, added_rows = sum(m['added_files_count'] for m in ms), sum(m['added_rows_count'] for m in ms)
    total = sum(df['record_count'] for df, _ in ice.live(sn).values())
    expect((str(added_files), str(added_rows), str(total)) == (sn['summary']['added-data-files'], sn['summary']['added-records'], sn['summary']['total-records']), 'the summary of snapshot %d agrees with its manifests' % sn['seq'], 'iceberg')
    snap_rows.append([sn['seq'], sn['op'], added_files, added_rows, total, r.lab.text(rel(sn['list']))])
MINE['tables']['ice_tour.snapshots'] = snap_rows
SNAPSHOT_IDS = [sn['id'] for sn in ice.snapshots()]
SNAPSHOT_DIGITS = {len(str(i)) for i in SNAPSHOT_IDS}          # PyIceberg draws a new random id below 2^63 for every snapshot: 19 digits in about 8 runs of 9, 18 digits in the rest, so the lessons say "up to 19 digits"
man_rows = []
for m in ice.manifests(cur):
    days = sorted(str(e['data_file']['partition']['ordered_day']) for e in ice.entries(m))
    man_rows.append([r.lab.text(rel(m['manifest_path'])), r.lab.text(str(m['added_snapshot_id'])), m['added_files_count'], m['added_rows_count'], days[0], days[-1]])
MINE['tables']['ice_tour.manifests'] = man_rows
bound_rows = []
for path, (df, _) in live.items():
    f = ice.where(path)
    lo, hi = L.bounds(df), L.bounds(df, 'upper_bounds')
    cr = [column_range(f, n) for n in ('order_id', 'customer_id', 'store_id')]
    at = column_range(f, 'ordered_at')
    expect([L.number(lo[i]) for i in (1, 2, 3)] == [c[0] for c in cr] and [L.number(hi[i]) for i in (1, 2, 3)] == [c[1] for c in cr] and (when(L.number(lo[4])), when(L.number(hi[4]))) == (minute(at[0]), minute(at[1])),
           'the bounds in the manifest are the smallest and the largest values in %s' % f.name, 'iceberg')
    bound_rows.append([str(df['partition']['ordered_day'])] + [x for c in cr for x in c] + [minute(at[0]), minute(at[1])])
MINE['tables']['ice_tour.bounds'] = sorted(bound_rows)
UTC_DAY = lambda d_: int(dt.datetime(2026, 3, d_, tzinfo=UTC).timestamp() * 1_000_000)         # noqa: E731


def plan_iceberg(files, test):
    """How many data files a query must open: those whose bounds can hold a row that the filter keeps."""
    return len([1 for df, _ in files.values() if test(L.bounds(df), L.bounds(df, 'upper_bounds'), df)])


plans = [('ordered_at on 2026-03-02', lambda lo, hi, df: L.number(hi[4]) >= UTC_DAY(2) and L.number(lo[4]) < UTC_DAY(3)),
         ('order_id = 75', lambda lo, hi, df: L.number(lo[1]) <= 75 <= L.number(hi[1])), ('customer_id = 7', lambda lo, hi, df: L.number(lo[2]) <= 7 <= L.number(hi[2]))]
MINE['tables']['ice_tour.plan'] = [[label, plan_iceberg(live, test), len(live)] for label, test in plans]
MINE['text']['ice.tour.catalog_row'] = r.lab_text('table_namespace | table_name | metadata_location | previous_metadata_location\nsales | orders | %s | %s' % (ice.pointer, ice.previous))
MINE['text']['ice.tour.metadata'] = r.lab_text(json.dumps(meta, indent=2, ensure_ascii=False))
MINE['text']['ice.tour.tree'] = None            # worked out below, as a set of lines (the order of the lines is the order of the lesson)
tree = sorted(r.lab_text(str(p.relative_to(ice.dir))) for p in ice.dir.rglob('*') if p.is_file())
TREE_LINES = {'ice.tour.tree': tree}


def avro_view(o):
    """A record of an Avro file as the lessons show it: bytes as 0x and hex, a date as text, a list of key and value records as one map from the key (as text) to the value,
    and the length of a manifest left out (it holds the snapshot ids, which are numbers of another size on every run)."""
    if isinstance(o, bytes):
        return '0x' + o.hex()
    if isinstance(o, (dt.date, dt.datetime)):
        return o.isoformat()
    if isinstance(o, dict):
        return {k: avro_view(v) for k, v in o.items() if k != 'manifest_length'}
    if isinstance(o, list):
        if o and all(isinstance(x, dict) and set(x) == {'key', 'value'} for x in o):
            return {str(x['key']): avro_view(x['value']) for x in o}
        return [avro_view(x) for x in o]
    return o


def avro_dump(key, records, root):
    SEMANTIC[key] = lambda text, records=records, root=root: norm(avro_view(records), root) == norm(recorded_json(text))


avro_dump('ice.tour.manifest_list', ice.manifests(cur), r.root)
avro_dump('ice.tour.manifest', ice.entries(sorted(ice.manifests(cur), key=lambda m: m['sequence_number'])[0]), r.root)
r.close()

# ----------------------------------------------------------------------------------------------------------------------
# Dumps of files: the recording shows a file with the random ids replaced by labels. Both sides are brought to one form before they are compared.
# ----------------------------------------------------------------------------------------------------------------------
MILLIS_INT = re.compile(r'1[5-9]\d{11}')
SNAP_INT = re.compile(r'\d{15,19}')
RAW_UUID = re.compile(r'[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}')
LABEL_U = re.compile(r'(?<![A-Za-z0-9])u\d+(?![A-Za-z0-9])')


def norm(o, root=None):
    """The same data with every random id, every time and every size in one form: U for a UUID, S for a snapshot id, <ms> for a time, <bytes> for a size."""
    if isinstance(o, dict):
        return {k: norm(v, root) for k, v in o.items()}
    if isinstance(o, list):
        return [norm(v, root) for v in o]
    if isinstance(o, bool) or o is None:
        return o
    if isinstance(o, int):
        return '<ms>' if MILLIS_INT.fullmatch(str(o)) else 'S' if SNAP_INT.fullmatch(str(o)) else o
    if isinstance(o, str):
        if root:
            o = o.replace(root, '/work')
        return 'S' if re.fullmatch(r's\d+', o) else LABEL_U.sub('U', RAW_UUID.sub('U', o))
    return o


def quote_labels(text):
    return re.sub(r'(?<=:)(\s?)(<ms>|s\d+)(?=[,\n}\]])', r'\1"\2"', text)


def recorded_json(text):
    return json.loads(quote_labels(text))


LEFT_OUT = ('sizeOfDataToDelete', 'filesAdded', 'filesRemoved')


def delta_view(actions):
    """The actions of one commit as the lessons show them: the stats and the schema opened up, the sizes replaced, and the numbers that change from run to run left out
    (the timings of the writer, the sizes of the files that a vacuum or a compaction handled, the predicate of a merge)."""
    out = []
    for a in actions:
        kind = next(iter(a))
        body = json.loads(json.dumps(a[kind]))
        if kind in ('add', 'remove'):
            body['size'] = '<bytes>'
        if kind == 'add' and isinstance(body.get('stats'), str):
            body['stats'] = json.loads(body['stats'])
        if kind == 'metaData' and isinstance(body.get('schemaString'), str):
            body['schemaString'] = json.loads(body['schemaString'])
        if kind == 'commitInfo':
            body['operationMetrics'] = {k: v for k, v in body.get('operationMetrics', {}).items() if not k.endswith('_ms') and k not in LEFT_OUT}
            body['operationParameters'] = {k: v for k, v in body.get('operationParameters', {}).items() if k != 'predicate' or body.get('operation') != 'MERGE'}
        out.append({kind: body})
    return out


def same_actions(file_actions, text, root, raw=False):
    """Do the recorded dump and the commit file hold the same actions (in any order), apart from the ids, the times and the sizes?"""
    mine = sorted(json.dumps(norm(a, root), sort_keys=True) for a in delta_view(file_actions))
    if raw:
        recorded = [json.loads(quote_labels(line)) for line in text.split('\n')]
    else:
        recorded = recorded_json(text)
    return mine == sorted(json.dumps(norm(a), sort_keys=True) for a in delta_view(recorded))


def delta_dump(key, actions, root, raw=False):
    SEMANTIC[key] = lambda text, actions=actions, root=root, raw=raw: same_actions(actions, text, root, raw)


# ----------------------------------------------------------------------------------------------------------------------
# 3c. The Delta tour
# ----------------------------------------------------------------------------------------------------------------------
stage('3c. The Delta tour')
r = run_program('delta_tour.py')
dl = r.delta('plan: customer_id = 7')
check_delta(dl, 'the tour')
live, _ = dl.live(dl.last)
G = 'delta_tour'
data = dl.data_files()
put(G, 'data_files', same(len(data), printed(r, r'^disk: (\d+) data files in'), 'the data files on disk', 'delta'))
put(G, 'folders', same(len({str(pathlib.Path(x).parent) for x in data}), printed(r, r'^disk: \d+ data files in (\d+) folders$'), 'the folders of the data files', 'delta'))
put(G, 'log_files', same(len(dl.commits), printed(r, r'^disk: (\d+) log files'), 'the log files', 'delta'))
put(G, 'data_bytes', same(sum((dl.folder / x).stat().st_size for x in data), printed(r, r'^disk: the data files hold (\d+) bytes$'), 'the bytes of the data files', 'delta'))
proto = [a['protocol'] for a in dl.commits[0] if 'protocol' in a][0]
put(G, 'reader_version', same(proto['minReaderVersion'], printed(r, r'^protocol: readers need version (\d+)'), 'the reader version', 'delta'))
put(G, 'writer_version', same(proto['minWriterVersion'], printed(r, r'writers need version (\d+)$'), 'the writer version', 'delta'))
meta0 = [a['metaData'] for a in dl.commits[0] if 'metaData' in a][0]
put(G, 'partition', ', '.join(meta0['partitionColumns']))
put(G, 'replay_files', same(len(live), printed(r, r'^replay: \d+ log files give (\d+) live files'), 'the live files of the replay', 'delta'))
put(G, 'replay_rows', same(dl.rows_by_stats(live), printed(r, r'live files and (\d+) rows$'), 'the rows of the replay by the statistics', 'delta'))
expect(dl.rows_by_stats(live) == dl.rows_in_files(live), 'the rows by the statistics are the rows in the files', 'delta')
put(G, 'delta_rs_files', same(len(live), printed(r, r'^replay: delta-rs lists (\d+) files'), 'the files that delta-rs lists', 'delta'))
put(G, 'delta_rs_version', same(dl.last, printed(r, r'files at version (\d+)$'), 'the version that delta-rs reports', 'delta'))
rows_ = []
for v in sorted(dl.commits):
    info = dl.commits[v][0]['commitInfo']
    added = sum(dl.stats(a['add'])['numRecords'] for a in dl.commits[v] if 'add' in a)
    expect(added == info['operationMetrics']['num_added_rows'], 'commit %d says %s rows added and its add actions hold %d' % (v, info['operationMetrics']['num_added_rows'], added), 'delta')
    rows_.append(['%020d.json' % v, info['operation'], ', '.join(next(iter(a)) for a in dl.commits[v]), added])
MINE['tables']['delta_tour.commits'] = rows_
MINE['tables']['delta_tour.columns'] = [[f['name'], f['type'], f['nullable']] for f in json.loads(meta0['schemaString'])['fields']]
file_rows = []
for path_, add in sorted(live.items()):
    st, f = dl.stats(add), dl.folder / path_
    cr = [column_range(f, n) for n in ('order_id', 'customer_id', 'store_id')]
    at = column_range(f, 'ordered_at')
    file_rows.append([r.lab.text(path_), st['numRecords'], add['size']] + [x for c in cr for x in c] + [minute(at[0]), minute(at[1])])
MINE['tables']['delta_tour.files'] = file_rows


def stamp(text):
    return dt.datetime.fromisoformat(text.replace('Z', '+00:00'))


def plan_delta(files, test):
    return len([1 for a in files.values() if test(a, dl.stats(a))])


D2, D3 = dt.datetime(2026, 3, 2, tzinfo=UTC), dt.datetime(2026, 3, 3, tzinfo=UTC)
plans = [('ordered_at on 2026-03-02', lambda a, st: stamp(st['maxValues']['ordered_at']) >= D2 and stamp(st['minValues']['ordered_at']) < D3),
         ('ordered_day = 2026-03-02', lambda a, st: a['partitionValues']['ordered_day'] == '2026-03-02'),
         ('order_id = 75', lambda a, st: st['minValues']['order_id'] <= 75 <= st['maxValues']['order_id']), ('customer_id = 7', lambda a, st: st['minValues']['customer_id'] <= 7 <= st['maxValues']['customer_id'])]
MINE['tables']['delta_tour.plan'] = [[label, plan_delta(live, test), len(live)] for label, test in plans]
MINE['text']['delta.tour.tree'] = r.lab_text('\n'.join(sorted(str(x.relative_to(dl.folder)) for x in dl.folder.rglob('*') if x.is_file())))
put(G, 'tree_size', len([x for x in dl.folder.rglob('*') if x.is_file()]))
for v, key in ((0, 'delta.tour.log0'), (1, 'delta.tour.log1')):
    delta_dump(key, dl.commits[v], r.root)
delta_dump('delta.tour.log0_raw', dl.commits[0], r.root, raw=True)
r.close()

# ----------------------------------------------------------------------------------------------------------------------
# Helpers for the programs that change rows
# ----------------------------------------------------------------------------------------------------------------------
STATUS = {0: 'EXISTING', 1: 'ADDED', 2: 'DELETED'}


def agree(run, pat, mine, msg, group):
    """The numbers that the files give, in the order of the groups of a regular expression, against the numbers that the program printed on that line."""
    shown = printed(run, pat, str)
    shown = shown if isinstance(shown, tuple) else (shown,)
    mine = mine if isinstance(mine, tuple) else (mine,)
    expect(tuple(str(x) for x in mine) == shown, '%s: the files give %r and the program printed %r' % (msg, mine, shown), group)
    return mine


def all_printed(run, pat):
    return [m.groups() for m in (re.search(pat, line) for line in run.lines) if m]


def rows_by_id(paths):
    """{order id: the row} of some Parquet files. The orders have one row each, and this says so when two rows share an id."""
    out, n = {}, 0
    for p in paths:
        for row in L.read(p).to_pylist():
            out[row['order_id']] = row
            n += 1
    expect(len(out) == n, 'no order id is in two rows of one version of a table', 'rows')
    return out


def ice_rows_by_id(ice, snapshot):
    return rows_by_id([ice.where(p) for p in ice.live(snapshot)])


def delta_rows_by_id(dl, live_files):
    return rows_by_id([dl.folder / p for p in live_files])


def added_deleted(ice, snapshot):
    """What the manifests that one snapshot wrote say that it did: the data files that it added and the data files that it deleted."""
    out = {'added': [], 'deleted': []}
    for m in ice.manifests(snapshot):
        if m['added_snapshot_id'] != snapshot['id']:
            continue
        for e in ice.entries(m):
            if e['status'] in (1, 2):
                out['added' if e['status'] == 1 else 'deleted'].append(e['data_file'])
    return out


def operation_of(ice, snapshot):
    """The operation of a snapshot, worked out from its manifests: files added only is an append, files deleted only is a delete, both is an overwrite. The metadata file must say the same."""
    ad = added_deleted(ice, snapshot)
    op = 'overwrite' if ad['added'] and ad['deleted'] else 'delete' if ad['deleted'] else 'append' if ad['added'] else 'none'
    expect(op == snapshot['op'], 'snapshot %d: its manifests say %s and the metadata says %s' % (snapshot['seq'], op, snapshot['op']), 'iceberg')
    return op


def changed_rows(old, new):
    """(rows of `new` that are not in `old` as they are: updated, rows that `old` does not have at all: inserted)."""
    return ([i for i in new if i in old and old[i] != new[i]], [i for i in new if i not in old])


# ----------------------------------------------------------------------------------------------------------------------
# 3d. Iceberg: changing rows
# ----------------------------------------------------------------------------------------------------------------------
stage('3d. Iceberg rows')
r = run_program('iceberg_rows.py')
G = 'ice_rows'
ice = r.ice('time travel: snapshot with sequence 1')
check_iceberg(ice, 'rows, at the start')
travel = [(s['seq'], ice.rows(s)) for s in ice.snapshots()]
expect([(str(a), str(b)) for a, b in travel] == all_printed(r, r'^time travel: snapshot with sequence (\d+) holds (\d+) rows$'), 'the rows of each snapshot, counted in its files, are the rows that the program printed', 'iceberg')
put(G, 'time_travel', [n for _, n in travel])
first, third = ice.snapshots()[0], ice.snapshots()[2]
expect(ice.rows(first) == 50 * first['seq'] and len(ice.live(first)) == 1, 'the first snapshot lists the one file of the first day', 'iceberg')

# 2. The delete of order 5
ice = r.ice('delete: order 5 |')
cur = ice.current()
ad = added_deleted(ice, cur)
mine = (ice.rows(cur), operation_of(ice, cur), len(ad['deleted']), len(ad['added']), sum(f['record_count'] for f in ad['deleted']), sum(f['record_count'] for f in ad['added']))
agree(r, r'^delete: order 5 \| (\d+) rows now \| operation (\w+) \| data files deleted (\d+), added (\d+) \| records deleted (\d+), added (\d+)$', mine, 'the delete of order 5', 'iceberg')
for key, value in zip(('rows', 'operation', 'files_deleted', 'files_added', 'records_deleted', 'records_added'), mine):
    put(G, 'delete.' + key, value)
put(G, 'delete.manifests', agree(r, r'^delete: the new snapshot lists (\d+) manifests$', len(ice.manifests(cur)), 'the manifests of the snapshot of the delete', 'iceberg')[0])
old_ids = {i for i in L.read(ice.where(ad['deleted'][0]['file_path'])).column('order_id').to_pylist()}
new_ids = {i for i in L.read(ice.where(ad['added'][0]['file_path'])).column('order_id').to_pylist()}
expect(old_ids - new_ids == {5} and new_ids < old_ids, 'the file that the delete wrote holds the rows of the old file without order 5', 'iceberg')
expect(5 not in ice_rows_by_id(ice, cur), 'order 5 is not in the table any more', 'iceberg')
entry_rows = sorted(([STATUS[e['status']], str(e['data_file']['partition']['ordered_day']), e['data_file']['record_count']] for m in ice.manifests(cur) for e in ice.entries(m)), key=lambda x: (x[2] == 0, x[1], x[0] == 'DELETED'))
MINE['tables']['ice_rows.entries'] = entry_rows
expect([[a, b, c] for a, b, c in all_printed(r, r'^entry: (\w+) \| data/ordered_day=([\d-]+)/[^|]* \| (\d+) records$')] == [[a, b, str(c)] for a, b, c in entry_rows], 'the entries that the program printed are the entries of the manifests', 'iceberg')
snaps_before, ids_before, md_before = ice.snapshots(), ice_rows_by_id(ice, cur), len(ice.disk()['metadata files'])

# 3. The upsert
ice = r.ice('upsert: 15 rows in')
check_iceberg(ice, 'rows, after the upsert')
cur = ice.current()
ids_after = ice_rows_by_id(ice, cur)
src = shop.with_status(shop.orders(1, count=10), set(range(1, 11)), 'SHIPPED').to_pylist() + shop.orders(4, count=5).to_pylist()
updated, inserted = changed_rows(ids_before, ids_after)
expect(all(ids_after[i] == row for row in src for i in [row['order_id']]), 'every row of the batch is in the table as the batch has it', 'iceberg')
expect(len(updated) + len(inserted) == len(src), 'the rows that the upsert changed or added are the rows of the batch', 'iceberg')
expect(all(i in ids_after for i in ids_before), 'no order of the table is lost by the upsert', 'iceberg')
expect(set(updated) == set(range(1, 11)) - {5} and all(ids_after[i]['status'] == 'SHIPPED' for i in updated), 'the upsert changed orders 1 to 10, except 5 which was deleted, to SHIPPED', 'iceberg')
expect(5 in inserted and all(ids_after[i]['ordered_at'].date() == dt.date(2026, 3, 4) for i in inserted if i != 5), 'the new rows are order 5 and the orders of day 4', 'iceberg')
agree(r, r'^upsert: (\d+) rows in \| updated (\d+) \| inserted (\d+) \| the table has (\d+) rows$', (len(src), len(updated), len(inserted), ice.rows(cur)), 'the rows of the upsert', 'iceberg')
put(G, 'upsert.rows_in', len(src))
put(G, 'upsert.updated', len(updated))
put(G, 'upsert.inserted', len(inserted))
put(G, 'upsert.rows', ice.rows(cur))
new = ice.snapshots()[len(snaps_before):]
ops = [operation_of(ice, s) for s in new]
agree(r, r'^upsert: one call made (\d+) snapshots in (\d+) commit \| (.*)$', (len(new), len(ice.disk()['metadata files']) - md_before, ', '.join(ops)), 'the snapshots of the upsert', 'iceberg')
put(G, 'upsert.snapshots', len(new))
put(G, 'upsert.commits', len(ice.disk()['metadata files']) - md_before)
put(G, 'upsert.operations', ops)
back = 5 in ids_after
expect(('back in the table' if back else 'still gone') == printed(r, r'^upsert: order 5 is (.*)$', str), 'order 5 after the upsert', 'iceberg')
put(G, 'upsert.order5_back', back)

# 4. The tag and the rollback
ice = r.ice('tag: before-upsert')
tag = ice.meta['refs']['before-upsert']
tagged = ice.snapshot(tag['snapshot-id'])
expect(tag['type'] == 'tag' and tagged['id'] == snaps_before[-1]['id'], 'the tag names the snapshot that the upsert started from', 'iceberg')
agree(r, r'^tag: before-upsert names snapshot with sequence (\d+) and reads (\d+) rows$', (tagged['seq'], ice.rows(tagged)), 'the tag', 'iceberg')
put(G, 'tag.sequence', tagged['seq'])
put(G, 'tag.rows', ice.rows(tagged))
ice = r.ice('rollback: the table has')
cur = ice.current()
expect(cur['id'] == tagged['id'], 'after the rollback the current snapshot is the one that the tag names', 'iceberg')
ids_now = ice_rows_by_id(ice, cur)
agree(r, r'^rollback: the table has (\d+) rows, order 5 is (\w+), and it still keeps (\d+) snapshots$', (len(ids_now), 'back' if 5 in ids_now else 'gone', len(ice.snapshots())), 'the rollback', 'iceberg')
put(G, 'rollback.rows', len(ids_now))
put(G, 'rollback.order5', 'back' if 5 in ids_now else 'gone')
put(G, 'rollback.snapshots', len(ice.snapshots()))

# 5. What a reader sees between two snapshots
window = [s for s in ice.snapshots() if first['seq'] < s['seq'] <= third['seq']]
expect([operation_of(ice, s) for s in window] == ['append', 'append'], 'the snapshots after the first one, up to the third, are appends', 'iceberg')
files = [f for s in window for f in added_deleted(ice, s)['added']]
inc = sum(L.rows_in_footer(ice.where(f['file_path'])) for f in files)
agree(r, r'^incremental: .* hold (\d+) rows$', inc, 'the rows that the appends added', 'iceberg')
put(G, 'incremental', inc)

# 6. The delete of a whole day
ice = r.ice('drop day:')
check_iceberg(ice, 'rows, at the end')
cur = ice.current()
ad = added_deleted(ice, cur)
mine = (ice.rows(cur), operation_of(ice, cur), len(ad['deleted']), len(ad['added']), sum(f['record_count'] for f in ad['deleted']), sum(f['record_count'] for f in ad['added']))
agree(r, r'^drop day: (\d+) rows now \| operation (\w+) \| data files deleted (\d+), added (\d+) \| records deleted (\d+), added (\d+)$', mine, 'the delete of a day', 'iceberg')
for key, value in zip(('rows', 'operation', 'files_deleted', 'files_added', 'records_deleted', 'records_added'), mine):
    put(G, 'drop_day.' + key, value)
expect(str(ad['deleted'][0]['partition']['ordered_day']) == '2026-03-03' and all(row['ordered_at'].date() != dt.date(2026, 3, 3) for row in ice_rows_by_id(ice, cur).values()), 'the file that left the metadata is the one of day 3, and no row of day 3 is left', 'iceberg')
r.close()

# ----------------------------------------------------------------------------------------------------------------------
# 3e. Delta Lake: changing rows
# ----------------------------------------------------------------------------------------------------------------------
stage('3e. Delta rows')
r = run_program('delta_rows.py')
G = 'delta_rows'
dl = r.delta('time travel: version 0')
travel = []
for v in sorted(dl.commits):
    live_v, _ = dl.live(v, use_checkpoint=False)
    expect(dl.rows_by_stats(live_v) == dl.rows_in_files(live_v), 'version %d: the statistics and the files give the same rows' % v, 'delta')
    travel.append((v, dl.rows_in_files(live_v)))
expect([(str(a), str(b)) for a, b in travel] == all_printed(r, r'^time travel: version (\d+) holds (\d+) rows$'), 'the rows of each version, counted in its files, are the rows that the program printed', 'delta')
put(G, 'time_travel', [n for _, n in travel])


def commit_parts(dl, v):
    acts = dl.commits[v]
    return [a['add'] for a in acts if 'add' in a], [a['remove'] for a in acts if 'remove' in a], acts[0]['commitInfo']


def footer_total(dl, actions):
    """The rows in the files that some add or remove actions name. The files that a remove names are still on disk, because no vacuum ran."""
    return sum(L.rows_in_footer(dl.folder / a['path']) for a in actions)


# 2. The delete of order 5
dl = r.delta('delete: order 5 |')
check_delta(dl, 'rows, after the delete')
v = dl.last
live_v, _ = dl.live(v)
agree(r, r'^delete: order 5 \| (\d+) rows now$', dl.rows_in_files(live_v), 'the rows after the delete', 'delta')
adds, removes, info = commit_parts(dl, v)
added_rows, removed_rows = footer_total(dl, adds), footer_total(dl, removes)
mine = (v, dl.operation(v), len(removes), len(adds), added_rows, removed_rows - added_rows)
agree(r, r'^delete: version (\d+) \| (\w+) \| removes (\d+) files, adds (\d+) files \| copied rows (\d+), deleted rows (\d+)$', mine, 'the commit of the delete', 'delta')
expect((info['operationMetrics']['num_copied_rows'], info['operationMetrics']['num_deleted_rows']) == (mine[4], mine[5]), 'the metrics that the commit holds are the rows that the files give', 'delta')
put(G, 'delete.rows', dl.rows_in_files(live_v))
for key, value in zip(('version', None, 'removes', 'adds', 'copied', 'deleted'), mine):
    if key:
        put(G, 'delete.' + key, value)
put(G, 'delete.remove_keys', sorted(removes[0]))
put(G, 'delete.added_records', same(dl.stats(adds[0])['numRecords'], added_rows, 'the records that the add action lists', 'delta'))
agree(r, r'^delete: the file added holds (\d+) records$', added_rows, 'the file that the delete added', 'delta')
agree(r, r'^delete: a remove action holds (.*)$', ', '.join(sorted(removes[0])), 'the keys of a remove action', 'delta')
expect(5 not in delta_rows_by_id(dl, live_v), 'order 5 is not in the table any more', 'delta')

# 3. The update
dl = r.delta('update: orders 1 to 10')
v = dl.last
live_v, _ = dl.live(v)
ids_u = delta_rows_by_id(dl, live_v)
in_table = [i for i in ids_u if i <= 10]
expect(all(ids_u[i]['status'] == 'SHIPPED' for i in in_table), 'the orders of 1 to 10 that are in the table are SHIPPED', 'delta')
put(G, 'update.in_table', agree(r, r'^update: orders 1 to 10 are SHIPPED \| (\d+) of them are in the table$', len(in_table), 'the orders of 1 to 10', 'delta')[0])
adds, removes, info = commit_parts(dl, v)
old_rows, new_rows = rows_by_id([dl.folder / a['path'] for a in removes]), rows_by_id([dl.folder / a['path'] for a in adds])
n_updated = len([i for i in new_rows if old_rows.get(i) != new_rows[i]])
mine = (v, dl.operation(v), len(removes), len(adds), len(new_rows) - n_updated, n_updated)
agree(r, r'^update: version (\d+) \| (\w+) \| removes (\d+) files, adds (\d+) files \| copied rows (\d+), updated rows (\d+)$', mine, 'the commit of the update', 'delta')
expect((info['operationMetrics']['num_copied_rows'], info['operationMetrics']['num_updated_rows']) == (mine[4], mine[5]), 'the metrics that the commit holds are the rows that the files give', 'delta')
put(G, 'update.version', v)
put(G, 'update.copied', mine[4])
put(G, 'update.updated', mine[5])
before_merge = v
ids_before = ids_u

# 4. The merge
dl = r.delta('merge: 15 rows in')
check_delta(dl, 'rows, after the merge')
v = dl.last
live_v, _ = dl.live(v)
ids_after = delta_rows_by_id(dl, live_v)
# The batch is made again from the generator. A merge updates every row that matches, whether it changed or not (orders 1 to 10 were SHIPPED already), so the files alone cannot say which rows matched.
src = shop.with_status(shop.orders(1, count=10), set(range(1, 11)), 'SHIPPED').to_pylist() + shop.orders(4, count=5).to_pylist()
src_ids = {row['order_id']: row for row in src}
updated, inserted = [i for i in src_ids if i in ids_before], [i for i in src_ids if i not in ids_before]
expect(all(ids_after[i] == src_ids[i] for i in src_ids), 'every row of the batch is in the table as the batch has it', 'delta')
expect(all(ids_after[i] == ids_before[i] for i in ids_before if i not in src_ids), 'the rows that the batch does not name are as they were', 'delta')
adds, removes, info = commit_parts(dl, v)
expect((info['operationMetrics']['num_target_rows_updated'], info['operationMetrics']['num_target_rows_inserted'], info['operationMetrics']['num_source_rows']) == (len(updated), len(inserted), len(src)),
       'the metrics that the commit holds are the rows that the files and the batch give', 'delta')
expect(set(updated) == set(range(1, 11)) - {5} and 5 in inserted and all(ids_after[i]['ordered_at'].date() == dt.date(2026, 3, 4) for i in inserted if i != 5), 'the merge changed the orders 1 to 10 that were there, and inserted order 5 and the orders of day 4', 'delta')
agree(r, r'^merge: (\d+) rows in \| updated (\d+) \| inserted (\d+) \| the table has (\d+) rows$', (len(src), len(updated), len(inserted), dl.rows_in_files(live_v)), 'the rows of the merge', 'delta')
agree(r, r'^merge: one call made (\d+) version \| (\w+)$', (v - before_merge, dl.operation(v)), 'the versions of the merge', 'delta')
for key, value in (('rows_in', len(src)), ('updated', len(updated)), ('inserted', len(inserted)), ('rows', dl.rows_in_files(live_v)), ('versions', v - before_merge), ('operation', dl.operation(v))):
    put(G, 'merge.' + key, value)
expect(('back in the table' if 5 in ids_after else 'still gone') == printed(r, r'^merge: order 5 is (.*)$', str), 'order 5 after the merge', 'delta')
put(G, 'merge.order5_back', 5 in ids_after)

# 5. The restore
dl = r.delta('restore: version')
v = dl.last
live_v, _ = dl.live(v)
expect(set(live_v) == set(dl.live(before_merge)[0]), 'the restore makes the files of version %d the live files again' % before_merge, 'delta')
ids_r = delta_rows_by_id(dl, live_v)
agree(r, r'^restore: version (\d+) \| the table has (\d+) rows, order 5 is (\w+) \| the log has (\d+) versions$', (v, len(ids_r), 'back' if 5 in ids_r else 'gone', len(dl.commits)), 'the restore', 'delta')
agree(r, r'^restore: (\w+)$', dl.operation(v), 'the operation of the restore', 'delta')
for key, value in (('version', v), ('rows', len(ids_r)), ('versions', len(dl.commits)), ('operation', dl.operation(v)), ('order5', 'back' if 5 in ids_r else 'gone')):
    put(G, 'restore.' + key, value)

# 6. What a reader sees between two versions
dl = r.delta('incremental:')
files = [a['add'] for v in sorted(dl.commits) if 0 < v <= 2 for a in dl.commits[v] if 'add' in a and a['add']['dataChange']]
inc_rows = footer_total(dl, files)
agree(r, r'^incremental: the commits after version 0 up to version 2 added (\d+) files with (\d+) rows$', (len(files), inc_rows), 'the files that the commits added', 'delta')
put(G, 'incremental.files', len(files))
put(G, 'incremental.rows', inc_rows)

# 7. The delete of a whole day
dl = r.delta('drop day: ')
check_delta(dl, 'rows, at the end')
v = dl.last
live_v, _ = dl.live(v)
adds, removes, info = commit_parts(dl, v)
removed_rows = footer_total(dl, removes)
mine = (dl.rows_in_files(live_v), v, dl.operation(v), len(removes), len(adds), footer_total(dl, adds), removed_rows - footer_total(dl, adds))
agree(r, r'^drop day: (\d+) rows now \| version (\d+) \| (\w+) \| removes (\d+) files, adds (\d+) files \| copied rows (\d+), deleted rows (\d+)$', mine, 'the delete of a day', 'delta')
expect((info['operationMetrics']['num_copied_rows'], info['operationMetrics']['num_deleted_rows']) == (mine[5], mine[6]), 'the metrics that the commit holds are the rows that the files give', 'delta')
for key, value in zip(('rows', 'version', None, 'removes', 'adds', None, 'deleted'), mine):
    if key:
        put(G, 'drop_day.' + key, value)
on_disk = (dl.folder / removes[0]['path']).exists()
expect(('still on disk' if on_disk else 'gone') == printed(r, r'^drop day: the data file is (.*)$', str), 'the file that the delete removed from the log', 'delta')
put(G, 'drop_day.file_still_on_disk', on_disk)
expect(removes[0]['partitionValues'] == {'ordered_day': '2026-03-03'} and not any(row['ordered_at'].date() == dt.date(2026, 3, 3) for row in delta_rows_by_id(dl, live_v).values()), 'the file that left the log is the one of day 3, and no row of day 3 is left', 'delta')
final_dl, final_root = dl, r.root
for key, v_ in (('delta.rows.log3', 3), ('delta.rows.log5', 5), ('delta.rows.log7', 7)):
    delta_dump(key, dl.commits[v_], r.root)

# 8. The change data feed
cdf = r.delta('feed: ', folder='delta/orders_cdf')
changes, change_files = [], []
for v in sorted(cdf.commits):
    acts = cdf.commits[v]
    cdcs = [a['cdc'] for a in acts if 'cdc' in a]
    if cdcs:                                    # a commit with change files: the feed is made of those files alone
        for c in cdcs:
            change_files.append(c['path'])
            changes += [(v, row['_change_type'], row['order_id'], row['status']) for row in L.read(cdf.folder / c['path']).to_pylist()]
    else:                                       # a commit without them: the rows that it added are inserts and the rows that it removed are deletes
        changes += [(v, 'insert', row['order_id'], row['status']) for a in acts if 'add' in a and a['add']['dataChange'] for row in L.read(cdf.folder / a['add']['path']).to_pylist()]
        changes += [(v, 'delete', row['order_id'], row['status']) for a in acts if 'remove' in a and a['remove']['dataChange'] for row in L.read(cdf.folder / a['remove']['path']).to_pylist()]
changes.sort()
agree(r, r'^feed: (\d+) changes in (\d+) versions$', (len(changes), len(cdf.commits)), 'the changes of the feed', 'delta')
inserts = len([c for c in changes if c[0] == 0])
agree(r, r'^feed: the first (\d+) changes are the inserts of version 0$', inserts, 'the inserts of the feed', 'delta')
on_disk_cdc = len(list((cdf.folder / '_change_data').rglob('*.parquet')))
agree(r, r'^feed: (\d+) files are in the change folder$', on_disk_cdc, 'the change files', 'delta')
expect(on_disk_cdc == len(change_files) and all(p.startswith('_change_data/') for p in change_files), 'the change files on disk are the files that the log names, in a folder of their own', 'delta')
put(G, 'feed.changes', len(changes))
put(G, 'feed.versions', len(cdf.commits))
put(G, 'feed.inserts', inserts)
put(G, 'feed.change_files', len(change_files))
shown_rows = [[v, kind, oid, status] for v, kind, oid, status in changes if v > 0 and oid in (1, 2, 3, 10)]
MINE['tables']['delta_rows.changes'] = shown_rows
expect([[a, b, c, d] for a, b, c, d in all_printed(r, r'^change: version (\d+) \| (\w+) \| order (\d+) \| (\w+)$')] == [[str(a), b, str(c), d] for a, b, c, d in shown_rows], 'the changes that the program printed are the changes of the feed', 'delta')
MINE['text']['delta.rows.cdf_tree'] = '\n'.join('_delta_log/%020d.json' % v for v in sorted(cdf.commits))       # the recording lists the log files of this table
r.close()

# ----------------------------------------------------------------------------------------------------------------------
# 3f. Iceberg: changing the table itself
# ----------------------------------------------------------------------------------------------------------------------
stage('3f. Iceberg evolve')


def rel_for(run):
    table_folder = run.root + '/lake/iceberg/warehouse/sales/orders/'
    return lambda uri: uri.replace('file://', '').replace(table_folder, '')


def schema_columns(schema):
    return ', '.join('%d %s' % (f['id'], f['name']) for f in schema['fields'])


def column_values(path, name):
    """The values of one column of one Parquet file, or None when the file has no such column (a reader then fills in null)."""
    t = L.read(path)
    return t.column(name).to_pylist() if name in t.column_names else None


def by_id(ice, live_files, field_id):
    """The values that the files give to the column of one field id: a file knows its columns by id, so a renamed column is found under the name that the file gave it. None for a file without it."""
    out = []
    for p in live_files:
        f = ice.where(p)
        name = L.field_ids(f).get(field_id)
        out.append(None if name is None else column_values(f, name))
    return out


def filled_in(values):
    return sum(len([v for v in vs if v is not None]) for vs in values if vs is not None)


r = run_program('iceberg_evolve.py')
G = 'ice_evolve'
rel = rel_for(r)
ice0 = r.ice('start:')
live0 = ice0.live(ice0.current())
files0 = sorted((rel(p), sid, df['record_count']) for p, (df, sid) in live0.items())
snaps0 = [s['id'] for s in ice0.snapshots()]
agree(r, r'^start: schema (\d+) \| columns (.*)$', (ice0.meta['current-schema-id'], schema_columns(ice0.schema())), 'the schema at the start', 'iceberg')
put(G, 'start_schema', ice0.meta['current-schema-id'])
column_steps = [['start', schema_columns(ice0.schema())]]


def still_the_same(ice):
    """A change of the schema writes no data: the snapshots are the same, and so are the files that the current snapshot lists."""
    live = ice.live(ice.current())
    return [s['id'] for s in ice.snapshots()] == snaps0 and sorted((rel(p), sid, df['record_count']) for p, (df, sid) in live.items()) == files0


# 1. A new column
ice1 = r.ice('add column: schema')
live1 = ice1.live(ice1.current())
agree(r, r'^add column: schema (\d+) \| columns (.*)$', (ice1.meta['current-schema-id'], schema_columns(ice1.schema())), 'the schema after the new column', 'iceberg')
column_steps.append(['add column', schema_columns(ice1.schema())])
rows1 = sum(L.rows_in_footer(ice1.where(p)) for p in live1)
filled = filled_in(by_id(ice1, live1, 7))
agree(r, r'^add column: (\d+) rows read, channel is null in (\d+) of them, and the data files are the same (\d+) files$', (rows1, rows1 - filled, len(live1)), 'the rows after the new column', 'iceberg')
expect(still_the_same(ice1), 'the new column wrote no snapshot and no file', 'iceberg')
for key, value in (('schema', ice1.meta['current-schema-id']), ('rows', rows1), ('nulls', rows1 - filled), ('files', len(live1))):
    put(G, 'add.' + key, value)

# 2. A rename
ice2 = r.ice('rename: columns')
live2 = ice2.live(ice2.current())
agree(r, r'^rename: columns (.*)$', schema_columns(ice2.schema()), 'the schema after the rename', 'iceberg')
column_steps.append(['rename', schema_columns(ice2.schema())])
total = sum(sum(vs) for vs in by_id(ice2, live2, 6))
agree(r, r'^rename: the sum of amount_cents over the old files is (\d+), and the data files are the same files$', total, 'the sum over the old files', 'iceberg')
expect(still_the_same(ice2), 'the rename wrote no snapshot and no file', 'iceberg')
day1 = [p for p, (df, _) in live2.items() if str(df['partition']['ordered_day']) == '2026-03-01'][0]
old_name, new_name = L.field_ids(ice2.where(day1))[6], [f['name'] for f in ice2.schema()['fields'] if f['id'] == 6][0]
expect('amount_cents' not in L.read(ice2.where(day1)).column_names, 'the file of day 1 has no column that is called amount_cents', 'iceberg')
agree(r, r'^rename: the file of day 1 still calls field id 6 (\w+), and the table schema calls it (\w+)$', (old_name, new_name), 'the names of field id 6', 'iceberg')
put(G, 'rename.sum', total)
put(G, 'rename.same_files', still_the_same(ice2))
put(G, 'rename.old_file_name', old_name)
put(G, 'rename.schema_name', new_name)

# 3. Day 4 with the new names
ice3 = r.ice('append: 200 rows')
live3 = ice3.live(ice3.current())
rows3 = sum(L.rows_in_footer(ice3.where(p)) for p in live3)
filled3 = filled_in(by_id(ice3, live3, 7))
agree(r, r'^append: (\d+) rows \| channel is null in (\d+) and filled in (\d+)$', (rows3, rows3 - filled3, filled3), 'the rows after the append', 'iceberg')
day4 = [p for p, (df, _) in live3.items() if str(df['partition']['ordered_day']) == '2026-03-04'][0]
agree(r, r'^append: the file of day 4 calls field id 6 (\w+)$', L.field_ids(ice3.where(day4))[6], 'the name in the file of day 4', 'iceberg')
for key, value in (('rows', rows3), ('nulls', rows3 - filled3), ('filled', filled3), ('new_file_name', L.field_ids(ice3.where(day4))[6])):
    put(G, 'append.' + key, value)

# 4. A column that is dropped and added again
ice4 = r.ice('drop and add: columns')
live4 = ice4.live(ice4.current())
agree(r, r'^drop and add: columns (.*)$', schema_columns(ice4.schema()), 'the schema after the drop and the add', 'iceberg')
column_steps.append(['drop and add', schema_columns(ice4.schema())])
rows4 = sum(L.rows_in_footer(ice4.where(p)) for p in live4)
filled4 = filled_in(by_id(ice4, live4, 8))
agree(r, r'^drop and add: channel is filled in (\d+) of (\d+) rows, so the old values are not back$', (filled4, rows4), 'the values of the new column', 'iceberg')
expect(7 not in [f['id'] for f in ice4.schema()['fields']] and ice4.meta['last-column-id'] == 8 and [f['id'] for f in ice4.schema()['fields'] if f['name'] == 'channel'] == [8], 'the column that came back has a new id, and id 7 is not used again', 'iceberg')
expect(filled_in(by_id(ice4, live4, 7)) == 50, 'the values of the old column are in a file, under an id that no schema uses any more', 'iceberg')
put(G, 'drop_add.filled', filled4)
put(G, 'drop_add.rows', rows4)
MINE['tables']['ice_evolve.columns'] = column_steps

# 5. The partitioning
ice5 = r.ice('spec: 0')
names5 = {f['id']: f['name'] for f in ice5.schema()['fields']}
spec_rows = [[sp['spec-id'], ', '.join('%s(%s)' % (f['transform'], names5[f['source-id']]) for f in sp['fields'])] for sp in sorted(ice5.meta['partition-specs'], key=lambda s: s['spec-id'])]
expect([(str(a), b) for a, b in spec_rows] == all_printed(r, r'^spec: (\d+) \| (.*)$'), 'the partition specs of the metadata are the specs that the program printed', 'iceberg')
MINE['tables']['ice_evolve.specs'] = spec_rows
ice6 = r.ice('layout: spec 0')
check_iceberg(ice6, 'evolve, after the new layout')
live6 = ice6.live(ice6.current())
layout, shown_layout = [], []
for sid in (0, 1):
    mine_files = sorted(((rel(p), df) for p, (df, s) in live6.items() if s == sid), key=lambda x: x[0])
    keys = {tuple(sorted(df['partition'])) for _, df in mine_files}
    expect(keys == ({('ordered_day',)} if sid == 0 else {('ordered_day', 'store_bucket')}), 'the files of spec %d have the partition values of that spec' % sid, 'iceberg')
    if sid == 1:
        for p, df in mine_files:
            stores = L.read(ice6.where(df['file_path'])).column('store_id').to_pylist()
            expect({L.bucket(s, 4) for s in stores} == {df['partition']['store_bucket']}, 'every store id in %s is in the bucket that the file is named for' % pathlib.Path(p).name, 'iceberg')
    n_rows = sum(df['record_count'] for _, df in mine_files)
    shown_layout.append((sid, len(mine_files), n_rows, mine_files[0][0]))
    layout.append({'spec': sid, 'files': len(mine_files), 'rows': n_rows, 'example': r.lab.text(mine_files[0][0])})
expect([tuple(str(x) for x in t) for t in shown_layout] == all_printed(r, r'^layout: spec (\d+) \| (\d+) files \| (\d+) rows \| for example (.*)$'), 'the layout by spec that the program printed is the layout of the manifests', 'iceberg')
put(G, 'layout', layout)

# 6. One query over both layouts
ice7 = r.ice('plan: store_id = 3')
live7 = ice7.live(ice7.current())
spec_fields = {sp['spec-id']: sp['fields'] for sp in ice7.meta['partition-specs']}
ids7 = {f['name']: f['id'] for f in ice7.schema()['fields']}


def plan_iceberg_evolve(column, value):
    """The files that a query for one value must open: the bounds of the file can hold it, and the bucket of the file is the bucket of the value."""
    out = []
    for p, (df, sid) in live7.items():
        lo, hi = L.bounds(df).get(ids7[column]), L.bounds(df, 'upper_bounds').get(ids7[column])
        ok = lo is None or L.number(lo) <= value <= L.number(hi)
        for f in spec_fields[sid]:
            m = re.fullmatch(r'bucket\[(\d+)\]', f['transform'])
            if m and f['source-id'] == ids7[column]:
                ok = ok and df['partition'][f['name']] == L.bucket(value, int(m.group(1)))
        if not ok:
            held = [row for row in L.read(ice7.where(p)).column(column).to_pylist() if row == value]
            expect(not held, 'the file %s is skipped for %s = %d and holds no such row' % (pathlib.Path(p).name, column, value), 'iceberg')
        else:
            out.append(sid)
    return out


plan_rows = []
for column, value in (('store_id', 3), ('customer_id', 7)):
    read = plan_iceberg_evolve(column, value)
    totals = [len([1 for _, s in live7.values() if s == sid]) for sid in (0, 1)]
    plan_rows.append(['%s = %d' % (column, value), len(read), len(live7), read.count(0), totals[0], read.count(1), totals[1]])
expect([tuple(str(x) for x in row) for row in [[a, b, c, d, e, f, g] for a, b, c, d, e, f, g in [(p[0], p[1], p[2], p[3], p[4], p[5], p[6]) for p in plan_rows]]] ==
       [(a, b, c, d, e, f, g) for a, b, c, d, e, f, g in all_printed(r, r'^plan: (.+?) \| (\d+) of (\d+) files \| spec 0: (\d+) of (\d+), spec 1: (\d+) of (\d+)$')], 'the plans that the program printed are the plans that bounds and buckets give', 'iceberg')
MINE['tables']['ice_evolve.plan'] = plan_rows
r.close()

# ----------------------------------------------------------------------------------------------------------------------
# 3g. Delta Lake: changing the table itself
# ----------------------------------------------------------------------------------------------------------------------
stage('3g. Delta evolve')


def delta_schema(dl, v):
    """The columns of the table at one version: the schema of the last metaData action up to that version."""
    schema = None
    for k in range(v + 1):
        for a in dl.commits[k]:
            if 'metaData' in a:
                schema = a['metaData']
    return schema


def delta_columns(dl, v):
    return [f['name'] for f in json.loads(delta_schema(dl, v)['schemaString'])['fields']]


def protocol_at(dl, v):
    p = None
    for k in range(v + 1):
        for a in dl.commits[k]:
            if 'protocol' in a:
                p = a['protocol']
    return p['minReaderVersion'], p['minWriterVersion']


def sha(path):
    return hashlib.sha256(pathlib.Path(path).read_bytes()).hexdigest()


r = run_program('delta_evolve.py')
G = 'delta_evolve'
dl0 = r.delta('start:')
live0, _ = dl0.live(dl0.last)
agree(r, r'^start: version (\d+) \| (\d+) rows \| columns (.*) \| protocol reader (\d+), writer (\d+)$', (dl0.last, dl0.rows_in_files(live0), ', '.join(delta_columns(dl0, dl0.last)), *protocol_at(dl0, dl0.last)), 'the table at the start', 'delta')
for key, value in (('version', dl0.last), ('rows', dl0.rows_in_files(live0)), ('reader', protocol_at(dl0, dl0.last)[0]), ('writer', protocol_at(dl0, dl0.last)[1])):
    put(G, 'start.' + key, value)
files0, hashes0 = set(dl0.data_files()), {p: sha(dl0.folder / p) for p in dl0.data_files()}
column_steps = [['start', ', '.join(delta_columns(dl0, dl0.last))]]

# 1. Writes that do not fit
dl1 = r.delta('enforce: the table is still')
live1, _ = dl1.live(dl1.last)
expect(dl1.last == dl0.last and set(dl1.data_files()) == files0, 'the two refused writes left no commit and no file', 'delta')
agree(r, r'^enforce: the table is still at version (\d+) with (\d+) rows$', (dl1.last, dl1.rows_in_files(live1)), 'the table after the refused writes', 'delta')
put(G, 'enforce_after.version', dl1.last)
put(G, 'enforce_after.rows', dl1.rows_in_files(live1))
put(G, 'extra_column', printed(r, r'^enforce: an extra column \| (.*)$', str), 'lines')
put(G, 'bad_text', printed(r, r'^enforce: total_cents as text that is no number \| (.*)$', str), 'lines')

# 2. The schema changes in the commit that adds the data
dl2 = r.delta('merge schema: version')
check_delta(dl2, 'evolve, after the schema merge')
live2, _ = dl2.live(dl2.last)
agree(r, r'^merge schema: version (\d+) \| actions (.*)$', (dl2.last, dl2.kinds(dl2.last)), 'the commit that changed the schema', 'delta')
agree(r, r'^merge schema: columns (.*)$', ', '.join(delta_columns(dl2, dl2.last)), 'the columns after the schema merge', 'delta')
column_steps.append(['merge schema', ', '.join(delta_columns(dl2, dl2.last))])
rows2 = dl2.rows_in_files(live2)
filled = filled_in([column_values(dl2.folder / p, 'channel') for p in live2])
agree(r, r'^merge schema: (\d+) rows \| channel is null in (\d+) and filled in (\d+)$', (rows2, rows2 - filled, filled), 'the rows after the schema merge', 'delta')
old = [a['add']['path'] for v in range(dl0.last + 1) for a in dl2.commits[v] if 'add' in a]
untouched = all(p in live2 and sha(dl2.folder / p) == hashes0[p] for p in old)
agree(r, r'^merge schema: the (\d+) files of versions 0 to 2 are (all still live and untouched|not all live)$', (len(old), 'all still live and untouched' if untouched else 'not all live'), 'the old files', 'delta')
for key, value in (('version', dl2.last), ('actions', dl2.kinds(dl2.last)), ('rows', rows2), ('nulls', rows2 - filled), ('filled', filled), ('old_files_live', untouched)):
    put(G, 'merge_schema.' + key, value)
MINE['tables']['delta_evolve.columns'] = column_steps
delta_dump('delta.evolve.log3', dl2.commits[3], r.root)

# 3. A constraint
dl3 = r.delta('constraint: version')
v = dl3.last
expect(any('metaData' in a and a['metaData'].get('configuration', {}).get('delta.constraints.positive_total') == 'total_cents > 0' for a in dl3.commits[v]), 'the commit of the constraint writes the rule into the metadata of the table', 'delta')
agree(r, r'^constraint: version (\d+) \| protocol reader (\d+), writer (\d+) before and reader (\d+), writer (\d+) after$', (v, *protocol_at(dl3, v - 1), *protocol_at(dl3, v)), 'the commit of the constraint', 'delta')
put(G, 'constraint.version', v)
put(G, 'constraint.writer_before', protocol_at(dl3, v - 1)[1])
put(G, 'constraint.writer_after', protocol_at(dl3, v)[1])
dl4 = r.delta('constraint: the table is still')
live4, _ = dl4.live(dl4.last)
ids4 = delta_rows_by_id(dl4, live4)
expect(dl4.last == dl3.last and set(dl4.data_files()) == set(dl3.data_files()), 'the refused batch left no commit and no file', 'delta')
expect(all(row['total_cents'] > 0 for row in ids4.values()) and not set(shop.orders(5, count=3).column('order_id').to_pylist()) & set(ids4), 'no row with a total of 0 is in the table, and no row of the refused batch is', 'delta')
agree(r, r'^constraint: the table is still at version (\d+) with (\d+) rows$', (dl4.last, len(ids4)), 'the table after the refused batch', 'delta')
put(G, 'constraint.after_version', dl4.last)
put(G, 'constraint.after_rows', len(ids4))
put(G, 'constraint.violation', printed(r, r'^constraint: a batch with one total of 0 \| (.*)$', str), 'lines')

# 4. A new partitioning
dl5 = r.delta('repartition: version')
check_delta(dl5, 'evolve, after the repartition')
v = dl5.last
live_before, _ = dl5.live(v - 1)
live_after, _ = dl5.live(v)
parts = delta_schema(dl5, v)['partitionColumns']
agree(r, r'^repartition: version (\d+) \| partitioned by (.*) \| (.*)$', (v, ', '.join(parts), dl5.kinds(v)), 'the commit of the repartition', 'delta')
agree(r, r'^repartition: (\d+) files before and (\d+) files after \| the table has (\d+) rows$', (len(live_before), len(live_after), dl5.rows_in_files(live_after)), 'the files of the repartition', 'delta')
agree(r, r'^repartition: version (\d+) still reads (\d+) rows, because its files were not deleted \| (\d+) data files are on disk$', (v - 1, dl5.rows_in_files(live_before), len(dl5.data_files())), 'the old version after the repartition', 'delta')
expect(all(pathlib.Path(p).parent.name == 'store_id=%s' % a['partitionValues']['store_id'] for p, a in live_after.items()), 'every file of the new layout is in the folder of its store', 'delta')


def full_rows(dl, live_files):
    """Every row of some files with all the columns of the table as text: a partition column is not in its file (the log holds its value), and a file from before the new column has no channel (null)."""
    out = {}
    for p, a in live_files.items():
        for row in L.read(dl.folder / p).to_pylist():
            merged = dict(row, **a['partitionValues'])
            out[row['order_id']] = tuple(str(merged.get(c)) for c in ('order_id', 'customer_id', 'store_id', 'ordered_at', 'status', 'total_cents', 'ordered_day', 'channel'))
    return out


expect(len(full_rows(dl5, live_after)) == 200 and full_rows(dl5, live_after) == full_rows(dl5, live_before), 'the rows of the new files are the rows of the old files, each with its store and its day', 'delta')
for key, value in (('version', v), ('partition', ', '.join(parts)), ('actions', dl5.kinds(v)), ('files_before', len(live_before)), ('files_after', len(live_after)), ('rows', dl5.rows_in_files(live_after)),
                   ('old_version', v - 1), ('old_rows', dl5.rows_in_files(live_before)), ('on_disk', len(dl5.data_files()))):
    put(G, 'repartition.' + key, value)
r.close()

# ----------------------------------------------------------------------------------------------------------------------
# 3h. Iceberg: table health
# ----------------------------------------------------------------------------------------------------------------------
stage('3h. Iceberg health')


def ice_disk_counts(ice):
    return {k: len(v) for k, v in ice.disk().items()}


def ice_disk_text(ice):
    d = ice.disk()
    return ', '.join('%d %s' % (len(d[k]), k) for k in ('data files', 'manifests', 'manifest lists', 'metadata files'))


def opens_day(live, day=2):
    """The data files that a query for the orders of one day must open: those whose bounds of ordered_at overlap the day."""
    return len([1 for df, _ in live.values() if L.number(L.bounds(df, 'upper_bounds')[4]) >= UTC_DAY(day) and L.number(L.bounds(df)[4]) < UTC_DAY(day + 1)])


def plain_read(files, customer):
    """What a read of some Parquet files finds for one customer, with no table, no snapshot and no log: (rows, files that hold them)."""
    hits = [len([c for c in L.read(p).column('customer_id').to_pylist() if c == customer]) for p in files]
    return sum(hits), len([h for h in hits if h])


r = run_program('iceberg_health.py')
G = 'ice_health'

# 1. The stream
ice = r.ice('stream: 60 appends')
check_iceberg(ice, 'health, after the stream')
cur = ice.current()
live = ice.live(cur)
first_snapshot = ice.snapshots()[0]
agree(r, r'^stream: 60 appends \| (\d+) data files \| (\d+) snapshots \| (\d+) rows$', (len(live), len(ice.snapshots()), ice.rows(cur)), 'the stream', 'iceberg')
per_file = {df['record_count'] for df, _ in live.values()}
expect(per_file == {5} and all(L.rows_in_footer(ice.where(p)) == 5 for p in live), 'every data file holds 5 rows', 'iceberg')
data_bytes = sum(df['file_size_in_bytes'] for df, _ in live.values())
agree(r, r'^stream: a data file holds (\d+) rows \| together the files hold (\d+) bytes$', (5, data_bytes), 'the size of the files', 'iceberg')
agree(r, r'^stream: the current snapshot lists (\d+) manifests$', len(ice.manifests(cur)), 'the manifests of the current snapshot', 'iceberg')
agree(r, r'^stream: a query for the orders of one day opens (\d+) of (\d+) files$', (opens_day(live), len(live)), 'the files that a query opens', 'iceberg')
agree(r, r'^stream: on disk (.*)$', ice_disk_text(ice), 'the files on disk', 'iceberg')
put(G, 'stream.files', len(live))
put(G, 'stream.snapshots', len(ice.snapshots()))
put(G, 'stream.rows', ice.rows(cur))
put(G, 'stream.rows_per_file', 5)
put(G, 'stream.bytes', data_bytes)
put(G, 'stream.manifests', len(ice.manifests(cur)))
put(G, 'stream.opens', opens_day(live))
put(G, 'stream.of', len(live))
put(G, 'stream.disk', ice_disk_counts(ice))

# 2. The rewrite
ice = r.ice('rewrite: the table has')
cur = ice.current()
live = ice.live(cur)
agree(r, r'^rewrite: the table has (\d+) data files now, with (.*) rows$', (len(live), ' and '.join(str(df['record_count']) for _, (df, _s) in sorted(live.items()))), 'the files after the rewrite', 'iceberg')
snaps = ice.snapshots()
last_two = [operation_of(ice, s) for s in snaps[-2:]]
agree(r, r'^rewrite: the snapshots are (\d+) now, the last two are (.*)$', (len(snaps), ' and '.join(last_two)), 'the snapshots after the rewrite', 'iceberg')
agree(r, r'^rewrite: a query for one day opens (\d+) of (\d+) files$', (opens_day(live), len(live)), 'the files that a query opens after the rewrite', 'iceberg')
agree(r, r'^rewrite: on disk (.*)$', ice_disk_text(ice), 'the files on disk after the rewrite', 'iceberg')
d = ice.disk()
agree(r, r'^rewrite: no file was deleted, the (\d+) small files are still listed by the old snapshots \| (\d+) files are listed by no snapshot$', (len(d['data files']) - len(live), len(ice.unlisted())), 'the files that the old snapshots list', 'iceberg')
before_rewrite = snaps[59]
expect(before_rewrite['seq'] == 60 and snaps[60]['parent'] == before_rewrite['id'], 'the delete of the rewrite starts from the 60th snapshot', 'iceberg')
agree(r, r'^rewrite: time travel to the snapshot before the rewrite still reads (\d+) rows$', ice.rows(before_rewrite), 'the rows of the snapshot before the rewrite', 'iceberg')
small_ids = ice_rows_by_id(ice, before_rewrite)
new_ids = ice_rows_by_id(ice, cur)
expect(small_ids == new_ids and len(new_ids) == 300, 'the 3 files of the rewrite hold the rows of the 60 small files, unchanged', 'iceberg')
put(G, 'rewrite.files', len(live))
put(G, 'rewrite.snapshots', len(snaps))
put(G, 'rewrite.last_two', last_two)
put(G, 'rewrite.opens', opens_day(live))
put(G, 'rewrite.disk', ice_disk_counts(ice))
put(G, 'rewrite.unlisted', len(ice.unlisted()))
put(G, 'rewrite.time_travel', ice.rows(before_rewrite))

# 3. Expire
ice = r.ice('expire: 1 snapshot is left')
live = ice.live(ice.current())
agree(r, r'^expire: (\d+) snapshot is left$', len(ice.snapshots()), 'the snapshots after the expire', 'iceberg')
expect(first_snapshot['id'] not in [s['id'] for s in ice.snapshots()], 'the first snapshot is not in the metadata any more', 'iceberg')
message = printed(r, r'^expire: time travel to the first snapshot fails \| (.*)$', str)
expect(str(first_snapshot['id']) in message, 'the error names the first snapshot', 'iceberg')
put(G, 'expire.error', r.lab.text(message), 'lines')
agree(r, r'^expire: on disk (.*)$', ice_disk_text(ice), 'the files on disk after the expire', 'iceberg')
lost = ice.unlisted()
agree(r, r'^expire: (\d+) files on disk are listed by no snapshot now \| (\d+) of them are data files$', (len(lost), len([p for p in lost if p.suffix == '.parquet'])), 'the files that no snapshot lists', 'iceberg')
agree(r, r'^expire: a query for one day opens (\d+) of (\d+) files$', (opens_day(live), len(live)), 'the files that a query opens after the expire', 'iceberg')
expect(len(lost) == len(ice.disk()['data files']) - 3 + len(ice.disk()['manifests']) - 1 + len(ice.disk()['manifest lists']) - 1, 'the files that no snapshot lists are all the files except the 3 data files, the manifest and the manifest list of the current snapshot', 'iceberg')
put(G, 'expire.left', len(ice.snapshots()))
put(G, 'expire.disk', ice_disk_counts(ice))
put(G, 'expire.unlisted', len(lost))
put(G, 'expire.unlisted_data', len([p for p in lost if p.suffix == '.parquet']))
put(G, 'expire.opens', opens_day(live))
put(G, 'expire.of', len(live))

# 4. Delete the orphans
ice = r.ice('cleanup: on disk')
cur = ice.current()
live = ice.live(cur)
agree(r, r'^cleanup: on disk (.*)$', ice_disk_text(ice), 'the files on disk after the cleanup', 'iceberg')
agree(r, r'^cleanup: the table still reads (\d+) rows \| (\d+) orphans left$', (ice.rows(cur), len(ice.unlisted())), 'the rows after the cleanup', 'iceberg')
agree(r, r'^cleanup: a query for one day opens (\d+) of (\d+) files$', (opens_day(live), len(live)), 'the files that a query opens after the cleanup', 'iceberg')
put(G, 'cleanup.disk', ice_disk_counts(ice))
put(G, 'cleanup.rows', ice.rows(cur))
put(G, 'cleanup.orphans', len(ice.unlisted()))
put(G, 'cleanup.opens', opens_day(live))
put(G, 'cleanup.of', len(live))
rows_before_erase = ice_rows_by_id(ice, cur)

# 5. The erasure of one customer
ice = r.ice('erase: customer 7 had')
cur = ice.current()
ad = added_deleted(ice, cur)
had = len([1 for row in rows_before_erase.values() if row['customer_id'] == 7])
mine = (had, operation_of(ice, cur), len(ad['deleted']), len(ad['added']), sum(f['record_count'] for f in ad['deleted']), sum(f['record_count'] for f in ad['added']))
agree(r, r'^erase: customer 7 had (\d+) orders \| the delete made one (\w+) snapshot \| data files deleted (\d+), added (\d+) \| records deleted (\d+), added (\d+)$', mine, 'the delete of customer 7', 'iceberg')
for key, value in zip(('had', 'operation', 'files_deleted', 'files_added', 'records_deleted', 'records_added'), mine):
    put(G, 'erase.' + key, value)
after = ice_rows_by_id(ice, cur)
agree(r, r'^erase: the table reads (\d+) rows, (\d+) of customer 7$', (len(after), len([1 for row in after.values() if row['customer_id'] == 7])), 'the rows after the erasure', 'iceberg')
expect(after == {i: row for i, row in rows_before_erase.items() if row['customer_id'] != 7}, 'the table holds every row of before, except the rows of customer 7', 'iceberg')
put(G, 'erase.rows_after', len(after))
put(G, 'erase.rows_customer', len([1 for row in after.values() if row['customer_id'] == 7]))
before_delete = ice.snapshots()[-2]
expect(cur['parent'] == before_delete['id'], 'the delete started from the snapshot before it', 'iceberg')
travelled = len([1 for row in ice_rows_by_id(ice, before_delete).values() if row['customer_id'] == 7])
agree(r, r'^erase: time travel to the snapshot before the delete reads (\d+) orders of customer 7$', travelled, 'the orders of customer 7 in the snapshot before the delete', 'iceberg')
put(G, 'erase.time_travel', travelled)
found = plain_read(sorted((ice.dir / 'data').rglob('*.parquet')), 7)
agree(r, r'^erase: a plain read of the Parquet files finds (\d+) orders of customer 7 in (\d+) files$', found, 'a plain read of the data folder', 'iceberg')
put(G, 'erase.disk_rows', found[0])
put(G, 'erase.disk_files', found[1])
ice = r.ice('erase: after expire and cleanup')
cur = ice.current()
found = plain_read(sorted((ice.dir / 'data').rglob('*.parquet')), 7)
agree(r, r'^erase: after expire and cleanup a plain read of the files finds (\d+) orders of customer 7 \| the table reads (\d+) rows$', (found[0], ice.rows(cur)), 'a plain read after the cleanup', 'iceberg')
put(G, 'erase.after_cleanup_rows', found[0])
put(G, 'erase.after_cleanup_table', ice.rows(cur))
expect(before_delete['id'] not in [s['id'] for s in ice.snapshots()] and not ice.unlisted(), 'the snapshot before the delete is gone, and no file is left that no snapshot lists', 'iceberg')
put(G, 'erase.after_error', printed(r, r'^erase: time travel to the snapshot before the delete fails \| (\w+)$', str), 'lines')
ice = r.ice('erase: on disk')
check_iceberg(ice, 'health, at the end')
agree(r, r'^erase: on disk (.*)$', ice_disk_text(ice), 'the files on disk at the end', 'iceberg')
put(G, 'erase.disk', ice_disk_counts(ice))
r.close()

# ----------------------------------------------------------------------------------------------------------------------
# 3i. Delta Lake: table health
# ----------------------------------------------------------------------------------------------------------------------
stage('3i. Delta health')


def delta_disk_text(dl):
    c = dl.disk_counts()
    return '%d data files, %d log files, %d checkpoint files' % (c['data files'], c['log files'], c['checkpoint files'])


def checkpoint_facts(dl, version):
    """What the checkpoint file of one version holds: the number of actions of each kind, as the program prints them, and the size of the file in KB."""
    cp = dl.checkpoint(version)
    kinds_ = {name: len([x for x in cp.column(name).to_pylist() if x is not None]) for name in ('add', 'remove', 'metaData', 'protocol') if name in cp.column_names}
    return kinds_, round((dl.log / ('%020d.checkpoint.parquet' % version)).stat().st_size / 1000)


def opens_partition(live, day=2):
    return len([1 for a in live.values() if a['partitionValues']['ordered_day'] == '2026-03-%02d' % day])


def plain_read_delta(dl, customer):
    return plain_read([dl.folder / p for p in dl.data_files()], customer)


def commit_line(dl, v):
    """One commit as the lesson shows it: the operation, its parameters and its metrics, in sorted order and without the timings that change from run to run."""
    info = dl.commits[v][0]['commitInfo']
    body = {'operation': info['operation'], 'operationParameters': dict(sorted(info.get('operationParameters', {}).items())),
            'operationMetrics': dict(sorted((k, x) for k, x in info.get('operationMetrics', {}).items() if not k.endswith('_ms') and k not in LEFT_OUT))}
    return '%020d.json: %s' % (v, json.dumps(body))


r = run_program('delta_health.py')
G = 'delta_health'

# 1. The stream
dl = r.delta('stream: 60 appends')
check_delta(dl, 'health, after the stream')
live, _ = dl.live(dl.last)
agree(r, r'^stream: 60 appends \| (\d+) data files \| (\d+) versions \| (\d+) rows$', (len(live), len(dl.commits), dl.rows_in_files(live)), 'the stream', 'delta')
expect({L.rows_in_footer(dl.folder / p) for p in live} == {5}, 'every data file holds 5 rows', 'delta')
data_bytes = sum((dl.folder / p).stat().st_size for p in dl.data_files())
agree(r, r'^stream: a data file holds (\d+) rows \| together the files hold (\d+) bytes$', (5, data_bytes), 'the size of the files', 'delta')
agree(r, r'^stream: a query for the orders of one day opens (\d+) of (\d+) files$', (opens_partition(live), len(live)), 'the files that a query opens', 'delta')
expect(opens_partition(live) == len([1 for a in live.values() if stamp(dl.stats(a)['maxValues']['ordered_at']) >= D2 and stamp(dl.stats(a)['minValues']['ordered_at']) < D3]), 'the partition and the statistics agree on the files of day 2', 'delta')
agree(r, r'^stream: on disk (.*)$', delta_disk_text(dl), 'the files on disk', 'delta')
put(G, 'stream.files', len(live))
put(G, 'stream.versions', len(dl.commits))
put(G, 'stream.rows', dl.rows_in_files(live))
put(G, 'stream.rows_per_file', 5)
put(G, 'stream.bytes', data_bytes)
put(G, 'stream.opens', opens_partition(live))
put(G, 'stream.of', len(live))
put(G, 'stream.disk', dl.disk_counts())

# 2. A checkpoint
dl = r.delta('checkpoint: version')
cp_version = dl.checkpoints()[-1]
kinds_, kb = checkpoint_facts(dl, cp_version)
agree(r, r'^checkpoint: version (\d+) \| (.*) \| the file is about (\d+) KB$', (cp_version, ', '.join('%d %s' % (n, k) for k, n in kinds_.items()), kb), 'the checkpoint', 'delta')
last_cp = json.loads((dl.log / '_last_checkpoint').read_text())['version']
agree(r, r'^checkpoint: _last_checkpoint says (\d+)$', last_cp, 'the file _last_checkpoint', 'delta')
agree(r, r'^checkpoint: on disk (.*)$', delta_disk_text(dl), 'the files on disk after the checkpoint', 'delta')
expect({a['path'] for a in dl.checkpoint(cp_version).column('add').to_pylist() if a} == set(dl.live(cp_version, use_checkpoint=False)[0]), 'the add actions of the checkpoint are the live files of the replay of version %d' % cp_version, 'delta')
for key, value in (('version', cp_version), ('adds', kinds_['add']), ('removes', kinds_['remove']), ('metadata', kinds_['metaData']), ('protocol', kinds_['protocol']), ('kb', kb), ('last_checkpoint', last_cp), ('disk', dl.disk_counts())):
    put(G, 'checkpoint.' + key, value)

# 3. The compaction
dl = r.delta('compact: version')
v = dl.last
adds, removes, info = commit_parts(dl, v)
live, _ = dl.live(v)
agree(r, r'^compact: version (\d+) \| (\w+) \| (\d+) files removed, (\d+) added \| the table has (\d+) data files in the log and (\d+) rows$', (v, dl.operation(v), len(removes), len(adds), len(live), dl.rows_in_files(live)), 'the compaction', 'delta')
flags = sorted({a['dataChange'] for a in removes})
agree(r, r'^compact: dataChange is \[(\w+)\] in all (\d+) remove actions, so a streaming reader does not see the compaction as new data$', (', '.join(str(x) for x in flags), len(removes)), 'the remove actions of the compaction', 'delta')
expect(all(not a['dataChange'] for a in adds), 'the files that the compaction added have dataChange false too', 'delta')
expect(sorted(footer_total(dl, [a]) for a in adds) == [100, 100, 100] and {a['partitionValues']['ordered_day'] for a in adds} == {'2026-03-01', '2026-03-02', '2026-03-03'}, 'the compaction wrote one file of 100 rows for each day', 'delta')
agree(r, r'^compact: a query for one day opens (\d+) of (\d+) files$', (opens_partition(live), len(live)), 'the files that a query opens after the compaction', 'delta')
live_prev, _ = dl.live(v - 1)
agree(r, r'^compact: time travel to version (\d+) still reads (\d+) rows$', (v - 1, dl.rows_in_files(live_prev)), 'the old version after the compaction', 'delta')
for key, value in (('version', v), ('operation', dl.operation(v)), ('removed', len(removes)), ('added', len(adds)), ('live', len(live)), ('rows', dl.rows_in_files(live)), ('removes', len(removes)),
                   ('remove_data_change', ', '.join(str(x) for x in flags)), ('opens', opens_partition(live)), ('time_travel', dl.rows_in_files(live_prev)), ('time_travel_version', v - 1)):
    put(G, 'compact.' + key, value)
compact_version = v
dl = r.delta('compact: a second checkpoint')
check_delta(dl, 'health, after the second checkpoint')
cp_version = dl.checkpoints()[-1]
kinds_, kb = checkpoint_facts(dl, cp_version)
agree(r, r'^compact: a second checkpoint at version (\d+) \| (.*) \| the file is about (\d+) KB$', (cp_version, ', '.join('%d %s' % (n, k) for k, n in kinds_.items()), kb), 'the second checkpoint', 'delta')
expect({a['path'] for a in dl.checkpoint(cp_version).column('remove').to_pylist() if a} == dl.ever_removed(), 'the remove actions of the second checkpoint are the files that the log removed', 'delta')
agree(r, r'^compact: on disk (.*)$', delta_disk_text(dl), 'the files on disk after the compaction', 'delta')
for key, value in (('cp_version', cp_version), ('cp_adds', kinds_['add']), ('cp_removes', kinds_['remove']), ('cp_kb', kb), ('disk', dl.disk_counts())):
    put(G, 'compact.' + key, value)

# 4. Vacuum
dl_dry = r.delta('vacuum: a dry run lists')
dl_off = r.delta('vacuum: with the check switched off')
dl_vac = r.delta('vacuum: 60 files deleted')
start = dl_vac.commits[dl_vac.last - 1][0]['commitInfo']
retention = int(start['operationParameters']['defaultRetentionMillis']) // 3600000
now = max(dl_dry.commits[k][0]['commitInfo']['timestamp'] for k in dl_dry.commits)
removed_at = {a['remove']['path']: a['remove']['deletionTimestamp'] for acts in dl_dry.commits.values() for a in acts if 'remove' in a}
older = [p for p, at in removed_at.items() if now - at >= retention * 3600 * 1000]
agree(r, r'^vacuum: a dry run lists (\d+) files \| the retention time is (\d+) hours$', (len(older), retention), 'the dry run with the default retention', 'delta')
expect(dl_off.last == dl_dry.last and set(dl_off.data_files()) == set(dl_dry.data_files()), 'the refused vacuum with a retention of 0 hours changed nothing', 'delta')
message = printed(r, r'^vacuum: retention of 0 hours \| (.*)$', str)
expect(str(retention) in message, 'the error names the retention time of %d hours' % retention, 'delta')
put(G, 'vacuum.error', message, 'lines')
accounting = dl_off.accounting()          # (live, removed by a commit and on disk, listed by no commit): a vacuum deletes the second kind only (the Delta race shows it)
agree(r, r'^vacuum: with the check switched off, a dry run lists (\d+) files$', accounting[1], 'the dry run with a retention of 0', 'delta')
before_files, after_files = set(dl_off.data_files()), set(dl_vac.data_files())
live_vac, _ = dl_vac.live(dl_vac.last)
expect(before_files - after_files == dl_off.ever_removed() & before_files and after_files == set(live_vac), 'the vacuum deleted the files that the log had removed, and no file that it lists', 'delta')
ops = [dl_vac.operation(k) for k in (dl_vac.last - 1, dl_vac.last)]
agree(r, r'^vacuum: (\d+) files deleted \| the log got the commits (.*)$', (len(before_files - after_files), ' and '.join(ops)), 'the vacuum', 'delta')
expect(start['operationMetrics']['numFilesToDelete'] == len(dl_off.ever_removed()), 'the start of the vacuum counts the remove actions of the log', 'delta')
agree(r, r'^vacuum: on disk (.*)$', delta_disk_text(dl_vac), 'the files on disk after the vacuum', 'delta')
live, _ = dl_vac.live(dl_vac.last)
agree(r, r'^vacuum: the table reads (\d+) rows \| a query for one day opens (\d+) of (\d+) files$', (dl_vac.rows_in_files(live), opens_partition(live), len(live)), 'the table after the vacuum', 'delta')
missing = [p for p in dl_vac.live(compact_version - 1)[0] if not (dl_vac.folder / p).exists()]
expect(len(missing) == 60, 'version %d lists 60 files that are not on disk any more' % (compact_version - 1), 'delta')
agree(r, r'^vacuum: time travel to version (\d+) fails \| \w+$', compact_version - 1, 'the version that fails after the vacuum', 'delta')
for key, value in (('dry_run', len(older)), ('retention', retention), ('dry_run_off', accounting[1]), ('deleted', len(before_files - after_files)), ('commits', ops), ('disk', dl_vac.disk_counts()),
                   ('rows', dl_vac.rows_in_files(live)), ('opens', opens_partition(live)), ('time_travel_version', compact_version - 1)):
    put(G, 'vacuum.' + key, value)
put(G, 'vacuum.time_travel_error', printed(r, r'^vacuum: time travel to version \d+ fails \| (\w+)$', str), 'lines')

# 5. The erasure of one customer
dl_pre = r.delta('vacuum: time travel to version')
dl = r.delta('erase: customer 7 had')
v = dl.last
adds, removes, info = commit_parts(dl, v)
had = plain_read_delta(dl_pre, 7)[0]
added_rows, removed_rows = footer_total(dl, adds), footer_total(dl, removes)
mine = (had, dl.operation(v), len(removes), len(adds), removed_rows - added_rows, added_rows)
agree(r, r'^erase: customer 7 had (\d+) orders \| (\w+) \| files removed (\d+), added (\d+) \| rows deleted (\d+), copied (\d+)$', mine, 'the delete of customer 7', 'delta')
m = info['operationMetrics']
expect((m['num_removed_files'], m['num_added_files'], m['num_deleted_rows'], m['num_copied_rows']) == (mine[2], mine[3], mine[4], mine[5]), 'the metrics that the commit holds are the numbers that the files give', 'delta')
for key, value in zip(('had', 'operation', 'files_removed', 'files_added', 'rows_deleted', 'rows_copied'), mine):
    put(G, 'erase.' + key, value)
live, _ = dl.live(v)
before_rows, after_rows = delta_rows_by_id(dl, dl.live(v - 1)[0]), delta_rows_by_id(dl, live)
expect(after_rows == {i: row for i, row in before_rows.items() if row['customer_id'] != 7} and len(before_rows) - len(after_rows) == had, 'the table holds every row of before, except the rows of customer 7', 'delta')
agree(r, r'^erase: the table reads (\d+) rows$', len(after_rows), 'the rows after the erasure', 'delta')
agree(r, r'^erase: time travel to version (\d+) reads (\d+) rows$', (v - 1, len(before_rows)), 'the version before the erasure', 'delta')
found = plain_read_delta(dl, 7)
agree(r, r'^erase: a plain read of the Parquet files finds (\d+) orders of customer 7 in (\d+) files$', found, 'a plain read of the table folder', 'delta')
for key, value in (('rows_after', len(after_rows)), ('time_travel_version', v - 1), ('time_travel', len(before_rows)), ('disk_rows', found[0]), ('disk_files', found[1])):
    put(G, 'erase.' + key, value)
dl = r.delta('erase before vacuum')
agree(r, r'^erase before vacuum: on disk (.*)$', delta_disk_text(dl), 'the files on disk before the second vacuum', 'delta')
put(G, 'erase.before_vacuum_disk', dl.disk_counts())
dl = r.delta('erase: after vacuum')
live, _ = dl.live(dl.last)
found = plain_read_delta(dl, 7)
agree(r, r'^erase: after vacuum a plain read of the files finds (\d+) orders of customer 7 \| the table reads (\d+) rows$', (found[0], dl.rows_in_files(live)), 'a plain read after the second vacuum', 'delta')
put(G, 'erase.after_vacuum_rows', found[0])
put(G, 'erase.after_vacuum_table', dl.rows_in_files(live))
before_erase = dl.live(dl.last - 3)[0]
expect(len(before_erase) == 3 and not [p for p in before_erase if (dl.folder / p).exists()], 'the 3 files of the version before the erasure are gone from the disk', 'delta')
put(G, 'erase.after_error', printed(r, r'^erase: time travel to version \d+ fails \| (\w+)$', str), 'lines')
dl = r.delta('erase: on disk')
check_delta(dl, 'health, at the end')
agree(r, r'^erase: on disk (.*)$', delta_disk_text(dl), 'the files on disk at the end', 'delta')
put(G, 'erase.disk', dl.disk_counts())
expect(dl.commits[dl.last - 1][0]['commitInfo']['operationMetrics']['numFilesToDelete'] == len(dl.ever_removed()), 'the start of the second vacuum counts the remove actions of the log, files that are gone included', 'delta')
MINE['text']['delta.health.vacuum_log'] = '\n'.join(commit_line(dl, k) for k in sorted(dl.commits)[-3:])
r.close()

# ----------------------------------------------------------------------------------------------------------------------
# 3j. Iceberg: two writers
# ----------------------------------------------------------------------------------------------------------------------
stage('3j. Iceberg race')


def grab(run, pat):
    """The groups of the first printed line that matches, as they are (a group that did not take part is None)."""
    for line in run.lines:
        m = re.search(pat, line)
        if m:
            return m.groups()
    raise AssertionError('no printed line matches %r in %s' % (pat, run.name))


def has_line(run, text, msg, group):
    expect(text in run.lines, '%s: the program did not print %r' % (msg, text), group)


def say_kinds(paths):
    """A list of files as text, the way the program writes it: how many files of each kind."""
    names = [pathlib.Path(x) for x in paths]

    def kind_of(p):
        return 'data file' if p.suffix == '.parquet' else 'manifest list' if p.name.startswith('snap-') else 'manifest'
    found = [(k, len([x for x in names if kind_of(x) == k])) for k in ('data file', 'manifest', 'manifest list')]
    return ', '.join('%d %s%s' % (n, k, '' if n == 1 else 's') for k, n in found if n) or 'none'


r = run_program('iceberg_race.py')
G = 'ice_race'

# 1. Two appends
ice = r.ice('appends: both writers appended')
snaps, cur = ice.snapshots(), ice.current()
agree(r, r'^appends: both writers appended 50 orders \| the table has (\d+) rows and (\d+) snapshots$', (ice.rows(cur), len(snaps)), 'the table after the two appends', 'iceberg')
base, first_writer, second_writer = snaps[2], snaps[3], snaps[4]
expect(first_writer['parent'] == base['id'] and second_writer['parent'] == first_writer['id'], 'the snapshot of the second writer sits on the snapshot of the first writer, and not on the snapshot that it started from', 'iceberg')
retried = second_writer['seq'] - base['seq'] - 1                 # the commits of other writers that the second one had to get past
agree(r, r'^appends: the second writer was refused (\d+) time and retried (\d+) time \|', (retried, retried), 'the refusals of the second append', 'iceberg')
message = grab(r, r'^appends: the second writer was refused \d+ time and retried \d+ time \| (refused: .*?) \| then accepted$')[0]
expect(message.endswith('expected id %s, found %s' % (base['id'], first_writer['id'])), 'the catalog refused the second writer because the table moved from the snapshot that it started from to the first writer\'s snapshot', 'iceberg')
agree(r, r'^appends: the snapshots have the sequence numbers (.*), and the last two list (\d+) and (\d+) data files$', (', '.join(str(s['seq']) for s in snaps), len(ice.live(snaps[-2])), len(ice.live(snaps[-1]))), 'the snapshots after the two appends', 'iceberg')
agree(r, r'^appends: files that no snapshot lists \| (.*)$', say_kinds(ice.unlisted()), 'the files that no snapshot lists after the appends', 'iceberg')
put(G, 'appends.rows', ice.rows(cur))
put(G, 'appends.snapshots', len(snaps))
put(G, 'appends.refused', retried)
put(G, 'appends.retried', retried)
put(G, 'appends.message', r.lab.text(message), 'lines')
put(G, 'appends.last_two_files', '%d and %d' % (len(ice.live(snaps[-2])), len(ice.live(snaps[-1]))))
put(G, 'appends.unlisted', say_kinds(ice.unlisted()))

# 2. Two deletes
KEYS = {'different files': 'deletes_other', 'the same file': 'deletes_same'}
for label, mine_id, theirs_id, outcome in all_printed(r, r'^deletes in (.+?): orders (\d+) and (\d+) \| (.*)$'):
    key = KEYS[label]
    ice = r.ice('deletes in %s: orders' % label)
    snaps, cur = ice.snapshots(), ice.current()
    accepted = outcome.startswith('the second delete was accepted')
    new = 2 if accepted else 1
    base, first_delete = snaps[-1 - new], snaps[-new]
    expect(first_delete['parent'] == base['id'] and (not accepted or snaps[-1]['parent'] == first_delete['id']), 'deletes in %s: the second delete sits on the first one, or it left no snapshot' % label, 'iceberg')
    retried = snaps[-1]['seq'] - base['seq'] - (1 if accepted else 0)
    expect(outcome.startswith('the second delete %s after %d retry' % ('was accepted' if accepted else 'failed', retried)), 'deletes in %s: the retries that the program counts are the commits of the first writer: %d' % (label, retried), 'iceberg')
    now_ids = ice_rows_by_id(ice, cur)
    has_line(r, 'deletes in %s: order %s is %s and order %s is %s | the table has %d rows' % (label, mine_id, 'gone' if int(mine_id) not in now_ids else 'still there', theirs_id, 'gone' if int(theirs_id) not in now_ids else 'still there', len(now_ids)),
             'the orders after the deletes in %s' % label, 'iceberg')
    expect(int(mine_id) not in now_ids and (int(theirs_id) not in now_ids) == accepted, 'deletes in %s: the first delete took effect, and the second one only if it was accepted' % label, 'iceberg')
    answer = grab(r, r'^deletes in %s: the catalog answered the second writer \| (refused: .*?)( \| then accepted)?$' % label)
    expect(answer[0].endswith('expected id %s, found %s' % (base['id'], first_delete['id'])) and (answer[1] is not None) == accepted, 'deletes in %s: the catalog refused the second writer once, because the table moved to the first delete' % label, 'iceberg')
    unl = ice.unlisted()
    agree(r, r'^deletes in %s: files that no snapshot lists \| (.*)$' % label, say_kinds(unl), 'the files that no snapshot lists after the deletes in %s' % label, 'iceberg')
    if not accepted:
        leftover = [p for p in unl if p.suffix == '.parquet'][0]
        day1 = {i for i, row in ice_rows_by_id(ice, base).items() if row['ordered_at'].date() == dt.date(2026, 3, 1)}
        expect(set(L.read(leftover).column('order_id').to_pylist()) == day1 - {int(theirs_id)}, 'the file that the refused delete left behind is the file of day 1 without order %s, written from the snapshot that the writer had loaded' % theirs_id, 'iceberg')
        put(G, key + '.error', outcome.split(' | ', 1)[1], 'lines')
        put(G, key + '.message', r.lab.text(answer[0]), 'lines')
    else:
        put(G, key + '.accepted', accepted)
        put(G, key + '.message', r.lab.text(answer[0]), 'lines')
    put(G, key + '.rows', len(now_ids))
    put(G, key + '.unlisted', say_kinds(unl))
    before_schema = ice.meta['current-schema-id']

# 3. Two schema changes
ice = r.ice('schema: the second change failed')
current_id = ice.meta['current-schema-id']
message = printed(r, r'^schema: the second change failed \| (.*)$', str)
expect(message.endswith('expected %d, found %d' % (before_schema, current_id)), 'the catalog refused the second change because the schema id moved from %d to %d' % (before_schema, current_id), 'iceberg')
put(G, 'schema.error', message, 'lines')
metadata_files = len(ice.disk()['metadata files'])
ice = r.ice('schema: three more tries')
expect(len(ice.disk()['metadata files']) == metadata_files and ice.meta['current-schema-id'] == current_id, 'the three more tries wrote no metadata file', 'iceberg')
agree(r, r'^schema: three more tries on the same table object \| \d+ failed with the same message \| the object still thinks the schema id is (\d+), the catalog says (\d+)$', (before_schema, ice.meta['current-schema-id']), 'the schema ids after the three more tries', 'iceberg')
put(G, 'schema.same_object_failed', int(grab(r, r'^schema: three more tries on the same table object \| (\d+) failed')[0]), 'lines')
put(G, 'schema.object_schema_id', before_schema)
put(G, 'schema.catalog_schema_id', ice.meta['current-schema-id'])
ice = r.ice('schema: after a reload')
fields = ice.schema()['fields']
agree(r, r'^schema: after a reload the same change works \| the columns are (.*)$', ', '.join(f['name'] for f in fields), 'the columns after the reload', 'iceberg')
expect([(f['id'], f['name']) for f in fields][-2:] == [(7, 'channel'), (8, 'region')] and ice.meta['current-schema-id'] == current_id + 1, 'the second writer\'s column came after the first writer\'s, with the next id', 'iceberg')
put(G, 'schema.columns', ', '.join(f['name'] for f in fields))

# 4. A reader that holds an old snapshot
ice = r.ice('reader: it read')
cur = ice.current()
held = [s for s in ice.snapshots() if s['id'] == cur['parent']][0]
agree(r, r'^reader: it read (\d+) rows before the commit and (\d+) rows after it \| a new reader reads (\d+) rows$', (ice.rows(held), ice.rows(held), ice.rows(cur)), 'the rows of the reader that holds a snapshot', 'iceberg')
put(G, 'reader.before', ice.rows(held))
put(G, 'reader.after', ice.rows(held))
put(G, 'reader.new', ice.rows(cur))

# 5. A writer that dies
ice_before = r.ice('crash: before it the table reads')
agree(r, r'^crash: before it the table reads (\d+) rows \| files that no snapshot lists \| (.*)$', (ice_before.rows(ice_before.current()), say_kinds(ice_before.unlisted())), 'the table before the crash', 'iceberg')
put(G, 'crash.unlisted_before', say_kinds(ice_before.unlisted()))
put(G, 'crash.message', printed(r, r'^crash: (the writer was killed before the commit)$', str), 'lines')
ice = r.ice('crash: the table reads')


def table_files(i):
    return {p for p in i.dir.rglob('*') if p.is_file() and not p.name.endswith('.metadata.json')}


left = sorted(p.relative_to(ice.dir) for p in table_files(ice) - {ice.dir / p.relative_to(ice_before.dir) for p in table_files(ice_before)})
agree(r, r'^crash: the table reads (\d+) rows, as before \| the writer left (.*) on disk$', (ice.rows(ice.current()), say_kinds(left)), 'the table after the crash', 'iceberg')
expect(ice.current()['id'] == ice_before.current()['id'], 'the crash did not move the table to a new snapshot', 'iceberg')
leftover_list = [ice.dir / p for p in left if p.name.startswith('snap-')][0]
leftover_manifest = [ice.dir / p for p in left if p.suffix == '.avro' and not p.name.startswith('snap-')][0]
leftover_data = [ice.dir / p for p in left if p.suffix == '.parquet'][0]
listed_manifests = [ice.where(m['manifest_path']) for m in L.avro(leftover_list)]
listed_files = [ice.where(e['data_file']['file_path']) for e in L.avro(leftover_manifest)]
expect(leftover_manifest in listed_manifests and set(listed_manifests) - {leftover_manifest} == {ice.where(m['manifest_path']) for m in ice.manifests(ice.current())} and listed_files == [leftover_data] and L.rows_in_footer(leftover_data) == 30,
       'the writer wrote a whole snapshot: a manifest list with the manifests of the current snapshot and a new one, a manifest that names the 30 new rows, and everything but the pointer', 'iceberg')
put(G, 'crash.rows', ice.rows(ice.current()))
put(G, 'crash.left', say_kinds(left))
ice = r.ice('crash: files that no snapshot lists now')
agree(r, r'^crash: files that no snapshot lists now \| (.*)$', say_kinds(ice.unlisted()), 'the files that no snapshot lists after the crash', 'iceberg')
put(G, 'crash.unlisted_after', say_kinds(ice.unlisted()))
r.close()

# ----------------------------------------------------------------------------------------------------------------------
# 3k. Delta Lake: two writers
# ----------------------------------------------------------------------------------------------------------------------
stage('3k. Delta race')


def accounting_text(dl):
    return '%d in the current version, %d removed by a commit, %d listed by no commit' % dl.accounting()


def commit_with(dl, predicate):
    """The versions whose commit has this predicate."""
    return [v for v in sorted(dl.commits) if dl.commits[v][0]['commitInfo'].get('operationParameters', {}).get('predicate') == predicate]


def log_text(dl, versions):
    return ', '.join('%d %s' % (v, dl.operation(v)) for v in versions)


r = run_program('delta_race.py')
G = 'delta_race'
files_rows = []

# 1. Two appends
dl = r.delta('appends: both writers loaded')
live, _ = dl.live(dl.last)
loaded = dl.last - 2                                         # two writers, one commit each, both after the version that they loaded
agree(r, r'^appends: both writers loaded version (\d+) and appended 50 orders \| the table is at version (\d+) and has (\d+) rows$', (loaded, dl.last, dl.rows_in_files(live)), 'the table after the two appends', 'delta')
expect([dl.operation(v) for v in (loaded + 1, loaded + 2)] == ['WRITE', 'WRITE'] and all(dl.stats(a)['numRecords'] == 50 for v in (loaded + 1, loaded + 2) for a in [x['add'] for x in dl.commits[v] if 'add' in x]), 'the two commits after the loaded version are appends of 50 orders', 'delta')
agree(r, r'^appends: the log has the commits (.*)$', log_text(dl, (loaded + 1, loaded + 2)), 'the commits of the two appends', 'delta')
for key, value in (('loaded', loaded), ('version', dl.last), ('rows', dl.rows_in_files(live)), ('log', log_text(dl, (loaded + 1, loaded + 2)))):
    put(G, 'appends.' + key, value)

# 2. Two deletes
for label, mine_id, theirs_id, outcome in all_printed(r, r'^deletes in (.+?): orders (\d+) and (\d+) \| (.*)$'):
    key = KEYS[label]
    dl = r.delta('deletes in %s: order %s is' % (label, mine_id))
    live, _ = dl.live(dl.last)
    ids_ = delta_rows_by_id(dl, live)
    mine_v, theirs_v = commit_with(dl, 'order_id = %s' % mine_id), commit_with(dl, 'order_id = %s' % theirs_id)
    accepted = bool(theirs_v)
    expect(len(mine_v) == 1 and len(theirs_v) <= 1, 'deletes in %s: the log has one commit for the first delete and at most one for the second' % label, 'delta')
    expect(outcome == 'the second delete was accepted' if accepted else outcome.startswith('the second delete failed | '), 'deletes in %s: the outcome that the program printed is what the log shows' % label, 'delta')
    if accepted:
        info = dl.commits[theirs_v[0]][0]['commitInfo']
        expect(info['readVersion'] < mine_v[0] < theirs_v[0], 'deletes in %s: the second delete read a version from before the first delete, and the log put it after it' % label, 'delta')
    has_line(r, 'deletes in %s: order %s is %s and order %s is %s | the table has %d rows at version %d' % (label, mine_id, 'gone' if int(mine_id) not in ids_ else 'still there', theirs_id, 'gone' if int(theirs_id) not in ids_ else 'still there', len(ids_), dl.last),
             'the orders after the deletes in %s' % label, 'delta')
    expect(int(mine_id) not in ids_ and (int(theirs_id) not in ids_) == accepted, 'deletes in %s: the first delete took effect, and the second one only if it was accepted' % label, 'delta')
    agree(r, r'^deletes in %s: data files on disk \| (.*)$' % label, accounting_text(dl), 'the data files after the deletes in %s' % label, 'delta')
    if not accepted:
        stray = sorted(set(dl.data_files()) - dl.ever_added())
        before_ids = delta_rows_by_id(dl, dl.live(mine_v[0] - 1)[0])
        expect(len(stray) == 1 and {row['order_id'] for row in L.read(dl.folder / stray[0]).to_pylist()} == {i for i, row in before_ids.items() if row['ordered_at'].date() == dt.date(2026, 3, 1)} - {int(theirs_id)},
               'the file that the refused delete left behind is the file of day 1 without order %s, written from the version that the writer had loaded' % theirs_id, 'delta')
        put(G, key + '.error', outcome.split(' | ', 1)[1], 'lines')
    else:
        put(G, key + '.accepted', True)
    put(G, key + '.rows', len(ids_))
    put(G, key + '.version', dl.last)
    put(G, key + '.files', accounting_text(dl))
    files_rows.append(['deletes in ' + label, *dl.accounting()])

# 3. A delete that races with an append
dl = r.delta('delete and append:')
nine = commit_with(dl, 'order_id = 9')
appended = [v for v in sorted(dl.commits) if dl.operation(v) == 'WRITE' and v > nine[0] - 2 and v < nine[0]]
expect(len(nine) == 1 and appended == [nine[0] - 1] and dl.commits[nine[0]][0]['commitInfo']['readVersion'] < appended[0], 'the delete of order 9 read a version from before the append of 5 orders, and the log put it after it', 'delta')
live_now, _ = dl.live(dl.last)
now_ids = delta_rows_by_id(dl, live_now)
expect(9 not in now_ids and {900, 901, 902, 903, 904} <= set(now_ids), 'order 9 is gone, and the 5 orders that the other writer appended are in the table', 'delta')
has_line(r, 'delete and append: the delete was accepted', 'the delete that raced with an append', 'delta')
put(G, 'delete_append.accepted', True)

# 4. Two updates in one file
dl = r.delta('updates: the second update failed')
expect(len(commit_with(dl, 'order_id = 12')) == 1 and not commit_with(dl, 'order_id = 13'), 'the log has the update of order 12 and no update of order 13', 'delta')
put(G, 'updates.error', printed(r, r'^updates: the second update failed \| (.*)$', str), 'lines')
dl = r.delta('updates: data files on disk')
agree(r, r'^updates: data files on disk \| (.*)$', accounting_text(dl), 'the data files after the updates', 'delta')
put(G, 'updates.files', accounting_text(dl))
files_rows.append(['updates', *dl.accounting()])

# 5. The retry after a reload
dl = r.delta('retry: after a reload')
expect(len(commit_with(dl, 'order_id = 13')) == 1 and commit_with(dl, 'order_id = 13')[0] == dl.last, 'after the reload the update of order 13 is the last commit', 'delta')
agree(r, r'^retry: after a reload the update works \| version (\d+) \| (.*)$', (dl.last, log_text(dl, range(dl.last - 2, dl.last + 1))), 'the commits after the reload', 'delta')
put(G, 'retry.version', dl.last)
put(G, 'retry.log', log_text(dl, range(dl.last - 2, dl.last + 1)))

# 6. A reader that holds a version
dl = r.delta('reader: it read')
held_v = dl.last - 1
agree(r, r'^reader: it read (\d+) rows before the commit and (\d+) rows after it \| a new reader reads (\d+) rows$', (dl.rows_in_files(dl.live(held_v)[0]), dl.rows_in_files(dl.live(held_v)[0]), dl.rows_in_files(dl.live(dl.last)[0])), 'the rows of the reader that holds a version', 'delta')
put(G, 'reader.before', dl.rows_in_files(dl.live(held_v)[0]))
put(G, 'reader.after', dl.rows_in_files(dl.live(held_v)[0]))
put(G, 'reader.new', dl.rows_in_files(dl.live(dl.last)[0]))

# 7. Vacuum
dl = r.delta('vacuum: data files on disk')
agree(r, r'^vacuum: data files on disk \| (.*)$', accounting_text(dl), 'the data files before the vacuum', 'delta')
files_rows.append(['vacuum', *dl.accounting()])
put(G, 'vacuum.files_before', accounting_text(dl))
removed_on_disk = dl.accounting()[1]
agree(r, r'^vacuum: a vacuum with a retention time of 0 hours would delete (\d+) files$', removed_on_disk, 'the files that a vacuum would delete: the files that the log removed, and none of the files that no commit lists', 'delta')
put(G, 'vacuum.would_delete', removed_on_disk)
dl = r.delta('vacuum: data files on disk', n=1)
expect(dl.accounting()[1] == 0 and dl.accounting()[2] == files_rows[-1][3] and [dl.operation(v) for v in (dl.last - 1, dl.last)] == ['VACUUM START', 'VACUUM END'], 'the vacuum deleted the files that the log removed, and it left the files that no commit lists', 'delta')
agree(r, r'^vacuum: data files on disk \| (\d+ in the current version, 0 removed by a commit, \d+ listed by no commit)$', accounting_text(dl), 'the data files after the vacuum', 'delta')
files_rows.append(['after vacuum', *dl.accounting()])
dl = r.delta('vacuum: the table still reads')
agree(r, r'^vacuum: the table still reads (\d+) rows$', dl.rows_in_files(dl.live(dl.last)[0]), 'the rows after the vacuum', 'delta')
put(G, 'vacuum.rows', dl.rows_in_files(dl.live(dl.last)[0]))
never_before = dl.accounting()[2]
stray_before = set(dl.data_files()) - dl.ever_added()

# 8. A refused writer that tries again on a stale object
dl = r.delta('stale handle: 3 tries')
expect(not commit_with(dl, 'order_id = 15') and commit_with(dl, 'order_id = 14') == [dl.last], 'the log has the update of order 14 as its last commit and no update of order 15', 'delta')
tries = int(grab(r, r'^stale handle: (\d+) tries on the same table object')[0])
agree(r, r'^stale handle: \d+ tries on the same table object \| \d+ failed with the same message \| it is at version (\d+), the log is at version (\d+)$', (dl.last - 1, dl.last), 'the version of the stale object and of the log', 'delta')
put(G, 'stale.tries', tries, 'lines')
put(G, 'stale.failed', int(grab(r, r'^stale handle: \d+ tries on the same table object \| (\d+) failed')[0]), 'lines')
put(G, 'stale.object_version', dl.last - 1)
put(G, 'stale.log_version', dl.last)
dl = r.delta('stale handle: the refused tries left')
left = dl.accounting()[2] - never_before
agree(r, r'^stale handle: the refused tries left (\d+) more files that no commit lists$', left, 'the files that the refused tries left', 'delta')
expect(left == tries, 'each try wrote its files again: one stray file for each of the %d tries' % tries, 'delta')
stray = sorted(set(dl.data_files()) - dl.ever_added() - stray_before)
bodies = [sorted((row['order_id'], row['status']) for row in L.read(dl.folder / p).to_pylist()) for p in stray]
expect(all(b == bodies[0] for b in bodies) and dict(bodies[0])[15] == 'REFUNDED' and dict(bodies[0])[14] == 'PLACED', 'the stray files are the same rewrite of the file: order 15 is REFUNDED, and order 14 is as the stale object saw it, not as the update of the other writer made it', 'delta')
live_now = delta_rows_by_id(dl, dl.live(dl.last)[0])
expect(live_now[14]['status'] == 'SHIPPED' and live_now[15]['status'] == 'PLACED', 'in the table order 14 is SHIPPED and order 15 is still PLACED', 'delta')
put(G, 'stale.left', left)
dl = r.delta('stale handle: after a reload')
agree(r, r'^stale handle: after a reload the update works \| version (\d+)$', dl.last, 'the version after the reload', 'delta')
put(G, 'stale.after_reload', dl.last)
expect(commit_with(dl, 'order_id = 15') == [dl.last] and dl.commits[dl.last][0]['commitInfo']['readVersion'] == dl.last - 1, 'the update of order 15 committed once, from the version that the reload read', 'delta')
MINE['tables']['delta_race.files'] = [[a, b, c, d] for a, b, c, d in files_rows]
r.close()

# ----------------------------------------------------------------------------------------------------------------------
# 3l. Adopting files that are already there, and moving a table
# ----------------------------------------------------------------------------------------------------------------------
stage('3l. Adopt')


def fingerprint(folder):
    """The Parquet files below a folder, each with its size and a hash of its bytes. The log of a Delta table is not a Parquet file."""
    return {str(p.relative_to(folder)): (p.stat().st_size, hashlib.sha256(p.read_bytes()).hexdigest()) for p in sorted(pathlib.Path(folder).rglob('*.parquet')) if '_delta_log' not in p.parts}


def footer_stats(path, column):
    """The smallest and the largest value that the footer of a Parquet file holds for one column."""
    md = pq.ParquetFile(str(path)).metadata
    i = md.schema.to_arrow_schema().names.index(column)
    st = md.row_group(0).column(i).statistics
    return st.min, st.max


r = run_program('adopt.py')
G = 'adopt'
rel_path = lambda uri: uri.replace('file://', '').replace(r.root + '/', '')            # noqa: E731
lake, _ = r.at('plain: 3 files')
plain0 = fingerprint(lake / 'plain')
agree(r, r'^plain: (\d+) files, (\d+) bytes \| no log, no metadata$', (len(plain0), sum(v[0] for v in plain0.values())), 'the plain folder', 'adopt')
expect(sorted(str(p.relative_to(lake / 'plain')) for p in (lake / 'plain').rglob('*') if p.is_file()) == sorted(plain0), 'the plain folder holds Parquet files and nothing else', 'adopt')
put(G, 'plain_files', len(plain0))
put(G, 'plain_bytes', sum(v[0] for v in plain0.values()))

# 1. Delta converts the folder in place
lake, _ = r.at('delta: version')
dl = L.Delta(lake / 'as_delta')
live, _ = dl.live(dl.last)
agree(r, r'^delta: version (\d+) \| operation (\w+) \| (\d+) live files \| (\d+) rows$', (dl.last, dl.operation(dl.last), len(live), dl.rows_in_files(live)), 'the converted table', 'adopt')
same = fingerprint(lake / 'as_delta') == plain0
has_line(r, 'delta: the Parquet files are %s' % ('byte for byte the same as before' if same else 'changed'), 'the files of the converted folder', 'adopt')
agree(r, r'^delta: the log has (\d+) file$', len(dl.commits), 'the log of the converted table', 'adopt')
adds = [a['add'] for a in dl.commits[dl.last] if 'add' in a]
relative = not any(a['path'].startswith(('/', 'file:')) for a in adds)
has_line(r, 'delta: the add actions list %s paths' % ('relative' if relative else 'full'), 'the paths of the add actions', 'adopt')
expect(all(a['partitionValues'] == {'day': a['path'].split('/')[0].split('=')[1]} for a in adds), 'the partition value of each add action is the name of its folder', 'adopt')
from_footers = all(dl.stats(a)['numRecords'] == L.rows_in_footer(dl.folder / a['path']) and (dl.stats(a)['minValues']['order_id'], dl.stats(a)['maxValues']['order_id']) == footer_stats(dl.folder / a['path'], 'order_id') for a in adds)
has_line(r, 'delta: the add actions hold %s' % ('statistics from the footers' if from_footers else 'no statistics'), 'the statistics of the add actions', 'adopt')
opens = len([1 for a in adds if dl.stats(a)['minValues']['order_id'] <= 75 <= dl.stats(a)['maxValues']['order_id']])
agree(r, r'^delta: order_id = 75 opens (\d+) of (\d+) files$', (opens, len(adds)), 'the files that a query opens in the converted table', 'adopt')
for key, value in (('version', dl.last), ('operation', dl.operation(dl.last)), ('live', len(live)), ('rows', dl.rows_in_files(live)), ('same_bytes', same), ('log_files', len(dl.commits)), ('paths', 'relative' if relative else 'full'),
                   ('stats', from_footers), ('opens', opens), ('of', len(adds))):
    put(G, 'delta.' + key, value)

# 2. Iceberg registers the same files
ice = r.ice('iceberg: 1 snapshot')
cur = ice.current()
live_i = ice.live(cur)
ad = added_deleted(ice, cur)
agree(r, r'^iceberg: (\d+) snapshot \| operation (\w+) \| added data files (\d+) \| (\d+) rows$', (len(ice.snapshots()), operation_of(ice, cur), len(ad['added']), ice.rows(cur)), 'the registered table', 'adopt')
own = len(list(ice.dir.rglob('*.parquet')))
agree(r, r'^iceberg: the table folder holds (\d+) data files of its own$', own, 'the data files of the table folder', 'adopt')
lake, _ = r.at('iceberg: 1 snapshot')
same_i = fingerprint(lake / 'plain') == plain0
has_line(r, 'iceberg: the plain files are %s' % ('byte for byte the same as before' if same_i else 'changed'), 'the plain files after the registration', 'adopt')
listed = [[rel_path(p), df['record_count']] for p, (df, _) in sorted(live_i.items())]
expect([(a, str(b)) for a, b in listed] == [tuple(g) for g in all_printed(r, r'^iceberg: the manifest lists (.+) \| (\d+) records$')], 'the manifest lists the files that the program printed, with their records', 'adopt')
MINE['tables']['adopt.listed'] = listed
full = all(p.startswith(('/', 'file:')) for p in live_i)
has_line(r, 'iceberg: the manifest lists %s paths' % ('full' if full else 'relative'), 'the paths in the manifest', 'adopt')
opens_i = len([1 for df, _ in live_i.values() if L.number(L.bounds(df)[1]) <= 75 <= L.number(L.bounds(df, 'upper_bounds')[1])])
agree(r, r'^iceberg: order_id = 75 opens (\d+) of (\d+) files$', (opens_i, len(live_i)), 'the files that a query opens in the registered table', 'adopt')
no_ids = all(not L.field_ids(ice.where(p)) for p in live_i)
mapping = json.loads(ice.meta['properties']['schema.name-mapping.default'])
expect([(e['field-id'], e['names']) for e in mapping] == [(f['id'], [f['name']]) for f in ice.schema()['fields']], 'the name mapping gives each column of the schema its name, so a reader can find it in a file that has no ids', 'adopt')
agree(r, r'^iceberg: the plain files hold (no column ids|column ids) \| the table added a name mapping with (\d+) entries$', ('no column ids' if no_ids else 'column ids', len(mapping)), 'the column ids of the plain files and the name mapping', 'adopt')
for key, value in (('snapshots', len(ice.snapshots())), ('operation', operation_of(ice, cur)), ('added', len(ad['added'])), ('rows', ice.rows(cur)), ('own_files', own), ('same_bytes', same_i), ('paths', 'full' if full else 'relative'),
                   ('opens', opens_i), ('of', len(live_i)), ('no_ids', no_ids), ('mapping_entries', len(mapping))):
    put(G, 'iceberg.' + key, value)

# 3. A plain job keeps writing
lake, _ = r.at('stray: the converted folder')
dl = L.Delta(lake / 'as_delta')
live, _ = dl.live(dl.last)
agree(r, r'^stray: the converted folder holds (\d+) Parquet files and the log lists (\d+) \| the Delta table reads (\d+) rows$', (len(list((lake / 'as_delta').rglob('*.parquet'))), len(live), dl.rows_in_files(live)), 'the converted folder with a new file', 'adopt')
for key, value in (('delta_on_disk', len(list((lake / 'as_delta').rglob('*.parquet')))), ('delta_listed', len(live)), ('delta_rows', dl.rows_in_files(live))):
    put(G, 'stray.' + key, value)
ice = r.ice('stray: the plain folder')
live_i = ice.live(ice.current())
lake, _ = r.at('stray: the plain folder')
agree(r, r'^stray: the plain folder holds (\d+) Parquet files and the Iceberg table lists (\d+) \| the Iceberg table reads (\d+) rows$', (len(list((lake / 'plain').rglob('*.parquet'))), len(live_i), ice.rows(ice.current())), 'the plain folder with a new file', 'adopt')
for key, value in (('iceberg_on_disk', len(list((lake / 'plain').rglob('*.parquet')))), ('iceberg_listed', len(live_i)), ('iceberg_rows', ice.rows(ice.current()))):
    put(G, 'stray.' + key, value)
ice = r.ice('stray: add_files')
live_i = ice.live(ice.current())
agree(r, r'^stray: add_files for the new file \| (\d+) snapshots \| the table lists (\d+) files \| (\d+) rows$', (len(ice.snapshots()), len(live_i), ice.rows(ice.current())), 'the table after add_files for the new file', 'adopt')
for key, value in (('added_snapshots', len(ice.snapshots())), ('added_listed', len(live_i)), ('added_rows', ice.rows(ice.current()))):
    put(G, 'stray.' + key, value)

# 4. Somebody deletes the plain folder
ice = r.ice('delete: the Iceberg table does not read')
live_i = ice.live(ice.current())
missing = [p for p in live_i if not ice.where(p).exists()]
expect(len(missing) == len(live_i) == 4, 'every file that the table lists is gone', 'adopt')
where_ = sorted({rel_path(p).split('/day=')[0] for p in missing})
agree(r, r'^delete: the Iceberg table does not read \| \w+: a data file in (.*) is gone$', where_[0], 'the folder of the files that are gone', 'adopt')
put(G, 'delete.where', where_[0])
put(G, 'delete.error', printed(r, r'^delete: the Iceberg table does not read \| (\w+):', str), 'lines')

# 5. Both tables move
lake, where = r.at('move: the Delta table reads')
moved = L.Delta(lake / 'moved_delta' / 'orders')
live, _ = moved.live(moved.last)
agree(r, r'^move: the Delta table reads (\d+) rows from its new folder$', moved.rows_in_files(live), 'the moved Delta table', 'adopt')
put(G, 'move.delta_rows', moved.rows_in_files(live))
con = sqlite3.connect(str(lake / 'moved_iceberg' / 'catalog.db'))
pointer = con.execute('select metadata_location from iceberg_tables').fetchone()[0]
con.close()
new_home = lake / 'moved_iceberg' / 'warehouse' / 'sales' / 'orders' / 'metadata' / pathlib.Path(pointer).name
expect(not where(pointer).exists() and new_home.exists(), 'the catalog row names a metadata file that is not there any more, and that file is in the new folder under the same name', 'adopt')
message = printed(r, r'^move: the Iceberg table does not load \| (.*)$', str)
expect(rel_path(pointer) in message, 'the error names the old location of the metadata file', 'adopt')
agree(r, r'^move: the catalog still points to (.*)$', rel_path(pointer).split('/metadata/')[0], 'the folder that the catalog points to', 'adopt')
put(G, 'move.iceberg_error', r.lab_text(message), 'lines')
put(G, 'move.catalog_points', rel_path(pointer).split('/metadata/')[0])

# 6. The catalog row is edited
lake, where = r.at('edit: the catalog row now names')
con = sqlite3.connect(str(lake / 'moved_iceberg' / 'catalog.db'))
pointer = con.execute('select metadata_location from iceberg_tables').fetchone()[0]
con.close()
metadata = json.loads(where(pointer).read_text())
expect('/lake/moved_iceberg/' in pointer, 'the catalog row names the new folder, and the metadata file loads from there', 'adopt')
has_line(r, 'edit: the catalog row now names the new folder | the table loads', 'the edited catalog row', 'adopt')
inside = [metadata['snapshots'][-1]['manifest-list']] + [s['manifest-list'] for s in metadata['snapshots']]
expect(not any(where(p).exists() for p in inside), 'every manifest list that the metadata names is still at its old location, and is not there', 'adopt')
edit_where = rel_path(inside[0]).split('/warehouse')[0]
agree(r, r'^edit: the read fails \| \w+: a file in (.*) is gone$', edit_where, 'the folder that the metadata still names', 'adopt')
put(G, 'move.edit_loads', True)
put(G, 'move.edit_where', edit_where)
put(G, 'move.edit_error', printed(r, r'^edit: the read fails \| (\w+):', str), 'lines')
r.close()

# ----------------------------------------------------------------------------------------------------------------------
# 3m. Reading a Delta table by hand
# ----------------------------------------------------------------------------------------------------------------------
stage('3m. Replay')
r = run_program('replay_log.py')
G = 'replay'
dl = r.delta('history:')
last = dl.last
ops_text = ', '.join('%d %s' % (v, dl.operation(v)) for v in range(last + 1))
agree(r, r'^history: (\d+) versions \| (.*)$', (last + 1, ops_text), 'the history of the table', 'delta')
agree(r, r'^history: the checkpoint is at version (.*)$', ', '.join(str(c) for c in dl.checkpoints()), 'the checkpoints of the table', 'delta')
put(G, 'versions', last + 1)
put(G, 'operations', ops_text)
put(G, 'checkpoint', dl.checkpoints()[0])
# The files get the labels f1, f2 ... in the order in which the log adds them. The actions of one commit have no fixed order, so the files of one commit are put in order of (day, smallest order id, records).
labels, order = {}, []
for v in sorted(dl.commits):
    adds = sorted((a['add'] for a in dl.commits[v] if 'add' in a), key=lambda a: (json.dumps(a['partitionValues'], sort_keys=True), dl.stats(a)['minValues']['order_id'], dl.stats(a)['numRecords']))
    for a in adds:
        labels[a['path']] = 'f%d' % (len(labels) + 1)
        order.append(a)
MINE['tables']['replay.files'] = [[labels[a['path']], r.lab.text(a['path']), a['partitionValues']['ordered_day'], dl.stats(a)['numRecords'], dl.stats(a)['minValues']['order_id'], dl.stats(a)['maxValues']['order_id']] for a in order]
expect(all(dl.stats(a)['numRecords'] == L.rows_in_footer(dl.folder / a['path']) and (dl.stats(a)['minValues']['order_id'], dl.stats(a)['maxValues']['order_id']) == column_range(dl.folder / a['path'], 'order_id') for a in order), 'the statistics of every file that the log ever added are the numbers in its rows', 'delta')
version_rows, differences = [], 0
lines_ = []
for v in range(last + 1):
    from_start, _ = dl.live(v, use_checkpoint=False)
    live, start = dl.live(v)
    by_stats = dl.rows_by_stats(live)
    same = set(live) == set(from_start) and by_stats == dl.rows_in_files(live)
    differences += 0 if same else 1
    started = 'the first commit' if start < 0 else 'the checkpoint of version %d' % start
    lines_.append((str(v), dl.operation(v), str(len(live)), str(by_stats), started, 'same as delta-rs' if same else 'DIFFERENT from delta-rs'))
    adds_v = sorted(labels[a['add']['path']] for a in dl.commits[v] if 'add' in a)
    removes_v = sorted(labels[a['remove']['path']] for a in dl.commits[v] if 'remove' in a)
    key = lambda s: int(s[1:])            # noqa: E731
    version_rows.append([v, dl.operation(v), sorted(adds_v, key=key), sorted(removes_v, key=key), sorted((labels[p] for p in live), key=key), by_stats])
expect(lines_ == all_printed(r, r'^version (\d+) \| (\w+) \| (\d+) live files \| (\d+) rows by the statistics \| replay started at (.*) \| (.*)$'), 'the replay of every version, from the first commit and from the checkpoint, gives the files and the rows that the program printed', 'delta')
MINE['tables']['replay.versions'] = version_rows
agree(r, r'^replay: (\d+) versions compared, (\d+) differences$', (last + 1, differences), 'the versions that the replay compared', 'delta')
put(G, 'compared', last + 1)
put(G, 'differences', differences)
cp = dl.checkpoint(dl.checkpoints()[0])
counts_ = tuple(len([x for x in cp.column(c).to_pylist() if x is not None]) for c in ('add', 'metaData', 'protocol'))
agree(r, r'^checkpoint: version 5 holds (\d+) add actions, (\d+) metaData, (\d+) protocol$', counts_, 'the checkpoint', 'delta')
put(G, 'checkpoint_adds', counts_[0])
there = all((dl.log / ('%020d.json' % v)).exists() for v in range(dl.checkpoints()[0] + 1))
has_line(r, 'checkpoint: the log files 0 to 5 were %s' % ('still there' if there else 'deleted'), 'the log files before the checkpoint', 'delta')
put(G, 'json_still_there', there)
for key, v_ in (('replay.log3', 3), ('replay.log5', 5), ('replay.log8', 8)):
    delta_dump(key, dl.commits[v_], r.root)
replay_run = r                    # closed after the bug scene of mission 3, which reads this log

# ----------------------------------------------------------------------------------------------------------------------
# 3n. The tools, and the orders that every program starts from
# ----------------------------------------------------------------------------------------------------------------------
stage('3n. The tools and the orders')
import importlib.metadata as md      # noqa: E402

VERSIONS = {p: md.version(p) for p in ('pyiceberg', 'pyiceberg-core', 'deltalake', 'pyarrow', 'duckdb', 'fastavro', 'SQLAlchemy')}
HERE_NOW = {'pyiceberg': VERSIONS['pyiceberg'], 'pyiceberg_core': VERSIONS['pyiceberg-core'], 'deltalake': VERSIONS['deltalake'], 'pyarrow': VERSIONS['pyarrow'], 'duckdb': VERSIONS['duckdb'],
            'fastavro': VERSIONS['fastavro'], 'sqlalchemy': VERSIONS['SQLAlchemy'], 'python': '%d.%d.%d' % sys.version_info[:3]}
for k, v in HERE_NOW.items():
    expect(REAL['meta'][k] == v, 'the %s of this machine (%s) is the one of the recording (%s)%s' % (k, v, REAL['meta'][k], '' if REAL['meta'][k] == v else ': install table-formats/verify/requirements.txt'), 'tools')
MINE['text']['tool.versions'] = 'python --version\nPython %s\n\npip list | grep -E "pyiceberg|deltalake|pyarrow|duckdb|fastavro"\n%s' % (HERE_NOW['python'], '\n'.join('%s %s' % (k, v) for k, v in VERSIONS.items() if k != 'SQLAlchemy'))

# The orders: shop.py makes them by fixed rules. This file asks it for the days that the programs name and counts what comes out, with pyarrow and plain Python.
top_day = max(int(m) for t_ in disk.values() for m in re.findall(r'shop\.orders\((\d+)', t_))
week = [shop.orders(d) for d in range(1, top_day + 1)]
dates = sorted({v.date() for t_ in week for v in t_.column('ordered_at').to_pylist()})
G = 'shop'
for key, value in (('orders', sum(t_.num_rows for t_ in week)), ('days', len(dates)), ('per_day', week[0].num_rows if len({t_.num_rows for t_ in week}) == 1 else None),
                   ('stores', len({s for t_ in week for s in t_.column('store_id').to_pylist()})), ('customers', len({c for t_ in week for c in t_.column('customer_id').to_pylist()})),
                   ('first_day', dates[0].isoformat()), ('columns', week[0].column_names)):
    put(G, key, value)
expect(top_day == 7 and [d.isoformat() for d in dates] == ['2026-03-%02d' % d for d in range(1, 8)], 'the programs name the days 1 to 7, and the orders of those days fall on seven dates in a row', 'shop')
expect(all(sorted(t_.column('order_id').to_pylist()) == list(range(d * 50 - 49, d * 50 + 1)) for d, t_ in enumerate(week, 1)), 'the orders of day d have the ids 50 d - 49 to 50 d', 'shop')
MINE['tables']['shop.head'] = [[o['order_id'], o['customer_id'], o['store_id'], o['ordered_at'].strftime('%Y-%m-%d %H:%M'), o['status'], o['total_cents']] for o in week[0].slice(0, 6).to_pylist()]

# ----------------------------------------------------------------------------------------------------------------------
# 3o. The code that the lessons call wrong, run as it is, and its fix
# ----------------------------------------------------------------------------------------------------------------------
stage('3o. The bug scenes')
import types     # noqa: E402

BUGS = {b['id']: b for b in DUMP['bugs']}
STRINGS = DUMP['strings']
GB = 'bug scenes'
BUGWORK = pathlib.Path(tempfile.mkdtemp(prefix='tf-bugs-')).resolve()


def run_py(code, env=None):
    """Run a piece of Python from a lesson as it is, and give back its names."""
    ns = dict(env or {})
    exec(compile(code, '<lesson>', 'exec'), ns)         # noqa: S102
    return ns


expect(sorted(BUGS) == ['m1-bug-inplace', 'm2-bug-order', 'm3-bug-remove', 'm5-bug-rename', 'm6-bug-orphans', 'm7-bug-retry', 'm8-bug-cleanup'], 'the course has seven bug scenes', GB)
MARKED = {'m1-bug-inplace': ['open(target, "wb")'], 'm2-bug-order': ['swap_pointer'], 'm3-bug-remove': ['live.add(action["remove"]'], 'm5-bug-rename': ['delete_column', 'add_column'], 'm6-bug-orphans': ['not in listed'],
          'm7-bug-retry': ['pass'], 'm8-bug-cleanup': ['rmtree']}
for k, words in MARKED.items():
    lines_ = BUGS[k]['code'].split('\n')
    expect(len(BUGS[k]['bad']) == len(words) and all(w in lines_[i - 1] for i, w in zip(BUGS[k]['bad'], words)), 'the line%s that the scene %s marks (%s) hold%s %s' % ('s' if len(words) > 1 else '', k, BUGS[k]['bad'], '' if len(words) > 1 else 's', ' and '.join(words)), GB)


def parquet_bytes(table):
    sink = pa.BufferOutputStream()
    pq.write_table(table, sink)
    return sink.getvalue().to_pybytes()


def duck_says(path):
    """What a reader (DuckDB) says about one Parquet file: None when it reads, or its message."""
    con = duckdb.connect()
    try:
        con.execute('SELECT count(*) FROM read_parquet(?)', [str(path)]).fetchone()
        return None
    except duckdb.Error as e:
        return str(e)
    finally:
        con.close()


# ---- mission 1: a rewrite in place -----------------------------------------------------------------------------------------------------
b = BUGS['m1-bug-inplace']
MAGIC = RC['plain']['in_place_error'].replace('Invalid Input Error: ', '').split(" '")[0]
folder = BUGWORK / 'm1' / 'orders'
target = folder / 'day=2026-03-01' / 'part-0.parquet'
target.parent.mkdir(parents=True)
original, fixed = shop.orders(1), shop.with_status(shop.orders(1), {1, 2}, 'SHIPPED')
target.write_bytes(parquet_bytes(original))
before_bytes = target.read_bytes()
seen = []


class Watched:
    """A file open for writing that records what a reader would find at three moments: when it was opened, halfway through the write, and when it was closed."""

    def __init__(self, path, mode):
        self.path, self.f = pathlib.Path(path), open(path, mode)
        self.look('opened')

    def look(self, moment, flush=True):
        if flush:
            self.f.flush()
        seen.append((moment, self.path.stat().st_size, duck_says(self.path)))

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        self.f.close()
        self.look('closed', flush=False)

    def write(self, data):
        half = len(data) // 2
        self.f.write(data[:half])
        self.look('halfway')
        self.f.write(data[half:])


run_py(b['code'], {'FOLDER': folder, 'parquet_bytes': parquet_bytes, 'open': Watched})['fix_day']('2026-03-01', fixed)
moments = {m: (size, said) for m, size, said in seen}
expect(moments['opened'][0] == 0 and moments['opened'][1] is not None, 'right after line 4 the file has %d bytes and a reader fails: %s' % (moments['opened'][0], str(moments['opened'][1])[:60]), GB)
expect(0 < moments['halfway'][0] < len(parquet_bytes(fixed)) and MAGIC in (moments['halfway'][1] or ''), 'halfway through the write a reader fails with "%s", the message of the recording' % MAGIC, GB)
expect(moments['closed'][1] is None and L.read(target).num_rows == fixed.num_rows and L.read(target).column('status').to_pylist().count('SHIPPED') == 2, 'when the write is done the file reads again, with the new rows', GB)
target.write_bytes(before_bytes)
calls = []


def write_parquet(path, table):
    pq.write_table(table, path)


def commit_the_list_of_files(add, remove):
    calls.append(([pathlib.Path(p) for p in add], [pathlib.Path(p) for p in remove], [duck_says(p) for p in add], [pathlib.Path(p).stat().st_size for p in add]))


run_py(b['fix'], {'FOLDER': folder, 'write_parquet': write_parquet, 'commit_the_list_of_files': commit_the_list_of_files})['fix_day']('2026-03-01', fixed)
new_file = target.parent / 'part-1.parquet'
expect(len(calls) == 1 and calls[0][0] == [new_file] and calls[0][1] == [target], 'the fix writes part-1 and then swaps it for part-0 in one call', GB)
expect(calls[0][2] == [None] and calls[0][3] == [new_file.stat().st_size] and L.read(new_file).num_rows == fixed.num_rows, 'at the moment of that call the new file is complete and readable', GB)
expect(target.read_bytes() == before_bytes and duck_says(target) is None, 'the old file was never touched: its bytes are the bytes of before, and it reads', GB)

# ---- mission 2: the order of a commit --------------------------------------------------------------------------------------------------
b = BUGS['m2-bug-order']


class Boom(Exception):
    pass


def commit_run(code, crash_at=None):
    """Run commit() with a store, a metadata file and a pointer that are plain Python. crash_at = the number of steps that are done when the writer dies. -> (steps, pointer, files that the metadata names and the store lacks)."""
    store, metadata, state, steps = set(), {}, {'pointer': None}, []

    def step(name):
        if crash_at is not None and len(steps) == crash_at:
            raise Boom(name)
        steps.append(name)

    def write_files(files):
        step('write_files')
        store.update(files)

    def write_metadata(table, files):
        step('write_metadata')
        metadata['metadata/v2.json'] = list(files)
        return types.SimpleNamespace(path='metadata/v2.json')

    class Catalog:
        def swap_pointer(self, table, path):
            step('swap_pointer')
            state['pointer'] = path

    ns = run_py(code, {'write_files': write_files, 'write_metadata': write_metadata})
    try:
        ns['commit'](Catalog(), 'orders', ['a.parquet', 'b.parquet'])
    except Boom:
        pass
    return steps, state['pointer'], [f for f in metadata.get(state['pointer'], []) if f not in store]


bad_steps, bad_pointer, bad_missing = commit_run(b['code'])
fix_steps, fix_pointer, fix_missing = commit_run(b['fix'])
expect(bad_steps == ['write_metadata', 'swap_pointer', 'write_files'] and fix_steps == ['write_files', 'write_metadata', 'swap_pointer'], 'the code writes the metadata, swaps the pointer and writes the files; the fix writes the files, then the metadata, then swaps the pointer', GB)
bad_crash = [commit_run(b['code'], k) for k in range(3)]
fix_crash = [commit_run(b['fix'], k) for k in range(3)]
expect(bad_crash[2][1] == 'metadata/v2.json' and bad_crash[2][2] == ['a.parquet', 'b.parquet'] and bad_crash[1][1] is None, 'with the code a writer that dies after line 3 leaves a pointer to a metadata file whose data files do not exist', GB)
expect(all(p is None and not m for _, p, m in fix_crash) and fix_pointer == 'metadata/v2.json' and not fix_missing, 'with the fix a writer that dies at any step leaves the old pointer, and a writer that finishes leaves nothing missing', GB)

# ---- mission 3: a remove must take the file off the list -------------------------------------------------------------------------------
b = BUGS['m3-bug-remove']
log3 = BUGWORK / 'm3' / '_delta_log'
log3.mkdir(parents=True)
for v in range(4):
    shutil.copy(dl.log / ('%020d.json' % v), log3)
bad_live, fix_live = run_py(b['code'], {'json': json})['live_files'](log3), run_py(b['fix'], {'json': json})['live_files'](log3)
FILES_ = {r_[0]: r_ for r_ in RT['replay.files']['rows']}
SUM_BUG, VER3 = sum(FILES_[f][3] for f in ('f1', 'f2', 'f3', 'f4')), RT['replay.versions']['rows'][3]
expect(sorted(labels[p] for p in bad_live) == ['f1', 'f2', 'f3', 'f4'], 'with the code the live files after commit 3 are f1, f2, f3 and f4: the removed file is still on the list', GB)
expect(sum(L.rows_in_footer(dl.folder / p) for p in bad_live) == SUM_BUG, 'the rows of those four files add up to %d, the number that the lesson gives for the code' % SUM_BUG, GB)
expect(sorted(labels[p] for p in fix_live) == VER3[4] == ['f2', 'f3', 'f4'] and set(fix_live) == set(dl.live(3)[0]), 'with the fix the live files are f2, f3 and f4, the files that the replay of delta-rs and of this file give', GB)
expect(sum(L.rows_in_footer(dl.folder / p) for p in fix_live) == VER3[5] < SUM_BUG, 'with the fix the rows add up to %d, the rows of version 3' % VER3[5], GB)
replay_run.close()


# ---- the tables of missions 5, 7 and 8: PyIceberg runs the code of the lesson on small tables made for this --------------------------------
from pyiceberg.catalog.sql import SqlCatalog                                    # noqa: E402
from pyiceberg.exceptions import CommitFailedException                          # noqa: E402
from pyiceberg.partitioning import PartitionField, PartitionSpec                # noqa: E402
from pyiceberg.schema import Schema                                             # noqa: E402
from pyiceberg.transforms import DayTransform                                   # noqa: E402
from pyiceberg.types import LongType, NestedField, StringType, TimestamptzType  # noqa: E402


def mini_iceberg(folder, channel=False):
    """An Iceberg table sales.orders in `folder` (a SQLite catalog and a warehouse), partitioned by day, with the six columns of the orders and, if asked, a seventh: channel."""
    folder = pathlib.Path(folder)
    folder.mkdir(parents=True)
    catalog = SqlCatalog('bugs', uri='sqlite:///%s/catalog.db' % folder, warehouse='file://%s/warehouse' % folder)
    catalog.create_namespace('sales')
    fields = [NestedField(1, 'order_id', LongType(), required=True), NestedField(2, 'customer_id', LongType()), NestedField(3, 'store_id', LongType()),
              NestedField(4, 'ordered_at', TimestamptzType()), NestedField(5, 'status', StringType()), NestedField(6, 'total_cents', LongType())]
    if channel:
        fields.append(NestedField(7, 'channel', StringType()))
    spec = PartitionSpec(PartitionField(source_id=4, field_id=1000, transform=DayTransform(), name='ordered_day'))
    catalog.create_table('sales.orders', schema=Schema(*fields), partition_spec=spec)
    return catalog, catalog.load_table('sales.orders')


def with_channel(t_):
    return t_.append_column('channel', pa.array(['app' if i % 2 else 'counter' for i in range(t_.num_rows)], pa.string()))


def names_of(table):
    return ', '.join(f.name for f in table.schema().fields)


# ---- mission 5: a rename is not a drop and an add --------------------------------------------------------------------------------------
b = BUGS['m5-bug-rename']
RENAMED = {}
for label, code in (('code', b['code']), ('fix', b['fix'])):
    folder = BUGWORK / ('m5-' + label)
    catalog, table = mini_iceberg(folder, channel=True)
    for day in (1, 2, 3):
        table.append(with_channel(shop.orders(day)))
    channel_id = [f.field_id for f in table.schema().fields if f.name == 'channel'][0]
    run_py(code, {'StringType': StringType})['rename_channel'](table)
    ice = L.Iceberg(folder, lambda p: pathlib.Path(p.replace('file://', '')))
    live = ice.live(ice.current())
    source_id = [f['id'] for f in ice.schema()['fields'] if f['name'] == 'source'][0]
    seen_by_scan = catalog.load_table('sales.orders').scan().to_arrow().column('source')
    RENAMED[label] = {'channel_id': channel_id, 'source_id': source_id, 'rows': ice.rows(ice.current()), 'filled': filled_in(by_id(ice, live, source_id)), 'scan_filled': len(seen_by_scan) - seen_by_scan.null_count,
                      'columns': [f['name'] for f in ice.schema()['fields']]}
bad_, fix_ = RENAMED['code'], RENAMED['fix']
expect(bad_['source_id'] != bad_['channel_id'] and 'channel' not in bad_['columns'], 'a drop and an add give source the new id %d, and the id %d of channel is gone from the schema' % (bad_['source_id'], bad_['channel_id']), GB)
expect(bad_['filled'] == bad_['scan_filled'] == 0 == RC['ice_evolve']['drop_add']['filled'] and bad_['rows'] == 150, 'after the drop and the add no row has a value in source: %d of %d, in the files and in a PyIceberg scan; the recording shows %d of %d' % (bad_['filled'], bad_['rows'], RC['ice_evolve']['drop_add']['filled'], RC['ice_evolve']['drop_add']['rows']), GB)
expect(fix_['source_id'] == fix_['channel_id'] and fix_['filled'] == fix_['scan_filled'] == fix_['rows'] == 150 and 'channel' not in fix_['columns'], 'a rename keeps the id %d, and all %d rows keep their value' % (fix_['channel_id'], fix_['rows']), GB)

# ---- mission 6: a clean up that destroys a busy write ----------------------------------------------------------------------------------
b = BUGS['m6-bug-orphans']
from datetime import datetime, timedelta                                         # noqa: E402
DAY = 86400


def orphan_run(code):
    root = BUGWORK / ('m6-%d' % len(list(BUGWORK.glob('m6-*'))))
    (root / 'data').mkdir(parents=True)
    now = time.time()
    ages = {'listed.parquet': 40 * DAY, 'busy_writer.parquet': 0, 'two_days.parquet': 2.9 * DAY, 'old.parquet': 3.1 * DAY}
    for name, age in ages.items():
        f = root / 'data' / name
        f.write_bytes(b'x')
        os.utime(f, (now - age, now - age))
    ns = run_py(code, {'datetime': datetime, 'timedelta': timedelta})
    ns['delete_orphans'](root, {root / 'data' / 'listed.parquet'})
    return sorted(p.name for p in (root / 'data').iterdir()), ns


kept_bad, _ = orphan_run(b['code'])
kept_fix, ns_fix = orphan_run(b['fix'])
expect(kept_bad == ['listed.parquet'], 'the code deletes every file that no snapshot lists, the file of the writer that is busy now included; it keeps only %s' % kept_bad, GB)
expect(kept_fix == ['busy_writer.parquet', 'listed.parquet', 'two_days.parquet'], 'the fix keeps the file of the busy writer and a file of 2.9 days, and deletes the file of 3.1 days; it keeps %s' % kept_fix, GB)
expect(ns_fix['delete_orphans'].__defaults__ == (timedelta(days=3),), 'the fix waits 3 days, the default of Spark that the lesson names (documentation)', GB)

# ---- mission 7: a retry on the same table object ---------------------------------------------------------------------------------------
b = BUGS['m7-bug-retry']
CLASH = RC['ice_race']['schema']['error']


class Spy:
    """A table whose schema changes are watched: the messages of the errors that update_schema() raises when it commits."""

    def __init__(self, table, sink):
        self.table, self.sink = table, sink

    def update_schema(self):
        inner, sink = self.table.update_schema(), self.sink

        class Context:
            def __enter__(s):
                return inner.__enter__()

            def __exit__(s, *exc):
                try:
                    return inner.__exit__(*exc)
                except Exception as e:          # noqa: BLE001
                    sink.append('%s: %s' % (type(e).__name__, e))
                    raise
        return Context()


def stale_table(label):
    """A table that another writer has changed (it added channel) after this job loaded it."""
    catalog, table = mini_iceberg(BUGWORK / ('m7-' + label))
    table.append(shop.orders(1))
    stale = catalog.load_table('sales.orders')
    other = catalog.load_table('sales.orders')
    with other.update_schema() as change:
        change.add_column('channel', StringType())
    return catalog, stale


env = {'StringType': StringType, 'CommitFailedException': CommitFailedException}
catalog, stale = stale_table('code')
sink = []
try:
    run_py(b['code'], env)['add_region'](Spy(stale, sink))
    ended = 'finished'
except RuntimeError as e:
    ended = 'RuntimeError: %s' % e
expect(ended == 'RuntimeError: could not add the column' and sink == [CLASH] * 3, 'the code tries 3 times on the same table object, every try fails with the message of the recording, and the job gives up; the table has: %s' % names_of(catalog.load_table('sales.orders')), GB)
expect('region' not in names_of(catalog.load_table('sales.orders')), 'the table never got the column region', GB)
catalog, stale = stale_table('fix')
sink = []
run_py(b['fix'], env)['add_region'](types.SimpleNamespace(load_table=lambda name: Spy(catalog.load_table(name), sink)), 'sales.orders')
expect(sink == [] and names_of(catalog.load_table('sales.orders')).endswith('total_cents, channel, region') and names_of(catalog.load_table('sales.orders')).split(', ')[-2:] == RC['ice_race']['schema']['columns'].split(', ')[-2:],
       'the fix loads the table first, so the change works at the first try and the table has channel and region, as in the recording', GB)


class Racy:
    """A catalog that lets another writer commit right after the job has loaded the table, once: the table that the job holds is stale at once."""

    def __init__(self, cat, sink):
        self.cat, self.sink, self.armed = cat, sink, True

    def load_table(self, name):
        table = self.cat.load_table(name)
        if self.armed:
            self.armed = False
            with self.cat.load_table(name).update_schema() as change:
                change.add_column('store_name', StringType())
        return Spy(table, self.sink)


catalog, table = mini_iceberg(BUGWORK / 'm7-racy')
table.append(shop.orders(1))
sink = []
run_py(b['fix'], env)['add_region'](Racy(catalog, sink), 'sales.orders')
expect(sink == [CLASH] and names_of(catalog.load_table('sales.orders')).split(', ')[-2:] == ['store_name', 'region'], 'when another writer commits right after the load, the first try fails with the same message, and the second try loads the table again and works', GB)

# ---- mission 8: a clean up that deletes the data ---------------------------------------------------------------------------------------
b = BUGS['m8-bug-cleanup']
ADOPTED = {}
for label, code in (('code', b['code']), ('fix', b['fix'])):
    work = BUGWORK / ('m8-' + label)
    plain = work / 'lake' / 'plain'
    for day in (1, 2, 3):
        (plain / ('day=2026-03-%02d' % day)).mkdir(parents=True)
        pq.write_table(shop.orders(day), plain / ('day=2026-03-%02d' % day) / 'part-0.parquet')
    catalog, table = mini_iceberg(work / 'lake' / 'iceberg')
    files = [str(p) for p in sorted(plain.rglob('*.parquet'))]
    here = os.getcwd()
    os.chdir(work)
    try:
        run_py(code, {'table': table, 'files': files, 'shutil': shutil})
    finally:
        os.chdir(here)
    ice = L.Iceberg(work / 'lake' / 'iceberg', lambda p: pathlib.Path(p.replace('file://', '')))
    live = ice.live(ice.current())
    try:
        read = '%d rows' % len(catalog.load_table('sales.orders').scan().to_arrow())
    except Exception as e:              # noqa: BLE001
        read = type(e).__name__
    ADOPTED[label] = {'read': read, 'listed': len(live), 'there': len([p for p in live if ice.where(p).exists()]), 'own': len(list(ice.dir.rglob('*.parquet'))), 'plain': len(list(plain.rglob('*.parquet'))) if plain.exists() else None}
expect(ADOPTED['code'] == {'read': RC['adopt']['delete']['error'], 'listed': 3, 'there': 0, 'own': RC['adopt']['iceberg']['own_files'], 'plain': None},
       'after the script of the lesson the manifest lists 3 files, none of them is on disk, the table folder holds %d data files of its own, and the read fails with %s as in the recording: %s' % (ADOPTED['code']['own'], RC['adopt']['delete']['error'], ADOPTED['code']), GB)
expect(ADOPTED['fix'] == {'read': '150 rows', 'listed': 3, 'there': 3, 'own': 0, 'plain': 3}, 'after the fix the table lists the same 3 files, all 3 are on disk, and the table reads 150 rows: %s' % ADOPTED['fix'], GB)
shutil.rmtree(BUGWORK, ignore_errors=True)

# ----------------------------------------------------------------------------------------------------------------------
# 3p. The numbers that the lessons write by hand
# ----------------------------------------------------------------------------------------------------------------------
stage('3p. The numbers by hand')
G19 = 'hand-typed numbers'
HAND, DOCS = {}, {}
MC = MINE['counts']


def claim(tokens, text, ok):
    for t_ in tokens.split():
        HAND[t_] = (text, bool(ok))


part_hex = re.search(r'"lower_bound": "(0x[0-9a-f]+)"', RX['ice.tour.manifest_list']).group(1)
claim('1970 5023 20515', 'the first manifest holds day %s: 0x5023 read from the right is %d days after 1970-01-01, and that is %s' % (part_hex, int.from_bytes(bytes.fromhex(part_hex[2:]), 'little'), dt.date(1970, 1, 1) + dt.timedelta(days=20515)),
      part_hex == '0x23500000' and int.from_bytes(bytes.fromhex(part_hex[2:]), 'little') == 0x5023 == 20515 and dt.date(1970, 1, 1) + dt.timedelta(days=20515) == dt.date(2026, 3, 3))
claim('32', 'the byte 0x32 of the upper bound of order_id is 50', int('32', 16) == 50 and int.from_bytes(bytes.fromhex('3200000000000000'), 'little') == 50)
claim('19', 'the snapshot ids of the Iceberg tour are positive and below 2^63, which is a number of up to 19 digits (this run: %s digits)' % sorted(SNAPSHOT_DIGITS),
      all(0 < i_ < 2 ** 63 for i_ in SNAPSHOT_IDS) and len(str(2 ** 63 - 1)) == 19 and max(SNAPSHOT_DIGITS) <= 19)
claim('199', 'with the code of the bug scene of mission 3 the four files hold %d rows' % SUM_BUG, SUM_BUG == 199)
claim('58', 'a wrong option: the records that the delete added plus the rows that the update changed (%d + %d)' % (MC['delta_rows']['delete']['added_records'], MC['delta_rows']['update']['updated']),
      MC['delta_rows']['delete']['added_records'] + MC['delta_rows']['update']['updated'] == 58)
claim('246', 'a wrong option: the rows that the table kept after the refused delete, minus one (%d - 1)' % MC['ice_race']['deletes_same']['rows'], MC['ice_race']['deletes_same']['rows'] - 1 == 246)
claim('297', 'a wrong option: the rows of the table after the crash plus the 30 rows of the writer that was killed (%d + 30)' % MC['ice_race']['crash']['rows'],
      MC['ice_race']['crash']['rows'] + 30 == 297 and 'count=30' in F['iceberg_race.py'])
cp_ = MC['delta_health']['checkpoint']
claim('0.7 70 100000', 'the checkpoint of %d KB for %d files is %.2f KB for each file, and 100,000 files give %.1f MB, which the lesson rounds to 70 MB' % (cp_['kb'], cp_['adds'], cp_['kb'] / cp_['adds'], cp_['kb'] / cp_['adds'] * 100000 / 1000),
      round(cp_['kb'] / cp_['adds'], 1) == 0.7 and round(cp_['kb'] / cp_['adds'] * 100000 / 10000) * 10 == 70)
claim('1.7', 'delta-rs is the package deltalake %s' % VERSIONS['deltalake'], VERSIONS['deltalake'].startswith('1.7.'))
claim('0.12', 'PyIceberg is the package pyiceberg %s' % VERSIONS['pyiceberg'], VERSIONS['pyiceberg'].startswith('0.12.'))
claim('1440 43200', 'a commit a minute is 24 x 60 = 1,440 a day and 30 x 1,440 = 43,200 in a month', 24 * 60 == 1440 and 30 * 1440 == 43200)
claim('1100', 'three years are 3 x 365 = %d days, about 1,100 daily folders' % (3 * 365), round(3 * 365, -2) == 1100)
claim('00000000000000000003', 'the commit file of version 3 is named by its version in 20 digits, and the delete case of the coding round holds it',
      len('00000000000000000003') == 20 and (HERE / 'round' / 'cases' / 'delete' / '_delta_log' / '00000000000000000003.json').is_file())
claim('22', 'the nine logs of the coding round ask for %d versions in all' % sum(len(c['asks']) for c in ROUND['scenarios']), sum(len(c['asks']) for c in ROUND['scenarios']) == 22)
DOCS.update({'08': 'a clock time in the made-up incident of the scene (08:15 and 08:40)', '2000': 'the made-up number of orders that the nightly job of the decision scene corrects'})
for claim_, ok in sorted({text: ok for text, ok in HAND.values()}.items()):
    expect(ok, 'a number that the lessons write by hand: %s' % claim_, G19)

TOKEN = re.compile(r'\d[\d,.]*\d|\d')
SKIP_KEYS = {'code', 'fix', 'sol', 'starter', 'id', 'color', 'file', 'cmd'}


def known_numbers(root):
    """Every number that the recording holds, as it is, rounded to 0, 1 and 2 decimals, and in thousands, millions and billions; every number inside a recorded text."""
    out = set()

    def walk(x):
        if isinstance(x, dict):
            for k, v in x.items():
                walk(k)
                walk(v)
        elif isinstance(x, list):
            for v in x:
                walk(v)
        elif isinstance(x, (int, float)) and not isinstance(x, bool):
            out.add(str(x))
            for d in (0, 1, 2):
                out.add('%.*f' % (d, x))
                out.add(('%.*f' % (d, x)).rstrip('0').rstrip('.') if d else '%.0f' % x)
            if abs(x) >= 1000:
                for unit in (1e3, 1e6, 1e9, 1e12, 1e15):
                    v = abs(x) / unit
                    if 1 <= v < 1000:
                        out.add('%.*f' % (2 if v < 10 else 1 if v < 100 else 0, v))
                out.add('%.1f' % (abs(x) / 1e6))
        elif isinstance(x, str):
            out.update(m.group(0).replace(',', '') for m in TOKEN.finditer(x))
    walk(root)
    return out


def hand_typed(strings, known, explained):
    """The numbers of two digits or more in the text of the lessons (not the code) that neither the recording nor the lists above explain: {number: where}."""
    out = {}
    for path, s in strings:
        if path.rsplit('.', 1)[-1] in SKIP_KEYS:
            continue
        for m in TOKEN.finditer(s):
            tok = m.group(0).replace(',', '')
            if sum(ch_.isdigit() for ch_ in tok) >= 2 and tok not in known and tok not in explained:
                out.setdefault(tok, path)
    return out


KNOWN = known_numbers({k: v for k, v in REAL.items() if k != 'files'}) | known_numbers({k: v for k, v in ROUND.items() if k != 'files'})
loose = hand_typed(STRINGS, KNOWN, set(HAND) | set(DOCS))
expect(not loose, 'every number of two digits or more in the text of the lessons is in the recording or is explained in this file%s' % ('' if not loose else ': ' + ', '.join('%s (%s)' % kv for kv in sorted(loose.items()))), G19)
control_ = hand_typed(STRINGS + [('control', 'The load takes 4,321 rows.')], KNOWN, set(HAND) | set(DOCS))
expect(set(control_) == {'4321'}, 'the scan finds a number that somebody types into a lesson and the recording does not hold (the control found: %s)' % sorted(control_), G19)
control_ = hand_typed([(p, s.replace('**199**', '**198**')) for p, s in STRINGS], KNOWN, set(HAND) | set(DOCS))
expect(set(control_) == {'198'}, 'the scan finds a number of a lesson that has one digit changed: 199 written as 198 (the control found: %s)' % sorted(control_), G19)

# ----------------------------------------------------------------------------------------------------------------------
# 8. What this file worked out, compared with the recording. Then the controls: one value of the recording is changed at a time.
# ----------------------------------------------------------------------------------------------------------------------
stage('8. The comparison with the recording')


def leaf_paths(o, path=()):
    """The path of every value of a tree of dicts and lists (an empty dict or list is a value)."""
    if isinstance(o, dict) and o:
        for k, v in o.items():
            yield from leaf_paths(v, path + (k,))
    elif isinstance(o, list) and o:
        for i, v in enumerate(o):
            yield from leaf_paths(v, path + (i,))
    else:
        yield path


def cmp_tree(mine, real, path, group):
    if isinstance(mine, dict):
        expect(isinstance(real, dict), '%s is a set of counts' % path, group)
        if isinstance(real, dict):
            for k in mine:
                if k not in real:
                    expect(False, '%s has no %s' % (path, k), group)
                else:
                    cmp_tree(mine[k], real[k], path + '.' + k, group)
    elif isinstance(mine, list):
        ok = isinstance(real, list) and len(mine) == len(real)
        expect(ok, '%s has %d items' % (path, len(mine)), group)
        if ok:
            for i, (a, b) in enumerate(zip(mine, real)):
                cmp_tree(a, b, '%s[%d]' % (path, i), group)
    else:
        expect(mine == real and type(mine) is type(real), '%s is %r in the recording and %r here' % (path, real, mine), group)
        if SINK is None:
            counts['values compared'] = counts.get('values compared', 0) + 1


def compare(real, only=None):
    """Everything this file worked out against the recording. `only` = ('tables' | 'counts' | 'text', name) limits it to one item (the controls use that)."""
    wanted = lambda kind, name: only is None or only == (kind, name)       # noqa: E731
    if only is None:
        for name in real['tables']:
            expect(name in MINE['tables'], 'the recorded table %s is worked out in this file' % name, 'coverage')
        mine_leaves = {(g,) + p for g, c in MINE['counts'].items() for p in leaf_paths(c)}
        for g, c in real['counts'].items():
            for p in leaf_paths(c):
                expect((g,) + p in mine_leaves, 'the recorded count counts.%s.%s is worked out in this file' % (g, '.'.join(str(k) for k in p)), 'coverage')
        for name in real['text']:
            expect(MINE['text'].get(name) is not None or name in SEMANTIC or name in TREE_LINES, 'the recorded text %s is worked out in this file' % name, 'coverage')
    for name, rows in MINE['tables'].items():
        if not wanted('tables', name):
            continue
        t = real['tables'].get(name)
        if t is None:
            expect(False, 'the recording has no table %s' % name, 'tables')
            continue
        rec, skip = t['rows'], PARTIAL.get(name, set())
        first = None
        if len(rec) != len(rows):
            first = 'it has %d rows and this file worked out %d' % (len(rec), len(rows))
        else:
            for i, (a, b) in enumerate(zip(rec, rows)):
                if len(a) != len(b):
                    first = 'row %d has %d cells and this file worked out %d' % (i, len(a), len(b))
                    break
                for j in range(len(b)):
                    if j not in skip and (a[j] != b[j] or type(a[j]) is not type(b[j])):
                        first = 'row %d, column %s: the recording has %r and this file worked out %r' % (i, t['cols'][j], a[j], b[j])
                        break
                if first:
                    break
        expect(first is None, 'the table %s is the one that this file worked out%s' % (name, ': ' + first if first else ''), 'tables')
        if SINK is None and first is None:
            counts['cells compared'] = counts.get('cells compared', 0) + sum(len(r_) for r_ in rows)
    for name, c in MINE['counts'].items():
        if not wanted('counts', name):
            continue
        if name not in real['counts']:
            expect(False, 'the recording has no counts %s' % name, 'counts')
        else:
            cmp_tree(c, real['counts'][name], 'counts.' + name, 'counts')
    for name, text in MINE['text'].items():
        if wanted('text', name) and text is not None:
            expect(real['text'].get(name) == text, 'the recorded text %s is the one that this file worked out' % name, 'texts')
    for name, fn in SEMANTIC.items():
        if wanted('text', name):
            try:
                ok = bool(fn(real['text'][name]))
            except Exception:           # noqa: BLE001  (a text that cannot be read is a text that differs)
                ok = False
            expect(ok, 'the recorded dump %s is the one that this file read from the files (compared without the random ids)' % name, 'texts')
    for name, lines in TREE_LINES.items():
        if wanted('text', name):
            expect(sorted(real['text'][name].split('\n')) == lines, 'the recorded listing %s holds the files that this file found (the order is the order of the lesson)' % name, 'texts')


compare(REAL)
expect(len(MINE['counts']) > 0 and FROM_FILES[0] > 300, 'this file worked out %d recorded values from the files and read %d again from the printed lines' % (FROM_FILES[0], FROM_LINES[0]), 'coverage')

stage('8b. The controls')
rnd = random.Random(20261218)


def mutate(v):
    if isinstance(v, bool):
        return not v
    if isinstance(v, int):
        return v + 1
    if isinstance(v, float):
        return v + 0.5
    if isinstance(v, str):
        return v + 'x'
    return 0


def deep(o):
    return json.loads(json.dumps(o))


def noticed(make, what, only):
    global SINK
    SINK = []
    try:
        compare(make(), only)
        hit = bool(SINK)
    finally:
        SINK = None
    expect(hit, 'control: %s was not noticed' % what, 'controls')


def set_at(o, path, v):
    for k in path[:-1]:
        o = o[k]
    o[path[-1]] = v


def bump_number(text):
    """The text with its first number (one that is not part of a label such as u1 or f3) made one larger, or None when it has no such number."""
    m = re.search(r'(?<![\w.])\d+(?![\w.])', text)
    return None if m is None else text[:m.start()] + str(int(m.group(0)) + 1) + text[m.end():]


for name, rows in MINE['tables'].items():
    skip = PARTIAL.get(name, set())
    cells = [(i, j) for i, row in enumerate(rows) for j in range(len(row)) if j not in skip]
    for i, j in rnd.sample(cells, min(len(cells), 4)):
        def make(name=name, i=i, j=j):
            r2 = dict(REAL, tables=dict(REAL['tables']))
            t = deep(REAL['tables'][name])
            t['rows'][i][j] = mutate(t['rows'][i][j])
            r2['tables'][name] = t
            return r2
        noticed(make, 'the cell in row %d, column %d of %s was changed' % (i, j, name), ('tables', name))

    def drop(name=name):
        r2 = dict(REAL, tables=dict(REAL['tables']))
        t = deep(REAL['tables'][name])
        t['rows'].pop()
        r2['tables'][name] = t
        return r2
    noticed(drop, 'the last row of %s was removed' % name, ('tables', name))

    def extra(name=name):
        r2 = dict(REAL, tables=dict(REAL['tables']))
        t = deep(REAL['tables'][name])
        t['rows'].append(list(t['rows'][0]))
        r2['tables'][name] = t
        return r2
    noticed(extra, 'a row was added to %s' % name, ('tables', name))

for name, c in MINE['counts'].items():
    paths = list(leaf_paths(c))
    for path in (paths if len(paths) <= 40 else rnd.sample(paths, 40)):
        def make(name=name, path=path):
            r2 = dict(REAL, counts=dict(REAL['counts']))
            cc = deep(REAL['counts'][name])
            cur = cc
            for k in path:
                cur = cur[k]
            set_at(cc, path, mutate(cur))
            r2['counts'][name] = cc
            return r2
        noticed(make, 'the value %s of counts.%s was changed' % ('/'.join(str(k) for k in path), name), ('counts', name))
for name, text in MINE['text'].items():
    if text is not None:
        def make(name=name):
            r2 = dict(REAL, text=dict(REAL['text']))
            r2['text'][name] = REAL['text'][name] + ' '
            return r2
        noticed(make, 'the text %s was changed' % name, ('text', name))
for name in list(SEMANTIC) + list(TREE_LINES):
    def make(name=name):
        r2 = dict(REAL, text=dict(REAL['text']))
        r2['text'][name] = REAL['text'][name] + 'x'
        return r2
    noticed(make, 'the dump %s got a letter at its end' % name, ('text', name))
    bumped = bump_number(REAL['text'][name])
    if bumped is not None and name in SEMANTIC:
        def make(name=name, bumped=bumped):
            r2 = dict(REAL, text=dict(REAL['text']))
            r2['text'][name] = bumped
            return r2
        noticed(make, 'the first number of the dump %s was made one larger' % name, ('text', name))
# the coverage guard sees a value that the recording has and this file does not work out
SINK = []
try:
    compare(dict(REAL, counts=dict(REAL['counts'], invented=dict(value=1))))
    hit = bool(SINK)
finally:
    SINK = None
expect(hit, 'control: a count that the recording holds and this file does not work out was not noticed', 'controls')

# ----------------------------------------------------------------------------------------------------------------------
# 9. The coding round: read a Delta table by hand
# ----------------------------------------------------------------------------------------------------------------------
stage('9. The coding round')
codes = {c['id']: c for c in DUMP['code']}
scenes = {s['id']: s for s in DUMP['scenes']}
expect('m8-ch:sol' in codes and codes['m8-ch:sol']['lang'] == 'python' and codes['m8-ch:sol']['code'].rstrip('\n') == ROUND['files']['solution'].rstrip('\n'), 'the solution of the coding round in the lesson is the replay that the checker ran', 'coding round')
expect('m8-ch:starter' in codes and codes['m8-ch:starter']['code'].rstrip('\n') == ROUND['files']['starter'].rstrip('\n'), 'the starter of the coding round in the lesson is the starter file of the round', 'coding round')
expect([scenes[i]['type'] for i in ('m8-ch', 'm8-ch-run', 'm8-ch-cmp')] == ['challenge', 'term', 'cmp'] and [scenes[i]['src'] for i in ('m8-ch', 'm8-ch-run', 'm8-ch-cmp')] == [None, 'rec', 'rec'], 'the coding round has a challenge, a recorded terminal replay and a recorded comparison', 'coding round')
expect((HERE / 'check_round.py').is_file() and (HERE / 'round' / 'gate_starter.py').is_file() and (HERE / 'round' / 'cases' / 'expected.json').is_file(), 'the checker, the starter and the nine logs that the lesson names are in the repository', 'coding round')
expect(all(re.fullmatch(r'\d{20}\.json', p.name) for p in (HERE / 'round' / 'cases' / 'append' / '_delta_log').glob('*.json')) and sorted(f for f in F if f.endswith('replay_log.py')) == ['replay_log.py'], 'a commit file of a log is named by 20 digits, as the lesson says', 'coding round')
r = runp([sys.executable, HERE / 'verify_round.py'] + (['--recapture'] if args.recapture else []), timeout=900)
m = re.search(r'verify_round: all checks passed \((\d+) checks, (\d+) controls\)', r.stdout)
expect(r.returncode == 0 and m, 'verify_round.py passes: ' + (r.stdout + r.stderr).strip()[-700:], 'coding round')
if m:
    counts['coding round checks'] = int(m.group(1))
    counts['coding round controls'] = int(m.group(2))

# ----------------------------------------------------------------------------------------------------------------------
# 10. The lint of the course
# ----------------------------------------------------------------------------------------------------------------------
stage('10. The lint')
r = runp(['node', ROOT / 'dev' / 'lint-content.js', 'table-formats'], cwd=ROOT)
expect(r.returncode == 0 and 'lint clean' in r.stdout, 'the lint of the course is clean: ' + (r.stdout + r.stderr)[-300:].replace('\n', ' '), 'lint')

# ----------------------------------------------------------------------------------------------------------------------
# 10. The whole recording again
# ----------------------------------------------------------------------------------------------------------------------
if args.recapture:
    stage('11. The recording again')
    tmp = pathlib.Path(tempfile.mkdtemp(prefix='tf-recapture-')) / 'real.js'
    r = runp(PY + [HERE / 'capture_tf.py', '--out', tmp], cwd=HERE, timeout=1800)
    if r.returncode:
        bad('the recorder failed: ' + (r.stdout + r.stderr)[-600:])
    else:
        again, was = load_real(tmp), json.loads(json.dumps(REAL))
        again['meta']['recorded_on'] = was['meta']['recorded_on']
        diff = []

        def walk(a, b, path):
            if isinstance(a, dict) and isinstance(b, dict):
                for k in sorted(set(a) | set(b)):
                    if k not in a or k not in b:
                        diff.append(path + '/' + k)
                    else:
                        walk(a[k], b[k], path + '/' + k)
            elif a != b:
                diff.append(path)
        walk(again, was, '')
        expect(not diff, 'the recording made again on this machine is js/real.js, apart from the date. It differs in: %s' % ', '.join(diff[:8]), 'recapture')
    shutil.rmtree(tmp.parent, ignore_errors=True)
else:
    print('note: --recapture was not given, so the recorder was not run again: the bytes of the second checkpoint and the sizes of the files that vary with the run were compared only where they cannot change.')

total = sum(counts.values())
print('checks: ' + ', '.join('%s %d' % (k, v) for k, v in counts.items()) + ' (%d in all, %.0f s)' % (total, time.time() - T0))
print('recorded values: %d worked out from the files on disk, %d read again from the lines that the programs printed' % (FROM_FILES[0], FROM_LINES[0]))
if problems:
    print('%d problem%s' % (len(problems), '' if len(problems) == 1 else 's'))
    sys.exit(1)
print('all checks passed')
