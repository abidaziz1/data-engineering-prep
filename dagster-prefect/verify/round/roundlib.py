"""The coding round of mission 6: a sensor that survives a crash.

The learner writes tick(files, cursor). One call is one tick of a Dagster sensor. files is what the partner inbox lists now, and cursor is the text that the last saved tick stored.
The function returns (requests, cursor): the runs to ask for, each as (file, run_key), and the cursor to store.

The checker plays the part of the Dagster daemon, and nothing else runs. It keeps the runs and the saved cursor, calls tick in a new Python process, and kills that process to make a crash.
The rules of the daemon that it plays are read in the source of Dagster 1.13.34 (dagster/_daemon/sensor.py), and the verifier checks them against the installed package:
  - a request whose run key already has a run of this sensor is skipped, so it starts no second run (a run that was created and has not started is started once, not created again). A request with no run key is never looked up, so it always starts a run;
  - the cursor is stored when a tick ends. A crash after the runs start and before the tick ends leaves the runs and the old cursor, and the next tick starts from the old cursor;
  - a new process has nothing in memory from the old one. Here every process also starts in an empty folder, and the temp folder and the home folder of the process are that folder.
Dagster 1.13.34 has one more rule that the checker does not play. When a crash stops a tick after the sensor returned and before the daemon has submitted every run that the sensor asked for, and the tick is less than 24 hours old, the daemon resumes that tick: it submits the runs that are left and ends the tick with the cursor that the sensor returned, without calling the sensor again. The sensor sees nothing of that crash. The checker plays the two crashes that the daemon answers by calling the sensor again from the old cursor: the process dies while the sensor runs (nothing was asked for yet), and the process dies after every run of the tick started and before the tick ends.
The checker never reads the code of the sensor: any sensor that behaves correctly passes. It needs only the standard library.

The inbox is read 6 times (SCRIPT). Eight files land. File 03 lands late, after file 04. File 05 is written under a name that ends in .tmp first. Files 06, 07 and 08 land at once.
Four checks, and a sensor must pass all of them:
  no crash                       after the six ticks every file that landed has exactly one run, no run was started for a file that is not finished, and no tick asked
                                 again for a file that an earlier saved tick had asked for
  crash while a tick runs        the same, with the process killed during tick k and started again, for each k
  crash after the runs start     the same, with the process killed after the runs of tick k started and before its cursor was saved, for each k
  started again after the end    a new process, given the last listing and the saved cursor, asks for nothing
"""
import json
import os
import pathlib
import shutil
import subprocess
import sys
import tempfile
import textwrap
import threading

HERE = pathlib.Path(__file__).resolve().parent
sys.dont_write_bytecode = True

# The report wraps a message at this many columns. The terminal of the lesson shows 93 columns at 1366 pixels and 100 at 1440 pixels (measured in Chromium).
WIDTH = 88

# Seconds that one tick may take. A sensor that is right answers in milliseconds. The verifier makes the time shorter for its own controls.
TIMEOUT = 10


def name(day):
    return 'orders_2026-03-%02d.json' % day


TMP = name(5) + '.tmp'
LANDED = [name(d) for d in range(1, 9)]

# What the inbox lists at each tick, as a partner inbox lists it: in order of the names. File 03 lands after file 04. File 05 is written under a .tmp name and finished at tick 5.
SCRIPT = [
    {'tick': 1, 'files': [name(1), name(2)], 'what': 'Files 01 and 02 land.'},
    {'tick': 2, 'files': [name(1), name(2)], 'what': 'Nothing new.'},
    {'tick': 3, 'files': [name(1), name(2), name(4)], 'what': 'File 04 lands before file 03.'},
    {'tick': 4, 'files': [name(1), name(2), name(3), name(4), TMP], 'what': 'File 03 lands late. File 05 is still being written, under the name that ends in .tmp.'},
    {'tick': 5, 'files': [name(d) for d in range(1, 9)], 'what': 'File 05 is finished, and files 06, 07 and 08 land at once.'},
    {'tick': 6, 'files': [name(d) for d in range(1, 9)], 'what': 'Nothing new.'},
]

# id and the title that the report uses
CHECKS = [('clean', 'no crash'), ('during', 'crash while a tick runs'), ('between', 'crash after the runs start, before the cursor is saved'), ('restart', 'started again after the last tick')]

# What a wrong run did, as the report says it: "Wrong runs: 4 started a file twice, 2 lost a file."
KINDS = [('lost', 'lost a file'), ('twice', 'started a file twice'), ('strange', 'started a run for a file that is not finished'), ('again', 'asked again for a file'),
         ('cursor', 'returned a cursor that is not text'), ('error', 'stopped with an error')]


def _s(n, one):
    return '%d %s%s' % (n, one, '' if n == 1 else 's')


def _more(n, one, many):
    """The tail of a sentence for the other files that have the same fault: nothing, a text for one file, or a text with the number for several files."""
    return '' if n == 0 else one if n == 1 else many % n


class Child:
    """One life of the sensor: a Python process that has loaded the file of the learner and answers ticks, in a folder of its own that is empty. kill() ends it at once."""

    def __init__(self, path):
        self.timed_out = False
        self.cwd = tempfile.mkdtemp(prefix='sensor-life-')
        env = dict(os.environ, PYTHONDONTWRITEBYTECODE='1')
        for key in ('TMPDIR', 'TEMP', 'TMP', 'HOME', 'USERPROFILE'):
            env[key] = self.cwd
        self.p = subprocess.Popen([sys.executable, '-I', '-X', 'utf8', str(HERE / 'runner.py'), str(path)], stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
                                  text=True, encoding='utf-8', bufsize=1, cwd=self.cwd, env=env)
        self.first = self._read()

    def _expire(self):
        self.timed_out = True
        self.p.kill()

    def _read(self):
        timer = threading.Timer(TIMEOUT, self._expire)
        timer.start()
        try:
            while True:
                line = self.p.stdout.readline()
                if not line:
                    return None
                if line.startswith('@@TICK '):
                    return json.loads(line[len('@@TICK '):])
        finally:
            timer.cancel()

    def _silent(self):
        return 'no answer in %d seconds' % TIMEOUT if self.timed_out else 'no answer, because the process ended'

    def load_error(self):
        """None when the file loaded, else a sentence."""
        if self.first is None:
            return self._silent()
        return self.first.get('load_error')

    def ask(self, files, cursor):
        """The answer to one tick: {'requests', 'cursor'}, or {'error': sentence}, or {'cursor_type': name}."""
        try:
            self.p.stdin.write(json.dumps({'files': files, 'cursor': cursor}) + '\n')
            self.p.stdin.flush()
        except (BrokenPipeError, OSError):
            return {'error': self._silent()}
        reply = self._read()
        if reply is None:
            return {'error': self._silent()}
        return reply

    def kill(self):
        try:
            self.p.kill()
        except OSError:
            pass
        for f in (self.p.stdin, self.p.stdout):
            try:
                f.close()
            except OSError:
                pass
        self.p.wait()
        shutil.rmtree(self.cwd, ignore_errors=True)


def simulate(path, crash_at=None, where=None, restart=False):
    """One run of the six ticks with the daemon played by this function. crash_at is the tick (1 to 6) at which the process dies, where is 'during' or 'between', and restart adds one
    tick with a new process after the last tick. Returns what the judge needs:
      error    None, or {'tick', 'kind' ('load', 'error' or 'cursor'), 'text'}
      runs     [[file, run_key, tick]] in the order that the runs started
      again    [[tick, file]] for every request of a file that a saved tick had already asked for
      trace    [{'tick', 'asked', 'cursor'}] the requests of every evaluation and the cursor that came back
      skipped  how many requests the run key stopped
      restart  None, or {'asked': [files], 'error': None or text}
    """
    st = {'runs': [], 'keys': set(), 'cursor': '', 'saved': set(), 'again': [], 'trace': [], 'skipped': 0}
    result = {'crash_at': crash_at, 'where': where, 'error': None, 'restart': None}

    def apply(tick, requests, cursor, save):
        for f, key in requests:
            if f in st['saved']:
                st['again'].append([tick, f])
            if key and key in st['keys']:
                st['skipped'] += 1                 # this sensor has a run with this run key: the daemon skips the request
                continue
            st['runs'].append([f, key, tick])
            if key:
                st['keys'].add(key)
        if save:
            st['cursor'] = cursor
            st['saved'] |= {f for f, _ in requests}

    def evaluate(child, tick, files):
        r = child.ask(files, st['cursor'])
        if 'cursor_type' in r:
            result['error'] = {'tick': tick, 'kind': 'cursor', 'text': r['cursor_type']}
            return None
        if 'error' in r:
            result['error'] = {'tick': tick, 'kind': 'error', 'text': r['error']}
            return None
        st['trace'].append({'tick': tick, 'asked': [f for f, _ in r['requests']], 'cursor': r['cursor']})
        return r

    def new_life(tick):
        child = Child(path)
        err = child.load_error()
        if err:
            result['error'] = {'tick': tick, 'kind': 'load', 'text': err}
        return child, not err

    child, ok = new_life(0)
    try:
        for entry in SCRIPT if ok else []:
            k = entry['tick']
            r = evaluate(child, k, entry['files'])
            if r is None:
                break
            if crash_at == k:
                if where == 'between':
                    apply(k, [tuple(x) for x in r['requests']], r['cursor'], save=False)    # the runs start, and the cursor is not saved
                child.kill()                                                               # the process dies, and a new one asks the same tick with the saved cursor
                child, ok = new_life(k)
                if not ok:
                    break
                r = evaluate(child, k, entry['files'])
                if r is None:
                    break
            apply(k, [tuple(x) for x in r['requests']], r['cursor'], save=True)
        if restart and ok and not result['error']:
            child.kill()
            child, ok = new_life(7)
            if ok:
                r = evaluate(child, 7, SCRIPT[-1]['files'])
                if r is None:
                    e = result['error']
                    result['error'] = None
                    result['restart'] = {'asked': [], 'error': ('the cursor is a %s, and a cursor must be text' % e['text']) if e['kind'] == 'cursor' else e['text']}
                else:
                    result['restart'] = {'asked': [f for f, _ in r['requests']], 'error': None}
            else:
                e = result['error']
                result['error'] = None
                result['restart'] = {'asked': [], 'error': e['text']}
    finally:
        child.kill()
    result.update({'runs': st['runs'], 'again': st['again'], 'trace': st['trace'], 'skipped': st['skipped']})
    return result


def judge_run(run):
    """What one run ended with: {'kinds': [...], 'said': sentence or ''}. The kinds are lost, twice, strange, again, cursor and error, in the order of KINDS."""
    e = run['error']
    if e:
        if e['kind'] == 'cursor':
            return {'kinds': ['cursor'], 'said': 'the cursor that tick %d returned is a %s, and a cursor must be text' % (e['tick'], e['text'])}
        if e['kind'] == 'load':
            return {'kinds': ['error'], 'said': 'the file did not load (%s)' % e['text']}
        return {'kinds': ['error'], 'said': 'it stopped at tick %d: %s' % (e['tick'], e['text'][:120])}
    count = {}
    for f, _, _ in run['runs']:
        count[f] = count.get(f, 0) + 1
    lost = [f for f in LANDED if f not in count]
    twice = [f for f in sorted(count) if f in LANDED and count[f] > 1]
    strange = [f for f in sorted(count) if f not in LANDED]
    again = []
    for tick, f in run['again']:
        if f not in [a[1] for a in again]:
            again.append((tick, f))
    kinds, said = [], []
    if lost:
        kinds.append('lost')
        said.append('file %s never got a run%s' % (lost[0], _more(len(lost) - 1, ', and neither did one other file', ', and neither did %d other files')))
    if twice:
        kinds.append('twice')
        said.append('file %s got %d runs%s' % (twice[0], count[twice[0]], _more(len(twice) - 1, ', and so did one other file', ', and so did %d other files')))
    if strange:
        kinds.append('strange')
        why = 'the file was still being written' if strange[0].endswith('.tmp') else 'no such file landed'
        said.append('file %s got a run, but %s%s' % (strange[0], why, _more(len(strange) - 1, ', and one other name got a run in the same way', ', and %d other names got a run in the same way')))
    if again:
        kinds.append('again')
        said.append('tick %d asked again for %s, which a saved tick had asked for already%s' % (again[0][0], again[0][1], _more(len(again) - 1, ', and for one other file', ', and for %d other files')))
    return {'kinds': kinds, 'said': '; '.join(said)}


def judge_restart(run):
    """None when the sensor, started again after the last tick, asked for nothing. Else (kind, phrase). The kind 'never' means that the six ticks did not finish."""
    if run['error'] or run['restart'] is None:
        return 'never', ''
    r = run['restart']
    if r['error']:
        return 'error', 'it stopped: ' + r['error'][:100]
    if r['asked']:
        return 'asks', 'it asked for %s that already %s a run' % (_s(len(r['asked']), 'file'), 'has' if len(r['asked']) == 1 else 'have')
    return None


def scenarios():
    """The runs of the checker, in order: [(check id, crash_at, where, restart)]."""
    out = [('clean', None, None, False)]
    out += [('during', e['tick'], 'during', False) for e in SCRIPT]
    out += [('between', e['tick'], 'between', False) for e in SCRIPT]
    out.append(('restart', None, None, True))
    return out


def run_all(path):
    """Every run of one sensor file: [(check id, simulate(...))]. A file that does not load fails in the first run, and the other runs would say the same, so they reuse it."""
    out = []
    for cid, k, w, r in scenarios():
        if out and out[0][1]['error'] and out[0][1]['error']['kind'] == 'load':
            out.append((cid, dict(out[0][1], crash_at=k, where=w)))
            continue
        out.append((cid, simulate(path, crash_at=k, where=w, restart=r)))
    return out


def verdicts(runs):
    """The four checks, from what the runs saw: [{'check', 'title', 'ok', 'runs', 'wrong', 'counts', 'first', 'said'}]. Nothing here runs the sensor."""
    out = []
    for cid, title in CHECKS[:3]:
        mine = [r for c, r in runs if c == cid]
        judged = [judge_run(r) for r in mine]
        wrong = [i for i, j in enumerate(judged) if j['kinds']]
        counts = {kind: sum(1 for j in judged if kind in j['kinds']) for kind, _ in KINDS}
        first = None
        if wrong:
            i = wrong[0]
            first = {'crash_at': mine[i]['crash_at'], 'where': mine[i]['where'], 'said': judged[i]['said']}
        out.append({'check': cid, 'title': title, 'ok': not wrong, 'runs': len(mine), 'wrong': len(wrong), 'counts': counts, 'first': first, 'said': ''})
    base = [r for c, r in runs if c == 'restart'][0]
    p = judge_restart(base)
    if p is None:
        said = ''
    elif p[0] == 'never':
        said = 'Not tried, because the six ticks did not finish.'
    else:
        said = 'Started again with the last listing and the saved cursor, %s.' % p[1]
    asked = len(base['restart']['asked']) if base['restart'] else None
    out.append({'check': 'restart', 'title': CHECKS[3][1], 'ok': p is None, 'runs': 1, 'wrong': 0 if p is None else 1, 'counts': {'asked': asked}, 'first': None, 'said': said})
    return out


def check_sensor(path):
    """The four checks of one sensor file."""
    return verdicts(run_all(path))


def _wrap(text):
    return textwrap.wrap(text, width=WIDTH, initial_indent='     ', subsequent_indent='     ', break_long_words=False, break_on_hyphens=False)


def header():
    return '%d ticks of the inbox, %d files land (file 03 late, file 05 as .tmp first)' % (len(SCRIPT), len(LANDED))


def report(results):
    """The lines that check_round.py prints, and True when every check is right."""
    lines = [header()]
    for c in results:
        if c['check'] == 'restart':
            lines.append('%s %s' % ('PASS' if c['ok'] else 'FAIL', c['title']))
            if not c['ok']:
                lines.extend(_wrap(c['said']))
            continue
        if c['ok']:
            lines.append('PASS %s (%s)' % (c['title'], _s(c['runs'], 'run')))
            continue
        lines.append('FAIL %s (%s, %d wrong)' % (c['title'], _s(c['runs'], 'run'), c['wrong']))
        first = c['first']
        if first['crash_at'] is None:
            lines.append('     The first wrong run has no crash at all:')
        elif first['where'] == 'during':
            lines.append('     The first wrong run is a crash while tick %d ran:' % first['crash_at'])
        else:
            lines.append('     The first wrong run is a crash after the runs of tick %d started:' % first['crash_at'])
        lines.extend(_wrap(first['said'][0].upper() + first['said'][1:] + '.'))
        present = ['%d %s' % (c['counts'][kind], label) for kind, label in KINDS if c['counts'][kind]]
        if len(present) > 1:
            lines.extend(_wrap('Wrong runs: ' + ', '.join(present) + '.'))
    good = sum(1 for c in results if c['ok'])
    lines.append('%d of %d checks right' % (good, len(results)))
    return lines, good == len(results)
