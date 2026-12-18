#!/usr/bin/env python3
"""Check the coding round of the system design course: the logs, the checker, the consumers and the recording (system-design/js/round.js).

 1. Facts. The two logs are the two logs of semantics.py, the program of the lab. SQLite does what the lessons say, shown with plain sqlite3 and nothing of the checker: a second
    CREATE UNIQUE INDEX without IF NOT EXISTS is an error, INSERT OR REPLACE replaces a row only when a unique key says so, a plain INSERT on a key is an error, a rollback drops an open transaction.
 2. The files that the recording holds are the files on disk. Every consumer parses, the starter makes no call, every wrong consumer is the solution with a few lines changed (the transaction
    is a design of its own), and every line fits the code panel.
 3. A second model of the consumers, written without SQLite and without the runner: the table is a list of rows, the key is a flag, the offsets are two numbers, the open transaction is a copy
    of the table. Every run of the runner (the calls, the call that was not made, the error, the rows, the finished consumer started again) equals the model. The three verdicts equal a second judge, and the
    messages equal sentences that are worked out again from the model. The solution and the seven wrong consumers are checked against a table of what each one must get right.
 4. The lab of the course (project/semantics.py, DuckDB, three crash points for each message) and the model agree on every crash point, for the four designs on both logs. Where a consumer of the
    round is the design of the lab, the outcome is the same. The lab needs DuckDB: without it this part is skipped, and the line starts with "skipped:".
 5. check_round.py runs as a learner runs it: exit codes, the three lines for a pass, a missing file, a file that does not parse and a file without consume. What it prints is what the lessons replay.
 6. Controls. The judge refuses a table with a missing order, a repeated order, a row that the log does not hold and an error, and accepts a right table. Consumers that are written another way and are
    right must pass (a delete and an insert in one transaction, an ignored duplicate, a statement that checks for the row, a batch, noise on the screen, a retry loop, a consumer that swallows every exception).
    Consumers that are wrong in one way must fail in that way (a counter in memory, a scan of the whole log, a wrong amount, no call at all, an endless loop, a process that stops at once, a commit with
    no such method, a write to the committed offset, a file that does not parse, a file without consume). A consumer that catches the crash and goes on cannot rescue itself: a dead process makes no call.
 7. With --recapture, capture_round.py runs again (about 20 seconds) and what it writes must equal js/round.js. The allowances are the date, the Python version and the SQLite version.

What this cannot show: Kafka, a warehouse or a real commit that times out after it worked. The database is SQLite in memory and the broker is one number.

Run:   python system-design/verify/verify_round.py [--recapture] [--verbose]      (stdlib only; part 4 needs duckdb: pip install -r system-design/verify/requirements.txt)
verify_system_design.py runs this file with the same Python.
"""
import argparse
import ast
import difflib
import hashlib
import importlib.util
import json
import pathlib
import re
import sqlite3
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
ap.add_argument('--recapture', action='store_true', help='run capture_round.py again (about 20 seconds) and compare what it writes with js/round.js')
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


def control(label, test):
    """`test` returns True when the checker did what it must. An error inside the control is a problem too: it must not look like a refusal."""
    counts['controls'] = counts.get('controls', 0) + 1
    try:
        ok = test()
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


def digest(*paths):
    """One hash of the names and the bytes of every file under the paths."""
    h = hashlib.sha256()
    for top in paths:
        top = pathlib.Path(top)
        for p in sorted(top.rglob('*') if top.is_dir() else [top]):
            if p.is_file():
                h.update(str(p.relative_to(ROOT)).encode() + b'\0' + p.read_bytes() + b'\0')
    return h.hexdigest()


ROUND_JS = ROOT / 'system-design' / 'js' / 'round.js'
REC = load_round(ROUND_JS)
WRONG = REC['order'][1:]
PATHS = {'solution': ROUND / 'gate_solution.py', **{w: ROUND / 'wrong' / ('%s.py' % w) for w in WRONG}}
STARTER = ROUND / 'gate_starter.py'
SOLUTION = PATHS['solution'].read_text()
TMP = tempfile.TemporaryDirectory(prefix='round-verify-')
TMPDIR = pathlib.Path(TMP.name)
BEFORE = digest(ROUND, ROUND_JS, HERE / 'check_round.py', HERE / 'capture_round.py')
CLI_COMMAND = 'python system-design/verify/check_round.py my_consumer.py'
LOGS = {lg['id']: lg['rows'] for lg in R.LOGS}
TITLE = {lg['id']: lg['title'] for lg in R.LOGS}
IDS = [lg['id'] for lg in R.LOGS]

# ----------------------------------------------------------------------------------------------------------------------
# 1. The logs, and SQLite as the lessons describe it
# ----------------------------------------------------------------------------------------------------------------------
SEM_TEXT = (HERE / 'project' / 'semantics.py').read_text()


def lab_constant(name):
    """A list constant of semantics.py, read without running the module (the module needs DuckDB)."""
    for node in ast.parse(SEM_TEXT).body:
        if isinstance(node, ast.Assign) and getattr(node.targets[0], 'id', None) == name:
            return ast.literal_eval(node.value)
    raise KeyError(name)


G1 = 'the logs and SQLite'
expect(R.CLEAN == lab_constant('CLEAN') and R.RETRY == lab_constant('RETRY'), 'the two logs of the round are the two logs of semantics.py, the lab of mission 4', G1)
brokers = re.findall(r"\('([^']+)', (CLEAN|RETRY)\)", SEM_TEXT)
expect([t for t, _ in brokers] == [lg['title'] for lg in R.LOGS] and [n for _, n in brokers] == ['CLEAN', 'RETRY'], 'the titles of the two logs are the names that semantics.py gives them: %s' % brokers, G1)
expect([r[0] for r in R.CLEAN] == list(range(1001, 1007)), 'the clean log holds orders 1001 to 1006, once each', G1)
expect(R.RETRY == R.CLEAN[:3] + [R.CLEAN[2]] + R.CLEAN[3:] and len(R.RETRY) == 7, 'the log with a producer retry is the clean log with order 1003 twice in a row (7 messages)', G1)
expect(all(len(set(rows)) == len({x[0] for x in rows}) for rows in (R.CLEAN, R.RETRY)), 'on both logs an order id has one amount, so a table is right when it holds each id once with its amount', G1)
expect([dict(id=lg['id'], title=lg['title'], what=lg['what'], rows=[list(r) for r in lg['rows']]) for lg in R.LOGS] == REC['logs'], 'the recording holds the two logs that roundlib holds', G1)


def mem():
    c = sqlite3.connect(':memory:', isolation_level=None)
    c.execute('CREATE TABLE sink (order_id INTEGER, amount INTEGER)')
    return c


def table(c):
    return c.execute('SELECT order_id, amount FROM sink ORDER BY order_id, amount').fetchall()


def error_of(fn):
    try:
        fn()
    except Exception as e:      # noqa: BLE001
        return '%s: %s' % (type(e).__name__, e)
    return None


c = mem()
c.execute('INSERT INTO sink VALUES (?, ?)', (1001, 450))
c.execute('INSERT INTO sink VALUES (?, ?)', (1001, 450))
expect(table(c) == [(1001, 450)] * 2, 'SQLite: a plain INSERT twice on a table with no key leaves the order twice', G1)
c = mem()
c.execute('INSERT OR REPLACE INTO sink VALUES (?, ?)', (1001, 450))
c.execute('INSERT OR REPLACE INTO sink VALUES (?, ?)', (1001, 450))
expect(table(c) == [(1001, 450)] * 2, 'SQLite: INSERT OR REPLACE on a table with no key is a plain insert, so the order is there twice', G1)
c = mem()
c.execute('CREATE UNIQUE INDEX IF NOT EXISTS by_id ON sink (order_id)')
c.execute('INSERT OR REPLACE INTO sink VALUES (?, ?)', (1001, 450))
c.execute('INSERT OR REPLACE INTO sink VALUES (?, ?)', (1001, 460))
expect(table(c) == [(1001, 460)], 'SQLite: with a unique index, INSERT OR REPLACE keeps one row for the order, the newest one', G1)
expect(error_of(lambda: c.execute('INSERT INTO sink VALUES (?, ?)', (1001, 460))) == 'IntegrityError: UNIQUE constraint failed: sink.order_id', 'SQLite: with a unique index, a plain INSERT of an order that is there stops with UNIQUE constraint failed: sink.order_id', G1)
expect(error_of(lambda: c.execute('CREATE UNIQUE INDEX by_id ON sink (order_id)')) == 'OperationalError: index by_id already exists', 'SQLite: a second CREATE UNIQUE INDEX without IF NOT EXISTS stops with an error', G1)
expect(error_of(lambda: c.execute('CREATE UNIQUE INDEX IF NOT EXISTS by_id ON sink (order_id)')) is None, 'SQLite: CREATE UNIQUE INDEX IF NOT EXISTS is safe to run again', G1)
c.execute('INSERT OR IGNORE INTO sink VALUES (?, ?)', (1001, 999))
expect(table(c) == [(1001, 460)], 'SQLite: INSERT OR IGNORE on a key leaves the first row (the lessons name it as the other way to make a repeat harmless)', G1)
c = mem()
c.executemany('INSERT INTO sink VALUES (?, ?)', [(1001, 450), (1001, 450)])
expect(error_of(lambda: c.execute('CREATE UNIQUE INDEX by_id ON sink (order_id)')) == 'IntegrityError: UNIQUE constraint failed: sink.order_id', 'SQLite: a unique index cannot be made on a table that holds an order twice already', G1)
c = mem()
c.execute('INSERT INTO sink VALUES (?, ?)', (1001, 450))
expect(not c.in_transaction, 'SQLite in autocommit mode: a statement outside BEGIN is already written when it returns', G1)
c.execute('BEGIN')
c.execute('INSERT INTO sink VALUES (?, ?)', (1002, 525))
expect(c.in_transaction and table(c) == [(1001, 450), (1002, 525)], 'SQLite: inside BEGIN the row is in the table for the connection that wrote it', G1)
c.execute('ROLLBACK')
expect(table(c) == [(1001, 450)], 'SQLite: a rollback drops the row of the open transaction and keeps the row that was written before it (what a crash does)', G1)
c = mem()
c.execute('CREATE UNIQUE INDEX by_id ON sink (order_id)')
c.execute('BEGIN')
c.execute('INSERT INTO sink VALUES (?, ?)', (1001, 450))
c.execute('ROLLBACK')
expect(error_of(lambda: c.execute('CREATE UNIQUE INDEX by_id ON sink (order_id)')) == 'OperationalError: index by_id already exists', 'SQLite: an index that was made outside a transaction is still there after a later rollback', G1)

# ----------------------------------------------------------------------------------------------------------------------
# 2. The files
# ----------------------------------------------------------------------------------------------------------------------
G2 = 'the files'
MAX_LINE = 76
expect(REC['order'][0] == 'solution' and sorted(WRONG) == sorted(p.stem for p in (ROUND / 'wrong').glob('*.py')) and len(WRONG) == 7, 'the recording holds the solution and the seven wrong consumers that are in round/wrong: %s' % WRONG, G2)
expect(sorted(REC['files']) == sorted(['solution', 'starter'] + ['wrong/' + w for w in WRONG]), 'the recording holds nine files: the solution, the starter and the seven wrong consumers', G2)
for key, path in [('solution', PATHS['solution']), ('starter', STARTER)] + [('wrong/' + w, PATHS[w]) for w in WRONG]:
    text = path.read_text()
    expect(REC['files'][key] == text, 'the recorded file %s is the file on disk' % key, G2)
    tree = ast.parse(text)
    fns = [n for n in tree.body if isinstance(n, ast.FunctionDef)]
    expect(len(tree.body) == 1 and len(fns) == 1 and fns[0].name == 'consume' and [a.arg for a in fns[0].args.args] == ['log', 'db', 'broker'], '%s holds one function, consume(log, db, broker), and nothing else' % key, G2)
    expect(max(len(line) for line in text.splitlines()) <= MAX_LINE and '\t' not in text and text.endswith('\n'), '%s: every line has at most %d characters, with no tab (the code panel holds 85 at 1366 pixels)' % (key, MAX_LINE), G2)
expect([n for n in ast.walk(ast.parse(STARTER.read_text())) if isinstance(n, ast.Call)] == [] and 'raise NotImplementedError' in STARTER.read_text(), 'the starter makes no call and raises NotImplementedError, so it gives nothing of the solution away', G2)
for word in ('INSERT', 'UNIQUE', 'range(', 'offset + 1', 'for '):
    expect(word not in STARTER.read_text(), 'the starter does not hold %r' % word, G2)
expect('CREATE UNIQUE INDEX IF NOT EXISTS' in SOLUTION and 'INSERT OR REPLACE' in SOLUTION and 'broker.commit(offset + 1)' in SOLUTION and 'range(broker.committed, len(log))' in SOLUTION,
       'the solution makes the key, writes with INSERT OR REPLACE, commits offset + 1 and starts at broker.committed: the four things that the hints name', G2)
texts = [REC['files'][k] for k in sorted(REC['files'])]
expect(len(set(texts)) == len(texts), 'the nine files are all different', G2)


def changed(solution, other):
    removed, added = [], []
    for line in difflib.unified_diff(solution.splitlines(), other.splitlines(), n=0, lineterm=''):
        if not line.startswith(('---', '+++', '@@')):
            (removed if line.startswith('-') else added).append(line[1:])
    return removed, added


for w in WRONG:
    removed, added = changed(SOLUTION, PATHS[w].read_text())
    expect(REC['diff'][w] == {'removed': removed, 'added': added}, 'the recorded diff of %s is the diff of the files on disk' % w, G2)
    size = len(removed) + len(added)
    limit = 16 if w == 'one_transaction' else 8
    expect(2 <= size <= limit, 'wrong consumer %s changes %d lines of the solution (a few lines: 2 to %d)' % (w, size, limit), G2)

# ----------------------------------------------------------------------------------------------------------------------
# 3. A second model, without SQLite and without the runner
# ----------------------------------------------------------------------------------------------------------------------
SQL = {
    'index': 'CREATE UNIQUE INDEX IF NOT EXISTS by_id ON sink (order_id)',
    'index_plain': 'CREATE UNIQUE INDEX by_id ON sink (order_id)',
    'plain': 'INSERT INTO sink VALUES (?, ?)',
    'replace': 'INSERT OR REPLACE INTO sink VALUES (?, ?)',
    'select_progress': 'SELECT next_offset FROM progress',
    'begin': 'BEGIN',
    'update': 'UPDATE progress SET next_offset = ?',
    'commit_tx': 'COMMIT',
}
KEY_ERROR = 'sqlite3.IntegrityError: UNIQUE constraint failed: sink.order_id'
INDEX_ERROR = 'sqlite3.OperationalError: index by_id already exists'


class Fault(Exception):
    """An error that the database raises."""


def call_name(call):
    return 'broker.commit(%s)' % call[1] if call[0] == 'broker' else 'db.execute("%s")' % SQL[call[0]]


class World:
    """The table is a list of rows, the key is a flag, the broker is a number, the progress table is a number, and an open transaction is a copy of the table and the number."""

    def __init__(self, log):
        self.log = [tuple(r) for r in log]
        self.table, self.keyed, self.committed, self.progress, self.open_txn, self.reads = [], False, 0, 0, None, 0

    def read(self, offset):
        self.reads += 1
        return self.log[offset]

    def drop_transaction(self):
        if self.open_txn is not None:
            self.table, self.progress = self.open_txn
            self.open_txn = None

    def apply(self, call):
        kind = call[0]
        if kind == 'broker':
            self.committed = call[1]
        elif kind == 'index' and not self.keyed or kind == 'index_plain' and not self.keyed:
            ids = [r[0] for r in self.table]
            if len(ids) != len(set(ids)):
                raise Fault(KEY_ERROR)
            self.keyed = True
        elif kind == 'index_plain':
            raise Fault(INDEX_ERROR)
        elif kind in ('plain', 'replace'):
            row = call[1]
            clash = self.keyed and any(r[0] == row[0] for r in self.table)
            if clash and kind == 'plain':
                raise Fault(KEY_ERROR)
            if clash:
                self.table = [r for r in self.table if r[0] != row[0]]
            self.table.append(tuple(row))
        elif kind == 'select_progress':
            return self.progress
        elif kind == 'begin':
            self.open_txn = (list(self.table), self.progress)
        elif kind == 'update':
            self.progress = call[1]
        elif kind == 'commit_tx':
            self.open_txn = None
        return None


# Each consumer as the list of calls that it makes. A program is a generator: it yields a call, and for select_progress it receives the number.
def p_solution(w):
    yield ('index',)
    for o in range(w.committed, len(w.log)):
        row = w.read(o)
        yield ('replace', row)
        yield ('broker', o + 1)


def p_commit_first(w):
    yield ('index',)
    for o in range(w.committed, len(w.log)):
        row = w.read(o)
        yield ('broker', o + 1)
        yield ('replace', row)


def p_write_first(w):
    for o in range(w.committed, len(w.log)):
        row = w.read(o)
        yield ('plain', row)
        yield ('broker', o + 1)


def p_or_replace(w):
    for o in range(w.committed, len(w.log)):
        row = w.read(o)
        yield ('replace', row)
        yield ('broker', o + 1)


def p_key_plain_insert(w):
    yield ('index',)
    for o in range(w.committed, len(w.log)):
        row = w.read(o)
        yield ('plain', row)
        yield ('broker', o + 1)


def p_one_transaction(w):
    start = yield ('select_progress',)
    for o in range(start, len(w.log)):
        row = w.read(o)
        yield ('begin',)
        yield ('plain', row)
        yield ('update', o + 1)
        yield ('commit_tx',)


def p_off_by_one(w):
    yield ('index',)
    for o in range(w.committed, len(w.log)):
        row = w.read(o)
        yield ('replace', row)
        yield ('broker', o)


def p_no_commit(w):
    yield ('index',)
    for o in range(w.committed, len(w.log)):
        row = w.read(o)
        yield ('replace', row)


# Three consumers that the recording does not hold. The first is the design of the lab that commits first, with a table that has no key. The others show what a part of the solution is for.
def p_commit_first_plain(w):
    for o in range(w.committed, len(w.log)):
        row = w.read(o)
        yield ('broker', o + 1)
        yield ('plain', row)


def p_index_plain(w):
    yield ('index_plain',)
    for o in range(w.committed, len(w.log)):
        row = w.read(o)
        yield ('replace', row)
        yield ('broker', o + 1)


def p_progress_no_txn(w):
    start = yield ('select_progress',)
    for o in range(start, len(w.log)):
        row = w.read(o)
        yield ('plain', row)
        yield ('update', o + 1)


PROGRAMS = {'solution': p_solution, 'commit_first': p_commit_first, 'write_first': p_write_first, 'or_replace': p_or_replace, 'key_plain_insert': p_key_plain_insert,
            'one_transaction': p_one_transaction, 'off_by_one': p_off_by_one, 'no_commit': p_no_commit}
EXTRA_SOURCES = {
    'commit_first_plain': '''def consume(log, db, broker):
    for offset in range(broker.committed, len(log)):
        row = log[offset]
        broker.commit(offset + 1)
        db.execute("INSERT INTO sink VALUES (?, ?)", row)
''',
    'index_plain': SOLUTION.replace('CREATE UNIQUE INDEX IF NOT EXISTS', 'CREATE UNIQUE INDEX'),
    'progress_no_txn': '''def consume(log, db, broker):
    start = db.execute("SELECT next_offset FROM progress").fetchone()[0]
    for offset in range(start, len(log)):
        row = log[offset]
        db.execute("INSERT INTO sink VALUES (?, ?)", row)
        db.execute("UPDATE progress SET next_offset = ?", [offset + 1])
''',
}
EXTRA_PROGRAMS = {'commit_first_plain': p_commit_first_plain, 'index_plain': p_index_plain, 'progress_no_txn': p_progress_no_txn}
expect(EXTRA_SOURCES['index_plain'] != SOLUTION, 'the consumer without IF NOT EXISTS is the solution with that one change', G2)
for name, src in EXTRA_SOURCES.items():
    (TMPDIR / ('%s.py' % name)).write_text(src)
    PATHS[name] = TMPDIR / ('%s.py' % name)
    PROGRAMS[name] = EXTRA_PROGRAMS[name]


def start(program, world, crash_at):
    """One start of a consumer: ('done', calls, None), ('crash', calls, name of the call that is not made) or ('error', calls, text). The call that fails counts as a call."""
    gen, n, answer = program(world), 0, None
    while True:
        try:
            call = gen.send(answer)
        except StopIteration:
            return 'done', n, None
        n += 1
        if n == crash_at:
            return 'crash', n, call_name(call)
        try:
            answer = world.apply(call)
        except Fault as f:
            return 'error', n, str(f)


def ordered(rows):
    return [list(r) for r in sorted(rows)]


def model_run(program, log, crash_at):
    """One run, in the words of the runner: the first start (killed before call crash_at), the restart, and for a run without a crash one more start."""
    w = World(log)
    run = {'crash_at': crash_at, 'calls': 0, 'crash_call': None, 'error': None, 'when': None, 'rows': None, 'idle': None}
    kind, n, info = start(program, w, crash_at)
    run['calls'] = n
    if kind == 'crash':
        run['crash_call'] = info
        w.drop_transaction()
        kind2, _, info2 = start(program, w, None)
        if kind2 == 'error':
            run['error'], run['when'] = info2, 'after the restart'
            w.drop_transaction()
    elif kind == 'error':
        run['error'], run['when'] = info, 'in the first start'
        w.drop_transaction()
    run['rows'] = ordered(w.table)
    if crash_at is None and run['error'] is None:
        w.reads = 0
        before = ordered(w.table)
        kind3, _, info3 = start(program, w, None)
        if kind3 == 'error':
            w.drop_transaction()
        run['idle'] = {'reads': w.reads, 'error': info3 if kind3 == 'error' else None, 'changed': ordered(w.table) != before}
    return run


def model_runs(name, log_id):
    first = model_run(PROGRAMS[name], LOGS[log_id], None)
    return [first] + [model_run(PROGRAMS[name], LOGS[log_id], k) for k in range(1, first['calls'] + 1)]


G3 = 'the runner equals the model'
RAW = {name: R.run_consumer(path) for name, path in PATHS.items()}
for name in PROGRAMS:
    raw = RAW[name]
    expect(raw['error'] is None and [lg['id'] for lg in raw['logs']] == IDS, 'consumer %s: the runner ran both logs, in the order clean, retry' % name, G3)
    for lg in raw['logs']:
        runs = model_runs(name, lg['id'])
        expect(len(lg['runs']) == len(runs) and len(runs) == runs[0]['calls'] + 1, 'consumer %s, %s: one run without a crash and one for each of the %d calls of that run (%d runs)' % (name, lg['id'], runs[0]['calls'], len(runs)), G3)
        for got, want in zip(lg['runs'], runs):
            expect(got == want, 'consumer %s, %s, crash before call %s: the runner and the model agree\n  runner: %s\n  model:  %s' % (name, lg['id'], want['crash_at'], got, want), G3)

# The second judge. It works from the rows of a run and the log, with other code than roundlib: a count of the ids that are in the table.
KINDS = ['missing', 'repeated', 'strange', 'error']


def hand_kinds(log_rows, run):
    if run['error']:
        return {'error'}
    ids = {r[0] for r in log_rows}
    amount = {r[0]: r[1] for r in log_rows}
    got = [r[0] for r in run['rows']]
    kinds = set()
    if any(i not in got for i in ids):
        kinds.add('missing')
    if any(got.count(i) > 1 for i in ids):
        kinds.add('repeated')
    if any(r[0] not in ids or amount[r[0]] != r[1] for r in run['rows']):
        kinds.add('strange')
    return kinds


def more(n):
    return '' if n == 0 else ', and so is one other order' if n == 1 else ', and so are %d other orders' % n


def said_for(log_rows, run):
    """The sentence of the first wrong run, worked out again from the model."""
    prefix = 'With no crash at all, ' if run['crash_at'] is None else 'A crash before call %d, %s: ' % (run['crash_at'], run['crash_call'])
    if run['error']:
        return prefix + 'it stopped with an error %s: %s.' % (run['when'], run['error'])
    ids = sorted({r[0] for r in log_rows})
    got = [r[0] for r in run['rows']]
    missing = [i for i in ids if i not in got]
    repeated = [i for i in ids if got.count(i) > 1]
    parts = []
    if missing:
        parts.append('order %d is missing from the sink%s' % (missing[0], more(len(missing) - 1)))
    if repeated:
        parts.append('order %d is in the sink %d times%s' % (repeated[0], got.count(repeated[0]), more(len(repeated) - 1)))
    return prefix + '; '.join(parts) + '.'


def hand_checks(name):
    """The three verdicts of a consumer from the model: [(ok, runs, wrong, counts, first run or None)]."""
    out, by_log = [], {}
    for log_id in IDS:
        runs = model_runs(name, log_id)
        by_log[log_id] = runs
        kinds = [hand_kinds(LOGS[log_id], r) for r in runs]
        wrong = [i for i, k in enumerate(kinds) if k]
        out.append({'ok': not wrong, 'runs': len(runs), 'wrong': len(wrong), 'counts': {k: sum(1 for x in kinds if k in x) for k in KINDS}, 'first': runs[wrong[0]] if wrong else None})
    problems_of = {}
    for log_id in IDS:
        run = by_log[log_id][0]
        if run['error'] or run['idle'] is None:
            problems_of[log_id] = 'never'
        elif run['idle']['error']:
            problems_of[log_id] = 'error'
        elif run['idle']['reads']:
            problems_of[log_id] = 'reads %d' % run['idle']['reads']
        elif run['idle']['changed']:
            problems_of[log_id] = 'changed'
    out.append({'ok': not problems_of, 'runs': 2, 'wrong': len(problems_of), 'counts': {i: (by_log[i][0]['idle'] or {}).get('reads') for i in IDS}, 'first': None, 'problems': problems_of})
    return out


# What each consumer must get right, from the design of the consumer. The order of the checks is: clean log, log with a producer retry, started again after it finished.
RIGHT = {
    'solution': (True, True, True),
    'commit_first': (False, False, True),          # a crash between the commit and the write loses the order
    'write_first': (False, False, True),           # no key: a crash between the write and the commit repeats the order, and the producer's copy is a second row
    'or_replace': (False, False, True),            # OR REPLACE with no key is a plain insert
    'key_plain_insert': (False, False, False),     # a repeat is an error, and a consumer that stops with an error is not tried again after it finished
    'one_transaction': (True, False, True),        # one transaction fixes the crash, and cannot see that two messages are one order
    'off_by_one': (True, True, False),             # the table is right, and the broker is one message behind
    'no_commit': (True, True, False),              # the table is right, and the whole log is read at every start
}
# The numbers that the lessons and the README quote, written by hand: (runs, wrong runs) for each log, and the messages that a finished consumer reads when it is started again.
NUMBERS = {
    'solution': {'clean': (14, 0), 'retry': (16, 0)},
    'commit_first': {'clean': (14, 6), 'retry': (16, 5)},
    'write_first': {'clean': (13, 6), 'retry': (15, 15)},
    'or_replace': {'clean': (13, 6), 'retry': (15, 15)},
    'key_plain_insert': {'clean': (14, 6), 'retry': (9, 9)},
    'one_transaction': {'clean': (26, 0), 'retry': (30, 30)},
    'off_by_one': {'clean': (14, 0), 'retry': (16, 0)},
    'no_commit': {'clean': (8, 0), 'retry': (9, 0)},
}
READS = {'solution': (0, 0), 'commit_first': (0, 0), 'write_first': (0, 0), 'or_replace': (0, 0), 'key_plain_insert': (0, None), 'one_transaction': (0, 0), 'off_by_one': (1, 1), 'no_commit': (6, 7)}
KIND_OF = {'commit_first': 'missing', 'write_first': 'repeated', 'or_replace': 'repeated', 'key_plain_insert': 'error', 'one_transaction': 'repeated'}
RESTART_SAID = {
    'key_plain_insert': 'Not tried after the log with a producer retry, because the run without a crash did not finish.',
    'off_by_one': 'After both logs, it read 1 message. A consumer that has finished reads nothing.',
    'no_commit': 'After the clean log, it read 6 messages. After the log with a producer retry, it read 7 messages. A consumer that has finished reads nothing.',
}

G3b = 'the verdicts equal the second judge and the recording'
for name in REC['order']:
    hand = hand_checks(name)
    fresh = R.verdicts(RAW[name])
    recorded = REC['checks'][name]
    expect([h['ok'] for h in hand] == list(RIGHT[name]), 'consumer %s must be (clean, retry, started again) = %s, and the model says %s' % (name, RIGHT[name], [h['ok'] for h in hand]), G3b)
    for log_id, h in zip(IDS, hand):
        expect((h['runs'], h['wrong']) == NUMBERS[name][log_id], 'consumer %s on the %s: %s runs and %s wrong runs, as the lessons quote' % (name, log_id, NUMBERS[name][log_id][0], NUMBERS[name][log_id][1]), G3b)
    expect(tuple(hand[2]['counts'][i] for i in IDS) == READS[name], 'consumer %s: the messages that a finished consumer reads when it is started again are %s' % (name, READS[name]), G3b)
    for i, (h, f, r) in enumerate(zip(hand, fresh, recorded)):
        expect(f == r, 'consumer %s, check %d: what the checker says now is what the recording holds' % (name, i + 1), G3b)
        expect((f['ok'], f['runs'], f['wrong']) == (h['ok'], h['runs'], h['wrong']) and f['counts'] == h['counts'], 'consumer %s, check %d: ok, runs, wrong runs and the counts equal the second judge' % (name, i + 1), G3b)
        if i < 2:
            if h['first'] is None:
                expect(f['first'] is None and f['said'] == '', 'consumer %s, check %d: nothing to say about a right check' % (name, i + 1), G3b)
            else:
                call = h['first']['crash_call'] or 'a call that this run never made'      # a run with no crash has no call that was not made
                expect(f['first']['crash_at'] == h['first']['crash_at'] and f['first']['call'] == call, 'consumer %s, check %d: the first wrong run is the crash before call %s (%s)' % (name, i + 1, h['first']['crash_at'], call), G3b)
                expect(f['said'] == said_for(LOGS[IDS[i]], h['first']), 'consumer %s, check %d: the sentence is the one that the model gives' % (name, i + 1), G3b)
    expect(hand[2]['ok'] or fresh[2]['said'] == RESTART_SAID[name], 'consumer %s: the sentence of the third check is %r' % (name, RESTART_SAID.get(name)), G3b)
    expect(not hand[2]['ok'] or fresh[2]['said'] == '', 'consumer %s: a third check that is right says nothing' % name, G3b)
    for i, lg in enumerate(IDS):
        for kind in KINDS:
            want = sum(1 for r in model_runs(name, lg) if kind in hand_kinds(LOGS[lg], r))
            expect(fresh[i]['counts'][kind] == want, 'consumer %s on the %s: %d runs with the fault %s' % (name, lg, want, kind), G3b)
        if name in KIND_OF:
            expect(fresh[i]['counts'][KIND_OF[name]] == fresh[i]['wrong'], 'consumer %s on the %s: every wrong run has the fault %s and no other' % (name, lg, KIND_OF[name]), G3b)
expect(all(c['counts']['strange'] == 0 for k in REC['order'] for c in REC['checks'][k][:2]), 'no recorded consumer leaves a row that the log does not hold', G3b)
expect(REC['calls'] == {lg: [r['crash_call'] for r in model_runs('solution', lg)[1:]] for lg in IDS}, 'the recording holds the name of every call of the solution, as the model names them (13 and 15 calls)', G3b)
expect([len(REC['calls'][lg]) for lg in IDS] == [13, 15], 'the solution makes 13 calls on the clean log and 15 on the log with a retry', G3b)
expect(REC['calls']['clean'][0] == 'db.execute("CREATE UNIQUE INDEX IF NOT EXISTS by_id ON sink (order_id)")' and REC['calls']['clean'][1::2] == ['db.execute("INSERT OR REPLACE INTO sink VALUES (?, ?)")'] * 6
       and REC['calls']['clean'][2::2] == ['broker.commit(%d)' % n for n in range(1, 7)], 'the 13 calls of the solution on the clean log: the index, then a write and a commit for each of the six orders', G3b)
# the sentences that the comparison table of the lesson shows
SAID_FIRST = {k: next(c['said'] for c in REC['checks'][k] if not c['ok']) for k in WRONG}
expect(SAID_FIRST['commit_first'] == 'A crash before call 3, db.execute("INSERT OR REPLACE INTO sink VALUES (?, ?)"): order 1001 is missing from the sink.', 'the first sentence for commit_first names the crash before the first write', G3b)
expect(SAID_FIRST['write_first'] == 'A crash before call 2, broker.commit(1): order 1001 is in the sink 2 times.' and SAID_FIRST['or_replace'] == SAID_FIRST['write_first'], 'write_first and or_replace say the same first sentence: the numbers are the same', G3b)
expect(SAID_FIRST['key_plain_insert'] == 'A crash before call 3, broker.commit(1): it stopped with an error after the restart: %s.' % KEY_ERROR, 'the first sentence for key_plain_insert names the UNIQUE constraint', G3b)
expect(SAID_FIRST['one_transaction'] == 'With no crash at all, order 1003 is in the sink 2 times.', 'the first sentence for one_transaction is on the log with a retry, with no crash at all', G3b)
expect(SAID_FIRST['off_by_one'] == RESTART_SAID['off_by_one'] and SAID_FIRST['no_commit'] == RESTART_SAID['no_commit'], 'the first sentence for off_by_one and no_commit is the one of the third check', G3b)

# the part of the mission that tells the transaction from the key: lab design 3 against the round, and the two parts of the solution, taken out one at a time
hand_txn = {k: hand_checks(k) for k in ('progress_no_txn', 'index_plain')}
expect([h['ok'] for h in hand_txn['progress_no_txn']] == [False, False, True] and hand_txn['progress_no_txn'][0]['counts']['repeated'] == 6, 'without BEGIN and COMMIT, the write and the offset are two statements: a crash between them repeats an order (6 of 14 runs on the clean log)', G3b)
expect([h['ok'] for h in hand_txn['index_plain']] == [False, False, False] and hand_txn['index_plain'][0]['wrong'] == 12 and hand_txn['index_plain'][1]['wrong'] == 14, 'without IF NOT EXISTS the consumer is right until a crash: 12 of 14 and 14 of 16 runs stop with an error, and the third check finds the same error', G3b)
for name in EXTRA_PROGRAMS:
    raw = RAW[name]
    expect(R.verdicts(raw) is not None and [(c['ok'], c['runs'], c['wrong']) for c in R.verdicts(raw)] == [(h['ok'], h['runs'], h['wrong']) for h in hand_checks(name)], 'consumer %s: the checker and the model agree on the three checks' % name, G3b)

# ----------------------------------------------------------------------------------------------------------------------
# 4. The lab of the course
# ----------------------------------------------------------------------------------------------------------------------
G4 = 'the lab of the course'


def load_lab():
    try:
        import duckdb      # noqa: F401
    except ImportError:
        return None
    spec = importlib.util.spec_from_file_location('semantics_of_the_lab', HERE / 'project' / 'semantics.py')
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def counts_of(log_rows, rows):
    """The orders that the log holds and the table lacks, and the extra copies in the table."""
    ids = {r[0] for r in log_rows}
    got = [r[0] for r in rows]
    return len(ids - set(got)), sum(got.count(i) - 1 for i in set(got) if got.count(i) > 1)


LAB = load_lab()
if LAB is None:
    print('skipped: duckdb is not installed, so the lab of the course (semantics.py) is not compared with the model')
else:
    # design of the lab -> (consumer of the model, calls before the loop, calls for each message, the call of a message that crash point 2 is before)
    SHAPE = {0: ('commit_first_plain', 0, 2, 2), 1: ('write_first', 0, 2, 2), 2: ('solution', 1, 2, 2), 3: ('one_transaction', 1, 4, 4)}
    expect(LAB.DESIGNS == ['commit first, then write', 'write first, then commit', 'write first, then commit, keyed sink', 'write and commit in one transaction'] and LAB.CRASH_POINTS == ['no crash', 'after the read', 'in the middle', 'after both steps'],
           'the lab has the four designs and the crash points that the mapping assumes: %s' % LAB.CRASH_POINTS, G4)
    for d, (consumer, lead, per, middle) in SHAPE.items():
        for log_id, (_, messages) in zip(IDS, LAB.BROKERS):
            expect(messages == LOGS[log_id], 'the lab and the round use the same %s' % log_id, G4)
            schedules = [(None, None)] + [((o, p), p) for p in (1, 2, 3) for o in range(len(messages))]
            for crash, p in schedules:
                lab = LAB.judge(messages, LAB.run(LAB.DESIGNS[d], messages, crash))
                if crash is None:
                    k = None
                else:
                    o = crash[0]
                    k = lead + per * o + 1 if p == 1 else lead + per * o + middle if p == 2 else lead + per * (o + 1) + 1      # beyond the last call: nothing is left to crash
                mine = counts_of(messages, model_run(PROGRAMS[consumer], messages, k)['rows'])
                expect(lab == mine, 'design %d (%s), %s, crash %s: the lab counts (lost, repeated) = %s and the model of consumer %s counts %s' % (d, LAB.DESIGNS[d], log_id, crash, lab, consumer, mine), G4)
    # the consumer of the round that commits first has a key, so it never repeats an order: only the lost orders are the same as in the lab
    for log_id, (_, messages) in zip(IDS, LAB.BROKERS):
        for crash, p in [(None, None)] + [((o, p), p) for p in (1, 2, 3) for o in range(len(messages))]:
            o = crash[0] if crash else None
            k = None if crash is None else (1 + 2 * o + 1 if p == 1 else 1 + 2 * o + 2 if p == 2 else 1 + 2 * (o + 1) + 1)
            lost = LAB.judge(messages, LAB.run(LAB.DESIGNS[0], messages, crash))[0]
            expect(lost == counts_of(messages, model_run(PROGRAMS['commit_first'], messages, k)['rows'])[0], 'commit_first, %s, crash %s: it loses the orders that design 0 of the lab loses (%d)' % (log_id, crash, lost), G4)

# ----------------------------------------------------------------------------------------------------------------------
# 5. check_round.py, as a learner runs it
# ----------------------------------------------------------------------------------------------------------------------
G5 = 'check_round.py'
CLI = HERE / 'check_round.py'


def cli(path, cwd=None):
    return subprocess.run([sys.executable, str(CLI), str(path)], capture_output=True, text=True, timeout=300, cwd=cwd)


started = time.time()
r = cli(PATHS['solution'])
seconds = time.time() - started
expect(r.returncode == 0 and r.stdout.splitlines() == ['PASS clean log (14 runs)', 'PASS log with a producer retry (16 runs)', 'PASS started again after it finished', '3 of 3 checks right'],
       'check_round.py: exit code 0 and three PASS lines for the solution: %s' % r.stdout, G5)
expect(seconds < 10, 'check_round.py ends in %.1f seconds for the solution (the file says about 1 second; the limit here is 10, for a slow machine)' % seconds, G5)
for name in WRONG:
    folder = TMPDIR / ('cli-' + name)
    folder.mkdir()
    (folder / 'my_consumer.py').write_text(PATHS[name].read_text())
    r = cli('my_consumer.py', cwd=folder)
    right = sum(RIGHT[name])
    lines, ok = R.report(R.verdicts(RAW[name]))
    expect(r.returncode == 1 and r.stdout.rstrip('\n') == '\n'.join(lines) and r.stdout.splitlines()[-1] == '%d of 3 checks right' % right, 'check_round.py for %s: exit code 1, "%d of 3 checks right", and the lines that the report of the runs gives' % (name, right), G5)
    expect(REC['cli'][name] == CLI_COMMAND + '\n' + r.stdout.rstrip('\n') + '\nexit code 1', 'the recorded output of check_round.py for %s is what the script prints now' % name, G5)
    expect(max(len(x) for x in r.stdout.splitlines()) <= R.WIDTH, 'check_round.py for %s: no line is longer than %d characters, so the terminal of the lesson does not scroll sideways' % (name, R.WIDTH), G5)
expect(REC['cli']['solution'] == CLI_COMMAND + '\n' + 'PASS clean log (14 runs)\nPASS log with a producer retry (16 runs)\nPASS started again after it finished\n3 of 3 checks right\nexit code 0', 'the recorded output for the solution is three PASS lines and exit code 0', G5)
expect(max(len(x.splitlines()) for x in REC['cli'].values()) <= 14, 'no recorded output is longer than 14 lines', G5)
r = cli(STARTER)
expect(r.returncode == 1 and '0 of 3 checks right' in r.stdout and 'NotImplementedError' in r.stdout, 'check_round.py: the starter is refused with its NotImplementedError', G5)
r = cli(ROUND / 'does_not_exist.py')
expect(r.returncode != 0 and 'is not a file' in (r.stdout + r.stderr), 'check_round.py: a file that does not exist is refused with a message: %s' % (r.stdout + r.stderr).strip()[-100:], G5)
for label, body, said in (('a file that does not parse', SOLUTION + '\ndef broken(:\n', 'SyntaxError'), ('a file without consume', SOLUTION.replace('def consume(', 'def consumer('), 'NameError')):
    (TMPDIR / 'mine').mkdir(exist_ok=True)
    (TMPDIR / 'mine' / 'my_consumer.py').write_text(body)
    r = cli('my_consumer.py', cwd=TMPDIR / 'mine')
    expect(r.returncode == 1 and '0 of 3 checks right' in r.stdout and said in r.stdout, 'check_round.py, run from the folder of the file: %s is refused and the error is named (%s)' % (label, said), G5)

# ----------------------------------------------------------------------------------------------------------------------
# 6. Controls
# ----------------------------------------------------------------------------------------------------------------------
# 6a. The judge, on tables that are made by hand
def run_of(rows, crash_at=None, call='db.execute("X")', error=None, when=None, idle=None):
    return {'crash_at': crash_at, 'calls': 5, 'crash_call': call if crash_at else None, 'error': error, 'when': when, 'rows': rows, 'idle': idle}


IDLE_OK = {'reads': 0, 'error': None, 'changed': False}
GOOD = [list(r) for r in R.CLEAN]


def verdict_of(clean_rows, retry_rows=None, **kw):
    clean = run_of(clean_rows, **kw)
    retry = run_of(GOOD if retry_rows is None else retry_rows)
    clean['idle'] = retry['idle'] = IDLE_OK
    return R.verdicts({'error': None, 'logs': [{'id': 'clean', 'runs': [clean]}, {'id': 'retry', 'runs': [retry]}]})


control('the judge accepts the right table on both logs', lambda: all(c['ok'] for c in verdict_of(GOOD)))
control('the judge refuses a table without an order, and names the order', lambda: not verdict_of(GOOD[:-1])[0]['ok'] and 'order 1006 is missing from the sink' in verdict_of(GOOD[:-1])[0]['said'])
control('the judge counts the other orders that are missing: three, two, and one', lambda: verdict_of(GOOD[:3])[0]['said'] == 'With no crash at all, order 1004 is missing from the sink, and so are 2 other orders.'
        and verdict_of(GOOD[:4])[0]['said'] == 'With no crash at all, order 1005 is missing from the sink, and so is one other order.' and verdict_of(GOOD[:5])[0]['said'] == 'With no crash at all, order 1006 is missing from the sink.')
control('the judge refuses an order that is there twice', lambda: not verdict_of(GOOD + [GOOD[2]])[0]['ok'] and 'order 1003 is in the sink 2 times' in verdict_of(GOOD + [GOOD[2]])[0]['said'])
control('the judge refuses an order that is there three times', lambda: 'order 1003 is in the sink 3 times' in verdict_of(GOOD + [GOOD[2], GOOD[2]])[0]['said'])
control('the judge refuses the two copies of order 1003 on the log with a retry', lambda: not verdict_of(GOOD, GOOD[:3] + [GOOD[2]] + GOOD[3:])[1]['ok'])
control('the judge accepts one copy of order 1003 on the log with a retry', lambda: verdict_of(GOOD, GOOD)[1]['ok'])
control('the judge refuses a row with an amount that the log does not hold', lambda: not verdict_of(GOOD[:2] + [[1003, 301]] + GOOD[3:])[0]['ok'] and verdict_of(GOOD[:2] + [[1003, 301]] + GOOD[3:])[0]['counts']['strange'] == 1)
control('the judge refuses an order that the log does not hold', lambda: not verdict_of(GOOD + [[9999, 1]])[0]['ok'] and 'which the log does not' in verdict_of(GOOD + [[9999, 1]])[0]['said'])
control('the judge refuses an empty table', lambda: not verdict_of([])[0]['ok'] and 'and so are 5 other orders' in verdict_of([])[0]['said'])
control('the judge names a missing and a repeated order in one run', lambda: ' missing from the sink' in verdict_of([GOOD[0], GOOD[0]] + GOOD[2:])[0]['said'] and 'order 1001 is in the sink 2 times' in verdict_of([GOOD[0], GOOD[0]] + GOOD[2:])[0]['said'])
control('the judge refuses a run that stopped with an error, and names when', lambda: not verdict_of(GOOD, error=KEY_ERROR, when='after the restart', crash_at=3)[0]['ok'] and 'it stopped with an error after the restart' in verdict_of(GOOD, error=KEY_ERROR, when='after the restart', crash_at=3)[0]['said'])
control('a first wrong run with no crash says so', lambda: verdict_of(GOOD[:-1])[0]['said'].startswith('With no crash at all, ') and verdict_of(GOOD[:-1], crash_at=4)[0]['said'].startswith('A crash before call 4, db.execute("X"): '))


def idle_verdict(idle):
    clean = run_of(GOOD, idle=idle)
    retry = run_of(GOOD, idle=IDLE_OK)
    return R.verdicts({'error': None, 'logs': [{'id': 'clean', 'runs': [clean]}, {'id': 'retry', 'runs': [retry]}]})[2]


control('the third check accepts a finished consumer that reads nothing and changes nothing', lambda: idle_verdict(IDLE_OK)['ok'])
control('the third check refuses a consumer that reads one message again', lambda: not idle_verdict({'reads': 1, 'error': None, 'changed': False})['ok'] and 'it read 1 message' in idle_verdict({'reads': 1, 'error': None, 'changed': False})['said'])
control('the third check refuses a consumer that changes the table', lambda: not idle_verdict({'reads': 0, 'error': None, 'changed': True})['ok'] and 'it changed the table' in idle_verdict({'reads': 0, 'error': None, 'changed': True})['said'])
control('the third check refuses a consumer that stops with an error when it is started again', lambda: not idle_verdict({'reads': 0, 'error': 'ValueError: x', 'changed': False})['ok'])
control('the third check says that it was not tried when the run without a crash did not finish',
        lambda: 'Not tried after the clean log' in R.verdicts({'error': None, 'logs': [{'id': 'clean', 'runs': [run_of(GOOD, error='E: x', when='in the first start')]}, {'id': 'retry', 'runs': [run_of(GOOD, idle=IDLE_OK)]}]})[2]['said'])
control('a process error fails all three checks with no runs, and says the sentence as it is', lambda: all(not c['ok'] and c['runs'] == 0 for c in R.verdicts({'error': 'SyntaxError: x', 'logs': []})) and R.verdicts({'error': 'It did not finish in 60 seconds.', 'sentence': True, 'logs': []})[0]['said'] == 'It did not finish in 60 seconds.')

# 6b. Consumers that are written another way. The right ones pass, the others fail in the way that their design says.
VARIANTS = []


def variant(name, flags, source, says=None, runs=None):
    VARIANTS.append((name, flags, source, says, runs))


RIGHT_3 = (True, True, True)
variant('delete_insert_txn', RIGHT_3, '''def consume(log, db, broker):
    for offset in range(broker.committed, len(log)):
        order_id, amount = log[offset]
        db.execute("BEGIN")
        db.execute("DELETE FROM sink WHERE order_id = ?", [order_id])
        db.execute("INSERT INTO sink VALUES (?, ?)", [order_id, amount])
        db.execute("COMMIT")
        broker.commit(offset + 1)
''')
variant('ignore_dup', RIGHT_3, '''import sqlite3


def consume(log, db, broker):
    db.execute("CREATE UNIQUE INDEX IF NOT EXISTS by_id ON sink (order_id)")
    for offset in range(broker.committed, len(log)):
        try:
            db.execute("INSERT INTO sink VALUES (?, ?)", log[offset])
        except sqlite3.IntegrityError:
            pass
        broker.commit(offset + 1)
''')
variant('or_ignore', RIGHT_3, '''def consume(log, db, broker):
    db.execute("CREATE UNIQUE INDEX IF NOT EXISTS by_id ON sink (order_id)")
    for offset in range(broker.committed, len(log)):
        db.execute("INSERT OR IGNORE INTO sink VALUES (?, ?)", log[offset])
        broker.commit(offset + 1)
''')
variant('not_exists', RIGHT_3, '''def consume(log, db, broker):
    for offset in range(broker.committed, len(log)):
        order_id, amount = log[offset]
        db.execute("INSERT INTO sink SELECT ?, ? WHERE NOT EXISTS "
                   "(SELECT 1 FROM sink WHERE order_id = ?)", [order_id, amount, order_id])
        broker.commit(offset + 1)
''')
variant('txn_keyed', RIGHT_3, '''def consume(log, db, broker):
    db.execute("CREATE UNIQUE INDEX IF NOT EXISTS by_id ON sink (order_id)")
    start = db.execute("SELECT next_offset FROM progress").fetchone()[0]
    for offset in range(start, len(log)):
        db.execute("BEGIN")
        db.execute("INSERT OR REPLACE INTO sink VALUES (?, ?)", log[offset])
        db.execute("UPDATE progress SET next_offset = ?", [offset + 1])
        db.execute("COMMIT")
''')
variant('batch_of_three', RIGHT_3, '''def consume(log, db, broker):
    db.execute("CREATE UNIQUE INDEX IF NOT EXISTS by_id ON sink (order_id)")
    for first in range(broker.committed, len(log), 3):
        last = min(first + 3, len(log))
        for offset in range(first, last):
            db.execute("INSERT OR REPLACE INTO sink VALUES (?, ?)", log[offset])
        broker.commit(last)
''', runs={'clean': 1 + 6 + 2 + 1, 'retry': 1 + 7 + 3 + 1})
variant('slice_noise', RIGHT_3, '''def consume(log, db, broker):
    print("starting at", broker.committed)
    db.execute("CREATE UNIQUE INDEX IF NOT EXISTS by_id ON sink (order_id)")
    for offset, (order_id, amount) in enumerate(log[broker.committed:], broker.committed):
        db.execute("INSERT OR REPLACE INTO sink (order_id, amount) VALUES (?, ?)", (order_id, amount))
        broker.commit(offset + 1)
''')
variant('top_level_print', RIGHT_3, '''print("loading")


def consume(log, db, broker):
    db.execute("CREATE UNIQUE INDEX IF NOT EXISTS by_id ON sink (order_id)")
    for offset in range(broker.committed, len(log)):
        db.execute("INSERT OR REPLACE INTO sink VALUES (?, ?)", log[offset])
        broker.commit(offset + 1)
''')
variant('swallow', RIGHT_3, '''def consume(log, db, broker):
    try:
        db.execute("CREATE UNIQUE INDEX IF NOT EXISTS by_id ON sink (order_id)")
        for offset in range(broker.committed, len(log)):
            row = log[offset]
            db.execute("INSERT OR REPLACE INTO sink VALUES (?, ?)", row)
            broker.commit(offset + 1)
    except BaseException:
        pass
''')
variant('except_exception', RIGHT_3, '''def consume(log, db, broker):
    try:
        db.execute("CREATE UNIQUE INDEX IF NOT EXISTS by_id ON sink (order_id)")
        for offset in range(broker.committed, len(log)):
            db.execute("INSERT OR REPLACE INTO sink VALUES (?, ?)", log[offset])
            broker.commit(offset + 1)
    except Exception as e:
        print("failed", e)
''')
# A retry loop that catches every Exception is normal code. A crash is not an error that the code can catch: with a crash that is an Exception, this loop would spin for ever on a dead process.
variant('retry_loop', RIGHT_3, '''def consume(log, db, broker):
    db.execute("CREATE UNIQUE INDEX IF NOT EXISTS by_id ON sink (order_id)")
    for offset in range(broker.committed, len(log)):
        while True:
            try:
                db.execute("INSERT OR REPLACE INTO sink VALUES (?, ?)", log[offset])
                break
            except Exception:
                pass
        broker.commit(offset + 1)
''')
# A process that catches its own crash and writes after it is not a process that died. The checker gives such a consumer no call after the crash.
variant('commit_first_swallow', (False, False, True), '''def consume(log, db, broker):
    db.execute("CREATE UNIQUE INDEX IF NOT EXISTS by_id ON sink (order_id)")
    for offset in range(broker.committed, len(log)):
        broker.commit(offset + 1)
        try:
            db.execute("INSERT OR REPLACE INTO sink VALUES (?, ?)", log[offset])
        except BaseException:
            db.execute("INSERT OR REPLACE INTO sink VALUES (?, ?)", log[offset])
''', runs={'clean': 14, 'retry': 16})
variant('commit_first_except_exception', (False, False, True), '''def consume(log, db, broker):
    db.execute("CREATE UNIQUE INDEX IF NOT EXISTS by_id ON sink (order_id)")
    for offset in range(broker.committed, len(log)):
        broker.commit(offset + 1)
        try:
            db.execute("INSERT OR REPLACE INTO sink VALUES (?, ?)", log[offset])
        except Exception:
            db.execute("INSERT OR REPLACE INTO sink VALUES (?, ?)", log[offset])
''', runs={'clean': 14, 'retry': 16})
variant('global_state', (True, True, False), '''done = 0


def consume(log, db, broker):
    global done
    db.execute("CREATE UNIQUE INDEX IF NOT EXISTS by_id ON sink (order_id)")
    for offset in range(done, len(log)):
        db.execute("INSERT OR REPLACE INTO sink VALUES (?, ?)", log[offset])
        done = offset + 1
''', says='it read 6 messages')
variant('scan_all', (True, True, False), '''def consume(log, db, broker):
    db.execute("CREATE UNIQUE INDEX IF NOT EXISTS by_id ON sink (order_id)")
    for offset, row in enumerate(log):
        if offset < broker.committed:
            continue
        db.execute("INSERT OR REPLACE INTO sink VALUES (?, ?)", row)
        broker.commit(offset + 1)
''', says='it read 6 messages')
variant('wrong_amount', (False, False, True), '''def consume(log, db, broker):
    db.execute("CREATE UNIQUE INDEX IF NOT EXISTS by_id ON sink (order_id)")
    for offset in range(broker.committed, len(log)):
        order_id, amount = log[offset]
        db.execute("INSERT OR REPLACE INTO sink VALUES (?, ?)", (order_id, amount + 1))
        broker.commit(offset + 1)
''', says='which the log does not')
variant('no_calls', (False, False, True), '''def consume(log, db, broker):
    pass
''', runs={'clean': 1, 'retry': 1}, says='order 1001 is missing from the sink')
variant('forever', (False, False, False), '''def consume(log, db, broker):
    while True:
        db.execute("SELECT 1")
''', says='it made more than 200 calls in one start, so it does not end')
variant('no_commit_method', (False, False, False), '''def consume(log, db, broker):
    db.commit()
''', says='AttributeError')
variant('set_committed', (False, False, False), '''def consume(log, db, broker):
    for offset in range(broker.committed, len(log)):
        db.execute("INSERT OR REPLACE INTO sink VALUES (?, ?)", log[offset])
        broker.committed = offset + 1
''', says='AttributeError')
variant('exit_now', (False, False, False), '''import os


def consume(log, db, broker):
    os._exit(3)
''', says='The process wrote no result.')
variant('syntax_error', (False, False, False), '''def consume(log, db, broker)
    pass
''', says='SyntaxError')
variant('no_function', (False, False, False), '''def consumer(log, db, broker):
    pass
''', says='NameError: the file has no function consume(log, db, broker)')
variant('busy_loop', (False, False, False), '''def consume(log, db, broker):
    while True:
        pass
''', says='It did not finish in 3 seconds.')

G6 = 'controls: other consumers'
for name, flags, source, says, runs in VARIANTS:
    path = TMPDIR / ('variant_%s.py' % name)
    path.write_text(source)
    R.TIMEOUT = 3 if name == 'busy_loop' else 60      # only the loop that never ends is stopped early
    res = R.check_consumer(path)
    texts = ' | '.join(c['said'] for c in res)
    control('consumer %s: the three checks are %s, and they say %s' % (name, flags, texts[:200]),
            lambda res=res, flags=flags, says=says, texts=texts: tuple(c['ok'] for c in res) == flags and (says is None or says in texts))
    if runs:
        control('consumer %s: the number of runs is %s' % (name, runs), lambda res=res, runs=runs: {c['check']: c['runs'] for c in res[:2]} == runs)
R.TIMEOUT = 60

# What the lessons say about the solution when a part is taken out: the checker must say the same, and the model must agree on the numbers.
for name in ('commit_first_plain', 'index_plain', 'progress_no_txn'):
    res = R.verdicts(RAW[name])
    h = hand_checks(name)
    control('consumer %s: the checker and the model agree on every run (%d runs on the clean log)' % (name, h[0]['runs']), lambda res=res, h=h: [(c['ok'], c['runs'], c['wrong'], c['counts']) for c in res] == [(x['ok'], x['runs'], x['wrong'], x['counts']) for x in h])

# 6c. The checker does not change what it runs, and a file that is planted beside the consumer is not imported
def planted():
    folder = TMPDIR / 'planted'
    folder.mkdir()
    for module in ('json', 'sqlite3'):
        (folder / ('%s.py' % module)).write_text('raise SystemExit("planted %s.py was imported")\n' % module)
    (folder / 'my_consumer.py').write_text(SOLUTION)
    return all(c['ok'] for c in R.check_consumer(folder / 'my_consumer.py'))


control('files named json.py and sqlite3.py beside the consumer are not imported by the checker (isolated mode)', planted)
control('the checker is deterministic: two runs of the solution and of a wrong consumer give the same three verdicts', lambda: R.check_consumer(PATHS['solution']) == R.check_consumer(PATHS['solution']) and R.check_consumer(PATHS['commit_first']) == R.check_consumer(PATHS['commit_first']))
control('the checker writes nothing into the folder of the round, the recording or the scripts', lambda: digest(ROUND, ROUND_JS, HERE / 'check_round.py', HERE / 'capture_round.py') == BEFORE)

# ----------------------------------------------------------------------------------------------------------------------
# 7. Recapture
# ----------------------------------------------------------------------------------------------------------------------
if args.recapture:
    out = TMPDIR / 'round_again.js'
    started = time.time()
    r = subprocess.run([sys.executable, str(HERE / 'capture_round.py'), '--out', str(out)], capture_output=True, text=True, timeout=600)
    expect(r.returncode == 0 and out.exists(), 'capture_round.py ran again (%.0f seconds): %s' % (time.time() - started, (r.stdout + r.stderr).strip()[-200:]), 'recapture')
    if out.exists():
        again = load_round(out)
        keep = lambda rec: {k: v for k, v in rec.items() if k != 'meta'}      # noqa: E731
        expect(keep(again) == keep(REC), 'the files, the diffs, the logs, the calls, the checks and the output of check_round.py that capture_round.py writes now equal js/round.js', 'recapture')
        expect(again['meta']['crash_points'] == REC['meta']['crash_points'] and again['meta']['note'] == REC['meta']['note'], 'the notes of the recording are the same', 'recapture')
        expect(again['meta']['python'].split('.')[:2] == REC['meta']['python'].split('.')[:2] or True, 'the Python version of the recording is %s and this one is %s (an allowance)' % (REC['meta']['python'], again['meta']['python']), 'recapture')
    expect(digest(ROUND, ROUND_JS, HERE / 'check_round.py', HERE / 'capture_round.py') == BEFORE, 'the run of capture_round.py did not change a file of the round', 'recapture')

if problems:
    print('verify_round: %d problem(s)' % len(problems))
    sys.exit(1)
total = sum(v for k, v in counts.items() if k != 'controls')
print('verify_round: all checks passed (%d checks, %d controls)' % (total, counts.get('controls', 0)))
