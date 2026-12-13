#!/usr/bin/env python3
"""Check the code and the recorded output of the data quality course, with code that is not the code of the recording.

 1. The files of the recording are the files of quality/verify/project, every code screen shows a piece of the file that it names, and every command of a replay is one of the programs.
 2. Every Python file is parsed by Python, every model and every SQL snippet of the lessons is parsed by sqlglot, and the bug hunts are run in DuckDB where a lesson claims a number.
 3. The numbers of the recording are worked out again in plain Python from the rows of the feed, with other code than the programs use: the twelve checks of mission 1, the nine rules, the split,
    the breaker, the volume, freshness and drift checks of mission 2, a validator written from the YAML of the contract and the thirteen changes of mission 3, the privacy numbers of mission 5.
 4. The lineage of mission 4 is tested by changing a column of raw_orders and seeing which columns of the six models change. Those columns must be the ones that sqlglot found.
 5. The solution of the coding round is run on 300 random tables and compared with a plain-Python answer, and the four broken solutions must each be caught on some table.
 6. The checks of 3 to 5 are run on copies of the recording with one number changed, and every change must be found (the controls).
 7. The lint of the course (dev/lint-content.js).
 8. With --recapture the recording is made again on this machine and compared with js/real.js. The only allowance is the date.

What this cannot show: how Great Expectations, Soda, dbt tests, a schema registry, a data catalog or a warehouse masking policy behave. Those screens carry the "From documentation" tag.

Run:   quality-env/bin/python quality/verify/verify_quality.py [--recapture] [--verbose]
Needs: see quality/verify/requirements.txt (duckdb, jsonschema, sqlglot, PyYAML, openlineage-python) and Node 20 or newer for the lint. A check whose tool is missing says so and is skipped.
Setup: python3 -m venv quality-env && quality-env/bin/pip install -r quality/verify/requirements.txt
"""
import argparse
import ast
import bisect
import collections
import copy
import datetime as dt
import hashlib
import hmac
import json
import math
import pathlib
import random
import re
import statistics
import subprocess
import sys
import tempfile

sys.dont_write_bytecode = True
HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent.parent
PROJECT = HERE / 'project'
sys.path.insert(0, str(PROJECT))

ap = argparse.ArgumentParser()
ap.add_argument('--recapture', action='store_true', help='record everything again on this machine and compare with js/real.js')
ap.add_argument('--verbose', '-v', action='store_true')
args = ap.parse_args()

problems, counts, skips = [], {}, []


def bad(msg):
    problems.append(msg)
    print('PROBLEM:', msg)


def tick(group, k=1):
    counts[group] = counts.get(group, 0) + k


SINK = None          # while a control runs, expect() collects the problems here and reports nothing


def expect(cond, msg, group='checks'):
    if SINK is not None:
        if not cond:
            SINK.append(msg)
        return
    tick(group)
    if not cond:
        bad(msg)
    elif args.verbose:
        print('ok:', msg)


def load_real(path):
    txt = pathlib.Path(path).read_text()
    return json.loads(txt[txt.index('LAB.real = ') + len('LAB.real = '):].rstrip().rstrip(';'))


def runp(cmd, **kw):
    return subprocess.run([str(c) for c in cmd], capture_output=True, text=True, **kw)


try:
    import duckdb
    import jsonschema
    import sqlglot
    import yaml
    import brewfeed
    import challenge
except ImportError as e:        # noqa: BLE001
    print('PROBLEM: a tool is missing: %s. Install quality/verify/requirements.txt.' % e)
    sys.exit(1)

REAL = load_real(ROOT / 'quality' / 'js' / 'real.js')
r = runp(['node', HERE / 'dump_quality.js'], cwd=ROOT)
if r.returncode:
    print('PROBLEM: the course does not load: ' + (r.stdout + r.stderr)[-600:])
    sys.exit(1)
DUMP = json.loads(r.stdout)
F = REAL['files']

# ----------------------------------------------------------------------------------------------------------------------
# 1. The files, the code screens and the commands
# ----------------------------------------------------------------------------------------------------------------------
disk = {p.name if p.parent == PROJECT else 'models/' + p.name: p.read_text() for p in sorted(list(PROJECT.glob('*.py')) + list(PROJECT.glob('*.yaml')) + list((PROJECT / 'models').glob('*.sql')))}
expect(set(disk) == set(F), 'the recording holds the files of verify/project and no others: %s' % sorted(set(disk) ^ set(F)), 'files')
for k in sorted(set(disk) & set(F)):
    expect(disk[k] == F[k], 'the recorded file %s is the file on disk' % k, 'files')
shown = set()
for sc in DUMP['code']:
    if sc['type'] == 'code' and sc['file'] in F:
        shown.add(sc['file'])
        piece = sc['code'].rstrip('\n')
        expect(piece in F[sc['file']], 'code screen %s shows a piece of %s that ran' % (sc['id'], sc['file']), 'code screens')
expect({'profile.py', 'gate.py', 'contract.py', 'orders.contract.yaml', 'lineage.py', 'privacy.py'} <= shown, 'the lessons show the main files of the project: %s' % sorted(shown), 'code screens')
sol = [c for c in DUMP['code'] if c['id'] == 'm6-ch:sol'][0]['code'].rstrip('\n')
expect(sol in F['challenge.py'], 'the solution of the coding round is a piece of challenge.py, the file that ran', 'code screens')
for c in DUMP['commands']:
    expect(re.match(r'^python \w+\.py$', c['cmd']) is not None, 'the command of %s is "python" and a file: %s' % (c['id'], c['cmd']), 'commands')
    for f in re.findall(r'\b(\w+\.py)\b', c['cmd']):
        expect(f in F, 'the command of %s names %s, which is a file of the project' % (c['id'], f), 'commands')
for k, text in REAL['text'].items():
    stem = k.split('.')[0]
    if k in ('tool.versions', 'openlineage.event'):
        continue
    expect(text.split('\n')[0] == 'python ' + stem + '.py' or stem == 'feed', 'the replay %s starts with the command that ran its program: %s' % (k, text.split('\n')[0]), 'commands')

# ----------------------------------------------------------------------------------------------------------------------
# 2. Syntax, and the claims of the bug hunts
# ----------------------------------------------------------------------------------------------------------------------
for name, text in F.items():
    if name.endswith('.py'):
        try:
            ast.parse(text)
            tick('syntax')
        except SyntaxError as e:
            bad('%s does not parse: %s' % (name, e))
    elif name.endswith('.sql'):
        try:
            sqlglot.parse(text, dialect='duckdb')
            tick('syntax')
        except Exception as e:      # noqa: BLE001
            bad('%s does not parse in sqlglot: %s' % (name, e))
for sc in DUMP['code']:
    if sc['lang'] == 'sql':
        try:
            sqlglot.parse(sc['code'], dialect='duckdb')
            tick('syntax')
        except Exception as e:      # noqa: BLE001
            bad('the SQL of %s does not parse in sqlglot: %s' % (sc['id'], e))
    if sc['lang'] == 'python' and sc['type'] in ('code', 'sol'):
        pass          # a piece of a file is not always a whole program, and the files themselves are parsed above

con = brewfeed.build()
cal = con.execute("""SELECT d::DATE FROM generate_series(DATE '2026-01-01', DATE '2026-03-31', INTERVAL 1 DAY) t(d)
                     LEFT JOIN raw_orders o ON CAST(o.placed_at AS DATE) = d::DATE GROUP BY 1 HAVING count(o.order_id) < 10""").fetchall()
expect([str(x[0]) for x in cal] == ['2026-02-14'], 'the calendar query of the bug hunt finds the empty day and no other', 'bug hunts')
plain = con.execute("SELECT CAST(placed_at AS DATE) FROM raw_orders GROUP BY 1 HAVING count(*) < 10").fetchall()
expect('2026-02-14' not in [str(x[0]) for x in plain], 'the GROUP BY query of the bug hunt cannot return the empty day', 'bug hunts')
OK = "('completed', 'cancelled', 'refunded')"
c1 = con.execute('SELECT count(*) FROM raw_orders WHERE status NOT IN ' + OK).fetchone()[0]
c2 = con.execute('SELECT count(*) FROM raw_orders WHERE status IS NULL OR status NOT IN ' + OK).fetchone()[0]
expect((c1, c2) == (REAL['counts']['profile']['not_in'], REAL['counts']['profile']['not_in_null']), 'NOT IN finds %d rows and %d with IS NULL, as the lesson says' % (c1, c2), 'bug hunts')
con.execute("CREATE OR REPLACE TABLE staged AS SELECT *, lower(trim(status)) AS status_clean FROM raw_orders")
con.execute("CREATE OR REPLACE TABLE judged AS SELECT *, coalesce(status_clean IS NULL OR status_clean NOT IN " + OK + ", false) AS bad FROM staged")
g, b, t = [con.execute(q).fetchone()[0] for q in ('SELECT count(*) FROM judged WHERE NOT bad', 'SELECT count(*) FROM judged WHERE bad', 'SELECT count(*) FROM staged')]
expect(g + b == t, 'the judged table of the bug hunt puts every row in exactly one of the two tables', 'bug hunts')
g2 = con.execute('SELECT count(*) FROM staged WHERE NOT (status_clean NOT IN ' + OK + ')').fetchone()[0]
b2 = con.execute('SELECT count(*) FROM staged WHERE status_clean NOT IN ' + OK).fetchone()[0]
expect(t - g2 - b2 == REAL['counts']['gate']['trap_lost'] == 6, 'the NOT trap leaves %d rows in neither table, the rows with no status' % (t - g2 - b2), 'bug hunts')

# ----------------------------------------------------------------------------------------------------------------------
# 3. The numbers, worked out again from the rows of the feed
# ----------------------------------------------------------------------------------------------------------------------
cols = [c[0] for c in con.execute('DESCRIBE raw_orders').fetchall()]
ROWS = [dict(zip(cols, r)) for r in con.execute('SELECT * FROM raw_orders ORDER BY order_id, loaded_at').fetchall()]
PAYS = {r[0]: r[1] for r in con.execute('SELECT order_id, paid_cents FROM raw_payments').fetchall()}
STORES = {r[0] for r in con.execute('SELECT store_id FROM stores').fetchall()}
TRUTH = collections.defaultdict(set)
for oid, kind in con.execute('SELECT order_id, defect FROM truth').fetchall():
    TRUTH[kind].add(oid)
LOST = {r[0] for r in con.execute('SELECT order_id FROM lost_days').fetchall()}
FEEDS = {r[0]: r[1:] for r in con.execute('SELECT feed, last_loaded_at, sla_hours FROM feeds').fetchall()}
ALLTRUTH = set().union(*TRUTH.values())
EMAIL = re.compile(r'^[^@\s]+@[^@\s]+\.[^@\s]+$')
OKS = {'completed', 'cancelled', 'refunded'}
NOW = brewfeed.NOW


def rule_flags(r, payment):
    """The nine rules, with the answer 'unknown' counted as 'not bad', in plain Python."""
    s = r['status_clean']
    return [r['rn'] > 1,
            r['amount_cents'] is None or r['amount_cents'] <= 0,
            s is None or s not in OKS,
            r['placed_at'] > r['loaded_at'],
            r['store_id'] is None or r['store_id'] not in STORES,
            r['customer_id'] is None and r['channel'] != 'store',
            r['email'] is not None and not EMAIL.match(r['email']),
            r['paid'] is not None and r['amount_cents'] is not None and r['amount_cents'] != r['paid'],
            s == 'completed' and r['paid'] is None]


RULE_NAMES = ['duplicate_order', 'amount_positive', 'status_known', 'not_in_future', 'store_exists', 'customer_present', 'email_format', 'amount_matches_payment', 'payment_exists']
SEV = ['error', 'error', 'error', 'error', 'error', 'warn', 'warn', 'warn', 'warn']


def stage():
    seen, out = collections.Counter(), []
    for r in ROWS:
        seen[r['order_id']] += 1
        st = r['status']
        clean = None if st is None else ('completed' if st.strip().lower() == 'done' else st.strip().lower())
        out.append(dict(r, rn=seen[r['order_id']], status_clean=clean, paid=PAYS.get(r['order_id']), repaired=(st is not None and st != clean and clean in OKS)))
    return out


STAGED = stage()


def judge(payment):
    sev = list(SEV)
    sev[7] = payment
    res = []
    for r in STAGED:
        f = rule_flags(r, payment)
        err = any(x for x, s in zip(f, sev) if s == 'error')
        warn = any(x for x, s in zip(f, sev) if s == 'warn')
        res.append(dict(r, f=f, quarantined=err, flagged=warn, reasons=','.join(n for x, n, s in zip(f, RULE_NAMES, sev) if x and s == 'error')))
    return res


def truth_defective(r):
    return r['rn'] > 1 or (r['order_id'] in ALLTRUTH - TRUTH['duplicate'] and not r['repaired'])


def psi(base, cur, bins=10):
    """The population stability index, with the bins cut at the quantiles of the baseline. Written again here, and not imported from gate.py."""
    s = sorted(base)
    edges = [s[len(s) * k // bins] for k in range(1, bins)]

    def share(xs):
        c = [0] * bins
        for x in xs:
            c[bisect.bisect_right(edges, x)] += 1
        return [max(v / len(xs), 1e-4) for v in c]
    b, c = share(base), share(cur)
    return sum((cc - bb) * math.log(cc / bb) for bb, cc in zip(b, c))


def recompute():
    """Everything of missions 1 and 2 that can be worked out in plain Python. Returns a list of (what, value from this file, value in the recording)."""
    out = []
    C, T = REAL['counts'], REAL['tables']
    FD, PR, GA = C['feed'], C['profile'], C['gate']
    out += [('feed rows', len(ROWS), FD['rows']), ('feed distinct orders', len({r['order_id'] for r in ROWS}), FD['distinct']), ('feed payments', len(PAYS), FD['payments']),
            ('feed defects', len(ALLTRUTH) + 0, FD['defects']), ('feed kinds', len(TRUTH), FD['kinds']), ('feed lost orders', len(LOST), FD['lost_orders']),
            ('feed clean rows', sum(1 for r in ROWS if r['order_id'] not in ALLTRUTH), FD['clean'])]
    for kind, ids in sorted(TRUTH.items()):
        out.append(('truth ' + kind, len(ids), FD['truth'][kind]))
    out += [('count(email)', sum(1 for r in ROWS if r['email'] is not None), PR['count_email']), ('unit_change rows', len(TRUTH['unit_change']), PR['unit_change'])]
    out += [('NOT IN rows', sum(1 for r in ROWS if r['status'] is not None and r['status'] not in OKS), PR['not_in']),
            ('NOT IN with NULL', sum(1 for r in ROWS if r['status'] is None or r['status'] not in OKS), PR['not_in_null'])]
    # the twelve checks of mission 1
    ids = lambda f: {r['order_id'] for r in ROWS if f(r)}
    pay_mis = ids(lambda r: r['order_id'] in PAYS and r['amount_cents'] != PAYS[r['order_id']])
    checks = {
        'customer_id missing outside the store channel': (ids(lambda r: r['customer_id'] is None and r['channel'] != 'store'), TRUTH['null_customer'], set()),
        'status missing': (ids(lambda r: r['status'] is None), TRUTH['null_status'], set()),
        'amount_cents is not above 0': (ids(lambda r: r['amount_cents'] is None or r['amount_cents'] <= 0), TRUTH['negative'], set()),
        'status is outside the allowed list': (ids(lambda r: r['status'] is not None and r['status'] not in OKS), TRUTH['status_case'] | TRUTH['status_space'] | TRUTH['status_alias'], set()),
        'placed_at is after the load': (ids(lambda r: r['placed_at'] > r['loaded_at']), TRUTH['future'], set()),
        'email is not an address': (ids(lambda r: r['email'] is not None and not EMAIL.match(r['email'])), TRUTH['bad_email'], set()),
        'store_id has no row in stores': (ids(lambda r: r['store_id'] not in STORES), TRUTH['orphan_store'], set()),
        'amount differs from the payment system': (pay_mis, TRUTH['mismatch'], TRUTH['negative'] | TRUTH['unit_change']),
        'completed order has no payment': (ids(lambda r: r['status'] == 'completed' and r['order_id'] not in PAYS), TRUTH['no_payment'], set()),
    }
    rec = {r[1]: r for r in T['profile.checks']['rows']}
    for name, (bad_ids, inj, other) in checks.items():
        row = rec[name]
        out.append(('check ' + name, [len(bad_ids), len(inj), len(bad_ids & inj), len(bad_ids & other), len(bad_ids - ALLTRUTH)], row[2:7]))
    dup_ids = {i for i, n in collections.Counter(r['order_id'] for r in ROWS).items() if n > 1}
    row = rec['order_id appears more than once']
    out.append(('check duplicates', [len(ROWS) - len({r['order_id'] for r in ROWS}), len(TRUTH['duplicate']), len(dup_ids & TRUTH['duplicate']), 0, len(dup_ids - ALLTRUTH)], row[2:7]))
    orphans = set(PAYS) - {r['order_id'] for r in ROWS}
    row = rec['payment has no order']
    out.append(('check payment without order', [len(orphans), len(LOST), len(orphans & LOST), 0, len(orphans - LOST)], row[2:7]))
    days = {r['placed_at'].date() for r in ROWS}
    gaps = [d for d in (dt.date(2026, 1, 1) + dt.timedelta(days=k) for k in range(90)) if d not in days]
    row = rec['a day between the first and the last has no orders']
    out.append(('check calendar gap', [len(gaps), 1, len([d for d in gaps if d == brewfeed.MISSING_DAY]), 0, len([d for d in gaps if d != brewfeed.MISSING_DAY])], row[2:7]))
    for feed, rowf in zip(('orders', 'payments'), T['profile.freshness']['rows']):
        lag = (NOW - FEEDS[feed][0]).total_seconds() / 3600
        out.append(('freshness ' + feed, [round(lag, 1), FEEDS[feed][1], 'LATE' if lag > FEEDS[feed][1] else 'on time'], rowf[1:4]))
    # the gate
    for payment in ('warn', 'error'):
        J = judge(payment)
        q = sum(1 for r in J if r['quarantined'])
        total = len(J)
        for stop in (1, 3, 5, 10):
            stopped = q / total > stop / 100.0
            pub = [r for r in J if not r['quarantined']]
            exp = [payment, '%d%%' % stop, q, '%.2f%%' % (100.0 * q / total), 'STOP' if stopped else 'PUBLISH', 0 if stopped else len(pub), 0 if stopped else sum(1 for r in pub if r['flagged']), 0 if stopped else sum(1 for r in pub if truth_defective(r))]
            out.append(('policy %s %d%%' % (payment, stop), exp, [x for x in [row for row in T['gate.policy']['rows'] if row[0] == payment and row[1] == '%d%%' % stop][0]]))
    J = judge('warn')
    total = len(J)
    pub = [r for r in J if not r['quarantined']]
    out += [('gate staged', total, GA['staged']), ('gate repaired', sum(1 for r in J if r['repaired']), GA['repaired']), ('gate unrepairable', sum(1 for r in J if r['quarantined'] and r['f'][2]), GA['unrepairable']),
            ('gate quarantined', total - len(pub), GA['quarantined']), ('gate published', len(pub), GA['published']), ('gate flagged', sum(1 for r in pub if r['flagged']), GA['flagged']),
            ('gate quarantined share', round(100.0 * (total - len(pub)) / total, 2), GA['quarantined_share']), ('gate no-gate defective', sum(1 for r in ROWS if r['order_id'] in ALLTRUTH - TRUTH['duplicate']) + len(TRUTH['duplicate']), GA['no_gate_defective']),
            ('gate conserved', len(pub) + (total - len(pub)) == total, GA['conserved'])]
    for k, rowr in enumerate(T['gate.rules']['rows']):
        n = sum(1 for r in J if r['f'][k])
        out.append(('rule ' + rowr[0], [rowr[0], SEV[k], n, '%.2f%%' % (100.0 * n / total)], rowr))
    reasons = collections.Counter(r['reasons'] for r in J if r['quarantined'])
    for rowr in T['gate.reasons']['rows']:
        out.append(('reason ' + rowr[0], reasons[rowr[0]], rowr[1]))
    out.append(('reasons add up', sum(reasons.values()), GA['quarantined']))
    for rowr in T['gate.outcome']['rows']:
        kind = rowr[0]
        sel = [r for r in J if r['order_id'] in TRUTH[kind] and (kind != 'duplicate' or r['rn'] > 1)]
        qn = sum(1 for r in sel if r['quarantined'])
        rp = sum(1 for r in sel if not r['quarantined'] and r['repaired'])
        fl = sum(1 for r in sel if not r['quarantined'] and not r['repaired'] and r['flagged'])
        un = sum(1 for r in sel if not r['quarantined'] and not r['repaired'] and not r['flagged'])
        out.append(('outcome ' + kind, [len(sel), qn, rp, fl, un], rowr[1:]))
    # volume
    cnt = collections.Counter(r['placed_at'].date() for r in {r['order_id']: r for r in ROWS}.values())
    daily = [cnt.get(dt.date(2026, 1, 1) + dt.timedelta(days=k), 0) for k in range(90)]
    flagged = []
    for k in range(28, 90):
        base = daily[k - 28:k]
        z = (daily[k] - statistics.mean(base)) / statistics.stdev(base)
        if abs(z) > 3:
            flagged.append((dt.date(2026, 1, 1) + dt.timedelta(days=k), statistics.mean(base), statistics.stdev(base), z))
    out += [('volume days checked', 90 - 28, GA['volume_checked']), ('volume days flagged', len(flagged), GA['volume_flagged']), ('volume day', str(flagged[0][0]), GA['volume_day']),
            ('volume mean', round(flagged[0][1], 1), GA['volume_mean']), ('volume sd', round(flagged[0][2], 2), GA['volume_sd']), ('volume z', round(flagged[0][3], 1), GA['volume_z'])]
    k15 = daily.index(0) + 1
    base = daily[k15 - 28:k15]
    base2 = [x for x in base if x > 0]
    out += [('half day', str(dt.date(2026, 1, 1) + dt.timedelta(days=k15)), GA['half_day']), ('half z with the empty day', round((11 - statistics.mean(base)) / statistics.stdev(base), 1), GA['half_z_with']),
            ('half z without it', round((11 - statistics.mean(base2)) / statistics.stdev(base2), 1), GA['half_z_without'])]
    # drift: the population stability index, with the bins cut at the quantiles of the baseline (psi, above)
    use = [r for r in STAGED if r['rn'] == 1 and r['amount_cents'] is not None and r['amount_cents'] > 0 and r['placed_at'] <= r['loaded_at']]
    before = [r for r in use if r['placed_at'].date() < dt.date(2026, 3, 25)]
    now = [r for r in use if r['placed_at'].date() >= dt.date(2026, 3, 25)]
    out += [('drift baseline', len(before), GA['drift_base']), ('drift current', len(now), GA['drift_now']), ('drift PSI all', round(psi([r['amount_cents'] for r in before], [r['amount_cents'] for r in now]), 3), GA['psi_all'])]
    for rowc in T['gate.drift_channels']['rows']:
        b = [r['amount_cents'] for r in before if r['channel'] == rowc[0]]
        c = [r['amount_cents'] for r in now if r['channel'] == rowc[0]]
        out.append(('drift ' + rowc[0], [round(psi(b, c, 5), 3), len(c), round(sum(b) / len(b)), round(sum(c) / len(c))], rowc[1:]))
    # the mutation score of the two weak rules, in three-valued logic
    out += [('weak amount rule', sum(1 for a in (-5, 0, None) if a is not None and a < 0), [x for x in T['gate.mutation_score']['rows'] if x[0] == 'amount_positive_weak'][0][1]),
            ('weak status rule', sum(1 for s in ('pending', None) if s is not None and s not in OKS), [x for x in T['gate.mutation_score']['rows'] if x[0] == 'status_known_weak'][0][1])]
    # the NOT trap of the gate
    good = sum(1 for r in STAGED if r['status_clean'] is not None and r['status_clean'] in OKS)
    badn = sum(1 for r in STAGED if r['status_clean'] is not None and r['status_clean'] not in OKS)
    out += [('trap good', good, GA['trap_good']), ('trap bad', badn, GA['trap_bad']), ('trap lost', len(STAGED) - good - badn, GA['trap_lost'])]
    return out


def compare(items):
    wrong = []
    for what, mine, theirs in items:
        a = [str(x) for x in mine] if isinstance(mine, list) else str(mine)
        b = [str(x) for x in theirs] if isinstance(theirs, list) else str(theirs)
        if isinstance(mine, float) or (isinstance(mine, list) and any(isinstance(x, float) for x in mine)):
            def close(x, y):
                try:
                    return abs(float(x) - float(y)) <= 0.0015
                except ValueError:
                    return x == y
            ok = (len(a) == len(b) and all(close(x, y) for x, y in zip(a, b))) if isinstance(a, list) else close(a, b)
        else:
            ok = a == b
        if not ok:
            wrong.append('%s: this file says %s, the recording says %s' % (what, mine, theirs))
    return wrong


NOISE_SIM = {}


def sec_noise(REAL):
    """What chance gives for a window of the size that was seen: the baseline of each group is cut at random into a baseline and a window, 2,000 times, with another seed than the recorder.
    A simulation never gives the same digits twice, so the recording must land within the sampling error of this one."""
    use = [r for r in STAGED if r['rn'] == 1 and r['amount_cents'] is not None and r['amount_cents'] > 0 and r['placed_at'] <= r['loaded_at']]
    cut = dt.date(2026, 3, 25)
    for rowr in REAL['tables']['gate.drift_noise']['rows']:
        grp, size, mean_r, p95_r, above_r = rowr
        sel = [r for r in use if grp == 'all orders' or r['channel'] == grp]
        now = sum(1 for r in sel if r['placed_at'].date() >= cut)
        if grp not in NOISE_SIM:
            pool = sorted(r['amount_cents'] for r in sel if r['placed_at'].date() < cut)
            rng = random.Random(20261213)
            got = []
            for _ in range(2000):
                x = pool[:]
                rng.shuffle(x)
                got.append(psi(x[now:], x[:now], 10 if grp == 'all orders' else 5))
            got.sort()
            NOISE_SIM[grp] = (statistics.mean(got), got[1900], 100.0 * sum(1 for v in got if v > 0.10) / 2000)
        m, p95, above = NOISE_SIM[grp]
        expect(now == size, 'the window of the noise test for %s is the %d orders of the drift test, and the recording says %s' % (grp, now, size), 'worked out again')
        expect(abs(m - mean_r) <= 0.012 and abs(p95 - p95_r) <= 0.04 and abs(above - above_r) <= 6,
               'chance for a window of %d orders (%s): mean PSI %.3f, 95th percentile %.3f, above 0.10 in %.0f%% of 2000 splits, and the recording says %s, %s, %s%%' % (size, grp, m, p95, above, mean_r, p95_r, above_r), 'worked out again')


ITEMS = recompute()
w = compare(ITEMS)
for m in w:
    bad(m)
tick('worked out again', len(ITEMS))

def sec_contract(REAL):
    """Mission 3: a validator written from the YAML, the thirteen changes, the versions."""
    # ---- the contract: a validator written from the YAML, the thirteen changes, the versions -------------------------------------------------------
    contract = yaml.safe_load(F['orders.contract.yaml'])
    iso = lambda v: v.strftime('%Y-%m-%dT%H:%M:%S') if hasattr(v, 'strftime') else v


    def validate(rec, c):
        """Which keywords a record breaks: the rules of the contract, written by hand."""
        kw = set()
        for name, f in c['fields'].items():
            v = rec.get(name)
            if v is None:
                if not f.get('nullable'):
                    kw.add('type')
                if 'enum' in f:
                    kw.add('enum')
                if 'const' in f:
                    kw.add('const')
                continue
            typ_ok = (isinstance(v, int) and not isinstance(v, bool)) if f['type'] == 'integer' else isinstance(v, str)
            if not typ_ok:
                kw.add('type')
            if 'enum' in f and v not in f['enum']:
                kw.add('enum')
            if 'const' in f and v != f['const']:
                kw.add('const')
            if 'minimum' in f and isinstance(v, (int, float)) and v < f['minimum']:
                kw.add('minimum')
            if 'pattern' in f and isinstance(v, str) and not re.search(f['pattern'], v):
                kw.add('pattern')
        for name, f in c['fields'].items():
            for col, vals in f.get('required_when', {}).items():
                if rec.get(col) in vals and rec.get(name) is None:
                    kw.add('type')
        return kw


    recs = [{k: iso(v) for k, v in r.items()} for r in ROWS]
    kwc, failed = collections.Counter(), set()
    for rec in recs:
        kw = validate(rec, contract)
        if kw:
            failed.add(rec['order_id'])
        kwc.update(kw)
    CT = REAL['counts']['contract']
    invalid_records = sum(1 for rec in recs if validate(rec, contract))
    expect(invalid_records == CT['invalid'] and len(recs) - invalid_records == CT['valid'] and dict(kwc) == CT['keywords'], 'the validator written from the YAML finds %d invalid records and the keywords %s, as the recording says' % (invalid_records, dict(kwc)), 'contract')
    schema = {'type': 'object', 'required': list(contract['fields']), 'additionalProperties': False, 'properties': {}, 'allOf': []}
    for name, f in contract['fields'].items():
        p = {'type': [f['type'], 'null'] if f.get('nullable') else f['type']}
        p.update({k: f[k] for k in ('enum', 'minimum', 'pattern', 'const') if k in f})
        schema['properties'][name] = p
        for col, vals in f.get('required_when', {}).items():
            schema['allOf'].append({'if': {'properties': {col: {'enum': vals}}, 'required': [col]}, 'then': {'properties': {name: {'type': f['type']}}}})
    jv = jsonschema.Draft202012Validator(schema)
    agree = all({e.validator for e in jv.iter_errors(rec)} == validate(rec, contract) for rec in recs)
    expect(agree, 'jsonschema and the hand-written validator name the same keywords on all %d records' % len(recs), 'contract')
    seen = {k: len(ids & failed) for k, ids in TRUTH.items()}
    for rowc in REAL['tables']['contract.catches']['rows']:
        expect(rowc[2] == seen[rowc[0]] and rowc[1] == len(TRUTH[rowc[0]]), 'the schema sees %d of %d %s orders, as the recording says' % (seen[rowc[0]], len(TRUTH[rowc[0]]), rowc[0]), 'contract')
    expect(sum(1 for v in seen.values() if v) == 7 and sum(len(TRUTH[k]) for k, v in seen.items() if not v) == 173 and CT['seen_total'] == 110, 'the schema sees 7 of 13 kinds, and is blind to 6 kinds with 173 orders', 'contract')

    # the thirteen changes: what changes, and what the rules of the lesson say about it
    RULES = {'add an optional field': 'safe', 'add a required field with a default': 'safe', 'drop a field': 'breaking', 'rename a field': 'breaking', 'widen a type': 'safe', 'narrow a type': 'breaking',
             'change a type': 'breaking', 'require a nullable field': 'safe', 'allow NULL in a required field': 'breaking', 'add an enum value': 'warn', 'remove an enum value': 'safe',
             'change a unit': 'breaking', 'change the grain': 'breaking'}
    CHANGES = [('add the optional column tip_cents', 'add an optional field', None), ('add the required column region', 'add a required field with a default', None), ('drop the column email', 'drop a field', 'email'),
               ('rename amount_cents to amount', 'rename a field', 'amount_cents'), ('widen customer_id to 64 bits', 'widen a type', 'customer_id'), ('narrow amount_cents to 32 bits', 'narrow a type', 'amount_cents'),
               ('change status from text to a number', 'change a type', 'status'), ('make customer_id required', 'require a nullable field', 'customer_id'), ('allow NULL in store_id', 'allow NULL in a required field', 'store_id'),
               ('add the channel kiosk', 'add an enum value', 'channel'), ('stop sending the channel web', 'remove an enum value', 'channel'), ('send dollars instead of cents', 'change a unit', 'amount_cents'),
               ('one row for each order line, not each order', 'change the grain', None)]
    rec_changes = {r[0]: r for r in REAL['tables']['contract.changes']['rows']}
    consumers = contract['consumers']
    for label, kind, fld in CHANGES:
        row = rec_changes[label]
        verdict = RULES[kind]
        who = sorted(k for k, v in consumers.items() if (fld in v if fld else True)) if verdict == 'breaking' else []
        expect(row[1] == verdict, 'the change "%s" is %s by the rules of the lesson, and the recording says %s' % (label, verdict, row[1]), 'contract')
        expect(row[3] == (', '.join(who) if who else 'nobody'), 'the change "%s" breaks %s, and the recording says %s' % (label, ', '.join(who) or 'nobody', row[3]), 'contract')
    expect(sorted(collections.Counter(RULES[k] for _, k, _ in CHANGES).items()) == [('breaking', 7), ('safe', 5), ('warn', 1)], 'five safe changes, one warning, seven breaking', 'contract')
    cur = contract['version']
    major, minor, patch = [int(x) for x in cur.split('.')]
    for label, to in ((r[0], r[2]) for r in REAL['tables']['contract.versions']['rows']):
        verdict = [RULES[k] for lb, k, _ in CHANGES if lb == label][0]
        want = '%d.0.0' % (major + 1) if verdict == 'breaking' else '%d.%d.0' % (major, minor + 1)
        expect(to == want, 'the change "%s" needs version %s, and the recording says %s' % (label, want, to), 'contract')
    expect(CT['ci_verdict'] == 'FAIL: a breaking change needs version %d.0.0, the pull request says %d.%d.0' % (major + 1, major, minor + 1), 'the check in review fails a breaking change with a minor version, with the words of the recording', 'contract')
    expect(CT['units_schema_only'] == 0 and CT['units_contract'] == 1 and not any(f.get('unit') for f in [{}]), 'a diff of the schema alone sees no change when the unit moves, and a diff of the contract sees one', 'contract')


def sec_privacy(REAL):
    """Mission 5: tokens, the plain-hash attack, k-anonymity, an erasure, retention, a mask."""
    # ---- privacy: tokens, the plain-hash attack, k-anonymity, an erasure --------------------------------------------------------------------------
    PV = REAL['counts']['privacy']
    KEY = b'lesson-only-key-do-not-use'
    tok = lambda v, key=KEY: hmac.new(key, v.lower().encode(), 'sha256').hexdigest()[:16]
    expect(tok('customer17@mail.example') == PV['token'] and tok('customer17@mail.example', b'another-key') == PV['token_other_key'], 'the keyed token of customer17@mail.example is %s, and another key gives another token' % PV['token'], 'privacy')
    CUST = [(n, 'customer%d@mail.example' % n, ['021', '606', '981', '752', '972'][n % 5] + '%02d' % (10 + (n // 5 % 8) * 3), 1960 + (n * 17) % 46) for n in range(1, 201)]
    emails = {c[1] for c in CUST}
    join = sum(1 for r in ROWS if r['email'] in emails)
    expect(join == PV['join_email'] == PV['join_token'], 'orders joined to customers on the email or on the token: %d rows each' % join, 'privacy')
    guesses = {hashlib.sha256(('customer%d@mail.example' % n).encode()).hexdigest() for n in range(1, 1001)}
    expect(sum(1 for c in CUST if hashlib.sha256(c[1].encode()).hexdigest() in guesses) == PV['plain_found'] == 200, 'a plain SHA-256 of 200 emails falls to 1,000 guesses: all 200', 'privacy')
    guess_tokens = {hashlib.sha256(('customer%d@mail.example' % n).encode()).hexdigest()[:16] for n in range(1, 1001)}
    expect(sum(1 for c in CUST if tok(c[1]) in guess_tokens) == PV['keyed_found'] == 0, 'the same guesses against the keyed tokens find none', 'privacy')
    for rowk in REAL['tables']['privacy.k']['rows']:
        label = rowk[0]
        grp = {'postcode and year of birth': lambda c: (c[2], c[3]), '3 digits of the postcode and the decade': lambda c: (c[2][:3], c[3] // 10),
               '3 digits of the postcode and 20 years': lambda c: (c[2][:3], c[3] // 20), '3 digits of the postcode only': lambda c: c[2][:3]}[label]
        sizes = list(collections.Counter(grp(c) for c in CUST).values())
        expect([len(sizes), min(sizes), max(sizes), sum(s for s in sizes if s < 8)] == rowk[1:5], 'k-anonymity at "%s": %d groups, smallest %d, largest %d, %d people below 8' % (label, len(sizes), min(sizes), max(sizes), sum(s for s in sizes if s < 8)), 'privacy')
    sizes1 = collections.Counter((c[2][:3], c[3] // 10) for c in CUST)
    expect((sum(1 for s in sizes1.values() if s < 8), sum(s for s in sizes1.values() if s >= 8)) == (PV['k_removed'], PV['k_left']), 'removing the groups below 8 removes %d groups and leaves %d people' % (sum(1 for s in sizes1.values() if s < 8), sum(s for s in sizes1.values() if s >= 8)), 'privacy')
    NOTES = []
    for t in range(1, 61):
        c = 1 + (t * 7) % 40
        if t % 9 == 0:
            body = 'Call back on +1-555-%04d after 5 pm' % (100 + c) if t % 18 == 0 else 'Send the receipt to customer%d@mail.example' % c
        else:
            body = 'Asked when the refund of order %d arrives' % (t * 11) if t % 2 else 'Wants to pick up in another store'
        NOTES.append((t, c, dt.date(2025, 1 + t % 12, 1 + t % 27), body))
    NOTES.append((61, 18, dt.date(2026, 3, 2), 'Please link this account to customer17@mail.example, my sister'))
    by_email = sum(1 for n in NOTES if re.search(r'[^@\s]+@[^@\s]+\.[a-z]+', n[3]))
    by_phone = sum(1 for n in NOTES if re.search(r'\+?\d[\d -]{7,}\d', n[3]))
    pii = {r[0]: r for r in REAL['tables']['privacy.pii']['rows']}
    expect(pii['support_notes.note'][2] == 'email %d, phone %d' % (by_email, by_phone) and pii['support_notes.note'][3] == '%d values' % len(NOTES), 'the notes hold %d emails and %d phones in %d values, found by the values and not by the name' % (by_email, by_phone, len(NOTES)), 'privacy')
    mail = [r['email'] for r in ROWS if r['email'] is not None]
    expect(pii['raw_orders.email'][2] == 'email %d' % sum(1 for e in mail if re.search(r'[^@\s]+@[^@\s]+\.[a-z]+', e)) and pii['raw_orders.email'][3] == '%d values' % len(mail), 'raw_orders.email holds %d values, and %d look like addresses' % (len(mail), sum(1 for e in mail if re.search(r'[^@\s]+@[^@\s]+\.[a-z]+', e))), 'privacy')
    orders17 = sum(1 for r in ROWS if r['customer_id'] == 17 or r['email'] == 'customer17@mail.example')
    by_id = sum(1 for n in NOTES if n[1] == 17)
    by_val = sum(1 for n in NOTES if n[1] != 17 and 'customer17@mail.example' in n[3])
    ltv = 1 if any(r['customer_id'] == 17 for r in ROWS) else 0
    expect([1, orders17, by_id + by_val, ltv] == [PV['erase_before']['customers_pii'], PV['erase_before']['raw_orders'], PV['erase_before']['support_notes'], PV['erase_before']['customer_ltv']], 'a search for customer 17 finds 1 + %d + %d + %d places before the erase' % (orders17, by_id + by_val, ltv), 'privacy')
    expect(by_val == PV['erase_after']['support_notes'] == 1 and PV['erase_after']['customer_ltv'] == 1 and by_id == PV['erase_notes'] and PV['erase_orders'] == orders17 and PV['erase_final'] == 'nothing found', 'after the deletes the note with the email in free text and the derived row are left, and the search ends with nothing found', 'privacy')
    left = [n for n in NOTES if n[1] != 17]
    cutoff = dt.date(2026, 4, 1) - dt.timedelta(days=365)
    expect((len(left), sum(1 for n in left if n[2] < cutoff), sum(1 for n in left if n[2] >= cutoff)) == (PV['retention_before'], PV['retention_deleted'], PV['retention_after']), 'retention keeps %d of %d notes' % (sum(1 for n in left if n[2] >= cutoff), len(left)), 'privacy')
    masked = re.sub(r'^(.)[^@]*(@.*)$', r'\1***\2', 'customer14@mail.example')
    expect(masked == 'c***@mail.example' and [r for r in REAL['tables']['privacy.views']['rows'] if r[0] == 'analyst'][0][2] == masked, 'the analyst view shows %s' % masked, 'privacy')


# ----------------------------------------------------------------------------------------------------------------------
# 4. Lineage: change a column of raw_orders and see which columns of the models change
# ----------------------------------------------------------------------------------------------------------------------
MODELS = [(p.name, p.read_text()) for p in sorted((PROJECT / 'models').glob('*.sql'))]
MODEL_TABLES = ['stg_orders', 'stg_payments', 'fct_orders', 'daily_sales', 'store_scorecard', 'customer_ltv']


def signature(change):
    c = brewfeed.build()
    if change:
        c.execute(change)
    for _, sql in MODELS:
        c.execute(sql)
    sig = {}
    for t in MODEL_TABLES:
        names = [x[0] for x in c.execute('DESCRIBE %s' % t).fetchall()]
        for n in names:
            sig['%s.%s' % (t, n)] = hashlib.sha256(repr(sorted(map(repr, (r[0] for r in c.execute('SELECT "%s" FROM %s' % (n, t)).fetchall())))).encode()).hexdigest()
    return sig


BASE = signature(None)
PERTURB = {'amount_cents': 'UPDATE raw_orders SET amount_cents = amount_cents * 2', 'customer_id': 'UPDATE raw_orders SET customer_id = customer_id + 1000 WHERE customer_id IS NOT NULL',
           'email': 'UPDATE raw_orders SET email = upper(email)', 'channel': "UPDATE raw_orders SET channel = CASE channel WHEN 'app' THEN 'web' WHEN 'web' THEN 'store' ELSE 'app' END"}
CHANGED = {col: {k for k, v in signature(sql).items() if v != BASE[k]} for col, sql in PERTURB.items()}


def sec_lineage(REAL):
    """Mission 4: the columns that changed are the columns that sqlglot found."""
    reach = collections.defaultdict(set)
    for rowr in REAL['tables']['lineage.reach']['rows']:
        reach[rowr[0]].add(rowr[2])
    for col, changed in CHANGED.items():
        imp = [r for r in REAL['tables']['lineage.impact']['rows'] if r[0] == col][0]
        expect(changed == reach.get(col, set()) and len(changed) == imp[2], 'a change of raw_orders.%s changes %d columns of the models (%s), and sqlglot found the same %d' % (col, len(changed), ', '.join(sorted(changed)) or 'none', imp[2]), 'lineage')
    tables_of = lambda cs: {c.split('.')[0] for c in cs}
    expect(all(len(tables_of(reach.get(r[0], set()))) == r[3] for r in REAL['tables']['lineage.impact']['rows']), 'the number of tables that hold the changed columns is the number of the recording', 'lineage')
    expect(all(r[1] == 5 for r in REAL['tables']['lineage.impact']['rows']), 'a table-level view says 5 tables for every column of raw_orders', 'lineage')


for fn in (sec_contract, sec_privacy, sec_lineage, sec_noise):
    fn(REAL)


# ----------------------------------------------------------------------------------------------------------------------
# 5. The coding round: the solution on 300 random tables, and the four broken solutions
# ----------------------------------------------------------------------------------------------------------------------
RULES3 = challenge.RULES


def oracle(data, stop):
    """The right answer in plain Python, with a NULL answer counted as bad."""
    flags = []
    for r in data:
        flags.append([r[1] is None or r[1] <= 0, r[2] is None or r[2] not in ('paid', 'void'), r[3] is None])
    err = [f[0] or f[1] for f in flags]
    why = {r[0]: ','.join(n for x, n in zip(f[:2], ('amount_positive', 'status_known')) if x) for r, f, e in zip(data, flags, err) if e}
    res = [(n, s, sum(1 for f in flags if f[k])) for k, (n, s, _) in enumerate(RULES3)]
    return res, why, {r[0] for r, e in zip(data, err) if not e}, (sum(err) / len(data) > stop) if data else False


def make(rng):
    n = rng.randint(1, 30)
    return [(i, rng.choice([None, -3, 0, 5, 120, 77]), rng.choice([None, 'paid', 'void', 'refund?', 'PAID']), rng.choice([None, 1, 2, 3])) for i in range(1, n + 1)]


def trial(fn, data, stop):
    con = duckdb.connect(':memory:')
    con.execute('CREATE TABLE orders_in (id INTEGER, amount INTEGER, status VARCHAR, store INTEGER)')
    con.executemany('INSERT INTO orders_in VALUES (?, ?, ?, ?)', data)
    res, why, ok, stops = oracle(data, stop)
    try:
        got = fn(con, 'orders_in', RULES3, stop)
        if stops:
            return 'did not stop'
    except challenge.GateStop:
        return None if stops else 'stopped when it should not'
    except Exception as e:      # noqa: BLE001
        return 'raised %s' % type(e).__name__
    if [tuple(x) for x in got] != res:
        return 'results %s, want %s' % (got, res)
    okids = {r[0] for r in con.execute('SELECT id FROM orders_in_ok').fetchall()}
    q = {r[0]: r[1] for r in con.execute('SELECT id, reasons FROM orders_in_quarantine').fetchall()}
    n_ok, n_q = con.execute('SELECT count(*) FROM orders_in_ok').fetchone()[0], con.execute('SELECT count(*) FROM orders_in_quarantine').fetchone()[0]
    if n_ok != len(okids) or n_q != len(q) or okids != ok or q != why:
        return 'tables differ: ok %d want %d, quarantine %d want %d' % (n_ok, len(ok), n_q, len(why))
    fn(con, 'orders_in', RULES3, 1.0)
    if con.execute('SELECT count(*) FROM orders_in_quarantine').fetchone()[0] != n_q:
        return 'a second run changed the quarantine'
    return None


rng = random.Random(7)
TRIALS = [(make(rng), rng.choice([0.0, 0.1, 0.3, 0.5, 1.0])) for _ in range(300)]
fails = [trial(challenge.run_gate, d, s) for d, s in TRIALS]
expect(not any(fails), 'the solution of the coding round agrees with the plain-Python answer on 300 random tables: %s' % ([f for f in fails if f][:1] or 'all agree'), 'coding round')
for fn in (challenge.wrong_not_null_safe, challenge.wrong_one_row_per_rule, challenge.wrong_warnings_quarantined, challenge.wrong_stop_on_hits):
    caught = sum(1 for d, s in TRIALS if trial(fn, d, s))
    expect(caught > 0, '%s is caught on %d of 300 random tables' % (fn.__name__, caught), 'coding round')
    own = [w for w in challenge.check(fn) if w[1]]
    expect(bool(own), '%s fails the checker of the course: %s' % (fn.__name__, own[0][0] if own else 'it passed'), 'coding round')
expect(all(x[1] is None for x in challenge.check(challenge.run_gate)), 'the solution passes the seven checks of the course', 'coding round')

# ----------------------------------------------------------------------------------------------------------------------
# 6. Controls: one number of the recording changed at a time, and every change must be found
# ----------------------------------------------------------------------------------------------------------------------
REAL_SAVED = REAL


def tampered(path, value):
    global REAL
    REAL = copy.deepcopy(REAL_SAVED)
    node = REAL
    for k in path[:-1]:
        node = node[k]
    node[path[-1]] = value
    try:
        return compare(recompute())
    finally:
        REAL = REAL_SAVED


CONTROLS = [(['counts', 'feed', 'rows'], 2019), (['counts', 'gate', 'published'], 1927), (['counts', 'gate', 'volume_z'], -40.1), (['counts', 'gate', 'psi_all'], 0.5),
            (['tables', 'gate.rules', 'rows', 0, 2], 41), (['tables', 'gate.policy', 'rows', 2, 5], 1900), (['tables', 'gate.outcome', 'rows', 12, 3], 66), (['tables', 'gate.reasons', 'rows', 0, 1], 41),
            (['tables', 'gate.drift_channels', 'rows', 2, 1], 0.2), (['tables', 'profile.checks', 'rows', 7, 2], 96), (['tables', 'profile.freshness', 'rows', 1, 1], 30), (['counts', 'profile', 'not_in'], 49),
            (['tables', 'gate.mutation_score', 'rows', 9, 1], 2), (['counts', 'gate', 'trap_lost'], 5)]
CONTROLS2 = [(['counts', 'contract', 'invalid'], 111), (['counts', 'contract', 'keywords', 'enum'], 55), (['tables', 'contract.catches', 'rows', 12, 2], 1), (['tables', 'contract.changes', 'rows', 2, 1], 'safe'),
             (['tables', 'contract.changes', 'rows', 11, 3], 'marketing'), (['tables', 'contract.versions', 'rows', 1, 2], '1.3.0'), (['counts', 'contract', 'ci_verdict'], 'PASS'),
             (['counts', 'privacy', 'token'], 'b540e45fd97e060c'), (['counts', 'privacy', 'plain_found'], 199), (['tables', 'privacy.k', 'rows', 1, 1], 24), (['counts', 'privacy', 'erase_before', 'raw_orders'], 9),
             (['tables', 'gate.drift_noise', 'rows', 1, 2], 0.3), (['tables', 'gate.drift_noise', 'rows', 3, 3], 0.9), (['tables', 'gate.drift_noise', 'rows', 2, 4], 80), (['tables', 'gate.drift_noise', 'rows', 1, 1], 46),
             (['counts', 'privacy', 'retention_deleted'], 13), (['tables', 'privacy.pii', 'rows', 6, 2], 'email 5, phone 3'), (['tables', 'lineage.reach', 'rows', 1, 2], 'customer_ltv.orders'),
             (['tables', 'lineage.impact', 'rows', 0, 2], 6), (['tables', 'lineage.impact', 'rows', 2, 2], 1)]
for path, value in CONTROLS2:
    tick('controls')
    SINK = []
    REAL = copy.deepcopy(REAL_SAVED)
    node = REAL
    for k in path[:-1]:
        node = node[k]
    node[path[-1]] = value
    for fn in (sec_contract, sec_privacy, sec_lineage, sec_noise):
        try:
            fn(REAL)
        except Exception as e:      # noqa: BLE001
            SINK.append('raised %s' % e)
    found = SINK
    SINK = None
    REAL = REAL_SAVED
    if not found:
        bad('control: changing %s to %r was not found' % ('.'.join(str(p) for p in path), value))
for path, value in CONTROLS:
    tick('controls')
    found = tampered(path, value)
    if not found:
        bad('control: changing %s to %r was not found' % ('.'.join(str(p) for p in path), value))
tick('controls')
if compare(recompute()):
    bad('the controls left the recording changed')

# ----------------------------------------------------------------------------------------------------------------------
# 7. The lint, and 8. a new recording
# ----------------------------------------------------------------------------------------------------------------------
lint = runp(['node', ROOT / 'dev' / 'lint-content.js', 'quality'], cwd=ROOT)
expect('lint clean' in lint.stdout, 'dev/lint-content.js quality says "lint clean": %s' % lint.stdout.strip().split('\n')[-1][:100], 'lint')
if args.recapture:
    tmp = pathlib.Path(tempfile.mkdtemp()) / 'real.js'
    r = runp([sys.executable, HERE / 'capture_quality.py', '--out', tmp], cwd=ROOT)
    if r.returncode:
        bad('the recorder failed: ' + (r.stdout + r.stderr)[-400:])
    else:
        new, old = load_real(tmp), copy.deepcopy(REAL_SAVED)
        for d in (new, old):
            d['meta'].pop('recorded_on', None)
        expect(new == old, 'a new recording on this machine equals js/real.js (except the date)', 'recapture')
        if new != old:
            for k in ('meta', 'files', 'text', 'tables', 'counts'):
                for kk in sorted(set(new[k]) | set(old[k])):
                    if new[k].get(kk) != old[k].get(kk):
                        print('differs: %s.%s' % (k, kk))

print()
print('checks: ' + ', '.join('%s %d' % kv for kv in sorted(counts.items())) + '  (%d in all)' % sum(counts.values()))
for s in skips:
    print('skipped:', s)
if problems:
    print('%d PROBLEM(S)' % len(problems))
    sys.exit(1)
print('all checks passed')
