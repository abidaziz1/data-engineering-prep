# ---- says
The tests run your function on the nine real logs of the course, with the folder listed in both orders. The checkpoint file is a short stand-in: a replay does not need it.
# ---- data
cases = COURSE / 'verify' / 'round' / 'cases'
logs = {}
for folder in sorted(p for p in cases.iterdir() if p.is_dir()):
    logs[folder.name] = {f.name: (b'PAR1\x15\x04\x15\x80\x01\xff\xfePAR1' if f.suffix == '.parquet' else f.read_text(encoding='utf-8')) for f in sorted((folder / '_delta_log').iterdir())}
DATA = {'expected': json.loads((cases / 'expected.json').read_text(encoding='utf-8'))['cases'], 'logs': logs}
# ---- tests
import os
import tempfile

RIGHT = 'right for every version that is asked, with the folder listed both ways'
KEYS = ['version', 'files', 'rows', 'columns']


def named(x):
    return 'None' if x is None else 'a ' + type(x).__name__


def judge(want, got):
    """Nothing when the value says what delta-rs said, else a sentence about the first thing that is different."""
    if not isinstance(got, dict):
        return 'it returned %s, and it has to return a dict' % named(got)
    missing = [k for k in KEYS if k not in got]
    if missing:
        return 'the dict has no key ' + ' and no key '.join(repr(k) for k in missing)
    if type(got['version']) is not int or got['version'] != want['version']:
        return 'version: it returned %r, and the version that was read is %d' % (got['version'], want['version'])
    files = got['files']
    if not isinstance(files, list) or not all(isinstance(f, str) for f in files):
        return 'files: it returned %s, and it has to return a list of paths' % named(files)
    if files != want['files']:
        if sorted(files) == want['files']:
            return 'files: the paths are right, and the list is not sorted'
        extra, gone = len([f for f in files if f not in want['files']]), len([f for f in want['files'] if f not in files])
        return 'files: it lists %d, and there are %d live files (%d too many, %d missing)' % (len(files), len(want['files']), extra, gone)
    if type(got['rows']) is not int or got['rows'] != want['rows']:
        return 'rows: it returned %r, and the live files hold %d rows' % (got['rows'], want['rows'])
    columns = got['columns']
    if not isinstance(columns, list) or not all(isinstance(c, str) for c in columns):
        return 'columns: it returned %s, and it has to return a list of names' % named(columns)
    if columns != want['columns']:
        return 'columns: it returned %d names, the last one %r, and the table has %d, the last one %r' % (
            len(columns), columns[-1] if columns else None, len(want['columns']), want['columns'][-1])
    return None


def listing(backwards):
    """Makes os.listdir and os.scandir give the folder in this order. Returns the function that puts them back."""
    real_list, real_scan = os.listdir, os.scandir

    def listdir(path='.'):
        return sorted(real_list(path), reverse=backwards)

    class Scan:
        def __init__(self, entries):
            self.entries = iter(entries)

        def __iter__(self):
            return self

        def __next__(self):
            return next(self.entries)

        def __enter__(self):
            return self

        def __exit__(self, *args):
            return False

        def close(self):
            pass

    def scandir(path='.'):
        with real_scan(path) as it:
            return Scan(sorted(it, key=lambda e: e.name, reverse=backwards))

    os.listdir, os.scandir = listdir, scandir

    def back():
        os.listdir, os.scandir = real_list, real_scan

    return back


def replay(case_name):
    log = DATA['logs'][case_name]
    for backwards in (False, True):
        folder = os.path.join(tempfile.mkdtemp(dir=home), '_delta_log')
        os.makedirs(folder)
        for i, name in enumerate(sorted(log)):
            path, content = os.path.join(folder, name), log[name]
            with open(path, 'wb') as f:
                f.write(content if isinstance(content, bytes) else content.encode('utf-8'))
            when = 1_700_000_000 + (len(log) - i if backwards else i) * 60          # a replay that sorts by time is right on one listing only
            os.utime(path, (when, when))
        back = listing(backwards)
        try:
            fresh()
            for want in DATA['expected'][case_name]['asks']:
                got = you.read_log(folder) if want['ask'] is None else you.read_log(folder, want['ask'])
                problem = judge(want, got)
                if problem:
                    asked = 'the newest version' if want['ask'] is None else 'version %d' % want['ask']
                    return 'Asked for %s%s: %s.' % (asked, ', with the folder listed backwards' if backwards else '', problem)
        finally:
            back()
    return RIGHT


def check(label, case_name, why, page=False):
    asks = [('newest' if a['ask'] is None else a['ask']) for a in DATA['expected'][case_name]['asks']]
    case(label, 'read_log(log_dir) and read_log(log_dir, version) on the log "%s"' % case_name, lambda: replay(case_name), RIGHT, why=why, page=page,
         data={'files in _delta_log': sorted(DATA['logs'][case_name]), 'versions asked': asks})


check('a delete', 'delete', 'A delete rewrites a file: one `remove` and one `add` in the same commit. The removed file is not live any more.', page=True)
check('three loads', 'append', 'Every commit adds one file. The newest version has all three.')
check('an overwrite', 'overwrite', 'An overwrite removes every file and adds one.')
check('a restore', 'restore', 'One path is removed and later added again. A list of removed paths that only grows loses it.')
check('a compaction', 'compaction', 'The actions of a compaction say `dataChange` false. They still change which files are live.')
check('a new column', 'evolve', 'A later `metaData` action replaces the columns. Older versions keep the older ones.')
check('a vacuum', 'vacuum', 'A vacuum writes commits with no `add` and no `remove`. The version still moves on.')
check('a checkpoint', 'checkpoint', 'A checkpoint and `_last_checkpoint` are in the folder and are not commits.')
check('the ten versions of mission 3', 'history', 'Appends, a delete, an update, a merge, a compaction and a checkpoint, one after another.')
# ---- right: Keep the live files in a dict, and follow add and remove in version order
# ---- wrong: Add every file and ignore remove
import json
import os
import re

COMMIT = re.compile(r'\d{20}\.json')


def read_log(log_dir, version=None):
    names = [n for n in os.listdir(log_dir) if COMMIT.fullmatch(n)]
    commits = sorted((int(n[:20]), n) for n in names)
    if version is None:
        version = commits[-1][0]

    live, columns = {}, None
    for number, name in commits:
        if number > version:
            break
        with open(os.path.join(log_dir, name)) as f:
            for line in f.read().splitlines():
                action = json.loads(line)
                if 'add' in action:
                    live[action['add']['path']] = action['add']
                elif 'metaData' in action:
                    schema = json.loads(action['metaData']['schemaString'])
                    columns = [field['name'] for field in schema['fields']]

    rows = sum(json.loads(a['stats'])['numRecords'] for a in live.values())
    return {'version': version, 'files': sorted(live), 'rows': rows, 'columns': columns}
# ---- wrong: Read the commits in the order of the folder
import json
import os
import re

COMMIT = re.compile(r'\d{20}\.json')


def read_log(log_dir, version=None):
    names = [n for n in os.listdir(log_dir) if COMMIT.fullmatch(n)]
    commits = [(int(n[:20]), n) for n in names]
    if version is None:
        version = max(number for number, name in commits)

    live, columns = {}, None
    for number, name in commits:
        if number > version:
            continue
        with open(os.path.join(log_dir, name)) as f:
            for line in f.read().splitlines():
                action = json.loads(line)
                if 'add' in action:
                    live[action['add']['path']] = action['add']
                elif 'remove' in action:
                    live.pop(action['remove']['path'], None)
                elif 'metaData' in action:
                    schema = json.loads(action['metaData']['schemaString'])
                    columns = [field['name'] for field in schema['fields']]

    rows = sum(json.loads(a['stats'])['numRecords'] for a in live.values())
    return {'version': version, 'files': sorted(live), 'rows': rows, 'columns': columns}
# ---- mutant: takes every file that starts with a digit
[n for n in os.listdir(log_dir) if COMMIT.fullmatch(n)]
# =>
[n for n in os.listdir(log_dir) if n[0].isdigit()]
# ---- mutant: keeps the first columns
elif 'metaData' in action:
# =>
elif 'metaData' in action and columns is None:
# ---- mutant: skips actions with dataChange false
if 'add' in action:
# =>
if 'add' in action and action['add']['dataChange']:
# ---- mutant: reads the statistics as an object
json.loads(a['stats'])['numRecords']
# =>
a['stats']['numRecords']
