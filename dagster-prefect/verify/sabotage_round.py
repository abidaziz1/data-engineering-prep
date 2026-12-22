#!/usr/bin/env python3
"""Break the coding round of the Dagster and Prefect course on purpose, one place at a time, and see whether
dagster-prefect/verify/verify_round.py fails. Each break runs in a mirror copy of the files that verify_round.py reads, in a new
temporary folder, so the repository is never touched. Every copy also gets its own temp and home folders (TMPDIR and HOME point
inside the mirror), because one of the breaks lets a sensor write into the temp and home folders, and the files must not land in the
real ones: verify_round.py looks for them there, and a leftover file would make the next ordinary run fail. Three mirrors run at once,
and one mirror is tried once with no change first, because a verifier that fails on good files proves nothing.

Usage:  python dagster-prefect/verify/sabotage_round.py [--only N,N,...]
Needs:  the Python that runs verify_round.py (Dagster installed: pip install -r dagster-prefect/verify/requirements.txt)
Result: "9 of 9 broken copies were caught", and exit code 0. A copy that verify_round.py lets through is listed as MISSED and
        the exit code is 1. A copy counts as caught when verify_round.py exits with an error and prints at least one PROBLEM line.
About 4 minutes.
"""
import concurrent.futures as cf
import os
import pathlib
import shutil
import subprocess
import sys
import tempfile

REPO = pathlib.Path(__file__).resolve().parent.parent.parent
WORK = pathlib.Path(tempfile.mkdtemp(prefix='sabotage_round_'))
PY = sys.executable


def sub(path, old, new):
    """Replace the first occurrence of old. (The recording holds '"wrong": 4' twice, for two sensors, and the first is enough.)"""
    text = path.read_text(encoding='utf-8')
    assert text.count(old) >= 1, '%s: the old text does not occur: %s' % (path.name, old[:60])
    path.write_text(text.replace(old, new, 1), encoding='utf-8')


# (what is broken, file, old text, new text); the first occurrence of the old text is replaced
V = 'dagster-prefect/verify/'
CASES = [
    ('the skip on the run key is switched off in the checker', V + 'round/roundlib.py',
     "            if key and key in st['keys']:", "            if False:"),
    ('the judge of the checker ignores lost files', V + 'round/roundlib.py',
     "    lost = [f for f in LANDED if f not in count]", "    lost = []"),
    ('the sensor with no run key is given a run key', V + 'round/wrong/no_key.py',
     '(f, None)', '(f, f)'),
    ('the recording says 3 wrong runs where the checker found 4', 'dagster-prefect/js/round.js',
     '"wrong": 4', '"wrong": 3'),
    ('a comment in the solution is longer than 88 columns', V + 'round/sensor_solution.py',
     '    # The file name is the run key', '    # ' + 'x' * 100 + '\n    # The file name is the run key'),
    ('check_round.py always exits with 0', V + 'check_round.py',
     'sys.exit(0 if ok else 1)', 'sys.exit(0)'),
    ('the runner accepts a cursor that is not text', V + 'round/runner.py',
     'if not isinstance(cursor, str):', 'if False:'),
    ('the checker leaves the real temp and home folders to the sensor', V + 'round/roundlib.py',
     "for key in ('TMPDIR', 'TEMP', 'TMP', 'HOME', 'USERPROFILE'):", 'for key in ():'),
    ('file 03 lands on time in the listing of tick 3', V + 'round/roundlib.py',
     "{'tick': 3, 'files': [name(1), name(2), name(4)]", "{'tick': 3, 'files': [name(1), name(2), name(3), name(4)]"),
]


def mirror(k):
    root = WORK / ('m%d' % k)
    (root / 'dagster-prefect' / 'js').mkdir(parents=True, exist_ok=True)
    shutil.copytree(REPO / 'dagster-prefect' / 'verify', root / 'dagster-prefect' / 'verify', dirs_exist_ok=True,
                    ignore=shutil.ignore_patterns('project', '__pycache__', 'sabotage_*.py'))
    shutil.copy(REPO / 'dagster-prefect' / 'js' / 'round.js', root / 'dagster-prefect' / 'js' / 'round.js')
    return root


def verify(root):
    tmp, home = root / 'leak' / 'tmp', root / 'leak' / 'home'
    tmp.mkdir(parents=True, exist_ok=True)
    home.mkdir(parents=True, exist_ok=True)
    env = dict(os.environ, TMPDIR=str(tmp), TEMP=str(tmp), TMP=str(tmp), HOME=str(home), USERPROFILE=str(home))
    r = subprocess.run([PY, str(root / 'dagster-prefect/verify/verify_round.py')], capture_output=True, text=True, timeout=900, env=env)
    lines = (r.stdout + r.stderr).splitlines()
    problems = [x for x in lines if x.startswith('PROBLEM')]
    return r.returncode, problems, (lines[-1] if lines else '')


def run_group(args):
    k, items = args
    out = []
    for idx, (what, rel, old, new) in items:
        root = mirror(k)                          # a new mirror for each case: nothing is left from the last one
        sub(root / rel, old, new)
        code, problems, last = verify(root)
        if code != 0 and problems:
            out.append((idx, what, 'caught', '%d problem lines, the first: %s' % (len(problems), problems[0][:150])))
        else:
            out.append((idx, what, 'MISSED', 'exit %d: %s' % (code, last[:150])))
    return out


def main():
    only = None
    if '--only' in sys.argv:
        only = {int(x) for x in sys.argv[sys.argv.index('--only') + 1].split(',')}
    cases = [(i, c) for i, c in enumerate(CASES) if only is None or i in only]
    code, problems, last = verify(mirror(99))
    print('unchanged copy: %s (%s)' % ('passes' if code == 0 else 'FAILS', last[:120]))
    if code != 0:
        print('The unchanged copy fails, so no result below means anything.')
        sys.exit(2)
    workers = 3
    groups = [(k, [c for j, c in enumerate(cases) if j % workers == k]) for k in range(workers)]
    groups = [(k, g) for k, g in groups if g]
    results = []
    with cf.ThreadPoolExecutor(max_workers=workers) as ex:
        for out in ex.map(run_group, groups):
            results += out
    results.sort()
    for idx, what, verdict, detail in results:
        print('%-7s %d  %s\n          %s' % (verdict, idx, what, detail))
    caught = sum(1 for r in results if r[2] == 'caught')
    print('sabotage_round: %d of %d broken copies were caught' % (caught, len(results)))
    sys.exit(0 if caught == len(results) else 1)


try:
    main()
finally:
    shutil.rmtree(WORK, ignore_errors=True)
