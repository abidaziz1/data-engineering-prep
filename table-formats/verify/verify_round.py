#!/usr/bin/env python3
"""Check the coding round of the table formats course: the logs, the checker, the replays and the recording (table-formats/js/round.js).

 1. The nine logs are read again with plain Python (json, pathlib and re: no delta-rs, no PyArrow). A second replay, written differently from the solution, gives the version, the live files,
    the rows and the columns of every ask. It equals what cases/expected.json says that delta-rs read (delta-rs counted the rows in the Parquet files, the replay adds up statistics), and it
    equals what js/round.js records. The facts that the lessons quote about a log are worked out from the log: which commit removes a file that a later commit adds again, which actions say
    dataChange false, the second metaData, the commits that hold no add and no remove, the checkpoint, and the statistics that are a text.
 2. The files that the recording holds are the files on disk. Every replay parses, and every wrong replay is the solution with a few lines changed.
 3. Every wrong replay is modelled by hand: what it returns for each ask is worked out from the log with the same mistake (adds only, a set difference, no dataChange false, the first
    schema, the order of the listing, every file that starts with a digit, statistics as an object). The solution and the seven wrong replays then run through the checker again, and every run
    equals the recording and the model.
 4. check_round.py runs as a learner runs it: exit code 0 and "9 of 9" for the solution, 1 for a wrong replay, and a clear message for a file that does not exist or does not parse.
 5. Controls. The judge refuses a version, a list of files, a number of rows or a list of columns that is off by one, and accepts a right answer. Replays that are the solution with one change
    (an error, no return value, a set, an unsorted list, a sort by modification time, every way that Python lists a folder, an endless loop, a call of os._exit) are right or wrong where
    they must be. Replays that are written another way and are right (a sort of the names as text, noise on the screen, the second replay of part 1) must pass. The logs on disk do not change.
 6. With --recapture the nine logs are made again with delta-rs (about 3 seconds): the operations, the number of files, the rows and the columns of every ask must equal the committed ones, the
    solution and the seven wrong replays must behave the same on the new logs (the names of the data files hold random ids, so only the numbers are compared), and capture_round.py must write
    js/round.js again. The allowances are the date of the recording and the Python version.

What this cannot show: Spark, Iceberg or a catalog. The folders hold the log and no data file, because a replay reads only the log.

Run:   python table-formats/verify/verify_round.py [--recapture] [--verbose]      (part 6 needs deltalake and pyarrow: pip install -r table-formats/verify/requirements.txt)
verify_tf.py runs this file with the same Python.
"""
import argparse
import ast
import copy
import difflib
import hashlib
import itertools
import json
import pathlib
import re
import subprocess
import sys
import tempfile
import time

sys.dont_write_bytecode = True
HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent.parent
ROUND = HERE / 'round'
sys.path.insert(0, str(ROUND))
import roundlib as R   # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument('--recapture', action='store_true', help='make the nine logs and the recording again (about 10 seconds, needs deltalake) and compare')
ap.add_argument('--verbose', '-v', action='store_true')
args = ap.parse_args()

problems, counts = [], {}


def bad(msg):
    problems.append(msg)
    print('PROBLEM:', msg)


def expect(cond, msg, group='checks'):
    counts[group] = counts.get(group, 0) + 1
    if not cond:
        bad(msg)
    elif args.verbose:
        print('ok:', msg)


def control(label, refused):
    """`refused` returns True when the checker did what it must. An error inside the control is a problem too: it must not look like a refusal."""
    counts['controls'] = counts.get('controls', 0) + 1
    try:
        ok = refused()
    except Exception as e:      # noqa: BLE001
        bad('control "%s" stopped with an error: %s: %s' % (label, type(e).__name__, e))
        return
    if not ok:
        bad('control "%s": the checker did not do what it must' % label)
    elif args.verbose:
        print('control ok:', label)


def load_round(path):
    text = pathlib.Path(path).read_text()
    return json.loads(text[text.index('LAB.round = ') + len('LAB.round = '):].rstrip().rstrip(';'))


REC = load_round(ROOT / 'table-formats' / 'js' / 'round.js')
EXP = R.expected()
WRONG = REC['order'][1:]
REPLAYS = {'solution': ROUND / 'gate_solution.py', **{w: ROUND / 'wrong' / ('%s.py' % w) for w in WRONG}}
IDS = [c['id'] for c in R.CASES]
MAX_LINE = 85
BOTH = [name for name, _ in R.LISTINGS]
SOLUTION = (ROUND / 'gate_solution.py').read_text()
NO_SORT = (ROUND / 'wrong' / 'no_sort.py').read_text()
TMP = tempfile.TemporaryDirectory(prefix='round-verify-')
TMPDIR = pathlib.Path(TMP.name)
SEQ = itertools.count(1)


def digest(folder):
    """One hash of the names and the bytes of every file under a folder."""
    h = hashlib.sha256()
    for p in sorted(pathlib.Path(folder).rglob('*')):
        if p.is_file():
            h.update(str(p.relative_to(folder)).encode() + b'\0' + p.read_bytes() + b'\0')
    return h.hexdigest()


CASES_BEFORE = digest(R.CASES_DIR)

# ----------------------------------------------------------------------------------------------------------------------
# 1. The nine logs, read again with plain Python
# ----------------------------------------------------------------------------------------------------------------------
# A second replay, written another way: a pathlib listing, a list of live paths in place of a dict, one statistic for each path, and a stop at the version that is asked.
BYHAND_SRC = '''import json
import pathlib


def read_log(log_dir, version=None):
    folder = pathlib.Path(log_dir)
    numbers = sorted(int(p.stem) for p in folder.iterdir() if p.suffix == '.json' and p.stem.isdigit() and len(p.stem) == 20)
    stop = numbers[-1] if version is None else version
    paths, rows, columns = [], {}, []
    for n in numbers[:numbers.index(stop) + 1]:
        for line in (folder / ('%020d.json' % n)).read_text().splitlines():
            kind, body = next(iter(json.loads(line).items()))
            if kind == 'add':
                if body['path'] not in paths:
                    paths.append(body['path'])
                rows[body['path']] = json.loads(body['stats'])['numRecords']
            elif kind == 'remove':
                paths = [p for p in paths if p != body['path']]
                rows.pop(body['path'], None)
            elif kind == 'metaData':
                columns = [f['name'] for f in json.loads(body['schemaString'])['fields']]
    return {'version': stop, 'files': sorted(paths), 'rows': sum(rows[p] for p in paths), 'columns': columns}
'''
BYHAND = {}
exec(compile(BYHAND_SRC, 'byhand', 'exec'), BYHAND)
by_hand = BYHAND['read_log']


def commits(case_id):
    """{version: [(kind, body), ...]} for the commit files of a log, read with json only."""
    out = {}
    for p in (R.CASES_DIR / case_id / '_delta_log').iterdir():
        if re.fullmatch(r'\d{20}\.json', p.name):
            out[int(p.name[:20])] = [next(iter(json.loads(l).items())) for l in p.read_text().splitlines()]
    return out


LOG = {i: commits(i) for i in IDS}
LISTED = {i: sorted(p.name for p in (R.CASES_DIR / i / '_delta_log').iterdir()) for i in IDS}


def paths_of(kind, version, case):
    return [b['path'] for k, b in LOG[case][version] if k == kind]


expect(IDS == list(EXP['cases']) == [c['id'] for c in REC['scenarios']] and len(IDS) == 9, 'roundlib, expected.json and the recording list the same nine cases in the same order: %s' % IDS, 'the nine logs')
expect(sorted(p.name for p in R.CASES_DIR.iterdir()) == sorted(IDS + ['expected.json']), 'cases/ holds a folder for each case and expected.json, and nothing else', 'the nine logs')
for cid in IDS:
    names = LISTED[cid]
    expect(sorted(p.name for p in (R.CASES_DIR / cid).iterdir()) == ['_delta_log'], 'case %s holds a _delta_log folder and no data file' % cid, 'the nine logs')
    commit_names = [n for n in names if re.fullmatch(r'\d{20}\.json', n)]
    expect(commit_names == ['%020d.json' % v for v in range(len(commit_names))] and len(commit_names) == len(LOG[cid]), 'case %s: the commits are the files named by 20 digits, numbered 0 to %d without a gap' % (cid, len(commit_names) - 1), 'the nine logs')
    other = [n for n in names if n not in commit_names]
    expect(all(n == '_last_checkpoint' or n.endswith('.checkpoint.parquet') for n in other), 'case %s: the folder holds the commits, and at most a checkpoint and _last_checkpoint: %s' % (cid, other), 'the nine logs')

for case in R.CASES:
    cid, want = case['id'], EXP['cases'][case['id']]
    expect(want['asks'] and [a['ask'] for a in want['asks']] == case['asks'], 'case %s: expected.json answers the asks of roundlib: %s' % (cid, case['asks']), 'the nine logs')
    first = [next(iter(LOG[cid][v]))[1]['operation'] for v in sorted(LOG[cid])]
    expect(want['operations'] == first, 'case %s: the operations of expected.json are the first line of each commit: %s' % (cid, first), 'the nine logs')
    for a in want['asks']:
        got = by_hand(str(R.CASES_DIR / cid / '_delta_log'), a['ask'])
        expect(got == {k: a[k] for k in R.KEYS}, 'case %s, %s: a replay of the log by hand gives what delta-rs read (version %d, %d files, %d rows, %d columns)' % (cid, R.ask_name(a['ask']), a['version'], len(a['files']), a['rows'], len(a['columns'])), 'replay by hand equals delta-rs')
    expect(all(a['version'] == len(LOG[cid]) - 1 for a in want['asks'] if a['ask'] is None), 'case %s: the newest version is the last commit' % cid, 'the nine logs')
    expect(all(a['version'] == a['ask'] for a in want['asks'] if a['ask'] is not None), 'case %s: an ask for a version gets that version' % cid, 'the nine logs')

# what the lessons quote about the logs
STATS = [(cid, v, b) for cid in IDS for v, actions in LOG[cid].items() for k, b in actions if k == 'add']
expect(STATS and all(type(b['stats']) is str and type(json.loads(b['stats'])['numRecords']) is int for _, _, b in STATS), 'the statistics of every add action (%d of them) are a text that holds JSON with an integer numRecords' % len(STATS), 'facts of the logs')
expect(all(type(b['dataChange']) is bool for cid in IDS for actions in LOG[cid].values() for k, b in actions if k in ('add', 'remove')), 'every add and remove action says dataChange with true or false', 'facts of the logs')
expect(all(type(next(iter(LOG[cid][v]))[1].get('operation')) is str and next(iter(LOG[cid][v]))[0] == 'commitInfo' for cid in IDS for v in LOG[cid]), 'every commit starts with a commitInfo action that names the operation', 'facts of the logs')
append, delete, overwrite, restore = LOG['append'], LOG['delete'], LOG['overwrite'], LOG['restore']
expect([sum(k == 'add' for k, _ in append[v]) for v in sorted(append)] == [1, 1, 1] and not any(k == 'remove' for v in append for k, _ in append[v]) and [k for k, _ in append[0]] == ['commitInfo', 'protocol', 'metaData', 'add']
       and [k for v in (1, 2) for k, _ in append[v]] == ['commitInfo', 'add', 'commitInfo', 'add'], 'the loads case: three commits with one add each, no remove, and one metaData action, in the first commit', 'facts of the logs')
gone, came = paths_of('remove', 3, 'delete'), paths_of('add', 3, 'delete')
expect(len(gone) == 1 and len(came) == 1 and gone[0] in paths_of('add', 0, 'delete') and came[0] not in sum((paths_of('add', v, 'delete') for v in (0, 1, 2)), []) and all(b['dataChange'] for k, b in delete[3] if k in ('add', 'remove')),
       'the delete case: version 3 removes the file that version 0 added and adds a new file, both with dataChange true', 'facts of the logs')
expect(sorted(paths_of('remove', 3, 'overwrite')) == sorted(sum((paths_of('add', v, 'overwrite') for v in (0, 1, 2)), [])) and len(paths_of('add', 3, 'overwrite')) == 1, 'the overwrite case: version 3 removes the three files that the loads added and adds one file', 'facts of the logs')
back = set(paths_of('add', 4, 'restore')) & set(paths_of('remove', 3, 'restore'))
expect(len(back) == 1 and set(paths_of('remove', 4, 'restore')) == set(paths_of('add', 3, 'restore')), 'the restore case: version 4 adds again the path that version 3 removed, and removes the file that version 3 added', 'facts of the logs')
comp = LOG['compaction']
expect(len(paths_of('remove', 4, 'compaction')) == 4 and len(paths_of('add', 4, 'compaction')) == 1 and all(b['dataChange'] is False for k, b in comp[4] if k in ('add', 'remove'))
       and json.loads(next(b for k, b in comp[4] if k == 'add')['stats'])['numRecords'] == 40 and sorted(paths_of('remove', 4, 'compaction')) == sorted(sum((paths_of('add', v, 'compaction') for v in range(4)), [])),
       'the compaction case: version 4 removes the four files of 10 rows and adds one file of 40 rows, every action with dataChange false', 'facts of the logs')
expect(sorted(json.loads(b['stats'])['numRecords'] for v in range(4) for k, b in comp[v] if k == 'add') == [10, 10, 10, 10], 'the four loads of the compaction case wrote one file of 10 rows each', 'facts of the logs')
evo = LOG['evolve']
meta = lambda case, v: [json.loads(b['schemaString'])['fields'] for k, b in LOG[case][v] if k == 'metaData']      # noqa: E731
expect(len(meta('evolve', 0)) == 1 and len(meta('evolve', 0)[0]) == 7 and len(meta('evolve', 3)) == 1 and len(meta('evolve', 3)[0]) == 8 and meta('evolve', 3)[0][-1]['name'] == 'channel' and not meta('evolve', 1) and not meta('evolve', 2),
       'the evolve case: version 0 writes 7 columns, version 3 writes a second metaData action with 8 columns, the last one channel, and versions 1 and 2 write none', 'facts of the logs')
vac = LOG['vacuum']
expect(sorted(vac) == list(range(6)) and all([k for k, _ in vac[v]] == ['commitInfo'] for v in (4, 5)) and [vac[v][0][1]['operation'] for v in (4, 5)] == ['VACUUM START', 'VACUUM END'], 'the vacuum case: versions 4 and 5 hold a commitInfo action and nothing else, VACUUM START and VACUUM END', 'facts of the logs')
for cid, at, extra in (('checkpoint', 3, 'delete a whole day'), ('history', 5, 'the ten versions of mission 3')):
    names = LISTED[cid]
    cp = [n for n in names if n.endswith('.checkpoint.parquet')]
    last = json.loads((R.CASES_DIR / cid / '_delta_log' / '_last_checkpoint').read_text())
    raw = (R.CASES_DIR / cid / '_delta_log' / cp[0]).read_bytes() if cp else b''
    try:
        raw.decode('utf-8')
        text = True
    except UnicodeDecodeError:
        text = False
    expect(cp == ['%020d.checkpoint.parquet' % at] and '_last_checkpoint' in names and last['version'] == at and raw[:4] == b'PAR1' and not text, 'the %s case holds the checkpoint of version %d and _last_checkpoint says version %d. The checkpoint is a Parquet file (PAR1) and not text that UTF-8 can read' % (cid, at, last['version']), 'facts of the logs')
    expect(sorted(LOG[cid]) == list(range(len(LOG[cid]))), 'the %s case still holds every commit from version 0, so a replay from the start works' % cid, 'facts of the logs')
expect(len(paths_of('remove', 3, 'checkpoint')) == 1 and not paths_of('add', 3, 'checkpoint') and len(paths_of('add', 4, 'checkpoint')) == 1 and paths_of('remove', 3, 'checkpoint')[0] in paths_of('add', 2, 'checkpoint'),
       'the checkpoint case: version 3 removes the file of day 3 (a remove and no add), and version 4 adds one file', 'facts of the logs')
expect([next(iter(LOG['history'][v]))[1]['operation'] for v in range(10)] == ['WRITE', 'WRITE', 'WRITE', 'DELETE', 'UPDATE', 'MERGE', 'WRITE', 'WRITE', 'OPTIMIZE', 'DELETE'], 'the history case holds the operations of mission 3 in order', 'facts of the logs')
expect(not any(b['dataChange'] for k, b in LOG['history'][8] if k in ('add', 'remove')), 'in the history case the OPTIMIZE of version 8 says dataChange false in every action', 'facts of the logs')
# a text sort is right because the names hold 20 digits; a number sort is the same
expect(all(sorted(n for n in LISTED[i] if re.fullmatch(r'\d{20}\.json', n)) == ['%020d.json' % v for v in sorted(LOG[i])] for i in IDS), 'the commit names sort as text in the same order as the versions, because the names are padded to 20 digits', 'facts of the logs')

# the table of one commit that the lesson shows
SAMPLE = REC['sample']
ids_seen = {}


def label(path):
    """The random id inside a file name becomes u1, u2 and so on, in the order of first sight. The partition folder is left out."""
    return re.sub(r'[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}', lambda m: ids_seen.setdefault(m.group(0), 'u%d' % (len(ids_seen) + 1)), path.split('/')[-1])


rows = []
for n, (kind, body) in enumerate(LOG[SAMPLE['case']][SAMPLE['version']], 1):
    flag = 'true' if kind in ('add', 'remove') and body['dataChange'] else 'false'
    if kind == 'commitInfo':
        what = 'The `operation` is %s' % body['operation']
    elif kind == 'add':
        what = 'The `path` is `%s`, `dataChange` is %s, and `stats` is a text that holds `numRecords` %d' % (label(body['path']), flag, json.loads(body['stats'])['numRecords'])
    elif kind == 'remove':
        what = 'The `path` is `%s`, and `dataChange` is %s' % (label(body['path']), flag)
    else:
        what = 'The `%s` action' % kind
    rows.append([str(n), kind, what])
expect(SAMPLE['rows'] == rows and SAMPLE['cols'] == ['Line', 'Action', 'What it holds'] and (SAMPLE['case'], SAMPLE['version']) == ('delete', 3), 'the commit file that the lesson shows (delete, version 3) is what the file says, line by line: %s' % [r[1] for r in rows], 'the table of one commit')
expect([r[1] for r in rows] == ['commitInfo', 'add', 'remove'] and all('/' not in r[2] for r in rows), 'the table holds a commitInfo, an add and a remove line, and no path with a folder', 'the table of one commit')

# the recording lists the cases as the logs say
for sc in REC['scenarios']:
    cid = sc['id']
    case = next(c for c in R.CASES if c['id'] == cid)
    want = EXP['cases'][cid]
    names = LISTED[cid]
    expect((sc['title'], sc['what'], sc['asks'], sc['operations']) == (case['title'], case['what'], case['asks'], want['operations']), 'the recording describes case %s as roundlib and delta-rs do' % cid, 'the recording')
    expect(sc['folder'] == {'commits': len(LOG[cid]), 'checkpoint': any(n.endswith('.checkpoint.parquet') for n in names), 'last_checkpoint': '_last_checkpoint' in names}, 'the recording lists the folder of case %s: %s' % (cid, sc['folder']), 'the recording')
    expect(sc['expected'] == [{'ask': a['ask'], 'version': a['version'], 'files': len(a['files']), 'rows': a['rows'], 'columns': len(a['columns']), 'last_column': a['columns'][-1]} for a in want['asks']], 'the recording says what a right replay returns for case %s: %s' % (cid, [(a['version'], len(a['files']), a['rows'], len(a['columns'])) for a in want['asks']]), 'the recording')
expect(sum(len(c['asks']) for c in REC['scenarios']) == 22 and sum(len(r) for r in REC['checks'].values()) == 8 * 18, 'the nine cases hold 22 asks, and the eight replays have 18 runs each', 'the recording')
expect(REC['meta']['deltalake'] == EXP['meta']['deltalake'] and REC['meta']['logs_made_on'] == EXP['meta']['made_on'] and REC['meta']['keys'] == R.KEYS and REC['meta']['listings'] == BOTH, 'the recording names the version of delta-rs, the date of the logs, the four keys and the two listings that the checker uses', 'the recording')
expect(REC['order'] == ['solution', 'adds_only', 'set_difference', 'skips_nodata', 'first_schema', 'no_sort', 'reads_every_file', 'stats_as_object'], 'the recording lists the solution and the seven wrong replays in the order of the lessons', 'the recording')

# ----------------------------------------------------------------------------------------------------------------------
# 2. The files
# ----------------------------------------------------------------------------------------------------------------------
expect(sorted(REC['files']) == sorted(['solution', 'starter'] + ['wrong/' + w for w in WRONG]), 'the recording holds the solution, the starter and one file for each wrong replay: %s' % sorted(REC['files']), 'files')
expect(sorted(p.stem for p in (ROUND / 'wrong').glob('*.py')) == sorted(WRONG) and len(WRONG) == 7, 'round/wrong holds the seven wrong replays of the recording and no other', 'files')
for key, text in REC['files'].items():
    path = {'solution': ROUND / 'gate_solution.py', 'starter': ROUND / 'gate_starter.py'}.get(key) or (ROUND / 'wrong' / (key.split('/')[1] + '.py'))
    expect(path.read_text() == text, 'the recorded file %s is the file on disk' % key, 'files')
    try:
        ast.parse(text)
        parsed = True
    except SyntaxError:
        parsed = False
    expect(parsed, 'the file %s parses' % key, 'files')
for w in WRONG:
    changed = [l for l in difflib.unified_diff(SOLUTION.splitlines(), REC['files']['wrong/' + w].splitlines(), n=0, lineterm='') if l[:1] in '+-' and not l.startswith(('---', '+++'))]
    expect(0 < len(changed) <= 12, 'the wrong replay %s is the solution with %d changed lines (it must be between 1 and 12)' % (w, len(changed)), 'files')
    expect(REC['diff'][w] == {'removed': [l[1:] for l in changed if l[0] == '-'], 'added': [l[1:] for l in changed if l[0] == '+']}, 'the recorded change of %s is the change on disk' % w, 'files')
expect(not any(len(l) > MAX_LINE for t in REC['files'].values() for l in t.splitlines()), 'no line of a replay is longer than %d characters: the code panel of the lesson shows 85 characters at 1366 pixels and 92 at 1440 pixels (measured in Chromium), so the solution does not scroll sideways on a laptop' % MAX_LINE, 'files')
expect(all(re.search(r'^def read_log\(log_dir, version=None\):$', t, re.M) for t in REC['files'].values()), 'every replay and the starter define read_log(log_dir, version=None)', 'files')
expect('NotImplementedError' in REC['files']['starter'] and all("'%s'" % k in REC['files']['starter'] for k in R.KEYS) and not re.search(r'COMMIT|listdir|json\.loads|sorted', REC['files']['starter']),
       'the starter names the four keys, raises NotImplementedError, and does not give the solution away', 'files')
imports = set(re.findall(r'^(?:import|from) (\w+)', SOLUTION, re.M))
expect(imports <= {'json', 'os', 're'}, 'the solution uses only the standard library: %s' % sorted(imports), 'files')

# ----------------------------------------------------------------------------------------------------------------------
# 3. The wrong replays, modelled by hand, and the runs of the checker
# ----------------------------------------------------------------------------------------------------------------------
def apply(case, versions, only_data=False, ignore_removes=False, first_schema=False, set_difference=False):
    """What a replay that applies the commits `versions` in that order holds: (live files in order, rows, columns). The options are the mistakes of the wrong replays."""
    live, columns, adds, removes = {}, None, [], []
    for v in versions:
        for kind, b in LOG[case][v]:
            if kind in ('add', 'remove') and only_data and not b['dataChange']:
                continue
            if kind == 'add':
                live[b['path']] = json.loads(b['stats'])['numRecords']
                adds.append(b['path'])
            elif kind == 'remove' and not ignore_removes:
                live.pop(b['path'], None)
                removes.append(b['path'])
            elif kind == 'metaData' and not (first_schema and columns is not None):
                columns = [f['name'] for f in json.loads(b['schemaString'])['fields']]
    if set_difference:
        live = {p: live[p] for p in dict.fromkeys(adds) if p not in set(removes)}
    return list(live), sum(live.values()), columns


def newest(case):
    return max(LOG[case])


def model(replay, case, ask):
    """What the replay returns for one ask, in the numbers of roundlib._summary, worked out from the log. None for every value is an error. `listing` is the order in which the folder is listed."""
    stop = newest(case) if ask is None else ask
    asc = [v for v in sorted(LOG[case]) if v <= stop]
    desc = list(reversed(asc))
    if replay == 'reads_every_file':
        cp = [int(n[:20]) for n in LISTED[case] if n.endswith('.checkpoint.parquet')]
        if cp and cp[0] <= stop:
            return None
        files, rows, columns = apply(case, asc)
    elif replay == 'stats_as_object':
        return None
    elif replay == 'no_sort':
        files, rows, columns = apply(case, desc)
    else:
        options = {'adds_only': {'ignore_removes': True}, 'set_difference': {'set_difference': True}, 'skips_nodata': {'only_data': True}, 'first_schema': {'first_schema': True}, 'solution': {}}[replay]
        files, rows, columns = apply(case, asc, **options)
    return {'ask': ask, 'version': stop, 'files': len(files), 'rows': rows, 'columns': len(columns)}


def modelled(replay, case, listing):
    """The `returned` list of a run: one summary for each ask, in the order of the asks."""
    asks = next(c for c in R.CASES if c['id'] == case)['asks']
    empty = lambda a: {'ask': a, 'version': None, 'files': None, 'rows': None, 'columns': None}      # noqa: E731
    out = []
    for a in asks:
        if replay == 'no_sort' and listing == 'ascending':
            m = model('solution', case, a)
        else:
            m = model(replay, case, a)
        out.append(m or empty(a))
    return out


def right_ask(case, a):
    want = next(x for x in EXP['cases'][case]['asks'] if x['ask'] == a)
    return want


def model_ok(replay, case, listing):
    """Is the replay right in every ask of the run, as the model says it returns the four values?"""
    for got in modelled(replay, case, listing):
        want = right_ask(case, got['ask'])
        if (got['version'], got['files'], got['rows'], got['columns']) != (want['version'], len(want['files']), want['rows'], len(want['columns'])):
            return False
    return True


LIVE = {k: R.check_replay(p) for k, p in REPLAYS.items()}


def keyed(runs):
    return [(r['case'], r['listing'], r['ok'], r['said'], r['returned']) for r in runs]


for k in REC['order']:
    expect(keyed(LIVE[k]) == keyed(REC['checks'][k]), 'replay %s: all 18 runs equal the recording' % k, 'runs equal the recording')
    expect([(r['case'], r['listing']) for r in LIVE[k]] == [(c, l) for c in IDS for l in BOTH], 'replay %s: the runs are the nine cases, each with the ascending and the descending listing, in that order' % k, 'runs equal the recording')
    for r in LIVE[k]:
        expect(r['returned'] == modelled(k, r['case'], r['listing']), 'replay %s, case %s, %s listing: what it returned is what a replay with this mistake returns, worked out from the log by hand' % (k, r['case'], r['listing']), 'wrong replays modelled by hand')
        expect(r['ok'] == model_ok(k, r['case'], r['listing']), 'replay %s, case %s, %s listing: the checker says %s, and the model of the mistake says %s' % (k, r['case'], r['listing'], 'right' if r['ok'] else 'wrong', 'right' if model_ok(k, r['case'], r['listing']) else 'wrong'), 'wrong replays modelled by hand')
EVERY = {(c, l) for c in IDS for l in BOTH}
WRONG_AT = {
    'solution': set(),
    'adds_only': {(c, l) for c in ('delete', 'overwrite', 'restore', 'compaction', 'vacuum', 'checkpoint', 'history') for l in BOTH},
    'set_difference': {('restore', l) for l in BOTH},
    'skips_nodata': {(c, l) for c in ('compaction', 'history') for l in BOTH},
    'first_schema': {('evolve', l) for l in BOTH},
    'no_sort': {(c, 'descending') for c in IDS if c != 'append'},
    'reads_every_file': {(c, l) for c in ('checkpoint', 'history') for l in BOTH},
    'stats_as_object': EVERY,
}
for k, where in WRONG_AT.items():
    got = {(r['case'], r['listing']) for r in LIVE[k] if not r['ok']}
    expect(got == where, 'replay %s is wrong exactly in %s (the checker says %d runs)' % (k, sorted(where) if len(where) < 6 else '%d runs' % len(where), len(got)), 'wrong where it must be')
expect(len(LIVE['solution']) == 18 and all(r['ok'] for r in LIVE['solution']) and all(not r['said'] for r in LIVE['solution']), 'the solution is right in all 18 runs, with nothing to say', 'wrong where it must be')
expect(all(r['ok'] for r in LIVE['no_sort'] if r['listing'] == 'ascending'), 'the replay that does not sort is right in every case with the ascending listing, so only the descending one shows the mistake', 'wrong where it must be')
expect(all(r['returned'][0]['files'] is None for r in LIVE['stats_as_object']) and all(r['said'].startswith('Asked for the newest version, it raised an error: TypeError:') for r in LIVE['stats_as_object']), 'the replay that reads the statistics as an object raises a TypeError at the first ask of every run', 'wrong where it must be')
expect(all(next(a for a in r['returned'] if a['ask'] is None)['files'] is None for r in LIVE['reads_every_file'] if r['case'] in ('checkpoint', 'history')) and all(r['ok'] for r in LIVE['reads_every_file'] if r['case'] not in ('checkpoint', 'history')), 'the replay that reads every file with a digit fails the newest version of the two cases with a checkpoint, and is right in the other seven cases', 'wrong where it must be')
# the first sentence of the messages that the lessons show
SAID = {k: next(r['said'] for r in LIVE[k] if not r['ok']) for k in WRONG}
expect(SAID['adds_only'].startswith('Asked for the newest version, files: it lists') and SAID['set_difference'].startswith('Asked for the newest version, files: it lists 2, and a right replay lists 3 (0 too many, 1 missing)')
       and SAID['first_schema'].startswith('Asked for the newest version, columns: it returns 7 names and the last is ordered_day, and a right replay returns 8 and the last is channel'), 'the first sentence of three of the messages says the number that is wrong and the number that is right: %s' % [SAID[k] for k in ('adds_only', 'set_difference', 'first_schema')], 'the messages')
expect(re.search(r'UnicodeDecodeError: .utf-8. codec can.t decode byte 0x[0-9a-f]{2} in position \d+: invalid (start|continuation) byte', SAID['reads_every_file']) and 'string indices must be integers' in SAID['stats_as_object'], 'the messages of the two replays that stop name the error: %s | %s' % (SAID['reads_every_file'], SAID['stats_as_object']), 'the messages')
# the decode error that the lesson names is the one that Python raises on the checkpoint file
for cid in ('checkpoint', 'history'):
    cp = next(R.CASES_DIR / cid / '_delta_log' / n for n in LISTED[cid] if n.endswith('.checkpoint.parquet'))
    try:
        cp.read_bytes().decode('utf-8')
        said = None
    except UnicodeDecodeError as e:
        said = 'UnicodeDecodeError: %s' % e
    run = next(r for r in LIVE['reads_every_file'] if r['case'] == cid and r['listing'] == 'ascending')
    if sys.version_info[:2] == tuple(int(x) for x in REC['meta']['python'].split('.')[:2]):
        expect(said and said in run['said'], 'case %s: the error of the replay is the error that Python raises when it decodes the checkpoint file as UTF-8: %s' % (cid, said), 'the messages')
    else:
        print('skipped: the text of the decode error (this is Python %d.%d, and the recording ran on %s)' % (sys.version_info[0], sys.version_info[1], REC['meta']['python']))
try:
    as_text = '{"numRecords": 1}'
    as_text['numRecords']
except TypeError as e:
    type_error = str(e)
if sys.version_info[:2] == tuple(int(x) for x in REC['meta']['python'].split('.')[:2]):
    expect(all('TypeError: ' + type_error in r['said'] for r in LIVE['stats_as_object']), 'the TypeError of the replay that reads the statistics as an object is the one that Python raises: %s' % type_error, 'the messages')
for k in REC['order']:
    lines, ok = R.report(LIVE[k])
    expect(REC['cli'][k] == '\n'.join(['python table-formats/verify/check_round.py my_replay.py'] + lines + ['exit code %d' % (0 if ok else 1)]), 'the recorded output of check_round.py for %s is what the report of its runs says' % k, 'runs equal the recording')

# ----------------------------------------------------------------------------------------------------------------------
# 4. check_round.py, as a learner runs it
# ----------------------------------------------------------------------------------------------------------------------
CLI = HERE / 'check_round.py'


def cli(replay, cwd=None):
    return subprocess.run([sys.executable, str(CLI), str(replay)], capture_output=True, text=True, timeout=300, cwd=cwd)


r = cli(REPLAYS['solution'])
expect(r.returncode == 0 and r.stdout.strip().splitlines()[-1] == '9 of 9 cases right with both listings' and len(re.findall(r'^PASS ', r.stdout, re.M)) == 9 and 'FAIL' not in r.stdout, 'check_round.py: exit code 0, nine PASS lines and "9 of 9" for the solution: %s' % r.stdout[-120:], 'check_round.py')
r = cli(REPLAYS['no_sort'])
expect(r.returncode == 1 and '1 of 9 cases right with both listings' in r.stdout and len(re.findall(r'^FAIL ', r.stdout, re.M)) == 8 and r.stdout.count('on the descending listing:') == 8 and 'on the ascending' not in r.stdout and 'both listings:' not in r.stdout,
       'check_round.py: exit code 1, eight FAIL lines, and every message names the descending listing for the replay that does not sort: %s' % r.stdout[-200:], 'check_round.py')
r = cli(REPLAYS['set_difference'])
expect(r.returncode == 1 and '8 of 9 cases right with both listings' in r.stdout and 'FAIL restore' in r.stdout and 'on the ascending and descending listings:' in r.stdout, 'check_round.py: exit code 1, restore named, and both listings named, for the replay that subtracts at the end', 'check_round.py')
r = cli(ROUND / 'gate_starter.py')
expect(r.returncode == 1 and '0 of 9 cases right with both listings' in r.stdout and 'NotImplementedError' in r.stdout, 'check_round.py: the starter is refused with its NotImplementedError', 'check_round.py')
r = cli(ROUND / 'does_not_exist.py')
expect(r.returncode != 0 and 'is not a file' in (r.stdout + r.stderr), 'check_round.py: a file that does not exist is refused with a message: %s' % (r.stdout + r.stderr).strip()[-120:], 'check_round.py')
for label, body, said in (('a file that does not parse', SOLUTION + '\ndef broken(:\n', 'SyntaxError'), ('a file without read_log', SOLUTION.replace('def read_log(', 'def read_logs('), 'AttributeError')):
    (TMPDIR / 'mine').mkdir(exist_ok=True)
    (TMPDIR / 'mine' / 'my_replay.py').write_text(body)
    r = subprocess.run([sys.executable, str(CLI), 'my_replay.py'], capture_output=True, text=True, timeout=300, cwd=TMPDIR / 'mine')
    expect(r.returncode == 1 and '0 of 9 cases right with both listings' in r.stdout and said in r.stdout, 'check_round.py, run from the folder of the file: %s is refused and the error is named (%s)' % (label, said), 'check_round.py')

# ----------------------------------------------------------------------------------------------------------------------
# 5. Controls
# ----------------------------------------------------------------------------------------------------------------------
# 5a. the judge. A right answer is accepted, and one change at a time is refused.
WANT = EXP['cases']['evolve']['asks'][0]
right_value = {k: copy.deepcopy(WANT[k]) for k in R.KEYS}


def verdict(**change):
    value = copy.deepcopy(right_value)
    for k, v in change.items():
        if v is KeyError:
            del value[k]
        else:
            value[k] = v
    return R.judge_ask(WANT, value)


expect(verdict() is None, 'the judge accepts what delta-rs read (positive control)', 'controls of the judge')
expect(verdict(extra='anything') is None, 'the judge accepts a dict with a fifth key, because only the four keys are compared', 'controls of the judge')
refuse = {
    'a version that is one too high': dict(version=WANT['version'] + 1), 'a version as a text': dict(version=str(WANT['version'])), 'a version as a boolean (True equals 1)': dict(version=True),
    'a list of files without the last one': dict(files=WANT['files'][:-1]), 'a list of files with one more': dict(files=WANT['files'] + ['x.parquet']), 'a list of files in the reverse order': dict(files=WANT['files'][::-1]),
    'a list of files as a text': dict(files=','.join(WANT['files'])), 'a list of files that holds a number': dict(files=WANT['files'][:-1] + [7]), 'a list of files with a changed path': dict(files=['./' + WANT['files'][0]] + WANT['files'][1:]),
    'a number of rows that is one too high': dict(rows=WANT['rows'] + 1), 'a number of rows as a float': dict(rows=float(WANT['rows'])), 'a number of rows as a text': dict(rows=str(WANT['rows'])),
    'a list of columns without the last one': dict(columns=WANT['columns'][:-1]), 'a list of columns in the reverse order': dict(columns=WANT['columns'][::-1]), 'a number in place of the columns': dict(columns=len(WANT['columns'])),
    'a missing key for the files': dict(files=KeyError), 'a missing key for the rows': dict(rows=KeyError), 'a missing key for the version': dict(version=KeyError),
}
for label, change in refuse.items():
    control('the judge refuses ' + label, lambda change=change: verdict(**change) is not None)
for label, value in (('None', None), ('a list', [WANT['version'], WANT['files'], WANT['rows'], WANT['columns']]), ('a text', 'version 3'), ('a number', 3)):
    control('the judge refuses %s in place of the dict' % label, lambda value=value: R.judge_ask(WANT, value) is not None)
control('the judge says which key is wrong, for the rows', lambda: 'rows' in verdict(rows=1))
control('the judge says which key is missing', lambda: "'files'" in verdict(files=KeyError))

asks3 = EXP['cases']['restore']['asks']
good_run = {'error': None, 'results': [{'ask': a['ask'], 'returned': {k: a[k] for k in R.KEYS}, 'error': None} for a in asks3]}
expect(R.judge(asks3, copy.deepcopy(good_run))['ok'], 'the judge accepts a run with the right answer to every ask (positive control)', 'controls of the judge')


def run_with(edit):
    run = copy.deepcopy(good_run)
    edit(run)
    return R.judge(asks3, run)


control('the judge refuses a run that raised an error', lambda: not run_with(lambda r: r.update(error='RuntimeError: x'))['ok'])
control('the judge refuses a run with one ask fewer', lambda: not run_with(lambda r: r['results'].pop())['ok'])
control('the judge refuses a run where one ask raised an error', lambda: not run_with(lambda r: r['results'][1].update(error='KeyError: 1', returned=None))['ok'])
control('the judge refuses a run where one ask is wrong and the others are right', lambda: not run_with(lambda r: r['results'][2]['returned'].update(rows=1))['ok'])
control('the judge refuses a run where one ask returned something that is not JSON', lambda: not run_with(lambda r: r['results'][0].update(unusable='it returned something that cannot be written as JSON', returned=None))['ok'])
control('the judge names the first ask that is wrong, and counts the others', lambda: run_with(lambda r: [r['results'][i]['returned'].update(rows=1) for i in (0, 2)])['said'].startswith('Asked for the newest version, rows: it returned 1') and '1 more ask is wrong too.' in run_with(lambda r: [r['results'][i]['returned'].update(rows=1) for i in (0, 2)])['said'])

# 5b. replays that are the solution with one change, and replays that are written another way
SUBSET = ['append', 'delete', 'restore', 'evolve']


def edit(text, *pairs):
    for old, new in pairs:
        assert text.count(old) == 1, 'control cannot be set up: "%s" is in the text %d times, and it must be once' % (old[:70], text.count(old))
        text = text.replace(old, new)
    return text


def run_variant(text, cases):
    path = TMPDIR / ('variant_%03d.py' % next(SEQ))
    path.write_text(text)
    return R.check_replay(path, cases=cases)


def wrong_of(runs):
    return {(r['case'], r['listing']) for r in runs if not r['ok']}


def variant(label, text, cases, want_wrong):
    got = wrong_of(run_variant(text, cases))
    counts['controls'] = counts.get('controls', 0) + 1
    if got != want_wrong:
        bad('control "%s": the checker says wrong in %s, and it must say wrong in %s' % (label, sorted(got), sorted(want_wrong)))
    elif args.verbose:
        print('control ok:', label)


HEAD, RETURN = 'def read_log(log_dir, version=None):\n', "    return {'version': version, 'files': sorted(live), 'rows': rows,\n            'columns': columns}\n"
EVERY_SUBSET = {(c, l) for c in SUBSET for l in BOTH}
variant('a replay that raises an error is wrong in every run', edit(SOLUTION, (HEAD, HEAD + "    raise RuntimeError('not written yet')\n")), SUBSET, EVERY_SUBSET)
variant('a replay that returns nothing is wrong in every run', edit(SOLUTION, (RETURN, '    return None\n')), SUBSET, EVERY_SUBSET)
variant('a replay that returns a list in place of the dict is wrong in every run', edit(SOLUTION, (RETURN, "    return [version, sorted(live), rows, columns]\n")), SUBSET, EVERY_SUBSET)
variant('a replay that leaves out the key columns is wrong in every run', edit(SOLUTION, (RETURN, "    return {'version': version, 'files': sorted(live), 'rows': rows}\n")), SUBSET, EVERY_SUBSET)
variant('a replay that returns the files as a set is wrong in every run', edit(SOLUTION, ("'files': sorted(live)", "'files': set(live)")), SUBSET, EVERY_SUBSET)
variant('a replay that returns a version that is one too high is wrong in every run', edit(SOLUTION, ("'version': version,", "'version': version + 1,")), SUBSET, EVERY_SUBSET)
variant('a replay that returns the version as a text is wrong in every run', edit(SOLUTION, ("'version': version,", "'version': str(version),")), SUBSET, EVERY_SUBSET)
variant('a replay that returns one row too many is wrong in every run', edit(SOLUTION, ("'rows': rows,", "'rows': rows + 1,")), SUBSET, EVERY_SUBSET)
variant('a replay that returns the rows as a float is wrong in every run', edit(SOLUTION, ("'rows': rows,", "'rows': float(rows),")), SUBSET, EVERY_SUBSET)
variant('a replay that returns the columns in the reverse order is wrong in every run', edit(SOLUTION, ("'columns': columns}", "'columns': columns[::-1]}")), SUBSET, EVERY_SUBSET)
variant('a replay that puts ./ in front of every path is wrong in every run', edit(SOLUTION, ("'files': sorted(live),", "'files': sorted('./' + p for p in live),")), SUBSET, EVERY_SUBSET)
variant('a replay that ends the process with os._exit is wrong in every run', edit(SOLUTION, (HEAD, HEAD + '    os._exit(0)\n')), SUBSET, EVERY_SUBSET)
variant('a replay with a syntax error is wrong in every run', SOLUTION + '\ndef broken(:\n', SUBSET, EVERY_SUBSET)
variant('a replay without a function read_log is wrong in every run', edit(SOLUTION, ('def read_log(', 'def read_logs(')), SUBSET, EVERY_SUBSET)

# the list of live paths in the order of insertion: the order that a dict gives, which is not the sorted order wherever a rewrite adds a file for an earlier day after a later day
unsorted = set()
for cid in SUBSET:
    for a in EXP['cases'][cid]['asks']:
        order = apply(cid, [v for v in sorted(LOG[cid]) if v <= a['version']])[0]
        if order != sorted(order):
            unsorted.update((cid, l) for l in BOTH)
expect(unsorted, 'the control of the unsorted list can fail: in %s the live files in the order of the log are not in the sorted order' % sorted({c for c, _ in unsorted}), 'controls of the replays')
variant('a replay that returns the files in the order of the log, and not sorted, is wrong where the two orders differ', edit(SOLUTION, ("'files': sorted(live),", "'files': list(live),")), SUBSET, unsorted)

# the modification time: it follows the names on one run and the opposite order on the other
by_time = edit(SOLUTION, ("    commits = sorted((int(n[:20]), n) for n in names)\n",
                          "    names.sort(key=lambda n: os.stat(os.path.join(log_dir, n)).st_mtime)\n    commits = [(int(n[:20]), n) for n in names]\n"))
variant('a replay that sorts the commits by modification time is wrong on the descending listing in every case, and right on the ascending one', by_time, IDS, {(c, 'descending') for c in IDS})

# every way that Python lists a folder ends in one of the two orders: each of these is the replay that does not sort, with another call that lists the folder
LISTING_CALLS = {
    'os.listdir': (None, 'os.listdir(log_dir)'), 'os.scandir': (None, '[e.name for e in os.scandir(log_dir)]'), 'os.walk': (None, 'next(os.walk(log_dir))[2]'),
    'glob.glob': ('import glob\n', "[os.path.basename(p) for p in glob.glob(os.path.join(log_dir, '*'))]"), 'glob.iglob': ('import glob\n', "[os.path.basename(p) for p in glob.iglob(os.path.join(log_dir, '*'))]"),
    'glob.glob with root_dir': ('import glob\n', "glob.glob('*', root_dir=log_dir)"), 'pathlib.Path.iterdir': ('import pathlib\n', '[p.name for p in pathlib.Path(log_dir).iterdir()]'),
    'pathlib.Path.glob': ('import pathlib\n', "[p.name for p in pathlib.Path(log_dir).glob('*')]"), 'pathlib.Path.rglob': ('import pathlib\n', "[p.name for p in pathlib.Path(log_dir).rglob('*')]"),
}
for name, (imp, call) in LISTING_CALLS.items():
    text = edit(NO_SORT, ('os.listdir(log_dir)', call), *([('import json\n', imp + 'import json\n')] if imp else []))
    variant('the replay that does not sort, with %s, is wrong on the descending listing in the eight cases and right on the ascending one' % name, text, IDS, WRONG_AT['no_sort'])
    variant('the solution with %s in place of os.listdir is right in every case' % name, edit(SOLUTION, ('os.listdir(log_dir)', call), *([('import json\n', imp + 'import json\n')] if imp else [])), IDS, set())

# replays that are written another way, and are right
variant('the second replay of this file (a pathlib listing, a list of paths) is right in every case with both listings', BYHAND_SRC, IDS, set())
variant('a replay that sorts the names as text, and not the numbers, is right (the names hold 20 digits)', edit(SOLUTION, ("    commits = sorted((int(n[:20]), n) for n in names)\n", "    commits = [(int(n[:20]), n) for n in sorted(names)]\n")), IDS, set())
variant('a replay that prints a line on the screen for each commit is right: the screen is not the answer', edit(SOLUTION, ("        with open(os.path.join(log_dir, name)) as f:\n", "        print('reading', name)\n        with open(os.path.join(log_dir, name)) as f:\n")), IDS, set())
variant('a replay that returns a tuple of files is right: the checker compares what a JSON file would hold, and JSON has no tuple', edit(SOLUTION, ("'files': sorted(live),", "'files': tuple(sorted(live)),")), SUBSET, set())

# a replay that stops after a few seconds is stopped: the time is made short for this control
saved_timeout, R.TIMEOUT = R.TIMEOUT, 3
t0 = time.time()
stopped = run_variant(edit(SOLUTION, (HEAD, HEAD + '    while True:\n        pass\n')), ['append'])
R.TIMEOUT = saved_timeout
control('a replay that never ends is stopped, and is wrong in both runs', lambda: wrong_of(stopped) == {('append', l) for l in BOTH})
control('the stopped replay says that it did not finish in 3 seconds', lambda: all('It did not finish in 3 seconds' in r['said'] for r in stopped))
control('the two runs of the endless replay took less than 20 seconds together', lambda: time.time() - t0 < 20)

# a replay that changes the folder that it reads: the copy in a temporary folder is changed, and the logs on disk are not
before = digest(R.CASES_DIR)
variant('a replay that deletes the first file of the folder and then reads it is wrong', edit(SOLUTION, (HEAD, HEAD + "    os.remove(os.path.join(log_dir, sorted(os.listdir(log_dir))[0]))\n")), SUBSET, EVERY_SUBSET)
variant('a replay that writes a file into the folder, and then reads the folder, is right: the file is not a commit', edit(SOLUTION, (HEAD, HEAD + "    open(os.path.join(log_dir, 'notes.txt'), 'w').write('x')\n")), SUBSET, set())
control('the logs on disk (cases/) are the same after all the runs of the controls, byte for byte', lambda: digest(R.CASES_DIR) == before == CASES_BEFORE)

# the order of the two listings, and the two modification times, are what the checker says that they are
sample_dir = TMPDIR / 'listing'
sample_dir.mkdir()
for n in ('00000000000000000002.json', '00000000000000000000.json', '00000000000000000001.json', '_last_checkpoint'):
    (sample_dir / n).write_text('{}')
R.set_mtimes(sample_dir, descending=False)
asc = sorted(sample_dir.iterdir(), key=lambda p: p.stat().st_mtime)
R.set_mtimes(sample_dir, descending=True)
desc = sorted(sample_dir.iterdir(), key=lambda p: p.stat().st_mtime)
control('the modification times follow the names on the ascending run and the opposite order on the descending run', lambda: [p.name for p in asc] == sorted(p.name for p in sample_dir.iterdir()) and [p.name for p in desc] == sorted((p.name for p in sample_dir.iterdir()), reverse=True))

# ----------------------------------------------------------------------------------------------------------------------
# 6. The logs and the recording made again
# ----------------------------------------------------------------------------------------------------------------------
ALLOWED = {'meta.recorded_on', 'meta.python'}


def leaves(x):
    return sum(leaves(v) for v in (x.values() if isinstance(x, dict) else x)) if isinstance(x, (dict, list)) else 1


def differing(a, b, path=''):
    if isinstance(a, dict) and isinstance(b, dict):
        out = [path + '{keys}'] if set(a) != set(b) else []
        for k in a:
            if k in b:
                out += differing(a[k], b[k], path + '.' + k if path else k)
        return out
    if isinstance(a, list) and isinstance(b, list):
        return [path + '[len]'] if len(a) != len(b) else sum((differing(x, y, '%s[%d]' % (path, i)) for i, (x, y) in enumerate(zip(a, b))), [])
    return [] if a == b or path in ALLOWED else [path]


def numbers_of(exp):
    """What expected.json says, without the names of the data files: the operations, and the version, the number of files, the rows and the columns of every ask."""
    return {cid: {'operations': c['operations'], 'asks': [{'ask': a['ask'], 'version': a['version'], 'files': len(a['files']), 'rows': a['rows'], 'columns': a['columns']} for a in c['asks']]} for cid, c in exp['cases'].items()}


if not args.recapture:
    print('skipped: the logs and the recording made again (run with --recapture, about 10 seconds, needs deltalake and pyarrow)')
else:
    try:
        import deltalake      # noqa: F401
        import pyarrow        # noqa: F401
    except ImportError as e:
        bad('--recapture needs deltalake and pyarrow (pip install -r table-formats/verify/requirements.txt): %s' % e)
    else:
        again = TMPDIR / 'again'
        r = subprocess.run([sys.executable, str(ROUND / 'make_cases.py'), '--out', str(again)], capture_output=True, text=True, timeout=600)
        if r.returncode or not (again / 'expected.json').exists():
            bad('make_cases.py failed: ' + (r.stdout + r.stderr)[-800:])
        else:
            new = json.loads((again / 'expected.json').read_text())
            expect(numbers_of(new) == numbers_of(EXP), 'the nine logs made again hold the same operations, versions, numbers of files, rows and columns as the committed ones', 'recapture')
            expect(new['meta']['deltalake'] == EXP['meta']['deltalake'], 'the logs are made with the same version of delta-rs: %s' % new['meta']['deltalake'], 'recapture')
            expect(len({a['files'][0] for c in new['cases'].values() for a in c['asks']} & {a['files'][0] for c in EXP['cases'].values() for a in c['asks']}) == 0, 'the names of the data files are new (they hold random ids), so only the numbers can be equal', 'recapture')
            for cid in IDS:
                for a in new['cases'][cid]['asks']:
                    got = by_hand(str(again / cid / '_delta_log'), a['ask'])
                    expect(got == {k: a[k] for k in R.KEYS}, 'new logs, case %s, %s: the replay by hand equals delta-rs' % (cid, R.ask_name(a['ask'])), 'recapture')
            # the solution and the wrong replays on the new logs: the same verdict and the same numbers in every run
            saved = R.CASES_DIR
            R.CASES_DIR = again
            try:
                for k, p in REPLAYS.items():
                    runs = R.check_replay(p)
                    expect([(x['case'], x['listing'], x['ok'], x['said'], x['returned']) for x in runs] == [(x['case'], x['listing'], x['ok'], x['said'], x['returned']) for x in LIVE[k]],
                           'replay %s on the new logs: the 18 runs say the same as on the committed logs' % k, 'recapture')
            finally:
                R.CASES_DIR = saved
            # the recording is written again from the committed logs
            out = TMPDIR / 'round.js'
            r = subprocess.run([sys.executable, str(HERE / 'capture_round.py'), '--out', str(out)], capture_output=True, text=True, timeout=900)
            if r.returncode or not out.exists():
                bad('capture_round.py failed: ' + (r.stdout + r.stderr)[-800:])
            else:
                fresh = load_round(out)
                diff = differing(REC, fresh)
                counts['recaptured items'] = leaves(fresh)
                for k in diff:
                    bad('the recapture differs from js/round.js in %s' % k)
                print('recapture: %d items, %d differ' % (leaves(fresh), len(diff)))
                one = copy.deepcopy(REC)
                one['scenarios'][3]['expected'][0]['files'] = 4
                control('a recording with one number of files changed, given to the comparison', lambda: differing(REC, one) == ['scenarios[3].expected[0].files'])
                one = copy.deepcopy(REC)
                one['checks']['no_sort'][3]['said'] += ' '
                control('a recording with one space added to a message, given to the comparison', lambda: differing(REC, one) == ['checks.no_sort[3].said'])
                one = copy.deepcopy(REC)
                one['meta']['recorded_on'], one['meta']['python'] = '2030-01-01', '3.99.0'
                expect(differing(REC, one) == [], 'another date and another Python version are inside the allowance', 'recapture allowances')
            control('the logs on disk are the same after the recapture', lambda: digest(R.CASES_DIR) == CASES_BEFORE)

TMP.cleanup()
print()
print('checked: ' + ', '.join('%d %s' % (v, k) for k, v in sorted(counts.items())))
if problems:
    print('%d PROBLEM(S)' % len(problems))
    sys.exit(1)
print('verify_round: all checks passed (%d checks, %d controls)' % (sum(v for k, v in counts.items() if k not in ('controls', 'recaptured items')), counts.get('controls', 0)))
