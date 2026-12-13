"""The coding round of the Snowflake and dbt course: the scenario, and the checker that runs real dbt on it.

check_model(model_sql, dbt) copies a dbt project into a temporary folder, puts the model in it and runs dbt-core with
dbt-duckdb on DuckDB through three loads of raw.orders, a rerun and a full refresh. After each step it reads the table that
dbt built and compares it with a table that this file works out in plain Python, from the raw rows, with dictionaries and
no SQL. The checker never reads the SQL of the model, so any model that behaves correctly passes.

Nothing here runs on Snowflake. dbt-duckdb sends different statements than dbt-snowflake does, and Snowflake can still
reject SQL that DuckDB accepts. What this proves is the behaviour of the model: which rows it keeps, and what it leaves alone.
"""
import json
import os
import pathlib
import shutil
import subprocess
import tempfile

import duckdb

HERE = pathlib.Path(__file__).resolve().parent

COLS = ['order_id', 'order_status', 'order_total_usd', 'updated_at', 'loaded_at']

# What the loader wrote into raw.orders. It only appends. Each row is one version of an order.
LOADS = [
    # Load 1, first day. Order 2 has two versions in the first batch.
    [
        (1, 'placed', '10.00', '2026-03-01 08:00:00', '2026-03-01 09:00:00'),
        (2, 'placed', '20.00', '2026-03-01 08:05:00', '2026-03-01 09:00:01'),
        (2, 'shipped', '20.00', '2026-03-01 08:30:00', '2026-03-01 09:00:02'),
        (3, 'placed', '15.00', '2026-03-01 08:10:00', '2026-03-01 09:00:03'),
        (4, 'placed', '30.00', '2026-03-01 08:15:00', '2026-03-01 09:00:04'),
    ],
    # Load 2, second day. Order 1 has two new versions. A retry loads the old version of order 4 after its new one.
    [
        (1, 'shipped', '10.00', '2026-03-02 07:00:00', '2026-03-02 09:00:00'),
        (1, 'delivered', '10.00', '2026-03-02 08:30:00', '2026-03-02 09:00:01'),
        (4, 'shipped', '30.00', '2026-03-02 08:45:00', '2026-03-02 09:00:02'),
        (4, 'placed', '30.00', '2026-03-01 08:15:00', '2026-03-02 09:00:03'),
        (5, 'placed', '12.50', '2026-03-02 08:00:00', '2026-03-02 09:00:04'),
    ],
    # Load 3, third day. An old version of order 2 arrives late. Order 6 is new, and its time is older than anything in the table.
    [
        (2, 'placed', '20.00', '2026-03-01 08:05:00', '2026-03-03 09:00:00'),
        (6, 'placed', '7.00', '2026-03-01 07:00:00', '2026-03-03 09:00:01'),
        (3, 'cancelled', '15.00', '2026-03-03 08:00:00', '2026-03-03 09:00:02'),
    ],
]

# After run 2 the checker changes this order by hand in the table. It is in no later batch, so a run that touches only
# the orders of its batch leaves it alone, and a run that rebuilds the whole table does not.
CANARY_ORDER = 5
CANARY_STATUS = 'canary'

# The checks, in the order that they run. id, the sentence that names the check.
CHECKS = [
    ('first-build', 'The first build keeps the newest version of each order'),
    ('two-versions', 'Two versions of one order in a batch: the newest one wins, even when the older one was loaded last'),
    ('new-order', 'A new order in the second batch is added'),
    ('canary', 'An order that is not in the batch is left as it was'),
    ('late-old', 'An old version that arrives late does not replace a newer one'),
    ('late-new', 'A new order that is older than everything in the table is still added'),
    ('update', 'An ordinary update in the third batch lands'),
    ('rerun', 'A run with no new rows changes nothing'),
    ('full-refresh', 'A full refresh gives the table that the raw rows say'),
    ('config', 'The model is incremental and has a unique key'),
]

PROJECT_YML = """name: brewline_round
version: '1.0.0'
profile: brewline_round
model-paths: ["models"]
"""
PROFILES_YML = """brewline_round:
  target: dev
  outputs:
    dev:
      type: duckdb
      path: warehouse.duckdb
      schema: main
      threads: 1
config:
  send_anonymous_usage_stats: false
"""
SOURCES_YML = """version: 2
sources:
  - name: brewline
    schema: raw
    tables:
      - name: orders
"""


def find_dbt():
    return shutil.which('dbt') or str(pathlib.Path(os.sys.executable).with_name('dbt'))


def expected_table(rows):
    """The table that a correct model holds: the newest version of each order. rows are tuples of COLS, as text.
    The newest version has the largest updated_at. A tie goes to the row that was loaded last."""
    best = {}
    for r in rows:
        k = r[0]
        if k not in best or (r[3], r[4]) > (best[k][3], best[k][4]):
            best[k] = r
    return {k: best[k] for k in sorted(best)}


def _ts(v):
    return v.strftime('%Y-%m-%d %H:%M:%S') if hasattr(v, 'strftime') else str(v)


def read_table(db_path):
    """The rows of main.fct_orders as text tuples, in a stable order, with duplicates kept."""
    con = duckdb.connect(str(db_path), read_only=True)
    try:
        rows = con.execute('select order_id, order_status, cast(order_total_usd as decimal(10,2)), updated_at, loaded_at from main.fct_orders order by order_id, updated_at, loaded_at').fetchall()
    finally:
        con.close()
    return [(int(a), b, '%.2f' % float(c), _ts(d), _ts(e)) for a, b, c, d, e in rows]


def _sql(db_path, sql, params=None):
    con = duckdb.connect(str(db_path))
    try:
        con.execute(sql, params or [])
    finally:
        con.close()


def seed(db_path):
    con = duckdb.connect(str(db_path))
    try:
        con.execute('create schema raw')
        con.execute('create table raw.orders (order_id integer, order_status varchar, order_total_usd decimal(10,2), updated_at timestamp, loaded_at timestamp)')
    finally:
        con.close()


def load(db_path, rows):
    con = duckdb.connect(str(db_path))
    try:
        con.executemany('insert into raw.orders values (?, ?, ?, ?, ?)', rows)
    finally:
        con.close()


def dbt_run(project, dbt, full_refresh=False):
    """Run dbt. Returns (ok, message). The message is the line that says what went wrong, or ''."""
    cmd = [dbt, 'run', '--no-use-colors', '--project-dir', str(project), '--profiles-dir', str(project)]
    if full_refresh:
        cmd.append('--full-refresh')
    env = dict(os.environ, DBT_SEND_ANONYMOUS_USAGE_STATS='false', DO_NOT_TRACK='1')
    r = subprocess.run(cmd, capture_output=True, text=True, cwd=str(project), env=env)
    if r.returncode == 0:
        return True, ''
    lines = [ln.strip() for ln in (r.stdout + r.stderr).splitlines()]
    msg = ''
    for i, ln in enumerate(lines):
        if 'Error' in ln and ('Database' in ln or 'Compilation' in ln or 'Runtime' in ln or 'Parsing' in ln):
            msg = ' '.join(x for x in lines[i + 1:i + 4] if x)
            break
    return False, (msg or ' '.join(lines[-3:]))[:300]


def manifest_config(project):
    m = json.loads((pathlib.Path(project) / 'target' / 'manifest.json').read_text())
    node = m['nodes'].get('model.brewline_round.fct_orders')
    return (node or {}).get('config') or {}


LABEL = {'order_status': 'status', 'order_total_usd': 'total', 'updated_at': 'updated_at', 'loaded_at': 'loaded_at'}


def describe(got, want):
    """Differences between the table that dbt built (a list of rows, duplicates kept) and the table that it should hold
    (a dict by order). Returns a list of short sentences, the most telling first."""
    out = []
    by = {}
    for r in got:
        by.setdefault(r[0], []).append(r)
    for k in sorted(by):
        if len(by[k]) > 1:
            out.append('order %d is in the table %d times' % (k, len(by[k])))
    for k in sorted(want):
        if k not in by:
            out.append('order %d is missing' % k)
    for k in sorted(by):
        if k not in want:
            out.append('order %d is in the table, and no raw row has it' % k)
    for k in sorted(want):
        if k in by and len(by[k]) == 1 and by[k][0] != want[k]:
            g, w = by[k][0], want[k]
            for i, c in enumerate(COLS[1:], 1):
                if g[i] != w[i]:
                    out.append("order %d has %s '%s', and the newest version says '%s'" % (k, LABEL[c], g[i], w[i]))
                    break
    return out


def check_model(model_sql, dbt=None, keep=None):
    """Run the whole round for one model. Returns a list of {id, title, ok, said}, one for each of CHECKS."""
    dbt = dbt or find_dbt()
    tmp = pathlib.Path(tempfile.mkdtemp(prefix='round-'))
    try:
        (tmp / 'models').mkdir()
        (tmp / 'dbt_project.yml').write_text(PROJECT_YML)
        (tmp / 'profiles.yml').write_text(PROFILES_YML)
        (tmp / 'models' / 'sources.yml').write_text(SOURCES_YML)
        (tmp / 'models' / 'fct_orders.sql').write_text(model_sql)
        db = tmp / 'warehouse.duckdb'
        seed(db)
        said = {}      # check id -> list of sentences that say what is wrong
        errors = {}    # step -> dbt error text

        def step(name, full_refresh=False):
            ok, msg = dbt_run(tmp, dbt, full_refresh)
            if not ok:
                errors[name] = msg
            return ok

        def table():
            try:
                return read_table(db)
            except Exception as e:  # the table is not there
                return None

        def fail(cid, msg):
            said.setdefault(cid, []).append(msg)

        raw = []
        results = {}

        # run 1
        load(db, LOADS[0]); raw += LOADS[0]
        ok1 = step('run 1')
        t1 = table() if ok1 else None
        want1 = expected_table(raw)
        if not ok1 or t1 is None:
            fail('first-build', 'dbt stopped: ' + errors.get('run 1', 'no table'))
        else:
            for d in describe(t1, want1):
                fail('first-build', d)

        # run 2
        load(db, LOADS[1]); raw += LOADS[1]
        ok2 = step('run 2')
        t2 = table() if ok2 else None
        want2 = expected_table(raw)
        if not ok2 or t2 is None:
            for cid in ('two-versions', 'new-order'):
                fail(cid, 'dbt stopped: ' + errors.get('run 2', 'no table'))
        else:
            by2 = {}
            for r in t2:
                by2.setdefault(r[0], []).append(r)
            for k in (1, 4):
                for d in describe([r for r in t2 if r[0] == k], {k: want2[k]}):
                    fail('two-versions', d)
            for d in describe([r for r in t2 if r[0] == 5], {5: want2[5]}):
                fail('new-order', d)

        # the canary: the checker changes one order by hand, in a table that is already built
        canary_set = False
        if ok2 and t2 is not None:
            try:
                _sql(db, "update main.fct_orders set order_status = ? where order_id = ?", [CANARY_STATUS, CANARY_ORDER])
                canary_set = True
            except Exception:
                canary_set = False

        # run 3
        load(db, LOADS[2]); raw += LOADS[2]
        ok3 = step('run 3')
        t3 = table() if ok3 else None
        want3 = expected_table(raw)
        if canary_set and CANARY_ORDER in want3:
            r = want3[CANARY_ORDER]
            want3 = dict(want3)
            want3[CANARY_ORDER] = (r[0], CANARY_STATUS) + tuple(r[2:])
        if not ok3 or t3 is None:
            for cid in ('canary', 'late-old', 'late-new', 'update'):
                fail(cid, 'dbt stopped: ' + errors.get('run 3', 'no table'))
        else:
            rows5 = [r for r in t3 if r[0] == CANARY_ORDER]
            if len(rows5) != 1:
                fail('canary', 'order %d is in the table %d times' % (CANARY_ORDER, len(rows5)))
            elif rows5[0][1] != CANARY_STATUS:
                fail('canary', "order %d was rebuilt: its hand-made status '%s' is gone" % (CANARY_ORDER, CANARY_STATUS))
            for d in describe([r for r in t3 if r[0] == 2], {2: want3[2]}):
                fail('late-old', d)
            for d in describe([r for r in t3 if r[0] == 6], {6: want3[6]}):
                fail('late-new', d)
            for d in describe([r for r in t3 if r[0] == 3], {3: want3[3]}):
                fail('update', d)

        # run 4: no new rows
        ok4 = step('run 4')
        t4 = table() if ok4 else None
        if not ok4 or t4 is None:
            fail('rerun', 'dbt stopped: ' + errors.get('run 4', 'no table'))
        elif t3 is not None and t4 != t3:
            diff = [r for r in t4 if r not in t3] or t4
            fail('rerun', 'the table changed although nothing new was loaded (for example order %d)' % diff[0][0])

        # full refresh
        okf = step('full refresh', True)
        tf = table() if okf else None
        wantf = expected_table(raw)
        if not okf or tf is None:
            fail('full-refresh', 'dbt stopped: ' + errors.get('full refresh', 'no table'))
        else:
            for d in describe(tf, wantf):
                fail('full-refresh', d)

        # config, from the manifest that dbt wrote
        try:
            cfg = manifest_config(tmp)
            uk = cfg.get('unique_key')
            if cfg.get('materialized') != 'incremental':
                fail('config', "the model is materialized as '%s', not incremental" % cfg.get('materialized'))
            elif not uk:
                fail('config', 'the model has no unique_key')
        except Exception as e:
            fail('config', 'dbt wrote no manifest')

        out = []
        for cid, title in CHECKS:
            msgs = said.get(cid, [])
            out.append({'id': cid, 'title': title, 'ok': not msgs, 'said': '; '.join(msgs[:2]) + ('' if len(msgs) <= 2 else ' (and %d more)' % (len(msgs) - 2))})
        if keep:
            shutil.copytree(tmp, keep, dirs_exist_ok=True)
        return out
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def table_after_steps(model_sql, dbt=None):
    """The table after run 1, run 2, the canary and run 3, run 4 and the full refresh, for the lesson screens.
    Returns {'run 1': rows, 'run 2': rows, 'run 3': rows, 'run 4': rows, 'full refresh': rows}."""
    dbt = dbt or find_dbt()
    tmp = pathlib.Path(tempfile.mkdtemp(prefix='round-'))
    try:
        (tmp / 'models').mkdir()
        (tmp / 'dbt_project.yml').write_text(PROJECT_YML)
        (tmp / 'profiles.yml').write_text(PROFILES_YML)
        (tmp / 'models' / 'sources.yml').write_text(SOURCES_YML)
        (tmp / 'models' / 'fct_orders.sql').write_text(model_sql)
        db = tmp / 'warehouse.duckdb'
        seed(db)
        out = {}
        for i, rows in enumerate(LOADS, 1):
            load(db, rows)
            assert dbt_run(tmp, dbt)[0], 'run %d failed' % i
            out['run %d' % i] = read_table(db)
            if i == 2:
                _sql(db, "update main.fct_orders set order_status = ? where order_id = ?", [CANARY_STATUS, CANARY_ORDER])
                out['canary'] = read_table(db)
        assert dbt_run(tmp, dbt)[0], 'run 4 failed'
        out['run 4'] = read_table(db)
        assert dbt_run(tmp, dbt, True)[0], 'full refresh failed'
        out['full refresh'] = read_table(db)
        return out
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
