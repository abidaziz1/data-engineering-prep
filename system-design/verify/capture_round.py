#!/usr/bin/env python3
"""Record the coding round of mission 4: one consumer that is right and seven that are not, each crashed before every call that it makes, on two logs.

The round asks the learner to write consume(log, db, broker). round/roundlib.py holds the two logs (the two logs of semantics.py) and judges what the table holds after a crash and a restart.
round/runner.py runs a consumer in a new process, once without a crash and once for every call that it makes, with the process killed just before that call. This script runs the checker for
the right consumer and for every wrong one in round/wrong, runs check_round.py on each of them as a learner would, and writes what happened into js/round.js, which the lessons read.

Not recorded: Kafka, a warehouse, a network, a time. The database is SQLite in memory, and the broker is one number. The recording of the course (js/real.js) ran the programs of the course.
This one says what a consumer does at every call that it makes, on these two logs, and nothing about how a broker or a warehouse behaves.

Usage:  python system-design/verify/capture_round.py [--out system-design/js/round.js]
Needs:  Python 3 and nothing to install: SQLite is part of Python.
"""
import argparse
import datetime
import difflib
import json
import pathlib
import sqlite3
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE / 'round'))
sys.dont_write_bytecode = True
import roundlib as R  # noqa: E402

ROUND = HERE / 'round'
CLI = HERE / 'check_round.py'
CLI_COMMAND = 'python system-design/verify/check_round.py my_consumer.py'
WRONG = ['commit_first', 'write_first', 'or_replace', 'key_plain_insert', 'one_transaction', 'off_by_one', 'no_commit']


def changed_lines(solution, other):
    """The lines that a wrong consumer removed from the solution and the lines that it added, without the lines that are the same."""
    removed, added = [], []
    for line in difflib.unified_diff(solution.splitlines(), other.splitlines(), n=0, lineterm=''):
        if line.startswith(('---', '+++', '@@')):
            continue
        (removed if line.startswith('-') else added).append(line[1:])
    return {'removed': removed, 'added': added}


def run_cli(text, tmp):
    """check_round.py on a consumer that is saved as my_consumer.py, the way that a learner runs it. Returns the text that the lessons replay."""
    folder = pathlib.Path(tmp)
    (folder / 'my_consumer.py').write_text(text)
    r = subprocess.run([sys.executable, str(CLI), 'my_consumer.py'], cwd=folder, capture_output=True, text=True, timeout=300)
    assert r.stdout.strip(), 'check_round.py printed nothing: ' + r.stderr[-300:]
    return CLI_COMMAND + '\n' + r.stdout.rstrip('\n') + '\nexit code %d' % r.returncode


def call_list(path):
    """The calls that the consumer makes in a run without a crash, in order: the name of call k is the call that the run with a crash before call k names."""
    raw = R.run_consumer(path)
    return {lg['id']: [run['crash_call'] for run in lg['runs'][1:]] for lg in raw['logs']}


def record():
    files = {'solution': (ROUND / 'gate_solution.py').read_text(), 'starter': (ROUND / 'gate_starter.py').read_text()}
    for w in WRONG:
        files['wrong/' + w] = (ROUND / 'wrong' / ('%s.py' % w)).read_text()
    on_disk = sorted(p.stem for p in (ROUND / 'wrong').glob('*.py'))
    assert on_disk == sorted(WRONG), 'round/wrong holds %s, and capture_round.py lists %s' % (on_disk, sorted(WRONG))

    consumers = {'solution': ROUND / 'gate_solution.py'}
    consumers.update({w: ROUND / 'wrong' / ('%s.py' % w) for w in WRONG})
    with tempfile.TemporaryDirectory(prefix='round-cli-') as cli_tmp:
        checks = {k: R.check_consumer(p) for k, p in consumers.items()}
        cli = {k: run_cli(files['solution' if k == 'solution' else 'wrong/' + k], cli_tmp) for k in consumers}

    meta = {'python': '%d.%d.%d' % sys.version_info[:3], 'sqlite': sqlite3.sqlite_version, 'recorded_on': datetime.date.today().isoformat(), 'crash_points': 'before every db.execute and every broker.commit',
            'note': 'Recorded by system-design/verify/capture_round.py. The database is SQLite in memory and the broker is one number. Nothing ran Kafka or a warehouse.'}
    return {'meta': meta, 'files': files, 'diff': {w: changed_lines(files['solution'], files['wrong/' + w]) for w in WRONG},
            'logs': [{'id': l['id'], 'title': l['title'], 'rows': [list(r) for r in l['rows']], 'what': l['what']} for l in R.LOGS],
            'calls': call_list(consumers['solution']), 'checks': checks, 'cli': cli, 'order': ['solution'] + WRONG}


def write(rec, out):
    text = 'window.LAB = window.LAB || {};\nLAB.round = ' + json.dumps(rec, indent=1, ensure_ascii=False) + ';\n'
    pathlib.Path(out).write_text(text)


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default=str(HERE.parent / 'js' / 'round.js'))
    a = ap.parse_args()
    rec = record()
    write(rec, a.out)
    n_all = sum(len(v) for v in rec['checks'].values())
    n_ok = sum(1 for v in rec['checks'].values() for c in v if c['ok'])
    print('wrote %s: %d files, %d logs, %d checks (%d right, %d wrong), SQLite %s' % (a.out, len(rec['files']), len(rec['logs']), n_all, n_ok, n_all - n_ok, rec['meta']['sqlite']))
