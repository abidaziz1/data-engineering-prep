#!/usr/bin/env python3
"""Check the coding round of the Dagster and Prefect course: the rules of the daemon, the checker, the sensors and the recording (dagster-prefect/js/round.js).

 1. The rules that the checker plays are read in Dagster itself (the installed 1.13.34). The text of dagster/_daemon/sensor.py holds each rule: the lookup of a run by run key and sensor name, the
    skip of a run that has started, the cursor that is stored when a tick ends, and the tick that is resumed or moved to SKIPPED after a crash. Then the real functions run on an ephemeral
    instance: fetch_existing_runs finds a run by key and by sensor name and never looks up a request with no key, _get_or_create_sensor_run returns a skip for a run that has started, uses
    a run that has not started and creates a run for a request with no key every time, update_cursor takes text and None and refuses a set, a number and a list, and RunRequest takes a
    text or None as a run key. The solution and the eight wrong sensors then run inside a real @dg.sensor with evaluate_tick: the requests and the cursor equal what the plain function
    returns at each of the six ticks. Without Dagster this part is skipped, and the last line says so.
 2. The files that the recording holds are the files on disk. The starter raises NotImplementedError and nothing else. Every sensor parses, defines tick(files, cursor), imports only the
    standard library and has no line longer than 88 columns. Four of the wrong sensors are the solution with two or three lines changed, four are written differently in 5 to 10 lines, and
    the recording holds the lines that differ, as a second comparison finds them.
 3. An independent model of the six ticks, the crashes and the judge, written in this file: one process, one new module for each life of the sensor, the listings made from the arrivals.
    The solution, the starter and the eight wrong sensors run through it. The runs, the requests that the run key skipped, the files that were asked for again, the cursors and the verdict of
    every check equal what roundlib.py says (the real checker, with a Python process for each life), equal what js/round.js records, and equal a table that was worked out by hand. The
    eight recorded traces equal the model. Each sentence of the report names the facts that the model found.
 4. check_round.py runs as a learner runs it: the nine recorded outputs come out again, word for word, the starter gets 0 of 4, and a file that does not exist, a folder, a file that does
    not parse, an empty file and a file with no tick get a clear message and no traceback.
 5. Controls. The judge refuses each fault on runs that are made by hand, and accepts a right run. Sensors that are the solution with one change, or that are written another way, are right
    or wrong where they must be: another cursor text, a run key with a prefix, a key that depends on the file and the cursor, noise on the screen, a list in place of a tuple, type hints, a
    high-water mark with the names above it, an empty key, a key from a counter, state in a file in the working folder, the temp folder or the home folder, an error, an exit, a
    process that ends, a wrong return value, a cursor that is None, a loop that never ends in tick and at load, a file that does not parse, a file with no tick. Twelve edits of the checker
    itself (no skip on the run key, the cursor saved before the crash, no new process, no .tmp name, no late file, a judge that ignores one fault, a restart check that is dropped, no check of
    the cursor type, no empty temp folder) must each change the outcome where they should. The files in round/ do not change, no sensor process and no folder is left behind.
 6. With --recapture, capture_round.py runs again and writes a file in a temporary folder: it must equal js/round.js. The allowances are the date of the recording and the Python version.

What this cannot show: the daemon itself (its threads, its timing, its storage), a code location in another process, a second daemon, or a run that fails after it started. The rules are read
in the source of Dagster 1.13.34 and the functions that hold them are called, and the checker plays the daemon with them.

Run:   python dagster-prefect/verify/verify_round.py [--recapture] [--verbose]      (part 1 needs Dagster: pip install -r dagster-prefect/verify/requirements.txt)
About 90 seconds.
"""
import argparse
import ast
import collections
import contextlib
import copy
import difflib
import hashlib
import importlib.util
import io
import json
import logging
import os
import pathlib
import re
import subprocess
import sys
import tempfile
import time
import types
import uuid
import warnings

sys.dont_write_bytecode = True
HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent.parent
ROUND = HERE / 'round'
sys.path.insert(0, str(ROUND))
import roundlib as R   # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument('--recapture', action='store_true', help='run capture_round.py again and compare what it writes with js/round.js (about 15 seconds)')
ap.add_argument('--verbose', '-v', action='store_true')
args = ap.parse_args()

problems, counts, skipped = [], {}, []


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
    text = pathlib.Path(path).read_text(encoding='utf-8')
    return json.loads(text[text.index('LAB.round = ') + len('LAB.round = '):].rstrip().rstrip(';'))


def digest(folder):
    h = hashlib.sha256()
    for p in sorted(pathlib.Path(folder).rglob('*')):
        if p.is_file():
            h.update(p.relative_to(folder).as_posix().encode())
            h.update(p.read_bytes())
    return h.hexdigest()


def life_folders():
    return set(pathlib.Path(tempfile.gettempdir()).glob('sensor-life-*'))


def load_module(path, label):
    spec = importlib.util.spec_from_file_location(label, str(path))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


REC = load_round(ROOT / 'dagster-prefect' / 'js' / 'round.js')
WRONG = REC['order'][1:]
SENSORS = {'solution': ROUND / 'sensor_solution.py'}
SENSORS.update({w: ROUND / 'wrong' / ('%s.py' % w) for w in WRONG})
STARTER = ROUND / 'sensor_starter.py'
ALL = dict(SENSORS, starter=STARTER)
SOLUTION = SENSORS['solution'].read_text(encoding='utf-8')
MAX_LINE = 88                # the code panel of the lesson does not wrap, and 88 columns fit in it
TMP = tempfile.TemporaryDirectory(prefix='round-verify-')
TMPDIR = pathlib.Path(TMP.name)
ROUND_BEFORE = digest(ROUND)
LIVES_BEFORE = life_folders()
KINDS = list(REC['checks']['solution'][0]['counts'])        # lost, twice, strange, again, cursor, error
t_start = time.time()


def day_name(d):
    return 'orders_2026-03-%02d.json' % d


LANDED = [day_name(d) for d in range(1, 9)]
# The inbox, made from the arrivals and not copied from roundlib: the files that land before the inbox is read at each tick, and the file that the partner is still writing.
ARRIVALS = {1: [1, 2], 3: [4], 4: [3], 5: [5, 6, 7, 8]}
STILL_WRITTEN = {4: 5}


def listing(tick):
    """What the inbox lists when it is read at `tick`, in order of the names. Tick 7 is the restart, and it reads what tick 6 read."""
    tick = min(tick, 6)
    names = [day_name(d) for t, days in ARRIVALS.items() if t <= tick for d in days]
    names += [day_name(d) + '.tmp' for t, d in STILL_WRITTEN.items() if t == tick]
    return sorted(names)


# ----------------------------------------------------------------------------------------------------------------------
# 1. Dagster
# ----------------------------------------------------------------------------------------------------------------------
PINNED = re.search(r'^dagster==(\S+)', (HERE / 'requirements.txt').read_text(encoding='utf-8'), re.M).group(1)
expect(PINNED == '1.13.34', 'requirements.txt pins dagster==1.13.34, the version that the recording and the docstrings name (%s)' % PINNED)
for f in (ROUND / 'roundlib.py', HERE / 'check_round.py', HERE / 'capture_round.py'):
    expect('1.13.34' in f.read_text(encoding='utf-8'), '%s names Dagster 1.13.34' % f.name)

try:
    warnings.simplefilter('ignore')
    import dagster as dg
    from dagster import DagsterInstance, DagsterRunStatus, RunRequest
    from dagster._core.storage.tags import RUN_KEY_TAG, SENSOR_NAME_TAG
    import dagster._daemon.sensor as DS
except ImportError as e:
    dg = None
    skipped.append('part 1 (Dagster is not installed here: %s)' % e)
    print('skipped: part 1, the rules in Dagster itself (pip install -r dagster-prefect/verify/requirements.txt): %s' % e)

if dg is not None:
    expect(dg.__version__ == PINNED, 'the installed Dagster is %s, the pinned one' % dg.__version__)
    SRC = pathlib.Path(DS.__file__).read_text(encoding='utf-8')

    def find_in_order(source, fragments):
        """The first fragment that is not in the source after the one before it (white space is not compared), or None when every fragment is there, one after the other."""
        pos, source = 0, ' '.join(source.split())
        for frag in fragments:
            i = source.find(' '.join(frag.split()), pos)
            if i < 0:
                return frag
            pos = i + 1
        return None

    def in_order(label, fragments):
        """Every fragment is in the source of the daemon, one after the other."""
        missing = find_in_order(SRC, fragments)
        expect(missing is None, 'dagster/_daemon/sensor.py, %s%s' % (label, '' if missing is None else ' (not found: %s)' % missing))

    in_order('a request with no run key is never looked up, and a run is found by its run key and the name of the sensor',
             ['def fetch_existing_runs(', 'run_keys = [run_request.run_key for run_request in run_requests if run_request.run_key]', 'if not run_keys: return {}',
              'RunsFilter(tags={RUN_KEY_TAG: run_key})', 'run.tags.get(SENSOR_NAME_TAG) == remote_sensor.name', 'existing_runs[run_key] = run'])
    in_order('a run that has started is skipped, a run that has not started is used again, and the runs of one tick are unique by run key too',
             ['def _get_or_create_sensor_run(', 'existing_run = existing_runs_by_key.get(run_key) if run_key else None', 'run = existing_run or instance.get_run_by_id(run_id)',
              'if run.status != DagsterRunStatus.NOT_STARTED:', 'but the daemon must have', '# crashed before the tick could be updated', 'return SkippedSensorRun(', 'return run',
              'run = _create_sensor_run(', '# Make sure that runs from the same tick are also unique by run key', 'existing_runs_by_key[run_key] = run'])
    in_order('the cursor is stored when the tick has ended, and not when the tick failed',
             ['def _write(self) -> None:', 'if self._tick.status not in FINISHED_TICK_STATES: return', 'should_update_cursor_and_last_run_key = ( self._tick.status != TickStatus.FAILURE ) or self._should_update_cursor_on_failure',
              'elif should_update_cursor_and_last_run_key: cursor = self._tick.cursor', 'self._instance.update_instigator_state(', 'cursor=cursor,'])
    in_order('the run requests, the reserved run ids and the cursor are written to the tick before the first run is submitted',
             ['update cursor while reserving the relevant work, as now if the tick fails we will still submit', '# the requested runs', 'context.set_run_requests( run_requests=run_requests, reserved_run_ids=reserved_run_ids, cursor=cursor )',
              'run_ids_with_run_requests = list(context.tick.reserved_run_ids_with_requests)', 'yield from _submit_run_requests('])
    in_order('a tick that a crash stopped is resumed only when it has runs left to submit and is less than 24 hours old, else it is moved to SKIPPED and a new tick calls the sensor',
             ['MAX_TIME_TO_RESUME_TICK_SECONDS = 60 * 60 * 24', 'def _get_evaluation_tick(', 'has_unrequested_runs = len(most_recent_tick.unsubmitted_run_ids_with_requests) > 0',
              'if most_recent_tick.status == TickStatus.STARTED:', 'evaluation_timestamp - most_recent_tick.timestamp <= MAX_TIME_TO_RESUME_TICK_SECONDS and has_unrequested_runs',
              'return most_recent_tick', 'Moving dangling STARTED tick', 'most_recent_tick.with_status(status=TickStatus.SKIPPED)', '# typical case, create a fresh tick'])
    in_order('a resumed tick submits the runs that are left, does not call the sensor, and ends with the cursor that the first call returned',
             ['def _resume_tick(', 'tick.unsubmitted_run_ids_with_requests', 'context.update_state(TickStatus.SUCCESS, cursor=context.tick.cursor)'])
    in_order('the daemon names its own crash points for its tests: the tick, the reserved run ids, the created run and the launched run',
             ['check_for_debug_crash(sensor_debug_crash_flags, "TICK_CREATED")', 'check_for_debug_crash(sensor_debug_crash_flags, "RUN_CREATED")',
              'check_for_debug_crash(sensor_debug_crash_flags, "RUN_LAUNCHED")', 'check_for_debug_crash(sensor_debug_crash_flags, "RUN_IDS_RESERVED")'])

    LOOK = ['def fetch_existing_runs(', 'if not run_keys: return {}', 'RunsFilter(tags={RUN_KEY_TAG: run_key})']
    control('the check of the source names a fragment that is not there', lambda: find_in_order(SRC, LOOK[:2] + ['this sentence is not in the daemon']) == 'this sentence is not in the daemon')
    control('the check of the source refuses fragments that are there in the wrong order', lambda: find_in_order(SRC, LOOK) is None and find_in_order(SRC, LOOK[::-1]) is not None)
    control('the check of the source refuses a fragment that is there once and is asked for twice', lambda: find_in_order(SRC, [LOOK[0], LOOK[0]]) == LOOK[0])
    control('the check of the source does not compare white space', lambda: find_in_order('a  b\n c', ['a b', 'c']) is None and find_in_order('a b c', ['a   b', ' c']) is None)

    # The real functions, on an ephemeral instance.
    inst = DagsterInstance.ephemeral()

    @dg.op
    def load_day():
        return 1

    @dg.job
    def load_orders():
        load_day()

    def make_run(key, sensor, status):
        tags = {SENSOR_NAME_TAG: sensor}
        if key:
            tags[RUN_KEY_TAG] = key
        return inst.create_run_for_job(load_orders, run_id=str(uuid.uuid4()), tags=tags, status=status)

    started = make_run(day_name(1), 'inbox', DagsterRunStatus.STARTED)
    waiting = make_run(day_name(2), 'inbox', DagsterRunStatus.NOT_STARTED)
    other = make_run(day_name(3), 'other_sensor', DagsterRunStatus.SUCCESS)
    inbox = types.SimpleNamespace(name='inbox')
    asks = [RunRequest(run_key=day_name(n)) for n in (1, 2, 3)] + [RunRequest(run_key=None)]
    found = DS.fetch_existing_runs(inst, inbox, asks)
    expect(sorted(found) == [day_name(1), day_name(2)], 'fetch_existing_runs: the sensor inbox finds the runs of its own keys, and not the run that another sensor made with file 03: %s' % sorted(found))
    expect(found[day_name(1)].run_id == started.run_id and found[day_name(2)].run_id == waiting.run_id, 'fetch_existing_runs returns the run that carries the key')
    expect(DS.fetch_existing_runs(inst, inbox, [RunRequest(run_key=None), RunRequest(run_key='')]) == {}, 'fetch_existing_runs: a request with no key, or with an empty key, is never looked up')
    expect(sorted(DS.fetch_existing_runs(inst, types.SimpleNamespace(name='other_sensor'), asks)) == [day_name(3)] and other.run_id, 'fetch_existing_runs: the other sensor finds only its own run')

    made = []

    def fake_create(instance, code_location, remote_sensor, remote_job, run_id, run_request, target_data):
        made.append(run_request.run_key)
        return types.SimpleNamespace(run_id=run_id, status=DagsterRunStatus.NOT_STARTED)

    real_create, DS._create_sensor_run = DS._create_sensor_run, fake_create
    logger = logging.getLogger('verify_round')
    logger.disabled = True
    by_key = dict(found)
    try:
        def ask(key):
            return DS._get_or_create_sensor_run(logger, inst, None, inbox, None, str(uuid.uuid4()), RunRequest(run_key=key), None, by_key)
        r_started, r_waiting, r_other, r_none1, r_none2 = ask(day_name(1)), ask(day_name(2)), ask(day_name(3)), ask(None), ask(None)
    finally:
        DS._create_sensor_run = real_create
    expect(isinstance(r_started, DS.SkippedSensorRun) and r_started.run_key == day_name(1) and r_started.existing_run.run_id == started.run_id,
           '_get_or_create_sensor_run: a request whose key has a run that started gets SkippedSensorRun, and no second run')
    expect(getattr(r_waiting, 'run_id', None) == waiting.run_id, '_get_or_create_sensor_run: a run that was created and has not started is used again')
    expect(made == [day_name(3), None, None], '_get_or_create_sensor_run: a key that only another sensor used gets a run, and a request with no key gets a new run every time: %s' % made)
    expect(not isinstance(r_other, DS.SkippedSensorRun) and not isinstance(r_none1, DS.SkippedSensorRun) and not isinstance(r_none2, DS.SkippedSensorRun), 'the runs that were created are not skipped')

    ctx = dg.build_sensor_context(cursor=None)
    ctx.update_cursor('text')
    expect(ctx.cursor == 'text', 'update_cursor takes text')
    ctx.update_cursor(None)
    expect(ctx.cursor is None, 'update_cursor takes None')
    for value in (set(), 5, ['a'], b'x'):
        try:
            ctx.update_cursor(value)
            refused = False
        except Exception as e:      # noqa: BLE001
            refused = type(e).__module__.startswith('dagster')
        expect(refused, 'update_cursor refuses a %s' % type(value).__name__)
    for key, fine in (('a', True), (None, True), ('', True), (5, False), (b'x', False), (['a'], False)):
        try:
            RunRequest(run_key=key)
            accepted = True
        except Exception:      # noqa: BLE001
            accepted = False
        expect(accepted == fine, 'RunRequest %s a run key of type %s' % ('takes' if fine else 'refuses', type(key).__name__))

    # The sensors of the round inside a real @dg.sensor, six ticks, the cursor carried by hand as the daemon carries it.
    where = {'tick': 1}

    def real_sensor(fn):
        @dg.sensor(job=load_orders, name='inbox_sensor')
        def inbox_sensor(context):
            requests, cursor = fn(listing(where['tick']), context.cursor or '')
            context.update_cursor(cursor)
            return [dg.RunRequest(run_key=key, tags={'file': f}) for f, key in requests]
        return inbox_sensor

    for name, path in SENSORS.items():
        plain, real = load_module(path, 'plain_' + name), load_module(path, 'real_' + name)
        sensor, cur_plain, cur_real, same, failed_at = real_sensor(real.tick), '', None, True, None
        for tick in range(1, 7):
            where['tick'] = tick
            want_requests, want_cursor = plain.tick(listing(tick), cur_plain)
            try:
                out = sensor.evaluate_tick(dg.build_sensor_context(cursor=cur_real))
            except Exception as e:      # noqa: BLE001
                failed_at = (tick, type(e).__name__)
                break
            got = out.run_requests or []
            same = same and [r.tags['file'] for r in got] == [f for f, _ in want_requests] and out.cursor == want_cursor
            same = same and (name == 'fresh_key' or [r.run_key for r in got] == [k for _, k in want_requests])
            cur_plain, cur_real = want_cursor, out.cursor
        if name == 'cursor_is_a_set':
            expect(failed_at == (1, 'ParameterCheckError'), 'inside a real sensor, the sensor that returns a set stops at tick 1 with ParameterCheckError: %s' % (failed_at,))
        else:
            expect(failed_at is None and same, 'inside a real sensor, %s returns the same requests and the same cursor at all six ticks as the plain function%s' % (name, '' if failed_at is None else ' (stopped: %s)' % (failed_at,)))

# ----------------------------------------------------------------------------------------------------------------------
# 2. The files
# ----------------------------------------------------------------------------------------------------------------------
FILES = REC['files']
expect(sorted(FILES) == sorted(['solution', 'starter'] + ['wrong/' + w for w in WRONG]), 'js/round.js holds the solution, the starter and the %d wrong sensors, and nothing else' % len(WRONG))
expect(sorted(p.stem for p in (ROUND / 'wrong').glob('*.py')) == sorted(WRONG), 'round/wrong holds the wrong sensors that js/round.js lists')
for key, path in [('solution', SENSORS['solution']), ('starter', STARTER)] + [('wrong/' + w, SENSORS[w]) for w in WRONG]:
    expect(FILES[key] == path.read_text(encoding='utf-8'), 'js/round.js holds %s as it is on disk' % path.relative_to(ROOT).as_posix())


def changed(a, b):
    """The lines that b removed from a and the lines that it added."""
    sa, sb = a.splitlines(), b.splitlines()
    removed, added = [], []
    for op, i1, i2, j1, j2 in difflib.SequenceMatcher(None, sa, sb, autojunk=False).get_opcodes():
        if op in ('delete', 'replace'):
            removed += sa[i1:i2]
        if op in ('insert', 'replace'):
            added += sb[j1:j2]
    return {'removed': removed, 'added': added}


for name, path in ALL.items():
    text = path.read_text(encoding='utf-8')
    try:
        tree = ast.parse(text)
    except SyntaxError as e:
        bad('%s does not parse: %s' % (path.name, e))
        continue
    fns = [n for n in tree.body if isinstance(n, ast.FunctionDef) and n.name == 'tick']
    expect(len(fns) == 1 and [a.arg for a in fns[0].args.args] == ['files', 'cursor'], '%s defines tick(files, cursor)' % name)
    modules = {a.name.split('.')[0] for n in ast.walk(tree) if isinstance(n, ast.Import) for a in n.names} | {n.module.split('.')[0] for n in ast.walk(tree) if isinstance(n, ast.ImportFrom)}
    expect(modules <= set(sys.stdlib_module_names), '%s imports only the standard library: %s' % (name, sorted(modules)))
    longest = max(len(line) for line in text.splitlines())
    expect(longest <= MAX_LINE, '%s has no line longer than %d columns (the longest has %d)' % (name, MAX_LINE, longest))
    expect(not re.search(r'[^\x00-\x7f]', text), '%s holds only ASCII characters' % name)

tree = ast.parse(STARTER.read_text(encoding='utf-8'))
body = [n for n in tree.body if isinstance(n, ast.FunctionDef)][0].body
expect([type(n).__name__ for n in body] == ['Raise'] and isinstance(body[0].exc, ast.Name) and body[0].exc.id == 'NotImplementedError', 'the starter has one statement: raise NotImplementedError')
expect([type(n).__name__ for n in ast.parse(SOLUTION).body] == ['Import', 'FunctionDef'], 'the solution holds an import and one function, and no variable in the module that could keep a name')
for w in WRONG:
    text = SENSORS[w].read_text(encoding='utf-8')
    d = changed(SOLUTION, text)
    expect(REC['diff'][w] == d, 'js/round.js holds the lines that %s changes, as a second comparison finds them' % w)
    expect(len(text.splitlines()) <= 12, '%s is no longer than 12 lines (%d)' % (w, len(text.splitlines())))
    if w in ('no_key', 'fresh_key', 'drops_backlog', 'takes_tmp'):
        expect(0 < len(d['removed']) <= 3 and 0 < len(d['added']) <= 3, '%s is the solution with two or three lines changed (%d out, %d in)' % (w, len(d['removed']), len(d['added'])))
    else:
        expect(len(d['removed']) >= 5 and 5 <= len(text.splitlines()) <= 10, '%s is written differently: %d of the 11 lines of the solution are gone, and it has %d lines' % (w, len(d['removed']), len(text.splitlines())))

# ----------------------------------------------------------------------------------------------------------------------
# 3. An independent model
# ----------------------------------------------------------------------------------------------------------------------
Event = collections.namedtuple('Event', 'what file key tick')        # what is run, skip or again


class Life:
    """One life of a sensor: the file is loaded again, so the variables of its module start empty, as in a new Python process."""
    n = 0

    def __init__(self, path):
        Life.n += 1
        self.module = load_module(path, 'life_%d' % Life.n)

    def tick(self, files, cursor):
        with contextlib.redirect_stdout(io.StringIO()):
            return self.module.tick(list(files), cursor)


def play(path, crash=None, restart=False):
    """The six ticks in this process. crash is None, or (tick, 'during' or 'between'). The daemon keeps the run keys of the runs that started and the cursor of the last tick that ended."""
    events, trace, keys, asked, cursor = [], [], set(), set(), ''
    res = {'crash': crash, 'failure': None, 'restart': None, 'restart_error': None}
    life = Life(path)

    def evaluate(tick):
        try:
            requests, new = life.tick(listing(tick), cursor)
        except Exception as e:      # noqa: BLE001
            res['failure'] = ('error', tick, type(e).__name__)
            return None
        if not isinstance(new, str):
            res['failure'] = ('cursor', tick, type(new).__name__)
            return None
        trace.append({'tick': tick, 'asked': [f for f, _ in requests], 'cursor': new})
        return requests, new

    def deliver(tick, requests):
        for f, key in requests:
            if f in asked:
                events.append(Event('again', f, key, tick))
            if key and key in keys:
                events.append(Event('skip', f, key, tick))
                continue
            events.append(Event('run', f, key, tick))
            if key:
                keys.add(key)

    for tick in range(1, 7):
        answer = evaluate(tick)
        if answer is None:
            break
        if crash and crash[0] == tick:
            if crash[1] == 'between':
                deliver(tick, answer[0])            # the runs start, and the cursor is not saved
            life = Life(path)                       # the process dies, and the new one has no memory
            answer = evaluate(tick)
            if answer is None:
                break
        deliver(tick, answer[0])
        cursor = answer[1]
        asked |= {f for f, _ in answer[0]}
    if restart and res['failure'] is None:
        life = Life(path)
        answer = evaluate(7)
        if answer is None:
            res['restart_error'], res['failure'] = res['failure'], None
            res['restart'] = []
        else:
            res['restart'] = [f for f, _ in answer[0]]
    res.update({'events': events, 'trace': trace})
    res['runs'] = [(e.file, e.key, e.tick) for e in events if e.what == 'run']
    res['skipped'] = sum(1 for e in events if e.what == 'skip')
    res['again'] = [(e.tick, e.file) for e in events if e.what == 'again']
    return res


SCENARIOS = [('clean', None, False)] + [('during', (t, 'during'), False) for t in range(1, 7)] + [('between', (t, 'between'), False) for t in range(1, 7)] + [('restart', None, True)]


def judge(res):
    """The mistakes of one run, found from its events alone."""
    if res['failure']:
        return {'kinds': [res['failure'][0]], 'failure': res['failure']}
    per = collections.Counter(e.file for e in res['events'] if e.what == 'run')
    lost = sorted(set(LANDED) - set(per))
    twice = {f: per[f] for f in sorted(per) if f in LANDED and per[f] > 1}
    strange = sorted(f for f in per if f not in LANDED)
    again = []
    for e in res['events']:
        if e.what == 'again' and e.file not in [f for _, f in again]:
            again.append((e.tick, e.file))
    found = (('lost', lost), ('twice', twice), ('strange', strange), ('again', again))
    return {'kinds': [k for k, v in found if v], 'lost': lost, 'twice': twice, 'strange': strange, 'again': again}


def model(path):
    """The four checks of one sensor from the model: the verdicts, the first wrong run of each check, and every run."""
    runs = [(cid, play(path, crash, restart)) for cid, crash, restart in SCENARIOS]
    verdicts = []
    for cid in ('clean', 'during', 'between'):
        mine = [(r, judge(r)) for c, r in runs if c == cid]
        wrong = [(r, j) for r, j in mine if j['kinds']]
        verdicts.append({'check': cid, 'ok': not wrong, 'runs': len(mine), 'wrong': len(wrong), 'counts': {k: sum(1 for _, j in mine if k in j['kinds']) for k in KINDS}, 'first': wrong[0] if wrong else None})
    base = [r for c, r in runs if c == 'restart'][0]
    asked = None if base['restart'] is None else len(base['restart'])
    ok = base['failure'] is None and asked == 0
    verdicts.append({'check': 'restart', 'ok': ok, 'runs': 1, 'wrong': 0 if ok else 1, 'counts': {'asked': asked}, 'first': None, 'base': base})
    return verdicts, runs


def tail(n, one, many):
    return '' if n == 0 else one if n == 1 else many % n


def says(said, j):
    """The sentence of the report names the facts that the model found, in the order of the kinds, one clause for each kind."""
    clauses = said.split('; ')
    if len(clauses) != len(j['kinds']):
        return False
    want = []
    if j['kinds'] == ['cursor']:
        return said == 'the cursor that tick %d returned is a %s, and a cursor must be text' % j['failure'][1:]
    if j['kinds'] == ['error']:
        return re.fullmatch(r'it stopped at tick %d: %s.*' % (j['failure'][1], re.escape(j['failure'][2])), said) is not None
    if j['lost']:
        want.append('file %s never got a run%s' % (j['lost'][0], tail(len(j['lost']) - 1, ', and neither did one other file', ', and neither did %d other files')))
    if j['twice']:
        f = next(iter(j['twice']))
        want.append('file %s got %d runs%s' % (f, j['twice'][f], tail(len(j['twice']) - 1, ', and so did one other file', ', and so did %d other files')))
    if j['strange']:
        want.append('file %s got a run, but %s%s' % (j['strange'][0], 'the file was still being written' if j['strange'][0].endswith('.tmp') else 'no such file landed',
                                                      tail(len(j['strange']) - 1, ', and one other name got a run in the same way', ', and %d other names got a run in the same way')))
    if j['again']:
        want.append('tick %d asked again for %s, which a saved tick had asked for already%s' % (j['again'][0][0], j['again'][0][1], tail(len(j['again']) - 1, ', and for one other file', ', and for %d other files')))
    return clauses == want


# A table that was worked out by hand from the code of each sensor, before anything ran: the number of wrong runs of [no crash, crash while a tick runs, crash after the runs start, started again].
# The ticks that ask for a file are 1, 3, 4 and 5, so a sensor with no run key doubles runs at 4 of the 6 crash points. A sensor with no memory is wrong from tick 2 on: 5 of 6.
EXPECT = {'solution': [0, 0, 0, 0], 'no_key': [0, 0, 4, 0], 'fresh_key': [0, 0, 4, 0], 'in_memory': [0, 5, 5, 1], 'ask_all': [1, 6, 6, 1], 'high_water': [1, 6, 6, 0],
          'drops_backlog': [1, 6, 6, 0], 'takes_tmp': [1, 6, 6, 0], 'cursor_is_a_set': [1, 6, 6, 1]}
RESTART_SAID = {'in_memory': 'Started again with the last listing and the saved cursor, it asked for 8 files that already have a run.', 'ask_all': 'Started again with the last listing and the saved cursor, it asked for 8 files that already have a run.',
                'cursor_is_a_set': 'Not tried, because the six ticks did not finish.', 'starter': 'Not tried, because the six ticks did not finish.'}

expect([listing(t) for t in range(1, 7)] == [e['files'] for e in R.SCRIPT], 'the six listings that are made here from the arrivals equal the listings of roundlib.py')
expect(LANDED == R.LANDED == REC['landed'], 'the eight files that land are the same in the model, in roundlib.py and in the recording')
expect([t['tick'] for t in REC['script']] == list(range(1, 7)) and [t['files'] for t in REC['script']] == [listing(t) for t in range(1, 7)], 'js/round.js holds the six listings')
expect(R.scenarios() == [(c, k and k[0], k and k[1], r) for c, k, r in SCENARIOS], 'the 14 runs of the checker are the 14 runs of the model: no crash, 6 + 6 crash points, the restart')

LIVE, MODEL = {}, {}
for name, path in ALL.items():
    real_runs = R.run_all(path)
    live = R.verdicts(real_runs)
    LIVE[name] = live
    mv, mruns = model(path)
    MODEL[name] = (mv, mruns)
    keyed = name != 'fresh_key'
    for (cid, rr), (mcid, mr) in zip(real_runs, mruns):
        tag = '%s, %s%s' % (name, cid, '' if mr['crash'] is None else ' at tick %d' % mr['crash'][0])
        expect(cid == mcid and rr['crash_at'] == (mr['crash'] and mr['crash'][0]) and rr['where'] == (mr['crash'] and mr['crash'][1]), 'the run %s has the same crash in the model and in roundlib.py' % tag, 'runs')
        expect([(f, t) for f, _, t in rr['runs']] == [(f, t) for f, _, t in mr['runs']], 'the runs of %s start the same files at the same ticks' % tag, 'runs')
        expect(not keyed or [tuple(x) for x in rr['runs']] == mr['runs'], 'the runs of %s hold the same run keys' % tag, 'runs')
        expect(rr['skipped'] == mr['skipped'], 'the daemon skips as many requests in %s: %d' % (tag, mr['skipped']), 'runs')
        expect([tuple(x) for x in rr['again']] == mr['again'], 'the requests for a file that a saved tick had asked for are the same in %s' % tag, 'runs')
        expect([(t['tick'], t['asked']) for t in rr['trace']] == [(t['tick'], t['asked']) for t in mr['trace']] and (not keyed or [t['cursor'] for t in rr['trace']] == [t['cursor'] for t in mr['trace']]),
               'the answers of every call of tick, and the cursors, are the same in %s' % tag, 'runs')
        if mr['failure']:
            e = rr['error']
            expect(e is not None and (e['kind'], e['tick']) == mr['failure'][:2] and (e['text'] == mr['failure'][2] or e['kind'] == 'cursor' and e['text'] == mr['failure'][2]), 'the error of %s is the same: %s' % (tag, mr['failure']), 'runs')
        else:
            expect(rr['error'] is None, 'neither the model nor roundlib.py sees an error in %s' % tag, 'runs')
    for lv, mv1 in zip(live, mv):
        for field in ('check', 'ok', 'runs', 'wrong', 'counts'):
            expect(lv[field] == mv1[field], 'verdict of %s, check %s, %s: roundlib.py %r, the model %r' % (name, lv['check'], field, lv[field], mv1[field]), 'verdicts')
        if mv1['first']:
            (run, j), f = mv1['first'], lv['first']
            expect(f is not None and f['crash_at'] == (run['crash'] and run['crash'][0]) and f['where'] == (run['crash'] and run['crash'][1]), 'the first wrong run of %s, check %s, is the one that the model finds' % (name, lv['check']), 'sentences')
            expect(f is not None and says(f['said'], j), 'the sentence about the first wrong run of %s, check %s, names the facts of the model: "%s"' % (name, lv['check'], f and f['said']), 'sentences')
        elif lv['check'] != 'restart':
            expect(lv['first'] is None, 'a check that is right has no first wrong run (%s, %s)' % (name, lv['check']), 'sentences')
    base = mv[3]['base']
    want = RESTART_SAID.get(name, '')
    if name in ('in_memory', 'ask_all'):
        expect(live[3]['said'] == want and base['restart'] and len(base['restart']) == 8, 'the restart sentence of %s says 8 files: "%s"' % (name, live[3]['said']), 'sentences')
    else:
        expect(live[3]['said'] == want, 'the restart sentence of %s is "%s"' % (name, want), 'sentences')
    if name in EXPECT:
        expect([c['wrong'] for c in live] == EXPECT[name], 'the wrong runs of %s equal the table that was worked out by hand: %s' % (name, EXPECT[name]), 'verdicts')
        if name != 'fresh_key':
            expect(live == REC['checks'][name], 'the verdicts of %s equal what js/round.js records, with every sentence' % name, 'verdicts')
        else:
            expect([{k: v for k, v in c.items()} for c in live] == REC['checks'][name], 'the verdicts of fresh_key equal what js/round.js records (the runs hold no key)', 'verdicts')
expect([c['ok'] for c in LIVE['starter']] == [False] * 4 and [c['wrong'] for c in LIVE['starter']] == [1, 6, 6, 1], 'the starter is wrong in all 14 runs: it stops with NotImplementedError at tick 1')
expect(all(c['first'] is None or 'NotImplementedError' in c['first']['said'] for c in LIVE['starter']), 'the sentence about the starter names NotImplementedError')

sol_trace = [t for t in MODEL['solution'][1][0][1]['trace']]
expect([t['tick'] for t in sol_trace if t['asked']] == [1, 3, 4, 5], 'the solution asks for files at ticks 1, 3, 4 and 5 only: a sensor with no run key doubles runs at those 4 crash points of 6')
expect([t['asked'] for t in sol_trace] == [[LANDED[0], LANDED[1]], [], [LANDED[3]], [LANDED[2]], LANDED[4:], []], 'the solution asks for 01 and 02, then nothing, then 04, then the late 03, then 05 to 08, then nothing')
expect(MODEL['solution'][1][0][1]['trace'][3]['cursor'] == json.dumps(sorted(LANDED[:4])), 'the cursor of the solution after tick 4 is the JSON text of the four names that it asked for')
ticks_with_ask = [t for t in range(1, 7) if sol_trace[t - 1]['asked']]
for w, bound in (('no_key', ticks_with_ask), ('fresh_key', ticks_with_ask)):
    wrong_ticks = [r['crash'][0] for c, r in MODEL[w][1] if c == 'between' and judge(r)['kinds']]
    expect(wrong_ticks == bound, 'the sensor %s doubles runs at the crash points %s, the ticks that ask for a file' % (w, wrong_ticks))
expect([r['crash'][0] for c, r in MODEL['in_memory'][1] if c == 'during' and judge(r)['kinds']] == [2, 3, 4, 5, 6], 'the sensor with no memory is wrong when the process dies at tick 2 to 6, and not at tick 1')

for key, rec in REC['traces'].items():
    sensor, where = key.split('/')
    m = re.fullmatch(r'(clean|during|between)(\d*)', where)
    crash = (int(m.group(2)), m.group(1)) if m.group(2) else None
    got = play(ALL[sensor], crash)
    expect(rec['crash_at'] == (crash and crash[0]) and rec['where'] == (crash and crash[1]), 'the recorded trace %s is the run that its name says' % key, 'traces')
    expect([[f, k, t] for f, k, t in got['runs']] == rec['runs'] and got['skipped'] == rec['skipped'] and [list(x) for x in got['again']] == rec['again'], 'the recorded trace %s holds the runs, the skipped requests and the repeated asks of the model' % key, 'traces')
    expect(got['trace'] == rec['trace'], 'the recorded trace %s holds the answers and the cursors of the model' % key, 'traces')

# ----------------------------------------------------------------------------------------------------------------------
# 4. check_round.py as a learner runs it
# ----------------------------------------------------------------------------------------------------------------------
CLI = HERE / 'check_round.py'
COMMAND = 'python dagster-prefect/verify/check_round.py my_sensor.py'


def run_cli(text, name='my_sensor.py', arg=None):
    folder = TMPDIR / ('cli%d' % len(list(TMPDIR.glob('cli*'))))
    folder.mkdir()
    if text is not None:
        (folder / name).write_text(text, encoding='utf-8')
    r = subprocess.run([sys.executable, str(CLI)] + ([] if arg == '' else [arg or name]), cwd=folder, capture_output=True, text=True, timeout=300)
    return r, sorted(p.name for p in folder.iterdir())


for key in REC['order']:
    text = FILES['solution' if key == 'solution' else 'wrong/' + key]
    r, left = run_cli(text)
    said = COMMAND + '\n' + r.stdout.rstrip('\n') + '\nexit code %d' % r.returncode
    expect(said == REC['cli'][key], 'check_round.py on %s prints what js/round.js records, word for word' % key, 'cli')
    expect(r.returncode == (0 if key == 'solution' else 1), 'check_round.py exits with %d on %s' % (0 if key == 'solution' else 1, key), 'cli')
    expect(left == ['my_sensor.py'], 'check_round.py leaves nothing next to the sensor of the learner: %s' % left, 'cli')
expect(max(len(line) for v in REC['cli'].values() for line in v.splitlines()) <= MAX_LINE, 'no line that check_round.py prints is longer than %d columns' % MAX_LINE)
r, _ = run_cli(STARTER.read_text(encoding='utf-8'))
expect(r.returncode == 1 and '0 of 4 checks right' in r.stdout and 'NotImplementedError' in r.stdout and 'Traceback' not in r.stdout + r.stderr, 'check_round.py on the starter: exit 1, 0 of 4, and it names NotImplementedError')
r, _ = run_cli(None, arg='nothing.py')
expect(r.returncode != 0 and 'is not a file' in r.stderr and 'Traceback' not in r.stderr, 'a file that does not exist gets "is not a file" and no traceback')
r, _ = run_cli(None, arg='.')
expect(r.returncode != 0 and 'is not a file' in r.stderr and 'Traceback' not in r.stderr, 'a folder gets "is not a file" and no traceback')
r, _ = run_cli('def tick(files, cursor)\n    return [], ""\n')
expect(r.returncode == 1 and 'did not load' in r.stdout and 'SyntaxError' in r.stdout and 'Traceback' not in r.stdout + r.stderr and '0 of 4 checks right' in r.stdout, 'a file that does not parse gets "did not load" with SyntaxError, 0 of 4 and no traceback')
r, _ = run_cli('x = 1\n')
expect(r.returncode == 1 and 'no function named tick' in r.stdout and 'Traceback' not in r.stdout + r.stderr, 'a file with no tick says "no function named tick"')
r, _ = run_cli('')
expect(r.returncode == 1 and 'no function named tick' in r.stdout and 'Traceback' not in r.stdout + r.stderr, 'an empty file says "no function named tick"')
r, _ = run_cli(None, arg='')
expect(r.returncode == 2 and 'usage' in r.stderr.lower(), 'no argument: exit 2 and the usage')
t0 = time.time()
r, _ = run_cli(SOLUTION)
expect(time.time() - t0 < 5 and r.returncode == 0, 'the checker takes less than 5 seconds on a right sensor (check_round.py says about 2): %.1f s' % (time.time() - t0))

# ----------------------------------------------------------------------------------------------------------------------
# 5. Controls
# ----------------------------------------------------------------------------------------------------------------------
VARIANTS = TMPDIR / 'variants'
VARIANTS.mkdir()
COUNT = [0]


def edit(text, *pairs):
    for old, new in pairs:
        assert text.count(old) == 1, 'there is no single "%s" in the text' % old
        text = text.replace(old, new)
    return text


def check_text(text, lib=R):
    COUNT[0] += 1
    p = VARIANTS / ('v%02d.py' % COUNT[0])
    p.write_text(text, encoding='utf-8')
    return lib.check_sensor(p)


def profile(v):
    return [c['wrong'] for c in v]


def first_said(v):
    return next((c['first']['said'] for c in v if c['first']), None) or v[3]['said']


# The judge, on runs that are made by hand.
def fake(runs=(), again=(), error=None, restart=None):
    return {'error': error, 'runs': [list(x) for x in runs], 'again': [list(x) for x in again], 'restart': restart}


GOOD = [(f, f, 1 + i // 2) for i, f in enumerate(LANDED)]
control('the judge accepts one run for each of the eight files', lambda: R.judge_run(fake(GOOD))['kinds'] == [])
control('the judge refuses a file with no run, and names it', lambda: R.judge_run(fake(GOOD[:-1]))['kinds'] == ['lost'] and LANDED[-1] in R.judge_run(fake(GOOD[:-1]))['said'])
control('the judge counts the other files that have no run', lambda: 'neither did 2 other files' in R.judge_run(fake(GOOD[:-3]))['said'] and 'neither did one other file' in R.judge_run(fake(GOOD[:-2]))['said'])
control('the judge refuses a file with two runs, and says how many', lambda: R.judge_run(fake(GOOD + [GOOD[2]]))['kinds'] == ['twice'] and 'got 2 runs' in R.judge_run(fake(GOOD + [GOOD[2]]))['said'])
control('the judge refuses a run for the .tmp name and says that the file was still written', lambda: R.judge_run(fake(GOOD + [(LANDED[4] + '.tmp', 'k', 4)]))['kinds'] == ['strange'] and 'still being written' in R.judge_run(fake(GOOD + [(LANDED[4] + '.tmp', 'k', 4)]))['said'])
control('the judge refuses a run for a name that never landed', lambda: R.judge_run(fake(GOOD + [('orders_2026-03-09.json', 'k', 6)]))['kinds'] == ['strange'] and 'no such file landed' in R.judge_run(fake(GOOD + [('orders_2026-03-09.json', 'k', 6)]))['said'])
control('the judge refuses a request for a file that a saved tick had asked for', lambda: R.judge_run(fake(GOOD, again=[(2, LANDED[0])]))['kinds'] == ['again'] and 'tick 2 asked again for ' + LANDED[0] in R.judge_run(fake(GOOD, again=[(2, LANDED[0])]))['said'])
control('the judge names each of two faults, in the order lost, twice', lambda: R.judge_run(fake(GOOD[1:] + [GOOD[2]]))['kinds'] == ['lost', 'twice'] and R.judge_run(fake(GOOD[1:] + [GOOD[2]]))['said'].count('; ') == 1)
control('the judge turns a cursor that is not text into one mistake', lambda: R.judge_run(fake(error={'tick': 3, 'kind': 'cursor', 'text': 'set'}))['kinds'] == ['cursor'])
control('the judge turns an error into one mistake and names the tick', lambda: R.judge_run(fake(error={'tick': 3, 'kind': 'error', 'text': 'ValueError: boom'}))['said'] == 'it stopped at tick 3: ValueError: boom')
control('the judge says that a file did not load', lambda: R.judge_run(fake(error={'tick': 0, 'kind': 'load', 'text': 'SyntaxError: x'}))['said'] == 'the file did not load (SyntaxError: x)')
control('the restart judge accepts a sensor that asks for nothing', lambda: R.judge_restart(fake(restart={'asked': [], 'error': None})) is None)
control('the restart judge refuses one file, and says "has" for one file', lambda: R.judge_restart(fake(restart={'asked': [LANDED[0]], 'error': None})) == ('asks', 'it asked for 1 file that already has a run'))
control('the restart judge says "have" for two files', lambda: R.judge_restart(fake(restart={'asked': LANDED[:2], 'error': None})) == ('asks', 'it asked for 2 files that already have a run'))
control('the restart judge refuses an error, and says "never" when the six ticks did not finish', lambda: R.judge_restart(fake(restart={'asked': [], 'error': 'boom'}))[0] == 'error' and R.judge_restart(fake(error={'tick': 1, 'kind': 'error', 'text': 'x'}))[0] == 'never')

# Sensors that are right.
RIGHT = {
    'the cursor is the names, one on each line': edit(SOLUTION, ("seen = set(json.loads(cursor)) if cursor else set()", "seen = set(cursor.split('\\n')) if cursor else set()"), ("json.dumps(sorted(seen | set(new)))", "'\\n'.join(sorted(seen | set(new)))")),
    'the cursor is the names, with commas': edit(SOLUTION, ("seen = set(json.loads(cursor)) if cursor else set()", "seen = set(cursor.split(',')) if cursor else set()"), ("json.dumps(sorted(seen | set(new)))", "','.join(sorted(seen | set(new)))")),
    'the run key has a prefix': edit(SOLUTION, ("requests = [(f, f) for f in new]", "requests = [(f, 'inbox:' + f) for f in new]")),
    'the run key holds the file and the length of the cursor, the same on every try': edit(SOLUTION, ("requests = [(f, f) for f in new]", "requests = [(f, f + ':' + str(len(seen))) for f in new]")),
    'the sensor prints a line, and a text with no line end, at load and at every tick': edit(SOLUTION, ("import json\n", "import json\nimport sys\n\nsys.stdout.write('loaded, no line end')\n"), ("    seen = set(json", "    print('tick')\n    sys.stdout.write('no line end')\n    seen = set(json")),
    'the requests are lists and not tuples': edit(SOLUTION, ("requests = [(f, f) for f in new]", "requests = [[f, f] for f in new]")),
    'the answer is a list and not a tuple': edit(SOLUTION, ("return requests, json.dumps(sorted(seen | set(new)))", "return [requests, json.dumps(sorted(seen | set(new)))]")),
    'the cursor is JSON with an indent and a line end': edit(SOLUTION, ("json.dumps(sorted(seen | set(new)))", "json.dumps(sorted(seen | set(new)), indent=2) + '\\n'")),
    'the sensor skips the names that end in .tmp, and takes the others': edit(SOLUTION, ("f.endswith('.json')", "not f.endswith('.tmp')")),
    'the function has type hints': edit(SOLUTION, ("def tick(files, cursor):", "def tick(files: list[str], cursor: str) -> tuple[list[tuple[str, str]], str]:")),
    'the cursor is a high-water mark with the names above it': (
        "import json\nimport re\n\n\ndef day(name):\n    return int(re.search(r'-(\\d\\d)\\.json$', name).group(1))\n\n\ndef tick(files, cursor):\n"
        "    state = json.loads(cursor) if cursor else {'mark': 0, 'above': []}\n    mark, above = state['mark'], set(state['above'])\n"
        "    new = sorted(f for f in files if f.endswith('.json') and day(f) > mark and f not in above)\n    days = sorted(day(f) for f in above | set(new))\n"
        "    while days and days[0] == mark + 1:\n        mark += 1\n        days.pop(0)\n    keep = sorted(f for f in above | set(new) if day(f) > mark)\n"
        "    return [(f, f) for f in new], json.dumps({'mark': mark, 'above': keep})\n"),
}
for label, text in RIGHT.items():
    control('a right sensor passes all four checks: ' + label, lambda text=text: profile(check_text(text)) == [0, 0, 0, 0])

# Sensors that are wrong.
STATE_FILE = ("import json\nimport os\n{imp}\n\ndef tick(files, cursor):\n    path = {path}\n    seen = set(json.load(open(path))) if os.path.exists(path) else set()\n"
              "    new = sorted(f for f in files if f.endswith('.json') and f not in seen)\n    json.dump(sorted(seen | set(new)), open(path, 'w'))\n    return [(f, f) for f in new], ''\n")
WRONG_VARIANTS = [
    ('the run key is an empty text', edit(SOLUTION, ("requests = [(f, f) for f in new]", "requests = [(f, '') for f in new]")), [0, 0, 4, 0], None),
    # The counter of the new process starts at 0 again, so at tick 1 the keys of the two tries agree. At ticks 3, 4 and 5 the first process has counted past them and the keys differ.
    ('the run key comes from a counter in the module, wrong at the three crash points where the counters differ', edit(SOLUTION, ("import json\n", "import itertools\nimport json\n\ncounter = itertools.count()\n"), ("requests = [(f, f) for f in new]", "requests = [(f, f + str(next(counter))) for f in new]")), [0, 0, 3, 0], None),
    ('the names are kept in a file in the working folder', STATE_FILE.format(imp='', path="'seen.json'"), [0, 5, 5, 1], None),
    ('the names are kept in a file in the temp folder', STATE_FILE.format(imp='import tempfile\n', path="os.path.join(tempfile.gettempdir(), 'seen-round-verify-1.json')"), [0, 5, 5, 1], None),
    ('the names are kept in a file in the home folder', STATE_FILE.format(imp='', path="os.path.expanduser('~/seen.json')"), [0, 5, 5, 1], None),
    ('tick raises an error', edit(SOLUTION, ("    seen = set", "    raise ValueError('boom')\n    seen = set")), [1, 6, 6, 1], 'it stopped at tick 1: ValueError: boom'),
    ('tick raises an error at tick 3 only', edit(SOLUTION, ("    seen = set", "    if len(files) == 3:\n        raise KeyError('x')\n    seen = set")), [1, 6, 6, 1], 'it stopped at tick 3: KeyError'),
    ('tick calls sys.exit', edit(SOLUTION, ("import json\n", "import json\nimport sys\n"), ("    seen = set", "    sys.exit(3)\n    seen = set")), [1, 6, 6, 1], 'it stopped at tick 1: SystemExit: 3'),
    ('tick ends the process', edit(SOLUTION, ("import json\n", "import json\nimport os\n"), ("    seen = set", "    os._exit(1)\n    seen = set")), [1, 6, 6, 1], 'it stopped at tick 1: no answer, because the process ended'),
    ('tick returns None', edit(SOLUTION, ("    return requests, json.dumps(sorted(seen | set(new)))", "    return None")), [1, 6, 6, 1], 'it stopped at tick 1: tick must return (requests, cursor), and it returned NoneType'),
    ('tick returns three values', edit(SOLUTION, ("return requests, json.dumps(sorted(seen | set(new)))", "return requests, json.dumps(sorted(seen | set(new))), 1")), [1, 6, 6, 1], 'it stopped at tick 1: tick must return (requests, cursor), and it returned tuple'),
    ('a file name in the requests is a number', edit(SOLUTION, ("requests = [(f, f) for f in new]", "requests = [(1, f) for f in new]")), [1, 6, 6, 1], 'it stopped at tick 1: requests must be a list of (file, run_key)'),
    ('a run key in the requests is a number', edit(SOLUTION, ("requests = [(f, f) for f in new]", "requests = [(f, 1) for f in new]")), [1, 6, 6, 1], 'it stopped at tick 1: requests must be a list of (file, run_key)'),
    ('the cursor is None', edit(SOLUTION, ("return requests, json.dumps(sorted(seen | set(new)))", "return requests, None")), [1, 6, 6, 1], 'the cursor that tick 1 returned is a NoneType, and a cursor must be text'),
    ('the file does not parse', 'def tick(files, cursor)\n    return [], ""\n', [1, 6, 6, 1], 'the file did not load (SyntaxError'),
    ('the file has no tick', 'x = 1\n', [1, 6, 6, 1], 'the file did not load (no function named tick)'),
]
for label, text, want, said in WRONG_VARIANTS:
    def one(text=text, want=want, said=said):
        v = check_text(text)
        return profile(v) == want and (said is None or (first_said(v) or '').startswith(said))
    control('a wrong sensor is wrong where it must be, and says so: ' + label, one)
control('the files that the state controls wrote are gone with the folder of each life, none is left in the temp folder', lambda: not list(pathlib.Path(tempfile.gettempdir()).glob('seen-round-verify-*')) and not (pathlib.Path.home() / 'seen.json').exists())

# A tick that does not end is stopped after TIMEOUT seconds. The time is made short for these controls.
saved_timeout, R.TIMEOUT = R.TIMEOUT, 2
t0 = time.time()
(VARIANTS / 'loop_tick.py').write_text(edit(SOLUTION, ("    seen = set", "    while True:\n        pass\n    seen = set")), encoding='utf-8')
(VARIANTS / 'loop_load.py').write_text('while True:\n    pass\n\n\ndef tick(files, cursor):\n    return [], ""\n', encoding='utf-8')
loop_in_tick = R.simulate(str(VARIANTS / 'loop_tick.py'))
loop_at_load = R.simulate(str(VARIANTS / 'loop_load.py'))
R.TIMEOUT = saved_timeout
control('a tick that never ends is stopped after the time that is set, and the run says so', lambda: loop_in_tick['error'] == {'tick': 1, 'kind': 'error', 'text': 'no answer in 2 seconds'} and R.judge_run(loop_in_tick)['said'] == 'it stopped at tick 1: no answer in 2 seconds')
control('a file that never ends when it loads is stopped too, and the run says so', lambda: loop_at_load['error'] == {'tick': 0, 'kind': 'load', 'text': 'no answer in 2 seconds'} and R.judge_run(loop_at_load)['said'] == 'the file did not load (no answer in 2 seconds)')
control('the two stopped runs took less than 12 seconds together', lambda: time.time() - t0 < 12)

# Edits of the checker itself: each must change the outcome where it should.
MUT = [0]


def mutated(*edits, runner=()):
    """A copy of roundlib.py and runner.py with edits: (old, new) text pairs, or a function from the text to the new text. The copy is loaded as a module of its own."""
    MUT[0] += 1
    d = TMPDIR / ('mut%02d' % MUT[0])
    d.mkdir()
    for fname, changes in (('roundlib.py', edits), ('runner.py', runner)):
        text = (ROUND / fname).read_text(encoding='utf-8')
        for change in changes:
            new = change(text) if callable(change) else edit(text, change)
            assert new != text, 'an edit of %s changed nothing' % fname
            text = new
        (d / fname).write_text(text, encoding='utf-8')
    spec = importlib.util.spec_from_file_location('roundlib_mut%d' % MUT[0], str(d / 'roundlib.py'))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def prof(lib, name):
    return profile(lib.check_sensor(ALL[name]))


def without_new_process(text):
    return re.sub(r'child\.kill\(\)\s+# the process dies[^\n]*\n(\s+)child, ok = new_life\(k\)', 'ok = True', text, count=1)


MUTATIONS = [
    ('the daemon does not skip a request whose run key has a run', [("            if key and key in st['keys']:", "            if False:")], (), 'solution', [0, 0, 4, 0]),
    ('the cursor is saved before the process dies', [("r['cursor'], save=False)", "r['cursor'], save=True)")], (), 'no_key', [0, 0, 0, 0]),
    # The same process answers the tick again. A sensor with its names in a variable then asks for nothing the second time: it loses the files of ticks 1, 3, 4 and 5 when the answer is lost, and it is right when the runs started.
    ('the process is not replaced after a crash', [without_new_process], (), 'in_memory', [0, 4, 0, 1]),
    ('the partner never writes a .tmp name', [("name(4), TMP], 'what'", "name(4)], 'what'")], (), 'takes_tmp', [0, 0, 0, 0]),
    ('file 03 lands on time, before file 04', [("{'tick': 3, 'files': [name(1), name(2), name(4)]", "{'tick': 3, 'files': [name(1), name(2), name(3), name(4)]")], (), 'high_water', [0, 0, 0, 0]),
    ('the judge ignores a repeated ask', [("    for tick, f in run['again']:", "    for tick, f in []:")], (), 'ask_all', [0, 0, 0, 1]),
    ('the judge ignores a file with no run', [("    lost = [f for f in LANDED if f not in count]", "    lost = []")], (), 'high_water', [0, 0, 0, 0]),
    ('the judge ignores a file with two runs', [("    twice = [f for f in sorted(count) if f in LANDED and count[f] > 1]", "    twice = []")], (), 'no_key', [0, 0, 0, 0]),
    ('the judge ignores a run for a name that is not a finished file', [("    strange = [f for f in sorted(count) if f not in LANDED]", "    strange = []")], (), 'takes_tmp', [0, 0, 0, 0]),
    ('the restart check is dropped', [("    p = judge_restart(base)", "    p = None")], (), 'in_memory', [0, 5, 5, 0]),
]
for label, edits, runner, sensor, want in MUTATIONS:
    control('an edit of the checker changes the outcome as it should: ' + label, lambda e=edits, r=runner, s=sensor, w=want: prof(R, s) != w and prof(mutated(*e, runner=r), s) == w)

lib = mutated(runner=[("if not isinstance(cursor, str):", "if False:")])
control('without the check of the cursor type, the sensor that returns a set no longer gets the message about the cursor', lambda: 'a cursor must be text' in first_said(R.check_sensor(ALL['cursor_is_a_set'])) and 'a cursor must be text' not in first_said(lib.check_sensor(ALL['cursor_is_a_set'])))

tmp_state = 'seen-round-verify-%s.json' % uuid.uuid4().hex
temp_sensor = STATE_FILE.format(imp='import tempfile\n', path="os.path.join(tempfile.gettempdir(), '%s')" % tmp_state)
lib = mutated(("    for key in ('TMPDIR', 'TEMP', 'TMP', 'HOME', 'USERPROFILE'):", "    for key in ():"))
try:
    base, loose = profile(check_text(temp_sensor)), profile(check_text(temp_sensor, lib))
finally:
    for leftover in pathlib.Path(tempfile.gettempdir()).glob(tmp_state):
        leftover.unlink()
control('with the temp folder of the life, a sensor that keeps its names in a file there is wrong; without it, the file survives the crash and the outcome changes', lambda: base == [0, 5, 5, 1] and loose != base)
counts['controls'] = counts.get('controls', 0)

expect(digest(ROUND) == ROUND_BEFORE, 'the files in round/ are the same after all the runs, byte for byte, and no __pycache__ was made')
expect(life_folders() <= LIVES_BEFORE, 'no folder of a sensor life is left in the temp folder: %s' % sorted(p.name for p in life_folders() - LIVES_BEFORE))
if os.path.isdir('/proc'):
    left = []
    for pid in filter(str.isdigit, os.listdir('/proc')):
        try:
            cmd = pathlib.Path('/proc/%s/cmdline' % pid).read_bytes().replace(b'\0', b' ').decode(errors='replace')
        except OSError:
            continue
        if 'runner.py' in cmd and (str(ROUND) in cmd or str(TMPDIR) in cmd):
            left.append(cmd[:100])
    expect(not left, 'no sensor process of the checker is left running: %s' % left)

# ----------------------------------------------------------------------------------------------------------------------
# 6. The recording made again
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


one = copy.deepcopy(REC)
one['checks']['no_key'][2]['wrong'] += 1
control('a recording with one number changed, given to the comparison', lambda: differing(REC, one) == ['checks.no_key[2].wrong'])
one = copy.deepcopy(REC)
one['cli']['solution'] += ' '
control('a recording with one space added to an output, given to the comparison', lambda: differing(REC, one) == ['cli.solution'])
one = copy.deepcopy(REC)
one['meta']['recorded_on'], one['meta']['python'] = '2030-01-01', '3.99.0'
expect(differing(REC, one) == [], 'another date and another Python version are inside the allowance', 'recapture allowances')

if not args.recapture:
    print('skipped: the recording made again (run with --recapture, about 15 seconds)')
else:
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
        expect(digest(ROUND) == ROUND_BEFORE, 'the files in round/ are the same after the recapture', 'recapture')

TMP.cleanup()
print()
print('checked: ' + ', '.join('%d %s' % (v, k) for k, v in sorted(counts.items())) + '  (%.0f seconds)' % (time.time() - t_start))
if skipped:
    print('NOT CHECKED: ' + '; '.join(skipped))
if problems:
    print('%d PROBLEM(S)' % len(problems))
    sys.exit(1)
print('verify_round: all checks passed (%d checks, %d controls)%s' % (sum(v for k, v in counts.items() if k not in ('controls', 'recaptured items')), counts.get('controls', 0), '; part 1 skipped' if skipped else ''))
