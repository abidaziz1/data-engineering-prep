#!/usr/bin/env python3
"""Check the code and the recorded output of the data modeling course.

 1. The files of the recording are the files of modeling/verify/project, every code screen that names such a file shows it exactly, and every command of a replay is one of the programs.
 2. Every Python snippet is parsed by Python, and every SQL snippet (code screens, bug hunts and their fixes, project files) is parsed by DuckDB. The parsers check the syntax and nothing else.
 3. All fifteen bug hunts are run in DuckDB next to their fixes: the bad snippet must show the failure that the lesson claims, with the numbers of the lesson, and the fix must not.
    Each claim is also tried on the other snippet, which must refuse it. The birthday claim of the key lesson (a million keys of 32 bits) is run as an experiment.
 4. The solution of the coding round is run on the source tables and compared with a dimension that this file works out again in plain Python. Four broken solutions must be caught.
 5. The lab data: check_widgets.js rebuilds the Brewline data from the rules in plain JavaScript and compares every count, table and printed line of the recording. Twenty-two changes to the
    recording must make it fail.
 6. The lint of the course (dev/lint-content.js).
 7. With --recapture the whole recording is made again on this machine (about 3 seconds) and compared with js/real.js. Nothing is timed. The only allowance is the date.
 8. With --browser the three labs are driven in Chromium (e2e_labs.js), and seven changes to the widget code must make that test fail.

What this cannot show: how Snowflake, BigQuery, Redshift, dbt or a lakehouse table format behave. Those screens carry the "From documentation" tag.

Run:   modeling-env/bin/python modeling/verify/verify_modeling.py [--recapture] [--browser] [--verbose]
Needs: see modeling/verify/requirements.txt (duckdb, Node 20). A check whose tool is missing says so and is skipped.
"""
import argparse
import ast
import collections
import hashlib
import itertools
import json
import pathlib
import re
import shutil
import subprocess
import sys
import tempfile

sys.dont_write_bytecode = True
HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent.parent
PROJECT = HERE / 'project'
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(PROJECT))

ap = argparse.ArgumentParser()
ap.add_argument('--recapture', action='store_true', help='record everything again on this machine and compare with js/real.js (about 3 seconds)')
ap.add_argument('--browser', action='store_true', help='also drive the three labs in Chromium (modeling/verify/e2e_labs.js) and its controls')
ap.add_argument('--verbose', '-v', action='store_true')
args = ap.parse_args()

problems, counts, skips = [], {}, []


def bad(msg):
    problems.append(msg)
    print('PROBLEM:', msg)


def tick(group, k=1):
    counts[group] = counts.get(group, 0) + k


def skipped(what, why):
    skips.append('%s: %s' % (what, why))
    print('skipped:', what, '(' + why + ')')


def expect(cond, msg, group='checks'):
    tick(group)
    if not cond:
        bad(msg)
    elif args.verbose:
        print('ok:', msg)


def control(label, refused):
    tick('controls')
    try:
        if refused():
            return
    except Exception:      # noqa: BLE001
        return
    bad('control "%s": the checker accepted a broken input' % label)


def runp(cmd, **kw):
    return subprocess.run([str(c) for c in cmd], capture_output=True, text=True, **kw)


def load_real(path):
    txt = pathlib.Path(path).read_text()
    return json.loads(txt[txt.index('LAB.real = ') + len('LAB.real = '):].rstrip().rstrip(';'))


REAL = load_real(ROOT / 'modeling' / 'js' / 'real.js')
r = runp(['node', HERE / 'dump_modeling.js'], cwd=ROOT)
if r.returncode:
    print('PROBLEM: the course does not load: ' + (r.stdout + r.stderr)[-600:])
    sys.exit(1)
DUMP = json.loads(r.stdout)
CODE = {c['id']: c for c in DUMP['code']}
BUG = {b['id']: b for b in DUMP['bugs']}
F = REAL['files']
C = REAL['counts']

# ----------------------------------------------------------------------------------------------------------------------
# 1. The files, the code screens and the commands
# ----------------------------------------------------------------------------------------------------------------------
disk = {p.name: p.read_text() for p in sorted(list(PROJECT.glob('*.py')) + list(PROJECT.glob('*.sql')))}
expect(set(disk) == set(F), 'the recording holds the files of verify/project and no others: %s' % sorted(set(disk) ^ set(F)), 'files')
for k in sorted(set(disk) & set(F)):
    expect(disk[k] == F[k], 'the recorded file %s is the file on disk' % k, 'files')
for sc in DUMP['code']:
    if sc['type'] == 'code' and sc['file'] in F:
        expect(sc['code'].rstrip('\n') == F[sc['file']].rstrip('\n'), 'code screen %s shows %s exactly as the file that ran' % (sc['id'], sc['file']), 'code screens')
shown = {sc['file'] for sc in DUMP['code'] if sc['type'] == 'code'}
expect({'grain.py', 'star.sql', 'fanout.sql', 'scd.sql', 'snapshots.sql', 'styles.sql', 'tests.sql'} <= shown, 'the lessons show the main files of the project: %s' % sorted(shown), 'code screens')
sol = CODE['m6-ch:sol']['code'].rstrip('\n')
expect(sol in F['challenge.py'], 'the solution of the coding round is a piece of challenge.py, the file that ran', 'code screens')
expect(len(DUMP['commands']) >= 7, 'the seven replays of the programs hold their commands: %d' % len(DUMP['commands']), 'commands')
for c in DUMP['commands']:
    expect(re.match(r'^python \w+\.py$', c['cmd']) is not None, 'the command of %s is "python" and a file: %s' % (c['id'], c['cmd']), 'commands')
    for f in re.findall(r'\b(\w+\.py)\b', c['cmd']):
        expect(f in F, 'the command of %s names %s, which is a file of the project' % (c['id'], f), 'commands')
for k, text in REAL['text'].items():
    first = text.split('\n')[0]
    if k != 'tool.versions':
        expect(first == 'python ' + k.split('.')[0] + '.py' and (k.split('.')[0] + '.py') in F, 'the replay %s starts with the command that ran its program: %s' % (k, first), 'commands')


# ----------------------------------------------------------------------------------------------------------------------
# 2. The syntax of every snippet
# ----------------------------------------------------------------------------------------------------------------------
def parses(text):
    for wrap in (lambda s: s, lambda s: 'def f():\n' + '\n'.join('    ' + l for l in s.split('\n'))):
        try:
            ast.parse(wrap(text))
            return True
        except SyntaxError:
            continue
    return False


try:
    import duckdb
    DUCK = True
except ImportError:
    DUCK = False
    skipped('everything that runs DuckDB', 'duckdb is not installed')

if DUCK:
    parser = duckdb.connect(':memory:')

    def sql_parses(text):
        try:
            return len(parser.extract_statements(text)) > 0
        except Exception:      # noqa: BLE001
            return False

for c in DUMP['code']:
    if c['lang'] == 'python':
        expect(parses(c['code']), 'the Python snippet %s parses' % c['id'], 'python snippets parsed')
    elif c['lang'] == 'sql' and DUCK:
        expect(sql_parses(c['code']), 'the SQL snippet %s parses in DuckDB' % c['id'], 'sql snippets parsed')
for k, text in F.items():
    if k.endswith('.py'):
        expect(parses(text), 'the project file %s parses' % k, 'python snippets parsed')
    elif DUCK:
        expect(sql_parses(text), 'the project file %s parses in DuckDB' % k, 'sql snippets parsed')
for label, text in [('a missing colon', 'for x in range(3)\n    print(x)'), ('an unclosed bracket', 'rows = [(1, 2)'), ('a bad indent', 'def f():\nreturn 1')]:
    control('Python with ' + label + ' is refused by the parser', lambda text=text: not parses(text))
if DUCK:
    for label, text in [('a misspelled keyword', 'SELEC 1'), ('a missing table', 'SELECT a, b FROM'), ('an unclosed bracket', 'SELECT sum(a FROM t'), ('a join with no condition keyword', 'SELECT * FROM a JOIN b WHERE a.x = b.x ON')]:
        control('SQL with ' + label + ' is refused by the parser', lambda text=text: not sql_parses(text))

# ----------------------------------------------------------------------------------------------------------------------
# 3. The bug hunts, run in DuckDB
# ----------------------------------------------------------------------------------------------------------------------
if DUCK:
    import brewlib

    SC = brewlib.statements('scd.sql')
    SN = brewlib.statements('snapshots.sql')
    FA = brewlib.statements('fanout.sql')
    TE = brewlib.statements('tests.sql')

    def hunt(bid, bad_ok, fix_ok, run):
        b = BUG[bid]
        bad_res, fix_res = run(b['code']), run(b['fix'])
        expect(bad_ok(bad_res), 'bug hunt %s: the bad snippet shows the failure of the lesson: %s' % (bid, str(bad_res)[:200]), 'bug hunts run')
        expect(fix_ok(fix_res), 'bug hunt %s: the fix works: %s' % (bid, str(fix_res)[:200]), 'bug hunts run')
        control('bug hunt %s: the claim about the failure refuses the fix' % bid, lambda: not bad_ok(fix_res))
        control('bug hunt %s: the claim about the fix refuses the bad snippet' % bid, lambda: not fix_ok(bad_res))

    G = C['grain']
    src = brewlib.connect()
    ORDERS = src.execute('SELECT count(*) FROM orders').fetchone()[0]
    LINES = src.execute('SELECT count(*) FROM order_lines').fetchone()[0]
    TRUE_TOTAL = src.execute('SELECT sum(order_total_cents) FROM orders').fetchone()[0]
    GUESTS = src.execute('SELECT count(*) FROM orders WHERE customer_id IS NULL').fetchone()[0]
    expect((ORDERS, LINES, TRUE_TOTAL) == (G['orders'], G['lines'], G['sum_orders']), 'the source tables of the check are the ones that the recording ran on: %s' % [(ORDERS, LINES, TRUE_TOTAL)], 'bug hunts run')

    # m1: grain
    hunt('m1-bug', lambda r: r == (LINES, TRUE_TOTAL) and r[0] != ORDERS, lambda r: r == (ORDERS, TRUE_TOTAL), lambda sql: brewlib.connect().execute(sql).fetchone())
    hunt('m1-bug2', lambda r: round(r[0]) == G['avg_of_avgs'] and G['avg_of_avgs'] != G['avg_order'], lambda r: round(r[0]) == G['avg_order'], lambda sql: brewlib.connect().execute(sql).fetchone())
    hunt('m1-bug3', lambda r: sum(x[1] for x in r) == ORDERS - GUESTS and 'unknown' not in {x[0] for x in r},
         lambda r: sum(x[1] for x in r) == ORDERS and dict(r).get('unknown') == GUESTS == C['star']['guest_orders'], lambda sql: brewlib.connect().execute(sql).fetchall())

    # m2: joins that count too much
    F2 = C['fanout']

    def fan(sql):
        con = brewlib.connect()
        con.execute(FA['promo_bridge'])
        return con.execute(sql).fetchall()
    hunt('m2-bug', lambda r: sum(x[1] for x in r) == F2['join_total'] != TRUE_TOTAL, lambda r: sum(x[1] for x in r) == TRUE_TOTAL, fan)
    hunt('m2-bug2', lambda r: r == [(F2['chasm_sales'], F2['chasm_refunds'])], lambda r: r == [(F2['pre_sales'], F2['pre_refunds'])] and F2['pre_refunds'] == F2['true_refunds'], fan)
    roll = lambda r: (dict(r).get(None), sum(x[1] for x in r if x[0] is not None))
    hunt('m2-bug3', lambda r: roll(r)[0] == roll(r)[1] == F2['promo_sum'] and F2['promo_sum'] > F2['promo_orders_total'],
         lambda r: roll(r)[0] == roll(r)[1] == F2['promo_orders_total'] == F2['promo_weighted_sum'], fan)

    # m3: history
    S3 = C['scd']

    def hist(sql):
        con = brewlib.connect()
        con.execute(SC['dim_customer_2'])
        con.execute(SC['order_days'])
        return con.execute(sql).fetchall()
    hunt('m3-bug', lambda r: (sum(x[1] for x in r), sum(x[2] for x in r)) == (S3['between_total'], S3['orders_total'] + 23),
         lambda r: (sum(x[1] for x in r), sum(x[2] for x in r)) == (S3['gross_total'], S3['orders_total']), hist)
    hunt('m3-bug2', lambda r: (dict((x[0], x[2]) for x in r)['gold'], sum(x[1] for x in r)) == (200, S3['nodates_total']),
         lambda r: (dict((x[0], x[2]) for x in r)['gold'], sum(x[1] for x in r)) == (62, S3['gross_total']), hist)

    def keys(sql):
        """Build the dimension from the versions, let one older row for customer 3 arrive, build again, and count the keys that moved."""
        out = []
        for extra in (False, True):
            con = brewlib.connect()
            if extra:
                con.execute("INSERT INTO customer_tier_log VALUES (3, 'bronze', DATE '2025-06-01')")
            con.execute("""CREATE TABLE customer_versions AS SELECT customer_id, tier, changed_on AS valid_from,
                           coalesce(lead(changed_on) OVER (PARTITION BY customer_id ORDER BY changed_on), DATE '9999-12-31') AS valid_to FROM customer_tier_log""")
            con.execute(sql)
            out.append(dict(con.execute("SELECT customer_id || '|' || valid_from, customer_key FROM dim_customer").fetchall()))
        before, after = out
        return sum(1 for k, v in before.items() if after[k] != v), len(before)
    hunt('m3-bug3', lambda r: r == (S3['unstable_changed'], S3['unstable_total']), lambda r: r == (S3['stable_changed'], S3['unstable_total']) and S3['stable_changed'] == 0, keys)

    # m4: facts over time
    S4 = C['snapshots']

    def snap(sql):
        con = brewlib.connect()
        con.execute(SN['stock_moves'])
        con.execute(SN['fact_inventory_daily'])
        return con.execute(sql).fetchall()
    hunt('m4-bug', lambda r: r == [(S4['sum_30'],)] and S4['sum_30'] > 10 * S4['last'], lambda r: r == [(S4['last'],)] and S4['avg'] < S4['sum_30'], snap)

    def load(sql):
        con = brewlib.connect()
        con.execute(SN['order_events'])
        con.execute(SN['lifecycle_load_1'])
        before = {r[0]: r for r in con.execute('SELECT * FROM fact_order_lifecycle').fetchall()}
        con.execute(sql)
        after = con.execute('SELECT * FROM fact_order_lifecycle').fetchall()
        dup = con.execute('SELECT count(*) FROM (SELECT order_id FROM fact_order_lifecycle GROUP BY 1 HAVING count(*) > 1)').fetchone()[0]
        return len(after), dup, sum(1 for r in after if r[0] in before and before[r[0]] != r)
    hunt('m4-bug2', lambda r: r[:2] == (S4['insert_rows'], S4['insert_dups']), lambda r: r == (S4['load2'][0], 0, S4['changed_in_place']) and r[2] == S4['insert_dups'], load)

    def days(sql):
        return dict(brewlib.connect().execute(sql).fetchall())
    d1 = __import__('datetime').date(2026, 2, 1)
    hunt('m4-bug3', lambda r: r[d1] == S4['feb1_utc'] and '$%.2f' % (r[d1] / 100) == '$834.90', lambda r: r[d1] == S4['feb1_local'] and '$%.2f' % (r[d1] / 100) == '$897.50', days)
    tzn = brewlib.connect().execute("SELECT count(*) FROM orders o JOIN stores s USING (store_id) WHERE CAST(o.placed_at AS DATE) <> local_date(o.placed_at, s.tz)").fetchone()[0]
    la = brewlib.connect().execute("SELECT count(*) FILTER (WHERE CAST(o.placed_at AS DATE) <> local_date(o.placed_at, s.tz)), count(*) FROM orders o JOIN stores s USING (store_id) WHERE s.tz = 'America/Los_Angeles'").fetchone()
    expect(tzn == S4['tz_diff'] == 210 and la == (106, 400), 'bug hunt m4-bug3: 210 of 2,000 orders and 106 of 400 in Los Angeles fall on another day: %s %s' % (tzn, la), 'bug hunts run')

    # m5: styles and tests
    T5 = C['tests']

    def star_model(*steps):
        con = brewlib.connect('star.sql')
        for s in steps:
            con.execute(s)
        return con
    GIFT = "DELETE FROM dim_product WHERE sku = 'CAR'"
    hunt('m5-bug', lambda r: sum(x[1] for x in r) == T5['inner'] and 'no product' not in {x[0] for x in r}, lambda r: sum(x[1] for x in r) == T5['left'] == T5['source'] and 'no product' in {x[0] for x in r},
         lambda sql: star_model(GIFT).execute(sql).fetchall())
    orphans = len(star_model(GIFT).execute(TE['orphan_product']).fetchall())
    expect(orphans == 417 and 'orphan_product (417 bad rows)' in REAL['tables']['tests.cases']['rows'][2][1], 'bug hunt m5-bug: the orphan test returns the 417 fact rows of the gift card: %d' % orphans, 'bug hunts run')
    DOUBLE = 'INSERT INTO fact_sales SELECT * FROM fact_sales WHERE order_id <= 100'

    def grain_test(sql):
        return len(star_model().execute(sql).fetchall()), len(star_model(DOUBLE).execute(sql).fetchall())
    hunt('m5-bug2', lambda r: r[0] == G['lines_repeat_order'] > 0, lambda r: r == (0, T5['double_rows']), grain_test)

    def gross_test(sql):
        return star_model(DOUBLE).execute(sql).fetchall()
    hunt('m5-bug3', lambda r: r == [], lambda r: len(r) == 1 and r[0][0] - r[0][1] == T5['double_cents'], gross_test)

    # the birthday claim of the key lesson: a million keys of 8 hexadecimal characters
    seen = collections.Counter(hashlib.md5(str(i).encode()).hexdigest()[:8] for i in range(1000000))
    pairs = sum(n * (n - 1) // 2 for n in seen.values())
    expect(abs(pairs - 116) <= 3 * 116 ** 0.5, 'a million keys of the first 8 characters of md5 gave %d pairs with the same key, and the lesson says about 116 (three standard deviations: 84 to 148)' % pairs, 'bug hunts run')
    control('the birthday experiment refuses a lesson that says 1,000 pairs', lambda: abs(pairs - 1000) > 3 * 1000 ** 0.5)

    # ----------------------------------------------------------------------------------------------------------------------
    # 4. The coding round
    # ----------------------------------------------------------------------------------------------------------------------
    import datetime
    import challenge

    def want(log):
        """The dimension that the log must give, worked out again here: one version for each change of the tier, ended where the next one starts."""
        out = set()
        rows = sorted(set(log), key=lambda r: (r[0], r[2]))
        for cid, grp in itertools.groupby(rows, key=lambda r: r[0]):
            seq = []
            for _, tier, day in grp:
                if not seq or seq[-1][0] != tier:
                    seq.append((tier, day))
            for i, (tier, day) in enumerate(seq):
                out.add((cid, tier, day, seq[i + 1][1] if i + 1 < len(seq) else datetime.date(9999, 12, 31), i + 1 == len(seq)))
        return out

    def dimension(con):
        return con.execute('SELECT customer_id, tier, valid_from, valid_to, is_current FROM dim_customer_scd').fetchall()

    def log_of(con, extra=()):
        return [tuple(r) for r in con.execute('SELECT customer_id, tier, changed_on FROM customer_tier_log').fetchall()] + [tuple(r) for r in extra]

    def solve(text, batch=None):
        """Run a solution text on a fresh database: build, apply the batch, apply it again. Returns the dimension rows after each step and the log."""
        ns = {}
        exec(text, ns)            # noqa: S102 - the solution of the lesson, on a throwaway in-memory database
        con = brewlib.connect()
        con.execute(ns['BUILD'])
        steps = [dimension(con)]
        con.execute(batch or challenge.BATCH)
        incoming = [tuple(r) for r in con.execute('SELECT * FROM incoming').fetchall()]
        for _ in range(2):
            for s in ns['APPLY']:
                con.execute(s)
            steps.append(dimension(con))
        return steps, log_of(con, incoming)

    steps, log = solve(sol)
    base_log = log_of(brewlib.connect())
    expect(set(steps[0]) == want(base_log) and len(steps[0]) == len(set(steps[0])), 'the solution builds the dimension that Python worked out from the log: %d versions' % len(steps[0]), 'coding round')
    expect(set(steps[1]) == want(log) and len(steps[1]) == len(set(steps[1])), 'the solution applies the batch to the dimension that Python worked out: %d versions' % len(steps[1]), 'coding round')
    expect(sorted(steps[2]) == sorted(steps[1]), 'the solution applied twice leaves the dimension as it was after the first time', 'coding round')
    expect((len(steps[0]), len(steps[1])) == (C['challenge']['build_versions'], C['challenge']['apply_to']), 'the solution gives the counts of the recording', 'coding round')
    expect(want(log) == challenge.expected(log), 'the checker of the course and this file agree on the dimension of the batch', 'coding round')
    both = [(1, 'a', datetime.date(2026, 1, 1)), (1, 'a', datetime.date(2026, 1, 1)), (1, 'a', datetime.date(2026, 1, 5)), (1, 'b', datetime.date(2026, 1, 9)), (2, 'x', datetime.date(2026, 1, 2))]
    expect(want(both) == challenge.expected(both), 'the checker of the course and this file agree on a log with a repeat and a row that keeps the tier', 'coding round')
    expect(len(want(both)) == 3, 'that log gives three versions: a from 1 January to 9 January, b from 9 January, and x', 'coding round')
    for label, old, new in [('a solution that never ends the old version', ', is_current = false', ''), ('a solution that does not remove an exact repeat', 'SELECT DISTINCT i.customer_id', 'SELECT i.customer_id'),
                            ('a solution that makes a version of a change that keeps the tier', 'i.tier <> d.tier AND ', ''),
                            ('a solution that inserts the new version as not current', "DATE '9999-12-31', true FROM changes", "DATE '9999-12-31', false FROM changes")]:
        wrong = sol.replace(old, new)
        expect(wrong != sol, 'the control "%s" changes the solution' % label, 'coding round')

        def caught(wrong=wrong):
            s2, l2 = solve(wrong)
            return set(s2[1]) != want(l2) or len(s2[1]) != len(set(s2[1]))
        control(label + ' is caught by the dimension that Python worked out', caught)
    # the follow-up of the lesson: two changes of one customer in one batch, with close and insert
    two, log2 = solve(sol, challenge.TWO)
    cur51 = [r for r in two[1] if r[0] == 51 and r[4]]
    expect(len(cur51) == 2 == C['challenge']['two_current'] and set(two[1]) != want(log2), 'two changes of customer 51 in one batch leave two current versions with the close-and-insert solution, as the lesson says', 'coding round')
    con3 = brewlib.connect()
    con3.execute(challenge.BUILD)
    con3.execute(challenge.TWO)
    for s in challenge.REBUILD:
        con3.execute(s)
    c51 = [r for r in dimension(con3) if r[0] == 51]
    expect(len(c51) == 3 and sum(1 for r in c51 if r[4]) == 1 and set(dimension(con3)) == want(log_of(con3)), 'the rebuild of the customer from the log gives 3 versions and 1 current, and the whole dimension is the one that Python worked out', 'coding round')

# ----------------------------------------------------------------------------------------------------------------------
# 5. The lab data, and controls for its checker
# ----------------------------------------------------------------------------------------------------------------------


def widget_checker(real=None):
    env = None
    if real is not None:
        p = pathlib.Path(tempfile.mkdtemp(prefix='modeling-control-')) / 'real.js'
        p.write_text('window.LAB = window.LAB || {};\nLAB.real = ' + json.dumps(real) + ';\n')
        import os
        env = dict(os.environ, MODELING_REAL_JS=str(p))
    return runp(['node', HERE / 'check_widgets.js'], cwd=ROOT, env=env)


r = widget_checker()
m = re.search(r'(\d+) checks passed', r.stdout)
expect(r.returncode == 0 and m, 'check_widgets.js passes: ' + r.stdout.strip()[-200:], 'lab checks')
tick('lab data checks', int(m.group(1)) if m else 0)


def mut(fn):
    d = json.loads(json.dumps(REAL))
    fn(d)
    return d


def cell(d, table, row, col, v):
    d['tables'][table]['rows'][row][col] = v


def bump(d, sec, key, by=1):
    d['counts'][sec][key] += by


MUTATIONS = [
    ('a count of 5,001 lines', lambda d: bump(d, 'grain', 'lines')),
    ('customers that add up to 571', lambda d: bump(d, 'grain', 'customers_summed')),
    ('a join total with one cent too much', lambda d: bump(d, 'fanout', 'join_total')),
    ('refunds with one cent too little', lambda d: bump(d, 'fanout', 'chasm_refunds', -1)),
    ('weighted promotions with one cent too much', lambda d: bump(d, 'fanout', 'promo_weighted_sum')),
    ('a BETWEEN total with one cent too much', lambda d: bump(d, 'scd', 'between_total')),
    ('63 gold orders for the tier on the day of the order', lambda d: cell(d, 'scd.type2', 1, 2, 63)),
    ('a join with no date that has one cent too much for bronze', lambda d: cell(d, 'scd.nodates', 0, 1, d['tables']['scd.nodates']['rows'][0][1] + 1)),
    ('another key for the first version of customer 10', lambda d: cell(d, 'scd.customer10', 0, 0, 'f622aa32')),
    ('61 stale fact rows', lambda d: d['counts']['scd'].__setitem__('late_stale', 61)),
    ('61 order keys twice after a plain INSERT', lambda d: d['counts']['snapshots'].__setitem__('insert_dups', 61)),
    ('122 hours from placed to delivered', lambda d: d['counts']['snapshots'].__setitem__('hours_avg', 122)),
    ('52 Chicago orders on another day', lambda d: cell(d, 'snapshots.tz', 0, 2, 52)),
    ('a rename that changes 997 rows of the big table', lambda d: d['counts']['styles'].__setitem__('rename_obt', 997)),
    ('a vault question with 2 joins', lambda d: d['counts']['styles'].__setitem__('vault_joins', 2)),
    ('a double load with 249 bad rows', lambda d: cell(d, 'tests.cases', 1, 1, d['tables']['tests.cases']['rows'][1][1].replace('250', '249'))),
    ('an inner join with one cent too much', lambda d: bump(d, 'tests', 'inner')),
    ('a broken solution that passes', lambda d: cell(d, 'challenge.controls', 1, 1, 'pass')),
    ('a printed line that says 61 instead of 62', lambda d: d['text'].__setitem__('snapshots.run', d['text']['snapshots.run'].replace('62 order keys appear twice', '61 order keys appear twice'))),
    ('a replay that lost its command', lambda d: d['text'].__setitem__('grain.run', '\n'.join(d['text']['grain.run'].split('\n')[1:]))),
    ('a table that lost a row', lambda d: d['tables']['star.fact']['rows'].pop()),
    ('a version of DuckDB that is not a version', lambda d: d['meta'].__setitem__('duckdb', 'abc')),
]
for label, fn in MUTATIONS:
    data = mut(fn)
    control(label + ': the widget checker fails', lambda data=data: widget_checker(data).returncode != 0)

# ----------------------------------------------------------------------------------------------------------------------
# 6. The lint
# ----------------------------------------------------------------------------------------------------------------------
r = runp(['node', ROOT / 'dev' / 'lint-content.js', 'modeling'], cwd=ROOT)
expect(r.returncode == 0 and 'lint clean' in r.stdout, 'the lint of the course is clean: ' + r.stdout.strip()[-200:], 'lint runs')


# ----------------------------------------------------------------------------------------------------------------------
# 7. The recording made again, and compared
# ----------------------------------------------------------------------------------------------------------------------
def flatten(real):
    out = {}
    for kind in ('meta', 'counts', 'tables', 'text', 'files'):
        for k, v in real[kind].items():
            out[kind + ':' + k] = v
    return out


def differing(a, b):
    fa, fb = flatten(a), flatten(b)
    out = []

    def walk(x, y, p, key):
        if isinstance(x, dict) and isinstance(y, dict):
            return [key + p] if set(x) != set(y) else sum((walk(x[k], y[k], p + '.' + k, key) for k in x), [])
        if isinstance(x, list) and isinstance(y, list):
            return [key + p] if len(x) != len(y) else sum((walk(u, v, p + '[%d]' % i, key) for i, (u, v) in enumerate(zip(x, y))), [])
        return [] if x == y else [key + p]

    for k in sorted(set(fa) | set(fb)):
        if k == 'meta:recorded_on':
            continue
        out += [k] if (k not in fa or k not in fb) else walk(fa[k], fb[k], '', k)
    return out


if not args.recapture:
    skipped('recapture', 'run with --recapture (about 3 seconds, needs duckdb)')
elif not DUCK:
    skipped('recapture', 'no duckdb')
else:
    tmp = pathlib.Path(tempfile.mkdtemp(prefix='modeling-recapture-')) / 'real.js'
    r = runp([sys.executable, HERE / 'capture_modeling.py', '--out', tmp])
    if r.returncode or not tmp.exists():
        bad('capture_modeling.py failed: ' + (r.stdout + r.stderr)[-800:])
    else:
        again = load_real(tmp)
        diff = differing(REAL, again)
        tick('recaptured items', len(flatten(again)))
        for k in diff:
            bad('the recapture differs from js/real.js in %s' % k)
        print('recapture: %d items, %d differ' % (len(flatten(again)), len(diff)))
        ch = mut(lambda d: d['counts']['grain'].__setitem__('orders', 2001))
        control('a recording with one number changed, given to the comparison', lambda: differing(REAL, ch) == ['counts:grain.orders'])
        ch = mut(lambda d: d['text'].__setitem__('scd.run', d['text']['scd.run'].replace('262 of 264', '261 of 264')))
        control('a recording with one number changed in a printed text, given to the comparison', lambda: differing(REAL, ch) == ['text:scd.run'])
        ch = mut(lambda d: d['tables']['scd.type2']['rows'][1].__setitem__(2, 63))
        control('a recording with one cell of a table changed, given to the comparison', lambda: differing(REAL, ch) == ['tables:scd.type2.rows[1][2]'])
        ch = mut(lambda d: d['meta'].__setitem__('recorded_on', '2030-01-01'))
        expect(differing(REAL, ch) == [], 'another date is inside the allowance', 'recapture allowances')
    shutil.rmtree(tmp.parent, ignore_errors=True)


# ----------------------------------------------------------------------------------------------------------------------
# 8. The labs in a browser, and controls for that test
# ----------------------------------------------------------------------------------------------------------------------
def labs_e2e(script_):
    r_ = runp(['node', script_], cwd=script_.parent.parent.parent)
    return r_, re.search(r'(\d+) lab checks passed', r_.stdout)


if not args.browser:
    skipped('the labs in a browser', 'run with --browser (needs Playwright and Chromium)')
else:
    r, m = labs_e2e(HERE / 'e2e_labs.js')
    expect(r.returncode == 0 and m, 'e2e_labs.js passes: ' + (r.stdout + r.stderr).strip()[-300:], 'browser lab tests')
    tick('browser lab checks', int(m.group(1)) if m else 0)
    W = 'modeling/js/widgets.js'
    BROWSER = [
        ('the grain lab draws the bar against half of the lines', W, "bar('rows against the order lines', c.rows, C.lines,", "bar('rows against the order lines', c.rows, C.lines / 2,"),
        ('the grain lab colours every bar as good', W, "n(c.rows) + ' of ' + n(C.lines), c.kind === 'good' ? 'good' : '')", "n(c.rows) + ' of ' + n(C.lines), 'good')"),
        ('the fan-out lab shows the weighted promotions as the promotions added up', W, "[n(F.promo_sum), 'promotions added up', 'bad']", "[n(F.promo_weighted_sum), 'promotions added up', 'bad']"),
        ('the fan-out lab draws the true refunds from the sales', W, "['refunds, the true value', F.true_refunds, 'good']", "['refunds, the true value', F.pre_sales, 'good']"),
        ('the history lab opens on type 1', W, "A.local.sl || (A.local.sl = { k: 1 })", "A.local.sl || (A.local.sl = { k: 0 })"),
        ('the history lab gives BETWEEN the total of the right join', W, "total: S.between_total, kind: 'bad'", "total: S.type2_total, kind: 'bad'"),
        ('the history lab does not mark the rows of a join that counts too much', W, "return diff !== 0 && c.kind === 'bad' ? 'dup' : '';", "return '';"),
    ]
    for label, rel, old, new in BROWSER:
        copy = pathlib.Path(tempfile.mkdtemp(prefix='modeling-mutation-'))
        for part in ('shared', 'modeling'):
            shutil.copytree(ROOT / part, copy / part, ignore=shutil.ignore_patterns('__pycache__', '.cache', 'node_modules', '.git'))
        target = copy / rel
        src_text = target.read_text()
        if src_text.count(old) != 1:
            bad('control cannot be set up: "%s" is not in %s exactly once (%d)' % (old[:70], rel, src_text.count(old)))
            shutil.rmtree(copy, ignore_errors=True)
            continue
        target.write_text(src_text.replace(old, new))
        r2, _ = labs_e2e(copy / 'modeling' / 'verify' / 'e2e_labs.js')
        control('the lab test fails when ' + label, lambda r2=r2: r2.returncode != 0)
        shutil.rmtree(copy, ignore_errors=True)

print()
print('checked: ' + ', '.join('%d %s' % (v, k) for k, v in sorted(counts.items())))
for sk in skips:
    print('skipped: ' + sk)
if problems:
    print('%d PROBLEM(S)' % len(problems))
    sys.exit(1)
print('verify_modeling: all checks passed')
