"""The coding round of mission 4: a consumer that survives a crash before every call.

The learner writes consume(log, db, broker). The log is a list of orders, the database is SQLite with a table sink that has no key, and the broker remembers one offset for the consumer.
runner.py runs the consumer in a new Python process, once without a crash and once for every call that it makes, with the process killed just before that call. After each crash the
database drops the open transaction and the consumer is started again with the same arguments. The checker never reads the code of the consumer: any consumer that behaves
correctly passes. It needs only the standard library.

Three checks, and a consumer must pass all of them:
  clean log                    after a crash before any call, and after a run without a crash, the table holds every order of the log, once
  log with a producer retry    the same, on a log in which the producer sent order 1003 twice
  started again after it ends  a consumer that has finished and is started again reads no message and changes nothing in the table

The two logs are the two logs of semantics.py, the program of the lab of mission 4. Nothing here ran Kafka. The broker is a number, and the database is SQLite in memory.
"""
import json
import os
import pathlib
import subprocess
import sys
import textwrap

HERE = pathlib.Path(__file__).resolve().parent
sys.dont_write_bytecode = True

# The report wraps a message at this many columns. The terminal of the lesson shows 93 columns at 1366 pixels and 100 at 1440 pixels (measured in Chromium).
WIDTH = 88

# A consumer that does not end is stopped after this many seconds. The verifier makes it shorter for its own controls.
TIMEOUT = 60

CLEAN = [(1001, 450), (1002, 525), (1003, 300), (1004, 375), (1005, 600), (1006, 250)]
RETRY = [(1001, 450), (1002, 525), (1003, 300), (1003, 300), (1004, 375), (1005, 600), (1006, 250)]      # the producer sent order 1003 twice

# id, the title that the report uses, the messages, and what the log holds. The names of the two logs are the names of semantics.py.
LOGS = [
    {'id': 'clean', 'title': 'clean log', 'rows': CLEAN, 'what': 'Six orders, each once'},
    {'id': 'retry', 'title': 'log with a producer retry', 'rows': RETRY, 'what': 'Seven messages: the producer sent order 1003 twice'},
]
CHECKS = [('clean', 'clean log'), ('retry', 'log with a producer retry'), ('restart', 'started again after it finished')]
KINDS = [('missing', 'lost orders'), ('repeated', 'repeated orders'), ('strange', 'rows that are not in the log'), ('error', 'errors')]


def _s(n, one):
    return '%d %s%s' % (n, one, '' if n == 1 else 's')


def _also(n):
    """', and so is one other order' or ', and so are 4 other orders', for the orders after the first that have the same fault."""
    return '' if n == 0 else ', and so is one other order' if n == 1 else ', and so are %d other orders' % n


def judge_run(log_rows, run):
    """What one run ended with: {'kinds': [...], 'said': sentence or ''}. The kinds are missing, repeated, strange and error, in the order of KINDS."""
    if run['error']:
        return {'kinds': ['error'], 'said': 'it stopped with an error %s: %s' % (run['when'], run['error'][:120])}
    rows = run['rows']
    want = {tuple(r) for r in log_rows}
    ids = sorted({r[0] for r in log_rows})
    have = {}
    for r in rows:
        have[r[0]] = have.get(r[0], 0) + 1
    missing = [i for i in ids if i not in have]
    repeated = [i for i in sorted(have) if have[i] > 1]
    strange = [tuple(r) for r in rows if tuple(r) not in want]
    kinds, said = [], []
    if missing:
        kinds.append('missing')
        said.append('order %s is missing from the sink%s' % (missing[0], _also(len(missing) - 1)))
    if repeated:
        kinds.append('repeated')
        said.append('order %s is in the sink %d times%s' % (repeated[0], have[repeated[0]], _also(len(repeated) - 1)))
    if strange:
        kinds.append('strange')
        said.append('the sink holds %s, which the log does not' % (tuple(strange[0]),))
    return {'kinds': kinds, 'said': '; '.join(said)}


def judge_restart(raw_log):
    """None when the finished consumer, started again, read nothing and changed nothing. Else (kind, phrase). raw_log is one entry of the runner's output.
    The kind 'never' means that the run without a crash did not finish, so there was no finished consumer to start again."""
    run = raw_log['runs'][0]
    idle = run['idle']
    if run['error'] or idle is None:
        return 'never', ''
    if idle['error']:
        return 'error', 'it stopped with an error: ' + idle['error'][:100]
    if idle['reads']:
        return 'reads', 'it read %s' % _s(idle['reads'], 'message')
    if idle['changed']:
        return 'changed', 'it changed the table'
    return None


def restart_said(problems):
    """The sentences of the third check. problems is a list of (title of the log, kind, phrase)."""
    parts = []
    never = [t for t, k, _ in problems if k == 'never']
    if never:
        parts.append('Not tried after the %s, because the run without a crash did not finish.' % ' or after the '.join(never))
    rest = [(t, p) for t, k, p in problems if k != 'never']
    if len(rest) > 1 and len({p for _, p in rest}) == 1:
        parts.append('After both logs, %s.' % rest[0][1])
    else:
        parts.extend('After the %s, %s.' % (t, p) for t, p in rest)
    if any(k == 'reads' for _, k, _ in problems):
        parts.append('A consumer that has finished reads nothing.')
    return ' '.join(parts)


def verdicts(raw):
    """The three checks, from what the runner saw: [{'check', 'title', 'ok', 'runs', 'wrong', 'counts', 'first', 'said'}]. Nothing here runs the consumer."""
    out = []
    if raw['error']:
        for check, title in CHECKS:
            out.append({'check': check, 'title': title, 'ok': False, 'runs': 0, 'wrong': 0, 'counts': {}, 'first': None,
                    'said': raw['error'][:150] if raw.get('sentence') else 'It raised an error: ' + raw['error'][:150]})
        return out
    by_id = {lg['id']: lg for lg in raw['logs']}
    for log in LOGS:
        runs = by_id[log['id']]['runs']
        judged = [judge_run(log['rows'], r) for r in runs]
        wrong = [i for i, j in enumerate(judged) if j['kinds']]
        counts = {kind: sum(1 for j in judged if kind in j['kinds']) for kind, _ in KINDS}
        first = None
        if wrong:
            i = wrong[0]
            first = {'crash_at': runs[i]['crash_at'], 'call': runs[i]['crash_call'] or 'a call that this run never made', 'said': judged[i]['said']}
        said = ''
        if first:
            said = ('With no crash at all, ' if first['crash_at'] is None else 'A crash before call %d, %s: ' % (first['crash_at'], first['call'])) + first['said'] + '.'
        out.append({'check': log['id'], 'title': log['title'], 'ok': not wrong, 'runs': len(runs), 'wrong': len(wrong), 'counts': counts, 'first': first, 'said': said})
    problems = []
    for log in LOGS:
        p = judge_restart(by_id[log['id']])
        if p:
            problems.append((log['title'], p[0], p[1]))
    reads = {log['id']: (by_id[log['id']]['runs'][0]['idle'] or {}).get('reads') for log in LOGS}      # the messages that a finished consumer read when it was started again (None: it did not finish)
    out.append({'check': 'restart', 'title': CHECKS[2][1], 'ok': not problems, 'runs': len(LOGS), 'wrong': len(problems), 'counts': reads, 'first': None, 'said': restart_said(problems)})
    return out


def run_consumer(path):
    """The raw runs of one consumer file: {'error': None or text, 'logs': [{'id', 'runs': [...]}]}. A consumer that does not end is stopped after TIMEOUT seconds."""
    args = [sys.executable, '-I', '-X', 'utf8', str(HERE / 'runner.py'), str(path), json.dumps([{'id': l['id'], 'rows': l['rows']} for l in LOGS])]
    try:
        # -I keeps the folder of the consumer and the settings of the user out of the run, and -X utf8 makes every machine read a file as UTF-8, as the recording did.
        r = subprocess.run(args, capture_output=True, text=True, timeout=TIMEOUT, env=dict(os.environ, PYTHONDONTWRITEBYTECODE='1'))
    except subprocess.TimeoutExpired:
        return {'error': 'It did not finish in %d seconds.' % TIMEOUT, 'sentence': True, 'logs': []}
    marks = [l for l in r.stdout.splitlines() if l.startswith('@@ROUND ')]
    if not marks:
        return {'error': 'The process wrote no result. ' + ((r.stderr.strip().split('\n') or [''])[-1]), 'sentence': True, 'logs': []}
    return json.loads(marks[-1][len('@@ROUND '):])


def check_consumer(path):
    """The three checks of one consumer file."""
    return verdicts(run_consumer(path))


def report(results):
    """The lines that check_round.py prints, and True when every check is right."""
    lines = []
    for c in results:
        if c['check'] == 'restart':
            head = '%s %s' % ('PASS' if c['ok'] else 'FAIL', c['title'])
            lines.append(head)
            if not c['ok']:
                lines.extend(textwrap.wrap(c['said'], width=WIDTH, initial_indent='     ', subsequent_indent='     ', break_long_words=False, break_on_hyphens=False))
            continue
        if c['ok']:
            lines.append('PASS %s (%s)' % (c['title'], _s(c['runs'], 'run')))
            continue
        if not c['runs']:
            lines.append('FAIL %s' % c['title'])
            lines.extend(textwrap.wrap(c['said'], width=WIDTH, initial_indent='     ', subsequent_indent='     ', break_long_words=False, break_on_hyphens=False))
            continue
        lines.append('FAIL %s (%s, %d wrong)' % (c['title'], _s(c['runs'], 'run'), c['wrong']))
        first = c['first']
        if first['crash_at'] is None:
            lines.append('     The first wrong run has no crash at all:')
        else:
            head = 'The first wrong run is a crash before call %d' % first['crash_at']
            if len('     %s, %s:' % (head, first['call'])) <= WIDTH:
                lines.append('     %s, %s:' % (head, first['call']))
            else:
                lines.append('     %s,' % head)
                lines.append('     %s:' % first['call'])
        lines.extend(textwrap.wrap(first['said'][0].upper() + first['said'][1:] + '.', width=WIDTH, initial_indent='     ', subsequent_indent='     ', break_long_words=False, break_on_hyphens=False))
        present = ['%s in %s' % (label, _s(c['counts'][kind], 'run')) for kind, label in KINDS if c['counts'][kind]]
        if len(present) > 1:
            lines.extend(textwrap.wrap('Wrong runs: ' + ', '.join(present) + '.', width=WIDTH, initial_indent='     ', subsequent_indent='     ', break_long_words=False, break_on_hyphens=False))
    good = sum(1 for c in results if c['ok'])
    lines.append('%d of %d checks right' % (good, len(results)))
    return lines, good == len(results)
