#!/usr/bin/env python3
"""Check what the Terraform course says against the plans, the files and a second run.

    python verify_tf.py --quick
    python verify_tf.py --terraform /usr/local/bin/terraform [--mirror DIR]

--quick checks the recording against itself, the project files and the lessons. Without it the script also runs capture_tf.py again
into a temporary file and compares the two recordings, which takes about five minutes."""
import argparse
import json
import pathlib
import re
import subprocess
import sys
import tempfile

import check_round as C

HERE = pathlib.Path(__file__).resolve().parent
JS = HERE.parent / 'js'
TYPES = C.STORED
FAILS, PASSES = [], [0]


def ok(cond, what):
    if cond:
        PASSES[0] += 1
    else:
        FAILS.append(what)
        print('FAIL:', what)


def load(path, name):
    text = pathlib.Path(path).read_text()
    return json.loads(text[text.index('LAB.%s = ' % name) + len('LAB.%s = ' % name):].rstrip().rstrip(';'))


def managed(plan):
    return [c for c in plan['resource_changes'] if c['mode'] == 'managed']


def totals(plan):
    acts = [c['change']['actions'] for c in managed(plan)]
    return {k: sum(1 for a in acts if v in a) for k, v in (('add', 'create'), ('change', 'update'), ('destroy', 'delete'))}


def files(R):
    project = HERE / 'project'
    for name, text in R['files'].items():
        ok((project / name).is_file() and (project / name).read_text() == text, 'the screen shows the file that ran: ' + name)
    ok(len(R['files']) >= 15, 'the recording holds the project files')


def plans(R):
    """Totals and touched addresses, worked out again from the plan JSON and from the printed Plan: lines."""
    checked = 0
    for key, plan in R['plans'].items():
        t = totals(plan)
        counts = R['counts'].get('case.' + key)
        if counts:
            want = {k: counts['totals'][k] for k in t}
            ok(t == want, '%s: totals from the plan JSON %s, recorded %s' % (key, t, want))
            moved = sorted((c['address'], '/'.join(c['change']['actions'])) for c in managed(plan) if c['change']['actions'] != ['no-op'])
            listed = sorted((a, x) for a, x in counts['touched'] if x != 'no-op')
            ok(moved == listed, '%s: touched addresses %s, recorded %s' % (key, moved, listed))
            printed = R['text'].get('case.' + key, '')
            m = re.search(r'^Plan: (?:(\d+) to import, )?(\d+) to add, (\d+) to change, (\d+) to destroy\.', printed, re.M)
            if m:
                ok([int(x) for x in m.groups()[1:]] == [t['add'], t['change'], t['destroy']], '%s: the Plan: line says %s, the JSON says %s' % (key, m.group(0), t))
                checked += 1
    ok(checked >= 14, 'at least 14 printed Plan: lines were compared (%d)' % checked)
    ok(totals(R['plans']['first']) == {'add': 4, 'change': 0, 'destroy': 0}, 'the first apply makes four resources')
    ok(R['counts']['case.rename_guarded']['error'] and 'rename_guarded' not in R['plans'], 'prevent_destroy gave no plan')


def state_and_secrets(R):
    t, c = R['text'], R['counts']
    everything = '\n'.join(t.values())
    ok('Typed-Secret-4711' not in json.dumps(R), 'the typed password is nowhere in the recording')
    for way in ('generated', 'variable', 'writeonly'):
        ok(('<the password, in plain text>' in t['secret_%s_state' % way]) == c['secrets'][way]['state'], way + ': the state snippet and the search agree')
        ok(not c['secrets'][way]['screen'], way + ': the password was not printed by plan or apply')
    ok(c['secrets']['writeonly'] == dict(c['secrets']['writeonly'], state=False, saved_plan=False, manager=True), 'write-only: in the secret, in no file')
    ok(c['secrets']['variable']['state'] and c['secrets']['variable']['saved_plan'], 'sensitive variable: in state and in the saved plan')
    ok(c['remote']['keys_killed'] == sorted(c['remote']['keys'] + ['lake/terraform.tfstate.tflock']), 'a killed apply leaves the lock object')
    ok(c['remote']['keys_unlocked'] == c['remote']['keys'], 'force-unlock removes it')
    ok('PreconditionFailed' in t['lock_error'] and 'Saved plan is stale' in t['apply_stale'], 'the lock error and the stale plan are recorded')
    for leak, pattern in (('a temporary path', r'/tmp/|scratchpad|/home/'), ('the address of the emulator', r'127\.0\.0\.1|localhost'),
                          ('a user at a host', r'(?<![<\w])(?!user@)[\w.+-]+@[\w-]+(?:\.[\w-]+)*(?![\w>])'), ('the proxy warning', r'Missing HTTPS Proxy')):
        found = re.search(pattern, everything)
        ok(not found, 'no %s in the recorded text%s' % (leak, ': ' + found.group(0) if found else ''))


def rounds(R):
    """The expected answers of the coding round, derived from the plan JSON by a second rule, and the recorded results of every gate."""
    RO = load(JS / 'round.js', 'round')
    for name, key, protected, want in C.CASES:
        own = sorted(c['address'] for c in R['plans'][key]['resource_changes'] if c['type'] in protected and c['change']['actions'].count('delete') > 0)
        ok(own == want, 'round case "%s": the plan says %s, the checker expects %s' % (name, own, want))
    gates = dict({'starter': 'starter.py', 'solution': 'solution.py'}, **{k: 'wrong/%s.py' % k for k in RO['results'] if k not in ('starter', 'solution')})
    for key, rel in sorted(gates.items()):
        path = HERE / 'round' / rel
        ok(RO['files'][key] == path.read_text(), 'round.js shows the file that ran: ' + rel)
        now = C.run(C.load(path))
        ok(now == RO['results'][key], 'round.js holds what %s says today' % rel)
        ok(all(r['ok'] for r in now) == (key == 'solution'), rel + (' passes every case' if key == 'solution' else ' fails at least one case'))


def lessons():
    """A number of adds, changes or destroys must come from the recording, never be typed into a lesson."""
    typed = re.compile(r'\b\d+ to (?:add|change|destroy|import)\b')
    for path in sorted((JS / 'content').glob('*.js')) + [JS / 'widgets.js']:
        for n, line in enumerate(path.read_text().split('\n'), 1):
            for m in typed.finditer(line):
                text = m.group(0)
                allowed = text in ('1 to destroy', '1 to import', '0 to add', '0 to destroy', '0 to change')      # words of a question or of a rule, not a result
                ok(allowed, '%s:%d types a result: "%s"' % (path.name, n, text))


def again(R, args):
    with tempfile.TemporaryDirectory() as d:
        out = pathlib.Path(d) / 'real.js'
        cmd = [sys.executable, str(HERE / 'capture_tf.py'), '--out', str(out)]
        if args.terraform:
            cmd += ['--terraform', args.terraform]
        if args.mirror:
            cmd += ['--mirror', args.mirror]
        r = subprocess.run(cmd, capture_output=True, text=True)
        ok(r.returncode == 0, 'the second recording ran:\n' + (r.stdout + r.stderr)[-2000:])
        if r.returncode:
            return
        S = load(out, 'real')
    for key in ('files', 'plans', 'tables', 'counts'):
        ok(R[key] == S[key], 'a second run gives the same %s' % key)
    drop = lambda m: {k: v for k, v in m.items() if k != 'recorded_on'}
    ok(drop(R['meta']) == drop(S['meta']), 'a second run used the same versions')
    ok(sorted(R['text']) == sorted(S['text']), 'a second run records the same texts')

    def shape(s):                       # parallel resources finish in any order, one of two deprecation warnings is shown, and ids are random
        s = re.sub(r'terraform-[A-Za-z0-9<>]+', 'terraform-<id>', s)
        s = re.sub(r'(?:grant|versioning) is deprecated\. Use the aws_s3_bucket_\w+ resource instead\.', '<deprecated>', s)
        return sorted(s.split('\n'))
    for key in sorted(set(R['text']) & set(S['text'])):
        ok(shape(R['text'][key]) == shape(S['text'][key]), 'a second run prints the same lines: ' + key)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--quick', action='store_true')
    ap.add_argument('--terraform')
    ap.add_argument('--mirror')
    args = ap.parse_args()
    R = load(JS / 'real.js', 'real')
    files(R)
    plans(R)
    state_and_secrets(R)
    rounds(R)
    lessons()
    if not args.quick:
        again(R, args)
    print('%d passed, %d failed%s' % (PASSES[0], len(FAILS), ' (quick: no second run)' if args.quick else ''))
    sys.exit(1 if FAILS else 0)


if __name__ == '__main__':
    main()
