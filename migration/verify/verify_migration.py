#!/usr/bin/env python3
"""Check the code and the recorded output of the data migration course, with code that is not the code of the recording.

 1. The files of the recording are the files of migration/verify/project, every code screen shows a piece of the file that it names, and every command of a replay is one of the programs.
 2. Every Python file is parsed by Python, the mapping by PyYAML, every SQL snippet of the lessons and every expression of the mapping by DuckDB.
 3. BrewDesk writes its files again (legacy.py is the made-up source system, so it runs as it is). They are read in plain Python (csv, Decimal, zoneinfo), and the load is worked out again from the
    rules of the mapping: the ledger, the three tables and every count of mission 1 and 2. migrate.py then loads the same files, and its tables and ledger must equal the ones worked out here, row for row.
 4. The checks of mission 3 are worked out again: the four checks, the nine bad targets and the matrix of what each check sees, the bucket diff, the false alarms, the restarts.
 5. The change feed of mission 4 is applied again with dictionaries: the naive way, three rounds with a watermark, the rounds in the order 3, 1, 2, the same without the watermark, the dual run.
 6. The drift of mission 5: the changed extracts are made again, the extract check and the load are worked out again.
 7. The bug hunts: the code that a lesson calls wrong is run as it is on the files of BrewDesk, and so is its fix. The numbers of the lesson must come out.
 8. The coding round: the solution is run on 300 random tables and compared with a plain-Python answer, and the wrong solutions must each be caught on some table and fail the checker.
 9. The numbers that the lessons write by hand: the transfer arithmetic, a few facts about DuckDB, and a scan of the text for every number that the recording does not hold.
10. Every table, count and text that this file worked out is compared with the recording, and five quick programs are run again and compared with their replays. Then the controls: one value of the
    recording is changed at a time (a cell, a count, a text, a row more or less, a key removed), and this file must find every change.
11. The lint of the course (dev/lint-content.js).
12. With --recapture the whole recording is made again on this machine and compared with js/real.js. The only allowance is the date.

What this cannot show: how AWS DMS, Azure Database Migration Service, Datastream, Fivetran, Airbyte, Qlik Replicate, GoldenGate, Debezium or data-diff behave, or what a real cloud warehouse does.
Those screens carry the "From documentation" tag.

Run:   migration-env/bin/python migration/verify/verify_migration.py [--recapture] [--verbose]
Needs: see migration/verify/requirements.txt (duckdb, PyYAML, tzdata) and Node 20 or newer for the lint and the dump. A check whose tool is missing says so and stops.
Setup: python3 -m venv migration-env && migration-env/bin/pip install -r migration/verify/requirements.txt
"""
import argparse
import ast
import bisect
import collections
import contextlib
import copy
import csv
import datetime as dt
import hashlib
import io
import itertools
import json
import os
import pathlib
import random
import re
import shutil
import subprocess
import sys
import tempfile
import time
from decimal import Decimal, InvalidOperation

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
T0 = time.time()


def stage(name):
    if args.verbose:
        print('--- %s (%.1f s)' % (name, time.time() - T0))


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
    env = dict(os.environ, PYTHONDONTWRITEBYTECODE='1', PYTHONUTF8='1')
    return subprocess.run([str(c) for c in cmd], capture_output=True, text=True, env=env, **kw)


try:
    import duckdb
    import yaml
    from zoneinfo import ZoneInfo
    import challenge
    BERLIN, UTC = ZoneInfo('Europe/Berlin'), dt.timezone.utc
except Exception as e:        # noqa: BLE001
    print('PROBLEM: a tool is missing: %s. Install migration/verify/requirements.txt.' % e)
    sys.exit(1)

REAL = load_real(ROOT / 'migration' / 'js' / 'real.js')
r = runp(['node', HERE / 'dump_migration.js'], cwd=ROOT)
if r.returncode:
    print('PROBLEM: the course does not load: ' + (r.stdout + r.stderr)[-600:])
    sys.exit(1)
DUMP = json.loads(r.stdout)
F = REAL['files']
PY = [sys.executable, '-X', 'utf8']

# ----------------------------------------------------------------------------------------------------------------------
# 1. The files, the code screens and the commands
# ----------------------------------------------------------------------------------------------------------------------
stage('1. The files, the code screens and the commands')
disk = {p.name: p.read_text() for p in sorted(list(PROJECT.glob('*.py')) + list(PROJECT.glob('*.yaml')))}
expect(set(disk) == set(F), 'the recording holds the files of verify/project and no others: %s' % sorted(set(disk) ^ set(F)), 'files')
for k in sorted(set(disk) & set(F)):
    expect(disk[k] == F[k], 'the recorded file %s is the file on disk' % k, 'files')
shown = set()
for sc in DUMP['code']:
    if sc['type'] == 'code' and sc['file'] in F:
        shown.add(sc['file'])
        expect(sc['code'].rstrip('\n') in F[sc['file']], 'code screen %s shows a piece of %s that ran' % (sc['id'], sc['file']), 'code screens')
expect({'migrate.py', 'mapping.yaml', 'reconcile.py', 'cutover.py'} <= shown, 'the lessons show the main files of the project: %s' % sorted(shown), 'code screens')
sol = [c for c in DUMP['code'] if c['id'] == 'm6-ch:sol'][0]['code'].rstrip('\n')
expect(sol in F['challenge.py'], 'the solution of the coding round is a piece of challenge.py, the file that ran', 'code screens')
r = runp(PY + [PROJECT / 'migrate.py', '--show-sql', 'orders'], cwd=PROJECT)
shown_sql = [c for c in DUMP['code'] if c['id'] == 'm2-code-sql'][0]['code'].rstrip('\n')
expect(r.returncode == 0 and r.stdout.rstrip('\n') == shown_sql and REAL['text']['migrate.sql'].split('\n', 1)[1].rstrip('\n') == shown_sql, 'the SQL of the screen "what the mapping writes" is the SQL that migrate.py --show-sql orders prints', 'code screens')
FLAGS = set(re.findall(r"add_argument\('(--[\w-]+)'", F['migrate.py']))
for c in DUMP['commands']:
    ok = re.match(r'^(python (\w+\.py)( .*)?|cat \w+\.txt|head -\d+ \w+\.dat)$', c['cmd']) is not None
    expect(ok, 'the command of %s is a program of the project or cat/head of an extract file: %s' % (c['id'], c['cmd']), 'commands')
    for f in re.findall(r'\b(\w+\.py)\b', c['cmd']):
        expect(f in F, 'the command of %s names %s, which is a file of the project' % (c['id'], f), 'commands')
    if c['cmd'].startswith('python migrate.py'):
        expect(all(x in FLAGS for x in re.findall(r'(--[\w-]+)', c['cmd'])), 'the flags of the command of %s exist in migrate.py: %s' % (c['id'], c['cmd']), 'commands')
PROGRAM = {'challenge': 'challenge.py', 'check': 'migrate.py', 'cutover': 'cutover.py', 'drift': 'drift.py', 'faults': 'faults.py', 'legacy': 'legacy.py', 'matrix': 'matrix.py', 'migrate': 'migrate.py',
           'reconcile': 'reconcile.py', 'restart': 'migrate.py', 'traps': 'traps.py'}
for k, text in REAL['text'].items():
    stem = k.split('.')[0]
    if stem in PROGRAM and not k.endswith(('.head', '.tail', '.report')):
        first = text.split('\n')[0]
        expect(first.startswith('python ' + PROGRAM[stem]), 'the replay %s starts with the command of its program: %s' % (k, first), 'commands')
cmds = {c['cmd'] for c in DUMP['commands']}
for k, text in REAL['text'].items():
    if k.startswith(('check.', 'migrate.run', 'restart.')) and not k.endswith('.tail'):
        first = text.split('\n')[0]
        expect(first in cmds, 'the recorded command %s is a command that a terminal scene of the lessons shows' % first, 'commands')

# ----------------------------------------------------------------------------------------------------------------------
# 2. Syntax
# ----------------------------------------------------------------------------------------------------------------------
stage('2. Syntax')
for name, text in F.items():
    if name.endswith('.py'):
        try:
            ast.parse(text)
            tick('syntax')
        except SyntaxError as e:
            bad('%s does not parse: %s' % (name, e))
SPEC = yaml.safe_load(F['mapping.yaml'])
expect(isinstance(SPEC, dict) and set(SPEC['tables']) == {'customers', 'orders', 'order_lines'} and SPEC['version'] == 3, 'mapping.yaml is YAML with the three tables and version 3', 'syntax')
for sc in DUMP['code']:
    if sc['lang'] == 'python' and sc['type'] in ('bug', 'fix', 'starter') and sc['file'] not in F:
        try:
            ast.parse(sc['code'])
            tick('syntax')
        except SyntaxError as e:
            bad('the Python of %s does not parse: %s' % (sc['id'], e))


def duck_parse(sql):
    """Parse only: the statements of the lessons use :name for a parameter, which DuckDB reads as $name."""
    return duckdb.extract_statements(re.sub(r'(?<![\w:]):([A-Za-z_]\w*)', 'NULL', sql))


for sc in DUMP['code']:
    if sc['lang'] == 'sql':
        try:
            duck_parse(sc['code'])
            tick('syntax')
        except Exception as e:      # noqa: BLE001
            bad('the SQL of %s does not parse in DuckDB: %s' % (sc['id'], str(e)[:200]))
for name, t in SPEC['tables'].items():
    for c in t['columns']:
        try:
            duck_parse('SELECT ' + c['expr'].replace('{', '').replace('}', ''))
            tick('syntax')
        except Exception as e:      # noqa: BLE001
            bad('the expression of %s.%s does not parse in DuckDB: %s' % (name, c['name'], str(e)[:160]))

# ----------------------------------------------------------------------------------------------------------------------
# 3. BrewDesk writes its files again, and the load is worked out again from them
# ----------------------------------------------------------------------------------------------------------------------
stage('3. BrewDesk writes its files again, and the load is worked out again from them')
WORK = pathlib.Path(tempfile.mkdtemp(prefix='migration-verify-'))
OUT = WORK / 'out'
r = runp(PY + [PROJECT / 'legacy.py', OUT], cwd=WORK)
if r.returncode:
    print('PROBLEM: legacy.py failed: ' + (r.stdout + r.stderr)[-500:])
    sys.exit(1)
EX = OUT / 'extract'
TRUTH = json.loads((OUT / 'truth.json').read_text())


def read_dat(path):
    """A file of BrewDesk as rows of text. Latin-1, a pipe between the fields, quotes around a field that holds a pipe or a line break."""
    raw = pathlib.Path(path).read_bytes().decode('latin-1')
    rows = list(csv.reader(io.StringIO(raw, newline=''), delimiter='|', quotechar='"'))
    return rows[0], rows[1:]


def dicts(head, rows):
    return [dict(zip(head, r)) for r in rows if len(r) == len(head)]


def files_of(folder):
    return {t: dicts(*read_dat(pathlib.Path(folder) / (t + '.dat'))) for t in ('customers', 'orders', 'order_lines')}


FILES = files_of(EX)
HEADERS = {t: read_dat(EX / (t + '.dat'))[0] for t in FILES}
expect(all(HEADERS[t] == SPEC['tables'][t]['header'] for t in FILES), 'the headers of the files are the headers that the mapping lists', 'worked out again')

# ---- the rules, written again --------------------------------------------------------------------------------------------------------
TZ, WIN = SPEC['timezone'], tuple(dt.datetime.fromisoformat(SPEC['repeated_hour'][k]) for k in ('from', 'to'))
FIRST, SIZE = SPEC['batches']['first_order'], SPEC['batches']['size']
STATUS = {'A': 'completed', 'S': 'cancelled', 'O': 'open', 'R': 'refunded'}
CUST_COLS = ['customer_id', 'name', 'city', 'created_on', 'email', 'credit_limit', 'is_active']
ORDER_COLS = ['order_id', 'customer_id', 'store_code', 'ordered_at', 'status', 'total', 'note']
LINE_COLS = ['order_id', 'line_no', 'sku', 'qty', 'unit_price']
for t, mine in (('customers', CUST_COLS), ('orders', ORDER_COLS), ('order_lines', LINE_COLS)):
    expect([c['name'] for c in SPEC['tables'][t]['columns']] == mine, 'mapping.yaml lists the columns of %s in the order that this verifier loads them' % t, 'worked out again')
status_expr = [c for c in SPEC['tables']['orders']['columns'] if c['name'] == 'status'][0]['expr']
expect(dict(re.findall(r"WHEN '(\w)' THEN '(\w+)'", status_expr)) == STATUS, 'the status codes of mapping.yaml are the ones that this verifier maps', 'worked out again')
expect(TZ == 'Europe/Berlin' and WIN == (dt.datetime(2025, 10, 26, 2), dt.datetime(2025, 10, 26, 3)) and (FIRST, SIZE) == (100001, 500), 'the mapping names Europe/Berlin, the repeated hour of 26 October 2025 and batches of 500 from 100001', 'worked out again')


def p_int(s):
    try:
        return int(s.strip())
    except ValueError:
        return None


def p_money(s):
    """'1.234,50' is 1234.50: the dot groups thousands, the comma starts the cents. None when it is not a number that fits DECIMAL(10,2)."""
    try:
        d = Decimal(s.replace('.', '').replace(',', '.'))
    except InvalidOperation:
        return None
    if not d.is_finite():
        return None
    d = d.quantize(Decimal('0.01'))
    return d if abs(d) < Decimal(10) ** 8 else None


def p_money_naive(s):
    """The fault of amount_naive: only the comma becomes a dot. '1.234,50' becomes '1.234.50', which is not a number."""
    try:
        d = Decimal(s.replace(',', '.'))
    except InvalidOperation:
        return None
    if not d.is_finite():
        return None
    d = d.quantize(Decimal('0.01'))
    return d if abs(d) < Decimal(10) ** 8 else None


def p_ts(s, fmt='%d.%m.%Y %H:%M:%S'):
    try:
        return dt.datetime.strptime(s, fmt)
    except ValueError:
        return None


def to_utc(local, second):
    """Berlin time to UTC. In the hour that happened twice, the first run is UTC+2 and the second run UTC+1."""
    if WIN[0] <= local < WIN[1]:
        return local - dt.timedelta(hours=1 if second else 2)
    return local.replace(tzinfo=BERLIN).astimezone(UTC).replace(tzinfo=None)


def second_pass(rows):
    """{order number: True when the order belongs to the second run of the repeated hour}. A time that is earlier than a time before it, by order number, starts the second run."""
    inside = sorted(((p_int(r['ORD_NO']), p_ts(r['ORD_TS'])) for r in rows if p_ts(r['ORD_TS']) is not None and WIN[0] <= p_ts(r['ORD_TS']) < WIN[1]), key=lambda x: x[0])
    out, top, back = {}, None, False
    for no, t in inside:
        back = back or (top is not None and t < top)
        top = t if top is None else max(top, t)
        out[no] = back
    return out


def customer_cols(r, fault=None):
    created = None if r['CREATED'] == '00.00.0000' else p_ts(r['CREATED'], '%d.%m.%Y')
    raw = r['EMAIL'].strip(' ')
    if fault == 'email_empty':
        email = raw.lower()
    else:
        email = None if raw in ('', 'N/A') else raw.lower()
    limit = (p_money_naive if fault == 'amount_naive' else p_money)(r['CREDIT_LIMIT'])
    cid = p_int(r['CUST_NO'])
    active = {'J': True, 'N': False}.get(r['ACTIVE'])
    vals = [cid, r['NAME'] if fault == 'no_trim' else r['NAME'].strip(' '), r['CITY'] if fault == 'no_trim' else r['CITY'].strip(' '), created.date() if created else None, email, limit, active]
    badf = [cid is None, False, False, created is None and r['CREATED'] != '00.00.0000', False, limit is None and fault != 'amount_naive', active is None]
    return vals, badf


def order_cols(r, second, fault=None):
    no, cust = p_int(r['ORD_NO']), p_int(r['CUST_NO'])
    local = p_ts(r['ORD_TS'])
    if fault == 'date_fallback':
        local = p_ts(r['ORD_TS'], '%m.%d.%Y %H:%M:%S') or local
    at = None if local is None else (local if fault == 'local_as_utc' else to_utc(local, second))
    status = 'cancelled' if (fault == 'status_map' and r['STATUS'] == 'R') else STATUS.get(r['STATUS'])
    total = (p_money_naive if fault == 'amount_naive' else p_money)(r['TOTAL'])
    note = r['NOTE'].strip(' ') or None
    vals = [no, cust, r['STORE'] if fault == 'no_trim' else r['STORE'].strip(' '), at, status, total, note]
    badf = [no is None, cust is None, False, at is None, status is None, total is None and fault != 'amount_naive', False]
    return vals, badf


def line_cols(r, fault=None):
    no, ln, qty = p_int(r['ORD_NO']), p_int(r['LINE']), p_int(r['QTY'])
    price = (p_money_naive if fault == 'amount_naive' else p_money)(r['PRICE'])
    vals = [no, ln, r['SKU'].strip(' '), qty, price]
    badf = [no is None, ln is None, False, qty is None, price is None and fault != 'amount_naive']
    return vals, badf


def batch_of(no):
    return 1 if no < FIRST else (no - FIRST) // SIZE + 1


def load(files, fault=None):
    """The three tables and the ledger, from the rows of text and the rules of the mapping. A fault is one change of one rule."""
    ledger, tables = [], {'customer': [], 'orders': [], 'order_line': []}
    cust_ids = set()
    for i, r in enumerate(files['customers'], start=1):
        vals, badf = customer_cols(r, fault)
        why = next(('cannot read ' + n for n, b in zip(CUST_COLS, badf) if b), None)
        ledger.append(('customers', i, vals[0], 0, 'rejected' if why else 'loaded', why))
        if not why:
            tables['customer'].append(tuple(vals))
            cust_ids.add(vals[0])
    rows = files['orders']
    second = second_pass(rows)
    newest = {}
    for i, r in enumerate(rows, start=1):
        k = (p_ts(r['UPD_TS']) or dt.datetime.min, i)           # a time that cannot be read ranks last, and of two equal times the later row wins
        no = p_int(r['ORD_NO'])
        if no not in newest or k > newest[no][0]:
            newest[no] = (k, i)
    for i, r in enumerate(rows, start=1):
        no = p_int(r['ORD_NO'])
        if newest[no][1] != i:
            disp, why = 'duplicate', 'an older copy of the same key'
        elif r['DEL'] == 'J':
            disp, why = 'filtered', 'deleted in BrewDesk'
        else:
            vals, badf = order_cols(r, second.get(no, False), fault)
            why = next(('cannot read ' + n for n, b in zip(ORDER_COLS, badf) if b), None)
            if why is None and vals[1] not in cust_ids:
                why = 'unknown customer'
            disp = 'rejected' if why else 'loaded'
            if not why:
                tables['orders'].append(tuple(vals))
        ledger.append(('orders', i, no, batch_of(no), disp, why))
    fate = collections.defaultdict(set)
    for tbl, i, key, b, disp, why in ledger:
        if tbl == 'orders':
            fate[key].add(disp)
    for i, r in enumerate(files['order_lines'], start=1):
        vals, badf = line_cols(r, fault)
        no = vals[0]
        why = next(('cannot read ' + n for n, b in zip(LINE_COLS, badf) if b), None)
        disp = 'rejected'
        if why is None and no not in fate:
            why = 'no order with this number'
        elif why is None and 'filtered' in fate[no]:
            why, disp = 'its order was deleted in BrewDesk', 'filtered'
        elif why is None and 'rejected' in fate[no]:
            why = 'its order was rejected'
        if why is None:
            disp = 'loaded'
            tables['order_line'].append(tuple(vals))
        ledger.append(('order_lines', i, no, batch_of(no) if no is not None else None, disp, why))
    tables['ledger'] = ledger
    return tables


GOOD = load(FILES)

# ---- migrate.py loads the same files: its tables and its ledger must be the ones worked out here -----------------------------------------
r = runp(PY + [PROJECT / 'migrate.py', '--extract', EX, '--db', OUT / 'target.duckdb'], cwd=WORK)
expect(r.returncode == 0, 'migrate.py loads the extract that legacy.py wrote, exit code %d' % r.returncode, 'program against model')
body = REAL['text']['migrate.run'].split('\n', 1)[1].rstrip('\n')
expect('\n'.join(l.rstrip() for l in r.stdout.rstrip('\n').split('\n')) == body, 'migrate.py prints what the recording of the run holds, line for line', 'program against model')
con = duckdb.connect(str(OUT / 'target.duckdb'), read_only=True)
for t in ('customer', 'orders', 'order_line'):
    got = con.execute('SELECT * FROM %s' % t).fetchall()
    expect(sorted(got, key=repr) == sorted(GOOD[t], key=repr), 'the table %s of migrate.py has the %d rows that were worked out from the files, row for row' % (t, len(GOOD[t])), 'program against model')
led = con.execute('SELECT tbl, src_row, src_key, batch, disposition, reason FROM migration_ledger').fetchall()
expect(sorted(led, key=repr) == sorted(GOOD['ledger'], key=repr), 'the ledger of migrate.py has the %d rows that were worked out from the files, row for row' % len(GOOD['ledger']), 'program against model')
expect(all(TRUTH['instants'][str(o[0])] == str(o[3]) for o in GOOD['orders']), 'every loaded order is at the UTC instant that BrewDesk wrote (truth.json), including the six orders of the hour that happened twice', 'program against model')
expect(len(TRUTH['instants']) == 3000 and len(GOOD['orders']) + sum(1 for x in GOOD['ledger'] if x[0] == 'orders' and x[4] != 'loaded') == 3011, 'the orders of the file are the 3,000 numbers of truth.json and 11 older copies', 'program against model')

# ---- what the files hold, counted without the load and without truth.json --------------------------------------------------------------
LATEST = {no: FILES['orders'][i - 1] for tbl, i, no, b, disp, why in GOOD['ledger'] if tbl == 'orders' and disp != 'duplicate'}
LINES_OF = collections.defaultdict(list)
for r in FILES['order_lines']:
    LINES_OF[p_int(r['ORD_NO'])].append(r)
by_no = collections.defaultdict(list)
for r in FILES['orders']:
    by_no[p_int(r['ORD_NO'])].append(r)


def planted_from_files():
    cust_ids = {p_int(r['CUST_NO']) for r in FILES['customers']}
    mism = 0
    for no, r in LATEST.items():
        ls = LINES_OF.get(no, [])
        if r['DEL'] != 'J' and ls and all(p_int(x['QTY']) is not None for x in ls) and p_money(r['TOTAL']) != sum(p_int(x['QTY']) * p_money(x['PRICE']) for x in ls):
            mism += 1
    k = {'dup_exact': sum(1 for v in by_no.values() if len(v) == 2 and v[0] == v[1]), 'dup_conflict': sum(1 for v in by_no.values() if len(v) == 2 and v[0] != v[1]),
         'cust_unpadded': sum(1 for r in LATEST.values() if len(r['CUST_NO']) != 6), 'cust_orphan': sum(1 for r in LATEST.values() if p_int(r['CUST_NO']) not in cust_ids),
         'status_unknown': sum(1 for r in LATEST.values() if r['STATUS'] not in STATUS), 'note_pipe': sum(1 for r in LATEST.values() if '|' in r['NOTE']),
         'note_newline': sum(1 for r in LATEST.values() if '\n' in r['NOTE']), 'deleted': sum(1 for r in LATEST.values() if r['DEL'] == 'J'), 'total_mismatch': mism,
         'ambiguous_hour': sum(1 for r in LATEST.values() if p_ts(r['ORD_TS']) is not None and WIN[0] <= p_ts(r['ORD_TS']) < WIN[1]),
         'created_sentinel': sum(1 for r in FILES['customers'] if r['CREATED'] == '00.00.0000'), 'email_blank': sum(1 for r in FILES['customers'] if r['EMAIL'].strip() == ''),
         'email_na': sum(1 for r in FILES['customers'] if r['EMAIL'] == 'N/A'), 'qty_bad': sum(1 for r in FILES['order_lines'] if p_int(r['QTY']) is None),
         'line_orphan': sum(1 for r in FILES['order_lines'] if p_int(r['ORD_NO']) not in by_no)}
    return k


PLANTED = planted_from_files()
tr = collections.Counter()
for table in ('customers', 'orders', 'lines'):
    for v in TRUTH[table].values():
        tr.update(v if isinstance(v, list) else [v])
expect(dict(tr) == PLANTED, 'truth.json lists the kinds that the files show: %s' % sorted(PLANTED.items()), 'worked out again')

# ----------------------------------------------------------------------------------------------------------------------
# M holds what this file worked out. pairs() puts each of its values next to the same value of the recording, and the controls use pairs() on copies of the recording.
# ----------------------------------------------------------------------------------------------------------------------
M = {'counts': {}, 'tables': {}, 'text': {}, 'notes': {}}
latin = lambda p: pathlib.Path(p).read_bytes().decode('latin-1')            # noqa: E731
CH_HEAD, CH_ROWS = read_dat(OUT / 'changes.dat')
CHANGES = dicts(CH_HEAD, CH_ROWS)
orders_text = latin(EX / 'orders.dat')
REPORT = (OUT / 'report_legacy.txt').read_text()

# ---- the files: sizes, the control file, the kinds of problems -----------------------------------------------------------------------
M['counts']['legacy'] = {'customers': len(FILES['customers']), 'orders_rows': len(FILES['orders']), 'lines': len(FILES['order_lines']), 'changes': len(CHANGES), 'planted': PLANTED, 'kinds': len(PLANTED), 'defects': sum(PLANTED.values())}
M['counts']['extract'] = {'orders_bytes': len((EX / 'orders.dat').read_bytes()), 'lines_bytes': len((EX / 'order_lines.dat').read_bytes()), 'customers_bytes': len((EX / 'customers.dat').read_bytes()), 'physical_lines': orders_text.count('\n'),
                          'files': sorted(p.name for p in EX.iterdir()), 'run1_files': sorted(p.name for p in (OUT / 'extract_run1').iterdir()), 'report_days': len(REPORT.splitlines()) - 1}
M['text']['extract.control'] = latin(EX / 'control.txt').strip('\n')
for name in ('customers', 'orders', 'order_lines'):
    M['text']['extract.%s.head' % name] = '\n'.join(latin(EX / (name + '.dat')).split('\n')[:4])
M['text']['extract.orders.quoted'] = '\n'.join(re.findall(r'^[^\n]*"Hafer\|Soja"[^\n]*$', orders_text, re.M)[:1] + re.findall(r'^[^\n]*"Zeile 1\nZeile 2"[^\n]*$', orders_text, re.M)[:1])
M['text']['legacy.report'] = REPORT.strip('\n')
M['text']['legacy.run'] = '\n'.join(['python legacy.py', 'files: customers.dat %d rows | orders.dat %d rows | order_lines.dat %d rows | changes.dat %d events' % (len(FILES['customers']), len(FILES['orders']), len(FILES['order_lines']), len(CHANGES))]
                                    + ['planted: %s | %d' % kv for kv in sorted(PLANTED.items())] + ['kinds: %d' % len(PLANTED)])
control = dict(l.split(' ', 1) for l in M['text']['extract.control'].split('\n')[1:])
expect(control['customers'] == 'rows=%d sum_credit_limit=%s' % (len(FILES['customers']), sum(p_money(r['CREDIT_LIMIT']) for r in FILES['customers'])), 'control.txt says the rows and the sum of the credit limits that the file holds', 'worked out again')
expect(control['orders'] == 'rows=%d sum_total=%s' % (len(FILES['orders']), sum(p_money(r['TOTAL']) for r in FILES['orders'])) and control['order_lines'] == 'rows=%d' % len(FILES['order_lines']), 'control.txt says the rows and the sum of the totals that the file holds', 'worked out again')

# ---- the first export, cut off by a full disk -----------------------------------------------------------------------------------------
h1, rows1 = read_dat(OUT / 'extract_run1' / 'orders.dat')
full1 = [r for r in rows1 if len(r) == len(h1)]
M['counts']['check'] = {'rows_got': len(full1), 'rows_want': len(FILES['orders']), 'sum_got': str(sum(p_money(r[5]) for r in full1)), 'sum_want': str(sum(p_money(r['TOTAL']) for r in FILES['orders'])),
                        'fields_got': len(rows1[-1]), 'fields_want': len(h1), 'exit': 2, 'rejected_files': 1, 'exit_ok': 0, 'drift_exit': 2}
expect(len(rows1) - len(full1) == 1 and all(files_of(OUT / 'extract_run1')[t] == FILES[t] for t in ('customers', 'order_lines')), 'the first export holds customers.dat and order_lines.dat whole, and orders.dat with one line cut off', 'worked out again')

# ---- the traps of a default reading ----------------------------------------------------------------------------------------------------
raw_files = {n: (EX / n).read_bytes() for n in ('customers.dat', 'orders.dat')}
all_rows = {'customers.dat': read_dat(EX / 'customers.dat')[1], 'orders.dat': read_dat(EX / 'orders.dat')[1]}
first_high = {n: next(i for i, l in enumerate(b.split(b'\n'), start=1) if any(c > 127 for c in l)) for n, b in raw_files.items()}
high_rows = {n: sum(1 for r in rows if any(ord(ch) > 127 for f in r for ch in f)) for n, rows in all_rows.items()}
physical = orders_text.split('\n')[1:-1]
low = [r for r in FILES['orders'] if int(r['ORD_TS'][:2]) <= 12]
swapped = [r for r in low if r['ORD_TS'][:2] != r['ORD_TS'][3:5]]
cust_nos = {r['CUST_NO'] for r in FILES['customers']}
first_big = next(r['ORD_TS'] for r in FILES['orders'] if int(r['ORD_TS'][:2]) > 12)
first_swapped = min(swapped, key=lambda r: int(r['ORD_NO']))
window_rows = sorted((r for r in FILES['orders'] if p_ts(r['ORD_TS']) is not None and WIN[0] <= p_ts(r['ORD_TS']) < WIN[1]), key=lambda r: int(r['ORD_NO']))
con0 = duckdb.connect()
con0.execute("SET TimeZone = 'UTC'")


def duck_text(ts):
    return con0.execute("SELECT strftime((TIMESTAMP '%s' AT TIME ZONE 'Europe/Berlin') AT TIME ZONE 'UTC', '%%H:%%M:%%S')" % ts).fetchone()[0]


def fold(local, k):
    return dt.datetime.strptime(local, '%d.%m.%Y %H:%M:%S').replace(tzinfo=BERLIN, fold=k).astimezone(UTC)


hour_rows = []
for r in window_rows:
    iso = p_ts(r['ORD_TS']).strftime('%Y-%m-%d %H:%M:%S')
    hour_rows.append([int(r['ORD_NO']), r['ORD_TS'][11:], duck_text(iso), fold(r['ORD_TS'], 0).strftime('%H:%M:%S'), TRUTH['instants'][r['ORD_NO']][11:]])
M['tables']['traps.hour'] = hour_rows
sentinel = sum(1 for r in FILES['customers'] if r['CREATED'] == '00.00.0000')
dec_example = next(r['TOTAL'] for r in sorted(FILES['orders'], key=lambda r: int(r['ORD_NO'])) if '.' in r['TOTAL'])
cut = lambda s: Decimal(s.replace(',', '')).quantize(Decimal('0.01'))            # noqa: E731  (the trap: remove the comma and nothing else)
M['counts']['traps'] = {
    'latin1': {n: len(rows) for n, rows in all_rows.items()},
    'split_lines': {'bad': sum(1 for l in physical if len(l.split('|')) != 9), 'of': len(physical)},
    'day_le_12': {'n': len(low), 'of': len(FILES['orders']), 'swapped': len(swapped)},
    'try_strptime_null': len(FILES['orders']) - len(low),
    'sentinel': {'n': sentinel},
    'decimal': {'with_separator': sum(1 for r in FILES['orders'] if '.' in r['TOTAL']), 'of': len(FILES['orders']), 'example': dec_example, 'nulls': sum(1 for r in FILES['orders'] if p_money_naive(r['TOTAL']) is None),
                'wrong': sum(1 for r in FILES['orders'] if cut(r['TOTAL']) != p_money(r['TOTAL'])), 'example_reads': str(cut(dec_example)), 'cents_reads': str(cut('12,50'))},
    'padding': {'raw': sum(1 for r in FILES['orders'] if r['STORE'] == 'WEB'), 'trimmed': sum(1 for r in FILES['orders'] if r['STORE'].strip() == 'WEB')},
    'key_text': {'text': sum(1 for r in FILES['orders'] if r['CUST_NO'] in cust_nos), 'numbers': sum(1 for r in FILES['orders'] if p_int(r['CUST_NO']) in {int(c) for c in cust_nos}), 'rows': len(FILES['orders'])},
    'empty': {'blank': sum(1 for r in FILES['customers'] if r['EMAIL'].strip() == ''), 'na': sum(1 for r in FILES['customers'] if r['EMAIL'] == 'N/A'),
              'count_email': sum(1 for r in FILES['customers'] if r['EMAIL'] != ''), 'true': sum(1 for r in FILES['customers'] if r['EMAIL'] not in ('', 'N/A'))},
    'two_libraries': {'fold0': fold('26.10.2025 02:30:00', 0).strftime('%H:%M:%S'), 'fold1': fold('26.10.2025 02:30:00', 1).strftime('%H:%M:%S'), 'duckdb': duck_text('2025-10-26 02:30:00')},
    'hour': {'orders': len(hour_rows), 'duckdb_wrong': sum(1 for r in hour_rows if r[2] != r[4]), 'python_wrong': sum(1 for r in hour_rows if r[3] != r[4])},
    'strptime_silent': {'text': first_swapped['ORD_TS'], 'reads': dt.datetime.strptime(first_swapped['ORD_TS'], '%m.%d.%Y %H:%M:%S').strftime('%Y-%m-%d')}}


def first_line(e):
    """An error as the traps program prints it: the class, the first line, and for a CSV error the line that says what is wrong."""
    lines = str(e).split('\n')
    why = next((l for l in lines if 'Invalid unicode' in l), '')
    return type(e).__name__ + ': ' + lines[0].replace('Invalid Input Error: ', '')[:150] + (' | ' + why if why else '')


# what DuckDB itself does with the files (the numbers of the traps that only a database can tell)
dk = {}
for n in ('customers.dat', 'orders.dat'):
    path = str(EX / n).replace("'", "''")
    try:
        con0.execute("SELECT count(*) FROM read_csv('%s', delim='|', header=true, all_varchar=true)" % path).fetchone()
        said = 'no error'
    except Exception as e:      # noqa: BLE001
        said = first_line(e)
    dk[n] = said
    M['counts']['traps'].setdefault('default_error', {})[n] = said
    on_file = con0.execute("SELECT count(*) FROM read_csv('%s', delim='|', header=true, all_varchar=true, ignore_errors=true)" % path).fetchone()[0]
    con0.execute("CREATE OR REPLACE TABLE quiet AS SELECT * FROM read_csv('%s', delim='|', header=true, all_varchar=true, ignore_errors=true)" % path)
    kept = con0.execute('SELECT count(*) FROM quiet').fetchone()[0]
    M['counts']['traps'].setdefault('ignore_errors', {})[n] = {'rows': len(all_rows[n]), 'on_file': on_file, 'table': kept, 'gone': len(all_rows[n]) - kept}
    expect(kept == len(all_rows[n]) - high_rows[n], 'DuckDB with ignore_errors drops the %d rows of %s that hold a byte above 127, which is what this file counts in the bytes' % (high_rows[n], n), 'worked out again')
    expect('CSV Error on Line: %d' % first_high[n] in said and 'Invalid unicode' in said, 'DuckDB with the defaults stops on line %d of %s, the first line with a byte above 127, with an Invalid unicode error' % (first_high[n], n), 'worked out again')
try:
    con0.execute("CREATE OR REPLACE TABLE land_orders AS SELECT * FROM read_csv('%s', delim='|', header=true, all_varchar=true, encoding='latin-1')" % str(EX / 'orders.dat').replace("'", "''"))
    con0.execute("SELECT strptime(ORD_TS, '%m.%d.%Y %H:%M:%S') FROM land_orders").fetchall()
    said = 'no error'
except Exception as e:      # noqa: BLE001
    said = first_line(e)
expect('Could not parse string "%s" according to format specifier "%%m.%%d.%%Y %%H:%%M:%%S"' % first_big in said, 'strptime with the month first stops at %s, the first order time with a day above 12' % first_big, 'worked out again')
M['counts']['traps']['strptime_error'] = said
try:
    con0.execute("CREATE OR REPLACE TABLE land_customers AS SELECT * FROM read_csv('%s', delim='|', header=true, all_varchar=true, encoding='latin-1')" % str(EX / 'customers.dat').replace("'", "''"))
    con0.execute("SELECT strptime(CREATED, '%d.%m.%Y') FROM land_customers").fetchall()
    said = 'no error'
except Exception as e:      # noqa: BLE001
    said = first_line(e)
expect('Could not parse string "00.00.0000"' in said, 'strptime stops at 00.00.0000, the date that means nobody knows', 'worked out again')
M['counts']['traps']['sentinel']['error'] = said

# ---- the load: the counts of every table and batch, the left-out rows, the target, three orders on their way through ------------------------------------
led = GOOD['ledger']
cnt = collections.Counter((tbl, disp) for tbl, i, no, b, disp, why in led)
M['counts']['load'] = {}
for tbl, rows_in_file in (('customers', len(FILES['customers'])), ('orders', len(FILES['orders'])), ('order_lines', len(FILES['order_lines']))):
    d = {k: cnt[(tbl, k)] for k in ('loaded', 'duplicate', 'filtered', 'rejected')}
    M['counts']['load'][tbl] = dict(d, read=rows_in_file, accounted='yes' if rows_in_file == sum(d.values()) else 'NO')
bc = collections.Counter((b, tbl, disp) for tbl, i, no, b, disp, why in led)
brows = []
for b in sorted({x[3] for x in led}):
    for tbl in (['customers'] if b == 0 else ['orders', 'order_lines']):
        k = {d: bc[(b, tbl, d)] for d in ('loaded', 'duplicate', 'filtered', 'rejected')}
        brows.append([b, tbl, sum(k.values()), k['loaded'], k['duplicate'], k['filtered'], k['rejected']])
M['tables']['load.batches'] = brows
lo_c = collections.Counter((tbl, why) for tbl, i, no, b, disp, why in led if disp != 'loaded')
M['tables']['load.left_out'] = sorted(([t, w, n] for (t, w), n in lo_c.items()), key=lambda x: (x[0], -x[2], x[1]))
O, C, L = GOOD['orders'], GOOD['customer'], GOOD['order_line']
M['counts']['target'] = {'orders': len(O), 'customers': len(C), 'lines': len(L), 'sum_total': str(sum(r[5] for r in O)), 'first': str(min(r[3] for r in O)), 'last': str(max(r[3] for r in O)),
                         'null_email': sum(1 for r in C if r[4] is None), 'null_created': sum(1 for r in C if r[3] is None),
                         'hour': [[r[0], r[3].strftime('%H:%M:%S')] for r in sorted(O) if dt.datetime(2025, 10, 26) <= r[3] < dt.datetime(2025, 10, 26, 2) and 101813 <= r[0] <= 101818]}
# orders whose total is not the sum of their lines
line_sum = collections.defaultdict(Decimal)
for no, ln, sku, qty, price in L:
    line_sum[no] += qty * price
lost = {no for tbl, i, no, b, disp, why in led if tbl == 'order_lines' and disp == 'rejected' and why == 'cannot read qty'}
raw_lost = {p_int(r['ORD_NO']): r for r in FILES['order_lines'] if p_int(r['QTY']) is None}
mm_rows = []
for o in sorted(O):
    if o[0] in line_sum and o[5] != line_sum[o[0]]:
        no = o[0]
        mm_rows.append([no, str(o[5]), str(line_sum[no]), str(o[5] - line_sum[no]), 'a line was rejected' if no in lost else 'the file differs',
                        (raw_lost[no]['QTY'] or 'empty') if no in lost else '-', str(p_money(raw_lost[no]['PRICE'])) if no in lost else '-'])
M['tables']['target.mismatch'] = mm_rows
M['counts']['target']['mismatch_lines'] = len(mm_rows)
expect(all(o[0] in line_sum for o in O), 'every loaded order has at least one loaded line, so no order drops out of the comparison of totals and lines', 'worked out again')
file_diff = [r for r in mm_rows if r[4] == 'the file differs']
expect(len(mm_rows) == 22 and len(file_diff) == PLANTED['total_mismatch'] == 14 and len(mm_rows) - len(file_diff) == len(lost) == PLANTED['qty_bad'] == 8, '22 orders do not add up: 14 planted in the file and 8 because the load rejected a line', 'worked out again')
expect(sorted(Decimal(r[3]) for r in file_diff) == [Decimal('-2.50')] * 8 + [Decimal('0.10')] * 6 and all((Decimal(r[3]) == Decimal('0.10')) == (r[0] % 2 == 0) for r in file_diff), 'the 14 planted differences are +0.10 on the six even order numbers and -2.50 on the eight odd ones', 'worked out again')
implied = {r[0]: Decimal(r[3]) / Decimal(r[6]) for r in mm_rows if r[4] == 'a line was rejected'}
written = {r[0]: int(r[5][1:]) for r in mm_rows if r[4] == 'a line was rejected' and r[5] != 'empty'}
empty = sorted(no for no in implied if no not in written)
expect(all(implied[no] == written[no] for no in written) and len(written) == 5 and [int(implied[no]) for no in empty] == [1, 1, 5] and sum(1 for no in implied if implied[no] == 1) == 3, 'difference / price gives the written quantity for five of the lost lines, 1, 1 and 5 for the three empty ones, and a default of 1 would be right for 3 of 8', 'worked out again')
# the journey of three orders
JR = (100001, 100136, 100013)
ocols = ['ORD_NO', 'CUST_NO', 'STORE', 'ORD_TS', 'STATUS', 'TOTAL', 'NOTE', 'UPD_TS', 'DEL']
M['tables']['load.journey.landed'] = [[r[c] for c in ocols] for r in sorted((LATEST[n] for n in JR), key=lambda r: int(r['ORD_NO']))]
typed = []
for n in sorted(JR):
    vals, badf = order_cols(LATEST[n], second_pass(FILES['orders']).get(n, False))
    typed.append([('NULL' if v is None else str(v)) for v in vals] + [', '.join(c for c, b in zip(ORDER_COLS, badf) if b) or 'none'])
M['tables']['load.journey.typed'] = typed
jl = []
for tbl in ('orders', 'order_lines'):
    for t2, i, no, b, disp, why in led:
        if t2 == tbl and no in JR:
            jl.append((no, 0 if tbl == 'orders' else 1, i, [tbl, i, no, b, disp, why or '-']))
M['tables']['load.journey.ledger'] = [x[3] for x in sorted(jl, key=lambda x: x[:3])]
dups = []
for no, rs in sorted(by_no.items()):
    if len(rs) == 2:
        idx = sorted(i for t2, i, n2, b, d2, w in led if t2 == 'orders' and n2 == no)
        a, b2 = FILES['orders'][idx[0] - 1], FILES['orders'][idx[1] - 1]
        dups.append([no, idx[0], idx[1], a['STATUS'], b2['STATUS'], a['TOTAL'], b2['TOTAL'], a['UPD_TS'], b2['UPD_TS'], 'identical' if {k: v for k, v in a.items() if k != 'ORD_NO'} == {k: v for k, v in b2.items() if k != 'ORD_NO'} else 'different',
                     str(p_money(a['TOTAL']) - p_money(b2['TOTAL']))])
M['tables']['load.duplicates'] = dups
expect(all(d[0] > 0 and [x for x in led if x[0] == 'orders' and x[1] == d[1]][0][4] == 'duplicate' and [x for x in led if x[0] == 'orders' and x[1] == d[2]][0][4] == 'loaded' for d in dups), 'of the 11 orders that BrewDesk wrote twice, the load keeps the second row, the one with the later time of change', 'worked out again')
# the three restarts of mission 2
lines_by_batch = {b: sum(r[3] for r in brows if r[0] == b and r[1] == 'order_lines') for b in range(1, 7)}
ord_by_batch = {b: sum(r[3] for r in brows if r[0] == b and r[1] == 'orders') for b in range(1, 7)}
M['tables']['restart.states'] = [
    ['append', sum(ord_by_batch[b] for b in range(1, 5)), sum(lines_by_batch[b] for b in range(1, 4)), sum(ord_by_batch[b] for b in range(1, 5)) + len(O), len(O), sum(lines_by_batch[b] for b in range(1, 4)) + len(L), 2 * len(C), len(C)],
    ['replace', sum(ord_by_batch[b] for b in range(1, 4)), sum(lines_by_batch[b] for b in range(1, 4)), len(O), len(O), len(L), len(C), len(C)],
    ['resume', sum(ord_by_batch[b] for b in range(1, 4)), sum(lines_by_batch[b] for b in range(1, 4)), len(O), len(O), len(L), len(C), len(C)]]

# ----------------------------------------------------------------------------------------------------------------------
# 4. The checks of mission 3: the four checks, the bucket diff, the false alarms, nine bad targets and the matrix of what each check sees
# ----------------------------------------------------------------------------------------------------------------------
stage('4. The checks of mission 3')
TBL = (('customers', 'customer'), ('orders', 'orders'), ('order_lines', 'order_line'))
KEYS = {'customer': (0,), 'orders': (0,), 'order_line': (0, 1)}
fmt_ts = lambda v: v.strftime('%Y-%m-%d %H:%M:%S')            # noqa: E731


def totals_of(t):
    """The 18 numbers of the totals check, worked out from the rows of a target. The sum of nothing is None, as in SQL."""
    o, c, l = t['orders'], t['customer'], t['order_line']

    def s(xs):
        xs = [x for x in xs if x is not None]
        return sum(xs, Decimal('0.00')) if xs else None
    ats = [r[3] for r in o if r[3] is not None]
    units = [r[3] for r in l if r[3] is not None]
    return [('orders', 'rows', len(o)), ('orders', 'sum of total', s(r[5] for r in o)), ('orders', 'rows with a total', sum(1 for r in o if r[5] is not None)),
            ('orders', 'first order time', fmt_ts(min(ats)) if ats else None), ('orders', 'last order time', fmt_ts(max(ats)) if ats else None), ('orders', 'rows with a note', sum(1 for r in o if r[6] is not None)),
            ('orders', 'different customers', len({r[1] for r in o if r[1] is not None})), ('orders', 'different stores', len({r[2] for r in o if r[2] is not None})), ('orders', 'different statuses', len({r[4] for r in o if r[4] is not None})),
            ('customer', 'rows', len(c)), ('customer', 'sum of credit limit', s(r[5] for r in c)), ('customer', 'rows with an email', sum(1 for r in c if r[4] is not None)),
            ('customer', 'rows with a created date', sum(1 for r in c if r[3] is not None)), ('customer', 'different cities', len({r[2] for r in c if r[2] is not None})),
            ('order_line', 'rows', len(l)), ('order_line', 'units', sum(units) if units else None), ('order_line', 'sum of qty * unit_price', s(r[3] * r[4] for r in l if r[3] is not None and r[4] is not None)),
            ('order_line', 'different SKUs', len({r[2] for r in l if r[2] is not None}))]


def group_rows(t, ref):
    """Per day, status and store: [(group, count and sum from the files, count and sum from the table)]. The day is the UTC day of the stored time."""
    out = {}
    for g, key in (('day', lambda r: r[3].strftime('%Y-%m-%d') if r[3] is not None else None), ('status', lambda r: r[4]), ('store', lambda r: r[2])):
        want, got = {}, {}
        for r in ref['orders']:
            a = want.setdefault(key(r), [0, Decimal('0.00')])
            a[0] += 1
            a[1] += r[5]
        for r in t['orders']:
            a = got.setdefault(key(r), [0, Decimal('0.00')])
            a[0] += 1
            a[1] += r[5] if r[5] is not None else 0
        out[g] = [(k, want[k][0] if k in want else 0, want[k][1] if k in want else Decimal(0), got[k][0] if k in got else 0, got[k][1] if k in got else Decimal(0)) for k in sorted(set(want) | set(got), key=str)]
    return out


def hash_findings(t, ref):
    """Rows of the files (or of another run) against the rows of a table: missing, changed and extra, per table. A row is the same row when every column is the same."""
    f, n, detail = [], 0, {}
    for tbl in ('customer', 'orders', 'order_line'):
        k = KEYS[tbl]
        want = {tuple(r[i] for i in k): r for r in ref[tbl]}
        got = collections.defaultdict(list)
        for r in t[tbl]:
            got[tuple(r[i] for i in k)].append(r)
        missing = sum(1 for key in want if key not in got)
        changed = sum(1 for key, r in want.items() if key in got and r not in got[key])
        extra = sum(len(v) for key, v in got.items() if key not in want) + sum(len(v) - 1 for key, v in got.items() if key in want)
        detail[tbl] = (len(want), missing, changed, extra)
        if missing or changed or extra:
            f.append('%s: %d rows are missing, %d changed and %d extra, of %d' % (tbl, missing, changed, extra, len(want)))
        n += missing + changed + extra
    return f, n, detail


def findings(t, ref, ledger):
    """What the four checks say about a target: the lists of findings, in the words of reconcile.py."""
    f = {'counts': [], 'totals': [], 'groups': []}
    for tbl, name in TBL:
        loaded = sum(1 for x in ledger if x[0] == tbl and x[4] == 'loaded')
        if loaded != len(t[name]):
            f['counts'].append('%s: the ledger says %d loaded and the table has %d' % (tbl, loaded, len(t[name])))
        if len(ref[name]) != len(t[name]):
            f['counts'].append('%s: the files say %d rows belong in the table and it has %d' % (tbl, len(ref[name]), len(t[name])))
    for (tb, what, want), (_, _, got) in zip(totals_of(ref), totals_of(t)):
        if want != got:
            f['totals'].append('%s %s: the files say %s and the table says %s' % (tb, what, want, got))
    for g, rows in group_rows(t, ref).items():
        badr = [r for r in rows if r[1] != r[3] or r[2] != r[4]]
        if badr:
            f['groups'].append('per %s: %d of %d groups differ, the first is %s (files %d orders and %s, table %d orders and %s)' % ((g, len(badr), len(rows), badr[0][0]) + tuple(badr[0][1:])))
    return f


good_totals = totals_of(GOOD)
M['tables']['reconcile.totals'] = [[a, b, str(v), str(v), 'same'] for a, b, v in good_totals]
M['tables']['reconcile.counts'] = []
for tbl, name in TBL:
    k = M['counts']['load'][tbl]
    M['tables']['reconcile.counts'].append([tbl, k['read'], len(GOOD[name]), k['read'] - len(GOOD[name]), k['duplicate'], k['filtered'], k['rejected'], k['read'] - len(GOOD[name]) - k['duplicate'] - k['filtered'] - k['rejected']])
M['counts']['reconcile'] = {'read': {t: M['counts']['load'][t]['read'] for t in M['counts']['load']}, 'belong': [len(C), len(O), len(L)]}
gr = group_rows(GOOD, GOOD)
M['tables']['reconcile.groups'] = [[g, len(rows), sum(1 for r in rows if r[1] != r[3] or r[2] != r[4])] for g, rows in gr.items()]
M['tables']['reconcile.hashes'] = [[t, d[0], d[1], d[2], d[3]] for t, d in hash_findings(GOOD, GOOD)[2].items()]
expect(not any(findings(GOOD, GOOD, led).values()) and hash_findings(GOOD, GOOD)[1] == 0, 'the four checks find nothing in the good target', 'worked out again')


def bucket_cost(ids, planted, fanout=4, leaf=16):
    """How many queries and rows a bucket diff costs when the keys in `planted` differ: both sides answer one query for each bucket that differs, and the rows of the small ones are pulled."""
    ids, planted = sorted(ids), sorted(planted)
    inside = lambda lo, hi: bisect.bisect_left(planted, hi) - bisect.bisect_left(planted, lo)         # noqa: E731
    size = lambda lo, hi: bisect.bisect_left(ids, hi) - bisect.bisect_left(ids, lo)                  # noqa: E731
    st = {'queries': 0, 'rows': 0}

    def walk(lo, hi):
        if hi - lo <= leaf:
            st['queries'] += 2
            st['rows'] += 2 * size(lo, hi)
            return
        step = -(-(hi - lo) // fanout)
        st['queries'] += 2
        for i in range(-(-(hi - lo) // step)):
            a, b = lo + i * step, min(lo + (i + 1) * step, hi)
            if inside(a, b):
                walk(a, b)
    walk(ids[0], ids[-1] + 1)
    return st


ids = sorted(r[0] for r in O)
M['tables']['reconcile.bucket'] = []
for k in (1, 3, 12, 120):
    planted = [ids[(i * len(ids)) // k + len(ids) // (2 * k)] for i in range(k)]
    st = bucket_cost(ids, planted)
    M['tables']['reconcile.bucket'].append([k, k, st['queries'], st['rows'], 2 * len(ids)])
as_float = lambda total: str(float(total))                      # noqa: E731  (the total written through a float: 135.30 becomes 135.3)
M['tables']['reconcile.false_alarms'] = [
    ['the total written through a float (135.30 becomes 135.3)', sum(1 for r in O if as_float(r[5]) != str(r[5])), len(O)],
    ['a missing note written as empty text on one side and \\N on the other', sum(1 for r in O if r[6] is None), len(O)],
    ['the store code padded on one side', len(O), len(O)],
    ['the same canonical form on both sides', 0, len(O)]]

# ---- nine bad targets and the matrix of what each check sees --------------------------------------------------------------------------------------------
def lost_batch(t, b=4):
    lo = FIRST + (b - 1) * SIZE
    hi = lo + SIZE - 1
    return {'customer': t['customer'], 'orders': [r for r in t['orders'] if not lo <= r[0] <= hi], 'order_line': [r for r in t['order_line'] if not lo <= r[0] <= hi]}


def double_batch(t, b=3):
    lo = FIRST + (b - 1) * SIZE
    hi = lo + SIZE - 1
    return {'customer': t['customer'], 'orders': t['orders'] + [r for r in t['orders'] if lo <= r[0] <= hi], 'order_line': t['order_line'] + [r for r in t['order_line'] if lo <= r[0] <= hi]}


def swap_totals(t):
    """Two orders of one UTC day, one store and one status exchange their totals. Which partner the first order gets is not fixed by the rule, and no number of the matrix depends on it."""
    o = sorted(t['orders'])
    for i, x in enumerate(o):
        for y in o[i + 1:]:
            if x[4] == y[4] and x[2] == y[2] and x[3].date() == y[3].date() and x[5] != y[5]:
                swapped = {r[0]: r for r in o}
                swapped[x[0]] = x[:5] + (y[5],) + x[6:]
                swapped[y[0]] = y[:5] + (x[5],) + y[6:]
                return {'customer': t['customer'], 'orders': sorted(swapped.values()), 'order_line': t['order_line']}
    raise AssertionError('no pair of orders to swap')


FAULTS = ['amount_naive', 'date_fallback', 'no_trim', 'email_empty', 'status_map', 'local_as_utc']
TARGETS = {'good': GOOD}
for name in FAULTS:
    TARGETS[name] = load(FILES, name)
TARGETS['lost_batch'], TARGETS['double_batch'], TARGETS['swap_totals'] = lost_batch(GOOD), double_batch(GOOD), swap_totals(GOOD)
CHECKS = ['counts', 'totals', 'groups', 'hashes reusing the mapping', 'hashes from the files']
mrows, mfind, summary = [], [], {c: 0 for c in CHECKS}
for name, t in TARGETS.items():
    f = findings(t, GOOD, led)
    f['hashes from the files'], n_files, _ = hash_findings(t, GOOD)
    # a check that reuses the mapping compares with what the same mapping gives again: the same bad rows for a fault of the mapping, the good rows for a damage of the finished run
    f['hashes reusing the mapping'], n_reuse, _ = hash_findings(t, t if name in FAULTS else GOOD)
    cells = [len(f['counts']), len(f['totals']), len(f['groups']), n_reuse, n_files]
    mrows.append([name] + cells)
    for c, n in zip(CHECKS, cells):
        summary[c] += 1 if n and name != 'good' else 0
        if f[c]:
            mfind.append([name, c, f[c][0]])
M['tables']['matrix'] = mrows
M['tables']['matrix.findings'] = mfind
M['counts']['matrix'] = {'summary': summary}
by_table, targets_rows = [], []
for name, t in TARGETS.items():
    new = {tb: sum((collections.Counter(t[tb]) - collections.Counter(GOOD[tb])).values()) for tb in ('customer', 'orders', 'order_line')}
    gone = {tb: sum((collections.Counter(GOOD[tb]) - collections.Counter(t[tb])).values()) for tb in ('customer', 'orders', 'order_line')}
    targets_rows.append([name, len(t['orders']), len(t['customer']), len(t['order_line']), sum(new.values()), sum(gone.values())])
    by_table.append([name, new['customer'], new['orders'], new['order_line'], gone['customer'], gone['orders'], gone['order_line']])
M['tables']['faults.targets'] = targets_rows
M['tables']['faults.by_table'] = by_table
expect(summary == {'counts': 2, 'totals': 7, 'groups': 7, 'hashes reusing the mapping': 3, 'hashes from the files': 9}, 'the five checks see 2, 7, 7, 3 and 9 of the nine bad targets', 'worked out again')
expect(all(r[1:] == [0] * 5 for r in mrows if r[0] == 'good'), 'the good target passes all five checks', 'worked out again')
# the facts that the lessons give about single faults, from the rows themselves
expect(sum(1 for o in GOOD['orders'] if o[4] == 'refunded') == 120 and sum(1 for r in FILES['customers'] if r['EMAIL'].strip() in ('', 'N/A')) == 43 and sum(1 for o in GOOD['orders'] if o[5] >= 1000) == 396 and sum(1 for c in GOOD['customer'] if c[5] >= 1000) == 172
       and sum(1 for l in GOOD['order_line'] if l[4] >= 1000) == 396, 'the single faults change the rows that the lessons name: 120 refunded orders, 43 customers without an email, 396 totals and 396 prices from 1,000, 172 credit limits from 1,000', 'worked out again')
expect(sum(1 for o in GOOD['orders'] if FIRST + 3 * SIZE <= o[0] < FIRST + 4 * SIZE) == 484 and sum(1 for l in GOOD['order_line'] if FIRST + 3 * SIZE <= l[0] < FIRST + 4 * SIZE) == 1292
       and sum(1 for o in GOOD['orders'] if FIRST + 2 * SIZE <= o[0] < FIRST + 3 * SIZE) == 492 and sum(1 for l in GOOD['order_line'] if FIRST + 2 * SIZE <= l[0] < FIRST + 3 * SIZE) == 1329, 'batch 4 holds 484 orders and 1,292 lines, and batch 3 holds 492 orders and 1,329 lines', 'worked out again')


# ----------------------------------------------------------------------------------------------------------------------
# 5. The change feed: applied again with dictionaries
# ----------------------------------------------------------------------------------------------------------------------
stage('5. The change feed: applied again with dictionaries')
EV = []
for i, r in enumerate(CHANGES, start=1):
    vals = None if r['OP'] == 'D' else tuple(order_cols(r, False)[0])
    EV.append({'row': i, 'seq': p_int(r['SEQ']), 'op': r['OP'], 'no': p_int(r['ORD_NO']), 'vals': vals})
GONE = {int(k) for k, v in TRUTH['orders'].items() if set(v) & {'deleted', 'cust_orphan', 'status_unknown'}}
WANT = {int(k): (STATUS[v['status']], Decimal(v['total'])) for k, v in TRUTH['final'].items() if int(k) not in GONE}


def assess(rows):
    """What BrewDesk holds after the last change (truth.json, the answer key of this made-up system) against a list of rows of the warehouse."""
    got, twice = {}, 0
    for r in rows:
        twice += r[0] in got
        got[r[0]] = (r[4], r[5])
    a = {'orders': len(rows), 'want': len(WANT), 'missing': len(set(WANT) - set(got)), 'extra': len(set(got) - set(WANT)), 'twice': twice,
         'status': sum(1 for k in WANT if k in got and got[k][0] != WANT[k][0]), 'total': sum(1 for k in WANT if k in got and got[k][1] != WANT[k][1])}
    a['differences'] = a['missing'] + a['extra'] + a['twice'] + a['status'] + a['total']
    return a


def naive_apply(start):
    """One statement for each event, in the order of the file. A list of rows, because the table has no key that stops a second row."""
    table, lost, hit = list(start), 0, 0
    for e in EV:
        if e['op'] == 'I':
            hit += sum(1 for r in table if r[0] == e['no'])
            table.append(e['vals'])
        elif e['op'] == 'U':
            found = [k for k, r in enumerate(table) if r[0] == e['no']]
            for k in found:
                table[k] = e['vals']
            lost += not found
        else:
            table = [r for r in table if r[0] != e['no']]
    return table, lost, hit


def one_round(table, wm, lo, hi, guard=True):
    """The newest event of each order in the rows lo to hi, kept only when its sequence number is above the watermark of the order (guard), then MERGE: delete, update or insert."""
    latest = {}
    for e in EV:
        if lo <= e['row'] <= hi and (e['no'] not in latest or e['seq'] > latest[e['no']]['seq']):
            latest[e['no']] = e
    todo = [e for e in latest.values() if not guard or e['seq'] > wm.get(e['no'], (0, False))[0]]
    done = {'INSERT': 0, 'UPDATE': 0, 'DELETE': 0}
    for e in todo:
        if e['no'] in table:
            if e['op'] == 'D':
                del table[e['no']]
                done['DELETE'] += 1
            else:
                table[e['no']] = e['vals']
                done['UPDATE'] += 1
        elif e['op'] != 'D':
            table[e['no']] = e['vals']
            done['INSERT'] += 1
    for e in todo:
        wm[e['no']] = (e['seq'], e['op'] == 'D')
    return done, len(latest) - len(todo), len(latest)


START = {o[0]: o for o in GOOD['orders']}
N = len(EV)
BOUNDS = [(1, N // 3), (N // 3 + 1, 2 * N // 3), (2 * N // 3 + 1, N)]
seen_max, back = 0, 0
for e in EV:
    back += e['seq'] < seen_max
    seen_max = max(seen_max, e['seq'])
CU = {'rows': N, 'events': len({e['seq'] for e in EV}), 'inserts': sum(1 for e in EV if e['op'] == 'I'), 'updates': sum(1 for e in EV if e['op'] == 'U'), 'deletes': sum(1 for e in EV if e['op'] == 'D'), 'out_of_order': back,
      'replayed': N - len({e['seq'] for e in EV}), 'late_inserts': sum(1 for i in EV if i['op'] == 'I' and any(u['no'] == i['no'] and u['op'] != 'I' and u['row'] < i['row'] and u['seq'] > i['seq'] for u in EV))}
rows_naive, CU['naive_lost'], CU['naive_hit'] = naive_apply(list(START.values()))
CU['naive'] = assess(rows_naive)
tab, wm, rounds = dict(START), {}, []
for i, (lo, hi) in enumerate(BOUNDS, start=1):
    done, skipped, latest = one_round(tab, wm, lo, hi)
    rounds.append([i, lo, hi, latest, done['INSERT'], done['UPDATE'], done['DELETE'], assess(list(tab.values()))['differences']])
M['tables']['cutover.rounds'] = rounds
d3, s3, l3 = one_round(tab, wm, *BOUNDS[2])
dall, sall, lall = one_round(tab, wm, 1, N)
CU['again'] = [[d3['INSERT'], d3['UPDATE'], d3['DELETE'], s3, l3], [dall['INSERT'], dall['UPDATE'], dall['DELETE'], sall, lall]]
CU['final'] = assess(list(tab.values()))
CU['watermarks'] = [len(wm), sum(1 for v in wm.values() if v[1])]
tab_r, wm_r, rev = dict(START), {}, []
for k in (2, 0, 1):
    done, skipped, latest = one_round(tab_r, wm_r, *BOUNDS[k])
    rev.append([k + 1, latest, skipped, done['INSERT'], done['UPDATE'], done['DELETE']])
M['tables']['cutover.reversed'] = rev
CU['reversed'] = assess(list(tab_r.values()))
CU['unguarded'] = {}
for name, order in (('123', (0, 1, 2)), ('312', (2, 0, 1))):
    t2, w2 = dict(START), {}
    for k in order:
        one_round(t2, w2, *BOUNDS[k], guard=False)
    CU['unguarded'][name] = assess(list(t2.values()))
# the dual run: the nightly report of BrewDesk against the warehouse, by UTC day and by Berlin day, completed orders only
legacy_days = {}
for l in REPORT.splitlines()[1:]:
    d, n_, rev_ = l.split('|')
    legacy_days[d] = (int(n_), Decimal(rev_))


def day_sums(key):
    out = {}
    for r in tab.values():
        if r[4] == 'completed':
            a = out.setdefault(key(r), [0, Decimal(0)])
            a[0] += 1
            a[1] += r[5]
    return {k: tuple(v) for k, v in out.items()}


by_utc = day_sums(lambda r: r[3].strftime('%Y-%m-%d'))
by_berlin = day_sums(lambda r: r[3].replace(tzinfo=UTC).astimezone(BERLIN).strftime('%Y-%m-%d'))
dual, bad_utc, bad_berlin = [], 0, 0
for d in sorted(legacy_days):
    u, b = by_utc.get(d, (0, Decimal(0))), by_berlin.get(d, (0, Decimal(0)))
    bad_utc += u != legacy_days[d]
    bad_berlin += b != legacy_days[d]
    dual.append([d, legacy_days[d][0], str(legacy_days[d][1]), u[0], str(u[1]), b[0], str(b[1]), 'same' if u == legacy_days[d] else 'DIFFERENT', 'same' if b == legacy_days[d] else 'DIFFERENT'])
M['tables']['cutover.dual'] = dual
CU['dual'] = [bad_utc, len(legacy_days), bad_berlin]
M['counts']['cutover'] = CU
expect(CU['final']['differences'] == 0 and CU['reversed']['differences'] == 0 and CU['naive']['differences'] > 0 and CU['unguarded']['312']['differences'] > 0 and CU['unguarded']['123']['differences'] == 0,
       'the rounds with a watermark end at 0 differences in either order, the naive way ends at %d, and without the watermark the order 3, 1, 2 ends at %d' % (CU['naive']['differences'], CU['unguarded']['312']['differences']), 'worked out again')
expect(CU['replayed'] == 12 and CU['events'] == 293 and CU['naive']['want'] == 3105 and len(WANT) == len(TRUTH['final']) - len(GONE), 'the feed has 305 rows and 293 events, one batch of 12 was sent twice, and BrewDesk holds 3,105 orders at the end', 'worked out again')
expect(sum(1 for e in EV if e['op'] == 'D') == CU['watermarks'][1] and CU['late_inserts'] >= len(TRUTH['late_inserts']) > 0, 'every delete is a delete that the watermark table remembers, and the file has the late inserts that truth.json lists', 'worked out again')


# ----------------------------------------------------------------------------------------------------------------------
# 6. Drift: four changes of the export after the mapping was signed
# ----------------------------------------------------------------------------------------------------------------------
stage('6. Drift: four changes of the export after the mapping was signed')
RAW = {t: read_dat(EX / (t + '.dat')) for t in ('customers', 'orders', 'order_lines')}
CTRL = {}
for l in M['text']['extract.control'].split('\n')[1:]:
    name, *rest = l.split()
    CTRL[name] = dict(kv.split('=') for kv in rest)


def variant(key):
    h = {t: list(RAW[t][0]) for t in RAW}
    rows = {t: [list(r) for r in RAW[t][1]] for t in RAW}
    if key == 'column':
        h['customers'].append('LOYALTY')
        rows['customers'] = [r + ['0'] for r in rows['customers']]
    elif key == 'rename':
        h['orders'][h['orders'].index('TOTAL')] = 'AMOUNT'
    elif key == 'point':
        i = h['orders'].index('TOTAL')
        for r in rows['orders']:
            r[i] = r[i].replace('.', '').replace(',', '.')
    elif key == 'iso':
        i = h['orders'].index('ORD_TS')
        for r in rows['orders']:
            r[i] = p_ts(r[i]).strftime('%Y-%m-%d %H:%M:%S')
    return h, rows


def extract_check(h, rows):
    """Header, row count and sum of each file against the control file, in plain Python. Returns what is wrong, as 'file: reason, reason'."""
    found = []
    for t in ('customers', 'orders', 'order_lines'):
        full = [r for r in rows[t] if len(r) == len(h[t])]
        why = []
        if len(full) != int(CTRL[t]['rows']):
            why.append('rows %d of %s' % (len(full), CTRL[t]['rows']))
        if h[t] != SPEC['tables'][t]['header']:
            why.append('header differs')
        for key in ('sum_total', 'sum_credit_limit'):
            if key in CTRL[t]:
                got = sum(Decimal(r[5].replace('.', '').replace(',', '.')) for r in full)
                if got != Decimal(CTRL[t][key]):
                    why.append('%s %s of %s' % (key, got, CTRL[t][key]))
        if len(full) != len(rows[t]):
            why.append('the last line has %d of %d fields' % (len(rows[t][-1]), len(h[t])))
        if why:
            found.append('%s.dat: %s' % (t, ', '.join(why)))
    return found


LIMIT = float(re.search(r'^LIMIT = ([\d.]+)', F['drift.py'], re.M).group(1))
VARIANTS = [('unchanged', 'BrewDesk changes nothing'), ('column', 'a new column LOYALTY at the end of customers.dat'), ('rename', 'the column TOTAL of orders.dat is called AMOUNT'),
            ('point', 'totals are written as 1468.90, not 1.468,90'), ('iso', 'the order time is written as 2025-09-01 00:00:00')]
drows, DRIFT_TABLES = [], {}
for key, what in VARIANTS:
    h, rows = variant(key)
    problems_ = extract_check(h, rows)
    if 'TOTAL' not in h['orders']:
        # the SQL of the load names the column TOTAL, so batch 1 stops with a binder error and rolls back; the customers of batch 0 were committed before
        t = {'customer': GOOD['customer'], 'orders': [], 'order_line': []}
        batches_ = [(0, 'customers', 300, 0)]
        why_ = ('-', 0)
        stops = True
    else:
        t = load({n: dicts(h[n], rows[n]) for n in rows})
        stops = False
        lg = t['ledger']
        bcn = collections.Counter((b, tbl, disp) for tbl, i, no, b, disp, why in lg)
        batches_ = [(b, tbl, sum(bcn[(b, tbl, d)] for d in ('loaded', 'duplicate', 'filtered', 'rejected')), bcn[(b, tbl, 'rejected')]) for b in sorted({x[3] for x in lg}) for tbl in (['customers'] if b == 0 else ['orders', 'order_lines'])]
        rc_ = collections.Counter(why for tbl, i, no, b, disp, why in lg if tbl == 'orders' and disp == 'rejected')
        why_ = sorted(rc_.items(), key=lambda x: (-x[1], x[0]))[0] if rc_ else ('-', 0)
    DRIFT_TABLES[key] = t
    shares = [(round(100.0 * rej / n_, 1), b) for b, tbl, n_, rej in batches_ if n_ > 0]
    worst = sorted(shares, key=lambda x: (-x[0], x[1]))[0][0]
    over = min((b for b, tbl, n_, rej in batches_ if n_ > 0 and 100.0 * rej / n_ > LIMIT), default=None)
    good_t = DRIFT_TABLES['unchanged']
    differ = sum(len(set(t[x]) - set(good_t[x])) for x in ('customer', 'orders', 'order_line'))
    missing_ = sum(len(set(good_t[x]) - set(t[x])) for x in ('customer', 'orders', 'order_line'))
    total_ = sum(r[5] for r in t['orders']) if t['orders'] else None
    drows.append([key, what, 'accepted' if not problems_ else 'rejected', ' ; '.join(problems_) or '-', 'stops' if stops else 'completes', 1 if stops else 0, len(t['customer']), len(t['orders']), len(t['order_line']),
                  str(total_) if total_ is not None else '-', differ, missing_, '-' if stops else worst, '-' if over is None else over, why_[0], why_[1]])
M['tables']['drift'] = drows
M['counts']['drift'] = {'limit': LIMIT}
for key in ('iso', 'point', 'rename'):
    h, rows = variant(key)
    buf = io.StringIO(newline='')
    csv.writer(buf, delimiter='|', quotechar='"', lineterminator='\n').writerows([h['orders']] + rows['orders'])
    M['text']['drift.%s.head' % key] = '\n'.join(buf.getvalue().split('\n')[:1 if key == 'rename' else 3])
M['text']['drift.rename.head'] = M['text']['drift.rename.head'].split('\n')[0]
expect([r[2] for r in drows] == ['accepted', 'rejected', 'rejected', 'rejected', 'accepted'], 'the extract check accepts the unchanged export and the new time format, and rejects the new column, the renamed column and the decimal point', 'worked out again')


# ----------------------------------------------------------------------------------------------------------------------
# 7. The bug hunts: the code that a lesson calls wrong is run on the files of BrewDesk, and so is its fix
# ----------------------------------------------------------------------------------------------------------------------
stage('7. The bug hunts: the code that a lesson calls wrong is run on the files of BrewDesk, and so is its fix')
CODE = {c['id']: c['code'] for c in DUMP['code']}
TR = REAL['counts']['traps']
hunt = duckdb.connect()
hunt.execute("SET TimeZone = 'UTC'")
ORD_PATH = str(EX / 'orders.dat').replace("'", "''")


def on_file(sql):
    """The lessons read 'orders.dat' from the folder of the run. Here the file is named with its whole path."""
    return sql.replace("'orders.dat'", "'%s'" % ORD_PATH)


def run_snippet(code, cwd, **ns):
    """The Python of a lesson, as it is, in the folder of the run. Returns what it printed and the names that it made."""
    old, buf, space = os.getcwd(), io.StringIO(), dict(ns)
    os.chdir(cwd)
    try:
        with contextlib.redirect_stdout(buf):
            exec(compile(code, 'lesson', 'exec'), space)
    finally:
        os.chdir(old)
    return buf.getvalue().strip(), space


G_ = 'bug hunts'
# ---- m1-bug-ignore: ignore_errors drops rows without a word ------------------------------------------------------------------------------
hunt.execute(on_file(CODE['m1-bug-ignore']))
bug_rows = hunt.execute('SELECT count(*) FROM land_orders').fetchone()[0]
hunt.execute('DROP TABLE land_orders')
hunt.execute(on_file(CODE['m1-bug-ignore:fix']))
fix_rows = hunt.execute('SELECT count(*) FROM land_orders').fetchone()[0]
IG = TR['ignore_errors']['orders.dat']
expect((bug_rows, fix_rows) == (IG['table'], IG['rows']) and fix_rows - bug_rows == IG['gone'] > 0,
       'm1-bug-ignore: the load of the lesson with ignore_errors keeps %d of %d orders and the fix keeps all of them, the numbers of the lesson (%d, %d, %d gone)' % (bug_rows, fix_rows, IG['table'], IG['rows'], IG['gone']), G_)
expect(fix_rows == int(CTRL['orders']['rows']) == TR['latin1']['orders.dat'], 'm1-bug-ignore: the fix reads the %s rows that control.txt names' % CTRL['orders']['rows'], G_)

# ---- m1-bug-date: the month first ------------------------------------------------------------------------------------------------------------
hunt.execute(CODE['m1-bug-date'])
hunt.execute(CODE['m1-bug-date:fix'].replace('orders_typed', 'orders_typed_ok', 1))
q = hunt.execute("""SELECT count(*) FILTER (WHERE b.local_ts IS NULL), count(*) FILTER (WHERE b.local_ts IS NOT NULL), count(*) FILTER (WHERE b.local_ts <> f.local_ts), count(*) FILTER (WHERE b.local_ts = f.local_ts),
                           count(*) FILTER (WHERE f.local_ts IS NULL), count(*) FILTER (WHERE b.order_id IS DISTINCT FROM f.order_id)
                    FROM (SELECT row_number() OVER () AS r, * FROM orders_typed) b JOIN (SELECT row_number() OVER () AS r, * FROM orders_typed_ok) f USING (r)""").fetchone()
D12 = TR['day_le_12']
expect(tuple(q) == (TR['try_strptime_null'], D12['n'], D12['swapped'], D12['n'] - D12['swapped'], 0, 0) and D12['n'] - D12['swapped'] == 99,
       'm1-bug-date: with the month first %d times are NULL, %d read, %d of them are another date and %d are right; with the day first none is NULL' % tuple(q[:4]), G_)

# ---- m1-bug-tz: the hour that happened twice -------------------------------------------------------------------------------------------------
hunt.execute('DROP TABLE orders_typed')
hunt.execute('ALTER TABLE orders_typed_ok RENAME TO orders_typed')
SP = second_pass(FILES['orders'])
hunt.execute('CREATE TABLE sp (order_id INTEGER, second_pass BOOLEAN)')
hunt.executemany('INSERT INTO sp VALUES (?, ?)', sorted(SP.items()))
WANT_AT = {(int(o), v) for o, v in TRUTH['instants'].items()}
bug_tz = hunt.execute(CODE['m1-bug-tz']).fetchall()
off = sorted({(o, str(at)) for o, at in bug_tz} - WANT_AT)
first_pass = {int(r['ORD_NO']) for r in window_rows} - {no for no, v in SP.items() if v}
late = all(dt.datetime.fromisoformat(got) - dt.datetime.fromisoformat(TRUTH['instants'][str(o)]) == dt.timedelta(hours=1) for o, got in off)
expect(len(off) == TR['hour']['duckdb_wrong'] == 3 and {o for o, got in off} == first_pass and late and len(window_rows) == TR['hour']['orders'] == 6,
       'm1-bug-tz: the expression of the lesson puts %d of the %d orders of the repeated hour one hour late, the three of the first run, and no other order is wrong' % (len(off), len(window_rows)), G_)
hunt.execute('ALTER TABLE orders_typed ADD COLUMN second_pass BOOLEAN')
hunt.execute('UPDATE orders_typed SET second_pass = coalesce((SELECT s.second_pass FROM sp s WHERE s.order_id = orders_typed.order_id), false)')
fixed_tz = hunt.execute(CODE['m1-bug-tz:fix']).fetchall()
expect(len(fixed_tz) == len(FILES['orders']) and not ({(o, str(at)) for o, at in fixed_tz} - WANT_AT), 'm1-bug-tz: the fix of the lesson puts all %d order times at the instant that BrewDesk wrote, the repeated hour included' % len(fixed_tz), G_)

# ---- m2-bug-dedup: which copy of a repeated order number is kept -------------------------------------------------------------------------------
hunt.execute('DROP TABLE orders_typed')
hunt.execute('CREATE TABLE orders_typed (src_row INTEGER, order_id INTEGER, status VARCHAR, total DECIMAL(10,2), last_change TIMESTAMP)')
hunt.executemany('INSERT INTO orders_typed VALUES (?, ?, ?, ?, ?)', [(i, p_int(r['ORD_NO']), STATUS.get(r['STATUS']), p_money(r['TOTAL']), p_ts(r['UPD_TS'])) for i, r in enumerate(FILES['orders'], start=1)])
bug_k = {r[1]: r for r in hunt.execute(CODE['m2-bug-dedup']).fetchall()}
fix_k = {r[1]: r for r in hunt.execute(CODE['m2-bug-dedup:fix']).fetchall()}
DUPS = REAL['tables']['load.duplicates']['rows']
DIFF_ = [r for r in DUPS if r[9] == 'different']
wrong = sorted(k for k in bug_k if bug_k[k][1:5] != fix_k[k][1:5])             # the content of the kept row; for an exact copy the row differs by its position in the file only
expect(len(bug_k) == len(fix_k) == len(FILES['orders']) - len(DUPS) and wrong == sorted(r[0] for r in DIFF_) and len(DUPS) == 11 and len(DIFF_) == 5,
       'm2-bug-dedup: the query of the lesson keeps the other row for exactly the %d order numbers that the recording lists as different, of %d repeated numbers' % (len(wrong), len(DUPS)), G_)
expect(all(bug_k[k][2] == 'open' and fix_k[k][2] != 'open' and bug_k[k][3] - fix_k[k][3] == Decimal('5.00') for k in wrong) and sum(bug_k[k][3] - fix_k[k][3] for k in wrong) == sum(Decimal(r[10]) for r in DIFF_) == Decimal('25.00'),
       'm2-bug-dedup: the row that it keeps is the open one with a total 5.00 too high, 25.00 in all', G_)
expect({r[0] for r in fix_k.values()} == {i for tbl, i, no, b, disp, why in GOOD['ledger'] if tbl == 'orders' and disp != 'duplicate'} and sum(1 for k in bug_k if bug_k[k][0] != fix_k[k][0]) == len(DUPS),
       'm2-bug-dedup: the fix keeps the row that the load keeps, the later one of every repeated number, and the query of the lesson keeps the earlier row of all %d (for the six exact copies the content is the same)' % len(DUPS), G_)

# ---- m2-bug-append: the lesson shows a function of migrate.py that cannot run alone, so its numbers are worked out from the ledger ---------------
read_orders = {b: r[2] for r in M['tables']['load.batches'] for b in [r[0]] if r[1] == 'orders'}
m_ = re.search(r'^total \| orders \| read (\d+)', REAL['text']['restart.append.rerun'], re.M)
expect(m_ and int(m_.group(1)) == len(FILES['orders']) + sum(read_orders[b] for b in range(1, 5)) == 5019, 'm2-bug-append: the total line of the append rerun reads 5,019 order rows: the 3,011 of the rerun and the %d that batches 1 to 4 of the first try read' % sum(read_orders[b] for b in range(1, 5)), G_)
skips.append('m2-bug-append and m3-bug-reuse: the code calls functions that the lessons do not show (judged_sql, hashes_of_run, Source). It is parsed, and what it claims is checked through the numbers of the recording.')

# ---- m3-bug-count: splitlines against a reader that knows quotes -----------------------------------------------------------------------------------
out_bug, _ = run_snippet(CODE['m3-bug-count'], WORK, con=con)
out_fix, _ = run_snippet(CODE['m3-bug-count:fix'], WORK, con=con)
TGT = REAL['counts']['target']['orders']
expect(out_bug == 'file %d table %d' % (REAL['counts']['extract']['physical_lines'] - 1, TGT) and out_fix == 'file %d table %d' % (len(FILES['orders']), TGT) and REAL['counts']['extract']['physical_lines'] - 1 - len(FILES['orders']) == PLANTED['note_newline'] == 5,
       'm3-bug-count: the code of the lesson prints "%s" and the fix prints "%s": the difference is the %d notes with a line break' % (out_bug, out_fix, PLANTED['note_newline']), G_)

# ---- m3-bug-float: one form of a row on both sides --------------------------------------------------------------------------------------------------
orders_t = con.execute('SELECT order_id, customer_id, store_code, ordered_at, status, total, note FROM orders').fetchall()
CANON = {o[0]: hashlib.md5(chr(31).join([str(o[0]), str(o[1]), o[2], o[3].strftime('%Y-%m-%d %H:%M:%S'), o[4], str(o[5]), '\\N' if o[6] is None else o[6]]).encode('utf-8')).hexdigest() for o in orders_t}


def hash_differs(sql):
    return {k for k, h in con.execute(sql).fetchall() if CANON[k] != h}


fixed_sql = CODE['m3-bug-float:fix']
v_float, v_note = fixed_sql.replace('CAST(total AS VARCHAR)', 'CAST(total AS DOUBLE)'), fixed_sql.replace("coalesce(note, '\\N')", "coalesce(note, '')")
FA = REAL['tables']['reconcile.false_alarms']['rows']
d_float, d_note, d_fixed, d_bug = hash_differs(v_float), hash_differs(v_note), hash_differs(fixed_sql), hash_differs(CODE['m3-bug-float'])
expect(v_float != fixed_sql and v_note != fixed_sql and (len(d_float), len(d_note), len(d_fixed)) == (FA[0][1], FA[1][1], FA[3][1]) == (2556, 1451, 0) and all(r[2] == len(orders_t) for r in FA),
       'm3-bug-float: against a source side in plain Python, the SQL of the lesson with a float differs in %d of %d rows, with an empty text for a missing note in %d, and the fix in %d' % (len(d_float), len(orders_t), len(d_note), len(d_fixed)), G_)
expect(d_bug == d_float | d_note and len(d_bug) > max(len(d_float), len(d_note)), 'm3-bug-float: the code that the lesson calls wrong has both faults, and differs in %d rows' % len(d_bug), G_)

# ---- m4-bug-naive: one statement for each event, in the order of the file --------------------------------------------------------------------------
ORD_DDL = 'CREATE TABLE orders (order_id INTEGER, customer_id INTEGER, store_code VARCHAR, ordered_at TIMESTAMP, status VARCHAR, total DECIMAL(10,2), note VARCHAR)'


TEMPLATE = WORK / 'orders_template.duckdb'                  # the orders of the first load, the change feed and an empty watermark table: made once, copied for each run
_t = duckdb.connect(str(TEMPLATE))
_t.execute(ORD_DDL)
_t.executemany('INSERT INTO orders VALUES (?, ?, ?, ?, ?, ?, ?)', list(START.values()))
_t.execute('CREATE TABLE events (src_row INTEGER, src_key INTEGER, seq INTEGER, op VARCHAR, status VARCHAR, total DECIMAL(10,2))')
_t.executemany('INSERT INTO events VALUES (?, ?, ?, ?, ?, ?)', [(e['row'], e['no'], e['seq'], e['op'], None if e['vals'] is None else e['vals'][4], None if e['vals'] is None else e['vals'][5]) for e in EV])
_t.execute('CREATE TABLE cdc_state (order_id INTEGER PRIMARY KEY, applied_seq INTEGER, is_deleted BOOLEAN)')
_t.close()
_copies = itertools.count(1)


def orders_db():
    path = WORK / ('orders_copy_%d.duckdb' % next(_copies))
    shutil.copy(TEMPLATE, path)
    return duckdb.connect(str(path))


stmts = [s.strip() for s in re.sub(r'^--.*$', '', CODE['m4-bug-naive'], flags=re.M).split(';') if s.strip()]
expect(len(stmts) == 3 and [s.split()[0] for s in stmts] == ['INSERT', 'UPDATE', 'DELETE'], 'm4-bug-naive: the lesson shows one INSERT, one UPDATE and one DELETE', G_)
ins, upd, dele = [re.sub(r':(\w+)', r'$\1', s) for s in stmts]
nc = orders_db()
hits, lost_upd = 0, 0
for e in EV:
    if e['op'] == 'I':
        hits += nc.execute('SELECT count(*) FROM orders WHERE order_id = ?', [e['no']]).fetchone()[0]
        v = e['vals']
        nc.execute(ins, dict(id=v[0], customer=v[1], store=v[2], at=v[3], status=v[4], total=v[5], note=v[6]))
    elif e['op'] == 'U':
        lost_upd += nc.execute(upd, dict(status=e['vals'][4], total=e['vals'][5], id=e['no'])).fetchone()[0] == 0
    else:
        nc.execute(dele, dict(id=e['no']))
got_naive = assess(nc.execute('SELECT * FROM orders').fetchall())
expect(got_naive == CU['naive'] and hits == CU['naive_hit'] and lost_upd == CU['naive_lost'] and got_naive['twice'] > 0,
       'm4-bug-naive: the three statements of the lesson, run once for each event of the file, end with %d differences and %d numbers twice, as the dictionaries do (%d inserts met an order, %d updates found none)' % (got_naive['differences'], got_naive['twice'], hits, lost_upd), G_)

# ---- m4-bug-guard: rounds with no watermark, in the order 1, 2, 3 and in the order 3, 1, 2 ------------------------------------------------------------------------
def run_rounds(id_, order):
    c = orders_db()
    _, space = run_snippet(CODE[id_], WORK)
    for k in order:
        space['catch_up_round'](c, *BOUNDS[k])
    return assess(c.execute('SELECT * FROM orders').fetchall())


g123, g312 = run_rounds('m4-bug-guard', (0, 1, 2)), run_rounds('m4-bug-guard', (2, 0, 1))
f312, f123 = run_rounds('m4-bug-guard:fix', (2, 0, 1)), run_rounds('m4-bug-guard:fix', (0, 1, 2))
expect(g123 == CU['unguarded']['123'] and g312 == CU['unguarded']['312'] and g123['differences'] == 0 and (g312['extra'], g312['status'], g312['total']) == (4, 4, 8),
       'm4-bug-guard: the function of the lesson ends with %d differences in the order 1, 2, 3 and with %d (%d deleted orders back, %d statuses, %d totals) in the order 3, 1, 2' % (g123['differences'], g312['differences'], g312['extra'], g312['status'], g312['total']), G_)
expect(f312 == CU['reversed'] and f123 == CU['final'] and f312['differences'] == f123['differences'] == 0, 'm4-bug-guard: with the watermark table of the fix both orders end with 0 differences', G_)

# ---- m5-bug-header: a count of columns against their names; and what the load does with a renamed column ---------------------------------------------------------------
SIGNED = SPEC['tables']['orders']['header']
RENAMED, WIDER = ['AMOUNT' if c == 'TOTAL' else c for c in SIGNED], SIGNED + ['LOYALTY']
verdict = {}
for id_ in ('m5-bug-header', 'm5-bug-header:fix'):
    _, space = run_snippet(CODE[id_], WORK)
    with contextlib.redirect_stdout(io.StringIO()):
        verdict[id_] = (space['check_header']('orders.dat', SIGNED, SIGNED), space['check_header']('orders.dat', RENAMED, SIGNED), space['check_header']('orders.dat', WIDER, SIGNED))
expect(verdict['m5-bug-header'] == (True, True, False) and verdict['m5-bug-header:fix'] == (True, False, False), 'm5-bug-header: the count says ok for a renamed column and the comparison of names does not; both reject a new column', G_)
import migrate                                                                                  # noqa: E402  (the load of the project, called as drift.py calls it)
RD = WORK / 'drift_rename'
RD.mkdir()
hr, rr = variant('rename')
for t in rr:
    buf = io.StringIO(newline='')
    csv.writer(buf, delimiter='|', quotechar='"', lineterminator='\n').writerows([hr[t]] + rr[t])
    (RD / (t + '.dat')).write_bytes(buf.getvalue().encode('latin-1'))
shutil.copy(EX / 'control.txt', RD / 'control.txt')
steps = []
rc = migrate.run(migrate.load_spec(PROJECT / 'mapping.yaml'), RD, WORK / 'drift_rename.duckdb', out=steps.append)
failed = [l for l in steps if ' | failed: ' in l]
line = 'load anyway   : stops at %s | %s | exit code %d' % (failed[0].split(' | failed: ', 1)[0], failed[0].split(' | failed: ', 1)[1].split('\n')[0], rc) if failed else 'completes'
expect(rc == 1 and len(failed) == 1 and 'Binder Error' in line and 'SELECT clause' in line and ('  ' + line) in REAL['text']['drift.run'] and 'rolled back' in line,
       'm5-bug-header: the load of the renamed export stops at batch 1 with exit code 1, a Binder Error about the SELECT clause and a rollback: %s' % line[len('load anyway   : '):][:120], G_)
con_r = duckdb.connect(str(WORK / 'drift_rename.duckdb'), read_only=True)
expect(con_r.execute('SELECT count(*) FROM customer').fetchone()[0] == 300 and con_r.execute('SELECT count(*) FROM orders').fetchone()[0] == 0, 'm5-bug-header: after the stop the warehouse holds the 300 customers of batch 0 and no order', G_)
con_r.close()


# ----------------------------------------------------------------------------------------------------------------------
# 8. The coding round: the solution against an answer in plain Python on 300 random tables, and the wrong solutions
# ----------------------------------------------------------------------------------------------------------------------
stage('8. The coding round: the solution against an answer in plain Python on 300 random tables, and the wrong solutions')
G_ = 'coding round'


def oracle(source, target):
    """The right answer for this check, as a set of (key, problem). A key that is in the target more than once is changed when any of its rows differs from the row of the source."""
    s = {r[0]: r for r in source}
    copies = collections.defaultdict(list)
    for r in target:
        copies[r[0]].append(r)
    out = set()
    for k, row in s.items():
        if k not in copies:
            out.add((k, 'missing'))
        elif any(c != row for c in copies[k]):
            out.add((k, 'changed'))
    for k, cs in copies.items():
        if k not in s:
            out.add((k, 'extra'))
        if len(cs) > 1:
            out.add((k, 'duplicate'))
    return out


NAMES = ['Anna', 'Ben', 'Carl', 'Dora', 'Emil', 'Fay', 'Gus', 'Hana', 'Ivo', 'Jan', 'Mia']
rnd = random.Random(2026)


def random_tables():
    source = [(k, rnd.choice(NAMES), rnd.choice([None, 10, 20, 30, 40]), rnd.choice([None, 'x', 'y', 'z'])) for k in rnd.sample(range(1, 40), rnd.randint(1, 12))]
    target = []
    for r in source:
        roll = rnd.random()
        if roll < 0.12:
            continue                                                                    # the key is missing from the target
        row = r
        if roll < 0.45:                                                                 # one column changes: another value, a NULL, a value for a NULL, a trailing blank
            i = rnd.choice([1, 2, 3])
            new = {1: rnd.choice(NAMES + [r[1] + ' ']), 2: rnd.choice([None, 10, 20, 30, 40, 55]), 3: rnd.choice([None, 'x', 'y', 'z', 'q'])}[i]
            row = r[:i] + (new,) + r[i + 1:]
        target.append(row)
        if rnd.random() < 0.15:                                                         # the key a second time, mostly an exact copy
            target.append(row if rnd.random() < 0.8 else (row[0], row[1], rnd.choice([None, 99]), row[3]))
    for k in rnd.sample(range(40, 60), rnd.randint(0, 3)):
        target.append((k, rnd.choice(NAMES), rnd.choice([None, 10, 20]), None))         # a key that only the target has
    if not target:
        target.append((50, 'Nils', 70, 'v'))
    rnd.shuffle(target)
    return source, target


WRONG = [challenge.wrong_null_blind, challenge.wrong_no_duplicates, challenge.wrong_one_direction, challenge.wrong_first_column]
expect(set(challenge.WANT) == oracle(challenge.SOURCE, challenge.TARGET) and len(challenge.WANT) == 7 and (len(challenge.SOURCE), len(challenge.TARGET)) == (11, 12),
       'the answer key of the coding round (7 problems in tables of 11 and 12 rows) is the answer that this file works out in plain Python', G_)
TRIALS, off_trials, unsorted_ = 300, 0, 0
seen = collections.Counter()
kinds = collections.Counter()
for _ in range(TRIALS):
    src, tgt = random_tables()
    want = oracle(src, tgt)
    trial = challenge.fresh(src, tgt)                                                   # the solutions only read the two tables, so one connection serves all five
    got = challenge.diff_tables(trial, 'source', 'target', 'id')
    off_trials += set(got) != want
    unsorted_ += got != sorted(got)
    kinds.update(p for k, p in want)
    for fn in WRONG:
        seen[fn.__name__] += set(fn(trial, 'source', 'target', 'id')) != want
expect(off_trials == 0 and unsorted_ == 0, 'the solution of the coding round gives the answer of plain Python on %d random tables (%s), sorted by key' % (TRIALS, ', '.join('%d %s' % (v, k) for k, v in sorted(kinds.items()))), G_)
expect(all(kinds[k] >= 20 for k in ('missing', 'extra', 'changed', 'duplicate')), 'the random tables hold every kind of problem often: %s' % dict(kinds), G_)
for fn in WRONG:
    expect(seen[fn.__name__] > 0, 'the wrong solution "%s" differs from the answer of plain Python on %d of %d random tables' % (fn.__name__.replace('wrong_', '').replace('_', ' '), seen[fn.__name__], TRIALS), G_)

res = challenge.check(challenge.diff_tables)
expect(len(res) == 9 and all(why is None for what, why in res), 'the solution passes all nine checks of the checker', G_)
M['tables']['challenge.checks'] = [[w, 'pass' if why is None else 'FAIL: ' + why] for w, why in res]
ctl = []
for fn in WRONG:
    bad_ = [(w, y) for w, y in challenge.check(fn) if y]
    ctl.append([fn.__name__.replace('wrong_', '').replace('_', ' '), 'FAIL: ' + bad_[0][0] + ': ' + bad_[0][1] if bad_ else 'passed, and it should not have'])
M['tables']['challenge.controls'] = ctl
M['counts']['challenge'] = {'source': len(challenge.SOURCE), 'target': len(challenge.TARGET), 'problems': len(challenge.WANT), 'result': str(challenge.diff_tables(challenge.fresh(), 'source', 'target', 'id'))}
expect(all('passed, and it should not' not in r[1] for r in ctl), 'each of the four wrong solutions of the course fails the checker', G_)


# three more wrong solutions, written here, to see that the checker has teeth beyond the four that it ships
def wrong_mutates(con, source, target, key):
    out = challenge.diff_tables(con, source, target, key)
    con.execute('DELETE FROM %s WHERE %s = 7' % (target, key))
    return out


def wrong_trims(con, source, target, key):
    return challenge._query(con, source, target, key, 'rtrim(CAST(s.%s AS VARCHAR)) IS DISTINCT FROM rtrim(CAST(t.%s AS VARCHAR))')


def wrong_reversed(con, source, target, key):
    return sorted(challenge.diff_tables(con, source, target, key), reverse=True)


for fn, must in ((wrong_mutates, 'the tables are not changed'), (wrong_trims, 'a change in any column is found (an amount, a trailing blank)'), (wrong_reversed, 'the whole list is right')):
    failed_checks = [w for w, y in challenge.check(fn) if y]
    expect(failed_checks == [must] or (fn is wrong_trims and must in failed_checks), 'the checker fails a solution that %s, on "%s"' % (fn.__name__.replace('wrong_', ''), must), G_)
starter_ns = {}
exec(compile(CODE['m6-ch:starter'], 'starter', 'exec'), starter_ns)
expect(sum(1 for w, y in challenge.check(starter_ns['diff_tables']) if y) >= 5, 'the starter of the coding round (it returns an empty list) fails the checker, so a reader has something to do', G_)
solution_ns = {}
exec(compile('import duckdb\n' + CODE['m6-ch:sol'], 'solution', 'exec'), solution_ns)
expect(all(y is None for w, y in challenge.check(solution_ns['diff_tables'])), 'the solution on the screen of the lesson, run as it is shown, passes the checker', G_)


# ----------------------------------------------------------------------------------------------------------------------
# 9. The numbers that the lessons write by hand: arithmetic, DuckDB facts, and a scan of the text for every number that the recording does not hold
# ----------------------------------------------------------------------------------------------------------------------
stage('9. The numbers that the lessons write by hand: arithmetic, DuckDB facts, and a scan of the text for every number that the recording does not hold')
G_ = 'hand-typed numbers'
STRINGS = DUMP['strings']


def says(strings, phrase):
    return any(phrase in s for path, s in strings)


# ---- the estimate of mission 5: bytes, minutes and days ----------------------------------------------------------------------------------------
LINK, SHARE = 1e9, 0.70                                                    # 1 Gbit/s, and the 70% that one really gets
EXT_ = REAL['counts']['extract']
BPO = round((EXT_['orders_bytes'] + EXT_['lines_bytes']) / len(FILES['orders']))        # bytes of text for an order with its lines, files of the extract divided by the order rows
secs = lambda nbytes: nbytes * 8 / (LINK * SHARE)                           # noqa: E731  (size times 8, divided by the speed of the link times the share)
MIN_BILLION, DAYS_100TB = secs(BPO * 1e9) / 60, secs(100e12) / 86400
expect(BPO == 155 and round(MIN_BILLION) == 30 and round(DAYS_100TB) == 13 and BPO * 1e9 / 1e9 == 155,
       'the estimate: %d bytes for an order with its lines, a billion orders are %d GB and take %.1f minutes at 1 Gbit/s and 70%%, 100 TB take %.1f days' % (BPO, BPO, MIN_BILLION, DAYS_100TB), G_)
for phrase in ('about **%d bytes** of text' % BPO, 'about **%d GB**' % BPO, 'about **%d minutes** over 1 Gbit/s at 70%%' % round(MIN_BILLION), 'about %d days over 1 Gbit/s at 70%%' % round(DAYS_100TB),
               'about **%d** bytes for an order with its lines, so a billion orders take about **%d minutes**' % (BPO, round(MIN_BILLION))):
    expect(says(STRINGS, phrase), 'the lessons say: %s' % phrase, G_)
expect(600 * 2 / 60 == 20 and 600 * 500000 == 300000000 and says(STRINGS, '**600** batches of **500,000** rows each, **2 minutes** per batch, so **20 hours**'), 'the scenario of the batch decision: 600 batches of 2 minutes are 20 hours, and a failure in batch 599 costs 2 minutes with a resume', G_)
expect(round(100 * (1 - 0.99 * 0.99)) == 2 and says(STRINGS, 'about **2%** (computed)') and sum(1 for a, b in zip(sorted(GOOD['orders']), TARGETS['swap_totals']['orders']) if a != b) == 2,
       'the swapped totals touch 2 orders, and a 1%% sample holds one of them with probability 1 - 0.99 x 0.99 = %.4f, about 2%%' % (1 - 0.99 ** 2), G_)

# ---- what DuckDB does with the small examples of the lessons -------------------------------------------------------------------------------------------
seven, floor_, case_, nulls_ = hunt.execute("SELECT 7 / 2, 7 // 2, 'a' = 'A', 0.1::DOUBLE + 0.2::DOUBLE").fetchone()
order_nulls = [r[0] for r in hunt.execute('SELECT x FROM (VALUES (1), (NULL), (2)) t(x) ORDER BY x').fetchall()]
expect(seven == 3.5 and floor_ == 3 and case_ is False and repr(seven + 0) == '3.5' and repr(nulls_) == '0.30000000000000004' and repr(0.1 + 0.2) == '0.30000000000000004' and order_nulls == [1, 2, None],
       'DuckDB: 7 / 2 is 3.5, 7 // 2 is 3, the text comparison is case sensitive, 0.1 + 0.2 as DOUBLE is 0.30000000000000004, and a NULL sorts last', G_)
conv_err = None
try:
    hunt.execute("SELECT CAST('135,30' AS DECIMAL(10,2))")
except Exception as e:      # noqa: BLE001
    conv_err = type(e).__name__
read = lambda expr, v: hunt.execute("SELECT TRY_CAST(%s AS DECIMAL(10,2))" % (expr % v)).fetchone()[0]      # noqa: E731
EXPR = {'dot away, comma to dot': "replace(replace('%s', '.', ''), ',', '.')", 'comma to dot': "replace('%s', ',', '.')", 'comma away': "replace('%s', ',', '')"}
ex_ = TR['decimal']['example']
expect(conv_err == 'ConversionException' and hunt.execute("SELECT TRY_CAST('135,30' AS DECIMAL(10,2))").fetchone()[0] is None
       and read(EXPR['dot away, comma to dot'], ex_) == Decimal('1468.90') and read(EXPR['dot away, comma to dot'], '135,30') == Decimal('135.30') and read(EXPR['comma to dot'], ex_) is None and ex_.replace(',', '.') == '1.468.90'
       and str(read(EXPR['comma away'], ex_)) == TR['decimal']['example_reads'] == '1.47' and str(read(EXPR['comma away'], '12,50')) == TR['decimal']['cents_reads'] == '1250.00',
       'the quiz about the decimal comma: only the dot away and the comma to a dot reads %s and 135,30; the comma to a dot gives 1.468.90 and NULL, the comma away gives %s and 12,50 gives %s' % (ex_, TR['decimal']['example_reads'], TR['decimal']['cents_reads']), G_)

# ---- counts that the lessons state by hand ------------------------------------------------------------------------------------------------------------------
refunded = [o for o in GOOD['orders'] if o[4] == 'refunded']
HAND = {   # the number as the lessons write it, without separators -> the claim, and whether this file shows it
    '3000': ('3,000 different orders in 3,011 order rows', len(by_no) == 3000 and len(FILES['orders']) == 3011),
    '11436': ('11,436 rows in the ledger, one for each row of the three files', len(GOOD['ledger']) == len(led) == 300 + 3011 + 8125 == 11436),
    '58958.00': ('120 refunded orders with 58,958.00 of revenue', len(refunded) == 120 and sum(o[5] for o in refunded) == Decimal('58958.00')),
    '100500': ('order numbers 100001 to 100500 are batch 1', batch_of(100001) == batch_of(100500) == 1 and batch_of(100501) == 2 and batch_of(100000) == 1),
    '106': ('92 days, 4 statuses and 10 stores are 106 groups', sum(int(r[1]) for r in REAL['tables']['reconcile.groups']['rows']) == 92 + 4 + 10 == 106),
    '54': ('migrate.py --show-sql orders prints 54 lines', len(shown_sql.split('\n')) == 54),
    '419': ('reconcile.py has 419 lines', len(F['reconcile.py'].splitlines()) == 419),
    '99': ('99 order times are right with the month first, because the day is the month', q[3] == 99),
    '155': ('155 bytes for an order with its lines', BPO == 155),
    '70': ('the 70% of the link', SHARE == 0.70),
    '500000': ('the scenario of 600 batches of 500,000 rows', 600 * 2 == 1200),
    '599': ('the last of 600 batches is batch 599 when the numbering starts at 0', 600 - 1 == 599),
    '0.99': ('the sample of the swapped totals', abs((1 - 0.99 * 0.99) - 0.0199) < 1e-12),
    '3.5': ('DuckDB: 7 / 2 is 3.5', seven == 3.5),
    '0.1': ('0.1 + 0.2 in a DOUBLE', repr(0.1 + 0.2) == '0.30000000000000004'), '0.2': ('0.1 + 0.2 in a DOUBLE', repr(0.1 + 0.2) == '0.30000000000000004'),
    '0.30000000000000004': ('0.1 + 0.2 in a DOUBLE', repr(nulls_) == '0.30000000000000004'),
    '1.468.90': ('the decimal comma replaced by a dot is not a number', ex_.replace(',', '.') == '1.468.90' and read(EXPR['comma to dot'], ex_) is None),
}
DOCS_NUMBERS = {   # numbers that the lessons give from documentation or as a form of writing, and that no file here can show
    '000': 'SQL Server DATETIME rounds to .000, .003 or .007 seconds (documentation)', '003': 'same', '007': 'same', '0000': 'MySQL zero date 0000-00-00 (documentation)',
    '1900': 'a placeholder birthday as an example of a sentinel', '194': 'the type name DECIMAL(19,4)'}
for claim, ok in sorted({claim: ok for tok, (claim, ok) in HAND.items()}.items()):
    expect(ok, 'a number that the lessons write by hand: %s' % claim, G_)

# ---- the scan: every number of two digits or more in the text of the lessons is in the recording, in the list above, or in the list of documentation ---------------------------------------
TOKEN = re.compile(r'\d[\d,.]*\d|\d')
SKIP_KEYS = {'code', 'fix', 'sol', 'starter', 'id', 'color'}
KNOWN = set()


def _known(x):
    if isinstance(x, dict):
        for k, v in x.items():
            _known(k)
            _known(v)
    elif isinstance(x, list):
        for v in x:
            _known(v)
    elif isinstance(x, (int, float)) and not isinstance(x, bool):
        KNOWN.add(str(x))
    elif isinstance(x, str):
        KNOWN.update(m.group(0).replace(',', '') for m in TOKEN.finditer(x))


def hand_typed(strings, known, explained):
    """The numbers of two digits or more in the text of the lessons (not in the code) that neither the recording nor the lists of this file explain: {number: where}."""
    out = {}
    for path, s in strings:
        if path.rsplit('.', 1)[-1] in SKIP_KEYS:
            continue
        for m in TOKEN.finditer(s):
            tok = m.group(0).replace(',', '')
            if sum(c.isdigit() for c in tok) >= 2 and tok not in known and tok not in explained:
                out.setdefault(tok, path)
    return out


_known({k: v for k, v in REAL.items() if k != 'files'})
loose = hand_typed(STRINGS, KNOWN, set(HAND) | set(DOCS_NUMBERS))
expect(not loose, 'every number of two digits or more in the text of the lessons is in the recording or is explained in this file%s' % ('' if not loose else ': ' + ', '.join('%s (%s)' % kv for kv in sorted(loose.items()))), G_)
control_ = hand_typed(STRINGS + [('control', 'The load takes 4,321 rows and 87 minutes.')], KNOWN, set(HAND) | set(DOCS_NUMBERS))
expect(set(control_) == {'4321'}, 'the scan finds a number that somebody types into a lesson and the recording does not hold (the control found: %s)' % sorted(control_), G_)
expect(not says([('control', 'about **45 minutes** over 1 Gbit/s at 70%')], 'about **%d minutes** over 1 Gbit/s at 70%%' % round(MIN_BILLION)), 'the check of the sentence about the transfer time finds a lesson that says 45 minutes', G_)


# ----------------------------------------------------------------------------------------------------------------------
# 10. Every value that this file worked out, next to the same value of the recording, and the controls
# ----------------------------------------------------------------------------------------------------------------------
stage('10. Every value that this file worked out, next to the same value of the recording, and the controls')
def same(a, b):
    """Two values are the same when numbers match as numbers and everything else matches as text."""
    if isinstance(a, (list, tuple)) or isinstance(b, (list, tuple)):
        return isinstance(a, (list, tuple)) and isinstance(b, (list, tuple)) and len(a) == len(b) and all(same(x, y) for x, y in zip(a, b))
    if isinstance(a, dict) or isinstance(b, dict):
        return isinstance(a, dict) and isinstance(b, dict) and set(a) == set(b) and all(same(a[k], b[k]) for k in a)
    if isinstance(a, bool) or isinstance(b, bool):
        return a == b
    if isinstance(a, (int, float, Decimal)) and isinstance(b, (int, float, Decimal)):
        return abs(float(a) - float(b)) < 1e-9
    return str(a) == str(b)


def item_differs(path, R):
    """Does one value that this file worked out differ from the same value of the recording R? path is ('tables', name), ('counts', group, name) or ('text', name)."""
    if path[0] == 'tables':
        return path[1] not in R['tables'] or not same(M['tables'][path[1]], R['tables'][path[1]]['rows'])
    if path[0] == 'counts':
        rec = R['counts'].get(path[1])
        return not isinstance(rec, dict) or path[2] not in rec or not same(M['counts'][path[1]][path[2]], rec[path[2]])
    return R['text'].get(path[1]) != M['text'][path[1]]


def items():
    return [('tables', k) for k in M['tables']] + [('counts', g, k) for g, v in M['counts'].items() for k in v] + [('text', k) for k in M['text']]


def pairs(R):
    """The values of this file next to the same values of the recording R: the list of those that differ, as 'kind name'."""
    return [' '.join(map(str, p)) for p in items() if item_differs(p, R)]


# ---- the quick programs are run again: their whole output is the recorded replay ------------------------------------------------------------------------------------
def replay(name, *a):
    """One program of the project from the scratch folder, the way the recorder runs it: a clean environment, the command on the first line, no blanks at the end of a line."""
    env = {'PATH': '/usr/bin:/bin', 'PYTHONDONTWRITEBYTECODE': '1', 'HOME': '/tmp'}
    r = subprocess.run(PY + [str(PROJECT / name)] + list(a), cwd=WORK, capture_output=True, text=True, env=env, timeout=600)
    out = r.stdout.rstrip('\n') + (('\n' + r.stderr.rstrip('\n')) if r.stderr.strip() else '')
    return r.returncode, ('python ' + ' '.join((name,) + a) + '\n' + '\n'.join(l.rstrip() for l in out.split('\n'))).strip('\n')


drift_dir = OUT / 'extract_drift'                                  # a column that BrewDesk added after the mapping was signed: LOYALTY at the end of customers.dat
shutil.copytree(EX, drift_dir)
cust_lines = latin(drift_dir / 'customers.dat').split('\n')
(drift_dir / 'customers.dat').write_bytes(('\n'.join([cust_lines[0] + '|LOYALTY'] + [l + '|0' for l in cust_lines[1:] if l]) + '\n').encode('latin-1'))
QUICK = [('challenge.run', 'challenge.py', (), 0), ('check.run1', 'migrate.py', ('--extract', 'out/extract_run1'), 2), ('check.run2', 'migrate.py', ('--extract', 'out/extract', '--check-only'), 0),
         ('check.drift', 'migrate.py', ('--extract', 'out/extract_drift', '--check-only'), 2), ('traps.run', 'traps.py', (), 0)]
for key, name, a, want_rc in QUICK:
    rc, text = replay(name, *a)
    expect(rc == want_rc and text == REAL['text'][key], 'the recorded replay %s is what "python %s" prints now, with exit code %d' % (key, ' '.join((name,) + a), want_rc), 'recording')
expect(REAL['text']['migrate.run'].split('\n', 1)[0] == 'python migrate.py --extract out/extract' and REAL['text']['migrate.sql'].split('\n', 1)[0] == 'python migrate.py --show-sql orders', 'the replays of the load and of its SQL start with their commands', 'recording')
now = {'duckdb': duckdb.__version__, 'pyyaml': yaml.__version__, 'python': '%d.%d.%d' % sys.version_info[:3]}
if any(REAL['meta'][k] != v for k, v in now.items()):
    skips.append('this machine runs %s and the recording was made with %s: a difference in a replay can come from that' % (now, {k: REAL['meta'][k] for k in now}))

# ---- the recording next to this file ----------------------------------------------------------------------------------------------------------------------------
REPLAYS_ONLY_RECAPTURE = {'text ' + k for k in REAL['text']} - {'text ' + k for k in M['text']} - {'text ' + k[0] for k in QUICK} - {'text migrate.run', 'text migrate.sql'}
not_worked_out = ['table ' + k for k in REAL['tables'] if k not in M['tables']] + ['count %s.%s' % (g, k) for g, v in REAL['counts'].items() for k in v if g not in M['counts'] or k not in M['counts'][g]]
expect(not not_worked_out, 'every table and every count of the recording is worked out again in this file%s' % ('' if not not_worked_out else ': ' + ', '.join(not_worked_out)), 'recording')
differ_now = pairs(REAL)
expect(not differ_now, 'every table, count and text that this file worked out is the same in the recording (%d tables, %d counts, %d texts)' % (len(M['tables']), sum(len(v) for v in M['counts'].values()), len(M['text'])) + ('' if not differ_now else ': ' + ', '.join(differ_now[:6])), 'recording')


# ---- controls: one value of the recording is changed at a time, and this file must notice every change -----------------------------------------------------------------------
def bump(v):
    """A different value of the same kind: a number plus one, a text with its last digit changed (or with an x at the end), the other way round for a flag."""
    if isinstance(v, bool):
        return not v
    if isinstance(v, int):
        return v + 1
    if isinstance(v, float):
        return v + 1.0
    if isinstance(v, str):
        for i in range(len(v) - 1, -1, -1):
            if v[i].isdigit():
                return v[:i] + str((int(v[i]) + 1) % 10) + v[i + 1:]
        return v + 'x'
    return 'x'


def leaf_paths(x, prefix=()):
    if isinstance(x, dict):
        for k, v in x.items():
            yield from leaf_paths(v, prefix + (k,))
    elif isinstance(x, list):
        for i, v in enumerate(x):
            yield from leaf_paths(v, prefix + (i,))
    else:
        yield prefix


def change_one(root, rest, path):
    """Change the leaf of root at rest, ask whether this file notices, and put the leaf back. Returns True when it is noticed."""
    node = root
    for p in rest[:-1]:
        node = node[p]
    old = node[rest[-1]]
    node[rest[-1]] = bump(old)
    try:
        return item_differs(path, REAL)
    finally:
        node[rest[-1]] = old


tried, missed = 0, []
for path in items():
    if path[0] == 'tables':
        root = REAL['tables'][path[1]]['rows']
        base = ()
    elif path[0] == 'counts':
        root = REAL['counts'][path[1]]
        base = (path[2],)
    else:
        root = REAL['text']
        base = (path[1],)
    value = root
    for p in base:
        value = value[p]
    for rest in (list(leaf_paths(value)) if not isinstance(value, str) else [()]):
        tried += 1
        if not change_one(root, base + tuple(rest), path):
            missed.append(' '.join(map(str, path + tuple(rest))))
# a row less, a row more, a key less
for k in M['tables']:
    rows = REAL['tables'][k]['rows']
    last = rows.pop()
    tried += 1
    if not item_differs(('tables', k), REAL):
        missed.append('table %s without its last row' % k)
    rows.append(last)
    rows.append(copy.deepcopy(last))
    tried += 1
    if not item_differs(('tables', k), REAL):
        missed.append('table %s with a row more' % k)
    rows.pop()
for g, v in M['counts'].items():
    for k in v:
        old = REAL['counts'][g].pop(k)
        tried += 1
        if not item_differs(('counts', g, k), REAL):
            missed.append('count %s.%s removed' % (g, k))
        REAL['counts'][g][k] = old
tick('controls', tried)
expect(not missed, 'every one of the %d changes of a single value of the recording (a cell, a count, a text, a row more or less, a key removed) is found by this file%s' % (tried, '' if not missed else ', except: ' + ', '.join(missed[:8])), 'recording')
expect(not pairs(REAL), 'after the controls the recording is as it was', 'recording')


# ----------------------------------------------------------------------------------------------------------------------
# 11. The lint of the course
# ----------------------------------------------------------------------------------------------------------------------
stage('11. The lint of the course')
r = runp(['node', ROOT / 'dev' / 'lint-content.js', 'migration'], cwd=ROOT)
expect(r.returncode == 0 and 'lint clean' in r.stdout, 'dev/lint-content.js migration says lint clean: %s' % ((r.stdout + r.stderr).strip().split('\n')[-1][:160]), 'lint')

# ----------------------------------------------------------------------------------------------------------------------
# 12. --recapture: everything is recorded again on this machine and compared with js/real.js
# ----------------------------------------------------------------------------------------------------------------------
stage('12. --recapture: everything is recorded again on this machine and compared with js/real.js')
if args.recapture:
    fresh_real = WORK / 'real-again.js'
    r = runp(PY + [HERE / 'capture_migration.py', '--out', fresh_real], cwd=ROOT)
    if r.returncode or not fresh_real.exists():
        bad('the recorder failed: ' + (r.stdout + r.stderr)[-500:])
    else:
        again = load_real(fresh_real)
        for part in ('files', 'text', 'tables', 'counts', 'meta'):
            a, b = REAL[part], again[part]
            if part == 'meta':
                a, b = {k: v for k, v in a.items() if k != 'recorded_on'}, {k: v for k, v in b.items() if k != 'recorded_on'}
            diff = sorted(k for k in set(a) | set(b) if a.get(k) != b.get(k))
            expect(not diff, 'recorded again, js/real.js holds the same %s (%d items)%s' % (part, len(a), '' if not diff else ', but not: ' + ', '.join(diff)), 'recapture')
else:
    skips.append('--recapture was not given, so these replays were not compared with a new recording: %s' % ', '.join(sorted(k[5:] for k in REPLAYS_ONLY_RECAPTURE)))

# ----------------------------------------------------------------------------------------------------------------------
print('checks: ' + ', '.join('%s %d' % kv for kv in counts.items()) + ' (%d in all)' % sum(counts.values()))
for s_ in skips:
    print('skipped:', s_)
shutil.rmtree(WORK, ignore_errors=True)
if problems:
    print('%d problem(s)' % len(problems))
    sys.exit(1)
print('all checks passed')
