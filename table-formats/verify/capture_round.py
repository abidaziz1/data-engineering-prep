#!/usr/bin/env python3
"""Record the coding round of mission 8: one replay of a Delta log that is right and seven that are not, run on nine real logs with the folder listed in two orders.

The round asks the learner to write read_log(log_dir, version=None). round/roundlib.py holds the nine logs that delta-rs wrote (round/cases, made by round/make_cases.py) and what delta-rs
says about each version that is asked. It runs a replay on each case in a new process, once with the folder listed in ascending order and once in descending order, and compares what the
replay returned with what delta-rs says. This script runs it for the right replay and for every wrong one in round/wrong, runs check_round.py on each of them as a learner would, and writes
what happened into js/round.js, which the lessons read.

Not recorded: Spark, Iceberg, a catalog, a data file, a time. The logs are real, and the folders that the replays read hold the log only. The recording of the course (js/real.js) ran the programs
of the course. This one says what a replay of a log does on these nine tables, and nothing about how an engine reads Parquet.

Usage:  python table-formats/verify/capture_round.py [--out table-formats/js/round.js]
Needs:  Python 3 and nothing to install: the logs are in the repository, so this does not need delta-rs.
"""
import argparse
import datetime
import difflib
import json
import pathlib
import re
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE / 'round'))
sys.dont_write_bytecode = True
import roundlib as R  # noqa: E402

ROUND = HERE / 'round'
CLI = HERE / 'check_round.py'
CLI_COMMAND = 'python table-formats/verify/check_round.py my_replay.py'
WRONG = ['adds_only', 'set_difference', 'skips_nodata', 'first_schema', 'no_sort', 'reads_every_file', 'stats_as_object']
ID = re.compile(r'[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}')


def changed_lines(solution, other):
    """The lines that a wrong replay removed from the solution and the lines that it added, without the lines that are the same."""
    removed, added = [], []
    for line in difflib.unified_diff(solution.splitlines(), other.splitlines(), n=0, lineterm=''):
        if line.startswith(('---', '+++', '@@')):
            continue
        (removed if line.startswith('-') else added).append(line[1:])
    return {'removed': removed, 'added': added}


def run_cli(text, tmp):
    """check_round.py on a replay that is saved as my_replay.py, the way that a learner runs it. Returns the text that the lessons replay."""
    folder = pathlib.Path(tmp)
    (folder / 'my_replay.py').write_text(text)
    r = subprocess.run([sys.executable, str(CLI), 'my_replay.py'], cwd=folder, capture_output=True, text=True, timeout=300)
    assert r.stdout.strip(), 'check_round.py printed nothing: ' + r.stderr[-300:]
    return CLI_COMMAND + '\n' + r.stdout.rstrip('\n') + '\nexit code %d' % r.returncode


def scenario(case, exp):
    """One case as the lessons need it: what the log holds, and what delta-rs says about each ask, in numbers."""
    folder = sorted(p.name for p in (R.CASES_DIR / case['id'] / '_delta_log').iterdir())
    return {'id': case['id'], 'title': case['title'], 'what': case['what'], 'asks': case['asks'], 'operations': exp['operations'],
            'folder': {'commits': len([n for n in folder if re.fullmatch(r'\d{20}\.json', n)]), 'checkpoint': any(n.endswith('.checkpoint.parquet') for n in folder), 'last_checkpoint': '_last_checkpoint' in folder},
            'expected': [{'ask': a['ask'], 'version': a['version'], 'files': len(a['files']), 'rows': a['rows'], 'columns': len(a['columns']), 'last_column': a['columns'][-1]} for a in exp['asks']]}


def sample(case_id, version):
    """The lines of one commit file as a table for the lesson: the number of the line, the action, and what the line holds. The random id of a file name becomes a short label (u1, u2),
    and the partition folder is left out of the path, so that the table fits on a laptop screen."""
    labels = {}

    def label(path):
        return ID.sub(lambda m: labels.setdefault(m.group(0), 'u%d' % (len(labels) + 1)), path.split('/')[-1])

    rows = []
    for n, line in enumerate((R.CASES_DIR / case_id / '_delta_log' / ('%020d.json' % version)).read_text().splitlines(), 1):
        action = json.loads(line)
        kind = next(iter(action))
        body = action[kind]
        flag = lambda: str(body['dataChange']).lower()      # noqa: E731
        if kind == 'commitInfo':
            what = 'The `operation` is %s' % body['operation']
        elif kind == 'add':
            what = 'The `path` is `%s`, `dataChange` is %s, and `stats` is a text that holds `numRecords` %d' % (label(body['path']), flag(), json.loads(body['stats'])['numRecords'])
        elif kind == 'remove':
            what = 'The `path` is `%s`, and `dataChange` is %s' % (label(body['path']), flag())
        else:
            what = 'The `%s` action' % kind
        rows.append([str(n), kind, what])
    return {'case': case_id, 'version': version, 'cols': ['Line', 'Action', 'What it holds'], 'rows': rows}


def record():
    files = {'solution': (ROUND / 'gate_solution.py').read_text(), 'starter': (ROUND / 'gate_starter.py').read_text()}
    for w in WRONG:
        files['wrong/' + w] = (ROUND / 'wrong' / ('%s.py' % w)).read_text()
    on_disk = sorted(p.stem for p in (ROUND / 'wrong').glob('*.py'))
    assert on_disk == sorted(WRONG), 'round/wrong holds %s, and capture_round.py lists %s' % (on_disk, sorted(WRONG))

    replays = {'solution': ROUND / 'gate_solution.py'}
    replays.update({w: ROUND / 'wrong' / ('%s.py' % w) for w in WRONG})
    exp = R.expected()
    with tempfile.TemporaryDirectory(prefix='round-cli-') as cli_tmp:
        checks = {k: R.check_replay(g) for k, g in replays.items()}
        cli = {k: run_cli(files['solution' if k == 'solution' else 'wrong/' + k], cli_tmp) for k in replays}

    meta = {'deltalake': exp['meta']['deltalake'], 'logs_made_on': exp['meta']['made_on'], 'python': '%d.%d.%d' % sys.version_info[:3], 'recorded_on': datetime.date.today().isoformat(),
            'listings': [l[0] for l in R.LISTINGS], 'keys': R.KEYS,
            'note': 'Recorded by table-formats/verify/capture_round.py. The nine logs are real logs that delta-rs wrote. Nothing ran Spark, Iceberg or a catalog, and the folders hold no data file.'}
    return {'meta': meta, 'files': files, 'diff': {w: changed_lines(files['solution'], files['wrong/' + w]) for w in WRONG},
            'scenarios': [scenario(c, exp['cases'][c['id']]) for c in R.CASES], 'sample': sample('delete', 3), 'checks': checks, 'cli': cli, 'order': ['solution'] + WRONG}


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
    print('wrote %s: %d files, %d cases, %d runs (%d right, %d wrong), delta-rs %s' % (a.out, len(rec['files']), len(rec['scenarios']), n_all, n_ok, n_all - n_ok, rec['meta']['deltalake']))
