#!/usr/bin/env python3
"""Record the coding round of the ELT walkthrough: one gate that is right and six that are not, run on nine warehouses and two clocks.

The round asks the learner to write the quality gate of the Brewline pipeline as run(day, warehouse). round/roundlib.py builds nine small DuckDB files (one for each case)
from the pretend shop of the project, runs a gate on each of them in a new process, once on a UTC clock and once on a Chicago clock, and compares what the gate printed and
returned with what a right gate says. This script runs it for the solution and for every wrong gate in round/wrong, runs check_round.py on each of them as a learner would,
and writes what happened into js/round.js, which the lessons read.

Not recorded: dlt, dbt, Airflow, a cloud warehouse, a time. The nine warehouses are stand-ins that hold the three tables that a gate reads, filled in by SQL from the shop.
The recording of the walkthrough ran the project itself (js/real.js). This one says what a gate does on those tables, and nothing about the pipeline.

Usage:  python project-elt/verify/capture_round.py [--out project-elt/js/round.js]
Needs:  pip install duckdb==2.0.1   (the Python that runs this script runs the gates). No account, no network.
"""
import argparse
import datetime
import difflib
import importlib.metadata as md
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
CLI_COMMAND = 'python project-elt/verify/check_round.py my_gate.py'


def wrong_ids():
    """Every wrong gate, in the order that the lessons show them."""
    return ['run_day', 'newest_day_only', 'plain_cast', 'tolerance', 'forgets_refunds', 'stops_at_first']


def changed_lines(solution, other):
    """The lines that a wrong gate removed from the solution and the lines that it added, without the lines that are the same."""
    removed, added = [], []
    for line in difflib.unified_diff(solution.splitlines(), other.splitlines(), n=0, lineterm=''):
        if line.startswith(('---', '+++', '@@')):
            continue
        (removed if line.startswith('-') else added).append(line[1:])
    return {'removed': removed, 'added': added}


def run_cli(gate_text, tmp):
    """check_round.py on a gate that is saved as my_gate.py, the way that a learner runs it. Returns the text that the lessons replay."""
    folder = pathlib.Path(tmp)
    (folder / 'my_gate.py').write_text(gate_text)
    r = subprocess.run([sys.executable, str(CLI), 'my_gate.py'], cwd=folder, capture_output=True, text=True, timeout=300)
    assert r.stdout.strip(), 'check_round.py printed nothing: ' + r.stderr[-300:]
    return CLI_COMMAND + '\n' + r.stdout.rstrip('\n') + '\nexit code %d' % r.returncode


def record():
    files = {'solution': (ROUND / 'gate_solution.py').read_text(), 'starter': (ROUND / 'gate_starter.py').read_text()}
    for w in wrong_ids():
        files['wrong/' + w] = (ROUND / 'wrong' / ('%s.py' % w)).read_text()
    on_disk = sorted(p.stem for p in (ROUND / 'wrong').glob('*.py'))
    assert on_disk == sorted(wrong_ids()), 'round/wrong holds %s, and capture_round.py lists %s' % (on_disk, wrong_ids())

    gates = {'solution': ROUND / 'gate_solution.py'}
    gates.update({w: ROUND / 'wrong' / ('%s.py' % w) for w in wrong_ids()})
    with tempfile.TemporaryDirectory(prefix='round-wh-') as tmp, tempfile.TemporaryDirectory(prefix='round-cli-') as cli_tmp:
        warehouses = R.make_warehouses(tmp)
        scenarios = [dict(case, facts=R.facts(case, warehouses[case['id']])) for case in R.CASES]
        sample = R.samples(warehouses['day3'])
        probe = {'case': 'backfill', 'holds': next(c for c in R.CASES if c['id'] == 'backfill')['holds']}
        probe.update({name: R.newest_dates(warehouses['backfill'], tz) for name, tz in R.CLOCKS})
        checks = {k: R.check_gate(g, warehouses) for k, g in gates.items()}
        cli = {k: run_cli(files['solution' if k == 'solution' else 'wrong/' + k], cli_tmp) for k in gates}

    meta = {
        'duckdb': md.version('duckdb'), 'python': '%d.%d.%d' % sys.version_info[:3], 'recorded_on': datetime.date.today().isoformat(),
        'clocks': [c[0] for c in R.CLOCKS], 'bad_order': R.BAD_ORDER,
        'note': 'Recorded by project-elt/verify/capture_round.py. The nine warehouses are stand-ins that hold the three tables that a gate reads. Nothing ran dlt, dbt or Airflow.',
    }
    return {'meta': meta, 'files': files, 'diff': {w: changed_lines(files['solution'], files['wrong/' + w]) for w in wrong_ids()}, 'scenarios': scenarios, 'samples': sample, 'probe': probe,
            'checks': checks, 'cli': cli, 'order': ['solution'] + wrong_ids(), 'names': R.NAMES}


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
    print('wrote %s: %d files, %d cases, %d runs (%d right, %d wrong), duckdb %s' % (a.out, len(rec['files']), len(rec['scenarios']), n_all, n_ok, n_all - n_ok, rec['meta']['duckdb']))
