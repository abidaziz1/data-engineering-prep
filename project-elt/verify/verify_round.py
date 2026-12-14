#!/usr/bin/env python3
"""Check the coding round of the ELT walkthrough: the checker, the gates and the recording (project-elt/js/round.js).

 1. The nine cases are worked out again from the pretend shop with plain Python (lists, sets and datetime, no SQL, no DuckDB), and equal the spec in round/roundlib.py
    and the facts that js/round.js records: which checks a right gate fails, the sums, and the date that a plain cast gives on a Chicago clock.
 2. The files that the recording holds are the files on disk. Every gate parses, and every wrong gate is the solution with a few lines changed.
 3. The solution and the six wrong gates run through the checker again, and every run equals the recording: the solution is right in all 18 runs, and each wrong gate is wrong
    exactly where the recording says.
 4. check_round.py runs as a learner runs it: exit code 0 and "9 of 9" for the solution, 1 for a wrong gate, and a clear message for a file that does not exist.
 5. Controls: changes to a gate or to the judge that the checker must refuse (a crash, no return value, a verdict that depends on the clock, a missing line, a wrong name).
 6. With --recapture the recording is made again (about 1 minute) and compared with js/round.js. Nothing is timed. The allowances are the date and the Python version.

What this cannot show: dlt, dbt or Airflow. The nine warehouses are stand-ins that hold the three tables that a gate reads.

Run:   python project-elt/verify/verify_round.py [--recapture] [--verbose]      (needs duckdb: pip install duckdb==2.0.1)
verify_elt.py runs this file with ELT_INGEST_PY.
"""
import argparse
import ast
import datetime
import difflib
import json
import pathlib
import re
import subprocess
import sys
import tempfile

sys.dont_write_bytecode = True
HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent.parent
ROUND = HERE / 'round'
sys.path.insert(0, str(ROUND))
sys.path.insert(0, str(ROOT / 'projects' / 'brewline-elt' / 'ingestion'))
import roundlib as R   # noqa: E402
import shop_api        # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument('--recapture', action='store_true', help='record the round again (about 1 minute) and compare with js/round.js')
ap.add_argument('--verbose', '-v', action='store_true')
args = ap.parse_args()

problems, counts = [], {}


def bad(msg):
    problems.append(msg)
    print('PROBLEM:', msg)


def expect(cond, msg, group='checks'):
    counts[group] = counts.get(group, 0) + 1
    if not cond:
        bad(msg)
    elif args.verbose:
        print('ok:', msg)


def control(label, refused):
    counts['controls'] = counts.get('controls', 0) + 1
    try:
        if refused():
            return
    except Exception:      # noqa: BLE001
        return
    bad('control "%s": the checker accepted a broken input' % label)


def load_round(path):
    text = pathlib.Path(path).read_text()
    return json.loads(text[text.index('LAB.round = ') + len('LAB.round = '):].rstrip().rstrip(';'))


REC = load_round(ROOT / 'project-elt' / 'js' / 'round.js')
GATES = {'solution': ROUND / 'gate_solution.py', **{w: ROUND / 'wrong' / ('%s.py' % w) for w in REC['order'][1:]}}

# ----------------------------------------------------------------------------------------------------------------------
# 1. The nine cases, worked out again with plain Python
# ----------------------------------------------------------------------------------------------------------------------
# The cases as the README and the lessons describe them: the day of the run, the day that the warehouse holds, and what is broken.
SPEC = {'day1': (1, 1, None), 'day2': (2, 2, None), 'day3': (3, 3, None), 'backfill': (2, 3, None), 'behind': (3, 2, None),
        'duplicate': (3, 3, 'twice'), 'lost': (3, 3, 'lost'), 'cent': (3, 3, 'cent'), 'stale': (3, 3, 'stale')}
UTC = datetime.timezone.utc


def day_number(order, zone=UTC):
    """The day of the shop (1 is 1 March 2026) that an order falls on, when the clock is in `zone`."""
    moment = datetime.datetime.fromisoformat(order['updated_at']).astimezone(zone)
    return (moment.date() - shop_api.DAY1.date()).days + 1


def by_hand(cid):
    """What the warehouse of a case holds and what a right gate finds, from lists of orders. Nothing here touches DuckDB."""
    run, holds, how = SPEC[cid]
    raw = [dict(o) for o in shop_api.orders_on(holds).values()]
    mart = [dict(o) for o in raw]
    if how == 'twice':
        raw.append(dict(next(o for o in raw if o['id'] == 100)))
        mart = [dict(o) for o in raw]
    elif how == 'lost':
        raw = [o for o in raw if o['id'] != 100]
        mart = [dict(o) for o in raw]
    elif how == 'cent':
        for o in raw:
            if o['id'] == 100:
                o['total_cents'] += 1
        mart = [dict(o) for o in raw]
    elif how == 'stale':
        mart = [dict(o) for o in shop_api.orders_on(2).values()]
    fct = [dict(o) for o in raw]
    day = max(run, max(day_number(o) for o in raw))
    shop = list(shop_api.orders_on(day).values())
    f = {'raw_rows': len(raw), 'raw_distinct': len({o['id'] for o in raw}), 'raw_revenue': sum(o['total_cents'] for o in raw), 'fct_rows': len(fct), 'fct_revenue': sum(o['total_cents'] for o in fct),
         'mart_revenue': sum(o['total_cents'] for o in mart if o['status'] != 'REFUNDED'), 'shop_day': day, 'shop_orders': len(shop), 'shop_revenue': sum(o['total_cents'] for o in shop),
         'shop_not_refunded': sum(o['total_cents'] for o in shop if o['status'] != 'REFUNDED')}
    ok = [f['raw_rows'] == f['raw_distinct'], f['raw_distinct'] == f['shop_orders'], f['raw_revenue'] == f['shop_revenue'], f['fct_rows'] == f['shop_orders'],
          f['fct_revenue'] == f['raw_revenue'], f['mart_revenue'] == f['shop_not_refunded']]
    return f, [i + 1 for i, good in enumerate(ok) if not good], raw


expect([c['id'] for c in REC['scenarios']] == list(SPEC) == [c['id'] for c in R.CASES], 'the recording, the spec of the checker and the verifier list the same nine cases in the same order: %s' % list(SPEC), 'cases worked out by hand')
for c in REC['scenarios']:
    facts, fails, _ = by_hand(c['id'])
    run, holds, _how = SPEC[c['id']]
    expect((c['run'], c['holds']) == (run, holds), 'case %s runs day %d on a warehouse at day %d' % (c['id'], run, holds), 'cases worked out by hand')
    expect(c['facts'] == facts, 'case %s: the facts of the recording equal the facts worked out from lists: %s %s' % (c['id'], c['facts'], facts), 'cases worked out by hand')
    expect(c['fails'] == fails, 'case %s: a right gate fails the checks %s, and the recording says %s' % (c['id'], fails, c['fails']), 'cases worked out by hand')
    expect(next(r for r in R.CASES if r['id'] == c['id'])['fails'] == fails, 'case %s: roundlib.CASES says the same checks as the verifier works out: %s' % (c['id'], fails), 'cases worked out by hand')
for c in REC['scenarios']:
    if c['id'] in ('cent', 'stale'):
        f = c['facts']
        expect(f['raw_rows'] == f['shop_orders'] == f['raw_distinct'] and f['fct_rows'] == f['shop_orders'] and set(c['fails']) <= {3, 6}, 'case %s has the right number of rows everywhere, and only sums are wrong, so a gate that only counts rows passes it and is caught' % c['id'], 'cases worked out by hand')
expect(len({tuple(c['fails']) for c in REC['scenarios']}) == 5, 'the nine cases fail five different sets of checks, none, 2-3-4-6, 1-3-4-6, 3-6 and 6', 'cases worked out by hand')
# the shop itself: the figures that the lessons quote
expect(len(shop_api.orders_on(1)) == 200 and len(shop_api.orders_on(2)) == 230 and len(shop_api.orders_on(3)) == 255, 'the shop holds 200, 230 and 255 orders on days 1, 2 and 3', 'cases worked out by hand')
expect(sum(1 for o in shop_api.orders_on(2).values() if o['status'] == 'REFUNDED') == 1, 'day 2 has one refunded order', 'cases worked out by hand')
# the date that a plain cast gives on a Chicago clock
try:
    import zoneinfo
    CHICAGO = zoneinfo.ZoneInfo('America/Chicago')
except Exception:      # noqa: BLE001
    CHICAGO = None
    print('skipped: the plain cast on a Chicago clock (the time zone database is missing)')
if CHICAGO:
    _facts, _fails, raw_backfill = by_hand('backfill')
    newest = lambda zone: str(shop_api.DAY1.date() + datetime.timedelta(days=max(day_number(o, zone) for o in raw_backfill) - 1))   # noqa: E731
    P = REC['probe']
    expect(P['UTC'] == {'plain': newest(UTC), 'utc': newest(UTC)} and P['Chicago'] == {'plain': newest(CHICAGO), 'utc': newest(UTC)}, 'the newest date of the backfill warehouse is %s in UTC, and %s with a plain cast on a Chicago clock: %s' % (newest(UTC), newest(CHICAGO), P), 'cases worked out by hand')
    expect(newest(UTC) != newest(CHICAGO), 'a plain cast gives another date on a Chicago clock, which is what the case of the backfill relies on', 'cases worked out by hand')
    late = [o for o in raw_backfill if day_number(o) == 3]
    expect(late and all(day_number(o, CHICAGO) == 2 for o in late), 'every order that changed on day 3 falls on day 2 in Chicago (%d orders)' % len(late), 'cases worked out by hand')

# ----------------------------------------------------------------------------------------------------------------------
# 2. The files
# ----------------------------------------------------------------------------------------------------------------------
expect(sorted(REC['files']) == sorted(['solution', 'starter'] + ['wrong/' + w for w in REC['order'][1:]]), 'the recording holds the solution, the starter and one file for each wrong gate: %s' % sorted(REC['files']), 'files')
expect(sorted(p.stem for p in (ROUND / 'wrong').glob('*.py')) == sorted(REC['order'][1:]) and len(REC['order']) == 7, 'round/wrong holds the six wrong gates of the recording and no other', 'files')
for key, text in REC['files'].items():
    path = {'solution': ROUND / 'gate_solution.py', 'starter': ROUND / 'gate_starter.py'}.get(key) or (ROUND / 'wrong' / (key.split('/')[1] + '.py'))
    expect(path.read_text() == text, 'the recorded file %s is the file on disk' % key, 'files')
    try:
        ast.parse(text)
        parsed = True
    except SyntaxError:
        parsed = False
    expect(parsed, 'the file %s parses' % key, 'files')
SOLUTION = REC['files']['solution']
for w in REC['order'][1:]:
    changed = R_changed = [l for l in difflib.unified_diff(SOLUTION.splitlines(), REC['files']['wrong/' + w].splitlines(), n=0, lineterm='') if l[:1] in '+-' and not l.startswith(('---', '+++'))]
    expect(0 < len(changed) <= 12, 'the wrong gate %s is the solution with %d changed lines (it must be between 1 and 12)' % (w, len(changed)), 'files')
    expect(REC['diff'][w] == {'removed': [l[1:] for l in changed if l[0] == '-'], 'added': [l[1:] for l in changed if l[0] == '+']}, 'the recorded change of %s is the change on disk' % w, 'files')
expect(not any(len(l) > 105 for t in REC['files'].values() for l in t.splitlines()), 'no line of a gate is longer than 105 characters, so that the lesson shows it without scrolling', 'files')

# ----------------------------------------------------------------------------------------------------------------------
# 3. The gates run through the checker again
# ----------------------------------------------------------------------------------------------------------------------
TMP = tempfile.TemporaryDirectory(prefix='round-verify-')
WH = R.make_warehouses(TMP.name)
for cid, path in WH.items():
    f = R.facts(next(c for c in R.CASES if c['id'] == cid), path)
    expect(f == next(c['facts'] for c in REC['scenarios'] if c['id'] == cid), 'the stand-in warehouse of %s holds what the recording says it holds' % cid, 'warehouses')


def keyed(runs):
    return [(r['case'], r['clock'], r['ok'], r['verdict_ok'], r['returned'], r['lines'], r['said']) for r in runs]


LIVE = {}
for name, path in GATES.items():
    LIVE[name] = R.check_gate(path, WH)
    expect(keyed(LIVE[name]) == keyed(REC['checks'][name]), 'gate %s: all 18 runs equal the recording' % name, 'gate runs')
expect(all(r['ok'] for r in LIVE['solution']) and len(LIVE['solution']) == 18, 'the solution is right on all nine cases and both clocks', 'gate runs')
WRONG_AT = {'run_day': {('backfill', 'UTC'), ('backfill', 'Chicago')}, 'newest_day_only': {('behind', 'UTC'), ('behind', 'Chicago')}, 'plain_cast': {('backfill', 'Chicago')},
            'tolerance': {('cent', 'UTC'), ('cent', 'Chicago')},
            'forgets_refunds': {(c, k) for c in ('day2', 'day3', 'backfill') for k in ('UTC', 'Chicago')},
            'stops_at_first': {(c, k) for c in ('behind', 'duplicate', 'lost', 'cent') for k in ('UTC', 'Chicago')}}
for w, where in WRONG_AT.items():
    expect({(r['case'], r['clock']) for r in LIVE[w] if not r['ok']} == where, 'gate %s is wrong exactly in %s' % (w, sorted(where)), 'gate runs')
expect(all(r['ok'] for r in LIVE['plain_cast'] if r['clock'] == 'UTC'), 'the gate with a plain cast is right on every case on the UTC clock, so only the Chicago clock shows its bug', 'gate runs')
expect(all(r['verdict_ok'] for r in LIVE['stops_at_first']), 'the gate that stops at the first FAIL has the right verdict in every case, and is wrong only for the lines that it leaves out', 'gate runs')
expect(all(not r['verdict_ok'] for r in LIVE['tolerance'] if not r['ok']), 'the gate with a tolerance has the wrong verdict where it is wrong', 'gate runs')
expect(REC['cli']['solution'].splitlines()[0] == 'python project-elt/verify/check_round.py my_gate.py' and all(REC['cli'][k].splitlines()[0] == REC['cli']['solution'].splitlines()[0] for k in REC['cli']), 'every recorded replay starts with the command of the checker', 'gate runs')
for name, text in REC['cli'].items():
    lines, ok = R.report(LIVE[name])
    expect(text == '\n'.join([REC['cli'][name].splitlines()[0]] + lines + ['exit code %d' % (0 if ok else 1)]), 'the recorded output of check_round.py for %s is what the report of its runs says' % name, 'gate runs')

# ----------------------------------------------------------------------------------------------------------------------
# 4. check_round.py, as a learner runs it
# ----------------------------------------------------------------------------------------------------------------------
CLI = HERE / 'check_round.py'


def cli(gate):
    return subprocess.run([sys.executable, str(CLI), str(gate)], capture_output=True, text=True, timeout=300)


r = cli(GATES['solution'])
expect(r.returncode == 0 and r.stdout.strip().splitlines()[-1] == '9 of 9 cases right on both clocks' and r.stdout.count('PASS') == 9 and 'FAIL' not in r.stdout, 'check_round.py: exit code 0 and nine PASS lines for the solution: %s' % r.stdout[-200:], 'check_round.py')
r = cli(GATES['plain_cast'])
expect(r.returncode == 1 and '8 of 9 cases right on both clocks' in r.stdout and 'FAIL backfill' in r.stdout and 'Chicago clock' in r.stdout, 'check_round.py: exit code 1 and the Chicago clock named for the gate with a plain cast: %s' % r.stdout[-300:], 'check_round.py')
r = cli(ROUND / 'does_not_exist.py')
expect(r.returncode != 0 and 'is not a file' in (r.stdout + r.stderr), 'check_round.py: a file that does not exist is refused with a message: %s' % (r.stdout + r.stderr)[-200:], 'check_round.py')
r = cli(ROUND / 'gate_starter.py')
expect(r.returncode == 1 and 'FAIL' in r.stdout, 'check_round.py: the starter, which returns True without a check, is refused', 'check_round.py')

# ----------------------------------------------------------------------------------------------------------------------
# 5. Controls
# ----------------------------------------------------------------------------------------------------------------------
GOOD, BAD_CASE = next(c for c in R.CASES if c['id'] == 'day3'), next(c for c in R.CASES if c['id'] == 'cent')
good_lines = ['PASS %s: 1' % n for n in R.NAMES]
bad_lines = ['PASS %s: 1' % n if i + 1 not in BAD_CASE['fails'] else 'FAIL %s: 1 (expected 2)' % n for i, n in enumerate(R.NAMES)]


def run_of(returned, lines, error=None):
    return {'returned': returned, 'stdout': '\n'.join(lines) + '\n', 'error': error}


expect(R.judge(GOOD, run_of(True, good_lines))['ok'] and R.judge(BAD_CASE, run_of(False, bad_lines))['ok'], 'the judge accepts a right run of a good case and a right run of a bad case (positive controls)', 'controls of the judge')
control('the judge refuses a run that raised an error', lambda: not R.judge(GOOD, run_of(None, [], 'RuntimeError: x'))['ok'])
control('the judge refuses a run that returned None', lambda: not R.judge(GOOD, run_of(None, good_lines))['ok'])
control('the judge refuses True where a check fails', lambda: not R.judge(BAD_CASE, run_of(True, bad_lines))['ok'])
control('the judge refuses False where every check passes', lambda: not R.judge(GOOD, run_of(False, good_lines))['ok'])
control('the judge refuses a run with five lines', lambda: not R.judge(GOOD, run_of(True, good_lines[:5]))['ok'])
control('the judge refuses a PASS line where a check must fail', lambda: not R.judge(BAD_CASE, run_of(False, good_lines))['ok'])
control('the judge refuses a FAIL line where a check must pass', lambda: not R.judge(GOOD, run_of(True, bad_lines))['ok'])
control('the judge refuses a line with a changed name', lambda: not R.judge(GOOD, run_of(True, [l.replace('one row for each order', 'one row per order') for l in good_lines]))['ok'])
control('the judge refuses a solution against a spec that says another set of checks fails', lambda: not R.judge(dict(BAD_CASE, fails=[]), run_of(False, bad_lines))['ok'])
control('the judge refuses a string "True" in place of True', lambda: not R.judge(GOOD, run_of('True', good_lines))['ok'])


def broken(label, edits, cases, expect_wrong):
    """A copy of the solution with edits; the checker must call exactly `expect_wrong` (a set of (case, clock)) wrong."""
    text = SOLUTION
    for old, new in edits:
        if text.count(old) != 1:
            bad('control cannot be set up: "%s" is not in the solution exactly once (%d)' % (old[:60], text.count(old)))
            return
        text = text.replace(old, new)
    path = pathlib.Path(TMP.name) / ('control_%d.py' % (counts.get('controls', 0) + 1))
    path.write_text(text)
    runs = R.check_gate(path, WH, cases=cases)
    control(label, lambda: {(r['case'], r['clock']) for r in runs if not r['ok']} == expect_wrong)


EVERY = {(c, k) for c in ('day3', 'duplicate') for k in ('UTC', 'Chicago')}
broken('a gate that raises an error is wrong in every run', [("    shop = shop_api.orders_on(day)\n", "    raise RuntimeError('not written yet')\n")], ['day3', 'duplicate'], EVERY)
broken('a gate that prints six right lines and returns nothing is wrong in every run', [("    return all(got == want for _, got, want in checks)\n", "    return None\n")], ['day3', 'duplicate'], EVERY)
broken('a gate that returns a string is wrong in every run', [("    return all(got == want for _, got, want in checks)\n", "    return str(all(got == want for _, got, want in checks))\n")], ['day3', 'duplicate'], EVERY)
broken('a gate with five checks is wrong in every run', [("        ('orders_daily: revenue equals the orders that were not refunded', mart_revenue, not_refunded),\n", "")], ['day3', 'duplicate'], EVERY)
broken('a gate with a typo in the name of a check is wrong in every run', [("fct_orders: one row for each order", "fct_orders: one row per order")], ['day3', 'duplicate'], EVERY)
broken('a gate whose verdict depends on the clock is wrong on the Chicago clock only', [("    return all(got == want for _, got, want in checks)\n", "    import time\n    return all(got == want for _, got, want in checks) and time.tzname[0] == 'UTC'\n")],
       ['day1', 'day3', 'backfill', 'cent'], {(c, 'Chicago') for c in ('day1', 'day3', 'backfill')})
broken('a gate that reads the warehouse for the shop day but compares with the run day is wrong on a backfill', [("    day = max(day, (newest - shop_api.DAY1.date()).days + 1)\n", "    day = max(day, (newest - shop_api.DAY1.date()).days + 1) if day != 2 else 2\n")],
       ['day2', 'backfill', 'day3'], {('backfill', 'UTC'), ('backfill', 'Chicago')})
broken('a gate that prints a failing check as PASS is wrong where the check fails', [("        status = 'PASS' if got == want else 'FAIL'\n", "        status = 'PASS'\n")], ['day3', 'cent'], {('cent', 'UTC'), ('cent', 'Chicago')})

# ----------------------------------------------------------------------------------------------------------------------
# 6. The recording made again, and compared
# ----------------------------------------------------------------------------------------------------------------------
ALLOWED = {'meta.recorded_on', 'meta.python'}


def leaves(x):
    return sum(leaves(v) for v in (x.values() if isinstance(x, dict) else x)) if isinstance(x, (dict, list)) else 1


def differing(a, b, path=''):
    if isinstance(a, dict) and isinstance(b, dict):
        out = [path + '{keys}'] if set(a) != set(b) else []
        for k in a:
            if k in b:
                out += differing(a[k], b[k], path + '.' + k if path else k)
        return out
    if isinstance(a, list) and isinstance(b, list):
        return [path + '[len]'] if len(a) != len(b) else sum((differing(x, y, '%s[%d]' % (path, i)) for i, (x, y) in enumerate(zip(a, b))), [])
    return [] if a == b or path in ALLOWED else [path]


if not args.recapture:
    print('skipped: recapture (run with --recapture, about 1 minute)')
else:
    out = pathlib.Path(TMP.name) / 'round.js'
    r = subprocess.run([sys.executable, str(HERE / 'capture_round.py'), '--out', str(out)], capture_output=True, text=True, timeout=900)
    if r.returncode or not out.exists():
        bad('capture_round.py failed: ' + (r.stdout + r.stderr)[-800:])
    else:
        again = load_round(out)
        diff = differing(REC, again)
        counts['recaptured items'] = leaves(again)
        for k in diff:
            bad('the recapture differs from js/round.js in %s' % k)
        print('recapture: %d items, %d differ' % (leaves(again), len(diff)))
        import copy
        one = copy.deepcopy(REC)
        one['scenarios'][5]['facts']['raw_rows'] = 255
        control('a recording with one fact changed, given to the comparison', lambda: differing(REC, one) == ['scenarios[5].facts.raw_rows'])
        one = copy.deepcopy(REC)
        one['checks']['plain_cast'][7]['said'] += ' '
        control('a recording with one space added to a sentence, given to the comparison', lambda: differing(REC, one) == ['checks.plain_cast[7].said'])
        one = copy.deepcopy(REC)
        one['meta']['recorded_on'] = '2030-01-01'
        one['meta']['python'] = '3.99.0'
        expect(differing(REC, one) == [], 'another date and another Python version are inside the allowance', 'recapture allowances')

TMP.cleanup()
print()
print('checked: ' + ', '.join('%d %s' % (v, k) for k, v in sorted(counts.items())))
if problems:
    print('%d PROBLEM(S)' % len(problems))
    sys.exit(1)
print('verify_round: all checks passed (%d checks, %d controls)' % (sum(v for k, v in counts.items() if k not in ('controls', 'recaptured items')), counts.get('controls', 0)))
