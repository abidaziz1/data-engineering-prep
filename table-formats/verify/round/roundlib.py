"""The coding round of mission 8: read a Delta table by hand.

The learner writes read_log(log_dir, version=None). It gets the _delta_log folder of a Delta table and says what the table held at one version: the version, the live data files,
the number of rows and the columns. cases/ holds nine logs that delta-rs wrote (make_cases.py), and cases/expected.json holds what delta-rs said about every version that a case asks for.
check_replay() runs a replay in a new Python process for each case, once with the folder listed in ascending order and once in descending order, and compares what it returned with
what delta-rs said. It never reads the code of the replay, so any replay that behaves correctly passes. It needs only the standard library.

Nothing here ran Spark, Iceberg or a catalog. The logs are real. The folders hold the log and no data file, because a replay reads only the log.
"""
import collections
import concurrent.futures
import json
import os
import pathlib
import shutil
import subprocess
import sys
import tempfile
import textwrap

HERE = pathlib.Path(__file__).resolve().parent
CASES_DIR = HERE / 'cases'
sys.dont_write_bytecode = True

# What read_log returns, in the order that the checker looks at it. A replay is right in an ask when all four equal what delta-rs said about that version of the table.
KEYS = ['version', 'files', 'rows', 'columns']

# The report wraps a message at this many columns. The terminal of the lesson shows 93 columns at 1366 pixels and 100 at 1440 pixels (measured in Chromium).
WIDTH = 88

# A replay that does not end is stopped after this many seconds. The verifier makes it shorter for its own controls.
TIMEOUT = 60

# Every case is run with the folder listed both ways. A folder has no order that code may rely on, and a replay that does not sort the commits is right on only one of them.
LISTINGS = [('ascending', 'asc'), ('descending', 'desc')]

# id, title, the versions that are asked (None is the newest version), and what is special about the log. The verifier works the same facts out again from the logs with other code.
CASES = [
    {'id': 'append', 'title': 'Three loads', 'asks': [None, 1], 'what': 'Three appends, one file each. Nothing is removed'},
    {'id': 'delete', 'title': 'A delete', 'asks': [None, 2], 'what': 'A delete of one order rewrites its file: a remove and an add in the same commit'},
    {'id': 'overwrite', 'title': 'An overwrite', 'asks': [None, 2, 0], 'what': 'A new day replaces the table: every file is removed and one is added'},
    {'id': 'restore', 'title': 'A restore', 'asks': [None, 3, 2], 'what': 'A restore brings back the file that a delete removed, so one path is removed and added again'},
    {'id': 'compaction', 'title': 'A compaction', 'asks': [None, 3], 'what': 'Four small files become one. The actions say dataChange false, and no row changes'},
    {'id': 'evolve', 'title': 'A new column', 'asks': [None, 2], 'what': 'A load with a new column writes a second metaData action. Older versions keep the older columns'},
    {'id': 'vacuum', 'title': 'A vacuum', 'asks': [None, 3], 'what': 'A vacuum writes two commits with no add and no remove. The files stay, and the version moves on'},
    {'id': 'checkpoint', 'title': 'A checkpoint', 'asks': [None, 3, 2], 'what': 'A checkpoint file sits next to the commits, and a whole day is deleted: a remove with no add'},
    {'id': 'history', 'title': 'The ten versions of mission 3', 'asks': [None, 4, 8], 'what': 'Appends, a delete, an update, a merge, a checkpoint, a compaction and the delete of a day'},
]


def expected():
    """What delta-rs said: {'meta': {...}, 'cases': {id: {'operations': [...], 'asks': [{'ask', 'version', 'files', 'rows', 'columns'}]}}}."""
    return json.loads((CASES_DIR / 'expected.json').read_text())


def ask_name(ask):
    return 'the newest version' if ask is None else 'version %d' % ask


def _tname(x):
    return 'None' if x is None else 'a ' + type(x).__name__


def _surplus(a, b):
    """How many items of a are not in b, counting repeats."""
    return sum((collections.Counter(a) - collections.Counter(b)).values())


def judge_ask(want, got):
    """None when the returned value says what delta-rs said, else a short sentence about the first thing that is different."""
    if not isinstance(got, dict):
        return 'it returned %s, and a right replay returns a dict' % _tname(got)
    missing = [k for k in KEYS if k not in got]
    if missing:
        return 'the dict has no key %s' % ' and no key '.join(repr(k) for k in missing)
    if type(got['version']) is not int or got['version'] != want['version']:
        return 'version: it returned %r, and the version that was read is %d' % (got['version'], want['version'])
    files = got['files']
    if not isinstance(files, list) or not all(isinstance(f, str) for f in files):
        return 'files: it returned %s, and a right replay returns a list of paths' % _tname(files)
    if files != want['files']:
        if sorted(files) == want['files']:
            return 'files: the paths are right, and the list is not sorted'
        return 'files: it lists %d, and a right replay lists %d (%d too many, %d missing)' % (len(files), len(want['files']), _surplus(files, want['files']), _surplus(want['files'], files))
    if type(got['rows']) is not int or got['rows'] != want['rows']:
        return 'rows: it returned %r, and a right replay returns %d' % (got['rows'], want['rows'])
    columns = got['columns']
    if not isinstance(columns, list) or not all(isinstance(c, str) for c in columns):
        return 'columns: it returned %s, and a right replay returns a list of names' % _tname(columns)
    if columns != want['columns']:
        return 'columns: it returns %d names and the last is %s, and a right replay returns %d and the last is %s' % (
            len(columns), columns[-1] if columns else 'missing', len(want['columns']), want['columns'][-1])
    return None


def judge(want_asks, run):
    """What one run of a replay did, against what delta-rs said about the asks of the case."""
    if run['error']:
        return {'ok': False, 'said': 'It raised an error: ' + run['error'][:150]}
    if len(run['results']) != len(want_asks):
        return {'ok': False, 'said': 'It answered %d of %d asks.' % (len(run['results']), len(want_asks))}
    problems = []
    for want, res in zip(want_asks, run['results']):
        if res['error']:
            problem = 'it raised an error: ' + res['error'][:150]
        elif res.get('unusable'):
            problem = res['unusable'][:150]
        else:
            problem = judge_ask(want, res['returned'])
        if problem:
            problems.append((want['ask'], problem))
    if not problems:
        return {'ok': True, 'said': ''}
    said = 'Asked for %s, %s.' % (ask_name(problems[0][0]), problems[0][1])
    if len(problems) > 1:
        said += ' %d more ask%s wrong too.' % (len(problems) - 1, ' is' if len(problems) == 2 else 's are')
    return {'ok': False, 'said': said}


def set_mtimes(log, descending):
    """The modification times follow the order of the names, or the opposite order. A replay that sorts by time is right on one of the two listings."""
    names = sorted(p.name for p in pathlib.Path(log).iterdir())
    for i, name in enumerate(names):
        t = 1_700_000_000 + (len(names) - i if descending else i) * 60
        os.utime(pathlib.Path(log) / name, (t, t))


def run_replay(replay, case, listing, want_asks):
    """Run the replay on one case, with one listing, in a process of its own."""
    name, order = listing
    tmp = tempfile.mkdtemp(prefix='round-')
    try:
        log = pathlib.Path(tmp) / case['id'] / '_delta_log'
        shutil.copytree(CASES_DIR / case['id'] / '_delta_log', log)
        set_mtimes(log, order == 'desc')
        try:
            # -I keeps the folder of the replay and the settings of the user out of the run, and -X utf8 makes every machine read a file as UTF-8, as the recording did.
            r = subprocess.run([sys.executable, '-I', '-X', 'utf8', str(HERE / 'runner.py'), str(replay), str(log), order, json.dumps(case['asks'])], capture_output=True, text=True,
                               timeout=TIMEOUT, env=dict(os.environ, PYTHONDONTWRITEBYTECODE='1'))
            marks = [l for l in r.stdout.splitlines() if l.startswith('@@ROUND ')]
            if marks:
                run = _scrub(json.loads(marks[-1][len('@@ROUND '):]), tmp)
            else:
                run = {'error': 'The process wrote no result. ' + ((r.stderr.strip().split('\n') or [''])[-1]), 'results': []}
        except subprocess.TimeoutExpired:
            run = {'error': 'It did not finish in %d seconds.' % TIMEOUT, 'results': []}
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    out = judge(want_asks, run)
    out.update({'case': case['id'], 'listing': name, 'returned': [_summary(x) for x in run['results']]})
    return out


def _scrub(run, tmp):
    """The folder of the run is a temporary one, so its name is taken out of every message."""
    def clean(x):
        return x.replace(tmp, '<folder>') if isinstance(x, str) else x
    run['error'] = clean(run['error'])
    for res in run['results']:
        res['error'] = clean(res['error'])
        if res.get('unusable'):
            res['unusable'] = clean(res['unusable'])
    return run


def _summary(res):
    """What an ask returned, in numbers, for the lessons: the version, the number of files, the rows and the number of columns."""
    v = res.get('returned')
    if res.get('error') or res.get('unusable') or not isinstance(v, dict):
        return {'ask': res['ask'], 'version': None, 'files': None, 'rows': None, 'columns': None}
    n = lambda x: len(x) if isinstance(x, list) else None   # noqa: E731
    return {'ask': res['ask'], 'version': v.get('version'), 'files': n(v.get('files')), 'rows': v.get('rows'), 'columns': n(v.get('columns'))}


def check_replay(replay, listings=LISTINGS, jobs=4, cases=None):
    """Every case with every listing, in the order of CASES, and for each case in the order of the listings. `cases` (a list of ids) limits the run, for the controls of the verifier."""
    want = expected()['cases']
    work = [(case, listing) for case in CASES if cases is None or case['id'] in cases for listing in listings]
    with concurrent.futures.ThreadPoolExecutor(jobs) as pool:
        return list(pool.map(lambda w: run_replay(replay, w[0], w[1], want[w[0]['id']]['asks']), work))


def report(results):
    """The lines that check_round.py prints, and True when every case is right with both listings. A problem is said once, with the listings that have it."""
    lines, good = [], 0
    for case in CASES:
        bad = [r for r in results if r['case'] == case['id'] and not r['ok']]
        good += 0 if bad else 1
        lines.append('%s %-10s %s' % ('FAIL' if bad else 'PASS', case['id'], case['title']))
        said = {}
        for r in bad:
            said.setdefault(r['said'], []).append(r['listing'])
        for text, listings in said.items():
            head = '     on the %s %s: ' % (' and '.join(listings), 'listing' if len(listings) == 1 else 'listings')
            lines.extend(textwrap.wrap(head + text, width=WIDTH, subsequent_indent='     ', break_long_words=False, break_on_hyphens=False))
    lines.append('%d of %d cases right with both listings' % (good, len(CASES)))
    return lines, good == len(CASES)
