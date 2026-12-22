#!/usr/bin/env python3
"""Break the code of the four labs on purpose, one place at a time, and see whether
dagster-prefect/verify/e2e_labs.js fails. Each break runs in a mirror copy of the course, in a new
temporary folder, so the repository is never touched. Four mirrors run at once, and every mirror is
tried once with no change first, because a test that fails on good code proves nothing.

Usage:  python3 dagster-prefect/verify/sabotage_labs.py [--only N,N,...] [--check]
          --check   only test that the old text of every case occurs exactly once in widgets.js
Needs:  Node 20 or newer and Playwright with Chromium. If Playwright is not in node_modules at the
        top of the repository, put its folder in NODE_PATH.
Result: "39 of 39 broken copies were caught", and exit code 0. A copy that e2e_labs.js lets through is
        listed as MISSED and the exit code is 1.
"""
import concurrent.futures as cf
import os
import pathlib
import shutil
import subprocess
import sys
import tempfile

REPO = pathlib.Path(__file__).resolve().parent.parent.parent
WORK = pathlib.Path(tempfile.mkdtemp(prefix='sabotage_labs_'))
NODE_PATH = os.pathsep.join(p for p in (os.environ.get('NODE_PATH'), str(REPO / 'node_modules')) if p)
WIDGETS = 'dagster-prefect/js/widgets.js'

# (lab, what is broken, old text, new text); every old text must occur exactly once
CASES = [
    ('selectlab', 'the step that fails names the last missing input, not the first',
     "if (!warm && !broken[x]) broken[x] = u;", "if (!warm) broken[x] = u;"),
    ('selectlab', 'the verdict of a broken step is spelled differently',
     "verdict = 'no input'; }", "verdict = 'no inputs'; }"),
    ('selectlab', 'a run in which nothing ran is shown as good',
     "ranN === 0 ? 'bad' : ''", "ranN === 0 ? 'good' : ''"),
    ('selectlab', 'an asset read from storage on a warm instance is not marked good',
     "cls = warm ? 'good' : 'broke'; verdict = warm ?", "cls = 'broke'; verdict = warm ?"),
    ('selectlab', 'the sentence about the downstream selection says the wrong thing',
     "downstream: 'this asset and everything after it'", "downstream: 'everything after it'"),
    ('selectlab', 'the number of assets that ran is one too high',
     "[ranN + ' of ' + NAMES.length, 'assets that ran'", "[(ranN + (ranN ? 1 : 0)) + ' of ' + NAMES.length, 'assets that ran'"),
    ('selectlab', 'the explanation of a warm run has the colour of a failure',
     "out += callout('tip', 'Every asset outside the selection", "out += callout('warn', 'Every asset outside the selection"),
    ('selectlab', 'the label of the number of assets that ran is wrong',
     "'assets that ran', ranN === 0", "'assets run', ranN === 0"),
    ('selectlab', 'the pill of the note says Computes',
     "<span class=\"pill\">Computed</span>", "<span class=\"pill\">Computes</span>"),
    ('selectlab', 'the opening state is another asset',
     "{ inst: 'empty', a: 'clean_orders', op: 'only' }", "{ inst: 'empty', a: 'raw_orders', op: 'only' }"),
    ('backfilllab', 'the attempts on the bad day never turn to a warning',
     "used > ATTEMPTS ? 'warn' : ''", "used > ATTEMPTS + 1 ? 'warn' : ''"),
    ('backfilllab', 'Start again is on before any repair and off after it',
     "(press ? '' : ' disabled') + '>Start again", "(press ? ' disabled' : '') + '>Start again"),
    ('backfilllab', 'the explanation of a finished repair has the colour of a failure',
     "out += callout('tip', 'Repair run **'", "out += callout('warn', 'Repair run **'"),
    ('backfilllab', 'one attempt is written as 1 attempts',
     "plural(c.att, 'attempt', 'attempts')", "plural(c.att, 'attempts', 'attempts')"),
    ('backfilllab', 'another bad day keeps the repairs that were pressed',
     "if (act === 'bl-b') { st.b = v; st.p = 0; }", "if (act === 'bl-b') { st.b = v; }"),
    ('backfilllab', 'another outage keeps the repairs that were pressed',
     "if (act === 'bl-o') { st.o = +v; st.p = 0; }", "if (act === 'bl-o') { st.o = +v; }"),
    ('backfilllab', 'Start again sets the repairs to one',
     "if (act === 'bl-reset') st.p = 0;", "if (act === 'bl-reset') st.p = 1;"),
    ('backfilllab', 'Repair stays on after the last partition exists',
     "(done ? ' disabled' : '') + '>Repair the failed day", "'>Repair the failed day"),
    ('backfilllab', 'the opening state is 2 calls',
     "{ o: 3, b: CNT.bad_days[1], p: 0 }", "{ o: 2, b: CNT.bad_days[1], p: 0 }"),
    ('backfilllab', 'the runs in the instance show the attempts',
     "[String(last.runs), 'runs in the instance']", "[String(last.attempts), 'runs in the instance']"),
    ('retrylab', 'a failed attempt is coloured as a success',
     "!made ? 'todo' : worked ? 'ok' : 'fail'", "!made ? 'todo' : 'ok'"),
    ('retrylab', 'the final state of the task is never bad',
     "[x.task, 'final state of the task', ok ? 'good' : 'bad']", "[x.task, 'final state of the task', 'good']"),
    ('retrylab', 'the explanation of a first call that worked has the colour of a failure',
     "callout('tip', 'The first call worked", "callout('warn', 'The first call worked"),
    ('retrylab', 'one retry is written as 1 retries',
     "(st.r === 1 ? 'retry' : 'retries')", "(st.r === 1 ? 'retries' : 'retry')"),
    ('retrylab', 'the arrow shows before the first state too',
     "(k ? '<span class=\"arrow\">&gt;</span>' : '')", "'<span class=\"arrow\">&gt;</span>'"),
    ('retrylab', 'the label of the runs is not plural when it should be',
     "x.runs === 1 ? 'run of the task' : 'runs of the task'", "'run of the task'"),
    ('retrylab', 'the chip says retry= and not retries=',
     "return 'retries=' + k;", "return 'retry=' + k;"),
    ('retrylab', 'the opening state is 1 failed call',
     "{ f: 2, r: 1 }", "{ f: 1, r: 1 }"),
    ('retrylab', 'the state of the flow is coloured by the task',
     "[x.flow, 'state of the flow', ok ? 'good' : 'bad']", "[x.flow, 'state of the flow', 'good']"),
    ('swallowlab', 'Right and Not quite are swapped',
     "(good ? 'Right. ' : 'Not quite. ')", "(good ? 'Not quite. ' : 'Right. ')"),
    ('swallowlab', 'every answer is marked good',
     "'<div class=\"sw-res ' + (good ? 'good' : 'bad') + '\">'", "'<div class=\"sw-res good\">'"),
    ('swallowlab', 'the guessed right number is good with no answer',
     "done && right === done ? 'good' : ''", "right === done ? 'good' : ''"),
    ('swallowlab', 'Start again is on with no answer',
     "(done ? '' : ' disabled')", "''"),
    ('swallowlab', 'the warning shows one answer too early',
     "if (done === ROWS.length) {", "if (done >= ROWS.length - 1) {"),
    ('swallowlab', 'the reason of return-the-state is another sentence',
     "and a state that a flow returns becomes the state of the flow.", "and nothing else changes."),
    ('swallowlab', 'the count of completed flows counts the failed ones',
     "return r['flow state'] === 'Completed'; }).length;", "return r['flow state'] === 'Failed'; }).length;"),
    ('swallowlab', 'a card shows the code of the next flow',
     "pre(SNIP[r.flow])", "pre(SNIP[ROWS[(k + 1) % ROWS.length].flow])"),
    ('swallowlab', 'a card shows the number of the previous flow',
     "<h4>' + (k + 1) + '. '", "<h4>' + k + '. '"),
    ('swallowlab', 'the reason of submit-and-wait says that wait raises',
     "`wait()` waits for the final state and does not raise.", "`wait()` waits for the final state and raises."),
]


def sh(cmd, **kw):
    return subprocess.run(cmd, capture_output=True, text=True, **kw)


def make_mirror(k):
    root = str(WORK / ('m%d' % k))
    os.makedirs(root, exist_ok=True)
    for d in ('shared', 'dagster-prefect'):
        shutil.copytree(str(REPO / d), '%s/%s' % (root, d), dirs_exist_ok=True,
                        ignore=shutil.ignore_patterns('project', '__pycache__', 'round'))
    return root


def run_case(root, lab, old, new):
    src = open(str(REPO / WIDGETS), encoding='utf-8').read()
    n = src.count(old)
    if n != 1:
        return ('BAD CASE', 'the text occurs %d times' % n)
    open(root + '/' + WIDGETS, 'w', encoding='utf-8').write(src.replace(old, new))
    shutil.copyfile(str(REPO / 'dagster-prefect/verify/e2e_labs.js'), root + '/dagster-prefect/verify/e2e_labs.js')
    r = sh(['node', root + '/dagster-prefect/verify/e2e_labs.js', lab], env=dict(os.environ, NODE_PATH=NODE_PATH), timeout=900)
    out = (r.stdout + r.stderr).strip().split('\n')
    fails = [x for x in out if x.startswith('FAIL')]
    last = out[-1] if out else ''
    open(root + '/' + WIDGETS, 'w', encoding='utf-8').write(src)       # put the file back
    if r.returncode != 0 and (fails or 'FAILED' in last or 'Error' in last):
        return ('caught', (fails[0] if fails else last)[:150])
    return ('MISSED', last[:150])


def worker(args):
    k, items = args
    root = make_mirror(k)
    res = []
    # the mirror itself must pass first: one run of the lab with no change
    lab0 = items[0][1][0]
    shutil.copyfile(str(REPO / WIDGETS), root + '/' + WIDGETS)
    shutil.copyfile(str(REPO / 'dagster-prefect/verify/e2e_labs.js'), root + '/dagster-prefect/verify/e2e_labs.js')
    base = sh(['node', root + '/dagster-prefect/verify/e2e_labs.js', lab0], env=dict(os.environ, NODE_PATH=NODE_PATH), timeout=900)
    baseline = (base.returncode == 0, (base.stdout + base.stderr).strip().split('\n')[-1][:100])
    for idx, (lab, what, old, new) in items:
        res.append((idx, lab, what) + run_case(root, lab, old, new))
    return k, baseline, res


def main():
    if '--check' in sys.argv:
        src = open(str(REPO / WIDGETS), encoding='utf-8').read()
        bad = [(i, c[1], src.count(c[2])) for i, c in enumerate(CASES) if src.count(c[2]) != 1]
        print('cases:', len(CASES), 'not unique:', bad)
        sys.exit(1 if bad else 0)
    only = None
    if '--only' in sys.argv:
        only = {int(x) for x in sys.argv[sys.argv.index('--only') + 1].split(',')}
    cases = [(i, c) for i, c in enumerate(CASES) if only is None or i in only]
    workers = 4
    groups = [(k, [c for j, c in enumerate(cases) if j % workers == k]) for k in range(workers)]
    groups = [(k, g) for k, g in groups if g]
    allres = []
    with cf.ThreadPoolExecutor(max_workers=workers) as ex:
        for k, baseline, res in ex.map(worker, groups):
            print('mirror %d unchanged: %s (%s)' % (k, 'passes' if baseline[0] else 'FAILS', baseline[1]))
            allres += res
    allres.sort()
    for idx, lab, what, verdict, detail in allres:
        print('%-8s %2d %-12s %s\n           %s' % (verdict, idx, lab, what, detail))
    caught = sum(1 for r in allres if r[3] == 'caught')
    print('sabotage_labs: %d of %d broken copies were caught' % (caught, len(allres)))
    sys.exit(0 if caught == len(allres) else 1)


try:
    main()
finally:
    shutil.rmtree(WORK, ignore_errors=True)
