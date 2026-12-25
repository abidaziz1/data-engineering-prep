"""Records the Python coding rounds, so that the page can run and check the Python that a learner types.

<course>/verify/practice/<round>.py holds the tests of one round and a few answers to choose from. This script runs them on a computer and writes <course>/js/practice-py.js.

    python3 dev/capture_python.py python                 write python/js/practice-py.js
    python3 dev/capture_python.py python m3-ch1 --show   run one round, print what came back, write nothing
    python3 dev/capture_python.py --all --check          run every course again and compare with the files

What it proves before it writes anything:
  1. The solution on the screen passes every test as it stands there. Nothing is added to it, so you can copy it into the box and run it.
  2. Every answer called wrong fails at least one test, and it fails with a value or an error that the page can show.
  3. Every test catches somebody. A mutant is the solution with one small mistake. Each test must fail for a wrong answer or for a mutant, or it only costs time.
  4. The starter runs up to the tests, so nobody starts with an error that is not theirs.

The parts of a round file start with a line such as "# ---- tests":
  says            a sentence above the box (optional)
  script          the answer is a whole script, not a function (optional)
  data            Python that reads files of the course (the folder is COURSE) and sets DATA. The tests get DATA, so no file is copied by hand (optional)
  headings        three lines: the two headings over the tests, and what to say when the first group passes and the second does not (optional)
  tests           the tests, see shared/js/py-check.py
  right: <name>   a right answer. Without code it is the solution of the screen
  wrong: <name>   an answer with a common mistake
  mutant: <name>  text of the solution, then a line "# =>", then the text that takes its place. Only this script uses it
"""
import argparse
import importlib.util
import json
import pathlib
import platform
import re
import subprocess
import sys

sys.dont_write_bytecode = True
ROOT = pathlib.Path(__file__).resolve().parent.parent
DATE = '2026-12-25'
spec = importlib.util.spec_from_file_location('py_check', ROOT / 'shared' / 'js' / 'py-check.py')
py_check = importlib.util.module_from_spec(spec)
spec.loader.exec_module(py_check)


def parts(path):
    """{'says': text, 'script': bool, 'tests': text, 'right': [(name, code)], 'wrong': [...], 'mutant': [...]}"""
    out = {'says': '', 'script': False, 'tests': '', 'data': '', 'headings': '', 'right': [], 'wrong': [], 'mutant': []}
    for block in re.split(r'^# ---- ', path.read_text(encoding='utf-8'), flags=re.M)[1:]:
        head, _, body = block.partition('\n')
        kind, _, name = head.partition(':')
        kind, body = kind.strip(), body.strip('\n')
        if kind in ('right', 'wrong', 'mutant'):
            out[kind].append((name.strip(), body))
        elif kind == 'script':
            out['script'] = True
        else:
            out[kind] = body
    return out


def mutate(sol, change, name):
    old, _, new = change.partition('\n# =>')
    new = new.removeprefix('\n')
    if sol.count(old) != 1:
        raise SystemExit(f'mutant "{name}": the solution has this text {sol.count(old)} times, not once:\n{old}')
    return sol.replace(old, new)


def missed(result):
    """what the page needs of the tests that failed: {number of the test: what came back}"""
    out = {}
    for n, c in enumerate(result['cases']):
        if not c['ok']:
            out[str(n)] = {k: c[k] for k in ('got', 'error', 'printed', 'none', 'kind', 'slept', 'skipped') if k in c}
    return out


def tell(name, result):
    print(f'  {name}')
    if result['error']:
        print('     stopped before the tests:', result['error'])
    for c in result['cases']:
        if c['ok']:
            print('     ok   ', c['name'])
        else:
            print('     WRONG', c['name'], '\n           want', c['want'].replace('\n', '\n                '), '\n           got ', str(c.get('got', c.get('error', c.get('skipped')))).replace('\n', '\n                '))


def record(course, scene, path, show, problems):
    p, rid = parts(path), scene['id']
    if p['data']:
        scope = {'COURSE': ROOT / course, 'json': json, 'pathlib': pathlib, 'importlib': importlib}
        exec(p['data'], scope)
        p['tests'] = 'DATA = ' + repr(scope['DATA']) + '\n' + p['tests']
    fail = lambda text: problems.append(f'{course} {rid}: {text}')
    one = lambda code: py_check.run(code, p['tests'], p['script'])
    sol = scene['sol'].rstrip('\n')
    best = one(sol)
    if best['error'] or not all(c['ok'] for c in best['cases']):
        fail('the solution on the screen does not pass')
        tell('the solution', best)
    if show:
        tell('the solution', best)
    if len(best['cases']) < 4:
        fail('fewer than four tests')
    if not any(c['page'] for c in best['cases']) or all(c['page'] for c in best['cases']):
        fail('needs tests on the data of the page and tests on changed data')
    if sorted(best['cases'], key=lambda c: not c['page']) != best['cases']:
        fail('the tests on the data of the page must come first')
    start = one(scene['starter'])
    if start['error']:
        fail(f"the starter stops with {start['error']}")
    if start['cases'] and all(c['ok'] for c in start['cases']):
        fail('the starter passes')
    cases = [{k: c[k] for k in ('name', 'call', 'want', 'why', 'data', 'page') if c.get(k)} for c in best['cases']]
    for c in cases:
        if not c.get('why'):
            fail(f"the test \"{c['name']}\" has no reason")
    ready, caught = [], set()
    for kind in ('right', 'wrong'):
        if not p[kind]:
            fail(f'no {kind} answer')
        for name, code in p[kind]:
            code = code or sol
            r = one(code)
            if show:
                tell(f'{kind}: {name}', r)
            good = not r['error'] and all(c['ok'] for c in r['cases'])
            if good != (kind == 'right'):
                fail(f'the {kind} answer "{name}" ' + ('passes every test' if good else 'fails: ' + str(r['error'] or missed(r))[:300]))
            if r['error'] and kind == 'wrong':
                fail(f'the wrong answer "{name}" stops before the tests: {r["error"]}')
            caught |= {int(n) for n in missed(r)}
            ready.append({'name': name, 'code': code, **({'right': True} if good else {'got': missed(r)})})
            if any(not c['ok'] and c.get('skipped') for c in r['cases']):
                fail(f'"{name}" does not end, so the page has nothing to show for the later tests')
    for name, change in p['mutant']:
        r = one(mutate(sol, change, name))
        if show:
            tell(f'mutant: {name}', r)
        if not r['error'] and all(c['ok'] for c in r['cases']):
            fail(f'the mutant "{name}" passes every test')
        if r['error']:
            fail(f'the mutant "{name}" stops before the tests: {r["error"]}')
        caught |= {int(n) for n in missed(r)}
    for n, c in enumerate(cases):
        if n not in caught:
            fail(f"the test \"{c['name']}\" catches nobody")
    entry = {'start': scene['starter'].rstrip('\n') + '\n', 'tests': p['tests'], 'cases': cases, 'ready': ready}
    if p['says']:
        entry['says'] = ' '.join(p['says'].split('\n'))
    if p['script']:
        entry['script'] = True
    if p['headings']:
        entry['headings'] = p['headings'].split('\n')
        if len(entry['headings']) != 3:
            fail('headings needs three lines')
    return entry


def text_of(course, rounds):
    return ('/* Written by dev/capture_python.py. Do not edit it by hand: change the files in ' + course + '/verify/practice and run the script again.\n'
            '   The tests of the coding rounds in Python, what each one expects, and answers to choose from with what they gave. */\n'
            'LAB.practicePy = ' + json.dumps({'meta': {'python': platform.python_version(), 'date': DATE}, 'rounds': rounds}, ensure_ascii=False, separators=(',', ':')) + ';\n')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('names', nargs='*', help='a course, then the rounds of this course (all of them by default)')
    ap.add_argument('--all', action='store_true', help='every course that has verify/practice')
    ap.add_argument('--check', action='store_true', help='compare with the file and write nothing')
    ap.add_argument('--show', action='store_true', help='print every result and write nothing')
    o = ap.parse_args()
    if platform.python_version_tuple()[:2] != ('3', '14'):
        raise SystemExit('Run this with Python 3.14. The course is recorded on 3.14, and so is the Python of the page.')
    courses = sorted(p.parent.parent.name for p in ROOT.glob('*/verify/practice') if p.is_dir()) if o.all else o.names[:1]
    only, problems, total, answers = set(o.names[1:]), [], 0, 0
    for course in courses:
        dump = json.loads(subprocess.run(['node', str(ROOT / 'dev' / 'dump-rounds.js'), course], capture_output=True, text=True, check=True).stdout)
        scenes = {s['id']: s for s in dump['rounds']}
        files = {p.stem: p for p in sorted((ROOT / course / 'verify' / 'practice').glob('*.py'))}
        paper = (dump['practice'] or {}).get('paper', {})
        for rid in files:
            if rid not in scenes:
                problems.append(f'{course}: no round {rid} on the screen')
        for rid in scenes:
            if rid not in files and rid not in paper:
                problems.append(f'{course} {rid}: no tests, and the page does not say why it stays on paper')
        rounds = {rid: record(course, scenes[rid], files[rid], o.show, problems) for rid in scenes if rid in files and (not only or rid in only)}
        total += len(rounds)
        answers += sum(len(r['ready']) for r in rounds.values())
        if only or o.show or problems:
            continue
        out, text = ROOT / course / 'js' / 'practice-py.js', text_of(course, rounds)
        if o.check:
            if not out.exists() or out.read_text(encoding='utf-8') != text:
                problems.append(f'{course}/js/practice-py.js is not what this run gives')
        else:
            out.write_text(text, encoding='utf-8')
            print(f'{out.relative_to(ROOT)}: {len(text) // 1024} KB')
    for p in problems:
        print('PROBLEM', p)
    print(f'{total} rounds, {answers} answers, {len(problems)} problems, Python {platform.python_version()}')
    sys.exit(1 if problems else 0)


if __name__ == '__main__':
    main()
