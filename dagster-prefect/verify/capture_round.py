#!/usr/bin/env python3
"""Record the coding round of mission 6: one sensor that is right and eight that are not, each crashed at every tick, in two places.

The round asks the learner to write tick(files, cursor). round/roundlib.py holds the six listings of the inbox and plays the Dagster daemon by the rules in dagster/_daemon/sensor.py of Dagster
1.13.34: it keeps the runs and the saved cursor, skips a request whose run key already has a run, and saves the cursor when a tick ends. round/runner.py runs a sensor in a new process, and the checker kills it to make a crash. This script runs
the checker for the right sensor and for every wrong one in round/wrong, runs check_round.py on each of them as a learner would, and writes what happened into js/round.js, which the
lessons read.

Not recorded: the Dagster daemon, a web server, a real inbox. The recording of the course (js/real.js) ran the programs of the course. This one says what a sensor asks for at every
tick of the six, and what the run keys and the cursor do after a crash, and nothing about how a daemon schedules its ticks.

Usage:  python dagster-prefect/verify/capture_round.py [--out dagster-prefect/js/round.js]
Needs:  Python 3 and nothing to install.
"""
import argparse
import datetime
import difflib
import json
import pathlib
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE / 'round'))
sys.dont_write_bytecode = True
import roundlib as R  # noqa: E402

ROUND = HERE / 'round'
CLI = HERE / 'check_round.py'
CLI_COMMAND = 'python dagster-prefect/verify/check_round.py my_sensor.py'
# The order that the lessons show the wrong sensors in.
WRONG = ['no_key', 'fresh_key', 'in_memory', 'ask_all', 'high_water', 'drops_backlog', 'takes_tmp', 'cursor_is_a_set']
# The runs that the lessons replay tick by tick: sensor, check id, tick of the crash. A fresh key holds a time, so its runs are not kept.
TRACES = [('solution', 'clean', None), ('solution', 'between', 1), ('no_key', 'between', 1), ('in_memory', 'during', 2), ('high_water', 'clean', None), ('drops_backlog', 'clean', None),
          ('takes_tmp', 'clean', None), ('ask_all', 'clean', None)]


def changed_lines(solution, other):
    """The lines that a wrong sensor removed from the solution and the lines that it added, without the lines that are the same."""
    removed, added = [], []
    for line in difflib.unified_diff(solution.splitlines(), other.splitlines(), n=0, lineterm=''):
        if line.startswith(('---', '+++', '@@')):
            continue
        (removed if line.startswith('-') else added).append(line[1:])
    return {'removed': removed, 'added': added}


def run_cli(text, tmp):
    """check_round.py on a sensor that is saved as my_sensor.py, the way that a learner runs it. Returns the text that the lessons replay."""
    folder = pathlib.Path(tmp)
    (folder / 'my_sensor.py').write_text(text)
    r = subprocess.run([sys.executable, str(CLI), 'my_sensor.py'], cwd=folder, capture_output=True, text=True, timeout=300)
    assert r.stdout.strip(), 'check_round.py printed nothing: ' + r.stderr[-300:]
    return CLI_COMMAND + '\n' + r.stdout.rstrip('\n') + '\nexit code %d' % r.returncode


def trace_of(path, where, crash_at):
    """One run of the six ticks, kept for the lessons: what each evaluation asked for and returned, the runs that started, and how many requests the run key stopped."""
    run = R.simulate(path, crash_at=crash_at, where=None if crash_at is None else where)
    assert run['error'] is None, run['error']
    return {'crash_at': crash_at, 'where': None if crash_at is None else where, 'trace': run['trace'], 'runs': run['runs'], 'again': run['again'], 'skipped': run['skipped']}


def record():
    files = {'solution': (ROUND / 'sensor_solution.py').read_text(), 'starter': (ROUND / 'sensor_starter.py').read_text()}
    for w in WRONG:
        files['wrong/' + w] = (ROUND / 'wrong' / ('%s.py' % w)).read_text()
    on_disk = sorted(p.stem for p in (ROUND / 'wrong').glob('*.py'))
    assert on_disk == sorted(WRONG), 'round/wrong holds %s, and capture_round.py lists %s' % (on_disk, sorted(WRONG))

    sensors = {'solution': ROUND / 'sensor_solution.py'}
    sensors.update({w: ROUND / 'wrong' / ('%s.py' % w) for w in WRONG})
    with tempfile.TemporaryDirectory(prefix='round-cli-') as cli_tmp:
        checks = {k: R.check_sensor(p) for k, p in sensors.items()}
        cli = {k: run_cli(files['solution' if k == 'solution' else 'wrong/' + k], cli_tmp) for k in sensors}
    traces = {'%s/%s%s' % (k, w, '' if c is None else c): trace_of(sensors[k], w, c) for k, w, c in TRACES}

    meta = {'python': '%d.%d.%d' % sys.version_info[:3], 'recorded_on': datetime.date.today().isoformat(), 'ticks': len(R.SCRIPT), 'landed': len(R.LANDED),
            'note': 'Recorded by dagster-prefect/verify/capture_round.py. The daemon is played by round/roundlib.py with the rules of dagster/_daemon/sensor.py in Dagster 1.13.34. Nothing ran Dagster.'}
    return {'meta': meta, 'files': files, 'diff': {w: changed_lines(files['solution'], files['wrong/' + w]) for w in WRONG},
            'script': [{'tick': e['tick'], 'files': e['files'], 'what': e['what']} for e in R.SCRIPT], 'landed': R.LANDED, 'traces': traces,
            'checks': checks, 'cli': cli, 'order': ['solution'] + WRONG}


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
    print('wrote %s: %d files, %d ticks, %d checks (%d right, %d wrong), %d traces' % (a.out, len(rec['files']), len(rec['script']), n_all, n_ok, n_all - n_ok, len(rec['traces'])))
